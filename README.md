# HungarinGO

Érettségire gyakorló webapp (PWA) magyarból, matekból, történelemből és angolból, közép- és emelt szinten.
A feladatok a 2017 és 2026 közötti május–júniusi és októberi vizsgák feladatlapjairól vannak, a javításhoz pedig
a hivatalos javítási-értékelési útmutatókat használja. Élőben: https://rdrc1.github.io/HungarinGO/

Az első indításkor megkérdezi, melyik tárgyakból és milyen szinten érettségizel, mikor, és mennyi időd van
naponta. A tanulás a Tananyag fülön indul: a vizsgakövetelmények teljes anyaga, témánként, nulláról. Minden
témához tartoznak valódi érettségi feladatok, ezekkel ott helyben lehet gyakorolni, és az eredmény a témánál
látszik.

Ha egy tárgy összes témáját megtanultad, megnyílik a Gyakorlás fül. Aki mégis rögtön feladatokkal kezdene, egy
megerősítés után tárgyanként kihagyhatja a tananyagot, és később vissza is zárhatja. Ott tárgyanként egy útvonal vár rövid, 1–4
feladatos leckékből, ismétléssel. A feladatok témakörök szerint jönnek, nem feladatlaponként, és mentésenként
más sorrendben, hogy ne egy-egy év sorait magold be.

Minden feladat megjelenik szövegként, és egy gombbal az eredeti PDF megfelelő kivágásaként is. Megoldás után az
útmutató hozzá tartozó része látszik, a teljes feladatlap és útmutató pedig a beépített PDF-nézőben nyitható meg.

A javítás nem használ AI-t. A megoldókulcsok build közben készülnek az útmutatókból, és az app offline,
mindig ugyanúgy pontoz:

- angolból az útmutató kulcsa alapján;
- történelemből a rövid válaszos feladatokat (fogalom, név, évszám, sorrend, párosítás), ékezet nélkül is;
- matek középszint I. részéből a végeredményt. Elfogadja a törtet, a tizedes törtet, a százalékot és a π-s
  alakot, ésszerű kerekítéssel.

Ahol az útmutató saját megfogalmazást is elfogad (indoklás, magyarázat, ábra), ott a hivatalos megoldás
mellett te döntöd el, jó volt-e. Ha az app tévesen utasít el egy választ, egy gombbal elfogadhatod. A
fogalmazások és esszék kimaradtak, mert ezeket nem lehet megbízhatóan gépi úton értékelni.

A tananyag a 2024-es vizsgakövetelményeket követi: matekból 32, történelemből 47, magyarból 59, angolból 25
téma. Rövid vázlatok, táblázatok és képletek, a végén önellenőrző kártyák. Az emelt szintű részek csak emelt
szinten jelennek meg. A témánkénti gyakorlás külön számolódik, nem lépteti a Gyakorlás fül útvonalát.

Az Ismétlés fül a tananyagra épül, és mindig elérhető. Ide jönnek vissza a témáknál gyakorolt feladatok, SM-2
ütemezéssel: ami nem ment, másnap visszajön, ami jól ment, egyre ritkábban. Vegyes feladatsort is kérhetsz a már
megtanult témákból, és az itt adott válaszok is a témájukhoz számítanak. Van még XP, napi cél és sorozat. Az
angol hanganyag a hivatalos szerverről streamel, és zárolt képernyőn is vezérelhető. Tárgyanként minden
letölthető offline használatra. Fiók nincs, a haladás a készüléken marad, és JSON-fájlba menthető.

## Felépítés

```
pipeline/              Python: letöltés és feldolgozás
  fetch.py             a hivatalos PDF-ek letöltése az oktatas.hu archívumából
  extract.py           feladatokra bontás: PDF-téglalapok, formázott szöveg, útmutató-párosítás
  hu_keys.py           történelem: megoldókulcs az útmutató rövid válaszaiból
  mat_keys.py          matematika: az I. rész végeredményei
app/                   Vite + React + TypeScript
  public/data/         a pipeline kimenete (index.json, exams/*.json, pdf/)
  learn/<tárgy>/*.md   a tananyag (formátum lent)
  scripts/catalog.mjs  tárgyankénti katalógus a leckék tervezéséhez
  scripts/learn.mjs    a tananyagból JSON, és a témák összekötése a feladatokkal
  src/course.ts        leckék, sorrend, következő lecke
  src/grading.ts       válaszellenőrzés
  src/components/      lecke, PDF-néző, hanglejátszó
  src/screens/         képernyők
.github/workflows/     build és GitHub Pages deploy
```

### Hogyan lesz a PDF-ből feladat?

A pipeline először kiszűri az oldalanként ismétlődő fejlécet és láblécet, majd megkeresi a vizsgarészeket
(„I. Szövegértés”, „Nyelvhelyesség” stb.). A feladatok kezdetét a bal margón álló, általában félkövér
sorszámokból ismeri fel. Ezek közül a leghosszabb folyamatos számsort tartja meg, így a forrásszövegek
belső felsorolásai nem zavarják meg.

Egy feladat a saját sorszámától a következőig tart, akár több oldalon át, és a pontozótábla előtt ér véget.
Ezekből a téglalapokból lesz az eredeti részlet kivágása, amit a böngésző pdf.js-sel renderel. A szövegből
bekezdések lesznek, megmarad a félkövér, a dőlt, a felső és az alsó index, az elválasztott szavak pedig
összeforrnak. A Symbol, MT Extra és Wingdings betűtípusú jeleket (≤, ∈, π, pipa, felsorolásjel) a pipeline
betűtípus szerint alakítja vissza rendes karakterekké, mert a PDF ezeket olyan kódokon tárolja, amelyeket a
böngésző üres négyzetként jelenítene meg.

Ha a kinyert szöveg rossz, alapból a kivágás látszik. Ilyen a több sorba szétesett képlet (tört, kitevő, gyökjel),
az útmutató táblázatában egymásba csúszott oszlop, vagy ha ábra van a feladatban. Ha a pontszám-oszlop csak
kettévág egy mondatot, a pipeline összeilleszti, és a pontszámot a mondat után teszi.

Az útmutatóval ugyanez történik, a párosítás pedig rész és sorszám alapján megy. A pontszám az útmutató
„Összesen: X pont” soraiból vagy a feladatlap pontdobozaiból jön.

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

## Adatok frissítése

Az oktatas.hu külföldi és felhős IP-címekről nem érhető el, ezért az adatokat egyszer egy itthoni gépen kell
letölteni. Utána minden a repóban van (PDF-ek, feldolgozott feladatok, megoldókulcsok), a build és a deploy
már nem függ az oktatas.hu-tól.

```bash
./pipeline/update_data.sh                 # letölt, feldolgoz, commitol (angol hang: élő stream)
./pipeline/update_data.sh --bundle-audio  # az mp3-akat is a repóba teszi (teljesen offline, nagy méret)
git push
```

Ha a hanganyag zip-ben van fent, a pipeline sávokra bontja, mert zip-et a böngésző nem tud streamelni.
Új vizsgaidőszak után elég újra lefuttatni.

## Futtatás

```bash
pip install -r pipeline/requirements.txt
./pipeline/update_data.sh               # vagy: cd app && npm run data

cd app
npm install
npm run dev        # fejlesztői szerver
npm run build      # éles build az app/dist mappába (statikus, bárhol hosztolható)
```

A `.github/workflows/deploy.yml` a repóba commitolt adatokból deployol GitHub Pages-re (Settings → Pages →
Source: GitHub Actions). Más alútvonalhoz: `BASE=/alutvonal/ npm run build`.

Telepíteni iPhone-on és iPaden a Safari Megosztás → Főképernyőhöz adás menüjével lehet, Androidon a Chrome
„Alkalmazás telepítése” pontjával, számítógépen a Chrome vagy az Edge címsorában lévő ikonnal.

## Jogi megjegyzés

Nem hivatalos alkalmazás. A feladatsorokat és az útmutatókat az Oktatási Hivatal tette közzé
([oktatas.hu](https://www.oktatas.hu/kozneveles/erettsegi/feladatsorok)), és az app minden feladatnál az eredeti
dokumentumra hivatkozik. A szöveges változat automatikusan készült a PDF-ekből. Ha eltér az eredetitől, az
eredeti a mérvadó.
