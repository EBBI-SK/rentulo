// Generated deployment runtime: only the Czech fallback is embedded.
// Other Rentulo dictionaries are loaded on demand from same-origin scripts.
(function () {
  "use strict";

  const DEFAULT_LANGUAGE = "cs";
  const SUPPORTED_LANGUAGES = ["cs", "sk", "en", "de", "pl"];
  const translations = { cs: __RENTULO_CS_DICTIONARY__ };
  const pendingLoads = Object.create(null);
  const source = document.currentScript && document.currentScript.src;
  const scriptPrefix = typeof source === "string"
    ? source.replace(/i18n\.js(?:[?#].*)?$/, "")
    : "js/";
  let languageChangeNumber = 0;
  let contentReady = document.readyState !== "loading";
  let activeLanguage = DEFAULT_LANGUAGE;
  let languageRequestPending = false;
  let resolveInitialLanguage;
  window.rentuloInitialLanguageReady = new Promise(function (resolve) {
    resolveInitialLanguage = resolve;
  });
  const LANGUAGE_LOAD_TIMEOUT_MS = 8000;

  function normalizeLanguage(language) {
    return SUPPORTED_LANGUAGES.includes(language) ? language : DEFAULT_LANGUAGE;
  }

  function readStoredLanguage() {
    try {
      return normalizeLanguage(localStorage.getItem("rentuloLanguage"));
    } catch {
      return DEFAULT_LANGUAGE;
    }
  }

  function getRentuloLanguage() {
    return activeLanguage;
  }

  function translate(key, language) {
    const selected = normalizeLanguage(language || getRentuloLanguage());
    return (
      (translations[selected] && translations[selected][key]) ||
      translations[DEFAULT_LANGUAGE][key] ||
      key
    );
  }

  // Called exclusively by our same-origin, generated language payloads.
  window.rentuloRegisterTranslations = function (language, dictionary) {
    if (!SUPPORTED_LANGUAGES.includes(language) || language === DEFAULT_LANGUAGE ||
        !dictionary || typeof dictionary !== "object" || Array.isArray(dictionary)) {
      return;
    }
    translations[language] = dictionary;
  };

  function loadLanguage(language) {
    if (translations[language]) return Promise.resolve();
    if (pendingLoads[language]) return pendingLoads[language];

    pendingLoads[language] = new Promise(function (resolve, reject) {
      const script = document.createElement("script");
      script.src = scriptPrefix + "i18n-" + language + ".js";
      script.async = true;
      // A stalled resource must not leave the entire page hidden forever.
      const timer = setTimeout(function () {
        fail("Rentulo translation dictionary timed out: ");
      }, LANGUAGE_LOAD_TIMEOUT_MS);
      function fail(message) {
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        script.remove();
        reject(new Error(message + language));
      }
      script.onload = function () {
        if (!translations[language]) {
          fail("Missing Rentulo translation dictionary: ");
          return;
        }
        clearTimeout(timer);
        resolve();
      };
      script.onerror = function () {
        fail("Cannot load Rentulo translation dictionary: ");
      };
      document.head.appendChild(script);
    }).catch(function (error) {
      delete pendingLoads[language]; // A future change may retry a failed request.
      throw error;
    });

    return pendingLoads[language];
  }

  function applyRentuloTranslations(language) {
    const selected = normalizeLanguage(language || getRentuloLanguage());
    document.documentElement.lang = translations[selected] ? selected : DEFAULT_LANGUAGE;

    const titleKey = document.body && document.body.dataset
      ? document.body.dataset.i18nDocumentTitle
      : "";
    if (titleKey) document.title = translate(titleKey, selected);

    document.querySelectorAll("[data-i18n]").forEach(function (element) {
      element.textContent = translate(element.dataset.i18n, selected);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (element) {
      element.setAttribute("placeholder", translate(element.dataset.i18nPlaceholder, selected));
    });
  }

  function announceLanguage(language) {
    document.dispatchEvent(new CustomEvent("rentuloLanguageChanged", {
      detail: { language: language }
    }));
  }

  function finishInitialLanguage() {
    if (contentReady && !languageRequestPending && resolveInitialLanguage) {
      resolveInitialLanguage();
      resolveInitialLanguage = null;
    }
  }

  function requestLanguage(selected) {
    const currentChange = ++languageChangeNumber;
    languageRequestPending = true;

    function finish() {
      if (currentChange !== languageChangeNumber) return; // A newer choice won.
      const changed = activeLanguage !== selected;
      activeLanguage = selected;
      languageRequestPending = false;
      if (contentReady && changed) {
        applyRentuloTranslations(selected);
        announceLanguage(selected);
      }
      finishInitialLanguage();
    }

    if (translations[selected]) finish();
    else void loadLanguage(selected).then(finish).catch(function (error) {
      if (currentChange !== languageChangeNumber) return;
      languageRequestPending = false;
      // Keep the available language coherent, but retain the saved choice so
      // a subsequent visit or explicit selection can retry the failed load.
      console.warn("Rentulo: language change was not applied.", error);
      finishInitialLanguage();
    });
  }

  function setRentuloLanguage(language) {
    const selected = normalizeLanguage(language);
    // Persist the choice immediately; the active language changes only once
    // its dictionary is available. Re-selecting it does not rebuild the UI.
    try {
      localStorage.setItem("rentuloLanguage", selected);
    } catch {
      // Continue without persistence when storage is unavailable.
    }
    requestLanguage(selected);
  }

  window.getRentuloLanguage = getRentuloLanguage;
  window.setRentuloLanguage = setRentuloLanguage;
  window.applyRentuloTranslations = applyRentuloTranslations;
  window.rentuloTranslate = translate;

  function initializeLanguage() {
    contentReady = true;
    applyRentuloTranslations();
    finishInitialLanguage();
  }

  // Start loading as soon as the runtime executes, in parallel with parsing
  // the rest of the page and the existing authentication verification.
  if (!contentReady) {
    document.addEventListener("DOMContentLoaded", initializeLanguage);
  }
  requestLanguage(readStoredLanguage());
  if (contentReady) initializeLanguage();
})();
