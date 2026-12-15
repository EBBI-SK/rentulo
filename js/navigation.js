function navEnsureSharedTheme() {
  if (!document.getElementById("rentuloSharedTheme")) {
    const theme = document.createElement("link");
    theme.id = "rentuloSharedTheme";
    theme.rel = "stylesheet";
    theme.href = "css/rentulo-theme.css";
    document.head.appendChild(theme);
  }

  if (!document.querySelector('link[href*="fonts.googleapis.com/css2?family=Manrope"]')) {
    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href = "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(font);
  }
}

navEnsureSharedTheme();

let navVerifiedUser = null;
let navAuthPromise = null;
let navAuthResolved = false;
let navAuthUnavailable = false;
let navInitialRenderReady = false;
let navInitialStatusTimer = null;
let navInitialStatusMode = "";
let navAuthListenerRegistered = false;
let navLogoutPending = false;
let navPreferredLanguageSaveRunning = false;
let navPendingPreferredLanguage = null;
let navGlobalDropdownDismissalBound = false;
let navProfileSummary = null;
let navReservationsDataCache = null;
let navNotificationLoadSeq = 0;
let navTermsAcceptanceModulePromise = null;

function navIsLoggedIn() {
  return Boolean(navVerifiedUser);
}

function navGetCurrentUser() {
  return navVerifiedUser;
}

function navGetSupabaseClient() {
  if (window.rentuloSupabase) {
    return window.rentuloSupabase;
  }

  if (typeof rentuloSupabase !== "undefined") {
    return rentuloSupabase;
  }

  return null;
}

async function navResolveSupabaseUser() {
  const supabaseClient = navGetSupabaseClient();
  let deadline;

  try {
    if (!supabaseClient || !supabaseClient.auth) {
      throw new Error("Authentication client is unavailable.");
    }
    // A stalled fetch must not keep the entire page blank. Only this race's
    // result may set the user; a response arriving after the deadline is ignored.
    const { data, error } = await Promise.race([
      supabaseClient.auth.getUser(),
      new Promise((resolve, reject) => {
        deadline = window.setTimeout(() => reject(new Error("Authentication timed out.")), 10000);
      })
    ]);
    if (error && error.name !== "AuthSessionMissingError" &&
        ![401, 403].includes(Number(error.status))) {
      throw error;
    }
    navVerifiedUser = !error && data && data.user ? data.user : null;
  } catch (error) {
    console.warn("Stav přihlášení pro navigaci se nepodařilo ověřit.", error);
    navVerifiedUser = null;
    navAuthUnavailable = true;
    navShowInitialStatus("error");
  } finally {
    window.clearTimeout(deadline);
  }

  return navVerifiedUser;
}

function navGetVerifiedUser() {
  if (!navAuthPromise) {
    navAuthPromise = navResolveSupabaseUser().then(function (user) {
      navAuthResolved = !navAuthUnavailable;
      return user;
    });
  }

  return navAuthPromise;
}

function navIsAuthReady() {
  return navAuthResolved;
}

function navInitialStatusText(key) {
  const texts = {
    cs: { loading: "Načítám stránku…", error: "Přihlášení se nepodařilo ověřit. Zkontrolujte připojení a zkuste to znovu.", retry: "Zkusit znovu" },
    sk: { loading: "Načítavam stránku…", error: "Prihlásenie sa nepodarilo overiť. Skontrolujte pripojenie a skúste to znova.", retry: "Skúsiť znova" },
    en: { loading: "Loading the page…", error: "We could not verify your sign-in. Check your connection and try again.", retry: "Try again" },
    de: { loading: "Seite wird geladen…", error: "Die Anmeldung konnte nicht überprüft werden. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.", retry: "Erneut versuchen" },
    pl: { loading: "Ładowanie strony…", error: "Nie udało się zweryfikować logowania. Sprawdź połączenie i spróbuj ponownie.", retry: "Spróbuj ponownie" }
  };
  let language = navGetLanguage();
  // The selected dictionary may still be loading. These few status strings
  // are available immediately, so the waiting view uses the saved language too.
  try { language = localStorage.getItem("rentuloLanguage") || language; } catch (_error) {}
  return (texts[language] || texts.cs)[key];
}

function navShowInitialStatus(mode) {
  navInitialStatusMode = mode;
  if (mode === "error") window.clearTimeout(navInitialStatusTimer);
  let status = document.getElementById("rentuloAuthStatus");
  if (!status) {
    status = document.createElement("section");
    status.id = "rentuloAuthStatus";
    status.className = "rentulo-auth-status";
    status.innerHTML = '<p></p><button type="button" hidden></button>';
    status.querySelector("button").addEventListener("click", function () {
      // Reload restarts every page initializer and preserves the URL, filters
      // and recovery destination; no expired promise can expose private content.
      window.location.reload();
    });
    document.body.prepend(status);
  }
  status.setAttribute("role", mode === "error" ? "alert" : "status");
  status.querySelector("p").textContent = navInitialStatusText(mode);
  const retry = status.querySelector("button");
  retry.textContent = navInitialStatusText("retry");
  retry.hidden = mode !== "error";
}

function navClearInitialStatus() {
  window.clearTimeout(navInitialStatusTimer);
  navInitialStatusTimer = null;
  navInitialStatusMode = "";
  const status = document.getElementById("rentuloAuthStatus");
  if (status) status.remove();
}

function navTranslate(key, fallback) {
  if (typeof window.rentuloTranslate === "function") {
    const translated = window.rentuloTranslate(key);
    if (translated && translated !== key) {
      return translated;
    }
  }

  return fallback;
}

function navGetLanguage() {
  if (typeof window.getRentuloLanguage === "function") {
    return window.getRentuloLanguage();
  }

  try {
    return localStorage.getItem("rentuloLanguage") || "cs";
  } catch (error) {
    return "cs";
  }
}

function navProfileText(key) {
  const translations = {
    cs: {
      open: "Otevřít uživatelské menu",
      user: "Uživatel",
      reservations: "Moje rezervace",
      offers: "Moje nabídky",
      pin: "Zadat PIN",
      history: "Historie",
      settings: "Nastavení",
      contact: "Kontakt",
      logout: "Odhlásit se",
      notifications: "upozornění",
      ratingNone: "Hodnocení: zatím bez hodnocení",
      rating: "Hodnocení: {average} / 5 ({count})"
    },
    sk: {
      open: "Otvoriť používateľské menu",
      user: "Používateľ",
      reservations: "Moje rezervácie",
      offers: "Moje ponuky",
      pin: "Zadať PIN",
      history: "História",
      settings: "Nastavenia",
      contact: "Kontakt",
      logout: "Odhlásiť sa",
      notifications: "upozornenia",
      ratingNone: "Hodnotenie: zatiaľ bez hodnotenia",
      rating: "Hodnotenie: {average} / 5 ({count})"
    },
    en: {
      open: "Open user menu",
      user: "User",
      reservations: "My reservations",
      offers: "My listings",
      pin: "Enter PIN",
      history: "History",
      settings: "Settings",
      contact: "Contact",
      logout: "Log out",
      notifications: "notifications",
      ratingNone: "Rating: no ratings yet",
      rating: "Rating: {average} / 5 ({count})"
    },
    de: {
      open: "Benutzermenü öffnen",
      user: "Benutzer",
      reservations: "Meine Reservierungen",
      offers: "Meine Angebote",
      pin: "PIN eingeben",
      history: "Verlauf",
      settings: "Einstellungen",
      contact: "Kontakt",
      logout: "Abmelden",
      notifications: "Benachrichtigungen",
      ratingNone: "Bewertung: noch keine Bewertungen",
      rating: "Bewertung: {average} / 5 ({count})"
    },
    pl: {
      open: "Otwórz menu użytkownika",
      user: "Użytkownik",
      reservations: "Moje rezerwacje",
      offers: "Moje oferty",
      pin: "Wpisz PIN",
      history: "Historia",
      settings: "Ustawienia",
      contact: "Kontakt",
      logout: "Wyloguj się",
      notifications: "powiadomienia",
      ratingNone: "Ocena: jeszcze bez ocen",
      rating: "Ocena: {average} / 5 ({count})"
    }
  };

  const language = navGetLanguage();
  const map = translations[language] || translations.cs;
  return map[key] || translations.cs[key] || key;
}

function navEscapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function navGetProfileFallbackName(user) {
  const metadata = user && user.user_metadata ? user.user_metadata : {};
  const email = navGetUserEmail(user);

  return (
    metadata.full_name ||
    metadata.name ||
    (email ? email.split("@")[0] : "") ||
    navProfileText("user")
  );
}

function navGetProfileInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  function initialPart(part) {
    const normalized = String(part || "").trim();
    if (!normalized) return "";

    if (normalized.toLocaleLowerCase("cs-CZ").startsWith("ch")) {
      return "Ch";
    }

    return normalized.charAt(0).toLocaleUpperCase("cs-CZ");
  }

  if (!parts.length) {
    return "U";
  }

  const first = initialPart(parts[0]);
  const last = parts.length > 1 ? initialPart(parts[parts.length - 1]) : "";
  return (first + last) || "U";
}

function navEnsureProfileSummary(user) {
  const userId = user && user.id ? String(user.id) : "";

  if (!navProfileSummary || navProfileSummary.userId !== userId) {
    navProfileSummary = {
      userId: userId,
      name: navGetProfileFallbackName(user),
      email: navGetUserEmail(user),
      averageRating: null,
      ratingCount: 0
    };
  }

  return navProfileSummary;
}

function navProfileLocale() {
  return {
    cs: "cs-CZ",
    sk: "sk-SK",
    en: "en-GB",
    de: "de-DE",
    pl: "pl-PL"
  }[navGetLanguage()] || "cs-CZ";
}

function navFormatProfileRating(summary) {
  if (!summary || Number(summary.ratingCount) <= 0) {
    return navProfileText("ratingNone");
  }

  const average = Number(summary.averageRating);
  const averageText = Number.isFinite(average)
    ? average.toLocaleString(navProfileLocale(), { maximumFractionDigits: 1 })
    : "-";
  const countText = Number(summary.ratingCount).toLocaleString(navProfileLocale());

  return navProfileText("rating")
    .replace("{average}", averageText)
    .replace("{count}", countText);
}

function navRefreshProfileSummaryView() {
  const summary = navEnsureProfileSummary(navGetCurrentUser());
  const name = document.getElementById("sharedProfileName");
  const email = document.getElementById("sharedProfileEmail");
  const rating = document.getElementById("sharedProfileRating");
  const avatar = document.getElementById("sharedProfileAvatar");
  const buttonInitials = document.getElementById("sharedProfileButtonInitials");
  const mobileButtonInitials = document.getElementById("sharedMobileProfileInitials");
  const mobileAvatar = document.getElementById("sharedMobileProfileAvatar");
  const mobileName = document.getElementById("sharedMobileProfileName");
  const mobileEmail = document.getElementById("sharedMobileProfileEmail");
  const mobileRating = document.getElementById("sharedMobileProfileRating");
  const mobileLabel = document.querySelector(".nav-profile-mobile-label");
  const initials = navGetProfileInitials(summary.name);

  if (name) name.textContent = summary.name;
  if (email) email.textContent = summary.email;
  if (rating) rating.textContent = navFormatProfileRating(summary);
  if (avatar) avatar.textContent = initials;
  if (buttonInitials) {
    buttonInitials.textContent = initials;
    buttonInitials.classList.toggle("is-three-characters", initials.length > 2);
  }
  if (mobileButtonInitials) {
    mobileButtonInitials.textContent = initials;
    mobileButtonInitials.classList.toggle("is-three-characters", initials.length > 2);
  }
  if (mobileAvatar) mobileAvatar.textContent = initials;
  if (mobileName) mobileName.textContent = summary.name;
  if (mobileEmail) mobileEmail.textContent = summary.email;
  if (mobileRating) mobileRating.textContent = navFormatProfileRating(summary);
  if (mobileLabel) mobileLabel.textContent = summary.name;
}

async function navLoadProfileSummary(user) {
  const client = navGetSupabaseClient();
  const summary = navEnsureProfileSummary(user);

  if (!client || !user || !user.id) {
    navRefreshProfileSummaryView();
    return;
  }

  try {
    const [profileResult, ratingResult] = await Promise.all([
      client
        .from("profiles")
        .select("full_name, email")
        .eq("id", user.id)
        .maybeSingle(),
      client
        .from("user_rating_summary")
        .select("average_rating, rating_count")
        .eq("user_id", user.id)
        .maybeSingle()
    ]);

    if (!navVerifiedUser || String(navVerifiedUser.id || "") !== String(user.id)) {
      return;
    }

    if (!profileResult.error && profileResult.data) {
      summary.name = profileResult.data.full_name || summary.name;
      summary.email = profileResult.data.email || summary.email;
    }

    if (!ratingResult.error && ratingResult.data) {
      summary.averageRating = ratingResult.data.average_rating;
      summary.ratingCount = Number(ratingResult.data.rating_count) || 0;
    }

    navRefreshProfileSummaryView();
  } catch (error) {
    console.warn("Profil v uživatelském menu se nepodařilo načíst.", error);
  }
}

function navFlagMarkup(language) {
  const flagFile = {
    cs: "cz",
    sk: "sk",
    en: "gb",
    de: "de",
    pl: "pl"
  }[language] || "cz";

  return `<img class="nav-language-flag" src="assets/flags/${flagFile}.svg" alt="" aria-hidden="true">`;
}

function navLanguageControl() {
  const language = navGetLanguage();
  const label = navTranslate("nav.language", "Jazyk");

  return `
    <div class="nav-language-control">
      <span class="nav-language-label">${label}</span>
      <button
        type="button"
        id="sharedLanguageButton"
        class="nav-language-button"
        aria-label="${label}"
        aria-haspopup="true"
        aria-expanded="false"
        aria-controls="sharedLanguageMenu"
      >
        ${navFlagMarkup(language)}
        <span class="nav-language-chevron" aria-hidden="true">⌄</span>
      </button>
      <div id="sharedLanguageMenu" class="nav-language-menu" role="menu" hidden>
        <button type="button" role="menuitem" data-language="cs" aria-label="Čeština">${navFlagMarkup("cs")}<span class="nav-language-code">CZ</span></button>
        <button type="button" role="menuitem" data-language="sk" aria-label="Slovenčina">${navFlagMarkup("sk")}<span class="nav-language-code">SK</span></button>
        <button type="button" role="menuitem" data-language="en" aria-label="English">${navFlagMarkup("en")}<span class="nav-language-code">EN</span></button>
        <button type="button" role="menuitem" data-language="de" aria-label="Deutsch">${navFlagMarkup("de")}<span class="nav-language-code">DE</span></button>
        <button type="button" role="menuitem" data-language="pl" aria-label="Polski">${navFlagMarkup("pl")}<span class="nav-language-code">PL</span></button>
      </div>
    </div>
  `;
}

function navEnsureLanguageStyles() {
  if (document.getElementById("rentuloLanguageStyles")) {
    return;
  }

  const style = document.createElement("style");
  style.id = "rentuloLanguageStyles";
  style.textContent = `
    .nav-language-control {
      position: relative;
      display: inline-flex;
      flex-shrink: 0;
    }
    .nav-language-label {
      display: none;
    }
    .nav-language-button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 64px;
      height: 42px;
      padding: 0 8px;
      border: 1px solid #dbe4de;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.94);
      color: #173f35;
      cursor: pointer;
      appearance: none;
      box-shadow: 0 7px 18px rgba(16, 32, 25, 0.06);
    }
    .nav-language-button:hover {
      background: #ffffff;
      border-color: #c9d9cf;
    }
    .nav-language-button:focus {
      outline: none;
      box-shadow: 0 7px 18px rgba(16, 32, 25, 0.06);
    }
    .nav-language-button:focus-visible {
      border-color: #b8cfc2;
      box-shadow: 0 7px 18px rgba(16, 32, 25, 0.06);
    }
    html[data-focus-input="pointer"] .nav-language-button:focus {
      outline: none !important;
      outline-offset: 0 !important;
      box-shadow: 0 7px 18px rgba(16, 32, 25, 0.06) !important;
    }
    .nav-language-chevron {
      font-size: 15px;
      line-height: 1;
      transform: translateY(-1px);
    }
    .nav-language-menu {
      position: absolute;
      top: calc(100% + 7px);
      right: 0;
      z-index: 1300;
      display: grid;
      gap: 3px;
      min-width: 94px;
      padding: 7px;
      border: 1px solid #dce5df;
      border-radius: 16px;
      background: #ffffff;
      box-shadow: 0 18px 42px rgba(16, 32, 25, 0.13);
    }
    .nav-language-menu[hidden] {
      display: none;
    }
    .nav-language-menu button {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 10px;
      width: 100%;
      min-width: 78px;
      height: 40px;
      padding: 0 9px;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: #17251f;
      cursor: pointer;
    }
    .nav-language-menu button:hover,
    .nav-language-menu button:focus-visible {
      outline: none;
      background: #edf5f1;
    }
    .nav-language-code {
      color: #173f35;
      font-size: 12px;
      font-weight: 800;
      line-height: 1;
      letter-spacing: 0.04em;
    }
    .nav-language-flag {
      display: block;
      width: 30px;
      height: 22.5px;
      object-fit: cover;
      border: 1px solid rgba(23, 63, 53, 0.18);
      border-radius: 4px;
      box-shadow: 0 1px 2px rgba(23, 63, 53, 0.10);
      flex: 0 0 30px;
    }
    @media (max-width: 760px) {
      .nav-language-control {
        width: 100%;
      }
      .nav-language-button {
        width: 62px;
        height: 40px;
        padding: 0 7px;
        background: #ffffff;
      }
      .nav-language-menu {
        position: static;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 4px;
        width: 100%;
        min-width: 0;
        margin-top: 8px;
        padding: 8px 0 0;
        border: 0;
        border-top: 1px solid #e5e9e5;
        border-radius: 0;
        background: transparent;
        box-shadow: none;
      }
      .nav-language-menu button {
        justify-content: center;
        gap: 5px;
        min-width: 0;
        height: 38px;
        padding: 0 3px;
        border-radius: 9px;
      }
      .nav-language-menu .nav-language-flag {
        width: 24px;
        height: 18px;
        flex: 0 0 24px;
      }
      .nav-language-menu .nav-language-code {
        font-size: 11px;
        letter-spacing: 0;
      }
    }
  `;
  document.head.appendChild(style);
}

async function navPersistPreferredLanguage(language) {
  const client = navGetSupabaseClient();
  const user = navGetCurrentUser();

  if (!client || !user || !user.id) {
    return;
  }

  try {
    const { error: profileError } = await client
      .from("profiles")
      .update({
        preferred_language: language,
        updated_at: new Date().toISOString()
      })
      .eq("id", user.id);

    if (profileError) {
      console.warn("Jazyk se nepodařilo uložit do profilu.", profileError);
    }

    const { data: authData, error: authError } = await client.auth.updateUser({
      data: { preferred_language: language }
    });

    if (authError) {
      console.warn("Jazyk se nepodařilo uložit do Auth metadata.", authError);
      return;
    }

    if (authData && authData.user) {
      navVerifiedUser = authData.user;
    }
  } catch (error) {
    console.warn("Jazyk se nepodařilo uložit do profilu.", error);
  }
}

async function navFlushPreferredLanguageSaveQueue() {
  if (navPreferredLanguageSaveRunning) {
    return;
  }

  navPreferredLanguageSaveRunning = true;

  try {
    while (navPendingPreferredLanguage) {
      const language = navPendingPreferredLanguage;
      navPendingPreferredLanguage = null;
      await navPersistPreferredLanguage(language);
    }
  } finally {
    navPreferredLanguageSaveRunning = false;

    if (navPendingPreferredLanguage) {
      void navFlushPreferredLanguageSaveQueue();
    }
  }
}

function navSavePreferredLanguage(language) {
  navPendingPreferredLanguage = language;
  void navFlushPreferredLanguageSaveQueue();
}

function navNormalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function navGetUserEmail(user) {
  if (typeof getUserEmail === "function") {
    return getUserEmail(user);
  }

  if (!user) {
    return "";
  }

  return user.email || user.userEmail || user.mail || "";
}

function navGetReservationStatus(reservation) {
  if (typeof getReservationStatus === "function") {
    return getReservationStatus(reservation);
  }

  if (!reservation) {
    return "pending";
  }

  return reservation.status || "pending";
}

function navNormalizeReservationStatus(status) {
  if (typeof normalizeReservationStatus === "function") {
    return normalizeReservationStatus(status);
  }

  const normalizedStatus = String(status || "pending").trim().toLowerCase();

  if (normalizedStatus === "čeká na potvrzení") return "pending";
  if (normalizedStatus === "čeká na platbu") return "approved";
  if (normalizedStatus === "zaplaceno") return "paid";
  if (normalizedStatus === "vyzvednuto") return "picked_up";
  if (normalizedStatus === "vráceno") return "returned";
  if (normalizedStatus === "odmítnuto") return "rejected";
  if (normalizedStatus === "zrušeno") return "cancelled";

  return normalizedStatus || "pending";
}

function navIsReservationWaitingForPayment(status) {
  return navNormalizeReservationStatus(status) === "approved";
}

function navRequiresOwnerAction(status) {
  // The red counter means a decision is needed, not that a rental is ongoing.
  // Paid handover and picked_up return remain visible in My offers.
  return navNormalizeReservationStatus(status) === "pending";
}

function navInjectStyles() {
  if (document.getElementById("sharedNavigationStyles")) {
    return;
  }

  const style = document.createElement("style");
  style.id = "sharedNavigationStyles";
  style.textContent = `
    #mainNav > .nav-pin-shortcut {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      min-height: 43px;
      padding: 8px 14px !important;
      border: 1px solid #91cbb4 !important;
      border-radius: 12px;
      background: rgba(232, 247, 239, .88);
      color: #006746;
      font-size: 14px;
      font-weight: 800;
      line-height: 1.1;
      white-space: nowrap;
      cursor: pointer;
    }
    #mainNav > .nav-pin-shortcut:hover { background: #dcefe4; border-color: #559e7b !important; }
    .nav-pin-shortcut svg, .nav-mobile-pin-shortcut svg {
      flex: 0 0 auto;
      width: 17px;
      height: 17px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.25;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .nav-mobile-pin-shortcut { display: none; }
    @media (max-width: 1100px) {
      /* A single visible PIN action on mobile: the header shortcut. */
      #mainNav > .nav-pin-shortcut { display: none !important; }
      .nav-mobile-pin-shortcut {
        display: inline-flex;
        flex: 0 0 auto;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-height: 42px;
        margin-left: auto;
        padding: 0 10px;
        border: 1px solid #8ac6ac;
        border-radius: 11px;
        background: rgba(232, 247, 239, .92);
        color: #006746;
        font-size: 13px;
        font-weight: 800;
        text-decoration: none;
        white-space: nowrap;
      }
      .nav-mobile-pin-shortcut + .shared-mobile-menu-button { margin-left: 0 !important; }
    }
    @media (max-width: 360px) {
      .nav-mobile-pin-shortcut { min-height: 39px; padding: 0 7px; font-size: 12px; }
      .nav-mobile-pin-shortcut svg { width: 14px; height: 14px; }
    }
    .nav-profile-control {
      position: relative;
      display: inline-flex;
      flex: 0 0 auto;
    }

    .nav-profile-button {
      position: relative;
      display: inline-flex;
      width: auto;
      height: 48px;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 1px 5px 1px 1px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: #173f35;
      cursor: pointer;
      box-shadow: none;
      transition: background 0.16s ease, transform 0.16s ease;
    }

    .nav-profile-button:hover,
    .nav-profile-button.is-active {
      background: #edf5f1;
    }

    .nav-profile-button:hover {
      transform: translateY(-1px);
    }

    html[data-focus-input="pointer"] .nav-profile-button:focus,
    html[data-focus-input="pointer"] .nav-profile-button:focus-visible {
      outline: none !important;
      outline-offset: 0 !important;
      box-shadow: none !important;
    }

    .nav-profile-button-initials {
      display: inline-flex;
      width: 46px;
      height: 46px;
      flex: 0 0 46px;
      align-items: center;
      justify-content: center;
      border: 1px solid #9fcab7;
      border-radius: 50%;
      background: #deeee6;
      color: #101c18;
      font-size: 16px;
      font-weight: 800;
      line-height: 1;
      letter-spacing: -0.05em;
      white-space: nowrap;
      box-shadow: 0 5px 14px rgba(18, 76, 57, 0.11);
    }

    .nav-profile-button-initials.is-three-characters {
      font-size: 15px;
      letter-spacing: -0.08em;
    }

    .nav-profile-mobile-label {
      display: none;
    }

    .nav-profile-chevron {
      margin-left: 0;
      color: #176747;
      font-size: 12px;
      line-height: 1;
      transform: translateY(1px);
      opacity: 0.9;
    }

    /* Desktop account dropdown trigger: initials and chevron in one shared frame.
       The mobile/tablet trigger receives the same shape below. */
    @media (min-width: 1101px) {
      .nav-profile-button {
        height: 43px;
        gap: 8px;
        padding: 0 14px;
        border: 1px solid #91cbb4;
        border-radius: 12px;
        background: rgba(232, 247, 239, .88);
      }
      .nav-profile-button:hover,
      .nav-profile-button.is-active {
        background: #dcefe4;
      }
      .nav-profile-button-initials {
        width: auto;
        height: auto;
        flex: 0 0 auto;
        border: 0;
        border-radius: 0;
        background: transparent;
        color: #173f35;
        box-shadow: none;
      }
      .nav-profile-button .nav-notification-badge {
        top: -6px;
        right: -6px;
        left: auto;
      }
    }

    .nav-notification-badge {
      position: absolute;
      top: -4px;
      right: auto;
      left: 34px;
      display: inline-flex;
      min-width: 20px;
      height: 20px;
      align-items: center;
      justify-content: center;
      padding: 0 5px;
      border: 2px solid var(--rentulo-page, #f5f8f6);
      border-radius: 999px;
      background: #DC3545;
      color: #ffffff;
      font-size: 10px;
      line-height: 1;
      font-weight: 800;
      text-align: center;
      pointer-events: none;
    }

    .nav-menu-notification-badge {
      display: inline-flex;
      min-width: 20px;
      height: 20px;
      margin-left: auto;
      align-items: center;
      justify-content: center;
      padding: 0 5px;
      border-radius: 999px;
      background: #DC3545;
      color: #ffffff;
      font-size: 10px;
      line-height: 1;
      font-weight: 800;
      text-align: center;
      flex: 0 0 auto;
      pointer-events: none;
    }

    .nav-profile-menu {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      z-index: 1300;
      width: 280px;
      padding: 7px;
      border: 1px solid #dce5df;
      border-radius: 16px;
      background: #ffffff;
      box-shadow: 0 18px 44px rgba(16, 32, 25, 0.15);
    }

    .nav-profile-menu[hidden] {
      display: none;
    }

    .nav-profile-summary {
      display: grid;
      grid-template-columns: 42px minmax(0, 1fr);
      gap: 10px;
      align-items: center;
      margin: 0 4px 6px;
      padding: 10px 8px 12px;
      border-bottom: 1px solid #e8ece9;
    }

    .nav-profile-summary-avatar {
      display: grid;
      width: 42px;
      height: 42px;
      place-items: center;
      border: 1px solid #c8e0d3;
      border-radius: 50%;
      background: #e9f4ee;
      color: #0e5037;
      font-size: 17px;
      font-weight: 800;
      line-height: 1;
    }

    .nav-profile-summary-copy {
      min-width: 0;
    }

    .nav-profile-summary-copy strong,
    .nav-profile-summary-copy span,
    .nav-profile-summary-copy small {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .nav-profile-summary-copy strong {
      color: #102019;
      font-size: 13px;
      font-weight: 800;
      line-height: 1.3;
    }

    .nav-profile-summary-copy span {
      margin-top: 2px;
      color: #64706b;
      font-size: 11px;
      font-weight: 600;
      line-height: 1.35;
    }

    .nav-profile-summary-copy small {
      margin-top: 4px;
      color: #176747;
      font-size: 10px;
      font-weight: 700;
      line-height: 1.35;
    }

    .nav-profile-menu a,
    .nav-profile-menu button {
      display: flex;
      width: 100%;
      min-height: 42px;
      align-items: center;
      justify-content: flex-start;
      padding: 0 12px;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: #17251f !important;
      font-family: inherit;
      font-size: 13px !important;
      font-weight: 700 !important;
      line-height: 1.25;
      text-align: left;
      text-decoration: none !important;
      cursor: pointer;
      box-shadow: none !important;
    }

    .nav-profile-menu a:hover,
    .nav-profile-menu button:hover,
    .nav-profile-menu a.is-current {
      background: #edf5f1 !important;
      color: #102019 !important;
    }

    .nav-profile-menu-divider {
      height: 1px;
      margin: 6px 4px;
      background: #e8ece9;
    }

    .nav-profile-menu .nav-profile-menu-logout {
      color: #8c3521 !important;
      font-weight: 800 !important;
    }

    .nav-profile-menu .nav-profile-menu-logout:hover {
      background: #fff4ef !important;
      color: #7b2c1c !important;
    }

    .shared-mobile-menu-button {
      display: none;
    }

    .nav-mobile-profile-summary,
    .nav-mobile-account-menu,
    .nav-mobile-logout-control {
      display: none;
    }

    @media (max-width: 1100px) {
      .header,
      .header-inner {
        position: relative;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .shared-mobile-menu-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 42px;
        padding: 0 13px;
        border: 1px solid #dbe4de;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.94);
        color: #102019;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 7px 18px rgba(16, 32, 25, 0.06);
        flex: 0 0 auto;
      }

      .shared-mobile-menu-button:hover {
        border-color: #c9d9cf;
        background: #ffffff;
      }

      .shared-mobile-menu-button.is-profile-trigger {
        position: relative;
        gap: 6px;
        min-height: 42px;
        padding: 0 10px;
        border: 1px solid #91cbb4;
        border-radius: 12px;
        background: rgba(232, 247, 239, .88);
        box-shadow: none;
      }

      .shared-mobile-menu-button.is-profile-trigger:hover {
        background: #dcefe4;
      }

      html[data-focus-input="pointer"] .shared-mobile-menu-button.is-profile-trigger:focus,
      html[data-focus-input="pointer"] .shared-mobile-menu-button.is-profile-trigger:focus-visible {
        outline: none !important;
        box-shadow: none !important;
      }

      .shared-mobile-menu-button.is-profile-trigger .nav-profile-button-initials {
        width: auto;
        height: auto;
        flex: 0 0 auto;
        border: 0;
        border-radius: 0;
        background: transparent;
        color: #173f35;
        box-shadow: none;
      }

      .shared-mobile-menu-button.is-profile-trigger .nav-notification-badge {
        top: -6px;
        right: -6px;
        left: auto;
      }

      .header #mainNav,
      .header-inner #mainNav {
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        right: 0;
        z-index: 1200;
        display: none;
        width: 100%;
        flex-direction: column;
        align-items: stretch;
        justify-content: flex-start;
        gap: 2px;
        padding: 7px 8px 8px;
        border: 1px solid #dde5df;
        border-radius: 16px;
        background: #ffffff;
        box-shadow: 0 18px 42px rgba(16, 32, 25, 0.13);
      }

      .header #mainNav.is-mobile-open,
      .header-inner #mainNav.is-mobile-open {
        display: flex;
      }

      #mainNav > a {
        width: 100%;
        padding: 9px 10px;
        border-radius: 10px;
        color: #17251f !important;
        font-size: 14px !important;
        font-weight: 700 !important;
        line-height: 1.25;
        text-decoration: none !important;
      }

      #mainNav > a:not(.btn-register) {
        border-bottom: 0;
      }

      #mainNav > a:not(.btn-register):hover,
      #mainNav > a.active-link:not(.btn-register) {
        border-bottom-color: transparent;
        background: #e9f4ee !important;
        color: #102019 !important;
      }

      #mainNav .btn-register {
        width: 100%;
        min-height: 42px;
        padding: 0 14px;
        border-radius: 10px;
        background: #00835a !important;
        color: #ffffff !important;
        font-weight: 800 !important;
        box-shadow: 0 10px 24px rgba(0, 112, 75, 0.14) !important;
      }

      #mainNav .btn-register:hover {
        background: #006846 !important;
        color: #ffffff !important;
      }

      #mainNav.is-user-navigation .nav-profile-control {
        display: none;
      }

      #mainNav.is-user-navigation .nav-mobile-profile-summary {
        display: block;
        width: 100%;
      }

      #mainNav.is-user-navigation .nav-mobile-profile-summary .nav-profile-summary {
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 100%;
        margin: 0;
        padding: 4px 8px 9px;
        text-align: center;
      }

      #mainNav.is-user-navigation .nav-mobile-profile-summary .nav-profile-summary-avatar {
        width: 44px;
        height: 44px;
        margin-bottom: 6px;
        font-size: 14px;
      }

      #mainNav.is-user-navigation .nav-mobile-profile-summary .nav-profile-summary-copy {
        width: 100%;
      }

      #mainNav.is-user-navigation .nav-mobile-profile-summary .nav-profile-summary-copy strong {
        font-size: 14px;
      }

      #mainNav.is-user-navigation .nav-mobile-account-menu {
        position: static;
        display: block;
        width: 100%;
        margin-top: 4px;
        padding: 4px 0 0;
        border: 0;
        border-top: 1px solid #e8ece9;
        border-radius: 0;
        background: transparent;
        box-shadow: none;
      }

      #mainNav.is-user-navigation .nav-mobile-account-menu a,
      #mainNav.is-user-navigation .nav-mobile-account-menu button {
        min-height: 40px;
        padding: 0 10px;
        font-size: 14px !important;
        font-weight: 700 !important;
        line-height: 1.25;
      }

      #mainNav.is-user-navigation .nav-mobile-account-menu .nav-profile-menu-logout {
        font-size: 14px !important;
        font-weight: 800 !important;
      }

      #mainNav.is-user-navigation .nav-mobile-account-menu .nav-profile-menu-divider {
        margin: 4px;
      }

      #mainNav.is-user-navigation .nav-mobile-logout-control {
        position: static;
        display: block;
        width: 100%;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 0;
        background: transparent;
        box-shadow: none;
      }

      #mainNav.is-user-navigation .nav-mobile-logout-control .nav-profile-menu-divider {
        margin: 4px;
      }

      #mainNav.is-user-navigation .nav-mobile-logout-control .nav-profile-menu-logout {
        min-height: 40px;
        padding: 0 10px;
        font-size: 14px !important;
        font-weight: 800 !important;
        line-height: 1.25;
      }

      #mainNav .nav-language-control {
        align-self: flex-start;
        margin-top: 0;
      }

      #mainNav.is-user-navigation > .nav-language-control {
        width: 100%;
        align-self: stretch;
        align-items: center;
        justify-content: space-between;
        margin-top: 0;
        padding: 4px 10px 0;
      }

      #mainNav.is-user-navigation > .nav-language-control .nav-language-label {
        display: block;
        color: #17251f;
        font-size: 14px;
        font-weight: 700;
        line-height: 1.25;
      }

      #mainNav.is-user-navigation > .nav-language-control .nav-language-menu {
        right: 10px;
      }
    }

    :where(
      a[href],
      button,
      input,
      select,
      textarea,
      summary,
      [role="button"],
      [tabindex]:not([tabindex="-1"])
    ):focus {
      outline: none !important;
    }

    :where(
      input,
      select,
      textarea,
      summary,
      [tabindex]:not([tabindex="-1"])
    ):focus-visible {
      outline: 1px solid rgba(64, 127, 101, 0.35) !important;
      outline-offset: 1px !important;
    }

    :where(a[href], button, [role="button"]):focus-visible {
      outline: 1px solid rgba(20, 82, 62, 0.72) !important;
      outline-offset: 2px !important;
    }

    .nav > a[href]:not(.btn-register):focus-visible {
      outline: 1px solid rgba(20, 82, 62, 0.58) !important;
      outline-offset: 3px !important;
      border-radius: 6px;
    }

    .logo:focus-visible {
      outline: 1px solid rgba(20, 82, 62, 0.58) !important;
      outline-offset: 3px !important;
      border-radius: 8px;
    }

    a.back-link,
    a.results-back-link,
    a.manual-back {
      position: relative;
    }

    a.back-link:hover,
    a.results-back-link:hover,
    a.manual-back:hover {
      text-decoration: none !important;
    }

    a.back-link:focus-visible,
    a.results-back-link:focus-visible,
    a.manual-back:focus-visible {
      outline: none !important;
    }

    a.back-link:focus-visible::after,
    a.results-back-link:focus-visible::after,
    a.manual-back:focus-visible::after {
      content: "";
      position: absolute;
      inset: -3px;
      border: 1px solid rgba(20, 82, 62, 0.52);
      border-radius: 7px;
      pointer-events: none;
    }

    html[data-focus-input="keyboard"] .switch input:focus-visible + .switch-slider,
    .photo-file-input:focus-visible + .photo-file-control {
      outline: 1px solid rgba(64, 127, 101, 0.35) !important;
      outline-offset: 1px !important;
    }
  `;

  document.head.appendChild(style);
}

function navGetMobileMenuLabel() {
  const translated = navTranslate("nav.menu", "");

  if (translated) {
    return translated;
  }

  return {
    cs: "Menu",
    sk: "Menu",
    en: "Menu",
    de: "Menü",
    pl: "Menu"
  }[navGetLanguage()] || "Menu";
}

function navSetMobileMenuOpen(nav, button, isOpen) {
  nav.classList.toggle("is-mobile-open", isOpen);
  button.setAttribute("aria-expanded", isOpen ? "true" : "false");
}

function navEnsureMobileMenuButton(nav) {
  const headerContainer = nav.closest(".header, .header-inner");

  if (!headerContainer) {
    return null;
  }

  let button = headerContainer.querySelector(".shared-mobile-menu-button");

  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.className = "shared-mobile-menu-button";
    button.setAttribute("aria-controls", nav.id || "mainNav");
    button.setAttribute("aria-expanded", "false");
    headerContainer.insertBefore(button, nav);
  }

  const currentUser = navGetCurrentUser();

  if (currentUser) {
    const summary = navEnsureProfileSummary(currentUser);
    const initials = navGetProfileInitials(summary.name);
    const initialsClass = initials.length > 2 ? " is-three-characters" : "";
    const storedNotificationCount = Number(window.rentuloAccountNotificationCount);
    const notificationCount = Number.isFinite(storedNotificationCount) ? storedNotificationCount : 0;
    const badge = navNotificationBadge(notificationCount, "nav-notification-badge");

    button.classList.add("is-profile-trigger");
    button.setAttribute("aria-label", navProfileNotificationLabel(notificationCount));
    button.innerHTML = `
      <span class="nav-profile-button-initials${initialsClass}" id="sharedMobileProfileInitials" aria-hidden="true">${navEscapeHtml(initials)}</span>
      <span class="nav-profile-chevron" aria-hidden="true">⌄</span>
      ${badge}
    `;
  } else {
    button.classList.remove("is-profile-trigger");
    button.setAttribute("aria-label", navGetMobileMenuLabel());
    button.innerHTML = `
      <span class="shared-mobile-menu-icon" aria-hidden="true">
        <span></span><span></span><span></span>
      </span>
      <span class="shared-mobile-menu-label">${navGetMobileMenuLabel()}</span>
    `;
  }

  return button;
}

function navSetupSharedMobileNavigation(nav) {
  const button = navEnsureMobileMenuButton(nav);

  if (!button || button.dataset.mobileNavigationBound === "true") {
    return;
  }

  const headerContainer = button.closest(".header, .header-inner");
  const mobileQuery = window.matchMedia("(max-width: 1100px)");

  function closeMobileMenu() {
    navSetMobileMenuOpen(nav, button, false);
  }

  button.addEventListener("click", function (event) {
    event.stopPropagation();
    const isOpen = button.getAttribute("aria-expanded") === "true";
    navSetMobileMenuOpen(nav, button, !isOpen);
  });

  nav.addEventListener("click", function (event) {
    if (mobileQuery.matches && event.target.closest("a")) {
      closeMobileMenu();
    }
  });

  document.addEventListener("click", function (event) {
    if (!mobileQuery.matches || !nav.classList.contains("is-mobile-open")) {
      return;
    }

    if (headerContainer && headerContainer.contains(event.target)) {
      return;
    }

    closeMobileMenu();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && nav.classList.contains("is-mobile-open")) {
      closeMobileMenu();
      button.focus();
    }
  });

  const handleViewportChange = function (event) {
    if (!event.matches) {
      closeMobileMenu();
    }
  };

  if (typeof mobileQuery.addEventListener === "function") {
    mobileQuery.addEventListener("change", handleViewportChange);
  } else if (typeof mobileQuery.addListener === "function") {
    mobileQuery.addListener(handleViewportChange);
  }

  button.dataset.mobileNavigationBound = "true";
}

function navEnableFocusInputTracking() {
  const root = document.documentElement;

  document.addEventListener("keydown", function (event) {
    if (event.key === "Tab") {
      root.dataset.focusInput = "keyboard";
    }
  }, true);

  document.addEventListener("pointerdown", function () {
    root.dataset.focusInput = "pointer";
  }, true);
}

function renderSharedBranding() {
  const logoTextTitle = document.querySelector(".logo-text strong");
  if (logoTextTitle) {
    logoTextTitle.textContent = "Rentulo";
  }

  const logoTextSubtitle = document.querySelector(".logo-text small");
  if (logoTextSubtitle) {
    logoTextSubtitle.remove();
  }

  const logoTitle = document.querySelector(".logo-title");
  if (logoTitle) {
    logoTitle.textContent = "Rentulo";
  }

  const logoSubtitle = document.querySelector(".logo-subtitle");
  if (logoSubtitle) {
    logoSubtitle.remove();
  }
}

function navClearLocalLogin() {
  try {
    if (typeof clearCurrentUser === "function") {
      clearCurrentUser();
      return;
    }

    localStorage.removeItem("rentuloLoggedIn");
    localStorage.removeItem("rentuloUser");
    localStorage.removeItem("rentuloRememberLogin");
  } catch (error) {
    // Continue logout even when browser storage is unavailable.
  }
}

async function navLogoutUser() {
  navLogoutPending = true;
  const supabaseClient = navGetSupabaseClient();

  if (supabaseClient && supabaseClient.auth && typeof supabaseClient.auth.signOut === "function") {
    try {
      await supabaseClient.auth.signOut();
    } catch (error) {
      console.warn("Supabase odhlášení se nepodařilo, pokračuji lokálním odhlášením.", error);
    }
  }

  navClearLocalLogin();
  try { window.sessionStorage.removeItem("rentuloTermsDeferred"); } catch (_error) {}
  window.location.href = "index.html";
}

async function navLoadNotificationCountFromSupabase() {
  const currentUser = navGetCurrentUser();
  const supabaseClient = navGetSupabaseClient();

  if (!currentUser || !supabaseClient) {
    return;
  }

  const notificationLoadSeq = ++navNotificationLoadSeq;

  try {
    const { data, error } = await navGetReservationsData();

    if (error) {
      console.warn("Počet upozornění se nepodařilo načíst.", error);
      return;
    }

    const reservations = Array.isArray(data) ? data : [];
    const userId = String(currentUser.id || "");
    const userEmail = navNormalizeEmail(navGetUserEmail(currentUser));
    const reservationsById = new Map();

    let offersNotificationCount = 0;
    let reservationsNotificationCount = 0;

    reservations.forEach(function (reservation) {
      reservationsById.set(String(reservation.id || ""), reservation);
      const ownerId = String(reservation.ownerId || reservation.owner_id || "");
      const renterId = String(reservation.renterId || reservation.renter_id || "");
      const renterEmail = navNormalizeEmail(reservation.renterEmail || reservation.renter_email || "");
      const status = navGetReservationStatus(reservation);

      const ownerNeedsAction = ownerId === userId && navRequiresOwnerAction(status);
      const isRenter = renterId === userId || (Boolean(userEmail) && renterEmail === userEmail);
      const renterNeedsPayment = isRenter && navIsReservationWaitingForPayment(status);

      if (ownerNeedsAction) {
        offersNotificationCount += 1;
      }

      if (renterNeedsPayment) {
        reservationsNotificationCount += 1;
      }
    });

    // Extensions are a separate RPC. Only pending owner decisions and approved
    // renter supplements are actionable; paid extensions are informational.
    try {
      const extensionsResult = await supabaseClient.rpc("get_my_reservation_extensions");
      if (extensionsResult.error) {
        console.warn("Počet upozornění na prodloužení se nepodařilo načíst.", extensionsResult.error);
      } else {
        (Array.isArray(extensionsResult.data) ? extensionsResult.data : []).forEach(function (extension) {
          const reservation = reservationsById.get(String(extension.reservation_id || ""));
          if (!reservation) return;
          if (extension.status === "pending" && String(reservation.owner_id || reservation.ownerId || "") === userId) {
            offersNotificationCount += 1;
          } else if (extension.status === "approved" && String(reservation.renter_id || reservation.renterId || "") === userId) {
            reservationsNotificationCount += 1;
          }
        });
      }
    } catch (extensionError) {
      // Failed extension reads must not hide regular reservation decisions.
      console.warn("Počet upozornění na prodloužení se nepodařilo načíst.", extensionError);
    }

    // An account switch during an asynchronous request must not display the
    // previous user's alert count.
    const activeUser = navGetCurrentUser();
    if (!activeUser || String(activeUser.id || "") !== userId ||
        notificationLoadSeq !== navNotificationLoadSeq) return;

    const notificationCount = offersNotificationCount + reservationsNotificationCount;

    window.rentuloAccountNotificationCounts = {
      reservations: reservationsNotificationCount,
      offers: offersNotificationCount
    };
    window.rentuloAccountNotificationCount = notificationCount;
    navRefreshNotificationView();
  } catch (error) {
    console.warn("Počet upozornění se nepodařilo načíst.", error);
  }
}

function navInvalidateReservationsData() {
  navReservationsDataCache = null;
}

function navCloneReservationsResult(result) {
  const safeResult = result || {};
  return {
    data: Array.isArray(safeResult.data) ? safeResult.data.slice() : [],
    error: safeResult.error || null
  };
}

// The legacy safe RPC may not expose fee_payer. Its saved amounts and rental days
// distinguish the two models unambiguously when the fee is positive.
function navReservationFeeSnapshot(row) {
  if (!row || row.fee_payer != null) return row;
  const fields = [row.days, row.price_per_day, row.total_price, row.platform_fee_amount, row.owner_payout];
  if (fields.some(value => value == null || value === "")) return row;
  const [days, daily, total, fee, payout] = fields.map(Number);
  if (![days, daily, total, fee, payout].every(Number.isSafeInteger) ||
      days <= 0 || daily <= 0 || fee <= 0 || payout < 0 ||
      !Number.isSafeInteger(days * daily) || payout + fee !== total) return row;
  const rental = days * daily;
  if (payout === rental && total === rental + fee) return { ...row, fee_payer: "renter" };
  if (total === rental) return { ...row, fee_payer: "owner" };
  return row;
}

function navGetReservationsData() {
  const currentUser = navGetCurrentUser();
  const supabaseClient = navGetSupabaseClient();

  if (!currentUser || !currentUser.id || !supabaseClient) {
    return Promise.resolve({
      data: [],
      error: new Error("Reservation data is unavailable.")
    });
  }

  const userId = String(currentUser.id);

  if (
    navReservationsDataCache &&
    navReservationsDataCache.userId === userId
  ) {
    return navReservationsDataCache.promise.then(navCloneReservationsResult);
  }

  const cacheEntry = {
    userId: userId,
    promise: null
  };

  navReservationsDataCache = cacheEntry;

  cacheEntry.promise = (async function () {
    try {
      const result = await supabaseClient.rpc("get_my_reservations");
      const activeUser = navGetCurrentUser();
      const activeUserId = activeUser && activeUser.id ? String(activeUser.id) : "";

      if (activeUserId !== userId) {
        return {
          data: [],
          error: new Error("Reservation user changed during loading.")
        };
      }

      const safeResult = result || {
        data: [],
        error: null
      };

      if (safeResult.error && navReservationsDataCache === cacheEntry) {
        navReservationsDataCache = null;
      }

      return {
        data: Array.isArray(safeResult.data) ? safeResult.data.map(navReservationFeeSnapshot) : [],
        error: safeResult.error || null
      };
    } catch (error) {
      if (navReservationsDataCache === cacheEntry) {
        navReservationsDataCache = null;
      }

      return {
        data: [],
        error: error
      };
    }
  })();

  return cacheEntry.promise.then(navCloneReservationsResult);
}

window.getRentuloReservationsData = navGetReservationsData;
window.invalidateRentuloReservationsData = navInvalidateReservationsData;

window.refreshRentuloNotificationBadge = async function () {
  const activePage = document.body.dataset.navigationPage || "";
  if (!activePage) {
    return;
  }

  // The caller expects a current count after a payment or status change.
  navInvalidateReservationsData();
  await navLoadNotificationCountFromSupabase();
};

function navCloseProfileMenu() {
  const button = document.getElementById("sharedProfileButton");
  const menu = document.getElementById("sharedProfileMenu");

  if (!button || !menu) {
    return;
  }

  menu.hidden = true;
  button.setAttribute("aria-expanded", "false");
}

function navCloseLanguageMenu() {
  const button = document.getElementById("sharedLanguageButton");
  const menu = document.getElementById("sharedLanguageMenu");

  if (!button || !menu) {
    return;
  }

  menu.hidden = true;
  button.setAttribute("aria-expanded", "false");
}

function navBindGlobalDropdownDismissal() {
  if (navGlobalDropdownDismissalBound) {
    return;
  }

  document.addEventListener("click", function () {
    navCloseProfileMenu();
    navCloseLanguageMenu();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") {
      return;
    }

    const profileButton = document.getElementById("sharedProfileButton");
    const profileMenu = document.getElementById("sharedProfileMenu");
    const languageButton = document.getElementById("sharedLanguageButton");
    const languageMenu = document.getElementById("sharedLanguageMenu");

    if (profileButton && profileMenu && !profileMenu.hidden) {
      navCloseProfileMenu();
      profileButton.focus();
      return;
    }

    if (languageButton && languageMenu && !languageMenu.hidden) {
      navCloseLanguageMenu();
      languageButton.focus();
    }
  });

  navGlobalDropdownDismissalBound = true;
}

function navGetAccountNotificationCounts() {
  const storedCounts = window.rentuloAccountNotificationCounts || {};
  const reservationsCount = Number(storedCounts.reservations);
  const offersCount = Number(storedCounts.offers);

  return {
    reservations: Number.isFinite(reservationsCount) && reservationsCount > 0
      ? Math.floor(reservationsCount)
      : 0,
    offers: Number.isFinite(offersCount) && offersCount > 0
      ? Math.floor(offersCount)
      : 0
  };
}

function navNotificationBadge(count, className = "nav-menu-notification-badge") {
  if (!(count > 0)) {
    return "";
  }

  const label = count > 99 ? "99+" : String(count);
  return `<span class="${className}" aria-hidden="true">${label}</span>`;
}

function navProfileNotificationLabel(count) {
  return navProfileText("open") + (count > 0 ? `, ${count} ${navProfileText("notifications")}` : "");
}

function navRefreshNotificationView() {
  if (!navGetCurrentUser()) return;

  const counts = navGetAccountNotificationCounts();
  const total = counts.reservations + counts.offers;
  const targets = [
    ["#sharedProfileButton, .shared-mobile-menu-button.is-profile-trigger", total, "nav-notification-badge"],
    ['.nav-profile-menu a[href="moje-rezervace.html"]', counts.reservations, "nav-menu-notification-badge"],
    ['.nav-profile-menu a[href="moje-nabidky.html"]', counts.offers, "nav-menu-notification-badge"]
  ];

  for (const [selector, count, className] of targets) {
    document.querySelectorAll(selector).forEach(function (element) {
      const badge = element.querySelector("." + className);
      if (count === 0) {
        if (badge) badge.remove();
      } else if (!badge) {
        element.insertAdjacentHTML("beforeend", navNotificationBadge(count, className));
      } else {
        const label = count > 99 ? "99+" : String(count);
        if (badge.textContent !== label) badge.textContent = label;
      }

      if (className === "nav-notification-badge") {
        const label = navProfileNotificationLabel(count);
        if (element.getAttribute("aria-label") !== label) element.setAttribute("aria-label", label);
      }
    });
  }
}

function navProfileControl(notificationCount) {
  const badge = navNotificationBadge(notificationCount, "nav-notification-badge");

  const summary = navEnsureProfileSummary(navGetCurrentUser());
  const profileName = navEscapeHtml(summary.name);
  const profileEmail = navEscapeHtml(summary.email);
  const profileRating = navEscapeHtml(navFormatProfileRating(summary));
  const profileInitials = navGetProfileInitials(summary.name);
  const escapedProfileInitials = navEscapeHtml(profileInitials);
  const initialsClass = profileInitials.length > 2 ? " is-three-characters" : "";
  const accountNotificationCounts = navGetAccountNotificationCounts();

  return `
    <div class="nav-profile-control">
      <button
        type="button"
        id="sharedProfileButton"
        class="nav-profile-button"
        aria-label="${navProfileNotificationLabel(notificationCount)}"
        aria-haspopup="true"
        aria-expanded="false"
        aria-controls="sharedProfileMenu"
      >
        <span
          class="nav-profile-button-initials${initialsClass}"
          id="sharedProfileButtonInitials"
          aria-hidden="true"
        >${escapedProfileInitials}</span>
        <span class="nav-profile-mobile-label">${profileName}</span>
        <span class="nav-profile-chevron" aria-hidden="true">⌄</span>
        ${badge}
      </button>

      <div id="sharedProfileMenu" class="nav-profile-menu" role="menu" hidden>
        <div class="nav-profile-summary">
          <div class="nav-profile-summary-avatar" id="sharedProfileAvatar" aria-hidden="true">${escapedProfileInitials}</div>
          <div class="nav-profile-summary-copy">
            <strong id="sharedProfileName">${profileName}</strong>
            <span id="sharedProfileEmail">${profileEmail}</span>
            <small id="sharedProfileRating">${profileRating}</small>
          </div>
        </div>
        <a href="vysledky.html" role="menuitem">${navEscapeHtml(navTranslate("nav.browse", "Prohlédnout nabídky"))}</a>
        <a href="moje-rezervace.html" role="menuitem">
          <span>${navProfileText("reservations")}</span>
          ${navNotificationBadge(accountNotificationCounts.reservations)}
        </a>
        <a href="moje-nabidky.html" role="menuitem">
          <span>${navProfileText("offers")}</span>
          ${navNotificationBadge(accountNotificationCounts.offers)}
        </a>
        <a href="historie.html" role="menuitem">${navProfileText("history")}</a>
        <a href="nastaveni.html" role="menuitem">${navProfileText("settings")}</a>
        <a href="kontakt.html" role="menuitem">${navProfileText("contact")}</a>
        <div class="nav-profile-menu-divider" aria-hidden="true"></div>
        <button type="button" id="sharedLogoutBtn" class="nav-profile-menu-logout" role="menuitem">${navProfileText("logout")}</button>
      </div>
    </div>
  `;
}

function navPinIcon() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9 2 2-9 9M16 7l2 2"/></svg>`;
}

function navPinLink() {
  const label = navEscapeHtml(navProfileText("pin"));
  return `<button class="nav-pin-shortcut" type="button" data-home-pin-open="true" title="${label}">${navPinIcon()}<span>${label}</span></button>`;
}

function navEnsureMobilePinShortcut(nav) {
  const header = nav.closest(".header, .header-inner");
  if (!header) return;
  const menu = header.querySelector(".shared-mobile-menu-button");
  let link = header.querySelector(".nav-mobile-pin-shortcut");
  if (!navGetCurrentUser() || !menu || document.body.dataset.navigationPage !== "uvod") {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement("button");
    link.type = "button";
    link.className = "nav-mobile-pin-shortcut";
    link.dataset.homePinOpen = "true";
    header.insertBefore(link, menu);
  }
  link.setAttribute("aria-label", navProfileText("pin"));
  link.innerHTML = navPinIcon() + "<span>PIN</span>";
}

function navMobileProfileSummary() {
  const summary = navEnsureProfileSummary(navGetCurrentUser());
  const initials = navGetProfileInitials(summary.name);

  return `
    <div class="nav-mobile-profile-summary">
      <div class="nav-profile-summary">
        <div class="nav-profile-summary-avatar" id="sharedMobileProfileAvatar" aria-hidden="true">${navEscapeHtml(initials)}</div>
        <div class="nav-profile-summary-copy">
          <strong id="sharedMobileProfileName">${navEscapeHtml(summary.name)}</strong>
          <span id="sharedMobileProfileEmail">${navEscapeHtml(summary.email)}</span>
          <small id="sharedMobileProfileRating">${navEscapeHtml(navFormatProfileRating(summary))}</small>
        </div>
      </div>
    </div>
  `;
}

function navMobileAccountMenu() {
  const accountNotificationCounts = navGetAccountNotificationCounts();

  return `
    <div class="nav-profile-menu nav-mobile-account-menu">
      <a href="vysledky.html">${navEscapeHtml(navTranslate("nav.browse", "Prohlédnout nabídky"))}</a>
      <a href="moje-rezervace.html">
        <span>${navProfileText("reservations")}</span>
        ${navNotificationBadge(accountNotificationCounts.reservations)}
      </a>
      <a href="moje-nabidky.html">
        <span>${navProfileText("offers")}</span>
        ${navNotificationBadge(accountNotificationCounts.offers)}
      </a>
      <a href="historie.html">${navProfileText("history")}</a>
      <a href="nastaveni.html">${navProfileText("settings")}</a>
      <a href="kontakt.html">${navProfileText("contact")}</a>
    </div>
  `;
}

function navMobileLogoutControl() {
  return `
    <div class="nav-profile-menu nav-mobile-logout-control">
      <div class="nav-profile-menu-divider" aria-hidden="true"></div>
      <button type="button" class="nav-profile-menu-logout" data-nav-logout="true">${navProfileText("logout")}</button>
    </div>
  `;
}

function renderSharedNavigation(activePage) {
  if (!navAuthResolved || !navInitialRenderReady) return;

  renderSharedBranding();
  navEnsureLanguageStyles();
  navBindGlobalDropdownDismissal();

  const nav = document.getElementById("mainNav") || document.querySelector(".nav");
  if (!nav) {
    return;
  }

  navInjectStyles();

  const currentUser = navGetCurrentUser();
  nav.classList.toggle("is-user-navigation", Boolean(currentUser));

  const storedNotificationCount = Number(window.rentuloAccountNotificationCount);
  const notificationCount = Number.isFinite(storedNotificationCount) ? storedNotificationCount : 0;

  const isHowActive = activePage === "jak-to-funguje" ? "active-link" : "";
  const isLoginActive = activePage === "prihlaseni" ? "active-link" : "";
  const isRegisterActive = activePage === "registrace" ? "active-link" : "";

  const howItWorksText = navTranslate("nav.howItWorks", "Jak to funguje");
  const loginText = navTranslate("nav.login", "Přihlásit se");
  const registerText = navTranslate("nav.register", "Registrovat se");

  // On offer detail, the header login must preserve the same offer and dates
  // as the booking sidebar. The login page validates the returnTo allowlist.
  const detailReturnTo = activePage === "detail" && typeof getOfferLoginReturnTo === "function"
    ? getOfferLoginReturnTo()
    : "";
  const loginHref = typeof detailReturnTo === "string" && detailReturnTo.startsWith("detail.html?id=")
    ? "prihlaseni.html?returnTo=" + encodeURIComponent(detailReturnTo)
    : "prihlaseni.html";

  if (currentUser) {
    nav.innerHTML = `
      ${navMobileProfileSummary()}
      <a href="jak-to-funguje.html" class="${isHowActive}">${howItWorksText}</a>
      ${activePage === "uvod" ? navPinLink() : ""}
      ${navProfileControl(notificationCount)}
      ${navMobileAccountMenu()}
      ${navLanguageControl()}
      ${navMobileLogoutControl()}
    `;
  } else {
    nav.innerHTML = `
      <a href="jak-to-funguje.html" class="${isHowActive}">${howItWorksText}</a>
      <a href="${loginHref}" class="${isLoginActive}">${loginText}</a>
      <a href="registrace.html" class="btn-register ${isRegisterActive}">${registerText}</a>
      ${navLanguageControl()}
    `;
  }

  navSetupSharedMobileNavigation(nav);
  navEnsureMobilePinShortcut(nav);

  const profileButton = document.getElementById("sharedProfileButton");
  const profileMenu = document.getElementById("sharedProfileMenu");

  if (profileButton && profileMenu) {
    profileButton.addEventListener("click", function (event) {
      event.stopPropagation();
      const willOpen = profileMenu.hidden;
      navCloseLanguageMenu();
      profileMenu.hidden = !willOpen;
      profileButton.setAttribute("aria-expanded", String(willOpen));
    });

    profileMenu.addEventListener("click", function (event) {
      event.stopPropagation();
    });
  }

  const logoutButtons = document.querySelectorAll('#sharedLogoutBtn, [data-nav-logout="true"]');
  logoutButtons.forEach(function (logoutButton) {
    logoutButton.addEventListener("click", function (event) {
      event.preventDefault();
      void navLogoutUser();
    });
  });

  const languageButton = document.getElementById("sharedLanguageButton");
  const languageMenu = document.getElementById("sharedLanguageMenu");

  if (languageButton && languageMenu) {
    languageButton.addEventListener("click", function (event) {
      event.stopPropagation();
      const willOpen = languageMenu.hidden;
      navCloseProfileMenu();
      languageMenu.hidden = !willOpen;
      languageButton.setAttribute("aria-expanded", String(willOpen));
    });

    languageMenu.addEventListener("click", function (event) {
      event.stopPropagation();
      const option = event.target.closest("[data-language]");
      if (!option) {
        return;
      }

      const language = option.dataset.language;
      navCloseLanguageMenu();

      if (typeof window.setRentuloLanguage === "function") {
        window.setRentuloLanguage(language);
      } else {
        try {
          localStorage.setItem("rentuloLanguage", language);
        } catch (error) {
          // Continue without persistence when browser storage is unavailable.
        }
        window.location.reload();
      }

      navSavePreferredLanguage(language);
    });
  }
}

function navGetSameOriginReferrerUrl() {
  if (!document.referrer) {
    return null;
  }

  try {
    const referrerUrl = new URL(document.referrer, window.location.href);
    const currentUrl = new URL(window.location.href);

    if (referrerUrl.origin !== currentUrl.origin || referrerUrl.href === currentUrl.href) {
      return null;
    }

    return referrerUrl.href;
  } catch (error) {
    return null;
  }
}

function navRememberContextBackUrl() {
  if (!window.history || typeof window.history.replaceState !== "function") {
    return;
  }

  const referrerUrl = navGetSameOriginReferrerUrl();
  const existingState = window.history.state && typeof window.history.state === "object"
    ? window.history.state
    : {};

  if (existingState.rentuloBackUrl || !referrerUrl) {
    return;
  }

  try {
    window.history.replaceState(
      Object.assign({}, existingState, { rentuloBackUrl: referrerUrl }),
      document.title,
      window.location.href
    );
  } catch (error) {
    // The normal href fallback remains available if History state cannot be updated.
  }
}

function navCanUseContextBack() {
  const stateBackUrl = window.history && window.history.state && typeof window.history.state === "object"
    ? window.history.state.rentuloBackUrl
    : "";
  const backUrl = stateBackUrl || navGetSameOriginReferrerUrl();

  return Boolean(backUrl && window.history && window.history.length > 1);
}

function navSetupContextBackLinks() {
  navRememberContextBackUrl();

  document.querySelectorAll('a[data-rentulo-back="true"]').forEach(function (link) {
    if (link.dataset.rentuloBackReady === "true") {
      return;
    }

    link.dataset.rentuloBackReady = "true";
    link.addEventListener("click", function (event) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      if (!navCanUseContextBack()) {
        return;
      }

      event.preventDefault();
      window.history.back();
    });
  });
}

function navShouldLoadAccountData(page) {
  return ![
    "prihlaseni",
    "registrace",
    "ucet-vytvoren"
  ].includes(page);
}

const navCreditPublicPages = new Set([
  "uvod",
  "vysledky",
  "detail",
  "jak-to-funguje",
  "kontakt",
  "registrace",
  "prihlaseni",
  "obchodni-podminky",
  "ochrana-osobnich-udaju"
]);

function navRenderCreditFooter(page) {
  if (!navCreditPublicPages.has(page)) {
    return;
  }

  let footer = document.getElementById("rentuloCreditFooter");
  if (!footer) {
    footer = document.createElement("footer");
    footer.id = "rentuloCreditFooter";
    footer.className = "rentulo-credit-footer";
    footer.innerHTML = `
      <div class="rentulo-credit-footer-inner">
        <nav class="rentulo-credit-footer-links" aria-label="D\u016fle\u017eit\u00e9 odkazy">
          <a href="kontakt.html" data-i18n="contact.eyebrow">Kontakt</a>
          <a href="kontakt.html#nahlaseni-obsahu" data-i18n="footer.reportIllegal">Nahl\u00e1sit nez\u00e1konn\u00fd obsah</a>
          <a href="obchodni-podminky.html" data-i18n="contact.termsLink">Obchodn\u00ed podm\u00ednky</a>
          <a href="ochrana-osobnich-udaju.html" data-i18n="contact.privacyLink">Ochrana osobn\u00edch \u00fadaj\u016f</a>
        </nav>
        <div class="rentulo-credit-footer-meta">
          <span class="rentulo-credit-footer-copyright">\u00a9 2026 Rentulo</span>
          <span class="rentulo-credit-footer-operator"><span data-i18n="footer.operatorLabel">Provozovatel:</span> <a href="https://ebbi.sk" target="_blank" rel="noopener noreferrer">EBBI s. r. o.</a></span>
        </div>
      </div>
    `;
    document.body.appendChild(footer);
  }

  footer.querySelectorAll("[data-i18n]").forEach(function (element) {
    element.textContent = navTranslate(element.dataset.i18n, element.textContent);
  });

  const footerLinks = footer.querySelector(".rentulo-credit-footer-links");
  if (footerLinks) {
    footerLinks.setAttribute("aria-label", navTranslate("footer.linksLabel", "D\u016fle\u017eit\u00e9 odkazy"));
  }
}

function navGetAuthStateRefreshPlan(event, previousUserId, nextUserId) {
  const userChanged = previousUserId !== nextUserId;
  const profileUpdated = event === "USER_UPDATED";

  return {
    userChanged: userChanged,
    refreshProfile: userChanged || profileUpdated,
    refreshNotifications: userChanged
  };
}

// Enabled for the coordinated Terms 1.1 release in both configured environments.
async function navRefreshTermsAcceptance(page) {
  if (typeof RENTULO_DEPLOY_TARGET === "undefined" || !["test", "prod"].includes(RENTULO_DEPLOY_TARGET)) return;
  if (!navVerifiedUser && !window.rentuloTermsAcceptance) return;
  try {
    if (!window.rentuloTermsAcceptance) {
      if (!navTermsAcceptanceModulePromise) {
        navTermsAcceptanceModulePromise = new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "js/terms-acceptance.js";
          script.onload = resolve;
          script.onerror = () => { script.remove(); reject(new Error("Terms UI unavailable")); };
          document.head.appendChild(script);
        });
      }
      await navTermsAcceptanceModulePromise;
    }
    await window.rentuloTermsAcceptance.refresh({
      client: navGetSupabaseClient(), user: navVerifiedUser, page,
      getLanguage: navGetLanguage, getCurrentUser: navGetCurrentUser
    });
  } catch (error) {
    navTermsAcceptanceModulePromise = null;
    console.warn("Stav přijetí obchodních podmínek se nepodařilo načíst.", error);
  }
}

async function initializeSharedNavigation() {
  const page = document.body.dataset.navigationPage;

  if (!page) {
    return;
  }

  navEnableFocusInputTracking();
  document.body.setAttribute("data-auth-verifying", "");
  navInitialStatusTimer = window.setTimeout(function () {
    if (!navInitialRenderReady && !navAuthUnavailable) navShowInitialStatus("loading");
  }, 1000);
  // Protected pages reuse the same verified-user promise through the existing
  // guard. A rejected guest stays hidden while the guard redirects to login.
  if (document.body.dataset.authRequired === "true") {
    if (!window.rentuloAuthGuard || !await window.rentuloAuthGuard.requireUser()) return;
  } else {
    await navGetVerifiedUser();
  }
  if (!navIsAuthReady()) return;
  const shouldLoadAccountData = navShouldLoadAccountData(page);
  let initialAuthChanged = false;

  const supabaseClient = navGetSupabaseClient();

  if (
    !navAuthListenerRegistered &&
    supabaseClient &&
    supabaseClient.auth &&
    typeof supabaseClient.auth.onAuthStateChange === "function"
  ) {
    navAuthListenerRegistered = true;
    supabaseClient.auth.onAuthStateChange(function (event, session) {
      // INITIAL_SESSION is loaded from storage. It must not replace the result
      // of the getUser() verification that has already completed above.
      if (event === "INITIAL_SESSION") return;

      const previousUserId = navVerifiedUser && navVerifiedUser.id
        ? String(navVerifiedUser.id)
        : "";
      const nextUser = session && session.user ? session.user : null;
      const nextUserId = nextUser && nextUser.id ? String(nextUser.id) : "";
      const refreshPlan = navGetAuthStateRefreshPlan(event, previousUserId, nextUserId);

      navVerifiedUser = nextUser;
      navAuthPromise = Promise.resolve(navVerifiedUser);

      if (refreshPlan.userChanged) {
        if (window.rentuloAuthGuard && typeof window.rentuloAuthGuard.invalidate === "function") {
          window.rentuloAuthGuard.invalidate();
        }
        if (window.rentuloTermsAcceptance) {
          window.rentuloTermsAcceptance.forgetDismissal(previousUserId);
          window.rentuloTermsAcceptance.reset();
        }
        navInvalidateReservationsData();
        navNotificationLoadSeq += 1;
        window.rentuloAccountNotificationCount = 0;
        window.rentuloAccountNotificationCounts = {
          reservations: 0,
          offers: 0
        };

        // Account pages and detail retain user-specific forms/data. Hide those
        // immediately and reinitialize on a real identity change, including one
        // from another tab. The same-user token path never enters this block.
        // Login/registration (including recovery, whose page is "prihlaseni")
        // own their redirects and must not lose their destination or reset token.
        if (!["prihlaseni", "registrace", "ucet-vytvoren"].includes(page)) {
          const wasVisible = navInitialRenderReady;
          initialAuthChanged = true;
          navInitialRenderReady = false;
          navAuthResolved = false;
          document.body.setAttribute("data-auth-pending", "");
          document.body.setAttribute("data-auth-verifying", "");
          navClearInitialStatus();
          navShowInitialStatus("loading");
          if (wasVisible && !nextUser) {
            // The explicit header logout already owns its Home redirect.
            if (!navLogoutPending) window.location.replace("index.html");
          }
          else window.location.reload();
          return;
        }
        // Do not call Supabase RPC inside its auth callback.
        window.setTimeout(() => { void navRefreshTermsAcceptance(page); }, 0);
      }

      if (!navInitialRenderReady) return;

      if (refreshPlan.refreshProfile) {
        navProfileSummary = null;
      }

      if (!refreshPlan.refreshProfile && !refreshPlan.refreshNotifications) {
        return;
      }

      renderSharedNavigation(page);

      if (navVerifiedUser && shouldLoadAccountData) {
        if (refreshPlan.refreshProfile) {
          void navLoadProfileSummary(navVerifiedUser);
        }

        if (refreshPlan.refreshNotifications) {
          void navLoadNotificationCountFromSupabase();
        }
      }
    });
  }

  // The split language runtime resolves only after its initial dictionary
  // and translations are ready (or a bounded fallback has been selected).
  // Keep the existing visibility gate until both prerequisites have settled.
  await window.rentuloInitialLanguageReady;
  if (initialAuthChanged) return;

  // Results and offer detail have a public server preview, but their final
  // view depends on live data, the chosen language and (for detail) the role.
  // Reuse the same visibility gate rather than reveal that temporary view.
  // A slow request may show a translated loading state after a short wait;
  // it must never leave the entire page blank indefinitely.
  const initialPage = window.rentuloInitialPage;
  if (initialPage) {
    let loadingTimer;
    try {
      await Promise.race([
        initialPage.ready,
        new Promise(resolve => {
          loadingTimer = window.setTimeout(() => {
            try {
              initialPage.showLoading();
            } finally {
              resolve();
            }
          }, 2000);
        })
      ]);
    } finally {
      window.clearTimeout(loadingTimer);
    }
  }
  if (initialAuthChanged) return;
  navRenderCreditFooter(page);
  navSetupContextBackLinks();
  navClearInitialStatus();
  document.body.removeAttribute("data-auth-verifying");
  navInitialRenderReady = true;
  renderSharedNavigation(page);
  document.body.removeAttribute("data-auth-pending");
  void navRefreshTermsAcceptance(page);

  if (navVerifiedUser && shouldLoadAccountData) {
    void navLoadProfileSummary(navVerifiedUser);
  }

  if (shouldLoadAccountData) {
    void navLoadNotificationCountFromSupabase();
  }
}

document.addEventListener("rentuloLanguageChanged", function () {
  const page = document.body.dataset.navigationPage;
  if (navInitialStatusMode) navShowInitialStatus(navInitialStatusMode);

  if (page && navInitialRenderReady) {
    renderSharedNavigation(page);
    navRenderCreditFooter(page);
  }
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeSharedNavigation);
} else {
  initializeSharedNavigation();
}
