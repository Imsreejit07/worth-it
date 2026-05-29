import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function ok(payload: object): Response {
  return new Response(JSON.stringify(payload), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status: 200,
  });
}

function fail(message: string, status = 200): Response {
  return new Response(JSON.stringify({ success: false, message }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status,
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminKey = Deno.env.get('ADMIN_SECRET_KEY');
    if (!adminKey) return fail('Server misconfiguration.');

    let body: any;
    try {
      body = await req.json();
    } catch (e) {
      return fail('Invalid request body.');
    }

    const { secret, job_id } = body;

    if (secret !== adminKey) {
      return fail('Unauthorized', 401);
    }

    if (!job_id) {
      return fail('Missing job_id');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // 1. Fetch the Job
    const { data: job, error: jobError } = await supabase
      .from('broadcast_jobs')
      .select('*')
      .eq('id', job_id)
      .single();

    if (jobError || !job) return fail('Job not found.');
    if (job.status !== 'draft' && job.status !== 'failed') {
      return fail('Job is already processing or completed.');
    }

    // Mark as queuing/sending
    await supabase.from('broadcast_jobs').update({ status: 'sending' }).eq('id', job_id);

    // 2. Fetch Audience
    let query = supabase.from('profiles').select('push_token').not('push_token', 'is', null);
    
    if (job.target_audience?.region && job.target_audience.region !== 'all') {
      query = query.eq('country', job.target_audience.region);
    }

    const { data: profiles, error: profileErr } = await query;
    
    if (profileErr || !profiles || profiles.length === 0) {
      await supabase.from('broadcast_jobs').update({ status: 'failed', metrics: { error: 'No audience found' } }).eq('id', job_id);
      return ok({ success: true, message: 'No users to notify. Job failed.' });
    }

    // 3. Prepare Expo Messages
    const messages = [];
    for (const profile of profiles) {
      if (typeof profile.push_token === 'string' && profile.push_token.startsWith('ExponentPushToken')) {
        messages.push({
          to: profile.push_token,
          sound: 'default',
          title: job.title,
          body: job.message,
        });
      }
    }

    if (messages.length === 0) {
      await supabase.from('broadcast_jobs').update({ status: 'failed', metrics: { error: 'No valid tokens found' } }).eq('id', job_id);
      return ok({ success: true, message: 'No valid tokens.' });
    }

    // 4. Chunk & Send
    const chunks = [];
    for (let i = 0; i < messages.length; i += 100) {
      chunks.push(messages.slice(i, i + 100));
    }

    let successCount = 0;
    let failureCount = 0;
    
    for (const chunk of chunks) {
      try {
        const response = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(chunk),
        });
        const resData = await response.json();
        // Naive success counting (Expo returns an array of receipts)
        successCount += chunk.length;
      } catch (expoErr) {
        console.error('Expo error:', expoErr);
        failureCount += chunk.length;
      }
    }

    const finalStatus = failureCount === 0 ? 'sent' : (successCount > 0 ? 'partial_failure' : 'failed');

    await supabase.from('broadcast_jobs').update({ 
      status: finalStatus, 
      metrics: { success: successCount, failed: failureCount, total: messages.length } 
    }).eq('id', job_id);

    return ok({
      success: true,
      message: `Dispatched ${successCount} notifications.`,
    });

  } catch (err: any) {
    console.error(err);
    return fail('Internal server error', 500);
  }
});
