/* Altitude Arcade : le moteur de sons commun à tous les jeux.
   Tout est fabriqué sur l'appareil (aucun fichier à charger) :
   - des instruments : note(f, { i:'marimba' | 'cloche' | 'vibra' | 'piano' | 'corde' | 'nappe' | 'cuivre' | 'basse' | 'puce' | 'sinus'… }) ;
   - des chocs par matière, calculés une fois (des modes de vibration et un peu de bruit) puis joués à des hauteurs un peu différentes : frappe('bois', …) ;
   - des souffles (bruit filtré qui glisse), une foule, un sifflet, une explosion, des scintillements ;
   - des boucles réglables pendant la partie : vent, moteur, frottement, grondement, public ;
   - un écho de pièce (petite salle, gymnase, stade, montagne…), la stéréo, et un limiteur pour que rien ne sature.
   Usage : const S = AltSons.creer({ actif:() => son, espace:'salle' }); S.reveil() au premier toucher ; puis S.note(…), S.frappe(…).
   Le volume (vol) va de 0 à 1 ; quand : dans combien de secondes ; pan : −1 à gauche, 1 à droite ; echo : part envoyée dans la pièce. */
window.AltSons = (() => {
  'use strict';
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), alea = (a, b) => a + Math.random() * (b - a);
  // [durée de l'écho (s), étouffement (0 clair, 1 sourd), retard du premier écho (s), niveau]
  const ESPACES = { sec:[.25, .7, .002, .16], salle:[.9, .55, .008, .3], gymnase:[1.7, .4, .02, .36], stade:[2.4, .5, .05, .34], montagne:[2.8, .62, .11, .3], foret:[1.2, .75, .03, .24], cathedrale:[3.4, .45, .03, .42], grotte:[2.6, .5, .04, .4] };
  /* Les matières : modes [fréquence, force, durée (s)] et bruit [force, durée, coupure (Hz)] ; d : longueur calculée */
  const MATIERES = {
    bille:{ d:.16, m:[[2350, 1, .022], [3900, .7, .016], [5700, .45, .012], [7900, .25, .008], [1180, .25, .03]], b:[.5, .004, 9000] },
    bande:{ d:.3, m:[[92, 1, .07], [148, .6, .05], [231, .25, .035]], b:[.35, .02, 900] },
    procede:{ d:.2, m:[[410, .5, .025], [780, .8, .018], [1460, .4, .012]], b:[.7, .008, 3500] },
    bois:{ d:.35, m:[[420, 1, .06], [1030, .55, .04], [1720, .3, .028], [2650, .16, .018]], b:[.4, .008, 4000] },
    planche:{ d:.5, m:[[118, 1, .12], [206, .7, .1], [341, .5, .07], [612, .3, .05], [980, .15, .03]], b:[.5, .02, 1800] },
    metal:{ d:1.6, m:[[523, .5, .5], [1187, .8, .42], [1846, .65, .36], [2714, .5, .28], [3892, .35, .2], [5230, .2, .13]], b:[.3, .006, 9000] },
    poteau:{ d:2.4, m:[[212, .7, .7], [587, 1, .9], [1164, .8, .75], [1902, .5, .5], [2860, .35, .35], [4100, .2, .2]], b:[.5, .012, 5000] },
    cercle:{ d:1, m:[[846, .8, .28], [1391, 1, .24], [2230, .6, .18], [3312, .35, .12], [297, .4, .1]], b:[.4, .008, 6000] },
    verre:{ d:1.2, m:[[1960, 1, .4], [3120, .7, .32], [4810, .5, .24], [6630, .3, .16]], b:[.15, .003, 12000] },
    ceramique:{ d:.4, m:[[2140, .7, .05], [3370, .8, .04], [4920, .6, .035], [6410, .4, .03]], b:[1, .05, 9000] },
    plastique:{ d:.2, m:[[690, 1, .03], [1340, .6, .022], [2480, .4, .014]], b:[.5, .006, 6000] },
    clic:{ d:.06, m:[[1900, 1, .008], [3300, .6, .006]], b:[.4, .003, 8000] },
    sourd:{ d:.5, m:[[58, 1, .13], [88, .7, .09], [141, .3, .05]], b:[.35, .03, 420] },
    ballon:{ d:.45, m:[[82, 1, .1], [167, .6, .07], [256, .35, .05], [1040, .16, .05]], b:[.35, .014, 1600] },
    cuir:{ d:.4, m:[[74, 1, .09], [132, .7, .07], [318, .3, .03]], b:[1, .03, 1900] },
    paille:{ d:.4, m:[[96, 1, .07], [171, .5, .05], [38, .4, .12]], b:[1.1, .05, 1500] },
    terre:{ d:.35, m:[[64, 1, .07], [109, .5, .04]], b:[1, .06, 700] },
    neige:{ d:.5, m:[[70, .5, .06]], b:[1.2, .12, 2600] },
    machine:{ d:.6, m:[[97, 1, .12], [243, .8, .1], [517, .5, .08], [1210, .35, .06], [2090, .2, .04]], b:[.7, .02, 3000] },
    tambour:{ d:.6, m:[[62, 1, .2], [101, .4, .1]], b:[.25, .01, 1500] },
    caisse:{ d:.3, m:[[186, .7, .06], [331, .4, .04]], b:[1.2, .09, 7000] },
    cymbale:{ d:.16, m:[[7200, .2, .03], [9100, .2, .03]], b:[1, .035, 14000] },
  };

  function creer(o = {}){
    const actif = o.actif || (() => true);
    let C = null, maitre = null, envoi = null, piece = null, BLANC = null, ROSE = null, BRUN = null, voix = 0; const cache = new Map(), derniers = new Map();
    const espace = ESPACES[o.espace] || ESPACES.salle;

    /* ---------- Le contexte ---------- */
    function ctx(){
      if(!C){
        try{
          try{ if(navigator.audioSession) navigator.audioSession.type = 'ambient'; }catch(e){}
          C = new (window.AudioContext || window.webkitAudioContext)();
          maitre = C.createGain(); maitre.gain.value = o.volume ?? .9;
          const lim = C.createDynamicsCompressor(); lim.threshold.value = -13; lim.knee.value = 9; lim.ratio.value = 7; lim.attack.value = .003; lim.release.value = .16; maitre.connect(lim); lim.connect(C.destination);
          piece = C.createConvolver(); piece.normalize = true; piece.buffer = reponse(); envoi = C.createGain(); envoi.gain.value = espace[3] * 2.4; envoi.connect(piece); piece.connect(maitre);
          (creer.tous || (creer.tous = [])).push({ C, lim });
        }catch(e){ C = null; }
      }
      return C;
    }
    const reveil = () => { if(!actif()) return null; const c = ctx(); if(c && c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {}); return c; };
    const pret = () => { if(!actif()) return null; const c = reveil(); return c && c.state === 'running' ? c : null; };
    // la réponse de la pièce : du bruit qui s'éteint, de plus en plus sourd
    function reponse(){
      const [d, sourd, retard] = espace, n = Math.floor(C.sampleRate * (d + retard)), b = C.createBuffer(2, n, C.sampleRate), r = Math.floor(retard * C.sampleRate);
      for(let k = 0; k < 2; k++){ const x = b.getChannelData(k); let y = 0; for(let i = r; i < n; i++){ const t = (i - r) / (n - r), a = 1 - Math.min(.97, sourd * (.45 + .55 * t)); y += ((Math.random() * 2 - 1) - y) * a; x[i] = y * Math.exp(-6.2 * t) * (1 + sourd); } for(let e = 0; e < 5; e++){ const i = r + Math.floor(alea(.004, .06) * C.sampleRate); if(i < n) x[i] += alea(-.5, .5); } }
      return b;
    }
    function bruits(){
      if(BLANC) return; const n = C.sampleRate * 4, f = () => C.createBuffer(1, n, C.sampleRate); BLANC = f(); ROSE = f(); BRUN = f();
      const a = BLANC.getChannelData(0), b = ROSE.getChannelData(0), c = BRUN.getChannelData(0); let p0 = 0, p1 = 0, p2 = 0, q = 0;
      for(let i = 0; i < n; i++){ const w = Math.random() * 2 - 1; a[i] = w; p0 = .99765 * p0 + w * .099046; p1 = .963 * p1 + w * .2965164; p2 = .57 * p2 + w * 1.0526913; b[i] = (p0 + p1 + p2 + w * .1848) * .2; q = (q + .02 * w) / 1.02; c[i] = q * 3.4; }
      for(const x of [a, b, c]) for(let i = 0; i < 2000; i++){ const t = i / 2000; x[i] = x[i] * t + x[n - 2000 + i] * (1 - t); }      // une boucle sans clic
    }
    // la sortie d'un son : volume, place à gauche ou à droite, part d'écho ; libérée à la fin
    function sortie(vol, pan = 0, echo = .25){
      const g = C.createGain(); g.gain.value = vol; let s = g; if(pan && C.createStereoPanner){ const p = C.createStereoPanner(); p.pan.value = borne(pan, -1, 1); g.connect(p); s = p; }
      s.connect(maitre); if(echo > 0){ const e = C.createGain(); e.gain.value = echo; s.connect(e); e.connect(envoi); } return g;
    }
    // pas trop de fois le même son en même temps
    const trop = (cle, ms) => { const t = performance.now(), d = derniers.get(cle) || -1e9; if(t - d < ms) return true; derniers.set(cle, t); return false; };
    const compter = src => { voix++; src.onended = () => { voix--; }; };

    /* ---------- Les instruments ---------- */
    const env = (p, t, a, d, v) => { p.setValueAtTime(.0001, t); p.exponentialRampToValueAtTime(Math.max(.0002, v), t + a); p.exponentialRampToValueAtTime(.0001, t + a + d); };
    function osc(type, f, t, fin, vers, glisse, d){ const x = C.createOscillator(); if(typeof type === 'string') x.type = type; else x.setPeriodicWave(type); x.frequency.setValueAtTime(f, t); if(glisse) x.frequency.exponentialRampToValueAtTime(Math.max(25, f + glisse), t + d); x.connect(vers); x.start(t); x.stop(fin); compter(x); return x; }
    const gain = (vers, v = 0) => { const g = C.createGain(); g.gain.value = v; g.connect(vers); return g; };
    // une onde de vieille console : un créneau étroit
    let ONDES = null; function puce(r){ if(!ONDES) ONDES = {}; if(!ONDES[r]){ const n = 32, re = new Float32Array(n), im = new Float32Array(n); for(let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * r); ONDES[r] = C.createPeriodicWave(re, im); } return ONDES[r]; }
    // une corde pincée (Karplus-Strong), calculée une fois par demi-ton
    function corde(f, brillance = .5){
      const k = Math.round(69 + 12 * Math.log2(f / 440)), cle = 'c' + k + '/' + brillance; if(cache.has(cle)) return cache.get(cle);
      const f0 = 440 * 2 ** ((k - 69) / 12), sr = C.sampleRate, N = Math.max(2, Math.round(sr / f0 - .5)), n = Math.floor(sr * Math.min(2.4, .7 + 160 / f0)), b = C.createBuffer(1, n, sr), x = b.getChannelData(0), L = new Float32Array(N); let y = 0; for(let i = 0; i < N; i++){ y += ((Math.random() * 2 - 1) - y) * (.25 + brillance * .7); L[i] = y; }
      const perte = .9975 - .0012 * brillance * (f0 / 440); let max = 0; for(let i = 0, j = 0; i < n; i++){ const v = L[j], w = L[(j + 1) % N]; L[j] = (v * .5 + w * .5) * perte; x[i] = v; max = Math.max(max, Math.abs(v)); j = (j + 1) % N; } for(let i = 0; i < n; i++) x[i] *= .8 / max * Math.min(1, (n - i) / 900); cache.set(cle, b); return b;
    }
    const INST = {
      sinus(f, t, d, s, p){ const g = gain(s); env(g.gain, t, p.a || .006, d, 1); osc('sine', f, t, t + d + .1, g, p.glisse, d); },
      triangle(f, t, d, s, p){ const g = gain(s); env(g.gain, t, p.a || .005, d, .9); osc('triangle', f, t, t + d + .1, g, p.glisse, d); },
      marimba(f, t, d, s, p){ const g = gain(s), h = gain(s), c = gain(s); env(g.gain, t, .002, d, .95); osc('sine', f, t, t + d + .1, g, p.glisse, d); env(h.gain, t, .002, d * .22, .32); osc('sine', f * 3.93, t, t + d * .3 + .1, h); env(c.gain, t, .001, .03, .18); osc('sine', f * 9.6, t, t + .1, c); },
      vibra(f, t, d, s){ const tr = gain(s, .8), l = C.createOscillator(), lg = gain(tr.gain, .16); l.frequency.value = 5.2; l.connect(lg); l.start(t); l.stop(t + d + .2); const g = gain(tr), h = gain(tr); env(g.gain, t, .004, d, .85); osc('sine', f, t, t + d + .1, g); env(h.gain, t, .003, d * .4, .2); osc('sine', f * 3.99, t, t + d * .5 + .1, h); },
      cloche(f, t, d, s){ const g = gain(s), m = C.createOscillator(), mg = C.createGain(), x = osc('sine', f, t, t + d + .1, g); env(g.gain, t, .002, d, .75); m.frequency.value = f * 3.507; mg.gain.setValueAtTime(f * 2.4, t); mg.gain.exponentialRampToValueAtTime(f * .02, t + d * .6); m.connect(mg); mg.connect(x.frequency); m.start(t); m.stop(t + d + .1); const h = gain(s); env(h.gain, t, .002, d * .5, .16); osc('sine', f * 2.01, t, t + d * .6 + .1, h); },
      piano(f, t, d, s){ const g = gain(s), x = osc('sine', f, t, t + d + .1, g), m = C.createOscillator(), mg = C.createGain(); env(g.gain, t, .003, d, .85); m.frequency.value = f; mg.gain.setValueAtTime(f * 1.5, t); mg.gain.exponentialRampToValueAtTime(f * .08, t + d * .5); m.connect(mg); mg.connect(x.frequency); m.start(t); m.stop(t + d + .1); const h = gain(s); env(h.gain, t, .001, .09, .1); osc('sine', f * 14, t, t + .2, h); },
      corde(f, t, d, s, p){ const b = C.createBufferSource(), g = gain(s); b.buffer = corde(f, p.brillance ?? .5); g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(1, t + d * .7); g.gain.linearRampToValueAtTime(.0001, t + d); b.connect(g); b.start(t); b.stop(t + d + .02); compter(b); },
      nappe(f, t, d, s, p){ const lp = C.createBiquadFilter(), g = gain(s); lp.type = 'lowpass'; lp.Q.value = .6; lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * (p.ouvre || 4), t + d * .45); lp.frequency.linearRampToValueAtTime(f * 1.4, t + d); lp.connect(g); const a = Math.min(d * .4, p.a || .35); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34, t + a); g.gain.setValueAtTime(.34, t + d * .65); g.gain.linearRampToValueAtTime(0, t + d); for(const k of [-7, 0, 6]){ const x = osc('sawtooth', f, t, t + d + .05, lp); x.detune.value = k; } },
      cuivre(f, t, d, s){ const lp = C.createBiquadFilter(), g = gain(s); lp.type = 'lowpass'; lp.Q.value = 1.2; lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.linearRampToValueAtTime(f * 5.5, t + .07); lp.frequency.exponentialRampToValueAtTime(f * 2.2, t + d); lp.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42, t + .035); g.gain.setValueAtTime(.36, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d); for(const k of [-5, 5]){ const x = osc('sawtooth', f, t, t + d + .05, lp); x.detune.setValueAtTime(k - 40, t); x.detune.linearRampToValueAtTime(k, t + .05); } },
      basse(f, t, d, s){ const lp = C.createBiquadFilter(), g = gain(s); lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.8, t + Math.min(.25, d)); lp.connect(g); env(g.gain, t, .005, d, .6); osc('sawtooth', f, t, t + d + .1, lp); const h = gain(s); env(h.gain, t, .005, d, .5); osc('sine', f, t, t + d + .1, h); },
      puce(f, t, d, s, p){ const g = gain(s); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.85, t + .003); g.gain.setValueAtTime(.85, t + d * .55); g.gain.linearRampToValueAtTime(0, t + d); const x = osc(puce(p.creneau || .25), f, t, t + d + .02, g, p.glisse, d); if(d > .2){ const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = 6; lg.gain.setValueAtTime(0, t + .14); lg.gain.linearRampToValueAtTime(f * .008, t + .2); l.connect(lg); lg.connect(x.frequency); l.start(t); l.stop(t + d); } },
    };
    function note(f, p = {}){ if(!pret() || voix > 90) return; const t = C.currentTime + (p.quand || 0), d = p.d || .4; INST[p.i || 'marimba'](f, t, d, p.vers || sortie((p.vol ?? .3) * .5, p.pan, p.echo ?? .3), p); }
    // plusieurs notes à la suite ; pas : l'écart entre deux
    function suite(notes, p = {}){ notes.forEach((f, k) => { if(f) note(f, { ...p, quand:(p.quand || 0) + k * (p.pas ?? .08), pan:p.large ? (k / Math.max(1, notes.length - 1) * 2 - 1) * p.large : p.pan }); }); }
    const accord = (notes, p = {}) => suite(notes, { pas:.012, ...p });
    const demi = (f, n) => f * 2 ** (n / 12);

    /* ---------- Les chocs ---------- */
    function matiere(nom){
      const cle = 'm' + nom; if(cache.has(cle)) return cache.get(cle); const M = MATIERES[nom], sr = C.sampleRate, n = Math.floor(sr * M.d), b = C.createBuffer(1, n, sr), x = b.getChannelData(0), ph = M.m.map(() => Math.random() * .6); let y = 0, max = 0; const [bv, bd, bf] = M.b, a = 1 - Math.exp(-6.283 * bf / sr);
      for(let i = 0; i < n; i++){ const t = i / sr; let v = 0; for(let k = 0; k < M.m.length; k++){ const m = M.m[k]; v += Math.sin(6.2832 * m[0] * t + ph[k]) * m[1] * Math.exp(-t / m[2]); } y += ((Math.random() * 2 - 1) - y) * a; v += y * bv * 1.8 * Math.exp(-t / bd); x[i] = v * Math.min(1, i / 24) * Math.min(1, (n - i) / 400); max = Math.max(max, Math.abs(x[i])); }
      for(let i = 0; i < n; i++) x[i] *= .9 / max; cache.set(cle, b); return b;
    }
    // force (0 à 1) : plus fort = plus clair ; h : hauteur (1 = normale)
    function frappe(nom, p = {}){ if(!pret() || voix > 90) return; const fo = borne(p.force ?? .7, 0, 1), t = C.currentTime + (p.quand || 0), s = C.createBufferSource(), lp = C.createBiquadFilter(); s.buffer = matiere(nom); s.playbackRate.value = (p.h || 1) * alea(.96, 1.04); lp.type = 'lowpass'; lp.frequency.value = 900 + 15000 * fo * fo; s.connect(lp); lp.connect(sortie((p.vol ?? .5) * (.25 + .75 * fo), p.pan, p.echo ?? .25)); s.start(t); compter(s); }

    /* ---------- Les souffles et les effets ---------- */
    const source = c => { bruits(); return c === 'rose' ? ROSE : c === 'brun' ? BRUN : BLANC; };
    function souffle(p = {}){ if(!pret() || voix > 90) return; const t = C.currentTime + (p.quand || 0), d = p.d || .3, s = C.createBufferSource(), f = C.createBiquadFilter(), g = gain(sortie(p.vol ?? .2, p.pan, p.echo ?? .2)); s.buffer = source(p.bruit); s.loop = true; f.type = p.type || 'bandpass'; f.Q.value = p.q ?? 1; f.frequency.setValueAtTime(p.f1 || 800, t); f.frequency.exponentialRampToValueAtTime(p.f2 || p.f1 || 800, t + d); env(g.gain, t, p.a ?? d * .25, d - (p.a ?? d * .25), 1); s.connect(f); f.connect(g); s.start(t, alea(0, 3)); s.stop(t + d + .05); compter(s); }
    function explosion(p = {}){ const v = p.vol ?? .7, k = p.taille || 1; souffle({ d:.09, f1:3500, f2:900, vol:v * .8, type:'lowpass', a:.002 }); souffle({ d:1.3 * k, f1:1500, f2:60, vol:v, type:'lowpass', a:.006, bruit:'rose', echo:.7 }); souffle({ d:2.2 * k, f1:220, f2:40, vol:v * 1.1, type:'lowpass', a:.02, bruit:'brun', echo:.5 }); note(78, { i:'sinus', d:.7 * k, vol:v, glisse:-48, echo:.3 }); for(let i = 0; i < 7; i++) frappe(i % 2 ? 'terre' : 'ceramique', { vol:v * .16, quand:alea(.2, 1.3 * k), force:alea(.2, .6), pan:alea(-.8, .8), h:alea(.5, 1.1) }); }
    function scintille(p = {}){ const f = p.f || 1568, n = p.n || 8; for(let i = 0; i < n; i++) note(demi(f, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.floor(Math.random() * 10)]), { i:'cloche', d:alea(.25, .6), vol:(p.vol ?? .1) * alea(.9, 1.7), quand:(p.quand || 0) + i * (p.pas || .045) + alea(0, .02), pan:alea(-.8, .8), echo:.6 }); }
    // un sifflet d'arbitre : deux sons très proches qui roulent
    function sifflet(d = .4, p = {}){ if(!pret()) return; const t = C.currentTime + (p.quand || 0), g = gain(sortie((p.vol ?? .16) * .5, p.pan, .5)), r = C.createOscillator(), rg = gain(g.gain, .35); r.type = 'square'; r.frequency.value = 38; r.connect(rg); r.start(t); r.stop(t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.65, t + .02); g.gain.setValueAtTime(.65, t + d - .05); g.gain.linearRampToValueAtTime(0, t + d); for(const f of [2780, 2925]) osc('sine', f, t, t + d + .02, g); souffle({ d, f1:2900, f2:2900, q:6, vol:(p.vol ?? .16) * .5, quand:p.quand, echo:.4 }); }
    // des voix : chacune est une onde passée dans deux formants ; joie = « ouais ! » qui monte, sinon « oh… » qui retombe
    function foule(p = {}){ if(!pret() || trop('foule', 250)) return; const joie = p.joie !== false, d = p.d || (joie ? 2.2 : 1.4), v = p.vol ?? .4, n = p.n || 12, t0 = C.currentTime + (p.quand || 0);
      for(let i = 0; i < n; i++){ const t = t0 + alea(0, joie ? .35 : .15), f = alea(110, 330) * (joie ? 1.15 : .95), dd = d * alea(.6, 1), x = C.createOscillator(), g = gain(sortie(v * .24, alea(-.9, .9), .5)); x.type = 'sawtooth'; x.frequency.setValueAtTime(f * (joie ? .85 : 1.12), t); x.frequency.linearRampToValueAtTime(f * (joie ? 1.18 : 1.02), t + dd * .3); x.frequency.linearRampToValueAtTime(f * (joie ? 1 : .68), t + dd); for(const [fo, q, a] of joie ? [[alea(680, 820), 5, 1], [alea(1150, 1400), 7, .7], [2600, 6, .25]] : [[alea(420, 520), 5, 1], [alea(780, 900), 7, .5]]){ const b = C.createBiquadFilter(), bg = gain(g, a); b.type = 'bandpass'; b.frequency.value = fo; b.Q.value = q; x.connect(b); b.connect(bg); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + dd * .2); g.gain.linearRampToValueAtTime(0, t + dd); x.start(t); x.stop(t + dd + .05); compter(x); }
      souffle({ d:d * 1.1, f1:joie ? 900 : 480, f2:joie ? 1100 : 330, q:.6, vol:v * (joie ? .34 : .22), bruit:'rose', a:d * .2, quand:p.quand, echo:.5 }); if(joie) applaudir({ d:d * 1.25, vol:v * .5, quand:(p.quand || 0) + .25 }); }
    function applaudir(p = {}){ const d = p.d || 2, n = Math.round(d * 22); for(let i = 0; i < n; i++){ const q = i / n * d + alea(0, .05), e = Math.min(1, q / .4) * Math.min(1, (d - q) / (d * .5)); souffle({ d:alea(.018, .035), f1:alea(900, 2400), q:1.4, a:.001, vol:(p.vol ?? .2) * alea(.4, 1) * Math.max(.05, e), pan:alea(-.95, .95), quand:(p.quand || 0) + q, echo:.35 }); } }

    /* ---------- Les boucles : elles tournent tout le temps, on règle leur volume et leur hauteur ---------- */
    // S.boucle('vent') … puis b.regler({ vol, f }) à chaque image ; ne démarre que quand le son est permis
    function boucle(genre, p = {}){
      let B = null; const lancer = () => {
        bruits(); const s = gain(sortie(1, p.pan, p.echo ?? .1)), x = { s, f:null, o:[], extra:null }; const br = (c, type, f, q, vers) => { const b = C.createBufferSource(), fl = C.createBiquadFilter(); b.buffer = source(c); b.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; b.connect(fl); fl.connect(vers); b.start(0, alea(0, 3)); return fl; };
        const lfo = (f, cible, v) => { const l = C.createOscillator(), g = gain(cible, v); l.frequency.value = f; l.connect(g); l.start(); };
        if(genre === 'vent'){ const g = gain(s, .8); x.f = [br('rose', 'bandpass', 500, .7, g), br('rose', 'bandpass', 1150, 2.4, gain(g, .5))]; x.k = [1, 2.3]; lfo(.13, g.gain, .3); lfo(.31, g.gain, .18); lfo(.09, x.f[1].detune, 420); }
        else if(genre === 'frottement'){ x.f = [br('blanc', 'bandpass', 3200, .7, gain(s, .7)), br('rose', 'highpass', 1800, .6, gain(s, .4))]; x.k = [1, .5]; }
        else if(genre === 'grondement'){ const g = gain(s, 1); x.f = [br('brun', 'lowpass', 160, .8, gain(g, 1.5)), br('rose', 'bandpass', 420, .6, gain(g, .35))]; x.k = [1, 2.6]; lfo(.7, g.gain, .15); }
        else if(genre === 'fusee'){ const cr = gain(s, .5); x.f = [br('brun', 'lowpass', 210, .7, gain(s, 1.9)), br('rose', 'lowpass', 900, .5, gain(s, .5)), br('blanc', 'bandpass', 2400, .8, cr)]; x.k = [1, 4.2, 10]; lfo(17, cr.gain, .32); lfo(27.3, cr.gain, .25); }
        else if(genre === 'public'){ const g = gain(s, .7); x.f = [br('rose', 'bandpass', 420, 1, g), br('rose', 'bandpass', 980, 1.4, gain(g, .45))]; x.k = [1, 2.3]; lfo(.21, g.gain, .15); lfo(.53, g.gain, .1); }
        else if(genre === 'moteur'){            // un diesel : des coups réguliers (harmoniques d'une onde grave), un souffle et un turbo
          const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = .9; lp.connect(s); const h = [[.5, .5, 'sawtooth'], [1, .55, 'sawtooth'], [1.503, .3, 'square'], [2, .28, 'sawtooth'], [3.01, .14, 'square']]; x.o = h.map(([k, v, t]) => { const w = C.createOscillator(); w.type = t; w.frequency.value = 40 * k; w.connect(gain(lp, v)); w.start(); return [w, k]; }); x.f = [lp]; x.k = [1]; br('brun', 'lowpass', 300, .7, gain(s, .5)); const tu = gain(s, .03), w = C.createOscillator(); w.type = 'triangle'; w.frequency.value = 900; w.connect(tu); w.start(); x.extra = [w, 22]; }
        s.gain.value = 0; return x;
      };
      const demarrer = () => { if(!B && pret()) B = lancer(); return B; };
      let avant = 0, volA = -1;
      // si on ne la règle plus pendant une demi-seconde (pause, menu…), elle s'éteint toute seule
      return { regler({ vol = 0, f = 0, h = 0, t = .12 } = {}){ if(!actif()) vol = 0; if(vol <= 0 && (!B || volA === 0)) return; if(!demarrer()) return; const n = C.currentTime; if(n - avant < .03 && Math.abs(vol - volA) < .02) return; avant = n; volA = vol; const g = B.s.gain; g.cancelScheduledValues(n); g.setTargetAtTime(vol, n, t); if(vol) g.setTargetAtTime(0, n + .5, .12); if(f && B.f) B.f.forEach((q, k) => q.frequency.setTargetAtTime(borne(f * B.k[k], 20, 16000), n, t)); if(h){ for(const [w, k] of B.o) w.frequency.setTargetAtTime(h * k, n, t); if(B.extra) B.extra[0].frequency.setTargetAtTime(h * B.extra[1], n, t * 2.5); } }, couper(){ volA = 0; if(B){ B.s.gain.cancelScheduledValues(C.currentTime); B.s.gain.setTargetAtTime(0, C.currentTime, .08); } } };
    }
    // un oiseau de temps en temps
    function oiseau(p = {}){ if(!pret()) return; const f = alea(2300, 3900), n = 2 + Math.floor(Math.random() * 4), pan = alea(-.9, .9), v = (p.vol ?? .05) * alea(2, 5); for(let i = 0; i < n; i++) note(f * alea(.92, 1.08), { i:'sinus', d:alea(.05, .12), a:.012, vol:v, glisse:alea(-900, 900), quand:i * alea(.09, .16), pan, echo:.7 }); }

    // le son se réveille au premier geste, et revient après une interruption (appel, autre application)
    const geste = () => { if(actif()) reveil(); }; addEventListener('pointerdown', geste, { passive:true }); addEventListener('keydown', geste); addEventListener('touchend', geste, { passive:true });
    document.addEventListener('visibilitychange', () => { if(!C) return; if(document.hidden) C.suspend().catch(() => {}); else if(actif()) reveil(); });
    return { get C(){ return C; }, get maitre(){ return maitre; }, get t(){ return C ? C.currentTime : 0; }, reveil, pret, note, suite, accord, demi, frappe, souffle, explosion, scintille, sifflet, foule, applaudir, boucle, oiseau, sortie, trop, alea, actif, corde:(f, b) => corde(f, b) };
  }
  return { creer, MATIERES, ESPACES };
})();
