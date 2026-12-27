/* Kopfgeld bleibt bis zum Wochenabschluss offen; die Jagd folgt echten Lastwerten. */
var kopfgeldStaende = {}, kopfgeldAbbrechen = null, kopfgeldFensterbreite = window.innerWidth;
var kopfgeldBewegungsWahl = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
document.addEventListener("visibilitychange", function () { if (document.hidden && kopfgeldAbbrechen) kopfgeldAbbrechen(); });
window.addEventListener("resize", function () {
  if (window.innerWidth !== kopfgeldFensterbreite && kopfgeldAbbrechen) kopfgeldAbbrechen();
  kopfgeldFensterbreite = window.innerWidth;
});
if (kopfgeldBewegungsWahl && kopfgeldBewegungsWahl.addEventListener) kopfgeldBewegungsWahl.addEventListener("change", function (e) {
  if (e.matches && kopfgeldAbbrechen) kopfgeldAbbrechen();
  document.querySelectorAll('.ms-kopfgeld[data-kopfphase="ende"]').forEach(function (s) { s.querySelector(".kg-replay").disabled = e.matches; });
});
function kopfgeldWert(n) { return typeof n === "number" && Number.isFinite(n) ? Math.max(0, n) : 0; }
function kopfgeldLast(stand, id) { return kopfgeldWert(id === stand.gejagter ? stand.gejagterLast : (stand.lasten || {})[id]); }
function kopfgeldVorn(stand) {
  return Array.from(new Set(stand.jaeger || [])).filter(function (id) { return id !== stand.gejagter && kopfgeldLast(stand, id) > kopfgeldWert(stand.gejagterLast); });
}
function kopfgeldWechsel(vorher, station) {
  var s = station.stand, alt = kopfgeldVorn(vorher), neu = kopfgeldVorn(s);
  var ids = Array.from(new Set(Object.keys(vorher.lasten || {}).concat(Object.keys(s.lasten || {}), [s.gejagter, vorher.gejagter])));
  var korrektur = station.art === "korrektur" || vorher.gejagter !== s.gejagter || ids.some(function (id) { return kopfgeldLast(s, id) < kopfgeldLast(vorher, id); });
  return { korrektur: korrektur, training: !korrektur && station.art === "training" && ids.some(function (id) { return kopfgeldLast(s, id) > kopfgeldLast(vorher, id); }),
    dazu: korrektur ? [] : neu.filter(function (id) { return !alt.includes(id); }), weg: korrektur ? [] : alt.filter(function (id) { return !neu.includes(id); }) };
}
function kopfgeldFokus(stand, spieler, kandidaten) {
  var jagd = spieler.filter(function (sp) { return sp.id !== stand.gejagter && (!kandidaten || kandidaten.includes(sp.id)); });
  return jagd.slice().sort(function (x, y) { return Number(!!y.ich) - Number(!!x.ich) || kopfgeldLast(stand, y.id) - kopfgeldLast(stand, x.id); }).map(function (sp) { return sp.id; });
}
// Die ganze Route bleibt sichtbar. Formation und Abstand sind schematisch;
// die Reihenfolge folgt der Last, bei Gleichstand steht der Gejagte davor.
function kopfgeldWeg(p) {
  var punkte = [[12,32],[86,32],[86,52],[14,52],[14,72],[86,72],[86,92],[15,92]];
  var laengen = [], gesamt = 0;
  for (var i = 1; i < punkte.length; i++) { var l = Math.hypot((punkte[i][0]-punkte[i-1][0])*4, (punkte[i][1]-punkte[i-1][1])*4.2); laengen.push(l); gesamt += l; }
  var rest = Math.max(0, Math.min(1, p)) * gesamt;
  for (var j = 0; j < laengen.length; j++) {
    if (rest <= laengen[j] || j === laengen.length-1) { var t = rest/laengen[j]; return { x: punkte[j][0]+(punkte[j+1][0]-punkte[j][0])*t, y: punkte[j][1]+(punkte[j+1][1]-punkte[j][1])*t }; }
    rest -= laengen[j];
  }
}
function kopfgeldLaufplan(stand, spieler, skala) {
  var n = spieler.length, raum = Math.min(.68, Math.max(.16, n*.028));
  var sortiert = spieler.map(function (sp, i) { return { id:sp.id, index:i, last:kopfgeldLast(stand,sp.id) }; }).sort(function (x,y) {
    return x.last-y.last || Number(x.id === stand.gejagter)-Number(y.id === stand.gejagter) || x.index-y.index;
  });
  return new Map(sortiert.map(function (sp,i) {
    var fortschritt = .04 + (n>1 ? i/(n-1)*raum : raum/2) + Math.min(1,sp.last/Math.max(1,skala))*(.92-raum);
    var spur = (sp.index % (n>20 ? 4 : 3) - (n>20 ? 1.5 : 1))*(n>20 ? 3 : 1.7);
    var punkt = kopfgeldWeg(fortschritt);
    return [sp.id,{ fortschritt:fortschritt, spur:spur, x:punkt.x, y:punkt.y+spur }];
  }));
}
function kopfgeldLaufFrames(vor, nach) {
  var schritte = Math.max(1,Math.ceil(Math.abs(nach.fortschritt-vor.fortschritt)/.012)), frames=[];
  for(var i=0;i<=schritte;i++) { var t=i/schritte, punkt=kopfgeldWeg(vor.fortschritt+(nach.fortschritt-vor.fortschritt)*t); frames.push({left:punkt.x+"%",top:(punkt.y+vor.spur+(nach.spur-vor.spur)*t)+"%",offset:t}); }
  return frames;
}
function kopfgeldLaufZyklus() {
  return [[0,0],[-200,0],[0,-300],[-200,-300],[0,0]].map(function(p,i){return {transform:"translate("+p[0]+"px,"+p[1]+"px)",offset:i/4,easing:"steps(1,end)"};});
}
function kopfgeldBlickFrames(frames, fortschritt) {
  var p=kopfgeldWeg(fortschritt), naechster=kopfgeldWeg(Math.min(1,fortschritt+.01)), blick=naechster.x<p.x?-1:1;
  return frames.map(function(f,i){var dx=i+1<frames.length?parseFloat(frames[i+1].left)-parseFloat(f.left):0;if(Math.abs(dx)>.01)blick=dx<0?-1:1;return {transform:blick<0?"translate(200px,0) scaleX(-1)":"translate(0,0) scaleX(1)",offset:f.offset,easing:"steps(1,end)"};});
}
var kopfgeldBildCache = new Map(), kopfgeldBildFehler = new Set();
function kopfgeldLaufbilder(a) {
  var urls=new Set();a.spieler.forEach(function(sp){var svg=a.figuren&&a.figuren[sp.figur]&&a.figuren[sp.figur].laufen,m=svg&&/href="([^"]+)"/.exec(svg);if(m)urls.add(m[1]);});if(a.kulisse)urls.add(a.kulisse);var jagd=a.jagdBilder||{};[jagd.karte,jagd.wand].forEach(function(u){if(u)urls.add(u);});
  return Promise.all(Array.from(urls).map(function(url){if(!kopfgeldBildCache.has(url))kopfgeldBildCache.set(url,new Promise(function(ok){var bild=new Image();bild.onload=function(){kopfgeldBildFehler.delete(url);ok(true);};bild.onerror=function(){kopfgeldBildFehler.add(url);kopfgeldBildCache.delete(url);ok(false);};bild.src=url;}));return kopfgeldBildCache.get(url);}));
}
function kopfgeldFortsetzung(alt, neu) {
  if (!neu.length) return null;
  if (!alt || !alt.length || !alt.every(function (s, i) { return s === neu[i]; })) return 0;
  return alt.length === neu.length ? null : alt.length - 1;
}
function kopfgeldSignaturen(stationen) { return stationen.map(function (s) { return JSON.stringify([s.art, s.stand]); }); }
window.MINISPIEL_SZENEN = window.MINISPIEL_SZENEN || {};
window.MINISPIEL_SZENEN.kopfgeld = function (a) {
  if (kopfgeldAbbrechen) kopfgeldAbbrechen();
  var gesehen = kopfgeldStaende[a.id], spieler = new Map(a.spieler.map(function (sp) { return [sp.id, sp]; }));
  var aktuell = a.aktuell || { gejagter: null, gejagterLast: 0, jaeger: [], lasten: {} };
  var stationen = (a.verlauf || []).filter(function (s) { return !!s.stand; });
  if (!stationen.length) stationen = [{ zeitpunkt: null, art: "start", stand: aktuell }];
  var signaturen = kopfgeldSignaturen(stationen), skala = 1;
  [aktuell].concat(stationen.map(function (s) { return s.stand; })).forEach(function (s) {
    skala = Math.max(skala, kopfgeldWert(s.gejagterLast)); Object.keys(s.lasten || {}).forEach(function (id) { skala = Math.max(skala, kopfgeldLast(s, id)); });
  });
  var status = el("div", { class: "ms-status", role: "status", "aria-live": "polite" });
  var dekor = el("div", { class: "kg-dekor", "aria-hidden": "true" });
  if (a.jagdBilder) dekor.appendChild(el("img", { class: "kg-karte", src: a.jagdBilder.karte, alt: "" }));
  dekor.appendChild(el("span", {class:"kg-start",text:"START"})); dekor.appendChild(el("span", {class:"kg-versteck",text:"VERSTECK"}));
  var buehne = el("div", { class: "kg-buehne", "aria-hidden": "true" });
  var kino = el("div", {class:"kg-kino", "aria-hidden":"true"}); kino.hidden=true;
  var arena = el("div", { class: "kg-arena" }, [dekor, buehne, kino]);
  var zielWert = el("div", { class: "kg-zielwert" }), jagdWert = el("div", { class: "kg-jagdwert" });
  var roster = el("div", { class: "kg-roster", role: "list", "aria-label": "Kopfgeldjäger und ihre tatsächliche Wochenlast" });
  var fenster = el("div", { class: "kg-fenster", tabindex: "0", "aria-label": "Alle Kopfgeldjäger, seitlich scrollbar" }, [roster]);
  var zeit = el("div", { class: "ms-zeit" });
  var skip = el("button", { class: "knopf leise", text: "Überspringen" });
  var replay = el("button", { class: "knopf leise kg-replay", text: "↻ Nochmal ansehen" });
  var laden = el("button", { class: "knopf leise", text: "↻ Stand aktualisieren", onclick: function () { aktualisiereBombe(laden); } });
  var hinweis = el("p", { class: "kg-hinweis" });
  var root = el("section", { class: "ms-scene ms-kopfgeld", "aria-label": "Kopfgeldjagd auf der vollständigen Laufstrecke" }, [status, arena, el("div", { class: "kg-stand" }, [zielWert, jagdWert]), fenster, zeit, el("div", { class: "ms-steuerung" }, [skip, replay, laden]), hinweis]);
  var lauf = 0, animationen = new Set(), wartende = new Map();
  function bewegung() { return !(kopfgeldBewegungsWahl && kopfgeldBewegungsWahl.matches); }
  function gueltig(nr) { return nr === lauf && root.isConnected && !document.hidden && bewegung(); }
  function phase(p) { root.setAttribute("data-kopfphase", p); }
  function name(id) { return spieler.has(id) ? spieler.get(id).name : "Unbekannt"; }
  function z(n) { return n.toLocaleString("de-DE", { maximumFractionDigits: 2 }); }
  function reinigen() {
    animationen.forEach(function (anim) { anim.cancel(); }); animationen.clear();
    wartende.forEach(function (resolve, timer) { clearTimeout(timer); resolve(false); }); wartende.clear();
    buehne.replaceChildren(); arena.querySelectorAll(".kg-wand").forEach(function (w) { w.remove(); }); kino.replaceChildren(); kino.hidden=true; root.removeAttribute("data-kino"); arena.style.transform = ""; root.removeAttribute("data-ergebnis");
  }
  function warten(ms, nr) {
    return new Promise(function (resolve) { var timer = setTimeout(function () { wartende.delete(timer); resolve(gueltig(nr)); }, ms); wartende.set(timer, resolve); });
  }
  function bewegen(element, frames, optionen, nr) {
    if (!gueltig(nr)) return Promise.resolve(false);
    var anim = element.animate(frames, Object.assign({ fill: "forwards" }, optionen)); animationen.add(anim);
    return anim.finished.then(function () {
      if (!gueltig(nr)) return false;
      var letzter = frames[frames.length - 1]; ["transform", "opacity", "left", "top"].forEach(function (p) { if (letzter[p] != null) element.style[p] = letzter[p]; }); return true;
    }, function () { return false; }).finally(function () { animationen.delete(anim); anim.cancel(); });
  }
  // Ein kompletter gezeichneter Körper je Phase; keine zerschnittenen Gliedmaßen.
  function laufBewegung(e, nr, dauer, index, blickFrames) {
    pose(e,"laufen");var teile=[],tempo=400+(index%4)*30,atlas=e.querySelector(".bz-lauf-atlas"),spiegel=e.querySelector(".bz-lauf-spiegel");
    if(atlas&&kopfgeldBildFehler.has(atlas.getAttribute("href"))){pose(e,"bereit");atlas=null;spiegel=null;}
    if(atlas)teile.push(bewegen(atlas,kopfgeldLaufZyklus(),{duration:tempo,iterations:dauer/tempo,iterationStart:index%4/4},nr));
    else teile.push(bewegen(e.querySelector(".kg-koerper"),[{transform:"translateY(0)"},{transform:"translateY(-3px)"},{transform:"translateY(0)"}],{duration:tempo,iterations:dauer/tempo},nr));
    if(spiegel&&blickFrames)teile.push(bewegen(spiegel,blickFrames,{duration:dauer},nr));
    var staub=el("span",{class:"kg-trittstaub"});e.appendChild(staub);
    teile.push(bewegen(staub,[{opacity:0,transform:"translateX(4px) scale(.4)"},{opacity:.55,transform:"translateX(-4px) scale(1)",offset:.35},{opacity:0,transform:"translateX(-14px) scale(1.5)"}],{duration:tempo/2,iterations:dauer/(tempo/2),iterationStart:index%4/4},nr).then(function(ok){staub.remove();return ok;}));
    return Promise.all(teile).then(function(werte){return werte.every(Boolean);});
  }
  function stoppeFigur(e) {animationen.forEach(function(anim){var ziel=anim.effect&&anim.effect.target;if(ziel&&e.contains(ziel)){anim.cancel();animationen.delete(anim);}});e.querySelectorAll(".kg-trittstaub").forEach(function(s){s.remove();});}
  // ---------- Nahaufnahme ----------
  /** Öffnet das Kino über der verkleinerten Karte; `person` stellt eine große Figur hinein, `wucht` einen Comic-Schriftzug. */
  function kinoAuf(text, unterzeile, nr) {
    root.setAttribute("data-kino","true");kino.hidden=false;kino.replaceChildren();
    if(a.kulisse&&!kopfgeldBildFehler.has(a.kulisse)){var landschaft=el("img",{class:"kg-kino-kulisse",src:a.kulisse,alt:""});kino.appendChild(landschaft);bewegen(landschaft,[{transform:"translateX(0)"},{transform:"translateX(-9%)"}],{duration:3400},nr);}
    var k={titel:el("strong",{class:"kg-kino-titel",text:text}),unten:el("div",{class:"kg-kino-unten",text:unterzeile})};
    kino.appendChild(k.titel);kino.appendChild(k.unten);
    for(var i=0;i<5;i++){var linie=el("i",{class:"kg-tempostrich"});linie.style.top=(55+i*23)+"px";linie.style.left=(20+i%3*20)+"%";kino.appendChild(linie);bewegen(linie,[{transform:"translateX(70px)",opacity:0},{opacity:.65,offset:.2},{transform:"translateX(-100px)",opacity:0}],{duration:290,iterations:7,iterationStart:i/5},nr);}
    k.person=function(id,klasse,x){
      var e=el("div",{class:"kg-kino-person "+klasse,"data-id":id},[el("div",{class:"kg-koerper"},[minispielAvatar(a,id,"laufen")]),el("span",{class:"kg-kino-name",text:name(id)+(spieler.get(id).ich?" · Du":"")})]);
      e.style.left=x+"%";kino.appendChild(e);return e;
    };
    k.wucht=function(t,klasse){k.titel.hidden=true;var e=el("strong",{class:"kg-wucht "+(klasse||""),text:t});kino.appendChild(e);return bewegen(e,[{opacity:0,transform:"translateX(-50%) rotate(-9deg) scale(2.4)"},{opacity:1,transform:"translateX(-50%) rotate(-5deg) scale(.92)",offset:.6},{opacity:1,transform:"translateX(-50%) rotate(-5deg) scale(1)"}],{duration:260,easing:"ease-in"},nr);};
    bewegen(kino,[{opacity:0,transform:"translateY(-12px)"},{opacity:1,transform:"translateY(0)"}],{duration:180},nr);
    return k;
  }
  async function kinoZu(nr) {
    if(!await bewegen(kino,[{opacity:1},{opacity:0}],{duration:180},nr))return false;
    kino.replaceChildren();kino.hidden=true;root.removeAttribute("data-kino");kino.style.opacity="";return true;
  }
  /** Anlauf, zwei Umdrehungen über dem Kopf, Wurf. Der Gejagte läuft dabei weiter. */
  async function lassoWurf(k, jaeger, nr) {
    laufBewegung(jaeger,nr,620,0);
    if(!await bewegen(jaeger,[{left:"6%"},{left:"33%"}],{duration:620,easing:"cubic-bezier(.2,.6,.4,1)"},nr))return null;
    phase("lassowurf");k.titel.textContent="In Reichweite";stoppeFigur(jaeger);pose(jaeger,"schlag");
    var lasso=el("div",{class:"kg-kino-lasso"});kino.appendChild(lasso);
    if(!await bewegen(lasso,[{left:"40%",top:"32%",opacity:1,transform:"translate(-50%,-50%) rotate(-30deg) scale(.6)"},{left:"40%",top:"32%",opacity:1,transform:"translate(-50%,-50%) rotate(330deg) scale(.9)"}],{duration:300,iterations:2},nr))return null;
    phase("lassoflug");
    if(!await bewegen(lasso,[{left:"40%",top:"32%",transform:"translate(-50%,-50%) rotate(330deg) scale(.9)"},{left:"60%",top:"26%",transform:"translate(-50%,-50%) rotate(400deg) scale(1)"},{left:"76%",top:"56%",transform:"translate(-50%,-50%) rotate(430deg) scale(1.1)"}],{duration:400,easing:"ease-in"},nr))return null;
    return lasso;
  }
  async function einholen(hunter, ziel, nr) {
    if(!spieler.has(hunter)||!spieler.has(ziel))return true;
    var k=kinoAuf(name(hunter)+" holt auf","Die Jagd läuft weiter",nr), jaeger=k.person(hunter,"kg-kino-jaeger",6), gejagter=k.person(ziel,"kg-kino-ziel",76);
    laufBewegung(gejagter,nr,2400,2);
    var lasso=await lassoWurf(k,jaeger,nr);if(!lasso)return false;
    phase("reaktion");k.titel.textContent=name(ziel)+" reagiert blitzschnell";stoppeFigur(gejagter);pose(gejagter,"klettern");
    k.wucht("KNAPP VORBEI!");
    // Sprung über die Schlinge, die unter ihm im Sand landet
    var sprung=bewegen(gejagter.querySelector(".kg-koerper"),[{transform:"translate(0,0) rotate(0deg)",easing:"cubic-bezier(.2,.7,.4,1)"},{transform:"translate(5px,-40px) rotate(9deg)",offset:.42,easing:"cubic-bezier(.6,0,.8,.4)"},{transform:"translate(10px,0) rotate(0deg)"}],{duration:620},nr);
    if(!await bewegen(lasso,[{top:"56%",opacity:1,transform:"translate(-50%,-50%) rotate(430deg) scale(1.1)"},{top:"79%",opacity:1,transform:"translate(-50%,-50%) rotate(450deg) scale(1)",offset:.45},{top:"80%",opacity:0,transform:"translate(-50%,-50%) rotate(450deg) scale(1)"}],{duration:620},nr)||!await sprung)return false;
    lasso.remove();pose(gejagter,"laufen");k.unten.textContent=name(hunter)+" liegt davor · Kopfgeld noch offen";
    laufBewegung(gejagter,nr,700,2);bewegen(gejagter,[{left:"76%"},{left:"118%"}],{duration:620,easing:"ease-in"},nr);
    if(!await warten(560,nr))return false;
    return kinoZu(nr);
  }
  function kaefig(eltern, x, y) { var e=el("div",{class:"kg-kaefig"});e.style.left=x;e.style.top=y;eltern.appendChild(e);return e; }
  /** Wochenabschluss mit Siegern: Lasso sitzt, Ruck, Käfig drauf. */
  async function festnahme(vorn, nr) {
    var liste=kopfgeldFokus(aktuell,a.spieler,vorn), held=liste[0], ziel=aktuell.gejagter; if(!held)return true;
    var k=kinoAuf("Wochenabschluss",name(held)+(liste.length>1?" und "+(liste.length-1)+(liste.length===2?" weiterer":" weitere"):"")+" gegen "+name(ziel),nr);
    var helfer=liste.slice(1,3).map(function(id,i){var e=k.person(id,"kg-kino-helfer",-12);laufBewegung(e,nr,1500,i+1);bewegen(e,[{left:"-12%"},{left:(i?22:8)+"%"}],{duration:1300,easing:"ease-out"},nr).then(function(ok){if(ok){stoppeFigur(e);pose(e,"bereit");}});return e;});
    var jaeger=k.person(held,"kg-kino-jaeger",6), gejagter=k.person(ziel,"kg-kino-ziel",76);
    laufBewegung(gejagter,nr,2400,2);
    var lasso=await lassoWurf(k,jaeger,nr);if(!lasso)return false;
    phase("gefangen");k.titel.textContent="Das Lasso sitzt";stoppeFigur(gejagter);pose(gejagter,"ko");pose(jaeger,"ziehen");jaeger.classList.add("kg-kino-zieht");lasso.classList.add("kg-kino-zu");
    var zug=[{duration:760,easing:"cubic-bezier(.3,1.4,.5,1)"},nr];
    bewegen(lasso,[{left:"76%",top:"56%",transform:"translate(-50%,-50%) rotate(430deg) scale(1.1)"},{left:"68%",top:"58%",transform:"translate(-50%,-50%) rotate(430deg) scale(.8)"}],zug[0],nr);
    bewegen(jaeger.querySelector(".kg-koerper"),[{transform:"rotate(0deg)"},{transform:"rotate(-9deg)",offset:.35},{transform:"rotate(-3deg)"}],{duration:760},nr);
    if(!await bewegen(gejagter,[{left:"76%"},{left:"68%"}],zug[0],nr))return false;
    var zelle=kaefig(kino,"68%","206px");
    if(!await bewegen(zelle,[{transform:"translate(-50%,-100%) translateY(-210px)"},{transform:"translate(-50%,-100%) translateY(0)"}],{duration:300,easing:"cubic-bezier(.6,0,1,.7)"},nr))return false;
    phase("kaefig");lasso.remove();jaeger.classList.remove("kg-kino-zieht");[jaeger].concat(helfer).forEach(function(e){stoppeFigur(e);pose(e,"jubel");});
    bewegen(zelle,[{transform:"translate(-50%,-100%) translateY(0)"},{transform:"translate(-50%,-100%) translateY(-9px) rotate(2deg)",offset:.4},{transform:"translate(-50%,-100%) translateY(0)"}],{duration:260},nr);
    k.unten.textContent=name(ziel)+" sitzt · "+(liste.length===1?name(held)+" kassiert":liste.length+" Jäger kassieren");
    if(!await k.wucht("GESCHNAPPT!","kg-wucht-rot"))return false;
    if(!await warten(1300,nr))return false;
    return kinoZu(nr);
  }
  /** Wochenabschluss ohne Sieger: Die Verfolger fallen zurück, der Gejagte läuft in die Sonne. */
  async function flucht(nr) {
    var ziel=aktuell.gejagter, liste=kopfgeldFokus(aktuell,a.spieler).filter(function(id){return kopfgeldLast(aktuell,id)>0;}).slice(0,2);
    var k=kinoAuf("Wochenabschluss","Niemand hat mehr Last als "+name(ziel),nr);
    liste.slice().reverse().forEach(function(id,i){var n=liste.length-1-i,e=k.person(id,n?"kg-kino-helfer":"kg-kino-jaeger",n?10:32);laufBewegung(e,nr,900,i);bewegen(e,[{left:(n?10:32)+"%"},{left:(n?12:36)+"%",offset:.45},{left:(n?4:24)+"%"}],{duration:900},nr).then(function(ok){if(!ok)return;stoppeFigur(e);pose(e,"ko");bewegen(e,[{left:(n?4:24)+"%"},{left:"-30%"}],{duration:1100,easing:"ease-in"},nr);});});
    var gejagter=k.person(ziel,"kg-kino-ziel",52);laufBewegung(gejagter,nr,2700,2);
    if(!await bewegen(gejagter,[{left:"52%"},{left:"58%"}],{duration:900},nr))return false;
    phase("abgehaengt");k.titel.textContent="Abgehängt";
    if(!await bewegen(gejagter,[{left:"58%"},{left:"62%"}],{duration:900,easing:"ease-out"},nr))return false;
    phase("sonne");stoppeFigur(gejagter);pose(gejagter,"jubel");
    bewegen(gejagter.querySelector(".kg-koerper"),[{transform:"translateY(0)"},{transform:"translateY(-30px) rotate(-4deg)",offset:.45},{transform:"translateY(0)"}],{duration:560},nr);
    k.unten.textContent=name(ziel)+" ist unfassbar";
    if(!await k.wucht("ENTKOMMEN!"))return false;
    if(!await warten(1000,nr))return false;
    return kinoZu(nr);
  }
  function effekt(klasse, text) { var e = el("div", { class: "kg-effekt " + klasse, text: text || "" }); buehne.appendChild(e); return e; }
  function pose(e, p) { minispielSetzePose(e.querySelector(".ms-avatar"), a, e.getAttribute("data-id"), p); }
  function akteur(id, rolle, x, p, stand) {
    if (!spieler.has(id)) return null;
    var e = el("div", { class: "kg-akteur " + rolle, "data-id": id, "data-ich": String(!!spieler.get(id).ich) }, [
      el("div", { class: "kg-koerper" }, [minispielAvatar(a, id, p)]),
      el("div", { class: "kg-name", text: name(id), title: name(id) }),
      el("div", { class: "kg-rolle", text: (rolle.includes("kg-gejagter") ? "Gesucht" : "Jäger") + " · " + z(kopfgeldLast(stand, id)) + " Last" })
    ]);
    e.style.left = x + "%"; buehne.appendChild(e); return e;
  }
  function fokus(stand) {
    var vorn = kopfgeldVorn(stand); return kopfgeldFokus(stand, a.spieler, vorn.length ? vorn : undefined)[0] || null;
  }
  function laufplan(stand) { return kopfgeldLaufplan(stand,a.spieler,skala); }
  function zeichneJagd(stand, fertig) {
    buehne.querySelectorAll(".kg-akteur,.kg-kaefig").forEach(function (e) { e.remove(); });
    var plan=laufplan(stand), vorn=kopfgeldVorn(stand), bekannt=spieler.has(stand.gejagter), resultate=new Map();
    root.setAttribute("data-feld",a.spieler.length>20?"gross":a.spieler.length>8?"mittel":"normal");
    a.spieler.forEach(function(sp) {
      var ziel=sp.id===stand.gejagter, sieger=fertig&&a.abgeschlossen&&bekannt&&vorn.includes(sp.id);
      var p=plan.get(sp.id), pose=ziel&&fertig&&a.abgeschlossen ? vorn.length ? "ko":"jubel" : sieger?"jubel":"bereit";
      if(ziel&&fertig&&a.abgeschlossen&&!vorn.length) { var ende=kopfgeldWeg(1);p={x:ende.x,y:ende.y}; }
      var e=akteur(sp.id,"kg-route "+(ziel?"kg-gejagter":sieger?"kg-held":"kg-jaeger"),p.x,pose,stand);
      e.style.top=p.y+"%"; e.title=sp.name+" · "+z(kopfgeldLast(stand,sp.id))+" Last";
      if(ziel) e.appendChild(el("span",{class:"kg-gesucht",text:fertig&&a.abgeschlossen?vorn.length?"GEFASST":"FREI":"GESUCHT"}));
      resultate.set(sp.id,e);
    });
    if(fertig&&a.abgeschlossen&&bekannt&&vorn.length) zelle(plan.get(stand.gejagter));
    return resultate;
  }
  function zelle(p) { return kaefig(buehne,p.x+"%",p.y+"%"); }
  function zeichneListe(stand, fertig) {
    var vorn = kopfgeldVorn(stand), beendet = fertig && a.abgeschlossen && spieler.has(stand.gejagter);
    root.setAttribute("data-ziel", stand.gejagter || ""); root.setAttribute("data-vorn", String(vorn.length));
    zielWert.textContent = name(stand.gejagter) + " · " + z(kopfgeldWert(stand.gejagterLast)) + " Last";
    jagdWert.textContent = vorn.length + (vorn.length === 1 ? " Jäger liegt davor" : " Jäger liegen davor");
    hinweis.textContent = "Nur mehr Wochenlast reicht fürs Kopfgeld. Bei Gleichstand bleibt " + name(stand.gejagter) + " frei. Entscheidend ist der Wochenabschluss. Die Laufabstände sind schematisch.";
    roster.replaceChildren();
    a.spieler.filter(function (sp) { return sp.id !== stand.gejagter; }).forEach(function (sp) {
      var last = kopfgeldLast(stand, sp.id), hat = vorn.includes(sp.id), gleich = last === kopfgeldWert(stand.gejagterLast);
      var badge = hat ? beendet ? "Kassiert" : "Vorn" : gleich ? "Gleichauf" : "Aufholen";
      var balken = el("div", { class: "kg-balken", "aria-hidden": "true" }, [el("i"), el("b")]);
      balken.firstChild.style.width = Math.min(100, last / skala * 100) + "%";
      balken.lastChild.style.left = Math.min(100, kopfgeldWert(stand.gejagterLast) / skala * 100) + "%";
      roster.appendChild(el("div", { class: "kg-person" + (hat ? " kg-vorn" : ""), role: "listitem", "data-id": sp.id, "data-vorn": String(hat), "data-ich": String(!!sp.ich), "aria-label": sp.name + ", " + z(last) + " Last, " + badge }, [
        minispielAvatar(a, sp.id, beendet && hat ? "jubel" : "bereit"), el("span", { class: "kg-roster-name", text: sp.name + (sp.ich ? " · Du" : ""), title: sp.name }),
        el("span", { class: "kg-roster-last", text: z(last) }), el("span", { class: "kg-badge", text: badge }), balken
      ]));
    });
    if (!roster.children.length) roster.appendChild(el("p", { class: "kg-leer", text: a.spieler.length ? "Noch keine Verfolger dabei." : "Noch keine Spieler für die Jagd." }));
  }
  function zeigeJaeger(id) { var e = Array.from(roster.children).find(function (e) { return e.getAttribute("data-id") === id; }); if (e) fenster.scrollLeft = Math.max(0, e.offsetLeft + e.offsetWidth / 2 - fenster.clientWidth / 2); }
  function beschreibe(stand, fertig) {
    if (!a.spieler.length) return "Noch keine Spieler für die Kopfgeldjagd.";
    if (!spieler.has(stand.gejagter)) return "Der Gejagte ist aktuell nicht verfügbar.";
    var vorn = kopfgeldVorn(stand);
    if (fertig && a.abgeschlossen) return vorn.length ? (vorn.length === 1 ? name(vorn[0]) + " kassiert das Kopfgeld!" : vorn.length + " Jäger kassieren das Kopfgeld!") : name(stand.gejagter) + " ist entkommen! Niemand lag darüber.";
    return vorn.length ? vorn.length + (vorn.length === 1 ? " Jäger liegt vor " : " Jäger liegen vor ") + name(stand.gejagter) + ". Das Kopfgeld bleibt bis zum Abschluss offen." : name(stand.gejagter) + " ist frei. Gleichstand reicht den Jägern nicht.";
  }
  function endstand(merken) {
    buehne.replaceChildren(); phase("ende"); root.setAttribute("data-rueckblick", "false"); root.removeAttribute("data-ergebnis"); zeichneListe(aktuell, true);
    var vorn = kopfgeldVorn(aktuell), bekannt = spieler.has(aktuell.gejagter);
    zeichneJagd(aktuell, true);
    if (a.abgeschlossen && bekannt) {
      root.setAttribute("data-ergebnis", vorn.length ? "gefangen" : "entkommen");
      effekt("kg-ergebnis kg-statisch", vorn.length ? "KOPFGELD KASSIERT" : "ENTKOMMEN!");
    }
    status.textContent = beschreibe(aktuell, true); zeit.textContent = a.abgeschlossen ? "Wochenabschluss" : "Aktueller Stand";
    var ich = a.spieler.find(function (sp) { return sp.ich && sp.id !== aktuell.gejagter; }); if (ich) zeigeJaeger(ich.id);
    skip.hidden = true; replay.hidden = !bekannt; replay.disabled = !bewegung();
    if (merken && root.isConnected) kopfgeldStaende[a.id] = { signaturen: signaturen, abgeschlossen: !!a.abgeschlossen };
  }
  function abbrechen() { lauf++; reinigen(); endstand(true); if (kopfgeldAbbrechen === abbrechen) kopfgeldAbbrechen = null; }
  function station(index) {
    var s = stationen[index], d = s.zeitpunkt && new Date(s.zeitpunkt);
    zeit.textContent = (index + 1) + " / " + stationen.length + (d && !Number.isNaN(d.getTime()) ? " · " + d.toLocaleString("de-DE", { timeZone: a.zeitzone || "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "") + (s.art === "korrektur" ? " · Korrektur" : "");
  }
  function staub(nr, x, y) {
    for (var i = 0; i < 6; i++) {
      var e = effekt("kg-staub"); e.style.left = (x + i % 3 * 2 - 2) + "%"; e.style.top=(y || 60)+"%";
      bewegen(e, [{ opacity: 0, transform: "translateY(0) scale(.3)" }, { opacity: .7, transform: "translateY(-9px) scale(1)", offset: .4 }, { opacity: 0, transform: "translateY(-25px) scale(1.5)" }], { duration: 560 }, nr).then(function (teil) { teil.remove(); }.bind(null, e));
    }
  }
  /** Steckbrief klatscht an die Saloonwand, ein Messer nagelt ihn fest, dann fährt die Kamera zur Karte zurück. */
  async function auftritt(stand, nr) {
    phase("auftritt"); buehne.replaceChildren(); zeichneJagd(stand,false); status.textContent = "Gesucht: " + name(stand.gejagter);
    // Hängt neben der Karte, damit die Kamerafahrt nur die Karte vergrößert
    var wand = el("div", { class: "kg-wand", "aria-hidden": "true" }), brett = el("div", { class: "kg-wandbild" }); wand.appendChild(brett); arena.appendChild(wand);
    if (a.jagdBilder && !kopfgeldBildFehler.has(a.jagdBilder.wand)) brett.appendChild(el("img", { src: a.jagdBilder.wand, alt: "" }));
    var last = kopfgeldWert(stand.gejagterLast), papier = el("div", { class: "kg-papier" }, [
      el("strong", { class: "kg-wanted", text: "GESUCHT" }), el("span", { class: "kg-poster-klein", text: "tot oder lebendig" }),
      el("div", { class: "kg-portraet" }, [minispielAvatar(a, stand.gejagter, "bereit")]),
      el("strong", { class: "kg-poster-name", text: name(stand.gejagter), title: name(stand.gejagter) }),
      el("span", { class: "kg-poster-last", text: last ? "Schon " + z(last) + " Lastpunkte" : "Kopfgeld für jeden, der mehr schafft" })
    ]), poster = el("div", { class: "kg-poster" }, [papier]), messer = el("div", { class: "kg-messer" });
    messer.innerHTML = '<svg viewBox="0 0 60 60" width="60" height="60"><path d="M8 54L27 27l6 6z" fill="#cfd6de" stroke="#2b1018" stroke-width="2" stroke-linejoin="round"/><path d="M8 54L27 27l3 3z" fill="#fff"/><path d="M22 25L35 38" stroke="#2b1018" stroke-width="7" stroke-linecap="round"/><path d="M22 25L35 38" stroke="#d99a3a" stroke-width="3.6" stroke-linecap="round"/><path d="M31 29L51 9" stroke="#2b1018" stroke-width="12" stroke-linecap="round"/><path d="M31 29L51 9" stroke="#7c3a2a" stroke-width="8" stroke-linecap="round"/><path d="M34 24l4 4M40 18l4 4M46 12l4 4" stroke="#d08a52" stroke-width="2"/></svg>';
    brett.appendChild(poster); poster.appendChild(messer);
    function ruck(px) { return bewegen(brett, [{ transform: "translate(0,0)" }, { transform: "translate(" + px + "px," + -px * .7 + "px)" }, { transform: "translate(" + -px * .7 + "px," + px * .5 + "px)" }, { transform: "translate(" + px * .3 + "px,0)" }, { transform: "translate(0,0)" }], { duration: 260 }, nr); }
    function wolke(x, y, n) { for (var i = 0; i < n; i++) { var w = i / n * Math.PI * 2, e = el("i", { class: "kg-wandstaub" }); e.style.left = x; e.style.top = y; brett.insertBefore(e, poster); bewegen(e, [{ opacity: .8, transform: "translate(-50%,-50%) scale(.3)" }, { opacity: 0, transform: "translate(-50%,-50%) translate(" + Math.cos(w) * 150 + "px," + Math.sin(w) * 185 + "px) scale(1.7)" }], { duration: 620, easing: "ease-out" }, nr); } }
    bewegen(messer, [{ opacity: 0 }, { opacity: 0 }], { duration: 1 }, nr);
    if (!await bewegen(poster, [{ opacity: 0, transform: "translate(-50%,-50%) translateY(60px) rotate(-16deg) scale(2.1)" }, { opacity: 1, transform: "translate(-50%,-50%) rotate(-2deg) scale(1)" }], { duration: 300, easing: "cubic-bezier(.5,0,.9,.5)" }, nr)) return false;
    ruck(5); wolke("50%", "50%", 12);
    bewegen(papier, [{ transform: "rotate(0deg)" }, { transform: "rotate(2.6deg)" }, { transform: "rotate(-1.6deg)" }, { transform: "rotate(0deg)" }], { duration: 520 }, nr);
    if (!await warten(420, nr)) return false;
    if (!await bewegen(messer, [{ opacity: 1, transform: "translate(150px,-190px) rotate(-250deg) scale(2.6)" }, { opacity: 1, transform: "translate(0,0) rotate(0deg) scale(1)" }], { duration: 230, easing: "ease-in" }, nr)) return false;
    ruck(8); wolke("50%", "14%", 7);
    bewegen(messer, [0, 13, -10, 7, -4, 2, 0].map(function (g) { return { transform: "rotate(" + g + "deg)" }; }), { duration: 520 }, nr);
    if (!await warten(1500, nr)) return false;
    phase("kamerafahrt");
    if (!await bewegen(wand, [{ opacity: 1, transform: "scale(1)" }, { opacity: 1, transform: "scale(.42)", offset: .55 }, { opacity: 0, transform: "scale(.13)" }], { duration: 620, easing: "cubic-bezier(.5,0,.3,1)" }, nr)) return false;
    wand.remove(); return warten(350, nr);
  }
  async function zug(vorher, s, nr) {
    var w = kopfgeldWechsel(vorher, s), trainierende = a.spieler.filter(function (sp) { return kopfgeldLast(s.stand, sp.id) > kopfgeldLast(vorher, sp.id); }).map(function (sp) { return sp.id; });
    var k = w.dazu.length ? kopfgeldFokus(s.stand, a.spieler, w.dazu)[0] : w.weg.length ? kopfgeldFokus(vorher, a.spieler, w.weg)[0] : trainierende.find(function (id) { return id !== s.stand.gejagter; }) || fokus(s.stand);
    var feld=zeichneJagd(vorher,false), alt=laufplan(vorher), neu=laufplan(s.stand);
    var paar={ziel:feld.get(s.stand.gejagter),hunter:feld.get(k)};
    if (w.korrektur || !w.training) {
      phase(w.korrektur ? "korrektur" : "rueckblick"); zeichneListe(s.stand, false); zeichneJagd(s.stand, false);
      status.textContent = w.korrektur ? "Rückblick · Der Wochenverlauf wurde korrigiert" : beschreibe(s.stand, false); return warten(w.korrektur ? 550 : 260, nr);
    }
    phase("anlauf"); if (k != null) zeigeJaeger(k);
    status.textContent = trainierende.length === 1 ? name(trainierende[0]) + " legt nach" : "Die Jagd geht weiter";
    var bodies = Array.from(feld.values()).map(function(e) {return e.querySelector(".kg-koerper");});
    if (!(await Promise.all(bodies.map(function (e) { return bewegen(e, [{ transform: "translateY(0) rotate(0deg)" }, { transform: "translateY(3px) rotate(-5deg)" }], { duration: 180 }, nr); }))).every(Boolean)) return false;
    phase("verfolgung"); var staubPunkt=neu.get(k)||neu.get(s.stand.gejagter);if(staubPunkt)staub(nr,staubPunkt.x,staubPunkt.y);
    var bewegungen = [];
    feld.forEach(function(e,id) { bewegungen.push(bewegen(e,kopfgeldLaufFrames(alt.get(id),neu.get(id)),{duration:900,easing:"ease-in-out"},nr)); });
    feld.forEach(function(e,id){bewegungen.push(laufBewegung(e,nr,900,a.spieler.findIndex(function(sp){return sp.id===id;}),kopfgeldBlickFrames(kopfgeldLaufFrames(alt.get(id),neu.get(id)),alt.get(id).fortschritt)));});
    if (!(await Promise.all(bewegungen)).every(Boolean)) return false;
    feld.forEach(function(e){pose(e,"bereit");});
    zeichneListe(s.stand, false); if (k != null) zeigeJaeger(k);
    buehne.querySelectorAll(".kg-akteur").forEach(function (e) { e.querySelector(".kg-rolle").textContent = (e.classList.contains("kg-gejagter") ? "Gesucht" : "Jäger") + " · " + z(kopfgeldLast(s.stand, e.getAttribute("data-id"))) + " Last"; });
    phase(w.dazu.length ? "ueberholen" : w.weg.length ? "absetzen" : "aufholen");
    if (w.dazu.length && paar.hunter && paar.ziel) {
      status.textContent = name(k) + " liegt jetzt vor " + name(s.stand.gejagter) + ". Kopfgeld in Reichweite!";
      if(!await einholen(k,s.stand.gejagter,nr))return false;
    } else if (w.weg.length) {
      var gleich = k != null && kopfgeldLast(s.stand, k) === kopfgeldWert(s.stand.gejagterLast);
      status.textContent = gleich ? "Gleichstand! " + name(s.stand.gejagter) + " entzieht sich " + name(k) : name(s.stand.gejagter) + " setzt sich von " + (w.weg.length > 1 ? w.weg.length + " Jägern" : name(k)) + " ab";
      if (paar.hunter) bewegen(paar.hunter.querySelector(".kg-koerper"), [{ transform: "rotate(0deg)" }, { transform: "rotate(8deg) translateY(3px)" }, { transform: "rotate(0deg)" }], { duration: 280 }, nr);
      if (!await warten(320, nr)) return false;
    } else if (!await warten(180, nr)) return false;
    return true;
  }
  async function finale(nr) {
    if (!spieler.has(aktuell.gejagter)) return true;
    phase("finale"); zeit.textContent="Wochenabschluss"; buehne.replaceChildren(); zeichneListe(aktuell,true);
    var vorn=kopfgeldVorn(aktuell), feld=zeichneJagd(aktuell,false), plan=laufplan(aktuell);
    var schild=effekt("kg-banner",vorn.length?"DAS KOPFGELD WIRD FÄLLIG":"DIE LETZTE FLUCHT");
    status.textContent=vorn.length?"Wochenabschluss · Die Jäger haben die Nase vorn":"Wochenabschluss · Niemand hat mehr Last als "+name(aktuell.gejagter);
    bewegen(schild,[{opacity:0,transform:"rotate(-9deg) scale(1.8)"},{opacity:1,transform:"rotate(-2deg) scale(1)"}],{duration:240,easing:"ease-in"},nr);
    if(!await warten(900,nr))return false;
    schild.remove();
    if(vorn.length) {
      if(!await festnahme(vorn,nr))return false;
      phase("kassieren"); pose(feld.get(aktuell.gejagter),"ko");var spruenge=[], gitter=zelle(plan.get(aktuell.gejagter));
      spruenge.push(bewegen(gitter,[{transform:"translate(-50%,-100%) translateY(-90px)",opacity:0},{transform:"translate(-50%,-100%) translateY(0)",opacity:1}],{duration:240,easing:"ease-in"},nr));
      vorn.forEach(function(id){var e=feld.get(id);if(!e)return;pose(e,"jubel");spruenge.push(bewegen(e.querySelector(".kg-koerper"),[{transform:"translateY(0)"},{transform:"translateY(-9px) rotate(-3deg)"},{transform:"translateY(0)"},{transform:"translateY(-4px)"},{transform:"translateY(0)"}],{duration:700},nr));});
      for(var i=0;i<10;i++){var muenze=effekt("kg-muenze","★");muenze.style.left=(30+i*5)+"%";bewegen(muenze,[{opacity:0,transform:"translateY(0) rotateY(0deg)"},{opacity:1,transform:"translateY(65px) rotateY(160deg)",offset:.35},{opacity:0,transform:"translateY(250px) rotateY(300deg)"}],{duration:950,delay:i%3*30},nr);}
      if(!(await Promise.all(spruenge)).every(Boolean))return false;
      if(!await warten(1000,nr))return false;
    }else{
      if(!await flucht(nr))return false;
      phase("entkommen");var e=feld.get(aktuell.gejagter), von=plan.get(aktuell.gejagter), nach={fortschritt:1,spur:0};
      staub(nr,von.x,von.y);
      laufBewegung(e,nr,1600,0,kopfgeldBlickFrames(kopfgeldLaufFrames(von,nach),von.fortschritt));
      if(!await bewegen(e,kopfgeldLaufFrames(von,nach),{duration:1600,easing:"ease-in-out"},nr))return false;
      pose(e,"jubel");if(!await warten(700,nr))return false;
    }
    return true;
  }
  async function spiele(ab, mitAuftritt) {
    lauf++; reinigen(); var nr = lauf; if (!root.isConnected) return;
    if (!bewegung() || document.hidden || !spieler.has(aktuell.gejagter)) { endstand(true); return; }
    kopfgeldAbbrechen = abbrechen; root.setAttribute("data-rueckblick", "true"); skip.hidden = false; replay.hidden = true; zeichneListe(stationen[ab].stand, false); station(ab);
    try {
      phase("laden");status.textContent="Die Jagd wird vorbereitet";zeichneJagd(stationen[ab].stand,false);
      await Promise.race([kopfgeldLaufbilder(a),warten(1600,nr)]);if(!gueltig(nr))return;
      if (mitAuftritt && !await auftritt(stationen[ab].stand, nr)) return;
      if (!mitAuftritt) zeichneJagd(stationen[ab].stand, false); phase("bereit"); status.textContent = beschreibe(stationen[ab].stand, false);
      if (!await warten(260, nr)) return;
      for (var index = ab + 1; index < stationen.length; index++) { station(index); if (!await zug(stationen[index - 1].stand, stationen[index], nr)) return; }
      if (a.abgeschlossen && !await finale(nr)) return;
    } finally { if (nr === lauf) { reinigen(); if (root.isConnected) endstand(true); if (kopfgeldAbbrechen === abbrechen) kopfgeldAbbrechen = null; } }
  }
  async function korrigiere() {
    lauf++; reinigen(); var nr = lauf; kopfgeldAbbrechen = abbrechen;
    phase("korrektur"); root.setAttribute("data-rueckblick", "true"); skip.hidden = false; replay.hidden = true;
    zeichneListe(aktuell, false); zeichneJagd(aktuell, false); status.textContent = "Der Wochenverlauf wurde korrigiert · Neuer Stand";
    await warten(bewegung() && !document.hidden ? 550 : 0, nr);
    if (nr === lauf) { reinigen(); if (root.isConnected) endstand(true); if (kopfgeldAbbrechen === abbrechen) kopfgeldAbbrechen = null; }
  }
  skip.onclick = abbrechen; replay.onclick = function () { spiele(0, true); }; endstand(false);
  spielBuehne.spiegle("kopfgeld", arena, a, kopfgeldRegie);
  requestAnimationFrame(function () { if (!root.isConnected) return; var ab = kopfgeldFortsetzung(gesehen && gesehen.signaturen, signaturen); if (ab === null) { if (a.abgeschlossen && gesehen && !gesehen.abgeschlossen) spiele(Math.max(0, stationen.length - 1), false); else endstand(true); } else if (gesehen && ab === 0) korrigiere(); else spiele(ab, !gesehen); });
  return root;
};
