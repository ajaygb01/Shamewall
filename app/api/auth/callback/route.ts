import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE,
  STATE_COOKIE,
  encodeSession,
  exchangeCode,
  fetchLogin,
  newSession,
  oauthConfigured,
  sessionMaxAge,
} from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function backHome(req: NextRequest, error?: string): NextResponse {
  const url = new URL('/', req.nextUrl.origin);
  if (error) url.searchParams.set('auth_error', error);
  return NextResponse.redirect(url);
}

export async function GET(req: NextRequest): Promise<Response> {
  if (!oauthConfigured()) return backHome(req, 'not_configured');

  const params = req.nextUrl.searchParams;
  const code = params.get('code');
  const state = params.get('state');
  const savedState = req.cookies.get(STATE_COOKIE)?.value;

  // CSRF: the state we set at /login must round-trip back unchanged.
  if (!code || !state || !savedState || state !== savedState) {
    return backHome(req, 'state_mismatch');
  }

  const token = await exchangeCode(code);
  if (!token) return backHome(req, 'exchange_failed');

  const login = await fetchLogin(token);
  if (!login) return backHome(req, 'user_failed');

  const res = backHome(req);
  res.cookies.set(SESSION_COOKIE, encodeSession(newSession(token, login)), {
    httpOnly: true,
    secure: req.nextUrl.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: sessionMaxAge(),
  });
  // State cookie has done its job.
  res.cookies.set(STATE_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
