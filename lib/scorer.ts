/**
 * The shame scorer: turns raw pulled commits into a scored, ranked Hall of
 * Shame plus the aggregate header stats (grade, persona, counts).
 */

import {
  CLEAN_PERSONA,
  CommitMeta,
  PERSONA_BY_TAG,
  PROFANITY,
  RULES,
  Rule,
} from './shame-rules';

/** A single commit as pulled from GitHub, before scoring. */
export type RawCommit = {
  message: string;
  sha: string;
  repo: string;
  createdAt: Date;
};

export type Verdict = {
  tag: string;
  emoji: string;
  points: number;
};

export type Scored = {
  message: string;
  score: number;
  verdicts: Verdict[];
  /** Highest-scoring verdict — what the card row labels the commit with. */
  topVerdict: Verdict | null;
  repo: string;
  sha: string;
  createdAt: Date;
};

export type ShameReport = {
  username: string;
  top: Scored[];
  analyzed: number;
  shamefulCount: number;
  shamefulPct: number;
  grade: string;
  persona: string;
  found: boolean;
};

function rulePoints(rule: Rule, message: string, meta: CommitMeta): number {
  return typeof rule.points === 'function'
    ? rule.points(message, meta)
    : rule.points;
}

export function scoreCommit(commit: RawCommit, meta: CommitMeta): Scored {
  let score = 0;
  const verdicts: Verdict[] = [];

  for (const rule of RULES) {
    if (rule.test(commit.message, meta)) {
      const points = rulePoints(rule, commit.message, meta);
      if (points <= 0) continue;
      score += points;
      verdicts.push({ tag: rule.tag, emoji: rule.emoji, points });
    }
  }

  verdicts.sort((a, b) => b.points - a.points);

  return {
    message: commit.message,
    score,
    verdicts,
    topVerdict: verdicts[0] ?? null,
    repo: commit.repo,
    sha: commit.sha,
    createdAt: commit.createdAt,
  };
}

// ---------------------------------------------------------------------------
// Grade: high shame => bad grade. Bands over "% of commits that scored > 0".
// ---------------------------------------------------------------------------

const GRADE_BANDS: Array<[number, string]> = [
  [0, 'A+'],
  [10, 'A'],
  [20, 'A-'],
  [30, 'B+'],
  [40, 'B'],
  [50, 'C'],
  [60, 'D'],
  [75, 'D-'],
  [100, 'F'],
];

export function gradeFor(shamefulPct: number): string {
  for (const [threshold, grade] of GRADE_BANDS) {
    if (shamefulPct <= threshold) return grade;
  }
  return 'F';
}

// ---------------------------------------------------------------------------
// Aggregate: dedupe by sha, compute duplicate counts, score, rank, summarize.
// ---------------------------------------------------------------------------

function normalizeForDupes(message: string): string {
  return message.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildReport(
  username: string,
  commits: RawCommit[],
  limit: number,
  found: boolean,
): ShameReport {
  // Dedupe by sha (the same commit can appear across paginated event pages).
  const bySha = new Map<string, RawCommit>();
  for (const c of commits) {
    if (!bySha.has(c.sha)) bySha.set(c.sha, c);
  }
  const unique = [...bySha.values()];

  // Count exact-message repeats for "the trilogy" rule.
  const dupeCounts = new Map<string, number>();
  for (const c of unique) {
    const key = normalizeForDupes(c.message);
    dupeCounts.set(key, (dupeCounts.get(key) ?? 0) + 1);
  }

  const scored = unique.map((c) =>
    scoreCommit(c, {
      repo: c.repo,
      sha: c.sha,
      createdAt: c.createdAt,
      duplicateCount: dupeCounts.get(normalizeForDupes(c.message)) ?? 1,
    }),
  );

  const analyzed = scored.length;
  const shameful = scored.filter((s) => s.score > 0);
  const shamefulCount = shameful.length;
  const shamefulPct =
    analyzed === 0 ? 0 : Math.round((shamefulCount / analyzed) * 100);

  // Persona: the most-fired verdict tag across all shameful commits.
  const tagCounts = new Map<string, number>();
  for (const s of shameful) {
    for (const v of s.verdicts) {
      tagCounts.set(v.tag, (tagCounts.get(v.tag) ?? 0) + 1);
    }
  }
  let topTag: string | null = null;
  let topTagCount = -1;
  for (const [tag, count] of tagCounts) {
    if (count > topTagCount) {
      topTag = tag;
      topTagCount = count;
    }
  }

  const persona =
    shamefulCount === 0
      ? CLEAN_PERSONA
      : (topTag && PERSONA_BY_TAG[topTag]) || 'A commit history best left unread';

  // Rank: score desc, then longer message as a gentle tiebreak (more to mock).
  const top = [...scored]
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || b.message.length - a.message.length)
    .slice(0, limit);

  return {
    username,
    top,
    analyzed,
    shamefulCount,
    shamefulPct,
    grade: gradeFor(shamefulPct),
    persona,
    found,
  };
}

// ---------------------------------------------------------------------------
// Display helpers used by the renderer.
// ---------------------------------------------------------------------------

/** First line of a commit message, collapsed whitespace. */
export function subjectLine(message: string): string {
  const first = message.split('\n')[0] ?? '';
  return first.trim().replace(/\s+/g, ' ');
}

/** Truncate to `max` graphemes-ish with an ellipsis. */
export function truncate(text: string, max = 40): string {
  const chars = [...text];
  if (chars.length <= max) return text;
  return chars.slice(0, max - 1).join('') + '…';
}

const PROFANITY_RE = new RegExp(`\\b(${PROFANITY.join('|')})\\b`, 'gi');

/** Bleep profanity unless nsfw. Keeps first letter: `fuck` -> `f***`. */
export function bleep(text: string, nsfw: boolean): string {
  if (nsfw) return text;
  return text.replace(PROFANITY_RE, (word) =>
    word.length <= 1 ? word : word[0] + '*'.repeat(word.length - 1),
  );
}
