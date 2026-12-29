/* Plan des pistes : un robot qui joue des parties entières, pour régler la difficulté et chasser les erreurs.
   Usage : node outils/pistes-robot.cjs [station|toutes] [nombre de parties] [adresse 0 à 1] [paysage | dessus | dessus-paysage] [détail]
   Le robot suit les conseils du jeu (PISTES.conseil) : il éprouve donc aussi le conseiller.
   L'adresse règle son attention : il regarde la montagne toutes les 5 à 25 secondes, et il oublie parfois d'agir. */
require('../jeux/pistes/cartes.js'); require('../jeux/pistes/moteur.js');
const P = globalThis.PISTES;
// applique un conseil ; rend faux si rien n'a été fait
function appliquer(G, c){
  if(c.k === 'rien' || c.manque) return false;
  if(c.k === 'piste') return !!P.ouvrir(G, P.analyser(G, c.A.pts.map(q => q.slice()), 9));
  if(c.k === 'remontee'){ const a = G.noeuds[c.a], b = G.noeuds[c.b]; return !!P.poser(G, P.analyserRem(G, c.type, [a.x, a.y], [b.x, b.y], 6)); }
  if(c.k === 'ameliorer') return P.ameliorer(G, c.q, c.quoi); if(c.k === 'elargir') return P.elargir(G, c.p); if(c.k === 'agrandir') return P.agrandir(G, c.n);
  return false;
}
function jouer(carte, graine, adresse = .5, paysage = false, max = 40, mode = 'normal', suivi = null, dessus = false){
  const G = P.nouvelle(carte, { graine, paysage, dessus, mode, jour:'2027-01-' + (graine % 28 + 1) }); let s = graine || 7; const h = () => { s = s * 16807 % 2147483647; return s / 2147483647; };
  const delai = 5 + 20 * (1 - adresse), oubli = .45 * (1 - adresse); let tb = 0; const actes = {};
  const agir = n => { for(let k = 0; k < n; k++){ const c = P.conseil(G); if(!appliquer(G, c)) break; actes[c.k] = (actes[c.k] || 0) + 1; } };
  agir(6);
  while(!G.fin && G.semaine <= max){
    P.avancer(G, .5); if(G.choix) P.choisir(G, G.choix[Math.floor(h() * G.choix.length)]);
    if(suivi) suivi(G); G._ev = [];
    if((tb += .5) > delai){ tb = 0; if(h() > oubli) agir(2); }
    for(const g of G.glisse) if(!isFinite(g.s)) throw new Error('glisse');
  }
  G._actes = actes; return G;
}
module.exports = { jouer, P, appliquer };
if(require.main === module){
  const [, , c = 'toutes', n = '6', ad = '.5', pay = '', detail = ''] = process.argv, med = l => l.sort((a, b) => a - b)[l.length >> 1];
  for(const id of c === 'toutes' ? P.CARTES.map(q => q.id) : c.split(',')){ const S = [], W = [], A = {}; let t0 = Date.now();
    for(let i = 0; i < +n; i++){ const bud = []; const G = jouer(id, 101 + i * 37, +ad, /paysage/.test(pay), 40, id === 'defi' ? 'defi' : 'normal', g => { for(const e of g._ev) if(e.k === 'semaine') bud.push(Math.round(e.bilan.reste)); }, pay === 'dessus' || pay === 'dessus-paysage'); S.push(G.score); W.push(G.semaine); for(const k in G._actes) A[k] = (A[k] || 0) + G._actes[k]; if(detail) console.log('  ', i, 'sem', G.semaine, 'clients', G.score, 'caisse', bud.join(' '), 'fin', G.fin && P.nomDe(G, G.noeuds[G.fin.n]), 'pistes', G.pistes.length, 'rem', G.rem.length, 'lieux', P.lieux(G).length); }
    console.log(id.padEnd(14), 'clients', med(S.slice()), '(' + Math.min(...S) + '–' + Math.max(...S) + ')', 'semaines', med(W.slice()), '(' + Math.min(...W) + '–' + Math.max(...W) + ')', JSON.stringify(A), ((Date.now() - t0) / 1000).toFixed(1) + ' s'); }
}
