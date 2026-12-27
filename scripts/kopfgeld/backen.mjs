/**
 * Bilder der Kopfgeldjagd: Wüstenkarte (Gelände + Canyon + gezeichnete Westernkulissen), Saloonwand und Einzelteile.
 *
 * python3 scripts/kopfgeld/gelaende.py /tmp/gelaende.png && node scripts/kopfgeld/backen.mjs /tmp/gelaende.png
 *
 * Legt versionierte PNGs in src/figuren/medien ab und schreibt src/figuren/jagd-medien.ts. Danach scripts/bilder-webp.py.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const medien = new URL("../../src/figuren/medien/", import.meta.url);
const uri = (b) => "data:image/png;base64," + b.toString("base64");
const T = "#2b1018"; // Tusche
const p = (d, f, w = 1.1, mehr = "") => `<path d="${d}" fill="${f}" stroke="${T}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${mehr}/>`;
const r = (x, y, b, h, f, w = 1.1) => p(`M${x} ${y}h${b}v${h}h${-b}z`, f, w);
const glatt = (d, f, a = 1) => `<path d="${d}" fill="${f}" opacity="${a}"/>`;
const linie = (d, f = T, w = .7, a = 1) => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${a}"/>`;
const reihe = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
/** Setzt ein Teil mit dem Fuß auf (x, y). Die Karte wird am Handy schmaler gezeigt, daher etwas breiter. */
const steht = (x, y, g, inhalt) => `<g transform="translate(${x} ${y}) scale(${g * 1.16} ${g})">${inhalt}</g>`;
const bodenschatten = (b, h = 4) => `<ellipse cx="${-b * .12}" cy="0" rx="${b}" ry="${h}" fill="#4a1a1e" opacity=".42"/>`;
const bretter = (x, y, b, h, n, farbe, fuge) => r(x, y, b, h, farbe) + reihe(n - 1, (i) => linie(`M${x} ${y + (i + 1) * h / n}h${b}`, fuge, .6, .8));

const fenster = (x, y, b, h) => r(x - 1.2, y - 1.2, b + 2.4, h + 2.4, "#6b3422", .9) + glatt(`M${x} ${y}h${b}v${h}h${-b}z`, "#ffd873") + glatt(`M${x} ${y}h${b * .45}v${h}h${-b * .45}z`, "#fff0b0", .7) + linie(`M${x + b / 2} ${y}v${h}M${x} ${y + h / 2}h${b}`, "#6b3422", .9);
const saloon = bodenschatten(40, 5) +
  r(-30, -46, 60, 46, "#b9583a") + glatt("M-30 -46h16v46h-16z", "#7c3230", .55) + reihe(8, (i) => linie(`M-30 ${-41 + i * 5.2}h60`, "#7a2f2a", .6, .7)) +
  // Scheingiebel mit Schriftzug
  p("M-33 -46v-17h9v-6h14c2 -7 18 -7 20 0h14v6h9v17z", "#e8a558") + glatt("M-33 -46v-17h9v-6h6v23z", "#b86f3c", .6) + linie("M-32 -49.5h64", "#8c4a2c", 1.2) + r(-24, -62, 48, 11.5, "#5b2230") +
  `<text x="0" y="-53.2" text-anchor="middle" font-family="DejaVu Serif, Georgia, serif" font-weight="bold" font-size="9.4" letter-spacing=".9" fill="#ffd873">SALOON</text>` + p("M0 -69.5l1.5 3 3.2.4-2.4 2.2.7 3.2-3-1.6-3 1.6.7-3.2-2.4-2.2 3.2-.4z", "#ffd873", .6) +
  fenster(-25, -21, 11, 12) + fenster(14, -21, 11, 12) + fenster(-23, -40, 8, 8) + fenster(-4, -40, 8, 8) + fenster(15, -40, 8, 8) +
  glatt("M-8 -22h16v22h-16z", "#ffbf55") + glatt("M-8 -22h16v7h-16z", "#7c2f22", .5) + p("M-8 -17h7.4v12q-4 1.5 -7.4 0z", "#8f4a2c", .9) + p("M8 -17h-7.4v12q4 1.5 7.4 0z", "#a85a34", .9) + linie("M-6.5 -14h4.4M-6.5 -11h4.4M-6.5 -8h4.4M6.5 -14h-4.4M6.5 -11h-4.4M6.5 -8h-4.4", "#5b2a1e", .7) +
  // Vordach
  p("M-35 -26l3.5 -5h63l3.5 5z", "#7c3a2a") + glatt("M4 -26l1 -4.6h26.5l3 4.6z", "#a4553a", .8) + reihe(5, (i) => r(-34 + i * 16.4, -26, 2.4, 26, "#8a4a2e", .8)) + r(-36, -2, 72, 3.4, "#a4663c", .9);
const sheriff = bodenschatten(27, 4) + bretter(-20, -33, 40, 33, 7, "#8d8a78", "#54504a") + glatt("M-20 -33h11v33h-11z", "#4a3c44", .5) + p("M-23 -33v-11h46v11z", "#a49c80") + linie("M-22 -36h44", "#5b554c", .8) +
  `<text x="0" y="-37.4" text-anchor="middle" font-family="DejaVu Serif, Georgia, serif" font-weight="bold" font-size="6.6" letter-spacing=".5" fill="${T}">SHERIFF</text>` +
  r(-15, -22, 11, 11, "#38262c", 1) + reihe(3, (i) => linie(`M${-12.2 + i * 2.8} -22v11`, "#b9b2a0", 1)) + r(3, -22, 11, 22, "#6e3a28", 1) + linie("M8.5 -22v22", "#4a2218", .7) + p("M-25 -24l2.5 -4h45l2.5 4z", "#5f4a48") + r(-24, -24, 2, 24, "#6e4a3a", .8) + r(22, -24, 2, 24, "#8a5c44", .8) + r(-25, -2, 50, 3, "#8f6a4a", .9);
const wasserturm = bodenschatten(13, 3) + linie("M-9 0L-6.5 -34M9 0L6.5 -34M-8 -10L7 -24M8 -10L-7 -24", T, 3) + linie("M-9 0L-6.5 -34M9 0L6.5 -34M-8 -10L7 -24M8 -10L-7 -24", "#93532f", 1.6) + p("M-12 -34v-19h24v19q-12 4 -24 0z", "#b06a3c") + glatt("M-12 -34v-19h7v20.4q-4 -.3 -7 -1.4z", "#6e3428", .6) + linie("M-12 -48.5q12 3 24 0M-12 -39q12 3 24 0", "#4a2a26", 1.3) + linie("M-5 -53v19M2 -53v20M8 -53v19", "#7a3f28", .6) + p("M-14 -53q14 -13 28 0z", "#7c3a2a") + glatt("M2 -59.4q7 1.5 11 6.2h-9z", "#b9603c", .8);
const windradmast = bodenschatten(9, 2.4) + linie("M-6 0L-1.2 -50M6 0L1.2 -50M-5 -9h10M-4 -20h8M-3 -31h6M-5 -9L4 -20M-4 -20L3 -31M-3 -31L1.6 -42", T, 2.4) + linie("M-6 0L-1.2 -50M6 0L1.2 -50M-5 -9h10M-4 -20h8M-3 -31h6M-5 -9L4 -20M-4 -20L3 -31M-3 -31L1.6 -42", "#a86a42", 1.2);
const kaktus = (dunkel = "#2f5a3a", mitte = "#4f8a48", hell = "#93bd5a") => {
  const arme = "M0 0V-31M0 -11H-9.5V-21M0 -15H9.5V-26";
  return bodenschatten(11, 2.6) + linie(arme, T, 9.4) + linie(arme, dunkel, 7.2) + `<g transform="translate(.8 -.3)">${linie(arme, mitte, 4.8)}</g><g transform="translate(2 -.6)">${linie(arme, hell, 1.4)}</g>` + linie("M-1.5 -29v27M-10.5 -19v5M8.4 -24v6", dunkel, .6, .9) + `<circle cx="0" cy="-35" r="1.8" fill="#ff7d8a" stroke="${T}" stroke-width=".6"/>`;
};
const busch = bodenschatten(9, 2) + [[-5, -3, 4.6], [4.5, -3, 5], [0, -5.4, 5.4]].map(([x, y, g]) => `<circle cx="${x}" cy="${y}" r="${g}" fill="#7d8238" stroke="${T}" stroke-width="1"/>`).join("") + [[-3.6, -4.6, 2.6], [6, -4.6, 2.8], [1.6, -7.4, 3]].map(([x, y, g]) => `<circle cx="${x}" cy="${y}" r="${g}" fill="#b5ad4e"/>`).join("");
const gras = linie("M-4 0q-1 -5 -4 -7M-1.6 0q0 -6 -1.6 -10M1 0q.4 -6 2.6 -9M3.6 0q1.6 -4 4.6 -5.6", T, 2) + linie("M-4 0q-1 -5 -4 -7M-1.6 0q0 -6 -1.6 -10M1 0q.4 -6 2.6 -9M3.6 0q1.6 -4 4.6 -5.6", "#d1a546", 1);
const schaedel = bodenschatten(9, 2) + linie("M-4 -7q-7 -1 -8 -6M4 -7q7 -1 8 -6", T, 3.2) + linie("M-4 -7q-7 -1 -8 -6M4 -7q7 -1 8 -6", "#e8d8ae", 1.8) + p("M-5 -9q5 -3 10 0l-1.6 5.5 -1.4 3.5h-4l-1.4 -3.5z", "#f6ead0", .9) + glatt("M-3.4 -6.8h2.2v2h-2.2zM1.2 -6.8h2.2v2h-2.2z", T);
const fass = bodenschatten(6, 2) + p("M-4.6 0q-2 -6 0 -12h9.2q2 6 0 12z", "#a65f36") + glatt("M-4.6 0q-2 -6 0 -12h3v12z", "#6b3428", .6) + linie("M-5.4 -3.4h10.8M-5.4 -8.6h10.8", "#3d2a2c", 1.2) + `<ellipse cx="0" cy="-12" rx="4.6" ry="1.5" fill="#c98a50" stroke="${T}" stroke-width=".8"/>`;
const wegweiser = bodenschatten(8, 2) + r(-1.4, -25, 2.8, 25, "#8a4a2e", .9) + p("M-12 -24h20l5 4 -5 4h-20z", "#d99a56", 1) + linie("M-9 -21.4h15M-9 -18.6h12", "#8c4a2c", .6, .8);
// Mineneingang: sitzt am Fuß der dritten Felswand, dort endet die Strecke
const mine = `<path d="M-24 2q-2 -32 9 -42q15 -9 30 0q12 10 10 42z" fill="#5a1f24" stroke="${T}" stroke-width="1.4"/>` + p("M-26 2l3 -17 -2 -9 7 -15 10 -7 14 1 10 8 4 13 -2 9 4 17h-9l-3 -30 -9 -7h-14l-8 8 -3 29z", "#a8442c", 1.3) + glatt("M8 -45l8 2 8 9 3 13 -4 0 -8 -14z", "#ee9148", .8) + glatt("M-25 1l3 -16 -1 -9 6 -12 2 8 -3 12 0 17z", "#6b2428", .6) +
  glatt("M-13 2v-28q13 -8 26 0v28z", "#1a0a12") + glatt("M-8 2v-18q8 -5 16 0v18z", "#ff9d3c", .16) + r(-16, -29, 5, 31, "#8a5030") + r(11, -29, 5, 31, "#a8683c") + r(-19, -34, 38, 6.4, "#9a5c36") + linie("M-15 -31h29M-13.6 -25v22M13.6 -25v22", "#5b2a1e", .6, .8) + p("M-3 -28v4h6v-4z", "#2b1018", .8) + `<circle cx="0" cy="-21" r="3" fill="#ffd45e" stroke="${T}" stroke-width=".9"/>`;
const lore = bodenschatten(13, 3) + p("M-11 -13h22l-3 11h-16z", "#7c7480") + glatt("M-11 -13h7l1 11h-5z", "#443c4c", .7) + linie("M-9 -9.5h18", "#4a4250", .8) + p("M-9.6 -13q3 -7 8 -5q4 -4 8 1q4 0 4 4z", "#ffc83d", .9) + glatt("M1 -17q4 -1 5 3h-4z", "#fff0a8") + [-5, 5].map((x) => `<circle cx="${x}" cy="-1" r="3" fill="#55343a" stroke="${T}" stroke-width="1"/><circle cx="${x}" cy="-1" r="1" fill="#c9a08a"/>`).join("");
const zaun = (n) => reihe(n, (i) => r(i * 13 - 1.2, -11, 2.4, 11.5, "#9a5c36", .8)) + linie(`M-2 -8.4h${n * 13 - 9}M-2 -4.4h${n * 13 - 9}`, T, 2.6) + linie(`M-2 -8.4h${n * 13 - 9}M-2 -4.4h${n * 13 - 9}`, "#c07f4a", 1.3);

const [, , gelaende] = process.argv, canyon = readdirSync(medien).find((d) => /^jagd-canyon.*\.png$/.test(d));
const karte = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1000" height="1050" viewBox="0 0 400 420"><defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stop-color="#fff"/><stop offset=".99" stop-color="#000"/></linearGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="119"><rect width="400" height="119" fill="url(#v)"/></mask></defs>
<image href="${uri(readFileSync(gelaende))}" width="400" height="420" preserveAspectRatio="none"/><g mask="url(#m)"><image href="${uri(readFileSync(new URL(canyon, medien)))}" x="-18" y="0" width="436" height="129" preserveAspectRatio="none"/></g>
${steht(222, 105, .82, windradmast)}${steht(166, 108, .84, wasserturm)}${steht(130, 110, .84, sheriff)}${steht(66, 113, .92, saloon)}${steht(16, 113, .8, kaktus())}${steht(107, 113.5, .72, fass)}${steht(99.5, 115, .72, fass)}${steht(189, 112, .8, zaun(3))}
${steht(290, 109, .55, kaktus())}${steht(348, 112, .7, kaktus())}${steht(262, 110, .7, busch)}${steht(387, 128, .8, busch)}
${steht(385, 200, .95, kaktus())}${steht(384, 296, .7, kaktus())}${steht(14, 222, .75, kaktus())}${steht(391, 330, .9, busch)}${steht(12, 268, .8, busch)}${steht(12, 200, .8, gras)}${steht(388, 214, .8, gras)}${steht(378, 162, .7, schaedel)}${steht(388, 368, .8, kaktus())}${steht(12, 300, .7, gras)}
${steht(34, 366, .98, mine)}${steht(8, 372, .9, busch)}${steht(20, 404, .95, lore)}${steht(94, 416, .7, gras)}${steht(240, 418, .8, busch)}${steht(330, 417, .8, gras)}${steht(56, 417, .7, gras)}
</svg>`;

// Saloonwand für den Steckbrief: Bretter mit Maserung, Astlöchern und Nägeln, oben fällt Laternenlicht ein
let saat = 5; const z = (a, b) => a + (saat = saat * 16807 % 2147483647) / 2147483647 * (b - a);
const brett = (x, b) => { const f = ["#8a4b2d", "#7c4028", "#94532f", "#80452b"][Math.floor(z(0, 4))]; return `<rect x="${x}" width="${b}" height="420" fill="${f}"/>` + reihe(9, () => { const m = x + z(4, b - 4), a = z(-20, 380), l = z(50, 190); return linie(`M${m} ${a}q${z(-5, 5)} ${l / 2} ${z(-3, 3)} ${l}`, z(0, 1) < .6 ? "#54271d" : "#b57445", z(.5, 1.7), z(.25, .6)); }) + (z(0, 1) < .6 ? (() => { const m = x + b / 2, y = z(30, 390); return [7, 4.6, 2.2].map((g, i) => `<ellipse cx="${m}" cy="${y}" rx="${g * .8}" ry="${g * 1.3}" fill="${i === 2 ? "#3a1a18" : "none"}" stroke="#4e241c" stroke-width="1" opacity=".8"/>`).join(""); })() : "") + glatt(`M${x + b - 3} 0h3v420h-3z`, "#3a1618", .55) + glatt(`M${x} 0h1.8v420h-1.8z`, "#d08a52", .4) + linie(`M${x + b} 0v420`, "#2b1018", 1.8) + [34, 372].map((y) => `<circle cx="${x + b / 2 + z(-4, 4)}" cy="${y}" r="2.2" fill="#3a2a2c" stroke="#2b1018" stroke-width=".6"/><circle cx="${x + b / 2 - .4}" cy="${y - .7}" r=".7" fill="#c9a08a"/>`).join(""); };
let x = -14, wandteile = ""; while (x < 400) { const b = z(38, 60); wandteile += brett(x, b); x += b; }
const wand = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="672" viewBox="0 0 400 420"><defs><radialGradient id="l" cx=".5" cy=".34" r=".78"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".5"/><stop offset=".5" stop-color="#c9693a" stop-opacity=".08"/><stop offset="1" stop-color="#1a0712" stop-opacity=".78"/></radialGradient></defs>${wandteile}<rect width="400" height="420" fill="url(#l)"/></svg>`;

// Vordergrund der Nahaufnahme und Münzen: [Name, Breite, Höhe, Zeichnung, Maßstab]; Fuß unten in der Mitte
const muenze = `<circle cx="0" cy="-16" r="14" fill="#c97a1c" stroke="${T}" stroke-width="2.4"/><circle cx="0" cy="-16" r="10.6" fill="#ffcf3f"/><path d="M-7.6 -23.4a10.6 10.6 0 0 1 9 -3.2l-7.6 18a10.6 10.6 0 0 1 -1.4 -14.8z" fill="#fff3ae" opacity=".85"/>` + p("M0 -23.6l2.2 4.6 5 .6 -3.7 3.5 1 5 -4.5 -2.5 -4.5 2.5 1 -5 -3.7 -3.5 5 -.6z", "#d98a1e", .8);
const fels = p("M-34 1l4 -17 13 -13 17 -3 15 8 11 10 6 15z", "#8a3a2a", 1.6) + glatt("M0 -31l15 8 11 10 5 13h-16l-5 -17z", "#e08444", .9) + glatt("M-33 0l4 -15 11 -11 3 11 -5 15z", "#5a1f24", .7) + linie("M-15 -26l4 12 -4 14M10 -20l4 9 -2 10", T, 1);
const teile = [["kaktus", 150, 220, kaktus(), 5.2], ["fels", 190, 100, fels, 2.5], ["busch", 120, 90, busch, 6], ["gras", 100, 70, gras, 5.6], ["zaun", 260, 90, `<g transform="translate(-26 0)">${zaun(5)}</g>`, 4.4], ["schaedel", 130, 90, schaedel, 5], ["muenze", 72, 72, muenze, 2.1], ["fass", 90, 100, fass, 6.4], ["rotor", 120, 120, `<g transform="translate(0 -15)">${reihe(12, (i) => `<g transform="rotate(${i * 30})">${p("M-.9 -3L-2.7 -12.6h5.4L.9 -3z", i % 2 ? "#e9c48e" : "#c98a50", .7)}</g>`)}<circle r="2.4" fill="#7c3a2a" stroke="${T}" stroke-width=".8"/></g>`, 4]];
let ax = 2, ay = 2, zeile = 0, lage = {}, inhalt = "";
for (const [name, b, h, s, g] of teile) { if (ax + b > 510) { ax = 2; ay += zeile + 4; zeile = 0; } lage[name] = [ax, ay, b, h]; inhalt += `<svg x="${ax}" y="${ay}" width="${b}" height="${h}" overflow="hidden"><g transform="translate(${b / 2} ${h - 8}) scale(${g})">${s}</g></svg>`; ax += b + 4; zeile = Math.max(zeile, h); }
const atlas = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${inhalt}</svg>`;

for (const alt of readdirSync(medien).filter((d) => /^jagd-(karte|wand|teile)-/.test(d))) rmSync(new URL(alt, medien));
const namen = {};
for (const [name, svg] of Object.entries({ karte, wand, teile: atlas })) {
  const png = new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng(); namen[name] = `jagd-${name}-${createHash("sha256").update(png).digest("hex").slice(0, 12)}.png`; writeFileSync(new URL(namen[name], medien), png); console.log(namen[name], png.length >> 10, "KB");
}
writeFileSync(new URL("../../src/figuren/jagd-medien.ts", import.meta.url), `import { readFileSync } from "node:fs";

// Generiert mit scripts/kopfgeld/backen.mjs: Wüstenkarte, Saloonwand und Einzelteile der Kopfgeldjagd.
export const JAGD_BILDER = ${JSON.stringify(namen, null, 2)} as const;
/** Lage der Einzelteile im Atlas: x, y, Breite, Höhe. */
export const JAGD_TEILE = ${JSON.stringify(lage)} as const;
const cache = new Map<string, Buffer>();

/** Nur diese festen, versionierten Bilder am öffentlichen Medien-Endpunkt. */
export function jagdMedium(datei: string): Buffer | null {
  if (!(Object.values(JAGD_BILDER) as readonly string[]).includes(datei)) return null;
  let bild = cache.get(datei);
  if (!bild) { bild = readFileSync(new URL(\`./medien/\${datei}\`, import.meta.url)); cache.set(datei, bild); }
  return bild;
}
`);
