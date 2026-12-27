/* Regie für die Kopfgeldjagd: gerechnete Wüstenkarte mit Windrad und Laternen, Lasso als Seil, Nahaufnahme mit Tiefe. */
var kopfgeldRegie = {
  sonne: [.6, -.6, .55, 0], sonnenfarbe: [.62, .46, .28], umgebung: [.76, .7, .72], rand: [1, .72, .36, .9], jubelhoehe: .16,
  /** Laternen und Fenster auf der Karte, Anteile an Breite und Höhe: [x, y, Größe]. */
  LAMPEN: [[.165, .245, 1], [.118, .238, .55], [.212, .238, .55], [.085, .823, .75]], WINDRAD: [.555, .149],
  /** Erhobener Handschuh der Pose "schlag" je Figur: seitlich von der Mitte und über den Füßen, in Figurenhöhen. */
  FAUST: [[.15, .66], [-.15, .68], [-.135, .73], [-.125, .78], [-.13, .68], [-.15, .72], [-.105, .7], [-.136, .71], [-.135, .71], [-.153, .68], [-.176, .69], [-.12, .67]],
  bezug: function (arena) { return arena.querySelector(".kg-buehne"); },
  kamera: function (arena) { return Array.from(arena.querySelectorAll(".kg-dekor,.kg-buehne")); },
  phase: function (arena) { return arena.closest(".ms-kopfgeld").getAttribute("data-kopfphase"); },
  wach: function (a, arena) { var p = arena.closest(".ms-kopfgeld"); return p.getAttribute("data-rueckblick") === "true" || !/^(ende|bereit)$/.test(p.getAttribute("data-kopfphase")); },
  figuren: function (arena) {
    var liste = Array.from(arena.querySelectorAll(".kg-buehne .kg-akteur"), function (e) { return { key: "k" + e.dataset.id, el: e.querySelector(".ms-avatar"), ich: e.dataset.ich === "true", vorne: e.classList.contains("kg-gejagter") ? 1 : 0 }; });
    arena.querySelectorAll(".kg-kino:not([hidden]) .kg-kino-person").forEach(function (e) { liste.push({ key: "nah" + e.dataset.id, el: e.querySelector(".ms-avatar"), rolle: /kg-kino-(jaeger|ziel|helfer)/.exec(e.className)[1], vorne: e.classList.contains("kg-kino-helfer") ? 8800 : 9000, ohneSchatten: !!e.style.opacity, netz: [4, 10], teiler: 2 }); }); return liste;
  },
  bau: function (b) {
    var e = b.ebenen, selbst = this, W = b.P.Texture.WHITE; this.karte = b.flaeche([.2, 0, 0, .3]); this.ferne = b.flaeche([.2, 0, 0, .7], b.fern); this.ferne.schleier(.05, .02, .02, .45); this.kino = b.flaeche([.1, 0, 0, .4], e.figuren); this.kino.z = 5000; this.abend = 0;
    this.sonnenhof = b.sprite("schein", e.hinten, { farbe: 0xffc070, licht: true }); this.staub = b.schweben(18, 0xffe2b0, .25);
    this.lampen = this.LAMPEN.map(function () { return b.sprite("schein", e.hinten, { farbe: 0xffb347, licht: true }); });
    this.busch = b.sprite(this.gestruepp(b), e.hinten); this.geier = [0, 1].map(function (i) { return { l: b.sprite("strich", e.vorne, { farbe: 0x3b2430 }), r: b.sprite("strich", e.vorne, { farbe: 0x3b2430 }), i: i }; });
    // Seil aus kurzen Stücken: dunkler Rand, Hanf, helle Drehung
    this.seil = Array.from({ length: 54 }, function () { return [[0x2b1018, 6.4], [0xb9793c, 4], [0xf3cf8a, 1.4]].map(function (f) { var s = b.sprite(W, e.figuren, { farbe: f[0] }); s.dick = f[1]; s.visible = false; return s; }); });
    this.fahrt = 1; this.straff = new b.F(0, 160, 11); this.requisiten = null; this.striche = Array.from({ length: 12 }, function (_, i) { var s = b.sprite("strich", e.figuren, { farbe: i % 2 ? 0x8a4a2a : 0xffe2a8 }); s.visible = false; s.p = Math.random(); s.t = .72 + Math.random() * .2; return s; });
  },
  gestruepp: function (b) { b.malerei("busch", 96, 96, function (g) { g.strokeStyle = "#7a5226"; g.lineWidth = 3; for (var i = 0; i < 26; i++) { var a = i * 2.4, r = 16 + i % 5 * 6; g.strokeStyle = i % 3 ? "#7a5226" : "#b98a4a"; g.beginPath(); g.ellipse(48 + Math.cos(a) * 9, 48 + Math.sin(a) * 9, r, r * .55, a, 0, 5); g.stroke(); } }); return new b.P.Texture({ source: b.quelle("busch").quelle }); },
  /** Einzelteile aus dem Atlas, sobald er geladen ist: Windrad, Münzen und alles, was in der Nahaufnahme vorbeizieht. */
  teile: function (b) {
    if (this.requisiten) return true; var q = b.quelle(b.a.jagdBilder.teile), lage = b.a.jagdTeile; if (!q) return false;
    var textur = this.textur = {}; Object.keys(lage).forEach(function (n) { var l = lage[n]; textur[n] = new b.P.Texture({ source: q.quelle, frame: new b.P.Rectangle(l[0], l[1], l[2], l[3]) }); });
    this.rotor = b.sprite(textur.rotor, b.ebenen.hinten);
    // [Teil, Fußhöhe im Bild, Größe, Tempo, Abstand, vor den Figuren]
    this.requisiten = [["zaun", .74, .34, .55, 0, 0], ["zaun", .74, .34, .55, .47, 0], ["kaktus", .76, .42, .62, .9, 0], ["busch", .75, .36, .6, 1.25, 0], ["schaedel", .77, .3, .66, 1.6, 0], ["fass", .76, .4, .62, 1.75, 0], ["fels", .96, .6, 1.5, .4, 1], ["gras", .95, .62, 1.45, 1.0, 1], ["fels", .97, .45, 1.55, 1.75, 1], ["gras", .96, .7, 1.5, 1.45, 1]].map(function (r) {
      var s = b.sprite(textur[r[0]], b.ebenen.figuren, r[5] ? { farbe: 0x8a5a66 } : {}); s.anchor.set(.5, .92); s.zIndex = r[5] ? 20000 : 6000; s.visible = false; return { s: s, y: r[1], g: r[2], v: r[3], x: r[4], vorn: r[5] };
    });
    return true;
  },
  bereit: function (b) { return !!b.a.jagdBilder && [b.a.jagdBilder.karte, b.a.jagdBilder.teile, b.a.kulisse].map(function (u) { return !!b.quelle(u); }).every(Boolean) && this.teile(b); },
  lichter: function (b) {
    var w = b.wb, h = b.wh, f = 1 + Math.sin(b.zeit * 9) * .07 + Math.sin(b.zeit * 14.7) * .05, d = .35 + this.abend * .5;
    return [{ x: w * .83, y: 14, z: 70, w: w * .6, f: [1, .7, .38], s: .5 - this.abend * .1 }, { x: w * .165, y: h * .3, z: 34, w: w * .16, f: [1, .66, .3], s: d * f }, { x: w * .1, y: h * .87, z: 30, w: w * .14, f: [1, .62, .26], s: d * f }];
  },
  nah: function (b, rolle) { var fund = null; b.akteure.forEach(function (k) { if (k.eintrag && k.eintrag.rolle === rolle) fund = k; }); return fund; },
  wechsel: function (b, phase) {
    var jaeger = this.nah(b, "jaeger"), ziel = this.nah(b, "ziel"), s = b.basis.s, sand = 0xe8b878;
    if (phase === "kamerafahrt") { b.kam.z.w = 2.6; b.kam.x.w = b.b * .16; b.kam.y.w = b.h * .2; b.blick(1); }
    if (phase === "lassowurf" && jaeger) { b.staub(jaeger.x, jaeger.y, 8, 1 / s, sand); jaeger.q.v = -3; this.straff.w = this.straff.z = 0; }
    if (phase === "lassoflug" && jaeger) { jaeger.q.v = 4; }
    if (phase === "reaktion" && ziel) { ziel.q.v = -4; b.staub(ziel.x, ziel.y, 12, 1.2 / s, sand); this.landung = b.zeit + .55; }
    if (phase === "gefangen" && ziel) { this.straff.z = 1; ziel.q.v = -5; ziel.blitz = .8; b.einschlag(ziel.x, ziel.y - ziel.gross * .45, .35 / s); b.staub(ziel.x, ziel.y, 14, 1.4 / s, sand); }
    if (phase === "kaefig" && ziel) { b.ruck = 9; b.staub(ziel.x, ziel.y, 22, 1.7 / s, sand); b.welle(ziel.x, ziel.y, 2 / s, 0xffe6a0, true); this.regen(b, ziel.x, ziel.y - ziel.gross, 26, 330 / s, 1 / s, ziel.y); b.akteure.forEach(function (k) { if (k.eintrag.rolle === "jaeger" || k.eintrag.rolle === "helfer") b.konfetti(k.x, k.y - k.gross, 16, 230 / s, 1 / s); }); }
    if (phase === "abgehaengt" && ziel) b.staub(ziel.x - 30 / s, ziel.y, 16, 1.6 / s, sand);
    if (phase === "sonne" && ziel) { b.konfetti(ziel.x, ziel.y - ziel.gross * .8, 44, 290 / s, 1 / s); b.welle(ziel.x, ziel.y - ziel.gross * .5, 2 / s, 0xffe08a); b.staub(ziel.x, ziel.y, 10, 1.2 / s, sand); }
    if (phase === "kassieren") { this.muenzen = b.zeit; b.ruck = 5; } if (phase === "entkommen") b.akteure.forEach(function (k) { b.staub(k.x, k.y, 6, .6, sand); });
  },
  /** Münzen spritzen aus einem Punkt und springen am Boden auf. */
  regen: function (b, x, y, n, kraft, m, boden) { for (var i = 0; i < n; i++) b.teilchen({ bild: this.textur.muenze, x: x, y: y, vx: b.zufall(-1, 1) * kraft, vy: -b.zufall(.4, 1.1) * kraft, g: kraft * 3, von: b.zufall(.2, .34) * m, bis: b.zufall(.2, .34) * m, flattern: b.zufall(8, 15), dauer: b.zufall(1.2, 1.9), halten: .8, boden: boden + b.zufall(-4, 14) * m }); },
  pose: function (b, k, neu, alt) { if (alt === "laufen" && k.key.indexOf("nah")) b.staub(k.x, k.y, 4, k.gross / 90, 0xe8b878); if (neu === "jubel" && k.key.indexOf("nah")) b.konfetti(k.x, k.y - k.gross, 22, 200); },
  /** Legt das Seil entlang einer Punktliste [x, y, z-Lage]; Maße in Bildpunkten der Arena, daher durch s geteilt. */
  zeichneSeil: function (b, punkte) {
    var s = b.basis.s, seil = this.seil, n = punkte ? Math.min(seil.length, punkte.length - 1) : 0;
    seil.forEach(function (stueck, i) {
      if (i >= n) { stueck.forEach(function (t) { t.visible = false; }); return; }
      var p = punkte[i], q = punkte[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
      stueck.forEach(function (t, j) { t.visible = l > .01 && l < 60 / s; t.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); t.rotation = Math.atan2(dy, dx) + (j === 2 ? .35 : 0); t.width = j === 2 ? l * .5 : l + 2 / s; t.height = t.dick / s; t.zIndex = p[2] + j * .1; });
    });
  },
  lasso: function (b, kino, wo, s) {
    var ring = kino.querySelector(".kg-kino-lasso"), jaeger = this.nah(b, "jaeger"), ziel = this.nah(b, "ziel"), t = b.zeit; this.straff.schritt(b.dt); if (!ring || !jaeger) { this.zeichneSeil(b, null); return; }
    var r = ring.getBoundingClientRect(), cx = wo((r.left + r.right) / 2, 0)[0], cy = wo(0, (r.top + r.bottom) / 2)[1], phase = b.phase, zieht = phase === "gefangen", g = jaeger.gross, wer = b.a.spieler.find(function (p) { return "nah" + p.id === jaeger.key; }), faust = zieht ? [.17, .4] : wer && this.FAUST[wer.figur] || [.12, .4], hand = [jaeger.x + g * faust[0], jaeger.y - g * faust[1]];
    var auf = phase === "lassowurf", flug = phase === "lassoflug", boden = phase === "reaktion", rx = (auf ? 30 : flug ? 25 : boden ? 27 : 19) / s, ry = (auf ? 9 : flug ? 15 : boden ? 6 : 6.5) / s, w0 = auf ? t * 15 : Math.PI, punkte = [], i;
    // Kreist über der Faust und findet erst im Flug auf die Bahn der Szene
    var ab = this.versatz || (this.versatz = [0, 0]); if (auf) { ab[0] = hand[0] + 5 / s - cx; ab[1] = hand[1] - 21 / s - cy; } else { ab[0] *= Math.exp(-b.dt * 9); ab[1] *= Math.exp(-b.dt * 9); } cx += ab[0]; cy += ab[1];
    if (zieht && ziel) { cx = ziel.x; cy = ziel.y - ziel.gross * .36; }
    var knoten = [cx + Math.cos(w0) * rx, cy + Math.sin(w0) * ry], weit = Math.hypot(knoten[0] - hand[0], knoten[1] - hand[1]), haengt = (1 - b.klemme(this.straff.w, 0, 1.2)) * (auf ? 4 / s : weit * (boden ? .3 : .16)), welle = zieht ? 5 / s * Math.exp(-Math.abs(this.straff.v) * .1) * (1 - Math.min(1, this.straff.w)) : (flug ? 7 : 2) / s;
    for (i = 0; i <= 20; i++) { var u = i / 20, dx = knoten[0] - hand[0], dy = knoten[1] - hand[1], q = Math.sin(u * 9 - t * 26) * welle * Math.sin(u * Math.PI); punkte.push([hand[0] + dx * u - dy / (weit || 1) * q, hand[1] + dy * u + Math.sin(u * Math.PI) * haengt + dx / (weit || 1) * q, 19000]); }
    // Schlinge: hintere Hälfte hinter dem Körper, vordere davor; sitzt sie, liegt sie doppelt
    for (var runde = 0; runde < (zieht ? 2 : 1); runde++) for (i = runde ? 1 : 0; i <= 16; i++) { var a = w0 + i / 16 * Math.PI * 2, sin = Math.sin(a); punkte.push([cx + Math.cos(a) * rx, cy + sin * ry + runde * 6 / s, sin < 0 ? 8900 : 19001]); }
    this.zeichneSeil(b, punkte);
    if (auf && b.takt("sirren", .05)) b.teilchen({ bild: "strich", x: knoten[0], y: knoten[1], vx: -Math.sin(w0) * 60 / s, vy: Math.cos(w0) * 16 / s, von: .16 / s, dauer: .22, alpha: .6, farbe: 0xfff0c4, licht: true, lang: true });
    if (boden && this.landung && t > this.landung - .28) { this.landung = 0; b.staub(cx, cy, 10, 1 / s, 0xe8b878); }
  },
  bild: function (b, dt, wach) {
    var w = b.wb, h = b.wh, t = b.zeit, s = b.basis.s, bilder = b.a.jagdBilder || {}, kino = b.arena.querySelector(".kg-kino"), offen = kino && !kino.hidden && kino.firstChild, selbst = this; b.dt = dt;
    // Zum Wochenabschluss wird es Abend: Karte dunkler und violetter, Laternen heller
    var abend = b.a.abgeschlossen && (!wach || /^(finale|lasso|gefangen|kaefig|kassieren|entkommen|abgehaengt|sonne|ende)/.test(b.phase) && b.arena.closest(".ms-kopfgeld").querySelector(".ms-zeit").textContent === "Wochenabschluss") ? 1 : 0; this.abend += (abend - this.abend) * Math.min(1, dt * 1.6); var n0 = this.abend;
    this.karte.schleier(.004, 0, .05 * n0, 1.3 - .42 * n0); this.karte.setze(bilder.karte, 0, 0, w, h);
    this.ferne.setze(s < .9 ? bilder.karte : null, -b.b * .2, 0, b.b * 1.4, b.h * 1.4); this.sonnenhof.position.set(w * .87, h * .03); this.sonnenhof.scale.set(w / 128 * (.8 + Math.sin(t * .8) * .03)); this.sonnenhof.alpha = .42; this.staub(w, h, dt);
    this.lampen.forEach(function (l, i) { var p = selbst.LAMPEN[i], f = .9 + Math.sin(t * (7 + i) + i * 2) * .07 + Math.sin(t * 13.3 + i) * .05; l.position.set(p[0] * w, p[1] * h); l.scale.set(p[2] * w / 340 * (.42 + n0 * .22) * f); l.alpha = (.34 + n0 * .2) * f; });
    if (this.teile(b)) { this.rotor.position.set(this.WINDRAD[0] * w, this.WINDRAD[1] * h); this.rotor.scale.set(w / 340 * .24); this.rotor.rotation = t * 1.3 + Math.sin(t * .6) * .4; }
    this.geier.forEach(function (v) { var r = t * .32 + v.i * 2.6, x = w * (.42 + v.i * .1) + Math.cos(r) * w * .13, y = h * .065 + Math.sin(r) * h * .025, a = Math.sin(t * 5 + v.i) * .25 * (Math.sin(t * .8 + v.i) > .2 ? 1 : .2); [[v.l, -1], [v.r, 1]].forEach(function (f) { f[0].position.set(x + f[1] * 3.4, y - Math.abs(a) * 2); f[0].rotation = f[1] * (a - .2); f[0].scale.set(.075 * -f[1], .3); }); });
    // Steppenläufer rollt vor der Stadt über die Hochebene
    var b1 = (t * .055) % 1.5, bx = (b1 - .15) * w, by = h * .272 - Math.abs(Math.sin(t * 3.1)) * 8; this.busch.position.set(bx, by); this.busch.rotation = t * 4.4; this.busch.scale.set(.16 * w / 340); if (b1 < 1.2 && b.takt("busch", .3)) b.teilchen({ bild: "wolke", x: bx - 5, y: h * .282, vx: -8, vy: -5, von: .03, bis: .11, dauer: .7, alpha: .5, farbe: 0xe8b878 });
    // Läufer auf der Karte: Staubfahne und Kamera
    var n = 0, mx = 0, my = 0, x0 = w, x1 = 0; b.akteure.forEach(function (k) { if (!k.key.indexOf("nah") || k.pose !== "laufen") return; n++; x0 = Math.min(x0, k.x); x1 = Math.max(x1, k.x); mx += k.x; my += k.y - k.gross / 2; }); if (!offen) b.tritte(0xe8b878, 8);
    if (offen) b.blick(1); else if (n && wach) b.blick(b.klemme(w / (x1 - x0 + 110), 1, 1.4), (x0 + x1) / 2, my / n); else b.blick(1);
    if (this.muenzen && t - this.muenzen < 1.6 && b.takt("muenze", .05)) b.teilchen({ bild: this.textur.muenze, x: b.zufall(.12, .88) * w, y: -12, vx: b.zufall(-20, 20), vy: b.zufall(40, 120), g: 460, von: b.zufall(.17, .27), flattern: b.zufall(9, 16), dauer: 1.8, halten: .75, boden: h * b.zufall(.55, .95) });
    if (offen) {
      var r = kino.getBoundingClientRect(), wo = function (x, y) { return [(x - b.rahmen.left - b.basis.x) / s, (y - b.rahmen.top - b.basis.y) / s]; }, o = wo(r.left, r.top), x = o[0], y = o[1], kb = r.width / s, kh = r.height / s;
      // Das Gelände läuft mit, solange der Gejagte läuft, und bremst mit ihm
      var ziel = this.nah(b, "ziel"), rennt = !ziel || ziel.pose === "laufen" || b.phase === "reaktion"; this.fahrt += ((rennt ? 1 : 0) - this.fahrt) * Math.min(1, dt * (rennt ? 5 : 9)); if (!this.kinoZeit) this.fahrt = 1; this.kinoZeit = (this.kinoZeit || 0) + dt; this.strecke = (this.strecke || 0) + dt * this.fahrt;
      var u = kb / kh / 3, lauf = Math.min(1 - u, .02 + this.strecke * .1); this.kino.schleier(0, 0, .03 * n0, 1.06 - .1 * n0); this.kino.setze(b.a.kulisse, x, y, kb, kh, false, 0, [lauf, .02, u, .96]); this.kino.mass = "";
      (this.requisiten || []).forEach(function (q) { var bahn = 2.4, p = ((q.x - selbst.strecke * q.v * 1.15) % bahn + bahn) % bahn; q.s.visible = true; q.s.position.set(x + (p - .35) * kb, y + q.y * kh); q.s.scale.set(q.g / s * (q.vorn ? .9 : 1)); });
      this.striche.forEach(function (q) { var p = ((q.p - selbst.strecke * (1.1 + q.t)) % 1.3 + 1.3) % 1.3; q.visible = true; q.zIndex = 5500; q.position.set(x + (p - .15) * kb, y + q.t * kh); q.scale.set(.6 / s * (.3 + selbst.fahrt), .22 / s); q.alpha = .3 * selbst.fahrt + .06; });
      b.akteure.forEach(function (k) { if (k.key.indexOf("nah") || k.pose !== "laufen" || !b.takt("nah" + k.key, .045)) return; b.teilchen({ bild: "wolke", x: k.x - 14 / s, y: k.y - 2 / s, vx: -b.zufall(90, 200) / s, vy: -b.zufall(6, 40) / s, zug: 1.2, von: .08 / s, bis: b.zufall(.25, .5) / s, alpha: .65, dauer: .7, farbe: 0xf0c48a }); });
      if (this.fahrt > .5 && b.takt("wind", .06)) b.teilchen({ bild: "strich", x: x + kb * 1.05, y: y + kh * b.zufall(.1, .85), vx: -b.zufall(500, 800) / s, vy: 0, von: b.zufall(.15, .4) / s, alpha: .35, dauer: .6, farbe: 0xffedc4, licht: true, lang: true });
      this.lasso(b, kino, wo, s);
    } else if (this.kinoZeit !== 0) { this.kinoZeit = this.strecke = 0; this.kino.setze(null); this.zeichneSeil(b, null); (this.requisiten || []).forEach(function (q) { q.s.visible = false; }); this.striche.forEach(function (q) { q.visible = false; }); }
  }
};
