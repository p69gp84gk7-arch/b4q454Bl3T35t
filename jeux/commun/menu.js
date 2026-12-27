/* Altitude Arcade : les menus par étapes, communs aux jeux (v262).
   Un accueil avec un gros bouton (la partie rapide), des cartes (carrière, défi du jour…) et une rangée de petits boutons ;
   chaque carte lance une partie, ou ouvre un parcours : une suite d'étapes (« Quel circuit ? », « Les réglages »), avec Retour et Suivant.
   Les blocs de réglages existent déjà dans la page du jeu : le menu les range, et sort ceux de l'étape en cours. Leurs boutons continuent de marcher.

   const menu = AltMenu.creer({
     boite: élément qui contient tout le menu,
     garder: ['.tete', 'h1'],                 ce qui reste visible sur l'accueil (sélecteurs, dans la boîte)
     style: { acc:'#D7263D', surAcc:'#fff', carte:'#fff', bord:'rgba(0,0,0,.1)', encre:'#222', doux:'#666', ombre:'0 3px 12px rgba(0,0,0,.1)' },
     rapide: { nom, txt, go, ico },
     cartes: [{ ico, nom, txt, parcours:'course' | go:fonction, si:fonction }],
     bas:    [{ ico, nom, parcours | go }],
     parcours: { course:{ nom:'Course', etapes:[{ titre, sous, blocs:['#a', '#b'], suivant:'le circuit', entrer, pret:fonction }], fin:{ nom, go } } },
   });
   nom et txt peuvent être des fonctions : elles sont relues à chaque affichage (menu.maj()).
   menu.accueil(), menu.ouvrir(parcours, étape), menu.maj(), menu.suivant(), menu.ou → { parcours, etape } ou null.

   Une carrière : des étapes ouvertes l'une après l'autre (il faut une étoile pour ouvrir la suivante).
   const A = AltMenu.avance([{ n, d, et, max, ico, c, but, deja }]) → { suivante (−1 : tout est au maximum), total, max, faites, ouverte(i) }
   AltMenu.carriere(element, liste, i => lancer(liste[i])) dessine la liste. */
window.AltMenu = (() => {
  'use strict';
  const CSS = `
.am{ --am-r:18px; display:flex; flex-direction:column; gap:12px; color:var(--am-encre); min-height:0; }
.am[hidden], .am-reserve{ display:none !important; }
:where(.am) button{ font:inherit; color:inherit; cursor:pointer; -webkit-tap-highlight-color:transparent; touch-action:manipulation; }
.am-rapide{ display:flex; align-items:center; gap:15px; width:100%; text-align:left; border:0; border-radius:22px; padding:17px 18px; color:var(--am-sur) !important; background:var(--am-fond2, var(--am-acc)); box-shadow:0 10px 24px color-mix(in srgb, var(--am-acc) 32%, transparent); }
.am-rapide b, .am-carte b{ font-family:inherit; }
.am-corps > [data-sec]:only-child > h2:first-child{ display:none; }
.am-rapide i{ font-style:normal; flex:none; width:52px; height:52px; border-radius:50%; background:rgba(255,255,255,.22); display:grid; place-items:center; font-size:1.6rem; line-height:1; }
.am-rapide b{ display:block; font-size:1.36rem; font-weight:800; line-height:1.1; letter-spacing:-.01em; } .am-rapide small{ display:block; font-size:.88rem; line-height:1.32; opacity:.94; margin-top:3px; font-weight:500; }
.am-cartes{ display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.am-carte{ text-align:left; border:1.5px solid var(--am-bord); border-radius:var(--am-r); background:var(--am-carte); box-shadow:var(--am-ombre); padding:13px 13px 14px; display:flex; flex-direction:column; align-items:flex-start; min-width:0; }
.am-carte i{ font-style:normal; font-size:1.6rem; line-height:1; margin-bottom:8px; } .am-carte b{ font-size:1.04rem; font-weight:800; line-height:1.15; } .am-carte small{ font-size:.79rem; line-height:1.32; color:var(--am-doux); margin-top:3px; font-weight:500; }
.am-carte.large{ grid-column:1 / -1; flex-direction:row; align-items:center; gap:13px; } .am-carte.large i{ margin:0; } .am-carte.large span{ display:block; } .am-carte.large small{ display:block; }
.am-carte:active, .am-rapide:active, .am-bas button:active{ transform:scale(.985); }
.am-bas{ display:flex; gap:8px; } .am-bas button{ flex:1 1 0; min-width:0; min-height:48px; border:1.5px solid var(--am-bord); border-radius:14px; background:var(--am-carte); font-weight:700; font-size:.84rem; padding:8px 5px; line-height:1.15; }
.am-tete{ display:flex; align-items:center; gap:10px; min-height:44px; } .am-ret{ border:1.5px solid var(--am-bord); background:var(--am-carte); border-radius:13px; padding:9px 14px; font-weight:800; font-size:.95rem; white-space:nowrap; } .am-ou{ margin-left:auto; font-weight:700; font-size:.88rem; color:var(--am-doux); text-align:right; }
.am-prog{ display:flex; gap:6px; } .am-prog u{ flex:1; height:6px; border-radius:4px; background:var(--am-bord); text-decoration:none; transition:background .2s; } .am-prog u.on{ background:var(--am-acc); }
.am-titre{ margin:2px 0 0 !important; font-size:1.62rem !important; font-weight:800 !important; line-height:1.08 !important; letter-spacing:-.02em !important; text-transform:none !important; color:inherit !important; font-family:inherit !important; } .am-sous{ margin:0; font-size:.92rem; line-height:1.4; color:var(--am-doux); }
.am-corps{ display:flex; flex-direction:column; gap:12px; }
.am-pied{ position:sticky; bottom:0; padding:8px 0 2px; margin-top:auto; z-index:2; } .am-go{ width:100%; border:0; border-radius:17px; min-height:56px; padding:14px; font-weight:800 !important; font-size:1.1rem !important; color:var(--am-sur) !important; background:var(--am-fond2, var(--am-acc)); box-shadow:0 6px 18px color-mix(in srgb, var(--am-acc) 34%, transparent); }
.am-go[disabled]{ opacity:.45; }
@media (min-width:700px), (orientation:landscape) and (min-width:600px){ .am-cartes{ grid-template-columns:repeat(3, 1fr); } }
.am-etapes{ display:flex; flex-direction:column; gap:8px; }
.am-etape{ width:100%; display:flex; align-items:center; gap:12px; text-align:left; border:1.5px solid var(--am-bord); background:var(--am-carte); border-radius:15px; padding:10px 12px; min-height:58px; }
.am-etape > i{ font-style:normal; flex:none; width:40px; height:40px; border-radius:50%; display:grid; place-items:center; font-size:1.2rem; font-weight:800; line-height:1; background:color-mix(in srgb, var(--c, var(--am-acc)) 20%, transparent); }
.am-etape b{ display:block; font-size:1.02rem; font-weight:800; line-height:1.15; } .am-etape small{ display:block; font-size:.79rem; line-height:1.3; color:var(--am-doux); margin-top:2px; font-weight:500; }
.am-etape .am-et{ margin-left:auto; flex:none; text-align:right; font-size:.98rem; letter-spacing:.04em; white-space:nowrap; color:var(--am-acc); } .am-etape .am-et small{ letter-spacing:0; }
.am-etape.ici{ border-color:var(--am-acc); box-shadow:0 0 0 1px var(--am-acc) inset; } .am-etape[disabled]{ opacity:.5; cursor:default; }
@media (orientation:landscape) and (max-height:480px){ .am-go{ min-height:46px; padding:9px; } .am-rapide{ padding:12px 16px; } .am-rapide i{ width:44px; height:44px; } .am-titre{ font-size:1.4rem !important; } }
@media (prefers-reduced-motion:no-preference){ .am-vue, .am-home{ animation:am-entre .22s ease-out; } @keyframes am-entre{ from{ opacity:0; transform:translateY(8px); } } }`;
  let pose = false;
  const val = v => typeof v === 'function' ? v() : v == null ? '' : v;
  function creer(o){
    if(!pose){ const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); pose = true; }
    const B = o.boite, el = (t, c) => { const e = document.createElement(t); if(c) e.className = c; return e; }, S = o.style || {};
    const am = el('div', 'am'), home = el('div', 'am am-home'), vue = el('div', 'am am-vue'), reserve = el('div', 'am-reserve');
    for(const e of [home, vue]){ for(const [k, v] of Object.entries({ acc:S.acc || '#2F7DE1', sur:S.surAcc || '#fff', carte:S.carte || '#fff', bord:S.bord || 'rgba(0,0,0,.12)', encre:S.encre || 'inherit', doux:S.doux || 'inherit', ombre:S.ombre || 'none', fond2:S.fond || S.acc || '#2F7DE1' })) e.style.setProperty('--am-' + k, v); }
    // les blocs des étapes sont rangés à part ; l'accueil garde le titre et ce qu'on lui a dit de garder
    const blocs = new Map(); for(const p of Object.values(o.parcours || {})) for(const e of p.etapes) for(const s of e.blocs || []) if(!blocs.has(s)){ const b = typeof s === 'string' ? document.querySelector(s) : s; if(b) blocs.set(s, b); }
    const garder = (o.garder || []).flatMap(s => [...B.querySelectorAll(s)]);
    B.appendChild(home); B.appendChild(vue); B.appendChild(reserve); for(const b of blocs.values()) reserve.appendChild(b);
    let ou = null;
    const defil = () => { let e = B; while(e && e !== document.body && !/(auto|scroll)/.test(getComputedStyle(e).overflowY)) e = e.parentElement; (e && e !== document.body ? e : document.scrollingElement || document.documentElement).scrollTop = 0; };
    const lancer = c => { if(c.parcours) ouvrir(c.parcours); else if(c.go) c.go(); };
    function bouton(c, classe, html){ const b = el('button', classe); b.type = 'button'; b.innerHTML = html; if(c.id) b.id = c.id; b.onclick = () => lancer(c); return b; }
    function dessinerAccueil(){
      home.innerHTML = '';
      if(o.rapide) home.appendChild(bouton(o.rapide, 'am-rapide', `<i>${o.rapide.ico || '▶'}</i><span><b>${val(o.rapide.nom) || 'Partie rapide'}</b><small>${val(o.rapide.txt)}</small></span>`));
      const L = (o.cartes || []).filter(c => !c.si || c.si()), g = el('div', 'am-cartes');
      L.forEach(c => g.appendChild(bouton(c, 'am-carte' + (c.large ? ' large' : ''), c.large ? `<i>${c.ico}</i><span><b>${val(c.nom)}</b><small>${val(c.txt)}</small></span>` : `<i>${c.ico}</i><b>${val(c.nom)}</b><small>${val(c.txt)}</small>`)));
      if(L.length) home.appendChild(g);
      if(o.bas && o.bas.length){ const r = el('div', 'am-bas'); o.bas.filter(c => !c.si || c.si()).forEach(c => r.appendChild(bouton(c, '', `${c.ico ? c.ico + ' ' : ''}${val(c.nom)}`))); home.appendChild(r); }
      if(o.apres) home.appendChild(o.apres);
    }
    function ranger(){ for(const b of blocs.values()) if(b.parentElement !== reserve) reserve.appendChild(b); }
    function accueil(){ ranger(); ou = null; vue.hidden = true; home.hidden = false; garder.forEach(e => { e.style.display = ''; }); dessinerAccueil(); defil(); if(o.change) o.change(null); }
    function ouvrir(id, n = 0){
      const p = o.parcours[id]; if(!p) return; const E = p.etapes.filter(e => !e.si || e.si()); n = Math.max(0, Math.min(E.length - 1, n)); const e = E[n], fin = n === E.length - 1;
      ranger(); ou = { parcours:id, etape:n }; home.hidden = true; vue.hidden = false; garder.forEach(x => { x.style.display = 'none'; });
      vue.innerHTML = `<div class="am-tete"><button type="button" class="am-ret">‹ Retour</button><span class="am-ou">${val(p.nom)}${E.length > 1 ? ` · étape ${n + 1} sur ${E.length}` : ''}</span></div>${E.length > 1 ? `<div class="am-prog">${E.map((_, k) => `<u class="${k <= n ? 'on' : ''}"></u>`).join('')}</div>` : ''}<h2 class="am-titre"></h2><p class="am-sous"></p><div class="am-corps"></div><div class="am-pied"><button type="button" class="am-go"></button></div>`;
      vue.querySelector('.am-titre').innerHTML = val(e.titre); const s = vue.querySelector('.am-sous'); s.innerHTML = val(e.sous); s.hidden = !s.innerHTML;
      const c = vue.querySelector('.am-corps'); for(const k of e.blocs || []) if(blocs.get(k)) c.appendChild(blocs.get(k));
      vue.querySelector('.am-ret').onclick = retour; const go = vue.querySelector('.am-go');
      if(fin){ const f = e.fin || p.fin; if(f){ go.innerHTML = val(f.nom); go.onclick = () => f.go(); } else go.parentElement.hidden = true; }
      else { go.innerHTML = `Suivant${e.suivant ? ' : ' + e.suivant : ''} ›`; go.onclick = () => ouvrir(id, n + 1); }
      if(e.pret) go.disabled = !e.pret();
      if(e.entrer) e.entrer(); defil(); if(o.change) o.change(ou);
    }
    function retour(){ if(!ou) return; if(ou.etape > 0) ouvrir(ou.parcours, ou.etape - 1); else accueil(); }
    function maj(){ if(!ou) dessinerAccueil(); else { const p = o.parcours[ou.parcours], E = p.etapes.filter(e => !e.si || e.si()), e = E[ou.etape]; if(!e) return; vue.querySelector('.am-ou').innerHTML = `${val(p.nom)}${E.length > 1 ? ` · étape ${ou.etape + 1} sur ${E.length}` : ''}`; vue.querySelector('.am-titre').innerHTML = val(e.titre); vue.querySelector('.am-sous').innerHTML = val(e.sous); vue.querySelector('.am-sous').hidden = !val(e.sous); const f = e.fin || p.fin; if(ou.etape === E.length - 1 && f) vue.querySelector('.am-go').innerHTML = val(f.nom); if(e.pret) vue.querySelector('.am-go').disabled = !e.pret(); } }
    addEventListener('keydown', e => { if(e.code === 'Escape' && ou && B.offsetParent !== null){ e.stopPropagation(); retour(); } });
    accueil();
    return { accueil, ouvrir, maj, retour, suivant:() => ou && ouvrir(ou.parcours, ou.etape + 1), get ou(){ return ou; } };
  }
  // Où en est une carrière : la prochaine étape à jouer (la première sans étoile, sinon la première à améliorer)
  function avance(L){
    const ouverte = i => i === 0 || L[i].et > 0 || L[i - 1].et > 0 || !!L[i].deja;   // deja : ouverte par l'ancien menu
    let s = L.findIndex((x, i) => ouverte(i) && !x.et); if(s < 0) s = L.findIndex(x => x.et < (x.max || 3));
    return { suivante:s, ouverte, total:L.reduce((a, x) => a + (x.et || 0), 0), max:L.reduce((a, x) => a + (x.max || 3), 0), faites:L.filter(x => x.et > 0).length };
  }
  function carriere(box, L, go){
    const A = avance(L), esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);
    box.classList.add('am-etapes');
    box.innerHTML = L.map((x, i) => { const o = A.ouverte(i), m = x.max || 3;
      return `<button type="button" class="am-etape${i === A.suivante ? ' ici' : ''}" data-am="${i}"${o ? '' : ' disabled'} style="${x.c ? `--c:${x.c}` : ''}"><i>${o ? x.ico || i + 1 : '🔒'}</i><span><b>${i + 1}. ${esc(x.n)}</b><small>${o ? esc(x.d) : 'Une étoile à l\'étape ' + i + ' pour ouvrir'}</small></span><span class="am-et">${x.et ? '★'.repeat(x.et) + '☆'.repeat(m - x.et) : o ? '<small>à faire</small>' : ''}${x.et && x.but ? `<small>${esc(x.but)}</small>` : ''}</span></button>`; }).join('');
    box.onclick = e => { const b = e.target.closest('[data-am]'); if(b && !b.disabled) go(+b.dataset.am); };
    return A;
  }
  return { creer, avance, carriere };
})();
