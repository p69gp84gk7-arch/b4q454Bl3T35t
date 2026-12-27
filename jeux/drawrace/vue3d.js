/* Draw Race : la course en 3D (Three.js), en style « dessin animé » doux (ombrage en tons légers, contours fins dans la couleur de chaque objet), comme les autres jeux.
   Un petit diorama vivant : la piste, le décor (arbres, immeubles, eau, tribunes qui s'agitent, drapeaux, nuages, grande roue…),
   des voitures à l'échelle de la piste (une par catégorie), et une caméra qui suit un véhicule toujours de trois quarts.
   Deux vues : « suivi » (caméra de course) et « dessus » (la vue d'ensemble, qui se superpose exactement au dessin du tracé en 2D).
   Repère : x, z = les coordonnées du jeu (x vers la droite, y du jeu vers z) multipliées par S (mètres par unité du jeu) ; y = la hauteur. */
window.DRAWRACE_3D = (() => {
  'use strict';
  const S = .16, LARG = 80 * S, W = 1000 * S, H = 600 * S;       // 1 unité du jeu = 16 cm : la piste fait 12,8 m, une monoplace 4,8 m
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  let T3 = null, R = null, scene = null, cam = null, ok = false, cv3 = null, DEGRADE = null, CONTOUR = null, ENCRE = null;
  let monde = null, vue = 'dessus', preset = 0, cw = 1, ch = 1, actif = false, raf = 0, dernier = 0, temps = 0;
  const cam0 = { x:0, z:0, yaw:0, init:true, fov:50 };
  let voitures = new Map(), tags = new Map(), conteneurTags = null, E = { voitures:[], fumee:[], w:0, feux:0, suivre:null, t:0 };
  let anim = { drapeaux:[], nuages:[], roues:[], bateaux:[], foule:null, eau:null, lampes:[], feux:[], pluie:null, particules:null };

  /* ---------- Les formes (comme un dessin) ---------- */
  const toon = o => new T3.MeshToonMaterial(Object.assign({ gradientMap:DEGRADE }, o));
  function geom(f, d, e = 0){
    switch(f){
      case 'boite': return new T3.BoxGeometry(d[0] + 2 * e, d[1] + 2 * e, d[2] + 2 * e);
      case 'cyl': return new T3.CylinderGeometry(d[0] + e, d[1] + e, d[2] + 2 * e, d[3] || 10);
      case 'cone': return new T3.ConeGeometry(d[0] + e, d[1] + 2 * e, d[2] || 8);
      case 'boule': { const g = new T3.IcosahedronGeometry(d[0] + e, d[1] || 0); if(d[1]){ const p = g.attributes.position, n = g.attributes.normal, v = new T3.Vector3(); for(let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); } } return g; }      // une boule (pas un rocher) : bien lisse, sans facettes
      case 'tore': return new T3.TorusGeometry(d[0], d[1] + e, 6, d[2] || 14);
    }
  }
  function matrice(p){
    const q = new T3.Quaternion().setFromEuler(new T3.Euler(...(p.r || [0, 0, 0]), 'YXZ'));
    return new T3.Matrix4().compose(new T3.Vector3(...(p.p || [0, 0, 0])), q, new T3.Vector3(...(p.s || [1, 1, 1])));
  }
  // sat : une saturation (0 à 1) appliquée aux couleurs : le décor est plus doux que les voitures
  // trait : pour un contour ; la couleur de la pièce, en plus foncé et un peu bleuté (jamais du noir)
  function fusion(pieces, e = 0, sat = 1, trait = false){
    const pos = [], nor = [], col = [], c = new T3.Color(), hsl = {};
    for(const p of pieces){
      let g = geom(p.f, p.d, e); g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(matrice(p));
      const a = g.attributes.position.array, n = g.attributes.normal.array; c.set(p.c ?? 0xffffff); if(sat < 1){ c.getHSL(hsl); c.setHSL(hsl.h, hsl.s * sat, hsl.l * .97 + .03); } if(trait) c.lerp(ENCRE, .5);
      for(let i = 0; i < a.length; i += 3){ pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
      g.dispose();
    }
    const out = new T3.BufferGeometry();
    out.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return out;
  }
  // un objet : sa forme colorée et son contour (la même forme, à peine plus grosse, vue de l'intérieur)
  function objet(pieces, e = .05, mat = null){
    const gr = new T3.Group();
    gr.add(new T3.Mesh(fusion(pieces), mat || toon({ vertexColors:true })), new T3.Mesh(fusion(pieces, e * .42, 1, true), CONTOUR));
    return gr;
  }
  const nu = (hex, f) => { const c = new T3.Color(hex); if(f > 0) c.lerp(new T3.Color(0xffffff), f); else c.lerp(new T3.Color(0x000000), -f); return c.getHex(); };

  /* ---------- Les voitures : une par catégorie ---------- */
  // des pièces symétriques (miroir sur l'axe de la voiture) : une rotation autour de x ou de y change de signe dans le miroir
  const sym = (P, p) => { P.push(p); P.push(Object.assign({}, p, { p:[p.p[0], p.p[1], -p.p[2]], r:p.r ? [-p.r[0], -p.r[1], p.r[2]] : undefined })); };
  const MODELES = {
    f1(c){
      const d = nu(c, -.45), cl = nu(c, .35), K = 0x17181C, N = 0x2A2C33, Wh = 0xFFFFFF, G = 0x1B2634, P = [];
      P.push({ f:'boite', d:[4.1, .06, 1.4], p:[0, .1, 0], c:K }, { f:'boite', d:[.9, .22, 1.1], p:[-2.0, .22, 0], r:[0, 0, .35], c:K },            // le fond plat et le diffuseur
        { f:'boite', d:[2.5, .42, .66], p:[-.15, .36, 0], c }, { f:'boule', d:[.5, 1], p:[1.35, .33, 0], s:[2.2, .45, .62], c }, { f:'cone', d:[.2, 1.1, 10], p:[2.0, .3, 0], r:[0, 0, -Math.PI / 2], c },    // la coque et le nez
        { f:'boule', d:[.34, 1], p:[-.3, .66, 0], s:[1.5, .7, .9], c:G }, { f:'boule', d:[.2, 1], p:[-.28, .72, 0], c:Wh },                                // l'habitacle et le casque
        { f:'tore', d:[.26, .028, 10], p:[-.05, .73, 0], r:[Math.PI / 2, 0, 0], c:N }, { f:'boite', d:[.06, .2, .05], p:[.28, .62, 0], c:N },                // le halo
        { f:'boite', d:[1.2, .5, .34], p:[-1.25, .5, 0], c }, { f:'boite', d:[1.3, .46, .03], p:[-1.4, .8, 0], c:cl },                                  // le capot moteur et l'aileron de requin
        { f:'boite', d:[.45, .3, .34], p:[-.35, .8, 0], c:K },                                                                                       // la prise d'air
        { f:'boite', d:[.5, .05, 1.42], p:[-2.2, .99, 0], c }, { f:'boite', d:[.42, .05, 1.42], p:[-2.12, .86, 0], c:cl }, { f:'boite', d:[.12, .46, .1], p:[-2.1, .6, 0], c:N },
        { f:'boite', d:[.06, .12, .3], p:[-2.42, .5, 0], c:0xFF2A2A },                                                                               // le feu arrière
        { f:'boite', d:[.5, .05, 1.9], p:[2.28, .13, 0], c }, { f:'boite', d:[.4, .04, 1.9], p:[2.2, .2, 0], c:cl }, { f:'boite', d:[.3, .04, 1.9], p:[2.14, .27, 0], c:d }, { f:'boite', d:[.1, .2, .1], p:[1.65, .22, 0], c:N },
        { f:'boite', d:[.5, .22, .04], p:[-.05, .18, 0], c:Wh }, { f:'boite', d:[1.9, .02, .16], p:[.1, .6, 0], c:Wh }, { f:'boite', d:[.3, .22, .02], p:[.3, .58, .01], c:K });   // les bandes et le numéro
      for(const z of [1, -1]){
        P.push({ f:'boite', d:[1.4, .38, .46], p:[-.3, .34, .62 * z], c:d }, { f:'boite', d:[.22, .24, .38], p:[.38, .4, .62 * z], c:K }, { f:'boite', d:[.5, .7, .04], p:[-2.2, .78, .73 * z], c:d },
          { f:'boite', d:[.55, .18, .04], p:[2.28, .2, .94 * z], c:d }, { f:'boite', d:[.3, .08, .08], p:[.2, .74, .34 * z], c:K },
          { f:'boite', d:[.05, .05, .62], p:[1.55, .3, .66 * z], r:[0, 0, .2], c:N }, { f:'boite', d:[.05, .05, .62], p:[-1.5, .32, .7 * z], c:N }, { f:'boite', d:[.05, .05, .62], p:[1.55, .2, .66 * z], c:N });   // les triangles de suspension
      }
      return { L:4.8, pieces:P, roues:[{ x:1.55, z:.98, r:.34, w:.38, av:1 }, { x:1.55, z:-.98, r:.34, w:.38, av:1 }, { x:-1.45, z:1.02, r:.4, w:.5 }, { x:-1.45, z:-1.02, r:.4, w:.5 }], flamme:[-2.4, .55, 0], frein:[-2.45, .85, 0, .9], bague:true };
    },
    rallye(c){
      const d = nu(c, -.45), cl = nu(c, .3), K = 0x17181C, V = 0x1B2634, Wh = 0xFFFFFF, J = 0xFFF1B0, B = 0x6B4A2E, P = [];
      P.push({ f:'boite', d:[3.9, .5, 1.78], p:[0, .56, 0], c }, { f:'boite', d:[1.1, .2, 1.74], p:[1.4, .88, 0], r:[0, 0, -.12], c }, { f:'boite', d:[.5, .1, 1.7], p:[-1.7, .84, 0], c },        // la caisse, le capot, le coffre
        { f:'boite', d:[1.6, .08, 1.5], p:[-.1, 1.4, 0], c:Wh }, { f:'boite', d:[1.7, .5, 1.5], p:[-.2, 1.12, 0], c:d },                                                                 // le toit blanc et la cabine
        { f:'boite', d:[.06, .46, 1.4], p:[.7, 1.12, 0], r:[0, 0, .6], c:V }, { f:'boite', d:[.06, .4, 1.36], p:[-1.1, 1.12, 0], r:[0, 0, -.6], c:V },                                    // pare-brise et lunette
        { f:'boite', d:[.5, .08, .5], p:[-.3, 1.5, 0], c:Wh }, { f:'boite', d:[.4, .3, 1.84], p:[1.98, .38, 0], c:K }, { f:'boite', d:[.3, .3, 1.84], p:[-1.98, .38, 0], c:K },             // l'écope de toit, les pare-chocs
        { f:'boite', d:[.46, .06, 1.75], p:[-2.0, 1.12, 0], c:d }, { f:'boite', d:[.1, .06, 1.2], p:[2.0, .5, 0], c:0x2B2D33 },                                                              // l'aileron, la calandre
        { f:'boite', d:[.12, .1, .12], p:[2.1, .36, .5], c:0xD7263D }, { f:'boite', d:[.14, .1, .14], p:[-2.1, .36, -.5], c:K });                                                           // l'anneau de remorquage, l'échappement
      for(let k = 0; k < 4; k++) P.push({ f:'cyl', d:[.1, .1, .1, 8], p:[.55, 1.52, -.45 + k * .3], c:J });          // la rampe de phares
      for(const z of [1, -1]){
        P.push({ f:'boite', d:[1.5, .04, .08], p:[-.15, 1.12, .76 * z], c:V }, { f:'boite', d:[.9, .4, .03], p:[.0, 1.12, .76 * z], c:V }, { f:'boite', d:[.03, .4, .7], p:[-.15, 1.12, .76 * z], c:d },   // les vitres et la porte
          { f:'cyl', d:[.28, .28, .03, 14], p:[-.2, .66, .91 * z], r:[Math.PI / 2, 0, 0], c:Wh }, { f:'boite', d:[1.1, .1, .06], p:[1.2, .52, .91 * z], c:d }, { f:'boite', d:[1.1, .1, .06], p:[-1.25, .52, .91 * z], c:d },
          { f:'boite', d:[.5, .5, .14], p:[1.25, .66, .86 * z], c:d }, { f:'boite', d:[.5, .5, .14], p:[-1.3, .66, .86 * z], c:d },        // les ailes élargies
          { f:'boite', d:[.14, .12, .3], p:[1.98, .64, .6 * z], c:J }, { f:'boite', d:[.1, .1, .22], p:[1.98, .5, .72 * z], c:0xFFCC33 }, { f:'boite', d:[.06, .12, .3], p:[-1.98, .66, .6 * z], c:0xFF2A2A },
          { f:'boite', d:[.2, .12, .24], p:[.62, 1.02, .88 * z], c:K }, { f:'boite', d:[.36, .28, .05], p:[-1.68, .26, .88 * z], c:K },      // le rétroviseur et la bavette
          { f:'boite', d:[.9, .16, .03], p:[-.4, .32, .9 * z], c:B }, { f:'boite', d:[.5, .22, .03], p:[1.2, .34, .91 * z], c:B });     // la boue sur les flancs
      }
      return { L:3.9, pieces:P, roues:[{ x:1.25, z:.88, r:.34, w:.3, av:1 }, { x:1.25, z:-.88, r:.34, w:.3, av:1 }, { x:-1.3, z:.88, r:.34, w:.3 }, { x:-1.3, z:-.88, r:.34, w:.3 }], flamme:[-2.1, .4, -.5], frein:[-2.04, .66, 0, 1.4] };
    },
    endurance(c){
      const d = nu(c, -.45), cl = nu(c, .35), K = 0x17181C, V = 0x1F2D3D, Wh = 0xFFFFFF, N = 0x2A2C33, P = [];
      P.push({ f:'boite', d:[4.7, .26, 1.72], p:[0, .22, 0], c }, { f:'boite', d:[1.5, .16, 1.5], p:[2.2, .18, 0], c:d }, { f:'boite', d:[1.2, .2, 1.3], p:[-2.1, .46, 0], c },       // le plancher, le museau, la queue
        { f:'boule', d:[.6, 1], p:[.3, .64, 0], s:[1.7, .72, 1.05], c:V }, { f:'boule', d:[.5, 1], p:[.25, .72, -.2], s:[.9, .12, .5], c:0x6B7F96 },                                       // la verrière et son reflet
        { f:'boite', d:[1.6, .34, .96], p:[-.9, .5, 0], c }, { f:'boite', d:[1.3, .5, .05], p:[-1.95, .74, 0], c:d },                                                                 // le capot et la dérive
        { f:'boite', d:[.55, .05, 1.9], p:[-2.3, 1.02, 0], c }, { f:'boite', d:[.1, .5, .1], p:[-2.1, .74, .6], c:N }, { f:'boite', d:[.1, .5, .1], p:[-2.1, .74, -.6], c:N },           // l'aileron arrière
        { f:'boite', d:[.5, .05, 1.9], p:[2.5, .08, 0], c:K }, { f:'boite', d:[.8, .1, .9], p:[0, .4, 0], c:Wh }, { f:'boite', d:[2.4, .02, .22], p:[-.3, .8, 0], c:Wh },
        { f:'boite', d:[.06, .1, 1.3], p:[2.56, .26, 0], c:0xFFF8D0 }, { f:'boite', d:[.06, .1, 1.5], p:[-2.5, .52, 0], c:0xFF2A2A },                                                   // les feux
        { f:'boite', d:[.3, .24, .3], p:[1.0, .45, 0], c:Wh }, { f:'boite', d:[.2, .12, .2], p:[-2.5, .3, .3], c:K }, { f:'boite', d:[.2, .12, .2], p:[-2.5, .3, -.3], c:K });
      for(const z of [1, -1]) P.push({ f:'boule', d:[.7, 1], p:[1.5, .46, .96 * z], s:[1.5, .6, .8], c:d }, { f:'boule', d:[.8, 1], p:[-1.55, .52, 1.0 * z], s:[1.6, .62, .75], c:d },       // les ailes enveloppantes
        { f:'boite', d:[.6, .12, .05], p:[.2, .46, .85 * z], c:K }, { f:'boite', d:[.4, .14, .04], p:[-.6, .56, .6 * z], c:cl });
      return { L:4.9, pieces:P, roues:[{ x:1.5, z:.98, r:.37, w:.4, av:1 }, { x:1.5, z:-.98, r:.37, w:.4, av:1 }, { x:-1.55, z:1.0, r:.4, w:.48 }, { x:-1.55, z:-1.0, r:.4, w:.48 }], flamme:[-2.5, .4, 0], frein:[-2.5, .52, 0, 1.4], bague:true };
    },
    tourisme(c){
      const d = nu(c, -.45), cl = nu(c, .3), K = 0x17181C, V = 0x1B2634, Wh = 0xFFFFFF, P = [];
      P.push({ f:'boite', d:[4.5, .5, 1.84], p:[0, .5, 0], c }, { f:'boite', d:[1.4, .16, 1.8], p:[1.5, .83, 0], r:[0, 0, -.08], c }, { f:'boite', d:[.9, .14, 1.8], p:[-1.7, .82, 0], c },            // la caisse, le capot, le coffre
        { f:'boite', d:[1.9, .5, 1.56], p:[-.25, 1.02, 0], c }, { f:'boite', d:[1.4, .06, 1.4], p:[-.25, 1.3, 0], c:Wh },                                                              // la cabine, le toit blanc
        { f:'boite', d:[.06, .5, 1.46], p:[.78, 1.0, 0], r:[0, 0, .55], c:V }, { f:'boite', d:[.06, .46, 1.44], p:[-1.3, 1.0, 0], r:[0, 0, -.55], c:V },                                 // pare-brise et lunette
        { f:'boite', d:[.3, .24, 1.9], p:[2.2, .3, 0], c:K }, { f:'boite', d:[.2, .26, 1.9], p:[-2.2, .32, 0], c:K }, { f:'boite', d:[.1, .16, 1.0], p:[2.26, .5, 0], c:0x2B2D33 },         // pare-chocs et calandre
        { f:'boite', d:[.4, .06, 1.8], p:[-2.2, 1.05, 0], c:d }, { f:'boite', d:[.1, .14, .16], p:[-2.0, .92, .6], c:K }, { f:'boite', d:[.1, .14, .16], p:[-2.0, .92, -.6], c:K },       // l'aileron
        { f:'boite', d:[1.4, .04, .34], p:[1.35, .9, 0], c:Wh }, { f:'boite', d:[.2, .1, .14], p:[-2.3, .3, .5], c:K }, { f:'boite', d:[.2, .1, .14], p:[-2.3, .3, -.5], c:K });
      for(const z of [1, -1]){
        P.push({ f:'boite', d:[1.4, .38, .04], p:[-.25, 1.02, .79 * z], c:V }, { f:'boite', d:[.03, .4, .8], p:[-.25, 1.0, .79 * z], c:d }, { f:'boite', d:[.03, .34, .02], p:[-.7, .5, .93 * z], c:K },
          { f:'cyl', d:[.25, .25, .03, 14], p:[-.2, .66, .94 * z], r:[Math.PI / 2, 0, 0], c:Wh }, { f:'boite', d:[3.6, .1, .06], p:[0, .26, .94 * z], c:K },                  // portes, numéro, bas de caisse
          { f:'boite', d:[.14, .12, .4], p:[2.25, .6, .68 * z], c:0xFFF1B0 }, { f:'boite', d:[.12, .08, .16], p:[2.26, .4, .72 * z], c:0xFFCC33 }, { f:'boite', d:[.08, .14, .4], p:[-2.25, .62, .66 * z], c:0xFF2A2A },
          { f:'boite', d:[.2, .12, .24], p:[.55, .98, .96 * z], c:d }, { f:'boite', d:[.5, .46, .14], p:[1.4, .52, .9 * z], c:d }, { f:'boite', d:[.5, .46, .14], p:[-1.4, .52, .9 * z], c:d });
      }
      return { L:4.5, pieces:P, roues:[{ x:1.4, z:.9, r:.33, w:.27, av:1 }, { x:1.4, z:-.9, r:.33, w:.27, av:1 }, { x:-1.4, z:.9, r:.33, w:.27 }, { x:-1.4, z:-.9, r:.33, w:.27 }], flamme:[-2.35, .4, 0], frein:[-2.26, .64, 0, 1.4] };
    },
  };
  function roue(r, w, bague){
    const P = [{ f:'cyl', d:[r, r, w, 16], r:[Math.PI / 2, 0, 0], c:0x17181C }, { f:'cyl', d:[r * .64, r * .64, w + .03, 14], r:[Math.PI / 2, 0, 0], c:0xB9C0CB }, { f:'cyl', d:[r * .2, r * .2, w + .06, 6], r:[Math.PI / 2, 0, 0], c:0x5F6672 }];
    for(let k = 0; k < 3; k++) P.push({ f:'boite', d:[r * 1.15, r * .1, w + .05], r:[0, 0, k * Math.PI / 3], c:0x8A919C });                    // les rayons
    if(bague) for(const z of [1, -1]) P.push({ f:'cyl', d:[r * .9, r * .9, .035, 16], p:[0, 0, (w / 2 + .005) * z], r:[Math.PI / 2, 0, 0], c:bague });     // la bande de couleur du pneu
    else for(const z of [1, -1]) P.push({ f:'cyl', d:[r * .88, r * .88, .02, 16], p:[0, 0, (w / 2 + .005) * z], r:[Math.PI / 2, 0, 0], c:0x2A2C33 });
    return objet(P, .03);
  }
  function creerVoiture(cat, couleur, fantome, pneu){
    const def = (MODELES[cat] || MODELES.f1)(new T3.Color(couleur).getHex());
    const gr = new T3.Group(), corps = new T3.Group();
    const mat = toon({ vertexColors:true });
    const o = objet(def.pieces, .035, mat);
    corps.add(o);
    const roues = def.roues.map(rr => { const g = new T3.Group(), m = roue(rr.r, rr.w, def.bague && pneu ? new T3.Color(pneu).getHex() : 0); g.add(m); g.position.set(rr.x, rr.r, rr.z); corps.add(g); return { g, m, av:rr.av, r:rr.r }; });
    // l'ombre au sol, la flamme du boost, le feu de freinage
    const ombre = new T3.Mesh(new T3.CircleGeometry(1, 20), new T3.MeshBasicMaterial({ color:0x000000, transparent:true, opacity:.3, depthWrite:false })); ombre.rotation.set(-Math.PI / 2, 0, 0); ombre.scale.set(def.L * .6, def.L * .6 * .42, 1); ombre.position.y = .08;
    const flamme = new T3.Mesh(new T3.ConeGeometry(.28, 1.8, 8), new T3.MeshBasicMaterial({ color:0xFFB020 })); flamme.rotation.z = Math.PI / 2; flamme.position.set(def.flamme[0] - .9, def.flamme[1], 0); flamme.visible = false;
    const frein = new T3.Mesh(new T3.BoxGeometry(.06, .12, def.frein[3] * .4), new T3.MeshBasicMaterial({ color:0x4A0A0A })); frein.position.set(def.frein[0], def.frein[1], 0);
    corps.add(flamme, frein);
    if(fantome){ corps.traverse(m => { if(m.material){ m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = .4; } }); }
    gr.add(ombre, corps);
    // l'équipe du stand (quatre mécaniciens, un cric) : visible pendant l'arrêt
    const equipe = new T3.Group();
    for(let k = 0; k < 4; k++){ const m = objet([{ f:'cyl', d:[.2, .22, .9, 8], p:[0, .45, 0], c:0xD7263D }, { f:'boule', d:[.2, 1], p:[0, 1.05, 0], c:0xFFFFFF }], .03); const sx = k < 2 ? 1 : -1, sz = k % 2 ? 1 : -1; m.position.set(sx * 1.55, 0, sz * 1.55); m.rotation.y = Math.atan2(-sz, -sx); equipe.add(m); }
    equipe.visible = false; gr.add(equipe);
    return { gr, corps, roues, flamme, frein, ombre, equipe, def, cat, couleur, pneu, px:null, pz:null, pa:null, vit:0, roulis:0, tangage:0, rot:0, braquage:0 };
  }

  /* ---------- Démarrage ---------- */
  function init(canvas){
    if(ok) return true;
    try{
      T3 = window.THREE; if(!T3) return false;
      cv3 = canvas;
      R = new T3.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance', alpha:false });
      R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
      const d = new Uint8Array([150, 150, 156, 255, 205, 205, 208, 255, 255, 255, 255, 255]);
      DEGRADE = new T3.DataTexture(d, 3, 1, T3.RGBAFormat); DEGRADE.minFilter = DEGRADE.magFilter = T3.NearestFilter; DEGRADE.needsUpdate = true;
      ENCRE = new T3.Color(0x2E3448); CONTOUR = new T3.MeshBasicMaterial({ vertexColors:true, side:T3.BackSide });
      // les ombres du décor : calculées une seule fois par circuit (rien ne bouge, sauf les voitures, qui ont leur ombre à elles)
      R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
      cam = new T3.PerspectiveCamera(30, 1, .3, 900);
      ok = true;
    }catch(e){ ok = false; }
    return ok;
  }
  function taille(w, h){ if(!ok) return; cw = Math.max(2, w); ch = Math.max(2, h); R.setSize(cw, ch, false); cam.aspect = cw / ch; cam.updateProjectionMatrix(); }

  /* ---------- Le monde : le sol, la piste, le décor ---------- */
  // deux textures neutres (elles multiplient les couleurs) : des touffes et des brins pour le sol, du grain, des fissures et des reprises pour le goudron
  let TEXTURES = null;
  function textures(){
    if(TEXTURES) return TEXTURES; const rn = alea('texture'), faire = f => { const c = document.createElement('canvas'); c.width = c.height = 512; f(c.getContext('2d')); const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy()); return t; };
    const tour = (g, x, y, f) => { for(const dx of [-512, 0, 512]) for(const dy of [-512, 0, 512]) if(x + dx > -90 && x + dx < 602 && y + dy > -90 && y + dy < 602){ g.save(); g.translate(x + dx, y + dy); f(); g.restore(); } };
    TEXTURES = { sol:faire(g => { g.fillStyle = '#EDEDED'; g.fillRect(0, 0, 512, 512); for(let k = 0; k < 60; k++){ const q = 24 + rn() * 60, d = rn() < .5; tour(g, rn() * 512, rn() * 512, () => { const h = g.createRadialGradient(0, 0, 0, 0, 0, q); h.addColorStop(0, d ? 'rgba(255,255,255,.5)' : 'rgba(150,150,150,.2)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(-q, -q, q * 2, q * 2); }); } g.lineCap = 'round'; for(let k = 0; k < 1500; k++){ const c = rn() < .55, a = -1.57 + (rn() - .5) * 1.1, l = 5 + rn() * 9; tour(g, rn() * 512, rn() * 512, () => { g.strokeStyle = c ? 'rgba(70,80,60,.2)' : 'rgba(255,255,255,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * l * .3, Math.sin(a) * l * .7, Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }); } }),
      bitume:faire(g => { g.fillStyle = '#F4F4F4'; g.fillRect(0, 0, 512, 512); const I = g.getImageData(0, 0, 512, 512), D = I.data; for(let k = 0; k < D.length; k += 4){ const v = (rn() - .5) * 52 + (rn() > .985 ? 26 : 0); D[k] += v; D[k + 1] += v; D[k + 2] += v; } g.putImageData(I, 0, 0); for(let k = 0; k < 16; k++){ const q = 30 + rn() * 60; tour(g, rn() * 512, rn() * 512, () => { const h = g.createRadialGradient(0, 0, 0, 0, 0, q); h.addColorStop(0, 'rgba(60,60,70,.16)'); h.addColorStop(1, 'rgba(60,60,70,0)'); g.fillStyle = h; g.fillRect(-q, -q, q * 2, q * 2); }); } g.strokeStyle = 'rgba(40,40,48,.4)'; g.lineWidth = 1.4; for(let k = 0; k < 9; k++){ const P = [[0, 0]]; let a = rn() * 6.28; for(let i = 0; i < 7; i++){ a += (rn() - .5) * 1.1; const [x, y] = P[P.length - 1]; P.push([x + Math.cos(a) * 11, y + Math.sin(a) * 11]); } tour(g, rn() * 512, rn() * 512, () => { g.beginPath(); P.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); }); } }) };
    // sous le diorama : une mer de nuages
    TEXTURES.nuees = faire(g => { g.fillStyle = '#8FB8DE'; g.fillRect(0, 0, 512, 512); for(let k = 0; k < 190; k++){ const q = 12 + rn() * 34, y = rn() * 512; tour(g, rn() * 512, y, () => { const h = g.createRadialGradient(-q * .2, -q * .25, 0, 0, 0, q); h.addColorStop(0, 'rgba(255,255,255,.75)'); h.addColorStop(.6, 'rgba(236,244,253,.4)'); h.addColorStop(1, 'rgba(220,234,250,0)'); g.fillStyle = h; g.fillRect(-q, -q, q * 2, q * 2); }); } }); TEXTURES.nuees.repeat.set(3, 3);
    TEXTURES.sol.repeat.set(9, 5.4); return TEXTURES;
  }
  // donne à une bande de piste ses coordonnées de texture (d'après sa place sur le sol)
  const plaquer = (g, k) => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for(let i = 0; i < p.count; i++){ uv[i * 2] = p.getX(i) * k; uv[i * 2 + 1] = p.getZ(i) * k; } g.setAttribute('uv', new T3.BufferAttribute(uv, 2)); return g; };
  const SOL3D = { parc:0x8CCB5A, campagne:0xA2CE5C, collines:0xBDB45E, foret:0x6DB35A, sapins:0x66A862, desert:0xD9B66A, dunes:0xD8BB78, ville:0x8E947F, nuit:0x2C3758, japon:0x92D26C, fleuve:0x88C95F, lac:0x8ECC63, mer:0xD6C792, montagne:0x7DAF6E, prairie:0xC9B85C, neige:0xDCE6F5, savane:0xCBA55A };
  function ruban(pts, nor, o0, o1, y, couleur, n){          // une bande le long de la piste (de o0 à o1 de chaque côté de la ligne centrale)
    const pos = [], col = [], idx = [], c = new T3.Color();
    for(let i = 0; i <= n; i++){
      const k = i % n, p = pts[k], v = nor[k]; c.set(typeof couleur === 'function' ? couleur(k) : couleur);
      pos.push((p[0] + v[0] * o0) * S, y, (p[1] + v[1] * o0) * S, (p[0] + v[0] * o1) * S, y, (p[1] + v[1] * o1) * S); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if(i < n){ const a = i * 2; if(o1 > o0) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }      // face vers le ciel
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    for(let i = 0; i < g.attributes.normal.count; i++) g.attributes.normal.setXYZ(i, 0, 1, 0);
    return g;
  }
  function bandeSeg(pts, nor, i0, i1, o0, o1, y, couleur, n, hauteur){   // un morceau (vibreur, mur) entre deux indices
    const pos = [], col = [], idx = [], c = new T3.Color(); let k = 0;
    for(let i = i0; i <= i1; i++){
      const m = ((i % n) + n) % n, p = pts[m], v = nor[m]; c.set(typeof couleur === 'function' ? couleur(i - i0) : couleur);
      pos.push((p[0] + v[0] * o0) * S, y, (p[1] + v[1] * o0) * S, (p[0] + v[0] * o1) * S, y, (p[1] + v[1] * o1) * S); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if(i < i1){ const a = k * 2; if(o1 > o0) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } k++;
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const meshV = (g, o = {}) => { const b = o === 'bitume'; if(b) plaquer(g, .055); const m = new T3.Mesh(g, toon(Object.assign({ vertexColors:true, side:T3.DoubleSide }, b ? { map:textures().bitume } : o))); m.receiveShadow = true; return m; };
  function charger(D){
    if(!ok) return;
    if(scene){ scene.traverse(o => { if(o.geometry) o.geometry.dispose(); }); if(anim && anim.soleil) anim.soleil.dispose(); }      // (la carte des ombres aussi)
    scene = new T3.Scene(); monde = D; { let sx = 0, sz = 0; for(const q of D.pts){ sx += q[0]; sz += q[1]; } D.cx = W / 2; D.cz = H + 9; }       // la caméra fixe : sur le bord du diorama (au milieu du côté sud), pas au milieu du circuit voitures = new Map(); tags.forEach(t => t.remove()); tags = new Map(); cam0.init = true;
    anim = { drapeaux:[], nuages:[], roues:[], bateaux:[], foule:null, eau:null, lampes:[], feux:[], pluie:null, particules:null, vibre:[] };
    const nuit = !!D.nuit, n = D.pts.length;
    // le ciel, le brouillard, les lumières
    const dome = new T3.Mesh(new T3.SphereGeometry(420, 24, 12), new T3.MeshBasicMaterial({ vertexColors:true, side:T3.BackSide, fog:false }));
    { const p = dome.geometry.attributes.position, c = []; const haut = new T3.Color(nuit ? 0x0B1230 : 0x6FA8DA), bas = new T3.Color(nuit ? 0x2A3566 : 0xDCE9F5), tmp = new T3.Color();
      for(let i = 0; i < p.count; i++){ tmp.copy(bas).lerp(haut, clamp(p.getY(i) / 260, 0, 1)); c.push(tmp.r, tmp.g, tmp.b); } dome.geometry.setAttribute('color', new T3.Float32BufferAttribute(c, 3)); }
    scene.add(dome); anim.dome = dome;
    scene.fog = new T3.Fog(nuit ? 0x1B2448 : 0xCBE6FF, 140, 420); anim.fog = scene.fog;
    anim.hemi = new T3.HemisphereLight(nuit ? 0x8FA2E0 : 0xFFFFFF, nuit ? 0x1C2240 : 0xA89C70, nuit ? .62 : .84); scene.add(anim.hemi);
    anim.soleil = new T3.DirectionalLight(nuit ? 0x9FB4FF : 0xFFF2D6, nuit ? .33 : .36); anim.soleil.position.set(W / 2 - 70, 120, H / 2 + 46); anim.soleil.target.position.set(W / 2, 0, H / 2); scene.add(anim.soleil, anim.soleil.target);
    anim.soleil.castShadow = true; { const o = anim.soleil.shadow; o.mapSize.set(2048, 2048); const c = o.camera; c.left = -W * .56; c.right = W * .56; c.top = H * .62; c.bottom = -H * .62; c.near = 20; c.far = 260; o.bias = -.0012; o.normalBias = .12; o.radius = 2; }
    // le diorama : un bloc de terrain posé sur un socle
    const sol = SOL3D[D.decor] || 0x8CCB5A, plan = new T3.PlaneGeometry(W, H, 50, 30); plan.rotateX(-Math.PI / 2); plan.translate(W / 2, 0, H / 2);
    { const p = plan.attributes.position, c = [], base = new T3.Color(sol), t = new T3.Color(), hs = {}; base.getHSL(hs); base.setHSL(hs.h, hs.s * .66, hs.l * .97); for(let i = 0; i < p.count; i++){ const x = p.getX(i), z = p.getZ(i), v = Math.sin(x * .21) * Math.sin(z * .17) + Math.sin(x * .07 + z * .09) * .8; t.copy(base).offsetHSL(0, 0, v * .018); c.push(t.r, t.g, t.b); } plan.setAttribute('color', new T3.Float32BufferAttribute(c, 3)); }
    anim.sol = new T3.Mesh(plan, toon({ vertexColors:true, map:textures().sol })); scene.add(anim.sol);
    const cote = new T3.Mesh(new T3.BoxGeometry(W + 1.6, 7, H + 1.6), toon({ color:nu(sol, -.45) })); cote.position.set(W / 2, -3.58, H / 2); scene.add(cote);
    const strate = new T3.Mesh(new T3.BoxGeometry(W + 2.2, 2.2, H + 2.2), toon({ color:0x6B4A2E })); strate.position.set(W / 2, -2.1, H / 2); scene.add(strate);
    const socle = new T3.Mesh(new T3.CylinderGeometry(300, 300, 4, 40), new T3.MeshBasicMaterial({ color:nuit ? 0x2C3A6E : 0xFFFFFF, map:textures().nuees })); socle.position.set(W / 2, -10, H / 2); scene.add(socle);
    // la piste : bord foncé, revêtement (par sol au rallye), marquages
    const nor = D.nor, pts = D.pts;
    scene.add(meshV(ruban(pts, nor, -(80 + 9) / 2, (80 + 9) / 2, .03, D.rallye ? (i => nu(D.solBord[i], .28)) : 0xC9C2B4, n)));
    const bit = new T3.Color(D.bitume || 0x8A8890).lerp(new T3.Color(0x82818D), .75);
    scene.add(meshV(ruban(pts, nor, -40, 40, .045, D.rallye ? (i => nu(D.solCoul[i], -.12)) : (i => { const t = bit.clone(); t.offsetHSL(0, 0, Math.sin(i * .45) * .006); return t; }), n), 'bitume'));
    if(D.rallye){ for(const d of [-15, 15]) scene.add(meshV(ruban(pts, nor, d - 4.5, d + 4.5, .05, i => nu(D.solOrn[i], -.08), n), 'bitume')); }
    else { for(const d of [-37, 37]) scene.add(meshV(ruban(pts, nor, d - .7, d + .7, .055, 0xF2F2F2, n))); }
    if(!D.rallye){ const dash = []; for(let i = 0; i < n; i += 5) dash.push(bandeSeg(pts, nor, i, Math.min(i + 2, n), -1, 1, .056, 0xF2F2F2, n)); const gg = new T3.BufferGeometry(); const parts = dash; // fusion simple
      const pos = [], col = [], idx = []; let off = 0; for(const g of parts){ const p = g.attributes.position.array, c = g.attributes.color.array, ix = g.index.array; for(let i = 0; i < p.length; i++){ pos.push(p[i]); col.push(c[i]); } for(const k of ix) idx.push(k + off); off += p.length / 3; }
      gg.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); gg.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); gg.setIndex(idx); gg.computeVertexNormals(); scene.add(meshV(gg)); }
    // les vibreurs rouge et blanc, des deux côtés des virages
    for(const cotePiste of [-1, 1]){
      const bit2 = cotePiste > 0 ? 2 : 1; let deb = -1;
      for(let i = 0; i <= n; i++){
        const ok2 = i < n && (D.vibC[i] & bit2);
        if(ok2 && deb < 0) deb = i; else if(!ok2 && deb >= 0){ if(i - deb > 3){ const dk = (80 / 2 - 2) * cotePiste; scene.add(meshV(bandeSeg(pts, nor, deb, i - 1, dk - 5, dk + 5, .07, k => (Math.floor(k / 3) % 2 ? 0xE0566A : 0xFFFFFF), n))); } deb = -1; }
      }
    }
    // la ligne de départ en damier
    { const [sx, sy] = pts[0], a = D.cap[0], nx = -Math.sin(a), ny = Math.cos(a), dx = Math.cos(a), dy = Math.sin(a), cases = 8, t = 80 / cases, pos = [], col = [], idx = [], c = new T3.Color(); let k = 0;
      for(let r = 0; r < 2; r++) for(let q = 0; q < cases; q++){ const o2 = -40 + q * t; c.set((q + r) % 2 ? 0x3A3F4C : 0xFFFFFF);
        const x0 = sx + nx * o2 + dx * (r - 1) * t, y0 = sy + ny * o2 + dy * (r - 1) * t;
        [[0, 0], [t, 0], [t, t], [0, t]].forEach(([u, v]) => { pos.push((x0 + nx * u + dx * v) * S, .075, (y0 + ny * u + dy * v) * S); col.push(c.r, c.g, c.b); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); scene.add(meshV(g)); }
    // le rallye : talus de terre ou murs de neige le long de la piste
    if(D.rallye){ const hauts = []; for(const cp of [-1, 1]){ const dk = 40 * cp; scene.add(meshV(ruban(pts, nor, dk + 1 * cp, dk + 7 * cp, .1, i => D.solTalus[i], n)));
      let deb = 0; for(let i = 1; i <= n; i++){ if(i === n || D.sol[i] !== D.sol[deb]){ if(D.sol[deb] === 'neige' || D.sol[deb] === 'terre') hauts.push([deb, i - 1, cp, D.sol[deb]]); deb = i; } } }
      for(const [a, b, cp, s] of hauts){ const dk = 42 * cp; scene.add(meshV(bandeSeg(pts, nor, a, b, dk, dk + 5 * cp, s === 'neige' ? .9 : .6, s === 'neige' ? 0xF4F9FF : 0x8A6238, n))); } }
    // l'eau, avec sa plage
    if(D.eau.length){ const sab = [], eau = []; const e1 = (PAS * .95 + 5) * S, e2 = PAS * .8 * S;     // des disques qui se recouvrent : un bord arrondi, pas des carrés
      for(const [x, y] of D.eau){ sab.push({ f:'cyl', d:[e1, e1, .04, 10], p:[x * S, .02, y * S], c:D.eauType === 'lac' || D.eauType === 'autour' ? 0x9FBF74 : 0xE3D49C }); eau.push({ f:'cyl', d:[e2, e2, .07, 10], p:[x * S, .04, y * S], c:0x5C9DC4 }); }
      scene.add(new T3.Mesh(fusion(sab), toon({ vertexColors:true }))); anim.eau = new T3.Mesh(fusion(eau), toon({ vertexColors:true })); scene.add(anim.eau); }
    // le décor : tous les objets fusionnés en un seul maillage
    const pieces = [], rnd = alea(D.id || 'x');
    const poser = (o, tx, tz, sc, rot, list) => { for(const p of list){ const q = Object.assign({}, p); q.p = [tx + (p.p[0] * Math.cos(rot) + p.p[2] * Math.sin(rot)) * sc, p.p[1] * sc, tz + (-p.p[0] * Math.sin(rot) + p.p[2] * Math.cos(rot)) * sc];
        q.s = [(p.s ? p.s[0] : 1) * sc, (p.s ? p.s[1] : 1) * sc, (p.s ? p.s[2] : 1) * sc]; q.r = [(p.r ? p.r[0] : 0), (p.r ? p.r[1] : 0) + rot, (p.r ? p.r[2] : 0)]; pieces.push(q); } };
    const ENV = 2.1;
    for(const ob of D.objets){
      const x = ob.x * S, z = ob.y * S, r = ob.r * S * ENV, rot = rnd() * 6.28;
      if(ob.t === 'bateau'){ const b = objet(BAT(), .05); b.position.set(x, 0, z); b.rotation.y = rot; b.scale.setScalar(1.6); scene.add(b); anim.bateaux.push({ g:b, ph:rnd() * 6 }); continue; }
      if(ob.t === 'roue'){ const gr = new T3.Group(), fixe = objet(ROUE_PIED(), .05), tourne = objet(ROUE_TOUR(), .05); gr.add(fixe); tourne.position.y = 10.5; gr.add(tourne); gr.position.set(x, 0, z); gr.rotation.y = rot; gr.scale.setScalar(1.2); scene.add(gr); anim.roues.push(tourne); continue; }
      const f = FORMES[ob.t]; if(!f) continue; poser(ob, x, z, r, rot, f(rnd, D));
    }
    for(const ch of D.champs){ pieces.push({ f:'boite', d:[ch.w * S, .12, ch.h * S], p:[ch.x * S, .06, ch.y * S], r:[0, -ch.rot, 0], c:ch.col }); for(let l = -ch.w / 2 + 5; l < ch.w / 2 - 2; l += 7) pieces.push({ f:'boite', d:[.25, .16, (ch.h - 4) * S], p:[ch.x * S + Math.cos(ch.rot) * l * S, .08, ch.y * S + Math.sin(ch.rot) * l * S], r:[0, -ch.rot, 0], c:nu(ch.col, -.18) }); }
    // les tribunes, les stands, les lampadaires, l'arche de départ, les barrières
    construireTribunes(D, pieces, rnd); construireLampes(D, pieces); construireDepart(D, pieces);
    if(pieces.length){ const g1 = fusion(pieces, 0, .74), g2 = fusion(pieces, .028, .74, true), corps = new T3.Mesh(g1, toon({ vertexColors:true })); corps.castShadow = corps.receiveShadow = true; scene.add(corps, new T3.Mesh(g2, CONTOUR)); }
    anim.sol.receiveShadow = true; if(anim.eau) anim.eau.receiveShadow = true; R.shadowMap.needsUpdate = true;
    // les nuages
    for(let k = 0; k < 9 && !nuit; k++){ const nug = objet([0, 1, 2].map(j => ({ f:'boule', d:[5 + rnd() * 4, 1], p:[(j - 1) * 6, rnd() * 2, rnd() * 3], s:[1.3, .7, 1], c:0xFFFFFF })), .1, toon({ vertexColors:true, fog:false })); nug.position.set(rnd() * W, 48 + rnd() * 25, rnd() * H); scene.add(nug); anim.nuages.push({ g:nug, v:1.2 + rnd() * 1.5 }); }
    // les particules (fumée, poussière) et la pluie
    anim.pool = []; const part = new T3.InstancedMesh(new T3.IcosahedronGeometry(1, 1), new T3.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:.6, depthWrite:false }), 160); part.frustumCulled = false; part.count = 0; scene.add(part); anim.particules = part;
    { const N = 700, pos = new Float32Array(N * 6); const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); const l = new T3.LineSegments(g, new T3.LineBasicMaterial({ color:0xDCE8F8, transparent:true, opacity:.7, fog:false })); l.frustumCulled = false; l.visible = false; scene.add(l); anim.pluie = l; anim.pluieN = N; anim.gouttes = Array.from({ length:N }, () => [rnd() * 60 - 30, rnd() * 30, rnd() * 60 - 30]); }
  }
  const PAS = 10;
  function alea(txt){ let h = 2166136261; for(const c of String(txt)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  // les arbres et le reste : des listes de pièces en unités locales (le rayon vaut 1), posées par charger()
  const BAT = () => [{ f:'boite', d:[3, .5, 1.1], p:[0, .25, 0], c:0xFFFFFF }, { f:'cone', d:[.6, 1.4, 4], p:[1.8, .25, 0], r:[0, 0, -Math.PI / 2], c:0xFFFFFF }, { f:'boite', d:[1, .6, .8], p:[-.3, .8, 0], c:0x3B8FD6 }, { f:'cyl', d:[.04, .04, 2.2, 5], p:[.5, 1.7, 0], c:0x6B4A2E }, { f:'boite', d:[.05, 1.5, 1], p:[.55, 1.9, 0], c:0xFFF3D6 }];
  const ROUE_PIED = () => [{ f:'boite', d:[.5, 10, .5], p:[-3, 5, 2.2], r:[0, 0, .3], c:0x666C78 }, { f:'boite', d:[.5, 10, .5], p:[3, 5, 2.2], r:[0, 0, -.3], c:0x666C78 }, { f:'boite', d:[.5, 10, .5], p:[-3, 5, -2.2], r:[0, 0, .3], c:0x666C78 }, { f:'boite', d:[.5, 10, .5], p:[3, 5, -2.2], r:[0, 0, -.3], c:0x666C78 }];
  const ROUE_TOUR = () => { const P = [{ f:'tore', d:[8, .35, 28], c:0xEEEEEE }, { f:'tore', d:[8, .35, 28], p:[0, 0, 1.2], c:0xEEEEEE }, { f:'cyl', d:[.8, .8, 1.6, 10], r:[Math.PI / 2, 0, 0], p:[0, 0, .6], c:0xF2C230 }];
    for(let k = 0; k < 12; k++){ const a = k / 12 * Math.PI * 2; P.push({ f:'boite', d:[16, .2, .2], p:[0, 0, .6], r:[0, 0, a], c:0xDDDDDD }, { f:'boite', d:[1.4, 1.2, 1.6], p:[Math.cos(a) * 8, Math.sin(a) * 8 - .8, .6], c:[0xE3242B, 0xF2C230, 0x1B6FD8][k % 3] }); } return P; };
  const arbreCouleurs = [0x5FB04B, 0x6CBF55, 0x4FA044, 0x78C95A];
  const FORMES = {
    arbre:(rnd) => { const c = arbreCouleurs[Math.floor(rnd() * 4)]; return [{ f:'cyl', d:[.14, .2, 1.0, 6], p:[0, .5, 0], c:0x7A5230 }, { f:'boule', d:[.8, 1], p:[0, 1.5, 0], s:[1, 1.05, 1], c }, { f:'boule', d:[.5, 1], p:[.3, 2.0, .1], c:nu(c, .12) }]; },
    buisson:(rnd) => [{ f:'boule', d:[.7, 1], p:[0, .45, 0], s:[1, .7, 1], c:0x7FBF55 }, { f:'boule', d:[.45, 1], p:[.5, .3, .2], c:0x91CC66 }],
    acacia:() => [{ f:'cyl', d:[.1, .16, 1.3, 6], p:[0, .65, 0], c:0x7A5230 }, { f:'boule', d:[1.1, 1], p:[0, 1.5, 0], s:[1.2, .34, 1.2], c:0x8CA84A }],
    olivier:() => [{ f:'cyl', d:[.12, .18, .7, 6], p:[0, .35, 0], c:0x7A5230 }, { f:'boule', d:[.8, 1], p:[0, 1.05, 0], s:[1.1, .8, 1.1], c:0x9FB372 }],
    cerisier:() => [{ f:'cyl', d:[.12, .18, .9, 6], p:[0, .45, 0], c:0x6B4A2E }, { f:'boule', d:[.9, 1], p:[0, 1.4, 0], c:0xF6B1C9 }, { f:'boule', d:[.5, 1], p:[.4, 1.8, 0], c:0xFFD0E1 }],
    sapin:() => [{ f:'cyl', d:[.1, .14, .5, 6], p:[0, .25, 0], c:0x6B4A2E }, { f:'cone', d:[.7, .9, 8], p:[0, .85, 0], c:0x3F8A52 }, { f:'cone', d:[.55, .8, 8], p:[0, 1.35, 0], c:0x4A9A5C }, { f:'cone', d:[.38, .7, 8], p:[0, 1.8, 0], c:0x56AA66 }],
    palmier:() => { const P = [{ f:'cyl', d:[.07, .12, 1.7, 6], p:[0, .85, 0], r:[0, 0, .15], c:0x9A6A3A }]; for(let k = 0; k < 6; k++){ const a = k / 6 * Math.PI * 2; P.push({ f:'cone', d:[.12, 1.0, 4], p:[.15 + Math.cos(a) * .45, 1.65, Math.sin(a) * .45], r:[0, -a, -1.2], s:[1, 1, 2.2], c:0x4FA63E }); } return P; },
    dune:() => [{ f:'boule', d:[1, 1], p:[0, .05, 0], s:[1.4, .36, 1.1], c:0xD9B96E }],
    rocher:(rnd) => [{ f:'boule', d:[.8, 0], p:[0, .25, 0], s:[1.1 + rnd() * .3, .6, .9 + rnd() * .3], r:[0, rnd() * 3, 0], c:0xA9A79F }, { f:'boule', d:[.4, 0], p:[.7, .15, .2], c:0xBDBAB0 }],
    cactus:() => [{ f:'cyl', d:[.14, .14, 1.4, 8], p:[0, .7, 0], c:0x5FA14F }, { f:'cyl', d:[.1, .1, .6, 8], p:[.35, .8, 0], c:0x5FA14F }, { f:'cyl', d:[.1, .1, .5, 8], p:[.5, 1.0, 0], r:[0, 0, 0], c:0x5FA14F }],
    neige:() => [{ f:'boule', d:[1, 1], p:[0, .05, 0], s:[.9, .32, .75], c:0xDCE6F2 }, { f:'boule', d:[.6, 1], p:[.5, .03, .25], s:[.8, .4, .8], c:0xC9D8EA }],
    botte:() => [{ f:'cyl', d:[.6, .6, .8, 12], p:[0, .6, 0], r:[Math.PI / 2, 0, 0], c:0xE8C766 }, { f:'cyl', d:[.4, .4, .82, 12], p:[0, .6, 0], r:[Math.PI / 2, 0, 0], c:0xD9B24F }],
    maison:() => [{ f:'boite', d:[1.7, .9, 1.2], p:[0, .45, 0], c:0xF3E6C8 }, { f:'cone', d:[1.45, .7, 4], p:[0, 1.2, 0], r:[0, Math.PI / 4, 0], s:[1.05, 1, .75], c:0xC8553D }, { f:'boite', d:[.25, .5, .05], p:[0, .25, .62], c:0x6B4A2E }, { f:'boite', d:[.3, .25, .05], p:[.55, .55, .62], c:0x6FB2E0 }],
    immeuble:(rnd, D) => { const h = 1.0 + rnd() * 1.5, c = D.nuit ? [0x3A4766, 0x44507A, 0x323C58][Math.floor(rnd() * 3)] : [0xEDE4D3, 0xD8CCB6, 0xE3D1B6, 0xBFC8CF][Math.floor(rnd() * 4)]; const P = [{ f:'boite', d:[1.5, h, 1.2], p:[0, h / 2, 0], c }, { f:'boite', d:[1.1, .2, .8], p:[0, h + .1, 0], c:nu(c, -.2) }];
      for(let y = .4; y < h - .2; y += .45) for(let x = -.5; x <= .5; x += .5){ const lit = D.nuit && rnd() < .5; P.push({ f:'boite', d:[.28, .24, .04], p:[x, y, .62], c:lit ? 0xFFE38A : (D.nuit ? 0x1D2540 : 0x7FA6C9) }, { f:'boite', d:[.28, .24, .04], p:[x, y, -.62], c:lit ? 0xFFE38A : (D.nuit ? 0x1D2540 : 0x7FA6C9) }); } return P; },
    neon:(rnd) => { const c = [0xFF3EA5, 0x3EE6FF, 0xFFE03E, 0x7CFF4F][Math.floor(rnd() * 4)]; return [{ f:'cyl', d:[.06, .06, 1.2, 6], p:[0, .6, 0], c:0x555B66 }, { f:'boite', d:[1.5, .7, .1], p:[0, 1.3, 0], c }, { f:'boite', d:[1.3, .5, .12], p:[0, 1.3, 0], c:nu(c, .5) }]; },
  };
  // les tribunes, les garages (stands), le public, les drapeaux
  function construireTribunes(D, pieces, rnd){
    const t = D.tribunes.t, st = D.tribunes.st, sieges = [];
    const bandeau = (liste, couleur, h, rangs) => {
      for(let k = 0; k < liste.length - 1; k++){ const a = liste[k], b = liste[k + 1];
        for(let r = 0; r < rangs; r++){ const u0 = r / rangs, u1 = (r + 1) / rangs, mx = k => lerp(a[k], a[k + 2], (u0 + u1) / 2), mxb = k => lerp(b[k], b[k + 2], (u0 + u1) / 2);
          const cx = (mx(0) + mxb(0)) / 2, cy = (mx(1) + mxb(1)) / 2, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), prof = Math.hypot(a[2] - a[0], a[3] - a[1]) / rangs;
          const rot = Math.atan2(dy, dx), hh = h * (r + 1) / rangs;
          pieces.push({ f:'boite', d:[len * S + .05, hh, prof * S], p:[cx * S, hh / 2, cy * S], r:[0, -rot, 0], c:r % 2 ? nu(couleur, .1) : couleur });
          if(k % 2 === 0 && sieges.length < 260 && r > 0) for(let q = 0; q < 2; q++) sieges.push([cx * S + dx * (q - .5) * .5 * S, hh + .35, cy * S + dy * (q - .5) * .5 * S, rnd()]);
        } }
    };
    bandeau(t, D.nuit ? 0x59638A : 0xCFC8B8, 3.2, 4);
    // le toit de la grande tribune
    if(t.length > 3){ for(let k = 0; k < t.length - 1; k += 1){ const a = t[k], b = t[k + 1], cx = (a[2] + b[2]) / 2 * S, cy = (a[3] + b[3]) / 2 * S; const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), rot = Math.atan2(dy, dx), mx = (a[0] + b[0]) / 2 * S, my = (a[1] + b[1]) / 2 * S;
        pieces.push({ f:'boite', d:[len * S + .05, .18, 3.9], p:[(cx + mx) / 2, 4.9, (cy + my) / 2], r:[0, -rot, 0], c:k % 6 < 3 ? 0xD9626F : 0xF4F1EA }); if(k % 5 === 0) pieces.push({ f:'cyl', d:[.1, .1, 4.9, 6], p:[cx, 2.45, cy], c:0x777B85 }); } }
    // les stands : des garages alignés, avec leur porte colorée et le muret
    bandeau(st, D.nuit ? 0x6A7396 : 0xE9E4D8, 1.1, 1);
    for(let k = 0; k < st.length - 1; k += 3){ const a = st[k], b = st[Math.min(k + 2, st.length - 1)], mx = (a[2] + b[2]) / 2 * S, my = (a[3] + b[3]) / 2 * S, rot = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]) * S;
      pieces.push({ f:'boite', d:[Math.max(2, len) - .2, 2.6, 2.4], p:[mx, 1.3, my], r:[0, -rot, 0], c:0xD9D4C8 }, { f:'boite', d:[Math.max(2, len) - .8, 1.8, .1], p:[mx + Math.sin(rot) * 1.25, 1.1, my + Math.cos(rot) * 1.25], r:[0, -rot, 0], c:[0xD7263D, 0x1B6FD8, 0xF2C230, 0x2E9E5B][(k / 3 | 0) % 4] }); }
    if(sieges.length){ D.sieges = sieges; const geo = new T3.BoxGeometry(.55, .7, .45), im = new T3.InstancedMesh(geo, toon({}), sieges.length), c = new T3.Color(), cols = [0xE3242B, 0x1B6FD8, 0xF2C230, 0xFFFFFF, 0x2E9E5B, 0xF28C28];
      sieges.forEach((s, i) => { c.set(cols[Math.floor(s[3] * cols.length)]); im.setColorAt(i, c); }); im.instanceColor.needsUpdate = true; im.frustumCulled = false; scene.add(im); anim.foule = im; }
    // les drapeaux des commissaires : au départ, sur de petits mâts
    const [sx, sy] = D.pts[0], a = D.cap[0], dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    for(const s of [-1, 1]){ const x = (sx + nx * (40 + 12) * s) * S, z = (sy + ny * (40 + 12) * s) * S; pieces.push({ f:'cyl', d:[.05, .06, 3.4, 6], p:[x, 1.7, z], c:0xDADDE3 });
      const fl = new T3.Mesh(new T3.PlaneGeometry(1.6, 1, 8, 1), new T3.MeshBasicMaterial({ color:s > 0 ? 0xF2C230 : 0x2E9E5B, side:T3.DoubleSide })); fl.position.set(x + .8, 3.0, z); scene.add(fl); anim.drapeaux.push(fl); }
  }
  function construireLampes(D, pieces){
    for(const [x, y] of D.lampes){ pieces.push({ f:'cyl', d:[.07, .09, 4.4, 6], p:[x * S, 2.2, y * S], c:0x4A505C }, { f:'boule', d:[.32, 1], p:[x * S, 4.5, y * S], c:0xFFEFB0 }); }
  }
  function construireDepart(D, pieces){
    const [sx, sy] = D.pts[0], a = D.cap[0], dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, h = 5.2, rot = -a;
    for(const s of [-1, 1]) pieces.push({ f:'boite', d:[.5, h, .5], p:[(sx + nx * 47 * s) * S, h / 2, (sy + ny * 47 * s) * S], r:[0, rot, 0], c:0x5C6478 });
    pieces.push({ f:'boite', d:[.7, 1.3, 94 * S], p:[sx * S, h + .4, sy * S], r:[0, rot, 0], c:0x5C6478 }, { f:'boite', d:[.72, .5, 94 * S - 1.2], p:[sx * S - dx * .04, h + .4, sy * S - dy * .04], r:[0, rot, 0], c:0xF2F2F2 });
    // les cinq feux
    for(let k = 0; k < 5; k++){ const o = (k - 2) * 1.5, m = new T3.Mesh(new T3.SphereGeometry(.34, 10, 8), new T3.MeshBasicMaterial({ color:0x3A0A0A })); m.position.set((sx - dx * .5) * S + nx * o, h - .55, (sy - dy * .5) * S + ny * o); scene.add(m); anim.feux.push(m); }
  }

  /* ---------- La mise à jour à chaque image ---------- */
  function majVoitures(dt){
    const vus = new Set();
    for(const d of E.voitures){
      let v = voitures.get(d.id);
      if(!v || v.couleur !== d.couleur || v.cat !== d.cat || v.pneu !== d.pneu){ if(v) scene.remove(v.gr); v = creerVoiture(d.cat, d.couleur, d.fantome, d.pneu); voitures.set(d.id, v); scene.add(v.gr); v.px = null; }
      vus.add(d.id);
      const x = d.x * S, z = d.y * S, a = d.a;
      if(v.px == null){ v.px = x; v.pz = z; v.pa = a; }
      const dist = Math.hypot(x - v.px, z - v.pz), vit = dt > 0 ? dist / dt : 0;
      v.vit += (vit - v.vit) * Math.min(1, dt * 8);
      let da = a - v.pa; while(da > Math.PI) da -= 2 * Math.PI; while(da < -Math.PI) da += 2 * Math.PI;
      const omega = dt > 0 ? da / dt : 0;
      v.px = x; v.pz = z; v.pa = a;
      v.gr.position.set(x, 0, z); v.gr.rotation.y = -a;
      v.gr.visible = !d.elimine;
      // l'effet de caisse : la voiture penche dans les virages et plonge au freinage ; les roues tournent, les roues avant braquent
      const roulisC = clamp(-omega * v.vit * .004, -.12, .12), acc = (vit - (v.vitPrec ?? vit)) / Math.max(dt, 1e-3); v.vitPrec = vit;
      const tangC = clamp(-acc * .0016, -.06, .06);
      v.roulis += (roulisC - v.roulis) * Math.min(1, dt * 6); v.tangage += (tangC - v.tangage) * Math.min(1, dt * 6);
      v.corps.rotation.x = v.roulis; v.corps.rotation.z = v.tangage;
      v.rot += v.vit / .36 * dt; v.braquage += (clamp(omega * .22, -.4, .4) - v.braquage) * Math.min(1, dt * 10);
      for(const r of v.roues){ r.m.rotation.z = -v.rot * (.36 / r.r) * 0 - v.rot; r.g.rotation.y = r.av ? -v.braquage : 0; }
      v.flamme.visible = !!d.boost; if(d.boost){ v.flamme.scale.set(.7 + Math.random() * .6, 1, 1); v.flamme.material.color.setHex(Math.random() < .5 ? 0xFFB020 : 0xFF6A1F); }
      v.frein.material.color.setHex(acc < -60 ? 0xFF2A2A : 0x4A0A0A);
      v.equipe.visible = d.arret > 0; if(d.arret > 0) v.equipe.children.forEach((m, i) => { m.position.y = Math.abs(Math.sin(temps * 9 + i * 1.7)) * .12; });
    }
    for(const [id, v] of voitures) if(!vus.has(id)) v.gr.visible = false;
  }
  function majParticules(dt){
    const P = anim.particules; if(!P) return; const m = new T3.Matrix4(), c = new T3.Color(), q = new T3.Quaternion(), s3 = new T3.Vector3(), p3 = new T3.Vector3(); let n = 0;
    for(const f of E.fumee){
      if(n >= 160) break;
      const col = f.sol ? `rgb(${f.sol})` : f.herbe ? '#8A6A3A' : f.vib ? '#666' : f.pneu ? '#EDEDED' : f.eau ? '#EAF2FA' : '#999'; c.set(col);
      const rr = ((f.herbe ? .3 : .4) + (1 - f.vie) * .6) * clamp(f.vie * 2.2, .2, 1);
      p3.set(f.x * S, .5 + (1 - f.vie) * 1.2, f.y * S); s3.set(rr, rr, rr); m.compose(p3, q, s3); P.setMatrixAt(n, m); P.setColorAt(n, c); n++;
    }
    P.count = n; P.instanceMatrix.needsUpdate = true; if(P.instanceColor) P.instanceColor.needsUpdate = true;
  }
  function majMonde(dt){
    // drapeaux qui flottent, nuages qui dérivent, grande roue, bateaux, eau, foule
    for(const f of anim.drapeaux){ const p = f.geometry.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i) + .8; p.setZ(i, Math.sin(temps * 6 + x * 3) * .12 * (x / 1.6)); } p.needsUpdate = true; }
    for(const n of anim.nuages){ n.g.position.x += n.v * dt; if(n.g.position.x > W + 40) n.g.position.x = -40; n.g.visible = vue === 'suivi' && !!E.voitures.length && PRESETS[preset % PRESETS.length].h < 20; }   // pas de nuage devant une caméra haute
    for(const r of anim.roues) r.rotation.z += dt * .25;
    for(const b of anim.bateaux){ b.g.position.y = Math.sin(temps * 1.4 + b.ph) * .12; b.g.rotation.z = Math.sin(temps * 1.1 + b.ph) * .05; }
    if(anim.eau){ const k = .5 + .5 * Math.sin(temps * .9); anim.eau.material.color.setRGB(.85 + k * .15, .9 + k * .1, 1); }
    if(anim.foule && monde.sieges){ const im = anim.foule, m = new T3.Matrix4(), q = new T3.Quaternion(), sc = new T3.Vector3(1, 1, 1), p = new T3.Vector3(); const agite = clamp(E.agite || 0, 0, 1);
      for(let i = 0; i < monde.sieges.length; i++){ const s = monde.sieges[i]; const saut = Math.max(0, Math.sin(temps * (6 + s[3] * 4) + i)) * (.08 + agite * .35); p.set(s[0], s[1] + saut, s[2]); m.compose(p, q, sc); im.setMatrixAt(i, m); } im.instanceMatrix.needsUpdate = true; }
    // les feux du départ
    anim.feux.forEach((m, i) => m.material.color.setHex(i < E.feux ? 0xFF2A2A : 0x3A0A0A));
  }
  function majCiel(){
    const w = E.w || 0, nuit = monde && monde.nuit;
    if(anim.dome) anim.dome.material.color.setRGB(1 - w * .35, 1 - w * .33, 1 - w * .25);
    if(anim.fog){ anim.fog.color.setHex(nuit ? 0x1B2448 : 0xCBE6FF).lerp(new T3.Color(0x8794A8), w * .8); anim.fog.near = lerp(140, 25, w); anim.fog.far = lerp(420, 190, w); if(!nuit) scene.background = null; }
    if(anim.hemi) anim.hemi.intensity = (nuit ? .62 : .8) * (1 - w * .25);
    if(anim.soleil) anim.soleil.intensity = (nuit ? .33 : .4) * (1 - w * .5);
    if(anim.sol) anim.sol.material.color.setRGB(1 - w * .18, 1 - w * .16, 1 - w * .1);
  }
  function majPluie(dt, cx, cz){
    const l = anim.pluie; if(!l) return; l.visible = (E.w || 0) > .02; if(!l.visible) return;
    const N = Math.round(anim.pluieN * clamp(E.w, 0, 1)), pos = l.geometry.attributes.position.array;
    for(let i = 0; i < anim.pluieN; i++){ const g = anim.gouttes[i]; g[1] -= 38 * dt; if(g[1] < 0) g[1] += 30; const on = i < N; const x = cx + g[0], y = on ? g[1] : -50, z = cz + g[2]; pos.set([x, y, z, x - .15, y + .9, z - .1], i * 6); }
    l.geometry.attributes.position.needsUpdate = true;
  }
  // la caméra : de dessus (exactement le cadre du dessin du tracé) ou de suivi, toujours de trois quarts
  // Les vues. « Course » : une vue haute et inclinée, loin derrière la voiture, comme dans les jeux de dessin de trajectoire (fausse 3D : la voiture monte vers le haut de l'écran) ;
  // « Carte » : la même vue haute, mais le nord reste en haut (comme le tracé) ; « 3/4 face » et « 3/4 arrière » : plus près de la voiture.
  // off : l'angle de la caméra autour de la voiture (0 = derrière, 180 = devant) ; lag : la caméra traîne un peu (pas quand elle est devant, sinon la voiture la rattrape)
  const PRESETS = [{ nom:'Fixe', point:true, h:52, large:110, fov:50, lag:true }, { nom:'Course', d:48, h:66, off:0, ahead:16, fov:44, lag:true, k:3.4 }, { nom:'Carte', d:48, h:68, off:0, ahead:16, fov:44, lag:true, fixe:true }, { nom:'3/4 face', d:12.5, h:3.8, off:148, ahead:.8, fov:52, lag:false, k:5 }, { nom:'3/4 arrière', d:13, h:4.4, off:36, ahead:3.5, fov:52, lag:true, k:5 }];
  function majCamera(dt){
    if(vue === 'dessus' || !E.voitures.length){
      cam.fov = 30; const hh = (H / 2) / Math.tan(cam.fov * Math.PI / 360); cam.position.set(W / 2, hh, H / 2); cam.up.set(0, 0, -1); cam.lookAt(W / 2, 0, H / 2); cam.updateProjectionMatrix(); cam0.init = true; return;
    }
    const d = E.voitures.find(x => x.id === E.suivre) || E.voitures[0], v = voitures.get(d.id); if(!v) return;
    const p = PRESETS[preset % PRESETS.length], x = d.x * S, z = d.y * S, a = p.fixe ? -Math.PI / 2 : d.a;
    if(p.point){                          // une caméra de télévision sur un point fixe (au milieu du circuit, en hauteur) : elle tourne pour suivre la voiture, et zoome pour garder à peu près la moitié du circuit dans le champ
      if(cam0.init){ cam0.x = x; cam0.z = z; cam0.init = false; }
      cam0.x += (x - cam0.x) * Math.min(1, dt * 5); cam0.z += (z - cam0.z) * Math.min(1, dt * 5);
      cam.position.set(monde.cx, p.h, monde.cz); cam.up.set(0, 1, 0);
      const D = Math.hypot(cam0.x - monde.cx, cam0.z - monde.cz, p.h), vf = clamp(2 * Math.atan((p.large / cam.aspect / 2) / D) * 180 / Math.PI, 20, 66);
      cam.fov += (vf - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); cam.lookAt(cam0.x, .6, cam0.z); return;
    }
    if(cam0.init){ cam0.x = x; cam0.z = z; cam0.yaw = a; cam0.init = false; }
    // le cap est lissé : la caméra balance dans les virages, et la voiture reste dans la même position à l'écran
    let da = a - cam0.yaw; while(da > Math.PI) da -= 2 * Math.PI; while(da < -Math.PI) da += 2 * Math.PI;
    cam0.yaw += da * Math.min(1, dt * (p.k || 5));
    const kp = p.lag ? 9 : 80; cam0.x += (x - cam0.x) * Math.min(1, dt * kp); cam0.z += (z - cam0.z) * Math.min(1, dt * kp);
    const fx = Math.cos(cam0.yaw), fz = Math.sin(cam0.yaw), rx = -fz, rz = fx, off = p.off * Math.PI / 180, haut = p.h > 20, dist = p.d + v.vit * (haut ? .08 : .035), hh = p.h + v.vit * (haut ? .18 : .01);
    const bx = -Math.cos(off) * dist, sx = Math.sin(off) * dist;
    cam.position.set(cam0.x + fx * bx + rx * sx, hh, cam0.z + fz * bx + rz * sx);
    cam.up.set(0, 1, 0);
    cam.fov += ((p.fov + (haut ? 0 : clamp(v.vit * .12, 0, 10))) - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix();
    cam.lookAt(cam0.x + fx * p.ahead, 0, cam0.z + fz * p.ahead);
  }
  function majEtiquettes(){
    if(!conteneurTags) return;
    const vus = new Set(), v3 = new T3.Vector3(), cvR = cv3.getBoundingClientRect(), cR = conteneurTags.getBoundingClientRect();
    for(const d of E.voitures){
      if(d.fantome || d.elimine || !d.nom) continue; vus.add(d.id);
      let t = tags.get(d.id); if(!t){ t = document.createElement('div'); t.className = 'tag3d'; conteneurTags.appendChild(t); tags.set(d.id, t); }
      const v = voitures.get(d.id); if(!v) continue;
      v3.set(d.x * S, 2.1, d.y * S).project(cam);
      const sx = (v3.x * .5 + .5) * cvR.width + cvR.left - cR.left, sy = (-v3.y * .5 + .5) * cvR.height + cvR.top - cR.top;
      const suivi = d.id === E.suivre && vue === 'suivi';
      t.style.display = v3.z > 1 || suivi ? 'none' : 'block'; t.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
      t.dataset.id = d.id; t.style.setProperty('--c', d.couleur); { const n = parseInt(d.couleur.slice(1), 16); t.style.color = ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#15121F' : '#FFFFFF'; } const txt = `${d.rang ? d.rang + '. ' : ''}${d.nom}`; if(t.textContent !== txt) t.textContent = txt; t.classList.toggle('moi', !!d.humain);
    }
    for(const [id, t] of tags) if(!vus.has(id)){ t.remove(); tags.delete(id); }
  }
  function dessiner(dt){
    if(!ok || !scene || !actif) return;
    temps += dt;
    majVoitures(dt); majParticules(dt); majMonde(dt); majCiel(); majCamera(dt); majPluie(dt, cam.position.x, cam.position.z);
    R.render(scene, cam); majEtiquettes();
  }
  function boucle(now){
    raf = requestAnimationFrame(boucle);
    const dt = Math.min(.05, (now - dernier) / 1000); dernier = now;
    if(E.externe) return;                       // la course appelle elle-même dessiner() à chaque image
    dessiner(dt);
  }
  /* ---------- Les commandes de l'extérieur ---------- */
  function visible(b){ actif = !!b && ok; cancelAnimationFrame(raf); if(actif){ dernier = performance.now(); raf = requestAnimationFrame(boucle); } }
  function maj(e){ E = Object.assign(E, e); }
  return {
    S, init, charger, taille, visible, maj, dessiner,
    get ok(){ return ok; },
    get vue(){ return vue; }, set vue(v){ vue = v; cam0.init = true; },
    get preset(){ return preset; }, set preset(v){ preset = v; cam0.init = true; },
    nbPresets:PRESETS.length,
    etiquettes(el){ conteneurTags = el; },
    externe(b){ E.externe = !!b; },
  };
})();
