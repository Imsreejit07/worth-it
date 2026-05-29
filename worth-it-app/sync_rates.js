import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing env vars');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function syncRates() {
  const response = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json');
  const data = await response.json();
  
  const rates = {};
  for (const [key, value] of Object.entries(data.usd)) {
    rates[key.toUpperCase()] = Number(value);
  }
  rates['USD'] = 1;

  const { error } = await supabase
    .from('currency_rates')
    .upsert({ 
      base_currency: 'USD', 
      rates: rates,
      last_updated: new Date().toISOString()
    }, { onConflict: 'base_currency' });

  if (error) {
    console.error('Upsert failed:', error);
  } else {
    console.log('Successfully updated rates directly to database!');
  }
}

syncRates();
