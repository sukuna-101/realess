import { LyricLine } from '../types/media';

const LRC_TIME_RE = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

export interface LrcMetadata {
  title?: string;
  artist?: string;
  album?: string;
  by?: string;
  offsetMs?: number;
}

export interface ParsedLyricsDocument {
  lines: LyricLine[];
  metadata: LrcMetadata;
  hasTimedLines: boolean;
}

function parseTimeTag(minStr: string, secStr: string, fracStr?: string): number {
  const mins = Number(minStr);
  const secs = Number(secStr);
  if (!fracStr) return mins * 60 + secs;
  const frac = fracStr.length === 3 ? Number(fracStr) / 1000 : Number(fracStr) / Math.pow(10, fracStr.length);
  return mins * 60 + secs + frac;
}

export function formatLrcTimestamp(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const centis = Math.floor((clamped - Math.floor(clamped)) * 100);
  return `[${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}]`;
}

export function sortLyricsChronologically(lines: LyricLine[]): LyricLine[] {
  return [...lines].sort((a, b) => {
    if (a.timeSec === null && b.timeSec === null) return a.id - b.id;
    if (a.timeSec === null) return 1;
    if (b.timeSec === null) return -1;
    return a.timeSec - b.timeSec;
  });
}

function normalizeLineForDedupe(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Removes duplicate LRC entries (same timestamp + same line) and collapses runaway
 * consecutive identical lines (> 2 in a row) while preserving genuine chorus progression.
 */
export function dedupeLyricsLines(lines: LyricLine[], maxConsecutiveRepeats = 2): {
  lines: LyricLine[];
  removedCount: number;
} {
  const out: LyricLine[] = [];
  let removedCount = 0;
  let lastNorm = '';
  let consecutiveCount = 0;

  for (const line of lines) {
    const norm = normalizeLineForDedupe(line.text);
    const prev = out[out.length - 1];

    // Exact duplicate timed entry (same text within 0.25s)
    if (
      prev &&
      line.timeSec !== null &&
      prev.timeSec !== null &&
      Math.abs(line.timeSec - prev.timeSec) <= 0.25 &&
      norm === normalizeLineForDedupe(prev.text)
    ) {
      removedCount += 1;
      continue;
    }

    if (norm && norm === lastNorm) {
      consecutiveCount += 1;
      if (consecutiveCount > maxConsecutiveRepeats) {
        removedCount += 1;
        continue;
      }
    } else {
      lastNorm = norm;
      consecutiveCount = 1;
    }

    out.push(line);
  }

  return { lines: out, removedCount };
}

/**
 * Cleans raw lyrics text (plain or LRC) by removing duplicate timestamps, runaway repeated
 * consecutive lines, and exact back-to-back duplicate stanzas in plain lyrics.
 */
export function dedupeRepeatedLyrics(raw: string): {
  text: string;
  removedCount: number;
} {
  const clean = raw.replace(/\r\n/g, '\n').trim();
  if (!clean) return { text: '', removedCount: 0 };

  const hasLrcTags = /\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]/.test(clean);
  if (hasLrcTags) {
    const doc = parseLyricsDocument(clean, { skipDedupe: true });
    const deduped = dedupeLyricsLines(doc.lines, 1);
    if (deduped.removedCount === 0) return { text: clean, removedCount: 0 };
    return {
      text: exportLyricsToLrc(
        deduped.lines,
        doc.metadata.title,
        doc.metadata.artist,
        doc.metadata.album,
        doc.metadata.offsetMs
      ),
      removedCount: deduped.removedCount,
    };
  }

  // Plain text: collapse back-to-back duplicate stanzas and runaway repeated lines
  const stanzas = clean
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    )
    .filter((block) => block.length > 0);

  const keptStanzas: string[][] = [];
  let removedCount = 0;
  let prevStanzaSig = '';

  for (const block of stanzas) {
    const cleanedBlock: string[] = [];
    let lastNorm = '';
    let streak = 0;
    for (const line of block) {
      const norm = normalizeLineForDedupe(line);
      if (norm && norm === lastNorm) {
        streak += 1;
        if (streak > 2) {
          removedCount += 1;
          continue;
        }
      } else {
        lastNorm = norm;
        streak = 1;
      }
      cleanedBlock.push(line);
    }

    const sig = cleanedBlock.map(normalizeLineForDedupe).filter(Boolean).join('|');
    if (cleanedBlock.length >= 2 && sig && sig === prevStanzaSig) {
      removedCount += cleanedBlock.length;
      continue;
    }
    prevStanzaSig = sig;
    keptStanzas.push(cleanedBlock);
  }

  // Also collapse if the entire plain lyric is just one repeated block pasted twice
  if (keptStanzas.length >= 2 && keptStanzas.length % 2 === 0) {
    const half = keptStanzas.length / 2;
    const firstSig = keptStanzas.slice(0, half).map((b) => b.map(normalizeLineForDedupe).join('|')).join('||');
    const secondSig = keptStanzas.slice(half).map((b) => b.map(normalizeLineForDedupe).join('|')).join('||');
    if (firstSig && firstSig === secondSig) {
      removedCount += keptStanzas.slice(half).reduce((acc, b) => acc + b.length, 0);
      keptStanzas.splice(half);
    }
  }

  return {
    text: keptStanzas.map((b) => b.join('\n')).join('\n\n').trim(),
    removedCount,
  };
}

export function parseLyricsDocument(
  raw: string,
  opts?: { skipDedupe?: boolean }
): ParsedLyricsDocument {
  const clean = raw.replace(/\r\n/g, '\n').trim();
  if (!clean) return { lines: [], metadata: {}, hasTimedLines: false };

  const rows = clean.split('\n');
  const parsed: LyricLine[] = [];
  const metadata: LrcMetadata = {};
  let counter = 1;

  for (const row of rows) {
    const trimmed = row.trim();
    if (!trimmed) continue;

    const metaMatch = /^\[(ar|ti|al|by|offset|length|re|ve):([^\]]*)\]$/i.exec(trimmed);
    if (metaMatch) {
      const tag = metaMatch[1].toLowerCase();
      const val = metaMatch[2].trim();
      if (tag === 'ti' && val) metadata.title = val;
      if (tag === 'ar' && val) metadata.artist = val;
      if (tag === 'al' && val) metadata.album = val;
      if (tag === 'by' && val) metadata.by = val;
      if (tag === 'offset') {
        const ms = Number(val);
        if (Number.isFinite(ms)) metadata.offsetMs = ms;
      }
      continue;
    }

    const matches = Array.from(trimmed.matchAll(LRC_TIME_RE));
    if (matches.length > 0) {
      const lyricText = trimmed.replace(LRC_TIME_RE, '').trim();
      for (const m of matches) {
        const timeSec = parseTimeTag(m[1], m[2], m[3]);
        parsed.push({
          id: counter++,
          timeSec,
          text: lyricText || '♪',
        });
      }
    } else {
      parsed.push({
        id: counter++,
        timeSec: null,
        text: trimmed,
      });
    }
  }

  const hasTimedLines = parsed.some((l) => l.timeSec !== null);
  const ordered = hasTimedLines ? sortLyricsChronologically(parsed) : parsed;
  const lines = opts?.skipDedupe ? ordered : dedupeLyricsLines(ordered, 2).lines;
  return {
    lines,
    metadata,
    hasTimedLines,
  };
}

export function parseLyrics(raw: string): LyricLine[] {
  return parseLyricsDocument(raw).lines;
}

export function exportLyricsToLrc(
  lines: LyricLine[],
  title?: string,
  artist?: string,
  album?: string,
  offsetMs?: number
): string {
  const header: string[] = [];
  if (title) header.push(`[ti:${title}]`);
  if (artist) header.push(`[ar:${artist}]`);
  if (album) header.push(`[al:${album}]`);
  if (offsetMs && Number.isFinite(offsetMs)) header.push(`[offset:${Math.round(offsetMs)}]`);
  const ordered = lines.some((l) => l.timeSec !== null) ? sortLyricsChronologically(lines) : lines;
  const body = ordered.map((line) =>
    line.timeSec !== null ? `${formatLrcTimestamp(line.timeSec)} ${line.text}` : line.text
  );
  return [...header, ...body].join('\n');
}

export function getActiveLyricIndex(lines: LyricLine[], currentTimeSec: number, offsetSec = 0): number {
  const t = currentTimeSec + offsetSec;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    const lt = lines[i].timeSec;
    if (lt !== null && lt <= t + 0.05) {
      active = i;
    } else if (lt !== null && lt > t + 0.05) {
      break;
    }
  }
  return active;
}
