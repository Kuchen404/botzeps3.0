/* Regie für die Kopfgeldjagd: gemalte Wüstenkarte unter der Canyon-Kulisse, Hitzestaub, rollende Büsche, Nahaufnahme. */
var kopfgeldRegie = {
  sonne: [.6, -.6, .55, 0], sonnenfarbe: [.62, .46, .28], umgebung: [.76, .7, .72], rand: [1, .72, .36, .9], jubelhoehe: .16,
  bezug: function (arena) { return arena.querySelector(".kg-buehne"); },
  kamera: function (arena) { return Array.from(arena.querySelectorAll(".kg-dekor,.kg-buehne")); },
  phase: function (arena) { return arena.closest(".ms-kopfgeld").getAttribute("data-kopfphase"); },
  wach: function (a, arena) { var p = arena.closest(".ms-kopfgeld"); return p.getAttribute("data-rueckblick") === "true" || !/^(ende|bereit)$/.test(p.getAttribute("data-kopfphase")); },
  figuren: function (arena) {
    var liste = Array.from(arena.querySelectorAll(".kg-buehne .kg-akteur"), function (e) { return { key: "k" + e.dataset.id, el: e.querySelector(".ms-avatar"), ich: e.dataset.ich === "true", vorne: e.classList.contains("kg-gejagter") ? 1 : 0 }; });
    arena.querySelectorAll(".kg-kino:not([hidden]) .kg-kino-person").forEach(function (e) { liste.push({ key: "nah" + e.dataset.id, el: e.querySelector(".ms-avatar"), vorne: 9000, ohneSchatten: true, netz: [4, 10], teiler: 2 }); }); return liste;
  },
  bau: function (b) {
    this.karte = b.flaeche([.22, 0, 0, .35]); this.ferne = b.flaeche([.2, 0, 0, .7], b.fern); this.ferne.schleier(.05, .02, .02, .45); this.kino = b.flaeche([.1, 0, .1, .4], b.ebenen.figuren); this.kino.z = 5000; this.sonnenhof = b.sprite("schein", b.ebenen.hinten, { farbe: 0xffc070, licht: true }); this.staub = b.schweben(18, 0xffe2b0, .25);
    this.busch = b.sprite(this.gestruepp(b), b.ebenen.vorne); this.geier = [0, 1].map(function (i) { return { l: b.sprite("strich", b.ebenen.vorne, { farbe: 0x3b2430 }), r: b.sprite("strich", b.ebenen.vorne, { farbe: 0x3b2430 }), i: i }; });
  },
  gestruepp: function (b) { b.malerei("busch", 96, 96, function (g) { g.strokeStyle = "#7a5226"; g.lineWidth = 3; for (var i = 0; i < 26; i++) { var a = i * 2.4, r = 16 + i % 5 * 6; g.strokeStyle = i % 3 ? "#7a5226" : "#b98a4a"; g.beginPath(); g.ellipse(48 + Math.cos(a) * 9, 48 + Math.sin(a) * 9, r, r * .55, a, 0, 5); g.stroke(); } }); return new b.P.Texture({ source: b.quelle("busch").quelle }); },
  /** Sandboden mit ausgetretenem Pfad, Steinen und Kakteen; oben läuft die gemalte Canyon-Landschaft weich hinein. */
  male: function (b) {
    var q = b.quelle(b.a.kulisse); if (!q) return null; var zufallszahl = 7, z = function () { zufallszahl = zufallszahl * 16807 % 2147483647; return zufallszahl / 2147483647; };
    return b.malerei("wueste", 800, 840, function (g) {
      g.scale(2, 2); var v = g.createLinearGradient(0, 90, 0, 420), i, x, y; v.addColorStop(0, "#e9ab60"); v.addColorStop(.5, "#d9934e"); v.addColorStop(1, "#b96f3c"); g.fillStyle = v; g.fillRect(0, 0, 400, 420);
      for (i = 0; i < 900; i++) { g.fillStyle = z() < .5 ? "rgba(255,226,160,.16)" : "rgba(110,54,28,.13)"; g.beginPath(); g.ellipse(z() * 400, 90 + z() * 330, 1 + z() * 9, .6 + z() * 1.8, 0, 0, 7); g.fill(); }
      // Pfad: Schattenkante, festgetretener Sand, Spurrillen
      var weg = new Path2D("M48 134.4H344V218.4H56V302.4H344V386.4H60"); g.lineCap = g.lineJoin = "round"; [["rgba(92,44,24,.5)", 62, 3], ["#a9693a", 58, 0], ["#f0c481", 53, -1], ["#f6d79c", 38, -2]].forEach(function (s) { g.save(); g.translate(0, s[2]); g.strokeStyle = s[0]; g.lineWidth = s[1]; g.stroke(weg); g.restore(); });
      g.strokeStyle = "rgba(170,112,60,.4)"; g.lineWidth = 3; g.setLineDash([14, 9, 5, 12]); [-9, 9].forEach(function (d) { g.save(); g.translate(d * .3, d); g.stroke(weg); g.restore(); }); g.setLineDash([]);
      function stein(x, y, r) { g.fillStyle = "rgba(80,36,24,.4)"; g.beginPath(); g.ellipse(x + 2, y + r * .5, r * 1.25, r * .5, 0, 0, 7); g.fill(); g.fillStyle = "#8f4a30"; g.beginPath(); g.moveTo(x - r, y + r * .5); g.lineTo(x - r * .7, y - r * .4); g.lineTo(x + r * .1, y - r * .8); g.lineTo(x + r * .9, y - r * .1); g.lineTo(x + r, y + r * .5); g.fill(); g.fillStyle = "#d58a52"; g.beginPath(); g.moveTo(x - r * .1, y); g.lineTo(x + r * .1, y - r * .8); g.lineTo(x + r * .9, y - r * .1); g.fill(); }
      [[14, 178, 6], [388, 176, 9], [380, 262, 6], [18, 346, 9], [200, 176, 5], [120, 261, 5], [265, 260, 7], [300, 345, 5], [92, 345, 6], [390, 398, 10], [12, 262, 5], [30, 412, 5]].forEach(function (s) { stein(s[0], s[1], s[2]); });
      function kaktus(x, y, r) { g.fillStyle = "rgba(80,36,24,.4)"; g.beginPath(); g.ellipse(x + 5 * r, y, 12 * r, 3 * r, 0, 0, 7); g.fill(); [["#2f4a34", 8, 0], ["#5f8a4a", 5.5, 0], ["#8fb35c", 1.6, 1.4]].forEach(function (f) { g.strokeStyle = f[0]; g.lineWidth = f[1] * r; g.beginPath(); g.moveTo(x + f[2], y); g.lineTo(x + f[2], y - 30 * r); g.moveTo(x + f[2], y - 11 * r); g.lineTo(x - 10 * r + f[2], y - 11 * r); g.lineTo(x - 10 * r + f[2], y - 21 * r); g.moveTo(x + f[2], y - 15 * r); g.lineTo(x + 10 * r + f[2], y - 15 * r); g.lineTo(x + 10 * r + f[2], y - 25 * r); g.stroke(); }); }
      kaktus(16, 312, 1); kaktus(385, 250, 1.1); kaktus(190, 266, .7); kaktus(382, 338, .8); kaktus(14, 214, .7);
      // Canyon als Horizont, unten ausgeblendet
      var c = document.createElement("canvas"), k = c.getContext("2d"); c.width = 800; c.height = 268; k.drawImage(q.bild, 40, 0, 880, 295, 0, 0, 800, 268); k.globalCompositeOperation = "destination-in"; v = k.createLinearGradient(0, 185, 0, 262); v.addColorStop(0, "#000"); v.addColorStop(1, "transparent"); k.fillStyle = v; k.fillRect(0, 0, 800, 268); g.drawImage(c, 0, 0, 400, 118);
    });
  },
  bereit: function (b) { return !!this.male(b); },
  lichter: function (b) { return [{ x: b.wb * .83, y: 14, z: 70, w: b.wb * .6, f: [1, .7, .38], s: .5 }]; },
  wechsel: function (b, phase) {
    var jaeger = null, ziel = null; b.akteure.forEach(function (k) { if (k.key.indexOf("nah") === 0) { if (jaeger && k.x > jaeger.x) ziel = k; else { ziel = jaeger; jaeger = k; } } });
    var s = b.basis.s;
    if (phase === "lassowurf" && jaeger) { b.staub(jaeger.x, jaeger.y, 6, 1 / s, 0xe8b878); jaeger.q.v = -3; }
    if (phase === "reaktion" && ziel) { ziel.q.v = 5; b.staub(ziel.x, ziel.y, 10, 1.2 / s, 0xe8b878); b.welle(ziel.x, ziel.y - ziel.gross * .5, .9 / s, 0xffe6a0); b.ruck = 3; }
    if (phase === "kassieren") { this.muenzen = b.zeit; b.ruck = 4; } if (phase === "entkommen") b.akteure.forEach(function (k) { b.staub(k.x, k.y, 6, .6, 0xe8b878); }); if (phase === "auftritt") { b.kam.z.w = 1.15; b.blick(1); }
  },
  pose: function (b, k, neu, alt) { if (alt === "laufen" && k.key.indexOf("nah")) b.staub(k.x, k.y, 4, k.gross / 90, 0xe8b878); if (neu === "jubel") b.konfetti(k.x, k.y - k.gross, 22, 200); },
  bild: function (b, dt, wach) {
    var w = b.wb, h = b.wh, t = b.zeit, s = b.basis.s, karte = this.male(b), kino = b.arena.querySelector(".kg-kino"), offen = kino && !kino.hidden && kino.firstChild; this.karte.setze(karte, 0, 0, w, h);
    this.ferne.setze(s < .9 ? karte : null, -b.b * .2, 0, b.b * 1.4, b.h * 1.4); this.sonnenhof.position.set(w * .84, h * .03); this.sonnenhof.scale.set(w / 128 * (.8 + Math.sin(t * .8) * .03)); this.sonnenhof.alpha = .5; this.staub(w, h, dt);
    this.geier.forEach(function (v) { var r = t * .32 + v.i * 2.6, x = w * (.42 + v.i * .1) + Math.cos(r) * w * .13, y = h * .075 + Math.sin(r) * h * .025, a = Math.sin(t * 5 + v.i) * .25 * (Math.sin(t * .8 + v.i) > .2 ? 1 : .2); [[v.l, -1], [v.r, 1]].forEach(function (f) { f[0].position.set(x + f[1] * 3.4, y - Math.abs(a) * 2); f[0].rotation = f[1] * (a - .2); f[0].scale.set(.075 * -f[1], .3); }); });
    var b1 = (t * .055) % 1.5, bx = (b1 - .15) * w, by = h * .418 - Math.abs(Math.sin(t * 3.1)) * 9; this.busch.position.set(bx, by); this.busch.rotation = t * 4.4; this.busch.scale.set(.19 * w / 340); if (b1 < 1.2 && b.takt("busch", .3)) b.teilchen({ bild: "wolke", x: bx - 5, y: h * .43, vx: -8, vy: -5, von: .03, bis: .12, dauer: .7, alpha: .5, farbe: 0xe8b878 });
    // Läufer auf der Karte: Staubfahne und Kamera
    var n = 0, mx = 0, my = 0, x0 = w, x1 = 0; b.akteure.forEach(function (k) { if (!k.key.indexOf("nah") || k.pose !== "laufen") return; n++; x0 = Math.min(x0, k.x); x1 = Math.max(x1, k.x); mx += k.x; my += k.y - k.gross / 2; }); if (!offen) b.tritte(0xe8b878, 8);
    if (offen) b.blick(1); else if (n && wach) b.blick(b.klemme(w / (x1 - x0 + 110), 1, 1.32), (x0 + x1) / 2, my / n); else b.blick(1);
    if (this.muenzen && t - this.muenzen < 1.8 && b.takt("muenze", .05)) b.teilchen({ bild: "punkt", x: b.zufall(.12, .88) * w, y: -8, vx: b.zufall(-20, 20), vy: b.zufall(40, 120), g: 460, von: b.zufall(.17, .25), flattern: b.zufall(9, 16), dauer: 1.8, halten: .75, farbe: Math.random() < .5 ? 0xffd23f : 0xffa82e, boden: h * b.zufall(.55, .95) });
    if (offen) {
      var r = kino.getBoundingClientRect(), x = (r.left - b.rahmen.left - b.basis.x) / s, y = (r.top - b.rahmen.top - b.basis.y) / s, kb = r.width / s, kh = r.height / s, zug = this.kinoZeit = (this.kinoZeit || 0) + dt; this.kino.schleier(0, 0, 0, 1.03);
      // Kachel aus der Landschaft, die während der Jagd vorbeizieht
      var u = kb / kh / 3, lauf = Math.min(1 - u, .02 + zug * .13); this.kino.setze(b.a.kulisse, x, y, kb, kh, false, 0, [lauf, .02, u, .96]); this.kino.mass = "";
      b.akteure.forEach(function (k) { if (k.key.indexOf("nah") || k.pose !== "laufen" || !b.takt("nah" + k.key, .045)) return; b.teilchen({ bild: "wolke", x: k.x - 14 / s, y: k.y - 2 / s, vx: -b.zufall(90, 200) / s, vy: -b.zufall(6, 40) / s, zug: 1.2, von: .08 / s, bis: b.zufall(.25, .5) / s, alpha: .65, dauer: .7, farbe: 0xf0c48a }); });
      if (b.phase !== "reaktion" && b.takt("wind", .06)) b.teilchen({ bild: "strich", x: x + kb * 1.05, y: y + kh * b.zufall(.1, .85), vx: -b.zufall(500, 800) / s, vy: 0, von: b.zufall(.15, .4) / s, alpha: .35, dauer: .6, farbe: 0xffedc4, licht: true, lang: true });
    } else { this.kinoZeit = 0; this.kino.setze(null); }
  }
};
