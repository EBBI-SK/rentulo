# Rentulo Mobile V1

## 8. 12. 2026 – Rentulo Mobile: lokalizovaný výber termínu v detaile

- Natívny Android TEST build aj prihlásenie a odhlásenie potvrdené operátorom. Systémové dátumové polia zobrazovali americký formát. Mobilný detail používa jeden spoločný rozbaľovací kalendár, s automatickým prechodom na dátum vrátenia a formátom podľa jazyka Rentula (CZ/SK/EN/DE/PL).
- Pôvodné dátumové polia ISO, ich obslužné funkcie, minimálny prenájom, výpočet ceny, kontrola dostupnosti, overovanie totožnosti a zápis rezervácie ostávajú zachované. Bez novej závislosti a bez zásahu do webových zdrojov, serverov, databázy alebo package-lock.json. Iné dátumové polia sa zatiaľ nemenia.
- Offline Chromium s pôvodnými obslužnými funkciami a simulovanou dostupnosťou: 5 jazykov × 4 šírky (320/375/440/600 px), výber termínu, min. 3 dni, cena 450 Kč, zrušenie neplatného konca, prechod na koniec, blokácia pri konflikte a bez vodorovného pretečenia – PASS. Úplný zdrojový repozitár nie je v kontrolnom prostredí dostupný; lokálny build, check, cap sync android a vizuálny test v emulátore vykoná operátor. Bez commitu či nasadenia.

## 8. 12. 2026 – Rentulo Mobile: oprava značiek mapy (balík 12)

- V operátorovom Chrome (iPhone 16 Pro Max) potvrdené vyhľadávanie názvu, kategória, reset filtrov, Praha a termín vrátane minimálneho trojdňového prenájmu. Mapa hlásila 1/1, ale značka nebola viditeľná ani po oddialení.
- Príčina v mobilnom `ui/results.css`: všeobecný selektor `.mobile-results svg` zmenšoval aj SVG vrstvu Leafletu na 22 × 22 px. Štýl je obmedzený na ikony ovládacích prvkov. Bez zmeny JS mapy, verejných približných súradníc, domovskej obrazovky, webu alebo databázy.
- Kontrola pred/po v offline Chromium na 320/375/440/600 px: simulovaná SVG vrstva s geometriou Leafletu má po oprave správne rozmery, ikony ostávajú 22 px. Pridaná regresná kontrola v `check-results.mjs`. Pôvodné testy 1324/1324, webový/mobilný build a mobilné kontroly PASS. Reálna značka a popup s TEST dátami ešte vyžadujú potvrdenie v operátorovom Chrome.
- Balík 12 nadväzuje na necommitnutý balík 11 vo vetve `mobile-app` na základe `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Bez nasadenia či commitu.

## 8. 12. 2026 – Rentulo Mobile: výsledky vyhľadávania (balík 11)

- Schválený dizajn domovskej obrazovky zostáva bez zmeny. Samostatná mobilná šablóna výsledkov: kompaktné vyhľadávanie, rozbaľovacie ovládanie lokality, termínu a filtrov, počet výsledkov, mapa na požiadanie a klikateľné karty. Dva stĺpce do 599 px, tri od 600 px. Zachovaná pôvodná logika vyhľadávania a dostupnosti; mapa používa približné verejné polohy filtrovaných ponúk.
- Balík 11 nadväzuje na necommitnutý balík 10 vo vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Žiadne nasadenie, commit ani zmena webových zdrojov alebo databázy.
- Overenie: 1324/1324 pôvodných testov, webový/mobilný build a mobilné kontroly PASS. Offline Chromium so šiestimi fiktívnymi ponukami: 320/375/440/599/600/768 px bez horizontálneho pretečenia, správne 2/3 stĺpce, otváranie a vzájomné zatváranie filtrov a lokality. Skutočné TEST vyhľadávanie, termín, mapu a detail ešte preverí operátor; nejde o test natívneho zariadenia.

## 8. 12. 2026 – Rentulo Mobile: responzívne ponuky (balík 10)

- Po spätnej väzbe kolegu operátor odsúhlasil dve najnovšie ponuky v riadku do 599 px a tri od 600 px (CSS šírka displeja). Zmenené iba mobilné pravidlo mriežky a jeho kontrola; kategórie zostávajú 2 do 359 px / 3 od 360 px. Ostatný dizajn vrátane poradia, pätičky a funkcií bez zmeny.
- Balík 10 nadväzuje na necommitnutý balík 09, vetva `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Bez zmeny webových zdrojov, serverov, databáz, služieb alebo závislostí.
- Kontroly: 1324/1324 pôvodných testov, webový/mobilný build a kompletná mobilná kontrola PASS. Offline Chromium so šiestimi fiktívnymi ponukami (bez siete a zápisov do DB), päť jazykov × 320/375/440/599/600/768 px: správny počet stĺpcov a kariet v prvom riadku, pôvodná mriežka kategórií a žiadne horizontálne pretečenie PASS. Reálna vizuálna kontrola v Chrome operátora a funkčné overenie domovskej obrazovky ešte pred commitom. Žiadne nasadenie ani commit.

## 8. 12. 2026 – Rentulo Mobile: ponuky pred kartou pre prenajímateľov (balík 09)

- Po vizuálnej kontrole balíka 08 operátor odsúhlasil iba presun existujúcej karty pre prenajímateľov. Poradie je teraz kategórie → najnovšie ponuky → karta „Máte věci, které nevyužíváte?“ → mapa → hodnotenia a pätička. Text, CSS pravidlá, odkaz `nabidnout.html`, prihlasovacia ochrana, preklady a všetky ostatné funkcie zostali nezmenené.
- Balík 09 nadväzuje na necommitnutý balík 08 vo vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Zmenené iba mobilná šablóna, kontrola poradia, komentár CSS a dokumentácia. Bez zásahu do webových zdrojov, serverov, databáz a platených služieb.
- Kontroly: 1324/1324 pôvodných testov PASS, webový/mobilný build a kompletná mobilná kontrola PASS. Offline Chromium (simulované dáta, bez siete), päť jazykov × 320/375/440 px: nové poradie sekcií, karta bez pretečenia, odkaz, pätička nad navigáciou a skrytie vo vyhľadávaní PASS. Vizuálnu kontrolu s TEST dátami a skutočný klik potvrdí operátor v Chrome pred commitom. Žiadne nasadenie ani commit.

## 8. 12. 2026 – Rentulo Mobile: karta pre prenajímateľov (balík 08)

- Po vizuálnom potvrdení balíka 07 operátor odsúhlasil iba doplnenie karty pre prenajímateľov pod šesť kategórií a pred najnovšie ponuky. Balík 08 nadväzuje na necommitnutý balík 07 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`.
- Nová svetlozelená karta s textom „Máte věci, které nevyužíváte?“, krátkym vysvetlením a výzvou „Přidat nabídku“ je jeden prístupný odkaz na existujúci `nabidnout.html`. Používa existujúcu prihlasovaciu ochranu formulára, nič neobchádza. CZ/SK/EN/DE/PL, skrytá vo vyhľadávacom pohľade. Bez zmeny pätičky, kategórií, ponúk, mapy, menu, webu, DB či služieb.
- Kontroly: 1324/1324 pôvodných testov, webový a mobilný build a kompletná mobilná kontrola PASS vrátane umiestnenia karty, lokálneho cieľa, piatich prekladov a skrytia pri vyhľadávaní. Offline Chromium (simulované dáta, bez siete), päť jazykov × 320/375/440 px: karta bez pretečenia, minimálna výška 80 px, pätička nad navigáciou PASS. Reálny klik a presmerovanie neprihláseného používateľa overiť v Chrome operátora. Žiadne nasadenie ani commit; pred uložením posúdiť vizuál.

## 8. 12. 2026 – Rentulo Mobile: doladenie domovskej obrazovky (balík 07)

- Operátor vizuálne schválil smer balíka 06 v Chrome s reálnou TEST ponukou; požadoval doplnenie pätičky a odsúhlasil iba štyri úpravy. Balík 07 nadväzuje na necommitnutý balík 06, vetva `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`.
- Výraznejší vstup do vyhľadávania (zelený obrys a svetlozelené pozadie), samostatné orámované pole lokality, čitateľnejšie karty ponúk (názov 17 px, cena 16 px, lokalita 14 px). Bez zmien funkčnej logiky a bez zásahu do ostatných obrazoviek.
- Mobilná pätička pod existujúcim hodnotením Rentula: Jak to funguje, Kontakt, Nahlásit nezákonný obsah, Obchodní podmínky, Ochrana osobních údajů, © 2026 Rentulo · EBBI s. r. o. Všetkých päť odkazov smeruje na existujúce lokálne stránky/sekcie a používa existujúce preklady v CZ/SK/EN/DE/PL. Pätička sa posúva s obsahom, nie je druhým globálnym menu; vo vyhľadávacom pohľade je skrytá. Žiadny zásah do pôvodného hodnotenia, PIN-u, DB, RLS, platieb či webového dizajnu.
- Kontroly: 1324/1324 pôvodných testov, webový a mobilný build a kompletná mobilná kontrola PASS vrátane odkazov a prekladových kľúčov. Offline Chromium (vložený skutočný build, fiktívne údaje, bez siete): 320×640, 375×812, 440×956 vo všetkých piatich jazykoch, bez horizontálneho pretečenia; päť dotykových cieľov aspoň 48 px, pätička a posledný odkaz nad pevným menu, overené veľkosti textov a skrytie pätičky vo vyhľadávaní. Reálne kliknutia a vizuálny výsledok v operátorovom Chrome ešte overiť. Pred schválením necommitovať. Bez nasadenia alebo nových služieb.

## 8. 12. 2026 – Rentulo Mobile: samostatná navigácia a domovská obrazovka (balík 06)

- Operátor potvrdil, že balíky 04–05 sa zobrazujú, ale odmietol podobnosť s webom a duplicitné horné/spodné menu. Balík 06 nahrádza necommitnutý balík 05 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`.
- V mobilnom builde je iba jedno globálne menu (spodná navigácia). Domovská obrazovka: logo, samostatný vstup do vyhľadávania, lokalita, šesť originálnych kategórií, najnovšie skutočné verejné ponuky a rozbaľovacia mapa. `index.html?view=search` je samostatný pohľad s existujúcim vyhľadávacím formulárom, termínom a polohou; filtre sú vo výsledkoch. Kategória nepreberá hodnoty zo skrytého formulára. Žiadne nové dátové zdroje.
- Nový mobilný účet `ucet-mobile.html` s profilom, jednotlivými odkazmi na existujúce nastavenia, históriou, jazykom, pomocou, právnymi dokumentmi, prihlásením/registráciou pre hostí a odhlásením pre prihlásených. Nastavenia sa po načítaní posunú na príslušnú sekciu. Prihlasovací a obnovovací návrat povoľuje iba presnú novú lokálnu stránku. Pôvodný počet upozornení je zobrazený na spodných záložkách rezervácií/ponúk; bez novej push služby. Detailné formuláre nastavení a výsledkov sa zatiaľ neprepracovali.
- PIN je dostupný prihlásenému v Moje nabídky. Pôvodný dialóg a bezpečnostný kód zostávajú rovnaké okrem mobilného prechodu: po úspešnom overení sa uloží pôvodný krátkodobý session handoff a vykoná plné načítanie stránky s hashom rezervácie, aby sa vykonal pôvodný serverový recheck. PIN sa nepridáva do URL. Bez zásahu do servera, DB, RLS, platobnej alebo identifikačnej logiky.
- Pôvodné 1324/1324 testy a webový build PASS, mobilný build a kontroly 19 stránok/5 jazykov/6 ikon, oddelenia TEST, smerovania, účtu a simulovaného PIN handoffu PASS. Priamy lokálny URL test v kontrolnom Chromium blokovaný; offline vizuálna kontrola pomocou vloženého HTML/CSS/JS a fiktívnych dát v 320/375/440 px, vyhľadávací pohľad, kalendár, účet, dostupnosť pre hostí a otvorenie/zatvorenie PIN dialógu s návratom fokusu PASS. Nejde o reálne prihlásenie ani reálny PIN. Nasleduje vizuálne a funkčné overenie v operátorovom Chrome proti TEST, pred commitom. Žiadne nasadenie, žiadna zmena webových vetiev, žiadna platená služba.


Vetva `mobile-app`, oddelena od webovych vetiev `main` (TEST) a `production` (PROD).
Mobilny build pouziva povodne HTML, CSS, JS, logo a sest ikon kategorii. Ziadne nove
pouzivatelske ucty, databazy ani zmeny serverovych funkcii. Capacitor 8.6.3 je pripnuty
na konkretnu verziu; samostatny npm projekt nemeni webovy lockfile.

## Prva etapa

Z korena repozitara, Node.js 22 alebo novsi:

```powershell
npm test
npm run build
npm --prefix mobile run build
npm --prefix mobile run check
npm --prefix mobile install --no-audit --no-fund
npm --prefix mobile run cap -- --version
```

Pri prvom uspesnom `npm install` ulozit aj `mobile/package-lock.json` do vetvy
`mobile-app`. Nasledne pouzivat `npm ci --prefix mobile`. Vystup `mobile/www` je
lokalny generovany obsah a nepatri do Gitu. Tento krok nevytvara Android/iOS projekt,
APK ani IPA. Nativne projekty pridame samostatne po overeni zakladnej instalacie.

## Bezpecnostne hranice

- Build vzdy pouziva existujuci Supabase TEST, bez ohladu na zdedene nastavenia PROD.
- Identifikator `com.rentulo.app.test` a nazov `Rentulo TEST` su zamerne vyvojove;
  finalny identifikator schvalime pred registraciou v obchodoch.
- Ziadny `server.url`, povolenie lubovolnej navigacie ani tajne kluce v konfiguracii.
- Staticky vysledkovy subor je doplneny len pre mobilny build; webovy Vercel SSR sa nemeni.
- Toto je priprava pre interne TEST skusky, nie aplikacia pripravena na distribuciu.
  Prihlasovanie, bezpecne ulozisko relacie, navraty z e-mailov, Stripe a Didit, povolenia
  fotoaparatu/polohy, deep links a push notifikacie vyzaduju osobitne upravy a testy.
  Pouzivat iba testovacie data, ziadne realne doklady alebo platby.
- Neprepajat s PROD a nezlucovat do webovych vetiev v tejto etape.

## Druhá etapa – mobilná navigácia

- Základný balík a lockfile uložené v `dc850b5`, Capacitor 8.6.3 potvrdený v operátorovom VS Code.
- `ui/navigation.js` a `ui/navigation.css` sa kopírujú iba do `mobile/www` pri `npm --prefix mobile run build`. Päť záložiek odkazuje na existujúce stránky; horné menu, prístupové kontroly a pôvodné kontextové odkazy späť sa zachovávajú. Na prihlasovacích obrazovkách sú bezpečné verejné návraty bez slučky do chránenej stránky.
- `npm --prefix mobile run check` kontroluje balík a simulovaný DOM všetkých 18 stránok, jazykové popisy, cieľové odkazy a aktívnu sekciu. Reálne zobrazenie, návrat v histórii, klávesnica, bezpečné okraje a prihlásenie ešte overiť na zariadeniach. Lokálny prehliadač kontrolného prostredia navigáciu blokoval.
- Zatiaľ nepridávať Android/iOS projekt ani nezlučovať do webových vetiev. Najprv vizuálna kontrola v prehliadači na operátorovom počítači (napr. `npx` nie je potrebný, ak je k dispozícii lokálny statický server).

## Tretia etapa – kompaktná úvodná obrazovka

- Navigácia z `768dbe4` vizuálne a prakticky overená v Chrome operátora (simulácia iPhone 16 Pro Max): všetkých päť záložiek, prihlásenie s návratom do rezervácií, načítanie TEST údajov a šípka späť z účtu do ponúk.
- `ui/home.css` iba pre mobilný `index.html`: kompaktný titulok a vyhľadávanie, duplicitný CTA skrytý do 640 px, tri stĺpce pôvodných kategórií pri 360–640 px a dva na užších displejoch. Zachované preklady, logo, ikony, mapa, všetky vyhľadávacie prvky a spodná navigácia.
- Webový a mobilný build, pôvodných 1324 testov a izolácia nového štýlu PASS. Vizuálne zobrazenie tejto etapy ešte skontrolovať v Chrome operátora; kontrolný prehliadač blokoval lokálnu stránku. Bez zmeny serverov a bez nasadenia.

## Štvrtá etapa – samostatný mobilný dizajn domovskej obrazovky

Predchádzajúca etapa 3 bola prakticky potvrdená, ale nahradená samostatnou šablónou po schválení nového smeru. Necommitnutý balík 03 sa nahrádza balíkom 04.

- `ui/home.html`, `ui/home.css`, `ui/home.js` a `compose-home.mjs` sú iba mobilné. Kompozícia používa pôvodné tlačidlá kategórií, výber dátumu, mapové prvky a upozornenie o ČR; existujúce ID a bezpečnostné mechanizmy zachované. Bez úvodného marketingového sloganu. Mesto/PSČ, explicitné hľadanie podľa GPS, text, dátum a filtre. Filtre otvárajú výsledky, ktorých samostatný mobilný dizajn príde v nasledujúcej etape.
- Náhľad najnovších verejných mapových ponúk používa existujúci RPC; nie je viazaný na aktuálnu polohu návštevníka. Až šesť skutočných ponúk, žiadne placeholder ponuky. Samotná mapa sa inicializuje až po otvorení; pri návrate z mapy možno obnoviť uložený mapový pohľad. Dve karty na riadok, pôvodné kategórie 3/2 podľa šírky. Všetky nové popisy v CZ/SK/EN/DE/PL. Existujúci PIN a profilové menu zachované, zvonček až po funkčných upozorneniach.
- Len v generovanom mobilnom JS sa detail a návrat po overení smerujú na lokálnu stránku, výsledky zachovávajú dátumové parametre, kategória aj mesto a názov. Webové SEO routy zostávajú v zdrojovom kóde nezmenené.
- `npm --prefix mobile run check` vrátane `check-home.mjs`: kontrola rozloženia HTML a simulácia feedu, stavu chyby/prázdneho stavu, prekladov a smerovania. Pôvodné testy 1324/1324 a oba buildy PASS. Vizuálny test Chromium blokovaný, preto nasleduje vizuálna a funkčná kontrola v operátorovom Chrome proti TEST. Zatiaľ necommitovať pred schválením vizuálu. Bez nasadenia.

## Štvrtá etapa – revízia domovskej obrazovky (balík 05)

- Operátor v Chrome potvrdil načítanie TEST ponuky a pôvodných kategórií z balíka 04, ale odmietol natlačenú hornú časť. Balík 05 nahrádza necommitnutý balík 04 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`.
- Samostatná mobilná šablóna: jasný nadpis a krátke vysvetlenie, jedna biela karta s poliami vec, miesto a termín, plnohodnotné tlačidlo Vyhledat, oddelené sekcie a väčšie dotykové prvky. Filtre zostávajú vo výsledkoch. Pôvodné logo, šesť grafických kategórií, najnovšie skutočné TEST ponuky, rozbaľovacia mapa a spodná navigácia zachované. Preklady CZ/SK/EN/DE/PL. Žiadne nové služby ani zmeny databázy.
- Na mobilnom indexe je logo a jediný funkčný ovládač Menu (aj pre prihlásených, zachovaný existujúci počet upozornení). PIN je v tomto menu dostupný iba prihláseným; existujúci PIN dialóg, validácia a serverový tok sa nemenia, iba návrat fokusu po zatvorení dialógu. Presun vstupu do Moje nabídky sa odkladá na návrh obrazovky prenájmov, aby sa nemenil citlivý handoff bez samostatného testu. Zvonček až s reálnou notifikačnou funkciou. Pôvodné webové súbory bez zmeny, úpravy generovaných kópií JS iba v mobilnom builde.
- Kontroly: 1324/1324 pôvodných testov, webový aj mobilný build a rozšírené mobilné kontroly PASS. Offline Chromium s vloženým skutočným HTML/CSS, lokálnymi obrázkami, generovaným JS navigácie a PIN dialógu a simulovaným prihlásením (bez sieťových požiadaviek): 320/375/440 px bez horizontálneho pretečenia, tlačidlo 56 px, otvorenie termínu, PIN v menu, otvorenie/zatvorenie dialógu, návrat fokusu a dostupnosť registrácie bez prihlásenia PASS. Offline náhľad nie je reálne prihlásenie ani overenie PIN-u. V operátorovom Chrome ešte overiť nový dizajn, vyhľadávanie s TEST údajmi a menu. Zatiaľ necommitovať pred schválením vizuálu. Bez nasadenia do TEST/PROD.

## Mobilná aplikácia – detail ponuky (balík 13, 8. 12. 2026)

- Nadväzuje na necommitnutý balík 12 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Operátor schválil domovskú obrazovku a výsledky vyhľadávania; v Chrome s TEST údajmi overil vyhľadávanie, filtre, lokalitu, minimálnu dĺžku prenájmu (2 dni bez výsledku, 3 dni s ponukou), mapovú značku a prechod do detailu s termínom.
- `mobile/compose-detail.mjs`, `mobile/ui/detail.css`: iba mobilný detail, kompaktná hlavička so spätným odkazom, väčšia fotografia bez orezania, denná cena pri názve, mesto, hodnotenie a minimálna dĺžka. Rezervačná sekcia pred popisom a podmienkami; GPS poznámka je neutrálna. Neprihlásenému návštevníkovi s platným budúcim termínom ukážeme orientačnú cenu podľa pôvodného výpočtu (počet dní × cena za deň), nie potvrdenie dostupnosti. Prihlásenie zachová od/do; majiteľ má odkaz na svoje ponuky. Všetkých päť jazykov.
- Pôvodný formulár, výpočet, čas prevzatia (zdedená počiatočná hodnota 00:00), RPC dostupnosti, kontrola totožnosti a zápis rezervácie zostávajú nezmenené. `npm --prefix mobile run check` porovnáva citlivé časti s pôvodným zdrojom a simuluje tri role. 1324/1324 pôvodných testov, TEST webový build a mobilný build PASS. Offline Chromium (vložený skutočný mobilný výstup, simulované role a serverové odpovede, pôvodné preklady): šírky 320/375/440/599/600/820 px bez vodorovného pretečenia, výpočet 450 Kč za tri dni a zmena stavu tlačidla pri dostupnom/obsadenom termíne PASS. Na 440 × 956 px je prihlasovacie tlačidlo nad spodnou navigáciou. Priama navigácia kontrolného prehliadača blokovaná; bez reálnych zápisov, prihlásenia či rezervácie. Porovnanie mobilného výstupu s balíkom 12: len detail.html, js/detail-page.js a nový css/mobile-detail.css sa líšia.
- Nasleduje vizuálne a funkčné overenie detailu v operátorovom Chrome s TEST údajmi; až po odsúhlasení commit/push do `mobile-app`. Bez zmien webových súborov, databázy a nasadenia TEST/PROD.

## Mobilná aplikácia – rám fotografie detailu (balík 14, 8. 12. 2026)

- Nadväzuje na necommitnutý balík 13 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Podľa pripomienky operátora: 14 px horný odstup, 16 px bočné odstupy, jemný rám a 12 px zaoblenie. Fotografia je mierne nižšia (242 px pri šírke 440 px), bez orezania. Rovnaký rám aj pre stav bez fotografie.
- Z aplikačných zdrojov zmenené iba `mobile/ui/detail.css`; porovnanie výstupov s balíkom 13: len `mobile/www/css/mobile-detail.css`, webový build identický. Pôvodných 1324/1324 testov, oba buildy a mobilné kontroly PASS. Offline Chromium so simulovanými údajmi a rolami, 5 jazykov × 6 šírok (320/375/440/599/600/820 px): overené odstupy, zaoblenie, zachovanie celého obrázka, bez horizontálneho pretečenia. Pri 440 × 956 px cena aj prihlasovacie tlačidlo s termínom nad spodnou navigáciou. Bez sieťových zápisov a nasadenia.
- Ešte vizuálne potvrdiť v operátorovom Chrome s reálnou TEST fotografiou a potom pokračovať funkčným testovaním detailu. Zatiaľ necommitovať; žiadne zmeny databázy ani webového Rentula.


## Mobilna aplikacia - rozpis orientacnej ceny detailu (balik 15, 8. 12. 2026)

- Nadvazuje na necommitnuty balik 14 vo vetve `mobile-app`, zaklad `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Operator vizualne overil ram fotografie aj orientacnu cenu 450 Kc pri termine 10.-13. 12. 2026.
- V mobilnom detaile sa pri platnom vybranom termine neprihlasenemu navstevnikovi pod oznacenim orientacnej ceny zobrazi rozpis poctu dni x denne sadzby. Pouziva rovnaky povodny vypocet a formatter ako celkova cena; jednotka dni je lokalizovana cez Intl pre CZ/SK/EN/DE/PL. Pri neplatnom alebo prilis kratkom termine sa odhad nezobrazuje. Skutocna dostupnost sa overuje po vybere casu prevzatia. Ostatny dizajn, formular, prihlasovaci navrat s datumami a rezervacna logika bez zmien.
- Zdroje: `mobile/compose-detail.mjs`, `mobile/ui/detail.css`, `mobile/check-detail.mjs`. 1324/1324 povodnych testov, oba buildy a mobilne kontroly PASS; overene aj jeden den, tri dni, desatinna cena a vsetky jazyky. Offline Chromium: 5 jazykov x 6 sirok (320/375/440/599/600/820 px), bez horizontalneho pretecenia; na 440 x 956 px rozpis, cena aj prihlasovacie tlacidlo nad spodnou navigaciou. Simulovane roly a dostupnost, bez sietovych zapisov. Webovy build nezmeneny.
- Nasleduje vizualna kontrola v Chrome operatora s TEST udajmi a test prihlasenia s navratom do detailu a zachovanim terminu. Zatial necommitovat. Bez nasadenia alebo zmeny databazy.

## Mobilná aplikácia – Moje rezervace (balík 16, 8. 12. 2026)

- Nadväzuje na operátorom dodané necommitnuté zdroje a vygenerovaný balík 15 na vetve `mobile-app`. Samostatné mobilné CSS pre `moje-rezervace.html`; ostatné stránky a spodné menu nezmenené. Kompaktná hlavička s pôvodnou šípkou späť, biele karty, väčšia fotografia, názov, číslo rezervácie, termín, cena, stav, pôvodné akcie s dotykovou výškou najmenej 48 px. Rozbalený detail, platobné a storno dialógy, kontakt, predĺženie a PIN používajú nezmenený JavaScript a existujúce preklady.
- Zmeny iba v `mobile/build-mobile.mjs`, `mobile/ui/reservations.css`, `mobile/check-build.mjs`, `mobile/check-reservations.mjs` a dokumentácii. CSS sa vloží výlučne do mobilného výstupu, webové zdroje ani Supabase/Stripe/Didit sa nemenia. Nepridávame nový stav, funkciu, účet ani závislosť.
- Lokálna statická kontrola balíka 16 PASS. Offline Chromium nad dodaným vygenerovaným balíkom 15 s novým CSS a pôvodným rendererom: CZ/SK/EN/DE/PL × 320/375/440/599/600/820 px bez horizontálneho pretečenia, čitateľné karty, tlačidlá, zbalený/rozbalený detail, PIN ako fiktívny obsah, predĺženie s fiktívnymi dátami. Bez siete a bez reálnych zápisov. Koreňový repozitár nebol dodaný, preto kompletný webový/mobilný build a pôvodné testy v tomto prostredí neboli spustené. V súlade s dohodou najprv dokončíme návrhy obrazoviek, komplexný funkčný test až potom. Nasleduje vizuálne posúdenie v lokálnom Chrome operátora. Bez commitu, pushu či nasadenia.


## Mobilná aplikácia – Pridanie ponuky (balík 17, 8. 12. 2026)

- Nadväzuje na balík 16 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Operátor vizuálne potvrdil prázdnu obrazovku rezervácií; karty a akcie s reálnymi TEST údajmi overíme pri záverečnom funkčnom teste.
- `nabidnout.html`: kompaktná hlavička a návrat, fotografia s nenatiahnutým náhľadom, samostatné biele sekcie pre základné údaje, popis, miesto vyzdvihnutia a povinné potvrdenie; polia 16 px a tlačidlá minimálne 48 px. Zachovaný úplne pôvodný formulár, preklady, cena a provízia, minimálna dĺžka, adresa v ČR, povinná fotografia pri publikovaní, koncept, kontrola totožnosti a nastavenia výplat. Žiadne nové stavy ani zmeny aplikačného JavaScriptu.
- Zmeny výlučne v `mobile/ui/add-offer.css`, `mobile/build-mobile.mjs`, `mobile/check-build.mjs`, `mobile/check-add-offer.mjs` a dokumentácii. Nové CSS sa načíta iba v mobilnej stránke `nabidnout.html`. Lokálna statická kontrola nad dodaným vygenerovaným výstupom 15 + štýlom 16/17 PASS. Offline Chromium nad originálnym HTML, existujúcimi prekladmi a mobilnou navigáciou: 5 jazykov x 6 šírok (320/375/440/599/600/820 px), bez vodorovného pretečenia, kontrola viditeľnosti podmienených polí, náhľadu fotografie, dotykovej výšky a spodného upozornenia. Simulované stavy adresy a overenia, žiadne sieťové zápisy. Pôvodný koreňový repozitár nie je dostupný; skutočný build a spoločnú kontrolu vykoná operátor.
- Otvorený funkčný bod: existujúci `identity-required.js` má podmienku TEST domény rentulo.eu, takže na localhoste sa jeho upozornenie nemusí zobraziť. Offline bol testovaný len pôvodný renderer upozornenia, nie kontrola servera. Pri celkovom funkčnom teste overiť a podľa potreby upraviť bezpečnú mobilnú integráciu; v balíku 17 sa gate, backend ani produkcia nemenia. Bez commitu, pushu či nasadenia.

## Mobilná aplikácia – Moje nabídky a správa (balík 18, 8. 12. 2026)

- Nadväzuje na schválený dizajn balíka 17 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Samostatné mobilné štýly pre `moje-nabidky.html` a `edit-nabidka.html`: jednotná hlavička, karty ponúk s fotografiou, cenou a stavom, existujúce rozbaľovacie menu správy priamo v karte, karty prijatých rezervácií a pôvodný akčný tok. Formulár úpravy používa rovnaké rozloženie ako pridanie. Zachované pôvodné poradie skupín podľa nutnosti akcie, skryté tlačidlá, kontakty po zaplatení, schvaľovanie, PIN, vrátenie, storno, výplaty, dlhy a pravidlá publikovania; bez zmeny aplikačného JS alebo prekladov.
- Zmeny iba v `mobile/ui/my-offers.css`, `mobile/ui/edit-offer.css`, `mobile/build-mobile.mjs`, `mobile/check-build.mjs`, `mobile/check-my-offers.mjs` a dokumentácii. CSS sa načíta iba v uvedených mobilných stránkach. Offline statická kontrola na podklade dodaného výstupu 15 PASS. Offline Chromium nad existujúcim rendererom a prekladmi, simulované ponuky active/draft/hidden, rezervácie pending/approved/paid/picked_up a úprava adresy: 5 jazykov x 6 šírok (320/375/440/599/600/820 px) na oboch stránkach bez vodorovného pretečenia, viditeľné akcie min. 48 px, skrytý PIN a skryté pôvodné tlačidlo predania. Bez sieťových zápisov a reálneho prihlasovania. Koreňový repozitár nie je dostupný; skutočný build a spoločnú statickú kontrolu vykoná operátor. Funkčný test všetkých stavov až po dokončení celého dizajnu. Bez commitu, pushu či nasadenia.

## Mobilná aplikácia – Můj účet (balík 19, 8. 12. 2026)

- Nadväzuje na vizuálne potvrdený balík 18 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Dizajn samostatného mobilného rozcestníka `ucet-mobile.html`: kompaktné logo a nadpis, biela profilová karta s pôvodnými iniciálami, menom, e-mailom a hodnotením, čitateľné sekcie účtu/zabezpečenia a pomoci, pôvodné odkazy, jazykový výber a odhlásenie. Neprihlásenému používateľovi ponechané len pôvodné odkazy na prihlásenie a registráciu, jazyk a pomoc; prihlásenie zvýraznené zelenou. Zrušenie účtu odlíšené červenou; bezpečnostný proces nezmenený. Spodné menu a návratové trasy bez zmien. Samostatné obrazovky nastavení budú riešené v ďalšom balíku.
- Zmeny výlučne v `mobile/ui/account.css`, `mobile/build-mobile.mjs`, `mobile/check-build.mjs`, `mobile/check-account-design.mjs` a dokumentácii. Pôvodný HTML rozcestník, navigačný JS, autentifikácia, jazykové texty, všetky odkazy a backend zostali nezmenené. CSS sa načíta iba v mobilnej stránke účtu.
- Offline statické kontroly pôvodného účtu a nového dizajnu PASS na podklade dodaného vygenerovaného TEST výstupu 15. Offline Chromium nad originálnym rendererom, existujúcimi prekladmi a mobilnou navigáciou: prihlásený/neprihlásený stav × 5 jazykov × 6 šírok (320/375/440/599/600/820 px), bez vodorovného pretečenia, dotykové prvky minimálne 48 px, otvorenie/zatvorenie jazykového menu a dostupnosť spodného obsahu. Použité výlučne simulované profilové údaje; sieť blokovaná. Koreňový repozitár nie je dostupný, kompletný build a spoločnú statickú kontrolu vykoná operátor. Funkčný test s reálnym TEST účtom až po dokončení celého dizajnu. Bez commitu, pushu či nasadenia.

## Mobilná aplikácia – Samostatné sekcie nastavení (balík 20, 8. 12. 2026)

- Nadväzuje na vizuálne potvrdený balík 19 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Osobné údaje, SMS upozornenia, zmena hesla a zrušenie účtu sa cez existujúce kotvy v `nastaveni.html` zobrazia ako samostatné obrazovky. Rovnaké rozloženie je pripravené aj pre pôvodnú kotvu nastavenia jazyka. Bez kotvy alebo pri neznámej kotve zostáva pôvodný kompletný prehľad nastavení. Pri overení totožnosti a výplatách sa zatiaľ sekcie neizolujú; tieto dva toky sa upravia v balíku 21.
- Nový mobilný CSS zachováva pôvodné HTML formulárov, texty, šípku späť, spodnú navigáciu a existujúci JS vrátane overenia, zmeny e-mailu a hesla, SMS a kontroly záväzkov pred zrušením účtu. Skrytie nesúvisiacich kariet je čisto vizuálne cez CSS `:target`/`:has`, bez zmeny `hidden` atribútov alebo dát. Pokiaľ pôvodný kód skryje ostatné sekcie pri opakovaní deaktivácie, karta zrušenia účtu zostáva dostupná. Potvrdzovací formulár ostáva skrytý podľa pôvodného kódu. Zmeny iba v `mobile/ui/settings.css`, `mobile/build-mobile.mjs`, `mobile/check-build.mjs`, `mobile/check-settings-design.mjs` a dokumentácii.
- Nová statická kontrola PASS nad dodaným vygenerovaným výstupom a rekonštruovanými referenčnými podkladmi z balíka 15; rozdiely oproti výstupu 19 výhradne nový CSS a jeho link. Offline Chromium: 5 sekcií × 5 jazykov × 6 šírok (320/375/440/599/600/820 px), bez vodorovného pretečenia, polia a hlavné tlačidlá min. 48 px, skryté potvrdenie, dostupnosť spodných tlačidiel, pôvodný stav načítania/chyby, neznáma kotva a simulovaný stav opakovania deaktivácie PASS. Dáta simulované, bez serverových volaní alebo zápisov. Koreňový repozitár nie je dostupný; skutočný build a spoločnú statickú kontrolu vykoná operátor. Funkčný test účtu až po dokončení celého dizajnu. Bez commitu, pushu či nasadenia.


## Mobilná aplikácia – Overenie totožnosti a výplaty (balík 21, 8. 12. 2026)

- Nadväzuje na vizuálne potvrdený balík 20 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Samostatné obrazovky existujúcich sekcií `identitySettingsSection` a `connectSettingsSection` v mobilnom výstupe `nastaveni.html`. Jednotné karty, stav, zrozumiteľné informácie, dotykové tlačidlá, pôvodný nezaškrtnutý biometrický súhlas, ručné overenie a odvolanie súhlasu. Zachované všetky pôvodné texty, akcie, skryté a deaktivované ovládacie prvky, pôvodná logika výplat aj overovania.
- App-only `mobile/ui/settings.js` vyberá vizuálnu sekciu podľa existujúcej kotvy alebo návratového parametra a sleduje presun existujúceho návratového odkazu pri prechode z totožnosti na výplaty (`history.replaceState` neaktualizuje CSS `:target`). Nemení URL, stav, súhlasy, atribúty hidden/disabled ani API. Pôvodný Didit a Stripe JS, HTML formulárov, webový zdroj a ostatné obrazovky bez zmien. Ak pôvodný kód cieľovú sekciu skryje, zostáva dostupný pôvodný prehľad a recovery zrušenia účtu.
- Statická kontrola PASS nad rekonštruovanými referenčnými podkladmi z balíka 15 a výstupom balíka 20. Offline Chromium nad originálnymi HTML a textami s výlučne simulovanými stavmi: 15 stavov totožnosti/výplat × 5 jazykov × 6 šírok (320/375/440/599/600/820 px) = 450 kombinácií PASS, bez horizontálneho pretečenia, dotykové tlačidlá, skryté prvky, dostupnosť spodného obsahu, prechod cez presun odkazu a replaceState. Regresia 5 predošlých sekcií × 5 jazykov × 6 šírok = 150 kombinácií PASS, pôvodné snímky pri 440 px identické. Žiadne volania poskytovateľov ani zápisy do databázy. Koreňový repozitár nie je dostupný; kompletný build vykoná operátor. Existujúca doménová ochrana Didit TEST povoľuje iba rentulo.eu, preto na localhoste je táto sekcia skrytá. Žiadne obchádzanie ochrany. Reálne callbacky, mobilné overenie a výplaty preveriť pri záverečnom funkčnom teste. Bez commitu, pushu či nasadenia.

## Mobilná aplikácia – Prihlásenie a registrácia (balík 22, 8. 12. 2026)

- Nadväzuje na balík 21 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Samostatný mobilný CSS pre `prihlaseni.html`, `registrace.html`, `obnova-hesla.html` (žiadosť aj nové heslo) a `ucet-vytvoren.html`. Jednotná kompaktná hlavička a návrat, čitateľné formuláre v jednom stĺpci, 48 px hlavné polia/tlačidlá, pôvodné heslové ovládanie a všetky odkazy. Bez spodných záložiek na autentifikačných stránkach ako doteraz. Všetky pôvodné texty, validačné pravidlá, súhlasy, autentifikačné skripty a návratové URL zostávajú zachované. Bez úprav webových zdrojov, poskytovateľov alebo databázy.
- Zmeny iba v `mobile/ui/auth.css`, `mobile/build-mobile.mjs`, `mobile/check-build.mjs`, `mobile/check-auth-design.mjs` a dokumentácii. Nová statická kontrola PASS nad dodaným vygenerovaným výstupom 15 a z neho rekonštruovanými referenčnými podkladmi. Offline Chromium nad pôvodným HTML, prekladovými slovníkmi a ovládaním zobrazenia hesla: 5 stavov × 5 jazykov × 6 šírok (320/375/440/599/600/820 px) = 150 kombinácií PASS, bez horizontálneho pretečenia, dostupné tlačidlá, nezaškrtnuté súhlasy, skrytie neaktívneho formulára obnovy a prepínanie viditeľnosti hesla. Stav nového hesla a výber krajiny simulované, sieť blokovaná. Koreňový repozitár nie je dostupný; skutočný build a spoločnú statickú kontrolu vykoná operátor. Reálne prihlásenie, registrácia, e-maily, obnovenie hesla a návraty sa testujú až po dokončení celého dizajnu. Bez commitu, pushu či nasadenia.


## Oprava kontroly balíka 22 (8. 12. 2026)

- Operátorov mobilný build prešiel, ale `check-auth-design.mjs` hlásil ERR_ASSERTION: existujúci webový build pridáva `js/seo.js`, ktorý na pôvodnej stránke obnovy hesla nie je. Rovnaký SEO skript bol prítomný už v dodanom výstupe verzie 15.
- Opravená iba kontrola očakávaného zoznamu skriptov: doplní známy SEO skript, ak ho pôvodná stránka neobsahuje, a presne očakáva jeden mobilný navigačný skript na konci. Poradie a počet všetkých skriptov zostávajú kontrolované. Žiadne zmeny dizajnu, buildu, autentifikácie ani webových zdrojov.
- Lokálna kontrola PASS pre všetky štyri autentifikačné stránky s prítomným aj chýbajúcim SEO skriptom v referenčnom zdroji; 16 negatívnych skúšok odmietnutia chýbajúceho alebo duplicitného SEO, neočakávaného skriptu a chýbajúcej mobilnej navigácie PASS. Použité rekonštruované podklady, nie kompletný repozitár. Kompletný build a check zopakuje operátor. Bez commitu, pushu či nasadenia.

## Mobilná aplikácia – História a hodnotenia (balík 23, 8. 12. 2026)

- Nadväzuje na vizuálne potvrdený balík 22 vrátane jeho opravy na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. App-only CSS pre `historie.html` a `zkusenosti.html`: jednotná hlavička a návrat, prepínač histórie nájomcu/prenajímateľa, mobilné karty, rozbalený detail vrátane pôvodného finančného vyúčtovania prenajímateľa, prijaté a odoslané hodnotenia, verejné hodnotenia Rentula a existujúci formulár. Zachované pôvodné texty, pravidlá hodnotenia, skryté a deaktivované prvky, oprávnenia, výpočty a existujúce skripty. Webové zdroje, databáza, platby a predchádzajúce obrazovky bez zmien.
- Zmeny iba v `mobile/ui/history.css`, `mobile/build-mobile.mjs`, `mobile/check-build.mjs`, novom `mobile/check-history-design.mjs` a dokumentácii. Nová kontrola vyžaduje presnú zhodu obsahu pôvodného main, zoznamu a poradia skriptov vrátane existujúceho doplnenia SEO a mobilnej navigácie, pôvodných JS súborov a výhradne dvoch odkazov na nový CSS. Statická kontrola PASS nad rekonštruovanými referenčnými podkladmi z dodaného mobilného výstupu 15. Offline Chromium nad originálnymi renderovacími funkciami a prekladmi, so simulovanými dátami, sieť blokovaná: 12 stavov × 5 jazykov × 6 šírok (320/375/440/599/600/820 px) = 360 kombinácií PASS. Bez horizontálneho pretečenia, hlavné tlačidlá min. 48 px, hviezdičky min. 44 × 48 px, dostupný spodný obsah, rozbalenie detailu, zobrazenie finančných údajov len v príslušnom simulovanom stave prenajímateľa, pôvodné blokovanie odoslania bez hodnotenia a skrytý formulár verejných hodnotení pri nesplnených podmienkach. Žiadne reálne hodnotenia ani zápisy do databázy. Koreňový repozitár nie je dostupný; skutočný build a spoločnú statickú kontrolu vykoná operátor. Funkčný test až po dokončení celého dizajnu. Bez commitu, pushu či nasadenia.

## Mobilná aplikácia – Informačné a právne stránky (balík 24, 8. 12. 2026)

- Nadväzuje na vizuálne potvrdený balík 23 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`. Samostatný app-only CSS pre `jak-to-funguje.html`, `kontakt.html` (vrátane existujúcej kotvy `#nahlaseni-obsahu`), `obchodni-podminky.html` a `ochrana-osobnich-udaju.html`. Jednotná šírka, pôvodná šípka späť, spodná navigácia, biele karty, čitateľné 16 px právne odseky a pôvodné odkazy. Dva pôvodné návody sú pod sebou, kontaktné údaje a nahlásenie obsahu sú v pôvodnom poradí, e-mailový odkaz na nahlásenie má dotykovú plochu min. 48 px. Žiadne právne texty, dátumy účinnosti, preklady, odkazy, pôvodný JS ani webový zdroj sa nemenia. Všetky články zostávajú otvorené a čitateľné bez ďalších kliknutí.
- Zmeny iba v `mobile/ui/information.css`, `mobile/build-mobile.mjs`, `mobile/check-build.mjs`, novom `mobile/check-information-design.mjs` a dokumentácii. Nová kontrola vyžaduje presnú zhodu obsahu pôvodného main, pôvodný zoznam a poradie skriptov vrátane existujúceho doplnenia SEO a mobilnej navigácie, obe pôvodné kotvy a nový CSS výhradne na štyroch stránkach. Kontrola syntaxe a nová statická kontrola PASS nad rekonštruovanými referenčnými podkladmi z dodaného mobilného výstupu 15.
- Offline Chromium (vložené pôvodné HTML, lokálne CSS a slovníky, mobilná navigácia, simulovaný výber jazyka; bez prístupu k serveru): 4 stránky a 2 stavy posunu na kotvu × 5 jazykov × 6 šírok (320/375/440/599/600/820 px) = 180 kombinácií PASS. Bez horizontálneho pretečenia, pôvodné preklady viditeľné, hlavné odkazy min. 48 px, právne odseky a položky zoznamov min. 16 px, spodný obsah dostupný, obidva ciele kotiev viditeľné pri simulovanom posune. Koreňový repozitár nie je dostupný; kompletný build, spoločnú statickú kontrolu a skutočnú navigáciu cez kotvy vykoná operátor. Funkčné testovanie všetkých 13 častí po vizuálnom odsúhlasení. Bez commitu, pushu či nasadenia.

## Oprava balika 24 - navrat na registraciu (8. 12. 2026)

- Na mobilnych pravnych strankach sa odkaz `Zpet na registraci` skryje pocas nacitania existujuceho stavu prihlasenia a pre prihlaseneho pouzivatela. Neprihlaseny pouzivatel ho ma nadalej k dispozicii aj pri priamom otvoreni pravnych stranok; ostatne odkazy, texty a preklady su nezmenene. Stav sa obnovuje pri existujucom navigacnom evente a pageshow. Vyuziva sa cache existujucej funkcie `navGetVerifiedUser()` a `navIsLoggedIn()`; ziadne nove samostatne API volania, zmeny autentifikacie alebo zdrojoveho webu.
- Zmeny iba v `mobile/ui/navigation.js`, `mobile/ui/information.css`, `mobile/check-navigation.mjs` a dokumentacii. Rozsirena kontrola navigacie PASS na 19 strankach, 5 jazykoch, vratanie, zmena stavu prihlasenia, bez noveho opakovaneho nacitania auth. Offline Chromium nad povodnym HTML: 2 pravne stranky x 6 sirok x 2 pociatocne stavy = 24 kombinacii PASS, vratane prechodov prihlaseny/neprihlaseny, skrytia pocas nacitania, dostupnosti ostatnych odkazov, bez prazdneho miesta a horizontalneho pretecenia. Stav prihlasenia simulovany; kompletny build a check vykona operator. Bez commitu, pushu a nasadenia.


## Oprava balika 24 - bezne prihlasenie (8. 12. 2026)

- Bezny odkaz prihlasenia z mobilneho uctu uz nema returnTo; existujuca autentifikacia po uspesnom prihlaseni pouzije index.html. Kontextove prihlasenie z rezervacie, ponuky a dalsich povolenych cielov zostava bez zmien. Zladene CSS selektory a kontroly uctu. Iba mobilne zdroje, bez zmeny spolocnej autentifikacie alebo webu.
- Kontroly uctu a jeho dizajnu na rekonstruovanom mobilnom vystupe. Kompletny build a skutocne prihlasenie overi operator. Bez commitu, pushu a nasadenia.

## Oprava balika 24 - kompaktna paticka uvodnej obrazovky (8. 12. 2026)

- Iba mobilna uvodna obrazovka: odstraneny viditelny nadpis Rentulo, paticka ma mensie medzery, 13 px sekundarne odkazy, jemne sipky a 11 px kredit. Zachovanych vsetkych pat povodnych odkazov, preklady, pristupnost (pomenovana navigacia, min. 44 px dotykova vyska, focus), poradie a skrytie paticky v rezime vyhladavania. Bez zmien webu, ostatnych obrazoviek, JS, autentifikacie alebo databazy.
- Zmeny iba v `mobile/ui/home-footer.html`, `mobile/ui/home.css`, `mobile/check-build.mjs` (doplnene cielene asercie) a dokumentacii. Cielene staticke asercie a syntax PASS. Offline Chromium nad dodanym mobilnym vystupom 15 a povodnymi slovnikmi: 5 jazykov x 6 sirok (320/375/440/599/600/820 px) = 30 kombinacii PASS, pat odkazov, preklady, min. 44 px, bez pretekania paticky, dostupny koniec stranky a skrytie vo vyhladavani. Overena presna zhoda HTML mimo paticky a CSS mimo jej pravidiel. Bez pristupu k serveru; kompletny build a check vykona operator. Bez commitu, pushu a nasadenia.


## Oprava balika 24 - kompaktna pomoc a informacie v ucte (8. 12. 2026)

- Iba mobilna stranka `ucet-mobile.html`: existujuca sekcia Pomoc a informacie je vizualne sekundarna ako domovska paticka. Zachovany prelozeny nadpis v mensej velkosti, vsetkych sest odkazov, 13 px texty, jemne sipky, transparentna karta bez tiena, min. 44 px dotykova vyska. Profil, zabezpecenie, jazyk, odhlasenie, povodne prihlasenie a navigacia bez zmien.
- Zmeny iba v `mobile/ui/account.css`, `mobile/check-account-design.mjs` a dokumentacii. Povodne CSS nezmenene, pridane pravidla cielene len na skupinu s existujucim odkazom jak-to-funguje.html. Cielene kontroly uctu a jeho dizajnu PASS na rekonstruovanom vystupe, offline Chromium 5 jazykov x 6 sirok (320/375/440/599/600/820 px) x 2 stavy prihlasenia = 60 kombinacii PASS. Overeny pocet odkazov, velkost a dotykove plochy, povodna velkost hlavnych nastaveni, jazykove menu a spodny obsah bez pretekania. Bez pristupu k serveru; kompletny build a check vykona operator. Bez commitu, pushu a nasadenia.


## Oprava balika 24 - jednotna hlavicka uctu (8. 12. 2026)

- Iba mobilny ucet: odstranene logo v hlavicke, nahradene jednym kontextovym odkazom Spat ako v Historii. Pouzite existujuce data-rentulo-back, preklad history.back a bezpecny fallback index.html. Bez noveho JS, zmien autentifikacie alebo webovych zdrojov. Profil a kompaktna pomoc nezmenene.
- Cielene staticke kontroly uctu a navigacie na 19 strankach, simulovany existujuci kontextovy handler a vsetkych 5 prekladov PASS. Priamy prehliadacovy test blokovany prostredim; skutocny build a navrat na telefone overi operator.
- TEST zostava rentulo.eu a testovaci backend, PROD rentulo.com. Bez zmeny konfiguracie, commitu, pushu alebo nasadenia.

## 10. 12. 2026 - Rentulo Mobile - balik 26

- Staly lokalny TEST server na porte 8089.
- Vypnuta cache a automaticke obnovenie uvodnej obrazovky.
- Rozpracovane formulare sa automaticky neobnovuju.
- Build a check PASS, preview testy 6/6 PASS.
- Obnovenie na iPhone po restarte servera potvrdene.
- Produkcia, databaza a dizajn bez zmien.

## 10. 12. 2026 - Rentulo Mobile - balik 27C

- Zjednotenie rozmerov tlacidiel lokality, terminu a filtrov.
- Rovnomerne odsadenie datumovych poli.
- Oprava zvisleho zarovnania datumov v iPhone Safari.
- Build a check PASS, preview testy 6/6 PASS.
- Vizualna kontrola na iPhone potvrdena.
- Produkcia, databaza a funkcna logika bez zmien.
