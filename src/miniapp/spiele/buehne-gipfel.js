/* Regie für den Gipfelsturm auf der WebGL-Bühne: Wetter, Licht und Lagerfeuer rund um den gemalten Berg. */
var gipfelRegie = {
  sonne: [-.75, -.45, .62, 0], sonnenfarbe: [.62, .5, .34], umgebung: [.74, .76, .86], rand: [1, .74, .42, .85], jubelhoehe: .16,
  SONNE: [.23, .222], FEUER: [.672, .945], FAHNE: [.713, .05],
  bezug: function (arena) { return arena.querySelector(".gp-landschaft"); },
  kamera: function (arena) { return [arena.querySelector(".gp-welt")]; },
  phase: function (arena) { return arena.closest(".ms-gipfel").getAttribute("data-bergphase"); },
  wach: function (a, arena) { return arena.closest(".ms-gipfel").getAttribute("data-rueckblick") === "true"; },
  figuren: function (arena) {
    var liste = Array.from(arena.querySelectorAll(".gp-laeufer"), function (e) { return { key: "f" + e.dataset.id, el: e.querySelector(".ms-avatar"), ich: e.dataset.ich === "true", oben: e.dataset.oben === "true", vorne: e.dataset.ich === "true" ? 2 : 0 }; });
    var held = arena.querySelector(".gp-kino:not([hidden]) .gp-held"); if (held) liste.push({ key: "held", el: held.querySelector(".ms-avatar"), vorne: 9000, ohneSchatten: true });
    return liste;
  },
  bau: function (b) {
    var e = b.ebenen; this.ferne = b.flaeche([.3, 0, 0, .8], b.fern); this.ferne.schleier(.03, .05, .1, .42); this.berg = b.flaeche([.24, 1, .22, .3]); this.berg.schleier(.012, .008, 0, 1.17); this.kino = b.flaeche([.18, .6, .1, .5], e.figuren); this.kino.z = 5000;
    // Strahlen und Hof der Abendsonne
    this.strahlen = [0, 1, 2, 3, 4, 5].map(function (i) { return b.sprite("strich", e.hinten, { farbe: 0xffc27a, licht: true, alpha: .1 }); }); this.hof = b.sprite("schein", e.hinten, { farbe: 0xffa35c, licht: true });
    this.wolken = [[.1, .33, .5, .55, 5], [.82, .43, .42, .5, -4], [.02, .66, .62, .7, 7], [.95, .75, .55, .6, -6], [.45, .985, .8, .45, 4], [.1, .96, .7, .55, 6], [.66, .1, .4, .4, 8]].map(function (w, i) { return { s: b.sprite("wolke", i > 2 ? e.vorne : e.hinten, { farbe: i % 2 ? 0xf4f7ff : 0xffeedd }), w: w }; });
    this.voegel = [0, 1, 2, 3].map(function (i) { return { l: b.sprite("strich", e.vorne, { farbe: 0x2b3550 }), r: b.sprite("strich", e.vorne, { farbe: 0x2b3550 }), i: i }; });
    this.flocken = Array.from({ length: 34 }, function (_, i) { return { s: b.sprite(i % 4 ? "punkt" : "flocke", e.vorne, { alpha: .8 }), x: Math.random(), y: Math.random(), v: b.zufall(.03, .07), g: b.zufall(.05, .1), p: b.zufall(0, 6) }; });
    this.glut = b.sprite("schein", e.hinten, { farbe: 0xff8a2e, licht: true }); this.scheite = [-.5, .5].map(function (w) { var s = b.sprite(b.P.Texture.WHITE, e.hinten, { farbe: 0x5a3420 }); s.rotation = w; return s; });
    // Gipfelfahne aus Streifen, damit das Tuch im Wind wellt
    this.mast = b.sprite(b.P.Texture.WHITE, e.hinten, { farbe: 0x2c3a48 }); this.tuch = Array.from({ length: 9 }, function (_, i) { return b.sprite(b.P.Texture.WHITE, e.hinten, { farbe: i % 2 ? 0xe5484a : 0xf05c52 }); });
  },
  bereit: function (b) { return !!b.quelle(b.a.bergBilder && b.a.bergBilder.panorama); },
  lichter: function (b) {
    var w = b.wb, h = b.wh, f = .85 + Math.sin(b.zeit * 9) * .08 + Math.sin(b.zeit * 14.7) * .07;
    return [{ x: this.FEUER[0] * w, y: this.FEUER[1] * h, z: 26, w: w * .15, f: [1, .55, .2], s: 1.15 * f }, { x: this.SONNE[0] * w, y: this.SONNE[1] * h, z: 80, w: w * .4, f: [1, .62, .36], s: .55 + Math.sin(b.zeit * .7) * .05 }];
  },
  wechsel: function (b, phase) {
    if (phase === "ende" || phase === "laden") b.blick(1);
    if (phase === "auftritt") { b.kam.z.w = 1.25; b.kam.x.w = b.b * .5; b.kam.y.w = b.h * .85; b.blick(1); }
    if (phase === "ankunft" || phase === "abschluss") {
      this.feiern = !!b.arena.querySelector(".gp-grosse-fahne") || phase === "ankunft"; // sobald die Heldin im Bild steht
    } else this.feiern = false;
  },
  pose: function (b, akteur, neu, alt) { if (neu === "jubel" && akteur.key !== "held") { b.konfetti(akteur.x, akteur.y - akteur.gross, 18, 170); b.welle(akteur.x, akteur.y, .5, 0xffe08a, true); } if (alt === "laufen" || alt === "steigen") b.staub(akteur.x, akteur.y, 3, .5); },
  bild: function (b, dt, wach) {
    var w = b.wb, h = b.wh, t = b.zeit, selbst = this, bilder = b.a.bergBilder || {}, kino = b.arena.querySelector(".gp-kino"), offen = kino && !kino.hidden, feuerX = this.FEUER[0] * w, feuerY = this.FEUER[1] * h;
    this.berg.setze(bilder.panorama, 0, 0, w, h);
    this.ferne.setze(b.basis.s < .98 ? bilder.panorama : null, -b.b * .15, 0, b.b * 1.3, b.h * 1.3, true); // füllt den Rand neben der verkleinerten Karte
    var sx = this.SONNE[0] * w, sy = this.SONNE[1] * h; this.hof.position.set(sx, sy); this.hof.scale.set(w / 128 * (.62 + Math.sin(t * .8) * .03)); this.hof.alpha = .5;
    this.strahlen.forEach(function (s, i) { var a = .25 + i * .42 + Math.sin(t * .13 + i) * .12, l = w * (.55 + .12 * Math.sin(t * .4 + i * 2)); s.position.set(sx + Math.cos(a) * l * .5, sy + Math.sin(a) * l * .5); s.rotation = a; s.scale.set(-l / 128, w / 128 * (2.4 + i % 3)); s.alpha = .07 + .04 * Math.sin(t * .6 + i * 1.7); });
    this.wolken.forEach(function (o, i) { var d = o.w, x = d[0] * w + Math.sin(t * .05 * d[4] / 5 + i) * w * .13; o.s.position.set(x, d[1] * h + Math.sin(t * .23 + i * 2) * 3); o.s.scale.set(d[2] * w / 128, d[2] * w / 128 * .36); o.s.alpha = d[3] * (.8 + .2 * Math.sin(t * .3 + i)); });
    this.voegel.forEach(function (v) { var r = (t * .028 + v.i * .055 + Math.floor(v.i / 2) * .02) % 1.4 - .2, x = r * w, y = h * (.16 + v.i * .013) + Math.sin(t * .9 + v.i) * 4 - r * 16, a = Math.sin(t * 9 + v.i * 1.4) * .5; [[v.l, -1], [v.r, 1]].forEach(function (f) { f[0].position.set(x + f[1] * 2.6, y - Math.abs(a) * 2); f[0].rotation = f[1] * (a - .15); f[0].scale.set(.055 * -f[1], .22); }); });
    var hoch = h * .36; this.flocken.forEach(function (f) { f.y += f.v * dt * 4; f.x += (.05 + Math.sin(t * .8 + f.p) * .05) * dt; if (f.y > 1) { f.y = 0; f.x = Math.random(); } if (f.x > 1) f.x -= 1; f.s.position.set(w * (.36 + f.x * .64), f.y * hoch); f.s.scale.set(f.g * w / 340); f.s.alpha = .85 * Math.min(1, f.y * 6) * (1 - b.weich(.7, 1, f.y)); });
    var fx = this.FAHNE[0] * w, fy = this.FAHNE[1] * h, fg = w / 340; this.mast.position.set(fx, fy - 8 * fg); this.mast.width = 1.8 * fg; this.mast.height = 20 * fg;
    this.tuch.forEach(function (s, i) { s.width = 2.3 * fg; s.height = (9 - i * .45) * fg; s.position.set(fx + (1.6 + i * 2) * fg, fy - 13 * fg + Math.sin(t * 7 - i * .75) * i * .28 * fg); });
    // Lagerfeuer
    this.scheite.forEach(function (s, i) { s.width = 13 * fg; s.height = 3 * fg; s.position.set(feuerX, feuerY + 1.5 * fg); }); this.glut.position.set(feuerX, feuerY); this.glut.scale.set((.75 + Math.sin(t * 11) * .07) * fg, .5 * fg); this.glut.alpha = .8;
    if (b.takt("flamme", .05)) b.teilchen({ bild: "schein", x: feuerX + b.zufall(-3, 3) * fg, y: feuerY, vx: b.zufall(-5, 5), vy: -b.zufall(22, 42) * fg, von: .16 * fg, bis: .04, dauer: b.zufall(.35, .6), farbe: [0xffd24a, 0xff8a2e, 0xff5a1f][Math.random() * 3 | 0], licht: true, ebene: b.ebenen.hinten });
    if (b.takt("rauch", .45)) b.teilchen({ bild: "wolke", x: feuerX, y: feuerY - 12 * fg, vx: b.zufall(2, 8), vy: -14 * fg, von: .05 * fg, bis: .22 * fg, dauer: 2.4, alpha: .22, ein: 3, farbe: 0xdfe3ea, ebene: b.ebenen.hinten });
    if (b.takt("glutfunke", .3)) b.teilchen({ bild: "punkt", x: feuerX, y: feuerY - 4, vx: b.zufall(-8, 12), vy: -b.zufall(24, 46), pendel: 12, von: .05 * fg, dauer: 1.3, farbe: 0xffb04a, licht: true });
    // Wer gerade steigt, wirbelt Staub oder Schnee auf, und die Kamera geht mit.
    var n = 0, mx = 0, my = 0; b.akteure.forEach(function (k) {
      if (k.key === "held" || k.pose !== "laufen" && k.pose !== "steigen") return; n++; mx += k.x; my += k.y - k.gross / 2;
      if (Math.hypot(k.vx, k.vy) > 6 && b.takt("tritt" + k.key, .11)) { var schnee = k.y < h * .42, g = k.gross / 60; b.teilchen({ bild: "wolke", x: k.x - Math.sign(k.vx) * 5, y: k.y, vx: -k.vx * .2 + b.zufall(-8, 8), vy: -b.zufall(6, 20), zug: 2, von: .05 * g, bis: b.zufall(.14, .24) * g, alpha: .8, dauer: .6, farbe: schnee ? 0xffffff : 0xe0c088 }); }
    });
    if (offen) b.blick(1); else if (n && b.phase === "aufstieg") b.blick(n > 3 ? 1.15 : 1.42, mx / n, my / n); else if (wach && b.phase !== "auftritt") b.blick(1);
    // Nahaufnahme: eigene Kulisse über der verkleinerten Karte
    var url = offen && kino.querySelector(".gp-kino-kulisse"), r = offen && kino.getBoundingClientRect(), s = b.basis.s;
    if (url) {
      var x = (r.left - b.rahmen.left - b.basis.x) / s, y = (r.top - b.rahmen.top - b.basis.y) / s, kb = r.width / s, kh = r.height / s, zug = Math.min(1, (this.kinoZeit = (this.kinoZeit || 0) + dt) / 1.5); this.kino.schleier(0, 0, 0, 1.06);
      if (this.kino.setze(url.getAttribute("src"), x - kb * .04 * zug, y - kh * .05 * zug, kb * (1.02 + .06 * zug), kh * (1 + .05 * zug), true)) {
        var held = b.akteur("held");
        if (held && held.gross && this.feiern && zug > .1) { this.feiern = false; var hy = held.y - held.gross * .6; b.konfetti(held.x, hy, 52, 300 / s, 1 / s); b.welle(held.x, hy, 1.3 / s, 0xffe08a); b.blitz(held.x, hy, [1, .85, .5], 1.3, 120 / s); b.funken(held.x, hy, 18, 320 / s, [0xffe08a, 0xffffff], 240, 1 / s); b.ruck = 2; }
        if (held && held.pose === "steigen" && b.takt("kinostaub", .09)) b.teilchen({ bild: "wolke", x: held.x + b.zufall(-14, 14) / s, y: held.y - b.zufall(0, 20) / s, vx: b.zufall(-26, 26) / s, vy: 34 / s, von: .08 / s, bis: .3 / s, alpha: .7, dauer: .7, farbe: b.phase === "schnee" ? 0xffffff : 0xc9b79c });
        if (b.takt("kinowind", .05)) b.teilchen({ bild: b.phase === "felswand" ? "strich" : "flocke", x: x + kb * b.zufall(.2, 1.1), y: y + kh * b.zufall(0, .8), vx: -b.zufall(150, 280) / s, vy: b.zufall(20, 70) / s, von: b.zufall(.07, .15) / s, alpha: b.phase === "felswand" ? .25 : .85, dauer: .9, ein: 8, vw: 2 });
      }
    } else { this.kinoZeit = 0; this.kino.setze(null); }
  }
};
