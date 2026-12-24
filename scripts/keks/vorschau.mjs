/** Vergleichsseite: Kekskampf auf der neuen WebGL-Bühne und im gezeichneten Stand, mit der echten Kampflogik der Mini App. */
import { readFileSync, writeFileSync } from "node:fs";
import { bossSvg } from "../../dist/boss/figur.js";
import { plaetzchenReaktion } from "../../dist/boss/plaetzchen.js";
import { keksBuehne, keksMedium } from "../../dist/boss/keks-medien.js";
import { PLAETZCHEN } from "../../dist/scoring/boss.js";
import { FIGUREN, figurSvg } from "../../dist/figuren/figuren.js";
import { figurMedium } from "../../dist/figuren/arcade.js";
import { mitMuetze } from "../../dist/figuren/weihnachtsmuetze.js";

const lies = (p) => readFileSync(new URL("../../src/miniapp/" + p, import.meta.url), "utf8");
const app = lies("app.html");
const css = app.slice(app.indexOf("<style>") + 7, app.indexOf("</style>")).replace("/* {{MINISPIEL_STILE}} */", "") + lies("spiele/bosskampf.css") + lies("spiele/kekskampf.css");
const helfer = app.slice(app.indexOf("function el("), app.indexOf("function zeile("));
const kampf = app.slice(app.indexOf("var bossGezeigt"), app.indexOf("/** Mount Botzeps")) + lies("spiele/bosskampf.js") + lies("spiele/kekskampf.js");
const nummern = [0, 1, 2, 3, 4, 5, 7, 9];
const uri = (typ, b) => `data:${typ};base64,${b.toString("base64")}`;
const keks = keksBuehne(nummern);
keks.pixi = "";
keks.bilder = Object.fromEntries(Object.entries(keks.bilder).map(([n, u]) => { const m = keksMedium(u.split("/").at(-1)); return [n, uri(m.typ, m.inhalt)]; }));
const medien = {};
for (const f of Object.values(keks.figuren)) { const d = f.atlas.split("/").at(-1); medien[d] = uri("image/png", figurMedium(d)); }
const figuren = Object.fromEntries(nummern.map((nr) => [nr, mitMuetze(nr, Object.fromEntries(["bereit", "schlag", "jubel", "ko"].map((p) => [p, figurSvg(FIGUREN[nr], p, { id: `f${nr}${p}` })])))]));
const pixi = keksMedium(keksBuehne([]).pixi.split("/").at(-1)).inhalt.toString("utf8").replaceAll("</script", "<\\/script");
const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kekskampf-Probe</title>
<meta name="claude:search" content="Probe des Weihnachtsboss-Kampfs aus der Botzeps Mini App: das Killer-Plätzchen auf einer neuen WebGL-Bühne mit Licht, Partikeln und Kamera, umschaltbar auf die bisherige gezeichnete Fassung. Drei Kampfstände mit Beispieldaten, wiederholbar.">
<style>${css}
:root{--bg:#141238;--bg2:#242158;--text:#f6f1ff;--hint:#b9b3e0;--button:#e0383f;--button-text:#fff;--link:#ffd36b;color-scheme:dark}
body{max-width:460px;margin:0 auto;padding:14px 12px 40px;background:#141238;color:var(--text);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
html{background:#141238}.probe h1{font-size:26px;line-height:1.1;margin:4px 0 12px}.wahl{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px;padding:4px;margin-bottom:8px;background:#242158;border-radius:14px}
.wahl button{min-height:44px;border:0;border-radius:11px;background:none;color:#d8d3f5;font:600 15px/1.2 inherit;font-family:inherit;padding:6px}.wahl button[aria-pressed=true]{background:#e0383f;color:#fff}.wahl.klein button[aria-pressed=true]{background:#4a45a0}
.wahl button:focus-visible{outline:3px solid #ffd36b;outline-offset:1px}#rate{color:var(--hint);font-size:14px;margin:10px 2px}
</style></head><body class="probe"><h1>Killer-Plätzchen, Probe</h1>
<div class="wahl" id="art"><button data-v="neu">Neu</button><button data-v="alt">Bisher</button></div>
<div class="wahl klein" id="stand"><button data-v="mitte">Halb gegessen</button><button data-v="knapp">Fast besiegt</button><button data-v="sieg">K.O.</button></div>
<div id="demo"></div><p id="rate">Beispieldaten, kein echter Spielstand.</p>
<script>${pixi}</script>
<script>${helfer}\n${kampf}
const KEKS=${JSON.stringify(keks)},MEDIEN=${JSON.stringify(medien)},FIG=${JSON.stringify(figuren)},BILD=${JSON.stringify(bossSvg(PLAETZCHEN.name, 3))},REAKTION=${JSON.stringify(plaetzchenReaktion())};
Object.values(KEKS.figuren).forEach(f=>{f.atlas=MEDIEN[f.atlas.split("/").pop()];});
Object.values(FIG).forEach(p=>Object.keys(p).forEach(n=>{p[n]=p[n].replace(/href="\\/api\\/figurbild\\/([^"]+)"/g,(_,d)=>'href="'+MEDIEN[d]+'"');}));
const STAND={mitte:[[["Alex",560],["Sam",350],["Kim",190]],1100],knapp:[[["Alex",720],["Sam",520],["Kim",300],["Robin",160]],1700],sieg:[[["Alex",900],["Sam",620],["Kim",380],["Robin",240]],2140]};
const merke=/^#(neu|alt)-(mitte|knapp|sieg)$/.exec(location.hash);let art=merke?merke[1]:"neu",stand=merke?merke[2]:"mitte";
function zeigeProbe(){const [k,schaden]=STAND[stand];bossGezeigt={};bossAuftrittGezeigt={};
const b={name:"Das Killer-Plätzchen",emoji:"🍪",stufe:3,woche:8,bis:"2027-01-03",aktiv:true,festtag:null,genascht:0,bild:BILD,reaktion:REAKTION,lebenspunkte:2000,schaden,besiegt:schaden>=2000,bonus:5,schwaeche:"Joggen",resistenz:"Dehnen",drueckeberger:["Toni"],pennen:[{name:"Toni",figur:7,ich:false}],figuren:FIG,kaempfer:k.map(([name,s],i)=>({name,schaden:s,ich:i===0,figur:[0,1,2,4][i]}))};
if(art==="neu")b.keks=KEKS;window.probe=b;document.getElementById("demo").replaceChildren(bossKarte(b));
document.querySelectorAll("#art button").forEach(e=>e.setAttribute("aria-pressed",e.dataset.v===art));document.querySelectorAll("#stand button").forEach(e=>e.setAttribute("aria-pressed",e.dataset.v===stand));}
document.getElementById("art").addEventListener("click",e=>{if(e.target.dataset.v){art=e.target.dataset.v;zeigeProbe();}});document.getElementById("stand").addEventListener("click",e=>{if(e.target.dataset.v){stand=e.target.dataset.v;zeigeProbe();}});
if(!window.OHNE_START)zeigeProbe();
{let n=0,t=performance.now();const z=j=>{n++;if(j-t>1000){const f=Math.round(n*1000/(j-t));document.getElementById("rate").textContent="Beispieldaten, kein echter Spielstand. Dein Gerät schafft gerade "+f+" Bilder pro Sekunde.";n=0;t=j;}requestAnimationFrame(z);};requestAnimationFrame(z);}
</script></body></html>`;
const ziel = process.argv[2] ?? "keks-vorschau.html";
writeFileSync(ziel, html);
console.log(ziel, Math.round(html.length / 1024), "KB");
