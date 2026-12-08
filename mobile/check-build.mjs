import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(mobile, 'www');
const config = JSON.parse(readFileSync(join(mobile, 'capacitor.config.json'), 'utf8'));
assert.equal(config.appId, 'com.rentulo.app.test');
assert.equal(config.appName, 'Rentulo TEST');
assert.equal(config.webDir, 'www');
assert.equal(config.server, undefined, 'No remote webview or custom navigation');
const pkg = JSON.parse(readFileSync(join(mobile, 'package.json'), 'utf8'));
for (const name of ['core', 'android', 'ios']) {
  assert.equal(pkg.dependencies[`@capacitor/${name}`], '8.6.3');
}
assert.equal(pkg.devDependencies['@capacitor/cli'], '8.6.3');
const sourcePages = readdirSync(root).filter(name => name.endsWith('.html')).sort();
const builtPages = readdirSync(output).filter(name => name.endsWith('.html')).sort();
assert.deepEqual(builtPages, sourcePages, 'Every existing page must be packaged');
for (const page of builtPages) {
  assert.match(readFileSync(join(output, page), 'utf8'), /<head\b[^>]*>/i, page);
}
assert.deepEqual(readFileSync(join(output, 'vysledky.html')), readFileSync(join(root, 'vysledky.html')));
assert.ok(existsSync(join(output, 'js', 'results-page.js')));
for (const language of ['sk', 'en', 'de', 'pl']) {
  assert.ok(existsSync(join(output, 'js', `i18n-${language}.js`)), language);
}
const categories = ['household', 'garden', 'construction', 'hobby', 'party', 'other'];
for (const asset of ['rentulo-logo-mark.png', ...categories.map(name => `categories/${name}.webp`)]) {
  assert.deepEqual(readFileSync(join(output, 'assets', asset)), readFileSync(join(root, 'assets', asset)), asset);
}
const client = readFileSync(join(output, 'js', 'supabase-config.js'), 'utf8');
assert.match(client, /^const RENTULO_DEPLOY_TARGET = "test";$/m);
assert.match(client, /^const SUPABASE_URL = "https:\/\/vspposovhdgvbeukoivh\.supabase\.co\/";$/m);
assert.match(client, /^const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_[A-Za-z0-9_-]+";$/m);
for (const name of ['.git', '.env', 'supabase', 'api', 'docs', 'tests', 'node_modules', 'README.md', 'HANDOVER.md']) {
  assert.equal(existsSync(join(output, name)), false, `${name} must not be bundled`);
}
console.log(`PASS: ${builtPages.length} pages, 5 languages, 6 original category icons, logo, TEST-only config, isolated assets`);
