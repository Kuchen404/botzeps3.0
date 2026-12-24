import type { Pose } from "./figuren.js";

/**
 * Weihnachtsmützen für die zwölf Kämpfer beim Weihnachtsboss. Die Figuren sind fertige Bilder,
 * deshalb steht hier je Figur und Pose von Hand, wo die Stirn sitzt: Mitte x, y und Breite der
 * Krempe in den Koordinaten der Figur-SVGs (viewBox -58 -12 116 172).
 */
type Sitz = readonly [x: number, y: number];
const SITZ: Partial<Record<Pose, readonly Sitz[]>> = {
  bereit: [[4, 45], [-1, 43], [0, 34], [2, 25], [-1, 46], [6, 35], [-1, 40], [2, 35], [0, 45], [4, 45], [3, 43], [3, 46]],
  schlag: [[-14, 42], [0, 40], [14, 30], [13, 24], [10, 45], [11, 36], [12, 39], [12, 33], [9, 41], [10, 44], [13, 43], [8, 44]],
  jubel: [[2, 38], [1, 39], [-1, 27], [0, 20], [0, 44], [0, 33], [3, 34], [0, 31], [2, 38], [-1, 39], [0, 41], [-1, 43]],
  ko: [[-5, 52], [0, 51], [0, 41], [-6, 32], [-4, 61], [2, 51], [-5, 51], [3, 48], [-1, 55], [-6, 52], [4, 53], [1, 54]],
};
/** Kopfbreite je Figur; Afro und Helm brauchen mehr Stoff. */
const BREITE = [40, 36, 36, 38, 36, 38, 38, 38, 34, 46, 42, 36] as const;

const MUETZE =
  `<path d="M-19 0 C-18 -15 -8 -24 5 -23 C16 -22 23 -14 26 -4 C20 -9 17 -8 17 -4 L18 1 Z" fill="#d8262e" stroke="#1d1326" stroke-width="2.4" stroke-linejoin="round"/>` +
  `<path d="M-13 -5 C-11 -13 -5 -18 2 -19" fill="none" stroke="#ff8a86" stroke-width="2.4" stroke-linecap="round"/>` +
  `<path d="M-21 2 C-23 -4 -17 -6 -14 -4 C-10 -7 -5 -7 -2 -5 C2 -8 7 -7 10 -5 C14 -7 21 -5 21 1 C21 6 15 6 12 4 C8 7 3 7 0 5 C-4 8 -9 7 -12 5 C-16 7 -20 6 -21 2 Z" fill="#fffaf0" stroke="#1d1326" stroke-width="2.4" stroke-linejoin="round"/>` +
  `<circle cx="27" cy="-1" r="5" fill="#fffaf0" stroke="#1d1326" stroke-width="2.4"/>`;

/** Je Pose Stirnmitte x, y und Kopfbreite, für die WebGL-Bühne. */
export function muetzenSitz(nr: number): Partial<Record<Pose, readonly [x: number, y: number, breite: number]>> {
  return Object.fromEntries(Object.entries(SITZ).map(([pose, liste]) => [pose, [...liste[nr]!, BREITE[nr]!]]));
}

/** Setzt den gezeichneten Posen einer Figur die Mütze auf. */
export function mitMuetze(nr: number, posen: Partial<Record<Pose, string>>): Partial<Record<Pose, string>> {
  return Object.fromEntries(
    Object.entries(posen).map(([pose, svg]) => {
      const sitz = SITZ[pose as Pose]?.[nr];
      if (!sitz) return [pose, svg];
      const g = `<g transform="translate(${sitz[0]} ${sitz[1]}) scale(${(BREITE[nr]! / 42).toFixed(2)})">${MUETZE}</g>`;
      return [pose, svg.replace(/<\/svg>$/, `${g}</svg>`)];
    }),
  );
}
