import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clear(req: NextRequest): NextResponse {
  const res = NextResponse.redirect(new URL('/', req.nextUrl.origin));
  res.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}

export const GET = clear;
export const POST = clear;
