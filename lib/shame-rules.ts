/**
 * The Shame Scorer configuration — this is the whole product.
 *
 * Deterministic, no AI. Each commit message runs through every rule; points
 * accumulate; the card sorts descending and takes the top N. Each firing rule
 * also contributes a verdict tag (+ emoji) so the card can label *why* a commit
 * is shameful.
 *
 * All the blocklists and rules live here on purpose — this is the content moat.
 * Expand it forever.
 */

export type CommitMeta = {
  repo: string;
  sha: string;
  createdAt: Date;
  /** How many times this exact (normalized) message appears in the pulled history. */
  duplicateCount: number;
};

export type Rule = {
  id: string;
  tag: string;
  emoji: string;
  test: (message: string, meta: CommitMeta) => boolean;
  /** Fixed points, or a function for rules that scale (e.g. "the trilogy"). */
  points: number | ((message: string, meta: CommitMeta) => number);
};

// ---------------------------------------------------------------------------
// Blocklists — expand these freely.
// ---------------------------------------------------------------------------

/** Exact-match (case-insensitive) lazy classics. */
export const LAZY_CLASSICS = new Set([
  'fix',
  'fixes',
  'fixed',
  'fixup',
  'fix2',
  'fix it',
  'fix again',
  'real fix',
  'actual fix',
  'update',
  'updates',
  'updated',
  'changes',
  'change',
  'stuff',
  'more stuff',
  'things',
  'test',
  'tests',
  'testing',
  'test again',
  'wip',
  'misc',
  'final',
  'final final',
  'done',
  'oops',
  'revert',
  'asdf',
  'asdfasdf',
  'foo',
  'bar',
  'baz',
  'temp',
  'tmp',
  'cleanup',
  'minor',
  'quick fix',
  'small fix',
  'commit',
  'ok',
  'k',
  'meh',
  'nvm',
  'blah',
  'yolo',
  'send it',
  'ship it',
  'ship',
  'push',
  'save',
  'saving',
  'edit',
  'tweak',
  'tweaks',
  'nit',
  'nits',
  'typo',
  'typos',
  'welp',
  'sigh',
  'rip',
  'hack',
  'hacky',
  'band-aid',
  'bandaid',
  'patch',
  'init',
  'first',
  'go',
  'run it',
  'redo',
  'undo',
  'again',
  'try again',
  'round 2',
  'v2',
  'lol',
  'idk',
  'whatever',
  '.',
  '..',
  '...',
]);

/** Substrings that betray panic / desperation / prayer. */
export const PANIC_WORDS = [
  'please',
  'just work',
  'work now',
  'work please',
  'why',
  'pray',
  'god',
  'help',
  'halp',
  'ugh',
  'argh',
  'grr',
  'finally',
  'plz',
  'pls',
  'dammit',
  'seriously',
  'srsly',
  'hopefully',
  'somehow',
  'miracle',
  'magic',
  'i give up',
  'gave up',
  'giving up',
  'no idea',
  'no clue',
  'clueless',
  'confused',
  "i'm stuck",
  'stuck',
  'sos',
  'mayday',
  'oh no',
  'uh oh',
  'yikes',
  'sheesh',
  'bruh',
  'welp',
  'come on',
  'cmon',
  "c'mon",
  'for the love of',
  'make it stop',
  'i regret',
  'i hate this',
  'end me',
  'send help',
  'why god',
];

/**
 * A small profanity list. Bleeped on the card by default; raw only with `nsfw=1`.
 * Kept intentionally modest — matched as whole words / substrings, lowercased.
 */
export const PROFANITY = [
  'fuck',
  'fucking',
  'fucked',
  'shit',
  'shitty',
  'crap',
  'crappy',
  'ass',
  'damn',
  'goddamn',
  'bastard',
  'bitch',
  'wtf',
  'ffs',
  'bullshit',
  'bollocks',
  'bugger',
  'piss',
  'hell',
  'arse',
  'prick',
  'wank',
];

/**
 * Substrings where the committer is very obviously blaming someone (or
 * something) else for their own mess.
 */
export const BLAME_WORDS = [
  'not my fault',
  'works on my machine',
  'works locally',
  'worked yesterday',
  'blame',
  'the intern',
  'copilot',
  'chatgpt',
  'ai wrote',
  'ai did',
  'stack overflow',
  'stackoverflow',
  'copy paste',
  'copy-paste',
  'copypasta',
  'copied from',
  'who wrote this',
  'past me',
  'future me',
  'not me',
  'someone else',
  'the ci',
  'ci is broken',
  'flaky test',
  'flaky',
];

// ---------------------------------------------------------------------------
// Small text helpers.
// ---------------------------------------------------------------------------

const EMOJI_ONLY_RE =
  /^[\s‍️\u{1f000}-\u{1ffff}\u{2600}-\u{27bf}\u{2190}-\u{21ff}\u{2b00}-\u{2bff}\u{fe00}-\u{fe0f}\u{1f1e6}-\u{1f1ff}]+$/u;
const HAS_EMOJI_RE =
  /[\u{1f000}-\u{1ffff}\u{2600}-\u{27bf}\u{2b00}-\u{2bff}]/u;
const HAS_LETTER_RE = /\p{L}/u;
const PUNCTUATION_RE = /[.,!?;:()[\]{}<>"'`~@#$%^&*_+=|\\/-]/;

function normalize(message: string): string {
  return message.trim();
}

function hasProfanity(lower: string): boolean {
  return PROFANITY.some((word) => {
    // whole-word-ish match to avoid "class" -> "ass"
    const re = new RegExp(`(^|[^a-z])${word}([^a-z]|$)`, 'i');
    return re.test(lower);
  });
}

// ---------------------------------------------------------------------------
// The rules. Order does not matter for scoring, but keeping high-signal rules
// near the top helps when reading firing output during tuning.
// ---------------------------------------------------------------------------

export const RULES: Rule[] = [
  {
    id: 'bare-minimum',
    tag: 'Bare minimum',
    emoji: '🤏',
    points: 50,
    test: (m) => normalize(m).length > 0 && normalize(m).length <= 3,
  },
  {
    id: 'lazy-classic',
    tag: 'Peak laziness',
    emoji: '💀',
    points: 40,
    test: (m) => LAZY_CLASSICS.has(normalize(m).toLowerCase()),
  },
  {
    id: 'profanity',
    tag: 'Unhinged',
    emoji: '🤬',
    points: 45,
    test: (m) => hasProfanity(normalize(m).toLowerCase()),
  },
  {
    id: 'visible-panic',
    tag: 'Visible desperation',
    emoji: '🙏',
    points: 35,
    test: (m) => {
      const lower = normalize(m).toLowerCase();
      return PANIC_WORDS.some((w) => lower.includes(w));
    },
  },
  {
    id: 'blame-game',
    tag: 'Not my fault',
    emoji: '🤷',
    points: 35,
    test: (m) => {
      const lower = normalize(m).toLowerCase();
      return BLAME_WORDS.some((w) => lower.includes(w));
    },
  },
  {
    id: 'screaming',
    tag: 'Screaming into the void',
    emoji: '📢',
    points: 30,
    test: (m) => {
      const n = normalize(m);
      return (
        n.length > 3 &&
        HAS_LETTER_RE.test(n) &&
        n === n.toUpperCase() &&
        n !== n.toLowerCase()
      );
    },
  },
  {
    id: 'emoji-only',
    tag: 'Words are hard',
    emoji: '🫠',
    points: 30,
    test: (m) => {
      const n = normalize(m);
      return n.length > 0 && HAS_EMOJI_RE.test(n) && EMOJI_ONLY_RE.test(n);
    },
  },
  {
    id: 'the-trilogy',
    tag: 'The saga continues',
    emoji: '🔁',
    points: (_m, meta) => (meta.duplicateCount >= 2 ? 25 * (meta.duplicateCount - 1) : 0),
    test: (_m, meta) => meta.duplicateCount >= 2,
  },
  {
    id: 'over-explainer',
    tag: 'Wrote an essay',
    emoji: '📜',
    points: 20,
    test: (m) => normalize(m).length > 200,
  },
  {
    id: 'trailing-drama',
    tag: 'Dramatic',
    emoji: '😤',
    points: 15,
    test: (m) => /(\.\.\.|!!!|\?\?)\s*$/.test(normalize(m)),
  },
  {
    id: 'time-crime',
    tag: 'Chaos hours',
    emoji: '🌙',
    points: 15,
    test: (_m, meta) => {
      const d = meta.createdAt;
      if (Number.isNaN(d.getTime())) return false;
      const hour = d.getUTCHours();
      const day = d.getUTCDay(); // 0 Sun ... 5 Fri
      const lateNight = hour >= 0 && hour < 4;
      const fridayEvening = day === 5 && hour >= 17;
      return lateNight || fridayEvening;
    },
  },
  {
    id: 'no-effort-casing',
    tag: "Couldn't be bothered",
    emoji: '😐',
    points: 10,
    test: (m) => {
      const n = normalize(m);
      if (!HAS_LETTER_RE.test(n)) return false;
      if (n !== n.toLowerCase()) return false;
      if (PUNCTUATION_RE.test(n)) return false;
      return n.split(/\s+/).filter(Boolean).length > 3;
    },
  },
];

// ---------------------------------------------------------------------------
// Persona mapping — the most-fired verdict tag becomes a one-line subtitle.
// ---------------------------------------------------------------------------

export const PERSONA_BY_TAG: Record<string, string> = {
  'Peak laziness': "Chronic 'fix'-er",
  'Visible desperation': 'Runs on panic and prayer',
  'Not my fault': 'It works on their machine',
  'Chaos hours': 'Should be asleep',
  'Wrote an essay': 'The over-explainer',
  'Screaming into the void': 'Types in all caps, lives in all caps',
  Unhinged: 'Needs a swear jar',
  'Words are hard': 'Keyboard-smash enthusiast',
  Dramatic: 'Everything is a season finale',
  'Bare minimum': 'Master of the one-word commit',
  'The saga continues': 'Trapped in a fix loop',
  "Couldn't be bothered": 'lowercase lifestyle',
};

export const CLEAN_PERSONA = 'Suspiciously clean. Force-pushing your sins?';
