import { type IsoDatum, imZeitraum, plusTage } from "./datum.js";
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
  /** Vorwarnung am Morgen vor dem Auftritt */
  teaser: "09:00",
  ankuendigung: "18:00",
  /** Spott zwischen den Jahren, nicht am selben Abend wie der Spott des regulären Bosses */
  spott: { datum: "2026-12-29", uhrzeit: "18:00" },
  /** Morgenmeldung: Festtagsbonus und was er sich über Nacht zurückgenascht hat */
  morgens: "10:00",
  /** Anteil der Lebenspunkte, den er sich an einem Tag ohne jedes Training zurückholt */
  naschAnteil: 0.05,
} as const;

export interface Festtag {
  name: string;
  /** Schaden aller Einheiten dieses Tages gegen den Weihnachtsboss, als Vielfaches */
  faktor: number;
  feuerwerk?: boolean;
}

const GAENSEBRATEN: Festtag = { name: "Gänsebraten-Bonus", faktor: 1.5 };
/** Tage mit Extraschaden, nur gegen den Weihnachtsboss; die Fleißpunkte bleiben unberührt. */
export const FESTTAGE: Readonly<Record<IsoDatum, Festtag>> = {
  "2026-12-25": GAENSEBRATEN,
  "2026-12-26": GAENSEBRATEN,
  "2026-12-31": { name: "Böller-Bonus", faktor: 2, feuerwerk: true },
  "2027-01-01": { name: "Kater-Bonus", faktor: 2, feuerwerk: true },
};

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
  /** Schaden abzüglich dessen, was sich der Weihnachtsboss zurückgenascht hat */
  schaden: number;
  /** Tage ohne jedes Training, an denen sich der Weihnachtsboss erholt hat */
  genascht: { datum: IsoDatum; menge: number }[];
  besiegt: boolean;
  /** ids aller, die in der Boss-Woche Last hatten */
  beteiligte: string[];
  /** ids aller, die nichts beigetragen haben */
  drueckeberger: string[];
}

type BossStand = {
  id: string;
  wochen: readonly Wochenwertung[];
  bossSchaden?: Readonly<Record<number, number>>;
  bossTage?: Readonly<Record<number, readonly number[]>>;
};

/**
 * Was sich ein Boss mit festem Zeitraum zurücknascht: An jedem vollen Tag ohne Training irgendwessen
 * einen festen Anteil, höchstens bis er wieder satt ist. Der erste Tag (er kommt erst abends) und der
 * laufende zählen nicht, und wer einmal liegt, bleibt liegen. Aus den Trainings berechnet, ein
 * Nachtrag für gestern nimmt ihm die Mahlzeit also wieder weg.
 */
function naschtage(boss: BossEinstellung, staende: readonly BossStand[]): BossKampf["genascht"] {
  if (!boss.zeitraum) return [];
  const tage = staende.map((st) => st.bossTage?.[boss.stufe] ?? []);
  const anzahl = Math.max(0, ...tage.map((t) => t.length));
  const portion = Math.round(boss.lebenspunkte * PLAETZCHEN.naschAnteil);
  const genascht: BossKampf["genascht"] = [];
  let schaden = 0;
  for (let i = 0; i < anzahl; i++) {
    const amTag = tage.reduce((s, t) => s + (t[i] ?? 0), 0);
    schaden += amTag;
    if (schaden >= boss.lebenspunkte) break;
    const menge = Math.min(portion, schaden);
    if (amTag > 0 || i === 0 || i === anzahl - 1 || menge === 0) continue;
    schaden -= menge;
    genascht.push({ datum: plusTage(boss.zeitraum.von, i), menge });
  }
  return genascht;
}

/** Wie weit der Boss angeknabbert ist: 0 (ganz) bis 3 (unter einem Viertel). */
export function knabberStufe(k: Pick<BossKampf, "lebenspunkte" | "schaden">): number {
  return Math.max(0, Math.min(3, Math.floor((k.schaden / k.lebenspunkte) * 4)));
}

export function bossKampf(
  boss: BossEinstellung,
  staende: readonly BossStand[],
): BossKampf {
  const last = (st: (typeof staende)[number]) => bossSchadenVon(boss, st);
  const genascht = naschtage(boss, staende);
  const schaden = staende.reduce((s, st) => s + last(st), 0) - genascht.reduce((s, g) => s + g.menge, 0);
  return {
    ...boss,
    bonus: BOSS_STUFEN[boss.stufe].bonus,
    schaden,
    genascht,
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
