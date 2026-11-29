# ForgeFit 1.x UI audit (before the 2.0 redesign)

Date: 2026-11-29. Target: `src/main/resources/static` (1.x), rendered from `runtime/forgefit.jar` with a demo account and sample data. Screenshots at 375, 768, 1280 and 1920 px are in `docs/design/before/` (WebP). No files were changed by this audit.

Tools: impeccable `context` + `audit` + detector, hallmark `audit` (sloplint, `--scope app`; its render tier did not run because puppeteer-core is not installed, so its findings are static), Playwright screenshots, Chrome DevTools CPU throttling.

## Baseline measurements

| Measure | Value | How |
| --- | --- | --- |
| First load, uncompressed | 79,847 bytes (app.js 51,331; app.css 26,886; index 1,169; icon 284) | Playwright response bodies, sign-in screen |
| Fonts loaded | none (Inter is named but never shipped; the OS fallback renders) | network log |
| Frame times on a route change at 4x CPU throttle | p50 16.7 ms, p95 83.3 ms, max 183.3 ms (55 frames over 1.5 s) | rAF sampling while switching #overview to #progress |

The long frames come from rebuilding the whole shell with `innerHTML` on every hash change.

## Audit health score (impeccable)

| # | Dimension | Score | Key finding |
| --- | --- | --- | --- |
| 1 | Accessibility | 2 | 9 to 11 px text throughout, 34 px icon buttons and 20 px checkboxes on touch, `.nav-label` muted text at ~4.6:1 at 10 px |
| 2 | Performance | 3 | Tiny payload, but full-shell `innerHTML` re-render per route gives 83 ms p95 frames at 4x throttle |
| 3 | Theming | 1 | 71 colour literals outside the token block, no spacing scale (170 off-scale values), radii 4 to 20 px in 10 variants |
| 4 | Responsive | 2 | Page overflows to 477 px at a 375 px viewport; weekly goal panel hidden below 950 px |
| 5 | Implementation integrity | 2 | Coherent dark-lime look, but motivational copy repeated in four places per screen and one lime used for every role |
| **Total** | | **10/20** | **Acceptable: significant work needed** |

## Findings by severity

### P1

- **Horizontal overflow on phones.** `overview` at 375 px renders 477 px wide (see `before/overview-375.webp`); the session table's `white-space: nowrap` pushes its grid track. Fix: `minmax(0, 1fr)` tracks and a card list instead of a table on narrow screens.
- **Weekly goal disappears on phones and tablets.** `.goal-panel{display:none}` at `max-width:950px` and `420px` (`app.css:37,40`). The only goal-progress view is gone on the devices people carry to the gym.
- **Text too small.** Body 14 px, labels 10 to 11 px, stat footers 9 to 10 px on mobile (`app.css:30,38`). Fails comfortable reading and pushes contrast margins.
- **Touch targets under 44 px.** `.icon-button` 34 px (28 px in the plan builder), set checkboxes 20 px, chips ~30 px tall (`app.css:28,32,33`).
- **Hamburger shows on desktop.** `.icon-button{display:inline-flex}` overrides `.mobile-menu{display:none}` (`app.css:28` order). It opens nothing useful at 1280 px.

### P2

- **One lime for every role.** Active nav, primary button, hero background, toast, positive numbers, links and focus ring all share `--accent`. Success, selection and action are not distinguishable.
- **Eyebrows and tracked capitals everywhere** (`.eyebrow`, `.nav-label`, table heads, badges): hallmark gate 67 and impeccable both flag it; they add noise without information.
- **Motivational copy stacked.** Page head + hero + sidebar quote + footer each carry a slogan on the overview ("Make every rep matter", "Show up. Get stronger.", "Consistency is your superpower", "Progress over perfection"). The data the user came for starts below the fold at 1280x800.
- **No spacing or radius system.** Paddings like 23, 19, 17, 29 px; ten radius values.
- **Disabled state is opacity only** (`button:disabled{opacity:.55}`), hallmark 39a.
- **Ring animates `stroke-dasharray`** (paint, not transform/opacity) and bar hover animates `fill`.
- **Glass blur on the dialog backdrop** (`backdrop-filter: blur(5px)`) is costly on low-end GPUs.
- **Mixed-case bug:** plan badge renders "Push DAY" (`app.js` overview, `${focus} DAY`).
- **"56.8 k kg"** unit stacking on the volume stat.

### P3

- Breadcrumb "My workspace / Overview" repeats the nav and the page title.
- Day strip uses single letters (two "S", two "T") with no accessible day names beyond `title`.
- Toast sits bottom-centre over content on phones.

## Hallmark audit (no edits)

sloplint, static tier: 79 FAIL, 174 REFLEX, 6 WARN across 3 files. Verified:

- 48 (colour literals outside tokens) x71: confirmed.
- 67 (tracked capitals as labels) x3: confirmed (`.nav-label`, `.eyebrow`, `.auth-pitch .eyebrow`).
- 34 (no `overflow-x: clip` on html/body): confirmed, and it matches the real overflow above.
- 39a (disabled by opacity alone): confirmed.
- 38iii (accented `em` inside the auth headline): confirmed.
- 24b (off the 4 px scale) x170: confirmed.
- 26a ("no :focus-visible anywhere"): **false positive**. `app.css:2` defines `:focus-visible{outline:2px solid var(--accent)}`; the linter checked the HTML files without the stylesheet.
- 26b (no `:active` states): confirmed.
- WARN 29 glass backdrop, F3 no `text-wrap: balance`, F6 `.goal-number` without tabular numerals: confirmed.

Lightest depth that settles these: a restyle (system: colour, type, spacing, states). The overview's hierarchy problem (slogans above data) needs a recomposition of that one screen, which falls inside the 2.0 rebuild anyway.

## What works and stays

- Dark, calm workspace that suits use between sets; clear sidebar navigation.
- Honest data copy: volume definition, "only checked sets are saved", sample-data labelling.
- Original SVG icons and charts with text alternatives; skip link; `prefers-reduced-motion` respected.
- The dumbbell logo (`assets/icon.svg`) stays unchanged as the brand mark.
- Workout logger structure (set rows, rest timer, draft resume) is sound and is kept.

## Recommended actions (for the 2.0 build)

1. [P1] `/impeccable adapt`: fix overflow, keep the goal ring on every size, 44 px targets.
2. [P1] `/impeccable typeset`: 16 px body, a real shipped type pair with tabular numerals.
3. [P2] `/impeccable colorize`: role-based palette from the mascot (action, success, heat, danger).
4. [P2] `/impeccable layout`: 4 px spacing scale, data before slogans on the overview.
5. [P2] `/impeccable distill` + `/impeccable clarify`: one motivational line per screen at most.
6. [P2] `/impeccable animate`: transform/opacity only, ring via rotation/opacity, no backdrop blur.
7. `/impeccable polish` last.
