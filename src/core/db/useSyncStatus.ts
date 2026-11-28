import { usePowerSync, useStatus } from '@powersync/react';
import { useEffect, useState } from 'react';

import { useSyncErrors } from './repo';
import { syncIndicator, type SyncIndicator } from './syncStatus';

const PENDING_POLL_MS = 2000;

/** Number of local changes waiting to upload, refreshed every 2 s. */
export function usePendingUploads(): number {
  const db = usePowerSync();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    const read = () => {
      void db.getUploadQueueStats().then((stats) => {
        if (active) setCount(stats.count);
      });
    };
    read();
    const timer = setInterval(read, PENDING_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [db]);
  return count;
}

export interface SyncStatusSummary {
  indicator: SyncIndicator;
  pendingUploads: number;
  recordedErrors: number;
  hasSynced: boolean | undefined;
}

export function useSyncStatus(): SyncStatusSummary {
  const status = useStatus();
  const pendingUploads = usePendingUploads();
  const { rows: errors } = useSyncErrors();
  const indicator = syncIndicator({
    connected: status.connected,
    connecting: status.connecting,
    uploading: status.uploading,
    downloading: status.downloading,
    hasSynced: status.hasSynced,
    hasUploadError: status.uploadError !== undefined,
    hasDownloadError: status.downloadError !== undefined,
    pendingUploads,
    recordedErrors: errors.length,
  });
  return { indicator, pendingUploads, recordedErrors: errors.length, hasSynced: status.hasSynced };
}
