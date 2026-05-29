import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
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
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch from reliable, real-time API (fawazahmed0)
    const response = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json');
    
    if (!response.ok) {
      const errText = await response.text();
      console.error('[update-currency] Failed to fetch rates:', response.status, errText);
      return fail('Failed to fetch exchange rates from provider.', 500);
    }

    const data = await response.json();
    
    if (!data.usd) {
      console.error('[update-currency] Invalid response format:', data);
      return fail('Invalid exchange rate data.', 500);
    }

    // Convert lowercase keys to uppercase for our DB
    const rates: Record<string, number> = {};
    for (const [key, value] of Object.entries(data.usd)) {
      rates[key.toUpperCase()] = Number(value);
    }
    // Ensure USD is 1
    rates['USD'] = 1;

    // Upsert into currency_rates table
    const { error } = await supabase
      .from('currency_rates')
      .upsert(
        { 
          base_currency: 'USD', 
          rates: rates,
          last_updated: new Date().toISOString()
        },
        { onConflict: 'base_currency' }
      );

    if (error) {
      console.error('[update-currency] DB upsert error:', error);
      return fail('Failed to save exchange rates to database.', 500);
    }

    console.log('[update-currency] Successfully updated exchange rates.');
    return ok({ success: true, message: 'Exchange rates updated successfully.' });

  } catch (err: any) {
    console.error('[update-currency] Unhandled exception:', err?.message ?? err);
    return new Response(
      JSON.stringify({ success: false, message: 'Internal Server Error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
