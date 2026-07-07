/**
 * GET /api/mine — the PRIVATE card for the signed-in user.
 *
 * Includes private-repo commits, so it is deliberately:
 *   - session-gated (requires the sw_session cookie)
 *   - never stored in the shared LRU cache
 *   - `Cache-Control: private, no-store` + `X-Robots-Tag: noindex`
 *   - NOT embeddable (GitHub's Camo proxy is anonymous — a public image URL
 *     must never carry private data)
 */

import { NextRequest } from 'next/server';
import { SESSION_COOKIE, decodeSession } from '@/lib/auth';
import { pullCommits } from '@/lib/github';
import { buildReport } from '@/lib/scorer';
import { renderSvg } from '@/lib/render';
import type { Theme } from '@/lib/card';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VALID_THEMES: Theme[] = ['dark', 'light', 'terminal'];
const PRIVATE_HEADERS = {
  'Content-Type': 'image/svg+xml; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex',
};

function clampLimit(raw: string | null): number {
  const n = Number.parseInt(raw ?? '', 10);
  if (Number.isNaN(n)) return 5;
  return Math.max(1, Math.min(10, n));
}

export async function GET(req: NextRequest): Promise<Response> {
  const params = req.nextUrl.searchParams;
  const themeParam = (params.get('theme') ?? 'dark') as Theme;
  const theme: Theme = VALID_THEMES.includes(themeParam) ? themeParam : 'dark';
  const limit = clampLimit(params.get('limit'));
  const nsfw = params.get('nsfw') === '1';

  const session = decodeSession(req.cookies.get(SESSION_COOKIE)?.value);

  // Not signed in: render an instructional card (still 200 so the <img> shows
  // something), never cached.
  if (!session) {
    const report = buildReport('you', [], limit, false);
    const svg = await renderSvg(report, {
      theme,
      nsfw,
      private: true,
      title: 'SIGN IN TO SEE YOUR PRIVATE SHAME',
    });
    return new Response(svg, { status: 200, headers: PRIVATE_HEADERS });
  }

  try {
    const { found, commits } = await pullCommits(session.login, {
      token: session.token,
      includePrivate: true,
    });
    const report = buildReport(session.login, commits, limit, found);
    const svg = await renderSvg(report, { theme, nsfw, private: true });
    return new Response(svg, { status: 200, headers: PRIVATE_HEADERS });
  } catch (err) {
    console.error('shamewall private card error:', err);
    const report = buildReport(session.login, [], limit, false);
    const svg = await renderSvg(report, { theme, nsfw, private: true });
    return new Response(svg, { status: 200, headers: PRIVATE_HEADERS });
  }
}
