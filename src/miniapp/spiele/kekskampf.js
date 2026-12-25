/*
 * Kekskampf-Bühne: das Killer-Plätzchen als WebGL-Szene mit PixiJS, nur innerhalb der Arena.
 * Lebensbalken, Namen und Texte bleiben normales HTML darüber. bosskampf.js steuert den Ablauf;
 * ohne WebGL, bei Ladefehlern oder reduzierter Bewegung läuft dort weiter der gezeichnete Kampf.
 */
var keksBuehne = (function () {
  "use strict";
  var TAU = Math.PI * 2, laden = null;
  var klemme = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var weich = function (a, b, v) { v = klemme((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var zufall = function (a, b) { return a + Math.random() * (b - a); };
  var RAUS = function (t) { return 1 - Math.pow(1 - t, 3); }, REIN = function (t) { return t * t * t; }, BEIDE = function (t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };

  function bild(url) {
    return new Promise(function (ok, fehler) { var b = new Image(); b.onload = function () { ok(b); }; b.onerror = function () { fehler(new Error("Bild fehlt: " + url)); }; b.src = url; });
  }
  /** PixiJS und Bilder einmal je Seite laden. Das Skript braucht wegen der CSP den Nonce der Seite. */
  function ladeAlles(k) {
    if (laden) return laden;
    var skript = typeof PIXI !== "undefined" ? Promise.resolve() : new Promise(function (ok, fehler) {
      var s = document.createElement("script"), vorbild = document.querySelector("script[nonce]");
      if (vorbild) s.nonce = vorbild.nonce;
      s.onload = ok; s.onerror = function () { fehler(new Error("PixiJS nicht geladen")); }; s.src = k.pixi; document.head.appendChild(s);
    });
    var namen = Object.keys(k.bilder), figuren = Array.from(new Set(Object.values(k.figuren).map(function (f) { return f.atlas; })));
    laden = Promise.all([skript].concat(namen.map(function (n) { return bild(k.bilder[n]); }), figuren.map(bild))).then(function (r) {
      var o = { figuren: {} };
      namen.forEach(function (n, i) { o[n] = r[i + 1]; });
      figuren.forEach(function (u, i) { o.figuren[u] = r[i + 1 + namen.length]; });
      return o;
    });
    laden.catch(function () { laden = null; });
    return laden;
  }

  var VERTEX = "#version 300 es\nin vec2 aPosition;in vec2 aUV;in float aWinkel;uniform mat3 uProjectionMatrix;uniform mat3 uWorldTransformMatrix;uniform mat3 uTransformMatrix;out vec2 vUV;out vec2 vOrt;out vec2 vX;out vec2 vY;out vec2 vLokal;" +
    "void main(){mat3 m=uWorldTransformMatrix*uTransformMatrix;vec3 p=m*vec3(aPosition,1.);gl_Position=vec4((uProjectionMatrix*p).xy,0.,1.);vUV=aUV;vOrt=p.xy;vLokal=aPosition;float c=cos(aWinkel),s=sin(aWinkel);vX=normalize(mat2(m)*vec2(c,s));vY=normalize(mat2(m)*vec2(-s,c));}";
  // Live-Beleuchtung aus dem Relief: Mond, drei bewegliche Lichter, Glanz auf dem Zuckerguss, kühle Lichtkante
  var FRAGMENT = "#version 300 es\nprecision highp float;in vec2 vUV;in vec2 vOrt;in vec2 vX;in vec2 vY;out vec4 finalColor;uniform sampler2D uBild;uniform sampler2D uRelief;uniform vec4 uOrt[3];uniform vec4 uFarbe[3];uniform vec4 uBlitz;uniform float uDeckung;uniform float uMass;" +
    "void main(){vec4 b=texture(uBild,vUV);if(b.a<.004)discard;vec3 r=texture(uRelief,vUV).rgb;vec2 q=(r.xy-.502)*2.;vec2 nn=vX*q.x+vY*q.y;vec3 n=vec3(nn,sqrt(max(.02,1.-dot(q,q))));float glanz=r.z;" +
    "vec3 l=normalize(vec3(.5,-.75,.62));float d=max(dot(n,l),0.);vec3 licht=vec3(.60,.58,.72)+vec3(.62,.58,.50)*d;float sp=pow(max(dot(n,normalize(l+vec3(0.,0.,1.))),0.),34.)*glanz*.9;" +
    "for(int i=0;i<3;i++){vec3 v=vec3((uOrt[i].xy-vOrt)/uMass,uOrt[i].z);float w=length(v);vec3 k=v/w;float a=uFarbe[i].w/(1.+pow(w/uOrt[i].w,2.)*4.);licht+=uFarbe[i].rgb*max(dot(n,k),0.)*a;sp+=pow(max(dot(n,normalize(k+vec3(0.,0.,1.))),0.),26.)*glanz*a*.7;}" +
    "float kante=pow(1.-n.z,1.6)*max(0.,dot(normalize(nn+vec2(.0001)),vec2(.62,-.78)));vec3 c=b.rgb*licht+(vec3(sp)+vec3(.45,.62,1.)*kante*.55)*b.a;c=mix(c,uBlitz.rgb*b.a,uBlitz.a);finalColor=vec4(c,b.a)*uDeckung;}";
  // Augen werden im Shader gezeichnet: so können sie frei blicken, blinzeln und glühen
  var AUGE = "#version 300 es\nprecision highp float;in vec2 vLokal;out vec4 finalColor;uniform vec4 uBlick;uniform vec4 uBlitz;uniform float uDeckung;uniform float uGlut;uniform float uPupille;uniform float uSeite;" +
    "float fl(float d){float w=fwidth(d);return clamp(.5-d/max(w,.001),0.,1.);}" +
    "void main(){vec2 p=vLokal;vec2 e=p/vec2(1.,1.12);float r=length(e)-12.;float a=fl(r-1.9);if(a<=0.)discard;vec3 c=mix(vec3(1.,.99,.94),vec3(.80,.76,.86),smoothstep(-3.,13.,p.y*.3-p.x*.0+length(e)-6.));" +
    "vec2 g=p-uBlick.xy*vec2(6.2,5.6);float ir=length(g);vec3 iris=mix(vec3(1.,.30,.12),vec3(.62,.04,.08),smoothstep(1.,7.,ir));iris+=vec3(1.,.45,.1)*uGlut*(1.-smoothstep(2.,7.5,ir));c=mix(c,vec3(.25,.02,.05),fl(ir-7.6));c=mix(c,iris,fl(ir-6.7));c=mix(c,vec3(.07,.02,.03),fl(length(g/vec2(.62,1.))-uPupille));" +
    "c=mix(c,vec3(1.),fl(length(g-vec2(-2.3,-2.9))-2.));c=mix(c,vec3(1.),fl(length(g-vec2(2.6,2.4))-.9)*.8);c=mix(c,vec3(1.,.35,.1),uGlut*.22);" +
    "float lid=p.y-(-13.6+uBlick.z*27.2+uSeite*p.x*uBlick.w);vec3 teig=vec3(.62,.35,.14)*(1.05-.02*(p.y+13.));c=mix(c,vec3(.137,.094,.082),fl(lid-2.4));c=mix(c,teig,fl(lid));c=mix(c,vec3(.137,.094,.082),1.-fl(r));c=mix(c,uBlitz.rgb,uBlitz.a);finalColor=vec4(c,1.)*a*uDeckung;}";

  /** Kleine Effektbilder in einer gemeinsamen Textur, damit alle Partikel in einem Zug gezeichnet werden. */
  function effektBilder(P) {
    var c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 512;
    function feld(x, y, b, zeichne) { g.save(); g.translate(x + b / 2, y + b / 2); zeichne(b / 2 - 2); g.restore(); return [x, y, b, b]; }
    var f = {
      schein: feld(0, 0, 128, function (r) { var v = g.createRadialGradient(0, 0, 0, 0, 0, r); v.addColorStop(0, "#fff"); v.addColorStop(.18, "rgba(255,255,255,.62)"); v.addColorStop(.45, "rgba(255,255,255,.2)"); v.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = v; g.fillRect(-r, -r, r * 2, r * 2); }),
      wolke: feld(128, 0, 128, function (r) { [[0, 0, .62], [-.4, .12, .45], [.42, .1, .48], [-.12, -.35, .45], [.2, .36, .4]].forEach(function (k) { var x = k[0] * r, y = k[1] * r, w = k[2] * r, v = g.createRadialGradient(x - w * .25, y - w * .3, w * .1, x, y, w); v.addColorStop(0, "rgba(255,255,255,.95)"); v.addColorStop(.65, "rgba(255,255,255,.6)"); v.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = v; g.beginPath(); g.arc(x, y, w, 0, TAU); g.fill(); }); }),
      ring: feld(256, 0, 128, function (r) { var v = g.createRadialGradient(0, 0, r * .66, 0, 0, r); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(.7, "rgba(255,255,255,.95)"); v.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = v; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }),
      stern: feld(0, 128, 256, function (r) { function zacken(a, b, farbe) { g.beginPath(); for (var i = 0; i < 28; i++) { var w = i / 28 * TAU, l = i % 2 ? b : a * (.72 + .28 * Math.abs(Math.sin(i * 2.7))); g.lineTo(Math.cos(w) * l * r, Math.sin(w) * l * r); } g.closePath(); g.fillStyle = farbe; g.fill(); } zacken(1, .5, "#ff9d2e"); zacken(.86, .44, "#ffe14d"); zacken(.62, .34, "#fffdf0"); }),
      strich: feld(256, 128, 128, function (r) { var v = g.createLinearGradient(-r, 0, r, 0); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(.8, "#fff"); v.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = v; g.beginPath(); g.ellipse(0, 0, r, 5, 0, 0, TAU); g.fill(); }),
      flocke: feld(384, 0, 64, function (r) { g.strokeStyle = "#fff"; g.lineWidth = 4; g.lineCap = "round"; for (var i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * .9); g.moveTo(-r * .28, -r * .75); g.lineTo(0, -r * .5); g.lineTo(r * .28, -r * .75); g.stroke(); } }),
      punkt: feld(448, 0, 32, function (r) { g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, r * .8, 0, TAU); g.fill(); }),
      funke: feld(384, 64, 64, function (r) { g.fillStyle = "#fff"; g.beginPath(); for (var i = 0; i < 8; i++) { var l = i % 2 ? r * .2 : r; g.lineTo(Math.cos(i * TAU / 8) * l, Math.sin(i * TAU / 8) * l); } g.fill(); }),
      birne: feld(448, 64, 64, function (r) { g.fillStyle = "#2b2140"; g.fillRect(-7, -r, 14, 14); var v = g.createRadialGradient(-6, -2, 2, 0, 4, r * .8); v.addColorStop(0, "#fff"); v.addColorStop(.4, "#e8e8e8"); v.addColorStop(1, "#9a9a9a"); g.fillStyle = v; g.beginPath(); g.ellipse(0, 5, r * .55, r * .74, 0, 0, TAU); g.fill(); }),
      schatten: feld(256, 256, 128, function (r) { var v = g.createRadialGradient(0, 0, 0, 0, 0, r); v.addColorStop(0, "rgba(20,8,40,.75)"); v.addColorStop(.6, "rgba(20,8,40,.45)"); v.addColorStop(1, "rgba(20,8,40,0)"); g.fillStyle = v; g.fillRect(-r, -r, r * 2, r * 2); }),
      tropfen: feld(384, 128, 64, function (r) { g.fillStyle = "#fffaf0"; g.strokeStyle = "#b9b2cc"; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, r * .55, r * .7, 0, 0, TAU); g.fill(); g.stroke(); })
    };
    var quelle = new P.ImageSource({ resource: c, autoGenerateMipmaps: true }), aus = {};
    Object.keys(f).forEach(function (n) { aus[n] = new P.Texture({ source: quelle, frame: new P.Rectangle(f[n][0], f[n][1], f[n][2], f[n][3]) }); });
    return aus;
  }
  function textBild(P, text, groesse, farben, winkelLinie) {
    var c = document.createElement("canvas"), g = c.getContext("2d"), m = 2.5, f = "italic 900 " + groesse * m + "px Inter, system-ui, 'Segoe UI', Roboto, sans-serif";
    g.font = f; var b = Math.ceil(g.measureText(text).width + groesse * m * .7), h = Math.ceil(groesse * m * 1.5); c.width = b; c.height = h;
    g.font = f; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.strokeStyle = "#2a1020"; g.lineWidth = groesse * m * (winkelLinie || .3); g.strokeText(text, b / 2, h / 2 + 2);
    var v = g.createLinearGradient(0, h * .22, 0, h * .8); farben.forEach(function (k, i) { v.addColorStop(i / (farben.length - 1), k); }); g.fillStyle = v; g.fillText(text, b / 2, h / 2);
    return { textur: P.Texture.from(c), mass: 1 / m };
  }

  /** Gedämpfte Feder: folgt ihrem Ziel mit Schwung und Nachwippen. */
  function Feder(wert, kraft, daempfung) { this.w = wert; this.z = wert; this.v = 0; this.k = kraft; this.d = daempfung; }
  Feder.prototype.schritt = function (dt) { this.v += ((this.z - this.w) * this.k - this.v * this.d) * dt; this.w += this.v * dt; };

  // Saatpunkte der Bruchstücke im Rumpf; ab Knabberstufe 2 bzw. 3 fehlen Arm und Bein
  var SCHERBEN = [[30, 152, 2], [54, 142, 2], [80, 132, 0], [102, 122, 0], [122, 140, 0], [142, 122, 0], [168, 122, 0], [188, 112, 0], [202, 98, 0], [94, 156, 0], [142, 158, 0], [118, 172, 0], [92, 184, 0], [70, 204, 0], [152, 186, 3], [172, 206, 3]];
  function scherbe(i) {
    var pol = [[2, 80], [228, 80], [228, 226], [2, 226]], s = SCHERBEN[i];
    SCHERBEN.forEach(function (t, j) {
      if (j === i) return;
      var mx = (s[0] + t[0]) / 2, my = (s[1] + t[1]) / 2, nx = t[0] - s[0], ny = t[1] - s[1], neu = [];
      pol.forEach(function (a, n) {
        var b = pol[(n + 1) % pol.length], da = (a[0] - mx) * nx + (a[1] - my) * ny, db = (b[0] - mx) * nx + (b[1] - my) * ny;
        if (da <= 0) neu.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) { var q = da / (da - db); neu.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]); }
      });
      pol = neu;
    });
    return pol;
  }

  /**
   * Baut die Bühne in `arena`. `orte()` liefert Maße in CSS-Pixeln: b, h, bodenY und je Kämpfer/Schläfer x, y (Füße).
   * Ergebnis: Promise mit der Steuerung oder null, wenn das Gerät kein WebGL kann.
   */
  async function baue(arena, daten, orte) {
    var k = daten.keks, medien = await ladeAlles(k), P = PIXI;
    var dichte = Math.min(window.devicePixelRatio || 1, 2);
    var renderer = new P.WebGLRenderer(), mass = orte();
    await renderer.init({ width: mass.b, height: mass.h, resolution: dichte, autoDensity: true, antialias: false, backgroundColor: 0x1a1c52, powerPreference: "high-performance", preserveDrawingBuffer: false });
    var leinwand = renderer.canvas; leinwand.className = "keks-leinwand"; leinwand.setAttribute("aria-hidden", "true");
    arena.insertBefore(leinwand, arena.firstChild);

    var fx = effektBilder(P), atlas = k.atlas;
    var farbQuelle = new P.ImageSource({ resource: medien.farbe, autoGenerateMipmaps: true }), reliefQuelle = new P.ImageSource({ resource: medien.relief, alphaMode: "no-premultiply-alpha", autoGenerateMipmaps: true });
    var licht = new P.UniformGroup({
      uOrt: { value: new Float32Array(12), type: "vec4<f32>", size: 3 }, uFarbe: { value: new Float32Array(12), type: "vec4<f32>", size: 3 },
      uBlitz: { value: new Float32Array([1, 1, 1, 0]), type: "vec4<f32>" }, uDeckung: { value: 1, type: "f32" }, uMass: { value: 1, type: "f32" }
    });
    var glasLicht = new P.UniformGroup({ uOrt: { value: licht.uniforms.uOrt, type: "vec4<f32>", size: 3 }, uFarbe: { value: licht.uniforms.uFarbe, type: "vec4<f32>", size: 3 }, uBlitz: { value: new Float32Array([1, 1, 1, 0]), type: "vec4<f32>" }, uDeckung: { value: 1, type: "f32" }, uMass: { value: 1, type: "f32" } });
    function shader(l) { return P.Shader.from({ gl: { vertex: VERTEX, fragment: FRAGMENT }, resources: { licht: l, uBild: farbQuelle, uRelief: reliefQuelle } }); }
    var teigShader = shader(licht), glasShader = shader(glasLicht);

    /** Bildteil als Gitter in Boss-Koordinaten; `biege` verformt es punktweise. */
    function Teil(name, nx, ny, sh) {
      var t = atlas.teile[name]; this.t = t; this.nx = nx || 1; this.ny = ny || 1;
      var pos = [], uv = [], idx = [];
      for (var j = 0; j <= this.ny; j++) for (var i = 0; i <= this.nx; i++) {
        pos.push(t[4] + t[6] * i / this.nx, t[5] + t[7] * j / this.ny); uv.push(0, 0);
        if (i < this.nx && j < this.ny) { var a = j * (this.nx + 1) + i, b = a + this.nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      }
      this.ruhe = new Float32Array(pos); this.pos = new Float32Array(pos); this.uv = new Float32Array(uv); this.winkel = new Float32Array(pos.length / 2);
      this.geo = new P.MeshGeometry({ positions: this.pos, uvs: this.uv, indices: new Uint32Array(idx) });
      this.geo.addAttribute("aWinkel", { buffer: this.winkel, format: "float32", stride: 4, offset: 0 });
      this.netz = new P.Mesh({ geometry: this.geo, shader: sh || teigShader });
      this.name = null; this.zeige(name);
    }
    Teil.prototype.zeige = function (name) {
      if (name === this.name) return; this.name = name; var t = atlas.teile[name];
      for (var j = 0, n = 0; j <= this.ny; j++) for (var i = 0; i <= this.nx; i++) { this.uv[n++] = (t[0] + t[2] * i / this.nx) / atlas.breite; this.uv[n++] = (t[1] + t[3] * j / this.ny) / atlas.hoehe; }
      this.geo.getBuffer("aUV").update();
    };
    Teil.prototype.biege = function (fn) {
      for (var i = 0; i < this.winkel.length; i++) { var e = fn(this.ruhe[i * 2], this.ruhe[i * 2 + 1]); this.pos[i * 2] = e[0]; this.pos[i * 2 + 1] = e[1]; this.winkel[i] = e[2]; }
      this.geo.getBuffer("aPosition").update(); this.geo.getBuffer("aWinkel").update();
    };
    function atlasBild(name) { var t = atlas.teile[name]; return new P.Texture({ source: farbQuelle, frame: new P.Rectangle(t[0], t[1], t[2], t[3]) }); }
    function sprite(tex, x, y, anker) { var s = new P.Sprite(tex); s.anchor.set(anker == null ? .5 : anker); s.position.set(x || 0, y || 0); return s; }
    function gruppe(eltern) { var c = new P.Container(); if (eltern) eltern.addChild(c); return c; }

    // ---------- Aufbau der Ebenen ----------
    var szene = new P.Container(), himmel = gruppe(szene), welt = gruppe(szene), vorne = gruppe(szene);
    var kulisse = k.atlas.kulisse;
    var sHimmel = sprite(new P.Texture({ source: new P.ImageSource({ resource: medien.himmel }) }), 0, 0, 0); himmel.addChild(sHimmel);
    var dorf = gruppe(welt), sDorf = sprite(new P.Texture({ source: new P.ImageSource({ resource: medien.dorf }) }), 0, 0, 0); sDorf.scale.set(.5); dorf.addChild(sDorf);
    var fensterLicht = kulisse.dorf.fenster.map(function (f) { var s = sprite(fx.schein, f[0], f[1]); s.blendMode = "add"; s.tint = 0xffb347; s.scale.set(f[2] / 26); s._g = f[2] / 26; dorf.addChild(s); return s; });
    var boden = gruppe(welt), sBoden = sprite(new P.Texture({ source: new P.ImageSource({ resource: medien.boden }) }), 0, 0, 0); sBoden.scale.set(.5); boden.addChild(sBoden);
    var bodenLicht = sprite(fx.schein); bodenLicht.blendMode = "add"; bodenLicht.tint = 0xffc27a; bodenLicht.alpha = .2; welt.addChild(bodenLicht);
    var hintenFx = gruppe(welt);
    var bossSchatten = sprite(fx.schatten); welt.addChild(bossSchatten);
    var truemmer = gruppe(welt), boss = gruppe(welt), kaempferEbene = gruppe(welt), vorneFx = gruppe(welt), textEbene = gruppe(welt), reiheEbene = gruppe(szene);
    szene.addChild(vorne); // Die wartende Reihe steht fest unter ihren Namen, nur der Angreifer fährt mit der Kamera
    var schneeEbene = gruppe(vorne), kette = gruppe(vorne), blende = sprite(P.Texture.WHITE, 0, 0, 0); blende.alpha = 0; vorne.addChild(blende);

    // ---------- Das Plätzchen ----------
    var drehung = gruppe(boss); drehung.pivot.set(120, 128); drehung.position.set(120, 128); boss.pivot.set(120, 216);
    var stange = new Teil("stange"), stangeC = gruppe(drehung); stangeC.addChild(stange.netz);
    var rumpf = new Teil("koerper0", 26, 16); drehung.addChild(rumpf.netz);
    var risse = new Teil("risse", 26, 16); drehung.addChild(risse.netz);
    var kopf = gruppe(drehung); kopf.pivot.set(120, 112);
    var schaedel = new Teil("kopf0"); kopf.addChild(schaedel.netz);
    var kopfriss = new Teil("kopfriss"); kopf.addChild(kopfriss.netz);
    var glut = [101, 139].map(function (x) { var s = sprite(fx.schein, x, 72); s.blendMode = "add"; s.tint = 0xff3b1f; return s; });
    var augen = [101, 139].map(function (x, i) {
      var e = new P.UniformGroup({ uBlick: { value: new Float32Array(4), type: "vec4<f32>" }, uGlut: { value: 0, type: "f32" }, uPupille: { value: 3.4, type: "f32" }, uSeite: { value: i ? -1 : 1, type: "f32" } });
      var g = new P.MeshGeometry({ positions: new Float32Array([-16, -17, 16, -17, 16, 17, -16, 17]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
      g.addAttribute("aWinkel", { buffer: new Float32Array(4), format: "float32", stride: 4, offset: 0 });
      var n = new P.Mesh({ geometry: g, shader: P.Shader.from({ gl: { vertex: VERTEX, fragment: AUGE }, resources: { licht: licht, auge: e } }) });
      n.position.set(x, 72); kopf.addChild(n); return { netz: n, e: e };
    });
    var zu = ["zuL", "zuR"].map(function (n) { var t = new Teil(n); kopf.addChild(t.netz); return t; });
    var kreuz = ["kreuzL", "kreuzR"].map(function (n) { var t = new Teil(n); kopf.addChild(t.netz); return t; });
    var maul = {}, maulC = gruppe(kopf); maulC.pivot.set(120, 92); maulC.position.set(120, 92);
    ["grins", "bruell", "aua", "schlapp"].forEach(function (n) { maul[n] = new Teil(n); maulC.addChild(maul[n].netz); });
    var brauen = [["braueL", 98, 58.5], ["braueR", 142, 58.5]].map(function (e) { var c = gruppe(kopf), t = new Teil(e[0]); c.pivot.set(e[1], e[2]); c.position.set(e[1], e[2]); c.addChild(t.netz); return c; });
    glut.forEach(function (s) { kopf.addChild(s); });
    var muetze = new Teil("muetze", 16, 8), muetzeC = gruppe(kopf); muetzeC.addChild(muetze.netz); muetzeC.position.set(118, 44); muetzeC.rotation = -.09;

    var f = { x: new Feder(0, 160, 15), neig: new Feder(0, 150, 9), quetsch: new Feder(0, 320, 13), armL: new Feder(0, 90, 7), armR: new Feder(0, 90, 7), beinL: new Feder(0, 180, 14), beinR: new Feder(0, 180, 14), kopf: new Feder(0, 130, 7), kopfY: new Feder(0, 220, 12), zipfel: new Feder(0, 60, 4), stange: new Feder(0, 110, 7), kiefer: new Feder(0, 260, 14), bx: new Feder(0, 160, 18), by: new Feder(.12, 160, 18), lid: new Feder(.28, 420, 34), braue: new Feder(0, 200, 13), glut: new Feder(.25, 60, 12) };
    var bossY = 0, rollen = 0, bossSkala = 1, mimik = "grins", stufe = 0, rissig = 0, blitz = 0, blitzFarbe = [1, 1, 1], ganz = true, atmen = 1, naechstesBlinzeln = 1.5, blinzeln = 0, kopfFlug = null;

    function sagMimik(m) { mimik = m; }
    function verforme() {
      var aL = f.armL.w, aR = f.armR.w, bL = f.beinL.w, bR = f.beinR.w;
      function biege(x, y) {
        var w = 0, nx = x, ny = y, t, g, c, s, px, py;
        function dreh(cx, cy, win) { c = Math.cos(win); s = Math.sin(win); px = nx - cx; py = ny - cy; nx = cx + px * c - py * s; ny = cy + px * s + py * c; w += win; }
        t = weich(162, 188, y) * weich(0, 16, Math.abs(x - 120));
        if (t) { if (x < 120) dreh(100, 162, bL * t); else dreh(140, 162, bR * t); }
        g = 1 - weich(166, 182, y);
        t = weich(40, 88, 128 - x) * g; if (t) dreh(82, 134, aL * t);
        t = weich(156, 192, x) * g; if (t) dreh(160, 126, aR * t);
        return [nx, ny, w];
      }
      rumpf.biege(biege); risse.biege(biege);
      var hand = biege(203, 101); stangeC.position.set(hand[0], hand[1]); stangeC.rotation = .21 + hand[2] + f.stange.w;
      var z = klemme(f.zipfel.w, -.75, .75);
      muetze.biege(function (x, y) { var t = weich(2, 56, x); if (!t) return [x, y, 0]; var a = z * t, c = Math.cos(a), s = Math.sin(a), px = x - 8, py = y + 26; return [8 + px * c - py * s, -26 + px * s + py * c, a]; });
    }
    function stelleBoss() {
      var q = klemme(f.quetsch.w, -.5, .45), s = bossSkala;
      boss.position.set(mass.mitte + f.x.w * s, mass.bodenY - bossY * s); boss.scale.set(s * (1 - q * .62), s * (1 + q)); boss.rotation = f.neig.w;
      drehung.rotation = rollen;
      if (kopfFlug) { kopf.position.set(kopfFlug.x, kopfFlug.y); kopf.rotation = kopfFlug.w; }
      else { kopf.position.set(120 - Math.sin(f.neig.w) * 6, 112 + f.kopfY.w); kopf.rotation = f.kopf.w; }
      var offen = mimik === "aua" || mimik === "ko", b = f.lid.w + blinzeln;
      augen.forEach(function (a) { a.netz.visible = !offen; var v = a.e.uniforms; v.uBlick[0] = f.bx.w; v.uBlick[1] = f.by.w; v.uBlick[2] = klemme(b, 0, 1.05); v.uBlick[3] = .36 * (1 - blinzeln); v.uGlut = klemme(f.glut.w, 0, 1.4); v.uPupille = 3.5 - klemme(f.glut.w, 0, 1) * 1.1; a.e.update(); });
      glut.forEach(function (g) { g.visible = !offen; g.alpha = klemme(f.glut.w * .55, 0, .8) * (1 - blinzeln); g.scale.set(.42 + f.glut.w * .22); });
      zu.forEach(function (t) { t.netz.visible = mimik === "aua"; }); kreuz.forEach(function (t) { t.netz.visible = mimik === "ko"; });
      brauen.forEach(function (c, i) { c.visible = !offen; c.position.y = 58.5 - f.braue.w * 7; c.rotation = (i ? -1 : 1) * f.braue.w * -.22; });
      var kf = f.kiefer.w, art = mimik === "ko" ? "schlapp" : mimik === "aua" ? "aua" : kf > .45 ? "bruell" : "grins";
      Object.keys(maul).forEach(function (n) { maul[n].netz.visible = n === art; });
      maulC.scale.set(art === "bruell" ? .86 + kf * .16 : 1, art === "bruell" ? klemme(.42 + kf * .62, .3, 1.35) : art === "grins" ? 1 + kf * .5 : 1 + kf * .3);
      risse.netz.visible = ganz && rissig > 0; kopfriss.netz.visible = rissig > 1;
      var hoch = klemme(bossY / 160, 0, 1);
      bossSchatten.position.set(mass.mitte + (f.x.w) * s, mass.bodenY + 3); bossSchatten.scale.set(s * 1.55 * (1 - hoch * .5), s * .3 * (1 - hoch * .5)); bossSchatten.alpha = (ganz ? 1 : .55) * (1 - hoch * .6);
    }

    // ---------- Partikel ----------
    var partikel = [], still = false, MAX = 280;
    function teilchen(o) {
      if (still || partikel.length >= MAX) return null;
      var s = o.frei || new P.Sprite(o.bild); s.anchor.set(.5); s.tint = o.farbe == null ? 0xffffff : o.farbe; s.blendMode = o.licht ? "add" : "normal"; s.position.set(o.x, o.y); s.rotation = o.w || 0; s.alpha = 0;
      o.s = s; o.alter = -(o.warte || 0); o.vx = o.vx || 0; o.vy = o.vy || 0; o.vw = o.vw || 0; o.g = o.g || 0; o.zug = o.zug || 0; (o.ebene || vorneFx).addChild(s); partikel.push(o); return o;
    }
    function schrittPartikel(dt) {
      for (var i = partikel.length - 1; i >= 0; i--) {
        var o = partikel[i], s = o.s; o.alter += dt; if (o.alter < 0) continue;
        var t = o.alter / o.dauer;
        if (t >= 1) { s.destroy(); partikel.splice(i, 1); continue; }
        o.vy += o.g * dt; var z = Math.exp(-o.zug * dt); o.vx *= z; o.vy *= z; s.x += o.vx * dt; s.y += o.vy * dt; s.rotation += o.vw * dt;
        if (o.boden && s.y > o.boden && o.vy > 0) { s.y = o.boden; o.vy *= -.42; o.vx *= .6; o.vw *= .5; }
        var g = mix(o.von, o.bis == null ? o.von : o.bis, o.kurve ? o.kurve(t) : RAUS(t)); s.scale.set(g * (o.sx || 1), g * (o.sy || 1));
        if (o.lang) s.rotation = Math.atan2(o.vy, o.vx);
        s.alpha = (o.alpha == null ? 1 : o.alpha) * (o.halten ? 1 - weich(o.halten, 1, t) : 1 - t) * Math.min(1, o.alter * 40);
      }
    }
    var krumenBild = ["brocken0", "brocken1", "brocken2"].map(atlasBild), gussBild = atlasBild("zucker"), perleBild = atlasBild("perle");
    function kruemel(x, y, n, kraft, richtung) {
      for (var i = 0; i < n; i++) { var w = (richtung == null ? -Math.PI / 2 : richtung) + zufall(-1.1, 1.1), v = zufall(.35, 1) * kraft, r = Math.random(); teilchen({ bild: r < .78 ? krumenBild[i % 3] : r < .94 ? gussBild : perleBild, x: x + zufall(-8, 8), y: y + zufall(-8, 8), vx: Math.cos(w) * v, vy: Math.sin(w) * v, g: 900, von: zufall(.1, .34) * bossSkala, vw: zufall(-14, 14), dauer: zufall(.8, 1.5), halten: .7, boden: mass.bodenY + zufall(-14, 26), w: zufall(0, TAU) }); }
    }
    function schneestaub(x, y, n, kraft) {
      for (var i = 0; i < n; i++) { var r = i % 2 ? 1 : -1; teilchen({ bild: fx.wolke, x: x + r * zufall(0, 40), y: y + zufall(-4, 6), vx: r * zufall(.3, 1) * kraft, vy: -zufall(.05, .35) * kraft, zug: 3.2, von: .12, bis: zufall(.35, .75), alpha: .8, dauer: zufall(.5, .95), farbe: i % 3 ? 0xf3f0ff : 0xd3d6ff, vw: zufall(-1, 1), ebene: i % 3 ? vorneFx : hintenFx }); }
    }
    function druckwelle(x, y, g, farbe, flach) { teilchen({ bild: fx.ring, x: x, y: y, von: .1, bis: g, sy: flach ? .3 : 1, dauer: flach ? .55 : .34, farbe: farbe, licht: true, alpha: .9, ebene: flach ? hintenFx : vorneFx }); }
    function einschlag(x, y, w) {
      teilchen({ bild: fx.stern, x: x, y: y, von: .16 + .1 * w, bis: .38 + .3 * w, dauer: .2, w: zufall(0, TAU), halten: .55 }); teilchen({ bild: fx.schein, x: x, y: y, von: 1.2 + w, bis: 2 + 2 * w, dauer: .3, farbe: 0xffc868, licht: true });
      druckwelle(x, y, .8 + w * 1.1, 0xffe1a0);
      for (var i = 0; i < 9 + w * 9; i++) { var a = zufall(0, TAU), v = zufall(260, 620) * (.7 + w * .5); teilchen({ bild: fx.strich, x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, zug: 4, g: 260, von: zufall(.16, .34), bis: .04, dauer: zufall(.22, .5), farbe: i % 3 ? 0xffd66b : 0xffffff, licht: true, lang: true }); }
      lichtBlitz(x, y, [1, .72, .35], 1.5 + w * 1.2);
    }
    function text(inhalt, x, y, groesse, farben, dauer, lauf) {
      if (still) return; var t = textBild(P, inhalt, groesse, farben), s = new P.Sprite(t.textur); s.anchor.set(.5); s.position.set(x, y); textEbene.addChild(s); texte.push({ s: s, alter: 0, dauer: dauer, mass: t.mass, x: x, y: y, lauf: lauf == null ? 34 : lauf, neig: zufall(-.1, .04) });
    }
    var texte = [];
    function schrittTexte(dt) {
      for (var i = texte.length - 1; i >= 0; i--) { var o = texte[i], t; o.alter += dt; t = o.alter / o.dauer; if (t >= 1) { o.s.destroy({ texture: true, textureSource: true }); texte.splice(i, 1); continue; } var auf = klemme(o.alter / .16, 0, 1), g = auf < 1 ? mix(2.1, .92, RAUS(auf)) : mix(.92, 1, weich(.16, .3, o.alter)); o.s.scale.set(o.mass * g); o.s.alpha = Math.min(1, auf * 2) * (1 - weich(.72, 1, t)); o.s.position.y = o.y - o.lauf * RAUS(t); o.s.rotation = o.neig; }
    }

    // ---------- Licht, Kette, Schnee, Feuerwerk ----------
    var blitzLicht = { x: 0, y: 0, f: [1, .7, .3], s: 0 }, feuerwerk = false, naechsteRakete = 0, wind = 0;
    function lichtBlitz(x, y, farbe, staerke) { if (still) return; blitzLicht.x = x; blitzLicht.y = y; blitzLicht.f = farbe; blitzLicht.s = Math.max(blitzLicht.s, staerke); }
    var BUNT = [0xff4d4d, 0xffd23f, 0x4dd17a, 0x59b4ff], birnen = [], kabel = [];
    for (var n = 0; n < 11; n++) { var bi = sprite(fx.birne), sc = sprite(fx.schein); sc.blendMode = "add"; bi.tint = sc.tint = BUNT[n % 4]; bi.scale.set(.2); birnen.push({ b: bi, s: sc, n: n }); }
    for (n = 0; n < 40; n++) { var ks = sprite(P.Texture.WHITE); ks.tint = 0x15102e; kabel.push(ks); kette.addChild(ks); }
    birnen.forEach(function (b) { kette.addChild(b.s); kette.addChild(b.b); });
    var flocken = []; for (n = 0; n < 64; n++) { var tief = n % 8 === 0 ? 2 : n % 3 === 0 ? 1 : 0, fs = sprite(tief === 2 ? fx.schein : tief ? fx.flocke : fx.punkt); fs.alpha = [.6, .85, .5][tief]; fs.scale.set([.09, .1, .22][tief] * zufall(.7, 1.3)); schneeEbene.addChild(fs); flocken.push({ s: fs, x: Math.random(), y: Math.random(), v: [26, 44, 78][tief] * zufall(.8, 1.2), p: zufall(0, TAU), t: tief }); }
    function rakete() {
      var x = zufall(.12, .88) * mass.b, y = zufall(.08, .3) * mass.h + 20, farbe = [0xffd23f, 0xff6b6b, 0x7ee0ff, 0x8dff9a, 0xff9df0][Math.random() * 5 | 0], n = 26;
      for (var i = 0; i < n; i++) { var a = i / n * TAU, v = i % 2 ? 150 : 95; teilchen({ bild: fx.strich, x: x, y: y, vx: Math.cos(a) * v * zufall(.9, 1.1), vy: Math.sin(a) * v * zufall(.9, 1.1), zug: 2.1, g: 55, von: .2, bis: .08, dauer: zufall(.9, 1.4), farbe: farbe, licht: true, lang: true, ebene: hintenFx }); }
      teilchen({ bild: fx.schein, x: x, y: y, von: 2.2, bis: 3.4, dauer: .5, farbe: farbe, licht: true, alpha: .6, ebene: hintenFx });
      lichtBlitz(x, y + 80, [(farbe >> 16) / 255, (farbe >> 8 & 255) / 255, (farbe & 255) / 255], 1);
    }

    // ---------- Kämpfer ----------
    var POSEN = { bereit: 0, schlag: 1, jubel: 2, ko: 3 }, figurQuellen = {};
    var muetzenBild = atlasBild("muetze");
    function figurTextur(nr, pose) {
      var a = k.figuren[nr].atlas, q = figurQuellen[a] || (figurQuellen[a] = { q: new P.ImageSource({ resource: medien.figuren[a], autoGenerateMipmaps: true }), t: {} });
      return q.t[pose] || (q.t[pose] = new P.Texture({ source: q.q, frame: new P.Rectangle(POSEN[pose] % 3 * 200, Math.floor(POSEN[pose] / 3) * 300, 200, 300) }));
    }
    function Kaempfer(d, schlaeft) {
      this.d = d; this.c = gruppe(reiheEbene); this.schein = sprite(fx.schein); this.schein.tint = 0xffc83d; this.schein.blendMode = "add"; this.schein.visible = !!d.ich; this.schein.scale.set(.95, .3); this.schatten = sprite(fx.schatten); this.schatten.scale.set(.62, .15);
      this.c.addChild(this.schatten); this.c.addChild(this.schein); this.k = gruppe(this.c);
      this.bild = new P.Sprite(P.Texture.EMPTY); this.k.addChild(this.bild); this.muetze = new P.Sprite(muetzenBild); this.muetze.anchor.set(54 / 130, 56 / 74); this.k.addChild(this.muetze);
      this.hatFigur = d.figur != null && !!k.figuren[d.figur]; this.schlaeft = schlaeft; this.h = 0; this.q = new Feder(0, 260, 13); this.w = 0; this.phase = zufall(0, TAU); this.x = this.y = 0; this.g = 1; this.unterwegs = false; this.froh = false;
      if (!this.hatFigur) { this.bild.texture = this.kreis(); this.bild.anchor.set(.5, 1); this.bild.scale.set(.4); this.muetze.visible = false; }
      this.pose(schlaeft ? "ko" : "bereit");
    }
    Kaempfer.prototype.kreis = function () {
      var c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 220; g.fillStyle = farbe(this.d.name); g.strokeStyle = this.d.ich ? "#ffcc00" : "#fff"; g.lineWidth = 12; g.beginPath(); g.arc(110, 110, 100, 0, TAU); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.font = "800 84px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(initialen(this.d.name), 110, 114); return P.Texture.from(c);
    };
    Kaempfer.prototype.pose = function (p) {
      this.p = p; if (!this.hatFigur) return;
      this.bild.texture = figurTextur(this.d.figur, p); this.bild.anchor.set(.5, 286 / 300); this.bild.scale.set(.5733);
      var m = k.figuren[this.d.figur].muetze[p]; this.muetze.visible = !!m; if (m) { this.muetze.position.set(m[0], m[1] - 152); this.muetze.scale.set(m[2] / 92 / 3); }
    };
    Kaempfer.prototype.schritt = function (dt, zeit) {
      this.q.schritt(dt); var atem = this.unterwegs || this.schlaeft ? 0 : Math.sin(zeit * 2.6 + this.phase) * .018, q = this.q.w + atem, froh = this.froh ? Math.abs(Math.sin(zeit * 6 + this.phase)) * 16 : 0;
      this.c.position.set(this.x, this.y); this.c.scale.set(this.g); this.k.position.y = -this.h / this.g - froh; this.k.scale.set((1 - q * .7) * (this.spiegel ? -1 : 1), 1 + q); this.k.rotation = this.w; var o = klemme((this.h + froh) / 140, 0, .7); this.schatten.alpha = 1 - o; this.schatten.scale.set(.62 * (1 - o * .5), .15 * (1 - o * .5));
      this.schein.alpha = .55 + Math.sin(zeit * 3) * .12;
    };
    Kaempfer.prototype.heim = function () { this.unterwegs = false; this.x = this.hx; this.y = this.hy; this.g = this.hg; this.h = 0; this.w = 0; this.spiegel = false; reiheEbene.addChild(this.c); };
    Kaempfer.prototype.nachbild = function () { if (still) return; var s = new P.Sprite(this.bild.texture); teilchen({ bild: null, frei: s, x: this.x, y: this.y - this.h - 70 * this.g, von: .5733 * this.g, dauer: .22, alpha: .4, farbe: 0xffc27a, licht: true, w: this.w, ebene: hintenFx }); };
    var team = daten.kaempfer.map(function (d) { return new Kaempfer(d, false); }), schlaefer = (daten.pennen || []).map(function (d) { return new Kaempfer(d, true); }).filter(function (s) { return s.hatFigur || (s.c.destroy({ children: true }), false); });

    // ---------- Bruchstücke und Milchglas beim K.O. ----------
    var stuecke = [], glasC = gruppe(truemmer), beinTeil = new Teil("bein"), beinC = gruppe(glasC), glas = new Teil("glas", 1, 1, glasShader), glasZustand = null, hutFlug = null, kopfRuhe = false; beinC.addChild(beinTeil.netz); glasC.addChild(glas.netz); glasC.visible = false;
    function raeumeTruemmer() { stuecke.forEach(function (s) { s.c.destroy({ children: true }); }); stuecke = []; glasC.visible = false; glasZustand = null; }
    function zerbrich() {
      raeumeTruemmer(); var t = atlas.teile[rumpf.name];
      SCHERBEN.forEach(function (s, i) {
        if (s[2] && stufe >= s[2]) return; var pol = scherbe(i); if (pol.length < 3) return;
        var pos = [], uv = [], idx = []; pol.forEach(function (p, j) { pos.push(p[0] - s[0], p[1] - s[1]); uv.push((t[0] + (p[0] - t[4]) * 3) / atlas.breite, (t[1] + (p[1] - t[5]) * 3) / atlas.hoehe); if (j > 1) idx.push(0, j - 1, j); });
        var c = gruppe(truemmer); [1, 0].forEach(function (dunkel) { var g = new P.MeshGeometry({ positions: new Float32Array(pos), uvs: new Float32Array(uv), indices: new Uint32Array(idx) }); g.addAttribute("aWinkel", { buffer: new Float32Array(pos.length / 2), format: "float32", stride: 4, offset: 0 }); var m = new P.Mesh({ geometry: g, shader: dunkel ? kantenShader : teigShader }); if (dunkel) m.position.set(1.4, 3.6); c.addChild(m); });
        var dx = s[0] - 120, dy = s[1] - 140, oben = zufall(240, 520);
        stuecke.push({ c: c, x: mass.mitte + (f.x.w + dx) * bossSkala, y: mass.bodenY + (s[1] - 216) * bossSkala, vx: dx * zufall(2.2, 4) + zufall(-30, 30), vy: -oben + dy * 1.2, w: 0, vw: zufall(-9, 9), boden: mass.bodenY - 14 + (i * 7 % 5) * 8, ruhe: false });
      });
      truemmer.addChild(glasC);
    }
    var kantenLicht = new P.UniformGroup({ uOrt: { value: licht.uniforms.uOrt, type: "vec4<f32>", size: 3 }, uFarbe: { value: licht.uniforms.uFarbe, type: "vec4<f32>", size: 3 }, uBlitz: { value: new Float32Array([.3, .14, .08, .82]), type: "vec4<f32>" }, uDeckung: { value: 1, type: "f32" }, uMass: { value: 1, type: "f32" } }), kantenShader = shader(kantenLicht);
    function schrittTruemmer(dt) {
      var s = bossSkala;
      stuecke.forEach(function (o) {
        if (!o.ruhe) { o.vy += 1150 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.w += o.vw * dt; if (o.x < 14 || o.x > mass.b - 14) { o.x = klemme(o.x, 14, mass.b - 14); o.vx *= -.5; }
          if (o.y > o.boden && o.vy > 0) { o.y = o.boden; if (o.vy < 70) o.ruhe = true; else if (!still) teilchen({ bild: fx.wolke, x: o.x, y: o.y, von: .05, bis: .25, dauer: .35, alpha: .6 }); o.vy *= -.34; o.vx *= .55; o.vw *= .4; } }
        o.c.position.set(o.x, o.y); o.c.rotation = o.w; o.c.scale.set(s, s * .92);
      });
      if (kopfFlug && !kopfRuhe) {
        var h = kopfFlug; h.vy += 1150 / s * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.w += h.vw * dt;
        if (h.y > h.boden && h.vy > 0) { h.y = h.boden; if (!still) { schneestaub(mass.mitte + (h.x - 120) * s, mass.bodenY + 4, 6, 130); kamera.ruck = Math.max(kamera.ruck, 4); } if (h.vy < 90) { kopfRuhe = true; h.vw = 0; } else { h.vy *= -.36; h.vx *= .5; h.vw = (-.22 - h.w) * 3; } }
      }
      if (kopfRuhe) kopfFlug.w += (-.22 - kopfFlug.w) * Math.min(1, dt * 6);
      if (hutFlug) {
// Schwebt frei über der Bühne und folgt dabei dem Kopf, auf dem sie am Ende landet
        var u = hutFlug; u.t += dt; var r = klemme(u.t / 1.7, 0, 1), e = BEIDE(r), kw = kopfFlug.w, dx = -8, dy = -68, zx = kopfFlug.x + dx * Math.cos(kw) - dy * Math.sin(kw), zy = kopfFlug.y + dx * Math.sin(kw) + dy * Math.cos(kw);
        if (muetzeC.parent !== drehung) drehung.addChild(muetzeC);
        muetzeC.position.set(mix(118, zx, e) + Math.sin(u.t * 5) * 34 * (1 - r), mix(44, zy, REIN(r)) - Math.sin(r * Math.PI) * 38); muetzeC.rotation = mix(-.09, kw - .37, e) + Math.sin(u.t * 5 + 1) * .5 * (1 - r);
        if (r >= 1) { kopf.addChild(muetzeC); muetzeC.position.set(112, 44); muetzeC.rotation = -.37; hutFlug = null; }
      }
      if (glasZustand) {
        var g = glasZustand; g.t += dt; var gx = Math.min(mass.b - 42 * s, mass.mitte + 104 * s), an = klemme(g.t / .42, 0, 1); glasC.visible = true; glasC.position.set(gx, mass.bodenY + 16 - 70 * s - (1 - REIN(an)) * 260); glasC.scale.set(s);
        if (an === 1 && !g.da) { g.da = true; schneestaub(gx, mass.bodenY + 14, 8, 120); kamera.ruck = 3; }
        var fl = klemme((g.t - .5) / .75, 0, 1); beinC.visible = fl > 0; beinC.position.set(mix(-110, 5, fl), mix(20, 20, fl) - Math.sin(fl * Math.PI) * 120 * (1 - fl * .3) - (1 - fl) * 10); beinC.rotation = mix(-9, .22, RAUS(fl));
        if (fl === 1 && !g.platsch) { g.platsch = true; for (var i = 0; i < 26; i++) teilchen({ bild: fx.tropfen, x: gx + zufall(-14, 14) * s, y: mass.bodenY - 62 * s, vx: zufall(-150, 150), vy: -zufall(160, 420), g: 1000, von: zufall(.08, .26), bis: .06, dauer: zufall(.5, .95), halten: .8, lang: false, boden: mass.bodenY + zufall(8, 30) }); lichtBlitz(gx, mass.bodenY - 90, [.8, .9, 1], .8); }
      }
    }

    // ---------- Kamera, Zeit und Ablauf ----------
    var kamera = { x: 0, y: 0, z: new Feder(1, 90, 16), fx: 0, fy: 0, px: new Feder(0, 90, 16), py: new Feder(0, 90, 16), ruck: 0 }, zeit = 0, tempo = 1, zeitlupe = 0, zeitlupeTempo = 1, laeufe = [], weg = false, ruhig = true;
    function fahre(dauer, fn, kurve) { return new Promise(function (ok) { laeufe.push({ t: 0, d: dauer, fn: fn, k: kurve || BEIDE, ok: ok }); }); }
    function pause(d) { return fahre(d, null); }
    function abbruch() { var l = laeufe; laeufe = []; l.forEach(function (x) { x.ok(false); }); }
    function halt(sek, t) { zeitlupe = sek; zeitlupeTempo = t == null ? .02 : t; }
    function blick(z, x, y) { kamera.z.z = z; kamera.px.z = (x || 0) * (1 - 1 / z); kamera.py.z = (y || 0) * (1 - 1 / z); }

    function schritt(echt) {
      echt = Math.min(echt, .05); var dt = echt * tempo;
      if (zeitlupe > 0) { zeitlupe -= echt; dt *= zeitlupeTempo; }
      zeit += dt;
      for (var i = 0, l = laeufe.slice(); i < l.length; i++) { var a = l[i]; a.t += dt; var t = klemme(a.t / a.d, 0, 1); if (a.fn) a.fn(a.k(t), t); if (t >= 1) { laeufe.splice(laeufe.indexOf(a), 1); a.ok(true); } }
      // Atmen, Blinzeln, Nachschwingen
      if (ganz) {
        var at = Math.sin(zeit * 2.5) * atmen; f.kopfY.z = at * 1.6; f.armL.z = armZiel[0] + at * .07; f.armR.z = armZiel[1] - at * .06; f.kopf.z = kopfZiel + Math.sin(zeit * 1.25) * .035 * atmen; f.stange.z = stangeZiel + Math.sin(zeit * 1.8) * .05; f.zipfel.z = Math.sin(zeit * 1.7) * .08 - f.x.v * .0012 - f.neig.v * .1 - f.quetsch.v * .1 + zipfelZug;
        naechstesBlinzeln -= dt; if (naechstesBlinzeln < 0) { naechstesBlinzeln = zufall(1.6, 4.4); fahre(.17, function (e, t) { blinzeln = Math.sin(t * Math.PI) * .9; }); }
      }
      // Einzelne Federn mit festen Teilschritten, damit sie auch bei 20 Bildern pro Sekunde stabil bleiben
      for (var n = Math.max(1, Math.ceil(dt / .012)), u = 0; u < n; u++) Object.keys(f).forEach(function (s) { f[s].schritt(dt / n); });
      if (ganz) { boss._basis = Math.sin(zeit * 2.5) * .012 * atmen; f.quetsch.z = boss._basis; }
      blitz = Math.max(0, blitz - echt * 7); licht.uniforms.uBlitz[0] = blitzFarbe[0]; licht.uniforms.uBlitz[1] = blitzFarbe[1]; licht.uniforms.uBlitz[2] = blitzFarbe[2]; licht.uniforms.uBlitz[3] = blitz * .85;
      verforme(); stelleBoss(); schrittTruemmer(dt);
      team.concat(schlaefer).forEach(function (s) { s.schritt(dt, zeit); });
      schrittPartikel(dt); schrittTexte(echt);
      if (feuerwerk && !still) { naechsteRakete -= dt; if (naechsteRakete < 0) { naechsteRakete = zufall(.45, 1.1); rakete(); } }
      // Lichter
      var o = licht.uniforms.uOrt, c = licht.uniforms.uFarbe, wackel = .85 + Math.sin(zeit * 7) * .06 + Math.sin(zeit * 11.3) * .05, d = kamera.z.w;
      blitzLicht.s *= Math.exp(-dt * 7);
      setze(o, 0, mass.mitte - 150, mass.bodenY - 60, 90, 190); setze(c, 0, 1, .55, .25, .62 * wackel);
      setze(o, 1, blitzLicht.x, blitzLicht.y, 60, 170); setze(c, 1, blitzLicht.f[0], blitzLicht.f[1], blitzLicht.f[2], blitzLicht.s);
      var farb = BUNT[Math.floor(zeit * .8) % 4]; setze(o, 2, mass.mitte + 90, 30, 80, 200); for (i = 0; i < 3; i++) c[8 + i] += (((farb >> 16 - i * 8 & 255) / 255) - c[8 + i]) * Math.min(1, dt * 3); c[11] = .5;
      licht.uniforms.uMass = glasLicht.uniforms.uMass = kantenLicht.uniforms.uMass = d; [licht, glasLicht, kantenLicht].forEach(function (g) { g.update(); });
      bodenLicht.position.set(mass.mitte, mass.bodenY); bodenLicht.scale.set(3.4, .9); bodenLicht.alpha = .2 + Math.min(.6, blitzLicht.s * .3);
      fensterLicht.forEach(function (s, i) { s.alpha = .55 + Math.sin(zeit * (3 + i % 3) + i * 2) * .1; s.scale.set(s._g * (1 + Math.sin(zeit * 5 + i) * .04)); });
      birnen.forEach(function (b, i) { var an = .35 + .65 * weich(-.2, .5, Math.sin(zeit * 2.8 - i * 1.57)); b.s.alpha = an * .85; b.b.alpha = .55 + an * .45; var x = b.x + Math.sin(zeit * 1.1 + i) * 1.2; b.b.position.set(x, b.y); b.s.position.set(x, b.y + 2); b.b.rotation = Math.sin(zeit * 1.4 + i * .8) * .16; });
      wind *= Math.exp(-dt * 1.6);
      flocken.forEach(function (s) { s.y += (s.v - Math.abs(wind) * .3) * dt / mass.h; s.x += (Math.sin(zeit * .8 + s.p) * 9 + wind * (1 + s.t * .5)) * dt / mass.b; if (s.y > 1.03) { s.y = -.03; s.x = Math.random(); } if (s.y < -.05) s.y = 1.02; if (s.x > 1.05) s.x -= 1.1; if (s.x < -.05) s.x += 1.1; s.s.position.set(s.x * mass.b, s.y * mass.h); s.s.rotation += dt * .5; });
      // Kamera
      kamera.z.schritt(dt + (echt - dt) * .5); kamera.px.schritt(dt); kamera.py.schritt(dt); kamera.ruck *= Math.exp(-echt * 7.5);
      var rx = Math.sin(zeit * 61) * kamera.ruck + Math.sin(zeit * 1.1) * .8, ry = Math.sin(zeit * 73 + 1) * kamera.ruck * .7 + Math.cos(zeit * .9) * .5, z = kamera.z.w, zx = mass.mitte, zy = mass.bodenY - 90;
      welt.pivot.set(zx + kamera.px.w, zy + kamera.py.w); welt.position.set(zx + rx, zy + ry); welt.scale.set(z); welt.rotation = Math.sin(zeit * 47) * kamera.ruck * .0012;
      himmel.position.set(-kamera.px.w * .3 + rx * .2, -kamera.py.w * .3 + ry * .2); dorf.position.x = dorf._x + kamera.px.w * .35;
      blende.alpha = Math.max(0, blende.alpha - echt * 5);
    }
    function setze(a, i, x, y, z, w) { a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = w; }

    function passe() {
      mass = orte(); renderer.resize(mass.b, mass.h, dichte); mass.mitte = mass.b / 2; bossSkala = klemme(Math.min(mass.b / 330, (mass.bodenY - 58) / 226), .6, 1.1);
      var s = mass.b / 372; boden.scale.set(s); boden.position.set(mass.mitte - 280 * s, mass.bodenY - 82 * s); // unter dem Schneeboden geht es bei hohen Arenen mit der Hintergrundfarbe weiter
      var ds = mass.b / 420; dorf.scale.set(ds); dorf._x = mass.mitte - 280 * ds; dorf.position.set(dorf._x, boden.position.y - 204 * ds + 8); var hs = Math.max((mass.b + 60) / 500, (boden.position.y + 60) / 420); sHimmel.scale.set(hs / 2); sHimmel.position.set(mass.b + 30 - 500 * hs, -20);
      kabel.forEach(function (b, i) { var x = i / kabel.length, y = function (v) { return 5 + Math.sin(v * Math.PI * 3 % Math.PI) * 9; }; b.width = mass.b / kabel.length + 2; b.height = 1.6; b.position.set((x + .5 / kabel.length) * mass.b, y(x + .5 / kabel.length)); b.rotation = Math.atan2(y(x + .02) - y(x), .02 * mass.b); if (Math.abs(b.rotation) > .6) b.rotation = 0; });
      birnen.forEach(function (b, i) { var v = (i + .5) / birnen.length; b.x = v * mass.b; b.y = 5 + Math.sin(v * Math.PI * 3 % Math.PI) * 9 + 6; b.s.scale.set(.46); });
      blende.width = mass.b; blende.height = mass.h;
      [[team, mass.team], [schlaefer, mass.schlaefer]].forEach(function (e) { e[0].forEach(function (s, i) { var p = e[1][i]; if (!p) return; s.hx = p.x; s.hy = p.y; s.hg = .4655; if (!s.unterwegs) s.heim(); }); });
    }
    var armZiel = [0, 0], kopfZiel = 0, stangeZiel = 0, zipfelZug = 0;
    function haltung(arm1, arm2, kopfW, stangeW) { armZiel[0] = arm1 || 0; armZiel[1] = arm2 || 0; kopfZiel = kopfW || 0; stangeZiel = stangeW || 0; }
    function grundstellung() {
      abbruch(); zeitlupe = 0; tempo = 1; kopfFlug = null; kopfRuhe = false; hutFlug = null; ganz = true; bossY = 0; rollen = 0; blitz = 0; blinzeln = 0; atmen = 1; rissig = 0; zipfelZug = 0; raeumeTruemmer(); haltung(); mimik = "grins"; feuerwerk = false; stangeC.visible = rumpf.netz.visible = true; boss.visible = true; boss.alpha = 1; kopf.addChild(muetzeC); muetzeC.position.set(118, 44); muetzeC.rotation = -.09;
      partikel.forEach(function (o) { o.s.destroy(); }); partikel = []; texte.forEach(function (o) { o.s.destroy({ texture: true, textureSource: true }); }); texte = [];
      Object.keys(f).forEach(function (s) { f[s].v = 0; f[s].w = f[s].z = 0; }); f.by.w = f.by.z = .12; f.lid.w = f.lid.z = .28; f.glut.w = f.glut.z = .25; blick(1); [kamera.z, kamera.px, kamera.py].forEach(function (e) { e.w = e.z; e.v = 0; }); kamera.ruck = 0;
      team.forEach(function (s) { s.froh = false; s.pose("bereit"); s.heim(); });
    }
    function setzeStufe(schaden) {
      var a = klemme(schaden / Math.max(1, daten.lebenspunkte), 0, 1); stufe = bossKnabberStufe(schaden, daten.lebenspunkte); rumpf.zeige(stufe >= 3 ? "koerper3" : stufe >= 2 ? "koerper2" : "koerper0"); schaedel.zeige(stufe ? "kopf1" : "kopf0"); rissig = a >= .6 ? 2 : a >= .35 ? 1 : 0;
      f.glut.z = .25 + a * .55; f.lid.z = stufe >= 3 ? .12 : .28;
    }
    function zerstoere() {
      ganz = false; zerbrich(); stangeC.visible = rumpf.netz.visible = false; mimik = "ko"; f.neig.z = f.neig.w = f.x.v = 0; f.quetsch.w = f.quetsch.z = f.quetsch.v = 0; bossY = 0; rollen = 0;
      kopfFlug = { x: 120, y: 112, vx: -26, vy: -470, w: 0, vw: -5.2, boden: 196 }; hutFlug = { t: 0 };
    }

    /** Gelegentliche Einlagen, während niemand angreift. */
    async function ruhe() {
      var nr = 0;
      while (ruhig && !weg && ganz) {
        if (!await pause(stufe >= 3 ? 1.6 : zufall(2.2, 3.4))) return;
        var was = nr++ % 4;
        if (stufe >= 3 && was % 2 === 0) { for (var i = 0; i < 2; i++) { f.quetsch.v = -1.6; if (!await pause(.12)) return; await fahre(.34, function (e, t) { bossY = Math.sin(t * Math.PI) * 16; }); bossY = 0; f.quetsch.v = -2; f.neig.v = zufall(-.8, .8); schneestaub(mass.mitte, mass.bodenY, 3, 60); } }
        else if (was === 0 && team.length) { var z = team[Math.random() * team.length | 0]; f.bx.z = klemme((z.x - mass.mitte) / 130, -.9, .9); f.by.z = .8; kopfZiel = f.bx.z * .12; f.braue.z = .5; if (!await pause(1.3)) return; f.bx.z = 0; f.by.z = .12; kopfZiel = 0; f.braue.z = 0; }
        else if (was === 1) { stangeZiel = -.5; armZiel[1] = -.35; if (!await pause(.28)) return; stangeZiel = 0; armZiel[1] = .18; if (!await pause(.12)) return; armZiel[1] = 0; f.kiefer.z = .3; if (!await pause(.4)) return; f.kiefer.z = 0; }
        else if (was === 2) { armZiel[0] = .75; f.kiefer.z = .35; for (var j = 0; j < 3; j++) { f.kiefer.v = 5; f.kopfY.v = 40; if (!await pause(.2)) return; } f.kiefer.z = 0; armZiel[0] = 0; }
        else { f.kiefer.z = .9; armZiel[0] = .35; armZiel[1] = -.3; f.glut.v = 6; kopfZiel = -.1; if (!await pause(.7)) return; f.kiefer.z = 0; haltung(); }
      }
    }

    var api = {
      /** Fester Stand ohne Kampfablauf; `beleben` startet die Ruhebewegungen. */
      zeige: function (schaden, besiegt, fest) {
        grundstellung(); setzeStufe(schaden); f.glut.w = f.glut.z;
        if (besiegt) { still = true; zerstoere(); glasZustand = { t: 0 }; for (var i = 0; i < 260; i++) schritt(1 / 60); still = false; team.forEach(function (s) { s.pose("jubel"); }); }
        feuerwerk = !!fest; ruhig = true; ruhe();
      },
      /** Nach einem fertigen Kampf: Stand stehen lassen und mit den Ruhebewegungen weitermachen. */
      beruhige: function (fest) { feuerwerk = !!fest; tempo = 1; ruhig = true; team.forEach(function (s) { s.froh = false; }); ruhe(); },
      beginne: function () { grundstellung(); ruhig = false; setzeStufe(0); tempo = team.length > 6 ? 1.35 : 1; },
      auftritt: async function () {
        var weite = mass.b / 2 / bossSkala + 130; blick(1.12, 0, 0); f.lid.w = f.lid.z = 1; f.glut.w = f.glut.z = 0; atmen = 0; f.armL.w = armZiel[0] = .5; f.armR.w = armZiel[1] = .9; f.stange.w = stangeZiel = -.6;
        f.x.w = f.x.z = -weite; var alt = 0;
        // Rollt wie ein Rad herein und hinterlässt Krümel
        if (!await fahre(.95, function (e, t) { f.x.w = f.x.z = mix(-weite, 0, e); f.x.v = 0; rollen = mix(-TAU * 2, 0, e); bossY = Math.abs(Math.sin(t * Math.PI * 3)) * 26 * (1 - t) + 4; if (zeit - alt > .05) { alt = zeit; var x = mass.mitte + f.x.w * bossSkala; kruemel(x, mass.bodenY - 20, 1, 160); schneestaub(x, mass.bodenY, 1, 60); } }, function (t) { return 1 - Math.pow(1 - t, 1.7); })) return false;
        rollen = 0; f.quetsch.v = -3; if (!await pause(.09)) return false;
        haltung(.9, -.9, 0, -.4); f.quetsch.v = 3.4;
        if (!await fahre(.46, function (e, t) { bossY = Math.sin(t * Math.PI) * 84; }, function (t) { return t; })) return false;
        bossY = 0; f.quetsch.v = -6.2; f.kopfY.v = 120; f.armL.v = -9; f.armR.v = 9; kamera.ruck = 9; wind = 260; druckwelle(mass.mitte, mass.bodenY, 3, 0xffe6c0, true); schneestaub(mass.mitte, mass.bodenY, 18, 330); kruemel(mass.mitte, mass.bodenY - 10, 10, 330); lichtBlitz(mass.mitte, mass.bodenY - 20, [1, .7, .4], 1.8); haltung();
        if (!await pause(.32)) return false;
        f.lid.z = .28; f.glut.z = 1.1; f.glut.v = 8; atmen = 1; blick(1.3, 0, -60); if (!await pause(.42)) return false;
        // Brüllt die Kamera an
        haltung(.55, -.45, -.12, -.3); f.kiefer.z = 1.05; f.kiefer.v = 9; f.braue.v = 6; f.quetsch.v = 1.4; var letzte = 0;
        if (!await fahre(.8, function () { kamera.ruck = Math.max(kamera.ruck, 3.4); f.kiefer.v += Math.sin(zeit * 50) * 1.4; f.zipfel.v -= 1.1; wind = 170; if (zeit - letzte > .05) { letzte = zeit; var y = mass.bodenY - 116 * bossSkala; teilchen({ bild: krumenBild[0], x: mass.mitte, y: y, vx: zufall(-260, 260), vy: zufall(-120, 200), g: 500, von: .08, bis: .3, dauer: .7, halten: .6, vw: 9 }); teilchen({ bild: fx.ring, x: mass.mitte, y: y, von: .2, bis: 2.1, dauer: .4, alpha: .3, licht: true, farbe: 0xffd9c0 }); } })) return false;
        f.kiefer.z = 0; f.glut.z = .25; haltung(); blick(1); return pause(.35);
      },
      /** Ein Kämpfer greift an. `melde` läuft genau im Moment des Treffers. */
      angriff: async function (i, o, melde) {
        var s = team[i], art = i % 3, w = klemme((o.wucht - 4) / 15, 0, 1), S = bossSkala; if (!s) { melde(); return true; }
        s.unterwegs = true; kaempferEbene.addChild(s.c); s.pose("bereit"); f.bx.z = klemme((s.x - mass.mitte) / 130, -.9, .9); f.by.z = .7; kopfZiel = f.bx.z * .1; f.braue.z = .6;
        var gross = .84 * S, links = art !== 1, zx = mass.mitte + (links ? -84 : 0) * S, zy = mass.bodenY + 20, x0 = s.hx, y0 = s.hy, spur = 0;
        s.spiegel = false; s.q.v = -3;
        // Anlauf im Bogen von der Reihe auf das Podest
        if (!await fahre(.36, function (e, t) { s.x = mix(x0, art === 1 ? mass.mitte - 100 * S : zx - 12, e); s.y = mix(y0, zy, e); s.g = mix(s.hg, gross, e); s.h = Math.sin(t * Math.PI) * 46; s.w = (1 - t) * .16; }, BEIDE)) return false;
        s.h = 0; s.q.v = -3.4; schneestaub(s.x, s.y, 4, 90); blick(1.1, -20, -10); f.bx.z = -.8; f.by.z = .3;
        if (!await fahre(.17 + w * .08, function (e) { s.w = -.2 * e; s.x -= .25; })) return false;
        s.q.z = 0; s.q.v = 4;
        if (art === 1) { // Sprung von oben
          f.by.z = -.9; if (!await fahre(.3, function (e, t) { s.x = mix(mass.mitte - 100 * S, mass.mitte - 14, e); s.h = RAUS(t) * 292 * S; s.w = mix(-.2, .1, t); if (zeit - spur > .03) { spur = zeit; s.nachbild(); } }, function (t) { return t; })) return false;
          s.pose("schlag"); if (!await fahre(.11, function (e) { s.h = mix(292, 172, e) * S; s.w = .25; if (zeit - spur > .02) { spur = zeit; s.nachbild(); } }, REIN)) return false;
        } else if (art === 2) { // Sturmangriff
          var xs = s.x; s.pose("schlag"); if (!await fahre(.12, function (e) { s.x = mix(xs - 14, zx + 26 * S, e); s.h = 26 * S * e; s.w = .16; if (zeit - spur > .016) { spur = zeit; s.nachbild(); } }, REIN)) return false;
        } else { // Aufwärtshaken
          var xh = s.x; s.pose("schlag"); if (!await fahre(.12, function (e) { s.x = mix(xh, zx + 20 * S, e); s.h = 52 * S * e; s.w = mix(-.2, .12, e); if (zeit - spur > .02) { spur = zeit; s.nachbild(); } }, REIN)) return false;
        }
        var tx = mass.mitte + (art === 1 ? -4 : -34) * S, ty = mass.bodenY - (art === 1 ? 196 : art === 2 ? 74 : 104) * S, vorher = stufe;
        melde(); setzeStufe(o.summe); if (o.letzter) setzeStufe(Math.min(o.summe, daten.lebenspunkte));
        // Kontakt: kurz einfrieren, dann alles auf einmal
        mimik = "aua"; blitz = 1; blitzFarbe = [1, .96, .85]; einschlag(tx, ty, w); kruemel(tx, ty, 6 + Math.round(w * 12), 260 + w * 260, art === 1 ? -Math.PI / 2 : -.7); kamera.ruck = 4 + w * 8; blick(1.16 + w * .1, -10, -40); wind = 60 + w * 160;
        text("−" + zahl(o.schaden, 0), mass.mitte + 58 * S, mass.bodenY - 176 * S, 27 + w * 15, ["#fff6b8", "#ffc21f", "#ff7a1c"], 1.15);
        if (stufe > vorher) { var bx = [0, 168, 40, 164][stufe] - 120, by = [0, 90, 146, 196][stufe] - 216; kruemel(mass.mitte + bx * S, mass.bodenY + by * S, 22, 420, -Math.PI / 2 + bx * .006); teilchen({ bild: fx.wolke, x: mass.mitte + bx * S, y: mass.bodenY + by * S, von: .2, bis: .8, dauer: .4, farbe: 0xe6ac66 }); text(["", "KNACK!", "KRACK!", "KNUSPER!"][stufe], klemme(mass.mitte + bx * 1.35 * S, 62, mass.b - 62), mass.bodenY + (by + 4) * S, 22, ["#ffffff", "#ffe0b8"], .95, 14); }
        halt(.07 + w * .07 + (o.letzter ? .12 : 0));
        if (art === 1) { f.quetsch.v = -(5 + w * 3.4); f.kopfY.v = 150 + w * 120; f.armL.v = -8; f.armR.v = 8; f.beinL.v = 3; f.beinR.v = -3; druckwelle(mass.mitte, mass.bodenY, 1.6 + w * 1.5, 0xffe6c0, true); schneestaub(mass.mitte, mass.bodenY, 8 + w * 8, 220); }
        else if (art === 2) { f.x.v = 260 + w * 330; f.neig.v = 2.4 + w * 3; f.kopf.v = -(5 + w * 6); f.armL.v = 9; f.armR.v = -5; f.quetsch.v = 1.5; }
        else { f.x.v = 110 + w * 170; f.neig.v = 1.6 + w * 2.6; f.kopf.v = 6 + w * 8; f.kopfY.v = -(110 + w * 120); f.quetsch.v = 2.4 + w * 2; f.armL.v = 7; f.armR.v = -9; }
        f.stange.v = 9; f.zipfel.v = 11; f.beinL.v += 2;
        if (o.letzter) return true;
        // Abprallen und zurück in die Reihe
        var ax = s.x, ah = s.h; f.braue.z = 0;
        if (!await fahre(.3, function (e, t) { s.x = mix(ax, mass.mitte - 118 * S, e); s.h = mix(ah, 0, REIN(t)) + Math.sin(t * Math.PI) * 26; s.w = mix(.12, -.05, e); })) return false;
        s.pose("bereit"); s.h = 0; s.q.v = -3; mimik = "grins"; f.lid.v = -8; blick(1); kopfZiel = 0; f.kiefer.v = 7; f.braue.v = 5; f.bx.z = -.7; f.by.z = .2;
        ax = s.x; if (!await fahre(.34, function (e, t) { s.x = mix(ax, s.hx, e); s.y = mix(zy, s.hy, e); s.g = mix(gross, s.hg, e); s.h = Math.sin(t * Math.PI) * 34; s.w = 0; })) return false;
        s.heim(); s.q.v = -2.4; f.bx.z = 0; f.by.z = .12;
        if (i % 2 === 0 && !o.letzter) { f.kiefer.z = .7; f.kiefer.v = 6; stangeZiel = -.7; armZiel[1] = -.4; f.glut.v = 5; if (!await pause(.2)) return false; f.kiefer.z = 0; haltung(); f.armR.v = 6; }
        return pause(.1);
      },
      ko: async function (i) {
        var s = team[i]; mimik = "aua"; blick(1.34, 0, -40); halt(.5, .3); f.glut.z = 1.4; rissig = 2;
        // Zittern, Risse glühen, dann platzt er
        if (!await fahre(.55, function (e, t) { f.x.w = f.x.z = Math.sin(zeit * 90) * 4 * t; f.quetsch.w = .03 * t; kamera.ruck = 1 + t * 3; blitz = t * .35; blitzFarbe = [1, .62, .2]; lichtBlitz(mass.mitte, mass.bodenY - 90, [1, .6, .2], t * 1.6); if (s) { s.x -= .7; s.h *= .9; } if (Math.random() < .5) kruemel(mass.mitte + zufall(-40, 40), mass.bodenY - zufall(30, 120), 1, 200); })) return false;
        var y = mass.bodenY - 92 * bossSkala; blende.alpha = .75; zerstoere(); halt(.55, .22); kamera.ruck = 15; wind = 420; einschlag(mass.mitte, y, 1.6); druckwelle(mass.mitte, y, 4.5, 0xffd98a); druckwelle(mass.mitte, mass.bodenY, 3.6, 0xffffff, true); kruemel(mass.mitte, y, 46, 620); schneestaub(mass.mitte, mass.bodenY, 22, 380); lichtBlitz(mass.mitte, y, [1, .75, .4], 3.4);
        text("K.O.!", mass.mitte, mass.bodenY - 178 * bossSkala, 66, ["#fffbd0", "#ffd02e", "#ff6a1a"], 2.1, 6); blick(1);
        if (s) { s.pose("bereit"); fahre(.4, function (e) { s.x = mix(s.x, mass.mitte - 120 * bossSkala, e * .3); s.h *= .85; s.w *= .9; }); }
        feuerwerk = true; if (!await pause(1.05)) return false;
        glasZustand = { t: 0 }; if (!await pause(1.35)) return false;
        if (s) { s.h = 0; var ax = s.x, ay = s.y, ag = s.g; if (!await fahre(.42, function (e, t) { s.x = mix(ax, s.hx, e); s.y = mix(ay, s.hy, e); s.g = mix(ag, s.hg, e); s.h = Math.sin(t * Math.PI) * 44; })) return false; s.heim(); }
        team.forEach(function (t, n) { fahre(.05 + n * .06, null).then(function (ok) { if (ok) { t.pose("jubel"); t.froh = true; } }); });
        return pause(1.6);
      },
      halte: function () { abbruch(); ruhig = false; },
      starte: function () { if (!weg && !bildId) { letzte = 0; bildId = requestAnimationFrame(bildlauf); } },
      stoppe: function () { cancelAnimationFrame(bildId); bildId = 0; },
      passe: passe,
      zerstoere: function () { if (weg) return; weg = true; abbruch(); api.stoppe(); if (waechter) waechter.disconnect(); if (sicht) sicht.disconnect(); leinwand.remove(); arena.classList.remove("keks"); renderer.destroy(); },
      _nur: schritt, _schritt: function (dt) { schritt(dt); renderer.render(szene); }, _leinwand: leinwand, _messung: function () { return messung; }
    };
    // ---------- Bildlauf: im Kampf volle Bildrate, in Ruhe die halbe; außerhalb des Bildschirms gar nicht ----------
    var bildId = 0, letzte = 0, sichtbar = true, messung = { bilder: 0, zeit: 0, langsam: 0 };
    function bildlauf(jetzt) {
      bildId = requestAnimationFrame(bildlauf); if (!sichtbar || document.hidden) { letzte = jetzt; return; }
      var dt = letzte ? (jetzt - letzte) / 1000 : 1 / 60; if (ruhig && !feuerwerk && dt < .028) return; letzte = jetzt;
      schritt(dt); renderer.render(szene);
      if (!ruhig && dt < .25) { messung.bilder++; messung.zeit += dt; if (dt > .03) messung.langsam++; if (messung.bilder === 45) { if (messung.zeit / 45 > .026 && dichte > 1) { dichte = Math.max(1, dichte * .7); MAX = 140; passe(); } messung.bilder = messung.zeit = messung.langsam = 0; } }
    }
    var waechter = window.ResizeObserver && new ResizeObserver(function () { var o = orte(); if (Math.abs(o.b - mass.b) > 1 || Math.abs(o.h - mass.h) > 1) { passe(); schritt(0); renderer.render(szene); } }), sicht = window.IntersectionObserver && new IntersectionObserver(function (e) { sichtbar = e[e.length - 1].isIntersecting; });
    if (waechter) waechter.observe(arena); if (sicht) sicht.observe(arena);
    leinwand.addEventListener("webglcontextlost", function () { if (!weg && daten.beiVerlust) daten.beiVerlust(); });
    arena.classList.add("keks"); passe();
    return api;
  }
  function moeglich() { try { return !!document.createElement("canvas").getContext("webgl2"); } catch (_) { return false; } }
  return { baue: baue, moeglich: moeglich, effektBilder: effektBilder, Feder: Feder, scherbe: scherbe, anzahlScherben: SCHERBEN.length };
})();
