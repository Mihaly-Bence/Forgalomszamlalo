# Forgalomszámláló – digitális prototípus (1. kör: felület + forgalmi motor)

Álló 32"-os kijelzőre (1080 × 1920) tervezett, három fizikai gombbal kezelhető játék a Mobilis számára.
Böngészőben fut (HTML + Canvas), telepítés és hálózat nélkül; Raspberry Pi 5-ön Chromium kioszk módban futtatható.

## Képernyőfelépítés (v8)

- Fent: a játék neve, menükben a három lépés (Forgalom, Kereszteződés, Számolás), játék közben az idő.
- Középen: mindig a legfontosabb információ vagy kérdés egy kiemelt panelen.
- A gombok fölött: utasítássáv, mindig az aktuális teendővel.
- Alul: a három gomb jelentése.

## Bemutató a látványterveken (`bemutato.html`)

Ugyanebben a mappában: a `bemutato.html` a látványtervekre teszi rá az élő játékot. Internet nem kell, Chrome vagy Edge ajánlott.

- Nézetek: 3D modell (alapnézet, a végleges látvány: forgalomszamlalo_latvany_protohoz.glb, navigáció: bal egérgomb húzás = forgatás, jobb vagy középső egérgomb, illetve Shift + húzás = eltolás, görgő = nagyítás, dupla kattintás = alapnézet; érintőképernyőn egy ujj forgat, két ujj eltol és csippentve nagyít; magától nem mozdul), valamint a végleges renderek: Háromnegyed, Közeli, és egy fotómontázs a Mobilis kiállítóteréből (Kiállítótérben).
- Irányítás: kattintás a gombokra, vagy az 1 / 2 / 3 billentyű; vissza: 0, B vagy Backspace. A bal oldali négyzetes vissza gomb a 3D modellen és mindhárom képen is kattintható.
- A játékot a bemutató `index.html?kiosk&embed` címmel tölti be, a gombnyomásokat postMessage-dzsel küldi (`js/main.js` végén fogadja).
- Fájlok: `latvany/` (renderek), `modell/modell.js` (a modell beágyazva, így fájlból megnyitva is betölt), `modell/forgalomszamlalo_latvany_vegleges_kompakt.glb` (ugyanez külön), `js/viewer3d.js` (saját 3D megjelenítő, külső könyvtár nélkül; a képernyő a „kepernyo”, a gombok az „arcade_button…” és az „Adafruit_6261_60mm_square_button” objektumok helyén).
- A GLB-ből csak az alapszín-textúrák maradtak meg, kisebb felbontásban (27,1 MB helyett 0,9 MB), ezért a fényezés egyszerűbb, mint Blenderben (normál-, érdesség- és bevonat-anyagjellemzők nélkül). A dómgombok a nézőben nem áttetszők, hanem teltek. A geometria változatlan. A modell alá egy egyszerű szürke padló került.

## Végleges változat (v19)

- Gyakorlás: mindig van, ha a játékos más kereszteződést választ, mint az előző lejátszott körben, és mindig van, ha közben a nyitóképernyőn járt. Csak akkor marad el, ha a nyitóképernyő érintése nélkül ugyanazt a kereszteződést választja még egyszer, akár az eredményképernyőről, akár a vissza gombbal a választóig lépve. A forgalom nehézsége ebbe nem számít bele. (`startRound` és `S.lastMode` a `js/main.js`-ben; ellenőrizve mind az öt esetre.)
- Bemutató: a 3D nézet a végleges látványmodellt mutatja, a képek a végleges renderek és a kiállítótéri fotómontázs. A Szemből nézet kikerült.

## Finomítások (v18)

- Nyitóképernyő: a középső panelből kikerült a színmagyarázat; a panelben: feladat, „30 másodperced van.”, alatta kiemelve „Nyomj meg egy gombot a kezdéshez!” (a gombok fölötti sáv itt üres).
- Forgalomválasztás: a csempék alatt „Egy főnek javasolt”, „Ha többen vagytok”, „A legügyesebbeknek”.
- Kevés forgalom (könnyű): kb. fele annyi szereplő (szereplőnként kb. 3–6 egy körben), és mindenki kb. 22%-kal lassabban halad (`SPEED` az engine.js-ben). A forgatókönyv-bankban csak a könnyű seedek cserélődtek, a közepes és a sok változatlan.
- Kereszteződésválasztás: a kártyák ugyanolyan színes csempék, mint a forgalomválasztásnál, benne négyzetes élő előnézet és a név.
- Gyakorlás: vastagabb kockás célvonal.
- 3-2-1: középen „Készülj, mindjárt indul!”, a gombok fölött „Csak azt számold, aki átért!”.
- Eredmény: a cím alatti értékelő mondat kikerült. Hibátlan számolásnál a cím mellett csillag, a képernyőn konfetti.

## Szövegek (v14)

A gyerekeknek szóló szövegek egyszerűsítve, a jóváhagyott javaslatlista alapján: nyitóképernyő („Számold meg, ki megy át!”), választók alszövegei és csempefeliratai (könnyű / kicsit nehezebb / nehéz), gyakorlás („Figyeld a biciklit!”, „Átért! Most nyomd meg a kéket!”, „Várj, még nem ért át.”, „Ez a zöld volt. A kéket nyomd!”, „Pontosan! Ilyenkor kell nyomni.”), 3-2-1 sáv („Készülj, mindjárt indul!”), eredmény („Most egy gombot sem nyomtál”, „A bicikliket számoltad a legjobban!”, „3-mal többet nyomtál”), vissza sáv („Vissza az elejére”, „Vissza: Forgalom”, „Vissza: Kereszteződés”).

## Vissza gomb (v13)

- Fizikailag a gombsor bal oldalán, a képernyőhöz kicsit közelebb. Billentyű: 0, B vagy Backspace (`keys.back` a config.js-ben). A bemutató oldalon ugyanezek a billentyűk működnek.
- A képernyő legalján alacsony sáv: bal szélen vissza nyíl, mellette a cél. Ha a gomb éppen nem használható (nyitóképernyő, játék közben, gombzár alatt), a sáv szürke.
  - Forgalomválasztás: „Vissza az elejére”
  - Kereszteződésválasztás: „Vissza: Forgalom”
  - Gyakorlás és 3-2-1: „Vissza: Kereszteződés”
  - Eredmény (az 5 mp-es zár után): „Vissza: Forgalom”
- A vissza gomb is beszámít a nyomkodás-figyelésbe, és ugyanaz a gombzár vonatkozik rá.
- A választó képernyők tétlenségi ideje 90 mp (eddig 60), az eredményé 90 mp. A nyomkodás utáni zár 3 mp (eddig 5), és ilyenkor a gombok fölötti sáv üres, csak a középső „Hoppá, ez túl gyors volt!” panel látszik.

## Bemutató fókusz és választó képernyők (v10)

- Bemutató: előbb normál kép, majd a jelenet elszürkül és elsötétül, a színes terület kör alakban az autó köré szűkül, közben enyhe (1,35×) ráközelítés. A célvonalnál egy kisebb kör is színes marad. A felső sáv háttérbe húzódik, alul csak a piros számláló és a piros dómgomb marad kiemelve. Gombnyomás után a fókusz feloldódik, és a 3-2-1 már a teljes jeleneten indul. Hossza kb. 4,9 mp (körforgalomban kb. 6 mp).
- Forgalom- és kereszteződésválasztás: a színes választások közvetlenül a kérdés alatt, a képernyő közepén vannak (balról jobbra kék, zöld, piros, ahogy a gombok). Az alsó sáv ilyenkor csak a három dómgombot mutatja színnel, felirat nélkül.
- Kereszteződésválasztó kártyák: a kép alatt a gomb színű blokk ikonnal és névvel; választáskor a kiválasztott kártya kiemelkedik, a többi elsötétül.

## Szereplők láthatósága (v9)

- Minden szereplő vékony fehér kontúrt és erősebb árnyékot kap, így a sötét aszfalton, a zöld füvön és a piros háztetők mellett is kiválik.
- Gyalogos: kb. 8%-kal nagyobb, sötétzöld belső kontúr, élénkebb zöld póló, kisebb fej (felülről a zöld dominál). A vállszélesség a párban haladók oldaltávolságán belül maradt.
- Bicikli: sötétkék szegélyű mez, kerekeken világos felnicsík, sisakon kék csík.
- Autó: kontúr és tetőfény, arányok változatlanok.
- A fák lombja és a felhők árnyéka a szereplők alá került, senkit nem takar el.
- A jelzőlámpák a járdán túlra kerültek, nem állnak a várakozó gyalogosok helyén (csak rajz, a szabályok nem változtak).
- A logikai méretek, ütközés és számlálás változatlan. A kontúros méretekkel sincs vizuális átfedés a járművek között (9 kombináció × 8 seed).

## Indítás

Nyisd meg az `index.html`-t (dupla kattintás). Asztali gépen a jobb alsó sarokban három virtuális gomb van.

| Gomb | Billentyű | Nyitóképernyő | Forgalom | Csomópont / eredmény | Játék közben |
|---|---|---|---|---|---|
| Kék | `1` / `A` / ← | kezdés | Kevés | Főút és mellékút | +1 bicikli |
| Zöld | `2` / `G` / ↓ / szóköz | kezdés | Közepes | Jelzőlámpás | +1 gyalogos |
| Piros | `3` / `L` / → | kezdés | Sok | Körforgalom | +1 autó |

`D` = hibakereső réteg (számlálókapuk, szereplők állapota, valós számok).

URL-paraméterek: `?kiosk` (teljes képernyő, nincs kurzor és virtuális gomb), `?debug`, `?tts` (hangfájl hiányában a böngésző magyar felolvasója – csak teszthez), `?round=10` (rövid kör teszteléshez), `?idle=5`.

## Képernyőfolyam

1. **Nyitóképernyő (bemutató)** – élő forgalom, 16 mp-enként váltakozó csomóponttal. Középen a feladat: mit kell számolni, és melyik szín mit jelent. Rajzolt kezek nyomják a csempéket, amikor valaki ténylegesen áthalad; csomópontváltáskor a számlálók nullázódnak. Utasítás a gombok fölött: „Nyomj meg egy gombot a kezdéshez!”
2. **Forgalom: Kevés / Közepes / Sok** (balról jobbra nő, „Mekkora legyen a forgalom?”). A háttér forgalma itt és a kereszteződésválasztásnál megáll. 90 mp tétlenség után vissza a nyitóképernyőre.
3. **Csomópontválasztás** – három kártya, mindegyiken élő, kicsinyített forgalom fut („Milyen kereszteződés?”). 90 mp tétlenség után vissza.
4. **Bemutató a kiválasztott csomóponton (ha új kereszteződést választott, vagy a nyitóképernyőről indult a játék, kb. 12 mp, körforgalomban kb. 13,5 mp)** – egymás után egy bicikli, egy gyalogos és egy autó halad át (`demoOrder`, balról jobbra, mint a gombok). Az első előtt a jelenet elszürkül, a színes terület kör alakban a szereplő köré szűkül, enyhe ráközelítéssel; a célvonalnál egy kisebb kör is színes marad. Amikor a motor számlálókapuja szerint átért (ugyanaz a szabály, mint játékban), fölötte „+1” jelenik meg a színével, a hozzá tartozó dómgombot egy kéz lenyomja, és a számlálója 0-ról 1-re ugrik. Gyakorlás: amikor a szereplő átért, megáll, fölötte „Most!” buborék jelenik meg (a színe és egy dómgomb ikon), a gomb fölötti dóm pulzál, a sáv: „Most nyomd meg a kék gombot!”. A jó gombra jön a „+1” és a számláló, a kéz eltűnik („Ügyes! Pontosan ilyenkor kell nyomni.”). Korai nyomásra: „Még nem ért át, várj egy kicsit!”; rossz gombra a csempe megrázkódik: „Ez nem az! A kék gombot nyomd!”. Ha 6 mp-ig senki nem nyom (`practiceWaitMs`), a kéz nyomja meg helyette. Két szereplő között a kör kitágul, majd a következőre szűkül (`demoStepHoldMs`); az utolsó után a fókusz feloldódik (`demoHoldMs`), és jön a 3-2-1. Gombnyomás itt nem számít, a 3-2-1-nél minden számláló 0-ra áll, a játékkör új szimulációval indul. Ha a nyitóképernyő érintése nélkül ugyanazt a kereszteződést választja újra (eredményképernyőről vagy a választóból), nincs bemutató, rögtön jön a 3-2-1. Ellenőrzés: `node tools/demotest.js`.
5. **3-2-1** – a csomópont üres, a forgalom a szélekről közelít („Csak azt számold, aki átért!”); gombnyomás itt nem számít.
6. **30 mp játék** – indulásnál középen rövid „Rajta!”, utána a kereszteződés szabad. A gombok fölött végig: „Ha valaki átér, nyomd meg a színét!”, az utolsó 5 mp-ben „Még N másodperc!”. Továbbá fent egy út a céllal, rajta sárga kisautó halad, ahogy fogy az idő (a másodperc csak kiegészítés; utolsó 5 mp: borostyánsárga). Alul a három számláló.
7. **Eredmény** – egyszerű táblázat: kategóriánként „Te számoltad” és „Ennyi ment át”, mellette rövid címke („Pontos!”, „2 kimaradt”, „3-mal több”). Biztató címsor, a legjobban sikerült kategória kiemelése, és ha javult az előző körhöz képest: „Most pontosabb voltál, mint az előbb!”. Fokozatosan jelenik meg: előbb címsor és táblázat, kb. 2 mp múlva a tanulság, majd az érdekesség. 90 mp tétlenség után vissza a nyitóképernyőre.

### Védelem a nyomkodás ellen (`js/config.js`)

- **Gombzár:** az eredmény után 5 mp-ig (`resultsCooldownSec`), a forgalom- és csomópontválasztásnál 1,5 mp-ig (`menuCooldownSec`) nem lehet nyomni. Ezt vizuálisan nem jelezzük, az utasítássáv szövege vált („Nézd meg, hogyan sikerült!” → „Még egy kör? Válassz kereszteződést!”).
- **Nyomkodás:** menükben 2 mp alatt 10 nyomás után a játék visszadob a kezdőképernyőre („Hoppá, ez túl gyors volt!”), és 3 mp-re zár; ha tovább nyomkodják, a zár újraindul. Játék közben a valós forgalomhoz mér, mert a lámpa zöldjénél 2 mp alatt akár 11 valódi áthaladás is van: akkor dob ki, ha egy gombot 2 mp alatt legalább 8-cal többször nyomnak, mint ahány olyan szereplő az utolsó 4 mp-ben átért, vagy ha összesen 18 nyomás jön 2 mp alatt. A tesztelt forgatókönyvekben egy hibátlanul számoló csapat sosem repül ki (legkisebb tartalék: 7 nyomás).
- **Gombhang:** gombonként legfeljebb 1 mp-enként szól (`sfxCooldownSec`).

Alapelv: **az alsó sáv mindig azt mutatja, mit csinál most a három fizikai gomb.**

## Forgalmi szabályok (KRESZ szerint)

- Jobbra tartás; a körforgalomban az óramutatóval ellentétes irány, **egy sáv, a bicikli is az autósávban halad**.
- Főút–mellékút: „Elsőbbségadás kötelező” tábla és szaggatott vonal a mellékúton, „Főútvonal” tábla a főúton; a mellékút csak megfelelő résben indul. A főúton a forgalom hullámokban érkezik (mint a valóságban a szomszédos lámpák után).
- Jelzőlámpa: zöld 5,5 s – sárga 0,9 s – mindenhol piros 1,2 s; a gyalogos a vele párhuzamos zöld első 3,2 mp-ében indulhat.
- Zebra (KRESZ 43. §): a gyalogosnak elsőbbsége van, a bekanyarodó és a körforgalomból kihajtó jármű is elengedi. A körforgalomban a kör és a zebra között egy autónyi hely van, hogy a kihajtó ne zárja el a kört.
- Csak az számít, aki ténylegesen áthaladt a számlálókapun (a túloldali zebra után), 0 és 30 mp között.

## Hangok

Jelenleg csak a gombnyomás szól. A `js/config.js` → `sound` résznél:
- `ambientSrc: 'audio/hatter.mp3'` – háttérhang (városi zaj) bekapcsolása: a fájlt az `audio/` mappába kell tenni;
- `cues: true` – 3-2-1, utolsó 5 mp ketyegés és vége-jelzés;
- `buttons: false` – gombhangok kikapcsolása.

## Környezet

Panelház zöldtetővel, irodaház szökőkúttal, tó úszó kacsákkal, játszótér forgó körhintával, virágágyások, padok, lámpák. Mozgó elemek: vízfodor, kacsák, szökőkút, körhinta, a járdára enyhén rálógó, ringatózó lombkoronák (csak a csomóponttól távol, hogy ne takarják a számolandókat), lassan átúszó felhőárnyék.

## Forgatókönyv-bank

Minden csomópont × sűrűség párhoz 8 tesztelt forgatókönyv tartozik (`js/seeds.js`), körönként véletlenszerűen választva. A kiválasztás feltételei: nincs átfedés, nincs vészfékezés, a három kategória a sűrűség sávjában van (kevés 7–13, közepes 11–19, sok 14–24), és senki sem vár túl sokáig.

```
node tools/simtest.js all all 1 24      # statisztika: áthaladások, átfedések, várakozás
node tools/pickseeds.js 150 8           # bank újragenerálása a motor módosítása után
```

## Fájlok

| Fájl | Tartalom |
|---|---|
| `js/config.js` | időzítések, gombkiosztás (ide kell az USB enkóder billentyűit felvenni), hangerő |
| `js/geometry.js` | pályák: sávok, útvonalak, zebrák, konfliktuspontok |
| `js/engine.js` | forgalmi motor (fix 1/60 s lépés, determinisztikus) és menetrend-generátor |
| `js/render.js` | felülnézeti rajz (statikus háttér gyorsítótárban, sprite-ok) |
| `js/ui.js`, `css/style.css` | képernyők |
| `js/main.js` | állapotgép, bemenet, időzítők |
| `js/content.js` | minden magyar szöveg, tanulságok, érdekességek forrással |
| `js/audio.js` | jelzőhangok (szintetizált), városi háttérzaj, felolvasás |
| `audio/narration/` | ide kerülnek a felolvasott hangfájlok: `<azonosító>.mp3`; a szövegek: `felolvasando_szovegek.csv` |
| `fonts/` | Fira Sans (OFL licenc) – a Pi-n is ugyanígy jelenik meg |

## Raspberry Pi 5 (vázlat, kipróbálandó)

- Kijelző forgatása 90°-kal a Pi OS kijelzőbeállításában; a játék 1080 × 1920-ra igazodik.
- Indítás: `chromium-browser --kiosk --noerrdialogs --disable-infobars --autoplay-policy=no-user-gesture-required "file:///home/pi/forgalomszamlalo/index.html?kiosk"`
- Automatikus indítás bejelentkezéskor és áramszünet után; a motor egy lépése asztali gépen ~0,1 ms, a Pi-n is bőven elfér.

## Nyitott kérdések

- Felolvasás: emberi hang vagy előre legyártott TTS – a szövegek és azonosítók készen állnak.
- A tanulságokat és az érdekességeket pedagógusnak érdemes átnéznie.
- Gombvilágítás villogtatása csak külön LED-meghajtóval lehetséges.
