import { readFileSync } from "node:fs";
import { ATLAS_DATEIEN } from "../figuren/atlanten.js";
import { FIGUREN_MEDIEN_PFAD } from "../figuren/arcade.js";
import { muetzenSitz } from "../figuren/weihnachtsmuetze.js";
import { KEKS_ATLAS, KEKS_DATEIEN } from "./keks-atlas.js";
import { KEKS_PIXI } from "./keks-pixi.js";
import { BOSS_REAKTIONS_PFAD } from "./reaktionen.js";

const TYPEN: Readonly<Record<string, string>> = { webp: "image/webp", js: "text/javascript; charset=utf-8" };
const DATEIEN: readonly string[] = [...Object.values(KEKS_DATEIEN), KEKS_PIXI];
const cache = new Map<string, Buffer>();

/** Bilder und PixiJS der Kekskampf-Bühne; nur bekannte Dateien mit Inhalts-Hash. */
export function keksMedium(datei: string): { inhalt: Buffer; typ: string } | null {
  if (!DATEIEN.includes(datei)) return null;
  let inhalt = cache.get(datei);
  if (!inhalt) {
    inhalt = readFileSync(new URL(`./medien/${datei}`, import.meta.url));
    cache.set(datei, inhalt);
  }
  return { inhalt, typ: TYPEN[datei.split(".").at(-1)!]! };
}

/** Alles, was die WebGL-Bühne in der Mini App braucht (src/miniapp/spiele/kekskampf.js). */
export function keksBuehne(figuren: Iterable<number>) {
  return {
    pixi: BOSS_REAKTIONS_PFAD + KEKS_PIXI,
    bilder: Object.fromEntries(Object.entries(KEKS_DATEIEN).map(([name, datei]) => [name, BOSS_REAKTIONS_PFAD + datei])),
    atlas: KEKS_ATLAS,
    figuren: Object.fromEntries([...figuren].map((nr) => [nr, { atlas: FIGUREN_MEDIEN_PFAD + ATLAS_DATEIEN[nr], muetze: muetzenSitz(nr) }])),
  };
}
