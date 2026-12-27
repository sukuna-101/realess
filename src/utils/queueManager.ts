export type QueueSourceKind = 'playlist' | 'album' | 'library' | 'search' | 'artist' | 'custom';

export interface QueueSource {
  kind: QueueSourceKind;
  id?: string;
  label?: string;
}

export interface QueueWindowResult<T> {
  items: T[];
  startIndex: number;
  endIndex: number;
  activeOffset: number;
  totalCount: number;
  hasBefore: boolean;
  hasAfter: boolean;
}

/**
 * Deduplicates queue IDs while preserving the exact user/source order.
 */
export function dedupeQueueIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Returns the index of the currently playing item inside the full queue.
 */
export function findActiveQueueIndex(queueIds: string[], currentId?: string | null): number {
  if (!currentId) return -1;
  return queueIds.indexOf(currentId);
}

/**
 * Returns the next upcoming track ID respecting the full queue length.
 */
export function getNextQueueTrackId(
  queueIds: string[],
  currentId?: string | null,
  repeat: 'off' | 'all' | 'one' = 'off'
): string | null {
  if (queueIds.length === 0) return null;
  const idx = findActiveQueueIndex(queueIds, currentId);
  if (idx < 0) return queueIds[0];
  if (repeat === 'one') return queueIds[idx];
  if (idx + 1 < queueIds.length) return queueIds[idx + 1];
  if (repeat === 'all') return queueIds[0];
  return null;
}

/**
 * Computes a fast sliding window centered around the active track for compact
 * horizontal strips inside the expanded player — NEVER truncating the real queue.
 */
export function computeCenteredQueueWindow<T extends { id: string }>(
  queue: T[],
  currentId: string | undefined | null,
  windowSize = 24
): QueueWindowResult<T> {
  const totalCount = queue.length;
  if (totalCount === 0) {
    return {
      items: [],
      startIndex: 0,
      endIndex: 0,
      activeOffset: -1,
      totalCount: 0,
      hasBefore: false,
      hasAfter: false,
    };
  }
  const safeSize = Math.max(1, Math.floor(windowSize));
  const activeIdx = currentId ? queue.findIndex((item) => item.id === currentId) : -1;
  const anchor = activeIdx >= 0 ? activeIdx : 0;

  // Keep a few played tracks before the anchor and plenty of upcoming tracks after it
  const desiredBefore = Math.min(4, Math.floor(safeSize / 4));
  let startIndex = Math.max(0, anchor - desiredBefore);
  let endIndex = Math.min(totalCount, startIndex + safeSize);

  // Pull start back when close to the end of the queue so the strip remains full
  if (endIndex - startIndex < safeSize && startIndex > 0) {
    startIndex = Math.max(0, endIndex - safeSize);
  }

  return {
    items: queue.slice(startIndex, endIndex),
    startIndex,
    endIndex,
    activeOffset: activeIdx >= 0 ? activeIdx - startIndex : -1,
    totalCount,
    hasBefore: startIndex > 0,
    hasAfter: endIndex < totalCount,
  };
}

/**
 * Progressive pagination slice for QueueDrawer / MobileQueue.
 * Always keeps access to the entire queue (50, 100, 500, 1000, 5000+ tracks).
 */
export function paginateQueueSlice<T>(
  queue: T[],
  visibleLimit: number,
  pageStep = 40
): { items: T[]; hasMore: boolean; remaining: number; nextLimit: number } {
  const total = queue.length;
  const clamped = Math.min(total, Math.max(pageStep, visibleLimit));
  return {
    items: queue.slice(0, clamped),
    hasMore: clamped < total,
    remaining: Math.max(0, total - clamped),
    nextLimit: Math.min(total, clamped + pageStep),
  };
}

/**
 * Synchronizes the active queue IDs when the originating playlist is mutated:
 * - Preserves the currently playing track even if removed from the playlist
 * - Appends newly added playlist tracks in order
 * - Removes deleted tracks (except active track so playback never crashes)
 * - Mirrors playlist reordering cleanly when unshuffled
 */
export function syncQueueWithPlaylistMutation(params: {
  queueIds: string[];
  currentId?: string | null;
  updatedPlaylistTrackIds: string[];
  shuffle: boolean;
  mutation: 'add' | 'remove' | 'reorder';
}): string[] {
  const { queueIds, currentId, updatedPlaylistTrackIds, shuffle, mutation } = params;
  const targetSet = new Set(updatedPlaylistTrackIds);

  if (mutation === 'reorder' && !shuffle) {
    const manualExtras = queueIds.filter((id) => !targetSet.has(id));
    return dedupeQueueIds([...updatedPlaylistTrackIds, ...manualExtras]);
  }

  if (mutation === 'add') {
    const existing = new Set(queueIds);
    const additions = updatedPlaylistTrackIds.filter((id) => !existing.has(id));
    return additions.length > 0 ? [...queueIds, ...additions] : queueIds;
  }

  // mutation === 'remove': drop removed tracks but never interrupt the currently playing track
  const next = queueIds.filter((id) => targetSet.has(id) || id === currentId);
  return next.length === queueIds.length ? queueIds : next;
}

/**
 * Human-readable Brazilian Portuguese label for the active queue source.
 */
export function formatQueueSourceLabel(source?: QueueSource | null, totalCount = 0): string {
  const countLabel = totalCount === 1 ? '1 faixa' : `${totalCount} faixas`;
  if (!source) return `Fila atual · ${countLabel}`;
  switch (source.kind) {
    case 'playlist':
      return source.label ? `Playlist: ${source.label} · ${countLabel}` : `Playlist · ${countLabel}`;
    case 'album':
      return source.label ? `Álbum: ${source.label} · ${countLabel}` : `Álbum · ${countLabel}`;
    case 'artist':
      return source.label ? `Artista: ${source.label} · ${countLabel}` : `Artista · ${countLabel}`;
    case 'search':
      return `Busca · ${countLabel}`;
    case 'library':
      return `Biblioteca completa · ${countLabel}`;
    default:
      return source.label ? `${source.label} · ${countLabel}` : `Fila personalizada · ${countLabel}`;
  }
}
