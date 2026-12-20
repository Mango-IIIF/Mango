import type { CanvasSummary } from '../../../../src/lib/core/state/manifests';

const palettes = [
  { bg: '#efe4cf', accent: '#8c3c2a', text: '#3a2b1d' },
  { bg: '#dfe6ec', accent: '#285272', text: '#1d2d3d' },
  { bg: '#ebdcd0', accent: '#7c4e2d', text: '#35251a' },
  { bg: '#e3e8de', accent: '#3d6142', text: '#243426' },
  { bg: '#e7dde8', accent: '#5d3d66', text: '#2f2035' },
];

export const makeMockThumbSvg = (index: number, landscape = false): string => {
  const palette = palettes[index % palettes.length]!;
  const w = landscape ? 160 : 120;
  const h = landscape ? 110 : 160;
  const folio = `f. ${Math.ceil((index + 1) / 2)}${index % 2 === 0 ? 'r' : 'v'}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
    <rect width="${w}" height="${h}" rx="4" fill="${palette.bg}" stroke="${palette.accent}" stroke-opacity="0.25" stroke-width="2"/>
    <circle cx="${w / 2}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.2}" fill="none" stroke="${palette.accent}" stroke-width="2.5" stroke-opacity="0.7"/>
    <text x="${w / 2}" y="${h * 0.45}" text-anchor="middle" font-family="Georgia,serif" font-size="18" font-weight="700" fill="${palette.accent}">${folio}</text>
    <rect x="${w * 0.16}" y="${h * 0.72}" width="${w * 0.68}" height="4" rx="2" fill="${palette.text}" opacity="0.28"/>
    <rect x="${w * 0.22}" y="${h * 0.81}" width="${w * 0.56}" height="4" rx="2" fill="${palette.text}" opacity="0.22"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

export const makeMockCanvases = (
  count: number,
): { canvases: CanvasSummary[]; thumbnails: Array<string | null> } => {
  const labels = [
    'Illuminated Initial',
    'Calendar Folio',
    'Annunciation Miniature',
    'Psalter Text Column',
    'Marginalia Study',
    'Fold-out Map Plate',
  ];
  const canvases: CanvasSummary[] = Array.from({ length: count }, (_, index) => {
    const folio = `f. ${Math.ceil((index + 1) / 2)}${index % 2 === 0 ? 'r' : 'v'}`;
    return {
      id: `https://example.org/iiif/canvas/${index + 1}`,
      index,
      label: `${folio} — ${labels[index % labels.length]}`,
    };
  });
  const thumbnails = canvases.map((_, index) =>
    index % 11 === 10 ? null : makeMockThumbSvg(index, index % 5 === 4),
  );
  return { canvases, thumbnails };
};
