# Kekskampf-Bühne (Killer-Plätzchen)

`kekskampf.js` zeichnet nur die Arena des Weihnachtsbosses mit PixiJS (WebGL). Lebensbalken, Namen und Texte bleiben HTML, den Ablauf steuert weiter `bosskampf.js`. Ohne WebGL, bei Ladefehlern, nach 4 Sekunden Wartezeit oder bei reduzierter Bewegung läuft der bisherige gezeichnete Kampf.

- `npm run keks:backen` zerlegt die Zeichnung aus `src/boss/plaetzchen.ts` in Einzelteile, zeichnet die Kulisse und schreibt Farb- und Relief-Atlas nach `src/boss/medien/keks-*.webp` (braucht Python mit Pillow und numpy).
- `npm run keks:pixi` packt die benötigten PixiJS-Teile neu, etwa nach einem Update.
- `npm run build && node scripts/keks/vorschau.mjs ziel.html` baut die Vergleichsseite „Neu / Bisher" mit Beispieldaten.

Die Bühne lädt einmalig rund 390 KB (davon PixiJS 108 KB gepackt), danach aus dem Cache. Im Ruhezustand zeichnet sie mit halber Bildrate, außerhalb des Sichtfelds gar nicht; ist ein Gerät im Kampf zu langsam, sinkt die Auflösung.
