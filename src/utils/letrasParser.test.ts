import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLetrasUrls,
  isValidLetrasUrl,
  parseLetrasHtml,
  toLetrasSlug,
} from './letrasParser';

test('toLetrasSlug normalizes Portuguese accents, feat tags, and video noise', () => {
  assert.equal(toLetrasSlug('Legião Urbana'), 'legiao-urbana');
  assert.equal(toLetrasSlug('Tempo Perdido (Official Video) [HD]'), 'tempo-perdido');
  assert.equal(toLetrasSlug('Evidências feat. Alguém'), 'evidencias');
});

test('buildLetrasUrls builds direct song and search URLs on letras.mus.br', () => {
  const urls = buildLetrasUrls('Legião Urbana', 'Tempo Perdido');
  assert.equal(urls.directUrl, 'https://www.letras.mus.br/legiao-urbana/tempo-perdido/');
  assert.ok(urls.searchUrl.startsWith('https://www.letras.mus.br/?q='));

  const unknownArtist = buildLetrasUrls('Artista Desconhecido', 'Tempo Perdido');
  assert.equal(unknownArtist.directUrl, unknownArtist.searchUrl);
});

test('isValidLetrasUrl strictly allowlists https://www.letras.mus.br/', () => {
  assert.equal(isValidLetrasUrl('https://www.letras.mus.br/legiao-urbana/tempo-perdido/'), true);
  assert.equal(isValidLetrasUrl('https://letras.mus.br/legiao-urbana/22526/'), true);
  assert.equal(isValidLetrasUrl('http://www.letras.mus.br/legiao-urbana/tempo-perdido/'), false);
  assert.equal(isValidLetrasUrl('https://127.0.0.1/admin'), false);
  assert.equal(isValidLetrasUrl('https://evil.com/?https://www.letras.mus.br/'), false);
  assert.equal(isValidLetrasUrl('https://user:pass@www.letras.mus.br/foo/bar/'), false);
  assert.equal(isValidLetrasUrl('javascript:alert(1)'), false);
});

test('parseLetrasHtml extracts clean plain lyrics from lyric-original and cnt-letra', () => {
  const modernHtml = `
    <html>
      <body>
        <h1>Tempo Perdido</h1>
        <h2 class="textStyle-secondary">Legião Urbana</h2>
        <div class="lyric-original">
          <p>Todos os dias quando acordo<br>N&atilde;o tenho mais o tempo que passou</p>
          <p>Mas tenho muito tempo<br/>Temos todo o tempo do mundo</p>
          <script>alert("xss")</script>
        </div>
      </body>
    </html>
  `;
  const parsedModern = parseLetrasHtml(modernHtml);
  assert.ok(parsedModern);
  assert.equal(parsedModern?.title, 'Tempo Perdido');
  assert.equal(parsedModern?.artist, 'Legião Urbana');
  assert.ok(parsedModern?.lyrics.includes('Todos os dias quando acordo'));
  assert.ok(parsedModern?.lyrics.includes('Temos todo o tempo do mundo'));
  assert.ok(!parsedModern?.lyrics.includes('script'));
  assert.ok(!parsedModern?.lyrics.includes('alert'));

  const classicHtml = `
    <div class="cnt-letra p402_premium">
      <p>Primeira linha da m&uacute;sica<br>Segunda linha aqui</p>
      <p>Terceira linha aqui<br>Quarta linha final</p>
    </div>
  `;
  const parsedClassic = parseLetrasHtml(classicHtml);
  assert.ok(parsedClassic);
  assert.ok(parsedClassic?.lyrics.includes('Primeira linha'));
  assert.ok(parsedClassic?.lyrics.includes('Quarta linha final'));
});
