'use client';

import { useEffect, useMemo, useState } from 'react';
import DoodleShower from './DoodleShower';

type Theme = 'dark' | 'light' | 'terminal';

type Me = { configured: boolean; login: string | null };

const EXAMPLES = ['torvalds', 'gaearon', 'sindresorhus'];

export default function Home() {
  const [username, setUsername] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [theme, setTheme] = useState<Theme>('dark');
  const [copied, setCopied] = useState(false);
  const [burst, setBurst] = useState(0);
  const [me, setMe] = useState<Me>({ configured: false, login: null });

  useEffect(() => {
    fetch('/api/me', { credentials: 'same-origin' })
      .then((r) => r.json())
      .then((data: Me) => setMe(data))
      .catch(() => setMe({ configured: false, login: null }));
  }, []);

  const activeUser = submitted.trim().replace(/^@/, '');

  const cardSrc = useMemo(() => {
    if (!activeUser) return '';
    const q = new URLSearchParams({ username: activeUser, theme });
    return `/api/card?${q.toString()}`;
  }, [activeUser, theme]);

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? '';

  const snippet = activeUser
    ? `[![My commit shame](${siteUrl}/api/card?username=${activeUser})](${siteUrl || 'https://shamewall.xyz'})`
    : '';

  const shareText = encodeURIComponent(
    'I ran an algorithm over my commit history and these are my 5 most shameful commits 💀',
  );
  const shareUrl = encodeURIComponent(siteUrl || 'https://shamewall.xyz');

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setSubmitted(username);
    setCopied(false);
    setBurst((b) => b + 1);
  }

  function tryExample(name: string) {
    setUsername(name);
    setSubmitted(name);
    setCopied(false);
    setBurst((b) => b + 1);
  }

  async function copySnippet() {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <DoodleShower burst={burst} />
      <main className="wrap">
      <div className="hero">
        <h1>
          <span className="flame">🔥</span> ShameWall
        </h1>
        <p>
          An embeddable card that runs a deterministic algorithm over your{' '}
          <strong>real</strong> GitHub commit messages and ranks the most
          shameful ones into a Hall of Shame. No AI. Just receipts.
        </p>
      </div>

      <form className="controls" onSubmit={submit}>
        <input
          className="input"
          placeholder="Enter your GitHub username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          aria-label="GitHub username"
        />
        <button className="btn" type="submit">
          Expose me
        </button>
      </form>

      <div className="themes">
        {(['dark', 'light', 'terminal'] as Theme[]).map((t) => (
          <button
            key={t}
            className="chip"
            data-active={theme === t}
            onClick={() => setTheme(t)}
            type="button"
          >
            {t}
          </button>
        ))}
      </div>

      {me.login ? (
        <div className="private-panel">
          <div className="private-head">
            <span>
              🔒 Signed in as <strong>@{me.login}</strong> — this card includes
              your <strong>private</strong> commits
            </span>
            <a className="chip" href="/api/auth/logout">
              Sign out
            </a>
          </div>
          <div className="preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/mine?theme=${theme}&_=${burst}`}
              alt="Your private commit shame"
            />
          </div>
          <p className="private-note">
            Personal &amp; private — not cached, not embeddable. (The public
            embed below only ever sees public commits.)
          </p>
        </div>
      ) : me.configured ? (
        <div className="private-panel">
          <a className="btn" href="/api/auth/login">
            Sign in with GitHub to include private commits
          </a>
        </div>
      ) : null}

      {activeUser ? (
        <>
          <div className="preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cardSrc} alt={`${activeUser}'s commit shame card`} />
          </div>

          <div className="snippet">
            <div className="snippet-head">
              <span>Paste into your profile README</span>
              <button className="btn ghost" type="button" onClick={copySnippet}>
                {copied ? 'Copied ✓' : 'Copy'}
              </button>
            </div>
            <code>{snippet}</code>
          </div>

          <div className="share">
            <a
              className="btn ghost"
              href={`https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrl}`}
              target="_blank"
              rel="noreferrer"
            >
              Share on X
            </a>
            <a
              className="btn ghost"
              href={`https://bsky.app/intent/compose?text=${shareText}%20${shareUrl}`}
              target="_blank"
              rel="noreferrer"
            >
              Share on Bluesky
            </a>
          </div>
        </>
      ) : (
        <p style={{ textAlign: 'center', color: 'var(--muted)', marginTop: 8 }}>
          Enter a username above, or try one of these:
        </p>
      )}

      <div className="section-title">Hall of Shame · exhibits</div>
      <div className="gallery">
        {EXAMPLES.map((name) => (
          <a
            key={name}
            href="#"
            onClick={(e) => {
              e.preventDefault();
              tryExample(name);
              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/card?username=${name}&theme=${theme}`}
              alt={`${name}'s commit shame`}
              loading="lazy"
            />
          </a>
        ))}
      </div>

      <div className="foot">
        Public commit data only — no login, no scopes, no storage.
        <br />
        Cards cache for ~4 hours. Built with Next.js + satori.
      </div>
      </main>
    </>
  );
}
