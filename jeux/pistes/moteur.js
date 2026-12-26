/* Plan des pistes : les règles, sans aucun dessin (le jeu et le robot de réglage s'en servent).
   La partie G est un objet simple, enregistré tel quel ; ce qui commence par _ est recalculé et jamais enregistré.
   - Un nœud : un lieu (forme 0 à 6), une gare de remontée ou un carrefour, avec les skieurs qui y attendent (att).
   - Une piste : une ligne qui descend, avec ses arrêts (stops : nœud et distance depuis le haut). Sa couleur vient de sa pente moyenne.
   - Une remontée : du nœud bas a au nœud haut b, avec ses véhicules.
   - L'argent : les skieurs paient en arrivant à destination ; tout s'achète (remontées, améliorations, pistes au km, accueil) et s'entretient chaque semaine.
   - Un skieur { f, n } : f = la forme du lieu où il veut aller, n = son niveau, la piste la plus dure qu'il accepte (0 verte … 3 noire). */
(R => {
  'use strict';
  const { monde, tirage, METRES, clamp, CARTES, carteDefi } = R.PISTES_CARTES;
  const JOUR = 11, SEMAINE = 7 * JOUR, TOL = 24;          // secondes ; TOL : ce qu'une piste peut remonter (m)
  const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const COULEURS = [{ n:'verte', max:.17, v:40 }, { n:'bleue', max:.28, v:50 }, { n:'rouge', max:.4, v:62 }, { n:'noire', max:9, v:78 }];
  // prix : ce que paie un client qui arrive là (€)
  const FORMES = [{ n:'Village', d:'en bas', prix:9 }, { n:'Point de vue', d:'tout en haut', prix:9 }, { n:'Restaurant', d:'à mi-pente', prix:12 }, { n:'Snowpark', d:'à mi-pente', prix:11 }, { n:'Igloo', d:'à mi-pente', prix:14 }, { n:'Refuge', d:'en altitude', prix:14 }, { n:'Luge', d:'vers le bas', prix:12 }];
  // rangs de hauteur (0 = le bas de la zone, 1 = la crête au-dessus) où chaque lieu peut apparaître
  const RANGS = [[0, .3], [.84, 1], [.35, .85], [.35, .8], [.3, .8], [.62, .97], [.12, .5]];
  // max : longueur (unités) ; v : vitesse ; esp : écart entre deux véhicules ; places : à chaque niveau d'amélioration ; descend : prend aussi des gens vers le bas ;
  // survole : passe au-dessus des lacs et des rochers ; fixe et auKm : prix de construction (€)
  const REM = {
    teleski:{ n:'Téléski', max:300, v:44, esp:92, places:[1, 2], fixe:80, auKm:50, d:'court et pas cher ; ne survole ni lac ni rocher' },
    telesiege:{ n:'Télésiège', max:470, v:40, esp:180, places:[3, 4, 6], survole:true, fixe:150, auKm:65, d:'3 places ; passe partout' },
    telecabine:{ n:'Télécabine', max:720, v:55, esp:330, places:[6, 8, 10], survole:true, descend:true, fixe:300, auKm:85, d:'6 places, long ; on peut aussi redescendre avec' },
    telepherique:{ n:'Téléphérique', max:1500, v:66, places:[18, 28, 40], arret:4, cabines:true, survole:true, descend:true, fixe:560, auKm:100, d:'2 grandes cabines, aussi loin qu\'on veut, monte et descend' },
  };
  const VITESSES = [1, 1.25, 1.5];                                     // les trois niveaux de vitesse d'une remontée
  const NOMS_P = ['Les Marmottes', 'La Combe', 'Les Cèpes', 'Le Chamois', 'La Familiale', 'Le Couloir', 'Les Mélèzes', 'L\'Écureuil', 'La Directe', 'Les Myrtilles', 'Le Mur', 'La Balade', 'Les Clarines', 'La Forêt', 'Le Goulet', 'Les Edelweiss', 'La Croix', 'Le Hibou', 'Les Bouquetins', 'La Bergerie', 'Le Lièvre', 'Les Arolles', 'La Source', 'L\'Aigle', 'Les Lutins', 'La Cascade', 'Le Renard', 'Les Gentianes', 'La Crête', 'Le Vallon', 'Les Isards', 'Le Tétras', 'La Lune', 'Les Fées', 'Le Loup', 'Les Sources', 'Le Belvédère', 'La Mouflonne', 'Les Granges', 'Le Rocher', 'La Traverse', 'Les Framboises', 'Le Plateau', 'La Moraine', 'Les Genévriers', 'L\'Hermine', 'Le Sérac', 'Les Pastourelles', 'La Bosse', 'Le Pic', 'La Vallée', 'Les Oursons'];
  const NOMS_R = ['du Sommet', 'des Alpages', 'du Soleil', 'des Cimes', 'de l\'Ours', 'du Plan', 'des Neiges', 'du Lac', 'des Crêtes', 'du Bois', 'de l\'Aiguille', 'des Chalets', 'du Col', 'des Pierres', 'de l\'Aurore', 'du Vallon', 'des Marmottes', 'du Mont', 'des Étoiles', 'du Grand Pré', 'de la Tour', 'des Sapins', 'du Vent', 'de la Lune', 'des Aigles', 'du Torrent', 'de la Dent', 'des Vachers', 'du Cairn', 'de l\'Épaule'];
  const CAP_LIEU = 8, CAP_GARE = 12, CAP_TPH = 20, DEBORDE = 36;      // skieurs qui attendent, puis secondes de débordement
  const DEPART = 2100, PISTE_KM = 30, ENT_KM = 3, RENDU = .8;          // € : au départ, un km de piste, son entretien par semaine ; part rendue quand on enlève une remontée
  const ENT_REM = .045, USURE = .04;                                    // entretien d'une remontée par semaine : 4,5 % de ce qu'elle a coûté ; tout l'entretien monte de 4 % par semaine
  const ACCUEIL = [{ cap:8 }, { cap:13, prix:120 }, { cap:19, prix:220 }];   // la place pour attendre à un lieu, agrandie en deux fois
  const dix = v => Math.round(v / 10) * 10, kmDe = L => L * METRES / 1000;
  const ici = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const hasard = G => tirage(G);
  const evt = (G, o) => { (G._ev || (G._ev = [])).push(o); };

  /* ---------- Nouvelle partie ---------- */
  function carteDe(G){ return G.mode === 'defi' ? carteDefi(G.jour) : CARTES.find(c => c.id === G.carte) || CARTES[0]; }
  function preparer(G){ G._M = monde(carteDe(G), G.paysage, G.petit); G._nav = null; G._ev = []; G._tNav = 0; return G; }
  function nouvelle(carte, o = {}){
    const G = { v:3, carte, mode:o.mode || 'normal', jour:o.jour || '', paysage:!!o.paysage, graine:o.graine ?? (Math.random() * 1e9 | 0), t:0, score:0, semaine:1, fin:null, argent:0, bil:{ rec:0, dep:0 }, hist:[],
      noeuds:{}, pistes:[], rem:[], glisse:[], idn:1, tLieu:26, tSk:2, st:{ gagne:0, montes:0, posees:0, tracees:0, max:0 } };
    if(G.mode === 'defi') G.graine = [...G.jour].reduce((s, c) => s * 33 + c.charCodeAt(0) | 0, 5);
    preparer(G); G.argent = dix(DEPART * (carteDe(G).bourse || 1));
    premiersLieux(G); G._nav = null; G._ev = [];
    return G;
  }
  // ce qu'on enregistre
  const enregistrable = G => JSON.stringify(G, (k, v) => k[0] === '_' || k === 'cum' ? undefined : typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
  const restaurer = txt => { const G = JSON.parse(typeof txt === 'string' ? txt : JSON.stringify(txt)); for(const p of G.pistes) p.cum = cumul(p.pts); if(G.v === 2){ G.v = 3; G.petit = true; } return preparer(G); };
  // la zone où les lieux apparaissent (et que la vue montre) : le bas de la montagne d'abord, puis elle grandit sans à-coups,
  // comme la vue recule dans Mini Metro ; toute la montagne après neuf semaines
  const etendue = G => clamp(G.t / (9 * SEMAINE), 0, 1);
  function zone(G){ const M = G._M, k0 = M.paysage ? .55 : .47, k = G.petit ? clamp(.7 + G.t / SEMAINE * .06, 0, 1) : k0 + (1 - k0) * etendue(G), w = M.W * k, h = M.bas * k, m = 14; return { x0:(M.W - w) / 2 + m, y0:Math.max(M.bas - h + m, M.sommet - 12), x1:(M.W + w) / 2 - m, y1:M.bas - m }; }

  /* ---------- Les lieux ---------- */
  function noeud(G, x, y, lieu = null){ const id = G.idn++, n = { id, x, y, z:G._M.alt(x, y), lieu, att:[], deb:0, dep:0 }; G.noeuds[id] = n; return n; }
  const lieux = G => Object.values(G.noeuds).filter(n => n.lieu !== null);
  function placer(G, f, pres, dMin, dMax){
    const M = G._M, Z = zone(G), ecart = G.petit ? 92 : 92 + 45 * etendue(G); let mieux = null;     // plus la vue recule, plus les lieux s'espacent
    for(let k = 0; k < 500; k++){
      const x = Z.x0 + (Z.x1 - Z.x0) * hasard(G), y = Z.y0 + (Z.y1 - Z.y0) * hasard(G), haut = Math.max(Z.y0, M.crete(x) + 33), q = (Z.y1 - y) / Math.max(60, Z.y1 - haut), r = RANGS[f], jeu = k > 250 ? (k - 250) / 250 * .4 : 0;
      if(q < r[0] - jeu || q > r[1] + jeu || M.interdit(x, y, 26)) continue;
      let d = 1e9; for(const n of Object.values(G.noeuds)) d = Math.min(d, Math.hypot(n.x - x, n.y - y) * (n.lieu === null ? 1.6 : 1));
      if(pres){ const e = Math.hypot(pres.x - x, pres.y - y); if(e < dMin || e > dMax) continue; }
      let dp = 1e9; for(const p of G.pistes) if(!p.fan) for(let i = 0; i < p.pts.length; i += 4) dp = Math.min(dp, Math.hypot(p.pts[i][0] - x, p.pts[i][1] - y));
      if(d < ecart - jeu * 90 || dp < 34 - jeu * 50) continue;
      const note = Math.min(d, ecart + 80) + hasard(G) * 60; if(!mieux || note > mieux.note) mieux = { x, y, note };
      if(mieux && k > 60 && k < 250) break;
    }
    return mieux && noeud(G, mieux.x, mieux.y, f);
  }
  function premiersLieux(G){
    let v = null, s = null;
    for(let e = 0; e < 30 && !s; e++){ if(v) delete G.noeuds[v.id]; v = placer(G, 0); s = v && placer(G, 1, v, 240, 455); }
    if(!s) s = placer(G, 1);
    placer(G, 2, s, 120, 420) || placer(G, 2);
  }
  // les suivants : d'abord les formes courantes, puis des lieux plus rares
  function nouveauLieu(G){
    const L = lieux(G), nb = f => L.filter(n => n.lieu === f).length; if(L.length >= (G.petit ? 30 : 36)) return null;
    const S = G.semaine, poids = [1.7, 1.7, 2.5, S >= 2 ? (nb(3) ? 1 : 4) : 0, S >= 4 ? (nb(4) ? .4 : 4) : 0, S >= 6 ? (nb(5) ? .4 : 4) : 0, S >= 8 ? (nb(6) ? .4 : 4) : 0].map((p, f) => p / (1 + nb(f) * .35));
    let q = hasard(G) * poids.reduce((a, b) => a + b, 0), f = 0; while(f < 6 && (q -= poids[f]) > 0) f++;
    const n = placer(G, f); if(n){ n.neuf = G.t; G._nav = null; evt(G, { k:'lieu', n:n.id }); }
    return n;
  }

  /* ---------- Trouver ce qu'il y a sous le doigt ---------- */
  function surPiste(G, x, y, r, sauf){
    let m = null;
    for(const p of G.pistes){ if(p.fan || p.id === sauf) continue;
      for(let i = 1; i < p.pts.length; i++){ const a = p.pts[i - 1], b = p.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1), px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(px - x, py - y);
        if(d < r && (!m || d < m.d)) m = { p, s:p.cum[i - 1] + Math.sqrt(l) * t, x:px, y:py, d }; } }
    return m;
  }
  function surRemontee(G, x, y, r){
    let m = null;
    for(const q of G.rem){ if(q.fan) continue; const a = G.noeuds[q.a], b = G.noeuds[q.b], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y); if(d < r && (!m || d < m.d)) m = { q, d }; }
    return m;
  }
  const utile = (G, n) => n.lieu !== null || G.pistes.some(p => !p.fan && p.stops.some(s => s.n === n.id)) || G.rem.some(q => !q.fan && (q.a === n.id || q.b === n.id));
  function surNoeud(G, x, y, r, sauf){ let m = null; for(const n of Object.values(G.noeuds)){ if(n.id === sauf || !utile(G, n)) continue; const d = Math.hypot(n.x - x, n.y - y) - (n.lieu !== null ? 6 : 0); if(d < r && (!m || d < m.d)) m = { n, d }; } return m; }
  // d'abord un nœud, sinon une piste
  function accroche(G, x, y, r, sauf){ const a = surNoeud(G, x, y, r, sauf); if(a) return { n:a.n, x:a.n.x, y:a.n.y }; const b = surPiste(G, x, y, r * .8); return b ? { p:b.p, s:b.s, x:b.x, y:b.y } : null; }

  /* ---------- Tracer une piste ---------- */
  const longueur = p => { let l = 0; for(let i = 1; i < p.length; i++) l += ici(p[i - 1], p[i]); return l; };
  function decouper(p, pas){ const r = [p[0].slice()]; let reste = pas; for(let i = 1; i < p.length; i++){ let a = p[i - 1]; const b = p[i]; let l = ici(a, b); while(l >= reste){ const t = reste / l; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; r.push(a); l = ici(a, b); reste = pas; } reste -= l; } const f = p[p.length - 1]; if(ici(r[r.length - 1], f) < pas * .4 && r.length > 1) r.pop(); r.push(f.slice()); return r; }
  function adoucir(p, n){ for(let k = 0; k < n; k++){ const q = p.map(v => v.slice()); for(let i = 1; i < p.length - 1; i++) for(const j of [0, 1]) q[i][j] = (p[i - 1][j] + 2 * p[i][j] + p[i + 1][j]) / 4; p = q; } return p; }
  const cumul = p => { const c = [0]; for(let i = 1; i < p.length; i++) c.push(c[i - 1] + ici(p[i - 1], p[i])); return c; };
  const kmUtilises = G => G.pistes.reduce((s, p) => s + (p.fan ? 0 : p.L), 0);
  const prixPiste = L => Math.max(5, Math.round(kmDe(L) * PISTE_KM / 5) * 5);
  const payer = (G, p) => { G.argent -= p; G.bil.dep += p; };
  const couleurDe = pente => pente < COULEURS[0].max ? 0 : pente < COULEURS[1].max ? 1 : pente < COULEURS[2].max ? 2 : 3;
  // brut : les points du doigt ; ra : la distance d'accrochage (plus grande quand la carte est petite à l'écran)
  // Rend toujours ce qu'on peut montrer ({ pts, L, pente, coul }) ; ok = la piste peut être ouverte, sinon raison
  function analyser(G, brut, ra = 26){
    const M = G._M, Z = { x0:4, y0:4, x1:M.W - 4, y1:M.H - 4 };
    const dep = accroche(G, brut[0][0], brut[0][1], ra); if(!dep) return { ok:false, raison:'depart', pts:[] };
    const reste = Math.max(0, (G.argent + 2) / PISTE_KM * 1000 / METRES), z0 = M.alt(dep.x, dep.y); let pts = [[dep.x, dep.y]], zmin = z0, L = 0, bloque = null, bx = null, court = false;
    // un morceau tout droit est-il possible (ni lac ni rocher, et ça ne remonte pas) ?
    const passe = (a, b) => { const l = ici(a, b), n = Math.max(1, Math.ceil(l / 7)); let zm = zmin; for(let i = 1; i <= n; i++){ const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n, z = M.alt(x, y), q = M.interdit(x, y); if(q) return q; if(z > zm + TOL) return 'monte'; zm = Math.min(zm, z); } return ''; };
    const doigt = decouper(brut.length > 1 ? brut : [brut[0], brut[0]], 6);
    for(let i = 1; i < doigt.length; i++){
      const d = doigt[i], a = pts[pts.length - 1], l = ici(a, d); if(l < 5) continue;
      const q = [clamp(d[0], Z.x0, Z.x1), clamp(d[1], Z.y0, Z.y1)], r = passe(a, q);
      if(r){ bloque = r; bx = q; continue; }
      if((L + l) > reste){ court = true; break; }
      pts.push(q); L += l; zmin = Math.min(zmin, M.alt(q[0], q[1])); bloque = null;
    }
    // l'arrivée : ce qu'il y a sous le doigt
    const f = brut[brut.length - 1]; let arr = court ? null : accroche(G, f[0], f[1], ra, dep.n && dep.n.id), mauvais = null;
    if(arr){
      const a = pts[pts.length - 1];
      if(arr.p && dep.p && arr.p === dep.p && arr.s < dep.s + 25) arr = null;
      else if(arr.p && dep.n && arr.p.stops.some(s => s.n === dep.n.id && arr.s < s.s + 25)) arr = null;
      else {
        // on peut revenir un peu en arrière dans le tracé pour rejoindre l'arrivée proprement
        let k = pts.length - 1, r = passe(a, [arr.x, arr.y]);
        if(r){ mauvais = r; arr = null; }
        else { while(k > 1 && ici(pts[k], [arr.x, arr.y]) < 12) { pts.pop(); k--; } pts.push([arr.x, arr.y]); }
      }
    }
    if(pts.length < 2) return { ok:false, raison:bloque || mauvais || 'court', pts, bx, dep };
    pts = adoucir(decouper(pts, 6), 5);
    // en passant près d'un lieu ou d'une gare, la piste s'y arrête : on la tire jusqu'à lui
    const cum0 = cumul(pts), passages = [];
    for(const n of Object.values(G.noeuds)){ if(!utile(G, n) || (dep.n && n.id === dep.n.id) || (arr && arr.n && n.id === arr.n.id)) continue;
      const rr = n.lieu !== null ? 27 : 18; let m = rr, i0 = -1; for(let i = 1; i < pts.length - 1; i++){ const d = Math.hypot(pts[i][0] - n.x, pts[i][1] - n.y); if(d < m){ m = d; i0 = i; } }
      if(i0 < 0 || cum0[i0] < 22 || cum0[cum0.length - 1] - cum0[i0] < 22) continue;
      const dx = n.x - pts[i0][0], dy = n.y - pts[i0][1]; for(let i = 1; i < pts.length - 1; i++){ const e = Math.abs(cum0[i] - cum0[i0]) / 60; if(e < 1){ const w = (1 - e * e) ** 2; pts[i][0] += dx * w; pts[i][1] += dy * w; } }
      passages.push({ n, i:i0 }); }
    const cum = cumul(pts); L = cum[cum.length - 1];
    const zf = M.alt(pts[pts.length - 1][0], pts[pts.length - 1][1]), pente = Math.max(0, (z0 - zf) / (L * METRES)), coul = couleurDe(pente);
    const o = { pts, cum, L, pente, coul, dep, arr, passages, bx:bloque ? bx : null, bloque, z0, z1:zf, prix:prixPiste(L) };
    if(!arr) return { ...o, ok:false, raison:court ? 'argent' : mauvais || bloque || 'fin' };
    if(L < 40) return { ...o, ok:false, raison:'court' };
    if(z0 - zf < 15) return { ...o, ok:false, raison:'plat' };
    if(o.prix > G.argent) return { ...o, ok:false, raison:'argent' };
    return { ...o, ok:true, raison:'' };
  }
  // un arrêt de plus sur une piste (carrefour, gare ou lieu)
  function arret(G, p, n, s){ if(p.stops.some(q => q.n === n.id)) return; p.stops.push({ n:n.id, s }); p.stops.sort((a, b) => a.s - b.s); for(const g of G.glisse) if(g.p === p.id) g.k = p.stops.findIndex(q => q.s > g.s + .01); }
  const finDe = (G, e) => { if(e.n) return e.n; const s = e.p.stops.find(q => Math.abs(q.s - e.s) < 16 && G.noeuds[q.n]); if(s) return G.noeuds[s.n]; const n = noeud(G, e.x, e.y); arret(G, e.p, n, e.s); return n; };
  function croise(a, b, c, d){ const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], q = x1 * y2 - y1 * x2; if(Math.abs(q) < 1e-9) return null; const t = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / q, u = ((c[0] - a[0]) * y1 - (c[1] - a[1]) * x1) / q; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null; }
  function nomLibre(liste, pris, G){ const l = liste.filter(n => !pris.has(n)); return (l.length ? l : liste)[Math.floor(hasard(G) * (l.length || liste.length))]; }
  function ouvrir(G, A){
    if(!A.ok) return null;
    const a = finDe(G, A.dep), b = finDe(G, A.arr); if(a === b) return null;
    A.pts[0] = [a.x, a.y]; A.pts[A.pts.length - 1] = [b.x, b.y];
    const p = { id:G.idn++, nom:nomLibre(NOMS_P, new Set(G.pistes.map(q => q.nom)), G), coul:A.coul, pente:A.pente, L:A.L, z0:A.z0, z1:A.z1, pts:A.pts.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]), cum:A.cum, stops:[{ n:a.id, s:0 }, { n:b.id, s:A.L }], prix:A.prix, fan:false };
    for(const q of A.passages) arret(G, p, q.n, A.cum[q.i]);
    // un croisement avec une autre piste devient un carrefour : on peut passer de l'une à l'autre
    for(const q of G.pistes){ if(q.fan) continue;
      for(let i = 1; i < p.pts.length; i++) for(let j = 1; j < q.pts.length; j++){
        const u = p.pts[i - 1], v = p.pts[i], c = q.pts[j - 1], d = q.pts[j]; if(Math.abs(u[0] - c[0]) > 14 || Math.abs(u[1] - c[1]) > 14) continue;
        const x = croise(u, v, c, d); if(!x) continue;
        const s1 = p.cum[i - 1] + (p.cum[i] - p.cum[i - 1]) * x[0], s2 = q.cum[j - 1] + (q.cum[j] - q.cum[j - 1]) * x[1], pt = [u[0] + (v[0] - u[0]) * x[0], u[1] + (v[1] - u[1]) * x[0]];
        const v1 = p.stops.find(k => Math.abs(k.s - s1) < 18), v2 = q.stops.find(k => Math.abs(k.s - s2) < 18);
        if(v1 && v2) continue; if(v1){ arret(G, q, G.noeuds[v1.n], s2); continue; } if(v2){ arret(G, p, G.noeuds[v2.n], s1); continue; }
        const n = noeud(G, pt[0], pt[1]); arret(G, p, n, s1); arret(G, q, n, s2);
      } }
    G.pistes.push(p); payer(G, p.prix); G.st.tracees++; G._nav = null; evt(G, { k:'piste', p:p.id });
    return p;
  }

  /* ---------- Poser une remontée ---------- */
  // plus la station a de remontées, plus la suivante (et chaque amélioration) coûte cher : × 1 au début, × 2 avec 5 remontées, × 4 avec 10
  const hausse = G => { const n = G.rem.filter(q => !q.fan).length; return 1 + .1 * n + .02 * n * n; }, base = (type, L) => REM[type].fixe + kmDe(L) * REM[type].auKm, prixRem = (G, type, L) => dix(base(type, L) * hausse(G));
  // une remontée s'améliore de deux façons : plus de places (np), plus vite (nv) ; le prix suit celui de la construction
  const placesDe = q => REM[q.type].places[q.np || 0], vitDe = q => REM[q.type].v * VITESSES[q.nv || 0];
  function amelioration(G, q, quoi){ const T = REM[q.type], n = (quoi === 'places' ? q.np : q.nv) || 0, l = quoi === 'places' ? T.places : VITESSES; if(n + 1 >= l.length) return null; return { prix:dix(base(q.type, q.L) * hausse(G) * (quoi === 'places' ? [.4, .6] : [.3, .45])[n]), de:l[n], a:l[n + 1] }; }
  function ameliorer(G, id, quoi){ const q = G.rem.find(r => r.id === id && !r.fan), A = q && amelioration(G, q, quoi); if(!A || A.prix > G.argent) return false; payer(G, A.prix); q.prix += A.prix; if(quoi === 'places') q.np = (q.np || 0) + 1; else q.nv = (q.nv || 0) + 1; G._nav = null; evt(G, { k:'ameliore', q:q.id }); return true; }
  // un lieu : un accueil plus grand, pour que plus de monde puisse attendre
  const agrandissement = n => n.lieu !== null && ACCUEIL[(n.na || 0) + 1] || null;
  function agrandir(G, id){ const n = G.noeuds[id], A = n && agrandissement(n); if(!A || A.prix > G.argent) return false; payer(G, A.prix); n.na = (n.na || 0) + 1; evt(G, { k:'ameliore', n:id }); return true; }
  // ce que coûte la station chaque semaine
  const entretien = G => Math.round((1 + USURE * (G.semaine - 1)) * (G.rem.reduce((s, q) => s + (q.fan ? 0 : q.prix * ENT_REM), 0) + kmDe(kmUtilises(G)) * ENT_KM));
  function analyserRem(G, type, a, b, ra = 26){
    const T = REM[type], M = G._M, acc = (q, sauf) => accroche(G, q[0], q[1], ra, sauf) || { x:clamp(q[0], 8, M.W - 8), y:clamp(q[1], 8, M.H - 8) };
    let u = acc(a), v = acc(b, u.n && u.n.id); const zu = M.alt(u.x, u.y), zv = M.alt(v.x, v.y); let bas = u, haut = v, z0 = zu, z1 = zv;
    if(zu > zv){ bas = v; haut = u; z0 = zv; z1 = zu; }
    const L = Math.hypot(u.x - v.x, u.y - v.y), o = { type, bas, haut, L, max:T.max, dz:z1 - z0, u, v, prix:prixRem(G, type, L) };
    const non = raison => ({ ...o, ok:false, raison });
    if(L < 60) return non('court'); if(L > T.max) return non('long'); if(z1 - z0 < 40) return non('plat');
    for(const e of [bas, haut]) if(!e.n && !e.p){ const q = M.interdit(e.x, e.y); if(q && q !== 'rocher') return non(q); }
    if(!T.survole) for(let t = .04; t < .97; t += .02){ const q = M.interdit(u.x + (v.x - u.x) * t, u.y + (v.y - u.y) * t); if(q) return non(q); }
    if(bas.n && haut.n && G.rem.some(q => !q.fan && q.a === bas.n.id && q.b === haut.n.id && q.type === type)) return non('double');
    if(o.prix > G.argent) return non('argent');
    return { ...o, ok:true, raison:'' };
  }
  function poser(G, A){
    if(!A.ok) return null;
    const fin = e => e.n || e.p ? finDe(G, e) : noeud(G, e.x, e.y), a = fin(A.bas), b = fin(A.haut); if(a === b) return null;
    const T = REM[A.type], L = Math.hypot(a.x - b.x, a.y - b.y), q = { id:G.idn++, type:A.type, nom:T.n + ' ' + nomLibre(NOMS_R, new Set(G.rem.map(r => r.nom.slice(REM[r.type].n.length + 1))), G), a:a.id, b:b.id, L, dz:A.dz, prix:A.prix, np:0, nv:0, fan:false, v:[], tot:0 };
    if(T.cabines) q.v = [{ u:0, s:1, att:.6, pax:[] }, { u:L, s:-1, att:.6, pax:[] }];
    else { const n = Math.max(2, Math.round(2 * L / T.esp)); for(let i = 0; i < n; i++) q.v.push({ u:2 * L * i / n, pax:[] }); }
    G.rem.push(q); payer(G, q.prix); G.st.posees++; G._nav = null; evt(G, { k:'remontee', q:q.id });
    return q;
  }

  /* ---------- Effacer (les skieurs déjà partis finissent leur trajet) ---------- */
  function effacerPiste(G, id){ const p = G.pistes.find(q => q.id === id && !q.fan); if(!p) return 0; p.fan = true; G.argent += p.prix; G.bil.dep -= p.prix; G._nav = null; menage(G); evt(G, { k:'efface' }); return p.prix; }
  function effacerRemontee(G, id){ const q = G.rem.find(r => r.id === id && !r.fan); if(!q) return 0; const rendu = dix(q.prix * RENDU); q.fan = true; G.argent += rendu; G.bil.dep -= rendu; G._nav = null; menage(G); evt(G, { k:'efface' }); return rendu; }
  function menage(G){
    G.pistes = G.pistes.filter(p => !p.fan || G.glisse.some(g => g.p === p.id));
    G.rem = G.rem.filter(q => !q.fan || q.v.some(v => v.pax.length));
    const garde = new Set(); for(const p of G.pistes) for(const s of p.stops) garde.add(s.n); for(const q of G.rem){ garde.add(q.a); garde.add(q.b); }
    // un carrefour qui ne sert plus à rien disparaît
    for(const p of G.pistes) p.stops = p.stops.filter((s, i) => { const n = G.noeuds[s.n]; if(i === 0 || i === p.stops.length - 1 || !n || n.lieu !== null || n.att.length || p.fan) return !!n; const nb = G.pistes.filter(o => o.stops.some(k => k.n === s.n)).length + G.rem.filter(o => o.a === s.n || o.b === s.n).length; return nb > 1; });
    for(const g of G.glisse){ const p = G.pistes.find(o => o.id === g.p); if(p) g.k = Math.max(0, p.stops.findIndex(q => q.s > g.s + .01)); }
    garde.clear(); for(const p of G.pistes) for(const s of p.stops) garde.add(s.n); for(const q of G.rem){ garde.add(q.a); garde.add(q.b); }
    for(const n of Object.values(G.noeuds)) if(n.lieu === null && !garde.has(n.id)){
      if(n.att.length){ let m = null; for(const l of lieux(G)){ const d = Math.hypot(l.x - n.x, l.y - n.y); if(!m || d < m.d) m = { l, d }; } for(const s of n.att) if(m && s.f === m.l.lieu) arrive(G, s, m.l); else if(m) m.l.att.push(s); }
      delete G.noeuds[n.id]; }
  }

  /* ---------- Les itinéraires : pour chaque niveau et chaque forme, le chemin le plus rapide depuis chaque nœud ---------- */
  function naviguer(G){
    const ids = Object.keys(G.noeuds).map(Number), N = {}, E = []; G._dist = {};
    const ancien = G._nav;
    for(const p of G.pistes) if(!p.fan) for(let i = 1; i < p.stops.length; i++) E.push({ a:p.stops[i - 1].n, b:p.stops[i].n, w:(p.stops[i].s - p.stops[i - 1].s) / COULEURS[p.coul].v + .5, c:p.coul, e:{ t:'p', id:p.id } });
    for(const q of G.rem) if(!q.fan){
      const T = REM[q.type], vq = vitDe(q), tour = T.cabines ? q.L / vq + T.arret : T.esp / vq, deb = placesDe(q) / tour;
      // l'attente dépend de la file : les skieurs se répartissent entre deux remontées voisines
      const file = (n, d) => { if(!ancien || !G.noeuds[n]) return 0; let k = 0; for(const s of G.noeuds[n].att){ const e = suivant(G, s, n, ancien); if(e && e.id === q.id && e.d === d) k++; } return k; };
      E.push({ a:q.a, b:q.b, w:q.L / vq + tour / 2 + file(q.a, 1) / deb * .7 + 1, c:-1, e:{ t:'r', id:q.id, d:1 } });
      if(T.descend) E.push({ a:q.b, b:q.a, w:q.L / vq + tour / 2 + file(q.b, -1) / deb * .7 + 5, c:-1, e:{ t:'r', id:q.id, d:-1 } });
    }
    const vers = {}; for(const e of E) (vers[e.b] || (vers[e.b] = [])).push(e);
    const formes = new Set(lieux(G).map(n => n.lieu));
    for(const f of formes) for(let l = 0; l < 4; l++){
      const D = {}, S = {}, fait = new Set(), file = []; for(const n of lieux(G)) if(n.lieu === f){ D[n.id] = 0; file.push(n.id); }
      while(file.length){ let m = 0; for(let i = 1; i < file.length; i++) if(D[file[i]] < D[file[m]]) m = i; const n = file.splice(m, 1)[0]; if(fait.has(n)) continue; fait.add(n);
        for(const e of vers[n] || []){ if(e.c > l) continue; const d = D[n] + e.w; if(!(D[e.a] <= d)){ D[e.a] = d; S[e.a] = e.e; file.push(e.a); } } }
      N[l * 10 + f] = S; G._dist[l * 10 + f] = D;
    }
    G._nav = N; G._tNav = G.t + 2.5; return ids.length;
  }
  function suivant(G, s, n, nav = G._nav){ const S = nav && nav[s.n * 10 + s.f]; return S ? S[n] || null : null; }

  /* ---------- Le temps qui passe ---------- */
  function arrive(G, s, n){ if(G.fin) return; const p = FORMES[s.f].prix; G.score++; G.argent += p; G.bil.rec += p; G.st.gagne += p; evt(G, { k:'arrive', n:n.id, f:s.f, l:s.n, p }); }
  function niveauAuHasard(G){ const S = G.semaine, p = S < 2 ? [0, .5, .3, .2] : S < 4 ? [.1, .42, .3, .18] : [.18, .37, .28, .17]; let q = hasard(G); for(let i = 0; i < 4; i++) if((q -= p[i]) < 0) return i; return 1; }
  const weekend = G => { const j = Math.floor(G.t / JOUR) % 7; return j >= 5; };
  // combien de skieurs arrivent par seconde dans toute la station
  function rythme(G){ const n = lieux(G).length, S = (G.t / SEMAINE); return (.2 + .062 * n) * (1 + .1 * S + .018 * S * S) * (S > 12 ? 1.12 ** (S - 12) : 1) * (weekend(G) ? 1.3 : 1); }
  function nouveauSkieur(G){
    const L = lieux(G), formes = [...new Set(L.map(n => n.lieu))]; if(formes.length < 2) return;
    // un nouveau lieu se remplit doucement : on a le temps de le relier
    const poids = L.map(n => (n.lieu === 0 ? 2 : 1) * clamp((G.t - (n.neuf ?? -999) - 6) / 60, 0, 1)); let q = hasard(G) * poids.reduce((a, b) => a + b, 0), i = 0; while(i < L.length - 1 && (q -= poids[i]) > 0) i++;
    const o = L[i], veut = formes.filter(f => f !== o.lieu); if(G.mode === 'zen' && o.att.length >= CAP_LIEU * 2) return;
    // en partant d'ailleurs que d'un village, on veut souvent y revenir
    const w = veut.map(f => f === 0 ? 1.8 : 1); q = hasard(G) * w.reduce((a, b) => a + b, 0); let k = 0; while(k < veut.length - 1 && (q -= w[k]) > 0) k++;
    o.att.push({ f:veut[k], n:niveauAuHasard(G) });
  }
  function capacite(G, n){ const plus = n.lieu !== null ? ACCUEIL[n.na || 0].cap - CAP_LIEU : 0; let c = n.lieu !== null ? CAP_LIEU : CAP_GARE; for(const q of G.rem) if(!q.fan && (q.a === n.id || (q.b === n.id && REM[q.type].descend))) c = Math.max(c, REM[q.type].cabines ? CAP_TPH : CAP_GARE); return c + plus; }
  // un skieur arrive à un nœud : c'est son but, il continue, ou il attend
  function atteindre(G, s, id){ const n = G.noeuds[id]; if(!n) return; if(n.lieu !== null && n.lieu === s.f){ arrive(G, s, n); return; } n.att.push(s); }
  function partir(G, s, id){            // tout de suite sur une piste, si c'est par là
    const n = G.noeuds[id]; if(!n) return false; if(n.lieu !== null && n.lieu === s.f){ arrive(G, s, n); return true; }
    const e = suivant(G, s, id); if(e && e.t === 'p'){ const p = G.pistes.find(q => q.id === e.id && !q.fan), i = p ? p.stops.findIndex(q => q.n === id) : -1; if(i >= 0 && i < p.stops.length - 1){ G.glisse.push({ s:p.stops[i].s, k:i + 1, p:p.id, sk:s, o:hasard(G) }); return true; } }
    n.att.push(s); return true;
  }
  function charger(G, q, n, d, pax, cap){ const nd = G.noeuds[n]; if(!nd || q.fan) return; for(let i = 0; i < nd.att.length && pax.length < cap;){ const e = suivant(G, nd.att[i], n); if(e && e.t === 'r' && e.id === q.id && e.d === d){ pax.push(nd.att.splice(i, 1)[0]); q.tot++; G.st.montes++; } else i++; } }
  function bougerRem(G, q, dt){
    const T = REM[q.type], L = q.L, cap = placesDe(q), vq = vitDe(q);
    if(T.cabines){ for(const v of q.v){ if(v.att > 0){ v.att -= dt; if(v.att > 0) continue; charger(G, q, v.s > 0 ? q.a : q.b, v.s, v.pax, cap); }
        v.u += v.s * vq * dt; const fin = v.s > 0 ? v.u >= L : v.u <= 0;
        if(fin){ v.u = v.s > 0 ? L : 0; const id = v.s > 0 ? q.b : q.a, l = v.pax; v.pax = []; v.s = -v.s; v.att = T.arret; for(const s of l) partir(G, s, id); } } return; }
    for(const v of q.v){ const av = v.u; v.u += vq * dt;
      if(av < L && v.u >= L){ const l = v.pax; v.pax = []; for(const s of l) partir(G, s, q.b); if(T.descend) charger(G, q, q.b, -1, v.pax, cap); }
      if(v.u >= 2 * L){ v.u -= 2 * L; const l = v.pax; v.pax = []; for(const s of l) partir(G, s, q.a); charger(G, q, q.a, 1, v.pax, cap); } }
  }
  // avance la partie de dt secondes ; s'arrête d'elle-même à la fin
  function avancer(G, dt){
    while(dt > 0 && !G.fin){ const h = Math.min(dt, .05); dt -= h; pas(G, h); }
  }
  function pas(G, dt){
    G.t += dt;
    const S = Math.floor(G.t / SEMAINE) + 1;
    if(S > G.semaine){ 
      // le lundi : on paie l'entretien, et on fait les comptes de la semaine
      const e = entretien(G), b = { s:G.semaine, rec:G.bil.rec, dep:G.bil.dep, ent:e }; G.argent -= e; b.reste = G.argent; G.hist.push(b); if(G.hist.length > 12) G.hist.shift(); G.bil = { rec:0, dep:0 }; G.semaine = S; evt(G, { k:'semaine', bilan:b }); }
    if((G.tLieu -= dt) <= 0){ nouveauLieu(G); const n = lieux(G).length; G.tLieu = (n < 5 ? 27 : n < 12 ? 36 : 40) * (.8 + .4 * hasard(G)); }
    if((G.tSk -= dt) <= 0){ nouveauSkieur(G); G.tSk += (.6 + .8 * hasard(G)) / rythme(G); }
    if(!G._nav || G.t > G._tNav) naviguer(G);
    // ceux qui attendent partent sur les pistes, l'un derrière l'autre
    for(const id in G.noeuds){ const n = G.noeuds[id]; if(!n.att.length || G.t < n.dep) continue;
      for(let i = 0; i < n.att.length; i++){ const e = suivant(G, n.att[i], id); if(e && e.t === 'p'){ const s = n.att.splice(i, 1)[0]; partir(G, s, n.id); n.dep = G.t + .16; break; } } }
    // sur les pistes
    let vide = false;
    for(const g of G.glisse){ const p = G.pistes.find(q => q.id === g.p); if(!p){ g.fin = true; continue; }
      g.s += COULEURS[p.coul].v * (.9 + .2 * g.o) * dt;
      while(!g.fin){ if(g.k < 0 || g.k >= p.stops.length){ const d = p.stops[p.stops.length - 1]; atteindre(G, g.sk, d.n); g.fin = true; break; }
        const a = p.stops[g.k]; if(g.s < a.s) break;
        const n = G.noeuds[a.n]; if(n && n.lieu !== null && n.lieu === g.sk.f){ arrive(G, g.sk, n); g.fin = true; break; }
        const e = suivant(G, g.sk, a.n), dernier = g.k === p.stops.length - 1;
        if(!dernier && (p.fan || (e && e.t === 'p' && e.id === p.id))){ g.k++; continue; }
        g.fin = true; partir(G, g.sk, a.n); }
      if(g.fin) vide = true; }
    if(vide){ G.glisse = G.glisse.filter(g => !g.fin); if(G.pistes.some(p => p.fan)) menage(G); }
    for(const q of G.rem) bougerRem(G, q, dt);
    if(G.rem.some(q => q.fan && !q.v.some(v => v.pax.length))) menage(G);
    // les files qui débordent
    let att = 0;
    for(const id in G.noeuds){ const n = G.noeuds[id], c = capacite(G, n); att += n.att.length;
      if(n.att.length > c && G.mode !== 'zen'){ if(!n.deb) evt(G, { k:'deborde', n:n.id }); n.deb = Math.min(1, n.deb + dt / DEBORDE * (1 + (n.att.length - c) * .05)); if(n.deb >= 1){ G.fin = { n:n.id, lieu:n.lieu }; evt(G, { k:'fin', n:n.id }); return; } }
      else if(n.deb) n.deb = Math.max(0, n.deb - dt / DEBORDE * .7); }
    G.st.max = Math.max(G.st.max, att);
  }
  // pourquoi un skieur est-il bloqué ? (pour l'aide) : aucun chemin de son niveau vers une de ces formes
  const bloques = G => { let k = 0; for(const id in G.noeuds) for(const s of G.noeuds[id].att) if(!suivant(G, s, id)) k++; return k; };

  R.PISTES = { JOUR, SEMAINE, JOURS, COULEURS, FORMES, REM, PISTE_KM, VITESSES, METRES, CARTES, nouvelle, preparer, enregistrable, restaurer, zone, etendue, avancer, analyser, ouvrir, analyserRem, poser, effacerPiste, effacerRemontee, surPiste, surRemontee, surNoeud, accroche, lieux, kmUtilises, prixRem, prixPiste, placesDe, couleurDe, amelioration, ameliorer, agrandissement, agrandir, entretien, capacite, naviguer, suivant, weekend, bloques, longueur, carteDe };
})(typeof window !== 'undefined' ? window : globalThis);
