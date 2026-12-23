import { createInterface } from 'node:readline';
import { readFile, writeFile, mkdtemp, rm, access, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { listDesignSystems, SLIDE_KINDS, THEMES, FORMATS, NARRATIVES } from './design-systems.mjs';
import { plan, validate, preflightPlan, auditVisual, jsx, updateSlideJsx, inspectJsx, exportJsx } from './engine.mjs';
import { buildDonutSvg } from './svg-charts.mjs';
import { planFromMarkdown } from './markdown-parser.mjs';

const run = promisify(execFile);
const root = path.dirname(fileURLToPath(import.meta.url));
const obj = { type: 'object' };

const tools = [
  {
    name: 'list_design_systems',
    description: 'Lists the 8 editorial design systems, 8 color tokens, font stacks, 4 formats, 7 narrative arcs, 21 archetypes, 5 chart types, and 5 modular grids.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'inspect_indesign',
    description: 'Checks the connection to Adobe InDesign (COM on Windows / JXA on macOS) and reports version, font count, and installed recommended editorial fonts.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'plan_deck',
    description: 'Builds a complete v4 editorial plan with design system, optional brandProfile, language, duration budget, printReady mode, and 21 slide archetypes.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        brief: { type: 'string' },
        theme: { enum: Object.keys(THEMES) },
        format: { enum: Object.keys(FORMATS) },
        narrative: { enum: Object.keys(NARRATIVES) },
        language: { type: 'string', enum: ['en', 'es', 'fr', 'de'] },
        durationMinutes: { type: 'number' },
        printReady: { type: 'boolean' },
        footer: { type: 'string' },
        logo: obj,
        brandProfile: obj,
        colors: obj,
        typography: obj,
        slides: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kind: { enum: SLIDE_KINDS },
              title: { type: 'string' },
              kicker: { type: 'string' },
              body: { type: 'string' },
              callout: { type: 'string' },
              quote: { type: 'string' },
              number: { type: 'string' },
              source: { type: 'string' },
              meta: { type: 'string' },
              notes: { type: 'string' },
              image: { type: 'string' },
              layout: { type: 'string' },
              chartType: { enum: ['bar', 'line', 'stacked', 'funnel', 'donut'] },
              grid: { enum: ['12', '6+6', '8+4', '4+8', '4+4+4'] },
              unit: { type: 'string' },
              xAxis: { type: 'string' },
              yAxis: { type: 'string' },
              dark: { type: 'boolean' },
              highlightCol: { type: 'number' },
              items: { type: 'array', items: obj },
              values: { type: 'array', items: obj },
              columns: { type: 'array', items: obj },
              headers: { type: 'array', items: { type: 'string' } },
              rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
              images: { type: 'array', items: obj },
              blocks: { type: 'array', items: obj },
              steps: { type: 'array', items: obj },
              quadrants: { type: 'array', items: obj },
              actions: { type: 'array', items: { type: 'string' } },
              entries: { type: 'array', items: obj },
              problem: obj,
              opportunity: obj,
              circles: { type: 'array', items: { type: 'string' } },
              pillars: { type: 'array', items: obj },
              nodes: { type: 'array', items: obj },
              links: { type: 'array', items: { type: 'array', items: { type: 'number' } } },
              legend: { type: 'array', items: obj },
              layers: { type: 'array', items: obj },
              frames: { type: 'array', items: obj },
            },
          },
        },
      },
      required: ['slides'],
    },
  },
  {
    name: 'plan_from_markdown',
    description: 'Converts a Markdown outline into a validatable plan_deck payload (detects cover, tables, quotes, bullets, and Notes:).',
    inputSchema: {
      type: 'object',
      properties: {
        markdown: { type: 'string' },
        title: { type: 'string' },
        theme: { enum: Object.keys(THEMES) },
        format: { enum: Object.keys(FORMATS) },
        narrative: { enum: Object.keys(NARRATIVES) },
        language: { type: 'string', enum: ['en', 'es', 'fr', 'de'] },
        brandProfile: obj,
      },
      required: ['markdown'],
    },
  },
  {
    name: 'validate_deck',
    description: 'Validates structure, WCAG AA contrast (7 pairs), subfield lengths, estimated duration, glyphs, and narrative arc.',
    inputSchema: { type: 'object', properties: { plan: obj }, required: ['plan'] },
  },
  {
    name: 'save_brand_profile',
    description: 'Saves a portable JSON brand profile (validated palette, typography, language, footer, and logo).',
    inputSchema: {
      type: 'object',
      properties: {
        output: { type: 'string', description: 'Absolute destination .json path.' },
        profile: obj,
      },
      required: ['output', 'profile'],
    },
  },
  {
    name: 'build_jsx',
    description: 'Generates ES3 ExtendScript executable in InDesign (Windows/macOS). Supports printReady, autoFit, IDML, and interactive PDF.',
    inputSchema: {
      type: 'object',
      properties: {
        plan: obj,
        output: { type: 'string' },
        report: { type: 'string' },
        overwrite: { type: 'boolean' },
        printReady: { type: 'boolean' },
        autoFit: { type: 'boolean' },
        sanitizeGlyphs: { type: 'boolean' },
        exportPdf: { type: 'string' },
        exportInteractivePdf: { type: 'string' },
        exportIdml: { type: 'string' },
        exportPngDir: { type: 'string' },
        packageDir: { type: 'string' },
        pngResolution: { type: 'number' },
        keepOpen: { type: 'boolean' },
      },
      required: ['plan', 'output', 'report'],
    },
  },
  {
    name: 'render_indesign',
    description: 'Creates an editable INDD with Parent Pages, Character Styles, scriptLabel, and autoFit. Optionally exports PDF/interactive PDF, IDML, PNG, and packageForPrint.',
    inputSchema: {
      type: 'object',
      properties: {
        plan: obj,
        output: { type: 'string' },
        overwrite: { type: 'boolean' },
        printReady: { type: 'boolean' },
        autoFit: { type: 'boolean' },
        sanitizeGlyphs: { type: 'boolean' },
        exportPdf: { type: 'string' },
        exportInteractivePdf: { type: 'string' },
        exportIdml: { type: 'string' },
        exportPngDir: { type: 'string' },
        packageDir: { type: 'string' },
        pngResolution: { type: 'number' },
        keepOpen: { type: 'boolean' },
      },
      required: ['plan', 'output'],
    },
  },
  {
    name: 'export_indesign',
    description: 'Opens an existing .indd and exports PDF/interactive PDF, IDML, per-page PNGs, or packageForPrint without modifying the original.',
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string' },
        exportPdf: { type: 'string' },
        exportInteractivePdf: { type: 'string' },
        exportIdml: { type: 'string' },
        exportPngDir: { type: 'string' },
        packageDir: { type: 'string' },
        pngResolution: { type: 'number' },
      },
      required: ['input'],
    },
  },
  {
    name: 'update_slide',
    description: 'Safe incremental patching by scriptLabel on a specific page of an existing .indd (saves to a new copy unless overwrite: true).',
    inputSchema: {
      type: 'object',
      properties: {
        input: { type: 'string' },
        output: { type: 'string' },
        page: { type: 'number' },
        patch: obj,
        overwrite: { type: 'boolean' },
        exportPngDir: { type: 'string' },
        pngResolution: { type: 'number' },
      },
      required: ['input', 'output', 'page', 'patch'],
    },
  },
  {
    name: 'audit_visual',
    description: 'Evaluates the plan and render report against a 5-dimension rubric (0-100) and suggests incremental patches.',
    inputSchema: {
      type: 'object',
      properties: {
        plan: obj,
        report: obj,
      },
      required: ['plan', 'report'],
    },
  },
];

async function runBridge(scriptBuilder) {
  if (process.platform !== 'win32' && process.platform !== 'darwin') {
    throw new Error('Direct bridge is available on Windows (COM) and macOS (osascript/JXA). Use build_jsx on other platforms.');
  }
  const dir = await mkdtemp(path.join(tmpdir(), 'editorial-'));
  const scriptPath = path.join(dir, 'task.jsx');
  const reportPath = path.join(dir, 'report.json');
  try {
    const jsxCode = await scriptBuilder(reportPath, dir);
    await writeFile(scriptPath, jsxCode, 'utf8');
    if (process.platform === 'win32') {
      await run(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'bridge.ps1'), '-Script', scriptPath],
        { timeout: 240000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }
      );
    } else {
      await run('sh', [path.join(root, 'bridge.sh'), scriptPath], { timeout: 240000, maxBuffer: 4 * 1024 * 1024 });
    }
    const raw = await readFile(reportPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed.ok) throw new Error(parsed.error || 'Unknown error in InDesign');
    return parsed;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function generateAssets(p, workDir) {
  const generatedSvgs = {};
  for (let i = 0; i < p.slides.length; i++) {
    const s = p.slides[i];
    if (s.kind === 'evidence' && s.chartType === 'donut' && Array.isArray(s.values)) {
      const svgPath = path.join(workDir, `donut-${i + 1}.svg`);
      await writeFile(svgPath, buildDonutSvg({ values: s.values, unit: s.unit || '', colors: p.colors, dark: s.dark === true }), 'utf8');
      generatedSvgs[i] = svgPath;
    }
  }
  return generatedSvgs;
}

async function call(name, args = {}) {
  if (name === 'list_design_systems') return listDesignSystems();
  if (name === 'inspect_indesign') return runBridge((reportPath) => inspectJsx(reportPath));
  if (name === 'plan_deck') return plan(args);
  if (name === 'plan_from_markdown') return planFromMarkdown(args.markdown, args);
  if (name === 'validate_deck') return validate(args.plan);
  if (name === 'audit_visual') return auditVisual(args.plan, args.report);

  if (name === 'save_brand_profile') {
    if (!args.output || !path.isAbsolute(args.output)) throw new Error('An absolute .json path is required in output');
    await mkdir(path.dirname(args.output), { recursive: true });
    const prof = {
      name: args.profile?.name || 'Custom Brand',
      theme: args.profile?.theme || 'strategic-architectural',
      format: args.profile?.format || '16:9',
      language: args.profile?.language || 'en',
      footer: args.profile?.footer || null,
      logo: args.profile?.logo || null,
      colors: args.profile?.colors || {},
      typography: args.profile?.typography || {},
    };
    const testVal = validate(plan({ brandProfile: prof, slides: [{ title: 'Check' }] }));
    if (!testVal.valid) throw new Error(`Invalid profile: ${testVal.errors.join('; ')}`);
    await writeFile(args.output, JSON.stringify(prof, null, 2) + '\n', 'utf8');
    return { saved: args.output, warnings: testVal.warnings };
  }

  if (name === 'build_jsx') {
    return jsx(args.plan, args.output, args.report, args);
  }

  if (name === 'render_indesign') {
    if (!args.output || !path.isAbsolute(args.output) || path.extname(args.output).toLowerCase() !== '.indd') {
      throw new Error('An absolute path with .indd extension is required');
    }
    if (!args.overwrite) {
      try { await access(args.output); throw new Error('Destination already exists. Use overwrite: true or a new path.'); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
    await access(path.dirname(args.output));
    if (args.exportPdf) await mkdir(path.dirname(args.exportPdf), { recursive: true });
    if (args.exportInteractivePdf) await mkdir(path.dirname(args.exportInteractivePdf), { recursive: true });
    if (args.exportIdml) await mkdir(path.dirname(args.exportIdml), { recursive: true });
    if (args.exportPngDir) await mkdir(args.exportPngDir, { recursive: true });
    if (args.packageDir) await mkdir(args.packageDir, { recursive: true });

    const preflight = await preflightPlan(args.plan);
    const report = await runBridge(async (reportPath, workDir) => {
      const generatedSvgs = await generateAssets(args.plan, workDir);
      return jsx(args.plan, args.output, reportPath, { ...args, generatedSvgs });
    });
    await access(args.output);
    return { ...report, preflight };
  }

  if (name === 'export_indesign') {
    if (!args.input || !path.isAbsolute(args.input) || path.extname(args.input).toLowerCase() !== '.indd') {
      throw new Error('An absolute .indd path is required in input');
    }
    if (!args.exportPdf && !args.exportInteractivePdf && !args.exportIdml && !args.exportPngDir && !args.packageDir) {
      throw new Error('Specify at least one export destination');
    }
    await access(args.input);
    if (args.exportPdf) await mkdir(path.dirname(args.exportPdf), { recursive: true });
    if (args.exportInteractivePdf) await mkdir(path.dirname(args.exportInteractivePdf), { recursive: true });
    if (args.exportIdml) await mkdir(path.dirname(args.exportIdml), { recursive: true });
    if (args.exportPngDir) await mkdir(args.exportPngDir, { recursive: true });
    if (args.packageDir) await mkdir(args.packageDir, { recursive: true });

    return runBridge((reportPath) => exportJsx(args.input, args, reportPath));
  }

  if (name === 'update_slide') {
    if (!args.input || !path.isAbsolute(args.input) || !args.output || !path.isAbsolute(args.output)) {
      throw new Error('Absolute .indd paths are required in input and output');
    }
    if (!args.overwrite && args.input !== args.output) {
      try { await access(args.output); throw new Error('Destination already exists. Use overwrite: true or a new path.'); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
    await access(args.input);
    await access(path.dirname(args.output));
    if (args.exportPngDir) await mkdir(args.exportPngDir, { recursive: true });

    return runBridge((reportPath) =>
      updateSlideJsx(args.input, args.output, Number(args.page), args.patch || {}, args, reportPath)
    );
  }

  throw new Error(`Unknown tool: ${name}`);
}

const send = (x) => process.stdout.write(JSON.stringify(x) + '\n');

async function handle(m) {
  if (!m || m.id === undefined) return;
  let result;
  if (m.method === 'initialize') {
    result = {
      protocolVersion: m.params?.protocolVersion || '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'editorial-indesign', version: '4.0.0' },
    };
  } else if (m.method === 'ping') {
    result = {};
  } else if (m.method === 'tools/list') {
    result = { tools };
  } else if (m.method === 'tools/call') {
    try {
      const r = await call(m.params?.name, m.params?.arguments || {});
      result = { content: [{ type: 'text', text: typeof r === 'string' ? r : JSON.stringify(r, null, 2) }] };
    } catch (e) {
      result = { isError: true, content: [{ type: 'text', text: e.message }] };
    }
  } else {
    send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not found' } });
    return;
  }
  send({ jsonrpc: '2.0', id: m.id, result });
}

createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); }
  catch (e) {
    process.stderr.write(`[editorial-indesign] Parse error: ${e.message}\n`);
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${e.message}` } });
    return;
  }
  handle(msg).catch((e) => {
    process.stderr.write(`[editorial-indesign] Internal error: ${e.stack || e.message}\n`);
    if (msg && msg.id !== undefined) {
      send({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: `Internal error: ${e.message}` } });
    }
  });
});
