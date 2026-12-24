/** Weihnachtsnacht im Lebkuchendorf: Himmel, Dorf und Platz als getrennte Ebenen für den Parallax-Effekt. */
interface Ebene { name: string; w: number; h: number; svg: string; extra?: unknown }

const TINTE = "#1a1030";
/** Kleiner fester Zufall, damit das Bild bei jedem Backen gleich aussieht. */
function zufall(saat: number) {
  let s = saat;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
const p = (v: number) => v.toFixed(1);

export function kulisse(): { ebenen: Ebene[] } {
  const r = zufall(2412);
  const fenster: [number, number, number][] = [];

  // --- Himmel ---
  let sterne = "";
  for (let i = 0; i < 110; i++) sterne += `<circle cx="${p(r() * 500)}" cy="${p(r() * 330)}" r="${p(0.4 + r() * r() * 1.5)}" fill="${r() < 0.25 ? "#ffe9b8" : "#dfe8ff"}" opacity="${p(0.35 + r() * 0.6)}"/>`;
  const himmel = `<defs><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0f33"/><stop offset=".45" stop-color="#272a6b"/><stop offset=".75" stop-color="#6a4488"/><stop offset="1" stop-color="#d9788a"/></linearGradient>
<radialGradient id="m"><stop offset="0" stop-color="#fff6d8" stop-opacity=".75"/><stop offset=".3" stop-color="#ffe6b5" stop-opacity=".28"/><stop offset="1" stop-color="#ffe6b5" stop-opacity="0"/></radialGradient>
<linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4dffc3" stop-opacity="0"/><stop offset=".6" stop-color="#4dffc3" stop-opacity=".34"/><stop offset="1" stop-color="#8d6bff" stop-opacity="0"/></linearGradient>
<filter id="b" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="9"/></filter></defs>
<rect width="500" height="420" fill="url(#h)"/>
<g filter="url(#b)"><path d="M-20 120 C80 40 150 150 260 80 C350 30 420 110 520 60 L520 170 C420 200 350 130 260 180 C150 230 80 140 -20 210 Z" fill="url(#a)"/></g>
${sterne}<circle cx="392" cy="150" r="96" fill="url(#m)"/><circle cx="392" cy="150" r="29" fill="#fff3cf"/><circle cx="383" cy="142" r="6" fill="#ecd9a4" opacity=".7"/><circle cx="401" cy="158" r="8" fill="#ecd9a4" opacity=".6"/><circle cx="397" cy="137" r="3.4" fill="#ecd9a4" opacity=".6"/>`;

  // --- Dorf ---
  const tanne = (x: number, y: number, g: number, farbe: string, schnee = true) => {
    let s = `<path d="M${p(x - 3 * g)} ${p(y)} h${p(6 * g)} v${p(-10 * g)} h${p(-6 * g)} Z" fill="#3a2233"/>`;
    for (let k = 0; k < 4; k++) {
      const b = (21 - k * 4.4) * g, oben = y - (28 + k * 13) * g, unten = y - (6 + k * 13) * g;
      s += `<path d="M${p(x)} ${p(oben)} L${p(x + b)} ${p(unten)} Q${p(x + b * 0.5)} ${p(unten + 4 * g)} ${p(x)} ${p(unten)} Q${p(x - b * 0.5)} ${p(unten + 4 * g)} ${p(x - b)} ${p(unten)} Z" fill="${farbe}" stroke="${TINTE}" stroke-width="${p(1.3 * g)}" stroke-linejoin="round"/>`;
      if (schnee) s += `<path d="M${p(x)} ${p(oben)} L${p(x + b * 0.55)} ${p(oben + (unten - oben) * 0.55)} Q${p(x + b * 0.25)} ${p(oben + (unten - oben) * 0.42)} ${p(x)} ${p(oben + (unten - oben) * 0.6)} Q${p(x - b * 0.25)} ${p(oben + (unten - oben) * 0.4)} ${p(x - b * 0.55)} ${p(oben + (unten - oben) * 0.55)} Z" fill="#dfe6ff"/>`;
    }
    return s;
  };
  const haus = (x: number, y: number, b: number, h: number, dach: number, wand: string, ziegel: string) => {
    const l = x - b / 2, re = x + b / 2, first = y - h - dach, traufe = y - h;
    const fx = b * 0.24;
    let s = `<path d="M${p(l)} ${p(y)} L${p(l)} ${p(traufe)} L${p(x)} ${p(first + 4)} L${p(re)} ${p(traufe)} L${p(re)} ${p(y)} Z" fill="${wand}" stroke="${TINTE}" stroke-width="2" stroke-linejoin="round"/>`;
    s += `<path d="M${p(x)} ${p(first + 4)} L${p(re)} ${p(traufe)} L${p(re)} ${p(y)} L${p(x + b * 0.12)} ${p(y)} Z" fill="#1c0d33" opacity=".22"/>`;
    // Zuckerguss-Zickzack am Sockel
    let z = `M${p(l + 3)} ${p(y - 7)}`;
    for (let i = 1; i * 6 < b - 4; i++) z += ` L${p(l + 3 + i * 6)} ${p(y - 7 - (i % 2) * 5)}`;
    s += `<path d="${z}" fill="none" stroke="#fff6ea" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
    for (const v of [-1, 1]) {
      const cx = x + v * fx, cy = traufe + h * 0.4, w = b * 0.17;
      fenster.push([cx, cy, w]);
      s += `<path d="M${p(cx - w / 2)} ${p(cy + w * 0.65)} v${p(-w * 0.9)} a${p(w / 2)} ${p(w / 2)} 0 0 1 ${p(w)} 0 v${p(w * 0.9)} Z" fill="#ffd36b" stroke="#fff6ea" stroke-width="2.4"/><path d="M${p(cx)} ${p(cy - w * 0.7)} v${p(w * 1.3)} M${p(cx - w / 2)} ${p(cy)} h${p(w)}" stroke="#a5541f" stroke-width="1.2"/>`;
    }
    const tw = b * 0.2;
    s += `<path d="M${p(x - tw / 2)} ${p(y)} v${p(-h * 0.42)} a${p(tw / 2)} ${p(tw / 2)} 0 0 1 ${p(tw)} 0 v${p(h * 0.42)} Z" fill="#7c2f22" stroke="#fff6ea" stroke-width="2"/><circle cx="${p(x + tw * 0.22)}" cy="${p(y - h * 0.22)}" r="1.2" fill="#ffd36b"/>`;
    // Dach mit Schnee und bunten Drops
    const u = 7;
    s += `<path d="M${p(l - u)} ${p(traufe + 6)} L${p(x)} ${p(first - 4)} L${p(re + u)} ${p(traufe + 6)} L${p(re + u - 5)} ${p(traufe + 11)} L${p(x)} ${p(first + 9)} L${p(l - u + 5)} ${p(traufe + 11)} Z" fill="${ziegel}" stroke="${TINTE}" stroke-width="2" stroke-linejoin="round"/>`;
    s += `<path d="M${p(l - u - 1)} ${p(traufe + 5)} Q${p(l + b * 0.1)} ${p(traufe - dach * 0.42)} ${p(x)} ${p(first - 9)} Q${p(re - b * 0.1)} ${p(traufe - dach * 0.42)} ${p(re + u + 1)} ${p(traufe + 5)} Q${p(re - 2)} ${p(traufe + 1)} ${p(x + b * 0.26)} ${p(traufe - dach * 0.42)} Q${p(x + 6)} ${p(first + 7)} ${p(x)} ${p(first + 3)} Q${p(x - 6)} ${p(first + 8)} ${p(x - b * 0.26)} ${p(traufe - dach * 0.42)} Q${p(l + 2)} ${p(traufe + 1)} ${p(l - u - 1)} ${p(traufe + 5)} Z" fill="#eef1ff" stroke="${TINTE}" stroke-width="1.2" stroke-linejoin="round"/>`;
    const farben = ["#ff5a5f", "#59d98c", "#ffd23f", "#6fb8ff"];
    for (let i = 0; i < 4; i++) for (const v of [-1, 1]) {
      const t = 0.2 + i * 0.22;
      s += `<circle cx="${p(x + v * (b / 2 + u - 3) * t)}" cy="${p(first + 7 + (dach + 1) * t)}" r="2.5" fill="${farben[(i + (v > 0 ? 1 : 0)) % 4]}" stroke="${TINTE}" stroke-width=".8"/>`;
    }
    return s;
  };
  const dorf = `<defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7f78c4"/><stop offset="1" stop-color="#5c5aa8"/></linearGradient><linearGradient id="hv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3c9f5"/><stop offset="1" stop-color="#8d92d8"/></linearGradient>
<linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4f98" stop-opacity="0"/><stop offset="1" stop-color="#8a6fb8" stop-opacity=".55"/></linearGradient></defs>
<path d="M0 120 L50 74 L84 98 L140 48 L196 104 L240 82 L300 116 L360 66 L410 100 L460 70 L560 126 L560 240 L0 240 Z" fill="#4a4390"/><path d="M50 74 L62 83 L54 88 L46 84 L34 89 Z M140 48 L160 68 L148 72 L138 66 L122 66 Z M360 66 L378 78 L366 84 L354 78 L342 82 Z M460 70 L480 82 L466 86 L452 80 L446 82 Z" fill="#cdd3ff" opacity=".8"/>
<path d="M0 150 C90 104 170 150 260 132 C350 112 450 128 560 142 L560 240 L0 240 Z" fill="url(#hg)"/>
${[18, 60, 208, 236, 330, 352, 505, 536].map((x, i) => tanne(x, 158 - (i % 3) * 5, 0.8 + (i % 2) * 0.16, "#33457c", false)).join("")}
<rect y="80" width="560" height="160" fill="url(#d)"/>
<path d="M0 196 C80 176 160 188 270 182 C380 174 470 190 560 180 L560 240 L0 240 Z" fill="url(#hv)"/>
${tanne(20, 196, 1.45, "#1f6a5b")}${haus(92, 202, 78, 44, 40, "#b8693a", "#7a3a2c")}${tanne(152, 194, 1.15, "#247463")}${tanne(404, 194, 1.2, "#247463")}${haus(466, 202, 86, 48, 44, "#c27a42", "#6d3030")}${tanne(540, 198, 1.5, "#1f6a5b")}${haus(198, 188, 46, 26, 26, "#a55f3c", "#6d3030")}${haus(358, 187, 44, 25, 25, "#b06a3e", "#7a3a2c")}
<path d="M0 206 C100 194 200 206 280 203 C380 199 460 207 560 200 L560 240 L0 240 Z" fill="#b9c4f4"/>`;

  // --- Platz: verschneiter Boden mit rundem Lebkuchen-Podest unter Zuckerguss ---
  let glitzer = "";
  for (let i = 0; i < 150; i++) {
    const y = 14 + r() * 380;
    glitzer += `<circle cx="${p(r() * 560)}" cy="${p(y)}" r="${p(0.5 + r() * 1.1)}" fill="#fff" opacity="${p(0.25 + r() * 0.6)}"/>`;
  }
  let drops = "";
  const farben = ["#ff5a5f", "#59d98c", "#ffd23f", "#6fb8ff", "#ff8ad4"];
  for (let i = 0; i < 26; i++) {
    const w = (i / 26) * Math.PI * 2, x = 280 + Math.cos(w) * 163, y = 74 + Math.sin(w) * 45;
    drops += `<ellipse cx="${p(x)}" cy="${p(y + 1.6)}" rx="5" ry="3.4" fill="#5a3b6e" opacity=".55"/><ellipse cx="${p(x)}" cy="${p(y)}" rx="4.6" ry="3.4" fill="${farben[i % 5]}" stroke="${TINTE}" stroke-width=".9"/><ellipse cx="${p(x - 1.4)}" cy="${p(y - 1.2)}" rx="1.4" ry=".8" fill="#fff" opacity=".9"/>`;
  }
  const boden = `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c4f4"/><stop offset=".2" stop-color="#8790d6"/><stop offset=".48" stop-color="#454a96"/><stop offset="1" stop-color="#1a1c52"/></linearGradient>
<radialGradient id="e" cx=".5" cy=".42"><stop offset="0" stop-color="#fffaf0"/><stop offset=".6" stop-color="#f1e9f6"/><stop offset="1" stop-color="#c4c0ea"/></radialGradient><filter id="w" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="7"/></filter></defs>
<path d="M0 6 C120 -2 220 8 300 4 C400 0 480 8 560 3 L560 420 L0 420 Z" fill="url(#s)"/>
<path d="M0 150 C110 128 180 162 290 150 C400 138 470 168 560 146" fill="none" stroke="#c7d0ff" stroke-width="5" opacity=".18"/><path d="M0 236 C130 214 210 246 330 232 C430 222 500 246 560 232" fill="none" stroke="#c7d0ff" stroke-width="7" opacity=".1"/>${glitzer}
<ellipse cx="280" cy="98" rx="192" ry="54" fill="#12123c" opacity=".5" filter="url(#w)"/>
<path d="M102 76 A178 51 0 0 0 458 76 L458 92 A178 51 0 0 1 102 92 Z" fill="#9a5426" stroke="${TINTE}" stroke-width="2"/><path d="M102 84 A178 51 0 0 0 458 84 L458 92 A178 51 0 0 1 102 92 Z" fill="#5a2a1c" opacity=".55"/>
<ellipse cx="280" cy="76" rx="178" ry="51" fill="#c47a35" stroke="${TINTE}" stroke-width="2"/>
${podestGuss(r)}
<ellipse cx="280" cy="74" rx="171" ry="47.5" fill="url(#e)"/><ellipse cx="280" cy="74" rx="150" ry="40" fill="none" stroke="#e24a52" stroke-width="3.4" stroke-dasharray="13 11" opacity=".85"/><path d="M280 44 L287 66 L330 66 L294 76 L306 100 L280 84 L254 100 L266 76 L230 66 L273 66 Z" fill="#e24a52" opacity=".16"/>${drops}`;
  return { ebenen: [
    { name: "himmel", w: 500, h: 420, svg: himmel },
    { name: "dorf", w: 560, h: 240, svg: dorf, extra: { fenster } },
    { name: "boden", w: 560, h: 420, svg: boden },
  ] };
}

/** Zuckerguss, der über die vordere Kante des Podests läuft. */
function podestGuss(r: () => number): string {
  const pt = (w: number, dy = 0) => `${p(280 + Math.cos(w) * 175)} ${p(75 + Math.sin(w) * 49.5 + dy)}`;
  let d = `M${pt(Math.PI)}`;
  const n = 30;
  for (let i = 1; i <= n; i++) {
    const a = Math.PI - (i / n) * Math.PI, v = Math.PI - ((i - 1) / n) * Math.PI, t = 4 + r() * 12;
    d += ` C${pt(v, t)} ${pt(a, t)} ${pt(a, 1)}`;
  }
  return `<path d="${d} A175 49.5 0 0 0 ${pt(Math.PI)} Z" fill="#fffaf0" stroke="${TINTE}" stroke-width="1.4"/>`;
}
