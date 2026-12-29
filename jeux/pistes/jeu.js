/* Plan des pistes : la partie à l'écran (doigt, outils, menus, sons, enregistrement). Les règles sont dans moteur.js, le dessin dans dessin.js. */
(() => {
  'use strict';
  const P = window.PISTES, C = window.PISTES_CARTES, D = window.PISTES_DESSIN, $ = id => document.getElementById(id), { clamp } = C;
  const lire = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(k)); return v ?? d; }catch(e){ return d; } };
  const ecrire = (k, v) => { try{ localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }catch(e){} };
  const fmt = n => Math.round(n).toLocaleString('fr-FR'), eur = n => fmt(n) + '\u00a0€', typo = t => t.replace(/ ([:;!?»€%])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), metres = u => u * (G && G._M ? G._M.m : P.METRES), km = u => (metres(u) / 1000).toFixed(1).replace('.', ',') + ' km', dist = u => { const m = metres(u); return m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : km(u); }, plur = (n, m) => `${fmt(n)} ${m}${n > 1 ? 's' : ''}`;
  const jourJ = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const cv = $('cv'), g = cv.getContext('2d');
  let theme = lire('pistes-theme', 'jour') === 'nuit' ? 'nuit' : 'jour', son = lire('pistes-son', true) !== false, mode = { zen:'sable', sable:'sable', defi:'defi' }[lire('pistes-mode', 'normal')] || 'normal', dessus = lire('pistes-vue', 'face') === 'dessus';
  let G = null, vitesse = 0, vitAvant = 1, outil = 'piste', W = 0, H = 0, DPR = 1, raf = 0, avant = 0, horloge = 0, sel = null, trace = null, effets = [], vuNeuf = {}, tSauve = 0, tFiche = 0, coach = 0, dernierNav = 0, finT = 0, avis = null, bonusVu = null;
  const cam = { x:360, y:520, z:.5 }; let but = null, libreCam = false, dehors = [];              // la vue ; but : où elle va ; libreCam : déplacée à la main
  const V = { g, w:0, h:0, cam, T:D.THEMES[theme] };

  /* ---------- Les icônes des remontées ---------- */
  const TR = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
  const ICO = {
    piste:`<svg viewBox="0 0 32 32"><path d="M20 4c-9 4 5 7-3 11s-11 4-5 13" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>`,
    teleski:`<svg viewBox="0 0 32 32"><path d="M3 9L29 4M18 6.500V17M13 20a5 4 0 0 0 10 0" ${TR}/></svg>`,
    telesiege:`<svg viewBox="0 0 32 32"><path d="M3 8L29 4M16 6v6M8 24V12h16v12M8 19h16" ${TR}/></svg>`,
    telecabine:`<svg viewBox="0 0 32 32"><path d="M3 7L29 3M16 5v6" ${TR}/><rect x="7" y="11" width="18" height="15" rx="5" ${TR}/><path d="M7 18h18M16 11v7" ${TR}/></svg>`,
    telepherique:`<svg viewBox="0 0 32 32"><path d="M2 6l28-3M10 5l6 6 6-7" ${TR}/><rect x="3" y="11" width="26" height="15" rx="3" ${TR}/><path d="M3 19h26M10 11v8M16 11v8M22 11v8" ${TR}/></svg>`,
    conseil:`<svg viewBox="0 0 32 32"><path d="M12 25h8M13 29h6M16 3a9 9 0 0 0-5 16.4c1 .8 1.300 1.700 1.300 2.600h7.400c0-.9.3-1.800 1.300-2.600A9 9 0 0 0 16 3z" ${TR}/></svg>`,
    gomme:`<svg viewBox="0 0 32 32"><path d="M12 26L4.500 18.500 18 5l9.500 9.500L16 26zM11 12l9.500 9.500M12 26h15" ${TR}/></svg>`,
  }; for(const k in ICO) ICO[k] = ICO[k].replace(/(\.\d)00/g, '$1');
  const picForme = (f, plein) => { const c = document.createElement('canvas'), k = 3; c.width = c.height = 34 * k; const x = c.getContext('2d'); x.scale(k, k); D.forme(x, f, 17, f === 1 ? 18.5 : 17, plein ? 9 : 10); if(plein){ x.fillStyle = plein; x.fill(); } else { x.fillStyle = V.T === D.THEMES.nuit ? '#0F1826' : '#fff'; x.fill(); x.lineWidth = 4.2; x.lineJoin = 'round'; x.strokeStyle = V.T.encre; x.stroke(); if(f === 2) D.couverts(x, 17, 17, 10, V.T.encre); } return `<img alt="" width="34" height="34" src="${c.toDataURL()}">`; };

  /* ---------- Les sons ---------- */
  const Au = AltSons.creer({ actif:() => son, espace:'montagne', volume:.9 }), audio = () => Au.reveil(); let tNote = 0;
  const GAMME = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
  const sons = {
    arrive(f){ if(horloge - tNote < .11) return; tNote = horloge; Au.note(GAMME[(f * 2 + Math.floor(Math.random() * 2)) % GAMME.length] * (Math.random() < .25 ? 2 : 1), { i:f % 2 ? 'marimba' : 'vibra', d:.7, vol:.13, pan:Au.alea(-.5, .5), echo:.5 }); },
    // un pylône planté : le métal, la terre, puis trois notes
    pose(){ Au.frappe('metal', { vol:.22, h:.62, force:.6 }); Au.frappe('terre', { vol:.4 }); Au.suite([196, 293.66, 392], { i:'marimba', d:.5, vol:.32, pas:.075, quand:.08 }); },
    // une piste : la neige qu'on dame, et une petite descente de notes, plus longue quand elle est difficile
    piste(c){ Au.souffle({ d:.45, f1:3600, f2:1500, vol:.13, bruit:'rose', a:.05, pan:.2 }); Au.suite([659.25, 523.25, 440, 392, 329.63].slice(0, 2 + c), { i:'marimba', d:.35, vol:.28, pas:.065, large:.4 }); },
    non(){ Au.frappe('bois', { vol:.35, h:.6, force:.4 }); Au.frappe('bois', { vol:.28, h:.52, force:.4, quand:.09 }); }, efface(){ Au.suite([392, 261.63], { i:'marimba', d:.25, vol:.24, pas:.07 }); Au.souffle({ d:.22, f1:2600, f2:700, vol:.1 }); },
    lieu(){ Au.suite([659.25, 880], { i:'cloche', d:.9, vol:.2, pas:.1, echo:.6 }); },
    semaine(){ Au.suite([392, 493.88, 587.33, 783.99], { i:'vibra', d:1, vol:.24, pas:.11, large:.6 }); Au.note(196, { i:'nappe', d:1.8, vol:.2 }); },
    // le lundi : une petite carte qu'on retourne ; un restaurant qui ouvre : sa cloche
    carte(){ Au.frappe('bois', { vol:.2, h:1.4, force:.3 }); Au.note(587.33, { i:'vibra', d:.4, vol:.14 }); }, bonus(){ Au.suite([523.25, 659.25, 783.99, 1046.5], { i:'marimba', d:.5, vol:.3, pas:.07, large:.5 }); Au.note(1568, { i:'cloche', d:1.2, vol:.14, quand:.28, echo:.6 }); },
    ouvre(){ Au.suite([783.99, 1046.5, 1318.5], { i:'cloche', d:.9, vol:.22, pas:.12, echo:.5 }); Au.frappe('verre', { vol:.12, quand:.3 }); }, idee(){ Au.suite([880, 1174.7], { i:'vibra', d:.5, vol:.18, pas:.08 }); },
    achat(){ Au.frappe('metal', { vol:.13, h:2, force:.8 }); Au.suite([1174.7, 1568], { i:'cloche', d:.4, vol:.2, pas:.07 }); },
    deborde(){ for(let i = 0; i < 2; i++) Au.note(i ? 415.3 : 440, { i:'cloche', d:.7, vol:.26, quand:i * .22, echo:.4 }); Au.note(110, { i:'basse', d:.5, vol:.3 }); },
    fin(){ Au.suite([392, 329.63, 261.63, 196], { i:'piano', d:1.3, vol:.32, pas:.22, echo:.6 }); },
  };
  // la montagne derrière : un souffle de vent très doux pendant la partie
  const air = Au.boucle('vent');

  /* ---------- La vue ---------- */
  function taille(){ DPR = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); V.w = W; V.h = H; V.dpr = DPR; image = prepare = null; marges = null; if(G) cadrer(true); }
  const hautBarre = () => { const b = document.querySelector('.barre-statut'); return b ? b.offsetHeight : 0; };
  // toute la zone de jeu entre le haut et les outils (les marges ne sont mesurées que de temps en temps)
  let marges = null, tMarges = -9;
  function cadrage(){ if(!marges || horloge - tMarges > .3){ const c = $('coach').hidden ? $('conseil') : $('coach'), cote = W > H && H < 600; marges = [hautBarre() + (W > H ? 58 : 84), 92 + (c.hidden || cote ? 0 : c.offsetHeight + 8)]; tMarges = horloge; }
    const Z = P.zone(G), [h0, h1] = marges, m = 24, w = Z.x1 - Z.x0, h = Z.y1 - Z.y0, z = Math.min((W - 2 * m) / w, (Math.max(120, H - h0 - h1) - 1.4 * m) / h); return { x:(Z.x0 + Z.x1) / 2, y:(Z.y0 + Z.y1) / 2 + (h1 - h0) / 2 / z, z }; }
  function cadrer(vite){ libreCam = false; marges = null; const c = cadrage(); if(vite){ Object.assign(cam, c); but = null; image = prepare = null; } else { but = { de:{ ...cam }, a:c, t:0 }; preparer(c); } $('bCadre').hidden = true; }
  // comme dans Mini Metro, la vue recule tout doucement à mesure que la station grandit (sauf pendant un tracé, ou si on l'a déplacée)
  function suivre(dt){ if(but || libreCam || trace || pince || glisser || G.fin) return; const c = cadrage(), k = 1 - Math.exp(-dt * 2.4); if(Math.abs(c.z / cam.z - 1) < 2e-5 && Math.hypot(c.x - cam.x, c.y - cam.y) < .02){ Object.assign(cam, c); return; } cam.x += (c.x - cam.x) * k; cam.y += (c.y - cam.y) * k; cam.z += (c.z - cam.z) * k; }
  const mondeDe = (x, y) => [(x - W / 2) / cam.z + cam.x, (y - H / 2) / cam.z + cam.y];
  // L'image du fond est plus grande que l'écran : pendant que la vue recule, on la réduit un peu, et la suivante se prépare par petits morceaux
  const SUR = 1.14;
  let image = null, prepare = null, vueAv = [0, 0, 0], tFixe = 0;
  function commencerImage(c){ const t = document.createElement('canvas'), w = Math.ceil(W * SUR), h = Math.ceil(H * SUR); t.width = Math.round(w * DPR); t.height = Math.round(h * DPR); const x = t.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); const r = { x:c.x, y:c.y, z:c.z, w, h, t }; r.suite = D.fondParMorceaux(x, G._M, r, w, h, V.T, w * h > 620000 ? 4 : 3); return r; }
  const preparer = c => { prepare = commencerImage(c); };
  function avancerImage(ms){ const t0 = performance.now(); while(prepare){ if(prepare.suite.next().done){ image = prepare; image.suite = null; prepare = null; break; } if(performance.now() - t0 > ms) break; } }
  const couvre = (i, c, marge = 1) => Math.abs(c.x - i.x) + W / 2 / c.z * marge <= i.w / 2 / i.z + .01 && Math.abs(c.y - i.y) + H / 2 / c.z * marge <= i.h / 2 / i.z + .01;
  function dessinerFond(dt){
    if(!image){ if(!prepare) preparer(cam); avancerImage(1e9); }
    // la vue bouge-t-elle ? arrêtée, on redessine l'image exactement à sa taille, pour des courbes bien nettes
    const bouge = Math.abs(cam.x - vueAv[0]) > .01 || Math.abs(cam.y - vueAv[1]) > .01 || Math.abs(cam.z - vueAv[2]) > 1e-6; vueAv = [cam.x, cam.y, cam.z]; tFixe = bouge ? 0 : tFixe + dt;
    const k = cam.z / image.z, ok = couvre(image, cam) && k < 1.03 && k > .8, nette = Math.abs(k - 1) < 1e-4 && Math.abs(cam.x - image.x) < .02 && Math.abs(cam.y - image.y) < .02;
    if(!prepare && !but && (!ok || !couvre(image, cam, 1.045) || (tFixe > .35 && !nette))) preparer(cam);
    if(prepare) avancerImage(ok ? 3.5 : 12);
    const i = image, q = cam.z / i.z, x = W / 2 + (i.x - i.w / 2 / i.z - cam.x) * cam.z, y = H / 2 + (i.y - i.h / 2 / i.z - cam.y) * cam.z;
    if(x > 0 || y > 0 || x + i.w * q < W || y + i.h * q < H){ g.fillStyle = `rgb(${V.T.mi.join(',')})`; g.fillRect(0, 0, W, H); } g.drawImage(i.t, x, y, i.w * q, i.h * q);
  }

  /* ---------- Chaque image ---------- */
  function boucle(now){
    raf = requestAnimationFrame(boucle); const dt = Math.min(.1, (now - avant) / 1000 || 0); avant = now; horloge += dt; if(!G) return;
    try{
      if(!G.fin) air.regler({ vol:.09, f:330, t:1 });
      if(vitesse && !G.fin && !document.hidden) P.avancer(G, dt * vitesse);
      evenements(); if(!G) return;
      if(but){ but.t += dt / .9; const k = clamp(but.t, 0, 1), e = k * k * (3 - 2 * k); cam.z = 1 / (1 / but.de.z + (1 / but.a.z - 1 / but.de.z) * e); cam.x = but.de.x + (but.a.x - but.de.x) * e; cam.y = but.de.y + (but.a.y - but.de.y) * e; if(k >= 1){ Object.assign(cam, but.a); but = null; } }
      effets = effets.filter(e => (e.t += dt) < .9);
      if(!G._nav && horloge - dernierNav > .1){ P.naviguer(G); dernierNav = horloge; }
      suivre(dt); g.setTransform(DPR, 0, 0, DPR, 0, 0); dessinerFond(dt);
      D.partie(V, G, { t:horloge, sel, effets, vuNeuf, bloque:(s, n) => G._nav && !P.suivant(G, s, n) });
      if(avis && !(trace && trace.A && !trace.type && avis.c.k !== 'piste')) D.conseil(V, G, avis.c, horloge);
      if(trace && trace.A) D.apercu(V, G, trace.A, trace.type, horloge);
      D.echelle(V, G._M, hautBarre() + 112, H - 100); dehors = G.fin ? [] : D.alertes(V, G, horloge, hautBarre() + (W > H ? 58 : 132), H - 96);
      if(sel && (tFiche += dt) > .4){ tFiche = 0; fiche(sel, true); }
      if(G.choix && !trace && !pince && !glisser && $('eBonus').hidden && $('ePause').hidden && $('eAide').hidden && $('eMenu').hidden) lundi();
      if(G.fin) finVue(dt);
      compteurs();
      if((tSauve += dt) > 6){ tSauve = 0; sauver(); }
    }catch(e){ console.error(e); }
  }
  function evenements(){
    const E = G._ev; if(!E || !E.length) return; G._ev = [];
    for(const e of E){ const n = e.n && G.noeuds[e.n];
      if(e.k === 'arrive'){ if(n && effets.length < 40) effets.push({ x:n.x, y:n.y, l:e.l, p:e.p, t:0 }); sons.arrive(e.f); }
      else if(e.k === 'lieu'){ vuNeuf[e.n] = horloge; sons.lieu(); if(n && !trace) info(`Nouveau : ${P.nomDe(G, n).toLowerCase()}`, null, n.ferme ? 2.6 : 1.8, n.ferme ? 'à relier' : ''); }
      else if(e.k === 'ouvre'){ sons.ouvre(); if(n){ if(e.p) effets.push({ x:n.x, y:n.y, l:1, p:e.p, t:-.6 }); info(`${P.nomDe(G, n)} : ouvert !`, '#1B8E50', 3, P.gratuit(G) ? '' : `prime +${eur(e.p)}`); } if(avis && avis.c.pour && avis.c.pour.n === e.n) conseiller(null); }
      else if(e.k === 'semaine') semaine(e.bilan);
      else if(e.k === 'deborde'){ sons.deborde(); if(navigator.vibrate) navigator.vibrate(60); $('bConseil').classList.add('appel'); if(n) info('Trop de monde ' + ou(n) + ' !', V.T.alerte, 3); }
      else if(e.k === 'fin'){ finT = 0; vitesse = 0; sons.fin(); if(n) but = { de:{ ...cam }, a:{ x:n.x, y:n.y, z:Math.max(cam.z, .9) }, t:0 }; trace = null; profil(null); fiche(null); conseiller(null); coachDire(''); } }
  }
  const ou = n => n.lieu === null ? 'à une gare' : ['au village', 'au point de vue', 'au restaurant', 'au snowpark', 'à l\'igloo', 'au refuge', 'à la luge'][n.lieu];
  let dernier = {};
  function compteurs(){
    const t = G.t, j = Math.floor(t / P.JOUR) % 7, f = (t % P.JOUR) / P.JOUR, o = { s:G.score, j, w:G.semaine, v:vitesse, a:Math.round(G.argent), r:G.rem.length, o:outil, b:(G.bon.rem || 0) + '/' + (G.bon.pistes || 0) };
    if(dernier.s !== o.s) $('hScore').textContent = fmt(o.s); if(dernier.j !== o.j) $('hJour').textContent = P.JOURS[j]; if(dernier.w !== o.w) $('hSem').textContent = 'Semaine ' + o.w;
    $('hCadran').setAttribute('stroke-dasharray', `${(f * 81.7).toFixed(1)} 82`);
    if(dernier.v !== o.v) document.querySelectorAll('#temps button').forEach(b => b.classList.toggle('on', +b.dataset.v === vitesse));
    if(dernier.a !== o.a){ $('hArgent').textContent = P.gratuit(G) ? '∞ Réglages' : eur(o.a); $('bCaisse').classList.toggle('rouge', o.a < 0); }
    if(dernier.r !== o.r || dernier.o !== o.o || dernier.b !== o.b || Object.keys(P.REM).some(t => (dernier.a ?? -1e9) >= mini(t) !== o.a >= mini(t))) outils();
    dernier = o;
  }
  // le prix d'une remontée toute courte : en dessous, on ne peut pas en acheter
  const mini = t => P.prixRem(G, t, 60);
  const parKm = () => Math.round(P.PISTE_KM * P.METRES / G._M.m / 5) * 5;     // les prix comptent en unités : un kilomètre coûte plus cher dans une petite station
  function outils(){
    const libre = P.gratuit(G), B = G.bon;
    $('outils').innerHTML = `<button data-o="piste" class="${outil === 'piste' ? 'on' : ''}">${ICO.piste}<span>Piste</span><small>${libre ? 'gratuit' : B.pistes > 0 ? `${B.pistes} offerte${B.pistes > 1 ? 's' : ''}` : parKm() + ' €/km'}</small></button>` + Object.keys(P.REM).map(t => `<button data-o="${t}" class="${outil === t ? 'on' : ''} ${G.argent >= mini(t) ? '' : 'vide'}">${ICO[t]}<span>${P.REM[t].n}</span><small>${libre ? 'gratuit' : mini(t) ? `dès ${fmt(mini(t))} €` : 'offert'}</small></button>`).join('') + `<button data-o="gomme" class="${outil === 'gomme' ? 'on' : ''}">${ICO.gomme}<span>Effacer</span><small>&nbsp;</small></button>`;
  }
  function choisirOutil(o, dit = true){ if(P.REM[o] && G.argent < mini(o)){ info(`Il faut au moins ${eur(mini(o))}`, V.T.alerte, 1.8); sons.non(); return; } outil = o; fiche(null); outils(); dernier.o = o; if(dit) info(o === 'piste' ? 'Trace du haut vers le bas' : o === 'gomme' ? 'Touche une piste ou une remontée' : 'Tire d\'un point à un autre', null, 1.8); }

  /* ---------- Les messages ---------- */
  let tInfo = 0;
  function info(txt, coul, duree, suite = ''){ const e = $('info'); clearTimeout(tInfo); if(!txt){ e.hidden = true; return; } e.innerHTML = `${coul ? `<i style="background:${coul}"></i>` : ''}<span>${txt}</span>${suite ? `<em>${suite}</em>` : ''}`; e.hidden = false; if(duree) tInfo = setTimeout(() => { e.hidden = true; }, duree * 1000); }
  const RAISONS = { depart:'Pars d\'un lieu, d\'une gare ou d\'une piste', monte:'Ça remonte : une piste descend toujours', lac:'Il y a un lac', mer:'C\'est la mer', rocher:'Il y a des rochers', argent:'Pas assez d\'argent', ciel:'C\'est le ciel !', fin:'Finis sur un lieu, une gare ou une piste', court:'Trop court', plat:'Il n\'y a pas assez de pente', double:'Il y en a déjà un ici' };
  function dire(A, type){
    if(type){ const T = P.REM[type]; if(A.ok) info(T.n, V.T.encre === '#22252E' ? '#fff' : '#22252E', 0, `${km(A.L)} · +${fmt(A.dz)} m · ${eur(A.prix)}`); else info(A.raison === 'long' ? `Trop long : ${km(T.max)} au plus` : A.raison === 'argent' ? `Trop cher : ${eur(A.prix)}` : A.raison === 'plat' ? 'Un bout doit être plus haut que l\'autre' : A.raison === 'court' ? 'Tire plus loin' : RAISONS[A.raison] || 'Impossible ici', V.T.alerte); return; }
    if(A.L > 25 && A.coul !== undefined){ info(''); profil(A); } else { profil(null); info(RAISONS[A.raison] || '…', A.raison === 'court' || A.raison === 'fin' ? null : V.T.alerte); }
  }
  // un petit dessin, à la bonne taille pour l'écran
  function toile(c, f){ const w = c.clientWidth, h = c.clientHeight; if(!w) return; c.width = w * DPR; c.height = h * DPR; const x = c.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); f(x, w, h); }
  // combien de mètres de lacets faut-il encore pour une couleur plus facile ? (celle du conseil, sinon juste en dessous)
  function lacets(A){ const v = avis && avis.c.k === 'piste' ? avis.c.niveau : A.coul - 1; if(A.coul <= v) return avis && avis.c.k === 'piste' ? '<b>C\'est la bonne couleur</b>' : ''; if(v < 0) return ''; const L = (A.z0 - A.z1) / (P.COULEURS[v].max * G._M.m) - A.L; return L > 0 ? `Pour une <b>${P.COULEURS[v].n}</b> : ${dist(L)} de lacets en plus` : ''; }
  // le profil de la piste en cours de tracé ; il se met du côté où le doigt n'est pas
  function profil(A){
    const e = $('profil'); if(!A){ e.hidden = true; return; } e.hidden = false; const y = trace ? trace.y : 0; if(y < H * .42) e.classList.add('enbas'); else if(y > H * .52) e.classList.remove('enbas');
    const non = !A.ok && A.raison !== 'fin', q = e.querySelectorAll('span'); e.querySelector('i').style.background = V.T.pistes[A.coul]; q[0].textContent = `Piste ${P.COULEURS[A.coul].n} · ${Math.floor(A.pente * 100)} %`; const m = e.querySelector('em'); const h = lacets(A); e.querySelector('.lacets').hidden = !h; e.querySelector('.lacets').innerHTML = h || ''; m.textContent = non ? { argent:'trop cher', monte:'ça remonte', lac:'un lac', rocher:'des rochers', ciel:'le ciel', mer:'la mer' }[A.raison] || 'impossible' : eur(A.prix); m.classList.toggle('non', non);
    q[1].textContent = `${fmt(A.z0)} m → ${fmt(A.z1)} m`; q[2].textContent = km(A.L); toile(e.querySelector('canvas'), (x, w, h) => D.profil(x, w, h, A, G._M, V.T));
  }

  /* ---------- Le premier jeu, pas à pas ---------- */
  const ETAPES = [
    { t:'Les skieurs du <b>hameau</b> (le rond, en bas) veulent monter. Touche <b>Télésiège</b>, puis tire du hameau jusqu\'au <b>point de vue</b> (le triangle, en haut). Son prix s\'affiche.', ok:() => G.rem.length > 0 },
    { t:'Bien ! Il faut maintenant redescendre. Touche <b>Piste</b>, pose le doigt sur le triangle et descends <b>jusqu\'au hameau</b>.', ok:() => G.pistes.length > 0 },
    { t:'La couleur vient de la <b>pente</b> : tout droit c\'est dur, en <b>lacets</b> c\'est facile. Un skieur bleu refuse les rouges et les noires : il te faut aussi une piste <b>bleue ou verte</b>.', ok:() => G.pistes.some(p => p.coul < 2) },
    { t:'Le <b>restaurant</b> (le carré) est fermé : il ouvre, avec une prime, dès qu\'on peut y aller du hameau et en revenir. Touche <b>💡</b> : un modèle s\'affiche en pointillés, tu n\'as plus qu\'à le suivre du doigt.', ok:() => P.lieux(G).some(n => n.lieu === 2 && !n.ferme) },
    { t:'Ta station est prête : lance le temps avec <b>▶</b>. Chaque client arrivé <b>paie</b>. De nouveaux lieux vont apparaître : relie-les avec cet argent.', ok:() => vitesse > 0 && G.t > 6 },
    { t:'Quand ça bouchonne, touche ce qui bloque : une remontée pour l\'<b>améliorer</b>, une piste pour l\'<b>élargir</b>, le hameau pour en faire un <b>village</b>. Et chaque lundi, tu choisis un <b>bonus</b>.', ok:() => G.t > 40 || G.rem.some(q => q.np || q.nv) || G.pistes.some(p => p.l) },
  ];
  function coachDire(t){ const e = $('coach'), av = e.offsetHeight; e.hidden = !t; if(t) e.innerHTML = t + '<button data-passer="1">Passer les explications</button>'; if(av !== e.offsetHeight) marges = null; }
  function coachSuivre(){ if(!coach || !G) return; const i = coach - 1; if(!ETAPES[i]){ coach = 0; ecrire('pistes-tuto', 3); coachDire(''); return; } if(ETAPES[i].ok()){ coach++; coachSuivre(); return; } if(avis){ $('coach').hidden = true; return; } if($('coach').dataset.i !== String(coach) || $('coach').hidden){ $('coach').dataset.i = coach; coachDire(ETAPES[i].t); } }
  setInterval(() => { if(G && coach && !trace) coachSuivre(); }, 300);
  $('coach').onclick = e => { if(e.target.dataset.passer){ coach = 0; ecrire('pistes-tuto', 3); coachDire(''); } };

  /* ---------- Le doigt ---------- */
  const doigts = new Map(); let pince = null, glisser = null;
  const ra = () => clamp(27 / cam.z, 18, 100);
  cv.addEventListener('pointerdown', e => {
    if(!G) return; audio(); try{ cv.setPointerCapture(e.pointerId); }catch(x){} doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if(doigts.size === 2){ trace = null; glisser = null; info(''); fiche(null); profil(null); const [a, b] = [...doigts.values()]; pince = { d:Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z:cam.z, m:mondeDe((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; but = null; return; }
    if(doigts.size > 2 || G.fin) return;
    const m = mondeDe(e.clientX, e.clientY); trace = { id:e.pointerId, x0:e.clientX, y0:e.clientY, y:e.clientY, brut:[m], bouge:false, type:P.REM[outil] ? outil : null, A:null };
  });
  cv.addEventListener('pointermove', e => {
    if(!G || !doigts.has(e.pointerId)) return; const av = doigts.get(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if(pince && doigts.size >= 2){ const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; zoomer(pince.z * d / pince.d, cx, cy, pince.m); return; }
    if(glisser){ cam.x -= (e.clientX - av[0]) / cam.z; cam.y -= (e.clientY - av[1]) / cam.z; borner(); return; }
    if(!trace || trace.id !== e.pointerId) return;
    if(!trace.bouge){ if(Math.hypot(e.clientX - trace.x0, e.clientY - trace.y0) < 8) return; trace.bouge = true; fiche(null);
      if(outil === 'gomme' || (!trace.type && !P.accroche(G, trace.brut[0][0], trace.brut[0][1], ra()))){ const t = outil !== 'gomme'; trace = null; if(libreCam || outil === 'gomme') glisser = true; else if(t) info(RAISONS.depart, null, 2); return; } }
    trace.y = e.clientY;
    const l = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    for(const c of l && l.length ? l : [e]) trace.brut.push(mondeDe(c.clientX, c.clientY));
    calculer();
  });
  // le doigt suit les pointillés du conseil, d'un bout à l'autre : la piste sera exactement le modèle
  function aimant(b){
    if(!avis || avis.c.k !== 'piste') return null; const M = avis.c.A.pts, r = clamp(30 / cam.z, 20, 60), pres = (a, m) => Math.hypot(a[0] - m[0], a[1] - m[1]) < r * 1.3; let q = b; if(pres(b[0], M[M.length - 1]) && pres(b[b.length - 1], M[0])) q = b.slice().reverse(); if(!pres(q[0], M[0]) || !pres(q[q.length - 1], M[M.length - 1])) return null;
    const loin = (P1, P2) => { let k = 0; for(const a of P1){ let d = 1e9; for(let i = 1; i < P2.length; i++){ const u = P2[i - 1], v = P2[i], x = v[0] - u[0], y = v[1] - u[1], t = clamp(((a[0] - u[0]) * x + (a[1] - u[1]) * y) / (x * x + y * y || 1), 0, 1); d = Math.min(d, Math.hypot(u[0] + x * t - a[0], u[1] + y * t - a[1])); } k = Math.max(k, d); } return k; };
    if(loin(M.filter((_, i) => i % 3 === 0), q) > r || loin(q.filter((_, i) => i % 3 === 0), M) > r) return null; const A = P.analyser(G, M.map(v => v.slice()), 9); return A.ok ? A : null;
  }
  function calculer(){
    const b = trace.brut;
    if(trace.type) trace.A = P.analyserRem(G, trace.type, b[0], b[b.length - 1], ra());
    else { let A = P.analyser(G, b, ra()); if(!A.ok && (A.raison === 'monte' || A.raison === 'court')){ const B = P.analyser(G, b.slice().reverse(), ra()); if(B.ok) A = B; } trace.A = aimant(b) || A; }   // tracée vers le haut : on la retourne
    dire(trace.A, trace.type);
  }
  function leve(e){
    if(!doigts.has(e.pointerId)) return; doigts.delete(e.pointerId); if(pince){ if(doigts.size < 2) pince = null; trace = null; return; } if(glisser){ glisser = null; return; }
    if(!G || !trace || trace.id !== e.pointerId) return; const t = trace; trace = null; profil(null);
    if(e.type === 'pointercancel'){ info(''); return; }
    if(!t.bouge){ const d = dehors.find(a => Math.hypot(a.x - t.x0, a.y - t.y0) < 28), n = d && G.noeuds[d.n]; if(n) but = { de:{ ...cam }, a:{ x:n.x, y:n.y, z:cam.z }, t:0 }; else toucher(t.brut[0]); return; }
    const A = t.A; if(!A){ info(''); return; }
    if(!A.ok){ sons.non(); if(t.type) dire(A, t.type); info(t.type ? $('info').textContent : RAISONS[A.raison] || 'Impossible ici', V.T.alerte, 2.4); return; }
    if(t.type){ const q = P.poser(G, A); if(q){ sons.pose(); info(q.nom, null, 2.2, P.gratuit(G) ? '' : q.prix ? `−${eur(q.prix)}` : 'offerte'); outil = 'piste'; } }
    else { const p = P.ouvrir(G, A); if(p){ sons.piste(p.coul); info(p.nom, V.T.pistes[p.coul], 2.4, `piste ${P.COULEURS[p.coul].n} · ${dist(p.L)}${P.gratuit(G) ? '' : p.prix ? ` · −${eur(p.prix)}` : ' · offerte'}`); } else { sons.non(); info('Impossible ici', V.T.alerte, 2); } }
    suiteConseil(); sauver(); coachSuivre();
  }
  cv.addEventListener('pointerup', leve); cv.addEventListener('pointercancel', leve); cv.addEventListener('contextmenu', e => e.preventDefault());
  const borner = () => { cam.x = clamp(cam.x, 0, G._M.W); cam.y = clamp(cam.y, 0, G._M.H); };
  function zoomer(z, cx, cy, m = mondeDe(cx, cy)){ const c = cadrage(); but = null; cam.z = clamp(z, c.z * .8, 2.6); cam.x = m[0] - (cx - W / 2) / cam.z; cam.y = m[1] - (cy - H / 2) / cam.z; borner(); libreCam = Math.abs(cam.z / c.z - 1) > .04; $('bCadre').hidden = !libreCam; }
  cv.addEventListener('wheel', e => { if(!G) return; e.preventDefault(); zoomer(cam.z * Math.exp(-e.deltaY * .0014), e.clientX, e.clientY); }, { passive:false });
  $('bCadre').onclick = () => cadrer();
  function toucher(m){
    const n = P.surNoeud(G, m[0], m[1], ra() * .8), p = P.surPiste(G, m[0], m[1], ra() * .7), q = P.surRemontee(G, m[0], m[1], ra() * .7);
    if(outil === 'gomme'){ if(q && (!p || q.d <= p.d)) effacer({ q:q.q.id }); else if(p) effacer({ p:p.p.id }); else info('Touche une piste ou une remontée', null, 1.6); return; }
    const gare = n && n.n.lieu === null && (n.d < 13 / cam.z || n.n.att.length > 3) && (n.n.att.length || G.rem.some(z => !z.fan && (z.a === n.n.id || z.b === n.n.id)));
    if(n && (n.n.lieu !== null || gare)) fiche({ n:n.n.id }); else if(q && (!p || q.d <= p.d)) fiche({ q:q.q.id }); else if(p) fiche({ p:p.p.id }); else fiche(null);
  }
  function effacer(s){ const r = s.p ? P.effacerPiste(G, s.p) : P.effacerRemontee(G, s.q); sons.efface(); fiche(null); info(s.p ? 'Piste effacée' : 'Remontée enlevée', null, 2, P.gratuit(G) ? '' : '+' + eur(r)); suiteConseil(); sauver(); }

  /* ---------- La fiche d'une piste, d'une remontée, d'un lieu, ou les comptes ---------- */
  let ficheHtml = '';
  function fiche(s, suite){
    sel = s; const e = $('fiche'); if(!s || !G){ e.hidden = true; ficheHtml = ''; return; } let h = '', dessin = null;
    const tete = (pic, titre, txt) => `<div class="ligne">${pic}<div><h3>${titre}</h3><p>${txt}</p></div><button class="x" data-ferme="1" aria-label="Fermer">✕</button></div>`, achat = (cle, nom, d, prix) => `<button data-achat="${cle}" ${prix > G.argent ? 'disabled' : ''}>${nom}<small>${d}${P.gratuit(G) ? '' : prix ? ' · ' + eur(prix) : ' · offert'}</small></button>`, max = nom => `<button disabled>${nom}<small>au maximum</small></button>`;
    if(s.p){ const p = G.pistes.find(q => q.id === s.p && !q.fan); if(!p) return fiche(null); dessin = p;
      h = tete(`<span class="pic" style="background:${V.T.pistes[p.coul]}">${ICO.piste}</span>`, p.nom, `Piste ${P.COULEURS[p.coul].n}${p.l ? ` · ${P.LARGEURS[p.l].n}` : ''} · ${dist(p.L)} · pente ${Math.floor(p.pente * 100)} % · ${fmt(p.z0)} m → ${fmt(p.z1)} m`) + `<canvas></canvas>` + jauge(p._n || 0, P.placesPiste(p), 'skieurs sur la piste') + `<div class="act">${(a => a ? achat('largeur', a.n === 'large' ? 'Élargir la piste' : 'En faire un boulevard', `${a.de} → ${a.a} skieurs`, a.prix) : max('Largeur'))(P.elargissement(G, p))}<button class="sup" data-sup="1">Effacer<small>${P.gratuit(G) ? '&nbsp;' : '+' + eur(p.prix)}</small></button></div>`; }
    else if(s.q){ const q = G.rem.find(r => r.id === s.q && !r.fan); if(!q) return fiche(null); const T = P.REM[q.type], a = P.amelioration(G, q, 'places'), b = P.amelioration(G, q, 'vitesse');
      h = tete(`<span class="pic" style="background:var(--encre);color:var(--papier)">${ICO[q.type]}</span>`, q.nom, `${P.placesDe(q)} place${P.placesDe(q) > 1 ? 's' : ''} · ${km(q.L)} · +${fmt(q.dz)} m · ${plur(q.tot, 'passager')}${T.descend ? ' · monte et descend' : ''}`)
        + `<div class="act">${a ? achat('places', 'Plus de places', `${a.de} → ${a.a}`, a.prix) : max('Places')}${b ? achat('vitesse', 'Plus vite', `+${Math.round((b.a / b.de - 1) * 100)} %`, b.prix) : max('Vitesse')}<button class="sup" data-sup="1">Enlever<small>${P.gratuit(G) ? '&nbsp;' : '+' + eur(Math.round(q.prix * .08) * 10)}</small></button></div>`; }
    else if(s.n){ const n = G.noeuds[s.n]; if(!n) return fiche(null); h = ficheLieu(n, tete, achat, max); }
    else if(P.gratuit(G)) h = tete(`<span class="pic" style="background:var(--acc);font-size:1.4rem">🏖️</span>`, 'Bac à sable', 'Tout est gratuit, et rien ne ferme. À toi de régler la montagne.') + `<div class="regle"><span>Clients</span>${[[.5, 'Peu'], [1, 'Normal'], [2, 'Beaucoup'], [3.5, 'La folie']].map(a => `<button data-aff="${a[0]}" class="${(G.aff || 1) === a[0] ? 'on' : ''}">${a[1]}</button>`).join('')}</div><div class="act"><button data-lieu="1">Un lieu de plus<small>quelque part sur la montagne</small></button>${G.tout || P.etendue(G) >= 1 ? '' : '<button data-tout="1">Toute la montagne<small>la découvrir tout de suite</small></button>'}</div>`;
    else { const d = G.hist[G.hist.length - 1], ent = P.entretien(G), sal = P.salaires(G), net = b => b.rec - b.ent - (b.sal || 0), l = G.hist.slice(-10).map(net), m = Math.max(1, ...l.map(Math.abs));
      h = tete(`<span class="pic" style="background:#1B8E50;font-weight:800;font-size:1.3rem">€</span>`, 'Budget', `${eur(G.argent)} en caisse`) + `<div class="comptes"><span>Clients, cette semaine</span><b>+${eur(G.bil.rec)}</b><span>Constructions et améliorations</span><b>${G.bil.dep > 0 ? '−' : G.bil.dep < 0 ? '+' : ''}${eur(Math.abs(G.bil.dep))}</b><span>Entretien à payer lundi</span><b>−${eur(ent)}</b>${sal ? `<span>Salaires à payer lundi (${P.salaireClient(G).toFixed(1).replace('.', ',')} € par client)</span><b>−${eur(sal)}</b>` : ''}${d ? `<span class="tot">Semaine ${d.s} : gagné, entretien${d.sal ? ' et salaires payés' : ' payé'}</span><b class="tot">${net(d) < 0 ? '−' : '+'}${eur(Math.abs(net(d)))}</b>` : ''}</div>${l.length > 1 ? `<div class="barres">${l.map(v => `<i class="${v < 0 ? 'neg' : ''}" style="height:${Math.max(4, Math.abs(v) / m * 100)}%"></i>`).join('')}</div>` : ''}`; }
    h = typo(h); if(suite && h === ficheHtml && !e.hidden) return; ficheHtml = h; e.innerHTML = h; e.hidden = false; if(dessin) toile(e.querySelector('canvas'), (x, w, hh) => D.profil(x, w, hh, dessin, G._M, V.T));
  }
  const jauge = (k, c, txt) => `<div class="jauge"><i class="${k >= c ? 'plein' : k > c * .7 ? 'charge' : ''}" style="width:${Math.min(100, k / c * 100)}%"></i><span>${fmt(k)} / ${fmt(c)} ${txt}</span></div>`;
  // la fiche d'un lieu, d'un village ou d'une gare
  function ficheLieu(n, tete, achat, max){
    const c = P.capacite(G, n), a = P.agrandissement(n), blo = G._nav ? n.att.filter(k => !P.suivant(G, k, n.id)).length : 0, plus = a ? a.cap - P.tailles(n)[n.na || 0].cap : 0, pic = n.lieu === null ? `<span class="pic" style="background:var(--encre);color:var(--papier)">${ICO.telesiege}</span>` : picForme(n.lieu), nom = P.nomDe(G, n);
    if(n.ferme){ const V = P.ouverts(G).filter(v => v.lieu === 0).map(v => v.id), E = G._arcs || [], va = P.portee(E, V).has(n.id), rev = P.portee(E, V, 3, true).has(n.id);
      return tete(pic, `${nom} · ${fmt(n.z)} m`, 'Fermé : il ouvre dès qu\'on peut y aller du village et en revenir.') + `<div class="faire"><span class="${va ? 'oui' : ''}">${va ? '✓' : '1'} Un chemin pour y aller</span><span class="${rev ? 'oui' : ''}">${rev ? '✓' : '2'} Un chemin pour redescendre</span></div>${P.gratuit(G) ? '' : `<p>À l'ouverture : <b>+${eur(P.primeDe(G, n))}</b>. Ensuite, chaque client paie <b>${eur(P.prixDe(G, n))}</b>. Plus un restaurant est haut, plus il rapporte.</p>`}<div class="act"><button data-relier="${n.id}">💡 Montre-moi comment<small>un modèle en pointillés</small></button></div>`; }
    const attente = blo ? `<p class="non">${blo} sans chemin à ${blo > 1 ? 'leur' : 'son'} niveau (entouré${blo > 1 ? 's' : ''} de pointillés)</p>` : '';
    if(n.lieu === 0){ const T = P.VILLAGE, k = n.na || 0;
      return tete(pic, `${nom} · ${fmt(n.z)} m`, `Un client qui arrive ici dépense ${eur(P.prixDe(G, n))}.`) + `<div class="tailles">${T.map((t, i) => `<span class="${i === k ? 'on' : i < k ? 'fait' : ''}">${t.n}<small>${t.cap} places</small></span>`).join('')}</div>` + jauge(n.att.length, c, 'en attente') + attente + `<div class="act">${a ? achat('accueil', `Passer à « ${a.n} »`, `+${plus} places, +${a.plus - T[k].plus} € par client`, a.prix) : max('Village')}</div>`; }
    return tete(pic, `${nom} · ${fmt(n.z)} m`, n.lieu === null ? 'Les skieurs y attendent leur remontée.' : `Un client qui arrive ici paie ${eur(P.prixDe(G, n))}.`) + jauge(n.att.length, c, 'en attente') + attente + `<div class="act">${a ? achat('accueil', n.lieu === null ? 'Agrandir la gare' : 'Agrandir l\'accueil', `${c} → ${c + plus} places`, a.prix) : max('Accueil')}</div>`;
  }
  $('fiche').onclick = e => { const b = e.target.closest('button'); if(!b || !sel) return; audio(); if(b.dataset.sup) effacer(sel); else if(b.dataset.ferme) fiche(null); else if(b.dataset.relier) conseiller(P.conseil(G, +b.dataset.relier)); else if(b.dataset.aff){ G.aff = +b.dataset.aff; sons.carte(); fiche(sel); sauver(); } else if(b.dataset.tout){ G.tout = true; sons.semaine(); fiche(null); cadrer(); sauver(); } else if(b.dataset.lieu){ if(P.nouveauLieu(G) || P.nouveauLieu(G)) sons.lieu(); else { sons.non(); info('Il n\'y a plus de place', null, 2); } }
    else if(b.dataset.achat){ const k = b.dataset.achat, ok = k === 'accueil' ? P.agrandir(G, sel.n) : k === 'largeur' ? P.elargir(G, sel.p) : P.ameliorer(G, sel.q, k); if(ok){ sons.achat(); info(k === 'places' ? 'Plus de places' : k === 'vitesse' ? 'Plus rapide' : k === 'largeur' ? 'Piste élargie' : G.noeuds[sel.n].lieu === 0 ? `Le village devient « ${P.nomDe(G, G.noeuds[sel.n])} »` : 'Accueil agrandi', '#1B8E50', 1.8); fiche(sel); suiteConseil(); sauver(); } else sons.non(); } };
  $('bCaisse').onclick = () => { if(!G || G.fin) return; fiche(sel && sel.caisse ? null : { caisse:1 }); };

  /* ---------- Le conseil : que faire maintenant ? Un modèle en pointillés pour une piste ou une remontée ; un bouton pour le reste ---------- */
  const PLURIEL = ['verts', 'bleus', 'rouges', 'noirs'], ART = ['une piste verte', 'une piste bleue', 'une piste rouge', 'une piste noire'];
  const leNom = n => n.lieu === null ? 'la gare' : n.lieu === 0 ? (x => (/station/.test(x) ? 'la ' : 'le ') + x)(P.nomDe(G, n).toLowerCase()) : ['', 'le point de vue', 'le restaurant', 'le snowpark', 'l\'igloo', 'le refuge', 'la luge'][n.lieu];
  const du = n => leNom(n).replace(/^le /, 'du ').replace(/^la /, 'de la ').replace(/^l'/, 'de l\''), jusque = n => 'jusqu\'' + leNom(n).replace(/^le /, 'au ').replace(/^la /, 'à la ').replace(/^l'/, 'à l\'');
  function texteConseil(c){
    const N = i => G.noeuds[i], p = c.pour || {}, prix = P.gratuit(G) ? '' : c.prix ? ` (${eur(c.prix)})` : ' (offert)'; let h = '', t = '';
    if(c.k === 'rien') return { h:'Tout roule !', t:P.gratuit(G) ? 'Tout le monde a un chemin. Tu peux ajouter un lieu dans les réglages.' : 'Tout le monde a un chemin. Garde de l\'argent pour le prochain lieu.' };
    if(p.t === 'lien'){ h = p.nb ? `${plur(p.nb, 'skieur')} sans chemin` : `Un chemin vers ${['le village', 'un point de vue', 'un restaurant', 'le snowpark', 'l\'igloo', 'le refuge', 'la luge'][p.f]}`; t = p.nb ? `Au départ ${du(N(p.n))}, pour aller ${['au village', 'au point de vue', 'au restaurant', 'au snowpark', 'à l\'igloo', 'au refuge', 'à la luge'][p.f]}. ` : `Il manque pour les clients ${du(N(p.n))}${p.niveau >= 0 && c.k === 'piste' && c.niveau < 3 ? ` (surtout les ${PLURIEL[c.niveau]})` : ''}. `; }
    else if(p.t === 'resto'){ h = `Ouvre le ${P.nomDe(G, N(p.n)).toLowerCase().replace('table', 'restaurant')}`; t = `Il est à ${fmt(N(p.n).z)} m et rapporte ${eur(P.prixDe(G, N(p.n)))} par client. `; }
    else if(p.t === 'acces'){ h = `Personne ne peut aller ${jusque(N(p.n)).replace('jusqu\'', '')}`; t = 'Relié, il attirera une partie des clients, et les files seront plus courtes ailleurs. '; }
    else if(p.t === 'file') h = `Ça bouchonne : ${plur(p.nb, 'skieur')} attend${p.nb > 1 ? 'ent' : ''}`;
    else if(p.t === 'place') h = `${leNom(N(p.n)).replace(/^./, x => x.toUpperCase())} est presque plein`.replace(/^(La .*) plein$/, '$1 pleine');
    else h = 'Rien ne presse : tu peux prévoir';
    if(c.k === 'piste'){ const lac = c.A.L > Math.hypot(N(c.a).x - N(c.b).x, N(c.a).y - N(c.b).y) * 1.18; t += `Trace <b style="color:${V.T.pistes[c.coul]}">${ART[c.coul]}</b> de ${dist(c.A.L)}${prix}, ${du(N(c.a))} ${jusque(N(c.b))}${lac ? ', avec des lacets pour adoucir la pente' : ''}. Suis les pointillés.`; }
    else if(c.k === 'remontee'){ const a = N(c.a), b = N(c.b); t += `Pose <b>${{ telesiege:'un télésiège', teleski:'un téléski', telecabine:'une télécabine', telepherique:'un téléphérique' }[c.type]}</b>${prix} ${du(a)} ${jusque(b)}. Suis les pointillés.`; }
    else if(c.k === 'ameliorer'){ const q = G.rem.find(z => z.id === c.q); t = `${q.nom} : ${c.quoi === 'places' ? 'des sièges ou des cabines plus grands' : 'une vitesse plus grande'} feraient avancer la file.`; }
    else if(c.k === 'elargir'){ const q = G.pistes.find(z => z.id === c.p), a = P.elargissement(G, q); t = `La piste « ${q.nom} » est pleine : on attend en haut. Plus large, elle passe de ${a.de} à ${a.a} skieurs.`; }
    else { const n = N(c.n), a = P.agrandissement(n); t = n.lieu === 0 ? `Il peut devenir « ${a.n} » : ${a.cap - P.tailles(n)[n.na || 0].cap} places de plus, et des clients qui dépensent plus.` : `Un accueil plus grand : ${a.cap - P.tailles(n)[n.na || 0].cap} places de plus pour attendre.`; }
    if(c.manque) t += ` <b>Il te manque ${eur(Math.ceil(c.manque))}.</b>`;
    return { h, t, b:c.manque ? '' : c.k === 'ameliorer' ? `${c.quoi === 'places' ? 'Plus de places' : 'Plus vite'} · ${eur(c.prix)}` : c.k === 'elargir' ? `Élargir · ${eur(c.prix)}` : c.k === 'agrandir' ? `Agrandir · ${eur(c.prix)}` : '' };
  }
  function conseiller(c){
    const e = $('conseil'); $('bConseil').classList.remove('appel'); if(!c || !G){ if(!e.hidden){ e.hidden = true; marges = null; } avis = null; return; }
    const x = texteConseil(c); avis = { c, cle:cleConseil(c) }; fiche(null); $('coach').hidden = true; e.innerHTML = typo(`<div><h3>💡 ${x.h}</h3><button class="x" data-ferme="1" aria-label="Fermer">✕</button></div><p>${x.t}</p>${x.b ? `<button class="ok" data-faire="1">${P.gratuit(G) ? x.b.split(' · ')[0] : x.b}</button>` : ''}`); e.hidden = false; marges = null;
    if(c.k === 'piste') choisirOutil('piste', false); else if(c.k === 'remontee' && !c.manque) choisirOutil(c.type, false);
  }
  const cleConseil = c => [c.k, c.a, c.b, c.q, c.p, c.n, c.niveau].join('/');
  const demander = () => { if(!G || G.fin) return; audio(); if(avis){ conseiller(null); return; } sons.idee(); conseiller(P.conseil(G)); };
  // après une construction : le conseil est-il suivi ? Sinon il reste là, remis à jour
  function suiteConseil(){ if(!avis) return; const p = avis.c.pour, c = P.conseil(G, p && p.t === 'resto' ? p.n : 0); if(c.k !== 'rien' && (cleConseil(c) === avis.cle || (p && p.t === 'resto'))) conseiller(c); else { conseiller(null); if(G._ev && !G._ev.some(e => e.k === 'ouvre')) $('bConseil').classList.add('bravo'), setTimeout(() => $('bConseil').classList.remove('bravo'), 900); } }
  $('bConseil').innerHTML = ICO.conseil; $('bConseil').onclick = demander;
  $('conseil').onclick = e => { const b = e.target.closest('button'); if(!b || !avis) return; if(b.dataset.ferme){ conseiller(null); return; }
    const c = avis.c, ok = c.k === 'ameliorer' ? P.ameliorer(G, c.q, c.quoi) : c.k === 'elargir' ? P.elargir(G, c.p) : c.k === 'agrandir' ? P.agrandir(G, c.n) : false; if(ok){ sons.achat(); conseiller(null); info('C\'est fait', '#1B8E50', 1.6, P.gratuit(G) ? '' : `−${eur(c.prix)}`); sauver(); } else { sons.non(); conseiller(P.conseil(G)); } };


  /* ---------- Le lundi : les comptes de la semaine, et un bonus à choisir ---------- */
  function semaine(b){ sons.semaine(); if(!trace && !G.choix) info('Semaine ' + G.semaine, '#1B8E50', 3); sauver(); }
  const BICO = { village:'🏘️', place:'🪑', large:'↔️', subvention:'💶', remontee:'🚡', pistes:'⛷️', ent:'🔧', vip:'🎒', terrasse:'☀️', moniteurs:'🎿', calme:'🌨️', dameuses:'🚜', mecanos:'⚙️' }, FAMILLE = ['De la place', 'De l\'argent', 'Du confort'];
  function lundi(){
    const d = G.hist[G.hist.length - 1] || { rec:0, dep:0, ent:0 }; fiche(null); conseiller(null); bonusVu = null;
    $('oTitre').textContent = 'Semaine ' + G.semaine; $('oTete').textContent = 'Choisis un bonus pour la semaine.';
    $('oComptes').innerHTML = `<div class="plus">+${eur(d.rec)}<small>${plur(d.n || 0, 'client')}</small></div><div class="moins">−${eur(d.ent + (d.sal || 0))}<small>entretien${d.sal ? ' et salaires' : ''}</small></div><div class="${G.argent < 0 ? 'moins' : ''}">${eur(G.argent)}<small>en caisse</small></div>`;
    $('oCartes').innerHTML = G.choix.map(k => { const b = P.BONUS[k]; return `<button data-b="${k}"><span>${BICO[k] || '🎁'}</span><div><em>${FAMILLE[b.f]}</em><b>${b.n}</b><small>${typo(b.d(G))}</small></div></button>`; }).join(''); $('bBonus').disabled = true; $('bBonus').textContent = 'Choisis une carte'; $('eBonus').hidden = false; $('eBonus').scrollTop = 0;
  }
  $('oCartes').onclick = e => { const b = e.target.closest('[data-b]'); if(!b) return; audio(); bonusVu = b.dataset.b; sons.carte(); document.querySelectorAll('#oCartes button').forEach(x => x.classList.toggle('on', x === b)); $('bBonus').disabled = false; $('bBonus').textContent = 'Prendre ce bonus'; };
  $('bBonus').onclick = () => { if(!G || !bonusVu) return; const k = bonusVu; if(P.choisir(G, k)){ sons.bonus(); $('eBonus').hidden = true; info(P.BONUS[k].n, '#1B8E50', 2.6); avant = performance.now(); sauver(); } };

  /* ---------- Lancer, reprendre, finir ---------- */
  // les records : ceux d'avant la version 260 (autres montagnes, autres règles) ne se comparent plus, mais ils gardent les stations ouvertes
  function records(){ const r = lire('pistes-records', null) || {}; if(r.regle === 3) return r; const v = Math.max(0, ...Object.values(r.cartes || {}).map(c => c.score || 0)); return { regle:3, cartes:{}, parties:r.parties || 0, total:r.total || 0, montes:r.montes || 0, acquis:Math.max(v, r.acquis || 0, r.defiMeilleur || 0) }; }
  const meilleur = () => { const r = records(); return Math.max(0, r.acquis || 0, ...Object.values(r.cartes || {}).map(c => c.score || 0)); };
  const ouverte = c => !c.besoin || meilleur() >= c.besoin;
  function commencer(partie){
    G = partie; V.cle = ''; window.scrollTo(0, 0); for(const id of ['eMenu', 'eAide', 'ePause', 'eFin', 'eBonus', 'profil', 'conseil']) $(id).hidden = true;
    $('hud').hidden = $('outils').hidden = $('bConseil').hidden = false; avis = null; $('bConseil').className = 'rond idee'; document.documentElement.style.setProperty('--kb-bas', '96px'); document.documentElement.classList.add('enjeu'); vitesse = 0; vitAvant = 1; outil = 'piste'; sel = trace = null; effets = []; vuNeuf = {}; dernier = {}; image = prepare = null; but = null; doigts.clear(); pince = glisser = null; info(''); fiche(null); $('coach').hidden = true; $('coach').dataset.i = '';
    const vu = lire('pistes-tuto', 0); coach = vu === 3 || G.t > 1 ? 0 : vu === 2 ? 4 : 1; if(coach && P.gratuit(G)) coach = 0; taille(); if(coach) coachSuivre(); cadrer(true);
    if(!coach) info(G.t > 1 ? 'Partie reprise : appuie sur ▶' : P.gratuit(G) ? 'Tout est gratuit : amuse-toi, puis ▶' : 'Construis, puis appuie sur ▶', null, 3);
  }
  function lancer(id, m = mode){ audio(); commencer(P.nouvelle(id, { mode:id === 'defi' ? 'defi' : m, jour:jourJ(), paysage:innerWidth > innerHeight, dessus:dessus && id !== 'defi' })); sauver(); }
  function sauver(){ if(!G) return; if(G.fin){ try{ localStorage.removeItem('pistes-partie'); }catch(e){} return; } if(G.t < .5 && !G.rem.length && !G.pistes.length) return; ecrire('pistes-partie', P.enregistrable(G)); }
  function finVue(dt){ const av = finT; finT += dt; if(av < 2.2 && finT >= 2.2) finir(); }
  function finir(){
    const r = records(), c = P.carteDe(G); r.cartes = r.cartes || {}; r.parties = (r.parties || 0) + 1; r.total = (r.total || 0) + G.score; r.montes = (r.montes || 0) + G.st.montes; r.semaineMax = Math.max(r.semaineMax || 0, G.semaine);
    let av = 0; if(G.mode === 'defi'){ r.defis = r.defis || {}; av = r.defis[G.jour] || 0; r.defis[G.jour] = Math.max(av, G.score); const l = Object.keys(r.defis).sort(); while(l.length > 40) delete r.defis[l.shift()]; r.defiMeilleur = Math.max(r.defiMeilleur || 0, G.score); }
    else if(G.mode === 'normal' && P.ANCIENNES.some(q => q.id === c.id)){ av = Infinity; r.acquis = Math.max(r.acquis || 0, G.score); }
    else if(G.mode === 'normal'){ const e = r.cartes[c.id] || (r.cartes[c.id] = { score:0, semaine:0 }); av = e.score; e.score = Math.max(e.score, G.score); e.semaine = Math.max(e.semaine, G.semaine); }
    const avantBest = meilleur(); ecrire('pistes-records', r); sauver();
    const neuves = P.CARTES.filter(q => q.besoin && avantBest < q.besoin && meilleur() >= q.besoin), n = G.fin && G.noeuds[G.fin.n];
    $('fTitre').textContent = 'Station saturée'; $('fCause').textContent = n ? `Trop de monde a attendu trop longtemps ${ou(n)}.` : ''; $('fScore').textContent = fmt(G.score);
    $('fRecord').innerHTML = `${G.score === 1 ? 'client servi' : 'clients servis'} · ${G.score > av ? '<b>nouveau record !</b>' : isFinite(av) ? 'record : ' + fmt(av) : 'partie d\'avant les nouvelles règles'}${neuves.length ? `<br><b>${neuves.length > 1 ? 'Nouvelles stations ouvertes' : 'Nouvelle station ouverte'} : ${neuves.map(q => q.n).join(', ')}</b>` : ''}`;
    $('fStats').innerHTML = `<div>${G.semaine}<small>${G.semaine > 1 ? 'semaines' : 'semaine'}</small></div><div>${km(P.kmUtilises(G))}<small>de pistes</small></div><div>${G.rem.filter(q => !q.fan).length}<small>remontées</small></div><div style="grid-column:1 / -1">${eur(G.st.gagne)}<small>gagnés avec les clients</small></div>`;
    $('eFin').hidden = false;
  }
  function pause(){ if(!G || G.fin || !$('eMenu').hidden || !$('eBonus').hidden) return; if(vitesse) vitAvant = vitesse; vitesse = 0; trace = null; sauver(); $('ePause').hidden = false; }
  function reprendre(){ $('ePause').hidden = true; vitesse = coach ? 0 : vitAvant; avant = performance.now(); }
  function vit(v){ if(!G || G.fin) return; audio(); vitesse = v; if(v) vitAvant = v; compteurs(); }
  $('temps').onclick = e => { const b = e.target.closest('[data-v]'); if(b) vit(+b.dataset.v); };
  $('outils').onclick = e => { const b = e.target.closest('[data-o]'); if(b && G && !G.fin){ audio(); choisirOutil(b.dataset.o); } };
  $('bPause').onclick = pause; $('bReprendre').onclick = reprendre; $('bQuitter').onclick = menu; $('bMenu').onclick = menu;
  const refaire = () => { const c = G; if(P.ANCIENNES.some(q => q.id === c.carte)) menu(); else lancer(c.carte, c.mode); }; $('bRecommencer').onclick = refaire; $('bRejouer').onclick = refaire;
  let aideDe = 'eMenu'; const aide = de => { aideDe = de; remplirAide(); $(de).hidden = true; $('eAide').hidden = false; $('eAide').scrollTop = 0; }; $('bAide').onclick = () => aide('eMenu'); $('bAide2').onclick = () => aide('ePause'); $('bAideRetour').onclick = () => { $('eAide').hidden = true; $(aideDe).hidden = false; };
  $('bSon').onclick = () => { son = !son; ecrire('pistes-son', son); $('bSon').textContent = son ? '🔊' : '🔇'; if(son) audio(); };
  $('bTheme').onclick = () => { theme = theme === 'jour' ? 'nuit' : 'jour'; ecrire('pistes-theme', JSON.stringify(theme)); habiller(); menu(); };
  function habiller(){ document.documentElement.dataset.theme = theme; V.T = D.THEMES[theme]; image = prepare = null; $('bTheme').textContent = theme === 'jour' ? '☀️' : '🌙'; }

  /* ---------- Le menu ---------- */
  function vignette(c, toile){ const M = C.monde(c, true, false, dessus && mode !== 'defi', true), w = 240, h = 160, x = toile.getContext('2d'); toile.width = w * 2; toile.height = h * 2; x.setTransform(2, 0, 0, 2, 0, 0); D.fond(x, M, { x:M.W / 2, y:M.H / 2, z:Math.max(w / M.W, h / M.H) }, w, h, V.T, 3, false); }
  // la partie en cours ; une partie d'avant la version 252 n'a plus la même montagne : on l'oublie
  function sauvee(){ const S = lire('pistes-partie', null); if(S && S.v >= 2 && S.noeuds && !(S.mode === 'defi' && S.v < 4)) return S; if(S) try{ localStorage.removeItem('pistes-partie'); }catch(e){} return null; }
  function menu(){
    sauver(); G = null; for(const id of ['eAide', 'ePause', 'eFin', 'fiche', 'coach', 'info', 'profil', 'bCadre', 'hud', 'outils', 'eBonus', 'conseil', 'bConseil']) $(id).hidden = true; avis = null; $('eMenu').hidden = false; document.documentElement.style.removeProperty('--kb-bas'); document.documentElement.classList.remove('enjeu'); $('bSon').textContent = son ? '🔊' : '🔇';
    const r = records(), S = sauvee(); let rep = '';
    if(S){ const c = S.mode === 'defi' ? { n:'Défi du ' + S.jour.split('-').reverse().slice(0, 2).join('/') } : [...P.CARTES, ...P.ANCIENNES].find(q => q.id === S.carte) || {}; rep = `<button class="reprise" id="bReprise"><svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg><span>Reprendre : ${c.n}<small>Semaine ${S.semaine} · ${plur(S.score, 'client')}${S.mode === 'zen' ? ' · détente' : S.mode === 'sable' ? ' · bac à sable' : ''}${S.dessus ? ' · vue de dessus' : ''}${S.grand ? '' : ' · ancienne montagne, plus petite'}</small></span></button>`; }
    $('zReprise').innerHTML = rep; if(rep) $('bReprise').onclick = () => { audio(); try{ commencer(P.restaurer(S)); }catch(e){ console.error(e); try{ localStorage.removeItem('pistes-partie'); }catch(x){} menu(); } };
    $('lModes').innerHTML = [['normal', 'Carrière', 'Gère ton budget. Trop de monde trop longtemps : la station ferme.'], ['sable', 'Bac à sable', 'Tout est gratuit, on ne peut pas perdre. Pas de record.'], ['defi', 'Défi du jour', 'La même montagne pour tout le monde, aujourd\'hui seulement.']].map(m => `<button data-m="${m[0]}" class="${mode === m[0] ? 'on' : ''}">${m[1]}<small>${m[2]}</small></button>`).join('');
    lister();
  }
  $('lVue').onclick = e => { const b = e.target.closest('[data-vue]'); if(!b || (b.dataset.vue === 'dessus') === dessus) return; dessus = b.dataset.vue === 'dessus'; ecrire('pistes-vue', JSON.stringify(dessus ? 'dessus' : 'face')); lister(); };
  const points = n => `<span class="diff" aria-label="Difficulté ${n} sur 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  let listage = 0;
  function lister(){
    $('cVue').hidden = mode === 'defi'; document.querySelectorAll('#lVue button').forEach(b => b.classList.toggle('on', (b.dataset.vue === 'dessus') === dessus));
    const r = records(), best = meilleur(), l = mode === 'defi' ? [C.carteDefi(jourJ())] : P.CARTES, jeton = ++listage;
    const carte = c => { const i = l.indexOf(c), o = mode !== 'normal' || ouverte(c), e = mode === 'defi' ? { score:(r.defis || {})[jourJ()] || 0 } : mode === 'normal' ? (r.cartes || {})[c.id] : null; return `<button class="mont ${o ? '' : 'ferme'}" data-c="${c.id}"><canvas data-i="${i}"></canvas>${mode === 'defi' ? '<span class="enc">Aujourd\'hui</span>' : ''}<div><b>${c.n}</b><small class="alt">${fmt(c.bas)} → ${fmt(c.haut)} m ${points(c.niv)}</small><small>${o ? c.d : `S'ouvre avec ${fmt(c.besoin)} clients en une partie (ton record : ${fmt(best)}).`}</small>${e && e.score ? `<em>Record : ${plur(e.score, 'client')}</em>` : ''}</div></button>`; };
    $('lMonts').innerHTML = mode === 'defi' ? `<div class="carte"><h2>La montagne du jour</h2><div class="monts seule">${carte(l[0])}</div></div>` : ['Pyrénées', 'Alpes'].map(m => `<div class="carte"><h2>${m}</h2><div class="monts">${l.filter(c => c.massif === m).map(carte).join('')}</div></div>`).join('');
    const toiles = [...$('lMonts').querySelectorAll('canvas')]; let i = 0; (function suite(){ if(jeton === listage && i < toiles.length && toiles[i].isConnected){ vignette(l[+toiles[i].dataset.i], toiles[i]); i++; setTimeout(suite, 0); } })();
  }
  $('lModes').onclick = e => { const b = e.target.closest('[data-m]'); if(!b) return; mode = b.dataset.m; ecrire('pistes-mode', JSON.stringify(mode)); document.querySelectorAll('#lModes button').forEach(x => x.classList.toggle('on', x.dataset.m === mode)); lister(); };
  $('lMonts').onclick = e => { const b = e.target.closest('[data-c]'); if(!b) return; const c = P.CARTES.find(q => q.id === b.dataset.c), S = sauvee(); if(c && mode === 'normal' && !ouverte(c)) return;
    if(S && S.semaine > 1 && !confirm(`Tu as une partie en cours (semaine ${S.semaine}, ${plur(S.score, 'client')}). En commencer une nouvelle l'effacera.`)) return; lancer(b.dataset.c); };
  function remplirAide(){
    $('aFormes').innerHTML = P.FORMES.map((f, i) => `${picForme(i)}<span><b>${f.n}</b>, ${f.d} : ${i === 2 ? `${eur(P.RESTOS[0].prix)} à ${eur(P.RESTOS[P.RESTOS.length - 1].prix)}, selon l'altitude` : i === 0 ? `${eur(f.prix)}, et plus quand il grandit` : eur(f.prix)}</span>`).join('');
    $('aCouleurs').innerHTML = (m => [`moins de ${m[0]} % de pente : pour tous les skieurs`, `de ${m[0]} à ${m[1]} % : pour les bleus, les rouges et les noirs`, `de ${m[1]} à ${m[2]} % : pour les rouges et les noirs`, `plus de ${m[2]} % : seulement pour les noirs`])(P.COULEURS.map(c => Math.round(c.max * 100))).map((t, i) => `<i style="background:${V.T.pistes[i]}"></i><span><b>${P.COULEURS[i].n[0].toUpperCase() + P.COULEURS[i].n.slice(1)}</b> : ${t}</span>`).join('');
    $('aRem').innerHTML = Object.keys(P.REM).map(t => `${ICO[t]}<span><b>${P.REM[t].n}</b> : ${P.REM[t].d}${P.REM[t].cabines || !G ? '' : ` (${km(P.REM[t].max)} au plus ici)`}</span>`).join('');
    $('aVillage').innerHTML = P.VILLAGE.map(v => `<div>${v.n}<small>${v.cap} places${v.prix ? `<br>${eur(v.prix)}` : ''}</small></div>`).join('');
  }
  /* L'image du plan, à garder ou à envoyer */
  async function photo(){
    if(!G) return; const pay = G.paysage, w = pay ? 960 : 720, h = pay ? 760 : 1080, c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.setTransform(2, 0, 0, 2, 0, 0);
    const Z = P.zone(G), z = Math.min(w / (Z.x1 - Z.x0 + 50), (h - 90) / (Z.y1 - Z.y0 + 50)), cm = { x:(Z.x0 + Z.x1) / 2, y:(Z.y0 + Z.y1) / 2 - 45 / z, z }, U = { g:x, w, h, cam:cm, T:V.T };
    D.fond(x, G._M, cm, w, h, V.T, 2.5); D.partie(U, G, { t:1e6, effets:[], vuNeuf:{} });
    x.fillStyle = V.T.encre; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = '800 40px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText(P.carteDe(G).n, 28, 54); x.font = '600 19px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText(`${plur(G.score, 'client')} · ${plur(G.semaine, 'semaine')} · ${km(P.kmUtilises(G))} de pistes · ${plur(G.rem.filter(q => !q.fan).length, 'remontée')}`, 28, 82);
    const b = await new Promise(o => c.toBlob(o, 'image/png')), f = new File([b], 'plan-des-pistes.png', { type:'image/png' });
    if(navigator.canShare && navigator.canShare({ files:[f] }) && matchMedia('(pointer:coarse)').matches){ try{ await navigator.share({ files:[f] }); }catch(e){} return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  $('bPhoto').onclick = $('bPhoto2').onclick = photo;

  addEventListener('keydown', e => {
    if(e.target.closest && e.target.closest('input,textarea')) return;
    if(e.code === 'Escape' || e.code === 'KeyP'){ if(!$('ePause').hidden) reprendre(); else pause(); return; }
    if(!$('eBonus').hidden){ const l = [...document.querySelectorAll('#oCartes button')], i = /^(Digit|Numpad)[1-3]$/.test(e.code) ? +e.code.slice(-1) - 1 : -1; if(l[i]) l[i].click(); else if((e.code === 'Enter' || e.code === 'Space') && bonusVu){ e.preventDefault(); $('bBonus').click(); } return; }
    if(!G || G.fin || !$('ePause').hidden) return;
    if(e.code === 'Space'){ e.preventDefault(); if(document.activeElement) document.activeElement.blur(); vit(vitesse ? 0 : vitAvant); }
    else if(e.code === 'KeyC') demander(); else if(e.code === 'KeyV') vit(vitesse > 1 ? 1 : 2.2); else if(e.code === 'KeyE') choisirOutil('gomme');
    else if(/^(Digit|Numpad)[1-5]$/.test(e.code)) choisirOutil(['piste', ...Object.keys(P.REM)][+e.code.slice(-1) - 1]);
  });
  document.addEventListener('visibilitychange', () => { if(document.hidden && G && !G.fin){ sauver(); if(vitesse) pause(); } });
  addEventListener('pagehide', () => { if(G) sauver(); });
  addEventListener('resize', () => { if(G) taille(); else image = prepare = null; });

  habiller(); taille(); menu(); raf = requestAnimationFrame(boucle);
  window.PlanPistes = { get partie(){ return G; }, get cam(){ return cam; }, lancer, commencer, vit, pause, menu, sauver, choisirOutil, ecran:(x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2], get vitesse(){ return vitesse; } };
  if('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('../sw.js').catch(() => {}));
  if('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if(!window.ddRecharge){ window.ddRecharge = true; location.reload(); } });
})();
