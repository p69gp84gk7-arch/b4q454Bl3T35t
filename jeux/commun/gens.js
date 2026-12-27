/* Altitude Arcade : les personnages 3D (Three.js), communs aux jeux (v265).
   Des petits personnages ronds, d'un seul tenant : la peau et les habits se plient aux coudes, aux genoux, aux épaules et aux hanches
   (un maillage à squelette), sans jointure visible. Hauteur 1,5 m environ, tournés vers +z, les pieds en y = 0.

   De près (mini-jeux) : un personnage = un maillage + son visage (une texture qui cligne, parle et change d'humeur).
     const GENS = AltGens(THREE);
     const g = GENS.creer(GENS.traits());     // traits : { corps, peau, cheveux, coupe, lunettes, barbe, tenue, haut, bas, jambes, chapeau, sac… }
     GENS.maj(g, dt); GENS.marcher(g, x0, z0, x1, z1, durée, fin); GENS.humeur(g, 'content'); GENS.geste(g, 'salut'); GENS.parler(g, 2);
   De loin (la foule) : des modèles instanciés, animés dans la carte graphique (les poses sont rangées dans une texture).
     const F = GENS.foule({ parModele:40 }); scene.add(F.groupe); F.debut(); F.placer(i, x, y, z, cap, taille, pose, phase); F.fin(); */
window.AltGens = (T3, opts) => {
  opts = opts || {};
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u, lisse = u => u * u * (3 - 2 * u), pente = (a, b, x) => lisse(clamp((x - a) / (b - a), 0, 1));
  const piocher = l => l[Math.floor(Math.random() * l.length)], hasard = (a, b) => a + Math.random() * (b - a);
  const PEAUX = [0xFFDFC2, 0xF6CDA3, 0xE6B083, 0xCB8D5C, 0x9C6644, 0x6E452D];
  const CHEVEUX = [[0x2E2725, 'noirs'], [0x74492F, 'bruns'], [0xE2BC72, 'blonds'], [0xC05B34, 'roux'], [0xC9CDD2, 'gris']];
  const HAUTS = [0xE0675A, 0x4B87C5, 0x5FA878, 0xEB9A4C, 0x8D72B5, 0x46566E, 0xEBC254, 0x98A7B7, 0x3E9A92, 0xE59079, 0xC4637D, 0xF0E9DC];
  const PANTALONS = [0x3D4D6B, 0x585E69, 0x7D6856, 0x48597A, 0x323D4E, 0x9A8A71, 0x6C7B8B], BAGAGES = [0xE0675A, 0x4B87C5, 0x46566E, 0xEBC254, 0x5FA878, 0x9C8BC4];
  const C0 = new T3.Color(), fonce = (c, u = .16) => new T3.Color(c).lerp(new T3.Color(0x23283A), u).getHex(), pale = (c, u = .3) => new T3.Color(c).lerp(new T3.Color(0xFFFFFF), u).getHex();

  /* ---------- Les formes : des anneaux [y, demi-largeur, demi-profondeur, z, carré] lissés ---------- */
  function forme(A){
    const at = y => {
      if(y <= A[0][0]) return A[0]; if(y >= A[A.length - 1][0]) return A[A.length - 1];
      let i = 0; while(y > A[i + 1][0]) i++;
      const u = (y - A[i][0]) / (A[i + 1][0] - A[i][0]), p = A[Math.max(0, i - 1)], q = A[i], r = A[i + 1], s = A[Math.min(A.length - 1, i + 2)], o = [y];
      for(let k = 1; k < 5; k++){ const z = k === 4 ? 2 : 0, a = p[k] ?? z, b = q[k] ?? z, c = r[k] ?? z, d = s[k] ?? z; o[k] = .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u); }
      return o;
    };
    return { at, y0:A[0][0], y1:A[A.length - 1][0] };
  }
  const point = (F, a, y, off = 0) => { const [, rx, rz, z = 0, n = 2] = F.at(y), s = Math.sin(a), c = Math.cos(a), k = Math.pow(Math.pow(Math.abs(s), n) + Math.pow(Math.abs(c), n), -1 / n); return [s * k * (rx + off), y, c * k * (rz + off) + (z || 0)]; };
  let Q = 1;                                                         // la finesse : 1 de près, moins pour la foule
  const seg = (n, m = 3) => Math.max(m, Math.round(n * Q));
  // une surface posée sur une forme, de l'angle a0 à a1 (0 = devant) et des hauteurs y0 à y1 (nombres ou fonctions de l'angle)
  function surface(F, o = {}){
    const a0 = o.a0 ?? -PI, a1 = o.a1 ?? PI, na = seg(o.na || 20, 4), ny = seg(o.ny || 10, 1), f = (v, d) => typeof v === 'function' ? v : () => v ?? d, y0 = f(o.y0, F.y0), y1 = f(o.y1, F.y1), off = typeof o.off === 'function' ? o.off : () => o.off || 0;
    const pos = [], idx = [], uv = [], plein = Math.abs(a1 - a0 - 2 * PI) < 1e-6;
    for(let j = 0; j <= ny; j++) for(let i = 0; i <= na; i++){ const a = lerp(a0, a1, i / na), v = j / ny; pos.push(...point(F, a, lerp(y0(a), y1(a), v), off(a, v))); uv.push(i / na, v); }
    for(let j = 0; j < ny; j++) for(let i = 0; i < na; i++){ const a = j * (na + 1) + i, b = a + 1, c = a + na + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if(plein){ const n = g.attributes.normal, v = new T3.Vector3(); for(let j = 0; j <= ny; j++){ const a = j * (na + 1), b = a + na; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
    return g;
  }
  // un tuyau souple le long de points [x, y, z, rayon], bouts arrondis
  function tuyau(P, na = 12, nl = 10, bouts = [1, 1]){
    na = seg(na, 5); nl = seg(nl, 3); const C = new T3.CatmullRomCurve3(P.map(p => new T3.Vector3(p[0], p[1], p[2]))), R = u => { const x = u * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)); return lerp(P[i][3], P[i + 1][3], lisse(x - i)); };
    const A = [], cap = Q > .6 ? 3 : 2; if(bouts[0]) for(let i = 0; i < cap; i++){ const t = (i / cap) * PI / 2; A.push([0, -Math.cos(t), Math.max(.03, Math.sin(t))]); } for(let i = 0; i <= nl; i++) A.push([i / nl, 0, 1]); if(bouts[1]) for(let i = cap - 1; i >= 0; i--){ const t = (i / cap) * PI / 2; A.push([1, Math.cos(t), Math.max(.03, Math.sin(t))]); }
    const pos = [], idx = [], X = new T3.Vector3(), Y = new T3.Vector3(), ref = new T3.Vector3(0, 0, 1);
    for(const [u, d, k] of A){ const c = C.getPoint(u), t = C.getTangent(u), r = R(u); X.crossVectors(ref, t).normalize(); Y.crossVectors(t, X); c.addScaledVector(t, d * r); for(let i = 0; i <= na; i++){ const a = i / na * 2 * PI; pos.push(c.x + (X.x * Math.cos(a) + Y.x * Math.sin(a)) * r * k, c.y + (X.y * Math.cos(a) + Y.y * Math.sin(a)) * r * k, c.z + (X.z * Math.cos(a) + Y.z * Math.sin(a)) * r * k); } }
    for(let j = 0; j < A.length - 1; j++) for(let i = 0; i < na; i++){ const a = j * (na + 1) + i, b = a + 1, c = a + na + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal, v = new T3.Vector3(); for(let j = 0; j < A.length; j++){ const a = j * (na + 1), b = a + na; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
  }
  // une boîte aux arêtes rondes
  function boite(w, h, d, r = .02){
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); const s = Q > .6 ? 2 : 1, N = s * 2 + 1, g = new T3.BoxGeometry(w, h, d, N, N, N), p = g.attributes.position, n = g.attributes.normal, D = [w, h, d], v = [0, 0, 0], u = new T3.Vector3();
    for(let i = 0; i < p.count; i++){ const q = [p.getX(i), p.getY(i), p.getZ(i)]; for(let k = 0; k < 3; k++){ const t = Math.round((q[k] / D[k] + .5) * N); v[k] = (t <= s ? -1 : 1) * (D[k] / 2 - r); u.setComponent(k, Math.tan((t <= s ? -(1 - t / s) : (t - s - 1) / s) * PI / 4)); }
      if(u.lengthSq() < 1e-9) u.set(n.getX(i), n.getY(i), n.getZ(i)); u.normalize(); p.setXYZ(i, v[0] + u.x * r, v[1] + u.y * r, v[2] + u.z * r); n.setXYZ(i, u.x, u.y, u.z); }
    return g;
  }
  const boule = (r, w = 14, h = 10) => new T3.SphereGeometry(r, seg(w, 6), seg(h, 4)), anneau = (R, r, n = 20, m = 8, arc) => new T3.TorusGeometry(R, r, seg(m, 4), seg(n, 8), arc);

  /* ---------- Le squelette ---------- */
  const OS = [['racine', null, 0, 0, 0], ['bassin', 0, 0, .56, 0], ['torse', 1, 0, .64, 0], ['tete', 2, 0, 1.06, 0],
    ['epauleG', 2, .142, .955, 0], ['coudeG', 4, .2, .765, 0], ['mainG', 5, .232, .59, 0], ['epauleD', 2, -.142, .955, 0], ['coudeD', 7, -.2, .765, 0], ['mainD', 8, -.232, .59, 0],
    ['cuisseG', 1, .088, .55, 0], ['genouG', 10, .094, .315, 0], ['piedG', 11, .096, .085, 0], ['cuisseD', 1, -.088, .55, 0], ['genouD', 13, -.094, .315, 0], ['piedD', 14, -.096, .085, 0], ['valise', 0, -.36, 0, -.12]];
  const IX = Object.fromEntries(OS.map((o, i) => [o[0], i])), NOS = OS.length;
  // les poids : un os, ou un mélange doux entre deux os
  const W = {
    un:n => () => [IX[n], 0, 1, 0],
    torse:(x, y) => { const u = pente(.56, .72, y); return [IX.torse, IX.bassin, u, 1 - u]; },
    bras:s => (x, y) => { const n = s > 0 ? 'G' : 'D'; if(y > .85){ const u = pente(.93, 1.0, y) * .75; return [IX['epaule' + n], IX.torse, 1 - u, u]; } if(y > .68){ const u = pente(.72, .81, y); return [IX['epaule' + n], IX['coude' + n], u, 1 - u]; } const u = pente(.565, .62, y); return [IX['coude' + n], IX['main' + n], u, 1 - u]; },
    jambe:s => (x, y) => { const n = s > 0 ? 'G' : 'D'; if(y > .45){ const u = pente(.5, .62, y); return [IX['cuisse' + n], IX.bassin, 1 - u, u]; } if(y > .2){ const u = pente(.26, .37, y); return [IX['cuisse' + n], IX['genou' + n], u, 1 - u]; } return [IX['genou' + n], IX['pied' + n], 1, 0]; },
    jupe:(x, y) => { const u = pente(.56, .3, y) * .78, s = clamp(x / .1, -1, 1), n = s > 0 ? 'G' : 'D'; return [IX['cuisse' + n], IX.bassin, u * Math.abs(s) , 1 - u * Math.abs(s)]; },
  };

  /* ---------- Les mesures : une grosse tête ronde, un corps en haricot ---------- */
  const TETE = forme([[0, .045, .045, .012], [.02, .105, .1, .01], [.07, .162, .156, .006], [.14, .191, .184, .002], [.21, .197, .19, -.002], [.28, .184, .18, -.005], [.34, .146, .144, -.006], [.38, .088, .087, -.006], [.398, .024, .024, -.006]]);
  const TORSES = { h:forme([[.47, .07, .06], [.488, .126, .102], [.53, .158, .124], [.62, .164, .13, .004], [.74, .16, .128, .008], [.86, .162, .12, .004], [.95, .146, .1, 0], [1.01, .1, .078, 0], [1.05, .062, .06, 0]]),
    f:forme([[.47, .07, .06], [.488, .134, .108], [.53, .168, .13], [.6, .164, .128, .002], [.7, .136, .11, .006], [.8, .14, .114, .01], [.88, .144, .112, .006], [.95, .13, .094, 0], [1.01, .088, .072, 0], [1.05, .057, .056, 0]]) };

  /* ---------- Les cheveux (repère de la tête) ---------- */
  const lisiere = (devant, cote, nuque) => a => { const b = Math.abs(a) / PI; return b < .32 ? lerp(devant, cote, lisse(b / .32)) : b < .5 ? cote : lerp(cote, nuque, lisse((b - .5) / .5)); };
  function coiffure(t, coupe){
    const L = [], z = 'cheveux', haut = TETE.y1, cal = (d, c, n, off, k = 1) => L.push({ g:surface(TETE, { y0:lisiere(d, c, n), y1:haut, off:(a, v) => off * Math.sin(Math.min(1, .28 + v * 1.7) * PI / 2), na:24, ny:9 }), z, k }, { g:boule(.05 + off, 10, 6), s:[1, .3, 1], p:[0, haut - .004, -.006], z, k });
    const frange = (a0, a1, bas, off, k = .9) => L.push({ g:surface(TETE, { a0, a1, y0:bas, y1:.375, off:(a, v) => off * (.35 + .65 * Math.sin(clamp(v * 1.15 + .12, 0, 1) * PI)), na:12, ny:7 }), z, k });
    switch(coupe || t.coupe){
      case 'chauve': L.push({ g:surface(TETE, { a0:1.25, a1:2 * PI - 1.25, y0:.095, y1:.215, off:(a, v) => .016 * Math.sin(v * PI * .9 + .15), na:18, ny:5 }), z }); break;
      case 'ras': cal(.3, .195, .075, .009, .9); break;
      case 'long': cal(.285, .17, .05, .036); L.push({ g:surface(forme([[-.2, .1, .045, -.115], [-.16, .155, .075, -.105], [-.05, .185, .098, -.085], [.08, .205, .125, -.06], [.2, .212, .15, -.04], [.27, .2, .16, -.03]]), { a0:1.2, a1:2 * PI - 1.2, na:18, ny:9 }), z, k:.92 }); frange(-1.25, .95, a => .262 + .03 * Math.sin((a + .4) * 1.2), .04); break;
      case 'carre': cal(.28, .15, .05, .036); L.push({ g:surface(forme([[-.03, .16, .13, -.03], [-.005, .205, .165, -.026], [.07, .222, .182, -.022], [.17, .222, .19, -.016], [.25, .208, .185, -.012]]), { a0:.98, a1:2 * PI - .98, na:20, ny:7 }), z, k:.94 }); frange(-1.05, 1.05, .235, .036); break;
      case 'chignon': cal(.29, .175, .07, .026); L.push({ g:boule(.082), p:[0, .425, -.07], z, k:.94 }, { g:anneau(.05, .016), p:[0, .372, -.052], r:[1.25, 0, 0], z:'haut' }); frange(-1.15, .5, a => .268 + (a + 1.1) * .02, .03); break;
      case 'queue': cal(.288, .175, .07, .026); L.push({ g:tuyau([[0, .3, -.17, .034], [0, .31, -.27, .06], [0, .2, -.32, .064], [0, .05, -.29, .03]], 10, 9), z, k:.92 }, { g:anneau(.036, .015, 14), p:[0, .306, -.198], r:[.2, 0, 0], z:'haut' }); frange(-.6, 1.2, a => .29 - (a + .6) * .02, .03); break;
      case 'boucle': { cal(.29, .17, .06, .03); let k = 0; const R = Q > .6 ? [[.4, 1, .07], [.355, 7, .066], [.295, 11, .066], [.225, 9, .064], [.15, 7, .06], [.085, 5, .052]] : [[.38, 1, .1], [.32, 6, .09], [.23, 6, .085], [.13, 4, .08]]; for(const [y, n, r] of R) for(let i = 0; i < n; i++){ const av = y > .27, a = av ? i / n * 2 * PI + k * .7 : lerp(1.15, 2 * PI - 1.15, i / Math.max(1, n - 1)); L.push({ g:boule(r, 9, 7), p:point(TETE, a, Math.min(y, .39), .004), z, k:k++ % 3 ? 1 : .9 }); } } break;
      case 'afro': L.push({ g:surface(forme([[.06, .12, .06, -.1], [.12, .215, .15, -.07], [.22, .262, .215, -.045], [.34, .27, .24, -.034], [.44, .225, .21, -.03], [.51, .13, .125, -.03], [.535, .03, .03, -.03]]), { na:22, ny:12, y0:lisiere(.285, .16, .08) }), z }); break;
      case 'meche': cal(.292, .18, .065, .03); L.push({ g:surface(TETE, { a0:-1.2, a1:1.0, y0:a => .272 - (a + 1.2) * .012, y1:.392, off:(a, v) => .022 + .052 * Math.sin(clamp(v, 0, 1) * PI * .85) * (1.15 - (a + 1.2) / 2.6), na:14, ny:8 }), z, k:.92 }); break;
      case 'epi': cal(.294, .18, .065, .028); for(const [a, y, l, i] of Q > .6 ? [[-.5, .35, .085, .5], [0, .365, .1, .35], [.5, .35, .085, -.2], [-.9, .33, .06, .7], [.9, .33, .06, -.5], [2.6, .37, .07, 0], [-2.6, .37, .07, 0]] : [[-.4, .35, .1, .4], [.4, .35, .1, -.2]]){ const p = point(TETE, a, y, .01); L.push({ g:tuyau([[p[0], p[1], p[2], .05], [p[0] * 1.1 + i * .02, p[1] + l * .55, p[2] * 1.08, .036], [p[0] * 1.1 + i * .06, p[1] + l, p[2] * 1.02, .01]], 8, 5), z, k:.93 }); } break;
      default: cal(.292, .18, .065, .026); L.push({ g:surface(TETE, { a0:-1.05, a1:1.05, y0:a => .283 - .02 * Math.cos(a * 1.4), y1:.394, off:(a, v) => .02 + .04 * Math.sin(v * PI * .9), na:12, ny:7 }), z, k:.92 });
    }
    if(t.barbe){ L.push({ g:surface(TETE, { a0:-1.42, a1:1.42, y0:.004, y1:a => Math.abs(a) < .42 ? .062 : lerp(.062, .185, pente(.42, 1.35, Math.abs(a))), off:(a, v) => .02 * Math.sin(clamp(v + .25, 0, 1) * PI * .8 + .2), na:20, ny:7 }), z, k:.95 }); if(Q > .6) for(const s of [-1, 1]) L.push({ g:tuyau([[s * .008, .102, .186, .013], [s * .04, .098, .183, .013], [s * .07, .086, .172, .005]], 7, 4), z, k:.95 }); }
    return L;
  }
  function visiere(bas, off, av, dy){ const pos = [], idx = [], n = seg(12, 6); for(const e of [0, -.012]) for(let i = 0; i <= n; i++){ const a = lerp(-1.1, 1.1, i / n), q = point(TETE, a, bas, off), v = av * Math.pow(Math.max(0, Math.cos(a / 1.1 * PI / 2)), .55); pos.push(q[0], q[1] + e, q[2], q[0] * (1 + v * .35), q[1] + dy * Math.cos(a) + e, q[2] + v); } const m = (n + 1) * 2; for(let i = 0; i < n; i++){ const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2, m + k, m + k + 3, m + k + 1, m + k, m + k + 2, m + k + 3, k + 1, m + k + 1, m + k + 3, k + 1, m + k + 3, k + 3); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
  function couvreChef(t){
    const L = [], c = t.couleurChapeau, zc = c == null ? { z:'haut' } : { c };
    if(t.chapeau === 'casquette') L.push({ g:surface(TETE, { y0:.262, y1:TETE.y1, off:(a, v) => .03 + .012 * Math.sin(v * PI), na:22, ny:7 }), ...zc }, { g:visiere(.272, .03, .13, -.012), ...zc, k:.85 }, { g:boule(.014, 8, 6), p:[0, .432, -.006], ...zc, k:.85 });
    if(t.chapeau === 'police') L.push({ g:surface(forme([[.262, .212, .205, -.004], [.318, .206, .2, -.004]]), { na:22, ny:2 }), ...zc, k:.62 }, { g:surface(forme([[.312, .205, .2, -.002], [.35, .245, .24, .002], [.392, .252, .246, .002], [.42, .2, .195, 0], [.428, .04, .04, 0]]), { na:22, ny:9 }), ...zc }, { g:visiere(.274, .018, .1, -.028), c:0x232A38 }, { g:boite(.046, .05, .016, .008), p:[0, .345, .243], r:[-.12, 0, 0], c:0xEBC254 });
    if(t.chapeau === 'bonnet') L.push({ g:surface(TETE, { y0:.25, y1:TETE.y1, off:(a, v) => .03 + .03 * v, na:22, ny:8 }), ...zc }, { g:surface(TETE, { y0:.236, y1:.292, off:(a, v) => .036 + .016 * Math.sin(v * PI), na:22, ny:4 }), ...zc, k:.86 }, { g:boule(.05, 10, 8), p:[0, .475, -.006], ...zc, k:1.5 });
    if(t.chapeau === 'casque') L.push({ g:anneau(.222, .015, 20, 7, PI), p:[0, .19, -.004], c:0x2F3746 }, ...[-1, 1].map(s => ({ g:boule(.062, 12, 9), s:[.62, 1, 1], p:[s * .212, .175, -.004], c:c ?? 0xEB9A4C })));
    return L;
  }

  /* ---------- Toutes les pièces d'un personnage ---------- */
  // chaque pièce : { g, z (zone de couleur : haut, bas, peau, cheveux, sac) ou c (couleur fixe), k (plus foncé < 1 < plus clair), w (poids), p, r, s, ao }
  function pieces(t){
    const L = [], F = t.corps === 'f', TO = TORSES[F ? 'f' : 'h'], robe = t.tenue === 'robe', manteau = t.tenue === 'manteau', jupe = t.jambes === 'jupe' && !robe, short = t.jambes === 'short' && !robe, nu = robe || jupe;
    const add = (w, ...P) => { for(const x of P) if(x) L.push(Object.assign({ w }, x)); };
    const ouverte = ['costume', 'veste', 'manteau'].includes(t.tenue), base = ouverte ? { c:t.dessous ?? 0xF4F1EA } : { z:'haut' };
    // le corps : un haricot, le haut jusqu'à la taille, le bas ensuite
    const taille = robe ? .4 : .6;
    add(W.torse, { g:surface(TO, { y0:taille - .012, y1:TO.y1, na:22, ny:14 }), ...base, ao:y => .86 + .14 * pente(1.03, .93, y) });
    if(!robe) add(W.torse, { g:surface(TO, { y0:TO.y0, y1:taille + .012, off:.001, na:22, ny:6 }), z:'bas', ao:y => .8 + .2 * pente(.47, .56, y) });
    if(!robe && !manteau) add(W.torse, ouverte || t.tenue === 'chemise' || t.tenue === 'uniforme' ? { g:surface(TO, { y0:.588, y1:.62, off:.007, na:20, ny:1 }), c:0x3A3230 } : { g:surface(TO, { y0:.572, y1:.618, off:(a, v) => .006 + .008 * Math.sin(v * PI), na:22, ny:3 }), z:'haut', k:.88 });
    if(robe || jupe) add(W.jupe, { g:surface(forme([[.25, .235, .205], [.27, .24, .21], [.4, .205, .172], [.52, .18, .146], [.62, F ? .162 : .17, .134]]), { na:24, ny:9 }), z:robe ? 'haut' : 'bas', ao:y => .86 + .14 * pente(.25, .4, y) });
    if(manteau) add(W.jupe, { g:surface(forme([[.24, .222, .19], [.26, .226, .194], [.42, .2, .165], [.6, .18, .144]]), { a0:.14, a1:2 * PI - .14, na:24, ny:8 }), z:'haut', ao:y => .88 + .12 * pente(.24, .4, y) });
    // les jambes et les chaussures
    for(const s of [-1, 1]){
      const n = s > 0 ? 'G' : 'D', j = W.jambe(s), peau = nu || short;
      add(j, { g:tuyau([[s * .078, .56, 0, .09], [s * .088, .45, 0, .087], [s * .094, .315, .004, peau ? .062 : .078], [s * .096, .2, 0, peau ? .054 : .076], [s * .096, .1, -.002, peau ? .046 : .078]], 14, 14, [1, 0]), z:peau ? 'peau' : 'bas', ao:y => .82 + .18 * pente(.58, .46, y) });
      if(short) add(j, { g:tuyau([[s * .08, .54, 0, .094], [s * .09, .44, 0, .098], [s * .095, .335, 0, .1]], 14, 7, [1, 0]), z:'bas' }, { g:tuyau([[s * .096, .19, 0, .059], [s * .096, .09, 0, .055]], 12, 3, [0, 0]), c:0xF4F1EA });
      else if(!nu) add(j, { g:tuyau([[s * .096, .135, 0, .082], [s * .096, .098, 0, .082]], 14, 2, [0, 0]), z:'bas', k:.86 });
      const sh = t.chaussures ?? 0x46566E; add(W.un('pied' + n), { g:boite(.128, .098, .215, .047), p:[s * .099, .056, .034], c:sh }, { g:boite(.138, .03, .228, .014), p:[s * .099, .016, .036], c:sh === 0xF0EDE6 ? 0xC4CAD3 : pale(sh, .72) });
    }
    // les bras et les mains
    const courte = ['tshirt', 'robe', 'tablier'].includes(t.tenue), gx = F ? -.012 : 0;
    for(const s of [-1, 1]){
      const b = W.bras(s), n = s > 0 ? 'G' : 'D', X = x => s * (x + gx);
      add(b, { g:tuyau([[X(.085), .985, 0, .046], [X(.148), .945, 0, courte ? .054 : .062], [X(.186), .84, 0, courte ? .048 : .058], [X(.204), .755, 0, courte ? .044 : .053], [X(.222), .67, 0, courte ? .039 : .049], [X(.234), .6, 0, courte ? .035 : .046]], 14, 14, [1, 0]), z:courte ? 'peau' : 'haut', ao:(y, x) => .88 + .12 * pente(.14, .2, Math.abs(x)) });
      if(courte) add(b, { g:tuyau([[X(.085), .985, 0, .05], [X(.148), .948, 0, .063], [X(.184), .86, 0, .066], [X(.192), .822, 0, .068]], 14, 7, [1, 0]), z:'haut' });
      else add(b, { g:tuyau([[X(.229), .632, 0, .05], [X(.236), .594, 0, .05]], 14, 2, [1, 1]), ...(t.tenue === 'costume' ? { c:0xF4F1EA } : { z:'haut', k:.86 }) });
      add(W.un('main' + n), { g:boule(.047, 12, 9), s:[.78, 1.16, .95], p:[X(.243), .553, .002], z:'peau' }, { g:tuyau([[X(.232), .572, .03, .019], [X(.231), .54, .048, .016]], 8, 3), z:'peau', k:.96 });
    }
    // les habits
    const H = (o, p) => add(W.torse, { g:surface(TO, o), ...p }), bou = (y, c) => { const q = point(TO, 0, y, .008); add(W.torse, { g:boule(.0115, 8, 6), p:q, c }); };
    const col = p => add(W.torse, { g:surface(forme([[.985, .118, .096, 0], [1.02, .1, .086, 0], [1.05, .086, .08, 0]]), { a0:.24, a1:2 * PI - .24, na:18, ny:4 }), ...p });
    const veste = p => { H({ a0:.24, a1:2 * PI - .24, y0:.535, y1:1.0, off:(a, v) => .02 - .012 * v, na:26, ny:13 }, p); for(const s of [-1, 1]) H({ a0:s > 0 ? .17 : -.6, a1:s > 0 ? .6 : -.17, y0:a => .78 + Math.abs(Math.abs(a) - .36) * .36, y1:1.0, off:.02, na:5, ny:7 }, { ...p, k:(p.k || 1) * .84 }); };
    switch(t.tenue){
      case 'costume': veste({ z:'haut' }); col({ c:0xF4F1EA }); if(!F){ H({ a0:-.13, a1:.13, y0:.68, y1:1.0, off:.011, na:4, ny:8 }, { c:t.cravate ?? 0xC4637D }); add(W.torse, { g:boite(.046, .04, .03, .012), p:[0, 1.006, .083], c:fonce(t.cravate ?? 0xC4637D) }); } else add(W.torse, { g:anneau(.078, .02), p:[0, 1.03, .008], r:[PI / 2 - .3, 0, 0], c:t.cravate ?? 0xC4637D }); break;
      case 'veste': veste({ z:'haut' }); add(W.torse, { g:anneau(.09, .024), p:[0, 1.018, -.006], r:[PI / 2 - .16, 0, 0], z:'haut', k:.86 }); break;
      case 'manteau': veste({ z:'haut' }); add(W.torse, { g:anneau(.088, .035), p:[0, 1.028, 0], r:[PI / 2 - .14, 0, 0], z:'haut', k:1.45 }, { g:boite(.062, .17, .032, .015), p:[.052, .94, .118], r:[-.16, 0, .06], z:'haut', k:1.45 }); break;
      case 'chemise': col({ z:'haut', k:1.18 }); H({ a0:-.09, a1:.09, y0:.62, y1:1.0, off:.005, na:3, ny:6 }, { z:'haut', k:1.18 }); for(let k = 0; k < 4; k++) bou(.68 + k * .085, 0xFFFFFF); break;
      case 'sweat': add(W.torse, { g:anneau(.096, .038), p:[0, 1.01, -.03], r:[PI / 2 - .3, 0, 0], z:'haut', k:.88 }); H({ a0:-.75, a1:.75, y0:.635, y1:.755, off:(a, v) => .012 + .01 * Math.sin(v * PI), na:10, ny:4 }, { z:'haut', k:.88 }); for(const s of [-1, 1]) add(W.torse, { g:tuyau([[s * .036, .995, .1, .008], [s * .042, .9, .13, .008]], 6, 3), c:0xF7F4EC }); break;
      case 'raye': add(W.torse, { g:anneau(.08, .016), p:[0, 1.03, 0], r:[PI / 2 - .12, 0, 0], z:'haut', k:1.7 }); for(const y of [.69, .78, .87]) H({ y0:y, y1:y + .036, off:.004, na:22, ny:1 }, { z:'haut', k:1.7 }); break;
      case 'uniforme': col({ z:'haut', k:.82 }); H({ a0:-.1, a1:.1, y0:.69, y1:1.0, off:.01, na:3, ny:7 }, { c:t.cravate ?? 0x2B3448 }); for(const s of [-1, 1]){ add(W.torse, { g:boite(.075, .02, .062, .009), p:[s * .118, 1.004, 0], r:[0, 0, -s * .42], c:t.badge ?? 0xEBC254 }); H({ a0:s > 0 ? .4 : -.85, a1:s > 0 ? .85 : -.4, y0:.815, y1:.885, off:.008, na:4, ny:2 }, { z:'haut', k:.84 }); } add(W.torse, { g:boite(.05, .055, .014, .007), p:point(TO, .62, .925, .01), r:[-.2, .6, 0], c:t.badge ?? 0xEBC254 }); break;
      case 'gilet': col({ z:'haut', k:1.1 }); H({ a0:.12, a1:2 * PI - .12, y0:.545, y1:1.0, off:(a, v) => .021 - .011 * v, na:26, ny:12 }, { c:t.gilet ?? 0xEBD34C }); for(const y of [.655, .755]) H({ a0:.12, a1:2 * PI - .12, y0:y, y1:y + .038, off:.024, na:26, ny:1 }, { c:0xF2F4F6 }); for(const s of [-1, 1]) H({ a0:s * .72 - .12, a1:s * .72 + .12, y0:.79, y1:.99, off:.018, na:3, ny:5 }, { c:0xF2F4F6 }); break;
      case 'tablier': col({ z:'haut', k:.92 }); H({ a0:-1.2, a1:1.2, y0:.56, y1:a => .9 - Math.abs(a) * .1, off:.012, na:14, ny:8 }, { c:t.tablier ?? 0x5B8A68 }); break;
      case 'robe': H({ y0:.655, y1:.69, off:.008, na:22, ny:2 }, { z:'haut', k:.76 }); add(W.torse, { g:anneau(.074, .014), p:[0, 1.03, .002], r:[PI / 2 - .16, 0, 0], z:'haut', k:.84 }); break;
      default: add(W.torse, { g:anneau(.08, .017), p:[0, 1.03, 0], r:[PI / 2 - .12, 0, 0], z:'haut', k:.86 });
    }
    // les sacs
    if(t.sac === 'dos'){ add(W.torse, { g:boite(.27, .36, .16, .06), p:[0, .8, -.185], z:'sac' }, { g:boite(.2, .15, .06, .026), p:[0, .73, -.27], z:'sac', k:.84 }, { g:anneau(.03, .01, 12), p:[0, .99, -.17], z:'sac', k:.7 }); for(const s of [-1, 1]) H({ a0:s * .68 - .13, a1:s * .68 + .13, y0:.72, y1:1.0, off:.026, na:3, ny:9 }, { z:'sac', k:.76 }); }
    if(t.sac === 'bandouliere'){ add(W.torse, { g:boite(.19, .15, .075, .03), p:[.175, .6, .09], r:[0, .85, 0], z:'sac' }, { g:boite(.17, .07, .02, .01), p:[.202, .63, .125], r:[0, .85, 0], z:'sac', k:.82 }); const P = []; for(let i = 0; i <= 9; i++){ const u = i / 9, q = point(TO, lerp(-.85, 1.05, u), lerp(.985, .66, u), .022); P.push([...q, .012]); } add(W.torse, { g:tuyau(P, 6, 14), z:'sac', k:.7 }); }
    if(t.sac === 'valise'){ const v = W.un('valise'), x = -.36, z = -.12; add(v, { g:boite(.3, .43, .19, .05), p:[x, .275, z], z:'sac' }, ...[-.08, 0, .08].map(d => ({ g:boite(.028, .34, .014, .006), p:[x + d, .275, z + .097], z:'sac', k:.86 })), ...[-.11, .11].map(d => ({ g:boule(.03, 9, 7), s:[.7, 1, 1], p:[x + d, .03, z], c:0x2F3746 })), ...[-.055, .055].map(d => ({ g:tuyau([[x + d, .48, z - .05, .009], [x + d, .66, z - .05, .009]], 6, 2), c:0xB9C1CC })), { g:boite(.15, .032, .034, .015), p:[x, .672, z - .05], c:0x2F3746 }); }
    // la tête
    const w = W.un('tete'), dy = 1.06, tete = P => { for(const x of P){ const q = Object.assign({ w }, x); q.p = [(x.p || [0, 0, 0])[0], (x.p || [0, 0, 0])[1] + dy, (x.p || [0, 0, 0])[2]]; L.push(q); } };
    add(w, { g:tuyau([[0, 1.0, -.002, .06], [0, 1.1, -.004, .06]], 12, 2, [0, 0]), z:'peau', k:.86 });
    tete([{ g:surface(TETE, { na:26, ny:18 }), z:'peau', ao:y => .9 + .1 * pente(1.06, 1.14, y) }, { g:boule(.026, 10, 8), s:[1, .9, .8], p:[0, .143, .187], z:'peau', k:.93 }, ...[-1, 1].map(s => ({ g:boule(.042, 10, 8), s:[.5, 1.08, .85], p:[s * .194, .165, -.01], z:'peau', k:.94 }))]);
    if(t.yeux) for(const s of [-1, 1]) tete([{ g:surface(TETE, { a0:s * .37 - .085, a1:s * .37 + .085, y0:.147, y1:.2, off:.004, na:5, ny:3 }), c:0x2A2730 }]);
    const couvert = ['casquette', 'police', 'bonnet'].includes(t.chapeau); tete(coiffure(t, couvert && !['long', 'carre', 'chauve', 'queue'].includes(t.coupe) ? 'ras' : couvert && t.coupe !== 'chauve' ? t.coupe : null)); tete(couvreChef(t));
    if(t.lunettes) tete([...[-1, 1].flatMap(s => [{ g:anneau(.047, .0075, 22, 7), p:[s * .072, .172, .186], r:[0, s * .3, 0], c:0x2F3746 }, { g:tuyau([[s * .118, .176, .172, .0065], [s * .196, .18, .02, .0065]], 6, 3), c:0x2F3746 }]), { g:tuyau([[-.026, .176, .2, .0065], [0, .18, .203, .0065], [.026, .176, .2, .0065]], 6, 3), c:0x2F3746 }]);
    if(t.boucles) tete([-1, 1].map(s => ({ g:boule(.014, 8, 6), p:[s * .21, .118, 0], c:0xEBC254 })));
    return L;
  }

  /* ---------- Fusionner : positions, normales, couleurs, os ---------- */
  const ZONES = { haut:1, bas:2, peau:3, cheveux:4, sac:5 };
  const teinte = (c, k = 1, o = C0) => { o.set(c); if(k < 1) o.multiplyScalar(k); else if(k > 1) o.lerp(new T3.Color(0xFFFFFF), Math.min(1, k - 1)); return o; };
  function geometrie(t, zones){
    const P = pieces(t), pos = [], nor = [], col = [], os = [], poids = [], zo = [], M = new T3.Matrix4(), N = new T3.Matrix3(), q = new T3.Quaternion(), v = new T3.Vector3(), n = new T3.Vector3(), idx = [];
    const cz = { haut:t.haut, bas:t.bas, peau:t.peau, cheveux:CHEVEUX[t.cheveux][0], sac:t.couleurSac ?? 0x46566E };
    for(const x of P){
      const g = x.g; M.compose(v.set(...(x.p || [0, 0, 0])), q.setFromEuler(new T3.Euler(...(x.r || [0, 0, 0]))), new T3.Vector3(...(x.s || [1, 1, 1]))); N.getNormalMatrix(M); const a = g.attributes.position, b = g.attributes.normal, d = pos.length / 3, fixe = x.c != null;
      for(let i = 0; i < a.count; i++){
        v.set(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(M); n.set(b.getX(i), b.getY(i), b.getZ(i)).applyMatrix3(N).normalize(); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
        const k = x.ao ? x.ao(v.y, v.x) : 1, [o1, o2, w1, w2] = x.w(v.x, v.y, v.z); os.push(o1, o2, 0, 0); poids.push(w1, w2, 0, 0);
        if(zones && !fixe){ const f = (x.k || 1); zo.push(ZONES[x.z]); col.push(f, k, 0); } else { const c = teinte(fixe ? x.c : cz[x.z], x.k || 1); zo.push(0); col.push(c.r * k, c.g * k, c.b * k); }
      }
      const I = g.index; if(I) for(let i = 0; i < I.count; i++) idx.push(I.getX(i) + d); else for(let i = 0; i < a.count; i++) idx.push(i + d);
      g.dispose();
    }
    const o = new T3.BufferGeometry(); o.setIndex(idx); o.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    if(zones){ const A = []; for(let i = 0; i < zo.length; i++) A.push(os[i * 4], os[i * 4 + 1], poids[i * 4], zo[i]); o.setAttribute('aOs', new T3.Float32BufferAttribute(A, 4)); } else { o.setAttribute('skinIndex', new T3.Uint16BufferAttribute(os, 4)); o.setAttribute('skinWeight', new T3.Float32BufferAttribute(poids, 4)); }
    return o;
  }

  /* ---------- La matière : douce, avec un liseré de lumière sur les bords ---------- */
  function doux(m, force = .2){ const av = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if(av) av(s, r); s.fragmentShader = s.fragmentShader.replace('#include <output_fragment>', `{ float bord = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.); outgoingLight += diffuseColor.rgb * pow(bord, 2.6) * ${force.toFixed(3)} + vec3(.05, .055, .07) * pow(bord, 3.); }\n#include <output_fragment>`); }; return m; }
  const MAT = doux(new T3.MeshLambertMaterial({ vertexColors:true, side:T3.DoubleSide }));

  /* ---------- Le visage ---------- */
  const HUMEURS = { neutre:{ s:.35, b:0, o:1 }, content:{ s:1, b:.25, o:1 }, ravi:{ s:1.4, b:.6, o:1, rire:1 }, stress:{ s:-.45, b:.7, o:1.1, incl:-.7, goutte:1 }, fache:{ s:-.9, b:-.7, o:.85, incl:1 }, surpris:{ s:0, b:1.1, o:1.2, ouvert:.8 }, triste:{ s:-1, b:.4, o:.9, incl:-.9 } };
  function dessinerVisage(v){
    const g = v.g, h = HUMEURS[v.humeur] || HUMEURS.neutre, t = v.t, peau = new T3.Color(t.peau), mix = (c, u) => '#' + peau.clone().lerp(new T3.Color(c), u).getHexString(); g.clearRect(0, 0, 256, 256); g.lineCap = g.lineJoin = 'round';
    const trait = mix(0x4A2430, .62), joue = mix(0xF0705A, .55);
    for(const s of [-1, 1]){ const x = 128 + s * 72, r = g.createRadialGradient(x, 164, 2, x, 164, 25); r.addColorStop(0, joue + 'B0'); r.addColorStop(.55, joue + '66'); r.addColorStop(1, joue + '00'); g.fillStyle = r; g.fillRect(x - 27, 137, 54, 54); }
    const dx = (v.regard || 0) * 7, ferme = v.clin > 0;
    for(const s of [-1, 1]){
      const x = 128 + s * 45, y = 124;
      if(ferme || h.rire){ g.strokeStyle = '#2A2730'; g.lineWidth = 6.5; g.beginPath(); if(h.rire && !ferme) g.arc(x, y + 8, 13, 1.12 * PI, 1.88 * PI); else g.arc(x, y - 6, 13, .16 * PI, .84 * PI); g.stroke(); }
      else { g.fillStyle = '#2A2730'; g.beginPath(); g.ellipse(x + dx, y, 11.5, 16 * h.o, 0, 0, 2 * PI); g.fill(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(x + dx + 4, y - 6, 4.2, 5, 0, 0, 2 * PI); g.fill(); g.globalAlpha = .55; g.beginPath(); g.arc(x + dx - 4, y + 6.5, 2.2, 0, 2 * PI); g.fill(); g.globalAlpha = 1; }
      if(t.cils){ g.strokeStyle = '#2A2730'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x + s * 11, y - 8); g.lineTo(x + s * 20, y - 15); g.moveTo(x + s * 13, y - 1); g.lineTo(x + s * 22, y - 5); g.stroke(); }
      g.strokeStyle = '#' + new T3.Color(CHEVEUX[t.cheveux][0]).lerp(new T3.Color(0x33262A), .3).getHexString(); g.lineWidth = t.cils ? 6.5 : 9.5; const by = 88 - h.b * 9, i = (h.incl || 0) * 9; g.beginPath(); g.moveTo(x - s * 15, by + i); g.quadraticCurveTo(x + s * 2, by - 7 + i * .2, x + s * 17, by + 2 - i * .55); g.stroke();
    }
    const my = 191, o = Math.max(h.ouvert || 0, v.parole > 0 ? .2 + .5 * Math.abs(Math.sin(v.parole * 10)) : h.rire ? .55 : 0);
    if(o > .05){ g.fillStyle = '#8A3440'; g.beginPath(); if(h.rire){ g.moveTo(106, my - 7); g.quadraticCurveTo(128, my - 3, 150, my - 7); g.quadraticCurveTo(146, my + 21, 128, my + 21); g.quadraticCurveTo(110, my + 21, 106, my - 7); } else g.ellipse(128, my, 14, 4 + 13 * o, 0, 0, 2 * PI); g.fill(); g.save(); g.clip(); g.fillStyle = '#F08A8A'; g.beginPath(); g.ellipse(128, my + 15 * o + 6, 12, 8, 0, 0, 2 * PI); g.fill(); g.restore(); }
    else { g.strokeStyle = trait; g.lineWidth = 6; g.beginPath(); g.moveTo(112, my - h.s * 5); g.quadraticCurveTo(128, my + h.s * 9, 144, my - h.s * 5); g.stroke(); }
    if(h.goutte){ g.fillStyle = '#9AD3F2'; g.beginPath(); g.moveTo(214, 66); g.quadraticCurveTo(228, 88, 214, 93); g.quadraticCurveTo(200, 88, 214, 66); g.fill(); }
    v.tex.needsUpdate = true;
  }

  /* ---------- Tirer quelqu'un au hasard, les métiers ---------- */
  const COUPES_H = ['court', 'court', 'meche', 'meche', 'epi', 'ras', 'boucle', 'chauve', 'afro', 'long'], COUPES_F = ['long', 'long', 'carre', 'carre', 'chignon', 'queue', 'boucle', 'afro'];
  function traits(o = {}){
    const corps = o.corps || piocher(['h', 'f']), f = corps === 'f', age = o.age ?? piocher(['adulte', 'adulte', 'adulte', 'jeune', 'vieux']);
    const t = { corps, age, peau:piocher(PEAUX), cheveux:age === 'vieux' ? 4 : Math.floor(Math.random() * 4), coupe:piocher((f ? COUPES_F : COUPES_H).filter(c => c !== 'afro' || Math.random() < .4)), lunettes:Math.random() < (age === 'vieux' ? .6 : .26), barbe:!f && age !== 'jeune' && Math.random() < .32, boucles:f && Math.random() < .4,
      tenue:piocher(f ? ['pull', 'chemise', 'robe', 'veste', 'tshirt', 'manteau', 'sweat', 'raye'] : ['tshirt', 'pull', 'chemise', 'veste', 'costume', 'sweat', 'manteau', 'raye']), haut:piocher(HAUTS), dessous:piocher([0xF4F1EA, 0xDCE6EE, 0xF3DDB5, 0x46566E]), bas:piocher(PANTALONS), jambes:piocher(f ? ['pantalon', 'pantalon', 'jupe'] : ['pantalon', 'pantalon', 'pantalon', 'short']),
      chaussures:piocher([0x3A4152, 0xF0EDE6, 0x8A6648, 0xD2685A]), taille:hasard(f ? .94 : .98, f ? 1.02 : 1.08), largeur:hasard(.95, 1.14), chapeau:Math.random() < .12 ? piocher(['casquette', 'bonnet', 'casque']) : null, sac:piocher([null, 'dos', 'bandouliere', 'valise', 'valise']), couleurSac:piocher(BAGAGES) };
    if(PEAUX.indexOf(t.peau) > 2 && t.cheveux > 1 && t.cheveux < 4) t.cheveux = Math.floor(Math.random() * 2);
    return Object.assign(t, o);
  }
  const METIERS = {
    police:{ tenue:'uniforme', haut:0x3E5C8A, bas:0x323D4E, jambes:'pantalon', chapeau:'police', couleurChapeau:0x34507C, chaussures:0x2F3746, sac:null, badge:0xEBC254 }, surete:{ tenue:'gilet', haut:0xDCE6EE, gilet:0xEBD34C, bas:0x3D4D6B, jambes:'pantalon', chapeau:null, chaussures:0x2F3746, sac:null },
    guichet:{ tenue:'costume', haut:0x3F7AA8, cravate:0xEB9A4C, bas:0x34526F, jambes:'pantalon', chapeau:null, chaussures:0x2F3746, sac:null }, douane:{ tenue:'uniforme', haut:0x4C8078, bas:0x31504C, jambes:'pantalon', chapeau:'casquette', couleurChapeau:0x3C6A64, chaussures:0x2F3746, sac:null, badge:0xEBC254 },
    piste:{ tenue:'gilet', haut:0x46566E, gilet:0xF28F3F, bas:0x46566E, jambes:'pantalon', chapeau:'casque', couleurChapeau:0xEBC254, chaussures:0x5A4334, sac:null }, commerce:{ tenue:'tablier', haut:0xF4F1EA, tablier:0x5B8A68, bas:0x3D4D6B, jambes:'pantalon', chapeau:null, chaussures:0x2F3746, sac:null },
  };

  /* ---------- Les poses : elles tournent les os ; les mêmes servent de près et pour la foule ---------- */
  const COTES = [['G', 1], ['D', -1]];
  function osNeufs(){ const B = OS.map(o => { const b = new T3.Bone(); b.name = o[0]; return b; }); OS.forEach((o, i) => { const p = o[1]; if(p == null) return; B[p].add(B[i]); B[i].position.set(o[2] - OS[p][2], o[3] - OS[p][3], o[4] - OS[p][4]); B[i].userData.y = B[i].position.y; }); return B; }
  // m : la marche (0 à 1), ph : où on en est du pas, r : la respiration ; valise : on tire une valise de la main droite
  function pose(B, nom, m, ph, r, valise){
    const J = n => B[IX[n]], w = Math.sin(ph), c = Math.cos(ph), assis = nom === 'assis' || nom === 'assisTel', tel = nom === 'tel' || nom === 'assisTel';
    for(const [n, s] of COTES){
      const a = s * w, b = s * c;
      J('cuisse' + n).rotation.set(assis ? -1.5 : -.62 * a * m, 0, assis ? s * .06 : 0); J('genou' + n).rotation.x = assis ? 1.45 : m * (.16 + .85 * Math.max(0, b)); J('pied' + n).rotation.x = assis ? .05 : m * (.22 * a - .12 * Math.max(0, b));
      J('epaule' + n).rotation.set(assis ? -.62 : .6 * a * m, 0, s * (-.03 + .025 * r + .06 * m)); J('coude' + n).rotation.set(assis ? -.75 : -.12 - .55 * m, 0, 0); J('main' + n).rotation.set(0, 0, 0);
    }
    J('bassin').position.y = B[IX.bassin].userData.y + (assis ? -.13 : -.012 * m + .03 * m * Math.abs(c)); J('bassin').rotation.set(assis ? -.06 : .02 * m, .12 * w * m, .035 * w * m); J('torse').rotation.set(assis ? .08 : .05 * m, -.2 * w * m, -.03 * w * m); J('torse').scale.set(1 + .008 * r, 1 + .006 * r, 1 + .02 * r); J('tete').rotation.set(-.03 * m, .08 * w * m, 0);
    if(nom === 'attente'){ const k = Math.sin(ph); J('bassin').rotation.z = .045 * k; J('torse').rotation.z = -.05 * k; J('tete').rotation.set(0, .32 * Math.sin(ph * 2), .03 * k); J('cuisseG').rotation.z = -.05 * k; J('cuisseD').rotation.z = -.05 * k; }
    if(tel){ J('epauleD').rotation.set(-.75, 0, .22); J('coudeD').rotation.set(-1.35, 0, .32); J('tete').rotation.set(.32 + .03 * Math.sin(ph), .06 * Math.sin(ph), 0); }
    const va = J('valise'); va.rotation.set(0, 0, 0); va.position.set(OS[IX.valise][2], 0, OS[IX.valise][4]);
    if(valise && !assis){ J('epauleD').rotation.set(.34 + .05 * w * m, 0, -.24); J('coudeD').rotation.set(-.1, 0, 0); va.rotation.x = -.5 * m; va.position.set(-.35, 0, -.13 - .3 * m); }
  }
  const GESTES = {
    salut:{ d:1.8, f:(J, u, k) => { J('epauleD').rotation.set(-.2 * k, 0, -2.45 * k); J('coudeD').rotation.set(0, 0, (-.35 + .45 * Math.sin(u * 26)) * k); J('tete').rotation.z = .1 * k; } }, donner:{ d:1.5, f:(J, u, k) => { J('epauleD').rotation.set(-1.25 * k, 0, 0); J('coudeD').rotation.set(-.35 * k, 0, 0); J('torse').rotation.x = .1 * k; } },
    hausser:{ d:1.6, f:(J, u, k) => { for(const [n, s] of COTES){ J('epaule' + n).rotation.set(-.35 * k, 0, s * .5 * k); J('coude' + n).rotation.set(-1.3 * k, 0, s * .7 * k); } J('tete').rotation.z = .2 * k; } }, joie:{ d:1.7, f:(J, u, k, B) => { for(const [n, s] of COTES){ J('epaule' + n).rotation.set(0, 0, s * (2.5 + .2 * Math.sin(u * 30)) * k); J('coude' + n).rotation.set(-.3 * k, 0, 0); } J('bassin').position.y += .1 * Math.abs(Math.sin(u * 12)) * k; } },
    montre:{ d:2.4, f:(J, u, k) => { J('epauleG').rotation.set(-.8 * k, 0, -.1 * k); J('coudeG').rotation.set(-1.2 * k, 0, -.75 * k); J('tete').rotation.set(.35 * k, .25 * k, 0); } }, telephone:{ d:4, f:(J, u, k) => { J('epauleD').rotation.set(-.75 * k, 0, .22 * k); J('coudeD').rotation.set(-1.35 * k, 0, .32 * k); J('tete').rotation.x = .32 * k; } },
    bras:{ d:1e9, f:(J, u, k, B, t) => { const q = lisse(Math.min(1, t * 2.4)); for(const [n, s] of COTES){ J('epaule' + n).rotation.set(0, 0, s * 1.32 * q); J('coude' + n).rotation.set(0, 0, 0); } } }, non:{ d:1.4, f:(J, u, k) => { J('tete').rotation.y = .4 * Math.sin(u * 19) * k; } }, oui:{ d:1.2, f:(J, u, k) => { J('tete').rotation.x = .22 * Math.sin(u * 17) * k; } },
  };

  /* ---------- De près ---------- */
  function creer(t){
    t = Object.assign({ corps:'h', peau:PEAUX[1], cheveux:1, coupe:'court', tenue:'pull', haut:HAUTS[1], bas:PANTALONS[0], jambes:'pantalon', taille:1, largeur:1 }, t); Q = opts.finesse || 1; t.cils = t.corps === 'f';
    const g = new T3.Group(), B = osNeufs(), m = new T3.SkinnedMesh(geometrie(t), MAT), corps = new T3.Group(); corps.add(B[0]); corps.add(m); g.add(corps); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; corps.updateMatrixWorld(true); m.bind(new T3.Skeleton(B)); corps.scale.set(t.taille * (t.largeur || 1), t.taille, t.taille * (t.largeur || 1));
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const tex = new T3.CanvasTexture(cv); tex.anisotropy = 4;
    const vis = new T3.Mesh(surface(TETE, { a0:-1.02, a1:1.02, y0:.028, y1:.318, off:.0022, na:20, ny:14 }), doux(new T3.MeshLambertMaterial({ map:tex, transparent:true, polygonOffset:true, polygonOffsetFactor:-2 }))); vis.receiveShadow = true; B[IX.tete].add(vis);
    const v = { g:cv.getContext('2d'), tex, t, humeur:'neutre', clin:0, prochain:hasard(1, 4), parole:0, regard:0 }; dessinerVisage(v);
    g.userData.p = { B, t, v, corps, vis, phase:Math.random() * 6, marche:0, geste:null, tg:0, souffle:Math.random() * 6, but:null, pose:'attente', cap:null }; g.userData.traits = t; animer(g); return g;
  }
  function animer(g){ const p = g.userData.p, B = p.B, r = Math.sin(p.souffle) * .5 + .5; pose(B, p.marche > .02 ? 'marche' : p.pose, p.marche, p.marche > .02 ? p.phase : p.souffle * .45, r, p.t.sac === 'valise'); if(p.geste){ const G = GESTES[p.geste], u = Math.min(1, p.tg / G.d), k = Math.sin(Math.min(1, u * 4, (1 - u) * 4) * PI / 2); G.f(n => B[IX[n]], u, k, B, p.tg); } if(p.tourne) B[IX.tete].rotation.y += p.tourne; }
  const vire = (g, but, k) => { let d = but - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, k); };
  function maj(g, dt){
    const p = g.userData.p, v = p.v; p.souffle += dt * 1.8;
    if(p.but){ const b = p.but; b.t += dt; const u = clamp(b.t / b.d, 0, 1); g.position.x = lerp(b.x0, b.x1, u); g.position.z = lerp(b.z0, b.z1, u); const vit = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / b.d; if(b.cap !== false && vit > .01) vire(g, Math.atan2(b.x1 - b.x0, b.z1 - b.z0), dt * 9); p.marche = Math.min(1, p.marche + dt * 7); p.phase += dt * clamp(vit / .5, .5, 3.2) * PI; if(u >= 1){ p.but = null; if(b.fin) b.fin(); } }
    else { p.marche = Math.max(0, p.marche - dt * 7); if(p.cap != null) vire(g, p.cap, dt * 8); }
    if(p.geste){ p.tg += dt; if(p.tg >= GESTES[p.geste].d) p.geste = null; }
    let red = false; v.prochain -= dt; if(v.clin > 0){ v.clin -= dt; if(v.clin <= 0) red = true; } else if(v.prochain <= 0){ v.clin = .13; v.prochain = hasard(1.6, 5); red = true; }
    if(v.parole > 0){ v.parole = Math.max(0, v.parole - dt); v.tp = (v.tp || 0) + dt; if(v.tp > .07 || !v.parole){ v.tp = 0; red = true; } }
    if(red) dessinerVisage(v); animer(g);
  }
  const humeur = (g, h) => { const v = g.userData.p.v; if(v.humeur !== h){ v.humeur = h; dessinerVisage(v); } }, geste = (g, k) => { const p = g.userData.p; p.geste = k; p.tg = 0; }, parler = (g, d = 1.6) => { g.userData.p.v.parole = d; }, regarder = (g, r) => { const v = g.userData.p.v; v.regard = r; dessinerVisage(v); };
  function marcher(g, x0, z0, x1, z1, duree, fin, cap){ g.position.x = x0; g.position.z = z0; g.userData.p.but = { x0, z0, x1, z1, d:duree, t:0, fin, cap }; }
  function jeter(g){ if(!g) return; if(g.parent) g.parent.remove(g); g.traverse(o => { if(o.geometry) o.geometry.dispose(); if(o.skeleton) o.skeleton.dispose(); if(o.material && o.material.map){ o.material.map.dispose(); o.material.dispose(); } }); }

  /* ---------- De loin : la foule ----------
     Chaque modèle (une silhouette, une coupe, une tenue, un bagage) est un maillage instancié ; les couleurs changent à chaque personne.
     Les poses sont calculées une fois avec le même squelette, puis lues dans une texture par la carte graphique. */
  const CLIPS = { marche:16, valise:16, attente:12, tel:8, assis:6, assisTel:6 };
  let POSES = null;
  function texturePoses(){
    if(POSES) return POSES; const B = osNeufs(), S = new T3.Group(); S.add(B[0]); S.updateMatrixWorld(true); const inv = B.map(b => b.matrixWorld.clone().invert()), debuts = {}, D = [], M = new T3.Matrix4(); let n = 0;
    for(const [nom, k] of Object.entries(CLIPS)){ debuts[nom] = n; for(let i = 0; i < k; i++, n++){ const u = i / k * 2 * PI, va = nom === 'valise'; pose(B, va ? 'marche' : nom, va || nom === 'marche' ? 1 : 0, u, Math.sin(u) * .5 + .5, va || nom === 'attente' || nom === 'tel'); S.updateMatrixWorld(true); B.forEach((b, j) => { M.multiplyMatrices(b.matrixWorld, inv[j]); const e = M.elements; D.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]); }); } }
    const tex = new T3.DataTexture(new Float32Array(D), NOS * 3, n, T3.RGBAFormat, T3.FloatType); tex.minFilter = tex.magFilter = T3.NearestFilter; tex.needsUpdate = true; return POSES = { tex, debuts };
  }
  const ENTETE = `attribute vec4 aOs; attribute vec4 iAnim; attribute vec3 iHaut; attribute vec3 iBas; attribute vec3 iPeau; attribute vec3 iChev; attribute vec3 iSac; uniform sampler2D uPoses;
    mat4 osA(float b, float f){ int x = int(b + .5) * 3, y = int(f + .5); vec4 r0 = texelFetch(uPoses, ivec2(x, y), 0), r1 = texelFetch(uPoses, ivec2(x + 1, y), 0), r2 = texelFetch(uPoses, ivec2(x + 2, y), 0); return mat4(r0.x, r1.x, r2.x, 0., r0.y, r1.y, r2.y, 0., r0.z, r1.z, r2.z, 0., r0.w, r1.w, r2.w, 1.); }
    mat4 osDe(){ float f = fract(iAnim.z) * iAnim.y, f0 = floor(f), u = f - f0, a = iAnim.x + mod(f0, iAnim.y), b = iAnim.x + mod(f0 + 1., iAnim.y); mat4 A = osA(aOs.x, a) * aOs.z + osA(aOs.y, a) * (1. - aOs.z), C = osA(aOs.x, b) * aOs.z + osA(aOs.y, b) * (1. - aOs.z); return A * (1. - u) + C * u; }\n`;
  function matiereFoule(m, couleurs){ m.onBeforeCompile = s => { s.uniforms.uPoses = { value:texturePoses().tex }; s.vertexShader = ENTETE + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n mat4 osM = osDe(); transformed = (osM * vec4(transformed, 1.)).xyz;');
    if(couleurs) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = mat3(osDe()) * objectNormal;').replace('#include <color_vertex>', `#include <color_vertex>\n { float z = aOs.w; if(z > .5){ vec3 c = z < 1.5 ? iHaut : z < 2.5 ? iBas : z < 3.5 ? iPeau : z < 4.5 ? iChev : iSac; float k = color.r; c = k <= 1. ? c * k : mix(c, vec3(1.), min(1., k - 1.)); vColor = c * color.g; } }`); }; return couleurs ? doux(m, .16) : m; }
  const MODELES = [['h', 'court', 'pull', 'pantalon', 'dos'], ['f', 'long', 'manteau', 'pantalon', 'valise'], ['h', 'meche', 'veste', 'pantalon', 'valise'], ['f', 'carre', 'robe', 'pantalon', 'bandouliere'], ['h', 'chauve', 'chemise', 'pantalon', 'valise', { barbe:true }], ['f', 'queue', 'sweat', 'pantalon', 'dos'], ['h', 'ras', 'costume', 'pantalon', 'valise'], ['f', 'afro', 'raye', 'pantalon', 'bandouliere'], ['h', 'epi', 'tshirt', 'short', null, { chapeau:'casquette' }], ['f', 'chignon', 'chemise', 'jupe', 'valise', { lunettes:true }], ['h', 'boucle', 'sweat', 'pantalon', null, { chapeau:'casque' }], ['f', 'long', 'tshirt', 'pantalon', null, { lunettes:true }]];
  function foule(o = {}){
    const parModele = o.parModele || 40, groupe = new T3.Group(), P = texturePoses(), L = [], mat = matiereFoule(new T3.MeshLambertMaterial({ vertexColors:true, side:T3.DoubleSide }), true), prof = matiereFoule(new T3.MeshDepthMaterial({ depthPacking:T3.RGBADepthPacking }), false);
    const M = new T3.Matrix4(), q = new T3.Quaternion(), e = new T3.Euler(), pos = new T3.Vector3(), ech = new T3.Vector3(), c = new T3.Color();
    for(const [corps, coupe, tenue, jambes, sac, plus] of o.modeles || MODELES){
      Q = o.finesse || .42; const g = geometrie(Object.assign({ corps, coupe, tenue, jambes, sac, yeux:true, peau:0, cheveux:0, haut:0, bas:0, chaussures:piocher([0x3A4152, 0xF0EDE6, 0x8A6648]) }, plus), true); Q = 1;
      const m = new T3.InstancedMesh(g, mat, parModele); m.customDepthMaterial = prof; m.castShadow = o.ombres !== false; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(T3.DynamicDrawUsage);
      const at = (nom, n) => { const a = new T3.InstancedBufferAttribute(new Float32Array(parModele * n), n); g.setAttribute(nom, a); return a; }; const A = { anim:at('iAnim', 4), haut:at('iHaut', 3), bas:at('iBas', 3), peau:at('iPeau', 3), chev:at('iChev', 3), sac:at('iSac', 3) }; A.anim.setUsage(T3.DynamicDrawUsage);
      groupe.add(m); L.push({ m, A, n:0, sac });
    }
    const alea = i => { let t = Math.imul(i + 1, 2654435761) >>> 0; return k => { t = Math.imul(t ^ t >>> 15, 1 | t) + 0x6D2B79F5 >>> 0; return t % k; }; };
    return { groupe, triangles:L.reduce((s, x) => s + x.m.geometry.index.count / 3, 0) / L.length, modeles:L.length,
      debut(){ for(const x of L) x.n = 0; },
      // id : la personne (toujours le même modèle et les mêmes couleurs) ; pose : marche, attente, tel, assis, assisTel ; phase en tours
      placer(id, x, y, z, cap, taille, pose, phase, couleurs, modele){
        const R = alea(id), h0 = R(L.length); let X = L[modele ?? h0]; if(X.n >= parModele && modele == null) X = L.find(q => q.n < parModele) || X; if(X.n >= parModele) return false; const i = X.n++; q.setFromEuler(e.set(0, cap, 0)); const l = taille * (.95 + R(20) / 100), h = taille * (.94 + R(16) / 100); M.compose(pos.set(x, y, z), q, ech.set(l, h, l)); X.m.setMatrixAt(i, M);
        const nom = pose === 'marche' && X.sac === 'valise' ? 'valise' : pose; X.A.anim.setXYZW(i, P.debuts[nom], CLIPS[nom], phase, 0);
        const met = (a, v) => { c.set(v); a.setXYZ(i, c.r, c.g, c.b); }, C = couleurs || {}, pe = R(PEAUX.length), ch = pe > 2 ? R(2) : R(5); met(X.A.haut, C.haut ?? HAUTS[R(HAUTS.length)]); met(X.A.bas, C.bas ?? PANTALONS[R(PANTALONS.length)]); met(X.A.peau, PEAUX[pe]); met(X.A.chev, CHEVEUX[ch][0]); met(X.A.sac, BAGAGES[R(BAGAGES.length)]); return true;
      },
      fin(){ for(const x of L){ x.m.count = x.n; x.m.instanceMatrix.needsUpdate = true; for(const a of Object.values(x.A)) a.needsUpdate = true; } } };
  }

  return { creer, traits, maj, marcher, humeur, geste, parler, regarder, jeter, foule, forme, surface, point, tuyau, boite, boule, anneau, doux, PEAUX, CHEVEUX, HAUTS, PANTALONS, BAGAGES, METIERS, HUMEURS, GESTES, TETE, TORSES, fonce, pale, finesse:v => { Q = v; } };
};
