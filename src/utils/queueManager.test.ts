import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCenteredQueueWindow,
  dedupeQueueIds,
  findActiveQueueIndex,
  formatQueueSourceLabel,
  getNextQueueTrackId,
  paginateQueueSlice,
  syncQueueWithPlaylistMutation,
} from './queueManager.ts';

function makeTracks(count: number) {
  return Array.from({ length: count }, (_, i) => ({ id: `t-${i + 1}`, title: `Faixa ${i + 1}` }));
}

test('queue supports full 10, 50, 100, 500, 1000, and 5000 track collections with zero artificial truncation', () => {
  for (const size of [10, 50, 100, 500, 1000, 5000]) {
    const tracks = makeTracks(size);
    const ids = dedupeQueueIds(tracks.map((t) => t.id));
    assert.equal(ids.length, size);
    assert.equal(findActiveQueueIndex(ids, `t-${size}`), size - 1);
    assert.equal(getNextQueueTrackId(ids, `t-${Math.max(1, size - 1)}`, 'off'), `t-${size}`);
    assert.equal(getNextQueueTrackId(ids, `t-${size}`, 'off'), null);
    assert.equal(getNextQueueTrackId(ids, `t-${size}`, 'all'), 't-1');
  }
});

test('computeCenteredQueueWindow keeps active track visible past position 14 and reaches true end of 1000 tracks', () => {
  const tracks = makeTracks(1000);
  const mid = computeCenteredQueueWindow(tracks, 't-420', 24);
  assert.equal(mid.totalCount, 1000);
  assert.equal(mid.items.length, 24);
  assert.equal(mid.items[mid.activeOffset].id, 't-420');
  assert.equal(mid.hasBefore, true);
  assert.equal(mid.hasAfter, true);

  const tail = computeCenteredQueueWindow(tracks, 't-999', 24);
  assert.equal(tail.endIndex, 1000);
  assert.equal(tail.hasAfter, false);
  assert.equal(tail.items[tail.items.length - 1].id, 't-1000');
});

test('paginateQueueSlice progressively exposes all 1000 tracks without losing tail items', () => {
  const tracks = makeTracks(1000);
  let limit = 40;
  let steps = 0;
  while (true) {
    const page = paginateQueueSlice(tracks, limit, 40);
    steps += 1;
    if (!page.hasMore) {
      assert.equal(page.items.length, 1000);
      assert.equal(page.remaining, 0);
      assert.equal(page.items[999].id, 't-1000');
      break;
    }
    assert.ok(page.remaining > 0);
    limit = page.nextLimit;
    assert.ok(steps < 50);
  }
});

test('syncQueueWithPlaylistMutation keeps queue synchronized on add, remove (preserving active), and reorder', () => {
  const base = ['t-1', 't-2', 't-3', 't-4'];

  const added = syncQueueWithPlaylistMutation({
    queueIds: base,
    currentId: 't-2',
    updatedPlaylistTrackIds: ['t-1', 't-2', 't-3', 't-4', 't-5', 't-6'],
    shuffle: false,
    mutation: 'add',
  });
  assert.deepEqual(added, ['t-1', 't-2', 't-3', 't-4', 't-5', 't-6']);

  // Removing the active track from playlist preserves it in session so playback does not break
  const removedActive = syncQueueWithPlaylistMutation({
    queueIds: added,
    currentId: 't-2',
    updatedPlaylistTrackIds: ['t-1', 't-3', 't-4', 't-5', 't-6'],
    shuffle: false,
    mutation: 'remove',
  });
  assert.ok(removedActive.includes('t-2'));
  assert.equal(removedActive.length, 6);

  // Removing a non-active track removes it immediately
  const removedOther = syncQueueWithPlaylistMutation({
    queueIds: base,
    currentId: 't-2',
    updatedPlaylistTrackIds: ['t-1', 't-2', 't-4'],
    shuffle: false,
    mutation: 'remove',
  });
  assert.deepEqual(removedOther, ['t-1', 't-2', 't-4']);

  // Reordering mirrors playlist order when unshuffled while preserving extra manually queued items
  const reordered = syncQueueWithPlaylistMutation({
    queueIds: ['t-1', 't-2', 't-3', 't-extra'],
    currentId: 't-2',
    updatedPlaylistTrackIds: ['t-3', 't-1', 't-2'],
    shuffle: false,
    mutation: 'reorder',
  });
  assert.deepEqual(reordered, ['t-3', 't-1', 't-2', 't-extra']);
});

test('formatQueueSourceLabel produces clear PT-BR labels', () => {
  assert.equal(formatQueueSourceLabel({ kind: 'playlist', label: 'Favoritas' }, 150), 'Playlist: Favoritas · 150 faixas');
  assert.equal(formatQueueSourceLabel({ kind: 'album', label: 'Noite' }, 1), 'Álbum: Noite · 1 faixa');
  assert.equal(formatQueueSourceLabel({ kind: 'library' }, 1000), 'Biblioteca completa · 1000 faixas');
});
