# Product

<!-- impeccable:product-schema 1 -->

<!-- Written 2026-11-29 from the owner's 2.0 brief and the 1.x codebase. The init interview was not run because the owner asked not to be asked again after approving Phase 0; facts marked (inferred) come from the brief and code, not from an interview answer. -->

## Platform

web

One web codebase, shipped as a PWA and wrapped by Capacitor (Android, iOS) and Tauri (Windows, macOS, Linux). The wrappers do not change the design language.

## Users

People who train in a gym and want to keep track of it: logging sets between exercises on a phone, checking progress on a laptop later. Beginners who need to know which exercise trains which muscle and how to do it safely, and regular lifters who care about volume, personal records and consistency. (inferred from the brief)

Secondary: the owner as administrator (hidden admin panel), and anyone who joins the opt-in global leaderboard.

## Product Purpose

ForgeFit is a training journal that works without internet. It plans workouts, logs every set, explains exercises with a muscle map and simple movement simulations, estimates calories and recovery, and turns consistency into achievements. Success means people keep logging week after week and train safely.

## Positioning

Offline-first with several separate profiles on one device: the core never needs an account or a connection, and local data is never locked behind a paid plan. Paid plans add depth (all simulations, full nutrition, unlimited analytics, cloud backup, all leaderboards), not access to the user's own records.

## Operating Context

- Used on the gym floor between sets, one-handed, often in dim or mixed light, sometimes with sweaty hands; then at home on a laptop or desktop to review.
- Low-end phones and old laptops are in scope.
- English is the default language; Indonesian ships too. Prices in IDR or USD.
- Several family members or training partners may share one device, each with their own profile.

## Capabilities and Constraints

- Carried from 1.x: workout plans (create, edit, duplicate, delete), workout logger with rest timer and resumable draft, history with search and date range, weekly charts, total volume (sum of weight x completed reps), active-week streak, body-weight log and trend, personal records, weekly goal and target weight, JSON export, sample data.
- New in 2.0: local profiles with optional PIN, import/restore, muscle map (male and female, front and back), exercise library with Visual and Standard modes, session summary, calorie and nutrition estimates, recovery guidance, achievements, plans (Free, Plus, Pro, Lifetime), sandbox payments, global opt-in leaderboard, cloud backup, hidden admin panel.
- Weights in kg, distance in km.
- All guidance is general, shown as labelled estimates with "Why this number?", and never replaces a coach or doctor.

## Brand Commitments

- Name: ForgeFit. Wordmark "forge" + "fit".
- The dumbbell logo `assets/icon.svg` (lime square, dark dumbbell) stays unchanged.
- The mascot `ForgeFit-Maskot.png` (pixel-art fiery big-cat head) is used exactly as supplied: no edits, recolouring, cropping or redrawing. Resized copies only.
- Voice: a developer talking straight to the user. Warm, plain, "you". Motivation is original; no quotes attributed to famous people.

## Evidence on Hand

- Mascot image (repo root), dumbbell icon set (`src/main/resources/static/assets/` in 1.x).
- No real users, testimonials, metrics or press exist. Leaderboard and screenshots use clearly labelled demo data.

## Product Principles

1. The core works offline, every time.
2. Your data is yours: always exportable, never held hostage.
3. Safety before motivation: no reward for crash dieting or skipping rest.
4. Numbers come with their reasons and their uncertainty.
5. Light enough for the cheapest phone in the gym.

## Accessibility & Inclusion

WCAG 2.2 AA contrast, 44 px touch targets, full keyboard use on desktop, labels on every control, `prefers-reduced-motion` plus an automatic low-power motion mode on weak devices.
