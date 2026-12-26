/* Rock Altitude : le manche en 3D (Three.js), style dessin animé (ombrage en tons, contours noirs).
   Le manche file vers le joueur : les notes partent du fond (z négatif) et arrivent sur la ligne des boutons (z = 0)
   au moment où il faut les jouer. Derrière, la scène de concert (les images sont peintes dans scene.js) : ciel et montagnes, poutre et projecteurs, enceintes, public. */
window.ROCK_MANCHE = (() => {
  'use strict';
  let T3 = null, R = null, scene = null, cam = null, ok = false;
  let DEG = null, CONT = null, L = 4, LONG = 30, VIT = 15, voies = [], frettes = [], pool = [], queues = [], etincelles = [], rails = [], spots = [];
  let TEX = null, planche = null, incrust = [], cordes = [], foule = [], hps = [], fondCiel = null, points = null, poutre = null, ptPos = null, ptCol = null, brume = [], tScene = 0;
  const COUL3 = [0x2ECC40, 0xFF4136, 0xFFDC00], COUL4 = [0x2ECC40, 0xFF4136, 0xFFDC00, 0x2F86E8];
  const COULS = [0xFF4FD8, 0x4FC3FF, 0xFFD24F, 0x7CFF6B, 0xFF7A4F, 0xA98BFF]; let CV = null;
  let COUL = COUL4, LARG = 1.05;
  const toon = o => new T3.MeshToonMaterial(Object.assign({ gradientMap:DEG }, o));
  const xVoie = v => (v - (L - 1) / 2) * LARG;

  function init(canvas){
    if(ok) return true;
    try{
      T3 = window.THREE; if(!T3) return false;
      R = new T3.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
      R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
      const d = new Uint8Array([80, 80, 80, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
      DEG = new T3.DataTexture(d, 3, 1, T3.RGBAFormat); DEG.minFilter = DEG.magFilter = T3.NearestFilter; DEG.needsUpdate = true;
      CONT = new T3.MeshBasicMaterial({ color:0x05060A, side:T3.BackSide });
      cam = new T3.PerspectiveCamera(55, 1, .1, 400); CV = new T3.Color();
      ok = true;
    }catch(e){ ok = false; }
    return ok;
  }
  // reserve : la hauteur (px) des boutons en bas ; l'image du manche remonte d'autant
  function taille(w, h, reserve = 0){
    if(!ok) return; R.setSize(w, h, false); cam.aspect = w / h;
    // en portrait, la caméra recule pour voir tout le manche ; en paysage, elle se rapproche
    // la caméra recule juste assez pour que toute la largeur du manche tienne dans l'écran
    const portrait = w < h; cam.fov = portrait ? 60 : 50;
    const demi = (L * LARG) / 2 + .55, hf = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    const d = Math.max(portrait ? 5.5 : 4.6, demi / Math.tan(hf / 2) * 1.05);
    cam.position.set(0, d * (portrait ? .62 : .55), d * (portrait ? .78 : .82)); cam.lookAt(0, 0, -d * (portrait ? 1.25 : 1.5));
    if(reserve > 0) cam.setViewOffset(w, h, 0, reserve, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix(); caler();
  }
  // la poutre des projecteurs et le ciel se placent selon l'écran : la poutre juste sous les compteurs, l'horizon à la hauteur du bout du manche
  function caler(){
    if(!scene || !poutre) return; cam.updateMatrixWorld(); const a = (y, z) => { const d = new T3.Vector3(0, y, .5).unproject(cam).sub(cam.position); return cam.position.y + d.y / d.z * (z - cam.position.z); };
    poutre.position.y = a(cam.aspect < 1 ? .7 : .72, -24); const b = new T3.Vector3(0, 0, -LONG).project(cam).y; fondCiel.position.y = a(b + .015, -92) + 65.6 * (.5 - .19);
    // en hauteur, le ciel remplit l'écran jusqu'en haut
    const h = a(1, -92) - fondCiel.position.y; fondCiel.scale.setScalar(1); if(h > 32.6){ const k = Math.min(1.7, (h + 32.8 - 65.6 * .19 + 13) / 65.6 + .02); fondCiel.scale.set(k, k, 1); fondCiel.position.y += 65.6 * (k - 1) * (.5 - .19); }
  }
  // où est la ligne des boutons sur l'écran (pour placer les boutons tactiles juste dessous)
  function ecranVoies(w, h){
    if(!ok) return null;
    return voies.map((_, v) => { const p = new T3.Vector3(xVoie(v), 0, 0).project(cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h]; });
  }

  /* ---------- La scène ---------- */
  // les textures sont peintes une fois, et gardées d'un morceau à l'autre
  function textures(){
    if(TEX) return TEX; const D = window.ROCK_SCENE, t = (c, rx, ry) => { const x = new T3.CanvasTexture(c); if(rx){ x.wrapS = x.wrapT = T3.RepeatWrapping; x.repeat.set(rx, ry || 1); } x.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy()); return x; };
    TEX = { ciel:t(D.ciel(), 1.6), bois:t(D.bois(), 1, 5), frette:t(D.metal('#D8DCE8', '#9AA2B6', '#4A5066')), mesure:t(D.metal('#FFE9A8', '#D9A53A', '#6A4310')), rond:t(D.rond()), faisceau:t(D.faisceau()), anneau:t(D.anneau()), flamme:[0, 1, 2, 3].map(() => t(D.flamme(), .25, 1)), foule:[1, 2, 3].map(k => t(D.public(k), 2, 1)), enceinte:t(D.enceinte()), treillis:t(D.treillis(), 14, 1) };
    TEX.ciel.wrapS = T3.MirroredRepeatWrapping; TEX.ciel.wrapT = T3.ClampToEdgeWrapping; TEX.ciel.offset.x = -.2;
    return TEX;
  }
  function vider(){ if(!scene) return; scene.traverse(o => { if(o.geometry) o.geometry.dispose(); for(const m of [].concat(o.material || [])) if(m !== CONT) m.dispose(); }); }
  const lum = (map, color, opacity = 1) => new T3.MeshBasicMaterial({ map, color, opacity, transparent:true, depthWrite:false, blending:T3.AdditiveBlending, side:T3.DoubleSide, fog:false });
  function preparer(nbVoies, vue){
    vider(); const X = textures();
    L = nbVoies; COUL = L === 3 ? COUL3 : COUL4; LARG = L === 3 ? 1.25 : 1.05; VIT = LONG / vue; tScene = 0;
    scene = new T3.Scene();
    scene.background = new T3.Color(0x261242);
    scene.fog = new T3.Fog(0x2E1650, 17, 38);
    scene.add(new T3.HemisphereLight(0xD9CCFF, 0x3A1F4A, .72));
    const soleil = new T3.DirectionalLight(0xFFFFFF, .6); soleil.position.set(-.5, 1, .55); scene.add(soleil);
    const W = L * LARG + .5, add = (g, m, x, y, z) => { const o = new T3.Mesh(g, m); o.position.set(x, y, z); scene.add(o); return o; };
    // le ciel et les montagnes
    fondCiel = add(new T3.PlaneGeometry(210, 65.6), new T3.MeshBasicMaterial({ map:X.ciel, fog:false }), 0, 0, -92);
    // le manche : bois, bords, cordes
    planche = X.bois; planche.repeat.set(1, 5);
    add(new T3.BoxGeometry(W, .2, LONG + 6), [0, 1, 2, 3, 4, 5].map(k => new T3.MeshBasicMaterial(k === 2 ? { map:planche } : { color:0x1A0F12 })), 0, -.12, -LONG / 2 + 2);
    add(new T3.BoxGeometry(W + .5, .26, LONG + 6.08), CONT, 0, -.17, -LONG / 2 + 2);
    rails = [];
    for(const s of [-1, 1]){
      add(new T3.BoxGeometry(.24, .2, LONG + 6), toon({ color:0x4A4E60 }), s * (W / 2 + .06), -.03, -LONG / 2 + 2);
      rails.push(add(new T3.BoxGeometry(.09, .1, LONG + 6), new T3.MeshBasicMaterial({ color:0xBFC6D6, fog:false }), s * (W / 2 + .04), .08, -LONG / 2 + 2));
      const l = add(new T3.PlaneGeometry(1.5, LONG + 8), lum(X.rond, 0xBFC6D6, .5), s * (W / 2 + .04), .05, -LONG / 2 + 2); l.rotation.x = -Math.PI / 2; rails.push(l);
    }
    for(let v = 1; v < L; v++) add(new T3.BoxGeometry(.025, .02, LONG + 6), new T3.MeshBasicMaterial({ color:0x8A6E62, transparent:true, opacity:.6 }), xVoie(v) - LARG / 2, -.01, -LONG / 2 + 2);
    cordes = []; for(let v = 0; v < L; v++){ const o = add(new T3.BoxGeometry(.05, .03, LONG + 6), new T3.MeshBasicMaterial({ color:0xB9BED0 }), xVoie(v), .015, -LONG / 2 + 2); cordes.push({ o, vib:0 }); }
    // les frettes (une par temps), qui défilent, et les incrustations de nacre au milieu des mesures
    frettes = []; incrust = [];
    const gF = new T3.BoxGeometry(W, .05, .1);
    for(let k = 0; k < 40; k++){ const f = add(gF, new T3.MeshBasicMaterial({ map:X.frette }), 0, 0, 0); f.visible = false; frettes.push(f); }
    const gI = new T3.CylinderGeometry(.17, .17, .012, 4); for(let k = 0; k < 12; k++){ const f = add(gI, new T3.MeshBasicMaterial({ color:0xE9DFF2, transparent:true, opacity:.75 }), 0, 0, 0); f.scale.z = 1.7; f.visible = false; incrust.push(f); }
    // la ligne des boutons : un socle de chrome, un anneau de couleur, un cœur qui s'allume
    voies = [];
    for(let v = 0; v < L; v++){
      const gr = new T3.Group(); gr.position.set(xVoie(v), .02, 0);
      const cyl = (a, b, h, m, y) => { const o = new T3.Mesh(new T3.CylinderGeometry(a, b, h, 32), m); o.position.y = y; gr.add(o); return o; };
      cyl(.56, .58, .14, CONT, -.02); cyl(.51, .54, .15, toon({ color:0xC9CEDC }), .0); cyl(.455, .455, .17, CONT, .0); const an = cyl(.43, .43, .2, toon({ color:COUL[v] }), .0); cyl(.31, .31, .21, CONT, .0);
      cyl(.29, .29, .22, toon({ color:0x23232B }), .0); const lu = cyl(.27, .27, .232, new T3.MeshBasicMaterial({ color:COUL[v], transparent:true, opacity:0 }), .0); scene.add(gr);
      const hal = add(new T3.PlaneGeometry(2.4, 2.4), lum(X.rond, COUL[v], 0), xVoie(v), .16, 0); hal.rotation.x = -Math.PI / 2;
      const ond = add(new T3.PlaneGeometry(1, 1), lum(X.anneau, 0xFFFFFF, 0), xVoie(v), .18, 0); ond.rotation.x = -Math.PI / 2;
      // la flamme d'une note réussie : le dessin change à chaque instant
      const tf = X.flamme[v]; const fl = add(new T3.PlaneGeometry(1.05, 1.7), lum(tf, 0xFFB347, 0), xVoie(v), .9, .05); fl.renderOrder = 3;
      const col = add(new T3.PlaneGeometry(.9, 5), lum(X.faisceau, COUL[v], 0), xVoie(v), 2.5, -.05); col.rotation.z = Math.PI;
      voies.push({ gr, lum:lu, anneau:an, fl, tf, hal, ond, col, appui:0, feu:0 });
    }
    // les notes : une pierre bombée sur son socle de chrome, avec son contour ; les notes étoile portent une étoile
    pool = []; queues = [];
    const dome = new T3.SphereGeometry(.375, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, .5, 1);
    const gSocle = new T3.CylinderGeometry(.4, .43, .1, 24), gCont = new T3.CylinderGeometry(.47, .5, .16, 24), gCont2 = new T3.SphereGeometry(.4, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2), gHaut = new T3.SphereGeometry(.2, 18, 5, 0, Math.PI * 2, 0, Math.PI / 2); gHaut.scale(1, .32, 1); gCont2.scale(1, .56, 1);
    const fe = new T3.Shape(); for(let i = 0; i < 10; i++){ const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .13 : .31; i ? fe.lineTo(Math.cos(a) * q, Math.sin(a) * q) : fe.moveTo(Math.cos(a) * q, Math.sin(a) * q); } const gEt = new T3.ExtrudeGeometry(fe, { depth:.05, bevelEnabled:false }); gEt.rotateX(-Math.PI / 2);
    const mSoc = toon({ color:0xD5DAE8 }), mHaut = new T3.MeshBasicMaterial({ color:0xFFFFFF }), mRef = new T3.MeshBasicMaterial({ color:0xFFFFFF, transparent:true, opacity:.85 }), gRef = new T3.CircleGeometry(.055, 10);
    for(let k = 0; k < 90; k++){
      const gr = new T3.Group(), mat = toon({ color:0xffffff }), pierre = new T3.Mesh(dome, mat), haut = new T3.Mesh(gHaut, mHaut), et = new T3.Mesh(gEt, mHaut), ref = new T3.Mesh(gRef, mRef);
      pierre.position.y = .06; haut.position.y = .215; et.position.y = .19; ref.position.set(-.19, .235, .1); ref.rotation.x = -1.05; ref.scale.set(1.5, .8, 1);
      gr.add(new T3.Mesh(gCont, CONT), new T3.Mesh(gSocle, mSoc), new T3.Mesh(gCont2, CONT), pierre, haut, et, ref); gr.visible = false; scene.add(gr); pool.push({ gr, mat, haut, et, libre:true });
      const q = new T3.Mesh(new T3.BoxGeometry(.2, .06, 1), new T3.MeshBasicMaterial({ color:0xffffff })); q.visible = false; scene.add(q); queues.push(q);
    }
    // les étincelles : des points lumineux
    etincelles = Array.from({ length:150 }, () => ({ x:0, y:-50, z:0, vie:0, d:1, vx:0, vy:0, vz:0, c:new T3.Color(1, 1, 1) })); ptPos = new Float32Array(450).fill(-50); ptCol = new Float32Array(450);
    const pg = new T3.BufferGeometry(); pg.setAttribute('position', new T3.BufferAttribute(ptPos, 3)); pg.setAttribute('color', new T3.BufferAttribute(ptCol, 3));
    points = new T3.Points(pg, new T3.PointsMaterial({ map:X.rond, size:.3, vertexColors:true, transparent:true, depthWrite:false, blending:T3.AdditiveBlending, fog:false })); points.frustumCulled = false; scene.add(points);
    decor(W, X, add); caler();
  }
  // la scène de concert, autour du manche
  function decor(W, X, add){
    // la poutre, ses deux pieds, les projecteurs et leurs faisceaux
    poutre = new T3.Group(); scene.add(poutre); const zp = -24, tr = (w, h, x, y, rot) => { const m = new T3.MeshBasicMaterial({ map:X.treillis, transparent:true, alphaTest:.4, fog:false }), o = new T3.Mesh(new T3.PlaneGeometry(w, h), m); o.position.set(x, y, zp); o.rotation.z = rot || 0; poutre.add(o); return o; };
    tr(34, 1.1, 0, .6); tr(34, 1.1, -12, -17, Math.PI / 2); tr(34, 1.1, 12, -17, Math.PI / 2);
    spots = []; const couls = COULS;
    for(let k = 0; k < 6; k++){ const x = -9.5 + k * 3.8, piv = new T3.Group(); piv.position.set(x, -.3, zp + .3); const f = new T3.Mesh(new T3.PlaneGeometry(4.6, 18), lum(X.faisceau, couls[k], .3)); const p = f.geometry.attributes.position; for(let i = 0; i < p.count; i++) if(p.getY(i) > 0) p.setX(i, p.getX(i) * .12); f.position.y = -9; piv.add(f); poutre.add(piv); const c = new T3.Mesh(new T3.BoxGeometry(.95, 1, .7), toon({ color:0x2A2A36 })); c.position.set(x, -.2, zp + .2); poutre.add(c); const l = new T3.Mesh(new T3.PlaneGeometry(3, 3), lum(X.rond, couls[k], .95)); l.position.set(x, -.5, zp + .8); poutre.add(l); spots.push({ m:piv, f, l, ph:k * 1.7, k }); }
    // les murs d'enceintes, de chaque côté
    hps = []; for(const s of [-1, 1]) for(const [dx, y, z, e] of [[2.2, .1, -6, 1], [2.2, 2.95, -6.1, .95], [4.7, .4, -9, 1.15], [4.7, 3.7, -9.1, 1.1]]){ const g = new T3.Group(), f = new T3.Mesh(new T3.BoxGeometry(1.9, 2.8, 1.2), [0, 1, 2, 3, 4, 5].map(k => k === 4 ? new T3.MeshBasicMaterial({ map:X.enceinte }) : toon({ color:0x1D1D26 }))), c = new T3.Mesh(new T3.BoxGeometry(2.02, 2.92, 1.3), CONT); g.add(c, f); g.position.set(s * (W / 2 + dx), y, z); g.rotation.y = -s * .22; g.scale.setScalar(e); scene.add(g); hps.push({ g, e }); }
    // le public : des rangées de silhouettes en contrebas, de part et d'autre du manche
    foule = []; for(let k = 0; k < 10; k++) for(const s of [-1, 1]){ const z = [2.6, 1.1, -.5, -2.2, -4.2, -6.6, -9.6, -13, -17, -21.5][k], l = 26, m = new T3.MeshBasicMaterial({ map:X.foule[(k + (s > 0 ? 1 : 0)) % 3], alphaTest:.5 }); m.color.setHSL(.76, .45, clamp01(.86 - k * .035)); const o = add(new T3.PlaneGeometry(l, 3.3), m, s * (W / 2 + 1.1 + l / 2), -1.7 - k * .02, z); foule.push({ o, y:-1.75, ph:(k * 1.3 + (s > 0 ? 2 : 0)) }); }
    add(new T3.PlaneGeometry(200, 60), new T3.MeshBasicMaterial({ color:0x140A28 }), 0, -3.3, -22).rotation.x = -Math.PI / 2;
    // la fumée de scène
    brume = []; for(let k = 0; k < 7; k++){ const o = add(new T3.PlaneGeometry(17, 6), lum(X.rond, k % 2 ? 0x8A5CE0 : 0xE05CB0, .16), -15 + k * 5, .6, -21 + (k % 3) * .7); brume.push({ o, x:-15 + k * 5, ph:k * 2.1 }); }
  }
  const clamp01 = v => Math.max(0, Math.min(1, v));

  /* ---------- Chaque image ----------
     t : le temps du morceau (s) ; notes : la partition ; etat : { appuis, mult, star, beat, t0beat, vie } */
  function rendu(t, notes, e, dt){
    if(!ok || !scene) return;
    // les frettes : une par temps
    let fi = 0, ii = 0; tScene += dt;
    const barre = (f, q, d) => { f.material.map = q ? TEX.frette : TEX.mesure; f.scale.set(1, q ? 1 : 1.7, q ? 1 : 1.5); if(q === 1 && ii < incrust.length){ const o = incrust[ii++]; o.visible = true; o.position.set(0, -.008, f.position.z - d * VIT / 2); } };
    planche.offset.y = (t * VIT / (LONG + 6) * planche.repeat.y) % 1;
    if(e.battements){      // une musique analysée : les barres suivent les vrais battements (le tempo peut varier un peu)
      const bt = e.battements; let lo = 0, hi = bt.length; while(lo < hi){ const m = (lo + hi) >> 1; if(bt[m] < t - .3) lo = m + 1; else hi = m; }
      for(let i = lo; i < bt.length && bt[i] <= t + LONG / VIT && fi < frettes.length; i++){ const f = frettes[fi++]; f.visible = true; f.position.set(0, .0, -(bt[i] - t) * VIT); barre(f, (((i - e.bar0) % 4) + 4) % 4, bt[i + 1] ? bt[i + 1] - bt[i] : e.beat); }
    } else {
      const ph = e.phase || 0, b0 = Math.ceil((t - .3 - ph) / e.beat), b1 = Math.floor((t + LONG / VIT - ph) / e.beat);
      for(let b = b0; b <= b1 && fi < frettes.length; b++){ const f = frettes[fi++]; f.visible = true; f.position.set(0, .0, -(b * e.beat + ph - t) * VIT); barre(f, ((b % 4) + 4) % 4, e.beat); }
    }
    for(; fi < frettes.length; fi++) frettes[fi].visible = false;
    for(; ii < incrust.length; ii++) incrust[ii].visible = false;
    // les notes visibles
    pool.forEach(p => { p.libre = true; p.gr.visible = false; }); queues.forEach(q => q.visible = false);
    let pi = 0, qi = 0;
    const tMax = t + LONG / VIT;
    for(let i = e.debut || 0; i < notes.length; i++){
      const n = notes[i]; if(n.t > tMax) break;
      const fin = n.t + n.long;
      if(fin < t - .4) continue;
      if(n.etat === 1 && !n.long) continue;            // réussie : elle a disparu
      const z = -(n.t - t) * VIT, x = xVoie(n.v), c = n.etoile ? 0xCDEBFF : COUL[n.v];
      // la queue d'une note longue
      if(n.long > 0 && n.etat !== 3){
        // une note glissée : la queue passe en biais sur la bande voisine au milieu de la note
        const D_GL = .1, x2 = n.gl != null ? xVoie(n.gl) : x;
        const bouts = n.gl != null ? [[n.t, n.tg - D_GL, x, x], [n.tg - D_GL, n.tg + D_GL, x, x2], [n.tg + D_GL, fin, x2, x2]] : [[n.t, fin, x, x]];
        for(const [ta, tb, xa, xb] of bouts){
          const t0 = n.etat === 1 ? Math.max(ta, Math.min(t, tb)) : ta; if(tb - t0 < 1e-3 || qi >= queues.length) continue;
          const q = queues[qi++], xd = xa + (xb - xa) * (t0 - ta) / (tb - ta), z0 = -(t0 - t) * VIT, z1 = -(tb - t) * VIT, dx = xb - xd, dz = z1 - z0;
          q.visible = true; q.scale.z = Math.hypot(dx, dz); q.rotation.y = Math.atan2(dx, dz); q.position.set((xd + xb) / 2, .06, (z0 + z1) / 2);
          q.material.color.setHex(n.etat === 2 || n.casse ? 0x555555 : n.tenue ? 0xFFFFFF : c); q.scale.x = n.tenue ? 1.6 + Math.sin(t * 40) * .3 : n.gl != null ? 1.5 : 1;
        }
      }
      if(n.etat === 1 || pi >= pool.length) continue;
      if(z > 1.5) continue;
      const p = pool[pi++]; p.libre = false; p.gr.visible = true; p.gr.position.set(x, .1, z);
      p.mat.color.setHex(n.etat === 2 ? 0x555555 : c); p.mat.emissive && p.mat.emissive.setHex(n.etoile ? 0x3A6A9A : 0x000000);
      p.haut.visible = !n.etoile; p.et.visible = !!n.etoile; if(n.etoile) p.et.rotation.y = t * 2;
    }
    // les boutons : allumés quand on appuie, une flamme quand la note est réussie
    voies.forEach((v, k) => {
      const ap = e.appuis[k]; v.appui += ((ap ? 1 : 0) - v.appui) * Math.min(1, dt * 20);
      v.lum.material.opacity = v.appui * .95; v.gr.position.y = .02 - v.appui * .07; v.hal.material.opacity = Math.min(1, v.appui * .5 + v.feu * .8);
      v.feu = Math.max(0, v.feu - dt * 2.3); const f = v.feu; v.fl.material.opacity = Math.min(1, f * 1.5); v.fl.scale.set(.75 + f * .4, .45 + f * .75, 1); v.fl.position.y = .12 + .85 * v.fl.scale.y; v.tf.offset.x = (Math.floor(tScene * 18 + k) % 4) * .25;
      v.fl.material.color.setHex(e.star ? 0x7FD0FF : f > .55 ? 0xFFC04A : 0xFF7A2E); v.col.material.opacity = f * .55; v.ond.material.opacity = f * .9; v.ond.scale.setScalar(1 + (1 - f) * 2.4); v.ond.material.color.setHex(e.star ? 0xBFE9FF : COUL[k]);
      const c = cordes[k]; c.vib = Math.max(0, c.vib - dt * 2.2); c.o.scale.x = 1 + c.vib * 2.4 * Math.abs(Math.sin(tScene * 70)); c.o.material.color.setHex(0xB9BED0); if(c.vib > .02) c.o.material.color.lerp(CV.setHex(COUL[k]), Math.min(1, c.vib * 1.3));
    });
    // les étincelles
    etincelles.forEach((s, k) => { if(s.vie > 0){ s.vie -= dt; s.vy -= 9 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; } const q = Math.max(0, s.vie / s.d); ptPos[k * 3] = s.x; ptPos[k * 3 + 1] = s.vie > 0 ? s.y : -50; ptPos[k * 3 + 2] = s.z; ptCol[k * 3] = s.c.r * q; ptCol[k * 3 + 1] = s.c.g * q; ptCol[k * 3 + 2] = s.c.b * q; });
    points.geometry.attributes.position.needsUpdate = points.geometry.attributes.color.needsUpdate = true;
    // les rails changent de couleur avec le multiplicateur ; le mode étoile met tout en bleu
    const cr = e.star ? 0x6FD0FF : [0xBFC6D6, 0xFFB347, 0x7CFF6B, 0xD07CFF][Math.min(3, e.mult - 1)];
    rails.forEach(r => r.material.color.setHex(cr));
    // au rythme : le public saute, les enceintes battent, les projecteurs balaient
    const pu = e.public ?? .5, pb = ((t - (e.phase || 0)) / e.beat) % 1, coup = Math.pow(1 - (pb < 0 ? pb + 1 : pb), 3);
    rails[1].material.opacity = rails[3].material.opacity = .32 + .1 * e.mult + coup * .16;
    for(const s of spots){ s.m.rotation.z = Math.sin(tScene * .8 + s.ph) * .42; s.f.material.opacity = (.13 + .2 * pu + coup * .1) * (e.star ? 1.35 : 1); s.f.material.color.setHex(e.star ? (s.k % 2 ? 0x7FD8FF : 0xFFFFFF) : COULS[s.k]); s.l.material.color.copy(s.f.material.color); s.l.scale.setScalar(.8 + coup * .4 + pu * .2); }
    for(const f of foule) f.o.position.y = f.y + Math.abs(Math.sin((t / e.beat) * Math.PI + (f.ph > 3 ? .5 : 0) * .6 + f.ph * .12)) * (.06 + .4 * pu) - (1 - pu) * .35;
    for(const h of hps) h.g.scale.setScalar(h.e * (1 + coup * .035));
    for(const b of brume){ b.o.position.x = b.x + Math.sin(tScene * .15 + b.ph) * 4; b.o.material.opacity = .11 + .05 * Math.sin(tScene * .4 + b.ph) + (e.star ? .06 : 0); }
    fondCiel.material.color.setHex(e.star ? 0x8FC4FF : 0xFFFFFF); scene.fog.color.setHex(e.star ? 0x16306A : 0x2E1650); scene.background.setHex(e.star ? 0x12265A : 0x261242);
    R.render(scene, cam);
  }
  function feu(v, fort = 1){
    const V = voies[v]; if(!V) return; V.feu = fort;
    if(cordes[v]) cordes[v].vib = 1; let n = 0; const nb = fort >= 1 ? 13 : 6;
    for(const s of etincelles){ if(s.vie > 0) continue; s.vie = s.d = .35 + Math.random() * .4; s.x = xVoie(v) + (Math.random() - .5) * .4; s.y = .25; s.z = (Math.random() - .5) * .3; s.vx = (Math.random() - .5) * 4.4; s.vy = 2 + Math.random() * 4; s.vz = (Math.random() - .3) * 2.6; s.c.setHex(Math.random() < .5 ? 0xFFE38A : COUL[v]); if(++n >= nb) break; }
  }
  return { get info(){ return R && R.info; }, init, taille, preparer, rendu, feu, ecranVoies, get ok(){ return ok; }, couleurs:() => COUL };
})();
