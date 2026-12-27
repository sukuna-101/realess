export const AUTO_SYNC_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
export const MANUAL_SYNC_COOLDOWN_MS = 2_000;
export const LONG_OPERATION_THRESHOLD_MS = 4_000;
export const SIGNIFICANT_BATCH_THRESHOLD = 5;

export type SyncTriggerKind = 'initial-import' | 'manual' | 'auto-background' | 'auto-resume';

export interface AutoSyncGateInput {
  trigger: SyncTriggerKind;
  lastAttemptMs: number;
  nowMs: number;
  inFlight?: boolean;
  paused?: boolean;
  permissionStatus?: 'granted' | 'prompt' | 'unavailable';
  cooldownMs?: number;
}

/**
 * Decides whether a folder or MediaStore sync should execute.
 * Prevents full/repetitive scans every time the user opens, minimizes, focuses,
 * or navigates inside the app.
 */
export function shouldRunAutoSync(input: AutoSyncGateInput): boolean {
  const {
    trigger,
    lastAttemptMs,
    nowMs,
    inFlight = false,
    paused = false,
    permissionStatus = 'granted',
    cooldownMs = AUTO_SYNC_COOLDOWN_MS,
  } = input;

  if (inFlight) return false;
  if (trigger === 'manual' || trigger === 'initial-import') {
    return nowMs - lastAttemptMs >= MANUAL_SYNC_COOLDOWN_MS;
  }
  if (paused) return false;
  if (permissionStatus !== 'granted') return false;
  if (lastAttemptMs > 0 && nowMs - lastAttemptMs < cooldownMs) {
    return false;
  }
  return true;
}

export interface SyncNotificationInput {
  trigger: SyncTriggerKind;
  addedCount: number;
  modifiedCount?: number;
  removedCount?: number;
  durationMs?: number;
  hasActionableError?: boolean;
  notifyOnImport?: boolean;
  notifyOnScanVerify?: boolean;
  notifyOnlyLongOps?: boolean;
}

/**
 * Smart notification policy:
 * - Never notifies on normal app open, focus, resume, cache load, or zero-change silent checks
 * - Always notifies on actionable errors (e.g. revoked permission)
 * - Respects user preferences for import/verification/long-operation notifications
 */
export function shouldEmitSyncNotification(input: SyncNotificationInput): boolean {
  const {
    trigger,
    addedCount,
    modifiedCount = 0,
    removedCount = 0,
    durationMs = 0,
    hasActionableError = false,
    notifyOnImport = true,
    notifyOnScanVerify = false,
    notifyOnlyLongOps = true,
  } = input;

  if (hasActionableError) return true;

  const totalChanged = addedCount + modifiedCount + removedCount;
  const isLongOp = durationMs >= LONG_OPERATION_THRESHOLD_MS;

  if (trigger === 'manual') {
    return notifyOnScanVerify || totalChanged > 0 || isLongOp;
  }

  if (trigger === 'initial-import') {
    return notifyOnImport && addedCount > 0;
  }

  // Silent background / resume checks
  if (totalChanged === 0) return false;
  if (!notifyOnImport && !notifyOnScanVerify) return false;
  if (notifyOnlyLongOps && !isLongOp && addedCount < SIGNIFICANT_BATCH_THRESHOLD) {
    return false;
  }
  return true;
}

/**
 * Prevents returning users with an already-cached library from triggering a full
 * MediaStore device scan just because the sync cursor key was missing.
 */
export function resolveInitialMediaStoreCursor(params: {
  storedCursorSec: number;
  existingLibraryCount: number;
  nowSec: number;
}): { mode: 'skip-and-seed' | 'incremental' | 'initial-full'; nextCursorSec: number } {
  const { storedCursorSec, existingLibraryCount, nowSec } = params;
  if (storedCursorSec > 0) {
    return { mode: 'incremental', nextCursorSec: nowSec };
  }
  if (existingLibraryCount > 0) {
    // Returning user already has persisted library records: seed cursor without full rescan
    return { mode: 'skip-and-seed', nextCursorSec: nowSec };
  }
  return { mode: 'initial-full', nextCursorSec: nowSec };
}

/**
 * Builds a concise Brazilian Portuguese notification message only when changes occurred.
 */
export function formatSyncSummaryMessage(params: {
  label: string;
  addedCount: number;
  modifiedCount?: number;
  removedCount?: number;
}): string {
  const parts: string[] = [];
  if (params.addedCount > 0) parts.push(`${params.addedCount} novo(s)`);
  if ((params.modifiedCount ?? 0) > 0) parts.push(`${params.modifiedCount} atualizado(s)`);
  if ((params.removedCount ?? 0) > 0) parts.push(`${params.removedCount} ausente(s)`);
  if (parts.length === 0) return `${params.label}: nenhuma alteração encontrada.`;
  return `${params.label}: ${parts.join(', ')}.`;
}
