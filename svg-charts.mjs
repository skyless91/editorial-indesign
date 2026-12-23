// Pure Node.js SVG generators for charts and editorial placeholders.
// Zero dependencies. Output SVGs are placed natively into Adobe InDesign via frame.place().

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/**
 * Generates a crisp standalone SVG donut/ring chart using stroke-dasharray segments.
 */
export function buildDonutSvg({ values = [], unit = '', colors = {}, width = 320, height = 320, dark = false }) {
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.34;
  const strokeW = Math.min(width, height) * 0.14;
  const circ = 2 * Math.PI * r;

  const total = values.reduce((acc, v) => acc + Math.max(0, Number(v.value) || 0), 0) || 1;
  const bg = dark ? (colors.darkPaper || '#141C22') : (colors.paper || '#F4F2EC');
  const fg = dark ? (colors.darkInk || '#F4F2EC') : (colors.ink || '#141C22');
  const muted = colors.muted || '#5C6A72';
  const accent = colors.accent || '#C83424';
  const rule = colors.rule || '#CFC9BC';
  const surface = colors.surface || '#EBE7DE';

  const palette = [accent, fg, muted, rule, surface];
  let maxVal = -1;
  let maxIdx = 0;
  values.forEach((v, idx) => {
    if (v.highlight) { maxIdx = idx; maxVal = Infinity; }
    else if (maxVal !== Infinity && v.value > maxVal) { maxVal = v.value; maxIdx = idx; }
  });

  // Order colors so highlighted/peak slice always uses accent
  const sliceColor = (idx) => {
    if (idx === maxIdx) return palette[0];
    const nonAccent = [fg, muted, rule, '#7A8890'];
    const pos = idx > maxIdx ? idx - 1 : idx;
    return nonAccent[pos % nonAccent.length];
  };

  let offset = 0;
  const gap = values.length > 1 ? 3 : 0;
  const arcs = values.map((v, idx) => {
    const val = Math.max(0, Number(v.value) || 0);
    const len = (val / total) * circ;
    const drawLen = Math.max(0, len - gap);
    const dashOffset = -offset;
    offset += len;
    return `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" fill="none" stroke="${sliceColor(idx)}" stroke-width="${strokeW.toFixed(2)}" stroke-dasharray="${drawLen.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
  });

  const centerText = `${fmtNum(total)}${unit ? ' ' + escXml(unit) : ''}`;
  const fontSz = Math.round(Math.min(width, height) * 0.11);
  const labelSz = Math.round(Math.min(width, height) * 0.042);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${bg}" />
  <circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" fill="none" stroke="${surface}" stroke-width="${strokeW.toFixed(2)}" />
  ${arcs.join('\n  ')}
  <text x="${cx}" y="${cy + fontSz * 0.12}" text-anchor="middle" font-family="Helvetica Neue, Segoe UI, Arial, sans-serif" font-weight="700" font-size="${fontSz}" fill="${fg}">${centerText}</text>
  <text x="${cx}" y="${cy + fontSz * 0.72}" text-anchor="middle" font-family="Cascadia Mono, Consolas, monospace" font-size="${labelSz}" letter-spacing="1.4" fill="${muted}">TOTAL</text>
</svg>
`;
}

/**
 * Generates an editorial smart placeholder SVG preserving real aspect ratio and credit line.
 */
export function buildPlaceholderSvg({ title = 'IMAGE PLACEHOLDER', caption = '', source = '', aspect = '16:9', colors = {} }) {
  const [aw, ah] = String(aspect).split(':').map(Number);
  const W = 640;
  const H = aw > 0 && ah > 0 ? Math.round((W * ah) / aw) : 360;
  const surf = colors.surface || '#EBE7DE';
  const rule = colors.rule || '#CFC9BC';
  const muted = colors.muted || '#5C6A72';
  const accent = colors.accent || '#C83424';
  const ink = colors.ink || '#141C22';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${surf}" />
  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" fill="none" stroke="${rule}" stroke-width="1.5" />
  <line x1="24" y1="24" x2="${W - 24}" y2="${H - 24}" stroke="${rule}" stroke-width="0.75" stroke-dasharray="4 4" />
  <line x1="${W - 24}" y1="24" x2="24" y2="${H - 24}" stroke="${rule}" stroke-width="0.75" stroke-dasharray="4 4" />
  <rect x="24" y="24" width="36" height="4" fill="${accent}" />
  <text x="${W / 2}" y="${H / 2 - 4}" text-anchor="middle" font-family="Cascadia Mono, Consolas, monospace" font-size="14" letter-spacing="2" fill="${ink}">${escXml(title.toUpperCase())}</text>
  <text x="${W / 2}" y="${H / 2 + 20}" text-anchor="middle" font-family="Cascadia Mono, Consolas, monospace" font-size="11" letter-spacing="1.2" fill="${muted}">${escXml(aspect)}${caption ? '  ·  ' + escXml(caption) : ''}</text>
  ${source ? `<text x="24" y="${H - 18}" font-family="Helvetica Neue, Arial, sans-serif" font-size="10" fill="${muted}">Credit: ${escXml(source)}</text>` : ''}
</svg>
`;
}
