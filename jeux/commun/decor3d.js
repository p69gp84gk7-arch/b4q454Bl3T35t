/* Altitude Arcade : les décors 3D de plein air, communs au Buteur et à Flèche d'or (Three.js r149).
   Tout est fabriqué sur l'appareil, sans image à charger :
   - ciel(…)       : un ciel peint une fois (dégradé, soleil, nuages, étoiles la nuit) sur un dôme qui tourne très lentement ;
   - montagnes(…)  : une chaîne en relief tout autour (forêts, roche, neige), avec la brume qui la fond au loin ;
   - herbeSol(…)   : la matière du sol (brins, taches, bandes tondues, lignes blanches nettes de près comme de loin) ;
   - brins(…)      : des milliers de brins d'herbe qui se couchent dans le vent, de la couleur du sol ;
   - sapins(…), feuillus(…), rochers(…), fleurs(…) : la végétation, avec une ombre douce au pied ;
   - lumiere(…)    : le soleil et ses ombres. Les moments : jour, matin, soir, nuit, orage.
   - qualite(dt)   : baisse la finesse toute seule si le téléphone n'arrive pas à suivre. */
window.DECOR_3D = (() => {
  'use strict';
  let T = null, R = null, scene = null, A = null, dome = null, soleil = null, ombres = [], herbes = [], jetables = [];
  const U = { uTemps:{ value:0 }, uVent:{ value:null }, uCentre:{ value:null }, uBrins:{ value:null }, uBruit:{ value:null } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, lisse = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], melange = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  // un bruit lisse (valeurs aux coins d'une grille), et ses versions empilées
  const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  function bruit(x, y){ const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); }
  const fbm = (x, y, n = 4) => { let s = 0, a = .5; for(let k = 0; k < n; k++){ s += a * bruit(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; };
  const crete = (x, y, n = 5) => { let s = 0, a = .55, p = 1; for(let k = 0; k < n; k++){ let v = 1 - Math.abs(bruit(x, y) * 2 - 1); v *= v; s += a * v * p; p = clamp(v * 1.6, 0, 1); x = x * 2.07 + 31.7; y = y * 2.07 + 13.3; a *= .5; } return s; };

  /* ---------- Les moments de la journée ---------- */
  const AMBIANCES = {
    jour:{ dir:[-.5, .62, .42], soleil:0xFFF0D2, is:1.25, ciel:0xBFDcFF, terre:0x6E8A4E, ih:.62, haut:0x2F78CF, milieu:0x79B4EA, horizon:0xDCEBF7, halo:0xFFF6DC, nuage:0xFFFFFF, sous:0xA9BBD2, couvert:.5, brume:[170, 1500], expo:1.02, etoiles:0 },
    matin:{ dir:[.62, .42, .3], soleil:0xFFE2B0, is:1.2, ciel:0xC6DCFA, terre:0x6E8A4E, ih:.58, haut:0x3B7CC9, milieu:0x9BC3E8, horizon:0xFBE7CB, halo:0xFFE9B8, nuage:0xFFF8EC, sous:0xB7B8CF, couvert:.46, brume:[130, 1200], expo:1.03, etoiles:0 },
    soir:{ dir:[-.8, .3, .42], soleil:0xFFBE7E, is:1.5, ciel:0xB9BEEA, terre:0x6A6444, ih:.72, haut:0x2C4C96, milieu:0xC98A95, horizon:0xFFC27E, halo:0xFFD28A, nuage:0xFFCFA0, sous:0x8E6A92, couvert:.52, brume:[150, 1300], expo:1.05, etoiles:.12 },
    nuit:{ dir:[-.35, .8, .5], soleil:0xDCE8FF, is:.95, ciel:0x5B78B8, terre:0x24351F, ih:.42, haut:0x070D22, milieu:0x14244A, horizon:0x2F4777, halo:0xBFD2FF, nuage:0x3D5078, sous:0x141E3A, couvert:.36, brume:[150, 1300], expo:1.05, etoiles:1 },
    orage:{ dir:[-.35, .8, .5], soleil:0xC9D3E0, is:.62, ciel:0xA9B8CC, terre:0x47523C, ih:.72, haut:0x4B5768, milieu:0x6E7A8A, horizon:0x9AA5B0, halo:0x9FAAB8, nuage:0x8F99A6, sous:0x3F4956, couvert:.86, brume:[60, 620], expo:1, etoiles:0 },
  };

  /* ---------- Le rendu ---------- */
  function rendu(canvas, o = {}){
    T = window.THREE; if(!T) return null;
    if(T.ColorManagement) T.ColorManagement.legacyMode = false;           // les couleurs sont données comme à l'écran, calculées en lumière
    R = new T.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping;
    R.shadowMap.enabled = o.ombres !== false; R.shadowMap.type = T.PCFSoftShadowMap;
    ratio = Math.min(devicePixelRatio || 1, 1.75); R.setPixelRatio(ratio);
    U.uVent.value = new T.Vector2(1, 0); U.uCentre.value = new T.Vector2(0, 0); textures();
    return R;
  }
  let ratio = 1.5, lent = 0, vite = 0, tailleL = 1, tailleH = 1;
  function taille(w, h){ tailleL = w; tailleH = h; R.setSize(w, h, false); }
  // trop lent pendant une seconde et demie : moins de points, puis moins d'herbe
  function qualite(dt){ if(!dt || dt > .2) return; if(dt > .03) lent += dt; else lent = Math.max(0, lent - dt * .5); if(lent < 1.5) return; lent = 0; if(ratio > 1){ ratio = Math.max(1, ratio - .3); R.setPixelRatio(ratio); R.setSize(tailleL, tailleH, false); } else for(const h of herbes) if(h.geometry.instanceCount > 1500) h.geometry.instanceCount = Math.floor(h.geometry.instanceCount * .6); }

  // deux petites images qui se répètent : des brins d'herbe vus de dessus, et des taches
  function textures(){
    const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), r = alea(3); x.fillStyle = '#5E5E5E'; x.fillRect(0, 0, n, n); x.lineCap = 'round';
    for(let k = 0; k < 15000; k++){ const px = r() * n, py = r() * n, a = r() * 6.28, l = 3 + r() * 7, v = Math.floor(40 + (k / 15000) * 120 + r() * 60); x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = .8 + r() * 1.5; for(const ox of [-n, 0, n]) for(const oy of [-n, 0, n]){ const qx = px + ox, qy = py + oy; if(qx < -20 || qy < -20 || qx > n + 20 || qy > n + 20) continue; x.beginPath(); x.moveTo(qx, qy); x.quadraticCurveTo(qx + Math.cos(a) * l * .6, qy + Math.sin(a) * l * .6, qx + Math.cos(a + .22) * l, qy + Math.sin(a + .22) * l); x.stroke(); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; U.uBrins.value = t;
    // les taches : trois tailles de bruit qui se répètent sans couture (rouge, vert, bleu)
    const m = 256, d = new Uint8Array(m * m * 4), boucle = (px, py, p, s) => { let v = 0, a = .5; for(let k = 0; k < 4; k++){ const q = p << k, i = Math.floor(px * q), j = Math.floor(py * q), u = px * q - i, w = py * q - j, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w), H = (a1, b1) => h2((a1 % q) + s, (b1 % q) + s * 3); v += a * mix(mix(H(i, j), H(i + 1, j), su), mix(H(i, j + 1), H(i + 1, j + 1), su), sw); a *= .5; } return v / .94; };
    for(let j = 0; j < m; j++) for(let i = 0; i < m; i++){ const k = (j * m + i) * 4; d[k] = 255 * boucle(i / m, j / m, 5, 11); d[k + 1] = 255 * boucle(i / m, j / m, 8, 77); d[k + 2] = 255 * boucle(i / m, j / m, 3, 141); d[k + 3] = 255; }
    const b = new T.DataTexture(d, m, m, T.RGBAFormat); b.wrapS = b.wrapT = T.RepeatWrapping; b.minFilter = T.LinearMipmapLinearFilter; b.magFilter = T.LinearFilter; b.generateMipmaps = true; b.needsUpdate = true; U.uBruit.value = b;
  }

  /* ---------- Une scène neuve ---------- */
  function monde(moment = 'jour'){
    vider(); A = AMBIANCES[moment] || AMBIANCES.jour; scene = new T.Scene(); R.toneMappingExposure = A.expo;
    scene.fog = new T.Fog(A.horizon, A.brume[0], A.brume[1]);
    scene.add(new T.HemisphereLight(A.ciel, A.terre, A.ih)); ciel(); return scene;
  }
  function vider(){ if(soleil) soleil.dispose(); for(const x of jetables) x.dispose(); jetables = []; ombres = []; herbes = []; soleil = dome = null; }
  const garder = (...l) => { jetables.push(...l); return l[0]; };
  function lumiere(o = {}){
    soleil = new T.DirectionalLight(A.soleil, A.is * (o.force || 1)); const d = new T.Vector3(...A.dir).normalize(), c = o.centre || [0, 0, 0], P = o.portee || 40; soleil.position.set(c[0] + d.x * 120, c[1] + d.y * 120, c[2] + d.z * 120); soleil.target.position.set(...c); scene.add(soleil, soleil.target);
    soleil.castShadow = true; const s = soleil.shadow; s.mapSize.set(2048, 2048); s.camera.left = s.camera.bottom = -P; s.camera.right = s.camera.top = P; s.camera.near = 1; s.camera.far = 320; s.bias = -.0006; s.normalBias = .03; s.radius = 2.5; return soleil;
  }

  /* ---------- Le ciel : peint une seule fois dans une image, puis posé sur un dôme ---------- */
  function ciel(){
    const v3 = h => new T.Vector3(...hex(h)), cible = new T.WebGLRenderTarget(2048, 1024, { depthBuffer:false, generateMipmaps:false, minFilter:T.LinearFilter }); garder(cible);
    const m = garder(new T.ShaderMaterial({ depthTest:false, depthWrite:false, toneMapped:false, uniforms:{ haut:{ value:v3(A.haut) }, milieu:{ value:v3(A.milieu) }, horizon:{ value:v3(A.horizon) }, halo:{ value:v3(A.halo) }, nuage:{ value:v3(A.nuage) }, sous:{ value:v3(A.sous) }, dir:{ value:new T.Vector3(...A.dir).normalize() }, couvert:{ value:A.couvert }, etoiles:{ value:A.etoiles } },
      vertexShader:'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader:`precision highp float; varying vec2 v; uniform vec3 haut, milieu, horizon, halo, nuage, sous, dir; uniform float couvert, etoiles;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        float fb(vec2 p){ float s = 0., a = .5; mat2 r = mat2(.8, .6, -.6, .8); for(int k = 0; k < 6; k++){ s += a * n(p); p = r * p * 2.03 + 7.3; a *= .5; } return s; }
        float dens(vec2 p){ vec2 q = vec2(fb(p + 1.7), fb(p + 9.2)); return fb(p + q * .85); }
        void main(){ float az = (v.x - .5) * 6.2831853, el = (v.y - .5) * 3.1415927; vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
          float e = max(0., d.y); vec3 c = mix(horizon, milieu, smoothstep(0., .22, e)); c = mix(c, haut, smoothstep(.16, .85, e));
          float s = max(0., dot(d, dir)); c += halo * (pow(s, 900.) * 1.6 + pow(s, 60.) * .28 + pow(s, 7.) * .16) * mix(1., .55, etoiles);
          if(etoiles > .01){ vec2 g = vec2(az * 60. * cos(el), el * 60.); vec2 ci = floor(g); float r = h(ci); vec2 q = fract(g) - .5 - (vec2(h(ci + 3.1), h(ci + 7.7)) - .5) * .7; c += step(.86, r) * smoothstep(.09, .0, length(q)) * (.35 + .65 * h(ci + 1.3)) * etoiles * smoothstep(.02, .3, e); }
          if(d.y > .015){ vec2 p = d.xz / (d.y + .16) * 1.05; float k = dens(p), k2 = dens(p + dir.xz * .16);
            float a = smoothstep(1. - couvert, 1. - couvert + .2, k) * smoothstep(.015, .17, d.y); float ecl = clamp(.62 + (k - k2) * 3.4, 0., 1.);
            vec3 cn = mix(sous, nuage, ecl); cn += halo * pow(s, 9.) * .3; cn = mix(cn, horizon, (1. - smoothstep(.03, .3, d.y)) * .55); c = mix(c, cn, a * .94); }
          gl_FragColor = vec4(c, 1.); }` }));
    const q = new T.Mesh(garder(new T.PlaneGeometry(2, 2)), m), sc = new T.Scene(); q.frustumCulled = false; sc.add(q); const av = R.getRenderTarget(); R.setRenderTarget(cible); R.render(sc, new T.Camera()); R.setRenderTarget(av);
    const md = garder(new T.ShaderMaterial({ side:T.BackSide, depthWrite:false, depthTest:false, toneMapped:false, uniforms:{ t:{ value:cible.texture }, bas:{ value:v3(A.horizon) } },
      vertexShader:'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:'varying vec3 d; uniform sampler2D t; uniform vec3 bas; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } void main(){ vec3 n = normalize(d); float u = atan(n.x, -n.z) / 6.2831853 + .5, w = asin(clamp(n.y, -1., 1.)) / 3.1415927 + .5; vec3 c = n.y < .002 ? bas : texture2D(t, vec2(u, w)).rgb; gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - .5) / 200., 1.); }' }));
    dome = new T.Mesh(garder(new T.SphereGeometry(1500, 48, 24)), md); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  }

  /* ---------- Les montagnes ----------
     centre [x, z] ; de : le premier rayon ; ouverture : l'angle couvert (autour de −z) ; hauteur : celle des sommets lointains */
  function montagnes(o = {}){
    const cx = o.centre ? o.centre[0] : 0, cz = o.centre ? o.centre[1] : 0, r0 = o.de || 190, r1 = 1430, na = o.finesse || 660, nr = o.rangs || 72, ouv = o.ouverture || Math.PI * 2, Hm = o.hauteur || 430, g = o.graine || 5, bas = o.bas || 0;
    const haut = (x, z) => { const r = Math.hypot(x - cx, z - cz), k1 = lisse(r0, r0 + 230, r), k2 = lisse(r0 + 190, r0 + 850, r); return bas - 3 * (1 - k1) + k1 * (18 + 62 * fbm(x * .0052 + g, z * .0052, 4)) + k2 * Hm * Math.pow(crete(x * .00155 + g * 3.1, z * .00155 + 4.4, 6), 1.25) * 1.25; };
    const N = (na + 1) * (nr + 1), ys = new Float32Array(N), xs = new Float32Array(N), zs = new Float32Array(N), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), idx = [], L = new T.Vector3(...A.dir).normalize(), c = new T.Color(), nuit = A.etoiles >= 1, soir = A.dir[1] < .35;
    const FORET = hex(nuit ? 0x16261F : soir ? 0x3B4A3C : 0x33603F), PRE = hex(nuit ? 0x22361F : soir ? 0x6D6A41 : 0x7FA35B), ROC = hex(nuit ? 0x333C52 : soir ? 0x7A6A78 : 0x858C99), ROC2 = hex(nuit ? 0x262E42 : soir ? 0x5C4E66 : 0x646C80), NEIGE = hex(nuit ? 0x8FA2CC : soir ? 0xFFD9C2 : 0xFFFFFF), OMB = hex(nuit ? 0x3A4A74 : soir ? 0x8A78A8 : 0x9DB4DA), BRUME = hex(A.horizon), BLEU = hex(A.milieu);
    const ray = j => r0 + (r1 - r0) * Math.pow(j / nr, 1.35);
    for(let j = 0; j <= nr; j++) for(let i = 0; i <= na; i++){ const k = j * (na + 1) + i, a = (i / na - .5) * ouv, r = ray(j); xs[k] = cx + Math.sin(a) * r; zs[k] = cz - Math.cos(a) * r; ys[k] = haut(xs[k], zs[k]); }
    for(let j = 0; j <= nr; j++) for(let i = 0; i <= na; i++){
      const k = j * (na + 1) + i, a = (i / na - .5) * ouv, r = ray(j), x = xs[k], z = zs[k], y = ys[k];
      // la pente, prise sur la grille : dans le sens du rayon et dans celui de l'angle
      const j0 = Math.max(0, j - 1), j2 = Math.min(nr, j + 1), i0 = Math.max(0, i - 2), i2 = Math.min(na, i + 2), pr = (ys[j2 * (na + 1) + i] - ys[j0 * (na + 1) + i]) / (ray(j2) - ray(j0)), pa = (ys[j * (na + 1) + i2] - ys[j * (na + 1) + i0]) / ((i2 - i0) / na * ouv * r), sa = Math.sin(a), ca = Math.cos(a), dx = pr * sa + pa * ca, dz = -pr * ca + pa * sa, l = Math.hypot(dx, 1, dz), ny = 1 / l;
      const ens = clamp((-dx * L.x + L.y - dz * L.z) / l, 0, 1), dt = fbm(x * .03, z * .03, 3), gros = fbm(x * .009 + 3, z * .009, 3);
      let q = melange(FORET, PRE, lisse(.47, .62, gros) * .9); q = melange(q, melange(ROC, ROC2, dt), clamp(lisse(105, 190, y + (dt - .5) * 90) + lisse(.62, .4, ny), 0, 1));
      const nv = lisse(-.12, .16, (y - 205) / 260 + (ny - .66) * .75 + (dt - .5) * .5) * lisse(150, 235, y);
      q = melange(q, melange(OMB, NEIGE, lisse(.12, .6, ens)), nv);
      const lum = nv > .5 ? 1 : .5 + .75 * ens; q = [q[0] * mix(lum, 1, nv), q[1] * mix(lum, 1, nv), q[2] * mix(lum, 1, nv)];
      const br = clamp(1 - Math.exp(-(r - r0 * .4) / 1050), 0, .82) * clamp(1.15 - y / 900, .5, 1); q = melange(q, melange(BRUME, BLEU, .42), br); q = melange(q, BRUME, lisse(60, -5, y) * lisse(300, 900, r) * .5);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; c.setRGB(clamp(q[0], 0, 1), clamp(q[1], 0, 1), clamp(q[2], 0, 1), T.SRGBColorSpace); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    for(let j = 0; j < nr; j++) for(let i = 0; i < na; i++){ const a = j * (na + 1) + i, b = a + 1, d = a + na + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
    const G = garder(new T.BufferGeometry()); G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setAttribute('color', new T.BufferAttribute(col, 3)); G.setIndex(idx);
    const m = new T.Mesh(G, garder(new T.MeshBasicMaterial({ vertexColors:true, fog:false, toneMapped:false, side:T.DoubleSide }))); m.frustumCulled = false; scene.add(m); return m;
  }

  /* ---------- Le sol et l'herbe ----------
     couleur : un morceau de GLSL qui donne « vec3 sol(vec3 w) », la couleur du sol au point w du monde (en lumière, pas en sRGB) ;
     il peut se servir de tache(p) (0 à 1) ; le sol et les brins partagent cette couleur, donc ils se fondent. */
  const GLSL = `uniform float uTemps; uniform vec2 uVent, uCentre; uniform sampler2D uBrins, uBruit;
    vec3 rgb(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
    vec3 taches(vec2 p){ return vec3(texture2D(uBruit, p * .19).r, texture2D(uBruit, p * .037).g, texture2D(uBruit, p * .009).b); }\n`;
  const uniformes = s => { for(const k in U) s.uniforms[k] = U[k]; };
  function herbeSol(couleur, o = {}){
    const m = garder(new T.MeshLambertMaterial({ color:0xffffff })), det = (o.detail ?? .55).toFixed(2);
    m.onBeforeCompile = s => { uniformes(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\n' + GLSL + couleur).replace('#include <color_fragment>', `vec3 base = sol(vW); float b1 = texture2D(uBrins, vW.xz * .42).r, b2 = texture2D(uBrins, vW.zx * .13 + .37).r; float dv = length(vViewPosition); base *= 1. + ((b1 - .47) * 1.5 * exp(-dv * .035) + (b2 - .47) * .8 * exp(-dv * .012)) * ${det}; diffuseColor.rgb = base;`).replace('varying vec3 vViewPosition;', 'varying vec3 vViewPosition;'); };
    m.customProgramCacheKey = () => 'sol' + couleur + det; return m;
  }
  // liste : [x, y, z, hauteur] par touffe ; ou null avec suivre:{ n, cote, h } : l'herbe suit la caméra (terrain plat)
  function brins(couleur, liste, o = {}){
    const n = liste ? liste.length : o.n, r = alea(o.graine || 9), parT = o.lames || 5, sv = [], cote = o.cote || 14;
    const G = garder(new T.InstancedBufferGeometry()); for(let k = 0; k < parT; k++){ const a = k / parT * 6.28 + r() * .8, d = r() * (o.etale || .035), l = o.large || .006, h = .65 + r() * .35, px = Math.cos(a) * d, pz = Math.sin(a) * d, b = r() * 6.28, ux = Math.cos(b) * l, uz = Math.sin(b) * l, pen = .22 + r() * .3; for(const [u, v] of [[-1, 0], [1, 0], [0, 1]]) sv.push(px + ux * u * (1 - v) + Math.cos(a) * pen * v * .4, h * v, pz + uz * u * (1 - v) + Math.sin(a) * pen * v * .4); }
    G.setAttribute('position', new T.Float32BufferAttribute(sv, 3)); const nor = []; for(let i = 0; i < sv.length; i += 3) nor.push(0, 1, 0); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    const pl = new Float32Array(n * 4); for(let i = 0; i < n; i++){ if(liste) pl.set(liste[i], i * 4); else pl.set([r() * cote, 0, r() * cote, (o.h || .05) * (.6 + r() * .7)], i * 4); } G.setAttribute('aPose', new T.InstancedBufferAttribute(pl, 4)); G.instanceCount = n;
    const m = garder(new T.MeshLambertMaterial({ color:0xffffff, side:T.DoubleSide })), wrap = liste ? 'vec3 pi = aPose.xyz;' : `vec3 pi = vec3(mod(aPose.x - uCentre.x, ${cote.toFixed(1)}) - ${(cote / 2).toFixed(1)} + uCentre.x, 0., mod(aPose.z - uCentre.y, ${cote.toFixed(1)}) - ${(cote / 2).toFixed(1)} + uCentre.y); float bord = 1. - smoothstep(${(cote * .36).toFixed(2)}, ${(cote * .5).toFixed(2)}, length(pi.xz - uCentre));`;
    m.onBeforeCompile = s => { uniformes(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aPose; varying vec3 vW; varying float vH, vR; uniform float uTemps; uniform vec2 uVent, uCentre;`).replace('#include <begin_vertex>', `${wrap} float ta = aPose.w${liste ? '' : ' * bord'}, an = fract(sin(dot(aPose.xz, vec2(12.9, 78.2))) * 437.5) * 6.28, ca = cos(an), sa = sin(an); vec3 q = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) ; q.xz *= mix(1., ta * ${(1 / (o.ref || .06)).toFixed(1)}, .5); q.y *= ta;
          float f = length(uVent), on = sin(uTemps * (1.6 + f * .35) + pi.x * .55 + pi.z * .4) * .5 + sin(uTemps * (3.1 + f * .6) + pi.x * 1.7 - pi.z * 1.3) * .25; q.xz += uVent * (.055 + on * .06) * position.y * ta * 2.6 + vec2(on, -on) * .05 * position.y * ta; q.y -= f * .012 * position.y * ta; vec3 transformed = pi + q; vW = transformed; vH = position.y; vR = fract(an * 3.7);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying float vH, vR;\n' + GLSL + couleur).replace('#include <color_fragment>', `vec3 base = sol(vW); base *= mix(${(o.sombre ?? .5).toFixed(2)}, ${(o.clair ?? 1.35).toFixed(2)}, vH) * (.85 + .3 * vR); base = mix(base, base * vec3(1.22, 1.1, .62), vH * vR * .5); diffuseColor.rgb = base;`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);'); };
    m.customProgramCacheKey = () => 'brins' + couleur + wrap + (o.sombre || '') + (o.clair || '') + (o.ref || '');
    const M = new T.Mesh(G, m); M.frustumCulled = false; M.receiveShadow = true; scene.add(M); herbes.push(M); return M;
  }

  /* ---------- Des formes fondues en une seule, avec leur couleur ---------- */
  function fondre(morceaux){
    const pos = [], nor = [], col = [], c = new T.Color(); for(const [g0, f] of morceaux){ const g = g0.index ? g0.toNonIndexed() : g0, a = g.attributes.position.array, n = g.attributes.normal.array; for(let i = 0; i < a.length; i += 3){ pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); const q = f(a[i], a[i + 1], a[i + 2], n[i + 1]); c.setRGB(clamp(q[0], 0, 1), clamp(q[1], 0, 1), clamp(q[2], 0, 1), T.SRGBColorSpace); col.push(c.r, c.g, c.b); } g.dispose(); g0.dispose(); }
    const G = garder(new T.BufferGeometry()); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return G;
  }
  // semer : la même forme à beaucoup d'endroits. liste : { x, y, z, t (taille), r (0 à 1), sy }
  function semer(G, mat, liste, o = {}){
    if(!liste.length) return null; const im = new T.InstancedMesh(G, mat, liste.length), m = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), s = new T.Vector3(), Y = new T.Vector3(0, 1, 0), c = new T.Color();
    liste.forEach((a, k) => { v.set(a.x, a.y, a.z); q.setFromAxisAngle(Y, a.r * 6.28); s.set(a.t, a.t * (a.sy || 1), a.t); im.setMatrixAt(k, m.compose(v, q, s)); if(o.teinte){ const w = (a.r * 7.3) % 1; c.setRGB(1 + (w - .5) * o.teinte * 1.2, 1 + (w - .5) * o.teinte, 1 - (w - .5) * o.teinte); im.setColorAt(k, c); } });
    im.castShadow = o.ombre !== false; im.receiveShadow = !!o.recoit; im.frustumCulled = false; scene.add(im); jetables.push(im); return im;
  }
  // l'ombre douce au pied des arbres et des objets : une tache sombre posée au sol
  let texOmbre = null;
  function pieds(liste, force = .5){ if(!liste.length) return; if(!texOmbre){ const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), d = x.createRadialGradient(32, 32, 2, 32, 32, 31); d.addColorStop(0, 'rgba(8,20,14,1)'); d.addColorStop(.5, 'rgba(8,20,14,.55)'); d.addColorStop(1, 'rgba(8,20,14,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 64); texOmbre = new T.CanvasTexture(c); }
    const g = garder(new T.PlaneGeometry(2, 2)); g.rotateX(-Math.PI / 2); const m = garder(new T.MeshBasicMaterial({ map:texOmbre, transparent:true, opacity:force, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 })); const im = semer(g, m, liste, { ombre:false }); if(im) im.renderOrder = 1; return im; }

  /* ---------- La végétation ---------- */
  function matVegetal(o = {}){ const m = garder(new T.MeshLambertMaterial(Object.assign({ vertexColors:true }, o))); m.onBeforeCompile = s => { s.uniforms.uTemps = U.uTemps; s.uniforms.uVent = U.uVent; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTemps; uniform vec2 uVent;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph = instanceMatrix[3][0] * .37 + instanceMatrix[3][2] * .23, hb = max(0., position.y - .6), am = (.0035 + length(uVent) * .0014) * hb; transformed.x += (sin(uTemps * 1.25 + ph) + .4 * sin(uTemps * 2.9 + ph * 2. + position.y)) * am; transformed.z += cos(uTemps * 1.05 + ph) * am * .7;\n#endif`); }; m.customProgramCacheKey = () => 'vegetal'; return m; }
  // un sapin : des étages de branches dentelées qui retombent, sombres au creux et claires au bout
  function formeSapin(graine){
    const r = alea(graine), pos = [], M = [], n = 9, H = 6.2, dents = 11, S = [];
    const tr = new T.CylinderGeometry(.09, .22, 1.6, 7); tr.translate(0, .7, 0); M.push([tr, (x, y) => melange(hex(0x3B2A1E), hex(0x6B4B33), clamp(y / 1.4, 0, 1))]);
    for(let e = 0; e < n; e++){ const u = e / (n - 1), y0 = .75 + u * (H - 1.35), ra = mix(1.75, .28, Math.pow(u, .9)), ha = mix(1.35, .85, u), dec = r() * 6; for(let k = 0; k < dents; k++){ const a0 = dec + (k - .5) / dents * 6.283, a1 = dec + k / dents * 6.283, a2 = dec + (k + .5) / dents * 6.283, rp = ra * (.86 + r() * .28), rc = ra * .6, yp = y0 - .16 - r() * .14, yc = y0 + .1, so = [0, y0 + ha, 0], p1 = [Math.cos(a0) * rc, yc, Math.sin(a0) * rc], p2 = [Math.cos(a1) * rp, yp, Math.sin(a1) * rp], p3 = [Math.cos(a2) * rc, yc, Math.sin(a2) * rc], ce = [0, y0 + .12, 0]; S.push([so, p2, p1], [so, p3, p2], [ce, p1, p2], [ce, p2, p3]); } }
    for(const t of S) for(const p of t) pos.push(...p); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const nn = []; for(let i = 0; i < pos.length; i += 3){ const l = Math.hypot(pos[i], pos[i + 2]) || .01, ny = .55 + (l < .02 ? .4 : 0), k = Math.hypot(pos[i] / l * .85, ny, pos[i + 2] / l * .85); nn.push(pos[i] / l * .85 / k, ny / k, pos[i + 2] / l * .85 / k); } g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
    const CR = hex(0x16331F), BO = hex(0x3F7440), PO = hex(0x82A85A); M.push([g, (x, y, z) => { const u = clamp((y - .6) / H, 0, 1), ra = mix(1.75, .28, u), k = clamp(Math.hypot(x, z) / ra, 0, 1.1), v = h2(Math.round(x * 90), Math.round(z * 90)); return melange(melange(CR, BO, lisse(.1, .8, k)), PO, lisse(.75, 1.05, k) * (.35 + .5 * v)); }]); return fondre(M);
  }
  let texFeuilles = null;
  function feuilles(){ if(texFeuilles) return texFeuilles; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = alea(21); for(let k = 0; k < 74; k++){ const a = r() * 6.28, d = Math.sqrt(r()) * 50, v = 150 + r() * 105; x.save(); x.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); x.rotate(r() * 6.28); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.ellipse(0, 0, 10 + r() * 4, 4.6 + r() * 2, 0, 0, 7); x.fill(); x.restore(); } texFeuilles = new T.CanvasTexture(c); return texFeuilles; }
  // un feuillu : le tronc et ses branches, une boule de feuilles bosselée, et des bouquets de feuilles autour pour casser le contour
  function formeFeuillu(graine, bouleau){
    const r = alea(graine), M = [], F = { pos:[], nor:[], uv:[], col:[] }, B = [], c = new T.Color(), tr = new T.CylinderGeometry(.1, bouleau ? .14 : .24, 3, 8); tr.translate(0, 1.4, 0); M.push([tr, (x, y) => { if(bouleau) return h2(Math.round(y * 9), Math.round(x * 12)) > .72 ? hex(0x3A3632) : hex(0xE6E2D8); return melange(hex(0x4A3524), hex(0x7B5B40), clamp(y / 2.6, 0, 1)); }]);
    for(let k = 0; k < 5; k++){ const a = k / 5 * 6.28 + r(), g = new T.CylinderGeometry(.03, .07, 1.5, 5); g.translate(0, .75, 0); g.rotateZ(.75); g.rotateY(-a); g.translate(0, 1.9 + k * .16, 0); M.push([g, () => hex(bouleau ? 0xC9C4B8 : 0x5E432E)]); }
    const nb = bouleau ? 7 : 9; for(let k = 0; k < nb; k++){ const u = k / nb, a = k * 2.4, d = k ? (bouleau ? .75 : 1.15) * Math.sqrt(u) + .25 : 0; B.push([Math.cos(a) * d, (bouleau ? 3.3 : 3.1) + r() * 1.3 + (k ? 0 : .8), Math.sin(a) * d, (bouleau ? .62 : .86) + r() * .32]); }
    const S = hex(bouleau ? 0x4E7A33 : 0x234F2A), L = hex(bouleau ? 0x9CC257 : 0x5E9B45), V = hex(bouleau ? 0xD7E389 : 0x9CCB63), y0 = 2.1, teinte = (x, y, z, ny) => { const u = clamp((y - y0) / 3.2, 0, 1), v = h2(Math.round(x * 40), Math.round(z * 40 + y * 13)); return melange(melange(S, L, lisse(0, .75, u * .7 + ny * .28 + .1)), V, lisse(.55, 1.2, u + ny * .3) * (.3 + .6 * v)); };
    for(const [bx, by, bz, br] of B){ const g = new T.IcosahedronGeometry(br, 1), p = g.attributes.position.array, n = g.attributes.normal.array; for(let i = 0; i < p.length; i += 3){ const w = 1 + (fbm(p[i] * 2.1 + bx * 5 + 40, p[i + 1] * 2.1 + p[i + 2] * 1.7 + 40, 3) - .45) * .55; p[i] = p[i] * w + bx; p[i + 1] = p[i + 1] * w * .88 + by; p[i + 2] = p[i + 2] * w + bz; const dx = p[i], dy = (p[i + 1] - 3.4), dz = p[i + 2], l = Math.hypot(dx, dy, dz) || 1; n[i] = mix(n[i], dx / l, .55); n[i + 1] = mix(n[i + 1], dy / l, .55); n[i + 2] = mix(n[i + 2], dz / l, .55); } M.push([g, teinte]);
      const nf = 26; for(let q = 0; q < nf; q++){ const th = r() * 6.28, ph = Math.acos(1 - 1.75 * r()), nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th), px = bx + nx * br * 1.02, py = by + ny * br * .9, pz = bz + nz * br * 1.02, t = .24 + r() * .2, a = new T.Vector3(r() - .5, r() - .5, r() - .5).normalize(), b = new T.Vector3(nx, ny, nz).cross(a).normalize(), e = new T.Vector3(nx, ny, nz).cross(b).normalize().addScaledVector(new T.Vector3(nx, ny, nz), .5).normalize(), co = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; const cq = teinte(px, py + .15, pz, ny); c.setRGB(clamp(cq[0] * 1.16, 0, 1), clamp(cq[1] * 1.16, 0, 1), clamp(cq[2] * 1.1, 0, 1), T.SRGBColorSpace); for(const [u, v] of co){ F.pos.push(px + (b.x * u + e.x * v) * t, py + (b.y * u + e.y * v) * t, pz + (b.z * u + e.z * v) * t); F.nor.push(nx, Math.max(.15, ny), nz); F.uv.push(u * .5 + .5, v * .5 + .5); F.col.push(c.r, c.g, c.b); } } }
    const G2 = garder(new T.BufferGeometry()); G2.setAttribute('position', new T.Float32BufferAttribute(F.pos, 3)); G2.setAttribute('normal', new T.Float32BufferAttribute(F.nor, 3)); G2.setAttribute('uv', new T.Float32BufferAttribute(F.uv, 2)); G2.setAttribute('color', new T.Float32BufferAttribute(F.col, 3)); return [fondre(M), G2];
  }
  // liste : { x, y, z, t, r } ; f : feuillu (sinon sapin)
  function arbres(liste, o = {}){
    const sp = liste.filter(a => !a.f), fe = liste.filter(a => a.f && a.r < .6), bo = liste.filter(a => a.f && a.r >= .6), m = matVegetal(), mf = matVegetal({ map:feuilles(), alphaTest:.45, side:T.DoubleSide });
    for(const k of [0, 1]) semer(formeSapin(k + 4), m, sp.filter((_, i) => i % 2 === k), { teinte:.16, ombre:o.ombre });
    for(const [l, b] of [[fe, false], [bo, true]]) if(l.length){ const [g1, g2] = formeFeuillu(b ? 31 : 12, b); semer(g1, m, l, { teinte:.18, ombre:o.ombre }); semer(g2, mf, l, { teinte:.18, ombre:false }); }
    pieds(liste.map(a => ({ x:a.x, y:a.y + .12, z:a.z, t:a.t * 2.1, r:a.r })), .55);
  }
  function rochers(liste){ const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position.array; for(let i = 0; i < p.length; i += 3){ const w = .78 + fbm(p[i] * 1.6 + 9, p[i + 1] * 1.6 + p[i + 2] * 1.3 + 5, 4) * .55; p[i] *= w; p[i + 1] = Math.max(-.3, p[i + 1] * w * .68); p[i + 2] *= w * .9; } g.computeVertexNormals(); const G = fondre([[g, (x, y, z, ny) => { const v = fbm(x * 5 + 3, z * 5 + y * 4, 3); return melange(melange(hex(0x6C7078), hex(0xA9ACB2), clamp(ny * .6 + v * .6, 0, 1)), hex(0x7C9152), lisse(.62, .95, ny) * lisse(.42, .6, v)); }]]);
    semer(G, garder(new T.MeshLambertMaterial({ vertexColors:true })), liste.map(a => ({ ...a, y:a.y + .12 * a.t })), { recoit:true }); pieds(liste.map(a => ({ x:a.x, y:a.y + .06, z:a.z, t:a.t * 1.35, r:a.r })), .5); }
  // de petites fleurs des alpages : une tige et cinq pétales
  function fleurs(liste){ const COUL = [0xFFFFFF, 0xFFD23F, 0x6C7BE8, 0xF2718F, 0xB56BE0]; COUL.forEach((co, k) => { const M = [], ti = new T.CylinderGeometry(.004, .005, .24, 4); ti.translate(0, .12, 0); M.push([ti, () => hex(0x4F8A3A)]); for(let q = 0; q < 5; q++){ const g = new T.CircleGeometry(.026, 6); g.scale(1, .62, 1); g.translate(.026, 0, 0); g.rotateX(-Math.PI / 2 + .25); g.rotateY(q / 5 * 6.283); g.translate(0, .24, 0); M.push([g, () => hex(co)]); } const ce = new T.SphereGeometry(.012, 6, 4); ce.translate(0, .245, 0); M.push([ce, () => hex(k === 1 ? 0xE88A1A : 0xFFC93C)]); const m = matVegetal({ side:T.DoubleSide }); semer(fondre(M), m, liste.filter((_, i) => i % COUL.length === k), { ombre:false }); }); }

  /* ---------- Chaque image ---------- */
  // les ombres qui ne bougent pas : on ne les recalcule qu'à la demande (majOmbres), sinon trois fois au début de la scène
  let figees = 0; const ombresFixes = () => { R.shadowMap.autoUpdate = false; figees = 3; }, majOmbres = () => { figees = Math.max(figees, 1); };
  function image(dt, cam, vent = [1, 0]){ if(figees > 0){ figees--; R.shadowMap.needsUpdate = true; } U.uTemps.value += dt; U.uVent.value.lerp(new T.Vector2(clamp(vent[0], -9, 9), clamp(vent[1], -9, 9)), Math.min(1, dt * 1.5 + (dt ? 0 : 1))); if(dome){ dome.position.copy(cam.position); dome.rotation.y -= dt * .0016; } qualite(dt); }

  return { rendu, taille, monde, lumiere, montagnes, herbeSol, brins, arbres, rochers, fleurs, semer, pieds, fondre, matVegetal, image, ombresFixes, majOmbres, garder, hex, melange, lisse, alea, bruit, fbm, AMBIANCES, U, get A(){ return A; }, get rendeur(){ return R; }, get soleil(){ return soleil; } };
})();
