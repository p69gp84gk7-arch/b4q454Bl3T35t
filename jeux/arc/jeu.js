/* Flèche d'or : le jeu de tir à l'arc (règles, commandes, vol des flèches, points, menus).
   La scène 3D est dans arc/scene.js (window.ARC_3D). Le dessin 2D par-dessus (#cv) montre l'arc, le viseur, le vent et les textes.
   Repère : l'archer en (0, sol, 0), il tire vers -Z ; x vers la droite, y vers le haut. Un vent positif pousse vers la droite. */
(function(){
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lire = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(k)); return v ?? d; }catch(e){ return d; } };
const ecrire = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);
const virg = (n, k = 1) => n.toFixed(k).replace('.', ',');
const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const jour = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const gauss = () => { let u = 0, v = 0; while(!u) u = Math.random(); while(!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const S3 = window.ARC_3D, G = 9.81;

/* ---------- Les arcs, les concours, les parcours ---------- */
// v : vitesse de la flèche (m/s), trem : tremblement, prec : dispersion (rad), zoom : grossissement du viseur, etoiles : pour le débloquer
const ARCS = {
  droit:{ n:'Arc droit', ico:'🪵', v:48, trem:1.35, prec:.0011, zoom:1, etoiles:0, c:'#9A6232', c2:'#5E3A1C', d:'En bois : des flèches lentes, il tremble un peu.' },
  classique:{ n:'Arc classique', ico:'🏹', v:62, trem:1, prec:.0007, zoom:1.25, etoiles:5, c:'#1F5FAE', c2:'#1B2A40', d:'Stabilisateur et viseur : plus rapide, plus stable.' },
  poulies:{ n:'Arc à poulies', ico:'🎯', v:88, trem:.62, prec:.0004, zoom:1.6, etoiles:12, c:'#4A505C', c2:'#1B1E24', d:'Le plus précis : flèches très rapides, viseur à loupe.' },
};
// le concours : 3 volées de 3 flèches ; D : diamètre de la face (m) ; vent : de … à … m/s
const CONCOURS = [
  { d:18, D:.4, vent:[0, 1.5] }, { d:30, D:.8, vent:[.3, 3] }, { d:50, D:1.22, vent:[1, 4.5] }, { d:70, D:1.22, vent:[2, 6] },
];
const SEUILS = [55, 72, 84];
const PARCOURS = [
  { id:'marmottes', n:'Le Bois des Marmottes', ico:'🐿️', c:'#5E9A44', d:'8 animaux de 10 à 28 m, sur un terrain doux', postes:8, dmin:10, dmax:28, pente:.12, vent:[0, 1.5], seed:11,
    animaux:['marmotte', 'lapin', 'renard', 'chamois', 'sanglier', 'renard', 'marmotte', 'chamois'] },
  { id:'chamois', n:'La Crête des Chamois', ico:'🐐', c:'#8D7D68', d:'10 animaux de 18 à 48 m, en montée et en descente', postes:10, dmin:18, dmax:48, pente:.38, vent:[.5, 3.5], seed:23,
    animaux:['chamois', 'bouquetin', 'cerf', 'ours', 'sanglier', 'renard', 'marmotte', 'bouquetin', 'cerf', 'chamois'] },
];
const MOBILES = { duree:60, seuils:[150, 300, 450] };
const nbEtoiles = (v, s) => v >= s[2] ? 3 : v >= s[1] ? 2 : v >= s[0] ? 1 : 0;
function defiDuJour(){
  const d = new Date(), seed = d.getFullYear() * 1000 + Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), R = alea(seed * 7 + 1);
  const choix = [20, 25, 30, 35, 40, 45, 50, 55, 60], dist = [];
  while(dist.length < 3){ const x = choix[Math.floor(R() * choix.length)]; if(!dist.includes(x)) dist.push(x); }
  dist.sort((a, b) => a - b);
  return { id:'defi-' + jour(), n:'Défi du jour', date:d.toLocaleDateString('fr-FR', { weekday:'long', day:'numeric', month:'long' }),
    volees:dist.map(x => ({ d:x, D:x < 30 ? .6 : x < 50 ? .8 : 1.22, vent:(R() < .5 ? -1 : 1) * Math.round(R() * 45) / 10 })) };
}

/* ---------- Les records ---------- */
let rec = lire('arc-records', {});
const normRec = () => { rec.concours = rec.concours || {}; rec.parcours = rec.parcours || {}; rec.mobiles = rec.mobiles || { score:0, etoiles:0, parties:0 }; rec.parties = rec.parties || 0; rec.fleches = rec.fleches || 0; rec.dix = rec.dix || 0; rec.x = rec.x || 0; };
normRec();
const etoilesTot = () => Object.values(rec.concours).reduce((s, r) => s + (r.etoiles || 0), 0) + Object.values(rec.parcours).reduce((s, r) => s + (r.etoiles || 0), 0) + (rec.mobiles.etoiles || 0);
let arcId = ARCS[rec.arc] && etoilesTot() >= ARCS[rec.arc].etoiles ? rec.arc : 'droit';

/* ---------- Le gyroscope : tourner ou pencher l'appareil affine la visée quand l'arc est bandé ----------
   On additionne la vitesse de rotation (devicemotion, en degrés par seconde) : autour de l'axe « haut » de l'écran pour la gauche
   et la droite, autour de l'axe « droite » de l'écran pour la hauteur ; l'appareil peut être tenu en hauteur ou en largeur. */
let gyro = lire('arc-gyro', false), gyroVu = false;
function surMouvement(e){
  const r = e.rotationRate; if(!r || r.beta == null) return;
  gyroVu = true;
  if(!gyro || !P || P.phase !== 'bande' || P.pause) return;
  const dt = clamp((e.interval > 1 ? e.interval / 1000 : e.interval) || .016, .001, .1), ang = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
  let lacet, tangage;                         // en degrés par seconde : tourner à gauche, lever
  if(ang === 90){ lacet = r.beta; tangage = -r.gamma; }
  else if(ang === -90 || ang === 270){ lacet = -r.beta; tangage = r.gamma; }
  else { lacet = r.gamma; tangage = r.beta; }
  const mort = v => Math.abs(v) < .4 ? 0 : v, k = Math.PI / 180 * .7 * dt;   // un peu moins que le vrai mouvement, pour être précis
  P.yaw -= mort(lacet) * k; P.pitch = clamp(P.pitch + mort(tangage) * k, -.6, .8);
}
async function activerGyro(){
  try{
    if(window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function'){
      const r = await DeviceMotionEvent.requestPermission();
      if(r !== 'granted'){ alert('Sans l\'accès aux mouvements, le gyroscope ne peut pas servir à viser.'); return false; }
    }
  }catch(e){}
  if(!window.DeviceMotionEvent){ alert('Cet appareil n\'a pas de gyroscope.'); return false; }
  addEventListener('devicemotion', surMouvement);
  setTimeout(() => { if(gyro && !gyroVu) $('gyroTxt').textContent = 'Aucun mouvement reçu : cet appareil n\'a peut-être pas de gyroscope.'; }, 1500);
  return true;
}
if(gyro) addEventListener('devicemotion', surMouvement);       // (sur iPhone, il faudra redemander l'accès d'un toucher sur le bouton)

/* ---------- Le son ---------- */
let son = lire('arc-son', true);
const S = AltSons.creer({ actif:() => son, espace:'foret', volume:.9 }), audio = () => S.reveil();
const sons = {
  // la corde claque, les branches vibrent, l'air est chassé
  corde:() => { S.note(98, { i:'corde', d:.5, vol:.5, brillance:.9, echo:.5 }); S.note(147, { i:'corde', d:.28, vol:.2, brillance:1 }); S.frappe('bois', { vol:.45, h:.62, force:.7 }); S.souffle({ d:.1, f1:2600, f2:600, vol:.4, q:.8, a:.004 }); },
  sifflet:() => S.souffle({ d:.55, f1:2700, f2:850, q:5, vol:.6, a:.05, echo:.4 }),
  cible:() => { S.frappe('paille', { vol:.75, force:.75, echo:.45 }); S.frappe('bois', { vol:.2, h:1.5, quand:.012, force:.6 }); for(let i = 0; i < 4; i++) S.note(190 - i * 9, { i:'sinus', d:.05, vol:.1 - i * .02, quand:.03 + i * .035 }); },     // le tube tremble dans la paille
  bete:() => { S.frappe('cuir', { vol:.6, force:.6, h:1.2, echo:.4 }); S.frappe('paille', { vol:.35, force:.4 }); },
  sol:() => { S.frappe('terre', { vol:.6, force:.5, echo:.35 }); S.souffle({ d:.3, f1:3200, f2:1500, vol:.12, bruit:'rose', a:.01 }); },
  ballon:() => { S.souffle({ d:.07, f1:5200, f2:700, type:'lowpass', q:.7, vol:.95, a:.001, echo:.7 }); S.note(320, { i:'sinus', d:.06, glisse:-200, vol:.4 }); S.souffle({ d:.24, f1:1400, f2:2600, vol:.1, a:.02 }); },
  plateau:() => { S.frappe('ceramique', { vol:.75, force:.95, echo:.55 }); for(let i = 0; i < 7; i++) S.frappe('ceramique', { vol:.22, quand:S.alea(.05, .5), h:S.alea(1.1, 1.9), force:S.alea(.3, .8), pan:S.alea(-.6, .6) }); },
  dix:() => S.suite([1046.5, 1318.5, 1568], { i:'cloche', d:.9, vol:.26, pas:.07, large:.5, echo:.5 }),
  pret:() => { S.frappe('clic', { vol:.35, force:.7 }); S.note(330, { i:'corde', d:.12, vol:.12 }); },
  tendre:() => { for(let i = 0; i < 5; i++) S.frappe('bois', { vol:.09, h:S.alea(.5, .8), force:.25, quand:i * .09 + S.alea(0, .03), echo:.1 }); S.souffle({ d:.45, f1:240, f2:520, q:5, vol:.4, bruit:'rose', a:.1 }); },
  annonce:() => S.suite([392, 523.25, 659.25], { i:'marimba', d:.5, vol:.3, pas:.09 }),
  fin:n => { S.suite([523.25, 659.25, 784, 1046.5].slice(0, 2 + n), { i:'cloche', d:1.2, vol:.28, pas:.13, large:.6, echo:.6 }); if(n > 1) S.applaudir({ d:2.4, vol:.22, quand:.4 }); },
};
// l'air du dehors : le vent de la partie, et un oiseau de temps en temps
const airVent = S.boucle('vent'), airFeuilles = S.boucle('frottement'); let prochainOiseau = 3;
function ambiance(dt){ const v = Math.abs(P.vent || 0); airVent.regler({ vol:.16 + Math.min(.4, v * .06), f:330 + v * 45, t:.6 }); airFeuilles.regler({ vol:.012 + Math.min(.05, v * .008), f:3600, t:.8 }); if((prochainOiseau -= dt) < 0){ prochainOiseau = 2.5 + Math.random() * 7; S.oiseau({ vol:.05 }); } }
function dire(txt){ if(!son || !window.speechSynthesis) return; try{ const u = new SpeechSynthesisUtterance(txt); u.lang = 'fr-FR'; u.rate = 1.1; speechSynthesis.cancel(); speechSynthesis.speak(u); }catch(e){} }

/* ---------- La partie ---------- */
let P = null, raf = 0, dernierLancement = null, annonceT = 0;
const elev = (d, v) => .5 * Math.asin(clamp(G * d / (v * v), 0, 1));       // l'angle pour toucher à d mètres (même hauteur)
function annoncer(txt, sous = '', duree = 1.4){ $('annonce').innerHTML = esc(txt) + (sous ? `<small>${esc(sous)}</small>` : ''); $('annonce').style.opacity = 1; annonceT = duree; }
const texte = (txt, c = '#1D2A20', gros = false) => P.textes.push({ txt, c, gros, vie:1.4 });
const tirerVent = ([a, b]) => (Math.random() < .5 ? -1 : 1) * Math.round((a + Math.random() * (b - a)) * 10) / 10;

function lancer(mode, cfg, etape = null){
  dernierLancement = [mode, cfg, etape];
  const A = ARCS[arcId];
  P = { mode, cfg, etape, A, arc:arcId, score:0, phase:'pret', t:0, yaw:0, pitch:0, tension:0, plein:false, tPlein:0, vols:[], fleche:0, volee:0, scores:[], textes:[],
    fin:false, pause:false, dernier:performance.now(), tirs:0, dix:0, nx:0, serie:0, combo:1, ph:[0, 1, 2, 3, 4].map(() => Math.random() * 6.28), aide:true };
  ['eMenu', 'eAide', 'eFin', 'ePause', 'eVolee'].forEach(id => $(id).hidden = true);
  $('hud').hidden = false;
  audio(); sons.annonce();
  if(!S3 || !S3.init($('cv3d'))){ alert('La 3D ne marche pas sur cet appareil : le tir à l\'arc ne peut pas s\'afficher.'); quitter(); return; }
  S3.taille(W, Hh);
  if(mode === 'concours'){ P.nV = 3; P.nF = 3; nouvelleVolee(); annoncer(`${cfg.libre ? 'Entraînement' : 'Concours'} ${cfg.d} m`, '3 volées de 3 flèches', 1.8); }
  else if(mode === 'defi'){ P.nV = 3; P.nF = 3; nouvelleVolee(); annoncer('Défi du jour', cfg.volees.map(v => v.d + ' m').join(' · '), 1.8); }
  else if(mode === 'parcours'){ P.postes = postesParcours(cfg); P.nV = P.postes.length; P.nF = 2; nouveauPoste(); annoncer(cfg.n, `${cfg.postes} animaux, distances inconnues`, 1.8); }
  else { P.temps = MOBILES.duree; P.mob = []; P.tMob = 0; P.prochainPlateau = 2.5; P.nV = 1; const i = S3.stand(); P.oeil = i.oeil; P.vent = tirerVent([0, 2]); P.glissante = { g:S3.mobile('glissante'), type:'glissante' }; P.mob.push(P.glissante); viserVers(0, P.oeil, -20); annoncer('Cibles mobiles', '60 secondes !', 1.6); }
  majHud();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(boucle);
}
// la direction de visée vers un point ; « a peu près » : l'arc se lève un peu à côté, il faut ramener le viseur sur la cible
function viserVers(x, y, z, apeupres = 0){
  const hd = Math.hypot(x, z), a = Math.random() * 6.283, r = apeupres * (.6 + Math.random() * .4) / hd;
  P.yaw = Math.atan2(x, -z) + Math.cos(a) * r; P.pitch = Math.atan2(y - P.oeil, hd) + Math.sin(a) * r;
}
const leverArc = () => P.mode === 'parcours' ? viserVers(P.animal.x, P.animal.by, P.animal.z, P.animal.A.L * 1.3) : P.mode !== 'mobiles' && viserVers(P.cible.x, P.cible.y, P.cible.z, P.cible.D);
function nouvelleVolee(){
  const V = P.mode === 'defi' ? P.cfg.volees[P.volee] : P.cfg;
  if(P.mode === 'defi' || P.volee === 0){ const i = S3.pasDeTir(V.d, V.D); P.cible = i.cible; P.oeil = i.oeil; }
  S3.effacerFleches(); P.vols = [];
  P.dist = V.d; P.D = V.D; P.fleche = 0; P.impacts = [];
  P.vent = P.mode === 'defi' ? V.vent : tirerVent(V.vent);
  leverArc();
  P.phase = 'pret';
  if(P.volee) annoncer(`Volée ${P.volee + 1}`, `${P.dist} m · vent ${virg(Math.abs(P.vent))} m/s`, 1.4);
}
// les postes d'un parcours : distance, pente, animal, côté, vent (toujours les mêmes pour un parcours)
function postesParcours(def){
  const R = alea(def.seed), l = [];
  for(let k = 0; k < def.postes; k++) l.push({ d:Math.round(def.dmin + R() * (def.dmax - def.dmin)), pente:(R() * 2 - 1) * def.pente, animal:def.animaux[k % def.animaux.length], dx:Math.round((R() - .5) * 80) / 10, sens:R() < .5 ? -1 : 1,
    vent:(R() < .5 ? -1 : 1) * Math.round((def.vent[0] + R() * (def.vent[1] - def.vent[0])) * 10) / 10, seed:def.seed * 100 + k });
  return l;
}
function nouveauPoste(){
  const c = P.postes[P.volee], i = S3.poste(c); P.vols = [];
  P.animal = i.animal; P.oeil = i.oeil; P.vent = c.vent; P.fleche = 0; P.posteScore = 0; P.dist = c.d;
  leverArc();
  P.phase = 'pret';
  if(P.volee) annoncer(`Poste ${P.volee + 1}`, `${P.animal.n} · distance ?`, 1.4);
}
// le viseur est réglé pour cette distance (concours) ou pour 20 m (parcours et cibles mobiles, avec des repères)
const reglage = () => P.mode === 'concours' || P.mode === 'defi' ? P.dist : 20;

/* ---------- Bander, viser, tirer ---------- */
let doigt = null;
function commencer(x, y, id){
  if(!P || P.pause || P.fin || P.phase !== 'pret') return false;
  doigt = { id, x0:x, y0:y, x, y }; P.phase = 'bande'; P.tension = 0; P.plein = false; P.tPlein = 0; P.aide = false;
  return true;
}
const TIRAGE = () => Math.max(60, Hh * .1);     // tirer le doigt de 10 % de l'écran vers le bas bande l'arc
function bouger(x, y){
  if(!doigt || !P || P.phase !== 'bande') return;
  const dx = x - doigt.x, dy = y - doigt.y; doigt.x = x; doigt.y = y;
  // le doigt vise tout de suite de gauche à droite (une hauteur d'écran = tout le champ de vue) ;
  // vers le bas, il bande d'abord l'arc, puis, une fois bandé, il vise aussi en hauteur
  const k = (cam.fov * Math.PI / 180) / Hh * .9;
  P.yaw += dx * k;
  if(!P.plein){
    P.tension = clamp(Math.max(P.tension, (y - doigt.y0) / TIRAGE()), 0, 1);
    if(P.tension >= 1){ P.plein = true; P.tPlein = 0; sons.pret(); if(navigator.vibrate) navigator.vibrate(12); }
  } else P.pitch = clamp(P.pitch - dy * k, -.6, .8);
}
function lacher(){
  if(!P || P.phase !== 'bande'){ doigt = null; return; }
  doigt = null;
  if(P.tension < .2){ P.phase = 'pret'; P.tension = 0; P.tendu = false; return; }       // pas assez bandé : on rabaisse l'arc
  tirer();
}
// le tremblement : de petites oscillations, la respiration, et la fatigue au-delà de 4 s bandé
function tremble(){
  if(!P || P.phase !== 'bande') return [0, 0];
  const t = P.t, ph = P.ph, a = .0011 * P.A.trem * (P.plein ? 1 + Math.max(0, P.tPlein - 4) * .45 : .5);
  return [a * (Math.sin(t * 1.9 + ph[0]) * .55 + Math.sin(t * 3.7 + ph[1]) * .3 + Math.sin(t * 8.3 + ph[2]) * .15),
          a * (Math.sin(t * 1.3 + ph[3]) * .5 + Math.sin(t * 4.1 + ph[4]) * .3 + Math.sin(t * .45) * .6)];
}
function tirer(){
  const [wx, wy] = tremble(), A = P.A, fort = P.plein ? 1 : .35 + .65 * P.tension;
  const yaw = P.yaw + wx + gauss() * A.prec, pitch = P.pitch + wy + gauss() * A.prec + elev(reglage(), A.v);
  const v = A.v * fort, dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const vol = { p:[dir[0] * .3, P.oeil - .05 + dir[1] * .3, dir[2] * .3], v:dir.map(c => c * v), t:0, mesh:S3.fleche(P.mode === 'parcours' ? 0x2E8B57 : 0xFF6A2B) };
  S3.placer(vol.mesh, vol.p, dir);
  P.vols.push(vol); P.tirs++;
  P.tension = 0; P.plein = false; P.tendu = false;
  sons.corde(); setTimeout(sons.sifflet, 60);
  if(P.mode === 'mobiles') P.phase = 'pret';                 // on peut déjà bander la suivante
  else { P.phase = 'vol'; P.ralenti = false; }
}

/* ---------- Le vol des flèches ---------- */
function volerFleches(dt){
  for(const f of P.vols){
    if(f.fini) continue;
    const pas = 1 / 240;
    for(let s = dt; s > 1e-6 && !f.fini; s -= pas){
      const h = Math.min(pas, s), a = f.p.slice();
      f.v[0] += .12 * (P.vent - f.v[0]) * h; f.v[1] -= G * h;
      f.p[0] += f.v[0] * h; f.p[1] += f.v[1] * h; f.p[2] += f.v[2] * h; f.t += h;
      const r = toucher(f, a, f.p);
      if(r){ f.fini = true; f.res = r; arrivee(f, r); break; }
      if(f.p[1] < S3.sol(f.p[0], f.p[2])){ f.fini = true; f.res = { type:'sol', pt:f.p.slice() }; arrivee(f, f.res); break; }
      if(f.t > 6 || f.p[2] < -600){ f.fini = true; f.res = { type:'perdu' }; arrivee(f, f.res); break; }
    }
    if(!f.fini || (f.res && f.res.type !== 'perdu')){ const l = Math.hypot(...f.v); S3.placer(f.mesh, f.res && f.res.pt ? f.res.pt : f.p, f.v.map(c => c / l)); }
  }
  // (cibles mobiles : une flèche arrivée disparaît après un moment)
  if(P.mode === 'mobiles') P.vols = P.vols.filter(f => { if(!f.fini) return true; f.vie = (f.vie ?? 1.2) - dt; if(f.vie > 0) return true; S3.retirer(f.mesh); return false; });
}
// le segment a → b de la flèche touche-t-il quelque chose ?
function toucher(f, a, b){
  const plan = z => a[2] > z && b[2] <= z ? (a[2] - z) / (a[2] - b[2]) : -1;
  const lerp = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  if(P.mode === 'concours' || P.mode === 'defi'){
    const c = P.cible, u = plan(c.z); if(u < 0) return null;
    const pt = lerp(u), dx = pt[0] - c.x, dy = pt[1] - c.y, B = Math.max(1.3, c.D + .3);
    if(Math.abs(dx) > B / 2 || Math.abs(dy) > B / 2) return null;
    const r = Math.max(0, Math.hypot(dx, dy) - .003), anneau = r <= c.D / 2 ? 10 - Math.floor(r / (c.D / 20)) : 0;
    return { type:'cible', pt, pts:Math.max(0, anneau), x:r <= c.D / 40, dx, dy };
  }
  if(P.mode === 'parcours'){
    const an = P.animal, u = plan(an.z); if(u < 0) return null;
    const pt = lerp(u), V = an.vital, rv = Math.hypot(pt[0] - V.x, pt[1] - V.y), C = an.corps, T = an.tete;
    let zone = 0;
    if(rv <= V.r10) zone = 10; else if(rv <= V.r8) zone = 8;
    else if(((pt[0] - C.x) / C.rx) ** 2 + ((pt[1] - C.y) / C.ry) ** 2 <= 1 || Math.hypot(pt[0] - T.x, pt[1] - T.y) <= T.r) zone = 5;
    if(!zone) return null;
    return { type:'animal', pt, zone };
  }
  // cibles mobiles : les boules (ballons, plateaux), puis la cible qui glisse
  for(const m of P.mob){
    if(m.touche) continue;
    const o = m.g.position;
    if(m.type === 'glissante'){
      const u = plan(o.z + .101); if(u < 0) continue;
      const pt = lerp(u), dx = pt[0] - o.x, dy = pt[1] - o.y;
      if(Math.abs(dx) > .375 || Math.abs(dy) > .375) continue;
      const r = Math.hypot(dx, dy), anneau = r <= .3 ? 10 - Math.floor(r / .03) : 0;
      return { type:'mobile', m, pt, pts:anneau * 2, anneau };
    }
    const R = m.type === 'ballon' ? .34 : .17;
    // la distance du centre au segment
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ao = [o.x - a[0], o.y - a[1], o.z - a[2]], l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    const u = clamp((ao[0] * ab[0] + ao[1] * ab[1] + ao[2] * ab[2]) / l2, 0, 1), q = [a[0] + ab[0] * u, a[1] + ab[1] * u, a[2] + ab[2] * u];
    if(Math.hypot(q[0] - o.x, q[1] - o.y, q[2] - o.z) < R) return { type:'mobile', m, pt:q, pts:m.type === 'ballon' ? 10 : 30 };
  }
  return null;
}
// la flèche est arrivée : les points, le son, la vue de l'impact
function arrivee(f, r){
  if(P.mode === 'mobiles'){
    if(r.type === 'mobile' && (r.pts > 0)){
      P.serie++; P.combo = Math.min(3, 1 + .5 * (P.serie - 1));
      const pts = Math.round(r.pts * P.combo); P.score += pts;
      texte(`+${pts}${P.combo > 1 ? ' ×' + virg(P.combo, 1).replace(',0', '') : ''}`, '#B9780A', true);
      if(r.m.type === 'glissante'){ sons.cible(); if(r.anneau === 10){ sons.dix(); P.dix++; } f.colle = r.m; f.dx = r.pt[0] - r.m.g.position.x; f.dy = r.pt[1] - r.m.g.position.y; }
      else { r.m.touche = true; (r.m.type === 'ballon' ? sons.ballon : sons.plateau)(); S3.retirer(r.m.g); S3.retirer(f.mesh); }
    } else { P.serie = 0; P.combo = 1; if(r.type === 'sol') sons.sol(); if(r.type === 'mobile') sons.cible(); }
    majHud(); return;
  }
  P.impact = { r, t:0, f };
  P.phase = 'impact';
  if(r.type === 'cible'){
    sons.cible();
    const nom = r.pts ? (r.x ? 'X !' : r.pts + ' !') : 'Butte';
    P.impacts.push(r); P.score += r.pts; P.scores.push(r.pts);
    if(r.pts === 10){ P.dix++; if(r.x) P.nx++; setTimeout(sons.dix, 120); dire(r.x ? 'Dix, en plein centre !' : 'Dix !'); }
    texte(nom, r.pts >= 9 ? '#B9780A' : r.pts ? '#1D2A20' : '#E23B3B', true);
  } else if(r.type === 'animal'){
    sons.bete();
    const pts = P.fleche === 0 ? r.zone : { 10:7, 8:5, 5:3 }[r.zone];
    P.posteScore = pts; P.score += pts; P.touche = true;
    if(r.zone === 10){ P.dix++; setTimeout(sons.dix, 120); dire('Dix !'); }
    texte(r.zone === 10 ? 'Zone vitale ! +' + pts : r.zone === 8 ? 'Dans le cercle ! +' + pts : 'Touché ! +' + pts, r.zone >= 8 ? '#B9780A' : '#1D2A20', true);
  } else {
    if(r.type === 'sol') sons.sol();
    if(P.mode !== 'parcours'){ P.scores.push(0); P.impacts.push({ type:'rate' }); }
    texte('Raté', '#E23B3B', true);
  }
  majHud();
}
// après l'impact : la flèche suivante, le bilan de la volée ou du poste, ou la fin
function suite(){
  const r = P.impact.r;
  P.impact = null;
  if(P.mode === 'parcours'){
    if(r.type === 'animal' || P.fleche >= 1){ bilanPoste(); return; }
    P.fleche++; P.phase = 'pret'; leverArc(); majHud(); return;
  }
  P.fleche++;
  if(P.fleche < P.nF){ P.phase = 'pret'; leverArc(); majHud(); return; }
  bilanVolee();
}
function bilanVolee(){
  P.phase = 'bilan';
  const pts = P.scores.slice(-P.nF), tot = pts.reduce((s, v) => s + v, 0), der = P.volee >= P.nV - 1;
  $('vTitre').textContent = `Volée ${P.volee + 1} : ${tot} points`;
  $('vPts').innerHTML = pts.map(v => `<span style="background:${couleurPts(v)};color:${v >= 3 && v <= 4 ? '#fff' : '#1D2A20'}">${v || 'M'}</span>`).join('');
  $('vTxt').textContent = `${P.dist} m · total ${P.score} points${der ? '' : ` · volée suivante : ${P.mode === 'defi' ? P.cfg.volees[P.volee + 1].d : P.dist} m`}`;
  $('vSuite').textContent = der ? 'Voir le résultat ▶' : 'Volée suivante ▶';
  dessinerMiniCible();
  $('eVolee').hidden = false;
}
function bilanPoste(){
  P.phase = 'bilan';
  const c = P.postes[P.volee], der = P.volee >= P.nV - 1;
  P.scores.push(P.posteScore);
  $('vTitre').textContent = `Poste ${P.volee + 1} : ${P.posteScore ? P.posteScore + ' points' : 'raté'}`;
  $('vPts').innerHTML = `<span style="background:#FFF6DC">${S3.ANIMAUX[c.animal].n}</span><span>${c.d} m</span>`;
  $('vTxt').textContent = `${c.pente > .08 ? 'En montée' : c.pente < -.08 ? 'En descente' : 'À plat'}, l'animal était à ${c.d} m. Total : ${P.score} points.`;
  $('vSuite').textContent = der ? 'Voir le résultat ▶' : 'Poste suivant ▶';
  const x = $('cvVolee').getContext('2d'); x.clearRect(0, 0, 240, 240); x.font = '120px sans-serif'; x.textAlign = 'center'; x.fillText({ marmotte:'🐿️', lapin:'🐇', renard:'🦊', chamois:'🐐', sanglier:'🐗', bouquetin:'🐐', cerf:'🦌', ours:'🐻' }[c.animal] || '🎯', 120, 165);
  $('eVolee').hidden = false;
}
$('vSuite').onclick = () => {
  if(!P) return;
  $('eVolee').hidden = true;
  if(P.volee >= P.nV - 1){ finir(); return; }
  P.volee++;
  if(P.mode === 'parcours') nouveauPoste(); else nouvelleVolee();
  majHud();
};
const couleurPts = v => v >= 9 ? '#FFD534' : v >= 7 ? '#F06A66' : v >= 5 ? '#6FB6EC' : v >= 3 ? '#3A3A40' : v >= 1 ? '#FFFFFF' : '#EDEDED';
function dessinerMiniCible(){
  const x = $('cvVolee').getContext('2d'), r = 112, c = 120;
  x.clearRect(0, 0, 240, 240);
  const coul = ['#FFFFFF', '#FFFFFF', '#1C1C20', '#1C1C20', '#2A9BE0', '#2A9BE0', '#E8322F', '#E8322F', '#FFD534', '#FFD534'];
  for(let k = 0; k < 10; k++){ x.beginPath(); x.arc(c, c, r * (10 - k) / 10, 0, 7); x.fillStyle = coul[k]; x.fill(); x.lineWidth = 1; x.strokeStyle = k === 2 || k === 3 ? '#fff' : '#1C1C20'; x.stroke(); }
  P.impacts.forEach((im, i) => {
    if(im.type === 'rate') return;
    const px = c + im.dx / (P.cible.D / 2) * r, py = c - im.dy / (P.cible.D / 2) * r;
    x.beginPath(); x.arc(clamp(px, 4, 236), clamp(py, 4, 236), 7, 0, 7); x.fillStyle = '#2ECC71'; x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#13233A'; x.stroke();
    x.fillStyle = '#13233A'; x.font = 'bold 11px sans-serif'; x.textAlign = 'center'; x.fillText(i + 1, clamp(px, 4, 236), clamp(py, 4, 236) + 4);
  });
}

/* ---------- Les cibles mobiles ---------- */
const COULEURS_BALLONS = [0xE23B3B, 0x2A7BD6, 0xFFC93C, 0x2E9E5B, 0x8E44AD, 0xFF6A2B];
function majMobiles(dt){
  P.tMob += dt; P.temps -= dt;
  if(P.temps <= 0){ P.temps = 0; finir(); return; }
  const t = P.tMob;
  // la cible glisse, de plus en plus vite
  const gl = P.glissante.g, vitesse = .55 + t * .008;
  P.glissante.ph = (P.glissante.ph || 0) + dt * vitesse;
  gl.position.set(Math.sin(P.glissante.ph) * 9, S3.sol(0, -18) + 1.25, -18);
  for(const f of P.vols) if(f.colle && f.colle === P.glissante){ const l = Math.hypot(...f.v); S3.placer(f.mesh, [gl.position.x + f.dx, gl.position.y + f.dy, gl.position.z + .101], f.v.map(c => c / l)); }
  // des ballons qui montent (trois au plus)
  const ballons = P.mob.filter(m => m.type === 'ballon' && !m.touche);
  if(ballons.length < 3 && Math.random() < dt * 1.2){
    const b = { type:'ballon', g:S3.mobile('ballon', COULEURS_BALLONS[Math.floor(Math.random() * 6)]), x:(Math.random() - .5) * 14, z:-19 - Math.random() * 7, y:0, ph:Math.random() * 6 };
    b.y = S3.sol(b.x, b.z) + .3; P.mob.push(b);
  }
  for(const b of ballons){
    b.y += dt * (.6 + t * .004); b.ph += dt;
    b.g.position.set(b.x + Math.sin(b.ph * 1.3) * .4, b.y, b.z);
    if(b.y > S3.sol(b.x, b.z) + 11){ b.touche = true; S3.retirer(b.g); }
  }
  // des plateaux qui traversent
  P.prochainPlateau -= dt;
  if(P.prochainPlateau <= 0){
    P.prochainPlateau = 3 + Math.random() * 2.5 - Math.min(1.5, t * .02);
    const s = Math.random() < .5 ? -1 : 1, z = -22 - Math.random() * 6;
    P.mob.push({ type:'plateau', g:S3.mobile('plateau'), s, z, u:0, duree:3.4 - Math.min(1, t * .012), haut:4 + Math.random() * 3, base:S3.sol(0, z) + 1 });
  }
  for(const p of P.mob.filter(m => m.type === 'plateau' && !m.touche)){
    p.u += dt / p.duree;
    if(p.u >= 1){ p.touche = true; S3.retirer(p.g); continue; }
    p.g.position.set(-p.s * 16 + p.s * 32 * p.u, p.base + p.haut * 4 * p.u * (1 - p.u), p.z);
    p.g.rotation.y += dt * 12;
  }
  P.mob = P.mob.filter(m => !m.touche || m.type === 'glissante');
}

/* ---------- Chaque image ---------- */
function boucle(now){
  if(!P) return;
  const dt = Math.min(.05, (now - P.dernier) / 1000); P.dernier = now;
  if(!P.pause && !P.fin) maj(dt);
  dessiner(dt);
  raf = requestAnimationFrame(boucle);
}
const cam = { fov:50 };
function maj(dt){
  P.t += dt; ambiance(dt);
  if(P.phase === 'bande'){
    if(!P.tendu){ P.tendu = true; sons.tendre(); }
    if(clavier.espace && !P.plein){ P.tension = Math.min(1, P.tension + dt / .7); if(P.tension >= 1){ P.plein = true; P.tPlein = 0; sons.pret(); } }
    if(P.plein){
      P.tPlein += dt;
      const k = (cam.fov * Math.PI / 180) * .35 * dt;
      if(clavier.gauche) P.yaw -= k; if(clavier.droite) P.yaw += k; if(clavier.haut) P.pitch += k; if(clavier.bas) P.pitch -= k;
    }
  }
  // le vol : au ralenti en approchant de la cible
  if(P.vols.length){
    let v = dt;
    if(P.phase === 'vol'){
      const f = P.vols[P.vols.length - 1], zc = P.mode === 'parcours' ? P.animal.z : P.cible.z;
      v = dt * (f.p[2] - zc < 7 ? .3 : .8);
      if(P.passer){ v = 3; P.passer = false; }
    }
    volerFleches(v);
  }
  if(P.phase === 'impact'){ P.impact.t += dt; if(P.impact.t > (P.impact.r.type === 'perdu' ? .6 : 1.6)) suite(); }
  if(P.mode === 'mobiles' && !P.fin) majMobiles(dt);
  P.textes = P.textes.filter(e => (e.vie -= dt) > 0);
  if(annonceT > 0){ annonceT -= dt; if(annonceT <= 0) $('annonce').style.opacity = 0; }
  if(P.mode === 'mobiles'){ P.hudT = (P.hudT || 0) - dt; if(P.hudT <= 0){ P.hudT = .2; majHud(); } }
}
// la caméra : l'œil de l'archer (zoom quand l'arc est bandé), la flèche en vol, ou l'impact
function fovVisee(){
  const z = P.A.zoom;
  let hf;
  if(P.mode === 'concours' || P.mode === 'defi') hf = 2 * Math.atan(P.cible.D / (.42 * z) / 2 / P.dist);
  else if(P.mode === 'parcours') hf = 2 * Math.atan(.1 / z);
  else hf = 2 * Math.atan(.16 / z);
  return 2 * Math.atan(Math.tan(hf / 2) * Hh / W) * 180 / Math.PI;
}
function camera(){
  if(P.phase === 'vol'){
    const f = P.vols[P.vols.length - 1], l = Math.hypot(...f.v), d = f.v.map(c => c / l);
    S3.regarder([f.p[0] - d[0] * 1.5, f.p[1] - d[1] * 1.5 + .3, f.p[2] - d[2] * 1.5], [f.p[0] + d[0] * 4, f.p[1] + d[1] * 4, f.p[2] + d[2] * 4], cam.fov = 45);
    return;
  }
  if(P.phase === 'impact' && P.impact.r.type !== 'perdu'){
    const r = P.impact.r, pt = r.pt || P.impact.f.p;
    if(r.type === 'cible'){ const c = P.cible, k = Math.max(1.4, c.D * 2.6); S3.regarder([c.x + .25 * k / 1.4, c.y + .15, c.z + k], [c.x, c.y, c.z], cam.fov = 40); }
    else if(r.type === 'animal'){ const a = P.animal, k = 2.2 + a.A.L * 1.6; S3.regarder([a.x + .6, a.by + .5, a.z + k], [a.x, a.by, a.z], cam.fov = 40); }
    else S3.regarder([pt[0] + 1.4, pt[1] + 1.3, pt[2] + 2.6], pt, cam.fov = 45);
    return;
  }
  const [wx, wy] = tremble(), yaw = P.yaw + wx, pitch = P.pitch + wy;
  const zoom = P.phase === 'bande' ? Math.min(1, P.tension * 1.15) : 0, e = zoom * zoom * (3 - 2 * zoom);
  cam.fov = 50 + (fovVisee() - 50) * e;
  const o = [0, P.oeil, 0];
  S3.regarder(o, [Math.sin(yaw) * Math.cos(pitch) * 100, P.oeil + Math.sin(pitch) * 100, -Math.cos(yaw) * Math.cos(pitch) * 100], cam.fov);
}

/* ---------- Le dessin par-dessus : l'arc, le viseur, le vent, les textes ---------- */
const cv = $('cv'), g = cv.getContext('2d');
let W = 0, Hh = 0, DPR = 1;
let hautStatut = 0;
function taille(){ hautStatut = (document.querySelector('.barre-statut') || {}).offsetHeight || 0; DPR = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth || innerWidth; Hh = cv.clientHeight || innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(Hh * DPR); if(S3 && S3.ok) S3.taille(W, Hh); }
addEventListener('resize', taille); if(window.visualViewport) visualViewport.addEventListener('resize', taille); taille();
if(!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h){ this.rect(x, y, w, h); };
function dessiner(dt){
  camera();
  S3.rendu(dt, P.vent);
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, Hh);
  const visee = P.phase === 'pret' || P.phase === 'bande';
  if(visee) dessinerArc();
  dessinerVent();
  // les textes au milieu de l'écran
  g.textAlign = 'center'; g.lineJoin = 'round';
  P.textes.forEach((e, i) => {
    const y = Hh * .36 - (1.4 - e.vie) * 30 - (P.textes.length - 1 - i) * 40;
    g.globalAlpha = Math.min(1, e.vie * 2); g.font = `400 ${e.gros ? 54 : 30}px "Bebas Neue", sans-serif`;
    g.lineWidth = 7; g.strokeStyle = '#fff'; g.strokeText(e.txt, W / 2, y); g.fillStyle = e.c; g.fillText(e.txt, W / 2, y);
  });
  g.globalAlpha = 1;
  if(P.phase === 'vol'){ g.font = '700 13px "Bricolage Grotesque", sans-serif'; g.fillStyle = 'rgba(29,42,32,.7)'; g.fillText('touche l\'écran pour passer', W / 2, Hh - 40); }
}
function dessinerArc(){
  const A = P.A, cx = W / 2, cy = Hh / 2, t = P.phase === 'bande' ? P.tension : 0, m = Math.min(W, Hh);
  // le viseur : un point (arc droit), un anneau et sa fibre (classique), une loupe (à poulies)
  g.save(); g.lineCap = 'round';
  if(arcId === 'poulies'){
    const r = m * .17;
    g.strokeStyle = 'rgba(20,24,30,.85)'; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r - 6, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(20,24,30,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - r + 6, cy); g.lineTo(cx - 10, cy); g.moveTo(cx + 10, cy); g.lineTo(cx + r - 6, cy); g.moveTo(cx, cy - r + 6); g.lineTo(cx, cy - 10); g.moveTo(cx, cy + 10); g.lineTo(cx, cy + r - 6); g.stroke();
    g.fillStyle = '#FF2D2D'; g.beginPath(); g.arc(cx, cy, 3.2, 0, 7); g.fill();
  } else if(arcId === 'classique'){
    g.strokeStyle = 'rgba(20,24,30,.85)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 15, 0, 7); g.stroke();
    if(t < .7){ g.strokeStyle = 'rgba(20,24,30,.85)'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 15, cy); g.lineTo(cx - W * .2, cy + 4); g.stroke(); }
    g.fillStyle = '#7CFF4F'; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill(); g.strokeStyle = '#13233A'; g.lineWidth = 1; g.stroke();
  } else {
    g.strokeStyle = 'rgba(20,24,30,.8)'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(cx - 20, cy); g.lineTo(cx - 12, cy); g.moveTo(cx + 12, cy); g.lineTo(cx + 20, cy); g.moveTo(cx, cy - 20); g.lineTo(cx, cy - 12); g.moveTo(cx, cy + 12); g.lineTo(cx, cy + 20); g.stroke();
    g.fillStyle = '#FFD534'; g.beginPath(); g.arc(cx, cy, 2.5, 0, 7); g.fill();
  }
  // les repères de distance (parcours et cibles mobiles : le viseur est réglé à 20 m)
  if((P.mode === 'parcours' || P.mode === 'mobiles') && P.phase === 'bande' && P.tension > .85){
    const f = Math.tan(cam.fov * Math.PI / 360), e0 = elev(20, A.v);
    g.font = '700 11px "Bricolage Grotesque", sans-serif'; g.textAlign = 'left';
    for(let d = 10; d <= 50; d += 5){
      if(d === 20) continue;
      const y = cy + Math.tan(elev(d, A.v) - e0) / f * Hh / 2; if(Math.abs(y - cy) > Hh * .42) continue;
      const l = d % 10 ? 7 : 12;
      g.strokeStyle = 'rgba(20,24,30,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - l, y); g.lineTo(cx + l, y); g.stroke();
      g.fillStyle = d % 10 ? '#FFFFFF' : '#FFD534'; g.beginPath(); g.arc(cx, y, 2, 0, 7); g.fill();
      if(!(d % 10) || P.mode === 'parcours'){ g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeText(d + ' m', cx + l + 4, y + 4); g.fillStyle = '#13233A'; g.fillText(d + ' m', cx + l + 4, y + 4); }
    }
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeText('20 m', cx + 24, cy - 6); g.fillStyle = '#13233A'; g.fillText('20 m', cx + 24, cy - 6);
  }
  // l'arc : la poignée à gauche du viseur, les branches qui partent hors de l'écran, la corde tirée vers soi ;
  // en le bandant, on le lève devant soi : il sort de l'écran et il ne reste que le viseur
  const sortie = t * t * (3 - 2 * t);
  g.translate(-sortie * W * .75, sortie * Hh * .55);
  const bx = cx - W * .2, hb = Hh * .62, tir = t * W * .32;
  const haut = [bx - W * .07 + t * W * .02, cy - hb], bas = [bx - W * .07 + t * W * .02, cy + hb];
  dessinerBranches(A, bx, cy, haut, bas, t, hb);
  // la corde et la flèche
  const n = [bx + 6 + tir, cy + t * Hh * .04];
  for(const [c, l, dx] of [['rgba(20,24,30,.35)', 2.6, 1.6], ['rgba(247,242,228,.97)', 1.9, 0]]){ g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(haut[0] + dx, haut[1]); g.lineTo(n[0] + dx, n[1]); g.lineTo(bas[0] + dx, bas[1]); g.stroke(); }
  g.strokeStyle = A.c2; g.lineWidth = 3.4; g.beginPath(); g.moveTo(n[0] - tir * .02, n[1] - 13); g.lineTo(...n); g.lineTo(n[0] - tir * .02, n[1] + 13); g.stroke();       // le tranche-fil
  if(t > .02){
    const pointe = [bx - 10, cy - 2];
    g.strokeStyle = '#2A2E36'; g.lineWidth = 5; g.beginPath(); g.moveTo(...n); g.lineTo(...pointe); g.stroke();
    g.fillStyle = '#C9CFD8'; g.beginPath(); g.moveTo(pointe[0] - 12, pointe[1]); g.lineTo(pointe[0] + 2, pointe[1] - 5); g.lineTo(pointe[0] + 2, pointe[1] + 5); g.fill();
    g.fillStyle = '#FF6A2B'; g.beginPath(); g.moveTo(n[0], n[1]); g.lineTo(n[0] - 26, n[1] - 9); g.lineTo(n[0] - 18, n[1]); g.lineTo(n[0] - 26, n[1] + 9); g.fill();
  }
  g.restore();
  // la jauge pour bander, ou l'aide
  if(P.phase === 'bande' && !P.plein && doigt){
    const L = TIRAGE();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(doigt.x0, doigt.y0); g.lineTo(doigt.x0, doigt.y0 + L); g.stroke();
    g.strokeStyle = '#E8A817'; g.lineWidth = 6; g.beginPath(); g.moveTo(doigt.x0, doigt.y0); g.lineTo(doigt.x0, doigt.y0 + L * P.tension); g.stroke();
    g.font = '700 14px "Bricolage Grotesque", sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText('tire vers le bas', doigt.x0, doigt.y0 - 14); g.fillStyle = '#1D2A20'; g.fillText('tire vers le bas', doigt.x0, doigt.y0 - 14);
  }
  g.textAlign = 'center'; g.font = '800 15px "Bricolage Grotesque", sans-serif';
  const msg = P.phase === 'pret' ? (P.aide ? 'Pose le doigt et tire vers le bas pour bander l\'arc' : '') : P.plein ? (P.tPlein > 4 ? 'Tu fatigues… lâche !' : P.tPlein < 2.5 ? 'Glisse le doigt pour viser, lève-le pour tirer' : '') : '';
  if(msg){ const w = g.measureText(msg).width + 24; g.fillStyle = P.tPlein > 4 && P.plein ? 'rgba(226,59,59,.92)' : 'rgba(255,255,255,.9)'; g.beginPath(); g.roundRect(W / 2 - w / 2, Hh - 92, w, 32, 16); g.fill(); g.fillStyle = P.tPlein > 4 && P.plein ? '#fff' : '#1D2A20'; g.fillText(msg, W / 2, Hh - 71); }
}
// l'arc : deux branches qui s'affinent vers le bout, avec leur tranche sombre et un reflet ; puis la poignée et la main
const teinter = (h, k) => { const v = parseInt(h.slice(1), 16), f = c => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)); return `rgb(${f(v >> 16)},${f(v >> 8 & 255)},${f(v & 255)})`; };
function dessinerBranches(A, bx, cy, haut, bas, t, hb){
  const N = 26, passe = (dl, coul, dx) => { g.strokeStyle = coul; g.lineCap = 'round'; for(const [p, s] of [[haut, -1], [bas, 1]]){ const c = [bx + W * .06 - t * W * .03, cy + s * hb * .45], d = [bx, cy + s * 40]; let av = null; for(let k = 0; k <= N; k++){ const u = k / N, q = [(1 - u) * (1 - u) * d[0] + 2 * u * (1 - u) * c[0] + u * u * p[0] + dx, (1 - u) * (1 - u) * d[1] + 2 * u * (1 - u) * c[1] + u * u * p[1]]; if(av){ g.lineWidth = Math.max(1, (17 - 8.5 * u) * dl); g.beginPath(); g.moveTo(...av); g.lineTo(...q); g.stroke(); } av = q; } } };
  g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 9; g.shadowOffsetX = 5; g.shadowOffsetY = 4; passe(1, teinter(A.c2, -.25), 0); g.restore();
  passe(.78, A.c, 0); passe(.42, teinter(A.c, .16), -1.5); passe(.12, teinter(A.c, .55), -3.4);
  if(arcId === 'droit'){ // les veines du bois
    g.globalAlpha = .35; passe(.05, teinter(A.c2, -.1), 1.8); passe(.05, teinter(A.c2, -.1), 4); g.globalAlpha = 1; }
  // les embouts, ou les poulies
  for(const [p, s] of [[haut, 1], [bas, -1]]) if(arcId === 'poulies'){ const x = p[0] + 8, y = p[1] + s * 30; for(const [r, c] of [[17, '#0E1014'], [15, '#2A2F38'], [11, '#8E97A5'], [9, '#3A414D'], [3.4, '#D7DCE4']]){ g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.strokeStyle = '#C6CCD6'; g.lineWidth = 1.6; g.beginPath(); for(let k = 0; k < 5; k++){ const a = k * 1.257 + t * 3; g.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); g.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); } g.stroke(); }
  else { g.fillStyle = '#EDE3CB'; g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.fill(); }
  // la poignée : du cuir lacé (arc droit) ou du métal évidé, avec un reflet
  const met = arcId !== 'droit', h = met ? 78 : 50, d = g.createLinearGradient(bx - 15, 0, bx + 15, 0); d.addColorStop(0, teinter(met ? A.c : '#5B3520', -.45)); d.addColorStop(.35, teinter(met ? A.c : '#7A4A2C', .2)); d.addColorStop(.6, met ? A.c : '#6A3F25'); d.addColorStop(1, teinter(met ? A.c2 : '#3E2314', -.35));
  g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 9; g.shadowOffsetX = 5; g.shadowOffsetY = 4; g.fillStyle = d; g.beginPath(); g.moveTo(bx - 9, cy - h); g.quadraticCurveTo(bx - 17, cy - h * .45, bx - 11, cy - 8); g.quadraticCurveTo(bx - 17, cy + h * .4, bx - 9, cy + h); g.lineTo(bx + 9, cy + h); g.quadraticCurveTo(bx + 19, cy + h * .4, bx + 11, cy + 8); g.quadraticCurveTo(bx + 14, cy - h * .45, bx + 9, cy - h); g.closePath(); g.fill(); g.restore();
  if(met){ g.fillStyle = 'rgba(10,14,20,.55)'; for(const y of [-62, -44, 44, 62]){ g.beginPath(); g.ellipse(bx, cy + y, 4.4, 6.6, 0, 0, 7); g.fill(); } }
  else { g.strokeStyle = 'rgba(30,14,6,.55)'; g.lineWidth = 1.6; for(let y = -44; y < 48; y += 8){ g.beginPath(); g.moveTo(bx - 13, cy + y); g.quadraticCurveTo(bx, cy + y + 7, bx + 13, cy + y + 2); g.stroke(); } }
  // le stabilisateur
  if(met){ const x2 = bx + W * .05, y2 = cy + Hh * .22, l = g.createLinearGradient(bx, 0, bx + 12, 0); l.addColorStop(0, '#5A626F'); l.addColorStop(1, '#14171C'); g.strokeStyle = l; g.lineWidth = 6; g.beginPath(); g.moveTo(bx + 2, cy + 40); g.lineTo(x2, y2); g.stroke(); g.fillStyle = '#1B1E24'; g.beginPath(); g.roundRect(x2 - 7, y2 - 4, 14, 30, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x2 - 4, y2, 2.4, 22); }
  // la main gantée qui tient l'arc : quatre doigts repliés et le pouce
  const gant = '#3C4654'; g.lineCap = 'round'; for(let k = 0; k < 4; k++){ const y = cy + 9 + k * 12.5; for(const [c, w, dy] of [[teinter(gant, -.55), 14.5, 1.2], [gant, 12, 0], [teinter(gant, .28), 3.2, -3.4]]){ g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(bx - 19 + k, y + dy); g.quadraticCurveTo(bx + 2, y - 2 + dy, bx + 13 - k * 1.4, y + 2 + dy); g.stroke(); } }
  for(const [c, w, dy] of [[teinter(gant, -.55), 17, 1.4], [gant, 14.5, 0], [teinter(gant, .28), 3.4, -4]]){ g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(bx - 22, cy + 14 + dy); g.quadraticCurveTo(bx - 14, cy - 5 + dy, bx + 8, cy - 9 + dy); g.stroke(); }
}
// le vent, en haut : sa force et son sens (et la distance quand elle est connue)
function dessinerVent(){
  const v = P.vent, y = 74 + hautStatut;
  const txt = `${P.mode === 'parcours' ? '? m · ' : P.mode === 'mobiles' ? '' : P.dist + ' m · '}vent ${virg(Math.abs(v))} m/s`;
  g.font = '800 14px "Bricolage Grotesque", sans-serif'; g.textAlign = 'center';
  const w = g.measureText(txt).width + 70;
  g.fillStyle = 'rgba(255,255,255,.88)'; g.beginPath(); g.roundRect(W / 2 - w / 2, y, w, 30, 15); g.fill();
  g.fillStyle = '#1D2A20'; g.fillText(txt, W / 2 + 14, y + 20);
  // la flèche du vent : sa longueur suit la force
  const l = 6 + Math.min(1, Math.abs(v) / 6) * 16, x0 = W / 2 - w / 2 + 22, s = Math.sign(v) || 1;
  g.strokeStyle = '#2A7BD6'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 - s * l / 2, y + 15); g.lineTo(x0 + s * l / 2, y + 15); g.lineTo(x0 + s * l / 2 - s * 5, y + 10); g.moveTo(x0 + s * l / 2, y + 15); g.lineTo(x0 + s * l / 2 - s * 5, y + 20); g.stroke();
}
function majHud(){
  if(!P) return;
  $('hScore').textContent = P.score;
  if(P.mode === 'mobiles'){ $('hInfoN').textContent = 'Temps'; $('hInfo').textContent = Math.ceil(P.temps) + ' s'; $('hDistN').textContent = 'Combo'; $('hDist').textContent = '×' + virg(P.combo, 1).replace(',0', ''); return; }
  $('hInfoN').textContent = P.mode === 'parcours' ? 'Poste' : 'Volée'; $('hInfo').textContent = `${P.volee + 1}/${P.nV}`;
  $('hDistN').textContent = 'Flèche'; $('hDist').textContent = `${Math.min(P.fleche + 1, P.nF)}/${P.nF}`;
}

/* ---------- La fin, les records ---------- */
function finir(){
  if(!P || P.fin) return;
  P.fin = true; P.phase = 'fin'; doigt = null; setTimeout(() => sons.fin(P && P.dix ? 2 : 1), 500);
  const avant = etoilesTot();
  let titre = '', etoiles = -1, recTxt = '', lignes = [];
  const commun = [['Flèches tirées', P.tirs], ['Dans le 10', P.dix]];
  if(P.mode === 'concours' || P.mode === 'defi'){
    etoiles = nbEtoiles(P.score, SEUILS);
    for(let v = 0; v < P.nV; v++){ const s = P.scores.slice(v * 3, v * 3 + 3); lignes.push([`Volée ${v + 1}${P.mode === 'defi' ? ` (${P.cfg.volees[v].d} m)` : ''}`, `${s.map(x => x || 'M').join(' · ')} = ${s.reduce((a, b) => a + b, 0)}`]); }
    lignes.push(['X (en plein centre)', P.nx]);
    if(P.cfg.libre){ titre = `Entraînement ${P.cfg.d} m · ${ARCS[P.arc].n}`; etoiles = -1; recTxt = 'Sans record : juste pour le plaisir'; }
    else if(P.mode === 'concours'){
      const k = String(P.cfg.d), r = rec.concours[k] || { score:0, etoiles:0, parties:0 }, nv = P.score > r.score;
      r.parties++; if(nv) r.score = P.score; r.etoiles = Math.max(r.etoiles, etoiles); rec.concours[k] = r;
      titre = `Concours ${P.cfg.d} m · ${ARCS[P.arc].n}`; recTxt = nv && r.parties > 1 ? '🏆 Nouveau record !' : r.parties > 1 ? `Record : ${r.score} points` : '';
      rec.dernier = { mode:'concours', n:`Concours ${P.cfg.d} m`, score:P.score, etoiles };
    } else {
      const r = rec.defi && rec.defi.jour === jour() ? rec.defi : { jour:jour(), score:0, etoiles:0 }, nv = P.score > r.score;
      if(nv) r.score = P.score; r.etoiles = Math.max(r.etoiles, etoiles); rec.defi = r; rec.defiMeilleur = Math.max(rec.defiMeilleur || 0, P.score);
      titre = `Défi du jour · ${P.cfg.date}`; recTxt = nv ? '🏆 Meilleur score du jour !' : `Meilleur du jour : ${r.score} points`;
      rec.dernier = { mode:'defi', n:'Défi du jour', score:P.score, etoiles };
    }
  } else if(P.mode === 'parcours'){
    const max = P.nV * 10; etoiles = nbEtoiles(P.score / max, [.5, .7, .85]);
    P.postes.forEach((c, i) => lignes.push([`${i + 1}. ${S3.ANIMAUX[c.animal].n} à ${c.d} m`, P.scores[i] != null ? (P.scores[i] ? P.scores[i] + ' pts' : 'raté') : '—']));
    const r = rec.parcours[P.cfg.id] || { score:0, etoiles:0, parties:0 }, nv = P.score > r.score;
    r.parties++; if(nv) r.score = P.score; r.etoiles = Math.max(r.etoiles, etoiles); r.n = P.cfg.n; rec.parcours[P.cfg.id] = r;
    titre = `${P.cfg.n} · ${ARCS[P.arc].n}`; recTxt = nv && r.parties > 1 ? '🏆 Nouveau record !' : r.parties > 1 ? `Record : ${r.score} points` : '';
    rec.dernier = { mode:'parcours', n:P.cfg.n, score:P.score, etoiles };
    lignes.push(['Sur ' + max + ' points', '']);
  } else {
    etoiles = nbEtoiles(P.score, MOBILES.seuils);
    const r = rec.mobiles, nv = P.score > r.score;
    r.parties++; if(nv) r.score = P.score; r.etoiles = Math.max(r.etoiles, etoiles);
    titre = `Cibles mobiles · ${ARCS[P.arc].n}`; recTxt = nv && r.parties > 1 ? '🏆 Nouveau record !' : r.parties > 1 ? `Record : ${r.score} points` : '';
    rec.dernier = { mode:'mobiles', n:'Cibles mobiles', score:P.score, etoiles };
    lignes.push(['Étoiles à', MOBILES.seuils.join(', ') + ' points']);
  }
  rec.parties++; rec.fleches += P.tirs; rec.dix += P.dix; rec.x += P.nx; if(rec.dernier && !P.cfg.libre) rec.dernier.arc = P.arc;
  const apres = etoilesTot();
  for(const [id, A] of Object.entries(ARCS)) if(A.etoiles > avant && A.etoiles <= apres) recTxt += (recTxt ? ' · ' : '') + `🔓 Nouvel arc : ${A.n} !`;
  ecrire('arc-records', rec);
  // en carrière : la suite, si elle est ouverte
  const e = P.etape; $('bSuivante').hidden = !(e != null && e < CARRIERE.length - 1 && AltMenu.avance(etapes()).ouverte(e + 1)); $('bRejouer').className = $('bSuivante').hidden ? 'gros' : 'sec';
  if(e != null){ titre = `Carrière, étape ${e + 1} · ${titre}`; if(!etoiles) recTxt = `Une étoile à ${P.mode === 'mobiles' ? MOBILES.seuils[0] : P.mode === 'parcours' ? Math.ceil(P.nV * 5) : SEUILS[0]} points`; }
  $('fTitre').textContent = titre;
  $('fEtoiles').textContent = etoiles < 0 ? '' : '★'.repeat(etoiles) + '☆'.repeat(3 - etoiles);
  $('fScore').innerHTML = `${P.score}<small>points</small>`;
  $('fRecord').textContent = recTxt;
  $('fDetail').innerHTML = [...lignes, ...commun].map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('');
  $('hud').hidden = true; $('eVolee').hidden = true; $('annonce').style.opacity = 0;
  setTimeout(() => { if(P && P.fin) $('eFin').hidden = false; }, P.mode === 'mobiles' ? 300 : 100);
}
function quitter(){
  P = null; cancelAnimationFrame(raf); doigt = null;
  $('hud').hidden = true; $('eVolee').hidden = true; $('annonce').style.opacity = 0;
  ['ePause', 'eFin'].forEach(id => $(id).hidden = true);
  menu();
}
function pause(){ if(!P || P.fin) return; P.pause = true; doigt = null; if(P.phase === 'bande'){ P.phase = 'pret'; P.tension = 0; P.plein = false; } $('ePause').hidden = false; }
function reprendre(){ if(!P) return; P.pause = false; P.dernier = performance.now(); $('ePause').hidden = true; }

/* ---------- Le menu ---------- */
/* La carrière : les concours et les parcours, l'un après l'autre. Les étoiles gagnées débloquent aussi les arcs. */
const CARRIERE = [['concours', 0], ['parcours', 0], ['concours', 1], ['mobiles'], ['concours', 2], ['parcours', 1], ['concours', 3]];
const etapes = () => CARRIERE.map(([m, i]) => {
  if(m === 'mobiles') return { n:'Cibles mobiles', d:'60 secondes de ballons et de plateaux', et:rec.mobiles.etoiles || 0, ico:'🎈', c:'#E23B3B', but:`${rec.mobiles.score} pts`, deja:rec.mobiles.parties > 0 };
  if(m === 'concours'){ const c = CONCOURS[i], r = rec.concours[c.d] || {}; return { n:`Concours à ${c.d} mètres`, d:`Cible de ${Math.round(c.D * 100)} cm · vent jusqu'à ${virg(c.vent[1])} m/s`, et:r.etoiles || 0, ico:'🎯', c:'#E8A817', but:`${r.score} / 90`, deja:i > 0 && (rec.concours[CONCOURS[i - 1].d] || {}).etoiles > 0 }; }
  const p = PARCOURS[i], r = rec.parcours[p.id] || {}; return { n:p.n, d:p.d, et:r.etoiles || 0, ico:p.ico, c:p.c, but:`${r.score} / ${p.postes * 10}`, deja:i > 0 && (rec.parcours[PARCOURS[i - 1].id] || {}).etoiles > 0 };
});
const lancerEtape = e => { const [m, i] = CARRIERE[e]; lancer(m, m === 'concours' ? CONCOURS[i] : m === 'parcours' ? PARCOURS[i] : MOBILES, e); };
const prochaine = () => { const a = AltMenu.avance(etapes()); return a.suivante < 0 ? CARRIERE.length - 1 : a.suivante; };
/* L'entraînement : la distance et le vent au choix, trois volées, sans record */
const DISTANCES = [18, 25, 30, 35, 40, 50, 60, 70], VENTS = [{ n:'Sans vent', d:'pour apprendre', v:[0, 0] }, { n:'Petit vent', d:'jusqu\'à 2 m/s', v:[.5, 2] }, { n:'Vent', d:'de 2 à 4 m/s', v:[2, 4] }, { n:'Grand vent', d:'de 4 à 7 m/s', v:[4, 7] }];
let libre = Object.assign({ d:25, vent:1 }, lire('arc-libre', {}));
const cfgLibre = () => ({ d:libre.d, D:libre.d < 20 ? .4 : libre.d < 30 ? .6 : libre.d < 50 ? .8 : 1.22, vent:VENTS[libre.vent].v, libre:true });
let AM = null;
function menu(){
  normRec();
  const tot = etoilesTot();
  if(etoilesTot() < ARCS[arcId].etoiles) arcId = 'droit';
  $('arcs').innerHTML = Object.entries(ARCS).map(([id, A]) => `<button data-arc="${id}" class="${id === arcId ? 'actif' : ''}" ${tot < A.etoiles ? 'disabled' : ''}>${A.ico}<br>${A.n}<small>${tot < A.etoiles ? `🔒 ${A.etoiles} ★` : `${A.v} m/s`}</small></button>`).join('');
  $('arcTxt').textContent = ARCS[arcId].d;
  $('gyroEtat').textContent = gyro ? 'Oui' : 'Non'; $('bGyro').classList.toggle('vedette', gyro);
  $('lDist').innerHTML = DISTANCES.map(d => `<button data-dist="${d}" class="${d === libre.d ? 'actif' : ''}">${d} m<small>${d < 30 ? 'près' : d < 50 ? 'moyen' : d < 70 ? 'loin' : 'très loin'}</small></button>`).join('');
  $('lVents').innerHTML = VENTS.map((v, i) => `<button data-vent="${i}" class="${i === libre.vent ? 'actif' : ''}">${v.n}<small>${v.d}</small></button>`).join('');
  AltMenu.carriere($('lCarriere'), etapes(), lancerEtape);
  if(!AM) AM = AltMenu.creer({ boite:$('eMenu').querySelector('.boite'), garder:['.tete', '#mTitre'], style:{ acc:'#D99A0C', surAcc:'#2A1B00', carte:'rgba(255,255,255,.94)', bord:'rgba(29,42,32,.14)', encre:'#1D2A20', doux:'#5C6E60', ombre:'0 4px 14px rgba(29,42,32,.08)', fond:'linear-gradient(100deg, #FFD534, #F0AE1E)' },
    rapide:{ nom:'Partie rapide', ico:'🎈', txt:() => `60 secondes de cibles mobiles<br>${rec.mobiles.parties ? `record à battre : ${rec.mobiles.score} points` : 'ballons, plateaux et cible qui glisse'}`, go:() => lancer('mobiles', MOBILES) },
    cartes:[
      { ico:'🏅', nom:'Carrière', txt:() => { const L = etapes(), a = AltMenu.avance(L); return `★ ${a.total} / ${a.max}<br>${a.suivante < 0 ? 'toutes les étoiles !' : `étape ${a.suivante + 1} : ${esc(L[a.suivante].n)}`}`; }, parcours:'carriere' },
      { ico:'📅', nom:'Défi du jour', txt:() => { const d = defiDuJour(), r = rec.defi && rec.defi.jour === jour() ? rec.defi : null; return `${d.volees.map(v => v.d + ' m').join(' · ')}<br>${r ? `${'★'.repeat(r.etoiles)}${'☆'.repeat(3 - r.etoiles)} ${r.score} points` : 'à faire'}`; }, go:() => lancer('defi', defiDuJour()) },
      { ico:'🎯', nom:'Entraînement', txt:'La distance et le vent que vous voulez, sans record', parcours:'libre' },
      { ico:'🏹', nom:'Mon arc', txt:() => { const s = Object.values(ARCS).find(A => A.etoiles > etoilesTot()); return `${esc(ARCS[arcId].n)}<br>${s ? `${esc(s.n)} à ${s.etoiles} ★` : 'tous les arcs sont à vous'}`; }, parcours:'arc' } ],
    parcours:{
      carriere:{ nom:() => { const a = AltMenu.avance(etapes()); return `★ ${a.total} / ${a.max}`; }, etapes:[{ titre:'Carrière d\'archer', sous:'Des concours et des parcours en montagne. Une étoile ouvre l\'étape suivante, et les étoiles débloquent les arcs.', blocs:['#lCarriere'] }], fin:{ nom:() => `▶ ${esc(etapes()[prochaine()].n)}`, go:() => lancerEtape(prochaine()) } },
      libre:{ nom:'Entraînement', etapes:[{ titre:'Quelle distance ?', sous:'Trois volées de trois flèches, sans record.', blocs:['#lDist'], suivant:'le vent' }, { titre:'Quel vent ?', sous:() => `À ${libre.d} mètres. Plus il souffle, plus il faut viser à côté.`, blocs:['#lVents'] }], fin:{ nom:'▶ Tirer', go:() => lancer('concours', cfgLibre()) } },
      arc:{ nom:'Mon arc', etapes:[{ titre:'Quel arc ?', sous:() => `Vous avez ${etoilesTot()} ★ : les étoiles de la carrière débloquent les arcs.`, blocs:['#cArc'] }], fin:{ nom:'C\'est choisi', go:() => AM.accueil() } } } });
  else if(AM.ou) AM.maj(); else AM.accueil();
  $('bSon').textContent = son ? '🔊' : '🔇';
  $('eMenu').hidden = false;
  dessinerFondMenu();
}
$('eMenu').addEventListener('click', async e => {
  const b = e.target.closest('button'); if(!b || b.disabled) return;
  if(b.id === 'bGyro'){ if(!gyro){ if(!(await activerGyro())) return; gyro = true; } else gyro = false; ecrire('arc-gyro', gyro); menu(); return; }
  if(b.dataset.arc){ arcId = b.dataset.arc; rec.arc = arcId; ecrire('arc-records', rec); menu(); return; }
  if(b.dataset.dist){ libre.d = +b.dataset.dist; ecrire('arc-libre', libre); menu(); }
  else if(b.dataset.vent){ libre.vent = +b.dataset.vent; ecrire('arc-libre', libre); menu(); }
});
$('bSon').onclick = () => { son = !son; ecrire('arc-son', son); $('bSon').textContent = son ? '🔊' : '🔇'; if(son) audio(); };
$('bAide').onclick = () => { $('eMenu').hidden = true; $('eAide').hidden = false; };
$('bAideRetour').onclick = () => { $('eAide').hidden = true; $('eMenu').hidden = false; };
$('bPause').onclick = pause; $('bReprendre').onclick = reprendre; $('bQuitter').onclick = quitter;
$('bRecommencer').onclick = () => { $('ePause').hidden = true; if(dernierLancement) lancer(dernierLancement[0], dernierLancement[0] === 'defi' ? defiDuJour() : dernierLancement[1], dernierLancement[2]); };
$('bRejouer').onclick = () => { $('eFin').hidden = true; if(dernierLancement) lancer(dernierLancement[0], dernierLancement[0] === 'defi' ? defiDuJour() : dernierLancement[1], dernierLancement[2]); };
$('bSuivante').onclick = () => { $('eFin').hidden = true; lancerEtape(dernierLancement[2] + 1); };
$('bMenu').onclick = quitter;
// le fond du menu : le pas de tir à 30 m
function dessinerFondMenu(){
  if(!S3 || !S3.init($('cv3d'))) return;
  S3.taille(W, Hh); S3.pasDeTir(30, .8);
  const o = 1.62 + S3.sol(0, 0);
  S3.regarder([2.5, o + .6, 6], [0, o, -30], 50); S3.rendu(0, 2);
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, Hh);
}

/* ---------- Les commandes ---------- */
cv.addEventListener('pointerdown', e => {
  if(!P) return;
  if(P.phase === 'vol'){ P.passer = true; return; }
  if(doigt) return;
  try{ cv.setPointerCapture(e.pointerId); }catch(err){}
  if(commencer(e.clientX, e.clientY, e.pointerId)){ audio(); if(gyro && !gyroVu && window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().catch(() => {}); }
});
cv.addEventListener('pointermove', e => { if(doigt && e.pointerId === doigt.id) bouger(e.clientX, e.clientY); });
const fin = e => { if(doigt && e.pointerId === doigt.id) lacher(); };
cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', e => { if(doigt && e.pointerId === doigt.id){ doigt = null; if(P && P.phase === 'bande'){ P.phase = 'pret'; P.tension = 0; P.plein = false; } } });
cv.addEventListener('contextmenu', e => e.preventDefault());
const clavier = { espace:false, gauche:false, droite:false, haut:false, bas:false };
addEventListener('keydown', e => {
  if(!P) return;
  const k = { ArrowLeft:'gauche', ArrowRight:'droite', ArrowUp:'haut', ArrowDown:'bas' }[e.code];
  if(k){ clavier[k] = true; e.preventDefault(); }
  if(e.code === 'Space'){ e.preventDefault(); if(e.repeat) return; if(P.phase === 'vol'){ P.passer = true; return; } if(P.phase === 'pret' && !doigt){ P.phase = 'bande'; P.tension = 0; P.plein = false; P.tPlein = 0; P.aide = false; clavier.espace = true; audio(); } }
  if(e.code === 'Escape' || e.code === 'KeyP'){ if(!P.pause) pause(); else reprendre(); }
});
addEventListener('keyup', e => {
  const k = { ArrowLeft:'gauche', ArrowRight:'droite', ArrowUp:'haut', ArrowDown:'bas' }[e.code]; if(k) clavier[k] = false;
  if(e.code === 'Space' && clavier.espace){ clavier.espace = false; if(P && P.phase === 'bande'){ if(P.tension < .2){ P.phase = 'pret'; P.tension = 0; } else tirer(); } }
});
document.addEventListener('visibilitychange', () => { if(document.hidden) pause(); });

menu();
window.FlecheOr = { lancer, ARCS, CONCOURS, PARCOURS, MOBILES, defiDuJour, get partie(){ return P; }, finir, tirer, elev, get rec(){ return rec; }, menu };
if('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js').catch(() => {}));
if('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if(!window.ddRecharge){ window.ddRecharge = true; location.reload(); } });
})();
