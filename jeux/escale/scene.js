/* Escale : la scène 3D (Three.js), façon maquette (v265) : formes aux arêtes rondes, couleurs tendres, ombres douces, sans contours noirs,
   vue de loin avec un objectif long (peu de perspective). Les gens viennent de commun/gens.js, le mobilier du terminal de escale/meubles.js.
   Repère (en mètres) : x le long de la piste, z vers la ville, y vers le haut. Le plan vient de ESCALE_MONDE.plan ;
   à chaque image, la scène place les avions et les véhicules d'après l'état de la simulation (A.vols, A.unites) et l'heure (A.t). */
window.ESCALE_3D = (() => {
  'use strict';
  const M = window.ESCALE_MONDE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let T3 = null, R = null, scene = null, cam = null, ok = false, MAT = null, MATB = null, GENS = null, L = 1, H = 1;
  let monde = null, cleMonde = '', ciel = null, soleil = null, hemi = null, vitres = null, lampes = null, neige = null, toit = null;
  let plafonniers = null, lampesTerm = [];                           // l'éclairage de l'aérogare, la nuit
  let interieur = null, cleInt = '', foule = null, sieges = [], personnel = [], tSim = null, coupe = false;
  const agents = [], files = { check:[], secu:[], pass:[] };
  let cuveG = null, cleCuve = '', jaugeCuve = null, citernes = [];
  const avions = new Map(), vehicules = new Map(), modeles = new Map(), passerelles = [];
  const vue = { x:0, z:-95, dist:380, cap:Math.PI + .45, incl:.9, suivi:null };

  // une matière douce, avec un fin liseré de lumière sur les bords
  const toon = o => GENS.doux(new T3.MeshLambertMaterial(o), .12);
  // les couleurs du catalogue, un peu adoucies (moins criardes, plus claires)
  const HSL = {};
  function tendre(c, o){ o.set(c); o.getHSL(HSL); if(HSL.s > .04) o.setHSL(HSL.h, Math.min(.82, HSL.s * .8), HSL.l < .5 ? HSL.l * .86 + .1 : HSL.l * .92 + .07); else if(HSL.l < .5) o.lerp(BLEUTE, .22); return o; }
  let BLEUTE = null;
  // une boîte aux arêtes cassées : 6 faces, 12 arêtes, 8 coins (44 triangles), avec des normales qui font rond
  function boite(w, h, d, b){
    const x = w / 2, y = h / 2, z = d / 2, S = [], pos = [], nor = [], idx = [];
    if(b <= 0){ return new T3.BoxGeometry(w, h, d); }
    const v = (sx, sy, sz, axe) => { const k = pos.length / 3; pos.push(sx * (axe === 0 ? x : x - b), sy * (axe === 1 ? y : y - b), sz * (axe === 2 ? z : z - b)); const n = [sx * (axe === 0 ? 1 : .22), sy * (axe === 1 ? 1 : .22), sz * (axe === 2 ? 1 : .22)], l = Math.hypot(...n); nor.push(n[0] / l, n[1] / l, n[2] / l); S.push([sx, sy, sz, axe]); return k; };
    const V = {}; for(const sx of [-1, 1]) for(const sy of [-1, 1]) for(const sz of [-1, 1]) for(let a = 0; a < 3; a++) V[[sx, sy, sz, a]] = v(sx, sy, sz, a);
    const tri = (a, b2, c) => { const p = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], A = p(a), B = p(b2), C = p(c), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [u[1] * w2[2] - u[2] * w2[1], u[2] * w2[0] - u[0] * w2[2], u[0] * w2[1] - u[1] * w2[0]], m = [A[0] + B[0] + C[0], A[1] + B[1] + C[1], A[2] + B[2] + C[2]]; if(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0) idx.push(a, b2, c); else idx.push(a, c, b2); };
    const quad = (a, b2, c, e) => { tri(a, b2, c); tri(a, c, e); };
    for(const s1 of [-1, 1]){ quad(V[[s1, -1, -1, 0]], V[[s1, 1, -1, 0]], V[[s1, 1, 1, 0]], V[[s1, -1, 1, 0]]); quad(V[[-1, s1, -1, 1]], V[[1, s1, -1, 1]], V[[1, s1, 1, 1]], V[[-1, s1, 1, 1]]); quad(V[[-1, -1, s1, 2]], V[[1, -1, s1, 2]], V[[1, 1, s1, 2]], V[[-1, 1, s1, 2]]); }
    for(const a of [-1, 1]) for(const c of [-1, 1]){ quad(V[[a, c, -1, 0]], V[[a, c, 1, 0]], V[[a, c, 1, 1]], V[[a, c, -1, 1]]); quad(V[[a, -1, c, 0]], V[[a, 1, c, 0]], V[[a, 1, c, 2]], V[[a, -1, c, 2]]); quad(V[[-1, a, c, 1]], V[[1, a, c, 1]], V[[1, a, c, 2]], V[[-1, a, c, 2]]); }
    for(const a of [-1, 1]) for(const b2 of [-1, 1]) for(const c of [-1, 1]) tri(V[[a, b2, c, 0]], V[[a, b2, c, 1]], V[[a, b2, c, 2]]);
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  // f : boite [l, h, p, arrondi], cyl [r haut, r bas, h, côtés], cone [r, h, côtés], boule [r, côtés], tore [R, r, arc]
  function geom(f, d, e = 0){
    switch(f){
      case 'boite': { const m = Math.min(d[0], d[1], d[2]); return boite(d[0] + 2 * e, d[1] + 2 * e, d[2] + 2 * e, d[3] ?? (m < .13 ? 0 : Math.min(.24, m * .2))); }
      case 'cyl': return new T3.CylinderGeometry(d[0] + e, d[1] + e, d[2] + 2 * e, d[3] ? Math.max(d[3], d[0] > .5 ? 18 : 8) : 16);
      case 'cone': return new T3.ConeGeometry(d[0] + e, d[1] + 2 * e, d[2] || 10);
      case 'boule': { const n = d[1] >= 5 ? d[1] : d[0] > 3 ? 14 : 12; return new T3.SphereGeometry(d[0] + e, n, d[1] >= 5 ? Math.ceil(n * .7) : d[0] > 3 ? 9 : 8); }
      // un toit à deux pentes [largeur, hauteur, profondeur] ; une voûte de hangar [demi-largeur, longueur, hauteur]
      case 'toit': { const [w, h, l] = d, x = w / 2, z = l / 2, P = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, h, 0], [x, h, 0]], F = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [0, 3, 4], [2, 1, 5], [0, 1, 2], [0, 2, 3]], g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(F.flat().flatMap(i => P[i]), 3)); g.computeVertexNormals(); return g; }
      case 'voute': { const g = new T3.CylinderGeometry(d[0], d[0], d[1], 22, 1, false, -Math.PI / 2, Math.PI); g.rotateX(-Math.PI / 2); g.rotateZ(0); g.scale(1, d[2] / d[0], 1); return g; }
      case 'tore': return new T3.TorusGeometry(d[0], d[1], 7, 18, d[2] || Math.PI * 2);
    }
  }
  // gonfler une géométrie le long de ses normales (pour le contour des formes faites à la main)
  function gonfler(g, e){
    g = g.index ? g.toNonIndexed() : g.clone();
    if(!e) return g;
    const a = g.attributes.position.array, n = g.attributes.normal.array;
    for(let i = 0; i < a.length; i++) a[i] += n[i] * e;
    return g;
  }
  function fusion(pieces, e = 0){
    const pos = [], nor = [], col = [], c = new T3.Color();
    for(const p of pieces){
      let g = p.g ? gonfler(p.g, e) : geom(p.f, p.d, e); g = g.index ? g.toNonIndexed() : g;
      const q = new T3.Quaternion().setFromEuler(new T3.Euler(...(p.r || [0, 0, 0]), 'YXZ'));
      const mat = new T3.Matrix4().compose(new T3.Vector3(...(p.p || [0, 0, 0])), q, new T3.Vector3(...(p.s || [1, 1, 1])));
      g.applyMatrix4(mat);
      const a = g.attributes.position.array, n = g.attributes.normal.array, cs = g.attributes.color && !e ? g.attributes.color.array : null; if(p.vif) c.set(p.c); else tendre(p.c ?? 0xffffff, c);
      // une pièce en miroir (échelle négative) : on remet les triangles dans le bon sens
      const miroir = mat.determinant() < 0, ordre = miroir ? [0, 2, 1] : [0, 1, 2];
      for(let t = 0; t < a.length; t += 9) for(const k of ordre){ const i = t + k * 3; pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); if(cs) col.push(cs[i], cs[i + 1], cs[i + 2]); else col.push(c.r, c.g, c.b); }
      g.dispose();
    }
    const out = new T3.BufferGeometry();
    out.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return out;
  }
  const maille = (g, m) => { const o = new T3.Mesh(g, m || MAT); o.castShadow = o.receiveShadow = true; return o; };
  function objet(pieces){ const gr = new T3.Group(); gr.add(maille(fusion(pieces))); return gr; }
  function plat(w, d, couleur, y = 0){ const m = new T3.Mesh(new T3.PlaneGeometry(w, d), toon({ color:couleur })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m; }

  function init(canvas){
    if(ok) return true;
    try{
      T3 = window.THREE; if(!T3) return false;
      R = new T3.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
      R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
      R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap;
      BLEUTE = new T3.Color(0x5B6B86); GENS = window.AltGens(T3);
      MAT = toon({ vertexColors:true });
      MATB = new T3.MeshBasicMaterial({ vertexColors:true });
      cam = new T3.PerspectiveCamera(20, 1, 20, 16000);
      scene = new T3.Scene();
      ciel = new T3.Color(0x8FCBF3); scene.background = ciel; scene.fog = new T3.Fog(0xCFE6F7, 2600, 9500);
      hemi = new T3.HemisphereLight(0xF4F9FF, 0xB3A994, .75); scene.add(hemi);
      soleil = new T3.DirectionalLight(0xFFF1D6, .7); soleil.position.set(-.5, 1, .35); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .12; soleil.shadow.radius = 3; scene.add(soleil, soleil.target);
      ok = true;
    }catch(e){ console.error(e); ok = false; }
    if(ok) DEH = window.ESCALE_DEHORS(T3, { fusion, maille, MAT });
    if(ok) MEUB = window.ESCALE_MEUBLES(M, { e:ECH_P, FILE_PAS_X, FILE_PAS_Z, FILE_RANGEES, baseFile });
    return ok;
  }
  let MEUB = null, DEH = null, VERRE = null, pays = null, voituresR = null, halos = null;
  // l'objectif est long (peu de perspective) : la caméra recule d'autant (OPT), pour montrer la même largeur qu'avant à la même « distance »
  let OPT = 2;
  function taille(w, h){ if(!ok) return; L = w; H = h; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 26 : 19; OPT = Math.tan((w < h ? 50 : 38) * Math.PI / 360) / Math.tan(cam.fov * Math.PI / 360); cam.updateProjectionMatrix(); }

  /* ---------- Les textures dessinées ---------- */
  function texte(txt, w, h, fond, coul, taillePx){
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    if(fond){ x.fillStyle = fond; x.fillRect(0, 0, w, h); }
    x.fillStyle = coul; x.font = `800 ${taillePx}px "Bricolage Grotesque", system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + 2);
    const t = new T3.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  /* ---------- Construire l'aéroport ---------- */
  function construire(A){
    const P = M.plan(A), D = M.AEROPORTS[A.id], cle = A.id + ':' + A.portes.map(g => g.taille + (g.passerelle ? 'p' : '')).join(',')
      + '|' + (P.hangars || []).map(x => x.k + ((A.hangars || {})[x.k] ? '1' : '0')).join(',') + '|p' + M.nbPistes(A) + 'e' + (A.pisteExt || 0) + '|t' + A.terminal.l + 'x' + A.terminal.h + '|i' + (A.immo || []).map(b => b.type + b.parcelle).join(',');
    if(cle === cleMonde) return; cleMonde = cle;
    if(monde){ scene.remove(monde); if(pays) monde.remove(pays.groupe); monde.traverse(o => { if(o.geometry) o.geometry.dispose(); }); }
    for(const [, a] of avions){ scene.remove(a.obj); scene.remove(a.ombre); } avions.clear();
    for(const [, v] of vehicules) scene.remove(v.obj); vehicules.clear();
    passerelles.length = 0;
    monde = new T3.Group(); scene.add(monde);
    const rnd = alea(A.id.length * 977 + 13), decor = D.decor, nP = M.nbPistes(A), zLoin = P.pistes[P.pistes.length - 1].z, T = P.terminal, tl = T.x1 - T.x0, tz = T.z1 - T.z0, cx = (T.x0 + T.x1) / 2, cz = (T.z0 + T.z1) / 2;
    // le paysage (le relief est gardé tant que l'aéroport ne change pas de taille)
    const clePays = [A.id, ...DEH.cadre(P, zLoin)].join('|'); if(!pays || pays.cle !== clePays){ if(pays) pays.groupe.traverse(o => { if(o.geometry) o.geometry.dispose(); }); const t0 = performance.now(); pays = DEH.paysage(decor, P, zLoin, alea(A.id.length * 977 + 5)); pays.cle = clePays; pays.ms = Math.round(performance.now() - t0); } monde.add(pays.groupe);
    // la pelouse tondue de l'aéroport, les pistes, les voies
    monde.add(DEH.pelouse(P.piste.x1 - P.piste.x0 + 170, -zLoin + 60, .0, (P.piste.x0 + P.piste.x1) / 2, (zLoin - 40 - 100) / 2 + 20, decor === 'mer' ? '#BAD193' : '#AFD190'));
    for(let k = 0; k < nP; k++){ const pi = P.pistes[k], b = DEH.goudron(pi.x1 - pi.x0 + 26, pi.largeur + 16, .035, 0, pi.z), m = DEH.piste(pi.x1 - pi.x0, pi.largeur); m.position.z = pi.z; monde.add(b, m); }
    const asphalte = [], peints = [], choses = [];
    const ligne = (x1, z1, x2, z2, c = 0xEBC15A, l = .5, y = .13) => { const dx = x2 - x1, dz = z2 - z1, lg = Math.hypot(dx, dz); if(lg > .1) peints.push({ f:'boite', d:[l, .02, lg, 0], p:[(x1 + x2) / 2, y, (z1 + z2) / 2], r:[0, Math.atan2(dx, dz), 0], c }); };
    const voie = (x1, z1, x2, z2, l = 23) => { const dx = x2 - x1, dz = z2 - z1, lg = Math.hypot(dx, dz), a = Math.atan2(dx, dz), nx = Math.cos(a) * (l / 2 - 1), nz = -Math.sin(a) * (l / 2 - 1);
      asphalte.push({ f:'boite', d:[l + 5, .06, lg + l + 5, 0], p:[(x1 + x2) / 2, .02, (z1 + z2) / 2], r:[0, a, 0], c:0xB9BFC4 }, { f:'boite', d:[l, .08, lg + l, 0], p:[(x1 + x2) / 2, .03, (z1 + z2) / 2], r:[0, a, 0], c:0x9299A3 }); ligne(x1, z1, x2, z2); void nx; void nz; };
    voie(P.piste.x0 + 20, M.TAXI_Z, P.piste.x1 - 20, M.TAXI_Z); for(const b of P.bretelles) voie(b, P.pistes[nP - 1].z + 26, b, M.TAXI_Z); voie(P.piste.x0 + 20, P.pistes[nP - 1].z + 26, P.piste.x0 + 20, M.TAXI_Z); for(const l of P.liens) voie(l, M.TAXI_Z, l, M.VOIE_P);
    // le point d'arrêt avant la piste : deux lignes jaunes en travers
    for(const b of P.bretelles) for(const d of [0, 1.6]) ligne(b - 11, M.PISTE_Z + 34 + d, b + 11, M.PISTE_Z + 34 + d, 0xEBC15A, .55, .15);
    // l'aire de stationnement : de grandes dalles de béton (jusqu'au dernier hangar)
    const ax0 = P.liens[0] - 30, ax1 = Math.max(P.depot.x + 70, ...(P.hangars || []).map(g => g.x + 32)), azl = M.FACADE_Z - M.VOIE_P + 22; monde.add(DEH.beton(ax1 - ax0, azl, .1, (ax0 + ax1) / 2, (M.FACADE_Z + M.VOIE_P - 22) / 2));
    ligne(P.liens[0], M.VOIE_P, P.liens[1], M.VOIE_P); for(const d of [-4, 4]) ligne(P.liens[0], M.SERVICE_Z + d, P.depot.x, M.SERVICE_Z + d, 0xFFFFFF, .3); for(let x = P.liens[0] + 4; x < P.depot.x; x += 9) ligne(x, M.SERVICE_Z, x + 4, M.SERVICE_Z, 0xFFFFFF, .22);
    // les postes : la ligne d'entrée, une zone d'arrêt hachurée, les limites en pointillés rouges, le numéro, des cônes et des chariots
    P.postes.forEach((p, i) => {
      ligne(p.cx, p.nezZ, p.cx, M.VOIE_P); ligne(p.cx - 4, p.nezZ, p.cx + 4, p.nezZ); ligne(p.cx - 2.4, p.nezZ - 5, p.cx + 2.4, p.nezZ - 5, 0xEBC15A, .3);
      for(let k = 0; k < 9; k++){ ligne(p.cx - p.w / 2, M.FACADE_Z - 4 - k * 9.6, p.cx - p.w / 2, M.FACADE_Z - 9.6 - k * 9.6, 0xE0675A, .4); if(i === P.postes.length - 1) ligne(p.cx + p.w / 2, M.FACADE_Z - 4 - k * 9.6, p.cx + p.w / 2, M.FACADE_Z - 9.6 - k * 9.6, 0xE0675A, .4); }
      for(let k = 0; k < 6; k++) ligne(p.cx - p.w / 2 + 3 + k * 2.2, M.FACADE_Z - 9, p.cx - p.w / 2 + 6.4 + k * 2.2, M.FACADE_Z - 14, 0xE0675A, .35);
      const n = new T3.Mesh(new T3.PlaneGeometry(13, 6.5), new T3.MeshBasicMaterial({ map:texteCache(A.portes[i].nom, '#F1C968', '#3A4256', 256), transparent:true })); n.rotation.x = -Math.PI / 2; n.rotation.z = Math.PI; n.position.set(p.cx, .16, M.VOIE_P + 14); monde.add(n);
      for(const [dx, dz] of [[-p.w / 2 + 2.5, -30], [-p.w / 2 + 2.5, -44], [p.w / 2 - 3, -36]]) choses.push({ f:'cone', d:[.62, 1.5, 10], p:[p.cx + dx, .9, M.FACADE_Z + dz], c:0xF28F3F }, { f:'boite', d:[1.3, .14, 1.3], p:[p.cx + dx, .17, M.FACADE_Z + dz], c:0xF28F3F }, { f:'cyl', d:[.36, .44, .3, 10], p:[p.cx + dx, .95, M.FACADE_Z + dz], c:0xFFFFFF });
      const bx = p.cx - p.w / 2 + 5.5; for(let k = 0; k < 2; k++) choses.push({ f:'boite', d:[2.6, .3, 4], p:[bx, .7, M.FACADE_Z - 19 - k * 5], c:0x9AA6B4 }, { f:'boite', d:[2.4, 1.5, 3.4, .25], p:[bx, 1.6, M.FACADE_Z - 19 - k * 5], c:k ? 0x5F90C9 : 0xDCE2E8 }, ...[-1, 1].flatMap(s => [-1.3, 1.3].map(z => ({ f:'cyl', d:[.34, .34, .3, 9], p:[bx + s * 1.1, .4, M.FACADE_Z - 19 - k * 5 + z], r:[0, 0, Math.PI / 2], c:0x3A4150 }))));
    });
    // de grands mâts d'éclairage au bord de l'aire
    for(let x = ax0 + 16; x < ax1 - 40; x += 78) choses.push(...DEH.projecteur(x, M.FACADE_Z - 3, 21));
    { const as = new T3.Mesh(fusion(asphalte), MAT); as.receiveShadow = true; monde.add(as, new T3.Mesh(fusion(peints), MATB), objet(choses)); }
    // l'aérogare : dalle, socle, colonnes blanches ; les murs sont en verre, le toit s'enlève quand on zoome
    const bat = [{ f:'boite', d:[tl + 5, .52, tz + 5, .1], p:[cx, .26, cz], c:0xE9E4DA }, { f:'boite', d:[tl + 2, 1.1, .8], p:[cx, 1, T.z1 - .2], c:0xF6F2EA }, { f:'boite', d:[tl + 2, .7, .6], p:[cx, .85, T.z0], c:0xF6F2EA }];
    for(const x of [T.x0, T.x1]) bat.push({ f:'boite', d:[.8, 1.1, tz], p:[x, 1, cz], c:0xF6F2EA });
    const nc = Math.max(2, Math.floor(tl / 23)), ncz = Math.max(2, Math.round(tz / 22)), colonne = (x, z) => bat.push({ f:'cyl', d:[.62, .5, 11.6, 12], p:[x, 6.3, z], c:0xFBF9F4 }, { f:'cyl', d:[1.5, .62, 1.3, 14], p:[x, 12, z], c:0xFBF9F4 });
    for(let k = 0; k <= nc; k++){ colonne(T.x0 + k * tl / nc, T.z0 + .3); colonne(T.x0 + k * tl / nc, T.z1 - .3); } for(let k = 1; k < ncz; k++){ colonne(T.x0, T.z0 + k * tz / ncz); colonne(T.x1, T.z0 + k * tz / ncz); }
    // l'auvent côté ville et ses poteaux, le trottoir, les bacs à fleurs, les bancs
    bat.push({ f:'boite', d:[tl + 6, .9, 11, .4], p:[cx, 7.4, T.z1 + 5.6], c:0xFBF9F4 }, { f:'boite', d:[tl + 6.4, .35, 1], p:[cx, 7.4, T.z1 + 11], c:0xE5806B }, { f:'boite', d:[tl + 40, .3, 13, .1], p:[cx, .15, T.z1 + 6.4], c:0xDED9CE });
    for(let x = T.x0 + 6; x < T.x1; x += 16) bat.push({ f:'cyl', d:[.22, .22, 7, 9], p:[x, 3.7, T.z1 + 10.4], c:0xBCC6D1 }, { f:'boite', d:[3.4, .8, 1.1, .2], p:[x + 7, .7, T.z1 + 11.4], c:0xE3C39B }, ...[-1, 0, 1].map(k => ({ f:'boule', d:[.62], p:[x + 7 + k, 1.3, T.z1 + 11.4], c:[0x7DB56C, 0xE9A0A8, 0x98C97F][k + 1] })));
    monde.add(objet(bat));
    const toitP = [{ f:'boite', d:[tl + 7, 1.8, tz + 8, .8], p:[cx, 13.6, cz], c:0xFBF9F4 }, { f:'boite', d:[tl + 7.4, .5, tz + 8.4, .2], p:[cx, 12.9, cz], c:0xE5806B }, { f:'boite', d:[tl + 1, .5, tz + 1, .1], p:[cx, 14.7, cz], c:0xE7E9EA }];
    // des verrières, des panneaux solaires, un jardin sur le toit, les machines
    const nv = Math.max(2, Math.floor(tl / 26)); for(let k = 0; k < nv; k++){ const x = T.x0 + (k + .5) * tl / nv; toitP.push({ f:'boite', d:[tl / nv * .62, 1.5, 7, .5], p:[x, 15.5, cz + tz * .2], c:0xFBF9F4 }, { f:'boite', d:[tl / nv * .56, .6, 6, .2], p:[x, 16.2, cz + tz * .2], c:0x9FCDE6 }); }
    for(let i = 0; i < Math.floor(tl * .42 / 4.6); i++) for(let k = 0; k < 4; k++) toitP.push({ f:'boite', d:[4, .16, 2.6, 0], p:[T.x1 - 6 - i * 4.6, 15.6, cz - tz * .1 - k * 4.4], r:[.32, 0, 0], c:(i + k) % 5 ? 0x4F6FA3 : 0x5F80B5 });
    toitP.push({ f:'boite', d:[tl * .3, .5, tz * .3, .2], p:[T.x0 + tl * .2, 15.1, cz - tz * .22], c:0xA9CE8B }); for(let k = 0; k < 16; k++) toitP.push({ f:'boule', d:[.9 + rnd() * .8], p:[T.x0 + tl * (.07 + rnd() * .26), 15.9, cz - tz * (.1 + rnd() * .24)], c:[0x7DB56C, 0x98C97F, 0x5E9C60][k % 3] });
    for(let k = 0; k < Math.floor(tl / 34); k++) toitP.push({ f:'boite', d:[5.4, 2.2, 4, .3], p:[T.x0 + 14 + k * 34 + rnd() * 8, 16, T.z1 - 8], c:0xDCE2E8 }, { f:'cyl', d:[1.2, 1.2, .5, 14], p:[T.x0 + 14 + k * 34 + rnd() * 8, 17.2, T.z1 - 8], c:0xA3AEBB });
    toit = objet(toitP); monde.add(toit);
    /* L'éclairage de l'aérogare. La nuit, quand on zoome et que le toit s'enlève, l'intérieur
       n'était éclairé que par le peu de lune qui reste : on ne voyait plus ni les comptoirs ni la
       foule. Deux choses, donc : des bandeaux lumineux suspendus au plafond, qu'on voit dès que le
       toit est retiré, et quelques lampes douces qui éclairent vraiment le sol, les constructions
       et les passagers. Les lampes restent dans la scène en permanence (changer leur nombre
       obligerait la carte graphique à tout recompiler) : seule leur force varie avec l'heure. */
    const neons = [], rangs = Math.max(2, Math.round(tz / 16));
    for(let r = 0; r < rangs; r++){
      const nz = T.z0 + (r + .5) * tz / rangs;
      for(let bx = T.x0 + 8; bx < T.x1 - 6; bx += 16) neons.push({ f:'boite', d:[11, .5, 1.1], p:[bx + 5.5, 10.4, nz], c:0xFFF6E2 });
    }
    plafonniers = new T3.Mesh(fusion(neons), new T3.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:.2, depthWrite:false }));
    monde.add(plafonniers);
    lampesTerm = [];
    const nLampes = Math.max(2, Math.min(5, Math.round(tl / 90)));
    for(let k = 0; k < nLampes; k++){
      const pl = new T3.PointLight(0xFFE7BE, 0, tl / nLampes + tz + 60, 1.4);
      pl.position.set(T.x0 + (k + .5) * tl / nLampes, 11, cz);
      monde.add(pl); lampesTerm.push(pl);
    }
    // les façades vitrées (elles s'allument la nuit, et deviennent transparentes quand on regarde dedans)
    vitres = new T3.MeshLambertMaterial({ color:0xA9D4EC, emissive:0x000000, transparent:true, opacity:1, side:T3.DoubleSide });
    { const ct = document.createElement('canvas'); ct.width = 512; ct.height = 128; const x = ct.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(1, '#DDEAF2'); x.fillStyle = gr; x.fillRect(0, 0, 512, 128); x.fillStyle = 'rgba(255,255,255,.5)'; for(let k = 0; k < 4; k++){ x.beginPath(); x.moveTo(k * 128 + 20, 128); x.lineTo(k * 128 + 70, 0); x.lineTo(k * 128 + 96, 0); x.lineTo(k * 128 + 46, 128); x.fill(); } x.fillStyle = 'rgba(88,112,140,.55)'; for(let k = 0; k < 512; k += 64) x.fillRect(k, 0, 3, 128); x.fillRect(0, 62, 512, 2.5); x.fillRect(0, 0, 512, 3); const tv = new T3.CanvasTexture(ct); tv.wrapS = T3.RepeatWrapping; tv.repeat.set(tl / 46, 1); tv.anisotropy = 4; vitres.map = tv; }
    for(const [w, x, z, r] of [[tl, cx, T.z0, Math.PI], [tl, cx, T.z1 - .2, 0], [tz, T.x0, cz, -Math.PI / 2], [tz, T.x1, cz, Math.PI / 2]]){ const f = new T3.Mesh(new T3.PlaneGeometry(w - 1, 11.4), vitres); f.rotation.y = r; f.position.set(x, 6.9, z); f.renderOrder = 4; monde.add(f); }
    // le nom de l'aéroport, sur le toit
    const nomA = new T3.Mesh(new T3.PlaneGeometry(Math.min(tl * .5, 120), Math.min(tl * .5, 120) / 8), new T3.MeshBasicMaterial({ map:texte(D.nom.toUpperCase(), 1024, 128, null, '#E5806B', 104), transparent:true })); nomA.rotation.x = -Math.PI / 2; nomA.rotation.z = Math.PI; nomA.position.set(cx - tl * .2, 15.05, cz + tz * .42); toit.add(nomA);
    cleInt = ''; agents.length = 0; files.check.length = files.secu.length = files.pass.length = 0; tSim = null; coupe = null;
    // les portes : passerelle (rotonde et couloir) ou escalier
    P.postes.forEach((p, i) => {
      if(!A.portes[i].passerelle) return;
      const rot = objet([{ f:'cyl', d:[1.1, 1.5, 4.4, 14], p:[0, 2.2, 0], c:0xBCC6D1 }, { f:'cyl', d:[3, 3, 3.6, 22], p:[0, 5.6, 0], c:0xFBF9F4 }, { f:'cyl', d:[3.05, 3.05, 1.3, 22], p:[0, 5.8, 0], c:0x9FCDE6 }, { f:'cyl', d:[3.3, 3.3, .5, 22], p:[0, 7.5, 0], c:0xE5806B }]);
      rot.position.set(p.cx + 9, 0, M.FACADE_Z - 4); monde.add(rot);
      const couloir = objet([{ f:'boite', d:[3, 3, 1, 0], p:[0, 0, .5], c:0xFBF9F4 }, { f:'boite', d:[3.06, 1.1, .84, 0], p:[0, .25, .5], c:0x9FCDE6 }, { f:'boite', d:[3.2, .35, 1, 0], p:[0, 1.6, .5], c:0xE5806B }]);
      couloir.position.set(p.cx + 9, 5.2, M.FACADE_Z - 4); monde.add(couloir);
      const pied = objet([{ f:'cyl', d:[.36, .36, 5, 10], p:[0, -2.5, 0], c:0xBCC6D1 }, { f:'boite', d:[3, .7, 1.3], p:[0, -4.6, 0], c:0xEBC15A }, ...[-1, 1].map(q => ({ f:'cyl', d:[.55, .55, .5, 12], p:[q * 1.4, -4.7, 0], r:[0, 0, Math.PI / 2], c:0x3A4150 }))]);
      monde.add(pied);
      passerelles.push({ porte:i, couloir, pied, x0:p.cx + 9, z0:M.FACADE_Z - 4, sorti:0 });
    });
    // la tour de contrôle, le dépôt des véhicules
    const tour = objet(DEH.tour()); tour.position.set(P.tour.x, 0, P.tour.z); monde.add(tour);
    const dep = objet(DEH.depot()); dep.position.set(P.depot.x, .1, P.depot.z + 10); monde.add(dep);
    // les hangars : construits, ils ont leur enseigne et leur porte ; sinon un terrain de chantier avec un panneau
    for(const hg of P.hangars || []){
      const H = M.HANGARS[hg.k], bati = !!(A.hangars || {})[hg.k], b = objet(DEH.hangar(hg.k, bati)); b.position.set(hg.x, .1, hg.z); monde.add(b);
      const pan = new T3.Mesh(new T3.PlaneGeometry(21, 3), new T3.MeshBasicMaterial({ map:texteCache(H.ico + ' ' + H.nom, bati ? '#FBF9F4' : '#EBC15A', '#3A4256', 1024), side:T3.DoubleSide, transparent:true })); pan.rotation.y = Math.PI; pan.position.set(hg.x, bati ? 9.9 : 4.6, hg.z - 14.6); monde.add(pan);
    }
    cleCuve = '';                                                    // les cuves sont construites dans majCuve (selon leur niveau)
    // côté ville : l'avenue, le parking arboré et ses voitures, les réverbères
    const zR = T.z1 + 21, zP = T.z1 + 70, xg = T.x0 - 34, xd = T.x1 + 34, route = [], ville = []; monde.add(DEH.goudron(tl + 760, 17, .06, cx, zR), DEH.goudron(xd - xg, 66, .07, cx, zP));
    const trait = (w, d, x, z, c = 0xFFFFFF) => route.push({ f:'boite', d:[w, .02, d, 0], p:[x, .12, z], c }); for(let x = cx - tl / 2 - 370; x < cx + tl / 2 + 370; x += 9) trait(4, .24, x, zR); for(const s2 of [-1, 1]) route.push({ f:'boite', d:[tl + 760, .22, 1.2, 0], p:[cx, .08, zR + s2 * 9], c:0xDED9CE });
    for(const x of [T.x0 + tl * .28, T.x0 + tl * .72]) for(let k = 0; k < 7; k++) trait(5, 1.1, x, zR - 7 + k * 2.3);
    for(const x of [xg + 8, xd - 8]) monde.add(DEH.goudron(9, 32, .065, x, T.z1 + 42));
    const teintesV = [0xE5806B, 0x5F90C9, 0xF6F2EA, 0x3E4F6E, 0xA3AEBB, 0xEBC15A, 0x5F9E76, 0xF6F2EA];
    for(let r = 0; r < 4; r++){ const z = zP - 23 + r * 15.4; for(let x = xg + 8; x < xd - 5; x += 3.1){ trait(.16, 5.2, x, z); if(rnd() < .62) ville.push(...DEH.tourne(DEH.voiture(teintesV[Math.floor(rnd() * 8)], true), x + 1.55, z, rnd() < .5 ? 0 : Math.PI, .1)); } }
    for(const z of [zP - 15.3, zP + 15.4]){ route.push({ f:'boite', d:[xd - xg - 18, .3, 2.4, .1], p:[cx, .2, z], c:0xBFD9A2 }); for(let x = xg + 16; x < xd - 12; x += 14) ville.push(...DEH.arbreP(x, z, .85 + rnd() * .3, .2)); }
    for(let x = xg; x < xd; x += 26) ville.push(...DEH.reverbere(x, zR + 10.2)); for(const x of [xg - 3, xd + 3]) for(let z = zP - 28; z < zP + 34; z += 12) ville.push(...DEH.arbreP(x, z, 1));
    { const ro = new T3.Mesh(fusion(route), MAT); ro.receiveShadow = true; monde.add(ro, objet(ville)); }
    // les voitures qui passent dans l'avenue
    voituresR = new T3.InstancedMesh(fusion(DEH.voiture(0xF6F2EA)), MAT, 12); voituresR.castShadow = true; voituresR.frustumCulled = false; voituresR.userData = { x0:cx - tl / 2 - 370, l:tl + 740, z:zR, u:Array.from({ length:12 }, (_, k) => ({ p:rnd(), v:9 + rnd() * 6, s:k % 2 ? 1 : -1 })) }; { const c2 = new T3.Color(); for(let k = 0; k < 12; k++) voituresR.setColorAt(k, c2.set(teintesV[k % 8]).lerp(new T3.Color(0xFFFFFF), .15)); } monde.add(voituresR);
    // les feux de piste (ils brillent la nuit)
    const pts = [];
    for(let k = 0; k < M.nbPistes(A); k++) for(let x = P.pistes[k].x0; x <= P.pistes[k].x1; x += 30){ pts.push(x, .6, P.pistes[k].z - 23, x, .6, P.pistes[k].z + 23); }
    for(let x = P.piste.x0 + 20; x <= P.piste.x1 - 20; x += 25) pts.push(x, .4, M.TAXI_Z - 12, x, .4, M.TAXI_Z + 12);
    const gl = new T3.BufferGeometry(); gl.setAttribute('position', new T3.Float32BufferAttribute(pts, 3));
    const colL = []; for(let k = 0; k < pts.length / 3; k++){ const piste_ = pts[k * 3 + 2] < M.TAXI_Z - 20; colL.push(piste_ ? 1 : .2, piste_ ? .95 : .45, piste_ ? .8 : 1); }
    gl.setAttribute('color', new T3.Float32BufferAttribute(colL, 3));
    lampes = new T3.Points(gl, new T3.PointsMaterial({ size:2.4, vertexColors:true, transparent:true, opacity:.2, sizeAttenuation:true, depthWrite:false })); monde.add(lampes);
    // les halos des lampes, la nuit : au pied des mâts et des réverbères
    { const h = []; for(let x = ax0 + 16; x < ax1 - 40; x += 78) h.push([x, M.FACADE_Z - 22, 34]); for(let x = xg; x < xd; x += 26) h.push([x, zR + 6, 12]); for(let x = T.x0 + 10; x < T.x1; x += 24) h.push([x, T.z0 - 9, 17]); const ch = document.createElement('canvas'); ch.width = ch.height = 64; const q = ch.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,226,160,.8)'); gr.addColorStop(1, 'rgba(255,226,160,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); halos = new T3.InstancedMesh(new T3.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ map:new T3.CanvasTexture(ch), transparent:true, opacity:0, depthWrite:false, blending:T3.AdditiveBlending }), h.length); const m4 = new T3.Matrix4(); h.forEach(([x, z, r], i) => halos.setMatrixAt(i, m4.makeScale(r, 1, r).setPosition(x, .3, z))); halos.frustumCulled = false; halos.renderOrder = 2; monde.add(halos); }
    // l'immobilier de l'aéroport
    for(const b of A.immo || []){ const pl = P.parcelles[b.parcelle]; if(!pl) continue; const g = objet(DEH.immo(b.type)); g.position.set(pl.x, .1, pl.z); g.rotation.y = Math.PI; monde.add(g); monde.add(DEH.beton(54, 46, .08, pl.x, pl.z)); }
    // la neige qui tombe
    const ng = new T3.BufferGeometry(), np = []; for(let k = 0; k < 2500; k++) np.push((Math.random() - .5) * 1600, Math.random() * 300, (Math.random() - .5) * 1600 - 120);
    ng.setAttribute('position', new T3.Float32BufferAttribute(np, 3));
    neige = new T3.Points(ng, new T3.PointsMaterial({ color:0xFFFFFF, size:1.6, transparent:true, opacity:.9, depthWrite:false })); neige.visible = false; monde.add(neige);
  }

  /* ---------- Les avions ---------- */
  const RAYON = { atr72:1.35, q400:1.35, e190:1.5, a220:1.75, a320:2, b738:1.95, a321:2, b789:2.9, a359:3, b77w:3.15, a388:3.6 };
  function aile(envergure, cordeRacine, cordeBout, fleche, epaisseur){
    const s = new T3.Shape();
    s.moveTo(0, 0); s.lineTo(envergure, -fleche); s.lineTo(envergure, -fleche - cordeBout); s.lineTo(0, -cordeRacine); s.lineTo(0, 0);
    const g = new T3.ExtrudeGeometry(s, { depth:epaisseur, bevelEnabled:false });
    g.translate(0, 0, -epaisseur / 2); g.rotateX(Math.PI / 2); g.computeVertexNormals();
    return g;
  }
  // une bande le long du bord de fuite (volets, ailerons) : de la fraction x0 à x1 de l'envergure, sur la fraction `part` de la corde
  function bandeFuite(envergure, cordeRacine, cordeBout, fleche, epaisseur, x0, x1, part){
    const corde = x => cordeRacine + (cordeBout - cordeRacine) * x / envergure, fuite = x => -(cordeRacine + (fleche + cordeBout - cordeRacine) * x / envergure);
    const a = x0 * envergure, b = x1 * envergure, s = new T3.Shape();
    s.moveTo(a, fuite(a)); s.lineTo(b, fuite(b)); s.lineTo(b, fuite(b) + corde(b) * part); s.lineTo(a, fuite(a) + corde(a) * part); s.lineTo(a, fuite(a));
    const g = new T3.ExtrudeGeometry(s, { depth:epaisseur, bevelEnabled:false });
    g.translate(0, 0, -epaisseur / 2); g.rotateX(Math.PI / 2); g.computeVertexNormals();
    return g;
  }
  function couleursLivree(comp, livree){
    const C = M.COMPAGNIES[comp], c1 = new T3.Color(C.c1), c2 = new T3.Color(C.c2), c3 = new T3.Color(C.c3), blanc = new T3.Color(0xF4F6F8), or = new T3.Color(0xD4AF37);
    return { c1, c2, c3, blanc, or, livree };
  }
  // le fuselage : un tour (lathe) avec des couleurs selon la livrée (bandes, ventre, hublots)
  function fuselage(type, comp, livree, lg, r){
    const prof = [], n = 72;
    for(let k = 0; k <= n; k++){
      const u = k / n, z = u * lg;
      let rr = r;
      if(u < .12) rr = r * Math.pow(u / .12, .55);               // le nez arrondi
      else if(u > .74) rr = r * (1 - Math.pow((u - .74) / .26, 1.6) * .82);   // la queue qui s'affine
      prof.push(new T3.Vector2(Math.max(.05, rr), z));
    }
    const g = new T3.LatheGeometry(prof, 40);
    g.rotateX(Math.PI / 2); g.translate(0, 0, -lg / 2); g.rotateY(Math.PI);    // nez vers +z
    // la queue relevée (pour l'empennage)
    const a = g.attributes.position.array;
    for(let i = 0; i < a.length; i += 3){ const u = (lg / 2 - a[i + 2]) / lg; if(u > .7) a[i + 1] += (u - .7) * r * 1.6; if(AV(type).deuxPonts) a[i + 1] *= a[i + 1] > 0 ? 1.25 : 1; }
    g.computeVertexNormals();
    const L = couleursLivree(comp, livree), col = [], cc = new T3.Color();
    for(let i = 0; i < a.length; i += 3){
      const y = a[i + 1] / r, u = (lg / 2 - a[i + 2]) / lg;        // u : 0 au nez, 1 à la queue
      let c = L.blanc;
      if(livree === 'ventre' && y < -.15) c = L.c1;
      if(livree === 'bande' && y > -.35 && y < .05) c = L.c1;
      if(livree === 'bande' && y >= .05 && y < .14) c = L.c2;
      if(livree === 'speciale') c = u < .18 || u > .78 ? L.c2 : L.c1;
      if(livree === 'or') c = y < -.2 ? L.c1 : L.or;
      if(livree === 'degrade') c = cc.set(L.c1).lerp(L.c2, clamp(u * 1.15, 0, 1));
      if(livree === 'pointes') c = u < .14 || u > .86 ? L.c1 : y < -.5 ? L.c2 : L.blanc;
      if(livree === 'base' && y > -.42 && y < -.28 && u > .1) c = L.c1;
      // les hublots (une bande sombre), le poste de pilotage
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return g;
  }
  const AV = t => M.AVIONS[t];
  function modeleAvion(type, comp, livree){
    const cle = type + '|' + comp + '|' + livree;
    if(modeles.has(cle)) return modeles.get(cle);
    const A = AV(type), C = M.COMPAGNIES[comp], r = RAYON[type], lg = A.longueur, env = A.envergure;
    const hDq = () => r * (A.taille === 'S' ? 2.6 : 2.2);
    const L = couleursLivree(comp, livree), c1 = L.c1.getHex(), c2 = L.c2.getHex(), c3 = livree === 'or' ? 0xD4AF37 : L.c3.getHex(), gris = 0xC9CED6;
    const p = [];
    p.push({ g:fuselage(type, comp, livree, lg, r) });
    const haute = A.aile === 'haute', yAile = haute ? r * .85 : -r * .32, zAile = haute ? lg * .02 : lg * .06;
    const corde = haute ? lg * .12 : lg * (A.taille === 'S' ? .17 : .2), fleche = haute ? 0 : corde * (A.taille === 'L' || A.taille === 'XL' ? 1.2 : .9);
    for(const s of [1, -1]){
      const ga = aile(env / 2 - r * .6, corde, corde * .35, fleche, r * .16);
      p.push({ g:ga, p:[s * r * .6, yAile, zAile + corde / 2], s:[s, 1, 1], c:gris });
      // les volets (près du fuselage) et les ailerons (vers le bout), un ton plus sombre
      const lg1 = env / 2 - r * .6;
      p.push({ g:bandeFuite(lg1, corde, corde * .35, fleche, r * .2, .08, .56, .24), p:[s * r * .6, yAile, zAile + corde / 2], s:[s, 1, 1], c:0xA9B2BE, nc:true });
      p.push({ g:bandeFuite(lg1, corde, corde * .35, fleche, r * .2, .64, .94, .2), p:[s * r * .6, yAile, zAile + corde / 2], s:[s, 1, 1], c:0x8E99A6, nc:true });
      // le saumon (winglet) des réacteurs
      if(!haute) p.push({ f:'boite', d:[.25, r * .9, corde * .3], p:[s * (env / 2 - .1), yAile + r * .45, zAile + corde / 2 - fleche - corde * .2], r:[0, 0, -s * .25], c:c1 });
      // l'empennage horizontal
      p.push({ g:aile(env * .17, corde * .55, corde * .25, corde * .45, r * .12), p:[s * r * .3, r * (haute ? 1.9 : .45), -lg / 2 + corde * .65], s:[s, 1, 1], c:livree === 'speciale' ? c1 : gris });
      // les moteurs
      const nM = A.moteurs === 'quatre' ? 2 : 1;
      for(let k = 0; k < nM; k++){
        const ex = s * (r + (env / 2) * (nM === 2 ? (k ? .62 : .3) : (haute ? .22 : .3)));
        const ez = zAile + corde / 2 - fleche * Math.abs(ex) / (env / 2) + (haute ? corde * .55 : corde * .35);
        if(A.moteurs === 'helices'){
          p.push({ f:'cyl', d:[r * .32, r * .26, corde * 1.4, 10], p:[ex, yAile - r * .15, ez - corde * .4], r:[Math.PI / 2, 0, 0], c:c3 });
          p.push({ f:'cone', d:[r * .14, r * .3, 8], p:[ex, yAile - r * .15, ez + corde * .45], r:[Math.PI / 2, 0, 0], c:0x2A3442 });
        } else {
          // le moteur est accroché SOUS l'aile par un mât : son entrée d'air dépasse devant le bord d'attaque, sa tuyère finit sous l'aile
          const re = r * (A.gros ? .55 : .42), xl = (Math.abs(ex) - r * .6) / (env / 2 - r * .6);
          const zBord = zAile + corde / 2 - fleche * clamp(xl, 0, 1);                       // le bord d'attaque à cet endroit de l'aile
          const zm = zBord + re * 1.05, pieds = r * 1.35 + (A.taille === 'S' ? .5 : A.taille === 'M' ? .6 : .75), ym = Math.max(yAile - r * .08 - re * 1.05 - .15, -pieds + re + 1);     // jamais plus bas qu'1 m au-dessus du sol                // le centre de la nacelle
          p.push({ f:'cyl', d:[re, re * .86, re * 3.3, 16], p:[ex, ym, zm], r:[Math.PI / 2, 0, 0], c:c3 });
          p.push({ f:'cyl', d:[re * .82, re * .82, .2, 16], p:[ex, ym, zm + re * 1.66], r:[Math.PI / 2, 0, 0], c:0x1E2430, nc:true });
          p.push({ f:'cyl', d:[re * 1.03, re * 1.03, re * .3, 16], p:[ex, ym, zm + re * 1.45], r:[Math.PI / 2, 0, 0], c:0xE3E7EC });              // la lèvre de l'entrée d'air
          p.push({ f:'cone', d:[re * .22, re * .5, 8], p:[ex, ym, zm + re * 1.62], r:[Math.PI / 2, 0, 0], c:0xC9CED6, nc:true });                    // le cône central de la soufflante
          p.push({ f:'cone', d:[re * .55, re * 1.1, 12], p:[ex, ym, zm - re * 1.95], r:[-Math.PI / 2, 0, 0], c:0x4A5058 });                      // la tuyère
          p.push({ f:'boite', d:[Math.max(.3, re * .22), re * .95, re * 2.3], p:[ex, yAile - r * .08 - re * .3, zm - re * .15], c:gris });        // le mât, entre l'aile et la nacelle
        }
      }
    }
    // les hublots un par un (deux rangées sur l'A380), les portes, le cockpit
    const rUn = u => u < .12 ? r * Math.pow(u / .12, .55) : u > .74 ? r * (1 - Math.pow((u - .74) / .26, 1.6) * .82) : r;
    const pasH = Math.max(lg * .021, .9);
    for(const rang of A.deuxPonts ? [.2, .72] : [.27]) for(let u = .19; u <= .7; u += pasH / lg) for(const sd of [1, -1]){
      const rr = rUn(u), yy = r * rang, x = Math.sqrt(Math.max(.01, rr * rr - yy * yy));
      p.push({ f:'boite', d:[.16, r * .1, pasH * .5], p:[sd * (x + .01), yy * (A.deuxPonts && rang > .5 ? 1.25 : 1), lg / 2 - u * lg], c:0x27323F, nc:true });
    }
    for(const u of A.taille === 'S' ? [.15, .7] : [.15, .45, .72]) for(const sd of [1, -1])
      p.push({ f:'boite', d:[.2, r * .62, lg * .018], p:[sd * (rUn(u) * .985), r * .1, lg / 2 - u * lg], c:0xDDE2E8, nc:true });
    // les vitres du cockpit : sur la peau du nez, deux de chaque côté et un pare-brise en V devant
    for(const u of [.055, .085]) for(const sd of [1, -1]){ const rr = rUn(u), yy = r * .44, x = Math.sqrt(Math.max(.01, rr * rr - yy * yy)); p.push({ f:'boite', d:[.2, r * .26, lg * .02], p:[sd * (x + .02), yy, lg / 2 - u * lg], c:0x1E2A38, nc:true }); }
    for(const sd of [1, -1]){ const u = .03, rr = rUn(u), yy = r * .36, x = Math.sqrt(Math.max(.01, rr * rr - yy * yy)); p.push({ f:'boite', d:[x * 1.0, r * .24, .16], p:[sd * x * .5, yy + r * .02, lg / 2 - u * lg + .04], r:[0, sd * .5, 0], c:0x1E2A38, nc:true }); }
    // la liaison aile-fuselage
    if(!haute) p.push({ f:'boite', d:[r * 1.9, r * .4, corde * 1.15], p:[0, yAile + r * .05, zAile + corde * .35], c:0xDDE2E8 });
    // les feux de bout d'aile : rouge à gauche, vert à droite, blanc à la queue
    p.push({ f:'boite', d:[.3, .3, .5], p:[env / 2 - .2, yAile + (haute ? 0 : r * .9), zAile + corde / 2 - fleche - corde * .5], c:0x2BA84A, nc:true });
    p.push({ f:'boite', d:[.3, .3, .5], p:[-(env / 2 - .2), yAile + (haute ? 0 : r * .9), zAile + corde / 2 - fleche - corde * .5], c:0xE5383B, nc:true });
    p.push({ f:'boite', d:[.3, .3, .3], p:[0, r * .55 + hDq(), -lg / 2 + lg * .02], c:0xFFFFFF, nc:true });
    // la dérive (aux couleurs de la compagnie)
    const hD = hDq(), cD = lg * .16;
    const sD = new T3.Shape(); sD.moveTo(0, 0); sD.lineTo(cD, 0); sD.lineTo(cD * 1.25, hD); sD.lineTo(cD * .75, hD); sD.lineTo(0, 0);
    const gD = new T3.ExtrudeGeometry(sD, { depth:r * .14, bevelEnabled:false }); gD.translate(0, 0, -r * .07); gD.rotateY(Math.PI / 2); gD.computeVertexNormals();
    p.push({ g:gD, p:[0, r * .55, -lg / 2 + lg * .05 + cD], c:livree === 'or' ? 0xD4AF37 : c1 });
    p.push({ f:'boite', d:[r * .17, hD * .2, cD * .55], p:[0, r * .55 + hD * .55, -lg / 2 + lg * .05 + cD * .35], c:c2 });
    // le train d'atterrissage
    const wr = A.taille === 'S' ? .5 : A.taille === 'M' ? .6 : .75, nbRang = A.taille === 'L' || A.taille === 'XL' ? 3 : 1;
    const roue = (x, y, z, w) => { p.push({ f:'cyl', d:[wr, wr, w, 12], p:[x, y, z], r:[0, 0, Math.PI / 2], c:0x1E2430 }, { f:'cyl', d:[wr * .55, wr * .55, w + .08, 10], p:[x, y, z], r:[0, 0, Math.PI / 2], c:0xB9BEC6, nc:true }); };
    p.push({ f:'cyl', d:[.2, .2, r * 1.3, 6], p:[0, -r * .7, lg * .36], c:0x8C949F, nc:true });                         // la jambe avant et ses deux roues
    for(const sd of [-1, 1]) roue(sd * .42, -r * 1.35, lg * .36, .36);
    for(const sd of [1, -1]){
      p.push({ f:'cyl', d:[.26, .26, r * 1.1, 6], p:[sd * r * .7, -r * .75, zAile + corde * .4], c:0x8C949F, nc:true });                // les jambes principales
      p.push({ f:'boite', d:[.5, .22, corde * .5], p:[sd * r * .7, -r * .3, zAile + corde * .4], c:0x9AA3AE, nc:true });                // la trappe
      if(nbRang === 1) for(const dx of [-.3, .3]) roue(sd * r * .7 + dx, -r * 1.35, zAile + corde * .4, .3);                              // deux roues côte à côte
      else for(const k of [-1, 0, 1]) roue(sd * r * .7, -r * 1.35, zAile + corde * .4 + k * wr * 2.5, .55);                              // le bogie : trois essieux
    }
    const geo = fusion(p);
    // les hélices (elles tournent)
    let helices = null;
    if(A.moteurs === 'helices'){
      // une hélice centrée sur son moyeu (elle tourne sur elle-même), posée devant chaque moteur
      const hp = []; for(let b = 0; b < 6; b++) hp.push({ f:'boite', d:[.25, r * 1.5, .08], p:[0, 0, 0], r:[0, 0, b * Math.PI / 3], c:0x22262E });
      helices = { geo:fusion(hp), pos:[1, -1].map(s => [s * (r + (env / 2) * .22), yAile - r * .15, zAile + corde / 2 + corde * .55 + corde * .52]) };
    }
    const m = { geo, helices, r, lg, pieds:r * 1.35 + wr };        // pieds : la hauteur des roues sous l'axe du fuselage (l'avion se pose dessus)
    modeles.set(cle, m);
    return m;
  }
  function creerAvion(v, P){
    const liv = P.livrees[v.comp] ? P.livrees[v.comp].choisie : 'base';
    const md = modeleAvion(v.avion, v.comp, liv);
    const g = new T3.Group(), corps = new T3.Group();
    corps.add(maille(md.geo));
    const helices = creerHelices(md); if(helices) corps.add(helices);
    g.add(corps);
    // l'ombre (un disque sombre posé au sol)
    const ombre = new T3.Mesh(new T3.CircleGeometry(1, 20), new T3.MeshBasicMaterial({ color:0x000000, transparent:true, opacity:.12, depthWrite:false }));
    ombre.rotation.x = -Math.PI / 2; ombre.scale.set(md.lg * .46, AV(v.avion).envergure * .22, 1);
    scene.add(ombre);
    scene.add(g);
    corps.position.y = md.pieds;
    g.userData.vol = v.id;
    return { obj:g, corps, ombre, helices, md, liv };
  }

  // les hélices : un groupe, une hélice par moteur, chacune tourne autour de son propre axe
  function creerHelices(md){
    if(!md.helices) return null;
    const g = new T3.Group();
    for(const p of md.helices.pos){ const h = maille(md.helices.geo); h.position.set(...p); g.add(h); }
    return g;
  }
  /* ---------- Les véhicules ---------- */
  const MODELES_V = {
    carburant:() => [{ f:'boite', d:[2.4, 2.2, 2.2], p:[0, 1.5, 3.4], c:0xF4F4F0 }, { f:'cyl', d:[1.25, 1.25, 5.2, 12], p:[0, 1.9, -.6], r:[Math.PI / 2, 0, 0], c:0xF2C230 }, { f:'boite', d:[2.4, .5, 7.6], p:[0, .55, .4], c:0x3A3F47 }],
    repas:() => [{ f:'boite', d:[2.4, 2.1, 2], p:[0, 1.4, 3.2], c:0xF4F4F0 }, { f:'boite', d:[2.6, 2.8, 4.6], p:[0, 3.1, -.6], c:0x4F7CAC }, { f:'boite', d:[2.4, .5, 7.2], p:[0, .55, .4], c:0x3A3F47 }],
    bagages:() => [{ f:'boite', d:[1.7, 1.4, 2.4], p:[0, 1, 2.6], c:0xF2C230 }, { f:'boite', d:[1.9, .8, 2.6], p:[0, .8, -.3], c:0x8C949F }, { f:'boite', d:[1.5, .8, 2], p:[0, 1.6, -.3], c:0xD7263D }, { f:'boite', d:[1.9, .8, 2.6], p:[0, .8, -3.3], c:0x8C949F }, { f:'boite', d:[1.5, .8, 2], p:[0, 1.6, -3.3], c:0x1B98E0 }],
    nettoyage:() => [{ f:'boite', d:[2.1, 2.2, 4.8], p:[0, 1.4, 0], c:0x5FA35A }, { f:'boite', d:[1.9, .9, 1.2], p:[0, 1.9, 2.1], c:0x2A3442 }],
    tech:() => [{ f:'boite', d:[2.1, 2, 4.4], p:[0, 1.3, 0], c:0xF18F01 }, { f:'boite', d:[1.9, .8, 1.1], p:[0, 1.8, 1.9], c:0x2A3442 }, { f:'boite', d:[.3, .3, .3], p:[0, 2.5, .8], c:0x1B98E0 }],
    bus:() => [{ f:'boite', d:[2.7, 3.1, 12], p:[0, 1.9, 0], c:0xF4F4F0 }, { f:'boite', d:[2.75, 1, 11.4], p:[0, 2.4, 0], c:0x2A3442 }, { f:'boite', d:[2.8, .5, 12.1], p:[0, .8, 0], c:0x1B5FAE }],
    degivrage:() => [{ f:'boite', d:[2.5, 2.4, 2.4], p:[0, 1.6, 3.4], c:0xE85D2F }, { f:'boite', d:[2.5, 2, 4.6], p:[0, 1.6, -.6], c:0xF4F4F0 }, { f:'boite', d:[.5, .5, 7], p:[0, 4.5, -1], r:[-.6, 0, 0], c:0xE85D2F }, { f:'boite', d:[1.4, 1.2, 1.2], p:[0, 6.8, 2.2], c:0xE85D2F }],
  };
  // positions des roues (z, x, rayon) et petits détails de chaque véhicule : vitres, gyrophares, rampes, bandes de couleur
  const ROUES_V = { carburant:[[3.4, -2.4], 1.15, .55], repas:[[3.2, -2.2], 1.15, .55], bagages:[[2.6, -.9, -3.9], 1, .45], nettoyage:[[1.8, -1.8], 1.05, .5], tech:[[1.6, -1.6], 1.05, .5], bus:[[3.9, -3.7], 1.3, .6], degivrage:[[3.4, -2.2], 1.15, .55] };
  const VITRE = 0x27323F, FEU = 0xFF9F1C, BLANC = 0xF4F4F0;
  const DETAILS_V = {
    carburant:() => [{ f:'boite', d:[2.2, .9, .12], p:[0, 2, 4.52], c:VITRE }, { f:'boite', d:[.4, .3, .4], p:[0, 2.75, 3.4], c:FEU }, { f:'cyl', d:[1.29, 1.29, .35, 12], p:[0, 1.9, -2.4], r:[Math.PI / 2, 0, 0], c:0xD7263D }, { f:'cyl', d:[1.29, 1.29, .35, 12], p:[0, 1.9, 1.2], r:[Math.PI / 2, 0, 0], c:0xD7263D }, { f:'boite', d:[1.2, .3, 2.2], p:[0, 3.2, -.6], c:0x8C949F }, { f:'boite', d:[.5, .9, .5], p:[0, 3.55, -2.4], c:0x8C949F }],
    repas:() => [{ f:'boite', d:[2.2, .9, .12], p:[0, 1.9, 4.22], c:VITRE }, { f:'boite', d:[.4, .3, .4], p:[0, 2.8, 3.2], c:FEU }, { f:'boite', d:[.1, 1.8, 1.4], p:[1.32, 3.2, -.4], c:0xDDE2E8 }, { f:'boite', d:[.1, 1.8, 1.4], p:[-1.32, 3.2, -.4], c:0xDDE2E8 }, { f:'boite', d:[2.7, .25, 4.7], p:[0, 4.6, -.6], c:0x3C6491 }, { f:'boite', d:[.12, .8, 4.4], p:[1.32, 5.1, -.6], c:0x3C6491 }, { f:'boite', d:[.12, .8, 4.4], p:[-1.32, 5.1, -.6], c:0x3C6491 }],
    bagages:() => [{ f:'boite', d:[1.5, .8, .12], p:[0, 1.7, 3.8], c:VITRE }, { f:'boite', d:[1.7, .12, 1.8], p:[0, 2.55, 2.4], c:0xF2C230 }, { f:'cyl', d:[.07, .07, 1.5, 5], p:[-.8, 1.8, 3.2], c:0x8C949F }, { f:'cyl', d:[.07, .07, 1.5, 5], p:[.8, 1.8, 3.2], c:0x8C949F }, { f:'boite', d:[.3, .25, .3], p:[0, 2.75, 2.4], c:FEU }, { f:'boite', d:[.1, .6, 2.6], p:[.95, 1.35, -.3], c:0x6B7480 }, { f:'boite', d:[.1, .6, 2.6], p:[-.95, 1.35, -.3], c:0x6B7480 }, { f:'boite', d:[.1, .6, 2.6], p:[.95, 1.35, -3.3], c:0x6B7480 }, { f:'boite', d:[.1, .6, 2.6], p:[-.95, 1.35, -3.3], c:0x6B7480 }, { f:'boite', d:[.2, .2, 1.4], p:[0, .6, -1.8], c:0x6B7480 }],
    nettoyage:() => [{ f:'boite', d:[1.9, .8, .12], p:[0, 1.95, 2.72], c:VITRE }, { f:'boite', d:[.4, .3, .4], p:[0, 2.65, 1.2], c:FEU }, { f:'boite', d:[2.15, .3, 1.2], p:[0, 1.05, -1.2], c:0x3E7A3A }, { f:'boite', d:[1.9, .12, 3], p:[0, 2.55, -.6], c:0x4C8C47 }],
    tech:() => [{ f:'boite', d:[1.9, .8, .12], p:[0, 1.85, 2.2], c:VITRE }, { f:'boite', d:[1.6, .25, .3], p:[0, 2.5, 1.2], c:0x1B98E0 }, { f:'boite', d:[1.7, .6, 1.4], p:[0, 2.5, -1.2], c:0x6B7480 }, { f:'boite', d:[2.15, .25, 4.5], p:[0, .9, 0], c:BLANC }],
    bus:() => [{ f:'boite', d:[2.4, .9, .12], p:[0, 2.4, 6.05], c:VITRE }, { f:'boite', d:[1.8, .4, .12], p:[0, 3.3, 6.05], c:FEU }, { f:'boite', d:[.1, 2.2, 1.6], p:[1.4, 1.9, 3.2], c:0x9AB6D8 }, { f:'boite', d:[.1, 2.2, 1.6], p:[1.4, 1.9, -1.2], c:0x9AB6D8 }, { f:'boite', d:[2.6, .12, 11.6], p:[0, 3.5, 0], c:0xDDE2E8 }, { f:'boite', d:[.4, .3, .4], p:[0, 3.7, 0], c:FEU }],
    degivrage:() => [{ f:'boite', d:[2.3, .9, .12], p:[0, 2.1, 4.62], c:VITRE }, { f:'boite', d:[.4, .3, .4], p:[0, 3, 3.4], c:FEU }, { f:'boite', d:[1.5, .12, 1.5], p:[0, 7.45, 2.2], c:0xE85D2F }, { f:'boite', d:[.1, .9, 1.5], p:[.7, 7.9, 2.2], c:0xE85D2F }, { f:'boite', d:[.1, .9, 1.5], p:[-.7, 7.9, 2.2], c:0xE85D2F }, { f:'cyl', d:[.2, .2, 1.8, 8], p:[0, 6.6, -2.2], c:0x6B7480 }],
  };
  const geoVeh = {};
  function creerVehicule(u){
    if(!geoVeh[u.type]){
      const pc = MODELES_V[u.type](), nc = [], det = DETAILS_V[u.type] ? DETAILS_V[u.type]() : [];
      // les roues : quatre pneus avec leur moyeu (aux positions propres à chaque véhicule)
      const [zs, xl, rr] = ROUES_V[u.type] || [[2, -1.6], 1.15, .5];
      for(const z of zs) for(const sd of [-1, 1]) nc.push({ f:'cyl', d:[rr, rr, .5, 12], p:[sd * xl, rr, z], r:[0, 0, Math.PI / 2], c:0x1E2430 }, { f:'cyl', d:[rr * .55, rr * .55, .56, 10], p:[sd * xl, rr, z], r:[0, 0, Math.PI / 2], c:0xC9CED6 });
      const tout = pc.concat(nc, det);
      geoVeh[u.type] = fusion(tout);
    }
    const g = new T3.Group(); g.add(maille(geoVeh[u.type]));
    scene.add(g); return { obj:g };
  }
  // où se met chaque véhicule autour de l'avion (côté droit de l'avion, vu de la piste ; l'avion a le nez vers l'aérogare)
  const PLACE_TACHE = { carburant:[.95, .05], repas:[.8, -.25], bagages:[.6, .3], nettoyage:[.7, -.12], tech:[.35, .1], bus:[1.2, -.18], degivrage:[1.1, .42] };

  /* ---------- La cuve à carburant (une cuve de plus par niveau, une jauge) et les camions-citernes ---------- */
  function majCuve(A, Pl){
    const C = A.carbu; if(!C) return;
    const n = C.niv + 1, x0 = Pl.carburant.x, z0 = Pl.carburant.z + 40;
    if(cleCuve !== A.id + n){
      cleCuve = A.id + n;
      if(cuveG){ monde.remove(cuveG); cuveG.traverse(o => { if(o.geometry) o.geometry.dispose(); }); }
      cuveG = objet(DEH.cuves(n)); const rt = DEH.goudron(720, 9, .07, 350, 19); cuveG.add(rt); cuveG.position.set(x0, 0, z0); monde.add(cuveG);
      jaugeCuve = new T3.Mesh(new T3.BoxGeometry(2.2, 11.6, .4), new T3.MeshBasicMaterial({ color:0xFB8500 })); jaugeCuve.geometry.translate(0, 5.8, 0);
      jaugeCuve.position.set(-9, .4, 6.6); cuveG.add(jaugeCuve);
    }
    const pc = clamp(C.stock / M.capCuve(C), .001, 1);
    jaugeCuve.scale.y = pc; jaugeCuve.material.color.setHex(pc < .15 ? 0xE5383B : 0xFB8500);
    // les camions-citernes qui arrivent dans les 25 dernières minutes avant leur livraison
    const proches = C.commandes.filter(c => c.t - A.t < 25).slice(0, 4);
    while(citernes.length < proches.length){
      const pc2 = [{ f:'boite', d:[2.4, 2.4, 2.4], p:[0, 1.6, 7.2], c:0xD7263D }, { f:'boite', d:[2.2, .9, 1.2], p:[0, 2.2, 8.2], c:0x2A3442 }, { f:'cyl', d:[1.35, 1.35, 10, 14], p:[0, 2.1, .6], r:[Math.PI / 2, 0, 0], c:0xE9ECEF },
        { f:'boite', d:[2.5, .5, 15], p:[0, .65, 2.6], c:0x3A3F47 }, { f:'boite', d:[2.8, .5, .2], p:[0, 2.1, 5.7], c:0xF2C230 }];
      for(const zz of [7.4, 1.5, -2.5]) pc2.push({ f:'cyl', d:[.5, .5, 2.7, 8], p:[0, .5, zz], r:[0, 0, Math.PI / 2], c:0x1E2430 });
      const o = objet(pc2, .08); scene.add(o); citernes.push(o);
    }
    citernes.forEach((o, i) => {
      const c = proches[i]; o.visible = !!c && monde.visible !== false; if(!c) return;
      const u = clamp(1 - (c.t - A.t) / 25, 0, 1), xa = x0 + 700, xb = x0 + (C.niv) * 8.5 + i * 0;
      o.position.set(lerp(xa, xb, u), 0, z0 + 19 + i * 0); o.rotation.y = -Math.PI / 2;
    });
  }

  /* ---------- Chaque image ---------- */
  function maj(A, P, dtReel){
    if(!ok) return;
    construire(A);
    const Pl = M.plan(A), t = A.t, mn = M.minuteDe(t);
    lumiere(mn, A.meteo);
    majCuve(A, Pl);
    if(neige){ neige.visible = A.meteo === 'neige'; if(neige.visible){ const a = neige.geometry.attributes.position.array; for(let i = 1; i < a.length; i += 3){ a[i] -= dtReel * 22; if(a[i] < 0) a[i] += 300; } neige.geometry.attributes.position.needsUpdate = true; } }
    // les avions
    const vus = new Set();
    for(const v of A.vols){
      if(!M.VOLS_VISIBLES.includes(v.etat)) continue;
      const pos = positionAvion(A, Pl, v, t); if(!pos) continue;
      vus.add(v.id);
      let a = avions.get(v.id);
      const liv = P.livrees[v.comp] ? P.livrees[v.comp].choisie : 'base';
      if(a && a.liv !== liv){ scene.remove(a.obj); scene.remove(a.ombre); avions.delete(v.id); a = null; }
      if(!a){ a = creerAvion(v, P); avions.set(v.id, a); }
      a.obj.position.set(pos.x, pos.y, pos.z); a.obj.rotation.set(0, Math.PI / 2 - pos.cap, 0);
      a.corps.rotation.x = -(pos.tangage || 0);
      a.ombre.position.set(pos.x, .15, pos.z); a.ombre.rotation.z = -pos.cap; a.ombre.visible = pos.y > 3; a.ombre.material.opacity = .14 * clamp(1 - pos.y / 160, 0, 1);
      a.obj.userData.etat = v.etat;
    }
    for(const [id, a] of avions) if(!vus.has(id)){ scene.remove(a.obj); scene.remove(a.ombre); avions.delete(id); }
    // les passerelles : elles s'avancent vers la porte de l'avion
    for(const pa of passerelles){
      const v = A.vols.find(x => x.porte === pa.porte && (x.etat === 'escale'));
      const cible = v ? 1 : 0; pa.sorti += (cible - pa.sorti) * Math.min(1, dtReel * 1.5);
      const p = Pl.postes[pa.porte], porteX = p.cx + (v ? RAYON[v.avion] + .6 : 4), porteZ = p.nezZ - (v ? 5.5 : 4);
      const fx = lerp(pa.x0 - 2, porteX + 1.6, pa.sorti), fz = lerp(pa.z0 - 4, porteZ, pa.sorti);
      const dx = fx - pa.x0, dz = fz - pa.z0, lg = Math.max(2, Math.hypot(dx, dz));
      pa.couloir.position.set(pa.x0, 5.2, pa.z0); pa.couloir.rotation.y = Math.atan2(dx, dz); pa.couloir.scale.z = lg;
      pa.pied.position.set(pa.x0 + dx * .8, 5.2, pa.z0 + dz * .8);
    }
    // les véhicules
    for(const u of A.unites){
      let o = vehicules.get(u.id); if(!o){ o = creerVehicule(u); vehicules.set(u.id, o); }
      const pos = positionVehicule(A, Pl, u, t);
      o.obj.position.set(pos.x, 0, pos.z); o.obj.rotation.y = Math.PI / 2 - pos.cap;
    }
    // les voitures de l'avenue (elles s'arrêtent avec le temps)
    if(voituresR && vue.z > -260){ const V = voituresR.userData, dT = Math.min(1.4, Math.max(0, t - (V.t ?? t)) * 1.2); V.t = t; const m4 = new T3.Matrix4(); V.u.forEach((q, k) => { q.p = (q.p + q.v * q.s * dT / V.l + 1) % 1; m4.makeRotationY(q.s > 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(V.x0 + q.p * V.l, .1, V.z + (q.s > 0 ? 4 : -4)); voituresR.setMatrixAt(k, m4); }); voituresR.instanceMatrix.needsUpdate = true; }
    for(const [id, o] of vehicules) if(!A.unites.some(u => u.id === id)){ scene.remove(o.obj); vehicules.delete(id); }
    for(const [, a] of avions) if(a.helices) for(const h of a.helices.children) h.rotation.z += dtReel * 30;
    majInterieur(A, Pl, dtReel);
    camera(A, Pl, dtReel);
  }
  // la position d'un avion selon sa phase
  function positionAvion(A, Pl, v, t){
    const tr = M.trajetDe(Pl, v), pz = tr.z, u = v.duree > 0 ? clamp((t - v.t0) / v.duree, 0, 1) : 1;
    // au poste, le nez touche la ligne d'arrêt quelle que soit la longueur de l'avion
    const g = A.portes[v.porte], dNez = ({ S:36, M:45, L:67, XL:74 })[g.taille] / 2 - M.AVIONS[v.avion].longueur / 2;
    const sur = (trj, s) => M.surTrajet(trj, s);
    switch(v.etat){
      case 'approche': {
        // la descente vers la piste (pente d'environ 4°), d'autant plus loin qu'il reste du temps
        const reste = Math.max(0, v.t0 + v.duree - t), d = reste * 420, x = tr.toucher - d;
        return { x, y:d * .07, z:pz, cap:0, tangage:.05 };
      }
      case 'atterrissage': { const s = tr.arr.roule * (1 - (1 - u) * (1 - u)); return { ...sur(tr.arr, s), y:0 }; }
      case 'roulageArr': {
        const s = tr.arr.roule + (tr.arr.total - tr.arr.roule) * lisse(u), p = sur(tr.arr, s), k = clamp(1 - (tr.arr.total - s) / 30, 0, 1);
        return { x:p.x, z:p.z + dNez * k, y:0, cap:p.cap };
      }
      case 'attentePoste': return { ...sur(tr.arr, tr.arr.roule + 70), y:0 };
      case 'escale': { const p = sur(tr.arr, tr.arr.total); return { x:p.x, z:p.z + dNez, y:0, cap:Math.PI / 2 }; }
      case 'repousse': { const s = tr.pousse.total * lisse(u), p = sur(tr.pousse, s); return { x:p.x, z:p.z + dNez * clamp(1 - s / 25, 0, 1), y:0, cap:p.cap + Math.PI }; }
      case 'roulageDep': return { ...sur(tr.dep, (tr.dep.total - 35) * lisse(u)), y:0 };
      case 'attentePiste': return { ...sur(tr.dep, tr.dep.total - 35), y:0 };
      case 'decollage': case 'parti': {
        // l'alignement, puis la course au décollage qui accélère, la rotation et la montée
        const p0 = sur(tr.dep, tr.dep.total), tau = v.etat === 'parti' ? 1.8 + (t - v.t0) : (t - v.t0);
        if(tau < .15){ const p = sur(tr.dep, tr.dep.total - 35 + 35 * tau / .15); return { ...p, y:0 }; }
        const tt = tau - .15, roule = Math.min(tt, .85), dist = 560 * roule * roule + (tt > .85 ? (tt - .85) * 960 : 0), y = tt > .85 ? Math.pow(tt - .85, 1.25) * 240 : 0;
        return { x:p0.x + dist, y, z:pz, cap:0, tangage:tt > .85 ? Math.min(.2, (tt - .85) * .45) : 0 };
      }
    }
    return null;
  }
  const lisse = u => u * u * (3 - 2 * u);
  function positionVehicule(A, Pl, u, t){
    const P = Pl.depot, k = u.n, type = Object.keys(MODELES_V).indexOf(u.type);
    const parc = { x:P.x - 22 + (k % 4) * 6 + (type % 2) * 26, z:P.z - 8 - type * 9 - Math.floor(k / 4) * 5, cap:Math.PI / 2 };
    if(u.etat === 'libre') return parc;
    const v = A.vols.find(x => x.id === u.vol); if(!v) return parc;
    const tr = Pl.service[v.porte], p = Pl.postes[v.porte], AVx = M.AVIONS[v.avion], [fx, fz] = PLACE_TACHE[u.type] || [1, 0];
    const cible = { x:p.cx + RAYON[v.avion] + 3.5 + fx * 7, z:p.nezZ - AVx.longueur * (.5 - fz), cap:Math.PI / 2 };
    const pr = clamp((t - u.t0) / Math.max(.01, u.duree), 0, 1);
    if(u.etat === 'travail') return cible;
    const s = u.etat === 'aller' ? pr : 1 - pr, q = M.surTrajet(tr, tr.total * lisse(s));
    // le dernier bout : vers la place près de l'avion
    if(s > .92){ const w = (s - .92) / .08; return { x:lerp(q.x, cible.x, w), z:lerp(q.z, cible.z, w), cap:u.etat === 'aller' ? q.cap : q.cap + Math.PI }; }
    return { x:q.x, z:q.z, cap:u.etat === 'aller' ? q.cap : q.cap + Math.PI };
  }

  /* ---------- L'intérieur du terminal et ses passagers ---------- */
  // les cases du plan (A.terminal) posées dans l'aérogare : la case x = 0 à gauche vue des pistes, la ligne y = 0 côté ville
  // MARGE_Z : côté ville ; JETEE : la bande le long de la façade côté pistes, où sont les portes d'embarquement
  const MARGE_X = 7, MARGE_Z = 5, JETEE = 15, ECH_P = 1.5;          // les passagers et le mobilier sont un peu grossis pour être vus de loin
  // la grille du terminal : pw × pd le pas d'une case, cw × cd la place d'une construction (le reste fait les allées),
  // et les petites cases (un quart de case) pour les petits objets
  const ALLEE = 3.6;
  // le sol de chaque zone : Départs (rose), réserve (bleu), Arrivées (vert d'eau), commerces (crème)
  
  const COUL_ZONE = { dep:0xE5383B, res:0x2F6FE0, arr:0x2A9D8F, com:0xFFB703 };
  // tourner de rot quarts de tour (vu de dessus, comme une rotation Y de Three.js) : un point (x, z), ou toutes les pièces d'un objet
  const tournerXZ = (x, z, rot) => { const t = (rot || 0) * Math.PI / 2, c = Math.round(Math.cos(t)), s = Math.round(Math.sin(t)); return { x:x * c + z * s, z:-x * s + z * c }; };
  function tournerPieces(pieces, rot){
    if(!rot) return pieces; const t = rot * Math.PI / 2;
    return pieces.map(q => { const p = q.p || [0, 0, 0], o = tournerXZ(p[0], p[2], rot), r = q.r || [0, 0, 0]; return { ...q, p:[o.x, p[1], o.z], r:[r[0], r[1] + t, r[2]] }; });
  }
  function grilleT(A, Pl){
    // les cases sont CARRÉES (le côté vient de l'aéroport : T.cel) ; une construction occupe les 6 × 6 petits carrés du centre (3/4 de la case), l'anneau d'un petit carré autour fait l'allée
    const T = Pl.terminal, l = A.terminal.l, h = A.terminal.h, pw = T.cel, pd = T.cel, N = M.PETIT_DIV;
    const la = A.terminal.la || 0, cr = A.terminal.cr || 0, cd0 = l - la - cr, ca0 = cd0 + cr;      // Départs [0, cd0), réserve [cd0, ca0), Arrivées [ca0, l) dans la rangée du hall ; les rangées 1 à 3 sont les commerces
    return { T, l, h, cd0, ca0, cr, pw, pd, N, cw:pw * (N - 2) / N, cd:pd * (N - 2) / N, zone:(x, y = 0) => y >= 1 ? 'com' : x < cd0 ? 'dep' : x < ca0 ? 'res' : 'arr', centre:(x, y) => ({ x:T.x1 - MARGE_X - (x + .5) * pw, z:T.z1 - MARGE_Z - (y + .5) * pd }),
      sub:(x, y) => ({ x:T.x1 - MARGE_X - (x + .5) * pw / N, z:T.z1 - MARGE_Z - (y + .5) * pd / N }), epetit:pw / N / 2.6 * 1.05 };
  }
  const clair = c => new T3.Color(c).lerp(new T3.Color(0xFFFFFF), .55).getHex();
  // la file d'attente devant les comptoirs et les portiques : des rangées en serpentin (5 personnes par rangée)
  const FILE_PAS_X = 1.8, FILE_PAS_Z = 1.95, FILE_RANGEES = 4;
  const baseFile = (type, cd) => -cd * (type === 'comptoir' ? .3 : .2) + 2 * ECH_P;
  const posFile = (type, cd, rangee, k) => ({ x:(rangee % 2 ? -1 : 1) * (k - 2) * FILE_PAS_X, z:baseFile(type, cd) + rangee * FILE_PAS_Z });
  function construireInterieur(A, Pl){
    const cle = A.terminal.l + 'x' + A.terminal.h + 'z' + A.terminal.la + 'r' + (A.terminal.cr || 0) + ':' + A.terminal.modules.map(m => m.type + m.x + m.y + m.niv + 'r' + (m.rot || 0)).join(',') + '|' + (A.terminal.petits || []).map(p => p.type + p.x + '.' + p.y + 'r' + (p.rot || 0)).join(',') + '|' + A.portes.map(g => g.nom + g.taille + (g.passerelle ? 'p' : '')).join(',');
    if(cle === cleInt && interieur) return;
    cleInt = cle;
    if(interieur){ monde.remove(interieur); interieur.traverse(o => { if(o.geometry) o.geometry.dispose(); }); }
    const G = grilleT(A, Pl), pieces = [], sol = [], interieur2 = []; sieges = []; personnel = [];
    const e = ECH_P, T = G.T, X = i => T.x1 - MARGE_X - i * G.pw, Zr = jj => T.z1 - MARGE_Z - jj * G.pd, largP = G.pw / 4, colsP = M.colonnesPortes(A);
    // le carrelage : de grandes dalles claires, teintées selon la zone, avec une allée plus chaude dans les commerces
    const dalle = (x0, x1, z0, z1, zone, y = .56) => { const m = new T3.Mesh(new T3.PlaneGeometry(x1 - x0, z1 - z0), new T3.MeshLambertMaterial({ map:carrelage(zone, (x1 - x0) / 17, (z1 - z0) / 17) })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; interieur2.push(m); };
    dalle(T.x0 + 1, T.x1 - 1, T.z0 + JETEE, T.z1 - 1, 'allee', .54); dalle(T.x0 + 1, T.x1 - 1, T.z0 + 1, T.z0 + JETEE, 'jetee');
    dalle(X(G.cd0), X(0), Zr(1), Zr(0), 'dep', .58); if(G.cr > 0) dalle(X(G.ca0), X(G.cd0), Zr(1), Zr(0), 'res', .58); if(G.ca0 < G.l) dalle(X(G.l), X(G.ca0), Zr(1), Zr(0), 'arr', .58); dalle(X(G.l), X(0), Zr(G.h), Zr(1), 'com', .58);
    // une bande de couleur au sol, au bord de chaque zone (en pointillés pour la réserve)
    const cadre = (x0, x1, z0, z1, coul, pointille) => {
      const ep = .42, seg = (xa, za, xb, zb) => { const horiz = Math.abs(zb - za) < .01, lg = horiz ? xb - xa : zb - za, morceau = (t, l) => sol.push({ f:'boite', d:horiz ? [l, .05, ep] : [ep, .05, l], p:horiz ? [xa + t + l / 2, .62, za] : [xa, .62, za + t + l / 2], c:coul }); if(!pointille) morceau(0, lg); else for(let t = 0; t < lg; t += 5) morceau(t, Math.min(2.8, lg - t)); };
      const g = .5; seg(x0 + g, z0 + g, x1 - g, z0 + g); seg(x0 + g, z1 - g, x1 - g, z1 - g); seg(x0 + g, z0 + g, x0 + g, z1 - g); seg(x1 - g, z0 + g, x1 - g, z1 - g);
    };
    // les séparations : un muret blanc à lisse de bois, une vitre, des montants fins
    const mur = (xa, za, xb, zb, coul) => {
      const horiz = Math.abs(zb - za) < .01, lg = Math.hypot(xb - xa, zb - za), cx = (xa + xb) / 2, cz = (za + zb) / 2, y0 = .6; if(lg < .5) return; const g = (a, b) => horiz ? [a, b] : [b, a], bl = (l, h, p, y, c, v) => { const [w, d] = g(l, p); pieces.push({ f:'boite', d:[w, h, d, v ? 0 : undefined], p:[cx, y0 + y + h / 2, cz], c, v }); };
      bl(lg, .85, .42, 0, 0xF6F2EA); bl(lg, .2, .46, .16, coul); bl(lg + .1, .12, .56, .85, 0xE3C39B); bl(lg - .2, 2.3, .06, .97, 0xCFE9F4, 1); bl(lg, .12, .2, 3.27, 0xF6F2EA);
      const n = Math.max(1, Math.round(lg / 5)); for(let k = 0; k <= n; k++) pieces.push({ f:'boite', d:[.16, 2.4, .16], p:[horiz ? xa + k * lg / n : cx, y0 + 2.1, horiz ? cz : za + k * lg / n], c:0xF6F2EA });
    };
    { let xs = [[X(G.l), X(0)]];
      for(const c of colsP){ const xc = (X(c) + X(c + 1)) / 2, a0 = xc - largP / 2, b0 = xc + largP / 2, nx = [];
        for(const [lo, hi] of xs){ if(b0 <= lo || a0 >= hi){ nx.push([lo, hi]); continue; } if(a0 > lo) nx.push([lo, a0]); if(b0 < hi) nx.push([b0, hi]); }
        xs = nx; const pc = COUL_ZONE[G.zone(c, 0)] || 0x2A9D8F;
        for(const q of [a0, b0]) pieces.push({ f:'boite', d:[.55, 4.1, .7], p:[q, .6 + 2.05, Zr(1)], c:0xF6F2EA }); pieces.push({ f:'boite', d:[largP + 1.1, .75, .8], p:[xc, .6 + 4.3, Zr(1)], c:pc });
        sol.push({ f:'boite', d:[largP - .6, .04, 2.6], p:[xc, .64, Zr(1)], c:new T3.Color(pc).lerp(new T3.Color(0xFFFFFF), .55).getHex() }); }
      for(const [lo, hi] of xs){ const col = Math.max(0, Math.min(G.l - 1, Math.floor((X(0) - (lo + hi) / 2) / G.pw))); mur(lo, Zr(1), hi, Zr(1), COUL_ZONE[G.zone(col, 0)] || 0x8C949F); }
    }
    for(const i2 of G.cr > 0 ? [G.cd0, G.ca0] : (G.cd0 < G.l ? [G.cd0] : [])) mur(X(i2), Zr(1), X(i2), Zr(0), 0x9AA6B4);
    cadre(X(G.cd0), X(0), Zr(1), Zr(0), COUL_ZONE.dep, false); if(G.cr > 0) cadre(X(G.ca0), X(G.cd0), Zr(1), Zr(0), COUL_ZONE.res, true); if(G.ca0 < G.l) cadre(X(G.l), X(G.ca0), Zr(1), Zr(0), COUL_ZONE.arr, false);
    if(G.cr > 0){ const xr = (X(G.cd0) + X(G.ca0)) / 2, tr = new T3.Mesh(new T3.PlaneGeometry(Math.min(G.cr * G.pw * .8, 26), Math.min(G.cr * G.pw * .8, 26) * .24), new T3.MeshBasicMaterial({ map:texteCache('RÉSERVE · agrandissement', '#6F96D6', '#FFFFFF', 1024), transparent:true })); tr.rotation.x = -Math.PI / 2; tr.rotation.z = Math.PI; tr.position.set(xr, .72, Zr(.5)); interieur2.push(tr); }
    // poser un meuble : ses pièces, ses places assises ou debout, son personnel, ses panneaux écrits
    const poser = (m, cx, cz, y, rot) => {
      const a = rot * Math.PI / 2; for(const q of tournerPieces(m.p, rot)){ q.p = [q.p[0] + cx, q.p[1] + y, q.p[2] + cz]; pieces.push(q); }
      for(const q of m.pl || []){ const o2 = tournerXZ(q.x, q.z, rot); sieges.push({ x:cx + o2.x, z:cz + o2.z, y:y + q.y, cap:q.cap + a, pose:q.pose, pris:false, type:m.type }); }
      for(const q of m.gens || []){ const o2 = tournerXZ(q.x, q.z, rot); personnel.push({ x:cx + o2.x, z:cz + o2.z, y, cap:q.cap + a, m:q.m }); }
      for(const q of m.txt || []) for(const sg of [1, -1]){ const o2 = tournerXZ(q.x, q.z + sg * q.ep, rot), pan = new T3.Mesh(new T3.PlaneGeometry(q.l, q.h), new T3.MeshBasicMaterial({ map:texteCache(q.t, q.fond, q.coul, 128 * q.l / q.h > 700 ? 1024 : 128 * q.l / q.h > 330 ? 512 : 256) })); pan.position.set(cx + o2.x, y + q.y, cz + o2.z); pan.rotation.y = a + (sg < 0 ? Math.PI : 0); interieur2.push(pan); }
    };
    for(const q of A.terminal.petits || []){ const c = G.sub(q.x, q.y); poser(MEUB.petit(q.type, G.epetit), c.x, c.z, .6, q.rot || 0); }
    for(const m of A.terminal.modules){
      const c = G.centre(m.x, m.y), rot = m.rot || 0, imp = rot % 2, o2 = MEUB.module(m.type, m.niv, imp ? G.cd : G.cw, imp ? G.cw : G.cd); o2.type = m.type;
      if(m.y === 0) sol.push({ f:'boite', d:[G.cw - .4, .05, G.cd - .4], p:[c.x, .6, c.z], c:0xFBF9F4 });
      poser(o2, c.x, c.z, .62, rot);
    }
    interieur = new T3.Group(); for(const m of interieur2) interieur.add(m);
    // la jetée : les portes d'embarquement le long de la façade côté pistes
    Pl.postes.forEach((po, i) => {
      const g = A.portes[i], gx = clamp(po.cx + 6, T.x0 + 9, T.x1 - 9), lz = Math.min(po.w - 5, 32), z0 = T.z0 + 1.2;
      const po2 = MEUB.porte(Math.min(lz, 2 * Math.min(gx - T.x0 - 2, T.x1 - 2 - gx)), JETEE - 2, !!g.passerelle); po2.type = 'porte'; poser(po2, gx, z0, .6, 0);
      const num = new T3.Mesh(new T3.PlaneGeometry(5, 2.5), new T3.MeshBasicMaterial({ map:texteCache(g.nom, '#F1C968', '#3A4256', 256), transparent:true })); num.rotation.x = -Math.PI / 2; num.rotation.z = Math.PI; num.position.set(gx, .74, z0 + 3.6); interieur.add(num);
      for(const sg of [1, -1]){ const pan = new T3.Mesh(new T3.PlaneGeometry(5.6, 1.4), new T3.MeshBasicMaterial({ map:texteCache(`Porte ${g.nom}${g.passerelle ? '' : ' · bus'}`, '#3E4F6E', '#FFE08A') })); pan.position.set(gx, 5.9, z0 + 1.2 + sg * .16); if(sg < 0) pan.rotation.y = Math.PI; interieur.add(pan); }
      pieces.push({ f:'boite', d:[5.9, 1.65, .28], p:[gx, 5.9, z0 + 1.2], c:0x3E4F6E }); for(const s of [-1, 1]) pieces.push({ f:'cyl', d:[.07, .07, 4.7, 8], p:[gx + s * 2.6, 2.95, z0 + 1.2], c:0xBCC6D1 });
    });
    // les panneaux de direction : un caisson clair sur deux poteaux fins, au-dessus de l'entrée de chaque zone
    for(const [i0, i1, fond, coul, txt, zb, y] of [[0, G.cd0, '#E5806B', '#FFFFFF', 'Départs  ✈', Zr(0) - 1.4, 6.4], [G.ca0, G.l, '#5AA394', '#FFFFFF', 'Arrivées  🛬', Zr(0) - 1.4, 6.4], [0, G.l, '#F1C968', '#3A4256', 'Boutiques et restaurants  🛍️', Zr(1) - 1.2, 6.6]]){
      if(i1 <= i0) continue; const xm = (X(i1) + X(i0)) / 2, lg = Math.min(i1 === G.l && i0 === 0 ? 17 : 10, (X(i0) - X(i1)) * .6);
      for(const s2 of [-1, 1]) pieces.push({ f:'cyl', d:[.13, .16, y, 10], p:[xm + s2 * lg * .44, .6 + y / 2, zb], c:0xF6F2EA }, { f:'cyl', d:[.5, .55, .18, 16], p:[xm + s2 * lg * .44, .68, zb], c:0xBCC6D1 });
      pieces.push({ f:'boite', d:[lg + .5, 1.9, .36, .16], p:[xm, .6 + y, zb], c:0xFBF9F4 });
      for(const sg of [1, -1]){ const pan = new T3.Mesh(new T3.PlaneGeometry(lg, 1.45), new T3.MeshBasicMaterial({ map:texteCache(txt, fond, coul, 1024) })); pan.position.set(xm, .6 + y, zb + sg * .19); if(sg < 0) pan.rotation.y = Math.PI; interieur.add(pan); }
    }
    { const so = new T3.Mesh(fusion(sol), MAT); so.receiveShadow = true; interieur.add(so); }
    const opaques = pieces.filter(q => !q.v), verres = pieces.filter(q => q.v);
    if(opaques.length) interieur.add(objet(opaques));
    if(verres.length){ VERRE = VERRE || new T3.MeshLambertMaterial({ vertexColors:true, transparent:true, opacity:.34, depthWrite:false }); const vr = new T3.Mesh(fusion(verres), VERRE); vr.renderOrder = 3; interieur.add(vr); }
    for(const a of agents) a.place = null;
    monde.add(interieur);
  }
  // les dalles du sol : grands carreaux aux joints fins, à peine nuancés, avec un reflet doux
  const SOLS = { allee:'#EFE9DD', jetee:'#DDE5EE', dep:'#F7E6E0', res:'#E1EAF8', arr:'#DCEFE9', com:'#F6EFDD' };
  function carrelage(zone, rx, rz){
    const cle = 'sol|' + zone; let c = TEXTES.get(cle);
    if(!c){ c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), b = new T3.Color(SOLS[zone]); const rnd = alea(zone.length * 31 + 7); for(let i = 0; i < 4; i++) for(let k = 0; k < 4; k++){ const q = b.clone().multiplyScalar(.975 + rnd() * .04); g.fillStyle = '#' + q.getHexString(); g.fillRect(i * 64, k * 64, 64, 64); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(i * 64 + 6, k * 64 + 40); g.lineTo(i * 64 + 40, k * 64 + 6); g.lineTo(i * 64 + 52, k * 64 + 6); g.lineTo(i * 64 + 6, k * 64 + 52); g.fill(); } g.strokeStyle = 'rgba(120,110,95,.16)'; g.lineWidth = 1.5; for(let i = 0; i <= 4; i++){ g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); } TEXTES.set(cle, c); }
    const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(rx, rz); t.anisotropy = 8; return t;
  }
  // les textes des panneaux (gardés une fois dessinés)
  const TEXTES = new Map();
  function texteCache(txt, fond, coul, w = 512){
    const cle = txt + fond + coul + w; if(TEXTES.has(cle)) return TEXTES.get(cle);
    const c = document.createElement('canvas'); c.width = w; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = fond; x.beginPath(); x.roundRect ? x.roundRect(4, 4, w - 8, 120, 18) : x.rect(4, 4, w - 8, 120); x.fill();
    x.fillStyle = coul; let taillePx = 80; x.font = `900 ${taillePx}px "Bricolage Grotesque", system-ui, sans-serif`;
    while(x.measureText(txt).width > w - 40 && taillePx > 24){ taillePx -= 4; x.font = `900 ${taillePx}px "Bricolage Grotesque", system-ui, sans-serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, 68);
    const t = new T3.CanvasTexture(c); t.anisotropy = 4; TEXTES.set(cle, t); return t;
  }
  // les passagers : une foule animée (commun/gens.js) qui reflète les files et la salle d'attente de la simulation ; et le personnel à son poste
  const MAX_AG = 380, ECH_G = 2.12;
  const EQUIPES = { police:[['h', 'court', 'uniforme', 'pantalon', null, { chapeau:'police', couleurChapeau:0x34507C, badge:0xEBC254 }]], surete:[['f', 'queue', 'gilet', 'pantalon', null, {}], ['h', 'court', 'gilet', 'pantalon', null, {}]], guichet:[['f', 'chignon', 'costume', 'pantalon', null, { cravate:0xEB9A4C }], ['h', 'meche', 'costume', 'pantalon', null, { cravate:0xEB9A4C }]], douane:[['h', 'ras', 'uniforme', 'pantalon', null, { chapeau:'casquette', couleurChapeau:0x3C6A64, badge:0xEBC254 }]], commerce:[['f', 'carre', 'tablier', 'pantalon', null, { tablier:0x5B8A68 }], ['h', 'boucle', 'tablier', 'pantalon', null, { tablier:0xC8705E, barbe:true }]], piste:[['h', 'court', 'gilet', 'pantalon', null, { chapeau:'casque', couleurChapeau:0xEBC254, gilet:0xF28F3F }]] };
  let equipe = null, fine = null, simple = null; const MODELE_M = {}, COUL_M = {};
  function preparerFoule(){
    if(foule) return;
    // deux finesses : soignée quand on regarde de près, plus légère de loin
    fine = GENS.foule({ parModele:70, finesse:.42 }); simple = GENS.foule({ parModele:70, finesse:.25 }); foule = simple; scene.add(fine.groupe, simple.groupe);
    const L2 = []; for(const [m, l] of Object.entries(EQUIPES)){ MODELE_M[m] = l.map(x => L2.push(x) - 1); COUL_M[m] = { haut:GENS.METIERS[m].haut, bas:GENS.METIERS[m].bas }; } equipe = GENS.foule({ parModele:40, modeles:L2, finesse:.34 }); scene.add(equipe.groupe);
  }

  /* ---------- Les routes des passagers : une grille de navigation (les petits carrés 8 × 8) avec les murs, les portes et la réserve ----------
     Les passagers marchent le long des allées, passent par les portes des murs et ne traversent plus les constructions. */
  let nav = null, cleNav = '', Gc = null;
  function grilleNav(A, G){
    const cle = [A.terminal.l, A.terminal.la, A.terminal.cr || 0, A.terminal.h, A.terminal.modules.map(m => m.type + m.x + m.y).join(',')].join('|');
    if(nav && cle === cleNav) return nav; cleNav = cle;
    const N = G.N, W = G.l * N, H = G.h * N, libre = new Uint8Array(W * H), mod = new Set(A.terminal.modules.map(m => m.x + ':' + m.y));
    for(let py = 0; py < H; py++) for(let px = 0; px < W; px++){
      const cx = px >> 3, cy = py >> 3; let ok = 1;
      if(cy === 0 && G.zone(cx, 0) === 'res') ok = 0;
      else if(mod.has(cx + ':' + cy)){ const lx = px & 7, ly = py & 7; if(lx > 0 && lx < 7 && ly > 0 && ly < 7) ok = 0; }
      libre[py * W + px] = ok;
    }
    nav = { W, H, libre, N, portes:new Set(M.colonnesPortes(A)), zone:G.zone, champs:new Map() };
    return nav;
  }
  // peut-on passer d'un petit carré à son voisin (4 directions) ? (murs entre le hall et les commerces, entre les zones du hall)
  function passe(nv, px, py, qx, qy){
    if(qx < 0 || qy < 0 || qx >= nv.W || qy >= nv.H || !nv.libre[qy * nv.W + qx]) return false;
    if(py !== qy && (py >> 3) !== (qy >> 3) && (Math.min(py, qy) >> 3) === 0) return nv.portes.has(px >> 3) && ((px & 7) === 3 || (px & 7) === 4);
    if(px !== qx && (px >> 3) !== (qx >> 3) && (py >> 3) === 0) return nv.zone(px >> 3, 0) === nv.zone(qx >> 3, 0);
    return true;
  }
  const VOIS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // la distance (en petits carrés) de chaque carré jusqu'au but
  function champ(nv, gx, gy){
    const cle = gy * nv.W + gx; let d = nv.champs.get(cle); if(d) return d;
    if(nv.champs.size > 160) nv.champs.clear();
    d = new Int16Array(nv.W * nv.H).fill(-1); const q = [cle]; d[cle] = 0;
    for(let i = 0; i < q.length; i++){
      const c = q[i], px = c % nv.W, py = (c / nv.W) | 0;
      for(const [dx, dy] of VOIS){ const qx = px + dx, qy = py + dy; if(!passe(nv, px, py, qx, qy)) continue; const k = qy * nv.W + qx; if(d[k] >= 0) continue; d[k] = d[c] + 1; q.push(k); }
    }
    nv.champs.set(cle, d); return d;
  }
  const sousDe = (G, nv, x, z) => ({ px:clamp(Math.floor((G.T.x1 - MARGE_X - x) / (G.pw / nv.N)), 0, nv.W - 1), py:clamp(Math.floor((G.T.z1 - MARGE_Z - z) / (G.pd / nv.N)), 0, nv.H - 1) });
  function procheLibre(nv, px, py){
    if(nv.libre[py * nv.W + px]) return { px, py };
    for(let r = 1; r <= 12; r++) for(let dx = -r; dx <= r; dx++) for(let dy = -r; dy <= r; dy++){
      if(Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const qx = px + dx, qy = py + dy;
      if(qx >= 0 && qy >= 0 && qx < nv.W && qy < nv.H && nv.libre[qy * nv.W + qx]) return { px:qx, py:qy };
    }
    return { px, py };
  }
  // le chemin d'un point à un autre : les coins du trajet dans les allées (puis le point d'arrivée exact)
  function chemin(G, nv, x0, z0, x1, z1){
    const s = (() => { const a = sousDe(G, nv, x0, z0); return procheLibre(nv, a.px, a.py); })(), g = (() => { const a = sousDe(G, nv, x1, z1); return procheLibre(nv, a.px, a.py); })();
    const d = champ(nv, g.px, g.py); if(d[s.py * nv.W + s.px] < 0) return [];
    const pts = [], c = (px, py) => G.sub(px, py); let px = s.px, py = s.py, dirP = null, garde = 0;
    pts.push(c(px, py));
    while(d[py * nv.W + px] > 0 && garde++ < 500){
      const dc = d[py * nv.W + px]; let pick = null;
      if(dirP){ const qx = px + dirP[0], qy = py + dirP[1]; if(passe(nv, px, py, qx, qy) && d[qy * nv.W + qx] === dc - 1) pick = dirP; }
      if(!pick) for(const v of VOIS){ const qx = px + v[0], qy = py + v[1]; if(passe(nv, px, py, qx, qy) && d[qy * nv.W + qx] === dc - 1){ pick = v; break; } }
      if(!pick) break;
      if(dirP && (pick[0] !== dirP[0] || pick[1] !== dirP[1])) pts.push(c(px, py));
      dirP = pick; px += pick[0]; py += pick[1];
    }
    pts.push(c(px, py));
    return pts;
  }
  // envoyer un passager quelque part : il suit la route (les coins) puis rejoint le point exact
  function diriger(a, x, z){
    if(a.dx != null && Math.abs(a.dx - x) < .35 && Math.abs(a.dz - z) < .35) return;
    a.dx = x; a.dz = z;
    const r = Gc && nav ? chemin(Gc, nav, a.x, a.z, x, z) : [];
    a.route = r.map(p => ({ x:p.x + a.ox, z:p.z + a.oz })); a.route.push({ x, z });
    const n = a.route.shift(); a.tx = n.x; a.tz = n.z;
  }
    let numAgent = 1;
  function nouvelAgent(role, x, z){ const a = { role, x, z, tx:x, tz:z, attente:0, pas:Math.random(), id:numAgent++ * 7919 % 1000003, tel:Math.random() < .35, vit:.8 + Math.random() * .4, ox:(Math.random() - .5) * 1.4, oz:(Math.random() - .5) * 1.4, route:[] }; agents.push(a); return a; }
  // l'entrée côté ville : les départs entrent par la zone Départs, les arrivées sortent par la zone Arrivées
  function entree(G, zone = 'dep'){
    const a = zone === 'arr' ? G.ca0 : 0, b = zone === 'arr' ? G.l : G.cd0, xa = G.T.x1 - MARGE_X - b * G.pw + 4, xb = G.T.x1 - MARGE_X - a * G.pw - 4;
    return { x:xa + Math.random() * Math.max(1, xb - xa), z:G.T.z1 - 1.5 };
  }
  function placeFile(A, G, type, rang){
    const ms = A.terminal.modules.filter(m => m.type === type);
    if(!ms.length){
      // pas de guichet : on attend en paquet, juste après la sûreté (ou près de l'entrée)
      const sec = A.terminal.modules.find(m => m.type === 'securite'), c = sec ? G.centre(sec.x, sec.y) : { x:(G.T.x0 + G.T.x1) / 2, z:G.T.z1 - 8 };
      return { x:c.x + ((rang % 8) - 3.5) * 1.6, z:c.z - G.cd * .5 - 1.5 - Math.floor(rang / 8) * 1.6 };
    }
    const m = ms[rang % ms.length], j = Math.floor(rang / ms.length), c = G.centre(m.x, m.y), rot = m.rot || 0;
    // la file part du comptoir (ou du portique) vers l'avant de la construction (vers la ville quand elle n'est pas tournée), en serpentin entre les sangles
    // quand la file est trop longue pour la place qu'il y a (jusqu'au mur), un deuxième serpentin s'ouvre à côté
    const dir = tournerXZ(0, 1, rot), b0 = baseFile(type, G.cd), w0 = { x:c.x + dir.x * b0, z:c.z + dir.z * b0 };
    const lim = [dir.z > 0 ? (G.T.z1 - 3 - w0.z) / dir.z : dir.z < 0 ? (w0.z - (G.T.z0 + JETEE + 2)) / -dir.z : 1e9, dir.x > 0 ? (G.T.x1 - 3 - w0.x) / dir.x : dir.x < 0 ? (w0.x - (G.T.x0 + 3)) / -dir.x : 1e9];
    const maxR = Math.max(2, Math.floor(Math.min(lim[0], lim[1]) / FILE_PAS_Z) + 1);
    const rangee = Math.floor(j / 5), k = j % 5, bloc = Math.floor(rangee / maxR), q = posFile(type, G.cd, rangee % maxR, k);
    const dx = bloc ? Math.ceil(bloc / 2) * (bloc % 2 ? 1 : -1) * (5 * FILE_PAS_X + 1.2) : 0, o = tournerXZ(q.x + dx, q.z, rot);
    return { x:clamp(c.x + o.x, G.T.x0 + 2, G.T.x1 - 2), z:clamp(c.z + o.z, G.T.z0 + JETEE + 1, G.T.z1 - 1) };
  }
  // attendre : une place libre (un siège, un tabouret, une vitrine…), sinon on flâne dans une allée des commerces
  const HALL = ['comptoir', 'securite', 'passeports', 'douane', 'tapis'];
  function liberer(a){ if(a.place){ a.place.pris = false; a.place = null; } }
  function attendre(A, G, a){
    liberer(a); let s = null; for(let k = 0; k < 14 && !s; k++){ const q = sieges[Math.floor(Math.random() * sieges.length)]; if(q && !q.pris && !HALL.includes(q.type)) s = q; }
    if(s && Math.random() < .93){ s.pris = true; a.place = s; diriger(a, s.x, s.z); return; }
    const y = 1 + Math.floor(Math.random() * Math.max(1, G.h - 1)), c = G.centre(Math.floor(Math.random() * G.l), Math.min(G.h - 1, y)), b = Math.random() < .5; diriger(a, c.x + (b ? (Math.random() < .5 ? -1 : 1) * G.pw * .47 : (Math.random() - .5) * G.pw), c.z + (b ? (Math.random() - .5) * G.pd : (Math.random() < .5 ? -1 : 1) * G.pd * .47));
  }
  // un point au hasard dans une construction de ce type (de l'autre côté de la file)
  function placeModule(A, G, type, frac){
    const ms = A.terminal.modules.filter(m => m.type === type); if(!ms.length) return entree(G, 'arr');
    const m = ms[Math.floor(Math.random() * ms.length)], c = G.centre(m.x, m.y);
    return { x:c.x + (Math.random() - .5) * G.cw * .6, z:c.z - G.cd * frac + (Math.random() - .5) * 2 };
  }
  function placeTapis(A, G){
    const ms = A.terminal.modules.filter(m => m.type === 'tapis'); if(!ms.length) return entree(G, 'arr');
    const m = ms[Math.floor(Math.random() * ms.length)], c = G.centre(m.x, m.y), a = Math.random() * Math.PI * 2, r = Math.min(G.cw, G.cd) * (.36 + Math.random() * .08);
    return { x:c.x + Math.cos(a) * r, z:c.z + Math.sin(a) * r };
  }
  const versPorte = (Pl, G, i) => ({ x:clamp(Pl.postes[i] ? Pl.postes[i].cx : (G.T.x0 + G.T.x1) / 2, G.T.x0 + 4, G.T.x1 - 4), z:G.T.z0 + 1.5 });
  function majFoule(A, Pl, dtReel){
    const G = grilleT(A, Pl); Gc = G; grilleNav(A, G); const ca = A.capAffiche || { check:0, secu:0, airside:0 };
    // un passager dessiné vaut k passagers de la simulation quand il y a foule
    const total = ca.check + ca.secu + ca.airside, k = Math.max(1, total / (MAX_AG * .78));
    const voulu = { check:Math.round(ca.check / k), secu:Math.round(ca.secu / k), pass:Math.round((ca.pass || 0) / k), attente:Math.round(ca.airside / k) };
    const compte = r => agents.filter(a => a.role === r).length;
    // la vitesse de marche suit la vitesse du temps (et s'arrête en pause)
    const dSim = tSim == null ? 0 : A.t - tSim; tSim = A.t;
    const ratio = dtReel > 0 ? dSim / dtReel : 0, vitesse = dSim > 0 ? clamp(5 + 9 * ratio, 5, 70) : 0;
    // les files avancent : les premiers de l'enregistrement passent au contrôle, les premiers du contrôle vont en salle d'attente
    while(files.check.length > voulu.check){ const a = files.check.shift(); a.role = 'secu'; files.secu.push(a); }
    // après la sûreté : les passeports (vols internationaux), puis la salle d'attente
    while(files.secu.length > voulu.secu){ const a = files.secu.shift(); if(files.pass.length < voulu.pass){ a.role = 'pass'; files.pass.push(a); } else { a.role = 'attente'; attendre(A, G, a); } }
    while(files.pass.length > voulu.pass){ const a = files.pass.shift(); a.role = 'attente'; attendre(A, G, a); }
    let n = compte('attente');
    // des nouveaux arrivent par les portes côté ville
    while(files.check.length < voulu.check && agents.length < MAX_AG){ const e = entree(G), a = nouvelAgent('check', e.x, e.z); files.check.push(a); }
    while(files.secu.length < voulu.secu && agents.length < MAX_AG){ const e = entree(G), a = nouvelAgent('secu', e.x, e.z); files.secu.push(a); }
    while(files.pass.length < voulu.pass && agents.length < MAX_AG){ const e = entree(G), a = nouvelAgent('pass', e.x, e.z); files.pass.push(a); }
    while(n < voulu.attente && agents.length < MAX_AG){ const e = entree(G), a = nouvelAgent('attente', e.x, e.z); attendre(A, G, a); n++; }
    // l'embarquement : ceux en trop partent vers la porte de l'avion qui embarque
    if(n > voulu.attente){
      const emb = A.vols.filter(v => v.etat === 'escale' && v.taches && v.taches.embarquement && v.taches.embarquement.etat === 'encours');
      let trop = n - voulu.attente;
      for(const a of agents){ if(trop <= 0) break; if(a.role !== 'attente') continue; a.role = 'part'; liberer(a); const v = emb.length ? emb[Math.floor(Math.random() * emb.length)] : null; const p = versPorte(Pl, G, v ? v.porte : Math.floor(Math.random() * Pl.postes.length)); diriger(a, p.x + (Math.random() - .5) * 4, p.z); trop--; }
    }
    // l'arrivée : les passagers qui débarquent entrent par leur porte et vont chercher leurs bagages
    for(const v of A.vols){
      if(v.etat !== 'escale' || !v.taches || !v.taches.debarquement) continue;
      const voulus = Math.round((v.taches.debarquement.fait || 0) / k / 1.5);
      v._vus = v._vus || 0;
      while(v._vus < voulus && agents.length < MAX_AG){ const p = versPorte(Pl, G, v.porte), dou = v.intl && A.terminal.modules.some(m => m.type === 'douane'), a = nouvelAgent(dou ? 'douane' : 'arrivee', p.x + (Math.random() - .5) * 4, p.z); const t = dou ? placeModule(A, G, 'douane', .3) : placeTapis(A, G); diriger(a, t.x, t.z); a.attente = dou ? .8 + Math.random() * 1.5 : 2 + Math.random() * 5; v._vus++; }
    }
    // les files se rangent
    files.check.forEach((a, i) => { const p = placeFile(A, G, 'comptoir', i); diriger(a, p.x, p.z); });
    files.secu.forEach((a, i) => { const p = placeFile(A, G, 'securite', i); diriger(a, p.x, p.z); });
    files.pass.forEach((a, i) => { const p = placeFile(A, G, 'passeports', i); diriger(a, p.x, p.z); });
    // marcher
    for(let i = agents.length - 1; i >= 0; i--){
      const a = agents[i], dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), pas = vitesse * a.vit * dtReel;
      if(d > pas){ a.x += dx / d * pas; a.z += dz / d * pas; a.cap = Math.atan2(dx, dz); a.pas += dtReel * Math.min(2.4, vitesse * a.vit / 3.1); a.marche = true; continue; }
      a.x = a.tx; a.z = a.tz;
      if(a.route && a.route.length){ const nx = a.route.shift(); a.tx = nx.x; a.tz = nx.z; continue; }
      a.marche = false;
      if(a.role === 'part' || a.role === 'sortie'){ agents.splice(i, 1); continue; }
      // l'arrivée : la douane (pour les vols internationaux), puis le tapis à bagages, puis la sortie
      if(a.role === 'douane'){ a.attente -= dtReel * Math.max(.3, ratio); if(a.attente <= 0){ a.role = 'arrivee'; const t = placeTapis(A, G); diriger(a, t.x, t.z); a.attente = 2 + Math.random() * 5; } continue; }
      if(a.role === 'arrivee'){ a.attente -= dtReel * Math.max(.3, ratio); if(a.attente <= 0){ a.role = 'sortie'; const e = entree(G, 'arr'); diriger(a, e.x, e.z + 2); } continue; }
      // dans la salle d'attente, on se promène un peu (boutiques, café)
      if(a.role === 'attente' && vitesse > 0 && Math.random() < dtReel * (a.place && a.place.pose === 'assis' ? .015 : .06)) attendre(A, G, a);
    }
    // dessiner : chacun a sa pose (il marche, attend, regarde son téléphone, est assis…) et se tourne en douceur
    if(!coupe) return; const h = performance.now() / 1000; foule = vue.dist < 62 && palier < 2 ? fine : simple; fine.groupe.visible = foule === fine; simple.groupe.visible = foule === simple; foule.debut();
    for(const a of agents){
      const pl = !a.marche && a.place, enFile = !a.marche && (a.role === 'check' || a.role === 'secu' || a.role === 'pass'); if(pl) a.cap = pl.cap; else if(enFile) a.cap = a.dirFile ?? Math.PI;
      let d = (a.cap || 0) - (a.capV ?? a.cap ?? 0); d = Math.atan2(Math.sin(d), Math.cos(d)); a.capV = (a.capV ?? a.cap ?? 0) + d * Math.min(1, dtReel * 9);
      const assis = pl && pl.pose === 'assis', pose = a.marche ? 'marche' : assis ? (a.tel ? 'assisTel' : 'assis') : a.tel ? 'tel' : 'attente';
      foule.placer(a.id, a.x, assis ? pl.y - .4 * ECH_G : .62, a.z, a.capV, ECH_G, pose, a.marche ? a.pas : h * .16 * a.vit + a.id * .37);
    }
    foule.fin(); equipe.debut();
    personnel.forEach((q, i) => { const l = MODELE_M[q.m] || MODELE_M.commerce; equipe.placer(i * 131 + 17, q.x, q.y, q.z, q.cap, ECH_G, 'attente', h * .15 + i * .37, COUL_M[q.m], l[i % l.length]); });
    // les agents de piste, autour des avions au poste
    let kp = 0; for(const [id, av] of avions){ if(av.obj.userData.etat !== 'escale') continue; const o = av.obj.position, r = av.md.r, l = av.md.lg; for(const [dx, dz, c] of [[-(r + 5), l * .42, 1.9], [r + 6, l * .1, -1.7], [-(r + 7), -l * .22, 1.2]]) equipe.placer(9001 + kp * 77, o.x + dx, .1, o.z + dz, c, 1.75, kp % 3 === 1 ? 'tel' : 'attente', h * .16 + kp * .3, COUL_M.piste, MODELE_M.piste[0]), kp++; }
    equipe.fin();
  }
  // regarder dans l'aérogare : quand on zoome assez, le toit s'enlève et la foule apparaît
  function majInterieur(A, Pl, dtReel){
    preparerFoule(); construireInterieur(A, Pl);
    const T = Pl.terminal, dedans = vue.dist < 470 && vue.x > T.x0 - 260 && vue.x < T.x1 + 260;
    if(dedans !== coupe){ coupe = dedans; toit.visible = !dedans; vitres.opacity = dedans ? .28 : 1; vitres.depthWrite = !dedans; }
    interieur.visible = dedans; equipe.groupe.visible = dedans; if(!dedans) fine.groupe.visible = simple.groupe.visible = false;
    if(plafonniers) plafonniers.visible = dedans && vue.dist > 112;  // cachés sous le toit, et de près (ils passeraient devant les gens)
    // la simulation des passagers tourne toujours (pour que la foule soit prête quand on regarde)
    majFoule(A, Pl, dtReel);
  }

  /* ---------- La lumière du jour et de la nuit ---------- */
  let dirSoleil = null;
  const CIELS = [[0, 0x0B1530], [300, 0x0F1D3D], [360, 0xF2A97E], [450, 0x8FCBF3], [1050, 0x8FCBF3], [1140, 0xF0956A], [1200, 0x1A2650], [1440, 0x0B1530]];
  function couleurCiel(m){ for(let i = 1; i < CIELS.length; i++) if(m <= CIELS[i][0]){ const [a, ca] = CIELS[i - 1], [b, cb] = CIELS[i]; return new T3.Color(ca).lerp(new T3.Color(cb), (m - a) / (b - a)); } return new T3.Color(CIELS[0][1]); }
  let BLANC_H = null;
  function lumiere(m, meteo){
    dirSoleil = dirSoleil || new T3.Vector3(0, 1, 0);
    const jour = clamp(Math.sin((m - 330) / (1200 - 330) * Math.PI) * 1.4, 0, 1);
    const c = couleurCiel(m); if(meteo === 'neige' || meteo === 'nuages') c.lerp(new T3.Color(0xB9C3CE), .5 * jour);
    ciel.copy(c); scene.fog.color.copy(c).lerp(new T3.Color(0xFFFFFF), .25 * jour);
    hemi.intensity = .4 + .2 * jour; hemi.color.setHex(0xA9BEEA).lerp(BLANC_H = BLANC_H || new T3.Color(0xF4F9FF), .25 + .75 * jour); soleil.intensity = .1 + .42 * jour * (meteo === 'beau' ? 1 : .75);
    const a = clamp((m - 720) / 720, -.62, .62) * 1.5; dirSoleil.set(Math.sin(a) * .9 - .25, Math.max(.62, Math.cos(a)), -.55).normalize();
    const nuit = 1 - jour;
    if(vitres){ vitres.emissive.setRGB(.9 * nuit, .75 * nuit, .4 * nuit); }
    if(lampes) lampes.material.opacity = .15 + .85 * nuit; if(halos) halos.material.opacity = .85 * nuit;
    // l'aérogare : les bandeaux s'allument au crépuscule, les lampes avec eux
    if(plafonniers){ plafonniers.material.opacity = (.18 + .8 * nuit) * clamp((vue.dist - 110) / 90, 0, 1); }
    // assez pour lire le terminal, pas assez pour effacer la nuit : minuit ne doit pas ressembler à midi
    for(const pl of lampesTerm) pl.intensity = .8 * nuit;
  }

  /* ---------- La caméra ---------- */
  function camera(A, Pl, dt = .016){
    if(vue.suivi){
      const a = avions.get(vue.suivi);
      const k = 1 - Math.exp(-dt * 5);
      if(a){ vue.x += (a.obj.position.x - vue.x) * k; vue.z += (a.obj.position.z - vue.z) * k; } else vue.suivi = null;
    }
    const lim = Pl.piste.x1 - Pl.piste.x0;
    vue.x = clamp(vue.x, Pl.piste.x0 - 300, Pl.piste.x1 + 300); vue.z = clamp(vue.z, Pl.pistes[Pl.pistes.length - 1].z - 300, 200);
    vue.dist = clamp(vue.dist, 26, Math.max(900, lim * 1.15));
    const incl = clamp(vue.incl - (520 - vue.dist) / 2600, .55, 1.25);
    const dc = vue.dist * OPT;
    cam.position.set(vue.x + Math.sin(vue.cap) * Math.cos(incl) * dc, Math.sin(incl) * dc, vue.z + Math.cos(vue.cap) * Math.cos(incl) * dc);
    cam.near = Math.max(20, dc * .2); cam.far = dc + 9000; cam.updateProjectionMatrix(); cam.lookAt(vue.x, 0, vue.z);
    // l'ombre suit ce qu'on regarde : fine de près, large de loin (calée sur ses pixels pour ne pas trembler)
    const r = clamp(vue.dist * .78, 60, 620), pas = 2 * r / 2048 * 4, sx = Math.round(vue.x / pas) * pas, sz = Math.round(vue.z / pas) * pas, sc = soleil.shadow.camera;
    soleil.target.position.set(sx, 0, sz); soleil.position.set(sx, 0, sz).addScaledVector(dirSoleil, r * 2.4 + 200);
    if(Math.abs(sc.right - r) > r * .04){ sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 10; sc.far = r * 5 + 600; sc.updateProjectionMatrix(); soleil.shadow.normalBias = r * .0016; }
  }
  function deplacer(dxPx, dyPx){
    const k = vue.dist / H * 1.1, c = Math.cos(vue.cap), sn = Math.sin(vue.cap);
    vue.x += -c * dxPx * k - sn * dyPx * k; vue.z += sn * dxPx * k - c * dyPx * k; vue.suivi = null;
  }
  const zoomer = f => { vue.dist *= f; };
  const tourner = da => { vue.cap += da; };
  function centrer(A){ const Pl = M.plan(A), util = Pl.postes.filter((p, i) => A.contrats.some(c => c.porte === i)), l = util.length ? util : Pl.postes; vue.x = l.reduce((t, p) => t + p.cx, 0) / l.length; vue.z = -95; vue.dist = H > L ? 380 : 330; vue.cap = Math.PI + .45; vue.suivi = null; }
  // toucher l'écran : quel avion ?
  const rc = () => new T3.Raycaster();
  function choisir(sx, sy){
    if(!ok) return null;
    const r = rc(); r.setFromCamera(new T3.Vector2(sx / L * 2 - 1, -(sy / H) * 2 + 1), cam);
    let best = null, bd = 1e9;
    for(const [id, a] of avions){
      // un avion est touché si le rayon passe près de son centre (plus facile au doigt)
      const c = a.obj.position.clone(); c.y += a.md.pieds;
      const d = r.ray.distanceToPoint(c), rayon = Math.max(14, a.md.lg * .55);
      if(d < rayon && d < bd){ bd = d; best = id; }
    }
    return best;
  }
  // toucher l'écran : quel poste du terminal (seulement quand on voit l'intérieur) ?
  function choisirModule(sx, sy, A){
    if(!ok || !coupe) return null;
    const r = rc(); r.setFromCamera(new T3.Vector2(sx / L * 2 - 1, -(sy / H) * 2 + 1), cam);
    const pt = new T3.Vector3(); if(!r.ray.intersectPlane(new T3.Plane(new T3.Vector3(0, 1, 0), -.7), pt)) return null;
    const G = grilleT(A, M.plan(A));
    return A.terminal.modules.find(m => { const c = G.centre(m.x, m.y); return Math.abs(pt.x - c.x) < G.pw / 2 && Math.abs(pt.z - c.z) < G.pd / 2; }) || null;
  }
  // toucher l'écran : quel endroit de l'aéroport ? (une case ou une petite case du terminal, une porte, les cuves, le dépôt…)
  function cibler(sx, sy, A){
    if(!ok) return null;
    const r = rc(); r.setFromCamera(new T3.Vector2(sx / L * 2 - 1, -(sy / H) * 2 + 1), cam);
    const Pl = M.plan(A), T = Pl.terminal, pt = new T3.Vector3();
    if(r.ray.intersectPlane(new T3.Plane(new T3.Vector3(0, 1, 0), coupe ? -.7 : -14), pt) && pt.x > T.x0 && pt.x < T.x1 && pt.z > T.z0 && pt.z < T.z1){
      if(!coupe) return { zone:'terminal' };
      const G = grilleT(A, Pl), fx = (T.x1 - MARGE_X - pt.x) / G.pw, fy = (T.z1 - MARGE_Z - pt.z) / G.pd;
      if(pt.z < T.z0 + JETEE){ let best = 0; Pl.postes.forEach((p, i) => { if(Math.abs(p.cx - pt.x) < Math.abs(Pl.postes[best].cx - pt.x)) best = i; }); return { zone:'jetee', porte:best }; }
      if(fx < 0 || fy < 0 || fx >= G.l || fy >= G.h) return { zone:'terminal' };
      return { zone:'case', x:Math.floor(fx), y:Math.floor(fy), qx:Math.floor(fx * G.N), qy:Math.floor(fy * G.N) };
    }
    if(!r.ray.intersectPlane(new T3.Plane(new T3.Vector3(0, 1, 0), 0), pt)) return null;
    const D = Pl.depot, Cb = Pl.carburant, n = A.carbu ? A.carbu.niv + 1 : 3;
    if(Math.abs(pt.x - D.x) < 30 && Math.abs(pt.z - (D.z + 28)) < 24) return { zone:'depot' };
    for(const hg of Pl.hangars || []) if(Math.abs(pt.x - hg.x) < 24 && Math.abs(pt.z - hg.z) < 16) return { zone:'hangar', hangar:hg.k };
    if(pt.x > Cb.x - 22 && pt.x < Cb.x + (n - 1) * 17 + 14 && Math.abs(pt.z - (Cb.z + 42)) < 22) return { zone:'carburant' };
    if(Math.hypot(pt.x - Pl.tour.x, pt.z - Pl.tour.z) < 14) return { zone:'tour' };
    for(let i = 0; i < Pl.postes.length; i++){ const p = Pl.postes[i]; if(Math.abs(pt.x - p.cx) < p.w / 2 && pt.z < T.z0 && pt.z > p.nezZ - 80) return { zone:'porte', porte:i }; }
    for(let k = 0; k < M.nbPistes(A); k++) if(Math.abs(pt.z - Pl.pistes[k].z) < 40 && pt.x > Pl.piste.x0 - 20 && pt.x < Pl.piste.x1 + 20) return { zone:'piste' };
    return { zone:'sol' };
  }
  // l'aperçu transparent de ce qu'on va poser (déjà tourné), vert si c'est possible, rouge sinon
  let fant = null, cleFant = '';
  function fantome(A, f){
    const cle = f ? [f.mode, f.type, f.x, f.y, f.rot, f.ok, A.terminal.l, A.terminal.h].join('|') : '';
    if(cle === cleFant) return; cleFant = cle;
    if(fant){ scene.remove(fant); fant.traverse(o => { if(o.geometry) o.geometry.dispose(); }); fant = null; }
    if(!f || !ok) return;
    const G = grilleT(A, M.plan(A)), rot = f.rot || 0; let c, pieces, dim;
    if(f.mode === 'module'){ c = G.centre(f.x, f.y); const imp = rot % 2; pieces = tournerPieces(MEUB.module(f.type, 1, imp ? G.cd : G.cw, imp ? G.cw : G.cd).p, rot); dim = [G.cw, G.cd]; }
    else { c = G.sub(f.x, f.y); pieces = tournerPieces(MEUB.petit(f.type, G.epetit).p, rot); dim = [G.pw / G.N - .3, G.pd / G.N - .3]; }
    pieces = [...pieces, { f:'boite', d:[dim[0], .12, dim[1]], p:[0, .08, 0], c:f.ok ? 0x51CF66 : 0xE5383B }];
    fant = new T3.Mesh(fusion(pieces), new T3.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:.62, depthWrite:false }));
    fant.position.set(c.x, .65, c.z); fant.renderOrder = 6; scene.add(fant);
  }
  // pendant un placement : les cases (ou petites cases) libres s'allument en vert
  let surb = null, cleSurb = '';
  function surbrillance(A, mode, type){
    const cle = mode ? mode + (type || '') + ':' + A.terminal.la + 'r' + (A.terminal.cr || 0) + ':' + A.terminal.l + ':' + A.terminal.modules.map(m => m.x + '.' + m.y).join(',') + ':' + (A.terminal.petits || []).map(p => p.x + '.' + p.y).join(',') : '';
    if(cle === cleSurb) return; cleSurb = cle;
    if(surb){ scene.remove(surb); surb.geometry.dispose(); surb = null; }
    if(!mode || !ok) return;
    const G = grilleT(A, M.plan(A)), rects = [];
    if(mode === 'module'){ for(let x = 0; x < G.l; x++) for(let y = 0; y < G.h; y++) if(!M.erreurPose({ xp:1e9 }, A, x, y, type || 'plantes')){ const c = G.centre(x, y); rects.push({ f:'boite', d:[G.cw, .1, G.cd], p:[c.x, 1, c.z], c:0x51CF66 }); } }
    else for(let x = 0; x < G.l * G.N; x++) for(let y = 0; y < G.h * G.N; y++) if(!M.libreQuart(A, x, y)){ const c = G.sub(x, y); rects.push({ f:'boite', d:[G.pw / G.N - .4, .1, G.pd / G.N - .4], p:[c.x, 1, c.z], c:0x51CF66 }); }
    if(!rects.length) return;
    surb = new T3.Mesh(fusion(rects), new T3.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:.38, depthWrite:false })); surb.renderOrder = 5; scene.add(surb);
  }
  // les outils de dessin, prêtés aux mini-jeux de contrôle (même moteur, même style)
  const kit = () => ok ? { T3, R, GENS, objet, fusion, maille, MAT, avion:(type, comp, livree) => { const md = modeleAvion(type, comp, livree), g = new T3.Group(), corps = maille(md.geo); g.add(corps); const h = creerHelices(md); if(h) g.add(h); return { g, corps, md, r:RAYON[type] }; }, get L(){ return L; }, get H(){ return H; } } : null;
  function suivre(id){ vue.suivi = id; if(id) vue.dist = Math.min(vue.dist, 300); }
  // la qualité s'adapte à l'appareil : les ombres ne sont recalculées qu'une image sur deux, et si les images traînent, moins de pixels puis des ombres plus rares
  let nImage = 0, tImage = 0, lent = 0, palier = 0;
  function rendu(){
    if(!ok) return; const t = performance.now(), d = t - tImage; tImage = t; nImage++;
    if(d < 200){ lent = lent * .97 + d * .03; if(nImage % 90 === 0 && lent > 27 && palier < 3){ palier++; lent = 16; R.setPixelRatio(Math.max(1, Math.min(devicePixelRatio || 1, 1.75) * [1, .8, .65, .55][palier])); } }
    R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = nImage % (palier > 1 ? 4 : 2) === 0 || nImage < 4;
    R.render(scene, cam);
  }

  /* ---------- L'aperçu d'un avion (le hangar) ---------- */
  let RA = null, SA = null, CA = null, objA = null, cleA = '';
  function apercu(canvas, type, comp, livree, angle){
    if(!ok) return;
    if(!RA || RA.domElement !== canvas){
      RA = new T3.WebGLRenderer({ canvas, antialias:true, alpha:true }); RA.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      SA = new T3.Scene(); SA.add(new T3.HemisphereLight(0xFFFFFF, 0x8090A0, .8)); const d = new T3.DirectionalLight(0xFFFFFF, .6); d.position.set(.4, 1, .6); SA.add(d);
      const solA = new T3.Mesh(new T3.CircleGeometry(60, 40), new T3.MeshLambertMaterial({ color:0xB9C3CF })); solA.rotation.x = -Math.PI / 2; SA.add(solA);
      const ligne = new T3.Mesh(new T3.PlaneGeometry(1, 120), new T3.MeshBasicMaterial({ color:0xF2C230 })); ligne.rotation.x = -Math.PI / 2; ligne.position.y = .05; SA.add(ligne);
      CA = new T3.PerspectiveCamera(32, 1, 1, 1000); cleA = '';
    }
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 180; RA.setSize(w, h, false); CA.aspect = w / h; CA.updateProjectionMatrix();
    const cle = type + comp + livree;
    if(cle !== cleA){
      if(objA) SA.remove(objA);
      const md = modeleAvion(type, comp, livree); objA = new T3.Group(); const c = new T3.Group(); c.add(new T3.Mesh(md.geo, MAT)); if(md.helices) c.add(creerHelices(md)); c.position.y = md.pieds; objA.add(c); SA.add(objA); cleA = cle;
      objA.userData.lg = md.lg;
    }
    objA.rotation.y = angle;
    const d = objA.userData.lg * 1.05 + 8; CA.position.set(d * .8, d * .38, d * .75); CA.lookAt(0, 2.5, 0);
    RA.render(SA, CA);
  }

  return { init, taille, maj, rendu, choisir, choisirModule, cibler, surbrillance, fantome, get coupe(){ return coupe; }, kit, suivre, deplacer, zoomer, tourner, centrer, apercu, vue, get ok(){ return ok; }, get agents(){ return agents.length; }, get infos(){ return { ...R.info.render, foule:foule && Math.round(foule.triangles), palier, paysage:pays && pays.ms }; }, _debug:() => ({ avions:[...avions].map(([id, a]) => ({ id, x:Math.round(a.obj.position.x), y:Math.round(a.obj.position.y), z:Math.round(a.obj.position.z), vis:a.obj.visible, enfants:a.corps.children.length, dansScene:!!a.obj.parent })), cam:cam.position.toArray().map(Math.round), vue:{ ...vue } }) };
})();
