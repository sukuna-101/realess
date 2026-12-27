import assert from 'node:assert/strict';
import test from 'node:test';
import { MediaItem } from '../types/media';
import { buildFlowOrder, evaluateSmartPlaylist, SMART_MIX_PRESETS } from './smartPlaylists';

function makeTrack(overrides: Partial<MediaItem> & { id: string }): MediaItem {
  return {
    title: overrides.id,
    artist: 'Artist 1',
    album: 'Album 1',
    category: 'music',
    format: 'MP3',
    mimeType: 'audio/mpeg',
    sizeBytes: 1000,
    durationSec: 180,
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

test('evaluateSmartPlaylist filters dynamically on favorites, recent days, play counts, lyrics, and genre', () => {
  const now = 100 * 86400_000;
  const library: MediaItem[] = [
    makeTrack({ id: 't1', favorite: true, playCount: 10, addedAt: now - 2 * 86400_000, genre: 'Rock', lyrics: '[00:01.00] Hello' }),
    makeTrack({ id: 't2', favorite: true, playCount: 1, addedAt: now - 40 * 86400_000, genre: 'Jazz' }),
    makeTrack({ id: 't3', favorite: false, playCount: 0, addedAt: now - 1 * 86400_000, genre: 'Rock' }),
  ];

  const favRock = evaluateSmartPlaylist({ favoriteOnly: true, genre: 'rock', hasLyricsOnly: true }, library, now);
  assert.deepEqual(favRock.map((t) => t.id), ['t1']);

  const neverPlayed = evaluateSmartPlaylist({ neverPlayedOnly: true }, library, now);
  assert.deepEqual(neverPlayed.map((t) => t.id), ['t3']);

  const recent = evaluateSmartPlaylist({ recentAddedDays: 7 }, library, now);
  assert.equal(recent.length, 2);
});

test('evaluateSmartPlaylist supports NEXUS MIX notPlayedInDays, rating, tags, and missingCoverOnly', () => {
  const now = 100 * 86400_000;
  const library: MediaItem[] = [
    makeTrack({ id: 'old-fav', favorite: true, rating: 5, tags: ['Treino'], lastPlayedAt: now - 20 * 86400_000, coverUrl: 'ok.jpg' }),
    makeTrack({ id: 'fresh-fav', favorite: true, rating: 3, tags: ['Relaxante'], lastPlayedAt: now - 2 * 86400_000 }),
  ];

  const forgottenFavs = evaluateSmartPlaylist({ favoriteOnly: true, notPlayedInDays: 15, minRating: 4 }, library, now);
  assert.deepEqual(forgottenFavs.map((t) => t.id), ['old-fav']);

  const byTag = evaluateSmartPlaylist({ tags: ['relaxante'] }, library, now);
  assert.deepEqual(byTag.map((t) => t.id), ['fresh-fav']);

  const noCover = evaluateSmartPlaylist({ missingCoverOnly: true }, library, now);
  assert.deepEqual(noCover.map((t) => t.id), ['fresh-fav']);

  assert.ok(SMART_MIX_PRESETS.length >= 6);
});

test('buildFlowOrder separates same-artist tracks without mutating input array', () => {
  const input: MediaItem[] = [
    makeTrack({ id: 'a1', artist: 'Alpha' }),
    makeTrack({ id: 'a2', artist: 'Alpha' }),
    makeTrack({ id: 'b1', artist: 'Beta' }),
    makeTrack({ id: 'c1', artist: 'Gamma' }),
  ];
  const snapshot = input.map((t) => t.id);
  const flow = buildFlowOrder(input, { prioritizeFavorites: true });

  assert.deepEqual(input.map((t) => t.id), snapshot);
  assert.equal(flow.length, 4);
  for (let i = 1; i < flow.length; i++) {
    assert.notEqual(flow[i].artist, flow[i - 1].artist);
  }
});
