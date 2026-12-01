/* Forgalomszámláló – beállítások (szerviz számára is szerkeszthető) */
(function (FS) {
  'use strict';
  const q = new URLSearchParams(location.search);
  FS.Config = {
    roundSec: +(q.get('round') || 30),   // aktív számolási idő (?round=10 csak teszteléshez)
    countdownSec: 3,            // 3-2-1
    // Kör előtti bemutató (csak ha a nyitóképernyőről indult a játék; az eredményből indított új kör előtt nincs)
    demoOrder: ['bike', 'ped', 'car'],   // sorrend: balról jobbra, ahogy a gombok
    demoStepHoldMs: 1100,       // két szereplő között a gombnyomás után ennyi ideig marad a kép
    demoHoldMs: 1500,           // az utolsó szereplő után ennyi, aztán 3-2-1
    practiceWaitMs: 6000,       // gyakorlás: ennyit vár a gyerek gombnyomására, utána a kéz megnyomja helyette
    demoLaterLead: 0.8,         // a 2. és 3. szereplő rövidebb úton közelít (az első bemutatás hosszához képest)
    selectTimeoutSec: 90,       // forgalom- és csomópontválasztásnál (visszalépni a vissza gombbal lehet) tétlenség után vissza a nyitóképernyőre
    resultsIdleSec: +(q.get('idle') || 90),   // eredmény: tétlenség után vissza a nyitóképernyőre
    attractCycleSec: 16,        // nyitóképernyőn a háttérben váltakozó csomópontok
    lastSeconds: 5,             // utolsó másodpercek kiemelése
    minPressGapMs: 70,          // szoftveres pergésmentesítés gombonként
    resultsCooldownSec: 5,      // eredmény után ennyi ideig nem indítható új kör
    menuCooldownSec: 1.5,       // forgalom- és csomópontválasztó képernyőn ennyi ideig nem lehet választani
    // Nyomkodás-figyelés: menükben 2 mp alatt 10 nyomás → vissza a kezdőképernyőre, 3 mp zárral.
    // Játék közben a valós forgalomhoz mérve (a lámpa zöldjénél 2 mp alatt akár 11 valódi áthaladás is van!):
    // egy gomb 2 mp alatti nyomásai legalább 'excess'-szel többek, mint az utolsó 'realWindowSec' mp valódi áthaladásai,
    // vagy összesen 'total' nyomás 2 mp alatt.
    mash: { presses: 10, windowSec: 2, lockSec: 3, play: { excess: 8, realWindowSec: 4, total: 18 } },
    sfxCooldownSec: 1,          // gombonként legfeljebb ilyen sűrűn szól a gombhang
    // Gombkiosztás: billentyű → fizikai gomb. Az USB arcade enkóder kiosztását ide kell felvenni.
    keys: {
      blue: ['1', 'a', 'A', 'ArrowLeft'],
      green: ['2', 'g', 'G', 'ArrowDown', ' '],
      red: ['3', 'l', 'L', 'ArrowRight'],
      back: ['0', 'b', 'B', 'Backspace']
    },
    volume: { ambient: 0.22, sfx: 0.5, narration: 1.0 },
    sound: {
      buttons: true,            // gombnyomás-hangok
      cues: false,              // 3-2-1, utolsó 5 mp ketyegés, vége-jelzés (egyelőre kikapcsolva)
      ambientSrc: ''            // háttérhang: pl. 'audio/hatter.mp3' – üresen hagyva nincs háttérhang
    },
    kiosk: q.has('kiosk'),      // ?kiosk – teljes képernyő, nincs fejlesztői gombsor, nincs kurzor
    tts: q.has('tts'),          // ?tts – hangfájl hiányában a böngésző felolvasója (csak teszteléshez)
    debug: q.has('debug'),
    // Forgatókönyv-bank: tesztelt seedek csomópont × sűrűség szerint (tools/pickseeds.js állítja elő)
    seeds: null
  };
})(window.FS = window.FS || {});
