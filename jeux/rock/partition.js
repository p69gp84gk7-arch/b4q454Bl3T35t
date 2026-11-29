/* Rock Altitude : les partitions (les notes à jouer sur les bandes).
   - Pour les morceaux composés : la guitare solo devient des notes ; la bande suit la hauteur (plus aigu = plus à droite),
     on garde moins de notes en Facile, des notes longues pour les notes tenues ; en Moyen et en Difficile, des doubles notes
     (deux bandes en même temps) et des notes glissées (une note tenue qui passe sur la bande voisine : le doigt glisse).
   - Pour les musiques du joueur (MP3) : on écoute le morceau (les attaques dans les graves, les médiums et les aigus),
     on trouve le tempo, et on place les notes sur les attaques fortes, calées sur la grille des temps. */
window.ROCK_PARTITION = (() => {
  'use strict';
  const DIFF = {
    // accords : la chance d'une double note sur un temps fort ; glisses : la chance qu'une note tenue soit glissée
    debutant:{ nom:'Débutant', voies:3, ecart:2, ecartVite:2, long:3, accords:0, glisses:0, vue:2.4, fenetre:.16, perte:.025 },
    facile:{ nom:'Facile', voies:3, ecart:1, ecartVite:2, long:2, accords:0, glisses:0, vue:2.1, fenetre:.13, perte:.035 },
    moyen:{ nom:'Moyen', voies:4, ecart:.5, ecartVite:1, long:1.5, accords:.3, glisses:.6, pauseGl:6, vue:1.7, fenetre:.11, perte:.055 },
    difficile:{ nom:'Difficile', voies:4, ecart:.25, ecartVite:.5, long:1.5, accords:.7, glisses:.7, pauseGl:4, vue:1.35, fenetre:.095, perte:.07 },
  };
  // le temps (s) d'un battement, avec le balancé (swing) des croches
  function temps(b, bpm, swing = 0){
    const e = Math.floor(b), f = b - e, d = swing * .1667;
    const g = f < .5 ? f * (.5 + d) / .5 : .5 + d + (f - .5) * (.5 - d) / .5;
    return (e + g) * 60 / bpm;
  }
  const graine = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // la bande d'une note : sa hauteur par rapport aux notes voisines (sur ±4 temps)
  function voies(notes, L){
    const res = [];
    for(let i = 0; i < notes.length; i++){
      const n = notes[i]; let lo = Infinity, hi = -Infinity;
      for(let j = i; j >= 0 && notes[j].b > n.b - 4; j--){ lo = Math.min(lo, notes[j].m); hi = Math.max(hi, notes[j].m); }
      for(let j = i; j < notes.length && notes[j].b < n.b + 4; j++){ lo = Math.min(lo, notes[j].m); hi = Math.max(hi, notes[j].m); }
      if(hi - lo < 4){ const c = (hi + lo) / 2; lo = c - 2.5; hi = c + 2.5; }
      let v = Math.round((n.m - lo) / (hi - lo) * (L - 1));
      const p = res.length ? notes[i - 1] : null, pv = res.length ? res[res.length - 1] : null;
      if(p && n.m !== p.m && v === pv) v = clamp(v + Math.sign(n.m - p.m), 0, L - 1);
      if(p && n.m === p.m) v = pv;
      if(p && n.m !== p.m && v === pv) v = pv === 0 ? 1 : pv - 1;
      res.push(clamp(v, 0, L - 1));
    }
    return res;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function depuisMorceau(m, arr, cle){
    const D = DIFF[cle], L = D.voies, vite = m.bpm >= 135, ecart = vite ? D.ecartVite : D.ecart;
    // les notes gardées : assez espacées pour la difficulté
    const garde = []; let der = -9;
    arr.solo.forEach((n, i) => {
      if(n.b - der < ecart - 1e-6) return;
      if((cle === 'facile' || cle === 'debutant') && n.dur < .5 && Math.abs(n.b - Math.round(n.b)) > 1e-6 && n.b - der < 1) return;
      garde.push(Object.assign({ i }, n)); der = n.b;
    });
    const vs = voies(garde, L), R = graine(m.bpm * 31 + L), out = [];
    garde.forEach((n, k) => {
      const t = temps(n.b, m.bpm, m.swing), suivante = garde[k + 1];
      // une note longue : tenue au moins « long » temps (et pas jusqu'à la note suivante)
      let long = 0;
      if(n.dur >= D.long - 1e-6){ const fin = Math.min(n.b + n.dur, suivante ? suivante.b : 1e9) - .25; if(fin - n.b >= .75) long = temps(fin, m.bpm, m.swing) - t; }
      const note = { t, v:vs[k], long, etoile:n.etoile, sec:n.sec, solo:n.i, b:n.b, durS:temps(n.b + n.dur, m.bpm, m.swing) - t };
      out.push(note);
      // les accords : sur les notes appuyées (début de mesure, tenues), une deuxième bande
      if(n.dur >= 1 && Math.abs(n.b % 4) < 1e-6 && R() < D.accords){
        const v2 = note.v + (note.v >= L - 1 ? -1 : note.v === 0 ? 1 : R() < .5 ? -1 : 1);
        out.push(Object.assign({}, note, { v:v2, double:true }));
      }
    });
    return finir(out, D);
  }
  // les phrases « étoile » : toutes réussies, elles remplissent la jauge étoile
  function finir(notes, D){
    notes.sort((a, b) => a.t - b.t || a.v - b.v);
    // les notes glissées : une note tenue (seule) qui passe, à mi-chemin, sur la bande voisine. De préférence vers la bande
    // de la note suivante ; jamais vers une bande où une autre note arrive pendant ce temps.
    // Une note suivie d'un petit silence (une demi-seconde au moins) peut devenir une note tenue pour être glissée.
    if(D.glisses){
      const R = graine(notes.length * 7 + D.voies); let dernierGl = -99;
      notes.forEach((n, i) => {
        if(n.double || (notes[i - 1] && notes[i - 1].t === n.t) || (notes[i + 1] && notes[i + 1].t === n.t)) return;
        const apres = notes[i + 1] ? notes[i + 1].t - n.t : 2;
        const long = n.long || (apres >= .42 ? Math.min(apres - .12, 1) : 0);
        // (pas plus d'un glissé toutes les 6 secondes en Moyen, toutes les 4 secondes en Difficile)
        if(long < .3 || n.t - dernierGl < D.pauseGl || R() >= D.glisses) return;
        const suiv = notes.find(x => x.t >= n.t + long - 1e-6);
        const v2 = suiv && suiv.v !== n.v ? n.v + Math.sign(suiv.v - n.v) : n.v === 0 ? 1 : n.v === D.voies - 1 ? n.v - 1 : n.v + (R() < .5 ? -1 : 1);
        if(notes.some(x => x !== n && x.v === v2 && x.t > n.t - .25 && x.t < n.t + long + .15)) return;
        n.long = long; n.gl = v2; n.tg = n.t + long * .5; dernierGl = n.t;
      });
    }
    notes.forEach((n, i) => { n.id = i; n.etat = 0; });
    return { notes, D };
  }

  /* ---------- Les musiques du joueur ----------
     Deux temps : ecouter(buffer) analyse la musique une fois (c'est long : quelques secondes) ; ecrire(analyse, difficulté) fabrique les notes
     (instantané : on peut donc proposer plusieurs difficultés et montrer combien de notes chacune donne).
     L'écoute : un spectrogramme (FFT), le « flux spectral » dans 4 bandes (grave, bas-médium, médium, aigu : ce qui monte d'une image à l'autre),
     le tempo (autocorrélation), puis le suivi des battements (programmation dynamique : il suit un tempo qui varie un peu, comme un groupe qui joue
     en vrai), les temps forts (début de mesure, là où le grave frappe), l'énergie de chaque mesure (couplets calmes, refrains forts). */
  function fft(re, im, N, cos, sin, rev){
    for(let i = 0; i < N; i++){ const j = rev[i]; if(j > i){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for(let size = 2; size <= N; size <<= 1){
      const half = size >> 1, step = N / size;
      for(let i = 0; i < N; i += size) for(let j = 0, k = 0; j < half; j++, k += step){
        const a = i + j, b = a + half, tr = re[b] * cos[k] + im[b] * sin[k], ti = im[b] * cos[k] - re[b] * sin[k];
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
  }
  const centile = (tab, q) => { const c = Float32Array.from(tab).sort(); return c[Math.min(c.length - 1, Math.floor(q * c.length))]; };
  const BANDES = [[40, 150], [150, 600], [600, 2500], [2500, 9000]];

  function ecouter(buffer){
    const sr = buffer.sampleRate, n = buffer.length, N = 1024, hop = 512, nf = Math.floor((n - N) / hop);
    if(nf < 200) throw new Error('musique trop courte');
    const c0 = buffer.getChannelData(0), c1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : c0, fps = sr / hop;
    // de quoi faire la FFT
    const cos = new Float32Array(N / 2), sin = new Float32Array(N / 2), rev = new Uint16Array(N), fen = new Float32Array(N);
    for(let k = 0; k < N / 2; k++){ cos[k] = Math.cos(2 * Math.PI * k / N); sin[k] = Math.sin(2 * Math.PI * k / N); }
    for(let i = 0, b = Math.log2(N); i < N; i++){ let r = 0; for(let k = 0; k < b; k++) if(i & (1 << k)) r |= 1 << (b - 1 - k); rev[i] = r; fen[i] = .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)); }
    const bins = BANDES.map(([a, b]) => [Math.max(1, Math.round(a * N / sr)), Math.min(N / 2 - 1, Math.round(b * N / sr))]);
    const re = new Float32Array(N), im = new Float32Array(N), L = new Float32Array(N / 2), Lp = new Float32Array(N / 2);
    const F = BANDES.map(() => new Float32Array(nf)), M = BANDES.map(() => new Float32Array(nf)), rms = new Float32Array(nf);
    for(let f = 0; f < nf; f++){
      const o = f * hop; let e = 0;
      for(let i = 0; i < N; i++){ const x = (c0[o + i] + c1[o + i]) * .5; re[i] = x * fen[i]; im[i] = 0; e += x * x; }
      rms[f] = Math.sqrt(e / N);
      fft(re, im, N, cos, sin, rev);
      for(let k = 1; k < N / 2; k++) L[k] = Math.log(1 + 100 * Math.sqrt(re[k] * re[k] + im[k] * im[k]) / (N / 4));
      for(let b = 0; b < 4; b++){
        let fl = 0, m = 0;
        for(let k = bins[b][0]; k <= bins[b][1]; k++){ const prev = Math.max(Lp[k - 1], Lp[k], Lp[k + 1]); const d = L[k] - prev; if(d > 0) fl += d; m += Math.exp(L[k]) - 1; }
        F[b][f] = fl; M[b][f] = m;
      }
      Lp.set(L);
    }
    // la force des attaques : chaque bande ramenée à la même échelle, puis additionnées
    const Fn = F.map(t => { const q = Math.max(centile(t, .9), 1e-3); return t.map(v => v / q); });
    const W = [1.1, 1, .9, .7], O0 = new Float32Array(nf);
    for(let f = 0; f < nf; f++) O0[f] = W[0] * Fn[0][f] + W[1] * Fn[1][f] + W[2] * Fn[2][f] + W[3] * Fn[3][f];
    const O1 = new Float32Array(nf); for(let f = 1; f < nf - 1; f++) O1[f] = .25 * O0[f - 1] + .5 * O0[f] + .25 * O0[f + 1];
    const w = Math.round(fps * .4), O = new Float32Array(nf); { let acc = 0; for(let f = 0; f < nf; f++){ acc += O1[f]; if(f >= 2 * w + 1) acc -= O1[f - 2 * w - 1]; const cnt = Math.min(f + 1, 2 * w + 1); O[f] = Math.max(0, O1[f] - acc / cnt); } }
    const ech = Math.max(centile(O, .95), 1e-3); for(let f = 0; f < nf; f++) O[f] /= ech;
    // le tempo : l'autocorrélation (avec ses multiples), plus probable autour de 120 battements par minute
    const lagMin = Math.floor(fps * 60 / 200), lagMax = Math.ceil(fps * 60 / 55) * 4 + 2, ac = new Float32Array(lagMax + 2);
    { const lim = Math.min(nf - 1, nf); for(let lag = lagMin; lag <= lagMax && lag < nf - 10; lag++){ let s = 0; for(let f = 0; f + lag < lim; f += 1) s += O[f] * O[f + lag]; ac[lag] = s / (nf - lag); } }
    const acf = x => { const i = Math.floor(x), r = x - i; return (ac[i] || 0) * (1 - r) + (ac[i + 1] || 0) * r; };
    let bpm = 120, best = -1;
    for(let b = 60; b <= 190; b += .25){
      const lag = fps * 60 / b; let sc = acf(lag) + .5 * acf(lag * 2) + .25 * acf(lag * 4) + .3 * acf(lag * 1.5);
      sc *= Math.exp(-.5 * Math.pow(Math.log2(b / 118) / .85, 2));
      if(sc > best){ best = sc; bpm = b; }
    }
    // le suivi des battements : le chemin qui passe par les plus fortes attaques en gardant un écart régulier (avec une petite liberté)
    const T = fps * 60 / bpm, mu = O.reduce((a, b) => a + b, 0) / nf, sd = Math.sqrt(O.reduce((a, b) => a + (b - mu) * (b - mu), 0) / nf) || 1, Oz = O.map(v => v / sd);
    const tmin = Math.max(1, Math.round(T * .6)), tmax = Math.round(T * 1.6), pen = new Float32Array(tmax + 1); for(let t = tmin; t <= tmax; t++) pen[t] = 90 * Math.pow(Math.log(t / T), 2);
    const C = new Float64Array(nf), P = new Int32Array(nf).fill(-1);
    for(let t = 0; t < nf; t++){
      let bv = 0, bi = -1; for(let tau = tmin; tau <= tmax && tau <= t; tau++){ const v = C[t - tau] - pen[tau]; if(v > bv){ bv = v; bi = t - tau; } }
      C[t] = Oz[t] + bv; P[t] = bi;
    }
    let fin = nf - 1; { let bc = -1; for(let t = nf - 1; t >= Math.max(0, nf - Math.round(T * 2)); t--) if(C[t] > bc){ bc = C[t]; fin = t; } }
    const bf = []; for(let t = fin; t >= 0; t = P[t]){ bf.push(t); if(P[t] < 0) break; } bf.reverse();
    // une position plus fine que l'image : le sommet de l'attaque autour de chaque battement
    // (+9 ms : la fenêtre d'analyse voit l'attaque un peu avant qu'on l'entende)
    const RETARD = .009, bt = bf.map(f => { const a = O[f - 1] || 0, b = O[f], c = O[f + 1] || 0, d = a - 2 * b + c; return (f + (d < -1e-6 ? .5 * (a - c) / d : 0)) / fps + RETARD; });
    if(bt.length < 16) throw new Error('pas de rythme trouvé');
    // le tempo réel : la médiane des écarts
    const ecarts = bt.slice(1).map((t, i) => t - bt[i]).sort((a, b) => a - b), beat = ecarts[Math.floor(ecarts.length / 2)];
    // le premier temps de la mesure : parmi les 4 positions possibles, celle où le grave frappe le plus
    const fa = f => { let m = 0; for(let g = f - 2; g <= f + 2; g++) m = Math.max(m, (Fn[0][g] || 0) + .6 * (O[g] || 0)); return m; };
    const sc4 = [0, 0, 0, 0]; bf.forEach((f, i) => { sc4[i % 4] += fa(f); });
    let k0 = 0; for(let k = 1; k < 4; k++) if(sc4[k] > sc4[k0]) k0 = k;
    // les attaques, une par une : leur force et leur « couleur » (quelle bande domine)
    const pics = [];
    for(let f = 2; f < nf - 2; f++){
      if(O[f] < .12 || O[f] < O[f - 1] || O[f] < O[f + 1] || O[f] < O[f - 2] || O[f] < O[f + 2]) continue;
      const cl = [0, 1, 2, 3].map(b => (Fn[b][f - 1] + Fn[b][f] + Fn[b][f + 1]) * W[b]); let c = 0; for(let b = 1; b < 4; b++) if(cl[b] > cl[c]) c = b;
      const tot = cl[0] + cl[1] + cl[2] + cl[3] || 1, a = O[f - 1], b = O[f], cc = O[f + 1], d = a - 2 * b + cc;
      pics.push({ f, t:(f + (d < -1e-6 ? .5 * (a - cc) / d : 0)) / fps + RETARD, s:Math.min(2, O[f]), cls:c, cl:cl.map(v => v / tot), grave:Fn[0][f] > 1.2 });
    }
    // l'énergie de chaque mesure
    const nbMes = Math.floor((bt.length - k0) / 4), mes = [];
    for(let m = 0; m < nbMes; m++){ const a = Math.round(bt[k0 + 4 * m] * fps), b = Math.min(nf - 1, Math.round(bt[Math.min(bt.length - 1, k0 + 4 * m + 4)] * fps)); let e = 0; for(let f = a; f < b; f++) e += rms[f]; mes.push(e / Math.max(1, b - a)); }
    const med = centile(mes.filter(v => v > 0), .6) || 1;
    return { sr, fps, nf, bpm:60 / beat, bpmBrut:bpm, beat, bt, k0, pics, M, mes, med, duree:n / sr, nbMes };
  }

  // Les réglages propres aux musiques du joueur, par difficulté :
  //   budget : nombre de notes par mesure (4 temps) ; ecart : secondes entre deux notes ; croche / double : la force minimale d'une attaque pour qu'on la joue sur une croche / une double croche (les temps eux-mêmes sont toujours permis)
  const IMP = {
    debutant:{ budget:2, ecart:.55, croche:9, double:9, long:3 },
    facile:{ budget:4, ecart:.34, croche:.55, double:9, long:2 },
    moyen:{ budget:7, ecart:.2, croche:.3, double:.8, long:1.5 },
    difficile:{ budget:11, ecart:.13, croche:.2, double:.4, long:1.25 },
  };
  function ecrire(A, cle){
    const D = DIFF[cle], I = IMP[cle], L = D.voies, bt = A.bt, k0 = A.k0, R = graine(Math.round(A.bpm * 100) + L);
    // la grille : chaque battement coupé en quatre (doubles croches) ; la position dans la mesure (0 à 15)
    const cases = [];   // { t, pos, mes, beatIdx }
    for(let i = k0; i < bt.length - 1; i++) for(let q = 0; q < 4; q++) cases.push({ t:bt[i] + (bt[i + 1] - bt[i]) * q / 4, pos:((i - k0) % 4) * 4 + q, mes:Math.floor((i - k0) / 4), b:(i - k0) + q / 4, dur:(bt[i + 1] - bt[i]) / 4 });
    if(!cases.length) throw new Error('rien à jouer');
    const ts = cases.map(c => c.t), proche = t => { let lo = 0, hi = ts.length - 1; while(lo < hi){ const m = (lo + hi) >> 1; if(ts[m] < t) lo = m + 1; else hi = m; } return lo > 0 && Math.abs(ts[lo - 1] - t) < Math.abs(ts[lo] - t) ? lo - 1 : lo; };
    const poids = pos => pos === 0 ? 1 : pos === 8 ? .85 : pos % 4 === 0 ? .8 : pos % 2 === 0 ? .5 : .3;
    // chaque attaque va sur la case la plus proche (si elle est assez près)
    const cand = new Map();
    for(const p of A.pics){
      if(p.t < Math.max(1.5, bt[k0] - .05)) continue;
      const g = proche(p.t), c = cases[g]; if(!c || Math.abs(c.t - p.t) > Math.min(.06, c.dur * .5)) continue;
      const q = c.pos, temps = q % 4 === 0, croche = q % 2 === 0 && !temps;
      if(!temps && (croche ? p.s < I.croche : p.s < I.double)) continue;
      const imp = p.s * poids(q) * (p.grave ? 1.25 : 1), ex = cand.get(g);
      if(!ex || imp > ex.imp) cand.set(g, { g, c, p, imp });
    }
    // sélection mesure par mesure : les attaques les plus importantes, sans dépasser le budget ni l'écart minimal
    const parMes = new Map(); for(const x of cand.values()){ if(!parMes.has(x.c.mes)) parMes.set(x.c.mes, []); parMes.get(x.c.mes).push(x); }
    const choisies = []; let derT = -9; const vite = A.bpm > 150 ? .8 : 1;
    for(let m = 0; m < A.nbMes; m++){
      const liste = parMes.get(m); if(!liste) continue;
      const f = A.med ? A.mes[m] / A.med : 1;                    // un passage calme a moins de notes (et pas du tout s'il est presque silencieux)
      if(f < .22) continue;
      const budget = Math.max(1, Math.round(I.budget * Math.min(1.15, Math.max(.45, f)) * vite));
      liste.sort((a, b) => b.imp - a.imp);
      const prises = [];
      for(const x of liste){
        if(prises.length >= budget) break;
        if(prises.some(y => Math.abs(y.c.t - x.c.t) < I.ecart - 1e-6)) continue;
        if(choisies.length && Math.abs(x.c.t - derT) < I.ecart - 1e-6 && x.c.t >= derT) continue;
        prises.push(x);
      }
      prises.sort((a, b) => a.c.t - b.c.t); choisies.push(...prises); if(prises.length) derT = prises[prises.length - 1].c.t;
    }
    choisies.sort((a, b) => a.c.t - b.c.t);
    // les bandes : le grave à gauche, l'aigu à droite ; jamais plus de trois fois de suite la même
    const notes = []; let dernV = -1, suite = 0;
    choisies.forEach((x, k) => {
      const cl = x.p.cl; let v;
      if(L === 4) v = x.p.cls; else v = x.p.cls === 0 ? 0 : x.p.cls === 3 ? 2 : 1;
      if(v === dernV){ suite++; if(suite >= 3){ const ordre = cl.map((val, b) => [val, b]).sort((a, b) => b[0] - a[0]).map(a => L === 4 ? a[1] : (a[1] === 0 ? 0 : a[1] === 3 ? 2 : 1)); const autre = ordre.find(o => o !== v); v = autre !== undefined ? autre : (v + 1) % L; suite = 1; } } else suite = 1;
      dernV = v;
      // une note tenue : rien ne frappe pendant un moment et la bande reste sonore
      const suivante = choisies[k + 1], gap = suivante ? suivante.c.t - x.c.t : 3; let long = 0;
      if(gap >= I.long * A.beat - 1e-6){
        const Mb = A.M[x.p.cls], fa = x.p.f, fb = Math.round((x.c.t + gap - .15) * A.fps); let pic = 0; for(let g = fa - 1; g <= fa + 3; g++) pic = Math.max(pic, Mb[g] || 0);
        let m = 0, nb = 0; for(let g = fa + Math.round(.2 * A.fps); g < fb; g++){ m += Mb[g] || 0; nb++; }
        if(nb > 0 && m / nb >= (x.p.cls === 0 ? .6 : .42) * pic) long = Math.min(2.6, gap - A.beat * .35);
      }
      notes.push({ t:x.c.t, v, long, etoile:false, sec:undefined, b:x.c.b, durS:long, mes:x.c.mes, cl:x.p.cls });
    });
    // les doubles notes : sur les débuts de mesure, une deuxième bande voisine
    if(D.accords){ const plus = []; for(const a of notes) if(Math.abs(a.b % 4) < 1e-6 && R() < D.accords * .6) plus.push(Object.assign({}, a, { v:a.v >= L - 1 ? a.v - 1 : a.v + 1, double:true })); notes.push(...plus); }
    // les phrases « étoile » : les passages les plus forts (la deuxième moitié de quatre mesures)
    const blocs = []; for(let m = 0; m + 3 < A.nbMes; m += 4) blocs.push({ m, e:(A.mes[m] + A.mes[m + 1] + A.mes[m + 2] + A.mes[m + 3]) / 4 });
    if(blocs.length > 3){
      const seuil = centile(blocs.map(b => b.e), .65), bons = new Set(blocs.filter((b, i) => i > 0 && i < blocs.length - 1 && b.e >= seuil).map(b => b.m));
      for(const n of notes) if(bons.has(n.mes - n.mes % 4) && n.mes % 4 >= 2) n.etoile = true;
    }
    const out = finir(notes, D);
    out.bpm = A.bpm; out.duree = A.duree; out.beat = A.beat; out.t0 = bt[k0]; out.battements = bt; out.bar0 = k0; out.densite = out.notes.length / Math.max(1, (out.notes.length ? out.notes[out.notes.length - 1].t - out.notes[0].t : 1));
    return out;
  }
  const analyser = (buffer, cle) => ecrire(ecouter(buffer), cle);
  return { DIFF, IMP, temps, depuisMorceau, analyser, ecouter, ecrire };
})();
