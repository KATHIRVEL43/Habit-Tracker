import { create } from 'zustand';
import { onAuthStateChanged } from 'firebase/auth';
import { User } from '../types';
import { auth } from '../lib/firebase';
import { getUserProfile, logoutUser, updateUserProfile } from '../api/auth';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  updateUser: (updates: Partial<User>) => void;
  logout: () => Promise<void>;
  initializeAuth: (onAuthenticated?: (user: User) => void) => () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,

  setUser: (user) => {
    set({ user, isLoading: false });
  },

  updateUser: (updates) => {
    const current = get().user;
    if (!current) return;
    const updated = { ...current, ...updates };
    set({ user: updated });
    updateUserProfile(current.id, updates).catch(() => {
      // ignore background profile sync error
    });
  },

  logout: async () => {
    try {
      await logoutUser();
    } finally {
      set({ user: null, isLoading: false });
    }
  },

  initializeAuth: (onAuthenticated) => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        set({ user: null, isLoading: false });
        return;
      }

      const profile = await getUserProfile(firebaseUser);
      set({ user: profile, isLoading: false });
      onAuthenticated?.(profile);
    });

    return unsubscribe;
  },
}));
