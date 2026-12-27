import { APP_GITHUB_REPO, APP_VERSION } from './appVersion';

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseName?: string;
  releaseUrl?: string;
  publishedAt?: string;
  notes?: string;
  errorMessage?: string;
}

export function normalizeSemver(raw: string): [number, number, number] {
  const cleaned = String(raw || '').trim().replace(/^v/i, '').split(/[-+]/)[0];
  const parts = cleaned.split('.').map((n) => Number.parseInt(n, 10));
  return [
    Number.isFinite(parts[0]) ? parts[0] : 0,
    Number.isFinite(parts[1]) ? parts[1] : 0,
    Number.isFinite(parts[2]) ? parts[2] : 0,
  ];
}

export function compareSemver(a: string, b: string): number {
  const va = normalizeSemver(a);
  const vb = normalizeSemver(b);
  for (let i = 0; i < 3; i += 1) {
    if (va[i] > vb[i]) return 1;
    if (va[i] < vb[i]) return -1;
  }
  return 0;
}

/**
 * Checks GitHub Releases API for a newer version of NEXUS MEDIA.
 * Never downloads or installs automatically — user always decides.
 */
export async function checkForNexusUpdates(
  currentVersion: string = APP_VERSION,
  repo: string = APP_GITHUB_REPO,
  fetchImpl: typeof fetch = fetch
): Promise<UpdateCheckResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        errorMessage: `Servidor retornou HTTP ${res.status}. Tente novamente mais tarde.`,
      };
    }
    const list = (await res.json()) as Array<{
      tag_name?: string;
      name?: string;
      html_url?: string;
      published_at?: string;
      body?: string;
      draft?: boolean;
      prerelease?: boolean;
    }>;

    const stable = (Array.isArray(list) ? list : []).filter(
      (r) => !r.draft && !r.prerelease && /^v?\d+\.\d+\.\d+/i.test(String(r.tag_name || ''))
    );

    if (stable.length === 0) {
      return {
        status: 'up-to-date',
        currentVersion,
        latestVersion: currentVersion,
        releaseName: 'Nenhuma versão pública mais recente encontrada',
      };
    }

    stable.sort((a, b) => compareSemver(String(b.tag_name || ''), String(a.tag_name || '')));
    const newest = stable[0];
    const latestTag = String(newest.tag_name || '').replace(/^v/i, '');
    const cmp = compareSemver(latestTag, currentVersion);

    const fallbackReleaseUrl = `https://github.com/${repo}/releases`;
    let safeReleaseUrl = fallbackReleaseUrl;
    if (typeof newest.html_url === 'string') {
      try {
        const parsed = new URL(newest.html_url);
        if (parsed.protocol === 'https:' && parsed.hostname.toLowerCase() === 'github.com') {
          safeReleaseUrl = parsed.toString();
        }
      } catch {
        safeReleaseUrl = fallbackReleaseUrl;
      }
    }

    return {
      status: cmp > 0 ? 'update-available' : 'up-to-date',
      currentVersion,
      latestVersion: latestTag,
      releaseName: newest.name || `NEXUS MEDIA v${latestTag}`,
      releaseUrl: safeReleaseUrl,
      publishedAt: newest.published_at,
      notes: typeof newest.body === 'string' ? newest.body.slice(0, 600) : undefined,
    };
  } catch (err) {
    return {
      status: 'error',
      currentVersion,
      errorMessage:
        err instanceof Error && err.name === 'AbortError'
          ? 'Tempo esgotado ao verificar atualizações (sem conexão).'
          : 'Sem acesso à internet ou API indisponível no momento.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
