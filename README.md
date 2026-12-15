# HungarinGO

**Érettségi-felkészítő PWA:** rövid, napi leckék **valódi érettségi feladatokból**, az elmúlt 10 év vizsgáiból.
Tárgyak: **magyar nyelv és irodalom, matematika, történelem, angol nyelv**, közép- és emelt szinten.

- **Személyre szabott terv:** az első megnyitáskor néhány kérdés (név, vizsgaév, tárgyak és szintek, jelenlegi
  szint, napi idő), ebből készül a saját tanulási útvonal. Nem feladatlapot kell választani: az app tárgyanként
  témakörökre (pl. „A 19. század”, „Nyelvhelyesség”, „Rövid feladatok”) bontja a feladatokat, és évfolyamokat
  keverve, mentésenként egyedi sorrendben adagolja őket.
- **Tananyag fül: a teljes érettségi követelmény a nulláról**, a 2024-es vizsgakövetelmények témakörei szerint,
  vázlatosan: rövid pontokba szedve, táblázatokkal, képletekkel, „Jegyezd meg!” és „Figyelj!” kiemelésekkel, és
  minden téma végén önellenőrző kártyákkal. Matematika (32 téma), történelem (47), magyar nyelv és irodalom (59:
  nyelvtan, stilisztika, irodalomelmélet, a kötelező szerzők és a portrék, világirodalom, dráma), angol (25:
  vizsgastratégiák, nyelvtan, a 10 témakör szókincse). Az emelt szintű részek csak emelt szinten látszanak.
  Minden témához tartozik egy „Gyakorold érettségi feladatokon” gomb, amely az adott témához kapcsolódó valódi
  érettségi feladatokból indít leckét; a „Megtanultam” jelölés a haladásba számít.
- **Haladás:** XP és szintek, napi cél, napi sorozat, térközös ismétlés (SM-2), gyenge pontok, vegyes gyakorlás.
- Minden feladat formázott szövegként jelenik meg, egy gombnyomással pedig **az eredeti PDF kivágott része** is.
- A megoldásnál a **javítási-értékelési útmutató hozzá tartozó része**, plusz a teljes útmutató és a teljes
  feladatlap beépített PDF-nézegetőben (nagyítás, kiemelés, letöltés).
- **Automatikus ellenőrzés, AI nélkül:** a megoldókulcsok a hivatalos útmutatókból készülnek előre (build
  időben), az app determinisztikusan, offline javít:
  - **angol:** az útmutató kulcsa, betűválasztós kérdéseknél gombokkal;
  - **történelem:** a rövid válaszos feladatok (fogalmak, nevek, évszámok, sorrendek, párosítások,
    „kettőt válasszon” halmazok, ékezet nélkül is), pontozással;
  - **matematika középszint, I. rész:** a végeredmény: számok bármilyen sorrendben, tört / tizedes tört /
    százalék / π-s alakban, ésszerű kerekítéssel; halmazok, intervallumok, képletek; A–D és igaz/hamis gombok,
    „minden hibás válasz –1 pont” szabállyal.

  A szöveges válaszok összevetése engedékeny (kis/nagybetű, írásjel, névelő, opcionális részek, alternatívák).
  Ahol az útmutató saját megfogalmazást is elfogad (indoklás, magyarázat, ábra), ott a hivatalos megoldás
  mellett a tanuló maga dönti el, jó volt-e. A tévesen elutasított válasz egy gombbal elfogadható.
- **Angol hanganyag beépített lejátszóval:** élőben streamel a hivatalos szerverről (vagy a beépített másolatból),
  zárolt képernyőn és fülhallgatóval is vezérelhető, ±10 mp, sebesség, sávválasztás.
- Csak értékelhető feladatok: a fogalmazások, esszék és szövegalkotási feladatok nincsenek benne.
- Offline működés: tantárgyanként letölthető minden PDF, adat és beépített hanganyag.
- Világos / sötét téma. Nincs fiók: a haladás a készüléken marad (export/import JSON-ben).
- Az eredeti feladatlapok és útmutatók a Profil → Eredeti feladatlapok alatt böngészhetők.

## Felépítés

```
pipeline/            Python adatfeldolgozás
  fetch.py           letölti a hivatalos PDF-eket az oktatas.hu archívumából (+ manifest)
  extract.py         feladatokra bontja őket: PDF-téglalapok, formázott szöveg, útmutató-párosítás
  hu_keys.py         történelem: megoldókulcs az útmutató rövid válaszaiból
  mat_keys.py        matematika: az I. rész végeredményei, a hivatalos útmutatóból kiírva
app/                 Vite + React + TypeScript PWA
  public/data/       a pipeline kimenete (index.json, exams/*.json, pdf/)
  scripts/catalog.mjs  build előtt: tárgy-szintenkénti kis katalógus (témakör, pontszám, téma) a tervezőnek
  learn/<tárgy>/*.md  a tananyag vázlatos jegyzetformátumban (lásd lent)
  scripts/learn.mjs    build előtt: a jegyzetekből public/data/learn/<tárgy>.json, és a témák összekötése a feladatokkal
  src/course.ts      a „tanár”: témakörök, leckék, sorrend, következő lecke
  src/grading.ts     válaszellenőrzés: szöveg, halmaz, szám (kerekítés, tört, π, %), képlet
  src/components/    Lesson (leckelejátszó), Pdf (kivágás + teljes nézegető, pdf.js), AudioPlayer
  src/screens/       Onboarding, Tanulás (útvonal), Tananyag, Ismétlés, Profil, Eredeti feladatlapok
.github/workflows/   build + GitHub Pages deploy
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
7. **Leckék:** az app futás közben, a katalógusból tervezi őket: témakörönként 1–4 feladat, a közös
   forrásszövegű feladatok együtt maradnak.

### A tananyag formátuma (`app/learn/`)

| Sor | Jelentés |
|---|---|
| `# Csoport` | témakörcsoport |
| `## id \| Cím \| E` | téma (`E`: csak emelt szint) |
| `= összefoglaló` | egysoros összefoglaló a listában |
| `~ regex` | mely feladatokhoz kapcsolódik (kis/nagybetű nem számít; ismételhető) |
| `~track nyh` | a témakör minden feladatához kapcsolódik |
| `### Alcím \| E` | szakasz (`E`: csak emelt szint) |
| `- ` / `1. ` | felsorolás (2 szóköz behúzással egymásba ágyazható) |
| `\| a \| b \|` | táblázat (az első sor a fejléc; `\\|` a cellában lévő függőleges vonal) |
| `> ` / `! ` | „Jegyezd meg!” / „Figyelj!” kiemelés |
| `? kérdés :: válasz` | önellenőrző kártya |

Soron belül: `*dőlt*`, `**félkövér**`, `` `képlet` `` (`^2`, `^{n+1}`, `_1`, `_{max}`). A `learn.mjs` hibával
megáll hiányzó összefoglalónál, üres témánál, ismétlődő azonosítónál, rossz oszlopszámú táblázatnál és
lezáratlan jelölésnél.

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
