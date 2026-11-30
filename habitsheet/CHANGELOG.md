# Changelog — Firebase Migration, Speed Optimization & Persistent Login

## Added Files
- `habitsheet/firestore.rules` — Owner-only Firestore security rules (`users/{uid}/**`).
- `habitsheet/SETUP.md` — Step-by-step Windows PowerShell setup, rules deployment, Vercel, and migration guide.
- `habitsheet/CHANGELOG.md` — Summary of all changes and bundle-splitting architecture.
- `habitsheet/scripts/migrate-from-mongo.js` & `habitsheet/scripts/package.json` — One-time MongoDB-to-Firestore data migration script.
- `habitsheet/frontend/vercel.json` — SPA rewrite rule so `/login` and routes do not 404 on refresh.
- `habitsheet/frontend/.env.example` — `VITE_FIREBASE_*` environment variable template.
- `habitsheet/frontend/src/lib/firebase.ts` — Modular Firebase SDK initialization with `browserLocalPersistence` and IndexedDB `persistentLocalCache`.
- `habitsheet/frontend/src/services/timezone.ts` — TypeScript port of `app/core/timezone.py` (`Asia/Kolkata` default).
- `habitsheet/frontend/src/services/streakService.ts` — TypeScript port of `app/services/streak_service.py`.
- `habitsheet/frontend/src/services/todayRule.ts` — Target-date defaulting and today-only predicate helpers.
- `habitsheet/frontend/src/api/auth.ts` — Firebase Email/Password sign in, sign up, password reset, sign out, profile sync, and error mapping.
- `habitsheet/frontend/src/api/habits.ts` — Firestore habits CRUD, soft/hard delete with batch log cleanup, and reorder.
- `habitsheet/frontend/src/api/logs.ts` — Single-query month logs (`where('month', '==', month)`), deterministic `${habitId}_${date}` log doc IDs, and pure `computeMonthView`.
- `habitsheet/frontend/src/api/analytics.ts` — Pure client-side analytics computed from already-fetched month data.
- `habitsheet/frontend/src/components/TopVelocityChart.tsx` — Extracted Recharts area curve component for lazy loading.
- `habitsheet/frontend/src/__tests__/streakService.test.ts` & `todayRule.test.ts` — Vitest unit tests matching original Python behavior.

## Modified Files
- `habitsheet/README.md` — Removed Google OAuth, Demo login, FastAPI, and MongoDB sections; documented Firebase + Vercel stack.
- `habitsheet/frontend/package.json` — Removed `axios`; added `firebase` and `vitest`.
- `habitsheet/frontend/vite.config.ts` — Added `manualChunks` (`react-vendor`, `recharts-vendor`, `firebase-vendor`, `query-vendor`).
- `habitsheet/frontend/index.html` — Added Firebase `preconnect` links and Google Fonts `preload`.
- `habitsheet/frontend/src/store/authStore.ts` — Switched from JWT/`localStorage` polling to Firebase `onAuthStateChanged`.
- `habitsheet/frontend/src/hooks/useToday.ts` — Uses user timezone via `getUserTodayStr`.
- `habitsheet/frontend/src/App.tsx` — Added route-level `React.lazy` + `Suspense`, plum/blush `PlannerSkeleton` (prevents login flash), `PublicOnlyRoute`, and post-auth current-month prefetch.
- `habitsheet/frontend/src/pages/LoginPage.tsx` — Removed Google Sign-In button, Google GSI script, and 1-Click Demo button; wired Email/Password Sign In, Sign Up, and Forgot Password to Firebase Auth while preserving exact card/tab/form styling.
- `habitsheet/frontend/src/pages/TrackerPage.tsx` — Migrated to Firestore API layer, idle prefetch of previous/next months, and synchronous optimistic summary updates without redundant refetches.
- `habitsheet/frontend/src/pages/AnalyticsPage.tsx` & `HabitsManagePage.tsx` — Replaced `apiClient` with client-side analytics and Firestore habits API.
- `habitsheet/frontend/src/components/TopAnalyticsCard.tsx` — Lazy-loaded `TopVelocityChart` inside `Suspense`; memoized chart/overall calculations.
- `habitsheet/frontend/src/components/DailyHabitsTable.tsx`, `WeeklyMonthlyTables.tsx`, `DayCell.tsx` — Wrapped rows and day cells in `React.memo` to avoid full-grid re-renders on single checkbox toggles.

## Removed Files (Compared to Original Repo)
- `habitsheet/backend/` (FastAPI app, MongoDB driver, JWT/Google/Demo endpoints, `scripts/seed.py`, pytest files)
- `habitsheet/docker-compose.yml`, `habitsheet/backend/Dockerfile`, `habitsheet/frontend/Dockerfile`, `habitsheet/frontend/nginx.conf`
- `habitsheet/frontend/src/api/client.ts`
- `habitsheet/frontend/src/pages/RegisterPage.tsx`

## Bundle-Size Summary (Before vs. After Architecture)
- **Before:** Single Vite entry chunk bundling `react`, `react-dom`, `react-router-dom`, `@tanstack/react-query`, `axios`, and the full `recharts` + `d3-*` dependency tree on initial page load (including `/login`), plus a 30–60s backend cold-start wait.
- **After:**
  - `axios` removed entirely.
  - `react-vendor`, `firebase-vendor`, `query-vendor`, and `recharts-vendor` split into cacheable vendor chunks via Vite `manualChunks`.
  - `LoginPage`, `TrackerPage`, `AnalyticsPage`, `HabitsManagePage`, and `TopVelocityChart` (Recharts) are code-split with `React.lazy`, so `/login` does not download Recharts or the tracker grid, and the tracker shell renders before Recharts finishes streaming.
  - Note: Run `npm run build` inside `habitsheet/frontend` to inspect exact built/gzipped KB sizes reported by Vite for your machine.

---

# Follow-Up Changelog — Long-Press Habit Reordering & Any-Emoji Input

## Added Files
- `habitsheet/frontend/src/services/habitOrder.ts` — Pure sorting (`sortHabitsByOrder`, `sortHabitsByCategoryAndOrder`) and list reordering (`reorderHabitList`, `mergeReorderedCategory`, `buildReorderBatchItems`).
- `habitsheet/frontend/src/services/emojiUtils.ts` — Grapheme-aware emoji validation and sanitization (`Intl.Segmenter` + Unicode property checks for standard, ZWJ, skin-tone, flag, and keycap emojis).
- `habitsheet/frontend/src/hooks/useHabitDndSensors.ts` — `@dnd-kit` sensor config (`TouchSensor` 250ms/8px, `MouseSensor` 250ms/5px, `KeyboardSensor`) and `navigator.vibrate(10)` haptic helper.
- `habitsheet/frontend/src/__tests__/habitOrder.test.ts` — Vitest unit tests for habit reordering, re-indexing, category isolation, and gap-tolerant sorting.
- `habitsheet/frontend/src/__tests__/emojiUtils.test.ts` — Vitest unit tests for single emoji, ZWJ, flags, plain-text rejection, and multi-emoji paste handling.

## Modified Files
- `habitsheet/frontend/package.json` — Added `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/modifiers`, `@dnd-kit/utilities`.
- `habitsheet/frontend/vite.config.ts` — Added `dnd-vendor` manual chunk for clean bundle-size tracking.
- `habitsheet/frontend/src/styles/index.css` — Added `.habit-drag-handle` (`user-select: none`, `-webkit-touch-callout: none`) scoped only to drag handle areas.
- `habitsheet/frontend/src/api/habits.ts` — Category-scoped `order` on `createHabit`, gap-free re-indexing on `deleteHabit`, gap-tolerant sorting in `listHabits`, and `persistHabitOrder` (`writeBatch`).
- `habitsheet/frontend/src/components/HabitModal.tsx` — Added `inputMode="text"` custom emoji input below presets, pre-filled on edit and synced with preset buttons.
- `habitsheet/frontend/src/components/DailyHabitsTable.tsx` — Long-press vertical drag reordering for Daily Habits with lift highlight (`bg-[#FDF7FA]` + soft shadow).
- `habitsheet/frontend/src/components/WeeklyMonthlyTables.tsx` — Independent long-press vertical drag reordering for Weekly Habits and Monthly Habits.
- `habitsheet/frontend/src/pages/TrackerPage.tsx` — Optimistic reorder mutation using `persistHabitOrder` with rollback/toast on error and zero full-month refetches.
- `habitsheet/frontend/src/pages/HabitsManagePage.tsx` — Category-guarded drag reordering synced across Manage and Month caches.
- `habitsheet/frontend/src/components/MobileTodayView.tsx` — Sorted by `order` with long-press vertical drag reordering.
- `habitsheet/frontend/src/components/SheetGrid.tsx` — Sorts rendered habits via `sortHabitsByOrder`.

---

# Native Windows (.exe) & Android (.apk) Release Setup

## Added Files
- `.github/workflows/release.yml` — Automated GitHub Actions release pipeline building signed Windows NSIS `.exe` + `latest.json` and signed Android `.apk` on `v*` tags.
- `habitsheet/MOBILE_DESKTOP_SETUP.md` — Step-by-step signing key, GitHub Secrets, Firebase Authorized Domains, and release instructions.
- `habitsheet/frontend/capacitor.config.ts` — Capacitor Android config (`com.kathirvel.habitsheet`, `https://localhost`, `#FAF4F7` status bar).
- `habitsheet/frontend/src-tauri/` — Tauri v2 configuration (`tauri.conf.json`, `Cargo.toml`, `build.rs`, `src/main.rs`, `src/lib.rs`, `capabilities/default.json`) with `tauri-plugin-updater` and `tauri-plugin-process`.
- `habitsheet/frontend/resources/icon.svg` & `icon-foreground.svg` — Improved vector twin-leaf sprout icon in deep plum (`#8D2D5B`) + blush-cream (`#FAF0F4`) + blush-pink seed dot (`#F3A8C7`).
- `habitsheet/frontend/scripts/generate-icons.mjs`, `configure-android.mjs`, `sync-version.mjs` — Icon rasterizer, Android Gradle release/signing helper, and version sync utility.
- `habitsheet/frontend/src/services/appUpdater.ts` & `src/components/UpdateBanner.tsx` — Native update prompt for Windows (Tauri auto-update) and Android (GitHub Releases APK download).
- `habitsheet/frontend/src/__tests__/appUpdater.test.ts` — Semver comparison tests.

## Modified Files
- `habitsheet/frontend/package.json` — Added `@fontsource/*`, `@tauri-apps/*`, `@capacitor/*`, and `sharp` + icon/version scripts.
- `habitsheet/frontend/vite.config.ts` & `src/vite-env.d.ts` — Injected `__APP_VERSION__` from `package.json`.
- `habitsheet/frontend/src/main.tsx`, `index.html`, `src/styles/index.css` — Bundled fonts locally for offline startup, updated sprout favicon, and added mobile `viewport-fit=cover` + safe-area inset padding.
- `habitsheet/frontend/src/api/logs.ts`, `src/api/habits.ts`, `src/pages/TrackerPage.tsx`, `src/pages/HabitsManagePage.tsx` — Added real-time `onSnapshot` sync (`subscribeToMonthLogs`, `subscribeToHabits`) for live laptop ↔ phone updates.
- `habitsheet/frontend/src/App.tsx` & `src/components/HabitModal.tsx` — Added native Android `StatusBar` styling, hardware Back / `Escape` modal handling, and `<UpdateBanner />`.
