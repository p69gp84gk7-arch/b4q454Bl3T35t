/* Chalet Crush : l'interface — la carte des 240 niveaux, le plateau (dessiné sur un canevas), les animations, les sons, les aides et la sauvegarde.
   La logique du jeu est dans moteur.js ; ici on rejoue simplement les « étapes » que le moteur renvoie pour chaque coup. */
(() => {
'use strict';
const M = CHALET_MOTEUR, NV = CHALET_NIVEAUX, D = CHALET_DESSIN;
const $ = id => document.getElementById(id);
const lire = (k, v) => { try{ const s = localStorage.getItem(k); return s == null ? v : JSON.parse(s); }catch(e){ return v; } };
const ecrire = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const attendre = ms => tw(ms, () => {});

/* ---------- La progression (sauvegardée) ---------- */
const PR0 = { etoiles:{}, scores:{}, maxNiveau:1, aides:{ marteau:3, eclair:2, melange:2, jetons:2 }, son:true, parties:0, victoires:0, combosMax:0, gourmandises:0, coups:0 };
const PR = Object.assign({}, PR0, lire('chalet-progres', {})); PR.aides = Object.assign({}, PR0.aides, PR.aides || {});
const sauver = () => ecrire('chalet-progres', PR);
const totalEtoiles = () => Object.values(PR.etoiles).reduce((a, b) => a + b, 0);
// les cadeaux : un marteau, un éclair ou un mélange (à tour de rôle) toutes les 5 étoiles ; PR.cadeaux compte ceux déjà donnés
if(PR.cadeaux == null) PR.cadeaux = Math.floor(totalEtoiles() / 5);
const AIDES_ORDRE = ['marteau', 'eclair', 'melange'];
function cadeauxDus(){ const out = []; while(PR.cadeaux < Math.floor(totalEtoiles() / 5)){ out.push(AIDES_ORDRE[PR.cadeaux % 3]); PR.cadeaux++; } return out; }
const prochainCadeau = () => 5 - totalEtoiles() % 5;

/* ---------- Les sons (fabriqués à la volée) ---------- */
const S = AltSons.creer({ actif:() => PR.son, espace:'salle', volume:.9 }), audio = () => S.reveil();
const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const SON = {
  // les bonbons éclatent : une goutte de marimba par bonbon, plus aiguë à chaque réaction en chaîne
  pop:k => { const n = GAMME[Math.min(k, GAMME.length - 1)], f = S.demi(523.25, n); for(let i = 0; i < 3; i++) S.note(f * [1, 1.26, 1.5][i], { i:'marimba', d:.3, vol:.32 - i * .05, quand:i * .042, pan:(i - 1) * .35, glisse:40 }); S.frappe('plastique', { vol:.16, h:1.5 + k * .05, force:.7 }); S.souffle({ d:.07, f1:1300, f2:3000, vol:.1, a:.01, echo:.1 }); if(k > 2) S.scintille({ f:f * 2, n:3 + Math.min(k, 6), vol:.05, quand:.1 }); },
  swap:() => { S.souffle({ d:.14, f1:900, f2:2100, vol:.1, a:.04 }); S.frappe('bois', { vol:.2, h:1.7, force:.5, quand:.09 }); },
  refus:() => { S.frappe('bois', { vol:.32, h:.75, force:.4 }); S.frappe('bois', { vol:.24, h:.66, force:.4, quand:.1 }); },
  special:() => { S.suite([523.25, 659.25, 784, 1046.5], { i:'vibra', d:.6, vol:.26, pas:.05, large:.6 }); S.souffle({ d:.4, f1:700, f2:4200, vol:.12, a:.15 }); },
  boom:() => { S.frappe('planche', { vol:.6, force:.8 }); S.frappe('sourd', { vol:.6 }); S.frappe('ceramique', { vol:.35, h:.8, quand:.02 }); },
  // la fusée d'une ligne : elle file de gauche à droite
  rayon:() => { if(S.trop('rayon', 45)) return; S.souffle({ d:.34, f1:700, f2:5200, q:1.5, vol:.26, a:.03 }); S.note(330, { i:'puce', creneau:.12, d:.26, glisse:1250, vol:.09 }); S.frappe('verre', { vol:.16, h:S.alea(.9, 1.3), quand:.06 }); },
  explosion:() => { if(!S.trop('explosion', 70)) S.explosion({ vol:.6, taille:.75 }); },
  creation:() => { S.suite([659.25, 987.77, 1318.5, 1975.5], { i:'cloche', d:.55, vol:.2, pas:.038, large:.5 }); S.frappe('verre', { vol:.12, h:1.3 }); },
  eclair:() => { if(S.trop('eclair', 60)) return; for(let i = 0; i < 6; i++) S.souffle({ d:.045, f1:S.alea(2500, 7000), q:2, a:.002, vol:.24, quand:i * S.alea(.03, .055), pan:S.alea(-.7, .7) }); S.note(1760, { i:'puce', creneau:.1, d:.3, glisse:-1300, vol:.08 }); S.note(110, { i:'basse', d:.4, vol:.3 }); },
  gagne:() => { S.suite([523.25, 659.25, 784, 1046.5, 1318.5, 1568], { i:'cloche', d:1, vol:.26, pas:.1, large:.7, echo:.5 }); S.accord([261.63, 329.63, 392], { i:'cuivre', d:.7, vol:.13, quand:.6 }); S.applaudir({ d:2.4, vol:.2, quand:.5 }); },
  perdu:() => S.suite([493.88, 440, 392, 329.63], { i:'vibra', d:.6, vol:.26, pas:.18 }),
  etoile:i => { S.note(S.demi(783.99, i * 4), { i:'cloche', d:1.2, vol:.36, echo:.6 }); S.scintille({ f:S.demi(1568, i * 4), n:7, vol:.09, quand:.05 }); S.frappe('verre', { vol:.2, h:1 + i * .12 }); },
  clic:() => S.frappe('bois', { vol:.24, h:1.6, force:.6 }),
};

/* ---------- Le fond : de la neige qui tombe ---------- */
const cnv = $('neige'), cg = cnv.getContext('2d'); let flocons = [];
function tailleFond(){ cnv.width = innerWidth; cnv.height = innerHeight; flocons = Array.from({ length:Math.min(70, Math.floor(innerWidth / 14)) }, () => ({ x:Math.random() * innerWidth, y:Math.random() * innerHeight, r:1 + Math.random() * 2.6, v:12 + Math.random() * 28, d:Math.random() * 6.28 })); }
function neige(dt){ cg.clearRect(0, 0, cnv.width, cnv.height); cg.fillStyle = 'rgba(255,255,255,.75)'; for(const f of flocons){ f.y += f.v * dt / 1000; f.d += dt / 900; f.x += Math.sin(f.d) * .3; if(f.y > cnv.height + 4){ f.y = -4; f.x = Math.random() * cnv.width; } cg.beginPath(); cg.arc(f.x, f.y, f.r, 0, 6.28); cg.fill(); } }

/* ---------- Le plateau : l'état visuel ---------- */
const cv = $('cv'), ctx = cv.getContext('2d');
let G = null, niveauNum = 1, spr = new Map(), vis = [], glaceVis = [], aff = null, occupe = false, pausee = false, mode = null, sel = null, glisse = null, indice = null, dernierGeste = 0;
let horloge = 0, anims = [], parts = [], flot = [], effets = [], curseur = [4, 4], kb = false;
const ZOOM = 1.04;                                             // les gourmandises remplissent leur case sans la déborder : on voit bien la glace autour
const V = { cs:40, ox:0, oy:0, w:0, h:0, dpr:1, S:null, px:0 };
const ease = { io:u => u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, out:u => 1 - Math.pow(1 - u, 3), lin:u => u, rebond:u => { const n1 = 7.5625, d1 = 2.75; if(u < 1 / d1) return n1 * u * u; if(u < 2 / d1) return n1 * (u -= 1.5 / d1) * u + .75; if(u < 2.5 / d1) return n1 * (u -= 2.25 / d1) * u + .9375; return n1 * (u -= 2.625 / d1) * u + .984375; }, pop:u => { const c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); } };
function tw(d, f, e = ease.io){ return new Promise(res => anims.push({ t:0, d:Math.max(1, d / (window.CHALET_VITESSE || 1)), f, e, res })); }
function cadrer(){
  const r = cv.parentElement.getBoundingClientRect(); V.dpr = Math.min(2, window.devicePixelRatio || 1); V.w = r.width; V.h = r.height;
  cv.width = Math.round(r.width * V.dpr); cv.height = Math.round(r.height * V.dpr);
  if(!G) return;
  const marge = 4; V.cs = Math.floor(Math.min((r.width - marge * 2) / G.W, (r.height - marge * 2) / G.H));
  V.ox = Math.round((r.width - V.cs * G.W) / 2); V.oy = Math.round((r.height - V.cs * G.H) / 2);
  const px = Math.round(V.cs * V.dpr * ZOOM); if(!V.S || V.px !== px){ V.px = px; V.S = D.creerSprites(px); }
}
const centre = (x, y) => [V.ox + (x + .5) * V.cs, V.oy + (y + .5) * V.cs];
function creerSprite(p, x, y){ const s = { id:p.id, p, x, y, sx:1, sy:1, a:1, rot:0, pv:p.pv, brille:0 }; spr.set(p.id, s); if(y >= 0 && y < G.H && x >= 0 && x < G.W) vis[y][x] = s; return s; }
function reconstruire(){
  spr = new Map(); vis = Array.from({ length:G.H }, () => Array(G.W).fill(null)); glaceVis = G.glace.map(l => l.slice());
  for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(G.p[y][x]) creerSprite(G.p[y][x], x, y);
}
// vérifie que ce qu'on voit correspond à la logique (sinon on redessine tout : sécurité)
function verifier(){
  let ok = true;
  for(let y = 0; y < G.H && ok; y++) for(let x = 0; x < G.W; x++){ const p = G.p[y][x], s = vis[y][x]; if((p && (!s || s.id !== p.id)) || (!p && s)){ ok = false; break; } }
  if(!ok) reconstruire(); else for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){ const s = vis[y][x]; if(s){ s.x = x; s.y = y; s.sx = s.sy = 1; s.a = 1; s.rot = 0; s.p = G.p[y][x]; if(s.p.k === 'neige') s.pv = s.p.pv; } }
  glaceVis = G.glace.map(l => l.slice());
}

/* ---------- Dessin de chaque image ---------- */
function imageDe(s){
  const p = s.p, S = V.S;
  if(p.k === 'p') return p.s === 'rh' ? S.rh[p.c] : p.s === 'rv' ? S.rv[p.c] : p.s === 'bo' ? S.bo[p.c] : S.piece[p.c];
  if(p.k === 'su') return S.su[Math.floor(horloge / 110) % 8];
  if(p.k === 'cerise') return S.cerise;
  return S.neige[clamp(s.pv || 1, 1, 3)];
}
function dessiner(){
  ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); ctx.clearRect(0, 0, V.w, V.h);
  if(!G || !V.S) return;
  if(secousse > .3){ ctx.translate((Math.random() - .5) * secousse, (Math.random() - .5) * secousse); secousse *= .9; } else secousse = 0;
  const cs = V.cs;
  // le plateau : un panneau clair
  // le plateau, comme dans les jeux du genre : un panneau bleu profond translucide, un cadre lumineux et une ombre
  ctx.save(); ctx.shadowColor = 'rgba(10,20,80,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; ctx.fillStyle = 'rgba(28,52,132,.5)'; rrect(ctx, V.ox - 8, V.oy - 8, cs * G.W + 16, cs * G.H + 16, 22); ctx.fill(); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; rrect(ctx, V.ox - 8, V.oy - 8, cs * G.W + 16, cs * G.H + 16, 22); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,170,255,.55)'; ctx.lineWidth = 2; rrect(ctx, V.ox - 4, V.oy - 4, cs * G.W + 8, cs * G.H + 8, 18); ctx.stroke();
  for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++) if(G.vide[y][x]) ctx.drawImage(V.S.fond[(x + y) % 2], V.ox + x * cs, V.oy + y * cs, cs, cs);
  for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){ const g = glaceVis[y][x]; if(g > 0) ctx.drawImage(V.S.glace[g], V.ox + x * cs, V.oy + y * cs, cs, cs); }
  // la case choisie, le curseur du clavier, l'indice
  if(sel){ const [cx, cy] = centre(sel[0], sel[1]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.shadowColor = '#FF4F87'; ctx.shadowBlur = 10; rrect(ctx, cx - cs / 2 + 2, cy - cs / 2 + 2, cs - 4, cs - 4, 12); ctx.stroke(); ctx.shadowBlur = 0; }
  if(kb && !occupe){ const [cx, cy] = centre(curseur[0], curseur[1]); ctx.strokeStyle = 'rgba(43,27,61,.8)'; ctx.setLineDash([6, 4]); ctx.lineWidth = 2.5; rrect(ctx, cx - cs / 2 + 1, cy - cs / 2 + 1, cs - 2, cs - 2, 12); ctx.stroke(); ctx.setLineDash([]); }
  // les pièces (celles qui tombent passent par-dessus)
  const liste = [...spr.values()].sort((a, b) => a.y - b.y);
  for(const s of liste){
    if(s.a <= 0.01) continue; const [cx, cy] = centre(s.x, s.y), im = imageDe(s); let sx = s.sx, sy = s.sy;
    if(indice && indice.t > 0 && ((s.x === indice.a[0] && s.y === indice.a[1]) || (s.x === indice.b[0] && s.y === indice.b[1]))){ const k = 1 + Math.sin(horloge / 140) * .09; sx *= k; sy *= k; }
    const spe = s.p.k === 'su' ? 'su' : s.p.k === 'p' ? s.p.s : null, ph = horloge / 1000 + s.id * .37;
    if(spe) halo(cx, cy, spe, s, ph);
    if(spe === 'bo'){ const k = 1 + Math.sin(ph * 5) * .045; sx *= k; sy *= k; }
    if(spe === 'rh' || spe === 'rv'){ const k = 1 + Math.sin(ph * 4) * .03; sx *= k; sy *= k; }
    if(spe === 'su'){ const k = 1 + Math.sin(ph * 3.4) * .05; sx *= k; sy *= k; }
    ctx.globalAlpha = s.a; ctx.save(); ctx.translate(cx, cy); if(s.rot) ctx.rotate(s.rot); ctx.scale(sx, sy); const t = cs * (s.p.k === 'neige' ? .98 : ZOOM); ctx.drawImage(im, -t / 2, -t / 2, t, t); ctx.restore(); ctx.globalAlpha = 1;
    if(spe) scintille(cx, cy, spe, s, ph);
    if(s.p.k === 'neige' && (s.pv || 1) > 1) badge(cx + cs * .3, cy - cs * .3, s.pv, '#3E6AA6');          // le nombre de coups qu'il faut encore à ce bloc de neige
  }
  // la glace passe PAR-DESSUS les gourmandises (voile givré) ; la double glace porte un « 2 »
  for(let y = 0; y < G.H; y++) for(let x = 0; x < G.W; x++){ const g = glaceVis[y][x]; if(g > 0){ ctx.drawImage(V.S.glaceH[g], V.ox + x * cs, V.oy + y * cs, cs, cs); if(g > 1) badge(V.ox + (x + .8) * cs, V.oy + (y + .2) * cs, g, '#0E4A9A'); } }
  dessinerEffets();
}
// l'attente des bonus : un halo qui respire derrière (rayure : deux flèches qui filent ; bombe : lueur dorée ; flocon : couronne arc-en-ciel)
function badge(x, y, n, coul){
  const r = V.cs * .17; ctx.save(); ctx.fillStyle = coul; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.round(r * 1.5)}px "Bricolage Grotesque", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + r * .06); ctx.restore();
}
function halo(cx, cy, spe, s, ph){
  const cs = V.cs, a = s.a; ctx.save(); ctx.globalAlpha = a;
  if(spe === 'bo'){ const R = cs * (.62 + Math.sin(ph * 5) * .05), g = ctx.createRadialGradient(cx, cy, cs * .2, cx, cy, R); g.addColorStop(0, 'rgba(255,226,102,.65)'); g.addColorStop(.7, 'rgba(255,190,60,.3)'); g.addColorStop(1, 'rgba(255,190,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.28); ctx.fill(); }
  else if(spe === 'su'){ const R = cs * .66; ctx.globalAlpha = a * .85; for(let i = 0; i < 8; i++){ const an = ph * 1.6 + i / 8 * 6.28; ctx.fillStyle = D.COUL[i % 6].h; ctx.beginPath(); ctx.arc(cx + Math.cos(an) * R * .85, cy + Math.sin(an) * R * .85, cs * .06 + Math.sin(ph * 6 + i) * cs * .015, 0, 6.28); ctx.fill(); } const g = ctx.createRadialGradient(cx, cy, cs * .2, cx, cy, R); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.28); ctx.fill(); }
  else { const R = cs * .58, g = ctx.createRadialGradient(cx, cy, cs * .2, cx, cy, R); g.addColorStop(0, 'rgba(255,255,255,' + (.28 + Math.sin(ph * 4) * .1) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.28); ctx.fill(); }
  ctx.restore();
}
// par-dessus : des flèches (rayures), des étincelles qui tournent (bombe), des étoiles qui scintillent (flocon)
function scintille(cx, cy, spe, s, ph){
  const cs = V.cs; ctx.save(); ctx.globalAlpha = s.a;
  if(spe === 'rh' || spe === 'rv'){
    const f = (ph * 1.1) % 1, d = f * cs * .46, vert = spe === 'rv'; ctx.fillStyle = '#fff'; ctx.globalAlpha = s.a * (1 - f) * .95;
    for(const sg of [-1, 1]){ const x = vert ? cx : cx + sg * d, y = vert ? cy + sg * d : cy; ctx.save(); ctx.translate(x, y); ctx.rotate(vert ? (sg > 0 ? Math.PI / 2 : -Math.PI / 2) : (sg > 0 ? 0 : Math.PI)); ctx.beginPath(); ctx.moveTo(cs * .09, 0); ctx.lineTo(-cs * .07, -cs * .08); ctx.lineTo(-cs * .07, cs * .08); ctx.closePath(); ctx.fill(); ctx.restore(); }
  } else if(spe === 'bo'){
    ctx.fillStyle = '#FFF6C0'; for(let i = 0; i < 3; i++){ const an = ph * 2.2 + i * 2.094, R = cs * .47; ctx.globalAlpha = s.a * (.6 + .4 * Math.sin(ph * 7 + i)); etoile(ctx, cx + Math.cos(an) * R, cy + Math.sin(an) * R, cs * .075); }
  } else {
    for(let i = 0; i < 3; i++){ const q = (ph * .9 + i / 3) % 1, an = i * 2.4 + ph, R = cs * (.22 + .2 * ((i * .37) % 1)); ctx.globalAlpha = s.a * Math.sin(q * Math.PI); ctx.fillStyle = '#fff'; etoile(ctx, cx + Math.cos(an) * R, cy + Math.sin(an * 1.3) * R, cs * (.05 + .07 * Math.sin(q * Math.PI))); }
  }
  ctx.restore();
}
const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
function dessinerEffets(){
  const cs = V.cs;
  for(const e of effets){
    if(e.t < 0) continue;                            // un effet qui démarre un peu plus tard
    const u = e.t / e.d; ctx.globalAlpha = clamp(1 - u, 0, 1);
    if(e.type === 'ligne'){ const [cx, cy] = centre(e.x, e.y); const g = ctx.createLinearGradient(0, cy - cs, 0, cy + cs); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(V.ox, cy - cs * .5, cs * G.W, cs); }
    if(e.type === 'colonne'){ const [cx, cy] = centre(e.x, e.y); const g = ctx.createLinearGradient(cx - cs, 0, cx + cs, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(cx - cs * .5, V.oy, cs, cs * G.H); }
    if(e.type === 'onde'){ const [cx, cy] = centre(e.x, e.y); ctx.strokeStyle = e.coul || '#FFE066'; ctx.lineWidth = 8 * (1 - u) + 2; ctx.beginPath(); ctx.arc(cx, cy, cs * (.3 + u * e.r), 0, 6.28); ctx.stroke(); }
    if(e.type === 'eclair'){ ctx.strokeStyle = '#fff'; ctx.shadowColor = '#9BE7FF'; ctx.shadowBlur = 12; ctx.lineWidth = 3; for(const [x0, y0, x1, y1] of e.segs){ ctx.beginPath(); ctx.moveTo(x0, y0); const n = 5; for(let i = 1; i < n; i++){ const k = i / n; ctx.lineTo(x0 + (x1 - x0) * k + (Math.sin(i * 7 + e.t / 30 + x1) * 7), y0 + (y1 - y0) * k + Math.cos(i * 5 + e.t / 25 + y1) * 7); } ctx.lineTo(x1, y1); ctx.stroke(); } ctx.shadowBlur = 0; }
    if(e.type === 'rayon'){                          // le rayon d'une rayure : il file des deux côtés, avec une tête brillante
      const [cx, cy] = centre(e.x, e.y), vert = e.vertical, w = cs * (.62 - .3 * u), k = Math.min(1, u * 2.2);
      const reach = sg => (vert ? (sg < 0 ? cy - V.oy : V.oy + cs * G.H - cy) : (sg < 0 ? cx - V.ox : V.ox + cs * G.W - cx)) * k;
      ctx.globalAlpha = clamp(1.4 - u * 1.4, 0, 1); ctx.lineCap = 'round';
      for(const sg of [-1, 1]){
        const h = reach(sg), x1 = vert ? cx : cx + sg * h, y1 = vert ? cy + sg * h : cy;
        const g = ctx.createLinearGradient(cx, cy, x1, y1); g.addColorStop(0, e.coul); g.addColorStop(.85, e.coul); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.globalAlpha *= .55; ctx.lineWidth = w * 1.7; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.stroke(); ctx.globalAlpha = clamp(1.4 - u * 1.4, 0, 1);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = w * .55; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.stroke();
        if(k < 1){ const r = ctx.createRadialGradient(x1, y1, 0, x1, y1, cs * .6); r.addColorStop(0, '#fff'); r.addColorStop(.4, e.coul); r.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = r; ctx.beginPath(); ctx.arc(x1, y1, cs * .6, 0, 6.28); ctx.fill(); }
      }
      const r0 = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * .9 * (1 - u * .5)); r0.addColorStop(0, 'rgba(255,255,255,.95)'); r0.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = r0; ctx.beginPath(); ctx.arc(cx, cy, cs * .9, 0, 6.28); ctx.fill();
    }
    if(e.type === 'souffle'){                        // le souffle d'une bombe : un éclair de lumière rond, des rayons, un anneau
      const [cx, cy] = centre(e.x, e.y), R = cs * (.5 + e.r * Math.min(1, u * 1.6)), a = clamp(1.2 - u * 1.25, 0, 1);
      ctx.globalAlpha = a; const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, e.doux ? 'rgba(255,255,255,.5)' : 'rgba(255,226,102,.8)'); g.addColorStop(.75, e.doux ? 'rgba(255,255,255,.12)' : 'rgba(255,138,60,.35)'); g.addColorStop(1, 'rgba(255,138,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.28); ctx.fill();
      if(!e.doux){ ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; for(let i = 0; i < 14; i++){ const an = i / 14 * 6.28 + .2, r0 = R * .35, r1 = R * (.75 + (i % 2) * .25); ctx.lineWidth = (i % 2 ? 2 : 4) * (1 - u); ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); ctx.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1); ctx.stroke(); } }
    }
    if(e.type === 'foudre'){                         // les éclairs d'un flocon : ils partent un à un vers chaque gourmandise
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for(const b of e.bolts){
        const bt = e.t - b.delai; if(bt < 0 || bt > 300) continue; const bu = bt / 300, [x1, y1] = b.pts[b.pts.length - 1];
        ctx.globalAlpha = clamp(1.3 - bu * 1.3, 0, 1) * (bu > .5 && Math.floor(bt / 40) % 2 ? .6 : 1);
        ctx.shadowColor = b.coul; ctx.shadowBlur = e.bolts.length > 14 ? 0 : 12; ctx.strokeStyle = b.coul; ctx.lineWidth = 5;
        ctx.beginPath(); b.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
        ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        const r = ctx.createRadialGradient(x1, y1, 0, x1, y1, cs * .55); r.addColorStop(0, '#fff'); r.addColorStop(.5, b.coul); r.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = r; ctx.beginPath(); ctx.arc(x1, y1, cs * .55 * (1 - bu * .4), 0, 6.28); ctx.fill();
      }
      ctx.shadowBlur = 0; const [cx, cy] = centre(e.x, e.y), a = clamp(1 - u * 2, 0, 1); ctx.globalAlpha = a; const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 1.1); g.addColorStop(0, '#fff'); g.addColorStop(.5, 'rgba(155,231,255,.7)'); g.addColorStop(1, 'rgba(155,231,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, cs * 1.1, 0, 6.28); ctx.fill();
    }
    if(e.type === 'relais'){                         // un trait de lumière d'un bonus qui explose vers celui qu'il touche
      const [x0, y0] = centre(e.x0, e.y0), [x1, y1] = centre(e.x1, e.y1), k = Math.min(1, u * 1.15), hx = x0 + (x1 - x0) * k, hy = y0 + (y1 - y0) * k;
      ctx.globalAlpha = clamp(1.3 - u * .9, 0, 1); ctx.lineCap = 'round'; ctx.shadowColor = '#FFD54A'; ctx.shadowBlur = 14;
      ctx.strokeStyle = 'rgba(255,214,74,.9)'; ctx.lineWidth = cs * .22; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = cs * .08; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hx, hy); ctx.stroke();
      const r = ctx.createRadialGradient(hx, hy, 0, hx, hy, cs * .45); r.addColorStop(0, '#fff'); r.addColorStop(.5, 'rgba(255,214,74,.8)'); r.addColorStop(1, 'rgba(255,214,74,0)'); ctx.fillStyle = r; ctx.beginPath(); ctx.arc(hx, hy, cs * .45, 0, 6.28); ctx.fill();
    }
    if(e.type === 'flash'){ ctx.globalAlpha = clamp(.6 * (1 - u) * (1 - u), 0, 1); ctx.fillStyle = e.coul; ctx.fillRect(-20, -20, V.w + 40, V.h + 40); }
    ctx.globalAlpha = 1;
  }
  for(const p of parts){ const u = p.vie / p.max; ctx.globalAlpha = clamp(u * 1.6, 0, 1); ctx.fillStyle = p.coul; if(p.type === 'etoile'){ etoile(ctx, p.x, p.y, p.r * (.5 + u * .8)); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (.4 + u * .7), 0, 6.28); ctx.fill(); } }
  ctx.globalAlpha = 1;
  for(const f of flot){ const u = f.vie / f.max; ctx.globalAlpha = clamp(u * 2, 0, 1); ctx.font = `800 ${Math.round(V.cs * .42 * (f.grand ? 1.5 : 1))}px "Bebas Neue", "Bricolage Grotesque", sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(120,10,60,.85)'; ctx.fillStyle = f.coul || '#fff'; ctx.strokeText(f.txt, f.x, f.y); ctx.fillText(f.txt, f.x, f.y); }
  ctx.globalAlpha = 1;
}
function etoile(g, x, y, r){ g.beginPath(); for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * .45 : r; const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fill(); }
function eclats(x, y, coul, n = 7, vit = 2.4, type = 'rond'){ if(parts.length > 320) return; const [cx, cy] = centre(x, y); for(let i = 0; i < n; i++){ const a = Math.random() * 6.28, v = (.4 + Math.random()) * vit * V.cs / 40; parts.push({ x:cx, y:cy, vx:Math.cos(a) * v, vy:Math.sin(a) * v - 1, vie:480 + Math.random() * 300, max:780, coul, r:2 + Math.random() * 4 * V.cs / 40, type }); } }
function flottant(x, y, txt, coul, grand){ const [cx, cy] = centre(x, y); flot.push({ x:cx, y:cy, txt, vie:900, max:900, coul, grand }); }
function mettreAJour(dt){
  for(const a of anims){ a.t += dt; const u = Math.min(1, a.t / a.d); try{ a.f(a.e(u)); }catch(err){ console.warn('animation', err); a.fini = true; } if(u >= 1) a.fini = true; }
  const finis = anims.filter(a => a.fini); anims = anims.filter(a => !a.fini); for(const a of finis){ try{ a.res(); }catch(err){ console.warn('animation', err); } }
  for(const p of parts){ p.vie -= dt; p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += .09 * dt / 16; } parts = parts.filter(p => p.vie > 0);
  for(const f of flot){ f.vie -= dt; f.y -= .05 * dt; } flot = flot.filter(f => f.vie > 0);
  for(const e of effets) e.t += dt; effets = effets.filter(e => e.t < e.d);
  if(indice && indice.t >= 0) indice.t += dt;
}
let secousse = 0; const secouer = a => { secousse = Math.max(secousse, a); };
let occupeT = 0, dernier = performance.now();
function boucle(now){
  requestAnimationFrame(boucle);
  const dt = Math.min(50, now - dernier); dernier = now; neige(dt);
  if(!pausee){ horloge += dt; try{ mettreAJour(dt); idle(); }catch(err){ console.warn('mise à jour', err); } }
  // la garde : un plateau verrouillé plus de 30 secondes (hors pause) est débloqué
  if(occupe && !pausee && !$('eJeu').hidden){ occupeT += dt; if(occupeT > 30000){ occupeT = 0; recuperer(new Error('plateau verrouillé trop longtemps')); } } else occupeT = 0;
  if(!$('eJeu').hidden){ try{ dessiner(); }catch(err){ ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.shadowBlur = 0; console.warn('dessin', err); } }
}

/* ---------- Rejouer les étapes d'un coup ---------- */
const MOTS = [null, null, null, 'Savoureux !', 'Délicieux !', 'Divin !', 'Sensationnel !', 'Incroyable !'];
const COMBOS = { croix:'Double rayure !', large:'Rayure géante !', grosse:'Explosion géante !', supercouleur:'Pluie de vermicelles !', superemballe:'Double couleur !', superbonus:'Super combo !', supersuper:'TOUT DISPARAÎT !' };
function mot(t){ const m = $('mot'); m.textContent = t; m.classList.remove('va'); void m.offsetWidth; m.classList.add('va'); }
function bandeau(t, ms = 2200){ const b = $('bandeau'); if(!t){ b.hidden = true; return; } b.textContent = t; b.hidden = false; clearTimeout(bandeau.t); if(ms) bandeau.t = setTimeout(() => b.hidden = true, ms); }
async function jouerEtapes(etapes){
  for(const e of etapes){
    if(e.t === 'echange') await animEchange(e.a, e.b);
    else if(e.t === 'refus') await animRefus(e.a, e.b);
    else if(e.t === 'combo'){ SON.special(); mot(COMBOS[e.nom] || 'Combo !'); const gros = e.nom === 'supersuper' || e.nom === 'grosse'; effets.push({ type:'flash', t:0, d:gros ? 520 : 340, coul:e.nom === 'supersuper' ? '#FFE9A0' : '#FFFFFF' }); secouer(gros ? 14 : 8); for(const c of [e.a, e.b]) effets.push({ type:'onde', x:c[0], y:c[1], t:0, d:420, r:2.2, coul:'#fff' }); await attendre(gros ? 320 : 210); }
    else if(e.t === 'eclat') await animEclat(e);
    else if(e.t === 'chute') await animChute(e);
    else if(e.t === 'cerises') await animCerises(e);
    else if(e.t === 'transforme'){
      bandeau('✨ Chaque coup restant devient un bonus !', 0);
      for(const c of e.cells){
        const s = spr.get(c.id); if(!s) continue; s.p = c.piece; aff.coups = Math.max(0, aff.coups - 1); majCoups(); SON.creation();
        eclats(c.x, c.y, '#fff', 8, 3, 'etoile'); effets.push({ type:'onde', x:c.x, y:c.y, t:0, d:380, r:1.5, coul:'#FFE066' });
        tw(300, u => { s.sx = s.sy = 1 + Math.sin(u * Math.PI) * .4; s.rot = Math.sin(u * Math.PI * 2) * .2; }, ease.lin).then(() => { s.sx = s.sy = 1; s.rot = 0; });
        await attendre(120);
      }
      await attendre(350); bandeau('✨ Les bonus explosent !', 0);
    }
    else if(e.t === 'finale'){ effets.push({ type:'onde', x:e.x, y:e.y, t:0, d:420, r:1.8, coul:'#fff' }); await attendre(260); }
    else if(e.t === 'melange'){ bandeau('Plus de coups possibles : on mélange !', 1800); await animMelange(e); }
  }
}
async function animEchange(a, b){
  const sa = vis[a[1]][a[0]], sb = vis[b[1]][b[0]]; SON.swap(); if(!sa || !sb) return;
  vis[a[1]][a[0]] = sb; vis[b[1]][b[0]] = sa;
  await tw(170, u => { sa.x = a[0] + (b[0] - a[0]) * u; sa.y = a[1] + (b[1] - a[1]) * u; sb.x = b[0] + (a[0] - b[0]) * u; sb.y = b[1] + (a[1] - b[1]) * u; });
}
async function animRefus(a, b){
  const sa = vis[a[1]][a[0]], sb = vis[b[1]][b[0]]; SON.refus(); if(!sa || !sb) return;
  await tw(240, u => { const k = Math.sin(u * Math.PI) * .45; sa.x = a[0] + (b[0] - a[0]) * k; sa.y = a[1] + (b[1] - a[1]) * k; sb.x = b[0] + (a[0] - b[0]) * k; sb.y = b[1] + (a[1] - b[1]) * k; });
  sa.x = a[0]; sa.y = a[1]; sb.x = b[0]; sb.y = b[1];
}
const COUL_PART = D.COUL.map(c => c.h);
async function animEclat(e){
  const prom = [], dec = e.declenches;
  SON.pop(e.cascade - 1); if(e.cascade >= 3 && MOTS[Math.min(e.cascade, 7)]) mot(MOTS[Math.min(e.cascade, 7)]);
  // la chaîne : un bonus touché par un autre explose un peu après lui (niv : 0 = activé, 1 = touché par lui, 2 = touché par un de ceux-là…), avec un trait de lumière qui relie les deux
  const DL = 210, plus = (ms, f) => { if(ms <= 0) f(); else setTimeout(f, ms / (window.CHALET_VITESSE || 1)); };
  const ret = e.retour;
  if(ret){      // une seconde explosion (bonbon emballé) ou la deuxième couleur d'une boule + un bonbon emballé
    if(ret.couleur){ mot('Deuxième couleur !'); effets.push({ type:'flash', t:0, d:380, coul:'#FFFFFF' }); SON.eclair(); secouer(8); }
    else { effets.push({ type:'souffle', x:ret.x, y:ret.y, t:0, d:620, r:ret.r >= 2 ? 3.8 : 2.3 }, { type:'onde', x:ret.x, y:ret.y, t:0, d:540, r:ret.r >= 2 ? 3.6 : 2.4, coul:'#FFB300' }); SON.explosion(); secouer(ret.r >= 2 ? 12 : 8); eclats(ret.x, ret.y, '#FFE066', 18, 5.4, 'etoile'); eclats(ret.x, ret.y, '#FF8A3C', 12, 4.6); mot('Double explosion !'); }
  }
  const maxN = dec.reduce((m, d) => Math.max(m, d.niv || 0), 0);
  if(maxN >= 1) mot(maxN >= 2 ? 'Réaction en chaîne !!' : 'Réaction en chaîne !');
  const declenche = d => {
    const col = d.s !== 'su' && d.c != null ? COUL_PART[d.c] : '#FFE066';
    if(d.s === 'rh' || d.s === 'rv'){
      effets.push({ type:'rayon', vertical:d.s === 'rv', x:d.x, y:d.y, t:0, d:540, coul:col }, { type:'onde', x:d.x, y:d.y, t:0, d:360, r:1.6, coul:'#fff' });
      SON.rayon(); secouer(5); eclats(d.x, d.y, '#fff', 12, 4.5, 'etoile'); eclats(d.x, d.y, col, 10, 3.6);
      // des étincelles qui filent le long de la ligne
      for(let k = 1; k < (d.s === 'rh' ? G.W : G.H); k += 2){ const dx = d.s === 'rh' ? k : 0, dy = d.s === 'rv' ? k : 0; for(const sg of [-1, 1]){ const x = d.x + dx * sg, y = d.y + dy * sg; if(x >= 0 && y >= 0 && x < G.W && y < G.H) setTimeout(() => eclats(x, y, k % 4 === 1 ? '#fff' : col, 3, 2.2, 'etoile'), k * 28 / (window.CHALET_VITESSE || 1)); } }
    }
    else if(d.s === 'bo'){
      effets.push({ type:'souffle', x:d.x, y:d.y, t:0, d:600, r:2.3 }, { type:'onde', x:d.x, y:d.y, t:0, d:540, r:2.4, coul:'#FFB300' }, { type:'onde', x:d.x, y:d.y, t:-110, d:500, r:1.6, coul:'#fff' });
      SON.explosion(); secouer(11); eclats(d.x, d.y, '#FFE066', 22, 6, 'etoile'); eclats(d.x, d.y, '#FF8A3C', 16, 5); eclats(d.x, d.y, col, 12, 4);
    }
    else if(d.s === 'su'){
      const [x0, y0] = centre(d.x, d.y); const cibles = e.touches.filter(t => t.k === 'p').slice(0, 30);
      const bolts = cibles.map((t, i) => { const [x1, y1] = centre(t.x, t.y); const pts = [[x0, y0]], n = 6, nx = -(y1 - y0), ny = x1 - x0, ln = Math.hypot(nx, ny) || 1; for(let k = 1; k < n; k++){ const f = k / n, o = (Math.random() - .5) * V.cs * .9; pts.push([x0 + (x1 - x0) * f + nx / ln * o, y0 + (y1 - y0) * f + ny / ln * o]); } pts.push([x1, y1]); return { pts, delai:i * 14, coul:COUL_PART[t.c] || '#9BE7FF' }; });
      effets.push({ type:'foudre', bolts, t:0, d:760, x:d.x, y:d.y }, { type:'onde', x:d.x, y:d.y, t:0, d:520, r:2.6, coul:'#9BE7FF' }, { type:'onde', x:d.x, y:d.y, t:-140, d:520, r:1.8, coul:'#fff' });
      SON.eclair(); secouer(6); eclats(d.x, d.y, '#fff', 14, 4.2, 'etoile');
    }

  };
  for(const d of dec){
    const dl = (d.niv || 0) * DL;
    if(d.de) plus(dl - 200, () => effets.push({ type:'relais', x0:d.de[0], y0:d.de[1], x1:d.x, y1:d.y, t:0, d:260 }));
    plus(dl, () => declenche(d));
  }
  // les pièces qui disparaissent (plus tard quand elles sont loin d'un bonus qui explose)
  e.touches.forEach((t, i) => {
    const s = spr.get(t.id); if(!s) return;
    const refs = dec.length ? dec : (ret && ret.x >= 0 ? [{ x:ret.x, y:ret.y, niv:0 }] : []);
    const delai = refs.length ? Math.min(...refs.map(d => (d.niv || 0) * DL + Math.hypot(d.x - t.x, d.y - t.y) * 28)) : i * 6;
    prom.push((async () => { await attendre(delai);
      if(t.neigeFin){ eclats(t.x, t.y, '#EAF4FF', 12, 3.4); } else eclats(t.x, t.y, t.k === 'p' ? COUL_PART[t.c] : '#fff', 7);
      const cr = t.fusion && e.creations.length ? e.creations.reduce((m, c) => Math.hypot(c.x - t.x, c.y - t.y) < Math.hypot(m.x - t.x, m.y - t.y) ? c : m) : null, x0 = s.x, y0 = s.y;
      await tw(t.fusion ? 260 : 260, u => { if(cr){ const k = ease.io(u); s.x = x0 + (cr.x - x0) * k; s.y = y0 + (cr.y - y0) * k; s.sx = s.sy = 1 - u * .45; s.a = 1 - u * u * u; } else { s.sx = s.sy = (u < .3 ? 1 + u * .9 : Math.max(0, 1.27 * (1 - (u - .3) / .7))); s.a = 1 - u * u; } }, ease.lin);
      s.a = 0; if(vis[t.y][t.x] === s) vis[t.y][t.x] = null; spr.delete(t.id); })());
    // les compteurs
    if(t.k === 'p'){ if(aff.collecte && String(t.c) in aff.collecte) aff.collecte[t.c] = Math.max(0, aff.collecte[t.c] - 1); PR.gourmandises++; }
    if(t.neigeFin) aff.neige = Math.max(0, aff.neige - 1);
  });
  for(const n of e.neige) if(n.reste > 0){ const s = spr.get(n.id); if(s){ s.pv = n.reste; eclats(n.x, n.y, '#DCEBFF', 5, 2); prom.push(tw(260, u => { s.rot = Math.sin(u * 14) * .12 * (1 - u); }, ease.lin)); } }
  for(const g of e.glace){ glaceVis[g.y][g.x] = g.reste; eclats(g.x, g.y, '#BEE8FF', 8, 3.2, 'etoile'); if(g.reste === 0) aff.glace = Math.max(0, aff.glace - 1); }
  aff.score += e.gain; majObjs(); majScore();
  if(e.gain){ let sx = 0, sy = 0; for(const t of e.touches){ sx += t.x; sy += t.y; } const n = Math.max(1, e.touches.length); flottant(sx / n, sy / n, '+' + e.gain, '#FFF3B0', e.cascade >= 3); }
  if(e.creations.length){
    await attendre(210); SON.creation();
    for(const c of e.creations){
      const s = creerSprite(c.piece, c.x, c.y), col = c.piece.k === 'su' ? '#fff' : COUL_PART[c.piece.c]; s.sx = s.sy = 0; s.rot = -.5;
      eclats(c.x, c.y, '#fff', 14, 3.6, 'etoile'); eclats(c.x, c.y, col, 12, 3);
      effets.push({ type:'onde', x:c.x, y:c.y, t:0, d:420, r:1.9, coul:'#fff' }, { type:'onde', x:c.x, y:c.y, t:-80, d:460, r:1.2, coul:col }, { type:'souffle', x:c.x, y:c.y, t:0, d:360, r:1.3, doux:true });
      prom.push(tw(520, u => { s.sx = s.sy = Math.max(0, ease.pop(u)) * (1 + Math.sin(u * Math.PI) * .22); s.rot = -.5 * (1 - ease.out(u)); }, ease.lin));
    }
    secouer(3);
  }
  await Promise.all(prom); await attendre(60);
}
async function animChute(e){
  const prom = [];
  const colonnes = new Map(); for(const s of e.spawns){ if(!colonnes.has(s.tx)) colonnes.set(s.tx, []); colonnes.get(s.tx).push(s); }
  for(const m of e.moves){ const s = spr.get(m.id); if(!s) continue; if(vis[m.fy][m.fx] === s) vis[m.fy][m.fx] = null; }
  for(const m of e.moves){ const s = spr.get(m.id); if(!s) continue; vis[m.ty][m.tx] = s; const d = Math.hypot(m.tx - m.fx, m.ty - m.fy), x0 = s.x, y0 = s.y; prom.push(tw(150 + 95 * Math.sqrt(d), u => { s.x = x0 + (m.tx - x0) * u; s.y = y0 + (m.ty - y0) * u; }, ease.rebond)); }
  for(const [col, liste] of colonnes){
    liste.sort((a, b) => b.ty - a.ty);
    liste.forEach((sp, i) => { const s = creerSprite(sp.piece, sp.tx, sp.ty), y0 = -1 - i; s.y = y0; s.x = sp.tx; const d = sp.ty - y0; prom.push(attendre(i * 35).then(() => tw(170 + 90 * Math.sqrt(d), u => { s.y = y0 + (sp.ty - y0) * u; }, ease.rebond))); });
  }
  await Promise.all(prom);
}
async function animCerises(e){
  const prom = [];
  for(const c of e.sorties){ const s = spr.get(c.id); if(!s) continue; if(vis[c.y][c.x] === s) vis[c.y][c.x] = null; aff.cerises = Math.max(0, aff.cerises - 1); aff.score += M.pts(G, 80); SON.etoile(1); eclats(c.x, c.y, '#FF5A72', 14, 3.4, 'etoile'); flottant(c.x, c.y, '+' + M.pts(G, 80), '#FFE066', true); const y0 = s.y; prom.push(tw(520, u => { s.y = y0 + u * .5; s.sx = s.sy = 1 + u * .3; s.a = 1 - u; }, ease.out).then(() => spr.delete(c.id))); }
  majObjs(); majScore(); await Promise.all(prom);
}
async function animMelange(e){
  const prom = []; SON.special();
  for(const m of e.moves){ const s = spr.get(m.id); if(!s) continue; if(vis[m.fy][m.fx] === s) vis[m.fy][m.fx] = null; }
  for(const m of e.moves){ const s = spr.get(m.id); if(!s) continue; vis[m.ty][m.tx] = s; const x0 = s.x, y0 = s.y; prom.push(tw(520, u => { s.x = x0 + (m.tx - x0) * u; s.y = y0 + (m.ty - y0) * u - Math.sin(u * Math.PI) * .6; s.rot = Math.sin(u * Math.PI * 2) * .25; })); }
  await Promise.all(prom); for(const s of spr.values()) s.rot = 0;
}

/* ---------- L'en-tête : coups, objectifs, score et étoiles ---------- */
function construireObjs(){
  const co = G.niv.objectifs, box = $('objs'); box.innerHTML = ''; aff.chips = [];
  const puce = (kind, k, id) => { const d = document.createElement('div'); d.className = 'obj'; d.dataset.id = id; d.appendChild(D.icone(kind, k)); const b = document.createElement('b'); d.appendChild(b); box.appendChild(d); return { d, b, id }; };
  if(co.score) aff.chips.push(puce('score', 0, 'score'));
  for(const c of Object.keys(co.collecte || {})) aff.chips.push(puce('p', +c, 'c' + c));
  if(co.glace) aff.chips.push(puce('glace', 0, 'glace'));
  if(co.neige) aff.chips.push(puce('neige', 0, 'neige'));
  if(co.cerises) aff.chips.push(puce('cerise', 0, 'cerises'));
}
function majObjs(){
  const co = G.niv.objectifs;
  for(const ch of aff.chips){
    let v = 0;
    if(ch.id === 'score') v = Math.max(0, co.score - aff.score); else if(ch.id[0] === 'c' && ch.id !== 'cerises') v = aff.collecte[ch.id.slice(1)]; else if(ch.id === 'glace') v = aff.glace; else if(ch.id === 'neige') v = aff.neige; else if(ch.id === 'cerises') v = aff.cerises;
    const avant = ch.b.textContent; ch.b.textContent = v; ch.d.classList.toggle('fait', v <= 0);
    if(avant !== String(v) && avant !== ''){ ch.d.classList.add('saute'); setTimeout(() => ch.d.classList.remove('saute'), 160); }
  }
}
function majScore(){
  $('pts').textContent = Math.round(aff.score).toLocaleString('fr-FR');
  $('jaugeI').style.width = Math.round(M.progression(G) * 100) + '%';
}
// les 3 petites étoiles sous les coups : combien on en aurait si on gagnait maintenant (selon les coups qui restent)
function majCoups(){
  $('nCoups').textContent = aff.coups; $('jCoups').classList.toggle('peu', aff.coups <= 5);
  const n = G.fini ? (G.finalise ? M.etoiles(G) : G.projFin) : M.etoilesPour(G, aff.score + aff.coups * (G.niv.vFin || 0));
  [...$('pot').children].forEach((el, i) => el.classList.toggle('ok', i < n));
  if(majCoups.n !== n && majCoups.n != null && n < majCoups.n){ const el = $('pot').children[n]; el.classList.add('perdue'); setTimeout(() => el.classList.remove('perdue'), 500); }
  majCoups.n = n;
}
function majAides(){
  $('nMarteau').textContent = PR.aides.marteau; $('nEclair').textContent = PR.aides.eclair; $('nMelange').textContent = PR.aides.melange;
  $('aMarteau').disabled = !PR.aides.marteau; $('aEclair').disabled = !PR.aides.eclair; $('aMelange').disabled = !PR.aides.melange;
  $('aMarteau').classList.toggle('actif', mode === 'marteau'); $('aEclair').classList.toggle('actif', mode === 'eclair');
  $('reserve').textContent = `🔨 ${PR.aides.marteau}  ⚡ ${PR.aides.eclair}  🔀 ${PR.aides.melange}  🎟️ ${PR.aides.jetons}`;
}
function synchroHud(){
  const r = M.restant(G); aff.score = G.score; aff.coups = G.coups; aff.glace = r.glace || 0; aff.neige = r.neige || 0; aff.cerises = r.cerises || 0; aff.collecte = Object.assign({}, r.collecte || {});
  majObjs(); majScore(); majCoups();
}

/* ---------- Jouer un coup ---------- */
const voisines = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
// si quelque chose plante pendant un coup : on remet le plateau d'aplomb et on rend la main (le jeu ne reste jamais bloqué)
function recuperer(err){
  console.error('Chalet Crush : reprise après une erreur', err);
  try{ verifier(); }catch(e){ try{ reconstruire(); }catch(e2){} }
  anims = []; effets = []; mode = null; sel = null; indice = null; occupe = false;
  try{ synchroHud(); majAides(); bandeau(null); }catch(e){}
  if(G && G.fini && $('vFin').hidden){ terminer().catch(() => { ouvrirCarte(); }); }
}
async function tenter(a, b){
  if(occupe || !G || G.fini || pausee) return; occupe = true; sel = null; indice = null; dernierGeste = horloge;
  try{
    const r = M.echanger(G, a, b);
    if(!r.valide){ if(r.etapes) await jouerEtapes(r.etapes); occupe = false; return; }
    PR.coups++; aff.coups = G.coups; majCoups();
    await jouerEtapes(r.etapes);
    await apresCoup();
  }catch(err){ recuperer(err); }
}
async function apresCoup(){
  verifier(); synchroHud(); mode = null; majAides(); occupe = false; dernierGeste = horloge; sauver();
  if(G.fini){ if(G.fini === 'gagne') await finaleBonus(); await terminer(); }
}
// gagné : les bonus qui restent sur le plateau explosent tout seuls, l'un après l'autre
async function finaleBonus(){
  const r = M.finale(G); if(!r.etapes.length) return;
  occupe = true; await attendre(350); mot('Feu d\'artifice !'); SON.special();
  const v0 = window.CHALET_VITESSE || 1; const nb = (r.etapes.find(e => e.t === 'transforme') || { cells:[] }).cells.length; window.CHALET_VITESSE = v0 * (nb > 16 ? 3.2 : nb > 8 ? 2.5 : 2);      // la fin de partie va plus vite : c'est un feu d'artifice, pas un coup
  try{ await jouerEtapes(r.etapes); } finally{ window.CHALET_VITESSE = v0; }
  bandeau(null); verifier(); synchroHud(); occupe = false; await attendre(250);
}
async function utiliserAide(c){
  if(occupe || !G || G.fini) return; const nom = mode; mode = null; majAides(); bandeau(null);
  let r; if(nom === 'marteau') r = M.marteau(G, c[0], c[1]); else if(nom === 'eclair') r = M.eclair(G, c[0], c[1], true);
  if(!r || !r.valide){ bandeau('Choisis une autre case', 1400); return; }
  PR.aides[nom]--; occupe = true; sauver(); majAides(); effets.push({ type:'onde', x:c[0], y:c[1], t:0, d:360, r:1.8 }); SON.boom();
  if(nom === 'eclair') effets.push({ type:'ligne', x:c[0], y:c[1], t:0, d:420 });
  try{ await jouerEtapes(r.etapes); await apresCoup(); }catch(err){ recuperer(err); }
}
async function melangerAide(){
  if(occupe || !G || G.fini || !PR.aides.melange) return; PR.aides.melange--; sauver(); majAides(); occupe = true;
  try{ const r = M.melanger(G); await jouerEtapes(r.etapes); await apresCoup(); }catch(err){ recuperer(err); }
}

/* ---------- Les gestes ---------- */
function cellule(e){ const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - V.ox) / V.cs), y = Math.floor((e.clientY - r.top - V.oy) / V.cs); return M.dedans(G, x, y) ? [x, y] : null; }
cv.addEventListener('pointerdown', e => {
  audio(); dernierGeste = horloge; indice = null; if(!G || occupe || G.fini || pausee) return; const c = cellule(e); if(!c) return;
  if(mode){ utiliserAide(c); return; }
  if(sel && voisines(sel, c)){ const a = sel; sel = null; tenter(a, c); return; }
  if(sel && sel[0] === c[0] && sel[1] === c[1]){ sel = null; return; }
  if(M.mobile(G.p[c[1]][c[0]])){ sel = c; SON.clic(); glisse = { c, x:e.clientX, y:e.clientY }; try{ cv.setPointerCapture(e.pointerId); }catch(x){} }
});
cv.addEventListener('pointermove', e => {
  if(!glisse || occupe || pausee) return; const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
  if(Math.hypot(dx, dy) > V.cs * .38){ const d = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)], a = glisse.c, b = [a[0] + d[0], a[1] + d[1]]; glisse = null; sel = null; tenter(a, b); }
});
const finGeste = () => { glisse = null; }; cv.addEventListener('pointerup', finGeste); cv.addEventListener('pointercancel', finGeste);
addEventListener('keydown', e => {
  if($('eJeu').hidden) return; kb = true;
  if(pausee){ if(e.key === 'Escape') reprendre(); return; }
  if(!G) return;
  const fl = { ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1] }[e.key];
  if(fl){ e.preventDefault(); if(occupe) return; if(sel){ const a = sel, b = [a[0] + fl[0], a[1] + fl[1]]; sel = null; tenter(a, b); } else { curseur = [clamp(curseur[0] + fl[0], 0, G.W - 1), clamp(curseur[1] + fl[1], 0, G.H - 1)]; } }
  else if(e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); if(occupe) return; if(mode){ utiliserAide(curseur); return; } if(sel){ sel = null; } else if(M.mobile(G.p[curseur[1]][curseur[0]])){ sel = curseur.slice(); SON.clic(); } }
  else if(e.key === '1') $('aMarteau').click(); else if(e.key === '2') $('aEclair').click(); else if(e.key === '3') $('aMelange').click();
  else if(e.key === 'Escape'){ if(sel || mode){ sel = null; mode = null; bandeau(null); majAides(); } else pause(); }
});
addEventListener('pointerdown', () => { kb = false; }, true);
function idle(){
  if(!G || G.fini || occupe || mode || $('eJeu').hidden) return;
  if(!indice && horloge - dernierGeste > 7000){ const c = M.coupsPossibles(G); if(c.length){ const [a, b] = c[Math.floor(Math.random() * c.length)]; indice = { a, b, t:0 }; } }
}
$('aMarteau').onclick = () => { audio(); if(occupe || !PR.aides.marteau) return; mode = mode === 'marteau' ? null : 'marteau'; majAides(); bandeau(mode ? '🔨 Touche la pièce à casser' : null, 0); };
$('aEclair').onclick = () => { audio(); if(occupe || !PR.aides.eclair) return; mode = mode === 'eclair' ? null : 'eclair'; majAides(); bandeau(mode ? '⚡ Touche une pièce : toute sa ligne disparaît' : null, 0); };
$('aMelange').onclick = () => { audio(); melangerAide(); };

/* ---------- Début et fin de niveau ---------- */
function lancer(n){
  audio(); niveauNum = n; const niv = NV.NIVEAUX[n - 1];
  G = M.creer(niv, 1 + Math.floor(Math.random() * 1e6)); aff = { chips:[] }; synchroHud();
  const mo = NV.MONDES[niv.monde]; paysage(niv.monde);
  $('jMonde').textContent = mo.nom; $('jNiveau').textContent = 'Niveau ' + n; construireObjs(); synchroHud(); majAides();
  $('eCarte').hidden = true; $('eJeu').hidden = false; ['vIntro', 'vFin', 'vPause'].forEach(i => $(i).hidden = true);
  mode = null; sel = null; indice = null; pausee = false; occupe = true; bandeau(null); PR.parties++; sauver();
  cadrer(); reconstruire();
  // les pièces tombent d'en haut
  const prom = []; for(const s of spr.values()){ const y1 = s.y, d = y1 + 4 + Math.random() * 2; s.y = -d; prom.push(attendre(s.x * 24 + (G.H - y1) * 20).then(() => tw(420 + y1 * 40, u => { s.y = -d + (y1 + d) * u; }, ease.rebond))); }
  Promise.all(prom).then(() => { occupe = false; dernierGeste = horloge; });
}
function objectifsTexte(niv){
  const co = niv.objectifs, l = [], puce = (kind, k, txt) => { const d = document.createElement('div'); d.className = 'obj'; d.appendChild(D.icone(kind, k)); const b = document.createElement('b'); b.textContent = txt; d.appendChild(b); return d; };
  const out = []; if(co.score) out.push(puce('score', 0, co.score.toLocaleString('fr-FR')));
  for(const [c, n] of Object.entries(co.collecte || {})) out.push(puce('p', +c, n));
  if(co.glace) out.push(puce('glace', 0, '×' + niv.forme.join('').split('').filter(ch => ch === 'g' || ch === 'G').length));
  if(co.neige) out.push(puce('neige', 0, '×' + niv.forme.join('').split('').filter(ch => 'nNM'.includes(ch)).length));
  if(co.cerises) out.push(puce('cerise', 0, co.cerises));
  return out;
}
function ouvrirIntro(n){
  audio(); const niv = NV.NIVEAUX[n - 1], mo = NV.MONDES[niv.monde], f = $('fIntro'), st = PR.etoiles[n] || 0;
  f.innerHTML = `<h3>${mo.ico} ${mo.nom}</h3><h2>Niveau ${n}</h2><p>${niv.coups} coups pour réussir :</p><div class="liste" id="iObjs"></div><p class="seuils" style="margin:4px 0;font-size:.86rem">⭐⭐ à <b>${niv.seuils[0].toLocaleString('fr-FR')}</b> points · ⭐⭐⭐ à <b>${niv.seuils[1].toLocaleString('fr-FR')}</b> points<br><small>Les points, plus ceux que rapportent les coups qui restent à la fin : gagne vite et fais des bonus !</small></p>${niv.aide ? `<div class="astuce">💡 ${niv.aide}</div>` : ''}<div class="etoilesFin" style="font-size:1.6rem;height:auto">${[1, 2, 3].map(i => `<i class="${i <= st ? 'ok' : ''}" style="transform:none">⭐</i>`).join('')}</div><button class="gros" id="bJouerN">Jouer</button><button class="gros gris" id="bFermerN">Retour à la carte</button>`;
  objectifsTexte(niv).forEach(d => $('iObjs').appendChild(d));
  $('vIntro').hidden = false; $('bJouerN').onclick = () => lancer(n); $('bFermerN').onclick = () => $('vIntro').hidden = true;
}
async function terminer(){
  await attendre(450); const gagne = G.fini === 'gagne', f = $('fFin');
  if(!gagne){
    SON.perdu(); const r = M.restant(G);
    f.innerHTML = `<h3>Niveau ${niveauNum}</h3><h2>Plus de coups !</h2><p>Il te manquait encore un peu pour réussir.</p><div class="liste" id="fObjs"></div>${PR.aides.jetons ? `<button class="gros or" id="bPlus">🎟️ +5 coups (${PR.aides.jetons} jeton${PR.aides.jetons > 1 ? 's' : ''})</button>` : ''}<button class="gros rose" id="bRejouer">Réessayer</button><button class="gros gris" id="bCarte">Carte</button>`;
    const l = $('fObjs');
    const puce = (kind, k, txt) => { const d = document.createElement('div'); d.className = 'obj'; d.appendChild(D.icone(kind, k)); const b = document.createElement('b'); b.textContent = txt; d.appendChild(b); l.appendChild(d); };
    if(r.score) puce('score', 0, r.score.toLocaleString('fr-FR')); for(const [c, n] of Object.entries(r.collecte || {})) if(n) puce('p', +c, n); if(r.glace) puce('glace', 0, r.glace); if(r.neige) puce('neige', 0, r.neige); if(r.cerises) puce('cerise', 0, r.cerises);
    $('vFin').hidden = false;
    const plus = $('bPlus'); if(plus) plus.onclick = () => { PR.aides.jetons--; sauver(); M.cinqCoups(G); synchroHud(); majAides(); $('vFin').hidden = true; occupe = false; bandeau('+5 coups !', 1500); };
    $('bRejouer').onclick = () => lancer(niveauNum); $('bCarte').onclick = () => ouvrirCarte();
    return;
  }
  SON.gagne();
  const etoiles = M.etoiles(G), bonus = G.coups * M.pts(G, 80), total = G.score + bonus, avant = PR.etoiles[niveauNum] || 0, avantTotal = totalEtoiles();
  PR.victoires++; PR.etoiles[niveauNum] = Math.max(avant, etoiles); PR.scores[niveauNum] = Math.max(PR.scores[niveauNum] || 0, total); PR.maxNiveau = Math.max(PR.maxNiveau, Math.min(NV.NIVEAUX.length, niveauNum + 1)); PR.combosMax = Math.max(PR.combosMax, G.combosMax);
  // un cadeau (marteau, éclair, mélange à tour de rôle) toutes les 5 étoiles gagnées
  let cadeau = ''; const gagnees = cadeauxDus() ;
  for(const k of gagnees){ PR.aides[k]++; cadeau += `${cadeau ? '<br>' : ''}🎁 5 étoiles de plus : +1 ${k === 'marteau' ? '🔨 marteau' : k === 'eclair' ? '⚡ éclair' : '🔀 mélange'}`; }
  if(etoiles === 3 && avant < 3){ PR.aides.jetons++; cadeau += `${cadeau ? '<br>' : ''}🎟️ 3 étoiles : +1 jeton (+5 coups)`; }
  sauver(); majAides();
  const suivant = niveauNum < NV.NIVEAUX.length;
  f.innerHTML = `<h3>Niveau ${niveauNum}</h3><h2>Bravo !</h2><div class="etoilesFin" id="fEtoiles"><i>⭐</i><i>⭐</i><i>⭐</i></div><div class="grandScore" id="fScore">0</div><p style="margin:2px 0;font-size:.86rem">${G.coupsRestants ? `dont <b>${(G.score - G.scoreVictoire).toLocaleString('fr-FR')}</b> points grâce aux <b>${G.coupsRestants}</b> coups restants<br>` : ''}${etoiles < 3 ? `Il fallait <b>${(etoiles < 2 ? G.niv.seuils[0] : G.niv.seuils[1]).toLocaleString('fr-FR')}</b> points pour ${etoiles < 2 ? 'les 2' : 'les 3'} étoiles.` : 'Parfait : 3 étoiles !'}</p>${cadeau ? `<div class="astuce">${cadeau}</div>` : ''}${suivant ? '<button class="gros" id="bSuivant">Niveau suivant</button>' : '<div class="astuce">🏆 Tu as terminé les 60 niveaux !</div>'}<button class="gros rose" id="bRejouer">Rejouer</button><button class="gros gris" id="bCarte">Carte</button>`;
  $('vFin').hidden = false;
  const el = [...$('fEtoiles').children]; el.forEach((s, i) => { if(i < etoiles) setTimeout(() => { s.classList.add('ok'); SON.etoile(i); }, 350 + i * 420); });
  const sc = $('fScore'); tw(900, u => { sc.textContent = Math.round(total * u).toLocaleString('fr-FR'); }, ease.out);
  if($('bSuivant')) $('bSuivant').onclick = () => { $('vFin').hidden = true; ouvrirCarte(); ouvrirIntro(niveauNum + 1); };
  $('bRejouer').onclick = () => lancer(niveauNum); $('bCarte').onclick = () => ouvrirCarte();
}

/* ---------- Pause, règles, son ---------- */
function pause(){
  if(!G || $('eJeu').hidden || pausee || G.fini) return; pausee = true;
  $('fPause').innerHTML = `<h2>Pause</h2><p>Niveau ${niveauNum}</p><button class="gros" id="bRepr">Reprendre</button><button class="gros rose" id="bRecom">Recommencer</button><button class="gros gris" id="bSon">${PR.son ? '🔊 Son activé' : '🔇 Son coupé'}</button><button class="gros gris" id="bQuit">Carte</button>`;
  $('vPause').hidden = false; $('bRepr').onclick = reprendre; $('bRecom').onclick = () => { $('vPause').hidden = true; pausee = false; lancer(niveauNum); };
  $('bSon').onclick = () => { basculerSon(); $('bSon').textContent = PR.son ? '🔊 Son activé' : '🔇 Son coupé'; }; $('bQuit').onclick = () => { pausee = false; ouvrirCarte(); };
}
function reprendre(){ pausee = false; $('vPause').hidden = true; dernierGeste = horloge; }
function basculerSon(){ PR.son = !PR.son; sauver(); $('bSonCarte').textContent = PR.son ? '🔊' : '🔇'; if(PR.son) audio(); }
$('bPause').onclick = () => { audio(); pause(); }; $('bSonCarte').onclick = basculerSon;
$('bAideCarte').onclick = () => $('vRegles').hidden = false; $('bRegleOk').onclick = () => { $('vRegles').hidden = true; ecrire('chalet-regles', true); };
document.addEventListener('visibilitychange', () => { if(document.hidden) pause(); });
addEventListener('resize', () => { cadrer(); tailleFond(); if(mondeVu != null){ const w = mondeVu; mondeVu = null; paysage(w); } });

// le paysage du monde, derrière le plateau (peint une fois dans paysages.js)
const PAY = window.CHALET_PAYSAGES; let mondeVu = null;
function paysage(w){
  const f = $('fond'), mo = NV.MONDES[w]; if(mondeVu === w) return; mondeVu = w;
  // sur un ciel sombre, les textes du haut passent en blanc
  const [R, V2, B] = [1, 3, 5].map(i => parseInt(mo.ciel[0].slice(i, i + 2), 16)); $('eJeu').classList.toggle('sombre', R * .3 + V2 * .59 + B * .11 < 118);
  f.style.background = `linear-gradient(180deg, ${mo.ciel[0]}, ${mo.ciel[1]})`; f.querySelector('.paysage')?.remove();
  try{ const c = PAY.toile(innerWidth, innerHeight, w, mo.ciel, false, devicePixelRatio || 1); c.className = 'paysage'; f.prepend(c); }catch(e){}
}

/* ---------- La carte des niveaux ---------- */
function ouvrirCarte(){
  G = null; ['vIntro', 'vFin', 'vPause'].forEach(i => $(i).hidden = true); $('eJeu').hidden = true; $('eCarte').hidden = false; pausee = false; occupe = false;
  const cur = Math.min(NV.NIVEAUX.length, PR.maxNiveau); $('sousTitre').textContent = `Niveau ${cur} · ⭐ ${totalEtoiles()} / ${NV.NIVEAUX.length * 3} · 🎁 dans ${prochainCadeau()} ⭐`; majAides();
  paysage(Math.floor((cur - 1) / 10));
  construireCarte(cur);
}
let vueCarte = null;
function construireCarte(cur){
  const box = $('defile'); box.innerHTML = ''; let courant = null;
  // les sections sont peintes quand elles arrivent à l'écran, et oubliées quand elles sont loin (24 grandes images, ce serait trop)
  if(vueCarte) vueCarte.disconnect();
  vueCarte = new IntersectionObserver(L => { for(const e of L){ const sec = e.target, w = +sec.dataset.w, a = sec.querySelector('.paysage'); if(e.isIntersecting){ if(!a) try{ const c = PAY.toile(sec.clientWidth, sec.clientHeight, w, NV.MONDES[w].ciel, true, devicePixelRatio || 1); c.className = 'paysage'; sec.prepend(c); }catch(x){} } else if(a) a.remove(); } }, { root:box, rootMargin:'900px 0px' });
  for(let w = NV.MONDES.length - 1; w >= 0; w--){
    const mo = NV.MONDES[w], sec = document.createElement('div'); sec.className = 'monde'; sec.dataset.w = w; sec.style.background = `linear-gradient(180deg, ${mo.ciel[0]}, ${mo.ciel[1]})`;
    const h = document.createElement('h2'); h.textContent = `${mo.ico} ${mo.nom}`; sec.appendChild(h);
    const pts = []; for(let i = 0; i < 10; i++){ const n = w * 10 + i + 1; pts.push({ n, x:50 + Math.sin(i * .95 + w * 1.3) * 28, y:960 - 70 - i * 84 }); }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'chemin'); svg.setAttribute('viewBox', '0 0 100 960'); svg.setAttribute('preserveAspectRatio', 'none');
    // le chemin : une trace damée dans la neige, avec son ombre et des pointillés
    const cour = pts.map((p, i) => { if(!i) return `M${p.x} 960 L${p.x} ${p.y}`; const a = pts[i - 1], m = (a.y + p.y) / 2; return `C${a.x} ${m} ${p.x} ${m} ${p.x} ${p.y}`; }).join(' ') + ` L${pts[9].x} 0`;
    for(const [c, l, d, dy] of [['rgba(40,60,120,.28)', 30, '', 4], ['#FFFFFF', 28, '', 0], ['#DDE8FA', 20, '', 0], ['#FF7AA8', 4, '1 13', 0]]){ const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q.setAttribute('d', cour); q.setAttribute('fill', 'none'); q.setAttribute('stroke', c); q.setAttribute('stroke-width', l); q.setAttribute('stroke-linecap', 'round'); q.setAttribute('vector-effect', 'non-scaling-stroke'); if(d) q.setAttribute('stroke-dasharray', d); if(dy) q.setAttribute('transform', `translate(0 ${dy})`); svg.appendChild(q); }
    sec.appendChild(svg);
    for(const p of pts){
      const b = document.createElement('button'), st = PR.etoiles[p.n] || 0, clos = p.n > PR.maxNiveau;
      b.className = 'noeud ' + (clos ? 'clos' : p.n === cur && !(p.n in PR.etoiles) ? 'ici' : p.n in PR.etoiles ? 'fait' : 'ici'); b.style.left = p.x + '%'; b.style.top = p.y + 'px'; b.textContent = clos ? '🔒' : p.n;
      if(!clos && p.n in PR.etoiles){ const e = document.createElement('span'); e.className = 'etoiles'; e.textContent = '⭐'.repeat(st) + '☆'.repeat(3 - st); b.appendChild(e); }
      if(!clos) b.onclick = () => { audio(); SON.clic(); ouvrirIntro(p.n); }; else b.onclick = () => toast('Termine les niveaux d\'avant pour débloquer celui-ci');
      if(p.n === cur) courant = b; sec.appendChild(b);
    }
    box.appendChild(sec); vueCarte.observe(sec);
  }
  requestAnimationFrame(() => { if(courant) box.scrollTop = Math.max(0, courant.offsetTop + courant.parentElement.offsetTop - box.clientHeight / 2); });
}
function toast(t){ const d = document.createElement('div'); d.className = 'bandeau'; d.style.position = 'fixed'; d.style.top = 'calc(var(--barre-statut) + 70px)'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); }

/* ---------- Démarrage ---------- */
tailleFond(); requestAnimationFrame(boucle); $('bSonCarte').textContent = PR.son ? '🔊' : '🔇';
ouvrirCarte(); if(!lire('chalet-regles', false)) setTimeout(() => { $('vRegles').hidden = false; }, 400);
window.Chalet = { etat:() => ({ occupe, pausee, anims:anims.length, effets:effets.length, mode, sel, fin:G && G.fini, vFin:!$('vFin').hidden, intro:!$('vIntro').hidden }), get G(){ return G; }, M, NV, PR, lancer, reconstruire, tenter, ouvrirCarte, pause, reprendre, jouerEtapes, get spr(){ return spr; }, get vis(){ return vis; }, get aff(){ return aff; }, attendreCalme:() => new Promise(r => { const t = setInterval(() => { if(!occupe){ clearInterval(t); r(); } }, 30); }), get occupe(){ return occupe; } };
if('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js').catch(() => {}));
if('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if(!window.ddRecharge){ window.ddRecharge = true; location.reload(); } });
})();
