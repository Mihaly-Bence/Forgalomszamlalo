/* Forgalomszámláló – hangok: szintetizált jelzőhangok, városi háttérzaj, felolvasás */
(function (FS) {
  'use strict';
  const cfg = FS.Config;
  let ctx = null, master = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = cfg.volume.sfx; master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }
  function tone(freq, dur, { type = 'sine', vol = 0.5, at = 0, glide = 0 } = {}) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }

  const lastBtnSound = {};
  function btnSoundOk(btn) {             // gombhang-cooldown gombonként
    const now = performance.now();
    if (now - (lastBtnSound[btn] || -1e9) < cfg.sfxCooldownSec * 1000) return false;
    lastBtnSound[btn] = now; return true;
  }
  const Sfx = {
    unlock: ensure,
    // gombnyomás: kategóriánként eltérő, rövid, nem fárasztó "pöttyenés"
    press(btn) { if (!cfg.sound.buttons || !btnSoundOk(btn)) return; this._press(btn); },
    _press(btn) { const f = { blue: 660, green: 784, red: 523 }[btn] || 600; tone(f, 0.09, { type: 'triangle', vol: 0.35 }); tone(f * 2, 0.05, { type: 'sine', vol: 0.12 }); },
    choose(btn) { if (!cfg.sound.buttons || !btnSoundOk(btn || 'any')) return; tone(523, 0.12, { type: 'triangle', vol: 0.4 }); tone(784, 0.16, { type: 'triangle', vol: 0.35, at: 0.09 }); },
    count(n) { if (!cfg.sound.cues) return; tone(n > 0 ? 587 : 880, n > 0 ? 0.16 : 0.42, { type: 'square', vol: 0.16 }); },
    tick() { if (!cfg.sound.cues) return; tone(1250, 0.05, { type: 'square', vol: 0.13 }); },
    end() { if (!cfg.sound.cues) return; tone(880, 0.18, { type: 'square', vol: 0.18 }); tone(660, 0.18, { type: 'square', vol: 0.18, at: 0.2 }); tone(523, 0.5, { type: 'square', vol: 0.18, at: 0.4 }); },
    result() { if (!cfg.sound.cues) return; [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.3, at: i * 0.11 })); }
  };

  // Városi háttérzaj (csak felhasználói interakció után indulhat a böngésző szabályai miatt)
  const Ambient = {
    el: null, target: 0,
    // Háttérhang csak akkor szól, ha a config.js-ben meg van adva a fájl (sound.ambientSrc)
    init() {
      if (!cfg.sound.ambientSrc) return;
      this.el = new Audio(cfg.sound.ambientSrc); this.el.loop = true; this.el.preload = 'auto'; this.el.volume = 0;
    },
    set(level) {
      if (!this.el) return; this.target = level * cfg.volume.ambient;
      if (level > 0 && this.el.paused) { const p = this.el.play(); if (p && p.catch) p.catch(() => {}); }
    },
    update(dt) {
      if (!this.el) return; const v = this.el.volume; const nv = v + Math.sign(this.target - v) * Math.min(Math.abs(this.target - v), dt * 0.5);
      this.el.volume = Math.max(0, Math.min(1, nv));
      if (nv <= 0.001 && this.target === 0 && !this.el.paused) this.el.pause();
    }
  };

  // Felolvasás: audio/narration/<id>.mp3 – ha nincs ilyen fájl, csendben kihagyja.
  // ?tts esetén a böngésző beépített (magyar) felolvasóját használja tesztelésre.
  const Narrator = {
    queue: [], cur: null, onItem: null, token: 0,
    speak(items, onItem) { this.stop(); this.queue = items.slice(); this.onItem = onItem; this.next(this.token); },
    next(tok) {
      if (tok !== this.token) return;
      const it = this.queue.shift(); if (!it) { this.onItem && this.onItem(null); return; }
      this.onItem && this.onItem(it.id);
      const a = new Audio(`audio/narration/${it.id}.mp3`); a.volume = cfg.volume.narration; this.cur = a;
      const done = () => setTimeout(() => this.next(tok), 450);
      a.onended = done;
      a.onerror = () => { this.cur = null; if (cfg.tts && window.speechSynthesis) this.tts(it.text, done); else this.next(tok); };
      const p = a.play(); if (p && p.catch) p.catch(() => {});
    },
    tts(text, done) {
      const u = new SpeechSynthesisUtterance(text); u.lang = 'hu-HU'; u.rate = 0.95;
      const v = speechSynthesis.getVoices().find(x => /^hu/i.test(x.lang)); if (v) u.voice = v;
      u.onend = done; u.onerror = done; speechSynthesis.speak(u);
    },
    stop() {
      this.token++; this.queue = []; if (this.cur) { try { this.cur.pause(); } catch (e) {} this.cur = null; }
      if (window.speechSynthesis) speechSynthesis.cancel(); this.onItem && this.onItem(null); this.onItem = null;
    }
  };

  FS.Audio = { Sfx, Ambient, Narrator };
})(window.FS = window.FS || {});
