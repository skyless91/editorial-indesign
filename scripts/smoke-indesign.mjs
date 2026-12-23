import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(root, '..', 'server.mjs');
const samplePath = path.join(root, '..', 'skills', 'editorial-presentations', 'examples', 'sample-deck.json');

const outDir = process.argv[2] || path.join(root, '..', '.smoke-out');
const deckFile = process.argv[3] || samplePath;
const pngDir = path.join(outDir, 'pngs');
const inddPath = path.join(outDir, 'smoke.indd');
const pdfPath = path.join(outDir, 'smoke.pdf');

await mkdir(pngDir, { recursive: true });
const sample = JSON.parse(await readFile(deckFile, 'utf8'));

const proc = spawn(process.execPath, [serverPath], { stdio: ['pipe', 'pipe', 'pipe'] });
const pending = new Map();
let nextId = 1;
const rl = createInterface({ input: proc.stdout, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});

const rpc = (method, params = {}, timeoutMs = 180000) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${method}`)), timeoutMs);
    pending.set(id, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });

try {
  await rpc('initialize', { protocolVersion: '2024-11-05' }, 10000);

  const insp = await rpc('tools/call', { name: 'inspect_indesign', arguments: {} }, 90000);
  if (insp.result.isError) throw new Error(insp.result.content[0].text);
  console.log('inspect_indesign:', insp.result.content[0].text);

  const planRes = await rpc('tools/call', { name: 'plan_deck', arguments: sample }, 10000);
  if (planRes.result.isError) throw new Error(planRes.result.content[0].text);
  const builtPlan = JSON.parse(planRes.result.content[0].text);

  const valRes = await rpc('tools/call', { name: 'validate_deck', arguments: { plan: builtPlan } }, 10000);
  const val = JSON.parse(valRes.result.content[0].text);
  console.log('validate_deck:', JSON.stringify(val));
  if (!val.valid) throw new Error(`Validation failed: ${val.errors.join('; ')}`);

  const renRes = await rpc('tools/call', {
    name: 'render_indesign',
    arguments: {
      plan: builtPlan,
      output: inddPath,
      overwrite: true,
      exportPdf: pdfPath,
      exportPngDir: pngDir,
      pngResolution: 144,
    },
  }, 180000);
  if (renRes.result.isError) throw new Error(renRes.result.content[0].text);
  const report = JSON.parse(renRes.result.content[0].text);
  console.log('render_indesign:', JSON.stringify(report, null, 2));

  if (report.overflows.length > 0) {
    throw new Error(`Detected ${report.overflows.length} overflow(s)`);
  }
  if (report.issues.length > 0) {
    throw new Error(`Detected ${report.issues.length} issue(s): ${report.issues.join('; ')}`);
  }
  if (report.pngs.length !== sample.slides.length) {
    throw new Error(`Expected ${sample.slides.length} PNGs, generated ${report.pngs.length}`);
  }
  console.log(`SMOKE OK: ${sample.slides.length} pages rendered with zero overflows and zero issues.`);
} finally {
  rl.close();
  proc.kill();
}
