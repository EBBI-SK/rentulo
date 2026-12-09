import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Fail closed if the shared source changes; never silently drop existing controls.
function once(text, needle, value) {
  if (text.split(needle).length !== 2) throw new Error('Unexpected shared structure: ' + needle.slice(0, 100));
  return text.replace(needle, () => value);
}
function between(text, start, end) {
  const a = text.indexOf(start);
  const b = text.indexOf(end, a + start.length);
  if (a < 0 || b < 0 || text.indexOf(start, a + start.length) !== -1) throw new Error('Missing unique mobile fragment: ' + start);
  return text.slice(a, b).trimEnd();
}
export function composeMobileHome(html, template, footer) {
  const fragments = {
    DATE_PICKER: between(html, '<details class="search-date-picker" id="home-search-when">', '\n          </div>\n\n          <div class="search-field search-field-where">'),
    CATEGORIES: between(html, '<div class="home-points">', '\n      </div>\n\n      <aside class="home-map-card">'),
    MAP_STAGE: between(html, '<div class="home-map-stage">', '\n        <div class="home-map-previews"'),
    AVAILABILITY_NOTE: between(html, '<p class="home-availability-note">', '\n        </div>\n\n        <a href="nabidnout.html"')
  };
  for (const [name, content] of Object.entries(fragments)) template = once(template, `<!--${name}-->`, content);
  const hero = between(html, '<section class="home-hero">', '\n  </main>');
  const composed = once(html, hero, template.trim());
  // Place the app-only footer after the existing live platform-review strip.
  // The original dynamic credit footer stays disabled in the app.
  const reviews = between(composed, '<section class="home-platform-reviews"', '</section>') + '\n  </section>';
  return once(composed, reviews, reviews + '\n\n  ' + footer.trim());
}

// Adapt the existing public read path to an app feed. No additional queries,
// no new permissions, no alternate data source, no modification of shared code.
export function adaptMobileScripts(output) {
  const edit = (name, transform) => {
    const path = join(output, 'js', name);
    writeFileSync(path, transform(readFileSync(path, 'utf8')), 'utf8');
  };
  // The account tab is the only account hub. Retain the verified-user,
  // language, profile, notification and logout functions from the web.
  edit('navigation.js', source => {
    const accountRenderer = `
function navRenderAppAccount(currentUser) {
  const labels = ({
    cs: ["Můj účet", "Účet a zabezpečení", "Pomoc a informace", "Ověření totožnosti", "Výplaty za pronájmy", "Zkušenosti s Rentulem", "Přihlaste se nebo si vytvořte účet."],
    sk: ["Môj účet", "Účet a zabezpečenie", "Pomoc a informácie", "Overenie totožnosti", "Výplaty za prenájmy", "Skúsenosti s Rentulom", "Prihláste sa alebo si vytvorte účet."],
    en: ["My account", "Account and security", "Help and information", "Identity verification", "Rental payouts", "Rentulo reviews", "Sign in or create an account."],
    de: ["Mein Konto", "Konto und Sicherheit", "Hilfe und Informationen", "Identitätsprüfung", "Auszahlungen", "Rentulo-Bewertungen", "Melden Sie sich an oder erstellen Sie ein Konto."],
    pl: ["Moje konto", "Konto i bezpieczeństwo", "Pomoc i informacje", "Weryfikacja tożsamości", "Wypłaty za wynajem", "Opinie o Rentulo", "Zaloguj się lub utwórz konto."]
  })[navGetLanguage()] || ["Můj účet", "Účet a zabezpečení", "Pomoc a informace", "Ověření totožnosti", "Výplaty za pronájmy", "Zkušenosti s Rentulem", "Přihlaste se nebo si vytvořte účet."];
  document.getElementById("mobileAccountTitle").textContent = labels[0];
  document.title = labels[0] + " - Rentulo";
  const row = (href, label) => '<a class="mobile-account-row" href="' + href + '"><span>' + navEscapeHtml(label) + '</span><span class="mobile-account-chevron" aria-hidden="true">›</span></a>';
  const group = (title, rows) => '<section class="mobile-account-group"><h2>' + navEscapeHtml(title) + '</h2><div class="mobile-account-card">' + rows + '</div></section>';
  const login = row("prihlaseni.html", navTranslate("nav.login", "Přihlásit se")) + row("registrace.html", navTranslate("nav.register", "Registrovat se"));
  const settings = row("nastaveni.html#profileForm", navTranslate("settings.profileTitle", "Osobní údaje")) + row("nastaveni.html#identitySettingsSection", labels[3]) + row("nastaveni.html#connectSettingsSection", labels[4]) + row("nastaveni.html#notificationSettingsSection", navTranslate("settings.smsTitle", "SMS upozornění")) + row("historie.html", navProfileText("history")) + row("nastaveni.html#passwordForm", navTranslate("settings.passwordTitle", "Změna hesla")) + row("nastaveni.html#accountCancellationSection", navTranslate("settings.cancelAccountTitle", "Zrušení účtu"));
  const help = row("jak-to-funguje.html", navTranslate("nav.howItWorks", "Jak to funguje")) + row("kontakt.html", navProfileText("contact")) + row("zkusenosti.html", labels[5]) + row("kontakt.html#nahlaseni-obsahu", navTranslate("footer.reportIllegal", "Nahlásit nezákonný obsah")) + row("obchodni-podminky.html", navTranslate("contact.termsLink", "Obchodní podmínky")) + row("ochrana-osobnich-udaju.html", navTranslate("contact.privacyLink", "Ochrana osobních údajů"));
  return (currentUser ? navMobileProfileSummary() + group(labels[1], settings) : '<p class="mobile-account-guest">' + navEscapeHtml(labels[6]) + '</p><div class="mobile-account-card">' + login + '</div>') + '<div class="mobile-account-card mobile-account-language">' + navLanguageControl() + '</div>' + group(labels[2], help) + (currentUser ? '<button type="button" class="mobile-account-logout" data-nav-logout="true">' + navEscapeHtml(navProfileText("logout")) + '</button>' : '');
}
`;
    source = once(source, 'function renderSharedNavigation(activePage) {', accountRenderer + '\nfunction renderSharedNavigation(activePage) {');
    source = once(source, '  navInjectStyles();\n\n  const currentUser = navGetCurrentUser();', `  navInjectStyles();
  const currentUser = navGetCurrentUser();
  const pin = document.getElementById("mobileOwnerPinButton");
  if (pin) {
    pin.hidden = !currentUser;
    pin.textContent = navProfileText("pin");
  }
  window.dispatchEvent(new Event("rentuloMobileAccountCountsChanged"));
  if (activePage !== "mobile-account") {
    nav.hidden = true;
    return;
  }
  nav.hidden = false;`);
    const menuStart = '  if (currentUser) {\n    nav.innerHTML = `';
    const menuEnd = '  const profileButton = document.getElementById("sharedProfileButton");';
    const menu = between(source, menuStart, menuEnd);
    source = once(source, menu, '  nav.innerHTML = navRenderAppAccount(currentUser);\n');
    source = once(source, '  nav.classList.toggle("is-user-navigation", Boolean(currentUser));', '  nav.classList.remove("is-user-navigation");');
    const obsolete = between(source, '  const storedNotificationCount = Number(window.rentuloAccountNotificationCount);\n  const notificationCount = Number.isFinite(storedNotificationCount) ? storedNotificationCount : 0;\n\n  const isHowActive', '\n  nav.innerHTML = navRenderAppAccount(currentUser);');
    source = once(source, obsolete, '');
    // All former footer links are now reachable in the account hub, even as a guest.
    source = once(source, 'function navRenderCreditFooter(page) {', 'function navRenderCreditFooter(page) {\n  if (document.documentElement.hasAttribute("data-rentulo-mobile-page")) return;');
    return source;
  });
  // The original PIN modal now opens in My listings. A same-page hash change
  // would not run the existing handoff initializer, so force a full reload.
  // PIN, session TTL, owner match, and both server verification calls stay intact.
  edit('pickup-security.js', source => once(source,
    '          window.location.assign("moje-nabidky.html#handoff-" + encodeURIComponent(data.reservation_id));',
    `          const target = "moje-nabidky.html#handoff-" + encodeURIComponent(data.reservation_id);
          if (document.documentElement.dataset.rentuloMobilePage === "moje-nabidky.html") {
            window.history.replaceState(window.history.state, "", target);
            window.location.reload();
          } else window.location.assign(target);`));
  for (const name of ['login-page.js', 'password-recovery-page.js']) {
    edit(name, source => once(source, 'case "nastaveni.html":', 'case "ucet-mobile.html":\n          return "ucet-mobile.html";\n        case "nastaveni.html":'));
  }
  // Settings initially hide their forms until data has loaded. Anchor links
  // from the account hub must land on the requested existing section after load.
  edit('settings-page.js', source => once(source, '      content.hidden = isLoading || isError;', `      const wasHidden = content.hidden;
      content.hidden = isLoading || isError;
      const anchors = ["#profileForm", "#notificationSettingsSection", "#passwordForm", "#accountCancellationSection", "#languageSettingsSection"];
      if (wasHidden && !content.hidden && anchors.includes(window.location.hash)) {
        const target = document.getElementById(window.location.hash.slice(1));
        window.requestAnimationFrame(() => { if (target && target.getClientRects().length) target.closest(".settings-card")?.scrollIntoView({block: "start"}); });
      }`));
  edit('home-page.js', source => {
    source = once(source, '  loadHomeMapOffers();', '  loadHomeMapOffers().catch(showHomeMapError);');
    source = once(source, 'if (!supabaseClient || typeof window.L === "undefined") {', 'if (!supabaseClient) {');
    source = once(source, 'if (homeMap || typeof window.L === "undefined") return;', 'if (homeMap || typeof window.L === "undefined" || !document.getElementById("mobileHomeMap")?.open) return;');
    source = once(source, '    previews.setAttribute("aria-label", homeTranslate("home.latestInView", "Nejnovější nabídky v zobrazené oblasti"));', '    previews.setAttribute("aria-labelledby", "mobileListingsTitle");');
    source = once(source, '  if (!homeMap || homeMapLoadState !== "ready") return;\n\n  const bounds = homeMap.getBounds();\n  const latest = homeMapOffers.filter(function (offer) {\n    return bounds.contains([offer.map_latitude, offer.map_longitude]);\n  }).sort(function (a, b) {\n    return (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0);\n  }).slice(0, 3);', '  if (homeMapLoadState !== "ready") {\n    window.rentuloMobileHome.showFeedStatus(homeMapLoadState);\n    return;\n  }\n\n  const latest = homeMapOffers.slice().sort(function (a, b) {\n    return (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0);\n  }).slice(0, 6);');
    source = once(source, '  container.hidden = latest.length === 0;', '  container.hidden = latest.length === 0;\n  window.rentuloMobileHome.showFeedStatus(latest.length ? "ready" : "empty");');
    source = once(source, 'card.href = "/nabidka/" + encodeURIComponent(offer.id);', 'card.href = "detail.html?id=" + encodeURIComponent(offer.id);');
    source = once(source, 'link.href = "/nabidka/" + encodeURIComponent(best.id);', 'link.href = "detail.html?id=" + encodeURIComponent(best.id);');
    // Category browsing is independent of the hidden search form.
    const oldCategory = between(source, 'function setupCategorySearch() {', '\nfunction applyHomeDynamicTranslations() {');
    source = once(source, oldCategory, `function setupCategorySearch() {
  document.querySelectorAll(".home-point-button").forEach(function (button) {
    button.addEventListener("click", function () {
      const params = new URLSearchParams();
      if (button.dataset.category) params.set("kategorie", button.dataset.category);
      window.location.href = "vysledky.html" + (params.toString() ? "?" + params.toString() : "");
    });
  });
}`);
    // Do not let a hidden Leaflet map reset or invalidate the view.
    source = once(source, '  initializeHomeMap();\n\n  if (homeMapLoadState === "loading")', '  if (!document.getElementById("mobileHomeMap")?.open) return;\n  initializeHomeMap();\n\n  if (homeMapLoadState === "loading")');
    return source;
  });
  edit('results-page.js', source => once(once(source, 'const url = "/nabidka/" + encodeURIComponent(offerId);', 'const url = "detail.html?id=" + encodeURIComponent(offerId);'), 'return url + "?" + params.toString();', 'return url + "&" + params.toString();'));
  edit('detail-page.js', source => once(source, '      if (!/^https?:$/.test(window.location.protocol)) return;', '      if (document.documentElement.hasAttribute("data-rentulo-mobile-page")) return;\n      if (!/^https?:$/.test(window.location.protocol)) return;'));
  edit('identity-required.js', source => once(source, 'return "/nabidka/" + id + "?" + new URLSearchParams({ od: context.from, do: context.to, cas: context.time }).toString();', 'return "detail.html?" + new URLSearchParams({ id, od: context.from, do: context.to, cas: context.time }).toString();'));
}
