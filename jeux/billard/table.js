/* Billard : le dessin de la table et des boules.
   table(…)  : la salle, le bois verni, le drap éclairé par les lampes, les bandes en relief et les poches, peints une fois pour toutes ;
   boule(…)  : une vraie sphère calculée point par point (la couleur, la bande et le numéro tournent avec la boule, les lampes se reflètent dessus) ;
   rouler(…) : fait tourner la boule selon son roulement ; queue(…) : la queue avec son bois, son filetage et son procédé. */
window.BILLARD_DESSIN = (() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, lisse = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const br = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };

  /* ---------- Les matières : un morceau de drap, un morceau de bois ---------- */
  const memo = {}; const toile = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const pix = (w, h, f) => { const c = toile(w, h), q = c.getContext('2d'), I = q.createImageData(w, h), D = I.data; for(let j = 0; j < h; j++) for(let i = 0; i < w; i++){ const p = f(i, j), k = (j * w + i) * 4; D[k] = p[0]; D[k + 1] = p[1]; D[k + 2] = p[2]; D[k + 3] = p[3] ?? 255; } q.putImageData(I, 0, 0); return c; };
  const drap = () => memo.drap || (memo.drap = pix(256, 256, (x, y) => { const v = (h2(x, y) - .5) * 34 + (h2(x >> 1, y >> 1) - .5) * 18 + Math.sin(x * 1.57) * 5 + Math.sin(y * 1.57) * 5; return v > 0 ? [255, 255, 255, v * 1.3] : [0, 0, 0, -v * 1.6]; }));
  const bois = (c1, c2) => memo[c1 + c2] || (memo[c1 + c2] = (() => { const A = rgb(c1), B = rgb(c2); return pix(512, 96, (x, y) => { const o = br(x * .008, y * .05) * 7, v = Math.sin((y * .24 + o + br(x * .02, y * .4) * 1.2) * 2.4) * .5 + .5, f = br(x * .05, y * 1.4), n = br(x * .5, y * .9), k = clamp(v * .6 + f * .42, 0, 1), s = f < .2 ? -26 : 0; return [mix(A[0], B[0], k) + s + n * 12, mix(A[1], B[1], k) + s + n * 8, mix(A[2], B[2], k) + s + n * 5]; }); })());

  /* ---------- La table ----------
     V : { m (repère de la table → écran), S, portrait } ; T : la table (physique) ; type : 'pool' ou 'carambole' ; BOIS : la largeur du cadre */
  function table(W, H, dpr, V, T, tab, type, BOIS){
    const c = toile(W * dpr, H * dpr), g = c.getContext('2d'), L = T.L, l = T.l, R = T.R, r = alea(5); g.scale(dpr, dpr);
    // la salle : un parquet sombre et la lumière de la lampe
    const p = bois('#2A1B13', '#3B271B'), la = 54; for(let y = -20, k = 0; y < H; y += la, k++){ let x = -r() * 260; while(x < W){ const lg = 190 + r() * 150; g.drawImage(p, r() * 200, r() * 40, 300, 50, x, y, lg, la); g.fillStyle = `rgba(0,0,0,${.06 + r() * .26})`; g.fillRect(x, y, lg, la); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x + lg - 1.4, y, 1.4, la); x += lg; } g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, y + la - 1.4, W, 1.4); }
    const cx = V.x0 + V.lw / 2, cy = V.y0 + V.lh / 2, gr = Math.max(V.lw, V.lh), li = g.createRadialGradient(cx, cy, gr * .2, cx, cy, gr * .95); li.addColorStop(0, 'rgba(255,214,150,.16)'); li.addColorStop(.6, 'rgba(20,10,4,.35)'); li.addColorStop(1, 'rgba(6,3,2,.86)'); g.fillStyle = li; g.fillRect(0, 0, W, H);
    // l'ombre de la table sur le parquet
    g.save(); g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 30 * dpr; g.shadowOffsetY = 12 * dpr; g.fillStyle = '#1C0F08'; g.beginPath(); g.roundRect(V.x0, V.y0, V.lw, V.lh, .05 * V.S); g.fill(); g.restore();
    g.save(); g.transform(...V.m); g.lineJoin = 'round';
    /* le cadre en bois verni : quatre côtés, le fil du bois dans la longueur, une arête claire et une arête sombre */
    const B = BOIS, w = bois('#4A2110', '#8E4A22'); g.save(); g.beginPath(); g.roundRect(-B, -B, L + 2 * B, l + 2 * B, .05); g.clip();
    for(const y of [-B, l]) g.drawImage(w, 0, 0, 512, 96, -B, y, L + 2 * B, B); for(const [x, s] of [[-B, 1], [L, 1]]){ g.save(); g.beginPath(); g.moveTo(x, x < 0 ? -B : 0); g.lineTo(x + B, x < 0 ? 0 : -B); g.lineTo(x + B, x < 0 ? l : l + B); g.lineTo(x, x < 0 ? l + B : l); g.clip(); g.translate(x + B, -B); g.rotate(Math.PI / 2); g.drawImage(w, 0, 0, 512, 96, 0, 0, l + 2 * B, B); g.restore(); }
    const ecr = V.portrait ? [1, 0] : [0, 1];       // sur l'écran, la lumière vient d'en haut
    const arete = (o, e, co) => { g.strokeStyle = co; g.lineWidth = e; g.beginPath(); g.roundRect(-B + o, -B + o, L + 2 * (B - o), l + 2 * (B - o), .05 - o * .4); g.stroke(); }; arete(.004, .008, 'rgba(255,206,150,.38)'); arete(.013, .004, 'rgba(0,0,0,.3)'); arete(B - .012, .012, 'rgba(20,8,2,.55)');
    { const d = g.createLinearGradient(ecr[0] * -B, ecr[1] * -B, ecr[0] * (L + B), ecr[1] * (l + B)); d.addColorStop(0, 'rgba(255,225,180,.3)'); d.addColorStop(.12, 'rgba(255,220,170,.05)'); d.addColorStop(.9, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = d; g.fillRect(-B, -B, L + 2 * B, l + 2 * B); } g.restore();
    // le drap, éclairé par trois lampes
    const [t1, t2] = [tab.tapis, tab.tapis2]; g.fillStyle = t1; g.fillRect(-.034, -.034, L + .068, l + .068); for(const x of type === 'pool' ? [.2, .5, .8] : [.25, .75]){ const d = g.createRadialGradient(L * x, l / 2, .05, L * x, l / 2, l * .78); d.addColorStop(0, 'rgba(255,250,214,.2)'); d.addColorStop(1, 'rgba(255,250,214,0)'); g.fillStyle = d; g.fillRect(-.034, -.034, L + .068, l + .068); }
    { const d = g.createRadialGradient(L / 2, l / 2, l * .4, L / 2, l / 2, L * .66); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(0,14,8,.5)'); g.fillStyle = d; g.fillRect(-.034, -.034, L + .068, l + .068); }
    g.save(); g.beginPath(); g.rect(-.034, -.034, L + .068, l + .068); g.clip(); const e = 256 / (V.S * dpr); g.globalAlpha = .5; for(let x = -.034; x < L + .04; x += e) for(let y = -.034; y < l + .04; y += e) g.drawImage(drap(), x, y, e, e); g.globalAlpha = 1; g.restore();
    // les marques du drap : la ligne de casse, les mouches
    g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = .004; if(type === 'pool'){ g.beginPath(); g.moveTo(L / 4, 0); g.lineTo(L / 4, l); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.5)'; for(const [x, y] of type === 'pool' ? [[L * .75, l / 2], [L / 4, l / 2]] : [[L / 4, l / 2], [L * .75, l / 2], [L / 2, l / 2]]){ g.beginPath(); g.arc(x, y, .0055, 0, 7); g.fill(); }
    /* les bandes : un boudin de drap entre le nez (là où les boules rebondissent) et le bois, en relief, avec son ombre sur le tapis */
    const n0 = Math.min(.034, B * .45), boudins = T.seg.filter(([x1, y1, x2, y2]) => Math.hypot(x2 - x1, y2 - y1) > .2), F = rgb(t1), ton = k => `rgb(${F.map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))).join()})`;
    for(const [x1, y1, x2, y2] of boudins){ const hz = Math.abs(y1 - y2) < .01, deh = hz ? (y1 < l / 2 ? -1 : 1) : (x1 < L / 2 ? -1 : 1), nx = hz ? 0 : deh, ny = hz ? deh : 0, a = [Math.min(x1, x2), Math.min(y1, y2)], b = [Math.max(x1, x2), Math.max(y1, y2)], ch = type === 'pool' ? .036 : 0, ex = hz ? ch : 0, ey = hz ? 0 : ch, Q = [a, b, [b[0] + ex + nx * n0 * (hz ? 0 : 1), b[1] + ey + ny * n0 * (hz ? 1 : 0)], [a[0] - ex + nx * n0 * (hz ? 0 : 1), a[1] - ey + ny * n0 * (hz ? 1 : 0)]];
      // l'ombre portée du côté opposé à la lumière
      const om = (hz ? (ecr[1] * -deh) : (ecr[0] * -deh)), d0 = g.createLinearGradient(a[0], a[1], a[0] - nx * .05, a[1] - ny * .05); d0.addColorStop(0, `rgba(0,10,6,${om > 0 ? .55 : .3})`); d0.addColorStop(1, 'rgba(0,10,6,0)'); g.fillStyle = d0; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(b[0] - nx * .05, b[1] - ny * .05); g.lineTo(a[0] - nx * .05, a[1] - ny * .05); g.fill();
      const d = g.createLinearGradient(a[0], a[1], a[0] + nx * n0, a[1] + ny * n0), cl = hz ? ecr[1] * deh : ecr[0] * deh; d.addColorStop(0, ton(cl > 0 ? .22 : -.34)); d.addColorStop(.35, ton(cl > 0 ? .34 : -.02)); d.addColorStop(1, ton(-.42)); g.fillStyle = d; g.beginPath(); Q.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = .0028; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    /* les poches : le cuir, le trou, le filet au fond */
    if(type === 'pool') for(const q of T.poches){ const R0 = q.r * 1.02; g.fillStyle = '#120A06'; g.beginPath(); g.arc(q.x, q.y, R0 * 1.26, 0, 7); g.fill(); const d = g.createRadialGradient(q.x - R0 * .3, q.y - R0 * .3, R0 * .6, q.x, q.y, R0 * 1.3); d.addColorStop(0, '#5A3A26'); d.addColorStop(.7, '#2A1810'); d.addColorStop(1, '#0C0603'); g.fillStyle = d; g.beginPath(); g.arc(q.x, q.y, R0 * 1.24, 0, 7); g.fill(); g.strokeStyle = 'rgba(214,170,96,.75)'; g.lineWidth = .0032; g.setLineDash([.007, .006]); g.beginPath(); g.arc(q.x, q.y, R0 * 1.13, 0, 7); g.stroke(); g.setLineDash([]); const t = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R0); t.addColorStop(0, '#000'); t.addColorStop(.72, '#050403'); t.addColorStop(1, '#1B110A'); g.fillStyle = t; g.beginPath(); g.arc(q.x, q.y, R0, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(q.x, q.y, R0 * .9, 0, 7); g.clip(); g.strokeStyle = 'rgba(190,150,100,.15)'; g.lineWidth = .003; g.beginPath(); for(let k = -5; k <= 5; k++){ g.moveTo(q.x + k * .018 - .1, q.y - .1); g.lineTo(q.x + k * .018 + .1, q.y + .1); g.moveTo(q.x + k * .018 + .1, q.y - .1); g.lineTo(q.x + k * .018 - .1, q.y + .1); } g.stroke(); g.restore(); }
    /* les mouches de nacre sur le bois */
    const nacre = (x, y, long) => { const s = .0105; g.save(); g.translate(x, y); if(long) g.rotate(Math.PI / 2); const d = g.createLinearGradient(-s, -s, s, s); d.addColorStop(0, '#FFFFFF'); d.addColorStop(.5, '#D9E6EA'); d.addColorStop(1, '#F6E6D8'); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.moveTo(-s, .002); g.lineTo(0, -s * .55 + .002); g.lineTo(s, .002); g.lineTo(0, s * .55 + .002); g.fill(); g.fillStyle = d; g.beginPath(); g.moveTo(-s, 0); g.lineTo(0, -s * .58); g.lineTo(s, 0); g.lineTo(0, s * .58); g.closePath(); g.fill(); g.restore(); };
    for(let k = 1; k < 8; k++) if(k !== 4 || type !== 'pool') for(const y of [-B * .56, l + B * .56]) nacre(L * k / 8, y); for(let k = 1; k < 4; k++) for(const x of [-B * .56, L + B * .56]) nacre(x, l * k / 4, true);
    g.restore(); return c;
  }

  /* ---------- Les boules ----------
     q.rot : l'orientation (9 nombres : les trois axes de la boule) */
  const neuve = id => { const a = (h2(id * 7, 3) - .5) * .8, b = (h2(id * 5, 9) - .5) * .8, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return [cb, sa * sb, -ca * sb, 0, ca, sa, sb, -sa * cb, ca * cb]; };
  // la boule roule : on tourne autour de l'axe perpendiculaire à son mouvement (wx, wy : la vitesse de roulement), et un peu sur elle-même
  function rouler(q, R, dt){ if(!q.rot) q.rot = neuve(q.id); const vx = q.wx || 0, vy = q.wy || 0, v = Math.hypot(vx, vy); if(v < .002) return; const t = Math.min(1.2, v * dt / R), ax = -vy / v, ay = vx / v, c = Math.cos(t), s = Math.sin(t), M = [c + ax * ax * (1 - c), ax * ay * (1 - c), ay * s, ax * ay * (1 - c), c + ay * ay * (1 - c), -ax * s, -ay * s, ax * s, c], O = q.rot, N = new Array(9); for(let i = 0; i < 3; i++) for(let j = 0; j < 3; j++) N[i * 3 + j] = M[i * 3] * O[j] + M[i * 3 + 1] * O[3 + j] + M[i * 3 + 2] * O[6 + j]; q.rot = N; }
  // le numéro, dans une petite image noir et blanc
  const NUM = {}; function numero(id){ if(NUM[id]) return NUM[id]; const n = 48, c = toile(n, n), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.fillStyle = '#000'; g.font = `900 ${id > 9 ? 27 : 33}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(id, n / 2, n / 2 + 2); if(id === 6 || id === 9) g.fillRect(14, 41, 20, 3); const d = g.getImageData(0, 0, n, n).data, o = new Uint8Array(n * n); for(let i = 0; i < o.length; i++) o[i] = d[i * 4]; return NUM[id] = o; }
  const IM = new Map();
  // px : le rayon en points ; portrait : la table est tournée d'un quart de tour ; genre : { c (couleur), raye, num, point }
  function boule(q, px, portrait, genre){
    if(!q.rot) q.rot = neuve(q.id); const n = Math.ceil(px * 2 + 3); let I = IM.get(q.id); if(!I || I.n !== n){ const c = toile(n, n), x = c.getContext('2d'); I = { n, c, x, d:x.createImageData(n, n), cle:'' }; IM.set(q.id, I); } const cle = q.rot.map(v => v.toFixed(3)).join() + genre.c + genre.raye; if(cle === I.cle) return I.c; I.cle = cle;
    const D = I.d.data, O = q.rot, m = n / 2, C = rgb(genre.c), IV = [250, 247, 238], nu = genre.num ? numero(genre.num) : null;
    for(let j = 0; j < n; j++) for(let i = 0; i < n; i++){ const k = (j * n + i) * 4, X = (i + .5 - m) / px, Y = (j + .5 - m) / px, r2 = X * X + Y * Y; if(r2 > 1.09){ D[k + 3] = 0; continue; } const f = Math.sqrt(r2), al = clamp((1 - f) * px + .5, 0, 1); if(al <= 0){ D[k + 3] = 0; continue; } const Z = Math.sqrt(Math.max(0, 1 - r2)), x = portrait ? Y : X, y = portrait ? -X : Y;
      // le point dans le repère de la boule : u, v en travers, w le long de l'axe des numéros
      const u = O[0] * x + O[3] * y + O[6] * Z, v = O[1] * x + O[4] * y + O[7] * Z, w = O[2] * x + O[5] * y + O[8] * Z; let c = C;
      if(genre.raye){ const b = lisse(.56, .56 + 1.6 / px, Math.abs(v)); c = [mix(C[0], IV[0], b), mix(C[1], IV[1], b), mix(C[2], IV[2], b)]; }
      if(nu){ const d = Math.hypot(u, v), b = lisse(.46, .46 - 1.6 / px, d); if(b > 0){ const s = portrait ? [v, -u] : [u, v], a = clamp(Math.floor((s[0] * (w > 0 ? 1 : -1) / .5 * .5 + .5) * 48), 0, 47), e = clamp(Math.floor((s[1] / .5 * .5 + .5) * 48), 0, 47), t = nu[e * 48 + a] / 255; c = [mix(c[0], IV[0] * t, b), mix(c[1], IV[1] * t, b), mix(c[2], IV[2] * t, b)]; } }
      if(genre.point){ const a = Math.max(Math.abs(u), Math.abs(v), Math.abs(w)), b = lisse(.968, .985, a); c = [mix(c[0], 190, b), mix(c[1], 30, b), mix(c[2], 30, b)]; }
      // la lumière : la lampe au-dessus, un peu de vert renvoyé par le drap sur les bords, et le reflet net des lampes
      const dif = clamp(X * -.3 + Y * -.42 + Z * .86, 0, 1), l = .26 + .86 * dif, bo = Math.pow(1 - Z, 2.4), h = Math.hypot((X + .3) * 1.5, Y + .4), sp = lisse(.27, .13, h) * .92 + Math.pow(clamp(X * -.33 + Y * -.44 + Z * .83, 0, 1), 26) * .3, lu = Math.pow(1 - Z, 3) * .22;
      D[k] = c[0] * l * (1 - bo * .5) + sp * 255 + lu * 90; D[k + 1] = c[1] * l * (1 - bo * .5) + sp * 252 + lu * 190; D[k + 2] = c[2] * l * (1 - bo * .5) + sp * 240 + lu * 130; D[k + 3] = 255 * al; }
    I.x.putImageData(I.d, 0, 0); return I.c;
  }
  function ombre(g, x, y, r){ const d = g.createRadialGradient(x + r * .34, y + r * .5, r * .35, x + r * .34, y + r * .5, r * 1.5); d.addColorStop(0, 'rgba(0,10,6,.66)'); d.addColorStop(.55, 'rgba(0,10,6,.36)'); d.addColorStop(1, 'rgba(0,10,6,0)'); g.fillStyle = d; g.beginPath(); g.arc(x + r * .34, y + r * .5, r * 1.5, 0, 7); g.fill(); }

  /* ---------- La queue : (x, y) le bout du procédé, a : l'angle vers la blanche, e : l'échelle (points par mètre) ---------- */
  function queue(g, x, y, a, e, lg = 1.42){
    const bout = .0062, talon = .0145, trap = (x0, x1, c, haut) => { const r = u => mix(bout, talon, u / lg); g.fillStyle = c; g.beginPath(); g.moveTo(-x0, -r(x0) * (haut || 1)); g.lineTo(-x1, -r(x1) * (haut || 1)); g.lineTo(-x1, r(x1)); g.lineTo(-x0, r(x0)); g.closePath(); g.fill(); };
    g.save(); g.translate(x, y); g.rotate(a); g.scale(e, e);
    g.save(); const s = Math.sin(a), c = Math.cos(a), dx = .02, dy = .05; g.translate(dx * c + dy * s, -dx * s + dy * c); g.globalAlpha = .3; trap(0, lg, '#000'); g.restore();
    const cyl = cs => { const d = g.createLinearGradient(0, -talon, 0, talon); cs.forEach((q, i) => d.addColorStop(i / (cs.length - 1), q)); return d; };
    trap(0, .008, cyl(['#1C4F86', '#6FB2EA', '#143A63'])); trap(.008, .03, cyl(['#B9B3A2', '#FFFFFF', '#A39C88'])); trap(.03, .74, cyl(['#A87A3E', '#F6DDA8', '#E9C686', '#8E6430']));
    trap(.74, .75, cyl(['#6B5520', '#FFE9A0', '#5A4718'])); trap(.75, .9, cyl(['#26130A', '#8A4A28', '#1C0D06'])); g.fillStyle = 'rgba(240,214,150,.95)'; for(let k = 0; k < 4; k++){ const h = [-.0075, -.0026, .0026, .0075][k]; g.beginPath(); g.moveTo(-.752, h); g.lineTo(-.86, h * .6 + .0002); g.lineTo(-.752, h + .0024); g.fill(); }
    trap(.9, 1.22, cyl(['#15181D', '#5E6672', '#0E1014'])); g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = .0014; g.beginPath(); for(let u = .905; u < 1.22; u += .0075){ g.moveTo(-u, -.0125); g.lineTo(-u - .002, .0125); } g.stroke(); trap(1.22, lg - .02, cyl(['#26130A', '#8A4A28', '#1C0D06'])); trap(lg - .02, lg, cyl(['#101010', '#555', '#080808'])); g.restore();
  }
  return { table, rouler, boule, ombre, queue, neuve };
})();
