# Editorial Design Systems

Inspired by OpenDesign's separation of **visual systems, templates, and skills**. Each system governs color, typography, light/dark polarity, and the 12-column grid as a coherent whole.

## The 8 Built-in Themes

| ID | Name | Personality | Base polarity | Accent |
| --- | --- | --- | --- | --- |
| `strategic-architectural` | Dir. 03 · Strategic / Architectural | Recommended core: diagrams, indexes, and spatial rigor (OMA/AMO, MVRDV) | Light (`#F4F2EC`) | Signal red (`#C83424`) |
| `conceptual-editorial` | Dir. 01 · Conceptual / Editorial | Cultural artifact, expressive serif, and active whitespace (Pentagram, Borsche, Stripe Press) | Cream (`#F7F4ED`) | Terracotta (`#A63A1F`) |
| `analytical-research` | Dir. 02 · Analytical / Research | Modular evidence, crisp charts, and annotations (The Pudding, Accurat, IEA-PVPS) | Cool white (`#F9FAFB`) | Analytical blue (`#005F9E`) |
| `swiss` | Swiss Editorial | Precision, structural clarity, high contrast | Light (`#F4F2EC`) | Editorial red (`#C83424`) |
| `magazine` | Editorial Magazine | Editorial warmth, expressive serif, generous margins | Cream (`#FAF6EE`) | Terracotta (`#A64322`) |
| `institutional` | Contemporary Institutional | Executive authority, rigor, and restraint | White (`#FFFFFF`) | Cobalt blue (`#0057A8`) |
| `nocturnal` | Nocturnal Keynote | Stage presence, high-impact dark canvas | Dark (`#111317`) | Amber (`#E09F3E`) |
| `botanical` | Botanical & Sustainability | Organic calm, contemporary tone | Stone (`#F6F5F0`) | Sage green (`#2E6F5E`) |

## The 8 Semantic Color Tokens

| Token | Role | WCAG Rule |
| --- | --- | --- |
| `paper` | Primary slide background | — |
| `ink` | Primary body copy and headlines | ≥ 4.5:1 against `paper` and `surface` |
| `accent` | Single focal chromatic signal (bars, rules, key metrics, highlights) | ≥ 3.0:1 against `paper` |
| `muted` | Secondary copy, folios, axes, and metadata | ≥ 4.5:1 against `paper` and `surface`; ≥ 3.0:1 against `darkPaper` (dividers) |
| `surface` | Cards, chart tracks, and subtle containers | Maintain ≥ 4.5:1 with `ink` and `muted` |
| `rule` | Structural grid hairlines and dividers | Subtle |
| `darkPaper` | Contrast slide background (`dark: true` / `section`) | — |
| `darkInk` | Text placed on `darkPaper` | ≥ 4.5:1 against `darkPaper` |

> In `nocturnal` (dark by default), `darkPaper` and `darkInk` invert to a light canvas so contrast slides deliver breathing room.

## Print Preflight (`a4-landscape`)

By default, the engine generates **RGB** swatches with zero bleed, optimized for screens and digital PDFs. When targeting offset or digital print with `a4-landscape`:
1. Enable `printReady: true` in `plan_deck` or `render_indesign` to apply **3 mm bleed (`8.5 pt`)**, extend `ED Background` and full-bleed imagery to the bleed edge, and create **CMYK** process swatches from document creation.
2. Convert final output profile to your printer's ICC target (e.g., ISO Coated v2 or SWOP).
3. Verify linked images reach **≥ 280–300 effective DPI** at placed size (InDesign reports real `effectivePpi`) and confirm zero missing fonts or overset text in Preflight.
4. Export **PDF/X-4** with crop marks only if requested by the print vendor.

## Typographic Hierarchy & Fallbacks

Each theme defines ordered font stacks (`display`, `body`, `mono`) using InDesign's native `"Family\tStyle"` syntax. The engine checks `f.isValid && f.status == FontStatus.INSTALLED` and records any substitution in `fontFallbacks`.

- **Display**: headlines (`Display`, `DisplayXL`, `Title`, `CardTitle`, `Stat`, `Quote`). Slightly negative tracking (`-5` to `-20`) for editorial tension.
- **Body**: reading copy (`Subtitle`, `BodyLg`, `Body`, `Caption`). Generous leading (~1.35× to 1.48×).
- **Mono**: structural metadata (`Kicker`, `Folio`, `AccentLabel`, `NumRight`, `ActionNum`). Open tracking (`+40` to `+90`) for technical precision.

## Formats & 12-Column Grid

| Format | Dimensions (pt) | Margin | Columns | Gutter |
| --- | --- | --- | --- | --- |
| `16:9` | `960 × 540` | `48 pt` | `12` | `16 pt` |
| `16:10` | `960 × 600` | `48 pt` | `12` | `16 pt` |
| `4:3` | `960 × 720` | `48 pt` | `12` | `16 pt` |
| `a4-landscape` | `842 × 595` | `42 pt` | `12` | `14 pt` |

Layouts scale proportionally using separate horizontal/vertical axes (`SX = width / 960`, `SY = height / 540`) and a conservative uniform typographic scale (`Math.min(SX, SY)`), preventing overset boxes on narrower (`a4-landscape`) or taller (`4:3`) formats.

## Native InDesign Layers

Each document builds 5 ordered layers (bottom to top) for clean studio editing:
1. `ED Background` — full-bleed color canvases and full-bleed imagery.
2. `ED Grid` — structural rules, `surface` cards, axes, and chart tracks.
3. `ED Content` — headlines, body text, metrics, diagrams, and placed graphics.
4. `ED Folios` — running header, source/footer line, and auto page numbering (`01 / 08`).
5. `ED Notes` — speaker notes (hidden and non-printing).

## Brand Customization

To adapt an existing brand identity, pass `colors`, `typography`, or a portable `brandProfile` to `plan_deck`:
```json
{
  "theme": "swiss",
  "colors": {
    "accent": "#004E64",
    "paper": "#F8F9FA"
  },
  "typography": {
    "display": ["Inter\tBold", "Helvetica Neue\tBold", "Arial\tBold"],
    "body": ["Inter\tRegular", "Helvetica Neue\tRegular", "Arial\tRegular"]
  }
}
```
Always run `validate_deck` to verify custom brand palettes pass WCAG AA contrast thresholds.
