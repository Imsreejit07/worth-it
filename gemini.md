# System Configuration & Data Schema (gemini.md)

This file contains the JSON data schema, rules, and the long-term maintenance log.

## Input Schema

**User Profile:**
```json
{
  "id": "uuid",
  "email": "string",
  "name": "string",
  "age": "number",
  "country": "string",
  "weekly_wage": "number"
}
```

**Purchase Input (Raw or Scraped):**
```json
{
  "url": "string (optional)",
  "name": "string",
  "price": "number",
  "currency": "string",
  "image_url": "string (optional)"
}
```

## Output Schema

**Calculated Payload (The Roast):**
```json
{
  "item_name": "string",
  "item_price": "number",
  "sweat_factor_hours": "number",
  "weekly_bleed_percent": "number",
  "future_regret_value": "number",
  "roast_message": "string"
}
```

## Rules & Constants
- Backend-as-a-Service: Supabase (Auth, Postgres, Edge Functions)
- Edge Function Scraper: Fallback gracefully to manual input if URL parsing fails.
- Investment Assumption for Future Regret: 7% annual return over 10 years.
- UI/UX: Gen-Z aesthetic, dark mode focused, aggressive but visually appealing.
- Haptics: Trigger native vibrations on roast delivery.

## Maintenance Log
- **2026-05-24**: Initialized configuration template.
- **2026-05-24**: Defined JSON Input/Output schemas and Core Rules for the "Worth It?" app based on Discovery Phase.
- **2026-05-24**: Finalized architecture. B.L.A.S.T protocol execution completed. App transitions to long-term stability and user deployment phase.
