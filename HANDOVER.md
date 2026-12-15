# Rentulo – HANDOVER

## 15. 12. 2026 – Oprava šiestich oblastí z následného auditu webu

Tento zdrojový balík dopĺňa prvé dnešné vydanie. Rozsah tvoria uvedené webové chyby, príslušné regresné testy a existujúca dokumentácia. Predchádzajúca sekcia nižšie opisuje staršie nasadenie a jeho vtedajšie výsledky.

### Opravené správanie

| Oblasť | Oprava a zachované správanie |
| --- | --- |
| Zmena identity | `navigation.js` pri skutočnom prepnutí účtu skryje starý obsah a obnoví stránku. Odhlásenie v inom tabe vráti používateľa na úvod. `auth-guard.js` zneplatní predchádzajúce overenie vrátane rozbehnutej odpovede. Obnovenie tokenu rovnakého účtu nespúšťa obnovu stránky. Prihlásenie, registrácia a obnova hesla zachovávajú vlastné cieľové presmerovanie. |
| Čakanie na autentifikáciu | Stav načítavania po 1 s, konečný časový limit overenia 10 s, chyba a tlačidlo opakovania v CZ/SK/EN/DE/PL. Ide o malý blok v existujúcej inicializačnej bráne. Obsah a súkromné formuláre sa pri chybe neodkryjú; neskorá odpoveď po limite sa ignoruje. Opakovanie zachová URL. Verejný režim bez JavaScriptu zostáva zachovaný. |
| Ponuky | `nabidnout.html` a `edit-nabidka.html` spolu s existujúcimi skriptmi sprístupnia formulár až po dokončení prípravy. Pridanie pripojí foto/submit obsluhy pred sieťovými odpoveďami. Úprava čaká aj na vlastníctvo a zámky ceny. Chyba rezervácií nie je považovaná za potvrdenie, že zámok neexistuje. Opakovaná inicializácia nemení už rozpracovaný formulár. |
| Rezervácie | Rovnaký vygenerovaný obsah počas overovania Stripe ponechá DOM bez výmeny. Pri skutočnej zmene sa obnovia existujúce otvorené detaily, platný dátum predĺženia, focus a scroll. Akcia odstránená novým serverovým stavom sa neobnoví. Background retry neprepína na načítavací blok, chyba zachová posledný obsah a nemôže potvrdiť platbu zo starých dát. Zvýraznenie odkazu z e-mailu zostane, bez opakovaného posúvania. |
| Výsledky | Kontrola dostupnosti zachová výšku aj karty; do dokončenia sú neaktuálne odkazy dočasne neprístupné (`inert`, `aria-busy`). Poradie požiadaviek zabraňuje prepísaniu nového filtra starou odpoveďou. Karty sa aktualizujú podľa identity a obsahu, zmena samotného termínu zmení odkaz bez novej fotografie. Existujúci zhodný SEO náhľad ostáva zachovaný. |
| Úvod a mapa | Zmena jazyka upraví text existujúcich popupov a náhľadov bez vymazania markerov a vycentrovania mapy. Úvod používa rovnaký `rentuloInitialPage` kontrakt ako výsledky/detail/formuláre. Bežné rýchle načítanie pripraví mapu aj hodnotenia pred odhalením. Pomalý fallback vyhradí priestor v existujúcich sekciách, aby neskoré dáta neposúvali obsah. Pri prázdnej/chybovej pomalej odpovedi môže vyhradené prázdne miesto zostať do ďalšej navigácie. |

### Overenie a hranice

- Nové runtime regresie vykonávajú aktuálne aplikačné skripty s riadenými odpoveďami: oneskorenie, zlyhanie, retry, zmena identity, staršia odpoveď po novšej, zachovanie DOM uzlov a používateľovho stavu. Nejde iba o hľadanie reťazcov v zdrojovom kóde.
- Testy pokrývajú `tests/auth-guard-navigation.test.js`, `tests/offer-form-readiness.test.js`, `tests/reservation-render-stability.test.js`, `tests/home-initial-render.test.js` a existujúce testy výsledkov, mapy, dátumov a SEO. Celá lokálna sada tejto verzie: **1440/1440 PASS, 0 fail, 0 skipped** (TEST). TEST build `node scripts/build-site.mjs` prešiel. Nové regresie sa pridali k pôvodnej sade; samotná dokumentačná úprava aplikačný výsledok nemení.
- Automatické runtime testy nepotvrdzujú živý prihlásený používateľský scenár ani skutočné vizuálne meranie na iPhone. Tie sa zaznamenajú až po priamom vykonaní. HTTP odpoveď chránenej HTML stránky sama nepotvrdzuje prístup k súkromným dátam.
- Pri najbližšom bežnom pridávaní ponúk sledovať zachovanie textu a fotografií, otvorenie uloženého detailu, výsledky s termínom a zmenu jazyka/mapy. Nevytvárať ďalšie účty či rezervácie iba kvôli zopakovaniu už overených finančných scenárov.

### Oddelenie prostredí a pokračovanie

- TEST vychádza z `main` `112ef72258eccc303bb2fe1ad8f58ae4e28e9a4e`, PROD z `production` `8861fe846576d8a6c2d772e4d54e2bb4122f8372`. Prenášajú sa iba opravené súbory a testy, nie celá vetva TEST. Produkčná podmienka OP 1.1 aj pevná verzia Supabase CDN zostávajú zachované.
- Toto vydanie nemení SQL, migrácie, Edge Functions, Stripe výpočty, servisný poplatok, právne znenie ani natívnu mobilnú aplikáciu. Neopakuje sa žiadne SQL z historických sekcií.
- Nasadenie prechádza pracovnou vetvou, PR, CI a kontrolou Vercel pre príslušný commit. Stav READY sa uzná až po priradení správnej domény ku konkrétnemu nasadeniu. Lokálny predvolený build overuje TEST; produkčné prostredie overuje skutočný Vercel PROD build.
- Po zlúčení synchronizovať používateľov VS Code cez `git pull --ff-only` na správnej vetve. Nepoužiť `reset --hard`, `git clean` ani mazať/aplikovať stashe. Lokálny `mobile/`, `mobile-app` a existujúce mobilné zálohy ostávajú oddelené.

## 15. 12. 2026 – Prvé vykreslenie webu, notifikácie, jazyk, výsledky a detail (TEST/PROD)

**Stav:** cielený webový balík je nasadený na oboch prostrediach. Posledné aplikačné commity (pred dokumentačnou aktualizáciou): TEST `main` `cade89085d9f175ccd2c563afef07dfd5b84d175`, PROD `production` `bcf28dea6fc90a6728ae0747840324ec6a45eb95`. Vercel potvrdil READY a správne priradenie rentulo.eu a rentulo.com. Staršie záznamy o commitoch a stave release nižšie sú historické. Produkčný release servisného poplatku, protokolov a OP 1.1 z 13. 12. (PR #249) zostáva zachovaný.

### Princíp a rozsah zmien

- Problém: pri štarte webu sa mohol krátko zobraziť nesprávny stav navigácie, pôvodný jazyk alebo dočasný náhľad výsledkov/detailu, po ktorom nasledovalo viditeľné prekreslenie.
- Na 18 existujúcich webových HTML stránkach je inicializačná brána `data-auth-pending` a pravidlo `body[data-auth-pending] { visibility: hidden; }` v existujúcom spoločnom CSS. `js/navigation.js` počká na overenie používateľa a `window.rentuloInitialLanguageReady`; až po inicializácii pripraví navigáciu a odstráni atribút. Zmena identity počas inicializácie sa nesmie prejaviť zobrazením predchádzajúceho účtu. Nejde o novú autentifikáciu ani o bezpečnostnú hranicu: chránené stránky, serverové oprávnenia, RLS a existujúce kontroly zostávajú rozhodujúce. Verejné stránky ostávajú prístupné aj neprihlásenému návštevníkovi.
- Počty notifikácií sa aktualizujú v existujúcich prvkoch navigácie bez opätovného vytvárania celého menu; zachováva sa otvorené menu a focus. Odpoveď pre predchádzajúcu identitu sa nesmie použiť pre nový účet.
- `scripts/i18n-runtime.js` poskytuje ukončenie inicializácie jazyka s ohraničeným fallbackom; prvé zobrazenie čaká na zvolený jazyk. Päť existujúcich jazykov ostáva zachovaných. Neskoršia zmena jazyka zostáva funkčná.
- `js/results-page.js` a `js/detail-page.js` používajú `window.rentuloInitialPage` na koordináciu prvého obsahu s existujúcou bránou. Zachováva sa serverový SEO náhľad a načítavanie obrázkov počas prípravy finálneho obsahu. Po inicializácii autentifikácie a jazyka čaká navigácia na prvý obsah alebo najviac ďalšie dve sekundy, potom zobrazí lokalizovaný stav načítavania. Nie je to dvojsekundový limit celého sieťového načítania. Chyba a chýbajúca ponuka majú vlastné existujúce stavy. Doplnkové hodnotenia majiteľov neblokujú prvé výsledky. Nevytvárať druhý prekryvný inicializačný mechanizmus ani ďalšiu navigáciu.
- Posledné dva PR menia iba `js/navigation.js`, `js/results-page.js`, `js/detail-page.js` a tri súvisiace testy (`tests/auth-guard-navigation.test.js`, `tests/seo-results-performance.test.mjs`, `tests/seo-offer-page.test.js`). Celá dnešná etapa nemenila databázu, migrácie, Edge Functions, Stripe, právne texty ani mobilnú aplikáciu. Mobilnú vetvu a jej rozpracované zálohy ponechať oddelene. TEST a PROD nezlučovať celé navzájom.

### Dôkazy nasadenia a regresných testov

| Prostredie a rozsah | PR / aplikačný merge | Lokálne testy |
| --- | --- | --- |
| TEST – autentifikácia a prvé vykreslenie | #251 / `88cebb6` | 1382/1382 PASS |
| TEST – notifikácie bez prekresľovania menu | #252 / `970995e` | 1383/1383 PASS |
| TEST – inicializácia jazyka | #253 / `0381989` | 1392/1392 PASS |
| PROD – prenos predošlých troch opráv | #254 / `12c7d81` | 1270/1270 PASS |
| TEST – výsledky a detail | #255 / `cade890` | 1404/1404 PASS |
| PROD – výsledky a detail | #256 / `bcf28de` | 1282/1282 PASS |

- GitHub CI a obe Vercel Preview kontroly na uvedených PR úspešné. Lokálny TEST build úspešný; finálne produkčné nasadenie overené na Verceli so správnym cieľom `production` (nie lokálnym predvoleným TEST buildom).
- TEST deployment `dpl_3Q4SpcNsnQ5E2d3EJBX6NUuYekzY`, alias rentulo.eu, READY. PROD deployment `dpl_BaYpVwEd8oR22s4w69raEZ1ce6Bo`, alias rentulo.com, READY. Pri poslednej kontrole boli tri nasadené JS súbory na každom prostredí obsahovo zhodné s príslušnými GitHub verziami.
- Pred poslednou opravou bolo technicky overených 18 HTML stránok. Po poslednom nasadení HTTP 200 na TEST pre `vysledky.html`, `detail.html` a filtrované výsledky; na PROD pre `/`, `vysledky.html`, `detail.html`, filtrované výsledky, `moje-rezervace.html`, `nastaveni.html`. Prítomnosť brány a načítanie správnych skriptov potvrdené v kontrolovanom rozsahu. HTTP 200 na chránenej HTML stránke nie je dôkaz prístupu k súkromným dátam ani vizuálny end-to-end test.
- Operátor pred poslednou opravou potvrdil zobrazenie TEST webu po prihlásení a odhlásení. Vizuálne správanie finálnej verzie v živej prihlásenej relácii PROD a pri reálne spomalenom pripojení zatiaľ nebolo priamo potvrdené. Neoznačovať ho za úspešne vykonaný E2E test. Pri najbližšom bežnom používaní cielene sledovať iba prvé zobrazenie výsledkov a detailu, zachovanie jazyka, notifikácie a prepínanie účtu; nevytvárať nové PROD účty ani rezervácie len kvôli tomu. TEST ochranu Vercel nevypínať.

### Dokončenie pracovného postupu

- Aktualizovať existujúce `README.md` a `HANDOVER.md` na oboch vetvách samostatne. Dokumentačný commit bez aplikačných zmien nemení vyššie uvedené výsledky aplikačného release. Po jeho zlúčení synchronizovať lokálne `main` a `production` cez `git pull --ff-only`, ukončiť na `main`. Odstrániť len bezpečne zlúčené lokálne pracovné vetvy po kontrole ich predkov voči správnemu cieľu. Nepoužiť `git clean`, `git reset --hard` ani automatické mazanie či aplikovanie stashov.
- Priečinok `mobile/`, vetva `mobile-app`, záloha na `fix/web-auth-render-test` a ostatné uložené stashe zostávajú mimo tejto etapy. Nezamieňať web na mobilnom prehliadači s natívnou mobilnou aplikáciou. Žiadne dodatočné SQL ani opakovanie úspešných prenájmov.

## 13. 12. 2026 – Body 9–10: nový servisný poplatok a protokoly, TEST

**Stav:** praktický test R-000056 uzavretý na rozhodnutie operátora; ďalší celý prenájom sa neopakuje. TEST `rentulo.eu` / `main` `887f384a21d1035f2089a305f479d1de16c07062`, Vercel READY, záverečné lokálne testy **1362/1362, fail 0**. PROD `rentulo.com` / `production` `14e5ef152492f9cadf49a2ab7d03c706afff7dd1` READY, týmto balíkom nezmenený. PR #242 (nový model a protokol), následné opravy platobného potvrdenia a oddelenie protokolov, PR #244 (POHODA texty). Dôkazy vychádzajú z GitHub/Vercel kontrol, operátorových SQL výsledkov, Stripe Sandbox a praktických kontrol UI/e-mailov z 13. 12. Tento záznam má prednosť v rozsahu dnešných zmien pred staršími sekciami; ostatné historické míľniky nie sú novým auditom celého projektu.

### Pravidlá nového modelu a zachovanie histórie

- TEST: `fee_payer = renter` pre nové rezervácie, cena prenájmu je celý príjem prenajímateľa; servisný poplatok nájomcu je 10 % z ceny prenájmu, minimálne 70 CZK na rezerváciu. Pri predĺžení sa prepočíta poplatok z celkovej ceny prenájmu a doplatí iba rozdiel oproti už účtovaným poplatkom. Pôvodný model (`fee_payer = owner`) a jeho uložené sumy sa nemenia ani pri predĺžení. PROD zatiaľ používa pôvodný model.
- Pred zmenou právneho textu archivované pôvodné podmienky 1.0 v `docs/legal/terms-1.0.json`. TEST podmienky 1.1, Privacy 1.0 nezmenená, registračný trigger kontroluje verziu. Kontrola: terms_1_1_active=true, privacy_1_0_present=true, signup_trigger_active=true, pôvodná akceptácia 1 zachovaná. To nepreukazuje prijatie 1.1 existujúcim používateľom; neprepisovať historické súhlasy. Dátum účinnosti pre PROD a spôsob oznámenia/evidencie akceptácie existujúcich účtov musia byť potvrdené pred produkčným prechodom.
- Dobrovoľný protokol sa generuje lokálne na tlač/PDF; nezavádza nový serverový archív, podpisovanie na diaľku ani zmenu PIN. Pred odovzdaním je k dispozícii odovzdávací protokol; po odovzdaní protokol o vrátení s aktuálnym termínom a sumami po zaplatenom predĺžení. Už podpísané odovzdanie sa neopakuje. Rozhodujúce systémové udalosti sú PIN + potvrdenie odovzdania a potvrdenie vrátenia.

### TEST databáza a Edge Function – vykonané, neopakovať

- Projekt `vspposovhdgvbeukoivh`. `docs/sql/20261213_renter_fee_TEST.sql` aplikovaný úspešne po oprave porovnania CRLF/LF kontrolných odtlačkov (commit `86b9a04`); `..._TEST_VERIFY.sql` potvrdil `fee_payer` v troch funkciách a pri kontrole pred prvou novou rezerváciou 13 pôvodných rezervácií, 0 nových, 0 neplatných rezervácií, 0 neplatných predĺžení. `docs/sql/20261213_terms_1_1_TEST.sql` aplikovaný po obdobnej oprave kontrolného odtlačku (commit `e24415a`). Guardy zostali zachované.
- `send-reservation-email` nasadená do TEST. `docs/sql/20261213_paid_renter_email_TEST.sql` upravuje frontu pri prechode na `paid`: e-mail aj nájomcovi, bez zmeny opt-in SMS prenajímateľa. Aplikovaný v TEST; jednorazová náprava `docs/sql/20261213_paid_renter_email_TEST_R000056.sql` doplnila chýbajúci e-mail pre konkrétnu rezerváciu (commit `ae12b97`), jeho doručenie potvrdené. Tento jednorazový TEST skript neprenášať do PROD. Pri najbližšej novej platbe cielene overiť automatické doručenie obom stranám; dnešná náprava sama osebe nedokazuje nový automatický tok.
- TEST SQL sú už vykonané; znovu ich nespúšťať. Pre PROD pripraviť samostatné SQL so správnym guardom a kontrolou aktuálnych definícií, koordinovaný web/DB/Edge release a kontrolu po nasadení. Nikdy nezameniť TEST a PROD referencie alebo secrets.

### Praktický dôkaz – rezervácia R-000056, Stripe Sandbox

| Kontrola | Výsledok 13. 12. 2026 |
| --- | --- |
| Pôvodný prenájom (3 dni po 150 CZK) | 450 CZK + 70 CZK poplatok = 520 CZK; schválené, zaplatené |
| Odovzdanie | PIN overený, potvrdenie majiteľa; `picked_up`; bez predčasného transferu |
| Predĺženie o 1 deň do 17. 12. 2026 15:00 | 150 CZK doplatok, 0 CZK ďalší poplatok; potvrdený termín a súčet v UI |
| Konečný stav | `returned`, potvrdenie 13. 12. 2026 12:23:25 UTC; celkovo zaplatených 670 CZK |
| Stripe Connect | Pôvodných 450 CZK a doplatok 150 CZK: oba `succeeded`, rovnaký cieľový účet, overené priamo v Sandbox. Retry cron aktívny, beh 12:25 UTC úspešný. Celkom 600 CZK, nie bankový payout. |
| Komunikácia | Žiadosť, schválenie, platba, prevzatie, žiadosť/schválenie/platba predĺženia a vrátenie doručené príslušným stranám; pôvodná platba nájomcovi doplnená jednorazovo, pozri vyššie. |
| Protokoly a história | Tlačový tok, aktualizácia údajov po predĺžení, samostatný protokol o vrátení, suma a stav prevodu v histórii overené. |
| Hodnotenia účastníkov | Dve hodnotenia po 5 hviezdičiek, uložené a zobrazené; formulár nahradený uloženým hodnotením. Nezamieňať s osobitným hodnotením platformy Rentulo. |
| POHODA | Export R-000056: 1 XML ostatná pohľadávka RP-000056, 2 kontrolné riadky CSV. Nájomca je účtovný partner; 70 CZK, 2,86 EUR, kurz ECB 11. 12. 2026 24,495 CZK/EUR, dátum dokladu 13. 12. 2026. Predĺženie s nulovým poplatkom nevytvorilo ďalší doklad. |

- POHODA úprava PR #244 / commit `986b417`, merge `887f384`: oba XML popisy pre nový model „Servisný poplatok Rentulo“, pôvodné popisy pre historické provízie nezmenené, predkontácia `Provizie Rentulo` (MD 315100 / DAL 602100) a formát/výpočty nezmenené. Export opätovne úspešne vygenerovaný a texty XML skontrolované. Chýbajúce údaje o externých Stripe poplatkoch nie sú nahradené nulou; zostáva štandardná kontrola účtovníčkou. Žiadny import do ostrej POHODY, žiadny skutočný bankový payout (Sandbox).

### Nasledujúci krok – pripraviť samostatný PROD release

1. Porovnať `main` s `production`, vybrať iba schválené zmeny nového modelu, protokolov, právnych textov, notifikácií a účtovného exportu. Nezlučovať celý `main` do `production`; vetvy majú odlišnú históriu. Zachovať všetky PROD-specific guardy a existujúce finančné/právne záznamy.
2. Pred prechodom potvrdiť účinnosť 1.1, oznámenie a evidenciu prijatia existujúcimi používateľmi, kompatibilitu checkoutu, databázy a webu počas nasadenia; vykonať iba schválené kroky v správnom PROD projekte, s bezpečným plánom obnovy a cieleným overením. TEST dáta, jednorazový backfill R-000056 ani lokálne `mobile/` neprenášať. Neopakovanie celého TEST prenájmu nemení tieto release podmienky.
3. Po samostatnom schválení a nasadení na rentulo.com overiť nové pravidlá a zachovanie starých rezervácií. Následne zosúladiť mobilnú aplikáciu; Rentulo Office a ostrý účtovný import vyhodnotiť oddelene podľa ich skutočného stavu. Táto dokumentácia sama nenasadzuje web, databázu ani Edge Functions.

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
- **Cena:** najmenej **100 CZK/deň** za ponuku, ceny a Stripe toky v **CZK**. Poplatok **10 % z ceny prenájmu, minimálne 70 CZK za rezerváciu**. TEST od 13. 12.: pri nových rezerváciách platí nájomca nad rámec ceny prenájmu; PROD zatiaľ pôvodná provízia z podielu prenajímateľa. Pri predĺžení sa zachová model pôvodnej rezervácie a minimum sa neuplatní druhý raz. Historické sumy sa nemenia.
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
- **Pôvodné právne dokumenty V1.0** (*Obchodné podmienky* a *Ochrana osobných údajov*; TEST od 13. 12. podmienky 1.1, pozri aktuálny záznam vyššie) v CZ/SK/EN/DE/PL, **účinnosť od 1. 12. 2026**. Nasadené na TEST aj PROD, prijatie terms/privacy sa verziuje v databáze. Finálna právna kontrola pre základný balík bola vykonaná v novembri. Osobitný právny aspekt publikovania recenzií platformy (skrátené meno a moderovanie) je uvedený ako upozornenie v review runbooku; nepredstierať automatickú novú právnu revíziu.
- **GDPR/DSA:** RLS, evidencie súhlasov, bezpečné procesy na deaktiváciu účtu, moderovanie podnetov/incidentov, retencia, právne pozastavenie. Časť citlivých retenčných/mazacích brán má samostatné schvaľovacie pravidlá; bez osobitného rozhodnutia ich neaktivovať.
- **Dodávatelia:** Supabase, Vercel, Stripe, Resend, BulkGate, Geoapify EU, OpenStreetMap a statické pomocné služby podľa účinných GDPR informácií. Externá dokumentácia DPA/dátových regiónov a posúdenia sa riadi samostatnými dôkazmi; nevytvárať nové otvorené body len na základe zastaraného októbrového textu.
- **Daňové postavenie:** slovenská spoločnosť, aktuálne neplatiteľ všeobecnej DPH, registrácia §7a; priebežné daňové/OSS/DAC7 otázky podľa účtovníčky a právnych podkladov. Samotný tento dokument nie je daňové stanovisko.

## 9. POHODA – účtovný export provízií a servisných poplatkov

- Technická príprava XML/CSV pre **Ostatnú pohľadávku**, predkontácia **`Provizie Rentulo` (MD 315100 / DAL 602100)**, cena a provízia v CZK, kontrolný prepočet EUR; exportér: `scripts/export-pohoda-commissions.mjs`, pomocné skripty `scripts/pohoda-commissions.mjs`, zdrojové SQL v `docs/sql/`.
- **Dátum dodania pri riadnom `returned`:** dátum dôveryhodného potvrdenia vrátenia `reservations.gdpr_finalized_at` podľa `Europe/Prague`, nie dátum Stripe transferu. Pre CZK/EUR kurz zvoliť **posledný referenčný kurz ECB zverejnený striktne pred dňom dodania**; víkendy/sviatky = posledný dostupný predchádzajúci kurz.
- Pôvodná kladná provízia a kladná provízia za predĺženie sa evidujú samostatne; nulová dodatočná provízia nevytvára doklad. Neisté refundy, poplatky Stripe za extension, `no_show`, nesúlad dátumu alebo spory sú **manual-review blokátory exportu**, nie dôvod dopĺňať vymyslené údaje.
- **Stav:** technické riešenie a TEST/PROD podklady pripravené; nový model s nájomcom ako partnerom a novým popisom dokladu prakticky overený v TEST 13. 12. (R-000056). **Reálny import do POHODY a potvrdenie účtovníčkou na živých transakciách zatiaľ ČAKÁ**. Žiadne automatické účtovné exporty s produkčnými údajmi do verejného repozitára.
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
