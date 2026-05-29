# Supabase SOP

This Standard Operating Procedure governs the integration between the "Worth It?" Expo app and the Supabase backend.

## 1. Authentication
- **Method**: Email/Magic-Link authentication for the MVP (free, no Twilio).
- **Trigger**: Upon successful user creation in `auth.users`, a database trigger (`on_auth_user_created`) automatically inserts a record into `public.profiles`.
- **Constraint**: Do not manually insert into `public.profiles` from the client; always let the trigger handle it. Update profile details (age, country, weekly_wage) afterward using `supabase.from('profiles').update(...)`.

## 2. Database Schema
- `public.profiles` contains: `id` (uuid, primary key), `email`, `name`, `age`, `country`, `weekly_wage`, `created_at`, `updated_at`.
- **RLS**: Row Level Security is enabled. Users can only select, insert, and update their own records where `auth.uid() = id`.

## 3. Edge Function (URL Scraper)
- **Endpoint**: `POST /functions/v1/scrape-url`
- **Input**: `{ "url": "https://example.com/product" }`
- **Output**: JSON payload with `name`, `price`, `currency`, `image_url`, `url`.
- **Error Handling**: Returns HTTP 400 with `error` message if parsing fails. The React Native frontend must catch this error and prompt the user to manually enter the item details.
