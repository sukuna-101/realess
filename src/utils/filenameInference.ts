import { normalizeSearchText } from './classifier';

const RIP_NOISE_PATTERNS: RegExp[] = [
  /https?:\/\/\S+/gi,
  /\b(?:www\.)?(?:youtube\.com|youtu\.be)\S*/gi,
  /\(\s*_?FLP\s*\)/gi,
  /\b_?FLP\b/gi,
  /\[(?:Free Download|Official[^\]]*|Lyrics?|Audio|HD|HQ|4K|1080p|720p|Legendado[^\]]*|Tradu[cç][aã]o[^\]]*|Clipe[^\]]*|Slowed[^\]]*|Sped\s*Up[^\]]*|Speed\s*Up[^\]]*|Reverb[^\]]*|Bass\s*Boost(?:ed)?[^\]]*|Ao\s*Vivo[^\]]*|Live[^\]]*|Prod\.[^\]]*)\]/gi,
  /\((?:Official\s*(?:Music\s*)?Video|Official\s*Audio|Official\s*Lyric\s*Video|Lyric\s*Video|Lyrics?|Audio|Music\s*Video|Clipe\s*Oficial|V[ií]deo\s*Oficial|Áudio\s*Oficial|Audio\s*Oficial|Visualizer|Live|Ao\s*Vivo|HD|HQ|4K|Explicit|Clean|Legendado|Tradu[cç][aã]o|Slowed(?:\s*\+?\s*Reverb)?|Sped\s*Up|Speed\s*Up|Nightcore|Bass\s*Boost(?:ed)?|Instrumental|Karaoke|Ac[uú]stico|Acoustic|Radio\s*Edit|Extended|Prod\.[^)]*)\)/gi,
  /\((?:M4A|MP3|AAC|OPUS|FLAC)[_\s-]*(?:\d{2,4}K(?:bps)?)\)/gi,
  /\((?:\d{2,4}\s*kbps)\)/gi,
  /\bFULL\s*VER(?:\([^)]*\))?/gi,
  /\((?:Remaster(?:ed)?(?:\s*\d{4})?)\)/gi,
  /\b(?:128kbps|192kbps|256kbps|320kbps|HQ)\b/gi,
  /\s*[-–—]\s*topic\b/gi,
  /\b(?:vevo|canal\s*oficial|official\s*(?:channel|music|audio))\b/gi,
];

const MODIFIER_SEGMENT_RX =
  /^(?:official(?:\s+(?:music|lyric)?\s*(?:video|audio))?|clipe\s*oficial|v[ií]deo\s*oficial|audio\s*oficial|áudio\s*oficial|lyric\s*video|lyrics?|legendado|tradu[cç][aã]o|visualizer|slowed(?:\s*\+?\s*reverb)?|reverb|super\s*slowed|sped\s*up|speed\s*up|nightcore|bass\s*boost(?:ed)?|ao\s*vivo|live|ac[uú]stico|acoustic|instrumental|karaoke|remix|extended|radio\s*edit|full\s*ver|hd|hq|4k|1080p|720p|explicit|clean|prod\.?.*|canal\s*oficial|topic)$/i;

const GENERIC_ARTIST_TOKENS = new Set([
  '',
  'artista desconhecido',
  'desconhecido',
  'unknown artist',
  'unknown',
  'various artists',
  'vários artistas',
  'varios artistas',
  'va',
]);

export interface InferredFilenameMetadata {
  title: string;
  artist: string;
  album?: string;
  inferred: boolean;
}

function isModifierSegment(segment: string): boolean {
  const clean = segment.replace(/[()[\]]/g, '').trim();
  if (!clean) return true;
  if (MODIFIER_SEGMENT_RX.test(clean)) return true;
  return /^slowed\b.*\breverb$/i.test(clean);
}

/**
 * Strips channel suffixes ("- Topic", "VEVO", "Oficial"), featured artists
 * ("feat.", "ft.", "featuring"), and multi-artist collab lists (",", "&", ";", " x ")
 * so grouping places tracks under one clean primary artist name.
 */
export function extractPrimaryArtistName(rawArtist?: string | null): string {
  const trimmed = String(rawArtist || '').replace(/\u0000/g, '').trim();
  if (!trimmed) return 'Artista Desconhecido';
  const norm = normalizeSearchText(trimmed);
  if (GENERIC_ARTIST_TOKENS.has(norm)) return 'Artista Desconhecido';

  let primary = trimmed
    .replace(/\s*[-–—]\s*topic\b/gi, '')
    .replace(/\b(?:vevo|canal\s*oficial|official\s*(?:channel|music|audio)|oficial)\b/gi, '')
    .replace(/\((?:feat|ft|featuring)\.?\s*[^)]*\)/gi, '')
    .replace(/\[(?:feat|ft|featuring)\.?\s*[^\]]*\]/gi, '')
    .replace(/\s+(?:feat|ft|featuring)\.?\s+.+$/gi, '')
    .replace(/\s+(?:prod\.?|by)\s+.+$/gi, '')
    .trim();

  // Collapse comma / semicolon / slash / " x " collab lists to the primary artist
  // while keeping well-known ampersand bands intact when very short (e.g. "A & B" only split on clear separators)
  const collabSplit = primary.split(/\s*(?:,|;|\/|\s+[xX×]\s+|\s+com\s+)\s*/);
  if (collabSplit[0] && collabSplit[0].trim().length >= 2) {
    primary = collabSplit[0].trim();
  }

  // Handle "Artist A & Artist B" when both sides look like separate names (length >= 3)
  if (/\s+&\s+/.test(primary)) {
    const ampParts = primary.split(/\s+&\s+/).map((p) => p.trim()).filter(Boolean);
    if (ampParts.length >= 2 && ampParts[0].length >= 3 && ampParts[1].length >= 3) {
      primary = ampParts[0];
    }
  }

  primary = primary.replace(/^[-–—_.,\s]+|[-–—_.,\s]+$/g, '').trim();
  if (!primary || GENERIC_ARTIST_TOKENS.has(normalizeSearchText(primary))) {
    return 'Artista Desconhecido';
  }
  if (isModifierSegment(primary)) {
    return 'Artista Desconhecido';
  }
  return primary;
}

export function cleanRipFilename(rawName: string): string {
  // Remove extension if present
  let text = String(rawName || '').replace(/\.[a-zA-Z0-9]{1,5}$/, '').trim();
  if (!text) return 'Arquivo sem nome';

  // Replace underscores with spaces first so patterns like (Official_Video) also match
  text = text.replace(/_+/g, ' ');

  for (const rx of RIP_NOISE_PATTERNS) {
    text = text.replace(rx, ' ');
  }

  text = text.replace(/\(\s*\)/g, ' ').replace(/\[\s*\]/g, ' ');
  text = text.replace(/\s{2,}/g, ' ').trim();
  // Strip leading track numbers like "04 " or "01 - " when followed by alphabetic title
  text = text.replace(/^\d{1,3}\s*[-.]?\s+(?=[a-zA-ZÀ-ÿ])/, '');
  text = text.replace(/^[-–—_.\s]+|[-–—_.\s]+$/g, '').trim();

  return text || rawName.replace(/\.[^/.]+$/, '').trim() || rawName;
}

export function inferMetadataFromFilename(
  fileName: string,
  knownArtists: readonly string[] = [],
  organizeByMetadata = true
): InferredFilenameMetadata {
  const rawBase = fileName.replace(/\.[^/.]+$/, '').trim();
  if (!organizeByMetadata) {
    return {
      title: rawBase || fileName,
      artist: 'Artista Desconhecido',
      inferred: false,
    };
  }

  const cleaned = cleanRipFilename(fileName);
  const rawParts = cleaned
    .split(/\s+[-–—]\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Drop trailing/middle noise segments (e.g. "Musica - Slowed - Reverb") so they never become fake artists or albums
  const parts = rawParts.filter((p) => !isModifierSegment(p));

  if (parts.length >= 3) {
    const firstArtist = extractPrimaryArtistName(parts[0]);
    const maybeAlbum = parts[1].trim();
    const restTitle = parts.slice(2).join(' - ').trim();
    const hasReliableArtist = firstArtist !== 'Artista Desconhecido';
    if (!hasReliableArtist) {
      return {
        title: restTitle || maybeAlbum || cleaned || rawBase || fileName,
        artist: 'Artista Desconhecido',
        inferred: true,
      };
    }
    return {
      artist: firstArtist,
      album: maybeAlbum && maybeAlbum.length >= 2 && !/^\d+$/.test(maybeAlbum) ? maybeAlbum : undefined,
      title: restTitle || parts[1],
      inferred: true,
    };
  }

  if (parts.length === 2) {
    const leftNorm = normalizeSearchText(parts[0]);
    const rightNorm = normalizeSearchText(parts[1]);
    const knownSet = new Set(
      knownArtists.map((a) => normalizeSearchText(a)).filter((a) => a && a !== 'artista desconhecido')
    );
    // If right-hand segment matches a known artist and left does not, swap gracefully
    if (knownSet.size > 0 && !knownSet.has(leftNorm) && knownSet.has(rightNorm)) {
      return {
        artist: extractPrimaryArtistName(parts[1]),
        title: parts[0],
        inferred: true,
      };
    }
    // If rawParts originally had modifier segments stripped and only 2 parts remain, prefer safer extraction
    const candidateArtist = extractPrimaryArtistName(parts[0]);
    if (candidateArtist === 'Artista Desconhecido') {
      return {
        artist: 'Artista Desconhecido',
        title: parts[1] || parts[0],
        inferred: true,
      };
    }
    return {
      artist: candidateArtist,
      title: parts[1],
      inferred: true,
    };
  }

  if (parts.length === 1 && rawParts.length > 1) {
    return {
      title: parts[0],
      artist: 'Artista Desconhecido',
      inferred: true,
    };
  }

  // Also attempt matching a known artist prefix separated by dash or space
  if (knownArtists.length > 0) {
    const cleanedNorm = normalizeSearchText(cleaned);
    for (const artist of knownArtists) {
      const aNorm = normalizeSearchText(artist);
      if (!aNorm || aNorm === 'artista desconhecido' || aNorm.length < 2) continue;
      if (
        cleanedNorm.startsWith(`${aNorm} - `) ||
        cleanedNorm.startsWith(`${aNorm}-`) ||
        cleanedNorm.startsWith(`${aNorm} `)
      ) {
        const rest = cleaned.slice(artist.length).replace(/^[\s-]+/, '').trim();
        if (rest && !isModifierSegment(rest)) {
          return {
            artist: artist.trim(),
            title: rest,
            inferred: true,
          };
        }
      }
    }
  }

  return {
    title: cleaned || rawBase || fileName,
    artist: 'Artista Desconhecido',
    inferred: cleaned !== rawBase,
  };
}
