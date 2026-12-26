/* Plan des pistes : le dessin (style minimaliste, vu du dessus).
   Le fond (teintes d'altitude, relief léger, courbes de niveau, lacs, rochers) est dessiné une fois par cadrage dans une image ;
   les pistes, les remontées et les skieurs sont redessinés à chaque image. */
(R => {
  'use strict';
  const P = R.PISTES, { clamp } = R.PISTES_CARTES;
  const THEMES = {
    jour:{ bas:[214, 226, 214], mi:[232, 239, 242], haut:[253, 254, 255], ligne:'rgba(104,134,164,.26)', maitre:'rgba(88,120,152,.46)', texte:'rgba(76,108,140,.75)', ombre:.16, encre:'#22252E', papier:'#FFFFFF', lac:'#BFE0F2', lacb:'#7FB9DA', roc:'#C5CAD3', rocb:'#8C94A3', neige:'rgba(255,255,255,.9)',
      pistes:['#2DB56C', '#2F7DE1', '#EC3B45', '#22252E'], bord:'rgba(255,255,255,.92)', alerte:'#EC3B45', accent:'#FF6A2B' },
    nuit:{ bas:[22, 32, 48], mi:[29, 42, 62], haut:[44, 60, 84], ligne:'rgba(150,185,225,.16)', maitre:'rgba(160,195,235,.3)', texte:'rgba(165,195,230,.6)', ombre:.3, encre:'#EEF3FA', papier:'#18222F', lac:'#1B4A66', lacb:'#3E85A8', roc:'#46506180', rocb:'#7E8AA0', neige:'rgba(14,22,34,.85)',
      pistes:['#35C97B', '#4C95F5', '#FF5560', '#E9ECF2'], bord:'rgba(14,22,34,.9)', alerte:'#FF5560', accent:'#FF8A4C' },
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
  // Dessine la montagne M dans le contexte g (taille w × h en points), vue par cam { x, y, z } : centre et zoom
  function fond(g, M, cam, w, h, T, pas = 4, noms = true){
    const nx = Math.ceil(w / pas) + 2, ny = Math.ceil(h / pas) + 2, A = new Float32Array(nx * ny), X = i => (i * pas - w / 2) / cam.z + cam.x, Y = j => (j * pas - h / 2) / cam.z + cam.y;
    for(let j = 0; j < ny; j++) for(let i = 0; i < nx; i++) A[j * nx + i] = M.alt(X(i), Y(j));
    // teintes et relief
    const c = document.createElement('canvas'); c.width = nx; c.height = ny; const q = c.getContext('2d'), im = q.createImageData(nx, ny), d = im.data, ech = pas / cam.z * 5, amp = M.zmax - M.zmin;
    for(let j = 0; j < ny; j++) for(let i = 0; i < nx; i++){
      const k = j * nx + i, z = A[k], t = clamp((z - M.zmin) / amp, 0, 1), gx = (A[j * nx + Math.min(nx - 1, i + 1)] - A[j * nx + Math.max(0, i - 1)]) / ech * .5, gy = (A[Math.min(ny - 1, j + 1) * nx + i] - A[Math.max(0, j - 1) * nx + i]) / ech * .5;
      let col = t < .3 ? mel(T.bas, T.mi, t / .3) : mel(T.mi, T.haut, (t - .3) / .7);
      if(z < M.mer) col = T.mer || (T.mer = T.lac.match(/\w\w/g).slice(0, 3).map(v => parseInt(v, 16)));
      else { const l = clamp((gx * .75 + gy * .6), -1, 1) * T.ombre; col = l < 0 ? mel(col, [255, 255, 255], -l * .5) : mel(col, [40, 62, 100], l); }
      const o = k * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    q.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, -pas / 2, -pas / 2, nx * pas, ny * pas);
    // courbes de niveau (tous les 50 m, une plus marquée tous les 200 m)
    const fin = new Path2D(), gros = new Path2D(), rive = new Path2D(), etiq = [], eq = cam.z < .4 ? 100 : 50;
    const seg = (i, j, v, path) => {
      const k = j * nx + i, a = A[k], b = A[k + 1], e = A[k + nx + 1], f = A[k + nx], m = (a > v ? 1 : 0) | (b > v ? 2 : 0) | (e > v ? 4 : 0) | (f > v ? 8 : 0); if(!m || m === 15) return;
      const x = i * pas, y = j * pas, H = () => [x + (v - a) / (b - a) * pas, y], D = () => [x + pas, y + (v - b) / (e - b) * pas], B = () => [x + (v - f) / (e - f) * pas, y + pas], G = () => [x, y + (v - a) / (f - a) * pas];
      const s = (p, r) => { path.moveTo(p[0], p[1]); path.lineTo(r[0], r[1]); };
      if(m === 1 || m === 14) s(G(), H()); else if(m === 2 || m === 13) s(H(), D()); else if(m === 3 || m === 12) s(G(), D()); else if(m === 4 || m === 11) s(D(), B()); else if(m === 6 || m === 9) s(H(), B()); else if(m === 7 || m === 8) s(G(), B()); else { s(G(), H()); s(D(), B()); }
      if(noms && v % 200 === 0 && (i * 7 + j * 13) % 41 === 0) etiq.push([x + pas / 2, y + pas / 2, v, Math.atan2(e + f - a - b, b + e - a - f) + Math.PI / 2]);
    };
    for(let j = 0; j < ny - 1; j++) for(let i = 0; i < nx - 1; i++){
      const k = j * nx + i, a = A[k], b = A[k + 1], e = A[k + nx + 1], f = A[k + nx], lo = Math.min(a, b, e, f), hi = Math.max(a, b, e, f);
      if(M.mer > -1e8 && lo < M.mer && hi > M.mer) seg(i, j, M.mer, rive);
      for(let v = Math.ceil(Math.max(lo, M.mer) / eq) * eq; v < hi; v += eq) seg(i, j, v, v % 200 ? fin : gros);
    }
    g.lineWidth = 1; g.strokeStyle = T.ligne; g.stroke(fin); g.lineWidth = 1.15; g.strokeStyle = T.maitre; g.stroke(gros);
    if(M.mer > -1e8){ g.lineWidth = 2.5; g.strokeStyle = T.lacb; g.stroke(rive); }
    // quelques altitudes écrites sur les courbes
    g.font = '600 9px "Bricolage Grotesque", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const mis = [];
    for(const e of etiq){ if(e[0] < 30 || e[0] > w - 30 || mis.some(m => Math.hypot(m[0] - e[0], m[1] - e[1]) < 150)) continue; mis.push(e); let a = e[3]; while(a > Math.PI / 2) a -= Math.PI; while(a < -Math.PI / 2) a += Math.PI; g.save(); g.translate(e[0], e[1]); g.rotate(a); g.fillStyle = T.texte; g.lineWidth = 3; g.strokeStyle = `rgb(${T.mi.join(',')})`; g.strokeText(e[2], 0, 0); g.fillText(e[2], 0, 0); g.restore(); }
    const sx = x => (x - cam.x) * cam.z + w / 2, sy = y => (y - cam.y) * cam.z + h / 2;
    const contour = p => { g.beginPath(); p.forEach((v, i) => { const n = p[(i + 1) % p.length]; if(!i) g.moveTo((sx(v[0]) + sx(n[0])) / 2, (sy(v[1]) + sy(n[1])) / 2); const o = p[(i + 2) % p.length]; g.quadraticCurveTo(sx(n[0]), sy(n[1]), (sx(n[0]) + sx(o[0])) / 2, (sy(n[1]) + sy(o[1])) / 2); }); g.closePath(); };
    for(const l of M.lacs){ contour(l); g.fillStyle = T.lac; g.fill(); g.lineWidth = 2; g.strokeStyle = T.lacb; g.stroke(); }
    for(const l of M.rochers){ g.save(); contour(l); g.fillStyle = T.roc; g.fill(); g.clip(); g.strokeStyle = T.rocb; g.lineWidth = 1.2; g.beginPath(); let a = [1e9, 1e9, -1e9, -1e9]; for(const v of l) a = [Math.min(a[0], sx(v[0])), Math.min(a[1], sy(v[1])), Math.max(a[2], sx(v[0])), Math.max(a[3], sy(v[1]))]; for(let x = a[0] - (a[3] - a[1]); x < a[2]; x += 6){ g.moveTo(x, a[3]); g.lineTo(x + a[3] - a[1], a[1]); } g.stroke(); g.restore(); contour(l); g.lineWidth = 1.6; g.strokeStyle = T.rocb; g.stroke(); }
  }

  /* ---------- Pendant la partie ---------- */
  // V : { g, w, h, cam, T } ; tailles à l'écran selon le zoom
  function tailles(z){ return { piste:clamp(9 * z, 4.6, 10), noeud:clamp(15 * z, 8.5, 17), gare:clamp(10 * z, 5.5, 11), sk:clamp(5.8 * z, 3.4, 6.4), cab:clamp(z * 1.05, .76, 1.2) }; }
  const versX = (V, x) => (x - V.cam.x) * V.cam.z + V.w / 2, versY = (V, y) => (y - V.cam.y) * V.cam.z + V.h / 2;
  function chemin(V, pts){ const g = V.g; g.beginPath(); for(let i = 0; i < pts.length; i++){ const x = versX(V, pts[i][0]), y = versY(V, pts[i][1]); i ? g.lineTo(x, y) : g.moveTo(x, y); } }
  function pointA(p, s){ const c = p.cum; let a = 0, b = c.length - 1; while(b - a > 1){ const m = (a + b) >> 1; if(c[m] <= s) a = m; else b = m; } const l = c[b] - c[a] || 1, t = clamp((s - c[a]) / l, 0, 1), u = p.pts[a], v = p.pts[b]; return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, (v[0] - u[0]) / l, (v[1] - u[1]) / l]; }
  function fleches(V, p, t){                   // de petits chevrons dans le sens de la descente
    const g = V.g, pas = 74 / V.cam.z, w = t.piste * .27; g.beginPath();
    for(let s = pas * .5; s < p.L - 10; s += pas){ const q = pointA(p, s), x = versX(V, q[0]), y = versY(V, q[1]), dx = q[2], dy = q[3]; g.moveTo(x - dx * w - dy * w, y - dy * w + dx * w); g.lineTo(x + dx * w * .6, y + dy * w * .6); g.lineTo(x - dx * w + dy * w, y - dy * w - dx * w); }
    g.lineWidth = Math.max(1, t.piste * .19); g.strokeStyle = 'rgba(255,255,255,.85)'; if(V.T === THEMES.nuit && p.coul === 3) g.strokeStyle = 'rgba(20,28,40,.8)'; g.stroke();
  }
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
  function cabine(V, x, y, ang, q, pax, t){
    const g = V.g, [w0, h0, col] = COTE[q], k = t.cab, w = w0 * k, h = h0 * k, T = V.T;
    if(q === 'teleski'){ if(!pax.length) return; g.fillStyle = T.pistes[pax[0].n]; g.strokeStyle = T.bord; g.lineWidth = 1; forme(g, pax[0].f, x, y, t.sk * .95); g.fill(); g.stroke(); return; }
    g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = T.encre; g.strokeStyle = T.bord; g.lineWidth = 1.2; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 2.6 * k); g.fill(); g.stroke();
    const lig = Math.ceil((q === 'telesiege' ? 3 : q === 'telecabine' ? 6 : 18) / col), px = w / col, py = h / lig, r = Math.min(px, py) * .36;
    pax.forEach((s, i) => { const cx = -w / 2 + px * (i % col + .5), cy = -h / 2 + py * (Math.floor(i / col) + .5); g.save(); g.translate(cx, cy); g.rotate(-ang); g.fillStyle = s.n === 3 ? (V.T === THEMES.nuit ? '#5B6577' : '#FFFFFF') : ['#4BE08F', '#6FB0FF', '#FF7B83'][s.n]; if(V.T === THEMES.nuit && s.n < 3) g.fillStyle = ['#0E8A4A', '#1B5FBF', '#C71F2B'][s.n]; forme(g, s.f, 0, 0, r); g.fill(); g.restore(); });
    g.restore();
  }

  function partie(V, G, O){                    // O : { t (horloge), sel, apercu, effets }
    const { g, T, cam } = V, t = tailles(cam.z), L = P.lieux(G), nuit = T === THEMES.nuit; g.lineJoin = 'round'; g.lineCap = 'round';
    // les pistes : les bords clairs d'abord, puis les couleurs (les plus dures dessous)
    const ps = G.pistes.slice().sort((a, b) => (b.fan ? 1 : 0) - (a.fan ? 1 : 0) || b.coul - a.coul);
    for(const p of ps) if(!p.fan){ chemin(V, p.pts); g.lineWidth = t.piste + 3.4; g.strokeStyle = T.bord; g.stroke(); if(O.sel && O.sel.p === p.id){ g.lineWidth = t.piste + 11; g.strokeStyle = T.accent + '66'; g.stroke(); } }
    for(const p of ps){ g.globalAlpha = p.fan ? .25 : 1; chemin(V, p.pts); g.lineWidth = t.piste; g.strokeStyle = T.pistes[p.coul]; g.stroke(); if(!p.fan) fleches(V, p, t); g.globalAlpha = 1; }
    for(const q of G.rem) remontee(V, G.noeuds[q.a], G.noeuds[q.b], q.type, t, q.fan ? 'fan' : O.sel && O.sel.q === q.id ? 'sel' : '');
    // carrefours et gares
    for(const id in G.noeuds){ const n = G.noeuds[id]; if(n.lieu !== null) continue; const gare = G.rem.some(q => q.a === n.id || q.b === n.id), r = gare ? t.gare : t.piste * .42, x = versX(V, n.x), y = versY(V, n.y); g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = T.papier; g.fill(); if(gare){ g.lineWidth = Math.max(2, r * .42); g.strokeStyle = T.encre; g.stroke(); } }
    // les skieurs sur les pistes : ils godillent un peu
    for(const k of G.glisse){ const p = G.pistes.find(q => q.id === k.p); if(!p) continue; const q = pointA(p, k.s), e = Math.sin(k.s * .16 + k.o * 6) * t.piste * .16; const x = versX(V, q[0]) - q[3] * e, y = versY(V, q[1]) + q[2] * e; g.fillStyle = T.pistes[k.sk.n]; g.strokeStyle = nuit ? '#0E1622' : '#FFFFFF'; g.lineWidth = 2; forme(g, k.sk.f, x, y, t.sk * 1.12); g.fill(); g.stroke(); }
    // les véhicules : ceux qui montent d'un côté du câble, ceux qui descendent de l'autre
    for(const q of G.rem){ const a = G.noeuds[q.a], b = G.noeuds[q.b], ux = (b.x - a.x) / q.L, uy = (b.y - a.y) / q.L, ang = Math.atan2(uy, ux), dec = q.type === 'teleski' ? 0 : t.cab * (q.type === 'telepherique' ? 11 : 7.5), cab = P.REM[q.type].cabines;
      q.v.forEach((v, i) => { const monte = cab ? i === 0 : v.u < q.L, s = cab ? v.u : v.u < q.L ? v.u : 2 * q.L - v.u, c = monte ? 1 : -1; if(q.fan && !v.pax.length) return; if(q.type === 'teleski' && !monte) return;
        cabine(V, versX(V, a.x + ux * s) - uy * dec * c, versY(V, a.y + uy * s) + ux * dec * c, ang, q.type, v.pax, t); }); }
    // les lieux
    for(const n of L){ const x = versX(V, n.x), y = versY(V, n.y), neuf = n.neuf ? clamp((O.t - (O.vuNeuf && O.vuNeuf[n.id] || 0)) / .5, 0, 1) : 1, r = t.noeud * (neuf < 1 ? 1.7 - .7 * neuf : 1);
      if(neuf < 1){ g.beginPath(); g.arc(x, y, r * (1 + 3 * (1 - neuf)), 0, 6.2832); g.strokeStyle = T.accent; g.lineWidth = 3 * neuf; g.stroke(); }
      forme(g, n.lieu, x, y, r); g.lineWidth = r * .44; g.strokeStyle = T.encre; g.fillStyle = nuit ? '#0F1826' : '#FFFFFF'; g.fill(); g.stroke(); }
    // ceux qui attendent, et l'anneau de débordement
    for(const id in G.noeuds){ const n = G.noeuds[id]; if(!n.att.length && !n.deb) continue; const x = versX(V, n.x), y = versY(V, n.y), r = n.lieu !== null ? t.noeud : t.gare, pas = t.sk * 2.35, cap = P.capacite(G, n);
      if(n.deb > 0){ const R0 = r * 2.05; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + n.deb * 6.2832); g.closePath(); g.fillStyle = T.alerte + '55'; g.fill(); g.beginPath(); g.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + n.deb * 6.2832); g.lineWidth = 3; g.strokeStyle = T.alerte; g.stroke(); if(n.lieu !== null){ forme(g, n.lieu, x, y, r); g.lineWidth = r * .44; g.strokeStyle = n.deb > .6 && Math.sin(O.t * 10) > 0 ? T.alerte : T.encre; g.fillStyle = nuit ? '#0F1826' : '#FFFFFF'; g.fill(); g.stroke(); } }
      const droite = x < V.w - r - pas * 7, sens = droite ? 1 : -1, col = 6, nb = Math.min(n.att.length, 24), lg = Math.min(nb, col) * pas, ht = Math.ceil(nb / col) * pas, bx = x + sens * (r * 1.7 + pas * .3), by = y - ht / 2;
      g.fillStyle = T.neige; g.beginPath(); g.roundRect(droite ? bx - pas * .25 : bx - lg - pas * .05, by - pas * .12, lg + pas * .3, ht + pas * .24, pas * .45); g.fill();
      for(let i = 0; i < nb; i++){ const s = n.att[i], cx = bx + sens * pas * (i % col + .5), cy = by + pas * (Math.floor(i / col) + .5), coince = O.bloque && O.bloque(s, n.id); g.globalAlpha = i >= cap ? .55 + .45 * Math.sin(O.t * 8) ** 2 : 1; g.fillStyle = T.pistes[s.n]; forme(g, s.f, cx, cy, t.sk * .92); g.fill(); if(coince){ g.beginPath(); g.arc(cx, cy, t.sk * 1.35, 0, 6.2832); g.lineWidth = 1; g.strokeStyle = T.pistes[s.n]; g.setLineDash([1.6, 1.8]); g.stroke(); g.setLineDash([]); } g.globalAlpha = 1; }
      if(n.att.length > 24){ g.font = '800 11px "Bricolage Grotesque", system-ui, sans-serif'; g.fillStyle = T.alerte; g.textAlign = 'center'; g.fillText('+' + (n.att.length - 24), bx + sens * lg / 2, by + ht + 9); } }
    // les « +1 »
    for(const e of O.effets){ const k = e.t / .7; g.globalAlpha = 1 - k; g.strokeStyle = T.pistes[e.l]; g.lineWidth = 2.2; g.beginPath(); g.arc(versX(V, e.x), versY(V, e.y), t.noeud * (1.2 + k * 1.5), 0, 6.2832); g.stroke(); g.globalAlpha = 1; }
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
  R.PISTES_DESSIN = { THEMES, fond, partie, apercu, forme, tailles, versX, versY, COTE, cabine, remontee, pointA };
})(window);
