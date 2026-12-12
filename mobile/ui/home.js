/* App home only: no location request on launch, no new data or notification service. */
(function () {
  'use strict';
  const languages = {
    cs: { introCopy: 'Půjčujte si věci od lidí ve svém okolí.', ownerTitle: "Máte věci, které nevyužíváte?", ownerDescription: "Půjčujte je ostatním a vydělávejte.", ownerAction: "Přidat nabídku", title: 'Co si dnes půjčíte?', searchTitle: 'Vyhledat věc', searchLink: 'Vyhledat věc k půjčení', chooseLocation: 'Celá ČR · vybrat lokalitu', back: '← Zpět', subtitle: 'Najděte věci k půjčení ve svém okolí.', itemLabel: 'Co hledáte?', itemPlaceholder: 'Např. vrtačka, sekačka…', locationLabel: 'Kde?', locationPlaceholder: 'Město nebo PSČ', categories: 'Kategorie', latest: 'Nejnovější nabídky', all: 'Zobrazit vše', map: 'Zobrazit na mapě', empty: 'Na mapě zatím nejsou žádné nabídky. Prohlédněte si všechny nabídky.' },
    sk: { introCopy: 'Požičiavajte si veci od ľudí vo svojom okolí.', ownerTitle: "Máte veci, ktoré nevyužívate?", ownerDescription: "Požičiavajte ich ostatným a zarábajte.", ownerAction: "Pridať ponuku", title: 'Čo si dnes požičiate?', searchTitle: 'Vyhľadať vec', searchLink: 'Vyhľadať vec na prenájom', chooseLocation: 'Celá ČR · vybrať lokalitu', back: '← Späť', subtitle: 'Nájdite veci na prenájom vo svojom okolí.', itemLabel: 'Čo hľadáte?', itemPlaceholder: 'Napr. vŕtačka, kosačka…', locationLabel: 'Kde?', locationPlaceholder: 'Mesto alebo PSČ', categories: 'Kategórie', latest: 'Najnovšie ponuky', all: 'Zobraziť všetko', map: 'Zobraziť na mape', empty: 'Na mape zatiaľ nie sú žiadne ponuky. Prezrite si všetky ponuky.' },
    en: { introCopy: 'Rent things from people near you.', ownerTitle: "Have things you don’t use?", ownerDescription: "Rent them out to others and earn money.", ownerAction: "Add a listing", title: 'What will you rent today?', searchTitle: 'Find something to rent', searchLink: 'Search for something to rent', chooseLocation: 'All Czechia · choose location', back: '← Back', subtitle: 'Find things to rent near you.', itemLabel: 'What are you looking for?', itemPlaceholder: 'E.g. drill, lawn mower…', locationLabel: 'Where?', locationPlaceholder: 'City or postal code', categories: 'Categories', latest: 'Latest listings', all: 'View all', map: 'Show on map', empty: 'No listings to preview on the map yet. Browse all listings.' },
    de: { introCopy: 'Mieten Sie Dinge von Menschen in Ihrer Nähe.', ownerTitle: "Haben Sie Dinge, die Sie nicht nutzen?", ownerDescription: "Vermieten Sie sie an andere und verdienen Sie Geld.", ownerAction: "Angebot hinzufügen", title: 'Was möchten Sie heute mieten?', searchTitle: 'Mietangebote suchen', searchLink: 'Nach Mietangeboten suchen', chooseLocation: 'Ganz Tschechien · Ort wählen', back: '← Zurück', subtitle: 'Finden Sie Mietangebote in Ihrer Nähe.', itemLabel: 'Was suchen Sie?', itemPlaceholder: 'Z. B. Bohrmaschine, Rasenmäher…', locationLabel: 'Wo?', locationPlaceholder: 'Ort oder PLZ', categories: 'Kategorien', latest: 'Neueste Angebote', all: 'Alle anzeigen', map: 'Auf der Karte anzeigen', empty: 'Noch keine Angebote auf der Karte. Alle Angebote ansehen.' },
    pl: { introCopy: 'Wypożyczaj rzeczy od osób w swojej okolicy.', ownerTitle: "Masz rzeczy, których nie używasz?", ownerDescription: "Wypożyczaj je innym i zarabiaj.", ownerAction: "Dodaj ofertę", title: 'Co dziś wypożyczysz?', searchTitle: 'Znajdź rzecz do wypożyczenia', searchLink: 'Szukaj rzeczy do wypożyczenia', chooseLocation: 'Całe Czechy · wybierz lokalizację', back: '← Wstecz', subtitle: 'Znajdź rzeczy do wypożyczenia w swojej okolicy.', itemLabel: 'Czego szukasz?', itemPlaceholder: 'Np. wiertarka, kosiarka…', locationLabel: 'Gdzie?', locationPlaceholder: 'Miasto lub kod pocztowy', categories: 'Kategorie', latest: 'Najnowsze oferty', all: 'Zobacz wszystkie', map: 'Pokaż na mapie', empty: 'Brak ofert do wyświetlenia na mapie. Zobacz wszystkie oferty.' }
  };
  // A distinct search screen within the packaged local index route. No hidden
  // filters affect browsing. The original form keeps its validated submit path.
  const isSearch = new URLSearchParams(window.location.search || '').get('view') === 'search';
  document.documentElement.dataset.mobileHomeView = isSearch ? 'search' : 'browse';
  document.getElementById('mobileHomeTitle')?.closest('.mobile-home')?.setAttribute('aria-labelledby', isSearch ? 'mobileHomeSearchTitle' : 'mobileHomeTitle');
  for (const node of document.querySelectorAll('.mobile-search-only')) node.hidden = !isSearch;
  for (const node of document.querySelectorAll('.mobile-browse-only')) node.hidden = isSearch;
  const text = () => languages[window.getRentuloLanguage?.()] || languages.cs;
  let state = 'loading';
  function showFeedStatus(next) {
    state = next;
    const node = document.getElementById('mobileHomeFeedStatus');
    node.removeAttribute('data-i18n');
    node.hidden = state === 'ready';
    if (state === 'empty') node.textContent = text().empty;
    else if (state === 'error') node.textContent = homeTranslate('results.empty.loadErrorTitle', 'Nabídky se nepodařilo načíst.');
    else if (state === 'loading') node.textContent = homeTranslate('results.empty.loadingTitle', 'Načítám nabídky...');
    else node.textContent = '';
  }
  window.rentuloMobileHome = { showFeedStatus };
  function updateLanguage() {
    for (const node of document.querySelectorAll('[data-mobile-home-text]')) node.textContent = text()[node.dataset.mobileHomeText];
    for (const node of document.querySelectorAll('[data-mobile-home-placeholder]')) node.placeholder = text()[node.dataset.mobileHomePlaceholder];
    showFeedStatus(state);
  }
  function showMap() {
    if (typeof window.L === 'undefined') {
      const status = document.getElementById('homeMapStatus');
      status.hidden = false;
      status.textContent = homeTranslate('home.mapUnavailable', 'Mapu se teď nepodařilo načíst.');
      return;
    }
    if (!homeMap) renderHomeOffersMap();
    else {
      homeMap.invalidateSize();
      // A load may have completed while the map was collapsed.
      if (homeMapLoadState !== lastMapState || homeMapOffers !== lastMapOffers) renderHomeOffersMap();
      updateHomeMapViewportStatus();
    }
    lastMapState = homeMapLoadState;
    lastMapOffers = homeMapOffers;
  }
  let lastMapState = null;
  let lastMapOffers = null;
  const map = document.getElementById('mobileHomeMap');
  map.addEventListener('toggle', () => { if (map.open) requestAnimationFrame(() => { if (map.open) showMap(); }); });
  document.addEventListener('rentuloLanguageChanged', updateLanguage);
  document.addEventListener('DOMContentLoaded', () => {
    updateLanguage();
    if (!isSearch && homeMapReturnView) map.open = true;
  });
})();
