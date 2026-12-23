import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(root, '..', 'server.mjs');
const showcasePath = path.join(root, '..', 'skills', 'editorial-presentations', 'examples', 'v4-showcase.json');
const outBase = process.argv[2] || path.join(root, '..', '.verify-v4');

await mkdir(outBase, { recursive: true });
const showcase = JSON.parse(await readFile(showcasePath, 'utf8'));

const proc = spawn(process.execPath, [serverPath], { stdio: ['pipe', 'pipe', 'pipe'] });
const pending = new Map();
let nextId = 1;
const rl = createInterface({ input: proc.stdout, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});

const rpc = (method, params = {}, timeoutMs = 240000) => new Promise((resolve, reject) => {
  const id = nextId++;
  const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${method}`)), timeoutMs);
  pending.set(id, (res) => { clearTimeout(timer); resolve(res); });
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
});

async function tool(name, args) {
  const r = await rpc('tools/call', { name, arguments: args });
  if (r.result.isError) throw new Error(`${name} failed: ${r.result.content[0].text}`);
  return JSON.parse(r.result.content[0].text);
}

try {
  await rpc('initialize', { protocolVersion: '2024-11-05' }, 10000);

  // TEST A: Multi-format matrix (a4-landscape printReady + 4:3)
  console.log('=== TEST A: Multi-format matrix (4:3 & a4-landscape printReady) ===');
  for (const [fmt, printReady] of [['4:3', false], ['a4-landscape', true]]) {
    const dir = path.join(outBase, `fmt-${fmt.replace(':', 'x')}`);
    await mkdir(path.join(dir, 'pngs'), { recursive: true });
    const p = await tool('plan_deck', {
      title: `Matrix ${fmt}`,
      theme: 'strategic-architectural',
      format: fmt,
      printReady,
      slides: [
        { kind: 'cover', title: `Format ${fmt}`, body: printReady ? '**printReady** mode with 3 mm bleed and CMYK.' : 'Proportional `SX / SY` scaling.' },
        { kind: 'axonometric', title: 'Adaptive axonometric diagram', layers: [{ number: '01', label: 'ROOF' }, { number: '02', label: 'ACTIVE VOID', highlight: true }, { number: '03', label: 'PLINTH' }] },
        { kind: 'close', title: 'Validated with zero overflows', actions: ['Confirm page margins', 'Review typographic scale'] },
      ],
    });
    const rep = await tool('render_indesign', {
      plan: p,
      output: path.join(dir, 'matrix.indd'),
      overwrite: true,
      printReady,
      exportPngDir: path.join(dir, 'pngs'),
      pngResolution: 144,
    });
    console.log(fmt, { ok: rep.ok, printReady: rep.printReady, bleedPt: rep.bleedPt, overflows: rep.overflows, issues: rep.issues, autoAdjusted: rep.autoAdjusted });
    if (rep.overflows.length) throw new Error(`Overflow in ${fmt}: ${JSON.stringify(rep.overflows)}`);
  }

  // TEST B: v4 Showcase Deck (.indd + .idml + interactive .pdf + PNGs + audit_visual)
  console.log('=== TEST B: v4 Showcase Deck ===');
  const sDir = path.join(outBase, 'showcase');
  await mkdir(path.join(sDir, 'pngs'), { recursive: true });
  const builtPlan = await tool('plan_deck', showcase);
  const val = await tool('validate_deck', { plan: builtPlan });
  console.log('validate_deck:', JSON.stringify(val));
  const inddPath = path.join(sDir, 'v4-showcase.indd');
  const repB = await tool('render_indesign', {
    plan: builtPlan,
    output: inddPath,
    overwrite: true,
    exportIdml: path.join(sDir, 'v4-showcase.idml'),
    exportInteractivePdf: path.join(sDir, 'v4-showcase-interactive.pdf'),
    exportPngDir: path.join(sDir, 'pngs'),
    pngResolution: 144,
  });
  console.log('render_indesign:', JSON.stringify({
    ok: repB.ok, pages: repB.pages, fonts: repB.fonts, fontFallbacks: repB.fontFallbacks,
    autoAdjusted: repB.autoAdjusted, overflows: repB.overflows, issues: repB.issues,
    idml: repB.idml, pdf: repB.pdf, pngCount: repB.pngs.length
  }, null, 2));

  const audit = await tool('audit_visual', { plan: builtPlan, report: repB });
  console.log('audit_visual:', JSON.stringify(audit, null, 2));

  // TEST C: Incremental update_slide by scriptLabel
  console.log('=== TEST C: Incremental update_slide ===');
  const patchedIndd = path.join(sDir, 'v4-showcase-patched.indd');
  const repC = await tool('update_slide', {
    input: inddPath,
    output: patchedIndd,
    page: 1,
    overwrite: true,
    patch: {
      title: 'Cover patched with update_slide',
      body: 'Updated via scriptLabel without rebuilding the remaining slides.',
    },
    exportPngDir: path.join(sDir, 'patched-pngs'),
    pngResolution: 144,
  });
  console.log('update_slide:', JSON.stringify(repC, null, 2));
  if (!repC.updatedLabels.includes('ED:p01:title')) throw new Error('update_slide did not find ED:p01:title');
  console.log('ALL LIVE v4.0 E2E TESTS PASSED!');
} finally {
  rl.close();
  proc.kill();
}
