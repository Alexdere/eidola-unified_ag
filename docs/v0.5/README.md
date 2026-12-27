# v0.5-dev docs

- `WRITEUP.md` / `WRITEUP.pdf` — what changed, coherence results, the Chrome extension really loaded, tests, real vs limited, next options.
- `coherence.json` — per-surface results of `head/coherence.mjs` (session reload and dump box vs the original, tick for tick).
- `cx-results.json` — `head/cx.mjs`: the Chrome builder end to end, including loading the exported folder in Chromium.
- `screenshots/` — compressed JPGs of every screenshot in the write-up.
- Parked features and the audit: `../PARKED.md`.

Rebuild and re-run: `cd head && node build-eidola-base.mjs && npm test` (needs `npx playwright install chromium` for the extension load step in `cx.mjs`).
