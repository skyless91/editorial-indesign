---
name: editorial-presentations
description: Designs and produces narrative, editorial-grade presentations in Adobe InDesign using the editorial-indesign MCP. Use for decks, pitches, slides, storytelling, keynotes, commercial proposals, executive reports, product launches, architectural reviews, and brand presentations.
---

# Editorial Presentations in InDesign

Follow this 6-phase workflow to produce editable `.indd` documents with studio-grade editorial craft, clear narratives, and crisp visual hierarchy. Reference decks covering all 21 archetypes live under `examples/`.

## Phase 1 — Briefing Gate (Intake, 1 round)
1. If the user's prompt is open-ended or ambiguous, ask **one short round** (at most 5 core questions) before designing, offering recommended defaults and always including a *"proceed with your recommendations"* option:
   1. **Purpose & decision**: What should the audience understand or decide at the end? (e.g., approve budget, invest, align on a diagnosis, review a creative concept).
   2. **Audience & tone**: Who is this for and what register fits best? (executive committee, creative client, technical/architectural review, open keynote).
   3. **Visual direction / system**: Which atmosphere best matches your vision? (propose 3–4 of the 8 themes + *"I have my own brand colors/fonts"*).
   4. **Length & output**: Approximate slide count and medium? (`16:9` screen/projection, `16:10`, `4:3`, or `a4-landscape` for reading/print; `.indd` only, or also PDF/IDML/PNGs?).
   5. **Real materials**: Do you have actual figures, local images, a logo, or a draft outline, or should we start with explicit structure and placeholders?
2. **Portability (Antigravity / Claude Code / Codex)**: if the host provides an interactive question picker (e.g., `ask_question`), use it with one recommended option per question; otherwise present a compact numbered list noting the defaults you would assume.
3. **Zero-friction rule**: if the user already specified most details or asks to *"go straight ahead"* / *"use your recommendations"*, **do not interrupt** — proceed with explicit, reversible assumptions. **Never invent figures, quotes, or sources.**
4. When InDesign connection details are unknown, call `inspect_indesign` to confirm version and installed fonts.

## Phase 2 — Narrative Architecture (Storytelling)
Consult `references/storytelling.md` before drafting slides.
1. Choose a narrative arc from `list_design_systems` (`pitch`, `proposal`, `report`, `brand`, `keynote`, `launch`, `architectural`) or author a custom sequence.
2. Write a **one-sentence thesis**. Every slide defends **one single idea**.
3. Write **action titles** (meaningful conclusions), never generic labels like "Results" or "Context".
4. Shape pacing:
   - Alternate tension, evidence, explanation, visual breathing room, and decision.
   - For decks of 6+ pages, include at least one `section` divider or `dark: true` contrast slide.
   - Avoid 3 consecutive slides of the same `kind`.
5. Place spoken commentary, transitions, and extended citations in `notes` (non-printing layer `ED Notes`).

## Phase 3 — Editorial Design System
Consult `references/design-systems.md`.
1. Pick a base theme aligned with the deck's purpose: `strategic-architectural` (recommended core), `conceptual-editorial`, `analytical-research`, `swiss`, `magazine`, `institutional`, `nocturnal`, or `botanical`.
2. Tailor brand identity through overrides to the 8 hex tokens (`paper`, `ink`, `accent`, `muted`, `surface`, `rule`, `darkPaper`, `darkInk`) and font stacks (`display`, `body`, `mono` in `"Family\tStyle"` format), or load a portable `brandProfile`.
3. Follow the single-direction rule: one primary visual language and one functional chromatic accent.

## Phase 4 — Archetype Selection & JSON Plan
Consult `references/visual-archetypes.md` (includes example JSON for every archetype) or start from `examples/sample-deck.json`, `examples/architectural-deck.json`, or `examples/v4-showcase.json`:
- `cover` · `index` · `section` · `statement` · `problem-opportunity` · `quote` · `metrics` · `evidence` (`bar` | `line` | `stacked` | `funnel` | `donut`) · `comparison` · `table` · `timeline` · `process` · `matrix` · `diagram-conceptual` · `map-analytical` · `axonometric` · `sequence` · `gallery` (`diptych` | `grid-2x2`) · `modular` (`12` | `6+6` | `8+4` | `4+8` | `4+4+4`) · `image` · `close`.
- Inline emphasis `**bold**` and `*accent*` maps to native InDesign `Character Styles`. You can also convert a Markdown outline with `plan_from_markdown`.

1. Call `plan_deck` with `title`, `brief`, `theme`, `format`, `narrative`, optional `colors`/`typography`/`brandProfile`, and the `slides` array.
2. Call `validate_deck` with the generated plan.
3. Fix **every** `error` and resolve or justify `warnings`: WCAG AA contrast (including `surface` and `darkPaper`), subfield lengths (`bullets`, `detail`, `text`), relative image paths, `"Family\tStyle"` syntax, visual monotony, missing sources on `evidence`/`quote`, and narrative arc coherence.

## Storyboard Check Gate
Before calling `render_indesign` (unless the user requested direct execution or already approved the outline), show a compact summary for quick confirmation:
- **Chosen system**: theme, format, primary accent, and narrative arc.
- **One-sentence thesis**.
- **Page map**: compact table (`# · kind · action title · visual/data`).
- Single question: *"Do you confirm this structure to render in InDesign, or would you like to adjust any angle, style, or slide?"*

If the user requests edits, update the plan and re-run `validate_deck` before rendering.

## Phase 5 — InDesign Production & Preview Exports
- **Windows (COM) & macOS (JXA via `bridge.sh`):** call `render_indesign` with:
  - `plan`: validated plan (supports `brandProfile`, `language`, `printReady`, `footer`, `logo`, `durationMinutes`).
  - `output`: new absolute `.indd` path (parent folder must exist).
  - `exportPngDir`: absolute folder to export `slide-01.png`, `slide-02.png`… (recommended `pngResolution: 144`).
  - `exportPdf` or `exportInteractivePdf` (with bookmarks), `exportIdml`, `packageDir` (optional best-effort).
  - `autoFit` (enabled by default; bounded local override) and `sanitizeGlyphs` (enabled by default for arrows in `Helvetica Neue`).
  - For targeted updates without rebuilding the document, use **`update_slide`** (by `scriptLabel` into a new copy).
  - To score quality after rendering, use **`audit_visual`** (0–100 rubric + suggested patches).
- **Without direct bridge:** call `build_jsx` to emit ES3 ExtendScript runnable from InDesign's **Scripts** panel.

## Phase 6 — Visual Audit, Quick Remediation & Polish
1. Inspect the JSON returned by `render_indesign` (`overflows`, `fontFallbacks`, `issues`).
2. Apply targeted remediation for any findings:

| Finding | Concrete action |
| --- | --- |
| `overflows` in `title` or `Display` | Trim headline to ≤ 70 chars (verb + insight) and remove filler. |
| `overflows` in 3-column `comparison` | Split into 2 slides (2+1 or context+decision) or cap at ≤ 4 concise bullets per column. |
| `overflows` in `metrics`, `timeline`, `process`, or `matrix` | Shorten `detail`/`text` to 1–2 lines (≤ 95–120 chars) or move extended detail to `notes`. |
| `overflows` in `statement` / `close` | Split explanation into an extra `statement` slide and keep concrete actions on `close`. |
| Non-empty `fontFallbacks` | Call `inspect_indesign`, inspect `installedRecommendedFonts`, and configure `typography` using installed `"Family\tStyle"` entries. |
| Missing image `issues` | Verify the absolute local path or leave `image` empty to draw a clean editorial placeholder. |

3. Visually inspect the exported PNG previews (`read_file`) checking 3-second hierarchy, margins, grid alignment, real contrast across `paper`/`surface`/`darkPaper`, and consistent folios.
4. Deliver clickable links to the `.indd`, `.pdf`/`.idml` (if exported), and PNG previews, along with an honest summary of assumptions and open items (e.g., CMYK/bleed print preflight or temporary placeholders).
