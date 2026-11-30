// Range les mesures de outils/chalet-calibrer.cjs (calib-*.json) dans jeux/chalet/niveaux.js (la ligne « const CALIB = [...] »).
// Les niveaux qui ne sont pas dans les mesures gardent leur réglage actuel (on peut donc ne recalibrer que quelques niveaux).
const fs = require('fs'), path = require('path');
const p = path.join(__dirname, '../jeux/chalet/niveaux.js'); let s = fs.readFileSync(p, 'utf8');
const re = /const CALIB = (\[(?:\s*\[[^\]]*\],?)*\s*\]);/, m = s.match(re), actuel = m ? JSON.parse(m[1]) : [];
const mesures = {}; for(const f of fs.readdirSync(__dirname)) if(/^calib-\d+\.json$/.test(f)) Object.assign(mesures, JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')));
const bases = {}; for(const f of fs.readdirSync(__dirname)) if(/^base-\d+\.json$/.test(f)) Object.assign(bases, JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')));
const NB = +process.argv[2] || 240, liste = [];
for(let L = 1; L <= NB; L++){ const v = mesures[L] || actuel[L - 1]; if(!v) throw new Error('niveau ' + L + ' non calibré'); liste.push(bases[L] != null ? v.slice(0, 5).concat([bases[L]]) : v); }
s = s.replace(re, 'const CALIB = ' + JSON.stringify(liste).replace(/\],\[/g, '],\n    [') + ';');
fs.writeFileSync(p, s); console.log('CALIB écrit :', liste.length, 'niveaux');
