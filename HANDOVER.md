# Rentulo – HANDOVER

**Aktuálna technická a prevádzková odovzdávacia dokumentácia | stav aktualizovaný 30. 11. 2026.** Tento dokument nahrádza zastaraný októbrový snapshot. Dátum sa vzťahuje na nižšie uvedené doložené stavy; nie je tvrdením, že všetky externé služby boli práve teraz opätovne testované.

**Pravidlo interpretácie:** **NASADENÉ** = zmena bola skutočne aplikovaná na uvedenom prostredí; **OVERENÉ** = existuje zaznamenaný test konkrétneho správania; **ČAKÁ** = ešte neprebehlo potrebné reálne overenie alebo schválenie. Automatické testy, zelené CI, úspešný Vercel deploy, SQL `Success` a skutočný platený prenájom sú rozdielne dôkazy. Starý HANDOVER (august – október) je v Git histórii a špecializovaných `docs/` runbookoch; jeho niekdajšie pokyny nie sú aktuálne.

## Bod 2.3 – produkčné SMS aktivované a monitoring overený 30. 11. 2026 o 15:47 SEČ

- **Aktivácia:** po schválení používateľom bolo vytvorené samostatné BulkGate Simple API `Rentulo PROD` (Application ID 41068), doplnený kredit a uložené `BULKGATE_APPLICATION_ID` a `BULKGATE_APPLICATION_TOKEN` iba ako serverové secrets Supabase PROD. Staré TEST API sa nemenilo. Po kontrole fronty (7 e-mailov `sent`, žiadne SMS záznamy) bol odstránený dočasný PROD `SMS_ALLOWED_NUMBERS` a nastavený `SMS_SEND_MODE=live`. Hodnoty tajných kľúčov sa nedokumentujú.
- **Kód a bezpečnosť:** Rentulo PR [#200](https://github.com/EBBI-SK/rentulo/pull/200), merge `494c1cae159a5bfc09f87f4658d64ad5f87311ff`, 951/951 PASS. Nasadené funkcie `process-reservation-notifications` a `office-platform-stats` do Supabase PROD. Živé SMS iba v známych projektoch Rentulo, príjemca musí mať opt-in a platné číslo; v TEST je povinný neprázdny allowlist, v PROD je voliteľný. Ochrana pred duplicitným odoslaním a karanténa nejednoznačného odoslania zostali zachované. Bez novej SQL migrácie.
- **Oprava monitoringu:** Rentulo PR [#201](https://github.com/EBBI-SK/rentulo/pull/201), merge `663247b428ded883ade4b81fdfe9ef2abb956977`, 951/951 PASS, GitHub Actions SUCCESS a oba Vercel checky úspešné. Office PR [#41](https://github.com/EBBI-SK/rentulo-office/pull/41), merge `da7491e63735534766ce216585c82f88be12c8c7`, 325/325 PASS, Vercel Preview aj Production úspešné; samostatný GitHub Actions workflow Office nie je nakonfigurovaný. Následne cielene nasadená iba funkcia `office-platform-stats` do Supabase PROD `tfvgxrdjrpicgtvovehl` príkazom `npx.cmd supabase functions deploy office-platform-stats --project-ref tfvgxrdjrpicgtvovehl --no-verify-jwt --use-api`.
- **Stavový kontrakt:** autorizovaná kontrola BulkGate `simple/info` vracia pri kladnom kredite `credit_ok_live` pre režim `live`, `credit_ok` pri neaktívnom režime. Pri živej konfigurácii bez kreditu alebo neúspešnej kontrole vracia `attention`. Office rozlišuje aktívny a neaktívny režim v existujúcom riadku v piatich jazykoch; nevracia kľúče, zostatok ani osobné údaje. Žiadne nové vrstvy, tabuľky, crony alebo zásahy do odosielania v PR #201/#41.
- **Praktický dôkaz 15:47 SEČ:** Office Production zobrazuje „Resend bez hláseného výpadku · prijatie e-mailu potvrdené za 24 h · BulkGate kredit dostupný, SMS aktívne“, web a databáza odpovedajú, crony 5/5, notifikačný worker aj expirácia potvrdené, Stripe LIVE odpovedá, 0 otvorených hlásených problémov. Riadok Notifikácie a Office aj celkový stav zostávajú **Čiastočne overené**. Potvrdená je konfigurácia a kredit, nie reálne doručenie SMS na telefón.
- **Zostáva:** prvé reálne doručenie produkčnej SMS overiť pri skutočnej rezervácii (TEST už bol skúšaný). Nevytvárať umelé účty či rezervácie v PROD. Zákaznícke e-maily Office majú samostatný tok, ich aktivácia nie je súčasťou tejto zmeny.

## Bod 2.3 – notifikácie, historické overenie pre vtedajšiu konfiguráciu 29. 11. 2026 o 13:19 SEČ

- **Nasadenie a testy:** Rentulo PR [#198](https://github.com/EBBI-SK/rentulo/pull/198), merge `7b96192893df2e19a0d3d33f726c386175dcc0dd`; lokálne testy a GitHub CI úspešné. Nasadená iba funkcia `office-platform-stats` do Supabase PROD `tfvgxrdjrpicgtvovehl` príkazom `npx supabase functions deploy office-platform-stats --project-ref tfvgxrdjrpicgtvovehl --no-verify-jwt`. Office PR [#39](https://github.com/EBBI-SK/rentulo-office/pull/39), merge `a1fb09892cf6326685056ec16f2fce719221144f`, lokálne 324/324 PASS, Vercel Preview úspešný a Production READY (`dpl_BTyuW9jynGRQe4D2mD6v4d655Tvn`).
- **Resend:** existujúci rezervačný API kľúč má Sending access; oprávnenia sa nemenili. Existujúci autorizovaný PROD-only `?view=processes` číta verejný stavový endpoint `https://resend-status.com/api/v2/summary.json` bez kľúča a nezávisle iba agregovanú existenciu `reservation_email_deliveries` so stavom `sent`, neprázdnym `provider_message_id` a `sent_at` v posledných 24 h. Ide o verejne hlásený stav služby a nedávne prijatie e-mailu poskytovateľom, nie živý test odosielacieho kľúča alebo doručenia do schránky. Bez nedávneho e-mailu nevzniká automaticky incident.
- **BulkGate:** pripravená kontrola kreditu cez `POST https://portal.bulkgate.com/api/1.0/simple/info`, iba s existujúcimi serverovými `BULKGATE_APPLICATION_ID` a `BULKGATE_APPLICATION_TOKEN`, ak sú nakonfigurované. Neposiela SMS a nevracia hodnotu kreditu ani kľúče. Chýbajúca konfigurácia pri vypnutých SMS znamená `pending`. Pri `disabled` alebo `dry_run` monitor rozlišuje dostupný, nulový alebo neoverený kredit; nulový kredit v neaktívnom režime sám osebe nie je incident. Vtedajšia verzia vyhodnocovala `SMS_SEND_MODE=live` ako `attention`; tento historický stav bol nahradený aktiváciou a opravou 30. 11. 2026 uvedenou vyššie.
- **Office:** existujúci riadok Notifikácie a Office, päť jazykov, 60-sekundová obnova. Nové kontroly majú 3-sekundový limit a bežia paralelne s ostatnými; prenášajú sa iba pevne definované stavy, nie osobné údaje ani odpovede poskytovateľov. Žiadne nové tabuľky, migrácie, crony, endpointy alebo zmeny odosielania. Pri hlásenom výpadku alebo nesprávnej konfigurácii sa zobrazí stav Vyžaduje kontrolu. Riadok notifikácií ani celkový stav sa v tejto etape nemôžu zmeniť na zelené Overené.
- **Praktický dôkaz:** 29. 11. 2026 o 13:19 SEČ v Office Production používateľ potvrdil „Resend bez hláseného výpadku · prijatie e-mailu potvrdené za 24 h · BulkGate čaká na aktiváciu“ a stav Čiastočne overené. Web a databáza odpovedajú, rezervácie Overené (5/5, worker aj expirácia potvrdené), Stripe LIVE Overené, 0 otvorených hlásených problémov. Nebol odoslaný skúšobný e-mail ani SMS v rámci tejto kontroly. V čase tejto kontroly ešte nebola overená BulkGate autentifikácia, kredit ani reálne doručenie SMS; samostatný tok zákazníckych e-mailov Office týmto overený nebol.
- **Vtedajší plán:** schválená aktivácia BulkGate deň pred štartom; 30. 11. 2026 bola aktivácia a kontrola konfigurácie/kreditu dokončená podľa aktuálnej časti vyššie. Zostáva prvé reálne doručenie SMS pri skutočnej rezervácii. Dokumentácia a synchronizácia bodu 2.2 (PR #197/#38) už boli uzavreté pred bodom 2.3.

## Bod 2.2 – Stripe LIVE, overené Production 29. 11. 2026 o 13:01 SEČ

- **Bod 2.2 – nasadené a prakticky overené 29. 11. 2026:** Rentulo PR [#196](https://github.com/EBBI-SK/rentulo/pull/196), merge `70e92d02558c14f2f9cd66c6bfd3daf2a7b00c58`; lokálne testy aj GitHub CI úspešné. Nasadená iba funkcia `office-platform-stats` do Supabase PROD `tfvgxrdjrpicgtvovehl` overeným príkazom `npx supabase functions deploy office-platform-stats --project-ref tfvgxrdjrpicgtvovehl --no-verify-jwt`. Office PR [#37](https://github.com/EBBI-SK/rentulo-office/pull/37), merge `080a16ab3a1a5d4715a88bf4b4b51202aefbce39`, lokálne 322/322 PASS, Vercel Preview úspešný a Production READY (`dpl_65zhp2ZfhNjKCK7p7CZh4rajFJf5`).
- **Rozsah:** existujúce autentifikované `?view=processes` v Rentulo PROD vykoná paralelne s čítaním cronov jedinú read-only požiadavku `GET https://api.stripe.com/v1/balance` (timeout 3 s, bez presmerovania), s existujúcim serverovým `STRIPE_SECRET_KEY`. Úspech vyžaduje HTTP 200, objekt `balance` a `livemode: true`. Do Office ide len `stripe: ok | attention | unverified`, nie zostatok, kľúč, transakcie ani chybové telo Stripe. Žiadne volania Stripe pri dennej štatistike, neautorizovanom volaní alebo v Rentulo TEST. Bez nových API, cronov, tabuliek a zmien platobnej logiky.
- **Office:** existujúci riadok Platby a výplaty, 5 jazykov, 60-sekundové obnovenie. Zelený stav vyžaduje úspešnú kontrolu Stripe a dostupné, netrunkované hlásenia bez platobných či neklasifikovaných incidentov. Platobný incident alebo zlyhanie kontroly vyžaduje kontrolu; chýbajúci výsledok nie je zelený. Celkový stav sa zatiaľ nezmení na plne overený.
- **Praktický dôkaz:** 13:01 SEČ v Office Production používateľ potvrdil zelený riadok Platby a výplaty s textom „Stripe LIVE odpovedá · bez hlásených problémov“, web a databáza odpovedajú, rezervácie Overené (5/5, worker aj expirácia potvrdené), 0 otvorených hlásených problémov. Nejde o potvrdenie funkčnosti každej platby, výplaty, refundu, Connect účtu či webhooku. Nevytvárať reálne platby iba kvôli monitoringu. Následná etapa 2.3 je zdokumentovaná vyššie; vtedy živé SMS ešte čakali na aktiváciu, ktorá prebehla 30. 11.; reálne doručenie zostáva nepotvrdené.

## Aktualizácia 29. 11. 2026 – oprava monitorovania rezervácií v Office Production

### Expirácia a monitoring – stav po overení o 12:45 SEČ

- **Plánovanie PROD – APPLIED / DO NOT RERUN:** cron ID 5 `rentulo-expire-reservations-every-5-minutes`, `*/5 * * * *`, POST na existujúci endpoint `expire-reservations` cez `net.http_post`, `Content-Type: application/json`, hlavička `x-rentulo-cron-secret` čítaná z Vault (`rentulo_notification_cron_secret`), telo `{}`, timeout 60000 ms. Pôvodný neaktívny externý cron expirácie vracal 401; presná príčina externého odmietnutia nebola izolovaná. Priame volanie z databázy s overeným kľúčom fungovalo (request 15562, HTTP 200, ok:true, všetky počty 0). Externú úlohu ponechať vypnutú; ostatné úlohy nemeníme. Prvý automatický beh 12:05 SEČ succeeded, Edge Function HTTP 200 o 12:05:02.
- **Kód a nasadenie:** Rentulo PR [#194](https://github.com/EBBI-SK/rentulo/pull/194), merge `bfdc56fc0ff03d3eed74026fac8f23e0e00c2134`, 940/940 PASS a úspešné CI. Cielene nasadené `expire-reservations` a `office-platform-stats` do `tfvgxrdjrpicgtvovehl` cez `npx supabase functions deploy <nazov> --project-ref tfvgxrdjrpicgtvovehl --no-verify-jwt`. Vlastná serverová autorizácia zachovaná; žiadne nové tabuľky, migrácie ani zmeny obchodnej logiky rezervácií a platieb. Office PR [#35](https://github.com/EBBI-SK/rentulo-office/pull/35), merge `5c8cc2755098d0d1b68d714638eeca9c54ba5cef`, 320/320 PASS, Vercel Preview aj Production READY (production deployment `dpl_62hzd9eo1npN37k6amnRpPjigqNs`).
- **Dôkaz dokončenia:** autorizovaná expiračná funkcia pridáva HTTP hlavičku `x-rentulo-expiration-result` (`completed`, `blocked`, `failed`). `office-platform-stats?view=processes` číta cron históriu a existujúce `net._http_response` za posledných 15 minút. Pôvodné štyri job kľúče zostávajú kompatibilné; expirácia je samostatný objekt toho istého API. Office vyžaduje čerstvý výsledok nie starší než posledný štart cronu, toleruje 90 s na odpoveď a vek 12 minút. Chýbajúci výsledok po limite alebo blokovanie/chyba neznamená zelený stav. Korelácia je podľa času a označenia odpovede, nie presná väzba na request ID cronu.
- **Praktické overenie:** 29. 11. 2026 o 12:35 SEČ cron succeeded a HTTP 200 s `completed` (request 15582, bez timeoutu); o 12:45 Office Production vizuálne potvrdil 5/5, notifikačný worker a expiráciu, stav riadka Overené, web aj databáza odpovedajú, 0 otvorených hlásených problémov. Celkový stav Čiastočne overené je správny. V čase tohto overenia ešte chýbali živé kontroly Stripe, Resend a BulkGate; Stripe LIVE bol následne overený o 13:01. Reálny scenár expirácie konkrétnej rezervácie zostáva neoverený; nevytvárať testovacie rezervácie v PROD iba kvôli monitoringu.
- **Uzavretie etapy 2.1:** funkčná úprava, dokumentácia (Rentulo PR #195 a Office PR #36), synchronizácia lokálnych projektov a odstránenie pracovných vetiev boli potvrdené pred začiatkom bodu 2.2.

### Predchádzajúca oprava časového limitu (11:08)

**Oprava monitorovania 29. 11. 2026:** PR [#192](https://github.com/EBBI-SK/rentulo/pull/192), merge `5f8e1d9` do `production`, úspešné Technical checks. V existujúcej Edge Function `office-platform-stats` bol jediný riadok SQL zmenený z `ORDER BY d.start_time DESC` na `ORDER BY d.runid DESC`, čím sa využíva existujúci primárny index a vyberá posledné pridelené ID spustenia. Nameraný čas hlavného SQL dotazu klesol z 6 572,169 ms na 7,287 ms; nejde o čas celého HTTP volania. Nasadené ručne do Supabase PROD a vizuálne overené v Office Production o 11:08: web a databáza odpovedajú, crony 4/4 úspešné, notifikačný worker potvrdený, 0 otvorených hlásených problémov. Vtedy bola expirácia ešte nemonitorovaná. Bez zmeny schémy, oprávnení, ďalších funkcií či časového limitu. Výsledok následnej úpravy je uvedený vyššie.

## Aktualizácia 27. 11. 2026 – sprístupnenie Rentulo PROD a štatistika používateľov

- **Verejný prístup na PROD – HOTOVÉ podľa záznamu práce z 27. 11.:** na Vercel projekte `rentulo-prod` bol po schválení sprístupnený prístup na `rentulo.com` bez prihlásenia návštevníka do Vercelu, aby kolegovia v ČR mohli samostatne vykonať reálny skúšobný test. Preview zostalo chránené. Web bol ponechaný otvorený pre testujúcich. **Nejde o schválenie oficiálneho štartu ani o zapnutie indexácie.** Podľa dohody ponechať `noindex` na PROD do samostatného rozhodnutia o štarte (SEO 19D). TEST `rentulo.eu` zostáva oddelený a neindexovaný. Presný aktuálny režim Vercel Authentication nebol v rámci dokumentačnej aktualizácie 28. 11. nezávisle načítaný; nejde o pokyn znovu meniť ochranu.
- **Reálny český test – ČAKÁ na vyhodnotenie:** kolegovia dostali pokyny a majú pracovať samostatne; následne vyhodnotiť zrozumiteľnosť a systémové dôkazy reálnych udalostí. Zatiaľ nie je potvrdený výsledok kompletného plateného prenájmu, PIN, vrátenia a owner transferu. Neoznačovať ho za úspešne dokončený bez dôkazu a neopakovať hotové interné testy.
- **Rentulo PROD – počet aktívnych používateľov:** PR [#189](https://github.com/EBBI-SK/rentulo/pull/189), zdrojový commit `e5c48b327f3a5fffec1aeb46aa9fb5e1fd1cff54`, zlúčený do `production` ako `a144d9e7d6896c95933aa663fba7bd4b469135fa` dňa 27. 11. 2026 o 15:04:57 UTC. Menili sa iba `supabase/functions/office-platform-stats/core.mjs`, `index.ts` a existujúci `tests/office-platform-stats.test.mjs`. Pred zlúčením **936/936 PASS** (doložené v PR #189). Žiadna nová databázová tabuľka, SQL migrácia, cron ani samostatné API.
- **Zdroj a presný význam čísla:** funkcia `office-platform-stats` vracia aj `users: {total, day}` popri pôvodných `offers` a `reservations`. Počíta `public.profiles` s podmienkou `account_status = active`; denný údaj používa `created_at` v existujúcom intervale dňa `Europe/Prague`. Ide o aktuálne aktívne profily (celkovo alebo vytvorené v daný deň), **nie počet prihlásení, unikátnych návštevníkov ani všetkých historických registrácií**. Neaktívne a odstránené profily sa nezapočítavajú. Výstup obsahuje iba agregáty; zostáva existujúca serverová autorizácia pomocou `RENTULO_OFFICE_STATS_SECRET`. Chyba počítania nesmie vytvoriť čiastočné alebo vymyslené výsledky. Režim `?view=processes` zostáva zachovaný.
- **Nasadenie funkcie:** aktualizovaná existujúca Edge Function bola nasadená do Supabase Rentulo PROD (`tfvgxrdjrpicgtvovehl`) pred dokončením zobrazenia v Office; nasadenie potvrdzuje nadväzujúci Office PR #31. Aktuálne číslo verzie funkcie nie je v týchto dôkazoch uvedené; historické `ACTIVE v1` / `ACTIVE v3` z 18. 11. neoznačujú dnešnú verziu. Neopakovať deploy len kvôli dokumentácii.
- **Rentulo Office Production – Prehľad:** PR [#31](https://github.com/EBBI-SK/rentulo-office/pull/31), merge `2a0bb1695f304ea30553c8b28440f664867eaaaf` do Office `main` dňa 27. 11. 2026 o 15:10:44 UTC. **309/309 PASS**, Vercel Preview READY na commite `e444ed9`; používateľ potvrdil funkčné zobrazenie. Zmenené boli iba `server/overview.js`, `js/office.js` a `tests/office-platform-stats-v2.test.mjs`. Existujúci prehľad **Aktivita Rentulo** zobrazuje v poradí **Používatelia / Ponuky / Rezervácie**, s režimami Dnes / Vybrať deň / Celkovo. Serverové spojenie je zabezpečené, bez nového API či tabuľky; údaje neobsahujú osobné záznamy. Dokumentácia Office `main` k 28. 11. potvrdzuje, že tieto agregáty sú súčasťou Production. Staršie záznamy nižšie o zobrazení iba v Preview opisujú stav z 18. 11., nie dnešný stav. Lokálne pracovné prostredie bolo po dokončení podľa záznamu práce zosúladené a čisté.
- **Rozsah tejto aktualizácie dokumentácie 28. 11.:** iba `README.md` a `HANDOVER.md`; podkladom sú produkčné GitHub súbory, PR #189 a #31, diff zdrojového commitu a záznam predchádzajúcej práce. Bez nového zásahu do aplikácie, Vercelu, Supabase, Stripe či SEO. Výsledok živého testu, presná aktuálna verzia Edge Function a prípadné ďalšie externé stavy sa nedopĺňajú odhadom.

## Aktualizácia 19. 11. 2026 – hĺbkový audit a upratovanie Rentulo PROD

**Historický stav k 19. 11.: KÓD A NASADENIE OVERENÉ; nebol vykonaný nový reálny český prenájom ani nové produkčné platby.** Vtedy posledný schválený produkčný commit: **`b10ed835f66d23fa24be4bccadf51d6c92391a65`** (PR #187), Vercel `rentulo-prod` **READY**; lokálny VS Code `production` po synchronizácii **čistý**. Neskoršiu zmenu PR #189 a sprístupnenie domény opisuje aktualizácia 27. 11. vyššie.

- **Odstránené nepoužívané súbory:** PR [#181](https://github.com/EBBI-SK/rentulo/pull/181) – `js/reservation-utils.js` (merge `ef9389c`); PR [#182](https://github.com/EBBI-SK/rentulo/pull/182) – `css/home.css` (`6583e34`). Súvisiace testy upravené len tam, kde to bolo potrebné.
- **Prehliadačová knižnica a CI:** PR [#183](https://github.com/EBBI-SK/rentulo/pull/183) – na 18 HTML stránkach jednotná pevná verzia `@supabase/supabase-js@2.119.1` (`2d64cb9`); PR [#184](https://github.com/EBBI-SK/rentulo/pull/184) v TEST `main` (`b58d18b7`) a [#185](https://github.com/EBBI-SK/rentulo/pull/185) v PROD `production` (`d8ad7ef`) – GitHub CI používa Node.js 24.
- **Staré adresné dopĺňanie:** PR [#186](https://github.com/EBBI-SK/rentulo/pull/186), merge **`97550bbb`** – z repozitára odstránené `supabase/functions/address-suggestions/index.ts` a `tests/address-autocomplete.test.js`, upravené tri súvisiace testy a `tests/v1-palette-consistency.test.js` na CommonJS (bez `MODULE_TYPELESS_PACKAGE_JSON`). **934/934** kompletných testov prešlo *pred* poslednou zmenou testu; potom prešli **3/3** cielené testy. V Supabase **TEST** funkcia `address-suggestions` už nasadená nebola (24 funkcií); v Supabase **PROD** bola 19. 11. zmazaná priamo cez dashboard (potvrdené „Successfully deleted“, počet **27 → 26**). **`geocode-pickup` aj ručné zadávanie adries zostali zachované.** Odstránenie zdroja samo osebe funkciu zo Supabase nedeployuje/nezmaže.
- **Historický kompatibilitný skript:** PR [#187](https://github.com/EBBI-SK/rentulo/pull/187), merge **`b10ed835`** – odstránený iba nevyužívaný `js/api.js`, odkazy v `detail.html`, `moje-nabidky.html` a aktualizované dva testy. **22/22** cielených testov prešlo, bez zmeny notifikačného outboxu, workerov alebo rezervácií. Produkčné Vercel nasadenie `b10ed835` je **READY** (dôkaz z 19. 11.).
- **GitHub:** 19. 11. bolo odstránených **189 historických vetiev**; zámerne zachované `main`, `production` a dokumentačná `delivery/office-v2-stats-docs-20261118`. Nové pracovné vetvy pre PR #186/#187 sa po zlúčení taktiež mali odstrániť zo vzdialeného GitHubu; ich lokálne kópie boli už zmazané. Nezamieňať počet historicky odstránených vetiev s aktuálnym počtom `git branch -r`.
- **Vercel a domény:** v projektoch TEST aj PROD politika retencie **Canceled 7 dní / Errored 7 dní / Pre-Production 30 dní / Production 30 dní**; archiváciu/mazanie starších deploymentov spravuje Vercel. Produkčná doména `rentulo.com` je zachovaná, **`www.rentulo.com` → `https://rentulo.com` trvalé presmerovanie 308**, DNS overené. **Vercel Authentication = `all` platilo 19. 11.; verejný prístup na PROD bol následne povolený 27. 11.**, Preview zostalo chránené. **`noindex` na PROD sa do oficiálneho štartu nemení.** TEST zostáva oddelený a `noindex`.
- **Supabase Edge Functions – verzovanie do budúcnosti:** v zdrojovej `production` k 19. 11. je **26** Edge Functions; **24** importuje `@supabase/supabase-js@2` bez pevnej podverzie, `office-platform-stats` má `2.119.0`, `send-auth-email` klienta neimportuje. **Rozhodnutie:** bez hromadnej zmeny importov a bez hromadného redeployu. Pri schválenej zmene konkrétnej funkcie preveriť a pripnúť presnú kompatibilnú verziu, urobiť cielený test a nasadiť len tú funkciu po osobitnom súhlase.
- **Zostáva pred spustením (aktualizované 28. 11.):** verejné sprístupnenie PROD pred českým skúšobným testom je hotové, stále bez indexovania. Čaká vyhodnotenie reálneho end-to-end prenájmu/Stripe prevodu, pozvánka na hodnotenie, reálny scenár expirácie konkrétnej rezervácie, prvé reálne doručenie produkčnej SMS (aktivácia 30. 11. hotová) a účtovný import POHODA. **Finálny samostatný launch checklist sa vytvorí po dokončení a zdokumentovaní upratovania; nepredstierať jeho vykonanie.**

## Aktualizácia 18. 11. 2026 – štatistika Rentulo PROD pre Office V2

**Historický stav k 18. 11.: NASADENÉ A FUNKČNE OVERENÉ v Rentulo PROD; zobrazenie v Office V2 bolo vtedy iba vo Vercel Preview. Aktuálny stav je v sekcii 27. 11. vyššie.**

- **Git a testy:** PR [#177](https://github.com/EBBI-SK/rentulo/pull/177), po oprave kontroly nullable `count` úspešné GitHub „Technical checks“, merge `c221448791560630bcc04f00ecf81366bebb1b3a` do `production`. Nové sú len `supabase/functions/office-platform-stats/index.ts`, `core.mjs` a `tests/office-platform-stats.test.mjs`. Pred merge bolo lokálne **949/949 PASS**.
- **Nasadenie Supabase:** samostatná Edge Function `office-platform-stats` je v projekte Rentulo PROD `tfvgxrdjrpicgtvovehl` **prvotne ACTIVE v1** (CLI potvrdilo 18. 11. 2026 o 10:06). Nasadené cez existujúci Supabase CLI, bez nových cronov, SQL migrácií alebo nasadenia iných funkcií.
- **Zabezpečenie:** povinný 256-bitový zdieľaný tajný token `RENTULO_OFFICE_STATS_SECRET` uložený v Supabase Secrets. Funkcia overuje token zo serverového HTTP headera a bola nasadená s `--no-verify-jwt` pre vlastné server-to-server overenie. Hodnota tajomstva nie je v kóde ani v dokumentácii. Bez platného tokenu funkcia neumožní čítanie. Iba agregované počty; žiadne zákaznícke riadky, kontakty, PIN alebo platobné ID.
- **Pôvodný zdroj údajov (18. 11.):** `public.offers` a `public.reservations`; celkové počty vytvorených záznamov a denné počty podľa `created_at`, s hranicami dňa v `Europe/Prague` vrátane zmeny letného času. Uchované systémovo odstránené ponuky sa započítajú, fyzicky zmazané záznamy sa spätne započítať nedajú. Funkcia vykonáva iba čítanie. Od 27. 11. pribudol aj agregát aktívnych profilov, pozri aktuálnu sekciu vyššie.
- **Produkčné overenie:** 18. 11. 2026 úspešný zabezpečený GET smoke test z PowerShellu vrátil dátum `2026-11-18`, **Ponuky 0 celkovo / 0 za deň, Rezervácie 0 celkovo / 0 za deň**. Ide o skutočné agregáty vtedy prázdneho PROD prostredia, nie fiktívne hodnoty ani dôkaz dokončeného reálneho plateného prenájmu. Lokálny Git na `production` zostal čistý.
- **Vtedajší konzument Office V2:** `EBBI-SK/rentulo-office`, vetva `rebuild/office-v2`. Serverové `GET /api/overview?day=YYYY-MM-DD` sprístupňovalo štatistiku **iba prihlásenému administrátorovi v príslušnom Vercel Preview**. Zamestnanec a Office Production boli vtedy v serverových kontrolách vylúčení. Vercel Sensitive premenná `OFFICE_RENTULO_PROD_STATS_SECRET` sa vtedy vzťahovala len na pracovnú Preview vetvu; klientské JS kľúč neobsahuje. „Aktivita Rentulo“ mala režimy **Dnes / Vybrať deň / Celkovo**, vtedy len dve čísla. Office `npm test` **220/220 PASS**, commit `48387eab0e0a62e84d93af04bf115e9bed54a7fc`, dokumentácia Office commit `7a0883c2efaf5baffdd7f6c145fe1a71f6e1f942`, príslušné Preview READY; administrátor vizuálne potvrdil kompaktný vzhľad.
- **Hranice vtedajšej zmeny:** zmena nezasiahla Stripe, zákaznícke e-maily, existujúce rezervácie, databázovú schému, RLS ani produkčné používateľské rozhranie Office. **Office BOD 5 bol 18. 11. hotový iba v Preview**, v **BODE 6** bol Systém v Office Preview funkčne overený, zatiaľ čo Financie a Správa kancelárie v tom čase čakali. Živý test zamestnanca, e-mailových tokov a schválený prechod Office na Production boli súčasťou vtedajšieho plánu. Aktuálny stav kancelárie sa vedie v jej samostatnom repozitári. Staré zmienky nižšie o „budúcom bode 5“ opisujú historický stav k 15. 11.

## Aktualizácia 18. 11. 2026 – stav automatických procesov Rentulo PROD pre Office V2

**Historický stav k 18. 11.: NASADENÉ v Rentulo PROD a funkčne overené z Office V2 Preview; nie je to kompletný zdravotný test všetkých služieb Rentulo.**

- **Git a rozsah:** PR [#179](https://github.com/EBBI-SK/rentulo/pull/179) z pracovnej vetvy `feature/office-process-status-prod`, zlúčený do `production` ako commit `e4723d8d3b13edfa59b841d1920c5ce4ad8c643e`. Menili sa iba `supabase/functions/office-platform-stats/index.ts`, `core.mjs` a `tests/office-platform-stats.test.mjs`; doložené **956/956 PASS** a úspešné GitHub/Vercel kontroly.
- **Supabase nasadenie:** v projekte Rentulo PROD `tfvgxrdjrpicgtvovehl` bola znovu nasadená **tá istá** Edge Function `office-platform-stats`, vtedy **ACTIVE v3** (overené výpisom Supabase CLI 18. 11.). Bez novej Edge Function, SQL migrácie, databázovej tabuľky, cron úlohy alebo zásahu do existujúcich platobných tokov. Rozhranie pre pôvodné štatistiky zostalo zachované.
- **Bezpečné čítanie:** existujúci server-to-server token `RENTULO_OFFICE_STATS_SECRET` sa kontroluje v HTTP hlavičke; `?view=processes` je oddelený, iba čítací režim tej istej funkcie. Na serveri zisťuje stav štyroch vybraných úloh z `cron.job` / `cron.job_run_details` a posledný úspech notifikačného workera z existujúcej tabuľky `public.reservation_notification_worker_health`. Nevracia SQL príkazy cronov, prihlasovacie údaje, kontakty, PIN, Stripe identifikátory ani záznamy jednotlivých používateľov. Tajné hodnoty sa neposielajú do prehliadača.
- **Overené automatické procesy:** `rentulo-paid-no-show-every-minute`, `rentulo-prod-notification-monitor-5min`, `rentulo-retry-owner-transfers-every-5-minutes` a `rentulo-return-followups-every-minute`. Produkčný výpis 18. 11. potvrdil ich aktiváciu a posledný stav `succeeded`; worker mal zaznamenaný posledný úspech. Office Preview zobrazil **„Crony: 4/4 posledný beh úspešný · notifikačný worker potvrdený · expirácia rezervácií neoverená“**. Úspech posledného behu nie je dôkazom, že každý obchodný scenár úspešne skončil.
- **Office V2, sekcia Systém (18. 11.):** existujúci kompaktný panel „Rentulo PROD“ so stavom **„Čiastočne overené“**, bez nového modulu. Údaje vtedy videl iba oprávnený administrátor v pracovnom Vercel Preview `rebuild/office-v2`, nie zamestnanec ani Office Production. Pri otvorenej viditeľnej sekcii sa údaje automaticky obnovovali každých **60 sekúnd**; tlačidlo „Obnoviť“ zostalo. Databázové čítanie odpovedalo; kontrola webu/prihlásenia sa nepodarila potvrdiť. „Bez hlásených problémov“ pri platbách a notifikáciách **neznamená živé overenie Stripe ani úplnú dostupnosť služieb**.
- **Čo ešte čaká na strane Rentulo PROD:** reálny scenár expirácie konkrétnej rezervácie (monitoring potvrdený 29. 11.), kompletný reálny český end-to-end prenájom a živé testy podľa launch plánu. Historický stav Office Preview, Financie a Správa kancelárie z 18. 11. nie sú aktuálnym zoznamom úloh kancelárie; jej stav je v samostatnom repozitári `EBBI-SK/rentulo-office`.

## 1. Stručné odovzdanie – čo platí teraz

| Oblasť | Stav / dátum dôkazu | Dôkaz / hranica |
| --- | --- | --- |
| Základ Rentulo V1 | **Implementovaný a nasadzovaný oddelene na TEST a PROD** | C2C prenájom vecí iba na území ČR; 5 jazykov, predvolená čeština. Oficiálne otvorenie plánované na **1. 12. 2026**. |
| TEST web | **V prevádzke na `rentulo.eu`** | Vetva `main`, samostatný Supabase/Stripe TEST, `noindex`. |
| PROD web | **Nasadený na `rentulo.com`, verejný prístup povolený 27. 11.** | Vetva `production`, Vercel `rentulo-prod`, samostatný Supabase PROD; Preview chránené. `noindex` až do oficiálneho launch rozhodnutia. Verejné sprístupnenie pre test nie je oficiálny štart. |
| Rezervácie, PIN, storno, refundy, `no_show`, predĺženia | **Implementované; vykonané čiastkové testy** | Výsledok kompletného živého českého PROD end-to-end testu **ČAKÁ na potvrdenie**. Nezamieňať testy jednotlivých častí za celý proces. |
| Stripe Connect, výplaty | **Technická integrácia a účty kontrolované** | Skutočné čerpanie/výplata na CZ teste **ČAKÁ na potvrdenie**. Prenajímateľ dostáva transfer až po potvrdenom vrátení (okrem `no_show`). |
| Transakčné e-maily, monitorovanie | **Nasadené a samostatne testované** | PROD notifikačné Edge Functions aktualizované 12. 11.; reálny review invite **ČAKÁ** na kvalifikovaný prenájom. |
| Produkčné SMS BulkGate | **Aktívne / doručenie nepotvrdené** | Schválená aktivácia 30. 11. 2026, API a kredit potvrdené, Office zobrazuje SMS aktívne. Prvé doručenie overiť pri skutočnej rezervácii. |
| GDPR a obchodné podmienky V1.0 | **Pripravené, právne finálne skontrolované a nasadené** | 5 jazykov, účinnosť **od 1. 12. 2026**, evidencia súhlasu v DB. |
| Technické SEO 19A–19C | **Nasadené do PROD 10. 11.** | PR #157, PROD SQL 19B2/19B3 vykonané, SSR/sitemap; zapnutie indexovania **19D ČAKÁ** na štart. |
| POHODA | **Technický export XML/CSV pripravený** | Testovacia metodika a produkčný podklad; reálny import, potvrdenie účtovníčkou a skutočné transakcie **ČAKAJÚ**. |
| Hodnotenia platformy Rentulo | **TEST aj PROD nasadené 12. 11.** | PR #168–170 (TEST), #171 (PROD), SQL + dve Edge Functions PROD, stránka PROD zobrazená bez recenzií. Reálna pozvánka a následná moderácia po českému prenájmu **ČAKAJÚ**. |
| Automatické testy pred PROD hodnoteniami | **931/931 úspešných; 0 chýb** | Zdokumentovaný lokálny beh 12. 11. na vetve pripravujúcej PR #171, 3/3 GitHub/Vercel checks. Nie runtime dôkaz budúceho prenájmu. |
| Automatické testy zmeny štatistiky používateľov | **Rentulo 936/936 a Office 309/309 PASS (27. 11.)** | PR #189 a Office PR #31. Doložené pred zlúčením; nie dôkaz reálneho plateného prenájmu. |
| Rentulo PROD → Office, štatistika | **NASADENÉ / ROZŠÍRENÉ 27. 11.** | `office-platform-stats`: aktívni používatelia, ponuky, rezervácie, deň/celkovo. PR #189 (`a144d9e7`), Office PR #31 (`2a0bb16`), Office Production. Historický smoke test 18. 11.: agregáty 0/0, 4/4 cronov + worker; expirácia rezervácií neoverená. |
| Rentulo PROD → Office, bod 3 | **AKTÍVNE / FUNKČNE OVERENÉ 15. 11.** | PROD outbox migrácia APPLIED/DO NOT RERUN, monitor Edge Function v5, existujúci cron každých 5 minút; syntetická udalosť doručená na prvý pokus do Office DB a nezávisle overená. Vtedajší test overil technický prenos, nie používateľské workflow Office. |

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
| Stripe | TEST | oddelené LIVE nastavenia, finálny reálny český test čaká na vyhodnotenie |
| Verejný prístup | oddelené testovacie prostredie | povolený 27. 11. na produkčnej doméne; Preview zostalo chránené |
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
- **Výsledok skutočného end-to-end platobného testu v ČR zostáva otvorený.** Neopakovovať už overené nastavenia Stripe Connect, identity či bankového spojenia bez konkrétneho nového incidentu; pri vyhodnotení CZ testu overiť fyzickú udalosť, webhook, refund (ak je relevantný), transfer a následný bankový payout.

## 5. Komunikácia, notifikácie a crony

- **Resend:** rezervačné e-maily, prevádzkový odosielateľ **`rentulo@rentulo.com`**, konkrétne CTA podľa akcie, jazyky CZ/SK/EN/DE/PL. Supabase Auth šablóny fungujú nezávisle od rezervačného workeru; potvrdenie e-mailu môže byť dvojstupňové (starý aj nový e-mail).
- **Outbox:** `public.reservation_notification_deliveries`, e-mailová evidencia `public.reservation_email_deliveries`. `process-reservation-notifications` spracúva frontu, `send-reservation-email` e-mailové udalosti; serverová autorizácia, retry a zabezpečené deduplikácie. Nie každá udalosť má oboch príjemcov; príjemca sa určuje podľa obchodnej akcie.
- **SMS BulkGate:** používateľský opt-in a bezpečná normalizácia čísla. Produkčné reálne SMS sú aktívne od 30. 11. 2026; prvé doručenie overiť pri skutočnej rezervácii. TEST má povinný allowlist. Nezasahovať do nastavení bez schválenia.
- **Plánovanie:** databázové Supabase crony riešia frontu notifikácií, retry výplat, platené `no_show`, follow-up vrátení, expiráciu a upomienky; **cron-job.org** je externý monitor, nie druhý odosielací worker. TEST a PROD majú samostatné ciele a secrets. História úspešných kontrol je z októbra/novembra; nevyvodzovať nepretržitý budúci beh zo starého screenshotu.
- Pri probléme: najprv čítať stav existujúceho konkrétneho jobu/outbox riadku a poslednú chybu, **nevytvárať ďalšie crony** ani nenavrhovať znovu celé testovanie, keď stačí nájsť príslušný incident.

## 5.1. Rentulo PROD -> Rentulo Office (bod 3, 15. 11. 2026)

**HOTOVÉ – technické spojenie, nie dôkaz kompletného používateľského workflow.** Rentulo PROD zachytáva len vybrané prevádzkové problémy cez existujúce DB triggery do `rentulo_office_event_outbox`, odosiela ich z existujúcej Edge Function `monitor-reservation-notifications-prod` (nasadená verzia 5 v čase overenia) pri úspešnom behu `rentulo-prod-notification-monitor-5min` (aktívny, každých 5 minút). Prenos ide cez zabezpečený HTTPS endpoint s Vercel Protection Bypass + HMAC do samostatnej Office tabuľky `office_rentulo_events` (`source_environment=prod`). **Nič sa neposiela z Rentulo TEST.**

- GitHub Rentulo: PR #174 (`7008191`) a #175 (`fb75751`) zlúčené do `production`. Aktuálna technická evidencia: [Office PROD udalosti](docs/RENTULO_OFFICE_PROD_EVENTS_APPLIED.md).
- SQL vytvorené raz v `tfvgxrdjrpicgtvovehl` 15. 11. 2026: `20261115090000_office_event_outbox_PROD_APPLIED.sql`, **APPLIED / DO NOT RERUN**. Office prijímacia databáza bola aplikovaná samostatne; žiadne opakovanie SQL.
- Spustené a aktívne pri overení: `RENTULO_OFFICE_EVENTS_ENABLED=true` v Supabase PROD; `OFFICE_RENTULO_PROD_EVENTS_ENABLED=true` v Office Vercel Production. Tajné hodnoty, PIN, kontakty ani Stripe ID sa neposielajú.
- Produkčný smoke test bez vytvorenia reálnej rezervácie: `smoke:office-prod:20261115:01` (`platform_incident`, `resolved`, `normal`, `OFFICE_SMOKE_TEST`). Zdroj `sent` pri `attempt_count=1`; Office DB nezávisle potvrdila prijatie 15. 11. 2026 o **10:55:04 UTC**. **Nie je to test všetkých zdrojových triggerov ani skutočného incidentu.**
- Názov technického typu `platform_incident` v syntetickej udalosti neznamená vytvorený reálny incident. Pri spracovaní v Office vylúčiť `smoke:` / `OFFICE_SMOKE_TEST`. V okamihu overenia 15. 11. sa ukladali **iba udalosti**, bez tvorby Prípadov, Úloh, zvončeka alebo dashboardu. Tento historický stav nepopisuje aktuálne používateľské workflow Office.
- Žiadny nový cron, zmena obchodného procesu, zákazníckych e-mailov či Stripe. Ďalšie Office etapy sa dokumentujú v `EBBI-SK/rentulo-office`, nie opakovaním už vykonanej integrácie Rentulo PROD.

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

**Ešte neoverené (neprezentovať ako hotové):** výsledok reálneho PROD prenájmu v ČR, po ňom vznik jednej plánovanej pozvánky +24 h, jej reálne doručenie, odoslanie používateľskej recenzie a následné neutrálne zverejnenie na PROD. Bez vytvárania falošných recenzií na produkcii.

## 7. SEO a vizuál (body 19A–19D)

- Produkčný balík **19A–19C** bol 10. 11. 2026 nasadený do PROD cez **PR #157**; zahŕňa technické SEO, aktualizáciu homepage, kategórie/podkategórie/mestá, dynamickú sitemap, `canonical`, Open Graph, JSON-LD, interné odkazy, optimalizáciu fotografií, rozdelenie jazykových dát a **SSR prvých štyroch verejných výsledkov** pri nefiltrovanom dopyte. Testované aj SEO stĺpce `public_offers.subcategory_slug` / `seo_city_slug` v samostatných PROD migráciách.
- Doložená hodnota Lighthouse **Performance 99 / LCP 2,3 s** patrí TEST meraniu, **nie PROD garancii**.
- **19D ČAKÁ na schválené spustenie:** verejný prístup pre skúšobný test bol povolený 27. 11.; až v deň schváleného oficiálneho štartu odstrániť `noindex` iba z PROD, preveriť `robots.txt`, kanonické URL, sitemap, Google Search Console a začať sledovať indexáciu/CWV. TEST a preview musia zostať `noindex`. Neopakovať sprístupnenie, ak sa nastavenie nezmenilo.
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
| Office agregáty | `supabase/functions/office-platform-stats/index.ts`, `core.mjs`, `tests/office-platform-stats.test.mjs` |
| Testy | `npm test` = Node test suite; `npm run build` = statický predvolený TEST build |

**Nedávať do ZIP/repa:** `.env`, service role/API secrets, exporty používateľov, bankové výpisy, Stripe finančné reporty s osobnými údajmi, súkromné XML/CSV, tokeny či DB backupy. Verejný Supabase publishable key nie je service role; prístup riadia RLS a backend. Fotografie a presné pickup kontakty majú vlastné súkromné pravidlá a po `paid` prístupové brány.

**Build a deploy sú oddelené:** `npm run build` predvolene vytvorí TEST `dist`; na PROD treba skutočné Vercel Production environment variables. Git merge nespúšťa Supabase SQL ani Edge Function deploy. Pri PROD migrácii najprv správny projekt/ref, konkrétny súbor, potrebný preflight podľa release runbooku a **výslovný súhlas**. Nikdy nespúšťať všetky historické migrácie paušálne.

**Pri incidente:** najprv identifikovať konkrétnu rezerváciu a dôkaz (`status`, dôvod, Stripe PaymentIntent/charge/transfer/refund, outbox/log, posledný worker error); zmeny vykonať iba cielene, append-only audit ponechať. Neobchádzať zámky, neprepisovať fyzické vrátenie alebo finančné stavy ručne len na „opravu obrazovky“. Pri vážnej produkčnej chybe je možné pozastaviť prístup a obnoviť posledný overený Vercel deployment; samostatné DB a Stripe účinky vyžadujú vlastný postup obnovy, Git rollback ich automaticky nevráti.

## 11. Zostávajúce kroky pred oficiálnym štartom (bez opakovania hotového)

1. **Vyhodnotiť reálny český end-to-end test:** verejné sprístupnenie `rentulo.com` pre návštevníkov bez účtu Vercel bolo vykonané 27. 11.; Preview zostalo chránené a PROD `noindex` sa ponecháva až do oficiálneho spustenia. Po samostatnom teste kolegov v ČR skontrolovať skutočné vytvorenie ponuky/rezervácie, úhradu českou kartou, PIN a prevzatie, potvrdené vrátenie, Stripe owner transfer a následné vyplatenie. Vyhodnotiť aj zrozumiteľnosť. Zapísať prípadné rozdiely; neopakovať bez dôvodu už potvrdené interné testy. Výsledok zatiaľ nie je potvrdený.
2. **Hodnotenie po skutočnom prenájme:** až po legitímnej novej dokončenej rezervácii overiť vytvorenie jednej pozvánky +24 h, doručenie, autorizované vloženie, stav `pending`, moderovanie a zverejnenie. Netvoriť ani nevystavovať falošné produkčné recenzie.
3. **BulkGate:** schválená aktivácia, konfigurácia, kredit a monitoring dokončené 30. 11. 2026; overiť prvé reálne doručenie SMS pri skutočnej rezervácii. Nevytvárať umelé účty ani rezervácie v PROD.
4. **Prevádzkový štart – plán 1. 12. 2026:** odstrániť/nezobrazovať testovacie údaje podľa schváleného plánu, potvrdiť finálne produktové/platobné a komunikačné podmienky, skontrolovať už skôr povolený verejný prístup, právnu účinnosť a kontakty. Nie je to opakovanie technického auditu; len posledná cielená launch kontrola.
5. **SEO 19D v deň schváleného štartu:** odstránenie `noindex` len z `.com`, sitemap a Search Console; `.eu` a preview ponechať neindexované. Verejný prístup znovu nemeniť bez konkrétneho dôvodu.
6. **POHODA po reálnych transakciách:** export skutočných finančných údajov, kontrola účtovníčkou a skúšobný import (najprv na kópii účtovníctva); nenechať to blokovať technicky hotové časti Rentula bez novej zákonnej požiadavky.

**Neriešiť znova bez novej chyby:** úspešne ukončené GitHub PR, základné Vercel projektové prepojenie, sprístupnenie PROD z 27. 11., staré cron nastavenia, staré TEST rezervácie, povolenia na posielanie notifikácií, interné Stripe nastavenia alebo dnes už dokončené právne verzie. Nové overenia iba tam, kde ešte neexistuje dôkaz *skutočnej produkčnej udalosti*.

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
| **15. 11.** | **Rentulo PROD → Office, BOD 3** | PR #174 a #175, jednorazová SQL fronta APPLIED/DO NOT RERUN, produkčná Edge Function v5, zabezpečené doručenie syntetickej udalosti `smoke:office-prod:20261115:01` na prvý pokus a prijatie v Office DB 10:55:04 UTC. |
| **27. 11.** | **Sprístupnenie PROD pre český skúšobný test** | Prístup na `rentulo.com` bez Vercel prihlásenia, Preview chránené, `noindex` ponechať do štartu. Výsledok plateného prenájmu zatiaľ nepotvrdený. |
| **27. 11.** | **Agregát aktívnych používateľov** | Rentulo PR #189, merge `a144d9e7`, 936/936 PASS, aktualizovaná Edge Function; Office PR #31, merge `2a0bb16`, 309/309 PASS, existujúci Prehľad Production rozšírený o používateľov. |

**Dokumentačný princíp:** tieto dve hlavné `.md` súbory sa majú aktualizovať pri významnom rozhodnutí alebo nasadení. Konkrétny dátum, vetva, PR/commit, či išlo o TEST alebo PROD, vykonaná SQL/funkcia a to, čo ešte čaká na reálny test, musia byť napísané jednoznačne. Detailné staré testovacie logy nie je potrebné pravidelne prepisovať alebo opätovne vykonávať; sú zachované v Git histórii a špecializovaných runbookoch.
