# FriendsTrip

**Plan Together. Travel Together.**

FriendsTrip is a private group trip planner built for friends to organize trips, manage budgets, track expenses accurately, coordinate payments, and stay updated in one place.

---

## Tech Stack (Strictly ₹0 Free-Tier Compatible)

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide React
- **Forms & Validation:** React Hook Form + Zod
- **Notifications & Dates:** Sonner + date-fns
- **Backend:** Firebase Authentication (Google Sign-In) + Cloud Firestore (Spark Free Plan)
- **Future Mobile Ready:** Pure TypeScript domain types (`src/types/`) and currency/date utilities (`src/utils/`) designed for reuse in React Native + Expo.

---

## Local Development Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create a Firebase Project (Free Spark Plan — ₹0)

1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/) and click **Create a project**.
2. Name it `friendstrip` (or any name you prefer). You can keep Google Analytics off or on. **Stay on the Spark (No-cost) plan — do not activate billing.**
3. In **Project Overview**, click the **Web (`</>`)** icon to register a web app (nickname: `FriendsTrip Web`).
4. Copy the `firebaseConfig` values shown on screen.
5. In the left sidebar, open **Build → Authentication → Get started**:
   - Under **Sign-in method**, enable **Google**.
   - Under **Settings → Authorized domains**, ensure `localhost` is listed (it is included by default).
6. In the left sidebar, open **Build → Firestore Database → Create database**:
   - Choose a region near you (e.g., `asia-south1 (Mumbai)`).
   - Start in **Production mode**.
7. Open **Firestore Database → Rules** and paste the contents of `firebase/firestore.rules`, then click **Publish**.
8. **Note about Firebase Cloud Storage:** Creating a Storage bucket in new Firebase projects may ask to upgrade to the Blaze (pay-as-you-go) billing plan. To keep this project strictly ₹0 without billing activation, **skip Firebase Storage** — FriendsTrip uses Firestore for data and supports user-managed document links & local exports instead.

### 3. Configure Environment Variables

1. Copy `.env.example` to `.env.local`:
   ```powershell
   Copy-Item .env.example .env.local
   ```
2. Fill in the `NEXT_PUBLIC_FIREBASE_*` values from your Firebase Web App config.
3. **Never commit `.env.local`** (it is ignored by `.gitignore`) and **never put private service-account keys** in frontend code.

### 4. Start the App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```text
src/
  app/
    login/                 # Google Sign-In
    dashboard/             # Overview, countdown, metrics, recent activity
    trips/
      page.tsx             # My Trips & Join with Invite Code
      create/              # Create a new private trip
      [tripId]/
        page.tsx           # Trip overview, countdown, invite sharing
        members/           # Roles (Primary Admin, Co-Admin, Member) & invites
        expenses/          # Phase 2
        contributions/     # Phase 2
        chat/              # Phase 3
        updates/           # Phase 3
        documents/         # Phase 4
        notes/             # Phase 4
    notifications/         # In-app notifications
    profile/               # User profile & UPI ID
    settings/              # Theme, browser notifications, backend status
  components/              # Reusable UI, layout shell, trip components
  context/                 # AuthContext
  hooks/                   # Real-time Firestore hooks
  lib/                     # firebase.ts, auth.ts, firestore.ts
  types/                   # Shared TypeScript interfaces
  utils/                   # Integer-paise currency, dates, invite helpers
firebase/
  firestore.rules          # Backend security rules
  firestore.indexes.json   # Firestore composite index definitions
```
