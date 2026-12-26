/* Plan des pistes : un robot qui joue des parties entières, pour régler la difficulté et chasser les erreurs.
   Usage : node outils/pistes-robot.cjs [carte|toutes] [nombre de parties] [adresse 0 à 1] [paysage]
   Le robot n'est pas très malin : il essaie des pistes et des remontées au hasard et garde celles qui relient le mieux les lieux.
   L'adresse règle combien d'essais il fait et s'il réagit vite. */
require('../jeux/pistes/cartes.js'); require('../jeux/pistes/moteur.js');
const P = globalThis.PISTES;
const NIV = [.15, .4, .28, .17];
function cout(G){ P.naviguer(G); let c = 0; const L = P.lieux(G), F = [...new Set(L.map(n => n.lieu))];
  for(const n of L){ const po = n.lieu === 0 ? 2.4 : 1; for(const f of F) if(f !== n.lieu) for(let l = 0; l < 4; l++){ const d = G._dist[l * 10 + f] ? G._dist[l * 10 + f][n.id] : undefined; c += po * NIV[l] * (d === undefined ? 170 : Math.min(d, 150)); } }
  return c / L.length; }
const copie = G => { const C = JSON.parse(P.enregistrable(G)); C.pistes.forEach((p, i) => { p.cum = G.pistes[i].cum; }); C._M = G._M; C._ev = []; return C; };
function lacet(a, b, amp, tours, sens){ const p = [], n = 44, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; for(let i = 0; i <= n; i++){ const t = i / n, e = Math.sin(t * Math.PI * tours) * amp * sens * Math.min(1, t * 6, (1 - t) * 6); p.push([a.x + dx * t - dy / l * e, a.y + dy * t + dx / l * e]); } return p; }
function jouer(carte, graine, adresse = .8, paysage = false, max = 40, mode = 'normal'){
  const G = P.nouvelle(carte, { graine, paysage, mode, jour:'2027-01-' + (graine % 28 + 1) }); let s = graine; const h = () => { s = s * 16807 % 2147483647; return s / 2147483647; };
  if(!s) s = 7;
  const essais = Math.round(20 + 60 * adresse), delai = 4 + 12 * (1 - adresse); let tb = 0;
  const agir = () => {
    for(let tour = 0; tour < 4; tour++){
      const c0 = cout(G), N = Object.values(G.noeuds).filter(n => n.lieu !== null || G.rem.some(q => !q.fan && (q.a === n.id || q.b === n.id))); let m = null;
      const types = Object.keys(P.REM).filter(t => P.prixRem(G, t, 60) < G.argent);
      for(let k = 0; k < essais; k++){
        const a = N[Math.floor(h() * N.length)], b = N[Math.floor(h() * N.length)]; if(a === b) continue; let A, f;
        if(types.length && h() < .5){ const t = types[Math.floor(h() * types.length)]; A = P.analyserRem(G, t, [a.x, a.y], [b.x, b.y], 10); f = 'poser'; }
        else { const [u, v] = a.z > b.z ? [a, b] : [b, a], st = Math.floor(h() * 4), d = Math.hypot(u.x - v.x, u.y - v.y); const am = [0, .12, .2, .3][st] * (.7 + .6 * h()), to = [1, 2, 4, 6][st], se = h() < .5 ? 1 : -1, via = h() < .4 ? N[Math.floor(h() * N.length)] : null; let tr;
          if(via && via !== u && via !== v && via.z < u.z && via.z > v.z){ const e = (q, w) => lacet(q, w, am * Math.hypot(q.x - w.x, q.y - w.y), Math.max(1, to >> 1), se); tr = [...e(u, via), ...e(via, v)]; } else tr = lacet(u, v, am * d, to, se);
          A = P.analyser(G, tr, 14); f = 'ouvrir'; }
        if(!A.ok) continue; const C = copie(G), B = f === 'poser' ? P.analyserRem(C, A.type, [a.x, a.y], [b.x, b.y], 10) : { ...A, dep:{ ...A.dep, n:A.dep.n && C.noeuds[A.dep.n.id], p:A.dep.p && C.pistes.find(p => p.id === A.dep.p.id) }, arr:{ ...A.arr, n:A.arr.n && C.noeuds[A.arr.n.id], p:A.arr.p && C.pistes.find(p => p.id === A.arr.p.id) }, pts:A.pts.map(q => q.slice()), passages:A.passages.map(q => ({ n:C.noeuds[q.n.id], i:q.i })) };
        if(!B.ok || !P[f](C, B)) continue; const g0 = c0 - cout(C), gain = g0 - A.prix * (f === 'poser' ? .012 : .035); if(g0 > (f === 'poser' ? 1.2 : .6) && gain > 0 && (!m || gain > m.gain)) m = { gain, f, A };
      }
      if(!m) break; if(!P[m.f](G, m.A)) break;
    }
    P.naviguer(G);
    // améliorer une remontée qui a une longue file, agrandir un accueil qui déborde
    for(const n of Object.values(G.noeuds)){ const file = {}; for(const s of n.att){ const e = P.suivant(G, s, n.id); if(e && e.t === 'r') file[e.id] = (file[e.id] || 0) + 1; }
      for(const id in file){ const q = G.rem.find(r => r.id === +id); if(file[id] < Math.max(5, P.placesDe(q))) continue; const l = ['places', 'vitesse'].map(k => [k, P.amelioration(G, q, k)]).filter(a => a[1] && a[1].prix < G.argent - 60).sort((a, b) => a[1].prix - b[1].prix); if(l.length) P.ameliorer(G, q.id, l[0][0]); }
      if(n.deb > .2 && P.agrandissement(n)) P.agrandir(G, n.id); }
  };
  agir();
  while(!G.fin && G.semaine <= max){
    P.avancer(G, .5); G._ev = [];
    if((tb += .5) > delai){ tb = 0; agir(); }
    for(const g of G.glisse) if(!isFinite(g.s)) throw new Error('glisse');
  }
  return G;
}
module.exports = { jouer, P, lacet };
if(require.main === module){
  const [, , c = 'toutes', n = '6', ad = '.8', pay = ''] = process.argv, med = l => l.sort((a, b) => a - b)[l.length >> 1];
  for(const id of c === 'toutes' ? P.CARTES.map(q => q.id) : [c]){ const S = [], W = []; for(let i = 0; i < +n; i++){ const G = jouer(id, 101 + i * 37, +ad, pay === 'paysage', 40, id === 'defi' ? 'defi' : 'normal'); S.push(G.score); W.push(G.semaine); }
    console.log(id.padEnd(9), 'score médian', med(S.slice()), '(' + Math.min(...S) + '–' + Math.max(...S) + ')', 'semaines', med(W.slice()), '(' + Math.min(...W) + '–' + Math.max(...W) + ')'); }
}
