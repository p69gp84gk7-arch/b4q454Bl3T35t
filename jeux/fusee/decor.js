/* Fusée Rythme : les décors et les dessins (v261 : le premier style du jeu, un peu revisité).
   Tout est à plat : un fond presque uni, une silhouette ton sur ton en bas (à peine plus claire que le fond), des ronds nets, une fusée en aplats.
   Rien ne bouge dans le fond (sauf les étoiles filantes de l'Espace, dans fusee.html), pour que les points se lisent bien.
   fond(id, W, H, dpr) est peint une seule fois ; point, etoile, fusee, trainee, etincelle : ce qui bouge. */
window.FUSEE_DESSIN = (() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mel = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

  /* ---------- Les fonds : haut, bas, et la couleur de la silhouette ---------- */
  const FONDS = { espace:['#161C52', '#05081C', '#2A3272'], nuit:['#0E1330', '#141B40', '#222B5C'], ardoise:['#2A2F37', '#30363F', '#3E4651'], ocean:['#0D3B4C', '#08293A', '#125268'], foret:['#1B3A2A', '#142C20', '#27513B'], couchant:['#3A1E40', '#542642', '#6E3450'], volcan:['#2C120E', '#3A1810', '#54241A'] };
  const colline = (g, W, H, y, a, f, p, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for(let x = 0; x <= W + 6; x += 6) g.lineTo(x, y - Math.sin(x / f + p) * a - Math.sin(x / f * 2.3 + p * 2) * a * .3); g.lineTo(W, H); g.fill(); };
  const pics = (g, W, H, y, h, n, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); g.lineTo(0, y); for(let k = 0; k < n; k++){ const x = (k + .5 + (r() - .5) * .4) / n * W; g.lineTo(x, y - h * (.6 + r() * .4)); g.lineTo((k + 1) / n * W, y - h * .1 * r()); } g.lineTo(W, H); g.fill(); };
  // les silhouettes : a, b, c, trois tons du plus loin au plus près
  const FORMES = {
    espace(g, W, H, r, a, b){ for(let k = 0; k < 60; k++){ g.globalAlpha = .1 + r() * .35; g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(r() * W, r() * H, .5 + r() * .9, 0, 7); g.fill(); } g.globalAlpha = 1; const R = Math.max(W, H) * 1.3; g.fillStyle = a; g.beginPath(); g.arc(W * .3, H + R * .95, R, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(W * .3, H + R * .965, R, 0, 7); g.fill(); },
    nuit(g, W, H, r, a, b){ for(let k = 0; k < 34; k++){ g.globalAlpha = .15 + r() * .35; g.fillStyle = '#DCE4FF'; g.beginPath(); g.arc(r() * W, r() * H * .7, .6 + r() * .8, 0, 7); g.fill(); } g.globalAlpha = 1; pics(g, W, H, H * .95, H * .14, Math.max(3, Math.round(W / 170)), r, a); pics(g, W, H, H * .99, H * .1, Math.max(4, Math.round(W / 120)), r, b); },
    ardoise(g, W, H, r, a){ g.strokeStyle = a; g.globalAlpha = .5; g.lineWidth = 1; const p = 46; for(let x = (W % p) / 2; x < W; x += p){ g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for(let y = (H % p) / 2; y < H; y += p){ g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.globalAlpha = 1; },
    ocean(g, W, H, r, a, b, c){ colline(g, W, H, H * .88, H * .018, 70, 0, a); colline(g, W, H, H * .93, H * .016, 58, 2, b); colline(g, W, H, H * .975, H * .014, 48, 4, c); },
    foret(g, W, H, r, a, b){ for(const [y, h, n, c] of [[.99, .13, 11, a], [1.01, .09, 15, b]]){ g.fillStyle = c; const m = Math.round(n * Math.max(1, W / 420)); for(let k = 0; k < m; k++){ const x = (k + .2 + r() * .6) / m * W, q = H * h * (.7 + r() * .5), l = q * .3; for(let i = 0; i < 3; i++){ const Y = H * y - q * i * .26, z = l * (1 - i * .24); g.beginPath(); g.moveTo(x - z, Y); g.lineTo(x + z, Y); g.lineTo(x, Y - q * .5); g.fill(); } } g.fillRect(0, H * y - 2, W, H); } },
    couchant(g, W, H, r, a, b){ g.fillStyle = a; g.beginPath(); g.arc(W * .5, H * .93, Math.min(W, H) * .24, 0, 7); g.fill(); colline(g, W, H, H * .94, H * .02, 90, 1, b); },
    volcan(g, W, H, r, a, b){ const w = Math.min(W * .9, 420), x = W * .62; g.fillStyle = a; g.beginPath(); g.moveTo(x - w * .6, H); g.quadraticCurveTo(x - w * .16, H * .93, x - w * .1, H * .82); g.lineTo(x + w * .1, H * .82); g.quadraticCurveTo(x + w * .16, H * .93, x + w * .6, H); g.fill(); colline(g, W, H, H * .97, H * .012, 60, 0, b); },
  };
  const F = { cle:'', img:null };
  function fond(id, W, H, dpr){
    const k = Math.min(2, dpr), cle = [id, W, H, k].join(); if(F.cle === cle) return F.img;
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); const g = c.getContext('2d'); g.scale(k, k);
    const [h, b, s] = FONDS[id] || FONDS.nuit, d = g.createLinearGradient(0, 0, 0, H); d.addColorStop(0, h); d.addColorStop(1, b); g.fillStyle = d; g.fillRect(0, 0, W, H);
    (FORMES[id] || FORMES.nuit)(g, W, H, alea(id.length * 31 + 7), mel(b, s, .55), mel(b, s, .85), s);
    F.cle = cle; F.img = c; return c;
  }

  /* ---------- Ce qui bouge ---------- */
  // un point à éviter : un rond transparent au bord net, avec un fin arc de lumière en haut à gauche
  function point(g, x, y, r, col){
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.globalAlpha = r < 6 ? .5 : .17; g.fill(); g.globalAlpha = 1;
    g.lineWidth = Math.max(1.6, Math.min(2.8, r * .06)); g.strokeStyle = col; g.stroke();
    if(r > 12){ g.globalAlpha = .4; g.lineWidth = Math.max(1.4, Math.min(3, r * .05)); g.lineCap = 'round'; g.strokeStyle = '#FFFFFF'; g.beginPath(); g.arc(x, y, r * .8, -2.75, -1.95); g.stroke(); g.globalAlpha = 1; }
  }
  // l'étoile à attraper : une étoile dorée à plat, aux pointes rondes
  function etoile(g, x, y, r, a){ const tr = k => { g.beginPath(); for(let i = 0; i < 10; i++){ const t = -Math.PI / 2 + i * Math.PI / 5 + a, q = (i % 2 ? r * .5 : r) * k; g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } g.closePath(); }; g.lineJoin = 'round'; g.globalAlpha = .18; g.fillStyle = '#FFD54F'; g.beginPath(); g.arc(x, y, r * 1.5, 0, 7); g.fill(); g.globalAlpha = 1; tr(.92); g.fillStyle = '#FFD54F'; g.strokeStyle = '#FFD54F'; g.lineWidth = r * .2; g.fill(); g.stroke(); tr(.45); g.fillStyle = '#FFF0B8'; g.fill(); }
  // la fusée : la silhouette choisie, à plat, une moitié dans l'ombre, le nez et les ailerons à la couleur du thème, un hublot
  function fusee(g, f, pts, x, y, T, ang, t, puis, th){
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(T, T);
    const L = (.32 + 1.35 * puis) * (.86 + .1 * Math.sin(t * 50) + Math.random() * .1), l = .15 + .05 * puis, y0 = .4;
    for(const [la, lo, c] of [[1, 1, '#FF6B3D'], [.66, .68, '#FFB53A'], [.34, .4, '#FFF3C4']]){ g.fillStyle = c; g.beginPath(); g.moveTo(-l * la, y0 - .04); g.quadraticCurveTo(-l * la * .7, y0 + L * lo * .55, 0, y0 + L * lo); g.quadraticCurveTo(l * la * .7, y0 + L * lo * .55, l * la, y0 - .04); g.closePath(); g.fill(); }
    const tr = () => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); }, haut = Math.min(...pts.map(p => p[1]));
    g.lineJoin = 'round'; tr(); g.fillStyle = th.corps; g.fill();
    g.save(); tr(); g.clip(); g.fillStyle = mel(th.accent, '#000000', .06); g.fillRect(-1, haut, 2, .36); g.beginPath(); g.moveTo(-1, 1); g.lineTo(-1, .1); g.lineTo(-.2, .02); g.lineTo(-.24, 1); g.moveTo(1, 1); g.lineTo(1, .1); g.lineTo(.2, .02); g.lineTo(.24, 1); g.fill(); g.fillStyle = 'rgba(10,14,40,.2)'; g.fillRect(0, -2, 2, 4); g.restore();
    tr(); g.lineWidth = .055; g.strokeStyle = th.accent; g.stroke();
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(0, haut * .3, .13, 0, 7); g.fill(); g.fillStyle = mel(th.accent, '#0A1230', .55); g.beginPath(); g.arc(0, haut * .3, .085, 0, 7); g.fill();
    g.restore();
  }
  // la traînée : un seul ruban lisse qui s'affine et s'efface ; P : [x, y] du plus ancien au plus récent
  function trainee(g, P, l, col){
    const n = P.length; if(n < 4) return; const pas = Math.max(1, Math.floor(n / 40)), Q = []; for(let k = 0; k < n - 1; k += pas){ let x = 0, y = 0, q = 0; const e = Math.min(4, k, n - 1 - k); for(let i = k - e; i <= k + e; i++){ x += P[i][0]; y += P[i][1]; q++; } Q.push([x / q, y / q]); } Q.push(P[n - 1]);
    const m = Q.length, G = [], D = []; for(let k = 0; k < m; k++){ const a = Q[Math.max(0, k - 1)], b = Q[Math.min(m - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, w = l * (.03 + .17 * k / (m - 1)); G.push([Q[k][0] - dy / q * w, Q[k][1] + dx / q * w]); D.push([Q[k][0] + dy / q * w, Q[k][1] - dx / q * w]); }
    const d = g.createLinearGradient(0, Q[0][1], 0, Q[m - 1][1]), c = rgb(col).join(); d.addColorStop(0, `rgba(${c},0)`); d.addColorStop(.6, `rgba(${c},.28)`); d.addColorStop(1, `rgba(${c},.7)`); g.fillStyle = d; g.beginPath(); for(const p of G) g.lineTo(p[0], p[1]); for(const p of D.reverse()) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
  }
  // un éclat : un petit rond qui rétrécit
  function etincelle(g, e){ g.fillStyle = e.c; g.beginPath(); g.arc(e.x, e.y, 1 + 2.6 * clamp(e.vie * 1.6, 0, 1), 0, 7); g.fill(); }
  return { fond, point, etoile, fusee, trainee, etincelle };
})();
