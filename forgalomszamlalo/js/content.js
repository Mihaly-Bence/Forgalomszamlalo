/* Forgalomszámláló – szöveges tartalom (magyar)
 * Minden felolvasható blokknak saját azonosítója van: audio/narration/<id>.mp3
 * Ha a hangfájl létezik, a játék lejátssza; ha nincs, csendben továbblép.
 */
(function (FS) {
  'use strict';

  const MODES = {
    priority:   { name: 'Főút és mellékút', short: 'Főút–mellékút' },
    signal:     { name: 'Jelzőlámpás kereszteződés', short: 'Jelzőlámpás' },
    roundabout: { name: 'Körforgalom', short: 'Körforgalom' }
  };
  const DENSITIES = {
    low:  { name: 'Kevés', chip: 'Kevés forgalom', hint: 'Egy főnek javasolt' },
    mid:  { name: 'Közepes', chip: 'Közepes forgalom', hint: 'Ha többen vagytok' },
    high: { name: 'Sok', chip: 'Sok forgalom', hint: 'A legügyesebbeknek' }
  };
  const CATS = {
    bike: { name: 'Bicikli', plural: 'Biciklik', acc: 'bicikliket', at: 'bicikliknél' },
    ped:  { name: 'Gyalogos', plural: 'Gyalogosok', acc: 'gyalogosokat', at: 'gyalogosoknál' },
    car:  { name: 'Autó', plural: 'Autók', acc: 'autókat', at: 'autóknál' }
  };

  // Tanulság: csomópont × sűrűség (a szimuláció viselkedésével összhangban)
  const LESSONS = {
    priority: {
      low:  'Kis forgalomnál a mellékútról is gyorsan ki lehet hajtani, mert a főúton gyakran nyílik rés.',
      mid:  'A mellékúton várni kell, amíg rés nyílik a főút forgalmában. A főúton közben folyamatosan haladnak.',
      high: 'Sok forgalomnál ritkán nyílik rés a főúton, ezért a mellékúton hosszú sor áll. Ilyen helyre gyakran lámpát vagy körforgalmat építenek.'
    },
    signal: {
      low:  'A lámpa akkor is megállít, ha a másik irányból senki sem jön. Kis forgalomnál ezért néha feleslegesen kell várni.',
      mid:  'A lámpa felváltva enged: hol a vízszintes, hol a függőleges úton halad a forgalom. A gyalogosok is sorra kerülnek.',
      high: 'Sok forgalomnál a lámpa rendet tart: minden irány sorra kerül, senki sem vár örökké.'
    },
    roundabout: {
      low:  'A körforgalomba behajtók csak lelassítanak. Ha a körben nincs senki, meg sem kell állniuk.',
      mid:  'Aki behajt, elsőbbséget ad a körben haladóknak. Így a körben folyamatosan mozog a forgalom.',
      high: 'Sok forgalomnál a körforgalom is megtelik, de a járművek kis réseken is be tudnak állni a sorba.'
    }
  };

  // Érdekességek – forrásokkal (a képernyőn röviden, itt teljes hivatkozással)
  const FACTS = [
    { id: 'fact_subitize', modes: ['priority', 'signal', 'roundabout'],
      text: 'Legfeljebb négy dolgot tudunk egy pillantással, számolás nélkül megmondani. Ennél többet már számolnunk kell, ezért nehéz a forgalmat követni.',
      source: 'Anobile, Cicchini, Burr (2016): Number as a primary perceptual attribute – Perception 45(1–2); Kaufman és mtsai (1949)',
      sourceShort: 'Anobile és mtsai, 2016' },
    { id: 'fact_tracking', modes: ['priority', 'signal', 'roundabout'],
      text: 'Mozgó tárgyakból általában csak négyet tudunk egyszerre figyelemmel követni. Ha gyorsan mozognak, még kevesebbet.',
      source: 'Alvarez, Franconeri (2007): How many objects can you track? Journal of Vision 7(13)',
      sourceShort: 'Alvarez és Franconeri, 2007' },
    { id: 'fact_count1869', modes: ['priority', 'signal', 'roundabout'],
      text: 'Magyarországon már 1869-ben számolták az utak forgalmát. Akkor még a szekereket húzó állatokat számolták meg!',
      source: 'Közlekedéstudományi Szemle 2017/5 (LXVII. évf.), 5–15. o. – EPA03006',
      sourceShort: 'Közlekedéstudományi Szemle, 2017' },
    { id: 'fact_counters', modes: ['priority', 'signal', 'roundabout'],
      text: 'Ma az úttestbe épített érzékelők és kamerák számolják a járműveket, éjjel-nappal. Budapesten több száz ilyen eszköz működik.',
      source: 'BKK Zrt.: A közúti forgalom adatai (bkk.hu)',
      sourceShort: 'BKK' },
    { id: 'fact_zebra', modes: ['priority', 'signal', 'roundabout'],
      text: 'A zebrán a gyalogosnak elsőbbsége van. A kanyarodó autónak is meg kell várnia, amíg a gyalogos átér.',
      source: 'KRESZ (1/1975. KPM–BM rendelet) 43. § (1)',
      sourceShort: 'KRESZ 43. §' },
    { id: 'fact_yield_sign', modes: ['priority'],
      text: 'A csúcsára állított háromszög alakú tábla jelentése: Elsőbbségadás kötelező. Aki ilyet lát, elengedi a főúton érkezőket.',
      source: 'KRESZ (1/1975. KPM–BM rendelet) 1. függelék – elsőbbséget szabályozó jelzőtáblák',
      sourceShort: 'KRESZ, 1. függelék' },
    { id: 'fact_first_light', modes: ['signal'],
      text: 'Az első közlekedési lámpát 1868-ban állították fel Londonban. Gázzal világított, és egy rendőr kapcsolta kézzel.',
      source: 'History of traffic lights – Wikipedia; History Hit: Where were the world’s first traffic lights?',
      sourceShort: 'History Hit; Wikipedia' },
    { id: 'fact_round_rule', modes: ['roundabout'],
      text: 'Angliában 1966-ban kezdték alkalmazni a szabályt, hogy a behajtó adjon elsőbbséget a körben haladóknak. Ettől lett igazán gyors a körforgalom.',
      source: 'UK Parliament, Hansard – HC Deb 02 November 1966 vol 735 cc113-4W; roads.org.uk: Taming the streets',
      sourceShort: 'Hansard, 1966' },
    { id: 'fact_round_safe', modes: ['roundabout'],
      text: 'Amerikai kereszteződésekben, ahol a lámpa vagy a tábla helyett körforgalmat építettek, a sérüléssel járó balesetek száma kb. háromnegyedével csökkent.',
      source: 'Retting, Persaud, Garder, Lord (2001): Crash and injury reduction following installation of roundabouts in the United States. American Journal of Public Health 91(4)',
      sourceShort: 'Retting és mtsai, 2001' }
  ];

  // Magyar -val/-vel rag számok után (0–99)
  function withSuffix(n) {
    const ones = n % 10, tens = Math.floor(n / 10) % 10;
    const onesMap = { 1: 'gyel', 2: 'vel', 3: 'mal', 4: 'gyel', 5: 'tel', 6: 'tal', 7: 'tel', 8: 'cal', 9: 'cel' };
    const tensMap = { 1: 'zel', 2: 'szal', 3: 'cal', 4: 'nel', 5: 'nel', 6: 'nal', 7: 'nel', 8: 'nal', 9: 'nel' };
    if (ones) return `${n}-${onesMap[ones]}`;
    if (tens) return `${n}-${tensMap[tens]}`;
    return `${n}-val`;
  }

  // Értékelés: mindig biztató; kiemeli a legjobban sikerült kategóriát, és ha van előző kör, a javulást
  function rating(user, actual, prevRatio) {
    const ks = ['bike', 'ped', 'car'];
    const pressed = ks.reduce((s, k) => s + user[k], 0);
    const total = ks.reduce((s, k) => s + actual[k], 0);
    const err = ks.reduce((s, k) => s + Math.abs(user[k] - actual[k]), 0);
    const r = err / Math.max(1, total);
    let res;
    if (pressed === 0) res = { id: 'rate_none', title: 'Most egy gombot sem nyomtál', text: 'Próbáld újra: ha valaki átért, nyomd meg a gombját!' };
    else if (err === 0) res = { id: 'rate_perfect', title: 'Hibátlan!', text: 'Mindent pontosan megszámoltál. Ez nagyon nehéz!' };
    else if (r <= 0.12) res = { id: 'rate_close', title: 'Majdnem tökéletes!', text: '' };
    else if (r <= 0.3) res = { id: 'rate_good', title: 'Szép munka!', text: '' };
    else if (r <= 0.55) res = { id: 'rate_ok', title: 'Jó próbálkozás!', text: '' };
    else res = { id: 'rate_again', title: 'Ez nehéz volt!', text: 'Ha többen vagytok, mindenki egy színt figyeljen!' };
    // legjobb kategória kiemelése
    if (pressed > 0 && err > 0 && !res.text) {
      const best = ks.slice().sort((a, b) => Math.abs(user[a] - actual[a]) / Math.max(1, actual[a]) - Math.abs(user[b] - actual[b]) / Math.max(1, actual[b]))[0];
      res.text = user[best] === actual[best] ? `A ${CATS[best].acc} hibátlanul számoltad!` : `A ${CATS[best].acc} számoltad a legjobban!`;
    }
    res.ratio = pressed === 0 ? 1 : r;
    res.better = prevRatio != null && pressed > 0 && res.ratio < prevRatio - 0.02;
    return res;
  }

  // Kategóriánkénti rövid eltérés-szöveg
  function diffText(u, a) {
    const d = u - a;
    if (d === 0) return { cls: 'ok', text: 'Pontos!' };
    if (d > 0) return { cls: 'more', text: `${withSuffix(d)} többet nyomtál` };
    return { cls: 'less', text: `${-d} kimaradt` };
  }

  FS.Content = { MODES, DENSITIES, CATS, LESSONS, FACTS, rating, diffText, withSuffix };
})(typeof window !== 'undefined' ? (window.FS = window.FS || {}) : (globalThis.FS = globalThis.FS || {}));
