import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_CATEGORIES = ['Electronics', 'Fashion', 'Food & Drink', 'Entertainment & Hobbies'];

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

function extractMetadata(html: string) {
  let name = '';
  let price = '';
  let rawJsonLd = '';

  // 1. OG / Meta
  const ogTitle = html.match(/<meta\s+(?:property|name)="og:title"\s+content="([^"]+)"/i);
  if (ogTitle) name = ogTitle[1];
  
  const ogPrice = html.match(/<meta\s+(?:property|name)="product:price:amount"\s+content="([^"]+)"/i);
  if (ogPrice) price = ogPrice[1];

  // 2. JSON-LD
  const jsonLdRegex = /<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = jsonLdRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const str = JSON.stringify(parsed);
      if (str.toLowerCase().includes('price') || str.toLowerCase().includes('offers')) {
        rawJsonLd += str.substring(0, 1000) + '\n';
        // Attempt quick grab
        if (!price && parsed.offers && parsed.offers.price !== undefined) {
          price = String(parsed.offers.price);
        }
        if (!name && parsed.name) {
          name = String(parsed.name);
        }
      }
    } catch(e) {}
  }

  // 3. Fallbacks
  if (!name) {
    const twTitle = html.match(/<meta\s+(?:property|name)="twitter:title"\s+content="([^"]+)"/i);
    if (twTitle) name = twTitle[1];
  }
  if (!name) {
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) name = titleMatch[1];
  }

  // Quick cleanup
  if (name) {
    name = name
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ').trim();
  }

  return { name, price, rawJsonLd };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('GROQ_API_KEY');
    if (!apiKey) {
      console.error('[scrape-url] GROQ_API_KEY not set');
      return fail('AI service not configured. Please use manual input.');
    }

    let body: any;
    try {
      body = await req.json();
    } catch (e) {
      console.error('[scrape-url] Failed to parse request body:', e);
      return fail('Invalid request body.');
    }

    const { url, monthly_wage, user_currency, exchange_rates, purchase_history } = body;

    if (!url || typeof url !== 'string') {
      return fail('No URL provided');
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('Invalid protocol');
    } catch {
      return fail('Invalid URL format. Try manual input.');
    }

    // Layer 1: Raw HTML Fetch & Metadata Extraction
    let extractedData = '';
    let foundStrongSignals = false;
    let quickName: string | null = null;
    let quickPrice: number | null = null;

    try {
      const fetchController = new AbortController();
      const fetchTimeout = setTimeout(() => fetchController.abort(), 6000);
      const pageRes = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: fetchController.signal,
      });
      clearTimeout(fetchTimeout);

      if (pageRes.ok) {
        const html = await pageRes.text();
        const { name, price, rawJsonLd } = extractMetadata(html);
        
        let summary = [];
        if (name) {
          summary.push(`Meta Title/Name: ${name}`);
          quickName = name;
        }
        if (price) {
          summary.push(`Meta Price: ${price}`);
          const parsedVal = parseFloat(price.replace(/[^\d.-]/g, ''));
          if (!isNaN(parsedVal)) quickPrice = parsedVal;
        }
        if (rawJsonLd) {
          summary.push(`JSON-LD Snippets:\n${rawJsonLd}`);
        }
        
        if (summary.length > 0) {
          extractedData = summary.join('\n\n');
        }
        
        if (name && price) {
          foundStrongSignals = true;
        }
      }
    } catch (fetchErr: any) {
      console.warn('[scrape-url] Layer 1 HTML fetch failed:', fetchErr.message);
    }

    // Layer 2: Jina AI Fallback
    if (!foundStrongSignals) {
      console.log('[scrape-url] Layer 1 partial/failed. Falling back to Jina AI (Layer 2)...');
      try {
        const jinaController = new AbortController();
        const jinaTimeout = setTimeout(() => jinaController.abort(), 8000);
        const jinaRes = await fetch('https://r.jina.ai/' + url, {
          headers: {
            'Accept': 'text/event-stream, text/plain, */*',
            'X-Return-Format': 'markdown'
          },
          signal: jinaController.signal,
        });
        clearTimeout(jinaTimeout);

        if (jinaRes.ok) {
          const markdown = await jinaRes.text();
          if (markdown) {
            extractedData += `\n\n--- Jina AI Markdown Extraction ---\n${markdown.substring(0, 12000)}`;
          }
        }
      } catch (e: any) {
        console.warn('[scrape-url] Jina AI fetch failed:', e.message);
      }
    }

    // Layer 3: The Groq Llama 3.3 Payload
    const contextStr = `
Context:
- URL: ${url}
- User Monthly Income: ${monthly_wage || 'Unknown'} ${user_currency || 'USD'}
- User Currency: ${user_currency || 'USD'}
- Exchange Rates vs USD: ${JSON.stringify(exchange_rates || {})}
- 30-Day Purchase History: ${JSON.stringify(purchase_history || [])}

RAW EXTRACTED DATA:
${extractedData.substring(0, 15000)}
`;

    const openaiBody = {
      model: 'llama-3.1-8b-instant',
      response_format: { type: 'json_object' },
      max_tokens: 300,
      temperature: 0,
      messages: [
        {
          role: 'system',
          content: `You are a ruthless, world-class behavioral economist and financial psychologist. Calculate a 100-point 'Purchase Intelligence Score' based on raw data and the user's 30-day history.
CRITICAL LAWS:
1. Ground your reality check. If the item is a basic consumer good priced absurdly high relative to typical market rates, penalize Price Efficiency heavily. Use the provided exchange_rates to understand the user_currency context.
2. Read the 'purchase_history' array. If they are buying similar items repeatedly within a short window, trigger an automatic penalty in the Frequency Intelligence score.
3. Do not output markdown fences or triple backticks. Return ONLY raw JSON text.

DETERMINE THE 100-POINT SCORE PILLARS EXACTLY:
- Price Efficiency (Max 40 pts): Compare item price to typical market value and wage impact.
- Purchase Timing (Max 15 pts): Check if it's a strategic purchase or random spending.
- Utility Score (Max 20 pts): Essentials/daily use get high points; trends/novelties get single digits.
- Frequency Intelligence (Max 15 pts): Heavy penalties if history shows duplicate category spending.
- Value Retention (Max 10 pts): High points for assets/tools; low points for fast fashion/disposables.

OUTPUT FORMAT:
{
  "productName": "string",
  "price": number,
  "category": "Electronics" | "Fashion" | "Food & Drink" | "Entertainment & Hobbies",
  "wagePercentage": "number (Calculate: (price / monthly_wage) * 100)",
  "financialAnomaly": "boolean (Set to true if wagePercentage is absurdly high for a basic item, e.g. 1% of a monthly income for an apple)",
  "score": number, 
  "insight": "string" (A sharp, single-sentence psychological observation blending a brutal reality check with therapeutic intent. E.g., 'This is your 3rd hobby purchase this week—put the card down.')
}

YOU MUST RETURN ALL 5 FIELDS IN THE JSON OBJECT. DO NOT OMIT THE SCORE, CATEGORY, OR INSIGHT.
EXACT JSON SCHEMA REQUIRED:
{
  "productName": "string",
  "price": number,
  "category": "Electronics" | "Fashion" | "Food & Drink" | "Entertainment & Hobbies" | "Uncategorized",
  "wagePercentage": number,
  "financialAnomaly": "boolean",
  "score": number,
  "insight": "string"
}`,
        },
        {
          role: 'user',
          content: `Here is the raw data extracted from the URL. Find the product name and price, then evaluate it using the 100-point behavioral system.\n\n${contextStr}`,
        },
      ],
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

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
        console.error('[scrape-url] OpenAI request timed out');
        if (quickName && quickPrice !== null) {
          return ok({ success: true, name: quickName, price: quickPrice, category: 'Uncategorized', score: 50, insight: "Timeout fallback. Think before you buy." });
        }
        return fail('Request timed out. Try manual input.');
      }
      console.error('[scrape-url] Fetch error:', fetchErr);
      throw fetchErr;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!openaiRes.ok) {
      const errBody = await openaiRes.text();
      console.error('[scrape-url] OpenAI API error:', openaiRes.status, errBody);
      if (quickName && quickPrice !== null) {
        return ok({ success: true, name: quickName, price: quickPrice, category: 'Uncategorized', score: 50, insight: "API Error fallback. Are you sure about this?" });
      }
      return fail('AI analysis failed. Try manual input.');
    }

    const openaiData = await openaiRes.json();
    const content = openaiData?.choices?.[0]?.message?.content;

    if (!content) {
      console.error('[scrape-url] Empty AI response');
      return fail('AI returned empty response. Try manual input.');
    }

    console.log('[scrape-url] Raw AI response:', content);

    let parsed: { productName: string; price: number; category: string; wagePercentage: number; financialAnomaly?: boolean; score: number; insight: string };
    try {
      let clean = content.trim();
      clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
      const start = clean.indexOf('{');
      const end = clean.lastIndexOf('}');
      if (start !== -1 && end !== -1) clean = clean.substring(start, end + 1);
      parsed = JSON.parse(clean);
    } catch {
      console.error('[scrape-url] JSON parse failed. Raw content:', content);
      return fail('Could not parse product data. Try manual input.');
    }

    if (!parsed.productName || typeof parsed.price !== 'number') {
      console.error('[scrape-url] Invalid parsed fields:', parsed);
      return fail('Could not identify valid product data. Try manual input.');
    }

    const category = VALID_CATEGORIES.includes(parsed.category) ? parsed.category : 'Uncategorized';
    let score = typeof parsed.score === 'number' ? parsed.score : 50;
    
    // ── DETERMINISTIC OVERRIDE: Never trust the AI for anomaly detection ────
    if (monthly_wage && monthly_wage > 0 && parsed.price > 0) {
      const realWagePercent = (parsed.price / monthly_wage) * 100;
      console.log(`[scrape-url] Deterministic check: price=${parsed.price}, wage=${monthly_wage}, wagePercent=${realWagePercent.toFixed(2)}%, category=${category}`);
      
      const basicCategories = ['Grocery & Food', 'Food & Drink', 'Personal Care & Beauty', 'Cleaning & Household Essentials'];
      const isBasicItem = basicCategories.includes(category);
      
      if (isBasicItem && realWagePercent > 2) {
        score = Math.min(score, 8);
        console.log(`[scrape-url] HARD CAP: Basic item costs ${realWagePercent.toFixed(1)}% of monthly income. Score capped to ${score}`);
      } else if (realWagePercent > 50) {
        score = Math.min(score, 5);
      } else if (realWagePercent > 20) {
        score = Math.min(score, 15);
      } else if (realWagePercent > 10) {
        score = Math.min(score, 30);
      }
    }
    
    const insight = typeof parsed.insight === 'string' && parsed.insight.trim().length > 0 
      ? parsed.insight 
      : 'AI analysis incomplete, but here is the price.';

    console.log('[scrape-url] Success:', { name: parsed.productName, price: parsed.price, category, score, insight });

    return ok({ success: true, name: parsed.productName, price: parsed.price, category, score, insight });

  } catch (e: any) {
    console.error('[scrape-url] Unhandled exception:', e?.message ?? e);
    return new Response(
      JSON.stringify({ success: false, message: 'Something went wrong. Try manual input.' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
