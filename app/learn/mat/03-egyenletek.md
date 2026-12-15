## elsofoku | Elsőfokú egyenletek, egyenlőtlenségek, egyenletrendszerek
= Mérlegelv, egyenlőtlenség megfordulása, két ismeretlenes egyenletrendszerek, szöveges feladatok felírása.
~ egyenletrendszer|egyenlőtlenség|elsőfokú
### Mérlegelv
- Az egyenlet mindkét oldalával **ugyanazt** a műveletet végezzük (kivéve 0-val szorzás/osztás).
- Lépések: zárójelbontás → törtek eltüntetése (szorzás a közös nevezővel) → rendezés → osztás.
- **Ellenőrzés**: helyettesítsd vissza az eredeti egyenletbe!
### Egyenlőtlenségek
- Ugyanúgy oldjuk meg, **de negatív számmal szorozva vagy osztva megfordul a reláció**: `−2x < 6` → `x > −3`.
- A megoldás általában intervallum; add meg számegyenesen is.
### Egyenletrendszerek (2 ismeretlen)
1. **Behelyettesítő módszer**: az egyikből kifejezed az egyik ismeretlent, és beírod a másikba.
2. **Egyenlő együtthatók módszere**: összeadod/kivonod az egyenleteket, hogy egy ismeretlen kiessen.
3. **Grafikus**: a két egyenes metszéspontja a megoldás.
- Lehet 1 megoldás, nincs megoldás (párhuzamos egyenesek), vagy végtelen sok (egybeeső egyenesek).
### Szöveges feladat lépései
1. Jelöld az ismeretlent (`x =` …, mértékegységgel!).
2. Írd fel az összefüggéseket egyenletként.
3. Oldd meg.
4. **Ellenőrizd a szöveg alapján**, és válaszolj szövegesen.
! A megoldás végén mindig válaszolj a kérdésre („Az apa 42 éves.”), az érettségin erre is jár pont.
### Ellenőrizd magad
? Oldd meg: `3(x − 2) = x + 4` :: `3x − 6 = x + 4` → `2x = 10` → `x = 5`
? Oldd meg: `−3x + 2 ≥ 11` :: `−3x ≥ 9` → `x ≤ −3`

## masodfoku | Másodfokú egyenletek
= Megoldóképlet, diszkrimináns, Viète-formulák, gyöktényezős alak, másodfokú egyenlőtlenség.
~ másodfokú|diszkrimináns|gyöktényezős|Viète
### Megoldóképlet
- Alak: `ax^2 + bx + c = 0`, ahol `a ≠ 0`.
- `x_{1,2} = (−b ± √(b^2 − 4ac)) / (2a)`
- **Diszkrimináns**: `D = b^2 − 4ac`
| D értéke | Valós megoldások száma |
|---|---|
| `D > 0` | 2 különböző |
| `D = 0` | 1 (kettős gyök) |
| `D < 0` | nincs valós megoldás |
### Gyorsabb utak
- `c = 0`: kiemelés: `x^2 − 5x = 0` → `x(x − 5) = 0` → `x = 0` vagy `x = 5`.
- `b = 0`: `x^2 = 9` → `x = ±3` (mindkét gyök kell!).
- Teljes négyzetté alakítás: `x^2 − 6x + 5 = (x − 3)^2 − 4`.
### Viète-formulák, gyöktényezős alak
- `x_1 + x_2 = −b/a`, `x_1 · x_2 = c/a`
- Gyöktényezős alak: `ax^2 + bx + c = a(x − x_1)(x − x_2)`
### Másodfokú egyenlőtlenség
1. Oldd meg a hozzá tartozó egyenletet (zérushelyek).
2. Vázold a parabolát: `a > 0` felfelé, `a < 0` lefelé nyílik.
3. Olvasd le, hol van a tengely felett (`> 0`) vagy alatt (`< 0`).
> Példa: `x^2 − x − 6 < 0` → gyökök: −2 és 3; felfelé nyíló parabola → **`−2 < x < 3`**.
### Ellenőrizd magad
? Oldd meg: `x^2 − 5x + 6 = 0` :: `D = 1` → `x_1 = 2`, `x_2 = 3`
? Hány valós megoldása van: `x^2 + 2x + 5 = 0`? :: `D = 4 − 20 = −16 < 0` → nincs

## egyeb-egyenletek | Gyökös, abszolútértékes, törtes egyenletek
= Értelmezési tartomány és ellenőrzés: e nélkül hamis gyököt kaphatsz.
~ √|gyökös|abszolút ?érték|törtes
### Mindig az első lépés
> Írd fel az **értelmezési tartományt**: gyök alatt `≥ 0`, nevezőben `≠ 0`, logaritmus mögött `> 0`.
### Gyökös egyenlet
1. Különítsd el a gyököt az egyik oldalon.
2. Emeld négyzetre mindkét oldalt.
3. Oldd meg, majd **ellenőrizz**: a négyzetre emelés hamis gyököt hozhat.
- Példa: `√(x + 7) = x + 1` → `x + 7 = x^2 + 2x + 1` → `x^2 + x − 6 = 0` → `x = 2` vagy `x = −3`. Ellenőrzés: `x = −3`-ra a jobb oldal −2, de a gyök nem negatív, ezért **csak `x = 2`** jó.
### Abszolútértékes egyenlet
- `|x − 3| = 5` → `x − 3 = 5` vagy `x − 3 = −5` → `x = 8` vagy `x = −2`.
- Bonyolultabbnál: esetszétválasztás (`x − 3 ≥ 0` és `x − 3 < 0`).
### Törtes egyenlet
- Kikötés: a nevező nem 0. Szorozz be a közös nevezővel, és végén nézd meg, megfelel-e a kikötésnek.
### Ellenőrizd magad
? Oldd meg: `|2x + 1| = 7` :: `2x + 1 = 7` → `x = 3`, vagy `2x + 1 = −7` → `x = −4`
? Miért kell ellenőrizni a gyökös egyenletet? :: Mert a négyzetre emelés nem ekvivalens átalakítás: hamis gyök kerülhet be.

## exp-log | Exponenciális és logaritmikus egyenletek
= Azonos alapra hozás vagy logaritmálás; logaritmusnál értelmezési tartomány.
~ exponenciális|logaritm|\blg\b|\blog
### Exponenciális egyenlet
- **Azonos alapra hozás**: `2^{x+1} = 8` → `2^{x+1} = 2^3` → `x + 1 = 3` → `x = 2`.
- Ha nem hozható azonos alapra: **logaritmálás**: `3^x = 20` → `x = lg 20 / lg 3 ≈ 2,727`.
- **Új ismeretlen**: `4^x − 3 · 2^x − 4 = 0`, legyen `y = 2^x` → `y^2 − 3y − 4 = 0` → `y = 4` (a `y = −1` nem jó, mert `2^x > 0`) → `x = 2`.
### Logaritmikus egyenlet
1. Kikötés: a logaritmus mögötti kifejezés **pozitív**.
2. Az azonosságokkal vonj össze egyetlen logaritmussá.
3. `log_a A = log_a B` → `A = B` (a logaritmus függvény kölcsönösen egyértelmű).
4. Vagy a definíció: `log_a A = c` → `A = a^c`.
- Példa: `lg x + lg(x − 3) = 1` → `lg(x(x − 3)) = 1` → `x^2 − 3x = 10` → `x = 5` vagy `x = −2`; a kikötés (`x > 3`) miatt csak **`x = 5`**.
! A `2^x` sosem negatív és sosem 0: az ilyen gyököket el kell vetni.
### Ellenőrizd magad
? Oldd meg: `5^{2x−1} = 125` :: `2x − 1 = 3` → `x = 2`
? Oldd meg: `log_2 (x + 1) = 3` :: `x + 1 = 8` → `x = 7`

## trig-egyenlet | Trigonometrikus egyenletek | E
= Megoldás egységkörrel, periódussal; minden megoldást meg kell adni.
~ sin\s*x|cos\s*x|tg\s*x|trigonometrikus egyenlet
### Alapegyenletek
- `sin x = 1/2` → `x = π/6 + 2kπ` vagy `x = 5π/6 + 2kπ` (k egész).
- `cos x = 1/2` → `x = ±π/3 + 2kπ`.
- `tg x = 1` → `x = π/4 + kπ` (a tangens periódusa π).
> Szinusznál a két gyök: `α` és `π − α`; koszinusznál: `α` és `−α`.
### Összetettebb
- Új ismeretlen: `2sin^2 x − sin x − 1 = 0` → `y = sin x` → `y = 1` vagy `y = −1/2`.
- `sin^2 x + cos^2 x = 1` segítségével egy függvényre írd át.
- Ha intervallumot ad meg a feladat (pl. `[0; 2π]`), csak az ott lévő gyököket add meg.
! Ne felejtsd el a periódust (`+ 2kπ` vagy `+ kπ`), és hogy `|sin x| ≤ 1`: a `sin x = 2` egyenletnek nincs megoldása.
### Ellenőrizd magad
? Oldd meg a `[0; 2π]` intervallumon: `cos x = 0` :: `x = π/2` és `x = 3π/2`
