"""Wüstenkarte der Kopfgeldjagd: rechnet den Canyon als Höhenfeld mit vier Stufen, auf denen die Laufstrecke liegt.

python3 scripts/kopfgeld/gelaende.py ziel.png   (braucht Pillow und NumPy)

Maße wie in der Szene (400 × 420). Blick schräg von oben: Bildhöhe = Tiefe minus Geländehöhe. Weil jede Stufe tiefer
liegt als die vorige, sieht man die Felswände dazwischen, und keine Wand verdeckt einen Läufer.
"""
import sys
import numpy as np
from PIL import Image

S = 2.5                                   # Bildpunkte je Szenenmaß
B, H = int(400 * S), int(420 * S)
SPUREN = [134.4, 218.4, 302.4, 386.4]     # Bildhöhe der vier Bahnen, wie kopfgeldWeg()
STUFE, BAHN = 27.0, 54.0
TIEFEN = [y - STUFE * i for i, y in enumerate(SPUREN)]
rng = np.random.default_rng(11)
stufig = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def rauschen(x, y, saat):
    """Glattes Wertrauschen."""
    g = np.random.default_rng(saat).random((256, 256)); i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); h = lambda a, b: g[b & 255, a & 255]
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v


def fbm(x, y, saat, n=4):
    s, a, f = 0, .5, 1.
    for k in range(n): s = s + a * rauschen(x * f, y * f, saat + k); a *= .5; f *= 2.03
    return s / (1 - .5 ** n)


def hoehenfeld(x, z):
    h = np.zeros_like(x)
    for i in range(3):
        rechts = i != 1
        kante = (TIEFEN[i] + TIEFEN[i + 1]) / 2
        # Felspfeiler: grobe Buchten und schmale Risse in der Kante
        pfeiler = np.abs(((x / 27 + rauschen(x / 23, x * 0 + i * 9, 5) * 2.4) % 1) - .5) * 2; schmal = np.abs(((x / 9 + rauschen(x / 12, x * 0 + i * 4, 6) * 2) % 1) - .5) * 2
        zacken = (rauschen(x / 30, x * 0 + i * 7.3, 31) - .5) * 4.6 + pfeiler ** 4 * 2.8 + schmal ** 5 * 1.1 * rauschen(x / 19, x * 0 + i * 3, 12) + (rauschen(x / 2.3, x * 0 + i * 5, 77) - .5) * .5
        q = z - kante - zacken; mulde = rauschen(x / 15, x * 0 + i * 6, 55)
        # Absatz auf halber Höhe und Schutt am Fuß lockern die Wand auf
        wand = .55 * stufig(-1.5, .2, q) + .33 * stufig(.4 + mulde * 1.2, 1.7 + mulde * 1.2, q) + .12 * stufig(1.6 + mulde, 5.5 + mulde * 2, q)
        rampe = stufig(TIEFEN[i] - 8, TIEFEN[i + 1] + 8, z)
        bogen = (rauschen(z / 7, z * 0 + i, 14) - .5) * 7 + ((z - kante) / 14) ** 2 * 3; w = stufig(301, 319, x + bogen) if rechts else stufig(99, 81, x - bogen)
        # am freien Ende der Bahn läuft die Wand weiter, die Rampe liegt nur auf der Kehre
        h -= STUFE * (wand * (1 - w) + rampe * w)
    # Felsrand links und rechts
    rand = np.maximum(stufig(17, 5, x + (fbm(z / 11, z * 0, 3) - .5) * 14), stufig(382, 394, x + (fbm(z / 11, z * 0, 8) - .5) * 14))
    h += rand * (6 + 12 * fbm(x / 9, z / 9, 40)) * stufig(118, 140, z)
    return h


def felsen(h, x, z):
    """Einzelne Brocken abseits der Laufspur."""
    for cx, cy, r in [(30, 158, 5), (24, 165, 3), (377, 122, 6), (369, 116, 3.4), (120, 158.5, 3.2), (226, 159, 2.6), (300, 158, 3), (384, 246, 7), (378, 254, 3.5), (133, 243, 3), (262, 243.5, 3.4), (20, 238, 5), (18, 326, 7), (26, 332, 3.4), (110, 327, 3), (208, 327.5, 3.4), (286, 327, 2.6), (386, 402, 8), (376, 409, 4), (205, 412, 3.6), (268, 411, 3), (190, 110, 3), (246, 112, 4), (254, 115, 2.4), (318, 109, 3)]:
        stufe = sum(cy > s + 42 for s in SPUREN[:3]); cz = cy - STUFE * stufe
        d = ((x - cx) / r / 1.25) ** 2 + ((z - cz) / r) ** 2 + (fbm(x / 2.5, z / 2.5, 60) - .5) * .7
        h += np.sqrt(np.clip(1 - d, 0, 1)) * r * .95
    return h


# ---------- Höhenfeld und Sichtbarkeit ----------
FEIN = 5.0                                # Rasterpunkte je Maß in der Tiefe
z0, z1 = 60., 380.
xs = (np.arange(B) + .5) / S; zs = np.arange(z0, z1, 1 / FEIN); X, Z = np.meshgrid(xs, zs)
hf = felsen(hoehenfeld(X, Z), X, Z); hf += (fbm(X / 6, Z / 4, 90) - .5) * .8
yf = Z - hf                               # Bildhöhe jedes Geländepunktes
bild_z = np.full((H, B), np.nan)
# von hinten nach vorn malen: jeder Streifen überdeckt, was hinter ihm liegt
y_oben = np.minimum(yf[:-1], yf[1:]) * S; y_unten = np.maximum(yf[:-1], yf[1:]) * S
spalten = np.arange(B)
for k in range(len(zs) - 1):
    a = np.ceil(y_oben[k] - .5).astype(int); b = np.floor(y_unten[k] - .5).astype(int); n = int((b - a).max()) + 1
    for j in range(max(0, n)):
        y = a + j; ok = (y <= b) & (y >= 0) & (y < H)
        if ok.any():
            t = np.clip(((y + .5) - yf[k] * S) / ((yf[k + 1] - yf[k]) * S + 1e-9), 0, 1); bild_z[y[ok], spalten[ok]] = (zs[k] + t / FEIN)[ok]
for k in range(1, H):
    leer = np.isnan(bild_z[k]); bild_z[k][leer] = bild_z[k - 1][leer]
for k in range(H - 2, -1, -1):
    leer = np.isnan(bild_z[k]); bild_z[k][leer] = bild_z[k + 1][leer]


def hole(feld):
    p = np.clip((bild_z - z0) * FEIN, 0, len(zs) - 1.01); i = p.astype(int); t = p - i; s = np.broadcast_to(spalten, i.shape)
    return feld[i, s] * (1 - t) + feld[i + 1, s] * t


def wisch(q, r):
    """Dreifacher Kastenfilter, Radius in Rasterpunkten."""
    for achse in (0, 1):
        for _ in range(3):
            p = np.pad(q, [(r + 1, r) if a == achse else (0, 0) for a in (0, 1)], mode="edge"); c = np.cumsum(p, achse)
            q = (np.take(c, range(2 * r + 1, c.shape[achse]), achse) - np.take(c, range(0, c.shape[achse] - 2 * r - 1), achse)) / (2 * r + 1)
    return q


dzdx = np.gradient(hf, 1 / S, axis=1); dzdz = np.gradient(hf, 1 / FEIN, axis=0)
hx, hz, hh = hole(dzdx), hole(dzdz), hole(hf); verdeckt = hole(np.clip(wisch(hf, 18) - hf, 0, 20)); nah = hole(np.clip(wisch(hf, 6) - hf, 0, 12))
laenge = np.sqrt(hx ** 2 + hz ** 2 + 1); nx, nz, no = -hx / laenge, -hz / laenge, 1 / laenge
XB, YB = np.meshgrid(xs, (np.arange(H) + .5) / S)
steil = stufig(.75, .45, no)              # 1 an Felswänden

# ---------- Farbe ----------
farbe = lambda t: np.array([int(t[i:i + 2], 16) for i in (1, 3, 5)], float)
verlauf = lambda v, stufen: np.stack([np.interp(v, [s[0] for s in stufen], [farbe(s[1])[k] for s in stufen]) for k in range(3)], -1)
misch = lambda a, b, t: a * (1 - t[..., None]) + (farbe(b) if isinstance(b, str) else b) * t[..., None]
sonne = np.array([.62, .5, .6]); sonne = sonne / np.linalg.norm(sonne)     # rechts, oben, zum Betrachter
licht = np.clip(nx * sonne[0] + no * sonne[1] + nz * sonne[2], 0, 1)

# Boden: Sand, Riffel, Kiesel
korn = fbm(XB / 22, YB / 9, 100); fleck = fbm(XB / 60, YB / 26, 120); fein = rng.random((H, B))
sand = verlauf(np.clip(.52 + (korn - .5) * .9 + (fleck - .5) * .7, 0, 1), [(0, "#b8623a"), (.35, "#cd7c43"), (.65, "#dc9450"), (1, "#e9a95f")])
riffel = np.sin(YB * 1.5 + fbm(XB / 13, YB / 13, 130) * 9) * stufig(.45, .7, fbm(XB / 34, YB / 18, 140)); sand += riffel[..., None] * 6
# Laufspur: Abstand zur Mittellinie
weg = np.array([[48, 134.4], [344, 134.4], [344, 218.4], [56, 218.4], [56, 302.4], [344, 302.4], [344, 386.4], [60, 386.4]]); ecken = weg
def runde(p, r=24):
    """Ecken der Strecke für die Bemalung abrunden."""
    aus = [p[0]]
    for a, b, c in zip(p[:-2], p[1:-1], p[2:]):
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b); aus += [b + u * r * (1 - t) ** 2 + v * r * t ** 2 for t in np.linspace(0, 1, 7)]
    return np.array(aus + [p[-1]])
weg = runde(weg); abstand = np.full((H, B), 1e9); entlang = np.zeros((H, B)); lauf = 0
for a, b in zip(weg[:-1], weg[1:]):
    v = b - a; l = np.linalg.norm(v); t = np.clip(((XB - a[0]) * v[0] + (YB - a[1]) * v[1]) / l ** 2, 0, 1); d = np.hypot(XB - a[0] - t * v[0], YB - a[1] - t * v[1]); n = d < abstand; abstand = np.where(n, d, abstand); entlang = np.where(n, lauf + t * l, entlang); lauf += l
zittern = (fbm(XB / 9, YB / 7, 150) - .5) * 9
spur = stufig(23.5, 18.5, abstand + zittern) * (1 - steil); mitte = stufig(17, 6, abstand + zittern * .8)
pfad = verlauf(np.clip(.5 + (fbm(XB / 16, YB / 6, 160) - .5) * 1.1, 0, 1), [(0, "#dd9b56"), (.5, "#ecb56c"), (1, "#f5c982")]); pfad = misch(pfad, "#f9d28e", mitte * .3)
rille = stufig(2.2, .6, np.abs(abstand - 9.5 + (fbm(XB / 24, YB / 24, 170) - .5) * 6)) * stufig(.36, .56, fbm(XB / 15, YB / 12, 171)); pfad = misch(pfad, "#b9743d", rille * .6)   # Wagenspuren
boden = misch(sand, pfad, spur); boden = misch(boden, "#9a5230", stufig(3.4, .6, np.abs(abstand + zittern - 22.5)) * .32 * (1 - steil))
kiesel = (fein > .9988) & (steil < .3); boden = misch(boden, "#7d3d28", np.clip(wisch(kiesel.astype(float), 1) * 6, 0, .75)); boden += (fein[..., None] - .5) * 9
eben = licht - np.median(licht[steil < .1]); ton = .5 + np.where(eben > 0, eben * .5, eben * 1.5) - np.clip(nah * .06 + verdeckt * .022, 0, .55)
boden = boden * np.clip(.62 + ton * .78, .74, 1.3)[..., None]

# Fels: waagrechte Schichten, in Tonstufen wie in der gemalten Canyon-Kulisse
schicht = hh + (fbm(XB / 26, YB / 26, 200) - .5) * 7; band = rauschen(schicht / 2.6, schicht * 0, 210) * .6 + rauschen(schicht / 1.1, schicht * 0, 220) * .4
glut = np.clip(licht * 1.15 - .16 + (band - .5) * .62 + (fbm(XB / 9, YB / 9, 230) - .5) * .4 - nah * .02, 0, 1)
tonig = np.floor(glut * 5) / 5 + stufig(.75, 1, (glut * 5) % 1) / 5          # weiche Comic-Stufen
fels = verlauf(np.clip(tonig, 0, 1), [(0, "#4c1a22"), (.2, "#762a26"), (.42, "#a5412a"), (.62, "#cb6031"), (.82, "#ea8c42"), (1, "#f9b766")])
bild = misch(boden, fels, steil)

# Tuschelinien: Oberkante, Risse, Fuß der Wände; Lichtkante direkt darüber
tiefe = bild_z; sprung = np.zeros((H, B)); sprung[1:] = np.abs(np.diff(steil, axis=0)); oben = np.zeros((H, B)); oben[1:] = np.clip(np.diff(steil, axis=0), 0, 1)
kante = np.clip(wisch(oben, 1) * 9, 0, 1); lichtkante = np.clip(np.roll(wisch(oben, 1), -3, 0) * 8, 0, 1)
bild = misch(bild, "#ffe0a0", lichtkante * .7 * (1 - steil)); bild = misch(bild, "#3a141d", kante * .8)
riss = stufig(.62, .85, np.abs(np.gradient(nx, axis=1)) * 5) * steil; bild = misch(bild, "#3a141d", riss * .6)
unten = np.zeros((H, B)); unten[:-1] = np.clip(-np.diff(steil, axis=0), 0, 1); bild = misch(bild, "#4a1c20", np.clip(wisch(unten, 1) * 8, 0, .7))
brocken = np.clip(wisch((np.abs(np.gradient(bild_z, axis=0)) > 1.6).astype(float), 1) * 1.6, 0, 1) * (1 - steil); bild = misch(bild, "#3a141d", brocken * .7)
# Tiefenstimmung: hinten dunstig warm, vorne satter
bild = misch(bild, "#f2a45c", stufig(170, 95, YB) * .22); bild *= (1 - stufig(300, 420, YB) * .1)[..., None]
Image.fromarray(np.clip(bild, 0, 255).astype(np.uint8)).save(sys.argv[1])
