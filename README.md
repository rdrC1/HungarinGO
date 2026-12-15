# HungarinGO 🇭🇺

**Érettségi gyakorló PWA:** gamifikált, falatnyi leckék **valódi érettségi feladatokból**, az elmúlt 10 év
vizsgáiból. Tárgyak: **magyar nyelv és irodalom, matematika, történelem, angol nyelv**, közép- és emelt szinten.

- 📱 Telefonra tervezve, de iPadOS, Android, Windows, macOS és Linux alatt is telepíthető (PWA)
- 🧩 Minden feladat formázott szövegként jelenik meg, **egy gombnyomással pedig az eredeti PDF kivágott része** is
- 🔑 A megoldásnál a **javítási-értékelési útmutató hozzá tartozó része**, plusz a teljes útmutató és a teljes feladatlap
  beépített PDF-nézegetőben (nagyítás, kiemelés, letöltés)
- 🔥 Napi sorozat, XP, napi cél, haladás, térközös ismétlés (SM-2), gyenge pontok, vegyes gyakorlás
- ✈️ Offline működés: tantárgyanként letölthető minden PDF és adat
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

## Futtatás

```bash
pip install -r pipeline/requirements.txt
python3 pipeline/fetch.py --out data/raw --years 10      # hivatalos PDF-ek letöltése (vagy: cd app && npm run data)
python3 pipeline/extract.py --raw data/raw --out app/public/data

cd app
npm install
npm run dev        # fejlesztés
npm run build      # éles build: app/dist (statikus, bárhol hosztolható)
```

GitHub Pages-re a `.github/workflows/deploy.yml` deployol (Settings → Pages → Source: GitHub Actions).
Más alútvonal esetén: `BASE=/alutvonal/ npm run build`.

### Telepítés

- **iPhone / iPad:** Safari → Megosztás → *Főképernyőhöz adás*
- **Android:** Chrome → *Alkalmazás telepítése* (vagy a Profil → Telepítés gomb)
- **Windows / macOS / Linux:** Chrome / Edge címsor → telepítés ikon

## Megjegyzések

- Nem hivatalos alkalmazás. A feladatsorok és útmutatók az **Oktatási Hivatal** által nyilvánosan közzétett
  dokumentumok ([oktatas.hu](https://www.oktatas.hu/kozneveles/erettsegi/feladatsorok)); az alkalmazás mindenhol
  hivatkozik az eredeti forrásra.
- Az angol hallott szövegértés hanganyagai nagy méretűek, ezért ezekhez az eredeti letöltési linket adjuk.
- Az értékelés önértékelés: a megoldás megtekintése után te adod meg, hány pontot értél volna el. Ez alapján
  ütemezi az ismétlést.
