# Smart Diet

Mobilna aplikacija (iOS + Android, Expo / React Native) za skeniranje črtnih kod na živilih.

![Predogled](docs/preview.png)

## Kaj zna

- **Prijava in registracija.** Prijava velja 30 dni, potem se je treba spet prijaviti. Seja je shranjena šifrirano (Keychain / Keystore).
- **Alergeni.** Izbereš lahko 14 alergenov EU in laktozo ali vpišeš svojega (npr. »kakav«, »jagode«).
- **Skener.** Prebere vse vrste črtnih kod, ki jih podpira telefon: EAN-13, EAN-8, UPC-A, UPC-E, ITF-14, Code 128/39/93, Codabar, QR (tudi GS1 Digital Link), DataMatrix, PDF417 in Aztec. Vsako kodo preizkusi v več zapisih (UPC↔EAN, razširjen UPC-E, GTIN-14 → EAN-13), tako da najde več izdelkov. Ima svetilko, ročni vnos kode in iskanje po imenu, če kode ne prebere.
- **Deklaracija.** Pokaže kalorije, maščobe, nasičene maščobe, ogljikove hidrate, sladkorje, vlaknine, beljakovine, sol, sestavine, aditive, Nutri-Score in NOVA.
- **Opozorilo za alergene.** Velik rdeč pas »POZOR! VSEBUJE ALERGEN: MLEKO«, oranžno opozorilo za sledi, alergeni pa so v sestavinah obarvani rdeče.
- **Ocena zdravosti.** Ocena od 0 do 100 in oznaka »Zdravo«, »Zmerno« ali »Nezdravo«. Za prednosti in slabosti uporablja evropske mejne vrednosti, npr. »Nizka vsebnost sladkorja«, »Veliko beljakovin«, »Visoka vsebnost nasičenih maščob«, »Visoka vsebnost soli«.
- **AI analiza (Claude).** Povzetek dietetika, AI ocena in praktičen nasvet. Vklopiš jo v *Profil → AI analiza* s svojim Anthropic API ključem.
- **Zgodovina** vseh skeniranih izdelkov (z iskanjem) in zavihek **Shranjeni** za izdelke, ki si jih shraniš z zaznamkom.

Podatki o izdelkih prihajajo iz [Open Food Facts](https://world.openfoodfacts.org), brezplačne odprte baze z več kot 3 milijoni izdelkov.

## Zagon na telefonu (najhitreje)

1. Na računalnik namesti [Node.js](https://nodejs.org) (LTS).
2. Na telefon namesti aplikacijo **Expo Go** (App Store / Google Play).
3. V mapi projekta zaženi:

```bash
npm install
```

```bash
npx expo start
```

4. S telefonom skeniraj QR kodo, ki se izpiše (iPhone: s kamero, Android: v Expo Go). Telefon in računalnik morata biti v istem omrežju Wi-Fi.

## Skupni računi (telefon + računalnik)

Ko je nastavljen Supabase (brezplačen), deluje isti račun na vseh napravah. Alergeni, zgodovina in shranjeni izdelki se sinhronizirajo. Brez Supabase so računi shranjeni samo v napravi.

1. Na [supabase.com](https://supabase.com) ustvari brezplačen projekt (regija npr. Central EU).
2. **SQL Editor → New query** → prilepi vsebino `supabase/schema.sql` → **Run**.
3. **Authentication → Sign In / Providers → Email** → izklopi **Confirm email** (ali pa v *URL Configuration* nastavi *Site URL* na naslov aplikacije).
4. **Project Settings → API Keys**: *Project URL* in *publishable* (oz. *anon*) ključ vpiši v `src/config.ts`. Ta ključ je namenjen javni uporabi, podatke ščitijo pravila v `schema.sql`.

## Namestitev na iPhone (brez Expo Go)

Aplikacija deluje tudi kot spletna aplikacija, ki si jo dodaš na domači zaslon. Odpre se čez cel zaslon, z lastno ikono in brez Safarijeve vrstice. Ob vsakem pushu na `main` jo GitHub Actions zgradi in objavi na GitHub Pages (`.github/workflows/pages.yml`).

Enkratna nastavitev na GitHubu:

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. Brezplačen GitHub račun objavlja Pages samo iz **javnih** repozitorijev: *Settings → General → Danger Zone → Change visibility → Public*. V kodi ni gesel ali ključev, AI ključ vpiše vsak uporabnik sam v aplikaciji. Druga možnost je GitHub Pro, s katerim repozitorij ostane privaten.
3. V zavihku **Actions** zaženi »Objavi spletno aplikacijo« (ali naredi push). Ko se konča, je aplikacija na `https://timstruc7.github.io/smart-diet-Prava/`.

Na iPhonu:

1. Naslov odpri v **Safariju**.
2. Tapni **Deli** (kvadrat s puščico) → **Dodaj na začetni zaslon** → **Dodaj**.
3. Smart Diet odpri z ikone na domačem zaslonu in dovoli dostop do kamere.

Omejitev spletne različice: svetilke ni mogoče prižgati.

## Prava aplikacija (APK / App Store)

```bash
npx eas-cli@latest build --platform android --profile preview
```

Za pravo iOS aplikacijo (App Store ali TestFlight) je potreben Apple Developer račun (99 $/leto): `npx eas-cli@latest build --platform ios`.

## Zgradba

```
App.tsx                 navigacija + spodnji meni
src/screens/            Prijava, Alergeni, Domov, Skener, Izdelek, Iskanje, Zgodovina/Shranjeni, Profil
src/off.ts              Open Food Facts + normalizacija črtnih kod
src/allergens.ts        seznam alergenov in iskanje v sestavinah
src/analysis.ts         ocena zdravosti po deklaraciji
src/ai.ts               AI analiza (Claude)
src/storage.ts          računi, 30-dnevna seja, zgodovina, shranjeni
src/components/Logo.tsx logotip (list iz črtne kode)
```

## Opombe

- Brez Supabase so računi shranjeni **lokalno v napravi** (gesla so zgoščena s SHA-256 in soljo). S Supabase so računi skupni, glej zgoraj.
- API ključ za AI je shranjen samo na telefonu uporabnika. Če boš aplikacijo objavil za druge, naj klic AI teče prek tvojega strežnika, da ključ ne bo v aplikaciji.
- Ocena je informativna in ni medicinski nasvet. Pri resnih alergijah vedno preveri deklaracijo na embalaži.
