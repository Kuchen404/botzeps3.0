import type Database from "better-sqlite3";
import { faktorenNachMet } from "./migration-faktoren.js";
import { STANDARD_SPORTARTEN } from "../domain/sportarten.js";

export interface Migration {
  version: number;
  name: string;
  sql?: string;
  /** Umrechnungen, die SQL allein nicht kann; läuft in derselben Transaktion nach `sql`. */
  aus?: (db: Database.Database) => void;
  /** Für Tabellen, auf die andere verweisen: Fremdschlüssel aus, danach `foreign_key_check`. */
  ohneFremdschluessel?: boolean;
}

/**
 * Datenbank-Migrationen, in dieser Reihenfolge genau einmal ausgeführt.
 * Bestehende Einträge nie ändern, nur neue anhängen.
 */
export const MIGRATIONEN: readonly Migration[] = [
  {
    version: 1,
    name: "grundschema",
    sql: `
      CREATE TABLE nutzer (
        id            INTEGER PRIMARY KEY,
        telegram_id   INTEGER NOT NULL UNIQUE,
        name          TEXT    NOT NULL,
        zeitzone      TEXT    NOT NULL DEFAULT 'Europe/Berlin',
        erinnerungen  INTEGER NOT NULL DEFAULT 1,
        erinnerung_uhrzeit TEXT NOT NULL DEFAULT '19:00',
        erstellt_am   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE TABLE gruppe (
        id               INTEGER PRIMARY KEY,
        telegram_chat_id INTEGER NOT NULL UNIQUE,
        name             TEXT    NOT NULL,
        erstellt_am      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE TABLE gruppe_mitglied (
        gruppe  INTEGER NOT NULL REFERENCES gruppe(id) ON DELETE CASCADE,
        nutzer  INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        seit    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        PRIMARY KEY (gruppe, nutzer)
      );

      CREATE TABLE season (
        id                  INTEGER PRIMARY KEY,
        gruppe              INTEGER NOT NULL REFERENCES gruppe(id) ON DELETE CASCADE,
        name                TEXT    NOT NULL,
        start               TEXT    NOT NULL,             -- YYYY-MM-DD, erster Tag
        wochen              INTEGER NOT NULL DEFAULT 10 CHECK (wochen > 0),
        berichtstag         INTEGER NOT NULL DEFAULT 0 CHECK (berichtstag BETWEEN 0 AND 6), -- 0 = Sonntag
        berichtszeit        TEXT    NOT NULL DEFAULT '20:00',
        gewicht_fleiss      INTEGER NOT NULL DEFAULT 50,
        gewicht_fortschritt INTEGER NOT NULL DEFAULT 50,
        wochenziel_last     INTEGER NOT NULL DEFAULT 300,
        teams_aktiv         INTEGER NOT NULL DEFAULT 0,
        foto_pflicht        INTEGER NOT NULL DEFAULT 0,
        erstellt_von        INTEGER REFERENCES nutzer(id),
        erstellt_am         TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        CHECK (gewicht_fleiss + gewicht_fortschritt = 100)
      );

      CREATE TABLE team (
        id      INTEGER PRIMARY KEY,
        season  INTEGER NOT NULL REFERENCES season(id) ON DELETE CASCADE,
        name    TEXT    NOT NULL
      );

      CREATE TABLE teilnahme (
        season    INTEGER NOT NULL REFERENCES season(id) ON DELETE CASCADE,
        nutzer    INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        team      INTEGER REFERENCES team(id) ON DELETE SET NULL,
        beitritt  TEXT    NOT NULL,                       -- YYYY-MM-DD
        PRIMARY KEY (season, nutzer)
      );

      CREATE TABLE sportart (
        id         INTEGER PRIMARY KEY,
        gruppe     INTEGER NOT NULL REFERENCES gruppe(id) ON DELETE CASCADE,
        name       TEXT    NOT NULL,
        faktor     INTEGER NOT NULL CHECK (faktor IN (1, 2, 3)),
        kriterium  TEXT,
        UNIQUE (gruppe, name COLLATE NOCASE)
      );

      CREATE TABLE messung (
        id          INTEGER PRIMARY KEY,
        nutzer      INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        zeitpunkt   TEXT    NOT NULL,
        datum       TEXT    NOT NULL,                     -- lokales Datum, YYYY-MM-DD
        gewicht_kg  REAL    NOT NULL CHECK (gewicht_kg BETWEEN 35 AND 250),
        fett_pct    REAL    NOT NULL CHECK (fett_pct BETWEEN 3 AND 60),
        muskel_pct  REAL    NOT NULL CHECK (muskel_pct BETWEEN 20 AND 70),
        foto_file_id TEXT,
        markiert    INTEGER NOT NULL DEFAULT 0,
        geloescht_am TEXT
      );
      CREATE INDEX messung_nutzer_datum ON messung (nutzer, datum);

      CREATE TABLE training (
        id          INTEGER PRIMARY KEY,
        nutzer      INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        datum       TEXT    NOT NULL,                     -- lokales Datum, YYYY-MM-DD
        minuten     INTEGER NOT NULL CHECK (minuten BETWEEN 5 AND 240),
        sportart    INTEGER NOT NULL REFERENCES sportart(id),
        faktor      INTEGER NOT NULL CHECK (faktor IN (1, 2, 3)), -- Faktor beim Eintragen, falls die Sportart später geändert wird
        gruppen_nachricht_id INTEGER,
        erstellt_am TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        geloescht_am TEXT
      );
      CREATE INDEX training_nutzer_datum ON training (nutzer, datum);

      -- Protokoll aller Änderungen an Messungen und Trainings (Schutz gegen Schummeln)
      CREATE TABLE aenderung (
        id         INTEGER PRIMARY KEY,
        tabelle    TEXT    NOT NULL,
        datensatz  INTEGER NOT NULL,
        nutzer     INTEGER NOT NULL REFERENCES nutzer(id),
        art        TEXT    NOT NULL CHECK (art IN ('angelegt', 'geaendert', 'geloescht')),
        vorher     TEXT,
        nachher    TEXT,
        zeitpunkt  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      -- Fällige Berichte und Erinnerungen, genau einmal ausgeführt
      CREATE TABLE termin (
        id          INTEGER PRIMARY KEY,
        art         TEXT    NOT NULL,
        season      INTEGER REFERENCES season(id) ON DELETE CASCADE,
        nutzer      INTEGER REFERENCES nutzer(id) ON DELETE CASCADE,
        faellig_am  TEXT    NOT NULL,
        erledigt_am TEXT,
        UNIQUE (art, season, nutzer, faellig_am)
      );
      CREATE INDEX termin_offen ON termin (faellig_am) WHERE erledigt_am IS NULL;

      CREATE TABLE wochenstand (
        season              INTEGER NOT NULL REFERENCES season(id) ON DELETE CASCADE,
        nutzer              INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        woche               INTEGER NOT NULL,
        last                REAL    NOT NULL,
        fleisspunkte        REAL    NOT NULL,
        fortschrittspunkte  REAL,
        gesamt              REAL    NOT NULL,
        platz               INTEGER NOT NULL,
        spruch              TEXT,
        PRIMARY KEY (season, nutzer, woche)
      );

      CREATE TABLE auszeichnung (
        season  INTEGER NOT NULL REFERENCES season(id) ON DELETE CASCADE,
        nutzer  INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        art     TEXT    NOT NULL,
        PRIMARY KEY (season, nutzer, art)
      );
    `,
  },
  {
    version: 2,
    name: "termin_eindeutig",
    // UNIQUE behandelt NULL als verschieden, deshalb ein Index über COALESCE
    sql: `
      CREATE UNIQUE INDEX termin_eindeutig
        ON termin (art, COALESCE(season, 0), COALESCE(nutzer, 0), faellig_am);
    `,
  },
  {
    version: 3,
    name: "abstimmung_sportart",
    sql: `
      -- Abstimmung über die Stufe einer neuen Sportart (Konzept 3.2)
      CREATE TABLE abstimmung (
        id            INTEGER PRIMARY KEY,
        gruppe        INTEGER NOT NULL REFERENCES gruppe(id) ON DELETE CASCADE,
        name          TEXT    NOT NULL,
        vorschlag     INTEGER CHECK (vorschlag IN (1, 2, 3)),
        antragsteller INTEGER NOT NULL REFERENCES nutzer(id),
        -- Training des Antragstellers, das nach der Entscheidung eingetragen wird
        minuten       INTEGER,
        datum         TEXT,
        nachricht_id  INTEGER,
        erstellt_am   TEXT    NOT NULL,
        beendet_am    TEXT,
        ergebnis      INTEGER CHECK (ergebnis IN (1, 2, 3))
      );
      CREATE UNIQUE INDEX abstimmung_offen ON abstimmung (gruppe, name COLLATE NOCASE) WHERE beendet_am IS NULL;

      CREATE TABLE stimme (
        abstimmung INTEGER NOT NULL REFERENCES abstimmung(id) ON DELETE CASCADE,
        nutzer     INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        faktor     INTEGER NOT NULL CHECK (faktor IN (1, 2, 3)),
        PRIMARY KEY (abstimmung, nutzer)
      );
    `,
  },
  {
    version: 4,
    name: "team_namen",
    sql: `
      -- Teamnamen pro Season eindeutig, damit /team Name beitreten oder anlegen kann
      CREATE UNIQUE INDEX team_name ON team (season, name COLLATE NOCASE);
    `,
  },
  {
    version: 5,
    name: "gamification",
    sql: `
      -- Einmalige Erfolge über alle Seasons
      CREATE TABLE erfolg (
        nutzer      INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        art         TEXT    NOT NULL,
        erreicht_am TEXT    NOT NULL,                     -- YYYY-MM-DD
        PRIMARY KEY (nutzer, art)
      );

      -- Angekündigte Bosse: Stufe 1 in Woche 2, Stufe 2 (aufgepumpt) in der vorletzten Woche
      CREATE TABLE boss (
        season       INTEGER NOT NULL REFERENCES season(id) ON DELETE CASCADE,
        stufe        INTEGER NOT NULL CHECK (stufe IN (1, 2)),
        name         TEXT    NOT NULL,
        lebenspunkte INTEGER NOT NULL CHECK (lebenspunkte > 0),
        PRIMARY KEY (season, stufe)
      );
    `,
  },
  {
    version: 6,
    name: "boss_pin",
    sql: `
      -- Angepinnte Ankündigung des Bosses, wird mit dem Wochenbericht wieder gelöst
      ALTER TABLE boss ADD COLUMN pin_nachricht INTEGER;
    `,
  },
  {
    version: 7,
    name: "boss_schwaeche",
    sql: `
      -- Zufällige Sportart, die gegen diesen Boss doppelten Schaden macht
      ALTER TABLE boss ADD COLUMN schwaeche INTEGER REFERENCES sportart(id) ON DELETE SET NULL;
    `,
  },
  {
    version: 8,
    name: "minispiel",
    sql: `
      -- Minispiel der Woche (Zombies, Bombe, ...); daten (JSON) wird bei der Ankündigung festgelegt
      CREATE TABLE minispiel (
        season        INTEGER NOT NULL REFERENCES season(id) ON DELETE CASCADE,
        woche         INTEGER NOT NULL,
        art           TEXT    NOT NULL,
        daten         TEXT,
        pin_nachricht INTEGER,
        PRIMARY KEY (season, woche)
      );
    `,
  },
  {
    version: 9,
    name: "hype",
    sql: `
      -- Hype-Woche vor dem Start (/hype): ein Beitrag pro Tag, unabhängig von einer Season
      CREATE TABLE hype_post (
        gruppe      INTEGER NOT NULL REFERENCES gruppe(id) ON DELETE CASCADE,
        tag         INTEGER NOT NULL,
        faellig_am  TEXT    NOT NULL,
        erledigt_am TEXT,
        PRIMARY KEY (gruppe, tag)
      );
    `,
  },
  {
    version: 10,
    name: "ohne-waage",
    sql: `
      -- Teilnahme ohne Körperfettwaage: Fortschritt = Median der Gruppe (/ohnewaage)
      ALTER TABLE teilnahme ADD COLUMN ohne_waage INTEGER NOT NULL DEFAULT 0;
    `,
  },
  {
    version: 11,
    name: "muskel_bis_90",
    // Manche Waagen zeigen statt Skelettmuskulatur nur die „Muskelrate“ (um 75 %).
    // SQLite kann CHECK nicht ändern, also Tabelle neu anlegen; nichts verweist auf messung.
    sql: `
      CREATE TABLE messung_neu (
        id          INTEGER PRIMARY KEY,
        nutzer      INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        zeitpunkt   TEXT    NOT NULL,
        datum       TEXT    NOT NULL,                     -- lokales Datum, YYYY-MM-DD
        gewicht_kg  REAL    NOT NULL CHECK (gewicht_kg BETWEEN 35 AND 250),
        fett_pct    REAL    NOT NULL CHECK (fett_pct BETWEEN 3 AND 60),
        muskel_pct  REAL    NOT NULL CHECK (muskel_pct BETWEEN 20 AND 90),
        foto_file_id TEXT,
        markiert    INTEGER NOT NULL DEFAULT 0,
        geloescht_am TEXT
      );
      INSERT INTO messung_neu SELECT id, nutzer, zeitpunkt, datum, gewicht_kg, fett_pct, muskel_pct, foto_file_id, markiert, geloescht_am FROM messung;
      DROP TABLE messung;
      ALTER TABLE messung_neu RENAME TO messung;
      CREATE INDEX messung_nutzer_datum ON messung (nutzer, datum);
    `,
  },
  {
    version: 12,
    name: "faktoren_nach_met",
    // Faktor = MET − 3 statt Stufen 1/2/3: Faktoren als Kommazahl, Schritte beim Spazieren,
    // Radfahren/Tanzen/Schwimmen geteilt in locker und sportlich. Neu angelegt werden alle
    // Tabellen mit CHECK (faktor IN (1, 2, 3)); sportart und abstimmung haben Verweise auf sich.
    ohneFremdschluessel: true,
    sql: `
      CREATE TABLE sportart_neu (
        id             INTEGER PRIMARY KEY,
        gruppe         INTEGER NOT NULL REFERENCES gruppe(id) ON DELETE CASCADE,
        name           TEXT    NOT NULL,
        faktor         REAL    NOT NULL CHECK (faktor > 0 AND faktor <= 10),
        kriterium      TEXT,
        nach_schritten INTEGER NOT NULL DEFAULT 0, -- Faktor aus Schritten pro Minute (Spazieren)
        UNIQUE (gruppe, name COLLATE NOCASE)
      );
      INSERT INTO sportart_neu (id, gruppe, name, faktor, kriterium) SELECT id, gruppe, name, faktor, kriterium FROM sportart;
      DROP TABLE sportart;
      ALTER TABLE sportart_neu RENAME TO sportart;

      CREATE TABLE training_neu (
        id          INTEGER PRIMARY KEY,
        nutzer      INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        datum       TEXT    NOT NULL,                     -- lokales Datum, YYYY-MM-DD
        minuten     INTEGER NOT NULL CHECK (minuten BETWEEN 5 AND 240),
        sportart    INTEGER NOT NULL REFERENCES sportart(id),
        faktor      REAL    NOT NULL CHECK (faktor > 0 AND faktor <= 10), -- Faktor beim Eintragen, falls die Sportart später geändert wird
        schritte    INTEGER CHECK (schritte > 0),
        gruppen_nachricht_id INTEGER,
        erstellt_am TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        geloescht_am TEXT,
        -- Vor der Teilung eingetragen (Radfahren → locker): darf einmal auf sportlich umgestellt werden
        variante_offen INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO training_neu (id, nutzer, datum, minuten, sportart, faktor, gruppen_nachricht_id, erstellt_am, geloescht_am)
        SELECT id, nutzer, datum, minuten, sportart, faktor, gruppen_nachricht_id, erstellt_am, geloescht_am FROM training;
      DROP TABLE training;
      ALTER TABLE training_neu RENAME TO training;
      CREATE INDEX training_nutzer_datum ON training (nutzer, datum);

      CREATE TABLE abstimmung_neu (
        id            INTEGER PRIMARY KEY,
        gruppe        INTEGER NOT NULL REFERENCES gruppe(id) ON DELETE CASCADE,
        name          TEXT    NOT NULL,
        vorschlag     REAL    CHECK (vorschlag > 0 AND vorschlag <= 10),
        antragsteller INTEGER NOT NULL REFERENCES nutzer(id),
        minuten       INTEGER,
        datum         TEXT,
        nachricht_id  INTEGER,
        erstellt_am   TEXT    NOT NULL,
        beendet_am    TEXT,
        ergebnis      REAL    CHECK (ergebnis > 0 AND ergebnis <= 10)
      );
      INSERT INTO abstimmung_neu SELECT id, gruppe, name, vorschlag, antragsteller, minuten, datum, nachricht_id, erstellt_am, beendet_am, ergebnis FROM abstimmung;
      DROP TABLE abstimmung;
      ALTER TABLE abstimmung_neu RENAME TO abstimmung;
      CREATE UNIQUE INDEX abstimmung_offen ON abstimmung (gruppe, name COLLATE NOCASE) WHERE beendet_am IS NULL;

      CREATE TABLE stimme_neu (
        abstimmung INTEGER NOT NULL REFERENCES abstimmung(id) ON DELETE CASCADE,
        nutzer     INTEGER NOT NULL REFERENCES nutzer(id) ON DELETE CASCADE,
        faktor     REAL    NOT NULL CHECK (faktor > 0 AND faktor <= 10),
        PRIMARY KEY (abstimmung, nutzer)
      );
      INSERT INTO stimme_neu SELECT abstimmung, nutzer, faktor FROM stimme;
      DROP TABLE stimme;
      ALTER TABLE stimme_neu RENAME TO stimme;
    `,
    aus: (db) => faktorenNachMet(db, new Date()),
  },
  {
    version: 13,
    name: "termin_wiederholen",
    // Fehlgeschlagene Termine erneut versuchen, ohne schon Gesendetes doppelt zu schicken
    sql: `
      ALTER TABLE termin ADD COLUMN versuche INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE termin ADD COLUMN naechster_versuch TEXT;
      ALTER TABLE termin ADD COLUMN gesendet TEXT; -- JSON: Nummer des Sendens → message_id
    `,
  },
  {
    version: 14,
    name: "boss_resistenz",
    // Sportart, die beim Boss nur halben Schaden macht. Schon angekündigte Bosse bleiben ohne.
    sql: `ALTER TABLE boss ADD COLUMN resistenz INTEGER REFERENCES sportart(id) ON DELETE SET NULL;`,
  },
  {
    version: 15,
    name: "spielerfigur",
    // Kämpferfigur (Nummer im Baukasten), einmal pro Season selbst ausgesucht, jede nur einmal
    sql: `
      ALTER TABLE teilnahme ADD COLUMN figur INTEGER CHECK (figur >= 0);
      CREATE UNIQUE INDEX teilnahme_figur ON teilnahme (season, figur) WHERE figur IS NOT NULL;
    `,
  },
  {
    version: 16,
    name: "rudern",
    // Rudern und Rudergerät in die Startliste. Wer Rudern schon per Abstimmung hat, behält seinen Faktor.
    aus: (db) => {
      const neu = db.prepare("INSERT OR IGNORE INTO sportart (gruppe, name, faktor, kriterium) SELECT id, ?, ?, ? FROM gruppe");
      for (const s of STANDARD_SPORTARTEN.filter((s) => s.name === "Rudern" || s.name === "Rudergerät")) {
        neu.run(s.name, s.faktor, s.kriterium ?? null);
      }
    },
  },
  {
    version: 17,
    name: "weihnachtsboss",
    // Stufe 3 (Weihnachtsboss). SQLite kann CHECK nicht ändern, also Tabelle neu anlegen; nichts verweist auf boss.
    sql: `
      CREATE TABLE boss_neu (
        season        INTEGER NOT NULL REFERENCES season(id) ON DELETE CASCADE,
        stufe         INTEGER NOT NULL CHECK (stufe IN (1, 2, 3)),
        name          TEXT    NOT NULL,
        lebenspunkte  INTEGER NOT NULL CHECK (lebenspunkte > 0),
        pin_nachricht INTEGER,
        schwaeche     INTEGER REFERENCES sportart(id) ON DELETE SET NULL,
        resistenz     INTEGER REFERENCES sportart(id) ON DELETE SET NULL,
        PRIMARY KEY (season, stufe)
      );
      INSERT INTO boss_neu (season, stufe, name, lebenspunkte, pin_nachricht, schwaeche, resistenz)
        SELECT season, stufe, name, lebenspunkte, pin_nachricht, schwaeche, resistenz FROM boss;
      DROP TABLE boss;
      ALTER TABLE boss_neu RENAME TO boss;
    `,
  },
];
