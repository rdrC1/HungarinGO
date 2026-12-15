# Aritmetika, algebra, számelmélet

## muveletek | Műveletek, törtek, normálalak
= Műveleti sorrend, törtek, kerekítés és normálalak: ezekből épül fel minden számolás.
~ normálalak|kerekít|tört(ek)?\b|reciprok|abszolút érték
### Műveleti sorrend
1. Zárójel (belülről kifelé)
2. Hatványozás, gyökvonás
3. Szorzás, osztás (balról jobbra)
4. Összeadás, kivonás (balról jobbra)
- Azonosságok: felcserélhetőség `a + b = b + a`, csoportosíthatóság, **disztributivitás** `a(b + c) = ab + ac`.
### Törtek
- Bővítés, egyszerűsítés: számlálót és nevezőt **ugyanazzal** szorzod vagy osztod.
- Összeadás: közös nevezőre hozás (a nevezők **legkisebb közös többszöröse**).
- Szorzás: `a/b · c/d = ac/(bd)`; osztás: a reciprokkal szorzunk: `a/b : c/d = a/b · d/c`.
- Tizedes tört ↔ közönséges tört: `0,25 = 25/100 = 1/4`.
### Abszolút érték
- `|a|` a szám távolsága a 0-tól: `|−5| = 5`, `|3| = 3`.
- `|a| = a`, ha `a ≥ 0`; `|a| = −a`, ha `a < 0`.
### Normálalak
- Alakja: `a · 10^k`, ahol `1 ≤ a < 10` és k egész.
  - `345 000 = 3,45 · 10^5`, `0,0072 = 7,2 · 10^{−3}`
- Szorzásnál a 10-hatványok kitevői összeadódnak; utána igazítsd az `a`-t 1 és 10 közé.
### Kerekítés
- Az első elhagyott jegy 0–4: lefelé, 5–9: felfelé kerekítünk.
- „Két tizedesjegyre kerekítve”: `3,14159 ≈ 3,14`. „Ezresekre”: `12 567 ≈ 13 000`.
! Ha a feladat kerekítést kér, a végeredményt kerekítsd, ne a részeredményeket, különben eltérhet az utolsó jegy.
### Ellenőrizd magad
? Írd normálalakban: 0,000 48 :: `4,8 · 10^{−4}`
? Mennyi `2/3 + 3/4`? :: `8/12 + 9/12 = 17/12`

## szamelmelet | Oszthatóság, prímek, számrendszerek
= Oszthatósági szabályok, prímtényezős felbontás, lnko és lkkt, kettes számrendszer.
~ oszthat|osztója|prím|legnagyobb közös osztó|legkisebb közös többszörös|számrendszer|többszörös|kettes|páros|páratlan
### Oszthatósági szabályok
| Osztó | Szabály |
|---|---|
| 2 | az utolsó jegy páros |
| 3 | a számjegyek összege osztható 3-mal |
| 4 | az utolsó két jegyből álló szám osztható 4-gyel |
| 5 | az utolsó jegy 0 vagy 5 |
| 6 | osztható 2-vel **és** 3-mal |
| 8 | az utolsó három jegyből álló szám osztható 8-cal |
| 9 | a számjegyek összege osztható 9-cel |
| 10 | az utolsó jegy 0 |
| 12 | osztható 3-mal **és** 4-gyel |
! 12-vel való oszthatósághoz 3 és 4 kell, **nem** 2 és 6 (mert 2 és 6 nem relatív prímek; pl. a 18 osztható 2-vel és 6-tal, de 12-vel nem).
### Prímszámok
- **Prím**: pontosan két pozitív osztója van (1 és önmaga): 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, …
- Az 1 **nem** prím; a 2 az egyetlen páros prím.
- **Összetett szám**: kettőnél több pozitív osztója van.
- **A számelmélet alaptétele**: minden 1-nél nagyobb egész egyértelműen felírható prímek szorzataként.
  - `360 = 2^3 · 3^2 · 5`
- **Osztók száma**: ha `n = p^a · q^b · r^c`, akkor `(a+1)(b+1)(c+1)` pozitív osztója van. Pl. a 360-nak `4 · 3 · 2 = 24`.
### Lnko és lkkt
- **Legnagyobb közös osztó** (lnko): a **közös** prímtényezők a **legkisebb** kitevőn.
- **Legkisebb közös többszörös** (lkkt): **minden** előforduló prímtényező a **legnagyobb** kitevőn.
- `lnko(a; b) · lkkt(a; b) = a · b`
- **Relatív prímek**: lnko = 1.
> Példa: `24 = 2^3 · 3`, `90 = 2 · 3^2 · 5` → lnko = `2 · 3 = 6`, lkkt = `2^3 · 3^2 · 5 = 360`.
### Számrendszerek
- Helyiértékek kettes számrendszerben: …, 16, 8, 4, 2, 1.
  - `1011_2 = 8 + 0 + 2 + 1 = 11`
- Tízesből kettesbe: folyamatos osztás 2-vel, a maradékokat **alulról felfelé** olvasd: `13 = 1101_2`.
- Más alapú számrendszer ugyanígy: pl. `213_4 = 2 · 16 + 1 · 4 + 3 = 39`.
### Teljes indukció | E
- 1. lépés: igazold az állítást `n = 1`-re (vagy a legkisebb értékre).
- 2. lépés: tegyük fel, hogy igaz n-re (indukciós feltevés), és bizonyítsd `n + 1`-re.
### Ellenőrizd magad
? Osztható-e a 7 452 9-cel? :: 7 + 4 + 5 + 2 = 18, ami osztható 9-cel, tehát **igen**.
? Hány pozitív osztója van a 72-nek? :: `72 = 2^3 · 3^2` → `4 · 3 = 12`
? Írd át kettes számrendszerbe a 25-öt. :: `11001_2`

## hatvany | Hatvány, gyök, logaritmus
= A három művelet azonosságai: a legtöbb egyenlet és képlet átalakítása ezekre épül.
~ hatvány|gyök|logaritm|\blog|lg\b|exponenciális
### Hatványozás azonosságai
| Azonosság | Példa |
|---|---|
| `a^n · a^k = a^{n+k}` | `2^3 · 2^4 = 2^7` |
| `a^n : a^k = a^{n−k}` | `5^6 : 5^4 = 5^2` |
| `(a^n)^k = a^{n·k}` | `(3^2)^3 = 3^6` |
| `(a · b)^n = a^n · b^n` | `(2x)^3 = 8x^3` |
| `(a/b)^n = a^n / b^n` | `(2/3)^2 = 4/9` |
- `a^0 = 1` (ha `a ≠ 0`), `a^{−n} = 1/a^n`, `a^{1/n} = ⁿ√a`, `a^{k/n} = ⁿ√(a^k)`.
! `(−2)^2 = 4`, de `−2^2 = −4`: a hatványozás erősebb, mint az előjel.
### Gyökvonás
- `√a` az a **nemnegatív** szám, amelynek négyzete a (`a ≥ 0`). Ezért `√(x^2) = |x|`.
- `√a · √b = √(ab)`, `√a / √b = √(a/b)`, `(√a)^2 = a`.
- Bevitel a gyökjel alá / kihozatal: `√50 = √(25 · 2) = 5√2`.
- **Gyöktelenítés**: `1/√2 = √2/2`; `1/(√3 − 1) = (√3 + 1)/2` (bővítés a konjugálttal).
- Páratlan kitevőjű gyök negatív számból is létezik: `∛(−8) = −2`.
### Logaritmus
> **Definíció**: `log_a b` az a kitevő, amelyre a-t emelve b-t kapunk: `a^{log_a b} = b` (`a > 0`, `a ≠ 1`, `b > 0`).
- `log_2 8 = 3`, mert `2^3 = 8`; `lg 1000 = 3` (lg = 10-es alapú); `log_a 1 = 0`; `log_a a = 1`.
- Azonosságok:
  - `log_a (xy) = log_a x + log_a y`
  - `log_a (x/y) = log_a x − log_a y`
  - `log_a (x^k) = k · log_a x`
  - **Áttérés más alapra**: `log_a b = lg b / lg a` (számológéppel így számolsz).
! `log(x + y)` **nem** egyenlő `log x + log y`-nal.
### Ellenőrizd magad
? Mennyi `8^{2/3}`? :: `(∛8)^2 = 2^2 = 4`
? Mennyi `log_3 81`? :: 4, mert `3^4 = 81`
? Egyszerűsítsd: `√72` :: `√(36 · 2) = 6√2`

## kifejezesek | Algebrai kifejezések, nevezetes azonosságok
= Zárójelbontás, kiemelés, nevezetes szorzatok, algebrai törtek egyszerűsítése.
~ nevezetes|szorzattá|egyszerűsít|kiemel|algebrai tört
### Nevezetes azonosságok
- `(a + b)^2 = a^2 + 2ab + b^2`
- `(a − b)^2 = a^2 − 2ab + b^2`
- `(a + b)(a − b) = a^2 − b^2`
- `(a + b)^3 = a^3 + 3a^2b + 3ab^2 + b^3`
- `(a − b)^3 = a^3 − 3a^2b + 3ab^2 − b^3`
- `a^3 + b^3 = (a + b)(a^2 − ab + b^2)`, `a^3 − b^3 = (a − b)(a^2 + ab + b^2)` (emelt)
! `(a + b)^2 ≠ a^2 + b^2`: a `2ab` tag a leggyakoribb hiba.
### Szorzattá alakítás
1. **Kiemelés**: `6x^2 − 9x = 3x(2x − 3)`
2. **Nevezetes azonosság**: `x^2 − 25 = (x − 5)(x + 5)`, `x^2 − 6x + 9 = (x − 3)^2`
3. **Másodfokú kifejezés gyöktényezős alakja**: `ax^2 + bx + c = a(x − x_1)(x − x_2)`
### Algebrai törtek
1. Számlálót és nevezőt alakítsd szorzattá.
2. Add meg, mikor értelmes: **a nevező nem lehet 0**.
3. Egyszerűsíts a közös tényezővel (csak szorzótényezővel lehet, tagonként nem!).
> Példa: `(x^2 − 4)/(x^2 + 2x) = (x − 2)(x + 2)/(x(x + 2)) = (x − 2)/x`, ha `x ≠ 0` és `x ≠ −2`.
### Ellenőrizd magad
? Bontsd fel: `(2x − 3)^2` :: `4x^2 − 12x + 9`
? Alakítsd szorzattá: `x^2 − 49` :: `(x − 7)(x + 7)`

## aranyossag | Arányosság, százalékszámítás
= Egyenes és fordított arányosság, százalék, kamatos kamat: a hétköznapi szöveges feladatok alapja.
~ százalék|%|arány|kamat|áfa|árengedmény|drágul|olcsó|csökken.*%|nő.*%|forint
### Arányosság
- **Egyenes arányosság**: a két mennyiség hányadosa állandó (`y/x = k`); kétszer annyi → kétszer annyi. Grafikonja origón átmenő egyenes.
- **Fordított arányosság**: a szorzatuk állandó (`x · y = k`); kétszer annyi munkás → fele annyi idő. Grafikonja hiperbola.
- **Arányos osztás**: 120-at 2 : 3 arányban osztunk → 5 rész, 1 rész = 24 → **48 és 72**.
### Százalékszámítás
- Alapfogalmak: **alap** (100%), **százalékláb** (p%), **százalékérték**.
- `százalékérték = alap · p/100`
- Növelés p%-kal: szorzás `(1 + p/100)`-zal; csökkentés: `(1 − p/100)`-zal.
  - 20%-os drágulás: `· 1,2`; 15%-os árengedmény: `· 0,85`.
- Egymás utáni változások szorzódnak: +10%, majd −10% → `1,1 · 0,9 = 0,99`, vagyis **1%-os csökkenés**.
! Ha valami 25%-kal drágult, az eredeti árhoz visszatéréshez **20%-os** csökkentés kell (`1,25 · 0,8 = 1`), nem 25%.
### Kamatos kamat, növekedés
- n év után: `t_n = t_0 · (1 + p/100)^n`
- Csökkenés (pl. értékvesztés): `t_n = t_0 · (1 − p/100)^n`
- Ha n az ismeretlen: logaritmussal oldod meg.
### Ellenőrizd magad
? Egy 8000 Ft-os cipőt 15%-kal leáraznak. Mennyi az új ár? :: `8000 · 0,85 = 6800` Ft
? Mennyi lesz 100 000 Ft 3 év múlva évi 5%-os kamattal? :: `100 000 · 1,05^3 ≈ 115 763` Ft

## kozepertekek | Középértékek, egyenlőtlenségek
= Számtani, mértani, harmonikus és négyzetes közép; a köztük lévő egyenlőtlenség szélsőérték-feladatokban segít.
~ számtani közep|mértani közep|harmonikus közép|négyzetes közép
### Két pozitív szám középértékei
| Közép | Képlet |
|---|---|
| harmonikus | `H = 2/(1/a + 1/b) = 2ab/(a + b)` |
| mértani | `G = √(ab)` |
| számtani | `A = (a + b)/2` |
| négyzetes | `Q = √((a^2 + b^2)/2)` |
> `H ≤ G ≤ A ≤ Q`; egyenlőség csak `a = b` esetén.
### Alkalmazás
- Adott kerületű téglalapok közül a **négyzet** területe a legnagyobb (számtani–mértani közép).
- Átlagsebesség oda-vissza úton: a két sebesség **harmonikus** közepe, nem a számtani!
### Ellenőrizd magad
? Mennyi a 4 és a 9 mértani közepe? :: `√36 = 6`
? Oda 60 km/h, vissza 40 km/h. Mennyi az átlagsebesség? :: `2 · 60 · 40/100 = 48` km/h
