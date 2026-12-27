import assert from 'node:assert/strict';
import test from 'node:test';
import { MediaItem } from '../types/media';
import { buildLocalDiscoveryDigest } from './discoveryEngine';
import { fuzzyScoreText } from './fuzzySearch';
import {
  computeCenteredQueueWindow,
  dedupeQueueIds,
  paginateQueueSlice,
} from './queueManager';
import { buildFlowOrder, evaluateSmartPlaylist } from './smartPlaylists';

const FIXED_NOW = 1_767_000_000_000;
const DAY_MS = 86_400_000;
const GENRES = ['Rock', 'Synthwave', 'Eletrônica', 'Indie', 'Lo-Fi', 'Metal', 'Jazz', 'Clássica'];
const TAGS = ['Energia alta', 'Relaxante', 'Foco', 'Treino', 'Viagem', 'Nostálgica'];

function generateSyntheticLibrary(count: number): MediaItem[] {
  const items: MediaItem[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const albumIdx = Math.floor(i / 10);
    const artistIdx = Math.floor(albumIdx / 2);
    const isFav = i % 7 === 0;
    const playCount = i % 5 === 0 ? 0 : (i % 19) + 1;
    const lastPlayedDaysAgo = playCount > 0 ? (i % 45) : 0;
    const addedDaysAgo = i % 90;

    items[i] = {
      id: `bench-${count}-${i}`,
      title: `Track ${i} ${GENRES[i % GENRES.length]} Echo`,
      artist: `Artist ${artistIdx}`,
      album: i % 17 === 0 ? '' : `Album ${albumIdx}`,
      genre: i % 13 === 0 ? undefined : GENRES[i % GENRES.length],
      year: i % 11 === 0 ? undefined : 1995 + (i % 31),
      category: 'music',
      format: i % 4 === 0 ? 'FLAC' : 'MP3',
      mimeType: i % 4 === 0 ? 'audio/flac' : 'audio/mpeg',
      sizeBytes: 4_500_000 + (i % 500) * 10_000,
      durationSec: 120 + (i % 240),
      coverUrl: i % 9 === 0 ? undefined : `cover://${albumIdx}.jpg`,
      favorite: isFav,
      playCount,
      rating: i % 3 === 0 ? ((i % 5) + 1) : 0,
      tags: i % 4 === 0 ? [TAGS[i % TAGS.length]] : [],
      lastPositionSec: 0,
      lastPlayedAt: playCount > 0 ? FIXED_NOW - lastPlayedDaysAgo * DAY_MS : undefined,
      addedAt: FIXED_NOW - addedDaysAgo * DAY_MS,
      source: 'library',
      compatibility: 'native',
      technical: { format: i % 4 === 0 ? 'FLAC' : 'MP3' },
    };
  }
  return items;
}

function measureMs<T>(fn: () => T): { ms: number; result: T } {
  const t0 = performance.now();
  const result = fn();
  const ms = performance.now() - t0;
  return { ms, result };
}

for (const size of [500, 1000, 5000, 10000] as const) {
  test(`scale benchmark (Node.js JS engine): ${size} tracks`, () => {
    const library = generateSyntheticLibrary(size);
    const idsWithDupes = library.map((m) => m.id).concat(library.slice(0, Math.min(50, size)).map((m) => m.id));
    const midId = library[Math.floor(size / 2)].id;

    const smart = measureMs(() =>
      evaluateSmartPlaylist(
        { favoriteOnly: true, notPlayedInDays: 10, balancedFlow: true, sortBy: 'least-played' },
        library,
        FIXED_NOW
      )
    );

    const flow = measureMs(() =>
      buildFlowOrder(library, { prioritizeFavorites: true, avoidRecentDays: 3, shuffleSeed: 42, nowMs: FIXED_NOW })
    );

    const discovery = measureMs(() =>
      buildLocalDiscoveryDigest(library, { nowMs: FIXED_NOW, forgottenDays: 14, recentDays: 30, maxPerBucket: 12 })
    );

    const dedupe = measureMs(() => dedupeQueueIds(idsWithDupes));

    const paginate = measureMs(() => paginateQueueSlice(library, 40, 40));

    const windowSlice = measureMs(() => computeCenteredQueueWindow(library, midId, 24));

    const fuzzy = measureMs(() => {
      let matches = 0;
      for (let i = 0; i < library.length; i++) {
        if (fuzzyScoreText(`${library[i].title} ${library[i].artist}`, 'synth echo').matched) {
          matches++;
        }
      }
      return matches;
    });

    console.log(
      `[BENCH Node.js ${size} tracks] smart=${smart.ms.toFixed(2)}ms flow=${flow.ms.toFixed(2)}ms discovery=${discovery.ms.toFixed(2)}ms dedupe=${dedupe.ms.toFixed(2)}ms paginate=${paginate.ms.toFixed(2)}ms window=${windowSlice.ms.toFixed(2)}ms fuzzy=${fuzzy.ms.toFixed(2)}ms`
    );

    // Correctness assertions
    assert.ok(smart.result.length > 0, 'smart playlist must return matches');
    assert.equal(flow.result.length, size, 'flow order must preserve all tracks non-destructively');
    assert.ok(discovery.result.neverPlayedTracks.length > 0, 'discovery must detect never-played tracks');
    assert.ok(discovery.result.unfinishedAlbums.length > 0, 'discovery must detect unfinished albums');
    assert.equal(dedupe.result.length, size, 'dedupe must remove duplicate queue IDs');
    assert.equal(paginate.result.items.length, 40, 'pagination must return first slice of 40');
    assert.equal(paginate.result.hasMore, true, 'pagination must expose remaining tracks');
    assert.equal(windowSlice.result.items.length, 24, 'centered window must return 24 tracks');
    assert.equal(windowSlice.result.totalCount, size, 'centered window must keep real queue count');
    assert.ok(fuzzy.result > 0, 'fuzzy search must find Synthwave Echo tracks');

    // Generous safety bounds so CI never flakes while catching catastrophic O(n^2) regressions
    assert.ok(smart.ms < 3000, `smart playlist took too long: ${smart.ms}ms`);
    assert.ok(flow.ms < 4000, `flow order took too long: ${flow.ms}ms`);
    assert.ok(discovery.ms < 3000, `discovery took too long: ${discovery.ms}ms`);
    assert.ok(dedupe.ms < 1000, `dedupe took too long: ${dedupe.ms}ms`);
    assert.ok(fuzzy.ms < 3000, `fuzzy search took too long: ${fuzzy.ms}ms`);
  });
}
