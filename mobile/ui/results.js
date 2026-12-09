/* App-only results controls. The original filter/date logic is reused. */
(function () {
  'use strict';
  if (document.documentElement.dataset.rentuloMobilePage !== 'vysledky.html') return;
  const translations = {
    cs: { location: 'Lokalita', done: 'Hotovo', clear: 'Vymazat hledání', map: 'Mapa', list: 'Seznam', count: 'Nalezeno', perDay: 'den', approximate: 'Mapa zobrazuje pouze přibližnou polohu.', mapped: 'Na mapě', title: 'Výsledky vyhledávání', noPins: 'Žádná z těchto nabídek nemá veřejnou polohu.' },
    sk: { location: 'Lokalita', done: 'Hotovo', clear: 'Vymazať hľadanie', map: 'Mapa', list: 'Zoznam', count: 'Nájdené', perDay: 'deň', approximate: 'Mapa zobrazuje iba približnú polohu.', mapped: 'Na mape', title: 'Výsledky vyhľadávania', noPins: 'Žiadna z týchto ponúk nemá verejnú polohu.' },
    en: { location: 'Location', done: 'Done', clear: 'Clear search', map: 'Map', list: 'List', count: 'Results', perDay: 'day', approximate: 'The map shows approximate locations only.', mapped: 'On map', title: 'Search results', noPins: 'None of these listings has a public location.' },
    de: { location: 'Ort', done: 'Fertig', clear: 'Suche löschen', map: 'Karte', list: 'Liste', count: 'Ergebnisse', perDay: 'Tag', approximate: 'Die Karte zeigt nur ungefähre Standorte.', mapped: 'Auf der Karte', title: 'Suchergebnisse', noPins: 'Keines dieser Angebote hat einen öffentlichen Standort.' },
    pl: { location: 'Lokalizacja', done: 'Gotowe', clear: 'Wyczyść wyszukiwanie', map: 'Mapa', list: 'Lista', count: 'Wyniki', perDay: 'dzień', approximate: 'Mapa pokazuje wyłącznie przybliżone lokalizacje.', mapped: 'Na mapie', title: 'Wyniki wyszukiwania', noPins: 'Żadna z tych ofert nie ma publicznej lokalizacji.' }
  };
  const $ = id => document.getElementById(id);
  const copy = () => translations[window.getRentuloLanguage?.()] || translations.cs;
  const what = $('results-search-what');
  const where = $('results-search-where');
  const date = $('results-search-when');
  const location = $('mobileResultsLocation');
  const filters = $('mobileResultsFilters');
  const toolbar = document.querySelector('.mobile-results-toolbar');
  const disclosures = [location, date, filters];
  const count = $('mobileResultsCount');
  const toggle = $('mobileResultsMapToggle');
  const panel = $('mobileResultsMapPanel');
  const stage = $('mobileResultsMap');
  const status = $('mobileResultsMapStatus');
  const list = $('resultsList');
  let offers = null, map = null, generation = 0, leafletLoading = null;

  function updateControls() {
    $('mobileResultsClear').hidden = !what.value;
    const chosen = where.value.trim();
    const whereValue = $('mobileResultsLocationValue');
    whereValue.textContent = chosen;
    whereValue.hidden = !chosen;
    location.toggleAttribute('data-active', Boolean(chosen));
    const activeCount = Number(Boolean($('categoryFilter').value)) + Number(Boolean($('priceFilter').value));
    filters.toggleAttribute('data-active', activeCount > 0);
    $('mobileResultsFilterValue').textContent = String(activeCount);
    $('mobileResultsFilterValue').hidden = !activeCount;
  }
  function updateText() {
    for (const element of document.querySelectorAll('[data-mobile-results-text]')) element.textContent = copy()[element.dataset.mobileResultsText];
    for (const element of document.querySelectorAll('[data-mobile-results-aria]')) element.setAttribute('aria-label', copy()[element.dataset.mobileResultsAria]);
    if (!isNearbySearchMode()) $('resultsTitle').textContent = copy().title;
    toggle.querySelector('span').textContent = panel.hidden ? copy().map : copy().list;
    count.hidden = offers === null;
    count.textContent = offers === null ? '' : copy().count + ': ' + formatResultsNumber(offers.length);
    updateControls();
  }
  function closeMap() {
    generation++;
    if (map) { map.remove(); map = null; }
    panel.hidden = true;
    stage.hidden = true;
    status.textContent = '';
    list.hidden = false;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.querySelector('span').textContent = copy().map;
  }
  function setResults(next) {
    closeMap();
    offers = next === null ? null : next.slice();
    toggle.hidden = !offers?.length;
    updateText();
  }
  window.rentuloMobileResults = { setResults, perDay: () => copy().perDay };
  function closeDisclosures(except) {
    for (const item of disclosures) if (item !== except) item.open = false;
  }
  // Use the summary click rather than asynchronous toggle events to prevent
  // one disclosure's queued close from collapsing another newly opened one.
  for (const item of disclosures) {
    item.querySelector('summary').addEventListener('click', () => { if (!item.open) closeDisclosures(item); });
    item.addEventListener('keydown', event => {
      if (event.key === 'Escape' && item.open) { item.open = false; item.querySelector('summary').focus(); }
    });
  }
  document.addEventListener('pointerdown', event => { if (!toolbar.contains(event.target)) closeDisclosures(); });
  for (const button of document.querySelectorAll('[data-mobile-results-apply]')) {
    button.addEventListener('click', () => {
      const item = button.closest('details');
      applySearchAndUpdateUrl();
      item.open = false;
      item.querySelector('summary').focus();
    });
  }
  where.addEventListener('keydown', event => { if (event.key === 'Enter') { location.open = false; location.querySelector('summary').focus(); } });
  what.addEventListener('input', updateControls);
  where.addEventListener('input', updateControls);
  $('mobileResultsClear').addEventListener('click', () => { what.value = ''; applySearchAndUpdateUrl(); what.focus(); });
  $('results-search-button').addEventListener('click', () => { closeDisclosures(); what.blur(); });
  document.addEventListener('rentuloLanguageChanged', updateText);
  document.addEventListener('DOMContentLoaded', updateText);
  updateText();

  // Reuse the same pinned Leaflet version and approximate public map RPC as
  // the existing Rentulo home. Never send visitor GPS or exact pickup addresses.
  // Load map resources only on an explicit tap. A failed map never blocks listings.
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletLoading) return leafletLoading;
    leafletLoading = new Promise((resolve, reject) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
      const script = document.createElement('script'); script.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
      const fail = () => { css.remove(); script.remove(); reject(new Error('Map resources unavailable')); };
      const timeout = setTimeout(fail, 12000);
      Promise.all([css, script].map(el => new Promise((ok, bad) => { el.onload = ok; el.onerror = bad; document.head.appendChild(el); }))).then(() => {
        clearTimeout(timeout); if (window.L) resolve(window.L); else fail();
      }, () => { clearTimeout(timeout); fail(); });
    }).catch(error => { leafletLoading = null; throw error; });
    return leafletLoading;
  }
  async function openMap() {
    if (!offers?.length) return;
    closeDisclosures();
    const token = ++generation;
    const currentOffers = offers.slice();
    panel.hidden = false;
    list.hidden = true;
    stage.hidden = true;
    toggle.setAttribute('aria-expanded', 'true');
    toggle.querySelector('span').textContent = copy().list;
    status.textContent = resultsTranslate('home.mapLoading', 'Načítám nabídky do mapy...');
    try {
      const client = getSupabaseClient();
      if (!client) throw new Error('Public map unavailable');
      const {data, error} = await client.rpc('get_public_map_offers');
      if (token !== generation) return;
      if (error || !Array.isArray(data)) throw new Error('Public map unavailable');
      const byId = new Map(currentOffers.map(offer => [String(getOfferId(offer)), offer]));
      const seen = new Set();
      const points = [];
      for (const row of data) {
        const id = String(row?.id || '');
        if (!byId.has(id) || seen.has(id)) continue;
        const lat = parseResultsGpsCoordinate(row.map_latitude, -90, 90);
        const lng = parseResultsGpsCoordinate(row.map_longitude, -180, 180);
        if (lat === null || lng === null) continue;
        seen.add(id);
        points.push({ lat, lng, offer: byId.get(id) });
      }
      if (!points.length) { status.textContent = copy().noPins; list.hidden = false; return; }
      const L = await loadLeaflet();
      if (token !== generation) return;
      stage.hidden = false;
      map = L.map(stage, {scrollWheelZoom: false}).setView([49.8, 15.5], 6);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 18, attribution: '&copy; OpenStreetMap'}).addTo(map).on('tileerror', () => {
        if (token === generation) { status.textContent = resultsTranslate('home.mapUnavailable', 'Mapu se teď nepodařilo načíst.'); list.hidden = false; }
      });
      for (const point of points) {
        // Construct popup with DOM nodes, not untrusted HTML.
        const link = document.createElement('a');
        link.href = getResultOfferDetailLink(getOfferId(point.offer));
        link.textContent = getOfferName(point.offer);
        L.circleMarker([point.lat, point.lng], {radius: 10, color: '#fff', weight: 2, fillColor: '#176747', fillOpacity: 1}).addTo(map).bindPopup(link);
      }
      map.fitBounds(points.map(point => [point.lat, point.lng]), {padding: [25, 25], maxZoom: 12});
      status.textContent = copy().mapped + ': ' + formatResultsNumber(points.length) + ' / ' + formatResultsNumber(currentOffers.length);
      requestAnimationFrame(() => { if (token === generation) map?.invalidateSize(); });
    } catch (error) {
      if (token !== generation) return;
      if (map) { map.remove(); map = null; }
      stage.hidden = true;
      list.hidden = false;
      status.textContent = resultsTranslate('home.mapUnavailable', 'Mapu se teď nepodařilo načíst. Nabídky zůstávají dostupné.');
    }
  }
  toggle.addEventListener('click', () => { if (panel.hidden) openMap(); else closeMap(); });
})();
