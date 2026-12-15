# HungarinGO 🇭🇺

**Érettségi gyakorló PWA:** gamifikált, falatnyi leckék **valódi érettségi feladatokból**, az elmúlt 10 év
vizsgáiból. Tárgyak: **magyar nyelv és irodalom, matematika, történelem, angol nyelv**, közép- és emelt szinten.

- 📱 Telefonra tervezve, de iPadOS, Android, Windows, macOS és Linux alatt is telepíthető (PWA)
- 🧩 Minden feladat formázott szövegként jelenik meg, **egy gombnyomással pedig az eredeti PDF kivágott része** is
- 🔑 A megoldásnál a **javítási-értékelési útmutató hozzá tartozó része**, plusz a teljes útmutató és a teljes feladatlap
  beépített PDF-nézegetőben (nagyítás, kiemelés, letöltés)
- 🔥 Napi sorozat, XP, napi cél, haladás, térközös ismétlés (SM-2), gyenge pontok, vegyes gyakorlás
- ✅ **Automatikus ellenőrzés:** ahol az útmutató megoldókulcsot ad (pl. angol feladatok), az app maga javít:
  betűválasztós kérdéseknél gombokkal, szöveges válaszoknál engedékeny összevetéssel (kis/nagybetű, írásjel,
  névelő, „(the)”-szerű opcionális részek, alternatívák „/” jellel), a tévesen elutasított válasz egy gombbal elfogadható
- 🎧 **Angol hanganyag beépített lejátszóval:** élőben streamel a hivatalos szerverről (vagy a beépített másolatból),
  feladatok között is megszakítás nélkül szól tovább, zárolt képernyőn és fülhallgatóval is vezérelhető,
  ±10 mp, sebesség, sávválasztás
- ✈️ Offline működés: tantárgyanként letölthető minden PDF, adat és beépített hanganyag
- 🌗 Világos / sötét téma, nincs fiók: a haladás a készüléken marad (export/import JSON-ben)

## Felépítés

```
pipeline/            Python adatfeldolgozás
  fetch.py           letölti a hivatalos PDF-eket az oktatas.hu archívumából (+ manifest)
  extract.py         feladatokra bontja őket: PDF-téglalapok, formázott szöveg, útmutató-párosítás, leckék
app/                 Vite + React + TypeScript PWA
  public/data/       a pipeline kimenete (index.json, exams/*.json, pdf/)
  src/components/    Lesson (leckelejátszó), Pdf (kivágás + teljes nézegető, pdf.js)
  src/screens/       Tanulás (ösvény), Gyakorlás, Archívum, Profil
.github/workflows/   build + GitHub Pages deploy (havonta újrafuttatja a pipeline-t)
```

### Hogyan lesz a PDF-ből feladat?

1. **Fejléc/lábléc kiszűrése:** az oldalakon ismétlődő sorok (név, oldalszám, „írásbeli vizsga…”) kiesnek.
2. **Részek felismerése:** „I. Szövegértés”, „II. A”, „Olvasott szövegértés”, „Nyelvhelyesség”… tárgyanként.
3. **Feladatok felismerése:** a bal margón álló (jellemzően félkövér) „1.”, „2.”… / „Task 1”… sorokból a
   *leghosszabb egymást követő számsorozatot* választjuk, így a forrásszövegek belső felsorolásai nem zavarnak be.
4. **Régiók:** egy feladat a fejlécétől a következőig tart, akár több oldalon át, a pontozótáblák előtt megáll.
   Ezek a téglalapok adják az „eredeti részlet” kivágást, amit a böngésző pdf.js-sel élesen renderel.
5. **Szöveg:** sorokból bekezdések, félkövér/dőlt/felső/alsó index, elválasztások összefűzése.
   Ha a szöveg hibás (pl. képletszerkesztős matek) vagy ábra van a feladatban, alapból a kivágás látszik.
6. **Megoldás:** ugyanez az útmutatón, majd párosítás (rész, sorszám) alapján. A pontszám az útmutató
   „Összesen: X pont” soraiból vagy a feladatlap pontdobozaiból jön.
7. **Leckék:** kb. 4 rövid feladat vagy 1 hosszú (esszé, szövegalkotás) leckénként.

## Adatok frissítése (önálló működés)

Az oktatas.hu külföldi / felhős IP-ről nem érhető el, ezért az adatokat egy otthoni gépen kell egyszer letölteni.
Utána **minden a repóban van** (PDF-ek, kivonatolt feladatok, megoldókulcsok), az app és a deploy nem függ az
oktatas.hu-tól:

```bash
./pipeline/update_data.sh                 # letölt, feldolgoz, commitol (angol hang: élő stream)
./pipeline/update_data.sh --bundle-audio  # + az mp3-ak is bekerülnek (teljesen offline, nagy méret)
git push
```

Ha a hanganyag zip-ben érhető el, a pipeline mindenképp kicsomagolja sávokra (zip-et a böngésző nem tud
streamelni). Új vizsgaidőszak után elég újra futtatni.

## Futtatás

```bash
pip install -r pipeline/requirements.txt
./pipeline/update_data.sh               # vagy: cd app && npm run data

cd app
npm install
npm run dev        # fejlesztés
npm run build      # éles build: app/dist (statikus, bárhol hosztolható)
```

GitHub Pages-re a `.github/workflows/deploy.yml` deployol (Settings → Pages → Source: GitHub Actions) a repóba
commitolt adatokból; kézi futtatásnál a „refresh” opcióval újra letöltheti őket.
Más alútvonal esetén: `BASE=/alutvonal/ npm run build`.

### Telepítés

- **iPhone / iPad:** Safari → Megosztás → *Főképernyőhöz adás*
- **Android:** Chrome → *Alkalmazás telepítése* (vagy a Profil → Telepítés gomb)
- **Windows / macOS / Linux:** Chrome / Edge címsor → telepítés ikon

## Megjegyzések

- Nem hivatalos alkalmazás. A feladatsorok és útmutatók az **Oktatási Hivatal** által nyilvánosan közzétett
  dokumentumok ([oktatas.hu](https://www.oktatas.hu/kozneveles/erettsegi/feladatsorok)); az alkalmazás mindenhol
  hivatkozik az eredeti forrásra.
- GitHub fájlméret-korlátok: a PDF-ek beférnek, a hanganyagot alapból élőben streameljük (`--bundle-audio` nélkül).
- Az értékelés önértékelés: a megoldás megtekintése után te adod meg, hány pontot értél volna el. Ez alapján
  ütemezi az ismétlést.
