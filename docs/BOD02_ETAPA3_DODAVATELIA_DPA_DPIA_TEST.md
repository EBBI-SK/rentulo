# Rentulo V1 – BOD 02 / ETAPA 3: Dodávatelia, DPA, prenosy a GDPR kontrola

**Pôvodný dátum:** 20. 10. 2026; **aktualizácia Didit:** 2. 12. 2026. **Prevádzkovateľ:** EBBI s. r. o.; `policy@rentulo.com`. **Rozsah:** právne a bezpečnostné podklady pre CZ V1. **Stav jednotlivých dokumentov:** bez dokladu z reálneho účtu **NEOVERENÉ** (nesmie sa nahradiť odhadom). Staršie stavy nižšie sú historické; potvrdenia Didit sú v aktualizovanom doplnení. Táto aktualizácia nepotvrdzuje ostatných dodávateľov.

## 1. Matica dodávateľov – kontrola pred PROD

| Poskytovateľ / účel | Údaje a prístup | Overiť v skutočnom účte / zmluve | Stav dokladu |
|---|---|---|---|
| Supabase (Auth, DB, Storage, Edge) | účty, kontakty, ponuky, rezervácie, logy | región DB, DPA, subprocesori, exporty/zálohy, retention, oprávnenia, prevody mimo EHP | **NEOVERENÉ** |
| Vercel (hosting) | IP, požiadavky, deployment/technické logy | **Pro schválené pre komerčné používanie V1**; pred PROD fakticky aktivovať Pro v účte EBBI a overiť plán, DPA, lokality logov, subprocesorov a retention | **Verejná Pro DPA overená; aktivácia Pro v EBBI účte nepotvrdená** |
| Stripe/Stripe Connect | platby, identity, finančné údaje, refundy | priamo rola Stripe samostatného správcu vs. spracovateľa podľa účelu, dokumentácia, medzinárodné prenosy, doklady | **NEOVERENÉ** |
| Resend (e-mail) | e-mail, obsah transakčných e-mailov, delivery metadata | DPA/rola, región, retenčné nastavenia, subprocesori, ochrana API kľúčov | **NEOVERENÉ** |
| BulkGate (SMS) | mobilné číslo a SMS udalosti | DPA/rola, skutočný SMS routing, operátori/poddodávatelia, retention, možnosť exportu/výmazu | **NEOVERENÉ** |
| cron-job.org (monitoring a plánované volania) | URL funkcií, technické výsledky, prípadne IP | DPA/rola, čo sa loguje do požiadaviek/odpovedí, retention, regióny, tajné tokeny v hlavičkách | **NEOVERENÉ** |
| OpenStreetMap tiles | IP adresa a technické údaje klienta pri mapových požiadavkách | služba a právna rola, pravidlá používania/retencie/transferov, geografická granularita mapy | **NEOVERENÉ** |
| Geoapify EU (adresy a geokódovanie) | ulica, domové číslo, mesto, PSČ; serverové volania z Edge Functions | V1 schválila použitie Geoapify EU endpointu `api-eu.geoapify.com`, DPA verejne existuje; API kľúč musí zostať iba v Supabase Secrets. Pred zapnutím zachovať dôkaz o zmluve/účte EBBI | **Verejná DPA a EU endpoint overené; zmluvný dôkaz EBBI sa doplní pri registrácii** |
| jsDelivr CDN (knižnice) | IP a technické údaje pri načítaní zdrojov | dôvody externého CDN, subprocesori/rola, možnosť self-hostingu, pravidlá bezpečnosti/SRI | **NEOVERENÉ** |
| Google Maps (užívateľský odkaz na trasu) | iba údaje odovzdané po kliknutí na externý odkaz | rozlíšiť samostatného prevádzkovateľa služby; nenahrádzať jeho podmienky naším DPA | **NEOVERENÉ** |

**Postup overenia:** pri každom poskytovateľovi založiť interný doklad: aktuálny dokument/prijaté podmienky DPA, dátum/URL/verzia, zodpovedná osoba, krajiny spracúvania, právna rola, prípadné SCC alebo rozhodnutie o primeranosti, subprocesori a lehoty. Zápis uložiť v zabezpečenom firemnom úložisku, **nie** s kľúčmi alebo osobnými dátami v GitHube. Nevyplnené doklady znamenajú blokátor tvrdenia, že prevádzka PROD už má kompletne právne overených dodávateľov.

## 2. DPIA a DPO – prvotné posúdenie, nie univerzálna výnimka

- **DPIA (čl. 35 GDPR)**: na základe známeho rozsahu V1 (C2C prenájom vecí, bežné kontaktné a lokalizačné údaje, bez rozpoznávania tvárí a zámerného rozsiahleho profilovania) zatiaľ nebol potvrdený automatický dôvod povinnej DPIA. Pred PROD overiť reálnu mieru a kategórie údajov, súvislé monitorovanie, rizikové kombinácie, mapovú presnosť a aktuálne usmernenia dozorného orgánu. Ak je spracúvanie pravdepodobne vysokorizikové, DPIA vykonať *pred* jeho spustením.
- **DPO (čl. 37 GDPR)**: EBBI nie je verejný orgán; podľa známeho modelu nie je podstatou služby rozsiahle spracúvanie zvláštnych kategórií údajov alebo rozsiahle pravidelné systematické monitorovanie osôb. Povinnosť menovať DPO zatiaľ nie je preukázaná. Rozsah spracúvania a príslušné ustanovenia pred PROD opätovne potvrdiť; kontaktná zodpovednosť GDPR zostáva u EBBI.
- **Register spracovateľských činností (čl. 30)**: základný prehľad v `docs/BOD02_ETAPA1_GDPR_DSA_BEZPECNOST_TEST.md`; upravovať vždy pri novej službe/príjemcovi alebo zmene lehôt. Záznam o spracovaní nie je náhradou DPA ani skutočnej bezpečnosti.

## 3. Prevádzkový postup – DSAR, DSA a incidenty

- **Žiadosti osôb** na `policy@rentulo.com`: po prijatí zaznačiť `received_at` a druh do `gdpr_subject_requests`, overiť identitu primerane, odpovedať spravidla do **jedného kalendárneho mesiaca**. O predĺžení najviac o ďalšie dva mesiace a dôvode informovať v prvom mesiaci. Pri výmaze rozlíšiť právne dôkazy, platby, legal hold a informácie v nezávislých službách. Nemazať automaticky bez posúdenia.
- **DSA podnety** na `rentulo@rentulo.com` (odkaz na kontakt z detailu ponuky): zaznačiť URL/dôvod/tvrdenie v dobrej viere do `dsa_content_notices`. Potvrdiť prijatie bez zbytočného odkladu, vyhodnotiť podnet, dokumentovať odôvodnenie rozhodnutia, oznámenie a prípadnú námietku. Konkrétny režim vnútorných sťažností podľa čl. 20 DSA posúdiť podľa uplatniteľnosti výnimky pre malé podniky.
- **Incident / únik**: bezodkladne obmedziť škody, zachovať primerané dôkazy, zaznačiť do `gdpr_security_incidents` kedy sa organizácia o porušení dozvedela, riziko, rozhodnutie, opatrenia. Pri pravdepodobnom riziku pre práva a slobody oznámiť dozornému orgánu pokiaľ možno do **72 hodín od zistenia** (čl. 33). Pri vysokom riziku informovať dotknuté osoby bez zbytočného odkladu, ak sa neuplatní výnimka (čl. 34).
- **Právne pozastavenie čistenia**: iba úzko odôvodnená `gdpr_legal_holds` na konkrétnu rezerváciu/ponuku/účet, prehodnotenie najneskôr za 6 mesiacov; nemá sa používať plošne a neurčito.

## 4. Záverečný kontrolný zoznam pred PROD

- [ ] Reálne doklady zmlúv a účtov podľa tabuľky vyššie (role, DPA, prenosy, regióny, backup/log retention).
- [ ] Finálne dátumy účinnosti právnych textov a kontrola znenia s právnikom relevantným pre CZ/SK trh; jednotné texty CZ/SK/EN/DE/PL.
- [ ] V browseri potvrdené správanie GPS, mapy, filtre, mobil a URL bez presných súradníc.
- [ ] DSAR/DSA/incident evidencie dostupné len dôveryhodným operátorom; proces a lehoty určené zodpovedným osobám.
- [ ] Rizikové posúdenie DPIA/DPO zdokumentované s dátumom a skutočným rozsahom V1.
- [ ] Finálne pravidlá retencie, individuálne právne výnimky a skutočné možnosť čistenia potvrdené integračne pred **oddeleným** schválením zapnutia brán.
- [ ] Pred prechodom na PROD samostatné rozhodnutie EBBI o testoch, auditných dokladoch, dátumoch a aktivácii.

**Stav:** technickú etapu 3 možno integrovať do TEST bez týchto dokladov; **nesmie sa však prezentovať ako úplná právna certifikácia alebo schválenie PROD**.


## Doplnenie 1.–2. 12. 2026 – Didit, LIA a DPIA pre overovanie totožnosti

Pôvodné posúdenie z 20. 10. 2026 sa týkalo služby **bez biometriky**. Nemožno ho použiť ako záver o novom spracovaní. Pred LIVE je potrebné dokončiť a schváliť DPIA (čl. 35 GDPR), LIA a posúdenie čl. 22; posúdiť DPO pri skutočnom rozsahu podľa čl. 37. Ak vysoké zvyškové riziko nie je zmiernené, posúdiť predchádzajúcu konzultáciu podľa čl. 36.

### Dodávateľ a dôkazy

- Didit Identity Spain, S.L.; [Business Terms / DPA](https://didit.me/terms/business/). **2. 12. 2026: Business Terms & DPA podpísané** (potvrdenie konzoly Didit), podpísaný dokument doručený e-mailom a uložený vo firemnej dokumentácii podľa potvrdenia splnomocneného zástupcu EBBI. Podpísaný dokument a osobné údaje podpisujúceho neukladať do Git. Podpis DPA je uzavretý krok; jeho existencia nenahrádza posúdenie účelu, prenosov, rizík ani funkčnosti výmazu.
- [Subprocesori](https://didit.me/terms/sub-processors/): hlavné spracovanie AWS Írsko; Postmark (e-maily), Sentry (diagnostika), PostHog (maskované záznamy používania rozhrania a analytika) USA; ďalší príjemcovia podľa funkcií. Pri posúdení overiť skutočne zapnuté moduly, záruky, SCC/DPF podľa príjemcu, prípadné TIA a retenciu prevádzkových záznamov. Zakázať zadávanie skutočných KYC údajov do AI asistenta Didit bez samostatného posúdenia. EU región neznamená nulové prenosy mimo EHP.
- [Verification privacy notice](https://didit.me/terms/verification-privacy-notice/), [Biometric policy](https://didit.me/terms/biometric-data-policy/), [Data residency](https://help.didit.me/data-privacy/dpa-and-data-residency), [Deletion](https://help.didit.me/data-privacy/delete-verification-data), [Consent](https://help.didit.me/data-privacy/biometric-consent). **Konfigurácia LIVE 2. 12. 2026:** EÚ (Írsko), retencia relácií jeden mesiac, `Delete with the session`, `Biometric consent = Always` (zobrazená verzia `bio-consent-2026-10-12`), `Improve fraud models` vypnuté. Vypnutie zdieľania fraud signals evidované 1. 12. na úrovni organizácie. Náhľad súhlasu Didit uvádza všeobecné maximum 12 mesiacov; nezvyšovať nastavenú lehotu. Rentulo informuje o skutočnom nastavení jeden mesiac. Reálny výmaz vrátane všetkých príslušných relácií a šablón ešte nie je potvrdený.

### LIA – nebiometrická časť (návrh záveru k 2. 12. 2026)

- Účel: obmedziť riziko falošných účtov, prenájmu od/neplnoletým osobám a zneužitia identity pri reálnom odovzdávaní majetku medzi neznámymi osobami. Nepoužívať ako univerzálnu KYC/AML povinnosť EBBI, kým taká právna povinnosť nie je identifikovaná.
- Nevyhnutnosť: potvrdenie e-mailu a telefónu dokazuje kontrolu kontaktu, platba schopnosť uskutočniť platbu, PIN odovzdanie; samy nepotvrdzujú zhodu identity a plnoletosť oboch účastníkov. Stripe Connect rieši výplaty prenajímateľa, nie overenie všetkých nájomcov. Preto je navrhnutá jednorazová kontrola mena, platného originálu dokladu a veku 18+ pred vytvorením rezervácie alebo zverejnením/aktiváciou ponuky, nie pri prezeraní ponúk či registrácii. Ak sa preukáže rovnako účinný menej zasahujúci postup, má prednosť. Nevyžadovať širšie AML, face search, kópie dokladov ani ďalšie údaje bez osobitného dôvodu.
- Vyváženie: ochrana majetku a účastníkov pri osobnom odovzdávaní vecí je konkrétny záujem EBBI aj používateľov. Povinné overenie môže zasiahnuť súkromie, prístupnosť a možnosť využívať službu, najmä pri chybnom výsledku. Zmiernenie: informácia pred overením, bezplatná a skutočne dostupná ručná cesta bez záznamu, iba minimálny dôkaz výsledku, krátka retencia a možnosť namietať spracúvanie a požiadať o ľudské preskúmanie. Pri námietke individuálne posúdiť dôvody a nevyhnutnosť; neoznačovať odmietnutie biometriky za podvod. Oprávnený záujem neoprávňuje spracúvať biometriku podľa čl. 9; biometrická cesta má samostatný výslovný súhlas (čl. 6 ods. 1 písm. a a čl. 9 ods. 2 písm. a).
- **Navrhovaný záver LIA:** nebiometrické jednorazové overenie v uvedenom obmedzenom rozsahu možno odôvodniť oprávneným záujmom (čl. 6 ods. 1 písm. f), ak sú skutočne zabezpečené uvedené ochranné opatrenia a primeranosť podmienky overenia pre CZ V1. Ide o pracovné posúdenie, nie potvrdenie splnenia podmienok. Pred použitím tohto základu EBBI musí potvrdiť záver vrátane právneho kontextu, dostupnosti ručnej cesty a informovania dotknutých osôb. **Schválenie LIA: ČAKÁ.** Metodika troch krokov: [EDPB Guidelines 1/2024, verzia 2](https://www.edpb.europa.eu/system/files/2026-11/edpb_guidelines_202401_legitimateinterest_v2_en.pdf).

### DPIA – posúdenie rizík a opatrení (aktualizované 2. 12. 2026)

Rozsah: jednorazové overenie pri vstupe do transakčných funkcií CZ V1; doklad a selfie/biometrické porovnanie spracúva Didit iba pri súhlase. EBBI používa minimálny serverový dôkaz overenia, súhlasu a výmazu; ručná kontrola nevytvára biometrickú šablónu. Stripe Connect zostáva samostatnou platobnou integráciou. Podrobnosti spracovania a retencie sú v existujúcom registri a retenčnej politike.

Odhad pravdepodobnosti (P) a závažnosti (Z): N = nízka, S = stredná, V = vysoká. Odhad P po opatreniach je podmienený ich skutočnou účinnosťou; nie je výsledkom merania. Neoverené opatrenie neznižuje aktuálny stav rizika. Aj nízka pravdepodobnosť pri vysokej závažnosti vyžaduje odôvodnenie a kontrolu.

| Riziko | P/Z pred opatreniami | Požadované opatrenia | Stav 2. 12. / odhad P/Z po preukázaní |
|---|---|---|---|
| Únik dokladu alebo biometrickej šablóny | S/V | EÚ región, minimálne moduly, krátka retencia, šifrovanie a obmedzené role, žiadne snímky v Rentulo; zákaz exportov do Git/chatu | LIVE región, retencia, výmaz šablóny nastavené; TOMs, prístupy a skutočný rozsah výsledkov ešte overiť. N/V, podmienené |
| Vynútený alebo nepreukázateľný súhlas | V/V | Výslovný samostatný súhlas, bezplatná nebiometrická alternatíva, dôkaz času a znenia, odvolanie | TEST implementácia; vytvorenie ručnej žiadosti otestované, dokončenie a odvolanie/výmaz ešte potvrdiť. N/V, podmienené |
| Falošné odmietnutie, rozdiely medzi skupinami, prístupnosť | S/V | Skutočné ľudské preskúmanie s právomocou zmeniť výsledok, doplnenie údajov, alternatíva, evidencia sťažností | Obsluha určená; funkčný výsledok ručného overenia ešte nepotvrdený. S/V, otvorené |
| Nesprávne schválenie, podvod alebo maloletý | S/V | Platný originál dokladu, 18+, zhoda mena, živosti a tváre, podpísaný webhook, serverové brány, opätovná kontrola pri zmene identity | TEST negatívna vetva potvrdená; LIVE workflow publikovaný; úspešný celý tok a ručné odblokovanie otvorené. N/V, podmienené |
| Strata možnosti výmazu pri prepisovaní relácie | S/V | Minimálna väzba na relevantné relácie a kontrola všetkých relácií/šablón pred potvrdením výmazu | Evidencia `didit_consent_attempts` pripravená v TEST; funkčné vybavenie výmazu otvorené. N/V, podmienené |
| Prístup podpory alebo subprocesorov mimo EHP | S/V | DPA, minimalizácia, role, overenie skutočných príjemcov a záruk, nepoužívať AI asistenta s KYC údajmi | DPA podpísaná a archivovaná; účinnosť záruk, prenosy a prípadné TIA ešte doložiť. N/V, podmienené |
| Chybné doručenie udalosti / simulácia v PROD | S/V | Oddelené prostredia, kľúče, podpisy, workflow, session a vendor väzby, zákaz simulácie v LIVE, RLS | LIVE secrets uložené podľa potvrdenia operátora, webhook vytvorený. Kód v tomto balíku je stále TEST-only; podpis a správny výsledok v PROD ešte nepotvrdené. N/V, podmienené |

**Rozhodnutia EBBI 2. 12. 2026 – prevádzková zodpovednosť:** splnomocnený zástupca EBBI, ktorý zabezpečuje prevádzku Rentulo a podpísal DPA, bude osobne vybavovať ručné overenia, ľudské preskúmanie, odvolania súhlasu, žiadosti o výmaz a evidenciu rozhodnutí. Konateľka EBBI zastupuje po zaškolení a pridelení nevyhnutných oprávnení. Každý pracovný deň kontrolovať existujúci GDPR register a čakajúce výmazy; bez záznamu dokladu/selfie/videohovoru. Menovité poverenie a oprávnenia uchovávať interne, nie v Git. Postup zostáva v `BOD02_ETAPA1_GDPR_DSA_BEZPECNOST_TEST.md`.

**Čl. 22 a DPO:** nepriaznivý automatický výsledok nesmie byť bez skutočne dostupného ľudského preskúmania konečným rozhodnutím o prístupe k transakcii. EBBI musí posúdiť uplatniteľnosť čl. 22, účinok brán a právomoc človeka výsledok zmeniť; samotný odkaz na podporu nestačí. Pri plánovanom malom rozsahu CZ V1 zatiaľ nie je potvrdená povinnosť DPO; posúdiť skutočný rozsah biometrického spracovania a systematického monitorovania podľa čl. 37, prehodnotiť pri raste alebo zmene účelu. Určená obsluha nie je automaticky DPO.

**Záver DPIA: ČAKÁ na potvrdenie účinnosti opatrení a schválenie prevádzkovateľa.** Pred prvým reálnym spracovaním biometrických údajov v LIVE, vrátane kontrolovaného testu, potvrdiť primeranosť/LIA, dostupnosť ručnej alternatívy a výmazu (najprv bez skutočných dokladov/selfie v Sandboxe), prenosové záruky, účinnosť bezpečnostných opatrení a čl. 22/DPO. Zaznamenať stanovisko dotknutých osôb, ak je to primerané, alebo dôvod, prečo nie (čl. 35 ods. 9). EBBI schváli zvyškové riziká a dátum rozhodnutia pred reálnym spracovaním; ak vysoké riziko nemožno zmierniť, postupovať podľa čl. 36, nie spustiť LIVE. Po povolenom kontrolovanom teste vyhodnotiť výsledok, odstrániť zistené nedostatky a až potom schváliť verejné otvorenie. Prehodnotiť pri zmene workflow, regiónu, účelu, retencie, rozsahu alebo zásadnom incidente. [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) – čl. 5, 6, 7, 9, 13, 17, 22, 28, 30, 32, 35–37. Toto nie je právna certifikácia.

### Technické opatrenia doplnené 1. 12. 2026

V pripravenom TEST balíku je samostatný serverový dôkaz výslovného biometrického súhlasu, odvolanie, bezplatná ručná alternatíva cez existujúci GDPR register, zákaz sprístupnenia relácií klientom, zneplatnenie oneskorených rozhodnutí a zachovanie obmedzených odkazov na výmaz. Tieto zmeny nie sú potvrdením funkčného výmazu ani schválenej DPIA. Didit LIVE Basic KYC je od 2. 12. publikovaný so štyrmi krokmi (ID verification, Liveness, Face match, Device & IP analysis). Podľa potvrdenia operátora sú nastavené vek 18+, zamietnutie expirovaného dokladu, ručná revízia podozrivých prípadov, vypnuté obe Face Search funkcie a minimalizované Returned data (First name, Last name, Age pri doklade; ostatné voliteľné údaje vypnuté). Kód webhooku vyžaduje aj systémové výsledky všetkých štyroch kontrol; ich dostupnosť pri minimalizácii treba potvrdiť bez prijímania dokladov a selfie do Rentulo. LIVE credentials a webhook sú pripravené, nie funkčne overené. Aktuálny kód zostáva Sandbox-only; samostatný PROD release a cielené overenie sú ďalší krok. Právne schválenie podľa vyššie uvedeného záveru je podmienka prvého reálneho biometrického spracovania. Produkcia Rentulo zostáva zatvorená.

### Doložený stav 2. 12. 2026 – TEST a príprava PROD

- Ručné schválenie: syntetická transakčná skúška existujúcej funkcie (`manual`, `Approved`, `true`), rollback potvrdený (`false`). Skutočná totožnosť nebola týmto testom potvrdená.
- Výmaz: dotknuté Sandbox relácie odstránené; v konzole žiadne príslušné relácie a 0 biometrických šablón. Supabase TEST `pending_erasure = 0`. Ide o potvrdený testovací proces, nie o LIVE výmaz reálnych biometrických údajov.
- Podpísaná DPA, verzia 9. 11. 2026, doložená v archíve EBBI. Čl. 8 upravuje mechanizmy prenosov, čl. 6 aj samostatné spracúvanie Didit, čl. 10 privacy erasure. E-mail o konkrétnych zárukách a rozsahu samostatného spracúvania pri vypnutom model training a fraud network odoslaný 2. 12.; odpoveď a schválenie LIA/DPIA ČAKAJÚ.
- Produkčný kandidát je oddelený od TEST. Na `production` má nové spracovanie serverovú poistku `DIDIT_LIVE_ENABLED`, pred schválením neaktivovať. Produkčné ručné schválenie a výmaz používajú rovnaký existujúci register a funkcie s príponou/označením `live` (`complete_didit_live_manual_review`, `confirm_didit_live_erasure`, `rentulo-live:<user_id>`). Pozri HANDOVER.
- Podľa tohto doplnenia sú uvedené TEST kroky hotové; staršie poznámky o nedokončenom TEST schválení/výmaze sú historické. Právna pripravenosť a funkčnosť PROD nie sú týmto doplnením potvrdené.
