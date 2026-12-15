# Rentulo

## 15. 12. 2026 – Opravy po druhej kontrole vykresľovania

Táto verzia opravuje všetkých šesť oblastí z následného auditu webu:

- Skutočná zmena účtu okamžite skryje obsah predchádzajúceho používateľa a znovu overí stránku; bežné obnovenie tokenu rovnakého používateľa ju neprekresľuje.
- Pri pomalom overovaní prihlásenia sa po sekunde zobrazí preložený stav načítavania. Po desiatich sekundách neúspešného overovania sa zobrazí chyba s opakovaním; oneskorená odpoveď neodkryje obsah.
- Pridanie a úprava ponuky sprístupnia formulár až po príprave údajov a ovládania. Pomalá odpoveď neprepíše rozpracovaný text, opakovaný pokus neduplikuje obsluhu a fotografia má obsluhu pripojenú včas.
- Overovanie návratu zo Stripe a platby predĺženia zachová nezmenený zoznam rezervácií. Pri skutočnej zmene sa obnoví otvorený detail, platné rozpracované hodnoty, focus a pozícia; neúspešná odpoveď nepotvrdí platbu.
- Vyhľadávanie s dátumom ponechá karty na mieste počas kontroly dostupnosti; do jej dokončenia sú staré akcie neprístupné. Rovnaké výsledky nevytvárajú nové karty a zastaraná odpoveď neprepíše novší filter.
- Prepnutie jazyka na úvode zachová mapu, priblíženie, otvorený popup aj existujúce náhľady. Prvé načítanie koordinuje mapu a hodnotenia; pri pomalej odpovedi sa vyhradí miesto v existujúcich sekciách.

Lokálne overenie tejto verzie: **1318/1318 testov PASS** na PROD; spoločné TEST zostavenie úspešné. Živý prihlásený scenár a iPhone nie sú týmto automatickým výsledkom potvrdené.

Rozsah je web HTML/CSS/JS a jeho regresné testy. Konkrétne dôkazy, hranice overenia a odlišnosti prostredí sú v [HANDOVER.md](HANDOVER.md). Staršie záznamy nižšie dokumentujú predošlé vydania.

## 15. 12. 2026 – Stabilné prvé vykreslenie webu: TEST aj PROD nasadené

- Web sa pri prvom načítaní zobrazí až po vyhodnotení prihlásenia a inicializácii zvoleného jazyka (CZ/SK/EN/DE/PL). Vyhľadávanie a detail ponuky čakajú aj na prvé použiteľné dáta; pri pomalej odpovedi sa zobrazí lokalizovaný stav načítavania. Aktualizácia počtu notifikácií už neprekresľuje celé menu.
- TEST `main`: PR #251, #252, #253, #255; posledný aplikačný merge `cade890`, **1404/1404** lokálnych testov PASS, TEST build a CI úspešné, rentulo.eu READY. PROD `production`: PR #254 a #256; posledný aplikačný merge `bcf28de`, **1282/1282** lokálnych testov PASS, CI a Vercel PROD úspešné, rentulo.com READY.
- Zachované existujúce HTML/CSS/JS, SEO serverové náhľady a oddelenie prostredí. Bez zmien SQL, Edge Functions, platieb, pravidiel prenájmu alebo mobilnej aplikácie. Žiadne nové produkčné účty ani rezervácie. Overené nasadené skripty a HTTP dostupnosť; vizuálna kontrola poslednej verzie v živej prihlásenej relácii PROD zatiaľ nie je potvrdená.
- Podrobnosti, hranice overenia a postup pre ďalšie úpravy sú v [HANDOVER.md](HANDOVER.md). Dátumy a commity nižšie označujú staršie míľniky, nie aktuálny stav nasadenia. Produkčný servisný poplatok, protokoly a OP 1.1 už boli nasadené 13. 12. v PR #249; dnešná oprava ich nemení.

## 13. 12. 2026 – Servisný poplatok nájomcu, protokoly a OP 1.1 – nasadené do PROD

- **PROD:** [PR #249](https://github.com/EBBI-SK/rentulo/pull/249), merge `9930614f1bf5a67daea6c179796a2ef3a46bda61`, rentulo.com READY. SQL úspešne uložený a `send-reservation-email` nasadená do PROD. **SQL APPLIED / DO NOT RERUN.**
- Nájomca pri nových rezerváciách platí servisný poplatok 10 %, najmenej 70 CZK za rezerváciu; majiteľ dostáva celú cenu prenájmu. Predĺženie dopláca iba rozdiel servisného poplatku. Historické rezervácie sa nemenia.
- OP 1.1 s účinnosťou od 13. 12. 2026; Privacy 1.0 zostáva nezmenená. Existujúci používatelia prijímajú podmienky v okne po prihlásení, noví pri registrácii. Akceptácia je evidovaná v DB.
- TEST `b8c9eac` READY; praktický prenájom R-000056 a akceptácia OP overené. PROD lokálne 1250/1250, po doplnení dátumu cielené 17/17; CI a oba Vercel checky úspešné. Žiadny prenos TEST údajov ani mobilnej aplikácie.
- Praktické potvrdenie zobrazenia a prijatia OP na rentulo.com vykonajú existujúci používatelia v ČR. Nový reálny prenájom, výplata, doručenie e-mailov, import do ostrej POHODY a prípadné samostatné oznámenie zmeny e-mailom ešte nie sú potvrdené. Podrobnosti v HANDOVER a v `supabase/prod-release-20261213-renter-fee/README.md`.

## 7. 12. 2026 – Ručné overenie totožnosti: smerovanie na policy@rentulo.com

- Aktuálne smerovanie upozornení: výhradne `policy@rentulo.com` (From, To, Reply-To). Technické alarmy zostávajú na `support@rentulo.com`. Staršie záznamy o doručení do support@ sú historické.
- TEST PR #238 (`5823c797`), 1324/1324 PASS; PROD PR #239 (`b0390a0`), 1157/1157 PASS. CI a Vercel Preview úspešné. Obe monitorovacie Edge Functions nasadené. TEST e-mail doručený o 12:05 SEČ iba do policy@; PROD cron aktívny, posledný beh 12:20 SEČ `succeeded`. Doručenie novej reálnej PROD žiadosti zatiaľ nepotvrdené. Podrobnosti v HANDOVER.

## 7. 12. 2026 – Ručné overenie totožnosti: upozornenia a Office

- TEST [PR #234](https://github.com/EBBI-SK/rentulo/pull/234) (`c6048ca`), 1324/1324 testov PASS; PROD [PR #235](https://github.com/EBBI-SK/rentulo/pull/235) (`6d5910e`), 1157/1157 PASS. CI a Vercel úspešné.
- Office [PR #52](https://github.com/EBBI-SK/rentulo-office/pull/52) (`64b7884`), 346/346 PASS. SQL a príslušné Edge Functions nasadené; existujúce crony zachované.
- Reálne doručenie e-mailu do `support@rentulo.com` potvrdené v TEST o 09:50 a PROD o 10:20 SEČ. Pôvodná nevybavená žiadosť z 5. 12. bola prenesená do Office ako P-000007 a zobrazená v Prehľade. Nejde o schválenie totožnosti osoby; prípad zostáva na vybavenie. Podrobnosti v HANDOVER.

## 3. 12. 2026 – Financie Office: oprava kurzov ECB

- Rentulo PR #231 (9693f4c) a #232 (4433ba4).
- Historické kurzy sa ukladajú do office_commission_ecb_rates.
- RLS aktívne, bez klientskych oprávnení.
- Opravené odovzdávanie JSON parametrov.
- Lokálne testy 1142/1142 PASS, CI a Preview úspešné.
- TEST SQL: uloženie, nemennosť kurzu, RLS a prepočet PASS.
- Edge Function office-platform-stats nasadená iba do PROD.
- Office Production: príjmy 2,86 EUR, náklady 479,16 EUR,
  výsledok -476,30 EUR, DPH § 7a 63,01 EUR.
- Pri novom nedostupnom kurze sa výsledok nevymýšľa.
- Bez zmien rezervácií, platieb, Stripe, dizajnu a POHODA exportu.
- Databázové overenie TEST prebehlo dodatočne po prvom PROD SQL.
  Úplný test Edge Function prebehol v PROD.


**Aktuálny technický prehľad: 2. 12. 2026 (Didit PROD technicky nasadený).** Podrobný stav, dôkazy nasadenia, bezpečnostné hranice a zostávajúce kroky sú v [HANDOVER.md](HANDOVER.md). Staršie verzie týchto súborov (august – október 2026) sú historické snímky v Git histórii, **nie aktuálne prevádzkové pokyny**.

**Aktualizácia 2. 12. 2026 – Didit, znenie súhlasu a aktuálny stav:** začiatok biometrického súhlasu zjednodušený na „Souhlasím“ / „Súhlasím“ a zodpovedajúce znenia EN/DE/PL. TEST [#227](https://github.com/EBBI-SK/rentulo/pull/227), merge `e8f46e8`; PROD [#228](https://github.com/EBBI-SK/rentulo/pull/228), merge `6088373`; na oboch vetvách 37/37 cielených testov, CI na PR úspešné, Vercel nasadenia po merge READY. České znenie vizuálne potvrdené na rentulo.eu. Bez zmeny rozsahu súhlasu, SQL, Edge Functions alebo identifikačných brán. Podrobnosti v HANDOVER.

**Stav bodu 2:** výber Didit a prevádzkové pravidlá schválené, dokumentácia doplnená v PR #223–226. Operátor následne vytvoril v Supabase PROD secret `DIDIT_LIVE_ENABLED` podľa pokynu na nastavenie `true`; screenshot potvrdil vytvorenie kľúča, nie jeho skrytú hodnotu ani fungujúci LIVE tok. Staršie záznamy o neexistujúcom kľúči sú historické. Konečné právne posúdenie DPIA a konkrétnych záruk prenosov nie je potvrdené; reálne biometrické spracúvanie až po uzavretí týchto podmienok. Dva existujúce účty ponechať, skutočné potvrdenie aktuálnych podmienok zaznamenať interne bez nového systému a bez prepisovania histórie. Reálny kontrolovaný test a verejné otvorenie ešte nepotvrdené. Tento stav má prednosť pred staršími poznámkami nižšie.

**Aktualizácia 2. 12. 2026 – bezpečnostný audit, bod 1:** Pri novej rezervácii sa databázovo vyžaduje platné overenie nájomcu aj prenajímateľa. Oprava nasadená a cielenými testami overená na TEST ([#219](https://github.com/EBBI-SK/rentulo/pull/219), 1312/1312 lokálnych testov) a PROD ([#220](https://github.com/EBBI-SK/rentulo/pull/220), 1132/1132). Cielená kontrola PROD: 0 verejných tabuliek bez RLS, 4/4 citlivých tabuliek a 8/8 Didit RPC bez kontrolovaných klientskych oprávnení, 5/5 cronov aktívnych a naposledy úspešných. Rozsah a hranice dôkazov v HANDOVER. PROD zostáva zatvorený a Didit LIVE spracúvanie vypnuté do právneho schválenia. Nasleduje bod 2 (GDPR a právne podmienky).

**Rentulo** je platforma na prenájom vecí medzi **súkromnými osobami v Českej republike** (V1). Prevádzkovateľ: **EBBI s. r. o.**, Slovensko. Registrácia nie je obmedzená len na českú štátnu príslušnosť, samotné prenájmy vo V1 však prebiehajú iba v ČR. Rozhranie podporuje **CZ (predvolené), SK, EN, DE a PL**. Podnikatelia/PRO a dopyty patria až do budúcej verzie.

## Stav projektu

- **Didit LIVE – technicky nasadený v PROD 2. 12. 2026:** [PR #217](https://github.com/EBBI-SK/rentulo/pull/217), merge `ecfcf59bc20479fdb941df85f5ffee41b6ba513f` do `production`, 1130/1130 lokálnych testov PASS, CI a obe Vercel kontroly úspešné, Vercel PROD READY. Produkčný SQL aplikovaný, obidve nové tabuľky majú RLS, `create-didit-session` a `didit-webhook` nasadené do Supabase PROD. Podpísaná diagnostická udalosť Didit LIVE doručená (HTTP 200, 495 ms). Konfigurácia LIVE a DPA doložené, technické ručné schválenie a výmaz v TEST potvrdené; odpoveď Didit, LIA/DPIA, schválenie právnych podmienok a reálny český test ČAKAJÚ. `DIDIT_LIVE_ENABLED` nezapínať pred výslovným schválením. Produkcia je naďalej zatvorená (Vercel Authentication pre všetky nasadenia); historické informácie o sprístupnení/indexovaní nižšie neznamenajú povolenie nového otvorenia. Ďalší krok: cielené upratanie testovacích údajov v PROD so zachovaním finančných a právnych záznamov. Podrobnosti v HANDOVER.

- **Financie Office – provízie (30. 11. 2026):** Rentulo PR #203 (`6d45a56`), Office PR #43 (`c8a7c7c`), 956/956 a 330/330 testov PASS, Rentulo CI vrátane Deno a všetky Vercel kontroly úspešné. Existujúca zabezpečená funkcia `office-platform-stats` číta výhradne PROD a vracia agregované provízie z dokončených prenájmov v EUR podľa ECB; Office používa pôvodný filter Všetko/mesiac, príjmy a výsledok (príjmy mínus evidované náklady). V Production používateľ potvrdil príjmy 2,86 €, náklady 460,91 €, výsledok −458,05 € a nezmenený údaj DPH § 7a 63,01 €. Jednotlivú zdrojovú rezerváciu ani všetky varianty reálnych transakcií táto vizuálna kontrola neoverila. Nejasné refundy, spory a `no_show` vyžadujú kontrolu; neúplný výsledok sa nezobrazuje ako definitívny. Bez nových tabuliek a zmien odosielania, platobnej logiky či účtovného exportu POHODA.

- **Bod 2.3 – produkčné SMS a monitoring (30. 11. 2026, 15:47 SEČ):** BulkGate PROD API je nakonfigurované, kredit dostupný, `SMS_SEND_MODE=live`; produkčný `SMS_ALLOWED_NUMBERS` bol odstránený. Rentulo PR #200 (`494c1ca`) povolil ostré SMS v PROD iba pre príjemcov s opt-in, PR #201 (`663247b`) opravil rozlíšenie aktívneho režimu v monitoringu, Office PR #41 (`da7491e`) zobrazí nový stav. Lokálne testy 951/951 Rentulo a 325/325 Office, Rentulo CI a Vercel úspešné. V Office Production prakticky potvrdené „BulkGate kredit dostupný, SMS aktívne“, Resend bez hláseného výpadku, prijatie e-mailu potvrdené za 24 h, crony 5/5, Stripe LIVE odpovedá, 0 otvorených hlásených problémov. Celkový stav zostáva **Čiastočne overené**: prvé reálne doručenie produkčnej SMS sa potvrdí pri skutočnej rezervácii. Bez umelých testovacích účtov alebo rezervácií v PROD. TEST zostáva oddelený; pri živých SMS v TEST je povinný allowlist.

- **Bod 2.2 – Stripe LIVE (29. 11. 2026, 13:01 SEČ):** Rentulo PR #196 (`70e92d0`), Office PR #37 (`080a16a`), lokálne testy oboch projektov úspešné (Office 322/322), Rentulo CI a Office Preview úspešné. V Office Production je riadok Platby a výplaty **Overené**, Stripe LIVE odpovedá, 0 otvorených hlásených problémov. Ide o dostupnosť autorizovaného Stripe API, nie o test platby, refundu alebo výplaty. Vtedy celkový stav zostal **Čiastočne overené**; následné overenie monitoringu notifikácií je uvedené vyššie.

- **Expirácia a monitoring – 29. 11. 2026:** Rentulo PR #194 (`bfdc56f`), 940/940 PASS; Office PR #35 (`5c8cc27`), 320/320 PASS, Vercel Production READY. Supabase PROD cron ID 5 `rentulo-expire-reservations-every-5-minutes` je aktívny, každých 5 minút. V Office o 12:45 SEČ vizuálne potvrdené 5/5 úspešných cronov, notifikačný worker aj expirácia; riadok **Overené**. Vtedy bol celkový stav **Čiastočne overené**; Stripe LIVE bol následne overený o 13:01, monitoring notifikácií pre neaktívne SMS o 13:19. Overený beh funkcie neznamená overenie reálnej expirácie konkrétnej rezervácie s platbou. Externý cron expirácie ponechať vypnutý.

- **Oprava monitorovania 29. 11. 2026:** PR [#192](https://github.com/EBBI-SK/rentulo/pull/192), merge `5f8e1d9` do `production`, úspešné Technical checks. V existujúcej Edge Function `office-platform-stats` bol jediný riadok SQL zmenený z `ORDER BY d.start_time DESC` na `ORDER BY d.runid DESC`, čím sa využíva existujúci primárny index a vyberá posledné pridelené ID spustenia. Nameraný čas hlavného SQL dotazu klesol z 6 572,169 ms na 7,287 ms; nejde o čas celého HTTP volania. Nasadené ručne do Supabase PROD a vizuálne overené v Office Production o 11:08: web a databáza odpovedajú, crony 4/4 úspešné, notifikačný worker potvrdený, 0 otvorených hlásených problémov. Vtedy bola expirácia ešte nemonitorovaná. Bez zmeny schémy, oprávnení, ďalších funkcií či časového limitu. Výsledok následnej úpravy je uvedený vyššie.

- **TEST:** `https://rentulo.eu`, GitHub `main`, Vercel `rentulo`, samostatný Supabase TEST a Stripe TEST. TEST zostáva oddelený a neindexovaný.
- **PROD:** `https://rentulo.com`, GitHub `production`, Vercel `rentulo-prod`, samostatný Supabase PROD. Verejný prístup povolený 27. 11. 2026 pre český skúšobný test. **30. 11. 2026 po výslovnom schválení povolené indexovanie verejných stránok PROD (PR #205, merge `db4830f`).** Preview zostáva chránené; TEST oddelený a neindexovaný. Výsledok kompletného českého end-to-end testu zatiaľ nie je potvrdený.
- **Nasadenie hodnotení 12. 11. 2026:** PR [#171](https://github.com/EBBI-SK/rentulo/pull/171) zlúčený do `production` (merge `44f7dbe`), PROD SQL migrácia a dve Edge Functions nasadené, verejná stránka bez testovacích recenzií vizuálne overená. Automatické testy pred PR: **931/931**, GitHub kontroly **3/3**. Reálny produkčný scenár pozvánky po vrátení ešte čaká na český test.
- **Štatistika Rentulo PROD pre Office (aktualizovaná 27. 11.):** pôvodná funkcia `office-platform-stats` z PR [#177](https://github.com/EBBI-SK/rentulo/pull/177) (merge `c221448`) je chránená tajomstvom `RENTULO_OFFICE_STATS_SECRET`. PR [#189](https://github.com/EBBI-SK/rentulo/pull/189), zdrojový commit `e5c48b3`, merge `a144d9e7` do `production`, rozšíril existujúci výstup o `users.total` a `users.day`. Počíta iba aktívne profily (`profiles.account_status = active`) celkovo a za vybraný deň podľa `created_at` v `Europe/Prague`; zachováva agregáty ponúk a rezervácií. **936/936 PASS** pred merge. Aktualizovaná funkcia bola nasadená do Supabase PROD; bez novej tabuľky, migrácie, cronu, ďalšieho API alebo osobných údajov. Office PR [#31](https://github.com/EBBI-SK/rentulo-office/pull/31), merge `2a0bb16` do Office `main`, **309/309 PASS**, sprístupnil tri ukazovatele v existujúcom Prehľade: **Používatelia / Ponuky / Rezervácie**, režimy Dnes / Vybrať deň / Celkovo. Office Production je už konzumentom zabezpečeného API; pôvodné nasadenie len v Preview z 18. 11. je historický stav. Pozri [HANDOVER.md](HANDOVER.md).
- **Monitoring automatických procesov Rentulo PROD → Office V2 (18. 11.):** PR [#179](https://github.com/EBBI-SK/rentulo/pull/179), produkčný merge `e4723d8`, lokálne **956/956 PASS**, Supabase Edge Function `office-platform-stats` bola vtedy **ACTIVE v3**. Zabezpečený režim `?view=processes` číta posledné stavy štyroch vybraných cronov a heartbeat notifikačného workera bez nových tabuliek, cronov, SQL migrácií či zverejnenia osobných údajov. Pri vtedajšom overení v Office Preview sa zobrazilo **4/4 posledných behov cronov úspešných** a potvrdený worker; **expirácia rezervácií bola vtedy neoverená** (od 29. 11. je monitoring potvrdený). Sekcia **Systém** bola overená aj s automatickým obnovovaním každých **60 sekúnd**. Stav webu a prihlasovania sa vtedy nepodarilo potvrdiť; pri platbách a notifikáciách „bez hlásených problémov“ neznamená úplný živý test. Podrobné hranice sú v [HANDOVER.md](HANDOVER.md).
- **Technické upratovanie 19. 11. 2026:** PR [#181](https://github.com/EBBI-SK/rentulo/pull/181), [#182](https://github.com/EBBI-SK/rentulo/pull/182) a [#183](https://github.com/EBBI-SK/rentulo/pull/183) (odstránené nepoužívané `js/reservation-utils.js`, `css/home.css`, verzia prehliadačovej knižnice Supabase JS `2.119.1`), PR [#184](https://github.com/EBBI-SK/rentulo/pull/184) (TEST) a [#185](https://github.com/EBBI-SK/rentulo/pull/185) (PROD) – CI Node.js 24, PR [#186](https://github.com/EBBI-SK/rentulo/pull/186) – odstránené `address-suggestions` a oprava upozornenia v teste, PR [#187](https://github.com/EBBI-SK/rentulo/pull/187) – odstránený nepotrebný `js/api.js`. PROD merge z upratovania **`b10ed835`**, Vercel **READY**, lokálny `production` bol čistý. TEST Supabase `address-suggestions` nemala; z PROD bola samostatne zmazaná, `geocode-pickup` zostala. Doména `www.rentulo.com` má presmerovanie **308** na `rentulo.com`. Staré vetvy boli upratané; dokončené pracovné vetvy sa odstraňujú po PR. Podrobnosti a hranice overení sú v HANDOVER.
- **Supabase Edge Functions – verzovanie:** audit 19. 11. zistil 24/26 zdrojových funkcií s importom Supabase JS iba cez `@2`, jedna má pevné `2.119.0`, jedna knižnicu nepoužíva. **Nerobiť hromadný redeploy**. Pri plánovanej úprave konkrétnej funkcie pripnúť presnú kompatibilnú verziu a cielene otestovať/nasadiť až po schválení.
- **Rentulo Office, bod 3 (15. 11.):** automatické zachytávanie a bezpečné odosielanie vybraných prevádzkových problémov z Rentulo PROD do samostatnej databázy Office je **AKTÍVNE / FUNKČNE OVERENÉ**. Produkčný outbox SQL iba **APPLIED / DO NOT RERUN**, Edge Function nasadená, cron každých 5 minút bez novej úlohy. Jedna neostrá udalosť doručená na prvý pokus a nezávisle prečítaná v Office DB. Vtedajší test overil technický prenos udalosti, nie kompletné spracovanie prípadu v Office. Pozri [Office udalosti PROD](docs/RENTULO_OFFICE_PROD_EVENTS_APPLIED.md).
- **SEO 19A–19D:** 19A–19C nasadené do PROD 10. 11. 2026 (PR #157). Aktivácia 19D schválená a nasadená 30. 11. (PR [#205](https://github.com/EBBI-SK/rentulo/pull/205), `db4830f`, 956/956 PASS, CI a obe Preview kontroly úspešné, PROD READY). Dynamická sitemap a všetkých 11 verejných URL overené: HTTP 200, titulok, description, jeden H1, vlastná canonical, bez zisteného `noindex`. Google Search Console: DNS overené, sitemap úspešne spracovaná (11 objavených URL), homepage indexovaná a opätovné indexovanie vyžiadané. Bing: import domény úspešný, sitemap odoslaná manuálne, spracovanie čaká. PageSpeed homepage mobil/desktop: výkon 98/95, prístupnosť 96/92, osvedčené postupy 100/100, SEO 100/100. Reálne Core Web Vitals zatiaľ bez potvrdených údajov. Podrobnosti a follow-up v HANDOVER, § 7.
- **Otvorené prevádzkové overenia:** kompletný český end-to-end prenájom a fyzické udalosti, Stripe transfer a následný bankový payout, prvé reálne doručenie produkčnej SMS, pozvánka a zverejnenie hodnotenia, expirácia konkrétnej rezervácie, účtovný import POHODA a spätná väzba/naplnenie ponukami. Oficiálny prevádzkový štart plánovaný na 1. 12. 2026; SEO bolo samostatne schválené už 30. 11. Nevytvárať umelé produkčné rezervácie ani recenzie. Detailné hranice overenia v HANDOVER.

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

Rozhodujúce právne znenie je **Obchodné podmienky V1.0**, s účinnosťou **od 1. 12. 2026**, nie tento stručný technický súhrn. Práva z rezervácií vytvorených podľa starších podmienok sa posudzujú podľa vtedajších pravidiel.

## Funkcie

- Ponuky a vyhľadávanie podľa kategórie, mesta, dátumu, ceny a približnej polohy; verejné referencie `N-000001…`, `R-000001…`.
- Schvaľovanie, Stripe platby/refundy, kontakty odomknuté po platbe, PIN, predĺženia, potvrdenie vrátenia, `no_show`, história a obojstranné hodnotenia účastníkov.
- Bezpečnostné a prevádzkové mechanizmy: RLS, chránené RPC/Edge Functions, audit, moderovanie incidentov, správa deaktivácie účtu, notifikačný outbox, retry a crony.
- **Hodnotenia samotného Rentula** (`zkusenosti.html`): po potvrdenom prenájme; jedno upraviteľné hodnotenie na účet, pred zverejnením vecná moderácia, skrátené meno. Nová e-mailová pozvánka najskôr 24 h po prvom kvalifikovanom vrátení od aktivácie; **bez SMS**. Verejný kompaktný pás na homepage sa zobrazí až pri skutočných publikovaných hodnoteniach s textom.
- Viacjazyčné SEO metadata, `canonical`, JSON-LD, dynamická sitemap, stránky kategórií/miest a SSR prvých verejných výsledkov pre nefiltrované zobrazenie. Od 30. 11. 2026 verejné PROD stránky indexovateľné; TEST, Preview, súkromné stránky a filtrované výsledky zostávajú neindexované.

## Technológie a priečinky

- **Frontend:** statické HTML/CSS/JavaScript, bez SPA frameworku.
- **Backend:** Supabase Auth, PostgreSQL, RLS, RPC, Storage a Edge Functions; Vercel hosting a serverless SEO API.
- **Integrácie:** Stripe, Resend, BulkGate (produkčné SMS aktívne od 30. 11.; reálne doručenie zatiaľ nepotvrdené), Geoapify EU, OpenStreetMap, cron-job.org.
- `api/` – SEO stránky, SSR výsledkov a sitemap; `css/`, `js/` – UI, lokalizácie a klient.
- `scripts/build-site.mjs` – oddelený TEST/PROD build; `scripts/seo-pages.json` – SEO katalóg.
- `supabase/migrations/` – historické/TEST migračné zdroje; **na PROD nič nespúšťať automaticky**.
- `supabase/prod-release-*/` – samostatné, výslovne schvaľované produkčné balíky SQL.
- `supabase/functions/` – serverové funkcie; `tests/` – automatické testy. Historické zdroje `address-suggestions` a `js/api.js` už nie sú súčasťou `production`.
- `docs/` – špecializované runbooky; `HANDOVER.md` – aktuálna prevádzková príručka.

## Lokálne príkazy

```powershell
npm ci
npm test
npm run build
```

- `npm test` spúšťa kontrolné testy Node.js. **30. 11. 2026: 956/956 PASS** pred zlúčením PR #205. **27. 11. 2026: 936/936 PASS** pred zlúčením PR #189. **19. 11. 2026: 934/934 PASS** pri odstraňovaní `address-suggestions`, pred následnou malou opravou testu; po nej **3/3 cielené PASS** bez upozornenia Node.js. Pri PR #187 **22/22 cielených PASS**. Úspešné testy nie sú dôkazom reálneho prenájmu.
- `npm run build` štandardne generuje **TEST** do `dist/`. **Nie je dôkazom funkčnosti PROD**.
- Produkčný build vyžaduje `RENTULO_DEPLOY_TARGET=prod`, `RENTULO_SUPABASE_URL` a `RENTULO_SUPABASE_PUBLISHABLE_KEY` z výslovne schváleného produkčného prostredia. Tajné hodnoty sa nikdy nedávajú do Gitu ani do chatu.
- Build **neaplikuje SQL migrácie ani nenasadzuje Edge Functions**. Na to existujú samostatné schválené release kroky.

## Zásady zmeny a nasadenia

**Jedna vec naraz:** návrh → súhlas → ZIP **iba zmenených súborov** → pracovná vetva → lokálna kontrola → commit/push → PR → CI → merge → kontrola správneho prostredia. TEST a PROD sú samostatné vetvy aj databázy; celý `main` sa kvôli jednej funkcii **nemerguje** do `production`. Produkčné SQL, Edge Functions, platby, DNS a indexovanie iba s konkrétnym schválením. Neopakovať už overené kontroly bez dôvodu.

## Ďalšie dôležité dokumenty

- [HANDOVER.md](HANDOVER.md) – **stav aktualizovaný 30. 11. 2026**, čo je hotové, čo ostáva, presné prevádzkové pravidlá a dôkazy.
- [Nasadenie hodnotení do PROD](docs/PLATFORM_REVIEWS_V1_PROD.md) – pôvodný release runbook; kroky „pred nasadením“ sú už **historicky vykonané** 12. 11. 2026.
- [SEO 19A–19C PROD](docs/SEO_19_PROD_RELEASE_20261110.md) – historický release plán; výsledky aktivácie 19D z 30. 11. 2026 sú v HANDOVER, § 7.
- [POHODA provízie](docs/POHODA_PROVIZIE_TEST.md) – metodika exportu a výnimky, najmä ECB a potvrdené vrátenie.

**Dôležité:** technické nasadenie ≠ potvrdený reálny prenájom ≠ oficiálne verejné spustenie. Stav jednotlivých oblastí je rozlíšený v HANDOVER.
