/* Regie für den Tresor-Coup: Der Safe bleibt HTML (3D-Tür), davor stehen Crew, Goldlicht, Funken und Münzen. */
var tresorRegie = {
  sonne: [-.55, -.7, .55, 0], sonnenfarbe: [.6, .46, .28], umgebung: [.66, .72, .86], rand: [1, .78, .42, .85], jubelhoehe: .14,
  phase: function (arena) { return arena.closest(".ms-tresor").getAttribute("data-tresorphase"); },
  wach: function (a, arena) { var p = arena.closest(".ms-tresor"); return p.getAttribute("data-rueckblick") === "true" || !/^(ende|bereit)$/.test(p.getAttribute("data-tresorphase")); },
  figuren: function (arena) { return Array.from(arena.querySelectorAll(".tr-akteur"), function (e) { return { key: "t" + e.dataset.id, el: e.querySelector(".ms-avatar"), ich: e.dataset.ich === "true" }; }); },
  bau: function (b) {
    this.schein = b.sprite("schein", b.ebenen.hinten, { farbe: 0xffc452, licht: true }); this.strahlen = [0, 1, 2, 3, 4, 5, 6].map(function (i) { var s = b.sprite("strich", b.ebenen.hinten, { farbe: i % 2 ? 0xffe6a0 : 0xffc452, licht: true }); return s; });
    this.lampe = b.sprite("schein", b.ebenen.hinten, { farbe: 0xffb45a, licht: true }); this.staub = b.schweben(20, 0xffdf9f, .3); this.offen = 0;
  },
  lichter: function (b) { return [{ x: b.b * .2, y: b.h * .2, z: 60, w: b.b * .5, f: [1, .72, .36], s: .55 + Math.sin(b.zeit * 11) * .02 }, { x: b.b * .5, y: b.h * .5, z: 60, w: b.b * .55, f: [1, .8, .36], s: this.offen * (1.15 + Math.sin(b.zeit * 3) * .1) }]; },
  wechsel: function (b, phase) {
    var w = b.b, h = b.h, x = w * .5, y = h * .46;
    if (phase === "ziffer") { b.welle(x, h * .24, .9, 0xffe08a); b.funken(x, h * .24, 14, 230, [0xffe08a, 0xffffff, 0xffb84a]); b.blitz(x, h * .26, [1, .82, .4], 1, 120); }
    if (phase === "drehen") b.funken(x, y, 6, 150, [0xffd66b, 0xffffff]);
    if (phase === "riegel") { [.24, .76].forEach(function (s) { b.funken(w * s, h * .3, 9, 200, [0xffd66b, 0xffffff]); b.funken(w * s, h * .58, 9, 200, [0xffd66b, 0xffffff]); }); b.staub(x, h * .74, 8, 1, 0x9fb3c4); }
    if (phase === "oeffnen") { b.staub(x, h * .74, 14, 1.4, 0x9fb3c4); }
    if (phase === "licht") { b.einschlag(x, y, 1.2, 0xffd66b); this.regen = b.zeit; }
    if (phase === "fund") { b.welle(x, y, 2.4, 0xffe6a0); b.konfetti(x, y, 50, 330); b.akteure.forEach(function (k) { k.q.v = 3; }); }
  },
  pose: function (b, k, neu) { if (neu === "schlag") b.staub(k.x, k.y, 4, .6, 0xb9c4cf); },
  bild: function (b, dt, wach) {
    var w = b.b, h = b.h, t = b.zeit, x = w * .5, y = h * .5, root = b.arena.closest(".ms-tresor"), auf = root.getAttribute("data-offen") === "true", selbst = this; this.offen += ((auf ? 1 : 0) - this.offen) * Math.min(1, dt * 2.4); var o = this.offen;
    this.lampe.position.set(w * .2, h * .2); this.lampe.scale.set(w / 128 * .55); this.lampe.alpha = .3 + Math.sin(t * 9) * .02;
    this.schein.position.set(x, y); this.schein.scale.set(w / 128 * (1.05 + Math.sin(t * 2) * .05)); this.schein.alpha = o * .3;
    this.strahlen.forEach(function (s, i) { var a = i / 7 * Math.PI * 2 + t * .12, l = w * (.62 + .08 * Math.sin(t + i * 2)); s.position.set(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5); s.rotation = a; s.scale.set(-l / 128, w / 128 * 2.6); s.alpha = o * (.1 + .05 * Math.sin(t * .9 + i * 1.7)); });
    this.staub(w, h, dt); b.tritte(0xaebccb, 35);
    if (o > .5 && b.takt("gold", wach ? .07 : .3)) b.teilchen({ bild: "funke", x: x + b.zufall(-.26, .26) * w, y: y + b.zufall(-.2, .22) * h, vx: 0, vy: -b.zufall(5, 22), vw: 2, von: .03, bis: b.zufall(.1, .22), dauer: b.zufall(.6, 1.2), ein: 5, farbe: 0xffe9a8, licht: true });
    // Münzen springen aus dem offenen Safe
    if (this.regen && t - this.regen < 1.6 && b.takt("muenze", .045)) b.teilchen({ bild: "punkt", x: x + b.zufall(-24, 24), y: y, vx: b.zufall(-190, 190), vy: -b.zufall(130, 330), g: 720, von: b.zufall(.18, .26), flattern: b.zufall(9, 16), dauer: 1.7, halten: .75, farbe: Math.random() < .5 ? 0xffd23f : 0xffb52e, boden: h * b.zufall(.84, .95) });
    if (root.getAttribute("data-tresorphase") === "drehen" && b.takt("rad", .08)) b.funken(x + b.zufall(-30, 30), y + b.zufall(-30, 30), 2, 130, [0xffd66b, 0xffffff]);
  }
};
