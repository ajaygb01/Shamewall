/**
 * Bundled assets for satori rendering.
 *
 * satori does NOT use system fonts — you must hand it font buffers. It also
 * can't rasterize emoji on its own; we bundle the exact twemoji SVGs the card
 * uses and feed them back through `loadAdditionalAsset`. Everything is read
 * from disk once at module load, so rendering needs no runtime network.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Font } from 'satori';

const ASSET_DIR = join(process.cwd(), 'assets');
const EMOJI_DIR = join(ASSET_DIR, 'emoji');

let fontsCache: Font[] | null = null;
let emojiCache: Map<string, string> | null = null;

export function getFonts(): Font[] {
  if (fontsCache) return fontsCache;
  fontsCache = [
    {
      name: 'JetBrains Mono',
      data: readFileSync(join(ASSET_DIR, 'JetBrainsMono-Regular.ttf')),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'JetBrains Mono',
      data: readFileSync(join(ASSET_DIR, 'JetBrainsMono-Bold.ttf')),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'JetBrains Mono',
      data: readFileSync(join(ASSET_DIR, 'JetBrainsMono-ExtraBold.ttf')),
      weight: 800,
      style: 'normal',
    },
  ];
  return fontsCache;
}

/**
 * Convert an emoji string to its twemoji codepoint filename, e.g. "🔥" ->
 * "1f525". Drops the VS16 variation selector (fe0f) the way twemoji filenames
 * do, unless the emoji is *only* that selector.
 */
function emojiToCodepoints(emoji: string): string {
  const points = [...emoji].map((c) => c.codePointAt(0)!.toString(16));
  const filtered = points.filter((p) => p !== 'fe0f');
  return (filtered.length ? filtered : points).join('-');
}

function loadEmojiMap(): Map<string, string> {
  if (emojiCache) return emojiCache;
  const map = new Map<string, string>();
  try {
    for (const file of readdirSync(EMOJI_DIR)) {
      if (!file.endsWith('.svg')) continue;
      const code = file.replace(/\.svg$/, '');
      const svg = readFileSync(join(EMOJI_DIR, file), 'utf8');
      map.set(code, svg);
    }
  } catch {
    // No emoji bundled — cards still render, just without the little icons.
  }
  emojiCache = map;
  return map;
}

/**
 * satori `loadAdditionalAsset` callback. For emoji segments it returns a
 * data-URI SVG from the bundled set; anything unknown resolves to an empty
 * string so satori simply skips it instead of throwing.
 */
export function loadAdditionalAsset(code: string, text: string): string {
  if (code !== 'emoji') return '';
  const map = loadEmojiMap();
  const svg = map.get(emojiToCodepoints(text));
  if (!svg) return '';
  const base64 = Buffer.from(svg, 'utf8').toString('base64');
  return `data:image/svg+xml;base64,${base64}`;
}
