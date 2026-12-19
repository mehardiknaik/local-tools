import { useEffect } from 'react';
import { Button, Icon } from '@/components/ui';
import {
  applyUpdate,
  dismissOfflineReady,
  dismissUpdate,
  promptInstall,
  usePwa
} from '@/lib/pwa';
import style from './Pwa.module.scss';

/** "Install app" button, shown only while the browser offers to install the app. */
export const InstallButton = ({ className }: { className?: string }) => {
  const { canInstall } = usePwa();
  if (!canInstall) return null;
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label="Install app"
      title="Install app"
      onClick={() => void promptInstall()}>
      <Icon name="download" size={18} />
    </Button>
  );
};

/** How long the "works offline" message stays up. */
const OFFLINE_READY_MS = 6000;

/** Bottom toast: a new version is ready, or the app now works offline. */
export const PwaToast = () => {
  const { updateReady, offlineReady } = usePwa();

  useEffect(() => {
    if (!offlineReady) return;
    const timer = setTimeout(dismissOfflineReady, OFFLINE_READY_MS);
    return () => clearTimeout(timer);
  }, [offlineReady]);

  if (updateReady) {
    return (
      <div className={style.toast} role="status">
        <p>A new version of Local Tools is available.</p>
        <Button size="sm" onClick={applyUpdate}>
          Reload
        </Button>
        <Button variant="ghost" size="icon" aria-label="Dismiss" onClick={dismissUpdate}>
          <Icon name="close" size={16} />
        </Button>
      </div>
    );
  }

  if (offlineReady) {
    return (
      <div className={style.toast} role="status">
        <Icon name="check" size={18} />
        <p>Local Tools now works offline.</p>
        <Button variant="ghost" size="icon" aria-label="Dismiss" onClick={dismissOfflineReady}>
          <Icon name="close" size={16} />
        </Button>
      </div>
    );
  }

  return null;
};
