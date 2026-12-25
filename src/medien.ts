import { existsSync, readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const ORDNER = [new URL("./figuren/medien/", import.meta.url), new URL("./boss/medien/", import.meta.url)];
const webp = new Map<string, Buffer | null>();
const gepackt = new Map<string, Buffer>();

/** WebP-Fassung eines PNG (scripts/bilder-webp.py). Sie heißt wie das PNG ohne Inhalts-Hash der Boss-Atlanten. */
function webpZu(datei: string): Buffer | null {
  let bild = webp.get(datei);
  if (bild === undefined) {
    const namen = [datei, datei.replace(/-[0-9a-f]{12}(?=\.png$)/, "")].map((n) => n.replace(/\.png$/, ".webp"));
    const ort = namen.flatMap((n) => ORDNER.map((o) => new URL(n, o))).find((u) => existsSync(u));
    webp.set(datei, (bild = ort ? readFileSync(ort) : null));
  }
  return bild;
}

/** Text je Verfahren nur einmal packen; `schluessel` muss den Inhalt eindeutig benennen. */
function packe(schluessel: string, inhalt: Buffer, annahme: string): { inhalt: Buffer; art?: string } {
  const art = /\bbr\b/.test(annahme) ? "br" : /\bgzip\b/.test(annahme) ? "gzip" : undefined;
  if (!art) return { inhalt };
  let fertig = gepackt.get(art + schluessel);
  if (!fertig) {
    fertig = art === "br" ? brotliCompressSync(inhalt, { params: { [constants.BROTLI_PARAM_QUALITY]: 10, [constants.BROTLI_PARAM_SIZE_HINT]: inhalt.length } }) : gzipSync(inhalt, { level: 9 });
    gepackt.set(art + schluessel, fertig);
  }
  return { inhalt: fertig, art };
}

/**
 * Datei mit Inhalts-Hash im Namen: Das Handy lädt sie einmal und fragt danach nicht mehr nach.
 * `datei` muss schon gegen die feste Medienliste geprüft sein.
 */
export function sendeMedium(req: IncomingMessage, res: ServerResponse, datei: string, typ: string, inhalt: Buffer): void {
  const kopf: Record<string, string | number> = { "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" };
  if (typ.startsWith("text/")) {
    const p = packe(datei, inhalt, String(req.headers["accept-encoding"] ?? ""));
    inhalt = p.inhalt;
    kopf.vary = "accept-encoding";
    if (p.art) kopf["content-encoding"] = p.art;
  } else if (typ === "image/png") {
    // Bild-Elemente nennen WebP ausdrücklich, das Nachladen der WebGL-Bühne schickt nur */* (WebGL 2 gibt es nur mit WebP).
    // Bewusst ohne `vary: accept`: Beide holen dasselbe Bild, und mit `vary` würde der Browser es doppelt und bei jedem Öffnen neu laden.
    const annahme = String(req.headers.accept ?? "");
    const klein = annahme === "*/*" || annahme.includes("image/webp") ? webpZu(datei) : null;
    if (klein) [inhalt, typ] = [klein, "image/webp"];
  }
  res.writeHead(200, { ...kopf, "content-type": typ, "content-length": inhalt.length });
  res.end(inhalt);
}
