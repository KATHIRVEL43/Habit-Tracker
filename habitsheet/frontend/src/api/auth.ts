import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { DEFAULT_TIMEZONE } from '../services/timezone';
import { User } from '../types';

const TZ_CACHE_PREFIX = 'habitsheet_tz_';

export function mapFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    default:
      return (error as { message?: string })?.message || 'Authentication failed. Please try again.';
  }
}

export function getCachedTimezone(uid: string): string {
  try {
    return localStorage.getItem(`${TZ_CACHE_PREFIX}${uid}`) || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function setCachedTimezone(uid: string, tz: string): void {
  try {
    localStorage.setItem(`${TZ_CACHE_PREFIX}${uid}`, tz);
  } catch {
    // ignore storage errors
  }
}

export async function getUserProfile(firebaseUser: FirebaseUser): Promise<User> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  const nowIso = new Date().toISOString();

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      const tz = (data.timezone as string) || DEFAULT_TIMEZONE;
      setCachedTimezone(firebaseUser.uid, tz);
      return {
        id: firebaseUser.uid,
        name: (data.name as string) || firebaseUser.displayName || 'Planner User',
        email: firebaseUser.email || '',
        timezone: tz,
        theme: (data.theme as string) || 'light',
        created_at: (data.created_at as string) || nowIso,
      };
    }

    // Create profile doc if user exists in Auth but not yet in Firestore
    const fallbackProfile = {
      name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Planner User',
      timezone: getCachedTimezone(firebaseUser.uid),
      theme: 'light',
      created_at: nowIso,
      updated_at: nowIso,
    };
    await setDoc(userRef, fallbackProfile);
    return {
      id: firebaseUser.uid,
      email: firebaseUser.email || '',
      ...fallbackProfile,
    };
  } catch {
    return {
      id: firebaseUser.uid,
      name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Planner User',
      email: firebaseUser.email || '',
      timezone: getCachedTimezone(firebaseUser.uid),
      theme: 'light',
      created_at: nowIso,
    };
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
  return getUserProfile(cred.user);
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
  timezone: string = DEFAULT_TIMEZONE
): Promise<User> {
  const trimmedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const tz = timezone.trim() || DEFAULT_TIMEZONE;

  const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
  await updateProfile(cred.user, { displayName: trimmedName });

  const nowIso = new Date().toISOString();
  const profileDoc = {
    name: trimmedName,
    timezone: tz,
    theme: 'light',
    created_at: nowIso,
    updated_at: nowIso,
  };

  await setDoc(doc(db, 'users', cred.user.uid), profileDoc);
  setCachedTimezone(cred.user.uid, tz);

  return {
    id: cred.user.uid,
    email: cred.user.email || normalizedEmail,
    ...profileDoc,
  };
}

export async function sendPasswordReset(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  await sendPasswordResetEmail(auth, normalizedEmail);
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<User, 'name' | 'timezone' | 'theme'>>
): Promise<void> {
  const cleanUpdates: Record<string, string> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.name?.trim()) cleanUpdates.name = updates.name.trim();
  if (updates.timezone?.trim()) {
    cleanUpdates.timezone = updates.timezone.trim();
    setCachedTimezone(uid, cleanUpdates.timezone);
  }
  if (updates.theme?.trim()) cleanUpdates.theme = updates.theme.trim();

  await updateDoc(doc(db, 'users', uid), cleanUpdates);
}
