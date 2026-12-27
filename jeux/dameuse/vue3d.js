/* Dameuse de nuit : la vue en 3D (Three.js), en style « dessin animé » (ombrage en tons, contours fins dans la couleur de chaque pièce).
   La piste est la même grille que la vue du dessus (cases de 1 m) : l'altitude vient de la pente de chaque rangée,
   la neige ajoute son épaisseur (bosses, creux, tas), et le hors-piste remonte sur les côtés. La neige est peinte
   avec les mêmes images que la vue du dessus (couleur de la neige, velours de la fraise, radar), mises à jour en jouant.
   Repère : x = la largeur de la piste, z = la descente (comme y sur la vue du dessus), y = l'altitude. */
window.DAMEUSE_3D = (() => {
  'use strict';
  let T3 = null, R = null, scene = null, cam = null, ok = false, cv3 = null;
  let DEGRADE = null, CONTOUR = null, CONTOUR_NEIGE = null, ENCRE = null;
  let T = null, piste = null, ALT = null, BANC = null, HC = null, geo = null, texCv = null, texCtx = null, tex = null;
  let panorama = null, garageVue = [], garageMats = [], dam = null, phareAv = null, phareAr = null, lumGarage = null, cable = null, gyroMat = null, lampes = [], balises = [];
  const NCABLE = 32;
  const camCtl = { yaw:0, pitch:.42, dist:17, cap:0, x:0, y:0, z:0, init:true };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Les formes (comme un dessin) ---------- */
  const toon = o => new T3.MeshToonMaterial(Object.assign({ gradientMap:DEGRADE }, o));
  function geom(f, d, e = 0){
    switch(f){
      case 'boite': return new T3.BoxGeometry(d[0] + 2 * e, d[1] + 2 * e, d[2] + 2 * e);
      case 'cyl': return new T3.CylinderGeometry(d[0] + e, d[1] + e, d[2] + 2 * e, d[3] || 10);
      case 'cone': return new T3.ConeGeometry(d[0] + e, d[1] + 2 * e, d[2] || 8);
      case 'boule': return new T3.IcosahedronGeometry(d[0] + e, d[1] || 0);
      case 'tore': return new T3.TorusGeometry(d[0], d[1] + e, 6, d[2] || 14);
      case 'boule2': return new T3.SphereGeometry(d[0] + e, 14, 10);
      // un profil [z, y], étiré sur la largeur d[1], aux arêtes arrondies (d[2]) : la carrosserie
      case 'prof': { const b = d[2] ?? .06, sh = new T3.Shape(d[0].map(q => new T3.Vector2(q[0], q[1]))), g = new T3.ExtrudeGeometry(sh, { depth:Math.max(.001, d[1] - 2 * b), bevelEnabled:true, bevelThickness:b + e, bevelSize:b + e, bevelOffset:-b, bevelSegments:2, curveSegments:6 }); g.translate(0, 0, -Math.max(.001, d[1] - 2 * b) / 2); g.rotateY(-Math.PI / 2); return g; }
      // un tuyau ou une main courante qui passe par des points
      case 'tube': return new T3.TubeGeometry(new T3.CatmullRomCurve3(d[0].map(q => new T3.Vector3(...q))), d[2] || 14, d[1] + e, 7, false);
      case 'demi': return new T3.CylinderGeometry(d[0] + e, d[1] + e, d[2] + 2 * e, d[3] || 12, 1, false, 0, Math.PI);   // un demi-cylindre (capot de fraise)
    }
  }
  function matrice(p){
    const q = new T3.Quaternion().setFromEuler(new T3.Euler(...(p.r || [0, 0, 0]), 'YXZ'));
    return new T3.Matrix4().compose(new T3.Vector3(...(p.p || [0, 0, 0])), q, new T3.Vector3(...(p.s || [1, 1, 1])));
  }
  // trait : pour un contour ; la couleur de la pièce, en plus foncé et un peu bleuté
  function fusion(pieces, e = 0, trait = false, base = null){
    const pos = [], nor = [], col = [], c = new T3.Color();
    for(const p of pieces){
      let g = geom(p.f, p.d, e); g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(matrice(p));
      const a = g.attributes.position.array, n = g.attributes.normal.array; c.set(p.c ?? base ?? 0xffffff); if(trait) c.lerp(ENCRE, .68);
      for(let i = 0; i < a.length; i += 3){ pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
      g.dispose();
    }
    const out = new T3.BufferGeometry();
    out.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return out;
  }
  function objet(pieces, e = .06, mat = null){
    const gr = new T3.Group();
    gr.add(new T3.Mesh(fusion(pieces), mat || toon({ vertexColors:true })), new T3.Mesh(fusion(pieces, e * .42, true, mat && mat.color ? mat.color.getHex() : null), CONTOUR));
    return gr;
  }

  /* ---------- Démarrage ---------- */
  function init(canvas){
    if(ok) return true;
    try{
      T3 = window.THREE; if(!T3) return false;
      cv3 = canvas;
      R = new T3.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
      R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
      const d = new Uint8Array([104, 106, 116, 255, 180, 182, 190, 255, 255, 255, 255, 255]);
      DEGRADE = new T3.DataTexture(d, 3, 1, T3.RGBAFormat); DEGRADE.minFilter = DEGRADE.magFilter = T3.NearestFilter; DEGRADE.needsUpdate = true;
      ENCRE = new T3.Color(0x0A1020); CONTOUR = new T3.MeshBasicMaterial({ vertexColors:true, side:T3.BackSide }); CONTOUR_NEIGE = new T3.MeshBasicMaterial({ color:0x8CA3C6, side:T3.BackSide });
      cam = new T3.PerspectiveCamera(60, 1, .3, 600);
      ok = true;
    }catch(e){ ok = false; }
    return ok;
  }
  function taille(w, h){ if(!ok) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 68 : 55; cam.updateProjectionMatrix(); }

  /* ---------- L'altitude : la pente rangée par rangée, et les côtés hors piste qui remontent ---------- */
  function preparerRelief(){
    const W = T.W, H = T.H, M1 = W + 1;
    ALT = new Float32Array(H + 1);
    for(let j = H - 1; j >= 0; j--) ALT[j] = ALT[j + 1] + T.pente[j];
    // pour chaque rangée, où commence et où finit la neige damable : au-delà, ça remonte
    BANC = new Float32Array(M1 * (H + 1));
    const bords = [];
    for(let j = 0; j < H; j++){ let a = -1, b = -1; for(let i = 0; i < W; i++) if(T.etat[j * W + i]){ if(a < 0) a = i; b = i; } bords.push([a, b]); }
    for(let j = 0; j <= H; j++){
      const [a, b] = bords[Math.min(H - 1, j)], [a2, b2] = bords[Math.max(0, j - 1)];
      const ga = a < 0 ? W / 2 : Math.min(a, a2 < 0 ? a : a2), dr = b < 0 ? W / 2 : Math.max(b, b2 < 0 ? b : b2) + 1;
      for(let i = 0; i <= W; i++){
        const d = i < ga ? ga - i : i > dr ? i - dr : 0;
        BANC[j * M1 + i] = d > 0 ? Math.min(18, d * .32 + d * d * .006) + Math.sin(i * .7 + j * .3) * .25 * Math.min(1, d / 4) : 0;
      }
    }
    HC = new Float32Array(M1 * (H + 1));
  }
  // la hauteur d'un coin de case : le sol, plus la neige des cases qui le touchent
  function hauteurCoin(i, j){
    const W = T.W, H = T.H; let s = 0, n = 0, hors = 0;
    for(const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]){
      if(a < 0 || b < 0 || a >= W || b >= H) continue;
      const k = b * W + a; if(T.etat[k]){ s += T.h[k]; n++; } else hors++;
    }
    return ALT[j] + BANC[j * (W + 1) + i] + (n ? s / n / 100 : 0) + (hors && !n ? .35 : 0) * 1;
  }
  function hauteur(x, y){
    const W = T.W, M1 = W + 1, fx = clamp(x, 0, W - 1e-3), fy = clamp(y, 0, T.H - 1e-3), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const h00 = HC[j * M1 + i], h10 = HC[j * M1 + i + 1], h01 = HC[(j + 1) * M1 + i], h11 = HC[(j + 1) * M1 + i + 1];
    return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v;
  }

  /* ---------- Une nouvelle piste ---------- */
  function nouvellePiste(terrain, opts){
    if(!ok) return;
    T = terrain;
    if(scene){ scene.traverse(o => { if(o.geometry) o.geometry.dispose(); }); if(tex) tex.dispose(); }
    scene = new T3.Scene();
    scene.background = new T3.Color(0x070D1C);
    scene.fog = new T3.Fog(0x0A1224, 55, 230);
    scene.add(new T3.HemisphereLight(0x6B82B8, 0x141A2A, .42));
    const lune = new T3.DirectionalLight(0x9FB4FF, .28); lune.position.set(-.4, 1, -.6); scene.add(lune);
    preparerRelief();
    terrain3D(opts);
    decor(opts);
    dam = dameuse3D(opts.M);
    scene.add(dam.gr);
    neigeQuiVole();
    camCtl.init = true;
  }
  function terrain3D(opts){
    const W = T.W, H = T.H, M1 = W + 1, N = M1 * (H + 1);
    const pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = new Uint32Array(W * H * 6);
    for(let j = 0; j <= H; j++) for(let i = 0; i <= W; i++){
      const k = j * M1 + i; HC[k] = hauteurCoin(i, j);
      pos[k * 3] = i; pos[k * 3 + 1] = HC[k]; pos[k * 3 + 2] = j; uv[k * 2] = i / W; uv[k * 2 + 1] = 1 - j / H;
    }
    let n = 0;
    for(let j = 0; j < H; j++) for(let i = 0; i < W; i++){ const a = j * M1 + i, b = a + 1, c = a + M1, d = c + 1; idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = c; idx[n++] = d; idx[n++] = b; }
    geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T3.BufferAttribute(uv, 2));
    geo.setAttribute('normal', new T3.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setIndex(new T3.BufferAttribute(idx, 1));
    normales(0, H);
    geo.computeBoundingSphere();
    // la neige : l'image de la vue du dessus (couleurs + velours), en grand
    texCv = document.createElement('canvas'); texCv.width = W * opts.PX; texCv.height = H * opts.PX; texCtx = texCv.getContext('2d');
    tex = new T3.CanvasTexture(texCv); tex.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
    peindreTexture(opts, null);
    piste = new T3.Mesh(geo, new T3.MeshLambertMaterial({ map:tex }));
    scene.add(piste);
  }
  function normales(j0, j1){
    const W = T.W, M1 = W + 1, n = geo.attributes.normal.array;
    j0 = Math.max(0, j0); j1 = Math.min(T.H, j1);
    for(let j = j0; j <= j1; j++) for(let i = 0; i <= W; i++){
      const k = j * M1 + i, hx = HC[j * M1 + Math.min(W, i + 1)] - HC[j * M1 + Math.max(0, i - 1)], hz = HC[Math.min(T.H, j + 1) * M1 + i] - HC[Math.max(0, j - 1) * M1 + i];
      const l = Math.hypot(hx, 2, hz); n[k * 3] = -hx / l; n[k * 3 + 1] = 2 / l; n[k * 3 + 2] = -hz / l;
    }
  }
  // la neige a bougé (la lame) autour de (x, y) : on remet les hauteurs à jour
  function majRelief(x, y, r){
    if(!geo) return;
    const W = T.W, M1 = W + 1, pos = geo.attributes.position.array;
    const j0 = Math.max(0, Math.floor(y - r)), j1 = Math.min(T.H, Math.ceil(y + r)), i0 = Math.max(0, Math.floor(x - r)), i1 = Math.min(W, Math.ceil(x + r));
    for(let j = j0; j <= j1; j++) for(let i = i0; i <= i1; i++){ const k = j * M1 + i; HC[k] = hauteurCoin(i, j); pos[k * 3 + 1] = HC[k]; }
    normales(j0 - 1, j1 + 1);
    const a = Math.max(0, j0 - 1) * M1, b = (Math.min(T.H, j1 + 1) + 1) * M1;
    geo.attributes.position.updateRange = { offset:a * 3, count:(b - a) * 3 }; geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.updateRange = { offset:a * 3, count:(b - a) * 3 }; geo.attributes.normal.needsUpdate = true;
  }
  // l'image de la neige : couleurs, velours, marquages (aire de plein, murs) et radar
  function peindreTexture(o, P){
    const c = texCtx, PX = o.PX, W = T.W, H = T.H;
    c.imageSmoothingEnabled = true; c.drawImage(o.fond, 0, 0, W * PX, H * PX); c.drawImage(o.img, 0, 0);
    c.save(); c.scale(PX, PX);
    const ai = T.aire; c.strokeStyle = '#F2B233'; c.lineWidth = .3; c.setLineDash([1, .7]); c.strokeRect(ai.x, ai.y, ai.w, ai.h); c.setLineDash([]);
    c.fillStyle = 'rgba(242,178,51,.9)'; c.font = '700 2px sans-serif'; c.textAlign = 'center'; c.fillText('⛽ PLEIN', ai.x + ai.w / 2, ai.y + ai.h - 1.5);
    for(const m of T.murs){
      c.strokeStyle = 'rgba(214,58,47,.8)'; c.lineWidth = .3; c.setLineDash([1.2, .9]);
      for(const y of [m.y0, m.y1]){ const x = T.xc(y), d = T.lw(y) / 2; c.beginPath(); c.moveTo(x - d, y); c.lineTo(x + d, y); c.stroke(); }
      c.setLineDash([]); c.fillStyle = 'rgba(214,58,47,.7)'; c.font = '700 2.4px sans-serif';
      for(let y = m.y0 + 7, n = 0; y < m.y1 - 3; y += 16, n++){ const x = T.xc(y), d = T.lw(y) / 2; c.fillText(`MUR ${Math.round(m.s * 100)} %`, n % 2 ? x - d + 5 : x + d - 5, y); }
    }
    if(P && o.radar && o.rad){
      const ux = Math.sin(P.a), uy = -Math.cos(P.a), cx = P.x + ux * 2.4, cy = P.y + uy * 2.4, a0 = P.a - Math.PI / 2 - .6, a1 = P.a - Math.PI / 2 + .6;
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 42, a0, a1); c.closePath();
      c.save(); c.clip(); c.globalAlpha = .62; c.imageSmoothingEnabled = false; c.drawImage(o.rad, 0, 0, W, H); c.restore();
      c.strokeStyle = 'rgba(124,255,178,.7)'; c.lineWidth = .25; c.stroke();
    }
    c.restore();
    tex.needsUpdate = true;
  }

  /* ---------- Le décor ---------- */
  function serie(pieces, liste, regler, e = .06, mat = null){
    if(!liste.length) return null;
    const g = fusion(pieces), gc = fusion(pieces, e * .42, true);
    const im = new T3.InstancedMesh(g, mat || toon({ vertexColors:true }), liste.length), ic = new T3.InstancedMesh(gc, CONTOUR, liste.length);
    const m = new T3.Matrix4(), q = new T3.Quaternion(), v = new T3.Vector3(), s = new T3.Vector3(), Y = new T3.Vector3(0, 1, 0);
    liste.forEach((it, k) => { regler(it, v, q, s, Y); m.compose(v, q, s); im.setMatrixAt(k, m); ic.setMatrixAt(k, m); });
    scene.add(im, ic); return im;
  }
  function decor(o){
    // les sapins enneigés
    serie([
      { f:'cyl', d:[.22, .3, 1.4, 6], c:0x4A3222, p:[0, .7, 0] },
      { f:'cone', d:[1.9, 2.8, 7], c:0x1F5A44, p:[0, 2.4, 0] }, { f:'cone', d:[1.5, 2.4, 7], c:0x24664D, p:[0, 3.7, 0] }, { f:'cone', d:[1, 2, 7], c:0x2B7558, p:[0, 4.9, 0] },
      { f:'cone', d:[.75, .7, 7], c:0xEAF1FA, p:[0, 5.7, 0] }, { f:'cyl', d:[1.25, 1.5, .25, 7], c:0xEAF1FA, p:[0, 3.05, 0] }, { f:'cyl', d:[.85, 1.15, .22, 7], c:0xEAF1FA, p:[0, 4.35, 0] },
    ], T.arbres, (it, v, q, s, Y) => { v.set(it.x, hauteur(it.x, it.y) - .2, it.y); q.setFromAxisAngle(Y, it.v * 6.3); const t = .75 + it.r * .45; s.set(t, t * (1 + it.v * .35), t); });
    // les jalons de balisage, à la couleur de la piste, avec leur bande qui brille
    const jal = [];
    for(let y = T.def ? 32 : 32; y < T.yBas; y += 12){ const c = T.xc(y), d = T.lw(y) / 2 + .6; jal.push([c - d, y], [c + d, y]); }
    const cj = o.couleurPiste === '#16181D' ? 0x22252C : new T3.Color(o.couleurPiste).getHex();
    serie([{ f:'cyl', d:[.07, .07, 1.7, 6], c:cj, p:[0, .85, 0] }, { f:'cyl', d:[.09, .09, .3, 6], c:0xFFFFFF, p:[0, 1.35, 0] }], jal,
      (it, v, q, s) => { v.set(it[0], hauteur(it[0], it[1]), it[1]); s.set(1, 1, 1); }, .04, toon({ vertexColors:true, emissive:0x2A2A2A }));
    // les enneigeurs (perches) et leur lampe verte
    lampes = [];
    for(const e of T.enneigeurs){
      const dir = -e.cote, h0 = hauteur(e.x, e.y), hx = e.x + dir * 5.7, hy = e.y - 1.25, L = Math.hypot(5.7, 1.25), ang = Math.atan2(5.7, 6.2);
      const gr = objet([
        { f:'cyl', d:[.5, .6, .5, 8], c:0x3A404B, p:[0, .25, 0] },
        { f:'cyl', d:[.12, .16, 8.4, 6], c:0x8A93A3, p:[0, 4, 0] },
      ], .05);
      gr.position.set(e.x, h0, e.y);
      // la perche penche au-dessus de la piste
      gr.rotation.set(0, Math.atan2(hx - e.x, hy - e.y), 0); gr.children.forEach(m => { m.rotation.x = ang; m.position.y = 0; });
      scene.add(gr);
      const tete = objet([{ f:'cyl', d:[.45, .6, 1.1, 10], c:0xC9CFD8, r:[Math.PI / 2, 0, 0] }, { f:'boite', d:[.8, .5, .6], c:0x4A5160, p:[0, .45, 0] }], .05);
      const top = new T3.Vector3(0, 8.2, 0).applyEuler(new T3.Euler(ang, gr.rotation.y, 0, 'YXZ'));
      tete.position.set(e.x + top.x, h0 + top.y, e.y + top.z); tete.rotation.y = gr.rotation.y; scene.add(tete);
      const lm = new T3.MeshBasicMaterial({ color:0x7CFFB2 }), lampe = new T3.Mesh(new T3.SphereGeometry(.22, 10, 8), lm);
      lampe.position.set(tete.position.x, tete.position.y + .85, tete.position.z); scene.add(lampe);
      lampes.push({ m:lm, ph:e.ph });
    }
    // les ancres du treuil : un socle en béton, un poteau à bandes réfléchissantes, l'anneau où s'accroche le câble,
    // un fanion et une balise (verte : à portée ; orange : le câble y est accroché)
    balises = [];
    for(const an of T.ancres){
      const g = objet([
        { f:'boite', d:[1.5, .7, 1.5], c:0x9097A0, p:[0, .05, 0] }, { f:'boite', d:[1.1, .12, 1.1], c:0x7C838D, p:[0, .45, 0] },
        { f:'cyl', d:[.22, .28, 1.5, 8], c:0x2A303B, p:[0, 1.2, 0] },
        { f:'cyl', d:[.25, .25, .14, 8], c:0xE8432F, p:[0, 1.15, 0] }, { f:'cyl', d:[.25, .25, .14, 8], c:0xF4F6F9, p:[0, 1.32, 0] }, { f:'cyl', d:[.25, .25, .14, 8], c:0xE8432F, p:[0, 1.49, 0] },
        { f:'cyl', d:[.36, .36, .12, 12], c:0xF2B233, p:[0, 1.98, 0] }, { f:'tore', d:[.24, .06, 12], c:0xF2B233, p:[0, 2.3, 0] },
        { f:'cyl', d:[.04, .04, 2.6, 5], c:0x30353E, p:[.5, 1.7, .5] }, { f:'boite', d:[.03, .45, .7], c:0xFF7A1A, p:[.5, 2.75, .85] },
      ], .05);
      g.position.set(an.x, hauteur(an.x, an.y), an.y); scene.add(g);
      const m = new T3.MeshBasicMaterial({ color:0x3A4048 }), b = new T3.Mesh(new T3.SphereGeometry(.16, 10, 8), m);
      b.position.set(an.x + .5, hauteur(an.x, an.y) + 3.1, an.y + .5); scene.add(b);
      balises.push({ an, m });
    }
    // le garage et sa lumière
    const ga = T.garage, gx = ga.x + ga.w / 2, gz = ga.y + ga.h / 2, gh = hauteur(gx, gz);
    const gar = objet([
      { f:'boite', d:[ga.w, 6, ga.h], c:0x5A6475, p:[0, 3, 0] }, { f:'boite', d:[ga.w + .6, .5, ga.h + .6], c:0x8A2F28, p:[0, 6.2, 0] },
      { f:'boite', d:[5, 4.6, .2], c:0x2A303B, p:[-3.5, 2.3, -ga.h / 2 - .05] }, { f:'boite', d:[5, 4.6, .2], c:0x2A303B, p:[3.5, 2.3, -ga.h / 2 - .05] },
      { f:'boite', d:[1.1, 2, .9], c:0xD84A3A, p:[ga.w / 2 + 1.5, 1, -ga.h / 2 - 3] },
    ], .08);
    gar.position.set(gx, gh, gz); scene.add(gar);
    // le garage a ses propres matières : il devient transparent quand la caméra passe dedans
    garageMats = [gar.children[0].material, gar.children[1].material = CONTOUR.clone()];
    const fen = new T3.Mesh(new T3.BoxGeometry(4.2, 3.6, .1), new T3.MeshBasicMaterial({ color:0xFFD27A }));
    fen.position.set(gx + 3.5, gh + 2.1, gz - ga.h / 2 - .2); scene.add(fen);
    const cvE = document.createElement('canvas'); cvE.width = 256; cvE.height = 48; const c = cvE.getContext('2d');
    c.fillStyle = '#1E232B'; c.fillRect(0, 0, 256, 48); c.fillStyle = '#FFD27A'; c.font = 'bold 36px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('GARAGE', 128, 38);
    const ens = new T3.Mesh(new T3.PlaneGeometry(7, 1.3), new T3.MeshBasicMaterial({ map:new T3.CanvasTexture(cvE) }));
    ens.position.set(gx, gh + 5.3, gz - ga.h / 2 - .12); ens.rotation.y = Math.PI; scene.add(ens);
    garageVue = [fen, ens];
    lumGarage = new T3.PointLight(0xFFD8A0, 1.3, 36, 1.2); lumGarage.position.set(gx, gh + 7, gz - ga.h / 2 - 5); scene.add(lumGarage);
    // le câble du treuil : une suite de petits tronçons d'acier, qui pend un peu quand il n'est pas tendu et se pose sur la neige
    const cg = new T3.CylinderGeometry(.055, .055, 1, 5); cg.translate(0, .5, 0);
    cable = new T3.InstancedMesh(cg, toon({ color:0xB9C2CE }), NCABLE); cable.frustumCulled = false; cable.visible = false; scene.add(cable);
    // le ciel de nuit, la lune et les sommets : un panorama peint qui suit la caméra (commun/panorama.js) ; plus haut, des étoiles
    panorama = window.ALT_PANORAMA.creer(T3, { nuit:true, brume:'#0A1224', rayon:480, tour:Math.PI * .5 }); scene.add(panorama);
    const n = 260, st = new Float32Array(n * 3);
    for(let k = 0; k < n; k++){ const a = Math.random() * 6.283, b = .7 + Math.random() * .8, r = 420; st[k * 3] = T.W / 2 + Math.cos(a) * Math.cos(b) * r; st[k * 3 + 1] = Math.sin(b) * r; st[k * 3 + 2] = T.H / 2 + Math.sin(a) * Math.cos(b) * r; }
    const sg = new T3.BufferGeometry(); sg.setAttribute('position', new T3.BufferAttribute(st, 3));
    scene.add(new T3.Points(sg, new T3.PointsMaterial({ color:0xDDE6FF, size:1.6, sizeAttenuation:false, fog:false })));
  }

  /* ---------- La dameuse en 3D ----------
     repère de la machine : +z vers l'avant, +x vers la gauche ; k : la taille. La carrosserie est faite de profils étirés (geom 'prof'). */
  // une plaque avec un texte (le nom de la dameuse)
  function plaque(txt, l, h, fond, encre){ const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / l); const x = c.getContext('2d'); if(fond){ x.fillStyle = fond; x.fillRect(0, 0, c.width, c.height); } x.fillStyle = encre; x.textAlign = 'center'; x.textBaseline = 'middle'; let t = c.height * .8; x.font = `italic 800 ${t}px "Saira Condensed", Arial, sans-serif`; while(x.measureText(txt).width > 236 && t > 10){ t -= 2; x.font = `italic 800 ${t}px "Saira Condensed", Arial, sans-serif`; } x.fillText(txt, 128, c.height * .54); const m = new T3.CanvasTexture(c); m.anisotropy = 4; return new T3.Mesh(new T3.PlaneGeometry(l, h), new T3.MeshBasicMaterial({ map:m, transparent:true, polygonOffset:true, polygonOffsetFactor:-2 })); }
  function dameuse3D(M){
    const k = M.k, gr = new T3.Group(), corps = new T3.Group();
    const caisse = toon({ color:M.coul }), cab = toon({ color:M.cab }), toit = toon({ color:M.toit });
    const NOIR = 0x1B1F27, ACIER = 0x9AA3B1, GRIS = 0x3F4653, JAUNE = 0xF2B233, CHROME = 0xD9DEE6, MOU = 0x23272F;
    const PH = Math.PI / 2, clair = new T3.Color(M.coul).getHSL({}).l > .7, trait = clair ? 0x2C6FD6 : 0xF4F6F9;
    // les chenilles : la bande en caoutchouc, le barbotin, la roue tendeuse, les galets et leur balancier
    const chen = [];
    for(const s of [-1, 1]){
      const x = s * 1.95, xe = x + s * .56;
      chen.push({ f:'prof', d:[[[-2.3, .04], [2.3, .04], [2.66, .2], [2.79, .52], [2.66, .84], [2.3, 1], [-2.3, 1], [-2.66, .84], [-2.79, .52], [-2.66, .2]], 1.04, .03], c:NOIR, p:[x, 0, 0] });
      for(const z of [2.3, -2.3]){ chen.push({ f:'cyl', d:[.38, .38, 1.12, 16], c:GRIS, p:[x, .52, z], r:[0, 0, PH] }, { f:'cyl', d:[.2, .24, 1.2, 12], c:z > 0 ? JAUNE : M.coul, p:[x, .52, z], r:[0, 0, PH] }); for(let n = 0; n < 6; n++){ const a = n * 1.047; chen.push({ f:'cyl', d:[.045, .045, 1.16, 6], c:NOIR, p:[x, .52 + Math.sin(a) * .29, z + Math.cos(a) * .29], r:[0, 0, PH] }); } }
      for(let n = 0; n < 5; n++){ const z = -1.52 + n * .76; chen.push({ f:'cyl', d:[.3, .3, 1.12, 14], c:0x2F3540, p:[x, .36, z], r:[0, 0, PH] }, { f:'cyl', d:[.13, .16, 1.18, 10], c:CHROME, p:[x, .36, z], r:[0, 0, PH] }); }
      chen.push({ f:'boite', d:[.07, .13, 3.5], c:GRIS, p:[xe + s * .02, .4, 0] }, { f:'boite', d:[.09, .1, 4.1], c:M.coul, p:[xe, .74, 0] });
      // l'aile au-dessus de la chenille, avec ses rabats
      chen.push({ f:'prof', d:[[[-2.75, 1.14], [-2.5, 1.27], [2.25, 1.27], [2.78, 1.06], [2.8, 1.12], [2.3, 1.34], [-2.55, 1.34], [-2.8, 1.2]], 1.16, .02], c:0x525B6A, p:[x, 0, 0] });
      for(let n = 0; n < 7; n++) chen.push({ f:'boite', d:[1.0, .02, .1], c:0x3A414E, p:[x, 1.345, -2.2 + n * .7] });        // les bandes antidérapantes
      chen.push({ f:'boite', d:[.05, .06, 4.6], c:trait, p:[x + s * .57, 1.3, -.1] });
    }
    chen.push({ f:'prof', d:[[[-2.6, .62], [2.45, .62], [2.75, .95], [2.6, 1.3], [-2.6, 1.3]], 2.75, .06], c:0x2A2F39 });
    corps.add(objet(chen, .035));
    // le capot moteur, arrondi, avec ses grilles d'aération et ses attaches
    corps.add(objet([{ f:'prof', d:[[[-2.62, 1.22], [-2.7, 1.9], [-2.45, 2.22], [-.42, 2.36], [-.36, 1.22]], 2.78, .12] }], .045, caisse));
    const det = [];
    for(let n = 0; n < 5; n++) det.push({ f:'boite', d:[1.9, .055, .05], c:0x14171D, p:[0, 1.36 + n * .12, -2.72 - (n > 3 ? -.02 : 0)] });
    det.push({ f:'boite', d:[2.02, .7, .03], c:MOU, p:[0, 1.6, -2.68] });
    for(const s of [-1, 1]){ det.push({ f:'boite', d:[.03, .52, .95], c:MOU, p:[s * 1.395, 1.72, -1.95] }); for(let n = 0; n < 6; n++) det.push({ f:'boite', d:[.05, .045, .86], c:0x5A6270, p:[s * 1.4, 1.52 + n * .08, -1.95], r:[0, 0, s * .5] });
      det.push({ f:'boite', d:[.05, .1, .16], c:CHROME, p:[s * 1.4, 2.08, -.85] });
      // les échappements chromés, coudés vers l'arrière
      det.push({ f:'tube', d:[[[s * 1.12, 2.2, -.62], [s * 1.12, 3.1, -.62], [s * 1.12, 3.62, -.66], [s * 1.12, 3.86, -.9]], .095, 12], c:CHROME }, { f:'cyl', d:[.15, .15, .85, 12], c:0x4A515E, p:[s * 1.12, 2.75, -.62] }); }
    // les marches, les mains courantes, la caisse à outils, l'extincteur et la pelle à neige
    det.push({ f:'boite', d:[.62, .05, .34], c:ACIER, p:[1.72, 1.4, 1.35] }, { f:'boite', d:[.62, .05, .34], c:ACIER, p:[-1.72, 1.4, 1.35] });
    for(const s of [-1, 1]) det.push({ f:'tube', d:[[[s * 1.46, 1.75, -.12], [s * 1.62, 1.95, -.12], [s * 1.62, 2.85, -.08], [s * 1.46, 3.05, -.06]], .03, 12], c:JAUNE }, { f:'tube', d:[[[s * 1.46, 1.75, 2.42], [s * 1.6, 1.9, 2.44], [s * 1.58, 2.6, 2.36], [s * 1.42, 2.8, 2.3]], .03, 12], c:JAUNE });
    det.push({ f:'prof', d:[[[-.6, 0], [-.6, .34], [.5, .34], [.6, .22], [.6, 0]], .42, .03], c:0x5A6270, p:[1.88, 1.36, -1.2] }, { f:'boite', d:[.03, .06, .2], c:CHROME, p:[2.1, 1.56, -1.2] });
    det.push({ f:'cyl', d:[.1, .1, .44, 10], c:0xD83A2C, p:[-1.62, 1.62, -.62] }, { f:'cyl', d:[.04, .05, .1, 8], c:NOIR, p:[-1.62, 1.88, -.62] });
    det.push({ f:'cyl', d:[.03, .03, 1.2, 6], c:0xB98A52, p:[-1.86, 1.44, -1.5], r:[PH, 0, 0] }, { f:'prof', d:[[[0, 0], [.05, .06], [.42, .06], [.46, 0]], .36, .01], c:CHROME, p:[-1.86, 1.4, -2.5] });
    corps.add(objet(det, .02));
    // la cabine : le bas peint au nez fuyant, la bulle vitrée, les montants, le toit débordant
    corps.add(objet([{ f:'prof', d:[[[-.34, 1.22], [-.34, 2.1], [2.42, 2.04], [2.82, 1.72], [2.74, 1.22]], 2.86, .12] }], .045, cab));
    const mont = [], V0 = [[-.24, 2.06], [-.12, 3.24], [2.3, 3.28], [2.6, 2.02]];
    for(const s of [-1, 1]) for(const [a, b, e] of [[[-.24, 2.06], [-.12, 3.24], .13], [[1.02, 2.04], [1.02, 3.26], .1], [[2.6, 2.02], [2.3, 3.28], .12]]){ const l = Math.hypot(b[0] - a[0], b[1] - a[1]), an = Math.atan2(b[0] - a[0], b[1] - a[1]); mont.push({ f:'boite', d:[.11, l + .05, e], p:[s * 1.32, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2], r:[an, 0, 0] }); }
    corps.add(objet(mont, .02, cab));
    corps.add(objet([{ f:'prof', d:[[[-.46, 3.24], [-.4, 3.42], [2.3, 3.5], [2.78, 3.36], [2.74, 3.22], [2.2, 3.26]], 2.98, .08] }], .04, toit));
    const vitre = new T3.MeshToonMaterial({ gradientMap:DEGRADE, color:0x3E78B4, transparent:true, opacity:.42, depthWrite:false });
    const bulle = new T3.Mesh(geom('prof', [V0, 2.6, .05]), vitre); corps.add(bulle);
    // l'intérieur : le siège, le conducteur, l'écran de bord allumé, le joystick ; dehors, les essuie-glaces et les rétroviseurs
    const dedans = [
      { f:'prof', d:[[[-.1, 0], [-.24, .95], [-.08, .98], [.1, .18], [.55, .16], [.55, 0]], .62, .04], c:0x2A2F39, p:[.35, 2.02, .55] },
      { f:'boite', d:[.52, .55, .32], c:0x2C4C8C, p:[.35, 2.52, .78] }, { f:'boule2', d:[.19], c:0xE8B48A, p:[.35, 2.96, .84] }, { f:'boule2', d:[.215], c:0xC7281F, s:[1, .72, 1], p:[.35, 3.05, .82] }, { f:'boule2', d:[.06], c:0xF4F6F9, p:[.35, 3.22, .82] },
      { f:'boite', d:[.11, .11, .5], c:0x2C4C8C, p:[.64, 2.5, 1.05] }, { f:'boite', d:[.11, .11, .5], c:0x2C4C8C, p:[.06, 2.5, 1.05] }, { f:'cyl', d:[.025, .03, .28, 6], c:NOIR, p:[.06, 2.46, 1.32] }, { f:'cyl', d:[.2, .2, .04, 16], c:NOIR, p:[.45, 2.42, 1.62], r:[1.15, 0, 0] },
      { f:'prof', d:[[[-.2, 0], [-.25, .3], [.3, .22], [.35, 0]], 2.3, .04], c:0x20252E, p:[0, 2.04, 2.1] } ];
    for(const [x, a] of [[-.55, .5], [.5, .5]]) dedans.push({ f:'boite', d:[.028, .95, .03], c:0x0D1015, p:[x, 2.55, 2.53], r:[-.23, 0, a] });
    for(const s of [-1, 1]) dedans.push({ f:'tube', d:[[[s * 1.4, 2.95, 2.36], [s * 1.7, 3.0, 2.5], [s * 1.82, 2.85, 2.52]], .025, 8], c:MOU }, { f:'prof', d:[[[-.04, 0], [-.06, .5], [.02, .54], [.05, 0]], .3, .02], c:MOU, p:[s * 1.86, 2.36, 2.52] });
    corps.add(objet(dedans, .015));
    const lueur = c => new T3.MeshBasicMaterial({ color:c }), blanc = lueur(0xFFF6D2), pose = (g, m, x, y, z, rx = 0, ry = 0) => { const o = new T3.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); corps.add(o); return o; };
    pose(new T3.PlaneGeometry(.36, .24), lueur(0x67D2FF), -.35, 2.45, 2.02, -.25, Math.PI);                   // l'écran de bord
    // les phares : une rampe ronde sur le toit, deux projecteurs dans le nez, deux derrière ; les feux rouges
    const rampe = [{ f:'cyl', d:[.035, .035, 2.5, 6], c:MOU, p:[0, 3.52, 2.5], r:[0, 0, PH] }];
    for(let n = 0; n < 6; n++) rampe.push({ f:'cyl', d:[.17, .13, .2, 14], c:MOU, p:[-1.1 + n * .44, 3.64, 2.5], r:[PH, 0, 0] });
    for(const s of [-1, 1]) rampe.push({ f:'cyl', d:[.2, .16, .16, 14], c:MOU, p:[s * .95, 1.72, 2.78], r:[PH - .25, 0, 0] }, { f:'cyl', d:[.15, .12, .18, 12], c:MOU, p:[s * .85, 3.6, -.35], r:[-PH - .35, 0, 0] }, { f:'cyl', d:[.02, .012, 1.3, 5], c:NOIR, p:[s * 1.3, 4.1, -.2], r:[-.12, 0, 0] });
    corps.add(objet(rampe, .02));
    for(let n = 0; n < 6; n++) pose(new T3.CircleGeometry(.14, 16), blanc, -1.1 + n * .44, 3.64, 2.61);
    for(const s of [-1, 1]){ pose(new T3.CircleGeometry(.165, 16), blanc, s * .95, 1.74, 2.87, -.25); pose(new T3.CircleGeometry(.12, 14), lueur(0xFFEFC4), s * .85, 3.56, -.45, .35, Math.PI); pose(new T3.BoxGeometry(.34, .13, .05), lueur(0xE8362C), s * 1.12, 2.0, -2.74); pose(new T3.BoxGeometry(.05, .1, .2), lueur(0xFFA02A), s * 1.46, 1.86, 2.3); }
    // le nom de la machine sur les flancs du capot, sur le nez et derrière
    const nom = M.court || M.n; for(const s of [-1, 1]){ const q = plaque(nom, 1.15, .42, '', new T3.Color(M.cab).getHSL({}).l > .7 ? '#1F56B0' : '#FFFFFF'); q.position.set(s * 1.445, 1.66, .62); q.rotation.y = s * PH; corps.add(q); }
    { const q = plaque(nom, 1.05, .32, '', new T3.Color(M.cab).getHSL({}).l > .7 ? '#1F56B0' : '#FFFFFF'); q.position.set(0, 1.86, 2.72); q.rotation.x = -.88; corps.add(q); }
    // le gyrophare
    gyroMat = lueur(0xFFB020); const gyro = new T3.Group(); gyro.position.set(-.95, 3.62, 1.2); corps.add(objet([{ f:'cyl', d:[.2, .24, .1, 14], c:MOU, p:[-.95, 3.5, 1.2] }], .015));
    gyro.add(new T3.Mesh(new T3.CylinderGeometry(.17, .2, .3, 14), new T3.MeshBasicMaterial({ color:0xFF9A20, transparent:true, opacity:.5 }))); const miroir = new T3.Mesh(new T3.BoxGeometry(.28, .2, .05), gyroMat); gyro.add(miroir); corps.add(gyro);
    corps.scale.setScalar(k); gr.add(corps);
    // les crampons des chenilles : des barrettes d'aluminium qui font le tour de la bande, à la vitesse de la chenille
    const NC = 30, crampons = new T3.InstancedMesh(new T3.BoxGeometry(1.18, .11, .13), toon({ color:0xB9C1CD }), 2 * NC);
    crampons.frustumCulled = false; corps.add(crampons);

    /* Le treuil : une tourelle sur une couronne dentée, deux flasques peints, le tambour et son câble, le guide-câble, le moteur hydraulique
       et ses flexibles, la flèche en caisson soutenue par un vérin, une double poulie au bout (repère de la tourelle : +z vers la flèche) */
    const bras = new T3.Group(); bras.position.set(0, 2.34 * k, -1.42 * k); const tr = new T3.Group(); tr.scale.setScalar(k); bras.add(tr);
    const LB = 2.95, HB = 1.22, P0 = [.3, .72], af = Math.atan2(HB - P0[1], LB - P0[0]), lf = Math.hypot(LB - P0[0], HB - P0[1]), sur = (u, dy = 0, x = 0) => [x, P0[1] + (HB - P0[1]) * u + dy, P0[0] + (LB - P0[0]) * u];
    const base = [{ f:'cyl', d:[.86, .86, .1, 28], c:0x59616E, p:[0, .06, 0] }, { f:'cyl', d:[.7, .74, .14, 24], c:GRIS, p:[0, .16, 0] }];
    for(let n = 0; n < 28; n++){ const a = n / 28 * 6.2832; base.push({ f:'boite', d:[.07, .09, .09], c:0x7E8794, p:[Math.sin(a) * .87, .06, Math.cos(a) * .87], r:[0, a, 0] }); }
    base.push({ f:'prof', d:[[[-.78, .2], [-.78, .3], [.62, .3], [.72, .2]], 1.34, .03], c:0x2F3540 });
    const flanc = [[-.7, .26], [-.78, .62], [-.48, 1.06], [.12, 1.14], [.5, .92], [.62, .5], [.56, .26]];
    for(const x of [-.62, .62]) base.push({ f:'prof', d:[flanc, .09, .02], c:M.coul, p:[x, 0, 0] });
    for(const s of [-1, 1]){ base.push({ f:'cyl', d:[.2, .2, .03, 18], c:0x2A2F39, p:[s * .68, .66, -.05], r:[0, 0, PH] }, { f:'cyl', d:[.1, .1, .07, 12], c:JAUNE, p:[s * .7, .66, -.05], r:[0, 0, PH] }); for(let n = 0; n < 6; n++){ const a = n * 1.047; base.push({ f:'cyl', d:[.022, .022, .05, 6], c:CHROME, p:[s * .7, .66 + Math.sin(a) * .15, -.05 + Math.cos(a) * .15], r:[0, 0, PH] }); } }
    // le contrepoids rayé jaune et noir, le capot du tambour
    base.push({ f:'boite', d:[1.18, .34, .24], c:JAUNE, p:[0, .5, -.8] }); for(let n = 0; n < 4; n++) base.push({ f:'boite', d:[.13, .4, .02], c:0x1B1F27, p:[-.45 + n * .3, .5, -.925], r:[0, 0, .6] });
    base.push({ f:'prof', d:[[[-.62, .98], [-.4, 1.14], [.1, 1.2], [.1, 1.14], [-.36, 1.08], [-.56, .93]], 1.16, .01], c:M.coul });
    // le moteur hydraulique et ses flexibles
    base.push({ f:'cyl', d:[.19, .19, .34, 14], c:0x2A2F39, p:[.9, .66, -.05], r:[0, 0, PH] }, { f:'cyl', d:[.12, .12, .16, 12], c:0x6B7380, p:[1.12, .66, -.05], r:[0, 0, PH] });
    for(const d of [0, .12]) base.push({ f:'tube', d:[[[.98, .82, -.12 + d], [1.0, 1.02, -.3 + d], [.72, .92, -.72], [.4, .42, -.72 - d]], .032, 16], c:0x14171D });
    // le guide-câble : deux barres et ses galets
    for(const y of [.5, .8]) base.push({ f:'cyl', d:[.03, .03, 1.16, 8], c:CHROME, p:[0, y, .44], r:[0, 0, PH] });
    base.push({ f:'boite', d:[.16, .42, .1], c:JAUNE, p:[0, .65, .46] });
    // la flèche : deux longerons qui s'affinent, percés, reliés par des entretoises ; le bout rayé
    for(const x of [-.19, .19]){ base.push({ f:'prof', d:[[[P0[0] - .25, P0[1] - .16], [P0[0] - .2, P0[1] + .2], [LB * .5, P0[1] + (HB - P0[1]) * .5 + .17], [LB + .05, HB + .09], [LB + .05, HB - .09], [LB * .5, P0[1] + (HB - P0[1]) * .5 - .13]], .065, .012], c:M.coul, p:[x, 0, 0] });
      for(let n = 0; n < 5; n++){ const q = sur(.14 + n * .15, .02, x); base.push({ f:'cyl', d:[.085 - n * .008, .085 - n * .008, .08, 14], c:0x1B1F27, p:q, r:[0, 0, PH] }); }
      for(let n = 0; n < 4; n++){ const q = sur(.86 + n * .04, 0, x); base.push({ f:'boite', d:[.075, .19, .045], c:n % 2 ? 0x1B1F27 : JAUNE, p:q, r:[-af + .5, 0, 0] }); } }
    for(let n = 0; n < 6; n++){ const q = sur(.1 + n * .15, n % 2 ? .1 : -.08); base.push({ f:'cyl', d:[.028, .028, .4, 8], c:0x6B7380, p:q, r:[0, 0, PH] }); }
    // le vérin qui soutient la flèche
    { const a = [0, .3, .62], b = sur(.42, -.12), dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz), r0 = Math.atan2(dz, dy); base.push({ f:'cyl', d:[.085, .085, l * .6, 12], c:0x2A2F39, p:[0, a[1] + dy * .3, a[2] + dz * .3], r:[r0, 0, 0] }, { f:'cyl', d:[.045, .045, l * .5, 10], c:CHROME, p:[0, a[1] + dy * .75, a[2] + dz * .75], r:[r0, 0, 0] }); }
    // le câble le long de la flèche, le petit projecteur de travail, et la chape de la poulie
    base.push({ f:'tube', d:[[[0, .92, .02], [0, .8, .44], sur(.5, .2), [0, HB + .2, LB - .05]], .026, 20], c:0xC6CDD8 });
    base.push({ f:'cyl', d:[.1, .08, .14, 12], c:MOU, p:[0, 1.27, .16], r:[PH - .2, 0, 0] });
    for(const x of [-.12, .12]) base.push({ f:'prof', d:[[[-.24, -.16], [-.2, .2], [.12, .3], [.28, .06], [.18, -.2]], .045, .01], c:JAUNE, p:[x, HB, LB + .04] });
    base.push({ f:'boite', d:[.03, .4, .03], c:MOU, p:[.2, HB + .4, LB - .2] });
    tr.add(objet(base, .02));
    const feu = new T3.Mesh(new T3.SphereGeometry(.06, 10, 8), lueur(0xFF8A20)); feu.position.set(.2, HB + .62, LB - .2); tr.add(feu);
    const pl = new T3.Mesh(new T3.CircleGeometry(.085, 14), lueur(0xFFF3C8)); pl.position.set(0, 1.28, .235); pl.rotation.x = -.2; tr.add(pl);
    // le tambour : il tourne quand le câble s'enroule ou se déroule (des repères jaunes pour le voir tourner)
    const tb = [{ f:'cyl', d:[.25, .25, 1.06, 18], c:0x5C6470, r:[0, 0, PH] }]; for(let n = 0; n < 13; n++) tb.push({ f:'tore', d:[.285, .036, 20], c:n % 2 ? 0xB4BCC9 : 0x98A1AF, p:[-.44 + n * .0735, 0, 0], r:[0, PH, 0] });
    for(const s of [-1, 1]){ tb.push({ f:'cyl', d:[.42, .42, .05, 22], c:GRIS, p:[s * .5, 0, 0], r:[0, 0, PH] }); for(let n = 0; n < 4; n++){ const a = n * PH; tb.push({ f:'boite', d:[.06, .1, .1], c:JAUNE, p:[s * .5, Math.sin(a) * .37, Math.cos(a) * .37], r:[-a, 0, 0] }); } }
    const tambour = objet(tb, .015); tambour.position.set(0, .66, -.05); tr.add(tambour);
    const poulie = objet([{ f:'cyl', d:[.2, .2, .05, 18], c:0x59616E, p:[-.05, 0, 0], r:[0, 0, PH] }, { f:'cyl', d:[.2, .2, .05, 18], c:0x59616E, p:[.05, 0, 0], r:[0, 0, PH] }, { f:'cyl', d:[.15, .15, .12, 16], c:CHROME, r:[0, 0, PH] }, { f:'boite', d:[.125, .05, .36], c:JAUNE }], .012);
    poulie.position.set(0, HB, LB + .04); tr.add(poulie);
    const boutCable = new T3.Object3D(); boutCable.position.set(0, HB - .06, LB + .24); tr.add(boutCable);
    bras.rotation.y = Math.PI; gr.add(bras);

    // la lame, devant (largeur réelle) : un vrai profil creux, ses ailes qui se referment, ses nervures, son cadre et ses vérins
    const lame = new T3.Group(), aile = Math.min(.9, M.lame * .15), Lc = M.lame - 2 * aile, bl = M.av - 2.6 * k, creux = [[.2, 0], [.05, .22], [-.02, .52], [.03, .84], [.22, 1.12], [.12, 1.16], [-.09, .86], [-.14, .52], [-.07, .2], [.08, 0]];
    const pal = [{ f:'prof', d:[creux, Lc, .012], c:0xBCC4D0 }, { f:'boite', d:[Lc, .1, .1], c:JAUNE, p:[0, .05, .16] }, { f:'boite', d:[Lc, .07, .16], c:M.coul, p:[0, 1.17, .14] }];
    for(const s of [-1, 1]){ pal.push({ f:'prof', d:[creux, aile * 1.05, .012], c:0xAAB3C1, p:[s * (Lc / 2 + aile * .47), 0, .22], r:[0, -s * .5, 0] }, { f:'cyl', d:[.07, .07, 1.1, 10], c:GRIS, p:[s * Lc / 2, .56, -.04] }, { f:'boite', d:[.05, .55, .05], c:0xFF7A1A, p:[s * (M.lame / 2 - .06), 1.42, .42] }); }
    for(const u of [-.42, -.25, -.08, .08, .25, .42]) pal.push({ f:'prof', d:[[[-.08, .06], [-.3, .4], [-.3, .72], [-.06, 1.04], [-.14, .52]], .07, .01], c:0x7E8794, p:[u * Lc, 0, 0] });
    for(const s of [-1, 1]) pal.push({ f:'boite', d:[.2, .22, bl + .2], c:GRIS, p:[s * 1.02 * k, .5, -bl / 2 - .1] }, { f:'cyl', d:[.1, .1, bl * .62, 12], c:0x2A2F39, p:[s * .5 * k, 1.14, -bl * .66], r:[PH - .3, 0, 0] }, { f:'cyl', d:[.055, .055, bl * .62, 10], c:CHROME, p:[s * .5 * k, .94, -bl * .28], r:[PH - .3, 0, 0] }, { f:'tube', d:[[[s * .5 * k, 1.3, -bl * .9], [s * .7 * k, 1.5, -bl * .6], [s * .62 * k, 1.12, -bl * .25]], .03, 12], c:0x14171D });
    pal.push({ f:'boite', d:[2.2 * k, .2, .2], c:GRIS, p:[0, .5, -.38] });
    lame.add(objet(pal, .025)); lame.position.z = M.av; gr.add(lame);
    const neigeMat = toon({ color:0xEEF4FC });
    const bourrelet = new T3.Group(); const bm = new T3.Mesh(new T3.SphereGeometry(1, 18, 12), neigeMat), bc = new T3.Mesh(new T3.SphereGeometry(1.035, 18, 12), CONTOUR_NEIGE);
    bourrelet.add(bm, bc); bourrelet.visible = false; gr.add(bourrelet);
    // la fraise, derrière (largeur réelle) : deux corps articulés sous leur capot, le rotor à dents, les volets et le peigne en caoutchouc
    const F = M.fraise, yf = 2.9 * k, fr = [], demi = F / 2 - .05;
    for(const s of [-1, 1]){ const x = s * (demi / 2 + .05); fr.push({ f:'prof', d:[[[-.02, .18], [-.06, .66], [-.34, 1.0], [-.86, 1.02], [-1.22, .72], [-1.36, .34], [-1.28, .32], [-1.14, .62], [-.82, .9], [-.36, .88], [-.16, .6], [-.12, .18]], demi, .015], c:0x515A69, p:[x, 0, 0] });
      for(let n = 0; n < 5; n++) fr.push({ f:'prof', d:[[[-.04, .68], [-.33, 1.05], [-.87, 1.07], [-1.26, .74], [-1.2, .72], [-.85, 1.0], [-.35, .98]], .05, .008], c:0x6B7585, p:[x - demi / 2 + demi * (n + .5) / 5, 0, 0] });
      fr.push({ f:'prof', d:[[[.02, .1], [-.02, .8], [-.36, 1.08], [-.9, 1.1], [-1.4, .7], [-1.5, .12]], .06, .015], c:M.coul, p:[s * (F / 2), 0, 0] }, { f:'boite', d:[.03, .12, .22], c:0xE8362C, p:[s * (F / 2 + .04), .82, -1.0] });
      fr.push({ f:'boite', d:[demi * .94, .05, .1], c:JAUNE, p:[x, 1.08, -.6] }); }
    const np = Math.round(F / .42); for(let n = 0; n < np; n++){ const l = F / np; fr.push({ f:'prof', d:[[[0, .3], [-.42, .13], [-.72, .05], [-.72, .01], [-.4, .07], [0, .22]], l - .035, .008], c:n % 2 ? 0x262B34 : 0x2F3540, p:[-F / 2 + l * (n + .5), 0, -1.28] }); }
    fr.push({ f:'boite', d:[.34 * k, .24, yf - 2.2 * k + .3], c:GRIS, p:[.6 * k, .72, (yf - 2.2 * k) / 2] }, { f:'boite', d:[.34 * k, .24, yf - 2.2 * k + .3], c:GRIS, p:[-.6 * k, .72, (yf - 2.2 * k) / 2] }, { f:'cyl', d:[.09, .09, .7, 10], c:CHROME, p:[0, 1.1, .3], r:[PH - .5, 0, 0] }, { f:'cyl', d:[.17, .17, .32, 12], c:0x2A2F39, p:[0, .62, -.3], r:[0, 0, PH] });
    for(const s of [-1, 1]) fr.push({ f:'tube', d:[[[s * .3, 1.35, .6], [s * .55, 1.5, .1], [s * .5, 1.12, -.35]], .035, 12], c:0x14171D });
    const fraise = objet(fr, .022); fraise.position.z = -yf; gr.add(fraise);
    const dents = [{ f:'cyl', d:[.13, .13, F - .2, 10], c:0x6B7380, r:[0, 0, PH] }]; { const nd = Math.round(F / .2); for(let n = 0; n < nd; n++){ const a = n * 1.05; dents.push({ f:'boite', d:[.06, .15, .05], c:CHROME, p:[-F / 2 + .15 + n * (F - .3) / (nd - 1), Math.sin(a) * .2, Math.cos(a) * .2], r:[-a + PH, 0, 0] }); } }
    const rouleau = objet(dents, .01); rouleau.position.set(0, .32, -.66); fraise.add(rouleau);
    // une lueur de lune sur la machine, pour qu'on la voie bien dans la nuit
    const lune = new T3.PointLight(0xCFDCFF, .72, 15, 1.2); lune.position.set(2.5 * k, 7.5 * k, -4.5 * k); gr.add(lune); const lune2 = new T3.PointLight(0xE9EEFF, .42, 13, 1.3); lune2.position.set(-4 * k, 5 * k, 5 * k); gr.add(lune2);
    // les phares éclairent la piste devant, les projecteurs arrière la fraise
    phareAv = new T3.SpotLight(0xFFE7B5, 2.6, 75, .62, .55, 1); phareAv.position.set(0, 3.4 * k, 2.4 * k); gr.add(phareAv);
    const cibleAv = new T3.Object3D(); cibleAv.position.set(0, 0, 26); gr.add(cibleAv); phareAv.target = cibleAv;
    phareAr = new T3.SpotLight(0xFFF1D6, .95, 26, 1, .7, 1); phareAr.position.set(0, 3.4 * k, -1.8 * k); gr.add(phareAr);
    const cibleAr = new T3.Object3D(); cibleAr.position.set(0, 0, -9); gr.add(cibleAr); phareAr.target = cibleAr;
    return { gr, bras, lame, bourrelet, fraise, rouleau, miroir, crampons, NC, chenilles:[0, 0], tambour, poulie, feu, boutCable, tension:0, lCable:null, M, tilt:{ x:0, z:0 }, hauteur:0 };
  }
  // un crampon à la distance s le long de la chenille (le tour : dessus, l'avant arrondi, dessous, l'arrière arrondi)
  const CH = { L:4.6, R:.5, y:.52 }, TOUR = 2 * CH.L + 2 * Math.PI * CH.R;
  function surChenille(s){
    s = ((s % TOUR) + TOUR) % TOUR; const h = CH.L / 2;
    if(s < CH.L) return [-h + s, CH.y + CH.R, 0];                                               // dessus, vers l'avant
    s -= CH.L; if(s < Math.PI * CH.R){ const a = s / CH.R; return [h + Math.sin(a) * CH.R, CH.y + Math.cos(a) * CH.R, a]; }
    s -= Math.PI * CH.R; if(s < CH.L) return [h - s, CH.y - CH.R, Math.PI];                    // dessous, vers l'arrière
    s -= CH.L; const a = Math.PI + s / CH.R; return [-h + Math.sin(a) * CH.R, CH.y + Math.cos(a) * CH.R, a];
  }
  const _m4 = () => new T3.Matrix4(), _q = () => new T3.Quaternion();
  function majCrampons(d){
    const m = _m4(), q = _q(), e = new T3.Euler(), v = new T3.Vector3(), sc = new T3.Vector3(1, 1, 1);
    let i = 0;
    for(const [c, s] of [[0, -1], [1, 1]]) for(let n = 0; n < d.NC; n++){
      const [z, y, a] = surChenille(d.chenilles[c] + n * TOUR / d.NC);
      e.set(a, 0, 0); q.setFromEuler(e); v.set(s * 1.95, y, z); m.compose(v, q, sc); d.crampons.setMatrixAt(i++, m);
    }
    d.crampons.instanceMatrix.needsUpdate = true;
  }

  /* ---------- La neige qui vole : un peu sous les chenilles, le débord de la lame, les flocons ---------- */
  let flocon = null;
  function texFlocon(){
    if(flocon) return flocon;
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(240,246,255,.85)'); g.addColorStop(1, 'rgba(240,246,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32); flocon = new T3.CanvasTexture(c); return flocon;
  }
  function nuage(n, taille, couleur){
    const g = new T3.BufferGeometry(), pos = new Float32Array(n * 3).fill(-9999);
    g.setAttribute('position', new T3.BufferAttribute(pos, 3));
    const pts = new T3.Points(g, new T3.PointsMaterial({ map:texFlocon(), size:taille, color:couleur, transparent:true, depthWrite:false, sizeAttenuation:true }));
    pts.frustumCulled = false;
    return { pts, pos, v:new Float32Array(n * 3), vie:new Float32Array(n), n, i:0 };
  }
  function emettre(N, x, y, z, vx, vy, vz, vie){ const i = N.i; N.i = (N.i + 1) % N.n; N.pos.set([x, y, z], i * 3); N.v.set([vx, vy, vz], i * 3); N.vie[i] = vie; }
  function bouger(N, dt, g, frein){
    for(let i = 0; i < N.n; i++){
      if(N.vie[i] <= 0) continue;
      N.vie[i] -= dt; const j = i * 3;
      if(N.vie[i] <= 0){ N.pos[j + 1] = -9999; continue; }
      N.v[j + 1] -= g * dt; const f = Math.max(0, 1 - frein * dt); N.v[j] *= f; N.v[j + 2] *= f;
      N.pos[j] += N.v[j] * dt; N.pos[j + 1] += N.v[j + 1] * dt; N.pos[j + 2] += N.v[j + 2] * dt;
    }
    N.pts.geometry.attributes.position.needsUpdate = true;
  }
  let projections = null, chute = null;
  function neigeQuiVole(){
    projections = nuage(1400, .55, 0xF2F7FF); scene.add(projections.pts);
    // les flocons qui tombent autour de la caméra (on les voit surtout dans les phares)
    chute = nuage(700, .16, 0xFFFFFF); chute.pts.material.opacity = .85; scene.add(chute.pts);
    for(let i = 0; i < chute.n; i++){ chute.pos.set([(Math.random() - .5) * 60, Math.random() * 30, (Math.random() - .5) * 60], i * 3); chute.vie[i] = 1; }
  }
  /* ---------- Chaque image ---------- */
  let tTex = 0, tRel = 0;
  const _v = () => new T3.Vector3();
  function rendu(P, dt, o){
    if(!ok || !scene || !T) return;
    const t = performance.now() / 1000, M = P.M, k = M.k;
    // la neige : le relief près de la dameuse, l'image un peu moins souvent
    tRel -= dt; if(tRel <= 0){ tRel = .12; if(P.lame || P.vidage > 0 || o.forceRelief) majRelief(P.x + Math.sin(P.a) * M.av, P.y - Math.cos(P.a) * M.av, M.lame / 2 + 8); }
    tTex -= dt; if(tTex <= 0){ tTex = (P.fraise || P.lame || o.radar) ? .3 : .8; peindreTexture(o, P); }
    // la dameuse posée sur la neige, penchée comme la pente
    const ux = Math.sin(P.a), uy = -Math.cos(P.a), L = 2.6 * k, Lg = 1.9 * k;
    const hf = hauteur(P.x + ux * L, P.y + uy * L), hb = hauteur(P.x - ux * L, P.y - uy * L);
    const hl = hauteur(P.x - Math.cos(P.a) * Lg, P.y - Math.sin(P.a) * Lg), hr = hauteur(P.x + Math.cos(P.a) * Lg, P.y + Math.sin(P.a) * Lg);
    const pitch = Math.atan2(hf - hb, 2 * L), roll = Math.atan2(hl - hr, 2 * Lg), s = Math.min(1, dt * 8);
    dam.tilt.x += (-pitch - dam.tilt.x) * s; dam.tilt.z += (roll - dam.tilt.z) * s;
    dam.hauteur += ((hf + hb + hl + hr) / 4 - dam.hauteur) * (dam.init ? 1 : Math.min(1, dt * 12)); dam.init = false;
    dam.gr.position.set(P.x, dam.hauteur - .05 + (P.secousse > 0 ? (Math.random() - .5) * .3 * P.secousse : 0), P.y);
    dam.gr.rotation.set(dam.tilt.x, Math.PI - P.a, dam.tilt.z, 'YXZ');
    // les outils : la lame baissée ou levée, le bourrelet de neige, la fraise et sa gerbe, le bras du treuil
    const basse = P.lame || P.vidage > 0;
    dam.lame.position.y += ((P.lame ? 0 : P.vidage > 0 ? .4 : .9) - dam.lame.position.y) * Math.min(1, dt * 5);
    const f = Math.min(1, P.charge / M.cap);
    dam.bourrelet.visible = P.charge > 20 && basse;
    if(dam.bourrelet.visible){ const larg = M.lame / 2 * Math.min(1, .5 + f * .8), prof = .5 + 1.6 * f; dam.bourrelet.scale.set(larg, .35 + .9 * f, prof); dam.bourrelet.position.set(0, dam.lame.position.y + .1, M.av + .3 + prof * .7); }
    dam.fraise.position.y += ((P.fraise ? 0 : .55) - dam.fraise.position.y) * Math.min(1, dt * 5);
    // les chenilles : chacune avance à sa vitesse (en virage, l'extérieure va plus vite)
    const da = dam.aPrec == null ? 0 : ((P.a - dam.aPrec + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; dam.aPrec = P.a;
    const w = dt > 0 ? da / dt : 0;
    dam.chenilles[0] += (P.v - w * 1.95 * k) * dt / k; dam.chenilles[1] += (P.v + w * 1.95 * k) * dt / k;
    majCrampons(dam);
    // la neige qui vole : en repère du monde
    const loc = (x, y, z) => new T3.Vector3(x, y, z).applyMatrix4(dam.gr.matrixWorld);
    dam.gr.updateMatrixWorld();
    const fx = Math.sin(P.a), fz = -Math.cos(P.a), vit = Math.abs(P.v);
    dam.rouleau.rotation.x += (P.fraise ? 11 : 0) * dt;                    // le rotor de la fraise tourne (sans gerbe de neige derrière, v262 : on voit la machine et le velours)
    if(vit > 1.2){                                                         // les chenilles soulèvent la neige derrière elles
      const n = P.v < 0 ? Math.min(4, Math.ceil(dt * vit * 6)) : 0, sens = Math.sign(P.v);     // seulement en marche arrière, devant : jamais du côté de la fraise
      for(let i = 0; i < n; i++) for(const sx of [-1.95, 1.95]){ const p = loc(sx * k + (Math.random() - .5) * k, .15, 2.7 * k);
        emettre(projections, p.x, p.y, p.z, -fx * sens * vit * .25 + (Math.random() - .5), .8 + Math.random() * 1.5, -fz * sens * vit * .25 + (Math.random() - .5), .4 + Math.random() * .3); }
    }
    if(dam.bourrelet.visible && vit > .5){                                // la neige déborde aux bouts de la lame
      const n = Math.min(6, Math.ceil(dt * 30));
      for(let i = 0; i < n; i++){ const sx = Math.random() < .5 ? -1 : 1, p = loc(sx * M.lame / 2, .6 + Math.random() * .6, M.av + .4), lx = Math.cos(P.a) * sx, lz = Math.sin(P.a) * sx;
        emettre(projections, p.x, p.y, p.z, -lx * (1 + Math.random()) + fx * vit * .5, .6 + Math.random(), -lz * (1 + Math.random()) + fz * vit * .5, .5 + Math.random() * .4); }
    }
    bouger(projections, dt, 7, 1.2);
    // les flocons qui tombent : un cube de neige autour de la caméra, qui se recopie quand on avance
    for(let i = 0; i < chute.n; i++){
      const j = i * 3; chute.pos[j + 1] -= (1.1 + (i % 7) * .08) * dt; chute.pos[j] += Math.sin(t * .8 + i) * .3 * dt;
      const ox = chute.pos[j] - camCtl.x, oz = chute.pos[j + 2] - camCtl.z;
      if(ox > 30) chute.pos[j] -= 60; else if(ox < -30) chute.pos[j] += 60;
      if(oz > 30) chute.pos[j + 2] -= 60; else if(oz < -30) chute.pos[j + 2] += 60;
      if(chute.pos[j + 1] < camCtl.y - 18) chute.pos[j + 1] += 30;
    }
    chute.pts.geometry.attributes.position.needsUpdate = true;
    // le treuil : la tourelle pivote (sans à-coup) vers l'ancrage
    let db = -o.angleTreuil(P) - dam.bras.rotation.y; while(db > Math.PI) db -= 2 * Math.PI; while(db < -Math.PI) db += 2 * Math.PI;
    dam.bras.rotation.y += db * Math.min(1, dt * (P.treuil ? 5 : 2.5));
    // le câble : de la poulie à l'anneau de l'ancre ; tendu quand la dameuse tire, il pend et touche la neige quand elle s'arrête
    if(P.treuil){
      dam.gr.updateMatrixWorld();
      const a = dam.boutCable.getWorldPosition(new T3.Vector3()), an = P.treuil, b = new T3.Vector3(an.x, hauteur(an.x, an.y) + 2.3, an.y);
      const lg = a.distanceTo(b), tire = vit > .3 && !(P.v < 0);
      dam.tension += ((tire ? 1 : .25) - dam.tension) * Math.min(1, dt * (tire ? 3 : 1.2));
      // le tambour et la poulie tournent quand le câble s'enroule ou se déroule
      if(dam.lCable != null){ const dl = lg - dam.lCable; dam.tambour.rotation.x += dl / (.29 * k); dam.poulie.rotation.x -= dl / (.22 * k); }
      dam.lCable = lg;
      const fl = lg * (.004 + .03 * (1 - dam.tension)), vib = dam.tension > .7 ? vit * .012 : 0, q = new T3.Quaternion(), Y = new T3.Vector3(0, 1, 0), mtx = new T3.Matrix4(), un = new T3.Vector3(1, 1, 1);
      const pts = [];
      let sol = -1;
      for(let i = 0; i <= NCABLE; i++){
        const u = i / NCABLE, p = a.clone().lerp(b, u);
        p.y -= 4 * fl * u * (1 - u) - Math.sin(t * 31 + u * 9) * vib * Math.sin(Math.PI * u);
        const hs = hauteur(p.x, p.z) + .07; if(p.y < hs){ p.y = hs; if(sol < 0) sol = i; }
        pts.push(p);
      }
      for(let i = 0; i < NCABLE; i++){
        const d = pts[i + 1].clone().sub(pts[i]), l = d.length();
        q.setFromUnitVectors(Y, d.divideScalar(l || 1)); mtx.compose(pts[i], q, un.set(1, l, 1)); cable.setMatrixAt(i, mtx);
      }
      cable.instanceMatrix.needsUpdate = true; cable.visible = true;
      // là où le câble frotte la neige, il la soulève
      if(sol >= 0 && vit > .4 && Math.random() < dt * 14){ const p = pts[sol]; emettre(projections, p.x, p.y, p.z, (Math.random() - .5) * 1.2, .6 + Math.random(), (Math.random() - .5) * 1.2, .5); }
    } else { cable.visible = false; dam.lCable = null; dam.tension = 0; }
    // les balises des ancres : orange (clignote) si le câble y est accroché, verte si elle est à portée
    const portee = !P.treuil && o.ancreProche ? o.ancreProche(P) : null;
    for(const bl of balises) bl.m.color.setHex(P.treuil === bl.an ? (Math.sin(t * 9) > 0 ? 0xFF9A2A : 0x6A3A10) : portee === bl.an ? (Math.sin(t * 5) > 0 ? 0x7CFF6A : 0x2A5A24) : 0x3A4048);
    // les lumières qui clignotent
    dam.feu.material.color.setHex(P.treuil ? (Math.sin(t * 10) > 0 ? 0xFF8A20 : 0x4A2408) : 0x4A2A12);              // le feu au bout de la flèche clignote quand le câble est accroché
    dam.miroir.parent.rotation.y = t * 7;                                  // le gyrophare tourne
    gyroMat.color.setHex(Math.cos(t * 7) > -.3 ? 0xFFB020 : 0xA66A10);
    for(const l of lampes) l.m.color.setHex(Math.sin(t * 3 + l.ph) > 0 ? 0x7CFFB2 : 0x1F5A3E);
    // la caméra : derrière la dameuse, tournée et levée à la demande
    let d = (Math.PI - P.a) - camCtl.cap; while(d > Math.PI) d -= 2 * Math.PI; while(d < -Math.PI) d += 2 * Math.PI;
    camCtl.cap += camCtl.init ? d : d * Math.min(1, dt * 2.2);
    camCtl.yaw += (o.cam.dx || 0) * dt * 1.6; camCtl.pitch = clamp(camCtl.pitch + (o.cam.dy || 0) * dt * .9, .08, 1.35);
    const az = camCtl.cap + Math.PI + camCtl.yaw, dist = camCtl.dist * (.95 + .35 * camCtl.pitch);
    // (le garage juste derrière devient transparent, plus bas)
    const dd = dist;
    const cx = P.x + Math.sin(az) * Math.cos(camCtl.pitch) * dd, cz = P.y + Math.cos(az) * Math.cos(camCtl.pitch) * dd;
    let cy = dam.hauteur + 2 + Math.sin(camCtl.pitch) * dist;
    cy = Math.max(cy, hauteur(cx, cz) + 1.8);
    if(camCtl.init){ camCtl.x = cx; camCtl.y = cy; camCtl.z = cz; camCtl.init = false; }
    const sc = Math.min(1, dt * 6); camCtl.x += (cx - camCtl.x) * sc; camCtl.y += (cy - camCtl.y) * sc; camCtl.z += (cz - camCtl.z) * sc;
    camCtl.y = Math.max(camCtl.y, hauteur(camCtl.x, camCtl.z) + 1.2);
    // le garage s'efface quand la caméra est dedans, ou quand il se trouve entre elle et la dameuse
    let cache = false; const ga = T.garage; for(let i = 0; i <= 8 && !cache; i++){ const k = i / 8 * .82, X = camCtl.x + (P.x - camCtl.x) * k, Z = camCtl.z + (P.y - camCtl.z) * k; cache = X > ga.x - 1 && X < ga.x + ga.w + 1 && Z > ga.y - 1 && Z < ga.y + ga.h + 1; }
    for(const o of garageVue) o.visible = !cache;
    garageMats.forEach((m, i) => { const but = !cache ? 1 : i ? .03 : .16; m.opacity += (but - m.opacity) * Math.min(1, dt * 8); const tr = m.opacity < .99; if(tr !== m.transparent){ m.transparent = tr; m.needsUpdate = true; } m.depthWrite = !tr; });   // (needsUpdate : sinon la matière reste dessinée opaque)
    cam.position.set(camCtl.x, camCtl.y, camCtl.z);
    cam.lookAt(P.x + ux * 3, dam.hauteur + 1.6, P.y + uy * 3);
    if(panorama) window.ALT_PANORAMA.suivre(panorama, cam);
    R.render(scene, cam);
  }
  // la caméra ne rentre pas dans le garage : au-dessus de lui, elle passe par-dessus le toit
  function toitGarage(x, z){
    const ga = T.garage, m = 2.5;
    if(x < ga.x - m || x > ga.x + ga.w + m || z < ga.y - m || z > ga.y + ga.h + m) return -1e9;
    return hauteur(ga.x + ga.w / 2, ga.y + ga.h / 2) + 8.5;
  }
  // un point du monde (x, y de la vue du dessus, hauteur au-dessus de la neige) sur l'écran
  function ecran(x, y, dh, w, h){
    if(!ok || !T) return null;
    const v = new T3.Vector3(x, hauteur(x, y) + dh, y).project(cam);
    if(v.z > 1) return null;
    return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h];
  }
  function recentrer(){ camCtl.yaw = 0; camCtl.pitch = .42; }
  function zoom(f){ camCtl.dist = clamp(camCtl.dist * f, 8, 40); }

  return { init, taille, get info(){ return R && R.info.render; }, nouvellePiste, rendu, ecran, recentrer, zoom, majRelief, get ok(){ return ok; }, camCtl };
})();
