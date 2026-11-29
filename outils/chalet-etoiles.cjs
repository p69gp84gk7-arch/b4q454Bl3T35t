// ATTENTION : à lancer sur les anciennes mesures (CALIB d'avant ce réglage), car le script ajoute des coups aux premiers niveaux : ne pas le relancer après fusion sans rétablir CALIB.
// Règle la progression des scores de Chalet Crush : un robot joue chaque niveau jusqu'au dernier coup (la partie ne s'arrête plus à l'objectif),
// puis l'objectif et les seuils des 2e et 3e étoiles sont placés par rapport à son score médian M, avec une difficulté qui monte de niveau en niveau :
//   niveau 1 : objectif à 18 % de M, 2e étoile à 55 % de M, 3e à 85 % de M (même le robot y arrive)
//   niveau 60 : objectif à 80 % de M, 2e étoile à 100 % de M, 3e à 140 % de M (il faut bien jouer et faire des bonus)
// Usage : node outils/chalet-etoiles.cjs premier dernier   → écrit etoiles-<premier>.json ; puis node outils/chalet-fusionner.cjs
const fs = require('fs'), path = require('path');
global.window = {}; require(path.join(__dirname, '../jeux/chalet/moteur.js')); require(path.join(__dirname, '../jeux/chalet/niveaux.js'));
const M = window.CHALET_MOTEUR, N = window.CHALET_NIVEAUX;
const NB = +process.env.NB || 14;
function valeur(G0, G1, r, niv){
  const co = niv.objectifs;
  let v = (G1.score - G0.score) * (co.score ? .06 : .018);
  v += (G1.prog.glaceDetruite - G0.prog.glaceDetruite) * 45 + (G1.prog.neigeDetruite - G0.prog.neigeDetruite) * 45 + (G1.prog.cerises - G0.prog.cerises) * 90;
  for(const c of Object.keys(co.collecte || {})) v += (G1.prog.collecte[c] - G0.prog.collecte[c]) * 14;
  for(const e of r.etapes) if(e.t === 'eclat') v += e.creations.length * 35 + e.declenches.length * 25;
  if(co.cerises){ for(let y = 0; y < G1.H; y++) for(let x = 0; x < G1.W; x++) if(G1.p[y][x] && G1.p[y][x].k === 'cerise') v += y * 6; }
  return v;
}
function jouer(niv, graine){
  const G = M.creer(niv, graine); let k = 0;
  while(!G.fini && k++ < 120){
    const c = M.coupsPossibles(G); if(!c.length) break;
    const cand = c.length > 6 ? Array.from({ length:6 }, () => c[Math.floor(G.rnd() * c.length)]) : c;
    let best = null, bv = -1e9;
    for(const [a, b] of cand){ const C = M.cloner(G), r = M.echanger(C, a, b); if(!r.valide) continue; const v = valeur(G, C, r, niv) + G.rnd() * 6; if(v > bv){ bv = v; best = [a, b]; } }
    if(!best) break; M.echanger(G, best[0], best[1]);
  }
  return G;
}
const nice = v => { const p = v < 1000 ? 10 : v < 10000 ? 50 : 100; return Math.max(p, Math.round(v / p) * p); };
const liste = Array.from({ length:(+process.argv[3] || 60) - (+process.argv[2] || 1) + 1 }, (_, i) => (+process.argv[2] || 1) + i);
const sortie = {};
for(const L of liste){
  const niv0 = N.construire(L), kind = N.PROGRAMME[L - 1].kind, t = (L - 1) / 59;
  const coups = niv0.coups + (kind === 's' ? 0 : Math.round(6 * Math.max(0, 1 - (L - 1) / 30)));   // un peu plus de coups au début
  const niv = Object.assign({}, niv0, { coups, objectifs:Object.assign({}, niv0.objectifs) }); if(niv.objectifs.score != null) niv.objectifs.score = 1;
  const mesure = n => { const sc = []; for(let i = 0; i < NB; i++) sc.push(jouer(n, L * 1000 + i * 17).score); sc.sort((a, b) => a - b); return sc[Math.floor(sc.length / 2)]; };
  // 1) le score médian du robot avec des points normaux ; 2) le coefficient qui amène ce score sur la « courbe » R (qui monte de niveau en niveau) ; 3) on mesure de nouveau
  const R = 5000 + 200 * (L - 1), m1 = mesure(niv), mult = Math.max(.4, Math.round(R / m1 * 20) / 20);
  niv.mult = mult; const med = mesure(niv);
  const obj = niv0.objectifs.score != null ? nice(med * (.18 + .62 * t)) : null;
  const e2 = Math.max(nice(med * (.55 + .45 * t)), obj ? nice(obj * 1.25) : 0), e3 = Math.max(nice(med * (.85 + .55 * t)), nice(e2 * 1.2));
  sortie[L] = [coups, e2, e3, obj, mult];
  console.log('niveau', L, kind, 'coups', coups, 'médiane', med, 'coef', mult, 'objectif', obj, 'étoiles', e2, e3);
  fs.writeFileSync(path.join(__dirname, `etoiles-${liste[0]}.json`), JSON.stringify(sortie));
}
