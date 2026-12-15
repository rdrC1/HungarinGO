# Függvények, sorozatok, analízis

## fuggveny-alap | Függvények alapfogalmai, jellemzés
= Értelmezési tartomány, értékkészlet, zérushely, monotonitás, szélsőérték: így jellemzel egy függvényt.
~ függvény|grafikon|értékkészlet|zérushely|értelmezési tartomány
### Alapfogalmak
- **Függvény**: hozzárendelés, amely az értelmezési tartomány **minden** eleméhez **pontosan egy** elemet rendel.
- **Értelmezési tartomány** (`D_f`): ahol a függvény értelmezve van (honnan veszünk x-et).
- **Értékkészlet** (`R_f`): a felvett függvényértékek halmaza.
- **Hozzárendelési szabály**: `f(x) = 2x + 3` vagy `f: x ↦ 2x + 3`.
- **Helyettesítési érték**: `f(4) = 2 · 4 + 3 = 11`.
### Jellemzés szempontjai
1. Értelmezési tartomány, értékkészlet
2. **Zérushely**: ahol `f(x) = 0` (a grafikon itt metszi az x tengelyt)
3. **Monotonitás**: hol nő, hol csökken
4. **Szélsőérték**: minimum, maximum (hely **és** érték!)
5. Paritás (emelt): páros, ha `f(−x) = f(x)` (y tengelyre szimmetrikus); páratlan, ha `f(−x) = −f(x)` (origóra szimmetrikus)
6. Periodicitás (pl. trigonometrikus függvények)
### Inverz és összetett függvény | E
- **Inverz függvény**: csak kölcsönösen egyértelmű függvénynek van; grafikonja az `y = x` egyenesre tükrözött kép. Pl. `2^x` inverze `log_2 x`.
- **Összetett függvény**: `f(g(x))`; előbb g-t, utána f-et alkalmazzuk.
! A „minimum helye” az x érték, a „minimum értéke” az y érték. A kérdés mindig az egyiket kérdezi.
### Ellenőrizd magad
? `f(x) = x^2 − 4`. Mi a zérushelye és a minimuma? :: Zérushely: −2 és 2; minimum helye 0, értéke −4.

## fuggveny-tipusok | Nevezetes függvények, transzformációk
= Lineáris, másodfokú, abszolútérték, gyök, fordított arányosság, exponenciális, logaritmus, trigonometrikus függvények grafikonja.
~ grafikon|meredekség|parabola|tengelypont|transzformáci
### A legfontosabb függvények
| Függvény | Grafikon | Fontos tudnivaló |
|---|---|---|
| `f(x) = mx + b` | egyenes | m: meredekség, b: ahol metszi az y tengelyt |
| `f(x) = x^2` | parabola | csúcs (0; 0), felfelé nyílik |
| `f(x) = \|x\|` | „V” alak | csúcs (0; 0) |
| `f(x) = √x` | fél parabola-ág | `x ≥ 0` |
| `f(x) = 1/x` | hiperbola | `x ≠ 0` |
| `f(x) = a^x` | exponenciális | `a > 1` nő, `0 < a < 1` csökken; mindig pozitív |
| `f(x) = log_a x` | logaritmus | `x > 0`; az `a^x` inverze |
| `sin x`, `cos x` | hullám | periódus `2π`, értékkészlet `[−1; 1]` |
| `tg x` | | periódus `π`, `x ≠ π/2 + kπ` |
### Transzformációk
| Változás | Hatás a grafikonra |
|---|---|
| `f(x) + c` | eltolás **felfelé** c-vel |
| `f(x − c)` | eltolás **jobbra** c-vel (fordított irány!) |
| `−f(x)` | tükrözés az x tengelyre |
| `f(−x)` | tükrözés az y tengelyre |
| `c · f(x)` | nyújtás az y tengely mentén |
| `f(c · x)` | zsugorítás az x tengely mentén (emelt) |
> Példa: `f(x) = (x − 2)^2 − 3` csúcsa **(2; −3)**, felfelé nyíló parabola.
- Másodfokú függvény **teljes négyzetté** alakítással: `x^2 + 4x + 1 = (x + 2)^2 − 3` → csúcs (−2; −3).
### Lineáris függvény részletesen
- Meredekség két pontból: `m = (y_2 − y_1)/(x_2 − x_1)`.
- `m > 0` nő, `m < 0` csökken, `m = 0` konstans.
### Ellenőrizd magad
? Hol van a `g(x) = (x + 1)^2 + 4` csúcspontja? :: (−1; 4)
? Mi a `h(x) = 2^x` értékkészlete? :: A pozitív valós számok: `]0; ∞[`

## sorozatok | Számtani és mértani sorozat
= Képletek az n-edik tagra és az első n tag összegére; szöveges feladatokban sokszor rejtve szerepelnek.
~ sorozat|számtani|mértani|differenci|hányados(a|ú)|első .*tag|tagjának összege
### Számtani sorozat
- Bármely két szomszédos tag különbsége állandó: **d** (differencia).
- `a_n = a_1 + (n − 1)d`
- `S_n = (a_1 + a_n)/2 · n = (2a_1 + (n − 1)d)/2 · n`
- Bármely tag a két szomszédjának számtani közepe: `a_n = (a_{n−1} + a_{n+1})/2`.
### Mértani sorozat
- Bármely két szomszédos tag hányadosa állandó: **q** (kvóciens), `a_1 ≠ 0`, `q ≠ 0`.
- `a_n = a_1 · q^{n−1}`
- `S_n = a_1 · (q^n − 1)/(q − 1)`, ha `q ≠ 1` (ha `q = 1`, akkor `S_n = n · a_1`)
- Pozitív tagoknál bármely tag a szomszédai mértani közepe: `a_n = √(a_{n−1} · a_{n+1})`.
### Végtelen mértani sor | E
- Ha `|q| < 1`: `S = a_1/(1 − q)`.
- Példa: `0,333… = 3/10 + 3/100 + … = (3/10)/(1 − 1/10) = 1/3`.
> Gondold végig, honnan indul a számozás: ha 2020 az első év, akkor a 2025-ös év a **6.** tag.
### Ellenőrizd magad
? Egy számtani sorozatban `a_1 = 3`, `d = 4`. Mennyi `a_{10}` és `S_{10}`? :: `a_{10} = 3 + 9 · 4 = 39`; `S_{10} = (3 + 39)/2 · 10 = 210`
? Mértani sorozat: `a_1 = 2`, `q = 3`. Mennyi `a_5`? :: `2 · 3^4 = 162`

## penzugy | Kamatos kamat, gyűjtőjáradék, törlesztés | E
= Pénzügyi számítások mértani sorozattal: rendszeres befizetés és hiteltörlesztés.
~ kamat|járadék|törleszt|hitel|betét|részlet
### Kamatos kamat
- `t_n = t_0 · q^n`, ahol `q = 1 + p/100`.
### Gyűjtőjáradék
- Minden év elején a összeget fizetünk be, éves kamattényező q. n év végén:
  - `S = a · q · (q^n − 1)/(q − 1)`
- Ha az év **végén** fizetünk be: `S = a · (q^n − 1)/(q − 1)`.
### Törlesztőrészlet
- `H` hitel, n évig évente a végén `x` törlesztés: `H · q^n = x · (q^n − 1)/(q − 1)`.
> Mindig rajzolj időtengelyt: melyik befizetés hány évig kamatozik?

## analizis | Határérték, folytonosság, deriválás | E
= A derivált a függvény meredeksége: ezzel keresünk szélsőértéket, monotonitást és érintőt.
~ derivál|érintő|szélsőérték|monoton|határérték|lokális
### Határérték, folytonosság
- Sorozat határértéke: `lim(1/n) = 0`; `lim((n + 1)/n) = 1`.
- Függvény **folytonos** egy pontban, ha ott a határértéke megegyezik a függvényértékkel.
### Deriválási szabályok
| Függvény | Derivált |
|---|---|
| `c` (konstans) | `0` |
| `x^n` | `n · x^{n−1}` |
| `sin x` | `cos x` |
| `cos x` | `−sin x` |
| `e^x` | `e^x` |
| `a^x` | `a^x · ln a` |
| `ln x` | `1/x` |
- `(f + g)′ = f′ + g′`, `(c · f)′ = c · f′`
- Szorzat: `(f · g)′ = f′g + fg′`
- Hányados: `(f/g)′ = (f′g − fg′)/g^2`
- Összetett: `(f(g(x)))′ = f′(g(x)) · g′(x)`
### Függvényvizsgálat deriválttal
1. `f′(x) > 0` → f szigorúan nő; `f′(x) < 0` → csökken.
2. Szélsőérték lehetséges helye: `f′(x) = 0`, **és** ott f′ előjelet vált.
   - `+` → `−`: **maximum**; `−` → `+`: **minimum**.
3. `f″(x) > 0`: konvex (alulról nézve „mosolygó”); `f″(x) < 0`: konkáv; inflexiós pont, ahol f″ előjelet vált.
- **Érintő egyenlete** az `x_0` pontban: `y − f(x_0) = f′(x_0) · (x − x_0)`.
! `f′(x_0) = 0` még nem elég: `f(x) = x^3`-nak 0-ban nincs szélsőértéke.
### Ellenőrizd magad
? Deriváld: `f(x) = 3x^4 − 2x + 5` :: `f′(x) = 12x^3 − 2`
? Hol van szélsőértéke az `f(x) = x^2 − 6x` függvénynek? :: `f′(x) = 2x − 6 = 0` → `x = 3`, ott minimum: `f(3) = −9`

## integral | Integrálszámítás | E
= Az integrál a deriválás megfordítása; a határozott integrállal területet számolunk.
~ integr|primitív függvény|\bdx\b|görbe alatti
### Primitív függvény
- F primitív függvénye f-nek, ha `F′ = f`. Bármely konstans hozzáadható: `∫ f(x) dx = F(x) + C`.
| f(x) | Primitív függvény |
|---|---|
| `x^n` (`n ≠ −1`) | `x^{n+1}/(n + 1)` |
| `1/x` | `ln \|x\|` |
| `sin x` | `−cos x` |
| `cos x` | `sin x` |
| `e^x` | `e^x` |
### Newton–Leibniz-formula
> `∫_a^b f(x) dx = F(b) − F(a)`
- Ha f nemnegatív `[a; b]`-n, ez a grafikon és az x tengely közti **terület**.
- Ha f az x tengely alatt van, az integrál negatív: a területhez abszolút értéket veszünk, és a zérushelyeknél szakaszokra bontunk.
- Két görbe közti terület: `∫_a^b (f(x) − g(x)) dx`, ahol `f ≥ g`.
### Ellenőrizd magad
? Mennyi `∫_0^2 x^2 dx`? :: `[x^3/3]` 0-tól 2-ig `= 8/3`
