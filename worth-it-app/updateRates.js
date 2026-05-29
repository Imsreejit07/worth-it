const fs = require('fs');
const { execSync } = require('child_process');

const rates = fs.readFileSync('rates.json', 'utf8').trim();
const query = `UPDATE currency_rates SET rates = '${rates}' WHERE base_currency = 'USD';`;
fs.writeFileSync('update.sql', query);

try {
  execSync('npx supabase db query --linked -f update.sql', { stdio: 'inherit' });
} catch (e) {
  console.error(e);
}
