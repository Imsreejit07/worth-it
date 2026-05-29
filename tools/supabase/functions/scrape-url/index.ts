// Deno Edge Function for URL Scraping
// Supabase Deno environment
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();

    if (!url) {
      throw new Error("No URL provided");
    }

    // Fetch the HTML content
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'WorthItApp/1.0 (Scraper)',
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch URL: ${response.status} ${response.statusText}`);
    }

    const html = await response.text();

    // Basic regex-based meta tag scraping
    const getMetaTag = (html: string, property: string) => {
      const regex = new RegExp(`<meta[^>]*property=["']${property}["'][^>]*content=["']([^"']*)["']`, 'i');
      const match = html.match(regex);
      return match ? match[1] : null;
    };

    const getTitle = (html: string) => {
      const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      return match ? match[1] : null;
    };

    const title = getMetaTag(html, 'og:title') || getTitle(html) || 'Unknown Item';
    const image_url = getMetaTag(html, 'og:image') || null;
    const priceMeta = getMetaTag(html, 'product:price:amount') || null;
    const currencyMeta = getMetaTag(html, 'product:price:currency') || 'USD';

    let price = 0;
    if (priceMeta) {
      price = parseFloat(priceMeta);
    } else {
      // Fallback: try to find a price-like string in the title or a specific meta
      const priceRegex = /\$?(\d+(?:\.\d{2})?)/;
      const titleMatch = title.match(priceRegex);
      if (titleMatch) {
         price = parseFloat(titleMatch[1]);
      }
    }

    const data = {
      name: title.trim(),
      price: price,
      currency: currencyMeta,
      image_url: image_url,
      url: url,
    };

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
