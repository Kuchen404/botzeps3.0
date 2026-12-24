import { afterEach, describe, expect, it } from "vitest";
import { berechneStand } from "../bericht/stand.js";
import { uhr } from "../bot/kontext.js";
import { GRUPPE, KEVIN, PETER, befehl, knopf, testBot } from "../bot/testhilfe.js";
import { bosseDerSeason, seasonNachId } from "../db/season-repo.js";
import { bearbeiteApi } from "../miniapp/api.js";
import { BOSS_NAMEN, FESTTAGE, PLAETZCHEN, bossKampf, bossLebenspunkte, knabberStufe } from "../scoring/boss.js";
import { plaetzchenZeitraum } from "../scoring/season.js";
import { fuehreAus, plane } from "../zeitplan.js";

const TZ = "Europe/Berlin";
const echteUhr = uhr.jetzt;
afterEach(() => {
  uhr.jetzt = echteUhr;
});

/** Season ab `start` mit Kevin und Peter; alles vor dem 24.12. gilt als erledigt. */
async function aufbau(start = "2026-11-02", wochen = 10) {
  const t = testBot();
  uhr.jetzt = () => new Date("2026-10-26T08:00:00Z");
  await t.bot.handleUpdate(knopf("mitmachen", GRUPPE, PETER));
  await t.bot.handleUpdate(befehl("/season Winter"));
  t.db.prepare("UPDATE season SET start = ?, wochen = ? WHERE id = 1").run(start, wochen);
  t.db.prepare("UPDATE sportart SET faktor = 4 WHERE name = 'Joggen'").run();
  plane(t.db, new Date("2026-12-24T07:00:00Z"), TZ);
  t.db.prepare("UPDATE termin SET erledigt_am = 'vorher' WHERE faellig_am < '2026-12-24T07:00:00Z'").run();
  let gesendet: string[] = [];
  const pins: number[] = [];
  const geloest: number[] = [];
  let nr = 100;
  /** Plant und führt alles bis `iso` aus, gibt die neuen Nachrichten zurück. */
  const lauf = async (iso: string) => {
    gesendet = [];
    const jetzt = new Date(iso);
    uhr.jetzt = () => jetzt;
    plane(t.db, jetzt, TZ);
    await fuehreAus(t.db, async (_c, text) => { gesendet.push(text); return ++nr; }, jetzt, TZ, undefined, {
      anpinnen: async (_c, id) => pins.push(id),
      loesen: async (_c, id) => geloest.push(id),
    });
    return gesendet;
  };
  const jogge = async (iso: string, minuten: number, wer = KEVIN) => {
    uhr.jetzt = () => new Date(iso);
    await t.bot.handleUpdate(befehl(`/sport ${minuten} Joggen`, GRUPPE, wer));
    return t.letzterText();
  };
  const season = () => seasonNachId(t.db, 1)!;
  const boss = () => bosseDerSeason(t.db, season()).find((b) => b.stufe === 3);
  /** Schwäche und Resistenz sind ausgelost; für feste Zahlen ohne beides rechnen */
  const ohneSchwaeche = () => t.db.prepare("UPDATE boss SET schwaeche = NULL, resistenz = NULL").run();
  return { ...t, lauf, jogge, season, boss, ohneSchwaeche, pins, geloest };
}

describe("Weihnachtsboss", () => {
  it("läuft vom 24.12. bis zum Sonntag nach Silvester, höchstens bis Season-Ende", () => {
    expect(plaetzchenZeitraum({ start: "2026-11-02", wochen: 10 })).toEqual({ von: "2026-12-24", bis: "2027-01-03", woche: 8 });
    expect(plaetzchenZeitraum({ start: "2026-11-02", wochen: 8 })).toEqual({ von: "2026-12-24", bis: "2026-12-27", woche: 7 });
    expect(plaetzchenZeitraum({ start: "2026-11-02", wochen: 7 })).toBeNull();
    expect(plaetzchenZeitraum({ start: "2026-12-28", wochen: 10 })).toBeNull();
    expect(new Date("2027-01-03").getUTCDay()).toBe(0);
    expect(BOSS_NAMEN).not.toContain(PLAETZCHEN.name);
  });

  it("kommt an Heiligabend um 18 Uhr mit so vielen Lebenspunkten wie der erste Boss", async () => {
    const t = await aufbau();
    expect((await t.lauf("2026-12-24T16:59:00Z")).join()).not.toContain("PLÄTZCHEN");
    const texte = await t.lauf("2026-12-24T17:00:30Z");
    expect(texte).toHaveLength(3);
    expect(texte[2]).toContain("WEIHNACHTSBOSS: DAS KILLER-PLÄTZCHEN IST DA!");
    expect(texte[2]).toContain("von Heiligabend bis Sonntag, 3. Januar trainiert");
    expect(t.boss()).toMatchObject({ lebenspunkte: bossLebenspunkte(1, 2, t.season().wochenziel_last) });
    expect(t.pins).toHaveLength(1);
    expect((await t.lauf("2026-12-24T17:05:00Z"))).toEqual([]); // nur einmal
  });

  it("wird am Morgen einmal angedeutet, ohne ihn zu verraten; nach 18 Uhr nicht mehr", async () => {
    const t = await aufbau();
    const morgens = (await t.lauf("2026-12-24T08:00:30Z")).filter((x) => x.includes("kommt Besuch"));
    expect(morgens).toHaveLength(1);
    expect(morgens[0]).not.toMatch(/Plätzchen|Boss/i);
    expect((await t.lauf("2026-12-24T08:05:00Z")).join()).not.toContain("kommt Besuch");

    const spaet = await aufbau();
    const texte = (await spaet.lauf("2026-12-24T17:00:30Z")).join();
    expect(texte).toContain("WEIHNACHTSBOSS");
    expect(texte).not.toContain("kommt Besuch");
  });

  it("wird bei späterem Einschalten nachgeholt, aber nicht mehr nach dem 3. Januar", async () => {
    const spaet = await aufbau();
    expect((await spaet.lauf("2026-12-25T09:00:00Z")).join()).toContain("WEIHNACHTSBOSS");

    const vorbei = testBot();
    uhr.jetzt = () => new Date("2026-10-26T08:00:00Z");
    await vorbei.bot.handleUpdate(befehl("/season Winter"));
    vorbei.db.prepare("UPDATE season SET start = '2026-11-02' WHERE id = 1").run();
    vorbei.db.prepare("DELETE FROM termin").run();
    plane(vorbei.db, new Date("2027-01-04T09:00:00Z"), TZ);
    expect(vorbei.db.prepare("SELECT 1 FROM termin WHERE art LIKE 'boss3%'").all()).toEqual([]);
  });

  it("zählt über den Wochenwechsel, neben dem regulären Boss, und wird erst am 3. Januar abgerechnet", async () => {
    const t = await aufbau();
    await t.jogge("2026-12-23T12:00:00Z", 60); // vor Heiligabend: zählt nicht
    await t.jogge("2026-12-24T12:00:00Z", 30); // Heiligabend vor der Ankündigung: zählt
    await t.lauf("2026-12-24T17:00:30Z");
    t.ohneSchwaeche();
    const post = await t.jogge("2026-12-27T12:00:00Z", 30);
    expect(post).toContain("🍪 Das Killer-Plätzchen: ");
    const schaden = () => berechneStand(t.db, t.season(), "2027-01-03").find((s) => s.name === "Kevin")!.bossSchaden!;
    expect(schaden()[3]).toBe(240);

    const zwischen = (await t.lauf("2026-12-27T19:00:30Z")).join("\n");
    expect(zwischen).toContain("🍪 Das Killer-Plätzchen: ");
    expect(zwischen).toContain("Zeit habt ihr bis Sonntag, 3. Januar.");
    expect(zwischen).not.toContain("Drückeberger");
    expect(t.geloest).not.toContain(t.pins[0]);

    // Ab dem 28.12. ist auch der aufgepumpte Boss da: ein Training trifft beide
    await t.lauf("2026-12-28T08:00:30Z");
    t.ohneSchwaeche();
    const doppelt = await t.jogge("2026-12-29T12:00:00Z", 60);
    expect(doppelt).toContain("🍪 Das Killer-Plätzchen: ");
    expect(doppelt).toContain("🐉 ");
    expect(schaden()).toEqual({ 2: 240, 3: 480 });

    expect((await t.lauf("2026-12-29T17:00:30Z")).join()).toContain("Raclette");
    const json = (await bearbeiteApi(t.db, { methode: "GET", pfad: "/api/ich", nutzer: KEVIN }, async () => {}, async () => 0)) as { json: { seasons: { boss: object; weihnachtsboss: object }[] } };
    expect(json.json.seasons[0]!.boss).toMatchObject({ stufe: 2, aktiv: true, schaden: 240, bis: null });
    expect(json.json.seasons[0]!.weihnachtsboss).toMatchObject({ aktiv: true, schaden: 330, genascht: 150, festtag: null, bis: "2027-01-03", reaktion: { motiv: "plaetzchen" } });

    // Peter gibt ihm den Rest: Bonus für beide, danach steht er im Bericht vom 3. Januar
    const sieg = await t.jogge("2027-01-02T12:00:00Z", 240, PETER);
    expect(sieg).toContain("Krümel-Killer");
    const bericht = (await t.lauf("2027-01-03T19:00:30Z")).join("\n");
    expect(bericht).toContain("🍪 Das Killer-Plätzchen besiegt");
    expect(t.geloest).toContain(t.pins[0]);
    for (const st of berechneStand(t.db, t.season(), "2027-01-03")) expect(st.bossBonus).toBeGreaterThanOrEqual(5);
  });

  it("überlebt er, gibt es keinen Bonus", async () => {
    const t = await aufbau();
    await t.lauf("2026-12-24T17:00:30Z");
    const bericht = (await t.lauf("2027-01-03T19:00:30Z")).join("\n");
    expect(bericht).toMatch(/🍪 .*Killer-Plätzchen/);
    expect(bericht).not.toContain("besiegt (");
    for (const st of berechneStand(t.db, t.season(), "2027-01-03")) expect(st.bossBonus).toBe(0);
  });

  it("macht an den Festtagen mehr Schaden, ohne die Fleißpunkte zu ändern, und sagt das morgens an", async () => {
    const t = await aufbau();
    await t.lauf("2026-12-24T17:00:30Z");
    t.ohneSchwaeche();
    expect((await t.lauf("2026-12-25T09:00:30Z")).join()).toContain("Gänsebraten-Bonus");
    expect(await t.jogge("2026-12-25T12:00:00Z", 30)).toContain("Gänsebraten-Bonus: 1,5× Schaden");
    const kevin = berechneStand(t.db, t.season(), "2026-12-25").find((s) => s.name === "Kevin")!;
    expect(kevin.bossSchaden![3]).toBe(180);
    expect(kevin.wochen[7]!.last).toBe(120);
    for (const tag of Object.keys(FESTTAGE)) expect(tag >= PLAETZCHEN.von && tag <= PLAETZCHEN.bis).toBe(true);
    // Verpasste Ansagen kommen nicht am nächsten Tag
    expect((await t.lauf("2027-01-01T09:00:30Z")).join()).not.toContain("Böller");
  });

  it("nascht an Tagen ohne Training zurück, ein Nachtrag nimmt es ihm wieder weg", async () => {
    const t = await aufbau();
    await t.lauf("2026-12-24T17:00:30Z");
    t.ohneSchwaeche();
    await t.jogge("2026-12-25T12:00:00Z", 60); // 360 mit Gänsebraten
    const portion = Math.round(t.boss()!.lebenspunkte * PLAETZCHEN.naschAnteil);
    const kampf = (tag: string) => bossKampf(t.boss()!, berechneStand(t.db, t.season(), tag));
    expect(kampf("2026-12-26")).toMatchObject({ schaden: 360, genascht: [] }); // der laufende Tag zählt noch nicht
    expect(kampf("2026-12-27")).toMatchObject({ schaden: 360 - portion, genascht: [{ datum: "2026-12-26", menge: portion }] });

    const morgens = (await t.lauf("2026-12-27T09:00:30Z")).join("\n");
    expect(morgens).toContain(`${portion} Lebenspunkte zurückgefuttert`);
    await t.bot.handleUpdate(befehl("/sport 10 Joggen gestern", GRUPPE, PETER));
    expect(kampf("2026-12-27")).toMatchObject({ schaden: 420, genascht: [] });

    // Nach dem Ende nascht er nicht weiter (27.12. bis 2.1. sind sieben Tage), und mehr als satt geht nicht
    const spaet = kampf("2027-01-20");
    expect(spaet.schaden).toBe(420 - 7 * portion);
    const satt = bossKampf(t.boss()!, [{ id: "a", wochen: [], bossSchaden: { 3: 60 }, bossTage: { 3: [0, 60, 0, 0, 0, 0] } }]);
    expect(satt).toMatchObject({ schaden: 0, genascht: [{ menge: 50 }, { menge: 10 }] });
    expect(spaet.genascht.every((g) => g.datum < PLAETZCHEN.bis)).toBe(true);
  });

  it("bleibt liegen, wenn er einmal besiegt ist", async () => {
    const t = await aufbau();
    await t.lauf("2026-12-24T17:00:30Z");
    t.ohneSchwaeche();
    expect(await t.jogge("2026-12-25T12:00:00Z", 240)).toContain("🎁");
    expect(bossKampf(t.boss()!, berechneStand(t.db, t.season(), "2027-01-03"))).toMatchObject({ besiegt: true, genascht: [] });
    expect((await t.lauf("2026-12-31T09:00:30Z")).join()).not.toContain("Böller");
  });

  it("wird in Vierteln angeknabbert", () => {
    expect([0, 24, 25, 50, 75, 100, 500].map((schaden) => knabberStufe({ lebenspunkte: 100, schaden }))).toEqual([0, 0, 1, 2, 3, 3, 3]);
  });
});
