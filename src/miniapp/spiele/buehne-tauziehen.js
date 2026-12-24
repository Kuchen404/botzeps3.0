/* Regie für das Tauziehen: Flutlicht, volle Tribüne, spritzender Schlamm. Das Seil bleibt die berechnete Kurve im HTML. */
var tauziehenRegie = {
  sonne: [-.3, -.8, .5, 0], sonnenfarbe: [.62, .5, .34], umgebung: [.72, .68, .74], rand: [1, .76, .42, .85], jubelhoehe: .13,
  phase: function (arena) { return arena.closest(".ms-tauziehen").getAttribute("data-tauphase"); },
  wach: function (a, arena) { var p = arena.closest(".ms-tauziehen"); return p.getAttribute("data-rueckblick") === "true" || !/^(ende|bereit)$/.test(p.getAttribute("data-tauphase")); },
  figuren: function (arena) {
    var liste = []; arena.querySelectorAll(".tz-crew").forEach(function (crew) {
      var links = crew.classList.contains("links"); crew.querySelectorAll(".tz-person").forEach(function (p) {
        var el = p.querySelector(".ms-avatar"), zieht = el.classList.contains("tz-geriggt"); liste.push({ key: (links ? "l" : "r") + el.dataset.id, el: el, person: p, links: links, spiegel: links && !!el.querySelector("svg"), netz: [8, 12], verforme: zieht ? tauziehenVerformt : null, vorne: +p.style.zIndex || 0, ich: el.classList.contains("ms-avatar-ich") });
      });
    }); return liste;
  },
  bau: function (b) {
    this.arena = b.flaeche([0, .5, .45, .4]); this.flut = [-1, 1].map(function (i) { return { s: b.sprite("schein", b.ebenen.hinten, { farbe: 0xffdf9a, licht: true }), i: i }; }); this.kegel = b.kegel([0xffd9a0, 0xffd9a0], .09); this.staub = b.schweben(18, 0xffdca0, .24);
    this.glanz = [0, 1, 2, 3].map(function (i) { return b.sprite("schein", b.ebenen.hinten, { farbe: 0xffc27a, licht: true }); });
  },
  bereit: function (b) { return !!b.quelle(b.a.tauziehenArena); },
  lichter: function (b) { return [{ x: b.b * .1, y: 14, z: 80, w: b.b * .5, f: [1, .84, .56], s: .55 }, { x: b.b * .9, y: 14, z: 80, w: b.b * .5, f: [1, .84, .56], s: .55 }]; },
  schlamm: function (b, x, y, n, kraft) { for (var i = 0; i < n; i++) b.teilchen({ bild: i % 4 ? "tropfen" : "wolke", x: x + b.zufall(-12, 12), y: y, vx: b.zufall(-1, 1) * kraft, vy: -b.zufall(.5, 1.5) * kraft, g: kraft * 4.4, von: b.zufall(.1, .26), bis: b.zufall(.05, .2), dauer: b.zufall(.5, 1), halten: .7, farbe: [0x6b3f22, 0x8d5a30, 0x4c2b19][i % 3], lang: i % 4 > 0 }); },
  wechsel: function (b, phase) {
    var selbst = this;
    if (phase === "greifen") b.akteure.forEach(function (k) { k.q.v = -2; b.staub(k.x, k.y, 3, .5, 0xd99a62); });
    if (phase === "ziehen") b.akteure.forEach(function (k) { b.staub(k.x, k.y, 4, .6, 0xd99a62); });
    if (phase === "fuehrungswechsel") { b.blitz(b.b / 2, b.h * .6, [1, .8, .45], 1.3, 170); b.welle(b.b / 2, b.h * .62, 1.6, 0xffe08a); b.konfetti(b.b / 2, b.h * .5, 30, 260); }
    if (phase === "seilriss") { b.einschlag(b.b / 2, b.h * .6, 1.3); b.funken(b.b / 2, b.h * .6, 24, 420, [0xe5b979, 0xffe3a3, 0xb47e46]); }
    if (phase === "schlamm") { var schlaf = b.arena.closest(".ms-tauziehen").getAttribute("data-ergebnis"); b.akteure.forEach(function (k) { if (k.pose === "ko" || schlaf === "unentschieden") { selbst.schlamm(b, k.x, k.y - 4, 16, 190); k.q.v = -4; } }); selbst.schlamm(b, b.b / 2, b.h * .84, 20, 230); b.welle(b.b / 2, b.h * .84, 2.4, 0xd99a62, true); b.ruck = 7; }
  },
  pose: function (b, k, neu) { if (neu === "jubel") { b.konfetti(k.x, k.y - k.gross, 16, 230); } if (neu === "ko") this.schlamm(b, k.x, k.y, 8, 150); },
  bild: function (b, dt, wach) {
    var w = b.b, h = b.h, t = b.zeit, zug = /ziehen|finale|ausholen/.test(b.phase || ""); this.arena.setze(b.a.tauziehenArena, 0, 0, w, h); this.kegel(w, h); this.staub(w, h * .9, dt);
    this.flut.forEach(function (f) { f.s.position.set(w * (.5 + f.i * .41), h * .055); f.s.scale.set(w / 128 * (.42 + Math.sin(t * 13 + f.i) * .008)); f.s.alpha = .62; });
    this.glanz.forEach(function (s, i) { s.position.set(w * (.38 + i * .08) + Math.sin(t * .5 + i * 2) * 8, h * (.84 + i % 2 * .03)); s.scale.set(.32, .05); s.alpha = .28 + .22 * Math.sin(t * 1.3 + i * 1.8); });
    // Publikum: Blitzlichter und hüpfende Köpfe als Lichttupfer
    if (b.takt("foto", zug ? .12 : wach ? .4 : 1.6)) b.teilchen({ bild: "funke", x: b.zufall(.05, .95) * w, y: h * b.zufall(.3, .4), von: .04, bis: .2, dauer: .18, licht: true, ebene: b.ebenen.hinten });
    if (zug) b.akteure.forEach(function (k) {
      if (b.takt("fuss" + k.key, .16)) b.teilchen({ bild: "wolke", x: k.x + b.zufall(-8, 8), y: k.y, vx: (k.eintrag.links ? 1 : -1) * b.zufall(14, 50), vy: -b.zufall(6, 26), zug: 2, von: .05, bis: b.zufall(.14, .28), alpha: .65, dauer: .6, farbe: 0xd99a62 });
      if (b.takt("schweiss" + k.key, .5 + k.phase % .4)) b.teilchen({ bild: "tropfen", x: k.x, y: k.y - k.gross * .85, vx: (k.eintrag.links ? 1 : -1) * b.zufall(-10, 70), vy: -b.zufall(40, 100), g: 420, von: .09, dauer: .6, farbe: 0xbfeaff, halten: .6, lang: true });
    });
    if (b.a.abgeschlossen && b.phase === "ende" && b.takt("fest", 1.2)) b.feuerwerk();
  }
};
/** Dieselbe Verformung wie im HTML, damit die Hände genau am Seil bleiben; dazu das Zittern vor Anstrengung. */
function tauziehenVerformt(x, h, z) {
  var d = z.akteur.eintrag.person.dataset, e = z.akteur.eintrag.fuss || .953, p = tauziehenNetzPunkt(x * 300 + 100, (e - h) * 300, +d.neigung || 5, +d.beuge || 0, d.reihe === "1", +d.griffY, d.reihe === "1" ? 0 : +d.ducken || 0); return [(p[0] - 100) / 300, e - p[1] / 300];
}
