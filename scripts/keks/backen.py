"""Packt die Teile aus teile.ts in zwei WebP-Atlanten: Farbe (mit Teigstruktur) und Relief.

Relief: R/G = Neigung der Oberfläche, B = Glanz (Zuckerguss). Damit kann die Bühne das Plätzchen live beleuchten.
Benötigt nur Pillow und numpy. Aufruf: python3 backen.py <teile-ordner> <medien-ordner> <ts-datei>
"""
import hashlib, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

quelle, medien, ts = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
info = json.loads((quelle / "teile.json").read_text())
rng = np.random.default_rng(24)
BREITE, RAND = 2048, 6

def lade(name):
    return Image.open(quelle / f"{name}.png").convert("RGBA")
def weich(a, s):
    return np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32) / 255
def rauschen(h, w, zelle):
    k = Image.fromarray((rng.random((h // zelle + 2, w // zelle + 2)) * 255).astype(np.uint8))
    return np.asarray(k.resize((w, h), Image.BICUBIC), np.float32) / 255

def maske(name):
    # Vereinigung der weißen Flächen; schwarze Bisslöcher zählen als leer
    a = np.asarray(lade(name))
    return (a[..., 0].astype(np.uint16) * a[..., 3] // 255).astype(np.uint8)

teile = []
for t in info["teile"]:
    bild = np.asarray(lade(t["name"])).copy()
    h, w = bild.shape[:2]
    alpha = bild[..., 3]
    umriss = maske(t["name"] + "-relief") if t["relief"] else alpha
    glanz = maske(t["name"] + "-glanz") if t["glanz"] else np.zeros((h, w), np.uint8)
    hoch = sum(weich(umriss, s) * g for s, g in ((3, 5), (8, 12), (18, 20))) * (umriss / 255)
    hoch = weich(np.clip(hoch / 37 * 255, 0, 255), 2) * 40
    hoch = hoch + weich(glanz, 1.6) * 9
    if t["teig"]:
        fein, grob, fleck = rauschen(h, w, 3), rauschen(h, w, 9), rauschen(h, w, 40)
        trocken = 1 - weich(glanz, 1.2)
        hoch = hoch + (fein * 1.1 + grob * 2.2) * trocken
        kante = np.clip(1 - weich(umriss, 14) * 1.15, 0, 1)
        faktor = 1 + ((fein - .5) * .13 + (grob - .5) * .16 + (fleck - .5) * .16 - kante * .34) * trocken
        rgb = bild[..., :3] * np.stack([faktor, faktor * (1 - kante * .1 * trocken), faktor * (1 - kante * .18 * trocken)], -1)
        # Zuckerkristalle
        kristall = (rng.random((h, w)) > .9985) & (umriss > 200) & (glanz < 20)
        kristall = weich(kristall * 255, .9)[..., None] * 5
        bild[..., :3] = np.clip(rgb + 255 * np.clip(kristall, 0, .8), 0, 255)
    gy, gx = np.gradient(hoch)
    nx, ny = -gx * 1.15, -gy * 1.15
    # Außerhalb des Teils flach lassen, das spart die Hälfte der Dateigröße
    innen = weich(alpha, 2) > .02
    nx, ny = nx * innen, ny * innen
    l = np.sqrt(nx * nx + ny * ny + 1)
    glanzkarte = np.clip(weich(glanz, 1) * .95 + (.12 if t["teig"] else .3), 0, 1)
    relief = np.stack([nx / l * .5 + .5, ny / l * .5 + .5, glanzkarte], -1) * 255
    teile.append((t, Image.fromarray(bild), Image.fromarray(relief.astype(np.uint8))))

# Regalweise packen, hohe Teile zuerst
teile.sort(key=lambda e: -e[1].height)
x = y = zeile = 0
plaetze = {}
for t, b, _ in teile:
    if x + b.width + RAND > BREITE:
        x, y, zeile = 0, y + zeile, 0
    plaetze[t["name"]] = (x + RAND // 2, y + RAND // 2)
    x += b.width + RAND
    zeile = max(zeile, b.height + RAND)
hoehe = (y + zeile + 3) // 4 * 4
farbe = Image.new("RGBA", (BREITE, hoehe))
relief = Image.new("RGB", (BREITE, hoehe), (128, 128, 30))
for t, b, n in teile:
    farbe.paste(b, plaetze[t["name"]])
    relief.paste(n, plaetze[t["name"]])
relief = relief.resize((BREITE // 2, hoehe // 2), Image.BOX)

for alt in medien.glob("keks-*.webp"):
    alt.unlink()
def sichere(name, bild, **o):
    tmp = quelle / f"{name}.webp"
    bild.save(tmp, "WEBP", method=6, **o)
    daten = tmp.read_bytes()
    datei = f"keks-{name}-{hashlib.sha256(daten).hexdigest()[:12]}.webp"
    (medien / datei).write_bytes(daten)
    print(datei, bild.size, len(daten) // 1024, "KB")
    return datei
dateien = {"farbe": sichere("farbe", farbe, quality=88, alpha_quality=95), "relief": sichere("relief", relief, quality=90)}
kulisse = {}
for k in info["kulisse"]:
    b = lade("kulisse-" + k["name"])
    if k["name"] == "himmel":
        b = b.convert("RGB")
    dateien[k["name"]] = sichere(k["name"], b, quality=84)
    kulisse[k["name"]] = {"w": k["w"], "h": k["h"], **(k.get("extra") or {})}
atlas = {"breite": BREITE, "hoehe": hoehe, "teile": {t["name"]: [*plaetze[t["name"]], b.width, b.height, *t["kasten"]] for t, b, _ in teile}, "kulisse": kulisse}
ts.write_text("// Erzeugt von scripts/keks/backen.py – nicht von Hand ändern.\n"
    "/** Je Teil: x, y, Breite, Höhe im Atlas und dazu x, y, Breite, Höhe in Boss-Koordinaten (0..240). */\n"
    f"export const KEKS_DATEIEN = {json.dumps(dateien, indent=2)} as const;\nexport const KEKS_ATLAS = {json.dumps(atlas)};\n")
print("Atlas", farbe.size)
