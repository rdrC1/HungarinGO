# Valószínűség-számítás, statisztika

## statisztika | Leíró statisztika
= Átlag, medián, módusz, terjedelem, szórás; diagramok olvasása és készítése.
~ átlag|medián|módusz|szórás|terjedelem|gyakoriság|diagram|statisztik|adatsokaság|kvartilis|eloszlás
### Középértékek
- **Átlag (számtani közép)**: az adatok összege osztva a darabszámmal.
  - **Súlyozott átlag**: `(x_1k_1 + x_2k_2 + …)/(k_1 + k_2 + …)`, ahol `k_i` a gyakoriság.
- **Medián**: a **nagyság szerint sorba rendezett** adatok közül a középső; páros darabszámnál a két középső átlaga.
- **Módusz**: a leggyakoribb adat (több is lehet).
### Szóródás
- **Terjedelem**: legnagyobb − legkisebb adat.
- **Szórás**: az adatok átlagtól való eltérésének „átlaga”:
  - `σ = √(((x_1 − x̄)^2 + (x_2 − x̄)^2 + … + (x_n − x̄)^2)/n)`
- **Kvartilisek** (emelt / doboz-diagram): alsó kvartilis az alsó fél mediánja, felső kvartilis a felső fél mediánja.
### Gyakoriság
- **Gyakoriság**: hányszor fordul elő; **relatív gyakoriság**: gyakoriság / összes (törtként vagy %-ban).
- Kördiagramon a középponti szög: `relatív gyakoriság · 360°`.
| Diagram | Mire jó? |
|---|---|
| oszlopdiagram | gyakoriságok összehasonlítása |
| kördiagram | arányok, részesedés az egészből |
| vonaldiagram | időbeli változás |
| doboz-diagram | minimum, alsó kvartilis, medián, felső kvartilis, maximum |
| hisztogram | osztályokba sorolt adatok |
! Mediánnál **először rendezd sorba** az adatokat! A leggyakoribb hiba a rendezetlen sor közepének kiválasztása.
### Ellenőrizd magad
? Adatok: 3, 7, 2, 9, 4. Mennyi az átlag és a medián? :: Átlag: 25/5 = **5**; sorban 2, 3, 4, 7, 9 → medián **4**
? Egy osztály 30 tanulójából 12 lány. Mekkora középponti szög tartozik a lányokhoz a kördiagramon? :: `12/30 · 360° = 144°`
? Mennyi a 2, 4, 6 adatok szórása? :: Átlag 4; `√((4 + 0 + 4)/3) = √(8/3) ≈ 1,63`

## valoszinuseg | Valószínűség-számítás
= Klasszikus valószínűség, komplementer esemény, független események; emelt szinten binomiális eloszlás és várható érték.
~ valószínűség|véletlen|kockával|dob(unk|ás)|kihúz|esély|várható érték|pénzérme|feldob
### Alapfogalmak
- **Eseménytér**: az összes lehetséges kimenetel.
- **Esemény**: kimenetelek egy halmaza. **Biztos esemény** (P = 1), **lehetetlen esemény** (P = 0).
- **Komplementer** (ellentett) esemény: `Ā` akkor következik be, ha A nem. `P(Ā) = 1 − P(A)`.
### Klasszikus valószínűség
> `P(A) = kedvező esetek száma / összes eset száma` (ha minden kimenetel egyformán valószínű)
- Az eseteket kombinatorikával számold (lásd **Kombinatorika**).
- Példa: két kockával dobva a 7-es összeg valószínűsége: 6 kedvező (1+6, 2+5, … 6+1) / 36 összes = `1/6`.
### Műveletek eseményekkel
- „vagy”: `P(A + B) = P(A) + P(B) − P(A · B)`; ha kizárják egymást: `P(A) + P(B)`.
- **Független események** (az egyik nem befolyásolja a másikat): `P(A · B) = P(A) · P(B)`.
- „**Legalább egy**”: `1 − P(egyik sem)`.
  - Példa: 3 dobásból legalább egy hatos: `1 − (5/6)^3 ≈ 0,421`.
### Visszatevéses és visszatevés nélküli mintavétel | E
- N elem, köztük K selejtes, n-et húzunk; P(pontosan k selejtes):
  - **Visszatevéssel (binomiális)**: `C(n, k) · p^k · (1 − p)^{n−k}`, ahol `p = K/N`.
  - **Visszatevés nélkül (hipergeometrikus)**: `C(K, k) · C(N − K, n − k) / C(N, n)`.
### Várható érték, geometriai valószínűség | E
- **Várható érték**: `E(ξ) = x_1p_1 + x_2p_2 + … + x_np_n` (az értékek a valószínűségükkel súlyozva).
- Binomiális eloszlás várható értéke: `n · p`.
- **Geometriai valószínűség**: `P = kedvező tartomány mérete / teljes tartomány mérete` (hossz, terület).
### Ellenőrizd magad
? Mekkora a valószínűsége, hogy egy kockával páros számot dobunk? :: `3/6 = 1/2`
? Egy dobozban 3 piros és 5 kék golyó van. Kettőt húzunk visszatevés nélkül. P(mindkettő piros)? :: `C(3,2)/C(8,2) = 3/28 ≈ 0,107`
? Egy érmét 4-szer feldobunk. P(pontosan 2 fej)? :: `C(4,2)/2^4 = 6/16 = 3/8`
