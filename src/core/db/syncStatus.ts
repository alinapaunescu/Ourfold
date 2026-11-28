// The one sync indicator the app shows (§7): synced / syncing / offline / errors.

export type SyncIndicator = 'synced' | 'syncing' | 'offline' | 'errors';

export interface SyncFacts {
  connected: boolean;
  connecting: boolean;
  uploading: boolean;
  downloading: boolean;
  hasSynced: boolean | undefined;
  hasUploadError: boolean;
  hasDownloadError: boolean;
  pendingUploads: number;
  recordedErrors: number;
}

/**
 * Rejected uploads outrank everything (the user may need to act). Offline means not connected; pending
 * changes are kept and upload later. Connected with work in flight or never synced is "syncing".
 */
export function syncIndicator(facts: SyncFacts): SyncIndicator {
  if (facts.recordedErrors > 0) return 'errors';
  if (!facts.connected) return facts.connecting ? 'syncing' : 'offline';
  if (facts.hasUploadError || facts.hasDownloadError) return 'syncing'; // retrying
  if (facts.uploading || facts.downloading || facts.pendingUploads > 0 || facts.hasSynced !== true) {
    return 'syncing';
  }
  return 'synced';
}
