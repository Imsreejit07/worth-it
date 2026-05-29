# Project Constitution (claude.md)

This document maps the project state and sets behavioral and architectural invariants.

## Data Schemas
*(Defined in gemini.md)*

## Behavioral Rules
1. **Prioritize reliability over speed.**
2. **Never guess at business logic.**
3. No code is written in `tools/` (or app codebase) until schemas are defined and Blueprint is approved.
4. **Resilience:** If the URL scraper fails to read a pasted link, gracefully fallback to a manual input screen without crashing.
5. **Dynamic Tone:** Roast generation must be sarcastic, brutal, and dynamically tailored to the user's specific age, country, and weekly wage cost percentage.
6. **Aesthetic:** Design an inherently premium, cool, trendy theme and layout highly appealing to a Gen-Z audience.
7. Use `.tmp/` for all intermediate workspace operations, where applicable.

## Architectural Invariants
- **Layer 1: Architecture (`architecture/`):** All SOPs go here. If logic changes, update SOPs first.
- **Layer 2: Navigation (Decision Making):** The reasoning layer to coordinate logic between backend Edge Functions and frontend React Native flows.
- **Layer 3: Tools (`tools/` & Backend):** Atomic scripts reading secrets/configs from `.env`. Edge functions will be deterministic, modular scripts.
