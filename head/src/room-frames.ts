// Room frame atlas — vocabulary of physical dimensions brought by the Head / Library,
// deliberately kept OUTSIDE @eidola/core so the kernel stays 100% vocabulary-free.

import { FrameRegistry, conformanceFrames } from "../../core/src/index.js";

export function roomFrames(): FrameRegistry {
  const r = conformanceFrames();
  const n = (v: unknown): number => (typeof v === "number" ? v : NaN);
  const fx = [0, 1, 5, 10, 42.195];
  r.addFrame({ id: "dist.km", tol: 1e-6, fixtures: fx })
    .addFrame({ id: "dist.mi", tol: 1e-6, fixtures: fx })
    .addFrame({ id: "dist.m", tol: 1e-6, fixtures: fx });
  r.addTransition({ from: "dist.km", to: "dist.mi", fn: (v) => n(v) * 0.621371192237334 });
  r.addTransition({ from: "dist.mi", to: "dist.km", fn: (v) => n(v) / 0.621371192237334 });
  r.addTransition({ from: "dist.km", to: "dist.m", fn: (v) => n(v) * 1e3 });
  r.addTransition({ from: "dist.m", to: "dist.km", fn: (v) => n(v) / 1e3 });

  r.addFrame({ id: "mass.kg", tol: 1e-6, fixtures: [0, 1, 70, 100] })
    .addFrame({ id: "mass.lb", tol: 1e-6, fixtures: [0, 1, 150, 220] });
  r.addTransition({ from: "mass.kg", to: "mass.lb", fn: (v) => n(v) * 2.2046226218487757 });
  r.addTransition({ from: "mass.lb", to: "mass.kg", fn: (v) => n(v) / 2.2046226218487757 });

  r.addFrame({ id: "time.s", tol: 1e-6, fixtures: [0, 60, 3600] })
    .addFrame({ id: "time.min", tol: 1e-6, fixtures: [0, 1, 60] })
    .addFrame({ id: "time.hr", tol: 1e-6, fixtures: [0, 1, 24] });
  r.addTransition({ from: "time.s", to: "time.min", fn: (v) => n(v) / 60 });
  r.addTransition({ from: "time.min", to: "time.s", fn: (v) => n(v) * 60 });
  r.addTransition({ from: "time.min", to: "time.hr", fn: (v) => n(v) / 60 });
  r.addTransition({ from: "time.hr", to: "time.min", fn: (v) => n(v) * 60 });
  return r;
}
