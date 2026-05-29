const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function run() {
  const res = await fetch('https://open.er-api.com/v6/latest/USD');
  const data = await res.json();
  const rates = { ...data.rates, USD: 1.0 };
  const { error } = await supabase.from('currency_rates').update({ rates }).eq('base_currency', 'USD');
  if (error) console.error(error);
  else console.log('Successfully updated rates in Supabase via JS client');
}

run();
