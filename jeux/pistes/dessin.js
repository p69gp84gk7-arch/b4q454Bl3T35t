/* Plan des pistes : le dessin (style minimaliste, montagne vue de face).
   Le fond (ciel, teintes d'altitude, relief léger, courbes de niveau, lacs, rochers) est dessiné une fois par cadrage dans une image ;
   les pistes, les remontées et les skieurs sont redessinés à chaque image. */
(R => {
  'use strict';
  const P = R.PISTES, { clamp } = R.PISTES_CARTES;
  const THEMES = {
    jour:{ bas:[214, 226, 214], mi:[232, 239, 242], haut:[253, 254, 255], ligne:'rgba(104,134,164,.26)', maitre:'rgba(88,120,152,.46)', texte:'rgba(76,108,140,.75)', ombre:.16, encre:'#22252E', papier:'#FFFFFF', lac:'#BFE0F2', lacb:'#7FB9DA', roc:'#C5CAD3', rocb:'#8C94A3', neige:'rgba(255,255,255,.9)',
      pistes:['#2DB56C', '#2F7DE1', '#EC3B45', '#22252E'], bord:'rgba(255,255,255,.92)', alerte:'#EC3B45', accent:'#FF6A2B', ciel:['#C6DEEF', '#EDF5F9'], loin:['#DCE8F0', '#CFDFEA'], crete:'#8AA5BF', echelle:'rgba(52,72,98,.72)' },
    nuit:{ bas:[22, 32, 48], mi:[29, 42, 62], haut:[44, 60, 84], ligne:'rgba(150,185,225,.16)', maitre:'rgba(160,195,235,.3)', texte:'rgba(165,195,230,.6)', ombre:.3, encre:'#EEF3FA', papier:'#18222F', lac:'#1B4A66', lacb:'#3E85A8', roc:'#46506180', rocb:'#7E8AA0', neige:'rgba(14,22,34,.85)',
      pistes:['#35C97B', '#4C95F5', '#FF5560', '#E9ECF2'], bord:'rgba(14,22,34,.9)', alerte:'#FF5560', accent:'#FF8A4C', ciel:['#0B1220', '#1A2740'], loin:['#1B2A42', '#22344F'], crete:'#7F9BBD', echelle:'rgba(190,212,240,.75)' },
  };
  const mel = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  /* ---------- Les sept formes ---------- */
  function forme(g, f, x, y, r){
    g.beginPath();
    if(f === 0) g.arc(x, y, r, 0, 6.2832);
    else if(f === 1){ g.moveTo(x, y - r * 1.16); g.lineTo(x + r * 1.13, y + r * .84); g.lineTo(x - r * 1.13, y + r * .84); g.closePath(); }
    else if(f === 2){ const c = r * .9; g.rect(x - c, y - c, 2 * c, 2 * c); }
    else if(f === 3){ const c = r * 1.24; g.moveTo(x, y - c); g.lineTo(x + c, y); g.lineTo(x, y + c); g.lineTo(x - c, y); g.closePath(); }
    else if(f === 4){ g.arc(x, y + r * .5, r * 1.1, Math.PI, 0); g.closePath(); }                                                        // igloo : un demi-rond
    else if(f === 5){ for(let i = 0; i < 5; i++){ const a = -Math.PI / 2 + i * 1.2566; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * 1.14, y + Math.sin(a) * r * 1.14); } g.closePath(); }   // refuge : pentagone
    else { for(let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * .6283, q = i % 2 ? r * .58 : r * 1.28; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }   // luge : étoile
  }

  /* ---------- Le fond ---------- */
  // Dessine la montagne M dans le contexte g (taille w × h en points), vue par cam { x, y, z } : centre et zoom.
  // Le dessin se fait par petits morceaux (chaque yield) : pendant la partie, il se prépare sur plusieurs images, sans à-coup.
  function* fondParMorceaux(g, M, cam, w, h, T, pas = 3, noms = true){
    const nx = Math.ceil(w / pas) + 2, ny = Math.ceil(h / pas) + 2, A = new Float32Array(nx * ny), X = i => (i * pas - w / 2) / cam.z + cam.x, Y = j => (j * pas - h / 2) / cam.z + cam.y;
    // au-dessus de la crête, c'est le ciel : inutile de calculer
    const J0 = new Int32Array(nx); let j0 = ny; for(let i = 0; i < nx; i++){ J0[i] = Math.max(0, Math.floor(((M.crete(X(i)) - cam.y) * cam.z + h / 2) / pas) - 2); j0 = Math.min(j0, J0[i]); }
    for(let j = 0; j < ny; j++){ for(let i = 0; i < nx; i++) A[j * nx + i] = j < J0[i] ? M.moy(Y(j)) : M.alt(X(i), Y(j)); if(j % 4 === 3) yield; }
    // teintes et relief : la lumière vient d'en haut à gauche
    const c = document.createElement('canvas'); c.width = nx; c.height = ny; const q = c.getContext('2d'), im = q.createImageData(nx, ny), d = im.data, ech = pas / cam.z * M.m, amp = M.zmax - M.zmin;
    for(let j = 0; j < ny; j++){ for(let i = 0; i < nx; i++){
      const k = j * nx + i, z = A[k], t = clamp((z - M.zmin) / amp, 0, 1), gx = (A[j * nx + Math.min(nx - 1, i + 1)] - A[j * nx + Math.max(0, i - 1)]) / ech * .5, gy = (A[Math.min(ny - 1, j + 1) * nx + i] - A[Math.max(0, j - 1) * nx + i]) / ech * .5;
      let col = t < .3 ? mel(T.bas, T.mi, t / .3) : mel(T.mi, T.haut, (t - .3) / .7);
      if(z < M.mer) col = T.mer || (T.mer = T.lac.match(/\w\w/g).slice(0, 3).map(v => parseInt(v, 16)));
      else { const l = clamp((gx * 1.05 + (gy + (M.dessus ? 0 : M.raide / M.m)) * (M.dessus ? 1.05 : .75)) * 1.7, -1, 1) * T.ombre; col = l < 0 ? mel(col, [255, 255, 255], -l * .62) : mel(col, [40, 62, 100], l); }
      const o = k * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    } if(j % 12 === 11) yield; }
    q.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, -pas / 2, -pas / 2, nx * pas, ny * pas); yield;
    // les courbes de niveau : tous les S mètres (marquées : 200 m, ou 100 m dans une petite station), S/5, puis S/10 et S/20 quand on est assez près ; elles s'effacent doucement avec le zoom
    const S = M.courbe, F = [S / 5, S / 10, S / 20];
    const ecart = m => m / M.raide * cam.z, vu = m => clamp((ecart(m) - 3.3) / 2.6, 0, 1), fines = [2, 1, 0].map(i => [F[i], vu(F[i])]).filter(f => f[1] > .04), eq = fines.length ? fines[0][0] : S;
    const voies = { [S]:new Path2D(), [F[0]]:new Path2D(), [F[1]]:new Path2D(), [F[2]]:new Path2D() }, rive = new Path2D(), sorte = v => v % S === 0 ? S : v % F[0] === 0 ? F[0] : v % F[1] === 0 ? F[1] : F[2];
    const seg = (i, j, v, path) => {
      const k = j * nx + i, a = A[k], b = A[k + 1], e = A[k + nx + 1], f = A[k + nx], m = (a > v ? 1 : 0) | (b > v ? 2 : 0) | (e > v ? 4 : 0) | (f > v ? 8 : 0); if(!m || m === 15) return;
      const x = i * pas, y = j * pas, H = () => [x + (v - a) / (b - a) * pas, y], D = () => [x + pas, y + (v - b) / (e - b) * pas], B = () => [x + (v - f) / (e - f) * pas, y + pas], G = () => [x, y + (v - a) / (f - a) * pas];
      const s = (p, r) => { path.moveTo(p[0], p[1]); path.lineTo(r[0], r[1]); };
      if(m === 1 || m === 14) s(G(), H()); else if(m === 2 || m === 13) s(H(), D()); else if(m === 3 || m === 12) s(G(), D()); else if(m === 4 || m === 11) s(D(), B()); else if(m === 6 || m === 9) s(H(), B()); else if(m === 7 || m === 8) s(G(), B()); else { s(G(), H()); s(D(), B()); }
    };
    for(let j = j0; j < ny - 1; j++){ for(let i = 0; i < nx - 1; i++){
      if(j < J0[i] - 1) continue;
      const k = j * nx + i, a = A[k], b = A[k + 1], e = A[k + nx + 1], f = A[k + nx], lo = Math.min(a, b, e, f), hi = Math.max(a, b, e, f);
      if(M.mer > -1e8 && lo < M.mer && hi > M.mer) seg(i, j, M.mer, rive);
      for(let v = Math.ceil(Math.max(lo, M.mer) / eq) * eq; v < hi; v += eq) seg(i, j, v, voies[sorte(v)]);
    } if(j % 5 === 4) yield; }
    g.lineCap = 'round'; g.strokeStyle = T.ligne;
    for(const [m, a] of fines){ g.globalAlpha = a; g.lineWidth = m === F[0] ? .95 : m === F[1] ? .8 : .65; g.stroke(voies[m]); yield; } g.globalAlpha = 1;
    g.lineWidth = 1.25; g.strokeStyle = T.maitre; g.stroke(voies[S]);
    if(M.mer > -1e8){ g.lineWidth = 2.5; g.strokeStyle = T.lacb; g.stroke(rive); }
    // l'altitude écrite sur les courbes marquées, toujours aux mêmes endroits de la montagne
    if(noms && M.dessus){ // vue du ciel : on part d'une grille de points, et on glisse dans la pente jusqu'à la courbe marquée la plus proche ; toujours les mêmes endroits
      const niv = ecart(S) < 46 ? 2 * S : S, pasL = 250, mis = []; g.font = '700 9.5px "Bricolage Grotesque", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.4; g.lineJoin = 'round';
      for(let a = Math.floor(X(0) / pasL); a * pasL < X(nx - 1); a++) for(let b = Math.floor(Y(0) / pasL); b * pasL < Y(ny - 1); b++){ let x = (a + .5 + (b % 2) * .4) * pasL, y = (b + .5) * pasL, gx = 0, gy = 0; const v = Math.round(M.alt(x, y) / niv) * niv; for(let q = 0; q < 7; q++){ gx = (M.alt(x + 7, y) - M.alt(x - 7, y)) / 14; gy = (M.alt(x, y + 7) - M.alt(x, y - 7)) / 14; const d = gx * gx + gy * gy || 1e-6, k = clamp((v - M.alt(x, y)) / d, -40 / Math.sqrt(d), 40 / Math.sqrt(d)); x += gx * k * .8; y += gy * k * .8; }
        if(Math.abs(M.alt(x, y) - v) > S * .06 || M.interdit(x, y, 16) || x < 0 || y < 0 || x > M.W || y > M.H) continue; const px = (x - cam.x) * cam.z + w / 2, py = (y - cam.y) * cam.z + h / 2; if(px < 24 || px > w - 24 || py < 10 || py > h - 10 || mis.some(m => Math.hypot(m[0] - px, m[1] - py) < 74)) continue; mis.push([px, py]);
        let an = Math.atan2(gx, -gy); if(an > Math.PI / 2) an -= Math.PI; if(an < -Math.PI / 2) an += Math.PI; const t = clamp((v - M.zmin) / amp, 0, 1), f = t < .3 ? mel(T.bas, T.mi, t / .3) : mel(T.mi, T.haut, (t - .3) / .7); g.save(); g.translate(px, py); g.rotate(an); g.strokeStyle = `rgb(${f.map(Math.round).join(',')})`; g.strokeText(v, 0, 0); g.fillStyle = T.texte; g.fillText(v, 0, 0); g.restore(); } }
    else if(noms){ const long = 520, niv = ecart(S) < 62 ? 2 * S : S, x0 = X(0), x1 = X(nx - 1); g.font = '700 9.5px "Bricolage Grotesque", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.4; g.lineJoin = 'round';
      for(let v = Math.ceil(Math.max(M.moy(Y(ny)) - S, M.zmin, M.mer + 60) / niv) * niv; v < M.moy(Y(0)) + S; v += niv) for(let k = Math.floor(x0 / long) - 1; k * long < x1; k++){
        const x = (k + (v / S * .382) % 1) * long, px = (x - cam.x) * cam.z + w / 2; if(px < 66 || px > w - 24) continue; let y = M.H - (v - M.moy(M.H)) / M.raide; for(let q = 0; q < 6; q++) y += (M.alt(x, y) - v) / M.raide * .8;
        const py = (y - cam.y) * cam.z + h / 2; if(py < 10 || py > h - 10 || M.interdit(x, y, 16)) continue; let a = Math.atan2(-(M.alt(x + 9, y) - M.alt(x - 9, y)), M.alt(x, y + 9) - M.alt(x, y - 9)); if(a > Math.PI / 2) a -= Math.PI; if(a < -Math.PI / 2) a += Math.PI;
        const t = clamp((v - M.zmin) / amp, 0, 1), f = t < .3 ? mel(T.bas, T.mi, t / .3) : mel(T.mi, T.haut, (t - .3) / .7); g.save(); g.translate(px, py); g.rotate(a); g.strokeStyle = `rgb(${f.map(Math.round).join(',')})`; g.strokeText(v, 0, 0); g.fillStyle = T.texte; g.fillText(v, 0, 0); g.restore(); } }
    yield;
    const sx = x => (x - cam.x) * cam.z + w / 2, sy = y => (y - cam.y) * cam.z + h / 2;
    const contour = p => { g.beginPath(); p.forEach((v, i) => { const n = p[(i + 1) % p.length]; if(!i) g.moveTo((sx(v[0]) + sx(n[0])) / 2, (sy(v[1]) + sy(n[1])) / 2); const o = p[(i + 2) % p.length]; g.quadraticCurveTo(sx(n[0]), sy(n[1]), (sx(n[0]) + sx(o[0])) / 2, (sy(n[1]) + sy(o[1])) / 2); }); g.closePath(); };
    for(const l of M.lacs){ contour(l); g.fillStyle = T.lac; g.fill(); g.lineWidth = 2; g.strokeStyle = T.lacb; g.stroke(); }
    for(const l of M.rochers){ g.save(); contour(l); g.fillStyle = T.roc; g.fill(); g.clip(); g.strokeStyle = T.rocb; g.lineWidth = 1.2; g.beginPath(); let a = [1e9, 1e9, -1e9, -1e9]; for(const v of l) a = [Math.min(a[0], sx(v[0])), Math.min(a[1], sy(v[1])), Math.max(a[2], sx(v[0])), Math.max(a[3], sy(v[1]))]; for(let x = a[0] - (a[3] - a[1]); x < a[2]; x += 6){ g.moveTo(x, a[3]); g.lineTo(x + a[3] - a[1], a[1]); } g.stroke(); g.restore(); contour(l); g.lineWidth = 1.6; g.strokeStyle = T.rocb; g.stroke(); }
    if(M.dessus){ // vu du ciel : les sommets, avec leur altitude
      g.textAlign = 'center'; g.textBaseline = 'middle'; for(const s of M.sommets){ const x = sx(s.x), y = sy(s.y), r = noms ? clamp(9 * cam.z, 4.5, 8) : 4; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y + r * .8); g.lineTo(x - r, y + r * .8); g.closePath(); g.fillStyle = T.crete; g.fill(); g.lineWidth = 1.6; g.strokeStyle = T.bord; g.stroke(); if(noms){ g.font = '800 11px "Bricolage Grotesque", system-ui, sans-serif'; g.lineWidth = 3.6; g.strokeStyle = `rgb(${T.haut.join(',')})`; const n = Math.round(s.z / 5) * 5 + ' m'; g.strokeText(n, x, y - r - 9); g.fillStyle = T.echelle; g.fillText(n, x, y - r - 9); } }
      return; }
    // le ciel au-dessus de la crête, avec deux chaînes de montagnes au loin
    const C = []; for(let x = -4; x <= w + 4; x += 2) C.push([x, sy(M.crete((x - w / 2) / cam.z + cam.x))]);
    const bas = Math.max(...C.map(c => c[1])), haut = sy(0);
    g.save(); g.beginPath(); g.moveTo(-10, -10); g.lineTo(w + 10, -10); for(let i = C.length - 1; i >= 0; i--) g.lineTo(C[i][0], C[i][1]); g.closePath(); g.clip();
    const ciel = g.createLinearGradient(0, Math.min(0, haut), 0, Math.max(40, bas)); ciel.addColorStop(0, T.ciel[0]); ciel.addColorStop(1, T.ciel[1]); g.fillStyle = ciel; g.fillRect(0, 0, w, h);
    if(T === THEMES.nuit){ g.fillStyle = 'rgba(255,255,255,.6)'; for(let i = 0; i < 70; i++){ const a = Math.sin(i * 127.1) * 43758.5, b = Math.sin(i * 311.7) * 24634.6; g.fillRect((a - Math.floor(a)) * w, (b - Math.floor(b)) * Math.max(bas, h * .5), i % 5 ? 1 : 1.8, i % 5 ? 1 : 1.8); } }
    for(let k = 0; k < 2; k++){ g.fillStyle = T.loin[k]; g.beginPath(); g.moveTo(-10, h); for(let x = -10; x <= w + 10; x += 3){ const u = (x - w / 2) / cam.z + cam.x, q = M.vaste || 1, y = M.H * (.2 + .1 * k) + Math.abs(((u / (190 - 40 * k) / q + k * .37 + 20) % 1) - .5) * (150 - 40 * k) * q + Math.sin(u / 37 / q + k * 2) * 14 * q + Math.sin(u / 13 / q) * 5 * q; g.lineTo(x, sy(y)); } g.lineTo(w + 10, h); g.fill(); }
    g.restore();
    g.beginPath(); C.forEach((c, i) => i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1])); g.lineWidth = 2; g.lineJoin = 'round'; g.strokeStyle = T.crete; g.stroke();
  }
  const fond = (...a) => { for(const _ of fondParMorceaux(...a)); };

  /* ---------- Pendant la partie ---------- */
  // V : { g, w, h, cam, T } ; tailles à l'écran selon le zoom
  function tailles(z){ const loin = clamp((.27 - z) / .09, 0, 1); return { piste:clamp(9 * z, 4.6 - loin * .6, 10), noeud:clamp(15 * z, 8.5 - loin * 1.1, 17), gare:clamp(10 * z, 5.5 - loin * .8, 11), sk:clamp(5.8 * z, 3.4 - loin * .3, 6.4), cab:clamp(z * 1.05, .76, 1.2) }; }
  // l'échelle d'altitude, sur le bord gauche
  function echelle(V, M, y0, y1){
    if(M.dessus) return;                                                   // vue du ciel : les altitudes sont sur les courbes et les sommets
    const { g, T } = V, S = M.courbe, pas = V.cam.z * S / M.raide > 34 ? S : 2 * S; g.font = '700 10px "Bricolage Grotesque", system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 1;
    for(let z = Math.ceil(M.moy(M.bas) / pas) * pas; z <= M.moy(0); z += pas){ const y = versY(V, M.H - (z - M.moy(M.H)) / M.raide); if(y < y0 || y > y1) continue; g.strokeStyle = T.ciel[1]; g.lineWidth = 3; g.strokeText(z + ' m', 8, y); g.fillStyle = T.echelle; g.fillText(z + ' m', 8, y); g.fillRect(0, y - .5, 5, 1); }
  }
  // le profil d'une piste, vu de côté : la descente, colorée selon la pente de chaque morceau
  function profil(g, w, h, A, M, T){
    const n = 60, L = A.cum[A.cum.length - 1], Z = []; let z0 = -1e9, z1 = 1e9; for(let i = 0; i <= n; i++){ const q = pointA(A, L * i / n), z = M.alt(q[0], q[1]); Z.push(z); z0 = Math.max(z0, z); z1 = Math.min(z1, z); }
    const m = 5, X = i => m + (w - 2 * m) * i / n, Y = z => m + (h - 2 * m - 2) * (1 - (z - z1) / Math.max(60, z0 - z1)), dl = L * M.m / n;
    for(let i = 0; i < n; i++){ const a = Math.max(0, i - 2), b = Math.min(n, i + 3), p = (Z[a] - Z[b]) / ((b - a) * dl), c = T.pistes[P.couleurDe(p)];
      g.fillStyle = c; g.globalAlpha = .2; g.beginPath(); g.moveTo(X(i), Y(Z[i])); g.lineTo(X(i + 1) + .4, Y(Z[i + 1])); g.lineTo(X(i + 1) + .4, h); g.lineTo(X(i), h); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = c; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(i), Y(Z[i])); g.lineTo(X(i + 1), Y(Z[i + 1])); g.stroke(); }
  }
  const versX = (V, x) => (x - V.cam.x) * V.cam.z + V.w / 2, versY = (V, y) => (y - V.cam.y) * V.cam.z + V.h / 2;
  function chemin(V, pts){ const g = V.g; g.beginPath(); for(let i = 0; i < pts.length; i++){ const x = versX(V, pts[i][0]), y = versY(V, pts[i][1]); i ? g.lineTo(x, y) : g.moveTo(x, y); } }
  function pointA(p, s){ const c = p.cum; let a = 0, b = c.length - 1; while(b - a > 1){ const m = (a + b) >> 1; if(c[m] <= s) a = m; else b = m; } const l = c[b] - c[a] || 1, t = clamp((s - c[a]) / l, 0, 1), u = p.pts[a], v = p.pts[b]; return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, (v[0] - u[0]) / l, (v[1] - u[1]) / l]; }
  function fleches(V, p, t){                   // de petits chevrons dans le sens de la descente
    const g = V.g, pas = 74 / V.cam.z, w = t.piste * .27; g.beginPath();
    for(let s = pas * .5; s < p.L - 10; s += pas){ const q = pointA(p, s), x = versX(V, q[0]), y = versY(V, q[1]), dx = q[2], dy = q[3]; g.moveTo(x - dx * w - dy * w, y - dy * w + dx * w); g.lineTo(x + dx * w * .6, y + dy * w * .6); g.lineTo(x - dx * w + dy * w, y - dy * w - dx * w); }
    g.lineWidth = Math.max(1, t.piste * .19); g.strokeStyle = 'rgba(255,255,255,.85)'; if(V.T === THEMES.nuit && p.coul === 3) g.strokeStyle = 'rgba(20,28,40,.8)'; g.stroke();
  }
  const large = (p, t) => t.piste * P.LARGEURS[p.l || 0].trait;
  // les petites maisons autour d'un village : de plus en plus nombreuses quand il grandit
  function maisons(V, n, t){
    const g = V.g, nuit = V.T === THEMES.nuit, r = t.noeud, x = versX(V, n.x), y = versY(V, n.y), L = [], nb = (V.cam.z < .27 ? [2, 3, 4, 5, 7] : [2, 4, 7, 11, 16])[n.na || 0];               // moins de maisons quand on voit toute la montagne
    for(let i = 0; i < nb; i++){ const rang = i < 5 ? 0 : i < 11 ? 1 : 2, k = i - [0, 5, 11][rang], a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (.56 - rang * .1) + .12 * Math.sin(n.id * 3 + i * 7), d = r * (2.5 + rang * 1.15 + .25 * Math.sin(n.id + i * 5)); L.push([x + Math.cos(a) * d * 1.12, y + Math.sin(a) * d * .82, r * (.56 + .1 * Math.sin(i * 11 + n.id))]); }
    L.sort((a, b) => a[1] - b[1]);
    for(const [a, b, k] of L){ g.fillStyle = nuit ? '#E9C98F' : '#C99B6B'; g.fillRect(a - k * .72, b - k * .5, k * 1.44, k * 1.05); g.fillStyle = nuit ? '#5B6B86' : '#7A4B33'; g.beginPath(); g.moveTo(a - k * 1.02, b - k * .4); g.lineTo(a, b - k * 1.3); g.lineTo(a + k * 1.02, b - k * .4); g.closePath(); g.fill(); g.strokeStyle = nuit ? '#DCE8F8' : '#FFFFFF'; g.lineWidth = Math.max(1, k * .2); g.lineCap = 'round'; g.beginPath(); g.moveTo(a - k * .9, b - k * .56); g.lineTo(a, b - k * 1.34); g.lineTo(a + k * .9, b - k * .56); g.stroke(); }
  }
  // l'enseigne d'un restaurant : une fourchette et un couteau
  function couverts(g, x, y, r, c){ g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = Math.max(1, r * .15); g.beginPath(); const a = x - r * .27, b = x + r * .3; g.moveTo(a, y - r * .5); g.lineTo(a, y + r * .52); g.moveTo(a - r * .2, y - r * .5); g.lineTo(a - r * .2, y - r * .24); g.quadraticCurveTo(a - r * .2, y - r * .04, a, y - r * .04); g.quadraticCurveTo(a + r * .2, y - r * .04, a + r * .2, y - r * .24); g.lineTo(a + r * .2, y - r * .5); g.moveTo(b, y + r * .52); g.lineTo(b, y - r * .5); g.quadraticCurveTo(b + r * .26, y - r * .2, b, y + r * .06); g.stroke(); }
  function remontee(V, a, b, q, t, etat){     // la ligne ; etat : 'fan' (on ferme), 'non' (impossible), 'sel'
    const g = V.g, x0 = versX(V, a.x), y0 = versY(V, a.y), x1 = versX(V, b.x), y1 = versY(V, b.y), T = V.T;
    g.save(); g.lineCap = 'round'; if(etat === 'fan') g.globalAlpha = .3;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = t.piste * .95; g.strokeStyle = T.bord; g.stroke();
    if(etat === 'sel'){ g.lineWidth = t.piste * 2; g.strokeStyle = T.accent + '66'; g.stroke(); }
    g.strokeStyle = etat === 'non' ? T.alerte : T.encre; g.lineWidth = q === 'telepherique' ? t.piste * .44 : t.piste * .36;
    if(q === 'teleski') g.setLineDash([.1, t.piste * .85]); else if(q === 'telesiege') g.setLineDash([t.piste * .8, t.piste * .75]);
    if(q === 'teleski') g.lineWidth = t.piste * .42;
    g.stroke(); g.restore();
  }
  const COTE = { teleski:[4, 4, 1], telesiege:[17, 9, 3], telecabine:[17, 13, 3], telepherique:[34, 20, 6] };
  function cabine(V, x, y, ang, q, pax, t, places){
    const g = V.g, [w0, h0, c0] = COTE[q], k = t.cab, T = V.T, grand = places / P.REM[q].places[0], w = w0 * k * (1 + (grand - 1) * .28), h = h0 * k * (1 + (grand - 1) * .22), col = q === 'telesiege' && places === 4 ? 4 : c0 + (q !== 'telesiege' && grand > 1.3 ? (grand > 2 ? 3 : 1) : 0);
    if(q === 'teleski'){ pax.forEach((s, i) => { const e = pax.length > 1 ? (i - .5) * t.sk * 2.1 : 0; g.fillStyle = T.pistes[s.n]; g.strokeStyle = T.bord; g.lineWidth = 1; forme(g, s.f, x - Math.sin(ang) * e, y + Math.cos(ang) * e, t.sk * .95); g.fill(); g.stroke(); }); return; }
    g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = T.encre; g.strokeStyle = T.bord; g.lineWidth = 1.2; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 2.6 * k); g.fill(); g.stroke();
    const lig = Math.ceil(Math.max(places, pax.length) / col), px = w / col, py = h / lig, r = Math.min(px, py) * .36;
    pax.forEach((s, i) => { const cx = -w / 2 + px * (i % col + .5), cy = -h / 2 + py * (Math.floor(i / col) + .5); g.save(); g.translate(cx, cy); g.rotate(-ang); g.fillStyle = s.n === 3 ? (V.T === THEMES.nuit ? '#5B6577' : '#FFFFFF') : ['#4BE08F', '#6FB0FF', '#FF7B83'][s.n]; if(V.T === THEMES.nuit && s.n < 3) g.fillStyle = ['#0E8A4A', '#1B5FBF', '#C71F2B'][s.n]; forme(g, s.f, 0, 0, r); g.fill(); g.restore(); });
    g.restore();
  }

  // les pistes, les câbles, les carrefours et les gares
  function reseau(V, G, O, t){
    const { g, T } = V;
    for(const id in G.noeuds) if(G.noeuds[id].lieu === 0) maisons(V, G.noeuds[id], t);
    // les pistes : les bords clairs d'abord, puis les couleurs (les plus dures dessous)
    const ps = G.pistes.slice().sort((a, b) => (b.fan ? 1 : 0) - (a.fan ? 1 : 0) || b.coul - a.coul);
    for(const p of ps) if(!p.fan){ chemin(V, p.pts); g.lineWidth = large(p, t) + 3.4; g.strokeStyle = T.bord; g.stroke(); if(O.sel && O.sel.p === p.id){ g.lineWidth = large(p, t) + 11; g.strokeStyle = T.accent + '66'; g.stroke(); } }
    for(const p of ps){ g.globalAlpha = p.fan ? .25 : 1; chemin(V, p.pts); g.lineWidth = large(p, t); g.strokeStyle = T.pistes[p.coul]; g.stroke(); if(!p.fan) fleches(V, p, p.l ? { ...t, piste:large(p, t) * .82 } : t); g.globalAlpha = 1; }
    for(const q of G.rem) remontee(V, G.noeuds[q.a], G.noeuds[q.b], q.type, t, q.fan ? 'fan' : O.sel && O.sel.q === q.id ? 'sel' : '');
    // carrefours et gares
    for(const id in G.noeuds){ const n = G.noeuds[id]; if(n.lieu !== null) continue; const gare = G.rem.some(q => q.a === n.id || q.b === n.id), r = gare ? t.gare : t.piste * .42, x = versX(V, n.x), y = versY(V, n.y); g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = T.papier; g.fill(); if(gare){ g.lineWidth = Math.max(2, r * .42); g.strokeStyle = T.encre; g.stroke(); } }
  }
  function partie(V, G, O){                    // O : { t (horloge), sel, apercu, effets }
    const { g, T, cam } = V, t = tailles(cam.z), L = P.lieux(G), nuit = T === THEMES.nuit; g.lineJoin = 'round'; g.lineCap = 'round';
    // le réseau ne change pas à chaque image : on le garde tout dessiné (un peu plus grand que l'écran) tant qu'on ne construit pas et que la vue ne recule que doucement
    if(V.dpr){
      const cle = [V.w, V.h, V.dpr, nuit, O.sel ? (O.sel.p || '') + '/' + (O.sel.q || '') : '', G.pistes.map(p => p.id + (p.fan ? 'f' : '') + (p.l || '')).join(), L.map(n => n.lieu === 0 ? n.id + '.' + (n.na || 0) : '').join(''), G.rem.map(q => q.id + (q.fan ? 'f' : '')).join(), Object.keys(G.noeuds).length].join('|'), S = 1.05, r = V.ref;
      const bon = V.cle === cle && r && cam.z <= r.z * 1.0005 && cam.z >= r.z * .965 && Math.abs(cam.x - r.x) + V.w / 2 / cam.z <= V.w * S / 2 / r.z + 1e-6 && Math.abs(cam.y - r.y) + V.h / 2 / cam.z <= V.h * S / 2 / r.z + 1e-6;
      if(!bon){ const c = V.toile || (V.toile = document.createElement('canvas')), l = Math.round(V.w * S * V.dpr), h = Math.round(V.h * S * V.dpr); if(c.width !== l || c.height !== h){ c.width = l; c.height = h; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, l, h); x.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); x.lineJoin = x.lineCap = 'round'; V.ref = { x:cam.x, y:cam.y, z:cam.z }; V.lw = l / V.dpr; V.lh = h / V.dpr; reseau({ ...V, g:x, w:V.lw, h:V.lh, cam:V.ref }, G, O, t); V.cle = cle; }
      const q = V.ref, k = cam.z / q.z; g.drawImage(V.toile, V.w / 2 + (q.x - V.lw / 2 / q.z - cam.x) * cam.z, V.h / 2 + (q.y - V.lh / 2 / q.z - cam.y) * cam.z, V.lw * k, V.lh * k);
    } else reseau(V, G, O, t);
    // une piste pleine : elle rougeoie, et la file se forme en haut
    if(!P.sansFin(G)) for(const p of G.pistes) if(!p.fan && P.pleine(G, p)){ chemin(V, p.pts); g.lineWidth = large(p, t) + 7; g.strokeStyle = T.accent; g.globalAlpha = .28 + .2 * Math.sin(O.t * 5); g.stroke(); g.globalAlpha = 1; }
    // les skieurs sur les pistes : ils godillent un peu, et se répartissent sur la largeur
    for(const k of G.glisse){ const p = G.pistes.find(q => q.id === k.p); if(!p) continue; const q = pointA(p, k.s), e = Math.sin(k.s * .16 + k.o * 6) * t.piste * .16 + (k.o - .5) * (large(p, t) - t.piste); const x = versX(V, q[0]) - q[3] * e, y = versY(V, q[1]) + q[2] * e; g.fillStyle = T.pistes[k.sk.n]; g.strokeStyle = nuit ? '#0E1622' : '#FFFFFF'; g.lineWidth = 2; forme(g, k.sk.f, x, y, t.sk * 1.12); g.fill(); g.stroke(); }
    // les véhicules : ceux qui montent d'un côté du câble, ceux qui descendent de l'autre
    for(const q of G.rem){ const a = G.noeuds[q.a], b = G.noeuds[q.b], ux = (b.x - a.x) / q.L, uy = (b.y - a.y) / q.L, ang = Math.atan2(uy, ux), dec = q.type === 'teleski' ? 0 : t.cab * (q.type === 'telepherique' ? 11 : 7.5), cab = P.REM[q.type].cabines;
      q.v.forEach((v, i) => { const monte = cab ? i === 0 : v.u < q.L, s = cab ? v.u : v.u < q.L ? v.u : 2 * q.L - v.u, c = monte ? 1 : -1; if(q.fan && !v.pax.length) return; if(q.type === 'teleski' && !monte) return;
        cabine(V, versX(V, a.x + ux * s) - uy * dec * c, versY(V, a.y + uy * s) + ux * dec * c, ang, q.type, v.pax, t, P.placesDe(q)); }); }
    // les lieux
    for(const n of L){ const x = versX(V, n.x), y = versY(V, n.y), neuf = n.neuf ? clamp((O.t - (O.vuNeuf && O.vuNeuf[n.id] || 0)) / .5, 0, 1) : 1, r = t.noeud * (neuf < 1 ? 1.7 - .7 * neuf : 1);
      if(neuf < 1){ g.beginPath(); g.arc(x, y, r * (1 + 3 * (1 - neuf)), 0, 6.2832); g.strokeStyle = T.accent; g.lineWidth = 3 * neuf; g.stroke(); }
      const blanc = nuit ? '#0F1826' : '#FFFFFF', gris = nuit ? '#7C8BA1' : '#8A94A3';
      forme(g, n.lieu, x, y, r); g.lineWidth = r * .44; g.strokeStyle = n.ferme ? gris : T.encre; g.fillStyle = blanc; g.fill(); g.stroke();
      if(n.lieu === 2) couverts(g, x, y, r, n.ferme ? gris : T.encre);
      // un restaurant qui attend d'être relié : fermé, avec son altitude
      if(n.ferme){ const loin = cam.z < .3; g.beginPath(); g.arc(x, y, r * 1.95, 0, 6.2832); g.setLineDash([5, 5]); g.lineDashOffset = -O.t * 9; g.lineWidth = 2; g.strokeStyle = T.accent; g.stroke(); g.setLineDash([]);
        const m = loin ? 'à relier' : Math.round(n.z) + ' m · à relier'; g.font = (loin ? '800 9.5px' : '800 11px') + ' "Bricolage Grotesque", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const l = g.measureText(m).width + (loin ? 9 : 14), cx = clamp(x, l / 2 + (V.w > 300 ? 50 : 4), V.w - l / 2 - 4), cy = y + r * 1.95 + (loin ? 10 : 13); g.fillStyle = T.accent; g.beginPath(); g.roundRect(cx - l / 2, cy - 9, l, 18, 9); g.fill(); g.fillStyle = '#FFFFFF'; g.fillText(m, cx, cy + .5); } }
    // ceux qui attendent, et l'anneau de débordement
    for(const id in G.noeuds){ const n = G.noeuds[id]; if(!n.att.length && !n.deb) continue; const x = versX(V, n.x), y = versY(V, n.y), r = n.lieu !== null ? t.noeud : t.gare, pas = t.sk * 2.35, cap = P.capacite(G, n);
      if(n.deb > 0){ const R0 = r * 2.05; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + n.deb * 6.2832); g.closePath(); g.fillStyle = T.alerte + '55'; g.fill(); g.beginPath(); g.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + n.deb * 6.2832); g.lineWidth = 3; g.strokeStyle = T.alerte; g.stroke(); if(n.lieu !== null){ forme(g, n.lieu, x, y, r); g.lineWidth = r * .44; g.strokeStyle = n.deb > .6 && Math.sin(O.t * 10) > 0 ? T.alerte : T.encre; g.fillStyle = nuit ? '#0F1826' : '#FFFFFF'; g.fill(); g.stroke(); } }
      const droite = x < V.w - r - pas * 7, sens = droite ? 1 : -1, col = 6, nb = Math.min(n.att.length, 24), lg = Math.min(nb, col) * pas, ht = Math.ceil(nb / col) * pas, bx = x + sens * (r * 1.7 + pas * .3), by = y - ht / 2;
      g.fillStyle = T.neige; g.beginPath(); g.roundRect(droite ? bx - pas * .25 : bx - lg - pas * .05, by - pas * .12, lg + pas * .3, ht + pas * .24, pas * .45); g.fill();
      for(let i = 0; i < nb; i++){ const s = n.att[i], cx = bx + sens * pas * (i % col + .5), cy = by + pas * (Math.floor(i / col) + .5), coince = O.bloque && O.bloque(s, n.id); g.globalAlpha = i >= cap ? .55 + .45 * Math.sin(O.t * 8) ** 2 : 1; g.fillStyle = T.pistes[s.n]; forme(g, s.f, cx, cy, t.sk * .92); g.fill(); if(coince){ g.beginPath(); g.arc(cx, cy, t.sk * 1.35, 0, 6.2832); g.lineWidth = 1; g.strokeStyle = T.pistes[s.n]; g.setLineDash([1.6, 1.8]); g.stroke(); g.setLineDash([]); } g.globalAlpha = 1; }
      if(n.att.length > 24){ g.font = '800 11px "Bricolage Grotesque", system-ui, sans-serif'; g.fillStyle = T.alerte; g.textAlign = 'center'; g.fillText('+' + (n.att.length - 24), bx + sens * lg / 2, by + ht + 9); } }
    // un client arrivé : un cercle, et ce qu'il a payé
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 12px "Bricolage Grotesque", system-ui, sans-serif'; g.lineWidth = 3;
    for(const e of O.effets){ const k = e.t / .9, x = versX(V, e.x), y = versY(V, e.y); g.globalAlpha = 1 - k; g.strokeStyle = T.pistes[e.l]; g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, t.noeud * (1.2 + k * 1.5), 0, 6.2832); g.stroke();
      if(e.p){ g.lineWidth = 3; g.strokeStyle = nuit ? '#0F1826' : '#fff'; g.fillStyle = nuit ? '#7FE3AE' : '#1B8E50'; g.strokeText('+' + e.p + ' €', x, y - t.noeud * 1.7 - k * 16); g.fillText('+' + e.p + ' €', x, y - t.noeud * 1.7 - k * 16); } g.globalAlpha = 1; }
  }
  // quand on a zoomé : une flèche au bord de l'écran montre chaque lieu qui déborde ailleurs. Rend leurs places, pour pouvoir les toucher
  function alertes(V, G, t0, y0, y1){
    const { g, T } = V, R0 = 15, l = []; for(const id in G.noeuds){ const n = G.noeuds[id]; if(!(n.deb > 0)) continue; const x = versX(V, n.x), y = versY(V, n.y); if(x > -6 && x < V.w + 6 && y > y0 - 10 && y < y1 + 10) continue;
      const cx = clamp(x, R0 + 9, V.w - R0 - 9), cy = clamp(y, y0 + R0 + 9, y1 - R0 - 9), a = Math.atan2(y - cy, x - cx), b = .5 + .5 * Math.sin(t0 * 7); g.save(); g.translate(cx, cy); g.beginPath(); g.arc(0, 0, R0 + 3 + b * 3, 0, 6.2832); g.fillStyle = T.alerte + '44'; g.fill();
      g.save(); g.rotate(a); g.beginPath(); g.moveTo(R0 + 8, 0); g.lineTo(R0 - 3, -8); g.lineTo(R0 - 3, 8); g.closePath(); g.fillStyle = T.alerte; g.fill(); g.restore(); g.beginPath(); g.arc(0, 0, R0, 0, 6.2832); g.fillStyle = T.alerte; g.fill(); g.lineWidth = 2; g.strokeStyle = '#FFFFFF'; g.stroke();
      g.fillStyle = '#FFFFFF'; if(n.lieu !== null) forme(g, n.lieu, 0, 0, 6.2); else { g.beginPath(); g.arc(0, 0, 4, 0, 6.2832); } g.fill(); g.restore(); l.push({ x:cx, y:cy, n:n.id }); }
    return l;
  }
  // le conseil : la piste ou la remontée à tracer, en pointillés ; ou bien ce qu'il faut améliorer, entouré
  function conseil(V, G, c, t0){
    const { g, T, cam } = V, t = tailles(cam.z), b = .5 + .5 * Math.sin(t0 * 4); g.lineJoin = g.lineCap = 'round';
    const rond = (x, y, r) => { g.beginPath(); g.arc(versX(V, x), versY(V, y), r + b * 4, 0, 6.2832); g.lineWidth = 3; g.strokeStyle = T.accent; g.stroke(); };
    if(c.k === 'piste' || c.k === 'remontee'){
      const L = c.k === 'piste' ? c.A.pts : [[G.noeuds[c.a].x, G.noeuds[c.a].y], [G.noeuds[c.b].x, G.noeuds[c.b].y]], coul = c.k === 'piste' ? T.pistes[c.coul] : T.encre, e = t.piste * (c.k === 'piste' ? .8 : .55);
      chemin(V, L); g.lineWidth = t.piste + 7; g.strokeStyle = T.bord; g.globalAlpha = .72; g.stroke(); g.globalAlpha = 1; g.setLineDash([e * .1, e * 2.1]); g.lineDashOffset = -t0 * 16; g.lineWidth = e; g.strokeStyle = coul; g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
      rond(L[0][0], L[0][1], t.noeud * 1.6); const f = L[L.length - 1]; g.globalAlpha = .55; rond(f[0], f[1], t.noeud * 1.6); g.globalAlpha = 1; }
    else if(c.k === 'elargir'){ const p = G.pistes.find(q => q.id === c.p); if(p){ chemin(V, p.pts); g.lineWidth = large(p, t) + 12 + b * 5; g.strokeStyle = T.accent; g.globalAlpha = .45; g.stroke(); g.globalAlpha = 1; } }
    else if(c.k === 'ameliorer'){ const q = G.rem.find(z => z.id === c.q); if(q){ const u = G.noeuds[q.a], v = G.noeuds[q.b]; chemin(V, [[u.x, u.y], [v.x, v.y]]); g.lineWidth = t.piste * 2.2 + b * 5; g.strokeStyle = T.accent; g.globalAlpha = .45; g.stroke(); g.globalAlpha = 1; } }
    else if(c.k === 'agrandir'){ const n = G.noeuds[c.n]; if(n) rond(n.x, n.y, t.noeud * 1.9); }
  }
  // ce que le doigt est en train de tracer
  function apercu(V, G, A, type, t0){
    const { g, T, cam } = V, t = tailles(cam.z); g.lineJoin = g.lineCap = 'round';
    if(type){ const a = { x:A.u.x, y:A.u.y }, b = { x:A.v.x, y:A.v.y }; remontee(V, a, b, type, t, A.ok ? '' : 'non');
      for(const e of [a, b]){ g.beginPath(); g.arc(versX(V, e.x), versY(V, e.y), t.gare, 0, 6.2832); g.fillStyle = T.papier; g.fill(); g.lineWidth = Math.max(2, t.gare * .42); g.strokeStyle = A.ok ? T.encre : T.alerte; g.stroke(); }
      if(A.raison === 'long'){ g.beginPath(); g.arc(versX(V, a.x), versY(V, a.y), A.max * cam.z, 0, 6.2832); g.setLineDash([6, 7]); g.lineWidth = 1.6; g.strokeStyle = T.alerte; g.stroke(); g.setLineDash([]); }
      return; }
    if(A.pts.length > 1){ chemin(V, A.pts); g.lineWidth = t.piste + 4; g.strokeStyle = T.bord; g.stroke(); g.lineWidth = t.piste; g.strokeStyle = T.pistes[A.coul ?? 1]; g.globalAlpha = A.ok ? 1 : .72; g.stroke(); g.globalAlpha = 1; if(A.cum) fleches(V, A, t); }
    if(A.bx && A.pts.length){ const a = A.pts[A.pts.length - 1]; g.beginPath(); g.moveTo(versX(V, a[0]), versY(V, a[1])); g.lineTo(versX(V, A.bx[0]), versY(V, A.bx[1])); g.setLineDash([3, 7]); g.lineWidth = 2.6; g.strokeStyle = T.alerte; g.stroke(); g.setLineDash([]); }
    for(const e of A.passages || []){ g.beginPath(); g.arc(versX(V, e.n.x), versY(V, e.n.y), t.noeud * 1.5, 0, 6.2832); g.lineWidth = 2; g.strokeStyle = T.accent; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); }
    for(const e of [A.dep, A.arr]) if(e){ g.beginPath(); g.arc(versX(V, e.x), versY(V, e.y), t.noeud * 1.65 + Math.sin(t0 * 7) * 1.5, 0, 6.2832); g.lineWidth = 2.4; g.strokeStyle = T.accent; g.stroke(); }
  }
  R.PISTES_DESSIN = { THEMES, fond, partie, apercu, conseil, alertes, couverts, forme, tailles, fondParMorceaux, versX, versY, COTE, cabine, remontee, pointA, echelle, profil };
})(window);
