CREATE POLICY "Allow public read access to currency_rates" ON currency_rates FOR SELECT USING (true);
