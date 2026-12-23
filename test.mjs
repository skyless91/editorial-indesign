import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listDesignSystems, SLIDE_KINDS, THEMES, FORMATS, NARRATIVES } from './design-systems.mjs';
import { plan, validate, auditVisual, jsx, updateSlideJsx, inspectJsx, exportJsx } from './engine.mjs';
import { buildDonutSvg, buildPlaceholderSvg } from './svg-charts.mjs';
import { planFromMarkdown } from './markdown-parser.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));

test('listDesignSystems returns complete v4.0 catalogs', () => {
  const ds = listDesignSystems();
  assert.equal(ds.slideKinds.length, 21);
  assert.equal(ds.themes.length, 8);
  assert.equal(Object.keys(ds.formats).length, 4);
  assert.equal(ds.narratives.length, 7);
  assert.equal(ds.chartTypes.length, 5);
  assert.equal(ds.modularGrids.length, 5);
  assert.deepEqual(ds.slideKinds, SLIDE_KINDS);
  assert.ok(THEMES.magazine && THEMES.institutional && THEMES.nocturnal && THEMES.botanical);
});

test('all 8 themes pass all 7 WCAG contrast checks with zero warnings', () => {
  for (const theme of Object.keys(THEMES)) {
    const p = plan({ theme, format: '16:9', slides: [{ title: 'A' }, { title: 'B' }] });
    assert.equal(p.version, 2);
    assert.equal(p.language, 'en');
    const v = validate(p);
    assert.deepEqual(v.errors, []);
    assert.deepEqual(v.warnings, [], `Unexpected warnings in theme ${theme}: ${v.warnings.join('; ')}`);
  }
  for (const fmt of Object.keys(FORMATS)) {
    const p = plan({ format: fmt, slides: [{ title: 'Cover' }] });
    assert.deepEqual(p.dimensions, FORMATS[fmt]);
  }
  assert.ok(NARRATIVES.architectural.cadence.length >= 6);
});

test('v4-showcase.json, sample-deck.json, and architectural-deck.json are valid', async () => {
  for (const file of ['sample-deck.json', 'architectural-deck.json', 'v4-showcase.json']) {
    const data = JSON.parse(await readFile(path.join(root, 'skills', 'editorial-presentations', 'examples', file), 'utf8'));
    const p = plan(data);
    const v = validate(p);
    assert.equal(v.valid, true, `${file} invalid: ${v.errors.join('; ')}`);
    assert.deepEqual(v.errors, []);
    assert.ok(v.estimatedMinutes > 0);
  }
});

test('validate checks table, gallery, modular, chartType, durationMinutes, and Helvetica Neue arrows', () => {
  const bad = plan({
    theme: 'strategic-architectural',
    format: 'a4-landscape',
    durationMinutes: 2,
    slides: [
      { kind: 'cover', title: 'From A → B' },
      { kind: 'table', title: 'T', headers: ['A', 'B'], rows: [['only-1']] },
      { kind: 'gallery', title: 'G', layout: 'diptych', images: [{ caption: '1' }] },
      { kind: 'modular', title: 'M', grid: '8+4', blocks: [{ type: 'invalid' }] },
      { kind: 'evidence', title: 'E', chartType: 'pie3d', values: [{ label: 'X', value: 10 }] },
      { kind: 'statement', title: 'S1' },
      { kind: 'statement', title: 'S2' },
      { kind: 'statement', title: 'S3' },
    ],
  });
  const v = validate(bad);
  assert.equal(v.valid, false);
  assert.ok(v.errors.length >= 4);
  assert.ok(v.warnings.some((w) => w.includes('a4-landscape')));
  assert.ok(v.warnings.some((w) => w.includes('Unicode arrows')));
  assert.ok(v.warnings.some((w) => w.includes('Estimated duration')));
  assert.ok(v.warnings.some((w) => w.includes('monotony')));
});

test('planFromMarkdown parses headings, tables, quotes, bullets, and Notes:', () => {
  const md = `# Annual Report
Cover subtitle
Notes: Open with brief context.

## Phase comparison
| Phase | Duration |
| --- | --- |
| Discovery | 2 wks |
| Delivery | 4 wks |

## Guiding principle
> Clarity beats decoration.
— Editorial Direction

## Close
- Approve scope
- Launch pilot
`;
  const p = planFromMarkdown(md, { theme: 'analytical-research' });
  assert.equal(p.theme, 'analytical-research');
  assert.equal(p.slides[0].kind, 'cover');
  assert.equal(p.slides[1].kind, 'table');
  assert.deepEqual(p.slides[1].headers, ['Phase', 'Duration']);
  assert.equal(p.slides[2].kind, 'quote');
  assert.equal(p.slides[2].source, 'Editorial Direction');
  assert.equal(p.slides[3].kind, 'close');
  assert.equal(p.slides[3].actions.length, 2);
  assert.equal(validate(p).valid, true);

  const p2 = planFromMarkdown('# Actual Cover\nClean subtitle\n\n## Close\n- Action 1', {
    title: 'External Deck',
    theme: 'strategic-architectural',
  });
  assert.equal(p2.title, 'External Deck');
  assert.equal(p2.slides[0].kind, 'cover');
  assert.equal(p2.slides[0].title, 'Actual Cover');
  assert.ok(!p2.slides[0].body.includes('#'));
});

test('svg-charts generates valid donut and placeholder SVGs', () => {
  const donut = buildDonutSvg({ values: [{ label: 'A', value: 60 }, { label: 'B', value: 40 }], unit: '%', colors: THEMES.swiss.colors });
  assert.match(donut, /<svg[^>]+>/);
  assert.match(donut, /stroke-dasharray=/);
  assert.match(donut, /100 %/);

  const ph = buildPlaceholderSvg({ title: 'North Facade', aspect: '16:9', source: 'Archive' });
  assert.match(ph, /NORTH FACADE/);
  assert.match(ph, /Credit: Archive/);
});

test('brandProfile applies defaults and permits local overrides', () => {
  const prof = { name: 'My Studio', theme: 'conceptual-editorial', footer: 'Confidential', colors: { accent: '#004E64' } };
  const p = plan({ brandProfile: prof, colors: { paper: '#FFFFFF' }, slides: [{ title: 'Test' }] });
  assert.equal(p.theme, 'conceptual-editorial');
  assert.equal(p.footer, 'Confidential');
  assert.equal(p.colors.accent, '#004E64');
  assert.equal(p.colors.paper, '#FFFFFF');
});

test('auditVisual scores decks and suggests patches for overflows', () => {
  const p = plan({ theme: 'swiss', slides: [{ kind: 'cover', title: 'A' }, { kind: 'statement', title: 'B' }, { kind: 'close', title: 'C' }] });
  const aClean = auditVisual(p, { overflows: [], fontFallbacks: [], autoAdjusted: [], images: [], issues: [] });
  assert.ok(aClean.score >= 90);
  assert.equal(aClean.grade, 'A');

  const aBad = auditVisual(p, {
    overflows: [{ page: 2, label: 'ED:p02:body', style: 'Body' }],
    fontFallbacks: ['display: fallback'],
    autoAdjusted: [],
    images: [{ page: 2, effectivePpi: [72, 72] }],
    issues: [],
  });
  assert.ok(aBad.score < aClean.score);
  assert.equal(aBad.suggestedPatches.length, 1);
  assert.equal(aBad.suggestedPatches[0].page, 2);

  const aWcag = auditVisual(
    plan({ theme: 'swiss', colors: { muted: '#DDDDDD' }, slides: [{ kind: 'cover', title: 'A' }] }),
    { overflows: [], fontFallbacks: [], autoAdjusted: [], images: [], issues: [] }
  );
  assert.ok(aWcag.dimensions.narrative < 15);
  assert.ok(aWcag.findings.some((f) => f.area === 'contrast'));
});

test('jsx, updateSlideJsx, inspectJsx, and exportJsx are ES3-safe with SX/SY and masterSpreads', () => {
  const p = plan({
    theme: 'strategic-architectural',
    format: 'a4-landscape',
    printReady: true,
    slides: [
      { kind: 'cover', title: 'Cover' },
      { kind: 'table', title: 'Table', headers: ['A', 'B'], rows: [['1', '2']] },
      { kind: 'close', title: 'Close' },
    ],
  });
  const code = jsx(p, '/tmp/out.indd', '/tmp/r.json', { exportIdml: '/tmp/o.idml', exportInteractivePdf: '/tmp/o.pdf' });
  assert.match(code, /masterSpreads/);
  assert.doesNotMatch(code, /masterSpreads\.add\(LocationOptions\.AT_END\)/);
  assert.match(code, /masterSpreads\.add\(1\)/);
  assert.match(code, /ED Background/);
  assert.match(code, /ED Grid/);
  assert.match(code, /ED Content/);
  assert.match(code, /ED Notes/);
  assert.match(code, /bk\.body \|\| bk\.text/);
  assert.match(code, /ColorSpace\.CMYK/);
  assert.match(code, /ExportFormat\.INDESIGN_MARKUP/);
  assert.match(code, /ExportFormat\.INTERACTIVE_PDF/);
  assert.match(code, /tables\.add/);
  assert.match(code, /Math\.min\(SX, SY\)/);
  const bodyOnly = code.slice(code.indexOf('function '));
  assert.doesNotMatch(bodyOnly, /\b(const|let)\s+/);
  assert.doesNotMatch(bodyOnly, /=>/);
  assert.doesNotMatch(bodyOnly, /Array\.isArray/);

  const upd = updateSlideJsx('/tmp/a.indd', '/tmp/b.indd', 1, { title: 'Updated' }, {}, '/tmp/u.json');
  assert.match(upd, /scriptLabel|label/);
  assert.match(inspectJsx('/tmp/i.json'), /FontStatus\.INSTALLED/);
  assert.match(exportJsx('/tmp/a.indd', { exportIdml: '/tmp/o.idml' }, '/tmp/e.json'), /INDESIGN_MARKUP/);
});

test('bridge.sh exists for macOS', async () => {
  await access(path.join(root, 'bridge.sh'));
});

test('v4.0 MCP server exposes 11 tools and returns -32700 parse errors', async () => {
  const proc = spawn(process.execPath, [path.join(root, 'server.mjs')], { stdio: ['pipe', 'pipe', 'pipe'] });
  const pending = new Map();
  let nextId = 1;
  const rl = createInterface({ input: proc.stdout, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const msg = JSON.parse(line);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  const rpc = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${method}`)), 5000);
    pending.set(id, (res) => { clearTimeout(timer); resolve(res); });
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });

  try {
    const init = await rpc('initialize', { protocolVersion: '2024-11-05' });
    assert.equal(init.result.serverInfo.version, '4.0.0');

    const list = await rpc('tools/list');
    assert.deepEqual(list.result.tools.map((t) => t.name).sort(), [
      'audit_visual',
      'build_jsx',
      'export_indesign',
      'inspect_indesign',
      'list_design_systems',
      'plan_deck',
      'plan_from_markdown',
      'render_indesign',
      'save_brand_profile',
      'update_slide',
      'validate_deck',
    ]);

    const mdRes = await rpc('tools/call', { name: 'plan_from_markdown', arguments: { markdown: '# Demo\n\n## Slide 2\nKey **text**.' } });
    assert.ok(!mdRes.result.isError);
    const mdPlan = JSON.parse(mdRes.result.content[0].text);
    assert.equal(mdPlan.slides.length, 2);

    const parseErrPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timeout waiting for -32700')), 3000);
      const onLine = (line) => {
        const msg = JSON.parse(line);
        if (msg.error?.code === -32700) { clearTimeout(timer); rl.off('line', onLine); resolve(msg); }
      };
      rl.on('line', onLine);
    });
    proc.stdin.write('{broken\n');
    assert.equal((await parseErrPromise).error.code, -32700);
  } finally {
    rl.close();
    proc.kill();
  }
});
