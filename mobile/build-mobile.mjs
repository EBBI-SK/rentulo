import { spawnSync } from 'node:child_process';
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  writeFileSync(path, html, 'utf8');
}
copyFileSync(join(mobile, 'ui', 'navigation.css'), join(output, 'css', 'mobile-navigation.css'));
copyFileSync(join(mobile, 'ui', 'navigation.js'), join(output, 'js', 'mobile-navigation.js'));

const config = readFileSync(join(output, 'js', 'supabase-config.js'), 'utf8');
if (!config.includes('const RENTULO_DEPLOY_TARGET = "test";') ||
    !config.includes('const SUPABASE_URL = "https://vspposovhdgvbeukoivh.supabase.co/";')) {
  throw new Error('Mobile build refused: not connected to Rentulo TEST');
}
console.log('Rentulo mobile TEST web assets prepared in mobile/www');
