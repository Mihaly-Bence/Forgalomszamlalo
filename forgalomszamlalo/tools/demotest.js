// A kör előtti bemutatók ellenőrzése (bicikli, gyalogos, autó): node tools/demotest.js
const fs = require('fs'), path = require('path'), vm = require('vm');
globalThis.FS = {};
for (const f of ['geometry.js', 'engine.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
function run(mode, type, opt) {
  const L = FS.Geo.buildLayout(mode);
  const { sim, car } = FS.Engine.demoSim(L, type, opt);
  if (!car) return null;
  const t0 = sim.t, start = [Math.round(car.x), Math.round(car.y)]; let minV = 1e9, tHit = null, stopped = 0;
  while (sim.t < t0 + 12) {
    sim.step(); minV = Math.min(minV, car.v); if (car.v < 1) stopped += 1 / 60;
    if (car.counted && tHit === null) { tHit = sim.t - t0; break; }
  }
  return { start, tHit, minV, v0: car.v0, stopped };
}
module.exports = run;
if (require.main === module) for (const mode of ['priority', 'signal', 'roundabout']) for (const type of ['bike', 'ped', 'car']) {
  const r = run(mode, type);
  console.log(mode.padEnd(10), type.padEnd(4), 'start', r.start, 'hit after', r.tHit && r.tHit.toFixed(2), 's  minV', r.minV.toFixed(0), '/', r.v0.toFixed(0), 'stopped', r.stopped.toFixed(1));
}
