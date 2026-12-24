"""Probe-Seite fürs Handy: alle Spiele auf der WebGL-Bühne, umschaltbar auf die bisherige Fassung.

npm run build && python3 scripts/buehne/probe.py ziel.html

Nimmt die Einzelvorschauen (scripts/*-vorschau.mjs), legt gemeinsame Bilder nur einmal ab und verkleinert sie als WebP.
Braucht Python mit Pillow.
"""
import base64, io, json, pathlib, re, subprocess, sys, tempfile
from PIL import Image

WURZEL = pathlib.Path(__file__).resolve().parents[2]
# Kürzel, Beschriftung, Vorauswahl der Bedienelemente, angebotene Verläufe
SPIELE = [
    ("gipfel", "Gipfelsturm", [("live", "Laufende Woche"), ("ende", "Wochenabschluss")]),
    ("boss", "Schweine\u00adhund", [("kampf", "Kampf"), ("sieg", "K.O.")]),
    ("zombie", "Zombies", [("gegengift", "Biss und Gegengift"), ("druck", "Abwehr")]),
    ("duell", "Duell", [("live", "Schlagabtausch"), ("ende", "Wochenabschluss")]),
    ("bombe", "Bombe", [("live", "Laufende Woche"), ("ende", "Explosion")]),
    ("tresor", "Tresor", [("live", "Laufende Woche"), ("sprung", "Tresor geht auf")]),
    ("kopfgeld", "Kopfgeld", [("live", "Laufende Woche"), ("ende", "Kopfgeld kassiert")]),
    ("tauziehen", "Tauziehen", [("live", "Laufende Woche"), ("rechts", "Finale im Schlamm")]),
]
bilder, nummern = [], {}


def verkleinere(uri):
    if uri not in nummern:
        roh = base64.b64decode(uri.split(",", 1)[1]); puffer = io.BytesIO()
        if "svg" in uri[:30]: ergebnis = uri
        else:
            # Bleibt als PNG ausgezeichnet, weil der Tresor nur diese Adressen annimmt; Browser erkennen WebP am Inhalt.
            Image.open(io.BytesIO(roh)).save(puffer, "WEBP", quality=84, method=5)
            ergebnis = uri if puffer.tell() >= len(roh) else "data:image/png;base64," + base64.b64encode(puffer.getvalue()).decode()
        nummern[uri] = len(bilder); bilder.append(ergebnis)
    return f"@@{nummern[uri]}@@"


teile, pixi = {}, ""
with tempfile.TemporaryDirectory() as ordner:
    for spiel, _, _ in SPIELE:
        ziel = pathlib.Path(ordner) / f"{spiel}.html"
        subprocess.run(["node", f"scripts/{spiel}-vorschau.mjs", str(ziel)], cwd=WURZEL, check=True, stdout=subprocess.DEVNULL)
        html = ziel.read_text()
        pixi = re.search(r'<script id="pixi">([\s\S]*?)</script>', html).group(1)
        rest = html.replace(f'<script id="pixi">{pixi}</script>', "")
        css = re.search(r"<style>([\s\S]*?)</style>", rest).group(1)
        skript = re.search(r"<script>([\s\S]*)</script>", rest).group(1)
        koerper = rest[rest.index("</style>") + 8:rest.index("<script>")]
        teile[spiel] = [re.sub(r"data:image/[a-z+]+;base64,[A-Za-z0-9+/=]+", lambda t: verkleinere(t.group(0)), x) for x in (css, koerper, skript)]

sicher = lambda x: json.dumps(x, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "<\\!--")
seite = """<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Minispiele-Probe</title>
<meta name="claude:search" content="Probe der Botzeps-Minispiele und des Schweinehunds Stufe 2 auf der neuen WebGL-Bühne, umschaltbar auf die bisherige Fassung. Acht Spiele mit Beispieldaten und Bildraten-Anzeige.">
<style id="spielstil"></style><style>
html{background:#161a2b}body{max-width:460px!important;margin:0 auto!important;padding:12px 12px 40px!important;background:#161a2b!important;color:#f3f1ff!important;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color-scheme:dark}
.probe{font-family:inherit}.probe h1{font-size:24px;line-height:1.15;margin:2px 0 10px;color:#fff}.probe .reihe{display:grid;gap:6px;margin:0 0 8px}.probe #spiele{grid-template-columns:repeat(4,1fr)}.probe #art,.probe #stand{grid-auto-flow:column;grid-auto-columns:1fr}
.probe button{min-width:0;min-height:44px;padding:4px 2px;border:1px solid #3a4163;border-radius:10px;background:#232940;color:#d5d9f2;font:600 13px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}.probe button[aria-pressed=true]{background:#ffce5c;border-color:#ffce5c;color:#1d1a10}.probe #stand button[aria-pressed=true]{background:#5b66b8;border-color:#5b66b8;color:#fff}.probe button:focus-visible{outline:3px solid #fff;outline-offset:1px}
#rate{color:#b9c0e4;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:10px 2px}#buehne h1,#buehne .note,#buehne label,#buehne .controls{display:none!important}
</style></head><body><div class="probe"><h1>Minispiele-Probe</h1><div class="reihe" id="spiele"></div><div class="reihe" id="art"><button data-v="neu">Neu</button><button data-v="alt">Bisher</button></div><div class="reihe" id="stand"></div></div>
<div id="buehne"></div><p id="rate">Beispieldaten, kein echter Spielstand.</p>
<script>__PIXI__</script>
<script>
var LISTE=__LISTE__,TEILE=__TEILE__,BILDER=__BILDER__;
(function(){
var spiel="gipfel",art="neu",stand="live",id=function(n){return document.getElementById(n)},holen=function(t){return t.replace(/@@(\\d+)@@/g,function(_,n){return BILDER[n]})};
function knoepfe(ziel,liste,jetzt){id(ziel).replaceChildren.apply(id(ziel),liste.map(function(l){var b=document.createElement("button");b.dataset.v=l[0];b.textContent=l[1];b.setAttribute("aria-pressed",String(l[0]===jetzt));return b}))}
function waehle(){var e=document.querySelector("#buehne #szenario");if(e){e.value=stand;e.dispatchEvent(new Event("change"))}else{id("boss").value="0";id("stage").value="2";id("won").checked=stand==="sieg";id("won").dispatchEvent(new Event("change"))}}
function zeige(){
var l=LISTE.find(function(x){return x[0]===spiel}),t=TEILE[spiel],s=document.createElement("script");knoepfe("spiele",LISTE,spiel);knoepfe("stand",l[2],stand);document.querySelectorAll("#art button").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.v===art))});
// Jedes Spiel läuft in eigenem Gültigkeitsbereich; der Vorgänger beendet sich, sobald seine Karte weg ist.
id("spielstil").textContent=holen(t[0]);id("buehne").innerHTML=holen(t[1]);s.textContent="(function(){"+holen(t[2]).replace("offen: offen, aus: false }","offen: offen, aus: "+(art==="alt")+" }")+"\\nwindow.probeSpiel=spielBuehne;})();";
document.body.appendChild(s);s.remove();waehle()}
[["spiele",function(v){spiel=v;stand=LISTE.find(function(x){return x[0]===v})[2][0][0]}],["art",function(v){art=v}],["stand",function(v){stand=v}]].forEach(function(z){id(z[0]).addEventListener("click",function(e){if(e.target.dataset.v){z[1](e.target.dataset.v);zeige()}})});
var n=0,t0=performance.now();requestAnimationFrame(function z(j){n++;if(j-t0>1000){id("rate").textContent="Beispieldaten, kein echter Spielstand. Dein Gerät schafft gerade "+Math.round(n*1000/(j-t0))+" Bilder pro Sekunde.";n=0;t0=j}requestAnimationFrame(z)});
zeige()})();
</script></body></html>"""
for name, wert in (("__PIXI__", pixi), ("__LISTE__", sicher(SPIELE)), ("__TEILE__", sicher(teile)), ("__BILDER__", sicher(bilder))):
    seite = seite.replace(name, wert)
ziel = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "minispiele-probe.html"); ziel.write_text(seite)
print(ziel, len(seite) // 1024, "KB,", len(bilder), "Bilder")
