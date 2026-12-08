import { spawnSync } from 'node:child_process';
import { copyFileSync, readFileSync } from 'node:fs';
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

const config = readFileSync(join(output, 'js', 'supabase-config.js'), 'utf8');
if (!config.includes('const RENTULO_DEPLOY_TARGET = "test";') ||
    !config.includes('const SUPABASE_URL = "https://vspposovhdgvbeukoivh.supabase.co/";')) {
  throw new Error('Mobile build refused: not connected to Rentulo TEST');
}
console.log('Rentulo mobile TEST web assets prepared in mobile/www');
