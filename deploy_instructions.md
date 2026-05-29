# Supabase Edge Function Deployment SOP

Follow these steps to deploy the `scrape-url` Deno Edge Function to your live Supabase cloud project.

## Prerequisites
1. Ensure Docker is installed and running on your machine (Supabase CLI requires it to bundle Edge Functions).
2. Install the Supabase CLI globally:
   ```bash
   npm install -g supabase
   ```

## Deployment Steps

1. **Login to Supabase**
   Link the CLI to your Supabase account:
   ```bash
   supabase login
   ```

2. **Initialize the Project**
   (If you haven't already initialized the local directory):
   Navigate to the `tools/` directory and link your project:
   ```bash
   cd d:\app_dev\tools
   supabase link --project-ref <your-project-id>
   ```

3. **Deploy the Function**
   Push the local Edge Function to your live cloud environment:
   ```bash
   supabase functions deploy scrape-url --no-verify-jwt
   ```
   > [!TIP]
   > We use `--no-verify-jwt` here so the function can be called anonymously without requiring an authenticated user token, since it's just scraping public URL metadata.

4. **Verify Deployment**
   Check your Supabase Dashboard under "Edge Functions" to confirm `scrape-url` is active. You can test it by running:
   ```bash
   curl -X POST https://<your-project-id>.supabase.co/functions/v1/scrape-url \
     -H "Authorization: Bearer <your-anon-key>" \
     -H "Content-Type: application/json" \
     -d '{"url": "https://example.com"}'
   ```
