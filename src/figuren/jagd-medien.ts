import { readFileSync } from "node:fs";

// Generiert mit scripts/kopfgeld/backen.mjs: Wüstenkarte, Saloonwand und Einzelteile der Kopfgeldjagd.
export const JAGD_BILDER = {
  "karte": "jagd-karte-03766c1b8502.png",
  "wand": "jagd-wand-52e8eae39b9d.png",
  "teile": "jagd-teile-1560665ffb37.png"
} as const;
/** Lage der Einzelteile im Atlas: x, y, Breite, Höhe. */
export const JAGD_TEILE = {"kaktus":[2,2,150,220],"fels":[156,2,190,100],"busch":[350,2,120,90],"gras":[2,226,100,70],"zaun":[106,226,260,90],"schaedel":[370,226,130,90],"muenze":[2,320,72,72],"fass":[78,320,90,100],"rotor":[172,320,120,120]} as const;
const cache = new Map<string, Buffer>();

/** Nur diese festen, versionierten Bilder am öffentlichen Medien-Endpunkt. */
export function jagdMedium(datei: string): Buffer | null {
  if (!(Object.values(JAGD_BILDER) as readonly string[]).includes(datei)) return null;
  let bild = cache.get(datei);
  if (!bild) { bild = readFileSync(new URL(`./medien/${datei}`, import.meta.url)); cache.set(datei, bild); }
  return bild;
}
