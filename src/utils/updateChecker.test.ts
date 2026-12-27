import test from 'node:test';
import assert from 'node:assert/strict';
import { checkForNexusUpdates, compareSemver, normalizeSemver } from './updateChecker.ts';

test('normalizeSemver and compareSemver handle tags and prerelease suffixes', () => {
  assert.deepEqual(normalizeSemver('v2.1.3'), [2, 1, 3]);
  assert.deepEqual(normalizeSemver('2.0.0-beta.1'), [2, 0, 0]);
  assert.equal(compareSemver('2.1.0', '2.0.0'), 1);
  assert.equal(compareSemver('1.9.9', '2.0.0'), -1);
  assert.equal(compareSemver('v2.0.0', '2.0.0'), 0);
});

test('checkForNexusUpdates detects newer stable release without auto-installing', async () => {
  const mockFetch = (async () => ({
    ok: true,
    json: async () => [
      { tag_name: 'android-latest', prerelease: true, draft: false },
      {
        tag_name: 'v2.2.0',
        name: 'NEXUS 2.2',
        html_url: 'https://github.com/sukuna-101/realess/releases/tag/v2.2.0',
        prerelease: false,
        draft: false,
      },
    ],
  })) as unknown as typeof fetch;

  const res = await checkForNexusUpdates('2.0.0', 'sukuna-101/realess', mockFetch);
  assert.equal(res.status, 'update-available');
  assert.equal(res.latestVersion, '2.2.0');
  assert.equal(res.releaseUrl, 'https://github.com/sukuna-101/realess/releases/tag/v2.2.0');
});

test('checkForNexusUpdates rejects untrusted or non-https release URLs', async () => {
  for (const badUrl of ['https://example.com/evil', 'http://github.com/a/b', 'javascript:alert(1)']) {
    const mockFetch = (async () => ({
      ok: true,
      json: async () => [
        { tag_name: 'v2.3.0', name: 'NEXUS 2.3', html_url: badUrl, prerelease: false, draft: false },
      ],
    })) as unknown as typeof fetch;
    const res = await checkForNexusUpdates('2.0.0', 'sukuna-101/realess', mockFetch);
    assert.equal(res.releaseUrl, 'https://github.com/sukuna-101/realess/releases');
  }
});

test('checkForNexusUpdates handles offline errors gracefully', async () => {
  const mockFetch = (async () => {
    throw new Error('offline');
  }) as unknown as typeof fetch;

  const res = await checkForNexusUpdates('2.0.0', 'sukuna-101/realess', mockFetch);
  assert.equal(res.status, 'error');
  assert.ok(res.errorMessage);
});
