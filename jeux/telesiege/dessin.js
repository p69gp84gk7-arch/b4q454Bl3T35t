/* Chef de quai : les images peintes une fois (la neige, les sapins, le caoutchouc du quai, le toit du chalet) et les personnages vus du dessus.
   Le monde est en mètres, y vers la montagne (vers le haut) ; la lumière vient d'en haut à gauche. */
window.TELESIEGE_DESSIN = (() => {
  'use strict';
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, lisse = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const alea = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const br = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
  const fbm = (x, y, n = 4) => { let s = 0, a = .5; for(let k = 0; k < n; k++){ s += a * br(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; };
  const toile = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const pix = (w, h, f) => { const c = toile(w, h), q = c.getContext('2d'), I = q.createImageData(c.width, c.height), D = I.data; for(let j = 0; j < c.height; j++) for(let i = 0; i < c.width; i++){ const p = f(i, j), k = (j * c.width + i) * 4; D[k] = p[0]; D[k + 1] = p[1]; D[k + 2] = p[2]; D[k + 3] = p[3] ?? 255; } q.putImageData(I, 0, 0); return c; };
  const memo = {}, une = (k, f) => memo[k] || (memo[k] = f());
  const ton = (c, k) => { const v = parseInt(c.slice(1), 16), q = [v >> 16 & 255, v >> 8 & 255, v & 255].map(x => Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k))); return `rgb(${q.join()})`; };

  /* ---------- La neige ----------
     L : la géométrie du quai ; l'image couvre x de X0 à X1 et y de Y0 à Y1 (y vers le haut) */
  const X0 = -27, X1 = 27, Y0 = -19, Y1 = 47, Z = 24;
  function neige(L){
    const z = 11, w = (X1 - X0) * z, h = (Y1 - Y0) * z, xp = -L.R - L.w / 2 - 1.2, H = (x, y) => { const f = Math.max(lisse(L.xa - 2.5, L.xa, x) * lisse(L.xS + 2.2, L.xS + .6, x) * lisse(L.yM + 1.5, L.yM, y) * lisse(L.y0 - 1.6, L.y0, y), lisse(L.R - L.w / 2 - 2.6, L.R - L.w / 2 - .8, x) * lisse(L.R + L.w / 2 + 2.6, L.R + L.w / 2 + .8, x) * lisse(L.yZ - 2, L.yZ - .6, y)); const plat = x < xp ? lisse(xp, xp - .8, x) * lisse(L.yL + 1.5, L.yL + 3.4, y) : 0, k = 1 - .82 * Math.max(f, plat); return k * (1.5 * fbm(x * .16 + 40, y * .16 + 40) + .34 * fbm(x * .7 + 9, y * .7 + 70)) + .05 * fbm(x * 3 + 60, y * 3 + 60, 3) * (1 + f * 2.2); };
    const fond = pix(w, h, (i, j) => { const x = X0 + i / z, y = Y1 - j / z, e = .12, dx = (H(x + e, y) - H(x - e, y)) / (2 * e), dy = (H(x, y + e) - H(x, y - e)) / (2 * e), l = clamp(.5 + (dx * .8 - dy * .8) * 1.25, 0, 1), b = clamp(l + .18, 0, 1); return [mix(168, 255, b), mix(192, 255, b), mix(226, 255, b)]; });
    const c = toile((X1 - X0) * Z, (Y1 - Y0) * Z), g = c.getContext('2d'), r = alea(7); g.imageSmoothingQuality = 'high'; g.drawImage(fond, 0, 0, c.width, c.height); g.setTransform(Z, 0, 0, -Z, -X0 * Z, Y1 * Z); g.lineCap = 'round';
    // la piste damée : le velours
    g.save(); g.beginPath(); g.rect(xp - 40, L.yL + 3, 40, 80); g.clip(); for(let x = xp - 24; x < xp; x += .19){ g.strokeStyle = 'rgba(120,150,194,.3)'; g.lineWidth = .05; g.beginPath(); g.moveTo(x, L.yL + 3); g.lineTo(x, 60); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(x + .07, L.yL + 3); g.lineTo(x + .07, 60); g.stroke(); } g.restore(); g.strokeStyle = 'rgba(120,150,194,.4)'; g.lineWidth = .1; g.beginPath(); g.moveTo(xp, L.yL + 3); g.lineTo(xp, 60); g.stroke();
    // des traces de ski : deux sillons, un côté sombre et un côté clair
    const trace = (pts, a = 1) => { for(const e of [-.1, .1]) for(const [dx, co, l] of [[0, `rgba(116,148,194,${.42 * a})`, .06], [.035, `rgba(255,255,255,${.85 * a})`, .035]]){ g.strokeStyle = co; g.lineWidth = l; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + e + dx, y) : g.moveTo(x + e + dx, y)); g.stroke(); } };
    for(let i = 0; i < 9; i++){ const x0 = xp - 1.5 - r() * 9, am = .3 + r() * 1.1, f = .3 + r() * .3, p = []; for(let y = 46; y > L.yL + 3.2; y -= .5) p.push([x0 + Math.sin(y * f + i) * am, y]); trace(p); }
    // les gens qui arrivent par le bas et vont vers la file, et le piétinement
    for(let i = 0; i < 26; i++){ const xa = L.xa + r() * (L.xS - L.xa), ya = L.y0 - 16, xb = L.xa + r() * (L.xS + .5 - L.xa), p = []; for(let k = 0; k <= 14; k++){ const u = k / 14, e = u * u * (3 - 2 * u); p.push([mix(xa + (r() - .5) * .1, xb, e), mix(ya, L.y0 + .4 + r() * .1, u)]); } trace(p, .7); }
    for(let i = 0; i < 420; i++){ const x = L.xa - .4 + r() * (L.xS + 1 - L.xa), y = L.y0 + r() * (L.yM - L.y0 + .5), l = .4 + r() * 1, a = (r() - .5) * .5 + (r() < .75 ? PI / 2 * 0 : PI / 2); g.strokeStyle = `rgba(${r() < .5 ? '122,152,196' : '255,255,255'},${.14 + r() * .24})`; g.lineWidth = .04 + r() * .04; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // des bourrelets de neige au bord du quai et de la file
    const bourrelet = (x, y, lx, ly) => { const n = Math.round(Math.max(lx, ly) * 3.2); for(let i = 0; i <= n; i++){ const px = x + lx * i / n + (r() - .5) * .16, py = y + ly * i / n + (r() - .5) * .16, q = .2 + r() * .2, d = g.createRadialGradient(px - q * .35, py + q * .35, 0, px, py, q); d.addColorStop(0, '#FFFFFF'); d.addColorStop(.6, '#E9F1FB'); d.addColorStop(1, 'rgba(150,180,220,.55)'); g.fillStyle = 'rgba(90,120,170,.18)'; g.beginPath(); g.arc(px + .1, py - .13, q, 0, 7); g.fill(); g.fillStyle = d; g.beginPath(); g.arc(px, py, q, 0, 7); g.fill(); } }; const qx0 = L.R - L.w / 2 - .85, qx1 = L.R + L.w / 2 + .85; bourrelet(qx0, L.yZ - .4, 0, L.yL + 1.2 - L.yZ); bourrelet(qx1, L.yZ - .4, 0, L.yL + 1.2 - L.yZ);
    return c;
  }
  const poserNeige = (g, c) => { g.save(); g.translate(X0, Y1); g.scale(1, -1); g.drawImage(c, 0, 0, X1 - X0, Y1 - Y0); g.restore(); };
  // des paillettes dans la neige, toujours nettes : un petit motif répété
  const paillettes = () => une('paillettes', () => pix(160, 160, (x, y) => { const v = h2(x * 3 + 1, y * 7 + 5); return v > .985 ? [255, 255, 255, 255 * (v - .985) / .015] : v < .03 ? [120, 150, 200, 46] : [0, 0, 0, 0]; }));

  /* ---------- Les sapins, vus du dessus et chargés de neige ---------- */
  const sapin = k => une('sapin' + k, () => { const c = toile(150, 150), g = c.getContext('2d'), r = alea(k * 13 + 3); g.translate(75, 75); for(let e = 0; e < 7; e++){ const R = 70 - e * 10, n = 13 - e, dec = r() * 6; for(let k2 = 0; k2 < 2; k2++){ g.fillStyle = k2 ? `rgb(${32 + e * 8},${78 + e * 11},${54 + e * 8})` : 'rgba(10,30,24,.5)'; g.beginPath(); for(let i = 0; i < n * 2; i++){ const a = i / n / 2 * 2 * PI + dec, q = i % 2 ? R * .64 : R * (.86 + h2(i, e + k * 9) * .16), o = k2 ? -e * 1.2 : 2 - e * 1.1; g.lineTo(Math.cos(a) * q + o, Math.sin(a) * q + o); } g.closePath(); g.fill(); } for(let i = 0; i < n; i++){ if(r() < .22) continue; const a = i / n * 2 * PI + dec, q = R * .72, x = Math.cos(a) * q - e * 1.2, y = Math.sin(a) * q - e * 1.2, l = R * (.2 + r() * .13); const d = g.createRadialGradient(x - l * .3, y - l * .3, 0, x, y, l); d.addColorStop(0, '#FFFFFF'); d.addColorStop(.7, 'rgba(232,241,252,.95)'); d.addColorStop(1, 'rgba(160,188,222,.25)'); g.fillStyle = d; g.beginPath(); g.ellipse(x, y, l * 1.35, l * .72, a, 0, 7); g.fill(); } } g.fillStyle = '#fff'; g.beginPath(); g.arc(-9, -9, 7, 0, 7); g.fill(); return c; });
  // l'ombre d'un sapin : un cône allongé, flou
  const ombreSapin = () => une('ombreSapin', () => { const c = toile(200, 200), g = c.getContext('2d'); g.translate(56, 144); g.rotate(-PI / 4); for(let k = 0; k < 12; k++){ g.fillStyle = 'rgba(52,84,140,.035)'; g.beginPath(); g.moveTo(-8, -46 + k * 1.4); g.quadraticCurveTo(46, -54 + k * 2, 128 - k * 3, 0); g.quadraticCurveTo(46, 54 - k * 2, -8, 46 - k * 1.4); g.arc(-4, 0, 46 - k * 1.4, PI / 2, PI * 1.5); g.fill(); } return c; });

  /* ---------- Les personnages, vus du dessus (le visage vers +y) ----------
     s : { type, veste, casque, ski, esf } ; o.assis : seulement le haut du corps ; o.marche : le balancement des bras */
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  function ski(g, x, l, c, av = .72){ g.fillStyle = 'rgba(40,70,120,.22)'; rr(g, x + .035, -l * (1 - av) - .05, .105, l, .05); g.fill(); g.fillStyle = c; g.beginPath(); const y0 = -l * (1 - av), y1 = l * av; g.moveTo(x, y0 + .04); g.quadraticCurveTo(x + .052, y0 - .03, x + .104, y0 + .04); g.lineTo(x + .1, y1 - .16); g.quadraticCurveTo(x + .1, y1, x + .052, y1); g.quadraticCurveTo(x + .004, y1, x + .004, y1 - .16); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + .018, y0 + .1, .018, l - .34); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + .01, -.14, .084, .05); g.fillRect(x + .01, .14, .084, .06); }
  function snow(g, c){ g.fillStyle = 'rgba(40,70,120,.22)'; rr(g, -.14, -.74, .32, 1.44, .16); g.fill(); const d = g.createLinearGradient(-.16, 0, .16, 0); d.addColorStop(0, ton(c, -.25)); d.addColorStop(.4, ton(c, .2)); d.addColorStop(1, ton(c, -.2)); g.fillStyle = d; rr(g, -.16, -.72, .32, 1.44, .16); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .022; rr(g, -.12, -.67, .24, 1.34, .12); g.stroke(); }
  function buste(g, s, o = {}){
    const v = s.veste, enf = s.type === 'enfant', bras = o.bras ?? .5; g.lineCap = 'round';
    // les bras et les gants
    for(const k of [-1, 1]){ const x = k * .27, mx = k * mix(.31, .15, bras), my = mix(-.02, .2, bras) + (o.marche || 0) * k * .07; g.strokeStyle = ton(v, -.32); g.lineWidth = .135; g.beginPath(); g.moveTo(x, -.04); g.quadraticCurveTo(k * .36, .06, mx, my); g.stroke(); g.strokeStyle = ton(v, .04); g.lineWidth = .1; g.beginPath(); g.moveTo(x, -.03); g.quadraticCurveTo(k * .35, .07, mx, my); g.stroke(); g.fillStyle = '#252B36'; g.beginPath(); g.arc(mx, my, .062, 0, 7); g.fill(); }
    // les épaules, la doudoune et ses coutures, la capuche
    const d = g.createRadialGradient(-.1, .06, .03, 0, -.03, .34); d.addColorStop(0, ton(v, .42)); d.addColorStop(.55, v); d.addColorStop(1, ton(v, -.42)); g.fillStyle = d; g.beginPath(); g.ellipse(0, -.04, .32, .19, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = .014; for(const y of [-.12, -.04, .05]){ g.beginPath(); g.moveTo(-.27, y); g.quadraticCurveTo(0, y - .03, .27, y); g.stroke(); }
    if(s.sac !== false && !enf && s.type !== 'moniteur' && h2(Math.round((s.id || 0) * 7 + v.charCodeAt(2)), 3) < .45){ g.fillStyle = '#2F3947'; rr(g, -.13, -.27, .26, .17, .05); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-.1, -.2, .2, .02); }
    if(s.esf && enf){ g.fillStyle = '#FFD93B'; g.beginPath(); g.ellipse(0, -.04, .22, .15, 0, 0, 7); g.fill(); g.strokeStyle = '#E23B3B'; g.lineWidth = .025; g.stroke(); }
    if(s.type === 'moniteur'){ g.fillStyle = '#fff'; g.fillRect(-.3, -.1, .6, .06); g.fillStyle = '#1F4FBF'; g.fillRect(-.3, -.035, .6, .025); }
    if(s.type === 'debutant'){ g.fillStyle = '#7CD957'; g.beginPath(); g.arc(.19, -.1, .07, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = .014; g.stroke(); }
    // le casque : brillant, avec ses aérations, l'élastique et le masque
    const c = s.casque, e = g.createRadialGradient(-.06, .1, .01, 0, .035, .18); e.addColorStop(0, ton(c, .75)); e.addColorStop(.35, ton(c, .12)); e.addColorStop(1, ton(c, -.5)); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.arc(.018, .012, .175, 0, 7); g.fill(); g.fillStyle = e; g.beginPath(); g.ellipse(0, .035, .155, .17, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .018; for(const x of [-.05, 0, .05]){ g.beginPath(); g.moveTo(x, -.06); g.lineTo(x * .9, .06); g.stroke(); } g.strokeStyle = 'rgba(20,24,32,.6)'; g.lineWidth = .03; g.beginPath(); g.arc(0, .035, .15, PI * .08, PI * .92); g.stroke();
    if(!o.dos){ const m = g.createLinearGradient(-.11, 0, .11, 0); m.addColorStop(0, '#FFB23E'); m.addColorStop(.45, '#FFF0B8'); m.addColorStop(.6, '#FF7A3C'); m.addColorStop(1, '#8A3FD0'); g.fillStyle = '#1D2430'; rr(g, -.125, .125, .25, .085, .04); g.fill(); g.fillStyle = m; rr(g, -.108, .138, .216, .056, .026); g.fill(); }
  }
  function skieur(g, s, o = {}){
    if(s.type === 'snow') snow(g, s.ski); else { ski(g, -.21, s.type === 'enfant' ? 1.05 : 1.62, s.ski); ski(g, .106, s.type === 'enfant' ? 1.05 : 1.62, s.ski); if(s.type !== 'enfant' && s.type !== 'debutant'){ for(const k of [-1, 1]){ g.strokeStyle = '#39424F'; g.lineWidth = .034; g.lineCap = 'round'; g.beginPath(); g.moveTo(k * .24, .12); g.lineTo(k * .42, -.52); g.stroke(); g.strokeStyle = ton(s.ski, .2); g.lineWidth = .02; g.beginPath(); g.moveTo(k * .3, -.1); g.lineTo(k * .37, -.34); g.stroke(); g.fillStyle = '#39424F'; g.beginPath(); g.arc(k * .405, -.47, .045, 0, 7); g.fill(); } } }
    for(const x of s.type === 'snow' ? [-.02] : [-.158, .158]) for(const y of s.type === 'snow' ? [-.24, .24] : [.02]){ const d = g.createLinearGradient(x - .07, 0, x + .07, 0); d.addColorStop(0, '#2B323E'); d.addColorStop(.4, '#7D8898'); d.addColorStop(1, '#222833'); g.fillStyle = d; rr(g, x - .066, y - .12, .132, .26, .05); g.fill(); }
    if(s.type === 'snow') g.rotate(PI / 2); buste(g, s, o);
  }

  /* ---------- Le quai en caoutchouc : un motif de dalles ---------- */
  const caoutchouc = () => une('caoutchouc', () => pix(96, 96, (x, y) => { const j = x % 48 < 2 || y % 48 < 2, p = Math.hypot(x % 12 - 6, y % 12 - 6) < 3, v = 78 + (h2(x, y) - .5) * 16 + (p ? 12 : 0) - (j ? 34 : 0) + (br(x * .05, y * .05) - .5) * 20; return [v, v + 9, v + 24]; }));
  const bois = () => une('bois', () => pix(256, 64, (x, y) => { const p = y % 16, v = br(x * .02 + (y >> 4) * 9, y * .8) * 60 + br(x * .2, y * 1.6) * 24 - (p < 1.4 ? 60 : 0) - (Math.abs((x + (y >> 4) * 71) % 128) < 1.6 ? 50 : 0); return [118 + v, 76 + v * .8, 44 + v * .55]; }));
  return { neige, poserNeige, paillettes, sapin, ombreSapin, skieur, buste, ski, snow, caoutchouc, bois, ton, rr, alea };
})();
