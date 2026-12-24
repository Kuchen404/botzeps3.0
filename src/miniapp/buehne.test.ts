import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { oeffneDb } from "../db/index.js";
import { erstelleServer } from "../server.js";

const ordner = new URL("./spiele/", import.meta.url);
const lies = (datei: string) => readFileSync(new URL(datei, ordner), "utf8");
const regien = { gipfel: "gipfelRegie", schweinehund: "schweinehundRegie", zombie: "zombieRegie", duell: "duellRegie", bombe: "bombenRegie", tresor: "tresorRegie", kopfgeld: "kopfgeldRegie", tauziehen: "tauziehenRegie" };
const dateien = ["kekskampf.js", "buehne.js", ...Object.keys(regien).map((n) => `buehne-${n}.js`)];
const alles = runInNewContext(`${dateien.map(lies).join("\n")};({spielBuehne,regien:{${Object.values(regien).join(",")}}})`, {
  window: { PIXI_PFAD: "/api/bossbild/pixi.js", addEventListener() {} }, document: { createElement: () => ({ getContext: () => null }) }, BEWEGUNG: true,
}) as { spielBuehne: { moeglich: () => boolean; spiegle: (art: string, arena: unknown, a: unknown, regie: unknown) => void; offen: Map<string, unknown>; matrix: (t: string) => number[] | null; koerper: (x: number, h: number, z: object) => [number, number] }; regien: Record<string, Record<string, unknown>> };

describe("Gemeinsame WebGL-Bühne", () => {
  it("lässt ohne WebGL die gezeichnete Szene unberührt", () => {
    expect(alles.spielBuehne.moeglich()).toBe(false);
    const arena = new Proxy({}, { get() { throw new Error("Arena angefasst"); } });
    alles.spielBuehne.spiegle("gipfel", arena, {}, alles.regien.gipfelRegie);
    expect(alles.spielBuehne.offen.size).toBe(0);
  });

  it("hat für jede Regie alle Pflichtteile und genau eine Szene, die sie einhängt", () => {
    const szenen = readdirSync(ordner).filter((d) => d.endsWith(".js") && !d.startsWith("buehne")).map(lies).join("\n");
    expect(readdirSync(ordner).filter((d) => /^buehne-.*\.js$/.test(d))).toHaveLength(Object.keys(regien).length);
    for (const name of Object.values(regien)) {
      for (const teil of ["figuren", "bau", "bild", "wach", "phase", "wechsel", "lichter"]) expect(typeof alles.regien[name]![teil], `${name}.${teil}`).toBe("function");
      expect(szenen.split(name).length - 1, name).toBe(1);
    }
  });

  it("liest Verschiebung, Drehung und Größe aus CSS-Transformationen", () => {
    expect(alles.spielBuehne.matrix("none")).toBeNull();
    expect(alles.spielBuehne.matrix("matrix(1, 0, 0, 1, 12, -4)")).toEqual([1, 0, 0, 1, 12, -4]);
    expect(alles.spielBuehne.matrix("matrix3d(2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1, 0, 7, 8, 0, 1)")).toEqual([2, 0, 0, 3, 7, 8]);
  });

  it("hält die Füße beim Federn und Lehnen am Boden", () => {
    for (const q of [-.4, 0, .4]) for (const beuge of [-.16, .16]) expect(alles.spielBuehne.koerper(.2, 0, { q, beuge, atem: 1 })[1]).toBeCloseTo(0, 6);
  });

  it("setzt den Pfad zu PixiJS in die Mini App ein und liefert die Datei aus", async () => {
    const db = oeffneDb(":memory:");
    const server = erstelleServer({ miniApp: { db, botToken: "t", gruppenpost: async () => {}, gruppensenden: async () => 1 } });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const basis = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const html = await (await fetch(basis + "/app")).text();
      const pfad = /var PIXI_PFAD = "([^"]+)"/.exec(html)?.[1];
      expect(pfad).toMatch(/^\/api\/bossbild\/keks-pixi-[0-9a-f]{12}\.js$/);
      expect(html.indexOf("PIXI_PFAD =")).toBeLessThan(html.indexOf("var spielBuehne"));
      expect(existsSync(new URL(`../boss/medien/${pfad!.split("/").at(-1)}`, import.meta.url))).toBe(true);
    } finally {
      server.close();
      db.close();
    }
  });
});
