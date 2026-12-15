# Gondolkodási módszerek

## halmazok | Halmazok
= Halmazműveletek, Venn-diagram, számosság: a legtöbb érettségin van belőle 2–3 pontos feladat.
~ (?<!számok |egészek |számok hal- )halmaz(?!án|ában)|Venn|komplementer|∩|∪
### Alapfogalmak
- **Halmaz**: jól meghatározott dolgok összessége; minden dologról eldönthető, hogy eleme-e.
  - Jelölés: `a ∈ A` (eleme), `b ∉ A` (nem eleme).
- **Üres halmaz**: `∅` vagy `{ }`; nincs eleme.
- **Részhalmaz**: `B ⊆ A`, ha B minden eleme A-nak is eleme.
  - Minden halmaz részhalmaza önmagának, és `∅` minden halmaznak részhalmaza.
  - **Valódi részhalmaz**: `B ⊂ A`, ha `B ⊆ A` és `B ≠ A`.
- **Alaphalmaz** (`H` vagy `U`): az a halmaz, amelyen belül dolgozunk.
- **Számosság**: az elemek száma, jele `|A|`.
### Műveletek
| Művelet | Jel | Mit tartalmaz? |
|---|---|---|
| unió (egyesítés) | `A ∪ B` | ami A-ban **vagy** B-ben benne van |
| metszet (közös rész) | `A ∩ B` | ami A-ban **és** B-ben is benne van |
| különbség | `A \ B` | ami A-ban benne van, de B-ben nincs |
| komplementer | `A̅` | ami az alaphalmazban van, de A-ban nincs |
- Ha `A ∩ B = ∅`, a két halmaz **diszjunkt** (nincs közös elemük).
- **De Morgan-azonosságok**: `(A ∪ B)̅ = A̅ ∩ B̅` és `(A ∩ B)̅ = A̅ ∪ B̅`.
### Hány eleme van?
- **Két halmaz** (logikai szita): `|A ∪ B| = |A| + |B| − |A ∩ B|`
- **Három halmaz**: `|A ∪ B ∪ C| = |A| + |B| + |C| − |A ∩ B| − |A ∩ C| − |B ∩ C| + |A ∩ B ∩ C|`
- Egy n elemű halmaz részhalmazainak száma: `2^n` (az üres halmazt és önmagát is beleértve).
> Szöveges feladatnál rajzolj Venn-diagramot, és **belülről kifelé** töltsd ki: először a közös részt (a mindhárom halmazba tartozókat), utána a kettesével közös részeket, végül a csak egy halmazba tartozókat.
! A „csak angolul tanul” nem ugyanaz, mint az „angolul tanul”: az előbbiből a közös részt is ki kell vonni.
### Ellenőrizd magad
? A = {1; 2; 3; 4}, B = {3; 4; 5}. Mi `A \ B` és `A ∩ B`? :: `A \ B = {1; 2}`, `A ∩ B = {3; 4}`.
? Egy 30 fős osztályban 18-an kosaraznak, 15-en fociznak, 6-an egyiket sem. Hányan űzik mindkettőt? :: 30 − 6 = 24 sportol; 18 + 15 − 24 = **9** űzi mindkettőt.
? Hány részhalmaza van egy 5 elemű halmaznak? :: `2^5` = **32**.

## intervallumok | Számhalmazok, intervallumok
= A számhalmazok egymásba ágyazódnak; az intervallum a számegyenes egy összefüggő darabja.
~ intervallum|racionális
### Számhalmazok
- `ℕ` természetes számok: 0; 1; 2; 3; …
- `ℤ` egész számok: …; −2; −1; 0; 1; 2; …
- `ℚ` racionális számok: felírhatók `p/q` alakban (p, q egész, `q ≠ 0`); tizedes alakjuk véges vagy végtelen szakaszos.
- `ℚ*` irracionális számok: végtelen, **nem** szakaszos tizedes tört, pl. `√2`, `π`.
- `ℝ` valós számok: a racionális és az irracionális számok együtt.
> `ℕ ⊂ ℤ ⊂ ℚ ⊂ ℝ`, és `ℚ ∪ ℚ* = ℝ`.
### Intervallumok
| Jelölés | Jelentés | Végpontok |
|---|---|---|
| `[a; b]` | `a ≤ x ≤ b` | zárt: mindkét végpont benne van |
| `]a; b[` vagy `(a; b)` | `a < x < b` | nyitott: egyik sincs benne |
| `[a; b[` | `a ≤ x < b` | balról zárt, jobbról nyitott |
| `]−∞; a]` | `x ≤ a` | a végtelen felé mindig nyitott |
- A számegyenesen: **teli karika** = a végpont benne van, **üres karika** = nincs benne.
! A `∞` sosem tartozik az intervallumhoz, ezért mellette mindig nyitott a zárójel.
### Ellenőrizd magad
? Racionális-e a `0,121212…` szám? :: Igen: végtelen szakaszos tizedes tört, `12/99 = 4/33`.
? Mi `[−2; 5] ∩ ]3; 8]`? :: `]3; 5]`

## logika | Matematikai logika
= Állítások, tagadás, „és”, „vagy”, „ha…, akkor”: az igaz/hamis feladatok alapja.
~ igaz vagy hamis|igazságérték|tagadás|logikai|megfordítás
### Alapfogalmak
- **Állítás (kijelentés)**: olyan mondat, amelyről egyértelműen eldönthető, hogy igaz vagy hamis.
- **Tagadás (negáció)**, `¬A`: pontosan akkor igaz, ha A hamis.
- **Konjunkció („és”)**, `A ∧ B`: csak akkor igaz, ha **mindkettő** igaz.
- **Diszjunkció („vagy”)**, `A ∨ B`: akkor igaz, ha **legalább az egyik** igaz (megengedő vagy).
- **Implikáció („ha A, akkor B”)**, `A → B`: csak akkor hamis, ha A igaz és B hamis.
- **Ekvivalencia („akkor és csak akkor”)**, `A ↔ B`: akkor igaz, ha A és B logikai értéke azonos.
### Igazságtábla
| A | B | `A ∧ B` | `A ∨ B` | `A → B` | `A ↔ B` |
|---|---|---|---|---|---|
| i | i | i | i | i | i |
| i | h | h | i | h | h |
| h | i | h | i | i | h |
| h | h | h | h | i | i |
### Kvantorok tagadása
- „**Minden** hal úszik.” tagadása: „**Van olyan** hal, amely **nem** úszik.”
- „**Van olyan** szám, amely páros.” tagadása: „**Minden** szám páratlan.” (= Egyik szám sem páros.)
- `¬(A ∧ B) = ¬A ∨ ¬B` és `¬(A ∨ B) = ¬A ∧ ¬B`.
### Tétel, megfordítás
- **Megfordítás**: „ha A, akkor B” megfordítása „ha B, akkor A”. Igaz tétel megfordítása lehet hamis!
  - Példa: „Ha egy szám osztható 4-gyel, akkor páros.” igaz; a megfordítása („ha páros, akkor osztható 4-gyel”) hamis (pl. 6).
- **Szükséges feltétel**: B szükséges A-hoz, ha `A → B`. **Elégséges feltétel**: A elégséges B-hez, ha `A → B`.
- **Kontrapozíció**: `A → B` ugyanaz, mint `¬B → ¬A`.
! Az „A tagadása” nem az ellentéte: „Minden diák szorgalmas” tagadása **nem** az, hogy „minden diák lusta”.
### Ellenőrizd magad
? Tagadd: „Minden négyzet téglalap.” :: „Van olyan négyzet, amely nem téglalap.”
? Mikor hamis a „Ha esik, akkor viszem az esernyőt” állítás? :: Csak akkor, ha esik, és **nem** viszem az esernyőt.

## kombinatorika | Kombinatorika
= Sorba rendezés, kiválasztás, ismétléssel vagy anélkül: mindig két kérdés dönt, hogy számít-e a sorrend és lehet-e ismétlés.
~ hányféle|hány különböző|sorrendben|faktoriális|binomiális együttható
### Döntési táblázat
| | Számít a sorrend | Nem számít a sorrend |
|---|---|---|
| **Nincs ismétlés** | permutáció `n!` / variáció `n!/(n−k)!` | kombináció `C(n, k)` |
| **Van ismétlés** | ismétléses variáció `n^k` | ismétléses kombináció (emelt) |
### Képletek
- **Permutáció** (n különböző elem sorba rendezése): `n! = 1 · 2 · … · n`; `0! = 1`.
- **Ismétléses permutáció** (pl. MATEMATIKA betűi): `n!/(k_1! · k_2! · …)`, ahol `k_i` az azonos elemek száma.
- **Variáció** (n elemből k-t kiválasztunk, **sorrend számít**): `n · (n−1) · … · (n−k+1) = n!/(n−k)!`
- **Ismétléses variáció** (pl. totó, PIN-kód): `n^k`
- **Kombináció** (n elemből k-t, **sorrend nem számít**): `C(n, k) = n!/(k! · (n−k)!)`, olvasd: „n alatt a k”.
### Binomiális együttható tulajdonságai
- `C(n, 0) = C(n, n) = 1`, `C(n, 1) = n`
- Szimmetria: `C(n, k) = C(n, n−k)`
- **Pascal-háromszög**: `C(n, k) + C(n, k+1) = C(n+1, k+1)`
- `C(n, 0) + C(n, 1) + … + C(n, n) = 2^n`
### Binomiális tétel | E
- `(a + b)^n = C(n,0)a^n + C(n,1)a^{n−1}b + … + C(n,n)b^n`
- Példa: `(a + b)^3 = a^3 + 3a^2b + 3ab^2 + b^3`
### Ismétléses kombináció | E
- n féle elemből k darabot választunk, ismétlés megengedett, sorrend nem számít: `C(n+k−1, k)`.
### Stratégia
1. Számít-e a sorrend? (Ha felcseréled a kiválasztottakat, más esetet kapsz?)
2. Lehet-e ismétlés?
3. Ha bonyolult: **összeszámolás esetekre bontással** (összeadás) vagy **lépésenként** (szorzás).
4. Ha a „legalább egy” szerepel: gyakran egyszerűbb a **komplementer**: összes − rossz esetek.
! „Kiválaszt 3 embert egy bizottságba”: sorrend nem számít → kombináció. „Elnököt, titkárt és pénztárost választ”: számít → variáció.
### Ellenőrizd magad
? Hányféleképpen ülhet le 5 ember egy padra? :: `5! = 120`
? Egy 20 fős osztályból 3 fős küldöttséget választanak. Hányféleképpen? :: `C(20, 3) = 1140`
? Hány négyjegyű PIN-kód van (0–9 számjegyek)? :: `10^4 = 10 000`

## grafok | Gráfok
= Pontok és élek: fokszám, összefüggőség, fa; ismeretségi és mérkőzés-feladatok kulcsa.
~ gráf|fokszám|kézfog|körmérkőzés|ismeretség
### Alapfogalmak
- **Gráf**: pontok (csúcsok) és az őket összekötő élek.
- **Fokszám**: egy csúcsból kiinduló élek száma (hurokél kettőt számít).
- **Egyszerű gráf**: nincs benne hurokél és többszörös él.
- **Teljes gráf** (`K_n`): bármely két csúcs össze van kötve; élszáma `n(n−1)/2`.
- **Összefüggő gráf**: bármely csúcsból bármelyikbe el lehet jutni az éleken.
- **Kör**: zárt útvonal, amelyben a csúcsok nem ismétlődnek.
- **Fa**: összefüggő, körmentes gráf; n csúcsú fának `n − 1` éle van.
### A legfontosabb tétel
> **Fokszámösszeg = 2 · élszám.** Ezért a páratlan fokszámú csúcsok száma mindig **páros**.
- Következmény: nincs olyan gráf, amelynek fokszámai pl. 3; 3; 2; 1 (az összeg páratlan).
### Tipikus feladatok
- „Mindenki mindenkivel egyszer játszott”: teljes gráf, mérkőzések száma `n(n−1)/2`.
- „Hányan fogtak kezet?”: élek száma = fokszámösszeg / 2.
- Rajzolj gráfot a megadott fokszámokkal: először ellenőrizd, hogy az összeg páros-e, és hogy egyszerű gráfban egyik fokszám sem nagyobb `n − 1`-nél.
! Egyszerű gráfban nem lehet egyszerre `n − 1` fokú csúcs (mindenkit ismer) és 0 fokú csúcs (senkit sem ismer).
### Ellenőrizd magad
? Hány mérkőzést játszanak, ha 8 csapat körmérkőzést vív? :: `8 · 7 / 2 = 28`
? Lehet-e egy gráfban 5 darab páratlan fokszámú csúcs? :: Nem, a páratlan fokú csúcsok száma mindig páros.
? Hány éle van egy 10 csúcsú fának? :: 9
