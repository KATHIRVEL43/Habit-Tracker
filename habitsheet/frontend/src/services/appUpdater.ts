import { Capacitor } from '@capacitor/core';

const GITHUB_RELEASE_API =
  'https://api.github.com/repos/KATHIRVEL43/Habit-Tracker/releases/latest';

export interface AvailableAppUpdate {
  platform: 'windows' | 'android';
  version: string;
  apkUrl?: string;
  installWindowsUpdate?: () => Promise<void>;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function isCapacitorAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function compareSemver(latestRaw: string, currentRaw: string): number {
  const clean = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const a = clean(latestRaw);
  const b = clean(currentRaw);
  const len = Math.max(a.length, b.length);

  for (let i = 0; i < len; i++) {
    const numA = a[i] || 0;
    const numB = b[i] || 0;
    if (numA > numB) return 1;
    if (numA < numB) return -1;
  }
  return 0;
}

export async function checkForAppUpdate(): Promise<AvailableAppUpdate | null> {
  if (isTauriRuntime()) {
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const { relaunch } = await import('@tauri-apps/plugin-process');
      const update = await check();
      if (update?.available) {
        return {
          platform: 'windows',
          version: update.version,
          installWindowsUpdate: async () => {
            await update.downloadAndInstall();
            await relaunch();
          },
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  if (isCapacitorAndroid()) {
    try {
      const res = await fetch(GITHUB_RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) return null;
      const release = (await res.json()) as {
        tag_name?: string;
        html_url?: string;
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      };
      const tag = release.tag_name || '';
      const currentVersion =
        typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
      if (!tag || compareSemver(tag, currentVersion) <= 0) {
        return null;
      }

      const apkAsset = release.assets?.find((a) =>
        a.name?.toLowerCase().endsWith('.apk')
      );
      return {
        platform: 'android',
        version: tag.replace(/^v/i, ''),
        apkUrl: apkAsset?.browser_download_url || release.html_url,
      };
    } catch {
      return null;
    }
  }

  return null;
}
