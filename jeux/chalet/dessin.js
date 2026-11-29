/* Chalet Crush : tous les dessins, faits au pinceau (aucune image à télécharger) : six gourmandises brillantes, leurs rayures et leurs bombes,
   le super-bonus, la cerise, la neige et la glace. Chaque dessin est fait dans un carré de 100 × 100 puis rangé dans un petit canevas. */
window.CHALET_DESSIN = (() => {
  const TAU = Math.PI * 2;
  const NOMS = ['Fromage', 'Myrtille', 'Fraise', 'Menthe', 'Orange', 'Chocolat'];
  const COUL = [
    { c:'#FFC93C', h:'#FFE98A', b:'#D9901A', ink:'#8A5A08' },     // fromage
    { c:'#9456E6', h:'#D2B0FF', b:'#5A27AE', ink:'#33105E' },     // myrtille
    { c:'#F2455F', h:'#FF9AA8', b:'#B8203A', ink:'#6E0F22' },     // fraise
    { c:'#3FCB82', h:'#9AF0C0', b:'#1D9658', ink:'#0E5E36' },     // menthe
    { c:'#FF9433', h:'#FFC98A', b:'#D4640C', ink:'#7E3A06' },     // orange
    { c:'#A9683C', h:'#D9A070', b:'#6E3E1C', ink:'#3E2010' },     // chocolat
  ];
  const mel = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

  /* ---------- Les six formes (dans un carré de 100) ---------- */
  const FORMES = [
    // 0 : une part de fromage (un coin arrondi avec des trous)
    g => { g.moveTo(14, 74); g.quadraticCurveTo(8, 74, 12, 66); g.lineTo(44, 18); g.quadraticCurveTo(50, 10, 56, 18); g.lineTo(88, 66); g.quadraticCurveTo(92, 74, 86, 74); g.closePath(); },
    // 1 : une tarte à la myrtille (cercle festonné)
    g => { const n = 10; for(let i = 0; i <= n * 2; i++){ const a = i / (n * 2) * TAU, r = i % 2 ? 36 : 41; const x = 50 + Math.cos(a) * r, y = 50 + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); },
    // 2 : une fraise (cœur arrondi, pointe en bas)
    g => { g.moveTo(50, 86); g.bezierCurveTo(14, 62, 8, 36, 24, 26); g.bezierCurveTo(36, 18, 46, 24, 50, 32); g.bezierCurveTo(54, 24, 64, 18, 76, 26); g.bezierCurveTo(92, 36, 86, 62, 50, 86); g.closePath(); },
    // 3 : un bonbon à la menthe (ovale avec des papillotes)
    g => { g.moveTo(8, 34); g.lineTo(26, 46); g.bezierCurveTo(30, 28, 70, 28, 74, 46); g.lineTo(92, 34); g.lineTo(88, 66); g.lineTo(74, 54); g.bezierCurveTo(70, 72, 30, 72, 26, 54); g.lineTo(12, 66); g.closePath(); },
    // 4 : une tranche d'orange (disque)
    g => { g.arc(50, 50, 40, 0, TAU); },
    // 5 : une tablette de chocolat (carré arrondi)
    g => { rr(g, 14, 14, 72, 72, 14); },
  ];
  /* ---------- Le rendu « bonbon brillant » : des volumes bombés, une lumière qui vient d'en haut à gauche, un reflet glacé, un fin contour de la même teinte ---------- */
  const sombre = (c, t) => mel(c, '#000000', t);
  const forme = (g, k) => { g.beginPath(); FORMES[k](g); };
  // le volume : un dégradé rond (clair en haut à gauche, foncé sur le bord bas), un peu de lumière réfléchie en bas
  function volume(g, k, c){
    g.save(); forme(g, k); g.clip();
    const d = g.createRadialGradient(36, 30, 4, 52, 54, 62); d.addColorStop(0, mel(c.h, '#FFFFFF', .2)); d.addColorStop(.2, mel(c.h, c.c, .55)); d.addColorStop(.48, c.c); d.addColorStop(.82, mel(c.c, c.b, .7)); d.addColorStop(1, sombre(c.b, .12)); g.fillStyle = d; g.fillRect(0, 0, 100, 100);
    const o = g.createLinearGradient(0, 50, 0, 96); o.addColorStop(0, 'rgba(0,0,0,0)'); o.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = o; g.fillRect(0, 0, 100, 100);
    const r = g.createRadialGradient(54, 94, 2, 54, 94, 34); r.addColorStop(0, 'rgba(255,255,255,.38)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 56, 100, 44);
    g.restore();
  }
  // le contour fin et le reflet : un grand éclat glacé, un petit point brillant, un filet de lumière sur le bord haut
  function reflet(g, k, c){
    g.strokeStyle = sombre(c.b, .45); g.lineWidth = 3; g.lineJoin = 'round'; forme(g, k); g.stroke();
    g.save(); forme(g, k); g.clip();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(50, 52, 40, Math.PI * 1.08, Math.PI * 1.45); g.stroke();
    g.restore();
    const e = g.createLinearGradient(24, 24, 44, 44); e.addColorStop(0, 'rgba(255,255,255,.95)'); e.addColorStop(1, 'rgba(255,255,255,.25)');
    g.fillStyle = e; g.beginPath(); g.ellipse(35, 32, 13, 6.5, -.62, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(23, 44, 2.8, 0, TAU); g.fill();
  }
  // une petite boule brillante (baies, graines…)
  const perle = (g, x, y, r, col) => { const d = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); d.addColorStop(0, mel(col, '#FFFFFF', .7)); d.addColorStop(.5, col); d.addColorStop(1, sombre(col, .35)); g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(x - r * .35, y - r * .4, r * .22, 0, TAU); g.fill(); };
  function dessinGourmandise(g, k, c, opt = {}){
    // l'ombre au sol
    g.fillStyle = 'rgba(30,20,60,.25)'; g.beginPath(); g.ellipse(50, 91, 30, 5, 0, 0, TAU); g.fill();
    volume(g, k, c);
    // les détails propres à chaque gourmandise
    g.save(); forme(g, k); g.clip();
    if(k === 0){ for(const [x, y, r] of [[40, 52, 7], [60, 60, 5.5], [48, 36, 4.5], [66, 48, 3.5]]){ g.fillStyle = sombre(c.b, .35); g.beginPath(); g.ellipse(x, y, r, r * .9, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,240,170,.6)'; g.beginPath(); g.ellipse(x + r * .2, y + r * .45, r * .8, r * .4, 0, 0, TAU); g.fill(); g.fillStyle = sombre(c.b, .5); g.beginPath(); g.ellipse(x - r * .15, y - r * .2, r * .7, r * .55, 0, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 4; g.beginPath(); g.moveTo(14, 68); g.lineTo(86, 68); g.stroke(); }                                       // la croûte
    if(k === 1){ const d = g.createRadialGradient(46, 44, 2, 50, 50, 26); d.addColorStop(0, '#6A35C0'); d.addColorStop(1, '#2A0F66'); g.fillStyle = d; g.beginPath(); g.arc(50, 50, 25, 0, TAU); g.fill();
      for(const [x, y] of [[42, 43], [56, 41], [50, 53], [61, 55], [40, 56], [48, 63]]) perle(g, x, y, 4.4, '#B58CFF');
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.4; g.beginPath(); g.arc(50, 50, 30, 0, TAU); g.stroke(); }                                              // le bord de la tarte
    if(k === 2){ for(const [x, y] of [[38, 44], [50, 40], [62, 44], [44, 56], [56, 56], [50, 68], [34, 56], [66, 56]]){ g.fillStyle = sombre(c.b, .35); g.beginPath(); g.ellipse(x, y + .8, 2.6, 3.4, 0, 0, TAU); g.fill(); g.fillStyle = '#FFEFB0'; g.beginPath(); g.ellipse(x, y, 2.2, 3, 0, 0, TAU); g.fill(); } }
    if(k === 3){ g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = 7; g.lineCap = 'round'; for(const dx of [-15, 2, 19]){ g.beginPath(); g.moveTo(34 + dx, 30); g.lineTo(46 + dx, 72); g.stroke(); } }
    if(k === 4){ const d = g.createRadialGradient(44, 42, 2, 50, 50, 34); d.addColorStop(0, '#FFE0A0'); d.addColorStop(.6, '#FFAE45'); d.addColorStop(1, '#F08418'); g.fillStyle = d; g.beginPath(); g.arc(50, 50, 33, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,250,230,.9)'; g.lineWidth = 3.2; g.lineCap = 'round'; for(let i = 0; i < 8; i++){ const a = i / 8 * TAU + .2; g.beginPath(); g.moveTo(50 + Math.cos(a) * 4, 50 + Math.sin(a) * 4); g.lineTo(50 + Math.cos(a) * 33, 50 + Math.sin(a) * 33); g.stroke(); }
      g.lineWidth = 3; g.beginPath(); g.arc(50, 50, 33, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; for(const [x, y] of [[38, 42], [60, 40], [62, 60], [40, 60], [50, 30]]){ g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill(); } }
    if(k === 5){ for(const [x, y] of [[20, 20], [53, 20], [20, 53], [53, 53]]){ const d = g.createLinearGradient(x, y, x + 27, y + 27); d.addColorStop(0, mel(c.h, '#FFFFFF', .15)); d.addColorStop(1, c.c); g.fillStyle = d; rr(g, x, y, 27, 27, 6); g.fill(); g.strokeStyle = sombre(c.b, .5); g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 4, y + 22); g.lineTo(x + 4, y + 4); g.lineTo(x + 22, y + 4); g.stroke(); } }
    // une rayure : de larges bandes claires, bien lumineuses
    if(opt.rayures){ g.fillStyle = 'rgba(255,255,255,.78)'; for(let i = 0; i < 4; i++){ const o = 14 + i * 22; if(opt.rayures === 'v') g.fillRect(o, 0, 9, 100); else g.fillRect(0, o, 100, 9); } g.fillStyle = 'rgba(0,0,0,.12)'; for(let i = 0; i < 4; i++){ const o = 14 + i * 22 + 9; if(opt.rayures === 'v') g.fillRect(o, 0, 2, 100); else g.fillRect(0, o, 100, 2); } }
    g.restore();
    if(k === 2){ for(const [dx, rot] of [[-12, -.7], [0, 0], [12, .7]]){ g.save(); g.translate(50 + dx, 26); g.rotate(rot); const d = g.createLinearGradient(-6, -12, 6, 8); d.addColorStop(0, '#7BE87A'); d.addColorStop(1, '#1F9A42'); g.fillStyle = d; g.strokeStyle = '#146A30'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(0, -2, 6, 11, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(-1.8, -6, 1.6, 4.4, 0, 0, TAU); g.fill(); g.restore(); } }
    if(opt.papillote) papillote(g, c);
    reflet(g, k, c);
  }
  // une bombe : le bonbon est emballé dans du papier froissé tordu de chaque côté, avec une étincelle dorée
  function papillote(g, c){
    for(const sd of [-1, 1]){
      const x0 = 50 + sd * 33, x1 = 50 + sd * 49;
      g.save(); g.beginPath(); g.moveTo(x0, 40); g.lineTo(x1 - sd * 1, 20); g.lineTo(x1 - sd * 5, 30); g.lineTo(x1, 36); g.lineTo(x1 - sd * 4, 44); g.lineTo(x1 + sd * 1, 50); g.lineTo(x1 - sd * 4, 56); g.lineTo(x1, 64); g.lineTo(x1 - sd * 5, 70); g.lineTo(x1 - sd * 1, 80); g.lineTo(x0, 60); g.closePath();
      const d = g.createLinearGradient(x0, 20, x1, 80); d.addColorStop(0, mel(c.h, '#FFFFFF', .55)); d.addColorStop(.5, c.h); d.addColorStop(1, c.c); g.fillStyle = d; g.fill(); g.strokeStyle = sombre(c.b, .45); g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.lineCap = 'round'; for(const [y, e] of [[34, 6], [44, 9], [56, 9], [66, 6]]){ g.beginPath(); g.moveTo(x0 + sd * 3, y); g.lineTo(x1 - sd * e, y + (y < 50 ? -4 : 4)); g.stroke(); }
      g.restore();
    }
    étincelle(g, 74, 24, 10);
  }
  function étincelle(g, x, y, r){ g.fillStyle = '#FFFFFF'; g.strokeStyle = 'rgba(255,230,120,.9)'; g.lineWidth = 1.5; g.beginPath(); for(let i = 0; i < 8; i++){ const a = i / 8 * TAU, rad = i % 2 ? r * .35 : r; const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fill(); g.stroke(); }
  // le super-bonus : une boule de chocolat noir couverte de vermicelles de toutes les couleurs
  function dessinSuper(g, t = 0){
    g.fillStyle = 'rgba(30,20,60,.25)'; g.beginPath(); g.ellipse(50, 91, 31, 5, 0, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.arc(50, 50, 41, 0, TAU); g.clip();
    const d = g.createRadialGradient(36, 30, 3, 52, 52, 56); d.addColorStop(0, '#9A5A38'); d.addColorStop(.3, '#6B3A1E'); d.addColorStop(.75, '#3A1C0E'); d.addColorStop(1, '#1E0C06'); g.fillStyle = d; g.fillRect(0, 0, 100, 100);
    const COL = ['#FF4F87', '#FFC93C', '#3FCB82', '#5EC8FF', '#9B7BFF', '#FF9433', '#FFFFFF'];
    g.lineCap = 'round';
    for(let i = 0; i < 26; i++){
      const a0 = i * 2.399963 + t * .35, r = 10 + 33 * Math.sqrt((i + .5) / 26), x = 50 + Math.cos(a0) * r, y = 50 + Math.sin(a0) * r, an = i * 1.7 + t, col = COL[i % COL.length];
      g.strokeStyle = sombre(col, .4); g.lineWidth = 6.2; g.beginPath(); g.moveTo(x - Math.cos(an) * 4, y - Math.sin(an) * 4 + .8); g.lineTo(x + Math.cos(an) * 4, y + Math.sin(an) * 4 + .8); g.stroke();
      g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.moveTo(x - Math.cos(an) * 4, y - Math.sin(an) * 4); g.lineTo(x + Math.cos(an) * 4, y + Math.sin(an) * 4); g.stroke();
    }
    const o = g.createLinearGradient(0, 50, 0, 96); o.addColorStop(0, 'rgba(0,0,0,0)'); o.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = o; g.fillRect(0, 0, 100, 100);
    g.restore();
    g.strokeStyle = '#2A1208'; g.lineWidth = 3; g.beginPath(); g.arc(50, 50, 41, 0, TAU); g.stroke();
    g.save(); g.beginPath(); g.arc(50, 50, 41, 0, TAU); g.clip(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(50, 52, 38, Math.PI * 1.08, Math.PI * 1.45); g.stroke(); g.restore();
    const e = g.createLinearGradient(24, 24, 44, 44); e.addColorStop(0, 'rgba(255,255,255,.9)'); e.addColorStop(1, 'rgba(255,255,255,.2)'); g.fillStyle = e; g.beginPath(); g.ellipse(34, 30, 13, 6.5, -.62, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(23, 43, 2.8, 0, TAU); g.fill();
  }
  function dessinCerise(g){
    g.fillStyle = 'rgba(40,20,10,.18)'; g.beginPath(); g.ellipse(50, 90, 30, 5, 0, 0, TAU); g.fill();
    g.strokeStyle = '#2E7A32'; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(34, 62); g.quadraticCurveTo(40, 30, 58, 14); g.moveTo(66, 60); g.quadraticCurveTo(62, 30, 58, 14); g.stroke();
    g.fillStyle = '#3FBF4A'; g.strokeStyle = '#1E6A24'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(70, 17, 14, 7, -.35, 0, TAU); g.fill(); g.stroke();
    for(const [x, y] of [[32, 68], [68, 66]]){ const d = g.createRadialGradient(x - 7, y - 8, 2, x, y, 20); d.addColorStop(0, '#FF8A98'); d.addColorStop(.55, '#E8203F'); d.addColorStop(1, '#9E1028'); g.fillStyle = d; g.strokeStyle = '#6E0A1C'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 19, 0, TAU); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - 7, y - 8, 5, 3, -.7, 0, TAU); g.fill(); }
  }
  // un bloc de neige : pv = nombre de couches restantes (1 à 3)
  function dessinNeige(g, pv){
    g.fillStyle = 'rgba(40,60,100,.2)'; g.beginPath(); g.ellipse(50, 92, 36, 5, 0, 0, TAU); g.fill();
    for(let i = 0; i < pv; i++){ const o = (pv - 1 - i) * 4; g.save(); g.translate(0, -o); const d = g.createLinearGradient(0, 8, 0, 92); d.addColorStop(0, '#FFFFFF'); d.addColorStop(.6, '#E4F1FF'); d.addColorStop(1, '#B6D2F0'); g.fillStyle = d; g.strokeStyle = '#3E6AA6'; g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(14, 78); g.quadraticCurveTo(6, 56, 16, 44); g.quadraticCurveTo(14, 26, 30, 24); g.quadraticCurveTo(42, 10, 58, 22); g.quadraticCurveTo(78, 16, 84, 38); g.quadraticCurveTo(96, 54, 86, 78); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(36, 34 - (pv - 1) * 4, 11, 5.5, -.5, 0, TAU); g.fill();
    if(pv === 1){ g.strokeStyle = 'rgba(80,120,170,.55)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(56, 40); g.lineTo(50, 54); g.lineTo(60, 62); g.lineTo(54, 76); g.stroke(); }
    g.fillStyle = '#7FA2CC'; for(const [x, y] of [[34, 58], [64, 54], [48, 70]]){ g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); }
  }
  // la glace sous une case (n = 1 ou 2 couches) : une dalle bleue bien visible avec un épais cadre clair ; la double glace est plus foncée, avec un second cadre
  function dessinGlace(g, n){
    g.save(); rr(g, 2, 2, 96, 96, 14); g.clip();
    const d = g.createLinearGradient(0, 0, 100, 100);
    if(n > 1){ d.addColorStop(0, 'rgba(70,150,235,.95)'); d.addColorStop(.5, 'rgba(120,190,250,.92)'); d.addColorStop(1, 'rgba(40,105,205,.96)'); }
    else { d.addColorStop(0, 'rgba(130,208,255,.88)'); d.addColorStop(.5, 'rgba(190,232,255,.8)'); d.addColorStop(1, 'rgba(100,185,250,.9)'); }
    g.fillStyle = d; g.fillRect(0, 0, 100, 100);
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; for(const [a, b, c2, d2] of [[8, 72, 38, 40], [52, 96, 92, 52], [62, 10, 90, 26]]){ g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d2); g.stroke(); }
    g.restore();
    g.strokeStyle = n > 1 ? '#0E4A9A' : '#2F8FDA'; g.lineWidth = 6; rr(g, 3, 3, 94, 94, 14); g.stroke();             // le cadre
    g.strokeStyle = n > 1 ? '#EAF6FF' : '#FFFFFF'; g.lineWidth = 3; rr(g, 7, 7, 86, 86, 11); g.stroke();             // le liseré clair
    if(n > 1){ g.strokeStyle = '#7FC4FF'; g.lineWidth = 3; rr(g, 12, 12, 76, 76, 8); g.stroke(); }
  }
  // par-dessus la gourmandise : un voile givré, un reflet et des cristaux (pour qu'on voie bien qu'elle est prise dans la glace)
  function dessinGlaceHaut(g, n){
    g.save(); rr(g, 3, 3, 94, 94, 13); g.clip();
    g.fillStyle = n > 1 ? 'rgba(140,200,255,.34)' : 'rgba(190,232,255,.3)'; g.fillRect(0, 0, 100, 100);
    const r = g.createLinearGradient(0, 0, 100, 100); r.addColorStop(0, 'rgba(255,255,255,.7)'); r.addColorStop(.35, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 100, 100);
    g.restore();
    g.fillStyle = '#FFFFFF'; for(const [x, y, k] of [[18, 20, 7], [82, 78, 6], [80, 22, 4]]){ g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k * .35, y - k * .35); g.lineTo(x + k, y); g.lineTo(x + k * .35, y + k * .35); g.lineTo(x, y + k); g.lineTo(x - k * .35, y + k * .35); g.lineTo(x - k, y); g.lineTo(x - k * .35, y - k * .35); g.closePath(); g.fill(); }
  }
  const dessinFond = (g, clair) => { g.fillStyle = clair ? 'rgba(190,215,255,.30)' : 'rgba(150,185,255,.16)'; rr(g, 1.5, 1.5, 97, 97, 12); g.fill(); };

  /* ---------- La réserve de dessins, à la taille de la case ---------- */
  function creerSprites(px){
    const S = {}, fab = (f, grand = 1) => { const c = toile(Math.round(px * grand), Math.round(px * grand)), g = c.getContext('2d'); g.scale(px * grand / 100, px * grand / 100); g.lineJoin = 'round'; g.lineCap = 'round'; f(g); return c; };
    S.piece = []; S.rh = []; S.rv = []; S.bo = [];
    for(let k = 0; k < 6; k++){
      const c = COUL[k];
      S.piece.push(fab(g => dessinGourmandise(g, k, c)));
      S.rh.push(fab(g => dessinGourmandise(g, k, c, { rayures:'h' })));
      S.rv.push(fab(g => dessinGourmandise(g, k, c, { rayures:'v' })));
      S.bo.push(fab(g => { g.save(); g.translate(50, 50); g.scale(.78, .78); g.translate(-50, -50); dessinGourmandise(g, k, c); g.restore(); papillote(g, c); }));
    }
    S.su = [0, 1, 2, 3, 4, 5, 6, 7].map(i => fab(g => dessinSuper(g, i / 8 * TAU)));
    S.cerise = fab(dessinCerise);
    S.neige = [null, fab(g => dessinNeige(g, 1)), fab(g => dessinNeige(g, 2)), fab(g => dessinNeige(g, 3))];
    S.glace = [null, fab(g => dessinGlace(g, 1)), fab(g => dessinGlace(g, 2))];
    S.glaceH = [null, fab(g => dessinGlaceHaut(g, 1)), fab(g => dessinGlaceHaut(g, 2))];
    S.fond = [fab(g => dessinFond(g, false)), fab(g => dessinFond(g, true))];
    return S;
  }
  // de petites icônes pour les objectifs (carré de 100)
  const icone = (kind, k) => { const c = toile(64, 64), g = c.getContext('2d'); g.scale(.64, .64); g.lineJoin = 'round'; g.lineCap = 'round';
    if(kind === 'p') dessinGourmandise(g, k, COUL[k]); else if(kind === 'cerise') dessinCerise(g); else if(kind === 'neige') dessinNeige(g, 1); else if(kind === 'glace'){ g.fillStyle = '#EAF6FF'; rr(g, 6, 6, 88, 88, 16); g.fill(); dessinGlace(g, 1); } else if(kind === 'score'){ g.fillStyle = '#FFD23F'; g.strokeStyle = '#B8860B'; g.lineWidth = 4; g.beginPath(); for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 20 : 44; const x = 50 + Math.cos(a) * r, y = 52 + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fill(); g.stroke(); }
    return c; };
  return { creerSprites, icone, COUL, NOMS, mel };
})();
