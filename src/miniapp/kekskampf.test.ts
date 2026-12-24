import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { keksBuehne, keksMedium } from "../boss/keks-medien.js";
import { oeffneDb } from "../db/index.js";
import { FIGUREN } from "../figuren/figuren.js";
import { erstelleServer } from "../server.js";

const buehne = runInNewContext(readFileSync(new URL("./spiele/kekskampf.js", import.meta.url), "utf8") + ";keksBuehne", { document: { createElement: () => ({ getContext: () => null }) } }) as {
  moeglich: () => boolean;
  anzahlScherben: number;
  scherbe: (i: number) => [number, number][];
};
const flaeche = (p: [number, number][]) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]!; return s + x * v - u * y; }, 0)) / 2;

describe("Kekskampf-Bühne", () => {
  it("zerlegt den Rumpf beim K.O. lückenlos in Bruchstücke", () => {
    let summe = 0;
    for (let i = 0; i < buehne.anzahlScherben; i++) {
      const p = buehne.scherbe(i);
      expect(p.length).toBeGreaterThanOrEqual(3);
      summe += flaeche(p);
    }
    expect(summe).toBeCloseTo(226 * 146, 3);
  });

  it("meldet Geräte ohne WebGL, damit der gezeichnete Kampf übernimmt", () => {
    expect(buehne.moeglich()).toBe(false);
  });

  it("nennt für jede Figur Atlas und Mützensitz in allen Kampfposen", () => {
    const k = keksBuehne(FIGUREN.map((_, i) => i));
    for (const f of Object.values(k.figuren)) {
      expect(f.atlas).toMatch(/^\/api\/figurbild\/\d+-[0-9a-f]{12}\.png$/);
      for (const pose of ["bereit", "schlag", "jubel", "ko"] as const) expect(f.muetze[pose]).toHaveLength(3);
    }
    for (const [name, [x, y, b, h]] of Object.entries(k.atlas.teile)) {
      expect(x! + b!, name).toBeLessThanOrEqual(k.atlas.breite);
      expect(y! + h!, name).toBeLessThanOrEqual(k.atlas.hoehe);
    }
  });

  it("liefert Bilder und PixiJS mit richtigem Typ, langem Cache und Größenbudget", async () => {
    const db = oeffneDb(":memory:");
    const server = erstelleServer({ miniApp: { db, botToken: "t", gruppenpost: async () => {}, gruppensenden: async () => 1 } });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const basis = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const k = keksBuehne([]);
      let bilder = 0;
      for (const url of Object.values(k.bilder)) {
        const r = await fetch(basis + url);
        expect(r.status).toBe(200);
        expect(r.headers.get("content-type")).toBe("image/webp");
        expect(r.headers.get("cache-control")).toContain("immutable");
        bilder += (await r.arrayBuffer()).byteLength;
      }
      expect(bilder).toBeLessThan(400 * 1024);
      const js = await fetch(basis + k.pixi);
      expect(js.headers.get("content-type")).toMatch(/^text\/javascript/);
      expect(js.headers.get("content-encoding")).toBe("gzip");
      expect(Number(js.headers.get("content-length"))).toBeLessThan(130 * 1024);
      expect((await fetch(`${basis}/api/bossbild/keks-pixi-000000000000.js`)).status).toBe(404);
      expect(keksMedium("../keks-atlas.ts")).toBeNull();
    } finally {
      server.close();
      db.close();
    }
  });
});
