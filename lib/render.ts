/**
 * Render a ShameReport to an SVG string (satori) or PNG (optional resvg).
 */

import satori from 'satori';
import { getFonts, loadAdditionalAsset } from './assets';
import { buildCard, Theme } from './card';
import type { ShameReport } from './scorer';

export type RenderOptions = {
  theme: Theme;
  nsfw: boolean;
  title?: string;
  private?: boolean;
};

export async function renderSvg(
  report: ShameReport,
  opts: RenderOptions,
): Promise<string> {
  const { element, width, height } = buildCard(report, {
    theme: opts.theme,
    nsfw: opts.nsfw,
    title: opts.title,
    private: opts.private,
  });
  return satori(element, {
    width,
    height,
    fonts: getFonts(),
    loadAdditionalAsset: async (code: string, text: string) =>
      loadAdditionalAsset(code, text),
  });
}

/**
 * PNG fallback for platforms that block inline SVG. Loaded lazily so the SVG
 * path has no dependency on the (optional) native resvg binary.
 */
export async function renderPng(svg: string): Promise<Buffer> {
  const { Resvg } = await import('@resvg/resvg-js');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 990 }, // 2x for crispness
  });
  return Buffer.from(resvg.render().asPng());
}
