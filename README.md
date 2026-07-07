# 🔥 ShameWall

An embeddable SVG card for GitHub profile READMEs that pulls a user's **real**
commit messages and ranks the most shameful ones into a **Hall of Shame** —
deterministically scored, no AI, universally relatable.

Nobody else pulls your *actual* worst commits into an embeddable leaderboard.
That's the whole idea.

```md
[![My commit shame](https://shamewall.xyz/api/card?username=USERNAME)](https://shamewall.xyz)
```

The link wraps the image, so **every embed is a backlink** — that's the
distribution engine.

## How it works

1. **Pull** — GitHub's public [Events API](https://docs.github.com/en/rest/activity/events)
   gives up to ~300 events / ~90 days of a user's public `PushEvent`s. We
   paginate and flatten to the commits that were pushed. Public data only — no
   OAuth, no scopes, no login.
2. **Score** — every commit runs through a deterministic rule set
   (`lib/shame-rules.ts`). Points accumulate; each firing rule contributes a
   verdict tag ("Peak laziness", "Visible desperation", …). Sort descending,
   take the top N.
3. **Render** — [satori](https://github.com/vercel/satori) turns a flexbox
   layout into a crisp SVG, with a bundled monospace font and bundled twemoji
   glyphs (satori uses neither system fonts nor system emoji).
4. **Cache** — the finished card is cached in-memory for ~4h and served with
   long `Cache-Control` headers, so thousands of README embeds (all proxied
   through GitHub's Camo cache) resolve to a handful of real GitHub calls.

## API

```
GET /api/card
  username   string   required
  theme      enum     dark (default) | light | terminal
  limit      int      default 5, max 10
  nsfw       0|1      default 0  — profanity bleeped unless 1
  format     enum     svg (default) | png
  title      string   optional header override

→ 200 image/svg+xml   (always 200, even on not-found — renders a card either way)
```

## The scorer

The blocklists and rules live in a single config (`lib/shame-rules.ts`) so
they're expandable forever — that's the content moat. A sample of the rules:

| Rule | Points | Verdict |
|---|---|---|
| `message.length ≤ 3` (`fix`, `wip`, `.`) | +50 | Bare minimum |
| Exact match to lazy-classic blocklist | +40 | Peak laziness |
| Contains profanity | +45 | Unhinged (bleeped unless `nsfw=1`) |
| Panic words (`please`, `why`, `god`, `help`…) | +35 | Visible desperation |
| ALL CAPS | +30 | Screaming into the void |
| Emoji-only | +30 | Words are hard |
| Same message ≥2× in history | +25/repeat | The saga continues |
| > 200 chars | +20 | Wrote an essay |
| Ends in `...` / `!!!` / `??` | +15 | Dramatic |
| Committed 00:00–04:00 or Fri after 17:00 | +15 | Chaos hours |
| all-lowercase, no punctuation, > 3 words | +10 | Couldn't be bothered |

Aggregate header stats (grade, persona, % shameful) are computed over **all**
pulled commits, not just the top N.

## Private commits (optional)

The public embeddable card is anonymous and **public-only** — GitHub proxies
every README image through its anonymous Camo cache, so a public image URL must
never carry private data. To let a user include their **private** commits, the
app supports **GitHub OAuth sign-in**:

- `GET /api/auth/login` → GitHub authorize (scope `repo read:user`, read-only intent)
- `GET /api/auth/callback` → exchanges the code, stores an AES-256-GCM–encrypted
  session cookie (httpOnly, 7-day)
- `GET /api/mine` → renders the signed-in user's card **including private
  pushes**, served `Cache-Control: private, no-store` + `X-Robots-Tag: noindex`,
  never written to the shared cache, marked with a 🔒 and **not embeddable**

The feature is fully inert unless `GITHUB_OAUTH_CLIENT_ID`,
`GITHUB_OAUTH_CLIENT_SECRET`, and `SESSION_SECRET` are set (see
`.env.example`) — the public card works without any of it.

## Local development

```bash
npm install
cp .env.example .env    # add a GitHub PAT (public data only, no scopes)
npm run dev             # http://localhost:3000
```

`GITHUB_TOKEN` is a fine-grained PAT with **no scopes** — it only raises the
API rate limit from 60/hr to 5000/hr, which you need because README images get
hammered through GitHub's Camo proxy. Without it the card still works, just
rate-limited.

## Deploy

`output: 'standalone'` + the included `Dockerfile` build a self-contained
image. `assets/` (fonts + emoji) is copied into the runtime image because
satori reads those files from disk at render time.

## Stack

Next.js (App Router) · satori (JSX→SVG) · `@resvg/resvg-js` (optional PNG) ·
`lru-cache` · JetBrains Mono + twemoji (bundled, [OFL](assets/JetBrainsMono-OFL.txt) / CC-BY 4.0).

## Roadmap (v2)

Light / CRT-terminal themes · Search Commits API for all-time-worst (beyond 90
days) · `/api/badges` behavioral shame trophies · team/org leaderboards ·
optional AI roast garnish.
