# Storytelling & Narrative Design

A memorable presentation is not a data dump: it is a **sequence of mental-state shifts** guiding an audience from a familiar situation to a clear decision or conviction.

## 1. Universal Editorial Principles
- **One idea per slide**: if a slide needs two charts or two separate conclusions, split it in two.
- **Action titles**: the headline states the *finding or thesis*, never a generic section label.
  - ❌ *"Q1 Results"*
  - ✅ *"Retention rose 18 points after simplifying onboarding"*
- **Two-layer reading**: a busy executive should grasp the entire story by scanning only `kicker` + `title` + primary visual/metric. `body` adds nuance; `notes` holds the spoken script.
- **Cognitive budget**:
  - Headline: ideal ≤ 70 chars (warning > 95).
  - Body: ideal ≤ 280 chars (warning > 420).
  - Cards and columns: crisp, grammatically parallel phrases.

## 2. The 7 Built-in Narrative Arcs

### `pitch` — Investment / Project Pitch
Tension → Opportunity → Proof → Model → Plan → Decision.
Base cadence: `cover` · `statement` · `metrics` · `image` · `evidence` · `comparison` · `timeline` · `close`.

### `proposal` — Commercial or Creative Proposal
Diagnosis → Vision → Options → Methodology → Schedule → Value → Close.
Base cadence: `cover` · `statement` · `section` · `comparison` · `process` · `timeline` · `metrics` · `close`.

### `report` — Executive Report / Results (Minto Pyramid)
Conclusion first → KPIs → Chapter → Evidence → 2×2 Diagnosis → Comparison → Voice → Next steps.
Base cadence: `cover` · `metrics` · `section` · `evidence` · `matrix` · `comparison` · `quote` · `close`.

### `brand` — Brand Strategy & Narrative
Atmosphere → Manifesto → Chapter → Visual territory → 2×2 Positioning → Before/After → Applications → Close.
Base cadence: `cover` · `quote` · `section` · `image` · `matrix` · `comparison` · `image` · `close`.

### `keynote` — Keynote / Conference Talk (Sparkline)
Alternating contrast between "what is" and "what could be".
Base cadence: `cover` · `quote` · `statement` · `section` · `image` · `metrics` · `evidence` · `close`.

### `launch` — Product Launch
Shift in context → Reveal → Visual experience → How it works → Impact → Comparison → Rollout → Call to action.
Base cadence: `cover` · `statement` · `image` · `process` · `metrics` · `comparison` · `timeline` · `close`.

### `architectural` — Architectural / Territorial Project
Context → Constraints → Concept → Strategy → Development → Evidence → Outcome.
Base cadence: `cover` · `index` · `map-analytical` · `diagram-conceptual` · `sequence` · `axonometric` · `evidence` · `close`.

## 3. Rhythm & Polar Contrast (Light / Dark)
- Use `kind: "section"` (defaults to `dark: true`) as a **breathing pause** between acts.
- In decks with 6+ slides, include at least one dark or high-contrast divider to avoid visual fatigue.
- Alternate density: follow data-rich slides (`evidence`, `matrix`, `comparison`, `table`) with visual pauses (`quote`, full-bleed `image`, or `statement`).
- Never place 3 consecutive slides of the same `kind`.

## 4. Anti-Patterns (Avoid vs. Prefer)

| Avoid | Prefer |
| --- | --- |
| Descriptive labels ("Context", "Q3 Results") | Action titles stating the takeaway ("Retention rose 18 points after simplifying signup") |
| Dense paragraphs (> 420 chars) inside one frame | 1 idea per slide, brief `callout`, or split across 2 slides; move detail into `notes` |
| Charts (`evidence` / `metrics`) without unit or source | Always include `unit` (`%`, `M`, `×`) and a verifiable `source` |
| Decorative use of `accent` everywhere on the slide | Reserve `accent` for 1 focal signal (lead bar, peak metric, `highlight` column) |
| 3+ consecutive slides sharing the same archetype or density | Alternate dense evidence with breathing room (`section`, `quote`, full-bleed `image`) |
