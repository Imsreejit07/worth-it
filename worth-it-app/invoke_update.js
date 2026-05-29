async function invoke() {
  const res = await fetch('https://wjlkcyokpqhhcvsjjqyi.supabase.co/functions/v1/update-currency', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer sb_publishable_9-vAUrY-G5Vdq_LHNFT7hQ_-X_2hbYR'
    },
    body: JSON.stringify({})
  });
  const data = await res.text();
  console.log('Result:', res.status, data);
}

invoke();
