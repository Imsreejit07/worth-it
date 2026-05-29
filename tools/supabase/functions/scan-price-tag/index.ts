// scan-price-tag Edge Function
// Receives a base64-encoded image and returns a mock OCR extraction.
// For production, replace the heuristic parser with a real Vision API
// (Google Cloud Vision, OpenAI GPT-4V, or Tesseract).

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Mock product names for the MVP heuristic parser
const MOCK_PRODUCTS = [
  "Premium Wireless Headphones",
  "Designer Sneakers",
  "Smart Watch Pro",
  "Vintage Leather Jacket",
  "Mechanical Keyboard RGB",
  "Artisan Coffee Maker",
  "Limited Edition Hoodie",
  "Bluetooth Speaker",
  "Gaming Mouse",
  "Sunglasses Collection",
];

// Mock price extraction using heuristic simulation
function mockOcrExtraction(imageBase64: string) {
  // In a real implementation, you would:
  // 1. Send the base64 image to Google Cloud Vision API
  //    const visionResult = await fetch('https://vision.googleapis.com/v1/images:annotate', ...)
  // 2. Parse the TEXT_DETECTION response for price patterns ($XX.XX)
  // 3. Extract product name from surrounding text context
  //
  // For this free MVP, we simulate a chaotic price tag read:

  // Use image size as a seed for deterministic but varied results
  const seed = imageBase64.length;
  const productIndex = seed % MOCK_PRODUCTS.length;
  const productName = MOCK_PRODUCTS[productIndex];

  // Generate a "realistic" price between $12.99 and $499.99
  const priceBase = (seed % 487) + 12;
  const priceCents = (seed % 100);
  const price = parseFloat(`${priceBase}.${priceCents.toString().padStart(2, '0')}`);

  // Simulate confidence based on image data length
  // Shorter base64 = lower quality photo = lower confidence
  const confidence = Math.min(0.95, Math.max(0.3, imageBase64.length / 500000));

  return {
    name: productName,
    price,
    confidence: parseFloat(confidence.toFixed(2)),
  };
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { image } = await req.json();

    if (!image || typeof image !== "string") {
      return new Response(
        JSON.stringify({
          success: false,
          message: "No image data provided. Send a base64-encoded image.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Run the mock OCR extraction
    const result = mockOcrExtraction(image);

    // If confidence is too low, tell the client to fallback to manual
    if (result.confidence < 0.5) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `Low confidence read (${(result.confidence * 100).toFixed(0)}%). The price tag was too blurry. Try manual input!`,
          confidence: result.confidence,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        name: result.name,
        price: result.price,
        confidence: result.confidence,
        message: `Extracted "${result.name}" at $${result.price} with ${(result.confidence * 100).toFixed(0)}% confidence.`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        message: "Failed to process image. Try manual input instead.",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
