# Aesthetic Habit Tracker (Firebase + React + TypeScript)

A fast, offline-ready Habit Tracker crafted to match the **Aesthetic Plum & Blush Pink Bullet Journal** design with daily, weekly, and monthly tracking, circular donut progress gauges, 0.00%–80.00% velocity area curves, and persistent Email/Password authentication.

---

## Visual Design Highlights

1. **Header & Typography**:
   - Fluid cursive script title **"Habit Tracker"** in rich deep plum (`#8D2D5B`).
   - Month & Year switcher with quick "Today" navigation.
   - User profile dropdown and "+ Add Habit" modal trigger.

2. **Top Analytics Section**:
   - **Circular Donut Gauge**: Lavender track ring (`#D7C7E1`) with deep plum progress arc (`#8D2D5B`), dynamic **Total Completed %** in center with subtitle.
   - **Daily Velocity Area Curve**: Y-axis scaled from `0.00%` to `80.00%`, soft pink gradient fill, vibrant pink curve line (`#EE78A7`), and distinct pink dots on each day (1 to 31).

3. **Daily Habits Table**:
   - Columns: `#`, `Daily Habits`, days `1` to `31`, `TOTAL` count, and `% COMPLETED` horizontal plum bar charts (`#8D2D5B`).
   - Custom Pink Checkboxes: soft pink border (`#F3A8C7`) with white checkmark when completed.
   - Bottom Summary Bar: Lavender row (`#DFD2E6`) with daily total completion counts, and the **peak day** (highest completed count) highlighted in bold plum (`#8D2D5B`) with white text.

4. **Weekly & Monthly Habits Tables**:
   - **Weekly Habits**: Columns `#`, `Weekly Habits`, `Week 1`, `Week 2`, `Week 3`, `Week 4`, `Week 5` with interactive checkboxes.
   - **Monthly Habits**: Columns `#`, `Monthly Habits`, `Done` with interactive checkbox.

5. **Authentication**:
   - **Email + Password Sign In** and **Create Account (Sign Up)** tabs, plus **Forgot password?** email reset.
   - Persistent Firebase Auth sessions (`browserLocalPersistence`) that stay signed in across browser/device restarts until you explicitly click **Sign out**.

---

## Tech Stack (100% Free Forever)

- **Authentication**: Firebase Authentication (Email/Password provider)
- **Database**: Cloud Firestore (Spark free plan) with IndexedDB offline persistence
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts, Lucide Icons, Date-fns, Zustand
- **Hosting**: Vercel (free tier) with SPA routing (`vercel.json`)

---

## Quick Start

See [SETUP.md](./SETUP.md) for beginner-friendly, step-by-step Windows PowerShell instructions covering:
- Creating your free Firebase project and enabling Email/Password Auth + Cloud Firestore
- Configuring `.env` and deploying `firestore.rules`
- Running locally (`npm run dev`), building (`npm run build`), and running unit tests (`npm test`)
- Deploying to Vercel with environment variables and Firebase Authorized Domains
- (Optional) Migrating existing MongoDB data using `scripts/migrate-from-mongo.js`
