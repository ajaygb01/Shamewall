'use client';

import { useEffect, useMemo, useState } from 'react';

/**
 * An ambient "shower" of shameful doodles raining down behind the page, plus a
 * denser confetti burst whenever `burst` increments (e.g. on submit). Purely
 * decorative: pointer-events off, sits behind content, respects
 * prefers-reduced-motion.
 */

const DOODLES = [
  '💀', '🙏', '🫠', '😤', '🔁', '🤏', '📢', '🤬', '📜', '😐', '🌙', '🔥', '🧼', '🤷',
  'fix', 'wip', 'oops', 'asdf', 'final', 'revert', 'plz', 'ugh', 'yolo', '.',
];

type Piece = {
  id: string;
  left: number;
  delay: number;
  dur: number;
  size: number;
  rot: number;
  drift: number;
  op: number;
  char: string;
  isWord: boolean;
};

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function makePieces(n: number, fast: boolean): Piece[] {
  return Array.from({ length: n }, (_, i) => {
    const char = DOODLES[Math.floor(Math.random() * DOODLES.length)];
    const isWord = /[a-z.]/i.test(char);
    return {
      id: `${fast ? 'b' : 'a'}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      left: rand(0, 100),
      delay: fast ? rand(0, 0.5) : rand(0, 9),
      dur: fast ? rand(1.8, 3.2) : rand(8, 16),
      size: isWord ? rand(12, 18) : rand(16, 34),
      rot: rand(-60, 60),
      drift: rand(-40, 40),
      op: fast ? rand(0.5, 0.9) : isWord ? rand(0.08, 0.16) : rand(0.12, 0.24),
      char,
      isWord,
    };
  });
}

export default function DoodleShower({ burst = 0 }: { burst?: number }) {
  const ambient = useMemo(() => makePieces(28, false), []);
  const [bursts, setBursts] = useState<Piece[]>([]);

  useEffect(() => {
    if (burst <= 0) return;
    const batch = makePieces(26, true);
    setBursts(batch);
    const t = setTimeout(() => setBursts([]), 3600);
    return () => clearTimeout(t);
  }, [burst]);

  const all = [...ambient, ...bursts];

  return (
    <div className="doodle-shower" aria-hidden="true">
      {all.map((p) => (
        <span
          key={p.id}
          className={p.isWord ? 'doodle doodle-word' : 'doodle'}
          style={
            {
              left: `${p.left}%`,
              fontSize: `${p.size}px`,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.dur}s`,
              '--rot': `${p.rot}deg`,
              '--drift': `${p.drift}px`,
              '--op': p.op,
            } as React.CSSProperties
          }
        >
          {p.char}
        </span>
      ))}
    </div>
  );
}
