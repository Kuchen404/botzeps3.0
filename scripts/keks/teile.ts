/**
 * Zerlegt das Killer-Plätzchen (src/boss/plaetzchen.ts) in Einzelteile für die PixiJS-Bühne und zeichnet
 * die Kulisse. Schreibt je Teil drei PNGs (Farbe, Zuckerguss-Maske, Umriss) plus teile.json; backen.py
 * macht daraus Farb- und Relief-Atlas. Aufruf über `npm run keks:backen`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { LINIE, Stift, kreis, strich } from "../../src/boss/figur.js";
import {
  BISS_ARM, BISS_BEIN, BISS_KOPF, GUSS, KOPF, KRUME, RAND, ROT, RUMPF, TEIG,
  beisse, guss, knoepfe, kreuzauge, maul, muetze, poren, riss, rumpf, zuckerstange,
} from "../../src/boss/plaetzchen.js";
import { kulisse } from "./kulisse.js";

const ziel = process.argv[2]!;
mkdirSync(ziel, { recursive: true });
const MASS = 3;
type Kasten = readonly [x: number, y: number, w: number, h: number];
interface Teil { kasten: Kasten; farbe: (st: Stift) => string; relief?: string; glanz?: string; teig?: boolean }

const weiss = (d: string) => `<path d="${d}" fill="#fff"/>`;
const linie = (d: string, b: number) => strich(d, b, "#fff");
const loch = (k: readonly (readonly [number, number, number])[]) => k.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000"/>`).join("");
const GUSS_KOERPER = ["M35 136 L43 146 L36 153 L46 163", "M182 98 L184 109 L195 109 L198 121", "M59 194 L69 191 L74 200 L84 197 L89 208", "M181 194 L171 191 L166 200 L156 197 L151 208"];
const knopfMaske = weiss(kreis(120, 136, 7.5)) + weiss(kreis(120, 158, 7.5));

function koerper(stufe: number): Teil {
  const fehlt = [...(stufe >= 2 ? BISS_ARM : []), ...(stufe >= 3 ? BISS_BEIN : [])];
  return {
    kasten: [2, 80, 226, 146], teig: true,
    farbe: (st) => rumpf(st, stufe) + knoepfe(st),
    relief: weiss(RUMPF) + loch(fehlt),
    glanz: GUSS_KOERPER.map((d) => linie(d, 4.6)).join("") + knopfMaske + loch(fehlt),
  };
}
function kopf(stufe: number): Teil {
  const fehlt = stufe ? BISS_KOPF : [];
  // Zuckergusslocke unter dem Mützenrand und Wangen: im alten Bild lagen dort Augen und Maul auf glattem Teig
  const locke = "M76 66 C80 58 88 60 88 67 C88 73 81 73 81 68";
  return {
    kasten: [66, 28, 108, 96], teig: true,
    farbe: (st) => beisse(st, st.form(KOPF, TEIG, { schraffur: 0.14, innen: poren([[84, 92, 2.2], [156, 94, 2], [92, 106, 1.8], [146, 108, 2], [120, 84, 1.6], [110, 112, 1.6]]) +
      `<ellipse cx="88" cy="88" rx="9" ry="6" fill="#e0564a" opacity=".32"/><ellipse cx="152" cy="88" rx="9" ry="6" fill="#e0564a" opacity=".32"/>` }), KOPF, fehlt) + guss("M80 92 C78 88 78 84 78 80", 4) + (stufe ? "" : guss(locke, 3.4)),
    relief: weiss(KOPF) + loch(fehlt),
    glanz: linie("M80 92 C78 88 78 84 78 80", 4) + (stufe ? "" : linie(locke, 3.4)),
  };
}
const MAUL_GRINS = "M88 90 C104 97 138 97 153 88 C152 108 138 115 121 115 C103 115 91 107 88 90 Z";
const MAUL_BRUELL = "M90 86 C104 80 138 80 151 86 C156 112 142 128 121 128 C99 128 86 110 90 86 Z";
const MAUL_AUA = "M104 101 C102 88 138 86 138 100 C138 116 106 118 104 101 Z";
const zunge = (st: Stift) => st.form("M104 122 C106 110 116 108 121 113 C126 108 137 111 138 121 C130 130 110 130 104 122 Z", "#ef6f7c", { linie: 2 });

const TEILE: Record<string, Teil> = {
  koerper0: koerper(0), koerper2: koerper(2), koerper3: koerper(3),
  kopf0: kopf(0), kopf1: kopf(1),
  risse: { kasten: [2, 80, 226, 146], farbe: () => riss("M150 122 L140 134 L148 144 L136 156 L143 168") + riss("M96 122 L106 132 L98 142 L108 152") + riss("M100 176 L92 186 L98 196 L88 206") },
  kopfriss: { kasten: [66, 28, 108, 96], farbe: () => riss("M160 62 L149 56 L152 47 L142 42") + riss("M80 100 L90 98 L94 108 L103 110") },
  grins: { kasten: [82, 80, 78, 42], farbe: (st) => maul(st, MAUL_GRINS, "M86 86 L94 92 L99 102 L105 94 L111 105 L118 95 L125 105 L131 95 L137 103 L143 92 L156 84 Z M100 118 L106 107 L113 118 L120 108 L127 118 L134 107 L141 118 Z") },
  bruell: { kasten: [82, 74, 78, 62], farbe: (st) => maul(st, MAUL_BRUELL, "M84 78 L92 84 L97 99 L104 86 L111 100 L119 86 L126 100 L133 86 L140 99 L147 84 L158 78 Z") + st.clip(MAUL_BRUELL, zunge(st)) },
  aua: { kasten: [98, 82, 46, 40], farbe: (st) => maul(st, MAUL_AUA, "M104 88 L110 98 L116 91 L122 99 L128 90 L134 98 L140 88 Z") },
  schlapp: { kasten: [94, 90, 54, 40], farbe: (st) => st.form("M106 104 C112 96 128 96 134 104 C128 108 112 108 106 104 Z", "#4a0f12", { linie: 2.6, licht: 0 }) + st.form("M120 104 C120 118 136 119 134 104 C130 107 124 107 120 104 Z", "#ef6f7c", { linie: 2.2 }) },
  zuL: { kasten: [84, 58, 32, 28], farbe: () => guss("M91 63 L108 72 L91 81", 5), relief: linie("M91 63 L108 72 L91 81", 5), glanz: linie("M91 63 L108 72 L91 81", 5) },
  zuR: { kasten: [124, 58, 32, 28], farbe: () => guss("M149 63 L132 72 L149 81", 5), relief: linie("M149 63 L132 72 L149 81", 5), glanz: linie("M149 63 L132 72 L149 81", 5) },
  kreuzL: { kasten: [84, 55, 34, 34], farbe: () => kreuzauge(101, 72) },
  kreuzR: { kasten: [122, 55, 34, 34], farbe: () => kreuzauge(139, 72) },
  braueL: { kasten: [78, 46, 40, 26], farbe: () => guss("M84 53 L112 64", 5.6), relief: linie("M84 53 L112 64", 5.6), glanz: linie("M84 53 L112 64", 5.6) },
  braueR: { kasten: [122, 46, 40, 26], farbe: () => guss("M156 53 L128 64", 5.6), relief: linie("M156 53 L128 64", 5.6), glanz: linie("M156 53 L128 64", 5.6) },
  muetze: { kasten: [-54, -52, 130, 74], farbe: (st) => muetze(st, 0, 0, 0), relief: weiss("M-40 0 C-36 -28 -14 -46 12 -44 C34 -42 50 -28 58 -8 C46 -18 38 -18 36 -10 C36 -4 38 0 38 2 Z") + weiss("M-46 4 C-48 -8 -36 -10 -30 -7 C-20 -14 -10 -12 -4 -9 C6 -15 16 -12 22 -8 C32 -12 46 -8 45 4 C44 14 34 13 28 10 C20 16 8 14 2 11 C-8 16 -18 14 -24 11 C-34 15 -45 13 -46 4 Z") + weiss(kreis(60, -2, 10)) },
  stange: { kasten: [-14, -66, 58, 124], farbe: (st) => zuckerstange(st, 0, 0, 0), relief: weiss("M-5 34 L0 52 L5 34 L5 -36 C5 -50 26 -50 26 -36 C26 -28 36 -28 36 -36 C36 -64 -5 -64 -5 -36 Z"), glanz: weiss("M-5 34 L0 52 L5 34 L5 -36 C5 -50 26 -50 26 -36 C26 -28 36 -28 36 -36 C36 -64 -5 -64 -5 -36 Z") },
  bein: { kasten: [-18, -48, 36, 80], teig: true, farbe: (st) => st.form("M-9 -34 C-12 -46 12 -46 10 -34 L12 24 L-11 24 Z", TEIG, { linie: 2.8 }) + guss("M-6 -30 L0 -23 L7 -29", 4), relief: weiss("M-9 -34 C-12 -46 12 -46 10 -34 L12 24 L-11 24 Z") },
  glas: { kasten: [-34, -8, 68, 84], farbe: (st) =>
    `<path d="M-26 0 L26 0 L19 68 L-19 68 Z" fill="#dff1fb" opacity=".32"/>` +
    st.clip("M-26 0 L26 0 L19 68 L-19 68 Z", `<path d="M-32 16 C-18 11 -4 19 8 15 C16 13 24 15 32 14 L32 72 L-32 72 Z" fill="${GUSS}"/><path d="M-32 16 C-18 11 -4 19 8 15 C16 13 24 15 32 14" fill="none" stroke="#fff" stroke-width="3"/><path d="M8 10 L30 10 L22 72 L10 72 Z" fill="#9fb9d8" opacity=".35"/>`) +
    `<path d="M-19 8 L-15 58" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/>` + strich("M-26 0 L26 0 L19 68 L-19 68 Z", 2.8) + `<path d="M-25 0 L25 0" stroke="#fff" stroke-width="1.4" opacity=".8"/>`,
    relief: weiss("M-26 0 L26 0 L19 68 L-19 68 Z"), glanz: weiss("M-26 0 L26 0 L19 68 L-19 68 Z") },
  brocken0: { kasten: [-10, -10, 20, 20], teig: true, farbe: (st) => st.form("M-6 -4 L1 -7 L7 -2 L5 5 L-3 6 L-7 2 Z", TEIG, { linie: 1.8 }) },
  brocken1: { kasten: [-10, -10, 20, 20], teig: true, farbe: (st) => st.form("M-7 -1 L-2 -7 L6 -5 L7 3 L0 7 Z", KRUME, { linie: 1.8 }) },
  brocken2: { kasten: [-10, -10, 20, 20], teig: true, farbe: (st) => st.form("M-5 -6 L5 -4 L6 2 L-1 6 L-7 3 Z", RAND, { linie: 1.8 }) },
  zucker: { kasten: [-10, -10, 20, 20], farbe: () => guss("M-5 2 L0 -3 L5 2", 4) },
  perle: { kasten: [-10, -10, 20, 20], farbe: (st) => st.form(kreis(0, 0, 6), ROT, { linie: 1.8 }) },
};

function zeichne(datei: string, [x, y, w, h]: Kasten, inhalt: string, mass = MASS) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w * mass}" height="${h * mass}">${inhalt}</svg>`;
  writeFileSync(`${ziel}/${datei}.png`, new Resvg(svg).render().asPng());
}
const liste: unknown[] = [];
let n = 0;
for (const [name, t] of Object.entries(TEILE)) {
  const st = new Stift(`k${++n}`);
  zeichne(name, t.kasten, st.defs() + t.farbe(st));
  if (t.relief) zeichne(`${name}-relief`, t.kasten, t.relief);
  if (t.glanz) zeichne(`${name}-glanz`, t.kasten, t.glanz);
  liste.push({ name, kasten: t.kasten, teig: !!t.teig, relief: !!t.relief, glanz: !!t.glanz });
}
const k = kulisse();
for (const e of k.ebenen) zeichne(`kulisse-${e.name}`, [0, 0, e.w, e.h], e.svg, 2);
writeFileSync(`${ziel}/teile.json`, JSON.stringify({ mass: MASS, linie: LINIE, teile: liste, kulisse: k.ebenen.map(({ name, w, h, extra }) => ({ name, w, h, extra })) }));
