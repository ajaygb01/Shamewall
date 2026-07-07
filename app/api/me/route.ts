import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, decodeSession, oauthConfigured } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Lightweight session-status endpoint the landing page polls to toggle UI. */
export async function GET(req: NextRequest): Promise<Response> {
  const session = decodeSession(req.cookies.get(SESSION_COOKIE)?.value);
  return NextResponse.json(
    {
      configured: oauthConfigured(),
      login: session?.login ?? null,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
