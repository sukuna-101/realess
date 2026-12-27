import { NamedQueueSlot, RepeatMode } from '../types/media';

const STORAGE_KEY = 'nexus_multi_queues_v1';
const ACTIVE_KEY = 'nexus_active_queue_slot_v1';
export const DEFAULT_QUEUE_SLOT_ID = 'main';

export function createDefaultQueueSlot(now = Date.now()): NamedQueueSlot {
  return {
    id: DEFAULT_QUEUE_SLOT_ID,
    name: 'Principal',
    trackIds: [],
    positionSec: 0,
    shuffle: false,
    repeat: 'off',
    updatedAt: now,
  };
}

export function loadMultiQueueState(): { slots: NamedQueueSlot[]; activeId: string } {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    const savedActive = typeof localStorage !== 'undefined' ? localStorage.getItem(ACTIVE_KEY) : null;
    const parsed = raw ? (JSON.parse(raw) as NamedQueueSlot[]) : [];
    const valid = Array.isArray(parsed)
      ? parsed.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && Array.isArray(s.trackIds))
      : [];
    const slots = valid.length > 0 ? valid : [createDefaultQueueSlot()];
    const activeId = savedActive && slots.some((s) => s.id === savedActive) ? savedActive : slots[0].id;
    return { slots, activeId };
  } catch {
    return { slots: [createDefaultQueueSlot()], activeId: DEFAULT_QUEUE_SLOT_ID };
  }
}

export function persistMultiQueueState(slots: NamedQueueSlot[], activeId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
    localStorage.setItem(ACTIVE_KEY, activeId);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function upsertQueueSlotSnapshot(
  slots: NamedQueueSlot[],
  slotId: string,
  snapshot: {
    trackIds: string[];
    currentTrackId?: string;
    positionSec: number;
    shuffle: boolean;
    repeat: RepeatMode;
    sourceLabel?: string;
  },
  now = Date.now()
): NamedQueueSlot[] {
  let found = false;
  const next = slots.map((slot) => {
    if (slot.id !== slotId) return slot;
    found = true;
    return {
      ...slot,
      trackIds: [...snapshot.trackIds],
      currentTrackId: snapshot.currentTrackId,
      positionSec: Math.max(0, snapshot.positionSec),
      shuffle: snapshot.shuffle,
      repeat: snapshot.repeat,
      sourceLabel: snapshot.sourceLabel,
      updatedAt: now,
    };
  });
  if (!found) {
    next.push({
      id: slotId,
      name: slotId === DEFAULT_QUEUE_SLOT_ID ? 'Principal' : `Fila ${next.length + 1}`,
      trackIds: [...snapshot.trackIds],
      currentTrackId: snapshot.currentTrackId,
      positionSec: Math.max(0, snapshot.positionSec),
      shuffle: snapshot.shuffle,
      repeat: snapshot.repeat,
      sourceLabel: snapshot.sourceLabel,
      updatedAt: now,
    });
  }
  return next;
}

export function addNamedQueueSlot(
  slots: NamedQueueSlot[],
  name: string,
  initialTrackIds: string[] = [],
  now = Date.now()
): { slots: NamedQueueSlot[]; created: NamedQueueSlot } {
  const cleanName = name.trim().slice(0, 32) || `Fila ${slots.length + 1}`;
  const created: NamedQueueSlot = {
    id: `q-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    trackIds: [...initialTrackIds],
    currentTrackId: initialTrackIds[0],
    positionSec: 0,
    shuffle: false,
    repeat: 'off',
    updatedAt: now,
  };
  return { slots: [...slots, created], created };
}

export function renameNamedQueueSlot(slots: NamedQueueSlot[], slotId: string, name: string): NamedQueueSlot[] {
  const cleanName = name.trim().slice(0, 32);
  if (!cleanName) return slots;
  return slots.map((s) => (s.id === slotId ? { ...s, name: cleanName, updatedAt: Date.now() } : s));
}

export function removeNamedQueueSlot(
  slots: NamedQueueSlot[],
  slotId: string
): { slots: NamedQueueSlot[]; fallbackActiveId: string } {
  if (slots.length <= 1 || slotId === DEFAULT_QUEUE_SLOT_ID) {
    return { slots, fallbackActiveId: slots[0]?.id || DEFAULT_QUEUE_SLOT_ID };
  }
  const next = slots.filter((s) => s.id !== slotId);
  return {
    slots: next.length > 0 ? next : [createDefaultQueueSlot()],
    fallbackActiveId: next[0]?.id || DEFAULT_QUEUE_SLOT_ID,
  };
}
