import fs from 'fs';

async function test() {
  // Use the latest artifact image
  const image = fs.readFileSync('C:/Users/sreej/.gemini/antigravity/brain/74cb0fca-91e5-448d-885a-d21c6d8b33bc/media__1779693239419.png').toString('base64');
  
  const payload = {
    image,
    weekly_wage: 1000,
    user_currency: 'INR',
    exchange_rates: {
      USD: 1,
      EUR: 0.859,
      INR: 95.82,
      JPY: 150
    },
    purchase_history: []
  };

  const res = await fetch('https://wjlkcyokpqhhcvsjjqyi.supabase.co/functions/v1/scan-price-tag', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // We don't have the anon key. Wait, we DO have the anon key from .env!
      'Authorization': 'Bearer sb_publishable_9-vAUrY-G5Vdq_LHNFT7hQ_-X_2hbYR'
    },
    body: JSON.stringify(payload)
  });

  const text = await res.text();
  console.log('Response:', res.status, text);
}

test().catch(console.error);
