# HabitSheet Setup & Deployment Guide (Windows PowerShell)

Everything in this stack runs on **permanent free tiers** (Firebase Spark plan + Vercel Hobby plan) with **no credit card required**.

---

## Step 1: Create Your Free Firebase Project

1. Open [https://console.firebase.google.com/](https://console.firebase.google.com/) and click **Create a project** (or **Add project**).
2. Enter a project name (e.g. `habitsheet-app`), optionally disable Google Analytics, and click **Create project**.

---

## Step 2: Enable Email/Password Authentication

1. In the left sidebar, open **Build → Authentication** and click **Get started**.
2. On the **Sign-in method** tab, click **Email/Password**.
3. Toggle **Enable** on (leave "Email link (passwordless)" off) and click **Save**.

---

## Step 3: Create Cloud Firestore (Production Mode)

1. In the left sidebar, open **Build → Firestore Database** and click **Create database**.
2. Choose a region close to you (e.g., `asia-south1` for India) and click **Next**.
3. Select **Start in production mode** and click **Create**.

---

## Step 4: Deploy Firestore Security Rules (`firestore.rules`)

You can deploy `habitsheet/firestore.rules` using either the Firebase Console or the Firebase CLI.

### Option A — Firebase Console (Easiest, 30 seconds)
1. In Firebase Console → **Firestore Database → Rules** tab.
2. Copy the entire contents of `habitsheet/firestore.rules` and paste it into the editor, replacing the default rules.
3. Click **Publish**.

### Option B — Firebase CLI (PowerShell)
```powershell
npm install -g firebase-tools
firebase login
cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main\habitsheet"
firebase init firestore
# Select your existing project, keep "firestore.rules" as the rules file
firebase deploy --only firestore:rules
```

---

## Step 5: Get Your Firebase Web Config & Create `.env`

1. In Firebase Console, click the **gear icon** next to **Project Overview → Project settings**.
2. Under **Your apps**, click the **Web (`</>`)** icon, give it a nickname (e.g. `HabitSheet Web`), and click **Register app** (no need to enable Firebase Hosting).
3. Copy the values inside `firebaseConfig`.
4. Create `habitsheet/frontend/.env` from `.env.example` in PowerShell:

```powershell
cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main\habitsheet\frontend"
Copy-Item .env.example .env
notepad .env
```

Paste your real Firebase values into `.env`:
```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

---

## Step 6: Install Dependencies, Test, and Run Locally

From `habitsheet/frontend` in PowerShell:

```powershell
cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main\habitsheet\frontend"
npm install
npm test
npm run build
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Step 7: Push Safely to GitHub (Without `.env` or Secrets)

Both `habitsheet/.gitignore` and `habitsheet/frontend/.gitignore` are already configured to ignore:
- `.env`, `.env.local`, `.env.*.local`, `*.env` (your Firebase keys stay local only)
- `node_modules/`, `dist/`, `dist-ssr/`
- `serviceAccountKey.json`, `*firebase-adminsdk*.json`, `.firebase/`

Files that **should** be pushed include `habitsheet/frontend/.env.example`, `habitsheet/frontend/vercel.json`, `habitsheet/firestore.rules`, `habitsheet/frontend/src/`, `package.json`, `README.md`, `SETUP.md`, and `CHANGELOG.md`.

Run in PowerShell from your repository root (`Habit-Tracker-main`):

```powershell
cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main"

# 1. Confirm .env is ignored by Git (should print the .gitignore rule)
git check-ignore -v habitsheet/frontend/.env

# 2. Check current status
git status
```

> If `.env` was ever tracked in an older commit, untrack it without deleting your local file:
> ```powershell
> git rm --cached habitsheet/frontend/.env
> ```

Now stage, double-check, commit, and push:

```powershell
git add .
git status   # Confirm .env, node_modules/, dist/, and serviceAccountKey.json are NOT listed
git commit -m "Migrate HabitSheet to Firebase Auth + Cloud Firestore"
git push origin main
```

*(If your default branch is `master`, replace `main` with `master`. If you are pushing to a brand-new GitHub repo, run `git remote add origin https://github.com/<your-username>/<your-repo>.git` first, then `git push -u origin main`.)*

---

## Step 8: Deploy & Redeploy on Vercel (Free)

1. Open [https://vercel.com/](https://vercel.com/) and select your existing project (or click **Add New… → Project** and import your GitHub repository).
2. Under **Settings → Build and Deployment**:
   - **Root Directory**: `habitsheet/frontend`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Go to **Settings → Environment Variables** and add all 6 `VITE_FIREBASE_*` variables from your local `habitsheet/frontend/.env` (apply to **Production**, **Preview**, and **Development**):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
4. **Redeploy so the env vars are baked into the Vite bundle:**
   - Open the **Deployments** tab → click **`...`** on the latest deployment → click **Redeploy** (leave "Use existing Build Cache" unchecked if you just added/changed env vars).
   - Once complete, `habitsheet/frontend/vercel.json` ensures refreshing `/login` or any route works without 404 errors.

---

## Step 9: Add Authorized Domains in Firebase

1. Open [Firebase Console](https://console.firebase.google.com/) → your project → **Build → Authentication → Settings → Authorized domains**.
2. Confirm `localhost` is present (for local dev).
3. Click **Add domain** and add your live Vercel domain without `https://` (for example: `habit-tracker-woad-nine.vercel.app`, plus any custom domain you use).
4. Open your live Vercel URL, refresh `/login`, sign up/sign in, check a habit, then close and reopen the browser to confirm login persistence.

---

## Optional: Migrate Existing MongoDB Data to Firestore

Passwords cannot be exported from MongoDB/bcrypt, so first **Sign Up** in the new Firebase app with your existing email address.

1. In Firebase Console → **Authentication → Users**, copy your new **User UID**.
2. In Firebase Console → **Project settings → Service accounts**, click **Generate new private key**, and save the downloaded file as `habitsheet/scripts/serviceAccountKey.json`.
3. Run the migration script in PowerShell:

```powershell
cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main\habitsheet\scripts"
npm install
$env:MONGODB_URI="mongodb://localhost:27017"
$env:DATABASE_NAME="habitsheet"
$env:SOURCE_EMAIL="your-email@example.com"
$env:FIREBASE_UID="paste-your-firebase-uid-here"
node migrate-from-mongo.js
```

4. Delete `serviceAccountKey.json` afterward so no admin credentials remain on disk.
