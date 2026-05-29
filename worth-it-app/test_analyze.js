async function test() {
  const res = await fetch('https://wjlkcyokpqhhcvsjjqyi.supabase.co/functions/v1/analyze-manual-entry', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer sb_publishable_9-vAUrY-G5Vdq_LHNFT7hQ_-X_2hbYR'
    },
    body: JSON.stringify({
      itemName: "Gucci Belt",
      price: 450,
      currencyCode: "USD",
      weekly_wage: 1000,
      age: 25,
      exchange_rates: {},
      purchase_history: []
    })
  });
  console.log("Status:", res.status);
  const text = await res.text();
  console.log("Response:", text);
}
test();
