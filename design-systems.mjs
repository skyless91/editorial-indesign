// Curated editorial design systems, formats, and narrative arc templates.
// Zero runtime dependencies. Used by engine.mjs and exposed via list_design_systems.

export const SLIDE_KINDS = [
  'cover',
  'index',
  'section',
  'statement',
  'problem-opportunity',
  'quote',
  'metrics',
  'evidence',
  'comparison',
  'table',
  'timeline',
  'process',
  'matrix',
  'diagram-conceptual',
  'map-analytical',
  'axonometric',
  'sequence',
  'gallery',
  'modular',
  'image',
  'close',
];

export const THEMES = {
  swiss: {
    id: 'swiss',
    label: 'Swiss Editorial',
    mood: 'Precision, structural clarity, high contrast, and direct typography.',
    colors: {
      paper: '#F4F2EC',
      ink: '#141C22',
      accent: '#C83424',
      muted: '#5C6A72',
      surface: '#EBE7DE',
      rule: '#CFC9BC',
      darkPaper: '#141C22',
      darkInk: '#F4F2EC',
    },
    typography: {
      display: ['Helvetica Neue\tBold', 'Inter\tBold', 'Bahnschrift\tBold', 'Segoe UI\tBold', 'Arial\tBold'],
      body: ['Helvetica Neue\tRegular', 'Inter\tRegular', 'Segoe UI\tRegular', 'Arial\tRegular'],
      mono: ['Cascadia Mono\tRegular', 'Consolas\tRegular', 'Courier New\tRegular'],
    },
  },
  magazine: {
    id: 'magazine',
    label: 'Editorial Magazine',
    mood: 'Editorial warmth, expressive serif headlines, generous whitespace, and unhurried pacing.',
    colors: {
      paper: '#FAF6EE',
      ink: '#241D18',
      accent: '#A64322',
      muted: '#716358',
      surface: '#F0E8D8',
      rule: '#D8CCB8',
      darkPaper: '#1E1814',
      darkInk: '#FAF6EE',
    },
    typography: {
      display: ['Georgia\tBold', 'Palatino Linotype\tBold', 'Cambria\tBold', 'Times New Roman\tBold'],
      body: ['Georgia\tRegular', 'Cambria\tRegular', 'Calibri\tRegular', 'Arial\tRegular'],
      mono: ['Cascadia Mono\tRegular', 'Consolas\tRegular', 'Courier New\tRegular'],
    },
  },
  institutional: {
    id: 'institutional',
    label: 'Contemporary Institutional',
    mood: 'Authority, executive rigor, crisp legibility, and a restrained palette.',
    colors: {
      paper: '#FFFFFF',
      ink: '#0F233C',
      accent: '#0057A8',
      muted: '#5C6E84',
      surface: '#F1F5F9',
      rule: '#D4DEE9',
      darkPaper: '#0F233C',
      darkInk: '#FFFFFF',
    },
    typography: {
      display: ['Segoe UI\tBold', 'Bahnschrift\tBold', 'Calibri\tBold', 'Arial\tBold'],
      body: ['Segoe UI\tRegular', 'Calibri\tRegular', 'Arial\tRegular'],
      mono: ['Cascadia Mono\tRegular', 'Consolas\tRegular', 'Courier New\tRegular'],
    },
  },
  nocturnal: {
    id: 'nocturnal',
    label: 'Nocturnal Keynote',
    mood: 'Stage presence, high-impact dark canvas, and luminous amber accent.',
    colors: {
      paper: '#111317',
      ink: '#F3F2EE',
      accent: '#E09F3E',
      muted: '#848C97',
      surface: '#1C2026',
      rule: '#2E343F',
      darkPaper: '#F3F2EE',
      darkInk: '#111317',
    },
    typography: {
      display: ['Helvetica Neue\tBold', 'Inter\tBold', 'Bahnschrift\tBold', 'Segoe UI\tBold', 'Arial\tBold'],
      body: ['Helvetica Neue\tRegular', 'Inter\tRegular', 'Segoe UI\tRegular', 'Arial\tRegular'],
      mono: ['Cascadia Mono\tRegular', 'Consolas\tRegular', 'Courier New\tRegular'],
    },
  },
  botanical: {
    id: 'botanical',
    label: 'Botanical & Sustainability',
    mood: 'Organic calm, deep sage green, and contemporary editorial warmth.',
    colors: {
      paper: '#F6F5F0',
      ink: '#1B2B24',
      accent: '#2E6F5E',
      muted: '#5D6F67',
      surface: '#ECEFE9',
      rule: '#CCD5CC',
      darkPaper: '#15221C',
      darkInk: '#F6F5F0',
    },
    typography: {
      display: ['Georgia\tBold', 'Cambria\tBold', 'Palatino Linotype\tBold', 'Calibri\tBold'],
      body: ['Calibri\tRegular', 'Segoe UI\tRegular', 'Georgia\tRegular', 'Arial\tRegular'],
      mono: ['Cascadia Mono\tRegular', 'Consolas\tRegular', 'Courier New\tRegular'],
    },
  },
  'conceptual-editorial': {
    id: 'conceptual-editorial',
    label: 'Direction 01 · Conceptual / Editorial',
    mood: 'Cultural artifact, prominent serif typography, active whitespace, and deliberate asymmetry (PORTO ROCHA, Pentagram, Bureau Borsche, Stripe Press).',
    colors: {
      paper: '#F7F4ED',
      ink: '#171412',
      accent: '#A63A1F',
      muted: '#6D6258',
      surface: '#EFEAE0',
      rule: '#D4CBC0',
      darkPaper: '#171412',
      darkInk: '#F7F4ED',
    },
    typography: {
      display: ['Georgia\tBold', 'Palatino Linotype\tBold', 'Times New Roman\tBold'],
      body: ['Georgia\tRegular', 'Helvetica Neue\tRegular', 'Arial\tRegular'],
      mono: ['Cascadia Mono\tRegular', 'Consolas\tRegular', 'Courier New\tRegular'],
    },
  },
  'analytical-research': {
    id: 'analytical-research',
    label: 'Direction 02 · Analytical / Research',
    mood: 'Surgical evidence-based clarity, clean modular grid, and quantitative hierarchy (The Pudding, Accurat, Annual Reviews, IEA-PVPS).',
    colors: {
      paper: '#F9FAFB',
      ink: '#0F1E2E',
      accent: '#005F9E',
      muted: '#5D6F82',
      surface: '#EEF2F6',
      rule: '#CFD8E3',
      darkPaper: '#0F1E2E',
      darkInk: '#F9FAFB',
    },
    typography: {
      display: ['Segoe UI\tBold', 'Inter\tBold', 'Helvetica Neue\tBold', 'Arial\tBold'],
      body: ['Segoe UI\tRegular', 'Calibri\tRegular', 'Arial\tRegular'],
      mono: ['Cascadia Mono\tRegular', 'Consolas\tRegular', 'Courier New\tRegular'],
    },
  },
  'strategic-architectural': {
    id: 'strategic-architectural',
    label: 'Direction 03 · Strategic / Architectural',
    mood: 'Structure, space, and strategy: systemic diagrams, numbered indexes, and architectural contrast (OMA/AMO, MVRDV, Studio Dumbar).',
    colors: {
      paper: '#F4F2EC',
      ink: '#141C22',
      accent: '#C83424',
      muted: '#5C6A72',
      surface: '#EBE7DE',
      rule: '#CFC9BC',
      darkPaper: '#141C22',
      darkInk: '#F4F2EC',
    },
    typography: {
      display: ['Helvetica Neue\tBold', 'Bahnschrift\tBold', 'Segoe UI\tBold', 'Arial\tBold'],
      body: ['Helvetica Neue\tRegular', 'Segoe UI\tRegular', 'Arial\tRegular'],
      mono: ['Cascadia Mono\tRegular', 'Consolas\tRegular', 'Courier New\tRegular'],
    },
  },
};

export const FORMATS = {
  '16:9': { width: 960, height: 540, margin: 48, columns: 12, gutter: 16 },
  '16:10': { width: 960, height: 600, margin: 48, columns: 12, gutter: 16 },
  '4:3': { width: 960, height: 720, margin: 48, columns: 12, gutter: 16 },
  'a4-landscape': { width: 842, height: 595, margin: 42, columns: 12, gutter: 14 },
};

export const NARRATIVES = {
  pitch: {
    id: 'pitch',
    label: 'Investment / Project Pitch',
    description: 'From problem tension to opportunity, traction, roadmap, and requested decision.',
    cadence: ['cover', 'statement', 'metrics', 'image', 'evidence', 'comparison', 'timeline', 'close'],
  },
  proposal: {
    id: 'proposal',
    label: 'Commercial or Creative Proposal',
    description: 'Consultative arc: diagnosis, vision, strategic options, process, and investment.',
    cadence: ['cover', 'statement', 'section', 'comparison', 'process', 'timeline', 'metrics', 'close'],
  },
  report: {
    id: 'report',
    label: 'Executive Report / Results',
    description: 'Pyramid structure: conclusion first, quantitative evidence, synthesis, and next steps.',
    cadence: ['cover', 'metrics', 'section', 'evidence', 'matrix', 'comparison', 'quote', 'close'],
  },
  brand: {
    id: 'brand',
    label: 'Brand Strategy & Narrative',
    description: 'Editorial atmosphere: manifesto, voice, visual territory, pillars, and applications.',
    cadence: ['cover', 'quote', 'section', 'image', 'matrix', 'comparison', 'image', 'close'],
  },
  keynote: {
    id: 'keynote',
    label: 'Keynote / Conference Talk',
    description: 'Sparkline pacing: alternating contrast, memorable ideas, proof, and human story.',
    cadence: ['cover', 'quote', 'statement', 'section', 'image', 'metrics', 'evidence', 'close'],
  },
  launch: {
    id: 'launch',
    label: 'Product Launch',
    description: 'Clear reveal: shift in context, proposition, how it works, proof, and rollout.',
    cadence: ['cover', 'statement', 'image', 'process', 'metrics', 'comparison', 'timeline', 'close'],
  },
  architectural: {
    id: 'architectural',
    label: 'Architectural / Territorial Project',
    description: 'From context and constraints to spatial concept, transformation, axonometric, evidence, and outcome.',
    cadence: ['cover', 'index', 'map-analytical', 'diagram-conceptual', 'sequence', 'axonometric', 'evidence', 'close'],
  },
};

export function applyBrandProfile(opts = {}, profile = null) {
  if (!profile || typeof profile !== 'object') return { ...opts };
  const merged = { ...opts };
  if (!merged.theme && profile.theme && THEMES[profile.theme]) merged.theme = profile.theme;
  if (!merged.format && profile.format && FORMATS[profile.format]) merged.format = profile.format;
  if (!merged.language && profile.language) merged.language = profile.language;
  if (!merged.footer && profile.footer) merged.footer = profile.footer;
  if (!merged.logo && profile.logo) merged.logo = { ...profile.logo };
  if (profile.colors && typeof profile.colors === 'object') {
    merged.colors = { ...profile.colors, ...(opts.colors || {}) };
  }
  if (profile.typography && typeof profile.typography === 'object') {
    merged.typography = {
      ...(profile.typography.display ? { display: [...profile.typography.display] } : {}),
      ...(profile.typography.body ? { body: [...profile.typography.body] } : {}),
      ...(profile.typography.mono ? { mono: [...profile.typography.mono] } : {}),
      ...(opts.typography || {}),
    };
  }
  return merged;
}

export function listDesignSystems() {
  return {
    slideKinds: [...SLIDE_KINDS],
    chartTypes: ['bar', 'line', 'stacked', 'funnel', 'donut'],
    modularGrids: ['12', '6+6', '8+4', '4+8', '4+4+4'],
    modularBlockTypes: ['text', 'kpi', 'chart', 'callout', 'image'],
    themes: Object.values(THEMES).map((t) => ({
      id: t.id,
      label: t.label,
      mood: t.mood,
      colors: { ...t.colors },
      typography: {
        display: [...t.typography.display],
        body: [...t.typography.body],
        mono: [...t.typography.mono],
      },
    })),
    formats: Object.fromEntries(Object.entries(FORMATS).map(([k, v]) => [k, { ...v }])),
    narratives: Object.values(NARRATIVES).map((n) => ({
      id: n.id,
      label: n.label,
      description: n.description,
      cadence: [...n.cadence],
    })),
  };
}
