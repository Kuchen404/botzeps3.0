/* Regie für die Tickende Bombe: dunkler Ring, die Lunte ist die Lichtquelle, und am Ende knallt es richtig. */
var bombenRegie = {
  sonne: [0, -.8, .6, 0], sonnenfarbe: [.42, .42, .5], umgebung: [.52, .54, .7], rand: [1, .66, .3, .9], jubelhoehe: .12,
  phase: function (arena) { return arena.closest(".bomben-szene").getAttribute("data-bombenphase"); },
  wach: function (a, arena) { return arena.closest(".bomben-szene").getAttribute("data-rueckblick") === "true"; },
  figuren: function (arena) { return Array.from(arena.querySelectorAll(".bomben-akteur"), function (e) { return { key: e.classList.contains("bomben-links") ? "links" : e.classList.contains("bomben-rechts") ? "rechts" : "zentrum", el: e.querySelector(".ms-avatar"), netz: [4, 10], teiler: 2 }; }); },
  bau: function (b) { this.ring = b.flaeche([0, 0, .1, .8]); this.ring.schleier(.0, .012, .03, .6); this.kegel = b.kegel([0x9fc0ff, 0xffe2b0, 0x9fc0ff], .07); this.staub = b.schweben(16, 0xffd9a0, .22); this.glut = b.sprite("schein", b.ebenen.hinten, { farbe: 0xff8a2e, licht: true }); this.fuss = b.sprite("schatten", b.ebenen.schatten); this.schwarz = 0; this.ort = null; },
  bereit: function (b) { return !!b.quelle(b.a.kulisse); },
  /** Wo Bombe und Lunte gerade sind; null, solange keine da ist. */
  bombe: function (b) {
    var e = b.arena.querySelector(".bomben-kugel"), f = e && !e.hidden && e.querySelector(".bomben-funke"); if (!f || getComputedStyle(e).opacity < .1) return null; var r = e.getBoundingClientRect(), g = f.getBoundingClientRect(); if (!r.width) return null;
    return { x: r.left + r.width / 2 - b.rahmen.left, y: r.top + r.height * .6 - b.rahmen.top, fx: g.left + g.width / 2 - b.rahmen.left, fy: g.top + g.height / 2 - b.rahmen.top };
  },
  lichter: function (b) { var o = this.ort, ernst = b.phase === "zuendung" ? 2.2 : 1; return [{ x: b.b * .5, y: 6, z: 90, w: 170, f: [1, .9, .75], s: .55 }].concat(o ? [{ x: o.fx, y: o.fy, z: 34, w: 105, f: [1, .56, .2], s: ernst * (1.05 + Math.sin(b.zeit * 23) * .16 + Math.sin(b.zeit * 37) * .12) }] : []); },
  wechsel: function (b, phase) {
    var o = this.ort || { x: b.b / 2, y: b.h * .55 };
    if (phase === "fangen") { b.welle(o.x, o.y, .9, 0xffd98a); b.funken(o.x, o.y, 10, 200, [0xffd66b, 0xffffff]); var naechster = null; b.akteure.forEach(function (k) { if (!naechster || Math.abs(k.x - o.x) < Math.abs(naechster.x - o.x)) naechster = k; }); if (naechster) { naechster.q.v = -3; b.staub(naechster.x, naechster.y, 5, .8); } }
    if (phase === "explosion") {
      var x = b.b / 2, y = b.h * .52, i; b.einschlag(x, y, 2.2, 0xff9a3c); b.ruck = 14; b.blitz(x, y, [1, .6, .25], 4, 260); b.welle(x, y, 4.5, 0xffe1a0); b.welle(x, b.h * .78, 4, 0xffffff, true); this.schwarz = 1;
      for (i = 0; i < 26; i++) { var a = b.zufall(0, 6.28), v = b.zufall(40, 210); b.teilchen({ bild: "schein", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, zug: 3, von: b.zufall(.3, .7), bis: .1, dauer: b.zufall(.35, .7), farbe: [0xffe27a, 0xff9a3c, 0xff5a1f][i % 3], licht: true }); }
      for (i = 0; i < 30; i++) { a = b.zufall(0, 6.28); v = b.zufall(50, 190); b.teilchen({ bild: "wolke", x: x + Math.cos(a) * 12, y: y + Math.sin(a) * 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - 36, zug: 2.6, von: .15, bis: b.zufall(.55, 1.15), alpha: .85, dauer: b.zufall(.9, 1.9), warte: b.zufall(0, .12), vw: b.zufall(-1, 1), farbe: [0x4a4340, 0x6d625a, 0x2e2a2c][i % 3] }); }
      for (i = 0; i < 14; i++) b.teilchen({ bild: b.P.Texture.WHITE, x: x, y: y, vx: b.zufall(-300, 300), vy: -b.zufall(120, 380), g: 900, von: 1, sx: b.zufall(3, 7), sy: b.zufall(3, 6), vw: b.zufall(-14, 14), dauer: 1.4, halten: .8, farbe: 0x2b2a33, boden: b.h * .8 });
      b.akteure.forEach(function (k) { k.q.v = -7; k.blitz = 1; k.blitzFarbe = [1, .85, .55]; });
    }
  },
  bild: function (b, dt, wach) {
    var w = b.b, h = b.h, o = this.ort = this.bombe(b), t = b.zeit; this.ring.setze(b.a.kulisse, 0, -w * .28, w, Math.max(w * 1.25, h + w * .3), true); this.kegel(w, h); this.staub(w, h * .85, dt); b.tritte(0xd6c9a8, 50);
    this.schwarz *= Math.exp(-dt * .35); b.akteure.forEach(function (k) { if (k.pose === "ko" && b.takt("qualm", .16)) b.teilchen({ bild: "wolke", x: k.x + b.zufall(-24, 24), y: k.y - b.zufall(8, 60), vx: b.zufall(-6, 6), vy: -b.zufall(16, 34), von: .05, bis: b.zufall(.2, .4), alpha: .45, ein: 4, dauer: 1.6, farbe: 0x6b6462 }); });
    this.glut.visible = this.fuss.visible = !!o; if (!o) return; var puls = .5 + .5 * Math.sin(t * (b.phase === "zuendung" ? 26 : 7)); this.glut.position.set(o.x, o.y); this.glut.scale.set(1 + puls * .25); this.glut.alpha = .28 + puls * .22; var hoch = b.klemme((h * .8 - o.y) / (h * .8), 0, 1); this.fuss.position.set(o.x, h * .8); this.fuss.scale.set(.5 * (1 - hoch * .6), .12 * (1 - hoch * .6)); this.fuss.alpha = .8 * (1 - hoch * .7);
    if (b.takt("lunte", .035)) b.teilchen({ bild: "strich", x: o.fx, y: o.fy, vx: b.zufall(-90, 90), vy: -b.zufall(10, 130), g: 320, von: b.zufall(.08, .2), bis: .03, dauer: b.zufall(.2, .45), farbe: [0xffe27a, 0xffffff, 0xff9a3c][Math.random() * 3 | 0], licht: true, lang: true });
    if (b.takt("lunterauch", .14)) b.teilchen({ bild: "wolke", x: o.fx, y: o.fy - 4, vx: b.zufall(-5, 8), vy: -b.zufall(14, 30), von: .04, bis: .2, alpha: .3, ein: 6, dauer: 1.1, farbe: 0xcfd4da });
    if (b.phase === "flug") b.teilchen({ bild: "schein", x: o.x, y: o.y, von: .42, bis: .05, dauer: .32, alpha: .5, farbe: 0xffa53d, licht: true, ebene: b.ebenen.hinten });
  }
};
