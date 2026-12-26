/* Le panorama de montagnes des jeux en 3D au style dessin animé (Freeride le jour, Dameuse la nuit).
   Un grand cylindre autour de la caméra, avec une image peinte une seule fois : le ciel, le soleil ou la lune et les étoiles, les nuages, deux chaînes de sommets à facettes, la brume de la vallée.
   creer(THREE, { nuit, brume, rayon }) → un maillage à poser chaque image sur la caméra (suivre). L'image couvre un demi-tour, l'autre moitié est son reflet : pas de couture. */
window.ALT_PANORAMA = (() => {
  'use strict';
  const PI2 = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mel = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + [0, 1, 2].map(i => clamp(Math.round(mix(A[i], B[i], k)), 0, 255).toString(16).padStart(2, '0')).join(''); }, rgba = (h, a) => `rgba(${rgb(h).join()},${a})`;
  const W = 3072, H = 800, HAUT = .5, BAS = -.34;           // tangentes de l'angle de vue en haut et en bas de l'image (les caméras de ces jeux regardent vers le bas : les sommets restent sous .17)
  const Y = t => H * (HAUT - t) / (HAUT - BAS);             // la hauteur dans l'image d'un point vu sous la tangente t
  let g, r;
  const lin = (y0, y1, ...c) => { const d = g.createLinearGradient(0, y0, 0, y1); c.forEach((x, i) => d.addColorStop(i / (c.length - 1), x)); return d; };
  const halo = (x, y, q, c, a) => { const d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, rgba(c, a)); d.addColorStop(.35, rgba(c, a * .35)); d.addColorStop(1, rgba(c, 0)); g.fillStyle = d; g.fillRect(x - q, y - q, q * 2, q * 2); };
  const poly = (P, c) => { g.fillStyle = c; g.beginPath(); for(const [a, b] of P) g.lineTo(a, b); g.closePath(); g.fill(); };
  function mont(x, base, l, h, cl, so, ne, nso, nn, trait){
    const A = [[x, base - h]], G = [[x, base - h]], D = [[x, base - h]], n = 8; for(let k = 1; k <= n; k++){ const v = k / n, y = base - h + h * v; A.push([x + l * (.05 * v + (r() - .5) * .24 * v), y]); G.push([x - l * v * (1 + (r() - .5) * .2), y + (r() - .5) * h * .03]); D.push([x + l * v * (1 + (r() - .5) * .2), y + (r() - .5) * h * .03]); }
    poly([...G, ...[...A].reverse()], lin(base - h, base, cl, mel(cl, '#FFFFFF', .1))); poly([...D, ...[...A].reverse()], lin(base - h, base, so, mel(so, '#FFFFFF', .08)));
    // des éperons : un pan clair, un pan sombre
    for(let k = 0; k < 9; k++){ const v = .22 + r() * .6, c = r() < .5 ? -1 : 1, X = x + c * l * v * (.15 + r() * .7), y = base - h + h * v, q = l * (.05 + r() * .1), e = h * (.14 + r() * .16); poly([[X, y], [X - q, y + e], [X + q * .1, y + e * .9]], c < 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)'); poly([[X, y], [X + q * .1, y + e * .9], [X + q * .8, y + e]], 'rgba(0,10,50,.13)'); }
    const bas = (B, c) => { const m = nn * n, i = Math.floor(m), f = m - i, p = [mix(B[i][0], B[i + 1][0], f), mix(B[i][1], B[i + 1][1], f)], e = [mix(A[i][0], A[i + 1][0], f), mix(A[i][1], A[i + 1][1], f)], Q = B.slice(0, i + 1).concat([p]); for(let k = 1; k < 9; k++) Q.push([mix(p[0], e[0], k / 9), mix(p[1], e[1], k / 9) + (k % 2 ? h * (.06 + r() * .07) : -h * .04)]); poly(Q.concat(A.slice(0, i + 1).concat([e]).reverse()), c); }; bas(G, ne); bas(D, nso);
    if(trait){ g.strokeStyle = trait; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); [...G].reverse().forEach(([a, b]) => g.lineTo(a, b)); D.forEach(([a, b]) => g.lineTo(a, b)); g.stroke(); }
  }
  const chaine = (n, base, h0, h1, l, ...c) => { const L = []; for(let k = 0; k <= n; k++) L.push([(k + (r() - .5) * .6) / n * W, mix(h0, h1, r())]); for(const [x, h] of L.sort((a, b) => b[1] - a[1])) mont(x, base, l * (.75 + r() * .5) * h / h1, h, ...c); };
  function nuage(x, y, s, cl, so){ const B = [[-2.8, .3, 1.1], [-1.6, -.4, 1.5], [-.2, -1, 2], [1.4, -.6, 1.7], [2.7, .2, 1.2]]; for(const [k, dy] of [[so, .35], [cl, 0]]){ g.fillStyle = k; for(const [a, b, q] of B){ g.beginPath(); g.arc(x + a * s, y + (b + dy) * s, q * s, 0, PI2); g.fill(); } g.fillRect(x - 3.4 * s, y + dy * s, 6.6 * s, 1.1 * s); } }
  function image(nuit, brume){
    const c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); r = alea(nuit ? 41 : 23); const h0 = Y(0);
    if(nuit){
      g.fillStyle = lin(0, h0, '#070D1C', '#0F1A3C', '#24346A'); g.fillRect(0, 0, W, H); for(let k = 0; k < 900; k++){ g.globalAlpha = .25 + r() * .75; g.fillStyle = ['#fff', '#CFDcFF', '#FFE9C8'][k % 3]; g.beginPath(); g.arc(r() * W, r() * h0, .5 + Math.pow(r(), 6) * 2, 0, PI2); g.fill(); } g.globalAlpha = 1;
      g.globalCompositeOperation = 'lighter'; for(const [t, col, s] of [[.27, '60,240,170', 1], [.2, '110,100,255', 5]]) for(let x = 0; x < W; x += 3){ const y = Y(t) + Math.sin(x * .0041 + s) * 46 + Math.sin(x * .013 + s * 2) * 14, a = (.05 + .1 * (.5 + .5 * Math.sin(x * .11 + s))) * clamp(.4 + .8 * Math.sin(x * .0023 + s), 0, 1), h = 120 + 60 * Math.sin(x * .021 + s); const d = g.createLinearGradient(0, y - h, 0, y + 8); d.addColorStop(0, `rgba(${col},0)`); d.addColorStop(.88, `rgba(${col},${a})`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(x, y - h, 3, h + 8); } g.globalCompositeOperation = 'source-over';
      const lx = W * .32, ly = Y(.24); halo(lx, ly, 260, '#DCE6FF', .5); g.fillStyle = '#F4F1DE'; g.beginPath(); g.arc(lx, ly, 34, 0, PI2); g.fill(); g.fillStyle = '#DAD5BC'; for(const [a, b, q] of [[-10, -9, 7], [9, 5, 10], [-5, 14, 4], [15, -14, 4]]){ g.beginPath(); g.arc(lx + a, ly + b, q, 0, PI2); g.fill(); }
      chaine(13, Y(-.05), 70, 130, 190, '#2C3B72', '#1C2752', '#8FA0D8', '#5060A0', .5); g.fillStyle = lin(Y(.08), Y(-.05), 'rgba(30,44,92,0)', 'rgba(30,44,92,.55)'); g.fillRect(0, Y(.08), W, H); chaine(9, Y(-.1), 110, 215, 270, '#25336A', '#151E44', '#A9B8EC', '#5C6CB0', .52, '#0A1026');
      // les lumières de la vallée
      g.fillStyle = lin(Y(-.02), Y(-.2), 'rgba(10,18,36,0)', brume); g.fillRect(0, Y(-.02), W, H); for(let k = 0; k < 9; k++){ const x = r() * W, y = Y(-.09 - r() * .05); halo(x, y, 60, '#FFC878', .35); for(let i = 0; i < 26; i++){ g.fillStyle = i % 5 ? '#FFD9A0' : '#CFE4FF'; g.globalAlpha = .5 + r() * .5; g.fillRect(x + (r() - .5) * 110, y + (r() - .5) * 20, 1.8, 1.8); } g.globalAlpha = 1; }
    } else {
      g.fillStyle = lin(0, h0, '#5FA9EC', '#A9D3F5', '#E6F2FC'); g.fillRect(0, 0, W, H); const sx = W * .37, sy = Y(.27); halo(sx, sy, 420, '#FFF6D8', .85); g.fillStyle = '#FFFDF2'; g.beginPath(); g.arc(sx, sy, 34, 0, PI2); g.fill();
      for(let k = 0; k < 9; k++) nuage((k + r()) / 9 * W, Y(.13 + r() * .24), 11 + r() * 16, 'rgba(255,255,255,.96)', 'rgba(196,217,242,.9)');
      chaine(13, Y(-.05), 80, 145, 190, '#A9C6EA', '#8FB1DE', '#F4F9FF', '#C6DAF4', .5); g.fillStyle = lin(Y(.1), Y(-.05), 'rgba(225,237,248,0)', 'rgba(225,237,248,.6)'); g.fillRect(0, Y(.1), W, H); chaine(9, Y(-.11), 130, 262, 290, '#86A9D8', '#6388C2', '#FFFFFF', '#BCD0F0', .56, 'rgba(38,58,104,.75)');
      for(let k = 0; k < 5; k++) nuage((k + r()) / 5 * W, Y(-.01 + r() * .04), 9 + r() * 10, 'rgba(255,255,255,.85)', 'rgba(210,226,246,.8)');
    }
    g.fillStyle = lin(Y(nuit ? -.06 : -.01), Y(-.16), rgba(brume, 0), brume); g.fillRect(0, Y(nuit ? -.06 : -.01), W, H); return c;
  }
  const IMG = new Map();
  function creer(T3, o = {}){
    const brume = o.brume || '#E1EDF8', cle = !!o.nuit + brume, R = o.rayon || 420; let t = IMG.get(cle); if(!t){ t = new T3.CanvasTexture(image(!!o.nuit, brume)); t.wrapS = T3.MirroredRepeatWrapping; t.repeat.x = 2; t.generateMipmaps = false; t.minFilter = T3.LinearFilter; IMG.set(cle, t); }
    const h = R * (HAUT - BAS), m = new T3.Mesh(new T3.CylinderGeometry(R, R, h, 48, 1, true), new T3.MeshBasicMaterial({ map:t, side:T3.BackSide, fog:false, depthWrite:false }));
    m.renderOrder = -10; m.frustumCulled = false; m.rotation.y = o.tour || 0; m.userData.propre = true; m.userData.dy = R * (HAUT + BAS) / 2; return m;
  }
  const suivre = (m, cam) => m.position.set(cam.position.x, cam.position.y + m.userData.dy, cam.position.z);
  return { creer, suivre };
})();
