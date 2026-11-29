# Changelog

All notable changes to ForgeFit. Versions follow [Semantic Versioning](https://semver.org/).

## 2.0.0 (unreleased)

A rewrite. ForgeFit no longer needs a server or an account.

### Added
- Works offline on the web, Android, iOS, Windows, macOS and Linux.
- Several local profiles per device, each with its own database and an optional PIN.
- 876 exercises with a muscle map; 39 checked by hand with steps, cues, safety notes and movement animations.
- Calorie, nutrition and recovery estimates shown as ranges, each with its formula and source.
- Cardio logging, session summaries and rule-based achievements.
- Optional cloud account: cloud backup, Plus and Pro plans, opt-in leaderboards, account export and deletion.
- English and Indonesian.
- Hidden admin panel for the operator, with TOTP and an audit log.

### Changed
- New interface and design system; plans can be shown in rupiah or dollars.
- Backups are JSON files you keep; 1.x exports import into a profile.

### Removed
- The Spring Boot server and the server-side account system of 1.x. `tools/legacy-export` reads an old 1.x
  database so nothing is lost.

### Known limitations
- Payments are sandbox only.
- The 3D body mode is not built yet.
- iOS builds are not produced by CI.

## 1.0.0

First release: a Java and Spring Boot gym journal with accounts, workout plans, session logging, charts and
body-weight tracking.
