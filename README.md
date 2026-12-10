# Rentulo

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

- Aktuálne smerovanie upozornení: výhradne `policy@rentulo.com` (From, To, Reply-To). Technické alarmy zostávajú na `support@rentulo.com`. Staršie záznamy o doručení do support@ sú historické.
- TEST PR #238 (`5823c797`), 1324/1324 PASS; PROD PR #239 (`b0390a0`), 1157/1157 PASS. CI a Vercel Preview úspešné. Obe monitorovacie Edge Functions nasadené. TEST e-mail doručený o 12:05 SEČ iba do policy@; PROD cron aktívny, posledný beh 12:20 SEČ `succeeded`. Doručenie novej reálnej PROD žiadosti zatiaľ nepotvrdené. Podrobnosti v HANDOVER.

## 7. 12. 2026 – Ručné overenie totožnosti: TEST

- TEST PR #234 (`c6048ca`), 1324/1324 testov PASS, CI a Vercel úspešné. SQL aplikovaný, databázový test PASS, Edge Function `monitor-reservation-notifications` nasadená do TEST.
- Skutočná testovacia žiadosť prijatá o 09:48 SEČ; e-mail `[TEST] Rentulo - žiadosť o ručné overenie totožnosti` doručený na `support@rentulo.com` o 09:50 SEČ. TEST neodosiela udalosti do produkčného Office. Podrobnosti v HANDOVER.

**Aktuálny technický prehľad: 2. 12. 2026.** Podrobný stav, dôkazy nasadenia, bezpečnostné hranice a zostávajúce kroky sú v [HANDOVER.md](HANDOVER.md). Staršie verzie týchto súborov (august – október 2026) sú historické snímky v Git histórii, **nie aktuálne prevádzkové pokyny**.

**Aktualizácia 2. 12. 2026 – Didit, znenie súhlasu a aktuálny stav:** začiatok biometrického súhlasu zjednodušený na „Souhlasím“ / „Súhlasím“ a zodpovedajúce znenia EN/DE/PL. TEST [#227](https://github.com/EBBI-SK/rentulo/pull/227), merge `e8f46e8`; PROD [#228](https://github.com/EBBI-SK/rentulo/pull/228), merge `6088373`; na oboch vetvách 37/37 cielených testov, CI na PR úspešné, Vercel nasadenia po merge READY. České znenie vizuálne potvrdené na rentulo.eu. Bez zmeny rozsahu súhlasu, SQL, Edge Functions alebo identifikačných brán. Podrobnosti v HANDOVER.

**Stav bodu 2:** výber Didit a prevádzkové pravidlá schválené, dokumentácia doplnená v PR #223–226. Operátor následne vytvoril v Supabase PROD secret `DIDIT_LIVE_ENABLED` podľa pokynu na nastavenie `true`; screenshot potvrdil vytvorenie kľúča, nie jeho skrytú hodnotu ani fungujúci LIVE tok. Staršie záznamy o neexistujúcom kľúči sú historické. Konečné právne posúdenie DPIA a konkrétnych záruk prenosov nie je potvrdené; reálne biometrické spracúvanie až po uzavretí týchto podmienok. Dva existujúce účty ponechať, skutočné potvrdenie aktuálnych podmienok zaznamenať interne bez nového systému a bez prepisovania histórie. Reálny kontrolovaný test a verejné otvorenie ešte nepotvrdené. Tento stav má prednosť pred staršími poznámkami nižšie.

**Aktualizácia 2. 12. 2026 – bezpečnostný audit, bod 1:** Pri novej rezervácii sa databázovo vyžaduje platné overenie nájomcu aj prenajímateľa. Oprava nasadená a cielenými testami overená na TEST ([#219](https://github.com/EBBI-SK/rentulo/pull/219), 1312/1312 lokálnych testov) a PROD ([#220](https://github.com/EBBI-SK/rentulo/pull/220), 1132/1132). Cielená kontrola PROD: 0 verejných tabuliek bez RLS, 4/4 citlivých tabuliek a 8/8 Didit RPC bez kontrolovaných klientskych oprávnení, 5/5 cronov aktívnych a naposledy úspešných. Rozsah a hranice dôkazov v HANDOVER. PROD zostáva zatvorený a Didit LIVE spracúvanie vypnuté do právneho schválenia. Nasleduje bod 2 (GDPR a právne podmienky).

**Rentulo** je platforma na prenájom vecí medzi **súkromnými osobami v Českej republike** (V1). Prevádzkovateľ: **EBBI s. r. o.**, Slovensko. Registrácia nie je obmedzená len na českú štátnu príslušnosť, samotné prenájmy vo V1 však prebiehajú iba v ČR. Rozhranie podporuje **CZ (predvolené), SK, EN, DE a PL**. Podnikatelia/PRO a dopyty patria až do budúcej verzie.

## Stav projektu

- **TEST:** `https://rentulo.eu`, GitHub `main`, Vercel `rentulo`, samostatný Supabase TEST a Stripe TEST. TEST zostáva oddelený a neindexovaný.
- **PROD:** `https://rentulo.com`, GitHub `production`, Vercel `rentulo-prod`, samostatný Supabase PROD. Produkčná doména už technicky funguje; **oficiálne verejné spustenie je podmienené dokončením overovania a GDPR; cieľ po reálnom teste 2. 12. 2026**, nie je synonymom úspešného deployu. Pred spustením zostáva `noindex` a samostatné schválenie otvorenia/indexovania.
- **Nasadenie hodnotení 12. 11. 2026:** PR [#171](https://github.com/EBBI-SK/rentulo/pull/171) zlúčený do `production` (merge `44f7dbe`), PROD SQL migrácia a dve Edge Functions nasadené, verejná stránka bez testovacích recenzií vizuálne overená. Automatické testy pred PR: **931/931**, GitHub kontroly **3/3**. Reálny produkčný scenár pozvánky po vrátení ešte čaká na český test.
- **SEO 19A–19C:** nasadené do PROD 10. 11. 2026 (PR #157); **19D – sprístupnenie indexovania a Search Console** až pri schválenom štarte.
- **Zostáva pred štartom:** skutočný český end-to-end prenájom s platbou, PIN, vrátením a transferom; následné overenie pozvánky/hodnotenia; aktivácia a skúška produkčných SMS podľa osobitného rozhodnutia (plán deň pred štartom); finálny launch postup bez testovacích dát. Detailný zoznam a hranice overenia sú v HANDOVER.

## Overovanie totožnosti (stav 2. 12. 2026)

- TEST: PR #207–#213, posledný merge `f2e111a` pred právnym balíkom. Overenie Didit (doklad, plnoletosť, živostné a face-match kontroly, bezpečnostné signály) je jednorazová podmienka ponuky aj rezervácie. Stripe výplaty sú ďalšou podmienkou zverejnenia/aktivácie ponuky, nie prenájmu zo strany nájomcu. Koncept aj termín sa zachovajú.
- TEST-only brány a webhooky sú oddelené od PROD. Otestované používateľské upozornenia, návraty a zamietnutie pri nezhode mena. Úspešný celý tok a odblokovanie účtu ešte nie sú potvrdené.
- Finálne znenie V1.0: verejné texty a päť jazykov pripravené; evidencia právnych dokumentov V1.0 sa nemení. TEST implementuje samostatný súhlas, ručnú alternatívu a obsluhovaný výmaz. Didit Basic KYC V1 Live publikovaný 2. 12.; región EÚ (Írsko), retencia jeden mesiac, výmaz šablóny spolu s reláciou, DPA podpísaná a archivovaná. Produkčné secrets a webhook pripravené, nie funkčne overené. Obsluha EBBI určená. **ČAKÁ:** funkčné dokončenie ručnej kontroly a výmazu, schválenie LIA/DPIA a právnych textov pred reálnym spracovaním, samostatný PROD release a kontrolovaný test. Neotvárať PROD iba na základe tejto dokumentácie.

## Základné pravidlá V1

| Oblasť | Platné pravidlo |
| --- | --- |
| Ponuka | Minimálna cena **100 CZK za deň**; aspoň jedna fotografia pri aktívnej ponuke. |
| Poplatok Rentulo | **10 %** z ceny rezervácie, najmenej **70 CZK za rezerváciu**; odpočítava sa z podielu prenajímateľa. Historické sumy sa spätne nemenia. |
| Rezervácia | Žiadosť → schválenie → Stripe platba → PIN/prevzatie → potvrdené vrátenie. Existujú tiež expirácie, storná, `no_show` a výnimky. |
| Lehoty | Majiteľ má na rozhodnutie najviac 24 h (najneskôr pred prevzatím). Po neskorom schválení má nájomca na platbu najviac 30 minút, nikdy nie po čase prevzatia. |
| Bežné storno | Pri nových rezerváciách podľa podmienok V1.0 **viac než 24 h pred dohodnutým prevzatím**, aj pri zaplatenej rezervácii; refund podľa roly a skutočných nevratných Stripe nákladov. |
| PIN | Šesťmiestny, jednorazový; použiteľný od **2 h pred prevzatím** do času dohodnutého vrátenia; tri nesprávne pokusy → 15 minút blokácie. |
| Výplata majiteľovi | **Po majiteľom potvrdenom skutočnom vrátení**, nie pri zadaní PIN. Pri zaplatenom `no_show` automatické finančné vysporiadanie až po skončení dohodnutého obdobia. |
| Mena a platby | **CZK**; Stripe Checkout + Connect (separate charges & transfers), retry pri dočasnom zlyhaní. |
| Zakázané ponuky | Dopravné prostriedky (autá, motocykle, bicykle, kolobežky, lode, prívesy a pod.) a ďalšie protiprávne/nebezpečné veci. |

Rozhodujúce právne znenie je účinná verzia Obchodných podmienok, nie tento stručný technický súhrn. Pôvodné znenie V1.0 s uvedenou účinnosťou 1. 12. 2026 zostáva v Git histórii. Finálne predspúšťacie znenie V1.0 v tomto balíku je návrhom pre TEST s plánovanou účinnosťou 2. 12. 2026 (potvrdiť podľa skutočného spustenia) a blokátormi LIVE uvedenými v HANDOVER. Rozlišovať znenia podľa presného dátumu, commitu nasadenia a skutočného potvrdenia používateľa; nezamieňať staré potvrdenie s prijatím nového znenia. Práva z rezervácií vytvorených podľa starších podmienok sa posudzujú podľa vtedajších pravidiel.

## Funkcie

- Ponuky a vyhľadávanie podľa kategórie, mesta, dátumu, ceny a približnej polohy; verejné referencie `N-000001…`, `R-000001…`.
- Schvaľovanie, Stripe platby/refundy, kontakty odomknuté po platbe, PIN, predĺženia, potvrdenie vrátenia, `no_show`, história a obojstranné hodnotenia účastníkov.
- Bezpečnostné a prevádzkové mechanizmy: RLS, chránené RPC/Edge Functions, audit, moderovanie incidentov, správa deaktivácie účtu, notifikačný outbox, retry a crony.
- **Hodnotenia samotného Rentula** (`zkusenosti.html`): po potvrdenom prenájme; jedno upraviteľné hodnotenie na účet, pred zverejnením vecná moderácia, skrátené meno. Nová e-mailová pozvánka najskôr 24 h po prvom kvalifikovanom vrátení od aktivácie; **bez SMS**. Verejný kompaktný pás na homepage sa zobrazí až pri skutočných publikovaných hodnoteniach s textom.
- Viacjazyčné SEO metadata, `canonical`, JSON-LD, dynamická sitemap, stránky kategórií/miest a SSR prvých verejných výsledkov pre nefiltrované zobrazenie. PROD `noindex` sa do launch kroku 19D nemení.

## Technológie a priečinky

- **Frontend:** statické HTML/CSS/JavaScript, bez SPA frameworku.
- **Backend:** Supabase Auth, PostgreSQL, RLS, RPC, Storage a Edge Functions; Vercel hosting a serverless SEO API.
- **Integrácie:** Stripe, Didit (TEST Sandbox; LIVE workflow publikovaný, integrácia PROD zatiaľ blokovaná), Resend, BulkGate (produkčné SMS zatiaľ neaktivovať), Geoapify EU, OpenStreetMap, cron-job.org.
- `api/` – SEO stránky, SSR výsledkov a sitemap; `css/`, `js/` – UI, lokalizácie a klient.
- `scripts/build-site.mjs` – oddelený TEST/PROD build; `scripts/seo-pages.json` – SEO katalóg.
- `supabase/migrations/` – historické/TEST migračné zdroje; **na PROD nič nespúšťať automaticky**.
- `supabase/prod-release-*/` – samostatné, výslovne schvaľované produkčné balíky SQL.
- `supabase/functions/` – serverové funkcie; `tests/` – automatické testy.
- `docs/` – špecializované runbooky; `HANDOVER.md` – aktuálna prevádzková príručka.

## Lokálne príkazy

```powershell
npm ci
npm test
npm run build
```

- `npm test` spúšťa kontrolné testy Node.js. Posledný doložený kompletný beh pri produkčnom balíku hodnotení **12. 11. 2026: 931/931, fail 0**; aktuálny výsledok sa vždy viaže na konkrétny commit.
- `npm run build` štandardne generuje **TEST** do `dist/`. **Nie je dôkazom funkčnosti PROD**.
- Produkčný build vyžaduje `RENTULO_DEPLOY_TARGET=prod`, `RENTULO_SUPABASE_URL` a `RENTULO_SUPABASE_PUBLISHABLE_KEY` z výslovne schváleného produkčného prostredia. Tajné hodnoty sa nikdy nedávajú do Gitu ani do chatu.
- Build **neaplikuje SQL migrácie ani nenasadzuje Edge Functions**. Na to existujú samostatné schválené release kroky.

## Zásady zmeny a nasadenia

**Jedna vec naraz:** návrh → súhlas → ZIP **iba zmenených súborov** → pracovná vetva → lokálna kontrola → commit/push → PR → CI → merge → kontrola správneho prostredia. TEST a PROD sú samostatné vetvy aj databázy; celý `main` sa kvôli jednej funkcii **nemerguje** do `production`. Produkčné SQL, Edge Functions, platby, DNS a indexovanie iba s konkrétnym schválením. Neopakovať už overené kontroly bez dôvodu.

## Ďalšie dôležité dokumenty

- [HANDOVER.md](HANDOVER.md) – **aktuálny stav s doplnením k 2. 12. 2026**, čo je hotové, čo ostáva, presné prevádzkové pravidlá a dôkazy.
- [Nasadenie hodnotení do PROD](docs/PLATFORM_REVIEWS_V1_PROD.md) – pôvodný release runbook; kroky „pred nasadením“ sú už **historicky vykonané** 12. 11. 2026.
- [SEO 19A–19C PROD](docs/SEO_19_PROD_RELEASE_20261110.md) – zdrojový release plán; 19D je samostatný launch krok.
- [POHODA provízie](docs/POHODA_PROVIZIE_TEST.md) – metodika exportu a výnimky, najmä ECB a potvrdené vrátenie.

**Dôležité:** technické nasadenie ≠ potvrdený reálny prenájom ≠ oficiálne verejné spustenie. Stav jednotlivých oblastí je rozlíšený v HANDOVER.

**Overovanie a ochrana údajov – balík TEST pripravený 1. 12. 2026:** Samostatný biometrický súhlas, bezplatná nebiometrická alternatíva, odvolanie a výmaz cez existujúci GDPR register. Nasadenie: `docs/sql/didit_identity_privacy_TEST.sql` + `create-didit-session`. Prevádzkový postup: `docs/BOD02_ETAPA1_GDPR_DSA_BEZPECNOST_TEST.md`. Stav právneho posúdenia: `docs/BOD02_ETAPA3_DODAVATELIA_DPA_DPIA_TEST.md`. Dňa 2. 12. potvrdené LIVE nastavenia, podpis DPA a obsluha. Samostatný PROD release a funkčné/právne potvrdenia ešte čakajú; nepoužiť TEST nastavenie v PROD.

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
