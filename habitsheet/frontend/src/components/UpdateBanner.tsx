import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { AvailableAppUpdate, checkForAppUpdate } from '../services/appUpdater';

export const UpdateBanner: React.FC = () => {
  const [updateInfo, setUpdateInfo] = useState<AvailableAppUpdate | null>(null);
  const [installing, setInstalling] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      checkForAppUpdate().then((info) => {
        if (active && info) {
          setUpdateInfo(info);
        }
      });
    }, 2500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  if (!updateInfo || dismissed) return null;

  const handleAction = async () => {
    if (updateInfo.platform === 'windows' && updateInfo.installWindowsUpdate) {
      setInstalling(true);
      try {
        await updateInfo.installWindowsUpdate();
      } catch {
        toast.error('Update download failed. Please try again later.');
        setInstalling(false);
      }
      return;
    }

    if (updateInfo.platform === 'android' && updateInfo.apkUrl) {
      window.open(updateInfo.apkUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-white border border-[#F1DEE7] shadow-lg rounded-lg px-3.5 py-2.5 flex items-center space-x-3 text-xs text-[#4A3540]">
      <div>
        <p className="font-semibold text-plum-900">
          Update v{updateInfo.version} available
        </p>
        <p className="text-[11px] text-gray-500">
          {updateInfo.platform === 'windows'
            ? 'Install and restart seamlessly'
            : 'Download latest APK (keeps your data)'}
        </p>
      </div>
      <button
        type="button"
        onClick={handleAction}
        disabled={installing}
        className="flex items-center space-x-1 px-2.5 py-1.5 bg-plum-700 hover:bg-plum-800 text-white font-semibold rounded text-[11px] transition disabled:opacity-50"
      >
        <Download className="w-3.5 h-3.5" />
        <span>
          {installing
            ? 'Updating...'
            : updateInfo.platform === 'windows'
            ? 'Update'
            : 'Download'}
        </span>
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="p-1 text-gray-400 hover:text-plum-700 rounded transition"
        aria-label="Dismiss update notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
