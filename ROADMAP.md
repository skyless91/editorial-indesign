# Roadmap — Editorial InDesign (v3.0 → v4.0)

Technical and editorial roadmap that evolved `editorial-indesign` from an InDesign-verified slide generator into a **complete cross-platform editorial production system with a closed visual feedback loop**.

---

## Baseline — v3.0.0 (Completed)

Baseline verified with `npm test` (11/11 tests) and live tests in **Adobe InDesign 2026 (`21.6.0.57`)**:

- [x] **8 design systems** (`swiss`, `magazine`, `institutional`, `nocturnal`, `botanical`, `conceptual-editorial`, `analytical-research`, `strategic-architectural`) with zero warnings across all 7 WCAG AA contrast checks.
- [x] **18 core archetypes** (`cover`, `index`, `section`, `statement`, `problem-opportunity`, `quote`, `metrics`, `evidence`, `comparison`, `timeline`, `process`, `matrix`, `diagram-conceptual`, `map-analytical`, `axonometric`, `sequence`, `image`, `close`).
- [x] **7 narrative arcs** (`pitch`, `proposal`, `report`, `brand`, `keynote`, `launch`, `architectural`) and **4 formats** (`16:9`, `16:10`, `4:3`, `a4-landscape`).
- [x] **Interactive editorial workflow**: Briefing Gate (1 round, max 5 questions) and Storyboard Check (confirmation before `render_indesign`) in `SKILL.md` and `rules/AGENTS.md`.
- [x] **Core hardening completed**: `server.mjs` without silent `catch` blocks (JSON-RPC `-32700` / `-32603` + `stderr`); `scripts/install.ps1` guarded against self-deletion (`$srcFull -ieq $dstFull`) with in-place updates; `validate()` checking `surface` and `darkPaper/muted` contrast, subfield lengths (`bullets`, `detail`, `steps[].text`, `quadrants[].text`), `"Family\tStyle"` syntax, and absolute `image` paths.
- [x] **Native production layers**: 5 layers (`ED Background`, `ED Grid`, `ED Content`, `ED Folios`, `ED Notes`), light/dark paragraph styles, hyphenation disabled, real JSON reporting for `overflows`/`issues`/`fontFallbacks`, and PDF/PNG export.

---

## Phase 1 — v3.1 (Completed in v4.0.0)

Goal: eliminate latent geometry and typography failure modes before adding advanced features, and establish the traceability foundation for v3.5.

### Deliverables
1. **True proportional scaling + multi-format matrix**
   - Replace single scale factor `S = H / 540` in `engine.mjs` with separate axes (`SX = W / 960`, `SY = H / 540`) and conservative uniform typographic scaling `Math.min(SX, SY)` so `a4-landscape` (narrower) and `4:3` (taller) do not inflate fonts and overflow boxes.
   - Run `scripts/smoke-indesign.mjs` across `16:9`, `16:10`, `4:3`, and `a4-landscape`, saving PNG snapshots for visual regression checks.
2. **Bounded auto-fit for `overflows`**
   - Optional strategy (`autoFit: true` / `false`) that reduces font size as a **local override** (never mutating the global `ParagraphStyle`) in up to **4 steps of `-1.5 pt`**, respecting readable floors (`10 pt` body / `18 pt` headline) and calling `f.parentStory.recompose()` after each step.
   - Record every adjusted frame in the JSON report.
3. **Editorial & typographic preflight**
   - In Node (before launching InDesign): verify local `image` paths exist on disk with size > 0, and warn when `a4-landscape` lacks `printReady: true` (bleed / CMYK).
   - In InDesign (after placing graphics): report real **effective DPI (`graphic.effectivePpi`)**.
   - **Missing glyph detection & optional sanitization** for arrows such as `→` in Windows `Helvetica Neue Regular`.
   - Polish `axonometric` left-side labels to be right-aligned against their leader lines.
4. **Traceability (`scriptLabel`) & rich inline text**
   - Assign deterministic **`scriptLabel`** IDs (`ED:p04:title`, `ED:p04:body`, `ED:p04:img0`) to frames as the foundation for `update_slide`.
   - Support inline emphasis (`**bold**` and `*accent*`) mapped to native InDesign **`Character Styles`**.
   - Set native document/style language (`appliedLanguage`) from the plan.

### Exit Criteria (DoD)
- Zero unexpected `overflows` or `issues` across the format matrix.
- `npm test` covers `SX/SY` scaling, inline emphasis parsing, glyph sanitization, and path preflight.
- Generated `.indd` frames expose stable, unique `scriptLabel` values.

### Risks & Mitigation
- **False overflows or slow loops in `autoFit`**: force `recompose()` per step and hard-cap at 4 attempts per frame.
- **Formats unsupported in Node preflight (PSD/TIFF/AI/PDF)**: check existence and non-zero size in Node; delegate real `effectivePpi` to InDesign.

---

## Phase 2 — v3.5 (Completed in v4.0.0)

Goal: make generated `.indd` files indistinguishable from studio-built files and enable safe iteration without destroying manual layout tweaks.

### Deliverables
5. **Master Pages (`doc.masterSpreads`) & native tables**
   - Create minimalist masters `A-Light` and `B-Dark` (plus `None` for `cover` and full-bleed `image`) holding backgrounds, hairlines, running headers, and auto page numbering (`PageNumberStyle.SINGLE_LEADING_ZEROS`).
   - Add native **`table`** archetype using `tables.add()` with styled header/body cells and horizontal editorial rules.
6. **Multi-image archetype (`gallery`) & expanded charts**
   - Add **`gallery`** supporting **diptych** (`before-after` or plan + photo) and **2×2 grid** layouts with aligned captions.
   - Extend `evidence` with native primitives for **line/trend**, **stacked bar**, and **funnel** charts.
   - Generate crisp **donut/ring** charts as standalone **SVGs in Node** and place them natively via `place()`.
7. **Safe incremental patching (`update_slide`)**
   - Add `update_slide` MCP tool operating on a **new copy** by default (unless `overwrite: true`), patching targeted fields via `scriptLabel` while preserving manual edits on untouched pages.
8. **Brand profiles (`brand_profile`) + logo placement + duration budget**
   - Portable JSON `brand_profile` schema with WCAG-validated palette, font stacks, footer, and **vector logo placement** (`.svg`/`.ai`/`.pdf`/`.png`).
   - Speaker **duration estimation (`durationMinutes`)** in `validate_deck` based on slide count and `notes` word count.
9. **Distribution & print deliverables**
   - **`.idml`** export (`ExportFormat.INDESIGN_MARKUP`) for cross-version collaboration.
   - **Interactive PDF** with chapter/slide bookmarks.
   - **`printReady: true`** mode (3 mm / `8.5 pt` bleed and CMYK process swatches from document creation).
   - Best-effort **`packageForPrint`** handling protected Adobe Fonts and missing links gracefully.

### Exit Criteria (DoD)
- `.indd` documents include real `doc.masterSpreads`, editable native tables, and optional vector logos.
- `update_slide` patches targeted frames cleanly without altering untouched slides.
- `.idml` and interactive PDF exports verified live in Adobe InDesign 2026.

### Risks & Mitigation
- **ExtendScript master-page API**: use `doc.masterSpreads.add(1)` (not `LocationOptions.AT_END` or nonexistent `parentSpreads`), with explicit dark-background fallback if creation ever fails.
- **ES3 Bézier curve errors**: delegate donut rings to Node-generated SVGs placed with `place()`.
- **`packageForPrint()` font licensing errors**: keep `.idml` + PDF as primary outputs and degrade `packageForPrint` to a controlled warning.

---

## Phase 3 — v4.0 (Completed in v4.0.0)

Goal: close the art-direction review loop, unlock free modular composition, and reach Windows/macOS parity.

### Deliverables
10. **Automated visual audit rubric**
    - Evaluate plan + render report across 5 dimensions (0–100 score, A–D grade): overflows/auto-fit, rhythm/variety, density/scannability, typography/media hygiene, and narrative/WCAG completeness, emitting suggested patches.
11. **Composable 12-column modular blocks**
    - Add **`modular`** archetype combining `kpi`, `chart`, `callout`, `text`, and `image` blocks across validated grids (`12`, `6+6`, `8+4`, `4+8`, `4+4+4`).
12. **Native macOS parity (`bridge.sh` via `osascript` / JXA)**
    - Lightweight macOS bridge targeting bundle ID `com.adobe.InDesign` to enable `inspect_indesign`, `render_indesign`, and `export_indesign` outside Windows.
13. **Markdown importer (`plan_from_markdown`) & smart placeholders**
    - Convert structured Markdown outlines (cover `#`, slide `##`/`---`, pipe tables, blockquotes, bullets, `Notes:`) into valid `plan_deck` payloads ready for Storyboard Check.
    - Pure Node SVG placeholder generator preserving aspect ratio, captions, and credit lines.

### Exit Criteria (DoD)
- End-to-end flow (`Markdown → plan_deck → Storyboard Check → render_indesign → audit_visual → update_slide`) verified.
- macOS bridge (`bridge.sh`) included with clear TCC permission diagnostics.
- Showcase deck mixes classic and modular layouts with `overflows: []`.

### Risks & Mitigation
- **UXP maintenance overhead**: prioritize lightweight `bridge.sh` (`osascript`/JXA) over a UXP panel daemon.
- **macOS TCC permissions & yearly app names**: target bundle ID `com.adobe.InDesign` with actionable error diagnostics.
- **Combinatorial explosion in modular layouts**: restrict zones to 5 pre-validated 12-column grid templates.

---

> **Current status (v4.0.0)**: All three phases (v3.1, v3.5, and v4.0) are implemented across `design-systems.mjs`, `svg-charts.mjs`, `markdown-parser.mjs`, `engine.mjs`, `bridge.sh`, and `server.mjs`, verified by `npm test` and live Adobe InDesign 2026 runs.

## Dependencies & Risk Matrix

```mermaid
flowchart LR
  V30["v3.0.0 Baseline"] --> V31["v3.1 Robustness & Multi-Format"]
  V31 --> SL["scriptLabel + SX/SY"]
  SL --> V35["v3.5 Masters, Brand & update_slide"]
  V31 --> PNG["PNG Snapshots + Preflight"]
  V35 --> V40["v4.0 Visual Loop & Modular Blocks"]
  PNG --> V40
```

| Milestone | Technical risk | Impact if it fails | Primary mitigation |
| --- | :-: | --- | --- |
| `SX/SY` scaling (v3.1) | 🟡 Medium | Overflows in `a4-landscape` / `4:3` | Separate axes + real 4-format matrix |
| `autoFit` for `overflows` (v3.1) | 🟡 Medium | COM timeout or illegible text | Local override + `recompose()` + 4-step cap + pt floor |
| `doc.masterSpreads` (v3.5) | 🟡 Medium | API error or broken folios | Minimal 2 masters + `None` on cover/full-bleed + fallback bg |
| Donut/curve charts (v3.5) | 🟠 Medium-High | Distorted ES3 Bézier arcs | Clean Node-generated SVG + `place()` |
| `update_slide` (v3.5) | 🔴 High | Overwriting manual edits | `scriptLabel` from v3.1 + new copy by default |
| `packageForPrint` (v3.5) | 🟡 Medium | Adobe Fonts licensing failure | Prioritize `.idml` + PDF; best-effort `package` |
| macOS bridge (v4.0) | 🟠 Medium-High | TCC permissions / version drift | `osascript`/JXA via bundle ID before UXP |
