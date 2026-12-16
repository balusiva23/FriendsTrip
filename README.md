# FriendsTrip

**Plan Together. Travel Together.**

FriendsTrip is a private group trip planner built for friends to plan trips, track budgets, split expenses accurately in integer minor units, manage advance contributions & agency payments, chat in real time, share updates, store tickets/notes, and export reports.

---

## Tech Stack (Strictly ₹0 Free-Tier Compatible)

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide React
- **Forms & Charts:** React Hook Form, Zod, Recharts
- **Exports & Notifications:** jsPDF, ExcelJS, Sonner, date-fns
- **Backend:** Firebase Authentication (Google Sign-In) + Cloud Firestore (Spark Plan)
- **Future Mobile Ready:** Pure TypeScript domain types (`src/types/`) and currency/date/finance/backup utilities (`src/utils/`) have zero DOM dependencies and can be reused in React Native + Expo.

---

## Free-Tier Quotas & Limitations (Verified)

1. **Firebase Spark Plan (No-Cost — ₹0, no billing card required):**
   - **Firestore Database:** 1 GiB storage, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day, 10 GiB/month network egress. Requests are blocked cleanly if a daily limit is exceeded (no surprise charges).
   - **Firebase Cloud Storage:** Creating a Storage bucket on new Firebase projects generally requires upgrading to the pay-as-you-go **Blaze** plan. To keep this app strictly ₹0 without billing activation, **Cloud Storage is skipped**. Instead:
     - **Documents & Chat Attachments** support shareable cloud links (Google Drive, Dropbox, ticket URLs) stored in Firestore.
     - **This Device Only** local files are stored in the browser's `IndexedDB` and are clearly labelled as **not backed up to the cloud**.
   - **Automated Firestore Backups / PITR:** Require Blaze. Use the built-in **Download JSON Backup** & **Restore Backup** tools instead.
2. **WhatsApp Integration:**
   - Direct 2-way WhatsApp group chat syncing is **not** available for ₹0 personal apps (WhatsApp Business API does not read personal friend group chats and requires paid BSP/business setup).
   - FriendsTrip provides **one-click WhatsApp sharing** (`wa.me`) for trip invitations, important updates, expense settlement summaries, and document links (always with user confirmation).
3. **Rule-Based Trip Assistant:**
   - Runs 100% locally in your browser using your authorized trip data—no paid AI APIs.
4. **Hosting Options (Strictly ₹0 Free Tiers):**
   - **Vercel Hobby Plan:** Strictly for **personal, non-commercial** projects. Limits: **100 GB Fast Data Transfer/month**, **10 GB Fast Origin Transfer/month**, and **1,000,000 CDN requests/month**. Pauses until next cycle if exceeded (no automatic overage charges).
   - **Netlify Free Plan:** Uses a hard-capped **300 credits/month** pool (no overage charges; pauses until reset if exhausted). Production deploys use 15 credits, bandwidth uses 20 credits/GB (~15 GB max if no deploys), web requests use 2 credits per 10,000 requests, and serverless compute uses 10 credits/GB-hour. Sufficient for a private friend group app with occasional deploys.

---

## Local Development Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Create a Firebase Project (Spark Plan — ₹0)

1. Open [https://console.firebase.google.com/](https://console.firebase.google.com/) and create a project on the **Spark (No-cost)** plan (do not activate billing).
2. In **Project Overview**, register a **Web (`</>`)** app and copy the `firebaseConfig` values.
3. Go to **Build → Authentication → Get started → Sign-in method** and enable both **Google** and **Email/Password**.
4. Go to **Build → Firestore Database → Create database**, choose a nearby region (e.g., `asia-south1`), and start in **Production mode**.
5. Open **Firestore Database → Rules**, copy the entire contents of `firebase/firestore.rules`, paste it in, and click **Publish**.

### 3. Configure `.env.local`

```powershell
Copy-Item .env.example .env.local
```

Fill in the 6 `NEXT_PUBLIC_FIREBASE_*` values from your Firebase Web App config. **Never commit `.env.local` and never place private service-account keys in frontend code.**

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Install on Mobile (PWA — Strictly ₹0, No Play Store Needed)

FriendsTrip includes a Web App Manifest (`src/app/manifest.ts`), Service Worker (`public/sw.js`), and PNG icons (`public/icons/`):
- **Android (Chrome):** Open your deployed HTTPS URL (or `localhost`), tap **Install App** in the menu/Settings (or Chrome menu → **Install app**).
- **iPhone (Safari):** Open the URL in Safari → tap **Share** → **Add to Home Screen**.

---

## Free Deployment Guide (GitHub + Netlify Free)

1. Push your repository to a **free GitHub repository** (confirm `.env.local` is NOT committed).
2. Sign up / log in at [https://www.netlify.com/](https://www.netlify.com/) using your **GitHub account** (stay on the **Free** plan; do not add billing).
3. Click **Add new site → Import an existing project → Deploy with GitHub**, and select your `FriendsTrip` repository.
4. Netlify reads `netlify.toml` (`npm run build`, publish `.next`) and auto-enables its Next.js runtime adapter.
5. Before or right after the first deploy, open **Site configuration → Environment variables → Add a variable** and add all 6 `NEXT_PUBLIC_FIREBASE_*` values from your `.env.local`.
6. Trigger a redeploy (**Deploys → Trigger deploy → Clear cache and deploy site**) so the build picks up the environment variables.
7. Copy your live Netlify URL (e.g. `https://your-site.netlify.app`), then open **Firebase Console → Authentication → Settings → Authorized domains → Add domain** and add `your-site.netlify.app` so Google Sign-In works.

---

## Free Deployment Guide (GitHub + Vercel Hobby)

1. Push your repository to a **free GitHub repository** (verify `git status` never includes `.env.local`).
2. Create a free **Vercel Hobby** account at [https://vercel.com/](https://vercel.com/) (sign in with GitHub).
3. Click **Add New → Project**, import your GitHub repository, and select the **Hobby** plan.
4. In Vercel's **Environment Variables** section, add the 6 `NEXT_PUBLIC_FIREBASE_*` variables from your `.env.local`.
5. Click **Deploy**.
6. After Vercel gives you a live URL (e.g. `https://friendstrip.vercel.app`), open **Firebase Console → Authentication → Settings → Authorized domains → Add domain** and add your Vercel domain so Google Sign-In works in production.

---

## 3-Account End-to-End Test Checklist

Test with **3 separate Gmail accounts** (Friend A, Friend B, Friend C):

1. **Friend A (Primary Admin):**
   - Sign in with Google, create a trip, verify Primary Admin badge and Trip Countdown.
   - Copy the invitation link/code.
2. **Friend B (Member → Co-Admin):**
   - Sign in with Gmail B and join using the invitation code.
   - Add an equal/selected/custom expense, edit it, and confirm edit history is recorded.
   - Send chat messages, reply, edit, and verify real-time sync on Friend A's screen.
   - Verify Friend A can promote Friend B to Co-Admin and publish an Important Update.
3. **Friend C (Member):**
   - Sign in with Gmail C and join using the invitation code.
   - Add a contribution (starts as Waiting Confirmation) and verify Friend A can confirm it.
   - Add an agency booking + multiple installment payments.
   - Add a shared document link, note, and reminder.
4. **Access & Calculation Checks:**
   - Confirm a non-member Gmail account cannot open `/trips/[tripId]`.
   - Confirm **Who Owes Whom** matches manual calculation to the exact rupee/paisa.
   - Export **PDF**, **Excel (.xlsx)**, and **JSON Backup**, and test restoring the JSON backup as a new trip.
   - Test responsive layout in mobile browser view (bottom navigation bar).
