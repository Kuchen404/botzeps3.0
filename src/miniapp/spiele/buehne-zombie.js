/* Regie für das Zombie-Gym: Gewitter vor den Fenstern, flackernde Röhren und giftiger Nebel über der Horde. */
var zombieRegie = {
  sonne: [-.2, -.8, .55, 0], sonnenfarbe: [.5, .54, .42], umgebung: [.66, .74, .72], rand: [.72, 1, .6, .8], jubelhoehe: .12,
  bezug: function (arena) { return arena.querySelector(".zh-feld"); },
  kamera: function (arena) { return Array.from(arena.querySelectorAll(".zh-feld,.zh-barriere,.zh-zonenname")); },
  phase: function (arena) { return arena.closest(".ms-zombie").getAttribute("data-zombiephase"); },
  wach: function (a, arena) { return arena.closest(".ms-zombie").getAttribute("data-rueckblick") === "true"; },
  figuren: function (arena) {
    return Array.from(arena.querySelectorAll(".zh-akteur"), function (e) {
      var tot = e.classList.contains("is-zombie"), blass = e.dataset.gefahr === "kritisch" || e.dataset.gefahr === "abgelaufen";
      return { key: "z" + e.dataset.id, el: e.querySelector(".ms-avatar"), ich: e.dataset.ich === "true", ton: tot ? [.62, .95, .34, .62] : blass ? [.8, .92, .84, .5] : null, tot: tot, verforme: tot ? zombieWanken : null, vorne: +e.style.zIndex > 3 ? 500 : 0, froh: false };
    });
  },
  bau: function (b) {
    this.gym = b.flaeche([0, 0, .5, 0]); this.boden = []; this.nebel = Array.from({ length: 11 }, function (_, i) { return { s: b.sprite("wolke", i % 3 ? b.ebenen.hinten : b.ebenen.vorne, { farbe: i % 2 ? 0x8fd45a : 0x5fae62 }), x: Math.random(), y: Math.random(), v: b.zufall(.01, .03) * (i % 2 ? 1 : -1), g: b.zufall(.9, 1.7) }; });
    this.sporen = b.schweben(26, 0xb6ff7a, .24, .06); this.hell = 0; this.naechster = 3; this.roehre = 1;
  },
  bereit: function (b) { return !!b.quelle(b.a.zombieBilder.gym); },
  grenze: function (b) { var z = b.arena.querySelector(".zh-zombies"); return z ? z.offsetTop : b.wh * .5; },
  lichter: function (b) {
    var y = this.grenze(b), horde = b.wh - y > 90 && this.horde; var l = [{ x: b.wb * .32, y: 26, z: 70, w: b.wb * .42, f: [.7, 1, .72], s: .55 * this.roehre }];
    if (horde) l.push({ x: b.wb * .5, y: y + (b.wh - y) * .5, z: 60, w: Math.max(b.wb * .6, (b.wh - y) * .6), f: [.55, 1, .3], s: .42 + Math.sin(b.zeit * 1.7) * .08 }); return l;
  },
  zwei: function (b) { var r = b.arena.closest(".ms-zombie"); return { v: b.akteur("z" + r.getAttribute("data-angreifer")), h: b.akteur("z" + r.getAttribute("data-ziel")) }; },
  mitte: function (b, zoom, k) { b.blick(zoom, k.x + b.basis.x * 0, k.y - k.gross * .5); },
  wechsel: function (b, phase) {
    var p = this.zwei(b), v = p.v, h = p.h; b.takte.weg = 0;
    if (phase === "auftritt") { this.donner(b); b.blick(1); }
    if ((phase === "versuch" || phase === "bedrohung") && v) this.mitte(b, 1.12, v);
    if (phase === "vorstoss" && v) { b.staub(v.x, v.y, 6, .7, 0x9fbf80); v.q.v = -3; }
    if (phase === "schnappen" || phase === "biss") { if (h) this.mitte(b, 1.26, h); }
    if (phase === "biss" && h) { b.ruck = 8; h.blitz = .6; h.blitzFarbe = [.75, 1, .35]; h.q.v = -4; b.einschlag(h.x, h.y - h.gross * .55, .6, 0x9dff5a); this.gift(b, h, 16); }
    if (phase === "abwehr") { var k = h || v; if (k) { var y = this.grenze(b) - 14, x = k.x; b.ruck = 6; b.welle(x, y, 1.6, 0x9dffd0); b.funken(x, y, 18, 320, [0xb8ffdb, 0xffffff, 0x79f5b9]); b.blitz(x, y, [.5, 1, .75], 1.6, 130); } if (v) { v.q.v = -4; v.blitz = .4; } }
    if (phase === "verwandlung") { b.akteure.forEach(function (k) { if (k.pose === "ko" || k === h) zombieRegie.gift(b, k, 14); }); this.donner(b); }
    if (phase === "horde") { b.blick(1); b.akteure.forEach(function (k) { if (k.eintrag.tot && k.pose === "ziehen") k.q.v = 2; }); }
    if (phase === "gegengift") { b.blick(1); this.heil = b.zeit; b.blitz(b.wb * .5, this.grenze(b) * .6, [.5, 1, .75], 1, 180); }
    if (phase === "ende" || phase === "bereit" || phase === "korrektur" || phase === "getroffen") b.blick(1);
    if (phase === "finale") { this.donner(b); b.ruck = 5; }
  },
  donner: function (b) { this.hell = 1; b.blitz(b.wb * .5, b.wb * .22, [.62, .8, 1], 2.2, b.wb * .7); this.naechster = b.zeit + b.zufall(5, 11); },
  gift: function (b, k, n) { for (var i = 0; i < n; i++) b.teilchen({ bild: i % 3 ? "schein" : "wolke", x: k.x + b.zufall(-16, 16), y: k.y - k.gross * b.zufall(.1, .8), vx: b.zufall(-40, 40), vy: -b.zufall(10, 70), zug: 1.6, von: .05, bis: b.zufall(.2, .45), alpha: .7, dauer: b.zufall(.6, 1.2), farbe: i % 2 ? 0x9dff5a : 0x4fbf5a, licht: i % 3 > 0 }); },
  bild: function (b, dt, wach) {
    var w = b.wb, h = b.wh, t = b.zeit, url = b.a.zombieBilder.gym, hoch = w * 1.25, y = hoch, horde = 0, grenze = this.grenze(b), selbst = this;
    // Der gemalte Boden setzt sich gespiegelt fort, wenn die Gruppe mehr Platz braucht.
    this.gym.setze(url, 0, 0, w, hoch); while (hoch + this.boden.length * hoch * .5 < h) this.boden.push(b.flaeche([0, 0, .15, 0])); this.boden.forEach(function (f, i) { var teil = i % 2 ? [0, .5, 1, .5] : [0, 1, 1, -.5]; if (y < h) f.setze(url, 0, y, w, hoch * .5 + .5, false, 0, teil); else f.setze(null); y += hoch * .5; });
    if (t > this.naechster) { if (Math.random() < .5 && this.hell < .2) this.donner(b); else { this.hell = .5; this.naechster = t + .14; } } this.hell *= Math.exp(-dt * 7);
    this.roehre = Math.sin(t * .9) > .92 ? .4 + .6 * (Math.sin(t * 47) > 0) : 1; this.gym.schleier(this.hell * .05, this.hell * .09, this.hell * .12, .98); this.boden.forEach(function (f) { f.schleier(0, 0, 0, .98); });
    b.akteure.forEach(function (k) {
      if (!k.eintrag.tot) return; horde++;
      if (b.takt("dunst" + k.key, 1.1 + (k.phase % 1))) b.teilchen({ bild: "schein", x: k.x + b.zufall(-10, 10), y: k.y - k.gross * .75, vx: b.zufall(-6, 6), vy: -b.zufall(10, 24), von: .05, bis: .22, alpha: .4, ein: 4, dauer: 1.4, farbe: 0x9dff5a, licht: true });
    }); this.horde = horde;
    this.nebel.forEach(function (n, i) { n.x += n.v * dt; if (n.x > 1.2) n.x = -.2; if (n.x < -.2) n.x = 1.2; n.s.visible = horde > 0; n.s.position.set(n.x * w, grenze + 24 + n.y * Math.max(30, h - grenze - 20)); n.s.scale.set(n.g * w / 340 * 1.5, n.g * w / 340 * .5); n.s.alpha = .17 + .05 * Math.sin(t * .6 + i); });
    this.sporen(w, h, dt); b.tritte(0x9fae90, 40);
    if (this.heil && t - this.heil < 1.1) b.akteure.forEach(function (k) { if (!k.eintrag.tot && b.takt("heil" + k.key, .12)) b.teilchen({ bild: "funke", x: k.x + b.zufall(-14, 14), y: k.y - k.gross * b.zufall(0, .5), vx: 0, vy: -b.zufall(30, 80), von: .05, bis: .16, vw: 2, dauer: .8, farbe: 0x9dffcf, licht: true }); });
  }
};
/** Untote wanken: Oberkörper pendelt träge, der Kopf hängt nach. */
function zombieWanken(x, h, z) { var p = z.akteur.phase, a = Math.sin(z.zeit * 1.5 + p) * .06 * h * h + Math.sin(z.zeit * 1.5 + p - .9) * .05 * Math.max(0, h - .55), g = spielBuehne.koerper(x, h, z); return [g[0] + a, g[1] - Math.abs(a) * .3]; }
