# Visual Archetype Catalog (21 Types)

Informed by editorial research and the **18-visual-content** taxonomy. Choose the archetype that matches the relationship or evidence you are communicating. Complete sample decks: `../examples/sample-deck.json`, `../examples/architectural-deck.json`, and `../examples/v4-showcase.json`.

## Spatial & Editorial Archetypes (v3.0)

| When you need to communicate… | Use `kind` | Key fields |
| --- | --- | --- |
| Tabular editorial chapter index | `index` | `entries` (`2–8`: `{ number?, title, page? }`) |
| Asymmetric problem vs. opportunity diptych | `problem-opportunity` | `problem` and `opportunity` (`{ label?, title, bullets[] \| text }`) |
| Conceptual / Venn systemic model + pillars | `diagram-conceptual` | `pillars` (`2–4`: `{ title, text?, highlight? }`), `circles` (3 strings) |
| Schematic map with nodes, axes, and legend | `map-analytical` | `nodes` (`2–6`: `{ label, x, y, kind? }`), `links?`, `legend?` |
| Exploded axonometric of stacked layers | `axonometric` | `layers` (`2–4`: `{ number?, label, highlight? }`) |
| 3–4 frame transformation sequence | `sequence` | `frames` (`3–4`: `{ step?, label, caption?, stage? }`) |

```json
{
  "kind": "axonometric",
  "kicker": "SPATIAL PROGRAM",
  "title": "Exploded axonometric of roof, active void, and plinth",
  "layers": [
    { "number": "01", "label": "GREEN ROOF" },
    { "number": "02", "label": "ACTIVE VOID", "highlight": true },
    { "number": "03", "label": "CIVIC PLINTH" }
  ]
}
```

## v4.0 Archetypes (Native Tables, Galleries & Modular Blocks)

| When you need to communicate… | Use `kind` | Key fields |
| --- | --- | --- |
| Native editorial table (`TableStyles`/`CellStyles`) | `table` | `headers` (2–6), `rows` (1–10), `highlightCol?`, `body?` |
| Photographic diptych or 2×2 grid with captions | `gallery` | `layout`: `'diptych'` \| `'grid-2x2'`, `images`: `[{ path?, caption? }]` |
| Composable zones on a 12-column grid | `modular` | `grid`: `'12'`\|`'6+6'`\|`'8+4'`\|`'4+8'`\|`'4+4+4'`, `blocks`: `[{ type: 'text'\|'kpi'\|'chart'\|'callout'\|'image', ... }]` |

Additionally, `evidence` supports **`chartType`**: `'bar'` (default), `'line'`, `'stacked'`, `'funnel'`, and `'donut'` (native SVG). See `../examples/v4-showcase.json`.

## Core Archetypes (12 Types)

## Quick Decision Matrix

| When you need to communicate… | Use `kind` | Alternative |
| --- | --- | --- |
| Editorial opening with title, subtitle, and metadata | `cover` | `cover` with `image` (split) |
| Act or chapter break | `section` | `quote` with `dark: true` |
| Core thesis with optional key-idea card | `statement` | `image` |
| Human voice, manifesto, or memorable quote | `quote` | `statement` |
| 2 to 4 headline indicators / KPIs | `metrics` | `evidence` |
| Quantitative comparison with proportional bars | `evidence` | `metrics` |
| 2 or 3 options, scenarios, or before/after | `comparison` | `matrix` |
| Chronological sequence of phases or milestones | `timeline` | `process` |
| Step-by-step workflow or methodology | `process` | `timeline` |
| Positioning or prioritization across 2 axes | `matrix` | `comparison` |
| Photography, product shot, or visual case study | `image` | `cover` with `image` |
| Conclusion, requested decision, and action items | `close` | `statement` |

## Fields & Example JSON by Archetype

### 1. `cover`
- Required: `title`. Optional: `kicker`, `body`, `meta`, `image` (absolute path; triggers split cover), `dark`.
```json
{
  "kind": "cover",
  "kicker": "2026 PROPOSAL",
  "title": "Redesign the cultural experience with editorial clarity",
  "body": "A visual and narrative strategy to engage new audiences.",
  "meta": "Editorial Studio · December 2026"
}
```

### 2. `section`
- Required: `title`. Optional: `number`, `kicker`, `body`, `dark` (default `true`).
```json
{
  "kind": "section",
  "number": "01",
  "kicker": "CHAPTER ONE",
  "title": "Evidence and opportunity",
  "body": "What current data reveals and the immediate upside."
}
```

### 3. `statement`
- Required: `title`. Optional: `kicker`, `body`, `callout` (adds lateral `KEY IDEA` card), `source`, `dark`.
```json
{
  "kind": "statement",
  "kicker": "DIAGNOSIS",
  "title": "Audiences decide in ten seconds whether to keep reading",
  "body": "Cluttered formats dilute the message. A clear editorial system elevates comprehension and trust.",
  "callout": "One idea per slide. One functional accent. Light/dark rhythm."
}
```

### 4. `quote`
- Required: `quote` (or `title`). Optional: `source` (attribution), `meta`, `dark`.
```json
{
  "kind": "quote",
  "quote": "Editorial design does not decorate information: it makes thought visible.",
  "source": "Editorial Direction",
  "meta": "Guiding principle of the system"
}
```

### 5. `metrics`
- Required: `title`, `items` (2 to 4 objects: `{ value, label, unit?, detail? }`). Optional: `kicker`, `body`, `source`, `dark`.
```json
{
  "kind": "metrics",
  "kicker": "2026 TRACTION",
  "title": "Growth accelerated without increasing operational friction",
  "items": [
    { "value": "+42", "unit": "%", "label": "Recurring revenue", "detail": "Audited year-over-year comparison" },
    { "value": "94", "unit": "%", "label": "Net retention", "detail": "Active accounts older than 12 months" },
    { "value": "3.2", "unit": "×", "label": "Delivery speed", "detail": "From brief to final deliverable" }
  ],
  "source": "Internal Q3 report"
}
```

### 6. `evidence`
- Required: `title`, `values` (1 to 6 objects: `{ label, value, highlight? }`, values ≥ 0 with at least one > 0). Optional: `chartType`, `unit`, `body`, `source`, `kicker`, `dark`.
```json
{
  "kind": "evidence",
  "chartType": "bar",
  "title": "Direct channels convert at more than twice the baseline rate",
  "unit": "%",
  "values": [
    { "label": "Direct referrals", "value": 48, "highlight": true },
    { "label": "Organic search", "value": 31 },
    { "label": "Partnerships", "value": 24 },
    { "label": "Paid media", "value": 16 }
  ],
  "body": "Shifting 20 % of budget toward referrals and SEO improves net return.",
  "source": "Annual CRM export"
}
```

### 7. `comparison`
- Required: `title`, `columns` (2 to 3 objects: `{ title, text?, bullets?, highlight? }`). Optional: `kicker`, `source`, `dark`.
```json
{
  "kind": "comparison",
  "kicker": "SCENARIOS",
  "title": "Two viable paths to roll out the change",
  "columns": [
    { "title": "Incremental path", "bullets": ["Gradual template updates", "Lower initial friction", "Results in 6 weeks"] },
    { "title": "Integrated system", "highlight": true, "bullets": ["Unified editorial identity", "Automated InDesign production", "Scales across the whole team"] }
  ]
}
```

### 8. `timeline`
- Required: `title`, `items` (3 to 5 objects: `{ phase | date, title, text? }`). Optional: `kicker`, `source`, `dark`.
```json
{
  "kind": "timeline",
  "kicker": "ROADMAP",
  "title": "Staged rollout across four quarters",
  "items": [
    { "phase": "Q1", "title": "Core system", "text": "Tokens, typography, and grid." },
    { "phase": "Q2", "title": "Library", "text": "Archetypes and usage guides." },
    { "phase": "Q3", "title": "Pilot", "text": "Validation with real teams." },
    { "phase": "Q4", "title": "Scale", "text": "Full rollout and metrics." }
  ]
}
```

### 9. `process`
- Required: `title`, `steps` (3 to 5 objects: `{ step?, title, text? }`). Optional: `kicker`, `source`, `dark`.
```json
{
  "kind": "process",
  "kicker": "METHODOLOGY",
  "title": "Four steps from brief to editable InDesign file",
  "steps": [
    { "step": "01", "title": "Diagnosis", "text": "Audience, goal, and real sources." },
    { "step": "02", "title": "Narrative", "text": "Arc and action headlines." },
    { "step": "03", "title": "System", "text": "Palette, grid, and archetypes." },
    { "step": "04", "title": "Production", "text": "Editable INDD and visual review." }
  ]
}
```

### 10. `matrix`
- Required: `title`, `quadrants` (exactly 4 objects: `{ tag?, title, text? }` ordered top-left, top-right, bottom-left, bottom-right). Optional: `xAxis`, `yAxis`, `kicker`, `source`, `dark`.
```json
{
  "kind": "matrix",
  "kicker": "PRIORITIZATION",
  "title": "Focus on high-impact, fast-adoption initiatives",
  "xAxis": "IMPLEMENTATION EFFORT →",
  "yAxis": "IMPACT",
  "quadrants": [
    { "tag": "DO NOW", "title": "Core templates", "text": "Cover, thesis, metrics, and close." },
    { "tag": "PLAN", "title": "Automation", "text": "Integration with brand libraries." },
    { "tag": "MAINTAIN", "title": "Short guides", "text": "One-page style rules." },
    { "tag": "DROP", "title": "Ornament", "text": "Effects that reduce clarity." }
  ]
}
```

### 11. `image`
- Required: `title`. Optional: `image` (absolute path; draws editorial placeholder if omitted), `layout`: `'split-right'` (default) | `'split-left'` | `'full-bleed'` | `'caption-bottom'`, `kicker`, `body`, `source`, `dark`.
```json
{
  "kind": "image",
  "layout": "split-right",
  "kicker": "VISUAL CASE",
  "title": "Every image breathes inside a disciplined grid",
  "body": "When final photography is unavailable, the engine reserves a clean, proportioned placeholder.",
  "image": "/absolute/path/to/hero.jpg"
}
```

### 12. `close`
- Required: `title`. Optional: `kicker`, `body`, `actions` (up to 4 strings), `meta`, `dark`.
```json
{
  "kind": "close",
  "kicker": "DECISION",
  "title": "Launch the editorial pilot this week",
  "body": "We will deliver the first three master templates in five business days.",
  "actions": [
    "Confirm primary theme and format",
    "Share logo, palette, and brand fonts",
    "Approve the outline for the first 10 slides"
  ],
  "meta": "contact@editorialstudio.example"
}
```
