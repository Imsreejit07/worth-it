import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://wjlkcyokpqhhcvsjjqyi.supabase.co';
const SUPABASE_KEY = 'sb_publishable_9-vAUrY-G5Vdq_LHNFT7hQ_-X_2hbYR';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function test() {
  const { data, error } = await supabase.from('currency_rates').select('*');
  console.log('Error:', error);
  if (data && data.length > 0) {
    console.log('Base:', data[0].base_currency);
    console.log('Last Updated:', data[0].last_updated);
    console.log('Rates snippet:', Object.keys(data[0].rates).slice(0, 5), data[0].rates['USD'], data[0].rates['EUR'], data[0].rates['INR']);
  }
}

test();
