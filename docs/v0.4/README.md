# Eidola base v0.4-dev

- `WRITEUP.md` / `WRITEUP.pdf`: concise report, bugs, UI, real vs limited polyglot execution.
- `BUG-AUDIT.json`, `test-results.json`, `resize-*.json`: coverage, outcomes and measurements.
- `ADR-0012.md`: design/limits (canonical source: `docs/adr/0012-polyglot-hosts-and-intrinsic-size.md`).
- `runtime-assets.json`: SHA256s of the actual pinned public assets used in the real runtime tests.
- `shots/`: compressed screenshots; full PNGs under `/workspace/out/base-v0.4/shots/` on the box.
- `logs/`: command output evidence; raw source logs keep their timestamps. Screenshots use Europe/Oslo.

## Reproduce

```
(cd core && npm ci && npm test)
(cd head && npm ci && npm run build && npm test && npm run test:council)
python3 head/tools/cache-polyglot-runtimes.py /tmp/eidola-runtimes
(cd head && RUNTIME_CACHE=/tmp/eidola-runtimes npm run test:polyglot)
```

The normal browser/unit suite uses fixtures and explicitly tests offline failure. `test:polyglot`
is separate: it needs those real, checksum-verified WASM runtime files (about 45 MB), served by
its local test server. It does not fake Python or Ruby. The normal application lazily uses pinned
public CDN URLs. Its single-file HTML embeds Worker source, not the runtimes themselves.

Build output: `head/dist/eidola-base-v0.4-dev.html`, also delivered at
`/workspace/out/base-v0.4/eidola-base-v0.4-dev.html`.
