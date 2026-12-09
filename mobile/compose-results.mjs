import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The web markup and business logic remain untouched; adapt the packaged app only.
function once(text, needle, replacement) {
  if (text.split(needle).length !== 2) throw new Error('Unexpected results source: ' + needle.slice(0, 100));
  return text.replace(needle, () => replacement);
}
function extract(text, pattern) {
  const matches = [...text.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'))];
  if (matches.length !== 1) throw new Error('Missing unique results fragment: ' + pattern);
  return matches[0][0];
}
export function composeMobileResults(html, template) {
  const main = extract(html, /<main class="results-page">[\s\S]*?<\/main>/);
  const parts = {
    BACK: extract(main, /<a href="index\.html" class="results-back-link"[^>]*>[\s\S]*?<\/a>/),
    TITLE: extract(main, /<h1 id="resultsTitle"[^>]*>[\s\S]*?<\/h1>/),
    BANNER: extract(main, /<div class="nearby-results-banner"[\s\S]*?<\/div>/),
    SEARCH_INPUT: extract(main, /<input id="results-search-what"[^>]*\/>/),
    SEARCH_BUTTON: extract(main, /<button id="results-search-button"[\s\S]*?<\/button>/),
    LOCATION_INPUT: extract(main, /<input id="results-search-where"[^>]*\/>/),
    DATE_HEADING: extract(main, /<span class="results-search-field-heading" id="results-when-heading"[\s\S]*?<\/span>/),
    DATE_PICKER: extract(main, /<details class="search-date-picker" id="results-search-when">[\s\S]*?<\/details>/),
    FILTERS: extract(main, /<aside class="filters-card">[\s\S]*?<\/aside>/),
    DATE_STATUS: extract(main, /<p id="results-date-status"[^>]*>[\s\S]*?<\/p>/),
    LIST: extract(main, /<section class="results-list" id="resultsList"[^>]*>[\s\S]*?<\/section>/)
  };
  for (const [name, value] of Object.entries(parts)) template = once(template, `<!--${name}-->`, value);
  return once(html, main, template.trim())
    .replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-results.css" />\n</head>')
    .replace(/<\/body>/i, '  <script src="js/mobile-results.js"></script>\n</body>');
}
export function adaptMobileResults(output) {
  const path = join(output, 'js', 'results-page.js');
  let source = readFileSync(path, 'utf8');
  const oldCard = extract(source, /    function renderOfferCard\(offer, index\) \{[\s\S]*?\n    \}\n(?=const HOME_CATEGORY_GROUPS)/);
  source = once(source, oldCard, `    function renderOfferCard(offer, index) {
      const offerId = getOfferId(offer);
      const name = getOfferName(offer);
      const city = getOfferCity(offer);
      const category = resultsCategoryLabel(getOfferCategory(offer));
      const price = formatResultsNumber(getOfferPrice(offer));
      const currency = resultsTranslate("results.currency", "Kč");
      const perDay = window.rentuloMobileResults.perDay();
      return \`
        <a class="result-card mobile-result-card" href="\${escapeHtml(getResultOfferDetailLink(offerId))}">
          \${renderResultImage(offer, index < 2)}
          <div class="mobile-result-copy">
            <h2 class="result-title">\${escapeHtml(name)}</h2>
            <p class="mobile-result-price">\${escapeHtml(price)} \${escapeHtml(currency)} / \${escapeHtml(perDay)}</p>
            <p class="mobile-result-city">\${escapeHtml(city)}</p>
            <p class="mobile-result-category">\${escapeHtml(category)}</p>
            <p class="mobile-result-rating" data-owner-rating-id="\${escapeHtml(getOfferOwnerId(offer))}">\${escapeHtml(formatOwnerRating(offer))}</p>
            \${isNearbySearchMode() ? '<p class="mobile-result-distance">' + escapeHtml(formatDistance(getOfferDistanceKm(offer))) + '</p>' : ''}
          </div>
        </a>\`;
    }
`);
  source = once(source, 'sizes="(max-width: 430px) calc(100vw - 58px), (max-width: 760px) calc(100vw - 62px), (min-width: 1101px) 140px, 154px"', 'sizes="(min-width: 600px) 220px, calc((100vw - 50px) / 2)"');
  source = once(source, '      const requestId = ++resultsDateRenderId;', '      const requestId = ++resultsDateRenderId;\n      window.rentuloMobileResults.setResults(null);');
  source = once(source, '    function renderEmptyResults(type) {', '    function renderEmptyResults(type) {\n      window.rentuloMobileResults.setResults(type === "no-match" || type === "no-offers" ? [] : null);');
  source = once(source, '      const sortedOffers = sortOffersForNearbySearch(availableOffers);', '      const sortedOffers = sortOffersForNearbySearch(availableOffers);\n      window.rentuloMobileResults.setResults(sortedOffers);');
  writeFileSync(path, source, 'utf8');
}
