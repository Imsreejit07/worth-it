# Task Plan

This document outlines the phases, goals, and checklists for the automation build.

## Phase 1: B - Blueprint
- [x] Ask the user 5 Discovery Questions
- [x] Define JSON Data Schema in `gemini.md`
- [ ] Obtain approval on Blueprint and task plan (Implementation Plan)

## Phase 2: L - Link
- [ ] Setup Supabase project and `.env` credentials
- [ ] Verify Supabase Auth (Mobile OTP) and Database connectivity
- [ ] Setup basic Expo app to verify native API readiness (Share, Haptics)

## Phase 3: A - Architect
- [ ] Create SOPs in `architecture/` for Authentication, Scraping, and Roast Logic
- [ ] Build atomic Supabase Edge Function for URL scraping
- [ ] Implement core math logic for Sweat Factor, Weekly Bleed, Future Regret
- [ ] Implement dynamic Roast Generator logic

## Phase 4: S - Stylize
- [ ] Design Gen-Z focused UI in Expo (React Native)
- [ ] Implement responsive layouts, animations, and Haptic feedback
- [ ] Format the "Share the Shame" payload for native Share API

## Phase 5: T - Trigger
- [ ] Deploy Edge Function to Supabase
- [ ] Final end-to-end testing of app flows (Onboarding -> Scrape/Input -> Roast -> Share)
- [ ] Finalize Maintenance Log in `gemini.md`
