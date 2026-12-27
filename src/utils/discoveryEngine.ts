import { MediaItem } from '../types/media';
import { isMetadataIncomplete } from './smartPlaylists';

export interface UnfinishedAlbumInsight {
  album: string;
  artist: string;
  playedCount: number;
  totalCount: number;
  coverUrl?: string;
  unplayedTrackIds: string[];
}

export interface ArtistInsight {
  artist: string;
  trackCount: number;
  totalPlays: number;
  favoriteCount: number;
  coverUrl?: string;
}

export interface LocalDiscoveryDigest {
  forgottenTracks: MediaItem[];
  neverPlayedTracks: MediaItem[];
  recentlyAddedTracks: MediaItem[];
  missingCoverTracks: MediaItem[];
  incompleteMetadataTracks: MediaItem[];
  unfinishedAlbums: UnfinishedAlbumInsight[];
  favoriteArtists: ArtistInsight[];
}

/**
 * Pure local-first library discovery analyzer.
 * Zero network calls, zero fabricated metrics — derived strictly from real user MediaItems.
 */
export function buildLocalDiscoveryDigest(
  library: MediaItem[],
  options: { nowMs?: number; forgottenDays?: number; recentDays?: number; maxPerBucket?: number } = {}
): LocalDiscoveryDigest {
  const nowMs = options.nowMs ?? Date.now();
  const forgottenCutoff = nowMs - (options.forgottenDays ?? 14) * 86400_000;
  const recentCutoff = nowMs - (options.recentDays ?? 30) * 86400_000;
  const limit = options.maxPerBucket ?? 12;

  const music = library.filter((i) => i.category === 'music' && !i.hidden && !i.isSeed);

  const forgottenTracks = music
    .filter((i) => (i.playCount > 0 || i.favorite) && (i.lastPlayedAt ?? 0) > 0 && (i.lastPlayedAt ?? 0) <= forgottenCutoff)
    .sort((a, b) => (a.lastPlayedAt ?? 0) - (b.lastPlayedAt ?? 0))
    .slice(0, limit);

  const neverPlayedTracks = music
    .filter((i) => i.playCount === 0)
    .sort((a, b) => b.addedAt - a.addedAt)
    .slice(0, limit);

  const recentlyAddedTracks = music
    .filter((i) => i.addedAt >= recentCutoff)
    .sort((a, b) => b.addedAt - a.addedAt)
    .slice(0, limit);

  const missingCoverTracks = music.filter((i) => !i.coverUrl || !i.coverUrl.trim());
  const incompleteMetadataTracks = music.filter((i) => isMetadataIncomplete(i));

  // Unfinished albums: albums that have >= 2 tracks, at least 1 played, and at least 1 unplayed
  const albumMap = new Map<string, MediaItem[]>();
  for (const item of music) {
    const albumName = (item.album || '').trim();
    if (!albumName || albumName.toLowerCase() === 'álbum desconhecido' || albumName.toLowerCase() === 'unknown album') {
      continue;
    }
    const key = `${albumName.toLowerCase()}::${(item.albumArtist || item.artist || '').toLowerCase()}`;
    const list = albumMap.get(key) ?? [];
    list.push(item);
    albumMap.set(key, list);
  }
  const unfinishedAlbums: UnfinishedAlbumInsight[] = [];
  for (const items of albumMap.values()) {
    if (items.length < 2) continue;
    const played = items.filter((i) => i.playCount > 0);
    const unplayed = items.filter((i) => i.playCount === 0);
    if (played.length > 0 && unplayed.length > 0) {
      unfinishedAlbums.push({
        album: items[0].album,
        artist: items[0].albumArtist || items[0].artist,
        playedCount: played.length,
        totalCount: items.length,
        coverUrl: items.find((i) => i.coverUrl)?.coverUrl,
        unplayedTrackIds: unplayed.map((i) => i.id),
      });
    }
  }
  unfinishedAlbums.sort((a, b) => b.playedCount / b.totalCount - a.playedCount / a.totalCount);

  // Favorite artists ranked by real plays + favorites
  const artistMap = new Map<string, ArtistInsight>();
  for (const item of music) {
    const artistName = (item.artist || '').trim();
    if (!artistName || artistName.toLowerCase() === 'artista desconhecido') continue;
    const key = artistName.toLowerCase();
    const existing = artistMap.get(key) ?? {
      artist: artistName,
      trackCount: 0,
      totalPlays: 0,
      favoriteCount: 0,
      coverUrl: item.coverUrl,
    };
    existing.trackCount += 1;
    existing.totalPlays += item.playCount;
    if (item.favorite) existing.favoriteCount += 1;
    if (!existing.coverUrl && item.coverUrl) existing.coverUrl = item.coverUrl;
    artistMap.set(key, existing);
  }
  const favoriteArtists = [...artistMap.values()]
    .filter((a) => a.totalPlays > 0 || a.favoriteCount > 0)
    .sort((a, b) => b.totalPlays + b.favoriteCount * 3 - (a.totalPlays + a.favoriteCount * 3))
    .slice(0, limit);

  return {
    forgottenTracks,
    neverPlayedTracks,
    recentlyAddedTracks,
    missingCoverTracks,
    incompleteMetadataTracks,
    unfinishedAlbums: unfinishedAlbums.slice(0, limit),
    favoriteArtists,
  };
}
