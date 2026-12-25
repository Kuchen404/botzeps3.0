import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

// Unter /api/, weil der Reverse-Proxy nur /app und /api/ weiterreicht
export const SPIELCODE_PFAD = "/api/spielcode/";

const SPIELE = new URL("./spiele/", import.meta.url);
const stile = readdirSync(SPIELE).filter((d) => d.endsWith(".css")).sort();
const lies = (datei: string) => readFileSync(new URL(datei, SPIELE), "utf8");

/** Was ein Spiel zusätzlich zu `basis` braucht. Schlüssel: Spielart aus der API oder `boss`. */
const INHALT: Readonly<Record<string, readonly string[]>> = {
  basis: ["runtime", "kekskampf", "buehne"],
  boss: ["boss-schweinehund-fluss", "boss-schweinehund", "buehne-schweinehund", "bosskampf"],
  bombe: ["buehne-bombe", "bombe"],
  duell: ["buehne-duell", "duell"],
  gipfel: ["buehne-gipfel", "gipfel"],
  kopfgeld: ["buehne-kopfgeld", "kopfgeld"],
  tauziehen: ["buehne-tauziehen", "tauziehen"],
  tresor: ["buehne-tresor", "tresor"],
  zombie: ["buehne-zombie", "zombie"],
};

/** Skripte und Stile eines Spiels in einer Datei. Stile setzt `paketStil` in app.html an ihre feste Stelle, egal was zuerst lädt. */
function baue(namen: readonly string[]): string {
  const css = stile.filter((d) => namen.includes(d.slice(0, -4)));
  return ['"use strict";', ...css.map((d) => `paketStil(${stile.indexOf(d)}, ${JSON.stringify(lies(d))});`), ...namen.map((n) => lies(`${n}.js`))].join("\n");
}

const dateien = new Map<string, Buffer>();
/** Spiel → Adresse. Der Name trägt den Inhalts-Hash, daher darf das Handy die Datei für immer behalten. */
export const PAKETE: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(INHALT).map(([name, teile]) => {
    const inhalt = Buffer.from(baue(teile));
    const datei = `${name}-${createHash("sha256").update(inhalt).digest("hex").slice(0, 12)}.js`;
    dateien.set(datei, inhalt);
    return [name, SPIELCODE_PFAD + datei];
  }),
);
export const PAKET_DATEIEN: readonly string[] = Object.values(INHALT).flat();

export function paketMedium(datei: string): Buffer | null {
  return dateien.get(datei) ?? null;
}
