/* Escale : le mobilier du terminal (v265), en style maquette. Aucun moteur ici, seulement des listes de formes.
   ESCALE_MEUBLES(M, o) → { module(type, niv, cw, cd), petit(type, e) }
   Une construction rend { p, pl, gens, txt } autour du centre de sa case (−z vers les pistes, +z vers la ville) :
     p     les pièces { f, d, p, r, s, c, v } (v : une vitre, dessinée transparente)
     pl    les places des voyageurs { x, z, cap, pose, y } : assis sur un siège, debout devant une vitrine…
     gens  le personnel { x, z, cap, m } (m : police, surete, guichet, douane, commerce)
     txt   les panneaux écrits { x, y, z, l, h, t, fond, coul, cap }
   Les mesures sont en « e » (une personne fait environ 2,15 e) ; o.e donne la taille d'un e en mètres. */
window.ESCALE_MEUBLES = (M, o) => {
  'use strict';
  const PI = Math.PI, e = o.e;
  const C = { blanc:0xF6F2EA, creme:0xEFE6D3, bois:0xCFA277, boisC:0xE3C39B, boisF:0x9A6B48, nuit:0x3E4F6E, bleu:0x5F90C9, bleuC:0xA9CBE8, corail:0xE5806B, miel:0xEBC15A, sauge:0x9DBB97, vert:0x5F9E76, feuille:0x6FAE6C, feuilleC:0x8FC57F, gris:0xA3AEBB, grisC:0xDCE2E8, sombre:0x434D61, verre:0xCFE9F4, metal:0xBCC6D1, noir:0x323A4A, rouge:0xD9605A, terre:0xC98A66, rose:0xEDBFB4, violet:0x9B87C4, or:0xDDB65A };
  const VALISES = [C.corail, C.bleu, C.miel, C.vert, C.nuit, C.violet];
  const num = c => typeof c === 'number' ? c : parseInt(String(c).replace('#', ''), 16);
  const mel = (a, b, u) => { let r = 0; for(const k of [16, 8, 0]) r |= Math.round((a >> k & 255) * (1 - u) + (b >> k & 255) * u) << k; return r; }, clair = (c, u = .5) => mel(c, 0xFFFFFF, u), fonce = (c, u = .25) => mel(c, 0x20283A, u);
  let L = [];
  /* ---------- Les briques (tout en e, y = le bas de la pièce) ---------- */
  const B = (w, h, d, x, y, z, c, q = {}) => { L.push({ f:'boite', d:[w * e, h * e, d * e, q.b === 0 ? 0 : (q.b != null ? q.b * e : undefined)], p:[x * e, (y + h / 2) * e, z * e], r:q.r, c, v:q.v }); };
  const Y = (r, h, x, y, z, c, q = {}) => { L.push({ f:'cyl', d:[(q.r2 ?? r) * e, r * e, h * e, q.n], p:[x * e, (y + h / 2) * e, z * e], r:q.r, s:q.s, c, v:q.v }); };
  const S = (r, x, y, z, c, s) => { L.push({ f:'boule', d:[r * e], p:[x * e, y * e, z * e], s, c }); };
  const T = (R, r, x, y, z, c, rot, arc) => { L.push({ f:'tore', d:[R * e, r * e, arc], p:[x * e, y * e, z * e], r:rot, c }); };
  const bouge = (dx, dz, a, f) => { const garde = L; L = []; f(); const co = Math.cos(a), si = Math.sin(a), l = L; L = garde; for(const q of l){ const [x, y, z] = q.p; q.p = [x * co + z * si + dx * e, y, -x * si + z * co + dz * e]; const r = q.r || [0, 0, 0]; q.r = [r[0], r[1] + a, r[2]]; L.push(q); } };

  /* ---------- Les petites choses qui font vivre un lieu ---------- */
  const plante = (x, z, s = 1, k = 0) => {
    Y(.3 * s, .55 * s, x, 0, z, k % 2 ? C.blanc : C.terre, { r2:.38 * s }); Y(.33 * s, .05 * s, x, .52 * s, z, 0x7A5B48);
    if(k % 3 === 1){ for(let i = 0; i < 7; i++){ const a = i * .9; L.push({ f:'cone', d:[.13 * s * e, 1.25 * s * e, 6], p:[(x + Math.cos(a) * .2 * s) * e, 1.1 * s * e, (z + Math.sin(a) * .2 * s) * e], r:[Math.sin(a) * .42, 0, -Math.cos(a) * .42], c:i % 2 ? C.feuille : C.feuilleC }); } }
    else { S(.42 * s, x, 1.0 * s, z, C.feuille); S(.32 * s, x + .22 * s, 1.3 * s, z + .1 * s, C.feuilleC); S(.3 * s, x - .22 * s, 1.28 * s, z - .08 * s, 0x62A266); S(.22 * s, x + .02 * s, 1.55 * s, z - .05 * s, C.feuilleC); }
  };
  const jardiniere = (w, x, z, a = 0) => bouge(x, z, a, () => { B(w, .5, .42, 0, 0, 0, C.boisC); const n = Math.max(2, Math.round(w / .42)); for(let i = 0; i < n; i++) S(.2 + (i % 3) * .035, -w / 2 + (i + .5) * w / n, .6 + (i % 2) * .08, (i % 2 ? .05 : -.05), [C.feuille, C.feuilleC, 0x62A266][i % 3]); });
  const poubelle = (x, z) => { Y(.24, .78, x, 0, z, C.grisC, { r2:.28 }); Y(.29, .1, x, .76, z, C.vert); Y(.13, .02, x, .86, z, C.noir); };
  const poteau = (x, z) => { Y(.17, .06, x, 0, z, C.metal); Y(.04, .92, x, .04, z, C.metal); S(.065, x, .97, z, C.miel); };
  const sangle = (x1, x2, z, c) => B(Math.abs(x2 - x1), .1, .025, (x1 + x2) / 2, .8, z, c, { b:0 });
  const ecran = (x, z, a = 0, c = C.nuit) => bouge(x, z, a, () => { Y(.32, .07, 0, 0, 0, C.metal); Y(.05, 1.5, 0, .05, 0, C.metal); B(1.7, 1.02, .12, 0, 1.45, 0, c); B(1.54, .16, .03, 0, 2.22, .065, C.miel, { b:0 }); for(let i = 0; i < 4; i++){ B(.75, .075, .03, -.34, 2.06 - i * .14, .065, 0xEAF3FA, { b:0 }); B(.3, .075, .03, .52, 2.06 - i * .14, .065, i === 1 ? C.corail : 0x8FD3A6, { b:0 }); } });
  const valise = (x, y, z, c, a = 0, s = 1) => bouge(x, z, a, () => { B(.46 * s, .66 * s, .28 * s, 0, y, 0, c); B(.07 * s, .56 * s, .02, -.11 * s, y + .05 * s, .145 * s, fonce(c, .14), { b:0 }); B(.07 * s, .56 * s, .02, .11 * s, y + .05 * s, .145 * s, fonce(c, .14), { b:0 }); B(.18 * s, .05 * s, .05 * s, 0, y + .67 * s, 0, C.noir); });
  const couchee = (x, y, z, c, a = 0, s = 1) => bouge(x, z, a, () => { B(.68 * s, .28 * s, .46 * s, 0, y, 0, c); B(.035, .285 * s, .47 * s, 0, y, 0, fonce(c, .2), { b:0 }); B(.16 * s, .05, .06, 0, y + .1 * s, .25 * s, C.noir); });
  const tapis = (w, d, c, x = 0, z = 0) => { B(w, .035, d, x, 0, z, c, { b:.015 }); B(w - .5, .02, d - .5, x, .03, z, clair(c, .16), { b:0 }); };
  const table = (x, z, c = C.boisC, h = .84, r = .52) => { Y(.27, .045, x, 0, z, C.sombre); Y(.05, h, x, 0, z, C.sombre); Y(r, .07, x, h, z, c); };
  const chaise = (x, z, a, c, tab) => { bouge(x, z, a, () => { B(.5, .09, .48, 0, .46, 0, c); B(.48, .5, .07, 0, .62, -.23, c, { r:[-.12, 0, 0] }); for(const i of [-1, 1]) for(const j of [-1, 1]) Y(.026, .47, i * .19, 0, j * .18, C.boisF, { n:6 }); }); if(tab) tab.push({ x, z, cap:a, pose:'assis', y:.55 }); };
  const tabouret = (x, z, a, c, tab, h = .78) => { Y(.17, .04, x, 0, z, C.metal); Y(.035, h, x, 0, z, C.metal); Y(.2, .09, x, h, z, c); if(tab) tab.push({ x, z, cap:a, pose:'assis', y:h + .09 }); };
  const canape = (x, z, a, w, c, tab, n) => { bouge(x, z, a, () => { B(w, .32, .82, 0, .1, 0, c); B(w, .62, .24, 0, .26, -.34, fonce(c, .08)); for(const s of [-1, 1]) B(.2, .5, .84, s * (w / 2 - .1), .1, 0, fonce(c, .08)); n = n || Math.max(1, Math.round((w - .4) / .72)); for(let i = 0; i < n; i++) B((w - .46) / n - .03, .16, .56, -(w - .46) / 2 + (i + .5) * (w - .46) / n, .4, .08, clair(c, .12)); for(const s of [-1, 1]) for(const j of [-1, 1]) Y(.035, .12, s * (w / 2 - .14), 0, j * .3, C.boisF, { n:6 }); }); if(tab){ const m = Math.max(1, Math.round((w - .4) / .72)); for(let i = 0; i < m; i++){ const u = -(w - .46) / 2 + (i + .5) * (w - .46) / m; tab.push({ x:x + u * Math.cos(a) + .12 * Math.sin(a), z:z - u * Math.sin(a) + .12 * Math.cos(a), cap:a, pose:'assis', y:.56 }); } } };
  // une rangée de sièges d'aéroport (assise et dossier rembourrés, accoudoirs, piètement)
  const rangee = (x, z, a, n, c, tab) => { const p = .72; bouge(x, z, a, () => { B(n * p, .07, .09, 0, .3, -.02, C.metal); for(const s of [-1, 1]){ Y(.035, .32, s * (n * p / 2 - .3), 0, 0, C.metal, { n:6 }); B(.09, .04, .62, s * (n * p / 2 - .3), 0, 0, C.metal); } for(let i = 0; i < n; i++){ const u = (i - (n - 1) / 2) * p; B(.62, .13, .58, u, .42, .04, c); B(.62, .58, .11, u, .56, -.28, clair(c, .1), { r:[-.16, 0, 0] }); } for(let i = 0; i <= n; i++){ const u = (i - n / 2) * p; B(.05, .04, .42, u, .76, .02, C.metal); Y(.02, .4, u, .38, .06, C.metal, { n:5 }); } }); if(tab) for(let i = 0; i < n; i++){ const u = (i - (n - 1) / 2) * p; tab.push({ x:x + u * Math.cos(a) + .06 * Math.sin(a), z:z - u * Math.sin(a) + .06 * Math.cos(a), cap:a, pose:'assis', y:.55 }); } };
  const tasse = (x, y, z, c = C.blanc) => { Y(.1, .015, x, y, z, clair(c)); Y(.055, .09, x, y + .015, z, c, { r2:.07 }); };
  const assiette = (x, y, z, c) => { Y(.17, .02, x, y, z, 0xFFFFFF); S(.085, x, y + .035, z, c, [1, .5, 1]); };
  const comptoir = (x, z, w, c, top = C.boisC, h = 1.02, d = .72) => { B(w, h, d, x, 0, z, c); B(w - .16, h - .3, .03, x, .14, z + d / 2, clair(c, .22), { b:0 }); B(w + .12, .09, d + .14, x, h, z, top); };
  const caisse = (x, y, z) => { B(.34, .06, .26, x, y, z, C.noir); B(.36, .28, .04, x, y + .1, z - .04, C.noir, { r:[-.3, 0, 0] }); B(.3, .21, .02, x, y + .135, z - .012, 0x9FD6EE, { r:[-.3, 0, 0], b:0 }); };
  const suspension = (x, y, z, c) => { S(.17, x, y, z, 0xFFEFC2); T(.17, .02, x, y + .02, z, c, [PI / 2, 0, 0]); };
  // les murs d'une boutique : un muret, de vraies vitres, un cadre fin ; ouv : les côtés avec une entrée au milieu
  const vitrines = (w, d, c, ouv = ['+z'], h = 1.9, larg = .34, bas = .42) => {
    const cote = (cx, cz, lg, ax, ouvert) => { const se = ouvert ? lg * (1 - larg) / 2 : lg; for(const q of ouvert ? [-(lg - se) / 2, (lg - se) / 2] : [0]){ const x = ax ? cx + q : cx, z = ax ? cz : cz + q, g = (a, b) => ax ? [a, b] : [b, a]; const [w1, d1] = g(se, .16), [w2, d2] = g(se - .1, .03), [w3, d3] = g(se, .09);
      B(w1, bas, d1, x, 0, z, c); if(h > bas + .3){ B(w2, h - bas, d2, x, bas, z, C.verre, { v:1, b:0 }); B(w3, .08, d3, x, h, z, C.blanc); for(const s of [-1, 1]) B(.09, h - bas + .04, .09, ax ? x + s * (se / 2 - .045) : x, bas, ax ? z : z + s * (se / 2 - .045), C.blanc); } else B(ax ? se + .06 : .24, .07, ax ? .24 : se + .06, x, bas, z, C.boisC); } };
    cote(0, d / 2, w, true, ouv.includes('+z')); cote(0, -d / 2, w, true, ouv.includes('-z')); cote(w / 2, 0, d, false, ouv.includes('+x')); cote(-w / 2, 0, d, false, ouv.includes('-x'));
  };
  // un store rayé au-dessus d'un comptoir ou d'une entrée
  const store = (x, y, z, w, c, a = 0) => bouge(x, z, a, () => { const n = Math.max(4, Math.round(w / .42)) | 1; for(let i = 0; i < n; i++) B(w / n - .004, .06, .8, -w / 2 + (i + .5) * w / n, y, .2, i % 2 ? 0xFFFFFF : c, { r:[.38, 0, 0], b:.02 }); });
  const etagere = (x, z, w, h, a, objets) => bouge(x, z, a, () => { B(w, h, .08, 0, 0, -.2, C.creme); for(const s of [-1, 1]) B(.07, h, .46, s * (w / 2 - .035), 0, 0, C.boisC); const n = Math.max(2, Math.floor(h / .52)); for(let k = 0; k < n; k++){ const y = .08 + k * (h - .1) / n; B(w - .1, .05, .44, 0, y, 0, C.boisC); const m = Math.floor((w - .2) / .26); for(let i = 0; i < m; i++) objets(-w / 2 + .1 + (i + .5) * (w - .2) / m, y + .05, .02, i + k * 3); } B(w, .06, .48, 0, h, 0, C.boisC); });
  // un gondole basse, avec des produits des deux côtés
  const ilot = (x, z, w, c, objets, a = 0) => bouge(x, z, a, () => { B(w, .62, .72, 0, 0, 0, c); B(w + .1, .07, .82, 0, .62, 0, C.boisC); const m = Math.floor(w / .3); for(let i = 0; i < m; i++) objets(-w / 2 + (i + .5) * w / m, .69, (i % 2 ? .13 : -.13), i); });
  const boites = P => (x, y, z, i) => B(.17, .18 + (i % 3) * .05, .17, x, y, z, P[i % P.length]), bouteilles = P => (x, y, z, i) => { Y(.055, .22, x, y, z, P[i % P.length], { n:7 }); Y(.022, .1, x, y + .21, z, P[i % P.length], { n:6 }); }, livres = P => (x, y, z, i) => B(.05 + (i % 2) * .03, .26, .2, x, y, z, P[i % P.length], { b:.01, r:[0, 0, i % 5 === 4 ? .2 : 0] });
  const debout = (tab, ...P) => { for(const [x, z, cap, pose] of P) tab.push({ x, z, cap, pose:pose || 'attente', y:0 }); };

  /* ---------- Les files d'attente devant les comptoirs ---------- */
  const files = (type, cd, c) => { const px = o.FILE_PAS_X / e, pz = o.FILE_PAS_Z / e, xm = 2.6 * px, b = o.baseFile(type, cd) / e; for(let r = 1; r <= o.FILE_RANGEES; r++){ const z = b + (r - .5) * pz, g = r % 2 === 0, der = r === o.FILE_RANGEES, x1 = der ? -xm : g ? -xm + px * 1.1 : -xm, x2 = der ? xm : g ? xm : xm - px * 1.1; poteau(x1, z); poteau((x1 + x2) / 2, z); poteau(x2, z); sangle(x1, x2, z, c); } poteau(-xm, b - .5 * pz); poteau(xm, b - .5 * pz); };

  /* ---------- Les constructions ---------- */
  function module(type, niv, cw, cd){
    L = []; const W = cw * .95 / e, D = cd * .95 / e, w0 = cw * .86 / e, Mo = M.MODULES[type], coul = num(Mo.coul), pl = [], gens = [], txt = [];
    const enseigne = (z, t = Mo.nom, fond = Mo.coul, y = 2.35, l = Math.min(W * .62, 4.4)) => { B(l + .16, .62, .16, 0, y, z, clair(num(fond), .1)); for(const s of [-1, 1]) Y(.03, y - 1.9, s * l * .38, 1.95, z, C.metal, { n:5 }); txt.push({ x:0, y:y + .31, z, l, h:.52, t:`${Mo.ico} ${t}`, fond, coul:'#FFFFFF', ep:.09 }); };
    const vendeur = (x, z, cap = 0, m = 'commerce') => gens.push({ x, z, cap, m });
    switch(type){
      case 'comptoir': {
        const n = Math.max(2, Math.floor(w0 / 4) + 1), zC = -cd * .3 / e + .2, pas = Math.min(W / n, 3.1);
        for(let k = 0; k < n; k++){ const x = (k - (n - 1) / 2) * pas;
          B(1.5, 1.0, .72, x - .25, 0, zC, C.blanc); B(1.3, .62, .03, x - .25, .2, zC + .365, k % 2 ? C.miel : C.bleu, { b:0 }); B(1.62, .08, .86, x - .25, 1.0, zC, C.boisC); caisse(x - .5, 1.08, zC - .1);
          // la balance et le petit tapis des bagages
          B(.78, .34, 1.7, x + .95, 0, zC - .35, C.metal); B(.62, .03, 1.62, x + .95, .34, zC - .35, C.sombre, { b:0 }); if(k % 2 === 0) couchee(x + .95, .37, zC + .05, VALISES[(k * 2 + 1) % 6], PI / 2, .9); else valise(x + .95, .37, zC - .2, VALISES[k % 6], .2, .95);
          Y(.035, 1.5, x - 1.05, 0, zC - .15, C.metal, { n:6 }); B(.62, .42, .07, x - 1.05, 1.5, zC - .15, C.nuit); txt.push({ x:x - 1.05, y:1.71, z:zC - .15, l:.5, h:.3, t:String(k + 1).padStart(2, '0'), fond:'#3E4F6E', coul:'#FFE08A', ep:.045 });
          vendeur(x - .35, zC - 1.02, 0, 'guichet'); }
        // le grand tapis derrière, avec ses valises
        const zT = zC - 2.0; B(W, .42, .95, 0, 0, zT, C.grisC); B(W - .1, .03, .74, 0, .42, zT, C.sombre, { b:0 }); for(let i = 0; i < Math.floor(W / 1.15); i++) couchee(-W / 2 + .8 + i * 1.15, .45, zT, VALISES[(i * 5 + 2) % 6], i % 3 === 1 ? .3 : 0, .95);
        files('comptoir', cd, C.bleu); plante(-W / 2 + .4, D / 2 - .5, 1.05, 1); poubelle(W / 2 - .4, D / 2 - .4);
        // une borne d'enregistrement
        for(const s of [0, .95]){ const x = -W / 2 + .45, z = zC + 1.3 + s; B(.5, 1.05, .36, x, 0, z, C.blanc); B(.46, .5, .07, x, 1.02, z - .02, C.nuit, { r:[-.35, 0, 0] }); B(.38, .38, .02, x, 1.08, z + .03, 0xA8DDF2, { r:[-.35, 0, 0], b:0 }); } break;
      }
      case 'securite': {
        const zS = -cd * .2 / e, voies = Math.min(3, niv + 1), pas = Math.min(W / voies, 4.6);
        for(let k = 0; k < voies; k++){ const x = (k - (voies - 1) / 2) * pas - .3;
          // le portique
          for(const s of [-1, 1]) { B(.2, 2.3, .52, x + s * .66, 0, zS, C.blanc); B(.05, 1.9, .06, x + s * .55, .2, zS + .24, 0x8FD3A6, { b:0 }); } B(1.52, .26, .52, x, 2.3, zS, C.violet); Y(.07, .1, x, 2.56, zS, 0x8FD3A6); B(1.0, .03, 1.7, x, 0, zS, C.sombre, { b:0 });
          // le scanner, ses rouleaux et ses bacs
          const xs = x + 1.75; B(.86, .46, 4.3, xs, 0, zS, C.grisC); B(.68, .03, 4.2, xs, .46, zS, C.sombre, { b:0 }); B(1.06, 1.05, 1.35, xs, .46, zS, C.violet); B(.8, .56, .02, xs, .5, zS + .685, C.noir, { b:0 }); B(.8, .56, .02, xs, .5, zS - .685, C.noir, { b:0 }); B(.5, .34, .05, xs - .1, 1.52, zS - .1, C.nuit, { r:[-.3, 0, 0] });
          for(const [dz, c] of [[1.75, C.corail], [1.15, C.bleu], [-1.2, C.miel], [-1.8, C.vert]]){ B(.58, .13, .44, xs, .49, zS + dz, 0xB9C7D6); B(.38, .16, .26, xs, .58, zS + dz, c); }
          vendeur(x - 1.15, zS - .75, .35, 'surete'); vendeur(xs + .95, zS - .3, -PI / 2, 'surete'); }
        for(const s of [-1, 1]){ B(.14, .42, D * .5, s * W / 2, 0, zS - .3, C.violet); B(.03, 1.2, D * .5 - .1, s * W / 2, .42, zS - .3, C.verre, { v:1, b:0 }); B(.08, .07, D * .5, s * W / 2, 1.62, zS - .3, C.blanc); }
        files('securite', cd, C.violet); break;
      }
      case 'passeports': {
        const zS = -cd * .2 / e, nb = Math.min(4, 1 + niv), pas = Math.min(W / nb, 2.9);
        for(let k = 0; k < nb; k++){ const x = (k - (nb - 1) / 2) * pas; B(1.7, .92, 1.5, x, 0, zS - .3, C.nuit); B(1.5, .6, .03, x, .16, zS + .455, clair(C.nuit, .22), { b:0 }); B(1.84, .07, .5, x, .92, zS + .34, C.boisC); for(const s of [-1, 1]) B(.07, 1.2, .07, x + s * .8, .92, zS + .1, C.blanc); B(1.55, 1.05, .03, x, 1.08, zS + .1, C.verre, { v:1, b:0 }); B(.03, 1.05, 1.1, x - .8, 1.02, zS - .45, C.verre, { v:1, b:0 }); B(.03, 1.05, 1.1, x + .8, 1.02, zS - .45, C.verre, { v:1, b:0 }); B(1.9, .12, .5, x, 2.12, zS + .1, C.nuit); Y(.09, .1, x, 2.24, zS + .1, k % 2 ? 0x8FD3A6 : 0x8FD3A6); caisse(x + .35, .99, zS + .3); txt.push({ x, y:1.98, z:zS + .12, l:.9, h:.24, t:k ? 'Tous passeports' : 'UE · Schengen', fond:'#3E4F6E', coul:'#FFE08A', ep:.03 }); vendeur(x, zS - .55, 0, 'police'); }
        files('passeports', cd, C.nuit); plante(W / 2 - .4, D / 2 - .5, 1, 0); break;
      }
      case 'douane': {
        for(const [s, c, t] of [[-1, C.vert, 'Rien à déclarer'], [1, C.rouge, 'À déclarer']]){ const x = s * W * .25; B(W * .42, .035, D * .92, x, 0, 0, clair(c, .62), { b:.015 }); for(let i = 0; i < 4; i++) L.push({ f:'cone', d:[.24 * e, .5 * e, 3], p:[x * e, .045 * e, (-D * .32 + i * D * .2) * e], r:[PI / 2, 0, 0], s:[1, 1, .06], c:clair(c, .25) });
          for(const q of [-1, 1]) Y(.05, 2.2, x + q * W * .17, 0, -D * .4, C.metal, { n:7 }); B(W * .36, .5, .12, x, 2.1, -D * .4, c); txt.push({ x, y:2.35, z:-D * .4, l:W * .33, h:.4, t, fond:s < 0 ? '#5F9E76' : '#D9605A', coul:'#FFFFFF', ep:.07 }); }
        B(.16, .8, D * .7, 0, 0, 0, C.grisC); jardiniere(D * .6, 0, 0, PI / 2);
        const x = W * .25; B(2.0, .82, .95, x, 0, .3, C.grisC); B(2.1, .07, 1.05, x, .82, .3, C.metal); bouge(x - .2, .3, .1, () => { B(.9, .22, .6, 0, .89, 0, C.corail); B(.8, .06, .5, 0, 1.06, 0, C.creme); B(.9, .62, .1, 0, 1.06, -.33, C.corail, { r:[-.25, 0, 0] }); B(.24, .1, .2, -.2, 1.1, .05, C.bleu); B(.2, .09, .24, .15, 1.1, 0, C.miel); });
        vendeur(x, -.75, 0, 'douane'); vendeur(-W * .25 - 1.1, .6, PI / 2, 'douane'); caisse(x + .75, .89, .2); debout(pl, [x, 1.35, PI, 'attente'], [-W * .25, -.5, 0, 'attente']); break;
      }
      case 'tapis': {
        const r = Math.min(W, D) * .22, l = Math.max(.6, W * .24), anneau = (rr, h, y, c) => { Y(rr, h, -l, y, 0, c, { n:26 }); Y(rr, h, l, y, 0, c, { n:26 }); B(l * 2, h, rr * 2, 0, y, 0, c, { b:0 }); };
        anneau(r + .62, .44, 0, C.grisC); anneau(r + .54, .03, .44, C.sombre); anneau(r - .02, .56, .02, C.blanc); anneau(r - .14, .05, .56, C.boisC); for(const x of [-l, 0, l]) plante(x, 0, .8, x ? 0 : 1);
        const P = 2 * PI * (r + .26) + 4 * l; let k = 0; for(let d = 0; d < P; d += 1.0){ let x, z, a; const q = PI * (r + .26), R = r + .26; if(d < 2 * l){ x = -l + d; z = R; a = 0; } else if(d < 2 * l + q){ a = (d - 2 * l) / R; x = l + Math.sin(a) * R; z = Math.cos(a) * R; } else if(d < 4 * l + q){ x = l - (d - 2 * l - q); z = -R; a = PI; } else { a = PI + (d - 4 * l - q) / R; x = -l + Math.sin(a) * R; z = Math.cos(a) * R; } if(k % 5 !== 3) (k % 2 ? couchee : valise)(x, .47, z, VALISES[(k * 7 + 1) % 6], a + (k % 3) * .15, .86); k++; }
        ecran(0, -D / 2 + .5, 0, C.nuit); for(let i = 0; i < 4; i++) bouge(W / 2 - .5, -D / 2 + .7 + i * .34, 0, () => { B(.62, .07, .9, 0, .2, 0, C.metal); B(.62, .5, .05, 0, .3, -.4, C.metal); B(.66, .07, .07, 0, .92, -.46, C.corail); });
        for(let i = 0; i < 6; i++){ const a = i / 6 * 2 * PI + .3; pl.push({ x:Math.sign(Math.cos(a)) * l * .6 + Math.cos(a) * (r + 1.2), z:Math.sin(a) * (r + 1.15), cap:Math.atan2(-Math.cos(a), -Math.sin(a)), pose:'attente', y:0 }); } break;
      }
      case 'salle': {
        tapis(W * .98, D * .96, 0x8FA6C4); const n = Math.max(3, Math.floor((W - 1.2) / .72)), rg = Math.max(2, Math.floor((D - .6) / 2.35)); for(let r = 0; r < rg; r++){ const z = (r - (rg - 1) / 2) * 2.35; rangee(0, z - .36, PI, n, r % 2 ? C.bleu : 0x4F7DB4, pl); rangee(0, z + .36, 0, n, r % 2 ? C.bleu : 0x4F7DB4, pl); }
        plante(-W / 2 + .38, -D / 2 + .42, .95, 1); plante(W / 2 - .38, D / 2 - .42, .95, 0); poubelle(W / 2 - .35, -D / 2 + .4); ecran(-W / 2 + .75, D / 2 - .35, PI, C.nuit); Y(.18, 1.05, W / 2 - .35, 0, 0, C.blanc); B(.3, .24, .06, W / 2 - .35, 1.0, 0, 0x8FD3A6); break;
      }
      case 'toilettes': {
        const w = W * .9, d = D * .82; B(w, .05, d, 0, 0, 0, 0xD6E6EC, { b:0 }); vitrines(w, d, 0x8FB3C4, ['+z'], .9, .3, .9);
        const n = Math.max(3, Math.floor(w / 1.25)); for(let i = 0; i < n; i++){ const x = -w / 2 + (i + .5) * w / n; B(.06, 1.35, 1.35, x - w / n / 2, 0, -d / 2 + .72, C.blanc); B(w / n - .16, 1.2, .06, x, .1, -d / 2 + 1.38, i % 2 ? C.rose : C.bleuC, i % 3 === 1 ? { r:[0, .5, 0] } : {}); B(.36, .3, .5, x, 0, -d / 2 + .52, 0xFFFFFF); B(.4, .38, .18, x, .28, -d / 2 + .24, 0xFFFFFF); Y(.17, .05, x, .3, -d / 2 + .58, C.grisC); }
        const m = Math.max(2, Math.floor(d / 1.7)); for(const s of [-1, 1]){ const x = s * (w / 2 - .36); B(.5, .1, m * .85, x, .74, .55, C.boisC); for(let i = 0; i < m; i++){ const z = .55 + (i - (m - 1) / 2) * .82; Y(.18, .08, x, .8, z, 0xFFFFFF); Y(.025, .2, x + s * .16, .84, z, C.metal, { n:6 }); L.push({ f:'cyl', d:[.24 * e, .24 * e, .03 * e, 18], p:[(x + s * .27) * e, 1.3 * e, z * e], r:[0, 0, PI / 2], c:0xDDF1F8 }); debout(pl, [x - s * .62, z, s * PI / 2]); } }
        enseigne(d / 2, 'Toilettes', '#4F8096'); plante(w / 2 - .1, d / 2 + .45, .75, 0); break;
      }
      case 'jeux': {
        const w = W * .94, d = D * .9; B(w, .07, d, 0, 0, 0, 0xBFE3F0); const K = [C.corail, C.miel, 0x8FD3A6, C.violet, C.bleuC]; for(let i = 0; i < 5; i++) for(let j = 0; j < 4; j++) if((i + j) % 2) B(w / 5 - .06, .03, d / 4 - .06, -w / 2 + (i + .5) * w / 5, .06, -d / 2 + (j + .5) * d / 4, clair(K[(i * 2 + j) % 5], .5), { b:0 });
        for(let i = 0; i < 12; i++){ const a = i / 12, pe = 2 * (w + d), q = a * pe; let x, z; if(q < w){ x = -w / 2 + q; z = -d / 2; } else if(q < w + d){ x = w / 2; z = -d / 2 + q - w; } else if(q < 2 * w + d){ x = w / 2 - (q - w - d); z = d / 2; if(Math.abs(x) < w * .18) continue; } else { x = -w / 2; z = d / 2 - (q - 2 * w - d); } Y(.11, .7, x, 0, z, K[i % 5]); S(.15, x, .76, z, K[(i + 2) % 5]); }
        // la cabane et son toboggan, la piscine à balles, les cubes, le cheval à bascule
        const cx = -w * .24, cz = -d * .18; for(const i of [-1, 1]) for(const j of [-1, 1]) Y(.08, 2.2, cx + i * .6, 0, cz + j * .6, C.boisC); B(1.45, .1, 1.45, cx, 1.05, cz, C.boisC); L.push({ f:'cone', d:[1.2 * e, .85 * e, 4], p:[cx * e, 2.62 * e, cz * e], r:[0, PI / 4, 0], c:C.corail }); B(.7, .08, 2.1, cx + 1.45, .52, cz, C.miel, { r:[0, PI / 2, 0] }); L[L.length - 1].r = [0, 0, -.5]; L[L.length - 1].d = [2.05 * e, .09 * e, .66 * e]; for(let i = 0; i < 4; i++) B(.6, .05, .08, cx, .2 + i * .24, cz + .74, C.boisF);
        const px = w * .24, pz = d * .2; Y(1.05, .42, px, .05, pz, C.bleu, { n:24 }); Y(.94, .05, px, .4, pz, clair(C.bleu, .4), { n:24 }); for(let i = 0; i < 26; i++){ const a = i * 2.4, r = .85 * Math.sqrt(i / 26); S(.14, px + Math.cos(a) * r, .48 + (i % 3) * .04, pz + Math.sin(a) * r, K[i % 5]); }
        B(.5, .5, .5, w * .3, .07, -d * .28, C.miel, { r:[0, .3, 0] }); B(.5, .5, .5, w * .3 - .55, .07, -d * .25, 0x8FD3A6, { r:[0, -.2, 0] }); B(.46, .46, .46, w * .3 - .25, .57, -d * .27, C.corail, { r:[0, .1, 0] }); S(.34, -w * .1, .4, d * .3, C.corail);
        debout(pl, [px + 1.4, pz, -PI / 2], [0, d / 2 + .5, PI], [cx + 2.6, cz + .3, PI / 2], [-w * .25, d * .25, .4]); enseigne(d / 2, 'Espace enfants', '#E5806B'); break;
      }
      case 'salon': {
        tapis(W * .98, D * .96, 0x6F6A8C); vitrines(W, D, C.nuit, ['+z'], 1.9); enseigne(D / 2, 'Salon VIP', '#3E4F6E');
        for(const [x, z, a] of [[-W * .24, -.1, PI / 2], [W * .02, -.1, -PI / 2], [-W * .11, D * .27, PI]]) canape(x, z, a, a === PI ? 2.0 : 1.7, 0x7E7AA8, pl); Y(.5, .32, -W * .11, .05, -.1, C.or, { n:20 }); tasse(-W * .11 + .15, .38, -.05, C.blanc); plante(-W / 2 + .5, D / 2 - .55, .95, 1);
        comptoir(W * .22, -D * .3, W * .42, C.nuit, C.or, 1.08); for(let i = 0; i < 3; i++) tabouret(W * .22 + (i - 1) * .8, -D * .3 + .8, PI, C.or, pl, .72); etagere(W * .22, -D / 2 + .34, W * .42, 1.05, 0, bouteilles([C.vert, C.or, C.corail, C.violet])); vendeur(W * .22, -D * .3 - .75); suspension(-W * .11, 2.0, -.1, C.or); for(const i of [0, 1, 2]) Y(.05, .16, W * .22 - .5 + i * .25, 1.17, -D * .3, 0xE9F5FA, { r2:.07 }); break;
      }
      case 'plantes': { for(const [x, z, s, k] of [[-W * .28, -D * .2, 1.5, 0], [0, -D * .26, 1.9, 1], [W * .28, -D * .2, 1.5, 0]]) plante(x, z, s, k); jardiniere(W * .7, 0, D * .02); canape(0, D * .28, 0, 2.6, C.sauge, pl); break; }
      case 'fontaine': {
        const r = Math.min(W, D) * .3; Y(r + .1, .5, 0, 0, 0, C.grisC, { n:28 }); Y(r + .16, .09, 0, .48, 0, C.blanc, { n:28 }); Y(r - .08, .05, 0, .5, 0, 0x8FCDE8, { n:28 }); Y(.28, 1.0, 0, .3, 0, C.blanc, { r2:.18 }); Y(.42, .16, 0, 1.25, 0, C.blanc, { r2:.95, n:22 }); Y(.86, .04, 0, 1.38, 0, 0x8FCDE8, { n:22 }); Y(.12, .6, 0, 1.35, 0, C.blanc); Y(.2, .12, 0, 1.9, 0, C.blanc, { r2:.48 }); S(.16, 0, 2.15, 0, 0xBFE6F5); for(let i = 0; i < 8; i++){ const a = i / 8 * 2 * PI; S(.07, Math.cos(a) * .98, .95, Math.sin(a) * .98, 0xCDEBF7, [1, 3.6, 1]); S(.1, Math.cos(a) * 1.05, .57, Math.sin(a) * 1.05, 0xE4F5FB, [1.4, .4, 1.4]); }
        for(let i = 0; i < 4; i++){ const a = i * PI / 2 + PI / 4, R = r + .95; bouge(Math.sin(a) * R, Math.cos(a) * R, a, () => { B(1.5, .1, .5, 0, .42, 0, C.boisC); for(const s of [-1, 1]) B(.12, .42, .42, s * .55, 0, 0, C.sombre); }); for(const u of [-.35, .35]) pl.push({ x:Math.sin(a) * R + u * Math.cos(a), z:Math.cos(a) * R - u * Math.sin(a), cap:a, pose:'assis', y:.52 }); } break;
      }
      default: catalogue();
    }
    /* ---------- Les restaurants, cafés, bars, boutiques, services et décorations ---------- */
    function catalogue(){
      const g = Mo.gen || (type === 'boutique' ? 'shop' : type), fd = Mo.coul;
      if(['resto', 'cafe', 'bar', 'restaurant'].includes(g)){
        const SOL = { fastfood:0xF0D9A0, pizzeria:0xD9A982, brasserie:0xA98265, sushi:0x5B6178, gastro:0xEDE6D8, coffeeshop:0xC79C78, boulangerie:0xF1DFC1, salonthe:0xDDE8E0, bar_jus:0xF6E6BE, pub:0x9A7353, bar_cocktail:0x6E5C8C, bar_vin:0x8C5B64, cafe:0xCDA98A, restaurant:0xD8B48F }[type] || 0xD8B48F;
        tapis(W * .98, D * .96, SOL); vitrines(W, D, clair(coul, .12), ['+z', '-x'], .5, .36, .5); for(const s of [-1, 1]) jardiniere(W * .26, s * W * .34, -D / 2);
        const zC = -D * .33, bar = g === 'bar'; comptoir(W * .08, zC, W * .62, clair(coul, .18), C.boisC, 1.02); vendeur(W * .08 - W * .16, zC - .72, 0, 'commerce'); if(W > 8.5) vendeur(W * .08 + W * .16, zC - .72, .3, 'commerce'); caisse(W * .08 - W * .24, 1.11, zC);
        // l'ardoise du menu, au-dessus du comptoir
        for(const s of [-1, 1]) Y(.03, 1.0, W * .08 + s * W * .22, 1.1, zC - .3, C.metal, { n:5 }); B(W * .52, .5, .08, W * .08, 2.05, zC - .3, C.noir); txt.push({ x:W * .08, y:2.3, z:zC - .3, l:W * .48, h:.42, t:`${Mo.ico} ${Mo.nom}`, fond:'#323A4A', coul:'#FFE9B8', ep:.05 });
        const top = 1.11, X0 = W * .08;
        if(bar){ etagere(X0, -D / 2 + .3, W * .56, 1.05, 0, bouteilles(type === 'bar_vin' ? [0x7C3A46, 0x5B2F3A, 0x6F8A5A] : type === 'bar_jus' ? [0xF0A04B, 0x8FC57F, C.corail, C.miel] : [C.vert, C.or, C.corail, C.violet, C.bleu])); for(let i = 0; i < 5; i++) tabouret(X0 + (i - 2) * W * .13, zC + .78, PI, [C.corail, C.miel, C.bleu][i % 3], pl, .72); for(const i of [-1, 0, 1]) suspension(X0 + i * W * .18, 1.85, zC, C.or);
          for(let i = 0; i < 3; i++){ const x = (i - 1) * W * .3, z = D * .22; table(x, z, C.boisC, 1.02, .42); tasse(x - .12, 1.09, z, [C.corail, C.miel, C.blanc][i]); tabouret(x - .68, z, PI / 2, C.miel, pl, .72); tabouret(x + .68, z, -PI / 2, C.corail, pl, .72); }
          if(type === 'pub' || type === 'bar_vin') for(let i = 0; i < 3; i++){ const x = W / 2 - .5, z = -.2 + i * .8; Y(.34, .8, x, 0, z, C.boisF, { r2:.34 }); T(.35, .035, x, .2, z, C.sombre, [PI / 2, 0, 0]); T(.35, .035, x, .6, z, C.sombre, [PI / 2, 0, 0]); }
          if(type === 'bar_jus') for(let i = 0; i < 9; i++) S(.12, X0 - 1 + (i % 5) * .24, top + .1 + (i > 4 ? .16 : 0), zC + .05, [0xF0A04B, 0x8FC57F, C.corail][i % 3]); return; }
        // la machine à café, la vitrine à gâteaux, les plats
        B(.62, .5, .46, X0 + W * .22, top, zC - .06, C.metal); B(.5, .12, .05, X0 + W * .22, top + .3, zC + .18, C.corail, { b:0 }); for(const i of [0, 1, 2]) tasse(X0 + W * .22 - .2 + i * .2, top + .5, zC - .06);
        const gat = { boulangerie:[0xD9A05B, 0xE8C083, 0xB97B42], pizzeria:[0xE8B04B, C.corail], sushi:[C.corail, 0xFFFFFF, 0x7CB07A], fastfood:[0xD9A05B, 0xC8504A, 0x8FC57F] }[type] || [0xE8B7AE, 0xD9A05B, 0xA86C4A, 0xF6E6BE]; B(1.5, .06, .5, X0, top, zC, C.blanc); for(let i = 0; i < 8; i++) S(.1, X0 - .6 + (i % 4) * .4, top + .12, zC + (i > 3 ? .13 : -.13), gat[i % gat.length], [1.2, .75, 1]); B(1.56, .42, .56, X0, top + .02, zC, C.verre, { v:1, b:0 });
        if(type === 'pizzeria'){ S(.85, W / 2 - .95, .55, zC, 0xE0B08A, [1, .95, 1]); L.push({ f:'cyl', d:[.3 * e, .3 * e, .2 * e, 18], p:[(W / 2 - .95) * e, .6 * e, (zC + .78) * e], r:[PI / 2, 0, 0], c:0x5B3A30 }); S(.16, W / 2 - .95, .55, zC + .8, 0xF29B4B); Y(.16, .9, W / 2 - .95, 1.2, zC, C.terre); }
        if(type === 'sushi'){ B(W * .62, .85, .7, 0, 0, D * .02, C.noir); B(W * .6, .04, .5, 0, .85, D * .02, 0xE9EEF2, { b:0 }); for(let i = 0; i < 9; i++) assiette(-W * .28 + i * W * .07, .89, D * .02, gat[i % 3]); for(let i = 0; i < 6; i++) tabouret(-W * .26 + i * W * .105, D * .02 + .75, PI, C.corail, pl, .5); }
        const T1 = { pizzeria:0xE0675A, gastro:0xFFFFFF, sushi:C.boisC, restaurant:0xFBF6EC, salonthe:0xF7EFE0 }[type] ?? C.boisC, CH = { restaurant:C.corail, pizzeria:C.vert, gastro:0x8C7BA8, fastfood:C.rouge, coffeeshop:C.sauge, salonthe:C.rose, boulangerie:C.miel, brasserie:C.boisF, cafe:C.sauge }[type] || C.sauge, li = type === 'sushi' ? [D * .32] : [-D * .02, D * .29], nx = type === 'gastro' ? 2 : 3; let k = 0;
        for(const z of li) for(let i = 0; i < nx; i++){ const x = (i - (nx - 1) / 2) * W * (nx === 2 ? .46 : .31) - (z < 0 ? .1 : 0); table(x, z, T1); if(type === 'pizzeria') B(.6, .01, .2, x, .915, z, 0xFFFFFF, { b:0 }); if(k % 2) tasse(x - .2, .91, z + .1); else assiette(x + .15, .91, z, gat[k % gat.length]); if(type === 'gastro' || type === 'salonthe'){ Y(.04, .16, x, .91, z - .12, C.blanc); S(.075, x, 1.12, z - .12, C.corail); } chaise(x - .78, z, PI / 2, CH, pl); chaise(x + .78, z, -PI / 2, CH, pl); if(g === 'restaurant' && W > 8.5){ chaise(x, z - .78, 0, CH, pl); chaise(x, z + .78, PI, CH, pl); } k++; }
        if(type === 'gastro') for(const x of [-W * .23, W * .23]) suspension(x, 2.05, D * .13, C.or); debout(pl, [X0 - W * .1, zC + .95, PI], [X0 + W * .12, zC + .95, PI, 'tel']); return;
      }
      if(g === 'shop'){
        const w = W, d = D * .96; tapis(w * .98, d * .98, clair(coul, .68)); vitrines(w, d, clair(coul, .1), ['+z'], 1.9); enseigne(d / 2 + .02, Mo.nom, fd); store(0, 2.05, d / 2 + .25, w * .36, coul);
        comptoir(w * .3, d * .12, 1.6, clair(coul, .2), C.boisC, .98); caisse(w * .3 - .4, 1.07, d * .12); vendeur(w * .3, d * .12 - .8); debout(pl, [w * .3, d * .12 + .9, PI]);
        const mur = (P, h = 1.1) => { etagere(-w * .16, -d / 2 + .38, w * .6, h, 0, P); for(let i = 0; i < Math.floor(w * .6 / .3); i++) P(-w * .16 - w * .3 + .15 + i * .3, h + .06, -d / 2 + .38, i); etagere(-w / 2 + .4, -.1, d * .55, 1.6, PI / 2, P); }, face = (...X) => debout(pl, ...X);
        switch(type){
          case 'presse': mur(livres([C.corail, C.bleu, C.miel, C.blanc, C.vert])); for(const i of [0, 1]) bouge(-w * .08 + i * 1.5 - .5, d * .1, 0, () => { B(1.2, .5, .6, 0, 0, 0, C.boisC); for(let j = 0; j < 5; j++) B(.2, .3, .02, -.46 + j * .23, .52, .1, [C.corail, C.bleuC, C.miel, C.blanc, C.violet][(i + j) % 5], { r:[-.4, 0, 0], b:0 }); }); break;
          case 'souvenirs': mur(boites([C.miel, C.corail, C.bleu])); for(let i = 0; i < 4; i++){ const x = -w * .22 + (i % 2) * 1.25, z = d * .02 + Math.floor(i / 2) * 1.0; Y(.3, .55, x, 0, z, C.boisC); S(.26, x, .84, z, [0xB98A64, C.blanc, C.corail, C.miel][i]); S(.17, x, 1.18, z, [0xB98A64, C.blanc, C.corail, C.miel][i]); for(const s of [-1, 1]) S(.06, x + s * .13, 1.32, z, [0xA57850, C.grisC, C.rouge, C.or][i]); } break;
          case 'pharmacie': mur(boites([0xFFFFFF, C.sauge, C.bleuC])); B(.9, .28, .14, 0, 3.05, d / 2, 0x6CC389); B(.28, .9, .15, 0, 2.74, d / 2, 0x6CC389); ilot(-w * .1, d * .12, 1.6, 0xFFFFFF, bouteilles([0xFFFFFF, C.sauge])); break;
          case 'jouets': mur(boites([C.corail, C.miel, C.bleu, 0x8FD3A6, C.violet])); for(let i = 0; i < 6; i++) B(.44, .44, .44, -w * .24 + (i % 3) * .5, i > 2 ? .44 : 0, d * .08 + (i > 2 ? .04 : 0), [C.corail, C.miel, C.bleu, 0x8FD3A6, C.violet][i % 5], { r:[0, i * .12, 0] }); S(.42, w * .06, .42, d * .12, 0xB98A64); S(.3, w * .06, 1.0, d * .12, 0xC99C78); for(const s of [-1, 1]) S(.11, w * .06 + s * .22, 1.24, d * .12, 0xB98A64); break;
          case 'mode': mur((x, y, z, i) => B(.2, .1, .3, x, y, z, [C.corail, C.blanc, C.sauge, C.violet][i % 4])); for(let i = 0; i < 3; i++){ const x = -w * .28 + i * 1.15, z = d * .16, c = [0xC4637D, 0x5FA878, 0x46566E][i]; Y(.24, .04, x, 0, z, C.metal); Y(.03, .8, x, 0, z, C.metal, { n:6 }); Y(.24, .62, x, .72, z, c, { r2:.19 }); S(.2, x, 1.34, z, c, [1.15, .5, .8]); S(.12, x, 1.62, z, C.creme); } break;
          case 'parfumerie': mur(bouteilles([0xE8B7D0, C.or, 0xBFD9EA, C.violet])); for(const i of [0, 1]) ilot(-w * .12, -d * .06 + i * 1.35, 1.9, 0xFBF3F1, bouteilles([0xE8B7D0, C.or, 0xBFD9EA])); break;
          case 'spiritueux': mur(bouteilles([0x8A5A3C, 0x5F8A5E, C.or])); for(let i = 0; i < 3; i++) Y(.36, .85, -w * .24 + i * .85, 0, d * .12, C.boisF); break;
          case 'electronique': mur(boites([C.nuit, C.bleuC, C.blanc])); ilot(-w * .1, d * .12, 2.1, C.blanc, (x, y, z, i) => { B(.24, .16, .02, x, y + .02, z, C.noir, { r:[-.4, 0, 0], b:0 }); B(.2, .125, .02, x, y + .04, z + .015, [0x9FD6EE, 0xF2B7C6, 0xBFE3A8][i % 3], { r:[-.4, 0, 0], b:0 }); }); B(1.7, .95, .08, -w * .16, 1.95, -d / 2 + .3, C.noir); B(1.56, .82, .02, -w * .16, 2.01, -d / 2 + .35, 0x7FC4EA, { b:0 }); break;
          case 'bijouterie': mur(boites([C.nuit, C.or])); for(const i of [0, 1]){ const x = -w * .12, z = -d * .06 + i * 1.35; B(2.0, .72, .7, x, 0, z, C.nuit); B(1.9, .03, .6, x, .72, z, 0xF6F2EA, { b:0 }); for(let j = 0; j < 6; j++) T(.07, .018, x - .75 + j * .3, .8, z, C.or, [j % 2 ? 0 : PI / 2, 0, 0]); B(2.0, .3, .7, x, .74, z, C.verre, { v:1, b:0 }); } break;
          default: mur(boites([C.miel, C.bleu, C.vert, C.corail])); ilot(-w * .1, d * .12, 1.9, C.blanc, bouteilles([C.corail, C.miel, C.vert, C.violet]));
        }
        face([-w * .3, d * .3, -PI / 2], [-w * .05, -d * .22, PI], [w * .02, d * .32, PI, 'tel']); plante(w / 2 - .3, d / 2 + .4, .8, 0); plante(-w / 2 + .3, d / 2 + .4, .8, 1); return;
      }
      if(g === 'service'){
        tapis(W * .98, D * .96, clair(coul, .7)); vitrines(W, D, clair(coul, .1), ['+z'], 1.7, .4); enseigne(D / 2, Mo.nom, fd, 2.15);
        switch(type){
          case 'change': comptoir(0, -D * .2, W * .7, C.vert); for(const i of [-1, 0, 1]){ B(1.0, .55, .08, i * W * .24, 1.6, -D * .42, C.noir); for(let j = 0; j < 3; j++) B(.8, .08, .02, i * W * .24, 1.7 + j * .14, -D * .42 + .05, [0x8FD3A6, C.miel, 0x8FD3A6][j], { b:0 }); B(.8, .7, .03, i * W * .22, 1.1, -D * .2, C.verre, { v:1, b:0 }); vendeur(i * W * .22, -D * .2 - .75, 0, 'guichet'); debout(pl, [i * W * .22, -D * .2 + .9, PI]); } break;
          case 'voiture': comptoir(-W * .1, -D * .22, W * .55, C.bleu); vendeur(-W * .1, -D * .22 - .75, 0, 'guichet'); bouge(W * .16, D * .16, .5, () => { B(1.3, .38, 2.6, 0, .24, 0, C.corail); B(1.1, .36, 1.35, 0, .6, -.1, C.verre); B(1.12, .06, 1.1, 0, .94, -.12, C.corail); for(const s of [-1, 1]) for(const z of [-.8, .85]) Y(.26, .2, s * .62, .16, z, C.noir, { r:[0, 0, PI / 2] }); }); debout(pl, [-W * .2, D * .1, PI]); break;
          case 'douches': for(let i = 0; i < 4; i++){ const x = (i - 1.5) * W * .23; B(1.35, .08, 1.35, x, .04, -D * .16, 0xFFFFFF); B(.05, 1.7, 1.35, x - .67, .1, -D * .16, C.blanc); B(1.2, 1.5, .03, x, .15, -D * .16 + .66, C.verre, { v:1, b:0 }); Y(.02, 1.7, x, .1, -D * .16 - .55, C.metal, { n:5 }); Y(.13, .03, x, 1.72, -D * .16 - .42, C.metal); } B(W * .7, .1, .5, 0, .78, D * .24, C.boisC); for(const i of [-1, 0, 1]) Y(.18, .07, i * 1.1, .84, D * .24, 0xFFFFFF); break;
          case 'coworking': for(let i = 0; i < 4; i++){ const x = (i % 2 ? 1 : -1) * W * .22, z = -D * .18 + Math.floor(i / 2) * D * .36; B(1.9, .07, .85, x, .82, z, C.boisC); for(const s of [-1, 1]) for(const q of [-1, 1]) Y(.03, .82, x + s * .85, 0, z + q * .34, C.metal, { n:5 }); B(.42, .02, .3, x, .89, z, C.metal); B(.42, .28, .02, x, .91, z - .15, C.noir, { r:[-.25, 0, 0] }); chaise(x, z + .72, PI, C.sauge, pl); } plante(0, 0, 1.1, 1); break;
          case 'repos': for(let i = 0; i < 4; i++){ const x = (i - 1.5) * W * .23; for(let lv = 0; lv < 2; lv++){ B(1.35, .85, 2.2, x, .04 + lv * .92, -D * .14, lv ? 0xB3BBD0 : 0x8E97B8); B(1.12, .6, .03, x, .16 + lv * .92, -D * .14 + 1.1, C.noir, { b:0 }); B(1.05, .14, .08, x, .18 + lv * .92, -D * .14 + 1.1, C.creme); } } break;
          case 'spa': for(const i of [-1, 1]){ B(.85, .5, 2.0, i * W * .18, 0, -D * .12, C.boisC); B(.8, .16, 1.95, i * W * .18, .5, -D * .12, 0xFFFFFF); B(.5, .1, .3, i * W * .18, .66, -D * .12 - .75, C.sauge); } for(let i = 0; i < 4; i++) S(.16 - i * .025, W * .02, .1 + i * .15, D * .2, C.sombre, [1.3, .6, 1.2]); plante(-W * .38, -D * .32, 1.1, 1); plante(W * .38, D * .1, 1, 0); vendeur(0, -D * .1, .4); break;
          default: comptoir(0, -D * .2, W * .6, coul); vendeur(0, -D * .2 - .8);
        } return;
      }
      // les décorations
      B(W * .92, .1, D * .92, 0, 0, 0, clair(coul, .45));
      switch(type){
        case 'jardin': for(const [x, z, s] of [[-1, -1, 1], [1, -1, 1.2], [-1, 1, 1.15], [1, 1, .95]]){ const X = x * W * .24, Z = z * D * .24; Y(.75 * s, .28, X, .08, Z, C.boisC, { n:20 }); Y(.13 * s, 1.5 * s, X, .3, Z, C.boisF); S(.8 * s, X, 2.0 * s, Z, C.feuille); S(.58 * s, X + .45 * s, 2.45 * s, Z + .1, C.feuilleC); S(.55 * s, X - .42 * s, 2.35 * s, Z - .15, 0x62A266); } for(let i = 0; i < 14; i++) S(.12, (i % 7 - 3) * W * .12, .2, (i > 6 ? .22 : -.22), [C.corail, C.miel, C.rose, C.violet][i % 4]); B(1.8, .1, .5, 0, .45, D * .42, C.boisC); debout(pl, [0, 0, 0]); break;
        case 'murvegetal': B(W * .82, 2.9, .4, 0, .1, -D * .2, C.vert); for(let i = 0; i < 44; i++) S(.24 + (i % 3) * .05, -W * .37 + (i % 11) * W * .074, .4 + Math.floor(i / 11) * .72 + (i % 2) * .2, -D * .2 + (i % 2 ? .22 : -.22), [C.feuille, C.feuilleC, 0x62A266, 0xB4D88E, i % 7 === 0 ? C.rose : C.feuille][i % 5]); canape(0, D * .18, 0, 2.8, C.sauge, pl); break;
        case 'statue': B(1.6, .9, 1.6, 0, .1, 0, C.blanc); B(1.8, .12, 1.8, 0, 1.0, 0, C.grisC); T(.75, .2, 0, 2.0, 0, C.or, [0, .5, 0]); S(.36, 0, 2.0, 0, C.corail); debout(pl, [1.6, .8, -2.2], [-1.4, 1.2, 2.4, 'tel']); break;
        case 'piano': bouge(0, 0, .4, () => { B(1.75, .34, 1.9, 0, .72, 0, C.noir); B(1.7, .08, .4, 0, .86, 1.05, 0xFFFFFF); for(let i = 0; i < 9; i++) B(.08, .05, .22, -.7 + i * .175, .94, .97, C.noir, { b:0 }); B(1.7, .05, 1.8, -.35, 1.55, -.05, 0x4A5266, { r:[0, 0, .62] }); for(const [x, z] of [[-.7, .7], [.7, .7], [0, -.75]]) Y(.07, .72, x, 0, z, C.noir); B(1.1, .12, .42, 0, .48, 1.85, C.corail); for(const s of [-1, 1]) Y(.04, .48, s * .42, 0, 1.85, C.noir); }); pl.push({ x:1.85 * Math.sin(.4), z:1.85 * Math.cos(.4), cap:.4 + PI, pose:'assis', y:.6 }); break;
        case 'horloge': B(1.2, 3.2, 1.2, 0, .1, 0, C.boisC); B(1.45, .2, 1.45, 0, 3.3, 0, C.boisF); for(const a of [0, PI / 2, PI, -PI / 2]) bouge(0, 0, a, () => { L.push({ f:'cyl', d:[.5 * e, .5 * e, .06 * e, 22], p:[0, 2.6 * e, .62 * e], r:[PI / 2, 0, 0], c:0xFFFFFF }); B(.05, .34, .02, 0, 2.6, .66, C.noir, { b:0 }); B(.26, .05, .02, .12, 2.58, .66, C.noir, { b:0 }); }); L.push({ f:'cone', d:[1.05 * e, .7 * e, 4], p:[0, 3.85 * e, 0], r:[0, PI / 4, 0], c:C.corail }); break;
        case 'aquarium': B(W * .72, .5, D * .42, 0, .1, 0, C.boisC); B(W * .7, 1.75, D * .4, 0, .6, 0, 0x9FD9EE, { v:1 }); B(W * .68, .16, D * .38, 0, .6, 0, 0xEBDDB8, { b:0 }); for(const q of [-1, 1]){ B(W * .74, .12, .1, 0, 2.35, q * D * .21, C.boisC); B(.1, .12, D * .44, q * W * .365, 2.35, 0, C.boisC); for(const r of [-1, 1]) B(.09, 1.8, .09, q * W * .36, .6, r * D * .205, C.blanc); } B(W * .7, .03, D * .4, 0, 2.3, 0, 0xBFE8F6, { v:1, b:0 }); for(let i = 0; i < 9; i++){ const x = -W * .28 + i * W * .07, y = 1.0 + (i % 4) * .32, z = (i % 3 - 1) * D * .1, c = [0xF29B4B, C.miel, C.corail, C.violet][i % 4]; S(.13, x, y, z, c, [1.5, 1, .6]); L.push({ f:'cone', d:[.09 * e, .16 * e, 4], p:[(x - .24) * e, y * e, z * e], r:[0, 0, -PI / 2], c }); } for(let i = 0; i < 5; i++) Y(.03, .7 + (i % 3) * .25, -W * .26 + i * W * .13, .7, -D * .1, C.feuille, { n:5 }); debout(pl, [0, D * .36, PI], [1.2, D * .36, PI, 'tel']); break;
        case 'maquette': Y(.7, .16, 0, .1, 0, C.metal); Y(.08, 2.4, 0, .1, 0, C.metal); bouge(0, 0, .5, () => { L.push({ f:'cyl', d:[.3 * e, .3 * e, 3.0 * e, 18], p:[0, 2.75 * e, 0], r:[PI / 2, 0, 0], c:0xFFFFFF }); S(.3, 0, 2.75, 1.5, 0xFFFFFF, [1, 1, 1.5]); L.push({ f:'cone', d:[.3 * e, .9 * e, 16], p:[0, 2.8 * e, -1.9 * e], r:[-PI / 2, 0, 0], c:0xFFFFFF }); B(4.4, .08, .75, 0, 2.66, .1, C.grisC); B(1.5, .06, .4, 0, 2.86, -1.85, C.grisC); B(.07, .75, .5, 0, 2.9, -1.95, C.corail); for(const s of [-1, 1]) L.push({ f:'cyl', d:[.15 * e, .13 * e, .5 * e, 12], p:[s * 1.0 * e, 2.5 * e, .3 * e], r:[PI / 2, 0, 0], c:C.corail }); }); debout(pl, [1.4, 1.3, -2.4]); break;
        default: plante(0, 0, 1.6, 0);
      }
    }
    return { p:L, pl:pl.map(q => ({ ...q, x:q.x * e, z:q.z * e, y:(q.y || 0) * e })), gens:gens.map(q => ({ ...q, x:q.x * e, z:q.z * e })), txt:txt.map(q => ({ ...q, x:q.x * e, y:q.y * e, z:q.z * e, l:q.l * e, h:q.h * e, ep:(q.ep || 0) * e })) };
  }

  /* ---------- Les petits objets des allées (mêmes briques, à l'échelle d'un petit carré) ---------- */
  function petit(type, es){
    L = []; const k = es / e, pl = [];
    switch(type){
      case 'plante': plante(0, 0, 1.15, 0); break; case 'palmier': Y(.42, .5, 0, 0, 0, C.blanc, { r2:.5 }); for(let i = 0; i < 5; i++) Y(.12, .42, i * .03, .45 + i * .38, 0, i % 2 ? 0xB08A62 : 0xA07A54, { r2:.15 }); for(let i = 0; i < 8; i++){ const a = i * PI / 4; L.push({ f:'boule', d:[.55 * e], p:[(.15 + Math.cos(a) * .62) * e, (2.42 - (i % 2) * .12) * e, Math.sin(a) * .62 * e], r:[0, -a, -.42], s:[1.3, .13, .34], c:i % 2 ? C.feuille : C.feuilleC }); } break;
      case 'banc': B(2.1, .1, .62, 0, .44, 0, C.boisC); B(2.1, .42, .08, 0, .66, -.3, C.boisC, { r:[-.14, 0, 0] }); for(const s of [-1, 1]) B(.1, .46, .56, s * .8, 0, 0, C.sombre); for(const u of [-.6, .1, .7]) pl.push({ x:u, z:.05, cap:0, pose:'assis', y:.54 }); break;
      case 'poubelle': poubelle(0, 0); break; case 'ecran': ecran(0, 0); break;
      case 'distributeur': B(1.0, 1.9, .8, 0, 0, 0, C.corail); B(.62, 1.2, .03, -.12, .5, .4, 0xDFF1F8, { b:0 }); for(let i = 0; i < 12; i++) Y(.05, .16, -.34 + (i % 4) * .15, .62 + Math.floor(i / 4) * .36, .42, [C.miel, C.bleu, C.vert, C.violet][i % 4], { n:7 }); B(.16, .4, .03, .36, .9, .4, C.noir, { b:0 }); B(.5, .16, .04, -.1, .2, .4, C.noir, { b:0 }); break;
      case 'canape': canape(0, 0, 0, 2.2, C.sauge, pl); break; case 'fauteuil': canape(0, 0, 0, 1.15, C.miel, pl, 1); break;
      case 'poubelletri': for(const i of [0, 1, 2]){ B(.46, .82, .5, (i - 1) * .52, 0, 0, C.grisC); B(.48, .14, .52, (i - 1) * .52, .8, 0, [C.vert, C.bleu, C.miel][i]); B(.24, .05, .2, (i - 1) * .52, .92, 0, C.noir, { b:0 }); } break;
      case 'cafe_auto': B(.95, 1.8, .75, 0, 0, 0, 0x8A6A55); B(.7, .6, .03, 0, 1.05, .38, C.creme, { b:0 }); for(let i = 0; i < 3; i++) Y(.09, .02, -.2 + i * .2, 1.3, .4, C.boisF, { r:[PI / 2, 0, 0] }); B(.4, .34, .05, 0, .55, .38, C.noir, { b:0 }); tasse(0, .57, .42); break;
      case 'photomaton': B(1.3, 2.0, 1.0, 0, 0, 0, C.bleu); B(.62, 1.35, .04, -.2, .5, .5, C.corail, { b:.02 }); B(.36, .5, .03, .4, 1.1, .51, 0xDFF1F8, { b:0 }); B(1.36, .26, 1.06, 0, 2.0, 0, C.miel); break;
      case 'kiosque': comptoir(0, .1, 1.9, C.corail, C.boisC, .92, .8); for(const s of [-1, 1]) Y(.045, 1.2, s * .85, .9, -.2, C.blanc, { n:7 }); store(0, 2.05, -.1, 2.1, C.corail); for(let i = 0; i < 5; i++) S(.11, -.6 + i * .3, 1.12, .1, [C.miel, C.corail, C.feuilleC][i % 3]); break;
      case 'info': Y(.26, .06, 0, 0, 0, C.metal); Y(.06, 1.1, 0, 0, 0, C.metal); B(.85, .62, .08, 0, 1.0, 0, C.nuit, { r:[-.45, 0, 0] }); B(.72, .48, .02, 0, 1.08, .06, 0xBFE3F2, { r:[-.45, 0, 0], b:0 }); S(.12, 0, 1.85, -.1, C.miel); break;
      case 'chariots': for(let i = 0; i < 4; i++) bouge(0, -.6 + i * .36, 0, () => { B(.66, .07, .9, 0, .2, 0, C.metal); B(.64, .55, .05, 0, .28, -.42, C.metal); B(.68, .08, .08, 0, .95, -.5, C.corail); }); break;
      case 'sculpture': B(.9, .6, .9, 0, 0, 0, C.blanc); T(.42, .13, 0, 1.25, 0, C.or, [0, .4, 0]); S(.2, 0, 1.25, 0, C.corail); break;
      case 'lampadaire': Y(.25, .06, 0, 0, 0, C.sombre); Y(.045, 2.0, 0, 0, 0, C.sombre); S(.27, 0, 2.15, 0, 0xFFEFC2); break;
      case 'horlogep': Y(.25, .06, 0, 0, 0, C.sombre); Y(.055, 1.7, 0, 0, 0, C.sombre); L.push({ f:'cyl', d:[.5 * e, .5 * e, .14 * e, 22], p:[0, 2.05 * e, 0], r:[PI / 2, 0, 0], c:C.sombre }, { f:'cyl', d:[.43 * e, .43 * e, .18 * e, 22], p:[0, 2.05 * e, 0], r:[PI / 2, 0, 0], c:0xFFFFFF }); B(.045, .3, .02, 0, 2.05, .1, C.noir, { b:0 }); B(.22, .045, .02, .09, 2.03, .1, C.noir, { b:0 }); break;
      case 'jeuxenfants': Y(.95, .12, 0, 0, 0, C.miel, { n:24 }); Y(.09, 1.7, 0, 0, 0, C.corail); L.push({ f:'cone', d:[1.05 * e, .5 * e, 16], p:[0, 1.95 * e, 0], c:C.corail }); for(let i = 0; i < 4; i++){ const a = i * PI / 2; S(.2, Math.cos(a) * .62, .62, Math.sin(a) * .62, [C.bleu, 0x8FD3A6, C.violet, C.blanc][i], [1, .8, 1.5]); Y(.02, 1.5, Math.cos(a) * .62, .12, Math.sin(a) * .62, C.metal, { n:5 }); } break;
      case 'borne': Y(.24, .05, 0, 0, 0, C.metal); Y(.15, 1.05, 0, 0, 0, C.blanc); B(.5, .36, .12, 0, 1.0, 0, C.nuit, { r:[-.3, 0, 0] }); B(.4, .24, .02, 0, 1.06, .08, 0x8FD3A6, { r:[-.3, 0, 0], b:0 }); break;
      case 'eau': B(.62, .95, .5, 0, 0, 0, C.blanc); Y(.24, .06, 0, .93, .02, C.metal); Y(.025, .24, .14, .95, -.08, C.metal, { n:6 }); S(.06, .05, 1.1, .02, 0x9FD9EE, [1, 1.6, 1]); break;
      default: plante(0, 0, 1, 1);
    }
    return { p:L.map(q => ({ ...q, d:q.f === 'cone' || q.f === 'cyl' ? q.d.map((v, i) => i < (q.f === 'cone' ? 2 : 3) ? v * k : v) : q.f === 'tore' ? [q.d[0] * k, q.d[1] * k, q.d[2]] : q.d.map(v => v == null ? v : v * k), p:q.p.map(v => v * k) })), pl:pl.map(q => ({ ...q, x:q.x * es, z:q.z * es, y:q.y * es })) };
  }
  /* ---------- Une porte d'embarquement, le long de la façade côté pistes (z = 0 à la façade, +z vers le terminal) ---------- */
  function porte(lz, prof, passerelle){
    L = []; const W = lz / e, D = prof / e, pl = [], gens = [], c = passerelle ? 0x5F86B8 : 0x7FA0C4; B(W, .05, D - .5, 0, 0, D / 2, clair(c, .45), { b:.02 });
    for(const s of [-1, 1]) B(.2, 2.5, .3, s * 1.0, 0, .25, C.miel); B(2.2, .3, .3, 0, 2.5, .25, C.miel); B(1.8, 2.4, .08, 0, 0, .15, passerelle ? C.sombre : 0x8FA0B4); B(1.3, 1.5, .03, 0, .6, .21, C.verre, { b:0 });
    comptoir(2.6, 1.7, 1.7, C.blanc, C.boisC, .98); caisse(2.3, 1.07, 1.65); gens.push({ x:2.6, z:.95, cap:0, m:'guichet' }); poteau(1.3, 1.6); poteau(1.3, 3.0); poteau(1.3, 4.4); bouge(1.3, 3.0, PI / 2, () => sangle(-1.4, 1.4, 0, C.bleu));
    const n = Math.max(3, Math.floor((W * .5 - 1.6) / .72)); rangee(-W / 2 + n * .36 + .3, D - 2.6, PI, n, C.bleu, pl); rangee(-W / 2 + n * .36 + .3, D - 1.2, PI, n, 0x4F7DB4, pl); if(W > 15){ rangee(W / 2 - n * .36 - .3, D - 2.6, PI, n, C.bleu, pl); rangee(W / 2 - n * .36 - .3, D - 1.2, PI, n, 0x4F7DB4, pl); }
    plante(W / 2 - .4, D - .8, .95, 0); poubelle(-W / 2 + .3, 1.2);
    return { p:L, pl:pl.map(q => ({ ...q, x:q.x * e, z:q.z * e, y:q.y * e })), gens:gens.map(q => ({ ...q, x:q.x * e, z:q.z * e })) };
  }
  return { module, petit, porte, C };
};
