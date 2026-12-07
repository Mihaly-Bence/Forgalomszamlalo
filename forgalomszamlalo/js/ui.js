/* Forgalomszámláló – képernyők (DOM). Az alsó sáv mindig a három fizikai gomb aktuális jelentését mutatja. */
(function (FS) {
  'use strict';
  const T = FS.Content;
  const cfg = () => FS.Config;
  // hibátlan eredmény: csillag a cím mellett és konfetti
  const STAR = `<svg class="star" viewBox="0 0 100 100" aria-label="csillag"><path d="M50 5 L62.4 35.6 L95.1 37.8 L69.9 58.6 L77.9 90.5 L50 73 L22.1 90.5 L30.1 58.6 L4.9 37.8 L37.6 35.6 Z" fill="#ffc21a" stroke="#c98a00" stroke-width="5" stroke-linejoin="round"/></svg>`;
  function confetti() {
    const cols = ['#1d6be0', '#149a4c', '#e3342b', '#ffc21a', '#ffffff'];
    let h = '';
    for (let i = 0; i < 90; i++) {
      const w = 12 + Math.random() * 14, x = Math.random() * 100, d = Math.random() * 0.9, t = 2.6 + Math.random() * 1.6, r = Math.round(Math.random() * 720 - 360);
      h += `<i style="left:${x.toFixed(1)}%;width:${w.toFixed(0)}px;height:${(w * 0.45).toFixed(0)}px;background:${cols[i % cols.length]};animation-delay:${d.toFixed(2)}s;animation-duration:${t.toFixed(2)}s;--r:${r}deg"></i>`;
    }
    return `<div class="confetti" aria-hidden="true">${h}</div>`;
  }
  const COLOR_WORD = { blue: 'kék', green: 'zöld', red: 'piros' };
  const COLOR_ACC = { blue: 'kéket', green: 'zöldet', red: 'pirosat' };
  const WATCH = { blue: 'Figyeld a biciklit!', green: 'Figyeld a gyalogost!', red: 'Figyeld az autót!' };

  const ICON = {
    bike: `<svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="30" r="10"/><circle cx="51" cy="30" r="10"/><path d="M13 30 L23 12 H43 L51 30 M23 12 L31 30 H13 M43 12 L31 30 M20 7 H28 M43 12 L40 5 H47"/></svg>`,
    ped: `<svg viewBox="0 0 44 64" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><circle cx="25" cy="8" r="5.5" fill="currentColor" stroke="none"/><path d="M24 19 L19 38 M23 21 L13 30 M24 21 L33 29 M19 38 L11 58 M19 38 L29 46 L31 58"/></svg>`,
    car: `<svg viewBox="0 0 68 44" fill="currentColor"><path d="M6 31 C6 25 9 22 15 21 L21 10 C22.5 7.5 24.5 6.5 27.5 6.5 H41 C44 6.5 46 7.5 47.5 10 L53 21 C59 22 62 25 62 31 V35 H6 Z"/><path d="M24 12 H33 V20 H20 Z M36 12 H44 L48 20 H36 Z" fill="var(--tile, #e3342b)"/><circle cx="18" cy="36" r="6.5" stroke="var(--tile, #e3342b)" stroke-width="3"/><circle cx="50" cy="36" r="6.5" stroke="var(--tile, #e3342b)" stroke-width="3"/></svg>`,
    watch: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"><circle cx="32" cy="36" r="22"/><path d="M26 6 H38 M32 6 V14 M32 36 L32 23 M50 16 L54 12"/></svg>`,
    // csomópont-piktogramok (útjelzés-szerű vonalrajz)
    priority: `<svg viewBox="0 0 96 80" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 40 H92" stroke-width="16"/><path d="M48 4 V76" stroke-width="8"/><path d="M60 12 L76 12 L68 26 Z" fill="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`,
    signal: `<svg viewBox="0 0 96 80" fill="none" stroke="currentColor" stroke-width="5"><rect x="33" y="3" width="30" height="74" rx="9"/><circle cx="48" cy="18" r="7.5" fill="currentColor"/><circle cx="48" cy="40" r="7.5"/><circle cx="48" cy="62" r="7.5"/></svg>`,
    roundabout: `<svg viewBox="0 0 96 80" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M48 14 A26 26 0 0 0 23.5 31"/><path d="M26.5 56 A26 26 0 0 0 69.5 54"/><path d="M73 32 A26 26 0 0 0 55 15"/><path d="M17 26 L23.5 31.5 L29 24"/><path d="M63 60 L69.5 54 L72 62"/><path d="M57 7 L55 15 L63 17"/></svg>`,
    hand: `<svg viewBox="0 0 90 124"><path d="M22 0 H70 V24 H22 Z" fill="var(--sleeve,#ffb01f)"/><path d="M20 24 C15 42 15 60 24 68 L35 72 L35 112 C35 121 50 121 50 112 L50 68 L62 66 C72 62 76 50 74 36 L72 24 Z" fill="var(--skin,#f1c7a0)" stroke="#4d3324" stroke-width="3.5" stroke-linejoin="round"/><path d="M52 66 C58 72 66 70 68 62 M58 56 C64 60 72 56 72 48" fill="none" stroke="#4d3324" stroke-width="3" stroke-linecap="round"/><path d="M20 38 C9 42 7 55 16 61" fill="none" stroke="#4d3324" stroke-width="3" stroke-linecap="round"/></svg>`,
    tcar: `<svg viewBox="0 0 70 36"><rect x="3" y="3" width="64" height="30" rx="9" fill="#ffc21a" stroke="#a87b06" stroke-width="3"/><rect x="42" y="7.5" width="11" height="21" rx="3" fill="#d6eef9"/><rect x="18" y="7.5" width="18" height="21" rx="4" fill="#eaae10"/><rect x="63" y="7" width="3" height="6" fill="#fff6c4"/><rect x="63" y="23" width="3" height="6" fill="#fff6c4"/></svg>`,
    dens(n) {
      const cars = [];
      for (let i = 0; i < n; i++) cars.push(`<rect x="${6 + i * 30}" y="${n === 1 ? 26 : 26}" width="24" height="30" rx="7"/>`);
      return `<svg viewBox="0 0 96 80" fill="currentColor"><rect x="0" y="14" width="96" height="54" rx="8" opacity=".28"/>${cars.join('')}</svg>`;
    }
  };
  FS.ICON = ICON;

  const BTN = ['blue', 'green', 'red'];
  const CAT_OF = { blue: 'bike', green: 'ped', red: 'car' };
  const MODE_OF = { blue: 'priority', green: 'signal', red: 'roundabout' };
  const DENS_OF = { blue: 'low', green: 'mid', red: 'high' };
  const TILE = { blue: '#1d6be0', green: '#149a4c', red: '#e3342b' };
  const CAT_TILE = { bike: TILE.blue, ped: TILE.green, car: TILE.red };

  const $ = s => document.querySelector(s);
  const slots = () => BTN.map(b => document.querySelector(`.slot[data-btn="${b}"] .slot-in`));

  const DN = { low: 1, mid: 2, high: 3 };
  const UI = {
    BTN, CAT_OF, MODE_OF, DENS_OF,
    thumbs: null,

    setState(st) { $('#stage').dataset.state = st; $('#stage').classList.remove('late'); },

    // ---------- felső sáv ----------
    topAttract() {
      $('#top').innerHTML = `<div class="stack"><div class="title">Forgalomszámláló</div><div class="sub">Hányat tudsz megszámolni?</div></div>`;
    },
    // Menükben: a játék neve és a három lépés; a már kiválasztott lépésnél a választás látszik
    topSteps(step, density) {
      const st = [['Forgalom', density ? T.DENSITIES[density].name : ''], ['Kereszteződés', ''], ['Számolás', '']];
      $('#top').innerHTML = `<div class="brand">Forgalomszámláló</div>
        <ol class="steps">${st.map(([lab, val], i) => `<li class="${i < step ? 'done' : i === step ? 'on' : ''}"><b>${i + 1}</b><span>${val || lab}</span></li>`).join('')}</ol>`;
    },
    topDensity() { this.topSteps(0); },
    topSelect(density) { this.topSteps(1, density); },
    // Idő: az út végén a cél; a sárga kisautó halad, ahogy fogy az idő. A szám csak kiegészítés.
    topClock(mode, density) {
      $('#top').innerHTML = `<div class="clockrow"><div class="where">${T.MODES[mode].short}, ${T.DENSITIES[density].name.toLowerCase()} forgalom</div>
          <div class="spacer"></div><div class="secs"><b id="digits">30</b> mp</div></div>
        <div class="track" id="track"><div class="lane"></div><div class="flag"></div><div class="runner" id="runner">${ICON.tcar}</div></div>`;
    },
    topResults(mode, density) {
      $('#top').innerHTML = `<div class="heading">Vége!</div><div class="spacer"></div>
        <div class="chips"><div class="chip">${ICON[mode]}${T.MODES[mode].short}</div><div class="chip">${ICON.dens(DN[density])}${T.DENSITIES[density].chip}</div></div>`;
    },
    setClock(remain, frac, late) {
      const d = document.getElementById('digits'); if (!d) return;
      const s = String(Math.max(0, Math.ceil(remain - 1e-6))); if (d.textContent !== s) d.textContent = s;
      const r = document.getElementById('runner'), tr = document.getElementById('track');
      if (r && tr) { const span = tr.clientWidth - 96 - 64; r.style.transform = `translateX(${(1 - Math.max(0, Math.min(1, frac))) * span}px)`; }
      $('#stage').classList.toggle('late', late);
    },

    // ---------- alsó sáv ----------
    barDensity() {
      slots().forEach((el, i) => {
        const d = DENS_OF[BTN[i]];
        el.innerHTML = `${ICON.dens(DN[d]).replace('<svg', '<svg class="ic"')}<div class="lbl">${T.DENSITIES[d].name}</div><div class="sub2">${T.DENSITIES[d].hint}</div>`;
      });
      this.clearMarks();
    },
    barModes() {
      slots().forEach((el, i) => {
        const m = MODE_OF[BTN[i]];
        el.innerHTML = `${ICON[m].replace('<svg', '<svg class="ic"')}<div class="lbl${m === 'priority' ? ' small' : ''}">${m === 'priority' ? 'Főút és<br>mellékút' : T.MODES[m].short}</div>`;
      });
      this.clearMarks();
    },
    // Választó képernyőkön a színes gombjelölők fent, a kérdés alatt vannak; az alsó sáv ilyenkor csak a három
    // fizikai dómgombot mutatja (színnel és sorrenddel), hogy a gombokkal való kapcsolat megmaradjon.
    barDomes() {
      slots().forEach((el, i) => {
        el.innerHTML = `<svg class="dome" viewBox="0 0 160 100"><ellipse cx="80" cy="78" rx="72" ry="20" fill="#14181b"/><ellipse cx="80" cy="72" rx="64" ry="17" fill="#3a434a"/>
          <path d="M24 70 C24 26 136 26 136 70 C136 84 24 84 24 70 Z" fill="var(--d2)"/><path d="M24 66 C24 24 136 24 136 66 C136 80 24 80 24 66 Z" fill="var(--d1)"/>
          <ellipse cx="60" cy="42" rx="18" ry="8" fill="#fff" opacity=".45"/></svg>`;
      });
      this.clearMarks();
    },
    barCounters(counts) {
      slots().forEach((el, i) => {
        const c = CAT_OF[BTN[i]];
        el.innerHTML = `<div class="cnt" style="--tile:${CAT_TILE[c]}">${ICON[c]}<div class="num" data-cat="${c}">${counts[c]}</div></div><div class="catn">${T.CATS[c].name}</div>`;
      });
      this.clearMarks();
    },
    // nyitóképernyő: számlálók + rajzolt kezek, amelyek "játszanak"
    barDemo(counts) {
      this.barCounters(counts);
      const skins = ['#f1c7a0', '#c98d5e', '#8a5a3b'], sleeves = ['#ffb01f', '#f3f5f6', '#9b6fd6'];
      document.querySelectorAll('.slot').forEach((sl, i) => {
        const h = document.createElement('div'); h.className = 'hand';
        h.style.setProperty('--skin', skins[i]); h.style.setProperty('--sleeve', sleeves[i]);
        h.innerHTML = ICON.hand; sl.appendChild(h);
      });
    },
    demoPress(btn, value) {
      const slot = document.querySelector(`.slot[data-btn="${btn}"]`); if (!slot) return;
      const h = slot.querySelector('.hand'); if (h) { h.classList.remove('tap'); void h.offsetWidth; h.classList.add('tap'); }
      setTimeout(() => this.pop(btn, value), 120);
    },
    clearMarks() { document.querySelectorAll('.slot').forEach(s => s.classList.remove('chosen', 'dimmed')); document.querySelectorAll('.hand').forEach(h => h.remove()); },
    markChosen(btn) {
      document.querySelectorAll('.slot').forEach(s => { s.classList.toggle('chosen', s.dataset.btn === btn); s.classList.toggle('dimmed', s.dataset.btn !== btn); });
      document.querySelectorAll('.cards .card, .opts .opt').forEach(c => { c.classList.toggle('chosen', c.dataset.btn === btn); c.classList.toggle('dimmed', c.dataset.btn !== btn); });
    },
    pop(btn, value) {
      const slot = document.querySelector(`.slot[data-btn="${btn}"]`);
      const num = slot.querySelector('.num'); if (num && value !== undefined) num.textContent = value;
      slot.classList.remove('pop'); void slot.offsetWidth; slot.classList.add('pop');
    },
    flash(btn) { const slot = document.querySelector(`.slot[data-btn="${btn}"]`); slot.classList.remove('pop'); void slot.offsetWidth; slot.classList.add('pop'); },

    // ---------- játéktér fölötti rétegek ----------
    // Vissza sáv: felirat a cél szerint, szürke ha a gomb most nem használható
    backBar(label, on) {
      const b = $('#back'), l = b.querySelector('.lab');
      if (l.textContent !== label) l.textContent = label;
      if (b.classList.contains('off') === on) b.classList.toggle('off', !on);
    },
    backGo() { const b = $('#back'); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); },
    // Utasítássáv közvetlenül a gombok fölött: mindig azt mondja, mit kell most tenni
    guide(text, tone) {
      const g = $('#guide'); if (g.className !== (tone || '')) g.className = tone || '';
      if (g.textContent !== text) g.textContent = text;
    },
    // Nyitóképernyő: középen a feladat, színenként (ugyanabban a sorrendben, mint a gombok)
    ovAttract(mode, mash) {
      if (mash) {
        $('#overlay').innerHTML = `<div class="panel warn"><h2>Hoppá, ez túl gyors volt!</h2><p>Csak akkor nyomd a gombot, amikor valaki átér.</p></div>`;
        this.guide('');
        return;
      }
      if (!document.querySelector('.panel.task')) {
        $('#overlay').innerHTML = `<div class="panel task"><h2>Számold meg, ki megy át!</h2>
          <p>Ha valaki átért, nyomd meg a gombját.</p>
          <p class="note">${cfg().roundSec} másodperced van.</p>
          <div class="start">Nyomj meg egy gombot a kezdéshez!</div></div>`;
      }
      this.guide('');
    },
    // A gombzár csak működésben van, vizuálisan nem jelezzük
    cooldown() {},
    cooldownClear() {},
    againReady(ready) {
      if (ready) this.guide('Még egy kör? Válassz kereszteződést!');
      else this.guide('Nézd meg, hogyan sikerült!');
    },
    // Forgalomválasztás: kérdés középen, közvetlenül alatta a három színes választás (balról jobbra, mint a gombok)
    ovDensity() {
      const opts = BTN.map(b => { const d = DENS_OF[b];
        return `<div class="opt" data-btn="${b}" style="--c:${TILE[b]}"><div class="opt-in">${ICON.dens(DN[d]).replace('<svg', '<svg class="ic"')}
          <div class="lbl">${T.DENSITIES[d].name}</div><div class="sub2">${T.DENSITIES[d].hint}</div></div></div>`; }).join('');
      $('#overlay').innerHTML = `<div class="selgroup"><div class="panel flow"><h2>Mekkora legyen a forgalom?</h2><p>Minél többen jönnek, annál nehezebb.</p></div>
        <div class="opts">${opts}</div></div>`;
      this.guide('Válassz a színes gombokkal!');
    },
    // Csomópontválasztás: mindhárom kártyán élő, kicsinyített forgalom fut (a vásznakat a main.js rajzolja)
    ovSelect() {
      const html = BTN.map(b => { const m = MODE_OF[b];
        return `<div class="card" data-mode="${m}" data-btn="${b}" style="--c:${TILE[b]}"><div class="card-in"><canvas class="th"></canvas>
          <div class="lbl">${m === 'priority' ? 'Főút és<br>mellékút' : T.MODES[m].short}</div></div></div>`; }).join('');
      $('#overlay').innerHTML = `<div class="selgroup"><div class="panel flow"><h2>Milyen kereszteződés?</h2><p>Mindegyikben más a szabály.</p></div>
        <div class="cards">${html}</div></div>`;
      this.guide('Válassz a színes gombokkal!');
      const out = {};
      document.querySelectorAll('.card').forEach(c => { out[c.dataset.mode] = c.querySelector('canvas'); });
      return out;
    },
    ovCountdown(n) {
      const ex = document.querySelector('.count .num');
      if (ex) { ex.textContent = n; ex.classList.remove('go'); void ex.offsetWidth; ex.classList.add('go'); return; }
      $('#overlay').innerHTML = `<div class="count"><div class="panel"><h2>Készülj,<br>mindjárt indul!</h2><div class="num go">${n}</div></div></div>`;
      this.guide('Csak azt számold, aki átért!');
    },
    ovClear() { $('#overlay').innerHTML = ''; },
    // Kör előtti bemutató: a piros dómgomb (ahogy a pulton) a piros számláló fölött, fölötte egy kéz.
    // Kör előtti bemutató: a megfelelő színű dómgomb (ahogy a pulton) a hozzá tartozó számláló fölött, fölötte egy kéz.
    ovDemo(btn) {
      const col = { blue: ['#2f7df0', '#1550aa'], green: ['#22b45f', '#0f7a3b'], red: ['#e3342b', '#c4231b'] }[btn];
      const cx = { blue: 186.7, green: 540, red: 893.3 }[btn];
      $('#overlay').innerHTML = `<div class="demodome" aria-hidden="true" style="left:${cx - 75}px">
          <div class="dh">${ICON.hand}</div>
          <svg class="dm" viewBox="0 0 160 110"><ellipse cx="80" cy="84" rx="74" ry="22" fill="#14181b"/><ellipse cx="80" cy="78" rx="66" ry="18" fill="#3a434a"/>
            <g class="cap"><path d="M22 76 C22 30 138 30 138 76 C138 92 22 92 22 76 Z" fill="${col[1]}"/><path d="M22 72 C22 28 138 28 138 72 C138 86 22 86 22 72 Z" fill="${col[0]}"/>
            <ellipse cx="58" cy="48" rx="20" ry="9" fill="#fff" opacity=".45"/></g></svg>
          <div class="ring"></div></div>`;
      this.markChosen(btn);
      this._demoBtn = btn; this.guide(WATCH[btn]);
    },
    // Gyakorlás: a szereplő átért, most a gyereknek kell megnyomnia a gombot
    demoAsk(btn) {
      const d = document.querySelector('.demodome'); if (d) d.classList.add('ask');
      this.guide(`Átért! Most nyomd meg a ${COLOR_ACC[btn]}!`);
    },
    demoEarly() {
      clearTimeout(this._dgT); this.guide('Várj, még nem ért át.', 'warn');
      this._dgT = setTimeout(() => { if (!document.querySelector('.demodome.ask')) this.guide(WATCH[this._demoBtn]); }, 1300);
    },
    demoWrong(btn, target) {
      const sl = document.querySelector(`.slot[data-btn="${btn}"]`);
      if (sl) { sl.classList.remove('nope'); void sl.offsetWidth; sl.classList.add('nope'); }
      this.guide(`Ez a ${COLOR_WORD[btn]} volt. A ${COLOR_ACC[target]} nyomd!`, 'warn');
    },
    demoHit(btn, auto) {
      clearTimeout(this._dgT);
      const d = document.querySelector('.demodome'); if (d) { d.classList.remove('ask'); d.classList.toggle('kid', !auto); d.classList.add('press'); }
      this.guide(auto ? 'Így kell: akkor nyomd, ha átért!' : 'Pontosan! Ilyenkor kell nyomni.');
      const slot = document.querySelector(`.slot[data-btn="${btn}"]`);
      const num = slot.querySelector('.num'); if (num) num.textContent = '1';
      slot.classList.remove('bump'); void slot.offsetWidth; slot.classList.add('bump');
    },
    // Játék indulása: rövid "Rajta!" középen, utána a kereszteződés szabad
    ovGo() {
      $('#overlay').innerHTML = `<div class="count"><div class="panel go">Rajta!</div></div>`;
      clearTimeout(this._goT); this._goT = setTimeout(() => { if ($('#stage').dataset.state === 'play') this.ovClear(); }, 1100);
      this.guide('Ha valaki átér, nyomd meg a színét!');
    },
    playGuide(remain, late) {
      if (late) this.guide(`Még ${Math.max(1, Math.ceil(remain - 1e-6))} másodperc!`, 'late');
      else this.guide('Ha valaki átér, nyomd meg a színét!');
    },
    // Eredmény: egyszerű, jól átlátható táblázat – mit számoltál, és mennyi ment át valójában
    ovResults(r) {
      const perfect = r.rating.id === 'rate_perfect';
      const rows = ['bike', 'ped', 'car'].map(k => {
        const d = T.diffText(r.user[k], r.actual[k]);
        return `<div class="row"><div class="ic" style="background:${CAT_TILE[k]};color:#fff;--tile:${CAT_TILE[k]}">${ICON[k]}</div>
          <div class="n you">${r.user[k]}</div><div class="n real">${r.actual[k]}</div><div class="badge ${d.cls}">${d.text}</div></div>`;
      }).join('');
      $('#overlay').innerHTML = `<div class="result">
          <div><h1 data-say="${r.rating.id}">${r.rating.title}${perfect ? STAR : ''}</h1>
            ${r.rating.better ? `<div class="better">Most pontosabb voltál, mint az előbb!</div>` : ''}</div>
          <div class="rows"><div class="rowh"><span></span><span>Te számoltad</span><span>Ennyi ment át</span><span></span></div>${rows}</div>
          <div class="card2 lesson" data-say="${r.lessonId}"><div class="lab">Mit láttál?</div><div class="txt">${r.lesson}</div></div>
          <div class="card2" data-say="${r.fact.id}"><div class="lab">Tudtad?</div><div class="txt">${r.fact.text}</div></div>
        </div>${perfect ? confetti() : ''}`;
      this.againReady(false);
    },
    markSpeaking(id) {
      document.querySelectorAll('[data-say]').forEach(el => {
        const box = el.classList.contains('card2') ? el : el.parentElement;
        box.classList.toggle('speaking', el.dataset.say === id);
      });
    }
  };

  FS.UI = UI;
})(window.FS = window.FS || {});
