/* Plan des pistes : les montagnes, vues de face (depuis la version 252).
   Le haut de l'écran est le haut de la montagne : l'altitude monte de `raide` mètres par unité (1 unité = 5 m), avec des replats
   et des murs (`relief`). Au-dessus de la ligne de crête, c'est le ciel. Une montagne est décrite en fractions du cadre
   (1160 × 1480 en portrait, 1840 × 940 en paysage : presque la même surface ; avant la version 253, 720 × 1040 et 1040 × 740) :
   (les nombres 1,85 et 5 m sont ceux des anciennes montagnes ; les stations de la version 260 ont chacune les leurs, voir CARTES et monde)
   pics [x, y du sommet, pente des flancs], lacs et barres de rocher [x, y, demi-largeur, demi-hauteur, angle].
   plus : les obstacles ajoutés avec les grandes montagnes de la version 253. besoin : le record à atteindre pour l'ouvrir ; bourse : l'argent du départ (× le montant normal). */
(R => {
  'use strict';
  const METRES = 5, GRAND = 2;                                          // GRAND : combien de fois plus large et plus haute est une montagne depuis la version 267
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
  /* Les stations (depuis la version 260), inspirées de vraies stations des Pyrénées et des Alpes : bas et haut sont leurs vraies altitudes, arrondies (m) ;
     pente : la pente moyenne de la montagne, qui fixe la taille d'une unité en mètres (une petite station a de petites distances) ; dur : l'affluence (1 = normale) ; niv : la difficulté affichée, de 1 à 5. */
  const CARTES = [
    { id:'superbagneres', n:'Superbagnères', massif:'Pyrénées', d:'Le plateau au-dessus de Luchon : un grand sommet bien rond, parfait pour débuter.', ico:'🌲', graine:11, bas:1440, haut:2125, pente:.37, dur:.86, niv:1, bourse:1.1,
      pics:[[.48, .13, .62], [.1, .33, .5], [.9, .3, .55]], lacs:[[.24, .64, 40, 16, .04]], rochers:[[.62, .33, 40, 13, .1], [.3, .42, 44, 12, -.1], [.82, .55, 40, 12, .06]] },
    { id:'peyragudes', n:'Peyragudes', massif:'Pyrénées', d:'Deux versants, Peyresourde et Les Agudes, de chaque côté d\'une crête.', ico:'⛰️', graine:23, bas:1600, haut:2400, pente:.39, dur:.92, niv:2, besoin:150, bourse:1.05,
      pics:[[.24, .15, 1.1], [.74, .11, 1.05], [1.02, .3, .6], [-.02, .32, .7]], lacs:[[.5, .57, 50, 21, .06], [.83, .72, 38, 15, 0]], rochers:[[.2, .37, 46, 13, -.12], [.8, .36, 44, 13, .14], [.34, .62, 44, 12, .08], [.63, .47, 40, 12, -.08]] },
    { id:'cauterets', n:'Cauterets', massif:'Pyrénées', d:'Le cirque du Lys : un grand creux bien enneigé, fermé par ses crêtes.', ico:'🏟️', graine:52, bas:1730, haut:2415, pente:.4, dur:.96, niv:2, besoin:300, bourse:1.05,
      pics:[[.1, .1, .75], [.36, .24, .9], [.63, .24, .9], [.9, .09, .75]], lacs:[[.52, .74, 40, 17, 0]], rochers:[[.27, .42, 70, 13, .1], [.72, .43, 74, 13, -.1], [.5, .55, 48, 12, 0]] },
    { id:'saintlary', n:'Saint-Lary', massif:'Pyrénées', d:'Du Pla d\'Adet au Portet, avec un grand lac à mi-pente : contourne-le… ou survole-le.', ico:'🧊', graine:37, bas:1600, haut:2515, pente:.39, dur:1, niv:3, besoin:550, bourse:1.1,
      pics:[[.32, .14, .8], [.66, .18, .85], [.95, .22, .7], [.03, .27, .6]], lacs:[[.47, .55, 132, 46, .03], [.84, .7, 40, 16, .05]], rochers:[[.68, .36, 48, 13, .08], [.24, .36, 44, 12, -.1], [.12, .6, 40, 12, 0], [.7, .74, 42, 12, .06]] },
    { id:'axdomaines', n:'Ax 3 Domaines', massif:'Pyrénées', d:'Bonascre, Saquet et Campels : trois secteurs à relier entre eux.', ico:'🌳', graine:64, bas:1400, haut:2400, pente:.41, dur:1.04, niv:3, besoin:850, bourse:1.1,
      pics:[[.18, .2, 1], [.5, .1, .95], [.83, .17, 1.05], [-.05, .4, .6], [1.05, .4, .6]], lacs:[[.67, .6, 44, 18, -.05]], rochers:[[.33, .4, 40, 12, .4], [.67, .38, 40, 12, -.4], [.2, .66, 46, 12, .05], [.48, .7, 44, 12, -.05]] },
    { id:'tourmalet', n:'Grand Tourmalet', massif:'Pyrénées', d:'Barèges d\'un côté, La Mongie de l\'autre, et de longues barres de rocher.', ico:'🔭', graine:77, bas:1400, haut:2500, pente:.43, dur:1.1, niv:4, besoin:1300, bourse:1.15,
      pics:[[.14, .16, .8], [.4, .22, 1.1], [.62, .08, 1.2], [.88, .17, .85]], lacs:[[.3, .6, 46, 18, .04], [.74, .66, 40, 16, 0]], rochers:[[.5, .4, 86, 13, .06], [.2, .4, 48, 12, -.1], [.82, .42, 50, 12, .1], [.52, .62, 46, 12, -.06], [.12, .74, 38, 11, 0]] },
    { id:'laclusaz', n:'La Clusaz', massif:'Alpes', d:'Des combes et des alpages dans les Aravis : beaucoup de place pour de belles vertes.', ico:'🧀', graine:19, bas:1100, haut:2600, pente:.38, dur:.92, niv:2, bourse:1.1,
      pics:[[.2, .2, .8], [.42, .12, .85], [.68, .16, .8], [.92, .24, .7]], lacs:[[.6, .66, 42, 17, .03]], rochers:[[.42, .34, 50, 12, .08], [.18, .5, 42, 12, -.08], [.78, .48, 46, 12, .06]] },
    { id:'serreche', n:'Serre Chevalier', massif:'Alpes', d:'Une longue vallée et ses mélèzes : une montagne très large, à relier d\'un bout à l\'autre.', ico:'🌲', graine:58, bas:1200, haut:2800, pente:.4, dur:1, niv:3, besoin:450, bourse:1.1,
      pics:[[.08, .19, .7], [.3, .14, .8], [.52, .19, .85], [.73, .12, .8], [.96, .2, .7]], lacs:[[.36, .58, 44, 18, 0], [.7, .7, 38, 15, .04]], rochers:[[.2, .4, 46, 12, .1], [.6, .38, 52, 12, -.05], [.86, .5, 42, 12, .08], [.5, .74, 42, 12, 0]] },
    { id:'deuxalpes', n:'Les Deux Alpes', massif:'Alpes', d:'Un glacier tout en haut, et un mur juste au-dessus du village.', ico:'🏔️', graine:71, bas:1300, haut:3570, pente:.44, dur:1.05, niv:4, besoin:800, bourse:1.2,
      pics:[[.3, .12, 1.2], [.52, .15, 1.1], [.76, .08, 1.2], [1.0, .24, .9], [.02, .24, .9]], lacs:[[.62, .6, 40, 16, .05]], rochers:[[.3, .33, 62, 13, .08], [.75, .31, 58, 13, -.1], [.2, .72, 66, 12, .02], [.52, .75, 70, 12, -.02], [.85, .7, 60, 12, .03]] },
    { id:'alpedhuez', n:'Alpe d\'Huez', massif:'Alpes', d:'Des lacs partout, et une très longue descente depuis le Pic Blanc.', ico:'☀️', graine:85, bas:1100, haut:3330, pente:.45, dur:1.1, niv:4, besoin:1200, bourse:1.2,
      pics:[[.12, .3, .7], [.38, .2, 1], [.6, .07, 1.15], [.88, .22, .85]], lacs:[[.3, .5, 58, 24, .05], [.5, .6, 46, 18, -.04], [.74, .52, 52, 21, .03], [.18, .7, 38, 15, 0]], rochers:[[.6, .3, 54, 13, .1], [.4, .36, 44, 12, -.1], [.85, .4, 46, 12, .12], [.64, .74, 44, 12, 0]] },
    { id:'tignes', n:'Tignes', massif:'Alpes', d:'Autour de son lac, sous la Grande Motte : le milieu de la montagne est dans l\'eau.', ico:'❄️', graine:96, bas:1550, haut:3450, pente:.46, dur:1.14, niv:5, besoin:1700, bourse:1.25,
      pics:[[.16, .12, .95], [.44, .2, 1], [.7, .07, 1.05], [.96, .18, .8]], lacs:[[.5, .52, 150, 48, -.03], [.16, .66, 40, 16, .04]], rochers:[[.3, .36, 60, 13, .1], [.7, .34, 62, 13, -.08], [.88, .56, 46, 12, .06], [.32, .74, 48, 12, 0], [.7, .76, 46, 12, -.03]] },
    { id:'chamonix', n:'Chamonix', massif:'Alpes', d:'Des aiguilles, des glaciers et des pentes très raides : les pistes faciles y sont longues.', ico:'🗻', graine:103, bas:1035, haut:3840, pente:.5, dur:1.2, niv:5, besoin:2300, bourse:1.3,
      pics:[[.12, .16, 1.3], [.33, .07, 1.5], [.52, .16, 1.3], [.74, .06, 1.45], [.97, .2, 1.1]], lacs:[[.24, .74, 36, 15, 0], [.62, .66, 40, 16, .05]], rochers:[[.3, .33, 62, 13, .08], [.75, .31, 58, 13, -.1], [.5, .5, 58, 12, .06], [.13, .56, 40, 12, 0], [.88, .52, 48, 12, .08], [.38, .64, 44, 12, -.06], [.8, .76, 36, 11, 0]] },
  ];
  // les six montagnes d'avant la version 260 : seulement pour finir une partie commencée avant
  const ANCIENNES = [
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
  function carteDefi(jour){    // (avant la version 260, une autre montagne : une partie du jour commencée avant est perdue)
    const o = { graine:[...jour].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 17) }, r = (a, b) => a + (b - a) * tirage(o), n = 2 + Math.floor(tirage(o) * 3), pics = [];
    for(let k = 0; k < n; k++) pics.push([(k + .5) / n + r(-.07, .07), r(.08, .22), r(.7, 1.2)]);
    pics.push([-.02, r(.25, .4), r(.5, .9)], [1.02, r(.25, .4), r(.5, .9)]);
    const lacs = tirage(o) < .7 ? [[r(.25, .75), r(.48, .66), r(44, 110), r(18, 40), r(-.08, .08)]] : [], rochers = [];
    for(let k = 0; k < 3; k++) rochers.push([(k + .5) / 3 + r(-.1, .1), r(.32, .48), r(34, 74), r(11, 15), r(-.15, .15)]);
    return { id:'defi', n:'Défi du jour', d:'La même montagne pour tout le monde aujourd\'hui.', ico:'📅', graine:Math.abs(o.graine % 9000) + 1, massif:'Aujourd\'hui', bas:Math.round(r(105, 175)) * 10, haut:Math.round(r(225, 345)) * 10, pente:r(.38, .46), dur:1.02, niv:3, bourse:1.1, pics, lacs:[...lacs, [r(.1, .9), r(.66, .8), r(34, 50), r(14, 18), 0]], rochers:[...rochers, ...Array.from({ length:3 }, (_, k) => [(k + .5) / 3 + r(-.12, .12), r(.54, .76), r(34, 56), r(10, 13), r(-.1, .1)])] };
  }

  // La montagne prête à jouer : dimensions, alt(x, y) en mètres, crete(x) (la hauteur à l'écran de la crête), interdit(x, y), contours des lacs et rochers
  // petit : la montagne d'avant la version 253 (une partie commencée avant garde la sienne)
  // Rend aussi m : la taille d'une unité en mètres, et e : l'échelle des altitudes (1 sur les anciennes montagnes) pour les seuils en mètres
  // dessus (v263) : la même station vue du ciel. Les sommets de `pics` sont posés dans le plan ; chacun est un cône aux arêtes irrégulières, et la vallée fait le tour.
  // grand (v267) : la même station, deux fois plus large et deux fois plus haute (quatre fois plus de place). Les altitudes et les pentes ne changent pas : c'est l'unité qui vaut moins de mètres.
  function monde(C, paysage, petit, dessus, grand){
    const vaste = grand && !petit && C.bas !== undefined ? GRAND : 1;
    if(dessus && C.bas !== undefined) return mondeDessus(C, paysage, vaste);
    const n = bruit(C.graine), n2 = bruit(C.graine + 500), W = (petit ? (paysage ? 1040 : 720) : paysage ? 1840 : 1160) * vaste, H = (petit ? (paysage ? 740 : 1040) : paysage ? 940 : 1480) * vaste, ech = petit ? 1 : vaste > 1 ? 2.4 : 1.5;
    // une station : du bas au sommet, ses vraies altitudes ; une ancienne montagne : une pente fixe, et un départ assez bas pour ne pas dépasser 4 100 m
    const vraie = C.bas !== undefined, raide = vraie ? (C.haut - C.bas) / (H * (.985 - Math.min(...C.pics.map(p => p[1])))) : C.raide, relief = vraie ? 37 * raide : C.relief, mpu = vraie ? raide / C.pente : METRES;
    const base = vraie ? C.bas - H * .015 * raide : petit || C.ile ? C.base : Math.round(Math.min(C.base - 200, 4100 - .92 * H * C.raide) / 50) * 50, moy = y => base + (H - y) * raide;
    // le relief : de grands replats et de grands murs, des arêtes et des combes qui descendent, puis des détails de plus en plus fins
    const relie = petit ? (x, y) => moy(y) + (n(x / 170, y / 125) + n2(x / 66, y / 62) * .26) * relief : (x, y) => {
      const e = n2((x + n(x / 150, y / 170) * 46) / 104, y / 350 + 5), arete = 1 - 2.2 * Math.sqrt(e * e + .012);
      return moy(y) + relief * (n(x / 230, y / 165) * .72 + arete * .34 + n2(x / 80, y / 72) * .22 + n(x / 36 + 9, y / 33) * .075 + n2(x / 16, y / 15) * .028 + (vaste > 1 ? n2(x / 520 + 3, y / 380 + 7) * .95 : 0));
    };
    // sous le village, c'est la vallée : le terrain s'aplatit (le jeu ne va pas jusque-là, on la voit seulement)
    const alt = vraie ? (x, y) => { if(y <= H) return relie(x, y); const d = y - H, k = Math.exp(-d / 70); return base - 70 * raide * (1 - k) + (relie(x, y) - moy(y)) * k; } : relie;
    const crete = x => { const u = x / W; let y = 9; for(const p of C.pics) y = Math.min(y, p[1] + Math.abs(u - p[0]) * p[2] * (.8 + .2 * Math.min(1, Math.abs(u - p[0]) * 9))); if(!C.ile) y = Math.min(y, .47); return Math.min(y, 1.2) * H + n(x / 46, 3.3) * 15 + n2(x / 15, 7.7) * 6 + (petit ? 0 : n(x / 120, 11.1) * 22 + n2(x / 6, 1.7) * 2.2) + (vaste > 1 ? n2(x / 270, 21.3) * 52 : 0); };
    const tache = (d, k) => {
      const cx = d[0] * W, cy = d[1] * H, rx = d[2] * ech, ry = d[3] * ech, ca = Math.cos(d[4]), sa = Math.sin(d[4]), bord = a => 1 + .2 * n(Math.cos(a) * 1.3 + k * 9 + 40, Math.sin(a) * 1.3 + 70) + .08 * n2(Math.cos(a) * 3 + k * 5, Math.sin(a) * 3 + 20);
      const dedans = (x, y, m = 0) => { const dx = x - cx, dy = y - cy, loin = (rx > ry ? rx : ry) * 1.31 + m * 1.31; if(dx > loin || dx < -loin || dy > loin || dy < -loin) return false; const u = (dx * ca + dy * sa) / (rx + m), v = (dy * ca - dx * sa) / (ry + m); return Math.hypot(u, v) < bord(Math.atan2(v, u)); };
      const pts = []; for(let i = 0; i < 56; i++){ const a = i / 56 * 2 * Math.PI, q = bord(a), u = Math.cos(a) * rx * q, v = Math.sin(a) * ry * q; pts.push([cx + u * ca - v * sa, cy + u * sa + v * ca]); }
      return { dedans, pts };
    };
    const sup = vaste > 1 ? obstacles(C, paysage, x => crete(x * W) / H) : null, L = petit || !C.plus && !sup ? C.lacs : C.lacs.concat((sup || C.plus).lacs), B = petit || !C.plus && !sup ? C.rochers : C.rochers.concat((sup || C.plus).rochers), lacs = L.map((d, k) => tache(d, k)), rochers = B.map((d, k) => tache(d, k + 20)), MER = C.ile ? moy(H * .925) : -1e9;
    // ce qu'une piste ne peut pas traverser (m : une marge autour)
    const interdit = (x, y, m = 0) => {
      if(y < crete(x) + 7 + m) return 'ciel';
      if(C.ile && alt(x, y) < MER + m * 2) return 'mer';
      for(const l of lacs) if(l.dedans(x, y, m)) return 'lac';
      for(const l of rochers) if(l.dedans(x, y, m)) return 'rocher';
      return null;
    };
    let sommet = H; for(let x = 0; x <= W; x += 8) sommet = Math.min(sommet, crete(x));
    return { C, W, H, paysage:!!paysage, alt, moy, crete, sommet, interdit, lacs:lacs.map(l => l.pts), rochers:rochers.map(l => l.pts), mer:MER, bas:C.ile ? H * .925 : H, zmin:base, zmax:base + H * .9 * raide, petit:!!petit, vaste, raide, m:mpu, e:raide / 1.85, courbe:vaste > 1 && raide < .5 ? 50 : raide < 1 ? 100 : 200 };
  }
  // les lacs et les barres de rocher en plus d'une grande montagne : un par case, à des endroits tirés au sort (toujours les mêmes pour une station), jamais collés aux autres
  function obstacles(C, paysage, crete, loin = []){
    const o = { graine:C.graine * 97 + (paysage ? 5 : 1) }, r = (a, b) => a + (b - a) * tirage(o), lacs = [], rochers = [], P = [...C.lacs, ...C.rochers].map(d => [d[0], d[1]]).concat(loin), nx = paysage ? 6 : 4, ny = paysage ? 3 : 5;
    for(let j = 0; j < ny; j++) for(let i = 0; i < nx; i++){ if(r(0, 1) < .3) continue;
      for(let e = 0; e < 6; e++){ const x = (i + r(-.1, 1.1)) / nx, y = .16 + (j + r(-.1, 1.1)) / ny * .8, haut = crete ? crete(x) : -1, gros = r(0, 1) < .34; if(x < .03 || x > .97 || y < haut + .07 || y > .95 || P.some(p => Math.hypot((p[0] - x) * (paysage ? 1.7 : 1), (p[1] - y) * (paysage ? 1 : 1.25)) < (gros ? .15 : .1))) continue;
        P.push([x, y]); if(r(0, 1) < .32 && y > haut + .16) lacs.push(gros ? [x, y, r(48, 78), r(19, 30), r(-.08, .08)] : [x, y, r(20, 36), r(9, 16), r(-.08, .08)]); else rochers.push(gros ? [x, y, r(48, 80), r(9, 14), r(-.2, .2)] : [x, y, r(18, 36), r(7, 11), r(-.3, .3)]); break; } }
    return { lacs, rochers };
  }
  function mondeDessus(C, paysage, vaste = 1){
    const n = bruit(C.graine), n2 = bruit(C.graine + 500), W = (paysage ? 1840 : 1160) * vaste, H = (paysage ? 940 : 1480) * vaste, D = C.haut - C.bas, porte = .53 * Math.sqrt(W * H), y0 = Math.min(...C.pics.map(p => p[1]));
    // les sommets : en quinconce dans la moitié haute, le plus haut au milieu de la montagne ; le village est dans la vallée, en bas
    const P = C.pics.filter(p => p[0] > -.01 && p[0] < 1.01).sort((a, b) => a[0] - b[0]).map((p, i) => ({ x:clamp(p[0], .12, .88) * W, y:H * (paysage ? .24 + (i % 2) * .16 : .2 + (i % 2) * .15 + (p[1] - y0) * .35), h:1 - (p[1] - y0) * 1.5, k:i }));
    // une grande montagne a aussi des sommets secondaires, loin du village
    if(vaste > 1){ const o = { graine:C.graine * 131 + 3 }, r = (a, b) => a + (b - a) * tirage(o); for(let e = 0, m = 0; e < 60 && m < 6; e++){ const x = r(.06, .94), y = r(.06, .95); if(Math.hypot((x - .5) * W, (y - .72) * H) < .27 * Math.sqrt(W * H) || P.some(p => Math.hypot(p.x - x * W, p.y - y * H) < .24 * Math.sqrt(W * H))) continue; P.push({ x:x * W, y:y * H, h:r(.38, .7), k:P.length }); m++; } }
    const brut = (x, y) => {
      let f = 0; for(const p of P){ const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, a = 1 + .34 * n(dx / d * 1.5 + p.k * 9 + 20, dy / d * 1.5 + 50) + .16 * n2(dx / d * 4 + p.k * 5, dy / d * 4 + 30), v = p.h - (Math.sqrt(d * d + 900) - 30) * a / porte; f += Math.exp(v * 9); }
      return Math.max(-.2, Math.log(f + .9) / 9) + .1 * (1 - y / H);
    };
    // on règle l'échelle pour que le plus bas et le plus haut du cadre soient les vraies altitudes
    let lo = 9, hi = -9; for(let y = 20; y < H; y += 30) for(let x = 20; x < W; x += 30){ const v = brut(x, y); lo = Math.min(lo, v); hi = Math.max(hi, v); } for(const p of P) hi = Math.max(hi, brut(p.x, p.y));
    const ech = D / (hi - lo), raide = ech / porte * .92, relief = 26 * raide, alt = (x, y) => C.bas + (brut(x, y) - lo) * ech + relief * (n(x / 120, y / 120) * .7 + n2(x / 52, y / 52) * .3 + n(x / 24 + 9, y / 24) * .09 + n2(x / 12, y / 12) * .03);
    const tache = (d, k) => {                                        // les lacs et les barres de rocher, remis dans le plan (un peu plus ronds)
      let cx = d[0] * W, cy = H * (.2 + d[1] * .72); const g = vaste > 1 ? 1.4 : 1, rx = d[2] * 1.15 * g, ry = d[3] * 1.75 * g, ca = Math.cos(d[4] * 4 + k), sa = Math.sin(d[4] * 4 + k), bord = a => 1 + .22 * n(Math.cos(a) * 1.3 + k * 9 + 40, Math.sin(a) * 1.3 + 70) + .08 * n2(Math.cos(a) * 3 + k * 5, Math.sin(a) * 3 + 20);
      const dedans = (x, y, m = 0) => { const dx = x - cx, dy = y - cy, loin = (rx > ry ? rx : ry) * 1.31 + m * 1.31; if(dx > loin || dx < -loin || dy > loin || dy < -loin) return false; const u = (dx * ca + dy * sa) / (rx + m), v = (dy * ca - dx * sa) / (ry + m); return Math.hypot(u, v) < bord(Math.atan2(v, u)); }, pts = [];
      for(let i = 0; i < 56; i++){ const a = i / 56 * 2 * Math.PI, q = bord(a), u = Math.cos(a) * rx * q, v = Math.sin(a) * ry * q; pts.push([cx + u * ca - v * sa, cy + u * sa + v * ca]); }
      return { dedans, pts };
    };
    const sup = vaste > 1 ? obstacles(C, paysage, null, P.map(p => [p.x / W, (p.y / H - .2) / .72])) : { lacs:[], rochers:[] }, lacs = [...C.lacs, ...sup.lacs].map((d, k) => tache(d, k)), rochers = [...C.rochers, ...sup.rochers].map((d, k) => tache(d, k + 20)), interdit = (x, y, m = 0) => { for(const l of lacs) if(l.dedans(x, y, m)) return 'lac'; for(const l of rochers) if(l.dedans(x, y, m)) return 'rocher'; return null; };
    const T = []; for(let y = 15; y < H; y += 26) for(let x = 15; x < W; x += 26) T.push(alt(x, y)); T.sort((a, b) => a - b);
    const rang = z => { let a = 0, b = T.length; while(a < b){ const m = (a + b) >> 1; if(T[m] < z) a = m + 1; else b = m; } return a / T.length; };
    // les sommets, à marquer sur la carte : on monte jusqu'au point le plus haut du coin
    const sommets = P.map(p => { let x = p.x, y = p.y; for(let k = 0; k < 60; k++){ let m = [x, y, alt(x, y)]; for(let a = 0; a < 8; a++){ const X = x + Math.cos(a * .785) * 7, Y = y + Math.sin(a * .785) * 7, z = alt(X, Y); if(z > m[2]) m = [X, Y, z]; } if(m[0] === x && m[1] === y) break; x = m[0]; y = m[1]; } return { x, y, z:alt(x, y) }; });
    return { C, W, H, dessus:true, paysage:!!paysage, alt, moy:() => C.bas, crete:() => -1e9, sommet:0, interdit, lacs:lacs.map(l => l.pts), rochers:rochers.map(l => l.pts), mer:-1e9, bas:H, zmin:C.bas, zmax:C.bas + D * .96, petit:false, vaste, raide, m:raide / C.pente * 1.16, e:raide / 1.85, courbe:vaste > 1 && raide < .8 ? 50 : raide < 1.6 ? 100 : 200, rang, sommets };
  }
  R.PISTES_CARTES = { CARTES, ANCIENNES, carteDefi, monde, tirage, bruit, METRES, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
