/* Plan des pistes : la partie à l'écran (doigt, outils, menus, sons, enregistrement). Les règles sont dans moteur.js, le dessin dans dessin.js. */
(() => {
  'use strict';
  const P = window.PISTES, C = window.PISTES_CARTES, D = window.PISTES_DESSIN, $ = id => document.getElementById(id), { clamp } = C;
  const lire = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(k)); return v ?? d; }catch(e){ return d; } };
  const ecrire = (k, v) => { try{ localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }catch(e){} };
  const fmt = n => Math.round(n).toLocaleString('fr-FR'), km = u => (u * P.METRES / 1000).toFixed(1).replace('.', ',') + ' km', plur = (n, m) => `${fmt(n)} ${m}${n > 1 ? 's' : ''}`;
  const jourJ = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const cv = $('cv'), g = cv.getContext('2d');
  let theme = lire('pistes-theme', 'jour') === 'nuit' ? 'nuit' : 'jour', son = lire('pistes-son', true) !== false, mode = lire('pistes-mode', 'normal') === 'zen' ? 'zen' : 'normal';
  let G = null, vitesse = 0, vitAvant = 1, outil = 'piste', W = 0, H = 0, DPR = 1, raf = 0, avant = 0, horloge = 0, sel = null, trace = null, effets = [], vuNeuf = {}, tSauve = 0, coach = 0, dernierNav = 0, finT = 0;
  const cam = { x:360, y:520, z:.5 }; let but = null, libreCam = false;              // la vue ; but : où elle va ; libreCam : déplacée à la main
  const V = { g, w:0, h:0, cam, T:D.THEMES[theme] };

  /* ---------- Les icônes des remontées ---------- */
  const TR = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
  const ICO = {
    piste:`<svg viewBox="0 0 32 32"><path d="M20 4c-9 4 5 7-3 11s-11 4-5 13" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>`,
    teleski:`<svg viewBox="0 0 32 32"><path d="M3 9L29 4M18 6.500V17M13 20a5 4 0 0 0 10 0" ${TR}/></svg>`,
    telesiege:`<svg viewBox="0 0 32 32"><path d="M3 8L29 4M16 6v6M8 24V12h16v12M8 19h16" ${TR}/></svg>`,
    telecabine:`<svg viewBox="0 0 32 32"><path d="M3 7L29 3M16 5v6" ${TR}/><rect x="7" y="11" width="18" height="15" rx="5" ${TR}/><path d="M7 18h18M16 11v7" ${TR}/></svg>`,
    telepherique:`<svg viewBox="0 0 32 32"><path d="M2 6l28-3M10 5l6 6 6-7" ${TR}/><rect x="3" y="11" width="26" height="15" rx="3" ${TR}/><path d="M3 19h26M10 11v8M16 11v8M22 11v8" ${TR}/></svg>`,
    gomme:`<svg viewBox="0 0 32 32"><path d="M12 26L4.500 18.500 18 5l9.500 9.500L16 26zM11 12l9.500 9.500M12 26h15" ${TR}/></svg>`,
  }; for(const k in ICO) ICO[k] = ICO[k].replace(/\.500/g, '.5');
  const picForme = (f, plein) => { const c = document.createElement('canvas'), k = 3; c.width = c.height = 34 * k; const x = c.getContext('2d'); x.scale(k, k); D.forme(x, f, 17, f === 1 ? 18.5 : 17, plein ? 9 : 10); if(plein){ x.fillStyle = plein; x.fill(); } else { x.fillStyle = V.T === D.THEMES.nuit ? '#0F1826' : '#fff'; x.fill(); x.lineWidth = 4.2; x.lineJoin = 'round'; x.strokeStyle = V.T.encre; x.stroke(); } return `<img alt="" width="34" height="34" src="${c.toDataURL()}">`; };

  /* ---------- Les sons ---------- */
  let AC = null, sortie = null, tNote = 0;
  function audio(){ if(!son) return; if(!AC){ try{ AC = new (window.AudioContext || window.webkitAudioContext)(); sortie = AC.createGain(); sortie.gain.value = .5; const r = AC.createDelay(1), f = AC.createGain(); r.delayTime.value = .27; f.gain.value = .26; sortie.connect(AC.destination); sortie.connect(r); r.connect(f); f.connect(r); f.connect(AC.destination); }catch(e){ AC = null; } } if(AC && AC.state === 'suspended') AC.resume(); }
  function note(f, d = .35, vol = .12, type = 'sine', quand = 0){ if(!son || !AC || AC.state !== 'running') return; const t = AC.currentTime + quand, o = AC.createOscillator(), a = AC.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + .012); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(a); a.connect(sortie); o.start(t); o.stop(t + d + .05); }
  const GAMME = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
  const sons = {
    arrive(f){ if(horloge - tNote < .11) return; tNote = horloge; note(GAMME[(f * 2 + Math.floor(Math.random() * 2)) % GAMME.length] * (Math.random() < .25 ? 2 : 1), .5, .075, 'triangle'); },
    pose(){ note(196, .2, .16, 'triangle'); note(293.66, .3, .12, 'triangle', .07); note(392, .4, .1, 'triangle', .14); }, piste(c){ [523.25, 440, 392, 329.63].slice(0, 2 + c % 3).forEach((f, i) => note(f, .25, .1, 'triangle', i * .06)); },
    non(){ note(155, .22, .12, 'triangle'); }, efface(){ note(392, .15, .08, 'triangle'); note(261.63, .22, .08, 'triangle', .07); }, lieu(){ note(659.25, .5, .08); note(880, .6, .06, 'sine', .1); },
    semaine(){ [392, 493.88, 587.33, 783.99].forEach((f, i) => note(f, .7, .1, 'triangle', i * .11)); }, deborde(){ note(220, .3, .12, 'square', 0); note(207.65, .4, .1, 'square', .18); }, fin(){ [392, 329.63, 261.63, 196].forEach((f, i) => note(f, .8, .13, 'triangle', i * .2)); },
  };

  /* ---------- La vue ---------- */
  function taille(){ DPR = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); V.w = W; V.h = H; image = null; if(G) cadrer(true); }
  const hautBarre = () => { const b = document.querySelector('.barre-statut'); return b ? b.offsetHeight : 0; };
  // toute la zone de jeu entre le haut et les outils
  function cadrage(){ const Z = P.zone(G), h0 = hautBarre() + 66, c = $('coach'), h1 = 92 + (c.hidden ? 0 : c.offsetHeight + 8), m = 26, w = Z.x1 - Z.x0 + 2 * m, h = Z.y1 - Z.y0 + 2 * m, z = Math.min(W / w, Math.max(120, H - h0 - h1) / h); return { x:(Z.x0 + Z.x1) / 2, y:(Z.y0 + Z.y1) / 2 + (h1 - h0) / 2 / z, z }; }
  function cadrer(vite){ libreCam = false; const c = cadrage(); if(vite){ Object.assign(cam, c); but = null; image = null; } else { but = { de:{ ...cam }, a:c, t:0 }; if(c.z < cam.z) faireImage(c); } $('bCadre').hidden = true; }
  const mondeDe = (x, y) => [(x - W / 2) / cam.z + cam.x, (y - H / 2) / cam.z + cam.y];
  // l'image du fond, avec son cadrage ; redessinée quand la vue ne bouge plus
  let image = null, vueImg = null, tImage = 0;
  function faireImage(c){ const i = document.createElement('canvas'); i.width = cv.width; i.height = cv.height; const x = i.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); D.fond(x, G._M, c, W, H, V.T, W * H > 700000 ? 6 : 4); image = i; vueImg = { ...c }; tImage = horloge; }
  function dessinerFond(){
    const meme = image && Math.abs(vueImg.x - cam.x) < .01 && Math.abs(vueImg.y - cam.y) < .01 && Math.abs(vueImg.z - cam.z) < 1e-5;
    if(!image || (!meme && !but && horloge - tImage > .12)) faireImage(cam);
    const k = cam.z / vueImg.z, x = W / 2 + ((vueImg.x - W / 2 / vueImg.z) - cam.x) * cam.z, y = H / 2 + ((vueImg.y - H / 2 / vueImg.z) - cam.y) * cam.z;
    if(k !== 1 || x || y){ g.fillStyle = `rgb(${V.T.mi.join(',')})`; g.fillRect(0, 0, W, H); } g.drawImage(image, x, y, W * k, H * k);
  }

  /* ---------- Chaque image ---------- */
  function boucle(now){
    raf = requestAnimationFrame(boucle); const dt = Math.min(.1, (now - avant) / 1000 || 0); avant = now; horloge += dt; if(!G) return;
    try{
      if(vitesse && !G.fin && !G.choix && !document.hidden) P.avancer(G, dt * vitesse);
      evenements(); if(!G) return;
      if(but){ but.t += dt / .9; const k = clamp(but.t, 0, 1), e = k * k * (3 - 2 * k); cam.z = 1 / (1 / but.de.z + (1 / but.a.z - 1 / but.de.z) * e); cam.x = but.de.x + (but.a.x - but.de.x) * e; cam.y = but.de.y + (but.a.y - but.de.y) * e; if(k >= 1){ Object.assign(cam, but.a); but = null; } }
      effets = effets.filter(e => (e.t += dt) < .7);
      if(!G._nav && horloge - dernierNav > .1){ P.naviguer(G); dernierNav = horloge; }
      g.setTransform(DPR, 0, 0, DPR, 0, 0); dessinerFond();
      D.partie(V, G, { t:horloge, sel, effets, vuNeuf, bloque:(s, n) => G._nav && !P.suivant(G, s, n) });
      if(trace && trace.A) D.apercu(V, G, trace.A, trace.type, horloge);
      if(G.fin) finVue(dt);
      compteurs();
      if((tSauve += dt) > 6){ tSauve = 0; sauver(); }
    }catch(e){ console.error(e); }
  }
  function evenements(){
    const E = G._ev; if(!E || !E.length) return; G._ev = [];
    for(const e of E){ const n = e.n && G.noeuds[e.n];
      if(e.k === 'arrive'){ if(n && effets.length < 40) effets.push({ x:n.x, y:n.y, l:e.l, t:0 }); sons.arrive(e.f); }
      else if(e.k === 'lieu'){ vuNeuf[e.n] = horloge; sons.lieu(); if(n) info(`Nouveau : ${P.FORMES[n.lieu].n.toLowerCase()}`, null, 1.8); }
      else if(e.k === 'semaine') semaine();
      else if(e.k === 'deborde'){ sons.deborde(); if(navigator.vibrate) navigator.vibrate(60); if(n) info('Trop de monde ' + ou(n) + ' !', V.T.alerte, 3); }
      else if(e.k === 'fin'){ finT = 0; vitesse = 0; sons.fin(); if(n) but = { de:{ ...cam }, a:{ x:n.x, y:n.y, z:Math.max(cam.z, .9) }, t:0 }; trace = null; fiche(null); coachDire(''); } }
  }
  const ou = n => n.lieu === null ? 'à une gare' : ['au village', 'au point de vue', 'au restaurant', 'au snowpark', 'à l\'igloo', 'au refuge', 'à la luge'][n.lieu];
  let dernier = {};
  function compteurs(){
    const t = G.t, j = Math.floor(t / P.JOUR) % 7, f = (t % P.JOUR) / P.JOUR, o = { s:G.score, j, w:G.semaine, v:vitesse, km:P.kmReste(G), i:JSON.stringify(G.inv), o:outil };
    if(dernier.s !== o.s) $('hScore').textContent = fmt(o.s); if(dernier.j !== o.j) $('hJour').textContent = P.JOURS[j]; if(dernier.w !== o.w) $('hSem').textContent = 'Semaine ' + o.w;
    $('hCadran').setAttribute('stroke-dasharray', `${(f * 81.7).toFixed(1)} 82`);
    if(dernier.v !== o.v) document.querySelectorAll('#temps button').forEach(b => b.classList.toggle('on', +b.dataset.v === vitesse));
    if(dernier.i !== o.i || dernier.o !== o.o || Math.abs((dernier.km ?? -1) - o.km) > .5) outils();
    dernier = o;
  }
  function outils(){
    const kr = Math.max(0, P.kmReste(G));
    $('outils').innerHTML = `<button data-o="piste" class="${outil === 'piste' ? 'on' : ''}">${ICO.piste}<span>${km(kr)}</span></button>` + Object.keys(P.REM).map(t => `<button data-o="${t}" class="${outil === t ? 'on' : ''} ${G.inv[t] ? '' : 'vide'}">${ICO[t]}<span>${P.REM[t].n}</span><span class="nb">${G.inv[t]}</span></button>`).join('') + `<button data-o="gomme" class="${outil === 'gomme' ? 'on' : ''}">${ICO.gomme}<span>Effacer</span></button>`;
  }
  function choisirOutil(o, dit = true){ if(P.REM[o] && !G.inv[o]){ info(`Pas de ${P.REM[o].n.toLowerCase()} en réserve`, V.T.alerte, 1.8); sons.non(); return; } outil = o; fiche(null); outils(); dernier.o = o; if(dit) info(o === 'piste' ? 'Trace du haut vers le bas' : o === 'gomme' ? 'Touche une piste ou une remontée' : 'Tire d\'un point à un autre', null, 1.8); }

  /* ---------- Les messages ---------- */
  let tInfo = 0;
  function info(txt, coul, duree, suite = ''){ const e = $('info'); clearTimeout(tInfo); if(!txt){ e.hidden = true; return; } e.innerHTML = `${coul ? `<i style="background:${coul}"></i>` : ''}<span>${txt}</span>${suite ? `<em>${suite}</em>` : ''}`; e.hidden = false; if(duree) tInfo = setTimeout(() => { e.hidden = true; }, duree * 1000); }
  const RAISONS = { depart:'Pars d\'un lieu, d\'une gare ou d\'une piste', monte:'Ça remonte : une piste descend toujours', lac:'Il y a un lac', mer:'C\'est la mer', rocher:'Il y a des rochers', km:'Plus assez de km de pistes', fin:'Finis sur un lieu, une gare ou une piste', court:'Trop court', plat:'Il n\'y a pas assez de pente', double:'Il y en a déjà un ici' };
  function dire(A, type){
    if(type){ const T = P.REM[type]; if(A.ok) info(T.n, V.T.encre === '#22252E' ? '#fff' : '#22252E', 0, `${km(A.L)} · +${fmt(A.dz)} m`); else info(A.raison === 'long' ? `Trop long : ${km(T.max)} au plus` : A.raison === 'plat' ? 'Un bout doit être plus haut que l\'autre' : A.raison === 'court' ? 'Tire plus loin' : RAISONS[A.raison] || 'Impossible ici', V.T.alerte); return; }
    if(A.L > 25 && A.coul !== undefined) info(`Piste ${P.COULEURS[A.coul].n}`, V.T.pistes[A.coul], 0, `${Math.floor(A.pente * 100)} % · ${km(A.L)}${A.ok ? '' : A.raison === 'fin' ? '' : ' · ' + (RAISONS[A.raison] || '')}`); else info(RAISONS[A.raison] || '…', A.raison === 'court' || A.raison === 'fin' ? null : V.T.alerte);
  }

  /* ---------- Le premier jeu, pas à pas ---------- */
  const ETAPES = [
    { t:'Les skieurs du <b>village</b> (le rond) veulent monter. Touche <b>Télésiège</b> en bas, puis tire du village jusqu\'au <b>point de vue</b> (le triangle).', ok:() => G.rem.length > 0 },
    { t:'Bien ! Il faut maintenant redescendre. Touche <b>la piste</b> (à gauche), pose le doigt sur le triangle et trace <b>jusqu\'au village</b>. Passe par le <b>restaurant</b> (le carré) si tu peux.', ok:() => G.pistes.length > 0 },
    { t:'La couleur vient de la <b>pente</b> : tout droit c\'est dur, en <b>lacets</b> c\'est facile. Un skieur bleu refuse les rouges et les noires. Il te faut donc aussi une piste <b>bleue ou verte</b>.', ok:() => G.pistes.some(p => p.coul < 2) },
    { t:'Ta station est prête. Lance le temps avec <b>▶</b> en haut. De nouveaux lieux vont apparaître : relie-les, et surveille les endroits où ça s\'entasse.', ok:() => vitesse > 0 && G.t > 6 },
  ];
  function coachDire(t){ const e = $('coach'), av = e.offsetHeight; e.hidden = !t; if(t) e.innerHTML = t + '<button data-passer="1">Passer les explications</button>'; if(av !== e.offsetHeight && G && !libreCam && !G.fin) cadrer(); }
  function coachSuivre(){ if(!coach || !G) return; const i = coach - 1; if(!ETAPES[i]){ coach = 0; ecrire('pistes-tuto', true); coachDire(''); return; } if(ETAPES[i].ok()){ coach++; coachSuivre(); return; } if($('coach').dataset.i !== String(coach) || $('coach').hidden){ $('coach').dataset.i = coach; coachDire(ETAPES[i].t); } }
  setInterval(() => { if(G && coach && !trace) coachSuivre(); }, 300);
  $('coach').onclick = e => { if(e.target.dataset.passer){ coach = 0; ecrire('pistes-tuto', true); coachDire(''); } };

  /* ---------- Le doigt ---------- */
  const doigts = new Map(); let pince = null, glisser = null;
  const ra = () => clamp(27 / cam.z, 18, 62);
  cv.addEventListener('pointerdown', e => {
    if(!G) return; audio(); try{ cv.setPointerCapture(e.pointerId); }catch(x){} doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if(doigts.size === 2){ trace = null; glisser = null; info(''); fiche(null); const [a, b] = [...doigts.values()]; pince = { d:Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z:cam.z, m:mondeDe((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; but = null; return; }
    if(doigts.size > 2 || G.fin || G.choix && !$('eSemaine').hidden) return;
    const m = mondeDe(e.clientX, e.clientY); trace = { id:e.pointerId, x0:e.clientX, y0:e.clientY, brut:[m], bouge:false, type:P.REM[outil] ? outil : null, A:null };
  });
  cv.addEventListener('pointermove', e => {
    if(!G || !doigts.has(e.pointerId)) return; const av = doigts.get(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if(pince && doigts.size >= 2){ const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; zoomer(pince.z * d / pince.d, cx, cy, pince.m); return; }
    if(glisser){ cam.x -= (e.clientX - av[0]) / cam.z; cam.y -= (e.clientY - av[1]) / cam.z; borner(); return; }
    if(!trace || trace.id !== e.pointerId) return;
    if(!trace.bouge){ if(Math.hypot(e.clientX - trace.x0, e.clientY - trace.y0) < 8) return; trace.bouge = true; fiche(null);
      if(outil === 'gomme' || (!trace.type && !P.accroche(G, trace.brut[0][0], trace.brut[0][1], ra()))){ const t = outil !== 'gomme'; trace = null; if(libreCam || outil === 'gomme') glisser = true; else if(t) info(RAISONS.depart, null, 2); return; } }
    const l = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    for(const c of l && l.length ? l : [e]) trace.brut.push(mondeDe(c.clientX, c.clientY));
    calculer();
  });
  function calculer(){
    const b = trace.brut;
    if(trace.type) trace.A = P.analyserRem(G, trace.type, b[0], b[b.length - 1], ra());
    else { let A = P.analyser(G, b, ra()); if(!A.ok && (A.raison === 'monte' || A.raison === 'court')){ const B = P.analyser(G, b.slice().reverse(), ra()); if(B.ok) A = B; } trace.A = A; }   // tracée vers le haut : on la retourne
    dire(trace.A, trace.type);
  }
  function leve(e){
    if(!doigts.has(e.pointerId)) return; doigts.delete(e.pointerId); if(pince){ if(doigts.size < 2) pince = null; trace = null; return; } if(glisser){ glisser = null; return; }
    if(!G || !trace || trace.id !== e.pointerId) return; const t = trace; trace = null;
    if(e.type === 'pointercancel'){ info(''); return; }
    if(!t.bouge){ toucher(t.brut[0]); return; }
    const A = t.A; if(!A){ info(''); return; }
    if(!A.ok){ sons.non(); info(t.type ? $('info').textContent : RAISONS[A.raison] || 'Impossible ici', V.T.alerte, 2.4); return; }
    if(t.type){ const q = P.poser(G, A); if(q){ sons.pose(); info(q.nom, null, 2.2, `${km(q.L)} · +${fmt(q.dz)} m`); if(!G.inv[t.type]){ outil = 'piste'; } } }
    else { const p = P.ouvrir(G, A); if(p){ sons.piste(p.coul); info(p.nom, V.T.pistes[p.coul], 2.4, `piste ${P.COULEURS[p.coul].n} · ${Math.floor(p.pente * 100)} % · ${km(p.L)}`); } else { sons.non(); info('Impossible ici', V.T.alerte, 2); } }
    sauver(); coachSuivre();
  }
  cv.addEventListener('pointerup', leve); cv.addEventListener('pointercancel', leve); cv.addEventListener('contextmenu', e => e.preventDefault());
  const borner = () => { cam.x = clamp(cam.x, 0, G._M.W); cam.y = clamp(cam.y, 0, G._M.H); };
  function zoomer(z, cx, cy, m = mondeDe(cx, cy)){ const c = cadrage(); but = null; cam.z = clamp(z, c.z * .8, 2.6); cam.x = m[0] - (cx - W / 2) / cam.z; cam.y = m[1] - (cy - H / 2) / cam.z; borner(); libreCam = Math.abs(cam.z / c.z - 1) > .04; $('bCadre').hidden = !libreCam; }
  cv.addEventListener('wheel', e => { if(!G) return; e.preventDefault(); zoomer(cam.z * Math.exp(-e.deltaY * .0014), e.clientX, e.clientY); }, { passive:false });
  $('bCadre').onclick = () => cadrer();
  function toucher(m){
    const n = P.surNoeud(G, m[0], m[1], ra() * .8), p = P.surPiste(G, m[0], m[1], ra() * .7), q = P.surRemontee(G, m[0], m[1], ra() * .7);
    if(outil === 'gomme'){ if(q && (!p || q.d <= p.d)) effacer({ q:q.q.id }); else if(p) effacer({ p:p.p.id }); else info('Touche une piste ou une remontée', null, 1.6); return; }
    if(n && n.n.lieu !== null) fiche({ n:n.n.id }); else if(q && (!p || q.d <= p.d)) fiche({ q:q.q.id }); else if(p) fiche({ p:p.p.id }); else fiche(null);
  }
  function effacer(s){ if(s.p) P.effacerPiste(G, s.p); else P.effacerRemontee(G, s.q); sons.efface(); fiche(null); info(s.p ? 'Piste effacée, km récupérés' : 'Remontée récupérée', null, 1.8); sauver(); }

  /* ---------- La fiche ---------- */
  function fiche(s){
    sel = s; const e = $('fiche'); if(!s || !G){ e.hidden = true; return; } let h = '';
    if(s.p){ const p = G.pistes.find(q => q.id === s.p); if(!p) return fiche(null); h = `<span class="pic" style="background:${V.T.pistes[p.coul]}">${ICO.piste}</span><div><h3>${p.nom}</h3><p>Piste ${P.COULEURS[p.coul].n} · ${km(p.L)} · pente ${Math.floor(p.pente * 100)} % · ${fmt(p.z0 - p.z1)} m de dénivelé</p></div><div class="act"><button class="sup" data-sup="1">Effacer</button><button data-ferme="1">Fermer</button></div>`; }
    else if(s.q){ const q = G.rem.find(r => r.id === s.q); if(!q) return fiche(null); h = `<span class="pic" style="background:var(--encre);color:var(--papier)">${ICO[q.type]}</span><div><h3>${q.nom}</h3><p>${km(q.L)} · +${fmt(q.dz)} m · ${plur(q.tot, 'passager')}${P.REM[q.type].descend ? ' · monte et descend' : ''}</p></div><div class="act"><button class="sup" data-sup="1">Effacer</button><button data-ferme="1">Fermer</button></div>`; }
    else { const n = G.noeuds[s.n]; if(!n) return fiche(null); const blo = G._nav ? n.att.filter(k => !P.suivant(G, k, n.id)).length : 0; h = `${picForme(n.lieu)}<div><h3>${P.FORMES[n.lieu].n} · ${fmt(n.z)} m</h3><p>${plur(n.att.length, 'skieur')} en attente (${P.capacite(G, n)} au plus)${blo ? ` · ${blo} sans chemin à ${blo > 1 ? 'leur' : 'son'} niveau` : ''}</p></div><div class="act"><button data-ferme="1">Fermer</button></div>`; }
    e.innerHTML = h; e.hidden = false;
  }
  $('fiche').onclick = e => { if(e.target.dataset.sup) effacer(sel); else if(e.target.dataset.ferme) fiche(null); };

  /* ---------- Le lundi : une remontée au choix ---------- */
  function semaine(){
    sons.semaine(); trace = null; fiche(null); info(''); $('sTitre').textContent = 'Semaine ' + G.semaine; $('sKm').textContent = '+ ' + km(P.kmSemaine(G)) + ' de pistes'; if(!libreCam) cadrer();
    $('lCadeaux').innerHTML = G.choix.map(t => `<button data-t="${t}">${ICO[t]}<b>${P.REM[t].n}</b><small>${P.REM[t].d}${P.REM[t].cabines ? '' : ` ; ${km(P.REM[t].max)} au plus`}</small></button>`).join('');
    setTimeout(() => { if(G && G.choix) $('eSemaine').hidden = false; }, 650); sauver();
  }
  $('lCadeaux').onclick = e => { const b = e.target.closest('[data-t]'); if(!b || !G.choix) return; audio(); const t = b.dataset.t; P.choisir(G, t); $('eSemaine').hidden = true; $('bCadeau').hidden = true; sons.pose(); choisirOutil(t, false); info(P.REM[t].n + ' en réserve : tire pour le poser', null, 2.6); const n = document.querySelector(`#outils [data-o="${t}"]`); if(n) n.classList.add('pousse'); avant = performance.now(); sauver(); };
  $('bVoirCarte').onclick = () => { $('eSemaine').hidden = true; $('bCadeau').hidden = false; };
  $('bCadeau').onclick = () => { $('bCadeau').hidden = true; $('eSemaine').hidden = false; };

  /* ---------- Lancer, reprendre, finir ---------- */
  const records = () => lire('pistes-records', { cartes:{}, parties:0, total:0 });
  const meilleur = () => Math.max(0, ...Object.values(records().cartes || {}).map(r => r.score || 0));
  const ouverte = c => !c.besoin || meilleur() >= c.besoin;
  function commencer(partie){
    G = partie; window.scrollTo(0, 0); for(const id of ['eMenu', 'eAide', 'ePause', 'eFin', 'eSemaine']) $(id).hidden = true; $('bCadeau').hidden = true;
    $('hud').hidden = $('outils').hidden = false; document.documentElement.style.setProperty('--kb-bas', '96px'); vitesse = 0; vitAvant = 1; outil = 'piste'; sel = trace = null; effets = []; vuNeuf = {}; dernier = {}; image = null; but = null; doigts.clear(); pince = glisser = null; info(''); fiche(null); $('coach').hidden = true; $('coach').dataset.i = '';
    coach = !lire('pistes-tuto', false) && G.t < 1 ? 1 : 0; taille(); if(coach) coachSuivre(); cadrer(true);
    if(G.choix) semaine(); else if(!coach) info(G.t > 1 ? 'Partie reprise : appuie sur ▶' : 'Construis, puis appuie sur ▶', null, 3);
  }
  function lancer(id, m = mode){ audio(); commencer(P.nouvelle(id, { mode:id === 'defi' ? 'defi' : m, jour:jourJ(), paysage:innerWidth > innerHeight })); sauver(); }
  function sauver(){ if(!G) return; if(G.fin){ try{ localStorage.removeItem('pistes-partie'); }catch(e){} return; } if(G.t < .5 && !G.rem.length && !G.pistes.length) return; ecrire('pistes-partie', P.enregistrable(G)); }
  function finVue(dt){ const av = finT; finT += dt; if(av < 2.2 && finT >= 2.2) finir(); }
  function finir(){
    const r = records(), c = P.carteDe(G); r.cartes = r.cartes || {}; r.parties = (r.parties || 0) + 1; r.total = (r.total || 0) + G.score; r.montes = (r.montes || 0) + G.st.montes; r.semaineMax = Math.max(r.semaineMax || 0, G.semaine);
    let av = 0; if(G.mode === 'defi'){ r.defis = r.defis || {}; av = r.defis[G.jour] || 0; r.defis[G.jour] = Math.max(av, G.score); const l = Object.keys(r.defis).sort(); while(l.length > 40) delete r.defis[l.shift()]; r.defiMeilleur = Math.max(r.defiMeilleur || 0, G.score); }
    else if(G.mode === 'normal'){ const e = r.cartes[c.id] || (r.cartes[c.id] = { score:0, semaine:0 }); av = e.score; e.score = Math.max(e.score, G.score); e.semaine = Math.max(e.semaine, G.semaine); }
    const avantBest = meilleur(); ecrire('pistes-records', r); sauver();
    const neuves = P.CARTES.filter(q => q.besoin && avantBest < q.besoin && meilleur() >= q.besoin), n = G.fin && G.noeuds[G.fin.n];
    $('fTitre').textContent = 'Station saturée'; $('fCause').textContent = n ? `Trop de monde a attendu trop longtemps ${ou(n)}.` : ''; $('fScore').textContent = fmt(G.score);
    $('fRecord').innerHTML = `${G.score === 1 ? 'skieur arrivé' : 'skieurs arrivés'} à destination · ${G.score > av ? '<b>nouveau record !</b>' : 'record : ' + fmt(av)}${neuves.length ? `<br><b>Nouvelle montagne ouverte : ${neuves.map(q => q.n).join(', ')}</b>` : ''}`;
    $('fStats').innerHTML = `<div>${G.semaine}<small>${G.semaine > 1 ? 'semaines' : 'semaine'}</small></div><div>${km(P.kmUtilises(G))}<small>de pistes</small></div><div>${G.rem.filter(q => !q.fan).length}<small>remontées</small></div>`;
    $('eFin').hidden = false;
  }
  function pause(){ if(!G || G.fin || !$('eMenu').hidden) return; if(vitesse) vitAvant = vitesse; vitesse = 0; trace = null; sauver(); $('ePause').hidden = false; }
  function reprendre(){ $('ePause').hidden = true; vitesse = coach ? 0 : vitAvant; avant = performance.now(); }
  function vit(v){ if(!G || G.fin) return; audio(); vitesse = v; if(v) vitAvant = v; compteurs(); }
  $('temps').onclick = e => { const b = e.target.closest('[data-v]'); if(b) vit(+b.dataset.v); };
  $('outils').onclick = e => { const b = e.target.closest('[data-o]'); if(b && G && !G.fin){ audio(); choisirOutil(b.dataset.o); } };
  $('bPause').onclick = pause; $('bReprendre').onclick = reprendre; $('bQuitter').onclick = menu; $('bMenu').onclick = menu;
  const refaire = () => { const c = G; lancer(c.carte, c.mode); }; $('bRecommencer').onclick = refaire; $('bRejouer').onclick = refaire;
  let aideDe = 'eMenu'; const aide = de => { aideDe = de; remplirAide(); $(de).hidden = true; $('eAide').hidden = false; $('eAide').scrollTop = 0; }; $('bAide').onclick = () => aide('eMenu'); $('bAide2').onclick = () => aide('ePause'); $('bAideRetour').onclick = () => { $('eAide').hidden = true; $(aideDe).hidden = false; };
  $('bSon').onclick = () => { son = !son; ecrire('pistes-son', son); $('bSon').textContent = son ? '🔊' : '🔇'; if(son) audio(); };
  $('bTheme').onclick = () => { theme = theme === 'jour' ? 'nuit' : 'jour'; ecrire('pistes-theme', JSON.stringify(theme)); habiller(); menu(); };
  function habiller(){ document.documentElement.dataset.theme = theme; V.T = D.THEMES[theme]; image = null; $('bTheme').textContent = theme === 'jour' ? '☀️' : '🌙'; }

  /* ---------- Le menu ---------- */
  function vignette(c, toile){ const M = C.monde(c, true), w = 240, h = 160, x = toile.getContext('2d'); toile.width = w * 2; toile.height = h * 2; x.setTransform(2, 0, 0, 2, 0, 0); D.fond(x, M, { x:M.W / 2, y:M.H / 2, z:Math.max(w / M.W, h / M.H) }, w, h, V.T, 3, false); }
  function menu(){
    sauver(); G = null; for(const id of ['eAide', 'ePause', 'eFin', 'eSemaine', 'fiche', 'coach', 'info', 'bCadre', 'bCadeau', 'hud', 'outils']) $(id).hidden = true; $('eMenu').hidden = false; document.documentElement.style.removeProperty('--kb-bas'); $('bSon').textContent = son ? '🔊' : '🔇';
    const r = records(), S = lire('pistes-partie', null); let rep = '';
    if(S && S.noeuds){ const c = S.mode === 'defi' ? { n:'Défi du ' + S.jour.split('-').reverse().slice(0, 2).join('/') } : P.CARTES.find(q => q.id === S.carte) || {}; rep = `<button class="reprise" id="bReprise"><svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg><span>Reprendre : ${c.n}<small>Semaine ${S.semaine} · ${plur(S.score, 'skieur')}${S.mode === 'zen' ? ' · détente' : ''}</small></span></button>`; }
    $('zReprise').innerHTML = rep; if(rep) $('bReprise').onclick = () => { audio(); try{ commencer(P.restaurer(S)); }catch(e){ console.error(e); try{ localStorage.removeItem('pistes-partie'); }catch(x){} menu(); } };
    $('lModes').innerHTML = [['normal', 'Normal', 'Si ça déborde trop longtemps, la station ferme.'], ['zen', 'Détente', 'Rien ne déborde, on construit tranquillement. Pas de record.']].map(m => `<button data-m="${m[0]}" class="${mode === m[0] ? 'on' : ''}">${m[1]}<small>${m[2]}</small></button>`).join('');
    const l = [...P.CARTES, C.carteDefi(jourJ())];
    $('lMonts').innerHTML = l.map((c, i) => { const o = ouverte(c), e = c.id === 'defi' ? { score:(r.defis || {})[jourJ()] || 0 } : (r.cartes || {})[c.id]; return `<button class="mont ${o ? '' : 'ferme'}" data-c="${c.id}"><canvas data-i="${i}"></canvas>${c.id === 'defi' ? '<span class="enc">Aujourd\'hui</span>' : ''}<div><b>${c.n}</b><small>${o ? c.d : `S'ouvre avec ${c.besoin} skieurs en une partie (ton record : ${meilleur()}).`}</small>${e && e.score ? `<em>Record : ${plur(e.score, 'skieur')}</em>` : ''}</div></button>`; }).join('');
    const toiles = [...$('lMonts').querySelectorAll('canvas')]; let i = 0; (function suite(){ if(i < toiles.length && toiles[i].isConnected){ vignette(l[i], toiles[i]); i++; setTimeout(suite, 0); } })();
  }
  $('lModes').onclick = e => { const b = e.target.closest('[data-m]'); if(!b) return; mode = b.dataset.m; ecrire('pistes-mode', JSON.stringify(mode)); document.querySelectorAll('#lModes button').forEach(x => x.classList.toggle('on', x.dataset.m === mode)); };
  $('lMonts').onclick = e => { const b = e.target.closest('[data-c]'); if(!b) return; const c = P.CARTES.find(q => q.id === b.dataset.c), S = lire('pistes-partie', null); if(c && !ouverte(c)) return;
    if(S && S.noeuds && S.semaine > 1 && !confirm(`Tu as une partie en cours (semaine ${S.semaine}, ${plur(S.score, 'skieur')}). En commencer une nouvelle l'effacera.`)) return; lancer(b.dataset.c); };
  function remplirAide(){
    $('aFormes').innerHTML = P.FORMES.map((f, i) => `${picForme(i)}<span><b>${f.n}</b>, ${f.d}</span>`).join('');
    $('aCouleurs').innerHTML = (m => [`moins de ${m[0]} % de pente : pour tous les skieurs`, `de ${m[0]} à ${m[1]} % : pour les bleus, les rouges et les noirs`, `de ${m[1]} à ${m[2]} % : pour les rouges et les noirs`, `plus de ${m[2]} % : seulement pour les noirs`])(P.COULEURS.map(c => Math.round(c.max * 100))).map((t, i) => `<i style="background:${V.T.pistes[i]}"></i><span><b>${P.COULEURS[i].n[0].toUpperCase() + P.COULEURS[i].n.slice(1)}</b> : ${t}</span>`).join('');
    $('aRem').innerHTML = Object.keys(P.REM).map(t => `${ICO[t]}<span><b>${P.REM[t].n}</b> : ${P.REM[t].d}${P.REM[t].cabines ? '' : ` (${km(P.REM[t].max)})`}</span>`).join('');
  }
  /* L'image du plan, à garder ou à envoyer */
  async function photo(){
    if(!G) return; const pay = G.paysage, w = pay ? 960 : 720, h = pay ? 760 : 1080, c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.setTransform(2, 0, 0, 2, 0, 0);
    const Z = P.zone(G), z = Math.min(w / (Z.x1 - Z.x0 + 50), (h - 90) / (Z.y1 - Z.y0 + 50)), cm = { x:(Z.x0 + Z.x1) / 2, y:(Z.y0 + Z.y1) / 2 - 45 / z, z }, U = { g:x, w, h, cam:cm, T:V.T };
    D.fond(x, G._M, cm, w, h, V.T, 4); D.partie(U, G, { t:1e6, effets:[], vuNeuf:{} });
    x.fillStyle = V.T.encre; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = '800 40px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText(P.carteDe(G).n, 28, 54); x.font = '600 19px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText(`${plur(G.score, 'skieur')} · ${plur(G.semaine, 'semaine')} · ${km(P.kmUtilises(G))} de pistes · ${plur(G.rem.filter(q => !q.fan).length, 'remontée')}`, 28, 82);
    const b = await new Promise(o => c.toBlob(o, 'image/png')), f = new File([b], 'plan-des-pistes.png', { type:'image/png' });
    if(navigator.canShare && navigator.canShare({ files:[f] }) && matchMedia('(pointer:coarse)').matches){ try{ await navigator.share({ files:[f] }); }catch(e){} return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  $('bPhoto').onclick = $('bPhoto2').onclick = photo;

  addEventListener('keydown', e => {
    if(e.target.closest && e.target.closest('input,textarea')) return;
    if(e.code === 'Escape' || e.code === 'KeyP'){ if(!$('ePause').hidden) reprendre(); else pause(); return; }
    if(!G || G.fin || !$('ePause').hidden || !$('eSemaine').hidden) return;
    if(e.code === 'Space'){ e.preventDefault(); if(document.activeElement) document.activeElement.blur(); vit(vitesse ? 0 : vitAvant); }
    else if(e.code === 'KeyV') vit(vitesse > 1 ? 1 : 2.2); else if(e.code === 'KeyE') choisirOutil('gomme');
    else if(/^(Digit|Numpad)[1-5]$/.test(e.code)) choisirOutil(['piste', ...Object.keys(P.REM)][+e.code.slice(-1) - 1]);
  });
  document.addEventListener('visibilitychange', () => { if(document.hidden && G && !G.fin){ sauver(); if(vitesse) pause(); } });
  addEventListener('pagehide', () => { if(G) sauver(); });
  addEventListener('resize', () => { if(G) taille(); else image = null; });

  habiller(); taille(); menu(); raf = requestAnimationFrame(boucle);
  window.PlanPistes = { get partie(){ return G; }, get cam(){ return cam; }, lancer, commencer, vit, pause, menu, sauver, choisirOutil, ecran:(x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2], get vitesse(){ return vitesse; } };
  if('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js').catch(() => {}));
  if('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if(!window.ddRecharge){ window.ddRecharge = true; location.reload(); } });
})();
