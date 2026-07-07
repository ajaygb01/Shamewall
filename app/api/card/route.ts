/**
 * GET /api/card — the whole product surface.
 *
 *   username  string   required
 *   theme     enum     dark (default) | light | terminal
 *   limit     int      default 5, max 10
 *   nsfw      0|1      default 0
 *   format    enum     svg (default) | png
 *   title     string   optional header override
 *
 * Always responds 200 with an image (even on not-found / errors) so the
 * embedding README always shows *something*.
 */

import { NextRequest } from 'next/server';
import { cacheKey, CachedCard, getOrCompute } from '@/lib/cache';
import { buildReport, ShameReport } from '@/lib/scorer';
import { pullCommits } from '@/lib/github';
import { renderPng, renderSvg } from '@/lib/render';
import type { Theme } from '@/lib/card';

// Needs the Node runtime: reads font/emoji files from disk and (optionally)
// the native resvg binary.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VALID_THEMES: Theme[] = ['dark', 'light', 'terminal'];

const CACHE_CONTROL =
  'public, max-age=14400, s-maxage=14400, stale-while-revalidate=86400';

function clampLimit(raw: string | null): number {
  const n = Number.parseInt(raw ?? '', 10);
  if (Number.isNaN(n)) return 5;
  return Math.max(1, Math.min(10, n));
}

function svgResponse(body: string | Buffer, contentType: string): Response {
  return new Response(body as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': CACHE_CONTROL,
    },
  });
}

export async function GET(req: NextRequest): Promise<Response> {
  const params = req.nextUrl.searchParams;
  const username = (params.get('username') ?? '').trim().replace(/^@/, '');

  const themeParam = (params.get('theme') ?? 'dark') as Theme;
  const theme: Theme = VALID_THEMES.includes(themeParam) ? themeParam : 'dark';
  const limit = clampLimit(params.get('limit'));
  const nsfw = params.get('nsfw') === '1';
  const format = params.get('format') === 'png' ? 'png' : 'svg';
  const title = params.get('title') ?? undefined;

  // No username: render an instructional empty card rather than an error.
  const effectiveUser = username || 'someone';

  const key = cacheKey({
    username: effectiveUser,
    theme,
    limit,
    nsfw,
    format,
    title,
  });

  try {
    const card = await getOrCompute(key, async () => {
      const report = await buildReportFor(username, limit);
      const svg = await renderSvg(report, { theme, nsfw, title });

      if (format === 'png') {
        try {
          const png = await renderPng(svg);
          return { body: png, contentType: 'image/png' };
        } catch {
          // resvg not installed / failed — fall back to SVG.
        }
      }
      return {
        body: svg,
        contentType: 'image/svg+xml; charset=utf-8',
      } satisfies CachedCard;
    });

    return svgResponse(card.body, card.contentType);
  } catch (err) {
    // Last-resort: still return an image so the README isn't broken.
    const report = emptyReport(effectiveUser);
    const svg = await renderSvg(report, { theme, nsfw, title });
    console.error('shamewall card error:', err);
    return svgResponse(svg, 'image/svg+xml; charset=utf-8');
  }
}

async function buildReportFor(
  username: string,
  limit: number,
): Promise<ShameReport> {
  if (!username) return emptyReport('someone');
  const { found, commits } = await pullCommits(username);
  return buildReport(username, commits, limit, found);
}

function emptyReport(username: string): ShameReport {
  return buildReport(username, [], 5, false);
}
