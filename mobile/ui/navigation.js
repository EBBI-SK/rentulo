/* Mobile-only shell. One bottom navigation and a dedicated account hub. */
(function () {
  'use strict';
  const page = document.documentElement.dataset.rentuloMobilePage;
  if (!page || document.getElementById('rentuloMobileTabs')) return;

  const authPages = new Set(['prihlaseni.html', 'registrace.html', 'obnova-hesla.html', 'ucet-vytvoren.html']);
  const tabs = [
    { key: 'search', href: 'index.html', pages: ['index.html', 'vysledky.html', 'detail.html'], icon: '<circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/>' },
    { key: 'reservations', href: 'moje-rezervace.html', pages: ['moje-rezervace.html'], icon: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18M8 15h3m3 0h2"/>' },
    { key: 'add', href: 'nabidnout.html', pages: ['nabidnout.html'], icon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>' },
    { key: 'offers', href: 'moje-nabidky.html', pages: ['moje-nabidky.html', 'edit-nabidka.html'], icon: '<path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v10M7.5 5l9 4"/>' },
    { key: 'account', href: 'ucet-mobile.html', pages: ['ucet-mobile.html', 'nastaveni.html', 'historie.html', 'jak-to-funguje.html', 'kontakt.html', 'obchodni-podminky.html', 'ochrana-osobnich-udaju.html', 'zkusenosti.html'], icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>' }
  ];
  const translations = {
    cs: { menu: 'Hlavní navigace', search: 'Hledat', reservations: 'Rezervace', add: 'Přidat', offers: 'Nabídky', account: 'Účet', back: 'Zpět' },
    sk: { menu: 'Hlavná navigácia', search: 'Hľadať', reservations: 'Rezervácie', add: 'Pridať', offers: 'Ponuky', account: 'Účet', back: 'Späť' },
    en: { menu: 'Main navigation', search: 'Search', reservations: 'Bookings', add: 'Add', offers: 'Listings', account: 'Account', back: 'Back' },
    de: { menu: 'Hauptnavigation', search: 'Suche', reservations: 'Buchungen', add: 'Hinzufügen', offers: 'Angebote', account: 'Konto', back: 'Zurück' },
    pl: { menu: 'Nawigacja główna', search: 'Szukaj', reservations: 'Rezerwacje', add: 'Dodaj', offers: 'Oferty', account: 'Konto', back: 'Wstecz' }
  };
  const svg = (paths) => '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths + '</svg>';
  let nav = null;
  let addedBack = null;
  const legalPage = page === 'obchodni-podminky.html' || page === 'ochrana-osobnich-udaju.html';
  let legalAuthReady = false;

  // Reuse the shared navigation's cached auth state. This is display only.
  function updateLegalRegistrationLink() {
    if (!legalPage || !legalAuthReady || typeof navIsLoggedIn !== 'function') return;
    if (navIsLoggedIn()) delete document.documentElement.dataset.rentuloLegalGuest;
    else document.documentElement.dataset.rentuloLegalGuest = 'true';
  }

  function updateLanguage() {
    const lang = typeof window.getRentuloLanguage === 'function' ? window.getRentuloLanguage() : document.documentElement.lang;
    const text = translations[lang] || translations.cs;
    if (nav) {
      nav.setAttribute('aria-label', text.menu);
      for (const link of nav.querySelectorAll('[data-mobile-tab]')) {
        link.querySelector('.rentulo-mobile-tab-label').textContent = text[link.dataset.mobileTab];
      }
    }
    updateCounts();
    if (addedBack) addedBack.textContent = '\u2190 ' + text.back;
  }

  function updateCounts() {
    updateLegalRegistrationLink();
    if (!nav) return;
    const counts = window.rentuloAccountNotificationCounts || {};
    for (const link of nav.querySelectorAll('[data-mobile-tab]')) {
      const badge = link.querySelector('.rentulo-mobile-tab-count');
      if (!badge) continue;
      const count = Number(counts[link.dataset.mobileTab]);
      const value = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
      badge.hidden = !value;
      badge.textContent = value > 99 ? '99+' : String(value || '');
    }
  }

  if (!authPages.has(page)) {
    nav = document.createElement('nav');
    nav.id = 'rentuloMobileTabs';
    for (const tab of tabs) {
      const link = document.createElement('a');
      link.href = tab.href;
      link.dataset.mobileTab = tab.key;
      if (tab.pages.includes(page)) link.setAttribute('aria-current', 'page');
      // Icon paths are fixed application constants, not user-supplied data.
      link.innerHTML = '<span class="rentulo-mobile-tab-icon">' + svg(tab.icon) + '<span class="rentulo-mobile-tab-count" hidden></span></span><span class="rentulo-mobile-tab-label"></span>';
      nav.appendChild(link);
    }
    document.body.appendChild(nav);
  }

  // Reuse existing contextual back links and their listeners, including detail dates.
  // Auth screens use safe public fallbacks instead of returning to a protected page
  // that would immediately redirect to login again.
  if (page !== 'index.html' && page !== 'ucet-mobile.html') {
    let back = document.querySelector('a[data-rentulo-back="true"]');
    if (!back && authPages.has(page)) {
      const main = document.querySelector('main');
      if (main) {
        back = document.createElement('a');
        back.href = page === 'obnova-hesla.html' || page === 'ucet-vytvoren.html' ? 'prihlaseni.html' : 'index.html';
        main.prepend(back);
        addedBack = back;
      }
    }
    if (back) back.classList.add('rentulo-mobile-back');
  }
  updateLanguage();
  document.addEventListener('rentuloLanguageChanged', updateLanguage);
  window.addEventListener('pageshow', updateLanguage);
  window.addEventListener('rentuloMobileAccountCountsChanged', updateCounts);
  if (legalPage && typeof navGetVerifiedUser === 'function') {
    // The existing helper returns the same promise used by shared navigation.
    // Keep the link hidden until its initial state is resolved (no flash).
    void navGetVerifiedUser().then(() => {
      legalAuthReady = true;
      updateLegalRegistrationLink();
    }, () => {});
  }
})();
