# Worth It? 🛍️💸

"Worth It" is an aggressive, AI-powered financial intervention app built for Gen Z. It judges your impulsive purchases, roasts your spending habits, and actively stops you from wasting money.

The platform is divided into two primary environments: the **Mobile Application** (for users) and the **Admin Dashboard** (for platform moderation).

---

## 📱 Mobile App (`worth-it-app`)
Built with **React Native (Expo)**, this is the main consumer application where users interact with the AI.

### Core Features
- **Price Tag Scanner:** Snap a picture of a price tag in any currency, and the AI will analyze the item against your monthly income.
- **The Roast Engine:** An unhinged AI that mercilessly roasts your financial decisions across four customizable difficulty levels (from "Polite Banker" to "Unhinged Savage").
- **Financial Analytics:** Track your "Total Saved" vs your impulsive urges over time, including discipline scores.

### Tech Stack
- React Native & Expo Router
- Supabase Auth & PostgreSQL
- Supabase Edge Functions (Deno)
- LLaMA Models (via Groq/Supabase integration)

---

## 💻 Admin Dashboard (`worth-it-admin`)
Built with **Next.js**, this serves as the global command center for monitoring the platform and moderating users.

### Core Features
- **Global Operations Feed:** A live WebSocket feed of every purchase scan happening worldwide.
- **Roast Lab:** Live-edit the underlying AI system prompts to tweak how aggressive the "Worth It" AI is.
- **User Moderation:** View user profiles, financial stats, and instantly flag or suspend bad actors.

### Tech Stack
- Next.js 16 (App Router)
- Supabase Admin SDK
- Tailwind-styled Vanilla CSS

---

## 🚀 Getting Started

### Prerequisites
You will need Node.js and a linked Supabase project.

### Running the Mobile App
```bash
cd worth-it-app
npm install
npx expo start
```

### Running the Admin Dashboard
```bash
cd worth-it-admin
npm install
npm run dev
```

---

## 🗄️ Database
This project relies heavily on Supabase. To sync the database migrations, push the edge functions, and set up your local database, utilize the Supabase CLI inside the `worth-it-app` directory.

```bash
cd worth-it-app
npx supabase start
```
