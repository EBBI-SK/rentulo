# Rentulo V1 – BOD 02 / ETAPA 1: GDPR, DSA a bezpečnostné evidencie

**Dátum prípravy:** 20. 10. 2026
**Rozsah:** iba Supabase TEST `vspposovhdgvbeukoivh` / `rentulo.eu`. PROD (`rentulo.com`) **bez zásahov**.
**Stav k 20. 10. 2026:** PR #31 úspešne zlúčený do `main`; migrácia bola **manuálne nainštalovaná do Supabase TEST** a následne kontrolami potvrdených 5 RLS registrov, 3 aktívne triggery, vypnutá GDPR mazacia brána. **ZIP sám nič nenasadil; PROD zostáva nedotknutý.** Registračný live end-to-end TEST bude súčasťou spoločného finálneho preverenia.
**Prevádzkovateľ:** EBBI s. r. o.; GDPR `policy@rentulo.com`; DSA a všeobecné podnety `rentulo@rentulo.com`.

## 1. Rozsah a čo presne sa nainštaluje

Jedna TEST-only SQL migrácia `supabase/migrations/20261020170000_bod02_v1_compliance_registry_TEST.sql` zavádza päť **interných** tabuliek:

| Tabuľka | Účel | Používa sa v etape 1 |
| --- | --- | --- |
| `gdpr_terms_acceptances` | Nemenný serverový záznam o tvrdení pri novej registrácii: verzia obchodných podmienok, verzia zobrazeného GDPR oznámenia, jazyk, čas | Automaticky iba pre **nových** používateľov, ktorých registrácia obsahuje tri výslovné potvrdenia |
| `gdpr_subject_requests` | GDPR žiadosti prijaté e-mailom a ich vybavenie | Ručne, cez interný SQL Editor |
| `dsa_content_notices` | DSA oznámenia o údajne nezákonnom obsahu, rozhodnutia a prípadné opravné podanie | Ručne, cez interný SQL Editor |
| `gdpr_security_incidents` | Incidenty, posúdenie rizika, opatrenia, prípadné oznámenia úradu/osobám | Ručne, cez interný SQL Editor |
| `gdpr_legal_holds` | Odôvodnené pozastavenie čistenia konkrétneho profilu, ponuky alebo rezervácie | Ručne; dátum ďalšej kontroly najneskôr do 6 mesiacov |

- Všetkých päť tabuliek má **RLS zapnuté** a prístupy pre `anon`/`authenticated`/`PUBLIC` odobraté. Na ručné zápisy prevádzkových registrov je určený iba dôveryhodný serverový účet alebo SQL Editor s administrátorským prístupom.
- Záznamy prijatia podmienok zapisuje **len trigger na `auth.users`**; `service_role` má iba `SELECT`, nie priame právo zápisu. Pokus o neskorší UPDATE/DELETE je zablokovaný triggerom aj pre privilegovaného operátora. Kontrolovaná retencia tejto evidencie je samostatná téma etapy 2.
- Záznam obsahuje čas servera a serverom určenú testovaciu verziu `1.0-test-2026-10-20`, nie čas alebo verziu, ktorú by mohol ľubovoľne určiť klient. Registrácia so zastaranými verzovacími údajmi sa odmietne; používateľ musí načítať aktuálnu registračnú stránku.
- Historické účty **nebudú spätne označené za súhlasiace**. Priamo cez Auth API môže byť používateľ vytvorený bez tvrdenia o potvrdení; potom sa nevytvorí audit prijatia. **To nie je automaticky dôkaz neplatnosti účtu ani kryptografický dôkaz kliknutia.** Pred PROD bude treba osobitne overiť/uzavrieť všetky alternatívne registračné cesty a verzie dokumentov (etapa 3).
- Skratka `terms_privacy_accepted` vo vstupných metadátach znamená **potvrdenie oboznámenia sa s informačným dokumentom**, nie univerzálny GDPR súhlas na spracúvanie údajov.
- Nevytvára sa cron, verejný GDPR formulár, automatické odpovede, export osobných údajov ani pravidlo mazania. **Existujúca brána GDPR čistenia zostáva OFF.**
- Migrácia nezasahuje do Stripe, PIN, rezervácií, platieb ani existujúcich záznamov. Sledovanie retenčných lehôt z 16 schválených pravidiel patrí do etapy 2; jazykové znenia, GPS a webové závislosti do etapy 3.

## 2. Manuálna prevádzka – GDPR žiadosti

1. Prijímať e-mail na `policy@rentulo.com`, zaznačiť skutočný `received_at`, typ žiadosti a minimum kontaktov do `gdpr_subject_requests`. Nepresúvať celú e-mailovú komunikáciu vrátane nadbytočných príloh do databázy.
2. Identitu overovať primerane a iba v rozsahu potrebnom na ochranu údajov; nevyžadovať automaticky občiansky preukaz. Do evidencie zapísať `identity_verified_at`, nie kópie dokladov.
3. **Odpovedať bez zbytočného odkladu, spravidla do jedného kalendárneho mesiaca od prijatia.** V odôvodnených prípadoch možno predĺžiť najviac o ďalšie dva mesiace; o predĺžení a dôvode treba informovať v pôvodnej mesačnej lehote (čl. 12 ods. 3 GDPR). Súhrnný limit je tri mesiace.
4. Každú žiadosť vecne posúdiť podľa príslušného práva (prístup, oprava, výmaz, prenosnosť, obmedzenie, námietka). Žiadne automatické vymazanie finančných/právnych dokladov. Zaznačiť `responded_at`, stručný `decision_reason` a konečný `status`.
5. Osobné údaje ani UUID skutočných osôb nekopírovať do GitHub issue/PR, testov ani screenshotov.

**Bezpečná prevádzková kontrola lehoty (iba dôveryhodný SQL Editor):**

```sql
SELECT id, request_kind, status, received_at,
       coalesce(extended_until, received_at + interval '1 month') AS deadline,
       (coalesce(extended_until, received_at + interval '1 month') < now()) AS overdue
FROM public.gdpr_subject_requests
WHERE status NOT IN ('closed','refused')
ORDER BY received_at;
```

Výpis obsahuje interné identifikátory žiadostí, nie osobné kontakty; bežným používateľom sa nesprístupňuje.

## 3. Manuálna prevádzka – DSA podnety

1. Na `rentulo@rentulo.com` prijať označenie ponuky (URL/číslo), vysvetlenie údajnej nezákonnosti a kontakt oznamovateľa, pokiaľ ho uviedol. Zaznačiť `received_at`.
2. Keď má oznamovateľ elektronický kontakt, **bez zbytočného odkladu potvrdiť prijatie** a zaznačiť `acknowledged_at` (čl. 16 DSA). Priebežne preveriť obsah a prípadné dôkazy.
3. Pri zásahu alebo zamietnutí rozhodnúť bez svojvôle, s uvedením dôvodu. Zaznačiť `decided_at`, `decision_reason`, `status` a `notified_at` po doručení oznámenia dotknutým osobám v potrebnom rozsahu. Vždy osobitne posúdiť povinné odôvodnenie a opravné prostriedky (čl. 17 DSA).
4. Námietku alebo ďalšie opravné podanie zaznamenať bez straty pôvodného rozhodnutia. Rozsah formálneho interného systému sťažností podľa čl. 20 závisí od uplatniteľnosti výnimky pre mikro-/malé podniky; tým **nie je vylúčené** nahlasovanie podľa čl. 16.
5. Prístup k nahlasovaniu už existuje cez `kontakt.html` a odkaz v detaile ponuky. Etapa 1 zavádza evidenciu, nie samostatný helpdesk.

## 4. Bezpečnostný incident / únik údajov

1. Bezodkladne zastaviť ďalšiu škodu: obmedzenie účtu/tokenu, rotácia kľúča, izolácia, zachovanie potrebných dôkazov. Pri práci s TEST/PROD rozlišovať projekty.
2. Zapísať `detected_at`, opis, osoby/záznamy dotknuté incidentom v minimálnom rozsahu, dôsledky a opatrenia; riziko klasifikovať ako `unlikely`, `risk`, `high_risk` alebo dočasne `under_review`.
3. Ak porušenie ochrany osobných údajov pravdepodobne predstavuje **riziko** pre práva a slobody osôb, oznámiť príslušnému dozornému orgánu pokiaľ možno do **72 hodín od toho, ako sa prevádzkovateľ o porušení dozvedel**, a pri omeškaní uviesť dôvod (čl. 33 GDPR). Pri **vysokom riziku** informovať dotknuté osoby bez zbytočného odkladu, ak sa neuplatní zákonná výnimka (čl. 34).
4. Aj neoznamovaný incident zdokumentovať spolu s odôvodnením. Zapísať `contained_at`, `authority_notified_at`, `subjects_notified_at`, `decision_reason`, nápravné opatrenia a `closed_at`.
5. Ak právny dôvod uchovania dôkazov trvá, pridať úzky záznam `gdpr_legal_holds` so stručným dôvodom, konkrétnou rezerváciou/ponukou/profilom a šesťmesačnou kontrolou. Záznam právneho pozastavenia **nie je povolením neobmedzeného uchovávania**.

**Kontrola otvorených incidentov (administrátorský SQL Editor):**

```sql
SELECT id, risk, detected_at,
       detected_at + interval '72 hours' AS orientacna_72h_hranica,
       authority_notified_at, closed_at
FROM public.gdpr_security_incidents
WHERE closed_at IS NULL ORDER BY detected_at;
```

Pozor: hranica je kontrolná pomôcka; zákonný okamih začiatku lehoty sa viaže na **zistenie porušenia**, nie automaticky na každý technický alarm.

## 5. Prvotná kontrola potreby DPIA a DPO (V1)

- **DPIA / čl. 35 GDPR:** V aktuálnom V1 ide o sprostredkovanie C2C prenájmu, spracúvanie bežných kontaktných, lokačných a platobných metadát, bez plánovaného rozsiahleho automatizovaného rozhodovania, rozpoznávania tvárí či systematického sledovania verejných priestorov. Na základe tohto opisu sa **zatiaľ nepreukázal spúšťač povinnej DPIA**, nejde však o právnu záruku. Pred nasadením PROD skontrolovať skutočný rozsah, dostupnú verejnú mapu a príslušné zoznamy vysoko rizikových spracovaní dozorného orgánu. Ak sa spúšťač objaví, DPIA vykonať **pred** spustením takejto funkcie.
- **DPO / čl. 37 GDPR:** EBBI nie je verejný orgán; podľa známej podoby V1 nie je hlavnou činnosťou rozsiahle spracúvanie zvláštnych kategórií údajov ani rozsiahle pravidelné a systematické monitorovanie jednotlivcov. Zatiaľ sa preto **nepreukázala zákonná povinnosť menovať DPO**; zodpovednosť za GDPR zostáva EBBI. Zmeniť záver, ak sa zmení povaha alebo rozsah spracúvania.
- **Čl. 30 GDPR:** základný register spracovateľských činností je uvedený priamo v nasledujúcej časti. Konkrétne zmluvné postavenie externých poskytovateľov a medzinárodné prenosy sa ešte overia pri záverečnej kontrole dodávateľov v etape 3.

| Riziko V1 | Opatrenie dostupné/požadované | Zvyšná kontrola |
| --- | --- | --- |
| Neoprávnené čítanie rezervácií a kontaktov | RLS, oddelené TEST/PROD, kontakty až po platbe | Preveriť RLS a role na nových aj existujúcich tabuľkách |
| Strata alebo únik prihlasovacieho tokenu | Supabase Auth, MFA pre administrátorov | Nevkladať kľúče do repozitára alebo logov |
| Duplicitná Stripe udalosť/platba | Webhook idempotencia a stavové kontroly | Pri retencii neodstraňovať ochranné identifikátory |
| Neoprávnené zobrazenie presnej adresy/GPS | Presné miesto až po zaplatení; verejná mapa približná | Oprava automatického GPS a URL vo fáze 3 |
| Nesprávne vymazanie údajov a dôkazov | Existujúca GDPR brána OFF; právne pozastavenia | Samostatná fáza 2, TEST dry-run a kontrola dátumov |
| Chyby poskytovateľov a zálohy | Evidencia výpadkov a incidentov, retry worker | Zmluvy a skutočné retenčné lehoty dodávateľov: fáza 3 |
| Neoprávnený prístup k interným registrám | RLS bez public politík a odobraté granty | Overiť SQL kontrolami a manuálnym TEST pokusom |

**Záver etapy 1:** nepovažovať informačný register sám osebe za celé GDPR/DSA compliance. Ide o konkrétnu technickú a procesnú časť BODU 02; na jej uzavretie je nutný úspešný CI, inštalácia TEST SQL a test nového TEST signupu. Schválené retenčné pravidlá sa implementujú v etape 2, zvyšná kontrola dodávateľov a publikovaných textov v etape 3. **PROD nikdy nepreberá túto TEST-only migráciu automaticky.**


## 6. Register spracovateľských činností podľa čl. 30 GDPR – Rentulo V1

**Prevádzkovateľ:** EBBI s. r. o., Rybničná 11, 831 07 Bratislava, SR, IČO 46 306 374. **Kontakt:** `policy@rentulo.com`.
**Kategórie dotknutých osôb:** návštevníci, registrovaní súkromní prenajímatelia a nájomcovia, oznamovatelia, osoby dotknuté incidentmi.
**Všeobecné technické a organizačné opatrenia:** Supabase Auth a RLS, oddelené databázy TEST/PROD, MFA na administrátorské účty, obmedzenie prístupu k osobným kontaktom do zaplatenia rezervácie, bezpečné spracovanie PIN, autentifikované Edge Functions, auditné a kontrolné záznamy; ich reálne nasadenie pravidelne kontrolovať.

| Činnosť / účel | Údaje a osoby | Predpokladaný právny základ | Príjemcovia / lehota |
| --- | --- | --- | --- |
| Registrácia a správa účtu | Používatelia: meno, e-mail, telefón, adresa, identifikátory Auth, jazyk, prijatie podmienok | Zmluva a bezpečnostný oprávnený záujem | Supabase, Vercel; počas účtu, po zrušení iba nevyhnutné právne dôkazy (pravidlá 1, 10, 14) |
| Zverejnenie ponúk a fotografií | Prenajímatelia: názov, opis, fotografie, cena, približná lokalita | Zmluva | Supabase Storage, Vercel, návštevníci; počas ponuky, nepotrebné fotografie do 30 dní po vysporiadaní (pravidlo 8) |
| Rezervácia, PIN, prevzatie a vrátenie | Nájomca a prenajímateľ: účastníci, termíny, kontakty, miesto prevzatia, stavy, PIN dôkaz | Zmluva, ochrana nárokov | Účastníci rezervácie, Supabase; nepotrebné kontakty po 90 dňoch, história spravidla 3 roky, s výnimkami (pravidlá 1–3, 6, 9) |
| Platby, provízie, refundy a výplaty | Používatelia: číslo rezervácie, sumy, Stripe identifikátory, finančné doklady | Zmluva, právna povinnosť, oprávnený záujem | Stripe, príslušné úrady a účtovník; podľa konkrétneho účelu, účtovných/daňových povinností a nárokov (pravidlo 7) |
| Prevádzkové e-maily, SMS a notifikácie | Používatelia: kontakt, stav doručenia, obsah prevádzkovej udalosti | Zmluva, oprávnený záujem, prípadne právna povinnosť | Resend, BulkGate, Supabase; prevádzkové oznámenia 90 dní, bežné doručovacie metadáta 12 mesiacov, nevyhnutné dôkazy dlhšie (pravidlá 4–5) |
| Lokalizácia a geokódovanie | Návštevníci: prechodná poloha zariadenia; prenajímatelia: adresa ponuky a mapové súradnice | Vyžiadaná funkcia služby, podľa konkrétnej činnosti príslušný právny základ | Mapové/geokódovacie služby, Supabase; poloha návštevníka bez trvalého profilu, ochranu URL treba dokončiť (pravidlo 13) |
| Hodnotenia a ochrana pred podvodmi | Účastníci rezervácií: hodnotenia, bezpečnostné stavy, základné identifikátory | Zmluva, oprávnený záujem | Používatelia a Supabase; po účte iba neidentifikujúce hodnotenia, nutné dôkazy podľa nároku (pravidlá 6, 8–9) |
| GDPR žiadosti a moderácia podľa DSA | Žiadatelia, oznamovatelia, dotknutí používatelia: kontakt, dôvod a výsledok konania | Právna povinnosť a ochrana nárokov | Poverené osoby EBBI, prípadne príslušný úrad; do ukončenia účelu a primeranej preukaznej lehoty (pravidlá 14, 16) |
| Bezpečnostné incidenty, logy, monitoring a TEST | Používatelia a technické identifikátory: chyby, PIN pokusy, servisné udalosti | Oprávnený záujem, bezpečnostná/právna povinnosť | Supabase, Vercel, cron-job.org a príslušní dodávatelia; bežné logy 90 dní, PIN pokusy 30 dní, skutočné TEST údaje do 30 dní po teste, incidenty podľa účelu (pravidlá 6, 11, 15) |

**Medzinárodné prenosy a príjemcovia:** nie je možné bez preverenia zmlúv a konkrétnych regiónov účtov tvrdiť, že všetci dodávatelia ukladajú/spracúvajú údaje iba v EHP. Pri každom sa preverí miesto spracúvania, poddodávatelia, DPA, prípadné rozhodnutie o primeranosti alebo SCC, až potom sa register doplní o konkrétne záruky. To nie je schválenie neznámeho prenosu.

**Review registra:** minimálne raz ročne, pri podstatnej zmene V1, pri novej kategórii údajov či novom dodávateľovi. Registračné a retenčné lehoty sa čítajú spolu s `docs/BOD02_GDPR_RETENCNA_POLITIKA_V1.md`; jej schválené rozhodnutia budú konsolidované v etape 2. Ide o interný dokument EBBI a nie verejnú databázu osobných údajov.

## 7. Uvoľnenie do Supabase TEST – iba po samostatnom súhlase

1. V lokálnej vetve z `main` rozbaliť štyri súbory tohto ZIP-u; `npm test` a `npm run build`.
2. Skontrolovať diff, vytvoriť PR do `main`, počkať na GitHub CI a potvrdiť merge. **Merge nevykoná SQL migráciu**.
3. Otvoriť **Supabase TEST** so správnym projektovým referenčným ID. Vložiť a vykonať **celý** SQL súbor migrácie. Skript sa pri nesprávnom projekte alebo zapnutej GDPR bráne preruší pred zmenami.
4. Spustiť **iba čítací** súbor `docs/BOD02_ETAPA1_OVERENIE_TEST.sql`. Očakáva sa `je_test=true`; **5 tabuliek** s `rls_on=true`, `anon_can_read=false`, `user_can_read=false`, `backend_can_read=true`; `backend_can_insert=false` iba pri `gdpr_terms_acceptances`, pri štyroch procesných registroch `true`; **3 triggery** s `active=true`; `gdpr_mazanie_povolene=false`. Agregovaný počet testovacích prijatí môže byť pred prvou novou registráciou 0. Neposielať osobné údaje.
5. Zaregistrovať nový fiktívny TEST účet so všetkými tromi potvrdeniami; v administrátorskom SQL Editore overiť agregovaný počet nových auditných záznamov a verziu. Negatívny test so starou verziou podmienok a pokusy o prístup klientských rolí robiť iba v bezpečnom oddelenom TEST scenári, nie priamym zásahom do reálnych údajov.
6. Zaznamenať dôkaz o TEST validácii. Žiadna z evidencií sama neposiela e-mail, nerozhoduje spor ani nemaže údaje. Na PROD sa nesmie nič spustiť bez nového výslovného rozhodnutia.

## Zdroje

- GDPR čl. 12, 30, 33–35, 37: https://eur-lex.europa.eu/eli/reg/2016/679/oj
- DSA čl. 16, 17, 19–20: https://eur-lex.europa.eu/eli/reg/2022/2065/oj


## Doplnenie 1. 12. 2026 – register spracovania overovania totožnosti (finálne predspúšťacie znenie V1.0 – návrh)

**Stav:** právny a prevádzkový návrh pre pripravovaný release. Nie je potvrdením GDPR súladu ani aktivácie LIVE.

| Položka | Návrh / skutočný TEST stav |
|---|---|
| Účel | Jednorazové overenie totožnosti a veku 18+ pred novou rezerváciou alebo zverejnením/aktiváciou ponuky, ochrana pred zneužitím účtov a podvodmi. Stripe Connect je samostatná podmienka výplat prenajímateľa. |
| Prevádzkovateľ | EBBI s. r. o., kontakt `policy@rentulo.com`. |
| Dotknuté osoby | Registrovaní používatelia, ktorí chcú ponúkať alebo požičiavať veci; prípadne osoby s neúspešným overením alebo žiadosťou o preskúmanie. |
| Kategórie údajov | Doklad a údaje z dokladu, vek, selfie/živostné snímky, biometrická šablóna, výsledok porovnania, IP a zariadenie, bezpečnostné signály; minimalizované údaje súhlasu a výsledku. |
| Právny základ | Návrh čl. 6 ods. 1 písm. f GDPR pre potrebnú nebiometrickú kontrolu a prevenciu podvodov (dokončiť LIA); čl. 6 ods. 1 písm. a a čl. 9 ods. 2 písm. a pre dobrovoľnú biometrickú cestu. Vyhodnotiť čl. 22 vzhľadom na blokovanie funkcií. |
| Príjemcovia | Didit podľa DPA, jeho subprocesori, oprávnená podpora EBBI; minimalizovaný stav v Supabase. Žiadny doklad ani selfie sa nezobrazuje iným používateľom. |
| Prenosy | Hlavná infraštruktúra Didit: AWS Írsko. Prevádzkové údaje ďalším subprocesorom aj mimo EHP; pozri maticu DPA a skutočný účet. |
| Lehoty | Pozri `BOD02_GDPR_RETENCNA_POLITIKA_V1.md`, doplnenie z 1. 12. 2026. |
| Opatrenia | Oddelenie TEST/PROD, RLS a serverové RPC, podpísaný webhook, kontrola session/workflow a používateľa, kontrola mena a veku, minimalizované výstupy; žiadne ukladané doklady/selfie v DB. |
| Vlastník procesu | 2. 12. 2026 určený splnomocnený zástupca EBBI (prevádzka Rentulo, podpis DPA); konateľka zastupuje po zaškolení a pridelení oprávnení. Zodpovedá za individuálne overenie, ľudské preskúmanie, odvolanie súhlasu, výmaz a evidenciu rozhodnutí. Menovité poverenie uchovať interne. |

### Evidencia právnych verzií a súhlasov

- Pôvodné znenie V1.0 s uvedenou účinnosťou 1. 12. 2026 zostáva v Git histórii (predspúšťacie snapshoty TEST `f2e111a`, PROD `c44a34a2fd3f326cc1ec955236eeba98e7b44105`). Finálne predspúšťacie znenie zostáva V1.0 s plánovaným dátumom 2. 12. 2026, ktorý sa musí potvrdiť podľa skutočnej účinnosti. Ak sa termín posunie, upraviť všetky jazyky a dátum pred účinnosťou. Pri reálnom prenájme zachovať presné vtedy platné znenie z príslušného nasadenia, aj keď má rovnaké číslo verzie.
- Registračný kontrakt a evidencia `gdpr_terms_acceptances` V1.0 zostávajú nezmenené. Nepotrebujeme nový SQL skript na zmenu čísla verzie. Pred nasadením zaarchivovať presné jazykové znenia a commit; zaznamenať skutočný čas účinnosti/nasadenia a podľa neho aj dôkazy o prijatí. Ak nie je jasné, ktoré znenie bolo prijaté, nepredpokladať prijatie nového znenia.
- Pred zmenou podmienok existujúcim účtom oznámiť nové znenie; pri účtoch používaných na LIVE test zabezpečiť preukázateľné potvrdenie finálneho znenia pred novými úkonmi. Dôkaz zachytiť samostatne s dátumom, jazykom a identifikáciou presného znenia, napríklad archivovaným potvrdením účtu v existujúcom internom registri, bez zmeny starého záznamu. Staré potvrdenie 1.0 nepreukazuje prijatie nového znenia 1.0. Spôsob oznámenia a potvrdenia musí zodpovedať právnym požiadavkám.
- Biometrický súhlas je samostatný. Registrácia a `gdpr_terms_acceptances` ho nepreukazujú. Zvolená cesta: samostatný informovaný súhlas Rentulo, serverový dôkaz času, verzie, jazyka a väzby na reláciu; Didit LIVE má navyše `Biometric consent = Always`. Náhľad Didit uvádza všeobecné maximum 12 mesiacov, skutočné nastavenie relácií je jeden mesiac podľa textov Rentulo. Pri chýbajúcom dôkaze neschváliť biometrický výsledok. Neukladať celé rozhodnutie, doklad ani selfie. Funkčný dôkaz, odvolanie a výmaz v LIVE ešte nepotvrdené.

### Individuálne overenie a ľudské preskúmanie – prevádzkový návrh

1. Žiadosť prijíma `policy@rentulo.com` z e-mailu účtu; autentizovať vlastníctvo účtu primerane a evidovať prijatie, dôvod, termín a vybavenie v existujúcom internom registri/prípade. Nežiadať kópiu dokladu bežným e-mailom.
2. Ponúknuť bezplatnú alternatívu bez automatického biometrického porovnávania, v dostupnom jazyku (napr. dohodnutý bezpečný živý videohovor bez záznamu alebo osobná kontrola). Oprávnený človek vizuálne kontroluje originálny doklad, zhodu mena, vek 18+, platnosť a prítomnosť jeho držiteľa, bez vytvárania biometrickej šablóny alebo ukladania obrazov dokladu. Pri pochybnostiach vyžiadať bezpečnejšie overenie, nie svojvoľne schváliť.
3. Evidovať iba nevyhnutný výsledok, metódu, dátum, oprávneného posudzovateľa, dôvod, referenciu na účet a oznámenie výsledku. Používateľ musí mať možnosť doplniť stanovisko alebo napadnúť rozhodnutie. Výsledok musí mať rovnaký účinok na existujúce brány ponuky/rezervácie ako riadne overenie Didit. Nevytvárať fiktívny Didit záznam, ani priamo ručne neprepisovať `is_verified` na obídenie brán.
4. Pred prvým LIVE overením dokončiť dôveryhodný serverový zápis ľudského výsledku, ochranu pred samoschválením, zneplatnenie pri zmene mena/deaktivácii, ochranu pri paralelnom webhooku a úspešný TEST. Alternatíva musí byť prakticky dostupná bez neprimeranej nevýhody, nie iba odkaz na e-mail.
5. Pri odmietnutí/odvolaní súhlasu neposudzovať odmietnutie ako podvod; zastaviť ďalšie biometrické spracovanie, posúdiť výmaz a existujúci minimálny dôkaz overenia, vybaviť bezpečnú alternatívu a nezasahovať do už vzniknutých záväzkov.

**Blokátor LIVE:** reálne funkčná alternatíva, evidencia súhlasu a preukázateľný postup výmazu nie sú nasadené týmto textovým balíkom.

### 1.–2. 12. 2026 – prevádzkový postup overovania (pripravené pre TEST)

- Jeden stav overenia pre nájomcu aj prenajímateľa. Didit sa otvorí iba po samostatnom výslovnom súhlase zaznamenanom serverom (čas UTC s presnosťou ms, verzia `rentulo-biometric-v1-2026-12-02`, jazyk, účet a väzba na reláciu). Presné znenie piatich jazykov archivovať s commitom vydania. Súhlas nie je súčasťou registrácie. Ručná alternatíva je bezplatná, bez automatického biometrického porovnávania a bez zaznamenávania obrazu či zvuku. Výsledok oboch postupov podlieha kontrole totožnosti, mena a veku 18+.
- **2. 12. 2026:** obsluhu zabezpečuje splnomocnený zástupca EBBI; zastúpenie konateľkou po zaškolení a pridelení potrebných oprávnení. Minimálne každý pracovný deň kontroluje existujúci register `gdpr_subject_requests` aj čakajúci výmaz v `didit_consent_attempts`; pri odvolaní súhlasu koná bez zbytočného odkladu. Na zákaznícke žiadosti reaguje bez zbytočného odkladu, podľa GDPR najneskôr do jedného mesiaca, prípadné predĺženie zdokumentuje. Žiadosti o samotné overenie vybavuje v primeranom čase bez diskriminácie oproti Didit. Funkčnosť kontaktu policy@rentulo.com, bezpečného spojenia a dostupnosti obsluhy je podmienka spustenia. Samotné vytvorenie riadku nie je doručenie e-mailu ani vykonanie výmazu.

**Ručné overenie:** operator v SQL Editore svojho správneho projektu vyhľadá otvorené prípady `decision_reason='didit_manual_review_requested'` a ich aktuálny profil, kontaktuje používateľa na potvrdenom účte, overí kontrolu účtu (napr. jednorazová výzva cez potvrdený kontakt), dohodne osobnú alebo bezpečnú živú kontrolu originálu platného dokladu. Pri vzdialenej kontrole musí byť možné spoľahlivo posúdiť jeho pravosť a totožnosť; inak sa pokračuje osobne alebo iným rovnako spoľahlivým spôsobom. Nevyžadovať dokument alebo selfie e-mailom, neukladať kópiu, nenahrávať hovor, neukladať číslo dokladu/dátum narodenia. Po skutočnom overení kontroly účtu evidovať `identity_verified_at` v existujúcom prípade; zaznamenať pozorovaný `profiles.updated_at` pri kontrole. Iba oprávnený operátor po overení platnosti originálu, zhody mena a plnoletosti vykoná `public.complete_didit_test_manual_review(case_id, reviewer_id, observed_updated_at, approved, document_valid, adult_confirmed, name_matches)` v TEST SQL Editore ako postgres. Parametre sú skutočné zistenia, nie predvolené TRUE. Pri zamietnutí sa oznámi zrozumiteľný dôvod a možnosť preskúmania, prípad uzavrieť až po skutočnej odpovedi (`responded_at`). Zmenu mena alebo deaktiváciu rieši existujúca ochrana profilu; stará kontrola už neodomkne účet.

**Výmaz a odvolanie:** po žiadosti sa dotknuté relácie zneplatnia pre ďalšie rozhodovanie, nedokončené overenie sa zruší. Minimálny už potvrdený výsledok sa neposudzuje ako biometrická šablóna; jeho ďalšiu nevyhnutnosť posúdi prevádzkovateľ na samostatnom právnom základe. Ak používateľ žiada výmaz aj tohto dôkazu, posúdiť ho samostatne. Pre prebiehajúce vytvorenia relácie treba skontrolovať aj prípadné neznáme ID. Záznamy čakajúce na výmaz:

```sql
select user_id, session_id, workflow_id, erasure_requested_at, erasure_case_id
from public.didit_consent_attempts
where erasure_requested_at is not null and erasure_confirmed_at is null
order by erasure_requested_at;
```

Pred vykonaním výmazu u Didit preveriť aktívne právne pozastavenia k osobe, jej ponukám aj rezerváciám a právne povinnosti; nevymazávať zadržaný dôkaz bez individuálneho posúdenia. V správnom Didit Sandboxe vyhľadať relácie podľa presného `rentulo-test:<user_id>` aj evidovaných session ID (nikdy podľa samotného mena). Staršie relácie bez lokálneho súhlasu sa neobnovujú; overiť aj provider-side relácie bez lokálneho ID, doriešiť prípadné súbežné vytvorenie. V konzole odstrániť všetky dotknuté relácie, obrázky, video a biometrické šablóny; overiť potvrdenie poskytovateľa. Nezamieňať neprístupný odkaz alebo chybu s úspešným výmazom. Až po skutočnom potvrdení, kontrole všetkých dotknutých relácií a šablón a dobehne všetkých rozpracovaných požiadaviek vykonať `public.confirm_didit_test_erasure(user_id, reviewer_id, all_sessions_checked, templates_checked)` ako postgres. Ak provider ešte spracúva žiadosť alebo chýba dôkaz, stav ponechať čakajúci. Zaznamenať výsledok do existujúceho GDPR prípadu, informovať zákazníka a uzavrieť až po odpovedi. Pri deaktivácii či výmaze profilu zostáva obmedzený identifikátor na vykonanie provider-side výmazu; neexportovať ho do verejného repozitára ani bežného chatu.

**Nasadenie a kontrola:** SQL `docs/sql/didit_identity_privacy_TEST.sql` patrí iba do TEST projektu. Overí referenciu projektu, predchádzajúce funkcie a neprítomnosť schválených historických TEST relácií. Po transakčnom nasadení aktualizovať `create-didit-session`. Stará Edge Function nevie zapísať reláciu bez súhlasu a nové UI bez nových príznakov neumožní otvoriť Didit. V TEST vykonať cielený test checkboxu, nebiometrickej žiadosti a výmazu; funkčné odblokovanie overiť iba syntetickým scenárom s konzistentným menom a vekom alebo skutočnou oprávnenou ručnou kontrolou. Žiadne nové skutočné doklady či selfie v Sandboxe. Neoznačovať ručný test za skutočné overenie osoby. SQL zatiaľ nebol vykonaný v PostgreSQL; statické testy nenahrádzajú skutočnú kontrolu migrácie a RLS.

### Doložený stav 2. 12. 2026 – TEST a príprava PROD

- Ručné schválenie: syntetická transakčná skúška existujúcej funkcie (`manual`, `Approved`, `true`), rollback potvrdený (`false`). Skutočná totožnosť nebola týmto testom potvrdená.
- Výmaz: dotknuté Sandbox relácie odstránené; v konzole žiadne príslušné relácie a 0 biometrických šablón. Supabase TEST `pending_erasure = 0`. Ide o potvrdený testovací proces, nie o LIVE výmaz reálnych biometrických údajov.
- Podpísaná DPA, verzia 9. 11. 2026, doložená v archíve EBBI. Čl. 8 upravuje mechanizmy prenosov, čl. 6 aj samostatné spracúvanie Didit, čl. 10 privacy erasure. E-mail o konkrétnych zárukách a rozsahu samostatného spracúvania pri vypnutom model training a fraud network odoslaný 2. 12.; odpoveď a schválenie LIA/DPIA ČAKAJÚ.
- Produkčný kandidát je oddelený od TEST. Na `production` má nové spracovanie serverovú poistku `DIDIT_LIVE_ENABLED`, pred schválením neaktivovať. Produkčné ručné schválenie a výmaz používajú rovnaký existujúci register a funkcie s príponou/označením `live` (`complete_didit_live_manual_review`, `confirm_didit_live_erasure`, `rentulo-live:<user_id>`). Pozri HANDOVER.
- Podľa tohto doplnenia sú uvedené TEST kroky hotové; staršie poznámky o nedokončenom TEST schválení/výmaze sú historické. Právna pripravenosť a funkčnosť PROD nie sú týmto doplnením potvrdené.
