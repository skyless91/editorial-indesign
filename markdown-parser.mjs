// Converts structured Markdown outlines into a validated plan_deck payload.
// Zero dependencies.

import { plan } from './engine.mjs';

function parseMetaComment(line) {
  const m = line.match(/<!--\s*(.+?)\s*-->/);
  if (!m) return null;
  const meta = {};
  m[1].split(';').forEach((pair) => {
    const idx = pair.indexOf(':');
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    let v = pair.slice(idx + 1).trim();
    if (v === 'true') v = true;
    else if (v === 'false') v = false;
    else if (/^\d+(\.\d+)?$/.test(v)) v = Number(v);
    meta[k] = v;
  });
  return meta;
}

function parsePipeTable(lines) {
  const rows = lines
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && l.endsWith('|'))
    .map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
  if (rows.length < 2) return null;
  const headers = rows[0];
  const dataStart = rows[1].every((c) => /^:?-+:?$/.test(c)) ? 2 : 1;
  const bodyRows = rows.slice(dataStart).filter((r) => r.some((c) => c.length > 0));
  if (!bodyRows.length) return null;
  return { headers, rows: bodyRows };
}

export function planFromMarkdown(markdown, opts = {}) {
  const raw = String(markdown || '').replace(/\r\n/g, '\n').trim();
  if (!raw) throw new Error('Non-empty Markdown content is required');

  const lines = raw.split('\n');
  let deckTitle = opts.title || '';
  const rawSlides = [];
  let current = null;

  const flush = () => {
    if (!current) return;
    rawSlides.push(current);
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (/^#\s+/.test(trimmed) && rawSlides.length === 0 && !current) {
      const h1 = trimmed.replace(/^#\s+/, '').trim();
      if (!deckTitle) deckTitle = h1;
      current = { kind: 'cover', title: h1, lines: [], notes: [] };
      continue;
    }

    if (/^---\s*$/.test(trimmed)) {
      flush();
      continue;
    }

    if (/^##\s+/.test(trimmed)) {
      flush();
      current = { title: trimmed.replace(/^##\s+/, '').trim(), lines: [], notes: [] };
      continue;
    }

    if (!current) {
      if (!trimmed) continue;
      current = { title: deckTitle || 'Untitled', lines: [], notes: [] };
    }

    const meta = parseMetaComment(trimmed);
    if (meta) {
      Object.assign(current, meta);
      continue;
    }

    if (/^notes?:\s*/i.test(trimmed)) {
      current.notes.push(trimmed.replace(/^notes?:\s*/i, '').trim());
      continue;
    }

    if (trimmed) current.lines.push(trimmed);
  }
  flush();

  const slides = rawSlides.map((s, idx) => {
    const tableLines = s.lines.filter((l) => l.startsWith('|') && l.endsWith('|'));
    const quoteLines = s.lines.filter((l) => l.startsWith('>'));
    const bulletLines = s.lines.filter((l) => /^[-*+]\s+/.test(l));
    const proseLines = s.lines.filter(
      (l) => !(l.startsWith('|') && l.endsWith('|')) && !l.startsWith('>') && !/^[-*+]\s+/.test(l)
    );

    const out = { title: s.title };
    for (const k of ['kind', 'kicker', 'meta', 'source', 'dark', 'layout', 'image', 'unit', 'chartType', 'number']) {
      if (s[k] !== undefined) out[k] = s[k];
    }

    if (s.notes.length) out.notes = s.notes.join(' ');

    if (!out.kind) {
      if (idx === 0) out.kind = 'cover';
      else if (tableLines.length >= 2) out.kind = 'table';
      else if (quoteLines.length >= 1) out.kind = 'quote';
      else if (idx === rawSlides.length - 1) out.kind = 'close';
      else out.kind = 'statement';
    }

    if (out.kind === 'table' && tableLines.length >= 2) {
      const parsed = parsePipeTable(tableLines);
      if (parsed) {
        out.headers = parsed.headers;
        out.rows = parsed.rows;
      }
      if (proseLines.length) out.body = proseLines.join(' ');
    } else if (out.kind === 'quote' && quoteLines.length >= 1) {
      out.quote = quoteLines.map((l) => l.replace(/^>\s?/, '')).join(' ');
      const attr = proseLines.find((l) => /^[-—–]/.test(l));
      if (attr && !out.source) out.source = attr.replace(/^[-—–]\s*/, '');
    } else if (out.kind === 'close' && bulletLines.length >= 1) {
      if (proseLines.length) out.body = proseLines.join(' ');
      out.actions = bulletLines.slice(0, 4).map((b) => b.replace(/^[-*+]\s+/, '').trim());
    } else {
      const parts = [];
      if (proseLines.length) parts.push(proseLines.join(' '));
      if (bulletLines.length) {
        parts.push(bulletLines.map((b) => '\u2022  ' + b.replace(/^[-*+]\s+/, '').trim()).join('\n'));
      }
      if (parts.length) out.body = parts.join('\n');
    }

    return out;
  });

  return plan({
    ...opts,
    title: deckTitle || opts.title || slides[0]?.title || 'Presentation',
    slides,
  });
}
