/* Altitude Arcade — Dichotomie : les stations au hasard (v266).
   PANNE_STATIONS.generer(graine, taille) dessine une station inventée et son réseau de neige de culture, au même format que
   reseau.js (Superbagnères) : des pistes qui descendent des sommets, des canons le long des pistes, une ou deux salles des
   machines, la ligne de dialogue qui remonte les pistes, des répéteurs quand le signal faiblit, des transfos et leurs câbles.
   La même graine et la même taille donnent toujours la même station. Unités : le mètre, y vers le bas (les sommets sont en haut).
   En plus du réseau, pour le dessin : pistes (nom, couleur, tracé), remontees, courbes de niveau, retenue d'eau, sommets. */
window.PANNE_STATIONS = (() => {
  'use strict';
  const TAILLES = {
    petite:{ nom:'Petite', texte:'une quarantaine de canons', canons:[36, 50], pistes:[4, 5], l:1500, h:1300, transfos:[2, 3], relais:520, tetes:1, sommets:1, remontees:2 },
    moyenne:{ nom:'Moyenne', texte:'une centaine de canons', canons:[84, 112], pistes:[7, 9], l:2400, h:2050, transfos:[3, 4], relais:980, tetes:1, sommets:2, remontees:4 },
    grande:{ nom:'Grande', texte:'près de 200 canons', canons:[160, 200], pistes:[10, 12], l:3400, h:2750, transfos:[5, 6], relais:1420, tetes:2, sommets:3, remontees:6 },
  };
  const ZONES = ['Marmottes', 'Chamois', 'Edelweiss', 'Gentiane', 'Myrtilles', 'Isard', 'Aigle', 'Combe Noire', 'Le Mur', 'Lac Vert', 'Crête', 'Bergers', 'Cascade', 'Sapins', 'Hermine', 'Tétras', 'Panorama', 'Chalets', 'Stade', 'Boulevard', 'Ours', 'Genévriers', 'Pré Rond', 'Grande Combe', 'Lièvre', 'Bouquetin', 'Mélèzes', 'Airelles', 'Écureuil', 'Choucas', 'Corniche', 'Clairière', 'Forêt', 'Col', 'Refuge', 'Névé'];
  const NOMS_A = ['Val', 'Pic', 'Roc', 'Plan', 'Mont', 'Col', 'Pré', 'Puy', 'Bois'], NOMS_B = ['du Loup', 'Givré', 'des Ourses', 'Lunaire', 'Perdu', 'des Vents', 'Rouge', 'Serein', 'Fleuri', 'd\'Argent', 'du Tonnerre', 'des Fées', 'Blanc', 'de l\'Aigle', 'du Berger', 'Bleu', 'de Midi', 'des Brumes', 'du Renard', 'd\'Hiver'];
  const COULEURS = ['#fdf50a', '#2fbf5a', '#ffaa00', '#2f9be0', '#c06bff', '#ff7ab0', '#7fe0d0'], MODELES = ['revo', 'borax', 'v3', 't40', 't60', 'tf10', 'tr8', 'safyr', 'rubis'];
  const alea = g => { let s = g >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const ek = (a, b) => a < b ? a + '|' + b : b + '|' + a, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u, r1 = v => Math.round(v * 10) / 10;
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

  function essai(graine, taille){
    const T = TAILLES[taille], r = alea(graine), entre = (a, b) => a + r() * (b - a), ent = (a, b) => Math.floor(entre(a, b + 1)), pioche = l => l.splice(Math.floor(r() * l.length), 1)[0], L = T.l, H = T.h;
    /* ---------- les pistes ---------- */
    const sommets = Array.from({ length:T.sommets }, (_, i) => ({ x:L * ((i + .5) / T.sommets + entre(-.09, .09)), y:H * entre(.03, .13) })), bas = [{ x:L * entre(.36, .64), y:H * .96 }]; if(T.tetes > 1) bas.push({ x:bas[0].x < L / 2 ? L * entre(.78, .9) : L * entre(.1, .22), y:H * entre(.86, .95) });
    // une piste : une ligne souple d'un point haut à un point bas, échantillonnée tous les 18 m environ
    const tracer = (a, b, ond, ph) => { const lg = Math.hypot(a.x - b.x, a.y - b.y), n = Math.max(8, Math.round(lg / 18)), nx = -(b.y - a.y) / lg, ny = (b.x - a.x) / lg, f = lg > 900 ? 1.5 : 1; return Array.from({ length:n + 1 }, (_, i) => { const u = i / n, e = Math.sin(u * Math.PI), d = ond * lg * (Math.sin(u * Math.PI * 2 * f + ph) * .7 + Math.sin(u * Math.PI * 4 * f + ph * 1.7) * .22) * Math.pow(e, .7); return [a.x + (b.x - a.x) * u + nx * d, a.y + (b.y - a.y) * u + ny * d]; }); };
    const longueur = P => { let s = 0; for(let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
    const pistes = [], noms = ZONES.slice(), but = ent(...T.pistes), pas = 96;
    const ajouter = P => pistes.push({ P, lg:longueur(P), nom:pioche(noms) });
    ajouter(tracer(sommets[0], bas[0], .1, entre(0, 6)));
    for(let n = 0; n < 3600 && pistes.length < but; n++){
      const mere = pistes[Math.floor(r() * pistes.length)], autre = pistes[Math.floor(r() * pistes.length)], k = r(), neuf = sommets.find(s => !pistes.some(p => Math.hypot(p.P[0][0] - s.x, p.P[0][1] - s.y) < 260));
      const a = neuf && r() < .6 ? neuf : k < .55 ? (() => { const p = mere.P[Math.floor(mere.P.length * entre(0, .45))]; return { x:p[0] + entre(-60, 60), y:p[1] + entre(-20, 40) }; })() : { x:L * entre(.04, .96), y:H * entre(.03, .5) };
      const q = r() < .3 ? bas[Math.floor(r() * bas.length)] : null, p2 = autre.P[Math.floor(autre.P.length * entre(.4, .97))], b = q ? { x:q.x + entre(-140, 140), y:q.y + entre(-20, 10) } : { x:p2[0], y:p2[1] };
      const lg = Math.hypot(a.x - b.x, a.y - b.y); if(b.y - a.y < lg * .38 || lg < Math.min(L, H) * .24 || lg > Math.max(L, H) * .95) continue;
      const P = tracer(a, b, entre(.03, .13), entre(0, 6)); if(P.some(([x, y]) => x < 10 || x > L - 10 || y < 0 || y > H)) continue;
      // pas trop près des autres pistes, sauf aux deux bouts
      let libre = true; for(let i = 0; i < P.length && libre; i += 2){ const bout = Math.min(Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]), Math.hypot(P[i][0] - P[P.length - 1][0], P[i][1] - P[P.length - 1][1])), m = Math.min(pas, 6 + bout * .42); for(const o of pistes){ for(let j = 0; j < o.P.length; j += 2) if(Math.hypot(P[i][0] - o.P[j][0], P[i][1] - o.P[j][1]) < m && bout >= 40){ libre = false; break; } if(!libre) break; } }
      if(libre) ajouter(P);
    }
    if(pistes.length < T.pistes[0] - 1) return null;
    for(const p of pistes){ const pente = (p.P[p.P.length - 1][1] - p.P[0][1]) / p.lg; p.couleur = pente > .93 ? 'noire' : pente > .85 ? 'rouge' : pente > .68 ? 'bleue' : 'verte'; }

    /* ---------- les canons, le long des pistes ---------- */
    const total = pistes.reduce((s, p) => s + p.lg, 0), voulus = ent(...T.canons), ecart = clamp(total / voulus, 44, 96), canons = [], modeles = [pioche(MODELES.slice()), pioche(MODELES.slice()), 'revo'];
    pistes.forEach((p, ip) => {
      p.c = []; const z = slug(p.nom), cote = r() < .5 ? 1 : -1; let s = 0, prochain = ecart * entre(.3, .7), num = 0; const base = (ip + 1) * 100, mod = modeles[Math.floor(r() * 3)];
      for(let i = 1; i < p.P.length; i++){ const [x0, y0] = p.P[i - 1], [x1, y1] = p.P[i], d = Math.hypot(x1 - x0, y1 - y0);
        while(s + d >= prochain && prochain < p.lg - ecart * .25){ const u = (prochain - s) / d, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, x = lerp(x0, x1, u) + nx * 11 * cote, y = lerp(y0, y1, u) + ny * 11 * cote; prochain += ecart * entre(.86, 1.14); if(canons.some(c => Math.hypot(c.x - x, c.y - y) < 34)) continue; num++; const c = { id:`${z}/${base + num}`, nom:String(base + num), zone:p.nom, x:r1(x), y:r1(y), modele:r() < .85 ? mod : modeles[0], s:s + u * d }; canons.push(c); p.c.push(c); } s += d; }
    });
    for(const p of pistes) if(p.c.length < 3) return null; if(canons.length < T.canons[0] * .8) return null;

    /* ---------- les salles des machines et la ligne de dialogue : elle part d'en bas et remonte de piste en piste ---------- */
    const sdm = bas.map((b, i) => ({ id:`SDM/SDM${i + 1}`, nom:`SDM ${i + 1}`, zone:'SDM', x:r1(clamp(b.x + (i ? 60 : -70), 20, L - 20)), y:r1(b.y + 26), modele:'sdm' }));
    const liaisons = [], geomLiaisons = {}, pris = new Map(), voisins = new Map(), sorties = new Map(), pos = id => pris.get(id), courbeDe = (p, a, b) => { const q = [[a.x, a.y]], s0 = Math.min(a.s, b.s), s1 = Math.max(a.s, b.s), M = []; let s = 0; for(let i = 1; i < p.P.length; i++){ s += Math.hypot(p.P[i][0] - p.P[i - 1][0], p.P[i][1] - p.P[i - 1][1]); if(s > s0 + 8 && s < s1 - 8) M.push([r1(p.P[i][0]), r1(p.P[i][1])]); } if(a.s > b.s) M.reverse(); // le câble suit la piste, du côté des canons
      const lat = (c) => { let bd = 1e9, o = [0, 0]; for(const v of p.P){ const d = Math.hypot(v[0] - c.x, v[1] - c.y); if(d < bd){ bd = d; o = [c.x - v[0], c.y - v[1]]; } } return o; }, oa = lat(a), ob = lat(b); M.forEach((m, i) => { const u = (i + 1) / (M.length + 1); q.push([r1(m[0] + lerp(oa[0], ob[0], u)), r1(m[1] + lerp(oa[1], ob[1], u))]); }); q.push([b.x, b.y]); return q; };
    const lier = (a, b, ligne, geo) => { liaisons.push([a.id, b.id, 'ab', ligne]); geomLiaisons[ek(a.id, b.id)] = geo || [[a.x, a.y], [r1((a.x + b.x) / 2 + (b.y - a.y) * .06), r1((a.y + b.y) / 2 - (b.x - a.x) * .06)], [b.x, b.y]]; sorties.set(a.id, (sorties.get(a.id) || 0) + 1); (voisins.get(a.id) || voisins.set(a.id, []).get(a.id)).push(b); (voisins.get(b.id) || voisins.set(b.id, []).get(b.id)).push(a); };
    const branches = sdm.slice(); for(const s of sdm) pris.set(s.id, s); const reste = pistes.slice(); let nl = 0;
    while(reste.length){
      let best = null; for(const p of reste) p.c.forEach((c, i) => { const bout = i === 0 || i === p.c.length - 1; for(const n of branches){ if((sorties.get(n.id) || 0) >= (n.zone === 'SDM' ? 4 : 2)) continue; const d = Math.hypot(n.x - c.x, n.y - c.y) * (bout ? (i ? 1 : 1.25) : 1.9); if(!best || d < best.d) best = { d, p, i, n }; } });
      const { p, i, n } = best, ligne = `R${++nl} ${p.nom}`; reste.splice(reste.indexOf(p), 1); lier(n, p.c[i], ligne); for(let k = i; k < p.c.length - 1; k++) lier(p.c[k], p.c[k + 1], ligne, courbeDe(p, p.c[k], p.c[k + 1])); for(let k = i; k > 0; k--) lier(p.c[k], p.c[k - 1], ligne, courbeDe(p, p.c[k], p.c[k - 1])); branches.push(...p.c); for(const c of p.c) pris.set(c.id, c);
    }
    let tetes = sdm.map(s => s.id); const vides = sdm.filter(s => !(sorties.get(s.id) || 0)); if(vides.length === sdm.length) return null; tetes = tetes.filter(t => !vides.some(v => v.id === t)); const salles = sdm.filter(s => tetes.includes(s.id));

    /* ---------- les répéteurs : là où le signal a déjà beaucoup voyagé ---------- */
    const enfants = {}; for(const [a, b] of liaisons) (enfants[a] = enfants[a] || []).push(b); const apres = id => { let k = 0; for(const e of enfants[id] || []) k += 1 + apres(e); return k; }, lon = (a, b) => { const g = geomLiaisons[ek(a, b)]; let s = 0; for(let i = 1; i < g.length; i++) s += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]); return s; };
    let repeteurs = []; for(let relais = T.relais, k = 0; k < 7; k++, relais *= .84){ repeteurs = []; const visite = (id, d) => { for(const e of enfants[id] || []){ let q = d + lon(id, e); if(q >= relais && apres(e) >= 4){ repeteurs.push(e); q = 0; } visite(e, q); } }; for(const t of tetes) visite(t, 0); if(repeteurs.length >= (taille === 'petite' ? 2 : taille === 'moyenne' ? 4 : 6)) break; }
    if(repeteurs.length < 2) return null;

    /* ---------- les transfos et les câbles électriques : chacun alimente les canons les plus proches (par le câble) ---------- */
    const nt = ent(...T.transfos), dist = src => { const d = new Map([[src.id, 0]]), F = [src]; while(F.length){ F.sort((a, b) => d.get(a.id) - d.get(b.id)); const x = F.shift(); for(const y of voisins.get(x.id) || []){ if(y.zone === 'SDM') continue; const e = d.get(x.id) + lon(x.id, y.id); if(e < (d.get(y.id) ?? 1e9)){ d.set(y.id, e); F.push(y); } } } return d; };
    const pres = s => canons.reduce((m, c) => Math.hypot(c.x - s.x, c.y - s.y) < Math.hypot(m.x - s.x, m.y - s.y) ? c : m), ancres = [], D = []; const poserAncre = c => { ancres.push(c); D.push(dist(c)); }; poserAncre(pres(salles[0]));
    while(ancres.length < nt || canons.some(c => D.every(d => !d.has(c.id)))){ let best = null, bd = -1; for(const c of canons){ const d = Math.min(...D.map(q => q.get(c.id) ?? 1e7)), b = d * (.7 + .3 * r()); if(b > bd){ bd = b; best = c; } } if(ancres.includes(best) || ancres.length > nt + 3) break; // on recule un peu vers le milieu de ce qu'il va nourrir
      let c = best; for(let k = 0; k < 4; k++){ const v = (voisins.get(c.id) || []).filter(q => q.zone !== 'SDM').sort((a, b) => Math.min(...D.map(q => q.get(a.id) ?? 1e7)) - Math.min(...D.map(q => q.get(b.id) ?? 1e7)))[0]; if(!v) break; c = v; } poserAncre(ancres.includes(c) ? best : c); }
    const departs = [], cables = [], geomCables = {}, abris = []; const vu = new Set(), file = [];
    ancres.forEach((c, i) => { const an = entre(0, 6.28), x = r1(clamp(c.x + Math.cos(an) * 46, 12, L - 12)), y = r1(clamp(c.y + Math.sin(an) * 30, 12, H + 30)); departs.push({ id:`d${i + 1}`, nom:`Transfo ${c.zone === '' ? i + 1 : c.zone}`, couleur:COULEURS[i % COULEURS.length], x, y }); cables.push([`src/d${i + 1}`, c.id, 'ab']); if(vu.has(c.id)) return; vu.add(c.id); file.push([c, 0]); });
    { const compte = {}; departs.forEach(d => { compte[d.nom] = (compte[d.nom] || 0) + 1; if(compte[d.nom] > 1) d.nom += ' ' + compte[d.nom]; }); }
    while(file.length){ file.sort((a, b) => a[1] - b[1]); const [x, d] = file.shift(); for(const y of voisins.get(x.id) || []){ if(y.zone === 'SDM' || vu.has(y.id)) continue; vu.add(y.id); cables.push([x.id, y.id, 'ab']); const g = geomLiaisons[ek(x.id, y.id)], sens = g[0][0] === x.x && g[0][1] === x.y; geomCables[ek(x.id, y.id)] = sens ? g : g.slice().reverse(); file.push([y, d + lon(x.id, y.id)]); } }
    if(vu.size !== canons.length) return null;
    pistes.filter((_, i) => i % 3 === 1).slice(0, 4).forEach(p => { const m = p.P[Math.floor(p.P.length * .5)]; abris.push({ nom:`Abri ${p.nom}`, x:r1(m[0] + 34), y:r1(m[1] - 6) }); });

    /* ---------- le décor : le relief, les remontées, la retenue d'eau ---------- */
    const n1 = entre(0, 100), bosse = (x, y) => Math.sin(x * .0031 + n1) * Math.cos(y * .0027 + n1 * 1.3) * .6 + Math.sin(x * .0071 + y * .0053 + n1 * 2) * .3 + Math.sin(x * .013 - y * .011 + n1) * .12, haut = (x, y) => (H - y) / H * 1 + sommets.reduce((s, m) => s + .34 * Math.exp(-((x - m.x) ** 2 + ((y - m.y) * 1.2) ** 2) / (2 * (L * .17) ** 2)), 0) + bosse(x, y) * .085;
    const courbes = [], nx = 56, ny = 46, x0 = -L * .3, x1 = L * 1.3, y0 = -H * .3, y1 = H * 1.3, gx = i => x0 + (x1 - x0) * i / nx, gy = j => y0 + (y1 - y0) * j / ny, G = Array.from({ length:(nx + 1) * (ny + 1) }, (_, k) => haut(gx(k % (nx + 1)), gy(Math.floor(k / (nx + 1)))));
    for(let n = -4; n < 34; n++){ const v = n * .055, S = []; for(let j = 0; j < ny; j++) for(let i = 0; i < nx; i++){ const a = G[j * (nx + 1) + i], b = G[j * (nx + 1) + i + 1], c = G[(j + 1) * (nx + 1) + i + 1], d = G[(j + 1) * (nx + 1) + i], P = []; if((a > v) !== (b > v)) P.push([lerp(gx(i), gx(i + 1), (v - a) / (b - a)), gy(j)]); if((b > v) !== (c > v)) P.push([gx(i + 1), lerp(gy(j), gy(j + 1), (v - b) / (c - b))]); if((c > v) !== (d > v)) P.push([lerp(gx(i), gx(i + 1), (v - d) / (c - d)), gy(j + 1)]); if((d > v) !== (a > v)) P.push([gx(i), lerp(gy(j), gy(j + 1), (v - a) / (d - a))]); for(let k = 0; k + 1 < P.length; k += 2) S.push(r1(P[k][0]), r1(P[k][1]), r1(P[k + 1][0]), r1(P[k + 1][1])); } if(S.length) courbes.push({ forte:n % 5 === 0, S }); }
    const remontees = [], types = ['Télésiège', 'Télésiège', 'Téléski', 'Télécabine']; for(const p of pistes.slice().sort((a, b) => b.lg - a.lg)){ if(remontees.length >= T.remontees) break; const a = p.P[p.P.length - 1], b = p.P[0], dx = entre(-40, 40); if(remontees.some(m => Math.hypot(m.a[0] - a[0], m.a[1] - a[1]) + Math.hypot(m.b[0] - b[0], m.b[1] - b[1]) < 420)) continue; remontees.push({ nom:`${types[Math.floor(r() * 4)]} ${p.nom}`, a:[r1(a[0] + dx), r1(a[1] - 18)], b:[r1(b[0] + dx * .6), r1(b[1] - 10)] }); }
    const s0 = salles[0], retenue = { x:r1(s0.x + (s0.x > L / 2 ? 150 : -150)), y:r1(s0.y - 26), rx:78, ry:42 };
    const nomS = `${NOMS_A[Math.floor(r() * NOMS_A.length)]} ${NOMS_B[Math.floor(r() * NOMS_B.length)]}`, alt0 = ent(120, 190) * 10;
    return { hasard:true, graine, taille, nom:nomS, altitude:[alt0, alt0 + Math.round(H * entre(.3, .42) / 10) * 10], canons:[...canons.map(({ s, ...c }) => c), ...salles], tetes, repeteurs, liaisons, geomLiaisons, departs, cables, geomCables, traces:[], abris,
      pistes:pistes.map(p => ({ nom:p.nom, couleur:p.couleur, pts:p.P.map(([x, y]) => [r1(x), r1(y)]) })), remontees, courbes, retenue, sommets:sommets.map(s => ({ x:r1(s.x), y:r1(s.y) })) };
  }
  // On garde le premier essai où le signal arrive partout et où chaque sorte de panne peut se tirer
  function generer(graine, taille, moteur){
    if(!TAILLES[taille]) taille = 'moyenne'; graine = graine >>> 0 || 1;
    for(let k = 0; k < 60; k++){
      const R = essai((graine + Math.imul(k, 2654435761)) >>> 0, taille); if(!R) continue; R.graine = graine; R.essais = k + 1;
      const S = moteur(R), niv = S.VRAIS.map(c => S.NORMAL[c.id] || 0).sort((a, b) => a - b); if(niv[0] < S.SEUIL + 10) continue;
      // une liaison abîmée doit faire taire des canons au loin : sa perte dépend de la longueur des tronçons
      R.abime = Math.min(.4, S.SEUIL / niv[Math.floor(niv.length * .12)] * .98); const S2 = moteur(R); if(S2.jouable()) return S2;
    }
    return null;
  }
  return { TAILLES, generer, essai };
})();
