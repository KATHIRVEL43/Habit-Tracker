import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { Capacitor } from '@capacitor/core';
import { useAuthStore } from './store/authStore';
import { getMonthLogs } from './api/logs';
import { getUserTodayStr } from './services/timezone';
import { UpdateBanner } from './components/UpdateBanner';

const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const TrackerPage = lazy(() =>
  import('./pages/TrackerPage').then((m) => ({ default: m.TrackerPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const HabitsManagePage = lazy(() =>
  import('./pages/HabitsManagePage').then((m) => ({ default: m.HabitsManagePage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
    },
  },
});

export const PlannerSkeleton: React.FC = () => (
  <div className="min-h-screen bg-[#FAF4F7] flex flex-col select-none text-[#4A3540]">
    <div className="w-full max-w-[1780px] mx-auto px-2 sm:px-4 lg:px-6 pt-3 sm:pt-4 pb-3 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div className="h-10 w-52 rounded-md bg-plum-200/50 animate-pulse" />
      <div className="flex items-center space-x-3">
        <div className="h-8 w-48 rounded-md bg-white border border-[#F1DEE7] animate-pulse" />
        <div className="h-8 w-24 rounded-md bg-plum-200/70 animate-pulse" />
        <div className="h-8 w-8 rounded-full bg-plum-100 border border-plum-200 animate-pulse" />
      </div>
    </div>

    <div className="w-full max-w-[1780px] mx-auto px-2 sm:px-4 lg:px-6 mb-5">
      <div className="bg-white border border-[#F1DEE7] rounded-lg shadow-sm p-4 sm:p-5 lg:p-6 flex flex-col md:flex-row items-center gap-6">
        <div className="w-36 h-36 rounded-full border-[14px] border-lavender-400/50 animate-pulse flex-shrink-0" />
        <div className="flex-1 w-full h-44 rounded bg-[#FAF4F7] animate-pulse" />
      </div>
    </div>

    <div className="w-full max-w-[1780px] mx-auto px-2 sm:px-4 lg:px-6">
      <div className="bg-white border border-[#F1DEE7] rounded-lg shadow-sm p-4 space-y-2.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-7 w-full rounded bg-[#FAF4F7] animate-pulse"
          />
        ))}
      </div>
    </div>
  </div>
);

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuthStore();

  if (isLoading) {
    return <PlannerSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuthStore();

  if (isLoading) {
    return <PlannerSkeleton />;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const initializeAuth = useAuthStore((s) => s.initializeAuth);

  useEffect(() => {
    const unsubscribe = initializeAuth((authenticatedUser) => {
      const currentMonth = getUserTodayStr(authenticatedUser.timezone).slice(0, 7);
      queryClient.prefetchQuery({
        queryKey: ['month-logs', authenticatedUser.id, currentMonth],
        queryFn: () =>
          getMonthLogs(authenticatedUser.id, currentMonth, authenticatedUser.timezone),
      });
    });

    return () => unsubscribe();
  }, [initializeAuth]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let removeBackListener: (() => void) | undefined;

    (async () => {
      try {
        const { StatusBar, Style } = await import('@capacitor/status-bar');
        await StatusBar.setBackgroundColor({ color: '#FAF4F7' });
        await StatusBar.setStyle({ style: Style.Light });
      } catch {
        // ignore on unsupported environments
      }

      try {
        const { App: CapacitorApp } = await import('@capacitor/app');
        const handle = await CapacitorApp.addListener('backButton', ({ canGoBack }) => {
          // Allow open modals to handle Escape before navigating
          const escEvent = new KeyboardEvent('keydown', { key: 'Escape' });
          window.dispatchEvent(escEvent);

          if (canGoBack && window.location.pathname !== '/') {
            window.history.back();
          } else if (!canGoBack || window.location.pathname === '/') {
            CapacitorApp.minimizeApp();
          }
        });
        removeBackListener = () => handle.remove();
      } catch {
        // ignore
      }
    })();

    return () => {
      removeBackListener?.();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#FFFFFF',
              color: '#4A3540',
              border: '1px solid #F1DEE7',
              boxShadow: '0 4px 6px -1px rgba(141, 45, 91, 0.08)',
              fontSize: '13px',
            },
            success: {
              iconTheme: {
                primary: '#8D2D5B',
                secondary: '#FFFFFF',
              },
            },
          }}
        />
        <Suspense fallback={<PlannerSkeleton />}>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <TrackerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/manage"
              element={
                <ProtectedRoute>
                  <HabitsManagePage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <UpdateBanner />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
