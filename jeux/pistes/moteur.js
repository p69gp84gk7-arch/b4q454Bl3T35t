/* Plan des pistes : les règles, sans aucun dessin (le jeu et le robot de réglage s'en servent).
   La partie G est un objet simple, enregistré tel quel ; ce qui commence par _ est recalculé et jamais enregistré.
   - Un nœud : un lieu (forme 0 à 6), une gare de remontée ou un carrefour, avec les skieurs qui y attendent (att).
   - Une piste : une ligne qui descend, avec ses arrêts (stops : nœud et distance depuis le haut). Sa couleur vient de sa pente moyenne.
   - Une remontée : du nœud bas a au nœud haut b, avec ses véhicules.
   - L'argent : les skieurs paient en arrivant à destination ; tout s'achète (remontées, améliorations, pistes au km, largeur, village, accueil) et s'entretient chaque semaine.
   - Depuis la version 260 : le village grandit (VILLAGE), les pistes ont une largeur (LARGEURS) et un nombre de skieurs maximum, un restaurant n'ouvre
     que quand il est relié (n.ferme), un bonus au choix chaque lundi (G.choix, BONUS), le bac à sable (mode 'sable'), et les conseils (conseil).
   - Un skieur { f, n } : f = la forme du lieu où il veut aller, n = son niveau, la piste la plus dure qu'il accepte (0 verte … 3 noire). */
(R => {
  'use strict';
  const { monde, tirage, METRES, clamp, CARTES, ANCIENNES, carteDefi } = R.PISTES_CARTES;
  const JOUR = 11, SEMAINE = 7 * JOUR, TOL = 24;          // secondes ; TOL : ce qu'une piste peut remonter (m)
  const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const COULEURS = [{ n:'verte', max:.17, v:40 }, { n:'bleue', max:.28, v:50 }, { n:'rouge', max:.4, v:62 }, { n:'noire', max:9, v:78 }];
  // prix : ce que paie un client qui arrive là (€)
  const FORMES = [{ n:'Village', d:'en bas', prix:11 }, { n:'Point de vue', d:'tout en haut', prix:11 }, { n:'Restaurant', d:'à toutes les altitudes', prix:14 }, { n:'Snowpark', d:'à mi-pente', prix:13 }, { n:'Igloo', d:'à mi-pente', prix:16 }, { n:'Refuge', d:'en altitude', prix:16 }, { n:'Luge', d:'vers le bas', prix:14 }];
  // un restaurant selon sa hauteur dans la montagne (0 à 1) : plus il est haut, plus ses clients paient
  const RESTOS = [{ max:.42, n:'Snack des pistes', prix:11 }, { max:.7, n:'Restaurant d\'altitude', prix:15 }, { max:9, n:'Table panoramique', prix:20 }];
  // rangs de hauteur (0 = le bas de la zone, 1 = la crête au-dessus) où chaque lieu peut apparaître
  const RANGS = [[0, .3], [.84, 1], [.22, .94], [.35, .8], [.3, .8], [.62, .97], [.12, .5]];
  // max : longueur (unités) ; v : vitesse ; esp : écart entre deux véhicules ; places : à chaque niveau d'amélioration ; descend : prend aussi des gens vers le bas ;
  // survole : passe au-dessus des lacs et des rochers ; fixe et auKm : prix de construction (€)
  const REM = {
    teleski:{ n:'Téléski', max:300, v:44, esp:92, places:[1, 2], fixe:80, auKm:50, d:'court et pas cher ; ne survole ni lac ni rocher' },
    telesiege:{ n:'Télésiège', max:470, v:40, esp:180, places:[3, 4, 6], survole:true, fixe:150, auKm:65, d:'3 places ; passe partout' },
    telecabine:{ n:'Télécabine', max:720, v:55, esp:330, places:[6, 8, 10], survole:true, descend:true, fixe:300, auKm:85, d:'6 places, long ; on peut aussi redescendre avec' },
    telepherique:{ n:'Téléphérique', max:3000, v:66, places:[18, 28, 40], arret:4, cabines:true, survole:true, descend:true, fixe:560, auKm:100, d:'2 grandes cabines, aussi loin qu\'on veut, monte et descend' },
  };
  const VITESSES = [1, 1.25, 1.5];                                     // les trois niveaux de vitesse d'une remontée
  const NOMS_P = ['Les Marmottes', 'La Combe', 'Les Cèpes', 'Le Chamois', 'La Familiale', 'Le Couloir', 'Les Mélèzes', 'L\'Écureuil', 'La Directe', 'Les Myrtilles', 'Le Mur', 'La Balade', 'Les Clarines', 'La Forêt', 'Le Goulet', 'Les Edelweiss', 'La Croix', 'Le Hibou', 'Les Bouquetins', 'La Bergerie', 'Le Lièvre', 'Les Arolles', 'La Source', 'L\'Aigle', 'Les Lutins', 'La Cascade', 'Le Renard', 'Les Gentianes', 'La Crête', 'Le Vallon', 'Les Isards', 'Le Tétras', 'La Lune', 'Les Fées', 'Le Loup', 'Les Sources', 'Le Belvédère', 'La Mouflonne', 'Les Granges', 'Le Rocher', 'La Traverse', 'Les Framboises', 'Le Plateau', 'La Moraine', 'Les Genévriers', 'L\'Hermine', 'Le Sérac', 'Les Pastourelles', 'La Bosse', 'Le Pic', 'La Vallée', 'Les Oursons'];
  const NOMS_R = ['du Sommet', 'des Alpages', 'du Soleil', 'des Cimes', 'de l\'Ours', 'du Plan', 'des Neiges', 'du Lac', 'des Crêtes', 'du Bois', 'de l\'Aiguille', 'des Chalets', 'du Col', 'des Pierres', 'de l\'Aurore', 'du Vallon', 'des Marmottes', 'du Mont', 'des Étoiles', 'du Grand Pré', 'de la Tour', 'des Sapins', 'du Vent', 'de la Lune', 'des Aigles', 'du Torrent', 'de la Dent', 'des Vachers', 'du Cairn', 'de l\'Épaule'];
  const DEBORDE = 40;                                                   // secondes de débordement avant la fermeture
  const DEPART = 2300, PISTE_KM = 30, ENT_KM = 3, RENDU = .8;          // € : au départ, un km de piste (de 200 unités), son entretien par semaine ; part rendue quand on enlève une remontée
  const ENT_REM = .045, USURE = .04;                                    // entretien d'une remontée par semaine : 4,5 % de ce qu'elle a coûté ; tout l'entretien monte de 4 % par semaine
  // la place pour attendre : un lieu, une gare, et le village qui grandit (où les clients dépensent aussi plus : `plus` €)
  const ACCUEIL = [{ cap:8 }, { cap:13, prix:110 }, { cap:20, prix:210 }, { cap:29, prix:360 }], GARE = [{ cap:12 }, { cap:19, prix:130 }, { cap:28, prix:250 }];
  const VILLAGE = [{ n:'Hameau', cap:10, plus:0 }, { n:'Village', cap:17, prix:160, plus:2 }, { n:'Bourg', cap:26, prix:320, plus:4 }, { n:'Station', cap:38, prix:560, plus:6 }, { n:'Grande station', cap:54, prix:900, plus:9 }];
  // la largeur d'une piste : combien de skieurs en même temps (un tous les ECART_SK unités, × cap), l'épaisseur du trait, et le prix (× celui de la piste, plus 25 €)
  const LARGEURS = [{ n:'normale', cap:1, trait:1 }, { n:'large', cap:1.9, trait:1.6, prix:1.3 }, { n:'boulevard', cap:3.2, trait:2.25, prix:2.4 }], ECART_SK = 17;
  const dix = v => Math.round(v / 10) * 10, kmDe = L => L * METRES / 1000;       // (les prix comptent en unités, pour ne pas changer d'une station à l'autre)
  const ici = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const hasard = G => tirage(G);
  const evt = (G, o) => { (G._ev || (G._ev = [])).push(o); };

  /* ---------- Nouvelle partie ---------- */
  function carteDe(G){ return G.mode === 'defi' ? carteDefi(G.jour) : CARTES.find(c => c.id === G.carte) || ANCIENNES.find(c => c.id === G.carte) || CARTES[0]; }
  function preparer(G){ G._M = monde(carteDe(G), G.paysage, G.petit, G.dessus, G.grand); G._nav = null; G._ev = []; G._tNav = 0; return G; }
  // le bac à sable (et l'ancien mode détente) : rien ne déborde ; dans le bac à sable, l'argent ne compte pas
  const sansFin = G => G.mode === 'sable' || G.mode === 'zen', gratuit = G => G.mode === 'sable', TRESOR = 1e9;
  function nouvelle(carte, o = {}){
    const G = { v:5, grand:true, carte, mode:o.mode || 'normal', jour:o.jour || '', paysage:!!o.paysage, dessus:!!o.dessus, graine:o.graine ?? (Math.random() * 1e9 | 0), t:0, score:0, semaine:1, fin:null, argent:0, bil:{ rec:0, dep:0, n:0 }, hist:[],
      noeuds:{}, pistes:[], rem:[], glisse:[], idn:1, tLieu:36, tSk:2, bon:{}, choix:null, aff:1, st:{ gagne:0, montes:0, posees:0, tracees:0, max:0 } };
    if(G.mode === 'defi') G.graine = [...G.jour].reduce((s, c) => s * 33 + c.charCodeAt(0) | 0, 5);
    preparer(G); G.argent = gratuit(G) ? TRESOR : dix(DEPART * (carteDe(G).bourse || 1));
    premiersLieux(G); for(const n of lieux(G)) if(n.lieu === 2) n.ferme = true; G._nav = null; G._ev = [];
    return G;
  }
  // ce qu'on enregistre
  const enregistrable = G => JSON.stringify(G, (k, v) => k[0] === '_' || k === 'cum' ? undefined : typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
  const restaurer = txt => { const G = JSON.parse(typeof txt === 'string' ? txt : JSON.stringify(txt)); for(const p of G.pistes) p.cum = cumul(p.pts); if(G.v === 2){ G.v = 3; G.petit = true; } if(G.v === 3){ G.v = 4; G.bon = {}; G.choix = null; G.aff = 1; } if(G.v === 4) G.v = 5; return preparer(G); };
  // la zone où les lieux apparaissent (et que la vue montre) : le bas de la montagne d'abord, puis elle grandit sans à-coups,
  // comme la vue recule dans Mini Metro ; toute la montagne après vingt semaines (neuf dans les montagnes plus petites d'avant la version 267).
  // Dans le bac à sable, on peut tout découvrir d'un coup (G.tout)
  const DECOUVERTE = 20, etendue = G => G.tout ? 1 : clamp(G.t / ((G._M.vaste > 1 ? DECOUVERTE : 9) * SEMAINE), 0, 1);
  function zone(G){ const M = G._M, k0 = (M.paysage ? .55 : .47) / (M.vaste || 1), k = G.petit ? clamp(.7 + G.t / SEMAINE * .06, 0, 1) : k0 + (1 - k0) * etendue(G), w = M.W * k, h = M.bas * k, m = 14; if(M.dessus){ const cy = M.H * (.72 - .22 * etendue(G)), y0 = clamp(cy - h / 2, 0, M.H - h); return { x0:(M.W - w) / 2 + m, y0:y0 + m, x1:(M.W + w) / 2 - m, y1:y0 + h - m }; } return { x0:(M.W - w) / 2 + m, y0:Math.max(M.bas - h + m, M.sommet - 12), x1:(M.W + w) / 2 - m, y1:M.bas - m }; }

  /* ---------- Les lieux ---------- */
  function noeud(G, x, y, lieu = null){ const id = G.idn++, n = { id, x, y, z:G._M.alt(x, y), lieu, att:[], deb:0, dep:0 }; G.noeuds[id] = n; return n; }
  const lieux = G => Object.values(G.noeuds).filter(n => n.lieu !== null), ouverts = G => lieux(G).filter(n => !n.ferme);
  // la hauteur d'un point dans la montagne, de 0 (le bas) à 1 (la crête au-dessus de lui)
  const hauteur = (G, n) => { const M = G._M; if(M.dessus) return M.rang(n.z); const h = M.crete(n.x) + 33; return clamp((M.bas - n.y) / Math.max(60, M.bas - h), 0, 1); },
    // pour les restaurants : dans une grande montagne, on commence tout en bas ; les tables panoramiques arrivent dès la moitié
    standing = (G, n) => G._M.vaste > 1 ? hauteur(G, n) ** .62 : hauteur(G, n), sorteResto = (G, n) => RESTOS.find(k => standing(G, n) < k.max);
  const nomDe = (G, n) => n.lieu === null ? 'Gare' : n.lieu === 0 ? VILLAGE[n.na || 0].n : n.lieu === 2 && !G.petit ? sorteResto(G, n).n : FORMES[n.lieu].n;
  // ce que paie un client qui arrive là, avec les bonus
  function prixDe(G, n){ const B = G.bon || {}; return (n.lieu === 2 ? sorteResto(G, n).prix + (B.terrasse || 0) * 4 : FORMES[n.lieu].prix + (n.lieu === 0 ? VILLAGE[n.na || 0].plus : 0)) + (B.vip === G.semaine ? 3 : 0); }
  // vue de dessus : la place d'une altitude parmi celles de la zone visible, de 0 (la plus basse) à 1
  function rangZone(G, Z, z){ const M = G._M, c = Math.round(Z.x0 / 12) + '/' + Math.round(Z.y0 / 12); if(!M.rz || M.rz.c !== c){ const T = []; for(let j = 0; j < 22; j++) for(let i = 0; i < 22; i++) T.push(M.alt(Z.x0 + (Z.x1 - Z.x0) * (i + .5) / 22, Z.y0 + (Z.y1 - Z.y0) * (j + .5) / 22)); M.rz = { c, T:T.sort((a, b) => a - b) }; } let a = 0, b = M.rz.T.length; while(a < b){ const m = (a + b) >> 1; if(M.rz.T[m] < z) a = m + 1; else b = m; } return a / M.rz.T.length; }
  function placer(G, f, pres, dMin, dMax){
    const M = G._M, Z = zone(G), ecart = Math.max(62, (G.petit ? 92 : M.vaste > 1 ? 104 + 70 * etendue(G) : 92 + 45 * etendue(G)) - 9 * (G.serre || 0)); let mieux = null;     // plus la vue recule, plus les lieux s'espacent
    for(let k = 0; k < 500; k++){
      const x = Z.x0 + (Z.x1 - Z.x0) * hasard(G), y = Z.y0 + (Z.y1 - Z.y0) * hasard(G), haut = Math.max(Z.y0, M.crete(x) + 33), q = M.dessus ? rangZone(G, Z, M.alt(x, y)) : (Z.y1 - y) / Math.max(60, Z.y1 - haut), r = RANGS[f], jeu = k > 250 ? (k - 250) / 250 * .4 : 0;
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
    const L = lieux(G), nb = f => L.filter(n => n.lieu === f).length; if(L.length >= (G.petit ? 45 : G._M.vaste > 1 ? 120 : 60)) return null;
    const S = G.semaine, poids = [1.7, 1.7, 2.5, S >= 2 ? (nb(3) ? 1 : 4) : 0, S >= 4 ? (nb(4) ? .4 : 4) : 0, S >= 6 ? (nb(5) ? .4 : 4) : 0, S >= 8 ? (nb(6) ? .4 : 4) : 0].map((p, f) => p / (1 + nb(f) * .35));
    let q = hasard(G) * poids.reduce((a, b) => a + b, 0), f = 0; while(f < 6 && (q -= poids[f]) > 0) f++;
    const n = placer(G, f); if(n){ n.neuf = G.t; if(f === 2 && !G.petit) n.ferme = true; G._nav = null; evt(G, { k:'lieu', n:n.id }); }
    else G.serre = Math.min(6, (G.serre || 0) + 1);                      // plus de place : la prochaine fois, les lieux se serrent un peu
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
  const prixPiste = (L, G) => G && G.bon && G.bon.pistes > 0 ? 0 : Math.max(5, Math.round(kmDe(L) * PISTE_KM / 5) * 5);
  const payer = (G, p) => { if(gratuit(G)) return; G.argent -= p; G.bil.dep += p; };
  const couleurDe = pente => pente < COULEURS[0].max ? 0 : pente < COULEURS[1].max ? 1 : pente < COULEURS[2].max ? 2 : 3;
  // brut : les points du doigt ; ra : la distance d'accrochage (plus grande quand la carte est petite à l'écran)
  // Rend toujours ce qu'on peut montrer ({ pts, L, pente, coul }) ; ok = la piste peut être ouverte, sinon raison
  // libre : sans regarder l'argent (pour un conseil)
  function analyser(G, brut, ra = 26, libre = false){
    const M = G._M, TOLm = TOL * M.e, B = G.bon || {}, Z = { x0:4, y0:4, x1:M.W - 4, y1:M.H - 4 };
    const dep = accroche(G, brut[0][0], brut[0][1], ra); if(!dep) return { ok:false, raison:'depart', pts:[] };
    const reste = libre || B.pistes > 0 ? 1e9 : Math.max(0, (G.argent + 2) / PISTE_KM * 1000 / METRES), z0 = M.alt(dep.x, dep.y); let pts = [[dep.x, dep.y]], zmin = z0, L = 0, bloque = null, bx = null, court = false;
    // un morceau tout droit est-il possible (ni lac ni rocher, et ça ne remonte pas) ?
    const passe = (a, b) => { const l = ici(a, b), n = Math.max(1, Math.ceil(l / 7)); let zm = zmin; for(let i = 1; i <= n; i++){ const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n, z = M.alt(x, y), q = M.interdit(x, y); if(q) return q; if(z > zm + TOLm) return 'monte'; zm = Math.min(zm, z); } return ''; };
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
    const zf = M.alt(pts[pts.length - 1][0], pts[pts.length - 1][1]), pente = Math.max(0, (z0 - zf) / (L * M.m)), coul = couleurDe(pente);
    const o = { pts, cum, L, pente, coul, dep, arr, passages, bx:bloque ? bx : null, bloque, z0, z1:zf, prix:prixPiste(L, G) };
    if(!arr) return { ...o, ok:false, raison:court ? 'argent' : mauvais || bloque || 'fin' };
    if(L < 40) return { ...o, ok:false, raison:'court' };
    if(z0 - zf < 15 * M.e) return { ...o, ok:false, raison:'plat' };
    if(!libre && o.prix > G.argent) return { ...o, ok:false, raison:'argent' };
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
    const p = { id:G.idn++, nom:nomLibre(NOMS_P, new Set(G.pistes.map(q => q.nom)), G), coul:A.coul, pente:A.pente, L:A.L, z0:A.z0, z1:A.z1, pts:A.pts.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]), cum:A.cum, stops:[{ n:a.id, s:0 }, { n:b.id, s:A.L }], prix:A.prix, l:0, fan:false };
    if(G.bon.pistes > 0) G.bon.pistes--;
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
  // plus la station a de remontées, plus la suivante (et chaque amélioration) coûte cher : × 1 au début, × 1,6 avec 5 remontées, × 2,7 avec 10, × 6 avec 20 (un peu plus dans une petite montagne)
  const hausse = G => { const n = G.rem.filter(q => !q.fan).length; return 1 + .08 * n + (G._M.vaste > 1 ? .009 : .013) * n * n; }, base = (type, L) => REM[type].fixe + kmDe(L) * REM[type].auKm, offerte = (G, type) => G.bon && G.bon.rem > 0 && (type === 'teleski' || type === 'telesiege'), prixRem = (G, type, L) => offerte(G, type) ? 0 : dix(base(type, L) * hausse(G));
  // une remontée s'améliore de deux façons : plus de places (np), plus vite (nv) ; le prix suit celui de la construction
  const placesDe = q => REM[q.type].places[q.np || 0], vitDe = (q, G) => REM[q.type].v * VITESSES[q.nv || 0] * (G && G.bon ? 1 + .15 * (G.bon.meca || 0) : 1);
  function amelioration(G, q, quoi){ const T = REM[q.type], n = (quoi === 'places' ? q.np : q.nv) || 0, l = quoi === 'places' ? T.places : VITESSES; if(n + 1 >= l.length) return null; return { prix:dix(base(q.type, q.L) * hausse(G) * (quoi === 'places' ? [.4, .6] : [.3, .45])[n]), de:l[n], a:l[n + 1] }; }
  function ameliorer(G, id, quoi){ const q = G.rem.find(r => r.id === id && !r.fan), A = q && amelioration(G, q, quoi); if(!A || A.prix > G.argent) return false; payer(G, A.prix); q.prix += A.prix; if(q.val) q.val += A.prix; if(quoi === 'places') q.np = (q.np || 0) + 1; else q.nv = (q.nv || 0) + 1; G._nav = null; evt(G, { k:'ameliore', q:q.id }); return true; }
  // un lieu, une gare ou le village : plus de place, pour que plus de monde puisse attendre
  const tailles = n => n.lieu === null ? GARE : n.lieu === 0 ? VILLAGE : ACCUEIL, agrandissement = n => tailles(n)[(n.na || 0) + 1] || null;
  function agrandir(G, id, offert){ const n = G.noeuds[id], A = n && agrandissement(n); if(!A || (!offert && A.prix > G.argent)) return false; if(!offert) payer(G, A.prix); n.na = (n.na || 0) + 1; evt(G, { k:'ameliore', n:id }); return true; }
  // une piste plus large : plus de skieurs en même temps
  const placesPiste = p => Math.max(6, Math.round(p.L / ECART_SK * LARGEURS[p.l || 0].cap));
  function elargissement(G, p){ const A = LARGEURS[(p.l || 0) + 1]; return A ? { ...A, prix:G.bon.large > 0 ? 0 : dix(kmDe(p.L) * PISTE_KM * A.prix + 25), de:placesPiste(p), a:placesPiste({ L:p.L, l:(p.l || 0) + 1 }) } : null; }
  function elargir(G, id){ const p = G.pistes.find(q => q.id === id && !q.fan), A = p && elargissement(G, p); if(!A || A.prix > G.argent) return false; payer(G, A.prix); p.prix += A.prix; p.l = (p.l || 0) + 1; if(G.bon.large > 0) G.bon.large--; G._nav = null; evt(G, { k:'ameliore', p:id }); return true; }
  // ce que coûte la station chaque semaine
  // les salaires, chaque lundi : rien dans une petite station, puis un peu plus par client à chaque lieu ouvert (jusqu'à 6,50 €)
  const salaireClient = G => clamp((ouverts(G).length - 5) * .42, 0, 6.5), salaires = G => gratuit(G) ? 0 : Math.round(salaireClient(G) * (G.bil.n || 0));
  const entretien = G => gratuit(G) || G.bon.ent > 0 ? 0 : Math.round((1 + USURE * (G.semaine - 1)) * (G.rem.reduce((s, q) => s + (q.fan ? 0 : (q.val || q.prix) * ENT_REM), 0) + G.pistes.reduce((s, p) => s + (p.fan ? 0 : kmDe(p.L) * (1 + .5 * (p.l || 0))), 0) * ENT_KM));
  function analyserRem(G, type, a, b, ra = 26, libre = false){
    const T = REM[type], M = G._M, acc = (q, sauf) => accroche(G, q[0], q[1], ra, sauf) || { x:clamp(q[0], 8, M.W - 8), y:clamp(q[1], 8, M.H - 8) };
    let u = acc(a), v = acc(b, u.n && u.n.id); const zu = M.alt(u.x, u.y), zv = M.alt(v.x, v.y); let bas = u, haut = v, z0 = zu, z1 = zv;
    if(zu > zv){ bas = v; haut = u; z0 = zv; z1 = zu; }
    const L = Math.hypot(u.x - v.x, u.y - v.y), o = { type, bas, haut, L, max:T.max, dz:z1 - z0, u, v, prix:prixRem(G, type, L) };
    const non = raison => ({ ...o, ok:false, raison });
    if(L < 60) return non('court'); if(L > T.max) return non('long'); if(z1 - z0 < 40 * M.e) return non('plat');
    for(const e of [bas, haut]) if(!e.n && !e.p){ const q = M.interdit(e.x, e.y); if(q && q !== 'rocher') return non(q); }
    if(!T.survole) for(let t = .04; t < .97; t += .02){ const q = M.interdit(u.x + (v.x - u.x) * t, u.y + (v.y - u.y) * t); if(q) return non(q); }
    if(bas.n && haut.n && G.rem.some(q => !q.fan && q.a === bas.n.id && q.b === haut.n.id && q.type === type)) return non('double');
    if(!libre && o.prix > G.argent) return non('argent');
    return { ...o, ok:true, raison:'' };
  }
  function poser(G, A){
    if(!A.ok) return null;
    const fin = e => e.n || e.p ? finDe(G, e) : noeud(G, e.x, e.y), a = fin(A.bas), b = fin(A.haut); if(a === b) return null;
    const T = REM[A.type], L = Math.hypot(a.x - b.x, a.y - b.y), q = { id:G.idn++, type:A.type, nom:T.n + ' ' + nomLibre(NOMS_R, new Set(G.rem.map(r => r.nom.slice(REM[r.type].n.length + 1))), G), a:a.id, b:b.id, L, dz:A.dz, prix:A.prix, np:0, nv:0, fan:false, v:[], tot:0 };
    if(T.cabines) q.v = [{ u:0, s:1, att:.6, pax:[] }, { u:L, s:-1, att:.6, pax:[] }];
    else { const n = Math.max(2, Math.round(2 * L / T.esp)); for(let i = 0; i < n; i++) q.v.push({ u:2 * L * i / n, pax:[] }); }
    if(offerte(G, A.type)){ q.val = dix(base(A.type, L) * hausse(G)); G.bon.rem--; }
    G.rem.push(q); payer(G, q.prix); G.st.posees++; G._nav = null; evt(G, { k:'remontee', q:q.id });
    return q;
  }

  /* ---------- Effacer (les skieurs déjà partis finissent leur trajet) ---------- */
  function effacerPiste(G, id){ const p = G.pistes.find(q => q.id === id && !q.fan); if(!p) return 0; p.fan = true; payer(G, -p.prix); G._nav = null; menage(G); evt(G, { k:'efface' }); return p.prix; }
  function effacerRemontee(G, id){ const q = G.rem.find(r => r.id === id && !r.fan); if(!q) return 0; const rendu = dix(q.prix * RENDU); q.fan = true; payer(G, -rendu); G._nav = null; menage(G); evt(G, { k:'efface' }); return rendu; }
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
    const surP = {}; for(const g of G.glisse) surP[g.p] = (surP[g.p] || 0) + 1;
    // une piste presque pleine est comptée plus longue : les skieurs se répartissent sur les autres
    for(const p of G.pistes) if(!p.fan){ const plein = clamp((surP[p.id] || 0) / placesPiste(p) - .6, 0, .6) * 9; for(let i = 1; i < p.stops.length; i++) E.push({ a:p.stops[i - 1].n, b:p.stops[i].n, w:(p.stops[i].s - p.stops[i - 1].s) / COULEURS[p.coul].v + .5 + (i === 1 ? plein : plein * .5), c:p.coul, e:{ t:'p', id:p.id } }); }
    for(const q of G.rem) if(!q.fan){
      const T = REM[q.type], vq = vitDe(q, G), tour = T.cabines ? q.L / vq + T.arret : T.esp / vq, deb = placesDe(q) / tour;
      // l'attente dépend de la file : les skieurs se répartissent entre deux remontées voisines
      const file = (n, d) => { if(!ancien || !G.noeuds[n]) return 0; let k = 0; for(const s of G.noeuds[n].att){ const e = suivant(G, s, n, ancien); if(e && e.id === q.id && e.d === d) k++; } return k; };
      E.push({ a:q.a, b:q.b, w:q.L / vq + tour / 2 + file(q.a, 1) / deb * .7 + 1, c:-1, e:{ t:'r', id:q.id, d:1 } });
      if(T.descend) E.push({ a:q.b, b:q.a, w:q.L / vq + tour / 2 + file(q.b, -1) / deb * .7 + 5, c:-1, e:{ t:'r', id:q.id, d:-1 } });
    }
    const vers = {}; for(const e of E) (vers[e.b] || (vers[e.b] = [])).push(e); G._arcs = E;
    ouvrirRestos(G, E);
    const ouv = ouverts(G), formes = new Set(ouv.map(n => n.lieu));
    for(const f of formes) for(let l = 0; l < 4; l++){
      const D = {}, S = {}, fait = new Set(), file = []; for(const n of ouv) if(n.lieu === f){ D[n.id] = 0; file.push(n.id); }
      while(file.length){ let m = 0; for(let i = 1; i < file.length; i++) if(D[file[i]] < D[file[m]]) m = i; const n = file.splice(m, 1)[0]; if(fait.has(n)) continue; fait.add(n);
        for(const e of vers[n] || []){ if(e.c > l) continue; const d = D[n] + e.w; if(!(D[e.a] <= d)){ D[e.a] = d; S[e.a] = e.e; file.push(e.a); } } }
      N[l * 10 + f] = S; G._dist[l * 10 + f] = D;
    }
    G._nav = N; G._tNav = G.t + 2.5; return ids.length;
  }
  // tout ce qu'on peut atteindre depuis des nœuds (avant), ou d'où on peut les atteindre (arrière), avec des pistes de couleur c au plus
  function portee(E, ids, c = 3, arriere = false){ const V = new Set(ids), l = [...ids]; while(l.length){ const n = l.pop(); for(const e of E) if(e.c <= c && (arriere ? e.b : e.a) === n){ const m = arriere ? e.a : e.b; if(!V.has(m)){ V.add(m); l.push(m); } } } return V; }
  // un restaurant ouvre quand on peut y aller depuis un village, et en revenir ; on touche une prime, plus grosse en altitude
  const primeDe = (G, n) => 60 + Math.round(standing(G, n) * 10) * 10;
  function ouvrirRestos(G, E){ const F = lieux(G).filter(n => n.ferme); if(!F.length) return; const V = lieux(G).filter(n => n.lieu === 0).map(n => n.id), a = portee(E, V), b = portee(E, V, 3, true);
    for(const n of F) if(a.has(n.id) && b.has(n.id)){ const p = primeDe(G, n); n.ferme = false; n.neuf = G.t - 30; if(!gratuit(G)){ G.argent += p; G.bil.rec += p; } evt(G, { k:'ouvre', n:n.id, p }); } }
  function suivant(G, s, n, nav = G._nav){ const S = nav && nav[s.n * 10 + s.f]; return S ? S[n] || null : null; }

  /* ---------- Le temps qui passe ---------- */
  function arrive(G, s, n){ if(G.fin) return; const p = prixDe(G, n); G.score++; G.bil.n = (G.bil.n || 0) + 1; if(!gratuit(G)){ G.argent += p; G.bil.rec += p; } G.st.gagne += p; evt(G, { k:'arrive', n:n.id, f:s.f, l:s.n, p }); }
  // au début, presque que des débutants ; les rouges et les noirs viennent plus tard. Les moniteurs (bonus) font progresser une partie des clients
  function niveauAuHasard(G){ const S = G.semaine, p = S < 2 ? [0, .72, .2, .08] : S < 4 ? [.08, .52, .27, .13] : [.17, .38, .28, .17]; let q = hasard(G), n = 1; for(let i = 0; i < 4; i++) if((q -= p[i]) < 0){ n = i; break; } if(G.bon.mon && hasard(G) < .3 * G.bon.mon) n = Math.min(3, n + 1); return n; }
  const weekend = G => { const j = Math.floor(G.t / JOUR) % 7; return j >= 5; }, midi = G => { const h = (G.t % JOUR) / JOUR; return h > .32 && h < .58; };
  // combien de skieurs arrivent par seconde dans toute la station : peu au début, puis de plus en plus avec les lieux ouverts et les semaines
  // (une grande montagne a beaucoup plus de lieux : chacun compte un peu moins au-delà de 16, et l'affluence s'emballe plus tard, pour avoir le temps de la découvrir)
  function rythme(G){ const n = ouverts(G).length, S = G.t / SEMAINE, C = carteDur(G), g = G._M.vaste > 1; return (g ? .11 + .043 * Math.min(n, 16) + .025 * Math.max(0, n - 16) : .11 + .043 * n) * (g ? .8 + .1 * S + .0075 * S * S : .8 + .11 * S + .011 * S * S) * 1.1 ** Math.max(0, S - (g ? 16 : 13)) * C * (weekend(G) ? 1 + Math.min(.3, .1 * S) : 1) * (G.bon.calme === G.semaine ? .6 : 1) * (G.aff || 1); }
  const carteDur = G => G._dur || (G._dur = carteDe(G).dur || 1);
  function nouveauSkieur(G){
    const L = ouverts(G), formes = [...new Set(L.map(n => n.lieu))]; if(formes.length < 2) return;
    // un nouveau lieu se remplit doucement : on a le temps de le relier
    const poids = L.map(n => (n.lieu === 0 ? 2.2 : 1) * clamp((G.t - (n.neuf ?? -999) - 8) / 70, 0, 1)); let q = hasard(G) * poids.reduce((a, b) => a + b, 0), i = 0; while(i < L.length - 1 && (q -= poids[i]) > 0) i++;
    const o = L[i], veut = formes.filter(f => f !== o.lieu); if(sansFin(G) && o.att.length >= capacite(G, o) * 1.5) return;
    // en partant d'ailleurs que d'un village, on veut souvent y revenir ; à midi, tout le monde a faim
    const w = veut.map(f => f === 0 ? 1.8 : f === 2 && midi(G) ? 2.4 : 1); q = hasard(G) * w.reduce((a, b) => a + b, 0); let k = 0; while(k < veut.length - 1 && (q -= w[k]) > 0) k++;
    o.att.push({ f:veut[k], n:niveauAuHasard(G) });
  }
  // la place pour attendre à un nœud ; une gare en ajoute un peu, un téléphérique beaucoup
  function capacite(G, n){ let g = 0; for(const q of G.rem) if(!q.fan && (q.a === n.id || (q.b === n.id && REM[q.type].descend))) g = Math.max(g, REM[q.type].cabines ? 12 : 4); return tailles(n)[n.na || 0].cap + (n.lieu === null ? Math.max(0, g - 4) : g) + (n.plus || 0) + (n.lieu !== null ? (G.bon.place || 0) * 3 : 0); }
  // un skieur arrive à un nœud : c'est son but, il continue, ou il attend
  function atteindre(G, s, id){ const n = G.noeuds[id]; if(!n) return; if(n.lieu !== null && !n.ferme && n.lieu === s.f){ arrive(G, s, n); return; } n.att.push(s); }
  // une piste pleine ne prend plus personne en haut ; ceux qui arrivent d'une autre piste (enRoute) passent quand même
  const pleine = (G, p) => (p._n || 0) >= placesPiste(p);
  function partir(G, s, id, enRoute){   // tout de suite sur une piste, si c'est par là
    const n = G.noeuds[id]; if(!n) return false; if(n.lieu !== null && !n.ferme && n.lieu === s.f){ arrive(G, s, n); return true; }
    const e = suivant(G, s, id); if(e && e.t === 'p'){ const p = G.pistes.find(q => q.id === e.id && !q.fan), i = p ? p.stops.findIndex(q => q.n === id) : -1; if(i >= 0 && i < p.stops.length - 1 && (enRoute || !pleine(G, p))){ p._n = (p._n || 0) + 1; G.glisse.push({ s:p.stops[i].s, k:i + 1, p:p.id, sk:s, o:hasard(G) }); return true; } }
    n.att.push(s); return true;
  }
  function charger(G, q, n, d, pax, cap){ const nd = G.noeuds[n]; if(!nd || q.fan) return; for(let i = 0; i < nd.att.length && pax.length < cap;){ const e = suivant(G, nd.att[i], n); if(e && e.t === 'r' && e.id === q.id && e.d === d){ pax.push(nd.att.splice(i, 1)[0]); q.tot++; G.st.montes++; } else i++; } }
  function bougerRem(G, q, dt){
    const T = REM[q.type], L = q.L, cap = placesDe(q), vq = vitDe(q, G);
    if(T.cabines){ for(const v of q.v){ if(v.att > 0){ v.att -= dt; if(v.att > 0) continue; charger(G, q, v.s > 0 ? q.a : q.b, v.s, v.pax, cap); }
        v.u += v.s * vq * dt; const fin = v.s > 0 ? v.u >= L : v.u <= 0;
        if(fin){ v.u = v.s > 0 ? L : 0; const id = v.s > 0 ? q.b : q.a, l = v.pax; v.pax = []; v.s = -v.s; v.att = T.arret; for(const s of l) partir(G, s, id); } } return; }
    for(const v of q.v){ const av = v.u; v.u += vq * dt;
      if(av < L && v.u >= L){ const l = v.pax; v.pax = []; for(const s of l) partir(G, s, q.b); if(T.descend) charger(G, q, q.b, -1, v.pax, cap); }
      if(v.u >= 2 * L){ v.u -= 2 * L; const l = v.pax; v.pax = []; for(const s of l) partir(G, s, q.a); charger(G, q, q.a, 1, v.pax, cap); } }
  }
  // avance la partie de dt secondes ; s'arrête d'elle-même à la fin
  function avancer(G, dt){
    while(dt > 0 && !G.fin && !G.choix){ const h = Math.min(dt, .05); dt -= h; pas(G, h); }
  }
  function pas(G, dt){
    G.t += dt;
    const S = Math.floor(G.t / SEMAINE) + 1;
    if(S > G.semaine){ 
      // le lundi : on paie l'entretien, on fait les comptes de la semaine, et on choisit un bonus
      const e = entretien(G), w = salaires(G), b = { s:G.semaine, rec:G.bil.rec, dep:G.bil.dep, ent:e, sal:w, n:G.bil.n || 0 }; if(!gratuit(G)) G.argent -= e + w; b.reste = G.argent; G.hist.push(b); if(G.hist.length > 12) G.hist.shift(); G.bil = { rec:0, dep:0, n:0 }; G.semaine = S; if(G.bon.ent > 0) G.bon.ent--;
      if(!sansFin(G)) G.choix = tirerBonus(G); evt(G, { k:'semaine', bilan:b }); }
    // un nouveau lieu ; s'il y en a déjà deux d'où personne ne peut partir, on patiente un peu (72 secondes au plus, et seulement au début)
    if((G.tLieu -= dt) <= 0){ if(G.semaine < 9 && (G.att2 || 0) < 8 && isoles(G) >= 2){ G.att2 = (G.att2 || 0) + 1; G.tLieu = 9; } else { G.att2 = 0; const ok = nouveauLieu(G); G.tLieu = ok ? cadence(G) * (.8 + .4 * hasard(G)) / carteDur(G) : 4; } }
    if((G.tSk -= dt) <= 0){ nouveauSkieur(G); G.tSk += (.6 + .8 * hasard(G)) / rythme(G); }
    if(!G._nav || G.t > G._tNav) naviguer(G);
    const PP = new Map(); for(const p of G.pistes){ p._n = 0; PP.set(p.id, p); } for(const g of G.glisse){ const p = PP.get(g.p); if(p) p._n++; }
    // ceux qui attendent partent sur les pistes, l'un derrière l'autre
    for(const id in G.noeuds){ const n = G.noeuds[id]; if(!n.att.length || G.t < n.dep) continue;
      for(let i = 0; i < n.att.length; i++){ const e = suivant(G, n.att[i], id); if(e && e.t === 'p' && PP.has(e.id) && !pleine(G, PP.get(e.id))){ const s = n.att.splice(i, 1)[0]; partir(G, s, n.id); n.dep = G.t + .16; break; } } }
    // sur les pistes
    let vide = false;
    const vP = 1 + .15 * (G.bon.dam || 0);
    for(const g of G.glisse){ const p = PP.get(g.p); if(!p){ g.fin = true; continue; }
      g.s += COULEURS[p.coul].v * vP * (.9 + .2 * g.o) * dt;
      while(!g.fin){ if(g.k < 0 || g.k >= p.stops.length){ const d = p.stops[p.stops.length - 1]; atteindre(G, g.sk, d.n); g.fin = true; break; }
        const a = p.stops[g.k]; if(g.s < a.s) break;
        const n = G.noeuds[a.n]; if(n && n.lieu !== null && !n.ferme && n.lieu === g.sk.f){ arrive(G, g.sk, n); g.fin = true; break; }
        const e = suivant(G, g.sk, a.n), dernier = g.k === p.stops.length - 1;
        if(!dernier && (p.fan || (e && e.t === 'p' && e.id === p.id))){ g.k++; continue; }
        g.fin = true; partir(G, g.sk, a.n, true); }
      if(g.fin) vide = true; }
    if(vide){ G.glisse = G.glisse.filter(g => !g.fin); if(G.pistes.some(p => p.fan)) menage(G); }
    for(const q of G.rem) bougerRem(G, q, dt);
    if(G.rem.some(q => q.fan && !q.v.some(v => v.pax.length))) menage(G);
    // les files qui débordent
    let att = 0;
    for(const id in G.noeuds){ const n = G.noeuds[id], c = capacite(G, n); att += n.att.length;
      if(n.att.length > c && !sansFin(G)){ if(!n.deb) evt(G, { k:'deborde', n:n.id }); n.deb = Math.min(1, n.deb + dt / DEBORDE * (1 + (n.att.length - c) * .05)); if(n.deb >= 1){ G.fin = { n:n.id, lieu:n.lieu }; evt(G, { k:'fin', n:n.id }); return; } }
      else if(n.deb) n.deb = Math.max(0, n.deb - dt / DEBORDE * .7); }
    G.st.max = Math.max(G.st.max, att);
  }
  // le temps entre deux nouveaux lieux (s) : de plus en plus court quand la montagne s'ouvre
  function cadence(G){ const n = lieux(G).length; return n < 5 ? 38 : n < 9 ? 45 : Math.max(24, 50 - 1.4 * Math.max(0, G.semaine - 6)); }
  // les lieux ouverts d'où personne ne peut partir
  function isoles(G){ const E = G._arcs || []; return ouverts(G).filter(n => !E.some(e => e.a === n.id)).length; }

  /* ---------- Le bonus du lundi : trois cartes, une par famille (de la place, de l'argent, du confort) ---------- */
  const BONUS = {
    village:{ f:0, p:3, n:'Le village grandit', d:G => { const v = petitVillage(G), A = v && agrandissement(v); return A ? `Il devient « ${A.n} » : ${A.cap - VILLAGE[v.na || 0].cap} places de plus, et ${A.plus - VILLAGE[v.na || 0].plus} € de plus par client.` : 'Huit places de plus dans chaque village.'; }, si:G => ouverts(G).some(n => n.lieu === 0), fait(G){ const v = petitVillage(G); if(v && agrandissement(v)) agrandir(G, v.id, true); else for(const n of lieux(G)) if(n.lieu === 0) n.plus = (n.plus || 0) + 8; } },
    place:{ f:0, p:1.6, n:'Des bancs partout', d:() => 'Trois places de plus pour attendre, à chaque lieu.', si:G => (G.bon.place || 0) < 4, fait(G){ G.bon.place = (G.bon.place || 0) + 1; } },
    large:{ f:0, p:1.8, n:'Deux pistes élargies', d:() => 'Tes deux prochains élargissements de piste sont gratuits.', si:G => G.pistes.filter(p => !p.fan && (p.l || 0) < 2).length > 1, fait(G){ G.bon.large = (G.bon.large || 0) + 2; } },
    subvention:{ f:1, p:2, n:'Une subvention', d:G => `La région te donne ${subv(G)} €.`, fait(G){ const p = subv(G); G.argent += p; G.bil.rec += p; } },
    remontee:{ f:1, p:2, n:'Une remontée offerte', d:() => 'Ton prochain téléski ou télésiège ne coûte rien.', fait(G){ G.bon.rem = (G.bon.rem || 0) + 1; } },
    pistes:{ f:1, p:1.2, n:'Quatre pistes offertes', d:() => 'Tes quatre prochaines pistes ne coûtent rien.', fait(G){ G.bon.pistes = (G.bon.pistes || 0) + 4; } },
    ent:{ f:1, p:1, n:'Entretien offert', d:G => `Tu ne paies pas l'entretien des deux prochains lundis (${entretien(G)} € aujourd'hui).`, si:G => G.semaine > 3 && !G.bon.ent, fait(G){ G.bon.ent = 2; } },
    vip:{ f:1, p:1.2, n:'Vacances scolaires', d:() => 'Cette semaine, chaque client paie 3 € de plus.', fait(G){ G.bon.vip = G.semaine; } },
    terrasse:{ f:1, p:1.2, n:'Des terrasses au soleil', d:() => 'Chaque client des restaurants paie 4 € de plus, pour toujours.', si:G => ouverts(G).some(n => n.lieu === 2) && (G.bon.terrasse || 0) < 3, fait(G){ G.bon.terrasse = (G.bon.terrasse || 0) + 1; } },
    moniteurs:{ f:2, p:1.6, n:'Des moniteurs', d:() => 'Trois clients sur dix progressent : ils acceptent des pistes plus dures.', si:G => (G.bon.mon || 0) < 2, fait(G){ G.bon.mon = (G.bon.mon || 0) + 1; } },
    calme:{ f:2, p:1.4, n:'Une semaine calme', d:() => 'Quatre clients sur dix restent chez eux cette semaine : le temps de construire.', fait(G){ G.bon.calme = G.semaine; } },
    dameuses:{ f:2, p:1.4, n:'De nouvelles dameuses', d:() => 'On skie 15 % plus vite sur toutes les pistes, pour toujours.', si:G => (G.bon.dam || 0) < 3, fait(G){ G.bon.dam = (G.bon.dam || 0) + 1; } },
    mecanos:{ f:2, p:1.6, n:'De bons mécanos', d:() => 'Toutes les remontées vont 15 % plus vite, pour toujours.', si:G => G.rem.length > 1 && (G.bon.meca || 0) < 3, fait(G){ G.bon.meca = (G.bon.meca || 0) + 1; } },
  };
  const petitVillage = G => ouverts(G).filter(n => n.lieu === 0).sort((a, b) => (a.na || 0) - (b.na || 0) || b.att.length - a.att.length)[0], subv = G => 200 + 60 * Math.min(12, G.semaine);
  function tirerBonus(G){ const l = []; for(let f = 0; f < 3; f++){ const C = Object.keys(BONUS).filter(k => BONUS[k].f === f && (!BONUS[k].si || BONUS[k].si(G))); if(!C.length) continue; let q = hasard(G) * C.reduce((s, k) => s + BONUS[k].p, 0), i = 0; while(i < C.length - 1 && (q -= BONUS[C[i]].p) > 0) i++; l.push(C[i]); } return l.length ? l : null; }
  function choisir(G, id){ if(!G.choix || !G.choix.includes(id)) return false; G.choix = null; BONUS[id].fait(G); G._nav = null; evt(G, { k:'bonus', id }); return true; }

  /* ---------- Le conseil : ce qui manque le plus à la station, avec un tracé qui marche ---------- */
  // des lacets de a vers b : n demi-boucles, d'amplitude am (en part de la distance)
  function lacets(a, b, am, n, sens){ const p = [], k = 46, dx = b.x - a.x, dy = b.y - a.y; for(let i = 0; i <= k; i++){ const t = i / k, e = Math.sin(t * Math.PI * n) * am * sens * Math.min(1, t * 6, (1 - t) * 6); p.push([a.x + dx * t - dy * e, a.y + dy * t + dx * e]); } return p; }
  function croisements(G, pts){ let k = 0; for(const q of G.pistes){ if(q.fan) continue; for(let i = 4; i < pts.length; i += 3) for(let j = 1; j < q.pts.length; j++){ const u = pts[i - 3], v = pts[i], c = q.pts[j - 1], d = q.pts[j]; if(Math.abs(u[0] - c[0]) > 26 || Math.abs(u[1] - c[1]) > 26) continue; if(croise(u, v, c, d)) k++; } } return k; }
  let essais = 0, limite = 0;                                           // combien de tracés essayés pour ce conseil : 36 au plus par lien cherché, 130 en tout (il faut répondre vite)
  // la piste la plus courte de a à b qui soit de couleur l au plus : on essaie des lacets de plus en plus larges
  function modelePiste(G, a, b, l){
    const M = G._M, d = ici([a.x, a.y], [b.x, b.y]), dz = a.z - b.z, mini = l >= 3 ? d : dz / (COULEURS[l].max * M.m) * 1.1, C = []; if(mini > d * 3.4) return null;
    for(const n of [1, 2, 3, 4, 5, 6, 7]) for(const am of [0, .05, .09, .13, .18, .24, .31, .4]) for(const sens of [1, -1]){ if(!am && (n > 1 || sens < 0)) continue; if(am * n < .04 * (n - 1)) continue; const q = lacets(a, b, am, n, sens), L = longueur(q); if(L >= mini && L < Math.max(mini, d) * 1.55) C.push({ q, L:L + n * 4 }); }
    const Z = zone(G), dehors = q => { let k = 0; for(const v of q) k = Math.max(k, Z.x0 - 4 - v[0], v[0] - Z.x1 - 4, Z.y0 - 30 - v[1], v[1] - Z.y1 - 10); return k; };
    for(const c of C) c.L += dehors(c.q) * 8;                             // le modèle reste à l'écran
    C.sort((x, y) => x.L - y.L); let t = 0, bon = null, ok = 0;
    for(const c of C){ if(++t > 18 || ok > 3 || ++essais > limite) break; const A = analyser(G, c.q, 9, true); if(!A.ok || !A.dep.n || A.dep.n.id !== a.id || !A.arr.n || A.arr.n.id !== b.id) continue;
      // il faut un peu de marge : au doigt, on coupe toujours un peu les virages
      if(l < 3 && A.pente > COULEURS[l].max * .95) continue;
      // et le modèle, une fois redessiné, doit donner la même chose
      const V = analyser(G, A.pts.map(q => q.slice()), 9, true); if(!V.ok || V.coul > l || !V.arr.n || V.arr.n.id !== b.id) continue;
      ok++; A.note = A.L + croisements(G, A.pts) * 45 + dehors(A.pts) * 8; if(!bon || A.note < bon.note) bon = A; }
    return bon;
  }
  // un lien de l'un des nœuds `de` vers l'un des nœuds `vers`, pour des skieurs de niveau l : une piste si ça descend, une remontée si ça monte
  function lien(G, de, vers, l){
    const M = G._M, L = []; limite = Math.min(130, essais + 36);
    for(const i of de) for(const j of vers){ if(i === j) continue; const a = G.noeuds[i], b = G.noeuds[j]; if(!a || !b) continue; const d = Math.hypot(a.x - b.x, a.y - b.y), dz = a.z - b.z, gene = (a.lieu === null ? 1.5 : 0) + (b.lieu === null ? 1.5 : 0);
      if(dz > 18 * M.e && d > 45){ const lg = Math.max(d * 1.08, l >= 3 ? 0 : dz / (COULEURS[l].max * M.m) * 1.06); if(lg < d * 3.3) L.push({ a, b, piste:true, note:lg / COULEURS[l].v + prixPiste(lg) * .03 + (lg / d - 1) * 2 + gene });
        // trop raide pour un débutant ? une télécabine le redescend
        if(l < 2 && dz > 42 * M.e && d >= 62) for(const t of ['telecabine', 'telepherique']) if(d <= REM[t].max) L.push({ a, b, t, note:d / REM[t].v + prixRem(G, t, d) * .035 + 16 + gene }); }
      else if(dz < -42 * M.e && d >= 62) for(const t of ['teleski', 'telesiege', 'telecabine', 'telepherique']) if(d <= REM[t].max){ const p = prixRem(G, t, d); L.push({ a, b, t, note:d / REM[t].v + p * .035 + (t === 'teleski' ? 2 : 0) + gene }); } }
    L.sort((x, y) => x.note - y.note); let e = 0, r = 0;
    for(const c of L){ if(c.piste ? ++e > 9 : ++r > 9) continue;
      if(c.piste){ const A = modelePiste(G, c.a, c.b, l); if(A) return { k:'piste', a:c.a.id, b:c.b.id, coul:A.coul, niveau:l, A, prix:A.prix }; }
      else { const A = analyserRem(G, c.t, [c.a.x, c.a.y], [c.b.x, c.b.y], 6, true); if(A.ok) return { k:'remontee', type:c.t, a:c.a.id, b:c.b.id, A, prix:A.prix }; } }
    return null;
  }
  // Rend { k, prix, pour, … } : 'piste' et 'remontee' (à construire, A : le modèle), 'ameliorer' (une remontée), 'elargir' (une piste), 'agrandir' (un nœud), ou 'rien'
  function conseil(G, resto){                  // resto : seulement comment relier ce restaurant-là
    essais = 0; naviguer(G); const E = G._arcs, C = [], P0 = [.15, .45, .25, .15];
    for(const n of Object.values(G.noeuds)){ if(n.ferme) continue; const c = capacite(G, n), k = n.att.length, r = k / c, urg = 1 + Math.max(0, r - .5) * 1.5 + n.deb * 3, file = {}, bl = {};
      for(const s of n.att){ const e = suivant(G, s, n.id); if(!e) (bl[s.f] || (bl[s.f] = [0, 0, 0, 0]))[s.n]++; else { const id = e.t + e.id; file[id] = file[id] || { e, k:0 }; file[id].k++; } }
      for(const f in bl) C.push({ q:'lien', n, f:+f, bl:bl[f], nb:bl[f].reduce((a, b) => a + b, 0), poids:bl[f].reduce((a, b) => a + b, 0) * 1.3 * urg + 2 });
      for(const id in file){ const { e, k:m } = file[id]; if(m < Math.max(4, c * .4)) continue; C.push({ q:e.t === 'r' ? 'rem' : 'large', id:e.id, n, nb:m, poids:m * .8 * urg }); }
      if(r > .72) C.push({ q:'place', n, nb:k, poids:k * .55 * urg });
    }
    // ceux qui viendront : un trajet sans chemin, même si personne n'attend encore
    const O = ouverts(G), F = [...new Set(O.map(n => n.lieu))];
    for(const n of O) for(const f of F) if(f !== n.lieu){ const m = [0, 1, 2, 3].filter(l => !(G._dist[l * 10 + f] && G._dist[l * 10 + f][n.id] !== undefined)); if(m.length) C.push({ q:'lien', n, f, bl:[0, 1, 2, 3].map(l => m.includes(l) ? P0[l] : 0), nb:0, poids:m.reduce((a, l) => a + P0[l], 0) * (n.lieu === 0 ? 4.2 : 2.4) }); }
    for(const n of lieux(G)) if(n.ferme) C.push({ q:'resto', n, nb:0, poids:2.2 });
    // un lieu ouvert où personne ne peut aller : le relier répartit les clients (seulement si on en a les moyens)
    for(const n of O) if(!E.some(e => e.b === n.id)) C.push({ q:'acces', n, nb:0, poids:1.6, doux:true });
    // la caisse est pleine : on prévoit. Les remontées bien remplies, les pistes chargées et les lieux qui se remplissent
    if(G.argent > 700 && !gratuit(G)){
      for(const q of G.rem) if(!q.fan){ const k = q.v.reduce((s, v) => s + v.pax.length, 0) / (placesDe(q) * (REM[q.type].cabines ? 2 : Math.max(1, q.v.length * (REM[q.type].descend ? 1 : .5)))); if(k > .45) C.push({ q:'rem', id:q.id, n:G.noeuds[q.a], nb:0, poids:k * 2, prevoir:true }); }
      for(const n of ouverts(G)){ const k = n.att.length / capacite(G, n), fond = n.lieu === 0 ? .3 + .05 * G.semaine - .25 * (n.na || 0) : 0; if(Math.max(k, fond) > .4) C.push({ q:'place', n, nb:0, poids:Math.max(k * 1.8, fond), prevoir:true }); }
      for(const p of G.pistes) if(!p.fan && (p._n || 0) / placesPiste(p) > .6) C.push({ q:'large', id:p.id, n:G.noeuds[p.stops[0].n], nb:0, poids:1.5, prevoir:true });
    }
    if(resto){ C.length = 0; if(G.noeuds[resto] && G.noeuds[resto].ferme) C.push({ q:'resto', n:G.noeuds[resto], nb:0, poids:2 }); }
    C.sort((a, b) => b.poids - a.poids); let cher = null, vus = 0;
    for(const c of C){ if(++vus > 9) break; let o = null;
      if(c.q === 'lien'){ const but = O.filter(n => n.lieu === c.f).map(n => n.id), l0 = c.bl.findIndex(v => v > 0); for(let l = l0; l < 4 && !o; l++){ if(!c.bl[l] && l > l0) continue; o = lien(G, portee(E, [c.n.id], l), portee(E, but, l, true), l); } if(o) o.pour = { t:'lien', n:c.n.id, f:c.f, nb:c.nb, niveau:o.niveau }; }
      else if(c.q === 'resto'){ const V = O.filter(n => n.lieu === 0).map(n => n.id), a = portee(E, V, 1), b = portee(E, V, 1, true); o = a.has(c.n.id) ? lien(G, portee(E, [c.n.id], 1), b, 1) || lien(G, portee(E, [c.n.id]), portee(E, V, 3, true), 2) : lien(G, a, portee(E, [c.n.id], 1, true), 1) || lien(G, portee(E, V), portee(E, [c.n.id], 3, true), 2); if(o) o.pour = { t:'resto', n:c.n.id }; }
      else if(c.q === 'acces'){ o = lien(G, portee(E, O.filter(n => n.lieu === 0 && n !== c.n).map(n => n.id), 2), portee(E, [c.n.id], 2, true), 1); if(o) o.pour = { t:'acces', n:c.n.id, f:c.n.lieu }; }
      else if(c.q === 'rem'){ const q = G.rem.find(z => z.id === c.id), A = ['places', 'vitesse'].map(k => ({ k, a:amelioration(G, q, k) })).filter(z => z.a).sort((x, y) => x.a.prix - y.a.prix)[0]; if(A) o = { k:'ameliorer', q:q.id, quoi:A.k, prix:A.a.prix, pour:{ t:'file', n:c.n.id, nb:c.nb } }; else { const a = G.noeuds[q.a], b = G.noeuds[q.b], t = { teleski:'telesiege', telesiege:'telecabine', telecabine:'telepherique' }[q.type] || 'telesiege', B = analyserRem(G, t, [a.x, a.y], [b.x, b.y], 6, true); if(B.ok) o = { k:'remontee', type:t, a:a.id, b:b.id, A:B, prix:B.prix, pour:{ t:'file', n:c.n.id, nb:c.nb } }; } }
      else if(c.q === 'large'){ const p = G.pistes.find(z => z.id === c.id), A = p && elargissement(G, p); if(A) o = { k:'elargir', p:p.id, prix:A.prix, pour:{ t:'file', n:c.n.id, nb:c.nb } }; }
      else { const A = agrandissement(c.n); if(A) o = { k:'agrandir', n:c.n.id, prix:A.prix, pour:{ t:'place', n:c.n.id, nb:c.nb } }; }
      if(!o || ((c.prevoir || c.doux) && o.prix > G.argent * .6)) continue; o.poids = c.poids; if(c.prevoir) o.pour.t = 'prevoir'; if(o.prix <= G.argent) return o; if(!cher) cher = o;
    }
    if(cher) return { ...cher, manque:cher.prix - G.argent };
    return { k:'rien' };
  }

  // pourquoi un skieur est-il bloqué ? (pour l'aide) : aucun chemin de son niveau vers une de ces formes
  const bloques = G => { let k = 0; for(const id in G.noeuds) for(const s of G.noeuds[id].att) if(!suivant(G, s, id)) k++; return k; };

  R.PISTES = { JOUR, SEMAINE, JOURS, COULEURS, FORMES, RESTOS, VILLAGE, LARGEURS, BONUS, REM, PISTE_KM, VITESSES, METRES, CARTES, ANCIENNES, lieux, ouverts, hauteur, nomDe, prixDe, primeDe, tailles, elargissement, elargir, placesPiste, pleine, portee, isoles, choisir, conseil, salaires, salaireClient, modelePiste, lacets, sansFin, gratuit, midi, nouveauLieu, couleurDe, nouvelle, preparer, enregistrable, restaurer, zone, etendue, avancer, analyser, ouvrir, analyserRem, poser, effacerPiste, effacerRemontee, surPiste, surRemontee, surNoeud, accroche, kmUtilises, prixRem, prixPiste, placesDe, amelioration, ameliorer, agrandissement, agrandir, entretien, capacite, naviguer, suivant, weekend, bloques, longueur, carteDe };
})(typeof window !== 'undefined' ? window : globalThis);
