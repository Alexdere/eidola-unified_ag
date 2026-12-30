// Bundle core + eidola.ts into TWO self-contained single-file editions:
//   1. Eidola · base (`dist/eidola-base_ag.html` + `dist/eidola-base.html`) — quiet unprefilled foundation over Core
//   2. Eidola · home (`dist/eidola-home-v4_ag.html`) — full exploratory workspace with all suites
//
// Behaviour comes from the authored library (generated-from-core), never a kernel table.
import * as esbuild from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
await import("./tools/compile-library.mjs");   // regenerate src/library.compiled.ts from library.ts
mkdirSync(join(here, "dist"), { recursive: true });

async function bundleEdition(edition) {
  const out = await esbuild.build({
    entryPoints: [join(here, "src/eidola.ts")],
    bundle: true,
    format: "iife",
    target: "es2022",
    write: false,
    legalComments: "none",
    define: {
      __EIDOLA_EDITION__: JSON.stringify(edition),
    },
  });
  return out.outputFiles[0].text;
}

const wrapDoc = (page, title) =>
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n` +
  `<meta name="viewport" content="width=device-width,initial-scale=1">\n` +
  page.replace("<title>Eidola</title>", `<title>${title}</title>`)
      .replace("<title>Eidola · base</title>", `<title>${title}</title>`)
      .replace(/^(<title>[\s\S]*?<\/style>)/, "$1\n</head>\n<body>") + "\n</body>\n</html>\n";

const shell = readFileSync(join(here, "index-eidola.html"), "utf8")
  .replace("<title>Eidola</title>", "<title>Eidola · base</title>");

// 1. Standalone Eidola Base edition (calm empty room over Core + connective tissue)
const jsBase = await bundleEdition("base");
const pageBase = shell.replace("/*APP*/", () => jsBase);

writeFileSync(join(here, "dist/eidola-base.artifact.html"), pageBase);
writeFileSync(join(here, "dist/eidola-base.html"), wrapDoc(pageBase, "Eidola · base"));
writeFileSync(join(here, "dist/eidola-base_ag.html"), wrapDoc(pageBase, "Eidola · Base v0.6_ag"));
writeFileSync(join(here, "dist/eidola-base-v0.5-dev.html"), wrapDoc(pageBase, "Eidola · base v0.6-dev"));

// 2. Exploratory Eidola Home edition (full suite playground)
const jsHome = await bundleEdition("home");
const pageHome = shell.replace("/*APP*/", () => jsHome);
writeFileSync(join(here, "dist/eidola-home-v4_ag.html"), wrapDoc(pageHome, "Eidola · Home v4_ag (v0.6)"));

const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(0)} kB`;
console.log(`eidola-base_ag: js ${kb(jsBase)}, page ${kb(pageBase)}`);
console.log(`eidola-home-v4_ag: js ${kb(jsHome)}, page ${kb(pageHome)}`);
