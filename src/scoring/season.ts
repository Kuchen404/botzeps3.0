import { type IsoDatum, plusTage, tageZwischen, imZeitraum } from "./datum.js";
import { type Faktor, type Training, type Wochenwertung, FLEISS, gesamtLast, werteWochen } from "./fleiss.js";
import { type BossEinstellung, FESTTAGE, PLAETZCHEN, bossKampf, bossTrefferFaktor, trifftBoss } from "./boss.js";
import {
  type Fortschrittswertung,
  type Koerpermassen,
  type Messung,
  FORTSCHRITT,
  aktuellerWert,
  fortschritt,
  fortschrittAusGruppe,
  startwert,
} from "./fortschritt.js";

export interface SeasonEinstellungen {
  start: IsoDatum;
  wochen: number;
  /** Gewichtung in Prozent, zusammen 100. Standard 50/50. */
  gewichtFleiss: number;
  gewichtFortschritt: number;
  wochenzielLast: number;
  /** Angekündigte Bosse der Season. */
  bosse?: readonly BossEinstellung[];
}

export const STANDARD_SEASON: Omit<SeasonEinstellungen, "start"> = {
  wochen: 10,
  gewichtFleiss: 50,
  gewichtFortschritt: 50,
  wochenzielLast: FLEISS.wochenzielLast,
};

export interface Teilnehmer {
  id: string;
  name: string;
  /** Tag des Beitritts; vor oder am Season-Start heißt regulärer Start. */
  beitritt: IsoDatum;
  /** Ohne Körperfettwaage: Fortschritt ist der Median der Gruppe. */
  ohneWaage?: boolean;
  trainings: readonly Training[];
  messungen: readonly Messung[];
}

export interface TeilnehmerStand {
  id: string;
  name: string;
  wochen: Wochenwertung[];
  /** Summe der Fleißpunkte inkl. Serienbonus, ungewichtet. */
  fleiss: number;
  start: Koerpermassen | null;
  aktuell: Koerpermassen | null;
  fortschritt: Fortschrittswertung | null;
  ohneWaage?: boolean;
  /** Bonus für Siege gegen Bosse, ungewichtet in `gesamt` enthalten. */
  bossBonus: number;
  /** Schaden je Boss, nach Stufe (Einheiten in der Schwäche doppelt, in der Resistenz halb) */
  bossSchaden?: Record<number, number>;
  /** Für Bosse mit festem Zeitraum: Schaden je Tag, vom ersten bis zum Stichtag */
  bossTage?: Record<number, number[]>;
  /** Gewichtete Gesamtpunkte. */
  gesamt: number;
  /** Gewichtete Fleißpunkte (Tiebreaker). */
  fleissGewichtet: number;
  platz: number;
}

/** Ob in der letzten Season-Woche gemessen wurde (Pflicht fürs Finale). */
export function hatAbschlussmessung(s: Pick<SeasonEinstellungen, "start" | "wochen">, messungen: readonly { datum: IsoDatum }[]): boolean {
  const ende = seasonEnde(s);
  const von = plusTage(ende, -6);
  return messungen.some((m) => imZeitraum(m.datum, von, ende));
}

/** Letzter Tag der Season (inklusive). */
export function seasonEnde(s: Pick<SeasonEinstellungen, "start" | "wochen">): IsoDatum {
  return plusTage(s.start, s.wochen * 7 - 1);
}

/** 0-basierte Woche eines Datums in der Season, oder null außerhalb. */
export function wocheVon(s: Pick<SeasonEinstellungen, "start" | "wochen">, datum: IsoDatum): number | null {
  const tage = tageZwischen(s.start, datum);
  if (tage < 0) return null;
  const woche = Math.floor(tage / 7);
  return woche < s.wochen ? woche : null;
}

/**
 * Wann der Weihnachtsboss in dieser Season kämpft und welcher Wochenbericht ihn abrechnet,
 * oder null, wenn die Season an seinem ersten Tag nicht läuft. Endet sie früher, ist er mit ihr vorbei.
 */
export function plaetzchenZeitraum(s: Pick<SeasonEinstellungen, "start" | "wochen">): { von: IsoDatum; bis: IsoDatum; woche: number } | null {
  if (wocheVon(s, PLAETZCHEN.von) === null) return null;
  const ende = seasonEnde(s);
  const bis = PLAETZCHEN.bis < ende ? PLAETZCHEN.bis : ende;
  return { von: PLAETZCHEN.von, bis, woche: wocheVon(s, bis)! };
}

/**
 * Kalibrierfenster eines Teilnehmers: die 7 Tage vor Season-Start,
 * bei spätem Einstieg die ersten 7 Tage ab Beitritt.
 */
export function kalibrierFenster(
  s: Pick<SeasonEinstellungen, "start">,
  beitritt: IsoDatum,
): { von: IsoDatum; bis: IsoDatum } {
  if (beitritt <= s.start) {
    return { von: plusTage(s.start, -FORTSCHRITT.fensterTage), bis: plusTage(s.start, -1) };
  }
  return { von: beitritt, bis: plusTage(beitritt, FORTSCHRITT.fensterTage - 1) };
}

/** Faktor, mit dem eine Säule in die Gesamtwertung eingeht (50 % → 1). */
function gewichtsFaktor(prozent: number): number {
  return prozent / 50;
}

/**
 * Berechnet den Stand eines Teilnehmers am `stichtag` (inklusive).
 * Liegt der Stichtag nach Season-Ende, gilt das Season-Ende.
 * Wochen vor dem Beitritt zählen beim Fleiß mit 0.
 */
export function teilnehmerStand(
  s: SeasonEinstellungen,
  t: Teilnehmer,
  stichtag: IsoDatum,
): Omit<TeilnehmerStand, "platz"> {
  const ende = seasonEnde(s);
  const bis = stichtag < ende ? stichtag : ende;
  const laufendeWochen = bis < s.start ? 0 : (wocheVon(s, bis) ?? s.wochen - 1) + 1;

  const lasten: number[] = Array.from({ length: laufendeWochen }, () => 0);
  const proWoche: Training[][] = lasten.map(() => []);
  for (const tr of t.trainings) {
    if (!imZeitraum(tr.datum, s.start, bis) || tr.datum < t.beitritt) continue;
    const woche = wocheVon(s, tr.datum);
    if (woche !== null) proWoche[woche]?.push(tr);
  }
  proWoche.forEach((liste, i) => (lasten[i] = gesamtLast(liste)));
  const wochen = werteWochen(lasten, s.wochenzielLast);
  const bossSchaden: Record<number, number> = {};
  const bossTage: Record<number, number[]> = {};
  for (const boss of s.bosse ?? []) {
    const liste = proWoche.flatMap((trainings, woche) => trainings.filter((tr) => trifftBoss(boss, tr.datum, woche)));
    const treffer = liste.map((tr) => {
      const faktor = bossTrefferFaktor(boss, tr.sportartId) * (boss.zeitraum ? (FESTTAGE[tr.datum]?.faktor ?? 1) : 1);
      return faktor === 1 ? tr : { ...tr, faktor: (tr.faktor * faktor) as Faktor };
    });
    bossSchaden[boss.stufe] = gesamtLast(treffer);
    if (boss.zeitraum) {
      const { von, bis: letzter } = boss.zeitraum;
      const anzahl = Math.max(0, tageZwischen(von, bis < letzter ? bis : letzter) + 1);
      bossTage[boss.stufe] = Array.from({ length: anzahl }, (_, i) => gesamtLast(treffer.filter((tr) => tr.datum === plusTage(von, i))));
    }
  }
  const fleiss = wochen.reduce((summe, w) => summe + w.punkte, 0);

  const fleissGewichtet = fleiss * gewichtsFaktor(s.gewichtFleiss);
  if (t.ohneWaage) {
    // Fortschritt kommt erst in seasonStand dazu, wenn die Werte der anderen feststehen
    return { id: t.id, name: t.name, wochen, fleiss, start: null, aktuell: null, fortschritt: null, ohneWaage: true, bossBonus: 0, bossSchaden, bossTage, gesamt: fleissGewichtet, fleissGewichtet };
  }

  const fenster = kalibrierFenster(s, t.beitritt);
  const start = startwert(t.messungen, fenster.von, fenster.bis);
  // Aktuelle Werte erst nach der Kalibrierung, sonst wäre der Fortschritt trivial 0.
  const aktuell = start && bis > fenster.bis ? aktuellerWert(t.messungen, bis, plusTage(fenster.bis, 1)) : null;
  let fw = start && aktuell ? fortschritt(start, aktuell) : null;
  // Pflichtmessung fürs Finale: Wer in der letzten Woche nicht auf die Waage steigt,
  // behält keine alten guten Werte; schlechte bleiben, sonst lohnte sich das Weglassen
  if (fw && bis >= ende && fw.punkte > 0 && !hatAbschlussmessung(s, t.messungen)) {
    fw = { fettAbbauPct: 0, muskelAufbauPct: 0, punkte: 0, ohneAbschlussmessung: true };
  }

  const gesamt = fleissGewichtet + (fw?.punkte ?? 0) * gewichtsFaktor(s.gewichtFortschritt);

  return { id: t.id, name: t.name, wochen, fleiss, start, aktuell, fortschritt: fw, bossBonus: 0, bossSchaden, bossTage, gesamt, fleissGewichtet };
}

/**
 * Rangliste: höchste Gesamtpunkte zuerst, bei Gleichstand gewinnt mehr Fleiß.
 * Wer in beidem gleich ist, teilt sich den Platz.
 */
export function rangliste<T extends { gesamt: number; fleissGewichtet: number }>(
  staende: readonly T[],
): (T & { platz: number })[] {
  const sortiert = [...staende].sort((a, b) => b.gesamt - a.gesamt || b.fleissGewichtet - a.fleissGewichtet);
  const ergebnis: (T & { platz: number })[] = [];
  sortiert.forEach((stand, i) => {
    const vorher = ergebnis[i - 1];
    const gleich = vorher && vorher.gesamt === stand.gesamt && vorher.fleissGewichtet === stand.fleissGewichtet;
    ergebnis.push({ ...stand, platz: gleich ? vorher.platz : i + 1 });
  });
  return ergebnis;
}

/** Stand aller Teilnehmer; für jeden besiegten Boss bekommen alle Beteiligten den Bonus. */
export function seasonStand(s: SeasonEinstellungen, teilnehmer: readonly Teilnehmer[], stichtag: IsoDatum): TeilnehmerStand[] {
  let staende = teilnehmer.map((t) => teilnehmerStand(s, t, stichtag));
  const ausGruppe = fortschrittAusGruppe(staende.filter((st) => !st.ohneWaage && st.fortschritt).map((st) => st.fortschritt!.punkte));
  if (ausGruppe) {
    const zusatz = ausGruppe.punkte * gewichtsFaktor(s.gewichtFortschritt);
    staende = staende.map((st) => (st.ohneWaage ? { ...st, fortschritt: ausGruppe, gesamt: st.gesamt + zusatz } : st));
  }
  for (const boss of s.bosse ?? []) {
    const kampf = bossKampf(boss, staende);
    if (!kampf.besiegt) continue;
    const beteiligt = new Set(kampf.beteiligte);
    staende = staende.map((st) =>
      beteiligt.has(st.id) ? { ...st, bossBonus: st.bossBonus + kampf.bonus, gesamt: st.gesamt + kampf.bonus } : st,
    );
  }
  return rangliste(staende);
}

/** „Fleiß der Woche“: alle mit der höchsten Last in dieser Woche (mindestens > 0). */
export function fleissDerWoche(staende: readonly TeilnehmerStand[], woche: number): TeilnehmerStand[] {
  const last = (st: TeilnehmerStand) => st.wochen[woche]?.last ?? 0;
  const max = Math.max(0, ...staende.map(last));
  if (max === 0) return [];
  return staende.filter((st) => last(st) === max);
}

/**
 * „Rote Laterne“ (Gegenstück zum Fleiß der Woche): alle mit der niedrigsten Last der Woche.
 * Zählt nur, wer die ganze Woche dabei war; keine Laterne, wenn alle gleich viel haben.
 */
export function roteLaterne(
  start: IsoDatum,
  woche: number,
  teilnehmer: readonly { id: string; beitritt: IsoDatum; last: number }[],
): string[] {
  const dabei = teilnehmer.filter((t) => t.beitritt <= plusTage(start, woche * 7));
  if (dabei.length < 2) return [];
  const lasten = dabei.map((t) => t.last);
  const min = Math.min(...lasten);
  if (min === Math.max(...lasten)) return [];
  return dabei.filter((t) => t.last === min).map((t) => t.id);
}

export interface TeamStand {
  id: string;
  name: string;
  /** Durchschnitt der Mitglieder mit Startwert (oder ohne Waage). */
  durchschnitt: number;
  /** +3 für jede Woche, in der alle Mitglieder ihr Ziel erreicht haben. */
  bonus: number;
  /** 0-basierte Wochen, in denen es den Bonus gab. */
  bonusWochen: number[];
  gesamt: number;
  platz: number;
}

export const TEAM_BONUS_PRO_WOCHE = 3;

export function teamStand(
  teams: readonly { id: string; name: string; mitglieder: readonly string[] }[],
  staende: readonly TeilnehmerStand[],
): TeamStand[] {
  const nachId = new Map(staende.map((st) => [st.id, st]));
  const ergebnis = teams.map((team) => {
    const mitglieder = team.mitglieder.map((id) => nachId.get(id)).filter((st) => st !== undefined);
    const mitStart = mitglieder.filter((st) => st.start !== null || st.ohneWaage);
    const durchschnitt = mitStart.length ? mitStart.reduce((s, st) => s + st.gesamt, 0) / mitStart.length : 0;
    const anzahlWochen = Math.max(0, ...mitglieder.map((st) => st.wochen.length));
    const bonusWochen: number[] = [];
    for (let w = 0; w < anzahlWochen; w++) {
      if (mitglieder.length > 0 && mitglieder.every((st) => st.wochen[w]?.zielErreicht)) bonusWochen.push(w);
    }
    const bonus = bonusWochen.length * TEAM_BONUS_PRO_WOCHE;
    return { id: team.id, name: team.name, durchschnitt, bonus, bonusWochen, gesamt: durchschnitt + bonus };
  });
  const sortiert = [...ergebnis].sort((a, b) => b.gesamt - a.gesamt);
  const mitPlatz: TeamStand[] = [];
  sortiert.forEach((team, i) => {
    const vorher = mitPlatz[i - 1];
    mitPlatz.push({ ...team, platz: vorher && vorher.gesamt === team.gesamt ? vorher.platz : i + 1 });
  });
  return mitPlatz;
}
