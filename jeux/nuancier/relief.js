/* Nuancier : le relief des images.
   Les couleurs doivent rester exactes : le relief est donc un calque transparent posé par-dessus l'image, vide au milieu des zones ;
   il ne fait que bomber les bords (lumière en haut à gauche) et poser l'ombre du personnage sur le fond.
   calque(clé, svg, taille, masque) → une promesse de toile. La zone à trouver est peinte en gris avant le calcul : le calque ne trahit pas sa couleur. */
window.NUANCIER_RELIEF = (() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function flou(A, w, h, r){
    let S = A; const n = 2 * r + 1;
    for(let p = 0; p < 2; p++){
      const B = new Float32Array(A.length), D = new Float32Array(A.length);
      for(let j = 0; j < h; j++){ const o = j * w; let s = 0; for(let i = -r; i <= r; i++) s += S[o + clamp(i, 0, w - 1)]; for(let i = 0; i < w; i++){ B[o + i] = s / n; s += S[o + Math.min(w - 1, i + r + 1)] - S[o + Math.max(0, i - r)]; } }
      for(let i = 0; i < w; i++){ let s = 0; for(let j = -r; j <= r; j++) s += B[clamp(j, 0, h - 1) * w + i]; for(let j = 0; j < h; j++){ D[j * w + i] = s / n; s += B[Math.min(h - 1, j + r + 1) * w + i] - B[Math.max(0, j - r) * w + i]; } }
      S = D;
    }
    return S;
  }
  // le fond : ce qu'on atteint depuis le haut et les côtés sans changer de couleur
  function fond(d, w, h){
    const F = new Uint8Array(w * h), pile = [], pareil = (a, b) => Math.abs(d[a * 4] - d[b * 4]) + Math.abs(d[a * 4 + 1] - d[b * 4 + 1]) + Math.abs(d[a * 4 + 2] - d[b * 4 + 2]) < 26;
    const graine = Math.round(w * .02) + Math.round(h * .02) * w, poser = k => { if(!F[k] && pareil(k, graine)){ F[k] = 1; pile.push(k); } };
    for(let i = 0; i < w; i++) poser(i); for(let j = 0; j < h * .8; j++){ poser(j * w); poser(j * w + w - 1); }
    while(pile.length){ const k = pile.pop(), x = k % w; if(x) poser(k - 1); if(x < w - 1) poser(k + 1); if(k >= w) poser(k - w); if(k < w * (h - 1)) poser(k + w); }
    return F;
  }
  function peindre(d, w, h){
    const n = w * h, F = fond(d, w, h), A = new Float32Array(n), E = new Float32Array(n), u = w / 200;
    for(let k = 0; k < n; k++) A[k] = F[k] ? 0 : 1;
    // les bords entre deux couleurs
    for(let j = 0; j < h - 1; j++) for(let i = 0; i < w - 1; i++){ const k = j * w + i, q = k * 4, e = Math.max(Math.abs(d[q] - d[q + 4]) + Math.abs(d[q + 1] - d[q + 5]) + Math.abs(d[q + 2] - d[q + 6]), Math.abs(d[q] - d[q + w * 4]) + Math.abs(d[q + 1] - d[q + w * 4 + 1]) + Math.abs(d[q + 2] - d[q + w * 4 + 2])); if(e > 50) E[k] = 1; }
    const a1 = flou(A, w, h, Math.max(1, Math.round(1.1 * u))), a2 = flou(A, w, h, Math.round(3.4 * u)), e1 = flou(E, w, h, Math.max(1, Math.round(1 * u))), e2 = flou(E, w, h, Math.max(2, Math.round(2.6 * u))), om = flou(A, w, h, Math.round(4.2 * u));
    const H = new Float32Array(n); for(let k = 0; k < n; k++) H[k] = (a1[k] * 2.2 + a2[k] * 7 - (e1[k] * 1.5 + e2[k] * 5) * a1[k]) * u;
    const R = new Uint8ClampedArray(n * 4), dx0 = Math.round(3 * u), dy0 = Math.round(4.6 * u);
    for(let j = 0; j < h; j++) for(let i = 0; i < w; i++){ const k = j * w + i, q = k * 4; let noir = 0, blanc = 0;
      if(F[k]){ noir = .42 * om[Math.max(0, j - dy0) * w + Math.max(0, i - dx0)]; }                                  // l'ombre portée, sur le fond
      else { const gx = H[k + (i < w - 1 ? 1 : 0)] - H[k - (i ? 1 : 0)], gy = H[k + (j < h - 1 ? w : 0)] - H[k - (j ? w : 0)], lg = 1 / Math.sqrt(gx * gx + gy * gy + 1), v = (gx * .5 + gy * .62 + .6) * lg - .6;
        if(v < 0) noir = Math.min(.42, -v * .62 + (1 - lg) * .05); else blanc = Math.min(.42, v * .85); const s = Math.pow(Math.max(0, (gx * .33 + gy * .42 + .85) * lg), 40); if(s > .02) blanc = Math.min(.8, blanc + (s - .0015) * .3 * Math.min(1, (1 - lg) * 9)); }
      if(noir > blanc){ R[q + 3] = 255 * noir; } else if(blanc > .004){ R[q] = R[q + 1] = R[q + 2] = 255; R[q + 3] = 255 * blanc; } }
    return R;
  }
  const RETENUS = new Map();
  const charger = (svg, t) => new Promise((ok, non) => { const im = new Image(); im.onload = () => ok(im); im.onerror = non; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${t}" height="${t}" `)); });
  // masque : la même image avec la zone à trouver en MASQUE ; le calque y est presque vide (juste un filet au bord), pour que la couleur se juge bien
  const MASQUE = '#FE01FD';
  function calque(cle, svg, taille, masque){
    const c0 = cle + '/' + taille; if(RETENUS.has(c0)) return RETENUS.get(c0);
    const p = (async () => { try{
      const ims = await Promise.all([charger(svg, taille), masque ? charger(masque, taille) : null]), c = document.createElement('canvas'); c.width = c.height = taille; const g = c.getContext('2d', { willReadFrequently:true });
      const lire = im => { g.clearRect(0, 0, taille, taille); g.drawImage(im, 0, 0, taille, taille); return g.getImageData(0, 0, taille, taille); };
      const I = lire(ims[0]), R = peindre(I.data, taille, taille);
      if(ims[1]){ const m = lire(ims[1]).data; for(let q = 0; q < m.length; q += 4) if(m[q] > 215 && m[q + 1] < 45 && m[q + 2] > 215) R[q + 3] = Math.max(0, R[q + 3] * .42 - 18); }
      I.data.set(R); g.putImageData(I, 0, 0); return c; }catch(e){ return null; } })();
    RETENUS.set(c0, p); if(RETENUS.size > 60) RETENUS.delete(RETENUS.keys().next().value);
    return p;
  }
  return { calque, MASQUE };
})();
