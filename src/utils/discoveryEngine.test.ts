import assert from 'node:assert/strict';
import test from 'node:test';
import { MediaItem } from '../types/media';
import { buildLocalDiscoveryDigest } from './discoveryEngine';

function track(overrides: Partial<MediaItem> & { id: string }): MediaItem {
  return {
    title: overrides.id,
    artist: 'Artista A',
    album: 'Álbum X',
    category: 'music',
    format: 'MP3',
    mimeType: 'audio/mpeg',
    sizeBytes: 1000,
    durationSec: 200,
    favorite: false,
    playCount: 0,
    lastPositionSec: 0,
    addedAt: 1000,
    source: 'library',
    compatibility: 'native',
    technical: { format: 'MP3' },
    ...overrides,
  };
}

test('buildLocalDiscoveryDigest computes forgotten tracks, unfinished albums, missing covers, and excludes seed tracks', () => {
  const now = 100 * 86400_000;
  const items: MediaItem[] = [
    track({ id: 'forgotten', favorite: true, playCount: 4, lastPlayedAt: now - 30 * 86400_000, addedAt: now - 60 * 86400_000, genre: 'Rock', year: 2020, coverUrl: 'x.jpg' }),
    track({ id: 'recent-unplayed', playCount: 0, addedAt: now - 2 * 86400_000, genre: 'Rock', year: 2020 }),
    track({ id: 'seed-ignored', isSeed: true, playCount: 0, addedAt: now }),
  ];

  const digest = buildLocalDiscoveryDigest(items, { nowMs: now, forgottenDays: 14, recentDays: 30 });
  assert.deepEqual(digest.forgottenTracks.map((t) => t.id), ['forgotten']);
  assert.deepEqual(digest.neverPlayedTracks.map((t) => t.id), ['recent-unplayed']);
  assert.deepEqual(digest.missingCoverTracks.map((t) => t.id), ['recent-unplayed']);
  assert.equal(digest.unfinishedAlbums.length, 1);
  assert.equal(digest.unfinishedAlbums[0].playedCount, 1);
  assert.equal(digest.unfinishedAlbums[0].totalCount, 2);
  assert.equal(digest.favoriteArtists[0].artist, 'Artista A');
});
