import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Change presentation only in the packaged app, never in the web source.
function once(text, needle, replacement) {
  if (text.split(needle).length !== 2) throw new Error('Unexpected detail source: ' + needle.slice(0, 100));
  return text.replace(needle, () => replacement);
}
function extract(text, pattern) {
  const matches = [...text.matchAll(new RegExp(pattern.source, pattern.flags + (pattern.flags.includes('g') ? '' : 'g')))];
  if (matches.length !== 1) throw new Error('Missing unique detail fragment: ' + pattern);
  return matches[0][0];
}
export function composeMobileDetail(html) {
  const back = extract(html, /<a\b[^>]*id="detailBackLink"[^>]*>[\s\S]*?<\/a>/);
  return once(html, back, `<div class="mobile-detail-heading">${back}<span id="mobileDetailHeading">Detail nabídky</span></div>`)
    .replace(/<\/head>/i, '  <link rel="stylesheet" href="css/mobile-detail.css" />\n</head>');
}

// App-only date presentation. The original date inputs and their change handlers
// remain the sole source of truth for availability, duration and reservation writes.
function setupMobileBookingDates() {
  const start = document.getElementById('startDate');
  const end = document.getElementById('endDate');
  if (!start || !end || start.dataset.mobileCalendarSource) return;
  const copy = {
    'cs-CZ': ['Vyberte datum', 'Předchozí měsíc', 'Další měsíc', 'Zavřít'],
    'sk-SK': ['Vyberte dátum', 'Predchádzajúci mesiac', 'Nasledujúci mesiac', 'Zavrieť'],
    'en-GB': ['Choose date', 'Previous month', 'Next month', 'Close'],
    'de-DE': ['Datum wählen', 'Vorheriger Monat', 'Nächster Monat', 'Schließen'],
    'pl-PL': ['Wybierz datę', 'Poprzedni miesiąc', 'Następny miesiąc', 'Zamknij']
  };
  const locale = getDetailLocale();
  const [placeholder, previous, next, closeText] = copy[locale] || copy['cs-CZ'];
  const date = value => new Date(value + 'T00:00:00Z');
  const iso = value => value.toISOString().slice(0, 10);
  const monthStart = value => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1));
  const shift = (value, delta) => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + delta, 1));
  const format = (value, options) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(value);
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    return el;
  };
  const panel = make('section', 'mobile-booking-calendar');
  panel.id = 'mobileBookingCalendar';
  panel.hidden = true;
  panel.setAttribute('role', 'group');
  const fields = [start, end];
  const buttons = fields.map(input => {
    const button = make('button', 'mobile-booking-date');
    button.id = input.id + 'Mobile';
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-expanded', 'false');
    input.parentElement.append(button);
    input.parentElement.querySelector('label').htmlFor = button.id;
    return button;
  });
  end.parentElement.after(panel);
  // Only hide the original controls after the replacement is ready.
  for (const input of fields) {
    input.dataset.mobileCalendarSource = 'true';
    input.hidden = true;
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
  }
  let active = null;
  let month = null;
  const fieldLabel = index => detailTranslate(index === 0 ? 'detail.startDate' : 'detail.endDate');
  function sync() {
    fields.forEach((input, index) => {
      const text = input.value ? format(date(input.value), { day: 'numeric', month: 'numeric', year: 'numeric' }) : placeholder;
      buttons[index].textContent = text;
      buttons[index].setAttribute('aria-label', fieldLabel(index) + ': ' + text);
      buttons[index].setAttribute('aria-expanded', String(active === index));
    });
    buttons[1].disabled = !start.value;
  }
  function close(focus = true) {
    const last = active;
    active = null;
    panel.hidden = true;
    sync();
    if (focus && last !== null) buttons[last].focus({ preventScroll: true });
  }
  function open(index, focus = true) {
    if (index === 1 && !start.value) index = 0;
    active = index;
    const input = fields[index];
    const value = input.value && (!input.min || input.value >= input.min) ? input.value : input.min || iso(new Date());
    month = monthStart(date(value));
    panel.hidden = false;
    sync();
    render(focus ? 'day' : null);
  }
  function render(focusTarget = null) {
    const input = fields[active];
    const min = input.min;
    const max = input.max;
    const heading = make('div', 'mobile-calendar-top');
    const title = make('strong', '', fieldLabel(active));
    const dismiss = make('button', 'mobile-calendar-close', closeText);
    dismiss.addEventListener('click', () => close());
    heading.append(title, dismiss);
    const nav = make('div', 'mobile-calendar-nav');
    const prev = make('button', 'mobile-calendar-arrow', '‹');
    const following = make('button', 'mobile-calendar-arrow', '›');
    prev.setAttribute('aria-label', previous);
    following.setAttribute('aria-label', next);
    const lastOfPrevious = new Date(month.getTime() - 86400000);
    prev.disabled = Boolean(min && iso(lastOfPrevious) < min);
    following.disabled = Boolean(max && iso(shift(month, 1)) > max);
    prev.addEventListener('click', () => { month = shift(month, -1); render('prev'); });
    following.addEventListener('click', () => { month = shift(month, 1); render('next'); });
    const monthTitle = make('strong', 'mobile-calendar-month', format(month, { month: 'long', year: 'numeric' }));
    monthTitle.setAttribute('aria-live', 'polite');
    nav.append(prev, monthTitle, following);
    const grid = make('div', 'mobile-calendar-grid');
    const monday = new Date(Date.UTC(2024, 0, 1));
    for (let i = 0; i < 7; i++) {
      grid.append(make('span', 'mobile-calendar-weekday', format(new Date(monday.getTime() + i * 86400000), { weekday: 'short' })));
    }
    const offset = (month.getUTCDay() + 6) % 7;
    for (let i = 0; i < offset; i++) grid.append(make('span', 'mobile-calendar-blank'));
    const last = new Date(shift(month, 1).getTime() - 86400000).getUTCDate();
    let selectedDay = null, firstDay = null;
    for (let day = 1; day <= last; day++) {
      const value = new Date(month.getTime() + (day - 1) * 86400000);
      const key = iso(value);
      const button = make('button', 'mobile-calendar-day', String(day));
      button.dataset.date = key;
      button.disabled = Boolean((min && key < min) || (max && key > max));
      button.setAttribute('aria-label', format(value, { dateStyle: 'full' }));
      button.setAttribute('aria-pressed', String(input.value === key));
      if (key === start.value || key === end.value) button.classList.add('is-endpoint');
      else if (start.value && end.value && key > start.value && key < end.value) button.classList.add('is-in-range');
      if (!button.disabled && !firstDay) firstDay = button;
      if (!button.disabled && key === input.value) selectedDay = button;
      button.addEventListener('click', () => {
        if (button.disabled) return;
        const wasStart = active === 0;
        input.value = key;
        // Existing handler sets end.min, clears invalid end, and calculates price.
        input.dispatchEvent(new Event('change', { bubbles: true }));
        sync();
        if (wasStart) open(1);
        else close();
      });
      grid.append(button);
    }
    panel.setAttribute('aria-label', fieldLabel(active));
    panel.replaceChildren(heading, nav, grid);
    if (focusTarget) {
      const wanted = focusTarget === 'prev' ? prev : focusTarget === 'next' ? following : selectedDay || firstDay;
      (wanted && !wanted.disabled ? wanted : selectedDay || firstDay || dismiss).focus({ preventScroll: true });
      if (focusTarget === 'day') panel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    if (active === index) close(); else open(index);
  }));
  fields.forEach(input => input.addEventListener('change', sync));
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); close(); } });
  sync();
}

export function adaptMobileDetail(output) {
  const path = join(output, 'js', 'detail-page.js');
  let source = readFileSync(path, 'utf8');
  // Reuse the original price formatting, search dates and duration calculation.
  const helper = `    const MOBILE_DETAIL_COPY = {
      cs: { heading: "Detail nabídky", login: "Přihlásit se a pokračovat", dates: "Vybraný termín", estimate: "Orientační cena", check: "Dostupnost ověříme po výběru času převzetí." },
      sk: { heading: "Detail ponuky", login: "Prihlásiť sa a pokračovať", dates: "Vybraný termín", estimate: "Orientačná cena", check: "Dostupnosť overíme po výbere času prevzatia." },
      en: { heading: "Listing details", login: "Sign in to continue", dates: "Selected dates", estimate: "Estimated total", check: "Availability will be checked after you choose a pickup time." },
      de: { heading: "Angebotsdetails", login: "Anmelden und fortfahren", dates: "Gewählter Zeitraum", estimate: "Voraussichtlicher Gesamtpreis", check: "Die Verfügbarkeit wird nach Auswahl der Abholzeit geprüft." },
      pl: { heading: "Szczegóły oferty", login: "Zaloguj się i kontynuuj", dates: "Wybrany termin", estimate: "Szacunkowa cena", check: "Dostępność sprawdzimy po wybraniu godziny odbioru." }
    };
    function mobileDetailText(key) {
      const lang = typeof window.getRentuloLanguage === "function" ? window.getRentuloLanguage() : "cs";
      return (MOBILE_DETAIL_COPY[lang] || MOBILE_DETAIL_COPY.cs)[key];
    }
    function updateMobileDetailHeading() {
      const heading = document.getElementById("mobileDetailHeading");
      if (heading) heading.textContent = mobileDetailText("heading");
    }
    function mobileDetailGuestDates(price, minimumDays, isActive) {
      const dates = getDetailSearchDates();
      if (!isActive || !dates || dates.from < new Date().toISOString().slice(0, 10)) return "";
      const days = getDaysBetween(dates.from, dates.to);
      if (days < minimumDays || !Number.isFinite(Number(price)) || Number(price) < 0) return "";
      const dateFormat = new Intl.DateTimeFormat(getDetailLocale(), { dateStyle: "medium", timeZone: "UTC" });
      const range = dateFormat.format(new Date(dates.from + "T00:00:00Z")) + " – " + dateFormat.format(new Date(dates.to + "T00:00:00Z"));
      const duration = new Intl.NumberFormat(getDetailLocale(), { style: "unit", unit: "day", unitDisplay: "long" }).format(days);
      const breakdown = duration + " × " + formatDetailMoney(price);
      return '<div class="mobile-detail-date-preview"><span>' + escapeHtml(mobileDetailText("dates")) + '</span><strong>' + escapeHtml(range) + '</strong><div class="mobile-detail-estimate"><div class="mobile-detail-estimate-copy"><span>' + escapeHtml(mobileDetailText("estimate")) + '</span><span class="mobile-detail-breakdown">' + escapeHtml(breakdown) + '</span></div><strong>' + escapeHtml(formatDetailMoney(days * price)) + '</strong></div><p>' + escapeHtml(mobileDetailText("check")) + '</p></div>';
    }
    document.addEventListener("DOMContentLoaded", updateMobileDetailHeading);
    document.addEventListener("rentuloLanguageChanged", updateMobileDetailHeading);

`;
  source = once(source, '    function renderSidebarMessage(type, title, text, buttonHref, buttonText, price) {', helper + '    function renderSidebarMessage(type, title, text, buttonHref, buttonText, price, preview = "") {');
  // The hero becomes the one place displaying the daily price; the booking
  // calculation keeps its original daily price row and all original controls.
  const pricePattern = /          <div class="price">\$\{escapeHtml\(formatDetailNumber\(price\)\)\}<\/div>\n          <div class="price-small">(?:\$\{escapeHtml\(detailTranslate\("detail.currencyPerDay"\)\)\}|\$\{detailTranslate\("detail.currencyPerDay"\)\})<\/div>\n/g;
  if ([...source.matchAll(pricePattern)].length !== 3) throw new Error('Unexpected detail price blocks');
  source = source.replace(pricePattern, '');
  const guestMessage = `          \${title ? \`<strong>\${escapeHtml(title)}</strong><br>\` : ""}
          \${text ? \`\${escapeHtml(text)}<br>\` : ""}
          <a href="\${escapeHtml(buttonHref)}" class="primary-button">\${escapeHtml(buttonText)}</a>`;
  source = once(source, guestMessage, `          \${preview}
          <a href="\${escapeHtml(buttonHref)}" class="primary-button">\${escapeHtml(buttonText)}</a>
          \${title || text ? \`<div class="mobile-detail-message-copy">\${title ? \`<strong>\${escapeHtml(title)}</strong>\` : ""}\${text ? \`<p>\${escapeHtml(text)}</p>\` : ""}</div>\` : ""}`);
  source = once(source, '    detailTranslate("nav.login"),\n    price\n  );', '    mobileDetailText("login"),\n    price,\n    mobileDetailGuestDates(price, minimumDays, isActive)\n  );');

  const render = extract(source, /      document\.getElementById\("detailContent"\)\.innerHTML = `\n        <div class="detail-layout">[\s\S]*?\n      `;/);
  const hero = extract(render, /            <div class="detail-hero">[\s\S]*?\n            <\/div>\n\n(?=            <div class="detail-content">)/);
  const title = '                <h1>${escapeHtml(offerName)}</h1>';
  const mobileHero = once(hero, title, `                <div class="mobile-detail-name-price">
                  <h1>\${escapeHtml(offerName)}</h1>
                  <div class="mobile-detail-daily-price"><div class="price">\${escapeHtml(formatDetailNumber(price))}</div><div class="price-small">\${escapeHtml(detailTranslate("detail.currencyPerDay"))}</div></div>
                </div>
                <div class="mobile-detail-city"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg><span>\${escapeHtml(offerCity || "-")}</span></div>`);
  const availability = extract(render, /              <div class="availability-panel[^\n]*\n[\s\S]*?\n              <\/div>/);
  const minimum = extract(render, /              \$\{minimumDays > 1 \? `<p class="min-rental-notice">[^\n]+/);
  const description = extract(render, /              \$\{offer\.description && offer\.description\.trim\(\) \? `[\s\S]*?\n              ` : ""\}/);
  const info = extract(render, /              <div class="info-grid">[\s\S]*?\n              <\/div>/);
  const composed = `      document.getElementById("detailContent").innerHTML = \`
        <div class="detail-layout mobile-detail-layout">
          <section class="detail-main-card mobile-detail-overview">
${mobileHero}
${minimum.replace('<p class="min-rental-notice">', '<p class="min-rental-notice"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/></svg><span>').replace('</p>', '</span></p>')}
          </section>
          <div class="mobile-detail-booking">
            \${!currentUser ? sidebarContent : ""}
${availability}
            \${currentUser ? sidebarContent : ""}
          </div>
          <section class="detail-main-card mobile-detail-information">
            <div class="detail-content">
${description}
${info}
            </div>
          </section>
        </div>
      \`;`;
  source = once(source, render, composed);
  source = once(source, '    function renderSidebarMessage(', setupMobileBookingDates.toString() + '\n\n    function renderSidebarMessage(');
  source = once(source, '  setupBookingForm(offer);', '  setupBookingForm(offer);\n  setupMobileBookingDates();');
  writeFileSync(path, source, 'utf8');
}
