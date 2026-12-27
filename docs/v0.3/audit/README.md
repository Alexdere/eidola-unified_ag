# Audit files

- `v3-tasks-on-v0.2.json`, `v3-tasks-on-v0.3.json`: the new tasks C1–C6 (`buildability-audit-v3.mjs`), the same script on the v0.2 and v0.3 builds. These are the before/after.
- `v02-tasks-on-v0.2.json`, `v02-tasks-on-v0.3.json`: the eight v0.2 tasks A1–A8 (`buildability-audit-v2.mjs`) on both builds — a regression check. Identical statuses. **The A8 prose in both files ("no JSON unit exists…") is hard-coded in the script** and is only true of v0.2; for A8 on v0.3 read C2 instead.
- `v02-audit-as-committed-at-676129f.json` and `…before-state…`: the audit files exactly as they were committed at 676129f (v0.2).
- `shots/`: end states of C1–C6 on each build.
