import { readFileSync, readdirSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { Script } from "node:vm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { arcadeMedium, mitBildadresse } from "../boss/arcade.js";
import { bossSvg } from "../boss/figur.js";
import { BOSS_REAKTIONS_PFAD } from "../boss/reaktionen.js";
import { oeffneDb } from "../db/index.js";
import { FIGUREN, figurSvg } from "../figuren/figuren.js";
import { erstelleServer } from "../server.js";
import { PAKETE, PAKET_DATEIEN } from "./pakete.js";

const db = oeffneDb(":memory:");
const server = erstelleServer({ miniApp: { db, botToken: "t", gruppenpost: async () => {}, gruppensenden: async () => 1 } });
let basis = "";
beforeAll(async () => {
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  basis = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); db.close(); });

describe("Ladezeit der Mini App", () => {
  it("packt jede Spieldatei in genau ein Paket", () => {
    const spiele = readdirSync(new URL("./spiele/", import.meta.url));
    expect([...PAKET_DATEIEN].sort()).toEqual(spiele.filter((d) => d.endsWith(".js")).map((d) => d.slice(0, -3)).sort());
    for (const css of spiele.filter((d) => d.endsWith(".css"))) expect(PAKET_DATEIEN, css).toContain(css.slice(0, -4));
  });

  it("schickt die Seite klein, gepackt und ohne Spielcode", async () => {
    const r = await fetch(basis + "/app", { headers: { "accept-encoding": "gzip" } });
    expect(r.headers.get("content-encoding")).toBe("gzip");
    const html = await r.text();
    expect(html).not.toContain("{{");
    expect(html).not.toContain("var spielBuehne");
    expect(html).toContain(JSON.stringify(PAKETE));
    expect(html.length).toBeLessThan(80_000);
    expect((await fetch(basis + "/app", { headers: { "accept-encoding": "identity" } })).headers.get("content-encoding")).toBeNull();
  });

  it("liefert jedes Paket gepackt, dauerhaft haltbar und als gültiges Skript", async () => {
    for (const [name, pfad] of Object.entries(PAKETE)) {
      const roh = await fetch(basis + pfad, { headers: { "accept-encoding": "identity" } });
      expect(roh.status, name).toBe(200);
      expect(roh.headers.get("content-type")).toMatch(/^text\/javascript/);
      expect(roh.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
      const text = await roh.text();
      expect(() => new Script(text), name).not.toThrow();
      for (const art of ["gzip", "br"]) {
        const r = await fetch(basis + pfad, { headers: { "accept-encoding": art } });
        expect(r.headers.get("content-encoding"), name).toBe(art);
        expect(await r.text()).toBe(text);
      }
    }
    expect((await fetch(basis + "/api/spielcode/basis-000000000000.js")).status).toBe(404);
    expect((await fetch(basis + "/api/spielcode/..%2Fpakete.js")).status).toBe(404);
  });

  it("verweist beim Bossbild auf eine Adresse statt es einzubetten", async () => {
    const svg = mitBildadresse(bossSvg("Der innere Schweinehund", 2), BOSS_REAKTIONS_PFAD);
    expect(svg).not.toContain("data:image/png");
    const pfad = /href="(\/api\/bossbild\/[^"]+)"/.exec(svg)![1]!;
    expect((await fetch(basis + pfad)).status).toBe(200);
    expect(arcadeMedium(pfad.split("/").at(-1)!.replace(/-[0-9a-f]{12}/, "-000000000000"))).toBeNull();
    expect(arcadeMedium("../../package.json")).toBeNull();
  });

  it("schickt WebP nur Geräten, die es annehmen", async () => {
    const pfad = basis + /href="([^"]+)"/.exec(figurSvg(FIGUREN[0]!, "bereit"))![1]!;
    const hole = (accept: string) => fetch(pfad, { headers: { accept } });
    const [bild, buehne, alt] = [await hole("image/avif,image/webp,*/*;q=0.8"), await hole("*/*"), await hole("image/png,image/*;q=0.8,*/*;q=0.5")];
    expect([bild, buehne, alt].map((r) => r.headers.get("content-type"))).toEqual(["image/webp", "image/webp", "image/png"]);
    // Mit `vary: accept` lüde die Bühne jedes Bild ein zweites Mal
    expect(bild.headers.get("vary")).toBeNull();
    expect(Number(bild.headers.get("content-length"))).toBeLessThan(Number(alt.headers.get("content-length")));
  });

  it("hält WebP und PNG gleich groß in Pixeln", () => {
    for (const ordner of ["../figuren/medien/", "../boss/medien/"]) {
      const ort = new URL(ordner, import.meta.url);
      for (const datei of readdirSync(ort).filter((d) => d.endsWith(".webp") && !d.startsWith("keks-"))) { // Die Keksbilder gibt es nur als WebP
        const w = readFileSync(new URL(datei, ort)), p = readFileSync(new URL(datei.replace(".webp", ".png"), ort));
        const art = w.toString("latin1", 12, 16);
        const masse = art === "VP8X" ? [w.readUIntLE(24, 3) + 1, w.readUIntLE(27, 3) + 1] : art === "VP8 " ? [w.readUInt16LE(26) & 0x3fff, w.readUInt16LE(28) & 0x3fff] : [(w.readUInt32LE(21) & 0x3fff) + 1, ((w.readUInt32LE(21) >>> 14) & 0x3fff) + 1];
        expect(masse, datei).toEqual([p.readUInt32BE(16), p.readUInt32BE(20)]);
      }
    }
  });
});
