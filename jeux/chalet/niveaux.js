/* Chalet Crush : les 60 niveaux (6 mondes de 10).
   Chaque niveau se fabrique d'après son numéro : une forme de plateau, des obstacles (glace, neige, cerises), des objectifs et un nombre de coups.
   Les coups et les seuils d'étoiles viennent de CALIB : un petit robot a joué chaque niveau des dizaines de fois (outils/chalet-calibrer.cjs)
   pour que ce soit jouable sans être trop facile. Légende de la forme : # trou · . case · g glace · G double glace · n neige · N double neige · M triple neige · c cerise. */
window.CHALET_NIVEAUX = (() => {
  const MONDES = [
    { nom:'Le Village', ico:'🏘️', ciel:['#8CC8F2', '#DDF0FF'], sol:'#F4FAFF', accent:'#E8553E' },
    { nom:'La Forêt enneigée', ico:'🌲', ciel:['#7FB6E8', '#CFE6F7'], sol:'#E8F3F7', accent:'#2E8B57' },
    { nom:'Le Chalet', ico:'🏠', ciel:['#F2B880', '#FFE8C8'], sol:'#FFF4E6', accent:'#B5651D' },
    { nom:'Les Pistes', ico:'⛷️', ciel:['#6FA8F0', '#E4F0FF'], sol:'#F2F8FF', accent:'#2F6FDB' },
    { nom:'Le Sommet', ico:'🏔️', ciel:['#8E9BE8', '#E6E3FF'], sol:'#F4F1FF', accent:'#7B4FD3' },
    { nom:'La Grotte de cristal', ico:'💎', ciel:['#2B3A67', '#6F86C8'], sol:'#DCE6FF', accent:'#1CA6C9' },
    { nom:'Le Lac gelé', ico:'🧊', ciel:['#6FCFD0', '#E2FAFA'], sol:'#EAFBFB', accent:'#1CA6A6' },
    { nom:'Les Aurores boréales', ico:'🌌', ciel:['#1E2A5E', '#7A5FD0'], sol:'#E8E0FF', accent:'#4FD3A6' },
    { nom:'Le Marché de Noël', ico:'🎄', ciel:['#C85A5A', '#FFE0D0'], sol:'#FFF1EA', accent:'#2E8B57' },
    { nom:'La Fromagerie', ico:'🧀', ciel:['#F2C84E', '#FFF2C8'], sol:'#FFF8E0', accent:'#C98A10' },
    { nom:'Le Volcan de glace', ico:'🌋', ciel:['#B84A3A', '#FFB890'], sol:'#FFEDE4', accent:'#E8553E' },
    { nom:'Le Palais des neiges', ico:'👑', ciel:['#8FA8F0', '#FFFFFF'], sol:'#F4F6FF', accent:'#7B4FD3' },
    // (niveaux 121 à 240)
    { nom:'Le Refuge d\'altitude', ico:'🛖', ciel:['#7C9BC8', '#E8F0FF'], sol:'#F2F6FF', accent:'#B5651D' },
    { nom:'La Station de ski', ico:'🚡', ciel:['#5FB0F0', '#E2F3FF'], sol:'#F0F8FF', accent:'#E8553E' },
    { nom:'Le Glacier bleu', ico:'🏔️', ciel:['#3E8FC8', '#BDE6FF'], sol:'#E4F5FF', accent:'#1CA6C9' },
    { nom:'La Forêt de givre', ico:'🌲', ciel:['#5E8F9A', '#D8F0F2'], sol:'#EAF7F8', accent:'#2E8B57' },
    { nom:'Le Lac des étoiles', ico:'🌠', ciel:['#14204E', '#5B6FD0'], sol:'#E2E6FF', accent:'#FFC93C' },
    { nom:'La Cabane du trappeur', ico:'🪵', ciel:['#B88A5A', '#FFE9CC'], sol:'#FFF3E4', accent:'#8A5426' },
    { nom:'Le Col des marmottes', ico:'🐿️', ciel:['#8FC86A', '#EAFBD8'], sol:'#F6FFEA', accent:'#5E8F2E' },
    { nom:'La Vallée des cerfs', ico:'🦌', ciel:['#C8A06A', '#FFF0D0'], sol:'#FFF8E6', accent:'#A0561E' },
    { nom:'Le Carnaval d\'hiver', ico:'🎭', ciel:['#C85AA0', '#FFE0F4'], sol:'#FFF0FA', accent:'#7B4FD3' },
    { nom:'La Cave à fondue', ico:'🍲', ciel:['#E8A040', '#FFE8B8'], sol:'#FFF6DC', accent:'#C98A10' },
    { nom:'Le Pôle nord', ico:'🐧', ciel:['#2E6FA0', '#C8ECFF'], sol:'#E6F6FF', accent:'#2F6FDB' },
    { nom:'Le Trône de glace', ico:'🏰', ciel:['#6F7FD8', '#F4F6FF'], sol:'#F2F4FF', accent:'#7B4FD3' },
  ];
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // Les formes : dedans(x, y) pour un plateau de 9 × 9
  const FORMES = {
    plein:(x, y) => true,
    coins:(x, y) => !((x < 2 || x > 6) && (y < 2 || y > 6)),
    losange:(x, y) => Math.abs(x - 4) + Math.abs(y - 4) <= 5,
    croix:(x, y) => Math.abs(x - 4) <= 2 || Math.abs(y - 4) <= 2,
    sablier:(x, y) => Math.abs(x - 4) <= Math.abs(y - 4) + 1,
    anneau:(x, y) => !(Math.abs(x - 4) <= 1 && Math.abs(y - 4) <= 1),
    colonnes:(x, y) => !((x === 2 || x === 6) && y >= 3 && y <= 5),
    escalier:(x, y) => x + y >= 2 && x + y <= 14,
    pointes:(x, y) => !((x === 0 || x === 8) && y % 2 === 1) && !((y === 0) && (x % 2 === 1)),
    ruche:(x, y) => !((x + y) % 5 === 0 && x > 0 && x < 8 && y > 0 && y < 8),
    // (niveaux 61 à 120)
    sablierH:(x, y) => Math.abs(y - 4) <= Math.abs(x - 4) + 1,
    octogone:(x, y) => Math.abs(x - 4) + Math.abs(y - 4) <= 6,
    cadre:(x, y) => !(x >= 2 && x <= 6 && y >= 2 && y <= 6),
    croixX:(x, y) => Math.abs(x - y) <= 2 || Math.abs(x + y - 8) <= 2,
  };
  const GLACES = {
    bas:(x, y) => y >= 6, centre:(x, y) => Math.abs(x - 4) + Math.abs(y - 4) <= 2, bords:(x, y) => x === 0 || x === 8 || y === 0 || y === 8,
    damier:(x, y) => (x + y) % 2 === 0, colonnes:(x, y) => x % 2 === 0, tout:() => true, haut:(x, y) => y <= 2, croix:(x, y) => x === 4 || y === 4,
    lignes:(x, y) => y % 2 === 0, diagonale:(x, y) => Math.abs(x - y) <= 1 || Math.abs(x + y - 8) <= 1, cadre:(x, y) => x <= 1 || x >= 7 || y <= 1 || y >= 7, moitie:(x, y) => x <= 4,
  };
  const NEIGES = {
    coins:[[1, 1], [7, 1], [1, 7], [7, 7]], barres:[[2, 3], [6, 3], [2, 5], [6, 5]], ligne:[[1, 4], [3, 4], [5, 4], [7, 4]], centre:[[4, 3], [3, 4], [5, 4], [4, 5]],
    rang:[[1, 2], [3, 2], [5, 2], [7, 2], [2, 6], [4, 6], [6, 6]], pairs:[[2, 2], [6, 2], [2, 6], [6, 6], [4, 4]],
    croix:[[4, 2], [4, 6], [2, 4], [6, 4]], lignesH:[[1, 3], [3, 3], [5, 3], [7, 3], [1, 5], [3, 5], [5, 5], [7, 5]], quinconce:[[1, 1], [5, 1], [3, 3], [7, 3], [1, 5], [5, 5], [3, 7], [7, 7]],
  };
  // Le programme de chaque niveau : [type, forme, glace, neige, nombre de cerises, couleurs]
  const T = (kind, forme = 'plein', glace = null, neige = null, cerises = 0, coul = 5, extra = {}) => ({ kind, forme, glace, neige, cerises, coul, ...extra });
  const PROGRAMME = [
    // Monde 1 : on apprend
    T('s', 'plein', null, null, 0, 4), T('s', 'plein', null, null, 0, 4), T('s', 'coins', null, null, 0, 4), T('c', 'plein', null, null, 0, 4, { aide:'Récupère des gourmandises : le compteur de chaque objectif te dit combien.' }), T('s', 'losange', null, null, 0, 5),
    T('g', 'plein', 'bas', null, 0, 5, { aide:'La glace se casse en jouant sur sa case. Casse toute la glace pour gagner.' }), T('c', 'coins', null, null, 0, 5), T('g', 'croix', 'centre', null, 0, 5), T('k', 'plein', null, null, 2, 5, { aide:'Fais descendre les cerises tout en bas du plateau en vidant les cases sous elles.' }), T('m', 'losange', 'centre', null, 0, 5),
    // Monde 2 : la neige arrive
    T('n', 'plein', null, 'coins', 0, 5, { aide:'Les blocs de neige ne bougent pas : casse-les en jouant à côté.' }), T('k', 'coins', null, null, 3, 5), T('c', 'croix', null, null, 0, 5), T('t', 'plein', 'bords', 'coins', 0, 5), T('x', 'losange', null, null, 3, 5),
    T('n', 'sablier', null, 'barres', 0, 5), T('g', 'anneau', 'damier', null, 0, 5), T('k', 'colonnes', null, 'ligne', 3, 5), T('c', 'plein', null, null, 0, 6), T('m', 'coins', 'haut', 'barres', 0, 5),
    // Monde 3 : le chalet
    T('g', 'plein', 'damier', null, 0, 5), T('n', 'croix', null, 'centre', 0, 5), T('k', 'sablier', null, null, 4, 5), T('t', 'losange', 'centre', 'rang', 0, 5), T('c', 'anneau', null, null, 0, 6),
    T('x', 'plein', 'bas', 'coins', 3, 5), T('g', 'escalier', 'tout', null, 0, 5), T('n', 'pointes', null, 'barres', 0, 5), T('k', 'ruche', null, 'ligne', 4, 5), T('m', 'croix', 'croix', 'centre', 0, 6),
    // Monde 4 : les pistes
    T('t', 'plein', 'colonnes', 'ligne', 0, 5), T('k', 'anneau', null, 'pairs', 4, 5), T('c', 'sablier', null, null, 0, 6), T('g', 'coins', 'tout', 'coins', 0, 5), T('x', 'colonnes', 'bords', 'barres', 4, 5),
    T('n', 'losange', null, 'rang', 0, 5), T('t', 'escalier', 'damier', 'pairs', 0, 5), T('k', 'plein', null, 'rang', 5, 5), T('g', 'ruche', 'tout', null, 0, 6), T('m', 'anneau', 'centre', 'pairs', 0, 6),
    // Monde 5 : le sommet
    T('x', 'croix', 'croix', 'centre', 4, 5), T('n', 'plein', null, 'rang', 0, 6), T('t', 'sablier', 'bas', 'pairs', 0, 6), T('k', 'pointes', null, 'ligne', 5, 5), T('g', 'plein', 'tout', 'coins', 0, 6),
    T('c', 'ruche', null, 'barres', 0, 6), T('x', 'losange', 'centre', 'rang', 5, 6), T('t', 'colonnes', 'colonnes', 'pairs', 0, 6), T('k', 'escalier', null, 'pairs', 5, 6), T('m', 'sablier', 'damier', 'ligne', 0, 6),
    // Monde 6 : la grotte de cristal
    T('t', 'plein', 'tout', 'rang', 0, 6), T('x', 'anneau', 'bords', 'pairs', 5, 6), T('n', 'ruche', null, 'rang', 0, 6), T('g', 'croix', 'tout', 'centre', 0, 6), T('k', 'plein', null, 'rang', 6, 6),
    T('t', 'losange', 'damier', 'pairs', 0, 6), T('x', 'sablier', 'bas', 'rang', 5, 6), T('m', 'pointes', 'tout', 'barres', 0, 6), T('t', 'colonnes', 'tout', 'rang', 0, 6), T('m', 'plein', 'tout', 'rang', 6, 6),
  ];
  // Les niveaux 61 à 240 (mondes 7 à 24) : fabriqués au même rythme (le 10e de chaque monde est « mêlé »), mais avec des formes, de la glace et de la neige tirées au sort (graine fixe : toujours les mêmes)
  {
    const FORMES_L = Object.keys(FORMES), GL = Object.keys(GLACES).filter(k => k !== 'tout'), NG = Object.keys(NEIGES), SEQ = ['c', 'g', 'n', 'k', 's', 't', 'x', 'g', 'n'];
    const choix = (r, t) => t[Math.floor(r() * t.length)];
    for(let i = 60; i < 240; i++){
      const w = Math.floor(i / 10), j = i % 10, r = mulberry(i * 104729 + 3), kind = j === 9 ? 'm' : SEQ[(j + w * 2) % 9];
      const forme = j % 3 === 0 ? 'plein' : choix(r, FORMES_L), glace = choix(r, GL), neige = choix(r, NG), cerises = 1 + Math.floor(r() * 3), melange = r();
      const SIMPLES = ['plein', 'coins', 'losange', 'octogone', 'croix', 'sablier'];     // les niveaux « score » et « cerises » gardent un plateau régulier
      const P = T(kind, ['s', 'x', 'k'].includes(kind) && !SIMPLES.includes(forme) ? SIMPLES[i % SIMPLES.length] : forme, null, null, 0, 5);
      if(kind === 'g' || kind === 't') P.glace = glace;
      if(kind === 'n') P.neige = neige;
      if(kind === 'k' || kind === 'x') P.cerises = cerises;
      if(kind === 'm'){ P.glace = glace; if(melange < .5) P.neige = neige; else P.cerises = cerises; }
      PROGRAMME.push(P);
    }
  }
  // Adoucissements : cinq couleurs presque partout (six rend les alignements plus rares), des cerises en nombre raisonnable, de la glace à moitié du plateau
  PROGRAMME.forEach((P, i) => { P.coul = Math.min(P.coul, i < 56 ? 5 : 6); if(i >= 52 && P.kind !== 'k') P.coul = 5; if(P.glace === 'tout') P.glace = 'damier'; P.cerises = Math.min(P.cerises, i < 10 ? 1 : i < 25 ? 2 : 3); });
  // Les niveaux mêlant cerises, glace et neige étaient trop durs pour le robot : on garde un seul obstacle de plus que les cerises
  PROGRAMME.forEach((P, i) => { if(P.kind === 'x') P.glace = null; if(P.kind === 'k' && i >= 40) P.neige = null; if(P.kind === 't' && i >= 40) P.neige = null; if(i < 60 && P.kind === 'g' && i >= 30 && P.glace !== 'centre') P.glace = i % 2 ? 'centre' : 'bas'; if(i < 60 && P.kind === 'n' && i >= 40) P.neige = 'barres'; });
  const DEFAUT = { coups:26, e2:0, e3:0 };
  // Les réglages mesurés par le robot : [coups, points pour 2 étoiles, points pour 3 étoiles, objectif de score, points moyens d'un coup restant en fin de partie, B : points d'un joueur qui gagne tout juste] pour chaque niveau (CALIB_ICI)
  const CALIB = [[18,2800,3200,1650,94,1820],
    [19,2850,3300,1750,88,1825],
    [19,2900,3350,1900,83,2285],
    [14,1750,2000,null,103,1255],
    [35,3150,3600,2150,52,2200],
    [45,2850,3400,null,62,1330],
    [18,1550,1850,null,86,1005],
    [24,1750,2200,null,74,950],
    [45,3100,3550,null,59,2090],
    [22,2050,2350,1200,74,1405],
    [18,1550,2000,null,96,680],
    [45,2800,3500,null,51,2275],
    [22,1950,2300,null,76,1215],
    [45,3850,5950,1450,72,3780],
    [45,3500,4750,1500,61,2310],
    [24,2150,2450,null,77,1050],
    [45,3250,3750,null,79,2335],
    [45,3700,4250,null,83,2315],
    [15,1850,2150,null,120,1045],
    [38,3450,3950,1800,70,2310],
    [40,4200,4850,null,68,3410],
    [18,1500,1700,null,85,425],
    [35,2750,3150,null,81,1635],
    [26,3050,3500,2050,82,2070],
    [23,2100,2400,null,97,1130],
    [45,7600,10100,2150,94,8685],
    [39,5050,5800,null,89,2940],
    [14,1400,1600,null,119,500],
    [45,3450,3950,null,121,2600],
    [28,3650,4200,2400,90,2610],
    [39,6450,7700,2450,107,4525],
    [45,3750,4400,null,62,1830],
    [21,2100,2450,null,98,1200],
    [14,1700,2000,null,119,965],
    [45,5650,6500,2700,98,3705],
    [17,1900,2250,null,110,1255],
    [31,4850,5600,2800,92,3440],
    [32,5350,6150,null,112,3810],
    [45,3050,3500,null,80,1960],
    [32,3950,4550,3000,107,3025],
    [45,6950,8150,3050,68,5650],
    [14,1900,2250,null,125,785],
    [45,6400,7350,3200,77,3425],
    [23,3850,4600,null,141,2425],
    [31,7000,8050,null,111,4305],
    [24,1750,2000,null,121,1040],
    [44,5950,6850,3400,71,4235],
    [45,6350,7300,3500,93,3615],
    [28,5150,6050,null,118,3400],
    [45,5900,6800,3600,89,3765],
    [33,7650,8800,3650,139,6415],
    [45,5150,5900,3700,84,3805],
    [22,1750,2050,null,143,800],
    [14,2400,2900,null,146,1300],
    [28,6200,7250,null,158,3270],
    [31,5500,6300,3950,107,4395],
    [34,5200,6150,4000,133,4205],
    [35,7000,8500,4100,155,4320],
    [41,6700,7700,4150,92,4215],
    [36,9800,11300,4200,166,8350],
    [14,3200,3800,null,162,2030],
    [29,7650,8800,6600,144,6640],
    [32,5600,7850,4400,158,4695],
    [31,8350,10500,4450,120,5645],
    [10,730,840,null,76,30],
    [10,1600,2100,null,124,890],
    [11,3400,4300,null,240,2595],
    [15,2200,2550,null,128,620],
    [10,1750,2750,null,141,645],
    [31,8100,10400,4800,129,6130],
    [33,9850,11300,4850,107,7380],
    [22,6550,7550,4900,154,4935],
    [28,6850,7900,null,128,4435],
    [10,3300,3800,null,199,1690],
    [12,3200,3700,null,236,2405],
    [23,7350,8750,null,178,2945],
    [10,2600,3150,null,200,1290],
    [19,3450,3950,null,126,2080],
    [23,8150,9350,7350,229,7405],
    [30,8200,10400,5400,210,5495],
    [20,5900,6800,null,169,3020],
    [22,2050,2350,null,143,1095],
    [12,3400,3900,null,224,2210],
    [18,4950,6450,null,185,2275],
    [10,1250,1500,null,106,510],
    [22,4300,5750,null,123,2045],
    [25,8750,10100,7700,215,7715],
    [28,7800,8950,5900,110,6145],
    [27,7200,8300,5950,138,6000],
    [26,8050,11200,6000,136,6515],
    [11,3700,5150,null,214,2665],
    [36,6000,6900,null,111,4325],
    [10,2050,2350,null,177,1130],
    [25,5650,6550,null,97,4825],
    [35,9450,10900,8100,146,8135],
    [26,10900,12600,6350,175,6425],
    [23,7700,8850,6400,145,6640],
    [29,8050,9250,null,138,4820],
    [12,1700,1950,null,134,765],
    [26,8700,10100,6600,179,6675],
    [10,1950,2550,null,151,1010],
    [17,3350,3850,null,108,1675],
    [26,10300,11800,8450,276,8965],
    [23,8900,10200,6850,154,7000],
    [36,7600,8750,6900,156,6940],
    [24,5450,6800,null,119,3490],
    [10,2150,2500,null,168,1005],
    [10,3400,4150,null,172,2365],
    [17,2650,3050,null,106,1185],
    [24,8300,9550,7200,136,7295],
    [29,10500,12100,8800,193,9235],
    [37,8550,9850,7300,114,7505],
    [30,8550,10800,7400,167,7540],
    [23,7650,8800,null,199,5930],
    [10,3450,5400,null,190,2015],
    [11,4050,4750,null,187,2955],
    [23,8150,10300,null,144,3315],
    [10,2200,2800,null,193,1645],
    [14,3650,4200,null,183,1760],
    [28,10100,12200,7800,179,7980],
    [26,9450,10900,7800,145,7830],
    [50,3650,4200,null,87,2500],
    [10,2300,3600,null,171,1345],
    [10,4150,4750,null,236,2760],
    [35,6050,6950,null,96,3600],
    [10,1850,2150,null,129,765],
    [10,3400,4350,null,231,1025],
    [38,10600,12400,9300,121,9420],
    [30,9350,10800,7900,130,8005],
    [31,10000,12500,7900,218,8040],
    [10,3300,4550,null,188,1350],
    [16,3100,3550,null,141,2145],
    [16,3400,5050,null,173,2315],
    [10,2100,2650,null,171,710],
    [18,4300,4950,null,119,2520],
    [36,10200,11700,9400,219,9400],
    [34,10400,12600,7950,124,8100],
    [36,9300,10700,8000,170,8025],
    [29,5000,7150,null,109,3515],
    [41,12400,14500,8000,112,9845],
    [22,7750,8900,null,124,4720],
    [10,1500,2050,null,124,670],
    [10,2200,2550,null,137,815],
    [29,10700,12300,9500,244,9710],
    [50,8900,10200,8050,111,8080],
    [33,9050,10400,8050,129,8165],
    [18,7100,8150,null,223,3620],
    [10,2050,2400,null,119,855],
    [16,3050,3500,null,177,2315],
    [32,10500,12100,8100,188,8975],
    [10,3700,4250,null,203,1445],
    [31,10600,12200,9600,124,9625],
    [30,9250,10600,8150,119,8535],
    [27,9850,11300,8150,159,8600],
    [19,5350,6150,null,120,2965],
    [10,2700,3150,null,185,1330],
    [10,4250,4900,null,180,2535],
    [31,2650,3050,null,98,1615],
    [10,840,970,null,78,30],
    [29,9550,11000,8200,129,8235],
    [29,10700,12300,8200,180,8735],
    [33,9150,10500,8200,143,8250],
    [30,5450,6250,null,126,3250],
    [10,2200,2550,null,165,865],
    [10,3450,4300,null,256,2530],
    [42,6800,7950,null,106,4265],
    [10,2500,3000,null,179,975],
    [10,2250,2600,null,113,920],
    [34,10900,12500,9800,114,9850],
    [39,11200,12900,8300,135,8515],
    [17,6150,9150,null,207,4440],
    [10,2550,3350,null,181,1125],
    [24,2600,3000,null,155,1665],
    [16,5900,8200,null,162,3140],
    [10,1650,2600,null,162,560],
    [19,4650,5350,null,143,4035],
    [28,11700,13500,9900,220,10210],
    [33,10500,12100,8400,158,8410],
    [41,10000,11500,8400,125,8435],
    [26,10000,11500,8400,142,8775],
    [10,4450,7750,null,142,2280],
    [14,4650,6150,null,213,2600],
    [10,2000,2500,null,171,880],
    [21,8250,12700,null,145,4865],
    [37,11000,13100,10000,177,10070],
    [40,10100,11600,8450,107,8490],
    [34,10200,11700,8450,189,8540],
    [20,6350,7300,null,251,4660],
    [10,2250,2600,null,171,1330],
    [32,10000,11500,8500,182,8595],
    [10,2600,3000,null,199,965],
    [10,2150,2750,null,139,1065],
    [28,11300,13000,10100,216,10340],
    [29,10900,12500,8550,245,8860],
    [27,10300,11800,8550,195,8700],
    [33,5650,6500,null,190,3545],
    [10,2200,2550,null,171,665],
    [23,2700,3100,null,123,1745],
    [19,6750,8750,null,197,4795],
    [29,10700,12300,8600,210,8635],
    [28,11500,13200,10200,200,10260],
    [31,9900,11400,8600,169,8645],
    [36,10200,11700,8650,101,8750],
    [21,7950,9150,null,265,4740],
    [10,2050,2350,null,185,990],
    [16,3650,5850,null,164,2525],
    [22,7650,10800,null,137,4950],
    [10,1850,2700,null,165,515],
    [15,5100,5850,null,178,1725],
    [30,10800,12400,8700,177,8725],
    [30,11200,12900,8700,213,8795],
    [29,10200,11700,null,132,6195],
    [10,2250,2700,null,129,435],
    [10,4150,4750,null,220,2395],
    [15,5050,5800,null,152,3715],
    [10,1950,2250,null,163,585],
    [22,9400,10800,null,132,5840],
    [36,11300,13000,10400,180,10455],
    [38,10500,12100,8800,125,8900],
    [33,10300,11800,8800,195,8825],
    [10,2800,3550,null,160,1275],
    [17,4350,5000,null,132,2035],
    [23,6700,7700,null,129,4080],
    [10,2550,2950,null,160,910],
    [10,2050,2450,null,117,1085],
    [43,11200,12900,10500,111,10600],
    [28,11200,13600,8850,228,9105],
    [37,9750,11200,8900,132,9110],
    [27,6100,7650,null,102,4985],
    [33,10200,12300,8900,123,8950],
    [24,8700,10100,null,194,5905],
    [10,1200,1400,null,118,355],
    [11,3600,4150,null,181,2375],
    [29,11900,13700,10600,194,10655],
    [50,9850,11300,8950,157,10293],
    [34,9900,11400,8950,159,8965],
    [12,4850,8250,null,283,2045],
    [10,2150,2450,null,131,690],
    [11,4000,4850,null,246,2155],
    [36,12600,14500,9000,249,10350]];

  // Les seuils d'étoiles. B = le total de points d'un joueur qui gagne tout juste (mesuré par outils/chalet-base.cjs) ; chaque coup qui reste en fin de partie vaut
  // vFin points (il devient un bonus qui explose). 2 étoiles = 93 % de B + 5 % (niveau 1) à 9 % (niveau 240) des coups du niveau d'avance, 3 étoiles = 93 % de B + 12 % à 24 % des coups d'avance :
  // 3 étoiles se méritent donc de plus en plus. (Sans mesure de B : l'ancienne méthode, déduite des quantiles du robot.)
  function seuilsHumains(num, cal){
    const arr = v => Math.round(v / 50) * 50;
    if(cal[5] != null){
      const t = Math.min(1, (num - 1) / 239), C = cal[0], v = cal[4] || 80;
      const B = cal[5] * .93, r2 = Math.max(1, Math.round(C * (.05 + .04 * t))), r3 = Math.max(r2 + 1, Math.round(C * (.12 + .12 * t)));
      const a = arr(B + v * r2), b = Math.max(arr(B + v * r3), a + 100);
      return [a, b];
    }
    return [arr(cal[1] * .7), arr(cal[2] * .7)];
  }
  function construire(num){
    const P = PROGRAMME[num - 1], rnd = mulberry(num * 7919 + 17), cal = CALIB[num - 1];
    const dedans = FORMES[P.forme], H = 9, W = 9;
    const g = [];
    for(let y = 0; y < H; y++){ let l = ''; for(let x = 0; x < W; x++) l += dedans(x, y) ? '.' : '#'; g.push(l.split('')); }
    const pose = (x, y, ch) => { if(g[y] && g[y][x] && g[y][x] !== '#' && g[y][x] === '.') g[y][x] = ch; };
    if(P.glace){   // la glace : de moins en moins limitée (au plus 8 cases au niveau 1, 30 au niveau 60), en commençant par le bas
      const f = GLACES[P.glace], maxG = Math.min(36, Math.round(6 + .4 * num)), cases = [];
      for(let y = H - 1; y >= 0; y--) for(let x = 0; x < W; x++) if(g[y][x] === '.' && f(x, y)) cases.push([x, y]);
      for(const [x, y] of cases.slice(0, maxG)) g[y][x] = (num > 40 && (x + y) % 3 === 0) || (num > 55 && f === GLACES.centre) ? 'G' : 'g';
    }
    if(P.neige) for(const [x, y] of NEIGES[P.neige]) if(g[y][x] !== '#'){ g[y][x] = P.kind === 'n' && num > 14 ? 'N' : num > 45 ? 'N' : num > 30 && (x + y) % 2 ? 'N' : 'n'; }
    let cerisesDepart = 0;
    if(P.cerises){ const cols = []; for(let x = 0; x < W; x++) if(g[0][x] === '.') cols.push(x); const n = Math.min(P.kind === 'x' ? 1 : 2, P.cerises, cols.length); for(let i = 0; i < n; i++){ const k = Math.floor(rnd() * cols.length); g[0][cols.splice(k, 1)[0]] = 'c'; cerisesDepart++; } }
    const objectifs = {};
    const forme = g.map(l => l.join(''));
    const nbCases = forme.join('').split('').filter(c => c !== '#').length;
    const k = P.kind, base = 1500 + num * 260;   // (base ne sert plus qu'aux niveaux non calibrés ; voir CALIB)
    if(k === 's' || k === 'm' || k === 't' || k === 'x') objectifs.score = Math.round(base * (k === 's' ? 1 : .6) / 100) * 100;
    if(k === 'c'){ const cs = P.coul >= 5 ? 2 : 1; objectifs.collecte = {}; const couleurs = [0, 1, 2, 3, 4, 5].slice(0, P.coul); for(let i = 0; i < cs; i++){ const c = couleurs.splice(Math.floor(rnd() * couleurs.length), 1)[0]; objectifs.collecte[c] = Math.min(30, 10 + Math.floor(num / 8) * 2 + Math.floor(rnd() * 4)); } }
    if(P.glace && (k === 'g' || k === 'm' || k === 't')) objectifs.glace = true;
    if(P.neige && (k === 'n' || k === 'm' || k === 't')) objectifs.neige = true;
    if(P.cerises && (k === 'k' || k === 'x' || k === 'm')) objectifs.cerises = P.cerises;
    if(k === 'm' && !objectifs.score && !objectifs.glace && !objectifs.neige && !objectifs.cerises) objectifs.score = Math.round(base * .6 / 100) * 100;
    if(k === 'm' && P.glace && !objectifs.score) objectifs.score = Math.round(base * .5 / 100) * 100;
    if(k === 'k' && P.neige) objectifs.neige = true;
    if(k === 'x' && P.glace) objectifs.glace = true;
    const monde = Math.floor((num - 1) / 10);
    const sc = objectifs.score || Math.round(base / 100) * 100;
    if(cal && cal[3] != null && objectifs.score != null) objectifs.score = cal[3];
    return {
      id:num, monde, pos:(num - 1) % 10, forme, couleurs:P.coul, coups:cal ? cal[0] : DEFAUT.coups + Math.floor(num / 4), objectifs, cerisesMax:P.kind === 'k' ? 2 : 1, aide:P.aide || null,
      seuils:cal ? seuilsHumains(num, cal) : [1500, 3000], vFin:cal && cal[4] ? cal[4] : 60, nbCases, cerisesDepart,
    };
  }
  const NIVEAUX = PROGRAMME.map((_, i) => construire(i + 1));
  const rafraichir = () => { NIVEAUX.forEach((n, i) => { NIVEAUX[i] = construire(i + 1); }); };
  return { NIVEAUX, MONDES, PROGRAMME, construire, rafraichir, CALIB, FORMES, GLACES, NEIGES };
})();
