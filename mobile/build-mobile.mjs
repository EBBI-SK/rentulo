import { spawnSync } from 'node:child_process';
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composeMobileHome, adaptMobileScripts } from './compose-home.mjs';
import { composeMobileResults, adaptMobileResults } from './compose-results.mjs';
import { composeMobileDetail, adaptMobileDetail } from './compose-detail.mjs';
import { adaptMobileIdentity } from './compose-identity.mjs';

const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(mobile, 'www');

// Always build against TEST, regardless of inherited Vercel PROD configuration.
const env = { ...process.env, RENTULO_DEPLOY_TARGET: 'test' };
for (const key of ['RENTULO_SUPABASE_URL', 'RENTULO_SUPABASE_PUBLISHABLE_KEY']) {
  delete env[key];
}
const result = spawnSync(process.execPath, [join(root, 'scripts', 'build-site.mjs'), output], {
  cwd: root, env, stdio: 'inherit'
});
if (result.error) throw result.error;
if (result.status !== 0) throw new Error('Rentulo TEST build failed');

// Vercel TEST serves this page via SSR, so the existing site build omits it.
// The mobile app uses the original static template and its existing JS loader.
copyFileSync(join(root, 'vysledky.html'), join(output, 'vysledky.html'));

// New app-only account hub. Source web pages and SEO catalog are unchanged.
copyFileSync(join(mobile, 'ui', 'account.html'), join(output, 'ucet-mobile.html'));
// Move the exact existing PIN modal into the owner rentals page. Never copy
// the PIN itself or change the server-side verification mechanism.
const homePath = join(output, 'index.html');
const offersPath = join(output, 'moje-nabidky.html');
let originalHome = readFileSync(homePath, 'utf8');
const pinMatch = originalHome.match(/<!-- One PIN entry point: homepage only\. The PIN never appears in a URL\. -->\s*(<div class="home-pin-overlay"[\s\S]*?<\/section>\s*<\/div>)/);
if (!pinMatch) throw new Error('Missing source PIN dialog');
writeFileSync(homePath, originalHome.replace(pinMatch[0], ''), 'utf8');
let ownerPage = readFileSync(offersPath, 'utf8');
const ownerHeading = '<a href="nabidnout.html" class="top-action-button" data-i18n="offers.addItem">Přidat nabídku</a>';
if (ownerPage.split(ownerHeading).length !== 2) throw new Error('Missing owner heading');
ownerPage = ownerPage.replace(ownerHeading, ownerHeading + '\n      <button type="button" id="mobileOwnerPinButton" class="mobile-owner-pin-button" data-home-pin-open="true" hidden>Zadat PIN</button>');
ownerPage = ownerPage.replace(/<\/body>/i, pinMatch[1] + '\n</body>');
writeFileSync(offersPath, ownerPage, 'utf8');

// Only the app bundle receives the navigation shell. Source web pages remain intact.
const authPages = new Set(['prihlaseni.html', 'registrace.html', 'obnova-hesla.html', 'ucet-vytvoren.html']);
for (const filename of readdirSync(output).filter(name => name.endsWith('.html'))) {
  const path = join(output, filename);
  let html = readFileSync(path, 'utf8');
  if (!/<html\b/i.test(html) || !/<\/head>/i.test(html) || !/<\/body>/i.test(html) ||
      !html.includes('width=device-width, initial-scale=1.0')) {
    throw new Error(`Missing mobile HTML structure: ${filename}`);
  }
  const attrs = ` data-rentulo-mobile-page="${filename}"${authPages.has(filename) ? '' : ' data-rentulo-mobile-tabs'}`;
  html = html.replace(/<html\b/i, `<html${attrs}`)
    .replace('width=device-width, initial-scale=1.0', 'width=device-width, initial-scale=1.0, viewport-fit=cover')
    .replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-navigation.css" />\n</head>')
    .replace(/<\/body>/i, '  <script src="js/mobile-navigation.js"></script>\n</body>');
  if (filename !== 'ucet-mobile.html') {
    html = html.replace(/(<nav\b[^>]*\bid="mainNav"[^>]*)(>)/i, '$1 hidden$2');
  }
  if (['jak-to-funguje.html', 'kontakt.html', 'obchodni-podminky.html', 'ochrana-osobnich-udaju.html'].includes(filename)) html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-information.css" />\n</head>');
  if (['historie.html', 'zkusenosti.html'].includes(filename)) html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-history.css" />\n</head>');
  if (authPages.has(filename)) html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-auth.css" />\n</head>');
  if (filename === 'index.html') {
    html = composeMobileHome(html, readFileSync(join(mobile, 'ui', 'home.html'), 'utf8'),
      readFileSync(join(mobile, 'ui', 'home-footer.html'), 'utf8'))
      .replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-home.css" />\n</head>')
      .replace(/<\/body>/i, '  <script src="js/mobile-home.js"></script>\n</body>');
  }
  if (filename === 'vysledky.html') html = composeMobileResults(html, readFileSync(join(mobile, 'ui', 'results.html'), 'utf8'));
  if (filename === 'detail.html') html = composeMobileDetail(html);
  if (filename === 'moje-rezervace.html') html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-reservations.css" />\n</head>');
  if (filename === 'nabidnout.html') html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-add-offer.css" />\n</head>');
  if (filename === 'moje-nabidky.html') html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-my-offers.css" />\n</head>');
  if (filename === 'edit-nabidka.html') html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-edit-offer.css" />\n</head>');
  if (filename === 'ucet-mobile.html') html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-account.css" />\n</head>');
  if (filename === 'nastaveni.html') html = html.replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-settings.css" />\n</head>')
    .replace(/<\/body>/i, '  <script src="js/mobile-settings.js"></script>\n</body>');
  writeFileSync(path, html, 'utf8');
}
copyFileSync(join(mobile, 'ui', 'navigation.css'), join(output, 'css', 'mobile-navigation.css'));
copyFileSync(join(mobile, 'ui', 'navigation.js'), join(output, 'js', 'mobile-navigation.js'));
copyFileSync(join(mobile, 'ui', 'home.css'), join(output, 'css', 'mobile-home.css'));
copyFileSync(join(mobile, 'ui', 'home.js'), join(output, 'js', 'mobile-home.js'));
copyFileSync(join(mobile, 'ui', 'results.css'), join(output, 'css', 'mobile-results.css'));
copyFileSync(join(mobile, 'ui', 'results.js'), join(output, 'js', 'mobile-results.js'));
adaptMobileScripts(output);
adaptMobileIdentity(output);
adaptMobileResults(output);
copyFileSync(join(mobile, 'ui', 'detail.css'), join(output, 'css', 'mobile-detail.css'));
adaptMobileDetail(output);
copyFileSync(join(mobile, 'ui', 'reservations.css'), join(output, 'css', 'mobile-reservations.css'));
copyFileSync(join(mobile, 'ui', 'add-offer.css'), join(output, 'css', 'mobile-add-offer.css'));
copyFileSync(join(mobile, 'ui', 'my-offers.css'), join(output, 'css', 'mobile-my-offers.css'));
copyFileSync(join(mobile, 'ui', 'edit-offer.css'), join(output, 'css', 'mobile-edit-offer.css'));
copyFileSync(join(mobile, 'ui', 'account.css'), join(output, 'css', 'mobile-account.css'));
copyFileSync(join(mobile, 'ui', 'settings.css'), join(output, 'css', 'mobile-settings.css'));
copyFileSync(join(mobile, 'ui', 'settings.js'), join(output, 'js', 'mobile-settings.js'));
copyFileSync(join(mobile, 'ui', 'auth.css'), join(output, 'css', 'mobile-auth.css'));
copyFileSync(join(mobile, 'ui', 'history.css'), join(output, 'css', 'mobile-history.css'));
copyFileSync(join(mobile, 'ui', 'information.css'), join(output, 'css', 'mobile-information.css'));

const config = readFileSync(join(output, 'js', 'supabase-config.js'), 'utf8');
if (!config.includes('const RENTULO_DEPLOY_TARGET = "test";') ||
    !config.includes('const SUPABASE_URL = "https://vspposovhdgvbeukoivh.supabase.co/";')) {
  throw new Error('Mobile build refused: not connected to Rentulo TEST');
}
console.log('Rentulo mobile TEST web assets prepared in mobile/www');
