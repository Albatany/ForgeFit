---
name: ForgeFit
description: Offline-first gym journal; a warm iron workspace lit by the mascot's yellow.
colors:
  bg: "#140f0e"
  surface-1: "#1b1617"
  surface-2: "#241e1f"
  surface-3: "#2e2627"
  line: "#3d3334"
  line-strong: "#5c4f50"
  line-input: "#83757a"
  text: "#f6f1ea"
  text-muted: "#bdb1aa"
  text-subtle: "#978a84"
  accent: "#ffe94d"
  accent-press: "#f5d81f"
  accent-soft: "#3a3313"
  on-accent: "#2a0707"
  heat: "#ff8a1f"
  heat-soft: "#3d2413"
  ember: "#d55d01"
  success: "#c9f27a"
  success-soft: "#27311a"
  on-success: "#18200c"
  danger: "#ff6b5e"
  danger-fill: "#e3261c"
  danger-soft: "#3d1a17"
typography:
  display:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0em"
  h1:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.1
  h2:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
  h3:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.3
  stat:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.1
  caption:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.3
rounded:
  sm: "6px"
  md: "10px"
  lg: "16px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
  "12": "48px"
  "16": "64px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
    height: "44px"
  button-primary-active:
    backgroundColor: "{colors.accent-press}"
  button-secondary:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.danger-fill}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    height: "44px"
  input:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
    height: "44px"
  panel:
    backgroundColor: "{colors.surface-1}"
    rounded: "{rounded.lg}"
    padding: "24px"
  chip:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.pill}"
    height: "36px"
  chip-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
---

# Design System: ForgeFit

## Overview

**North star: the gym floor after dark.** Warm iron surfaces, rubber-black floors, and one colour that means "go": the mascot's electric yellow, used the way a gym uses safety yellow on plate edges and floor markings. Heat (orange) marks effort and streaks, the logo's lime marks work completed, red marks danger. Everything else is quiet so the numbers can be read between sets.

ForgeFit is an Operate surface. Ambition shows as precision: big legible numbers, 44 px targets, one primary action per screen, motion only where it explains a state change or celebrates real progress.

The 2.0 system evolves the 1.x dark workspace rather than replacing it. Kept: dark ground, left sidebar on desktop, panels, original line icons and SVG charts, the dumbbell logo. Changed: palette re-tuned to the mascot, a shipped type pair (1.x named Inter but never loaded it), a 4 px spacing scale, three radii, bottom navigation on phones, no eyebrow labels.

## Colors

### Primary
- **Forge Yellow** `#ffe94d` (`--c-accent`): primary buttons, focus ring, current nav item, selection, the one number that matters on a screen. Text on it is **Maroon Ink** `#2a0707` (15:1).

### Secondary
- **Heat** `#ff8a1f` (`--c-heat`): streaks, intensity, achievement tiers, primary muscles on the body map. **Ember** `#d55d01` for secondary muscles and second-series charts.
- **Lift Lime** `#c9f27a` (`--c-success`): completed sets, goals reached, "verified" marks. Derived from the logo.

### Tertiary
- **Alarm Red** text `#ff6b5e`, fill `#e3261c`: destructive actions and errors only.

### Neutral
- Ground `#140f0e`, surfaces `#1b1617` → `#2e2627` (each step lighter = higher), lines `#3d3334` / `#5c4f50`, input borders `#83757a` (≥3:1 on every surface).
- Text `#f6f1ea` (16.9:1), muted `#bdb1aa` (9:1), subtle `#978a84` (5.7:1 on ground; never on surface-3).

### Named Rules
- **One yellow per view.** Yellow is the call to act. If two things are yellow, one of them is wrong. Badges are neutral by default; primary muscles use heat.
- **Colour names a role, never decoration.** Orange = effort, lime = done, red = danger. No gradients on text, no glass.

## Typography

**Barlow** (body, UI) and **Barlow Condensed** (display and numbers), both OFL, self-hosted from `@fontsource`, Latin subset. Condensed numerals with `font-variant-numeric: tabular-nums` keep stats and set tables aligned. Three weights ship: 400 and 600 (Barlow), 700 (Barlow Condensed, display only).

### Hierarchy
| Role | Face | Size | Weight |
| --- | --- | --- | --- |
| display / celebration | Barlow Condensed | 40 / 56 px | 700 |
| h1 (page title) | Barlow Condensed | 32 px | 700 |
| h2 (panel title) | Barlow | 24 px (20 on phones) | 600 |
| h3 | Barlow | 20 px | 600 |
| stat value | Barlow Condensed | 32 px, tabular | 600 |
| body | Barlow | 16 px / 1.55 | 400 |
| label | Barlow | 14 px | 600 |
| meta | Barlow | 14 px | 400 |
| caption, chart tick | Barlow | 12 px | 400 |

### Named Rules
- **No eyebrows, no tracked capitals.** Labels are sentence case at 14 px. Headings carry their own weight.
- Nothing under 12 px; nothing interactive under 14 px.
- **Chart ticks** are SVG text in viewBox units: 13 units on wide screens and 20 on phones, which render at about 12 px once the chart scales to its container.

## Layout

- 4 px spacing scale (`--space-1` … `--space-16`). More space above a heading than below it.
- Content container max 1200 px, centred; gutters grow at 1920 px, grids do not.
- Phone (< 600 px): one column, bottom tab bar (Overview, Workouts, Exercises, Progress, More), sticky primary action above it when a screen has one.
- Tablet (600–899 px): two-column grids, bottom tab bar stays.
- Desktop (≥ 900 px): left sidebar 240 px, two to four column grids.
- Grid tracks use `minmax(0, 1fr)`; tables turn into stacked rows under 600 px; `overflow-x: clip` on `html` and `body`.

## Elevation & Depth

Elevation by lightness: ground → surface-1 (panels) → surface-2 (rows, inputs inside panels) → surface-3 (hover, pressed). One shadow, `--shadow-float`, only for dialogs, sheets and toasts. No backdrop blur (too costly on low-end GPUs); the dialog scrim is a flat 72% maroon-black.

## Shapes

Radii: 6 px (inputs, chips, badges), 10 px (buttons, list rows), 16 px (panels, dialogs, sheets), pill for chips and the progress track. One radius per nesting level. 1 px borders.

## Components

### Buttons
Primary: yellow fill, maroon ink, 44 px tall, 10 px radius, semibold 16 px. Secondary: surface-2 fill, 1 px line-strong border. Ghost: text only with 44 px hit area. Danger: red fill, white text, only inside confirmations. States: hover lifts lightness one step; `:active` scales to 0.98; `:focus-visible` 2 px yellow ring offset 2 px, instant; disabled uses surface-2 fill, subtle text, `not-allowed` cursor and the `disabled` attribute.

### Chips
Pill, 36 px tall inside a 44 px hit row, surface-2 fill; selected: accent-soft fill + yellow text + 1 px yellow border.

### Cards / Containers
Panels: surface-1, 16 px radius, 24 px padding (16 on phones), 1 px line border. Never a panel inside a panel; inner groups use surface-2 rows.

### Inputs / Fields
44 px tall, ground fill, 1 px `--c-line-input` border, label above in 14 px medium, help text 14 px muted, error text in alarm red with an icon. Focus: yellow border plus ring.

### Navigation
Desktop sidebar: logo + wordmark, grouped links with icons, current item yellow-soft fill with yellow icon. Phone: bottom bar with five 44 px targets and text labels; "More" opens a sheet.

### Progress ring (signature)
Weekly goal ring: one arc per planned session (18° gaps, round caps, 10-unit stroke). Done arcs in heat, the rest in line-strong; done arcs scale and fade in one after another (transform/opacity only). Count-up numbers animate once on first view and render final values immediately in low-power mode.

### Achievement badge (signature)
SVG plate shape (a weight plate seen face-on) with tier rim colour (bronze ember, silver muted, gold yellow). Locked badges show the silhouette at 30% opacity with progress text.

## Do's and Don'ts

### Do:
- Show the number first, then its meaning, then its reason ("Why this number?").
- Keep one primary action per screen, in yellow.
- Use the mascot as itself, small and occasional: welcome, empty states, unlocks, offline, 404, about.

### Don't:
- Don't recolour, crop or redraw the mascot or the dumbbell logo.
- Don't use eyebrow labels, tracked capitals, glass, gradient text or one-sided accent borders.
- Don't animate layout properties; never more than one celebratory motion at a time.
- Don't put motivational slogans in more than one place on a screen.
