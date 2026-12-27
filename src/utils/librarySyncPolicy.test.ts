import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTO_SYNC_COOLDOWN_MS,
  formatSyncSummaryMessage,
  resolveInitialMediaStoreCursor,
  shouldEmitSyncNotification,
  shouldRunAutoSync,
} from './librarySyncPolicy.ts';

test('shouldRunAutoSync enforces 30-minute cooldown on focus/resume and blocks paused/unavailable folders', () => {
  const now = 1_700_000_000_000;
  // Immediate reopen or focus switch inside cooldown must NOT rescan
  assert.equal(
    shouldRunAutoSync({ trigger: 'auto-resume', lastAttemptMs: now - 60_000, nowMs: now }),
    false
  );
  // After cooldown elapses, incremental check is allowed
  assert.equal(
    shouldRunAutoSync({
      trigger: 'auto-resume',
      lastAttemptMs: now - AUTO_SYNC_COOLDOWN_MS - 1_000,
      nowMs: now,
    }),
    true
  );
  // Paused or unavailable folders never auto-scan
  assert.equal(
    shouldRunAutoSync({
      trigger: 'auto-background',
      lastAttemptMs: 0,
      nowMs: now,
      paused: true,
    }),
    false
  );
  assert.equal(
    shouldRunAutoSync({
      trigger: 'auto-background',
      lastAttemptMs: 0,
      nowMs: now,
      permissionStatus: 'prompt',
    }),
    false
  );
  // Manual scan always runs past 2s debounce
  assert.equal(
    shouldRunAutoSync({
      trigger: 'manual',
      lastAttemptMs: now - 5_000,
      nowMs: now,
      paused: true,
      permissionStatus: 'prompt',
    }),
    true
  );
});

test('shouldEmitSyncNotification suppresses repetitive zero-change and tiny background notifications', () => {
  // Zero changes on background/resume -> NEVER notify
  assert.equal(
    shouldEmitSyncNotification({ trigger: 'auto-resume', addedCount: 0, durationMs: 200 }),
    false
  );
  // Small background addition when notifyOnlyLongOps is enabled -> stay quiet
  assert.equal(
    shouldEmitSyncNotification({
      trigger: 'auto-background',
      addedCount: 2,
      durationMs: 500,
      notifyOnlyLongOps: true,
    }),
    false
  );
  // Large batch addition -> notify
  assert.equal(
    shouldEmitSyncNotification({
      trigger: 'auto-background',
      addedCount: 12,
      durationMs: 1200,
      notifyOnlyLongOps: true,
    }),
    true
  );
  // Actionable error -> always notify
  assert.equal(
    shouldEmitSyncNotification({
      trigger: 'auto-resume',
      addedCount: 0,
      hasActionableError: true,
      notifyOnImport: false,
      notifyOnScanVerify: false,
    }),
    true
  );
  // Initial import with new tracks -> notify if enabled
  assert.equal(
    shouldEmitSyncNotification({ trigger: 'initial-import', addedCount: 15, notifyOnImport: true }),
    true
  );
});

test('resolveInitialMediaStoreCursor avoids full rescan for returning users with cached library', () => {
  const nowSec = 1_700_000_500;
  // Empty library + no cursor -> real first import
  assert.deepEqual(
    resolveInitialMediaStoreCursor({ storedCursorSec: 0, existingLibraryCount: 0, nowSec }),
    { mode: 'initial-full', nextCursorSec: nowSec }
  );
  // Returning user with saved library + missing cursor -> seed safely without full rescan
  assert.deepEqual(
    resolveInitialMediaStoreCursor({ storedCursorSec: 0, existingLibraryCount: 42, nowSec }),
    { mode: 'skip-and-seed', nextCursorSec: nowSec }
  );
  // Existing cursor -> incremental delta only
  assert.deepEqual(
    resolveInitialMediaStoreCursor({ storedCursorSec: 1_700_000_000, existingLibraryCount: 42, nowSec }),
    { mode: 'incremental', nextCursorSec: nowSec }
  );
});

test('formatSyncSummaryMessage builds crisp Portuguese summary strings', () => {
  assert.equal(
    formatSyncSummaryMessage({ label: 'Biblioteca', addedCount: 0 }),
    'Biblioteca: nenhuma alteração encontrada.'
  );
  assert.equal(
    formatSyncSummaryMessage({ label: 'Músicas', addedCount: 3, modifiedCount: 1, removedCount: 2 }),
    'Músicas: 3 novo(s), 1 atualizado(s), 2 ausente(s).'
  );
});
