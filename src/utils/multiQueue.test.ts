import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addNamedQueueSlot,
  createDefaultQueueSlot,
  removeNamedQueueSlot,
  renameNamedQueueSlot,
  upsertQueueSlotSnapshot,
} from './multiQueue';

test('createDefaultQueueSlot initializes empty main queue', () => {
  const slot = createDefaultQueueSlot(1000);
  assert.equal(slot.id, 'main');
  assert.equal(slot.name, 'Principal');
  assert.deepEqual(slot.trackIds, []);
  assert.equal(slot.updatedAt, 1000);
});

test('addNamedQueueSlot, renameNamedQueueSlot, and removeNamedQueueSlot preserve main slot', () => {
  const base = [createDefaultQueueSlot(100)];
  const added = addNamedQueueSlot(base, 'Treino', ['a', 'b'], 200);
  assert.equal(added.slots.length, 2);
  assert.equal(added.created.name, 'Treino');
  assert.deepEqual(added.created.trackIds, ['a', 'b']);

  const renamed = renameNamedQueueSlot(added.slots, added.created.id, 'Academia');
  assert.equal(renamed[1].name, 'Academia');

  // Cannot remove default main queue
  const tryRemoveMain = removeNamedQueueSlot(renamed, 'main');
  assert.equal(tryRemoveMain.slots.length, 2);

  // Can remove custom queue
  const removed = removeNamedQueueSlot(renamed, added.created.id);
  assert.equal(removed.slots.length, 1);
  assert.equal(removed.fallbackActiveId, 'main');
});

test('upsertQueueSlotSnapshot saves independent playback position and queue state', () => {
  const slots = [createDefaultQueueSlot(100)];
  const updated = upsertQueueSlotSnapshot(
    slots,
    'main',
    {
      trackIds: ['t1', 't2', 't3'],
      currentTrackId: 't2',
      positionSec: 84.5,
      shuffle: true,
      repeat: 'all',
      sourceLabel: 'Favoritas',
    },
    500
  );
  assert.equal(updated[0].currentTrackId, 't2');
  assert.equal(updated[0].positionSec, 84.5);
  assert.equal(updated[0].shuffle, true);
  assert.equal(updated[0].repeat, 'all');
  assert.equal(updated[0].trackIds.length, 3);
});
