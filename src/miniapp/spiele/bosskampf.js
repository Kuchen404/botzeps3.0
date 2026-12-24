/* Boss-Inszenierung: dieselben Spielstände und gewählten Figuren, kräftigere Bewegung. */
var bossKampfAbbrechen = null, bossKampfDarstellung = null;
var bossAuftrittGezeigt = {};
document.addEventListener("visibilitychange", function () { if (document.hidden) { if (bossKampfAbbrechen) bossKampfAbbrechen(); } else if (bossKampfDarstellung) bossKampfDarstellung(); });
var bossBewegungsWahl = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
if (bossBewegungsWahl && bossBewegungsWahl.addEventListener) bossBewegungsWahl.addEventListener("change", function (e) { if (e.matches) { if (bossKampfAbbrechen) bossKampfAbbrechen(); } if (bossKampfDarstellung) bossKampfDarstellung(); });

// Sequenzen sind optional. Jede Karte kann auf die bisherigen Posen zurückfallen.
var bossSequenzCache = new Map(), bossSequenzBereit = new Set(), bossSequenzBilder = new Map(), bossSequenzZaehler = 0;
function bossSequenzenLaden(sequenzen) {
  return Promise.all(Array.from(new Set(Object.values(sequenzen).map(function (s) { return s.atlas; }))).map(function (url) {
    if (!bossSequenzCache.has(url)) bossSequenzCache.set(url, new Promise(function (ok) {
      var bild = new Image(); bild.onload = function () { bossSequenzBereit.add(url); bossSequenzBilder.set(url, bild); ok(true); }; bild.onerror = function () { bossSequenzCache.delete(url); ok(false); }; bild.src = url;
    }));
    return bossSequenzCache.get(url);
  }));
}
/** Kurze, abgeschlossene Auftritte; jede Bewegung endet wieder am selben Bühnenpunkt. */
function bossAuftrittProfil(motiv, stufe) {
  var schwer = stufe === 2, druck = schwer ? 1.12 : 1.06, sprung = schwer ? 12 : 7;
  function pose(x, y, winkel, sx, sy) {
    return { transform: "translate(" + x + "px," + y + "px) rotate(" + winkel + "deg) scale(" + (sx || 1) + "," + (sy || sx || 1) + ")", opacity: 1 };
  }
  var ruhe = pose(0, 0, 0), kontakt = pose(0, sprung, 0, druck, 2 - druck);
  var start, ende, dauer, wucht, easing = "ease-in-out";
  switch (motiv) {
    case "chips": // Leichte Tüte: flattert im Zickzack herunter.
      kontakt = pose(0, 4, 4, 1.03, .97);
      start = [pose(-48, -125, -28, .8), pose(24, -88, 19, .9), pose(-18, -45, -15), pose(12, -17, 10), kontakt];
      ende = [kontakt, pose(-4, -sprung, -7), pose(3, 0, 4), ruhe];
      dauer = 900; wucht = .8; break;
    case "schweinehund": // Zwei ungeduldige Sätze, dann ein Abschütteln.
      start = [pose(-100, 28, -10, .85), pose(-55, -30, 5), pose(-30, 8, -5), pose(-12, -18, 3), kontakt];
      ende = [kontakt, pose(-5, -sprung, -5), pose(5, 0, 5), ruhe];
      dauer = 760; wucht = 2.5; break;
    case "doenerteller": // Rutscht herein und balanciert den Teller aus.
      kontakt = pose(-8, 6, -9, druck, 2 - druck);
      start = [pose(135, 28, 18, .9), pose(55, 18, 10), pose(8, 7, -4), kontakt];
      ende = [kontakt, pose(9, -4, 7), pose(-3, 0, -3), ruhe];
      dauer = 650; wucht = 2; easing = "cubic-bezier(.15,.65,.3,1)"; break;
    case "bierbauch": // Stampft heran; Bauch und Krone schwingen nach.
      start = [pose(-82, 6, -8, .9), pose(-58, -12, 6), pose(-39, 8, -6), pose(-18, -10, 4), kontakt];
      ende = [kontakt, pose(0, -sprung, -4, .97, 1.04), pose(0, 3, 3, 1.04, .97), ruhe];
      dauer = 1000; wucht = 4.5; break;
    case "lieferdienst": // Schneller Antritt mit sichtbarer Vollbremsung.
      kontakt = pose(12, 5, 11, druck, 2 - druck);
      start = [pose(-155, 5, -20, .85), pose(-55, -6, -15), pose(-6, -3, -9), kontakt];
      ende = [kontakt, pose(-7, -4, -6), pose(3, 0, 3), ruhe];
      dauer = 570; wucht = 2.5; easing = "cubic-bezier(.1,.6,.25,1)"; break;
    case "gemuetlich": // Sinkt gemächlich auf die Bühne, fast ohne Erschütterung.
      kontakt = pose(0, 0, -2);
      start = [pose(0, -90, -6, .9), pose(-9, -58, -3, .95), pose(7, -29, 3), kontakt];
      ende = [kontakt, pose(0, -4, 2), ruhe];
      dauer = 1150; wucht = .35; break;
    case "plaetzchen": // Kullert wie ein Keksrad herein und bleibt nach einem Wackler stehen.
      kontakt = pose(0, 4, 6, druck, 2 - druck);
      start = [pose(-150, 0, -360, .85), pose(-75, 0, -180), pose(-20, -6, -40), kontakt];
      ende = [kontakt, pose(0, -sprung, -8), pose(0, 0, 4), ruhe];
      dauer = 820; wucht = 2; break;
    default: // Sofa und unbekannte ältere Bosse landen schwer von oben.
      motiv = motiv === "sofa" ? "sofa" : "standard";
      start = [pose(0, -175, -3, .7), pose(0, -25, 0, 1.02), kontakt];
      ende = [kontakt, pose(0, -sprung, -2, .97, 1.04), pose(0, 2, 1, 1.03, .98), ruhe];
      dauer = 580; wucht = 4;
      easing = "cubic-bezier(.4,0,.8,1)";
  }
  start[0].opacity = 0;
  return { motiv: motiv, start: start, ende: ende, dauer: dauer + (schwer ? 120 : 0), erholung: schwer ? 500 : 420, wucht: wucht * (schwer ? 1.5 : 1), easing: easing };
}

/** Rein visuelle Wucht aus echtem Schaden relativ zu den gesamten Boss-LP, begrenzt. */
function bossTrefferWucht(schaden, lebenspunkte) {
  var anteil = Math.max(0, schaden) / Math.max(1, lebenspunkte);
  var w = Math.pow(Math.min(1, anteil * 3), .65);
  return { rueckstoss: 4 + 15 * w, kamera: 1 + 4 * w, funken: 48 + 48 * w,
    ring: 46 + 50 * w, schrift: 22 + 14 * w, pause: 60 + 50 * w, partikel: 4 + Math.round(4 * w) };
}

/** Wie weit das Killer-Plätzchen angeknabbert ist: 0 (ganz) bis 3 (unter einem Viertel), wie knabberStufe auf dem Server. */
function bossKnabberStufe(schaden, lebenspunkte) {
  return Math.max(0, Math.min(3, Math.floor(Math.max(0, schaden) / Math.max(1, lebenspunkte) * 4)));
}

/** Schnee, Lichterkette und Feuerwerk der Weihnachtsarena; reine Dekoration. */
function bossFestDeko() {
  var schnee = [], lichter = [], feuer = [];
  for (var i = 0; i < 22; i++) {
    var gross = 2 + i % 3 * 1.5;
    schnee.push(el("i", { style: "left:" + (i * 37 % 100) + "%;width:" + gross + "px;height:" + gross + "px;animation-duration:" + (6 + i % 5 * 1.3) + "s;animation-delay:-" + (i * 1.7 % 9) + "s" }));
  }
  for (var n = 0; n < 9; n++) lichter.push(el("i", { style: "left:" + (4 + n * 11.5) + "%;top:" + [4, 9, 12, 9][n % 4] + "px;--licht:" + ["#ff4d4d", "#ffd23f", "#4dd17a", "#59b4ff"][n % 4] + ";animation-delay:-" + (n % 4 * .45) + "s" }));
  [[20, 24, "#ffd23f"], [80, 18, "#ff6b6b"], [52, 11, "#7ee0ff"], [12, 52, "#8dff9a"], [88, 48, "#ff9df0"]].forEach(function (f, k) {
    var strahlen = [];
    for (var w = 0; w < 12; w++) strahlen.push(el("b", { style: "transform:rotate(" + w * 30 + "deg)" }));
    feuer.push(el("i", { style: "left:" + f[0] + "%;top:" + f[1] + "%;color:" + f[2] + ";animation-delay:" + k * .55 + "s" }, strahlen));
  });
  return [el("div", { class: "boss-schnee", "aria-hidden": "true" }, schnee), el("div", { class: "boss-lichter", "aria-hidden": "true" }, lichter), el("div", { class: "boss-feuerwerk", "aria-hidden": "true" }, feuer)];
}

function bossSchweinTreffer(schaden, lebenspunkte) {
  return Math.max(0, schaden) / Math.max(1, lebenspunkte) >= .1 ? 'trefferGross' : 'trefferKlein';
}

function bossSchweinZustand(schaden, lebenspunkte) {
  var rest = Math.max(0, lebenspunkte - Math.max(0, schaden)) / Math.max(1, lebenspunkte);
  return rest <= .25 ? 'nervoes' : rest <= .6 ? 'knurrend' : 'selbstsicher';
}

/** Kurzname eines Bosses: der Weihnachtsboss hat einen festen Zeitraum statt einer Boss-Woche. */
function bossTitel(b) {
  if (b.bis) return "🎄 Weihnachtsboss" + (b.aktiv ? " bis " + datum(b.bis) : "");
  return (b.aktiv ? "🐉 Boss-Woche " : "🐉 Boss aus Woche ") + b.woche;
}

/** Laufen zwei Bosse gleichzeitig, wählt man oben, welchen man sieht. Es kämpft immer nur einer auf der Bühne. */
var bossAuswahl = {};
function bossBereich(bosse, kontext) {
  if (bosse.length === 1) return bossKarte(bosse[0], kontext);
  var buehne = el("div", {}), knoepfe = bosse.map(function (b) {
    return el("button", { text: b.emoji + " " + b.name, onclick: function () { zeige(b); } });
  });
  function zeige(b) {
    bossAuswahl[kontext] = b.name;
    knoepfe.forEach(function (k, i) { k.className = "knopf" + (bosse[i] === b ? "" : " leise"); k.setAttribute("aria-pressed", String(bosse[i] === b)); });
    buehne.replaceChildren(bossKarte(b, kontext));
  }
  zeige(bosse.find(function (b) { return b.name === bossAuswahl[kontext]; }) || bosse[0]);
  return el("div", {}, [el("div", { class: "boss-auswahl" }, knoepfe), buehne]);
}

function bossKarte(b, kontext) {
  if (bossKampfDarstellung && bossKampfDarstellung.entfernen) bossKampfDarstellung.entfernen(); else if (bossKampfAbbrechen) bossKampfAbbrechen();
  var lpText = el("div", { class: "text" });
  var spur = el("div", { class: "boss-lp-spur" });
  var rest = el("div", { class: "rest" });
  var bild = el("div", { class: "bossbild" + (b.bild ? " gezeichnet" : ""), text: b.bild ? "" : b.emoji });
  if (b.bild) bild.innerHTML = b.bild; // Feste Illustration vom eigenen Server.
  var illustriert = !!bild.querySelector(".boss-illustriert");
  var auftrittProfil = bossAuftrittProfil(b.reaktion && b.reaktion.motiv, b.stufe);
  if (illustriert) bild.classList.add("neu");
  var reaktionGeladen = !!(b.reaktion && !b.reaktion.atlas), erwarteteBossPose = "bereit", sequenzAktiv = null, sequenzMarke = 0, rig = null, rigBelebt = false, rigWucht = 1, rigSofort = true;
  var sequenzen = b.name === "Der innere Schweinehund" && b.stufe === 1 && b.reaktion && b.reaktion.sequenzen || {};
  var sequenzLaden = bossSequenzenLaden(sequenzen);
  // Früh laden; auf langsamen Verbindungen bleibt die neutrale Figur bis dahin sichtbar.
  if (b.reaktion && b.reaktion.atlas) {
    var vorladen = new Image();
    vorladen.onload = function () {
      reaktionGeladen = true;
      if (arena && arena.isConnected && !sequenzAktiv && !bild.querySelector('.boss-sequenzpose,.boss-schwein-netz')) setzeBossPose(erwarteteBossPose);
    };
    vorladen.src = b.reaktion.atlas;
  }
  var platz = el("div", { class: "bossplatz boss-buehne" }, [bild]);
  var kamera = el("div", { class: "boss-kamera" }, [platz]);
  var figuren = b.figuren || {};
  function figurBild(nr, pose) {
    var svg = nr != null && figuren[nr] && (figuren[nr][pose] || figuren[nr].bereit);
    if (!svg) return null;
    var f = el("div", { class: "figur", "data-pose": pose });
    f.innerHTML = svg;
    return f;
  }
  function stellePose(zelle, pose) {
    var k = zelle._k, alt = zelle.querySelector(".figur");
    var neu = k && figurBild(k.figur, pose);
    if (alt && neu) alt.replaceWith(neu);
  }
  var reihe = el("div", { class: "kaempfer" }, b.kaempfer.map(function (k) {
    var bildchen = figurBild(k.figur, "bereit");
    var zelle = el("div", { class: (k.ich ? "ich" : "") + (bildchen ? " mitfigur" : "") }, [
      bildchen || el("div", { class: "avatar", style: "background:" + farbe(k.name), text: initialen(k.name) }),
      el("div", { class: "name", text: k.name }), el("div", { class: "schaden", text: "−" + zahl(k.schaden, 0) })
    ]);
    zelle._k = k;
    return zelle;
  }));
  (b.pennen || []).forEach(function (p) {
    var f = figurBild(p.figur, "ko");
    if (!f) return;
    f.appendChild(el("div", { class: "zzz", text: "Zzz" }));
    reihe.appendChild(el("div", { class: "mitfigur pennt" + (p.ich ? " ich" : "") }, [f, el("div", { class: "name", text: p.name }), el("div", { class: "schaden", text: "pennt" })]));
  });
  if (!b.kaempfer.length) reihe.appendChild(el("div", { class: "hint", style: "width:auto;color:#ddd", text: "Noch keiner hat sich getraut." }));
  var status = el("div", { class: "boss-kampf-status", role: "status", "aria-live": "polite" });
  var arena = el("div", { class: "arena boss-arcade" + (b.stufe === 2 ? " stufe2" : b.bis ? " weihnachten" : "") + (illustriert ? " illustriert" : ""), "data-kampfphase": "bereit" }, [
    el("div", { class: "lp" }, [spur, rest, lpText]), kamera, status, reihe
  ]);
  var festlich = !!b.bis;
  if (festlich) bossFestDeko().reverse().forEach(function (d) { arena.insertBefore(d, arena.firstChild); });
  var info = el("div", { class: "bossinfo" });
  var nochmal = el("button", { class: "knopf leise", text: "↻ Nochmal kämpfen", onclick: function () { spiele(true); } });
  var skip = el("button", { class: "knopf leise", text: "Überspringen", onclick: function () { abbrechen(); starteRuhe(); } });
  var steuerung = el("div", { class: "boss-steuerung" }, [skip, nochmal]);
  var karteElement = karte(bossTitel(b), [el("div", { class: "gross", style: "font-size:20px", text: b.name }), arena, info, steuerung]);
  var auftrittSchluessel = JSON.stringify([kontext || "", b.name, b.woche, b.stufe]);
  var durchlauf = 0, animationen = new Set(), wartende = new Map(), angreifer = null, quelle = null, ruheAktiv = false, ruheMarke = 0, ruheIndex = 0, ruheBlick = 0, gezeigterSchaden = b.schaden;
  var schluessel = JSON.stringify([kontext || "", b.name, b.woche, b.stufe, b.schaden, b.besiegt, b.kaempfer.map(function (k) { return [k.name, k.schaden]; })]);
  function bewegung() { return BEWEGUNG && !(bossBewegungsWahl && bossBewegungsWahl.matches); }
  function gueltig(lauf) { return lauf === durchlauf && arena.isConnected && !document.hidden && bewegung(); }
  // Weihnachtsboss: WebGL-Bühne (kekskampf.js). Bis sie geladen ist und falls sie ausfällt, bleibt die gezeichnete Figur.
  var keks = null, keksLaden = null, ohneKeks = false;
  function keksOrte() {
    var a = arena.getBoundingClientRect(), p = platz.getBoundingClientRect(), team = [], schlaefer = [];
    Array.prototype.forEach.call(reihe.children, function (z) {
      var f = z.querySelector(".figur, .avatar"); if (!f) return;
      var r = f.getBoundingClientRect(); (z._k ? team : schlaefer).push({ x: r.left - a.left + r.width / 2, y: r.bottom - a.top - 2 });
    });
    return { b: Math.max(200, a.width), h: Math.max(300, a.height), bodenY: p.bottom - a.top - 62, mitte: a.width / 2, team: team, schlaefer: schlaefer };
  }
  function keksWeg() { if (keks) keks.zerstoere(); keks = null; }
  function keksVorbereiten() {
    if (!b.keks || !keksBuehne.moeglich() || !bewegung()) return Promise.resolve(false);
    if (!keksLaden) keksLaden = keksBuehne.baue(arena, Object.assign({}, b, { beiVerlust: function () { durchlauf++; reinigen(); keksWeg(); endstand(false); } }), keksOrte).then(function (k) {
      // Zu spät geladen: Der gezeichnete Kampf läuft schon, die Bühne kommt beim nächsten Mal.
      if (!arena.isConnected || ohneKeks) { k.zerstoere(); keksLaden = null; return false; }
      keks = k; keks.zeige(b.schaden, b.besiegt, festFeuerwerk()); keks.starte(); return true;
    }, function (fehler) { console.warn("Kekskampf-Bühne nicht verfügbar", fehler); arena.classList.remove("keks"); arena.querySelectorAll(".keks-leinwand").forEach(function (e) { e.remove(); }); return false; });
    return keksLaden.then(function () { return !!keks; });
  }
  function festFeuerwerk() { return festlich && (b.besiegt || !!(b.aktiv && b.festtag && b.festtag.feuerwerk)); }
  async function keksKampf(lauf, anteil) {
    keks.beginne(); phase("auftritt"); status.textContent = "Der Boss betritt die Arena!";
    var schild = el("div", { class: "boss-auftritt", "aria-hidden": "true" }, [el("span", { class: "boss-auftritt-stufe", text: "FROHES FEST" }), el("strong", { text: b.name })]); platz.appendChild(schild);
    bewegen(schild, [{ opacity: 0, transform: "translateX(-25px) skewX(-5deg)" }, { opacity: 1, transform: "translateX(0) skewX(0deg)" }], { duration: 260, easing: "ease-out" }, lauf);
    var da = await keks.auftritt(); schild.remove(); if (!da || !gueltig(lauf)) return false;
    bossAuftrittGezeigt[auftrittSchluessel] = true;
    var summe = 0, anzahl = b.kaempfer.length;
    for (var i = anzahl - 1; i >= 0; i--) {
      var k = b.kaempfer[i]; summe += k.schaden * anteil;
      var letzter = b.besiegt && summe >= b.lebenspunkte - 1e-6;
      status.textContent = k.name + " greift an · " + (anzahl - i) + " / " + anzahl; phase("vorsturm");
      var stand = summe, ok = await keks.angriff(i, { schaden: k.schaden, summe: stand, wucht: bossTrefferWucht(k.schaden, b.lebenspunkte).rueckstoss, letzter: letzter }, function () { phase("schlag"); setzeLp(stand, false); });
      if (!ok || !gueltig(lauf)) return false;
      if (letzter) { phase("finale"); status.textContent = "K.O.!"; return await keks.ko(i) && gueltig(lauf); }
    }
    return true;
  }
  function phase(name) { arena.setAttribute("data-kampfphase", name); }
  function reinigen() {
    rigBelebt = false; rigSofort = true; if (rig) rig.stop();
    ruheMarke++; ruheAktiv = false; sequenzMarke++; sequenzAktiv = null;
    if (keks) keks.halte();
    animationen.forEach(function (a) { a.cancel(); }); animationen.clear();
    wartende.forEach(function (resolve, id) { clearTimeout(id); resolve(false); }); wartende.clear();
    if (angreifer) angreifer.remove(); angreifer = null;
    if (quelle) quelle.style.visibility = ""; quelle = null;
    arena.classList.remove("boss-hitstop", "boss-laeuft");
    arena.querySelectorAll(".zahl, .trefferfunken, .boss-ring, .boss-staub, .boss-ko, .boss-schnipsel, .boss-auftritt, .boss-pff, .boss-bodenwelle").forEach(function (e) { e.remove(); });
  }
  function warte(ms, lauf) {
    return new Promise(function (resolve) {
      var id = setTimeout(function () { wartende.delete(id); resolve(gueltig(lauf)); }, ms);
      wartende.set(id, resolve);
    });
  }
  function bewegen(element, frames, optionen, lauf) {
    if (!gueltig(lauf)) return Promise.resolve(false);
    var a = element.animate(frames, Object.assign({ fill: "forwards" }, optionen));
    animationen.add(a);
    return a.finished.then(function () { return gueltig(lauf); }, function () { return false; });
  }
  function setzeBossPose(pose) {
    erwarteteBossPose = pose;
    if (pose === 'ko' && sequenzVerfuegbar('niederlage')) { sequenzBild('niederlage', sequenzen.niederlage.bilder.length - 1); bild.setAttribute('data-boss-pose', 'ko'); return; }
    if (pose === 'bereit') { var zustand = bossSchweinZustand(gezeigterSchaden, b.lebenspunkte), sequenz = zustand === 'nervoes' ? 'zustandNervoes' : zustand === 'knurrend' ? 'zustandKnurren' : 'zustandSelbstsicher'; if (sequenzVerfuegbar(sequenz)) { sequenzBild(sequenz, 0); if (rig) rig.bewegung(sequenz, 4300, 1); return; } }
    if (rig) rig.stop();
    bild.removeAttribute('data-boss-sequenz');
    var stufen = b.reaktion && b.reaktion.stufen, form = stufen && pose !== "ko" && stufen[bossKnabberStufe(gezeigterSchaden, b.lebenspunkte)];
    if (form) { bild.setAttribute("data-boss-pose", pose); bild.setAttribute("data-knabber", String(stufen.indexOf(form))); bild.innerHTML = form[pose]; return; }
    bild.removeAttribute("data-knabber");
    var svg = pose !== "bereit" && reaktionGeladen && b.reaktion && b.reaktion[pose];
    bild.setAttribute("data-boss-pose", svg ? pose : "bereit");
    if (b.bild) bild.innerHTML = svg || b.bild;
  }
  function sequenzVerfuegbar(name) { var s = sequenzen[name]; return !!(s && s.bilder && s.bilder.length && bossSequenzBereit.has(s.atlas)); }
  function sequenzBild(name, index, sofort) {
    var s = sequenzen[name], f = s && s.bilder[index]; if (!f || !sequenzVerfuegbar(name)) return false;
    if (!rig && typeof bossSchweinRig === 'function') rig = bossSchweinRig(bild, bossSequenzBilder, function () { return rigBelebt && arena.isConnected && !document.hidden && bewegung(); });
    var id = 'bosssequenz' + (++bossSequenzZaehler);
    bild.setAttribute('data-boss-pose', name + '-' + index); bild.setAttribute('data-boss-sequenz', name + '-' + index);
    if (rig) { rig.pose(s, f, name, index, !!sofort || rigSofort || !rigBelebt || !bewegung()); rigSofort = false; return true; }
    bild.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="boss-illustriert boss-reaktionspose boss-sequenzpose" viewBox="-30 -20 300 280"><svg x="0" y="0" width="240" height="240" viewBox="' + f.x + ' ' + f.y + ' ' + s.zelle + ' ' + s.zelle + '" overflow="hidden"><defs><clipPath id="' + id + '"><rect x="' + f.x + '" y="' + f.y + '" width="' + s.zelle + '" height="' + s.zelle + '"/></clipPath></defs><image clip-path="url(#' + id + ')" href="' + s.atlas + '" width="' + s.groesse + '" height="' + s.groesse + '"/></svg></svg>';
    return true;
  }
  async function spieleSequenz(name, lauf, beiBild) {
    if (!sequenzVerfuegbar(name) || !gueltig(lauf)) return false;
    var marke = ++sequenzMarke; sequenzAktiv = name;
    try {
      for (var i = 0; i < sequenzen[name].bilder.length; i++) {
        if (!gueltig(lauf) || marke !== sequenzMarke) return false;
        sequenzBild(name, i); if (i === 0 && rig) rig.bewegung(name, sequenzen[name].bilder.reduce(function (n, f) { return n + f.dauer; }, 0), rigWucht); if (beiBild) beiBild(i);
        if (!await warte(sequenzen[name].bilder[i].dauer, lauf)) return false;
      }
      return true;
    } finally { if (marke === sequenzMarke) sequenzAktiv = null; }
  }
  async function starteRuhe() {
    if (ruheAktiv || !sequenzen.ruheLinks || !b.aktiv || b.besiegt || !gueltig(durchlauf)) return;
    var marke = ++ruheMarke, lauf = durchlauf; ruheAktiv = true; rigBelebt = true; if (rig) rig.start(); bossKampfAbbrechen = abbrechen;
    try {
      while (marke === ruheMarke && gueltig(lauf)) {
        if (!await warte([6000, 7000, 8000][ruheIndex % 3], lauf) || marke !== ruheMarke) return;
        var art = ruheIndex++ % 3, name = art === 1 ? 'schnueffeln' : art === 2 ? 'einnicken' : 'ruheLinks';
        if (art === 0 && b.kaempfer.length) { var ziel = reihe.children[ruheBlick++ % b.kaempfer.length], p = ziel.getBoundingClientRect(), q = bild.getBoundingClientRect(); name = p.left + p.width / 2 < q.left + q.width / 2 ? 'ruheLinks' : 'ruheRechts'; }
        var zustand = bossSchweinZustand(gezeigterSchaden, b.lebenspunkte);
        if (zustand === 'nervoes' && sequenzen.zustandNervoes) name = 'zustandNervoes';
        else if (zustand === 'knurrend' && art === 2 && sequenzen.zustandKnurren) name = 'zustandKnurren';
        if (!sequenzVerfuegbar(name)) continue;
        phase('ruhe'); if (!await spieleSequenz(name, lauf) || marke !== ruheMarke) return;
        setzeBossPose('bereit'); phase('ende');
      }
    } finally { if (marke === ruheMarke) { ruheAktiv = false; if (bossKampfAbbrechen === abbrechen) bossKampfAbbrechen = null; } }
  }
  function schnipsel(final, lauf, anzahlTreffer) {
    if (!b.reaktion) return;
    var motive = {
      sofa: { teile: ["kissen", "polster", "polster"], hoehe: .6 },
      chips: { teile: ["chip"], hoehe: .24 },
      schweinehund: { teile: ["tropfen", "staub", "staub"], hoehe: .45 },
      doenerteller: { teile: ["salat", "tomate", "pommes", "kraut"], hoehe: .5 },
      bierbauch: { teile: ["schaum", "schaum", "hopfen"], hoehe: .45 },
      lieferdienst: { teile: ["karton", "zettel", "tuete"], hoehe: .4 },
      gemuetlich: { teile: ["glanz", "fell", "knopf"], hoehe: .35 },
      plaetzchen: { teile: ["kruemel", "kruemel", "guss"], hoehe: .5 }
    };
    var motiv = motive[b.reaktion.motiv];
    if (!motiv) return;
    var layer = el("div", { class: "boss-schnipsel", "aria-hidden": "true" });
    var p = platz.getBoundingClientRect(), r = bild.getBoundingClientRect();
    var cx = r.left - p.left + r.width / 2, cy = r.top - p.top + r.height * motiv.hoehe;
    platz.appendChild(layer);
    var anzahl = final ? 12 : anzahlTreffer || 6;
    for (var i = 0; i < anzahl; i++) {
      var art = motiv.teile[i % motiv.teile.length];
      var teil = el("span", { class: "boss-splitter boss-splitter-" + art });
      if (art === "chip") teil.innerHTML = '<svg viewBox="0 0 28 24"><path d="M3 18Q-1 6 11 3Q23-2 25 9Q30 22 16 22Z" fill="#ffd447" stroke="#ae6417" stroke-width="2"/><path d="M7 8L16 18M13 6L22 15" stroke="#e5a429" stroke-width="2"/></svg>';
      teil.style.left = cx + "px"; teil.style.top = cy + "px"; layer.appendChild(teil);
      var richtung = i % 2 ? 1 : -1, dx = richtung * (28 + (i % 5) * (final ? 21 : 13));
      var hoch = -(30 + (i % 4) * 13), unten = final ? 110 - i % 3 * 16 : 35 + i % 4 * 11;
      bewegen(teil, [
        { transform: "translate(-50%,-50%) scale(.4) rotate(0deg)", opacity: 0 },
        { transform: "translate(" + dx * .45 + "px," + hoch + "px) scale(1) rotate(" + richtung * 65 + "deg)", opacity: 1, offset: .35 },
        { transform: "translate(" + dx + "px," + unten + "px) scale(.8) rotate(" + richtung * 165 + "deg)", opacity: 0 }
      ], { duration: final ? 1000 : 650, easing: "ease-out" }, lauf);
    }
    warte(final ? 1050 : 700, lauf).then(function () { layer.remove(); });
  }
  async function auftritt(lauf) {
    if (sequenzen.auftritt) {
      await Promise.race([sequenzLaden, warte(600, lauf)]); if (!gueltig(lauf)) return false;
      if (sequenzVerfuegbar('auftritt')) {
        phase('auftritt'); status.textContent = 'Der innere Schweinehund · Morgen reicht auch!';
        var spruch = el('div', { class: 'boss-auftritt boss-schwein-spruch', 'aria-hidden': 'true' }, [el('span', { class: 'boss-auftritt-stufe', text: 'BOSS-WOCHE ' + b.woche }), el('strong', { text: 'Morgen reicht auch!' })]); platz.appendChild(spruch);
        var ok = await Promise.all([
          spieleSequenz('auftritt', lauf),
          bewegen(bild, [{ opacity: 0, transform: 'translate(-75px,4px)' }, { opacity: 1, transform: 'translate(-45px,0)', offset: .2 }, { opacity: 1, transform: 'translate(0,0)', offset: .7 }, { opacity: 1, transform: 'translate(0,0)' }], { duration: 1800, easing: 'ease-in-out' }, lauf)
        ]);
        if (!ok.every(Boolean)) return false;
        setzeBossPose('bereit');
        if (!await bewegen(spruch, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 }, lauf)) return false;
        spruch.remove(); bossAuftrittGezeigt[auftrittSchluessel] = true; return true;
      }
    }
    phase("auftritt"); status.textContent = b.stufe === 2 ? "Er ist zurück. Aufgepumpt!" : "Der Boss betritt die Arena!";
    var schild = el("div", { class: "boss-auftritt", "aria-hidden": "true" }, [
      el("span", { class: "boss-auftritt-stufe", text: b.stufe === 2 ? "STUFE 2 · AUFGEPUMPT" : b.bis ? "FROHES FEST" : "BOSS-WOCHE " + b.woche }),
      el("strong", { text: b.name })
    ]);
    var staub = el("div", { class: "boss-staub boss-auftritt-staub boss-auftritt-effekt-" + auftrittProfil.motiv, "aria-hidden": "true" });
    platz.appendChild(schild); platz.appendChild(staub);
    bewegen(schild, [{ opacity: 0, transform: "translateX(-25px) skewX(-5deg)" }, { opacity: 1, transform: "translateX(0) skewX(0deg)" }], { duration: 260, easing: "ease-out" }, lauf);
    if (!await bewegen(bild, auftrittProfil.start, { duration: auftrittProfil.dauer, easing: auftrittProfil.easing }, lauf)) return false;
    phase("landung");
    bewegen(staub, [{ opacity: 0, transform: "scale(.2)" }, { opacity: .8, transform: "scale(1)", offset: .25 }, { opacity: 0, transform: "scale(1.8)" }], { duration: 600 }, lauf);
    var wucht = auftrittProfil.wucht;
    bewegen(kamera, [{ transform: "translateY(0)" }, { transform: "translateY(" + wucht + "px)" }, { transform: "translateY(" + -wucht / 3 + "px)" }, { transform: "translateY(0)" }], { duration: 230 }, lauf);
    if (!await bewegen(bild, auftrittProfil.ende, { duration: auftrittProfil.erholung, easing: "ease-out" }, lauf)) return false;
    if (!await bewegen(schild, [{ opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: "translateX(25px)" }], { duration: 220 }, lauf)) return false;
    schild.remove(); staub.remove();
    bossAuftrittGezeigt[auftrittSchluessel] = true;
    return true;
  }
  function setzeLp(schaden, sofort) {
    gezeigterSchaden = schaden; if (sequenzen.zustandSelbstsicher) arena.setAttribute('data-schwein-zustand', bossSchweinZustand(schaden, b.lebenspunkte));
    var prozent = Math.max(0, Math.min(100, (b.lebenspunkte - schaden) / Math.max(1, b.lebenspunkte) * 100));
    arena.classList.toggle("boss-lp-sofort", !!sofort);
    rest.style.width = prozent + "%"; spur.style.width = prozent + "%";
    lpText.textContent = zahl(Math.max(0, b.lebenspunkte - schaden), 0) + " / " + zahl(b.lebenspunkte, 0) + " LP";
  }
  function endstand(animiert, beleben) {
    rigBelebt = !!beleben && b.aktiv && !b.besiegt && bewegung() && !document.hidden;
    setzeLp(b.schaden, !animiert);
    setzeBossPose(b.besiegt ? "ko" : "bereit");
    platz.querySelectorAll(".stempel").forEach(function (e) { e.remove(); });
    platz.classList.toggle("tot", !!b.besiegt);
    arena.classList.toggle("feuerwerk", festFeuerwerk());
    if (keks && !animiert) keks.zeige(b.schaden, b.besiegt, festFeuerwerk());
    reihe.querySelectorAll(".boss-team-jubel").forEach(function (e) { e.classList.remove("boss-team-jubel"); });
    Array.prototype.forEach.call(reihe.children, function (z) {
      if (z._k) { stellePose(z, b.besiegt ? "jubel" : "bereit"); if (b.besiegt && animiert) z.classList.add("boss-team-jubel"); }
    });
    if (b.besiegt) platz.appendChild(el("div", { class: "stempel sieg", text: "BESIEGT" }));
    else if (!b.aktiv) platz.appendChild(el("div", { class: "stempel niederlage", text: "ÜBERLEBT" }));
    var texte = [];
    if (b.besiegt) texte.push(el("p", { class: "boss-belohnung", text: "Erledigt! +" + b.bonus + " Punkte für alle, die mitgeprügelt haben." }));
    else if (b.aktiv) texte.push(el("p", { text: "Noch " + zahl(Math.max(0, b.lebenspunkte - b.schaden), 0) + " Lebenspunkte. Hau rein, jeder Lastpunkt bis " + (b.bis ? "zum " + datum(b.bis) : "Sonntag") + " ist Schaden. Fällt er, gibt's +" + b.bonus + " Punkte." }));
    if (b.aktiv && !b.besiegt && b.festtag) texte.push(el("p", { text: "🎁 Heute " + b.festtag.name + ": jede Einheit macht " + zahl(b.festtag.faktor) + "× Schaden." }));
    if (b.genascht) texte.push(el("p", { text: "🍪 " + zahl(b.genascht, 0) + " Lebenspunkte hat er sich an Tagen ohne Training zurückgefuttert." }));
    if (b.aktiv && b.schwaeche) texte.push(el("p", { text: "💥 Schwäche: " + b.schwaeche + ". Jede Einheit davon macht doppelten Schaden." }));
    if (b.aktiv && b.resistenz) texte.push(el("p", { text: "🛡 Abgehärtet gegen " + b.resistenz + ". Das macht nur halben Schaden." }));
    if (!b.besiegt && !b.aktiv) texte.push(el("p", { text: "Er hat überlebt und lacht euch aus. Kein Bonus." }));
    if (b.drueckeberger.length) texte.push(el("p", { class: "hint", text: "Versteckt sich hinter dem Sofa: " + b.drueckeberger.join(", ") }));
    info.replaceChildren.apply(info, texte);
    status.textContent = b.besiegt ? "K.O. – gemeinsam erledigt!" : !b.aktiv ? "Der Boss hat überlebt." : "Aktueller Kampfstand";
    phase("ende"); skip.hidden = true; nochmal.hidden = !bewegung();
    nochmal.textContent = b.kaempfer.length ? "↻ Nochmal kämpfen" : "↻ Auftritt ansehen";
    if (rig && !rigBelebt) rig.statisch();
    if (beleben) starteRuhe();
  }
  function abbrechen() {
    if (arena.isConnected) { bossGezeigt[schluessel] = true; bossAuftrittGezeigt[auftrittSchluessel] = true; }
    durchlauf++; reinigen(); endstand(false);
    if (bossKampfAbbrechen === abbrechen) bossKampfAbbrechen = null;
  }
  async function finale(lauf) {
    if (sequenzVerfuegbar('niederlage')) {
      phase('finale'); status.textContent = 'Ein letzter großer Grunzer …';
      var ok = await spieleSequenz('niederlage', lauf, function (i) {
        if (i === 1) {
          status.textContent = 'Nur ein kleines Pff …';
          var pff = el('span', { class: 'boss-pff', text: 'Pff', 'aria-hidden': 'true' }); platz.appendChild(pff);
          bewegen(pff, [{ opacity: 0, transform: 'translateY(4px) scale(.6)' }, { opacity: 1, transform: 'translateY(-4px) scale(1)', offset: .4 }, { opacity: 0, transform: 'translateY(-16px) scale(.9)' }], { duration: 650 }, lauf);
          schnipsel(true, lauf);
        }
        if (i === 2) bewegen(bild, [{ transform: 'translateY(0)' }, { transform: 'translateY(14px)' }], { duration: 380, easing: 'ease-out' }, lauf);
        if (i === 3) {
          bild.setAttribute('data-boss-pose', 'ko'); status.textContent = 'K.O.!';
          var ko = el('div', { class: 'boss-ko', text: 'K.O.!', 'aria-hidden': 'true' }); platz.appendChild(ko);
          bewegen(ko, [{ opacity: 0, transform: 'scale(1.4) rotate(-8deg)' }, { opacity: 1, transform: 'scale(1) rotate(-8deg)' }], { duration: 240 }, lauf);
        }
      });
      if (ok) setzeBossPose('ko'); return ok;
    }
    phase("finale"); status.textContent = "K.O.!";
    arena.classList.toggle("feuerwerk", !!b.bis);
    var eigen = !!(b.reaktion && b.reaktion.ko);
    if (eigen) { setzeBossPose("ko"); schnipsel(true, lauf); }
    var ko = el("div", { class: "boss-ko", text: "K.O.!", "aria-hidden": "true" });
    var staub = el("div", { class: "boss-staub", "aria-hidden": "true" });
    platz.appendChild(staub); platz.appendChild(ko);
    bewegen(ko, [{ opacity: 0, transform: "scale(1.8) rotate(-12deg)" }, { opacity: 1, transform: "scale(1) rotate(-8deg)" }], { duration: 240, easing: "cubic-bezier(.2,.8,.4,1)" }, lauf);
    bewegen(staub, [{ opacity: 0, transform: "scale(.3)" }, { opacity: .8, offset: .35, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.7)" }], { duration: 700 }, lauf);
    if (eigen) return bewegen(bild, [
      { transform: "translateY(-6px) rotate(-5deg) scale(1.06)", opacity: 1 },
      { transform: "translateY(20px) rotate(3deg) scale(1.03,.93)", opacity: 1, offset: .65 },
      { transform: "translateY(14px) rotate(0deg) scale(1)", opacity: 1 }
    ], { duration: 850, easing: "ease-out" }, lauf);
    return bewegen(bild, [{ transform: "translateY(-8px) rotate(-6deg) scale(1.03)" }, { transform: "translateY(22px) rotate(11deg) scale(.96,.64)", offset: .7 }, { transform: "translateY(35px) rotate(15deg) scale(.94,.55)", opacity: .4 }], { duration: 720, easing: "cubic-bezier(.2,0,.7,1)" }, lauf);
  }
  async function spiele(erzwingen) {
    durchlauf++; reinigen();
    var lauf = durchlauf;
    if (!bewegung() || document.hidden || (bossGezeigt[schluessel] && !erzwingen)) { endstand(false, true); return; }
    bossKampfAbbrechen = abbrechen; rigBelebt = true; phase('laden'); status.textContent = 'Die Arena wird vorbereitet …';
    skip.hidden = false; nochmal.hidden = true;
    setzeLp(0, true); setzeBossPose("bereit");
    platz.classList.remove("tot"); platz.querySelectorAll(".stempel").forEach(function (e) { e.remove(); });
    reihe.querySelectorAll(".boss-team-jubel").forEach(function (e) { e.classList.remove("boss-team-jubel"); });
    Array.prototype.forEach.call(reihe.children, function (z) { if (z._k) stellePose(z, "bereit"); });
    info.replaceChildren(); arena.classList.add("boss-laeuft");
    // Hat er sich etwas zurückgenascht, trägt jeder Treffer anteilig weniger, damit der Balken beim echten Stand endet
    var brutto = b.kaempfer.reduce(function (n, k) { return n + k.schaden; }, 0), anteil = b.genascht && brutto ? b.schaden / brutto : 1;
    var summe = 0, fertig = false;
    arena.classList.remove("feuerwerk");
    try {
      if (b.keks && await Promise.race([keksVorbereiten(), warte(4000, lauf).then(function () { return false; })])) {
        if (!gueltig(lauf) || !await keksKampf(lauf, anteil)) return;
        fertig = true; bossGezeigt[schluessel] = true; return;
      }
      if (!gueltig(lauf)) return;
      ohneKeks = !!b.keks;
      if ((!bossAuftrittGezeigt[auftrittSchluessel] || erzwingen) && !await auftritt(lauf)) return;
      var folge = b.kaempfer.map(function (k, i) { return i; }).reverse();
      for (var n = 0; n < folge.length; n++) {
        if (!gueltig(lauf)) return;
        var zelle = reihe.children[folge[n]], k = zelle._k;
        var wucht = bossTrefferWucht(k.schaden, b.lebenspunkte), schwein = !!sequenzen.auftritt;
        rigWucht = 1 + Math.min(1, Math.max(0,k.schaden) / Math.max(1,b.lebenspunkte) * 4);
        if (schwein) { wucht.rueckstoss *= 1.3; wucht.kamera = Math.min(6, wucht.kamera * 1.2); wucht.pause = Math.min(130, wucht.pause + 15); wucht.ring *= 1.15; }
        quelle = zelle.querySelector(".figur, .avatar");
        var ziel = figurBild(k.figur, "bereit") || el("div", { class: "avatar", style: "background:" + farbe(k.name), text: initialen(k.name) });
        angreifer = el("div", { class: "boss-angreifer" + (k.ich ? " boss-angreifer-ich" : ""), "aria-hidden": "true" }, [ziel]);
        angreifer._k = k;
        var p = platz.getBoundingClientRect(), q = quelle.getBoundingClientRect();
        var zielX = p.width / 2 - 112, zielY = p.height - 144;
        var dx = q.left + q.width / 2 - p.left - zielX - 43;
        var dy = q.top + q.height - p.top - zielY - 128;
        var ursprung = "translate(" + dx + "px," + dy + "px) scale(" + (q.width / 86) + ")";
        angreifer.style.left = zielX + "px"; angreifer.style.top = zielY + "px";
        platz.appendChild(angreifer); quelle.style.visibility = "hidden";
        status.textContent = k.name + " greift an · " + (n + 1) + " / " + folge.length;
        phase("vorsturm");
        if (!await bewegen(angreifer, [{ transform: ursprung }, { transform: "translate(-8px,0) scale(1)" }], { duration: 380, easing: "cubic-bezier(.15,.7,.3,1)" }, lauf)) return;
        phase("ausholen");
        if (!await bewegen(angreifer, [{ transform: "translate(-8px,0) rotate(0deg)" }, { transform: "translate(-22px,4px) rotate(-9deg) scale(.98,1.03)" }], { duration: schwein ? 255 : 220, easing: "ease-in" }, lauf)) return;
        stellePose(angreifer, "schlag"); phase("schlag");
        if (!await bewegen(angreifer, [{ transform: "translate(-22px,4px) rotate(-9deg)" }, { transform: "translate(28px,-24px) rotate(5deg) scale(1.08)" }], { duration: schwein ? 90 : 115, easing: "ease-in" }, lauf)) return;
        summe += k.schaden * anteil;
        var toedlich = b.besiegt && summe >= b.lebenspunkte - 1e-6;
        var trefferArt = toedlich ? 'trefferFinal' : bossSchweinTreffer(k.schaden, b.lebenspunkte);
        if (sequenzVerfuegbar(trefferArt)) sequenzBild(trefferArt, 0, true); else setzeBossPose('treffer');
        setzeLp(summe, false); phase("trefferpause"); arena.classList.add("boss-hitstop");
        var funken = el("div", { class: "trefferfunken", "aria-hidden": "true" });
        var ring = el("div", { class: "boss-ring", "aria-hidden": "true" });
        var schaden = el("div", { class: "zahl", text: "−" + zahl(k.schaden, 0) });
        funken.style.width = funken.style.height = wucht.funken + "px";
        ring.style.width = ring.style.height = wucht.ring + "px";
        schaden.style.fontSize = wucht.schrift + "px";
        platz.appendChild(funken); platz.appendChild(ring); platz.appendChild(schaden);
        if (schwein && k.schaden / Math.max(1,b.lebenspunkte) >= .1) {
          var bodenwelle = el('div', { class: 'boss-bodenwelle', 'aria-hidden': 'true' }); platz.appendChild(bodenwelle);
          bewegen(bodenwelle, [{ opacity: .8, transform: 'translateX(-50%) scale(.4)' }, { opacity: 0, transform: 'translateX(-50%) scale(1.8)' }], { duration: 360 }, lauf).then(function (e) { e.remove(); }.bind(null, bodenwelle));
        }
        // Der Kontakt hält kurz still, bevor Rückstoß und Kameraruck einsetzen.
        if (!await warte(wucht.pause + (toedlich ? 30 : 0), lauf)) return;
        arena.classList.remove("boss-hitstop"); phase("rueckstoss");
        schnipsel(false, lauf, wucht.partikel);
        var ruck = wucht.kamera, weg = wucht.rueckstoss;
        bewegen(kamera, [{ transform: "translate(0,0)" }, { transform: "translate(" + -ruck + "px," + ruck / 2 + "px)" }, { transform: "translate(" + ruck + "px," + -ruck / 2 + "px)" }, { transform: "translate(" + -ruck / 2 + "px,0)" }, { transform: "translate(0,0)" }], { duration: 220 }, lauf);
        // Beide Rückbewegungen abschließen, bevor die K.O.-Animation den Boss übernimmt.
        var reaktionen = await Promise.all([
          sequenzVerfuegbar(trefferArt) ? spieleSequenz(trefferArt, lauf) : Promise.resolve(true),
          bewegen(bild, [{ transform: "translate(0,0)", filter: "brightness(1.2)" }, { transform: "translate(" + weg + "px," + -weg / 3 + "px) rotate(" + weg / 2.5 + "deg)", offset: .25 }, { transform: "translate(" + -weg / 3 + "px,0) rotate(" + -weg / 5 + "deg)", offset: .65 }, { transform: "translate(0,0)", filter: "brightness(1)" }], { duration: 280, easing: "ease-out" }, lauf),
          bewegen(angreifer, [{ transform: "translate(28px,-24px) rotate(5deg) scale(1.08)" }, { transform: "translate(0,0) rotate(0deg) scale(1)" }], { duration: 230, easing: "ease-out" }, lauf)
        ]);
        if (!reaktionen.every(Boolean)) return;
        if (toedlich) { if (!await finale(lauf)) return; }
        else { if (!await warte(55, lauf)) return; setzeBossPose("bereit"); }
        stellePose(angreifer, toedlich ? "jubel" : "bereit"); phase("rueckzug");
        if (!await bewegen(angreifer, [{ transform: "translate(0,0) scale(1)" }, { transform: ursprung }], { duration: 340, easing: "ease-in-out" }, lauf)) return;
        angreifer.remove(); angreifer = null; quelle.style.visibility = ""; quelle = null;
        platz.querySelectorAll(".zahl, .trefferfunken, .boss-ring").forEach(function (e) { e.remove(); });
        // Kein weiterer Angriff gegen einen bereits besiegten Boss.
        if (toedlich) break;
        if (!await warte(80, lauf)) return;
      }
      fertig = true;
      bossGezeigt[schluessel] = true;
    } finally {
      ohneKeks = false;
      if (lauf === durchlauf) {
        reinigen();
        if (arena.isConnected) endstand(fertig, true);
        if (keks && fertig) keks.beruhige(festFeuerwerk());
        if (bossKampfAbbrechen === abbrechen && !ruheAktiv) bossKampfAbbrechen = null;
      }
    }
  }
  Array.from(new Set(Object.values(sequenzen).map(function (s) { return s.atlas; }))).forEach(function (url) { bossSequenzCache.get(url).then(function () { if (arena.isConnected && !sequenzAktiv && arena.getAttribute('data-kampfphase') === 'ende') setzeBossPose(b.besiegt ? 'ko' : 'bereit'); }); });
  // Kein 0-LP-Zwischenstand beim Öffnen mit reduzierter Bewegung oder leerem Team.
  endstand(false);
  if (b.keks) requestAnimationFrame(function () { if (arena.isConnected) keksVorbereiten(); });
  bossKampfDarstellung = function () { if (arena.isConnected) { durchlauf++; reinigen(); endstand(false, true); } };
  bossKampfDarstellung.entfernen = function () { durchlauf++; reinigen(); keksWeg(); if (rig) { rig.destroy(); rig = null; } if (bossKampfAbbrechen === abbrechen) bossKampfAbbrechen = null; };
  if (b.buehne) spielBuehne.spiegle("boss", arena, b, schweinehundRegie);
  requestAnimationFrame(function () { if (arena.isConnected) spiele(false); });
  return karteElement;
}
