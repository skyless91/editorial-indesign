import { stat } from 'node:fs/promises';
import { SLIDE_KINDS, THEMES, FORMATS, NARRATIVES, applyBrandProfile } from './design-systems.mjs';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const COLOR_KEYS = ['paper', 'ink', 'accent', 'muted', 'surface', 'rule', 'darkPaper', 'darkInk'];
const CHART_TYPES = ['bar', 'line', 'stacked', 'funnel', 'donut'];
const MODULAR_GRIDS = ['12', '6+6', '8+4', '4+8', '4+4+4'];
const MODULAR_BLOCK_TYPES = ['text', 'kpi', 'chart', 'callout', 'image'];
const ABS_PATH_RE = /^([a-zA-Z]:[\\/]|\\\\|\/)/;

export function plan(inputOrBrief, slidesArg, themeArg) {
  let rawOpts;
  if (inputOrBrief && typeof inputOrBrief === 'object' && !Array.isArray(inputOrBrief)) {
    rawOpts = inputOrBrief;
  } else {
    rawOpts = {
      brief: inputOrBrief || '',
      slides: slidesArg,
      theme: themeArg || 'swiss',
    };
  }

  const opts = applyBrandProfile(rawOpts, rawOpts.brandProfile || null);
  const themeId = opts.theme || 'swiss';
  if (!THEMES[themeId]) throw new Error(`Unknown theme: ${themeId}`);
  const formatId = opts.format || '16:9';
  if (!FORMATS[formatId]) throw new Error(`Unknown format: ${formatId}`);
  if (opts.narrative && !NARRATIVES[opts.narrative]) {
    throw new Error(`Unknown narrative: ${opts.narrative}`);
  }
  if (!Array.isArray(opts.slides) || !opts.slides.length) {
    throw new Error('At least one slide is required');
  }

  const baseTheme = THEMES[themeId];
  const baseFmt = FORMATS[formatId];
  const colors = { ...baseTheme.colors, ...(opts.colors || {}) };
  const typography = {
    display: Array.isArray(opts.typography?.display) && opts.typography.display.length
      ? [...opts.typography.display]
      : [...baseTheme.typography.display],
    body: Array.isArray(opts.typography?.body) && opts.typography.body.length
      ? [...opts.typography.body]
      : [...baseTheme.typography.body],
    mono: Array.isArray(opts.typography?.mono) && opts.typography.mono.length
      ? [...opts.typography.mono]
      : [...baseTheme.typography.mono],
  };

  const slides = opts.slides.map((raw, i) => {
    const inferredKind = raw?.kind || (i === 0 ? 'cover' : i === opts.slides.length - 1 ? 'close' : 'statement');
    const slide = { ...raw, kind: inferredKind };
    if (slide.kind === 'section' && slide.dark === undefined) {
      slide.dark = true;
    }
    return slide;
  });

  const inferredTitle = typeof opts.title === 'string' && opts.title.trim()
    ? opts.title.trim()
    : (typeof slides[0]?.title === 'string' ? slides[0].title.trim() : '');

  return {
    version: 2,
    title: inferredTitle,
    brief: String(opts.brief || ''),
    theme: themeId,
    format: formatId,
    narrative: opts.narrative || null,
    language: opts.language || 'en',
    durationMinutes: Number.isFinite(opts.durationMinutes) ? opts.durationMinutes : null,
    printReady: Boolean(opts.printReady),
    footer: opts.footer || null,
    logo: opts.logo && typeof opts.logo === 'object' ? { ...opts.logo } : null,
    dimensions: { ...baseFmt },
    colors,
    typography,
    slides,
  };
}

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(hexA, hexB) {
  const a = luminance(hexA);
  const b = luminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function normalizeForValidation(p) {
  if (p.version === 1) {
    const fallback = THEMES[p.theme] || THEMES.swiss;
    return {
      ...p,
      dimensions: p.dimensions || { ...FORMATS['16:9'] },
      colors: {
        ...fallback.colors,
        ...(p.colors || {}),
        darkPaper: p.colors?.darkPaper || p.colors?.ink || fallback.colors.darkPaper,
        darkInk: p.colors?.darkInk || p.colors?.paper || fallback.colors.darkInk,
      },
      typography: p.typography || fallback.typography,
    };
  }
  return p;
}

export function estimateDurationMinutes(p) {
  if (!p || !Array.isArray(p.slides)) return 0;
  let noteWords = 0;
  for (const s of p.slides) {
    if (typeof s?.notes === 'string' && s.notes.trim()) {
      noteWords += s.notes.trim().split(/\s+/).length;
    }
  }
  const base = p.slides.length * 0.75;
  const fromNotes = noteWords / 130;
  return Number((base + fromNotes).toFixed(1));
}

export function validate(rawPlan) {
  const errors = [];
  const warnings = [];
  if (!rawPlan || (rawPlan.version !== 1 && rawPlan.version !== 2) || !Array.isArray(rawPlan.slides) || !rawPlan.slides.length) {
    return { valid: false, errors: ['Invalid or empty plan'], warnings, estimatedMinutes: 0 };
  }

  const p = normalizeForValidation(rawPlan);
  if (p.slides.length > 100) errors.push('Maximum 100 pages per run');

  let colorErrors = 0;
  for (const k of COLOR_KEYS) {
    if (!HEX_RE.test(p.colors?.[k] || '')) {
      errors.push(`Invalid color: ${k}`);
      colorErrors++;
    }
  }

  if (!colorErrors) {
    const checks = [
      ['paper', 'ink', 4.5],
      ['paper', 'muted', 4.5],
      ['paper', 'accent', 3.0],
      ['surface', 'ink', 4.5],
      ['surface', 'muted', 4.5],
      ['darkPaper', 'darkInk', 4.5],
      ['darkPaper', 'muted', 3.0],
    ];
    for (const [bg, fg, min] of checks) {
      const r = contrastRatio(p.colors[bg], p.colors[fg]);
      if (r < min) warnings.push(`Low contrast ${bg}/${fg} (${r.toFixed(2)}:1 < ${min.toFixed(1)}:1)`);
    }
  }

  for (const role of ['display', 'body', 'mono']) {
    const list = p.typography?.[role];
    if (Array.isArray(list)) {
      list.forEach((entry, idx) => {
        if (typeof entry !== 'string' || !entry.includes('\t')) {
          warnings.push(`Typography ${role}[${idx}] must use "Family\\tStyle" format: "${entry}"`);
        }
      });
    }
  }

  if (p.format === 'a4-landscape' && !p.printReady) {
    warnings.push('a4-landscape format without printReady: true (enable 3 mm bleed and CMYK for print)');
  }

  if (p.logo?.path && (typeof p.logo.path !== 'string' || !ABS_PATH_RE.test(p.logo.path.trim()))) {
    warnings.push(`Logo must use an absolute path (${p.logo.path})`);
  }

  const primaryBodyFont = String(p.typography?.body?.[0] || '');
  const primaryDispFont = String(p.typography?.display?.[0] || '');
  const usesHelvNeue = primaryBodyFont.startsWith('Helvetica Neue') || primaryDispFont.startsWith('Helvetica Neue');

  if (p.dimensions) {
    const d = p.dimensions;
    if (!Number.isFinite(d.width) || d.width < 200 || !Number.isFinite(d.height) || d.height < 200) {
      errors.push('Invalid dimensions');
    }
  }

  let runKind = null;
  let runLen = 0;
  let hasContrastSlide = false;
  let arrowGlyphCount = 0;

  p.slides.forEach((s, i) => {
    const n = `Page ${i + 1} `;
    if (!s || !SLIDE_KINDS.includes(s.kind)) {
      errors.push(`${n}invalid kind: ${s?.kind}`);
      return;
    }

    if (s.kind === runKind) {
      runLen++;
      if (runLen === 3) warnings.push(`${n}visual monotony: 3+ consecutive slides of kind "${s.kind}"`);
    } else {
      runKind = s.kind;
      runLen = 1;
    }

    if (s.kind === 'section' || s.dark === true) hasContrastSlide = true;

    const requireTitle = s.kind !== 'quote';
    if (requireTitle && (typeof s.title !== 'string' || !s.title.trim())) {
      errors.push(`${n}requires title`);
    } else if (typeof s.title === 'string' && s.title.length > 95) {
      warnings.push(`${n}title too long (${s.title.length} chars > 95)`);
    }

    if (s.body != null && typeof s.body !== 'string') errors.push(`${n}body must be a string`);
    if ((s.body || '').length > 420) warnings.push(`${n}body too long (${s.body.length} chars > 420), consider splitting`);

    if (usesHelvNeue) {
      const scanText = [s.title, s.body, s.callout, s.quote].filter(Boolean).join(' ');
      if (/[→←↑↓]/.test(scanText)) arrowGlyphCount++;
    }

    for (const k of ['notes', 'source', 'image', 'unit', 'kicker', 'meta', 'callout', 'quote', 'number', 'xAxis', 'yAxis', 'layout', 'chartType', 'grid']) {
      if (s[k] != null && typeof s[k] !== 'string') errors.push(`${n}${k} must be a string`);
    }

    if (typeof s.image === 'string' && s.image.trim() && !ABS_PATH_RE.test(s.image.trim())) {
      warnings.push(`${n}image must be an absolute path (${s.image})`);
    }

    if (s.kind === 'quote') {
      if (!(s.quote || s.title || '').trim()) errors.push(`${n}quote requires text in quote or title`);
      if (!s.source) warnings.push(`${n}quote missing attribution (source)`);
    }

    if (s.kind === 'metrics') {
      if (!Array.isArray(s.items) || s.items.length < 2 || s.items.length > 4) {
        errors.push(`${n}metrics requires 2 to 4 items`);
      } else {
        if (s.items.some((it) => it == null || (typeof it.value !== 'string' && !Number.isFinite(it.value)) || typeof it.label !== 'string' || !it.label.trim())) {
          errors.push(`${n}each metrics item requires value and label`);
        }
        s.items.forEach((it, idx) => {
          if (typeof it?.label === 'string' && it.label.length > 45) warnings.push(`${n}items[${idx}].label long (${it.label.length} > 45)`);
          if (typeof it?.detail === 'string' && it.detail.length > 95) warnings.push(`${n}items[${idx}].detail long (${it.detail.length} > 95)`);
        });
      }
    }

    if (s.kind === 'evidence') {
      if (s.chartType && !CHART_TYPES.includes(s.chartType)) {
        errors.push(`${n}invalid chartType: ${s.chartType}`);
      }
      if (
        !Array.isArray(s.values) ||
        !s.values.length ||
        s.values.length > 6 ||
        s.values.some((v) => typeof v?.label !== 'string' || !v.label.trim() || !Number.isFinite(v.value) || v.value < 0) ||
        !s.values.some((v) => v.value > 0)
      ) {
        errors.push(`${n}evidence requires 1 to 6 non-negative values with at least one positive`);
      }
      if (!s.source) warnings.push(`${n}chart missing source`);
    }

    if (s.kind === 'comparison') {
      if (
        !Array.isArray(s.columns) ||
        s.columns.length < 2 ||
        s.columns.length > 3 ||
        s.columns.some((c) => {
          const hasTitle = typeof c?.title === 'string' && c.title.trim();
          const hasText = typeof c?.text === 'string' && c.text.trim();
          const hasBullets = Array.isArray(c?.bullets) && c.bullets.length > 0;
          return !hasTitle || (!hasText && !hasBullets);
        })
      ) {
        errors.push(`${n}comparison requires 2 to 3 columns with title and text or bullets`);
      } else {
        s.columns.forEach((c, idx) => {
          if (typeof c.title === 'string' && c.title.length > 55) warnings.push(`${n}columns[${idx}].title long (${c.title.length} > 55)`);
          if (typeof c.text === 'string' && c.text.length > 260) warnings.push(`${n}columns[${idx}].text long (${c.text.length} > 260)`);
          if (Array.isArray(c.bullets)) {
            if (c.bullets.length > 5) warnings.push(`${n}columns[${idx}].bullets exceeds 5 bullets (${c.bullets.length})`);
            c.bullets.forEach((b, bi) => {
              if (typeof b === 'string' && b.length > 95) warnings.push(`${n}columns[${idx}].bullets[${bi}] long (${b.length} > 95)`);
            });
          }
        });
      }
    }

    if (s.kind === 'table') {
      if (!Array.isArray(s.headers) || s.headers.length < 2 || s.headers.length > 6 || s.headers.some((h) => typeof h !== 'string' || !h.trim())) {
        errors.push(`${n}table requires 2 to 6 string headers`);
      }
      if (!Array.isArray(s.rows) || !s.rows.length || s.rows.length > 10 || s.rows.some((r) => !Array.isArray(r) || r.length !== (s.headers?.length || 0))) {
        errors.push(`${n}table requires 1 to 10 rows matching the number of headers`);
      }
    }

    if (s.kind === 'gallery') {
      const gLay = s.layout || 'diptych';
      if (!['diptych', 'grid-2x2'].includes(gLay)) errors.push(`${n}invalid gallery layout: ${gLay}`);
      const expected = gLay === 'grid-2x2' ? 4 : 2;
      if (!Array.isArray(s.images) || s.images.length !== expected) {
        errors.push(`${n}gallery "${gLay}" requires exactly ${expected} items in images`);
      } else {
        s.images.forEach((im, idx) => {
          if (typeof im?.path === 'string' && im.path.trim() && !ABS_PATH_RE.test(im.path.trim())) {
            warnings.push(`${n}images[${idx}].path must be an absolute path (${im.path})`);
          }
        });
      }
    }

    if (s.kind === 'modular') {
      const g = s.grid || '6+6';
      if (!MODULAR_GRIDS.includes(g)) errors.push(`${n}invalid modular grid: ${g}`);
      const expectedBlocks = g.split('+').length;
      if (!Array.isArray(s.blocks) || s.blocks.length < 1 || s.blocks.length > expectedBlocks) {
        errors.push(`${n}modular "${g}" requires 1 to ${expectedBlocks} blocks`);
      } else {
        s.blocks.forEach((bk, idx) => {
          if (!MODULAR_BLOCK_TYPES.includes(bk?.type)) {
            errors.push(`${n}blocks[${idx}].type invalid: ${bk?.type}`);
          }
          if (bk?.type === 'image' && typeof bk.path === 'string' && bk.path.trim() && !ABS_PATH_RE.test(bk.path.trim())) {
            warnings.push(`${n}blocks[${idx}].path must be an absolute path (${bk.path})`);
          }
        });
      }
    }

    if (s.kind === 'timeline') {
      if (!Array.isArray(s.items) || s.items.length < 3 || s.items.length > 5 || s.items.some((it) => typeof it?.title !== 'string' || !it.title.trim() || typeof (it.phase || it.date) !== 'string')) {
        errors.push(`${n}timeline requires 3 to 5 items with phase/date and title`);
      } else {
        s.items.forEach((it, idx) => {
          if (typeof it.title === 'string' && it.title.length > 45) warnings.push(`${n}items[${idx}].title long (${it.title.length} > 45)`);
          if (typeof it.text === 'string' && it.text.length > 140) warnings.push(`${n}items[${idx}].text long (${it.text.length} > 140)`);
        });
      }
    }

    if (s.kind === 'process') {
      if (!Array.isArray(s.steps) || s.steps.length < 3 || s.steps.length > 5 || s.steps.some((st) => typeof st?.title !== 'string' || !st.title.trim())) {
        errors.push(`${n}process requires 3 to 5 steps with title`);
      } else {
        s.steps.forEach((st, idx) => {
          if (typeof st.title === 'string' && st.title.length > 45) warnings.push(`${n}steps[${idx}].title long (${st.title.length} > 45)`);
          if (typeof st.text === 'string' && st.text.length > 140) warnings.push(`${n}steps[${idx}].text long (${st.text.length} > 140)`);
        });
      }
    }

    if (s.kind === 'matrix') {
      if (!Array.isArray(s.quadrants) || s.quadrants.length !== 4 || s.quadrants.some((q) => typeof q?.title !== 'string' || !q.title.trim())) {
        errors.push(`${n}matrix requires exactly 4 quadrants with title`);
      } else {
        s.quadrants.forEach((q, idx) => {
          if (typeof q.title === 'string' && q.title.length > 45) warnings.push(`${n}quadrants[${idx}].title long (${q.title.length} > 45)`);
          if (typeof q.text === 'string' && q.text.length > 140) warnings.push(`${n}quadrants[${idx}].text long (${q.text.length} > 140)`);
        });
      }
    }

    if (s.kind === 'image' && !s.image) warnings.push(`${n}missing image path (an editorial placeholder will be drawn)`);
    if (s.kind === 'image' && s.layout && !['split-right', 'split-left', 'full-bleed', 'caption-bottom'].includes(s.layout)) {
      errors.push(`${n}invalid layout: ${s.layout}`);
    }

    if (s.kind === 'close' && s.actions != null) {
      if (!Array.isArray(s.actions) || s.actions.length > 4 || s.actions.some((a) => typeof a !== 'string' || !a.trim())) {
        errors.push(`${n}close actions must be an array of up to 4 strings`);
      } else {
        s.actions.forEach((a, idx) => {
          if (a.length > 95) warnings.push(`${n}actions[${idx}] long (${a.length} > 95)`);
        });
      }
    }

    if (s.kind === 'index') {
      if (!Array.isArray(s.entries) || s.entries.length < 2 || s.entries.length > 8 || s.entries.some((e) => typeof e?.title !== 'string' || !e.title.trim())) {
        errors.push(`${n}index requires 2 to 8 entries with title`);
      } else {
        s.entries.forEach((e, idx) => {
          if (e.title.length > 60) warnings.push(`${n}entries[${idx}].title long (${e.title.length} > 60)`);
        });
      }
    }

    if (s.kind === 'problem-opportunity') {
      for (const side of ['problem', 'opportunity']) {
        const obj = s[side];
        const hasTitle = typeof obj?.title === 'string' && obj.title.trim();
        const hasText = typeof obj?.text === 'string' && obj.text.trim();
        const hasBullets = Array.isArray(obj?.bullets) && obj.bullets.length > 0;
        if (!hasTitle || (!hasText && !hasBullets)) {
          errors.push(`${n}problem-opportunity requires "${side}" with title and text or bullets`);
        } else if (Array.isArray(obj.bullets)) {
          if (obj.bullets.length > 5) warnings.push(`${n}${side}.bullets exceeds 5 bullets (${obj.bullets.length})`);
          obj.bullets.forEach((b, bi) => {
            if (typeof b === 'string' && b.length > 95) warnings.push(`${n}${side}.bullets[${bi}] long (${b.length} > 95)`);
          });
        }
      }
    }

    if (s.kind === 'diagram-conceptual') {
      if (!Array.isArray(s.pillars) || s.pillars.length < 2 || s.pillars.length > 4 || s.pillars.some((pl) => typeof pl?.title !== 'string' || !pl.title.trim())) {
        errors.push(`${n}diagram-conceptual requires 2 to 4 pillars with title`);
      } else {
        s.pillars.forEach((pl, idx) => {
          if (typeof pl.text === 'string' && pl.text.length > 130) warnings.push(`${n}pillars[${idx}].text long (${pl.text.length} > 130)`);
        });
      }
      if (s.circles != null && (!Array.isArray(s.circles) || s.circles.length !== 3 || s.circles.some((c) => typeof c !== 'string' || !c.trim()))) {
        errors.push(`${n}diagram-conceptual circles must be an array of exactly 3 strings`);
      }
    }

    if (s.kind === 'map-analytical') {
      if (!Array.isArray(s.nodes) || s.nodes.length < 2 || s.nodes.length > 6 || s.nodes.some((nd) => typeof nd?.label !== 'string' || !nd.label.trim() || !Number.isFinite(nd.x) || !Number.isFinite(nd.y) || nd.x < 0 || nd.x > 100 || nd.y < 0 || nd.y > 100)) {
        errors.push(`${n}map-analytical requires 2 to 6 nodes with label and x/y coordinates between 0 and 100`);
      }
      if (s.links != null && (!Array.isArray(s.links) || s.links.some((lk) => !Array.isArray(lk) || lk.length !== 2 || !Number.isInteger(lk[0]) || !Number.isInteger(lk[1])))) {
        errors.push(`${n}map-analytical links must be an array of [fromIdx, toIdx] pairs`);
      }
    }

    if (s.kind === 'axonometric') {
      if (!Array.isArray(s.layers) || s.layers.length < 2 || s.layers.length > 4 || s.layers.some((ly) => typeof ly?.label !== 'string' || !ly.label.trim())) {
        errors.push(`${n}axonometric requires 2 to 4 layers with label`);
      }
    }

    if (s.kind === 'sequence') {
      if (!Array.isArray(s.frames) || s.frames.length < 3 || s.frames.length > 4 || s.frames.some((fr) => typeof fr?.label !== 'string' || !fr.label.trim())) {
        errors.push(`${n}sequence requires 3 to 4 frames with label`);
      }
    }
  });

  if (arrowGlyphCount > 0) {
    warnings.push(`Unicode arrows detected on ${arrowGlyphCount} slide(s) using Helvetica Neue (sanitizeGlyphs: true is recommended on Windows)`);
  }

  if (p.slides.length >= 6 && !hasContrastSlide) {
    warnings.push('6+ page deck with no section divider or dark contrast slide (dark: true)');
  }

  if (p.narrative && p.slides.length >= 3) {
    const kindsUsed = new Set(p.slides.map((s) => s?.kind).filter(Boolean));
    const lastKind = p.slides[p.slides.length - 1]?.kind;
    if (p.narrative === 'report') {
      if (!kindsUsed.has('metrics') && !kindsUsed.has('evidence') && !kindsUsed.has('table')) warnings.push('Narrative "report": consider including metrics, evidence, or table');
      if (lastKind !== 'close') warnings.push('Narrative "report": consider closing with kind "close"');
    } else if (p.narrative === 'pitch') {
      if (!kindsUsed.has('metrics') && !kindsUsed.has('evidence')) warnings.push('Narrative "pitch": consider including metrics or quantitative evidence');
      if (lastKind !== 'close') warnings.push('Narrative "pitch": consider closing with kind "close" and the requested decision');
    } else if (p.narrative === 'proposal') {
      if (!kindsUsed.has('comparison') && !kindsUsed.has('timeline') && !kindsUsed.has('process') && !kindsUsed.has('table')) warnings.push('Narrative "proposal": consider including comparison, table, process, or timeline');
      if (lastKind !== 'close') warnings.push('Narrative "proposal": consider closing with kind "close" and immediate actions');
    } else if (p.narrative === 'launch') {
      if (!kindsUsed.has('image') && !kindsUsed.has('gallery') && !kindsUsed.has('process') && !kindsUsed.has('timeline')) warnings.push('Narrative "launch": consider including image, gallery, process, or timeline');
      if (lastKind !== 'close') warnings.push('Narrative "launch": consider closing with kind "close"');
    } else if (p.narrative === 'brand') {
      if (!kindsUsed.has('image') && !kindsUsed.has('gallery') && !kindsUsed.has('quote')) warnings.push('Narrative "brand": consider including image, gallery, or quote');
    } else if (p.narrative === 'keynote') {
      if (!kindsUsed.has('quote') && !hasContrastSlide) warnings.push('Narrative "keynote": consider alternating with quote or dark: true dividers');
    } else if (p.narrative === 'architectural') {
      if (!kindsUsed.has('axonometric') && !kindsUsed.has('map-analytical') && !kindsUsed.has('sequence') && !kindsUsed.has('diagram-conceptual')) {
        warnings.push('Narrative "architectural": consider including map-analytical, diagram-conceptual, sequence, or axonometric');
      }
      if (lastKind !== 'close') warnings.push('Narrative "architectural": consider closing with kind "close"');
    }
  }

  const estimatedMinutes = estimateDurationMinutes(p);
  if (Number.isFinite(p.durationMinutes) && p.durationMinutes > 0) {
    const ratio = estimatedMinutes / p.durationMinutes;
    if (ratio > 1.25) warnings.push(`Estimated duration (${estimatedMinutes} min) exceeds budget (${p.durationMinutes} min)`);
    else if (ratio < 0.65 && p.slides.length >= 4) warnings.push(`Estimated duration (${estimatedMinutes} min) well below budget (${p.durationMinutes} min)`);
  }

  return { valid: errors.length === 0, errors, warnings, estimatedMinutes };
}

export async function preflightPlan(rawPlan) {
  const p = hydratePlan(rawPlan);
  const pathsToCheck = [];
  if (p.logo?.path) pathsToCheck.push({ page: 0, role: 'logo', path: p.logo.path });
  p.slides.forEach((s, i) => {
    if (s.image) pathsToCheck.push({ page: i + 1, role: 'image', path: s.image });
    if (s.kind === 'gallery' && Array.isArray(s.images)) {
      s.images.forEach((im, j) => {
        if (im?.path) pathsToCheck.push({ page: i + 1, role: `gallery[${j}]`, path: im.path });
      });
    }
    if (s.kind === 'modular' && Array.isArray(s.blocks)) {
      s.blocks.forEach((bk, j) => {
        if (bk?.type === 'image' && bk.path) pathsToCheck.push({ page: i + 1, role: `modular[${j}]`, path: bk.path });
      });
    }
  });

  const missingFiles = [];
  const warnings = [];
  for (const item of pathsToCheck) {
    if (!ABS_PATH_RE.test(item.path)) {
      warnings.push(`Page ${item.page} (${item.role}): relative path "${item.path}"`);
      continue;
    }
    try {
      const st = await stat(item.path);
      if (!st.isFile() || st.size === 0) {
        missingFiles.push({ ...item, reason: 'empty file or not a regular file' });
      }
    } catch {
      missingFiles.push({ ...item, reason: 'file not found on disk' });
    }
  }
  return { ok: missingFiles.length === 0, checked: pathsToCheck.length, missingFiles, warnings };
}

export function auditVisual(rawPlan, report = {}) {
  const p = hydratePlan(rawPlan);
  const val = validate(p);
  const findings = [];
  const suggestedPatches = [];

  const overflows = Array.isArray(report.overflows) ? report.overflows : [];
  const autoAdjusted = Array.isArray(report.autoAdjusted) ? report.autoAdjusted : [];
  const fallbacks = Array.isArray(report.fontFallbacks) ? report.fontFallbacks : [];
  const images = Array.isArray(report.images) ? report.images : [];
  const issues = Array.isArray(report.issues) ? report.issues : [];

  // 1. Overflows & Auto-Fit (30 pts)
  let sOverflow = 30;
  sOverflow -= overflows.length * 12;
  sOverflow -= autoAdjusted.length * 2;
  sOverflow = Math.max(0, sOverflow);
  overflows.forEach((ov) => {
    findings.push({ severity: 'high', page: ov.page, area: 'overflow', message: `Persistent overflow on page ${ov.page} (${ov.style})` });
    suggestedPatches.push({ page: ov.page, mode: 'patch', hint: `Shorten text for ${ov.label || ov.style} or split across two slides` });
  });

  // 2. Visual Variety & Rhythm (20 pts)
  let sRhythm = 20;
  const monoWarns = val.warnings.filter((w) => w.includes('monotony') || w.includes('no section divider'));
  sRhythm -= monoWarns.length * 6;
  const uniqueKinds = new Set(p.slides.map((s) => s.kind)).size;
  if (p.slides.length >= 6 && uniqueKinds < 4) sRhythm -= 4;
  sRhythm = Math.max(0, sRhythm);
  monoWarns.forEach((w) => findings.push({ severity: 'medium', page: null, area: 'rhythm', message: w }));

  // 3. Density & Scannability (20 pts)
  let sDensity = 20;
  const lenWarns = val.warnings.filter((w) => w.includes('long') || w.includes('exceeds'));
  sDensity -= lenWarns.length * 3;
  sDensity = Math.max(0, sDensity);
  lenWarns.forEach((w) => findings.push({ severity: 'low', page: null, area: 'density', message: w }));

  // 4. Typography & Media Hygiene (15 pts)
  let sMedia = 15;
  sMedia -= fallbacks.length * 3;
  const minPpi = p.printReady ? 280 : 120;
  const lowDpi = images.filter((im) => Array.isArray(im.effectivePpi) && Math.min(im.effectivePpi[0], im.effectivePpi[1]) < minPpi);
  sMedia -= lowDpi.length * 4;
  sMedia -= issues.filter((x) => !String(x).includes('Overflow')).length * 2;
  sMedia = Math.max(0, sMedia);
  fallbacks.forEach((f) => findings.push({ severity: 'low', page: null, area: 'typography', message: f }));
  lowDpi.forEach((im) => findings.push({ severity: 'medium', page: im.page, area: 'media', message: `Low effective resolution (${im.effectivePpi.join('x')} DPI < ${minPpi}) on page ${im.page}` }));

  // 5. Narrative & WCAG Completeness (15 pts)
  let sNarr = 15;
  const wcagWarns = val.warnings.filter((w) => w.includes('Low contrast'));
  const narrWarns = val.warnings.filter((w) => w.includes('Narrative') || w.includes('missing source') || w.includes('missing attribution'));
  sNarr -= wcagWarns.length * 5;
  sNarr -= narrWarns.length * 2;
  sNarr = Math.max(0, sNarr);
  wcagWarns.forEach((w) => findings.push({ severity: 'high', page: null, area: 'contrast', message: w }));
  narrWarns.forEach((w) => findings.push({ severity: 'low', page: null, area: 'narrative', message: w }));

  const score = sOverflow + sRhythm + sDensity + sMedia + sNarr;
  const grade = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'D';
  return {
    score,
    grade,
    dimensions: { overflow: sOverflow, rhythm: sRhythm, density: sDensity, media: sMedia, narrative: sNarr },
    estimatedMinutes: val.estimatedMinutes,
    findings,
    suggestedPatches,
  };
}

function hydratePlan(rawPlan) {
  if (rawPlan.version === 2) {
    return {
      ...rawPlan,
      language: rawPlan.language || 'es',
      printReady: Boolean(rawPlan.printReady),
      dimensions: rawPlan.dimensions || { ...FORMATS[rawPlan.format] || FORMATS['16:9'] },
    };
  }
  const fallback = THEMES[rawPlan.theme] || THEMES.swiss;
  return {
    version: 2,
    title: rawPlan.title || rawPlan.slides?.[0]?.title || '',
    brief: rawPlan.brief || '',
    theme: rawPlan.theme || 'swiss',
    format: rawPlan.format || '16:9',
    narrative: rawPlan.narrative || null,
    language: rawPlan.language || 'es',
    durationMinutes: rawPlan.durationMinutes || null,
    printReady: Boolean(rawPlan.printReady),
    footer: rawPlan.footer || null,
    logo: rawPlan.logo || null,
    dimensions: rawPlan.dimensions || { ...FORMATS['16:9'] },
    colors: {
      ...fallback.colors,
      ...(rawPlan.colors || {}),
      darkPaper: rawPlan.colors?.darkPaper || rawPlan.colors?.ink || fallback.colors.darkPaper,
      darkInk: rawPlan.colors?.darkInk || rawPlan.colors?.paper || fallback.colors.darkInk,
    },
    typography: rawPlan.typography || fallback.typography,
    slides: rawPlan.slides,
  };
}

// =====================================================================
// EXTENDSCRIPT PROGRAMS (STRICTLY ES3 — NO const/let/arrow/template!)
// =====================================================================

function indesignProgram(p, output, report, opts) {
  var doc = null;
  var issues = [];
  var overflows = [];
  var autoAdjusted = [];
  var glyphSanitizations = [];
  var fontFallbacks = [];
  var resolvedFonts = {};
  var placedImages = [];
  var colors = {};
  var styles = {};
  var cStyles = {};
  var exportedPngs = [];
  var savedPdf = null;
  var savedIdml = null;
  var savedPackage = null;
  var prevInteraction = app.scriptPreferences.userInteractionLevel;

  function escStr(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
  }
  function toJson(val) {
    if (val === null || val === undefined) return 'null';
    var t = typeof val;
    if (t === 'boolean' || t === 'number') return String(val);
    if (t === 'string') return '"' + escStr(val) + '"';
    var i, parts;
    if (val instanceof Array) {
      parts = [];
      for (i = 0; i < val.length; i++) parts.push(toJson(val[i]));
      return '[' + parts.join(',') + ']';
    }
    parts = [];
    for (var k in val) {
      if (val.hasOwnProperty(k)) parts.push('"' + escStr(k) + '":' + toJson(val[k]));
    }
    return '{' + parts.join(',') + '}';
  }
  function writeReport(obj) {
    var rf = File(report);
    rf.encoding = 'UTF-8';
    if (rf.open('w')) { rf.write(toJson(obj)); rf.close(); }
  }
  function hexToRgb(s) {
    return [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16)];
  }
  function rgbToCmyk(rgb) {
    var r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
    var k = 1 - Math.max(r, Math.max(g, b));
    if (k >= 1) return [0, 0, 0, 100];
    return [
      Math.round(((1 - r - k) / (1 - k)) * 100),
      Math.round(((1 - g - k) / (1 - k)) * 100),
      Math.round(((1 - b - k) / (1 - k)) * 100),
      Math.round(k * 100)
    ];
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function getLayer(name) {
    var l = doc.layers.itemByName(name);
    if (l.isValid) return l;
    return doc.layers.add({ name: name });
  }
  function resolveFont(role, candidates) {
    var i, f;
    for (i = 0; i < candidates.length; i++) {
      try {
        f = app.fonts.itemByName(candidates[i]);
        if (f.isValid && f.status == FontStatus.INSTALLED) {
          if (i > 0) fontFallbacks.push(role + ': using "' + candidates[i] + '" (unavailable "' + candidates[0] + '")');
          resolvedFonts[role] = candidates[i];
          return f;
        }
      } catch (e) {}
    }
    var fallbacks = ['Arial\tRegular', 'Calibri\tRegular', 'Times New Roman\tRegular'];
    for (i = 0; i < fallbacks.length; i++) {
      try {
        f = app.fonts.itemByName(fallbacks[i]);
        if (f.isValid && f.status == FontStatus.INSTALLED) {
          fontFallbacks.push(role + ': fallback to "' + fallbacks[i] + '"');
          resolvedFonts[role] = fallbacks[i];
          return f;
        }
      } catch (e2) {}
    }
    resolvedFonts[role] = 'default';
    return doc.paragraphStyles[0].appliedFont;
  }

  var langMap = { en: 'English: USA', es: 'Spanish', fr: 'French', de: 'German' };
  var langName = langMap[p.language] || 'English: USA';
  function makeStyle(name, size, leading, colorKey, fontObj, tracking, align, allCaps) {
    var s = doc.paragraphStyles.add({ name: 'ED ' + name });
    s.pointSize = Math.max(7, size);
    s.leading = Math.max(9, leading);
    s.fillColor = colors[colorKey];
    try { s.appliedFont = fontObj; } catch (e) { issues.push('Could not assign font for ' + name); }
    try { s.appliedLanguage = langName; } catch (el) {}
    if (tracking) { try { s.tracking = tracking; } catch (e2) {} }
    if (align) { try { s.justification = align; } catch (e3) {} }
    if (allCaps) { try { s.capitalization = Capitalization.ALL_CAPS; } catch (e4) {} }
    s.spaceAfter = 0;
    s.spaceBefore = 0;
    try { s.hyphenation = false; } catch (e5) {}
    styles[name] = s;
  }

  function makeCharStyle(name, colorKey, boldFontObj) {
    var cs = doc.characterStyles.add({ name: 'ED ' + name });
    if (colorKey) cs.fillColor = colors[colorKey];
    if (boldFontObj) { try { cs.appliedFont = boldFontObj; } catch (e) {} }
    cStyles[name] = cs;
  }

  function sanitizeArrows(str, pageNum, label) {
    if (!opts.sanitizeGlyphs) return str;
    var disp = resolvedFonts.display || '';
    var body = resolvedFonts.body || '';
    if (disp.indexOf('Helvetica Neue') !== 0 && body.indexOf('Helvetica Neue') !== 0) return str;
    var replaced = str.replace(/\u2192/g, '->').replace(/\u2190/g, '<-').replace(/\u2191/g, '^').replace(/\u2193/g, 'v');
    if (replaced !== str) glyphSanitizations.push({ page: pageNum, label: label });
    return replaced;
  }

  function parseInlineEmphasis(input) {
    var plain = '';
    var ranges = [];
    var i = 0, len = input.length;
    while (i < len) {
      if (input.substr(i, 2) === '**') {
        var endB = input.indexOf('**', i + 2);
        if (endB > i + 2) {
          var segB = input.substring(i + 2, endB);
          ranges.push({ start: plain.length, end: plain.length + segB.length - 1, kind: 'bold' });
          plain += segB;
          i = endB + 2;
          continue;
        }
      }
      if (input.charAt(i) === '*') {
        var endA = input.indexOf('*', i + 1);
        if (endA > i + 1 && input.charAt(i + 1) !== ' ') {
          var segA = input.substring(i + 1, endA);
          ranges.push({ start: plain.length, end: plain.length + segA.length - 1, kind: 'accent' });
          plain += segA;
          i = endA + 1;
          continue;
        }
      }
      plain += input.charAt(i);
      i++;
    }
    return { plain: plain, ranges: ranges };
  }

  function rect(pg, layer, bounds, fillKey, strokeKey, strokeWt, label) {
    var r = pg.rectangles.add(layer);
    r.geometricBounds = bounds;
    r.fillColor = fillKey ? colors[fillKey] : doc.swatches.itemByName('None');
    if (strokeKey && strokeWt) { r.strokeColor = colors[strokeKey]; r.strokeWeight = strokeWt; }
    else r.strokeWeight = 0;
    if (label) r.label = label;
    return r;
  }
  function oval(pg, layer, bounds, fillKey, strokeKey, strokeWt, label) {
    var o = pg.ovals.add(layer);
    o.geometricBounds = bounds;
    o.fillColor = fillKey ? colors[fillKey] : doc.swatches.itemByName('None');
    if (strokeKey && strokeWt) { o.strokeColor = colors[strokeKey]; o.strokeWeight = strokeWt; }
    else o.strokeWeight = 0;
    if (label) o.label = label;
    return o;
  }
  function poly(pg, layer, pts, fillKey, strokeKey, strokeWt, label) {
    var pl = pg.polygons.add(layer);
    pl.paths[0].entirePath = pts;
    pl.fillColor = fillKey ? colors[fillKey] : doc.swatches.itemByName('None');
    if (strokeKey && strokeWt) { pl.strokeColor = colors[strokeKey]; pl.strokeWeight = strokeWt; }
    else pl.strokeWeight = 0;
    if (label) pl.label = label;
    return pl;
  }
  function gLine(pg, layer, p1, p2, strokeKey, strokeWt, label) {
    var gl = pg.graphicLines.add(layer);
    gl.paths[0].entirePath = [p1, p2];
    gl.strokeColor = colors[strokeKey];
    gl.strokeWeight = strokeWt || 1;
    if (label) gl.label = label;
    return gl;
  }

  function addText(pg, layer, bounds, content, styleKey, pageNum, vAlign, label) {
    if (content === null || content === undefined) return null;
    var raw = String(content);
    if (!raw.length) return null;
    raw = sanitizeArrows(raw, pageNum, label || styleKey);
    var parsed = parseInlineEmphasis(raw);
    var f = pg.textFrames.add(layer);
    f.geometricBounds = bounds;
    f.textFramePreferences.insetSpacing = [0, 0, 0, 0];
    if (vAlign) f.textFramePreferences.verticalJustification = vAlign;
    if (label) f.label = label;
    f.contents = parsed.plain;
    try { f.parentStory.paragraphs.everyItem().appliedParagraphStyle = styles[styleKey]; }
    catch (e) { f.paragraphs.everyItem().appliedParagraphStyle = styles[styleKey]; }

    var isDarkStyle = styleKey.indexOf('-Dark') !== -1;
    for (var ri = 0; ri < parsed.ranges.length; ri++) {
      var rg = parsed.ranges[ri];
      try {
        var cStyleKey = rg.kind === 'bold' ? (isDarkStyle ? 'Bold-Dark' : 'Bold') : (isDarkStyle ? 'Accent-Dark' : 'Accent');
        f.parentStory.characters.itemByRange(rg.start, rg.end).appliedCharacterStyle = cStyles[cStyleKey];
      } catch (eCS) {}
    }

    // Bounded auto-fit for overflows (local override, max 4 steps)
    if (f.overflows && opts.autoFit !== false) {
      var basePt = styles[styleKey].pointSize;
      var baseLead = styles[styleKey].leading;
      var ratio = baseLead / basePt;
      var minPt = (styleKey.indexOf('Display') === 0 || styleKey.indexOf('Title') === 0) ? 18 : 10;
      var curPt = basePt;
      var step;
      for (step = 0; step < 4 && f.overflows; step++) {
        var nextPt = Math.max(minPt, curPt - 1.5);
        if (nextPt >= curPt) break;
        curPt = nextPt;
        try {
          f.parentStory.pointSize = curPt;
          f.parentStory.leading = Math.round(curPt * ratio * 10) / 10;
          f.parentStory.recompose();
        } catch (eAF) { break; }
      }
      autoAdjusted.push({ page: pageNum, label: label || styleKey, style: styleKey, fromPt: basePt, toPt: curPt, resolved: !f.overflows });
    }

    if (f.overflows) {
      overflows.push({ page: pageNum, label: label || styleKey, style: styleKey, excerpt: parsed.plain.substr(0, 48).replace(/\s+/g, ' ') });
      issues.push('Overflow on page ' + pageNum + ' (' + styleKey + ')');
    }
    return f;
  }

  function placeGraphic(pg, layer, bounds, imgPath, pageNum, allowPlaceholder, surfaceKey, ruleKey, mutedStyle, label) {
    var frame;
    if (imgPath) {
      var imgFile = File(imgPath);
      if (imgFile.exists) {
        try {
          frame = pg.rectangles.add(layer);
          frame.geometricBounds = bounds;
          frame.strokeWeight = 0;
          frame.fillColor = colors[surfaceKey];
          if (label) frame.label = label;
          frame.place(imgFile);
          frame.fit(FitOptions.FILL_PROPORTIONALLY);
          frame.fit(FitOptions.CENTER_CONTENT);
          try {
            if (frame.graphics.length > 0 && frame.graphics[0].effectivePpi) {
              var ep = frame.graphics[0].effectivePpi;
              placedImages.push({ page: pageNum, path: imgPath, effectivePpi: [Math.round(ep[0]), Math.round(ep[1])] });
              var minPpi = isPrint ? 280 : 120;
              if (Math.min(ep[0], ep[1]) < minPpi) {
                issues.push('Low resolution on page ' + pageNum + ' (' + Math.round(ep[0]) + 'x' + Math.round(ep[1]) + ' DPI)');
              }
            }
          } catch (ePpi) {}
          return frame;
        } catch (e) {
          issues.push('Image page ' + pageNum + ': ' + e.message);
        }
      } else {
        issues.push('Image page ' + pageNum + ': file not found (' + imgPath + ')');
      }
    }
    if (allowPlaceholder) {
      frame = rect(pg, layer, bounds, surfaceKey, ruleKey, 0.75, label);
      var midY = (bounds[0] + bounds[2]) / 2 - 8;
      addText(pg, layer, [midY, bounds[1] + 12, midY + 18, bounds[3] - 12], 'IMAGE PLACEHOLDER', mutedStyle, pageNum);
      return frame;
    }
    return null;
  }

  function placeLogo(pg, layer, x, y, maxW, maxH) {
    if (!p.logo || !p.logo.path) return;
    var lf = File(p.logo.path);
    if (!lf.exists) return;
    try {
      var fr = pg.rectangles.add(layer);
      fr.geometricBounds = [y, x, y + maxH, x + maxW];
      fr.strokeWeight = 0;
      fr.fillColor = doc.swatches.itemByName('None');
      fr.place(lf);
      fr.fit(FitOptions.PROPORTIONALLY);
    } catch (eL) {
      issues.push('Logo: ' + eL.message);
    }
  }

  function bulletsToText(arr) {
    var out = [];
    for (var i = 0; i < arr.length; i++) out.push('\u2022  ' + String(arr[i]));
    return out.join('\r');
  }

  var isPrint = Boolean(opts.printReady || p.printReady);
  var bleed = isPrint ? 8.5 : 0; // ~3mm bleed

  try {
    if (!opts.overwrite && File(output).exists) throw Error('Destination already exists: ' + output);
    app.scriptPreferences.userInteractionLevel = UserInteractionLevels.NEVER_INTERACT;

    var W = p.dimensions.width;
    var H = p.dimensions.height;
    var M = p.dimensions.margin;
    var CW = W - M * 2;
    var G = p.dimensions.gutter || 16;
    var SX = W / 960;
    var SY = H / 540;
    var ST = Math.min(SX, SY); // conservative uniform typography scale

    doc = app.documents.add();
    doc.viewPreferences.horizontalMeasurementUnits = MeasurementUnits.POINTS;
    doc.viewPreferences.verticalMeasurementUnits = MeasurementUnits.POINTS;
    doc.documentPreferences.properties = {
      facingPages: false,
      pageWidth: W,
      pageHeight: H
    };
    if (isPrint) {
      try {
        doc.documentPreferences.documentBleedUniformSize = true;
        doc.documentPreferences.documentBleedTopOffset = bleed;
      } catch (eBl) {}
    }
    doc.zeroPoint = [0, 0];

    try { doc.sections[0].pageNumberStyle = PageNumberStyle.SINGLE_LEADING_ZEROS; } catch (eSec) {}

    // 5 named layers
    var lBg = doc.layers[0]; lBg.name = 'ED Background';
    var lGrid = getLayer('ED Grid');
    var lContent = getLayer('ED Content');
    var lFolios = getLayer('ED Folios');
    var lNotes = getLayer('ED Notes');
    lNotes.printable = false;
    lNotes.visible = true;

    // Color swatches (CMYK when printReady, else RGB)
    var cKeys = ['paper', 'ink', 'accent', 'muted', 'surface', 'rule', 'darkPaper', 'darkInk'];
    for (var ci = 0; ci < cKeys.length; ci++) {
      var ck = cKeys[ci];
      var rgbVal = hexToRgb(p.colors[ck]);
      colors[ck] = doc.colors.add({
        name: 'ED ' + ck,
        model: ColorModel.PROCESS,
        space: isPrint ? ColorSpace.CMYK : ColorSpace.RGB,
        colorValue: isPrint ? rgbToCmyk(rgbVal) : rgbVal
      });
    }

    var fDisplay = resolveFont('display', p.typography.display);
    var fBody = resolveFont('body', p.typography.body);
    var fMono = resolveFont('mono', p.typography.mono);

    // Paragraph styles (light + dark) scaled with ST
    makeStyle('Display', Math.round(46 * ST), Math.round(50 * ST), 'ink', fDisplay, -15);
    makeStyle('DisplayXL', Math.round(68 * ST), Math.round(68 * ST), 'accent', fDisplay, -20);
    makeStyle('Title', Math.round(30 * ST), Math.round(34 * ST), 'ink', fDisplay, -10);
    makeStyle('Subtitle', Math.round(16 * ST), Math.round(22 * ST), 'muted', fBody);
    makeStyle('Body', Math.round(13.5 * ST), Math.round(20 * ST), 'ink', fBody);
    makeStyle('BodyLg', Math.round(16 * ST), Math.round(24 * ST), 'ink', fBody);
    makeStyle('CardTitle', Math.round(14.5 * ST), Math.round(19 * ST), 'ink', fDisplay);
    makeStyle('Kicker', Math.round(9 * ST), Math.round(12 * ST), 'accent', fMono, 90, null, true);
    makeStyle('Caption', Math.round(9.5 * ST), Math.round(13 * ST), 'muted', fBody);
    makeStyle('Folio', Math.round(8.5 * ST), Math.round(11 * ST), 'muted', fMono, 40);
    makeStyle('Stat', Math.round(38 * ST), Math.round(40 * ST), 'accent', fDisplay, -15);
    makeStyle('Quote', Math.round(25 * ST), Math.round(34 * ST), 'ink', fDisplay, -5);
    makeStyle('AccentLabel', Math.round(10 * ST), Math.round(13 * ST), 'accent', fMono, 60, null, true);
    makeStyle('NumRight', Math.round(11 * ST), Math.round(15 * ST), 'ink', fMono, 0, Justification.RIGHT_ALIGN);
    makeStyle('CenterMuted', Math.round(9.5 * ST), Math.round(13 * ST), 'muted', fMono, 80, Justification.CENTER_ALIGN, true);
    makeStyle('ActionNum', Math.round(11 * ST), Math.round(15 * ST), 'accent', fMono, 40);
    makeStyle('LabelRight', Math.round(9.5 * ST), Math.round(13 * ST), 'muted', fMono, 60, Justification.RIGHT_ALIGN, true);
    makeStyle('AccentRight', Math.round(10 * ST), Math.round(13 * ST), 'accent', fMono, 60, Justification.RIGHT_ALIGN, true);
    makeStyle('TableHead', Math.round(10 * ST), Math.round(14 * ST), 'ink', fDisplay, 20);
    makeStyle('TableCell', Math.round(11.5 * ST), Math.round(16 * ST), 'ink', fBody);

    makeStyle('Display-Dark', Math.round(46 * ST), Math.round(50 * ST), 'darkInk', fDisplay, -15);
    makeStyle('Title-Dark', Math.round(30 * ST), Math.round(34 * ST), 'darkInk', fDisplay, -10);
    makeStyle('Subtitle-Dark', Math.round(16 * ST), Math.round(22 * ST), 'darkInk', fBody);
    makeStyle('Body-Dark', Math.round(13.5 * ST), Math.round(20 * ST), 'darkInk', fBody);
    makeStyle('BodyLg-Dark', Math.round(16 * ST), Math.round(24 * ST), 'darkInk', fBody);
    makeStyle('Quote-Dark', Math.round(25 * ST), Math.round(34 * ST), 'darkInk', fDisplay, -5);
    makeStyle('Kicker-Dark', Math.round(9 * ST), Math.round(12 * ST), 'accent', fMono, 90, null, true);
    makeStyle('Caption-Dark', Math.round(9.5 * ST), Math.round(13 * ST), 'darkInk', fBody);
    makeStyle('Folio-Dark', Math.round(8.5 * ST), Math.round(11 * ST), 'darkInk', fMono, 40);
    makeStyle('NumRight-Dark', Math.round(11 * ST), Math.round(15 * ST), 'darkInk', fMono, 0, Justification.RIGHT_ALIGN);
    makeStyle('CardTitle-Dark', Math.round(14.5 * ST), Math.round(19 * ST), 'darkInk', fDisplay);
    makeStyle('Stat-Dark', Math.round(38 * ST), Math.round(40 * ST), 'accent', fDisplay, -15);

    // Inline character styles
    makeCharStyle('Bold', null, fDisplay);
    makeCharStyle('Accent', 'accent', fDisplay);
    makeCharStyle('Bold-Dark', 'darkInk', fDisplay);
    makeCharStyle('Accent-Dark', 'accent', fDisplay);

    var total = p.slides.length;
    var deckTitle = p.title || '';

    // Native Master Pages (Parent Pages): A-Light & B-Dark
    var mLight = doc.masterSpreads[0];
    var mDark = null;
    try { mLight.namePrefix = 'A'; mLight.baseName = 'Light'; } catch (eML) {}
    try {
      mDark = doc.masterSpreads.add(1);
      try { mDark.namePrefix = 'B'; mDark.baseName = 'Dark'; } catch (eMN1) {}
    } catch (eMD1) {
      try {
        mDark = doc.masterSpreads.add();
        try { mDark.namePrefix = 'B'; mDark.baseName = 'Dark'; } catch (eMN2) {}
      } catch (eMD2) {
        mDark = null;
        issues.push('Could not create Parent Page B-Dark: ' + eMD2);
      }
    }

    function populateMaster(mSpread, darkM) {
      if (!mSpread || !mSpread.isValid) return;
      var mp = mSpread.pages[0];
      rect(mp, lBg, [-bleed, -bleed, H + bleed, W + bleed], darkM ? 'darkPaper' : 'paper');
      rect(mp, lGrid, [M - 16 * SY, M, M - 15.2 * SY, W - M], darkM ? 'muted' : 'rule');
      rect(mp, lGrid, [M - 16 * SY, M, M - 13.5 * SY, M + 40 * SX], 'accent');
      var rLabel = deckTitle || p.theme;
      if (p.footer) rLabel += '  ·  ' + p.footer;
      var htf = mp.textFrames.add(lFolios);
      htf.geometricBounds = [M - 30 * SY, M, M - 18 * SY, W - M - 90];
      htf.contents = rLabel;
      htf.parentStory.paragraphs.everyItem().appliedParagraphStyle = styles[darkM ? 'Folio-Dark' : 'Folio'];
      if (p.logo && (p.logo.placement === 'master' || p.logo.placement === 'both')) {
        placeLogo(mp, lFolios, W - M - 72, M - 34 * SY, 72, 16);
      }
      var ftf = mp.textFrames.add(lFolios);
      ftf.geometricBounds = [H - M + 16 * SY, W - M - 76, H - M + 30 * SY, W - M];
      ftf.insertionPoints[0].contents = SpecialCharacters.AUTO_PAGE_NUMBER;
      ftf.insertionPoints[-1].contents = ' / ' + pad2(total);
      ftf.parentStory.paragraphs.everyItem().appliedParagraphStyle = styles[darkM ? 'Folio-Dark' : 'Folio'];
      try { ftf.parentStory.paragraphs.everyItem().justification = Justification.RIGHT_ALIGN; } catch (eJ) {}
    }

    populateMaster(mLight, false);
    populateMaster(mDark, true);

    var si, j, pg, s, isDark, bgKey, fgStyle, titleStyle, subStyle, bodyStyle, bodyLgStyle, kickerStyle, capStyle, folioStyle, quoteStyle, cardTitleStyle, numRightStyle;

    for (si = 0; si < total; si++) {
      s = p.slides[si];
      pg = si === 0 ? doc.pages[0] : doc.pages.add(LocationOptions.AT_END);
      pg.marginPreferences.properties = { top: M, left: M, bottom: M, right: M, columnCount: p.dimensions.columns || 12, columnGutter: G };

      isDark = s.dark === true;
      bgKey = isDark ? 'darkPaper' : 'paper';
      titleStyle = isDark ? 'Title-Dark' : 'Title';
      fgStyle = isDark ? 'Display-Dark' : 'Display';
      subStyle = isDark ? 'Subtitle-Dark' : 'Subtitle';
      bodyStyle = isDark ? 'Body-Dark' : 'Body';
      bodyLgStyle = isDark ? 'BodyLg-Dark' : 'BodyLg';
      kickerStyle = isDark ? 'Kicker-Dark' : 'Kicker';
      capStyle = isDark ? 'Caption-Dark' : 'Caption';
      folioStyle = isDark ? 'Folio-Dark' : 'Folio';
      quoteStyle = isDark ? 'Quote-Dark' : 'Quote';
      cardTitleStyle = isDark ? 'CardTitle-Dark' : 'CardTitle';
      numRightStyle = isDark ? 'NumRight-Dark' : 'NumRight';

      var pageNum = si + 1;
      var pTag = 'ED:p' + pad2(pageNum) + ':';
      var cardBgKey = isDark ? 'darkPaper' : 'surface';
      var ruleKey = isDark ? 'muted' : 'rule';
      var hideChrome = s.kind === 'cover' || (s.kind === 'image' && s.layout === 'full-bleed');

      if (hideChrome) {
        try { pg.appliedMaster = NothingEnum.NOTHING; } catch (eNM) {}
        rect(pg, lBg, [-bleed, -bleed, H + bleed, W + bleed], bgKey, null, 0, pTag + 'bg');
      } else {
        if (isDark && (!mDark || !mDark.isValid)) {
          try { pg.appliedMaster = NothingEnum.NOTHING; } catch (eNM2) {}
          rect(pg, lBg, [-bleed, -bleed, H + bleed, W + bleed], bgKey, null, 0, pTag + 'bg');
        } else {
          try { pg.appliedMaster = isDark ? mDark : mLight; } catch (eAM) {
            rect(pg, lBg, [-bleed, -bleed, H + bleed, W + bleed], bgKey, null, 0, pTag + 'bg');
          }
        }
        if (s.source && s.kind !== 'quote') {
          addText(pg, lFolios, [H - M + 16 * SY, M, H - M + 30 * SY, W - M - 86], 'Source: ' + s.source, capStyle, pageNum, null, pTag + 'source');
        }
      }

      var headerTop = M + 4 * SY;
      var contentTop = M + 104 * SY;
      var contentBottom = H - M - 12 * SY;
      var contentH = contentBottom - contentTop;

      if (s.kind === 'cover') {
        var hasCoverImg = Boolean(s.image);
        var coverRight = hasCoverImg ? Math.round(W * 0.56) : W - M;
        rect(pg, lGrid, [M, M, M + 5 * ST, M + 68 * SX], 'accent');
        addText(pg, lContent, [M + 18 * SY, M, M + 34 * SY, coverRight], s.kicker || 'EDITORIAL PRESENTATION', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [M + 58 * SY, M, H * 0.56, coverRight], s.title, fgStyle, pageNum, VerticalJustification.TOP_ALIGN, pTag + 'title');
        rect(pg, lGrid, [H * 0.60, M, H * 0.60 + 1.2, coverRight - 40], ruleKey);
        if (s.body) addText(pg, lContent, [H * 0.635, M, H - M - 48 * SY, coverRight - 20], s.body, subStyle, pageNum, null, pTag + 'body');
        if (s.meta) addText(pg, lFolios, [H - M - 24 * SY, M, H - M, coverRight], s.meta, folioStyle, pageNum, null, pTag + 'meta');
        if (hasCoverImg) {
          placeGraphic(pg, lContent, [-bleed, Math.round(W * 0.60), H + bleed, W + bleed], s.image, pageNum, true, 'surface', 'rule', 'CenterMuted', pTag + 'img0');
        } else {
          rect(pg, lGrid, [M, W - M - 1, H - M, W - M], ruleKey);
        }
        if (p.logo && (p.logo.placement === 'cover' || p.logo.placement === 'both' || !p.logo.placement)) {
          placeLogo(pg, lFolios, W - M - 110, H - M - 38, 100, 32);
        }
      } else if (s.kind === 'section') {
        var secNum = s.number || pad2(pageNum);
        rect(pg, lGrid, [M + 26 * SY, M, M + 31 * SY, M + 64 * SX], 'accent');
        addText(pg, lContent, [H * 0.20, M, H * 0.42, M + 220 * SX], secNum, 'DisplayXL', pageNum, null, pTag + 'number');
        rect(pg, lGrid, [H * 0.44, M, H * 0.44 + 1, W - M - 120 * SX], isDark ? 'accent' : 'rule');
        addText(pg, lContent, [H * 0.49, M, H * 0.72, W - M - 80 * SX], s.title, fgStyle, pageNum, null, pTag + 'title');
        if (s.body) addText(pg, lContent, [H * 0.74, M, H - M - 16 * SY, W - M - 140 * SX], s.body, subStyle, pageNum, null, pTag + 'body');
      } else if (s.kind === 'quote') {
        var qText = s.quote || s.title;
        var qLeft = M + 48 * SX;
        var qRight = W - M - 48 * SX;
        addText(pg, lGrid, [H * 0.14, qLeft - 14, H * 0.34, qLeft + 90], '\u201C', 'DisplayXL', pageNum);
        addText(pg, lContent, [H * 0.28, qLeft, H * 0.66, qRight], qText, quoteStyle, pageNum, VerticalJustification.CENTER_ALIGN, pTag + 'quote');
        rect(pg, lGrid, [H * 0.70, qLeft, H * 0.70 + 1.5, qLeft + 64], 'accent');
        if (s.source) addText(pg, lContent, [H * 0.73, qLeft, H * 0.79, qRight], s.source, cardTitleStyle, pageNum, null, pTag + 'source');
        if (s.meta) addText(pg, lContent, [H * 0.79, qLeft, H * 0.85, qRight], s.meta, capStyle, pageNum, null, pTag + 'meta');
      } else if (s.kind === 'statement') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'THESIS', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 98 * SY, W - M - 24], s.title, titleStyle, pageNum, null, pTag + 'title');
        rect(pg, lGrid, [contentTop + 4 * SY, M, contentTop + 7.5 * SY, M + 80 * SX], 'accent');
        if (s.callout) {
          var bodyRight = M + CW * 0.63;
          addText(pg, lContent, [contentTop + 28 * SY, M, contentBottom - 8 * SY, bodyRight], s.body || '', bodyLgStyle, pageNum, null, pTag + 'body');
          var cLeft = bodyRight + 28 * SX;
          rect(pg, lGrid, [contentTop + 12 * SY, cLeft, contentBottom - 16 * SY, W - M], cardBgKey, isDark ? 'accent' : null, isDark ? 0.75 : 0);
          rect(pg, lGrid, [contentTop + 12 * SY, cLeft, contentTop + 16 * SY, W - M], 'accent');
          addText(pg, lContent, [contentTop + 34 * SY, cLeft + 22, contentTop + 50 * SY, W - M - 22], 'KEY IDEA', 'AccentLabel', pageNum);
          addText(pg, lContent, [contentTop + 58 * SY, cLeft + 22, contentBottom - 34 * SY, W - M - 22], s.callout, cardTitleStyle, pageNum, null, pTag + 'callout');
        } else {
          addText(pg, lContent, [contentTop + 28 * SY, M, contentBottom - 8 * SY, M + CW * 0.82], s.body || '', bodyLgStyle, pageNum, null, pTag + 'body');
        }
      } else if (s.kind === 'metrics') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'KEY METRICS', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var mItems = s.items || [], mCount = mItems.length;
        var mCardW = (CW - G * (mCount - 1)) / mCount;
        var mTop = contentTop + 16 * SY;
        var mBottom = s.body ? contentBottom - 62 * SY : contentBottom - 36 * SY;
        for (j = 0; j < mCount; j++) {
          var mi = mItems[j], mx = M + j * (mCardW + G);
          rect(pg, lGrid, [mTop, mx, mBottom, mx + mCardW], cardBgKey, isDark ? 'accent' : null, isDark ? 0.5 : 0);
          rect(pg, lGrid, [mTop, mx, mTop + 4 * SY, mx + mCardW], j === 0 ? 'accent' : 'rule');
          addText(pg, lContent, [mTop + 28 * SY, mx + 20, mTop + 82 * SY, mx + mCardW - 20], String(mi.value) + (mi.unit ? ' ' + mi.unit : ''), isDark ? 'Stat-Dark' : 'Stat', pageNum, null, pTag + 'metric-' + j);
          rect(pg, lGrid, [mTop + 92 * SY, mx + 20, mTop + 93 * SY, mx + mCardW - 20], ruleKey);
          addText(pg, lContent, [mTop + 106 * SY, mx + 20, mTop + 148 * SY, mx + mCardW - 20], mi.label, cardTitleStyle, pageNum);
          if (mi.detail) addText(pg, lContent, [mTop + 150 * SY, mx + 20, mBottom - 18 * SY, mx + mCardW - 20], mi.detail, capStyle, pageNum);
        }
        if (s.body) addText(pg, lContent, [mBottom + 16 * SY, M, contentBottom - 2 * SY, W - M], s.body, bodyStyle, pageNum, null, pTag + 'body');
      } else if (s.kind === 'evidence') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'EVIDENCE', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var vals = s.values || [], maxV = 0, sumV = 0;
        for (j = 0; j < vals.length; j++) { if (vals[j].value > maxV) maxV = vals[j].value; sumV += vals[j].value; }
        var ct = s.chartType || 'bar';
        var chTop = contentTop + 16 * SY;
        var chBot = s.body ? contentBottom - 62 * SY : contentBottom - 16 * SY;
        var chH = chBot - chTop;

        if (ct === 'line') {
          var lX0 = M + 36, lX1 = W - M - 24, lY0 = chTop + 24 * SY, lY1 = chBot - 36 * SY;
          gLine(pg, lGrid, [lX0, lY1], [lX1, lY1], isDark ? 'darkInk' : 'ink', 1.1);
          gLine(pg, lGrid, [lX0, lY0], [lX0, lY1], isDark ? 'darkInk' : 'ink', 1.1);
          var prevPt = null;
          for (j = 0; j < vals.length; j++) {
            var lv = vals[j];
            var lx = vals.length > 1 ? lX0 + ((lX1 - lX0 - 88) * j) / (vals.length - 1) + 44 : (lX0 + lX1) / 2;
            var ly = lY1 - (maxV > 0 ? (lv.value / maxV) * (lY1 - lY0 - 20) : 0);
            var curPt = [lx, ly];
            if (prevPt) gLine(pg, lContent, prevPt, curPt, 'accent', 2.0);
            var isPeakL = lv.value === maxV || lv.highlight === true;
            var nrL = isPeakL ? 7 : 5;
            oval(pg, lContent, [ly - nrL, lx - nrL, ly + nrL, lx + nrL], isPeakL ? 'accent' : (isDark ? 'darkInk' : 'ink'));
            addText(pg, lContent, [ly - 24, lx - 32, ly - 8, lx + 32], String(lv.value) + (s.unit ? ' ' + s.unit : ''), isPeakL ? 'AccentLabel' : 'CenterMuted', pageNum);
            addText(pg, lContent, [lY1 + 8, lx - 48, lY1 + 28, lx + 48], lv.label, 'CenterMuted', pageNum);
            prevPt = curPt;
          }
        } else if (ct === 'stacked') {
          var stBarY = chTop + chH * 0.24;
          var stBarH = Math.min(62 * SY, chH * 0.28);
          var curX = M;
          var segColors = ['accent', isDark ? 'darkInk' : 'ink', 'muted', 'rule', 'surface'];
          for (j = 0; j < vals.length; j++) {
            var sv = vals[j];
            var segW = sumV > 0 ? (sv.value / sumV) * CW : 0;
            if (segW > 2) rect(pg, lContent, [stBarY, curX, stBarY + stBarH, curX + segW - 2], segColors[j % segColors.length]);
            curX += segW;
          }
          // Legend row underneath
          var lgW = CW / Math.max(vals.length, 1);
          for (j = 0; j < vals.length; j++) {
            var lvx = M + j * lgW;
            var lvy = stBarY + stBarH + 28 * SY;
            rect(pg, lContent, [lvy + 2, lvx, lvy + 14, lvx + 12], segColors[j % segColors.length]);
            var pct = sumV > 0 ? Math.round((vals[j].value / sumV) * 100) : 0;
            addText(pg, lContent, [lvy, lvx + 18, lvy + 22, lvx + lgW - 8], vals[j].label, cardTitleStyle, pageNum);
            addText(pg, lContent, [lvy + 24, lvx + 18, lvy + 46, lvx + lgW - 8], String(vals[j].value) + (s.unit ? ' ' + s.unit : '') + ' (' + pct + ' %)', capStyle, pageNum);
          }
        } else if (ct === 'funnel') {
          var fRowH = Math.min(54 * SY, chH / Math.max(vals.length, 1));
          var fAreaL = M + CW * 0.22, fAreaW = CW * 0.56;
          for (j = 0; j < vals.length; j++) {
            var fv = vals[j], fry = chTop + j * fRowH;
            var fRatio = maxV > 0 ? Math.max(0.14, fv.value / maxV) : 0.2;
            var fw = fAreaW * fRatio;
            var fx = fAreaL + (fAreaW - fw) / 2;
            rect(pg, lContent, [fry + 5, fx, fry + fRowH - 5, fx + fw], j === 0 || fv.highlight ? 'accent' : (isDark ? 'darkInk' : 'ink'));
            addText(pg, lContent, [fry + 2, M, fry + fRowH - 2, fAreaL - 14], fv.label, cardTitleStyle, pageNum, VerticalJustification.CENTER_ALIGN);
            var fPct = maxV > 0 ? Math.round((fv.value / maxV) * 100) : 0;
            addText(pg, lContent, [fry + 2, fAreaL + fAreaW + 14, fry + fRowH - 2, W - M], String(fv.value) + (s.unit ? ' ' + s.unit : '') + '  (' + fPct + ' %)', numRightStyle, pageNum, VerticalJustification.CENTER_ALIGN);
          }
        } else if (ct === 'donut' && opts.generatedSvgs && opts.generatedSvgs[si]) {
          var dSize = Math.min(chH - 8, CW * 0.40);
          placeGraphic(pg, lContent, [chTop + (chH - dSize) / 2, M + 20, chTop + (chH + dSize) / 2, M + 20 + dSize], opts.generatedSvgs[si], pageNum, true, 'surface', 'rule', 'CenterMuted', pTag + 'donut');
          var dLegL = M + dSize + 64;
          var dStep = Math.min(48 * SY, chH / Math.max(vals.length, 1));
          var dColors = ['accent', isDark ? 'darkInk' : 'ink', 'muted', 'rule'];
          for (j = 0; j < vals.length; j++) {
            var dy = chTop + 14 * SY + j * dStep;
            var dPct = sumV > 0 ? Math.round((vals[j].value / sumV) * 100) : 0;
            oval(pg, lContent, [dy + 4, dLegL, dy + 16, dLegL + 12], vals[j].highlight || vals[j].value === maxV ? 'accent' : dColors[j % dColors.length]);
            addText(pg, lContent, [dy, dLegL + 22, dy + 24, W - M - 88], vals[j].label, cardTitleStyle, pageNum);
            addText(pg, lContent, [dy, W - M - 84, dy + 24, W - M], dPct + ' %', numRightStyle, pageNum);
          }
        } else {
          // Default horizontal bar chart
          var rowH = Math.min(54 * SY, chH / Math.max(vals.length, 1));
          var labelW = CW * 0.27, valW = 92;
          var trackLeft = M + labelW + 14, trackW = CW - labelW - valW - 28;
          var barH = Math.max(16 * SY, Math.min(26 * SY, rowH * 0.50));
          for (j = 0; j < vals.length; j++) {
            var v = vals[j], ry = chTop + j * rowH, by = ry + (rowH - barH) / 2;
            var isPeak = v.value === maxV || v.highlight === true;
            addText(pg, lContent, [ry + 2, M, ry + rowH - 2, M + labelW], v.label, isPeak ? cardTitleStyle : bodyStyle, pageNum, VerticalJustification.CENTER_ALIGN);
            rect(pg, lGrid, [by, trackLeft, by + barH, trackLeft + trackW], isDark ? 'muted' : 'surface');
            if (v.value > 0 && maxV > 0) rect(pg, lContent, [by, trackLeft, by + barH, trackLeft + Math.max(4, trackW * (v.value / maxV))], isPeak ? 'accent' : (isDark ? 'darkInk' : 'ink'));
            addText(pg, lContent, [ry + 2, trackLeft + trackW + 12, ry + rowH - 2, W - M], String(v.value) + (s.unit ? ' ' + s.unit : ''), numRightStyle, pageNum, VerticalJustification.CENTER_ALIGN);
          }
        }
        if (s.body) {
          rect(pg, lGrid, [chBot + 8 * SY, M, chBot + 9 * SY, W - M], ruleKey);
          addText(pg, lContent, [chBot + 18 * SY, M, contentBottom, W - M], s.body, bodyStyle, pageNum, null, pTag + 'body');
        }
      } else if (s.kind === 'comparison') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'COMPARISON', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var cols = s.columns || [], cCount = cols.length;
        var colW = (CW - G * (cCount - 1)) / cCount;
        var cTop = contentTop + 14 * SY, cBottom = contentBottom - 10 * SY;
        for (j = 0; j < cCount; j++) {
          var col = cols[j], cx = M + j * (colW + G), hi = col.highlight === true;
          rect(pg, lGrid, [cTop, cx, cBottom, cx + colW], cardBgKey, hi ? 'accent' : (isDark ? 'muted' : 'rule'), hi ? 1.25 : 0.5);
          rect(pg, lGrid, [cTop, cx, cTop + 5 * SY, cx + colW], hi ? 'accent' : (isDark ? 'darkInk' : 'ink'));
          addText(pg, lContent, [cTop + 20 * SY, cx + 22, cTop + 36 * SY, cx + colW - 22], pad2(j + 1) + (hi ? '  \u2022  RECOMMENDED' : ''), 'AccentLabel', pageNum);
          addText(pg, lContent, [cTop + 42 * SY, cx + 22, cTop + 86 * SY, cx + colW - 22], col.title, cardTitleStyle, pageNum);
          rect(pg, lGrid, [cTop + 90 * SY, cx + 22, cTop + 91 * SY, cx + colW - 22], ruleKey);
          addText(pg, lContent, [cTop + 104 * SY, cx + 22, cBottom - 20 * SY, cx + colW - 22], col.bullets && col.bullets.length ? bulletsToText(col.bullets) : (col.text || ''), bodyStyle, pageNum, null, pTag + 'col-' + j);
        }
      } else if (s.kind === 'table') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'TABLE', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var headers = s.headers || [], rows = s.rows || [];
        var tTop = contentTop + 12 * SY, tBot = s.body ? contentBottom - 54 * SY : contentBottom - 16 * SY;
        var tFrame = pg.textFrames.add(lContent);
        tFrame.geometricBounds = [tTop, M, tBot, W - M];
        tFrame.label = pTag + 'table';
        var tbl = tFrame.tables.add({ bodyRowCount: rows.length, columnCount: headers.length, headerRowCount: 1 });
        tbl.width = CW;
        var colWEach = CW / headers.length;
        for (j = 0; j < headers.length; j++) {
          tbl.columns[j].width = colWEach;
          var hCell = tbl.rows[0].cells[j];
          hCell.contents = String(headers[j]);
          hCell.fillColor = (s.highlightCol === j) ? colors['accent'] : colors['surface'];
          hCell.topInset = 10; hCell.bottomInset = 10; hCell.leftInset = 12; hCell.rightInset = 12;
          hCell.leftEdgeStrokeWeight = 0; hCell.rightEdgeStrokeWeight = 0;
          hCell.topEdgeStrokeColor = colors['ink']; hCell.topEdgeStrokeWeight = 1.25;
          hCell.bottomEdgeStrokeColor = colors['ink']; hCell.bottomEdgeStrokeWeight = 1;
          var hp = hCell.texts[0].paragraphs.everyItem();
          hp.appliedParagraphStyle = styles['TableHead'];
          if (s.highlightCol === j) hp.fillColor = colors['paper'];
        }
        for (var rr = 0; rr < rows.length; rr++) {
          for (j = 0; j < headers.length; j++) {
            var bCell = tbl.rows[rr + 1].cells[j];
            bCell.contents = String(rows[rr][j] === undefined ? '' : rows[rr][j]);
            bCell.fillColor = (s.highlightCol === j) ? colors['surface'] : doc.swatches.itemByName('None');
            bCell.topInset = 9; bCell.bottomInset = 9; bCell.leftInset = 12; bCell.rightInset = 12;
            bCell.leftEdgeStrokeWeight = 0; bCell.rightEdgeStrokeWeight = 0;
            bCell.topEdgeStrokeWeight = 0;
            bCell.bottomEdgeStrokeColor = colors['rule']; bCell.bottomEdgeStrokeWeight = 0.6;
            bCell.texts[0].paragraphs.everyItem().appliedParagraphStyle = styles['TableCell'];
          }
        }
        if (s.body) addText(pg, lContent, [tBot + 12 * SY, M, contentBottom, W - M], s.body, capStyle, pageNum, null, pTag + 'body');
      } else if (s.kind === 'gallery') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'GALLERY', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var gImgs = s.images || [], gLay = s.layout || 'diptych';
        var gTop = contentTop + 10 * SY, gBot = contentBottom - 8 * SY;
        if (gLay === 'grid-2x2') {
          var gw = (CW - G) / 2, gh = (gBot - gTop - G) / 2;
          for (j = 0; j < 4; j++) {
            var gi = Math.floor(j / 2), gj = j % 2;
            var gx = M + gj * (gw + G), gy = gTop + gi * (gh + G);
            var im4 = gImgs[j] || {};
            var capH4 = im4.caption ? 22 : 0;
            placeGraphic(pg, lContent, [gy, gx, gy + gh - capH4, gx + gw], im4.path, pageNum, true, cardBgKey, ruleKey, 'CenterMuted', pTag + 'img-' + j);
            if (im4.caption) addText(pg, lContent, [gy + gh - capH4 + 4, gx, gy + gh, gx + gw], im4.caption, capStyle, pageNum);
          }
        } else {
          var dw = (CW - G) / 2, dh = gBot - gTop - 28;
          for (j = 0; j < 2; j++) {
            var dx = M + j * (dw + G), im2 = gImgs[j] || {};
            placeGraphic(pg, lContent, [gTop, dx, gTop + dh, dx + dw], im2.path, pageNum, true, cardBgKey, ruleKey, 'CenterMuted', pTag + 'img-' + j);
            if (im2.caption) addText(pg, lContent, [gTop + dh + 8, dx, gBot, dx + dw], im2.caption, capStyle, pageNum);
          }
        }
      } else if (s.kind === 'modular') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'MODULAR LAYOUT', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var parts = String(s.grid || '6+6').split('+');
        var spans = [];
        for (j = 0; j < parts.length; j++) spans.push(Number(parts[j]));
        var modTop = contentTop + 12 * SY, modBot = contentBottom - 10 * SY;
        var modX = M, colUnit = (CW - G * (spans.length - 1)) / 12;
        var bks = s.blocks || [];
        for (j = 0; j < bks.length && j < spans.length; j++) {
          var bk = bks[j], bw = colUnit * spans[j];
          var blTag = pTag + 'block-' + j;
          if (bk.type === 'kpi') {
            rect(pg, lGrid, [modTop, modX, modBot, modX + bw], cardBgKey);
            rect(pg, lGrid, [modTop, modX, modTop + 4 * SY, modX + bw], 'accent');
            addText(pg, lContent, [modTop + 28 * SY, modX + 20, modTop + 86 * SY, modX + bw - 20], String(bk.value || '') + (bk.unit ? ' ' + bk.unit : ''), isDark ? 'Stat-Dark' : 'Stat', pageNum, null, blTag);
            rect(pg, lGrid, [modTop + 96 * SY, modX + 20, modTop + 97 * SY, modX + bw - 20], ruleKey);
            addText(pg, lContent, [modTop + 110 * SY, modX + 20, modTop + 150 * SY, modX + bw - 20], bk.label || '', cardTitleStyle, pageNum);
            if (bk.detail) addText(pg, lContent, [modTop + 154 * SY, modX + 20, modBot - 18, modX + bw - 20], bk.detail, capStyle, pageNum);
          } else if (bk.type === 'callout') {
            var callDark = bk.dark !== undefined ? (bk.dark === true) : !isDark;
            var callTitle = bk.title || '';
            var callBody = bk.body || bk.text || '';
            rect(pg, lGrid, [modTop, modX, modBot, modX + bw], callDark ? 'darkPaper' : 'surface');
            rect(pg, lGrid, [modTop, modX, modTop + 4 * SY, modX + bw], 'accent');
            addText(pg, lContent, [modTop + 24 * SY, modX + 22, modTop + 40 * SY, modX + bw - 22], bk.kicker || 'KEY NOTE', callDark ? 'Kicker-Dark' : 'Kicker', pageNum);
            if (callTitle && callBody) {
              addText(pg, lContent, [modTop + 46 * SY, modX + 22, modTop + 92 * SY, modX + bw - 22], callTitle, callDark ? 'CardTitle-Dark' : 'CardTitle', pageNum, null, blTag + '-title');
              addText(pg, lContent, [modTop + 96 * SY, modX + 22, modBot - 22, modX + bw - 22], callBody, callDark ? 'Body-Dark' : 'Body', pageNum, null, blTag);
            } else {
              addText(pg, lContent, [modTop + 48 * SY, modX + 22, modBot - 22, modX + bw - 22], callBody || callTitle, callDark ? 'CardTitle-Dark' : 'CardTitle', pageNum, null, blTag);
            }
          } else if (bk.type === 'image') {
            placeGraphic(pg, lContent, [modTop, modX, modBot, modX + bw], bk.path, pageNum, true, cardBgKey, ruleKey, 'CenterMuted', blTag);
          } else if (bk.type === 'chart' && bk.values instanceof Array) {
            var bMax = 0;
            for (var bv = 0; bv < bk.values.length; bv++) if (bk.values[bv].value > bMax) bMax = bk.values[bv].value;
            if (bk.title) addText(pg, lContent, [modTop + 4, modX, modTop + 28, modX + bw], bk.title, cardTitleStyle, pageNum);
            var bStart = modTop + (bk.title ? 40 : 12);
            var bRow = Math.min(48 * SY, (modBot - bStart) / Math.max(bk.values.length, 1));
            for (bv = 0; bv < bk.values.length; bv++) {
              var itV = bk.values[bv], bry = bStart + bv * bRow;
              addText(pg, lContent, [bry, modX, bry + 16, modX + bw - 60], itV.label, capStyle, pageNum);
              addText(pg, lContent, [bry, modX + bw - 58, bry + 16, modX + bw], String(itV.value) + (bk.unit ? ' ' + bk.unit : ''), numRightStyle, pageNum);
              rect(pg, lGrid, [bry + 18, modX, bry + 30, modX + bw], isDark ? 'muted' : 'surface');
              if (bMax > 0 && itV.value > 0) rect(pg, lContent, [bry + 18, modX, bry + 30, modX + Math.max(3, bw * (itV.value / bMax))], itV.value === bMax || itV.highlight ? 'accent' : (isDark ? 'darkInk' : 'ink'));
            }
          } else {
            if (bk.title) addText(pg, lContent, [modTop + 4, modX, modTop + 34, modX + bw], bk.title, cardTitleStyle, pageNum);
            addText(pg, lContent, [modTop + (bk.title ? 40 : 4), modX, modBot - 8, modX + bw], bk.body || bk.text || '', bodyStyle, pageNum, null, blTag);
          }
          modX += bw + G;
        }
      } else if (s.kind === 'timeline') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'TIMELINE', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var tItems = s.items || [], tCount = tItems.length;
        var slotW = (CW - G * (tCount - 1)) / tCount;
        var railY = contentTop + contentH * 0.30, nodeSize = 16 * ST;
        rect(pg, lGrid, [railY - 1.2, M + nodeSize / 2, railY + 1.2, M + (tCount - 1) * (slotW + G) + nodeSize / 2], ruleKey);
        for (j = 0; j < tCount; j++) {
          var ti = tItems[j], tx = M + j * (slotW + G);
          addText(pg, lContent, [railY - 46 * SY, tx, railY - 18 * SY, tx + slotW], ti.phase || ti.date || ('Phase ' + (j + 1)), 'AccentLabel', pageNum);
          oval(pg, lContent, [railY - nodeSize / 2, tx, railY + nodeSize / 2, tx + nodeSize], j === 0 ? 'accent' : bgKey, 'accent', 2.2);
          addText(pg, lContent, [railY + 26 * SY, tx, railY + 72 * SY, tx + slotW], ti.title, cardTitleStyle, pageNum);
          if (ti.text) addText(pg, lContent, [railY + 76 * SY, tx, contentBottom - 16 * SY, tx + slotW], ti.text, bodyStyle, pageNum);
        }
      } else if (s.kind === 'process') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'PROCESS', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var steps = s.steps || [], stCount = steps.length, gapP = 22 * SX;
        var stW = (CW - gapP * (stCount - 1)) / stCount;
        var stTop = contentTop + 20 * SY, stBottom = contentBottom - 20 * SY;
        for (j = 0; j < stCount; j++) {
          var st = steps[j], sx = M + j * (stW + gapP);
          rect(pg, lGrid, [stTop, sx, stBottom, sx + stW], cardBgKey, isDark ? 'muted' : 'rule', 0.5);
          rect(pg, lContent, [stTop + 18 * SY, sx + 18, stTop + 44 * SY, sx + 54], 'accent');
          var badgeTxt = addText(pg, lContent, [stTop + 22 * SY, sx + 18, stTop + 42 * SY, sx + 54], st.step || pad2(j + 1), 'CenterMuted', pageNum);
          if (badgeTxt) { try { badgeTxt.parentStory.paragraphs.everyItem().fillColor = colors['paper']; } catch (eB) {} }
          addText(pg, lContent, [stTop + 62 * SY, sx + 18, stTop + 114 * SY, sx + stW - 18], st.title, cardTitleStyle, pageNum);
          rect(pg, lGrid, [stTop + 118 * SY, sx + 18, stTop + 119 * SY, sx + stW - 18], ruleKey);
          if (st.text) addText(pg, lContent, [stTop + 132 * SY, sx + 18, stBottom - 18 * SY, sx + stW - 18], st.text, bodyStyle, pageNum);
          if (j < stCount - 1) rect(pg, lGrid, [(stTop + stBottom) / 2 - 1.2, sx + stW + 3, (stTop + stBottom) / 2 + 1.2, sx + stW + gapP - 3], 'accent');
        }
      } else if (s.kind === 'matrix') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || '2\u00D72 MATRIX', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var qTop = contentTop + 12 * SY, qBottom = s.xAxis ? contentBottom - 26 * SY : contentBottom - 8 * SY;
        var qLeft = s.yAxis ? M + 28 : M, qRight = W - M, qGap = 14;
        var qW = (qRight - qLeft - qGap) / 2, qH = (qBottom - qTop - qGap) / 2, quads = s.quadrants || [];
        rect(pg, lGrid, [qTop + qH + qGap / 2 - 0.75, qLeft, qTop + qH + qGap / 2 + 0.75, qRight], 'accent');
        rect(pg, lGrid, [qTop, qLeft + qW + qGap / 2 - 0.75, qBottom, qLeft + qW + qGap / 2 + 0.75], 'accent');
        for (j = 0; j < 4; j++) {
          var q = quads[j], qi = Math.floor(j / 2), qj = j % 2;
          var qy = qTop + qi * (qH + qGap), qx = qLeft + qj * (qW + qGap);
          rect(pg, lGrid, [qy, qx, qy + qH, qx + qW], cardBgKey, isDark ? 'muted' : 'rule', 0.5);
          if (q.tag) addText(pg, lContent, [qy + 14 * SY, qx + 18, qy + 30 * SY, qx + qW - 18], q.tag, 'AccentLabel', pageNum);
          var qtY = q.tag ? qy + 34 * SY : qy + 18 * SY;
          addText(pg, lContent, [qtY, qx + 18, qtY + 30 * SY, qx + qW - 18], q.title, cardTitleStyle, pageNum);
          if (q.text) addText(pg, lContent, [qtY + 34 * SY, qx + 18, qy + qH - 14 * SY, qx + qW - 18], q.text, bodyStyle, pageNum);
        }
        if (s.xAxis) addText(pg, lFolios, [qBottom + 8 * SY, qLeft, contentBottom + 2, qRight], s.xAxis, 'CenterMuted', pageNum);
        if (s.yAxis) {
          var yMid = (qTop + qBottom) / 2;
          var yLbl = addText(pg, lFolios, [yMid - 10, M - 40, yMid + 10, M + 140], s.yAxis, 'CenterMuted', pageNum);
          if (yLbl) {
            try {
              yLbl.rotationAngle = 90;
              var yb = yLbl.geometricBounds;
              yLbl.move(undefined, [M + 8 - (yb[1] + yb[3]) / 2, yMid - (yb[0] + yb[2]) / 2]);
            } catch (eRot) {}
          }
        }
      } else if (s.kind === 'index') {
        var idxLeftW = Math.round(CW * 0.31), idxListL = M + idxLeftW + 32 * SX;
        addText(pg, lContent, [headerTop + 14 * SY, M, headerTop + 30 * SY, M + idxLeftW], s.kicker || 'CONTENTS', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 36 * SY, M, headerTop + 106 * SY, M + idxLeftW], s.title, fgStyle, pageNum, null, pTag + 'title');
        if (s.body) addText(pg, lContent, [headerTop + 114 * SY, M, contentBottom - 20 * SY, M + idxLeftW], s.body, subStyle, pageNum, null, pTag + 'body');
        var entries = s.entries || [], eTop = headerTop + 36 * SY;
        var eStep = Math.min(88 * SY, (contentBottom - eTop - 16 * SY) / Math.max(entries.length, 1));
        for (j = 0; j < entries.length; j++) {
          var ent = entries[j], ey = eTop + j * eStep;
          rect(pg, lGrid, [ey, idxListL, ey + 1, W - M], ruleKey);
          addText(pg, lContent, [ey + 6, idxListL, ey + eStep - 6, idxListL + 46], ent.number || pad2(j + 1), 'ActionNum', pageNum, VerticalJustification.CENTER_ALIGN);
          addText(pg, lContent, [ey + 6, idxListL + 50, ey + eStep - 6, W - M - 58], ent.title, cardTitleStyle, pageNum, VerticalJustification.CENTER_ALIGN);
          if (ent.page !== undefined && ent.page !== null) addText(pg, lContent, [ey + 6, W - M - 52, ey + eStep - 6, W - M], String(ent.page), numRightStyle, pageNum, VerticalJustification.CENTER_ALIGN);
        }
        rect(pg, lGrid, [eTop + entries.length * eStep, idxListL, eTop + entries.length * eStep + 1, W - M], ruleKey);
      } else if (s.kind === 'problem-opportunity') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'TENSION', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var poGap = 54 * SX, poW = (CW - poGap) / 2, poTop = contentTop + 12 * SY, poBottom = contentBottom - 12 * SY, poMidY = (poTop + poBottom) / 2;
        var prob = s.problem || {}, opp = s.opportunity || {};
        rect(pg, lGrid, [poTop, M, poBottom, M + poW], cardBgKey, isDark ? 'muted' : 'rule', 0.6);
        addText(pg, lContent, [poTop + 24 * SY, M + 26, poTop + 42 * SY, M + poW - 26], prob.label || 'CURRENT PROBLEM', capStyle, pageNum);
        addText(pg, lContent, [poTop + 50 * SY, M + 26, poTop + 102 * SY, M + poW - 26], prob.title || '', cardTitleStyle, pageNum);
        addText(pg, lContent, [poTop + 114 * SY, M + 26, poBottom - 20 * SY, M + poW - 26], prob.bullets && prob.bullets.length ? bulletsToText(prob.bullets) : (prob.text || ''), bodyStyle, pageNum, null, pTag + 'problem');
        gLine(pg, lContent, [M + poW + 8, poMidY], [M + poW + poGap - 14, poMidY], 'accent', 2.4);
        poly(pg, lContent, [[M + poW + poGap - 18, poMidY - 8], [M + poW + poGap - 6, poMidY], [M + poW + poGap - 18, poMidY + 8]], 'accent');
        var oppX = M + poW + poGap;
        rect(pg, lGrid, [poTop, oppX, poBottom, oppX + poW], isDark ? 'surface' : 'darkPaper');
        rect(pg, lGrid, [poTop, oppX, poTop + 5 * SY, oppX + poW], 'accent');
        addText(pg, lContent, [poTop + 24 * SY, oppX + 26, poTop + 42 * SY, oppX + poW - 26], opp.label || 'OPPORTUNITY', isDark ? 'Kicker' : 'Kicker-Dark', pageNum);
        addText(pg, lContent, [poTop + 50 * SY, oppX + 26, poTop + 102 * SY, oppX + poW - 26], opp.title || '', isDark ? 'CardTitle' : 'CardTitle-Dark', pageNum);
        addText(pg, lContent, [poTop + 114 * SY, oppX + 26, poBottom - 20 * SY, oppX + poW - 26], opp.bullets && opp.bullets.length ? bulletsToText(opp.bullets) : (opp.text || ''), isDark ? 'Body' : 'Body-Dark', pageNum, null, pTag + 'opportunity');
      } else if (s.kind === 'diagram-conceptual') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'CONCEPTUAL MODEL', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var cLabs = s.circles || ['EDITORIAL', 'DATA', 'SPACE'];
        var vCX = M + CW * 0.26, vCY = contentTop + contentH * 0.46;
        var vR = Math.round(Math.min(CW * 0.115, contentH * 0.29)), vOff = Math.round(vR * 0.62);
        oval(pg, lGrid, [vCY - vOff * 0.55 - vR, vCX - vOff - vR, vCY - vOff * 0.55 + vR, vCX - vOff + vR], null, isDark ? 'darkInk' : 'ink', 1.4);
        oval(pg, lGrid, [vCY - vOff * 0.55 - vR, vCX + vOff - vR, vCY - vOff * 0.55 + vR, vCX + vOff + vR], null, 'muted', 1.4);
        oval(pg, lGrid, [vCY + vOff * 0.72 - vR, vCX - vR, vCY + vOff * 0.72 + vR, vCX + vR], null, 'accent', 1.4);
        var coreR = Math.round(vR * 0.24);
        oval(pg, lContent, [vCY - coreR + 6, vCX - coreR, vCY + coreR + 6, vCX + coreR], 'accent');
        addText(pg, lContent, [vCY - vOff * 0.55 - vR - 20, vCX - vOff - vR, vCY - vOff * 0.55 - vR - 4, vCX - 4], cLabs[0], kickerStyle, pageNum);
        addText(pg, lContent, [vCY - vOff * 0.55 - vR - 20, vCX + 4, vCY - vOff * 0.55 - vR - 4, vCX + vOff + vR], cLabs[1], 'Caption', pageNum);
        addText(pg, lContent, [vCY + vOff * 0.72 + vR + 6, vCX - vR, vCY + vOff * 0.72 + vR + 22, vCX + vR], cLabs[2], 'CenterMuted', pageNum);
        var pls = s.pillars || [], plL = M + CW * 0.54, plStep = Math.min(96 * SY, (contentH - 20 * SY) / Math.max(pls.length, 1));
        for (j = 0; j < pls.length; j++) {
          var pl = pls[j], py = contentTop + 18 * SY + j * plStep;
          rect(pg, lGrid, [py, plL, py + 1, W - M], ruleKey);
          addText(pg, lContent, [py + 12 * SY, plL, py + 38 * SY, W - M], pad2(j + 1) + '  \u00B7  ' + pl.title, pl.highlight ? 'AccentLabel' : cardTitleStyle, pageNum);
          if (pl.text) addText(pg, lContent, [py + 40 * SY, plL, py + plStep - 8 * SY, W - M], pl.text, bodyStyle, pageNum);
        }
      } else if (s.kind === 'map-analytical') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'ANALYTICAL MAP', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var mL = M, mT = contentTop + 8 * SY, mW = Math.round(CW * 0.68), mH = contentBottom - mT - 8 * SY;
        rect(pg, lGrid, [mT, mL, mT + mH, mL + mW], cardBgKey, ruleKey, 0.7);
        poly(pg, lGrid, [[mL + mW * 0.11, mT + mH * 0.72], [mL + mW * 0.28, mT + mH * 0.18], [mL + mW * 0.58, mT + mH * 0.09], [mL + mW * 0.89, mT + mH * 0.29], [mL + mW * 0.83, mT + mH * 0.85], [mL + mW * 0.46, mT + mH * 0.91]], bgKey, ruleKey, 1);
        var nodes = s.nodes || [], links = s.links || [];
        var nPt = function(nd) { return [mL + (nd.x / 100) * mW, mT + (nd.y / 100) * mH]; };
        for (j = 0; j < links.length; j++) {
          var aN = nodes[links[j][0]], bN = nodes[links[j][1]];
          if (aN && bN) gLine(pg, lContent, nPt(aN), nPt(bN), j === 0 ? 'accent' : (isDark ? 'darkInk' : 'ink'), j === 0 ? 2.2 : 1.2);
        }
        for (j = 0; j < nodes.length; j++) {
          var nd = nodes[j], pt = nPt(nd);
          var nk = nd.kind || (j === 0 ? 'accent' : (j === 1 ? (isDark ? 'darkInk' : 'ink') : 'muted'));
          var nr = nk === 'accent' ? 12 : (nk === 'muted' ? 9 : 10);
          oval(pg, lContent, [pt[1] - nr, pt[0] - nr, pt[1] + nr, pt[0] + nr], nk);
          addText(pg, lContent, [pt[1] - nr - 20, Math.max(mL + 8, pt[0] - 58), pt[1] - nr - 4, Math.min(mL + mW - 8, pt[0] + 68)], nd.label, nk === 'accent' ? 'AccentLabel' : capStyle, pageNum);
        }
        var lgL = mL + mW + 28 * SX;
        addText(pg, lContent, [mT + 14 * SY, lgL, mT + 30 * SY, W - M], 'ANALYTICAL LEGEND', kickerStyle, pageNum);
        var legItems = s.legend || [{ kind: 'accent', label: 'Priority intervention' }, { kind: 'ink', label: 'Existing landmark / key node' }, { kind: 'muted', label: 'Reserve or future phase' }];
        for (j = 0; j < legItems.length; j++) {
          var ly = mT + 50 * SY + j * 36 * SY;
          var lk = legItems[j].kind === 'ink' && isDark ? 'darkInk' : (legItems[j].kind || 'muted');
          oval(pg, lContent, [ly + 2, lgL, ly + 14, lgL + 12], lk);
          addText(pg, lContent, [ly, lgL + 22, ly + 22, W - M], legItems[j].label, bodyStyle, pageNum);
        }
        if (s.body) addText(pg, lContent, [mT + 50 * SY + legItems.length * 36 * SY + 16, lgL, mT + mH - 12, W - M], s.body, capStyle, pageNum, null, pTag + 'body');
      } else if (s.kind === 'axonometric') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'AXONOMETRIC', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var lys = s.layers || [], lCnt = lys.length, axCX = Math.round(W / 2);
        var axHalfW = Math.round(CW * 0.22), axHalfH = Math.round(Math.min(78 * SY, contentH * 0.23));
        var axStep = lCnt > 1 ? Math.min(88 * SY, (contentH - axHalfH * 2 - 18 * SY) / (lCnt - 1)) : 0;
        var axTopY = contentTop + Math.max(8 * SY, (contentH - (axHalfH * 2 + axStep * (lCnt - 1))) / 2);
        for (j = lCnt - 1; j >= 0; j--) {
          var la = lys[j], cy = axTopY + axHalfH + j * axStep;
          var fillK = la.highlight ? 'accent' : (j === 0 ? 'surface' : (j % 2 === 1 ? 'muted' : 'rule'));
          poly(pg, lContent, [[axCX, cy - axHalfH], [axCX + axHalfW, cy], [axCX, cy + axHalfH], [axCX - axHalfW, cy]], fillK, isDark ? 'darkInk' : 'ink', 1.2);
          var onRight = j % 2 === 1;
          var lblTxt = (la.number || pad2(j + 1)) + '   ' + la.label;
          if (onRight) {
            gLine(pg, lGrid, [axCX + axHalfW, cy], [axCX + axHalfW + 52 * SX, cy], la.highlight ? 'accent' : (isDark ? 'darkInk' : 'ink'), 0.9);
            addText(pg, lContent, [cy - 10, axCX + axHalfW + 60 * SX, cy + 16, W - M], lblTxt, la.highlight ? 'AccentLabel' : capStyle, pageNum);
          } else {
            gLine(pg, lGrid, [axCX - axHalfW - 52 * SX, cy], [axCX - axHalfW, cy], la.highlight ? 'accent' : (isDark ? 'darkInk' : 'ink'), 0.9);
            addText(pg, lContent, [cy - 10, M, cy + 16, axCX - axHalfW - 60 * SX], lblTxt, la.highlight ? 'AccentRight' : 'LabelRight', pageNum);
          }
        }
      } else if (s.kind === 'sequence') {
        addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'TRANSFORMATION SEQUENCE', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 92 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
        var frs = s.frames || [], fCnt = frs.length, fGap = 20 * SX;
        var fW = (CW - fGap * (fCnt - 1)) / fCnt, fTop = contentTop + 14 * SY, fBoxH = Math.round(contentH * 0.68);
        for (j = 0; j < fCnt; j++) {
          var fr = frs[j], fx = M + j * (fW + fGap), stage = typeof fr.stage === 'number' ? fr.stage : j;
          rect(pg, lGrid, [fTop, fx, fTop + fBoxH, fx + fW], cardBgKey, ruleKey, 0.7);
          var mx0 = fx + Math.round(fW * 0.17), mx1 = fx + Math.round(fW * 0.83);
          var my0 = fTop + Math.round(fBoxH * 0.25), my1 = fTop + Math.round(fBoxH * 0.80);
          rect(pg, lContent, [my0, mx0, my1, mx1], isDark ? 'darkInk' : 'ink');
          if (stage >= 1) rect(pg, lContent, [my0, mx0 + (mx1 - mx0) * 0.30, my0 + (my1 - my0) * 0.35, mx0 + (mx1 - mx0) * 0.76], bgKey);
          if (stage >= 2) rect(pg, lContent, [my0 + (my1 - my0) * 0.60, mx0, my1, mx0 + (mx1 - mx0) * 0.42], 'accent');
          if (stage >= 3) rect(pg, lContent, [my0 - 12, mx0 + (mx1 - mx0) * 0.30, my0, mx0 + (mx1 - mx0) * 0.76], 'muted');
          addText(pg, lContent, [fTop + fBoxH + 14 * SY, fx, fTop + fBoxH + 34 * SY, fx + fW], (fr.step || pad2(j + 1)) + '  \u00B7  ' + fr.label, j === fCnt - 1 ? 'AccentLabel' : capStyle, pageNum);
          if (fr.caption) addText(pg, lContent, [fTop + fBoxH + 36 * SY, fx, contentBottom, fx + fW], fr.caption, capStyle, pageNum);
        }
      } else if (s.kind === 'image') {
        var lay = s.layout || 'split-right';
        if (lay === 'full-bleed') {
          placeGraphic(pg, lBg, [-bleed, -bleed, H + bleed, W + bleed], s.image, pageNum, true, 'surface', 'rule', 'CenterMuted', pTag + 'img0');
          var scrimTop = H * 0.56, scrimRight = Math.round(W * 0.64);
          var scrim = rect(pg, lGrid, [scrimTop, M, H - M, scrimRight], 'darkPaper');
          try { scrim.transparencySettings.blendingSettings.opacity = 90; } catch (eOp) {}
          rect(pg, lGrid, [scrimTop, M, scrimTop + 4 * SY, M + 80 * SX], 'accent');
          addText(pg, lContent, [scrimTop + 20 * SY, M + 24, scrimTop + 36 * SY, scrimRight - 24], s.kicker || 'IN FOCUS', 'Kicker-Dark', pageNum);
          addText(pg, lContent, [scrimTop + 40 * SY, M + 24, scrimTop + 106 * SY, scrimRight - 24], s.title, 'Title-Dark', pageNum, null, pTag + 'title');
          if (s.body) addText(pg, lContent, [scrimTop + 110 * SY, M + 24, H - M - 18 * SY, scrimRight - 24], s.body, 'Body-Dark', pageNum, null, pTag + 'body');
          addText(pg, lFolios, [H - M + 16 * SY, W - M - 72, H - M + 30 * SY, W - M], pad2(pageNum) + ' / ' + pad2(total), 'Folio-Dark', pageNum);
        } else if (lay === 'caption-bottom') {
          addText(pg, lContent, [headerTop, M, headerTop + 16 * SY, W - M], s.kicker || 'GALLERY', kickerStyle, pageNum, null, pTag + 'kicker');
          addText(pg, lContent, [headerTop + 20 * SY, M, headerTop + 72 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
          var imgBottom = contentBottom - 62 * SY;
          placeGraphic(pg, lContent, [headerTop + 82 * SY, M, imgBottom, W - M], s.image, pageNum, true, cardBgKey, ruleKey, 'CenterMuted', pTag + 'img0');
          if (s.body) addText(pg, lContent, [imgBottom + 12 * SY, M, contentBottom, W - M], s.body, bodyStyle, pageNum, null, pTag + 'body');
        } else if (lay === 'split-left') {
          var imgW = Math.round(CW * 0.54), txtX = M + imgW + 28 * SX;
          placeGraphic(pg, lContent, [headerTop + 12 * SY, M, contentBottom - 6 * SY, M + imgW], s.image, pageNum, true, cardBgKey, ruleKey, 'CenterMuted', pTag + 'img0');
          addText(pg, lContent, [headerTop + 14 * SY, txtX, headerTop + 30 * SY, W - M], s.kicker || 'VISUAL CASE', kickerStyle, pageNum);
          addText(pg, lContent, [headerTop + 36 * SY, txtX, headerTop + 152 * SY, W - M], s.title, titleStyle, pageNum, null, pTag + 'title');
          rect(pg, lGrid, [headerTop + 162 * SY, txtX, headerTop + 165 * SY, txtX + 56], 'accent');
          if (s.body) addText(pg, lContent, [headerTop + 182 * SY, txtX, contentBottom - 10 * SY, W - M], s.body, bodyStyle, pageNum, null, pTag + 'body');
        } else {
          var textW = Math.round(CW * 0.42);
          addText(pg, lContent, [headerTop + 14 * SY, M, headerTop + 30 * SY, M + textW], s.kicker || 'VISUAL CASE', kickerStyle, pageNum);
          addText(pg, lContent, [headerTop + 36 * SY, M, headerTop + 152 * SY, M + textW], s.title, titleStyle, pageNum, null, pTag + 'title');
          rect(pg, lGrid, [headerTop + 162 * SY, M, headerTop + 165 * SY, M + 56], 'accent');
          if (s.body) addText(pg, lContent, [headerTop + 182 * SY, M, contentBottom - 10 * SY, M + textW], s.body, bodyStyle, pageNum, null, pTag + 'body');
          placeGraphic(pg, lContent, [headerTop + 12 * SY, M + textW + 28 * SX, contentBottom - 6 * SY, W - M], s.image, pageNum, true, cardBgKey, ruleKey, 'CenterMuted', pTag + 'img0');
        }
      } else if (s.kind === 'close') {
        var hasActions = s.actions && s.actions.length > 0;
        var leftEnd = hasActions ? M + CW * 0.56 : W - M - 80 * SX;
        addText(pg, lContent, [headerTop + 14 * SY, M, headerTop + 30 * SY, leftEnd], s.kicker || 'NEXT STEPS', kickerStyle, pageNum, null, pTag + 'kicker');
        addText(pg, lContent, [headerTop + 44 * SY, M, H * 0.56, leftEnd], s.title, fgStyle, pageNum, null, pTag + 'title');
        if (s.body) addText(pg, lContent, [H * 0.60, M, contentBottom - 36 * SY, leftEnd], s.body, bodyLgStyle, pageNum, null, pTag + 'body');
        if (s.meta) addText(pg, lFolios, [contentBottom - 20 * SY, M, contentBottom + 4 * SY, leftEnd], s.meta, folioStyle, pageNum, null, pTag + 'meta');
        if (hasActions) {
          var aLeft = leftEnd + 32 * SX;
          rect(pg, lGrid, [headerTop + 44 * SY, aLeft, contentBottom - 20 * SY, W - M], cardBgKey, isDark ? 'accent' : 'rule', isDark ? 0.75 : 0.5);
          rect(pg, lGrid, [headerTop + 44 * SY, aLeft, headerTop + 49 * SY, W - M], 'accent');
          addText(pg, lContent, [headerTop + 66 * SY, aLeft + 24, headerTop + 82 * SY, W - M - 24], 'IMMEDIATE ACTIONS', 'AccentLabel', pageNum);
          var actTop = headerTop + 98 * SY, actStep = (contentBottom - 36 * SY - actTop) / s.actions.length;
          for (j = 0; j < s.actions.length; j++) {
            var ay = actTop + j * actStep;
            addText(pg, lContent, [ay + 6, aLeft + 24, ay + actStep - 6, aLeft + 52], pad2(j + 1), 'ActionNum', pageNum, VerticalJustification.CENTER_ALIGN);
            addText(pg, lContent, [ay + 6, aLeft + 54, ay + actStep - 6, W - M - 24], s.actions[j], bodyStyle, pageNum, VerticalJustification.CENTER_ALIGN, pTag + 'action-' + j);
            if (j < s.actions.length - 1) rect(pg, lGrid, [ay + actStep - 1.5, aLeft + 24, ay + actStep - 0.5, W - M - 24], ruleKey);
          }
        }
      }

      if (s.notes) {
        var nf = pg.textFrames.add(lNotes);
        nf.geometricBounds = [M, M, M + 140, M + 420];
        nf.contents = String(s.notes);
        nf.label = pTag + 'notes';
      }
    }

    lNotes.visible = false;
    var outFile = File(output);
    doc.save(outFile);

    if (opts.exportIdml) {
      var idmlFile = File(opts.exportIdml);
      doc.exportFile(ExportFormat.INDESIGN_MARKUP, idmlFile, false);
      savedIdml = idmlFile.fsName;
    }

    if (opts.exportInteractivePdf) {
      try {
        for (si = 0; si < total; si++) {
          var bmName = pad2(si + 1) + ' · ' + String(p.slides[si].title || p.slides[si].quote || p.slides[si].kind).substr(0, 40);
          var dest = doc.hyperlinkPageDestinations.add(doc.pages[si]);
          doc.bookmarks.add(dest, { name: bmName });
        }
      } catch (eBm) { issues.push('Bookmarks: ' + eBm.message); }
      var ipdfFile = File(opts.exportInteractivePdf);
      doc.exportFile(ExportFormat.INTERACTIVE_PDF, ipdfFile, false);
      savedPdf = ipdfFile.fsName;
    } else if (opts.exportPdf) {
      var pdfFile = File(opts.exportPdf);
      doc.exportFile(ExportFormat.PDF_TYPE, pdfFile, false);
      savedPdf = pdfFile.fsName;
    }

    if (opts.exportPngDir) {
      var pngDir = Folder(opts.exportPngDir);
      if (!pngDir.exists) pngDir.create();
      app.pngExportPreferences.pngQuality = PNGQualityEnum.HIGH;
      app.pngExportPreferences.exportResolution = opts.pngResolution || 144;
      app.pngExportPreferences.antiAlias = true;
      app.pngExportPreferences.transparentBackground = false;
      app.pngExportPreferences.pngExportRange = ExportRangeOrAllPages.EXPORT_RANGE;
      for (si = 0; si < total; si++) {
        app.pngExportPreferences.pageString = doc.pages[si].name;
        var pFile = File(pngDir.fsName + '/slide-' + pad2(si + 1) + '.png');
        doc.exportFile(ExportFormat.PNG_FORMAT, pFile, false);
        exportedPngs.push(pFile.fsName);
      }
    }

    if (opts.packageDir) {
      try {
        var pkgFolder = Folder(opts.packageDir);
        if (!pkgFolder.exists) pkgFolder.create();
        doc.packageForPrint(pkgFolder, true, true, false, true, false, true, true, '', true, false);
        savedPackage = pkgFolder.fsName;
      } catch (ePkg) {
        issues.push('Partial packageForPrint: ' + ePkg.message);
      }
    }

    if (!opts.keepOpen) { doc.close(SaveOptions.NO); doc = null; }

    writeReport({
      ok: true,
      output: outFile.fsName,
      pages: total,
      theme: p.theme,
      format: p.format,
      printReady: isPrint,
      bleedPt: bleed,
      fonts: resolvedFonts,
      fontFallbacks: fontFallbacks,
      glyphSanitizations: glyphSanitizations,
      autoAdjusted: autoAdjusted,
      images: placedImages,
      overflows: overflows,
      issues: issues,
      idml: savedIdml,
      pdf: savedPdf,
      packageDir: savedPackage,
      pngs: exportedPngs
    });
  } catch (e) {
    try { if (doc && !opts.keepOpen) doc.close(SaveOptions.NO); } catch (eC) {}
    writeReport({ ok: false, error: String(e.message || e), issues: issues, overflows: overflows });
    throw e;
  } finally {
    try { app.scriptPreferences.userInteractionLevel = prevInteraction; } catch (eR) {}
  }
}

function updateSlideProgram(input, output, pageNumber, patch, opts, report) {
  var doc = null;
  var updated = [];
  var issues = [];
  var pngs = [];
  var prevUI = app.scriptPreferences.userInteractionLevel;

  function escStr(s) { return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t'); }
  function toJson(v) {
    if (v === null || v === undefined) return 'null';
    var t = typeof v;
    if (t === 'boolean' || t === 'number') return String(v);
    if (t === 'string') return '"' + escStr(v) + '"';
    var i, p = [];
    if (v instanceof Array) { for (i = 0; i < v.length; i++) p.push(toJson(v[i])); return '[' + p.join(',') + ']'; }
    for (var k in v) if (v.hasOwnProperty(k)) p.push('"' + escStr(k) + '":' + toJson(v[k]));
    return '{' + p.join(',') + '}';
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function writeRep(o) { var rf = File(report); rf.encoding = 'UTF-8'; if (rf.open('w')) { rf.write(toJson(o)); rf.close(); } }

  try {
    app.scriptPreferences.userInteractionLevel = UserInteractionLevels.NEVER_INTERACT;
    var inFile = File(input);
    if (!inFile.exists) throw Error('File not found: ' + input);
    if (!opts.overwrite && input !== output && File(output).exists) throw Error('Destination already exists: ' + output);

    doc = app.open(inFile, false);
    if (pageNumber < 1 || pageNumber > doc.pages.length) throw Error('Page number out of range: ' + pageNumber);

    var pg = doc.pages[pageNumber - 1];
    var pTag = 'ED:p' + pad2(pageNumber) + ':';
    var items = pg.allPageItems;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var lbl = it.label || '';
      if (lbl.indexOf(pTag) !== 0) continue;
      var field = lbl.substring(pTag.length);
      if (patch.hasOwnProperty(field) && patch[field] !== undefined) {
        if (field.indexOf('img') === 0) {
          var nf = File(String(patch[field]));
          if (nf.exists) {
            it.place(nf);
            it.fit(FitOptions.FILL_PROPORTIONALLY);
            it.fit(FitOptions.CENTER_CONTENT);
            updated.push(lbl);
          } else {
            issues.push('Image not found for ' + lbl + ': ' + patch[field]);
          }
        } else {
          var prevStyle = null;
          try { prevStyle = it.parentStory.paragraphs[0].appliedParagraphStyle; } catch (eS) {}
          it.contents = String(patch[field]);
          try { it.parentStory.characters.everyItem().appliedCharacterStyle = doc.characterStyles[0]; } catch (eRC) {}
          if (prevStyle) { try { it.parentStory.paragraphs.everyItem().appliedParagraphStyle = prevStyle; } catch (eA) {} }
          try { it.parentStory.recompose(); } catch (eRec) {}
          if (it.overflows) issues.push('Overflow after updating ' + lbl);
          updated.push(lbl);
        }
      }
    }

    if (updated.length === 0) {
      issues.push('No elements with scriptLabel ' + pTag + '* matched the provided fields.');
    }

    var outFile = File(output);
    doc.save(outFile);

    if (opts.exportPngDir) {
      var pngDir = Folder(opts.exportPngDir);
      if (!pngDir.exists) pngDir.create();
      app.pngExportPreferences.pngQuality = PNGQualityEnum.HIGH;
      app.pngExportPreferences.exportResolution = opts.pngResolution || 144;
      app.pngExportPreferences.antiAlias = true;
      app.pngExportPreferences.transparentBackground = false;
      app.pngExportPreferences.pngExportRange = ExportRangeOrAllPages.EXPORT_RANGE;
      app.pngExportPreferences.pageString = pg.name;
      var pf = File(pngDir.fsName + '/slide-' + pad2(pageNumber) + '-patched.png');
      doc.exportFile(ExportFormat.PNG_FORMAT, pf, false);
      pngs.push(pf.fsName);
    }

    doc.close(SaveOptions.NO); doc = null;
    writeRep({ ok: true, output: outFile.fsName, page: pageNumber, updatedLabels: updated, issues: issues, pngs: pngs });
  } catch (e) {
    try { if (doc) doc.close(SaveOptions.NO); } catch (eC) {}
    writeRep({ ok: false, error: String(e.message || e), issues: issues });
    throw e;
  } finally {
    try { app.scriptPreferences.userInteractionLevel = prevUI; } catch (eR) {}
  }
}

function inspectProgram(report, candidates) {
  function escStr(s) { return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t'); }
  function toJson(val) {
    if (val === null || val === undefined) return 'null';
    var t = typeof val;
    if (t === 'boolean' || t === 'number') return String(val);
    if (t === 'string') return '"' + escStr(val) + '"';
    var i, parts;
    if (val instanceof Array) { parts = []; for (i = 0; i < val.length; i++) parts.push(toJson(val[i])); return '[' + parts.join(',') + ']'; }
    parts = [];
    for (var k in val) if (val.hasOwnProperty(k)) parts.push('"' + escStr(k) + '":' + toJson(val[k]));
    return '{' + parts.join(',') + '}';
  }
  var rf = File(report); rf.encoding = 'UTF-8';
  try {
    var installed = [], i, f;
    for (i = 0; i < candidates.length; i++) {
      try {
        f = app.fonts.itemByName(candidates[i]);
        if (f.isValid && f.status == FontStatus.INSTALLED) installed.push(candidates[i]);
      } catch (e1) {}
    }
    if (rf.open('w')) {
      rf.write(toJson({ ok: true, version: String(app.version), fontCount: app.fonts.length, installedRecommendedFonts: installed, openDocuments: app.documents.length }));
      rf.close();
    }
  } catch (e) {
    if (rf.open('w')) { rf.write(toJson({ ok: false, error: String(e.message || e) })); rf.close(); }
    throw e;
  }
}

function exportProgram(input, opts, report) {
  var doc = null, prevInteraction = app.scriptPreferences.userInteractionLevel;
  function escStr(s) { return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t'); }
  function toJson(val) {
    if (val === null || val === undefined) return 'null';
    var t = typeof val;
    if (t === 'boolean' || t === 'number') return String(val);
    if (t === 'string') return '"' + escStr(val) + '"';
    var i, parts;
    if (val instanceof Array) { parts = []; for (i = 0; i < val.length; i++) parts.push(toJson(val[i])); return '[' + parts.join(',') + ']'; }
    parts = [];
    for (var k in val) if (val.hasOwnProperty(k)) parts.push('"' + escStr(k) + '":' + toJson(val[k]));
    return '{' + parts.join(',') + '}';
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function writeReport(obj) { var rf = File(report); rf.encoding = 'UTF-8'; if (rf.open('w')) { rf.write(toJson(obj)); rf.close(); } }
  try {
    app.scriptPreferences.userInteractionLevel = UserInteractionLevels.NEVER_INTERACT;
    var inFile = File(input);
    if (!inFile.exists) throw Error('File not found: ' + input);
    doc = app.open(inFile, false);
    var savedPdf = null, savedIdml = null, savedPackage = null, exportedPngs = [], issues = [];
    if (opts.exportIdml) {
      var idmlFile = File(opts.exportIdml);
      doc.exportFile(ExportFormat.INDESIGN_MARKUP, idmlFile, false);
      savedIdml = idmlFile.fsName;
    }
    if (opts.exportInteractivePdf) {
      var ipdfFile = File(opts.exportInteractivePdf);
      doc.exportFile(ExportFormat.INTERACTIVE_PDF, ipdfFile, false);
      savedPdf = ipdfFile.fsName;
    } else if (opts.exportPdf) {
      var pdfFile = File(opts.exportPdf);
      doc.exportFile(ExportFormat.PDF_TYPE, pdfFile, false);
      savedPdf = pdfFile.fsName;
    }
    if (opts.exportPngDir) {
      var pngDir = Folder(opts.exportPngDir);
      if (!pngDir.exists) pngDir.create();
      app.pngExportPreferences.pngQuality = PNGQualityEnum.HIGH;
      app.pngExportPreferences.exportResolution = opts.pngResolution || 144;
      app.pngExportPreferences.antiAlias = true;
      app.pngExportPreferences.transparentBackground = false;
      app.pngExportPreferences.pngExportRange = ExportRangeOrAllPages.EXPORT_RANGE;
      for (var i = 0; i < doc.pages.length; i++) {
        app.pngExportPreferences.pageString = doc.pages[i].name;
        var pFile = File(pngDir.fsName + '/slide-' + pad2(i + 1) + '.png');
        doc.exportFile(ExportFormat.PNG_FORMAT, pFile, false);
        exportedPngs.push(pFile.fsName);
      }
    }
    if (opts.packageDir) {
      try {
        var pkgFolder = Folder(opts.packageDir);
        if (!pkgFolder.exists) pkgFolder.create();
        doc.packageForPrint(pkgFolder, true, true, false, true, false, true, true, '', true, false);
        savedPackage = pkgFolder.fsName;
      } catch (ePkg) {
        issues.push('Partial packageForPrint: ' + ePkg.message);
      }
    }
    var pageCount = doc.pages.length;
    doc.close(SaveOptions.NO); doc = null;
    writeReport({ ok: true, input: inFile.fsName, pages: pageCount, idml: savedIdml, pdf: savedPdf, packageDir: savedPackage, pngs: exportedPngs, issues: issues });
  } catch (e) {
    try { if (doc) doc.close(SaveOptions.NO); } catch (eC) {}
    writeReport({ ok: false, error: String(e.message || e) });
    throw e;
  } finally {
    try { app.scriptPreferences.userInteractionLevel = prevInteraction; } catch (eR) {}
  }
}

const literal = (x) => JSON.stringify(x).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function jsx(rawPlan, output, report, options = {}) {
  const v = validate(rawPlan);
  if (v.errors.length) throw new Error(v.errors.join('; '));
  const p = hydratePlan(rawPlan);
  const opts = {
    overwrite: Boolean(options.overwrite),
    printReady: Boolean(options.printReady || p.printReady),
    autoFit: options.autoFit !== false,
    sanitizeGlyphs: options.sanitizeGlyphs !== false,
    exportPdf: options.exportPdf || null,
    exportInteractivePdf: options.exportInteractivePdf || null,
    exportIdml: options.exportIdml || null,
    exportPngDir: options.exportPngDir || null,
    packageDir: options.packageDir || null,
    pngResolution: options.pngResolution || 144,
    keepOpen: Boolean(options.keepOpen),
    generatedSvgs: options.generatedSvgs || {},
  };
  return '#target indesign\n(' + indesignProgram.toString() + ')(' + [p, output, report, opts].map(literal).join(',') + ');\n';
}

export function updateSlideJsx(input, output, pageNumber, patch, options, report) {
  const opts = {
    overwrite: Boolean(options?.overwrite),
    exportPngDir: options?.exportPngDir || null,
    pngResolution: options?.pngResolution || 144,
  };
  return '#target indesign\n(' + updateSlideProgram.toString() + ')(' + [input, output, pageNumber, patch, opts, report].map(literal).join(',') + ');\n';
}

export function inspectJsx(report) {
  const seen = new Set();
  for (const t of Object.values(THEMES)) {
    for (const arr of Object.values(t.typography)) {
      for (const f of arr) seen.add(f);
    }
  }
  return '#target indesign\n(' + inspectProgram.toString() + ')(' + [report, [...seen]].map(literal).join(',') + ');\n';
}

export function exportJsx(input, options, report) {
  const opts = {
    exportPdf: options?.exportPdf || null,
    exportInteractivePdf: options?.exportInteractivePdf || null,
    exportIdml: options?.exportIdml || null,
    exportPngDir: options?.exportPngDir || null,
    packageDir: options?.packageDir || null,
    pngResolution: options?.pngResolution || 144,
  };
  return '#target indesign\n(' + exportProgram.toString() + ')(' + [input, opts, report].map(literal).join(',') + ');\n';
}
