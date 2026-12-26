/* Plan des pistes : les montagnes, vues de face (depuis la version 252).
   Le haut de l'écran est le haut de la montagne : l'altitude monte de `raide` mètres par unité (1 unité = 5 m), avec des replats
   et des murs (`relief`). Au-dessus de la ligne de crête, c'est le ciel. Une montagne est décrite en fractions du cadre
   (1160 × 1480 en portrait, 1840 × 940 en paysage : presque la même surface ; avant la version 253, 720 × 1040 et 1040 × 740) :
   pics [x, y du sommet, pente des flancs], lacs et barres de rocher [x, y, demi-largeur, demi-hauteur, angle].
   plus : les obstacles ajoutés avec les grandes montagnes de la version 253. besoin : le record à atteindre pour l'ouvrir ; bourse : l'argent du départ (× le montant normal). */
(R => {
  'use strict';
  const METRES = 5;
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
  const CARTES = [
    { id:'clarines', n:'Les Clarines', d:'Un grand sommet bien rond : parfait pour débuter.', ico:'🌲', graine:11, base:1150, raide:1.85, relief:70, bourse:1,
      pics:[[.48, .13, .62], [.1, .33, .5], [.9, .3, .55]], lacs:[], rochers:[[.62, .33, 40, 13, .1]], plus:{ lacs:[[.24, .64, 40, 16, .04]], rochers:[[.3, .42, 44, 12, -.1], [.82, .55, 40, 12, .06]] } },
    { id:'deuxcols', n:'Les Deux Cols', d:'Deux sommets séparés par un col, et un petit lac en dessous.', ico:'⛰️', graine:23, base:1200, raide:2, relief:78, besoin:150, bourse:1,
      pics:[[.24, .15, 1.1], [.74, .11, 1.05], [1.02, .3, .6], [-.02, .32, .7]], lacs:[[.5, .55, 58, 24, .06]], rochers:[[.2, .37, 46, 13, -.12], [.8, .36, 44, 13, .14]], plus:{ lacs:[[.83, .72, 38, 15, 0]], rochers:[[.34, .62, 44, 12, .08], [.12, .7, 36, 11, 0], [.63, .47, 40, 12, -.08]] } },
    { id:'lacblanc', n:'Le Lac Blanc', d:'Un grand lac à mi-pente : il faut le contourner… ou le survoler.', ico:'🧊', graine:37, base:1300, raide:1.95, relief:76, besoin:300, bourse:1.1,
      pics:[[.32, .14, .8], [.66, .18, .85], [.95, .22, .7], [.03, .27, .6]], lacs:[[.47, .55, 132, 46, .03]], rochers:[[.68, .36, 48, 13, .08]], plus:{ lacs:[[.84, .7, 40, 16, .05]], rochers:[[.24, .36, 44, 12, -.1], [.12, .6, 40, 12, 0], [.7, .74, 42, 12, .06]] } },
    { id:'cirque', n:'Le Grand Cirque', d:'Des crêtes tout autour, et de longues barres de rocher.', ico:'🏟️', graine:52, base:1250, raide:2.1, relief:84, besoin:500, bourse:1.15,
      pics:[[.1, .1, .75], [.36, .24, .9], [.63, .24, .9], [.9, .09, .75]], lacs:[[.52, .74, 40, 17, 0]], rochers:[[.27, .42, 78, 13, .1], [.72, .43, 82, 13, -.1]], plus:{ lacs:[[.16, .68, 44, 17, .05]], rochers:[[.5, .52, 60, 12, 0], [.86, .63, 44, 12, -.06], [.35, .76, 36, 11, .05]] } },
    { id:'glacier', n:'Le Glacier', d:'Des aiguilles très hautes et des pentes raides : les pistes faciles y sont longues.', ico:'🏔️', graine:71, base:1550, raide:2.5, relief:95, besoin:800, bourse:1.3,
      pics:[[.3, .08, 1.35], [.52, .15, 1.2], [.76, .07, 1.3], [1.0, .24, .9], [.02, .24, .9]], lacs:[[.62, .66, 40, 16, .05]], rochers:[[.3, .33, 62, 13, .08], [.75, .31, 58, 13, -.1], [.5, .5, 58, 12, .06], [.13, .56, 40, 12, 0]], plus:{ lacs:[[.24, .74, 36, 15, 0]], rochers:[[.88, .52, 48, 12, .08], [.38, .64, 44, 12, -.06], [.66, .42, 40, 12, .1], [.8, .76, 36, 11, 0]] } },
    { id:'volcan', n:'Le Volcan', d:'Une île-montagne : un seul sommet, et la mer en bas.', ico:'🌋', graine:90, base:0, raide:2.2, relief:78, besoin:1200, bourse:1.3, ile:true,
      pics:[[.46, .1, 1.02], [.56, .115, 1.0], [.86, .6, .9], [.12, .62, .8]], lacs:[], rochers:[[.42, .36, 40, 13, .3], [.62, .47, 46, 13, -.2]], plus:{ lacs:[], rochers:[[.36, .58, 44, 12, .15], [.55, .66, 48, 12, -.05], [.75, .74, 40, 12, -.1]] } },
  ];
  // Le défi du jour : une montagne tirée au sort avec la date, la même pour tout le monde
  function carteDefi(jour){
    const o = { graine:[...jour].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 17) }, r = (a, b) => a + (b - a) * tirage(o), n = 2 + Math.floor(tirage(o) * 3), pics = [];
    for(let k = 0; k < n; k++) pics.push([(k + .5) / n + r(-.07, .07), r(.08, .22), r(.7, 1.2)]);
    pics.push([-.02, r(.25, .4), r(.5, .9)], [1.02, r(.25, .4), r(.5, .9)]);
    const lacs = tirage(o) < .7 ? [[r(.25, .75), r(.48, .66), r(44, 110), r(18, 40), r(-.08, .08)]] : [], rochers = [];
    for(let k = 0; k < 3; k++) rochers.push([(k + .5) / 3 + r(-.1, .1), r(.32, .48), r(34, 74), r(11, 15), r(-.15, .15)]);
    return { id:'defi', n:'Défi du jour', d:'La même montagne pour tout le monde aujourd\'hui.', ico:'📅', graine:Math.abs(o.graine % 9000) + 1, base:Math.round(r(105, 140)) * 10, raide:r(1.85, 2.4), relief:r(68, 92), bourse:1.1, pics, lacs, rochers, plus:{ lacs:[[r(.1, .9), r(.66, .8), r(34, 50), r(14, 18), 0]], rochers:Array.from({ length:3 }, (_, k) => [(k + .5) / 3 + r(-.12, .12), r(.54, .76), r(34, 56), r(10, 13), r(-.1, .1)]) } };
  }

  // La montagne prête à jouer : dimensions, alt(x, y) en mètres, crete(x) (la hauteur à l'écran de la crête), interdit(x, y), contours des lacs et rochers
  // petit : la montagne d'avant la version 253 (une partie commencée avant garde la sienne)
  function monde(C, paysage, petit){
    const n = bruit(C.graine), n2 = bruit(C.graine + 500), W = petit ? (paysage ? 1040 : 720) : paysage ? 1840 : 1160, H = petit ? (paysage ? 740 : 1040) : paysage ? 940 : 1480, ech = petit ? 1 : 1.5;
    // les grandes montagnes partent de plus bas, pour ne pas dépasser 4 100 m
    const base = petit || C.ile ? C.base : Math.round(Math.min(C.base - 200, 4100 - .92 * H * C.raide) / 50) * 50, moy = y => base + (H - y) * C.raide;
    // le relief : de grands replats et de grands murs, des arêtes et des combes qui descendent, puis des détails de plus en plus fins
    const alt = petit ? (x, y) => moy(y) + (n(x / 170, y / 125) + n2(x / 66, y / 62) * .26) * C.relief : (x, y) => {
      const e = n2((x + n(x / 150, y / 170) * 46) / 104, y / 350 + 5), arete = 1 - 2.2 * Math.sqrt(e * e + .012);
      return moy(y) + C.relief * (n(x / 230, y / 165) * .72 + arete * .34 + n2(x / 80, y / 72) * .22 + n(x / 36 + 9, y / 33) * .075 + n2(x / 16, y / 15) * .028);
    };
    const crete = x => { const u = x / W; let y = 9; for(const p of C.pics) y = Math.min(y, p[1] + Math.abs(u - p[0]) * p[2] * (.8 + .2 * Math.min(1, Math.abs(u - p[0]) * 9))); if(!C.ile) y = Math.min(y, .47); return Math.min(y, 1.2) * H + n(x / 46, 3.3) * 15 + n2(x / 15, 7.7) * 6 + (petit ? 0 : n(x / 120, 11.1) * 22 + n2(x / 6, 1.7) * 2.2); };
    const tache = (d, k) => {
      const cx = d[0] * W, cy = d[1] * H, rx = d[2] * ech, ry = d[3] * ech, ca = Math.cos(d[4]), sa = Math.sin(d[4]), bord = a => 1 + .2 * n(Math.cos(a) * 1.3 + k * 9 + 40, Math.sin(a) * 1.3 + 70) + .08 * n2(Math.cos(a) * 3 + k * 5, Math.sin(a) * 3 + 20);
      const dedans = (x, y, m = 0) => { const dx = x - cx, dy = y - cy, u = (dx * ca + dy * sa) / (rx + m), v = (dy * ca - dx * sa) / (ry + m); return Math.hypot(u, v) < bord(Math.atan2(v, u)); };
      const pts = []; for(let i = 0; i < 56; i++){ const a = i / 56 * 2 * Math.PI, q = bord(a), u = Math.cos(a) * rx * q, v = Math.sin(a) * ry * q; pts.push([cx + u * ca - v * sa, cy + u * sa + v * ca]); }
      return { dedans, pts };
    };
    const L = petit || !C.plus ? C.lacs : C.lacs.concat(C.plus.lacs), B = petit || !C.plus ? C.rochers : C.rochers.concat(C.plus.rochers), lacs = L.map((d, k) => tache(d, k)), rochers = B.map((d, k) => tache(d, k + 20)), MER = C.ile ? moy(H * .925) : -1e9;
    // ce qu'une piste ne peut pas traverser (m : une marge autour)
    const interdit = (x, y, m = 0) => {
      if(y < crete(x) + 7 + m) return 'ciel';
      if(C.ile && alt(x, y) < MER + m * 2) return 'mer';
      for(const l of lacs) if(l.dedans(x, y, m)) return 'lac';
      for(const l of rochers) if(l.dedans(x, y, m)) return 'rocher';
      return null;
    };
    let sommet = H; for(let x = 0; x <= W; x += 8) sommet = Math.min(sommet, crete(x));
    return { C, W, H, paysage:!!paysage, alt, moy, crete, sommet, interdit, lacs:lacs.map(l => l.pts), rochers:rochers.map(l => l.pts), mer:MER, bas:C.ile ? H * .925 : H, zmin:base, zmax:base + H * .9 * C.raide, petit:!!petit, raide:C.raide };
  }
  R.PISTES_CARTES = { CARTES, carteDefi, monde, tirage, bruit, METRES, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
