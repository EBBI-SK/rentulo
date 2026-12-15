# Rentulo

## 15. 12. 2026 – Opravy po druhej kontrole vykresľovania

Táto verzia opravuje všetkých šesť oblastí z následného auditu webu:

- Skutočná zmena účtu okamžite skryje obsah predchádzajúceho používateľa a znovu overí stránku; bežné obnovenie tokenu rovnakého používateľa ju neprekresľuje.
- Pri pomalom overovaní prihlásenia sa po sekunde zobrazí preložený stav načítavania. Po desiatich sekundách neúspešného overovania sa zobrazí chyba s opakovaním; oneskorená odpoveď neodkryje obsah.
- Pridanie a úprava ponuky sprístupnia formulár až po príprave údajov a ovládania. Pomalá odpoveď neprepíše rozpracovaný text, opakovaný pokus neduplikuje obsluhu a fotografia má obsluhu pripojenú včas.
- Overovanie návratu zo Stripe a platby predĺženia zachová nezmenený zoznam rezervácií. Pri skutočnej zmene sa obnoví otvorený detail, platné rozpracované hodnoty, focus a pozícia; neúspešná odpoveď nepotvrdí platbu.
- Vyhľadávanie s dátumom ponechá karty na mieste počas kontroly dostupnosti; do jej dokončenia sú staré akcie neprístupné. Rovnaké výsledky nevytvárajú nové karty a zastaraná odpoveď neprepíše novší filter.
- Prepnutie jazyka na úvode zachová mapu, priblíženie, otvorený popup aj existujúce náhľady. Prvé načítanie koordinuje mapu a hodnotenia; pri pomalej odpovedi sa vyhradí miesto v existujúcich sekciách.

Lokálne overenie tejto verzie: **1440/1440 testov PASS** na TEST; spoločné TEST zostavenie úspešné. Živý prihlásený scenár a iPhone nie sú týmto automatickým výsledkom potvrdené.

Rozsah je web HTML/CSS/JS a jeho regresné testy. Konkrétne dôkazy, hranice overenia a odlišnosti prostredí sú v [HANDOVER.md](HANDOVER.md). Staršie záznamy nižšie dokumentujú predošlé vydania.

## 15. 12. 2026 – Stabilné prvé vykreslenie webu: TEST aj PROD nasadené

- Web sa pri prvom načítaní zobrazí až po vyhodnotení prihlásenia a inicializácii zvoleného jazyka (CZ/SK/EN/DE/PL). Vyhľadávanie a detail ponuky čakajú aj na prvé použiteľné dáta; pri pomalej odpovedi sa zobrazí lokalizovaný stav načítavania. Aktualizácia počtu notifikácií už neprekresľuje celé menu.
- TEST `main`: PR #251, #252, #253, #255; posledný aplikačný merge `cade890`, **1404/1404** lokálnych testov PASS, TEST build a CI úspešné, rentulo.eu READY. PROD `production`: PR #254 a #256; posledný aplikačný merge `bcf28de`, **1282/1282** lokálnych testov PASS, CI a Vercel PROD úspešné, rentulo.com READY.
- Zachované existujúce HTML/CSS/JS, SEO serverové náhľady a oddelenie prostredí. Bez zmien SQL, Edge Functions, platieb, pravidiel prenájmu alebo mobilnej aplikácie. Žiadne nové produkčné účty ani rezervácie. Overené nasadené skripty a HTTP dostupnosť; vizuálna kontrola poslednej verzie v živej prihlásenej relácii PROD zatiaľ nie je potvrdená.
- Podrobnosti, hranice overenia a postup pre ďalšie úpravy sú v [HANDOVER.md](HANDOVER.md). Dátumy a commity nižšie označujú staršie míľniky, nie aktuálny stav nasadenia. Produkčný servisný poplatok, protokoly a OP 1.1 už boli nasadené 13. 12. v PR #249; dnešná oprava ich nemení.

## 13. 12. 2026 – Servisný poplatok nájomcu a protokoly: TEST overený

- TEST (`rentulo.eu`, `main`): nová rezervácia = cena prenájmu + servisný poplatok nájomcu **10 % z ceny prenájmu, najmenej 70 CZK za rezerváciu**; prenajímateľ dostane celú cenu prenájmu. Pri predĺžení sa poplatok prepočíta z celkovej ceny prenájmu s odpočítaním už účtovaného poplatku; minimum sa neúčtuje znova. Staré rezervácie a ich predĺženia zachovávajú pôvodný model (`fee_payer`).
- Praktický TEST R-000056: 450 CZK prenájom + 70 CZK poplatok, predĺženie 150 CZK bez ďalšieho poplatku, celkovo 670 CZK. Po potvrdenom vrátení dva úspešné Stripe Sandbox transfery 450 + 150 CZK; história a obojstranné hodnotenia overené. Dobrovoľný tlačový protokol pred odovzdaním, po odovzdaní samostatný protokol o vrátení s aktuálnymi údajmi po zaplatenom predĺžení. PIN a potvrdenie vrátenia zostávajú samostatné systémové kroky.
- POHODA TEST: 1 XML doklad, 2 kontrolné riadky, 70 CZK (2,86 EUR podľa kurzu ECB z 11. 12. 2026). Partnerom je nájomca, text „Servisný poplatok Rentulo“, predkontácia `Provizie Rentulo` nezmenená. Ostrý import neprebehol; kontrola Stripe nákladov/refundov zostáva na účtovníčke.
- TEST obchodné podmienky 1.1 v piatich jazykoch, Privacy 1.0; pôvodné podmienky archivované, pôvodná akceptácia zachovaná. E-mail o platbe bol nájomcovi v tomto teste doplnený dodatočne; automatické doručenie pri ďalšej novej platbe ešte nie je prakticky potvrdené. Neopakovať celý prenájom len kvôli tejto kontrole.
- Stav po PR #244: `main` `887f384`, **1362/1362 testov PASS**, Vercel TEST READY; PROD `production` `14e5ef1` READY bez zmeny v tomto balíku. Nový model zatiaľ NIE JE na rentulo.com. Nasleduje samostatný cielený PROD release po schválení právnej účinnosti, oznámenia zmeny a evidencie akceptácie existujúcich používateľov, s kontrolou kompatibility starej a novej verzie. Mobile/Office nie sú súčasťou tohto webového TEST balíka.

Tento záznam má prednosť pred staršími poznámkami k modelu poplatku, testom a právnej verzii; staršie míľniky ostatných oblastí zostávajú historickými záznamami. Podrobnosti a hranice overenia sú v [HANDOVER.md](HANDOVER.md).

## 7. 12. 2026 – Ručné overenie totožnosti: smerovanie na policy@rentulo.com

- Aktuálne smerovanie upozornení: výhradne `policy@rentulo.com` (From, To, Reply-To). Technické alarmy zostávajú na `support@rentulo.com`. Staršie záznamy o doručení do support@ sú historické.
- TEST PR #238 (`5823c797`), 1324/1324 PASS; PROD PR #239 (`b0390a0`), 1157/1157 PASS. CI a Vercel Preview úspešné. Obe monitorovacie Edge Functions nasadené. TEST e-mail doručený o 12:05 SEČ iba do policy@; PROD cron aktívny, posledný beh 12:20 SEČ `succeeded`. Doručenie novej reálnej PROD žiadosti zatiaľ nepotvrdené. Podrobnosti v HANDOVER.

## 7. 12. 2026 – Ručné overenie totožnosti: TEST

- TEST PR #234 (`c6048ca`), 1324/1324 testov PASS, CI a Vercel úspešné. SQL aplikovaný, databázový test PASS, Edge Function `monitor-reservation-notifications` nasadená do TEST.
- Skutočná testovacia žiadosť prijatá o 09:48 SEČ; e-mail `[TEST] Rentulo - žiadosť o ručné overenie totožnosti` doručený na `support@rentulo.com` o 09:50 SEČ. TEST neodosiela udalosti do produkčného Office. Podrobnosti v HANDOVER.

**Základný technický prehľad: 2. 12. 2026 (aktualizácie vyššie).** Podrobný stav, dôkazy nasadenia, bezpečnostné hranice a zostávajúce kroky sú v [HANDOVER.md](HANDOVER.md). Staršie verzie týchto súborov (august – október 2026) sú historické snímky v Git histórii, **nie aktuálne prevádzkové pokyny**.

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
| Poplatok Rentulo | **10 %** z ceny prenájmu, najmenej **70 CZK za rezerváciu**. TEST: pri nových rezerváciách platí nájomca nad rámec ceny prenájmu. PROD zatiaľ: pôvodná provízia sa odpočítava z podielu prenajímateľa. Historický model aj sumy zostávajú zachované. |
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

- `npm test` spúšťa kontrolné testy Node.js. TEST po PR #244, 13. 12. 2026: **1362/1362, fail 0** na `main` `887f384`; výsledky sa viažu na konkrétny commit a prostredie.
- `npm run build` štandardne generuje **TEST** do `dist/`. **Nie je dôkazom funkčnosti PROD**.
- Produkčný build vyžaduje `RENTULO_DEPLOY_TARGET=prod`, `RENTULO_SUPABASE_URL` a `RENTULO_SUPABASE_PUBLISHABLE_KEY` z výslovne schváleného produkčného prostredia. Tajné hodnoty sa nikdy nedávajú do Gitu ani do chatu.
- Build **neaplikuje SQL migrácie ani nenasadzuje Edge Functions**. Na to existujú samostatné schválené release kroky.

## Zásady zmeny a nasadenia

**Jedna vec naraz:** návrh → súhlas → ZIP **iba zmenených súborov** → pracovná vetva → lokálna kontrola → commit/push → PR → CI → merge → kontrola správneho prostredia. TEST a PROD sú samostatné vetvy aj databázy; celý `main` sa kvôli jednej funkcii **nemerguje** do `production`. Produkčné SQL, Edge Functions, platby, DNS a indexovanie iba s konkrétnym schválením. Neopakovať už overené kontroly bez dôvodu.

## Ďalšie dôležité dokumenty

- [HANDOVER.md](HANDOVER.md) – **aktuálny stav s doplnením k 13. 12. 2026**, čo je hotové, čo ostáva, presné prevádzkové pravidlá a dôkazy.
- [Nasadenie hodnotení do PROD](docs/PLATFORM_REVIEWS_V1_PROD.md) – pôvodný release runbook; kroky „pred nasadením“ sú už **historicky vykonané** 12. 11. 2026.
- [SEO 19A–19C PROD](docs/SEO_19_PROD_RELEASE_20261110.md) – zdrojový release plán; 19D je samostatný launch krok.
- [POHODA provízie](docs/POHODA_PROVIZIE_TEST.md) – metodika exportu a výnimky, najmä ECB a potvrdené vrátenie.

**Dôležité:** technické nasadenie ≠ potvrdený reálny prenájom ≠ oficiálne verejné spustenie. Stav jednotlivých oblastí je rozlíšený v HANDOVER.

**Overovanie a ochrana údajov – balík TEST pripravený 1. 12. 2026:** Samostatný biometrický súhlas, bezplatná nebiometrická alternatíva, odvolanie a výmaz cez existujúci GDPR register. Nasadenie: `docs/sql/didit_identity_privacy_TEST.sql` + `create-didit-session`. Prevádzkový postup: `docs/BOD02_ETAPA1_GDPR_DSA_BEZPECNOST_TEST.md`. Stav právneho posúdenia: `docs/BOD02_ETAPA3_DODAVATELIA_DPA_DPIA_TEST.md`. Dňa 2. 12. potvrdené LIVE nastavenia, podpis DPA a obsluha. Samostatný PROD release a funkčné/právne potvrdenia ešte čakajú; nepoužiť TEST nastavenie v PROD.
