import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Only the generated mobile bundle is adapted. Never change the website source.
// Local browser preview and iOS are deliberately not enabled by this Android bridge.
const NATIVE_ANDROID = `  const nativeAndroid = window.location.origin === "https://localhost" &&
    window.Capacitor?.isNativePlatform?.() === true &&
    window.Capacitor?.getPlatform?.() === "android" &&
    document.documentElement?.hasAttribute("data-rentulo-mobile-page") === true;
`;

function once(source, before, after) {
  if (source.split(before).length !== 2) throw new Error('Unexpected Didit source; review before adapting: ' + before.slice(0, 100));
  return source.replace(before, () => after);
}

export function adaptIdentityRequired(source) {
  source = once(source, '(function () {\n', '(function () {\n' + NATIVE_ANDROID);
  return once(source,
    '["rentulo.eu", "www.rentulo.eu"].includes(window.location.hostname) &&',
    '(nativeAndroid || ["rentulo.eu", "www.rentulo.eu"].includes(window.location.hostname)) &&');
}

export function adaptIdentitySettings(source) {
  source = once(source, '(function () {\n', '(function () {\n' + NATIVE_ANDROID);
  source = once(source,
    '!["rentulo.eu", "www.rentulo.eu"].includes(window.location.hostname) ||',
    '!(nativeAndroid || ["rentulo.eu", "www.rentulo.eu"].includes(window.location.hostname)) ||');
  source = once(source,
    '    const accepted = needsConsent() && el("identitySettingsConsent").checked === true;',
    '    const accepted = needsConsent() && el("identitySettingsConsent").checked === true;\n    const launchLanguage = language();');
  const oldStart = `      const { data, error } = await supabase.functions.invoke("create-didit-session", { body: { action: "start", ...(accepted ? {
        consentAccepted: true, consentVersion: CONSENT_VERSION, language: language()
      } : {}) } });
      const url = !error && data && trustedUrl(data.url);
      if (!url || !["Not Started", "In Progress", "Awaiting User", "Resubmitted"].includes(data.status)) throw new Error("Unavailable");
      window.location.assign(url);
      return;`;
  const newStart = `      // Resolve the locally registered plugin before creating a server session.
      // Do not fall back to an external browser in the Android app.
      const plugin = nativeAndroid ? window.Capacitor.Plugins?.RentuloDidit : null;
      if (nativeAndroid) {
        if (typeof plugin?.availability !== "function" || typeof plugin?.startVerification !== "function") throw new Error("Unavailable");
        const available = await plugin.availability();
        if (available?.available !== true || available.sdkVersion !== "4.15.4") throw new Error("Unavailable");
      }
      const { data, error } = await supabase.functions.invoke("create-didit-session", { body: { action: "start", ...(accepted ? {
        consentAccepted: true, consentVersion: CONSENT_VERSION, language: launchLanguage
      } : {}) } });
      if (error || !data || !["Not Started", "In Progress", "Awaiting User", "Resubmitted"].includes(data.status)) throw new Error("Unavailable");
      if (nativeAndroid) {
        const token = data.session_token;
        if (typeof token !== "string" || token.length === 0 || token.length > 8192 || /\\s/.test(token) || token.includes("://")) throw new Error("Unavailable");
        // The token is transient, never stored or logged. A local completion is
        // only a navigation signal: the signed webhook and status endpoint decide.
        const result = await plugin.startVerification({ token, language: launchLanguage });
        if (!["completed", "cancelled", "failed"].includes(result?.outcome)) throw new Error("Unavailable");
        busy = false;
        opening = false;
        queued = false;
        returnChecks = result.outcome === "completed" ? 5 : 0;
        await refresh();
        if (result.outcome === "failed" && actions[state.status] && state.status !== "error") { messageKey = "openError"; render(); }
        return;
      }
      const url = trustedUrl(data.url);
      if (!url) throw new Error("Unavailable");
      window.location.assign(url);
      return;`;
  return once(source, oldStart, newStart);
}

export function adaptMobileIdentity(output) {
  for (const [file, transform] of [['identity-required.js', adaptIdentityRequired], ['identity-settings.js', adaptIdentitySettings]]) {
    const path = join(output, 'js', file);
    const source = readFileSync(path, 'utf8');
    writeFileSync(path, transform(source), 'utf8');
  }
}
