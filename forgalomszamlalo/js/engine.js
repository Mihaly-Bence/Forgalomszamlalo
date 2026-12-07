/* Forgalomszámláló – forgalmi motor (DOM-független, determinisztikus)
 * - fix időlépés (1/60 s), seedelt menetrend
 * - követés: az útvonal "folyosójában" előre néző akadályfigyelés
 * - konfliktusok: csomóponti foglalás (kereszteződés), résfigyelés (főút, körforgalom)
 * - zebra: KRESZ 43. § – a gyalogosnak elsőbbsége van, a bekanyarodó/kihajtó jármű is elsőbbséget ad
 * - számolás: csak a számlálókapun ténylegesen áthaladó szereplő, 0 ≤ t ≤ 30 s között
 */
(function (FS) {
  'use strict';
  const G = FS.Geo;
  const DT = 1 / 60;

  function rngFrom(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---------- forgalomsűrűség és menetrend ----------
  // Érkezési ütem (db/s) kategóriánként; a gyalogosok csoportokban (1–3 fő) érkeznek.
  const DENSITY = {
    low:  { car: 0.2, bike: 0.18, ped: 0.2 },    // könnyű: egy 6 éves egyedül is végig tudja követni
    mid:  { car: 0.78, bike: 0.69, ped: 0.55 },
    high: { car: 1.12, bike: 1.00, ped: 0.70 }
  };
  const APPROACH_W = {
    priority:   { W: 0.36, E: 0.36, N: 0.14, S: 0.14 },
    signal:     { W: 0.25, E: 0.25, N: 0.25, S: 0.25 },
    roundabout: { W: 0.25, E: 0.25, N: 0.25, S: 0.25 }
  };
  const PREWARM = 7;        // a menetrend ennyivel a kör előtt kezdődik (nyitóképernyő: teljes előfuttatás)
  const ROUND_START = -2.4; // játékkör: járművek csak ennyivel előbb indulnak → induláskor a pálya szélén járnak
  const PED_START = -4.5;   // gyalogosok: a járdán már közelednek, de a zebrát még nem érik el
  const PLAN_END = 75;   // az eredményképernyő alatt is folyjon tovább a háttérforgalom

  function weightedBag(weights, n, rng) {
    const keys = Object.keys(weights), out = [];
    // kerekített arányos elosztás, majd keverés (kiegyensúlyozott, mégis változatos)
    let acc = 0; const exact = keys.map(k => weights[k] * n);
    const counts = exact.map(Math.floor); let rest = n - counts.reduce((a, b) => a + b, 0);
    const fr = exact.map((e, i) => [e - counts[i] + rng() * 0.01, i]).sort((a, b) => b[0] - a[0]);
    for (let i = 0; i < rest; i++) counts[fr[i % fr.length][1]]++;
    keys.forEach((k, i) => { for (let j = 0; j < counts[i]; j++) out.push(k); });
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  // Sebességszorzó: a könnyű fokozatban mindenki lassabban halad
  const SPEED = { low: 0.78, mid: 1, high: 1 };
  const WAVE = { period: 10, gap: { low: 0.55, mid: 0.48, high: 0.3 } };
  function platoon(t, density) {
    const P = WAVE.period, g = WAVE.gap[density];
    const k = Math.floor(t / P), r = t - k * P;
    return k * P + r * (1 - g);
  }

  function genPlan(mode, density, seed) {
    const rng = rngFrom(seed * 7919 + { priority: 11, signal: 23, roundabout: 37 }[mode] * 104729 + { low: 1, mid: 2, high: 3 }[density]);
    const D = DENSITY[density];
    const ev = [];
    const T0 = -PREWARM, span = PLAN_END - T0;
    for (const type of ['car', 'bike']) {
      const n = Math.round(D[type] * span);
      const aps = weightedBag(APPROACH_W[mode], n, rng);
      for (let i = 0; i < n; i++) {
        let t = T0 + (i + 0.12 + rng() * 0.76) * span / n;
        // Főút–mellékút: a főúton hullámokban érkezik a forgalom (a hullámok között rés nyílik)
        if (mode === 'priority' && (aps[i] === 'W' || aps[i] === 'E')) {
          const lead = type === 'bike' ? 1.1 : 0;          // a lassabb bicikli korábban indul, hogy a hullámmal érkezzen
          t = platoon(t + lead, density) - lead;
        }
        const e = { t, type, approach: aps[i] };
        if (mode === 'roundabout') { const r = rng(); e.exitN = r < 0.3 ? 1 : r < 0.78 ? 2 : 3; }
        else e.turn = rng() < 0.26 ? 'right' : 'straight';
        e.v0f = (0.92 + rng() * 0.16) * SPEED[density];
        ev.push(e);
      }
    }
    // gyalogos csoportok
    const pedTotal = Math.round(D.ped * span);
    let made = 0; const groups = [];
    while (made < pedTotal) { const r = rng(); const size = r < 0.5 ? 1 : r < 0.9 ? 2 : 3; groups.push(Math.min(size, pedTotal - made)); made += size; }
    const zs = weightedBag({ N: 0.25, E: 0.25, S: 0.25, W: 0.25 }, groups.length, rng);
    groups.forEach((size, i) => {
      const t = T0 + (i + 0.1 + rng() * 0.8) * span / groups.length;
      ev.push({ t, type: 'pedGroup', zebra: zs[i], dir: rng() < 0.5 ? 1 : -1, size, v0f: (0.9 + rng() * 0.2) * SPEED[density] });
    });
    ev.sort((a, b) => a.t - b.t);
    return { mode, density, seed, events: ev };
  }

  // ---------- jelzőlámpa ----------
  const SIG = { green: 5.5, yellow: 0.9, allRed: 1.2, walk: 3.2 };
  function signalState(t) {
    const cyc = 2 * (SIG.green + SIG.yellow + SIG.allRed);
    let p = ((t + 3.0) % cyc + cyc) % cyc;            // eltolás: a kör kezdetén már halad a forgalom
    const half = SIG.green + SIG.yellow + SIG.allRed;
    const axis = p < half ? 'EW' : 'NS'; if (p >= half) p -= half;
    if (p < SIG.green) return { axis, stage: 'GREEN', tIn: p, walkAxis: axis, walk: p < SIG.walk };
    if (p < SIG.green + SIG.yellow) return { axis, stage: 'YELLOW', tIn: p - SIG.green, walkAxis: axis, walk: false };
    return { axis, stage: 'ALL_RED', tIn: p - SIG.green - SIG.yellow, walkAxis: axis, walk: false };
  }

  // ---------- szereplők ----------
  const SPEC = {
    car:  { len: 60, wid: 30, v0: 168, acc: 230, dec: 360 },
    bike: { len: 46, wid: 18, v0: 122, acc: 160, dec: 300 },
    ped:  { len: 22, wid: 22, v0: 74, acc: 400, dec: 600 }
  };

  class Sim {
    constructor(layout, plan, opts = {}) {
      this.L = layout; this.plan = plan; this.mode = layout.mode;
      this.hold = !!opts.edgeStart;                 // t < 0 alatt senki nem léphet a csomópontba / zebrára
      this.t = opts.edgeStart ? PED_START : -PREWARM; this.agents = []; this.nextId = 1; this.evIdx = 0; this.pending = [];
      this.actual = { car: 0, bike: 0, ped: 0 }; this.countEvents = [];
      this.roundLen = opts.roundLen || 30; this.counting = opts.counting !== false;
      this.stats = { backstop: 0, maxStill: 0 };
      this.sig = signalState(this.t);
      this.zebraState = {};
      this.acc = 0;
      this.events = opts.edgeStart ? plan.events.filter(e => e.t >= (e.type === 'pedGroup' ? PED_START : ROUND_START)) : plan.events;
    }
    // Előmelegítés: a kör előtti forgalom lefuttatása (számolás nélkül)
    prewarm() { while (this.t < 0 - 1e-9) this.step(); }

    advance(realDt) {      // valós idő → fix lépések
      this.acc += Math.min(realDt, 0.25);
      let n = 0; while (this.acc >= DT && n < 30) { this.step(); this.acc -= DT; n++; }
    }

    spawnFree(path, s0, need) {
      const p = G.at(path, s0);
      for (const b of this.agents) { if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < need * need) return false; }
      return true;
    }
    trySpawn(e) {
      const L = this.L;
      if (e.type === 'pedGroup') {
        const lanes = e.size === 1 ? [0] : e.size === 2 ? [0, 1] : [0, 1, 2];   // a 3. tag a pár mögött halad
        const ps = lanes.map(k => L.peds[`${e.zebra}_${e.dir}_${k}`]);
        for (const pp of ps) if (!this.spawnFree(pp.path, 30, 26) || !this.spawnFree(pp.path, 0, 26)) return false;
        const grp = this.nextId;
        ps.forEach((pp, i) => {
          const a = this.mkAgent('ped', pp.path, e.v0f);
          a.pp = pp; a.group = grp; a.state = 'walk'; a.s = 0; a.zebra = pp.zebra;
          a.gateS = pp.gateS; a.phase = (i * 0.37) % 1; a.waitS = pp.waitS - (i === 2 ? 30 : 0); a.s = i === 2 ? 0 : 30;
          this.place(a); this.agents.push(a);
        });
        return true;
      }
      const key = this.mode === 'roundabout' ? `${e.approach}_${e.exitN}_${e.type}` : `${e.approach}_${e.turn}_${e.type}`;
      const m = L.movements[key];
      const sp = SPEC[e.type];
      if (!this.spawnFree(m.path, 0, sp.len + 26)) return false;
      const a = this.mkAgent(e.type, m.path, e.v0f); a.m = m; a.gateS = m.gateS; a.v = a.v0 * 0.85;
      this.place(a); this.agents.push(a); return true;
    }
    mkAgent(type, path, v0f = 1) {
      const sp = SPEC[type];
      return { id: this.nextId++, type, path, s: 0, v: 0, len: sp.len, wid: sp.wid, v0: sp.v0 * v0f, acc: sp.acc, dec: sp.dec,
        committed: false, ringIn: false, counted: false, still: 0, x: 0, y: 0, h: 0, wait: null, born: this.t };
    }
    place(a) { const q = G.at(a.path, a.s); a.x = q.x; a.y = q.y; a.h = q.h; }

    canStop(a, frontS) {
      const d = frontS - (a.s + a.len / 2);
      if (d < -0.5) return false;
      return d >= (a.v * a.v) / (2 * a.dec * 1.5) - 1;
    }

    // ---- zebrák állapota ----
    updateZebras() {
      const zs = {};
      for (const id of Object.keys(this.L.zebras)) zs[id] = { crossing: 0, waiting: 0, waitingLong: 0 };
      for (const a of this.agents) if (a.type === 'ped') {
        if (a.state === 'cross') zs[a.zebra].crossing++;
        else if (a.state === 'wait' && this.pedPermitted(a.zebra)) { zs[a.zebra].waiting++; if (a.still > 1.2) zs[a.zebra].waitingLong++; }
      }
      this.zebraState = zs;
    }
    pedPermitted(zid) {
      if (this.mode !== 'signal') return true;
      // A zebra a keresztező úton van: É/D karon a K–Ny zöldnél lehet átkelni
      const parallel = (zid === 'N' || zid === 'S') ? 'EW' : 'NS';
      return this.sig.stage === 'GREEN' && this.sig.axis === parallel && this.sig.walk;
    }
    zebraBusy(zid) { const z = this.zebraState[zid]; return z && (z.crossing > 0 || z.waiting > 0); }
    // túloldali zebra: aki átkel, vagy aki már egy ideje vár a járdaszélen (a többi jármű elengedi)
    zebraCrossing(zid) { const z = this.zebraState[zid]; return z && (z.crossing > 0 || z.waitingLong > 0); }

    pedCanStart(p) {
      if (this.hold && this.t < 0) return false;
      if (!this.pedPermitted(p.zebra)) return false;
      const zid = p.zebra, round = this.mode === 'roundabout';
      for (const b of this.agents) {
        if (!b.m) continue;
        const r = b.m.zebraR[zid]; if (!r) continue;
        const front = b.s + b.len / 2, rear = b.s - b.len / 2;
        if (rear > r[1] + 2) continue;                  // már elhaladt
        if (front > r[0] - 3) return false;             // a zebrán vagy közvetlenül előtte
        if (!round && (b.committed || b.reserved)) return false;   // a csomópontban (vagy épp behajt), a zebra felé tart
        let stopF;
        if (round) stopF = (zid === b.m.entryZ) ? b.m.entryStopFront : b.m.exitStopFront;
        else stopF = b.m.entryStopFront;
        if (front > stopF + 1) return false;            // a megállási vonalon túl
        if (!this.canStop(b, stopF)) return false;      // már nem tudna biztonságosan megállni
      }
      return true;
    }

    // ---- kereszteződés szabályai ----
    inBoxConflict(a) {
      const L = this.L;
      for (const b of this.agents) {
        if (b === a || !b.m || !(b.committed || b.reserved)) continue;
        if (b.s - b.len / 2 > b.m.boxOut + 4) continue;
        if (b.m.approach === a.m.approach) continue;
        if (!L.conflicts.has(a.m.mov + '|' + b.m.mov)) continue;
        const cs = L.conflictS && L.conflictS[a.m.key + '|' + b.m.key];
        if (cs && b.s - b.len / 2 > cs[1] + a.wid / 2 + 6) continue;   // a keresztezési pontot már elhagyta
        return true;
      }
      return false;
    }
    // Mellékút: csak akkor indul, ha a főúti jármű később ér a keresztezési ponthoz, mint ahogy ő azt elhagyja
    priorityGapOk(a) {
      const L = this.L;
      for (const b of this.agents) {
        if (b === a || !b.m || b.m.minor || b.committed) continue;
        const cs = L.conflictS[a.m.key + '|' + b.m.key]; if (!cs) continue;
        if (b.wait === 'ped') continue;                 // gyalogos miatt álló főúti jármű nem halad
        const stopC = b.m.entryStopFront - b.len / 2;
        if (stopC - b.s < 45 && b.v < 8) return false;  // a vonalnál indulásra kész
        const d = cs[1] - (b.s + b.len / 2) - a.wid / 2; // a főúti jármű eleje → keresztezési pont
        if (d < -(b.len + a.wid)) continue;
        const etaAcc = d > 0 ? (-b.v + Math.sqrt(b.v * b.v + 2 * b.acc * d)) / b.acc : 0;
        const etaB = Math.min(d > 0 ? d / Math.max(b.v, 1) : 0, etaAcc);
        // a mellékúti jármű ennyi idő alatt hagyja el a pontot (álló helyzetből gyorsítva)
        const dA = cs[0] - a.s + a.len / 2 + b.wid / 2 + 6;
        const tA = (-a.v + Math.sqrt(a.v * a.v + 2 * a.acc * Math.max(0, dA))) / a.acc;
        if (etaB < tA + 0.7) return false;
      }
      return true;
    }
    signalOk(a) {
      const axis = (a.m.approach === 'W' || a.m.approach === 'E') ? 'EW' : 'NS';
      const st = this.sig;
      if (st.axis !== axis) return false;
      if (st.stage === 'GREEN') return st.tIn > 0.35 || true;
      if (st.stage === 'YELLOW') return !this.canStop(a, a.m.entryStopFront);
      return false;
    }

    // ---- körforgalom: szabad-e a behajtás ----
    ringFree(a) {
      const arm = a.m.approach;
      for (const b of this.agents) {
        if (b === a || !b.m || !b.ringIn) continue;
        const sm = b.m.merge[arm]; if (sm === undefined) continue;
        const d = sm - b.s; const need = (a.len + b.len) / 2;
        if (d < -(need + 10)) continue;                 // már elhaladt a behajtás előtt
        if (d < need + 14) return false;                // a behajtási pont közelében van
        const eta = (d - need) / Math.max(b.v, 30);
        if (eta < 1.55) return false;
      }
      return true;
    }

    // ---- követés: akadály keresése a saját útvonal "folyosójában" ----
    leaderLimit(a) {
      const p = a.path;
      const L = Math.min(240, 40 + a.len + (a.v * a.v) / (2 * a.dec));
      const samples = []; for (let x = 6; x <= L; x += 6) samples.push(x);
      const pts = samples.map(x => G.at(p, a.s + x));
      let lim = Infinity;
      for (const b of this.agents) {
        if (b === a) continue;
        if (a.type === 'ped' && b.type !== 'ped') continue;
        if (a.group && a.group === b.group) continue;         // egy csoport tagjai együtt haladnak
        const dx = b.x - a.x, dy = b.y - a.y;
        if (dx * dx + dy * dy > (L + 50) ** 2) continue;
        if (dx * Math.cos(a.h) + dy * Math.sin(a.h) <= 1) continue;   // csak az előttünk lévő számít
        for (let i = 0; i < pts.length; i++) {
          const q = pts[i];
          // B tényleges fél-szélessége a mi haladási irányunkra merőlegesen (ferde helyzetnél nagyobb)
          let thr;
          if (a.type === 'ped' && b.type === 'ped') thr = 15;
          else {
            const rel = b.h - q.h, sn = Math.abs(Math.sin(rel)), cs = Math.abs(Math.cos(rel));
            thr = a.wid / 2 + sn * b.len / 2 + cs * b.wid / 2 + 3;
          }
          if ((q.x - b.x) ** 2 + (q.y - b.y) ** 2 < thr * thr) {
            let dh = Math.cos(b.h - q.h);
            const x = samples[i];
            if (a.m && b.m && a.m.approach === b.m.approach) {
              // azonos irányból érkező, előttünk kanyarodó jármű: egyszerű követés
              lim = Math.min(lim, a.s + x - (a.len / 2 + b.len / 2 + 9));
            } else if (b.type === 'ped' && a.type !== 'ped') {
              lim = Math.min(lim, a.s + x - (a.len / 2 + 10 + b.len / 2));
            } else if (dh > 0.25) {
              lim = Math.min(lim, a.s + x - (a.len / 2 + b.len / 2 + (a.type === 'ped' ? 4 : 9)));
            } else if (a.type !== 'ped' && x < (a.len + b.len) / 2 + 14) {
              // keresztező jármű közvetlenül előttünk: biztonsági fék (nem fordulhatna elő)
              lim = Math.min(lim, a.s + x - (a.len / 2 + b.len / 2 + 2));
              this.stats.backstop++;
              this.stats.lastBackstop = { t: this.t, a: a.m ? a.m.key : a.type, b: b.m ? b.m.key : b.type, ax: a.x, ay: a.y, bx: b.x, by: b.y, x, bh: b.h, qh: q.h };
            }
            break;
          }
        }
      }
      return lim;
    }

    decide(a) {
      let lim = this.leaderLimit(a), vcap = a.v0;
      a.wait = null; a.reserved = false;
      if (a.type === 'ped') {
        const pp = a.pp, waitS = a.waitS;
        if (a.state === 'walk' && a.s < pp.crossStartS) {
          if (a.s + 0.5 >= waitS) {
            if (this.pedCanStart(a)) { a.state = 'cross'; this.zebraState[a.zebra].crossing++; }
            else { a.state = 'wait'; lim = Math.min(lim, waitS); }
          } else if (waitS - a.s < 40 && !this.pedCanStart(a)) {
            lim = Math.min(lim, waitS);
          }
        } else if (a.state === 'wait') {
          if (this.pedCanStart(a)) { a.state = 'cross'; this.zebraState[a.zebra].crossing++; } else lim = Math.min(lim, waitS);
        } else if (a.state === 'cross' && a.s > pp.crossEndS) a.state = 'done';
        if (a.state === 'cross') vcap = a.v0 * 1.15;      // a zebrán kicsit szaporábban lépnek
        return { lim, vcap };
      }
      const m = a.m;
      if (this.hold && this.t < 0) lim = Math.min(lim, m.entryStopFront - a.len / 2);   // indulás előtt a csomópont üres
      if (this.mode !== 'roundabout') {
        const stopC = m.entryStopFront - a.len / 2;
        if (!a.committed) {
          if (m.slowZone && a.s > stopC - 110) vcap = Math.min(vcap, 92);
          if (a.s <= stopC + 0.5) {
            let reason = null;
            // KRESZ 43. §: a zebrán átkelőnek elsőbbsége van. A behajtó oldalon a lelépni készülőt is elengedjük,
            // a túloldali zebránál az átkelés alatt állót (a járdán várakozó megvárja a már bent lévő járművet).
            if (this.zebraBusy(m.entryZ) || this.zebraCrossing(m.exitZ)) reason = 'ped';
            else if (this.mode === 'signal' && !this.signalOk(a)) reason = 'rule';
            else if (this.inBoxConflict(a)) reason = 'conflict';
            else if (this.mode === 'priority' && m.minor && !this.priorityGapOk(a)) reason = 'gap';
            // A stopvonalhoz közel, akadály nélkül: foglalás – az ebben a lépésben később döntők már látják
            if (!reason && m.entryStopFront - (a.s + a.len / 2) < 40) a.reserved = true;
            if (reason) {
              a.wait = reason;
              if (reason === 'rule' && !this.canStop(a, m.entryStopFront) && this.sig.stage !== 'ALL_RED') { /* sárgánál már nem áll meg */ }
              else lim = Math.min(lim, stopC);
            }
          }
        }
      } else {
        const ez = m.entryStopFront - a.len / 2;
        if (a.s <= ez + 0.5 && this.zebraBusy(m.entryZ) && (this.canStop(a, m.entryStopFront) || a.v < 1)) { lim = Math.min(lim, ez); a.wait = 'ped'; }
        if (!a.ringIn) {
          const yc = m.yieldFront - a.len / 2;
          if (a.s > yc - 120) vcap = Math.min(vcap, 98);
          if (a.s <= yc + 0.5 && !this.ringFree(a)) { lim = Math.min(lim, yc); a.wait = a.wait || 'yield'; }
        }
        const xc = m.exitStopFront - a.len / 2;
        if (a.s <= xc + 0.5 && this.zebraBusy(m.exitZ) && (this.canStop(a, m.exitStopFront) || a.v < 1)) { lim = Math.min(lim, xc); a.wait = 'ped'; }
      }
      return { lim, vcap };
    }

    integrate(a, d) {
      const p = a.path;
      let vt = d.vcap;
      // kanyar: előretekintő sebességkorlát
      const look = (a.v * a.v) / (2 * a.dec) + 12;
      for (let x = 0; x <= look; x += 9) {
        const k = Math.min(p.n - 1, Math.max(0, Math.round((a.s + x) / G.STEP)));
        const v = Math.sqrt(p.vl[k] * p.vl[k] + 2 * a.dec * x);
        if (v < vt) vt = v;
      }
      if (d.lim !== Infinity) {
        const dist = d.lim - a.s;
        vt = Math.min(vt, dist > 0 ? Math.sqrt(2 * a.dec * dist) : 0);
      }
      if (vt > a.v) a.v = Math.min(vt, a.v + a.acc * DT);
      else a.v = Math.max(vt, a.v - a.dec * 2.6 * DT);
      let ns = a.s + a.v * DT;
      if (ns > d.lim) { ns = Math.max(a.s, d.lim); a.v = Math.min(a.v, Math.max(0, (ns - a.s) / DT)); }
      a.s = ns;
      a.still = a.v < 2 ? a.still + DT : 0;
    }

    step() {
      const L = this.L;
      if (this.mode === 'signal') this.sig = signalState(this.t);
      // érkezések
      const ev = this.events;
      while (this.evIdx < ev.length && ev[this.evIdx].t <= this.t) this.pending.push(ev[this.evIdx++]);
      if (this.pending.length) this.pending = this.pending.filter(e => !this.trySpawn(e));
      this.updateZebras();
      const ds = this.agents.map(a => this.decide(a));
      this.agents.forEach((a, i) => this.integrate(a, ds[i]));
      const counting = this.counting && this.t >= 0 && this.t < this.roundLen;
      for (const a of this.agents) {
        this.place(a);
        if (a.m) {
          if (!a.committed && this.mode !== 'roundabout' && a.s + a.len / 2 > a.m.entryStopFront + 1) a.committed = true;
          if (this.mode === 'roundabout' && !a.ringIn && a.s + a.len / 2 > a.m.yieldFront + 1) { a.ringIn = true; a.committed = true; }
        }
        if (!a.counted && a.s >= a.gateS) {
          a.counted = true;
          if (counting) { this.actual[a.type]++; this.countEvents.push({ t: this.t, type: a.type, id: a.id }); }
        }
        if (a.still > this.stats.maxStill && this.t > 0 && this.t < this.roundLen) this.stats.maxStill = a.still;
      }
      this.agents = this.agents.filter(a => a.s < a.path.len - 1);
      this.t += DT;
    }
  }

  // Bemutató a kör előtt: egyetlen autó a kiválasztott csomóponton, nyugatról egyenesen át.
  // Ugyanaz a motor és ugyanaz a számlálókapu (gateS) dönti el, mikor "ért át", mint a játékban.
  // A szimulációt addig futtatjuk előre, amíg az autó 'lead' képpontra van a kaputól.
  // Bemutató szereplőnként (bicikli, gyalogos, autó). t: a menetrendbeli indulás (a lámpás csomópontnál úgy, hogy
  // zöldnél / gyalogos zöldnél érjen oda), lead: ennyi képpontra a kaputól kezdődik a látható rész (~3,3 s).
  const DEMO = {
    car:  { lead: { priority: 560, signal: 560, roundabout: 660 }, t: { priority: -5, signal: -4, roundabout: -5 } },
    bike: { lead: { priority: 400, signal: 400, roundabout: 520 }, t: { priority: -5, signal: -4.5, roundabout: -5 } },
    ped:  { lead: { priority: 235, signal: 235, roundabout: 235 }, t: { priority: -6.5, signal: -6.5, roundabout: -6.5 } }
  };
  function demoEvent(mode, type, t) {
    if (type === 'ped') return { t, type: 'pedGroup', zebra: 'S', dir: 1, size: 1, v0f: 1 };
    return mode === 'roundabout' ? { t, type, approach: 'W', exitN: 2, v0f: 1 } : { t, type, approach: 'W', turn: 'straight', v0f: 1 };
  }
  function demoSim(L, type = 'car', opt = {}) {
    const D = DEMO[type], t = opt.t != null ? opt.t : D.t[L.mode], lead = opt.lead != null ? opt.lead : D.lead[L.mode];
    const sim = new Sim(L, { mode: L.mode, density: 'demo', seed: 0, events: [demoEvent(L.mode, type, t)] }, { roundLen: 1e9, counting: false });
    let a = null;
    for (let i = 0; i < 60 * 25; i++) { sim.step(); a = sim.agents[0]; if (a && a.s >= a.gateS - lead) break; }
    return { sim, car: a };
  }

  FS.Engine = { Sim, genPlan, demoSim, signalState, SIG, DENSITY, PREWARM, ROUND_START, DT, SPEC, rngFrom };
})(typeof window !== 'undefined' ? (window.FS = window.FS || {}) : (globalThis.FS = globalThis.FS || {}));
