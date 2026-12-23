<div align="center">

<img src="assets/logo.svg" alt="Editorial InDesign logo" width="84" />

# Editorial InDesign

**Narrative-driven editorial design systems for Adobe InDesign.**  
A zero-dependency MCP plugin for **Antigravity**, **Claude Code**, and **Codex**.

<p>
  <img src="https://img.shields.io/badge/version-4.0.0-141C22?style=flat-square" alt="Version 4.0.0" />
  <img src="https://img.shields.io/badge/node-%E2%89%A5%2018-2E6F5E?style=flat-square&logo=node.js&logoColor=white" alt="Node 18+" />
  <img src="https://img.shields.io/badge/dependencies-0-C83424?style=flat-square" alt="Zero dependencies" />
  <img src="https://img.shields.io/badge/MCP%20tools-11-0057A8?style=flat-square" alt="11 MCP tools" />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS-5C6A72?style=flat-square" alt="Windows and macOS" />
  <img src="https://img.shields.io/badge/license-MIT-141C22?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#visual-showcase">Showcase</a> &middot;
  <a href="#why-editorial-indesign">Why It Exists</a> &middot;
  <a href="#workflow">Workflow</a> &middot;
  <a href="#design-systems">Design Systems</a> &middot;
  <a href="#slide-archetypes">Archetypes</a> &middot;
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#mcp-tools">MCP Tools</a> &middot;
  <a href="#roadmap">Roadmap</a>
</p>

</div>

---

## Visual Showcase

Every slide below was generated directly in **Adobe InDesign 2026** from a structured JSON plan using the `strategic-architectural` theme — zero manual layout tweaks, zero overflows, zero font fallbacks.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/preview-table.png" alt="Native InDesign table slide" /><br />
      <sub><strong>Native Table</strong> — Styled cells, accent column header, and <code>A-Light</code> Parent Page folio.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/preview-donut.png" alt="Native SVG donut chart slide" /><br />
      <sub><strong>SVG Donut Chart</strong> — Pure Node vector chart placed natively via <code>frame.place()</code>.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/preview-modular.png" alt="12-column modular 8+4 grid slide" /><br />
      <sub><strong>12-Column Modular Grid (8+4)</strong> — Horizontal bars + dark callout with native Character Styles.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/preview-dark-close.png" alt="Dark contrast close slide on B-Dark Parent Page" /><br />
      <sub><strong>Dark Contrast Close</strong> — <code>B-Dark</code> Parent Page, crisp light folio, and action panel.</sub>
    </td>
  </tr>
</table>

---

## Why Editorial InDesign?

Most slide generators produce flat, disposable files that break the moment a designer touches them. **Editorial InDesign** builds real studio documents:

- **Real InDesign Craft** — Native layers (`ED Background`, `ED Grid`, `ED Content`, `ED Folios`, `ED Notes`), Parent Pages (`A-Light`, `B-Dark`), Paragraph & Character Styles (`**bold**`, `*accent*`), real tables, auto page numbers, and `printReady: true` CMYK/bleed setup.
- **Built-in Editorial Discipline** — Validates 7 WCAG AA contrast pairs, subfield copy lengths, visual monotony, missing sources, speaker duration budgets, and narrative arc coherence before touching InDesign.
- **Portable & Zero-Dependency** — Pure ES modules (`Node.js 18+`, zero npm packages). Works across **Antigravity**, **Claude Code**, and **Codex** with direct bridges for **Windows (COM)** and **macOS (JXA)**.

---

## Workflow

```mermaid
flowchart LR
  A["Markdown or Brief"] --> B["plan_deck / plan_from_markdown"]
  B --> C["validate_deck<br/>WCAG + Rhythm + Lengths"]
  C --> D["render_indesign<br/>Win COM / macOS JXA"]
  D --> E["audit_visual + PNG Review<br/>0-100 Rubric"]
  E --> F["update_slide<br/>scriptLabel Patch"]
```

---

## Design Systems

8 curated editorial themes, each governed by **8 semantic color tokens** (`paper`, `ink`, `accent`, `muted`, `surface`, `rule`, `darkPaper`, `darkInk`) that pass all 7 WCAG AA contrast checks out of the box. Override tokens or save portable JSON presets with `save_brand_profile`.

| Theme ID | Label | Best For | Base Polarity | Paper / Ink / Accent |
| --- | --- | --- | --- | --- |
| `strategic-architectural` | Dir. 03 · Strategic / Architectural | Architecture, strategy, systems, spatial decks | Light | `#F4F2EC` · `#141C22` · `#C83424` |
| `conceptual-editorial` | Dir. 01 · Conceptual / Editorial | Brand concepts, creative pitches, cultural work | Cream | `#F7F4ED` · `#171412` · `#A63A1F` |
| `analytical-research` | Dir. 02 · Analytical / Research | Data reports, diagnostics, technical studies | Cool White | `#F9FAFB` · `#0F1E2E` · `#005F9E` |
| `swiss` | Swiss Editorial | High-contrast executive and product decks | Light | `#F4F2EC` · `#141C22` · `#C83424` |
| `magazine` | Editorial Magazine | Long-form storytelling, serif-led narratives | Cream | `#FAF6EE` · `#241D18` · `#A64322` |
| `institutional` | Contemporary Institutional | Board updates, formal reports, proposals | White | `#FFFFFF` · `#0F233C` · `#0057A8` |
| `nocturnal` | Nocturnal Keynote | Stage talks, keynotes, dark-room launches | Dark | `#111317` · `#F3F2EE` · `#E09F3E` |
| `botanical` | Botanical & Sustainability | Climate, wellness, organic editorial brands | Stone | `#F6F5F0` · `#1B2B24` · `#2E6F5E` |

**Supported formats**: `16:9` (`960×540 pt`) · `16:10` (`960×600 pt`) · `4:3` (`960×720 pt`) · `a4-landscape` (`842×595 pt`, with optional 3 mm bleed + CMYK).

---

## Slide Archetypes

**21 archetypes** across 4 groups, paired with **7 narrative arcs** (`pitch`, `proposal`, `report`, `brand`, `keynote`, `launch`, `architectural`):

| Category | Archetypes |
| --- | --- |
| **Structure & Narrative** | `cover` · `index` · `section` · `statement` · `quote` · `image` · `close` |
| **Data & Comparison** | `metrics` · `evidence` (`bar`, `line`, `stacked`, `funnel`, `donut`) · `comparison` · `timeline` · `process` · `matrix` |
| **Spatial & Architectural** | `problem-opportunity` · `diagram-conceptual` · `map-analytical` · `axonometric` · `sequence` |
| **v4.0 Native & Modular** | `table` (native cells) · `gallery` (`diptych`, `grid-2x2`) · `modular` (`12`, `6+6`, `8+4`, `4+8`, `4+4+4`) |

Browse complete starter decks under [`skills/editorial-presentations/examples/`](skills/editorial-presentations/examples/):
- [`sample-deck.json`](skills/editorial-presentations/examples/sample-deck.json) — 12 core archetypes
- [`architectural-deck.json`](skills/editorial-presentations/examples/architectural-deck.json) — 6 spatial & architectural archetypes
- [`v4-showcase.json`](skills/editorial-presentations/examples/v4-showcase.json) — native tables, galleries, all 5 chart types, and modular blocks

---

## Quick Start

### Prerequisites
- **Node.js 18+** (zero npm packages required).
- **Direct rendering (Windows)**: Desktop Adobe InDesign with COM automation (`InDesign.Application`).
- **Direct rendering (macOS)**: Desktop Adobe InDesign with Automation (TCC) permission for `osascript` / JXA (`bridge.sh`). Otherwise use `build_jsx` to run the generated ExtendScript from InDesign's **Scripts** panel.

### Antigravity (Windows)
```powershell
git clone https://github.com/skyless91/editorial-indesign.git
cd editorial-indesign
powershell -ExecutionPolicy Bypass -File ".\scripts\install.ps1"
```
Copies the plugin to `%USERPROFILE%\.gemini\config\plugins\editorial-indesign` and configures `mcp_config.json` automatically.

### Claude Code
```bash
claude --plugin-dir "/path/to/editorial-indesign"
```
Loads `.claude-plugin/plugin.json`, `.mcp.json`, and the `editorial-presentations` skill automatically.

### Codex
Copy `skills/editorial-presentations` into `.agents/skills/` (or pass `-CodexSkillsDir` to `scripts/install.ps1`) and add to `~/.codex/config.toml`:
```toml
[mcp_servers.editorial-indesign]
command = "node"
args = ["/path/to/editorial-indesign/server.mjs"]
```

### Example Prompt
> *"Create an 8-slide architectural review deck using `strategic-architectural` in `16:9`. Include an index, an analytical map, an exploded axonometric, a transformation sequence, and export `.indd`, interactive `.pdf`, and PNG previews."*

---

## MCP Tools

| Tool | Purpose |
| --- | --- |
| `list_design_systems` | Return all 8 themes, 4 formats, 7 narrative arcs, 21 archetypes, 5 chart types, and 5 modular grids |
| `inspect_indesign` | Verify live InDesign connection, version, total font count, and installed editorial fonts |
| `plan_deck` | Build a complete validated-ready deck plan with optional `brandProfile`, `printReady`, and `durationMinutes` |
| `plan_from_markdown` | Convert a Markdown outline (headings, tables, quotes, bullets, `Notes:`) into a `plan_deck` payload |
| `validate_deck` | Check schema, 7 WCAG AA contrast pairs, copy lengths, glyphs, duration budget, and narrative arc |
| `save_brand_profile` | Persist a WCAG-validated brand profile (colors, fonts, language, footer, logo) as portable JSON |
| `build_jsx` | Emit ES3 ExtendScript runnable manually in InDesign on any platform |
| `render_indesign` | Build an editable `.indd` and optionally export PDF, interactive PDF, IDML, PNGs, or `packageForPrint` |
| `export_indesign` | Export PDF, interactive PDF, IDML, PNGs, or `packageForPrint` from an existing `.indd` |
| `update_slide` | Patch individual frames on a target page by `scriptLabel` into a new copy (preserves manual edits) |
| `audit_visual` | Score plan + render report across 5 dimensions (0–100, grade A–D) and suggest targeted patches |

---

## Export & Print Capabilities

- **Editable `.indd`** with ordered layers, Parent Pages, Paragraph & Character Styles, and hidden non-printing speaker notes.
- **`.idml`** (`ExportFormat.INDESIGN_MARKUP`) for cross-version studio collaboration.
- **Interactive PDF** with slide/chapter bookmarks (or standard print PDF).
- **High-DPI PNG previews** per slide (uses real `page.name` for leading-zero folio styles).
- **`printReady: true`** mode with **3 mm (`8.5 pt`) bleed** and **CMYK process swatches** from creation.
- **Best-effort `packageForPrint`** with graceful warnings for protected Adobe Fonts or missing links.

---

## Verification

```bash
npm test
```
Runs 11 unit and integration checks covering design systems, WCAG AA contrast, example decks, Markdown import, SVG generation, brand profiles, visual audit scoring, ES3 safety, and a live `stdio` MCP protocol round-trip.

To run a live end-to-end render against desktop Adobe InDesign:
```bash
npm run test:indesign
```

---

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the **v3.0 → v4.0** engineering roadmap, exit criteria, dependencies, and risk matrix.

## Design References

- Separation of visual systems, templates, and skills inspired by [nexu-io/open-design](https://github.com/nexu-io/open-design).
- Information visualization and diagram taxonomy inspired by [18-visual-content](https://github.com/jeremylongshore/tons-of-skills-marketplace/tree/main/skills/18-visual-content).

## License

Released under the **MIT License**.
