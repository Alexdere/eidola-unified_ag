# Contributing to `eidola-unified_ag`

Thank you for your interest in contributing to Eidola Unified!

## 1. Dual-Licensing Inbound Contribution Grant (Required for All PRs)

This repository is **dual-licensed** under GNU **`AGPL-3.0-or-later`** ([`LICENSE`](./LICENSE)) with a separate commercial/proprietary licensing option ([`COMMERCIAL_LICENSE.md`](./COMMERCIAL_LICENSE.md) · [`ADR-0009`](./docs/adr/0009-license.md)).

To preserve the maintainer's ability to offer both open-source and commercial licenses (and to relicense components under permissive licenses such as MIT or Apache-2.0 in the future), **by submitting a pull request, patch, or other contribution, you agree that:**

1. Your contribution is your original work (or you have the legal right to submit it under these terms).
2. You grant **Alexdere** (`https://github.com/Alexdere`) a **perpetual, irrevocable, worldwide, non-exclusive, royalty-free, sublicensable license** to use, reproduce, modify, distribute, and sublicense your contribution under `AGPL-3.0-or-later`, a separate commercial license per [`COMMERCIAL_LICENSE.md`](./COMMERCIAL_LICENSE.md), and any future open-source license selected by the maintainer.
3. You retain copyright to your own contribution (this is a non-exclusive inbound grant, not a copyright assignment).

## 2. Provenance & Oracle Verification

Before opening a PR, verify the kernel conformance and refresh the repository manifest:
```bash
python3 oracle/test_oracle.py && python3 oracle/conform.py
node tools/provenance_kit/stamp_repo.mjs
node tools/provenance_kit/stamp_repo.mjs --verify
```
