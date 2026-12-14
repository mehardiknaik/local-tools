import { Resvg } from '@resvg/resvg-js';
import fs from 'fs';
import path from 'path';

export interface OgImageInput {
  title: string;
  description: string;
  siteName: string;
  url: string;
  themeColor: string;
  width: number;
  height: number;
}

/** Font files (.ttf/.otf) placed here are used for social images. Woff2 is not supported. */
const FONT_DIR = path.resolve(process.cwd(), 'src/assets/fonts');

const escapeXml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Greedy word wrap by character count; the last line gets an ellipsis if text overflows. */
function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  const used = lines.join(' ').split(/\s+/).length;
  if (used < words.length && lines.length) {
    const last = lines.length - 1;
    lines[last] = `${lines[last].slice(0, maxChars - 1).replace(/\s+\S*$/, '')}…`;
  }
  return lines;
}

function svgTemplate(o: OgImageInput): string {
  const title = wrap(o.title, 28, 3);
  const description = wrap(o.description, 60, title.length > 2 ? 1 : 2);
  const titleSize = 64;
  const titleTop = 260;
  const descTop = titleTop + (title.length - 1) * (titleSize + 12) + 72;
  const font = `'Segoe UI', 'Helvetica Neue', Helvetica, Arial, 'DejaVu Sans', sans-serif`;
  const host = o.url.replace(/^https?:\/\//, '').replace(/\/$/, '');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.width}" height="${o.height}" viewBox="0 0 ${o.width} ${o.height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f172a"/>
      <stop offset="1" stop-color="#1e293b"/>
    </linearGradient>
    <radialGradient id="glow" cx="1" cy="0" r="0.9">
      <stop offset="0" stop-color="${o.themeColor}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${o.themeColor}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#glow)"/>
  <rect x="80" y="96" width="12" height="64" rx="6" fill="${o.themeColor}"/>
  <text x="112" y="142" font-family="${font}" font-size="40" font-weight="700" fill="#ffffff">${escapeXml(o.siteName)}</text>
  ${title
    .map(
      (l, i) =>
        `<text x="80" y="${titleTop + i * (titleSize + 12)}" font-family="${font}" font-size="${titleSize}" font-weight="800" fill="#ffffff">${escapeXml(l)}</text>`
    )
    .join('\n  ')}
  ${description
    .map(
      (l, i) =>
        `<text x="80" y="${descTop + i * 44}" font-family="${font}" font-size="32" fill="#cbd5e1">${escapeXml(l)}</text>`
    )
    .join('\n  ')}
  <rect x="0" y="${o.height - 12}" width="100%" height="12" fill="${o.themeColor}"/>
  <text x="80" y="${o.height - 52}" font-family="${font}" font-size="28" fill="${o.themeColor}">${escapeXml(host)}</text>
</svg>`;
}

export function renderOgImage(input: OgImageInput): Buffer {
  const fontFiles = fs.existsSync(FONT_DIR)
    ? fs
        .readdirSync(FONT_DIR)
        .filter((f) => /\.(ttf|otf)$/i.test(f))
        .map((f) => path.join(FONT_DIR, f))
    : [];

  const resvg = new Resvg(svgTemplate(input), {
    fitTo: { mode: 'width', value: input.width },
    font: {
      fontFiles,
      loadSystemFonts: true,
      defaultFontFamily: 'Arial'
    }
  });
  return resvg.render().asPng();
}
