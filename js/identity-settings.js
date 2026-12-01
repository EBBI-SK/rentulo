(function () {
  // The Sandbox UI must never be shown on a live or preview deployment.
  if (typeof RENTULO_DEPLOY_TARGET === "undefined" || RENTULO_DEPLOY_TARGET !== "test" ||
      !["rentulo.eu", "www.rentulo.eu"].includes(window.location.hostname) ||
      typeof SUPABASE_URL === "undefined" || SUPABASE_URL.replace(/\/+$/, "") !== "https://vspposovhdgvbeukoivh.supabase.co") return;

  const COPY = {
    cs: {
      title: "Ověření totožnosti",
      description: "Pro nabízení a půjčování věcí je potřeba jednorázově ověřit vaši totožnost a plnoletost.",
      testNote: "Testovací režim: používejte pouze ukázkové údaje. Skutečné doklady a selfie zatím neposílejte.",
      statusLabel: "Stav", loading: "Načítám stav…", not_started: "Neověřeno", unfinished: "Nedokončeno", review: "Probíhá kontrola", verified: "Ověřeno", failed: "Ověření neúspěšné", error: "Stav není dostupný",
      start: "Ověřit totožnost", resume: "Pokračovat v ověření", retry: "Zkusit znovu", reload: "Načíst stav znovu", opening: "Otevírám Didit…",
      reviewNote: "Výsledek zatím není potvrzený. Stav se aktualizuje automaticky.",
      failedNote: "Ověření nebylo úspěšně dokončeno. Můžete jej zkusit znovu.",
      nameNote: "Jméno v osobních údajích se neshoduje s ověřeným dokladem. Zkontrolujte své údaje a zkuste ověření znovu.",
      stripeNote: "Stripe ověřuje údaje potřebné pro výplaty. Didit samostatně ověřuje totožnost a plnoletost pro nabízení i půjčování věcí. Proto je toto ověření potřeba i při nastavených výplatách.",
      loadError: "Stav ověření se nepodařilo načíst. Zkuste to prosím znovu.", openError: "Ověření se nepodařilo otevřít. Zkuste to prosím znovu."
    },
    sk: {
      title: "Overenie totožnosti",
      description: "Na ponúkanie a požičiavanie vecí je potrebné jednorazovo overiť vašu totožnosť a plnoletosť.",
      testNote: "Testovací režim: používajte iba ukážkové údaje. Skutočné doklady a selfie zatiaľ neposielajte.",
      statusLabel: "Stav", loading: "Načítavam stav…", not_started: "Neoverené", unfinished: "Nedokončené", review: "Prebieha kontrola", verified: "Overené", failed: "Overenie neúspešné", error: "Stav nie je dostupný",
      start: "Overiť totožnosť", resume: "Pokračovať v overení", retry: "Skúsiť znova", reload: "Načítať stav znova", opening: "Otváram Didit…",
      reviewNote: "Výsledok zatiaľ nie je potvrdený. Stav sa aktualizuje automaticky.",
      failedNote: "Overenie nebolo úspešne dokončené. Môžete ho skúsiť znova.",
      nameNote: "Meno v osobných údajoch sa nezhoduje s overeným dokladom. Skontrolujte svoje údaje a skúste overenie znova.",
      stripeNote: "Stripe overuje údaje potrebné na výplaty. Didit samostatne overuje totožnosť a plnoletosť na ponúkanie aj požičiavanie vecí. Preto je toto overenie potrebné aj pri nastavených výplatách.",
      loadError: "Stav overenia sa nepodarilo načítať. Skúste to znova.", openError: "Overenie sa nepodarilo otvoriť. Skúste to znova."
    },
    en: {
      title: "Identity verification",
      description: "To list and rent items, you need to verify your identity and confirm that you are at least 18 once.",
      testNote: "Test mode: use sample data only. Do not submit real identity documents or selfies yet.",
      statusLabel: "Status", loading: "Loading status…", not_started: "Not verified", unfinished: "Incomplete", review: "Under review", verified: "Verified", failed: "Verification unsuccessful", error: "Status unavailable",
      start: "Verify identity", resume: "Continue verification", retry: "Try again", reload: "Reload status", opening: "Opening Didit…",
      reviewNote: "The result has not been confirmed yet. The status updates automatically.",
      failedNote: "Verification was not completed successfully. You can try again.",
      nameNote: "The name in your personal details does not match the verified document. Check your details and try verification again.",
      stripeNote: "Stripe checks the information required for payouts. Didit separately verifies your identity and age for listing and renting items. This verification is therefore required even when payouts are set up.",
      loadError: "The verification status could not be loaded. Please try again.", openError: "Verification could not be opened. Please try again."
    },
    de: {
      title: "Identitätsprüfung",
      description: "Um Gegenstände anzubieten und zu mieten, müssen Sie einmalig Ihre Identität und Volljährigkeit bestätigen.",
      testNote: "Testmodus: Verwenden Sie nur Beispieldaten. Senden Sie noch keine echten Ausweisdokumente oder Selfies.",
      statusLabel: "Status", loading: "Status wird geladen…", not_started: "Nicht verifiziert", unfinished: "Nicht abgeschlossen", review: "Prüfung läuft", verified: "Verifiziert", failed: "Prüfung nicht erfolgreich", error: "Status nicht verfügbar",
      start: "Identität verifizieren", resume: "Prüfung fortsetzen", retry: "Erneut versuchen", reload: "Status erneut laden", opening: "Didit wird geöffnet…",
      reviewNote: "Das Ergebnis ist noch nicht bestätigt. Der Status wird automatisch aktualisiert.",
      failedNote: "Die Prüfung wurde nicht erfolgreich abgeschlossen. Sie können es erneut versuchen.",
      nameNote: "Der Name in Ihren persönlichen Daten stimmt nicht mit dem geprüften Ausweis überein. Prüfen Sie Ihre Angaben und versuchen Sie es erneut.",
      stripeNote: "Stripe prüft die für Auszahlungen erforderlichen Angaben. Didit prüft Ihre Identität und Volljährigkeit für das Anbieten und Mieten von Gegenständen separat. Diese Prüfung ist daher auch bei eingerichteten Auszahlungen erforderlich.",
      loadError: "Der Prüfstatus konnte nicht geladen werden. Bitte versuchen Sie es erneut.", openError: "Die Prüfung konnte nicht geöffnet werden. Bitte versuchen Sie es erneut."
    },
    pl: {
      title: "Weryfikacja tożsamości",
      description: "Aby oferować i wypożyczać przedmioty, musisz jednorazowo potwierdzić swoją tożsamość i pełnoletność.",
      testNote: "Tryb testowy: używaj tylko przykładowych danych. Nie przesyłaj jeszcze prawdziwych dokumentów tożsamości ani selfie.",
      statusLabel: "Status", loading: "Wczytywanie statusu…", not_started: "Niezweryfikowano", unfinished: "Nieukończona", review: "Trwa weryfikacja", verified: "Zweryfikowano", failed: "Weryfikacja nieudana", error: "Status niedostępny",
      start: "Zweryfikuj tożsamość", resume: "Kontynuuj weryfikację", retry: "Spróbuj ponownie", reload: "Wczytaj status ponownie", opening: "Otwieranie Didit…",
      reviewNote: "Wynik nie został jeszcze potwierdzony. Status aktualizuje się automatycznie.",
      failedNote: "Weryfikacja nie została pomyślnie ukończona. Możesz spróbować ponownie.",
      nameNote: "Imię i nazwisko w danych osobowych nie zgadzają się ze zweryfikowanym dokumentem. Sprawdź dane i spróbuj ponownie.",
      stripeNote: "Stripe sprawdza dane potrzebne do wypłat. Didit osobno weryfikuje tożsamość i pełnoletność na potrzeby oferowania i wypożyczania przedmiotów. Ta weryfikacja jest więc konieczna również po skonfigurowaniu wypłat.",
      loadError: "Nie udało się wczytać statusu weryfikacji. Spróbuj ponownie.", openError: "Nie udało się otworzyć weryfikacji. Spróbuj ponownie."
    }
  };

  const states = ["not_started", "unfinished", "review", "verified", "failed"];
  const actions = { not_started: "start", unfinished: "resume", failed: "retry", error: "reload" };
  const colors = { loading: "loading", not_started: "restricted", unfinished: "onboarding", review: "onboarding", verified: "ready", failed: "restricted", error: "error" };
  let state = { status: "loading", payoutsReady: false };
  let busy = false;
  let opening = false;
  let queued = false;
  let timer;
  let returnChecks = 0;
  let messageKey = "";
  let returnContext = null;
  let returnTarget = "identity";
  let nextPayout = false;
  const el = (id) => document.getElementById(id);
  function copy() {
    const language = typeof window.getRentuloLanguage === "function" ? window.getRentuloLanguage() : "cs";
    return COPY[language] || COPY.cs;
  }
  function client() {
    return window.rentuloSupabase || (typeof rentuloSupabase !== "undefined" ? rentuloSupabase : null);
  }
  function text(id, value) { el(id).textContent = value; }
  function note(id, value) {
    const element = el(id);
    element.textContent = value;
    element.hidden = !value;
  }
  function render() {
    const t = copy();
    // During the short post-return window, wait for the signed webhook rather
    // than allowing another attempt based on a callback status or a stale read.
    const displayed = returnChecks > 0 && ["unfinished", "not_started"].includes(state.status) ? "review" : state.status;
    text("identitySettingsTitle", t.title);
    text("identitySettingsDescription", t.description);
    text("identitySettingsTestNote", t.testNote);
    text("identitySettingsStatusLabel", t.statusLabel);
    text("identitySettingsStatus", t[displayed]);
    el("identitySettingsStatus").dataset.status = colors[displayed];
    note("identitySettingsNote", displayed === "review" ? t.reviewNote : displayed === "failed" ? (state.reason === "name_mismatch" ? t.nameNote : t.failedNote) : "");
    note("identitySettingsStripeNote", state.payoutsReady && displayed !== "verified" ? t.stripeNote : "");
    const action = actions[displayed];
    el("identitySettingsAction").hidden = !action;
    const button = el("identitySettingsButton");
    button.disabled = busy || !action;
    button.classList.toggle("is-loading", opening);
    button.setAttribute("aria-busy", String(busy));
    text("identitySettingsButtonLabel", t[action] || t.start);
    text("identitySettingsButtonLoading", t.opening);
    note("identitySettingsMessage", messageKey ? t[messageKey] : "");
    el("identitySettingsMessage").classList.toggle("error", Boolean(messageKey));
    if (returnContext && window.rentuloIdentityGate) {
      const payoutStatus = el("connectSettingsStatus")?.dataset.status;
      const payoutsReady = payoutStatus === "ready" || (!payoutStatus || payoutStatus === "loading") && state.payoutsReady;
      nextPayout = returnContext.kind === "offer" && returnTarget === "identity" && state.status === "verified" && !payoutsReady;
      el("identitySettingsReturnLink").href = nextPayout ? "#connectSettingsSection" : returnContext.href;
      text("identitySettingsReturnLink", nextPayout ? window.rentuloIdentityGate.payoutLabel() : window.rentuloIdentityGate.returnLabel(returnContext.kind));
      el("identitySettingsReturn").hidden = false;
    }
  }
  function scheduleRefresh() {
    clearTimeout(timer);
    if (document.hidden) return;
    if (returnChecks > 0) timer = setTimeout(() => { returnChecks--; void refresh(); }, 2000);
    else if (state.status === "review") timer = setTimeout(() => { void refresh(); }, 30000);
  }
  async function refresh() {
    if (busy) { queued = true; return; }
    clearTimeout(timer);
    busy = true;
    messageKey = "";
    render();
    try {
      const supabase = client();
      if (!supabase) throw new Error("Unavailable");
      const { data, error } = await supabase.functions.invoke("create-didit-session", { body: { action: "status" } });
      if (error || !data || !states.includes(data.status) || typeof data.payoutsReady !== "boolean") throw new Error("Unavailable");
      state = { status: data.status, payoutsReady: data.payoutsReady, reason: data.reason === "name_mismatch" ? data.reason : undefined };
      if (!["unfinished", "not_started"].includes(state.status)) returnChecks = 0;
    } catch (_) {
      state = { status: "error", payoutsReady: false };
      messageKey = "loadError";
      returnChecks = 0;
    } finally {
      busy = false;
      render();
      if (queued) { queued = false; void refresh(); }
      else scheduleRefresh();
    }
  }
  function trustedUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url = new URL(value);
      if (url.origin === "https://verify.didit.me" && !url.username && !url.password && !url.hash &&
          /^\/(?:[a-z]{2}(?:-[a-zA-Z]{2})?\/)?session\/[^/]+\/?$/.test(url.pathname)) return url.href;
    } catch (_) { /* invalid link */ }
    return null;
  }
  async function handleAction() {
    if (busy) return;
    if (state.status === "error") { await refresh(); return; }
    if (returnChecks || !["not_started", "unfinished", "failed"].includes(state.status)) return;
    clearTimeout(timer);
    busy = true;
    opening = true;
    messageKey = "";
    render();
    try {
      const supabase = client();
      if (!supabase) throw new Error("Unavailable");
      const { data, error } = await supabase.functions.invoke("create-didit-session", { body: { action: "start" } });
      const url = !error && data && trustedUrl(data.url);
      if (!url || !["Not Started", "In Progress", "Awaiting User", "Resubmitted"].includes(data.status)) throw new Error("Unavailable");
      window.location.assign(url);
      return;
    } catch (_) {
      busy = false;
      opening = false;
      queued = false;
      await refresh();
      if (actions[state.status] && state.status !== "error") { messageKey = "openError"; render(); }
    }
  }
  function scrollToSectionWhenReady(section) {
    const content = el("settingsContent");
    if (!content) return;
    let observer;
    function scroll() {
      if (content.hidden) return;
      observer?.disconnect();
      // Settings stay hidden until the profile and language are loaded.
      // Align once after layout, not on subsequent status refreshes.
      if (section.hidden) return;
      window.requestAnimationFrame(() => {
        if (!content.hidden && !section.hidden && section.getClientRects().length) {
          section.scrollIntoView({ block: "start", behavior: "instant" });
        }
      });
    }
    if (content.hidden) {
      observer = new MutationObserver(scroll);
      observer.observe(content, { attributes: true, attributeFilter: ["hidden"] });
    }
    scroll();
  }
  function initialize() {
    const section = el("identitySettingsSection");
    if (!section) return;
    section.hidden = false;
    const url = new URL(window.location.href);
    const returningFromDidit = url.searchParams.get("didit") === "return" || url.searchParams.has("verificationSessionId");
    const returningFromStripe = ["return", "refresh"].includes(url.searchParams.get("connect"));
    const payouts = el("connectSettingsSection");
    const payoutNavigation = !returningFromDidit && (url.hash === "#connectSettingsSection" || returningFromStripe);
    if (payoutNavigation && payouts) {
      returnTarget = "payouts";
      payouts.append(el("identitySettingsReturn"));
      scrollToSectionWhenReady(payouts);
      if (returningFromStripe) {
        url.hash = "#connectSettingsSection";
        // Keep connect=return/refresh until the existing Stripe script has consumed it.
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      }
    } else if (url.hash === "#identitySettingsSection" || returningFromDidit) scrollToSectionWhenReady(section);
    if (window.rentuloIdentityGate && typeof getCurrentSupabaseUser === "function") {
      void (async () => {
        try {
          const user = await getCurrentSupabaseUser();
          if (!user) return;
          returnContext = window.rentuloIdentityGate.readReturn(user.id);
          if (returnContext) render();
        } catch (_) { /* status remains independently available */ }
      })();
      el("identitySettingsReturnLink").addEventListener("click", (event) => {
        if (nextPayout && payouts) {
          event.preventDefault();
          returnTarget = "payouts";
          payouts.append(el("identitySettingsReturn"));
          const nextUrl = new URL(window.location.href);
          nextUrl.hash = "#connectSettingsSection";
          window.history.replaceState(window.history.state, "", nextUrl.pathname + nextUrl.search + nextUrl.hash);
          render();
          scrollToSectionWhenReady(payouts);
        } else window.rentuloIdentityGate.clearReturn();
      });
      const payoutStatus = el("connectSettingsStatus");
      if (payoutStatus && typeof MutationObserver !== "undefined") {
        new MutationObserver(render).observe(payoutStatus, { attributes: true, attributeFilter: ["data-status"] });
      }
    }
    if (returningFromDidit) {
      // Parameters identify a navigation, never an identity result.
      returnChecks = 5;
      ["didit", "verificationSessionId", "status"].forEach((key) => url.searchParams.delete(key));
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    el("identitySettingsButton").addEventListener("click", () => { void handleAction(); });
    document.addEventListener("rentuloLanguageChanged", render);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clearTimeout(timer);
      else { void refresh(); }
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) { opening = false; busy = false; queued = false; void refresh(); }
    });
    // The existing profile save button marks completion through aria-busy.
    // Refresh the trusted status after a name change can invalidate verification.
    const profileButton = el("saveProfileButton");
    if (profileButton && typeof MutationObserver !== "undefined") {
      new MutationObserver(() => {
        if (profileButton.getAttribute("aria-busy") === "false") { void refresh(); }
      }).observe(profileButton, { attributes: true, attributeFilter: ["aria-busy"] });
    }
    void refresh();
  }
  document.addEventListener("DOMContentLoaded", initialize);
})();
