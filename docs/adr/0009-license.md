# ADR-0009 · License

**Status:** ACCEPTED — GNU AGPL-3.0-or-later (Dual-Licensed)

## Context
Previously the tree carried no license (`LICENSE-PENDING.md`), which blocked open use, copying, and modification.

## Decision
Adopt a **dual-licensing and cryptographic provenance stack**:
- **Open-source & non-commercial default:** Verbatim **GNU Affero General Public License, Version 3 or later** (`AGPL-3.0-or-later`) in [`LICENSE`](../../LICENSE), preserving strong copyleft including network/SaaS use and requiring intact attribution via [`NOTICE`](../../NOTICE).
- **Commercial / proprietary option:** Separate commercial license policy documented in [`COMMERCIAL_LICENSE.md`](../../COMMERCIAL_LICENSE.md) for organizations needing closed-source or proprietary integration.
- **Citation & verifiable priority:** [`CITATION.cff`](../../CITATION.cff), [`.zenodo.json`](../../.zenodo.json), deterministic `CVE/1` [`PROVENANCE_MANIFEST.json`](../../PROVENANCE_MANIFEST.json), portable [`tools/provenance_kit/`](../../tools/provenance_kit/), and [`.github/workflows/provenance-release.yml`](../../.github/workflows/provenance-release.yml).

## Consequences
- `LICENSE-PENDING.md` removed.
- `"license": "AGPL-3.0-or-later"` added to `core/package.json` and `head/package.json`.
- GitHub, npm, and Zenodo recognize `AGPL-3.0` cleanly.
