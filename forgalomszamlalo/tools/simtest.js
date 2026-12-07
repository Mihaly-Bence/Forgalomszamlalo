// Fej nélküli forgalmi teszt: node tools/simtest.js [mode] [density] [seedFrom] [seedTo]
const fs = require('fs'), path = require('path'), vm = require('vm');
globalThis.FS = {};
for (const f of ['geometry.js', 'engine.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const { Sim, genPlan } = FS.Engine;

function corners(a, shrink) {
  const l = a.len / 2 - shrink, w = a.wid / 2 - shrink, c = Math.cos(a.h), s = Math.sin(a.h);
  return [[l, w], [l, -w], [-l, -w], [-l, w]].map(([u, v]) => [a.x + u * c - v * s, a.y + u * s + v * c]);
}
function sat(A, B) {
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const p = P[i], q = P[(i + 1) % 4]; const nx = -(q[1] - p[1]), ny = q[0] - p[0];
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const r of A) { const d = r[0] * nx + r[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const r of B) { const d = r[0] * nx + r[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 < b0 || b1 < a0) return false;
  }
  return true;
}
const inField = a => a.x > -10 && a.x < 1090 && a.y > -10 && a.y < 1360;

function run(mode, density, seed, verbose) {
  const L = FS.Geo.buildLayout(mode);
  const sim = new Sim(L, genPlan(mode, density, seed), { edgeStart: true });
  sim.prewarm();
  let vv = 0, vp = 0, minOnScreen = 999, lastSecObjs = 999;
  const vvPairs = new Set();
  while (sim.t < 30) {
    sim.step();
    const step = Math.round(sim.t * 60);
    if (step % 3 === 0) {
      const veh = sim.agents.filter(a => a.type !== 'ped' && inField(a));
      const ped = sim.agents.filter(a => a.type === 'ped' && inField(a));
      const C = veh.map(a => corners(a, 2));
      for (let i = 0; i < veh.length; i++) for (let j = i + 1; j < veh.length; j++)
        if (sat(C[i], C[j])) { vv++; vvPairs.add(`${veh[i].m.key}~${veh[j].m.key}@${sim.t.toFixed(1)}`); }
      for (let i = 0; i < veh.length; i++) for (const p of ped)
        if (sat(C[i], corners({ ...p, len: 14, wid: 14 }, 0))) vp++;
      const n = veh.length + ped.length;
      if (sim.t > 3) minOnScreen = Math.min(minOnScreen, n);
      if (sim.t > 25) lastSecObjs = Math.min(lastSecObjs, n);
    }
  }
  const r = { mode, density, seed, actual: sim.actual, vv, vp, backstop: sim.stats.backstop, maxStill: +sim.stats.maxStill.toFixed(1), minOnScreen, last5: lastSecObjs };
  if (verbose && vvPairs.size) r.pairs = [...vvPairs].slice(0, 8);
  return r;
}
module.exports = { run };
if (require.main === module) {
  const [mode = 'all', density = 'all', a = '1', b = '6', v] = process.argv.slice(2);
  const modes = mode === 'all' ? ['priority', 'signal', 'roundabout'] : [mode];
  const dens = density === 'all' ? ['low', 'mid', 'high'] : [density];
  for (const m of modes) for (const d of dens) {
    const rows = [];
    for (let s = +a; s <= +b; s++) rows.push(run(m, d, s, v));
    const avg = k => (rows.reduce((x, r) => x + r.actual[k], 0) / rows.length).toFixed(1);
    const mn = k => Math.min(...rows.map(r => r.actual[k])), mx = k => Math.max(...rows.map(r => r.actual[k]));
    console.log(`${m.padEnd(10)} ${d.padEnd(4)} car ${avg('car')} [${mn('car')}-${mx('car')}]  bike ${avg('bike')} [${mn('bike')}-${mx('bike')}]  ped ${avg('ped')} [${mn('ped')}-${mx('ped')}]  vv ${rows.reduce((x, r) => x + r.vv, 0)} vp ${rows.reduce((x, r) => x + r.vp, 0)} backstop ${rows.reduce((x, r) => x + r.backstop, 0)} maxStill ${Math.max(...rows.map(r => r.maxStill))} minObj ${Math.min(...rows.map(r => r.minOnScreen))}`);
    if (v) rows.filter(r => r.vv || r.vp).slice(0, 3).forEach(r => console.log('   ', JSON.stringify(r)));
  }
}
