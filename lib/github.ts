/**
 * GitHub data source: the public Events API.
 *
 *   GET https://api.github.com/users/{username}/events/public
 *
 * Returns up to ~300 events across ~90 days (30/page, max 10 pages). We
 * paginate, filter to PushEvents, and flatten to the commits that were pushed.
 * Public activity only — no OAuth, no scopes, privacy-safe.
 */

import type { RawCommit } from './scorer';

const API = 'https://api.github.com';
const MAX_PAGES = 10;
const PER_PAGE = 30;

export type GithubPull = {
  found: boolean;
  commits: RawCommit[];
};

type PushEventCommit = {
  sha: string;
  message: string;
};

type GithubEvent = {
  type: string;
  created_at: string;
  repo?: { name?: string };
  payload?: { commits?: PushEventCommit[] };
};

export type PullOptions = {
  /** A user OAuth token; when combined with `includePrivate` pulls private events too. */
  token?: string;
  /** Hit the authenticated events endpoint (includes private repos). */
  includePrivate?: boolean;
};

function authHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    // GitHub requires a User-Agent on every request.
    'User-Agent': 'shamewall (+https://github.com)',
  };
  const bearer = token ?? process.env.GITHUB_TOKEN;
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  return headers;
}

/**
 * Pull push commits for a user. By default reads only *public* activity. Pass
 * `{ token, includePrivate: true }` (an authenticated user's own token) to
 * include private-repo pushes via the authenticated events endpoint.
 *
 * Never throws for the "expected" cases (404 / rate limit) — returns `found`
 * so callers render an image either way.
 */
export async function pullCommits(
  username: string,
  opts: PullOptions = {},
): Promise<GithubPull> {
  const clean = username.trim().replace(/^@/, '');
  const commits: RawCommit[] = [];
  let found = true;

  // Authenticated `/events` includes private events when you are that user;
  // `/events/public` is anonymous, public-only.
  const segment = opts.includePrivate && opts.token ? 'events' : 'events/public';

  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `${API}/users/${encodeURIComponent(
      clean,
    )}/${segment}?per_page=${PER_PAGE}&page=${page}`;

    const res = await fetch(url, {
      headers: authHeaders(opts.token),
      // We do our own LRU caching upstream; don't let fetch cache stale data.
      cache: 'no-store',
    });

    if (res.status === 404) {
      found = false;
      break;
    }

    // Rate limited or otherwise unhappy: stop paginating and return what we
    // have (possibly nothing). The card renders a graceful empty/partial state.
    if (res.status === 403 || res.status === 429) {
      break;
    }

    if (!res.ok) {
      // Unexpected on the first page => surface it; later pages => keep what we
      // already collected rather than failing the whole card.
      if (page === 1) {
        throw new Error(`GitHub API error ${res.status}`);
      }
      break;
    }

    const events = (await res.json()) as GithubEvent[];
    if (!Array.isArray(events) || events.length === 0) break;

    for (const ev of events) {
      if (ev.type !== 'PushEvent') continue;
      const repo = ev.repo?.name ?? 'unknown/repo';
      const createdAt = new Date(ev.created_at);
      for (const commit of ev.payload?.commits ?? []) {
        if (!commit?.message) continue;
        commits.push({
          message: commit.message,
          sha: commit.sha,
          repo,
          createdAt,
        });
      }
    }

    // Fewer than a full page means we've reached the end.
    if (events.length < PER_PAGE) break;
  }

  return { found, commits };
}
