# Editorial InDesign v4.0

Portable plugin for **narrative design, editorial design systems, and automated Adobe InDesign composition** via MCP. Zero npm runtime dependencies, compatible with **Antigravity**, **Claude Code**, and **Codex**.

## What's Included

- **8 editorial design systems** (`swiss`, `magazine`, `institutional`, `nocturnal`, `botanical`, `conceptual-editorial`, `analytical-research`, and `strategic-architectural`) with portable **`brand_profile`** support (palette, typography, language, footer, and logo).
- **21 slide archetypes** (18 core + native **`table`**, **`gallery`** diptych/2×2, and **`modular`** 12-column block layouts) with proportional `SX/SY` scaling across **4 formats** (`16:9`, `16:10`, `4:3`, `a4-landscape`).
- **5 chart types** inside `evidence` (`bar`, `line`, `stacked`, `funnel`, and native SVG **`donut`**).
- **Real InDesign production workflow**: *Parent Pages* (`A-Light`, `B-Dark`, `None`), native `Character Styles` (`**bold**`, `*accent*`), document language (`appliedLanguage`), deterministic `scriptLabel` tagging, bounded `autoFit` overflow handling, glyph detection/sanitization, and `printReady: true` mode (3 mm bleed + CMYK swatches).
- **11 MCP tools**: `list_design_systems`, `inspect_indesign`, `plan_deck`, `plan_from_markdown`, `validate_deck`, `save_brand_profile`, `build_jsx`, `render_indesign` (PDF/interactive PDF, IDML, PNG, `packageForPrint`), `export_indesign`, `update_slide` (incremental patching by `scriptLabel`), and `audit_visual`.
- **Cross-platform bridges**: Windows COM (`bridge.ps1`) and macOS JXA (`bridge.sh` targeting `com.adobe.InDesign`).

## Requirements

- **Node.js 18+** (zero npm packages required).
- **Direct rendering (Windows)**: Desktop Adobe InDesign with COM automation (`InDesign.Application`).
- **Direct rendering (macOS)**: Desktop Adobe InDesign with Automation (TCC) permission for `osascript` / JXA (`bridge.sh`). Otherwise use `build_jsx` and run the generated ExtendScript from InDesign's **Scripts** panel.

## Installation

### Antigravity (automated)
Run the installer from PowerShell:
```powershell
powershell -ExecutionPolicy Bypass -File ".\scripts\install.ps1"
```
Copies the plugin to `%USERPROFILE%\.gemini\config\plugins\editorial-indesign` and automatically writes the installed `server.mjs` path to `mcp_config.json`.

### Claude Code
```bash
claude --plugin-dir "/path/to/editorial-indesign"
```
Automatically loads `.claude-plugin/plugin.json`, `.mcp.json`, and the `editorial-presentations` skill.

### Codex
Copy `skills/editorial-presentations` into your project's `.agents/skills/` folder (or pass `-CodexSkillsDir` to `scripts/install.ps1`) and add to `~/.codex/config.toml`:
```toml
[mcp_servers.editorial-indesign]
command = "node"
args = ["/path/to/editorial-indesign/server.mjs"]
```

## Recommended Workflow

1. `list_design_systems` — explore themes, formats, narrative arcs, and archetypes.
2. `inspect_indesign` — verify InDesign version and installed fonts.
3. `plan_deck` (or `plan_from_markdown`) — build the structured editorial plan.
4. `validate_deck` — check schema, WCAG AA contrast, subfield lengths, and narrative rhythm.
5. `render_indesign` — produce the editable `.indd` plus optional `exportPngDir`, `exportIdml`, and `exportPdf`/`exportInteractivePdf`.
6. Review `overflows`, `fontFallbacks`, and `issues`, run `audit_visual`, and visually inspect exported PNGs. Use `update_slide` for surgical edits.

## Verification

```bash
npm test
```
Runs unit tests covering the engine, ES3 safety, SVG generators, Markdown importer, brand profiles, visual audit, and a live `stdio` MCP protocol check against `server.mjs`.

For live Adobe InDesign verification:
```bash
npm run test:indesign
```

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the **v3.0 → v4.0** engineering roadmap (exit criteria, dependencies, and risk mitigation).

## Design References

- Separation of visual systems, templates, and skills inspired by [nexu-io/open-design](https://github.com/nexu-io/open-design).
- Information visualization and diagram taxonomy inspired by [18-visual-content](https://github.com/jeremylongshore/tons-of-skills-marketplace/tree/main/skills/18-visual-content).
