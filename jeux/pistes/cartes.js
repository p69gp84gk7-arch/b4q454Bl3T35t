/* Plan des pistes : les montagnes (altitude, lacs, rochers) vues du dessus.
   Une montagne est décrite dans un cadre en hauteur de 720 × 1040 (1 unité = 5 m) : des bosses (x, y, hauteur, rayons),
   une pente générale et un peu de hasard ; km : plus de km de pistes là où c'est raide ; besoin : le record à atteindre pour l'ouvrir. En paysage, la même montagne est couchée (village à gauche, sommets à droite) :
   elle a donc la même difficulté quel que soit l'écran. L'altitude existe aussi autour du cadre, pour remplir l'écran. */
(R => {
  'use strict';
  const L0 = 720, H0 = 1040, METRES = 5;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // un tirage au sort dont l'état est un simple nombre (rangé dans la partie : on peut la reprendre)
  const tirage = o => { o.graine = o.graine + 0x6D2B79F5 | 0; let t = Math.imul(o.graine ^ o.graine >>> 15, 1 | o.graine); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function bruit(graine){
    const o = { graine }, P = new Uint8Array(512), V = new Float32Array(256), p = [...Array(256).keys()];
    for(let i = 255; i > 0; i--){ const j = Math.floor(tirage(o) * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for(let i = 0; i < 512; i++) P[i] = p[i & 255];
    for(let i = 0; i < 256; i++) V[i] = tirage(o) * 2 - 1;
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
      const h = (i, j) => V[P[P[i & 255] + (j & 255)]], h0 = h(xi, yi), h1 = h(xi + 1, yi), h2 = h(xi, yi + 1), h3 = h(xi + 1, yi + 1);
      return (h0 + (h1 - h0) * u) * (1 - v) + (h2 + (h3 - h2) * u) * v;
    };
  }
  // une bosse : [x, y, hauteur (m), rayon en x, rayon en y]
  const CARTES = [
    { id:'clarines', n:'Les Clarines', d:'Un grand sommet bien rond : parfait pour débuter.', ico:'🌲', graine:11, base:1080, pente:.32, rugo:34,
      bosses:[[370, 260, 1150, 250, 270], [170, 560, 330, 150, 150], [575, 600, 300, 150, 150]], lacs:[], rochers:[[470, 190, 42, 24, .5]], centre:[365, 520] },
    { id:'deuxcols', n:'Les Deux Cols', d:'Deux sommets séparés par un vallon et son petit lac.', ico:'⛰️', graine:23, base:1150, pente:.24, rugo:38, besoin:120,
      bosses:[[180, 300, 1150, 190, 250], [560, 410, 1080, 180, 230], [380, 90, 420, 160, 150]], lacs:[[372, 520, 46, 74, .15]], rochers:[[110, 330, 26, 60, .2], [640, 380, 24, 56, -.2]], centre:[370, 560] },
    { id:'lacblanc', n:'Le Lac Blanc', d:'Un grand lac au milieu : il faut le contourner… ou le survoler.', ico:'🧊', graine:37, base:1250, pente:.2, rugo:34, besoin:200, km:1.15,
      bosses:[[360, 130, 1150, 300, 190], [90, 520, 700, 150, 250], [650, 540, 760, 150, 250]], lacs:[[365, 500, 104, 88, .3]], rochers:[[250, 190, 60, 22, .3], [505, 215, 52, 22, -.4]], centre:[362, 540] },
    { id:'cirque', n:'Le Grand Cirque', d:'Un amphithéâtre de crêtes autour du village.', ico:'🏟️', graine:52, base:1180, pente:.05, rugo:42, besoin:300, km:1.2,
      bosses:[[120, 760, 760, 130, 190], [120, 430, 950, 150, 200], [270, 170, 1050, 190, 160], [480, 160, 1080, 190, 160], [620, 420, 980, 150, 200], [630, 740, 720, 130, 180]], lacs:[[330, 640, 34, 26, 0]], rochers:[[372, 250, 64, 20, .05], [205, 330, 22, 48, .4]], centre:[366, 560] },
    { id:'glacier', n:'Le Glacier', d:'Des sommets très hauts, des pentes raides et des barres de rocher.', ico:'🏔️', graine:71, base:1500, pente:.35, rugo:52, besoin:400, km:1.3,
      bosses:[[250, 190, 1350, 170, 230], [510, 260, 1300, 160, 220], [360, 560, 420, 200, 160], [80, 700, 380, 130, 150], [650, 730, 420, 130, 150]], lacs:[[560, 610, 34, 26, .4]],
      rochers:[[250, 330, 78, 18, .12], [520, 400, 72, 18, -.15], [380, 220, 18, 60, 0], [170, 560, 46, 16, -.3]], centre:[366, 540] },
    { id:'volcan', n:'Le Volcan', d:'Une île-montagne : les villages sont tout autour, l\'eau aussi.', ico:'🌋', graine:90, base:700, pente:0, rugo:36, besoin:500, ile:true, km:1.3,
      bosses:[[360, 520, 1650, 200, 250], [330, 480, 150, 80, 80]], lacs:[], rochers:[[430, 440, 26, 50, .5], [290, 610, 50, 20, .4]], centre:[360, 520] },
  ];
  // Le défi du jour : une montagne tirée au sort avec la date, la même pour tout le monde
  function carteDefi(jour){
    const o = { graine:[...jour].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 17) }, r = (a, b) => a + (b - a) * tirage(o), n = 2 + Math.floor(tirage(o) * 2), bosses = [];
    for(let k = 0; k < n; k++) bosses.push([L0 * (k + .5) / n + r(-50, 50), r(150, 420), r(900, 1300), r(150, 230), r(180, 270)]);
    for(let k = 0; k < 2; k++) bosses.push([k ? r(480, 650) : r(70, 240), r(560, 760), r(200, 480), r(110, 170), r(110, 180)]);
    const lacs = tirage(o) < .7 ? [[r(220, 500), r(470, 640), r(34, 80), r(28, 66), r(-.5, .5)]] : [], rochers = [];
    for(let k = 0; k < 3; k++) rochers.push([r(90, 630), r(150, 520), r(20, 70), r(16, 34), r(-.6, .6)]);
    return { id:'defi', n:'Défi du jour', d:'La même montagne pour tout le monde aujourd\'hui.', ico:'📅', graine:Math.abs(o.graine % 9000) + 1, base:r(1000, 1350), pente:r(.12, .34), rugo:r(30, 48), km:1.15, bosses, lacs, rochers, centre:[362, 540] };
  }

  // La montagne prête à jouer. paysage : couchée. Rend les dimensions, alt(x, y) en mètres, interdit(x, y) et les contours des lacs et rochers.
  function monde(C, paysage){
    const n = bruit(C.graine), n2 = bruit(C.graine + 500), W = paysage ? H0 : L0, H = paysage ? L0 : H0;
    const versP = paysage ? (x, y) => [y, H0 - x] : (x, y) => [x, y], deP = paysage ? (x, y) => [H0 - y, x] : (x, y) => [x, y];
    const altP = (x, y) => {
      let z = C.base + (H0 - y) * C.pente;
      for(const b of C.bosses){ const dx = (x - b[0]) / b[3], dy = (y - b[1]) / b[4]; z += b[2] * Math.exp(-(dx * dx + dy * dy) * .5); }
      return z + n(x / 150, y / 150) * C.rugo * 1.7 + n2(x / 62, y / 62) * C.rugo * .42;
    };
    const alt = (x, y) => { const p = versP(x, y); return altP(p[0], p[1]); };
    // un lac ou une barre de rocher : une ellipse penchée au bord irrégulier
    const tache = (d, k) => {
      const ca = Math.cos(d[4]), sa = Math.sin(d[4]), bord = a => 1 + .2 * n(Math.cos(a) * 1.3 + k * 9 + 40, Math.sin(a) * 1.3 + 70) + .08 * n2(Math.cos(a) * 3 + k * 5, Math.sin(a) * 3 + 20);
      const dedans = (x, y, m = 0) => { const dx = x - d[0], dy = y - d[1], u = (dx * ca + dy * sa) / (d[2] + m), v = (dy * ca - dx * sa) / (d[3] + m); return Math.hypot(u, v) < bord(Math.atan2(v, u)); };
      const pts = []; for(let i = 0; i < 56; i++){ const a = i / 56 * 2 * Math.PI, q = bord(a), u = Math.cos(a) * d[2] * q, v = Math.sin(a) * d[3] * q; pts.push(deP(d[0] + u * ca - v * sa, d[1] + u * sa + v * ca)); }
      return { dedans, pts };
    };
    const lacs = C.lacs.map((d, k) => tache(d, k)), rochers = C.rochers.map((d, k) => tache(d, k + 20)), MER = C.ile ? 860 : -1e9;
    // ce qu'une piste ne peut pas traverser (m : une marge autour)
    const interdit = (x, y, m = 0) => {
      const p = versP(x, y);
      if(C.ile && altP(p[0], p[1]) < MER + m * 2) return 'mer';
      for(const l of lacs) if(l.dedans(p[0], p[1], m)) return 'lac';
      for(const l of rochers) if(l.dedans(p[0], p[1], m)) return 'rocher';
      return null;
    };
    const c = deP(C.centre[0], C.centre[1]);
    // les altitudes du cadre, rangées : pour placer les lieux (villages en bas, points de vue en haut)
    const tri = []; for(let y = 10; y < H; y += 20) for(let x = 10; x < W; x += 20) if(!C.ile || alt(x, y) > MER) tri.push(alt(x, y));
    tri.sort((a, b) => a - b);
    const rang = z => { let a = 0, b = tri.length; while(a < b){ const m = (a + b) >> 1; if(tri[m] < z) a = m + 1; else b = m; } return a / tri.length; };
    return { C, W, H, paysage:!!paysage, alt, interdit, lacs:lacs.map(l => l.pts), rochers:rochers.map(l => l.pts), mer:MER, centre:c, rang, zmin:tri[0], zmax:tri[tri.length - 1] };
  }
  R.PISTES_CARTES = { CARTES, carteDefi, monde, tirage, bruit, METRES, L0, H0, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
