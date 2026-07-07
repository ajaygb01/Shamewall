/**
 * GitHub OAuth + session handling for the *private* card.
 *
 * The public embeddable card (`/api/card`) is anonymous and public-only. To
 * include a user's PRIVATE commits we need them to sign in with GitHub and
 * grant read access — the resulting card is personal, never cached, and never
 * embeddable (GitHub's Camo proxy is anonymous, so private data must never
 * flow through a public image URL).
 *
 * The whole feature is inert unless GITHUB_OAUTH_CLIENT_ID / _SECRET and
 * SESSION_SECRET are configured.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'sw_session';
export const STATE_COOKIE = 'sw_oauth_state';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type Session = {
  token: string;
  login: string;
  exp: number; // unix seconds
};

export function oauthConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_OAUTH_CLIENT_ID &&
      process.env.GITHUB_OAUTH_CLIENT_SECRET &&
      process.env.SESSION_SECRET,
  );
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(
    /\/$/,
    '',
  );
}

export function redirectUri(): string {
  return `${siteUrl()}/api/auth/callback`;
}

export function authorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_OAUTH_CLIENT_ID!,
    redirect_uri: redirectUri(),
    // `repo` is required to read commit activity in private repositories;
    // `read:user` to resolve the login. Read-only intent.
    scope: 'repo read:user',
    state,
    allow_signup: 'false',
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

/** Exchange an OAuth `code` for an access token. */
export async function exchangeCode(code: string): Promise<string | null> {
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'shamewall',
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_OAUTH_CLIENT_ID,
      client_secret: process.env.GITHUB_OAUTH_CLIENT_SECRET,
      code,
      redirect_uri: redirectUri(),
    }),
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string };
  return data.access_token ?? null;
}

/** Resolve the authenticated user's login from a token. */
export async function fetchLogin(token: string): Promise<string | null> {
  const res = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'shamewall',
    },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { login?: string };
  return data.login ?? null;
}

// --- Session cookie: AES-256-GCM, key derived from SESSION_SECRET ----------

function key(): Buffer {
  return createHash('sha256')
    .update(process.env.SESSION_SECRET ?? '')
    .digest();
}

export function encodeSession(session: Session): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const plaintext = Buffer.from(JSON.stringify(session), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

export function decodeSession(value: string | undefined): Session | null {
  if (!value) return null;
  try {
    const raw = Buffer.from(value, 'base64url');
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', key(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    const session = JSON.parse(decrypted.toString('utf8')) as Session;
    if (!session.token || !session.login) return null;
    if (session.exp && session.exp * 1000 < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

export function sessionMaxAge(): number {
  return SESSION_TTL_SECONDS;
}

export function newSession(token: string, login: string): Session {
  return {
    token,
    login,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
}
