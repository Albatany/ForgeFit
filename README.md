# ForgeFit

A gym journal that lives on your device. Plan workouts, log every set, learn how each exercise is done and which
muscles it works, and see your progress. It works without an account and without internet, on the web, Android,
iOS, Windows, macOS and Linux.

![Overview on a laptop: weekly goal, next workout and this month's numbers](docs/screenshots/overview-desktop.png)

## What it does

**Logs your training.** Build plans, start a workout, tick off sets, run the rest timer and save. A half-finished
workout survives a closed tab or a dead battery. Cardio sessions take minutes, distance or effort.

**Explains the exercises.** 876 exercises with the muscles they train on a body map. The 39 most common ones are
checked by hand and come with steps, cues, safety notes and a simple animation of the movement. The rest say plainly
that they have not been checked yet.

![Bench press page with the movement animation and the muscles it works](docs/screenshots/exercise-desktop.png)

**Shows progress.** Weekly sessions and volume, body weight trend, personal records, active-week streaks and
achievements that never reward training every day or losing weight fast.

**Estimates energy and recovery.** Calories for the day, protein, fat, carbs and fluids, and when each muscle group
is likely ready again. Every number is a range, and every one has a "Why this number?" that names the formula and
its source ([docs/science.md](docs/science.md)).

![Nutrition targets as ranges, with the reasoning one tap away](docs/screenshots/nutrition-desktop.png)

**Keeps profiles apart.** Several people can share one device, each with a separate profile, an optional PIN and
their own data. Moving from ForgeFit 1.x? Import its JSON export, or read an old 1.x database with the bundled
exporter in `tools/legacy-export`.

## Free, and what the plans add

Your journal, logging, records, the body map, safety notes, calorie estimates, recovery, backups to a file and
importing are free and stay free. The optional Plus and Pro plans add depth: every movement animation, full
nutrition targets, unlimited chart history, all leaderboards and cloud backup.

![Plans compared side by side, in rupiah or dollars](docs/screenshots/plans-desktop.png)

Payments in this release are test payments only. No real money moves.

## Optional cloud account

An account is only needed for cloud backup, buying a plan and the leaderboards. It is linked to one local profile.
The cloud stores your email, plan, the backups you make and, if you join a leaderboard, a nickname and per-session
totals. Exercise names, notes and body data are never sent. You can download or delete everything from the
Account screen.

Leaderboards are opt-in, show only a nickname, an avatar and a total, and label every value as self-reported.
Entries that look unlikely wait for a check before they count.

<p>
  <img src="docs/screenshots/overview-phone.png" alt="Overview on a phone" width="260">
  <img src="docs/screenshots/achievements-phone.png" alt="Achievements on a phone" width="260">
</p>

## Get it

- **Web**: open [forgefit-albatany.vercel.app](https://forgefit-albatany.vercel.app) and install it from the browser
  menu to use it offline.
- **Android, Windows, macOS, Linux**: download from the [releases page](../../releases). Each release lists SHA-256
  checksums in `SHA256SUMS.txt`.
- **iOS**: build it yourself with Xcode for now (see [CONTRIBUTING.md](CONTRIBUTING.md)).

Your data stays on the device you use. Download a backup from Settings now and then: a browser can clear site data,
and a backup file is the safest copy of your history.

## For developers

[CONTRIBUTING.md](CONTRIBUTING.md) covers setup, tests and the project layout,
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the pieces fit, and
[SECURITY.md](SECURITY.md) says how to report a vulnerability.

## License

The code is MIT licensed ([LICENSE](LICENSE)). The ForgeFit name, logo and mascot are not part of that license;
see [NOTICE](NOTICE) for them and for third-party licenses. Exercise data sources are listed in
[DATA_SOURCES.md](DATA_SOURCES.md).

Estimates in ForgeFit are general information, not medical advice.
