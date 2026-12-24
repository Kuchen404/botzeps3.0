/*
 * Gemeinsame WebGL-Bühne (PixiJS) für Minispiele und Bosse.
 *
 * Sie ist ein Spiegel, kein zweites Spiel: Die bestehende Szene rechnet, bewegt und beschriftet weiter alles im HTML.
 * Die Bühne liest je Bild, wo dort jede Figur steht, blendet deren Zeichnung aus und malt sie mit Licht, Schatten,
 * Federung und Effekten neu. Fällt WebGL aus, nimmt man nur die Klasse `bu-an` weg und die alte Szene ist wieder da.
 *
 * Was ein Spiel braucht, steht in seiner Regie (buehne-*.js): Kulisse, Licht und Effekte.
 */
var spielBuehne = (function () {
  "use strict";
  var TAU = Math.PI * 2, LICHTER = 4, laden = null, offen = new Map(), pfad = window.PIXI_PFAD || "";
  var klemme = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var weich = function (a, b, v) { v = klemme((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var zufall = function (a, b) { return a + Math.random() * (b - a); };
  var raus = function (t) { return 1 - Math.pow(1 - t, 3); };

  /** Teil eines Bildatlasses, den ein Figuren-SVG gerade zeigt, in den Maßen seines HTML-Kastens. */
  function ausschnitt(svg, breite, hoehe) {
    var bild = svg.querySelector("image"); if (!bild) return null;
    var innen = bild.closest("svg"), a = svg.viewBox.baseVal, v = innen.viewBox.baseVal, atlas = bild.matches(".bz-lauf-atlas,.bz-berg-atlas") ? bild : null;
    var r = innen === svg ? { x: a.x, y: a.y, w: a.width, h: a.height } : { x: innen.x.baseVal.value, y: innen.y.baseVal.value, w: innen.width.baseVal.value, h: innen.height.baseVal.value };
    var s = Math.min(breite / a.width, hoehe / a.height), t = Math.min(r.w / v.width, r.h / v.height) * s;
    return {
      url: bild.getAttribute("href"), atlasB: bild.width.baseVal.value, atlasH: bild.height.baseVal.value, atlas: atlas, spiegel: svg.querySelector(".bz-lauf-spiegel,.bz-berg-spiegel"),
      sx: v.x, sy: v.y, sw: v.width, sh: v.height, b: v.width * t, h: v.height * t,
      x: (breite - a.width * s) / 2 + (r.x - a.x) * s + (r.w * s - v.width * t) / 2, y: (hoehe - a.height * s) / 2 + (r.y - a.y) * s + (r.h * s - v.height * t) / 2
    };
  }
  function matrix(text) {
    if (!text || text === "none") return null;
    var z = text.slice(text.indexOf("(") + 1, -1).split(",").map(Number);
    return text.charAt(6) === "3" ? [z[0], z[1], z[4], z[5], z[12], z[13]] : z;
  }

  function ladePixi() {
    if (laden) return laden;
    laden = typeof PIXI !== "undefined" ? Promise.resolve() : new Promise(function (ok, fehler) {
      // Das Skript braucht wegen der CSP den Nonce der Seite.
      var s = document.createElement("script"), vorbild = document.querySelector("script[nonce]");
      if (vorbild) s.nonce = vorbild.nonce;
      s.onload = ok; s.onerror = function () { s.remove(); fehler(new Error("PixiJS nicht geladen")); }; s.src = pfad; document.head.appendChild(s);
    });
    laden.catch(function () { laden = null; });
    return laden;
  }

  /** Relief aus der Zeichnung ableiten: Körper wölben sich vom Umriss her, helle Stellen stehen vor. Klein genug für alte Handys. */
  function reliefBild(bild, teiler) {
    var b = Math.max(8, Math.round(bild.naturalWidth / teiler)), h = Math.max(8, Math.round(bild.naturalHeight / teiler)), c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
    c.width = b; c.height = h; g.drawImage(bild, 0, 0, b, h);
    var d = g.getImageData(0, 0, b, h), p = d.data, n = b * h, deckung = new Float32Array(n), hell = new Float32Array(n), hoehe = new Float32Array(n), i;
    for (i = 0; i < n; i++) { deckung[i] = p[i * 4 + 3] / 255; hell[i] = (p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) / 255 * deckung[i]; }
    function wisch(q, r) {
      var z = new Float32Array(n), e = new Float32Array(n), x, y, s, w = 1 / (2 * r + 1);
      for (y = 0; y < h; y++) { s = 0; for (x = -r; x <= r; x++) s += q[y * b + klemme(x, 0, b - 1)]; for (x = 0; x < b; x++) { z[y * b + x] = s * w; s += q[y * b + Math.min(b - 1, x + r + 1)] - q[y * b + Math.max(0, x - r)]; } }
      for (x = 0; x < b; x++) { s = 0; for (y = -r; y <= r; y++) s += z[klemme(y, 0, h - 1) * b + x]; for (y = 0; y < h; y++) { e[y * b + x] = s * w; s += z[Math.min(h - 1, y + r + 1) * b + x] - z[Math.max(0, y - r) * b + x]; } }
      return e;
    }
    [[1, 1.2], [3, 2.6], [6, 4]].forEach(function (s) { var w = wisch(wisch(deckung, s[0]), s[0]); for (i = 0; i < n; i++) hoehe[i] += w[i] * w[i] * s[1]; });
    var form = wisch(hell, 1); for (i = 0; i < n; i++) hoehe[i] += form[i] * 1.1;
    for (var y = 0; y < h; y++) for (var x = 0; x < b; x++) {
      i = y * b + x; var dx = hoehe[y * b + Math.min(b - 1, x + 1)] - hoehe[y * b + Math.max(0, x - 1)], dy = hoehe[Math.min(h - 1, y + 1) * b + x] - hoehe[Math.max(0, y - 1) * b + x], l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      p[i * 4] = 128 - dx * l * 127; p[i * 4 + 1] = 128 - dy * l * 127; p[i * 4 + 2] = 255 * weich(.55, .95, hell[i]); p[i * 4 + 3] = 255;
    }
    g.putImageData(d, 0, 0); return c;
  }

  var LICHT = "uniform vec4 uOrt[" + LICHTER + "];uniform vec4 uFarbe[" + LICHTER + "];uniform vec4 uSonne;uniform vec4 uSonnenfarbe;uniform vec4 uUmgebung;uniform float uZeit;";
  var VERTEX = "#version 300 es\nin vec2 aPosition;in vec2 aUV;uniform mat3 uProjectionMatrix;uniform mat3 uWorldTransformMatrix;uniform mat3 uTransformMatrix;out vec2 vUV;out vec2 vOrt;out vec2 vX;out vec2 vY;" +
    "void main(){mat3 m=uWorldTransformMatrix*uTransformMatrix;vec3 p=m*vec3(aPosition,1.);gl_Position=vec4((uProjectionMatrix*p).xy,0.,1.);vUV=aUV;vOrt=p.xy;vX=normalize(mat2(m)*vec2(1.,0.));vY=normalize(mat2(m)*vec2(0.,1.));}";
  var FIGUR = "#version 300 es\nprecision highp float;in vec2 vUV;in vec2 vOrt;in vec2 vX;in vec2 vY;out vec4 finalColor;uniform sampler2D uBild;uniform sampler2D uRelief;" + LICHT + "uniform vec4 uBlitz;uniform vec4 uTon;uniform vec4 uRand;uniform float uDeckung;" +
    "void main(){vec4 b=texture(uBild,vUV);if(b.a<.004)discard;vec3 r=texture(uRelief,vUV).rgb;vec2 q=(r.xy-.502)*2.;vec2 nn=vX*q.x+vY*q.y;vec3 n=vec3(nn,sqrt(max(.04,1.-dot(q,q))));" +
    "float gr=dot(b.rgb,vec3(.3,.59,.11));vec3 f=mix(b.rgb,gr*uTon.rgb*1.7,uTon.a);" +
    "vec3 l=normalize(uSonne.xyz);vec3 licht=uUmgebung.rgb+uSonnenfarbe.rgb*max(dot(n,l),0.);float sp=pow(max(dot(n,normalize(l+vec3(0.,0.,1.))),0.),22.)*r.z*.35;" +
    "for(int i=0;i<" + LICHTER + ";i++){if(uFarbe[i].w<.004)continue;vec3 v=vec3(uOrt[i].xy-vOrt,uOrt[i].z);float w=length(v);vec3 k=v/w;float a=uFarbe[i].w/(1.+pow(w/uOrt[i].w,2.)*4.);licht+=uFarbe[i].rgb*(max(dot(n,k),0.)*.85+.15)*a;sp+=pow(max(dot(n,normalize(k+vec3(0.,0.,1.))),0.),18.)*r.z*a*.4;}" +
    "float kante=pow(1.-n.z,1.5)*max(0.,dot(normalize(nn+vec2(.0001)),normalize(uSonne.xy+vec2(.0001))));vec3 c=f*licht+(vec3(sp)+uRand.rgb*kante*uRand.a)*b.a;c=mix(c,uBlitz.rgb*b.a,uBlitz.a);finalColor=vec4(c,b.a)*uDeckung;}";
  // Kulisse: dasselbe Licht, wandernde Wolkenschatten, Wind im Grün und flackernde helle Lampen aus dem gemalten Bild
  var KULISSE = "#version 300 es\nprecision highp float;in vec2 vUV;in vec2 vOrt;out vec4 finalColor;uniform sampler2D uBild;" + LICHT + "uniform vec4 uStimmung;uniform vec4 uSchleier;uniform vec4 uRahmen;" +
    "float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}" +
    "void main(){vec3 c=texture(uBild,vUV).rgb;float gruen=smoothstep(.02,.16,c.g-max(c.r*.92,c.b))*uStimmung.y;vec2 w=vec2(sin(uZeit*1.7+vUV.y*46.+vUV.x*19.)+.5*sin(uZeit*3.1+vUV.x*70.),0.)*.0016*gruen;c=texture(uBild,vUV+w).rgb;" +
    "float hell=dot(c,vec3(.3,.59,.11));float lampe=smoothstep(.72,.95,hell)*smoothstep(.12,.4,c.r-c.b);" +
    "float wo=ns(vUV*vec2(2.4,3.4)+vec2(uZeit*.045,uZeit*.012))*.65+ns(vUV*vec2(5.5,7.)+vec2(uZeit*.07,0.))*.35;float schatten=1.-uStimmung.x*smoothstep(.45,.75,wo);" +
    "vec3 licht=uUmgebung.rgb*uSchleier.a*schatten;for(int i=0;i<" + LICHTER + ";i++){if(uFarbe[i].w<.004)continue;vec2 v=uOrt[i].xy-vOrt;float a=uFarbe[i].w/(1.+dot(v,v)/(uOrt[i].w*uOrt[i].w)*4.);licht+=uFarbe[i].rgb*a*.55;}" +
    "c=c*licht+c*lampe*uStimmung.z*(.5+.3*sin(uZeit*6.3+vUV.x*30.)+.2*sin(uZeit*13.7+vUV.y*40.));c+=uSchleier.rgb;" +
    "vec2 r=(vUV-uRahmen.xy)/uRahmen.zw-.5;c*=1.-uStimmung.w*smoothstep(.25,.95,dot(r,r)*1.9);finalColor=vec4(c,1.);}";

  /** Grundverformung einer Figur: h ist die Höhe über den Füßen (0 bis 1), x die Breite um die Mitte. */
  function koerper(x, h, z) {
    var b = z.beuge * h * h, brust = Math.exp(-Math.pow((h - .52) / .2, 2)) * z.atem;
    return [x * (1 - z.q * .6 + brust * .05) + b, h * (1 + z.q + z.atem * .012) - Math.abs(b) * .18];
  }

  function Buehne(art, regie) {
    this.art = art; this.regie = regie; this.akteure = new Map(); this.partikel = []; this.quellen = new Map(); this.reliefs = new Map(); this.zeit = 0; this.weg = false;
    this.dichte = Math.min(window.devicePixelRatio || 1, 2); this.ruck = 0; this.max = 240; this.blitze = []; this.takte = {}; this.b = this.h = 0; this.basis = { x: 0, y: 0, s: 1 }; this.messung = { n: 0, t: 0 }; this.letzte = 0; this.seit = 9; this.fehlt = 0;
    var F = keksBuehne.Feder; this.kam = { z: new F(1, 70, 15), x: new F(0, 70, 15), y: new F(0, 70, 15) };
  }
  var B = Buehne.prototype;
  B.klemme = klemme; B.weich = weich; B.mix = mix; B.zufall = zufall;

  B.baue = async function () {
    await ladePixi(); var P = this.P = PIXI, r = this.renderer = new P.WebGLRenderer(), selbst = this;
    await r.init({ width: 320, height: 320, resolution: this.dichte, autoDensity: true, antialias: false, backgroundAlpha: 0, powerPreference: "high-performance" });
    this.leinwand = r.canvas; this.leinwand.className = "bu-leinwand"; this.leinwand.setAttribute("aria-hidden", "true");
    this.leinwand.addEventListener("webglcontextlost", function () { selbst.zerstoere(); });
    this.fx = keksBuehne.effektBilder(P); this.F = keksBuehne.Feder;
    var v4 = function (a) { return { value: new Float32Array(a), type: "vec4<f32>" }; };
    this.licht = new P.UniformGroup({
      uOrt: { value: new Float32Array(LICHTER * 4), type: "vec4<f32>", size: LICHTER }, uFarbe: { value: new Float32Array(LICHTER * 4), type: "vec4<f32>", size: LICHTER },
      uSonne: v4(this.regie.sonne || [-.5, -.7, .6, 0]), uSonnenfarbe: v4((this.regie.sonnenfarbe || [.45, .42, .36]).concat(0)), uUmgebung: v4((this.regie.umgebung || [.72, .72, .78]).concat(0)), uZeit: { value: 0, type: "f32" }
    });
    this.szene = new P.Container(); this.fern = this.gruppe(this.szene); this.welt = this.gruppe(this.szene);
    this.ebenen = { kulisse: this.gruppe(this.welt), hinten: this.gruppe(this.welt), schatten: this.gruppe(this.welt), figuren: this.gruppe(this.welt), vorne: this.gruppe(this.welt), luft: this.gruppe(this.szene) };
    this.ebenen.figuren.sortableChildren = true;
    if (this.regie.bau) this.regie.bau.call(this.regie, this);
  };
  B.gruppe = function (eltern) { var c = new this.P.Container(); if (eltern) eltern.addChild(c); return c; };
  B.sprite = function (bild, ebene, o) {
    var s = new this.P.Sprite(typeof bild === "string" ? this.fx[bild] : bild); s.anchor.set(.5); o = o || {};
    if (o.farbe != null) s.tint = o.farbe; if (o.licht) s.blendMode = "add"; if (o.alpha != null) s.alpha = o.alpha; if (o.x != null) s.position.set(o.x, o.y); if (o.g != null) s.scale.set(o.g, o.gy == null ? o.g : o.gy);
    if (ebene) ebene.addChild(s); return s;
  };
  /** Bild als Textur; liefert erst null und lädt im Hintergrund. */
  B.quelle = function (url) {
    var q = this.quellen.get(url); if (q) return q.fertig ? q : null;
    q = { fertig: false }; this.quellen.set(url, q); var selbst = this, bild = new Image();
    bild.onload = function () {
      if (selbst.weg) return;
      q.bild = bild; q.b = bild.naturalWidth; q.h = bild.naturalHeight; q.quelle = new selbst.P.ImageSource({ resource: bild, autoGenerateMipmaps: true }); q.fertig = true; selbst.seit = 9;
    };
    bild.onerror = function () { selbst.quellen.delete(url); selbst.fehlt++; }; bild.src = url; return null;
  };
  /** Wer keine Figur hat, bekommt seine Initialen als Scheibe; als Textur, damit sie sich mit den anderen einreiht. */
  B.scheibe = function (text, farbe) {
    var key = "scheibe:" + farbe + text; if (this.quellen.has(key)) return key;
    var c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 200; c.height = 300; c.naturalWidth = 200; c.naturalHeight = 300;
    g.fillStyle = farbe; g.strokeStyle = "#1d2433"; g.lineWidth = 9; g.beginPath(); g.arc(100, 196, 82, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.font = "800 72px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 100, 202);
    this.quellen.set(key, { fertig: true, bild: c, b: 200, h: 300, quelle: new this.P.ImageSource({ resource: c, autoGenerateMipmaps: true }) }); return key;
  };
  /** Selbst gemaltes Bild als Kulisse; `malen` bekommt den 2D-Kontext und läuft nur einmal je Schlüssel. */
  B.malerei = function (key, breite, hoehe, malen) {
    if (!this.quellen.has(key)) { var c = document.createElement("canvas"); c.width = breite; c.height = hoehe; malen(c.getContext("2d")); this.quellen.set(key, { fertig: true, bild: c, b: breite, h: hoehe, quelle: new this.P.ImageSource({ resource: c, autoGenerateMipmaps: true }) }); }
    return key;
  };
  B.relief = function (url, teiler) {
    var r = this.reliefs.get(url); if (!r) { r = new this.P.ImageSource({ resource: reliefBild(this.quellen.get(url).bild, teiler || 3), alphaMode: "no-premultiply-alpha" }); this.reliefs.set(url, r); }
    return r;
  };

  // ---------- Kulisse ----------
  /** Gemaltes Bild als beleuchtete Fläche. `rahmen()` nennt Lage in Weltmaßen; `fuellen` schneidet wie object-fit: cover zu,
   *  `teil` nimmt nur einen Ausschnitt [links, oben, breite, höhe] des Bildes (0 bis 1, negative Höhe spiegelt). */
  B.flaeche = function (stimmung, ebene) {
    var P = this.P, f = { netz: null, url: "", s: new P.UniformGroup({ uStimmung: { value: new Float32Array(stimmung), type: "vec4<f32>" }, uSchleier: { value: new Float32Array([0, 0, 0, 1]), type: "vec4<f32>" }, uRahmen: { value: new Float32Array([0, 0, 1, 1]), type: "vec4<f32>" } }) }, selbst = this;
    f.setze = function (url, x, y, b, h, fuellen, ankerY, teil) {
      var q = url && selbst.quelle(url); if (!q) { if (f.netz) f.netz.visible = false; return false; }
      if (f.url !== url) {
        if (f.netz) f.netz.destroy();
        f.geo = new P.MeshGeometry({ positions: new Float32Array(8), uvs: new Float32Array(8), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
        f.netz = new P.Mesh({ geometry: f.geo, shader: P.Shader.from({ gl: { vertex: VERTEX, fragment: KULISSE }, resources: { licht: selbst.licht, art: f.s, uBild: q.quelle } }) }); (ebene || selbst.ebenen.kulisse).addChild(f.netz); f.url = url; f.mass = "";
      }
      f.netz.visible = true; f.netz.zIndex = f.z || 0; var mass = [x, y, b, h].map(Math.round).join(); if (f.mass === mass) return true; f.mass = mass;
      var u = 1, v = 1; if (fuellen) { var g = Math.max(b / q.b, h / q.h); u = b / (q.b * g); v = h / (q.h * g); }
      var u0 = (1 - u) / 2, v0 = (1 - v) * (ankerY == null ? .5 : ankerY); if (teil) { u0 = teil[0]; v0 = teil[1]; u = teil[2]; v = teil[3]; } f.geo.positions.set([x, y, x + b, y, x + b, y + h, x, y + h]); f.geo.uvs.set([u0, v0, u0 + u, v0, u0 + u, v0 + v, u0, v0 + v]);
      f.geo.getBuffer("aPosition").update(); f.geo.getBuffer("aUV").update(); f.s.uniforms.uRahmen.set([u0, v0, u, v]); f.s.update(); return true;
    };
    f.schleier = function (r, g, b, hell) { f.s.uniforms.uSchleier.set([r, g, b, hell]); f.s.update(); };
    return f;
  };

  // ---------- Figuren ----------
  function Akteur(b, key, eintrag) {
    var P = b.P, F = b.F; this.b = b; this.key = key; this.c = b.gruppe(b.ebenen.figuren); this.svg = null; this.teil = null; this.url = ""; this.neu = true; this.nx = eintrag.netz ? eintrag.netz[0] : 3; this.ny = eintrag.netz ? eintrag.netz[1] : 6;
    this.schatten = b.sprite("schatten", b.ebenen.schatten); this.schein = null; this.q = new F(0, 240, 13); this.beuge = new F(0, 130, 10); this.phase = zufall(0, TAU); this.x = this.y = this.vx = this.vy = 0; this.pose = ""; this.blitz = 0; this.blitzFarbe = [1, 1, 1];
    this.u = new P.UniformGroup({ uBlitz: { value: new Float32Array(4), type: "vec4<f32>" }, uTon: { value: new Float32Array(4), type: "vec4<f32>" }, uRand: { value: new Float32Array(b.regie.rand || [1, .8, .5, .7]), type: "vec4<f32>" }, uDeckung: { value: 1, type: "f32" } });
    var n = (this.nx + 1) * (this.ny + 1), idx = [];
    for (var j = 0; j < this.ny; j++) for (var i = 0; i < this.nx; i++) { var a = j * (this.nx + 1) + i, d = a + this.nx + 1; idx.push(a, a + 1, d, d, a + 1, d + 1); }
    this.geo = new P.MeshGeometry({ positions: new Float32Array(n * 2), uvs: new Float32Array(n * 2), indices: new Uint32Array(idx) }); this.netz = null; this.uv = "";
  }
  Akteur.prototype.lies = function (e, dt, basis) {
    var el = e.el, svg = el.firstElementChild, b = this.b; if (svg && svg.tagName.toLowerCase() !== "svg") svg = el.querySelector("svg");
    var B0 = el.offsetWidth, H0 = el.offsetHeight, r = el.getBoundingClientRect(), a = 1, m0 = 1, m1 = 0, m2 = 0, m3 = 1, deck = 1;
    // Lage aus dem Mittelpunkt des Kastens, Drehung und Größe aus den Transformationen aller Eltern
    for (var p = el; p && p !== b.arena; p = p.parentElement) {
      var st = getComputedStyle(p), m = matrix(st.transform), o = st.opacity; if (o !== "1") deck *= +o; if (st.visibility === "hidden" || st.display === "none") deck = 0;
      if (m) { var n0 = m[0] * m0 + m[2] * m1, n1 = m[1] * m0 + m[3] * m1, n2 = m[0] * m2 + m[2] * m3, n3 = m[1] * m2 + m[3] * m3; m0 = n0; m1 = n1; m2 = n2; m3 = n3; }
      if (p.style.scale) a *= parseFloat(p.style.scale);
    }
    a /= basis.s; m0 *= a; m1 *= a; m2 *= a; m3 *= a;
    this.B = B0; this.H = H0; this.eintrag = e; this.deckung = r.width ? deck : 0;
    if (!svg) {
      var bh = Math.min(H0, B0 * 1.5); this.svg = null; this.teil = B0 ? { url: b.scheibe(el.textContent.trim().slice(0, 3), getComputedStyle(el).getPropertyValue("--ms-avatar-farbe").trim() || e.farbe || "#557a93"), atlasB: 200, atlasH: 300, sx: 0, sy: 0, sw: 200, sh: 300, b: bh / 1.5, h: bh, x: (B0 - bh / 1.5) / 2, y: (H0 - bh) / 2 } : null;
    } else if (svg !== this.svg) { this.svg = svg; this.teil = svg && B0 ? ausschnitt(svg, B0, H0) : null; }
    else if (svg && this.teil && (this.B1 !== B0 || this.H1 !== H0)) this.teil = ausschnitt(svg, B0, H0);
    this.B1 = B0; this.H1 = H0;
    var t = this.teil, dreh = 1;
    if (t && t.atlas) { var z = matrix(getComputedStyle(t.atlas).transform); t.sx = z ? -Math.round(z[4] / 200) * 200 : 0; t.sy = z ? -Math.round(z[5] / 300) * 300 : 0; if (t.spiegel) { var sm = matrix(getComputedStyle(t.spiegel).transform); if (sm && sm[0] < 0) dreh = -1; } }
    var pose = el.getAttribute("data-pose") || el.getAttribute("data-boss-pose") || ""; if (pose !== this.pose) { if (!this.neu && this.pose) { this.q.v += pose === "ko" ? -4 : pose === "jubel" ? 3 : -1.8; if (b.regie.pose) b.regie.pose(b, this, pose, this.pose); } this.pose = pose; }
    var fx = t ? t.x + t.b / 2 - B0 / 2 : 0, fy = t ? t.y + t.h * (e.fuss || .953) - H0 / 2 : H0 * .45, mx = (r.left + r.width / 2 - b.rahmen.left - basis.x) / basis.s, my = (r.top + r.height / 2 - b.rahmen.top - basis.y) / basis.s;
    var x = mx + m0 * fx + m2 * fy, y = my + m1 * fx + m3 * fy;
    if (this.neu || Math.hypot(x - this.x, y - this.y) > 90 * Math.max(1, dt * 60)) { this.vx = this.vy = 0; } else if (dt > 0) { var f = Math.min(1, dt * 14); this.vx += ((x - this.x) / dt - this.vx) * f; this.vy += ((y - this.y) / dt - this.vy) * f; }
    this.x = x; this.y = y; this.neu = false; var det = m0 * m3 - m1 * m2; if (e.spiegel) dreh = -dreh; this.sx = Math.hypot(m0, m1) * (det < 0 ? -1 : 1) * dreh; this.sy = Math.hypot(m2, m3); this.w = Math.atan2(-m2, m3);
    this.gross = t ? t.h * this.sy : H0 * this.sy;
  };
  Akteur.prototype.zeichne = function (dt) {
    var b = this.b, t = this.teil, e = this.eintrag, H = this.gross, still = this.pose === "ko", laeuft = this.pose === "laufen" || this.pose === "steigen";
    var tempo = Math.hypot(this.vx, this.vy); this.beuge.z = klemme(-this.vx / Math.max(20, H) * .045, -.16, .16);
    for (var i = 0, n = Math.max(1, Math.ceil(dt / .012)); i < n; i++) { this.q.schritt(dt / n); this.beuge.schritt(dt / n); }
    this.blitz = Math.max(0, this.blitz - dt * 6);
    var hopp = laeuft && tempo > 3 ? Math.abs(Math.sin(b.zeit * 13 + this.phase)) * H * .05 : e.froh || this.pose === "jubel" ? Math.pow(Math.abs(Math.sin(b.zeit * 5 + this.phase)), 1.4) * H * (b.regie.jubelhoehe || .09) : 0; hopp += this.sprung || 0; this.hoehe = hopp;
    var sg = H / 150, hoch = klemme(hopp / H, 0, .8); this.schatten.visible = this.deckung > .02 && !e.ohneSchatten; this.schatten.position.set(this.x, this.y + H * .012); this.schatten.scale.set(sg * .72 * (1 - hoch * .5) * (e.schattenBreit || 1), sg * .17 * (1 - hoch * .5)); this.schatten.alpha = this.deckung * (1 - hoch) * .95;
    if (e.ich && !this.schein) this.schein = b.sprite("schein", b.ebenen.schatten, { farbe: 0xffc83d, licht: true });
    if (this.schein) { this.schein.visible = !!e.ich && this.deckung > .02; this.schein.position.set(this.x, this.y); this.schein.scale.set(sg * 1.15, sg * .36); this.schein.alpha = .55 + Math.sin(b.zeit * 3) * .15; }
    var q = t && b.quelle(t.url); this.c.visible = !!q && this.deckung > .004; if (!q) return;
    if (this.url !== t.url) {
      if (this.netz) this.netz.destroy(); this.url = t.url;
      this.netz = new b.P.Mesh({ geometry: this.geo, shader: b.P.Shader.from({ gl: { vertex: VERTEX, fragment: FIGUR }, resources: { licht: b.licht, art: this.u, uBild: q.quelle, uRelief: b.relief(t.url, e.teiler) } }) }); this.c.addChild(this.netz); this.uv = "";
    }
    var uv = t.sx + "," + t.sy + "," + t.sw; if (uv !== this.uv) { this.uv = uv; for (var j = 0, k = 0; j <= this.ny; j++) for (i = 0; i <= this.nx; i++) { this.geo.uvs[k++] = (t.sx + t.sw * i / this.nx) / t.atlasB; this.geo.uvs[k++] = (t.sy + t.sh * j / this.ny) / t.atlasH; } this.geo.getBuffer("aUV").update(); }
    var z = { q: klemme(this.q.w, -.4, .4), beuge: this.beuge.w * (this.sx < 0 ? -1 : 1), atem: still || laeuft ? 0 : Math.sin(b.zeit * 2.5 + this.phase), zeit: b.zeit, akteur: this }, fuss = e.fuss || .953, fn = e.verforme || koerper, pos = this.geo.positions;
    for (j = 0, k = 0; j <= this.ny; j++) for (i = 0; i <= this.nx; i++) { var v = fn((i / this.nx - .5) * t.sw / t.sh, fuss - j / this.ny, z); pos[k++] = v[0] * t.h; pos[k++] = -v[1] * t.h; }
    this.geo.getBuffer("aPosition").update();
    this.c.position.set(this.x, this.y - hopp); this.c.rotation = this.w; this.c.scale.set(this.sx, this.sy);
    this.c.zIndex = this.y + (e.vorne || 0); var u = this.u.uniforms, ton = e.ton || [0, 0, 0, 0]; u.uBlitz[0] = this.blitzFarbe[0]; u.uBlitz[1] = this.blitzFarbe[1]; u.uBlitz[2] = this.blitzFarbe[2]; u.uBlitz[3] = this.blitz; for (i = 0; i < 4; i++) u.uTon[i] = ton[i]; u.uDeckung = this.deckung; this.u.update();
  };
  Akteur.prototype.zerstoere = function () { this.c.destroy({ children: true }); this.schatten.destroy(); if (this.schein) this.schein.destroy(); };

  // ---------- Effekte ----------
  B.teilchen = function (o) {
    if (this.partikel.length >= this.max) return null;
    var s = this.sprite(o.bild, o.ebene || this.ebenen.vorne, { farbe: o.farbe, licht: o.licht, x: o.x, y: o.y }); s.rotation = o.w || 0; s.alpha = 0;
    o.s = s; o.alter = -(o.warte || 0); ["vx", "vy", "vw", "g", "zug"].forEach(function (n) { o[n] = o[n] || 0; }); this.partikel.push(o); return o;
  };
  B.schrittPartikel = function (dt) {
    for (var i = this.partikel.length - 1; i >= 0; i--) {
      var o = this.partikel[i], s = o.s; o.alter += dt; if (o.alter < 0) continue; var t = o.alter / o.dauer; if (t >= 1) { s.destroy(); this.partikel.splice(i, 1); continue; }
      o.vy += o.g * dt; var z = Math.exp(-o.zug * dt); o.vx *= z; o.vy *= z; s.x += (o.vx + (o.pendel ? Math.sin(o.alter * 5 + o.dauer * 9) * o.pendel : 0)) * dt; s.y += o.vy * dt; s.rotation += o.vw * dt;
      if (o.boden && s.y > o.boden && o.vy > 0) { s.y = o.boden; o.vy *= -.4; o.vx *= .6; o.vw *= .5; }
      var g = mix(o.von, o.bis == null ? o.von : o.bis, raus(t)); s.scale.set(g * (o.sx || 1) * (o.flattern ? Math.cos(o.alter * o.flattern) : 1), g * (o.sy || 1)); if (o.lang) s.rotation = Math.atan2(o.vy, o.vx);
      s.alpha = (o.alpha == null ? 1 : o.alpha) * (o.halten ? 1 - weich(o.halten, 1, t) : 1 - t) * Math.min(1, o.alter * (o.ein || 40));
    }
  };
  B.leere = function () { this.partikel.forEach(function (o) { o.s.destroy(); }); this.partikel = []; this.blitze = []; };
  B.blitz = function (x, y, farbe, kraft, weite) { this.blitze.push({ x: x, y: y, f: farbe, s: kraft, w: weite || 130 }); if (this.blitze.length > 2) this.blitze.shift(); };
  B.staub = function (x, y, n, g, farbe) { for (var i = 0; i < n; i++) { var r = i % 2 ? 1 : -1; this.teilchen({ bild: "wolke", x: x + r * zufall(0, 14) * g, y: y + zufall(-3, 3) * g, vx: r * zufall(20, 110) * g, vy: -zufall(8, 46) * g, zug: 3.4, von: .06 * g, bis: zufall(.18, .4) * g, alpha: .75, dauer: zufall(.45, .9), farbe: farbe == null ? 0xe9d9b8 : farbe, vw: zufall(-1, 1) }); } };
  B.welle = function (x, y, g, farbe, flach) { this.teilchen({ bild: "ring", x: x, y: y, von: .08 * g, bis: g, sy: flach ? .3 : 1, dauer: flach ? .6 : .36, farbe: farbe, licht: true, alpha: .9, ebene: flach ? this.ebenen.hinten : null }); };
  B.funken = function (x, y, n, kraft, farben, g, m) { m = m || 1;  for (var i = 0; i < n; i++) { var a = zufall(0, TAU), v = zufall(.4, 1) * kraft; this.teilchen({ bild: "strich", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, zug: 3.6, g: g == null ? 240 : g, von: zufall(.12, .28) * m, bis: .04 * m, dauer: zufall(.25, .6), farbe: farben[i % farben.length], licht: true, lang: true }); } };
  B.einschlag = function (x, y, g, farbe) {
    this.teilchen({ bild: "stern", x: x, y: y, von: .1 + .1 * g, bis: .22 + .26 * g, dauer: .2, w: zufall(0, TAU), halten: .55 }); this.teilchen({ bild: "schein", x: x, y: y, von: 1 + g, bis: 1.6 + 1.8 * g, dauer: .32, farbe: farbe || 0xffc868, licht: true }); this.welle(x, y, .6 + g, 0xffe1a0);
    this.funken(x, y, 10 + 8 * g, 260 + 260 * g, [0xffd66b, 0xffffff, 0xffa53d]); this.blitz(x, y, [1, .72, .35], 1.2 + g, 110 + 60 * g); this.ruck = Math.max(this.ruck, 2.5 + g * 5);
  };
  B.konfetti = function (x, y, n, kraft, g) { g = g || 1;  for (var i = 0; i < n; i++) this.teilchen({ bild: this.P.Texture.WHITE, x: x + zufall(-6, 6), y: y, vx: zufall(-1, 1) * kraft, vy: -zufall(.5, 1.25) * kraft, g: kraft * 1.3, zug: 1.4, von: 1, sx: zufall(4, 7) * g, sy: zufall(2.5, 4) * g, vw: zufall(-6, 6), flattern: zufall(7, 14), pendel: 26, dauer: zufall(1.3, 2.4), halten: .75, farbe: [0xff5d5d, 0xffd23f, 0x4dd17a, 0x59b4ff, 0xff9df0][i % 5] }); };
  B.feuerwerk = function () { var x = zufall(.1, .9) * this.b, y = zufall(12, 90), f = [[0xffd23f], [0xff6b6b], [0x7ee0ff], [0x8dff9a]][Math.random() * 4 | 0]; this.funken(x, y, 22, 260, f, 70); this.blitz(x, y, [1, .8, .6], .6, 160); };
  /** Schwenkende Lichtkegel von oben; gibt die Funktion zurück, die sie je Bild bewegt. */
  B.kegel = function (farben, alpha) {
    var b = this, m = (farben.length - 1) / 2, liste = farben.map(function (f, i) { return { s: b.sprite("strich", b.ebenen.hinten, { farbe: f, licht: true }), i: i - m }; });
    return function (w, h) { liste.forEach(function (k) { var l = h * 1.15, a = Math.PI / 2 - k.i * .42 + Math.sin(b.zeit * .5 + k.i * 2) * .1; k.s.position.set(w / 2 + k.i * w * .42 + Math.cos(a) * l / 2, -30 + Math.sin(a) * l / 2); k.s.rotation = a; k.s.scale.set(-l / 128, 7); k.s.alpha = alpha + alpha * .18 * Math.sin(b.zeit * 3 + k.i); }); };
  };
  /** Treibender Staub oder Glut im Licht. */
  B.schweben = function (n, farbe, alpha, gross) {
    var b = this, liste = Array.from({ length: n }, function () { return { s: b.sprite("punkt", b.ebenen.vorne, { farbe: farbe, licht: true }), x: Math.random(), y: Math.random(), p: zufall(0, 6), v: zufall(.008, .03) }; });
    return function (w, h, dt) { liste.forEach(function (p) { p.y -= p.v * dt; p.x += Math.sin(b.zeit * .4 + p.p) * .01 * dt; if (p.y < 0) { p.y = 1; p.x = Math.random(); } p.s.position.set(p.x * w, p.y * h); p.s.scale.set(gross || .07); p.s.alpha = alpha * (1 + Math.sin(b.zeit * 1.4 + p.p)); }); };
  };
  /** Wer sich schnell bewegt, wirbelt am Boden Staub auf. */
  B.tritte = function (farbe, ab) { var b = this; this.akteure.forEach(function (k) { if (k.deckung > .3 && Math.hypot(k.vx, k.vy) > (ab || 25) && b.takt("tritt" + k.key, .1)) { var g = k.gross / 110; b.teilchen({ bild: "wolke", x: k.x - Math.sign(k.vx) * 8 * g, y: k.y, vx: -k.vx * .2 + zufall(-8, 8), vy: -zufall(6, 24), zug: 2, von: .06 * g, bis: zufall(.16, .3) * g, alpha: .7, dauer: .6, farbe: farbe }); } }); };
  /** Gleichmäßiger Auslöser: true, wenn seit dem letzten Mal `abstand` Sekunden vergangen sind. */
  B.takt = function (name, abstand) { var t = this.takte[name] || 0; if (this.zeit < t) return false; this.takte[name] = this.zeit + abstand; return true; };
  B.akteur = function (key) { return this.akteure.get(key) || null; };
  /** Kamera: Zoom um einen Punkt in Weltmaßen; ohne Punkt zurück in die Totale. */
  B.blick = function (zoom, x, y) { this.kam.z.z = zoom || 1; this.kam.x.z = zoom > 1 && x != null ? x : this.b / 2; this.kam.y.z = zoom > 1 && y != null ? y : this.h / 2; };

  // ---------- Ablauf ----------
  B.haenge = function (arena, a) {
    if (this.arena && this.arena !== arena) this.arena.classList.remove("bu-an"); this.arena = arena; this.a = a; this.seit = 9; this.getrennt = 0; this.fertig = false; this.phase = null;
    if (this.leinwand.parentNode !== arena) arena.insertBefore(this.leinwand, arena.firstChild);
    if (!this.bildId) { this.letzte = 0; this.bildlauf = this.lauf.bind(this); this.bildId = requestAnimationFrame(this.bildlauf); }
  };
  B.lauf = function (jetzt) {
    if (this.weg) return; this.bildId = requestAnimationFrame(this.bildlauf);
    if (!this.arena.isConnected) { if (!this.getrennt) this.getrennt = jetzt; else if (jetzt - this.getrennt > 4000) this.zerstoere(); return; }
    if (document.hidden) { this.letzte = 0; return; }
    var r = this.arena.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight || !r.width) { this.letzte = 0; return; }
    var dt = this.letzte ? (jetzt - this.letzte) / 1000 : 1 / 60, wach = this.regie.wach(this.a, this.arena) || this.ruck > .3; if (!wach && dt < .028) return; this.letzte = jetzt;
    this.schritt(Math.min(dt, .05), r, wach);
    if (wach && dt < .25) { var m = this.messung; m.n++; m.t += dt; if (m.n === 45) { if (m.t / 45 > .026 && this.dichte > 1) { this.dichte = Math.max(1, this.dichte * .7); this.max = 140; this.b = 0; } m.n = m.t = 0; } }
  };
  B.schritt = function (dt, rahmen, wach) {
    var g = this.regie, selbst = this, k = this.kam; this.rahmen = rahmen = { left: rahmen.left + this.arena.clientLeft, top: rahmen.top + this.arena.clientTop, width: this.arena.clientWidth, height: this.arena.clientHeight };
    if (Math.abs(this.b - rahmen.width) > .5 || Math.abs(this.h - rahmen.height) > .5) { this.b = rahmen.width; this.h = rahmen.height; /* Sehr hohe Szenen (Zombie mit großer Gruppe) würden sonst die Texturgrenze alter Handys sprengen. */ this.renderer.resize(this.b, this.h, Math.min(this.dichte, 4096 / Math.max(this.b, this.h))); if (!k.fertig) { k.x.w = this.b / 2; k.y.w = this.h / 2; k.fertig = true; } if (k.z.z === 1) this.blick(1); this.seit = 9; }
    var echt = dt; if (g.tempo) dt *= g.tempo(this);
    this.zeit += dt; this.ruck *= Math.exp(-echt * 7.5); var phase = g.phase ? g.phase(this.arena) : ""; if (phase !== this.phase) { var alt = this.phase; this.phase = phase; if (alt !== null && g.wechsel) g.wechsel(this, phase, alt); }
    // Die Kamera bewegt die HTML-Ebenen mit, damit Namensschilder an ihren Figuren bleiben.
    for (var n = Math.max(1, Math.ceil(echt / .012)), i = 0; i < n; i++) { k.z.schritt(echt / n); k.x.schritt(echt / n); k.y.schritt(echt / n); }
    var z = Math.max(1, k.z.w), rx = Math.sin(this.zeit * 61) * this.ruck, ry = Math.sin(this.zeit * 73 + 1) * this.ruck * .7, ruhig = z < 1.002 && this.ruck < .1;
    var ux = klemme(this.b / 2 - k.x.w * z, this.b * (1 - z), 0) + rx, uy = klemme(this.h / 2 - k.y.w * z, this.h * (1 - z), 0) + ry;
    if (g.kamera) g.kamera(this.arena).forEach(function (e) {
      if (ruhig) { if (e.style.scale) e.style.translate = e.style.scale = ""; return; }
      var u = getComputedStyle(e).transformOrigin.split(" ").map(parseFloat); e.style.scale = z.toFixed(4);
      e.style.translate = (ux + (e.offsetLeft + u[0]) * (z - 1)).toFixed(2) + "px " + (uy + (e.offsetTop + u[1]) * (z - 1)).toFixed(2) + "px";
    });
    // Bezug: Wo liegt die Welt gerade? Enthält Kamera und eigene Verschiebungen der Szene.
    var bezug = g.bezug ? g.bezug(this.arena) : this.arena, r = bezug.getBoundingClientRect(), s = r.width / Math.max(1, bezug.offsetWidth); this.basis = bezug === this.arena ? { x: 0, y: 0, s: 1 } : { x: r.left - rahmen.left, y: r.top - rahmen.top, s: s }; this.welt.position.set(this.basis.x, this.basis.y); this.welt.scale.set(this.basis.s); this.wb = bezug.offsetWidth; this.wh = bezug.offsetHeight;
    // Steht alles still, reicht es, das HTML ein paarmal pro Sekunde zu lesen.
    this.seit += dt; if (wach || !ruhig || this.seit > .2) {
      var da = new Set(); g.figuren(this.arena, this.a).forEach(function (e) { if (!e.el) return; da.add(e.key); var a = selbst.akteure.get(e.key); if (!a) { a = new Akteur(selbst, e.key, e); selbst.akteure.set(e.key, a); } a.lies(e, wach || !ruhig ? dt : selbst.seit, selbst.basis); });
      this.akteure.forEach(function (a, key) { if (!da.has(key)) { a.zerstoere(); selbst.akteure.delete(key); } }); this.seit = 0;
    }
    if (g.bild) g.bild(this, dt, wach);
    this.akteure.forEach(function (a) { a.zeichne(dt); });
    this.schrittPartikel(dt);
    var o = this.licht.uniforms.uOrt, c = this.licht.uniforms.uFarbe, lichter = (g.lichter ? g.lichter(this) : []).slice(0, LICHTER - this.blitze.length).concat(this.blitze); this.blitze.forEach(function (b) { b.s *= Math.exp(-dt * 7); }); this.blitze = this.blitze.filter(function (b) { return b.s > .02; });
    for (i = 0; i < LICHTER; i++) { var l = lichter[i]; if (!l) { c[i * 4 + 3] = 0; continue; } o[i * 4] = this.basis.x + l.x * s; o[i * 4 + 1] = this.basis.y + l.y * s; o[i * 4 + 2] = (l.z || 50) * s; o[i * 4 + 3] = l.w * s; c[i * 4] = l.f[0]; c[i * 4 + 1] = l.f[1]; c[i * 4 + 2] = l.f[2]; c[i * 4 + 3] = l.s; }
    this.licht.uniforms.uZeit = this.zeit; this.licht.update();
    // Erst umschalten, wenn Kulisse und alle sichtbaren Figuren geladen sind, sonst blitzt eine halbe Szene auf.
    if (!this.fertig) { var bereit = g.bereit ? g.bereit(this) : true; this.akteure.forEach(function (a) { if (a.teil && !selbst.quelle(a.teil.url)) bereit = false; }); if (bereit) { this.fertig = true; this.arena.classList.add("bu-an"); } }
    this.renderer.render(this.szene);
  };
  B.zerstoere = function () {
    if (this.weg) return; this.weg = true; cancelAnimationFrame(this.bildId); offen.delete(this.art);
    if (this.arena) { this.arena.classList.remove("bu-an"); if (this.regie.kamera) this.regie.kamera(this.arena).forEach(function (e) { e.style.translate = e.style.scale = ""; }); }
    this.leinwand.remove(); try { this.renderer.destroy(); } catch (_) { /* Kontext schon verloren */ }
  };

  function moeglich() { return !!pfad || typeof PIXI !== "undefined" ? keksBuehne.moeglich() : false; }
  /**
   * Hängt die Bühne in `arena` ein. Mehrfach aufrufbar: Beim Aktualisieren der Karte wandert dieselbe Leinwand weiter.
   * Gibt sofort zurück; bis alles geladen ist, zeigt das HTML die Szene.
   */
  function spiegle(art, arena, a, regie) {
    if (!moeglich() || !BEWEGUNG || spielBuehne.aus) return;
    var e = offen.get(art); if (!e) { var b = new Buehne(art, regie); e = { b: b, bau: b.baue() }; offen.set(art, e); e.bau.catch(function (f) { console.warn("Bühne nicht verfügbar", f); if (offen.get(art) === e) offen.delete(art); }); }
    e.ziel = arena; e.a = a;
    e.bau.then(function () {
      requestAnimationFrame(function () { if (e.ziel !== arena || e.b.weg) return; if (arena.isConnected) e.b.haenge(arena, a); else if (!e.b.arena) e.b.zerstoere(); });
    }, function () {});
  }
  return { spiegle: spiegle, moeglich: moeglich, ausschnitt: ausschnitt, matrix: matrix, koerper: koerper, offen: offen, aus: false };
})();
