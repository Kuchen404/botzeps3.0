/* Regie für den aufgepumpten Schweinehund (Stufe 2): die Original-Zeichnung als bewegtes Muskelpaket im Ring. */
var schweinehundRegie = {
  sonne: [.35, -.8, .5, 0], sonnenfarbe: [.6, .52, .4], umgebung: [.66, .58, .72], rand: [1, .55, .4, .9], jubelhoehe: .12,
  bezug: function (arena) { return arena.querySelector(".boss-kamera"); },
  kamera: function (arena) { return [arena.querySelector(".boss-kamera")]; },
  phase: function (arena) { return arena.getAttribute("data-kampfphase"); },
  wach: function (b, arena) { return arena.classList.contains("boss-laeuft"); },
  // Der Kontakt steht kurz still, dann bricht alles los.
  tempo: function (b) { return b.arena.classList.contains("boss-hitstop") ? .06 : 1; },
  FUSS: { bereit: .985, treffer: .965, ko: .965 },
  figuren: function (arena, daten) {
    var bild = arena.querySelector(".bossbild"), pose = bild.getAttribute("data-boss-pose") || "bereit";
    var liste = [{ key: "boss", el: bild, netz: [18, 18], teiler: 2, fuss: this.FUSS[pose] || .97, verforme: pose === "bereit" ? this.muskeln : pose === "ko" ? this.schlapp : this.getroffen, schattenBreit: 1.7, vorne: -20 }];
    function kaempfer(e, key, k, vorne) { var f = e.querySelector(".figur, .avatar"); if (f) liste.push({ key: key, el: f, ich: !!(k && k.ich), farbe: k && farbe(k.name), vorne: vorne || 0, froh: !!(k && daten.besiegt && f.dataset.pose === "jubel") }); }
    var reihe = arena.querySelector(".kaempfer"); Array.from(reihe.children).forEach(function (z, i) { if (z._k || z.classList.contains("pennt")) kaempfer(z, "r" + i, z._k); });
    var vorn = arena.querySelector(".boss-angreifer"); if (vorn) kaempfer(vorn, "angreifer", vorn._k, 400);
    return liste;
  },
  bau: function (b) {
    var F = b.F, e = b.ebenen; this.feder = { kopf: new F(0, 120, 7), kopfY: new F(0, 220, 12), armL: new F(0, 110, 7), armR: new F(0, 110, 7), ohr: new F(0, 70, 4.5), brustL: new F(0, 420, 12), brustR: new F(0, 420, 12), rumpf: new F(0, 130, 9), schwanz: new F(0, 90, 4) };
    this.ziel = { kopf: 0, armL: 0, armR: 0 }; this.naechste = 1.4; this.nr = 0; this.lauf = null; this.zittern = 0; this.ko = false;
    this.ring = b.flaeche([.0, 0, .32, .75]); this.ring.schleier(.035, 0, .012, .82);
    this.kegel = [-1, 0, 1].map(function (i) { return { s: b.sprite("strich", e.hinten, { farbe: i ? 0xff9a5c : 0xffe0b0, licht: true }), i: i }; });
    this.aura = b.sprite("schein", e.hinten, { farbe: 0xff3a3a, licht: true }); this.staubkorn = Array.from({ length: 22 }, function () { return { s: b.sprite("punkt", e.vorne, { farbe: 0xffd9a0, licht: true }), x: Math.random(), y: Math.random(), p: b.zufall(0, 6), v: b.zufall(.008, .03) }; });
    this.sterne = [0, 1, 2, 3].map(function () { return b.sprite("funke", e.vorne, { farbe: 0xffe14d }); });
  },
  bereit: function (b) { return !!b.quelle(b.a.buehne.ring); },
  lichter: function (b) {
    var a = b.akteur("boss"), l = [{ x: b.wb * .5, y: 20, z: 90, w: 170, f: [1, .8, .55], s: .62 + Math.sin(b.zeit * 5.1) * .03 }]; if (a && !this.ko) l.push({ x: a.x, y: a.y + 10, z: 40, w: 130, f: [1, .2, .16], s: (.25 + this.wut * .6) * (.8 + Math.sin(b.zeit * 6) * .2) }); return l;
  },
  // ---------- Verformung: x und h in Bildhöhen, Mitte und Füße bei 0 ----------
  muskeln: function (x, h, z) {
    var g = schweinehundRegie, f = g.feder, w = schweinWeich, s = x < 0 ? -1 : 1, ax = Math.abs(x), nx = x, ny = h, t, c, d, px, py;
    function dreh(cx, cy, win) { c = Math.cos(win); d = Math.sin(win); px = nx - cx; py = ny - cy; nx = cx + px * c + py * d; ny = cy - px * d + py * c; }
    // Brust hüpft einzeln, Bauch atmet
    t = Math.exp(-Math.pow((ax - .115) / .085, 2) - Math.pow((h - .555) / .075, 2)); var brust = s < 0 ? f.brustL.w : f.brustR.w; ny += t * brust * .05; nx += t * s * (z.atem * .006 + brust * .012);
    t = Math.exp(-Math.pow(ax / .14, 2) - Math.pow((h - .43) / .1, 2)); nx += t * x * z.atem * .05;
    t = Math.exp(-Math.pow((x - .215) / .045, 2) - Math.pow((h - .335) / .05, 2)); nx += t * f.schwanz.w * .05; ny += t * Math.abs(f.schwanz.w) * .02;
    // Arme um die Schulter, Bizeps schwillt beim Anspannen
    t = w(.2, .3, ax) * w(.4, .52, h); var arm = s < 0 ? f.armL.w : f.armR.w; if (t) { var bi = Math.exp(-Math.pow((ax - .33) / .07, 2) - Math.pow((h - .64) / .06, 2)); ny += bi * Math.max(0, arm) * .09; dreh(s * .2, .6, -s * arm * .34 * t); }
    // Kopf auf dem Hals, die Ohren schwingen nach
    t = w(.6, .7, h) * (1 - w(.215, .275, ax)); if (t) { var o = w(.1, .2, ax) * t; ny += o * f.ohr.w * s * .035; nx += o * f.ohr.w * .02; dreh(0, .63, f.kopf.w * t); ny += f.kopfY.w * t; }
    // Der ganze Rumpf lehnt sich über festen Füßen
    t = w(.12, .75, h); nx += (f.rumpf.w * .12 + z.beuge) * t; ny *= 1 + z.q * .8 + z.atem * .006 * t; nx *= 1 - z.q * .5; if (g.zittern) nx += Math.sin(z.zeit * 70 + h * 20) * .006 * g.zittern * t;
    return [nx, ny];
  },
  getroffen: function (x, h, z) { var g = schweinehundRegie, f = g.feder, t = schweinWeich(.1, .9, h), k = schweinWeich(.55, .7, h) * (1 - schweinWeich(.16, .24, Math.abs(x))), c = f.kopf.w * k; return [x * (1 - z.q * .7) + f.rumpf.w * .16 * t + z.beuge * t + (h - .6) * c + Math.sin(z.zeit * 40 + h * 9) * .004 * t, h * (1 + z.q) - x * c]; },
  schlapp: function (x, h, z) { var t = schweinWeich(.45, .75, h) * (1 - schweinWeich(.2, .32, Math.abs(x))), a = Math.sin(z.zeit * 1.5) * .05, bauch = Math.exp(-Math.pow(x / .2, 2) - Math.pow((h - .35) / .15, 2)) * Math.sin(z.zeit * 1.9); return [x * (1 + bauch * .05 - z.q * .5) + (h - .5) * a * t, h * (1 + z.q) - x * a * t + bauch * .008 + Math.sin(z.zeit * 1.9 - .5) * .006 * t]; },
  // ---------- Ablauf ----------
  wut: 0,
  wechsel: function (b, phase, alt) {
    var a = b.akteur("boss"), f = this.feder; if (!a) return; this.ko = !!b.a.besiegt && phase === "ende"; var g = a.gross / 200;
    if (phase === "laden" || phase === "auftritt") { this.ko = false; b.leere(); b.blick(1); f.armL.w = f.armR.w = -.7; }
    if (phase === "landung") { b.ruck = 13; b.welle(a.x, a.y, 3.4 * g, 0xffc9a0, true); b.staub(a.x, a.y, 24, 2.2 * g, 0xd9a27c); b.blitz(a.x, a.y, [1, .5, .3], 2.2, 200); a.q.v = -5; f.armL.v = f.armR.v = -10; f.ohr.v = 14; f.kopfY.v = -.7; f.brustL.v = -14; f.brustR.v = -14; this.lauf = null; this.naechste = b.zeit + .5; this.nr = 1; }
    if (phase === "vorsturm") { this.ziel.kopf = -.09; this.lauf = null; b.blick(1); var v = b.akteur("angreifer"); if (v) b.staub(v.x, v.y, 4, .7); }
    if (phase === "ausholen") { this.ziel.armL = .35; b.blick(1.14, b.b * .42, b.h * .4); }
    if (phase === "trefferpause") {
      var k = b.arena.querySelector(".trefferfunken"), w = k ? b.klemme((parseFloat(k.style.width) - 48) / 48, 0, 1) : .4, x = a.x - 6 * g, y = a.y - 112 * g; b.einschlag(x, y, .6 + w * 1.2); b.funken(x, y, 6 + w * 10, 300, [0xff9ad0, 0xffd0e4, 0xffffff]);
      a.blitz = .4; a.blitzFarbe = [1, .95, .85]; f.kopf.v = 5 + w * 8; f.rumpf.v = 5 + w * 9; f.ohr.v = 16 + w * 12; a.q.v = 1.4 + w * 2.4; this.wucht = w; b.blick(1.2 + w * .12, b.b * .46, b.h * .38);
      for (var i = 0; i < 5 + w * 6; i++) b.teilchen({ bild: "tropfen", x: x, y: y - 20 * g, vx: b.zufall(-60, 260), vy: -b.zufall(80, 300), g: 720, von: b.zufall(.08, .2), dauer: b.zufall(.5, .9), farbe: 0xbfeaff, halten: .7, lang: true });
    }
    if (phase === "rueckstoss") { b.ruck = Math.max(b.ruck, 5 + (this.wucht || 0) * 9); b.staub(a.x, a.y, 5, 1.1 * g, 0xd9a27c); }
    if (phase === "rueckzug") { b.blick(1); this.ziel.armL = this.ziel.armR = this.ziel.kopf = 0; if (!b.a.besiegt || a.pose === "bereit") { this.lauf = this.nr % 2 ? "bruellen" : "brust"; this.nr++; this.beginn = b.zeit; } }
    if (phase === "finale") { b.ruck = 18; b.einschlag(a.x, a.y - 100 * g, 2.4); b.welle(a.x, a.y - 80 * g, 4 * g, 0xffd98a); b.welle(a.x, a.y, 4 * g, 0xffffff, true); b.staub(a.x, a.y, 30, 2.6 * g, 0xd9a27c); b.konfetti(a.x, a.y - 140 * g, 60, 380); a.blitz = 1; a.q.v = -6; b.blick(1.25, b.b * .5, b.h * .4); }
    if (phase === "ende") { b.blick(1); this.ziel.armL = this.ziel.armR = this.ziel.kopf = 0; this.naechste = b.zeit + 1.6; }
  },
  bild: function (b, dt, wach) {
    var f = this.feder, z = this.ziel, a = b.akteur("boss"), t = b.zeit, w = b.wb, n = Math.max(1, Math.ceil(dt / .012)), selbst = this; if (!a) return;
    var rest = 1 - b.a.schaden / Math.max(1, b.a.lebenspunkte), lp = b.arena.querySelector(".lp > .rest"); if (lp) rest = parseFloat(lp.style.width) / 100; this.wut += (b.klemme(1.15 - rest, 0, 1) - this.wut) * Math.min(1, dt * 3); var g = a.gross / 200, steht = a.pose === "bereit";
    var o = -b.basis.x / b.basis.s, u = -b.basis.y / b.basis.s, h = b.h * 1.25; this.ring.setze(b.a.buehne.ring, o - 14, u - h * .215 - 10, b.b + 28, h + 14, true);
    // Einlagen, solange er steht
    if (steht && !this.lauf && t > this.naechste && (!wach || b.phase === "landung")) { this.lauf = ["brust", "bruellen", "bizeps", "nacken"][this.nr++ % 4]; this.beginn = t; }
    if (this.lauf) {
      var s = t - this.beginn, ende = { brust: 1.5, bruellen: 1.25, bizeps: 1.7, nacken: 1.4 }[this.lauf]; z.armL = z.armR = z.kopf = 0; this.zittern = 0;
      if (this.lauf === "brust") { if (b.takt("brust", .17)) { this.seite = !this.seite; f[this.seite ? "brustL" : "brustR"].v = 17; } z.armL = z.armR = .2; }
      else if (this.lauf === "bizeps") { var an = s < .3 ? -.5 : 1; z.armL = z.armR = an; this.zittern = s > .5 && s < 1.3 ? 1 : 0; if (s > .42 && !this.blinkte) { this.blinkte = true; [-1, 1].forEach(function (r) { b.teilchen({ bild: "funke", x: a.x + r * 82 * g, y: a.y - 146 * g, von: .1, bis: .5 * g, vw: 3, dauer: .5, licht: true }); }); b.ruck = 1.6; } }
      else if (this.lauf === "nacken") z.kopf = s < .55 ? -.2 : s < 1.1 ? .2 : 0;
      else { // Brüllen: Druckwellen aus dem Maul
        z.armL = z.armR = s < .25 ? .5 : -.45; z.kopf = -.04; f.kopfY.z = s < .25 ? -.02 : .018; if (s > .25 && s < 1) { this.zittern = 1; f.ohr.v += Math.sin(t * 45) * 3; b.ruck = Math.max(b.ruck, 2.6); if (b.takt("bruell", .13)) b.teilchen({ bild: "ring", x: a.x, y: a.y - 148 * g, von: .2, bis: 2.2 * g, dauer: .45, alpha: .35, farbe: 0xffc0a8, licht: true }); }
      }
      if (s > ende) { this.lauf = null; this.blinkte = false; this.zittern = 0; z.armL = z.armR = z.kopf = f.kopfY.z = 0; this.naechste = t + b.zufall(1.6, 3.2); }
    } else this.zittern = 0;
    f.kopf.z = z.kopf + Math.sin(t * 1.3) * .03; f.armL.z = z.armL + Math.sin(t * 2.5) * .06; f.armR.z = z.armR + Math.sin(t * 2.5 + .4) * .06; f.ohr.z = -f.kopf.v * .22 - f.rumpf.v * .1 + Math.sin(t * 1.9) * .12; f.schwanz.z = Math.sin(t * 7) * .7; f.rumpf.z = Math.sin(t * 1.25) * .1;
    Object.keys(f).forEach(function (k) { for (var i = 0; i < n; i++) f[k].schritt(dt / n); f[k].w = b.klemme(f[k].w, -1.4, 1.4); });
    // Scheinwerfer, Wutglühen, Dampf aus der Nase
    this.kegel.forEach(function (k) { var l = b.b * 1.15, win = Math.PI / 2 + k.i * -.42 + Math.sin(t * .5 + k.i * 2) * .1; k.s.position.set(w / 2 + k.i * w * .42 + Math.cos(win) * l / 2, -30 + Math.sin(win) * l / 2); k.s.rotation = win; k.s.scale.set(-l / 128, 7); k.s.alpha = .11 + .02 * Math.sin(t * 3 + k.i); });
    this.aura.position.set(a.x, a.y - 95 * g); this.aura.scale.set((2.5 + Math.sin(t * 5) * .1) * g); this.aura.alpha = this.ko ? 0 : a.deckung * (.12 + this.wut * .4);
    if (steht && a.deckung > .9 && b.takt("dampf", 1.25 - this.wut * .75)) [-1, 1].forEach(function (r) { for (var i = 0; i < 4; i++) b.teilchen({ bild: "wolke", x: a.x + r * 16 * g, y: a.y - 149 * g, vx: r * b.zufall(55, 110), vy: b.zufall(4, 26), zug: 2.6, von: .04, bis: b.zufall(.1, .22) * g, alpha: .5, dauer: b.zufall(.5, .85), warte: i * .04, farbe: 0xffffff }); });
    if (steht && this.wut > .5 && b.takt("wutfunke", .1)) b.teilchen({ bild: "strich", x: a.x + b.zufall(-85, 85) * g, y: a.y - b.zufall(0, 90) * g, vx: 0, vy: -b.zufall(50, 130), von: b.zufall(.1, .2), dauer: .8, farbe: 0xff6a3c, licht: true, lang: true, ebene: b.ebenen.hinten });
    this.staubkorn.forEach(function (p) { p.y -= p.v * dt; p.x += Math.sin(t * .4 + p.p) * .01 * dt; if (p.y < 0) { p.y = 1; p.x = Math.random(); } p.s.position.set(p.x * w, p.y * b.h * .7); p.s.scale.set(.07); p.s.alpha = .25 + .25 * Math.sin(t * 1.4 + p.p); });
    var liegt = a.pose === "ko"; this.sterne.forEach(function (s, i) { var v = t * 2.6 + i * Math.PI / 2; s.visible = liegt; s.position.set(a.x + Math.cos(v) * 52 * g, a.y - 166 * g + Math.sin(v) * 13 * g); s.scale.set((.2 + Math.sin(v) * .05) * g); s.rotation = t * 3; s.alpha = .75 + Math.sin(v) * .25; });
    if (liegt && b.phase === "ende" && b.takt("fest", 1.1)) { var kx = b.zufall(.1, .9) * w, ky = b.zufall(10, 90), farben = [[0xffd23f], [0xff6b6b], [0x7ee0ff], [0x8dff9a]][Math.random() * 4 | 0]; b.funken(kx, ky, 22, 260, farben, 70); b.blitz(kx, ky, [1, .8, .6], .6, 160); }
    // Der Angreifer zieht beim Schlag eine Spur
    var v = b.akteur("angreifer"); if (v && Math.hypot(v.vx, v.vy) > 160 && b.takt("spur", .025)) b.teilchen({ bild: "strich", x: v.x + b.zufall(-14, 14), y: v.y - v.gross * b.zufall(.2, .8), vx: v.vx * .3, vy: v.vy * .3, von: .5, bis: .2, alpha: .5, dauer: .22, farbe: 0xffe0b0, licht: true, lang: true });
  }
};
function schweinWeich(a, b, v) { v = v < a ? 0 : v > b ? 1 : (v - a) / (b - a); return v * v * (3 - 2 * v); }
