import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { STATE_COOKIE, authorizeUrl, oauthConfigured } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest): Promise<Response> {
  if (!oauthConfigured()) {
    return NextResponse.json(
      { error: 'GitHub sign-in is not configured on this deployment.' },
      { status: 501 },
    );
  }

  const state = randomBytes(16).toString('hex');
  const res = NextResponse.redirect(authorizeUrl(state));
  // Short-lived, httpOnly CSRF state cookie verified in the callback.
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: req.nextUrl.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });
  return res;
}
