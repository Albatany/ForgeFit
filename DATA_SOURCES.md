# Data sources

ForgeFit bundles its exercise library so it works offline. This file says where every piece of data comes from, under which licence, and how far it was checked. The build is repeatable:

```bash
node scripts/exercises/fetch-sources.mjs
node scripts/exercises/build.mjs
```

## Exercise library

| Source | What ForgeFit takes | Licence | Pinned version |
| --- | --- | --- | --- |
| [free-exercise-db](https://github.com/yuhonas/free-exercise-db) | Facts only: exercise name, primary and secondary muscles, equipment, level, category, mechanic | [Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md) (public domain dedication) | commit `f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5` |
| ForgeFit authors | Steps, common mistakes, safety notes, breathing cues, Indonesian names, simulation patterns for the verified core | MIT, with the rest of the code | `scripts/exercises/curated.js` |
| [ExRx.net](https://exrx.net) | Nothing is copied. Each verified exercise was checked against its ExRx page (target and synergist muscles, preparation and execution) on 2026-11-29. The page URL is stored with the exercise and shown in the app. | Not redistributed | n/a |

Not used:

- **free-exercise-db instructions and photos.** The dataset says it is public domain, but it was restructured from [wrkout/exercises.json](https://github.com/wrkout/exercises.json) and the origin of that text and those images is not documented. To stay safe, ForgeFit writes its own text and draws its own figures.
- **wger.** Its exercise data is CC-BY-SA per entry and its public API is disallowed in `robots.txt` (`Disallow: /api/v2`). It would mainly have added translations, and there were almost no Indonesian ones to gain. During planning, two API requests were made before the robots.txt check; nothing from them is used.
- **ACE exercise library.** Automated access is blocked by a bot challenge, so it was not used.

## Verification status

- **Verified (39 exercises):** every exercise from ForgeFit 1.x plus 15 common additions. For each one, the muscle mapping was compared with the ExRx page and the free-exercise-db entry, and the written steps were checked against the ExRx execution description. These exercises have steps, mistakes, safety notes, breathing cues and, where a pattern exists, a movement simulation.
- **Unverified (837 exercises):** name, muscles and equipment from free-exercise-db only. You can log them and search them, but they have no written steps and no simulation yet. The app labels them "Not yet verified".

Primary-muscle agreement between ForgeFit's verified core and free-exercise-db: 35 of 39. The four differences are deliberate and follow ExRx:

| Exercise | free-exercise-db | ForgeFit | Why |
| --- | --- | --- | --- |
| Barbell row, dumbbell row, seated cable row | middle back | middle back + lats | ExRx lists the target as the back in general (lats, middle trapezius, rhomboids) |
| Hammer curl | biceps | forearms (biceps assisting) | ExRx target is the brachioradialis |

Weak or partial claims, shown in the app as a note on the exercise:

- **Hanging knee raise:** ExRx names the hip flexors as the target; the abs work dynamically only when the pelvis curls up. ForgeFit has no hip-flexor region, so it stays under abs with a note.
- **Romanian deadlift:** the ExRx page has no muscle list; muscles were taken from the closely related straight-leg deadlift page.
- **Deadlift:** ExRx lists the spinal erectors as the target (working isometrically); the hips and legs are listed as synergists.
- **Goblet squat:** checked against the ExRx dumbbell front squat, the closest page.
- **Side plank:** the obliques are the main muscles; ForgeFit groups obliques with the abs.

## Muscle names

ForgeFit uses the 17 muscle groups from free-exercise-db: abdominals, abductors, adductors, biceps, calves, chest, forearms, glutes, hamstrings, lats, lower back, middle back, neck, quadriceps, shoulders, traps, triceps. ExRx's finer muscles were mapped as follows: pectoralis major to chest; all deltoid heads, supraspinatus, infraspinatus and teres minor to shoulders; latissimus dorsi and teres major to lats; middle and lower trapezius and rhomboids to middle back; upper trapezius to traps; erector spinae to lower back; brachialis to biceps; brachioradialis to forearms; gluteus maximus to glutes; adductor magnus to adductors; gastrocnemius and soleus to calves; rectus abdominis and obliques to abdominals.

## Fonts, icons, illustrations, mascot

See [NOTICE](NOTICE) for every licence. In short: Barlow and Barlow Condensed (SIL OFL 1.1, via `@fontsource`), original line icons and illustrations (MIT with the code), the ForgeFit mascot and dumbbell logo (all rights reserved, not covered by the MIT licence).
