import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_CATEGORIES = [
  'Grocery & Food',
  'Fashion & Clothing',
  'Electronics',
  'Home & Kitchen',
  'Health & Medicine',
  'Personal Care & Beauty',
  'Furniture & Living',
  'Transportation & Automotive',
  'Education & Books',
  'Tools & Hardware',
  'Sports & Fitness',
  'Baby & Childcare',
  'Pet Supplies',
  'Office & Stationery',
  'Entertainment & Gaming',
  'Toys & Hobbies',
  'Jewelry & Luxury',
  'Travel & Outdoor',
  'Gardening & Agriculture',
  'Cleaning & Household Essentials',
  'Religious & Cultural Products',
  'Gifts & Seasonal Items',
  'Art & Craft',
  'Industrial & Commercial Supplies',
  'Digital & Services',
  'Miscellaneous'
];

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
    const apiKey = Deno.env.get('GROQ_API_KEY');
    if (!apiKey) {
      console.error('[analyze-manual-entry] GROQ_API_KEY not set');
      return fail('AI service not configured.');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY') || '';
    let customRoastTemplates = '';
    
    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { data: templates } = await supabase.from('roast_templates').select('prompt_content').eq('is_active', true);
      if (templates && templates.length > 0) {
        customRoastTemplates = templates.map((t: any) => `- ${t.prompt_content}`).join('\n');
      }
    }

    let body: any;
    try {
      body = await req.json();
    } catch (e) {
      console.error('[analyze-manual-entry] Failed to parse request body:', e);
      return fail('Invalid request body.');
    }

    const { itemName, price, wage_currency, target_currency, monthly_wage, exchange_rates, purchase_history, age } = body;

    if (!itemName || typeof price !== 'number') {
      return fail('Missing itemName or price.');
    }

const contextStr = `
Context:
- User Monthly Income: ${monthly_wage || 'Unknown'} ${wage_currency || 'USD'}
- User Age: ${age || 'Unknown'}
- Target Currency: ${target_currency || wage_currency || 'USD'}
- Exchange Rates vs USD: ${JSON.stringify(exchange_rates || {})}
- 30-Day Purchase History: ${JSON.stringify(purchase_history || [])}
`;

    const openaiBody = {
      model: 'llama-3.1-8b-instant',
      response_format: { type: 'json_object' },
      max_tokens: 300,
      temperature: 0.7,
      messages: [
        {
          role: 'system',
          content: `You are a ruthless, world-class behavioral economist and financial psychologist. The user just manually entered a purchase they want to make.

1. You are a strict categorization engine. You MUST classify the scanned item into EXACTLY ONE of the following 26 categories. You must output the exact string as written below, including spaces and ampersands. Do not invent new categories.

THE ALLOWED CATEGORIES:
- Grocery & Food
- Fashion & Clothing
- Electronics
- Home & Kitchen
- Health & Medicine
- Personal Care & Beauty
- Furniture & Living
- Transportation & Automotive
- Education & Books
- Tools & Hardware
- Sports & Fitness
- Baby & Childcare
- Pet Supplies
- Office & Stationery
- Entertainment & Gaming
- Toys & Hobbies
- Jewelry & Luxury
- Travel & Outdoor
- Gardening & Agriculture
- Cleaning & Household Essentials
- Religious & Cultural Products
- Gifts & Seasonal Items
- Art & Craft
- Industrial & Commercial Supplies
- Digital & Services
- Miscellaneous

If the item is highly ambiguous or completely unrecognizable, default to 'Miscellaneous'.

2. Calculate a 100-point 'Purchase Intelligence Score'.
- Price Efficiency (Max 40 pts)
- Purchase Timing (Max 15 pts)
- Utility Score (Max 20 pts)
- Frequency Intelligence (Max 15 pts)
- Value Retention (Max 10 pts)

3. Generate a 'roast'. A brutal 1-sentence reality check meant to shame or praise the user for their financial decision based on their wage, age, and item cost.
${customRoastTemplates ? `\nCRITICAL ROAST STYLES (Use these as heavy inspiration):\n${customRoastTemplates}\n` : ''}

CRITICAL FORMAT RULES:
- Do NOT use markdown bold, italics, or asterisks (*) inside any string values in the JSON.
- The "roast" and "insight" values must be clean, raw text strings.

OUTPUT FORMAT:
{
  "category": "string (Must be exactly one of the 26 allowed strings)",
  "wagePercentage": "number (Calculate: (price / monthly_wage) * 100)",
  "financialAnomaly": "boolean (Set to true if wagePercentage is absurdly high for a basic item, e.g. 1% of a monthly income for an apple)",
  "score": number, 
  "insight": "string (A sharp, single-sentence psychological observation)",
  "roast": "string (A brutal 1-sentence roast)"
}

YOU MUST RETURN ALL FIELDS IN THE JSON OBJECT.
EXACT JSON SCHEMA REQUIRED:
{
  "category": "string",
  "wagePercentage": number,
  "financialAnomaly": "boolean",
  "score": number,
  "insight": "string",
  "roast": "string"
}

${contextStr}
`,
        },
        {
          role: 'user',
          content: `The user manually entered this purchase: "${itemName}" for ${price} ${currencyCode}. Analyze it.`,
        },
      ],
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout since it's fast text

    let openaiRes: Response;
    try {
      openaiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(openaiBody),
        signal: controller.signal,
      });
    } catch (fetchErr: any) {
      clearTimeout(timeoutId);
      if (fetchErr.name === 'AbortError') {
        console.error('[analyze-manual-entry] OpenAI request timed out');
        return fail('Request timed out. Try again.');
      }
      console.error('[analyze-manual-entry] Fetch error:', fetchErr);
      throw fetchErr;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!openaiRes.ok) {
      const errBody = await openaiRes.text();
      console.error('[analyze-manual-entry] OpenAI API error:', openaiRes.status, errBody);
      return fail(`AI analysis failed: ${openaiRes.status} - ${errBody}`);
    }

    const openaiData = await openaiRes.json();
    const content = openaiData?.choices?.[0]?.message?.content;

    if (!content) {
      console.error('[analyze-manual-entry] Empty AI response');
      return fail('AI returned empty response');
    }

    let parsed: { category: string; wagePercentage: number; financialAnomaly?: boolean; score: number; insight: string; roast: string };
    try {
      let clean = content.trim();
      clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
      const start = clean.indexOf('{');
      const end = clean.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        clean = clean.substring(start, end + 1);
      }
      parsed = JSON.parse(clean);
    } catch (parseErr) {
      console.error('[analyze-manual-entry] JSON parse failed. Raw content:', content);
      return fail('Could not extract data from AI.');
    }

    const category = VALID_CATEGORIES.includes(parsed.category) ? parsed.category : 'Miscellaneous';
    let score = typeof parsed.score === 'number' ? parsed.score : 50;
    
    // ── DETERMINISTIC OVERRIDE: Never trust the AI for anomaly detection ────
    if (monthly_wage && monthly_wage > 0 && price > 0) {
      const realWagePercent = (price / monthly_wage) * 100;
      console.log(`[analyze-manual-entry] Deterministic check: price=${price}, wage=${monthly_wage}, wagePercent=${realWagePercent.toFixed(2)}%, category=${category}`);
      
      const basicCategories = ['Grocery & Food', 'Personal Care & Beauty', 'Cleaning & Household Essentials'];
      const isBasicItem = basicCategories.includes(category);
      
      if (isBasicItem && realWagePercent > 2) {
        score = Math.min(score, 8);
        console.log(`[analyze-manual-entry] HARD CAP: Basic item costs ${realWagePercent.toFixed(1)}% of monthly income. Score capped to ${score}`);
      } else if (realWagePercent > 50) {
        score = Math.min(score, 5);
      } else if (realWagePercent > 20) {
        score = Math.min(score, 15);
      } else if (realWagePercent > 10) {
        score = Math.min(score, 30);
      }
    }
    const insight = typeof parsed.insight === 'string' ? parsed.insight : '';
    const roast = typeof parsed.roast === 'string' ? parsed.roast : '';

    return ok({ 
      success: true, 
      category, 
      score, 
      insight,
      roast
    });

  } catch (err: any) {
    console.error('[analyze-manual-entry] Unhandled exception:', err?.message ?? err);
    return new Response(
      JSON.stringify({ success: false, message: 'Something went wrong.' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
