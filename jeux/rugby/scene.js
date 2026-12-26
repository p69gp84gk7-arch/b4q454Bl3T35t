/* Le Buteur : la scène 3D (Three.js). Le ciel, les montagnes, l'herbe, les arbres et la lumière viennent de commun/decor3d.js.
   Repère : les poteaux sont en (0, 0, 0), la ligne d'essai est z = 0, le terrain s'étend vers +z (jusqu'à 100 m), x en travers
   (de -35 à 35 m), y vers le haut. Le jeu (rugby/jeu.js) calcule le vol du ballon ; la scène le dessine.
   Le moment (jour, matin, soir, nuit, orage) change selon le jeu : S3.moment(nom). */
window.RUGBY_3D = (() => {
  'use strict';
  const D3 = window.DECOR_3D, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), alea = D3.alea;
  let T3 = null, R = null, scene = null, cam = null, ok = false, MAT = null, L = 1, H = 1, temps = 0, quand = null;
  let ballon = null, tee = null, axe = null, axeRef = null, cible = null, drapeaux = [], publicU = null, panneaux = null, ecranG = null, pluie = null, eclair = 0, tEclair = 6, joieV = 0;
  const mat = o => D3.garder(new T3.MeshLambertMaterial(o));
  function geom(f, d){
    switch(f){
      case 'boite': return new T3.BoxGeometry(d[0], d[1], d[2]);
      case 'cyl': return new T3.CylinderGeometry(d[0], d[1], d[2], d[3] || 16);
      case 'cone': return new T3.ConeGeometry(d[0], d[1], d[2] || 14);
      case 'boule': return new T3.IcosahedronGeometry(d[0], d[1] ?? 2);
    }
  }
  function fusion(pieces){
    const pos = [], nor = [], col = [], c = new T3.Color();
    for(const p of pieces){
      let g = geom(p.f, p.d); g = g.index ? g.toNonIndexed() : g;
      g.applyMatrix4(p.m || new T3.Matrix4().compose(new T3.Vector3(...(p.p || [0, 0, 0])), new T3.Quaternion().setFromEuler(new T3.Euler(...(p.r || [0, 0, 0]), 'YXZ')), new T3.Vector3(...(p.s || [1, 1, 1]))));
      const a = g.attributes.position.array, n = g.attributes.normal.array; c.set(p.c ?? 0xffffff);
      for(let i = 0; i < a.length; i += 3){ pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
      g.dispose();
    }
    const out = D3.garder(new T3.BufferGeometry());
    out.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return out;
  }
  function objet(pieces, ombre = true){ const m = new T3.Mesh(fusion(pieces), MAT); m.castShadow = ombre; m.receiveShadow = ombre; return m; }

  function init(canvas){
    if(ok) return true;
    try{
      T3 = window.THREE; if(!T3) return false;
      R = D3.rendu(canvas); MAT = new T3.MeshLambertMaterial({ vertexColors:true });
      cam = new T3.PerspectiveCamera(55, 1, .1, 2600);
      construire('jour'); ok = true;
    }catch(e){ console.error(e); ok = false; }
    return ok;
  }
  function taille(w, h){ if(!ok) return; L = w; H = h; D3.taille(w, h); cam.aspect = w / h; cam.fov = w < h ? 64 : 50; cam.updateProjectionMatrix(); }
  const moment = nom => { if(ok && nom !== quand) construire(nom); };

  /* ---------- Le stade ---------- */
  // le terrain : des bandes tondues, les lignes (nettes à toutes les distances), l'usure devant les poteaux, l'ombre de la tribune
  const GAZON = (mouille, ombre) => `
    float trait(float d, float l){ float w = fwidth(d) + .001; return 1. - smoothstep(l, l + w, abs(d)); }
    float tirets(float u, float pas, float l){ return step(abs(fract(u / pas) - .5) * pas, l); }
    vec3 sol(vec3 w){ vec3 t = taches(w.xz); float dans = step(abs(w.x), 38.5) * step(-15., w.z) * step(w.z, 119.);
      float b = smoothstep(-.06, .06, sin(w.z * .6283)); vec3 g = mix(rgb(58., 122., 38.), rgb(96., 158., 52.), b); g *= .86 + .28 * t.y; g = mix(g, rgb(132., 150., 72.), smoothstep(.62, .92, t.x) * .35);
      g = mix(g, rgb(134., 116., 74.), (1. - smoothstep(.6, 3.4, length((w.xz - vec2(0., .6)) * vec2(.42, 1.)) + t.x * 1.4)) * .7);
      vec3 h = mix(rgb(62., 104., 40.), rgb(96., 134., 54.), t.x) * (.85 + .3 * t.z); vec3 c = mix(h, g, dans);
      float X = abs(w.x), Z = w.z, l = 0., dz = step(-10.06, Z) * step(Z, 112.), dx = step(X, 35.06);
      l = max(l, trait(Z, .06) * dx); l = max(l, trait(Z + 10., .06) * dx); l = max(l, trait(Z - 22., .06) * dx); l = max(l, trait(Z - 50., .06) * dx); l = max(l, trait(Z - 78., .06) * dx); l = max(l, trait(Z - 100., .06) * dx);
      l = max(l, trait(X - 35., .06) * dz); l = max(l, max(trait(Z - 5., .05), max(trait(Z - 40., .05), trait(Z - 60., .05))) * dx * tirets(w.x + 2.5, 5., 1.25));
      l = max(l, max(trait(X - 30., .05), trait(X - 20., .05)) * step(0., Z) * step(Z, 100.) * tirets(Z + 2.5, 5., 1.25));
      c = mix(c, vec3(.9), l * (.82 + .3 * t.x) * dans); ${ombre} return c * ${mouille.toFixed(2)}; }`;
  function construire(nom){
    quand = nom; scene = D3.monde(nom); drapeaux = []; pluie = null; const A = D3.A, nuit = nom === 'nuit', orage = nom === 'orage', R0 = alea(5), dir = new T3.Vector3(...A.dir).normalize();
    // l'ombre des tribunes sur la pelouse, du côté du soleil
    const s = Math.sign(dir.x), portee = Math.min(25, 13 * Math.abs(dir.x) / dir.y), bordO = 40 - portee, ombre = nuit || orage ? '' : `c *= mix(${nom === 'soir' ? '.6' : '.66'}, 1., smoothstep(-.25, .25, ${bordO.toFixed(1)} - (w.x * ${s.toFixed(1)}) - step(9., mod(w.z, 12.5)) * .4 + step(108., w.z) * 60. + step(w.z, -4.) * 60.));`;
    const G = GAZON(orage ? .8 : 1, ombre), sol = new T3.Mesh(D3.garder(new T3.PlaneGeometry(900, 900, 1, 1)), D3.herbeSol(G, { detail:.5 })); sol.rotation.x = -Math.PI / 2; sol.position.z = 50; sol.receiveShadow = true; scene.add(sol);
    D3.brins(G, null, { n:12000, cote:15, h:.075, large:.0056, etale:.05, ref:.07, sombre:.68, clair:1.32 });
    D3.lumiere({ portee:13 });
    D3.montagnes({ centre:[0, 40], de:150, bas:2, graine:12, finesse:560, ouverture:4.1, rangs:62, hauteur:470 });
    logoSol(); poteaux(dir, nuit || orage); tribunes(R0, nuit, orage); bordures(nuit || orage || nom === 'soir'); projecteurs(nuit || orage || nom === 'soir'); grandEcran();
    // des arbres derrière les tribunes
    const l = []; for(let k = 0; k < 70; k++){ const a = R0() * 6.283, d = 92 + R0() * 48; l.push({ x:Math.sin(a) * d * .95, y:-.1, z:45 + Math.cos(a) * d * 1.25, t:1.3 + R0() * 1.1, r:R0(), f:R0() < .5 }); } D3.arbres(l, { ombre:false });
    if(orage) fairePluie();
    // le ballon ovale (30 cm de long, 19 de large), debout sur son tee ; son grand axe est l'axe y du ballon
    ballon = new T3.Group(); const mb = D3.garder(new T3.MeshPhongMaterial({ vertexColors:true, shininess:orage ? 70 : 32, specular:orage ? 0x666666 : 0x2E2E2E })), b = new T3.Mesh(D3.garder(ovale(0)), mb); b.castShadow = true; ballon.add(b); scene.add(ballon);
    const pt = [[.001, 0], [.075, 0], [.08, .012], [.052, .03], [.04, .07], [.052, .115], [.047, .118], [.03, .09], [.001, .085]].map(q => new T3.Vector2(...q));
    tee = new T3.Mesh(D3.garder(new T3.LatheGeometry(pt, 28)), mat({ color:0xF0661F, side:T3.DoubleSide })); tee.castShadow = true; scene.add(tee);
    // l'axe de frappe (pointillés blancs, tournés par le joueur) et l'axe des poteaux (trait jaune fin, fixe)
    const ga = D3.garder(new T3.PlaneGeometry(.12, 1)); ga.translate(0, .5, 0); ga.rotateX(-Math.PI / 2);
    axe = new T3.Group();
    for(let k = 0; k < 14; k++){ const s = new T3.Mesh(ga, D3.garder(new T3.MeshBasicMaterial({ color:0xFFFFFF, transparent:true, opacity:.9 - k * .05, depthWrite:false, toneMapped:false }))); s.position.z = -(.45 + k * 1.4); s.position.y = .06; axe.add(s); }
    scene.add(axe);
    const gr = D3.garder(new T3.PlaneGeometry(.05, 1)); gr.translate(0, .5, 0); gr.rotateX(-Math.PI / 2);
    axeRef = new T3.Mesh(gr, D3.garder(new T3.MeshBasicMaterial({ color:0xFFD94A, transparent:true, opacity:.75, depthWrite:false, toneMapped:false }))); axeRef.position.y = .055;
    scene.add(axeRef);
    // la cible de « Plein centre » : trois bandes entre les poteaux, au-dessus de la barre (10 points au milieu)
    const cv = cible ? cible.visible : false; cible = new T3.Group();
    for(const [x1, x2, coul, op] of [[-.6, .6, 0xFFC93C, .5], [.6, 1.6, 0xFF8A3C, .32], [-1.6, -.6, 0xFF8A3C, .32], [1.6, 2.7, 0xFFFFFF, .2], [-2.7, -1.6, 0xFFFFFF, .2]]){
      const m = new T3.Mesh(D3.garder(new T3.PlaneGeometry(x2 - x1, 7)), D3.garder(new T3.MeshBasicMaterial({ color:coul, transparent:true, opacity:op, depthWrite:false, side:T3.DoubleSide, toneMapped:false })));
      m.position.set((x1 + x2) / 2, 3.15 + 3.5, 0); cible.add(m);
    }
    cible.visible = cv; scene.add(cible);
  }
  function image(w, h, dessin, o = {}){ const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); dessin(x, w, h); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; if(o.repete){ t.wrapS = T3.RepeatWrapping; t.repeat.set(o.repete, 1); } return D3.garder(t); }
  // le nom peint sur l'herbe de l'en-but
  function logoSol(){ const t = image(1024, 256, (x, w, h) => { x.fillStyle = '#fff'; x.font = '900 190px "Archivo Black", "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.fillText('ALTITUDE', w / 2, 196, w - 30); x.globalCompositeOperation = 'destination-out'; const r = alea(4); for(let k = 0; k < 5000; k++){ x.fillStyle = `rgba(0,0,0,${r() * .6})`; x.fillRect(r() * w, r() * h, 2, 5); } });
    const m = new T3.Mesh(D3.garder(new T3.PlaneGeometry(20, 5)), mat({ map:t, transparent:true, opacity:.75, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 })); m.rotation.x = -Math.PI / 2; m.position.set(0, .012, -5.2); m.renderOrder = 1; scene.add(m); }
  function poteaux(dir, sansOmbre){
    const B = 0xFAFAF6, P = []; for(const s of [-1, 1]) P.push({ f:'cyl', d:[.075, .1, 14, 20], c:B, p:[s * 2.8, 7, 0] }, { f:'boule', d:[.085, 2], c:B, p:[s * 2.8, 14, 0] }, { f:'cyl', d:[.13, .13, .1, 20], c:0xD5DADF, p:[s * 2.8, 3, 0] });
    P.push({ f:'cyl', d:[.085, .085, 5.6, 18], c:B, p:[0, 3, 0], r:[0, 0, Math.PI / 2] }); scene.add(objet(P));
    // les mousses de protection
    const t = image(512, 512, (x, w, h) => { const d = x.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#2B6FD0'); d.addColorStop(1, '#174A97'); x.fillStyle = d; x.fillRect(0, 0, w, h); x.fillStyle = '#E8392F'; x.fillRect(0, 60, w, 60); x.fillStyle = '#fff'; x.fillRect(0, 52, w, 8); x.fillRect(0, 120, w, 8); x.save(); x.font = '900 84px "Archivo Black", "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fff'; for(const q of [.25, .75]){ x.save(); x.translate(w * q + 30, h * .62); x.rotate(-Math.PI / 2); x.fillText('ALTITUDE', 0, 0, 340); x.restore(); } x.restore(); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, h - 10, w, 10); });
    const g = D3.garder(new T3.CylinderGeometry(.34, .36, 2.1, 28, 1)); for(const s of [-1, 1]){ const m = new T3.Mesh(g, mat({ map:t })); m.position.set(s * 2.8, 1.05, 0); m.rotation.y = .4; m.castShadow = m.receiveShadow = true; scene.add(m); }
    D3.pieds([-1, 1].map(s => ({ x:s * 2.8, y:.03, z:0, t:.75, r:0 })), .6);
    // leurs longues ombres sur l'herbe (la carte des ombres ne suit que le ballon)
    if(!sansOmbre && dir.y > .1){ const k = 1 / dir.y, h = 14, ox = -dir.x * k, oz = -dir.z * k, mo = D3.garder(new T3.MeshBasicMaterial({ color:0x0C1C10, transparent:true, opacity:.42, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6 }));
      const bande = (a, b, l) => { const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz), px = -dz / n * l, pz = dx / n * l, g = D3.garder(new T3.BufferGeometry()); g.setAttribute('position', new T3.Float32BufferAttribute([a[0] - px, .02, a[1] - pz, a[0] + px, .02, a[1] + pz, b[0] + px, .02, b[1] + pz, b[0] - px, .02, b[1] - pz], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]); const m = new T3.Mesh(g, mo); m.renderOrder = 1; scene.add(m); };
      for(const s of [-1, 1]){ bande([s * 2.8, 0], [s * 2.8 + ox * 2.1, oz * 2.1], .34); bande([s * 2.8 + ox * 2.1, oz * 2.1], [s * 2.8 + ox * h, oz * h], .09); } bande([-2.8 + ox * 3, oz * 3], [2.8 + ox * 3, oz * 3], .085); }
    for(const s of [-1, 1]) drapeau(s * 2.8, 14.35, 0, s < 0 ? 0xFFC93C : 0xE23B3B, 1);
    // les petits drapeaux de touche
    for(const z of [0, -10, 22, 50]) for(const s of [-1, 1]){ scene.add(objet([{ f:'cyl', d:[.02, .02, 1.3, 8], c:0xF4F0E4, p:[s * 35.4, .65, z] }])); drapeau(s * 35.4, 1.42, z, 0xFF6A2B, .42); }
  }
  // les tribunes : des gradins de béton, des sièges, des escaliers, un toit sur les côtés, et le public
  function tribunes(R0, nuit, orage){
    const P = [], S = [], places = [], RANGS = 15, PR = .86, HA = .47;
    const tribune = (cx, cz, lg, ry, toit) => {
      const M = new T3.Matrix4().compose(new T3.Vector3(cx, 0, cz), new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 1, 0), ry), new T3.Vector3(1, 1, 1)), put = (f, d, c, p, r) => P.push({ f, d, c, m:M.clone().multiply(new T3.Matrix4().compose(new T3.Vector3(...p), new T3.Quaternion().setFromEuler(new T3.Euler(...(r || [0, 0, 0]))), new T3.Vector3(1, 1, 1))) });
      put('boite', [lg, 1.5, .25], 0xCBD1D8, [0, .75, 0]); put('boite', [lg, .12, .32], 0x3C6FB8, [0, 1.55, 0]);
      for(let k = 0; k < RANGS; k++){ const y = 1 + k * HA, z = .5 + k * PR; put('boite', [lg, y, PR], k % 2 ? 0xA3A9B1 : 0x9298A1, [0, y / 2, z]); put('boite', [lg, .32, .07], 0x2458A6, [0, y + .3, z + PR * .32]); }
      const hautT = 1 + RANGS * HA, prof = .5 + RANGS * PR; put('boite', [lg, 1.3, .2], 0xB9C0C9, [0, hautT + .4, prof]);
      for(let e = -lg / 2 + 6; e < lg / 2; e += 11.5) for(let k = 0; k < RANGS; k++) put('boite', [1.1, .24, PR * .5], 0xE8D27A, [e, 1 + k * HA + .12, .5 + k * PR - PR * .22]);
      if(toit){ const hy = hautT + 5; put('boite', [lg + 2, .28, prof + 2.5], 0xEEF1F5, [0, hy, prof / 2 + 1.2], [-.07, 0, 0]); put('boite', [lg + 2, .75, .22], 0x1F5FAE, [0, hy + .42, -.05]); for(let e = -lg / 2; e <= lg / 2 + .1; e += lg / 6){ put('cyl', [.17, .2, hy + .4, 12], 0xC4CBD4, [e, hy / 2, prof + .5]); put('boite', [.14, .3, prof + 1.5], 0xAEB7C2, [e, hy - .28, prof / 2 + .8], [-.07, 0, 0]); } }
      const v = new T3.Vector3(); for(let k = 0; k < RANGS; k++) for(let i = 0; i < lg / .62; i++){ const u = -lg / 2 + .4 + i * .62; if(Math.abs((((u + lg / 2 - 6) % 11.5) + 11.5) % 11.5 - 0) < .7 || Math.abs((((u + lg / 2 - 6) % 11.5) + 11.5) % 11.5 - 11.5) < .7) continue; if(R0() > (orage ? .5 : .74)) continue; v.set(u + (R0() - .5) * .14, 1 + k * HA, .5 + k * PR).applyMatrix4(M); places.push([v.x, v.y, v.z, ry + (R0() - .5) * .5, u / lg]); }
    };
    tribune(0, -20, 84, Math.PI, false); tribune(-42, 52, 104, -Math.PI / 2, true); tribune(42, 52, 104, Math.PI / 2, true);
    const T = objet(P, false); scene.add(T);
    // un spectateur : un buste, une tête, deux bras (plus simple dans les tribunes de côté) ; la couleur du maillot change, la tête garde une couleur de peau
    const spectateur = detail => { const pos = [], nor = [], tete = [], aj = (g, m, t) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); const a = g.attributes.position.array, n = g.attributes.normal.array; for(let i = 0; i < a.length; i += 3){ pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); tete.push(t); } g.dispose(); };
      aj(new T3.CylinderGeometry(.17, .22, .62, detail ? 5 : 4, 1, true), new T3.Matrix4().makeTranslation(0, .36, 0), 0); aj(detail ? new T3.IcosahedronGeometry(.135, 0) : new T3.OctahedronGeometry(.15, 0), new T3.Matrix4().makeTranslation(0, .82, 0), 1); if(detail) for(const s of [-1, 1]) aj(new T3.CylinderGeometry(.045, .04, .46, 4, 1, true), new T3.Matrix4().makeTranslation(s * .24, .4, .03), 2 + (s + 1) / 2);
      const g = D3.garder(new T3.BufferGeometry()); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('aTete', new T3.Float32BufferAttribute(tete, 1)); return g; };
    const mp = mat({ color:0xffffff }); publicU = { uT:{ value:0 }, uJoie:{ value:0 } };
    mp.onBeforeCompile = sh => { sh.uniforms.uT = publicU.uT; sh.uniforms.uJoie = publicU.uJoie;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTete; uniform float uT, uJoie; varying float vTete, vPeau;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvTete = aTete; float hz = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 4375.5); vPeau = hz; float lev = smoothstep(.0, .5, uJoie) * step(.25, hz);
        if(aTete > 1.5){ float an = lev * (2.6 + .3 * sin(uT * 11. + hz * 20.)), sg = aTete > 2.5 ? 1. : -1.; vec2 q = vec2(transformed.x - sg * .24, transformed.y - .62); float ca = cos(an * sg), sa = sin(an * sg); transformed.xy = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca) + vec2(sg * .24, .62); }
        transformed.y += abs(sin(uT * (7. + hz * 4.) + hz * 30.)) * .3 * uJoie * step(.2, hz) + sin(uT * 1.7 + hz * 40.) * .012; transformed.x += sin(uT * .9 + hz * 50.) * .02;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTete, vPeau;').replace('#include <color_fragment>', '#include <color_fragment>\nif(vTete > .5 && vTete < 1.5) diffuseColor.rgb = pow(mix(vec3(.93, .74, .6), vec3(.42, .27, .19), smoothstep(.55, .95, vPeau)), vec3(2.2));'); };
    const m = new T3.Matrix4(), q = new T3.Quaternion(), Y = new T3.Vector3(0, 1, 0), u1 = new T3.Vector3(1, 1, 1), v = new T3.Vector3(), c = new T3.Color(), BLEU = [0x1F5FAE, 0x2C74D0, 0xF2F4F7, 0x1A3F78], ROUGE = [0xD9322E, 0xF2F4F7, 0xB3211F, 0xF0B429], DIV = [0x2E9E5B, 0xFFC93C, 0x3B4252, 0x8A5CC2, 0xE8762B, 0x9AA3AF, 0x20262F];
    for(const devant of [true, false]){ const l0 = places.filter(p => (p[2] < -15) === devant), im = new T3.InstancedMesh(spectateur(devant), mp, l0.length);
    l0.forEach((p, i) => { m.compose(v.set(p[0], p[1], p[2]), q.setFromAxisAngle(Y, p[3] + Math.PI), u1); im.setMatrixAt(i, m); const l = R0() < .3 ? DIV : p[4] < .12 ? BLEU : ROUGE; im.setColorAt(i, c.set(l[Math.floor(R0() * l.length)])); }); im.frustumCulled = false; scene.add(im); D3.garder(im); }
    // des éclairs d'appareils photo dans les gradins
    const f = D3.garder(new T3.BufferGeometry()), fp = [], fr = []; for(let k = 0; k < 220; k++){ const p = places[Math.floor(R0() * places.length)]; fp.push(p[0], p[1] + .9, p[2]); fr.push(R0()); } f.setAttribute('position', new T3.Float32BufferAttribute(fp, 3)); f.setAttribute('aR', new T3.Float32BufferAttribute(fr, 1));
    const mf = D3.garder(new T3.ShaderMaterial({ transparent:true, depthWrite:false, blending:T3.AdditiveBlending, uniforms:{ uT:publicU.uT, uJoie:publicU.uJoie, uN:{ value:nuit ? 1 : .55 } }, vertexShader:'attribute float aR; uniform float uT, uJoie, uN; varying float a; void main(){ float k = fract(uT * (.09 + aR * .07 + uJoie * .6) + aR * 17.); a = smoothstep(.985, .992, k) * (1. - smoothstep(.994, 1., k)) * uN; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = 520. / -q.z; }', fragmentShader:'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .98, .92), a * pow(max(0., 1. - d), 2.5)); }' }));
    const pts = new T3.Points(f, mf); pts.frustumCulled = false; scene.add(pts);
  }
  // les panneaux lumineux au bord du terrain : le texte défile
  function bordures(allume){
    const t = image(2048, 64, (x, w, h) => { x.fillStyle = '#0B1730'; x.fillRect(0, 0, w, h); const L = [['ALTITUDE ARCADE', '#FFC93C'], ['LE BUTEUR', '#FFFFFF'], ['PLAN DES PISTES', '#5CC8FF'], ["FLÈCHE D'OR", '#FF8A3C'], ['CHALET CRUSH', '#FF7BA8'], ['FREERIDE', '#7CF0A8']]; x.font = '900 40px "Archivo Black", "Arial Black", Arial, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; L.forEach(([s, c], i) => { x.fillStyle = c; x.fillText(s, (i + .5) * w / 6, h / 2 + 2, w / 6 - 40); x.fillStyle = '#E23B3B'; x.beginPath(); x.moveTo((i + 1) * w / 6 - 8, h / 2); x.lineTo((i + 1) * w / 6, 20); x.lineTo((i + 1) * w / 6 + 8, h / 2); x.lineTo((i + 1) * w / 6, 44); x.fill(); }); x.fillStyle = 'rgba(0,0,0,.22)'; for(let k = 0; k < w; k += 4) x.fillRect(k, 0, 1, h); for(let k = 0; k < h; k += 4) x.fillRect(0, k, w, 1); }, { repete:1 });
    panneaux = t; const pan = (x, z, lg, ry) => { const g = D3.garder(new T3.PlaneGeometry(lg, .95)), uv = g.attributes.uv; for(let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * lg / 32); const m = new T3.Mesh(g, D3.garder(new T3.MeshBasicMaterial({ map:t, toneMapped:false, color:allume ? 0xFFFFFF : 0xD8D8D8 }))); m.position.set(x, .62, z); m.rotation.y = ry; scene.add(m); const c = objet([{ f:'boite', d:[lg + .1, 1.12, .3], c:0x20262F, p:[0, 0, -.17] }], false); c.position.copy(m.position); c.rotation.y = ry; scene.add(c); };
    pan(0, -13.4, 74, 0); pan(-39.4, 50, 122, Math.PI / 2); pan(39.4, 50, 122, -Math.PI / 2);
  }
  // les quatre pylônes et leurs projecteurs (allumés le soir, la nuit et sous l'orage)
  let texHalo = null;
  function projecteurs(allume){
    const P = [], h = 27; for(const [x, z] of [[-47, -30], [47, -30], [-60, 112], [60, 112]]){ const a = Math.atan2(-x, 40 - z); P.push({ f:'cyl', d:[.24, .5, h, 12], c:0xA9B2BD, p:[x, h / 2, z] }); const M = new T3.Matrix4().compose(new T3.Vector3(x, h + 1.6, z), new T3.Quaternion().setFromEuler(new T3.Euler(.32, a, 0, 'YXZ')), new T3.Vector3(1, 1, 1)); P.push({ f:'boite', d:[7, 4.2, .4], c:0x596270, m:M.clone() });
      for(let i = 0; i < 6; i++) for(let j = 0; j < 4; j++) P.push({ f:'cyl', d:[.42, .42, .16, 12], c:allume ? 0xFFFFFF : 0xDDE6EE, m:M.clone().multiply(new T3.Matrix4().compose(new T3.Vector3(-2.75 + i * 1.1, -1.5 + j, .26), new T3.Quaternion().setFromEuler(new T3.Euler(Math.PI / 2, 0, 0)), new T3.Vector3(1, 1, 1))) });
      if(allume){ if(!texHalo){ const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), d = q.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.12, 'rgba(240,246,255,.65)'); d.addColorStop(.4, 'rgba(200,220,255,.16)'); d.addColorStop(1, 'rgba(180,205,255,0)'); q.fillStyle = d; q.fillRect(0, 0, 128, 128); texHalo = new T3.CanvasTexture(c); }
        const sp = new T3.Sprite(D3.garder(new T3.SpriteMaterial({ map:texHalo, blending:T3.AdditiveBlending, depthWrite:false, transparent:true, opacity:quand === 'soir' ? .55 : .9, fog:false, toneMapped:false }))); sp.position.set(x, h + 1.6, z); sp.position.addScaledVector(new T3.Vector3(Math.sin(a), 0, Math.cos(a)), 1.4); sp.scale.setScalar(26); scene.add(sp); } }
    scene.add(objet(P, false));
  }
  // le grand écran au-dessus de la tribune : le jeu y écrit le score
  function grandEcran(){
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = D3.garder(new T3.CanvasTexture(c)); t.encoding = T3.sRGBEncoding; const m = new T3.Mesh(D3.garder(new T3.PlaneGeometry(13, 6.5)), D3.garder(new T3.MeshBasicMaterial({ map:t, toneMapped:false }))), x = 24, y = 14.2, z = -33; m.position.set(x, y, z); m.rotation.y = -.28; scene.add(m);
    const o = objet([{ f:'boite', d:[13.7, 7.2, .7], c:0x1C222B, p:[0, 0, -.4] }, { f:'cyl', d:[.28, .32, 12, 14], c:0x7C8794, p:[-4.4, -8.6, -.5] }, { f:'cyl', d:[.28, .32, 12, 14], c:0x7C8794, p:[4.4, -8.6, -.5] }], false); o.position.copy(m.position); o.rotation.y = -.28; scene.add(o); const avant = ecranG; ecranG = { c, t, k:null }; tableau(avant ? avant.titre : 'LE BUTEUR', avant ? avant.val : '★');
  }
  function tableau(titre, val){
    if(!ecranG) return; const k = titre + '|' + val; if(k === ecranG.k) return; ecranG.k = k; ecranG.titre = titre; ecranG.val = val; const x = ecranG.c.getContext('2d'), d = x.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, '#12305E'); d.addColorStop(1, '#0A1730'); x.fillStyle = d; x.fillRect(0, 0, 512, 256); x.fillStyle = '#E23B3B'; x.fillRect(0, 0, 512, 66); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '900 40px "Archivo Black", "Arial Black", Arial, sans-serif'; x.fillText(String(titre).toUpperCase(), 256, 36, 480); x.fillStyle = '#FFD94A'; x.font = '900 134px "Archivo Black", "Arial Black", Arial, sans-serif'; x.fillText(String(val), 256, 166, 480); x.fillStyle = 'rgba(0,0,0,.18)'; for(let q = 0; q < 512; q += 4) x.fillRect(q, 0, 1, 256); for(let q = 0; q < 256; q += 4) x.fillRect(0, q, 512, 1); ecranG.t.needsUpdate = true;
  }
  // la pluie : des traits qui tombent autour de la caméra, penchés par le vent
  function fairePluie(){
    const n = 1500, r = alea(8), p = new Float32Array(n * 6), e = new Float32Array(n * 2); for(let k = 0; k < n; k++){ const a = r() * 30, b = r() * 16, c = r() * 30; p.set([a, b, c, a, b, c], k * 6); e[k * 2 + 1] = 1; } const g = D3.garder(new T3.BufferGeometry()); g.setAttribute('position', new T3.BufferAttribute(p, 3)); g.setAttribute('aE', new T3.BufferAttribute(e, 1));
    const m = D3.garder(new T3.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{ uT:{ value:0 }, uV:{ value:new T3.Vector2() }, uC:{ value:new T3.Vector3() } }, vertexShader:'attribute float aE; uniform float uT; uniform vec2 uV; uniform vec3 uC; varying float a; void main(){ vec3 v = vec3(uV.x, -17., uV.y), q = position + v * uT; q = mod(q - uC, vec3(30., 16., 30.)) - vec3(15., 8., 15.) + uC; q += v * aE * .022; vec4 e = modelViewMatrix * vec4(q, 1.); a = (.32 - .1 * aE) * smoothstep(.6, 3., -e.z); gl_Position = projectionMatrix * e; }', fragmentShader:'varying float a; void main(){ gl_FragColor = vec4(.84, .9, .97, a); }' }));
    pluie = new T3.LineSegments(g, m); pluie.frustumCulled = false; scene.add(pluie);
  }
  // le ballon : un tour au profil ovale un peu pointu (r = R·(1 − u²)^0,72), quatre panneaux avec leurs coutures, deux bandes rouges, un logo
  function ovale(e){
    const pts = [], N = 64, Lo = .15 + e, Ra = .095 + e;
    for(let i = 0; i <= N; i++){ const u = -1 + 2 * i / N; pts.push(new T3.Vector2(Math.max(.002, Ra * Math.pow(Math.max(0, 1 - u * u), .72)), u * Lo)); }
    const g = new T3.LatheGeometry(pts, 96).toNonIndexed();
    const a = g.attributes.position.array, col = [], c = new T3.Color(), DEC = Math.PI / 96;   // coutures au milieu d'une colonne
    for(let i = 0; i < a.length; i += 9){
      // le milieu de la case (anneau et colonne), pour que les bandes et les coutures soient bien droites
      const ys = [a[i + 1], a[i + 4], a[i + 7]], an = [0, 3, 6].map(k => Math.atan2(a[i + k + 2], a[i + k]));
      const dif = an.map(v => { let d = v - an[0]; while(d > Math.PI) d -= 2 * Math.PI; while(d < -Math.PI) d += 2 * Math.PI; return d; });
      const y = (Math.min(...ys) + Math.max(...ys)) / 2, ang = an[0] + (Math.min(...dif) + Math.max(...dif)) / 2, u = Math.abs(y) / Lo;
      const couture = Math.abs(Math.sin(2 * (ang - DEC))) < .034 && u < .93, vague = Math.abs(y - .05 * Math.sin(ang * 2 + .6)) < .012 && u < .46;
      c.set(couture ? 0x8E8878 : (u > .5 && u < .64) || u > .88 ? 0xD8322F : (u > .66 && u < .7) ? 0x14284A : vague ? 0x1F5FAE : 0xF4F1E8);
      for(let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return g;
  }
  // un drapeau en haut d'un poteau, qui flotte dans le sens du vent
  function drapeau(x, y, z, coul, k = 1){
    const g = D3.garder(new T3.PlaneGeometry(k, .6 * k, 14, 3)); g.translate(k / 2, 0, 0);
    const m = new T3.Mesh(g, mat({ color:coul, side:T3.DoubleSide }));
    m.position.set(x, y - .35 * k, z); scene.add(m); drapeaux.push({ m, k, base:g.attributes.position.array.slice() });
  }
  // placer le ballon sur son tee, penché vers l'avant dans l'axe de frappe a (0 = vers les poteaux, en -z) ;
  // aRef : l'axe des poteaux (le trait jaune va du ballon jusqu'à la ligne des poteaux)
  const PENCHE = -.42;
  function placer(x, z, a, aRef = a){
    ballon.position.set(x, .27, z); ballon.rotation.set(PENCHE, -a, 0, 'YXZ');
    tee.position.set(x, 0, z); tee.visible = true;
    majAxe(x, z, a, aRef);
  }
  function majAxe(x, z, a, aRef = a){
    axe.position.set(x, 0, z); axe.rotation.y = -a;
    axeRef.position.set(x, .055, z); axeRef.rotation.y = -aRef; axeRef.scale.z = Math.hypot(x, z);
  }
  function montrerAxe(v){ axe.visible = axeRef.visible = v; }
  function montrerCible(v){ cible.visible = v; }
  // le ballon en vol : il tourne par-dessus lui-même (tourne) dans l'axe a
  function majBallon(p, a, tourne){ ballon.position.set(...p); ballon.rotation.set(PENCHE - tourne, -a, 0, 'YXZ'); }
  function cacherTee(){ tee.visible = false; }
  function regarder(p, cible, fov){ cam.position.set(...p); if(fov) cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...cible); }
  function rendu(dt, vent, joie = 0){
    if(!ok) return;
    temps += dt; joieV += ((joie > 0 ? 1 : 0) - joieV) * Math.min(1, dt * 6); publicU.uT.value = temps; publicU.uJoie.value = joieV; if(panneaux) panneaux.offset.x = temps * .035 % 1;
    // l'herbe suit la caméra, l'ombre suit le ballon
    const f3 = new T3.Vector3(); cam.getWorldDirection(f3); D3.U.uCentre.value.set(cam.position.x + f3.x * 7.2, cam.position.z + f3.z * 7.2);
    const S = D3.soleil, d = D3.A.dir, n = Math.hypot(...d), bx = ballon.position.x, bz = ballon.position.z; S.target.position.set(bx, 0, bz); S.position.set(bx + d[0] / n * 120, d[1] / n * 120, bz + d[2] / n * 120); S.target.updateMatrixWorld();
    // les drapeaux flottent dans le sens du vent (vx, vz)
    const f = clamp(Math.hypot(vent[0], vent[1]) / 9, .08, 1), ang = Math.atan2(-vent[1], vent[0]);
    for(const q of drapeaux){
      const a = q.m.geometry.attributes.position.array, k = q.k; q.m.rotation.y = ang;
      for(let i = 0; i < a.length; i += 3){ const u = q.base[i] / k; a[i] = q.base[i] * (.35 + .65 * f); a[i + 1] = q.base[i + 1] - (1 - f) * u * .45 * k; a[i + 2] = Math.sin(temps * (4 + 7 * f) - u * 6) * .08 * u * (.4 + f) * k; }
      q.m.geometry.attributes.position.needsUpdate = true; q.m.geometry.computeVertexNormals();
    }
    if(pluie){ const u = pluie.material.uniforms; u.uT.value = temps % 600; u.uV.value.set(vent[0] * .7, vent[1] * .7); u.uC.value.copy(cam.position);
      // un éclair de temps en temps
      if((tEclair -= dt) < 0){ tEclair = 5 + Math.random() * 9; eclair = 1; } eclair = Math.max(0, eclair - dt * 3.2); R.toneMappingExposure = D3.A.expo * (1 + eclair * eclair * (Math.sin(eclair * 30) > -.3 ? .9 : .2)); }
    D3.image(dt, cam, vent);
    R.render(scene, cam);
  }
  function ecran(x, y, z){
    const v = new T3.Vector3(x, y, z).project(cam); if(v.z > 1) return null;
    return [(v.x + 1) / 2 * L, (1 - v.y) / 2 * H];
  }
  return { init, taille, moment, tableau, placer, majAxe, montrerAxe, montrerCible, majBallon, cacherTee, regarder, rendu, ecran, get ok(){ return ok; } };
})();
