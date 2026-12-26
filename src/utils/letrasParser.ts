/**
 * Pure utilities for https://www.letras.mus.br/ URL generation, strict URL validation,
 * and safe plain-text extraction from song HTML (no DOM injection or unsafe regex).
 */

const ALLOWED_LETRAS_HOSTS = new Set(['www.letras.mus.br', 'letras.mus.br']);

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&hellip;': '…',
  '&mdash;': '—',
  '&ndash;': '–',
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d{1,7});/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]{1,6});/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&[a-zA-Z0-9#]+;/g, (entity) => HTML_ENTITIES[entity.toLowerCase()] ?? entity);
}

/**
 * Strips noise tags like (Official Video), [Ao Vivo], feat. X before building a Letras.mus.br slug.
 */
function stripTrackNoiseForSlug(raw: string): string {
  return raw
    .replace(/\([^)]*(official|lyric|audio|video|mv|hd|4k|clipe|visualizer|remaster|explicit|bonus|legendado|tradu[cç][aã]o|slowed|reverb|sped\s*up|ao\s*vivo|live|prod\.)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*(official|lyric|audio|video|mv|hd|4k|clipe|visualizer|remaster|explicit|bonus|legendado|tradu[cç][aã]o|slowed|reverb|sped\s*up|ao\s*vivo|live|prod\.)[^\]]*\]/gi, ' ')
    .replace(/\s+(feat\.?|ft\.?|part\.?)\s+.+$/i, ' ')
    .trim();
}

export function toLetrasSlug(raw: string): string {
  const cleaned = stripTrackNoiseForSlug(raw || '');
  return cleaned
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildLetrasUrls(artist: string, title: string): {
  directUrl: string;
  searchUrl: string;
} {
  const artistSlug = toLetrasSlug(artist === 'Artista Desconhecido' ? '' : artist);
  const titleSlug = toLetrasSlug(title);
  const cleanArtist = artist && artist.toLowerCase() !== 'artista desconhecido' ? artist.trim() : '';
  const query = [cleanArtist, title.trim()].filter(Boolean).join(' ');
  const searchUrl = `https://www.letras.mus.br/?q=${encodeURIComponent(query)}`;
  const directUrl =
    artistSlug && titleSlug ? `https://www.letras.mus.br/${artistSlug}/${titleSlug}/` : searchUrl;
  return { directUrl, searchUrl };
}

/**
 * Strict allowlist check so only https://www.letras.mus.br/... song URLs are accepted.
 */
export function isValidLetrasUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (!ALLOWED_LETRAS_HOSTS.has(parsed.hostname.toLowerCase())) return false;
    if (parsed.port && parsed.port !== '443') return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Extracts a balanced <div>...</div> inner HTML starting from the opening tag match index.
 * Avoids catastrophic backtracking from naive nested regexes.
 */
function extractBalancedDivInnerHtml(html: string, openingMatchIndex: number): string | null {
  const openEnd = html.indexOf('>', openingMatchIndex);
  if (openEnd === -1) return null;
  const start = openEnd + 1;
  let depth = 1;
  let cursor = start;

  while (cursor < html.length && depth > 0) {
    const nextOpen = html.indexOf('<div', cursor);
    const nextClose = html.indexOf('</div>', cursor);
    if (nextClose === -1) return null;

    if (nextOpen !== -1 && nextOpen < nextClose) {
      const charAfter = html[nextOpen + 4];
      if (charAfter === ' ' || charAfter === '>' || charAfter === '\n' || charAfter === '\t' || charAfter === '/') {
        depth += 1;
      }
      cursor = nextOpen + 4;
    } else {
      depth -= 1;
      if (depth === 0) {
        return html.slice(start, nextClose);
      }
      cursor = nextClose + 6;
    }
  }
  return null;
}

/**
 * Converts HTML extracted from Letras.mus.br lyric containers into clean plain text lines.
 */
export function htmlFragmentToPlainLyrics(fragment: string): string {
  const normalized = fragment
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p\s*>/gi, '\n\n')
    .replace(/<p\b[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '');

  const decoded = decodeHtmlEntities(normalized)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const lines = decoded
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim());

  // Collapse more than 1 consecutive blank line and trim edges
  const out: string[] = [];
  for (const line of lines) {
    if (!line) {
      if (out.length > 0 && out[out.length - 1] !== '') out.push('');
    } else {
      out.push(line);
    }
  }
  while (out.length > 0 && out[0] === '') out.shift();
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out.join('\n').trim();
}

/**
 * Parses lyrics text from a https://www.letras.mus.br/ song HTML page.
 */
export function parseLetrasHtml(html: string): {
  lyrics: string;
  title?: string;
  artist?: string;
} | null {
  if (!html || typeof html !== 'string') return null;

  // Try modern and classic Letras.mus.br lyric container classes in order
  const containerPatterns = [
    /<div\b[^>]*class="[^"]*\blyric-original\b[^"]*"[^>]*>/i,
    /<div\b[^>]*class="[^"]*\bcnt-letra\b[^"]*"[^>]*>/i,
    /<div\b[^>]*data-lyrics-container="true"[^>]*>/i,
  ];

  let lyricsFragment: string | null = null;
  for (const pattern of containerPatterns) {
    const match = pattern.exec(html);
    if (match) {
      const extracted = extractBalancedDivInnerHtml(html, match.index);
      if (extracted && extracted.trim().length > 20) {
        lyricsFragment = extracted;
        break;
      }
    }
  }

  if (!lyricsFragment) return null;
  const lyrics = htmlFragmentToPlainLyrics(lyricsFragment);
  if (!lyrics || lyrics.length < 20) return null;

  const h1Match = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const title = h1Match ? decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, '')).trim() : undefined;

  const h2Match = /<h2\b[^>]*class="[^"]*\btextStyle-secondary\b[^"]*"[^>]*>([\s\S]*?)<\/h2>/i.exec(html);
  const artist = h2Match ? decodeHtmlEntities(h2Match[1].replace(/<[^>]+>/g, '')).trim() : undefined;

  return { lyrics, title: title || undefined, artist: artist || undefined };
}
