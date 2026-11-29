/**
 * One-time migration script: exports a user's habits and habit_logs from MongoDB
 * and imports them into Cloud Firestore under users/{FIREBASE_UID}.
 *
 * Usage (from habitsheet/scripts):
 *   1. npm install
 *   2. Sign up in the new Firebase-backed HabitSheet app with your email first,
 *      then copy your User UID from Firebase Console -> Authentication -> Users.
 *   3. Download a Firebase Admin service account JSON from:
 *      Firebase Console -> Project Settings -> Service Accounts -> Generate new private key
 *      and save it as habitsheet/scripts/serviceAccountKey.json (never commit it).
 *   4. Run in PowerShell:
 *      $env:MONGODB_URI="mongodb://localhost:27017"
 *      $env:DATABASE_NAME="habitsheet"
 *      $env:SOURCE_EMAIL="you@example.com"
 *      $env:FIREBASE_UID="your-firebase-uid"
 *      node migrate-from-mongo.js
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import admin from 'firebase-admin';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DATABASE_NAME = process.env.DATABASE_NAME || 'habitsheet';
const SOURCE_EMAIL = (process.env.SOURCE_EMAIL || '').trim().toLowerCase();
const FIREBASE_UID = (process.env.FIREBASE_UID || '').trim();
const SERVICE_ACCOUNT_PATH =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  path.join(__dirname, 'serviceAccountKey.json');

if (!SOURCE_EMAIL || !FIREBASE_UID) {
  console.error(
    'Missing required env vars: SOURCE_EMAIL and FIREBASE_UID must both be set.'
  );
  process.exit(1);
}

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error(`Service account key not found at: ${SERVICE_ACCOUNT_PATH}`);
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf8'));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const firestore = admin.firestore();

function toIso(val) {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

async function run() {
  const mongo = new MongoClient(MONGODB_URI);
  await mongo.connect();
  console.log(`Connected to MongoDB database "${DATABASE_NAME}"...`);

  try {
    const db = mongo.db(DATABASE_NAME);
    const mongoUser = await db.collection('users').findOne({ email: SOURCE_EMAIL });

    if (!mongoUser) {
      console.error(`No MongoDB user found with email: ${SOURCE_EMAIL}`);
      process.exit(1);
    }

    const oldUserId = mongoUser._id.toString();
    console.log(`Found MongoDB user ${mongoUser.name} (${oldUserId})`);

    // 1. Write user profile document
    await firestore
      .collection('users')
      .doc(FIREBASE_UID)
      .set(
        {
          name: mongoUser.name || 'Planner User',
          timezone: mongoUser.timezone || 'Asia/Kolkata',
          theme: mongoUser.theme || 'light',
          created_at: toIso(mongoUser.created_at),
          updated_at: new Date().toISOString(),
        },
        { merge: true }
      );

    // 2. Migrate habits
    const habits = await db
      .collection('habits')
      .find({ user_id: oldUserId })
      .toArray();
    console.log(`Found ${habits.length} habits to migrate...`);

    const operations = [];
    for (const h of habits) {
      const habitId = h._id.toString();
      const habitRef = firestore
        .collection('users')
        .doc(FIREBASE_UID)
        .collection('habits')
        .doc(habitId);

      operations.push({
        ref: habitRef,
        data: {
          user_id: FIREBASE_UID,
          name: h.name || '',
          frequency: h.frequency || 'daily',
          monthly_goal: typeof h.monthly_goal === 'number' ? h.monthly_goal : 20,
          color: h.color || '#8D2D5B',
          emoji: h.emoji || '🌸',
          active_days: Array.isArray(h.active_days)
            ? h.active_days
            : [0, 1, 2, 3, 4, 5, 6],
          order: typeof h.order === 'number' ? h.order : 0,
          archived: Boolean(h.archived),
          created_at: toIso(h.created_at),
          updated_at: toIso(h.updated_at),
        },
      });
    }

    // 3. Migrate habit_logs
    const logs = await db
      .collection('habit_logs')
      .find({ user_id: oldUserId })
      .toArray();
    console.log(`Found ${logs.length} logs to migrate...`);

    for (const log of logs) {
      const habitId = String(log.habit_id || '');
      const dateStr = String(log.date || '');
      if (!habitId || !dateStr) continue;

      const month = dateStr.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) continue;

      const logDocId = `${habitId}_${dateStr}`;
      const logRef = firestore
        .collection('users')
        .doc(FIREBASE_UID)
        .collection('logs')
        .doc(logDocId);

      operations.push({
        ref: logRef,
        data: {
          habit_id: habitId,
          user_id: FIREBASE_UID,
          date: dateStr,
          month,
          completed: Boolean(log.completed),
          created_at: toIso(log.created_at),
          updated_at: toIso(log.updated_at),
        },
      });
    }

    // Commit in batches of 400 (Firestore max batch size is 500)
    const BATCH_SIZE = 400;
    for (let i = 0; i < operations.length; i += BATCH_SIZE) {
      const slice = operations.slice(i, i + BATCH_SIZE);
      const batch = firestore.batch();
      for (const op of slice) {
        batch.set(op.ref, op.data, { merge: true });
      }
      await batch.commit();
      console.log(
        `Committed batch ${Math.floor(i / BATCH_SIZE) + 1} (${slice.length} docs)`
      );
    }

    console.log(
      `Migration complete: ${habits.length} habits and ${logs.length} logs imported under users/${FIREBASE_UID}.`
    );
  } finally {
    await mongo.close();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
