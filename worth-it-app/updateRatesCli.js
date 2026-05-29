const fs = require('fs');
const { execSync } = require('child_process');

async function run() {
  const res = await fetch('https://open.er-api.com/v6/latest/USD');
  const data = await res.json();
  const rates = { ...data.rates, USD: 1.0 };
  
  // Escape single quotes if any (though JSON strings shouldn't have unescaped ones)
  const ratesJson = JSON.stringify(rates).replace(/'/g, "''");
  
  const sql = `UPDATE currency_rates SET rates = '${ratesJson}'::jsonb WHERE base_currency = 'USD';`;
  fs.writeFileSync('update.sql', sql);
  
  try {
    execSync('npx supabase db query --linked -f update.sql', { stdio: 'inherit' });
    console.log("Database updated successfully via SQL!");
  } catch (err) {
    console.error("SQL update failed");
  }
}
run();
