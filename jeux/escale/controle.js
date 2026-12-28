/* Escale : les six mini-jeux de contrôle, en 3D, façon maquette (v265).
   - Passeports (départs) : comparer le passeport, la photo, la carte d'embarquement et le visa aux consignes du jour.
   - Rayons X (sûreté) : repérer les objets interdits sur l'écran du scanner (l'image est calculée d'après les vrais objets 3D).
   - Portique (sûreté) : passer le détecteur à main sur le voyageur.
   - Douane (arrivées) : lire la déclaration, ouvrir la valise, soulever les vêtements, saisir ce qui n'est pas en règle.
   - Tri des bagages et dégivrage des avions.
   On les ouvre en touchant le poste dans le terminal. La partie de l'aéroport est en pause pendant ce temps ; un bon service rapporte
   une prime (surFin). Les records sont gardés à part (escale-controle).
   La 3D utilise le moteur de la scène de l'aéroport (ESCALE_3D.kit), les personnages de commun/gens.js et les objets de escale/objets.js. */
window.ESCALE_CONTROLE = (() => {
'use strict';
const M = window.ESCALE_MONDE;
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const lisse = u => u * u * (3 - 2 * u);
const hasard = (a, b) => a + Math.random() * (b - a);
const entier = (a, b) => Math.floor(hasard(a, b + 1));
const piocher = l => l[Math.floor(Math.random() * l.length)];
const melanger = l => { for(let i = l.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const lire = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(k)); return v ?? d; }catch(e){ return d; } };
const ecrire = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
const que = s => (/^[aeiouhéè]/i.test(s) ? 'qu\'' : 'que ') + s, maj1 = s => s[0].toUpperCase() + s.slice(1), et = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];
const POLICE = '"Bricolage Grotesque", system-ui, sans-serif';
const DUREE = 180, VIES = 3, EP = 1.16;                              // EP : l'échelle des personnages (1,7 m environ)

let K = null, T3 = null, GENS = null, OB = null, scene = null, cam = null, soleil = null, L = 1, H = 1, actif = false, J = null, ui = null, quitter = null;
const cliquables = [], docs = [];
const camPos = { p:null, l:null, fov:30 };

/* ---------- Petits outils de dessin ---------- */
function toile(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const tex = new T3.CanvasTexture(c); tex.anisotropy = 8; return { c, g, tex, w, h }; }
function rr(g, x, y, w, h, r){ g.beginPath(); if(g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
function ecrit(g, s, x, y, px, coul = '#2F3A52', poids = 800, align = 'left', max = 0){
  g.font = `${poids} ${px}px ${POLICE}`;
  if(max) while(g.measureText(s).width > max && px > 12){ px -= 2; g.font = `${poids} ${px}px ${POLICE}`; }
  g.fillStyle = coul; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
}
// un texte sur plusieurs lignes ; rend la hauteur suivante
function ecritLignes(g, s, x, y, px, coul, poids, max, pas){ g.font = `${poids} ${px}px ${POLICE}`; let l = ''; for(const m of s.split(' ')){ if(g.measureText(l + m).width > max && l){ ecrit(g, l, x, y, px, coul, poids); y += pas; l = ''; } l += m + ' '; } ecrit(g, l, x, y, px, coul, poids); return y + pas; }
const plan = (w, h, tex, opts = {}) => new T3.Mesh(new T3.PlaneGeometry(w, h), new T3.MeshBasicMaterial(Object.assign({ map:tex, side:T3.DoubleSide }, opts)));
const bloc = pieces => K.objet(pieces);
// boîte (posée en y), cylindre, boule : les pièces du décor
const bo = (w, h, d, x, y, z, c, o = {}) => o.b > .05 ? { g:GENS.boite(w, h, d, o.b), p:[x, y + h / 2, z], r:o.r, c } : { f:'boite', d:[w, h, d, o.b ?? Math.min(.05, Math.min(w, h, d) * .28)], p:[x, y + h / 2, z], r:o.r, c };
const cy = (r, h, x, y, z, c, o = {}) => ({ f:'cyl', d:[o.r2 ?? r, r, h, o.n || 18], p:[x, y + h / 2, z], r:o.r, c });
const sp = (r, x, y, z, c, s, o = {}) => ({ f:'boule', d:[r, o.n || 14], p:[x, y, z], s, r:o.r, c });
const tube = (P, c, na = 9, nl = 12) => ({ g:GENS.tuyau(P, na, nl), c });
function jeter(o){ if(!o) return; if(o.parent) o.parent.remove(o); o.traverse(x => { if(x.geometry && !x.userData.garde) x.geometry.dispose(); }); }
const date = d => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
const plusJours = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ans = (n, d) => { let a = d.getFullYear() - n.getFullYear(); if(d.getMonth() < n.getMonth() || (d.getMonth() === n.getMonth() && d.getDate() < n.getDate())) a--; return a; };

/* ---------- Les voyageurs ---------- */
const PRENOMS = { f:['Léa', 'Chloé', 'Manon', 'Inès', 'Camille', 'Sarah', 'Emma', 'Zoé', 'Jade', 'Lina', 'Anna', 'Nina', 'Elsa', 'Rose', 'Mila', 'Alice', 'Lucie', 'Jeanne'], h:['Hugo', 'Lucas', 'Louis', 'Jules', 'Nathan', 'Tom', 'Noah', 'Adam', 'Théo', 'Rayan', 'Paul', 'Malo', 'Yanis', 'Sacha', 'Victor', 'Léon', 'Marius', 'Gabin'] };
const NOMS = ['MARTIN', 'BERNARD', 'DURAND', 'MOREAU', 'LEFÈVRE', 'GARNIER', 'ROUX', 'FONTAINE', 'CHEVALIER', 'MOREL', 'GIRARD', 'BLANC', 'GUÉRIN', 'MULLER', 'PERRIN', 'FAURE', 'ANDRIEU', 'MARCHAND', 'DUMAS', 'LEMOINE', 'RENAUD', 'BARON', 'CARRÉ', 'VIDAL', 'RIVIÈRE', 'COLIN', 'BRUNET', 'PICARD', 'AUBERT', 'LEROY'];
const PAYS = [['France', '#7A2A46'], ['Valdorie', '#8A3350'], ['Kestrie', '#33628F'], ['Ostrane', '#3E7F4C'], ['Bralie', '#6C4B99'], ['Morvanie', '#A06C24'], ['Sélénie', '#24717A'], ['Tarvosie', '#96402E']];
// un voyageur au hasard : sans chapeau (on doit voir ses cheveux)
const voyageur = o => { const t = GENS.traits(Object.assign({ chapeau:null, sac:piocher([null, 'dos', 'bandouliere', null]) }, o)); return t; };
const agent = (metier, o) => Object.assign(GENS.traits({ chapeau:null, sac:null, age:'adulte' }), { barbe:false }, GENS.METIERS[metier], o);
// quelqu'un dans une scène : la scène garde la liste de ses personnages, pour les faire vivre
function personne(gr, t, x = 0, z = 0, cap = 0, o = {}){
  const g = GENS.creer(t); g.scale.setScalar(EP); g.position.set(x, 0, z); g.rotation.y = cap; g.userData.p.cap = cap; g.userData.role = o.role || ''; g.userData.pause = hasard(2, 9); gr.add(g); (gr.userData.gens = gr.userData.gens || []).push(g); return g;
}
function partir(gr, g){ if(!g) return; const l = gr.userData.gens || [], i = l.indexOf(g); if(i >= 0) l.splice(i, 1); GENS.jeter(g); }
const aller = (g, x, z, d, fin) => GENS.marcher(g, g.position.x, g.position.z, x, z, d, fin);
const marche = g => !!g.userData.p.but, hTete = g => EP * 1.46 * g.userData.traits.taille;
// une file : le premier vient au guichet, les autres avancent, quelqu'un arrive au bout
function creerFile(gr, places, tirer){
  const F = places.map(([x, z]) => personne(gr, tirer(), x, z, hasard(-.25, .25), { role:'file' }));
  return { L:F, suivant(){ const a = F.shift(); a.userData.role = ''; F.forEach((q, i) => { q.userData.p.cap = hasard(-.25, .25); aller(q, places[i][0], places[i][1], 1.1 + i * .12); }); const [x, z] = places[places.length - 1], n = personne(gr, tirer(), x + hasard(-.3, .3), z - 2.4, 0, { role:'file' }); aller(n, x, z, 1.9); F.push(n); return a; } };
}
// la vie des figurants : regarder sa montre, son téléphone, tourner la tête
function vivre(gr, dt){
  for(const g of [...(gr.userData.gens || [])]){ GENS.maj(g, dt); if(!g.userData.role || marche(g)) continue; g.userData.pause -= dt; if(g.userData.pause > 0) continue; g.userData.pause = hasard(4, 12); if(g.userData.role === 'file') GENS.geste(g, piocher(['montre', 'telephone', 'telephone', 'hausser'])); else GENS.geste(g, piocher(['oui', 'montre', 'non'])); }
}
// la photo d'identité : le voyageur lui-même, en chemise grise devant un fond clair
function portrait(t, w, h){
  const g = GENS.creer(Object.assign({}, t, { tenue:'chemise', haut:0xA9B6C6, sac:null, chapeau:null, taille:1, largeur:1, jambes:'pantalon' })), c = new T3.PerspectiveCamera(17, w / h, .1, 20); c.position.set(0, 1.24, 3.1); c.lookAt(0, 1.2, 0); c.updateMatrixWorld(); GENS.humeur(g, 'neutre'); g.userData.p.pose = 'photo'; GENS.maj(g, 0);
  const cv = OB.photographier(g, c, w, h, 0xDCE7EF); GENS.jeter(g); return cv;
}

// une étiquette qui fait toujours face à la caméra
function etiquette(txt, coul = '#2F3A52', fond = '#FFFFFF', l = 320){
  const t = toile(l, 80); rr(t.g, 4, 4, l - 8, 72, 30); t.g.fillStyle = fond; t.g.fill(); ecrit(t.g, txt, l / 2, 43, 42, coul, 900, 'center', l - 36);
  const s = new T3.Sprite(new T3.SpriteMaterial({ map:t.tex, depthTest:false, transparent:true })); s.scale.set(.05 * l / 80, .05, 1); s.renderOrder = 20; return s;
}

/* ---------- Les documents posés sur le guichet (on les touche pour les lire en grand) ---------- */
function doc(t, w, h, pos, rot, parent){
  const m = plan(w, h, t.tex, { transparent:true }); m.position.set(...pos); m.rotation.set(...rot); parent.add(m);
  const d = { m, w, h, t, z:0, a:1, src:null, cible:false, p0:m.position.clone(), q0:m.quaternion.clone(), parent };
  m.userData.clic = () => { const z = !d.cible; for(const o of docs) o.cible = false; d.cible = z; };
  docs.push(d); cliquables.push(m); return d;
}
// le voyageur tend un document : il glisse de sa main au guichet
function tendre(d, de, retard = 0){ d.m.visible = true; d.src = d.parent.worldToLocal(new T3.Vector3(...de)); d.a = -retard; }
const fermerDocs = () => { for(const d of docs) d.cible = false; };
function majDocs(dt){
  if(!docs.length) return;
  const dir = new T3.Vector3(), up = new T3.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), t = Math.tan(cam.fov * PI / 360), base = new T3.Vector3();
  cam.getWorldDirection(dir);
  for(const d of docs){
    if(!d.m.visible) continue;
    d.z = clamp(d.z + (d.cible ? 1 : -1) * dt * 5, 0, 1); base.copy(d.p0); let e = 1;
    if(d.a < 1){ d.a = Math.min(1, d.a + dt * 2.4); const u = lisse(Math.max(0, d.a)); base.lerpVectors(d.src, d.p0, u); base.y += Math.sin(u * PI) * .12; e = .25 + .75 * u; }
    d.m.scale.setScalar(e);
    if(!d.z){ d.m.position.copy(base); d.m.quaternion.copy(d.q0); d.m.renderOrder = 0; d.m.material.depthTest = true; continue; }
    const dist = Math.max(d.w / (.93 * 2 * t * cam.aspect), d.h / (.6 * 2 * t)), vh = 2 * dist * t;
    const cible = cam.position.clone().addScaledVector(dir, dist).addScaledVector(up, -vh * .02);
    d.parent.worldToLocal(cible);
    const q = d.parent.getWorldQuaternion(new T3.Quaternion()).invert().multiply(cam.quaternion);
    const u = lisse(d.z);
    d.m.position.lerpVectors(base, cible, u); d.m.quaternion.slerpQuaternions(d.q0, q, u); d.m.renderOrder = 30; d.m.material.depthTest = false; d.m.scale.setScalar(1);
  }
}
// la caméra recule assez pour que toute la largeur et toute la hauteur voulues tiennent à l'écran ; l'objectif est long (peu de perspective)
function recul(l, dir, fov, asp, largeur, hauteur){
  const n = Math.hypot(...dir), t = Math.tan(fov * PI / 360), d = Math.max(largeur / 2 / (t * asp), hauteur / 2 / t);
  return { p:l.map((v, i) => v + dir[i] / n * d), l, fov };
}

/* ---------- Le décor commun ---------- */
const TEXS = new Map();
function motif(cle, w, h, f){ let c = TEXS.get(cle); if(!c){ c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); TEXS.set(cle, c); } const t = new T3.CanvasTexture(c); t.anisotropy = 8; return t; }
// un beau carrelage, avec des reflets doux
function sol(gr, c1, c2, w = 30, d = 24, z = -6){
  const t = motif('sol' + c1 + c2, 512, 512, (g, W) => { for(let i = 0; i < 4; i++) for(let k = 0; k < 4; k++){ g.fillStyle = (i + k) & 1 ? c1 : c2; g.fillRect(i * 128, k * 128, 128, 128); g.fillStyle = 'rgba(70,75,95,.07)'; g.fillRect(i * 128, k * 128, 128, 128); g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(i * 128 + 14, k * 128 + 84); g.lineTo(i * 128 + 84, k * 128 + 14); g.lineTo(i * 128 + 106, k * 128 + 14); g.lineTo(i * 128 + 14, k * 128 + 106); g.fill(); } g.strokeStyle = 'rgba(120,110,95,.2)'; g.lineWidth = 2.5; for(let i = 0; i <= 4; i++){ g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, W); g.moveTo(0, i * 128); g.lineTo(W, i * 128); g.stroke(); } });
  t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(w / 2.8, d / 2.8); const m = new T3.Mesh(new T3.PlaneGeometry(w, d), new T3.MeshLambertMaterial({ map:t })); m.rotation.x = -PI / 2; m.position.z = z; m.receiveShadow = true; gr.add(m); return m;
}
// ce qu'on voit par les baies vitrées : le ciel, les montagnes, les avions au poste
function vuePiste(){
  return motif('vue', 2048, 256, (g, W, Ht) => {
    const cl = g.createLinearGradient(0, 0, 0, Ht); cl.addColorStop(0, '#A9D8F0'); cl.addColorStop(.7, '#E3F3F9'); g.fillStyle = cl; g.fillRect(0, 0, W, Ht);
    g.fillStyle = 'rgba(255,255,255,.8)'; for(let i = 0; i < 9; i++){ const x = i * 240 + 60, y = 30 + (i * 53 % 60); for(const [a, b, r] of [[0, 0, 22], [24, -8, 28], [52, 0, 20], [28, 8, 24]]){ g.beginPath(); g.ellipse(x + a, y + b, r * 1.3, r * .62, 0, 0, 7); g.fill(); } }
    for(const [c, y0, a, f] of [['#BBD3DF', 130, 46, .006], ['#9FC0AE', 158, 24, .011]]){ g.fillStyle = c; g.beginPath(); g.moveTo(0, Ht); for(let x = 0; x <= W; x += 8) g.lineTo(x, y0 - a * Math.abs(Math.sin(x * f) * .7 + Math.sin(x * f * 2.3 + 1) * .4)); g.lineTo(W, Ht); g.fill(); }
    g.fillStyle = '#B4D292'; g.fillRect(0, 168, W, 20); g.fillStyle = '#C3C8CC'; g.fillRect(0, 186, W, 70); g.fillStyle = '#EBC254'; g.fillRect(0, 226, W, 3);
    const avion = (x, y, s, c, sens) => { g.save(); g.translate(x, y); g.scale(s * sens, s); g.fillStyle = '#F6F2EA'; g.beginPath(); g.moveTo(-120, -4); g.quadraticCurveTo(-60, -20, 90, -18); g.quadraticCurveTo(128, -14, 130, 0); g.quadraticCurveTo(122, 12, 84, 14); g.lineTo(-50, 14); g.quadraticCurveTo(-96, 10, -120, -4); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(-122, -4); g.lineTo(-138, -56); g.lineTo(-114, -56); g.lineTo(-76, -14); g.fill(); g.fillStyle = '#A9B4C0'; g.beginPath(); g.moveTo(14, 4); g.lineTo(-44, 34); g.lineTo(-62, 34); g.lineTo(-22, 4); g.fill(); g.fillStyle = c; rr(g, -6, 14, 42, 17, 8); g.fill(); g.fillStyle = '#5E7C99'; for(let i = 0; i < 13; i++) g.fillRect(-62 + i * 12, -9, 6, 6); g.fillRect(108, -12, 14, 7); g.fillStyle = '#3A4150'; for(const a of [-20, -8, 96]){ g.beginPath(); g.arc(a, 38, 6, 0, 7); g.fill(); } g.fillRect(-15, 14, 3, 22); g.fillRect(95, 12, 3, 24); g.restore(); };
    avion(250, 190, .95, '#E0675A', 1); avion(760, 186, 1.1, '#4B87C5', -1); avion(1310, 190, 1, '#5FA878', 1); avion(1800, 186, 1.05, '#EB9A4C', -1);
    const engin = (x, c) => { g.fillStyle = c; rr(g, x, 206, 44, 18, 5); g.fill(); g.fillStyle = '#5E7C99'; g.fillRect(x + 30, 209, 10, 7); g.fillStyle = '#3A4150'; for(const a of [9, 34]){ g.beginPath(); g.arc(x + a, 225, 5, 0, 7); g.fill(); } }; engin(470, '#EBC254'); engin(1040, '#E0675A'); engin(1560, '#EBC254'); engin(530, '#F6F2EA');
  });
}
// la salle : le carrelage, un mur du fond avec ses baies vitrées, du bois, l'enseigne suspendue
function salle(gr, o){
  sol(gr, ...(o.sol || ['#EDE7DC', '#E6DFD2'])); const W = 26, z = o.z, P = [bo(W, .72, .34, 0, 0, z, 0xF3EEE4), bo(W, .07, .46, 0, .72, z + .02, 0xD9B98C), bo(W, 4, .34, 0, 3.05, z, 0xF3EEE4), bo(W, .16, .4, 0, 2.98, z + .03, o.accent)];
  for(let x = -W / 2 + .3; x < W / 2; x += .42) P.push(bo(.2, 3.4, .07, x, 3.36, z + .2, 0xDDBE92, { b:.02 })); for(let x = -W / 2; x <= W / 2; x += 2.1) P.push(bo(.11, 2.3, .26, x, .76, z, 0xFBF9F4, { b:.02 }));
  gr.add(bloc(P)); const v = plan(W, W / 8 * .86, vuePiste()); v.position.set(o.dx || 0, 1.86, z - .1); gr.add(v);
  const verre = new T3.Mesh(new T3.PlaneGeometry(W, 2.3), new T3.MeshBasicMaterial({ color:0xDFF1F8, transparent:true, opacity:.16, depthWrite:false })); verre.position.set(0, 1.9, z + .06); gr.add(verre);
  if(o.enseigne) enseigne(gr, o.enseigne, o.css, o.ex || 0, o.ey ?? 2.72, z + (o.dz ?? 1), o.el);
}
function enseigne(gr, txt, css, x, y, z, l = 3){
  const t = toile(1024, 176); t.g.fillStyle = css; t.g.fillRect(0, 0, 1024, 176); ecrit(t.g, txt, 512, 92, 82, '#FFFFFF', 900, 'center', 960); const h = l * 176 / 1024; const c = new T3.Color(css).getHex();
  gr.add(bloc([bo(l + .1, h + .1, .12, x, y - h / 2 - .05, z, c, { b:.03 }), ...[-1, 1].map(s => cy(.014, 2.4, x + s * l * .36, y + h / 2, z, 0xB9C2CC))])); const m = plan(l, h, t.tex); m.position.set(x, y, z + .064); gr.add(m);
}
const plante = (x, z, s = 1, y = 0) => { const P = [{ g:new T3.LatheGeometry([[0, 0], [.13, 0], [.18, .3], [.2, .31], [.2, .35], [.165, .35], [0, .33]].map(([a, b]) => new T3.Vector2(a * s, b * s)), 18), p:[x, y, z], c:0xF3EEE4 }]; for(let i = 0; i < 11; i++){ const a = i * 2.4, r = (.05 + (i % 4) * .045) * s, h = (.5 + (i * 7 % 5) * .09) * s; P.push(sp(.13 * s, x + Math.cos(a) * r * 1.7, y + h, z + Math.sin(a) * r * 1.7, [0x5E9C60, 0x7DB56C, 0x4F9A62][i % 3], [.42, 1.5, .13], { r:[Math.sin(a) * .5, -a, -Math.cos(a) * .5], n:10 })); } return P; };
// une file balisée : des poteaux et leurs sangles, le long de points [x, z]
function sangles(pts, c){ const P = []; pts.forEach(([x, z], i) => { P.push(cy(.15, .035, x, 0, z, 0x59616F), cy(.026, .94, x, .02, z, 0xC9D1DA, { n:12 }), sp(.04, x, .97, z, 0xC9D1DA)); if(i && !pts[i][2]){ const [a, b] = pts[i - 1], lg = Math.hypot(x - a, z - b), cap = Math.atan2(x - a, z - b); P.push({ f:'boite', d:[.012, .055, lg - .06, 0], p:[(x + a) / 2, .86, (z + b) / 2], r:[0, cap, 0], c }); } }); return P; }
// un tapis roulant : le caisson, les joues, la bande qui défile (rend une fonction « avancer »)
function tapis(gr, x, z, l, larg, y, versZ, c = 0xDCE2E8, accent = 0x59616F){
  const w = versZ ? larg : l, d = versZ ? l : larg, P = [bo(w, y - .08, d, x, 0, z, c, { b:.03 })]; for(const s of [-1, 1]) P.push(versZ ? bo(.05, .1, l, x + s * (larg / 2 - .012), y - .06, z, accent, { b:.012 }) : bo(l, .1, .05, x, y - .06, z + s * (larg / 2 - .012), accent, { b:.012 }));
  gr.add(bloc(P)); const t = motif('tapis', 64, 64, (g, W) => { g.fillStyle = '#4B5363'; g.fillRect(0, 0, W, W); g.fillStyle = '#5A6273'; g.fillRect(0, 0, W, 9); g.fillStyle = '#424958'; g.fillRect(0, 9, W, 3); }); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(1, l / .17); const m = new T3.Mesh(new T3.PlaneGeometry(larg - .06, l), new T3.MeshLambertMaterial({ map:t })); m.rotation.x = -PI / 2; if(!versZ) m.rotation.z = PI / 2; m.position.set(x, y, z); m.receiveShadow = true; gr.add(m);
  return dist => { t.offset.y = (t.offset.y + dist / .17) % 1; };
}
// la lumière : un ciel doux et un soleil avec ses ombres, réglés sur la zone de jeu
function eclairer(x, y, z, r, dir = [-.45, 1, .55], force = .5){
  if(!soleil){ const h = new T3.HemisphereLight(0xFFFFFF, 0xE4D9C8, .62); soleil = new T3.DirectionalLight(0xFFF1DA, force); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 3; soleil.shadow.bias = -.0004; scene.add(h, soleil, soleil.target); }
  const n = Math.hypot(...dir), D = r * 3, c = soleil.shadow.camera; soleil.intensity = force; soleil.target.position.set(x, y, z); soleil.position.set(x + dir[0] / n * D, y + dir[1] / n * D, z + dir[2] / n * D); c.left = c.bottom = -r; c.right = c.top = r; c.near = .1; c.far = D * 2.4; c.updateProjectionMatrix(); soleil.shadow.normalBias = r * .0055;
}

/* ---------- L'écran : la barre du haut, les messages, les boutons, les cartes ---------- */
function creerUi(){
  if(ui) return;
  const el = document.createElement('div'); el.className = 'mini'; el.hidden = true;
  el.innerHTML = `<div class="mHaut"><b class="mTitre"></b><span class="mTemps"></span><span class="mScore"></span><span class="mVies"></span><button class="mQuit" aria-label="Quitter">✕</button></div>
    <div class="mBulle"></div><div class="mConsigne"></div><div class="mMsg"></div><div class="mBas"></div><div class="mCarte" hidden></div>`;
  document.body.append(el);
  ui = { el, bulle:el.querySelector('.mBulle'), titre:el.querySelector('.mTitre'), temps:el.querySelector('.mTemps'), score:el.querySelector('.mScore'), vies:el.querySelector('.mVies'), consigne:el.querySelector('.mConsigne'), msg:el.querySelector('.mMsg'), bas:el.querySelector('.mBas'), carte:el.querySelector('.mCarte') };
  el.querySelector('.mQuit').onclick = () => fermer();
}
let tMsg = 0, surFin = null;
// la bulle de celui qui parle : elle suit sa tête
let bulleDe = null;
function bulle(g, txt, d = 2.6, cls = ''){ if(!g){ bulleDe = null; ui.bulle.className = 'mBulle'; return; } ui.bulle.textContent = txt; ui.bulle.className = 'mBulle vu ' + cls; bulleDe = { g, t:d }; if(g.userData.p) GENS.parler(g, Math.min(d, .5 + txt.length * .045)); majBulle(0); }
function majBulle(dt){
  if(!bulleDe) return; bulleDe.t -= dt; if(bulleDe.t <= 0 || !bulleDe.g.parent){ bulle(null); return; }
  const g = bulleDe.g, v = new T3.Vector3(0, g.userData.p ? hTete(g) + .1 : .5, 0).add(g.position); g.parent.localToWorld(v); v.project(cam); const w = ui.bulle.offsetWidth / 2, x = (v.x + 1) / 2 * L, cx = clamp(x, w + 8, L - w - 8);
  ui.bulle.style.left = cx + 'px'; ui.bulle.style.top = Math.max(H < 600 ? 122 : tMsg > 0 ? 214 : 158, (1 - v.y) / 2 * H) + 'px'; ui.bulle.style.setProperty('--pointe', clamp(x - cx, -w + 18, w - 18) + 'px');
}
// la prime de fin de service : l'aéroport la crédite (surFin est donné par la page) ; elle n'est versée qu'une fois par service
function primer(){ if(!J || J.paye || !surFin) return null; J.paye = true; return J.prime = surFin(J.type, J.score, J.bons, J.total); }
function dire(txt, type = 'info', duree = 2.8){ ui.msg.textContent = txt; ui.msg.className = 'mMsg vu ' + type; tMsg = duree; }
function consigne(txt){ ui.consigne.textContent = txt; ui.consigne.hidden = !txt; }
function boutons(l){
  ui.bas.innerHTML = ''; ui.bas.classList.toggle('nombreux', l.length > 3);
  for(const b of l){ const e = document.createElement('button'); e.className = 'mBtn ' + (b.cls || ''); e.textContent = b.t; if(b.style) e.style.cssText = b.style; e.onclick = () => { if(J && !J.fini) b.fn(); }; ui.bas.append(e); }
}
function majHaut(){
  ui.temps.textContent = `⏱ ${Math.floor(J.temps / 60)}:${String(Math.floor(J.temps % 60)).padStart(2, '0')}`;
  ui.score.textContent = `⭐ ${J.score}`;
  ui.vies.textContent = '❤️'.repeat(J.vies) + '🖤'.repeat(VIES - J.vies);
}

/* ---------- Le déroulé commun : une carte d'accueil, un service de 3 minutes, 3 erreurs permises ---------- */
const JEUX = {};
function bon(pts, txt){ J.score += pts; J.bons++; J.total++; dire(`✅ ${txt} · +${pts}`, 'ok'); majHaut(); }
function faute(txt){ J.vies--; J.total++; dire(`❌ ${txt}`, 'ko', 4.2); majHaut(); if(J.vies <= 0) finir('Trop d\'erreurs : ton chef te remplace au guichet.'); }
function points(pts, txt, type = 'ok'){ J.score = Math.max(0, J.score + pts); dire(`${pts >= 0 ? '✅' : '⚠️'} ${txt} · ${pts >= 0 ? '+' : ''}${pts}`, type); majHaut(); }
function carte(html, btns){
  ui.carte.innerHTML = html + '<div class="mCarteBtns"></div>'; ui.carte.hidden = false;
  const box = ui.carte.querySelector('.mCarteBtns');
  for(const b of btns){ const e = document.createElement('button'); e.className = 'mBtn ' + (b.cls || ''); e.textContent = b.t; e.onclick = b.fn; box.append(e); }
}
function accueillir(type){
  const G = JEUX[type], R = lire('escale-controle', {})[type];
  J = null; boutons([]); consigne(''); bulle(null); ui.msg.className = 'mMsg';
  carte(`<h2>${G.ico} ${G.titre}</h2>${G.regles}<p class="mRec">${R ? `🏆 Ton record : <b>${R.best}</b> points (${R.parties} service${R.parties > 1 ? 's' : ''})` : 'Un service dure 3 minutes. 3 erreurs, et c\'est fini.'}</p><p class="mRec">💶 Bien jouer rapporte une <b>prime</b> à l'aéroport.</p>`,
    [{ t:'▶️ Prendre mon poste', cls:'prim', fn:() => commencer(type) }, ...autrePoste(), { t:'↩️ Retour à l\'aéroport', fn:() => fermer() }]);
}
// aux départs, on choisit son poste de travail : passeports, rayons X ou portique
const POSTES_DEPART = ['passeports', 'securite', 'portique'];
let choix = false;
const autrePoste = () => choix ? [{ t:'🔄 Changer de poste', fn:choisirPoste }] : [];
function changer(type){
  for(const k in JEUX) JEUX[k].cacher();
  enCours = type; JEUX[type].montrer(); fermerDocs(); bulle(null);
  ui.titre.textContent = `${JEUX[type].ico} ${JEUX[type].titre}`; cadrer(1);
}
function choisirPoste(){
  J = null; boutons([]); consigne(''); bulle(null); ui.msg.className = 'mMsg';
  const tous = lire('escale-controle', {});
  carte(`<h2>👮 Choisis ton poste</h2><p>Où veux-tu travailler pour ce service ?</p>`,
    [...POSTES_DEPART.map(t => ({ t:`${JEUX[t].ico} ${JEUX[t].titre}${tous[t] ? ` · 🏆 ${tous[t].best}` : ''}`, cls:'choix', fn:() => { changer(t); accueillir(t); } })), { t:'↩️ Retour à l\'aéroport', fn:() => fermer() }]);
}
function commencer(type){
  ui.carte.hidden = true;
  J = { type, temps:DUREE, score:0, vies:VIES, bons:0, total:0, n:0, fini:false, t:0 };
  fermerDocs();
  JEUX[type].debut(J); majHaut();
}
// le record de chaque poste (aussi quand on quitte en cours de service)
function noter(){
  const tous = lire('escale-controle', {}), R = tous[J.type] || { best:0, parties:0 };
  tous[J.type] = { best:Math.max(R.best, J.score), parties:R.parties + 1, dernier:Date.now() }; ecrire('escale-controle', tous);
  return R;
}
function finir(pourquoi){
  if(!J || J.fini) return;
  J.fini = true; boutons([]); fermerDocs();
  const R = noter(), record = J.score > R.best, pr = primer();
  const G = JEUX[J.type];
  const prime = pr && pr.gain ? `<p class="mPrime">💶 Prime pour l'aéroport : <b>+${pr.gain.toLocaleString('fr-FR')} €</b><br><small>${pr.pret ? 'Prime pleine. Le prochain service payera plein tarif dans ' + Math.round(M.DELAI_PRIME / 60) + ' h de jeu.' : 'Prime réduite : ce poste a déjà rapporté récemment.'}</small></p>` : '';
  setTimeout(() => J && actif && carte(`<h2>${G.ico} Fin du service</h2><p>${pourquoi}</p><p class="mGros">⭐ ${J.score} points</p><p>${J.bons} contrôle${J.bons > 1 ? 's' : ''} réussi${J.bons > 1 ? 's' : ''} sur ${J.total}.</p><p class="mRec">${record ? '🏆 <b>Nouveau record !</b>' : `🏆 Record : <b>${R.best}</b>`}</p>${prime}`,
    [{ t:'🔁 Rejouer', cls:'prim', fn:() => commencer(J.type) }, ...autrePoste(), { t:'↩️ Retour à l\'aéroport', fn:() => fermer() }]), 900);
}

/* =====================================================================================================
   1) LE CONTRÔLE DES PASSEPORTS (départs)
   ===================================================================================================== */
JEUX.passeports = (() => {
  let gr = null, pup = null, pax = null, file = null, D = {}, auj = null, visas = [], tDecide = 0, attente = 0, tampon = null, garde = null, avis = [], photosAvis = [];
  // les consignes arrivent une à une : [à partir du voyageur n°, le texte, l'icône]
  const CONSIGNES = [
    [0, 'Le passeport doit être encore valable aujourd\'hui (date d\'expiration).', '📅'],
    [0, 'Le nom doit être le même sur le passeport et sur la carte d\'embarquement.', '🔤'],
    [3, 'La photo doit ressembler au voyageur (cheveux, lunettes, barbe). Les habits ne comptent pas.', '📷'],
    [6, 'La carte d\'embarquement doit être pour aujourd\'hui.', '🎫'],
    [9, 'Visa obligatoire pour les voyageurs de certains pays (voir la liste).', '🛂'],
    [12, 'Un enfant seul doit avoir une autorisation parentale signée, à son nom.', '🧒'],
    [15, 'Personne recherchée (voir l\'avis) : refuse, la police s\'en occupe.', '🚨'],
  ];
  const actives = n => CONSIGNES.filter(c => n >= c[0]);
  const BONJOUR = ['Bonjour !', 'Bonjour, voici mes papiers.', 'Bonsoir !', 'Je pars en vacances !', 'Tenez, tout est là.', 'C\'est la première fois que je prends l\'avion !', 'Je rentre chez moi.', 'Quelle file aujourd\'hui !', 'Un voyage pour le travail…', 'Bonjour, ça va ?'];
  const NERVEUX = ['Euh… bonjour.', 'Vite, je suis en retard !', 'Il fait chaud, non ?', 'Tout est en règle, hein !', 'Vous regardez vraiment tout ?'];
  const ENFANT = ['Je vais voir mamie !', 'Je prends l\'avion tout seul !', 'Bonjour ! J\'ai mon doudou.', 'C\'est haut, un avion ?'];
  const ATTEND = ['Mon avion part bientôt…', 'C\'est long…', 'Il y a un souci ?', 'Je vais rater mon vol !'], MERCI = ['Merci, bonne journée !', 'Super, merci !', 'Au revoir !', 'Merci beaucoup !', 'Chouette !'];
  const PINCE = { expire:['Oh non, il est périmé…', 'Je ne l\'avais pas vu !'], nom:['Ah… ce n\'est pas mon billet.', 'Mince, démasqué…'], photo:['C\'est… mon cousin sur la photo.', 'J\'ai changé, voilà tout !'], date:['Quoi, ce n\'est pas aujourd\'hui ?', 'Je me suis trompé de jour !'], visa:['Un visa ? Quel visa ?', 'Zut, le visa…'], mineur:['Maman a oublié le papier…', 'Je ne peux pas partir ?'], recherche:['Aïe, on m\'a reconnu !', 'Ce n\'est pas moi !'] };
  const tirerVoyageur = () => J && J.n >= 9 && Math.random() < .2 ? voyageur({ age:'jeune', enfant:true, taille:hasard(.7, .82), largeur:1.04, barbe:false, sac:'dos', tenue:piocher(['tshirt', 'sweat', 'pull', 'raye']), jambes:piocher(['pantalon', 'short']) }) : voyageur();
  function construire(){
    gr = new T3.Group(); salle(gr, { z:-4.9, dx:1.4, accent:0x4B77A8, sol:['#EDE8DE', '#E5DFD3'] });
    // la cabine : le guichet arrondi, son plateau de bois, le pupitre incliné, la vitre basse
    const P = [bo(2.5, .92, .5, 0, 0, -.2, 0x5C86B4, { b:.08 }), bo(2.5, .12, .52, 0, .1, -.2, 0x46698F, { b:.03 }), bo(2.2, .9, 1.2, 0, 0, .7, 0xE9E3D7, { b:.06 }), bo(2.64, .06, .66, 0, .92, -.22, 0xDDBB8C, { b:.025 }), bo(2.3, .05, 1.3, 0, .9, .68, 0xDDBB8C, { b:.02 }),
      ...[-1.22, 1.22].flatMap(x => [bo(.05, .5, .05, x, .96, -.42, 0xC9D1DA, { b:.015 })]),
      // les tiroirs du guichet
      ...[-.72, 0, .72].flatMap(x => [bo(.64, .26, .03, x, .58, 1.3, 0xF6F2EA, { b:.01 }), bo(.64, .5, .03, x, .05, 1.3, 0xF6F2EA, { b:.01 }), bo(.18, .025, .03, x, .74, 1.33, 0xC9A274, { b:.008 }), bo(.18, .025, .03, x, .47, 1.33, 0xC9A274, { b:.008 })]),
      // l'écran, la lampe, la tasse, le lecteur de passeports, le porte-crayons
      bo(.46, .31, .035, -.66, 1.2, .06, 0x3A4150, { b:.014, r:[-.16, .22, 0] }), cy(.03, .2, -.66, .97, .02, 0x59616F), cy(.11, .018, -.66, .96, .04, 0x59616F),
      cy(.045, .1, .98, .95, .1, 0xE0675A), { f:'tore', d:[.03, .009], p:[1.035, 1.0, .1], c:0xE0675A }, bo(.2, .1, .22, .2, .95, -.24, 0x46566E, { b:.03 }), bo(.15, .012, .12, .2, 1.05, -.22, 0x8FD0A5, { b:.004 }),
      cy(.045, .11, -.98, .95, .12, 0x8D72B5), ...[[-.99, .1, .1], [-.97, .13, -.12], [-.965, .1, .05]].map(([x, z, a], i) => cy(.007, .2, x, .97, z, [0xE0675A, 0xEBC254, 0x5FA878][i], { r:[a, 0, a] })),
      { f:'boite', d:[1.86, .035, .62, .012], p:[0, 1.13, .84], r:[.6, 0, 0], c:0xC9A274 }, { f:'boite', d:[1.78, .2, .3, .02], p:[0, 1.03, .7], c:0xB98F63 }];
    gr.add(bloc(P)); const v = new T3.Mesh(new T3.PlaneGeometry(2.4, .42), new T3.MeshBasicMaterial({ color:0xE8F6FB, transparent:true, opacity:.2, depthWrite:false })); v.position.set(0, 1.2, -.42); gr.add(v);
    // au fond : la file balisée, les plantes, des sas automatiques, un agent
    gr.add(bloc([...sangles([[-.8, -1.6], [-.8, -2.9], [-.8, -4.1]], 0x4B77A8), ...sangles([[.8, -1.6], [.8, -2.9], [.8, -4.1]], 0x4B77A8), ...plante(-1.7, -4.3, 1.35),
      ...[1.35, 1.95, 2.55].flatMap(x => [bo(.14, 1.05, 1, x, 0, -3.5, 0xF6F2EA, { b:.05 }), bo(.1, .02, .5, x, 1.05, -3.4, 0x5FA878, { b:.006 })]), ...[1.65, 2.25].map(x => bo(.4, .7, .02, x, .25, -3.5, 0xBFDDE8, { b:.006 })), bo(2, .12, .5, 1.95, 2.05, -3.5, 0x4B77A8, { b:.04 }), bo(.12, 2.1, .3, 1.02, 0, -3.5, 0xF6F2EA, { b:.04 }), bo(.12, 2.1, .3, 2.88, 0, -3.5, 0xF6F2EA, { b:.04 })]));
    garde = personne(gr, agent('police', { corps:'h', coupe:'court' }), -1.25, -2.3, .5, { role:'agent' });
    file = creerFile(gr, [[.34, -1.85], [-.3, -2.45], [.34, -3.05], [-.28, -3.7]], tirerVoyageur);
    // les documents, sur le pupitre incliné
    pup = new T3.Group(); pup.position.set(0, 1.15, .85); pup.rotation.x = .6; gr.add(pup); const R = -PI / 2;
    D.regles = doc(toile(640, 900), .36, .506, [-.7, .006, .0], [R, 0, .04], pup);
    D.passeport = doc(toile(768, 512), .52, .347, [-.21, .008, .04], [R, 0, 0], pup);
    D.carte = doc(toile(768, 330), .43, .185, [.31, .01, .15], [R, 0, -.05], pup);
    D.visa = doc(toile(560, 400), .33, .236, [.28, .012, -.11], [R, 0, .05], pup);
    D.avis = doc(toile(560, 760), .25, .34, [.62, 1.24, .02], [-.16, -.2, 0], gr);
    D.ecran = doc(toile(640, 440), .42, .289, [-.654, 1.357, .081], [-.16, .22, 0], gr); D.ecran.m.rotation.order = 'YXZ'; D.ecran.m.rotation.set(-.16, .22, 0); D.ecran.q0 = D.ecran.m.quaternion.clone();
    // le tampon et son encreur
    tampon = new T3.Group(); tampon.add(bloc([cy(.05, .024, 0, 0, 0, 0x59616F), cy(.027, .085, 0, .024, 0, 0xC29468, { r2:.019 }), sp(.039, 0, .135, 0, 0xC29468)])); tampon.userData.repos = new T3.Vector3(.75, .022, .12); tampon.position.copy(tampon.userData.repos); pup.add(tampon); pup.add(bloc([bo(.15, .018, .12, .75, .002, .12, 0x46566E, { b:.005 }), bo(.13, .004, .1, .75, .02, .12, 0xD2685A, { b:.001 })]));
    scene.add(gr);
  }
  function dessinerRegles(){
    const t = D.regles.t, g = t.g; g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = '#4B77A8'; g.fillRect(0, 0, t.w, 104);
    ecrit(g, 'Consignes du jour', 320, 54, 50, '#FFFFFF', 900, 'center', 600); g.fillStyle = '#FCEBD3'; rr(g, 26, 122, 588, 62, 16); g.fill(); ecrit(g, `Aujourd'hui : ${date(auj)}`, 320, 155, 38, '#C0533F', 900, 'center', 560);
    let y = 230; const l = actives(J ? J.n : 0), px = l.length > 5 ? 26 : 29; for(const [, c, i] of l){ ecrit(g, i, 26, y, 34); y = ecritLignes(g, c, 78, y, px, '#2F3A52', 700, 530, px + 8) + (l.length > 5 ? 9 : 18); if(i === '🛂'){ ecritLignes(g, visas.join(' · '), 78, y - 6, px, '#C0533F', 900, 530, px + 8); y += px + 16; } }
    t.tex.needsUpdate = true;
  }
  function dessinerPasseport(cachet){
    const t = D.passeport.t, g = t.g, v = pax.v, coul = PAYS.find(p => p[0] === v.pays)[1];
    g.fillStyle = '#FAF5E8'; g.fillRect(0, 0, t.w, t.h); g.save(); g.globalAlpha = .1; g.strokeStyle = coul; g.lineWidth = 2; for(let k = 0; k < 16; k++){ g.beginPath(); for(let x = 0; x <= t.w; x += 12) g.lineTo(x, 90 + k * 28 + Math.sin(x * .02 + k) * 11); g.stroke(); } g.beginPath(); g.arc(620, 300, 96, 0, 7); g.arc(620, 300, 72, 0, 7); g.stroke(); g.restore();
    g.fillStyle = coul; g.fillRect(0, 0, t.w, 74); ecrit(g, `PASSEPORT · ${v.pays.toUpperCase()}`, 26, 40, 40, '#F7E8B8', 900, 'left', 720);
    g.save(); rr(g, 26, 96, 226, 282, 12); g.clip(); g.drawImage(v.portrait, 26, 96, 226, 282); g.restore(); g.strokeStyle = 'rgba(60,70,90,.25)'; g.lineWidth = 3; rr(g, 26, 96, 226, 282, 12); g.stroke();
    const champ = (lib, val, y) => { ecrit(g, lib, 280, y, 22, '#8089A0', 700); ecrit(g, val, 280, y + 31, 36, '#2F3A52', 900, 'left', 470); };
    champ('Nom', v.nom, 106); champ('Prénom', v.prenom, 178); champ('Nationalité', v.pays, 250); champ('Né(e) le', date(v.naissance), 322);
    ecrit(g, 'Expire le', 26, 410, 24, '#8089A0', 700); ecrit(g, date(v.expire), 26, 448, 44, '#2F3A52', 900); ecrit(g, `N° ${v.numero}`, 742, 448, 30, '#8089A0', 800, 'right');
    g.fillStyle = 'rgba(47,58,82,.5)'; g.font = '700 22px monospace'; g.textAlign = 'left'; g.fillText(`P<${v.pays.slice(0, 3).toUpperCase()}${v.nom}<<${v.prenom.toUpperCase()}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').padEnd(52, '<'), 26, 492);
    if(cachet){ g.save(); g.translate(560, 270); g.rotate(-.22); g.globalAlpha = .88; g.strokeStyle = g.fillStyle = cachet === 'ok' ? '#3D9A5C' : '#CF4A3C'; g.lineWidth = 9; rr(g, -165, -58, 330, 116, 20); g.stroke(); g.lineWidth = 3; rr(g, -153, -46, 306, 92, 12); g.stroke(); ecrit(g, cachet === 'ok' ? 'ACCEPTÉ' : 'REFUSÉ', 0, 4, 58, g.fillStyle, 900, 'center'); g.restore(); }
    t.tex.needsUpdate = true;
  }
  function dessinerCarte(){
    const t = D.carte.t, g = t.g, v = pax.v, C = M.COMPAGNIES[v.comp];
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = C.c1; g.fillRect(0, 0, t.w, 66); ecrit(g, `${C.ico} ${C.nom} · Carte d'embarquement`, 20, 35, 32, '#FFFFFF', 900, 'left', 720);
    ecrit(g, 'Passager', 24, 98, 22, '#8089A0', 700); ecrit(g, `${v.nomCarte} ${v.prenomCarte}`, 24, 132, 38, '#2F3A52', 900, 'left', 510);
    ecrit(g, 'Vol', 24, 188, 22, '#8089A0', 700); ecrit(g, v.vol, 24, 220, 34, '#2F3A52', 900); ecrit(g, 'Vers', 210, 188, 22, '#8089A0', 700); ecrit(g, v.dest, 210, 220, 34, '#2F3A52', 900, 'left', 330);
    ecrit(g, 'Date du vol', 24, 268, 22, '#8089A0', 700); ecrit(g, date(v.dateCarte), 24, 300, 34, '#2F3A52', 900); ecrit(g, 'Porte', 270, 268, 22, '#8089A0', 700); ecrit(g, v.porte, 270, 300, 34, '#2F3A52', 900);
    g.strokeStyle = '#C5CCD6'; g.setLineDash([10, 9]); g.lineWidth = 3; g.beginPath(); g.moveTo(566, 72); g.lineTo(566, 322); g.stroke(); g.setLineDash([]);
    // un petit code carré, comme sur un vrai billet
    let s = v.numero.charCodeAt(4) * 977 + v.vol.charCodeAt(3) * 131; for(let i = 0; i < 13; i++) for(let k = 0; k < 13; k++){ s = (s * 1103515245 + 12345) & 0x7fffffff; const coin = (i < 3 && k < 3) || (i > 9 && k < 3) || (i < 3 && k > 9); if(coin ? !(i % 10 === 1 && k % 10 === 1) || true : s % 100 < 48){ g.fillStyle = '#2F3A52'; g.fillRect(592 + i * 12, 118 + k * 12, 12, 12); } }
    t.tex.needsUpdate = true;
  }
  // la petite fiche : le visa, ou l'autorisation parentale d'un enfant
  function dessinerVisa(){
    const t = D.visa.t, g = t.g, v = pax.v, X = v.visa || v.autorisation; if(!X) return; const c = v.visa ? '#3E7F4C' : '#C97A2B';
    g.fillStyle = v.visa ? '#EEF7EF' : '#FFF6E8'; g.fillRect(0, 0, t.w, t.h); g.strokeStyle = c; g.lineWidth = 9; rr(g, 8, 8, t.w - 16, t.h - 16, 18); g.stroke(); g.globalAlpha = .13; for(let k = 0; k < 9; k++){ g.lineWidth = 2; g.beginPath(); g.arc(t.w - 96, 116, 30 + k * 12, 0, 7); g.stroke(); } g.globalAlpha = 1;
    ecrit(g, v.visa ? 'VISA · Zone Escale' : 'AUTORISATION PARENTALE', 32, 58, v.visa ? 42 : 34, c, 900, 'left', 500); ecrit(g, v.visa ? 'Titulaire' : 'Enfant', 32, 118, 22, '#8089A0', 700); ecrit(g, `${X.nom} ${v.prenom}`, 32, 154, 38, '#2F3A52', 900, 'left', 500);
    if(v.visa){ ecrit(g, 'Nationalité', 32, 212, 22, '#8089A0', 700); ecrit(g, v.pays, 32, 246, 33, '#2F3A52', 900); ecrit(g, 'Valable jusqu\'au', 32, 304, 22, '#8089A0', 700); ecrit(g, date(X.fin), 32, 344, 42, '#2F3A52', 900); }
    else { ecrit(g, 'peut voyager seul(e) vers', 32, 208, 24, '#8089A0', 700); ecrit(g, v.dest, 32, 242, 33, '#2F3A52', 900); ecrit(g, 'Signature d\'un parent', 32, 300, 22, '#8089A0', 700); if(X.signee){ g.strokeStyle = '#33628F'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(44, 356); g.bezierCurveTo(90, 300, 120, 380, 160, 336); g.bezierCurveTo(190, 310, 220, 376, 300, 330); g.stroke(); } g.strokeStyle = '#C5CCD6'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 366); g.lineTo(330, 366); g.stroke(); }
    t.tex.needsUpdate = true;
  }
  function dessinerEcran(){
    const t = D.ecran.t, g = t.g, v = pax && pax.v; g.fillStyle = '#22304A'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = '#4B77A8'; g.fillRect(0, 0, t.w, 72); ecrit(g, 'Frontière · Poste 2', 24, 38, 36, '#FFFFFF', 900);
    ecrit(g, 'Aujourd\'hui', 24, 118, 30, '#A9CDEB', 700); ecrit(g, date(auj), 24, 172, 66, '#F7C860', 900);
    if(v){ ecrit(g, 'À l\'embarquement', 24, 244, 28, '#A9CDEB', 700); ecrit(g, `${v.vol} → ${v.dest}`, 24, 290, 42, '#FFFFFF', 900, 'left', 590); ecrit(g, `Porte ${v.porte}`, 24, 342, 34, '#FFFFFF', 800); } ecrit(g, `Voyageur n° ${(J ? J.n : 0) + 1}`, 24, 402, 28, '#A9CDEB', 700); t.tex.needsUpdate = true;
  }
  // l'avis de recherche : deux portraits, dont quelqu'un qui est déjà dans la file
  function nouvelAvis(){
    const a = piocher(file.L.slice(0, 4).filter(g => !g.userData.traits.enfant)) || file.L[1]; avis = [a.userData.traits, voyageur()]; melanger(avis); const t = D.avis.t, g = t.g;
    g.fillStyle = '#FFF3EE'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = '#C0453A'; g.fillRect(0, 0, t.w, 100); ecrit(g, '🚨 RECHERCHÉS', 280, 53, 52, '#FFFFFF', 900, 'center', 520);
    avis.forEach((x, i) => { const y = 122 + i * 312; g.drawImage(portrait(x, 240, 290), 30, y, 240, 290); g.strokeStyle = '#C0453A'; g.lineWidth = 5; g.strokeRect(30, y, 240, 290); ecrit(g, ['Le Renard', 'La Pie', 'Le Fantôme', 'La Loutre', 'Le Hibou'][entier(0, 4)], 292, y + 60, 36, '#2F3A52', 900, 'left', 250); ecritLignes(g, piocher(['vole des valises', 'voyage sans payer', 'faux billets', 'faux papiers']), 292, y + 110, 28, '#8089A0', 700, 250, 34); }); t.tex.needsUpdate = true; D.avis.m.visible = true;
  }
  const VOYELLES = 'AEIOU';
  function alterer(nom){
    const l = [...nom], idx = l.map((c, i) => VOYELLES.includes(c) ? i : -1).filter(i => i > 0);
    if(idx.length && Math.random() < .7){ const i = piocher(idx); l[i] = piocher([...VOYELLES].filter(c => c !== l[i])); return l.join(''); }
    return piocher(NOMS.filter(n => n !== nom));
  }
  const LONGUEURS = [['court', 'meche', 'epi', 'ras'], ['long', 'carre', 'queue'], ['chauve'], ['afro', 'boucle']];
  // un nouveau voyageur : ses papiers sont en règle… ou pas (selon les consignes déjà données)
  function nouveau(){
    const n = J.n, obj = file.suivant(), tr = obj.userData.traits, enfant = !!tr.enfant, dests = [...M.VILLES.moyen, ...M.VILLES.long].filter(v => !['Pointe-à-Pitre', 'La Réunion'].includes(v[0]));
    const comp = piocher(Object.keys(M.COMPAGNIES)), dest = piocher(dests), an0 = auj.getFullYear();
    const v = { pays:piocher(PAYS)[0], nom:piocher(NOMS), prenom:piocher(PRENOMS[tr.corps]), naissance:new Date(enfant ? an0 - entier(7, 13) : tr.age === 'vieux' ? an0 - entier(63, 82) : tr.age === 'jeune' ? an0 - entier(19, 27) : an0 - entier(28, 58), entier(0, 11), entier(1, 28)), numero:String(entier(10, 99)) + 'XK' + String(entier(10000, 99999)),
      comp, vol:`${M.COMPAGNIES[comp].code} ${entier(100, 989)}`, dest:dest[0], porte:'A' + String(entier(1, 12)).padStart(2, '0'), photo:{ ...tr }, dateCarte:auj, enfant };
    if(enfant) while(visas.includes(v.pays)) v.pays = piocher(PAYS)[0];
    v.expire = plusJours(auj, Math.random() < .25 ? entier(1, 25) : entier(30, 3200)); v.nomCarte = v.nom; v.prenomCarte = v.prenom;
    if(n >= 9 && visas.includes(v.pays)) v.visa = { nom:v.nom, fin:plusJours(auj, entier(3, 300)) };
    if(enfant) v.autorisation = { nom:v.nom, signee:true };
    // la fraude (environ un voyageur sur deux, une seule à la fois)
    const fraudes = ['expire', 'nom']; if(n >= 3) fraudes.push('photo', 'photo'); if(n >= 6) fraudes.push('date'); if(n >= 9 && !enfant) fraudes.push('visa', 'visa'); if(enfant) fraudes.push('mineur', 'mineur', 'mineur', 'mineur');
    let fraude = null;
    if(n >= 15 && avis.includes(tr)) fraude = 'recherche';
    else if(Math.random() < .47){
      fraude = piocher(fraudes);
      if(fraude === 'expire') v.expire = plusJours(auj, -(Math.random() < .45 ? entier(1, 20) : entier(21, 700)));
      if(fraude === 'date') v.dateCarte = plusJours(auj, piocher([-1, 1, 2, -2, 7, 30, -30]));
      if(fraude === 'nom'){ if(Math.random() < .75) v.nomCarte = alterer(v.nom); else v.prenomCarte = piocher(PRENOMS[tr.corps].filter(p => p !== v.prenom)); }
      if(fraude === 'photo'){
        const k = piocher(['cheveux', 'lunettes', 'coupe', ...(tr.corps === 'h' && !enfant ? ['barbe'] : [])]);
        if(k === 'cheveux' && tr.coupe !== 'chauve' && tr.coupe !== 'ras') v.photo.cheveux = (tr.cheveux + entier(1, GENS.CHEVEUX.length - 1)) % GENS.CHEVEUX.length;
        else if(k === 'coupe' || k === 'cheveux') v.photo.coupe = piocher(piocher(LONGUEURS.filter(l => !l.includes(tr.coupe) && !(tr.coupe === 'chignon' && l[0] === 'court') && (!enfant || l[0] !== 'chauve'))));
        else v.photo[k] = !tr[k];
      }
      if(fraude === 'visa'){ v.pays = piocher(visas); const s = Math.random(); v.visa = s < .45 ? null : s < .8 ? { nom:v.nom, fin:plusJours(auj, -entier(1, 90)) } : { nom:alterer(v.nom), fin:plusJours(auj, entier(3, 200)) }; }
      if(fraude === 'mineur'){ const s = Math.random(); v.autorisation = s < .35 ? null : s < .72 ? { nom:v.nom, signee:false } : { nom:alterer(v.nom), signee:true }; }
    }
    v.fraude = fraude; v.portrait = portrait(v.photo, 340, 424); pax = { v, obj, decide:false, impatient:false };
    dessinerPasseport(); dessinerCarte(); dessinerVisa(); dessinerEcran(); D.passeport.m.visible = D.carte.m.visible = D.visa.m.visible = false; fermerDocs(); boutons([]); obj.userData.p.cap = 0;
    aller(obj, 0, -.92, 1.05, () => {
      if(!J || J.fini) return; GENS.geste(obj, 'donner'); GENS.humeur(obj, fraude && Math.random() < .5 ? 'stress' : piocher(['content', 'content', 'neutre'])); bulle(obj, piocher(enfant ? ENFANT : fraude && Math.random() < .55 ? NERVEUX : BONJOUR), 2.4);
      const main = [-.2, 1.05, -.6]; tendre(D.passeport, main, .15); tendre(D.carte, main, .4); if(v.visa || v.autorisation) tendre(D.visa, main, .65); tDecide = 0; boutonsDecision();
    });
  }
  const RAISONS = {
    expire:v => `le passeport a expiré le ${date(v.expire)}`, nom:v => `le nom de la carte (${v.nomCarte} ${v.prenomCarte}) n'est pas celui du passeport`, photo:() => 'la photo ne correspond pas au voyageur', date:v => `son vol est le ${date(v.dateCarte)}, pas aujourd'hui`,
    visa:v => !v.visa ? `les voyageurs de ${v.pays} ont besoin d'un visa` : v.visa.fin < auj ? `le visa a expiré le ${date(v.visa.fin)}` : 'le nom du visa n\'est pas le bon',
    mineur:v => !v.autorisation ? 'un enfant seul doit avoir une autorisation parentale' : !v.autorisation.signee ? 'l\'autorisation n\'est pas signée' : 'l\'autorisation est au nom d\'un autre enfant', recherche:() => 'cette personne est recherchée',
  };
  function decider(ok){
    if(!pax || pax.decide || marche(pax.obj)) return;
    pax.decide = true; pax.ok = ok; boutons([]); fermerDocs(); tampon.userData.t = 0; tampon.userData.ok = ok;
    const v = pax.v, bonne = ok === !v.fraude, rapide = Math.max(0, Math.round(60 - tDecide * 4));
    if(bonne) bon(100 + rapide, ok ? 'Papiers en règle, bon voyage !' : `Bien vu : ${RAISONS[v.fraude](v)}.`); else faute(ok ? `Il fallait refuser : ${RAISONS[v.fraude](v)}.` : 'Il fallait accepter : tout était en règle.');
    if(ok){ GENS.humeur(pax.obj, v.fraude ? 'ravi' : 'content'); GENS.geste(pax.obj, v.fraude ? 'joie' : 'salut'); bulle(pax.obj, v.fraude ? piocher(['Ouf… merci !', 'Hé hé, merci !']) : piocher(MERCI), 1.7); }
    else { GENS.humeur(pax.obj, v.fraude === 'recherche' ? 'surpris' : v.fraude ? 'triste' : 'fache'); GENS.geste(pax.obj, v.fraude ? 'hausser' : 'non'); bulle(pax.obj, v.fraude ? piocher(PINCE[v.fraude]) : piocher(['Mais tout est en règle !', 'C\'est une erreur !']), 1.9); }
    if(v.fraude === 'recherche' && !ok){ aller(garde, -.62, -1.2, 1); garde.userData.suit = true; }
    attente = 1.5;
  }
  function boutonsDecision(){ boutons([{ t:'⛔ Refuser', cls:'rouge', fn:() => decider(false) }, { t:'✅ Tamponner', cls:'vert', fn:() => decider(true) }]); }
  return {
    ico:'🛂', titre:'Contrôle des passeports', get gr(){ return gr; },
    regles:`<p>Tu es à la police aux frontières. Pour chaque voyageur, vérifie ses papiers avec les <b>consignes du jour</b>, puis <b>tamponne</b> ou <b>refuse</b>.</p><ul><li>👆 Touche un document pour le lire en grand, touche-le encore pour le reposer.</li><li>📅 Regarde la date d'aujourd'hui sur l'écran et les consignes.</li><li>🆕 De nouvelles consignes arrivent : photo, date du vol, visas, enfants seuls, avis de recherche…</li></ul>`,
    camera:asp => asp < .9 ? recul([0, 1.5, .1], [0, .4, 1], 28, asp, 2.02, 3.2) : recul([.12, 1.5, .1], [0, .42, 1], 26, asp, 2.4, 2.05),
    montrer(){ if(!gr) construire(); gr.visible = true; eclairer(0, .7, -1.2, 3.8); if(!J) for(const k of ['passeport', 'carte', 'visa', 'avis', 'ecran', 'regles']) D[k].m.visible = false; },
    cacher(){ if(gr) gr.visible = false; },
    debut(){
      auj = new Date(2027, 2, 1 + entier(0, 300)); visas = melanger(PAYS.slice(1).map(p => p[0])).slice(0, 3); avis = [];
      if(pax){ partir(gr, pax.obj); pax = null; } for(const k in D) D[k].m.visible = k === 'regles' || k === 'ecran'; tampon.userData.t = null; tampon.position.copy(tampon.userData.repos); garde.position.set(-1.25, 0, -2.5); garde.userData.p.cap = .5; garde.userData.suit = false;
      dessinerRegles(); nouveau(); consigne('Vérifie : la date d\'expiration et le nom sur la carte.');
    },
    maj(dt){
      if(!pax) return;
      // le tampon s'abat sur le passeport, puis revient
      const T = tampon.userData; if(T.t != null){ const t0 = T.t; T.t += dt; const b = D.passeport.p0, u = clamp(T.t / .24, 0, 1), r = clamp((T.t - .42) / .3, 0, 1), cible = new T3.Vector3(b.x + .1, .02, b.z); tampon.position.lerpVectors(T.repos, cible, lisse(u) * (1 - lisse(r))); tampon.position.y += Math.sin(u * PI) * .16 + Math.sin(r * PI) * .12; if(t0 < .24 && T.t >= .24) dessinerPasseport(T.ok ? 'ok' : 'ko'); if(T.t > .75) T.t = null; }
      if(!pax.decide && !marche(pax.obj)){ tDecide += dt; if(tDecide > 11 && !pax.impatient){ pax.impatient = true; GENS.humeur(pax.obj, pax.v.enfant ? 'triste' : 'stress'); GENS.geste(pax.obj, 'montre'); bulle(pax.obj, piocher(ATTEND), 2.2); } }
      if(pax.decide && attente > 0){
        attente -= dt; if(attente > 0) return;
        fermerDocs(); D.passeport.m.visible = D.carte.m.visible = D.visa.m.visible = false; const o = pax.obj, ok = pax.ok, g0 = gr; o.userData.p.cap = null;
        aller(o, ok ? 2.4 : -2.5, ok ? -1.9 : -.95, 1.7, () => partir(g0, o)); if(garde.userData.suit){ garde.userData.suit = false; aller(garde, -2.9, -1, 1.8, () => { garde.position.set(-2.6, 0, -2.5); aller(garde, -1.25, -2.5, 1.5); garde.userData.p.cap = .5; }); }
        J.n++; const neuve = CONSIGNES.find(c => c[0] === J.n && J.n > 0); if(J.n === 15 || (J.n > 15 && !avis.some(a => file.L.some(g => g.userData.traits === a)))) nouvelAvis();
        if(neuve){ dessinerRegles(); consigne('🆕 ' + neuve[1]); dire('📋 Nouvelle consigne ! Regarde la feuille.', 'info', 3.2); D.regles.cible = true; }
        nouveau();
      }
    },
    decider,
    _etat:() => pax && pax.v, _pret:() => pax && !pax.decide && !marche(pax.obj),
  };
})();

/* =====================================================================================================
   2) LES RAYONS X (sûreté) : l'image du scanner est une vraie vue 3D des objets, avec leurs matières
   ===================================================================================================== */
JEUX.securite = (() => {
  let gr = null, ecran = null, sac = null, consignesT = null, B = null, etat = 'vide', tEtat = 0, sac3d = null, bande = null, pax = null, file = null, ag = null, voyant = null;
  // les objets interdits arrivent par vagues
  const VAGUES = [[0, ['couteau', 'ciseaux', 'bouteille']], [4, ['marteau', 'aerosol', 'tournevis']], [8, ['petards', 'petanque', 'rechaud']], [12, ['piolet', 'scie', 'batte']]];
  const PERMIS = ['ordinateur', 'tablette', 'telephone', 'console', 'livre', 'guide', 'chaussures', 'pull', 'tshirt', 'jean', 'brosse', 'dentifrice', 'cles', 'chargeur', 'flacons', 'creme', 'parapluie', 'lunettes', 'appareil', 'casque', 'peluche', 'pomme', 'banane', 'sandwich', 'chocolats', 'montre', 'portefeuille', 'voiturette', 'seche', 'masque', 'gants', 'eiffel', 'reveil', 'jumelles', 'trousse', 'jeu', 'savon', 'cadre', 'medicaments', 'echarpe', 'tongs'];
  const COURTS = { couteau:'Couteau', ciseaux:'Ciseaux', bouteille:'Bouteille', marteau:'Marteau', aerosol:'Aérosol', tournevis:'Tournevis', petards:'Pétards', petanque:'Pétanque', rechaud:'Réchaud', piolet:'Piolet', scie:'Scie', batte:'Batte' };
  const actifs = n => VAGUES.filter(v => n >= v[0]).flatMap(v => v[1]), nom = k => OB.O[k].nom;
  const EW = 1024, EH = 900, IX = 40, IY = 140, IW = 944, IH = 730, VL = .8, VH = VL * IH / IW, ES = 1.3;      // l'image du scanner et ce qu'elle montre (en mètres)
  const OUPS = ['Oh pardon, j\'avais oublié !', 'C\'est interdit, ça ?', 'Zut, c\'est à mon frère…', 'Je voulais juste bricoler !', 'Euh… comment c\'est arrivé là ?'], TENU = ['Et mon ordinateur ?', 'C\'est mon tour ?', 'Je pose tout ici ?', 'Bonjour !', 'Voilà mon sac.', 'Attention, c\'est fragile !'];
  let camX = null;
  function construire(){
    gr = new T3.Group(); salle(gr, { z:-5, accent:0x8D72B5, css:'#8D72B5', sol:['#E9E6EC', '#E0DCE5'] });
    // le tapis, le tunnel du scanner (coque ronde, bandes plombées, voyants), les bacs
    bande = tapis(gr, 0, 0, 7, .74, .62, false, 0xF1EEF4, 0x8D72B5);
    const P = [bo(.92, .6, .94, 0, .6, 0, 0xF6F3F8, { b:.09 }), bo(.94, .09, .96, 0, 1.0, 0, 0x8D72B5, { b:.03 }), ...[-1, 1].flatMap(s => [bo(.03, .42, .72, s * .455, .63, 0, 0x3A4150, { b:.01 }), ...[-.24, -.08, .08, .24].map(z => bo(.02, .4, .13, s * .472, .63, z, 0x59616F, { b:.004 }))]), ...[-2.6, 2.6].flatMap(x => [bo(.1, .55, .6, x, 0, 0, 0xC9D1DA)]),
      // le mât et le cadre du grand écran
      ...[-.7, .7].flatMap(x => [cy(.045, 1.8, x, 0, -.62, 0xC9D1DA)]), bo(1.76, 1.6, .1, 0, 1.76, -.5, 0x46566E, { b:.045 }), bo(1.84, .07, .16, 0, 1.72, -.48, 0x8D72B5, { b:.02 }),
      // les bacs gris, la table de fouille, les plantes
      ...[[-1.75, .05], [-2.3, -.05]].flatMap(([x, a]) => [{ f:'boite', d:[.46, .11, .52, .03], p:[x, .68, 0], r:[0, a, 0], c:0xB9C2CC }, { f:'boite', d:[.4, .02, .46, 0], p:[x, .735, 0], r:[0, a, 0], c:0x9AA5B2 }]), ...plante(-2.5, -4.1, 1.4), ...plante(2.7, -4.2, 1.2), ...sangles([[-1.6, -2.1], [-1.6, -3.4], [-1.6, -4.4]], 0x8D72B5)];
    gr.add(bloc(P)); voyant = new T3.Mesh(new T3.SphereGeometry(.035, 12, 9), new T3.MeshBasicMaterial({ color:0x9CB3A4 })); voyant.position.set(.34, 1.13, .47); gr.add(voyant);
    ag = personne(gr, agent('surete', { corps:'f', coupe:'queue', cheveux:0 }), .82, -1.35, -.35, { role:'agent' });
    file = creerFile(gr, [[-.62, -1.95], [-.95, -2.75], [-.7, -3.5]], voyageur);
    B = toile(EW, EH); ecran = plan(1.66, 1.66 * EH / EW, B.tex); ecran.position.set(0, 2.57, -.445); gr.add(ecran); ecran.userData.clic = hit => toucherEcran(hit.uv); cliquables.push(ecran);
    consignesT = doc(toile(640, 800), .33, .4125, [-.2, .82, .478], [0, 0, .03], gr); consignesT.m.scale.setScalar(1);
    camX = new T3.OrthographicCamera(-VL / 2, VL / 2, VH / 2, -VH / 2, .01, 6); scene.add(gr);
  }
  // la liste des objets interdits : l'objet et son image aux rayons X
  function dessinerConsignes(){
    const t = consignesT.t, g = t.g, l = actifs(J ? J.n : 0), col = l.length > 6 ? 3 : 2, w = 612 / col, h = l.length > 9 ? 158 : l.length > 6 ? 200 : 200; g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = '#8D72B5'; g.fillRect(0, 0, t.w, 96); ecrit(g, '🚫 Interdit en cabine', 320, 51, 50, '#FFFFFF', 900, 'center', 600);
    l.forEach((k, i) => { const x = 14 + (i % col) * w, y = 108 + Math.floor(i / col) * h, s = Math.min(w / 2 - 8, h - 50); g.fillStyle = i % 2 ^ (Math.floor(i / col) & 1) ? '#F6F1FA' : '#FBF7EE'; rr(g, x + 3, y + 3, w - 6, h - 6, 14); g.fill(); g.drawImage(OB.vignette(k, false), x + 7, y + 8, s, s); g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(OB.vignette(k, true), x + w - s - 7, y + 8, s, s); g.restore(); ecrit(g, COURTS[k], x + w / 2, y + h - 24, 27, '#2F3A52', 800, 'center', w - 16); });
    ecrit(g, 'Tout le reste peut passer.', 320, t.h - 26, 27, '#8089A0', 700, 'center'); t.tex.needsUpdate = true;
  }
  // un nouveau bagage : quelques affaires, parfois un objet interdit caché au milieu ; tout est de plus en plus en vrac
  function nouveau(){
    const n = J.n, nb = Math.min(10, 4 + Math.floor(n / 2.5)), interdits = actifs(n), sale = Math.random() < .55, nI = !sale ? 0 : Math.random() < .78 || n < 3 ? 1 : 2, type = piocher(['cabine', 'cabine', 'dos', 'dos', 'sport', 'mallette', 'main']), [dw, dd] = OB.SACS[type].dedans.map(v => v * ES);
    const liste = melanger([...PERMIS]).slice(0, nb - nI), derniers = VAGUES.filter(v => n >= v[0]).pop()[1]; for(let i = 0; i < nI; i++) liste.push(Math.random() < .45 ? piocher(derniers) : piocher(interdits));
    const g = new T3.Group(), contenu = new T3.Group(); const coque = OB.pourRx(type); coque.scale.setScalar(ES); g.add(coque, contenu); coque.userData.garde = true;
    const objets = liste.map(k => { const m = OB.pourRx(k), b = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox), s = b.getSize(new T3.Vector3()); m.userData.garde = true; return { k, m, w:s.x, d:s.z, rayon:Math.hypot(s.x, s.z) / 2, interdit:interdits.includes(k), trouve:false, faux:false }; }).sort((a, b) => b.w * b.d - a.w * a.d), poses = [];
    for(const o of objets){
      let best = null, bd = -1e9; const a = hasard(-PI, PI), ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)), mx = Math.max(0, (dw - (o.w * ca + o.d * sa)) / 2), mz = Math.max(0, (dd - (o.w * sa + o.d * ca)) / 2);
      for(let e = 0; e < 46; e++){ const x = hasard(-mx, mx), z = hasard(-mz, mz), d = Math.min(...poses.map(q => Math.hypot(q.x - x, q.z - z) - (q.o.rayon + o.rayon) * .62), 9); if(d > bd){ bd = d; best = { x, z }; } if(d > .02) break; }
      // un peu penchés : les premiers sacs sont bien rangés, les suivants beaucoup moins
      const v = clamp(.06 + n * .035, .06, .55) * (o.w > .25 ? .3 : 1); o.m.position.set(best.x, .03 + poses.length * .012, best.z); o.m.rotation.set(hasard(-v, v), a, hasard(-v, v), 'YXZ'); poses.push({ o, ...best }); contenu.add(o.m);
    }
    const c = piocher(OB.TISSUS); sac = { objets, type, n:n + 1, limite:Math.max(7.5, 14 - n * .35), t:0, scan:0, g, angle:0, images:[], trouves:0 }; radio();
    jeter(sac3d); sac3d = OB.objet(OB.SACS[type].f(c)); sac3d.position.set(-1.7, .625, 0); sac3d.rotation.y = hasard(-.08, .08); gr.add(sac3d);
    if(pax) partir(gr, pax); pax = file.suivant(); pax.userData.p.cap = 0; aller(pax, -.5, -.92, .9, () => { GENS.geste(pax, 'donner'); if(Math.random() < .55 && etat !== 'sort') bulle(pax, piocher(TENU), 1.8); });
    etat = 'entre'; tEtat = 0; boutons([]); voyant.material.color.setHex(0xEBC254);
  }
  // la prise de vue : de dessus, ou de biais (l'autre angle du scanner)
  function radio(){
    const A = sac.angle; if(A){ camX.up.set(0, 0, -1); camX.position.set(1.15, 1.7, 1.25); } else { camX.up.set(0, 0, -1); camX.position.set(0, 3, 0); } camX.lookAt(0, .07, 0); camX.updateMatrixWorld(); camX.updateProjectionMatrix();
    for(const o of sac.objets) o.m.visible = true; if(!sac.images[A]) sac.images[A] = OB.photographier(sac.g, camX, IW, IH, 0xF4F8FA, false); sac.g.updateMatrixWorld(true);
    for(const o of sac.objets){ const v = new T3.Box3().setFromObject(o.m).getCenter(new T3.Vector3()).project(camX); o.x = IX + (v.x + 1) / 2 * IW; o.y = IY + (1 - v.y) / 2 * IH; }
  }
  function dessinerEcran(){
    const g = B.g; g.fillStyle = '#22304A'; g.fillRect(0, 0, EW, EH); g.fillStyle = '#8D72B5'; g.fillRect(0, 0, EW, 78); ecrit(g, 'Scanner · Poste 1', 28, 41, 40, '#FFFFFF', 900);
    if(!sac){ ecrit(g, 'En attente d\'un bagage…', EW / 2, EH / 2, 46, '#A9CDEB', 800, 'center'); B.tex.needsUpdate = true; return; }
    ecrit(g, `Bagage n° ${sac.n}`, EW - 28, 41, 36, '#FFFFFF', 800, 'right');
    const reste = etat === 'decide' ? clamp(1 - sac.t / sac.limite, 0, 1) : 1; g.fillStyle = '#3A4B6B'; rr(g, 28, 96, EW - 56, 26, 13); g.fill(); g.fillStyle = reste > .35 ? '#7CCB92' : '#E0675A'; if(reste > .02){ rr(g, 28, 96, (EW - 56) * reste, 26, 13); g.fill(); }
    g.save(); g.beginPath(); g.rect(IX, IY, IW * sac.scan, IH); g.clip(); g.drawImage(sac.images[sac.angle], IX, IY);
    for(const o of sac.objets){ if(!o.trouve && !o.faux) continue; const r = clamp(o.rayon / VL * IW * .95 + 16, 60, 190); g.strokeStyle = o.trouve ? '#E0453A' : '#F2B33D'; g.lineWidth = 9; g.beginPath(); g.arc(o.x, o.y, r, 0, 7); g.stroke(); const t = maj1(nom(o.k).replace(/^(un|une|des) /, '')), y = o.y + r + 30 > IY + IH - 10 ? o.y - r - 28 : o.y + r + 28; g.font = `900 34px ${POLICE}`; const w = g.measureText(t).width + 36, x = clamp(o.x, IX + w / 2 + 6, IX + IW - w / 2 - 6); g.fillStyle = o.trouve ? '#E0453A' : '#F2B33D'; rr(g, x - w / 2, y - 26, w, 52, 26); g.fill(); ecrit(g, t, x, y + 2, 34, '#FFFFFF', 900, 'center'); }
    g.restore(); if(etat === 'entre' && sac.scan < 1){ g.fillStyle = 'rgba(124,203,146,.85)'; g.fillRect(IX + IW * sac.scan - 4, IY, 8, IH); }
    ecrit(g, sac.angle ? 'Vue de biais' : 'Vue de dessus', IX + 16, IY + IH - 24, 28, '#7D8AA3', 800); B.tex.needsUpdate = true;
  }
  // on cherche l'objet sous le doigt, avec un peu de marge ; un objet interdit caché sous un autre compte aussi
  function toucherEcran(uv){
    if(etat !== 'decide' || !uv) return; const x = uv.x * EW, y = (1 - uv.y) * EH; if(x < IX || x > IX + IW || y < IY || y > IY + IH) return;
    const r = new T3.Raycaster(), vus = new Map(), v = new T3.Vector2(); for(const [dx, dy, p] of [[0, 0, 0], ...Array.from({ length:8 }, (_, i) => [Math.cos(i * .785) * 16, Math.sin(i * .785) * 16, 1]), ...Array.from({ length:8 }, (_, i) => [Math.cos(i * .785 + .4) * 34, Math.sin(i * .785 + .4) * 34, 2])]){ v.set((x + dx - IX) / IW * 2 - 1, -((y + dy - IY) / IH * 2 - 1)); r.setFromCamera(v, camX); for(const o of sac.objets) if(!vus.has(o) && r.intersectObject(o.m, false).length) vus.set(o, p); }
    const l = [...vus].filter(([o]) => !o.trouve), mal = l.find(([o]) => o.interdit), best = mal ? mal[0] : (l.filter(([o]) => !o.faux).sort((a, b) => a[1] - b[1] || a[0].w * a[0].d - b[0].w * b[0].d)[0] || [])[0]; if(!best) return;
    if(best.interdit){
      best.trouve = true; sac.trouves++; J.score += 40; majHaut(); dire(`🚨 Trouvé : ${nom(best.k)} ! · +40`, 'ok'); GENS.humeur(pax, 'surpris'); GENS.geste(pax, 'hausser'); bulle(pax, piocher(OUPS), 2.2);
      if(sac.objets.every(o => !o.interdit || o.trouve)) finSac(true); else boutonsSac();
    } else { best.faux = true; points(-20, `Fausse alerte : ce n'est ${que(nom(best.k))}.`, 'ko'); GENS.humeur(pax, 'fache'); }
    dessinerEcran();
  }
  function boutonsSac(){ boutons([{ t:'🔄 Autre angle', fn:() => { sac.angle ^= 1; radio(); dessinerEcran(); } }, sac.trouves ? { t:'🧤 À la fouille', cls:'rouge', fn:() => finSac(true) } : { t:'✅ Laisser passer', cls:'vert', fn:() => finSac(false) }]); }
  function finSac(fouille){
    if(etat !== 'decide') return; const restants = sac.objets.filter(o => o.interdit && !o.trouve), rapide = Math.max(0, Math.round(50 - sac.t * 5)); fouille = fouille || sac.trouves > 0;
    if(fouille && restants.length) bon(40, `La fouille a aussi trouvé ${et(restants.map(o => nom(o.k)))}.`); else if(fouille) bon(80 + rapide, 'Bagage mis de côté pour la fouille.');
    else if(restants.length){ faute(`Il y avait ${et(restants.map(o => nom(o.k)))} dans ce sac !`); GENS.humeur(pax, 'ravi'); } else { bon(80 + rapide, 'Sac en règle, il peut passer.'); GENS.humeur(pax, 'content'); }
    for(const o of restants) o.trouve = true; etat = 'sort'; tEtat = 0; sac.fouille = fouille; boutons([]); voyant.material.color.setHex(fouille || restants.length ? 0xE0453A : 0x5FB37A); dessinerEcran(); pax.userData.p.cap = 0; if(!J.fini) aller(pax, .42, -.86, 1.1); if(fouille) GENS.geste(ag, 'non'); else GENS.geste(ag, 'oui');
  }
  return {
    ico:'🔍', titre:'Rayons X des bagages', get gr(){ return gr; },
    regles:`<p>Tu es à l'écran du scanner. Les bagages défilent : regarde l'image aux rayons X.</p><ul><li>👆 Si tu vois un <b>objet interdit</b>, touche-le sur l'écran.</li><li>🔄 Un doute ? <b>Autre angle</b> montre le sac de biais.</li><li>✅ Si le sac est en règle, laisse-le passer.</li><li>🟧 Orange : matières organiques (eau, nourriture, bois, tissu…), 🟩 vert : plastiques, 🟦 bleu : métal, ⬛ presque noir : métal épais ou batterie.</li><li>⏱ La barre verte montre le temps qu'il te reste pour ce sac.</li></ul>`,
    camera:asp => asp < .9 ? recul([0, 1.93, -.3], [0, .15, 1], 28, asp, 1.9, 3.7) : recul([.2, 2.34, -.3], [0, .13, 1], 26, asp, 2, 3.0),
    montrer(){ if(!gr) construire(); gr.visible = true; eclairer(0, 1, -1, 3.6); if(!J){ sac = null; dessinerConsignes(); dessinerEcran(); } },
    cacher(){ if(gr) gr.visible = false; },
    debut(){ sac = null; if(pax){ partir(gr, pax); pax = null; } dessinerConsignes(); dessinerEcran(); nouveau(); consigne('Touche les objets interdits · sinon, laisse passer'); },
    maj(dt){
      if(!sac) return; tEtat += dt; if(etat === 'entre' || etat === 'sort') bande(dt * 1.1);
      if(etat === 'entre'){
        const u = clamp(tEtat / 1.5, 0, 1); sac3d.position.x = lerp(-1.7, 0, lisse(u)); sac.scan = clamp((tEtat - .5) / 1.1, 0, 1);
        if(tEtat > 1.6){ etat = 'decide'; sac.t = 0; sac.scan = 1; boutonsSac(); } dessinerEcran();
      } else if(etat === 'decide'){
        sac.t += dt; if(Math.floor(sac.t * 10) !== Math.floor((sac.t - dt) * 10)) dessinerEcran();
        if(sac.t > sac.limite){ finSac(false); }
      } else if(etat === 'sort'){
        const u = clamp(tEtat / 1.2, 0, 1); sac3d.position.x = lerp(0, 1.5, lisse(u)); if(sac.fouille){ sac3d.position.z = -.35 * lisse(clamp(u * 2 - 1, 0, 1)); sac3d.position.y = .625 + Math.sin(clamp(u * 2 - 1, 0, 1) * PI) * .12; }
        if(tEtat > 1.5 && J && !J.fini){ J.n++; const p = pax; pax = null; p.userData.p.cap = null; const g0 = gr; aller(p, 2.4, -1.4, 1.8, () => partir(g0, p)); if(actifs(J.n).length !== actifs(J.n - 1).length){ dessinerConsignes(); dire('📋 Nouveaux objets interdits ! Regarde la liste.', 'info', 3.5); consignesT.cible = true; } nouveau(); }
      }
    },
    _etat:() => sac && { objets:sac.objets.map(o => ({ k:o.k, x:o.x, y:o.y, interdit:o.interdit, trouve:o.trouve })), etat, type:sac.type, angle:sac.angle },
    _toucher:(x, y) => toucherEcran({ x:x / EW, y:1 - y / EH }),
  };
})();

/* =====================================================================================================
   3) LE PORTIQUE DE CONTRÔLE (sûreté) : le portique sonne ? On passe le détecteur à main sur le voyageur.
   ===================================================================================================== */
JEUX.portique = (() => {
  let gr = null, pax = null, file = null, lampes = null, baton = null, led = null, onde = null, reglesT = null, bac = null, etat = 'vide', tEtat = 0, tDecide = 0, scan = null, vols = [];
  // les zones du corps (repère du personnage, bras écartés)
  const ZONES = {
    tete:{ nom:'la tête', p:[0, 1.27, 0], d:[.42, .4, .4] }, torse:{ nom:'le torse', p:[0, .84, 0], d:[.34, .32, .3] }, brasG:{ nom:'un bras', p:[.36, .94, 0], d:[.42, .2, .22] }, brasD:{ nom:'un bras', p:[-.36, .94, 0], d:[.42, .2, .22] },
    taille:{ nom:'la ceinture', p:[0, .6, 0], d:[.42, .15, .34] }, jambeG:{ nom:'une jambe', p:[.105, .34, 0], d:[.2, .34, .26] }, jambeD:{ nom:'une jambe', p:[-.105, .34, 0], d:[.2, .34, .26] }, pieds:{ nom:'les chaussures', p:[0, .06, .04], d:[.44, .16, .36] },
  };
  // les objets en métal : permis (le voyageur les a oubliés sur lui) ou interdits (cachés)
  const METAL = {
    ceinture:{ nom:'Boucle de ceinture', zones:['taille'] }, cles:{ nom:'Clés', zones:['jambeG', 'jambeD', 'torse'] }, pieces:{ nom:'Pièces de monnaie', zones:['jambeG', 'jambeD'] }, montre:{ nom:'Montre', zones:['brasG', 'brasD'] }, telephone:{ nom:'Téléphone oublié', zones:['torse', 'jambeG', 'jambeD'] },
    barrette:{ nom:'Barrette', zones:['tete'], f:1 }, coques:{ nom:'Chaussures de sécurité', zones:['pieds'] }, collier:{ nom:'Collier', zones:['torse'] }, portefeuille:{ nom:'Porte-monnaie', zones:['jambeG', 'jambeD', 'torse'] }, lunettes:{ nom:'Lunettes', zones:['tete', 'torse'] }, voiturette:{ nom:'Petite voiture', zones:['torse', 'jambeD'] }, eiffel:{ nom:'Souvenir en métal', zones:['torse', 'jambeG'] },
    prothese:{ nom:'Prothèse, certificat en règle', zones:['jambeG', 'jambeD', 'brasG'], depuis:4 },
    couteau:{ nom:'Couteau', interdit:true, zones:['pieds', 'jambeG', 'jambeD', 'torse'] }, ciseaux:{ nom:'Ciseaux', interdit:true, zones:['torse', 'jambeG', 'brasD'] }, cutter:{ nom:'Cutter', interdit:true, zones:['brasG', 'brasD', 'jambeD'] }, tournevis:{ nom:'Tournevis', interdit:true, zones:['torse', 'jambeD', 'pieds'] }, pince:{ nom:'Pince multifonction', interdit:true, zones:['taille', 'jambeG'], depuis:4 }, marteau:{ nom:'Marteau', interdit:true, zones:['torse', 'jambeD'], depuis:8 }, petards:{ nom:'Pétards', interdit:true, zones:['torse', 'jambeG'], depuis:8 },
  };
  const liste = (i, n, t) => Object.keys(METAL).filter(k => !!METAL[k].interdit === i && n >= (METAL[k].depuis || 0) && (!METAL[k].f || t.corps === 'f'));
  const COUL = { eteint:0x9CA6B4, vert:0x5FB37A, rouge:0xE0453A, bleu:0x3E8ED0 };
  const PERMIS_DIT = ['Oups, je l\'avais oublié !', 'Ah oui, pardon !', 'C\'est vrai, j\'ai ça aussi !', 'Voilà, désolé !'], INTERDIT_DIT = ['Euh… ce n\'est pas à moi.', 'Comment c\'est arrivé là ?', 'Aïe…', 'Je peux tout expliquer !'], AVANCE = ['J\'ai tout enlevé, promis !', 'Je passe ?', 'Bonjour !', 'C\'est par ici ?', 'Et mes chaussures ?'];
  function construire(){
    gr = new T3.Group(); salle(gr, { z:-5.6, dx:-1.2, accent:0x8D72B5, sol:['#E9E6EC', '#E0DCE5'] });
    // le portique : deux montants ronds, une traverse, des bandes lumineuses
    gr.add(bloc([...[-1, 1].flatMap(s => [bo(.17, 2.1, .56, s * .56, .02, -1.35, 0xF8F5FA, { b:.07 }), bo(.24, .05, .7, s * .56, 0, -1.35, 0x8D72B5, { b:.02 })]), bo(1.32, .26, .58, 0, 2.08, -1.35, 0x8D72B5, { b:.09 }), bo(1, .02, 3.6, 0, 0, -1.3, 0xB9A9D2, { b:.006 }), bo(.86, .024, 3.46, 0, 0, -1.3, 0xCBBEDF, { b:.006 }), ...[-.17, .17].map(x => ({ f:'boite', d:[.13, .004, .3, .001], p:[x, .027, -.06], r:[0, x * .5, 0], c:0x8D72B5 })),
      // le tapis des bacs à gauche, la petite table à droite
      ...[[-1.6, -.4], [-1.6, -1.2]].flatMap(([x, z]) => [bo(.46, .1, .5, x, .74, z, 0xB9C2CC, { b:.03 }), bo(.4, .02, .44, x, .83, z, 0x9AA5B2, { b:.004 })]), bo(.6, .05, .66, 1.02, .78, -.5, 0xDDBB8C, { b:.02 }), ...[[-.24, -.27], [.24, -.27], [-.24, .27], [.24, .27]].map(([a, b]) => cy(.022, .78, 1.02 + a, 0, -.5 + b, 0xC9D1DA)), bo(.5, .025, .5, 1.02, .83, -.5, 0x9AA5B2, { b:.008 }), ...[[-.25, 0, .02, .5], [.25, 0, .02, .5], [0, -.25, .5, .02], [0, .25, .5, .02]].map(([a, b, w, d]) => bo(w, .075, d, 1.02 + a, .83, -.5 + b, 0xB9C2CC, { b:.006 })),
      ...plante(-1.9, -4.9, 1.4), ...plante(1.9, -4.9, 1.3), ...sangles([[-.75, -2.2], [-.75, -3.5], [-.75, -4.8]], 0x8D72B5), ...sangles([[.75, -2.2], [.75, -3.5], [.75, -4.8]], 0x8D72B5)]));
    tapis(gr, -1.6, -1.5, 4.4, .66, .74, true, 0xF1EEF4, 0x8D72B5);
    lampes = new T3.MeshBasicMaterial({ color:COUL.eteint }); for(const [w, h, d, x, y, z] of [[.03, 1.7, .03, -.56, 1.05, -1.065], [.03, 1.7, .03, .56, 1.05, -1.065], [.62, .09, .02, 0, 2.21, -1.055]]){ const m = new T3.Mesh(new T3.BoxGeometry(w, h, d), lampes); m.position.set(x, y, z); gr.add(m); }
    personne(gr, agent('surete', { corps:'h', coupe:'ras', cheveux:0 }), 1.25, -1.75, -.7, { role:'agent' }); file = creerFile(gr, [[.3, -2.5], [-.32, -3.05], [.3, -3.6], [-.28, -4.2]], voyageur);
    // le détecteur à main et son voyant
    baton = new T3.Group(); baton.add(bloc([tube([[0, -.27, 0, .017], [0, -.14, 0, .02], [0, -.02, 0, .018]], 0x46566E), bo(.085, .27, .03, 0, -.02, 0, 0xEBC254, { b:.013 }), bo(.05, .21, .036, 0, .01, 0, 0x59616F, { b:.012 })])); led = new T3.Mesh(new T3.SphereGeometry(.014, 12, 9), new T3.MeshBasicMaterial({ color:COUL.eteint })); led.position.set(0, -.045, .022); baton.add(led); gr.add(baton);
    onde = new T3.Mesh(new T3.RingGeometry(.1, .115, 34), new T3.MeshBasicMaterial({ color:COUL.vert, transparent:true, opacity:0, depthTest:false, side:T3.DoubleSide })); onde.renderOrder = 12; gr.add(onde);
    bac = new T3.Group(); bac.position.set(1.02, .857, -.5); gr.add(bac); reglesT = doc(toile(560, 720), .33, .424, [-1.0, 1.72, -.95], [0, .12, 0], gr); gr.add(bloc([bo(.37, .46, .02, -1.003, 1.49, -.967, 0x8D72B5, { b:.008, r:[0, .12, 0] }), cy(.018, 1.5, -1, 0, -.98, 0xC9D1DA), cy(.13, .03, -1, 0, -.98, 0xC9D1DA)])); scene.add(gr);
  }
  const REPOS = [.46, .6, .62];
  function dessinerRegles(){
    const t = reglesT.t, g = t.g, n = J ? J.n : 0; g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = '#8D72B5'; g.fillRect(0, 0, t.w, 90); ecrit(g, 'Le portique', 280, 48, 48, '#FFFFFF', 900, 'center', 520); let y = 126;
    for(const [c, s] of [['#5FB37A', 'Vert : il passe.'], ['#E0453A', 'Rouge : cherche tout le métal.'], ...(n >= 5 ? [['#3E8ED0', 'Bleu : contrôle au hasard, 4 zones.']] : [])]){ g.fillStyle = c; g.beginPath(); g.arc(40, y, 15, 0, 7); g.fill(); ecrit(g, s, 68, y + 2, 28, '#2F3A52', 700, 'left', 470); y += 44; }
    ecrit(g, 'Interdit sur soi :', 26, y + 12, 32, '#C0453A', 900); y += 40; liste(true, n, {}).forEach((k, i) => { const x = 20 + (i % 3) * 176, Y = y + Math.floor(i / 3) * 138; g.fillStyle = '#FDEFEA'; rr(g, x, Y, 168, 130, 14); g.fill(); g.drawImage(OB.vignette(k, false), x + 37, Y + 2, 94, 94); ecrit(g, METAL[k].nom.replace(' multifonction', ''), x + 84, Y + 110, 23, '#2F3A52', 800, 'center', 156); });
    ecrit(g, 'Le reste (clés, ceinture…) est permis.', 280, t.h - 28, 26, '#3D9A5C', 800, 'center', 520); t.tex.needsUpdate = true;
  }
  function nouveau(){
    const n = J.n, obj = file.suivant(), tr = obj.userData.traits, objets = [], hasardeux = n >= 5 && Math.random() < .16;
    if(!hasardeux && Math.random() < .64){
      const nb = n < 3 ? 1 : n < 9 ? (Math.random() < .62 ? 1 : 2) : entier(1, 3), pris = new Set();
      for(let i = 0; i < nb; i++){ const l = liste(Math.random() < (n < 3 ? .3 : .4), n, tr).filter(x => !pris.has(x) && !(x === 'lunettes' && tr.lunettes)), k = piocher(l), libres = METAL[k].zones.filter(z => !objets.some(o => o.zone === z)); if(!libres.length) continue; pris.add(k); objets.push({ k, zone:piocher(libres), trouve:false }); }
    }
    for(const v of vols) if(v.t < 1) jeter(v.m); for(const o of [...bac.children]) jeter(o); vols = []; const zones = [];
    for(const [id, Z] of Object.entries(ZONES)){ const m = new T3.Mesh(new T3.BoxGeometry(...Z.d), new T3.MeshBasicMaterial({ visible:false })); m.position.set(...Z.p); m.scale.setScalar(tr.taille); m.position.multiplyScalar(tr.taille); obj.add(m); m.userData.clic = () => scanner(id); zones.push(m); cliquables.push(m); }
    pax = { obj, objets, zones, vus:new Set(), sonne:objets.length > 0, hasard:hasardeux }; lampes.color.setHex(COUL.eteint); led.material.color.setHex(COUL.eteint); obj.userData.p.cap = 0; if(Math.random() < .5) bulle(obj, piocher(AVANCE), 1.6);
    aller(obj, 0, -.12, 2, () => { if(!J || J.fini) return; if(pax.sonne || pax.hasard){ GENS.geste(obj, 'bras'); GENS.humeur(obj, objets.some(o => METAL[o.k].interdit) && Math.random() < .5 ? 'stress' : 'surpris'); } else GENS.humeur(obj, 'content'); }); etat = 'marche'; tEtat = 0; boutons([]);
  }
  function scanner(id){
    if(etat !== 'decide' || scan || !(pax.sonne || pax.hasard)) return; const w = pax.zones[Object.keys(ZONES).indexOf(id)].getWorldPosition(new T3.Vector3()); w.z += .24; scan = { id, t:0, de:baton.position.clone(), vers:w };
  }
  function finScan(id){
    pax.vus.add(id); const o = pax.objets.find(o => o.zone === id); onde.position.copy(baton.position); onde.userData.t = 0; onde.material.color.setHex(o ? COUL.rouge : COUL.vert);
    if(!o){ led.material.color.setHex(COUL.vert); dire(`Rien sur ${ZONES[id].nom}.${pax.hasard ? ` (${pax.vus.size}/4)` : ''}`, 'info', 1.4); if(pax.hasard && pax.vus.size === 4) dire('Contrôle au hasard terminé : il peut passer.', 'ok', 2); return; }
    led.material.color.setHex(COUL.rouge); if(o.trouve) return; o.trouve = true; const Q = METAL[o.k];
    // l'objet sort de sa cachette et va se poser dans le bac
    const m = OB.voir(o.k); m.scale.setScalar(1.15); m.position.copy(baton.position); gr.add(m); const i = pax.objets.filter(x => x.trouve).length - 1; vols.push({ m, t:0, de:baton.position.clone(), vers:new T3.Vector3(1.02 + [-.1, .12, 0][i % 3], .865, -.5 + [-.1, -.02, .13][i % 3]), nom:Q.nom, interdit:Q.interdit });
    dire(Q.interdit ? `🚨 ${Q.nom} caché${/[sx]$/.test(Q.nom) ? 's' : ''} sur ${ZONES[id].nom} !` : `🔊 Bip ! ${Q.nom} : c'est autorisé.`, Q.interdit ? 'ko' : 'info', 2.6); GENS.humeur(pax.obj, Q.interdit ? 'stress' : 'content'); bulle(pax.obj, o.k === 'prothese' ? 'J\'ai un certificat du médecin.' : piocher(Q.interdit ? INTERDIT_DIT : PERMIS_DIT), 2);
  }
  function decider(passe){
    if(etat !== 'decide') return;
    const reste = pax.objets.filter(o => !o.trouve), danger = pax.objets.filter(o => METAL[o.k].interdit), rapide = Math.max(0, Math.round(50 - tDecide * 3)), noms = l => et(l.map(o => METAL[o.k].nom.toLowerCase())); let ok = true;
    if(passe){
      if(danger.length){ ok = false; faute(danger.every(o => o.trouve) ? `Tu as trouvé : ${noms(danger)}, et tu l'as laissé passer !` : `Il y avait : ${noms(danger)} (sur ${ZONES[danger.find(o => !o.trouve).zone].nom}) !`); }
      else if(reste.length){ J.total++; points(-30, `Ça sonnait encore : tu n'as pas trouvé ${noms(reste)}.`, 'ko'); }
      else if(pax.hasard && pax.vus.size < 4){ J.total++; points(-30, 'Contrôle au hasard : il fallait vérifier 4 zones.', 'ko'); }
      else bon((pax.sonne || pax.hasard ? 100 : 60) + rapide, pax.sonne ? 'Tout le métal est trouvé, rien d\'interdit.' : pax.hasard ? 'Contrôle au hasard bien fait.' : 'Voyant vert, au suivant !');
    } else {
      if(!danger.length){ ok = false; faute(pax.sonne ? `Rien d'interdit (${noms(pax.objets)}) : il fallait laisser passer.` : 'Rien à reprocher à ce voyageur.'); }
      else if(danger.every(o => o.trouve)) bon(120 + rapide, `Bien joué, confisqué : ${noms(danger)} !`); else bon(50, `La fouille a trouvé : ${noms(danger)}. La prochaine fois, trouve-le avec le détecteur.`);
    }
    if(J.fini) return; etat = 'part'; tEtat = 0; boutons([]); const o = pax.obj, P = o.userData.p; P.geste = null; P.cap = null; GENS.humeur(o, passe ? (ok ? 'content' : 'ravi') : danger.length ? 'triste' : 'fache'); if(passe && ok) bulle(o, piocher(['Merci !', 'Bonne journée !', 'Ouf !', 'À bientôt !']), 1.3); aller(o, passe ? 2.5 : -2.5, passe ? .1 : .3, 1.6);
  }
  return {
    ico:'🚶', titre:'Portique de contrôle', get gr(){ return gr; },
    regles:`<p>Les voyageurs passent sous le portique. <b>Voyant vert</b> : ils passent. <b>Rouge</b> : à toi de jouer avec le détecteur à main.</p><ul><li>👆 Touche une partie du corps (tête, torse, bras, ceinture, jambes, chaussures) pour y passer le détecteur.</li><li>🔊 Il bipe s'il y a du métal, et l'objet va dans le bac : clés, ceinture, montre… c'est permis. Couteau, ciseaux, cutter, tournevis… : <b>interdit</b>.</li><li>🔵 Voyant bleu : contrôle au hasard, vérifie 4 zones avant de laisser passer.</li><li>✅ Laisse passer quand tout le métal est trouvé, 🚨 mets de côté s'il cache un objet interdit.</li></ul>`,
    camera:asp => asp < .9 ? recul([.09, 1.22, -.3], [.0, .2, 1], 28, asp, 2.36, 3.4) : recul([.25, 1.32, -.3], [0, .17, 1], 26, asp, 3, 2.75),
    montrer(){ if(!gr) construire(); gr.visible = true; eclairer(0, .8, -1.6, 4); dessinerRegles(); baton.position.set(...REPOS); baton.rotation.set(-.35, 0, -.35); },
    cacher(){ if(gr) gr.visible = false; },
    debut(){ dessinerRegles(); if(pax){ oter(pax); pax = null; } baton.position.set(...REPOS); scan = null; nouveau(); consigne('Ça sonne ? Touche le voyageur, puis décide'); },
    maj(dt){
      if(!pax) return; tEtat += dt;
      if(etat === 'marche'){
        if(pax.obj.position.z > -1.5 && lampes.color.getHex() === COUL.eteint){ lampes.color.setHex(pax.sonne ? COUL.rouge : pax.hasard ? COUL.bleu : COUL.vert); if(pax.sonne) dire('🔊 BIIIP ! Le portique sonne.', 'ko', 2); else if(pax.hasard) dire('🔵 Contrôle au hasard : vérifie 4 zones.', 'info', 2.4); }
        if(!marche(pax.obj)){ etat = 'decide'; tDecide = 0; boutons(pax.sonne ? [{ t:'🚨 Mettre de côté', cls:'rouge', fn:() => decider(false) }, { t:'✅ Laisser passer', cls:'vert', fn:() => decider(true) }] : [{ t:'✅ Laisser passer', cls:'vert', fn:() => decider(true) }]); }
      }
      if(etat === 'decide'){ tDecide += dt; if(pax.sonne) lampes.color.setHex(Math.floor(tEtat * 3) % 2 ? COUL.rouge : 0xB5746E); }
      // le détecteur glisse jusqu'à la zone touchée, bipe, puis attend là
      if(scan){ scan.t += dt; const u = clamp(scan.t / .28, 0, 1); baton.position.lerpVectors(scan.de, scan.vers, lisse(u)); baton.rotation.set(-.12, 0, Math.sin(scan.t * 26) * .22 * u - .1); if(scan.t >= .46){ finScan(scan.id); scan = null; } }
      if(onde.userData.t != null){ onde.userData.t += dt; const u = onde.userData.t / .5; onde.scale.setScalar(1 + u * 2.2); onde.material.opacity = Math.max(0, .85 * (1 - u)); if(u >= 1) onde.userData.t = null; }
      for(const v of vols){ if(v.t >= 1) continue; v.t = Math.min(1, v.t + dt * 1.5); const u = lisse(v.t); v.m.position.lerpVectors(v.de, v.vers, u); v.m.position.y += Math.sin(v.t * PI) * .35; v.m.rotation.y = u * 2.4; v.m.scale.setScalar(1.15 + Math.sin(v.t * PI) * .7); if(v.t >= 1){ gr.remove(v.m); v.m.position.sub(bac.position); bac.add(v.m); const e = etiquette(v.nom, v.interdit ? '#FFFFFF' : '#2F3A52', v.interdit ? '#D2483C' : '#FFFFFF', 560); e.scale.multiplyScalar(1.15); e.position.set(-.04, .17 + bac.children.length * .035, .1); bac.add(e); } }
      if(etat === 'part'){ baton.position.lerp(new T3.Vector3(...REPOS), clamp(dt * 4, 0, 1)); baton.rotation.z = lerp(baton.rotation.z, -.35, clamp(dt * 4, 0, 1)); led.material.color.setHex(COUL.eteint); if(tEtat > 1.05 && J && !J.fini){ const q = pax; pax = null; const g0 = gr; if(marche(q.obj)) q.obj.userData.p.but.fin = () => oter(q, g0); else oter(q, g0); J.n++; if(J.n === 4 || J.n === 5 || J.n === 8){ dessinerRegles(); dire('📋 Du nouveau sur le panneau des règles !', 'info', 2.6); } nouveau(); } }
    },
    _etat:() => pax && { objets:pax.objets, sonne:pax.sonne, hasard:pax.hasard, etat, zones:Object.fromEntries(Object.keys(ZONES).map((id, i) => [id, pax.zones[i].getWorldPosition(new T3.Vector3()).toArray()])) },
  };
  function oter(q, g0 = gr){ for(const z of q.zones){ const i = cliquables.indexOf(z); if(i >= 0) cliquables.splice(i, 1); } partir(g0, q.obj); }
})();

/* =====================================================================================================
   4) LA DOUANE (arrivées)
   ===================================================================================================== */
JEUX.douane = (() => {
  let gr = null, pax = null, file = null, valise = null, chien = null, declT = null, reglesT = null, ag = null, etat = 'vide', tEtat = 0, cases = [], linges = [], fouille = false;
  const ARTICLES = {
    cigarettes:{ un:'cartouche', max:1, depuis:0 }, alcool:{ un:'bouteille', max:2, depuis:0 }, viande:{ interdit:true, depuis:0 }, billets:{ un:'liasse', max:2, depuis:3 }, plante:{ interdit:true, depuis:3 },
    tortue:{ interdit:true, depuis:7 }, fauxsac:{ interdit:true, depuis:7 }, parfum:{ un:'flacon', max:2, depuis:11 }, corail:{ interdit:true, depuis:11 }, medicaments:{ un:'boîte', max:3, depuis:15 }, fausses:{ interdit:true, depuis:15 },
  };
  for(const k in ARTICLES) ARTICLES[k].k = k;
  const AUTRES = ['livre', 'guide', 'trousse', 'chaussures', 'appareil', 'peluche', 'chapeau', 'tongs', 'eiffel', 'creme', 'savon', 'bol', 'cadre', 'puzzle', 'jeu', 'chocolats', 'jumelles', 'console', 'casque', 'voiturette', 'reveil', 'parapluie', 'maillot', 'lunettes', 'fromage', 'masque', 'seche', 'telephone'], LINGE = ['pull', 'tshirt', 'jean', 'serviette', 'echarpe'];
  const nomA = k => OB.O[k].court || maj1(OB.O[k].nom.replace(/^(un|une|des) /, '')), actifs = n => Object.keys(ARTICLES).filter(k => n >= ARTICLES[k].depuis), odeur = ['viande', 'plante', 'tortue'];
  const CALME = ['Bonjour !', 'Quel long voyage…', 'Je rentre de vacances.', 'On m\'attend dehors.', 'Il fait bon ici !', 'J\'ai pris un coup de soleil !', 'Vivement mon lit.', 'Bonjour, belle journée !'], NERVEUX = ['Euh… je suis pressé…', 'Il fait chaud ici, non ?', 'C\'est juste des souvenirs !', 'Je n\'ai rien, hein…', 'Mon taxi m\'attend, vite !', 'Pas la peine d\'ouvrir !', 'Gentil, le chien… gentil…'];
  const PRIS = ['Oh non…', 'C\'était un cadeau !', 'Je ne savais pas !', 'Mais… mais…', 'Zut de zut.'], RALE = ['Vous voyez, rien du tout !', 'Et maintenant, je replie tout ?', 'J\'ai perdu mon taxi…'], MERCI = ['Merci, au revoir !', 'Bonne journée !', 'Enfin chez moi !'];
  /* le chien : un corps d'un seul tenant, la tête, les pattes et la queue qui bougent */
  function creerChien(){
    const g = new T3.Group(), B = 0xC08B54, F = 0x7A5236, C = 0xEBD3AC, part = (L, x, y, z) => { const o = new T3.Group(); o.position.set(x, y, z); o.add(bloc(L)); g.add(o); return o; };
    const corps = part([tube([[0, .02, -.2, .085], [0, .03, -.05, .095], [0, .035, .12, .105], [0, .07, .2, .07]], B, 14, 12), sp(.075, 0, -.01, .14, C, [.85, .9, 1]), { g:GENS.anneau(.078, .014, 20, 7), p:[0, .115, .2], r:[1.1, 0, 0], c:0x3E9A92 }, sp(.018, 0, .05, .275, 0xEBC254, [1, 1, .5])], 0, .34, 0);
    const tete = part([sp(.098, 0, .045, .02, B, [.95, .92, 1]), tube([[0, .02, .06, .062], [0, .008, .15, .046]], C, 12, 7), sp(.022, 0, .03, .195, 0x2F3746, [1.15, .8, .8]), ...[-1, 1].flatMap(s => [sp(.0145, s * .042, .068, .098, 0x2A2730), sp(.005, s * .038, .074, .11, 0xFFFFFF), { g:GENS.tuyau([[s * .07, .1, -.01, .028], [s * .115, .07, 0, .034], [s * .125, .0, .015, .02]], 9, 7), s:[1, 1, 1], c:F }])], 0, .5, .24);
    const langue = part([sp(.02, 0, 0, 0, 0xE98A8A, [.8, .3, 1.5])], 0, .488, .385); langue.visible = false;
    const patte = (x, z) => part([tube([[0, 0, 0, .042], [0, -.12, 0, .033], [0, -.25, .004, .032]], B, 9, 6), sp(.038, 0, -.275, .02, C, [1, .62, 1.3])], x, .3, z), P = [patte(.055, .16), patte(-.055, .16), patte(.055, -.17), patte(-.055, -.17)], queue = part([tube([[0, 0, 0, .024], [0, .07, -.06, .022], [0, .16, -.075, .012]], B, 8, 8)], 0, .4, -.25);
    Object.assign(g.userData, { corps, tete, langue, P, queue, ph:0, assis:0, veutAssis:false, vitesse:0 }); g.scale.setScalar(1.12); return g;
  }
  function majChien(dt){
    const c = chien, U = c.userData; U.ph += dt * (4 + U.vitesse * 9); U.assis = clamp(U.assis + (U.veutAssis ? 1 : -1) * dt * 4, 0, 1); const a = lisse(U.assis), w = U.vitesse;
    U.P.forEach((p, i) => { const s = i === 0 || i === 3 ? 1 : -1; p.rotation.x = Math.sin(U.ph) * .55 * s * w; if(i > 1){ p.rotation.x -= a * 1.35; p.position.y = .3 - a * .17; p.position.z = -.17 + a * .1; } });
    U.corps.rotation.x = -a * .62; U.corps.position.y = .34 - a * .035 + Math.abs(Math.sin(U.ph)) * .012 * w; U.tete.position.set(0, .5 + a * .12, .24 - a * .08); U.tete.rotation.set((U.renifle ? .5 + Math.sin(U.ph * 2.4) * .1 : 0) + Math.sin(U.ph * .5) * .04, 0, a * .16 * Math.sin(U.ph * .3)); U.langue.position.set(0, .488 + a * .12, .385 - a * .08); U.langue.visible = a > .5; U.queue.rotation.y = Math.sin(U.ph * 3) * (.25 + a * .5); U.queue.position.y = .4 - a * .2;
  }
  function construire(){
    gr = new T3.Group(); salle(gr, { z:-5.6, dx:.6, accent:0x3E9A92, sol:['#E6ECE8', '#DDE5E1'] });
    // la table de fouille, les couloirs vert et rouge, l'écriteau
    gr.add(bloc([bo(2.05, .78, .86, 0, .04, -.05, 0xF6F2EA, { b:.06 }), bo(2.14, .06, .98, 0, .83, -.05, 0xB9C2CC, { b:.022 }), bo(2.06, .1, .88, 0, .12, -.045, 0x3E9A92, { b:.03 }), ...[-.78, .78].map(x => ({ f:'boite', d:[.36, .025, .3, .008], p:[x, .985, .29], r:[.55, 0, 0], c:0xC9A274 })), ...[-.78, .78].map(x => bo(.32, .12, .16, x, .88, .22, 0xB98F63, { b:.02 })),
      bo(1.5, .012, 3.6, -2.05, 0, -3.1, 0xA9DDBB, { b:.004 }), bo(1.5, .012, 3.6, 2.05, 0, -3.1, 0xF2B9B0, { b:.004 }), ...[[-2.05, 0x5FB37A], [2.05, 0xD8604F]].flatMap(([x, c]) => [bo(1.6, .36, .1, x, 2.3, -4.2, c, { b:.03 }), ...[-.78, .78].map(d => cy(.03, 2.4, x + d, 0, -4.2, 0xC9D1DA))]), ...plante(-1.25, -4.9, 1.2), ...plante(1.25, -4.9, 1.3), ...sangles([[-1.2, -1.75], [-1.2, -3.2], [-1.2, -4.6]], 0x3E9A92), ...sangles([[1.2, -1.75], [1.2, -3.2], [1.2, -4.6]], 0x3E9A92)]));
    for(const [x, t, c] of [[-2.05, 'Rien à déclarer', '#5FB37A'], [2.05, 'À déclarer', '#D8604F']]){ const q = toile(512, 110); q.g.fillStyle = c; q.g.fillRect(0, 0, 512, 110); ecrit(q.g, t, 256, 58, 58, '#FFFFFF', 900, 'center', 480); const m = plan(1.42, .305, q.tex); m.position.set(x, 2.48, -4.145); gr.add(m); }
    ag = personne(gr, agent('douane', { corps:'h', coupe:'court' }), 1.3, -.75, -.75, { role:'agent' }); file = creerFile(gr, [[.42, -2.1], [-.42, -2.7], [.42, -3.3], [-.4, -4]], voyageur);
    reglesT = doc(toile(640, 840), .33, .433, [-.78, 1.005, .29], [-PI / 2 + .55, 0, .04], gr); declT = doc(toile(560, 700), .33, .4125, [.78, 1.005, .29], [-PI / 2 + .55, 0, -.04], gr);
    chien = creerChien(); chien.position.set(-2.4, 0, .95); chien.rotation.y = PI / 2; gr.add(chien); scene.add(gr);
  }
  function dessinerRegles(){
    const t = reglesT.t, g = t.g, n = J ? J.n : 0, l = actifs(n), Q = l.filter(k => !ARTICLES[k].interdit), I = l.filter(k => ARTICLES[k].interdit), petit = l.length > 7, h = petit ? 74 : 92; g.fillStyle = '#FFFDF6'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = '#3E9A92'; g.fillRect(0, 0, t.w, 92); ecrit(g, 'Règles de la douane', 320, 49, 48, '#FFFFFF', 900, 'center', 600);
    let y = 128; ecrit(g, 'Sans déclaration, au plus :', 24, y, 31, '#2F3A52', 900); y += 24; for(const k of Q){ const a = ARTICLES[k]; g.drawImage(OB.vignette(k, false), 24, y, h - 6, h - 6); ecrit(g, `${a.max} ${a.un}${a.max > 1 ? 's' : ''}${k === 'billets' ? ' (10 000 €)' : ` : ${nomA(k).toLowerCase()}`}`, 34 + h, y + h / 2, 30, '#2F3A52', 700, 'left', 480); y += h; }
    ecrit(g, 'Au-delà, il faut le déclarer.', 24, y + 18, 27, '#3E9A92', 800); y += 58; ecrit(g, 'Toujours interdit :', 24, y, 31, '#C0453A', 900); y += 24; const w = 296; I.forEach((k, i) => { const x = 24 + (i % 2) * w, Y = y + Math.floor(i / 2) * (h + 6); g.fillStyle = '#FDEFEA'; rr(g, x, Y, w - 10, h, 14); g.fill(); g.drawImage(OB.vignette(k, false), x + 4, Y + 3, h - 6, h - 6); ecrit(g, nomA(k), x + h + 4, Y + h / 2, 27, '#2F3A52', 800, 'left', w - h - 22); }); t.tex.needsUpdate = true;
  }
  const pluriel = (q, a) => `${q} ${a.un}${q > 1 ? 's' : ''}`;
  function dessinerDecl(){
    const t = declT.t, g = t.g, v = pax.v; g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, t.w, t.h); g.fillStyle = '#3B6E8F'; g.fillRect(0, 0, t.w, 88); ecrit(g, 'DÉCLARATION EN DOUANE', 280, 47, 36, '#FFFFFF', 900, 'center', 520);
    ecrit(g, 'Nom', 28, 122, 22, '#8089A0', 700); ecrit(g, `${v.nom} ${v.prenom}`, 28, 158, 38, '#2F3A52', 900, 'left', 500); ecrit(g, 'En provenance de', 28, 212, 22, '#8089A0', 700); ecrit(g, `${v.vol} · ${v.prov}`, 28, 248, 34, '#2F3A52', 900, 'left', 500); ecrit(g, 'Marchandises à déclarer ?', 28, 312, 31, '#2F3A52', 900);
    const decl = Object.keys(v.declare).length > 0, caseX = (x, oui, lib) => { g.strokeStyle = '#2F3A52'; g.lineWidth = 4; rr(g, x, 344, 42, 42, 8); g.stroke(); if(oui){ g.strokeStyle = '#33628F'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 9, 366); g.lineTo(x + 19, 377); g.lineTo(x + 36, 351); g.stroke(); } ecrit(g, lib, x + 56, 366, 33, '#2F3A52', 800); }; caseX(28, !decl, 'NON'); caseX(220, decl, 'OUI');
    let y = 446; if(decl) for(const [k, q] of Object.entries(v.declare)){ g.drawImage(OB.vignette(k, false), 28, y - 34, 68, 68); ecrit(g, `${nomA(k)} : ${pluriel(q, ARTICLES[k])}${k === 'billets' ? ` (${(q * 5000).toLocaleString('fr-FR')} €)` : ''}`, 108, y, 30, '#33628F', 800, 'left', 430); y += 70; } else ecrit(g, '(rien à déclarer)', 40, y, 28, '#8089A0', 700);
    g.strokeStyle = '#C5CCD6'; g.lineWidth = 2; g.beginPath(); g.moveTo(28, 646); g.lineTo(300, 646); g.stroke(); ecrit(g, 'Signature', 28, 670, 20, '#8089A0', 700); g.strokeStyle = '#33628F'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 636); g.bezierCurveTo(80, 596, 110, 656, 150, 616); g.bezierCurveTo(170, 606, 200, 646, 240, 621); g.stroke(); t.tex.needsUpdate = true;
  }
  // ce qui est à saisir : les interdits, et ce qui dépasse à la fois la franchise et la déclaration
  const aSaisir = v => Object.keys(v.contenu).filter(k => { const a = ARTICLES[k]; if(!a) return false; return a.interdit || v.contenu[k] > Math.max(a.max, v.declare[k] || 0); });
  function nouveau(){
    const n = J.n, ok = actifs(n), dests = [...M.VILLES.moyen, ...M.VILLES.long].filter(v => !['Pointe-à-Pitre', 'La Réunion'].includes(v[0])), comp = piocher(Object.keys(M.COMPAGNIES)), obj = file.suivant(), tr = obj.userData.traits;
    const v = { nom:piocher(NOMS), prenom:piocher(PRENOMS[tr.corps]), prov:piocher(dests)[0], vol:`${M.COMPAGNIES[comp].code} ${entier(100, 989)}`, contenu:{}, declare:{}, fraudeur:Math.random() < .46 }, qte = ok.filter(k => !ARTICLES[k].interdit), interdits = ok.filter(k => ARTICLES[k].interdit);
    // un voyageur honnête : rien, un peu dans la franchise, ou plus mais déclaré
    if(Math.random() < .55){ const k = piocher(qte); v.contenu[k] = entier(1, ARTICLES[k].max); }
    if(!v.fraudeur && Math.random() < .34){ const k = piocher(qte); v.contenu[k] = entier(ARTICLES[k].max + 1, ARTICLES[k].max + 2); v.declare[k] = v.contenu[k]; }
    if(v.fraudeur){
      const nb = Math.random() < .75 ? 1 : 2;
      for(let i = 0; i < nb; i++){ if(interdits.length && Math.random() < .52){ v.contenu[piocher(interdits)] = 1; continue; } const k = piocher(qte), q = entier(ARTICLES[k].max + 1, ARTICLES[k].max + 2); v.contenu[k] = q; if(Math.random() < .3 && q > 1) v.declare[k] = entier(1, q - 1); else delete v.declare[k]; }
      if(!aSaisir(v).length){ const k = piocher(qte); v.contenu[k] = ARTICLES[k].max + 2; delete v.declare[k]; }
    }
    // les indices : le chien flaire la viande, les plantes, les animaux (et parfois l'argent), le voyageur nerveux parle trop
    v.chien = Math.random() < (Object.keys(v.contenu).some(k => odeur.includes(k)) ? .88 : v.contenu.billets > 2 && !v.declare.billets ? .45 : .06); v.nerveux = v.fraudeur ? Math.random() < .6 : Math.random() < .1; v.phrase = piocher(v.nerveux ? NERVEUX : CALME); pax = { v, obj };
    // la valise et ce qu'il y a dedans : une grille de quatre sur trois ; des vêtements cachent une partie des affaires
    retirer(); if(valise) jeter(valise); const c = piocher(OB.TISSUS), G = OB.grande(c); valise = new T3.Group(); const cou = new T3.Group(); cou.position.set(0, .172, -.31); valise.add(bloc(G.bas)); cou.add(bloc(G.haut)); valise.add(cou); valise.userData.couvercle = cou; const dedans = new T3.Group(); dedans.visible = false; valise.add(dedans); valise.userData.dedans = dedans;
    const L = [], mauvais = aSaisir(v); for(const [k, q] of Object.entries(v.contenu)) L.push({ k, q }); const total = clamp(8 + Math.floor(n / 2), 8, 12); for(const k of melanger([...AUTRES])) if(L.length < total) L.push({ k, q:1 }); melanger(L); const places = melanger(Array.from({ length:12 }, (_, i) => i)).slice(0, L.length);
    L.forEach((it, i) => {
      const p = places[i], x = -.318 + (p % 4) * .212, z = -.18 + Math.floor(p / 4) * .18, o = new T3.Group(), base = OB.voir(it.k), b = new T3.Box3().setFromObject(base), s = b.getSize(new T3.Vector3()), e = Math.min(1.25, .236 / Math.max(s.x, .001), .2 / Math.max(s.z, .001)), Q = Math.min(it.q, 5);
      for(let k = 0; k < Q; k++){ const m = k ? base.clone() : base; m.userData.garde = base.userData.garde; m.scale.setScalar(e * (Q > 1 ? .86 : 1)); if(Q > 1) m.position.set((k % 2 - .5) * .035, Math.floor(k / 2) * s.y * e * .82, (k % 2 - .5) * .062); m.rotation.y = hasard(-.1, .1); o.add(m); } o.position.set(x, .18, z); o.rotation.y = hasard(-.22, .22); dedans.add(o);
      const n1 = etiquette(nomA(it.k) + (it.q > 1 ? ` ×${it.q}` : ''), '#2F3A52', 'rgba(255,255,255,.92)', 380); n1.scale.multiplyScalar(.8); n1.position.set(x, .25, z + .083); dedans.add(n1);
      const zone = new T3.Mesh(new T3.BoxGeometry(.2, .16, .172), new T3.MeshBasicMaterial({ visible:false })); zone.position.set(x, .25, z); dedans.add(zone); const C = { k:it.k, q:it.q, o, et:n1, zone, x, z, saisi:false, cache:false }; zone.userData.clic = () => toucherObjet(C); cases.push(C); cliquables.push(zone);
    });
    const nl = clamp(1 + Math.floor(n / 3), 1, 4), cibles = melanger([...cases]).sort((a, b) => (mauvais.includes(b.k) && Math.random() < .6 ? 1 : 0) - (mauvais.includes(a.k) && Math.random() < .6 ? 1 : 0)).slice(0, nl);
    for(const C of cibles){ const m = OB.voir(piocher(LINGE)); m.scale.set(1.2, 1.2, 1.22); const g = new T3.Group(); g.add(m); g.position.set(C.x, .26, C.z); g.rotation.y = hasard(-.3, .3); dedans.add(g); C.cache = true; C.et.visible = false; const zone = new T3.Mesh(new T3.BoxGeometry(.23, .12, .2), new T3.MeshBasicMaterial({ visible:false })); zone.position.set(C.x, .33, C.z); dedans.add(zone); const l = { g, zone, C, t:null }; zone.userData.clic = () => soulever(l); linges.push(l); cliquables.push(zone); }
    valise.position.set(-2.6, .89, -.02); gr.add(valise); dessinerDecl(); declT.m.visible = false; fermerDocs(); fouille = false; obj.userData.p.cap = 0; aller(obj, -.05, -.95, 1.5); etat = 'arrive'; tEtat = 0; boutons([]); const U = chien.userData; U.veutAssis = U.renifle = false; U.tour = null;
  }
  function retirer(){ for(const it of [...cases, ...linges]){ const i = cliquables.indexOf(it.zone); if(i >= 0) cliquables.splice(i, 1); } cases = []; linges = []; }
  // soulever un vêtement : il glisse hors de la valise, on voit ce qu'il cachait
  function soulever(l){ if(etat !== 'fouille' || l.t != null) return; l.t = 0; l.de = l.g.position.clone(); const s = l.C.x < 0 ? -1 : 1; l.vers = new T3.Vector3(s * (.62 + Math.random() * .08), .02, -.08 + hasard(-.1, .1)); l.C.cache = false; l.C.et.visible = true; const i = cliquables.indexOf(l.zone); if(i >= 0) cliquables.splice(i, 1); if(aSaisir(pax.v).includes(l.C.k)){ GENS.humeur(pax.obj, 'stress'); if(Math.random() < .5) bulle(pax.obj, 'Euh, ça… c\'est rien !', 1.6); } }
  function toucherObjet(it){
    if(etat !== 'fouille' || it.saisi || it.cache) return; const v = pax.v, mauvais = aSaisir(v), a = ARTICLES[it.k];
    if(mauvais.includes(it.k)){
      it.saisi = true; it.t = 0; jeter(it.et); it.et = etiquette('SAISI', '#FFFFFF', '#D2483C', 240); it.et.position.set(it.x, .27, it.z); valise.userData.dedans.add(it.et);
      J.score += 50; majHaut(); dire(`🚨 Saisi : ${nomA(it.k).toLowerCase()}${a.interdit ? ' (interdit)' : ` (${it.q} au lieu de ${Math.max(a.max, v.declare[it.k] || 0)} permis)`} · +50`, 'ok', 3.2); GENS.humeur(pax.obj, 'triste'); bulle(pax.obj, piocher(PRIS), 1.8); GENS.geste(pax.obj, 'hausser');
      if(mauvais.every(k => cases.find(o => o.k === k).saisi)) setTimeout(() => { if(actif && J && etat === 'fouille') refermer(); }, 1100);
    } else { points(-20, a ? `${nomA(it.k)} : c'est permis ici (${it.q}${v.declare[it.k] ? ', déclaré' : ', dans la franchise'}).` : `${nomA(it.k)} : rien d'interdit.`, 'ko'); GENS.humeur(pax.obj, 'fache'); }
  }
  function laisser(){
    if(etat !== 'decide') return; const v = pax.v, m = aSaisir(v);
    if(m.length){ faute(`Il fallait fouiller : ${et(m.map(k => nomA(k).toLowerCase()))} dans la valise !`); GENS.humeur(pax.obj, 'ravi'); bulle(pax.obj, 'Ouf… au revoir !', 1.4); } else { bon(100, Object.keys(v.declare).length ? 'Déclaré en règle : les taxes sont payées.' : 'Rien à signaler, bonne arrivée !'); GENS.humeur(pax.obj, 'content'); GENS.geste(pax.obj, 'salut'); bulle(pax.obj, piocher(MERCI), 1.4); } finPax();
  }
  function ouvrir(){ if(etat !== 'decide') return; etat = 'ouvre'; tEtat = 0; fouille = true; boutons([]); fermerDocs(); valise.userData.dedans.visible = true; GENS.humeur(pax.obj, aSaisir(pax.v).length ? 'stress' : 'surpris'); }
  function refermer(){
    if(etat !== 'fouille') return; const v = pax.v, m = aSaisir(v), restants = m.filter(k => !cases.find(o => o.k === k).saisi), caches = restants.filter(k => cases.find(o => o.k === k).cache);
    if(!m.length){ points(0, 'Rien d\'illégal : tu as bien fait de vérifier, mais il a perdu du temps.', 'info'); J.total++; J.bons++; GENS.humeur(pax.obj, 'fache'); bulle(pax.obj, piocher(RALE), 1.6); } else if(restants.length){ faute(`Tu as oublié : ${et(restants.map(k => nomA(k).toLowerCase()))}${caches.length ? ' (caché sous un vêtement)' : ''}.`); GENS.humeur(pax.obj, 'ravi'); } else bon(100, 'Fouille réussie, tout est saisi !'); finPax();
  }
  function finPax(){ etat = 'part'; tEtat = 0; boutons([]); for(const it of [...cases, ...linges]){ const i = cliquables.indexOf(it.zone); if(i >= 0) cliquables.splice(i, 1); } fermerDocs(); declT.m.visible = false; consigne('Lis la déclaration, puis laisse passer ou ouvre la valise.'); }
  return {
    ico:'🛃', titre:'Douane', get gr(){ return gr; },
    regles:`<p>Tu es douanier. Lis la <b>déclaration</b> du voyageur et les <b>règles</b>, puis décide : le laisser passer, ou <b>ouvrir sa valise</b>.</p><ul><li>👕 Dans la valise, touche les <b>vêtements</b> pour les soulever : ils peuvent cacher quelque chose.</li><li>👆 Touche ce qui n'est pas en règle pour le saisir.</li><li>🐕 Si le chien s'assoit près de la valise, il a flairé quelque chose…</li><li>💬 Regarde la tête du voyageur et écoute ce qu'il dit.</li><li>Ce qui est <b>déclaré</b> peut passer (il paie des taxes), sauf les produits interdits.</li></ul>`,
    camera:asp => { const f = fouille && ['ouvre', 'fouille'].includes(etat); if(asp < .9) return f ? recul([0, 1.06, -.13], [0, 1.3, 1], 26, asp, 1.02, 1.5) : recul([0, 1.34, -.1], [0, .38, 1], 28, asp, 2.2, 3.4); return f ? recul([.12, 1.2, -.1], [0, 1.15, 1], 24, asp, 1.4, 1.08) : recul([.2, 1.32, -.2], [0, .36, 1], 26, asp, 3, 2.7); },
    montrer(){ if(!gr) construire(); gr.visible = true; fouille = false; eclairer(0, .7, -1.2, 4); if(!J){ declT.m.visible = false; dessinerRegles(); } },
    cacher(){ if(gr) gr.visible = false; },
    debut(){ if(pax){ partir(gr, pax.obj); pax = null; } dessinerRegles(); chien.position.x = -2.4; nouveau(); consigne('Lis la déclaration, puis laisse passer ou ouvre la valise.'); },
    maj(dt){
      if(!pax) return; tEtat += dt; const U = chien.userData;
      if(etat === 'arrive'){
        valise.position.x = lerp(-2.6, 0, lisse(clamp(tEtat / 1.5, 0, 1)));
        if(tEtat > 1.6){ etat = 'decide'; tEtat = 0; tendre(declT, [-.1, 1.05, -.6]); GENS.geste(pax.obj, 'donner'); GENS.humeur(pax.obj, pax.v.nerveux ? 'stress' : 'content'); bulle(pax.obj, pax.v.phrase, 3); boutonsDecision(); U.tour = 0; }
      }
      // le chien vient renifler la valise, puis s'assoit (il a flairé quelque chose) ou repart
      let vit = 0; const x0 = chien.position.x; if(U.tour != null && ['decide', 'ouvre', 'fouille'].includes(etat)){
        const c = chien, tc = (U.tour += dt), vire = b => { c.rotation.y += Math.atan2(Math.sin(b - c.rotation.y), Math.cos(b - c.rotation.y)) * Math.min(1, dt * 7); };
        if(tc < 1.7){ c.position.x = lerp(-2.4, -.15, tc / 1.7); vire(PI / 2); } else if(tc < 3.2){ U.renifle = true; vire(PI * .75); } else if(pax.v.chien){ U.renifle = false; if(!U.veutAssis){ U.veutAssis = true; dire('🐕 Le chien s\'assoit : il a flairé quelque chose !', 'info', 3); } vire(PI * .12); } else if(tc < 5.2){ U.renifle = false; vire(-PI / 2); if(tc > 3.5) c.position.x = lerp(-.15, -2.4, (tc - 3.5) / 1.7); }
      }
      if(etat === 'part'){ U.veutAssis = U.renifle = false; if(chien.position.x > -2.35){ chien.rotation.y += Math.atan2(Math.sin(-PI / 2 - chien.rotation.y), Math.cos(-PI / 2 - chien.rotation.y)) * Math.min(1, dt * 7); chien.position.x = Math.max(-2.4, chien.position.x - dt * 1.5); } }
      vit = Math.min(1, Math.abs(chien.position.x - x0) / Math.max(.001, dt) / 1.2); U.vitesse = lerp(U.vitesse, vit, Math.min(1, dt * 8)); majChien(dt);
      if(etat === 'ouvre'){ const u = clamp(tEtat / .8, 0, 1); valise.userData.couvercle.rotation.x = -1.85 * lisse(u); if(u >= 1){ etat = 'fouille'; boutons([{ t:'✔️ Refermer la valise', cls:'prim', fn:refermer }]); consigne('👕 Soulève les vêtements, touche ce qui n\'est pas en règle'); } }
      for(const l of linges) if(l.t != null && l.t < 1){ l.t = Math.min(1, l.t + dt * 2.4); const u = lisse(l.t); l.g.position.lerpVectors(l.de, l.vers, u); l.g.position.y += Math.sin(l.t * PI) * .16; l.g.rotation.z = Math.sin(l.t * PI) * .5 * (l.vers.x < 0 ? 1 : -1); }
      for(const c of cases) if(c.saisi && c.t < 1){ c.t = Math.min(1, c.t + dt * 1.8); c.o.position.y = .18 + c.t * .28; c.o.scale.setScalar(Math.max(.001, 1 - lisse(c.t))); }
      if(etat === 'part'){
        const cou = valise.userData.couvercle; cou.rotation.x = lerp(cou.rotation.x, 0, clamp(dt * 7, 0, 1)); if(tEtat > .35) valise.userData.dedans.visible = false;
        if(tEtat > .7){ if(!pax.parti){ pax.parti = true; const o = pax.obj, g0 = gr; o.userData.p.cap = null; aller(o, 2.7, -1.5, 1.8, () => partir(g0, o)); } valise.position.x = lerp(0, 2.8, lisse(clamp((tEtat - .7) / 1.4, 0, 1))); }
        if(tEtat > 2 && J && !J.fini){ J.n++; if(actifs(J.n).length !== actifs(J.n - 1).length){ dessinerRegles(); dire('📋 Nouvelles règles ! Regarde la feuille à gauche.', 'info', 3.5); reglesT.cible = true; } nouveau(); }
      }
    },
    _etat:() => pax && { ...pax.v, aSaisir:aSaisir(pax.v), etat, objets:cases.map(o => ({ k:o.k, saisi:o.saisi, cache:o.cache, p:o.zone.getWorldPosition(new T3.Vector3()).toArray() })), linges:linges.map(l => ({ k:l.C.k, t:l.t, p:l.zone.getWorldPosition(new T3.Vector3()).toArray() })) },
  };
  function boutonsDecision(){ boutons([{ t:'🧳 Ouvrir la valise', cls:'rouge', fn:ouvrir }, { t:'✅ Laisser passer', cls:'vert', fn:laisser }]); }
})();

/* =====================================================================================================
   5) LE TRI DES BAGAGES (enregistrement) : chaque bagage part sur la voie de sa destination
   ===================================================================================================== */
JEUX.bagages = (() => {
  let gr = null, voiesG = null, sacs = [], n = 0, tSpawn = 0, serie = 0, voies = [], bandeP = null, bandes = [], annonces = null;
  const COULEURS = [['rouge', 0xE0675A, '#E0675A', 'Paris'], ['bleu', 0x4B87C5, '#4B87C5', 'Rome'], ['vert', 0x5FA878, '#56A070', 'Lisbonne'], ['jaune', 0xEBC254, '#D9A62E', 'Tokyo'], ['violet', 0x8D72B5, '#8D72B5', 'New York']];
  const Z0 = -7, ZJ = 0, ZF = 3.6, YB = .6, ETIQ = 13;              // le départ, la jonction, le bout des voies ; à partir de ETIQ, c'est l'étiquette qui compte
  function voiesDu(n){ const c = n < 8 ? 3 : n < 18 ? 4 : 5, l = COULEURS.slice(0, c).map(([id, , css, ville], i) => ({ id, css, ville, i })); if(n >= 6) l.push({ id:'hors', css:'#59616F', ville:'Hors format' }); return l; }
  function construire(){
    gr = new T3.Group(); salle(gr, { z:-11.5, accent:0x5C93C4, css:'#5C93C4', sol:['#EAE8E2', '#E1DED6'] });
    // les comptoirs d'enregistrement, leurs écrans, la file
    const P = []; for(const [x, c] of [[-2.7, 0xEB9A4C], [0, 0x5C93C4], [2.7, 0x5FA878]]) P.push(bo(1.5, 1, .7, x + (x ? 0 : -1.05), 0, Z0 - .9, 0xF6F2EA, { b:.08 }), bo(1.6, .07, .82, x + (x ? 0 : -1.05), 1, Z0 - .9, 0xDDBB8C, { b:.025 }), bo(1.5, .14, .72, x + (x ? 0 : -1.05), .12, Z0 - .895, c, { b:.03 }), bo(.42, .28, .035, x - (x ? .3 : 1.35), 1.15, Z0 - 1, 0x46566E, { b:.012, r:[.1, 0, 0] }), bo(1.5, .5, .08, x + (x ? 0 : -1.05), 2.4, Z0 - 1.4, c, { b:.03 }), ...[-.6, .6].map(d => cy(.02, 1.9, x + (x ? 0 : -1.05) + d, 2.8, Z0 - 1.4, 0xC9D1DA)));
    P.push(...sangles([[1.0, Z0 - 2.1], [1.0, Z0 - 3.2]], 0x5C93C4), ...plante(-4.4, Z0 - 3.6, 1.7), ...plante(4.4, Z0 - 3.6, 1.5), bo(1.1, .5, .75, 0, 0, ZJ + 1.42, 0x59616F, { b:.05 }), bo(1.16, .09, .8, 0, .46, ZJ + 1.42, 0xD8604F, { b:.03 }), bo(.95, .02, .6, 0, .545, ZJ + 1.42, 0x3A4150, { b:.004 }));
    // le petit portique au départ du tapis (la balance)
    P.push(bo(.14, 1.5, .5, -.62, 0, Z0 + .6, 0xF6F2EA, { b:.05 }), bo(.14, 1.5, .5, .62, 0, Z0 + .6, 0xF6F2EA, { b:.05 }), bo(1.42, .3, .56, 0, 1.45, Z0 + .6, 0x5C93C4, { b:.08 })); gr.add(bloc(P));
    bandeP = tapis(gr, 0, (Z0 + ZJ) / 2 - .1, -Z0 + .4, 1.06, YB, true, 0xDCE2E8, 0x5C93C4); tapis(gr, 0, ZJ + .32, 9.8, 1.16, YB, false, 0xDCE2E8, 0x5C93C4);
    personne(gr, agent('guichet', { corps:'f', coupe:'chignon' }), -1.05, Z0 - 1.6, 0, { role:'agent' }); personne(gr, agent('guichet', { corps:'h', coupe:'meche' }), 2.7, Z0 - 1.6, 0, { role:'agent' }); personne(gr, agent('guichet', { corps:'f', coupe:'carre' }), -2.7, Z0 - 1.6, 0, { role:'agent' });
    for(const [x, z, c] of [[1.05, Z0 - .1, PI], [2.6, Z0 - .05, PI], [-2.8, Z0 - .05, PI], [1.9, Z0 + .8, PI - .4]]) personne(gr, voyageur({ sac:piocher(['dos', 'valise', 'bandouliere']) }), x, z, c, { role:'file' });
    scene.add(gr);
  }
  const posVoie = (i, k) => { const g = Math.floor(k / 2), cote = i < g ? -1 : 1, j = cote < 0 ? g - i : i - g + 1; return cote * (.5 + (j - .5) * 1.05 + .05); };
  // les voies : un petit tapis vers toi, un portique de sa couleur avec le nom de la ville, un chariot au bout
  function construireVoies(){
    if(voiesG){ jeter(voiesG); } voiesG = new T3.Group(); gr.add(voiesG); bandes = [];
    voies.forEach((v, i) => {
      const x = posVoie(i, voies.length), c = v.id === 'hors' ? 0x59616F : COULEURS.find(k => k[0] === v.id)[1]; v.x = x; v.pile = [];
      bandes.push(tapis(voiesG, x, (ZJ + .9 + ZF) / 2, ZF - ZJ - .9, .92, YB - .05, true, 0xDCE2E8, c));
      const P = [bo(.09, 1.55, .12, x - .49, .3, ZJ + 1.1, c, { b:.03 }), bo(.09, 1.55, .12, x + .49, .3, ZJ + 1.1, c, { b:.03 }), bo(1.08, .5, .13, x, 1.8, ZJ + 1.1, c, { b:.05 }),
        bo(.96, .1, 1.1, x, .28, ZF + .68, c, { b:.03 }), bo(.96, .5, .06, x, .3, ZF + 1.22, pale(c), { b:.02 }), ...[-1, 1].flatMap(s => [bo(.05, .26, 1.1, x + s * .46, .32, ZF + .68, pale(c), { b:.015 }), ...[-.32, .32].map(d => ({ f:'cyl', d:[.15, .15, .1, 16], p:[x + s * .42, .16, ZF + .68 + d], r:[0, 0, PI / 2], c:0x3A4150 }))])];
      voiesG.add(bloc(P)); const t = toile(320, 144); t.g.fillStyle = v.css; t.g.fillRect(0, 0, 320, 144); ecrit(t.g, v.ville, 160, 76, 62, '#FFFFFF', 900, 'center', 296); const pan = plan(1.0, .45, t.tex); pan.position.set(x, 2.05, ZJ + 1.168); voiesG.add(pan);
      const zone = new T3.Mesh(new T3.BoxGeometry(1.05, 2.4, ZF - ZJ + .6), new T3.MeshBasicMaterial({ visible:false })); zone.position.set(x, 1.2, (ZJ + 1.6 + ZF) / 2); voiesG.add(zone); zone.userData.clic = () => aiguiller(v.id); v.zone = zone; cliquables.push(zone);
    });
  }
  const pale = c => GENS.pale(c, .35);
  function majVoies(){
    const l = voiesDu(n), refus = n >= 10; if(l.length === voies.length && annonces === refus) return false; const neuf = l.length !== voies.length; annonces = refus;
    if(neuf){ for(const v of voies){ const i = cliquables.indexOf(v.zone); if(i >= 0) cliquables.splice(i, 1); } voies = l; construireVoies(); }
    boutons([...voies.map(v => ({ t:v.id === 'hors' ? '📦 Hors format' : v.ville, style:`background:${v.css};color:#fff`, fn:() => aiguiller(v.id) })), ...(refus ? [{ t:'⛔ Trop lourd', cls:'rouge', fn:() => aiguiller('refus') }] : [])]); return neuf;
  }
  // les bagages hors format
  const HORS = {
    skis:{ nom:'la housse de skis', f(){ const { tu, bt } = OB.outils; return [tu([[-.95, .1, 0, .07], [-.6, .12, 0, .12], [.6, .12, 0, .12], [.95, .1, 0, .06]], 0x46566E, 'o', { nl:16, na:14 }), ...[-.5, .1, .55].map(x => bt(.07, .25, .26, x, 0, 0, 0xEBC254, 'o', { r:.1 })), tu([[-.2, .2, .1, .016], [-.1, .32, .04, .018], [.05, .32, .04, .018], [.15, .2, .1, .016]], 0xE0675A, 'o', { nl:10, na:7 })]; } },
    guitare:{ nom:'la guitare', f(){ const { pq, lisse:li, bt } = OB.outils, C = [[-.62, -.2], [-.4, -.29], [-.16, -.22], [-.02, -.18], [.16, -.2], [.34, -.12], [.5, -.075], [.86, -.075], [.92, 0], [.86, .075], [.5, .075], [.34, .12], [.16, .2], [-.02, .18], [-.16, .22], [-.4, .29], [-.62, .2], [-.68, 0]]; return [pq(li(C, 3), .2, 0, 0x5A3E4E, 'o', { b:.05 }), pq(li(C.map(([x, z]) => [x * 1.01, z * 1.02]), 3), .02, .09, 0xD9B98C, 'm', { b:.004 }), bt(.2, .02, .1, -.36, .2, 0, 0xEBC254, 'o', { r:.008 })]; } },
    poussette:{ nom:'la poussette', f(){ const { tu, sp, an, bt } = OB.outils; return [sp(.27, -.02, .52, 0, 0x4B87C5, 'o', [1, .8, .95]), bt(.5, .12, .44, 0, .3, 0, 0x3E6E9E, 'o', { r:.05 }), sp(.2, .12, .55, 0, 0xF3DDB5, 'o', [1, .7, .9]), ...[-.3, .3].flatMap(x => [-.2, .2].map(z => an(.1, .032, x, .13, z, 0x3A4150, 'p', { rot:[0, 0, 0] }))), ...[-.2, .2].map(z => tu([[-.3, .13, z, .016], [0, .3, z, .016], [.42, .82, z, .016]], 0xC9D1DA, 'm', { nl:8, na:7 })), tu([[.42, .82, -.2, .024], [.42, .82, .2, .024]], 0x3A4150, 'p', { nl:3 })]; } },
    surf:{ nom:'la planche de surf', f(){ const { pq, lisse:li } = OB.outils, C = [[-.95, -.05], [-.7, -.2], [-.1, -.27], [.5, -.2], [.95, 0], [.5, .2], [-.1, .27], [-.7, .2], [-.95, .05]]; return [pq(li(C, 4), .08, .02, 0xFBF6EC, 'p', { b:.03 }), pq(li(C.map(([x, z]) => [x * .7 + .06, z * .42]), 4), .012, .095, 0xE0675A, 'p', { b:.003 }), pq(li(C.map(([x, z]) => [x * .58 + .06, z * .24]), 4), .014, .1, 0xEBC254, 'p', { b:.003 })]; } },
    velo:{ nom:'le vélo', f(){ const { tu, an, bt } = OB.outils, c = 0x5FA878; return [...[-.42, .42].flatMap(x => [an(.26, .028, x, .28, 0, 0x3A4150, 'p', { rot:[0, 0, 0], n:28 }), an(.05, .02, x, .28, 0, 0xC9D1DA, 'm', { rot:[0, 0, 0] }), ...[0, 1, 2, 3].map(i => tu([[x + Math.cos(i * .785) * .25, .28 + Math.sin(i * .785) * .25, 0, .005], [x - Math.cos(i * .785) * .25, .28 - Math.sin(i * .785) * .25, 0, .005]], 0xC9D1DA, 'm', { nl:2, na:5 }))]), ...[[[-.42, .28], [-.18, .66]], [[-.42, .28], [-.04, .26]], [[-.04, .26], [-.2, .72]], [[-.18, .62], [.3, .62]], [[-.04, .26], [.3, .6]], [[.42, .28], [.27, .8]]].map(([a, b]) => tu([[a[0], a[1], 0, .021], [b[0], b[1], 0, .021]], c, 'm', { nl:3, na:8 })), bt(.2, .05, .1, -.21, .72, 0, 0x3A4150, 'p', { r:.02 }), tu([[.24, .82, -.22, .018], [.28, .82, 0, .018], [.24, .82, .22, .018]], 0x3A4150, 'p', { nl:8 })]; } },
    caisse:{ nom:'la caisse du chat', f(){ const { bt, sp, tu } = OB.outils; return [bt(.72, .46, .48, 0, 0, 0, 0xE9E3D7, 'p', { r:.09 }), bt(.74, .07, .5, 0, .2, 0, 0x5C93C4, 'p', { r:.02 }), bt(.02, .3, .34, .355, .07, 0, 0x46566E, 'p', { r:.008 }), sp(.12, .3, .2, 0, 0xEB9A4C, 'o', [.8, .95, 1.05]), ...[-1, 1].flatMap(s => [sp(.018, .398, .23, s * .045, 0x2A2730, 'o'), { f:'cone', d:[.04, .08, 8], p:[.31, .33, s * .07], c:0xEB9A4C, m:'o' }]), ...[-.13, -.065, 0, .065, .13].map(z => tu([[.4, .08, z, .008], [.4, .36, z, .008]], 0xC9D1DA, 'm', { nl:2, na:6 })), tu([[-.14, .46, 0, .02], [-.1, .54, 0, .022], [.1, .54, 0, .022], [.14, .46, 0, .02]], 0x5C93C4, 'p', { nl:10 })]; } },
  };
  // un nouveau bagage : une valise, un sac… parfois hors format, parfois trop lourd, parfois prioritaire
  function nouveau(){
    const r = Math.random(), couleurs = voies.filter(v => v.id !== 'hors'), parEtiq = n >= ETIQ; let type = 'valise', coul = piocher(couleurs).id, poids = entier(8, 23);
    if(n >= 6 && r < .17){ type = piocher(Object.keys(HORS)); coul = 'hors'; } else if(n >= 10 && r < .3) poids = entier(25, 38);
    const lourd = poids > 23, vip = !lourd && n >= 4 && Math.random() < .12, o = new T3.Group(), C = COULEURS.find(k => k[0] === coul);
    if(type === 'valise'){ const m = OB.objet(OB.SACS[piocher(['cabine', 'cabine', 'dos', 'sport'])].f(parEtiq ? piocher(OB.TISSUS) : C[1])); m.scale.setScalar(1.42); m.rotation.y = PI / 2 * (Math.random() < .5 ? 1 : -1) + hasard(-.06, .06); o.add(m); }
    else { const m = OB.objet(HORS[type].f()); m.rotation.y = type === 'velo' || type === 'caisse' || type === 'poussette' ? -PI / 2 + .25 : PI / 2 + hasard(-.12, .12); m.scale.setScalar(type === 'caisse' ? 1.2 : 1); o.add(m); }
    if(vip) o.add(bloc([{ g:(() => { const s = new T3.Shape(); for(let i = 0; i < 10; i++){ const a = i * PI / 5 + PI / 2, q = i % 2 ? .085 : .19; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new T3.ExtrudeGeometry(s, { depth:.04, bevelEnabled:true, bevelSize:.015, bevelThickness:.015, bevelSegments:2 }); })(), p:[0, .72, 0], r:[-.5, 0, 0], c:0xF2C84B }]));
    const dest = parEtiq && type === 'valise', e = etiquette(type === 'valise' ? (dest ? `${C[3]} · ${poids} kg` : `${poids} kg`) : 'Hors format', dest || lourd ? '#FFFFFF' : '#2F3A52', dest ? C[2] : lourd ? '#D2483C' : '#FFFFFF', dest ? 440 : type === 'valise' ? 240 : 380); e.scale.multiplyScalar(5.6); e.position.set(0, vip ? 1.12 : .82, 0); o.add(e);
    if(dest && lourd){ const q = etiquette('⚠️ lourd', '#FFFFFF', '#D2483C', 260); q.scale.multiplyScalar(4.4); q.position.set(0, 1.1, 0); o.add(q); }
    o.position.set(0, YB, Z0 + .3); gr.add(o); sacs.push({ o, coul, poids, lourd, type, vip, voie:null, etat:'tapis', t:0, vitesse:clamp(1.55 + n * .045, 1.55, 3.2) }); n++;
  }
  // le joueur choisit une voie : elle vaut pour le bagage le plus proche de la jonction
  function aiguiller(id){
    const s = sacs.filter(x => x.etat === 'tapis' && x.voie == null).sort((a, b) => b.o.position.z - a.o.position.z)[0]; if(!s) return; s.voie = id; if(id === 'refus'){ s.etat = 'refus'; s.t = 0; juger(s); return; }
    const v = voies.find(x => x.id === id); s.marque = etiquette('➜ ' + v.ville, '#FFFFFF', v.css, 380); s.marque.position.set(0, n >= ETIQ ? 1.5 : 1.28, 0); s.marque.scale.multiplyScalar(4.6); s.o.add(s.marque);
  }
  function juger(s){
    const nom = s.type === 'valise' ? `le bagage pour ${COULEURS.find(k => k[0] === s.coul)[3]}` : HORS[s.type].nom, k = s.vip ? 2 : 1, plus = s.vip ? ' ⭐ Prioritaire, points doublés' : '';
    if(s.voie === 'refus'){ if(s.lourd){ serie++; bon(60 + Math.min(40, serie * 4), `Refusé : ${s.poids} kg, c'est trop lourd (23 kg au plus).`); } else { serie = 0; faute(`Ce bagage n'était pas trop lourd : il fallait l'envoyer ${s.coul === 'hors' ? 'au hors format' : 'sur sa voie'}.`); } return; }
    if(s.voie == null){ serie = 0; faute(`Bagage perdu : personne n'a aiguillé ${nom} !`); return; }
    if(s.lourd){ serie = 0; faute(`${s.poids} kg : trop lourd ! Il fallait le refuser (⛔).`); return; }
    if(s.voie === s.coul){ serie++; bon((40 + Math.min(40, serie * 4)) * k, (serie >= 5 ? `Série de ${serie} !` : 'Bonne voie !') + plus); } else { serie = 0; const v = voies.find(x => x.id === s.voie); faute(`${maj1(nom)} est parti vers ${v ? v.ville : '?'} !`); }
  }
  return {
    ico:'🧳', titre:'Tri des bagages', get gr(){ return gr; },
    regles:`<p>Les bagages enregistrés arrivent sur le tapis. Envoie chacun sur la <b>voie de sa couleur</b> avant qu'il arrive à la jonction.</p><ul><li>👆 Touche le bouton de la ville (ou la voie dans la vue 3D) : c'est pour le bagage le plus avancé.</li><li>📦 Skis, guitare, vélo, poussette, surf, caisse du chat : voie <b>Hors format</b>.</li><li>⛔ Plus de 23 kg : <b>refuse</b> le bagage.</li><li>🏷️ Plus tard, les valises ont toutes les couleurs : c'est l'<b>étiquette</b> qui compte.</li><li>⭐ Un bagage prioritaire rapporte le double. Les séries rapportent plus, et ça accélère !</li></ul>`,
    camera:asp => asp < .9 ? recul([voies.length % 2 ? .52 : 0, .6, -1.15], [0, 1.25, 1], 26, asp, voies.length > 4 ? 7.5 : 6.2, 13) : recul([0, .5, -1.0], [0, 1.2, 1], 26, asp, 9, 11.4),
    montrer(){ if(!gr) construire(); gr.visible = true; eclairer(0, .3, -1.6, 7.5); if(!voies.length){ n = 0; voies = voiesDu(0); construireVoies(); } },
    cacher(){ if(gr) gr.visible = false; },
    debut(){ for(const s of sacs) jeter(s.o); for(const v of voies) for(const o of v.pile) jeter(o); sacs = []; n = 0; tSpawn = 0; serie = 0; for(const v of voies){ const i = cliquables.indexOf(v.zone); if(i >= 0) cliquables.splice(i, 1); } voies = []; annonces = null; majVoies(); nouveau(); consigne('Envoie chaque bagage sur la voie de sa couleur.'); },
    maj(dt){
      tSpawn += dt; const ecart = clamp(3.4 - n * .06, 1.35, 3.4); bandeP(dt * clamp(1.55 + n * .045, 1.55, 3.2)); for(const b of bandes) b(dt * 2.4);
      if(tSpawn > ecart && sacs.filter(s => s.etat === 'tapis').length < 5){
        tSpawn = 0; const neuf = majVoies(); if(neuf) dire(`🆕 Nouvelle voie : ${voies[voies.length - 1].id === 'hors' && n === 6 ? 'Hors format' : voies.filter(v => v.id !== 'hors').pop().ville} !`, 'info', 2.5); if(n === 10) dire('⛔ Attention aux bagages de plus de 23 kg : refuse-les !', 'info', 3.5);
        if(n === ETIQ){ dire('🏷️ Maintenant, c\'est l\'étiquette qui compte, plus la couleur de la valise !', 'info', 4.5); consigne('🏷️ Lis l\'étiquette : c\'est elle qui donne la voie.'); } nouveau();
      }
      for(const s of sacs){
        s.t += dt; const p = s.o.position;
        if(s.etat === 'tapis'){ p.z += s.vitesse * dt; if(p.z >= ZJ + .3){ p.z = ZJ + .3; if(s.voie && s.voie !== 'refus'){ s.etat = 'voie'; s.t = 0; s.x0 = p.x; } else { s.etat = 'perdu'; s.t = 0; juger(s); } } }
        else if(s.etat === 'voie'){ const v = voies.find(x => x.id === s.voie), u = clamp(s.t / .35, 0, 1); if(u < 1) p.x = lerp(s.x0, v ? v.x : 0, lisse(u)); else { p.x = v ? v.x : 0; p.y = YB - .05; p.z += 2.6 * dt; if(p.z >= ZF - .1){ s.etat = 'chariot'; s.t = 0; s.v = v; juger(s); s.o.children.filter(q => q.isSprite).forEach(q => s.o.remove(q)); } } }
        // il se range sur le chariot (les plus anciens partent avec)
        else if(s.etat === 'chariot'){ const u = clamp(s.t / .4, 0, 1), k = s.v ? s.v.pile.length % 3 : 0; p.z = lerp(ZF - .1, ZF + .68, lisse(u)); p.y = lerp(YB - .05, .38 + k * .26, u * u) + Math.sin(u * PI) * .12; if(u >= 1){ s.etat = 'range'; if(s.v && voies.includes(s.v) && s.type === 'valise'){ if(k === 0){ for(const o of s.v.pile) jeter(o); s.v.pile = []; } s.v.pile.push(s.o); s.garde = true; } } }
        else if(s.etat === 'perdu'){ p.z = lerp(ZJ + .3, ZJ + 1.42, clamp(s.t / .4, 0, 1)); p.y = YB - clamp((s.t - .3) / .4, 0, 1) * .3; if(s.t > .9) s.etat = 'range'; }
        else if(s.etat === 'refus'){ const u = clamp(s.t / .7, 0, 1); p.x = -u * 2.2; p.y = YB + Math.sin(u * PI) * .8 - u * .5; s.o.rotation.y += dt * 4; if(u >= 1) s.etat = 'range'; }
      }
      for(const s of sacs) if(s.etat === 'range' && !s.garde) jeter(s.o); sacs = sacs.filter(s => s.etat !== 'range');
    },
    _etat:() => ({ sacs:sacs.map(s => ({ coul:s.coul, lourd:s.lourd, type:s.type, z:s.o.position.z, voie:s.voie, etat:s.etat })), voies:voies.map(v => v.id), n }), _aiguiller:aiguiller,
  };
})();

/* =====================================================================================================
   6) LE DÉGIVRAGE : balayer le doigt sur l'avion pour enlever la glace et la neige avant le décollage
   ===================================================================================================== */
JEUX.degivrage = (() => {
  // un vrai avion (celui de l'aéroport) givré : on le débarrasse de sa neige et de sa glace avec la lance de la dégivreuse, puis, certaines fois, on protège les ailes
  let gr = null, avion = null, modele = null, plaques = [], tenu = null, etat = 'vol', phase = 'glace', tEtat = 0, liquide = 100, tAvion = 0, tMax = 40, n = 0, dernierMoteur = -9, ES = .24, hud = null, doigt = null, faisceau = null, ptJet = null, marques = null, voile = null, initial = 0, flocons = null, nacelle = null, gouttes = [], vapeurs = [], tRetombe = 0, retombees = 0, rep = null, FORMES = null, MATS = null;
  const LANCE = [2.55, 2.95, -3.1], COMPS = ['alpair', 'azur', 'soleo', 'boreal', 'vega', 'capella'], ORDRE = ['a320', 'atr72', 'b738', 'e190', 'b789', 'a320', 'a359', 'atr72', 'a388', 'a321', 'b77w'];
  // les repères de l'avion (en mètres du modèle, nez vers +z), d'après la façon dont la scène le construit
  function reperes(type){
    const A = M.AVIONS[type], r = modele.r, lg = A.longueur, env = A.envergure, haute = A.aile === 'haute', gros = A.taille === 'L' || A.taille === 'XL', corde = haute ? lg * .12 : lg * (A.taille === 'S' ? .17 : .2), fleche = haute ? 0 : corde * (gros ? 1.2 : .9), zA = haute ? lg * .02 : lg * .06, yA = haute ? r * .85 : -r * .32, mot = [];
    for(let k = 0; k < (A.moteurs === 'quatre' ? 2 : 1); k++){ const ex = r + env / 2 * (A.moteurs === 'quatre' ? (k ? .62 : .3) : haute ? .22 : .3); if(A.moteurs === 'helices') mot.push({ x:ex, y:yA - r * .15, z:zA + corde / 2 + corde * .42, r:r * .62, l:corde * 1.35 }); else { const re = r * (A.gros ? .55 : .42), xl = clamp((ex - r * .6) / (env / 2 - r * .6), 0, 1), zB = zA + corde / 2 - fleche * xl, pieds = r * 1.35 + (A.taille === 'S' ? .5 : A.taille === 'M' ? .6 : .75); mot.push({ x:ex, y:Math.max(yA - r * .08 - re * 1.05 - .15, -pieds + re + 1), z:zB + re * .6, r:re * 1.25, l:re * 4.2 }); } }
    return { r, lg, env, corde, fleche, zA, yA, mot, haute };
  }
  // dans quelle zone se trouve ce point de l'avion (en repère du modèle) ?
  function zoneDe(p){ for(const m of rep.mot) if(Math.abs(Math.abs(p.x) - m.x) < m.r * 1.15 && Math.abs(p.z - m.z) < m.l * .55 && p.y < m.y + m.r * 1.1) return 'moteur'; if(p.z > rep.lg * .38 && p.y > rep.r * .05) return 'vitre'; return 'ok'; }
  function construire(){
    gr = new T3.Group();
    // le tarmac enneigé : des dalles, des congères, les lignes jaunes, les traces de pneus
    const t = motif('neige', 1024, 1024, (g, W) => { g.fillStyle = '#AEB9C6'; g.fillRect(0, 0, W, W); g.strokeStyle = 'rgba(96,110,130,.4)'; g.lineWidth = 3; for(let i = 0; i <= 8; i++){ g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, W); g.moveTo(0, i * 128); g.lineTo(W, i * 128); g.stroke(); } for(let i = 0; i < 46; i++){ const x = Math.random() * W, y = Math.random() * W, r = 40 + Math.random() * 120, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(255,255,255,.75)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.strokeStyle = 'rgba(150,160,175,.35)'; g.lineWidth = 9; for(const y of [430, 470]){ g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y - 30, 700, y + 30, W, y); g.stroke(); } });
    const s = new T3.Mesh(new T3.PlaneGeometry(44, 44), new T3.MeshLambertMaterial({ map:t })); s.rotation.x = -PI / 2; s.receiveShadow = true; gr.add(s);
    const P = [bo(30, .012, .1, 0, .003, -3.6, 0xEBC254, { b:.001 }), bo(30, .012, .1, 0, .003, 3.7, 0xEBC254, { b:.001 })], tas = (x, z, r) => P.push(sp(r, x, 0, z, 0xFBFDFF, [1.5, .42, 1], { n:16 }), sp(r * .6, x + r * 1.1, 0, z + .2, 0xF2F7FB, [1.4, .4, 1], { n:14 })), sapin = (x, z, e) => { P.push(cy(.1 * e, .5 * e, x, 0, z, 0x8A6648)); [[.72, .1, 0], [.56, .55, .06], [.38, 1, .1]].forEach(([r, y, d]) => P.push({ f:'cone', d:[r * e, .85 * e, 12], p:[x, (y + .75) * e, z], c:0x5E8F78 }, { f:'cone', d:[r * .78 * e, .5 * e, 12], p:[x, (y + .97) * e, z], c:0xF8FBFD })); };
    for(const [x, z, r] of [[-7, -5.6, .9], [-3.4, -5.9, .7], [.4, -6, .8], [8.2, -6, 1.2], [-7.4, 6.2, 1], [4.6, 6.6, .9], [-1.5, 7.2, .7], [9, 1, 1]]) tas(x, z, r); for(const [x, z, e] of [[-8.6, -6.8, 1.3], [-7.2, -7.6, 1], [-9.6, -5, 1.1], [9.6, -5.2, 1.2], [10.6, -6.6, 1.4], [8.6, -9.4, 1.2]]) sapin(x, z, e);
    // le hangar au fond, son toit blanc, son enseigne
    P.push(bo(13, 2.9, 3, 0, 0, -9, 0xE8E3DA, { b:.1 }), { f:'voute', d:[6.6, 3.2, 1.3], p:[0, 2.85, -9], c:0xFBFDFF }, ...[-4.2, -1.4, 1.4, 4.2].map(x => bo(2.4, 2, .1, x, 0, -7.48, 0xA9BBCB, { b:.03 })), ...[-4.2, -1.4, 1.4, 4.2].flatMap(x => [0, 1, 2].map(k => bo(2.36, .04, .03, x, .5 + k * .5, -7.42, 0x93A7B9, { b:.005 }))), bo(13.2, .2, .3, 0, 2.7, -7.5, 0x5C93C4, { b:.05 }));
    // la dégivreuse : cabine jaune, cuve, bras articulé, nacelle rouge d'où part la lance
    const X = 4.1, dz = -3.2, roue = (x, z) => P.push({ f:'cyl', d:[.36, .36, .28, 20], p:[x, .36, z + dz], r:[0, 0, PI / 2], c:0x3A4150 }, { f:'cyl', d:[.18, .18, .3, 14], p:[x, .36, z + dz], r:[0, 0, PI / 2], c:0xC9D1DA }), c0 = P.length; P.push(bo(1.5, .22, 4.4, X, .38, -3.4 + dz, 0x59616F, { b:.05 }), bo(1.5, 1.2, 1.25, X, .5, -1.5 + dz, 0xF2B94A, { b:.2 }), bo(1.3, .5, .06, X, 1.02, -.89 + dz, 0x5E7C99, { b:.02 }), bo(1.52, .4, .5, X, 1.06, -1.42 + dz, 0x5E7C99, { b:.04 }), bo(1.46, .14, .12, X, .48, -.87 + dz, 0xFBF9F4, { b:.04 }), ...[-.48, .48].map(d => sp(.1, X + d, .76, -.87 + dz, 0xFFF3CF, [1, 1, .45])), { g:GENS.tuyau([[X, 1.2, -2.6 + dz, .5], [X, 1.22, -3.5 + dz, .58], [X, 1.2, -5.2 + dz, .5]], 22, 14), c:0xF08F4A }, ...[-3, -3.9, -4.8].map(z => ({ g:GENS.anneau(.575, .035, 28, 7), p:[X, 1.215, z + dz], c:0xFBF9F4 })), cy(.24, .5, X, 1.62, -2.7 + dz, 0x59616F), bo(.24, .1, .14, X, 1.7, -1.5 + dz, 0xEB8A3A, { b:.04 })); for(const z of [-1.5, -4, -4.9]) for(const d of [-.68, .68]) roue(X + d, z); void c0;
    P.push(tube([[X, 2.1, -2.7 + dz, .14], [X - .1, 3.5, -2 + dz, .13], [X - .5, 3.75, -.9 + dz, .11], [LANCE[0] + .25, LANCE[1] + .1, LANCE[2] - .1, .1]], 0xF2B94A, 11, 18)); gr.add(bloc(P));
    nacelle = new T3.Group(); nacelle.position.set(...LANCE); nacelle.add(bloc([bo(.62, .5, .62, .12, -.42, 0, 0xE0675A, { b:.1 }), bo(.66, .07, .66, .12, .04, 0, 0xFBF9F4, { b:.03 }), tube([[.05, .1, 0, .05], [-.2, .06, 0, .045], [-.5, -.04, 0, .032]], 0x59616F, 9, 8)])); gr.add(nacelle); const op = personne(gr, agent('piste', { corps:'h', coupe:'court' }), LANCE[0] + .15, LANCE[2], -PI / 2); op.scale.setScalar(.42); op.position.y = LANCE[1] - .38;
    for(const [x, z, c] of [[-5.2, 3.2, 2.4], [-4.7, 3.5, 3.4]]){ const p = personne(gr, agent('piste', {}), x, z, c, { role:'agent' }); p.scale.setScalar(.5); }
    const e = toile(1024, 150); e.g.fillStyle = '#5C93C4'; e.g.fillRect(0, 0, 1024, 150); ecrit(e.g, '❄️ Aire de dégivrage', 512, 80, 88, '#FFFFFF', 900, 'center', 960); const m = plan(4.4, .645, e.tex); m.position.set(0, 2.45, -7.32); gr.add(m); gr.add(bloc([bo(4.6, .8, .1, 0, 2.05, -7.4, 0x5C93C4, { b:.03 })]));
    // le jet, la vapeur, les flocons
    faisceau = new T3.Mesh(new T3.CylinderGeometry(.17, .035, 1, 14, 1, true), new T3.MeshBasicMaterial({ color:0xBFEAFF, transparent:true, opacity:.55, depthWrite:false, side:T3.DoubleSide })); faisceau.visible = false; gr.add(faisceau);
    const f = toile(64, 64), d = f.g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,.9)'); d.addColorStop(1, 'rgba(255,255,255,0)'); f.g.fillStyle = d; f.g.fillRect(0, 0, 64, 64); for(let i = 0; i < 16; i++){ const q = new T3.Sprite(new T3.SpriteMaterial({ map:f.tex, transparent:true, opacity:0, depthWrite:false })); q.visible = false; gr.add(q); vapeurs.push({ q, t:9 }); } const gG = new T3.SphereGeometry(.05, 7, 5), gM = new T3.MeshBasicMaterial({ color:0xAEE2FA }); for(let i = 0; i < 26; i++){ const q = new T3.Mesh(gG, gM); q.visible = false; gr.add(q); gouttes.push({ q, t:9, v:new T3.Vector3() }); }
    const N = 420, pos = new Float32Array(N * 3); for(let i = 0; i < N; i++){ pos[i * 3] = hasard(-13, 13); pos[i * 3 + 1] = hasard(0, 9); pos[i * 3 + 2] = hasard(-11, 9); } const gF = new T3.BufferGeometry(); gF.setAttribute('position', new T3.BufferAttribute(pos, 3)); flocons = new T3.Points(gF, new T3.PointsMaterial({ map:f.tex, size:.2, transparent:true, opacity:.95, depthWrite:false })); flocons.frustumCulled = false; gr.add(flocons);
    // les formes : de la neige molle, de la glace en éclats, le film de protection
    const bosse = (k, g) => { const p = g.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = 1 + .16 * Math.sin(a * 3 + k) + .1 * Math.sin(a * 5 + k * 2); p.setXYZ(i, x * r, y * (1 + .18 * Math.sin(x * 4 + k) * Math.cos(z * 3)), z * r); } g.computeVertexNormals(); return g; }; FORMES = { neige:[0, 1.7, 3.1].map(k => bosse(k, new T3.SphereGeometry(1, 20, 12))), glace:[0, 2].map(k => bosse(k, new T3.IcosahedronGeometry(1, 1))), film:[0, 2.2].map(k => bosse(k, new T3.SphereGeometry(1, 20, 8))) };
    MATS = { neige:new T3.MeshLambertMaterial({ color:0xFFFFFF, emissive:0x3E5876 }), glace:new T3.MeshLambertMaterial({ color:0x9ED4F0, emissive:0x2F6F96, flatShading:true, transparent:true, opacity:.9 }), film:new T3.MeshLambertMaterial({ color:0x7ED07C, emissive:0x2E6B34, transparent:true, opacity:.75 }), vide:new T3.MeshBasicMaterial({ color:0x4FB65A, transparent:true, opacity:.28, depthWrite:false }) }; scene.add(gr);
  }
  // l'interface de ce jeu : les jauges (liquide, temps, glace) et le doigt qui montre quoi faire
  function creerHud(){
    if(hud) return; hud = document.createElement('div'); hud.className = 'mJauges'; hud.innerHTML = `<div class="mJ"><span>💧 Liquide</span><i><b data-k="liq"></b></i><em data-k="liqT"></em></div><div class="mJ"><span>⏱ Créneau</span><i><b data-k="tps"></b></i><em data-k="tpsT"></em></div><div class="mJ"><span data-k="glaN">🧊 Glace</span><i><b data-k="gla"></b></i><em data-k="glaT"></em></div>`; ui.el.append(hud); doigt = document.createElement('div'); doigt.className = 'mDoigt'; doigt.textContent = '👆'; ui.el.append(doigt);
  }
  const Qh = k => hud.querySelector(`[data-k="${k}"]`), barre = (k, v, txt, coul) => { const b = Qh(k), t = Qh(k + 'T'); b.style.width = Math.round(clamp(v, 0, 1) * 100) + '%'; b.style.background = coul; t.textContent = txt; };
  // poser des plaques sur la peau de l'avion : on tire des rayons sur le modèle
  function semer(nb, sorte, ecart, ou){
    const R = rep, ray = new T3.Raycaster(), orig = new T3.Vector3(), dir = new T3.Vector3(), up = new T3.Vector3(0, 1, 0), out = [], k = 38 / R.lg; let faits = 0;
    for(let essai = 0; essai < 1400 && faits < nb; essai++){
      const u = ou === 'ailes' ? .5 : Math.random(); let po, di = [0, -1, 0];
      if(u < .3) po = [hasard(-R.r * .55, R.r * .55), R.r * 4, hasard(-R.lg * .32, R.lg * .34)]; else if(u < .78){ const x = hasard(R.r * .9, R.env / 2 * .9) * (Math.random() < .5 ? 1 : -1), zc = R.zA + R.corde * (R.haute ? .32 : .5) - R.fleche * Math.abs(x) / (R.env / 2); po = [x, R.r * 4, zc + hasard(-R.corde * .3, R.corde * .3)]; }
      else if(u < .87) po = [hasard(R.r * .5, R.env * .16) * (Math.random() < .5 ? 1 : -1), R.r * 6, -R.lg / 2 + R.corde * .65 + hasard(-1, 1)]; else { po = [-R.r * 4, hasard(R.r * .8, R.r * 2.6), hasard(-R.lg * .46, -R.lg * .25)]; di = [1, 0, 0]; }
      orig.set(...po).applyMatrix4(avion.matrixWorld); dir.set(...di).transformDirection(avion.matrixWorld); ray.set(orig, dir); const h = ray.intersectObject(modele.corps, false)[0]; if(!h) continue; const lp = avion.worldToLocal(h.point.clone()); if(zoneDe(lp) !== 'ok' || plaques.some(q => !q.propre && q.m.position.distanceTo(lp) < ecart / k)) continue;
      // la plaque doit se voir (et se toucher) depuis la caméra, sans frôler une zone rouge
      if(h.face.normal.clone().transformDirection(avion.matrixWorld).dot(cam.position.clone().sub(h.point).normalize()) < .32) continue; const pe = projeter(h.point); let vue = true; for(const [a, c] of [[0, 0], [11, 0], [-11, 0], [0, 11], [0, -11]]){ const t = rayon(pe[0] + a, pe[1] + c).intersectObject(modele.corps, false)[0]; if(!t){ if(!a && !c) vue = false; continue; } const q = avion.worldToLocal(t.point.clone()); if(zoneDe(q) !== 'ok' || (!a && !c && q.distanceTo(lp) > 1.2 / k)){ vue = false; break; } } if(!vue) continue;
      const s = typeof sorte === 'function' ? sorte() : sorte, r = hasard(1.15, 1.95) / k, m = new T3.Mesh(piocher(FORMES[s]), s === 'film' ? MATS.vide : MATS[s]), nrm = h.face.normal.clone().normalize(); m.castShadow = s === 'neige'; m.quaternion.setFromUnitVectors(up, nrm); m.rotateY(hasard(0, 6)); const ep = s === 'neige' ? .34 : s === 'glace' ? .2 : .06; m.scale.set(r * 1.2, r * ep, r * 1.2); m.position.copy(lp).addScaledVector(nrm, .06 / k); avion.add(m); plaques.push({ m, r, sorte:s, vie:s === 'glace' ? .42 : .04, propre:false, t:0, base:m.scale.clone() }); faits++;
    }
    return faits;
  }
  function jetAvion(){
    if(avion){ avion.traverse(o => { if(o.geometry && o.userData.jetable) o.geometry.dispose(); }); gr.remove(avion); avion = null; } plaques = []; const type = ORDRE[n % ORDRE.length]; modele = K.avion(type, piocher(COMPS), piocher(['base', 'bande', 'ventre'])); rep = reperes(type); ES = 9.1 / Math.max(rep.lg, rep.env * .98); avion = new T3.Group(); avion.add(modele.g); gr.add(avion); avion.scale.setScalar(ES); avion.rotation.y = PI / 2; avion.position.set(0, modele.md.pieds * ES, 0); avion.updateMatrixWorld(true);   // le nez vers la droite (+x), les roues au sol
    // les zones interdites : des coques rouges translucides sur les moteurs et le poste de pilotage, avec leur étiquette
    marques = new T3.Group(); const rouge = () => new T3.MeshBasicMaterial({ color:0xE8503F, transparent:true, opacity:.36, depthWrite:false }), coque = (g, x, y, z) => { const m = new T3.Mesh(g, rouge()); m.userData.jetable = true; m.position.set(x, y, z); marques.add(m); return m; }, k = 38 / rep.lg, panneau = (t, x, y, z) => { const e = etiquette(t, '#FFFFFF', '#D2483C', 300); e.scale.set(.94 / ES * .24, .25 / ES * .24, 1); e.position.set(x, y, z); marques.add(e); };
    for(const q of rep.mot) for(const s of [1, -1]){ coque(new T3.CylinderGeometry(q.r * 1.12, q.r * 1.04, q.l, 20), s * q.x, q.y, q.z).rotation.x = PI / 2; if(q === rep.mot[0]) panneau('⛔ MOTEUR', s * q.x, q.y - q.r * 1.6, q.z + q.l * .6); }
    coque(new T3.SphereGeometry(1, 18, 12), 0, rep.r * .42, rep.lg * .44).scale.set(rep.r * 1.02, rep.r * .62, rep.lg * .062); panneau('⛔ COCKPIT', 0, rep.r * 2.1, rep.lg * .44); avion.add(marques); void k;
    // la neige et la glace, puis un voile de givre qui s'éclaircit à mesure qu'on nettoie
    const dur = clamp(n * .1, 0, .5); initial = semer(Math.min(36, 15 + n * 3), () => Math.random() < dur ? 'glace' : 'neige', 2.2); if(!initial) initial = 1;
    voile = new T3.Mesh(modele.corps.geometry, new T3.MeshBasicMaterial({ color:0xE6F2FF, transparent:true, opacity:.4, depthWrite:false })); voile.scale.setScalar(1.01); avion.add(voile); avion.position.x = -15; etat = 'entree'; phase = 'glace'; tEtat = 0; liquide = 100; tAvion = 0; tRetombe = 0; retombees = 0; tMax = Math.max(26, 46 - n * 2); Qh('glaN').textContent = '🧊 Glace'; barre('liq', 1, '100 %', '#6CC3EA'); barre('tps', 1, `${Math.ceil(tMax)} s`, '#EBC254'); barre('gla', 1, `${initial} / ${initial}`, '#D5EBFF'); faisceau.material.color.setHex(0xBFEAFF);
  }
  const souffle = p => { const v = vapeurs.find(x => x.t > .9); if(v){ v.t = 0; v.p = p.clone(); v.d = hasard(-.3, .3); } const g = gouttes.find(x => x.t > .5); if(g){ g.t = 0; g.q.position.copy(p); g.v.set(hasard(-1.2, 1.2), hasard(1, 2.6), hasard(-1.2, 1.2)); } };
  function arroser(dt){
    ptJet = null; if(!tenu || etat !== 'vol') return; const r = rayon(tenu.x, tenu.y); let h = r.intersectObject(modele.corps, false)[0];
    // le doigt juste à côté du bord : on vise la plaque la plus proche
    if(!h){ let bd = 30; for(const q of plaques){ if(q.propre) continue; const w = q.m.getWorldPosition(new T3.Vector3()), e = projeter(w), d = Math.hypot(e[0] - tenu.x, e[1] - tenu.y); if(d < bd){ bd = d; h = { point:w }; } } }
    if(!h){ const s = r.ray.intersectPlane(new T3.Plane(new T3.Vector3(0, 1, 0), -.1), new T3.Vector3()); ptJet = s || r.ray.at(30, new T3.Vector3()); liquide = Math.max(0, liquide - 7 * dt); vide(); return; }
    const pt = h.point, zone = zoneDe(avion.worldToLocal(pt.clone())); ptJet = pt;
    if(zone !== 'ok'){ if(tAvion - dernierMoteur > 1.6){ dernierMoteur = tAvion; faute(zone === 'moteur' ? 'Pas sur le moteur ! Le liquide chaud l\'abîme.' : 'Pas sur le cockpit : tu aveugles le pilote !'); } return; }
    // le jet agit autour du point touché ; la glace bleue demande d'insister un peu
    let touche = false; const local = avion.worldToLocal(pt.clone()), k = 38 / rep.lg; for(const q of plaques){ if(q.propre || q.m.position.distanceTo(local) > 1.9 / k + q.r * .7) continue; touche = true; q.vie -= dt; if(q.vie > 0){ q.m.position.x += hasard(-.03, .03); continue; } q.propre = true; q.t = 0; J.score += q.sorte === 'glace' ? 18 : q.sorte === 'film' ? 8 : 12; if(q.sorte === 'film') q.m.material = MATS.film; majHaut(); }
    liquide = Math.max(0, liquide - (touche ? 3 : 6.5) * dt); if(Math.random() < dt * 34) souffle(pt); vide();
  }
  function vide(){ if(liquide <= 0 && !J.fini){ liquide = 0; tenu = null; faute(phase === 'film' ? 'Plus de liquide : les ailes ne sont pas protégées !' : 'Plus de liquide : l\'avion repart givré. Arrose seulement la glace !'); if(!J.fini) suite(); } }
  function suite(){ etat = 'sortie'; tEtat = 0; }
  // une fois l'avion propre : un bonus, ou bien (un avion sur deux) le film vert qui protège les ailes
  function propre(){
    if(phase === 'glace' && n >= 2 && n % 2 === 0){ phase = 'film'; for(const q of plaques) avion.remove(q.m); plaques = []; initial = semer(10, 'film', 3.4, 'ailes') || 1; liquide = Math.min(100, liquide + 35); tMax += 14; faisceau.material.color.setHex(0x8EDB8A); Qh('glaN').textContent = '🟢 Protection'; dire('🟢 Avion propre ! Passe maintenant le produit vert sur les ailes.', 'ok', 3.2); consigne('Peins les zones vertes des ailes pour les protéger'); return; }
    const rapide = Math.round(clamp((tMax - tAvion) / tMax, 0, 1) * 80), eco = Math.round(liquide * .6), plus = phase === 'film' ? 40 : 0; bon(100 + rapide + eco + plus, `Avion prêt ! Rapidité +${rapide}, liquide +${eco}${plus ? ', ailes protégées +40' : ''}.`); n++; suite(); tenu = null;
  }
  return {
    ico:'🧊', titre:'Dégivrage des avions', get gr(){ return gr; },
    regles:`<p>Il a neigé : l'avion est couvert de <b>neige</b> (blanche) et de <b>glace</b> (bleue). Tu pilotes la lance de la dégivreuse jaune pour le nettoyer avant son décollage.</p><ul><li>👆 <b>Appuie et glisse</b> ton doigt sur la neige : la lance arrose là où tu touches. La glace bleue demande d'insister un peu.</li><li>⛔ <b>Zones rouges = interdites</b> : les moteurs et le cockpit (une vie perdue si tu les arroses).</li><li>🟢 Parfois, il faut ensuite passer le <b>produit vert</b> sur les ailes pour les protéger.</li><li>💧 <b>Liquide</b> : il baisse dès que tu arroses, plus vite à côté. À sec, l'avion repart givré.</li><li>⏱ <b>Créneau</b> : l'avion doit décoller à l'heure. Rapide et économe = plus belle prime.</li></ul>`,
    camera:asp => asp < .9 ? recul([0, .6, -1.1], [-.1, 1.0, 1], 26, asp, 10.6, 9) : recul([.8, .5, -1.4], [-.1, 1.0, 1], 26, asp, 12, 9.8),
    montrer(){ if(!gr) construire(); gr.visible = true; eclairer(0, .5, -1, 9, [-.5, 1, .45], .5); creerHud(); hud.hidden = !J; if(!avion) { n = 0; jetAvion(); avion.position.x = 0; } },
    cacher(){ if(gr) gr.visible = false; if(hud) hud.hidden = true; if(doigt) doigt.hidden = true; },
    debut(){ n = 0; tenu = null; dernierMoteur = -9; creerHud(); hud.hidden = false; jetAvion(); boutons([]); consigne('Glisse sur la neige et la glace · jamais sur le rouge'); if(doigt){ doigt.hidden = false; doigt.style.opacity = 1; } },
    appui(sx, sy){ tenu = { x:sx, y:sy }; if(doigt) doigt.style.opacity = 0; }, glisser(sx, sy){ if(tenu){ tenu.x = sx; tenu.y = sy; } }, lacher(){ tenu = null; },
    anime(dt){ const p = flocons.geometry.attributes.position; for(let i = 0; i < p.count; i++){ let y = p.getY(i) - dt * (1 + (i % 5) * .22), x = p.getX(i) + dt * (.5 + .3 * Math.sin(i + y)); if(y < 0) y = 9; if(x > 13) x = -13; p.setXYZ(i, x, y, p.getZ(i)); } p.needsUpdate = true; },
    maj(dt){
      tEtat += dt;
      if(etat === 'entree'){ avion.position.x = lerp(-15, 0, lisse(clamp(tEtat / 1.6, 0, 1))); if(tEtat > 1.6) etat = 'vol'; }
      else if(etat === 'vol'){
        tAvion += dt; arroser(dt); const restantes = plaques.filter(q => !q.propre).length;
        barre('liq', liquide / 100, `${Math.round(liquide)} %`, liquide < 25 ? '#E8604F' : '#6CC3EA'); barre('tps', 1 - tAvion / tMax, `${Math.max(0, Math.ceil(tMax - tAvion))} s`, tMax - tAvion < 8 ? '#E8604F' : '#EBC254'); barre('gla', phase === 'film' ? 1 - restantes / initial : restantes / initial, `${phase === 'film' ? initial - restantes : restantes} / ${initial}`, phase === 'film' ? '#7ED07C' : '#D5EBFF'); if(voile) voile.material.opacity = phase === 'film' ? 0 : .4 * clamp(restantes / initial, 0, 1);
        // la neige qui retombe, à partir du quatrième avion
        if(etat === 'vol' && phase === 'glace' && n >= 3 && retombees < 4 && restantes > 2){ tRetombe += dt; if(tRetombe > 6.5){ tRetombe = 0; if(semer(1, 'neige', 2)){ retombees++; const q = plaques[plaques.length - 1]; q.nait = 0; dire('❄️ La neige retombe !', 'info', 1.4); } } }
        if(etat === 'vol' && !J.fini){ if(!restantes) propre(); else if(tAvion > tMax){ faute('Créneau manqué : l\'avion repart avec de la glace !'); if(!J.fini) suite(); } }
      }
      else if(etat === 'sortie'){ avion.position.x = lerp(0, 15, lisse(clamp(tEtat / 1.3, 0, 1))); if(tEtat > 1.3 && !J.fini){ jetAvion(); consigne(`Avion ${n + 1} · glisse sur la neige · jamais sur le rouge`); } }
      // le jet : de la lance jusqu'au point arrosé ; la nacelle tourne avec
      if(ptJet && tenu && etat === 'vol'){ const cap = Math.atan2(-(ptJet.z - LANCE[2]), ptJet.x - LANCE[0]) + PI; nacelle.rotation.y += Math.atan2(Math.sin(cap - nacelle.rotation.y), Math.cos(cap - nacelle.rotation.y)) * Math.min(1, dt * 10); const a = new T3.Vector3(-.5, -.04, 0).applyAxisAngle(new T3.Vector3(0, 1, 0), nacelle.rotation.y).add(nacelle.position), d = ptJet.clone().sub(a), l = d.length(); faisceau.visible = true; faisceau.position.copy(a).addScaledVector(d, .5); faisceau.scale.set(1 + .12 * Math.sin(tEtat * 40), l, 1 + .12 * Math.cos(tEtat * 37)); faisceau.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), d.normalize()); } else faisceau.visible = false;
      // le petit doigt qui montre où glisser, au début
      if(doigt && !doigt.hidden && etat === 'vol'){ const q = plaques.find(x => !x.propre); if(q){ const sc = projeter(q.m.getWorldPosition(new T3.Vector3())); doigt.style.left = sc[0] + 'px'; doigt.style.top = sc[1] + 'px'; } }
      for(const q of plaques){ if(q.nait != null && q.nait < 1 && !q.propre){ q.nait = Math.min(1, q.nait + dt * 1.5); q.m.scale.copy(q.base).multiplyScalar(lisse(q.nait)); } if(q.propre && q.t < 1){ q.t = Math.min(1, q.t + dt * 4); if(q.sorte !== 'film') q.m.scale.copy(q.base).multiplyScalar(Math.max(.001, 1 - q.t)); else q.m.scale.copy(q.base).multiplyScalar(1 + .25 * Math.sin(q.t * PI)); } }
      for(const v of vapeurs){ v.t += dt * 1.1; v.q.visible = v.t < 1; if(v.t < 1){ v.q.position.copy(v.p); v.q.position.y += v.t * 1.1; v.q.position.x += v.d * v.t; v.q.scale.setScalar(.35 + v.t * 1.1); v.q.material.opacity = .5 * (1 - v.t); } } for(const g of gouttes){ g.t += dt; g.q.visible = g.t < .5; if(g.t < .5){ g.v.y -= 7 * dt; g.q.position.addScaledVector(g.v, dt); } }
    },
    _essai:() => plaques.map(q => { const w = q.m.getWorldPosition(new T3.Vector3()), p = projeter(w), h = rayon(p[0], p[1]).intersectObject(modele.corps, false)[0]; if(!h) return 'rien'; const l = avion.worldToLocal(h.point.clone()); return zoneDe(l) + ' ' + q.m.position.distanceTo(l).toFixed(2) + ' ' + q.m.position.toArray().map(v => v.toFixed(1)); }), _etat:() => ({ etat, phase, n, liquide, restantes:plaques.filter(q => !q.propre).length, plaques:plaques.filter(q => !q.propre).map(q => q.m.getWorldPosition(new T3.Vector3()).toArray()) }),
  };
})();
const projeter = v => { const w = v.clone().project(cam); return [(w.x + 1) / 2 * L, (1 - w.y) / 2 * H]; };

/* ---------- Ouvrir, fermer, la boucle, les touches ---------- */
let enCours = null;
function ouvrirJeu(type, fin){
  if(!JEUX[type]) return false;
  K = window.ESCALE_3D.kit(); if(!K) return false;
  T3 = K.T3; GENS = K.GENS; if(!OB) OB = window.ESCALE_OBJETS(K);
  if(!scene){ scene = new T3.Scene(); scene.background = new T3.Color(0xE9E4DA); cam = new T3.PerspectiveCamera(28, 1, .5, 160); }
  creerUi();
  quitter = fin; actif = true; ui.el.hidden = false; taille(K.L, K.H);
  choix = POSTES_DEPART.includes(type);
  changer(type);
  if(choix) choisirPoste(); else accueillir(type);
  return true;
}
function fermer(){
  if(!actif) return;
  actif = false; ui.el.hidden = true; ui.carte.hidden = true; bulle(null);
  if(J && !J.fini && J.total > 0){ J.fini = true; noter(); primer(); }
  J = null;
  for(const k in JEUX) JEUX[k].cacher();
  const f = quitter; quitter = null; if(f) f();
}
function taille(w, h){ L = w; H = h; if(cam){ cam.aspect = w / h; cam.updateProjectionMatrix(); } }
// la caméra glisse doucement vers le cadrage voulu (il change pendant la fouille de la valise)
function cadrer(k){
  const c = JEUX[enCours].camera(L / H);
  if(!camPos.p){ camPos.p = new T3.Vector3(); camPos.l = new T3.Vector3(); k = 1; }
  camPos.p.lerp(new T3.Vector3(...c.p), k); camPos.l.lerp(new T3.Vector3(...c.l), k); camPos.fov = lerp(camPos.fov, c.fov, k);
  cam.position.copy(camPos.p); cam.lookAt(camPos.l); if(Math.abs(cam.fov - camPos.fov) > .01){ cam.fov = camPos.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
}
function maj(dt){
  if(!actif) return;
  cadrer(1 - Math.exp(-dt * 5)); const G = JEUX[enCours];
  if(J && !J.fini){
    J.temps = Math.max(0, J.temps - dt); J.t += dt;
    if(Math.floor(J.temps) !== Math.floor(J.temps + dt)) majHaut();
    G.maj(dt);
    if(J && J.temps <= 0) finir('Fin du service : c\'est l\'heure de la relève.');
  }
  if(G.gr) vivre(G.gr, dt); if(G.anime) G.anime(dt); majBulle(dt);
  if(tMsg > 0){ tMsg -= dt; if(tMsg <= 0) ui.msg.className = 'mMsg'; }
  majDocs(dt);
  K.R.shadowMap.autoUpdate = false; K.R.shadowMap.needsUpdate = true; K.R.render(scene, cam);
}
function toucher(sx, sy){
  if(!actif || !J || J.fini) return;
  const r = rayon(sx, sy), vis = cliquables.filter(o => { for(let p = o; p; p = p.parent) if(!p.visible) return false; return true; }), grand = docs.find(d => d.cible && d.m.visible);
  // un document ouvert en grand passe devant tout le reste
  const hit = (grand && r.intersectObject(grand.m, false)[0]) || r.intersectObjects(vis, false)[0];
  if(hit && hit.object.userData.clic){ hit.object.userData.clic(hit); return; }
  fermerDocs();
}
// le doigt qui reste appuyé et glisse (le dégivrage) : le jeu en cours reçoit la position
function appui(sx, sy){ const g = JEUX[enCours]; if(actif && J && !J.fini && g && g.appui) g.appui(sx, sy); }
function glisser(sx, sy){ const g = JEUX[enCours]; if(actif && J && !J.fini && g && g.glisser) g.glisser(sx, sy); }
function lacher(){ const g = JEUX[enCours]; if(actif && g && g.lacher) g.lacher(); }
function rayon(sx, sy){ const r = new T3.Raycaster(); r.setFromCamera(new T3.Vector2(sx / L * 2 - 1, -(sy / H) * 2 + 1), cam); return r; }
return { ouvrir:ouvrirJeu, fermer, maj, toucher, appui, glisser, lacher, set surFin(f){ surFin = f; }, taille, JEUX, _projeter:(x, y, z) => projeter(new T3.Vector3(x, y, z)), get actif(){ return actif; }, get etat(){ return J; }, _jeu:t => JEUX[t]._etat() };
})();
