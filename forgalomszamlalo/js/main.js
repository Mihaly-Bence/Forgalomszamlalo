/* Forgalomszámláló – állapotgép, bemenet, fő ciklus
 * ATTRACT (bemutató) → DENSITY (forgalomsűrűség) → SELECT (csomópont) → DEMO (csak nyitóképernyőről: bicikli, gyalogos, autó átér) → COUNTDOWN (3-2-1) → PLAY (30 s) → RESULTS → (tétlenség) ATTRACT
 */
(function (FS) {
  'use strict';
  const cfg = FS.Config, UI = FS.UI, T = FS.Content, E = FS.Engine, A = FS.Audio;
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('scene');
  const R = new FS.Render.Renderer(canvas);
  R.debug = cfg.debug;
  if (cfg.kiosk) document.body.classList.add('kiosk');

  const layouts = {};
  const layout = m => layouts[m] || (layouts[m] = FS.Geo.buildLayout(m));

  // ---------- méretezés: 1080×1920 színpad a képernyőhöz igazítva ----------
  function fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const k = Math.min(vw / 1080, vh / 1920);
    stage.style.transform = `translate(${(vw - 1080 * k) / 2}px, ${(vh - 1920 * k) / 2}px) scale(${k})`;
    R.resize(k * (window.devicePixelRatio || 1));
  }
  window.addEventListener('resize', fit); fit();

  // ---------- forgatókönyv választása ----------
  let lastSeed = {};
  function pickSeed(mode, density) {
    const bank = cfg.seeds && cfg.seeds[mode] && cfg.seeds[mode][density];
    if (bank && bank.length) {
      let s; do { s = bank[Math.floor(Math.random() * bank.length)]; } while (bank.length > 1 && s === lastSeed[mode + density]);
      lastSeed[mode + density] = s; return s;
    }
    return 1 + Math.floor(Math.random() * 1000);
  }
  function newSim(mode, density, seed, counting = true) {
    const sim = new E.Sim(layout(mode), E.genPlan(mode, density, seed), { roundLen: cfg.roundSec, counting, edgeStart: counting });
    sim.prewarm(); return sim;
  }

  // ---------- állapot ----------
  const S = {
    state: 'attract', density: null, mode: null, sim: null, user: { bike: 0, ped: 0, car: 0 },
    tState: 0, lastInput: 0, attractMode: 'priority', attractT: 0, lastTick: 99, cdShown: 0, result: null,
    demo: { bike: 0, ped: 0, car: 0 }, demoIdx: 0, demoQueue: [], prevRatio: null,
    lockUntil: 0, mashShown: false, recent: [], recentBtn: { blue: [], green: [], red: [] }
  };
  // gombzár: ennyi ideig minden gombnyomást figyelmen kívül hagyunk
  function lockInput(sec) { S.lockUntil = performance.now() + sec * 1000; UI.cooldown(sec); }
  const BTN_OF = { bike: 'blue', ped: 'green', car: 'red' };

  // Bemutató a nyitóképernyőn: valódi áthaladásokra "nyomnak" a rajzolt kezek
  function newDemo(mode) {
    S.attractMode = mode; S.attractT = 0;
    const sim = new E.Sim(layout(mode), E.genPlan(mode, 'mid', 1 + Math.floor(Math.random() * 50)), { roundLen: 1e9, counting: true });
    sim.prewarm(); S.sim = sim;
    S.demo = { bike: 0, ped: 0, car: 0 }; S.demoIdx = sim.countEvents.length; S.demoQueue = [];
  }

  function enterAttract() {
    canvas.style.transform = '';
    S.previews = null;
    S.state = 'attract'; S.tState = 0; S.density = null; S.mode = null; S.prevRatio = null;
    S.lastMode = null;                                   // a nyitóképernyő után mindig van gyakorlás
    A.Narrator.stop();
    newDemo('priority');
    UI.setState('attract'); UI.topAttract(); UI.barDemo(S.demo); UI.ovAttract(S.attractMode, false);
    S.mashShown = false; UI.cooldownClear(); S.lockUntil = 0;
    A.Ambient.set(0.6);
  }
  function enterDensity() {
    S.state = 'density'; S.tState = 0;
    UI.setState('density'); UI.topDensity(); UI.barDomes(); UI.ovDensity();
    lockInput(cfg.menuCooldownSec);
  }
  function enterSelect(density) {
    S.state = 'select'; S.tState = 0; S.density = density;
    UI.setState('select'); UI.topSelect(density); UI.barDomes();
    lockInput(cfg.menuCooldownSec);
    const cvs = UI.ovSelect();
    S.previews = Object.entries(cvs).map(([m, cv]) => {
      const r = new FS.Render.Renderer(cv); r.resize(0.5);
      return { r, sim: newSim(m, density, 1 + Math.floor(Math.random() * 50), false) };
    });
    A.Ambient.set(0.6);
  }
  // Gyakorlás vagy rögtön 3-2-1: gyakorlás mindig van, ha a játékos más kereszteződést választ, mint az előző
  // lejátszott körben, vagy ha közben a nyitóképernyőn járt. Csak akkor marad el, ha a nyitóképernyő érintése
  // nélkül ugyanazt a kereszteződést választja még egyszer (akár az eredményképernyőről, akár a választóból).
  function startRound(mode) {
    if (mode === S.lastMode) enterCountdown(mode); else enterDemo(mode);
  }
  // Bemutató a kiválasztott csomóponton: egymás után egy bicikli,
  // egy gyalogos és egy autó halad át. Abban a pillanatban, amikor a motor számlálókapuja szerint "átért"
  // (ugyanaz a szabály, mint játékban), fölötte +1 jelenik meg, a megfelelő dómgomb lenyomódik, és a számlálója
  // 0-ról 1-re ugrik. A bemutató semmit nem ír a játékos számlálóiba; utána indul a 3-2-1.
  function enterDemo(mode) {
    S.previews = null; A.Narrator.stop();
    S.state = 'demo'; S.tState = 0; S.mode = mode;
    S.tut = { list: cfg.demoOrder.slice(), k: 0 };
    UI.setState('demo'); UI.topClock(mode, S.density); UI.setClock(cfg.roundSec, 1, false);
    UI.barCounters({ bike: 0, ped: 0, car: 0 });
    startDemoSeg(0);
  }
  function startDemoSeg(k) {
    S.tut.k = k; S.segT = 0;
    const type = S.tut.list[k], L = layout(S.mode);
    const base = E.demoSim(L, type);            // alap hossz; a 2. és 3. szereplő rövidebben közelít
    const d = k === 0 ? base : E.demoSim(L, type, { lead: (base.car.gateS - base.car.s) * cfg.demoLaterLead });
    S.sim = d.sim; S.demoCar = d.car; S.demoHitAt = 0; S.demoType = type;
    const g = FS.Geo.at(d.car.path, d.car.gateS);
    S.demoGate = { x: g.x, y: g.y, h: g.h, alpha: k === 0 ? 0 : 1, hit: 0 };
    S.demoSpot = { x: d.car.x, y: d.car.y, r: 820, amt: k === 0 ? 0 : 1, ring: 0, gx: g.x, gy: g.y, gr: 52 };
    S.demoPlus = null; S.demoWaitAt = 0; S.demoAsk = null;
    S.demoZoomAt = [g.x, g.y];   // a ráközelítés a célvonal körül: ott marad a helyén, ahol átér
    UI.ovDemo(BTN_OF[type]);
  }
  const DEMO_COL = { bike: '#1d6be0', ped: '#149a4c', car: '#e3342b' };
  // a gyakorló gombnyomás elfogadása (auto: senki nem nyomott, a kéz nyomja meg)
  function demoConfirm(auto) {
    const now = performance.now(), c = S.demoCar, btn = BTN_OF[S.demoType];
    S.demoHitAt = now; S.demoAsk = null;
    S.demoPlus = { x: c.x, y: c.y, t: 0, col: DEMO_COL[S.demoType] };
    UI.demoHit(btn, auto);
  }
  // gombnyomás a bemutató alatt: csak a saját szereplő gombja számít, és csak amikor az már átért
  function demoPress(btn) {
    const target = BTN_OF[S.demoType];
    if (S.demoHitAt) return;
    if (!S.demoWaitAt) { if (btn === target) UI.demoEarly(); return; }
    if (btn === target) { A.Sfx.press(btn); demoConfirm(false); }
    else UI.demoWrong(btn, target);
  }
  function enterCountdown(mode) {
    canvas.style.transform = '';
    S.previews = null; UI.cooldownClear(); S.lockUntil = 0;
    A.Narrator.stop();
    S.state = 'countdown'; S.tState = 0; S.mode = mode; S.cdShown = 0;
    S.user = { bike: 0, ped: 0, car: 0 };
    S.sim = newSim(mode, S.density, pickSeed(mode, S.density), true);
    UI.setState('countdown'); UI.topClock(mode, S.density); UI.setClock(cfg.roundSec, 1, false); UI.barCounters(S.user);
    UI.ovCountdown(cfg.countdownSec); A.Sfx.count(1);
    A.Ambient.set(1);
  }
  function enterPlay() {
    S.lastMode = S.mode;                                 // ezt a kereszteződést már lejátszotta
    S.state = 'play'; S.tState = 0; S.lastTick = 99;
    UI.setState('play'); UI.ovGo(); A.Sfx.count(0);
  }
  function enterResults() {
    S.state = 'results'; S.tState = 0; S.lastInput = performance.now();
    const actual = { ...S.sim.actual }, user = { ...S.user };
    const rating = T.rating(user, actual, S.prevRatio);
    S.prevRatio = rating.ratio;
    const facts = T.FACTS.filter(f => f.modes.includes(S.mode));
    const fact = facts[Math.floor(Math.random() * facts.length)];
    const lessonId = `lesson_${S.mode}_${S.density}`;
    S.result = { user, actual, rating, fact, lesson: T.LESSONS[S.mode][S.density], lessonId, seed: S.sim.plan.seed, events: S.sim.countEvents.slice() };
    UI.setState('results'); UI.topResults(S.mode, S.density); UI.barModes(); UI.ovResults(S.result);
    lockInput(cfg.resultsCooldownSec);
    setTimeout(() => { if (S.state === 'results') UI.againReady(true); }, cfg.resultsCooldownSec * 1000);
    A.Sfx.end(); setTimeout(() => A.Sfx.result(), 900);
    A.Ambient.set(0.45);
    // felolvasás: értékelés → tanulság → érdekesség
    setTimeout(() => {
      if (S.state !== 'results') return;
      A.Narrator.speak([
        { id: rating.id, text: `${rating.title} ${rating.text}` },
        { id: lessonId, text: S.result.lesson },
        { id: fact.id, text: fact.text }
      ], id => UI.markSpeaking(id));
    }, 1500);
    if (window.console) console.info('[forgalomszámláló] eredmény', JSON.stringify({ mode: S.mode, density: S.density, seed: S.result.seed, user, actual }));
  }

  // ---------- bemenet ----------
  const lastPress = { blue: 0, green: 0, red: 0 };
  // Túl gyors nyomkodás: vissza a kezdőképernyőre, rövid zárral
  function mashOut() {
    enterAttract();
    S.mashShown = true; UI.ovAttract(S.attractMode, true);
    lockInput(cfg.mash.lockSec); S.recent = []; S.recentBtn = { blue: [], green: [], red: [], back: [] };
  }
  // Vissza gomb: hova lép vissza az adott állapotból (null: itt nem használható)
  function backTarget() {
    switch (S.state) {
      case 'density': return { label: 'Vissza az elejére', go: () => enterAttract() };
      case 'select': return { label: 'Vissza: Forgalom', go: () => enterDensity() };
      case 'demo': case 'countdown': return { label: 'Vissza: Kereszteződés', go: () => enterSelect(S.density) };
      case 'results': return { label: 'Vissza: Forgalom', go: () => enterDensity() };
      default: return null;
    }
  }
  function press(btn) {
    const now = performance.now();
    if (now - lastPress[btn] < cfg.minPressGapMs) return;   // pergésmentesítés
    lastPress[btn] = now; S.lastInput = now;
    A.Sfx.unlock();
    // minden nyomás számít a nyomkodás-figyelésbe (a zár alatti is)
    const win = cfg.mash.windowSec * 1000;
    S.recent.push(now); while (S.recent.length && now - S.recent[0] > win) S.recent.shift();
    const rb = S.recentBtn[btn] || (S.recentBtn[btn] = []); rb.push(now); while (rb.length && now - rb[0] > win) rb.shift();
    if (S.state === 'play') {
      const P = cfg.mash.play, cat = UI.CAT_OF[btn];
      const real = S.sim.countEvents.filter(e => e.type === cat && e.t > S.sim.t - P.realWindowSec).length;
      if (rb.length - real >= P.excess || S.recent.length >= P.total) { mashOut(); return; }
    } else if (S.recent.length >= cfg.mash.presses && S.state !== 'attract') { mashOut(); return; }
    if (S.recent.length >= cfg.mash.presses && S.state === 'attract') {
      if (!S.mashShown) { mashOut(); return; }
      lockInput(cfg.mash.lockSec); S.recent = []; return;   // tovább nyomkodja: a zár újraindul
    }
    if (now < S.lockUntil) return;                       // gombzár
    if (btn === 'back') {
      const t = backTarget(); if (!t) return;
      A.Sfx.choose('back'); UI.backGo(); canvas.style.transform = ''; A.Narrator.stop(); t.go(); return;
    }
    switch (S.state) {
      case 'attract': A.Sfx.choose(btn); UI.flash(btn); enterDensity(); break;
      case 'density': A.Sfx.choose(btn); UI.flash(btn); enterSelect(UI.DENS_OF[btn]); break;
      case 'select': A.Sfx.choose(btn); UI.markChosen(btn); { const m = UI.MODE_OF[btn]; setTimeout(() => startRound(m), 260); S.state = 'locked'; S.lockedFrom = 'select'; } break;
      case 'demo': demoPress(btn); break;                    // gyakorlás: a játékos számlálóiba nem ír
      case 'countdown': case 'locked': break;              // visszaszámlálás alatt nem számol
      case 'play': {
        const c = UI.CAT_OF[btn]; S.user[c]++; UI.pop(btn, S.user[c]); A.Sfx.press(btn); break;
      }
      case 'results': A.Sfx.choose(btn); UI.markChosen(btn); { const m = UI.MODE_OF[btn]; setTimeout(() => startRound(m), 260); S.state = 'locked'; S.lockedFrom = 'results'; } break;
    }
  }
  const keyMap = {};
  for (const [b, ks] of Object.entries(cfg.keys)) ks.forEach(k => keyMap[k] = b);
  window.addEventListener('keydown', e => {
    if (e.key === 'd' || e.key === 'D') { R.debug = !R.debug; return; }
    if (e.repeat) return;                                  // nyomva tartás = egy számolás
    const b = keyMap[e.key]; if (b) { e.preventDefault(); press(b); }
  });
  // beágyazott bemutatóból (bemutato.html) érkező gombnyomások
  window.addEventListener('message', e => { const b = e.data && e.data.fsPress; if (b === 'blue' || b === 'green' || b === 'red' || b === 'back') press(b); });
  document.querySelectorAll('#devpad .dome').forEach(el => el.addEventListener('pointerdown', e => { e.preventDefault(); press(el.dataset.btn); }));

  // ---------- fő ciklus ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    { const t = backTarget(); UI.backBar(t ? t.label : 'Vissza', !!t && now >= S.lockUntil); }
    S.tState += dt;
    A.Ambient.update(dt);
    switch (S.state) {
      case 'attract': {
        S.sim.advance(dt); S.attractT += dt;
        // új áthaladás → kis reakcióidő után a kéz megnyomja a megfelelő gombot
        const ev = S.sim.countEvents;
        while (S.demoIdx < ev.length) { S.demoQueue.push({ at: now + 250 + Math.random() * 250, type: ev[S.demoIdx++].type }); }
        while (S.demoQueue.length && S.demoQueue[0].at <= now) {
          const e = S.demoQueue.shift(); S.demo[e.type]++; UI.demoPress(BTN_OF[e.type], S.demo[e.type]);
        }
        if (S.attractT > cfg.attractCycleSec) {           // csomópontváltás → a számlálók nullázódnak
          const order = ['priority', 'signal', 'roundabout'];
          newDemo(order[(order.indexOf(S.attractMode) + 1) % 3]);
          UI.barDemo(S.demo); UI.ovAttract(S.attractMode, S.mashShown);
        }
        if (S.mashShown && now > S.lockUntil) { S.mashShown = false; UI.ovAttract(S.attractMode, false); }
        break;
      }
      case 'density':                                      // választó képernyőkön a háttér forgalma áll
        if (now - S.lastInput > cfg.selectTimeoutSec * 1000) enterAttract();
        break;
      case 'select':
        if (S.previews) for (const p of S.previews) { p.sim.advance(dt); p.r.frame(p.sim); }
        if (now - S.lastInput > cfg.selectTimeoutSec * 1000) enterAttract();
        break;
      case 'locked': if (S.sim && S.lockedFrom === 'results') S.sim.advance(dt); break;
      case 'demo': {
        // gyakorlás: amikor a szereplő átért, megáll és vár a gyerek gombnyomására
        const waiting = S.demoWaitAt && !S.demoHitAt;
        if (!waiting) S.sim.advance(dt);
        S.segT += dt;
        const k = S.tut.k, last = k === S.tut.list.length - 1, T = S.segT;
        const g = S.demoGate; g.alpha = k === 0 ? Math.min(1, T / 0.4) : 1;
        const c = S.demoCar;
        if (!S.demoWaitAt && c.counted) {
          S.demoWaitAt = now; S.demoAsk = { x: c.x, y: c.y, t: 0, col: DEMO_COL[S.demoType] };
          UI.demoAsk(BTN_OF[S.demoType]);
        }
        if (S.demoAsk) S.demoAsk.t = (now - S.demoWaitAt) / 1000;
        if (waiting && now - S.demoWaitAt > cfg.practiceWaitMs) demoConfirm(true);   // ha senki nem nyom, a kéz megmutatja
        if (S.demoHitAt) g.hit = Math.max(0, 1 - (now - S.demoHitAt) / 700);
        if (S.demoPlus) { S.demoPlus.t = (now - S.demoHitAt) / 1000; S.demoPlus.x = c.x; S.demoPlus.y = c.y; }
        // fókusz: (első szereplőnél) előbb normál kép, majd a környezet elszürkül; a látott terület a szereplő köré
        // szűkül. Gombnyomás után a kör kitágul; az utolsó után a szürkítés is feloldódik, és jön a 3-2-1.
        const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
        const hold = last ? cfg.demoHoldMs : cfg.demoStepHoldMs;
        const out = S.demoHitAt ? ease((now - S.demoHitAt - hold + 600) / 550) : 0;
        const sp = S.demoSpot;
        sp.x = c.x; sp.y = c.y; sp.gx = g.x; sp.gy = g.y;
        const narrow = (k === 0 ? ease((T - 0.7) / 1.0) : ease((T - 0.05) / 0.7)) * (1 - out);
        sp.r = 820 + ((S.demoType === 'ped' ? 100 : 125) - 820) * narrow; sp.ring = narrow;
        sp.amt = (k === 0 ? ease((T - 0.35) / 0.6) : 1) * (last ? 1 - out : 1);
        // enyhe ráközelítés a fókusszal együtt (a szereplő és a célvonal közé)
        const z = 1 + 0.35 * narrow;
        canvas.style.transformOrigin = `${S.demoZoomAt[0]}px ${S.demoZoomAt[1]}px`;
        canvas.style.transform = `scale(${z.toFixed(4)})`;
        if ((S.demoHitAt && now - S.demoHitAt > hold) || (!S.demoWaitAt && T > 9)) { if (last) enterCountdown(S.mode); else startDemoSeg(k + 1); }
        break;
      }
      case 'countdown': {
        const left = cfg.countdownSec - S.tState;
        const n = Math.ceil(left);
        if (left <= 0) enterPlay();
        else if (n !== S.cdShown) { S.cdShown = n; UI.ovCountdown(n); if (n < cfg.countdownSec) A.Sfx.count(n); }
        break;
      }
      case 'play': {
        S.sim.advance(dt);
        const remain = cfg.roundSec - S.sim.t;
        const late = remain <= cfg.lastSeconds;
        UI.setClock(remain, remain / cfg.roundSec, late); UI.playGuide(remain, late);
        const sec = Math.ceil(remain);
        if (late && sec < S.lastTick && sec > 0) { S.lastTick = sec; A.Sfx.tick(); }
        if (S.sim.t >= cfg.roundSec) enterResults();
        break;
      }
      case 'results':
        S.sim.advance(dt);                                 // a háttér tovább mozog, a számolás már lezárt
        if (now - S.lastInput > cfg.resultsIdleSec * 1000) enterAttract();
        break;
    }
    const frozen = S.state === 'density' || S.state === 'select' || (S.state === 'locked' && S.lockedFrom === 'select');
    if (S.sim) R.frame(S.sim, { frozen, gate: S.state === 'demo' ? S.demoGate : null, spot: S.state === 'demo' ? S.demoSpot : null, plus: S.state === 'demo' ? S.demoPlus : null, ask: S.state === 'demo' ? S.demoAsk : null });
    requestAnimationFrame(loop);
  }

  // Felkészülés: betűtípus betöltése után indul
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  A.Ambient.init();
  ready.then(() => { enterAttract(); requestAnimationFrame(loop); });

  // tesztelési horog
  FS.App = { S, press, enterAttract };
})(window.FS = window.FS || {});
