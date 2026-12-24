import { type IsoDatum, imZeitraum } from "./datum.js";
import type { Wochenwertung } from "./fleiss.js";

/**
 * Boss-Wochen: Zweimal pro Season greift ein Boss an, in der 2. Woche und als
 * aufgepumpte Version in der vorletzten. Jeder Lastpunkt der Gruppe in dieser Woche
 * ist Schaden. Fällt er bis Wochenende, bekommt jeder, der mitgeprügelt hat, einen Bonus.
 * Stufe 3 ist der Weihnachtsboss mit festem Zeitraum statt einer Season-Woche (siehe `PLAETZCHEN`).
 */
export const BOSS_STUFEN = {
  1: { woche: (_wochen: number) => 1, lebenspunkteFaktor: 1.1, bonus: 5 },
  2: { woche: (wochen: number) => wochen - 2, lebenspunkteFaktor: 1.5, bonus: 10 },
  // So stark wie der erste Boss, aber mit elf statt sieben Tagen Zeit
  3: { lebenspunkteFaktor: 1.1, bonus: 5 },
} as const;

export type BossStufe = keyof typeof BOSS_STUFEN;
/** Stufen mit fester Season-Woche. */
export type WochenStufe = 1 | 2;
export const STUFEN: readonly WochenStufe[] = [1, 2];

/**
 * Der Weihnachtsboss 2026: kommt an Heiligabend und bleibt bis zum Sonntag nach Silvester,
 * weil zwischen den Tagen kaum einer Zeit zum Trainieren hat. Er läuft neben Minispiel und
 * regulärem Boss her, ein Training trifft dann beide.
 */
export const PLAETZCHEN = {
  stufe: 3,
  name: "Das Killer-Plätzchen",
  von: "2026-12-24",
  bis: "2027-01-03",
  ankuendigung: "18:00",
  /** Spott zwischen den Jahren, nicht am selben Abend wie der Spott des regulären Bosses */
  spott: { datum: "2026-12-29", uhrzeit: "18:00" },
} as const;

/** Uhrzeit der Ankündigung am ersten Tag der Boss-Woche. */
export const BOSS_ANKUENDIGUNG = "09:00";
/** Bosse gibt es erst ab dieser Season-Länge, sonst fallen Anfang und Ende zusammen. */
export const BOSS_MIN_WOCHEN = 4;

export const BOSS_NAMEN = [
  "Der innere Schweinehund",
  "Der Dönerteller XXL",
  "Das Sofa der Verdammnis",
  "König Bierbauch",
  "Die Chipstüte des Grauens",
  "Der Lieferdienst-Lord",
  "Graf Gemütlich",
] as const;

const EMOJI: Record<(typeof BOSS_NAMEN)[number], string> = {
  "Der innere Schweinehund": "🐷",
  "Der Dönerteller XXL": "🥙",
  "Das Sofa der Verdammnis": "🛋️",
  "König Bierbauch": "🍺",
  "Die Chipstüte des Grauens": "🍟",
  "Der Lieferdienst-Lord": "🛵",
  "Graf Gemütlich": "🦥",
};

/** Zeichen vor den Meldungen eines Bosses in der Gruppe. */
export function bossZeichen(stufe: BossStufe): string {
  return stufe === PLAETZCHEN.stufe ? "🍪" : "🐉";
}

/** Bild des Bosses für die Mini App; unbekannte Namen werden zum Drachen. */
export function bossEmoji(name: string): string {
  if (name === PLAETZCHEN.name) return "🍪";
  return EMOJI[name as keyof typeof EMOJI] ?? "🐉";
}

/** 0-basierte Boss-Woche einer Stufe, oder null, wenn die Season zu kurz ist. */
export function bossWoche(stufe: WochenStufe, wochen: number): number | null {
  return wochen >= BOSS_MIN_WOCHEN ? BOSS_STUFEN[stufe].woche(wochen) : null;
}

/** Stufe 1 heißt wie der Boss, Stufe 2 ist seine aufgepumpte Version. */
export function bossAnzeigename(name: string, stufe: BossStufe): string {
  return stufe === 2 ? `${name} (aufgepumpt)` : name;
}

export function bossLebenspunkte(stufe: BossStufe, teilnehmer: number, wochenziel: number): number {
  const roh = teilnehmer * wochenziel * BOSS_STUFEN[stufe].lebenspunkteFaktor;
  return Math.max(50, Math.round(roh / 50) * 50);
}

export interface BossEinstellung {
  stufe: BossStufe;
  /** 0-basierte Woche der Season, deren Bericht den Boss abrechnet. */
  woche: number;
  /** Fester Zeitraum (inklusive) statt der ganzen Woche `woche` */
  zeitraum?: { von: IsoDatum; bis: IsoDatum };
  lebenspunkte: number;
  /** id der Sportart, die doppelten Schaden macht */
  schwaeche?: number | null;
  /** id der Sportart, die nur halben Schaden macht */
  resistenz?: number | null;
}

/** Ob ein Training an diesem Tag (in Season-Woche `woche`) den Boss trifft. */
export function trifftBoss(boss: Pick<BossEinstellung, "woche" | "zeitraum">, datum: IsoDatum, woche: number | null): boolean {
  return boss.zeitraum ? imZeitraum(datum, boss.zeitraum.von, boss.zeitraum.bis) : boss.woche === woche;
}

/** Schaden einer Einheit in der Schwäche des Bosses, als Vielfaches. */
export const SCHWAECHE_FAKTOR = 2;

/** Nur Sportarten ab diesem Faktor (Krafttraining ×3) taugen als Schwäche, kein Spazieren, Garten oder Yoga. */
export const SCHWAECHE_MIN_FAKTOR = 3;

/** Schaden einer Einheit in der Resistenz des Bosses, als Vielfaches. */
export const RESISTENZ_FAKTOR = 0.5;

/** Schadensfaktor einer Einheit gegen den Boss: doppelt in der Schwäche, halb in der Resistenz. */
export function bossTrefferFaktor(boss: Pick<BossEinstellung, "schwaeche" | "resistenz">, sportartId: number | undefined): number {
  if (sportartId === undefined) return 1;
  if (boss.schwaeche != null && sportartId === boss.schwaeche) return SCHWAECHE_FAKTOR;
  if (boss.resistenz != null && sportartId === boss.resistenz) return RESISTENZ_FAKTOR;
  return 1;
}

/** Schaden eines Teilnehmers am Boss: Last der Boss-Woche bzw. des Zeitraums, Einheiten in der Schwäche doppelt. */
export function bossSchadenVon(
  boss: Pick<BossEinstellung, "stufe" | "woche">,
  st: { wochen: readonly Wochenwertung[]; bossSchaden?: Readonly<Record<number, number>> },
): number {
  return st.bossSchaden?.[boss.stufe] ?? st.wochen[boss.woche]?.last ?? 0;
}

export interface BossKampf extends BossEinstellung {
  bonus: number;
  schaden: number;
  besiegt: boolean;
  /** ids aller, die in der Boss-Woche Last hatten */
  beteiligte: string[];
  /** ids aller, die nichts beigetragen haben */
  drueckeberger: string[];
}

export function bossKampf(
  boss: BossEinstellung,
  staende: readonly { id: string; wochen: readonly Wochenwertung[]; bossSchaden?: Readonly<Record<number, number>> }[],
): BossKampf {
  const last = (st: (typeof staende)[number]) => bossSchadenVon(boss, st);
  const schaden = staende.reduce((s, st) => s + last(st), 0);
  return {
    ...boss,
    bonus: BOSS_STUFEN[boss.stufe].bonus,
    schaden,
    besiegt: schaden >= boss.lebenspunkte,
    beteiligte: staende.filter((st) => last(st) > 0).map((st) => st.id),
    drueckeberger: staende.filter((st) => last(st) === 0).map((st) => st.id),
  };
}

/** Lebensbalken, z. B. "▓▓▓▓░░░░░░" für 40 % übrig. */
export function lebensbalken(k: Pick<BossKampf, "lebenspunkte" | "schaden">, breite = 10): string {
  const uebrig = Math.max(0, k.lebenspunkte - k.schaden) / k.lebenspunkte;
  const voll = Math.ceil(uebrig * breite);
  return "▓".repeat(voll) + "░".repeat(breite - voll);
}
