/** Setzt die gemeinsame WebGL-Bühne samt PixiJS in eine eigenständige Vorschauseite ein. */
import { readdirSync, readFileSync } from "node:fs";
import { keksBuehne, keksMedium } from "../../dist/boss/keks-medien.js";

const ordner = new URL("../../src/miniapp/spiele/", import.meta.url);
const lies = (datei) => readFileSync(new URL(datei, ordner), "utf8");

export function mitBuehne(html) {
  const pixi = keksMedium(keksBuehne([]).pixi.split("/").at(-1)).inhalt.toString("utf8").replaceAll("</script", "<\\/script");
  const skripte = ["kekskampf.js", ...readdirSync(ordner).filter((d) => /^buehne.*\.js$/.test(d)).sort()].map(lies).join("\n");
  return html.replace("</style>", () => lies("buehne.css") + "</style>").replace("<script>", () => `<script id="pixi">${pixi}</script><script>${skripte}\n`);
}
