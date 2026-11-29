# Performance: before and after the 2.0 redesign

Measured on 2026-11-29 in this repository's environment (Linux, Playwright Chromium 1255, production builds served locally). Same method both times.

| Measure | 1.x | 2.0 | Method |
| --- | --- | --- | --- |
| First load, uncompressed bytes | 79,847 | 345,515 | Sum of response bodies on the first screen (1.x sign-in, 2.0 welcome) |
| Visual assets on first load (fonts + images) | 284 (one SVG; no font shipped) | 87,484 | Same capture, `.woff2/.webp/.png/.svg` only. Budget: about 500 KB |
| JavaScript, gzip -9 | n/a (51 KB raw) | 69.5 KB main + 11.0 KB lazy (PIN hashing) | `gzip -9c` of `dist/assets` |
| CSS, gzip -9 | n/a (27 KB raw) | 7.1 KB | same |
| Route change at 4x CPU throttle, frame p50 / p95 / max | 16.7 / 83.3 / 183.3 ms | 16.7 / 16.7–16.8 / 50–100 ms | rAF frame intervals for 1.5 s after a hash change, Chrome DevTools CPU throttling 4x |

Why 2.0 ships more bytes: 1.x needed a running Java server and loaded no fonts. 2.0 carries its whole data layer (Dexie), both languages and the self-hosted Barlow faces so it can run offline. After the first visit everything comes from the service worker cache.

Why the frames improved: 1.x rebuilt the whole page shell with `innerHTML` on every route change. 2.0 renders the shell once and only swaps the content region; animations use `transform` and `opacity` only, and they turn off in low-power mode or with `prefers-reduced-motion`.

Not measured here: real low-end Android hardware, Safari/WebKit, and Firefox. The 4x throttle is an approximation of a slow device, not a replacement for one.
