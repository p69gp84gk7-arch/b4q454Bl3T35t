/* Chalet Crush : la logique du jeu (aucun dessin ici : elle tourne aussi avec Node, pour les essais et pour calibrer les niveaux).
   Un plateau de W × H cases (certaines peuvent être des trous). Chaque case porte une pièce :
     { id, k:'p', c:0..5, s:null | 'rh' | 'rv' | 'bo' }   une gourmandise (rh : rayure horizontale, rv : rayure verticale, bo : bombe)
     { id, k:'su', c:-1 }                                 le super-bonus (flocon arc-en-ciel)
     { id, k:'cerise' }                                   une cerise à faire descendre jusqu'en bas
     { id, k:'neige', pv:1..3 }                           un bloc de neige qui ne bouge pas et qu'on casse à côté
   Sous une case il peut y avoir de la glace (1 ou 2 couches) qu'on casse en jouant sur la case.
   `echanger` joue un coup et rend la liste des étapes (échange, éclatements, chutes…) que le dessin rejoue en animation. */
window.CHALET_MOTEUR = (() => {
  const NB_COUL = 6;
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mobile = p => !!p && p.k !== 'neige';
  const coloree = p => !!p && p.k === 'p';
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  /* ---------- Créer un plateau à partir d'un niveau ---------- */
  function creer(niv, graine = 1){
    const H = niv.forme.length, W = niv.forme[0].length, rnd = mulberry(graine);
    const G = { W, H, niv, rnd, rngEtat:graine, prochain:1, couleurs:niv.couleurs || 5, vide:[], p:[], glace:[], coups:niv.coups, score:0, fini:null, nbCoups:0,
      prog:{ collecte:{}, cerises:0, glaceDetruite:0, neigeDetruite:0 }, retours:[], cerisesAPoser:0, cerisesPosees:0, etoilesVues:0, combosMax:0 };
    const nouvelle = (o) => Object.assign({ id:G.prochain++ }, o);
    G.nouvelle = nouvelle;
    for(let y = 0; y < H; y++){
      G.vide.push([]); G.p.push([]); G.glace.push([]);
      for(let x = 0; x < W; x++){
        const ch = niv.forme[y][x]; G.vide[y].push(ch !== '#'); G.glace[y].push(ch === 'g' ? 1 : ch === 'G' ? 2 : 0);
        G.p[y].push(ch === 'n' ? nouvelle({ k:'neige', pv:1 }) : ch === 'N' ? nouvelle({ k:'neige', pv:2 }) : ch === 'M' ? nouvelle({ k:'neige', pv:3 }) : ch === 'c' ? nouvelle({ k:'cerise' }) : null);
      }
    }
    const co = niv.objectifs || {};
    G.cerisesAPoser = Math.max(0, (co.cerises || 0) - compter(G, p => p.k === 'cerise'));
    G.totalGlace = G.glace.flat().reduce((a, b) => a + (b > 0 ? 1 : 0), 0);
    G.totalNeige = compter(G, p => p.k === 'neige');
    for(const [c, n] of Object.entries(co.collecte || {})) G.prog.collecte[c] = 0;
    // le remplissage : des pièces au hasard, sans aucun alignement au départ
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) if(G.vide[y][x] && !G.p[y][x]) G.p[y][x] = nouvelle({ k:'p', c:Math.floor(rnd() * G.couleurs), s:null });
    for(let essai = 0; essai < 400; essai++){
      const runs = alignements(G); if(!runs.length) break;
      for(const r of runs){ const [x, y] = r.cells[Math.floor(r.cells.length / 2)]; if(coloree(G.p[y][x])) G.p[y][x].c = Math.floor(rnd() * G.couleurs); }
    }
    // un plateau sans aucun coup possible n'a aucun intérêt : on mélange
    for(let essai = 0; essai < 50 && !coupsPossibles(G).length; essai++) melangerSansEtape(G);
    G.depart = restant(G);
    return G;
  }
  function compter(G, f){ let n = 0; for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){ const p = G.p[y][x]; if(p && f(p)) n++; } return n; }
  const dedans = (G, x, y) => x >= 0 && y >= 0 && x < G.W && y < G.H && G.vide[y][x];

  /* ---------- Les alignements ---------- */
  function alignements(G){
    const out = [], ok = p => coloree(p);
    for(let y = 0; y < G.H; y++){ let x = 0; while(x < G.W){ const a = G.p[y][x]; if(!ok(a)){ x++; continue; } let e = x + 1; while(e < G.W && ok(G.p[y][e]) && G.p[y][e].c === a.c) e++; if(e - x >= 3){ const cells = []; for(let i = x; i < e; i++) cells.push([i, y]); out.push({ dir:'h', c:a.c, cells }); } x = e; } }
    for(let x = 0; x < G.W; x++){ let y = 0; while(y < G.H){ const a = G.p[y][x]; if(!ok(a)){ y++; continue; } let e = y + 1; while(e < G.H && ok(G.p[e][x]) && G.p[e][x].c === a.c) e++; if(e - y >= 3){ const cells = []; for(let i = y; i < e; i++) cells.push([x, i]); out.push({ dir:'v', c:a.c, cells }); } y = e; } }
    return out;
  }

  /* ---------- Les coups possibles ---------- */
  function echangeable(G, x, y){ return dedans(G, x, y) && mobile(G.p[y][x]); }
  function permuter(G, a, b){ const t = G.p[a[1]][a[0]]; G.p[a[1]][a[0]] = G.p[b[1]][b[0]]; G.p[b[1]][b[0]] = t; }
  // un échange est permis s'il fait un alignement, ou s'il met en jeu un super-bonus ou deux bonus
  function coupValide(G, a, b){
    if(!echangeable(G, a[0], a[1]) || !echangeable(G, b[0], b[1])) return false;
    const pa = G.p[a[1]][a[0]], pb = G.p[b[1]][b[0]];
    if(pa.k === 'su' || pb.k === 'su') return (pa.k === 'su' || coloree(pa)) && (pb.k === 'su' || coloree(pb));
    if(coloree(pa) && coloree(pb) && pa.s && pb.s) return true;
    permuter(G, a, b); const r = alignements(G).some(run => run.cells.some(([x, y]) => (x === a[0] && y === a[1]) || (x === b[0] && y === b[1]))); permuter(G, a, b);
    return r;
  }
  function coupsPossibles(G){
    const out = [];
    for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){
      if(!echangeable(G, x, y)) continue;
      for(const [dx, dy] of [[1, 0], [0, 1]]){ const a = [x, y], b = [x + dx, y + dy]; if(coupValide(G, a, b)) out.push([a, b]); }
    }
    return out;
  }

  /* ---------- Le mélange (quand plus rien n'est possible) ---------- */
  // tout dernier recours : on arrange trois gourmandises côte à côte et une quatrième au-dessus pour qu'un échange fasse un alignement
  function forcerUnCoup(G){
    const ok = (x, y) => dedans(G, x, y) && G.p[y][x] && G.p[y][x].k === 'p' && !G.p[y][x].s;
    for(let y = 1; y < G.H; y++) for(let x = 0; x + 2 < G.W; x++){
      if(ok(x, y) && ok(x + 1, y) && ok(x + 2, y) && ok(x + 2, y - 1)){
        const c = 0, d = G.couleurs > 1 ? 1 : 0; G.p[y][x].c = c; G.p[y][x + 1].c = c; G.p[y][x + 2].c = d; G.p[y - 1][x + 2].c = c;
        if(coupsPossibles(G).length) return true;
      }
    }
    return false;
  }
  function melangerSansEtape(G){
    const cases = [], pieces = [];
    for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(dedans(G, x, y) && mobile(G.p[y][x])){ cases.push([x, y]); pieces.push(G.p[y][x]); }
    for(let essai = 0; essai < 200; essai++){
      for(let i = pieces.length - 1; i > 0; i--){ const j = Math.floor(G.rnd() * (i + 1)); [pieces[i], pieces[j]] = [pieces[j], pieces[i]]; }
      cases.forEach(([x, y], i) => { G.p[y][x] = pieces[i]; });
      if(!alignements(G).length && coupsPossibles(G).length) return true;
    }
    // dernier recours : on change les couleurs des gourmandises (le mélange seul ne trouve aucun coup)
    for(let essai = 0; essai < 300; essai++){
      for(const [x, y] of cases){ const p = G.p[y][x]; if(p.k === 'p' && !p.s) p.c = Math.floor(G.rnd() * G.couleurs); }
      if(!alignements(G).length && coupsPossibles(G).length) return true;
    }
    return forcerUnCoup(G);
  }

  /* ---------- Éclatement : tout ce qu'un coup fait disparaître, avec les effets en chaîne des bonus ---------- */
  const cle = (x, y) => y * 64 + x;
  function zoneBonus(G, p, x, y, ctx){
    const out = [];
    if(p.k === 'su'){ // un super-bonus touché par une explosion : il vide une couleur au hasard
      const cs = []; for(let yy = 0; yy < G.H; yy++) for(let xx = 0; xx < G.W; xx++) if(coloree(G.p[yy][xx]) && !cs.includes(G.p[yy][xx].c)) cs.push(G.p[yy][xx].c);
      const c = cs.length ? cs[Math.floor(G.rnd() * cs.length)] : 0;
      for(let yy = 0; yy < G.H; yy++) for(let xx = 0; xx < G.W; xx++) if(coloree(G.p[yy][xx]) && G.p[yy][xx].c === c) out.push([xx, yy]);
      return out;
    }
    if(p.s === 'rh') for(let i = 0; i < G.W; i++) out.push([i, y]);
    if(p.s === 'rv') for(let j = 0; j < G.H; j++) out.push([x, j]);
    if(p.s === 'bo') for(let j = -1; j <= 1; j++) for(let i = -1; i <= 1; i++) out.push([x + i, y + j]);          // le carré 3 × 3 (il explose une seconde fois après la chute : voir traiterRetours)
    return out;
  }
  // `ensemble` : la liste des cases visées ; on y ajoute ce que les bonus touchés déclenchent. Rend les bonus déclenchés.
  function etendre(G, ensemble, ctx){
    const vus = new Set(), declenches = [], file = [...ensemble.values()].map(([x, y]) => [x, y, 0, null]);
    const dans = new Map(); for(const [x, y] of ensemble.values()) dans.set(cle(x, y), [x, y]);
    const coups = new Map(); ctx.coups = coups;       // pour chaque case : par combien de bonus différents elle est touchée (glace et neige prennent un dégât par bonus)
    let i = 0;
    while(i < file.length){
      const [x, y, niv, de] = file[i++]; if(!dedans(G, x, y)) continue; const p = G.p[y][x];
      if(!p || vus.has(p.id)) continue;
      if((p.k === 'p' && p.s) || p.k === 'su'){
        if(ctx.protege && ctx.protege.has(p.id)) continue;
        const inerte = ctx.inertes && ctx.inertes.has(p.id);     // un bonus d'une combinaison : sa zone est déjà dans l'ensemble, il ne déclenche rien d'autre
        vus.add(p.id); declenches.push({ x, y, s:p.k === 'su' ? 'su' : p.s, c:p.c, niv, de });     // niv : 0 = le bonus qu'on a activé, 1 = touché par lui, 2 = touché par un de ceux-là…
        if(inerte) continue;
        if(p.s === 'bo' && !ctx.sansRetour) G.retours.push({ type:'zone', x, y, r:1 });      // le bonbon emballé explose deux fois
        const vue = new Set();
        for(const [zx, zy] of zoneBonus(G, p, x, y, ctx)){
          if(!dedans(G, zx, zy) || vue.has(cle(zx, zy))) continue; vue.add(cle(zx, zy)); coups.set(cle(zx, zy), (coups.get(cle(zx, zy)) || 0) + 1);
          if(!dans.has(cle(zx, zy))){ dans.set(cle(zx, zy), [zx, zy]); file.push([zx, zy, niv + 1, [x, y]]); }
        }
      }
    }
    ensemble.clear(); for(const [k, v] of dans) ensemble.set(k, v);
    return declenches;
  }
  // Fait disparaître l'ensemble de cases. `creations` : [{x, y, piece}] (une pièce qui prend la place d'un alignement). Rend l'étape décrivant tout.
  function eclater(G, ensemble, creations, cascade, ctx = {}){
    const protege = new Set(); for(const cr of creations) { const p = G.p[cr.y][cr.x]; if(p) protege.add(p.id); }
    const ens = new Map(ensemble); ctx.protege = protege;
    const declenches = etendre(G, ens, ctx);
    const touches = [], neige = [], glace = [], chaqueCase = [];
    const dommageNeige = new Map();
    for(const [k, [x, y]] of ens){
      if(!dedans(G, x, y)) continue; const p = G.p[y][x]; if(!p) continue;
      if(p.k === 'neige') dommageNeige.set(p.id, [x, y, Math.max(1, ctx.coups.get(cle(x, y)) || 0)]);
      else if(p.k === 'p' || p.k === 'su') chaqueCase.push([x, y]);
    }
    for(const [x, y] of chaqueCase){
      const p = G.p[y][x], creee = creations.find(c => c.x === x && c.y === y);
      if(G.glace[y][x] > 0){ G.glace[y][x] = Math.max(0, G.glace[y][x] - Math.max(1, ctx.coups.get(cle(x, y)) || 0)); glace.push({ x, y, reste:G.glace[y][x] }); if(!G.glace[y][x]) G.prog.glaceDetruite++; }
      for(const [dx, dy] of DIRS){ const nx = x + dx, ny = y + dy; if(dedans(G, nx, ny) && G.p[ny][nx] && G.p[ny][nx].k === 'neige' && !dommageNeige.has(G.p[ny][nx].id)) dommageNeige.set(G.p[ny][nx].id, [nx, ny, 1]); }
      touches.push({ x, y, id:p.id, k:p.k, c:p.c, s:p.s || null, fusion:!!creee });
      if(p.k === 'p'){ const c = String(p.c); if(c in G.prog.collecte) G.prog.collecte[c]++; }
    }
    for(const [id, [x, y, dmg]] of dommageNeige){ const p = G.p[y][x]; if(!p || p.k !== 'neige') continue; p.pv -= dmg; neige.push({ x, y, id, reste:p.pv }); if(p.pv <= 0){ G.prog.neigeDetruite++; touches.push({ x, y, id, k:'neige', c:-1, s:null, neigeFin:true }); } }
    for(const t of touches) G.p[t.y][t.x] = null;
    const crees = [];
    for(const cr of creations){ G.p[cr.y][cr.x] = cr.piece; crees.push({ x:cr.x, y:cr.y, piece:cr.piece }); }
    // les points : 60 par pièce, plus un bonus par bonus déclenché, multiplié par la série
    const nb = touches.filter(t => t.k === 'p' || t.k === 'su').length;
    const gain = pts(G, (nb * 10 + declenches.length * 20 + (ctx.bonus || 0)) * (1 + .5 * Math.min(cascade - 1, 6)));
    G.score += gain;
    return { t:'eclat', cascade, touches, declenches, creations:crees, neige, glace, gain, couleurSuper:ctx.couleurSuper, retour:ctx.retour || null };
  }

  /* ---------- Chute et remplissage ---------- */
  function sortie(G, x, y){ return dedans(G, x, y) && (y === G.H - 1 || !G.vide[y + 1][x]); }
  function gravite(G){
    const avant = new Map(); for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(G.p[y][x]) avant.set(G.p[y][x].id, [x, y]);
    const spawns = [];
    let encore = true, garde = 0;
    while(encore && garde++ < 200){
      encore = false;
      for(let y = G.H - 1; y >= 0; y--) for(let x = 0; x < G.W; x++){
        if(!G.vide[y][x] || G.p[y][x]) continue;
        const haut = y > 0 && G.vide[y - 1][x], q = haut ? G.p[y - 1][x] : null;
        if(q && mobile(q)){ G.p[y][x] = q; G.p[y - 1][x] = null; encore = true; continue; }
        if(!haut){ // la case est tout en haut (ou sous un trou) : une pièce neuve arrive
          const np = nouvellePiece(G); G.p[y][x] = np; spawns.push({ id:np.id, x, y:0, hauteur:y, depuis:y - 1 }); encore = true; continue;
        }
        if(!q) continue;                                    // rien au-dessus pour l'instant : la case se remplira au prochain tour
        // sous un bloc de neige : une pièce voisine glisse en biais, seulement si elle ne peut pas tomber tout droit
        for(const dx of (G.rnd() < .5 ? [-1, 1] : [1, -1])){
          const sx = x + dx, sy = y - 1;
          if(!dedans(G, sx, sy)) continue; const s = G.p[sy][sx]; if(!mobile(s)) continue;
          const dessous = dedans(G, sx, y) ? G.p[y][sx] : 'trou';
          if(dessous){ G.p[y][x] = s; G.p[sy][sx] = null; encore = true; break; }
        }
      }
    }
    const nouveaux = new Set(spawns.map(s => s.id)), moves = [];
    for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){ const p = G.p[y][x]; if(!p || nouveaux.has(p.id)) continue; const a = avant.get(p.id); if(a && (a[0] !== x || a[1] !== y)) moves.push({ id:p.id, fx:a[0], fy:a[1], tx:x, ty:y }); }
    // les pièces neuves : leur position finale ; elles partent de au-dessus du plateau
    const sp = []; for(const s of spawns){ let pos = null; for(let y = 0; y < G.H && !pos; y++) for(let x = 0; x < G.W; x++) if(G.p[y][x] && G.p[y][x].id === s.id){ pos = [x, y]; break; } if(pos) sp.push({ id:s.id, c:G.p[pos[1]][pos[0]].c, k:G.p[pos[1]][pos[0]].k, fx:s.x, fy:-1 - (s.hauteur >= 0 ? 0 : 0), tx:pos[0], ty:pos[1], piece:G.p[pos[1]][pos[0]] }); }
    return { t:'chute', moves, spawns:sp };
  }
  function nouvellePiece(G){
    const co = (G.niv.objectifs || {});
    const surPlateau = compter(G, p => p.k === 'cerise');
    if(G.cerisesAPoser > 0 && surPlateau < (G.niv.cerisesMax || 2) && G.rnd() < (G.niv.cerisesProba || .16)){ G.cerisesAPoser--; return G.nouvelle({ k:'cerise' }); }
    return G.nouvelle({ k:'p', c:Math.floor(G.rnd() * G.couleurs), s:null });
  }
  // les cerises arrivées en bas
  function recolter(G){
    const sorties = [];
    for(let x = 0; x < G.W; x++) for(let y = 0; y < G.H; y++) if(sortie(G, x, y) && G.p[y][x] && G.p[y][x].k === 'cerise'){ sorties.push({ x, y, id:G.p[y][x].id }); G.p[y][x] = null; G.prog.cerises++; G.score += pts(G, 80); }
    return sorties;
  }

  /* ---------- Un coup ---------- */
  function creationsDe(G, runs, pivots){
    // pivots : les cases où l'on vient de jouer (pour y faire naître le bonus)
    // La hiérarchie : 5 alignées (super-bonus) > en L, en T ou en + (bonbon emballé) > 4 alignées (rayure). Un alignement ne sert qu'à un seul bonus.
    const crea = [], pris = new Set(), utilises = new Set();
    const choisir = r => {
      const libres = r.cells.filter(([x, y]) => !G.p[y][x].s && !pris.has(cle(x, y))), choix = libres.length ? libres : r.cells.filter(([x, y]) => !pris.has(cle(x, y)));
      if(!choix.length) return null;
      return choix.find(([x, y]) => pivots.some(([px, py]) => px === x && py === y)) || choix[Math.floor((choix.length - 1) / 2)];
    };
    // 1) les alignements de 5 ou plus : un super-bonus
    for(const r of runs){
      if(r.cells.length < 5) continue;
      const cell = choisir(r); if(!cell) continue;
      pris.add(cle(cell[0], cell[1])); utilises.add(r);
      crea.push({ x:cell[0], y:cell[1], piece:G.nouvelle({ k:'su', c:-1 }) });
    }
    // 2) les croisements d'un alignement horizontal et d'un vertical de même couleur (que le super-bonus n'a pas utilisés) : un bonbon emballé
    for(const h of runs.filter(r => r.dir === 'h' && !utilises.has(r))) for(const v of runs.filter(r => r.dir === 'v' && r.c === h.c && !utilises.has(r))){
      if(utilises.has(h) || utilises.has(v)) continue;
      const inter = h.cells.find(([x, y]) => v.cells.some(([vx, vy]) => vx === x && vy === y));
      if(inter && !pris.has(cle(inter[0], inter[1]))){ pris.add(cle(inter[0], inter[1])); utilises.add(h); utilises.add(v); crea.push({ x:inter[0], y:inter[1], piece:G.nouvelle({ k:'p', c:h.c, s:'bo' }) }); }
    }
    // 3) les alignements de 4 : une rayure
    for(const r of runs){
      if(utilises.has(r) || r.cells.length < 4) continue;
      const cell = choisir(r); if(!cell) continue;
      pris.add(cle(cell[0], cell[1])); utilises.add(r);
      crea.push({ x:cell[0], y:cell[1], piece:G.nouvelle({ k:'p', c:r.c, s:r.dir === 'h' ? 'rv' : 'rh' }) });
    }
    return crea;
  }
  // Les secondes explosions : un bonbon emballé explose une deuxième fois, au même endroit, quand les pièces sont retombées ; une couleur qu'on vide après une autre…
  function traiterRetours(G, etapes, cascade){
    for(let n = 0; G.retours.length && n < 14; n++){
      const pend = G.retours.splice(0), ens = new Map(); let centre = null, couleur = false;
      for(const r of pend){
        if(r.type === 'zone'){ for(let j = -r.r; j <= r.r; j++) for(let i = -r.r; i <= r.r; i++) if(dedans(G, r.x + i, r.y + j)) ens.set(cle(r.x + i, r.y + j), [r.x + i, r.y + j]); centre = centre || { x:r.x, y:r.y, r:r.r }; }
        else if(r.type === 'couleur'){            // la couleur la plus présente sur le plateau
          const nb = {}; for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(dedans(G, x, y) && coloree(G.p[y][x]) && G.p[y][x].k === 'p') nb[G.p[y][x].c] = (nb[G.p[y][x].c] || 0) + 1;
          let best = -1, bn = 0; for(const c of Object.keys(nb)) if(nb[c] > bn){ bn = nb[c]; best = +c; }
          if(best >= 0) for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(dedans(G, x, y) && G.p[y][x] && G.p[y][x].k === 'p' && G.p[y][x].c === best) ens.set(cle(x, y), [x, y]);
          couleur = true;
        }
      }
      if(!ens.size) continue;
      etapes.push(eclater(G, ens, [], Math.max(1, cascade), { retour:centre || { x:-1, y:-1, r:0, couleur } })); etapes.push(gravite(G));
      const out = recolter(G); if(out.length){ etapes.push({ t:'cerises', sorties:out }); const ch2 = gravite(G); if(ch2.moves.length || ch2.spawns.length) etapes.push(ch2); }
    }
  }
  // Rejoue en boucle : alignements → éclatement → chute, jusqu'à ce que plus rien ne bouge
  // opts : { inertes : les bonus d'une combinaison (ids), retours : les secondes explosions de la combinaison }
  function enchainer(G, etapes, pivots, forces, opts){
    let cascade = 0, premier = true;
    for(let garde = 0; garde < 60; garde++){
      if(G.retours.length){ traiterRetours(G, etapes, cascade); }
      let runs = alignements(G), ens = new Map(), crea = [];
      if(premier && forces && forces.size){ for(const [k, v] of forces) ens.set(k, v); }
      if(!runs.length && !ens.size){ // rien à éclater : on regarde seulement la chute des cerises
        const out = recolter(G); if(out.length){ etapes.push({ t:'cerises', sorties:out }); const ch = gravite(G); if(ch.moves.length || ch.spawns.length){ etapes.push(ch); continue; } }
        break;
      }
      cascade++;
      for(const r of runs) for(const [x, y] of r.cells) ens.set(cle(x, y), [x, y]);
      crea = runs.length ? creationsDe(G, runs, premier ? pivots : []) : [];
      const ctx = {}; if(premier && opts){ ctx.inertes = opts.inertes; ctx.sansRetour = !!opts.sansRetour; }
      etapes.push(eclater(G, ens, crea, cascade, ctx));
      if(premier && opts && opts.retours) G.retours.push(...opts.retours);
      const ch = gravite(G); etapes.push(ch);
      const out = recolter(G); if(out.length){ etapes.push({ t:'cerises', sorties:out }); const ch2 = gravite(G); if(ch2.moves.length || ch2.spawns.length) etapes.push(ch2); }
      traiterRetours(G, etapes, cascade);
      premier = false; if(garde === 59) break;
    }
    G.retours.length = 0;
    G.combosMax = Math.max(G.combosMax, cascade);
    return cascade;
  }
  // La fin de partie gagnée : les coups qui restent deviennent des bonus, puis tous les bonus du plateau explosent tout seuls, l'un après l'autre (avec leurs réactions en chaîne), pour encaisser leurs points
  function finale(G){
    const etapes = [];
    if(G.fini !== 'gagne') return { etapes };
    G.finalise = true;
    // chaque coup qui reste transforme une gourmandise en bonus : rayures le plus souvent, parfois une bombe
    const libres = []; for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){ const p = G.p[y][x]; if(p && p.k === 'p' && !p.s) libres.push([x, y]); }
    const n = Math.min(G.coups, libres.length), cells = [];
    for(let i = 0; i < n; i++){
      const [x, y] = libres.splice(Math.floor(G.rnd() * libres.length), 1)[0], p = G.p[y][x];
      const piece = Object.assign({}, p, { s:i % 4 === 3 ? 'bo' : i % 2 ? 'rv' : 'rh' }); G.p[y][x] = piece; G.coups--; cells.push({ x, y, id:p.id, piece });
    }
    if(cells.length) etapes.push({ t:'transforme', cells });
    for(let garde = 0; garde < 40; garde++){     // au plus 40 explosions : la fin de partie ne doit pas durer trop longtemps
      let cible = null;
      for(let y = 0; y < G.H && !cible; y++) for(let x = 0; x < G.W; x++){ const p = G.p[y][x]; if(p && ((p.k === 'p' && p.s) || p.k === 'su')){ cible = [x, y]; break; } }
      if(!cible) break;
      etapes.push({ t:'finale', x:cible[0], y:cible[1] });
      // le bonus explose (avec ses réactions en chaîne) puis ça tombe ; on ne cherche pas de nouveaux alignements : la partie est gagnée
      etapes.push(eclater(G, new Map([[cle(cible[0], cible[1]), cible]]), [], 1, {}));
      etapes.push(gravite(G)); traiterRetours(G, etapes, 1);
    }
    return { etapes };
  }
  // Les combinaisons de deux bonus échangés (comme dans le jeu officiel) :
  //   rayure + rayure : toute la ligne et toute la colonne · rayure + emballé : 3 lignes et 3 colonnes · emballé + emballé : un carré 5 × 5, deux fois
  //   boule + gourmandise : toute cette couleur · boule + rayure : cette couleur devient des rayures qui explosent · boule + emballé : cette couleur, puis la couleur la plus présente
  //   boule + boule : tout le plateau
  function combinaison(G, a, b){
    const pa = G.p[a[1]][a[0]], pb = G.p[b[1]][b[0]], ens = new Map(), inertes = new Set(), retours = [];
    const ajouter = (x, y) => { if(dedans(G, x, y)) ens.set(cle(x, y), [x, y]); };
    const tous = f => { for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(dedans(G, x, y) && G.p[y][x] && f(G.p[y][x])) ajouter(x, y); };
    const superA = pa.k === 'su', superB = pb.k === 'su';
    let nom = null, sansRetour = false;
    if(superA && superB){ nom = 'supersuper'; tous(p => p.k === 'p' || p.k === 'su'); inertes.add(pa.id); inertes.add(pb.id); }
    else if(superA || superB){
      const sup = superA ? pa : pb, autre = superA ? pb : pa, ps = superA ? a : b;
      ajouter(ps[0], ps[1]); inertes.add(sup.id);
      if(autre.k === 'p' && !autre.s){ nom = 'supercouleur'; tous(p => p.k === 'p' && p.c === autre.c); }
      else if(autre.k === 'p' && autre.s === 'bo'){
        nom = 'superemballe'; tous(p => p.k === 'p' && p.c === autre.c);
        for(const [, [x, y]] of ens){ const p = G.p[y][x]; if(p && p.k === 'p' && p.s === 'bo') inertes.add(p.id); }      // ils disparaissent sans exploser
        retours.push({ type:'couleur' }); sansRetour = true;
      }
      else if(autre.k === 'p' && autre.s){
        // les gourmandises de cette couleur deviennent toutes des rayures (sens au hasard), puis explosent
        nom = 'superbonus';
        tous(p => p.k === 'p' && p.c === autre.c);
        for(const [, [x, y]] of ens){ const p = G.p[y][x]; if(p && p.k === 'p' && p.c === autre.c && !p.s) p.s = G.rnd() < .5 ? 'rh' : 'rv'; }
      } else { nom = 'supercouleur'; tous(p => p.k === 'p'); }
    } else if(coloree(pa) && coloree(pb) && pa.s && pb.s){
      const [x, y] = b;
      if(pa.s !== 'bo' && pb.s !== 'bo'){ nom = 'croix'; for(let i = 0; i < G.W; i++) ajouter(i, y); for(let j = 0; j < G.H; j++) ajouter(x, j); inertes.add(pa.id); inertes.add(pb.id); }
      else if(pa.s === 'bo' && pb.s === 'bo'){ nom = 'grosse'; for(let j = -2; j <= 2; j++) for(let i = -2; i <= 2; i++) ajouter(x + i, y + j); inertes.add(pa.id); inertes.add(pb.id); retours.push({ type:'zone', x, y, r:2 }); sansRetour = true; }
      else { nom = 'large'; for(let j = -1; j <= 1; j++) for(let i = 0; i < G.W; i++) ajouter(i, y + j); for(let i = -1; i <= 1; i++) for(let j = 0; j < G.H; j++) ajouter(x + i, j); if(pa.s === 'bo') inertes.add(pa.id); if(pb.s === 'bo') inertes.add(pb.id); sansRetour = true; }
    }
    return nom ? { nom, ens, inertes, retours, sansRetour } : null;
  }
  // Joue un coup : échange les pièces des cases a et b. Rend { valide, etapes, ... }
  function echanger(G, a, b){
    if(G.fini) return { valide:false, raison:'fini' };
    if(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return { valide:false, raison:'pas voisines' };
    if(!echangeable(G, a[0], a[1]) || !echangeable(G, b[0], b[1])) return { valide:false, raison:'case bloquée', etapes:[{ t:'refus', a, b }] };
    if(!coupValide(G, a, b)) return { valide:false, raison:'aucun alignement', etapes:[{ t:'refus', a, b }] };
    const etapes = [{ t:'echange', a, b }], score0 = G.score;
    permuter(G, a, b); G.coups--; G.nbCoups++;
    const comb = combinaison(G, a, b);
    if(comb){ etapes.push({ t:'combo', nom:comb.nom, a, b }); enchainer(G, etapes, [a, b], comb.ens, comb); }
    else enchainer(G, etapes, [a, b], null);
    finDeCoup(G, etapes);
    return { valide:true, etapes, gain:G.score - score0, fini:G.fini };
  }
  function finDeCoup(G, etapes){
    // plus de coup possible : on mélange
    // l'objectif atteint : gagné tout de suite ; les étoiles se comptent d'après les coups qui restent (voir etoiles)
    if(objectifsAtteints(G)){ G.fini = 'gagne'; G.coupsRestants = G.coups; G.scoreVictoire = G.score; G.projFin = etoilesPour(G, projection(G)); etapes.push({ t:'fin', etat:'gagne' }); return; }
    if(G.coups <= 0){ G.fini = 'perdu'; etapes.push({ t:'fin', etat:'perdu' }); return; }
    let m = 0; while(!coupsPossibles(G).length && m++ < 6){ const av = new Map(); for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(G.p[y][x]) av.set(G.p[y][x].id, [x, y]); melangerSansEtape(G); const moves = []; for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){ const p = G.p[y][x]; if(p && av.has(p.id)){ const o = av.get(p.id); if(o[0] !== x || o[1] !== y) moves.push({ id:p.id, fx:o[0], fy:o[1], tx:x, ty:y }); } } etapes.push({ t:'melange', moves }); }
  }

  /* ---------- Les objectifs ---------- */
  function objectifsAtteints(G){
    const co = G.niv.objectifs || {};
    if(co.score && G.score < co.score) return false;
    for(const [c, n] of Object.entries(co.collecte || {})) if((G.prog.collecte[c] || 0) < n) return false;
    if(co.glace && compter2(G, g => g > 0)) return false;
    if(co.neige && compter(G, p => p.k === 'neige')) return false;
    if(co.cerises && G.prog.cerises < co.cerises) return false;
    return true;
  }
  const compter2 = (G, f) => { for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(f(G.glace[y][x])) return true; return false; };
  function restant(G){
    const co = G.niv.objectifs || {}, out = {};
    if(co.score) out.score = Math.max(0, co.score - G.score);
    for(const [c, n] of Object.entries(co.collecte || {})) (out.collecte = out.collecte || {})[c] = Math.max(0, n - (G.prog.collecte[c] || 0));
    if(co.glace) out.glace = G.glace.flat().filter(g => g > 0).length;
    if(co.neige) out.neige = compter(G, p => p.k === 'neige');
    if(co.cerises) out.cerises = Math.max(0, co.cerises - G.prog.cerises);
    return out;
  }
  // les points : multipliés par le coefficient du niveau (les scores montent de niveau en niveau), arrondis à 5
  function pts(G, v){ return Math.max(5, Math.round(v * (G.niv.mult || 1) / 5) * 5); }
  // les étoiles : on gagne dès que l'objectif est atteint ; le total de points compte, y compris ceux que rapportent les coups qui restent
  // (chacun devient un bonus qui explose en fin de partie). Seuils : points pour 2 et pour 3 étoiles. vFin : points moyens d'un coup restant.
  function seuilsEtoiles(G){ const t = G.niv.seuils || [1500, 3000]; return { deux:t[0], trois:t[1] }; }
  const etoilesPour = (G, total) => { const t = seuilsEtoiles(G); return total >= t.trois ? 3 : total >= t.deux ? 2 : 1; };
  const projection = G => G.score + G.coups * (G.niv.vFin || 0);               // le total qu'on aurait si on gagnait maintenant
  function etoiles(G){ return G.fini === 'gagne' ? etoilesPour(G, G.score) : 0; }
  // l'avancement vers l'objectif, de 0 à 1 (pour la jauge)
  function progression(G){
    const r = restant(G), d = G.depart || r, f = [];
    if(d.score) f.push(1 - r.score / d.score);
    for(const c of Object.keys(d.collecte || {})) f.push(1 - (r.collecte[c] || 0) / d.collecte[c]);
    for(const k of ['glace', 'neige', 'cerises']) if(d[k]) f.push(1 - (r[k] || 0) / d[k]);
    return f.length ? Math.max(0, Math.min(1, f.reduce((a, b) => a + b, 0) / f.length)) : 0;
  }


  /* ---------- Les aides : marteau, éclair, mélange ---------- */
  function marteau(G, x, y){
    if(!dedans(G, x, y) || !G.p[y][x] || G.p[y][x].k === 'cerise') return { valide:false };
    const etapes = [], ens = new Map([[cle(x, y), [x, y]]]), p = G.p[y][x];
    if(p.k === 'neige'){ p.pv--; etapes.push({ t:'eclat', cascade:1, touches:p.pv <= 0 ? [{ x, y, id:p.id, k:'neige', c:-1, s:null, neigeFin:true }] : [], declenches:[], creations:[], neige:[{ x, y, id:p.id, reste:p.pv }], glace:[], gain:0 }); if(p.pv <= 0){ G.p[y][x] = null; G.prog.neigeDetruite++; } }
    else etapes.push(eclater(G, ens, [], 1, {}));
    etapes.push(gravite(G)); enchainer(G, etapes, [], null);
    finDeCoup(G, etapes);
    return { valide:true, etapes, fini:G.fini };
  }
  function eclair(G, x, y, ligne){ // une ligne ou une colonne entière
    if(!dedans(G, x, y)) return { valide:false };
    const ens = new Map(); if(ligne) for(let i = 0; i < G.W; i++) ens.set(cle(i, y), [i, y]); else for(let j = 0; j < G.H; j++) ens.set(cle(x, j), [x, j]);
    const etapes = [eclater(G, ens, [], 1, {})]; etapes.push(gravite(G)); enchainer(G, etapes, [], null); finDeCoup(G, etapes);
    return { valide:true, etapes, fini:G.fini };
  }
  function melanger(G){
    const av = new Map(); for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(G.p[y][x]) av.set(G.p[y][x].id, [x, y]);
    melangerSansEtape(G); const moves = [];
    for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){ const p = G.p[y][x]; if(p && av.has(p.id)){ const o = av.get(p.id); if(o[0] !== x || o[1] !== y) moves.push({ id:p.id, fx:o[0], fy:o[1], tx:x, ty:y }); } }
    return { valide:true, etapes:[{ t:'melange', moves }] };
  }
  function cinqCoups(G){ G.coups += 5; if(G.fini === 'perdu') G.fini = null; return { valide:true, etapes:[] }; }

  function cloner(G){
    const C = Object.assign({}, G, { retours:G.retours.slice(), vide:G.vide, p:G.p.map(l => l.map(p => p ? Object.assign({}, p) : null)), glace:G.glace.map(l => l.slice()), prog:{ collecte:Object.assign({}, G.prog.collecte), cerises:G.prog.cerises, glaceDetruite:G.prog.glaceDetruite, neigeDetruite:G.prog.neigeDetruite } });
    const r = mulberry(Math.floor(G.rnd() * 4294967296)); C.rnd = r; C.nouvelle = o => Object.assign({ id:C.prochain++ }, o); return C;
  }
  return { creer, echanger, coupsPossibles, coupValide, alignements, objectifsAtteints, finale, progression, seuilsEtoiles, etoilesPour, projection, pts, restant, etoiles, marteau, eclair, melanger, cinqCoups, cloner, compter, mobile, coloree, dedans, mulberry, NB_COUL };
})();
