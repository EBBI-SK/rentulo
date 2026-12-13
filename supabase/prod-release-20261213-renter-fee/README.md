# Rentulo PROD – aktualizovaný SQL návrh (13. 12. 2026)

**Návrh, nie povolenie nasadenia.** Nahrádza predchádzajúci review balík. SQL 02 nespúšťať: zámerná výnimka pred DDL a záverečný ROLLBACK zostávajú.

- Východisko TEST: d95f274 (poplatok, emaily), b8c9eac (akceptácia a kontroly); PROD 14e5ef1.
- Pôvodný review SQL zachováva historický model poplatku pri starších rezerváciách, pôvodné finančné údaje a súhlasy, živé PROD verzie funkcií ochrany rezervácií a registrácie.
- Doplnené RPC pre explicitné prijatie OP 1.1, Privacy 1.0 a kontrola ponúk/rezervácií. Bez prenášania testovacích akceptácií, účtov alebo backfillu R-000056.
- PROD platform_offer_activity_guard() má odlišné telo než TEST. Zachovaný každý pôvodný riadok vrátane kontroly moderácie, blokovania, účtu, Didit a Stripe Connect (čerstvosť 15 min). Pridaná iba kontrola prijatia OP pred vložením, aktiváciou alebo zmenou vlastníka aktívnej ponuky. Odtlačok pôvodného tela zodpovedá operátorovmu výsledku db8f3826d0e8a3aab160538910e35777. Funkcia kontroly rezervácií vychádza z overeného TEST tela a zhodného PROD východiska.
- 01_preflight_PROD.sql: pôvodná čítacia kontrola. 03_preflight_legal_PROD.sql: nová čítacia kontrola registra a triggerov; očakávané true pri všetkých boolean stĺpcoch a 3 zhodné triggery. Ani jeden nezobrazuje osobné údaje.
- 02_release_PROD_REVIEW_ONLY.sql obsahuje všetky doteraz pripravené SQL časti v jednej transakcii. Nepoužíva automatický adresár migrácií. Neupravovať poistku ani nespúšťať samostatné časti.
- Pred schválením: vyhodnotiť čítacie kontroly, porovnať aktuálne finančné constraints a počet otvorených rezervácií, pripraviť selektívny PROD web/Edge balík (nie merge celej main), overiť rozdielnu PROD kontrolu ponúk vrátane Didit a Stripe, zvoliť dátum účinnosti a spôsob/doklad oznámenia zmeny existujúcim zákazníkom. Zabezpečiť koordinovaný prechod bez miešania modelov poplatkov, zálohu/obnovu a cielené overenie po nasadení.
- Overenie návrhu: hash živej PROD definície, zachovanie celého pôvodného tela, porovnanie s overenými TEST SQL, jedna transakcia s blokovaným spustením. SQL nebolo vykonané v PROD. TEST 14/14 overuje izolované activity guards, nie kombinovanú PROD funkciu s Didit/Stripe. Úplný PROD kandidát ešte nie je integračne otestovaný.
