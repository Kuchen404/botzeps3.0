import { LINIE, Stift, auge, ellipse, kreis, setze, strich } from "./figur.js";

/**
 * Das Killer-Plätzchen (Weihnachtsboss): ein Lebkuchenmann mit Weihnachtsmütze und angespitzter
 * Zuckerstange, im selben Tuschestil wie die übrigen Zeichnungen in figur.ts. Drei Posen: bereit,
 * Treffer (Risse, Krümel fliegen) und K.O. (zerbrochen neben dem Milchglas).
 */
export type PlaetzchenPose = "bereit" | "treffer" | "ko";

export const TEIG = "#c47a35";
export const RAND = "#a45f24";
export const KRUME = "#e6ac66";
export const GUSS = "#fffaf0";
export const ROT = "#d8262e";
export const GRUEN = "#2f9e4f";

/** Rumpf mit Armen und Beinen; die linke Hand hängt, die rechte hält die Zuckerstange hoch. */
export const RUMPF =
  "M92 112 C76 118 60 124 46 134 C32 142 20 138 17 150 C14 164 30 174 44 166 C56 160 68 154 80 152 " +
  "C82 166 74 178 64 188 C50 202 58 220 78 218 C96 216 108 204 120 188 C132 204 144 216 162 218 " +
  "C182 220 190 202 176 188 C166 178 158 166 160 152 C176 146 196 132 208 116 C218 102 208 86 194 90 " +
  "C184 93 180 102 170 108 C162 113 154 113 148 112 Z";
export const KOPF = ellipse(120, 76, 47, 42);

/** Dunkler gebackene Poren und Brösel auf dem Teig. */
export const poren = (pts: readonly (readonly [number, number, number])[]) =>
  pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${RAND}" opacity=".6"/>`).join("");

/** Zuckerguss: weiße Linie mit dunkler Kante. */
export const guss = (d: string, breite = 4.6) => strich(d, breite + 2.6, LINIE) + strich(d, breite, GUSS);

export const riss = (d: string) => strich(d, 4.2, "#6d3a13") + strich(d, 1.6, "#2b1206");

export function kruemel(st: Stift, pts: readonly (readonly [number, number, number])[]): string {
  return pts
    .map(([x, y, g], i) => st.form(setze("M-6 -4 L1 -7 L7 -2 L5 5 L-3 6 L-7 2 Z", x, y, i * 47, g), TEIG, { linie: 2 }))
    .join("");
}

export function muetze(st: Stift, x: number, y: number, w: number): string {
  const zipfel = "M-40 0 C-36 -28 -14 -46 12 -44 C34 -42 50 -28 58 -8 C46 -18 38 -18 36 -10 C36 -4 38 0 38 2 Z";
  const rand = "M-46 4 C-48 -8 -36 -10 -30 -7 C-20 -14 -10 -12 -4 -9 C6 -15 16 -12 22 -8 C32 -12 46 -8 45 4 C44 14 34 13 28 10 C20 16 8 14 2 11 C-8 16 -18 14 -24 11 C-34 15 -45 13 -46 4 Z";
  return (
    st.form(setze(zipfel, x, y, w), ROT) +
    st.form(setze(rand, x, y, w), GUSS, { schatten: -0.16 }) +
    st.form(setze(kreis(60, -2, 10), x, y, w), GUSS, { schatten: -0.16 })
  );
}

/** Zuckerstange, unten zum Spieß gelutscht; Ursprung ist die Hand. */
export function zuckerstange(st: Stift, x: number, y: number, w: number): string {
  const stange = "M-5 34 L0 52 L5 34 L5 -36 C5 -50 26 -50 26 -36 C26 -28 36 -28 36 -36 C36 -64 -5 -64 -5 -36 Z";
  const streifen = [-46, -30, -14, 2, 18, 34]
    .map((v) => `<path d="${setze(`M-9 ${v + 7} L9 ${v - 3} L9 ${v + 4} L-9 ${v + 14} Z`, x, y, w)}" fill="${ROT}"/>`)
    .join("") + `<path d="${setze("M8 -62 L16 -62 L15 -44 L10 -44 Z", x, y, w)}" fill="${ROT}"/><path d="${setze("M24 -52 L40 -56 L40 -48 L25 -42 Z", x, y, w)}" fill="${ROT}"/>`;
  return st.form(setze(stange, x, y, w), GUSS, { linie: 2.8, innen: streifen });
}

export const kreuzauge = (x: number, y: number, r = 9) => guss(`M${x - r} ${y - r} L${x + r} ${y + r} M${x + r} ${y - r} L${x - r} ${y + r}`, 5);

export function maul(st: Stift, d: string, zaehne: string): string {
  return st.form(d, "#4a0f12", { linie: 2.8, licht: 0, innen: `<path d="${zaehne}" fill="${GUSS}" stroke="${LINIE}" stroke-width="1.4" stroke-linejoin="round"/>` });
}

type Biss = readonly (readonly [number, number, number])[];

/**
 * Beißt Kreise aus einer Zeichnung heraus: innen helle Krume mit dunkler Kante, dahinter nichts mehr.
 * `form` ist der Umriss, auf dem die Bisskante liegen darf.
 */
export function beisse(st: Stift, inhalt: string, form: string, bisse: Biss): string {
  if (!bisse.length) return inhalt;
  const kreise = (mehr: number, farbe: string) => bisse.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + mehr}" fill="${farbe}"/>`).join("");
  return st.maske(inhalt + st.clip(form, kreise(7, KRUME) + kreise(2.6, LINIE)), kreise(0, "#000"));
}

/** Was je Knabberstufe fehlt: erst ein Stück Kopf, dann der linke Arm, dann das rechte Bein. */
export const BISS_KOPF: Biss = [[172, 88, 13], [165, 107, 12], [180, 72, 9]];
export const BISS_ARM: Biss = [[66, 140, 13], [71, 157, 11], [50, 128, 14], [48, 152, 20], [26, 156, 24], [30, 136, 18]];
export const BISS_BEIN: Biss = [[152, 184, 11], [167, 176, 11], [142, 201, 13], [180, 188, 18], [166, 208, 22], [148, 218, 14]];

export function rumpf(st: Stift, stufe = 0): string {
  return beisse(st, ganzerRumpf(st), RUMPF, [...(stufe >= 2 ? BISS_ARM : []), ...(stufe >= 3 ? BISS_BEIN : [])]);
}

function ganzerRumpf(st: Stift): string {
  return (
    st.form(RUMPF, TEIG, { schraffur: 0.16, innen: poren([[60, 146, 2], [98, 128, 2.2], [146, 134, 1.8], [84, 190, 2.4], [160, 196, 2.2], [150, 168, 2], [36, 154, 1.8], [188, 116, 2]]) }) +
    // Zackenguss an Händen und Füßen
    guss("M35 136 L43 146 L36 153 L46 163") +
    guss("M182 98 L184 109 L195 109 L198 121") +
    guss("M59 194 L69 191 L74 200 L84 197 L89 208") +
    guss("M181 194 L171 191 L166 200 L156 197 L151 208")
  );
}

export const knoepfe = (st: Stift) =>
  st.form(kreis(120, 136, 7.5), ROT, { linie: 2.2 }) + st.form(kreis(120, 158, 7.5), GRUEN, { linie: 2.2 });

function bereit(st: Stift, stufe: number): string {
  return (
    `<ellipse cx="120" cy="217" rx="76" ry="9" fill="#000" opacity=".28"/>` +
    zuckerstange(st, 204, 100, 12) +
    rumpf(st, stufe) +
    knoepfe(st) +
    beisse(st, st.form(KOPF, TEIG, { schraffur: 0.14, innen: poren([[84, 92, 2.2], [156, 94, 2], [92, 106, 1.8], [146, 108, 2]]) }), KOPF, stufe >= 1 ? BISS_KOPF : []) +
    guss("M80 92 C78 88 78 84 78 80") +
    auge(st, 101, 72, 1, { r: 12, iris: ROT, lidfarbe: RAND, lid: 0.3, neigung: 20, blick: [0.12, 0.12] }) +
    auge(st, 139, 72, -1, { r: 12, iris: ROT, lidfarbe: RAND, lid: 0.3, neigung: 20, blick: [-0.12, 0.12] }) +
    guss("M84 53 L112 64", 5) +
    guss("M156 53 L128 64", 5) +
    maul(st, "M88 90 C104 97 138 97 153 88 C152 108 138 115 121 115 C103 115 91 107 88 90 Z",
      "M86 86 L94 92 L99 102 L105 94 L111 105 L118 95 L125 105 L131 95 L137 103 L143 92 L156 84 Z M100 118 L106 107 L113 118 L120 108 L127 118 L134 107 L141 118 Z") +
    muetze(st, 118, 44, -5)
  );
}

function treffer(st: Stift, stufe: number): string {
  return (
    `<ellipse cx="120" cy="217" rx="76" ry="9" fill="#000" opacity=".28"/>` +
    `<g transform="rotate(-7 120 214)">` +
    zuckerstange(st, 208, 98, 38) +
    rumpf(st, stufe) +
    knoepfe(st) +
    riss("M150 122 L140 134 L148 144 L136 156 L143 168") +
    beisse(st, st.form(KOPF, TEIG, { schraffur: 0.14, innen: poren([[84, 92, 2.2], [156, 94, 2]]) }), KOPF, stufe >= 1 ? BISS_KOPF : []) +
    guss("M91 63 L108 72 L91 81", 5) +
    guss("M149 63 L132 72 L149 81", 5) +
    riss("M160 62 L149 56 L152 47 L142 42") +
    maul(st, "M104 101 C102 88 138 86 138 100 C138 116 106 118 104 101 Z", "M104 88 L110 98 L116 91 L122 99 L128 90 L134 98 L140 88 Z") +
    muetze(st, 112, 34, -20) +
    `</g>` +
    kruemel(st, [[176, 52, 1.1], [194, 74, 0.8], [58, 88, 0.9], [36, 112, 0.7], [70, 48, 0.7], [204, 150, 0.9]])
  );
}

function ko(st: Stift): string {
  const glas = "M176 150 L226 150 L219 216 L183 216 Z";
  return (
    `<ellipse cx="118" cy="214" rx="104" ry="13" fill="#000" opacity=".28"/>` +
    // Milchglas mit dem abgebrochenen Bein darin
    st.form(setze("M-9 -34 C-12 -46 12 -46 10 -34 L12 24 L-11 24 Z", 205, 158, 14), TEIG, { linie: 2.8 }) +
    guss("M200 132 L207 139 L214 133", 4) +
    st.form(glas, "#e8f4fb", { linie: 2.8, schatten: -0.12, innen: `<path d="M170 166 C184 162 196 170 208 166 C216 164 224 166 230 166 L230 220 L170 220 Z" fill="${GUSS}"/>` }) +
    // Rumpf: liegt platt, in der Mitte durchgebrochen
    st.form("M18 196 C8 186 18 174 32 178 C44 181 54 176 66 170 L78 176 L74 186 L84 194 L78 206 L84 214 C64 218 36 216 26 208 C20 204 22 200 18 196 Z", TEIG, { schraffur: 0.16, innen: poren([[44, 192, 2.2], [60, 204, 2]]) }) +
    guss("M36 180 L32 189 L40 196 L35 206", 4) +
    st.form("M94 178 C112 170 136 172 150 180 C166 176 178 184 174 196 C176 208 160 216 148 213 L98 214 L92 204 L100 194 L90 187 Z", TEIG, { schraffur: 0.16, innen: poren([[116, 204, 2.2], [142, 190, 2]]) }) +
    st.form(kreis(118, 188, 7), ROT, { linie: 2.2 }) +
    guss("M160 182 L156 190 L164 196 L158 206", 4) +
    // Kopf obenauf, mit großem Sprung
    `<g transform="rotate(-14 104 140)">` +
    st.form(setze(KOPF, -16, 62), TEIG, { schraffur: 0.14, innen: poren([[70, 156, 2.2], [138, 158, 2]]) }) +
    kreuzauge(86, 134) +
    kreuzauge(122, 134) +
    riss("M136 106 L126 114 L134 122 L140 130") +
    st.form("M92 160 C98 152 114 152 120 160 C114 164 98 164 92 160 Z", "#4a0f12", { linie: 2.6, licht: 0 }) +
    st.form("M106 160 C106 174 122 175 120 160 C116 163 110 163 106 160 Z", "#ef6f7c", { linie: 2.2 }) +
    `</g>` +
    muetze(st, 66, 100, -34) +
    kruemel(st, [[14, 216, 0.8], [88, 222, 0.9], [168, 222, 0.7], [152, 162, 0.9], [168, 146, 0.6]])
  );
}

const POSEN: Record<PlaetzchenPose, (st: Stift, stufe: number) => string> = { bereit, treffer, ko };
let zaehler = 0;

/** Zeichnung ohne äußeres <svg>, Koordinaten wie bei den anderen Bossen (0..240). */
export function plaetzchenZeichnung(pose: PlaetzchenPose, stufe = 0): string {
  const st = new Stift(`pl${++zaehler}`);
  return `<g class="bz-figure">${st.defs()}${POSEN[pose](st, stufe)}</g>`;
}

/** Eigene Posen, je Knabberstufe (siehe `knabberStufe`), für die Mini App, ohne Bilddatei. */
export function plaetzchenReaktion() {
  const svg = (pose: PlaetzchenPose, stufe = 0) =>
    `<svg xmlns="http://www.w3.org/2000/svg" class="boss-illustriert boss-reaktionspose" viewBox="-30 -20 300 280" width="240" height="240">${plaetzchenZeichnung(pose, stufe)}</svg>`;
  return { motiv: "plaetzchen", treffer: svg("treffer"), ko: svg("ko"), stufen: [0, 1, 2, 3].map((n) => ({ bereit: svg("bereit", n), treffer: svg("treffer", n) })) };
}
