/* Dameuse de nuit : un robot dame les pistes, pour régler le temps des étoiles (dureeDe dans jeux/dameuse.html).
   Usage : lancer un serveur à la racine (npx http-server -p 8123), puis node outils/dameuse-robot.cjs [pistes, séparées par des virgules | toutes] [dameuse] [adresse du serveur]
   Il monte et descend en bandes, lame baissée au premier passage, à 14 km/h, treuil accroché dans les murs. Un joueur met environ une fois et demie son temps. */
const { chromium } = require('playwright');
const [, , quoi = 'toutes', modele = 'p600', base = 'http://localhost:8123'] = process.argv;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message)); await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.addInitScript(m => { localStorage.setItem('dameuse-modele', JSON.stringify(m)); localStorage.setItem('dameuse-vue', '"2d"'); localStorage.setItem('dameuse-son', 'false'); }, modele);
  await p.goto(base + '/jeux/dameuse.html'); await p.waitForTimeout(500);
  const ids = quoi === 'toutes' ? await p.evaluate(() => Dameuse.PISTES.map(q => q.id)) : quoi.split(',');
  for(const id of ids){
    const r = await p.evaluate(id => {
      const D = Dameuse, def = D.PISTES.find(q => q.id === id); D.demarrer(def); const P = D.partie, T = D.terrain, M = P.M, dt = 1 / 30, C = D.commande; P.pause = true;
      const wm = def.w, pas = M.fraise * .9, n = Math.max(2, Math.ceil((wm * 1.05 - .6) / pas)), off = k => n === 1 ? 0 : -wm / 2 + M.fraise / 2 - .4 + (wm - M.fraise + .8) * k / (n - 1);
      let bande = 0, sens = -1, tour = 0, t95 = 0, bloque = 0; if(!P.fraise) D.basculerFraise(); if(def.bosses > .05) D.basculerLame();
      const max = P.t2 * 1.6;
      while(P.t < max && !P.fini && !P.fin){
        const e = Math.max(.6, T.lw(P.y) / wm), yt = P.y + sens * 7, xt = T.xc(yt) + off(bande) * e, but = Math.atan2(xt - P.x, -(yt - P.y)); let er = but - P.a; while(er > Math.PI) er -= 2 * Math.PI; while(er < -Math.PI) er += 2 * Math.PI;
        C.dir = Math.abs(er) > .06 ? Math.sign(er) : 0; C.gaz = Math.abs(er) > .9 ? .12 : Math.min(1, 14 / M.vmax / (P.lame ? .82 : 1));
        if(def.murs.length){ const an = T.ancres.find(a => P.y > a.mur.y0 - 30 && P.y < a.mur.y1 + 35); if(an && P.treuil !== an){ if(P.treuil) D.basculerTreuil(); D.basculerTreuil(); } else if(!an && P.treuil) D.basculerTreuil(); }
        D.maj(P, dt); bloque = Math.abs(P.v) < .1 && Math.abs(er) < .5 ? bloque + dt : 0; if(bloque > 6){ P.x = T.xc(P.y); bloque = 0; }
        const d = D.damee(P); if(!t95 && d >= .95) t95 = P.t; if(d >= 1) break;
        if(P.carbu < 20) P.carbu = 100;
        if(sens < 0 && P.y < 30 - 3 || sens > 0 && P.y > T.yBas + 4){ sens = -sens; if(++bande >= n){ bande = 0; tour++; if(P.lame) D.basculerLame(); } }
      }
      return { n:def.n, c:def.c, t100:D.damee(P) >= 1 ? Math.round(P.t) : 0, t95:Math.round(t95), d:Math.floor(D.damee(P) * 100), t1:P.t1, t2:P.t2, tour:tour + 1, bandes:n };
    }, id);
    console.log(r.n.padEnd(22), r.c.padEnd(6), `95 % en ${r.t95} s, 100 % en ${r.t100 || '—'} s (${r.d} %, ${r.tour} tour(s) de ${r.bandes} bandes)`.padEnd(62), `étoiles : ${r.t1} / ${r.t2} s`, r.t100 ? `marge ×${(r.t1 / r.t100).toFixed(2)}` : '');
  }
  await b.close();
})();
