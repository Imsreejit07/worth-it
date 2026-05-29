# Findings

This document tracks research, discoveries, constraints, and other system-level findings.

## Discoveries
- **Project Goal:** "Worth It?" app - a financial reality check for Gen-Z.
- **Key Features:** Mobile OTP onboarding, URL scraping, calculating Sweat Factor, Weekly Bleed, and Future Regret.
- **Output:** A Gen-Z styled roast using native Share menus and haptic feedback.
- **Tech Stack:** React Native (Expo) frontend + Supabase backend.
- **Scraping Strategy:** Supabase Edge Function to fetch URL meta tags.

## Constraints
- **Resilience constraint:** If URL parsing fails, must fail gracefully to manual input.
- **Tone constraint:** Sarcastic, brutal Gen-Z roast dynamically tailored to age, country, and percentage of weekly paycheck.
- **UI constraint:** Aesthetic must feel inherently premium and highly appealing to a Gen-Z audience.
