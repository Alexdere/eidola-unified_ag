// Bundle core + council.ts into ONE self-contained page: Eidola · council (a suite over the kernel).
// Same recipe as build-eidola-base.mjs; it does not touch the base build.
import * as esbuild from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
mkdirSync(join(here, "dist"), { recursive: true });
const out = await esbuild.build({
  entryPoints: [join(here, "src/council.ts")],
  bundle: true, format: "iife", target: "es2022", write: false, legalComments: "none",
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const shell = readFileSync(join(here, "index-council.html"), "utf8");
const page = shell.replace("/*APP*/", () => js);
writeFileSync(
  join(here, "dist/eidola-council.html"),
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n` +
  page.replace(/^(<title>[\s\S]*?<\/style>)/, "$1\n</head>\n<body>") + "\n</body>\n</html>\n",
);
console.log(`eidola-council: js ${(Buffer.byteLength(js) / 1024).toFixed(0)} kB`);
