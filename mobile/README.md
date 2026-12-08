# Rentulo Mobile V1

Vetva `mobile-app`, oddelena od webovych vetiev `main` (TEST) a `production` (PROD).
Mobilny build pouziva povodne HTML, CSS, JS, logo a sest ikon kategorii. Ziadne nove
pouzivatelske ucty, databazy ani zmeny serverovych funkcii. Capacitor 8.6.3 je pripnuty
na konkretnu verziu; samostatny npm projekt nemeni webovy lockfile.

## Prva etapa

Z korena repozitara, Node.js 22 alebo novsi:

```powershell
npm test
npm run build
npm --prefix mobile run build
npm --prefix mobile run check
npm --prefix mobile install --no-audit --no-fund
npm --prefix mobile run cap -- --version
```

Pri prvom uspesnom `npm install` ulozit aj `mobile/package-lock.json` do vetvy
`mobile-app`. Nasledne pouzivat `npm ci --prefix mobile`. Vystup `mobile/www` je
lokalny generovany obsah a nepatri do Gitu. Tento krok nevytvara Android/iOS projekt,
APK ani IPA. Nativne projekty pridame samostatne po overeni zakladnej instalacie.

## Bezpecnostne hranice

- Build vzdy pouziva existujuci Supabase TEST, bez ohladu na zdedene nastavenia PROD.
- Identifikator `com.rentulo.app.test` a nazov `Rentulo TEST` su zamerne vyvojove;
  finalny identifikator schvalime pred registraciou v obchodoch.
- Ziadny `server.url`, povolenie lubovolnej navigacie ani tajne kluce v konfiguracii.
- Staticky vysledkovy subor je doplneny len pre mobilny build; webovy Vercel SSR sa nemeni.
- Toto je priprava pre interne TEST skusky, nie aplikacia pripravena na distribuciu.
  Prihlasovanie, bezpecne ulozisko relacie, navraty z e-mailov, Stripe a Didit, povolenia
  fotoaparatu/polohy, deep links a push notifikacie vyzaduju osobitne upravy a testy.
  Pouzivat iba testovacie data, ziadne realne doklady alebo platby.
- Neprepajat s PROD a nezlucovat do webovych vetiev v tejto etape.

## Druhá etapa – mobilná navigácia

- Základný balík a lockfile uložené v `dc850b5`, Capacitor 8.6.3 potvrdený v operátorovom VS Code.
- `ui/navigation.js` a `ui/navigation.css` sa kopírujú iba do `mobile/www` pri `npm --prefix mobile run build`. Päť záložiek odkazuje na existujúce stránky; horné menu, prístupové kontroly a pôvodné kontextové odkazy späť sa zachovávajú. Na prihlasovacích obrazovkách sú bezpečné verejné návraty bez slučky do chránenej stránky.
- `npm --prefix mobile run check` kontroluje balík a simulovaný DOM všetkých 18 stránok, jazykové popisy, cieľové odkazy a aktívnu sekciu. Reálne zobrazenie, návrat v histórii, klávesnica, bezpečné okraje a prihlásenie ešte overiť na zariadeniach. Lokálny prehliadač kontrolného prostredia navigáciu blokoval.
- Zatiaľ nepridávať Android/iOS projekt ani nezlučovať do webových vetiev. Najprv vizuálna kontrola v prehliadači na operátorovom počítači (napr. `npx` nie je potrebný, ak je k dispozícii lokálny statický server).
