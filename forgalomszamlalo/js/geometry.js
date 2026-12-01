/* Forgalomszámláló – pályageometria (DOM-független)
 * Világkoordináta = a játéktér logikai pixele (1080 × 1350, 4:5).
 * Jobbra tartó közlekedés, a körforgalomban az óramutatóval ellentétes irány.
 */
(function (FS) {
  'use strict';

  const W = 1080, H = 1350, CX = 540, CY = 675;
  const STEP = 3;            // útvonal mintavétel (px)
  const A_LAT = 330;         // kanyarban megengedett oldalgyorsulás (px/s²)

  // Közös méretek
  const RH = 72;             // úttest fél-szélessége (két sáv, egy-egy irányban)
  const SW = 56;             // járda szélessége
  const OFF = { car: 32, bike: 50 };   // sávon belüli oldalirányú helyzet a középvonaltól
  const ZW = 56;             // zebra hossza a haladás irányában (= járdaszélesség)

  // A közeledési irány neve = honnan jön a jármű. f = haladási irány.
  const DIR = {
    W: { f: [1, 0] }, E: { f: [-1, 0] }, N: { f: [0, 1] }, S: { f: [0, -1] }
  };
  const ARMS = ['N', 'E', 'S', 'W'];
  // Kar kifelé mutató iránya (a középponttól a kar felé)
  const OUT = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
  const ANG = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };
  const right = f => [-f[1], f[0]];
  const armLen = a => (a === 'W' || a === 'E') ? CX : CY;

  // ---------- útvonal-primitívek ----------
  function line(a, b, out) {
    const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let i = (out.length ? 1 : 0); i <= n; i++) {
      const t = i / n; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  }
  function arc(c, r, a0, a1, out) {
    const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r / 2));
    for (let i = 1; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n; out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
    }
    return out;
  }
  function bez(p0, p1, p2, p3, out) {
    const n = 40;
    for (let i = 1; i <= n; i++) {
      const t = i / n, q = 1 - t;
      out.push([q * q * q * p0[0] + 3 * q * q * t * p1[0] + 3 * q * t * t * p2[0] + t * t * t * p3[0],
                q * q * q * p0[1] + 3 * q * q * t * p1[1] + 3 * q * t * t * p2[1] + t * t * t * p3[1]]);
    }
    return out;
  }

  // Egyenletes mintavételű útvonal: x, y, irány, kanyar-sebességkorlát
  function buildPath(raw) {
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const total = cum[cum.length - 1];
    const n = Math.floor(total / STEP) + 1;
    const xs = new Float32Array(n), ys = new Float32Array(n), hs = new Float32Array(n), vl = new Float32Array(n);
    let j = 0;
    for (let k = 0; k < n; k++) {
      const s = k * STEP;
      while (j < cum.length - 2 && cum[j + 1] < s) j++;
      const span = (cum[j + 1] - cum[j]) || 1, t = Math.min(1, Math.max(0, (s - cum[j]) / span));
      xs[k] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * t;
      ys[k] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * t;
    }
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
      hs[k] = Math.atan2(ys[b] - ys[a], xs[b] - xs[a]);
    }
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 4), b = Math.min(n - 1, k + 4);
      let d = hs[b] - hs[a]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const kappa = Math.abs(d) / Math.max(STEP, (b - a) * STEP);
      vl[k] = kappa < 1e-4 ? 9999 : Math.sqrt(A_LAT / kappa);
    }
    return { xs, ys, hs, vl, n, len: (n - 1) * STEP };
  }
  function at(p, s) {
    let f = s / STEP; if (f < 0) f = 0; if (f > p.n - 1) f = p.n - 1;
    const i = Math.floor(f), t = f - i, i2 = Math.min(p.n - 1, i + 1);
    let dh = p.hs[i2] - p.hs[i]; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    return { x: p.xs[i] + (p.xs[i2] - p.xs[i]) * t, y: p.ys[i] + (p.ys[i2] - p.ys[i]) * t, h: p.hs[i] + dh * t };
  }
  // Az útvonal azon s-értéke, ahol a ponthoz legközelebb halad (és a távolság)
  function nearestS(p, x, y, from = 0) {
    let best = 1e9, bs = 0;
    for (let k = Math.floor(from / STEP); k < p.n; k++) {
      const d = (p.xs[k] - x) ** 2 + (p.ys[k] - y) ** 2;
      if (d < best) { best = d; bs = k * STEP; }
    }
    return { s: bs, d: Math.sqrt(best) };
  }
  // Egy karra vetített helyi koordináták: d = távolság a középponttól a kar irányában, l = oldalirány
  function armLocal(arm, x, y, cx, cy) {
    const o = OUT[arm]; const dx = x - cx, dy = y - cy;
    return { d: dx * o[0] + dy * o[1], l: -dx * o[1] + dy * o[0] };
  }
  // Az útvonal mely s-tartományban halad át a kar zebráján
  function zebraRange(p, z) {
    let sIn = null, sOut = null;
    for (let k = 0; k < p.n; k++) {
      const q = armLocal(z.arm, p.xs[k], p.ys[k], z.cx, z.cy);
      if (q.d >= z.d0 && q.d <= z.d1 && Math.abs(q.l) <= z.half + 2) {
        if (sIn === null) sIn = k * STEP; sOut = k * STEP;
      } else if (sIn !== null) break;
    }
    return sIn === null ? null : [sIn, sOut];
  }

  // ---------- zebrák és gyalogos útvonalak ----------
  // A gyalogos a karral párhuzamos úttest járdáján halad, egyenesen átkel a zebrán.
  function makeZebra(arm, dist, cx, cy, roadHalf) {
    return { id: arm, arm, cx, cy, d: dist, d0: dist - ZW / 2, d1: dist + ZW / 2, half: roadHalf };
  }
  function pedPath(z, dir, lat) {
    // dir: +1 = a kar "l" tengelye mentén pozitív irányba halad
    const o = OUT[z.arm]; const perp = [-o[1], o[0]];          // a gyalogos haladási tengelye
    const base = [z.cx + o[0] * (z.d + lat), z.cy + o[1] * (z.d + lat)];
    let a, b;
    if (perp[0] !== 0) {
      const pos = perp[0] * dir > 0;
      a = [pos ? -50 : W + 50, base[1]]; b = [pos ? W + 50 : -50, base[1]];
    } else {
      const pos = perp[1] * dir > 0;
      a = [base[0], pos ? -50 : H + 50]; b = [base[0], pos ? H + 50 : -50];
    }
    const path = buildPath(line(a, b, []));
    const sMid = nearestS(path, base[0], base[1]).s;
    const crossStartS = sMid - z.half, crossEndS = sMid + z.half;
    return { path, startS: 0, waitS: crossStartS - 12, crossStartS, crossEndS, gateS: crossEndS + 6, zebra: z.id, dir, lat };
  }

  // ---------- kereszteződés (főút–mellékút és jelzőlámpás) ----------
  function buildCross(mode) {
    const cx = CX, cy = CY;
    const ZD = RH + SW / 2;                 // zebra a járda vonalában
    const STOP = ZD + ZW / 2 + 12;          // megállási vonal (jármű eleje)
    const zebras = {}; ARMS.forEach(a => zebras[a] = makeZebra(a, ZD, cx, cy, RH));
    const movements = {};
    const P = (f, u, v) => { const r = right(f); return [cx + f[0] * u + r[0] * v, cy + f[1] * u + r[1] * v]; };

    for (const ap of ARMS) {
      const f = DIR[ap].f, r = right(f), L0 = armLen(ap) + 90;
      for (const turn of ['straight', 'right']) {
        for (const type of ['car', 'bike']) {
          const off = OFF[type];
          const raw = [];
          line(P(f, -L0, off), P(f, -RH, off), raw);
          let dest;
          if (turn === 'straight') {
            dest = { W: 'E', E: 'W', N: 'S', S: 'N' }[ap];
            line(P(f, -RH, off), P(f, armLen(dest) + 90, off), raw);
          } else {
            dest = { W: 'S', S: 'E', E: 'N', N: 'W' }[ap];
            const c = P(f, -RH, RH), R = RH - off;
            // helyi (u,v) körív -90° → 0°; világkoordinátába képezve
            const n = 24;
            for (let i = 1; i <= n; i++) {
              const t = -Math.PI / 2 + (Math.PI / 2) * i / n;
              const u = Math.cos(t) * R, v = Math.sin(t) * R;
              raw.push([c[0] + f[0] * u + r[0] * v, c[1] + f[1] * u + r[1] * v]);
            }
            line(P(f, -off, RH), P(f, -off, armLen(dest) + 90), raw);
          }
          const path = buildPath(raw);
          const key = `${ap}_${turn}_${type}`;
          const entry = zebraRange(path, zebras[ap]);
          const exit = zebraRange(path, zebras[dest]);
          const entryStopFront = nearestS(path, ...P(f, -STOP, off)).s;
          const boxIn = nearestS(path, ...P(f, -RH, off)).s;
          // a csomópont (úttestek metszete) elhagyása
          let boxOut = boxIn;
          for (let k = Math.floor(boxIn / STEP) + 2; k < path.n; k++) {
            if (Math.abs(path.xs[k] - cx) > RH + 1 || Math.abs(path.ys[k] - cy) > RH + 1) { boxOut = k * STEP; break; }
          }
          movements[key] = {
            key, mov: `${ap}_${turn}`, approach: ap, turn, dest, type, path,
            zebraR: { [ap]: entry, [dest]: exit },
            entryZ: ap, exitZ: dest, entryStopFront, boxIn,
            boxOut,                                      // a hátsó él ezen túl → kiürítette a csomópontot
            clearS: exit[1] + 2,
            gateS: exit[1] + 14,                         // a jármű közepe itt lépi át a számlálókaput
            minor: mode === 'priority' && (ap === 'N' || ap === 'S'),
            slowZone: mode === 'priority' && (ap === 'N' || ap === 'S')
          };
        }
      }
    }
    // Konfliktus-mátrix mozgásirányonként (a csomóponton belüli szakaszok közelsége alapján)
    const movKeys = [...new Set(Object.values(movements).map(m => m.mov))];
    const conflicts = new Set();
    const boxPts = m => {
      const pts = [];
      for (let s = m.boxIn - 10; s <= m.boxOut + 20; s += 6) { const q = at(m.path, s); pts.push(q); }
      return pts;
    };
    for (let i = 0; i < movKeys.length; i++) for (let j = i + 1; j < movKeys.length; j++) {
      const a = movKeys[i], b = movKeys[j];
      if (a.split('_')[0] === b.split('_')[0]) continue;      // azonos irányból: követéssel kezelve
      let hit = false;
      outer: for (const ta of ['car', 'bike']) for (const tb of ['car', 'bike']) {
        const ma = movements[`${a}_${ta}`], mb = movements[`${b}_${tb}`];
        const pa = boxPts(ma), pb = boxPts(mb);
        for (const p of pa) for (const q of pb) if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 < 36 * 36) { hit = true; break outer; }
      }
      if (hit) { conflicts.add(a + '|' + b); conflicts.add(b + '|' + a); }
    }

    // Pontos keresztezési pontok (útvonal-párokra): az A útvonal első olyan pontja, amely B-hez 34 px-nél közelebb van
    const conflictS = {};
    const mvs = Object.values(movements);
    for (const ma of mvs) for (const mb of mvs) {
      if (ma.approach === mb.approach) continue;
      if (!conflicts.has(ma.mov + '|' + mb.mov)) continue;
      let found = null;
      for (let sa = ma.boxIn - 6; sa <= ma.boxOut + 24 && !found; sa += 3) {
        const p = at(ma.path, sa);
        for (let sb = mb.boxIn - 6; sb <= mb.boxOut + 24; sb += 3) {
          const q = at(mb.path, sb);
          if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 < 34 * 34) { found = [sa, sb]; break; }
        }
      }
      if (found) conflictS[ma.key + '|' + mb.key] = found;
    }

    // Gyalogos útvonalak: zebránként két irány, két oldalsáv (párok számára)
    const peds = {};
    for (const a of ARMS) for (const dir of [1, -1]) {
      // jobbra tartás a járdán: irány szerint eltolva
      for (const k of [0, 1, 2]) {
        const lat = [-18, 6, -6][k] * dir;
        peds[`${a}_${dir}_${k}`] = pedPath(zebras[a], dir, lat);
      }
    }
    // Jelzőlámpák (rajzhoz)
    const signalHeads = ARMS.map(ap => {
      const f = DIR[ap].f; const p = P(f, -(STOP + 44), RH + SW + 18);   // a járdán túl, hogy ne takarja a várakozó gyalogosokat
      return { approach: ap, axis: (ap === 'W' || ap === 'E') ? 'EW' : 'NS', x: p[0], y: p[1], f };
    });
    return { mode, W, H, cx, cy, RH, SW, ZD, ZW, STOP, zebras, movements, conflicts, conflictS, peds, signalHeads, kind: 'cross' };
  }

  // ---------- egysávos körforgalom ----------
  function buildRound() {
    const cx = CX, cy = CY;
    const RI = 74, APRON = 16;               // középsziget + átjárható szegély
    const RIN = RI + APRON;                   // körpálya belső széle
    const RO = RIN + 74;                       // körpálya külső széle (egy sáv)
    const RC = { car: RIN + 36, bike: RIN + 38 };   // haladási sugár – a bicikli is az autósávban halad
    const ZD = RO + 92;                        // zebra: egy autónyi hely a kör és a zebra között
    const STOP = ZD + ZW / 2 + 10;             // behajtó: megállás a zebra előtt
    const YIELD = RO + 6;                      // elsőbbségadás vonala a körpálya szélén
    const EXITSTOP = ZD - ZW / 2 - 8;          // kihajtó: megállás a zebra előtt
    const zebras = {}; ARMS.forEach(a => zebras[a] = makeZebra(a, ZD, cx, cy, RH));
    const DELTA = 0.62, DELTA_X = 0.74;        // be-/kihajtás szöge a kar tengelyétől
    const movements = {};
    const P = (f, u, v) => { const r = right(f); return [cx + f[0] * u + r[0] * v, cy + f[1] * u + r[1] * v]; };
    const order = ['E', 'N', 'W', 'S'];        // az óramutatóval ellentétes sorrend a képernyőn (csökkenő szög)
    const mergePts = {};
    for (const ap of ARMS) {
      const f = DIR[ap].f, L0 = armLen(ap) + 90;
      for (const exitN of [1, 2, 3]) for (const type of ['car', 'bike']) {
        const off = type === 'bike' ? 42 : OFF.car, R = RC[type];
        const dest = order[(order.indexOf(ap) + exitN) % 4];
        const th0 = ANG[ap] - DELTA, th1 = ANG[dest] + DELTA_X;
        let travel = th0 - th1; while (travel <= 0.2) travel += 2 * Math.PI; while (travel > 2 * Math.PI) travel -= 2 * Math.PI;
        const raw = [];
        const pA = P(f, -L0, off), pB = P(f, -(RO + 46), off);
        line(pA, pB, raw);
        const M = [cx + Math.cos(th0) * R, cy + Math.sin(th0) * R];
        const tan0 = [Math.sin(th0), -Math.cos(th0)];     // csökkenő szög irányú érintő
        bez(pB, [pB[0] + f[0] * 36, pB[1] + f[1] * 36], [M[0] - tan0[0] * 34, M[1] - tan0[1] * 34], M, raw);
        arc([cx, cy], R, th0, th0 - travel, raw);
        const X = [cx + Math.cos(th1) * R, cy + Math.sin(th1) * R];
        const tan1 = [Math.sin(th1), -Math.cos(th1)];
        const fo = OUT[dest];                                 // kifelé haladás iránya
        const ro = right(fo);
        const q0 = [cx + fo[0] * (RO + 52) + ro[0] * off, cy + fo[1] * (RO + 52) + ro[1] * off];
        bez(X, [X[0] + tan1[0] * 40, X[1] + tan1[1] * 40], [q0[0] - fo[0] * 40, q0[1] - fo[1] * 40], q0, raw);
        const q1 = [cx + fo[0] * (armLen(dest) + 90) + ro[0] * off, cy + fo[1] * (armLen(dest) + 90) + ro[1] * off];
        line(q0, q1, raw);
        const path = buildPath(raw);
        const key = `${ap}_${exitN}_${type}`;
        const entry = zebraRange(path, zebras[ap]);
        const exit = zebraRange(path, zebras[dest]);
        const yieldFront = nearestS(path, ...P(f, -YIELD, off)).s;
        const ringIn = nearestS(path, M[0], M[1]).s;
        const ringOut = nearestS(path, X[0], X[1], ringIn + 10).s;
        if (type === 'car') mergePts[ap] = { x: M[0], y: M[1], th: th0 };
        movements[key] = {
          key, mov: `${ap}_${exitN}`, approach: ap, exitN, dest, type, path,
          zebraR: { [ap]: entry, [dest]: exit }, entryZ: ap, exitZ: dest,
          entryStopFront: nearestS(path, ...P(f, -STOP, off)).s,
          yieldFront, ringIn, ringOut,
          exitStopFront: exit[0] - 6,
          clearS: exit[1] + 2, gateS: exit[1] + 14,
          slowZone: true, merge: {}
        };
      }
    }
    // Minden útvonalra: hol halad át az egyes behajtók összefésülődési pontján (ha áthalad)
    for (const m of Object.values(movements)) {
      for (const a of ARMS) {
        const M = mergePts[a];
        const r = nearestS(m.path, M.x, M.y);
        if (r.d < 22 && r.s >= m.ringIn - 30) m.merge[a] = r.s;
      }
    }
    const peds = {};
    for (const a of ARMS) for (const dir of [1, -1]) for (const k of [0, 1, 2]) {
      const lat = [-18, 6, -6][k] * dir;
      peds[`${a}_${dir}_${k}`] = pedPath(zebras[a], dir, lat);
    }
    return { mode: 'roundabout', kind: 'round', W, H, cx, cy, RH, SW, ZW, RI, RIN, RO, RC, ZD, STOP, YIELD, zebras, movements, peds, mergePts, signalHeads: [] };
  }

  function buildLayout(mode) {
    return mode === 'roundabout' ? buildRound() : buildCross(mode);
  }

  FS.Geo = { W, H, CX, CY, STEP, RH, SW, ZW, OFF, ARMS, OUT, DIR, at, nearestS, buildPath, buildLayout, armLocal };
})(typeof window !== 'undefined' ? (window.FS = window.FS || {}) : (globalThis.FS = globalThis.FS || {}));
