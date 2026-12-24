/* Regie für die Fight Night: Scheinwerfer über dem Ring, Kamera auf den Schlag, Blitzlichter aus dem Publikum. */
var duellRegie = {
  sonne: [.2, -.85, .5, 0], sonnenfarbe: [.62, .55, .44], umgebung: [.66, .6, .74], rand: [1, .62, .42, .85], jubelhoehe: .14,
  bezug: function (arena) { return arena.querySelector(".dd-feld"); },
  kamera: function (arena) { return [arena.querySelector(".dd-feld")]; },
  phase: function (arena) { return arena.closest(".ms-duell").getAttribute("data-duellphase"); },
  wach: function (a, arena) { return arena.closest(".ms-duell").getAttribute("data-rueckblick") === "true"; },
  // Beim Treffer steht die Zeit einen Wimpernschlag still.
  tempo: function (b) { return b.phase === "treffer" && b.zeit - this.seit < .035 ? .3 : 1; }, seit: 0,
  figuren: function (arena) { return Array.from(arena.querySelectorAll(".dd-athlet"), function (e) { return { key: "d" + e.dataset.id, el: e.querySelector(".ms-avatar"), ich: e.dataset.ich === "true", netz: [4, 10], teiler: 2 }; }); },
  bau: function (b) { this.ring = b.flaeche([0, 0, .32, .7]); this.ring.schleier(.02, 0, .015, .92); this.kegel = b.kegel([0xff8a6a, 0xffe6bd, 0x7fd0ff], .1); this.staub = b.schweben(20, 0xffdca8, .24); },
  bereit: function (b) { return !!b.quelle(b.a.duellBilder.ring); },
  lichter: function (b) { return [{ x: b.wb * .28, y: 40, z: 80, w: 150, f: [1, .62, .5], s: .5 }, { x: b.wb * .72, y: 40, z: 80, w: 150, f: [.5, .8, 1], s: .5 }]; },
  paar: function (b) {
    var id = b.arena.closest(".ms-duell").getAttribute("data-angreifer"), vorn = b.akteur("d" + id), hinten = null; b.akteure.forEach(function (k) { if (k !== vorn) hinten = k; }); return { vorn: vorn, hinten: hinten };
  },
  wechsel: function (b, phase) {
    var p = this.paar(b), v = p.vorn, h = p.hinten;
    if (phase === "auftritt") { b.kam.z.w = 1.18; b.blick(1); }
    if (phase === "ausholen" && v) { b.blick(1.1, b.wb * .5, v.y - v.gross * .5); b.staub(v.x, v.y, 3, .7); }
    if (phase === "treffer" && h) {
      var s = v && v.x > h.x ? -1 : 1, x = h.x - s * h.gross * .16, y = h.y - h.gross * .62; this.seit = b.zeit; b.einschlag(x, y, 1); h.blitz = .5; h.blitzFarbe = [1, .95, .85]; h.beuge.v = -s * 1.6; h.q.v = -2.2; b.blick(1.18, b.wb * .5, h.y - h.gross * .5); b.staub(h.x, h.y, 6, .9);
      for (var i = 0; i < 9; i++) b.teilchen({ bild: "tropfen", x: x, y: y - 12, vx: s * b.zufall(40, 260), vy: -b.zufall(60, 260), g: 720, von: b.zufall(.07, .16), dauer: b.zufall(.5, .85), farbe: 0xbfeaff, halten: .7, lang: true });
    }
    if (phase === "fuehrung" || phase === "ausgleich") { b.blick(1); if (v) { b.konfetti(v.x, v.y - v.gross, 26, 230); b.welle(v.x, v.y, 1.2, 0xffd98a, true); } }
    if (phase === "bereit" || phase === "ende" || phase === "abschluss") b.blick(1);
  },
  pose: function (b, k, neu) { if (neu === "ko") { b.staub(k.x, k.y, 12, 1.3); b.ruck = 6; } if (neu === "jubel" && b.phase !== "bereit") { b.konfetti(k.x, k.y - k.gross, 40, 300); b.blitz(k.x, k.y - k.gross, [1, .85, .5], 1, 150); } },
  bild: function (b, dt, wach) {
    var w = b.wb, h = b.wh; this.ring.setze(b.a.duellBilder.ring, -12, -12, w + 24, h + 24, true); this.kegel(w, h); this.staub(w, h * .85, dt); b.tritte(0xe0c6a0, 60);
    if (b.takt("foto", wach ? .35 : 1.5)) { var x = b.zufall(.04, .96) * w, y = b.zufall(.36, .46) * h; b.teilchen({ bild: "funke", x: x, y: y, von: .05, bis: .28, dauer: .18, licht: true, ebene: b.ebenen.hinten }); b.teilchen({ bild: "schein", x: x, y: y, von: .3, bis: .8, dauer: .2, alpha: .6, licht: true, ebene: b.ebenen.hinten }); }
    var sieger = false; b.akteure.forEach(function (k) { if (k.pose === "jubel") sieger = true; }); if (b.a.abgeschlossen && sieger && b.phase === "ende" && b.takt("fest", 1.2)) b.feuerwerk();
  }
};
