/* Flèche d'or : la scène 3D (Three.js). Le ciel, les montagnes, l'herbe, les arbres et la lumière viennent de commun/decor3d.js.
   L'archer est en (0, sol, 0) et tire vers -Z. La scène ne fait que dessiner : le jeu (arc/jeu.js) calcule le vol des flèches et les points.
   Trois décors : « pas de tir » (la cible des concours, une prairie d'alpage tondue), « forêt » (un poste du parcours en montagne :
   une pente, des sapins, un animal-cible) et « mobiles » (ballons, plateaux et cible qui glisse sur un rail). */
window.ARC_3D = (() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mixN = (a, b, k) => a + (b - a) * k;
  const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const D3 = window.DECOR_3D;
  let T3 = null, R = null, scene = null, cam = null, ok = false, MAT = null;
  let solF = () => 0, jetables = [], fleches = [], mobiles = [], drapeaux = [], temps = 0;
  const mat = o => { const m = new T3.MeshLambertMaterial(o); jetables.push(m); return m; };

  /* ---------- Les formes ---------- */
  function geom(f, d, e = 0){
    switch(f){
      case 'boite': return new T3.BoxGeometry(d[0] + 2 * e, d[1] + 2 * e, d[2] + 2 * e);
      case 'cyl': return new T3.CylinderGeometry(d[0] + e, d[1] + e, d[2] + 2 * e, d[3] || 14);
      case 'cone': return new T3.ConeGeometry(d[0] + e, d[1] + 2 * e, d[2] || 12);
      case 'boule': return new T3.IcosahedronGeometry(d[0] + e, d[1] ?? 3);
    }
  }
  function matrice(p){
    if(p.m) return p.m;
    const q = new T3.Quaternion().setFromEuler(new T3.Euler(...(p.r || [0, 0, 0]), 'YXZ'));
    return new T3.Matrix4().compose(new T3.Vector3(...(p.p || [0, 0, 0])), q, new T3.Vector3(...(p.s || [1, 1, 1])));
  }
  function fusion(pieces, e = 0){
    const pos = [], nor = [], col = [], c = new T3.Color();
    for(const p of pieces){
      let g = geom(p.f, p.d, e); g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(matrice(p));
      const a = g.attributes.position.array, n = g.attributes.normal.array; c.set(p.c ?? 0xffffff);
      for(let i = 0; i < a.length; i += 3){ pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
      g.dispose();
    }
    const out = new T3.BufferGeometry();
    out.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return out;
  }
  // un objet de pièces, avec son ombre
  function objet(pieces, o = {}){
    const g = fusion(pieces); jetables.push(g); const m = new T3.Mesh(g, MAT); m.castShadow = o.ombre !== false; m.receiveShadow = true;
    const gr = new T3.Group(); gr.add(m); return gr;
  }

  /* ---------- Démarrage ---------- */
  function init(canvas){
    if(ok) return true;
    try{
      T3 = window.THREE; if(!T3) return false;
      R = D3.rendu(canvas); MAT = new T3.MeshLambertMaterial({ vertexColors:true });
      cam = new T3.PerspectiveCamera(50, 1, .12, 2600);
      ok = true;
    }catch(e){ ok = false; }
    return ok;
  }
  let L = 1, H = 1;
  function taille(w, h){ if(!ok) return; L = w; H = h; D3.taille(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }

  /* ---------- Le décor ---------- */
  let ventScene = 2;
  function vider(moment = 'jour'){
    for(const g of jetables) g.dispose();
    jetables = []; fleches = []; mobiles = []; drapeaux = [];
    scene = D3.monde(moment); D3.ombresFixes();
  }
  // le terrain : une grille serrée près de l'archer, plus large au loin
  function terrain(X, z0, z1, nx, nz, couleur){
    const N = (nx + 1) * (nz + 1), pos = new Float32Array(N * 3), idx = [];
    for(let j = 0; j <= nz; j++) for(let i = 0; i <= nx; i++){
      const k = j * (nx + 1) + i, u = i / nx * 2 - 1, v = j / nz, x = Math.sign(u) * X * Math.pow(Math.abs(u), 1.7), z = z0 + (z1 - z0) * Math.pow(v, 1.5);
      pos[k * 3] = x; pos[k * 3 + 1] = solF(x, z); pos[k * 3 + 2] = z;
    }
    for(let j = 0; j < nz; j++) for(let i = 0; i < nx; i++){ const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); jetables.push(g);
    const m = new T3.Mesh(g, D3.herbeSol(couleur)); m.receiveShadow = true; scene.add(m);
  }
  const poser = l => l.map(a => ({ ...a, y:solF(a.x, a.z) - .08, sy:1 + ((a.r * 5.7) % 1) * .3 }));
  const arbres = l => D3.arbres(poser(l));
  const rochers = l => D3.rochers(l.map(a => ({ ...a, y:solF(a.x, a.z) - .12 * a.t })));
  // l'herbe : des touffes [x, y, z, hauteur] ; où : (hasard) → [x, z, hauteur] ou null
  function herbe(couleur, n, R0, ou, o = {}){ const l = []; for(let k = 0; k < n; k++){ const p = ou(R0); if(p) l.push([p[0], solF(p[0], p[1]) - .004, p[1], p[2]]); } if(l.length) D3.brins(couleur, l, o); }
  // un drapeau qui flotte dans le vent (au bout d'un mât)
  function drapeau(x, y, z, h, coul){
    scene.add(objet([{ f:'cyl', d:[.022, .03, h, 10], c:0xE8E4DA, p:[x, y + h / 2, z] }, { f:'boule', d:[.05, 2], c:0xE0B23C, p:[x, y + h + .03, z] }]));
    const g = new T3.PlaneGeometry(.7, .42, 14, 3); g.translate(.35, 0, 0); jetables.push(g);
    const m = new T3.Mesh(g, mat({ color:coul, side:T3.DoubleSide })); m.castShadow = true;
    m.position.set(x, y + h - .22, z); scene.add(m); drapeaux.push({ m, base:g.attributes.position.array.slice() });
  }
  // la face de cible (anneaux de 1 à 10, et le X)
  let texFace = null;
  function faceTexture(){
    if(texFace) return texFace;
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = 256;
    const coul = ['#FFFFFF', '#FFFFFF', '#1C1C20', '#1C1C20', '#2A9BE0', '#2A9BE0', '#E8322F', '#E8322F', '#FFD534', '#FFD534'];
    for(let k = 0; k < 10; k++){ const rr = r * (10 - k) / 10 - 1; x.beginPath(); x.arc(r, r, rr, 0, 7); x.fillStyle = coul[k]; x.fill(); x.lineWidth = 1.6; x.strokeStyle = k === 2 || k === 3 ? '#FFFFFF' : '#1C1C20'; x.stroke(); }
    x.beginPath(); x.arc(r, r, r / 20, 0, 7); x.lineWidth = 1.2; x.strokeStyle = '#1C1C20'; x.stroke();
    x.beginPath(); x.moveTo(r - 6, r); x.lineTo(r + 6, r); x.moveTo(r, r - 6); x.lineTo(r, r + 6); x.stroke();
    // le papier : un grain léger et quelques plis
    const R0 = alea(6); for(let k = 0; k < 2600; k++){ x.fillStyle = `rgba(${R0() < .5 ? '0,0,0' : '255,255,255'},${R0() * .05})`; x.fillRect(R0() * 512, R0() * 512, 2 + R0() * 3, 2); }
    texFace = new T3.CanvasTexture(c); texFace.encoding = T3.sRGBEncoding; texFace.anisotropy = 8; return texFace;
  }
  // la paille tressée de la butte
  let texPaille = null;
  function paille(){ if(texPaille) return texPaille; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R0 = alea(8); x.fillStyle = '#B98F48'; x.fillRect(0, 0, 256, 256);
    for(let j = 0; j < 9; j++){ const y = j * 28.5; const d = x.createLinearGradient(0, y, 0, y + 28.5); d.addColorStop(0, 'rgba(60,38,10,.55)'); d.addColorStop(.25, 'rgba(255,226,150,.25)'); d.addColorStop(.7, 'rgba(255,214,130,.1)'); d.addColorStop(1, 'rgba(60,38,10,.6)'); x.fillStyle = d; x.fillRect(0, y, 256, 28.5); }
    for(let k = 0; k < 2600; k++){ const v = R0(); x.strokeStyle = `rgba(${200 + v * 55},${150 + v * 75},${70 + v * 70},.55)`; x.lineWidth = .6 + R0(); const px = R0() * 256, py = R0() * 256, l = 12 + R0() * 26; x.beginPath(); x.moveTo(px, py); x.lineTo(px + l, py + (R0() - .5) * 7); x.stroke(); }
    for(let i = 0; i < 6; i++){ x.strokeStyle = 'rgba(110,40,30,.7)'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(20 + i * 43, 0); x.lineTo(20 + i * 43, 256); x.stroke(); }
    texPaille = new T3.CanvasTexture(c); texPaille.encoding = T3.sRGBEncoding; texPaille.anisotropy = 8; return texPaille; }
  // une cible de concours sur sa butte de paille : centre à 1,30 m du sol, face de diamètre D
  function cibleConcours(x, z, D, num){
    const y = solF(x, z), cy = y + 1.3, B = Math.max(1.3, D + .3), BO = 0x8A6238, BF = 0x6E4B29;
    const gb = new T3.BoxGeometry(B, B, .3); jetables.push(gb); const bu = new T3.Mesh(gb, mat({ map:paille() })); bu.position.set(x, cy, z + .06); bu.castShadow = bu.receiveShadow = true; scene.add(bu);
    const P = [{ f:'boite', d:[B + .16, .07, .34], c:BO, p:[x, cy + B / 2 + .035, z + .06] }, { f:'boite', d:[B + .16, .07, .34], c:BO, p:[x, cy - B / 2 - .035, z + .06] }];
    // le chevalet : deux montants devant, une béquille derrière, une traverse
    for(const s of [-1, 1]) P.push({ f:'boite', d:[.09, cy - y + B / 2 + .2, .07], c:BF, p:[x + s * (B / 2 + .05), y + (cy - y + B / 2 + .2) / 2, z - .02], r:[.05, 0, 0] }, { f:'boite', d:[.07, 2.3, .07], c:BF, p:[x + s * B * .34, y + 1.02, z - .55], r:[-.42, 0, 0] });
    P.push({ f:'boite', d:[B * .9, .08, .06], c:BF, p:[x, y + .42, z - .06] });
    scene.add(objet(P));
    const g = new T3.CircleGeometry(D / 2, 48); jetables.push(g);
    const m = new T3.Mesh(g, mat({ map:faceTexture(), polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6 })); m.position.set(x, cy, z + .231); m.receiveShadow = true; scene.add(m);
    // les quatre épingles
    const ep = []; for(const a of [.785, 2.356, 3.927, 5.498]) ep.push({ f:'boule', d:[.012, 1], c:0xE23B3B, p:[x + Math.cos(a) * D * .485, cy + Math.sin(a) * D * .485, z + .235] }); scene.add(objet(ep, { ombre:false }));
    if(num){
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const t = c.getContext('2d'); t.fillStyle = '#F7F1E2'; t.fillRect(0, 0, 256, 128); t.strokeStyle = '#7A5A34'; t.lineWidth = 10; t.strokeRect(5, 5, 246, 118); t.fillStyle = '#13233A'; t.font = '800 78px Arial'; t.textAlign = 'center'; t.fillText(num, 128, 92);
      const tx = new T3.CanvasTexture(c); tx.encoding = T3.sRGBEncoding; jetables.push(tx); const gp = new T3.PlaneGeometry(.54, .27); jetables.push(gp); const p = new T3.Mesh(gp, mat({ map:tx })); p.position.set(x, cy + B / 2 + .24, z + .1); scene.add(p);
      scene.add(objet([{ f:'boite', d:[.04, .3, .03], c:BF, p:[x, cy + B / 2 + .15, z + .07] }]));
    }
    D3.pieds([{ x, y:y + .015, z:z - .1, t:B * .75, r:0 }], .5);
    drapeau(x + B / 2 + .3, y, z, 3.4, 0xFFC93C);
    return { x, y:cy, z:z + .231, D };
  }

  /* ---------- Les animaux du parcours ----------
     taille : L (longueur du corps), H (hauteur du corps), pattes ; ils sont de profil, tournés vers sens (+1 vers +x) */
  const ANIMAUX = {
    marmotte:{ n:'Marmotte', L:.45, H:.3, p:.1, c:0x9B7550, v:0xD9B98A },
    lapin:{ n:'Lièvre', L:.42, H:.26, p:.12, c:0xA88C6C, v:0xEDE2D2, oreilles:true },
    renard:{ n:'Renard', L:.7, H:.32, p:.28, c:0xD9692E, v:0xF5EBDD, queue:true },
    chamois:{ n:'Chamois', L:1, H:.5, p:.55, c:0x8A6542, v:0xEFE6D6, cornes:'crochets' },
    sanglier:{ n:'Sanglier', L:1.05, H:.6, p:.3, c:0x4C3A2E, v:0x6A5544, defenses:true },
    bouquetin:{ n:'Bouquetin', L:1.15, H:.6, p:.55, c:0x8D7D68, v:0xD8CDBB, cornes:'grandes' },
    cerf:{ n:'Cerf', L:1.45, H:.72, p:.8, c:0x8E5C34, v:0xE8D3B0, cornes:'bois' },
    ours:{ n:'Ours', L:1.6, H:.95, p:.45, c:0x5A3C25, v:0x7A5638 },
  };
  function animal(type, x, z, sens){
    const A = ANIMAUX[type], y = solF(x, z), by = y + A.p + A.H / 2, s = sens, L = A.L, H = A.H, fonce = new T3.Color(A.c).multiplyScalar(.55).getHex(), P = [];
    const boule = (px, py, pz, a, b, c, coul, rz = 0) => P.push({ f:'boule', d:[1, 3], c:coul, p:[x + s * px, by + py, z + pz], s:[a, b, c], r:[0, 0, s * rz] });
    // un os entre deux points (patte, cou, corne) : r1 en haut, r2 en bas
    const os = (a, b, r1, r2, coul, n = 10) => { const v = new T3.Vector3(s * (b[0] - a[0]), b[1] - a[1], b[2] - a[2]), l = v.length(), q = new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0, -1, 0), v.normalize()); P.push({ f:'cyl', d:[r1, r2, l, n], c:coul, m:new T3.Matrix4().compose(new T3.Vector3(x + s * (a[0] + b[0]) / 2, by + (a[1] + b[1]) / 2, z + (a[2] + b[2]) / 2), q, new T3.Vector3(1, 1, 1)) }); };
    // le corps : le tronc, le poitrail, la croupe, le ventre plus clair
    boule(0, 0, 0, L * .5, H * .47, H * .4, A.c); boule(L * .27, H * .03, 0, L * .25, H * .47, H * .41, A.c); boule(-L * .28, H * .05, 0, L * .24, H * .46, H * .41, A.c); boule(L * .02, -H * .2, 0, L * .4, H * .3, H * .36, A.v);
    // le cou et la tête : le crâne, le museau, la truffe, les yeux
    const tx0 = L * .55, ty0 = H * .32; os([L * .32, H * .12, 0], [tx0 - H * .04, ty0, 0], H * .3, H * .24, A.c, 14); boule(tx0, ty0, 0, H * .3, H * .29, H * .25, A.c); boule(tx0 + H * .26, ty0 - H * .08, 0, H * .24, H * .15, H * .15, type === 'sanglier' ? A.c : A.v, -.12); boule(tx0 + H * .47, ty0 - H * .08, 0, H * .06, H * .06, H * .07, 0x1E1916);
    for(const dz of [-1, 1]){ boule(tx0 + H * .13, ty0 + H * .08, dz * H * .2, H * .045, H * .05, H * .035, 0x17120F); boule(tx0 + H * .145, ty0 + H * .1, dz * H * .232, H * .013, H * .013, H * .01, 0xFFFFFF); }
    // les pattes : la cuisse, le canon, le sabot ou la patte
    const bas = -A.p - H / 2; for(const dx of [-.31, .3]) for(const dz of [-1, 1]){ const ar = dx < 0, g0 = [dx * L, -H * .12, dz * H * .22], ge = [dx * L + (ar ? -.05 : .02) * L, mixN(-H * .3, bas, .45), dz * H * .2], pi = [dx * L + (ar ? .01 : 0) * L, bas + H * .05, dz * H * .2]; os(g0, ge, H * (ar ? .19 : .15), H * .085, A.c); os(ge, pi, H * .085, H * .06, A.c); boule(pi[0] + H * .03, bas + H * .045, dz * H * .2, H * .1, H * .055, H * .075, fonce); }
    if(A.oreilles) for(const dz of [-1, 1]) boule(tx0 - H * .08, ty0 + H * .5, dz * H * .1, H * .07, H * .34, H * .05, A.c, .15);
    else for(const dz of [-1, 1]) boule(tx0 - H * .06, ty0 + H * .28, dz * H * .19, H * .06, H * .13, H * .045, fonce, .1);
    if(A.queue){ boule(-L * .62, -H * .02, 0, L * .24, H * .17, H * .17, A.c, .45); boule(-L * .8, -H * .2, 0, L * .08, H * .11, H * .11, 0xFFFFFF, .45); } else boule(-L * .51, H * .12, 0, H * .09, H * .15, H * .07, fonce, -.4);
    if(A.defenses){ for(const dz of [-1, 1]) os([tx0 + H * .32, ty0 - H * .12, dz * H * .12], [tx0 + H * .4, ty0 + H * .05, dz * H * .15], H * .025, H * .008, 0xF2EBDD, 6); for(let k = 0; k < 9; k++) boule(-L * .3 + k * L * .085, H * .47, 0, H * .06, H * .1, H * .03, fonce, .4); }
    if(A.cornes === 'crochets') for(const dz of [-1, 1]){ os([tx0 - H * .02, ty0 + H * .22, dz * H * .09], [tx0 + H * .02, ty0 + H * .62, dz * H * .11], H * .035, H * .028, 0x1E1A16, 7); os([tx0 + H * .02, ty0 + H * .62, dz * H * .11], [tx0 - H * .1, ty0 + H * .64, dz * H * .12], H * .026, H * .008, 0x1E1A16, 7); }
    if(A.cornes === 'grandes') for(const dz of [-1, 1]){ let a = [tx0 - H * .02, ty0 + H * .22, dz * H * .1]; for(let k = 1; k <= 7; k++){ const u = k / 7, b = [tx0 - H * .02 - H * .95 * Math.sin(u * 1.5) * u, ty0 + H * .22 + H * .95 * Math.sin(u * 2.1), dz * (H * .1 + H * .14 * u)]; os(a, b, H * mixN(.085, .02, (k - 1) / 7), H * mixN(.085, .02, u), k % 2 ? 0x7A6A55 : 0x67583F, 8); a = b; } }
    if(A.cornes === 'bois') for(const dz of [-1, 1]){ const b0 = [tx0 - H * .04, ty0 + H * .22, dz * H * .1], b1 = [tx0 - H * .3, ty0 + H * .62, dz * H * .34], b2 = [tx0 - H * .2, ty0 + H * 1.1, dz * H * .44]; os(b0, b1, H * .045, H * .036, 0x7E6040, 7); os(b1, b2, H * .036, H * .018, 0x7E6040, 7); os([mixN(b0[0], b1[0], .3), mixN(b0[1], b1[1], .3), mixN(b0[2], b1[2], .3)], [tx0 + H * .22, ty0 + H * .52, dz * H * .24], H * .028, H * .009, 0x8A6B48, 6); os(b1, [tx0 + H * .06, ty0 + H * .86, dz * H * .4], H * .028, H * .009, 0x8A6B48, 6); os([mixN(b1[0], b2[0], .5), mixN(b1[1], b2[1], .5), mixN(b1[2], b2[2], .5)], [tx0 + H * .02, ty0 + H * 1.14, dz * H * .46], H * .024, H * .008, 0x8A6B48, 6); }
    scene.add(objet(P)); D3.pieds([{ x, y:y + .02, z, t:L * .72, r:0 }], .55);
    // la zone vitale, dessinée sur le flanc (pâle) : le 10 et le 8
    const c = document.createElement('canvas'); c.width = c.height = 128; const t = c.getContext('2d');
    t.strokeStyle = 'rgba(255,240,200,.85)'; t.lineWidth = 4; t.beginPath(); t.arc(64, 64, 60, 0, 7); t.stroke(); t.beginPath(); t.arc(64, 64, 30, 0, 7); t.stroke();
    const tx = new T3.CanvasTexture(c), mz = new T3.MeshBasicMaterial({ map:tx, transparent:true, depthWrite:false }); jetables.push(tx, mz);
    const r8 = A.H * .36, gz = new T3.PlaneGeometry(r8 * 2, r8 * 2); jetables.push(gz);
    const vx = x + s * A.L * .16, vy = by + A.H * .02, zz = new T3.Mesh(gz, mz); zz.position.set(vx, vy, z + A.H * .46); scene.add(zz);
    return { type, n:A.n, x, z, sens:s, by, A, vital:{ x:vx, y:vy, r10:A.H * .18, r8 }, corps:{ x, y:by, rx:A.L / 2, ry:A.H / 2 }, tete:{ x:x + s * A.L * .55, y:by + A.H * .32, r:A.H * .36 } };
  }

  /* ---------- Les trois décors ---------- */
  // la prairie : tondue en bandes au milieu (X : demi-largeur, pas : largeur d'une bande), avec des lignes blanches ; sauvage autour
  const PRAIRIE = (X, pas, fond, lignes) => `
    float trait(float d, float l){ float w = fwidth(d) + .002; return 1. - smoothstep(l, l + w, abs(d)); }
    vec3 sol(vec3 w){ vec3 t = taches(w.xz); float bo = max(abs(w.x), ${X.toFixed(1)} + (-w.z - ${fond.toFixed(1)}) * .5) + (t.x - .5) * 1.6;
      vec3 pre = mix(rgb(70., 112., 38.), rgb(136., 162., 66.), t.x); pre = mix(pre, rgb(168., 164., 88.), smoothstep(.5, .85, t.y) * .55); pre *= .8 + .4 * t.z;
      float s = sin(w.z * ${(Math.PI / pas).toFixed(4)}), b = smoothstep(-.12, .12, s); vec3 g = mix(rgb(74., 128., 40.), rgb(112., 164., 58.), b); g *= .84 + .32 * t.y; g = mix(g, rgb(140., 158., 74.), smoothstep(.6, .9, t.x) * .3);
      vec3 c = mix(g, pre, smoothstep(${(X - .7).toFixed(1)}, ${(X + .7).toFixed(1)}, bo));
      ${lignes} return c; }`;
  // une barrière en bois de chaque côté du couloir
  function barrieres(X, z0, z1){ const P = []; for(const s of [-1, 1]) for(let z = z0; z > z1; z -= 3){ const y = solF(s * X, z), y2 = solF(s * X, z - 3); P.push({ f:'cyl', d:[.055, .07, 1.05, 8], c:0x7B5B3B, p:[s * X, y + .5, z] }); for(const h of [.5, .86]) P.push({ f:'boite', d:[.045, .1, 3.04], c:h > .6 ? 0xA07B50 : 0x94704A, p:[s * (X - .05), (y + y2) / 2 + h, z - 1.5], r:[Math.atan2(y2 - y, 3), 0, 0] }); } scene.add(objet(P)); }
  const botte = (x, z, ry) => { const g = new T3.CylinderGeometry(.62, .62, 1.05, 26); jetables.push(g); const m = new T3.Mesh(g, mat({ map:paille() })); m.position.set(x, solF(x, z) + .6, z); m.rotation.set(Math.PI / 2, 0, ry); m.castShadow = m.receiveShadow = true; scene.add(m); D3.pieds([{ x, y:solF(x, z) + .02, z, t:.95, r:0 }], .5); };
  // l'herbe et les fleurs autour du couloir : hautes sur les bords, rases au milieu ; plus serrées près de l'archer et de la cible
  function pelouse(couleur, X, d, R0){
    herbe(couleur, 7500, R0, r => { const z = -2.6 - Math.pow(r(), 1.7) * 17, l = Math.min(X - .4, 1.5 - z * .55); return [(r() * 2 - 1) * l, z, .045 + r() * .035]; }, { sombre:.72, clair:1.3 });
    herbe(couleur, 4200, R0, r => [(r() * 2 - 1) * 4.6, -d + 7 - r() * 11, .045 + r() * .035], { sombre:.72, clair:1.3 });
    herbe(couleur, 5200, R0, r => { const s = r() < .5 ? -1 : 1, z = 2 - Math.pow(r(), 1.3) * (d + 24); return [s * (X + .35 + Math.pow(r(), 1.8) * 9), z, .16 + r() * .3]; }, { large:.011, etale:.09, ref:.3, sombre:.45, clair:1.4 });
    const F = []; for(let k = 0; k < 420; k++){ const s = R0() < .5 ? -1 : 1, x = s * (X + .5 + Math.pow(R0(), 1.5) * 8), z = 1 - Math.pow(R0(), 1.2) * (d + 12); F.push({ x, z, y:solF(x, z), t:.9 + R0() * .8, r:R0() }); } D3.fleurs(F);
  }
  // le pas de tir : une prairie tondue, des lignes de distance, la cible à d mètres
  function pasDeTir(d, D, opt = {}){
    vider(opt.moment || (d <= 18 ? 'matin' : d >= 70 ? 'soir' : 'jour'));
    solF = (x, z) => { const loin = Math.max(0, Math.abs(x) - 14); return Math.sin(x * .07 + z * .05) * .15 * Math.min(1, loin / 10) + loin * loin * .012 + (z < -d - 25 ? (-(z + d + 25)) * .08 : 0); };
    const couleur = PRAIRIE(14, 5, d + 11, `if(abs(w.x) < 13.6 && w.z < -5.){ float k = abs(fract(w.z / 10. + .5) - .5) * 10.; c = mix(c, vec3(.86), trait(k, .055) * .9); } if(abs(w.x) < 13.6){ c = mix(c, vec3(.9), trait(w.z + .6, .08)); }`);
    terrain(130, 32, -d - 230, 130, 170, couleur); D3.lumiere({ centre:[0, 0, -d / 2 + 2], portee:Math.max(22, d / 2 + 9) });
    D3.montagnes({ de:d + 130, bas:4, graine:5 + d % 7, ouverture:4.4 });
    const cible = cibleConcours(0, -d, D, opt.num || `${d} m`);
    for(const s of [-1, 1]) cibleConcours(s * 5.5, -d, D, null);       // les cibles voisines (décor)
    const R0 = alea(d * 7 + 3), liste = [];
    for(let k = 0; k < 110; k++){ const s = R0() < .5 ? -1 : 1; liste.push({ x:s * (19 + Math.pow(R0(), 1.3) * 82), z:16 - R0() * (d + 150), t:.85 + R0() * .75, r:R0(), f:R0() < .34 }); }
    for(let k = 0; k < 26; k++) liste.push({ x:(R0() - .5) * 74, z:-d - 24 - R0() * 46, t:.9 + R0() * .6, r:R0(), f:R0() < .4 });
    arbres(liste); pelouse(couleur, 14, d, R0); barrieres(14.6, 0, -d - 12);
    for(const [x, z, r] of [[-11, -d + 5, .3], [-9.6, -d + 5.6, -.2], [11.4, -d + 3, 1.1], [12.2, -7, .4]]) botte(x, z, r);
    filet(0, -d - 8); drapeau(-12, solF(-12, -d / 2), -d / 2, 4, 0xE23B3B); drapeau(12, solF(12, -d / 2), -d / 2, 4, 0xE23B3B);
    return { cible, oeil:1.62 + solF(0, 0) };
  }
  // le filet de sécurité derrière les cibles : des mailles vertes entre des poteaux
  function filet(x, z){
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = 'rgba(34,74,48,1)'; g.lineWidth = 5; g.beginPath(); for(const k of [0, 32, 64]){ g.moveTo(k, 0); g.lineTo(k, 64); g.moveTo(0, k); g.lineTo(64, k); } g.stroke();
    const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(130, 13); t.anisotropy = 8; const gf = new T3.PlaneGeometry(34, 3.4); jetables.push(t, gf);
    const y = solF(x, z), m = new T3.Mesh(gf, mat({ map:t, transparent:true, side:T3.DoubleSide, depthWrite:false })); m.position.set(x, y + 1.9, z); scene.add(m);
    const P = []; for(let k = -2; k <= 2; k++) P.push({ f:'cyl', d:[.05, .06, 3.9, 10], c:0x4A5560, p:[x + k * 8.5, solF(x + k * 8.5, z) + 1.9, z] }); P.push({ f:'cyl', d:[.018, .018, 34, 6], c:0x4A5560, p:[x, y + 3.62, z], r:[0, 0, Math.PI / 2] }); scene.add(objet(P));
  }
  // un poste du parcours : la pente (montée ou descente) jusqu'à l'animal, la forêt autour
  function poste(cfg){
    vider((cfg.seed || 1) % 3 ? 'matin' : 'jour');
    const d = cfg.d, pente = cfg.pente, R0 = alea(cfg.seed || 1), ph = [R0() * 6, R0() * 6], ax = cfg.dx;
    const bosse = (x, z) => Math.sin(x * .11 + ph[0]) * Math.sin(z * .09 + ph[1]) * 1.4 + Math.sin(x * .31 + z * .23) * .25;
    solF = (x, z) => -z * pente + bosse(x, z) * clamp((Math.hypot(x, z) - 3) / 8, 0, 1) + Math.max(0, Math.abs(x) - 25) ** 1.3 * .25;
    // le sous-bois : de l'herbe, de la mousse, des aiguilles, et un sentier vers l'animal
    const couleur = `vec3 sol(vec3 w){ vec3 t = taches(w.xz * 1.6); vec3 c = mix(rgb(62., 96., 36.), rgb(116., 142., 58.), t.x); c = mix(c, rgb(122., 96., 58.), smoothstep(.52, .74, t.y) * .75); c = mix(c, rgb(44., 74., 34.), smoothstep(.55, .8, t.z) * .5);
      float x0 = ${ax.toFixed(2)} * clamp(-w.z / ${d.toFixed(1)}, 0., 1.) + sin(w.z * .35) * .5, s = 1. - smoothstep(.45, 1.15, abs(w.x - x0) + (t.x - .5) * .9); return mix(c, mix(rgb(142., 116., 78.), rgb(172., 146., 102.), t.y), s * .8); }`;
    terrain(125, 26, -d - 170, 130, 150, couleur); D3.lumiere({ centre:[ax / 2, solF(ax / 2, -d / 2), -d / 2 + 2], portee:Math.max(20, d / 2 + 10) });
    D3.montagnes({ de:d + 95, bas:Math.min(14, solF(0, -d - 90) * .5) - 18, graine:(cfg.seed || 1) % 23, ouverture:4.4 });
    const a = animal(cfg.animal, cfg.dx, -d, cfg.sens);
    // des sapins tout autour, mais pas sur la ligne de tir
    const liste = [];
    for(let k = 0; k < 150; k++){
      const x = (R0() - .5) * 140, z = 12 - R0() * (d + 100), t = (z - 0) / (-d), lx = ax * clamp(t, 0, 1);
      if(Math.abs(x - lx) < 5.5 + Math.abs(z) * .06 && z > -d - 6 && z < 4) continue;
      if(Math.hypot(x, z) < 7) continue;
      liste.push({ x, z, t:.9 + R0() * .8, r:R0(), f:R0() < .25 });
    }
    arbres(liste);
    const roc = []; for(let k = 0; k < 34; k++){ const x = (R0() - .5) * 90, z = 8 - R0() * (d + 60); if(Math.abs(x - ax * clamp(-z / d, 0, 1)) < 3 && z > -d - 4) continue; roc.push({ x, z, t:.35 + R0() * 1.1, r:R0() }); }
    rochers(roc);
    const lx = z => ax * clamp(-z / d, 0, 1);
    herbe(couleur, 7000, R0, r => { const z = -2.4 - Math.pow(r(), 1.5) * 20, x = lx(z) * .6 + (r() * 2 - 1) * (2 - z * .6); return Math.abs(x - lx(z)) < .7 ? null : [x, z, .1 + r() * .16]; }, { large:.009, etale:.07, ref:.16, sombre:.5, clair:1.4 });
    herbe(couleur, 4500, R0, r => { const z = -d + 6 - r() * 11, x = ax + (r() * 2 - 1) * 6; return Math.abs(x - ax) < .9 && z > -d ? null : [x, z, .08 + r() * .13]; }, { large:.009, etale:.07, ref:.16, sombre:.5, clair:1.4 });
    const F = []; for(let k = 0; k < 160; k++){ const z = -1 - R0() * (d + 6), x = lx(z) + (R0() < .5 ? -1 : 1) * (1.2 + R0() * 7); F.push({ x, z, y:solF(x, z), t:.8 + R0() * .6, r:R0() }); } D3.fleurs(F);
    // le piquet du poste, devant l'archer
    const py = solF(.6, -1); scene.add(objet([{ f:'cyl', d:[.04, .045, .7, 10], c:0x7B5B3B, p:[.6, py + .35, -1] }, { f:'boite', d:[.32, .22, .03], c:0xF4EFE2, p:[.6, py + .78, -.98] }, { f:'boite', d:[.32, .05, .035], c:0xE8662A, p:[.6, py + .86, -.978] }]));
    const fx = ax + (cfg.sens > 0 ? -3 : 3); drapeau(fx, solF(fx, -d - 2), -d - 2, 3, 0xFFC93C);
    return { animal:a, oeil:1.62 + solF(0, 0) };
  }
  // le stand des cibles mobiles : un rail à 18 m, des ballons et des plateaux qui passent
  function stand(){
    vider('jour');
    solF = (x, z) => { const loin = Math.max(0, Math.abs(x) - 16); return loin * loin * .015 + (z < -40 ? (-(z + 40)) * .12 : 0); };
    const couleur = PRAIRIE(16, 4, 34, 'if(abs(w.x) < 15.6) c = mix(c, vec3(.9), trait(w.z + .6, .08));');
    terrain(120, 28, -260, 130, 160, couleur); D3.lumiere({ centre:[0, 0, -14], portee:27 }); D3.montagnes({ de:170, bas:10, graine:9, ouverture:4.4 });
    const P = [{ f:'boite', d:[24, .1, .14], c:0x596270, p:[0, solF(0, -18) + .55, -18] }, { f:'boite', d:[24, .05, .22], c:0x8C95A3, p:[0, solF(0, -18) + .62, -18] }]; for(let k = -2; k <= 2; k++) P.push({ f:'cyl', d:[.05, .07, .55, 10], c:0x4A505C, p:[k * 5.75, solF(k * 5.75, -18) + .27, -18] }); scene.add(objet(P));
    const R0 = alea(77), liste = [];
    for(let k = 0; k < 110; k++){ const s = R0() < .5 ? -1 : 1; liste.push({ x:s * (21 + Math.pow(R0(), 1.3) * 80), z:16 - R0() * 200, t:.85 + R0() * .75, r:R0(), f:R0() < .34 }); }
    for(let k = 0; k < 36; k++) liste.push({ x:(R0() - .5) * 74, z:-46 - R0() * 60, t:.9 + R0() * .6, r:R0(), f:R0() < .4 });
    arbres(liste); pelouse(couleur, 16, 18, R0); barrieres(16.6, 0, -40); for(const [x, z, r] of [[-12, -21, .3], [-10.6, -21.6, -.2], [12.4, -20, 1.1]]) botte(x, z, r);
    drapeau(-14, solF(-14, -14), -14, 4, 0xE23B3B); drapeau(14, solF(14, -14), -14, 4, 0xE23B3B);
    return { oeil:1.62 + solF(0, 0) };
  }
  // les cibles mobiles : le jeu les déplace (m.position)
  function mobile(type, coul){
    let gr;
    if(type === 'ballon'){
      gr = new T3.Group(); const g = new T3.SphereGeometry(.3, 28, 20), a = g.attributes.position.array; for(let i = 1; i < a.length; i += 3) a[i] = a[i] > 0 ? a[i] * 1.08 : a[i] * 1.32; g.computeVertexNormals(); jetables.push(g);
      const mb = new T3.MeshPhongMaterial({ color:coul, shininess:90, specular:0x777777, transparent:true, opacity:.94 }); jetables.push(mb); const b = new T3.Mesh(g, mb); b.castShadow = true; gr.add(b, objet([{ f:'cone', d:[.035, .06, 10], c:coul, p:[0, -.41, 0] }]));
      const pts = []; for(let k = 0; k <= 10; k++) pts.push(new T3.Vector3(Math.sin(k * .9) * .03 * k / 10, -.43 - k * .1, Math.cos(k * .8) * .02)); const gl = new T3.BufferGeometry().setFromPoints(pts); jetables.push(gl); gr.add(new T3.Line(gl, new T3.LineBasicMaterial({ color:0xF4F0E6 })));
    } else if(type === 'plateau') gr = objet([{ f:'cyl', d:[.085, .11, .012, 26], c:0xF0702A, p:[0, .018, 0] }, { f:'cyl', d:[.11, .115, .016, 26], c:0xD8571A }, { f:'cyl', d:[.055, .055, .02, 20], c:0x2A2A2E, p:[0, .022, 0] }]);
    else {
      gr = new T3.Group(); const gb = new T3.BoxGeometry(.75, .75, .2); jetables.push(gb); const b = new T3.Mesh(gb, mat({ map:paille() })); b.castShadow = true; gr.add(b, objet([{ f:'boite', d:[.8, .05, .24], c:0x8A6238, p:[0, .4, 0] }, { f:'boite', d:[.5, .1, .5], c:0x3E4550, p:[0, -.42, 0] }, { f:'cyl', d:[.06, .06, .5, 12], c:0x22262D, p:[-.18, -.48, 0], r:[Math.PI / 2, 0, 0] }, { f:'cyl', d:[.06, .06, .5, 12], c:0x22262D, p:[.18, -.48, 0], r:[Math.PI / 2, 0, 0] }]));
      const g = new T3.CircleGeometry(.3, 40); jetables.push(g); const f = new T3.Mesh(g, mat({ map:faceTexture() })); f.position.z = .101; gr.add(f);
    }
    scene.add(gr); mobiles.push(gr); return gr;
  }
  function retirer(gr){ if(gr) scene.remove(gr); }

  /* ---------- Les flèches ---------- */
  // une flèche fine (8 mm, 76 cm), sa pointe, son encoche, et trois plumes en forme d'aile, posées à 120° autour du tube
  let plumeG = null;
  function fleche(coul = 0xFF6A2B){
    const gr = new T3.Group();
    gr.add(objet([
      { f:'cyl', d:[.004, .004, .74, 6], c:0x2A2E36, r:[Math.PI / 2, 0, 0] },
      { f:'cone', d:[.0055, .028, 6], c:0xC9CFD8, p:[0, 0, -.384], r:[-Math.PI / 2, 0, 0] },
      { f:'cyl', d:[.0045, .0045, .02, 6], c:0xFFC93C, p:[0, 0, .375], r:[Math.PI / 2, 0, 0] },
    ]));
    if(!plumeG){
      // le profil d'une plume : basse à l'arrière, elle monte puis s'arrondit vers l'avant (8 cm de long, 1,6 cm de haut)
      const f = new T3.Shape(); f.moveTo(0, 0); f.lineTo(.08, 0); f.quadraticCurveTo(.075, .016, .03, .016); f.quadraticCurveTo(.008, .016, 0, .009); f.lineTo(0, 0);
      plumeG = new T3.ShapeGeometry(f, 4);
    }
    for(let k = 0; k < 3; k++){
      const m = new T3.Mesh(plumeG, mat({ color:k ? coul : 0xFFFFFF, side:T3.DoubleSide }));
      // la plume part du tube (rayon 4 mm), à plat le long de la flèche ; l'arrière vers l'encoche (+z)
      const piv = new T3.Group(); piv.rotation.z = k * 2.094;
      m.rotation.set(0, Math.PI / 2, 0); m.position.set(0, .004, .355);
      piv.add(m); gr.add(piv);
    }
    scene.add(gr); fleches.push(gr); return gr;
  }
  // place une flèche : pointe en p, dans la direction d
  function placer(gr, p, d){
    D3.majOmbres();
    gr.position.set(p[0] - d[0] * .4, p[1] - d[1] * .4, p[2] - d[2] * .4);
    gr.lookAt(gr.position.x - d[0], gr.position.y - d[1], gr.position.z - d[2]);
  }
  function effacerFleches(){ for(const f of fleches) scene.remove(f); fleches = []; }

  /* ---------- La caméra et l'image ---------- */
  function regarder(p, cible, fov){ cam.position.set(...p); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...cible); }
  function rendu(dt, vent){
    if(!ok || !scene) return;
    temps += dt; D3.image(dt, cam, [vent, 0]);
    // les drapeaux flottent du côté où le vent souffle (plus ou moins fort)
    for(const d of drapeaux){
      const a = d.m.geometry.attributes.position.array, f = clamp(Math.abs(vent) / 6, .1, 1);
      d.m.rotation.y = vent >= 0 ? 0 : Math.PI;
      for(let i = 0; i < a.length; i += 3){ const u = d.base[i] / .7; a[i] = d.base[i] * (.35 + .65 * f); a[i + 1] = d.base[i + 1] - (1 - f) * u * .35; a[i + 2] = Math.sin(temps * (4 + 6 * f) - u * 5) * .06 * u * (.4 + f); }
      d.m.geometry.attributes.position.needsUpdate = true;
    }
    R.render(scene, cam);
  }
  function ecran(x, y, z){
    if(!ok) return null;
    const v = new T3.Vector3(x, y, z).project(cam);
    if(v.z > 1) return null;
    return [(v.x + 1) / 2 * L, (1 - v.y) / 2 * H];
  }
  return { init, taille, pasDeTir, poste, stand, mobile, retirer, fleche, placer, effacerFleches, regarder, rendu, ecran, sol:(x, z) => solF(x, z), ANIMAUX, get ok(){ return ok; }, get camera(){ return cam; } };
})();
