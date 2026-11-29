// Calibre les niveaux de Chalet Crush avec un petit robot (il joue moins bien qu'une personne qui réfléchit).
// Règle du jeu : on gagne dès que l'objectif est atteint ; les étoiles dépendent des COUPS RESTANTS.
// Pour chaque niveau, le robot joue NB parties sans limite de coups (60) et on note combien de coups il lui faut. Puis :
//   - le nombre de coups du niveau = ce qu'il faut au robot pour gagner avec une probabilité p qui BAISSE de niveau en niveau, plus une marge (+50 % au niveau 1, 0 au niveau 60)
//     (niveau 1 : 98 % → niveau 60 : 48 % ; une personne fait mieux que le robot) : les premiers niveaux sont faciles, les derniers difficiles ;
//   - 2 et 3 étoiles = un total de points (les points de la partie + ceux que rapportent les coups restants, transformés en bonus qui explosent en fin
//     de partie) : on vise des totaux que le robot atteint de plus en plus rarement (quantiles q2 et q3 qui baissent) ; vFin = points moyens d'un coup restant ;
//   - l'objectif de score (niveaux « score » ou mêlés) est fixé d'avance sur une courbe qui monte (1 600 au niveau 1, 9 300 au niveau 60 pour un niveau « score »).
// Usage : node outils/chalet-calibrer.cjs premier dernier   → écrit calib-<premier>.json ; puis node outils/chalet-fusionner.cjs
const fs = require('fs'), path = require('path');
global.window = {}; require(path.join(__dirname, '../jeux/chalet/moteur.js')); require(path.join(__dirname, '../jeux/chalet/niveaux.js'));
const M = window.CHALET_MOTEUR, N = window.CHALET_NIVEAUX;
const NB = +process.env.NB || 30, PLAFOND = 60, MINI = 14;
function valeur(G0, G1, r, niv){
  const co = niv.objectifs;
  let v = (G1.score - G0.score) * (co.score ? .06 : .018);
  v += (G1.prog.glaceDetruite - G0.prog.glaceDetruite) * 45 + (G1.prog.neigeDetruite - G0.prog.neigeDetruite) * 45 + (G1.prog.cerises - G0.prog.cerises) * 90;
  for(const c of Object.keys(co.collecte || {})) v += (G1.prog.collecte[c] - G0.prog.collecte[c]) * 14;
  for(const e of r.etapes) if(e.t === 'eclat') v += e.creations.length * 35 + e.declenches.length * 25;
  if(co.cerises){ for(let y = 0; y < G1.H; y++) for(let x = 0; x < G1.W; x++) if(G1.p[y][x] && G1.p[y][x].k === 'cerise') v += y * 6; }
  return v;
}
// une partie du robot ; rend le jeu et la trace du score après chaque coup
function jouer(niv, graine){
  const G = M.creer(niv, graine), trace = []; let k = 0;
  while(!G.fini && k++ < 120){
    const c = M.coupsPossibles(G); if(!c.length) break;
    const cand = c.length > 6 ? Array.from({ length:6 }, () => c[Math.floor(G.rnd() * c.length)]) : c;
    let best = null, bv = -1e9;
    for(const [a, b] of cand){ const C = M.cloner(G), r = M.echanger(C, a, b); if(!r.valide) continue; const v = valeur(G, C, r, niv) + G.rnd() * 6; if(v > bv){ bv = v; best = [a, b]; } }
    if(!best) break; M.echanger(G, best[0], best[1]); trace.push(G.score);
  }
  return { G, trace };
}
const nice = v => { const p = v < 1000 ? 10 : v < 10000 ? 50 : 100; return Math.max(p, Math.round(v / p) * p); };
const quant = (tab, q) => tab[Math.min(tab.length - 1, Math.max(0, Math.ceil(q * tab.length) - 1))];
const liste = Array.from({ length:(+process.argv[3] || 240) - (+process.argv[2] || 1) + 1 }, (_, i) => (+process.argv[2] || 1) + i);
const sortie = {};
for(const L of liste){
  // niveaux 1 à 60 : la difficulté monte vite ; 61 à 120 : doucement ; 121 à 240 : encore plus doucement
  const t = Math.min(1, (L - 1) / 59), u = Math.min(1, Math.max(0, (L - 60) / 60)), w = Math.max(0, (L - 120) / 120);
  const p = .98 - .50 * t - .16 * u - .08 * w, q3 = .90 - .65 * t - .12 * u - .05 * w, q2 = .99 - .49 * t - .20 * u - .08 * w;
  const niv0 = N.construire(L), kind = N.PROGRAMME[L - 1].kind, aScore = niv0.objectifs.score != null;
  const faire = (coups, score) => { const n = Object.assign({}, niv0, { coups, objectifs:Object.assign({}, niv0.objectifs) }); if(score == null) delete n.objectifs.score; else n.objectifs.score = score; return n; };
  let obj = null;
  // l'objectif de score (niveaux « score » ou mêlés) suit une courbe qui monte ; ce sont les coups qui sont ensuite réglés par le robot
  if(aScore) obj = kind === 's' ? (L <= 60 ? nice(1500 + 130 * L) : L <= 120 ? nice(6500 + 45 * (L - 60)) : nice(9200 + 12 * (L - 120))) : (L <= 120 ? nice(600 + 60 * L) : nice(7800 + 10 * (L - 120)));
  const niv = faire(PLAFOND, obj), parties = [];
  for(let i = 0; i < NB; i++){ const r = jouer(niv, L * 1000 + i * 17); parties.push({ G:r.G, U:r.G.fini === 'gagne' ? r.G.nbCoups : 99 }); }
  const U = parties.map(x => x.U).sort((a, b) => a - b);
  // une personne joue moins bien que le robot au début (elle apprend) : on ajoute de la marge, de moins en moins
  const coups = Math.max(L > 60 ? 10 : MINI, Math.min(L > 60 ? 50 : 45, Math.round(quant(U, p) * (1.5 - .5 * t) + 6 * (1 - t))));
  const taux = U.filter(x => x <= coups).length / U.length;
  // les étoiles : le total de points à la fin (avec les coups restants transformés en bonus qui explosent) des parties gagnées dans les coups du niveau
  const totaux = [], vals = [];
  for(const x of parties){
    if(x.U > coups) continue;
    const C = M.cloner(x.G); C.coups = coups - x.U; C.fini = 'gagne'; const avant = C.score, reste = C.coups; M.finale(C);
    totaux.push(C.score); if(reste > 0) vals.push((C.score - avant) / reste);
  }
  totaux.sort((a, b) => a - b);
  const vFin = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 60;
  let s2, s3;
  if(totaux.length >= 4){ s2 = nice(quant(totaux, 1 - q2)); s3 = nice(quant(totaux, 1 - q3)); }
  else { const fin = parties.map(x => x.G.score).sort((a, b) => a - b), m = quant(fin, .5) || 1500; s2 = nice(m * 1.2); s3 = nice(m * 1.6); }
  s3 = Math.max(s3, nice(s2 * 1.15));
  sortie[L] = [coups, s2, s3, obj, vFin];
  console.log('niveau', L, kind, 'coups', coups, 'objectif', obj, 'points 2★', s2, '3★', s3, 'vFin', vFin, 'taux robot', taux.toFixed(2), 'cible', p.toFixed(2));
  fs.writeFileSync(path.join(__dirname, `calib-${liste[0]}.json`), JSON.stringify(sortie));
}
