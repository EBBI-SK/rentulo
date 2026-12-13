# Rentulo PROD – záznam nasadenia (13. 12. 2026)

**APPLIED / DO NOT RERUN.** Produkčný SQL balík bol úspešne vykonaný v projekte `tfvgxrdjrpicgtvovehl`. Tento stav má prednosť pred historickým návrhom nižšie.

- PR #249, merge `9930614f1bf5a67daea6c179796a2ef3a46bda61`, rentulo.com READY.
- Preflighty úspešné; skúšobné spustenie skončilo ROLLBACK a následná kontrola vrátila `true,true`. Fyzická záloha z 13. 12. 2026 02:51:38 UTC bola dostupná; nezahŕňa neskoršie zmeny ani Storage objekty.
- Cielene nasadená `send-reservation-email` do PROD. Následne jednorazovo vykonaný schválený SQL podľa `95e4f21` s COMMIT, pri zachovaní kontrol projektu a funkcií. Výsledok v SQL Editore: `Success. No rows returned`. Potom zlúčený PR #249.
- `02_release_PROD_REVIEW_ONLY.sql` zostáva nezmenený, zámerne blokovaný. **Nikdy neodstraňovať poistku ani nespúšťať znova.** Preflighty 01/03 zachovávame ako historické čítacie podklady pred nasadením; ich pôvodné očakávania už po nasadení nemusia platiť.
- OP 1.1 účinné od 13. 12. 2026, Privacy 1.0 nezmenená. Praktické potvrdenie prijatia v PROD od existujúcich používateľov v ČR, prvé reálne platby a ďalšie prevádzkové dôkazy zostávajú otvorené. Samostatné čítacie overenie DB po COMMIT ešte nie je doložené.
- Podrobnosti v koreňovom HANDOVER.md. Žiadne TEST účty, akceptácie, rezervácie, backfill ani mobilná aplikácia sa neprenášali.

## Historický návrh pred nasadením – iba pre audit, nie návod na vykonanie

**Návrh, nie povolenie nasadenia.** Nahrádza predchádzajúci review balík. SQL 02 nespúšťať: zámerná výnimka pred DDL a záverečný ROLLBACK zostávajú.

- Východisko TEST: d95f274 (poplatok, emaily), b8c9eac (akceptácia a kontroly); PROD 14e5ef1.
- Pôvodný review SQL zachováva historický model poplatku pri starších rezerváciách, pôvodné finančné údaje a súhlasy, živé PROD verzie funkcií ochrany rezervácií a registrácie.
- Doplnené RPC pre explicitné prijatie OP 1.1, Privacy 1.0 a kontrola ponúk/rezervácií. Bez prenášania testovacích akceptácií, účtov alebo backfillu R-000056.
- PROD platform_offer_activity_guard() má odlišné telo než TEST. Zachovaný každý pôvodný riadok vrátane kontroly moderácie, blokovania, účtu, Didit a Stripe Connect (čerstvosť 15 min). Pridaná iba kontrola prijatia OP pred vložením, aktiváciou alebo zmenou vlastníka aktívnej ponuky. Odtlačok pôvodného tela zodpovedá operátorovmu výsledku db8f3826d0e8a3aab160538910e35777. Funkcia kontroly rezervácií vychádza z overeného TEST tela a zhodného PROD východiska.
- 01_preflight_PROD.sql: pôvodná čítacia kontrola. 03_preflight_legal_PROD.sql: nová čítacia kontrola registra a triggerov; očakávané true pri všetkých boolean stĺpcoch a 3 zhodné triggery. Ani jeden nezobrazuje osobné údaje.
- 02_release_PROD_REVIEW_ONLY.sql obsahuje všetky doteraz pripravené SQL časti v jednej transakcii. Nepoužíva automatický adresár migrácií. Neupravovať poistku ani nespúšťať samostatné časti.
- Pred schválením: vyhodnotiť čítacie kontroly, porovnať aktuálne finančné constraints a počet otvorených rezervácií, pripraviť selektívny PROD web/Edge balík (nie merge celej main), overiť rozdielnu PROD kontrolu ponúk vrátane Didit a Stripe, zvoliť dátum účinnosti a spôsob/doklad oznámenia zmeny existujúcim zákazníkom. Zabezpečiť koordinovaný prechod bez miešania modelov poplatkov, zálohu/obnovu a cielené overenie po nasadení.
- Overenie návrhu: hash živej PROD definície, zachovanie celého pôvodného tela, porovnanie s overenými TEST SQL, jedna transakcia s blokovaným spustením. SQL nebolo vykonané v PROD. TEST 14/14 overuje izolované activity guards, nie kombinovanú PROD funkciu s Didit/Stripe. Úplný PROD kandidát ešte nie je integračne otestovaný.
