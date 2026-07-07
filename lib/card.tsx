/**
 * The Hall of Shame card, expressed as satori-renderable JSX (flexbox only).
 *
 * Fixed 495px width to sit alongside github-readme-stats cards; height is
 * computed from the row count so the SVG is exactly as tall as its content.
 */

import type { ReactElement } from 'react';
import type { ShameReport } from './scorer';
import { bleep, subjectLine, truncate } from './scorer';

export type Theme = 'dark' | 'light' | 'terminal';

type Palette = {
  bg: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  index: string;
  divider: string;
};

// MVP ships dark only; light/terminal are wired for v2.
const THEMES: Record<Theme, Palette> = {
  dark: {
    bg: '#0d1117',
    border: '#30363d',
    text: '#e6edf3',
    muted: '#7d8590',
    accent: '#ff7b72',
    index: '#f0b429',
    divider: '#21262d',
  },
  light: {
    bg: '#ffffff',
    border: '#d0d7de',
    text: '#1f2328',
    muted: '#59636e',
    accent: '#cf222e',
    index: '#9a6700',
    divider: '#eaeef2',
  },
  terminal: {
    bg: '#000000',
    border: '#00ff41',
    text: '#00ff41',
    muted: '#3fae5a',
    accent: '#7dff9a',
    index: '#b6ffc4',
    divider: '#0a3d17',
  },
};

// Layout constants — also used to compute total height.
const WIDTH = 495;
const PAD_X = 26;
const PAD_Y = 22;
const TITLE_H = 30;
const SUB_MT = 8;
const SUB_H = 20;
const DIV1_MT = 14;
const LIST_MT = 14;
const ROW_H = 32;
const DIV2_MT = 12;
const FOOT_MT = 12;
const FOOT_H = 20;
const EMPTY_H = 96;

function gradeColor(grade: string, theme: Theme): string {
  if (theme === 'terminal') return THEMES.terminal.text;
  const letter = grade[0];
  switch (letter) {
    case 'A':
      return '#3fb950';
    case 'B':
      return '#58a6ff';
    case 'C':
      return '#d29922';
    case 'D':
      return '#db6d28';
    default:
      return '#f85149';
  }
}

export type RenderedCard = {
  element: ReactElement;
  width: number;
  height: number;
};

export function buildCard(
  report: ShameReport,
  opts: { theme: Theme; nsfw: boolean; title?: string; private?: boolean },
): RenderedCard {
  const p = THEMES[opts.theme] ?? THEMES.dark;
  const rows = report.top;
  const isEmpty = rows.length === 0;
  const title = opts.title ?? 'COMMIT HALL OF SHAME';

  const listHeight = isEmpty ? EMPTY_H : rows.length * ROW_H;
  const height =
    PAD_Y * 2 +
    TITLE_H +
    SUB_MT +
    SUB_H +
    DIV1_MT +
    1 +
    LIST_MT +
    listHeight +
    DIV2_MT +
    1 +
    FOOT_MT +
    FOOT_H;

  const divider = (mt: number): ReactElement => (
    <div style={{ display: 'flex', height: 1, backgroundColor: p.divider, marginTop: mt }} />
  );

  const listBody: ReactElement = isEmpty ? (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        height: EMPTY_H,
        marginTop: LIST_MT,
      }}
    >
      <div style={{ display: 'flex', fontSize: 15, color: p.text, fontWeight: 700 }}>
        No public shame found. 🧼
      </div>
      <div style={{ display: 'flex', marginTop: 8, fontSize: 13, color: p.muted, lineHeight: 1.4 }}>
        Either you&apos;re perfect or you force-push everything.
      </div>
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', marginTop: LIST_MT }}>
      {rows.map((s, i) => {
        const label = truncate(bleep(subjectLine(s.message), opts.nsfw), 38);
        const verdict = s.topVerdict;
        return (
          <div
            key={s.sha}
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              height: ROW_H,
            }}
          >
            <div style={{ display: 'flex', width: 20, color: p.index, fontSize: 14, fontWeight: 700 }}>
              {i + 1}.
            </div>
            <div
              style={{
                display: 'flex',
                flex: 1,
                minWidth: 0,
                marginRight: 14,
                overflow: 'hidden',
                color: p.text,
                fontSize: 14,
                whiteSpace: 'nowrap',
              }}
            >
              {`"${label}"`}
            </div>
            {verdict ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  flexShrink: 0,
                  color: p.accent,
                  fontSize: 12,
                }}
              >
                <div style={{ display: 'flex' }}>{verdict.tag}</div>
                <div style={{ display: 'flex', marginLeft: 6, fontSize: 15 }}>{verdict.emoji}</div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );

  const element: ReactElement = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: WIDTH,
        height,
        padding: `${PAD_Y}px ${PAD_X}px`,
        backgroundColor: p.bg,
        border: `1px solid ${p.border}`,
        borderRadius: 10,
        fontFamily: 'JetBrains Mono',
        color: p.text,
      }}
    >
      {/* Title row */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          height: TITLE_H,
        }}
      >
        <div style={{ display: 'flex', fontSize: 22, marginRight: 10 }}>🔥</div>
        <div style={{ display: 'flex', flex: 1, fontSize: 17, fontWeight: 800, color: p.text }}>
          {title}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            color: p.muted,
            fontSize: 13,
          }}
        >
          <div style={{ display: 'flex', marginRight: 6 }}>Grade</div>
          <div style={{ display: 'flex', fontSize: 18, fontWeight: 800, color: gradeColor(report.grade, opts.theme) }}>
            {report.grade}
          </div>
        </div>
      </div>

      {/* Subtitle */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          height: SUB_H,
          marginTop: SUB_MT,
          fontSize: 13,
        }}
      >
        <div style={{ display: 'flex', color: p.index, fontWeight: 700 }}>@{report.username}</div>
        {opts.private ? (
          <div style={{ display: 'flex', marginLeft: 8, fontSize: 12 }}>🔒</div>
        ) : null}
        <div style={{ display: 'flex', color: p.muted, marginLeft: 8 }}>· {report.persona}</div>
      </div>

      {divider(DIV1_MT)}
      {listBody}
      {divider(DIV2_MT)}

      {/* Footer */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          height: FOOT_H,
          marginTop: FOOT_MT,
          fontSize: 12,
          color: p.muted,
        }}
      >
        <div style={{ display: 'flex', flex: 1 }}>
          {report.analyzed} commits analyzed · {report.shamefulPct}% shameful
        </div>
        <div style={{ display: 'flex', color: p.accent, fontWeight: 700 }}>{footerDomain()}</div>
      </div>
    </div>
  );

  return { element, width: WIDTH, height };
}

function footerDomain(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL ?? 'shamewall.xyz';
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}
