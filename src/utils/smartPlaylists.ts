import { MediaItem, SmartPlaylistRules } from '../types/media';
import { normalizeSearchText } from './classifier';

export const SMART_MIX_TAGS = [
  'Energia alta',
  'Relaxante',
  'Triste',
  'Épica',
  'Nostálgica',
  'Instrumental',
  'Foco',
  'Treino',
  'Viagem',
] as const;

export interface SmartMixPreset {
  id: string;
  name: string;
  description: string;
  rules: SmartPlaylistRules;
}

export const SMART_MIX_PRESETS: SmartMixPreset[] = [
  {
    id: 'mix-favoritas-esquecidas',
    name: 'Favoritas Esquecidas',
    description: 'Músicas favoritas que você não ouve há pelo menos 15 dias.',
    rules: { favoriteOnly: true, notPlayedInDays: 15, balancedFlow: true, sortBy: 'least-played' },
  },
  {
    id: 'mix-descobertas',
    name: 'Nunca Ouvidas',
    description: 'Faixas da sua biblioteca local que ainda não foram reproduzidas.',
    rules: { neverPlayedOnly: true, balancedFlow: true, sortBy: 'recent' },
  },
  {
    id: 'mix-novidades',
    name: 'Adicionadas Recentemente',
    description: 'Faixas importadas nos últimos 30 dias.',
    rules: { recentAddedDays: 30, sortBy: 'recent' },
  },
  {
    id: 'mix-mais-tocadas',
    name: 'Mais Reproduzidas',
    description: 'As faixas que mais tocaram no seu player.',
    rules: { minPlayCount: 2, sortBy: 'most-played', limit: 60 },
  },
  {
    id: 'mix-sem-capa',
    name: 'Sem Capa',
    description: 'Músicas que ainda não possuem arte de álbum associada.',
    rules: { missingCoverOnly: true, sortBy: 'title' },
  },
  {
    id: 'mix-metadados-incompletos',
    name: 'Metadados Incompletos',
    description: 'Arquivos sem gênero, ano ou artista/álbum definidos.',
    rules: { incompleteMetadataOnly: true, sortBy: 'title' },
  },
  {
    id: 'mix-com-letras',
    name: 'Prontas para Karaokê',
    description: 'Músicas que já possuem letras salvas localmente.',
    rules: { hasLyricsOnly: true, balancedFlow: true, sortBy: 'most-played' },
  },
  {
    id: 'mix-bem-avaliadas',
    name: 'Avaliação Alta (4★+)',
    description: 'Faixas avaliadas com 4 ou 5 estrelas por você.',
    rules: { minRating: 4, balancedFlow: true, sortBy: 'rating' },
  },
];

function isUnknownMeta(value?: string): boolean {
  const v = (value || '').trim().toLowerCase();
  return !v || v === 'desconhecido' || v === 'artista desconhecido' || v === 'álbum desconhecido' || v === 'unknown' || v === 'unknown artist';
}

export function isMetadataIncomplete(item: MediaItem): boolean {
  return isUnknownMeta(item.artist) || isUnknownMeta(item.album) || !item.genre?.trim() || !item.year;
}

/**
 * Organizes a list of tracks in a balanced FLOW sequence:
 * - Never mutates the original playlist array
 * - Avoids placing the same artist back-to-back whenever possible
 * - Optionally boosts favorites earlier in the sequence
 * - Optionally avoids tracks played very recently
 */
export function buildFlowOrder(
  tracks: MediaItem[],
  options: {
    prioritizeFavorites?: boolean;
    avoidRecentDays?: number;
    shuffleSeed?: number;
    nowMs?: number;
  } = {}
): MediaItem[] {
  if (tracks.length <= 2) return [...tracks];
  const nowMs = options.nowMs ?? Date.now();
  const recentCutoff =
    options.avoidRecentDays && options.avoidRecentDays > 0
      ? nowMs - options.avoidRecentDays * 86400_000
      : null;

  // Lightweight deterministic PRNG when shuffleSeed is supplied
  let seed = options.shuffleSeed ?? 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  // Group into artist buckets while scoring priority
  const buckets = new Map<string, MediaItem[]>();
  const scored = [...tracks].map((item) => {
    const isRecent = recentCutoff !== null && (item.lastPlayedAt ?? 0) >= recentCutoff;
    let score = options.shuffleSeed ? rand() * 0.4 : 0;
    if (options.prioritizeFavorites && item.favorite) score += 2.0;
    if ((item.rating ?? 0) >= 4) score += 0.6;
    if (isRecent) score -= 2.5;
    return { item, score };
  });
  scored.sort((a, b) => b.score - a.score);

  for (const { item } of scored) {
    const key = normalizeSearchText(item.artist || 'unknown') || 'unknown';
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }

  const orderedBuckets = [...buckets.entries()];
  const result: MediaItem[] = [];
  let lastArtist = '';

  while (result.length < tracks.length) {
    // Pick bucket with most remaining tracks that isn't the previous artist
    orderedBuckets.sort((a, b) => b[1].length - a[1].length);
    let pickIdx = orderedBuckets.findIndex(([key, list]) => list.length > 0 && key !== lastArtist);
    if (pickIdx < 0) pickIdx = orderedBuckets.findIndex(([, list]) => list.length > 0);
    if (pickIdx < 0) break;
    const [key, list] = orderedBuckets[pickIdx];
    const next = list.shift();
    if (next) {
      result.push(next);
      lastArtist = key;
    }
  }

  return result;
}

export function evaluateSmartPlaylist(
  rules: SmartPlaylistRules,
  library: MediaItem[],
  nowMs: number = Date.now()
): MediaItem[] {
  const musicTracks = library.filter((item) => item.category === 'music' && !item.hidden);

  const filtered = musicTracks.filter((item) => {
    if (rules.favoriteOnly && !item.favorite) return false;
    if (rules.neverPlayedOnly && item.playCount > 0) return false;
    if (rules.minPlayCount !== undefined && item.playCount < rules.minPlayCount) return false;
    if (rules.maxPlayCount !== undefined && item.playCount > rules.maxPlayCount) return false;
    if (rules.hasLyricsOnly && (!item.lyrics || !item.lyrics.trim())) return false;
    if (rules.missingCoverOnly && item.coverUrl && item.coverUrl.trim()) return false;
    if (rules.incompleteMetadataOnly && !isMetadataIncomplete(item)) return false;
    if (rules.minDurationSec !== undefined && item.durationSec < rules.minDurationSec) return false;
    if (rules.maxDurationSec !== undefined && item.durationSec > rules.maxDurationSec) return false;
    if (rules.minRating !== undefined && (item.rating ?? 0) < rules.minRating) return false;

    if (rules.yearFrom !== undefined && (!item.year || item.year < rules.yearFrom)) return false;
    if (rules.yearTo !== undefined && (!item.year || item.year > rules.yearTo)) return false;

    if (rules.recentAddedDays !== undefined && rules.recentAddedDays > 0) {
      const cutoff = nowMs - rules.recentAddedDays * 86400_000;
      if (item.addedAt < cutoff) return false;
    }

    if (rules.notPlayedInDays !== undefined && rules.notPlayedInDays > 0) {
      const cutoff = nowMs - rules.notPlayedInDays * 86400_000;
      if ((item.lastPlayedAt ?? 0) > cutoff) return false;
    }

    if (rules.excludeRecentPlayedDays !== undefined && rules.excludeRecentPlayedDays > 0) {
      const cutoff = nowMs - rules.excludeRecentPlayedDays * 86400_000;
      if (item.lastPlayedAt && item.lastPlayedAt >= cutoff) return false;
    }

    if (rules.genre && rules.genre.trim()) {
      const targetGenre = normalizeSearchText(rules.genre);
      const itemGenre = normalizeSearchText(item.genre || '');
      if (!itemGenre.includes(targetGenre)) return false;
    }

    if (rules.artist && rules.artist.trim()) {
      const targetArtist = normalizeSearchText(rules.artist);
      const itemArtist = normalizeSearchText(`${item.artist} ${item.albumArtist || ''}`);
      if (!itemArtist.includes(targetArtist)) return false;
    }

    if (rules.album && rules.album.trim()) {
      const targetAlbum = normalizeSearchText(rules.album);
      const itemAlbum = normalizeSearchText(item.album || '');
      if (!itemAlbum.includes(targetAlbum)) return false;
    }

    if (rules.tags && rules.tags.length > 0) {
      const itemTags = new Set((item.tags || []).map((t) => normalizeSearchText(t)));
      const matchesAny = rules.tags.some((t) => itemTags.has(normalizeSearchText(t)));
      if (!matchesAny) return false;
    }

    return true;
  });

  const sortBy = rules.sortBy || 'recent';
  filtered.sort((a, b) => {
    if (rules.prioritizeFavorites && a.favorite !== b.favorite) {
      return a.favorite ? -1 : 1;
    }
    if (sortBy === 'most-played') {
      return b.playCount - a.playCount || b.addedAt - a.addedAt;
    }
    if (sortBy === 'least-played') {
      return (a.lastPlayedAt ?? 0) - (b.lastPlayedAt ?? 0) || a.playCount - b.playCount;
    }
    if (sortBy === 'rating') {
      return (b.rating ?? 0) - (a.rating ?? 0) || b.playCount - a.playCount;
    }
    if (sortBy === 'title') {
      return a.title.localeCompare(b.title, 'pt-BR');
    }
    if (sortBy === 'duration') {
      return b.durationSec - a.durationSec;
    }
    return b.addedAt - a.addedAt;
  });

  let ordered = filtered;
  if (rules.balancedFlow || rules.shuffle) {
    ordered = buildFlowOrder(filtered, {
      prioritizeFavorites: rules.prioritizeFavorites,
      avoidRecentDays: rules.excludeRecentPlayedDays,
      shuffleSeed: rules.shuffle ? 1337 + filtered.length : undefined,
      nowMs,
    });
  }

  if (rules.limit && rules.limit > 0) {
    return ordered.slice(0, rules.limit);
  }
  return ordered;
}

export function describeSmartPlaylistRules(rules?: SmartPlaylistRules): string {
  if (!rules) return 'Playlist manual';
  const parts: string[] = [];
  if (rules.favoriteOnly) parts.push('Favoritas');
  if (rules.neverPlayedOnly) parts.push('Nunca ouvidas');
  if (rules.missingCoverOnly) parts.push('Sem capa');
  if (rules.incompleteMetadataOnly) parts.push('Metadados incompletos');
  if (rules.minPlayCount && rules.minPlayCount > 0) parts.push(`${rules.minPlayCount}+ reproduções`);
  if (rules.recentAddedDays && rules.recentAddedDays > 0) parts.push(`Últimos ${rules.recentAddedDays}d`);
  if (rules.notPlayedInDays && rules.notPlayedInDays > 0) parts.push(`Sem ouvir há ${rules.notPlayedInDays}d+`);
  if (rules.hasLyricsOnly) parts.push('Com letras');
  if (rules.minRating && rules.minRating > 0) parts.push(`${rules.minRating}★+`);
  if (rules.genre?.trim()) parts.push(`Gênero: ${rules.genre.trim()}`);
  if (rules.artist?.trim()) parts.push(`Artista: ${rules.artist.trim()}`);
  if (rules.album?.trim()) parts.push(`Álbum: ${rules.album.trim()}`);
  if (rules.tags && rules.tags.length > 0) parts.push(`Tags: ${rules.tags.join(', ')}`);
  if (rules.minDurationSec && rules.minDurationSec > 0) parts.push(`>= ${Math.round(rules.minDurationSec / 60)} min`);
  if (rules.maxDurationSec && rules.maxDurationSec > 0) parts.push(`<= ${Math.round(rules.maxDurationSec / 60)} min`);
  if (rules.balancedFlow) parts.push('Fluxo equilibrado');
  return parts.length > 0 ? `Inteligente · ${parts.join(' · ')}` : 'Playlist inteligente';
}
