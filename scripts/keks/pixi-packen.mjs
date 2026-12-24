/** Packt die PixiJS-Auswahl aus pixi.ts als eine Datei mit Inhalts-Hash nach src/boss/medien. Aufruf: npm run keks:pixi */
import { createHash } from "node:crypto";
import { readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
const { outputFiles } = await build({ entryPoints: ["scripts/keks/pixi.ts"], bundle: true, minify: true, format: "iife", globalName: "PIXI", target: "es2020", legalComments: "inline", write: false });
const code = outputFiles[0].contents;
const medien = new URL("../../src/boss/medien/", import.meta.url);
for (const f of readdirSync(medien)) if (f.startsWith("keks-pixi-")) unlinkSync(new URL(f, medien));
const datei = `keks-pixi-${createHash("sha256").update(code).digest("hex").slice(0, 12)}.js`;
writeFileSync(new URL(datei, medien), code);
writeFileSync(new URL("../../src/boss/keks-pixi.ts", import.meta.url), `// Erzeugt von scripts/keks/pixi-packen.mjs – nicht von Hand ändern.\nexport const KEKS_PIXI = "${datei}";\n`);
console.log(datei, Math.round(code.length / 1024), "KB,", Math.round(gzipSync(code).length / 1024), "KB gzip");
