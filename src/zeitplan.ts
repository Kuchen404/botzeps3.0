import type { Db } from "./db/index.js";
import { type SeasonZeile, bossPin, bosseDerSeason, kuendigeBossAn, ladeTeilnehmer, seasonNachId, setzeBossPin } from "./db/season-repo.js";
import { alleTrainings, vergebeErfolge } from "./db/erfolg-repo.js";
import { BOSS_ANKUENDIGUNG, BOSS_NAMEN, BOSS_STUFEN, type BossStufe, PLAETZCHEN, STUFEN, bossAnzeigename, bossKampf, bossLebenspunkte, bossWoche, bossZeichen, lebensbalken, RESISTENZ_FAKTOR, SCHWAECHE_FAKTOR, SCHWAECHE_MIN_FAKTOR } from "./scoring/boss.js";
import { type ErfolgArt, TAGESSERIE_AB, aktuelleTagesserie, bossSiegErfolge, finaleErfolge, laengsteTagesserie, laternenErfolge, trainingsErfolge, wochenErfolge } from "./scoring/erfolge.js";
import { fuelle } from "./texte/sprueche.js";
import { BOSS_NERVOES, FESTTAG_ANSAGEN, PLAETZCHEN_GENASCHT, PLAETZCHEN_NERVOES, PLAETZCHEN_TEASER, bossBeben, bossTeaser, bossTexte } from "./boss/texte.js";
import { steckbriefSvg } from "./boss/plakat.js";
import { alsPng } from "./diagramm/png.js";
import { gruppeNachId, sportartenDerGruppe } from "./db/repo.js";
import { faktorenAnkuendigung } from "./bericht/faktoren.js";
import { berechneStand, berechneTeams } from "./bericht/stand.js";
import { diagrammPng, gruppenDiagramm, punkteverlauf } from "./bericht/punkteverlauf.js";
import { type Extras, type Vorwoche, finale, wochenbericht } from "./bericht/texte.js";
import { lokalesDatum, plusTage, tageZwischen, zeitpunktIn } from "./scoring/datum.js";
import { FORTSCHRITT } from "./scoring/fortschritt.js";
import { kalibrierFenster, plaetzchenZeitraum, roteLaterne, seasonEnde, wocheVon } from "./scoring/season.js";
import { kuschelsportler, lauwarmBilanz } from "./scoring/lauwarm.js";
import { laternen } from "./db/laterne-repo.js";
import type { LaterneTraeger } from "./bericht/texte.js";
import { log } from "./log.js";
import { abgelaufeneAbstimmungen, beendeAbstimmung } from "./db/abstimmung-repo.js";
import { setzeGruppenNachricht } from "./db/repo.js";
import { ABSTIMMUNG_STUNDEN, ergebnisText } from "./bot/abstimmung.js";
import { trainingsPostText } from "./bot/sport.js";
import { meldungenNachTraining, mitMeldungen } from "./bericht/nach-training.js";
import { type HypeKanal, fuehreHypeAus } from "./hype/hype.js";
import { COUNTDOWN_VERFALL_MS, countdownTermine, countdownText, countdownZeitpunkt } from "./bericht/kalibrierung.js";
import { kuendigeMinispielAn, loeseMinispielAuf, meldeMinispielLage, minispielTeaserFuer, minispielTermine } from "./minispiel/ablauf.js";

/**
 * Berichte und Erinnerungen als fällige Termine in der Datenbank (Konzept 9):
 * `plane` legt sie idempotent an, `fuehreAus` erledigt fällige genau einmal.
 * Nach einem Neustart wird Verpasstes nachgeholt, Erinnerungen aber nur bis 2 Stunden zu spät.
 */

/** Sendet eine Nachricht (auf Wunsch mit Knopf zur Mini App) und gibt, wenn bekannt, ihre message_id zurück. */
export type Sender = (chatId: number, text: string, optionen?: { appKnopf?: boolean }) => Promise<number | void>;
/** Sendet ein PNG als Foto, auf Wunsch mit Bildunterschrift, und gibt, wenn bekannt, die message_id zurück. */
export type FotoSender = (chatId: number, png: Uint8Array, beschriftung?: string) => Promise<number | void>;

/** Was der Zeitplan außer Senden noch kann; ohne Angabe passiert es eben nicht (Tests). */
export interface ZeitplanExtras {
  /** Pause zwischen den Etappen eines Boss-Auftritts */
  pause?: () => Promise<void>;
  anpinnen?: (chatId: number, nachrichtId: number) => Promise<unknown>;
  loesen?: (chatId: number, nachrichtId: number) => Promise<unknown>;
  /** Beiträge der Hype-Woche (/hype) */
  hype?: HypeKanal;
}

/** Echte Extras für den Bot: Pausen, Anpinnen (still, ohne zweite Benachrichtigung) und Lösen. */
export function zeitplanExtras(
  api: {
    pinChatMessage: (chatId: number, nachrichtId: number, o?: { disable_notification?: boolean }) => Promise<unknown>;
    unpinChatMessage: (chatId: number, nachrichtId?: number) => Promise<unknown>;
  },
  etappeMs = BOSS_ETAPPE_MS,
): ZeitplanExtras {
  return {
    pause: () => (etappeMs > 0 ? new Promise((fertig) => setTimeout(fertig, etappeMs)) : Promise.resolve()),
    anpinnen: (chatId, nachrichtId) => api.pinChatMessage(chatId, nachrichtId, { disable_notification: true }),
    loesen: (chatId, nachrichtId) => api.unpinChatMessage(chatId, nachrichtId),
  };
}

/** Hinweis im letzten Wochenbericht vor dem Finale. */
export const PFLICHTMESSUNG =
  "⚖️ Nächste Woche ist Finale. Pflicht: mindestens einmal auf die Waage. Wer in der letzten Woche nicht misst, kriegt 0 Fortschrittspunkte, alte gute Werte zählen dann nicht mehr.";

/** Pause zwischen den Etappen des Boss-Auftritts. */
export const BOSS_ETAPPE_MS = 4000;
/** Spott des Bosses am Donnerstag der Boss-Woche. */
export const BOSS_SPOTT = { tag: 3, uhrzeit: "18:00" } as const;

const ERINNERUNG_VERFALL_MS = 2 * 60 * 60 * 1000;
export const ERINNERUNG = {
  tageOhneTraining: 3,
  tageOhneMessung: 4,
  /** Ab so vielen Tagen vor Season-Ende erinnert der Bot an die Pflichtmessung fürs Finale (Freitag). */
  abschlussTageVorher: 2,
} as const;

interface TerminZeile {
  id: number;
  art:
    | "wochenbericht"
    | "finale"
    | "erinnerung"
    | "boss1"
    | "boss2"
    | "boss1_spott"
    | "boss2_spott"
    | "boss3"
    | "boss3_spott"
    | "boss3_teaser"
    | "boss3_morgen"
    | "minispiel"
    | "minispiel_lage"
    | "countdown"
    | "faktoren_neu";
  season: number | null;
  nutzer: number | null;
  faellig_am: string;
  versuche: number;
  /** Bei einem Wiederholungsversuch: schon gesendete Nachrichten, Nummer des Sendens → message_id */
  gesendet: string | null;
}

const STUFE_VON = { boss1: 1, boss2: 2, boss3: 3, boss1_spott: 1, boss2_spott: 2, boss3_spott: 3 } as const satisfies Record<string, BossStufe>;

/**
 * Wiederholungen nach einem Fehler (z. B. Telegram nicht erreichbar): Abstände nach dem
 * 1., 2., … Fehlschlag. Danach gibt der Termin auf.
 */
export const WIEDERHOLUNG_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 3 * 60 * 60_000] as const;

/**
 * Merkt sich für einen Termin, welche Nachrichten schon raus sind (nach Reihenfolge des Sendens).
 * Bei einem neuen Versuch werden die übersprungen, so kommt nach einem Fehler mittendrin
 * nicht alles doppelt. Ginge die Antwort von Telegram verloren, käme diese eine Nachricht doppelt.
 */
function mitSchritten(db: Db, t: TerminZeile, senden: Sender, foto?: FotoSender): { senden: Sender; foto?: FotoSender } {
  const erledigt = new Map<number, number | null>(
    Object.entries(t.gesendet ? (JSON.parse(t.gesendet) as Record<string, number | null>) : {}).map(([k, v]) => [Number(k), v]),
  );
  const merke = db.prepare("UPDATE termin SET gesendet = ? WHERE id = ?");
  let nummer = 0;
  const schritt = async (senden: () => Promise<number | void>): Promise<number | void> => {
    const k = nummer++;
    if (erledigt.has(k)) return erledigt.get(k) ?? undefined;
    const id = await senden();
    erledigt.set(k, typeof id === "number" ? id : null);
    merke.run(JSON.stringify(Object.fromEntries(erledigt)), t.id);
    return id;
  };
  return {
    senden: (chat, text, optionen) => schritt(() => senden(chat, text, optionen)),
    foto: foto && ((chat, png, beschriftung) => schritt(() => foto(chat, png, beschriftung))),
  };
}

/** Fälligkeit des Berichts zu Woche `woche` (letzter Tag der Woche, Berichtszeit). */
export function berichtsZeitpunkt(s: SeasonZeile, woche: number, zeitzone: string): Date {
  return zeitpunktIn(plusTage(s.start, woche * 7 + 6), s.berichtszeit, zeitzone);
}

/** Ankündigung des Bosses einer Stufe an seinem ersten Tag, oder null ohne Boss. */
export function bossZeitpunkt(s: SeasonZeile, stufe: BossStufe, zeitzone: string): Date | null {
  if (stufe === PLAETZCHEN.stufe) {
    return plaetzchenZeitraum(s) && zeitpunktIn(PLAETZCHEN.von, PLAETZCHEN.ankuendigung, zeitzone);
  }
  const woche = bossWoche(stufe, s.wochen);
  return woche === null ? null : zeitpunktIn(plusTage(s.start, woche * 7), BOSS_ANKUENDIGUNG, zeitzone);
}

/** Spott des Bosses einer Stufe am Donnerstag seiner Woche (Weihnachtsboss: zwischen den Jahren), oder null ohne Boss. */
export function bossSpottZeitpunkt(s: SeasonZeile, stufe: BossStufe, zeitzone: string): Date | null {
  if (stufe === PLAETZCHEN.stufe) {
    const p = plaetzchenZeitraum(s);
    return p && PLAETZCHEN.spott.datum <= p.bis ? zeitpunktIn(PLAETZCHEN.spott.datum, PLAETZCHEN.spott.uhrzeit, zeitzone) : null;
  }
  const woche = bossWoche(stufe, s.wochen);
  return woche === null ? null : zeitpunktIn(plusTage(s.start, woche * 7 + BOSS_SPOTT.tag), BOSS_SPOTT.uhrzeit, zeitzone);
}

/** Morgenmeldungen des Weihnachtsbosses, ab dem Tag nach seinem Auftritt. */
export function plaetzchenMorgen(s: SeasonZeile, zeitzone: string): Date[] {
  const p = plaetzchenZeitraum(s);
  if (!p) return [];
  return Array.from({ length: tageZwischen(p.von, p.bis) }, (_, i) => zeitpunktIn(plusTage(p.von, i + 1), PLAETZCHEN.morgens, zeitzone));
}

export function plane(db: Db, jetzt: Date, zeitzone: string): void {
  const heute = lokalesDatum(jetzt, zeitzone);
  const neu = db.prepare("INSERT OR IGNORE INTO termin (art, season, nutzer, faellig_am) VALUES (?, ?, ?, ?)");
  const seasons = db.prepare("SELECT id FROM season").all() as { id: number }[];
  db.transaction(() => {
    for (const { id } of seasons) {
      const s = seasonNachId(db, id)!;
      const ende = seasonEnde(s);
      if (ende < plusTage(heute, -7)) continue;
      for (let w = 0; w < s.wochen; w++) {
        const art = w === s.wochen - 1 ? "finale" : "wochenbericht";
        neu.run(art, s.id, null, berichtsZeitpunkt(s, w, zeitzone).toISOString());
      }
      // Den Weihnachtsboss nicht mehr ankündigen, wenn seine Zeit schon um ist
      const weihnachten = plaetzchenZeitraum(s);
      for (const stufe of [...STUFEN, ...(weihnachten && heute <= weihnachten.bis ? [PLAETZCHEN.stufe] : [])]) {
        const zeitpunkt = bossZeitpunkt(s, stufe, zeitzone);
        if (zeitpunkt) neu.run(`boss${stufe}`, s.id, null, zeitpunkt.toISOString());
        const spott = bossSpottZeitpunkt(s, stufe, zeitzone);
        if (spott) neu.run(`boss${stufe}_spott`, s.id, null, spott.toISOString());
      }
      if (weihnachten && heute <= weihnachten.von) neu.run("boss3_teaser", s.id, null, zeitpunktIn(weihnachten.von, PLAETZCHEN.teaser, zeitzone).toISOString());
      if (weihnachten && heute <= weihnachten.bis) for (const z of plaetzchenMorgen(s, zeitzone)) neu.run("boss3_morgen", s.id, null, z.toISOString());
      for (const m of minispielTermine(s, zeitzone)) neu.run(m.art, s.id, null, m.zeitpunkt.toISOString());
      for (const z of countdownTermine(s, zeitzone)) neu.run("countdown", s.id, null, z.toISOString());
      if (heute < plusTage(s.start, -7) || heute > ende) continue;
      const teilnehmer = db
        .prepare(
          `SELECT n.id, n.zeitzone, n.erinnerung_uhrzeit FROM teilnahme t JOIN nutzer n ON n.id = t.nutzer
           WHERE t.season = ? AND n.erinnerungen = 1`,
        )
        .all(s.id) as { id: number; zeitzone: string; erinnerung_uhrzeit: string }[];
      for (const t of teilnehmer) {
        const tag = lokalesDatum(jetzt, t.zeitzone);
        neu.run("erinnerung", s.id, t.id, zeitpunktIn(tag, t.erinnerung_uhrzeit, t.zeitzone).toISOString());
      }
    }
  })();
}

export async function fuehreAus(
  db: Db,
  senden: Sender,
  jetzt: Date,
  zeitzone: string,
  foto?: FotoSender,
  extras: ZeitplanExtras = {},
): Promise<number> {
  const faellig = db
    .prepare(
      `SELECT id, art, season, nutzer, faellig_am, versuche, gesendet FROM termin
       WHERE erledigt_am IS NULL AND faellig_am <= ? AND (naechster_versuch IS NULL OR naechster_versuch <= ?)
       ORDER BY faellig_am, id`,
    )
    .all(jetzt.toISOString(), jetzt.toISOString()) as TerminZeile[];
  const erledige = db.prepare("UPDATE termin SET erledigt_am = ? WHERE id = ? AND erledigt_am IS NULL");
  const nochmal = db.prepare("UPDATE termin SET erledigt_am = NULL, versuche = ?, naechster_versuch = ? WHERE id = ?");
  let ausgefuehrt = 0;
  for (const t of faellig) {
    // Erst als erledigt markieren, damit ein zweiter Durchlauf ihn nicht gleichzeitig sendet;
    // schlägt er fehl, wird er wieder freigegeben und später erneut versucht
    if (erledige.run(jetzt.toISOString(), t.id).changes === 0) continue;
    const { senden: sende, foto: fotografiere } = mitSchritten(db, t, senden, foto);
    const wiederholung = t.versuche > 0;
    try {
      const gesendet =
        t.art === "erinnerung"
          ? await erinnere(db, sende, t, jetzt)
          : t.art === "boss1" || t.art === "boss2" || t.art === "boss3"
            ? await kuendigeAn(db, sende, t, STUFE_VON[t.art], zeitzone, fotografiere, extras, wiederholung)
            : t.art === "boss1_spott" || t.art === "boss2_spott" || t.art === "boss3_spott"
              ? await spotte(db, sende, t, STUFE_VON[t.art], zeitzone)
              : t.art === "boss3_teaser"
                ? await teasePlaetzchen(db, sende, t, jetzt, zeitzone)
              : t.art === "boss3_morgen"
                ? await meldePlaetzchenMorgen(db, sende, t, jetzt, zeitzone)
                : t.art === "minispiel"
                  ? await kuendigeMinispielAn(db, sende, t, jetzt, zeitzone, extras)
                : t.art === "minispiel_lage"
                  ? await meldeMinispielLage(db, sende, t, jetzt, zeitzone)
                  : t.art === "countdown"
                    ? await zaehleRunter(db, sende, t, jetzt, zeitzone)
                    : t.art === "faktoren_neu"
                      ? await kuendigeFaktorenAn(db, sende, t)
                      : await berichte(db, sende, t, zeitzone, fotografiere, extras);
      if (gesendet) ausgefuehrt++;
    } catch (err) {
      const abstand = WIEDERHOLUNG_MS[t.versuche];
      if (abstand === undefined) {
        log.error(`Termin ${t.id} (${t.art}) nach ${t.versuche + 1} Versuchen aufgegeben`, err);
      } else {
        nochmal.run(t.versuche + 1, new Date(jetzt.getTime() + abstand).toISOString(), t.id);
        log.error(`Termin ${t.id} (${t.art}) fehlgeschlagen, neuer Versuch in ${Math.round(abstand / 60_000)} min`, err);
      }
    }
  }
  return ausgefuehrt;
}

/** Wer die Woche überwiegend mit Kuschelsport (kleinster Faktor) gefüllt hat, oder undefined. */
function kuschelsportlerDerWoche(db: Db, s: SeasonZeile, woche: number): { name: string; minuten: number } | undefined {
  const k = kuschelsportler(
    ladeTeilnehmer(db, s).map((tn) => ({
      id: tn.id,
      name: tn.name,
      bilanz: lauwarmBilanz(tn.trainings.filter((t) => wocheVon(s, t.datum) === woche)),
    })),
  );
  return k && { name: k.name, minuten: k.bilanz.minuten };
}

async function berichte(db: Db, senden: Sender, t: TerminZeile, zeitzone: string, foto?: FotoSender, zusatz: ZeitplanExtras = {}): Promise<boolean> {
  const s = t.season === null ? undefined : seasonNachId(db, t.season);
  const gruppe = s ? gruppeNachId(db, s.gruppe) : undefined;
  if (!s || !gruppe) return false;
  // Woche aus dem Termin ableiten; passt er nicht mehr zur Season (Start oder Dauer geändert), verfällt er
  const woche = Math.floor(tageZwischen(s.start, lokalesDatum(new Date(t.faellig_am), zeitzone)) / 7);
  const art = woche === s.wochen - 1 ? "finale" : "wochenbericht";
  if (woche < 0 || woche >= s.wochen || art !== t.art || berichtsZeitpunkt(s, woche, zeitzone).toISOString() !== t.faellig_am) {
    return false;
  }
  const stichtag = plusTage(s.start, woche * 7 + 6);
  const staende = berechneStand(db, s, stichtag);
  const teams = berechneTeams(db, s, staende);
  const vorwoche = new Map(
    (
      db.prepare("SELECT nutzer, platz, spruch FROM wochenstand WHERE season = ? AND woche = ?").all(s.id, woche - 1) as {
        nutzer: number;
        platz: number;
        spruch: string | null;
      }[]
    ).map((z): [string, Vorwoche] => [String(z.nutzer), { platz: z.platz, vorlage: z.spruch }]),
  );

  const kaempfe = bosseDerSeason(db, s)
    .filter((b) => b.woche <= woche)
    .map((b) => ({ name: bossAnzeigename(b.name, b.stufe), kampf: bossKampf(b, staende) }));
  // Zusätzliche Erfolge je Teilnehmer: alle besiegten Bosse bis hierher, dazu unten die Rote Laterne
  const zusatzErfolge = new Map<string, ErfolgArt[]>();
  for (const b of bosseDerSeason(db, s).filter((b) => b.woche <= woche)) {
    const kampf = bossKampf(b, staende);
    if (!kampf.besiegt) continue;
    for (const id of kampf.beteiligte) zusatzErfolge.set(id, [...(zusatzErfolge.get(id) ?? []), ...bossSiegErfolge(b)]);
  }

  // Rote Laterne dieser Woche; der Zähler kommt aus den früheren Berichten
  const bisher = laternen(db, s, woche);
  const wochenLast = (st: (typeof staende)[number]) => st.wochen[woche]?.last ?? 0;
  const laterne: LaterneTraeger[] = roteLaterne(
    s.start,
    woche,
    staende.map((st) => ({ id: st.id, beitritt: st.beitritt, last: wochenLast(st) })),
  ).map((id) => {
    const st = staende.find((x) => x.id === id)!;
    return { id, name: st.name, last: wochenLast(st), anzahl: (bisher.anzahl.get(id) ?? 0) + 1 };
  });
  for (const l of laterne) zusatzErfolge.set(l.id, [...(zusatzErfolge.get(l.id) ?? []), ...laternenErfolge(l.anzahl)]);
  // Erfolge werden hier nur noch nachgetragen (z. B. nach geänderten Trainings);
  // gemeldet werden sie beim Trainingspost, im Bericht nur noch im Finale
  const erfolge = neueErfolge(db, s, staende, zusatzErfolge, stichtag, art === "finale");

  let text: string;
  const vorlagen = new Map<string, string>();
  if (art === "finale") {
    const anzahl = new Map(bisher.anzahl);
    for (const t of laterne) anzahl.set(t.id, t.anzahl);
    const meiste = Math.max(0, ...anzahl.values());
    const koenig = { namen: staende.filter((st) => anzahl.get(st.id) === meiste).map((st) => st.name), anzahl: meiste };
    const ergebnis = finale(s, staende, extras(db, s), teams, Math.random, erfolge, { woche: laterne, koenig });
    text = ergebnis.text;
    const preis = db.prepare("INSERT OR IGNORE INTO auszeichnung (season, nutzer, art) VALUES (?, ?, ?)");
    for (const p of ergebnis.preise) for (const id of p.gewinner) preis.run(s.id, Number(id), p.art);
  } else {
    const bericht = wochenbericht({ name: s.name, wochen: s.wochen, wochenzielLast: s.wochenziel_last }, woche, staende, vorwoche, teams, Math.random, {
      bosse: kaempfe.filter((k) => k.kampf.woche === woche),
      laterne,
      lauwarm: kuschelsportlerDerWoche(db, s, woche),
    });
    text = bericht.text;
    // Weihnachtsboss, der über den Sonntag hinaus lebt: nur ein Zwischenstand
    for (const b of bosseDerSeason(db, s).filter((b) => b.zeitraum && b.zeitraum.von <= stichtag && b.woche > woche)) {
      const kampf = bossKampf(b, staende);
      text += `\n\n${bossZeichen(b.stufe)} ${bossAnzeigename(b.name, b.stufe)}: ${
        kampf.besiegt ? "liegt schon in Krümeln." : `${lebensbalken(kampf)} noch ${restText(kampf)} Lebenspunkten, Zeit habt ihr bis ${datumLang(b.zeitraum!.bis)}.`
      }`;
    }
    if (woche === s.wochen - 2) text += `\n\n${PFLICHTMESSUNG}`;
    for (const z of bericht.sprueche) vorlagen.set(z.id, z.vorlage);
  }

  const speichere = db.prepare(
    `INSERT OR REPLACE INTO wochenstand (season, nutzer, woche, last, fleisspunkte, fortschrittspunkte, gesamt, platz, spruch)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const st of staende) {
    speichere.run(
      s.id,
      Number(st.id),
      woche,
      st.wochen[woche]?.last ?? 0,
      st.fleiss,
      st.fortschritt?.punkte ?? null,
      st.gesamt,
      st.platz,
      vorlagen.get(st.id) ?? null,
    );
  }
  await senden(gruppe.telegram_chat_id, text, { appKnopf: true });
  if (foto) {
    // Ein fehlendes Diagramm soll den Bericht nicht als fehlgeschlagen markieren
    try {
      const verlauf = punkteverlauf(db, s, stichtag, true);
      if (verlauf) await foto(gruppe.telegram_chat_id, diagrammPng(gruppenDiagramm(s, verlauf)));
    } catch (err) {
      log.error(`Diagramm zum Bericht ${t.id} fehlgeschlagen`, err);
    }
  }
  // Boss-Woche vorbei: Ankündigung abpinnen
  for (const b of bosseDerSeason(db, s).filter((b) => b.woche === woche)) {
    const pin = bossPin(db, s.id, b.stufe);
    if (pin === null) continue;
    setzeBossPin(db, s.id, b.stufe, null);
    try {
      await zusatz.loesen?.(gruppe.telegram_chat_id, pin);
    } catch (err) {
      log.warn(`Boss-Ankündigung ${pin} nicht abgepinnt`, err);
    }
  }
  // Minispiel der Woche auflösen; ein Fehler dabei soll den Teaser nicht verhindern
  try {
    await loeseMinispielAuf(db, senden, s, woche, gruppe.telegram_chat_id, zusatz);
  } catch (err) {
    log.error(`Auflösung des Minispiels zu Bericht ${t.id} fehlgeschlagen`, err);
  }
  // Teaser am Abend vor der Boss- oder Minispiel-Woche
  const naechster = STUFEN.find((stufe) => bossWoche(stufe, s.wochen) === woche + 1);
  if (naechster && art === "wochenbericht") {
    await senden(gruppe.telegram_chat_id, bossTeaser(naechster, bosseDerSeason(db, s).some((b) => b.stufe === 1)));
  } else if (art === "wochenbericht") {
    const teaser = minispielTeaserFuer(db, s, woche + 1);
    if (teaser) await senden(gruppe.telegram_chat_id, teaser);
  }
  return true;
}

/**
 * Boss-Auftritt in der Gruppe in Etappen: Beben, Vorzeichen, dann der Steckbrief als Bild mit der
 * Ansage des Bosses darunter, angepinnt bis zum Wochenbericht. Legt Name und Lebenspunkte fest.
 */
async function kuendigeAn(
  db: Db,
  senden: Sender,
  t: TerminZeile,
  stufe: BossStufe,
  zeitzone: string,
  foto: FotoSender | undefined,
  extras: ZeitplanExtras,
  wiederholung = false,
): Promise<boolean> {
  const s = t.season === null ? undefined : seasonNachId(db, t.season);
  const gruppe = s ? gruppeNachId(db, s.gruppe) : undefined;
  // Termin verfällt, wenn Start oder Dauer der Season inzwischen geändert wurden
  if (!s || !gruppe || bossZeitpunkt(s, stufe, zeitzone)?.toISOString() !== t.faellig_am) return false;
  const teilnehmer = (db.prepare("SELECT COUNT(*) AS n FROM teilnahme WHERE season = ?").get(s.id) as { n: number }).n;
  if (teilnehmer === 0) return false;
  const bosse = bosseDerSeason(db, s);
  const frueher = stufe !== 2 ? undefined : bosse.find((b) => b.stufe === 1);
  // Beim erneuten Versuch nach einem Fehler steht der Boss schon fest: denselben weiter ankündigen
  const schon = bosse.find((b) => b.stufe === stufe);
  if (schon && !wiederholung) return false;
  const name = schon?.name ?? frueher?.name ?? (stufe === PLAETZCHEN.stufe ? PLAETZCHEN.name : undefined) ?? BOSS_NAMEN[Math.floor(Math.random() * BOSS_NAMEN.length)]!;
  const lebenspunkte = schon?.lebenspunkte ?? bossLebenspunkte(stufe, teilnehmer, s.wochenziel_last);
  // Zufällige Schwäche aus den harten Sportarten der Gruppe (mindestens Krafttraining, kein Spazieren oder Yoga),
  // beim zweiten Auftritt möglichst eine andere
  // Resistenz (halber Schaden) entsprechend aus den lockeren Sportarten unter Krafttraining (Spazieren, Yoga …)
  const alle = db.prepare("SELECT id, name, faktor FROM sportart WHERE gruppe = ? ORDER BY id").all(s.gruppe) as {
    id: number;
    name: string;
    faktor: number;
  }[];
  const ziehe = (pool: typeof alle, vorher: number | null | undefined) => {
    const auswahl = pool.length > 1 ? pool.filter((sp) => sp.id !== vorher) : pool;
    return auswahl.length ? auswahl[Math.floor(Math.random() * auswahl.length)]! : null;
  };
  const schwaeche = schon
    ? schon.schwaeche == null ? null : { id: schon.schwaeche, name: schon.schwaecheName ?? "" }
    : ziehe(alle.filter((sp) => sp.faktor >= SCHWAECHE_MIN_FAKTOR), frueher?.schwaeche);
  const resistenz = schon
    ? schon.resistenz == null ? null : { id: schon.resistenz, name: schon.resistenzName ?? "" }
    : ziehe(alle.filter((sp) => sp.faktor < SCHWAECHE_MIN_FAKTOR), frueher?.resistenz);
  if (!schon && !kuendigeBossAn(db, s.id, stufe, name, lebenspunkte, schwaeche?.id ?? null, resistenz?.id ?? null)) return false;

  // Der Boss nimmt sich den Letzten der Rangliste vor
  const tag = lokalesDatum(new Date(t.faellig_am), zeitzone);
  const opfer = berechneStand(db, s, plusTage(tag, -1)).at(-1)?.name ?? "du da";
  const chat = gruppe.telegram_chat_id;
  const pause = extras.pause ?? (async () => {});
  await senden(chat, bossBeben(stufe, frueher !== undefined));
  await pause();
  await senden(chat, bossTexte(name).vorzeichen);
  await pause();
  const bis = stufe === PLAETZCHEN.stufe ? datumLang(plaetzchenZeitraum(s)!.bis) : "Sonntag";
  const text = bossAnkuendigung(stufe, name, lebenspunkte, frueher !== undefined, opfer, schwaeche?.name ?? null, resistenz?.name ?? null, bis);
  let nachricht: number | void = undefined;
  if (foto) {
    try {
      nachricht = await foto(chat, alsPng(steckbriefSvg(name, stufe, lebenspunkte, opfer, schwaeche?.name ?? null, resistenz?.name ?? null)), text);
    } catch (err) {
      log.error("Steckbrief des Bosses nicht gesendet", err);
      nachricht = await senden(chat, text);
    }
  } else nachricht = await senden(chat, text);
  if (nachricht && extras.anpinnen) {
    try {
      await extras.anpinnen(chat, nachricht);
      setzeBossPin(db, s.id, stufe, nachricht);
    } catch (err) {
      log.warn("Boss-Ankündigung nicht angepinnt (Bot braucht Adminrechte zum Anpinnen)", err);
    }
  }
  return true;
}

export function bossAnkuendigung(
  stufe: BossStufe,
  name: string,
  lebenspunkte: number,
  kamSchonMal: boolean,
  opfer: string,
  schwaeche: string | null = null,
  resistenz: string | null = null,
  bis = "Sonntag",
): string {
  const anzeige = bossAnzeigename(name, stufe);
  const weihnachten = stufe === PLAETZCHEN.stufe;
  const kopf = weihnachten
    ? `🎄🍪 WEIHNACHTSBOSS: ${name.toUpperCase()} IST DA!`
    : stufe === 1
      ? `🐉 BOSS-WOCHE: ${name.toUpperCase()} IST DA!`
      : kamSchonMal
        ? `🐉💉 ${name.toUpperCase()} IST ZURÜCK, UND ER HAT GEPUMPT!`
        : "🐉💉 BOSS-WOCHE, AUFGEPUMPT!";
  return [
    kopf,
    "",
    `🗣 „${fuelle(bossTexte(name).drohung, { opfer })}“`,
    "",
    `${anzeige} hat ${lebenspunkte.toLocaleString("de-DE")} Lebenspunkte. Jeder Lastpunkt, den ihr ${weihnachten ? "von Heiligabend " : ""}bis ${bis} trainiert, ist ein Schlag in die Fresse.`,
    ...(weihnachten ? ["Weil ihr zwischen den Tagen eh nur fresst, kriegt ihr extra viel Zeit. Aber Vorsicht: An jedem Tag, an dem keiner von euch trainiert, futtert er sich wieder was an. An den Feiertagen trefft ihr dafür härter."] : []),
    `Fällt er, kassiert jeder, der mitgeprügelt hat, +${BOSS_STUFEN[stufe].bonus} Punkte. Wer nichts tut, wird namentlich erwähnt.`,
    ...(schwaeche ? [`💥 Seine Schwäche: ${schwaeche}! Jede Einheit ${schwaeche} macht ${weihnachten ? "bis dahin" : "diese Woche"} ${SCHWAECHE_FAKTOR}× Schaden.`] : []),
    ...(resistenz ? [`🛡 Dagegen ist er abgehärtet: ${resistenz} kitzelt ihn nur, das macht bloß ${String(RESISTENZ_FAKTOR).replace(".", ",")}× Schaden.`] : []),
  ].join("\n");
}

/** Vorwarnung am Morgen; verfällt, sobald der Boss selbst dran ist. */
async function teasePlaetzchen(db: Db, senden: Sender, t: TerminZeile, jetzt: Date, zeitzone: string): Promise<boolean> {
  const s = t.season === null ? undefined : seasonNachId(db, t.season);
  const gruppe = s ? gruppeNachId(db, s.gruppe) : undefined;
  const auftritt = s && bossZeitpunkt(s, PLAETZCHEN.stufe, zeitzone);
  if (!s || !gruppe || !auftritt || jetzt >= auftritt) return false;
  await senden(gruppe.telegram_chat_id, PLAETZCHEN_TEASER);
  return true;
}

/** Festtagsbonus von heute und was sich der Weihnachtsboss gestern zurückgenascht hat; nur am Tag selbst, sonst Stille. */
async function meldePlaetzchenMorgen(db: Db, senden: Sender, t: TerminZeile, jetzt: Date, zeitzone: string): Promise<boolean> {
  const s = t.season === null ? undefined : seasonNachId(db, t.season);
  const gruppe = s ? gruppeNachId(db, s.gruppe) : undefined;
  const tag = lokalesDatum(new Date(t.faellig_am), zeitzone);
  if (!s || !gruppe || lokalesDatum(jetzt, zeitzone) !== tag) return false;
  const boss = bosseDerSeason(db, s).find((b) => b.stufe === PLAETZCHEN.stufe);
  if (!boss?.zeitraum || tag > boss.zeitraum.bis) return false;
  const kampf = bossKampf(boss, berechneStand(db, s, tag));
  if (kampf.besiegt) return false;
  const gestern = kampf.genascht.find((g) => g.datum === plusTage(tag, -1));
  const zeilen = [
    ...(gestern ? [fuelle(PLAETZCHEN_GENASCHT, { menge: gestern.menge.toLocaleString("de-DE") })] : []),
    ...(FESTTAG_ANSAGEN[tag] ? [FESTTAG_ANSAGEN[tag]] : []),
  ];
  if (zeilen.length === 0) return false;
  await senden(gruppe.telegram_chat_id, [...zeilen, `${bossZeichen(boss.stufe)} ${lebensbalken(kampf)} noch ${restText(kampf)} Lebenspunkten`].join("\n\n"));
  return true;
}

/** „1.200 von 2.400“ */
function restText(k: { lebenspunkte: number; schaden: number }): string {
  return `${(k.lebenspunkte - k.schaden).toLocaleString("de-DE")} von ${k.lebenspunkte.toLocaleString("de-DE")}`;
}

/** „Sonntag, 3. Januar“ */
function datumLang(datum: string): string {
  return new Date(`${datum}T00:00:00Z`).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/** Donnerstag der Boss-Woche (Weihnachtsboss: zwischen den Jahren): Spott, wenn noch nicht die Hälfte geschafft ist, sonst wird er nervös. */
async function spotte(db: Db, senden: Sender, t: TerminZeile, stufe: BossStufe, zeitzone: string): Promise<boolean> {
  const s = t.season === null ? undefined : seasonNachId(db, t.season);
  const gruppe = s ? gruppeNachId(db, s.gruppe) : undefined;
  if (!s || !gruppe || bossSpottZeitpunkt(s, stufe, zeitzone)?.toISOString() !== t.faellig_am) return false;
  const boss = bosseDerSeason(db, s).find((b) => b.stufe === stufe);
  if (!boss) return false;
  const staende = berechneStand(db, s, lokalesDatum(new Date(t.faellig_am), zeitzone));
  const kampf = bossKampf(boss, staende);
  if (kampf.besiegt) return false;
  const anzeige = bossAnzeigename(boss.name, stufe);
  if (kampf.schaden * 2 >= kampf.lebenspunkte) {
    await senden(gruppe.telegram_chat_id, fuelle(stufe === PLAETZCHEN.stufe ? PLAETZCHEN_NERVOES : BOSS_NERVOES, { boss: anzeige }));
    return true;
  }
  const name = new Map(staende.map((st) => [st.id, st.name]));
  const namen = kampf.drueckeberger.map((id) => name.get(id)!);
  const spott = fuelle(bossTexte(boss.name).spott, { namen: namen.length ? namen.join(", ") : "ihr alle" });
  await senden(gruppe.telegram_chat_id, `🗣 ${anzeige}: „${spott}“\n${bossZeichen(stufe)} ${lebensbalken(kampf)} noch ${restText(kampf)} Lebenspunkten`);
  return true;
}

/** Einmalige Ankündigung der Faktoren nach MET − 3 in Seasons, die bei der Umstellung liefen. */
async function kuendigeFaktorenAn(db: Db, senden: Sender, t: TerminZeile): Promise<boolean> {
  const s = t.season === null ? undefined : seasonNachId(db, t.season);
  const gruppe = s ? gruppeNachId(db, s.gruppe) : undefined;
  if (!s || !gruppe) return false;
  await senden(gruppe.telegram_chat_id, faktorenAnkuendigung(sportartenDerGruppe(db, gruppe.id), s.wochenziel_last), { appKnopf: true });
  return true;
}

/** Prüft Erfolge aller Teilnehmer und gibt die neuen als Zeilen für den Bericht zurück. */
function neueErfolge(
  db: Db,
  s: SeasonZeile,
  staende: readonly { id: string; name: string; wochen: Parameters<typeof wochenErfolge>[0]; platz: number }[],
  /** Zusätzliche Erfolge je Teilnehmer aus Bosskämpfen und Roter Laterne */
  zusaetzlich: ReadonlyMap<string, readonly ErfolgArt[]>,
  tag: string,
  istFinale: boolean,
): { name: string; arten: ErfolgArt[] }[] {
  return staende
    .map((st) => {
      const arten: ErfolgArt[] = [
        ...trainingsErfolge(alleTrainings(db, Number(st.id))),
        ...wochenErfolge(st.wochen, s.wochenziel_last),
        ...(zusaetzlich.get(st.id) ?? []),
        ...(istFinale ? finaleErfolge(st.platz) : []),
      ];
      return { name: st.name, arten: vergebeErfolge(db, Number(st.id), arten, tag) };
    })
    .filter((e) => e.arten.length > 0);
}

function extras(db: Db, s: SeasonZeile): Map<string, Extras> {
  const ende = seasonEnde(s);
  const zeilen = db
    .prepare(
      `SELECT t.nutzer, t.beitritt,
         (SELECT COALESCE(SUM(minuten), 0) FROM training WHERE nutzer = t.nutzer AND geloescht_am IS NULL
            AND datum BETWEEN ? AND ? AND datum >= t.beitritt) AS minuten,
         (SELECT COUNT(DISTINCT sportart) FROM training WHERE nutzer = t.nutzer AND geloescht_am IS NULL
            AND datum BETWEEN ? AND ? AND datum >= t.beitritt) AS sportarten
       FROM teilnahme t WHERE t.season = ?`,
    )
    .all(s.start, ende, s.start, ende, s.id) as { nutzer: number; beitritt: string; minuten: number; sportarten: number }[];
  const messungen = db.prepare(
    "SELECT COUNT(DISTINCT datum) AS n FROM messung WHERE nutzer = ? AND geloescht_am IS NULL AND datum BETWEEN ? AND ?",
  );
  const tage = db.prepare(
    "SELECT DISTINCT datum FROM training WHERE nutzer = ? AND geloescht_am IS NULL AND datum BETWEEN ? AND ?",
  );
  return new Map(
    zeilen.map((z) => {
      const fenster = kalibrierFenster(s, z.beitritt);
      return [
        String(z.nutzer),
        {
          minuten: z.minuten,
          sportarten: z.sportarten,
          messungen: (messungen.get(z.nutzer, fenster.von, ende) as { n: number }).n,
          tagesserie: laengsteTagesserie((tage.all(z.nutzer, z.beitritt > s.start ? z.beitritt : s.start, ende) as { datum: string }[]).map((t) => t.datum)),
        },
      ];
    }),
  );
}

/**
 * Countdown der Kalibrierwoche und Startschuss in der Gruppe. Der erste Beitrag, der wirklich
 * ankommt, erklärt Waage und Punkte komplett, auch wenn die Season erst mitten in der Woche entsteht.
 */
async function zaehleRunter(db: Db, senden: Sender, t: TerminZeile, jetzt: Date, zeitzone: string): Promise<boolean> {
  if (jetzt.getTime() - Date.parse(t.faellig_am) > COUNTDOWN_VERFALL_MS) return false;
  const s = t.season === null ? undefined : seasonNachId(db, t.season);
  const gruppe = s ? gruppeNachId(db, s.gruppe) : undefined;
  if (!s || !gruppe) return false;
  const datum = lokalesDatum(new Date(t.faellig_am), zeitzone);
  const tag = tageZwischen(s.start, datum);
  // Termin verfällt, wenn der Start der Season inzwischen verschoben wurde
  if (tag < -7 || tag > 0 || countdownZeitpunkt(s, tag, zeitzone).toISOString() !== t.faellig_am) return false;
  const staende = berechneStand(db, s, datum);
  if (staende.length === 0) return false;
  const vorher = db
    .prepare(
      `SELECT faellig_am, erledigt_am FROM termin WHERE art = 'countdown' AND season = ? AND faellig_am < ? AND erledigt_am IS NOT NULL`,
    )
    .all(s.id, t.faellig_am) as { faellig_am: string; erledigt_am: string }[];
  // Gesendet wurde nur, was rechtzeitig erledigt und noch passend zum Start war
  const erstmals = !vorher.some((v) => {
    const vTag = tageZwischen(s.start, lokalesDatum(new Date(v.faellig_am), zeitzone));
    return (
      vTag >= -7 &&
      countdownZeitpunkt(s, vTag, zeitzone).toISOString() === v.faellig_am &&
      Date.parse(v.erledigt_am) - Date.parse(v.faellig_am) <= COUNTDOWN_VERFALL_MS
    );
  });
  await senden(gruppe.telegram_chat_id, countdownText(s, staende, tag, erstmals), { appKnopf: true });
  return true;
}

async function erinnere(db: Db, senden: Sender, t: TerminZeile, jetzt: Date): Promise<boolean> {
  if (jetzt.getTime() - Date.parse(t.faellig_am) > ERINNERUNG_VERFALL_MS) return false;
  const s = t.season === null ? undefined : seasonNachId(db, t.season);
  const nutzer = db
    .prepare(
      `SELECT n.telegram_id, n.name, n.zeitzone, n.erinnerungen, tn.beitritt, tn.ohne_waage FROM nutzer n
       JOIN teilnahme tn ON tn.nutzer = n.id AND tn.season = ? WHERE n.id = ?`,
    )
    .get(t.season, t.nutzer) as
    | { telegram_id: number; name: string; zeitzone: string; erinnerungen: number; beitritt: string; ohne_waage: number }
    | undefined;
  if (!s || !nutzer || !nutzer.erinnerungen) return false;
  const text = erinnerungsText(db, s, t.nutzer!, { ...nutzer, ohneWaage: nutzer.ohne_waage === 1 }, lokalesDatum(jetzt, nutzer.zeitzone));
  if (!text) return false;
  await senden(nutzer.telegram_id, text);
  return true;
}

/** Text der täglichen Erinnerung, oder null, wenn es nichts zu meckern gibt. */
export function erinnerungsText(
  db: Db,
  s: SeasonZeile,
  nutzerId: number,
  nutzer: { name: string; beitritt: string; ohneWaage?: boolean },
  heute: string,
): string | null {
  const fenster = kalibrierFenster(s, nutzer.beitritt);
  const zaehle = (von: string, bis: string) =>
    (
      db
        .prepare("SELECT COUNT(DISTINCT datum) AS n FROM messung WHERE nutzer = ? AND geloescht_am IS NULL AND datum BETWEEN ? AND ?")
        .get(nutzerId, von, bis) as { n: number }
    ).n;
  const letztes = (tabelle: "training" | "messung") =>
    (
      db.prepare(`SELECT MAX(datum) AS d FROM ${tabelle} WHERE nutzer = ? AND geloescht_am IS NULL AND datum <= ?`).get(nutzerId, heute) as {
        d: string | null;
      }
    ).d;

  if (heute >= fenster.von && heute <= fenster.bis) {
    if (nutzer.ohneWaage) return null;
    const fehlen = FORTSCHRITT.minMessungenKalibrierung - zaehle(fenster.von, fenster.bis);
    if (fehlen <= 0) return null;
    return `${nutzer.name}, Kalibrierwoche! Dir fehlen noch ${fehlen} Messtag${fehlen === 1 ? "" : "e"} bis ${fenster.bis.split("-").reverse().join(".")}. Ohne Startwert keine Fortschrittspunkte. /waage`;
  }
  if (heute < s.start || heute > seasonEnde(s)) return null;

  const meckern: string[] = [];
  const training = letztes("training");
  const seitTraining = training ? tageZwischen(training, heute) : Infinity;
  if (seitTraining >= ERINNERUNG.tageOhneTraining && tageZwischen(nutzer.beitritt > s.start ? nutzer.beitritt : s.start, heute) >= ERINNERUNG.tageOhneTraining) {
    meckern.push(
      training
        ? `Seit ${seitTraining} Tagen kein Training. Die Couch hat schon deine Körperform angenommen. /sport`
        : "Noch kein einziges Training in dieser Season. Wird Zeit. /sport",
    );
  }
  // Laufende Tagesserie retten: gestern trainiert, heute noch nicht
  const serie = aktuelleTagesserie(alleTrainings(db, nutzerId).map((t) => t.datum), heute);
  if (serie.heuteOffen && serie.laenge >= TAGESSERIE_AB) {
    meckern.push(`Deine ${serie.laenge}-Tage-Serie ⚡ reißt heute um Mitternacht. Willst du das wirklich verkacken? /sport`);
  }
  const messung = letztes("messung");
  const seitMessung = messung ? tageZwischen(messung, heute) : Infinity;
  // Letzte Woche: ohne Abschlussmessung keine Fortschrittspunkte im Finale
  const letzteWoche = plusTage(seasonEnde(s), -6);
  if (!nutzer.ohneWaage && heute >= plusTage(seasonEnde(s), -ERINNERUNG.abschlussTageVorher) && !(messung && messung >= letzteWoche)) {
    meckern.push(`Pflicht fürs Finale: Bis zum Finale einmal auf die Waage, sonst gibt's 0 Fortschrittspunkte. /waage`);
  } else if (!nutzer.ohneWaage && heute > fenster.bis && seitMessung >= ERINNERUNG.tageOhneMessung) {
    meckern.push(`Seit ${messung ? `${seitMessung} Tagen` : "Ewigkeiten"} nicht auf der Waage. Angst vor der Wahrheit? /waage`);
  }
  if (meckern.length === 0) return null;
  return `${nutzer.name}, kurze Ansage:\n${meckern.map((m) => `• ${m}`).join("\n")}\n\nKeine Lust auf Erinnerungen? /erinnerungen aus`;
}

/** Beendet Abstimmungen über neue Sportarten, die länger als 24 Stunden offen sind. */
export async function beendeAbgelaufeneAbstimmungen(db: Db, senden: Sender, jetzt: Date, zeitzone = "Europe/Berlin"): Promise<void> {
  const grenze = new Date(jetzt.getTime() - ABSTIMMUNG_STUNDEN * 60 * 60 * 1000).toISOString();
  for (const a of abgelaufeneAbstimmungen(db, grenze)) {
    const e = beendeAbstimmung(db, a.id, jetzt.toISOString());
    if (!e) continue;
    try {
      await senden(e.gruppeChat, `${ergebnisText(e)} (Abstimmung nach ${ABSTIMMUNG_STUNDEN} Stunden beendet)`);
      if (e.training) {
        const text = trainingsPostText(e.training.nutzerName, e.training.minuten, e.sportart.name);
        const meldungen = meldungenNachTraining(db, e.training.id, lokalesDatum(jetzt, zeitzone));
        const id = await senden(e.gruppeChat, mitMeldungen(text, meldungen));
        if (id) setzeGruppenNachricht(db, e.training.id, id);
      }
    } catch (err) {
      log.error(`Ergebnis der Abstimmung ${a.id} nicht gesendet`, err);
    }
  }
}

/** Ein Durchlauf: Termine planen, Fälliges ausführen, abgelaufene Abstimmungen beenden. */
export async function zeitplanLauf(db: Db, senden: Sender, foto: FotoSender, jetzt: Date, zeitzone: string, extras: ZeitplanExtras = {}): Promise<void> {
  plane(db, jetzt, zeitzone);
  await fuehreAus(db, senden, jetzt, zeitzone, foto, extras);
  await beendeAbgelaufeneAbstimmungen(db, senden, jetzt, zeitzone);
  if (extras.hype) await fuehreHypeAus(db, extras.hype, jetzt, zeitzone);
}

/** Startet die Zeitplanung; gibt eine Funktion zum Anhalten zurück. */
export function starteZeitplan(
  db: Db,
  senden: Sender,
  foto: FotoSender,
  zeitzone: string,
  intervallMs = 60_000,
  uhr: () => Date = () => new Date(),
  extras: ZeitplanExtras = {},
): () => void {
  let laeuft = false;
  const tick = async () => {
    if (laeuft) return;
    laeuft = true;
    try {
      await zeitplanLauf(db, senden, foto, uhr(), zeitzone, extras);
    } catch (err) {
      log.error("Zeitplan-Durchlauf fehlgeschlagen", err);
    } finally {
      laeuft = false;
    }
  };
  void tick();
  const timer = setInterval(() => void tick(), intervallMs);
  return () => clearInterval(timer);
}
