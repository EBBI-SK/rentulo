# Rentulo – HANDOVER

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


## 8. 12. 2026 – Rentulo Mobile V1: zrozumiteľná domovská obrazovka (etapa 4, revízia)

- Operátor v Chrome potvrdil načítanie TEST ponuky a pôvodných kategórií z balíka 04, ale odmietol natlačenú hornú časť. Balík 05 nahrádza necommitnutý balík 04 na vetve `mobile-app`, základ `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`.
- Samostatná mobilná šablóna: jasný nadpis a krátke vysvetlenie, jedna biela karta s poliami vec, miesto a termín, plnohodnotné tlačidlo Vyhledat, oddelené sekcie a väčšie dotykové prvky. Filtre zostávajú vo výsledkoch. Pôvodné logo, šesť grafických kategórií, najnovšie skutočné TEST ponuky, rozbaľovacia mapa a spodná navigácia zachované. Preklady CZ/SK/EN/DE/PL. Žiadne nové služby ani zmeny databázy.
- Na mobilnom indexe je logo a jediný funkčný ovládač Menu (aj pre prihlásených, zachovaný existujúci počet upozornení). PIN je v tomto menu dostupný iba prihláseným; existujúci PIN dialóg, validácia a serverový tok sa nemenia, iba návrat fokusu po zatvorení dialógu. Presun vstupu do Moje nabídky sa odkladá na návrh obrazovky prenájmov, aby sa nemenil citlivý handoff bez samostatného testu. Zvonček až s reálnou notifikačnou funkciou. Pôvodné webové súbory bez zmeny, úpravy generovaných kópií JS iba v mobilnom builde.
- Kontroly: 1324/1324 pôvodných testov, webový aj mobilný build a rozšírené mobilné kontroly PASS. Offline Chromium s vloženým skutočným HTML/CSS, lokálnymi obrázkami, generovaným JS navigácie a PIN dialógu a simulovaným prihlásením (bez sieťových požiadaviek): 320/375/440 px bez horizontálneho pretečenia, tlačidlo 56 px, otvorenie termínu, PIN v menu, otvorenie/zatvorenie dialógu, návrat fokusu a dostupnosť registrácie bez prihlásenia PASS. Offline náhľad nie je reálne prihlásenie ani overenie PIN-u. V operátorovom Chrome ešte overiť nový dizajn, vyhľadávanie s TEST údajmi a menu. Zatiaľ necommitovať pred schválením vizuálu. Bez nasadenia do TEST/PROD.

## 8. 12. 2026 – Rentulo Mobile V1: samostatná mobilná domovská obrazovka

- Etapa 3 bola vizuálne potvrdená v Chrome operátora, vrátane kategórie Stavba a zobrazenia výsledkov; operátor následne schválil samostatný mobilný dizajn namiesto kompaktnej webovej verzie. Balík 03 nebol commitnutý; tento balík ho nahrádza na pracovnej vetve `mobile-app` nad commitom `768dbe4a608cf44332bdfa652ae5ae5f873eeb70`.
- Nový mobilný `index.html` vzniká z `mobile/ui/home.html` a kompozície overených fragmentov pôvodného webu (`mobile/compose-home.mjs`). Odstránený marketingový hero a duplicitné CTA, poloha nad vyhľadávaním, samostatné termín/filtre (filtre otvárajú existujúce výsledky), pôvodných šesť kategórií, najviac šesť najnovších verejných ponúk s mapovou polohou v dvoch stĺpcoch, rozbaľovacia mapa. Bez žiadosti o GPS pri štarte, bez vymyslených ponúk a bez tvrdenia, že sú všetky v okolí. Oznámenie o ČR, PIN, profilové menu a spodná navigácia zachované; push zvonček až s reálnou notifikačnou funkciou.
- Použitý existujúci verejný mapový RPC a existujúce preklady/číselná logika; náhľad nezávisí od Leafletu ani od výrezu mapy. Pri chybe alebo prázdnom výsledku zobrazený stav. Mobilná kompozícia mení iba generované kópie JS: vyhľadávanie kategórie zachováva mesto, text aj termín; detail používa lokálny `detail.html?id=...` vrátane dátumov a návratu z overenia, bez závislosti od Vercel SEO rewrite. Pôvodný webový HTML/CSS/JS, databáza, Stripe a Didit sa nemenia.
- Kontroly: 1324/1324 pôvodných testov PASS, webový aj mobilný build PASS, 18 stránok/5 jazykov/6 pôvodných grafických ikon, simulované testy feedu (ready/empty/error), kategórie a termínu, statických detailových odkazov a navigácie PASS. HTML parse: jedinečné ID a zachované formy. Kontrolný Chromium zablokoval navigáciu (`ERR_BLOCKED_BY_ADMINISTRATOR`), preto vizuál, reálny TEST feed/mapa, klikanie a návraty ešte overiť v Chrome operátora. Android/iOS a push, bezpečné relácie, platby a overenie v natívnom zariadení ešte neoverené. Bez nasadenia alebo zmeny serverov.

## 8. 12. 2026 – Rentulo Mobile V1: kompaktná úvodná obrazovka (etapa 3)

- Etapa 2 uložená v `768dbe4a608cf44332bdfa652ae5ae5f873eeb70` na `mobile-app`. Operátor v Chrome (simulácia iPhone 16 Pro Max) potvrdil päť záložiek, presmerovanie na prihlásenie a následný návrat do rezervácií, načítanie vlastných TEST ponúk a nastavení, zachovanie relácie pri navigácii a kontextové Späť z nastavení do ponúk. Nejde o natívny test.
- Nový `mobile/ui/home.css` sa vkladá iba do mobilného `index.html`. Pri šírke do 640 px zmenšuje titulok a medzery, skrýva duplicitný CTA na pridanie ponuky (spodná záložka Přidat zostáva), zachováva vyhľadávanie, upozornenie o ČR, mapu a pôvodné kategórie. Pri 360–640 px tri stĺpce, pod 360 px dva. Pôvodný HTML obsah, preklady, obrázky, navigácia, webový build a serverové funkcie sa nemenia.
- Kontrolný balík: 1324/1324 pôvodných testov PASS, webový a mobilný build PASS, izolácia štýlu a zachovanie pôvodného obsahu PASS, simulovaný DOM navigácie PASS. Vizuálny test lokálneho prehliadača blokovaný (`ERR_BLOCKED_BY_ADMINISTRATOR`), preto rozloženie a ovládanie ešte vizuálne overiť v Chrome operátora. Android/iOS, natívne bezpečné okraje, klávesnica a ostatné natívne funkcie zatiaľ neoverené. Bez nasadenia alebo zmeny TEST/PROD.

## 8. 12. 2026 – Rentulo Mobile V1: navigácia (etapa 2)

- Základ Capacitor 8.6.3 vrátane lockfile overený v operátorovom VS Code, commit `dc850b5` na `mobile-app`. Vetvy `main` a `production` nezmenené.
- Mobilný build pridáva päť spodných záložiek v existujúcich farbách (Hledat, Rezervace, Přidat, Nabídky, Účet), zvýraznenie aktívnej sekcie a zachováva pôvodné kontextové odkazy Späť. Na štyroch prihlasovacích/registračných obrazovkách nie je spodná lišta; doplnený bezpečný odkaz späť. Pôvodné logo, šesť grafických ikon, horné menu a prístupové kontroly bez zmeny.
- Lokálny audit balíka: 1324/1324 pôvodných testov PASS, webový a mobilný build PASS, kontrola 18 stránok a piatich jazykov vrátane simulovaného DOM PASS. Prehliadač v kontrolnom prostredí blokoval lokálnu navigáciu; vizuál, skutočné ovládanie, klávesnica a safe-area čakajú na overenie operátorom a na zariadeniach. Bez nasadenia, platby alebo zmeny serverov.

## 8. 12. 2026 – Rentulo Mobile V1 (vývojová vetva)

- Samostatný priečinok `mobile/` s konfiguráciou Capacitor 8.6.3, TEST-only buildom a kontrolou balíka. Zachované pôvodné stránky, logo a ikony kategórií. Webový build, databáza, Edge Functions, Stripe a Didit sa nemenia.
- Natívna inštalácia, lockfile, Android/iOS a funkčné mobilné skúšky sa overujú samostatne. Bez nasadenia na TEST alebo PROD a bez zlúčenia do webových vetiev. Postup v [mobile/README.md](mobile/README.md).

## 7. 12. 2026 – Ručné overenie totožnosti: smerovanie na policy@rentulo.com

- **Rozsah:** spoločný modul `supabase/functions/_shared/didit-manual-review-email.mjs` smeruje interné upozornenie o ručnom overení na `policy@rentulo.com` (From: Rentulo GDPR, To, Reply-To). Existujúci technický monitoring zostáva na support@. Bez zmeny databázy, cronov, fronty, idempotencie, podpísaných Office udalostí, právnych textov alebo identity. Pôvodné doručené žiadosti sa neposielajú znovu.
- **TEST:** PR #238, merge `5823c7973367ed1a8ec16fd298c7105a37a83943`, 1324/1324 lokálnych testov PASS, GitHub CI a obe Vercel Preview úspešné. `monitor-reservation-notifications` nasadená do `vspposovhdgvbeukoivh`. Operátor potvrdil novú testovaciu žiadosť a doručenie e-mailu [TEST] do policy@ o 12:05 SEČ; v support@ zostali len staršie správy o 09:50 a 10:20. Bez prenosu TEST udalosti do produkčného Office.
- **PROD:** PR #239, merge `b0390a01493aadb8148918c8f1d7df0a7c630e66`, 1157/1157 lokálnych testov PASS, GitHub CI a obe Vercel Preview úspešné. Nasadená iba `monitor-reservation-notifications-prod` do `tfvgxrdjrpicgtvovehl`. Čítací dotaz operátora potvrdil `rentulo-prod-notification-monitor-5min` active=true, status=succeeded, end_time 2026-12-07 11:20:00.120975 UTC. Tento dôkaz potvrdzuje beh cronu, nie doručenie e-mailu v PROD. Prvé nové reálne doručenie potvrdíme pri skutočnej žiadosti; nevytvárať umelé PROD prípady.
- **Ďalšia schválená etapa (zatiaľ nerealizovaná):** Office príjem rentulo@ (zákaznícka komunikácia), support@ (technické upozornenia bez duplicitných prípadov), policy@ (GDPR a overovanie, iba administrátor); ebbi@ebbi.sk mimo Office. Preposielanie vo Webglobe až po bezpečnom spracovaní a testoch, originál ponechať v schránke. Staršie záznamy nižšie o doručení do support@ zachovávajú históriu.

## 7. 12. 2026 – Ručné overenie totožnosti: TEST upozornenia

- PR #234, merge `c6048ca102cb29588e441b9baf6ac502e30b500d`; 1324/1324 lokálnych testov PASS, GitHub CI a obe Vercel kontroly úspešné, TEST READY. `docs/sql/20261207_didit_manual_review_notifications_TEST.sql` aplikovaný raz v projekte `vspposovhdgvbeukoivh` (**APPLIED / DO NOT RERUN**); `..._TEST_VERIFY.sql` vrátil PASS a testovacie záznamy boli rollbacknuté. Funkcia `monitor-reservation-notifications` nasadená iba do TEST pomocou existujúcej konfigurácie.
- Praktické overenie: 7. 12. 08:48:06 UTC žiadosť prijatá cez rentulo.eu bez biometrického súhlasu. Outbox `sent`, jeden pokus, 08:50:24 UTC, bez chyby. Operátor potvrdil doručenie e-mailu [TEST] do `support@rentulo.com` o 09:50 SEČ. Bez posielania testovacích udalostí do produkčného Office; bez nového cronu.
- Potvrdené je upozornenie o žiadosti, nie samotné schválenie totožnosti. Žiadosti, doklady ani selfie nepremiestňovať do e-mailu. PROD nasadený samostatne cez PR #235; Office cez PR #52. Neopakovať úspešné SQL bez konkrétneho dôvodu.

**Aktuálna technická a prevádzková odovzdávacia dokumentácia | historický základ 12. 11. 2026, aktualizácia Didit 2. 12. 2026.** Tento dokument nahrádza zastaraný októbrový snapshot. Dátum sa vzťahuje na nižšie uvedené doložené stavy; nie je tvrdením, že všetky externé služby boli práve teraz opätovne testované.

**Pravidlo interpretácie:** **NASADENÉ** = zmena bola skutočne aplikovaná na uvedenom prostredí; **OVERENÉ** = existuje zaznamenaný test konkrétneho správania; **ČAKÁ** = ešte neprebehlo potrebné reálne overenie alebo schválenie. Automatické testy, zelené CI, úspešný Vercel deploy, SQL `Success` a skutočný platený prenájom sú rozdielne dôkazy. Starý HANDOVER (august – október) je v Git histórii a špecializovaných `docs/` runbookoch; jeho niekdajšie pokyny nie sú aktuálne.

## 2. 12. 2026 – Didit: zjednodušenie znenia súhlasu, TEST/PROD

Toto doplnenie má prednosť pred staršími údajmi o stave bodu 2 a serverovej poistke. Nejde o povolenie verejného otvorenia ani o potvrdenie právneho súladu.

- **Rozsah:** v `js/identity-settings.js` sa zmenil len začiatok textu súhlasu v CZ/SK/EN/DE/PL: „Souhlasím“, „Súhlasím“, „I consent“, „Ich willige ein“, „Wyrażam zgodę“. Zachovaný výslovný akt zaškrtnutia samostatného, predvolene nezaškrtnutého checkboxu, dobrovoľnosť, biometrický účel, mesačná retencia, ručná alternatíva a odvolanie súhlasu. Pridaný cielený test v `tests/didit-settings.test.js`. Bez SQL, zmeny Edge Functions, prístupových práv, Stripe alebo iných funkcií.
- **TEST:** [PR #227](https://github.com/EBBI-SK/rentulo/pull/227), merge `e8f46e8ff62665d4ee42c4714b6799a04ed97442`, lokálne 37/37 PASS, GitHub CI a Vercel kontroly PR SUCCESS. Vercel `rentulo` deployment `dpl_5sW8WeeD3AE1Afmy7hnNi5m8vFzr` READY, alias rentulo.eu. Operátor 2. 12. vizuálne potvrdil nové české znenie na neoverenom TEST účte a schválil ho. Nie je to nový test dokladu ani biometrie.
- **PROD:** [PR #228](https://github.com/EBBI-SK/rentulo/pull/228), merge `6088373beb2a67ee659d395d0c68004afaaef02a`, lokálne 37/37 PASS, GitHub CI a Vercel kontroly PR SUCCESS. Porovnanie zmien potvrdilo rovnaké pridané a odstránené riadky ako TEST. Vercel `rentulo-prod` deployment `dpl_CmXt2BWzMM1VfLFAk1yWb4ZmTPFS` READY, alias rentulo.com. Nasadenia oboch prostredí po merge overené priamo v Vercel; samostatný CI beh na merge commitoch nebol v dostupnom výpise. VS Code synchronizovaný a pracovné vetvy odstránené.
- **Evidencia súhlasu:** `rentulo-biometric-v1-2026-12-02` ponechaná, pretože ide o štylistickú úpravu bez zmeny obsahu. Presné pôvodné a nové znenie je v Git histórii; samotná databázová verzia nerozlišuje tieto dve formulácie. Staré záznamy neprepisovať. Ak sa zmení účel alebo rozsah, posúdiť novú verziu samostatne.
- **GDPR:** [PR #223](https://github.com/EBBI-SK/rentulo/pull/223) / [#224](https://github.com/EBBI-SK/rentulo/pull/224) – schválené pravidlá retencie, podmienené LIA/DPIA a zmluvná mapa; [#225](https://github.com/EBBI-SK/rentulo/pull/225) / [#226](https://github.com/EBBI-SK/rentulo/pull/226) – rozhodnutie EBBI ponechať Didit a existujúci workflow. Podklady v `docs/BOD02_ETAPA3_DODAVATELIA_DPA_DPIA_TEST.md` a `docs/BOD02_GDPR_RETENCNA_POLITIKA_V1.md`. Zostáva nepotvrdené finálne právne posúdenie konkrétnych prenosových záruk a vlastného spracúvania Didit; počet klientov ani podpísaná DPA samy osebe nie sú potvrdením úplného súladu. Odpoveď Didit zatiaľ nedoručená podľa operátora. Nevytvárať nový workflow ani duplicitnú dokumentáciu.
- **Aktivácia:** operátor 2. 12. vytvoril secret `DIDIT_LIVE_ENABLED` v Supabase PROD podľa pokynu nastaviť `true`; screenshot potvrdzuje názov a úspešné vytvorenie, nie hodnotu ani spracovanie reálnych údajov. Staršie údaje o chýbajúcom kľúči sú historické. Nepovažovať zmenu nastavenia za právne schválenie; pred reálnym spracovaním uzavrieť zostávajúce právne podmienky. Ak nie sú splnené, ponechať serverovú poistku vypnutú. Vercel verejný prístup týmto release nebol menený. Reálny LIVE výsledok, ručné overenie osoby a výmaz zatiaľ nepotvrdené.
- **Existujúce účty:** dva registračné záznamy PROD V1.0 z 27. a 28. 11. predchádzajú aktualizácii účinnej 2. 12. Používateľ rozhodol účty kolegu a jeho partnerky ponechať. Oboznámiť ich s novým znením a skutočné potvrdenie zaznamenať interne; žiadne spätné akceptácie, nový systém alebo automatické zrušenie účtov. Potvrdenie zatiaľ nedoložené. Biometrický súhlas je samostatný.
- **Nasleduje:** kontrolovaný reálny český test po právnom schválení. Overiť existujúce účty, ponuku, rezerváciu a následný proces podľa checklistu; neopakovať už potvrdené SQL, TEST simulácie ani diagnostický webhook bez konkrétnej chyby. R-000001: platba 100 Kč, provízia 70 Kč, Stripe prepočet 4,09 EUR, poplatok 0,39 EUR, transfer 1,23 EUR; zostatok 2,47 EUR pred prípadnými ďalšími nákladmi. Stripe uvádza dostupnosť prostriedkov 5. 12. 2026, bankové pripísanie ešte nepotvrdené. Zachovať finančnú históriu; neopakovať kontrolu už doložených súm. Verejné otvorenie a reklama až podľa schváleného postupu.

## 2. 12. 2026 – bezpečnostný audit PROD, bod 1 – cielené kontroly a oprava dokončené

Tento doplnok má prednosť pred staršími stavmi bezpečnostnej ochrany rezervácií. **Nerobiť opakované nasadenie uvedených SQL skriptov.** Nejde o povolenie verejného otvorenia ani reálneho biometrického spracúvania.

- **Zistenie:** pri pôvodnom stave PROD bola jedna aktívna ponuka bez overeného prenajímateľa (1/1). Pri zverejnení ponuky sa overoval prenajímateľ a pri vytvorení rezervácie nájomca, chýbala opätovná kontrola prenajímateľa. Existujúca ponuka, rezervácie a finančné záznamy sa týmto zásahom nemenili; cielené upratanie patrí do bodu 3.
- **Oprava:** existujúci trigger `prepare_reservation_before_insert` používa upravenú funkciu `public.prepare_reservation_insert()`. Pri novej rezervácii sa aj profil prenajímateľa zamkne `FOR SHARE` a vyžaduje aktívny účet, `is_verified = true` a dôveryhodný dôkaz `Approved` / `eligible` / neprázdny `verified_at`. Zamietnutie má samostatný kód `RENTULO_OWNER_IDENTITY_VERIFICATION_REQUIRED`; nájomca naďalej podlieha pôvodnej kontrole. Existujúci frontend pri tomto novom kóde použije všeobecnú chybu rezervácie. Bez nových trvalých tabuliek, triggerov, oprávnení, zmien finančnej logiky alebo historických rezervácií.
- **TEST:** [PR #219](https://github.com/EBBI-SK/rentulo/pull/219), merge `6a61818ca977f3c321a4340ee52737e53456d774` do `main`; lokálne 1312/1312 PASS, GitHub Rentulo CI a obidve Vercel Preview kontroly SUCCESS, Vercel kontroly na merge commite SUCCESS. `docs/sql/didit_reservation_owner_gate_TEST.sql` aplikovaný (`Success. No rows returned`). Databázový test s dočasnou tabuľkou potvrdil zamietnutie neovereného prenajímateľa. Simulované ručné overenie oboch strán umožnilo vytvorenie skúšobného riadku v dočasnej tabuľke so správnym stavom a kontrolovanými finančnými údajmi; výsledok `PASS,0` potvrdil rollback simulovaných overení. Nešlo o reálnu identitu, skutočnú rezerváciu ani platbu.
- **PROD:** [PR #220](https://github.com/EBBI-SK/rentulo/pull/220), merge `ba5ec86c7a0a65f342e132cccc06ddb3fb834124` do `production`; lokálne 1132/1132 PASS, GitHub Rentulo CI a obidve Vercel Preview kontroly SUCCESS, Vercel kontroly na merge commite SUCCESS. Telo funkcie bolo porovnané s overenou TEST verziou a je zhodné. `supabase/prod-release-20261202-didit/didit_reservation_owner_gate_PROD.sql` aplikovaný (`Success. No rows returned`). Cielený test s dočasnou tabuľkou `prod_owner_verification_test = PASS`, bez reálnej rezervácie, platby alebo simulovaného overovania produkčných používateľov.
- **Kontrola živej PROD DB:** 0 verejných tabuliek bez RLS; 4/4 kontrolovaných citlivých tabuliek (`didit_consent_attempts`, `didit_verification_sessions`, `gdpr_legal_holds`, `gdpr_subject_requests`) bez kontrolovaných priamych oprávnení `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE` pre `anon`/`authenticated`; 8/8 Didit RPC bez `EXECUTE` pre tieto roly. Všetkých päť cronov aktívnych, posledné dokončené behy `succeeded` 2. 12. 2026 o 13:25–13:26 UTC: expirácia rezervácií, paid no-show, notifikačný monitor, opakované transfery a return followups.
- **Hranice:** výpis potvrdzuje stav RLS, vybraných priamych oprávnení a cronových behov; nie je úplným dôkazom správnosti všetkých politík, všetkých RPC, odpovedí volaných Edge Functions ani penetračným testom. Pozitívny scenár bol overený v TEST simuláciou, nie reálnym LIVE prenájmom. Priamy konektorový prístup k Rentulo TEST/PROD DB nebol dostupný, výsledky SQL dodal operátor. Reálny český test vrátane overení, platby, PIN, vrátenia, výplaty, notifikácií a hodnotení zostáva bodom 5.
- **Ďalší krok:** uzavrieť GDPR a právne podmienky (bod 2): odpoveď Didit, LIA/DPIA, dodávateľské podklady, retencia a preukázateľné prijatie aktualizovaných podmienok. `DIDIT_LIVE_ENABLED` nezapínať pred výslovným právnym schválením. Rentulo.com neotvárať pred splnením schváleného checklistu; nezačínať V2 ani prerábať hotové časti.


## 1. Stručné odovzdanie – čo platí teraz

| Oblasť | Stav k 12. 11. 2026 | Dôkaz / hranica |
| --- | --- | --- |
| Základ Rentulo V1 | **Implementovaný a nasadzovaný oddelene na TEST a PROD** | C2C prenájom vecí iba na území ČR; 5 jazykov, predvolená čeština. Oficiálne otvorenie plánované na **1. 12. 2026**. |
| TEST web | **V prevádzke na `rentulo.eu`** | Vetva `main`, samostatný Supabase/Stripe TEST, `noindex`. |
| PROD web | **Technicky dostupný na `rentulo.com`**, pred spustením | Vetva `production`, Vercel `rentulo-prod`, samostatný Supabase PROD, `noindex` až do launch rozhodnutia. |
| Rezervácie, PIN, storno, refundy, `no_show`, predĺženia | **Implementované; vykonané čiastkové testy** | Kompletný živý český PROD end-to-end test **ČAKÁ**. Nezamieňať testy jednotlivých častí za celý proces. |
| Stripe Connect, výplaty | **Technická integrácia a účty kontrolované** | Skutočné čerpanie/výplata na CZ teste **ČAKÁ**. Prenajímateľ dostáva transfer až po potvrdenom vrátení (okrem `no_show`). |
| Transakčné e-maily, monitorovanie | **Nasadené a samostatne testované** | PROD notifikačné Edge Functions aktualizované 12. 11.; reálny review invite **ČAKÁ** na kvalifikovaný prenájom. |
| Produkčné SMS BulkGate | **Odložená aktivácia** | Rozhodnutie používateľa: neplatiť/neaktivovať teraz; podľa plánu **deň pred spustením** (pri 1. 12. → **30. 11. 2026**), potom skúška českého čísla. |
| GDPR a obchodné podmienky V1.0 | **Pripravené, právne finálne skontrolované a nasadené** | 5 jazykov, účinnosť **od 1. 12. 2026**, evidencia súhlasu v DB. |
| Technické SEO 19A–19C | **Nasadené do PROD 10. 11.** | PR #157, PROD SQL 19B2/19B3 vykonané, SSR/sitemap; zapnutie indexovania **19D ČAKÁ** na štart. |
| POHODA | **Technický export XML/CSV pripravený** | Testovacia metodika a produkčný podklad; reálny import, potvrdenie účtovníčkou a skutočné transakcie **ČAKAJÚ**. |
| Hodnotenia platformy Rentulo | **TEST aj PROD nasadené 12. 11.** | PR #168–170 (TEST), #171 (PROD), SQL + dve Edge Functions PROD, stránka PROD zobrazená bez recenzií. Reálna pozvánka a následná moderácia po českému prenájmu **ČAKAJÚ**. |
| Automatické testy pred PROD hodnoteniami | **931/931 úspešných; 0 chýb** | Zdokumentovaný lokálny beh 12. 11. na vetve pripravujúcej PR #171, 3/3 GitHub/Vercel checks. Nie runtime dôkaz budúceho prenájmu. |

**Záväzná pracovná metóda:** jedna vec naraz; nevymýšľať ďalšie audity už potvrdených oblastí. Návrh → súhlas → ZIP iba zmenených súborov → vlastná vetva → potrebné testy → commit/push → PR → CI → merge → cielené overenie. Do PROD (vrátane SQL, Edge Functions, Stripe, SMS, SEO a DNS) sa zasahuje **iba po výslovnom rozhodnutí**. Neprenášať celú `main` do `production` kvôli jednej funkcii.

**Povinná kontrola pred každým krokom:** prečítať históriu predchádzajúcich prác, overiť aktuálny GitHub `main` a pri zásahoch do PROD tiež vetvu `production`. Pri pokračovaní v práci hotové kroky neopakovať bez konkrétneho nového dôvodu alebo zistenej zmeny stavu.

## 2. Prostredia a identifikátory

| Parameter | TEST | PROD |
| --- | --- | --- |
| Doména | `https://rentulo.eu` | `https://rentulo.com` |
| GitHub vetva | `main` | `production` |
| Vercel projekt | `rentulo` | `rentulo-prod` |
| Supabase projekt | `vspposovhdgvbeukoivh` | `tfvgxrdjrpicgtvovehl` |
| Build target | `RENTULO_DEPLOY_TARGET=test` | `RENTULO_DEPLOY_TARGET=prod` |
| Stripe | TEST | oddelené LIVE nastavenia, finálny reálny český test čaká |
| Indexácia | `noindex` trvalo ako test | `noindex` až do výslovného launch/SEO 19D |

Vercel PROD **12. 11.**: projekt `rentulo-prod` sleduje vetvu **`production`**, doména `rentulo.com`; v prostredí Production existujú `RENTULO_DEPLOY_TARGET`, `RENTULO_SUPABASE_URL` a `RENTULO_SUPABASE_PUBLISHABLE_KEY`. Na screenshote sa overila **existencia**, nie zobrazenie tajných hodnôt. Build konfigurovaný cez repozitárový `vercel.json`, bez dodatočného override. Nemeniť toto nastavenie len kvôli dokumentácii.

**Bezpečnosť oddelenia:** `.eu` sa nesmie automaticky presmerovať na `.com`; TEST používateľov, ponuky, recenzie, Stripe platby, databázové záznamy ani secrets nekopírovať do PROD. PROD-specific SQL v `supabase/prod-release-*` sa nedáva automaticky do `supabase/migrations/`. Produkčné procesy používajú vlastné prostredie a kľúče. Nezverejňovať skryté hodnoty secrets alebo osobné údaje.

## 3. Obchodný model a pravidlá V1

- **Cieľová krajina:** prenájmy/pickup vo V1 iba **Česká republika**. Registrácia je možná pre iné štátne príslušnosti; krajinu ponuky/prevzatia kontroluje aplikácia. Predaj podnikateľom/PRO a používateľské dopyty patria do budúcej verzie.
- **Účastníci:** ne-podnikajúce súkromné osoby, prenajímateľ a nájomca. Prenájom sprostredkúva EBBI s. r. o. Zatiaľ nie sú povolené dopravné prostriedky (autá, motorky, bicykle, kolobežky, lode/kajaky, prívesy a podobné), nebezpečné a nezákonné ponuky.
- **Cena:** najmenej **100 CZK/deň** za ponuku, ceny a Stripe toky v **CZK**. Platformová provízia **10 % z rezervácie, minimálne 70 CZK za rezerváciu**. Minimum 70 CZK sa vzťahuje na nové rezervácie, historicky uložené provízie sa nemenia. Pri doplatku za predĺženie sa minimum neuplatňuje znova na tú istú rezerváciu.
- **Referenčné čísla:** verejná ponuka `N-000001…`, rezervácia `R-000001…`; v databáze a autorizáciách zostávajú UUID.
- **Obrazovky:** homepage s mapou a šiestimi hlavnými kategóriami (*Domácnost, Zahrada, Stavba, Hobby, Párty, Ostatní*), výsledky, detail, ponuka, moje ponuky/rezervácie, história, nastavenia, legálne stránky, nová stránka skúseností. Aktívna ponuka vyžaduje aspoň 1 fotografiu. UI aj e-maily podporujú CZ/SK/EN/DE/PL.

**Pozor na starú dokumentáciu:** už neplatí minimálna provízia 50 CZK, 6-hodinový cutoff bežného storna ani tvrdenie, že výplata majiteľovi nastane po PIN-e. Aktuálne pravidlá nižšie zodpovedajú novým podmienkam V1.0 a vykonaným novembrovým zmenám.

### 3.1 Rezervácia, schvaľovanie a platba

1. Nájomca vytvorí žiadosť (**`pending`**) na presný termín, čas a miesto; systém nedovolí kolízie dostupnosti.
2. Prenajímateľ schváli alebo odmietne do **24 h od žiadosti** a vždy pred dohodnutým časom prevzatia. Neschválená žiadosť po lehote expiruje.
3. Pri schválení viac ako 24 h pred prevzatím musí byť platba dokončená najneskôr 24 h pred prevzatím. Pri neskoršom schválení je lehota na úhradu najviac **30 minút**, nikdy nie po prevzatí. Pri veľmi blízkom termíne sa postupuje podľa checkout pravidiel konkrétnej rezervácie.
4. Stav **`paid`** vzniká až po dôveryhodnom Stripe potvrdení. Po platbe sa odomknú potrebné kontakty a neveřejné informácie; nie pred platbou.
5. PIN + výslovné potvrdenie majiteľa **„Předat věc“** prepnú na **`picked_up`**. Majiteľ potom po reálnom vrátení potvrdí **`returned`**.
6. Existujú aj správne zdôvodnené stavy expirácie/storna a zaplateného **`no_show`**, ktoré nie sú to isté ako riadne vrátenie.

### 3.2 PIN, prevzatie a vrátenie

- PIN je **6-miestny**, jednorazový a serverovo chránený; po troch nesprávnych pokusoch platí **15-minútový zámok**.
- Možno ho použiť **od 2 hodín pred časom dohodnutého prevzatia až do dohodnutého času vrátenia** (časové pásmo `Europe/Prague`). Neskoršie prevzatie počas zaplateného intervalu je možné po dohode strán; dohodnutý koniec sa neposúva.
- PIN sa zadáva v používateľskom toku cez **„Zadat PIN“** na úvodnej stránke so správnym nasmerovaním do *Moje nabídky*. Samotný údaj PIN bez finálneho potvrdenia fyzického odovzdania nesmie predstavovať odovzdanie.
- **Výplatu nespúšťa PIN ani `picked_up`:** po skutočnom vrátení majiteľ potvrdí `returned`, čím vzniká oprávnenie na spracovanie owner transferu.
- **`no_show`:** ak zaplatená vec do dohodnutého konca nebola prevzatá, backend po konci obdobia rezerváciu bezpečne uzavrie a pripraví finančné vysporiadanie. Automatický transfer neznamená, že majiteľ preukázateľne splnil všetky povinnosti; oprávnený spor sa musí vyriešiť osobitne.

### 3.3 Storno, refund, predĺženia a spory

- **Bežné storno:** pri rezerváciách uzatvorených podľa podmienok V1.0 **viac než 24 h pred dohodnutým prevzatím**; dostupné podľa roly **aj po platbe**. Staršie rezervácie sa posudzujú podľa podmienok platných pri ich vytvorení.
- **Nájomca ruší zaplatenú rezerváciu v lehote:** refund zaplatenej sumy mínus iba **preukázané nevratné externé poplatky Stripe**; rozpis pred potvrdením.
- **Majiteľ ruší zaplatenú rezerváciu:** nájomca dostane **plný refund**; externé náklady má niesť majiteľ (evidencia dlhu a splatnosť **7 dní**, pri omeškaní blokácia schvaľovania nových rezervácií). Ak vec nemôže odovzdať ani po cutoffe, existuje osobitná zdokumentovaná výnimka pred časom vrátenia; nie všeobecné neskoré storno.
- **Predĺženia:** zvlášť schválené doplatky a Stripe Checkout; bezpečné retry, evidencia oddelených zdrojových finančných záznamov. Pôvodná minimálna provízia sa nesmie pri predĺžení uplatniť druhý raz.
- **Spor:** evidenčné, auditované vetvy pri platobnom spore a výnimočnom finančnom vysporiadaní. Výnimka nie je falošné prepnutie fyzického `picked_up` na `returned`; pri kladnom výsledku kartového sporu musí byť opäť zosúladená finančná evidencia.
- Všetky refundy a transfery sa viažu na **skutočné Stripe ID/stav a dôveryhodné serverové dôkazy**, nie iba na zmenu UI alebo odpoveď klienta.

## 4. Platby Stripe a bezpečné finančné toky

- Integrácia: Stripe Checkout / PaymentIntent, Connect **separate charges & transfers**, CZK → CZK; webhook `payment_intent.succeeded` potvrdzuje platený stav a audit.
- Pri štandardnom prenájme sa **owner transfer vykoná až po potvrdení vrátenia** (majiteľ, `returned`), pri zaplatenom `no_show` po uzavretí celého obdobia. Pri zlyhaní existuje bezpečný retry transferov (napr. plánovanie každých 5 minút). Transfer na Stripe účet ≠ bankové pripísanie.
- Výnimočné storno majiteľa môže vyvolať jeho externý dlh, refund nájomcovi a samostatný upomienkový proces. Kartové námietky majú vlastný audit; neignorovať prípadné pozastavenie payoutu zo strany Stripe.
- **Skutočný end-to-end platobný test v ČR zostáva otvorený.** Neopakovovať už overené nastavenia Stripe Connect, identity či bankového spojenia bez konkrétneho nového incidentu; pri CZ teste overiť fyzickú udalosť, webhook, refund (ak je relevantný), transfer a následný bankový payout.

## 5. Komunikácia, notifikácie a crony

- **Resend:** rezervačné e-maily, prevádzkový odosielateľ **`rentulo@rentulo.com`**, konkrétne CTA podľa akcie, jazyky CZ/SK/EN/DE/PL. Supabase Auth šablóny fungujú nezávisle od rezervačného workeru; potvrdenie e-mailu môže byť dvojstupňové (starý aj nový e-mail).
- **Outbox:** `public.reservation_notification_deliveries`, e-mailová evidencia `public.reservation_email_deliveries`. `process-reservation-notifications` spracúva frontu, `send-reservation-email` e-mailové udalosti; serverová autorizácia, retry a zabezpečené deduplikácie. Nie každá udalosť má oboch príjemcov; príjemca sa určuje podľa obchodnej akcie.
- **SMS BulkGate:** používateľský opt-in a bezpečná normalizácia čísla. Produkčné reálne SMS **zostávajú odložené**, plán aktivovať deň pred oficiálnym spustením, s jediným potrebným českým live testom. Neskúšať opakovane alebo neplatiť teraz bez rozhodnutia.
- **Plánovanie:** databázové Supabase crony riešia frontu notifikácií, retry výplat, platené `no_show`, follow-up vrátení, expiráciu a upomienky; **cron-job.org** je externý monitor, nie druhý odosielací worker. TEST a PROD majú samostatné ciele a secrets. História úspešných kontrol je z októbra/novembra; nevyvodzovať nepretržitý budúci beh zo starého screenshotu.
- Pri probléme: najprv čítať stav existujúceho konkrétneho jobu/outbox riadku a poslednú chybu, **nevytvárať ďalšie crony** ani nenavrhovať znovu celé testovanie, keď stačí nájsť príslušný incident.

## 6. Hodnotenia samotnej platformy – TEST aj PROD

**Dôležité rozlíšenie:** používateľské **hodnotenia nájomcu/majiteľa v Historii** zostávajú bez zmeny. Nové `platform_reviews` hodnotia **službu Rentulo**.

### 6.1 Správanie a bezpečnosť

- Stránka `zkusenosti.html` v piatich jazykoch; verejný zoznam len pre **publikované** recenzie. Súhrn ukazuje počet, správny priemer 1–5 vrátane čiastočných hviezdičiek. Pri nulovom počte žiadne fiktívne recenzie.
- Formulár dostupný prihlásenému účtu, ktorý bol **prenajímateľom alebo nájomcom v skutočne dokončenom prenájme** (`returned` a dôveryhodné `gdpr_finalized_at`). Používateľ môže mať **jedno hodnotenie platformy**, ktoré môže upraviť; nová verzia sa znova moderuje.
- Hodnotenie 1–5 hviezdičiek, komentár nepovinný (limit 500 znakov). Pri vložení stav **`pending`**. Zverejní sa po neutrálnej kontrole spamu, urážok a osobných údajov; **kladné aj záporné legitímne skúsenosti** sa publikujú. Pred uložením nezverejňovať celé meno; verejne iba krstné meno a iniciála.
- Homepage pás skúseností je **kompaktný, nepremáha hlavný obsah**; zobrazí sa iba po dostupnosti skutočnej schválenej recenzie s textom. SQL/RLS/RPC nezverejňujú účtové ID, e-maily ani čakajúce komentáre.
- **Pozvánka iba e-mailom, nie SMS:** približne **24 h po prvom kvalifikovanom potvrdenom vrátení po aktivácii** (najviac raz na účet), rešpektuje opt-out a nikdy sa netvorí pri `no_show`. Autorizovaný odkaz smeruje cez prihlásenie späť na `zkusenosti.html?hodnotit=1`.
- Nové databázové tabuľky: `platform_reviews`, `platform_review_activation`; bezpečné RPC na oprávnenie, vlastné hodnotenie, vloženie, verejný súhrn a zoznam. Event `platform_review_invite` bol pridaný do allowlistu existujúcich notifikačných tabuliek **bez odstránenia pôvodných udalostí**.

### 6.2 Doložené nasadenia 12. 11. 2026

| Etapa | Dôkaz |
| --- | --- |
| TEST vývoj | PR **#168** (základ), **#169** (kompaktný pás a vysvetlenie moderovania), **#170** (priemer/hviezdičky); vykonaná TEST SQL migrácia, nasadené notifikačné Edge Functions. |
| TEST užívateľský scenár | Vložené 4-hviezdičkové testovacie hodnotenie, stav `pending`; po schválenej moderácii `published`; na webe 4,0 a štyri vyplnené + jedna prázdna hviezda. |
| PROD web | PR **[#171](https://github.com/EBBI-SK/rentulo/pull/171)** zlúčený do `production`, merge **`44f7dbe`**, 3/3 kontrol prešlo. |
| PROD SQL | `supabase/prod-release-20261112-platform-reviews/migrations/20261112160000_platform_reviews_v1_PROD.sql` vykonaný 12. 11. v správnom PROD Supabase, `Success. No rows returned`. |
| PROD Edge Functions | `send-reservation-email` a `process-reservation-notifications` nasadené 12. 11. cez Supabase CLI na **`tfvgxrdjrpicgtvovehl`**, obidve úspešné. |
| PROD vizuálny výsledok | `https://rentulo.com/zkusenosti.html` otvorená a správne zobrazená; **žiadne testovacie recenzie** z TEST sa nepreniesli. |
| Automatické testy pred PR | 23/23 cielených a **931/931 kompletných**, 0 chýb; TEST build úspešný; GitHub/Vercel 3/3 kontroly. |

**Skutočné poradie produkčných krokov 12. 11.:** zlúčenie PR #171 → aktualizácia lokálnej `production` → PROD SQL → Edge Function `send-reservation-email` → Edge Function `process-reservation-notifications` → zobrazenie produkčnej stránky. Pôvodný runbook [PLATFORM_REVIEWS_V1_PROD.md](docs/PLATFORM_REVIEWS_V1_PROD.md) je prednasadzovací plán, nie pokyn opakovať už vykonané kroky.

**Ešte neoverené (neprezentovať ako hotové):** reálny PROD prenájom v ČR, po ňom vznik jednej plánovanej pozvánky +24 h, jej reálne doručenie, odoslanie používateľskej recenzie a následné neutrálne zverejnenie na PROD. Bez vytvárania falošných recenzií na produkcii.

## 7. SEO a vizuál (body 19A–19D)

- Produkčný balík **19A–19C** bol 10. 11. 2026 nasadený do PROD cez **PR #157**; zahŕňa technické SEO, aktualizáciu homepage, kategórie/podkategórie/mestá, dynamickú sitemap, `canonical`, Open Graph, JSON-LD, interné odkazy, optimalizáciu fotografií, rozdelenie jazykových dát a **SSR prvých štyroch verejných výsledkov** pri nefiltrovanom dopyte. Testované aj SEO stĺpce `public_offers.subcategory_slug` / `seo_city_slug` v samostatných PROD migráciách.
- Doložená hodnota Lighthouse **Performance 99 / LCP 2,3 s** patrí TEST meraniu, **nie PROD garancii**.
- **19D ČAKÁ na schválené spustenie:** vyriešiť prístup verejnosti, až v deň oficiálneho štartu odstrániť `noindex` iba z PROD, preveriť `robots.txt`, kanonické URL, sitemap, Google Search Console a začať sledovať indexáciu/CWV. TEST a preview musia zostať `noindex`.
- Pre rozpracovanie nového SEO návrhu je zdrojom [docs/SEO_19_PROD_RELEASE_20261110.md](docs/SEO_19_PROD_RELEASE_20261110.md); jeho text v prítomnom čase „pred nasadením“ je **historický plán**. Dokumentáciu pri aktualizácii čítať v kontexte dátumu.

## 8. Právne V1.0, GDPR a administrácia

- **Prevádzkovateľ:** EBBI s. r. o., Rybničná 11, 831 07 Bratislava, SR, IČO **46 306 374**. Prevádzkový kontakt `rentulo@rentulo.com`; ochrana súkromia `policy@rentulo.com`.
- **Právne dokumenty V1.0** (*Obchodné podmienky* a *Ochrana osobných údajov*) v CZ/SK/EN/DE/PL, **účinnosť od 1. 12. 2026**. Nasadené na TEST aj PROD, prijatie terms/privacy sa verziuje v databáze. Finálna právna kontrola pre základný balík bola vykonaná v novembri. Osobitný právny aspekt publikovania recenzií platformy (skrátené meno a moderovanie) je uvedený ako upozornenie v review runbooku; nepredstierať automatickú novú právnu revíziu.
- **GDPR/DSA:** RLS, evidencie súhlasov, bezpečné procesy na deaktiváciu účtu, moderovanie podnetov/incidentov, retencia, právne pozastavenie. Časť citlivých retenčných/mazacích brán má samostatné schvaľovacie pravidlá; bez osobitného rozhodnutia ich neaktivovať.
- **Dodávatelia:** Supabase, Vercel, Stripe, Resend, BulkGate, Geoapify EU, OpenStreetMap a statické pomocné služby podľa účinných GDPR informácií. Externá dokumentácia DPA/dátových regiónov a posúdenia sa riadi samostatnými dôkazmi; nevytvárať nové otvorené body len na základe zastaraného októbrového textu.
- **Daňové postavenie:** slovenská spoločnosť, aktuálne neplatiteľ všeobecnej DPH, registrácia §7a; priebežné daňové/OSS/DAC7 otázky podľa účtovníčky a právnych podkladov. Samotný tento dokument nie je daňové stanovisko.

## 9. POHODA – účtovný export provízií

- Technická príprava XML/CSV pre **Ostatnú pohľadávku**, predkontácia **`Provizie Rentulo` (MD 315100 / DAL 602100)**, cena a provízia v CZK, kontrolný prepočet EUR; exportér: `scripts/export-pohoda-commissions.mjs`, pomocné skripty `scripts/pohoda-commissions.mjs`, zdrojové SQL v `docs/sql/`.
- **Dátum dodania pri riadnom `returned`:** dátum dôveryhodného potvrdenia vrátenia `reservations.gdpr_finalized_at` podľa `Europe/Prague`, nie dátum Stripe transferu. Pre CZK/EUR kurz zvoliť **posledný referenčný kurz ECB zverejnený striktne pred dňom dodania**; víkendy/sviatky = posledný dostupný predchádzajúci kurz.
- Pôvodná kladná provízia a kladná provízia za predĺženie sa evidujú samostatne; nulová dodatočná provízia nevytvára doklad. Neisté refundy, poplatky Stripe za extension, `no_show`, nesúlad dátumu alebo spory sú **manual-review blokátory exportu**, nie dôvod dopĺňať vymyslené údaje.
- **Stav:** technické riešenie a TEST/PROD podklady pripravené; **reálny import do POHODY a potvrdenie účtovníčkou na živých transakciách zatiaľ ČAKÁ**. Žiadne automatické účtovné exporty s produkčnými údajmi do verejného repozitára.
- Detailný metodický dokument: [docs/POHODA_PROVIZIE_TEST.md](docs/POHODA_PROVIZIE_TEST.md). Pravidlá pre daňové dátumy nesmie nahradiť starý HANDOVER s platbou/transferom ako dátumom dodania.

## 10. Technická štruktúra a bezpečné prevádzkové zásahy

| Časť | Hlavné zdroje / poznámky |
| --- | --- |
| Statické UI a i18n | `index.html`, `zkusenosti.html`, `css/`, `js/`, `scripts/` |
| Build a SEO | `scripts/build-site.mjs`, `scripts/seo-pages.json`, `api/sitemap.mjs`, `api/results-page.mjs`, `api/offer-page.mjs`, `vercel.json` |
| Supabase | `supabase/functions/` (Auth, checkout, transfer, pin, notifikácie), `supabase/migrations/`, `supabase/prod-release-*/` |
| Hodnotenia | `js/platform-reviews.js`, `css/platform-reviews.css`, `zkusenosti.html`, `tests/platform-reviews-v1.test.mjs` |
| E-maily | `supabase/functions/send-reservation-email/index.ts`, `supabase/functions/process-reservation-notifications/index.ts`, `_shared/notification-email-policy.mjs` |
| POHODA | `scripts/export-pohoda-commissions.mjs`, `scripts/pohoda-commissions.mjs`, `docs/POHODA_PROVIZIE_TEST.md` |
| Testy | `npm test` = Node test suite; `npm run build` = statický predvolený TEST build |

**Nedávať do ZIP/repa:** `.env`, service role/API secrets, exporty používateľov, bankové výpisy, Stripe finančné reporty s osobnými údajmi, súkromné XML/CSV, tokeny či DB backupy. Verejný Supabase publishable key nie je service role; prístup riadia RLS a backend. Fotografie a presné pickup kontakty majú vlastné súkromné pravidlá a po `paid` prístupové brány.

**Build a deploy sú oddelené:** `npm run build` predvolene vytvorí TEST `dist`; na PROD treba skutočné Vercel Production environment variables. Git merge nespúšťa Supabase SQL ani Edge Function deploy. Pri PROD migrácii najprv správny projekt/ref, konkrétny súbor, potrebný preflight podľa release runbooku a **výslovný súhlas**. Nikdy nespúšťať všetky historické migrácie paušálne.

**Pri incidente:** najprv identifikovať konkrétnu rezerváciu a dôkaz (`status`, dôvod, Stripe PaymentIntent/charge/transfer/refund, outbox/log, posledný worker error); zmeny vykonať iba cielene, append-only audit ponechať. Neobchádzať zámky, neprepisovať fyzické vrátenie alebo finančné stavy ručne len na „opravu obrazovky“. Pri vážnej produkčnej chybe je možné pozastaviť prístup a obnoviť posledný overený Vercel deployment; samostatné DB a Stripe účinky vyžadujú vlastný postup obnovy, Git rollback ich automaticky nevráti.

## 11. Zostávajúce kroky pred oficiálnym štartom (bez opakovania hotového)

1. **Reálny český end-to-end test:** na schválenom PROD scenári v ČR overiť vytvorenie ponuky/rezervácie, úhradu českou kartou, PIN a skutočné prevzatie, potvrdené vrátenie, Stripe owner transfer a následné vyplatenie. Pozorne zapísať prípadné rozdiely; nedotknúť sa existujúcich úspešných interných testov bez dôvodu.
2. **Hodnotenie po skutočnom prenájme:** až po legitímnej novej dokončenej rezervácii overiť vytvorenie jednej pozvánky +24 h, doručenie, autorizované vloženie, stav `pending`, moderovanie a zverejnenie. Netvoriť ani nevystavovať falošné produkčné recenzie.
3. **BulkGate:** až deň pred reálnym spustením (pri pláne 1. 12. je to 30. 11.) schválenie platenej aktivácie a otestovanie českého čísla. Dovtedy služby/zákaznícke súhlasy neprestavovať.
4. **Prevádzkový štart 1. 12. 2026:** odstrániť/nezobrazovať testovacie údaje podľa schváleného plánu, potvrdiť finálne produktové/platobné a komunikačné podmienky, sprístupnenie verejnosti, právnu účinnosť a kontakty. Nie je to opakovanie technického auditu; len posledná cielená launch kontrola.
5. **SEO 19D v deň štartu:** PROD prístup, odstránenie `noindex` len z `.com`, sitemap a Search Console; `.eu` a preview ponechať neindexované.
6. **POHODA po reálnych transakciách:** export skutočných finančných údajov, kontrola účtovníčkou a skúšobný import (najprv na kópii účtovníctva); nenechať to blokovať technicky hotové časti Rentula bez novej zákonnej požiadavky.

**Neriešiť znova bez novej chyby:** úspešne ukončené GitHub PR, základné Vercel projektové prepojenie, staré cron nastavenia, staré TEST rezervácie, povolenia na posielanie notifikácií, interné Stripe nastavenia alebo dnes už dokončené právne verzie. Nové overenia iba tam, kde ešte neexistuje dôkaz *skutočnej produkčnej udalosti*.

## 12. Doložené míľniky a historické referencie

| Dátum | Udalosť | Stav historického dôkazu |
| --- | --- | --- |
| 8.–20. 10. 2026 | GDPR/DSA, retencia, SMS testy, časové PIN a rezervačné pravidlá | Pôvodné snapshoty v Git histórii / `docs/BOD02_*`, `docs/BOD13_*`; staré predimplementačné upozornenia sa nemajú čítať ako dnešný stav. |
| 23. 10. | Zvýšenie minima provízie na **70 CZK**, finálna geokódovacia a produktová príprava | Platné pre nové rezervácie. |
| 3.–5. 11. | Emailové notifikácie, no-show/return-followup crony, účtovné podklady, právne V1.0 | Priebežné TEST/PROD overenia, samotný CZ reálny test zatiaľ odložený. |
| 5. 11. | Právne V1.0 CZ/SK/EN/DE/PL, účinnosť od 1. 12. | TEST/PROD nasadené; verzia prijatia v DB. |
| 10. 11. | Aktualizácia storna v TEST/PROD; platené storno **viac ako 24 h** pred prevzatím | PR #160 (TEST), #161 (PROD), overené texty a refund pravidlá. |
| 10. 11. | SEO 19A–19C nasadené do PROD | PR #157; 19D odložené na ostrý štart. |
| 10. 11. | POHODA – pripravený technický export, Stripe payout copy upravená | Reálny import a live CZ payout ešte čakajú. |
| 12. 11. | TEST hodnotenia a tri UI úpravy | PR #168, #169, #170; dôkaz pending → published pre 4★ TEST. |
| **12. 11.** | **PROD hodnotenia** | **PR #171 → `production` merge `44f7dbe` → SQL → obidve Edge Functions → stránka PROD zobrazená bez testovacích recenzií**. |

**Dokumentačný princíp:** tieto dve hlavné `.md` súbory sa majú aktualizovať pri významnom rozhodnutí alebo nasadení. Konkrétny dátum, vetva, PR/commit, či išlo o TEST alebo PROD, vykonaná SQL/funkcia a to, čo ešte čaká na reálny test, musia byť napísané jednoznačne. Detailné staré testovacie logy nie je potrebné pravidelne prepisovať alebo opätovne vykonávať; sú zachované v Git histórii a špecializovaných runbookoch.


## Doplnenie 1.–2. 12. 2026 – Didit, Stripe a finálne predspúšťacie znenie V1.0

**Tento doplnok má prednosť pred staršími stavmi v tomto dokumente.** Produkcia zostáva podľa dohodnutého postupu zatvorená; cieľ je kontrolovaný český test 2. 12. 2026, verejné otvorenie len po splnení všetkých blokátorov.

| Oblasť | Stav |
|---|---|
| TEST Didit API, podpisovaný webhook, konflikty udalostí | Nasadené. TEST SQL a Edge Functions viazané na TEST projekt a Sandbox. |
| Nastavenia a brány | PR #212 posun do sekcie overenia; PR #213 spoločné podmienky Didit + Stripe pre ponuky, nájomca iba totožnosť. `main` pred týmto balíkom `f2e111a`, lokálne 1284/1284 testov. Zobrazenie oboch podmienok, zachovanie konceptu/termínu a návrat otestované. |
| Reálna úspešná identita | OTVORENÉ. S-0014: Sandbox Approved a simulované biometrické výsledky, Rentulo správne odmietlo nezhodu mena. Relácia aj šablóna odstránené v Didit. Žiadne nové skutočné doklady/selfie v Sandboxe. |
| Finálne právne texty V1.0 | Návrh 2. 12. 2026, päť jazykov, aktualizované podmienky, GDPR, ako to funguje, registrácia a nastavenia. Pred PROD potvrdiť účinnosť a právne znenie. |
| Právne znenia a akceptácie | Bez zmeny schémy a registračného kontraktu V1.0. Pred zmenou uložiť presné nasadené znenia, identifikáciu vydania a čas prechodu; aktuálny predspúšťací snapshot TEST `f2e111a`, PROD `c44a34a2fd3f326cc1ec955236eeba98e7b44105`. K starému prenájmu doložiť skutočne vtedy platné znenie z príslušného nasadenia. Existujúce akceptácie neprepisovať. Ak sa existujúci účet použije na nový LIVE úkon, preukázateľne ho oboznámiť s finálnym znením a zaznamenať nové potvrdenie tam, kde je potrebné; oddelene od starého potvrdenia. |
| Súhlas a alternatíva | TEST implementácia samostatného súhlasu, odvolania, ručnej alternatívy a evidencie výmazu. Vytvorenie ručnej žiadosti (`received`, `manual`, `In Review`, `false`) potvrdené; funkčné ručné schválenie a úplný výmaz ešte nie. |
| GDPR | 2. 12.: Business Terms & DPA podpísané a archivované, obsluha určená (splnomocnený zástupca EBBI; konateľka zastupuje po zaškolení). LIA/DPIA aktualizované ako návrh, právne schválenie, záruky prenosov a funkčné opatrenia zostávajú otvorené. Pozri existujúci GDPR dossier a register. |
| Didit LIVE / PROD | 2. 12.: Basic KYC V1 Live publikovaný, EÚ (Írsko), jeden mesiac, `Biometric consent = Always`, `Delete with the session`, `Improve fraud models` vypnuté; minimalizácia výsledkov nastavená podľa potvrdenia operátora. `DIDIT_API_KEY`, `DIDIT_WORKFLOW_ID`, `DIDIT_WEBHOOK_SECRET` uložené v `rentulo-prod` podľa potvrdenia operátora; LIVE webhook vytvorený, jeho doručenie nie je overené. Kód zatiaľ TEST-only. Samostatný release, žiadne TEST účty/session/kľúče ani TEST SQL do PROD. Zachovať všetky finančné a právne dôkazy starého reálneho testu. |

### Zlúčený postup (bez opakovania už úspešných testov)

1. Jeden TEST balík: finálne texty V1.0, všetky preklady, interné GDPR dokumenty. Existujúca evidencia právnych dokumentov zostáva nezmenená, bez nového SQL pre číslo verzie. GitHub/CI a cielená kontrola. Žiadna zmena Stripe cien, finančných tokov ani existujúcej rezervačnej logiky.
2. Dokončiť technické a právne blokátory v spoločnom balíku: súhlas, alternatíva, ľudská revízia, výmaz/retencia, LIVE konfigurácia, právne schválenie a verzie. Doklad úspešného overenia a odblokovania, negatívne prípady iba v potrebnom rozsahu.
3. Samostatný schválený PROD release a cielené upratanie skúšobných ponúk, pri zachovaní reálnych finančných/účtovných záznamov. Uzavretý reálny český end-to-end test. Až po úspechu a súhlase sprístupnenie rentulo.com a indexovanie.

### Technický balík GDPR po PR #214 (pripravený 1. 12. 2026, ešte nenasadený)

- Základ `main` / `35bf58854eb331bc3076c8ff505b3f663f051d95`. `docs/sql/didit_identity_privacy_TEST.sql` a aktualizácia `create-didit-session` pridávajú dôkaz samostatného súhlasu, odvolanie, obsluhovaný výmaz a ručné overenie. Existujúci webhook, rezervačné a platobné toky nemeníme. Päť jazykov, upozornenie o TEST údajoch v karte nastavení odstránené; skutočné TEST/LIVE guardy a označenie Sandbox u Didit zostávajú.
- Ručné overenie a výmaz sa obsluhujú cez existujúci GDPR register, nie automatickým odblokovaním alebo automatickým mazaním. Postup: `docs/BOD02_ETAPA1_GDPR_DSA_BEZPECNOST_TEST.md`. Staré neoverené TEST relácie sa zachovajú na účely vybavenia výmazu, nemožno ich obnoviť bez nového súhlasu. Žiadny historický súhlas sa nedopisuje.
- Pred PROD: overiť iba zatiaľ nedoložené funkčné kroky v TEST, najmä ručné schválenie a výmaz; potvrdiť právnu pripravenosť pred prvým skutočným biometrickým spracovaním vrátane kontrolovaného testu. V samostatnom LIVE release skontrolovať podpis webhooku, session/workflow väzby a dostupnosť systémových stavov všetkých štyroch kontrol aj pri minimalizovaných Returned data. TEST SQL ani kľúče neaplikovať do PROD. Produkcia zostáva zatvorená.

### Záväzný postup 2. 12. 2026

1. Dokončiť GDPR/LIA/DPIA a Didit LIVE; nastavenia a DPA hotové, funkčné opatrenia a právne schválenie ešte otvorené. Pred spracovaním reálnych biometrických údajov musí byť schválená DPIA, vrátane primeranosti a reálnej dostupnosti nebiometrickej alternatívy.
2. Pripraviť a preniesť samostatný produkčný balík na `rentulo.com`, bez verejného otvorenia.
3. Upratať produkčné testovacie údaje, zachovať účtovné a právne záznamy.
4. Kontrolovaný reálny test v ČR vrátane úspešného overenia totožnosti až po splnení právnych podmienok.
5. Vyhodnotiť výsledok a odstrániť zistené chyby.
6. Skontrolovať overenie firmy v Meta.
7. Skontrolovať Instagram a odpoveď podpory.
8. Po splnení podmienok a výslovnom schválení verejne otvoriť Rentulo a povoliť indexovanie len `rentulo.com`.
9. Pripraviť spustenie reklamnej kampane.

Dnešná dokumentačná aktualizácia nemení aplikačný kód, SQL, verejné právne texty ani produkčné nastavenia. Nevytvárať nové vrstvy, neopakovať úspešné testy bez konkrétneho dôvodu. Každý bod uzavrieť až po doložení výsledku.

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

## 10. 12. 2026 - Rentulo Mobile - balik 25

- Doladenie uvodnej obrazovky v piatich jazykoch.
- Kompaktnejsie kategorie a citatelnejsia paticka.
- Build a check PASS. Vizualna kontrola na iPhone cez Safari potvrdena.
- Testovacie hodnotenie preverit pred publikovanim.
- Produkcia, databaza a povodny web bez zmien.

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
