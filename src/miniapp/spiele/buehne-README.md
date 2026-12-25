# Gemeinsame WebGL-Bühne

`buehne.js` malt Minispiele und den aufgepumpten Schweinehund mit PixiJS (WebGL): Licht, Relief, Schatten, federnde Körper, Partikel und Kamera. Der Kekskampf hat seine eigene Bühne (`kekskampf-README.md`), von dort kommen Federn und Effektbilder.

**Sie ist ein Spiegel, kein zweites Spiel.** Regeln, Rückblick, Texte und Bewegungen stehen weiter nur in `<spiel>.js`. Die Bühne liest je Bild, wo dort jede Figur steht, blendet deren Zeichnung über die Klasse `bu-an` aus (`buehne.css`) und malt sie neu. Ohne WebGL 2, bei reduzierter Bewegung, Ladefehlern oder verlorenem Grafikkontext fehlt nur `bu-an`, und die gezeichnete Szene ist wieder da.

- Je Spiel gibt es eine Regie `buehne-<spiel>.js`: `figuren` (welche Elemente), `phase` und `wechsel` (Effekte beim Szenenwechsel), `bild` (Kulisse und Dauereffekte), `lichter` (höchstens vier), `bezug`/`kamera` (nur wenn gezoomt wird). Eingehängt wird sie in der Szene mit `spielBuehne.spiegle(...)`.
- Neue Zeichnungen in einer Szene, die die Bühne ersetzt, brauchen eine Regel in `buehne.css`, sonst stehen sie doppelt.
- Der Tresor-Safe (3D-Tür), das Tauzieh-Seil, die Bombe und die Zombie-Barrikade bleiben HTML bzw. SVG.
- PixiJS lädt erst, wenn eine Szene gezeigt wird, einmalig 108 KB gepackt. Neue Bilder gibt es nicht; Reliefs entstehen auf dem Gerät. In Ruhe zeichnet die Bühne mit rund 35 Bildern pro Sekunde, außerhalb des Sichtfelds gar nicht; ist ein Gerät zu langsam, sinkt die Auflösung.

Ansehen: `npm run build`, dann `node scripts/<spiel>-vorschau.mjs /tmp/x.html` oder alle Spiele mit Umschalter „Neu / Bisher": `python3 scripts/buehne/probe.py /tmp/probe.html` (braucht Pillow).

Browserprüfung (Rückfall, Kartenwechsel, verlorener Kontext): `node scripts/buehne/browser.mjs /tmp/probe.html`.

## Laden

`../pakete.ts` bündelt die Dateien dieses Ordners: `basis` (Laufzeit, Bühne) und je Spiel ein Paket unter `/api/spielcode/<spiel>-<hash>.js`. Die Mini App lädt nur, was der Stand-Tab zeigt; das Handy behält die Datei, bis sich ihr Inhalt ändert. Eine neue Datei hier muss in `INHALT` eingetragen werden (`ladezeit.test.ts` prüft das). `app.html` darf Globale der Spiele nur über `window.…` abfragen, weil sie fehlen können.

Bilder: Neben jedem PNG liegt eine WebP-Fassung, die der Server bevorzugt schickt (`src/medien.ts`). Nach geänderten PNGs `python3 scripts/bilder-webp.py` ausführen.
