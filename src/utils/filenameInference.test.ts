import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanRipFilename,
  extractPrimaryArtistName,
  inferMetadataFromFilename,
} from './filenameInference';

test('cleanRipFilename removes rip tags, extensions, underscores and URLs', () => {
  assert.equal(cleanRipFilename('Mr.Kitty_-_After_Dark_(Official_Video)_FLP.mp3'), 'Mr.Kitty - After Dark');
  assert.equal(cleanRipFilename('04_Clair_de_Lune(M4A_128K).m4a'), 'Clair de Lune');
  assert.equal(cleanRipFilename('Nocturne_Op9_https://example.com/rip_[320kbps].flac'), 'Nocturne Op9');
});

test('inferMetadataFromFilename extracts artist and title using dash separator', () => {
  const res = inferMetadataFromFilename('Mareux - The Perfect Girl (Official Audio).mp3', []);
  assert.equal(res.artist, 'Mareux');
  assert.equal(res.title, 'The Perfect Girl');
  assert.equal(res.inferred, true);
});

test('inferMetadataFromFilename matches known library artist without dash separator', () => {
  const res = inferMetadataFromFilename('Claude Debussy Clair de Lune.flac', ['Claude Debussy', 'Erik Satie']);
  assert.equal(res.artist, 'Claude Debussy');
  assert.equal(res.title, 'Clair de Lune');
  assert.equal(res.inferred, true);
});

test('inferMetadataFromFilename falls back cleanly to unknown artist', () => {
  const res = inferMetadataFromFilename('Minha_Gravacao_Noturna.wav', []);
  assert.equal(res.artist, 'Artista Desconhecido');
  assert.equal(res.title, 'Minha Gravacao Noturna');
  assert.equal(res.album, undefined);
});

test('inferMetadataFromFilename does not create fake artists/albums from slowed/reverb modifiers', () => {
  const res = inferMetadataFromFilename('Quer Voar - Slowed - Reverb (Legendado).mp3', []);
  assert.equal(res.artist, 'Artista Desconhecido');
  assert.equal(res.title, 'Quer Voar');
  assert.equal(res.album, undefined);

  const yt = inferMetadataFromFilename('Matuê feat. Teto - Vampiro (Clipe Oficial) [4K].mp3', []);
  assert.equal(yt.artist, 'Matuê');
  assert.equal(yt.title, 'Vampiro');
});

test('extractPrimaryArtistName collapses collabs, feat., and YouTube channel suffixes', () => {
  assert.equal(extractPrimaryArtistName('Matuê, Teto & WIU'), 'Matuê');
  assert.equal(extractPrimaryArtistName('Mareux feat. Someone'), 'Mareux');
  assert.equal(extractPrimaryArtistName('Chrono - Topic'), 'Chrono');
  assert.equal(extractPrimaryArtistName('Slowed + Reverb'), 'Artista Desconhecido');
});
