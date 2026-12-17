    const PLATFORM_FEE_PERCENT = 10;
    const PLATFORM_FEE_MINIMUM_CZK = 70;
    function calculateRenterBookingPrice(days, dailyPrice) {
      const rental = days * dailyPrice;
      if (!Number.isSafeInteger(rental) || rental <= 0 || !Number.isInteger(days) || days <= 0) {
        return null;
      }
      const fee = Math.max(Math.round(rental * PLATFORM_FEE_PERCENT / 100), PLATFORM_FEE_MINIMUM_CZK);
      const total = rental + fee;
      return Number.isSafeInteger(total) ? { rental, fee, total } : null;
    }
    let currentOffer = null;
    let detailPageState = "idle";
    let detailBookingMessage = "";
    let detailInitialContentReady = false;
    let detailInitialLoadingVisible = false;
    let resolveDetailInitialContent;
    window.rentuloInitialPage = {
      ready: new Promise(resolve => { resolveDetailInitialContent = resolve; }),
      showLoading() {
        if (detailInitialContentReady) return;
        detailInitialLoadingVisible = true;
        renderLoading();
      }
    };

    const DETAIL_BOOKING_TIME_COPY = {
      cs: {
        pickupTime: "Čas převzetí",
        pickupHour: "Hodina",
        pickupMinute: "Minuty",
        pickupTimeHelp: "Vrácení bude v poslední den rezervace ve stejný čas. Mezi dvěma pronájmy musí být alespoň 2 hodiny.",
        selectTime: "Vyberte čas převzetí.",
        invalidTime: "Vyberte platný čas převzetí."
      },
      sk: {
        pickupTime: "Čas prevzatia",
        pickupHour: "Hodina",
        pickupMinute: "Minúty",
        pickupTimeHelp: "Vrátenie bude v posledný deň rezervácie v rovnakom čase. Medzi dvoma prenájmami musia byť aspoň 2 hodiny.",
        selectTime: "Vyberte čas prevzatia.",
        invalidTime: "Vyberte platný čas prevzatia."
      },
      en: {
        pickupTime: "Pickup time",
        pickupHour: "Hour",
        pickupMinute: "Minutes",
        pickupTimeHelp: "Return is due at the same time on the last day. A minimum two-hour gap is required between rentals.",
        selectTime: "Choose a pickup time.",
        invalidTime: "Choose a valid pickup time."
      },
      de: {
        pickupTime: "Abholzeit",
        pickupHour: "Stunde",
        pickupMinute: "Minuten",
        pickupTimeHelp: "Die Rückgabe erfolgt am letzten Reservierungstag zur gleichen Uhrzeit. Zwischen Vermietungen sind mindestens zwei Stunden Abstand erforderlich.",
        selectTime: "Wählen Sie eine Abholzeit.",
        invalidTime: "Wählen Sie eine gültige Abholzeit."
      },
      pl: {
        pickupTime: "Godzina odbioru",
        pickupHour: "Godzina",
        pickupMinute: "Minuty",
        pickupTimeHelp: "Zwrot następuje o tej samej godzinie w ostatnim dniu rezerwacji. Między wynajmami wymagany jest odstęp co najmniej 2 godzin.",
        selectTime: "Wybierz godzinę odbioru.",
        invalidTime: "Wybierz prawidłową godzinę odbioru."
      }
    };

    function detailBookingTimeText(key) {
      const language = typeof window.getRentuloLanguage === "function"
        ? window.getRentuloLanguage()
        : "cs";
      const copy = DETAIL_BOOKING_TIME_COPY[language] || DETAIL_BOOKING_TIME_COPY.cs;

      return copy[key] || DETAIL_BOOKING_TIME_COPY.cs[key] || key;
    }

    function isValidPickupTime(value) {
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
    }

    function renderPickupHourOptions() {
      const options = [];

      for (let hour = 0; hour < 24; hour += 1) {
        const value = String(hour).padStart(2, "0");
        options.push(`<option value="${value}">${value}</option>`);
      }

      return options.join("");
    }

    function renderPickupMinuteOptions() {
      return ["00", "15", "30", "45"]
        .map(function (value) {
          return `<option value="${value}">${value}</option>`;
        })
        .join("");
    }

    function detailTranslate(key, replacements) {
      let text = typeof window.rentuloTranslate === "function"
        ? window.rentuloTranslate(key)
        : key;

      Object.keys(replacements || {}).forEach(function (name) {
        text = text.replaceAll("{" + name + "}", String(replacements[name]));
      });

      return text;
    }

    function getDetailLocale() {
      const language = typeof window.getRentuloLanguage === "function"
        ? window.getRentuloLanguage()
        : "cs";
      const locales = {
        cs: "cs-CZ",
        sk: "sk-SK",
        en: "en-GB",
        de: "de-DE",
        pl: "pl-PL"
      };

      return locales[language] || locales.cs;
    }

    function getDetailDescriptionTitle() {
      const language = typeof window.getRentuloLanguage === "function"
        ? window.getRentuloLanguage()
        : "cs";
      const labels = {
        cs: "Popis věci",
        sk: "Popis veci",
        en: "Item description",
        de: "Beschreibung des Artikels",
        pl: "Opis przedmiotu"
      };

      return labels[language] || labels.cs;
    }

    function formatDetailNumber(value, options) {
      const numberValue = Number(value);

      if (!Number.isFinite(numberValue)) {
        return String(value === undefined || value === null ? "" : value);
      }

      return numberValue.toLocaleString(getDetailLocale(), options);
    }

    function formatDetailMoney(value) {
      return formatDetailNumber(value) + " Kč";
    }

    function getDetailRatingLabel(count) {
      const pluralCategory = new Intl.PluralRules(getDetailLocale()).select(Number(count));
      const keys = {
        one: "detail.ratingOne",
        few: "detail.ratingFew",
        many: "detail.ratingMany",
        other: "detail.ratingOther"
      };

      return detailTranslate(keys[pluralCategory] || keys.other);
    }

    function getDetailDaysText(days) {
      const count = Number(days);
      const language = typeof window.getRentuloLanguage === "function"
        ? window.getRentuloLanguage()
        : "cs";

      if (language === "sk") {
        const pluralCategory = new Intl.PluralRules("sk-SK").select(count);
        const key = pluralCategory === "one"
          ? "detail.oneDay"
          : pluralCategory === "few"
            ? "detail.fewDays"
            : "detail.manyDays";
        return detailTranslate(key, { days: count });
      }

      return detailTranslate(count === 1 ? "detail.oneDay" : "detail.manyDays", { days: count });
    }

    function detailCategoryLabel(category) {
      const value = String(category || "").trim();
      const categories = {
        "Domácnost": "home.category.household",
        "Zahrada": "home.category.garden",
        "Stavba": "home.category.construction",
        "Hobby": "home.category.hobby",
        "Párty": "home.category.party",
        "Ostatní": "home.category.other",
        "Dům a zahrada": "detail.category.homeGarden",
        "Dílna a nářadí": "detail.category.workshopTools",
        "Stavební technika": "detail.category.construction",
        "Sport a volný čas": "detail.category.sportLeisure",
        "Elektronika": "detail.category.electronics",
        "Děti a rodina": "detail.category.childrenFamily",
        "Cestování a kempování": "detail.category.travelCamping",
        "Párty a akce": "detail.category.partyEvents",
        "Auto a doprava": "detail.category.autoTransport"
      };
      return categories[value]
        ? detailTranslate(categories[value])
        : (value || detailTranslate("home.category.other"));
    }

    function getOfferIdFromUrl() {
      // A public SEO URL takes precedence over any additional query parameters.
      const match = window.location.pathname.match(
        /^\/nabidka\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i
      );
      if (match) return match[1];
      return new URLSearchParams(window.location.search).get("id");
    }

    function getDetailSearchDates(allowLongRental = false) {
      const params = new URLSearchParams(window.location.search);
      const from = params.get("od") || "";
      const to = params.get("do") || "";
      const iso = /^\d{4}-\d{2}-\d{2}$/;
      if (!iso.test(from) || !iso.test(to)) return null;
      const first = new Date(from + "T00:00:00Z");
      const last = new Date(to + "T00:00:00Z");
      if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime())) return null;
      if (first.toISOString().slice(0, 10) !== from || last.toISOString().slice(0, 10) !== to) return null;
      const days = (last.getTime() - first.getTime()) / 86400000;
      if (!Number.isInteger(days) || days < 1 || (!allowLongRental && days > 365)) return null;
      return { from, to };
    }

    function showCanonicalOfferUrl(offer) {
      // Old bookmarks continue to load. After an active offer is confirmed,
      // display the SEO URL so copying the browser address shares its photo.
      const id = String(offer?.id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return;
      if (!/^https?:$/.test(window.location.protocol)) return;
      if (!/\/detail\.html$/i.test(window.location.pathname)) return;
      if (window.history && typeof window.history.replaceState === "function") {
        const dates = getDetailSearchDates();
        const dateQuery = dates
          ? "?" + new URLSearchParams({ od: dates.from, do: dates.to }).toString()
          : "";
        window.history.replaceState(window.history.state, "", "/nabidka/" + id.toLowerCase() + dateQuery);
      }
    }

    function getOfferLoginReturnTo() {
      // The login allowlist already accepts this legacy UUID URL. Keep it so
      // logging in from a public SEO link cannot break reservation checkout.
      const offerId = getOfferIdFromUrl();
      if (!offerId) return "detail.html";
      const params = new URLSearchParams({ id: offerId });
      const dates = getDetailSearchDates();
      if (dates) {
        params.set("od", dates.from);
        params.set("do", dates.to);
      }
      return "detail.html?" + params.toString();
    }

    function updateOfferBrowserMetadata(offer) {
      const name = String(getOfferName(offer) || "").replace(/\s+/g, " ").trim();
      const city = String(getOfferCity(offer) || "").replace(/\s+/g, " ").trim();
      const price = getOfferPrice(offer);
      const locale = typeof getRentuloLanguage === "function"
        ? getRentuloLanguage() : "cs";
      const place = city && city !== "-" ? city : "";
      const title = `${name.slice(0, 72)}${place ? ` – ${place.slice(0, 40)}` : ""} | Rentulo`;
      const amount = Number(price).toLocaleString(getDetailLocale());
      const descriptions = {
        cs: `Půjčte si ${name}${place ? ` v lokalitě ${place}` : ""} za ${amount} Kč/den. Rezervujte jednoduše na Rentulo.`,
        sk: `Požičajte si ${name}${place ? ` v lokalite ${place}` : ""} za ${amount} Kč/deň. Rezervujte jednoducho na Rentulo.`,
        en: `Rent ${name}${place ? ` in ${place}` : ""} for ${amount} CZK/day. Book easily on Rentulo.`,
        de: `Mieten Sie ${name}${place ? ` in ${place}` : ""} für ${amount} CZK pro Tag. Einfach auf Rentulo reservieren.`,
        pl: `Wypożycz ${name}${place ? ` w ${place}` : ""} za ${amount} CZK/dzień. Zarezerwuj na Rentulo.`
      };
      document.title = title;
      const description = (descriptions[locale] || descriptions.cs).slice(0, 200);
      const descriptionMeta = document.querySelector('meta[name="description"]');
      if (descriptionMeta) descriptionMeta.setAttribute("content", description);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute("content", title);
      const ogDescription = document.querySelector('meta[property="og:description"]');
      if (ogDescription) ogDescription.setAttribute("content", description);
      const ogLocale = document.querySelector('meta[property="og:locale"]');
      const locales = { cs: "cs_CZ", sk: "sk_SK", en: "en_GB", de: "de_DE", pl: "pl_PL" };
      if (ogLocale) ogLocale.setAttribute("content", locales[locale] || locales.cs);
    }

    function getDaysBetween(startDate, endDate) {
      if (!startDate || !endDate) {
        return 0;
      }

      const start = new Date(startDate);
      const end = new Date(endDate);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return 0;
      }

      const difference = end - start;
      const days = Math.ceil(difference / (1000 * 60 * 60 * 24));

      return days > 0 ? days : 0;
    }

    function getNextDate(dateString) {
      const date = new Date(dateString);

      if (!dateString || isNaN(date.getTime())) {
        return "";
      }

      date.setDate(date.getDate() + 1);

      return date.toISOString().split("T")[0];
    }

    function normalizeSupabaseOffer(row) {
      return {
        id: row.id,
        offerNumber: row.offer_number || "",
ownerId: row.owner_id,
owner_id: row.owner_id,
        name: row.name,
        title: row.name,
        nazev: row.name,

        category: row.category,
        kategorie: row.category,

        description: row.description,
        popis: row.description,
        accessories: Array.isArray(row.accessories) ? row.accessories : [],

        city: row.city,
        mesto: row.city,

        postalCode: row.postal_code,
        psc: row.postal_code,

        price: row.price_per_day,
        pricePerDay: row.price_per_day,
        minRentalDays: row.min_rental_days || 1,
        cena: row.price_per_day,

        status: row.status === "active" ? "Aktivní" : row.status,
        supabaseStatus: row.status,

        photoUrl: row.photo_url,
        photo_url: row.photo_url,
        image: row.photo_url,

        pickupMode: row.pickup_mode || "",
        pickup_mode: row.pickup_mode || "",
        pickupPhone: row.pickup_phone || "",
        pickup_phone: row.pickup_phone || "",
        pickupStreet: row.pickup_street || "",
        pickup_street: row.pickup_street || "",
        pickupCity: row.pickup_city || "",
        pickup_city: row.pickup_city || "",
        pickupPostalCode: row.pickup_postal_code || "",
        pickup_postal_code: row.pickup_postal_code || "",
        pickupNote: row.pickup_note || "",
        pickup_note: row.pickup_note || "",

        createdAt: row.created_at,
        updatedAt: row.updated_at,

        source: "supabase"
      };
    }

    async function loadOfferFromSupabase(offerId) {
      const supabaseClient = getSupabaseClient();

      if (!offerId) {
        return null;
      }

      if (!supabaseClient) {
        throw new Error("Supabase client is unavailable.");
      }

      const { data, error } = await supabaseClient
        .from("public_offers")
        .select("*")
        .eq("id", offerId)
        .maybeSingle();

      if (error) {
        console.error(error);
        throw error;
      }

      return data ? normalizeSupabaseOffer(data) : null;
    }

    function renderPublicAccessories(offer) {
      const accessories = Array.isArray(offer.accessories) ? offer.accessories : [];
      const lines = accessories.slice(0, 8).map(function (item) {
        const name = typeof item?.name === "string" ? item.name.trim() : "";
        const amount = Number(item?.quantity);
        if (!name || !Number.isInteger(amount) || amount < 1 || amount > 99) return "";
        const condition = typeof item?.handoverCondition === "string"
          ? item.handoverCondition.trim() : "";
        return `<li>${escapeHtml(amount + "× " + name)}${condition ? " — " + escapeHtml(condition) : ""}</li>`;
      }).filter(Boolean);
      if (!lines.length) return "";
      return `<div class="section"><h2>${escapeHtml(detailTranslate("detail.includedTitle"))}</h2><ul>${lines.join("")}</ul></div>`;
    }

    function getOfferCategory(offer) {
      return offer.category || offer.kategorie || detailTranslate("detail.category.other");
    }

    function getOfferCity(offer) {
      return offer.city || offer.mesto || offer.location || "-";
    }

    function getOfferMinimumDays(offer) {
      const count = Number(offer.minRentalDays ?? offer.min_rental_days ?? 1);
      return Number.isInteger(count) && count >= 1 && count <= 365 ? count : 1;
    }

    function getEarliestReturnDate(startDate, minimumDays) {
      const date = new Date(`${startDate}T00:00:00Z`);
      if (Number.isNaN(date.getTime())) return "";
      date.setUTCDate(date.getUTCDate() + minimumDays);
      return date.toISOString().slice(0, 10);
    }

    function getOfferStatus(offer) {
      return offer.status || "active";
    }

    function getOfferPhoto(offer) {
      return (
        offer.photoUrl ||
        offer.photo_url ||
        offer.photoDataUrl ||
        offer.imageDataUrl ||
        offer.image ||
        offer.photo ||
        ""
      );
    }

function renderDetailImage(offer) {
      const offerName = getOfferName(offer);
      const photo = getOfferPhoto(offer);

      if (photo) {
        return `
          <div class="image-box has-photo">
            <img src="${escapeHtml(photo)}" alt="${escapeHtml(offerName)}" loading="eager" decoding="async" fetchpriority="high">
            <div class="image-label">${escapeHtml(offerName)}</div>
          </div>
        `;
      }

      return `
        <div class="image-box no-photo">
          <div class="image-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="3"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <path d="m4 18 5-5 3 3 3-4 5 6"></path>
            </svg>
          </div>
          <div class="image-label">${escapeHtml(detailTranslate("offer.noPhoto"))}</div>
        </div>
      `;
    }

    function isOfferDraft(offer) {
      const status = String(getOfferStatus(offer)).trim().toLowerCase();
      return status === "koncept" || status === "draft";
    }

    function isOfferActive(offer) {
      return !isOfferDraft(offer);
    }

    function offerHasGpsLocation() {
      return false;
    }

    function getPickupGpsText() {
      return detailTranslate("detail.gps.private");
    }

    function setupBackLink() {
      const backLink = document.getElementById("detailBackLink");

      if (!backLink) {
        return;
      }

      try {
        const referrer = document.referrer;

        if (referrer && referrer.includes("vysledky.html")) {
          backLink.href = referrer;
          return;
        }

        const storedResultsUrl = sessionStorage.getItem("rentuloLastResultsUrl");

        if (storedResultsUrl) {
          backLink.href = storedResultsUrl;
        }
      } catch (error) {
        backLink.href = "vysledky.html";
      }
    }

    function renderLoading() {
      const content = document.getElementById("detailContent");
      content.removeAttribute?.("data-server-rendered-offer");
      content.innerHTML = `
        <div class="message-card">
          <strong>${detailTranslate("detail.loadingTitle")}</strong><br>
          ${detailTranslate("detail.loadingText")}
        </div>
      `;
    }

    function renderNotFound() {
      const content = document.getElementById("detailContent");
      content.removeAttribute?.("data-server-rendered-offer");
      content.innerHTML = `
        <div class="message-card warning">
          <strong>${detailTranslate("detail.notFoundTitle")}</strong><br>
          ${detailTranslate("detail.notFoundText")}
          <br>
          <a href="vysledky.html" class="primary-button">${detailTranslate("detail.backToListings")}</a>
        </div>
      `;
    }

    function renderLoadError() {
      const content = document.getElementById("detailContent");
      content.removeAttribute?.("data-server-rendered-offer");
      content.innerHTML = `
        <div class="message-card warning">
          <strong>${detailTranslate("detail.loadErrorTitle")}</strong><br>
          ${detailTranslate("detail.loadErrorText")}
          <br>
          <button type="button" class="primary-button" id="detailRetryButton">
            ${detailTranslate("detail.reload")}
          </button>
        </div>
      `;

      const retryButton = document.getElementById("detailRetryButton");
      if (retryButton) {
        retryButton.addEventListener("click", initializeDetailPage);
      }
    }

    function showDetailBookingMessage(message) {
      const text = String(message || "").trim();
      detailBookingMessage = text;

      if (!text) {
        return false;
      }

      const bookingDateHelp = document.getElementById("bookingDateHelp");

      if (bookingDateHelp) {
        bookingDateHelp.textContent = text;
        bookingDateHelp.setAttribute("role", "alert");
        return true;
      }

      const sidebar = document.querySelector(".sidebar");

      if (sidebar) {
        let notice = sidebar.querySelector(".detail-booking-message");

        if (!notice) {
          notice = document.createElement("div");
          notice.className = "message-card warning detail-booking-message";
          notice.setAttribute("role", "alert");
          sidebar.prepend(notice);
        }

        notice.textContent = text;
        return true;
      }

      console.error(text);
      return false;
    }

    function clearDetailBookingMessage() {
      detailBookingMessage = "";
      window.rentuloIdentityGate?.clear();

      const bookingDateHelp = document.getElementById("bookingDateHelp");
      if (bookingDateHelp) {
        bookingDateHelp.removeAttribute("role");
      }

      const notice = document.querySelector(".detail-booking-message");
      if (notice) {
        notice.remove();
      }
    }

    function renderSidebarMessage(type, title, text, buttonHref, buttonText, price) {
      return `
        <div class="message-card ${type === "warning" ? "warning" : ""}">
          <div class="price">${escapeHtml(formatDetailNumber(price))}</div>
          <div class="price-small">${escapeHtml(detailTranslate("detail.currencyPerDay"))}</div>
          ${title ? `<strong>${escapeHtml(title)}</strong><br>` : ""}
          ${text ? `${escapeHtml(text)}<br>` : ""}
          <a href="${escapeHtml(buttonHref)}" class="primary-button">${escapeHtml(buttonText)}</a>
        </div>
      `;
    }

    function renderUnavailableSidebar(price, messageTitle, messageText) {
      return `
        <aside class="sidebar">
          <div class="price">${escapeHtml(formatDetailNumber(price))}</div>
          <div class="price-small">${detailTranslate("detail.currencyPerDay")}</div>

          <div class="info-list">
            <div class="info-row">
              <span>${detailTranslate("detail.availability")}</span>
              <span>${detailTranslate("detail.unavailable")}</span>
            </div>
          </div>

          <div class="availability-box unavailable">
            <strong>${escapeHtml(messageTitle)}</strong>
            ${escapeHtml(messageText)}
          </div>

          <button class="primary-button disabled" type="button" disabled>
            ${detailTranslate("detail.cannotReserve")}
          </button>

          <div class="note">
            ${detailTranslate("detail.cannotReserveNote")}
          </div>
        </aside>
      `;
    }

    function ensurePickupTimeControlStyles() {
      if (document.getElementById("pickupTimeControlStyles")) {
        return;
      }

      const style = document.createElement("style");
      style.id = "pickupTimeControlStyles";
      style.textContent = `
        #pickupTime {
          display: none !important;
        }

        .pickup-time-control {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
          gap: 8px;
          align-items: center;
        }

        .pickup-time-control select {
          width: 100%;
          min-width: 0;
          height: 36px;
          border: 1px solid #d2e5dc;
          border-radius: 10px;
          background: #fff;
          padding: 0 28px 0 10px;
          font-size: 13px;
          color: #073f2e;
          font-weight: 800;
          text-align: center;
          cursor: pointer;
        }

        .pickup-time-separator {
          color: #173e33;
          font-size: 18px;
          line-height: 1;
          font-weight: 900;
        }
      `;
      document.head.appendChild(style);
    }

    function renderBookingSidebar(price) {
      ensurePickupTimeControlStyles();

      return `
        <aside class="sidebar">
          <div class="price">${escapeHtml(formatDetailNumber(price))}</div>
          <div class="price-small">${detailTranslate("detail.currencyPerDay")}</div>


          <div class="booking-box">
            <h2>${detailTranslate("detail.chooseDates")}</h2>

            <div class="form-group">
              <label for="startDate">${detailTranslate("detail.startDate")}</label>
              <input type="date" id="startDate">
            </div>

            <div class="form-group">
              <label for="endDate">${detailTranslate("detail.endDate")}</label>
              <input type="date" id="endDate">
            </div>

            <div class="form-group">
              <label id="pickupTimeLabel" for="pickupHour">${escapeHtml(detailBookingTimeText("pickupTime"))}</label>
              <input type="time" id="pickupTime" required>
              <div class="pickup-time-control" role="group" aria-labelledby="pickupTimeLabel">
                <select id="pickupHour" aria-label="${escapeHtml(detailBookingTimeText("pickupHour"))}">
                  ${renderPickupHourOptions()}
                </select>
                <span class="pickup-time-separator" aria-hidden="true">:</span>
                <select id="pickupMinute" aria-label="${escapeHtml(detailBookingTimeText("pickupMinute"))}">
                  ${renderPickupMinuteOptions()}
                </select>
              </div>
            </div>

            <div class="date-help" id="bookingTimeHelp">
              ${escapeHtml(detailBookingTimeText("pickupTimeHelp"))}
            </div>

            <div class="date-help" id="bookingDateHelp">
              ${detailTranslate("detail.dateHelp")}
            </div>

            <div class="calculation">
              <div class="calc-row">
                <span>${detailTranslate("detail.days")}</span>
                <strong id="calcDays">-</strong>
              </div>

              <div class="calc-row">
                <span>${detailTranslate("detail.pricePerDay")}</span>
                <strong>${escapeHtml(formatDetailMoney(price))}</strong>
              </div>

              <div class="calc-row">
                <span>${detailTranslate("detail.rentalSubtotal")}</span>
                <strong id="calcRental">-</strong>
              </div>
              <div class="calc-row">
                <span>${detailTranslate("detail.serviceFee")}</span>
                <strong id="calcFee">-</strong>
              </div>
              <div class="calc-row calc-total">
                <span>${detailTranslate("detail.total")}</span>
                <strong id="calcTotal">-</strong>
              </div>
            </div>

            <div class="platform-fee-note">
              ${detailTranslate("detail.platformFee", {
                percent: PLATFORM_FEE_PERCENT,
                minimum: PLATFORM_FEE_MINIMUM_CZK
              })}
            </div>

            <button class="primary-button disabled" id="rentButton" type="button" disabled>
              ${detailTranslate("detail.selectDates")}
            </button>
          </div>

          <div class="note">
            ${detailTranslate("detail.requestNote")}
          </div>
        </aside>
      `;
    }

    async function hasReservationDateConflict(offerId, startDate, endDate, pickupTime) {
      const supabaseClient = getSupabaseClient();

      // Invalid values must never render a slot as available.
      if (!supabaseClient || !offerId || !startDate || !endDate || !isValidPickupTime(pickupTime)) {
        throw new Error("Availability request is incomplete");
      }

      const { data: hasConflict, error } = await supabaseClient.rpc(
        "has_offer_reservation_time_conflict",
        {
          p_offer_id: offerId,
          p_start_date: startDate,
          p_end_date: endDate,
          p_pickup_time: pickupTime
        }
      );

      if (error || typeof hasConflict !== "boolean") {
        console.warn("Dostupnost termínu se nepodařilo ověřit.", error);
        throw error || new Error("Availability check returned an invalid result");
      }

      return hasConflict;
    }

    async function renderDetail(offer) {
      if (!offer) {
        renderNotFound();
        return;
      }

      currentOffer = offer;

      const currentUser = typeof navGetVerifiedUser === "function"
        ? await navGetVerifiedUser()
        : await getCurrentSupabaseUser();

      const offerName = getOfferName(offer);
      const offerCategory = detailCategoryLabel(getOfferCategory(offer));
      const offerCity = getOfferCity(offer);

      const price = getOfferPrice(offer);
      const minimumDays = getOfferMinimumDays(offer);
      updateOfferBrowserMetadata(offer);

      const currentUserId = currentUser ? String(currentUser.id || "") : "";
const ownerId = String(offer.ownerId || offer.owner_id || "");
const isOwner = currentUserId && ownerId && currentUserId === ownerId;

const isActive = isOfferActive(offer);
const hasGps = offerHasGpsLocation(offer);

      const availabilityBadgeClass = isActive ? "available" : "unavailable";

      let availabilityText = detailTranslate("detail.available");
      let availabilityPanelText = detailTranslate("detail.availabilityPanelActive");

      if (isOwner && isActive) {
        availabilityText = detailTranslate("detail.ownerOfferActiveTitle");
        availabilityPanelText = "";
      } else if (!isActive) {
        availabilityText = detailTranslate("detail.inactive");
        availabilityPanelText = detailTranslate("detail.availabilityPanelInactive");
      }

      let sidebarContent = "";

      if (!currentUser) {
  sidebarContent = renderSidebarMessage(
    "",
    detailTranslate("detail.loginRequiredTitle"),
    detailTranslate("detail.loginRequiredText"),
    `prihlaseni.html?returnTo=${encodeURIComponent(
  getOfferLoginReturnTo()
)}`,
    detailTranslate("nav.login"),
    price
  );
} else if (isOwner) {
  sidebarContent = renderSidebarMessage(
    "",
    "",
    "",
    "moje-nabidky.html",
    detailTranslate("account.myListingsTitle"),
    price
  );
} else if (!isActive) {
        sidebarContent = renderUnavailableSidebar(
          price,
          detailTranslate("detail.inactiveTitle"),
          detailTranslate("detail.inactiveText")
        );
      } else {
        sidebarContent = renderBookingSidebar(price);
      }

      const detailContent = document.getElementById("detailContent");
      detailContent.removeAttribute?.("data-server-rendered-offer");
      detailContent.innerHTML = `
        <div class="detail-layout">
          <section class="detail-main-card">
            <div class="detail-hero">
              ${renderDetailImage(offer)}

              <div class="detail-hero-copy">
                <h1>${escapeHtml(offerName)}</h1>

                <div class="category-line">
                  ${escapeHtml(offerCategory)}${offer.offerNumber ? ` · ${escapeHtml(detailTranslate("reference.offer"))}: ${escapeHtml(offer.offerNumber)}` : ""}
                </div>

                <div class="badges">
                  <span class="badge" id="ownerRatingBadge">${detailTranslate("detail.ratingLoading")}</span>
                </div>
              </div>
            </div>

            <div class="detail-content">
              <div class="availability-panel ${availabilityBadgeClass}" id="detailAvailabilityPanel">
                <strong>${escapeHtml(availabilityText)}</strong>
                ${escapeHtml(availabilityPanelText)}
              </div>

              ${offer.description && offer.description.trim() ? `
                <section class="description-section">
                  <h2>${escapeHtml(getDetailDescriptionTitle())}</h2>
                  <p class="description">${escapeHtml(offer.description)}</p>
                </section>
              ` : ""}

              ${minimumDays > 1 ? `<p class="min-rental-notice">${escapeHtml(detailTranslate("detail.minRentalDays", { days: minimumDays }))}</p>` : ""}

              <div class="info-grid">
                ${renderPublicAccessories(offer)}
                <div class="section">
                  <h2>${detailTranslate("detail.termsTitle")}</h2>

                  <p>
                    ${detailTranslate("detail.termsText")}
                  </p>
                  <p class="detail-document-signing-notice">
                    ${escapeHtml(detailTranslate("detail.printableDocumentsNote"))}
                  </p>
                </div>

                <div class="section">
                  <h2>${detailTranslate("detail.pickupTitle")}</h2>
                  <p>${escapeHtml(offerCity || "-")}</p>
                </div>

                <div class="section">
                  <h2>${detailTranslate("detail.nearbyTitle")}</h2>

                  <div class="gps-note ${hasGps ? "" : "missing"}">
                    ${escapeHtml(getPickupGpsText(offer))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div>
            ${sidebarContent}
          </div>
        </div>
      `;

      loadOwnerRating(ownerId);

      if (currentUser && !isOwner && isActive) {
  setupBookingForm(offer);
}
    }

    async function loadOwnerRating(ownerId) {
      const ratingBadge = document.getElementById("ownerRatingBadge");

      if (!ratingBadge) {
        return;
      }

      if (!ownerId) {
        ratingBadge.textContent = detailTranslate("detail.ratingNone");
        return;
      }

      const supabaseClient = getSupabaseClient();

      if (!supabaseClient) {
        ratingBadge.textContent = detailTranslate("detail.ratingUnavailable");
        return;
      }

      const { data, error } = await supabaseClient
        .from("user_rating_summary")
        .select("average_rating, rating_count")
        .eq("user_id", ownerId)
        .maybeSingle();

      if (error) {
        console.warn("Hodnocení majitele se nepodařilo načíst.", error);
        ratingBadge.textContent = detailTranslate("detail.ratingUnavailable");
        return;
      }

      if (!data || !data.rating_count) {
        ratingBadge.textContent = detailTranslate("detail.ratingNone");
        return;
      }

      ratingBadge.textContent =
        detailTranslate("detail.ratingPrefix") + " ⭐ " +
        formatDetailNumber(data.average_rating, { maximumFractionDigits: 2 }) +
        " / 5 (" +
        formatDetailNumber(data.rating_count) +
        " " + getDetailRatingLabel(data.rating_count) + ")";
    }



    function showBookingIdentityRequirement(userId, offerId, state, startDate, endDate, pickupTime) {
      const gate = window.rentuloIdentityGate;
      const anchor = document.getElementById("rentButton");
      const context = { kind: "booking", offerId, from: startDate, to: endDate, time: pickupTime };
      const action = () => {
        // Read current inputs, not a stale selection if the user edited them meanwhile.
        const current = { ...context, from: document.getElementById("startDate").value,
          to: document.getElementById("endDate").value, time: document.getElementById("pickupTime").value };
        if (getDaysBetween(current.from, current.to) <= 0 || !isValidPickupTime(current.time)) {
          clearDetailBookingMessage();
          gate.clear();
          return;
        }
        if (!gate.go(userId, current)) gate.show(anchor, "booking", "storage", action);
      };
      gate.show(anchor, "booking", state, state === "unavailable" ? null : action);
    }

    async function createSupabaseReservation(offer, startDate, endDate, pickupTime) {
      const supabaseClient = getSupabaseClient();

      if (!supabaseClient) {
        showDetailBookingMessage(detailTranslate("detail.error.supabase"));
        return false;
      }

      const supabaseUser = await getCurrentSupabaseUser();

      if (!supabaseUser) {
        showDetailBookingMessage(detailTranslate("detail.error.loginAgain"));
        window.location.href =
  `prihlaseni.html?returnTo=${encodeURIComponent(
    getOfferLoginReturnTo()
  )}`;
        return false;
      }

      const ownerId = String(offer.ownerId || offer.owner_id || "");

      if (!ownerId) {
        showDetailBookingMessage(detailTranslate("detail.error.ownerMissing"));
        return false;
      }

      if (String(supabaseUser.id) === ownerId) {
        renderDetail(offer);
        return false;
      }

      const identityGate = window.rentuloIdentityGate;
      if (identityGate) {
        identityGate.clear();
        const identity = await identityGate.check(supabaseClient);
        if (identity !== "verified") {
          showBookingIdentityRequirement(supabaseUser.id, offer.id, identity, startDate, endDate, pickupTime);
          return false;
        }
      }

      const reservationToInsert = {
         offer_id: offer.id,
         start_date: startDate,
         end_date: endDate,
         pickup_time: pickupTime
  };

      const { data, error } = await supabaseClient
        .from("reservations")
        .insert(reservationToInsert)
        .select("id")
        .single();

      if (error) {
        console.error(error);

        const errorMessage = String(error.message || "");

        if (identityGate?.isRequiredError(error)) {
          showBookingIdentityRequirement(supabaseUser.id, offer.id, "not_started", startDate, endDate, pickupTime);
          return false;
        }

        if (errorMessage.includes("Reservation dates overlap")) {
          showDetailBookingMessage(detailTranslate("detail.error.overlap"));
          return false;
        }

        if (errorMessage.includes("row-level security")) {
          showDetailBookingMessage(detailTranslate("detail.error.rls"));
          return false;
        }

        showDetailBookingMessage(detailTranslate("detail.error.save"));
        return false;
      }

      if (data && data.id) {
        try {
          sessionStorage.setItem("rentuloLastCreatedReservationId", data.id);
        } catch (storageError) {
          console.warn("ID nové rezervace se nepodařilo uložit do sessionStorage.", storageError);
        }

      }

      window.location.href = "moje-rezervace.html";
      return true;
    }
    function setupBookingForm(offer) {
      const startDateInput = document.getElementById("startDate");
      const endDateInput = document.getElementById("endDate");
      const pickupTimeInput = document.getElementById("pickupTime");
      const pickupHourInput = document.getElementById("pickupHour");
      const pickupMinuteInput = document.getElementById("pickupMinute");
      const bookingTimeHelp = document.getElementById("bookingTimeHelp");
      const calcDays = document.getElementById("calcDays");
      const calcTotal = document.getElementById("calcTotal");
      const calcRental = document.getElementById("calcRental");
      const calcFee = document.getElementById("calcFee");
      const rentButton = document.getElementById("rentButton");
      const bookingDateHelp = document.getElementById("bookingDateHelp");
      const detailAvailabilityPanel = document.getElementById("detailAvailabilityPanel");

      if (
        !startDateInput ||
        !endDateInput ||
        !pickupTimeInput ||
        !pickupHourInput ||
        !pickupMinuteInput ||
        !calcDays ||
        !calcTotal ||
        !calcRental ||
        !calcFee ||
        !rentButton
      ) {
        return;
      }

      pickupTimeInput.hidden = true;
      pickupTimeInput.setAttribute("aria-hidden", "true");
      pickupTimeInput.tabIndex = -1;

      function syncPickupTimeFromSelectors() {
        const hour = pickupHourInput.value;
        const minute = pickupMinuteInput.value;

        pickupTimeInput.value = hour && minute ? hour + ":" + minute : "";
      }

      const today = new Date().toISOString().split("T")[0];
      const minimumDays = getOfferMinimumDays(offer);
      let availabilityCheckVersion = 0;

      startDateInput.min = today;
      endDateInput.min = getNextDate(today);
      const restoredTime = window.rentuloIdentityGate?.restorePickupTime();
      const searchDates = getDetailSearchDates(Boolean(restoredTime));
      if (searchDates && searchDates.from >= today) {
        startDateInput.value = searchDates.from;
        endDateInput.value = searchDates.to;
        if (restoredTime) {
          const [hour, minute] = restoredTime.split(":");
          pickupHourInput.value = hour;
          pickupMinuteInput.value = minute;
        }
      }

      function updateAvailabilityElement(element, state, title, text) {
        if (!element) {
          return;
        }

        element.classList.remove("available", "unavailable");
        element.classList.add(state === "conflict" ? "unavailable" : "available");
        element.innerHTML = `<strong>${escapeHtml(title)}</strong>${escapeHtml(text)}`;
      }

      function setAvailabilityDisplay(state) {
        const hasConflict = state === "conflict";

        updateAvailabilityElement(
          detailAvailabilityPanel,
          state,
          hasConflict
            ? detailTranslate("detail.dateConflictButton")
            : detailTranslate("detail.available"),
          hasConflict
            ? detailTranslate("detail.dateConflictText")
            : detailTranslate("detail.availabilityPanelActive")
        );

      }

      function setRentButtonState(state) {
        if (state === "available") {
          rentButton.disabled = false;
          rentButton.classList.remove("disabled", "date-conflict");
          rentButton.textContent = detailTranslate("detail.requestRental");
          return;
        }

        rentButton.disabled = true;
        rentButton.classList.add("disabled");
        rentButton.classList.toggle("date-conflict", state === "conflict");

        if (state === "checking") {
          rentButton.textContent = detailTranslate("detail.checkingDates");
        } else if (state === "conflict") {
          rentButton.textContent = detailTranslate("detail.dateConflictButton");
        } else if (state === "missing-time") {
          rentButton.textContent = detailBookingTimeText("selectTime");
        } else {
          rentButton.textContent = detailTranslate("detail.selectDates");
        }
      }

      async function updateCalculation() {
        const checkVersion = ++availabilityCheckVersion;

        if (bookingDateHelp) {
          bookingDateHelp.removeAttribute("role");
        }
        const startDate = startDateInput.value;
        const endDate = endDateInput.value;

        if (startDate) {
          const earliestReturnDate = getEarliestReturnDate(startDate, minimumDays);
          endDateInput.min = earliestReturnDate;

          if (endDate && endDate < earliestReturnDate) {
            endDateInput.value = "";
          }
        } else {
          endDateInput.min = getNextDate(today);
        }

        const activeStartDate = startDateInput.value;
        const activeEndDate = endDateInput.value;
        const pickupTime = pickupTimeInput.value;
        const days = getDaysBetween(activeStartDate, activeEndDate);
        const quote = calculateRenterBookingPrice(days, getOfferPrice(offer));

        calcDays.textContent = days > 0 ? getDetailDaysText(days) : "-";
        calcRental.textContent = quote ? formatDetailMoney(quote.rental) : "-";
        calcFee.textContent = quote ? formatDetailMoney(quote.fee) : "-";
        calcTotal.textContent = quote ? formatDetailMoney(quote.total) : "-";

        if (!activeStartDate || !activeEndDate || days <= 0 || !quote) {
          setAvailabilityDisplay("available");
          if (bookingDateHelp) {
            bookingDateHelp.textContent = !activeStartDate || !activeEndDate
              ? detailTranslate("detail.dateHelp")
              : detailTranslate("detail.endAfterStart");
          }
          setRentButtonState("invalid");
          return;
        }

        if (days < minimumDays) {
          setAvailabilityDisplay("available");
          setRentButtonState("invalid");
          if (bookingDateHelp) {
            bookingDateHelp.textContent = detailTranslate("detail.minimumDaysError", { days: minimumDays });
          }
          return;
        }

        if (!isValidPickupTime(pickupTime)) {
          setAvailabilityDisplay("available");
          setRentButtonState("missing-time");
          if (bookingTimeHelp) {
            bookingTimeHelp.textContent = detailBookingTimeText("selectTime");
          }
          return;
        }

        if (bookingTimeHelp) {
          bookingTimeHelp.textContent = detailBookingTimeText("pickupTimeHelp");
        }

        setAvailabilityDisplay("available");
        setRentButtonState("checking");
        if (bookingDateHelp) {
          bookingDateHelp.textContent = detailTranslate("detail.checkingAvailability");
        }

        try {
          const hasConflict = await hasReservationDateConflict(
            offer.id,
            activeStartDate,
            activeEndDate,
            pickupTime
          );

          if (checkVersion !== availabilityCheckVersion) {
            return;
          }

          if (hasConflict) {
            setAvailabilityDisplay("conflict");
            setRentButtonState("conflict");
            if (bookingDateHelp) {
              bookingDateHelp.textContent = detailTranslate("detail.dateConflictText");
            }
            return;
          }

          setAvailabilityDisplay("available");
          setRentButtonState("available");
          if (bookingDateHelp) {
            bookingDateHelp.textContent = detailTranslate("detail.dateAvailableText");
          }
        } catch (error) {
          if (checkVersion !== availabilityCheckVersion) {
            return;
          }

          setRentButtonState("invalid");
          if (bookingDateHelp) {
            bookingDateHelp.textContent = detailTranslate("detail.error.availabilityReload");
          }
        }
      }

      startDateInput.addEventListener("change", function () {
        clearDetailBookingMessage();
        updateCalculation();
      });
      endDateInput.addEventListener("change", function () {
        clearDetailBookingMessage();
        updateCalculation();
      });
      pickupTimeInput.addEventListener("change", function () {
        clearDetailBookingMessage();
        updateCalculation();
      });
      pickupHourInput.addEventListener("change", function () {
        clearDetailBookingMessage();
        syncPickupTimeFromSelectors();
        updateCalculation();
      });
      pickupMinuteInput.addEventListener("change", function () {
        clearDetailBookingMessage();
        syncPickupTimeFromSelectors();
        updateCalculation();
      });

      syncPickupTimeFromSelectors();
      updateCalculation();

      rentButton.addEventListener("click", async function () {
        if (rentButton.disabled) {
          return;
        }

        clearDetailBookingMessage();

        const startDate = startDateInput.value;
        const endDate = endDateInput.value;
        const pickupTime = pickupTimeInput.value;
        const days = getDaysBetween(startDate, endDate);

        if (!startDate || !endDate || days <= 0) {
          await updateCalculation();
          showDetailBookingMessage(detailTranslate("detail.error.validDates"));
          return;
        }

        if (days < minimumDays) {
          await updateCalculation();
          showDetailBookingMessage(detailTranslate("detail.minimumDaysError", { days: minimumDays }));
          return;
        }

        if (!isValidPickupTime(pickupTime)) {
          await updateCalculation();
          showDetailBookingMessage(detailBookingTimeText("invalidTime"));
          return;
        }

        rentButton.disabled = true;
        rentButton.classList.add("disabled");
        rentButton.textContent = detailTranslate("detail.checkingDates");

        try {
          const hasConflict = await hasReservationDateConflict(offer.id, startDate, endDate, pickupTime);

          if (hasConflict) {
            await updateCalculation();
            showDetailBookingMessage(detailTranslate("detail.error.dateConflict"));
            return;
          }
        } catch (error) {
          await updateCalculation();
          showDetailBookingMessage(detailTranslate("detail.error.availability"));
          return;
        }

        rentButton.textContent = detailTranslate("detail.sendingRequest");
        try {
          const reservationCreated = await createSupabaseReservation(
            offer,
            startDate,
            endDate,
            pickupTime
          );

          if (!reservationCreated) {
            const reservationMessage = detailBookingMessage;
            await updateCalculation();
            if (reservationMessage) {
              showDetailBookingMessage(reservationMessage);
            }
          }
        } catch (error) {
          console.error(error);
          await updateCalculation();
          showDetailBookingMessage(detailTranslate("detail.error.save"));
        }
      });
    }

    async function initializeDetailPage() {
      detailPageState = "loading";
      // Keep the public server image and SEO title while the first interactive
      // view is prepared behind the existing shared visibility gate.
      const hasServerOffer = document.getElementById("detailContent")?.dataset.serverRenderedOffer === "true";
      if (!hasServerOffer) document.title = detailTranslate("detail.documentTitle");
      setupBackLink();
      if (!hasServerOffer) renderLoading();

      const offerId = getOfferIdFromUrl();
      try {
        const offer = offerId ? await loadOfferFromSupabase(offerId) : null;
        await window.rentuloInitialLanguageReady;

        if (!offer) {
          detailPageState = "notFound";
          renderNotFound();
          return;
        }

        await renderDetail(offer);
        detailPageState = "ready";
        showCanonicalOfferUrl(offer);
      } catch (error) {
        console.error(error);
        detailPageState = "error";
        await window.rentuloInitialLanguageReady;
        renderLoadError();
      } finally {
        detailInitialContentReady = true;
        resolveDetailInitialContent();
      }
    }

    async function rerenderDetailForLanguage() {
      // The first render already waits for the selected dictionary; do not
      // discard the public server preview or rebuild the initial detail here.
      if (!detailInitialContentReady) {
        if (detailInitialLoadingVisible) renderLoading();
        return;
      }
      document.title = detailTranslate("detail.documentTitle");

      if (detailPageState === "loading") {
        renderLoading();
        return;
      }

      if (detailPageState === "notFound") {
        renderNotFound();
        return;
      }

      if (detailPageState === "error") {
        renderLoadError();
        return;
      }

      if (detailPageState !== "ready" || !currentOffer) {
        return;
      }

      const startDateValue = document.getElementById("startDate")?.value || "";
      const endDateValue = document.getElementById("endDate")?.value || "";
      const pickupTimeValue = document.getElementById("pickupTime")?.value || "";

      await renderDetail(currentOffer);

      const startDateInput = document.getElementById("startDate");
      const endDateInput = document.getElementById("endDate");
      const pickupTimeInput = document.getElementById("pickupTime");
      const pickupHourInput = document.getElementById("pickupHour");
      const pickupMinuteInput = document.getElementById("pickupMinute");

      if (
        startDateInput &&
        endDateInput &&
        pickupTimeInput &&
        pickupHourInput &&
        pickupMinuteInput
      ) {
        const pickupTimeParts = isValidPickupTime(pickupTimeValue)
          ? pickupTimeValue.split(":")
          : ["", "00"];

        startDateInput.value = startDateValue;
        endDateInput.value = endDateValue;
        pickupHourInput.value = pickupTimeParts[0];
        pickupMinuteInput.value = pickupTimeParts[1] || "00";
        pickupTimeInput.value = pickupTimeValue;
        startDateInput.dispatchEvent(new Event("change"));
      }
    }

    document.addEventListener("DOMContentLoaded", function () {
      initializeDetailPage();
    });

    document.addEventListener("rentuloLanguageChanged", function () {
      rerenderDetailForLanguage();
    });
