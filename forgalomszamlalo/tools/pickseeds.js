// Forgatókönyv-bank: csomópont × sűrűség szerint kiválogatja a legjobb seedeket és megírja a js/seeds.js-t.
// Feltételek: nincs átfedés/vészfék, a 3 kategória a sűrűség sávjában, kiegyensúlyozott, nincs túl hosszú várakozás.
// Futtatás: node tools/pickseeds.js [seedek száma=150] [bankméret=8]
const fs = require('fs'), path = require('path');
const { run } = require('./simtest.js');
const N = +(process.argv[2] || 150), K = +(process.argv[3] || 8);
const BAND = { low: [3, 6], mid: [11, 19], high: [14, 24] };
const LAST5 = { low: 1, mid: 4, high: 4 };      // ennyi szereplő legyen még a pályán az utolsó másodpercekben
const STILL = { low: 12, mid: 17, high: 24 };
const out = {}, report = [];
for (const mode of ['priority', 'signal', 'roundabout']) {
  out[mode] = {};
  for (const d of ['low', 'mid', 'high']) {
    const ok = [];
    for (let s = 1; s <= N; s++) {
      const r = run(mode, d, s);
      const v = [r.actual.car, r.actual.bike, r.actual.ped];
      const [lo, hi] = BAND[d];
      if (r.vv || r.vp || r.backstop) continue;
      if (v.some(x => x < lo || x > hi)) continue;
      if (r.maxStill > STILL[d] || r.last5 < LAST5[d]) continue;
      const mean = v.reduce((a, b) => a + b) / 3;
      const score = v.reduce((a, x) => a + (x - mean) ** 2, 0);
      ok.push({ s, v, score });
    }
    ok.sort((a, b) => a.score - b.score);
    const pick = ok.slice(0, K);
    out[mode][d] = pick.map(p => p.s);
    report.push(`${mode.padEnd(10)} ${d.padEnd(4)} megfelelt ${String(ok.length).padStart(3)}/${N}  bank: ${pick.map(p => `${p.s}(${p.v.join('/')})`).join(' ')}`);
  }
}
const js = `/* Automatikusan generálva: node tools/pickseeds.js – tesztelt forgatókönyvek (autó/bicikli/gyalogos áthaladás alapján) */\nFS.Config.seeds = ${JSON.stringify(out)};\n`;
fs.writeFileSync(path.join(__dirname, '..', 'js', 'seeds.js'), js);
console.log(report.join('\n'));
