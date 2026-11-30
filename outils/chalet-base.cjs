// Mesure, pour chaque niveau, le « total de départ » B : les points qu'a un joueur qui gagne tout juste (le robot de chalet-calibrer.cjs, parties gagnées dans les coups
// du niveau : on garde le 20e centile des points au moment de la victoire). Les seuils d'étoiles en sont déduits (niveaux.js, seuilsHumains) :
// 2 étoiles = B + quelques coups d'avance valant vFin points chacun, 3 étoiles = B + davantage de coups d'avance.
// Usage : node outils/chalet-base.cjs premier dernier   → écrit base-<premier>.json ; puis node outils/chalet-fusionner.cjs
const fs = require('fs'), path = require('path');
global.window = {}; require(path.join(__dirname, '../jeux/chalet/moteur.js')); require(path.join(__dirname, '../jeux/chalet/niveaux.js'));
const M = window.CHALET_MOTEUR, N = window.CHALET_NIVEAUX, NB = +process.env.NB || 16;
function valeur(G0, G1, r, niv){ const co = niv.objectifs; let v = (G1.score - G0.score) * (co.score ? .06 : .018);
  v += (G1.prog.glaceDetruite - G0.prog.glaceDetruite) * 45 + (G1.prog.neigeDetruite - G0.prog.neigeDetruite) * 45 + (G1.prog.cerises - G0.prog.cerises) * 90;
  for(const c of Object.keys(co.collecte || {})) v += (G1.prog.collecte[c] - G0.prog.collecte[c]) * 14;
  for(const e of r.etapes) if(e.t === 'eclat') v += e.creations.length * 35 + e.declenches.length * 25;
  if(co.cerises){ for(let y = 0; y < G1.H; y++) for(let x = 0; x < G1.W; x++) if(G1.p[y][x] && G1.p[y][x].k === 'cerise') v += y * 6; } return v; }
function jouer(niv, graine){ const G = M.creer(niv, graine); let k = 0;
  while(!G.fini && k++ < 120){ const c = M.coupsPossibles(G); if(!c.length) break;
    const cand = c.length > 6 ? Array.from({ length:6 }, () => c[Math.floor(G.rnd() * c.length)]) : c; let best = null, bv = -1e9;
    for(const [a, b] of cand){ const C = M.cloner(G), r = M.echanger(C, a, b); if(!r.valide) continue; const v = valeur(G, C, r, niv) + G.rnd() * 6; if(v > bv){ bv = v; best = [a, b]; } }
    if(!best) break; M.echanger(G, best[0], best[1]); } return G; }
const premier = +process.argv[2] || 1, dernier = +process.argv[3] || N.NIVEAUX.length, sortie = {};
for(let L = premier; L <= dernier; L++){
  const niv = N.NIVEAUX[L - 1], sv = [];
  for(let i = 0; i < NB; i++){ const G = jouer(niv, L * 1000 + i * 17); if(G.fini === 'gagne') sv.push(G.scoreVictoire); }
  sv.sort((a, b) => a - b);
  const B = sv.length >= 3 ? sv[Math.floor(sv.length * .2)] : Math.round((niv.objectifs.score || 1500) * 1.15);
  sortie[L] = B; console.log('niveau', L, 'gagnées', sv.length + '/' + NB, 'B', B);
  fs.writeFileSync(path.join(__dirname, `base-${premier}.json`), JSON.stringify(sortie));
}
