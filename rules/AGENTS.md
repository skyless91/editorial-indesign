# Editorial InDesign — Production Rules

When the user asks to design, draft, review, or export a presentation in Adobe InDesign:

1. **Load the `editorial-presentations` skill** before structuring content or invoking rendering MCP tools.
2. **Consult real design systems**: call `list_design_systems` when choosing among the 8 themes (`swiss`, `magazine`, `institutional`, `nocturnal`, `botanical`, `conceptual-editorial`, `analytical-research`, `strategic-architectural`), 4 formats (`16:9`, `16:10`, `4:3`, `a4-landscape`), 7 narrative arcs, 21 archetypes (including `table`, `gallery`, `modular`), 5 chart types (`bar`, `line`, `stacked`, `funnel`, `donut`), and 5 modular grids.
3. **Never fabricate data or sources**: if figures or images are missing, use explicit assumptions or clean editorial placeholders and keep speaker notes in `notes`.
4. **Validate before rendering**: always run `plan_deck` followed by `validate_deck`. Fix every `error` and address WCAG contrast, visual monotony, and copy-length warnings before calling `render_indesign`.
5. **Inspect visuals when exporting PNGs**: after running `render_indesign` with `exportPngDir`, check the report JSON (`overflows`, `issues`, `fontFallbacks`) and open key pages (or every page for important deliveries) with `read_file` to verify composition, hierarchy, and whitespace.
6. **Preserve originals**: never overwrite an existing `.indd` file unless the user explicitly authorizes it (`overwrite: true`).
7. **Confirm brief and storyboard before rendering**: do not render a new deck without confirming the brief (Briefing Gate, 1 short round) and storyboard when the request is open-ended or ambiguous, unless the user requests direct execution or has already supplied complete specifications.
8. **Cross-platform**: on Windows (COM) and macOS (JXA via `bridge.sh`), use `inspect_indesign` / `render_indesign` / `export_indesign`. When InDesign automation is unavailable, deliver the ExtendScript file with `build_jsx`.
