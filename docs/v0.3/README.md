# v0.3.0-dev write-up

- `WRITEUP.md` / `WRITEUP.pdf`: what was built, the name, how it follows the core idea, real vs stubbed, before/after audit, findings, next steps. Screenshots in `shots/` (downscaled JPEGs).
- `audit/`: the audit scripts and raw JSON results (see its README).
- `0011-the-field-kit.md`: a copy of ADR-0011 (the source of truth is `docs/adr/`).
- Full-size screenshots, the built single-file page and the patches are not in git (see `/workspace/out/base-v0.3/` on the box); the page rebuilds with `cd head && node build-eidola-base.mjs` into `head/dist/eidola-base-v0.3-dev.html`, which is tracked.
