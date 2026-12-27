# Home MVP (branch `home-mvp-dev`, from `1cbd2b6`)

Home is a calm suite over the base. You say what you want, get a card (a real chip in the room), use it, and open it with one gesture: ① plain words → ② parts and wires → ③ the field → ④ the workbench.

- `SPEC.md` / `SPEC.pdf` cover the spec, including "what this is, and is there a market".
- `img/` holds screenshots of each surface and the depth sequence (`home-01` … `home-09`), plus the coherence shot.
- Code:
  - `head/src/home.ts` (the surface)
  - `head/src/home-templates.ts` (the offline intent matcher and 8 templates)
  - the `SuiteHost.home` hooks in `head/src/suite.ts` and `head/src/eidola.ts`
- Tests:
  - `head/home.mjs` (41 checks, `npm run test:home`, part of `npm test`)
  - the `home` and `home-offline` surfaces in `head/coherence.mjs`

Open `head/dist/eidola-base-v0.5-dev.html`, then use the `home` tab or `⌂ Home` on the start links (or type `home` in the omnibar).

Known limits:
- The agent path is not built.
- The runtime-offline banner stays visible after a Python card is undone.
- Level ③ opens the chip in place, so on a crowded field it can overlap its neighbours.
- No card rename, reorder or hide from Home.
