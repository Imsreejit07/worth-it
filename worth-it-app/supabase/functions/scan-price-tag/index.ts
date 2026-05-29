import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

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
      console.error('[scan-price-tag] GROQ_API_KEY not set');
      return fail('AI service not configured. Use manual input.');
    }

    let body: any;
    try {
      body = await req.json();
    } catch (e) {
      console.error('[scan-price-tag] Failed to parse request body:', e);
      return fail('Invalid request body.');
    }

    const { image, monthly_wage, wage_currency, target_currency, exchange_rates, purchase_history, custom_prompt, roastLevel = 4 } = body;

    if (!image || typeof image !== 'string') {
      return fail('No image provided');
    }

    let personaInstructions = "";
    switch(roastLevel) {
      case 1:
        personaInstructions = "TONE: The Polite Banker. Professional, objective, and supportive. Use 1-2 professional emojis (📊, 💡, 🏦). Focus on budgeting and sensible advice. NEVER use insults or sarcasm.";
        break;
      case 2:
        personaInstructions = "TONE: The Disappointed Parent. Guilt-tripping, sighing, and lecturing. Use emojis like 🤦‍♂️, 📉, 🛋️. Tell the user you aren't mad, just disappointed in their financial choices.";
        break;
      case 3:
        personaInstructions = "TONE: The Sarcastic Friend. Witty, mocking, and playful. Use emojis like 🤡, 💸, 💅. Make fun of the item they are buying and tease their spending habits.";
        break;
      case 4:
      default:
        personaInstructions = "TONE: The Unhinged Savage. Ruthless, devastating, and brutal. Use aggressive emojis like 💀, 🚨, 🗑️. Roast their existence, their income, and tell them their wallet hates them. Show zero mercy.";
        break;
    }

    const ratesWithUsd = { ...(exchange_rates || {}), USD: 1.0 };

const contextStr = `
Context:
- User Monthly Income: ${monthly_wage || 'Unknown'} ${wage_currency || 'USD'}
- User Target Currency Code: ${target_currency || wage_currency || 'USD'}
- Exchange Rates vs USD: ${JSON.stringify(ratesWithUsd)}
- 30-Day Purchase History: ${JSON.stringify(purchase_history || [])}
${custom_prompt ? `- User Custom Instructions: ${custom_prompt}` : ''}
`;

    const openaiBody = {
      model: 'meta-llama/llama-4-scout-17b-16e-instruct',
      response_format: { type: 'json_object' },
      max_tokens: 300,
      temperature: 0.8,
      messages: [
        {
          role: 'system',
          content: `${personaInstructions}
CRITICAL RULE: You must be highly creative. Vary your sentence structures. Never use the exact same phrases or jokes across different scans. The tone must perfectly match the assigned persona.
CRITICAL TONE RULE: NEVER state the specific price or any numbers in the aiMessage. You are terrible at math and currency conversion, so DO NOT attempt it. Simply refer to the cost vaguely (e.g., "spending that much money", "wasting your cash"). The exact converted price is already shown on the UI above your message.
          
Calculate a 100-point 'Purchase Intelligence Score' based on raw data and the user's 30-day history.
CRITICAL LAWS:
1. Ground your reality check. If the item is a basic consumer good priced absurdly high relative to typical market rates, penalize Price Efficiency heavily. Use the provided exchange_rates to understand the wage_currency context.
2. Read the 'purchase_history' array. If they are buying similar items repeatedly within a short window, trigger an automatic penalty in the Frequency Intelligence score.
3. Detect the currency of the price tag based on the image (e.g., symbol, language, context). Output the standard 3-letter ISO code (e.g., USD, EUR, INR, JPY).
4. Do not output markdown fences or triple backticks. Return ONLY raw JSON text.
5. If you absolutely cannot read or detect a valid price anywhere in the image, you MUST return "Price not found" for the productName, and 0 for the price. DO NOT guess or hallucinate prices for random objects.

7. You are a strict categorization engine. You MUST classify the scanned item into EXACTLY ONE of the following 26 categories. You must output the exact string as written below, including spaces and ampersands. Do not invent new categories.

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

DETERMINE THE 100-POINT SCORE PILLARS EXACTLY (BE OBJECTIVE BUT STRICT):
WARNING: Do not automatically give 60, but do not automatically give 0 either. Give a fair, balanced score based on REAL VALUE.
CRITICAL OVERRIDE: Evaluate the price strictly against standard local market rates in the user's currency. Do NOT convert to USD. Compare the price to the user's Monthly Income. If the item costs an absurdly high percentage of their wage for what it is (e.g., spending 2.5% of a monthly income on a single piece of fruit), it is a severe financial anomaly. You MUST cap the FINAL TOTAL SCORE at a maximum of 10. Do not let Utility or Frequency points inflate the score of a scam.
- Price Efficiency (Max 40 pts): 30-40 for actual deals/sales. 20-29 for standard MSRP. 0-19 for overpriced luxury/markup. ZERO if the price is a ridiculous anomaly.
- Purchase Timing (Max 15 pts): 10-15 for planned/necessary timing. 5-9 for casual buying. 0-4 for obvious impulsive cravings.
- Utility Score (Max 20 pts): 15-20 for daily essentials (groceries/hygiene). 10-14 for high-use quality items. 0-9 for pure novelties/treats.
- Frequency Intelligence (Max 15 pts): 10-15 if it's a rare/unique purchase. 0-5 if the user buys this category constantly.
- Value Retention (Max 10 pts): 8-10 for assets/tools that last years. 3-7 for long-lasting clothes. 0-2 for single-use or fast food.

OUTPUT FORMAT:
{
  "productName": "string",
  "price": number,
  "detectedCurrencyCode": "string (e.g. USD, EUR, JPY, INR, GBP)",
  "category": "string (Must be exactly one of the 26 allowed strings)",
  "wagePercentage": "number (Calculate: (price / monthly_wage) * 100)",
  "financialAnomaly": "boolean (Set to true if wagePercentage is absurdly high for a basic item, e.g. 1% of a monthly income for an apple)",
  "reasoning": "string (Think step-by-step here. If the wagePercentage is absurdly high for a basic item, explicitly state that it is a scam and you must set financialAnomaly to true.)",
  "score": number, 
  "insight": "string (One short sentence of factual analysis)",
  "aiMessage": "string (1-2 sentences matching the exact persona instructed above. Tone is critical.)"
}

YOU MUST RETURN ALL FIELDS IN THE JSON OBJECT.
EXACT JSON SCHEMA REQUIRED:
{
  "productName": "string",
  "price": number,
  "detectedCurrencyCode": "string",
  "category": "string",
  "wagePercentage": number,
  "financialAnomaly": "boolean",
  "reasoning": "string",
  "score": number,
  "insight": "string",
  "aiMessage": "string"
}

${contextStr}
`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${image}`,
                detail: 'low',
              },
            },
            {
              type: 'text',
              text: 'Extract the product name and price from this price tag. Provide the 100-point score and insight.',
            },
          ],
        },
      ],
    };

    // ── OpenAI call with 30s timeout ──────────────────────────────────────────
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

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
        console.error('[scan-price-tag] OpenAI request timed out');
        return fail('Request timed out. Try again.');
      }
      console.error('[scan-price-tag] Fetch error:', fetchErr);
      throw fetchErr;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!openaiRes.ok) {
      const errBody = await openaiRes.text();
      console.error('[scan-price-tag] OpenAI API error:', openaiRes.status, errBody);
      return fail(`AI API Error: ${openaiRes.status} - ${errBody}`);
    }

    const openaiData = await openaiRes.json();
    const content = openaiData?.choices?.[0]?.message?.content;

    if (!content) {
      console.error('[scan-price-tag] Empty AI response');
      return fail('AI returned empty response');
    }

    console.log('[scan-price-tag] Raw AI response:', content);

    // ── Parse JSON — strip any accidental fences as a safety net ─────────────
    let parsed: { productName: string; price: number; detectedCurrencyCode: string; category: string; wagePercentage: number; financialAnomaly?: boolean; score: number; insight: string; aiMessage: string; };
    try {
      let clean = content.trim();
      clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
      const start = clean.indexOf('{');
      const end = clean.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        clean = clean.substring(start, end + 1);
      }
      parsed = JSON.parse(clean);
    } catch (parseErr: any) {
      console.error('[scan-price-tag] JSON parse failed. Raw content:', content);
      return fail(`Parse Error: ${parseErr?.message}. Content: ${content.substring(0, 100)}`);
    }

    if (!parsed.productName || typeof parsed.price !== 'number') {
      console.error('[scan-price-tag] Invalid parsed fields (missing name/price):', parsed);
      return fail(`Validation Error: Missing name or price. Parsed: ${JSON.stringify(parsed)}`);
    }

    if (parsed.price === 0 || parsed.productName.toLowerCase().includes('price not found')) {
      console.error('[scan-price-tag] AI explicitly failed to find a price:', parsed);
      return fail('Price not found. Please enter it manually.');
    }

    const category = VALID_CATEGORIES.includes(parsed.category) ? parsed.category : 'Miscellaneous';
    let score = typeof parsed.score === 'number' ? parsed.score : 50;
    
    // ── DETERMINISTIC OVERRIDE: Never trust the AI for anomaly detection ────
    // Calculate wagePercentage ourselves in pure math, then hard-cap.
    if (monthly_wage && monthly_wage > 0 && parsed.price > 0) {
      const realWagePercent = (parsed.price / monthly_wage) * 100;
      console.log(`[scan-price-tag] Deterministic check: price=${parsed.price}, wage=${monthly_wage}, wagePercent=${realWagePercent.toFixed(2)}%, category=${category}`);
      
      const basicCategories = ['Grocery & Food', 'Personal Care & Beauty', 'Cleaning & Household Essentials'];
      const isBasicItem = basicCategories.includes(category);
      
      // For basic items (food, toiletries): if > 2% of monthly income, it's a scam
      // For any item: if > 20% of monthly income, it's extremely risky
      if (isBasicItem && realWagePercent > 2) {
        score = Math.min(score, 8);
        console.log(`[scan-price-tag] HARD CAP TRIGGERED: Basic item costs ${realWagePercent.toFixed(1)}% of monthly income. Score capped to ${score}`);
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

    // Execute strict mathematical conversion
    // We expect user_currency to be passed as the CODE (e.g. 'USD') from snap.tsx
    const targetCurrency = user_currency || 'USD';
    let finalPrice = parsed.price;

    // Robustly extract or map currency
    let rawCurrency = String(parsed.detectedCurrencyCode || targetCurrency).trim().toUpperCase();
    
    // Map common symbols/words if the LLM hallucinated them
    const currencyMap: Record<string, string> = {
      '$': 'USD', 'US$': 'USD', 'USD': 'USD',
      '€': 'EUR', 'EUR': 'EUR',
      '£': 'GBP', 'GBP': 'GBP',
      '₹': 'INR', 'INR': 'INR', 'RS': 'INR', 'RS.': 'INR',
      '¥': 'JPY', 'JPY': 'JPY', 'YEN': 'JPY',
      'A$': 'AUD', 'AUD': 'AUD',
      'CA$': 'CAD', 'CAD': 'CAD',
      'C$': 'CAD',
      'S$': 'SGD', 'SGD': 'SGD',
      'CHF': 'CHF', 'KRW': 'KRW', '₩': 'KRW',
      'RUB': 'RUB', '₽': 'RUB',
      'ZAR': 'ZAR', 'R': 'ZAR',
      'BRL': 'BRL', 'R$': 'BRL'
    };

    let itemCurrency = targetCurrency;
    
    // 1. Check direct symbol/word map
    if (currencyMap[rawCurrency]) {
      itemCurrency = currencyMap[rawCurrency];
    } else {
      // 2. Fallback to 3-letter extraction if it embedded it in a sentence
      const match = rawCurrency.match(/[A-Z]{3}/);
      if (match && currencyMap[match[0]]) {
        itemCurrency = match[0];
      } else if (match && exchange_rates && exchange_rates[match[0]]) {
        // Trust any 3-letter code if it exists in our rates db
        itemCurrency = match[0];
      }
    }

    if (itemCurrency !== targetCurrency && exchange_rates && Object.keys(exchange_rates).length > 0) {
      const rateFrom = itemCurrency === 'USD' ? 1 : exchange_rates[itemCurrency];
      const rateTo = targetCurrency === 'USD' ? 1 : exchange_rates[targetCurrency];
      
      if (rateFrom && rateTo) {
        finalPrice = (parsed.price / rateFrom) * rateTo;
      }
    }

    console.log('[scan-price-tag] Success:', { name: parsed.productName, originalPrice: parsed.price, originalCurrency: itemCurrency, convertedPrice: finalPrice, targetCurrency, category, score, insight });

    return ok({ 
      success: true, 
      name: parsed.productName, 
      price: finalPrice, 
      original_currency: targetCurrency,
      category, 
      score, 
      insight,
      aiMessage: parsed.aiMessage
    });

  } catch (err: any) {
    console.error('[scan-price-tag] Unhandled exception:', err?.message ?? err);
    return new Response(
      JSON.stringify({ success: false, message: 'Something went wrong. Try manual input.' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
