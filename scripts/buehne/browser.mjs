// npm run build && python3 scripts/buehne/probe.py /tmp/probe.html
// node scripts/buehne/browser.mjs /tmp/probe.html
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");

const seite = pathToFileURL(process.argv[2] ?? "minispiele-probe.html").href;
const webgl = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const spiele = ["gipfel", "boss", "zombie", "duell", "bombe", "tresor", "kopfgeld", "tauziehen"];
const an = (p) => p.waitForSelector("#buehne .bu-an", { timeout: 15000 });

async function oeffne(browser, optionen = {}) {
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, ...optionen })).newPage();
  p.fehler = []; p.on("pageerror", (e) => p.fehler.push(e.message)); await p.goto(seite); return p;
}
const mit = await chromium.launch({ args: webgl }), ohne = await chromium.launch({ args: ["--disable-gpu", "--disable-webgl", "--disable-3d-apis"] });
try {
  await Promise.all([
    (async () => { // jedes Spiel startet auf schmalem Handy, ohne die Seite zu verbreitern
      const p = await oeffne(mit, { viewport: { width: 320, height: 640 } });
      for (const s of spiele) { await p.click(`#spiele [data-v=${s}]`); await an(p); assert.equal(await p.locator("#buehne .bu-leinwand").count(), 1, s); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320, s); }
      assert.deepEqual(p.fehler, []);
    })(),
    (async () => { // Kartenwechsel nimmt dieselbe Leinwand mit; danach verliert das Gerät den Grafikkontext
      const p = await oeffne(mit); await an(p);
      await p.evaluate(() => { window.alte = document.querySelector(".bu-leinwand"); document.getElementById("szenario").dispatchEvent(new Event("change")); });
      await p.waitForFunction(() => window.alte.isConnected && window.alte.parentNode.classList.contains("bu-an"));
      assert.equal(await p.locator(".bu-leinwand").count(), 1);
      await p.evaluate(() => window.alte.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
      await p.waitForFunction(() => !document.querySelector(".bu-an,.bu-leinwand"));
      assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector(".gp-laeufer svg")).visibility), "visible"); assert.deepEqual(p.fehler, []);
    })(),
    ...[["ohne WebGL", ohne, {}], ["reduzierte Bewegung", mit, { reducedMotion: "reduce" }]].map(async ([name, browser, optionen]) => {
      const p = await oeffne(browser, optionen);
      for (const s of spiele) { await p.click(`#spiele [data-v=${s}]`); await p.waitForTimeout(500); assert.equal(await p.locator(".bu-an,.bu-leinwand").count(), 0, `${name}: ${s}`); }
      assert.deepEqual(p.fehler, []);
    }),
  ]);
  console.log("Bühne: Start, Kartenwechsel, Kontextverlust und Rückfall in Ordnung");
} finally { await mit.close(); await ohne.close(); }
