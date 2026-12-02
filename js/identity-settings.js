(function () {
  // The LIVE UI is restricted to the production project and hostnames.
  if (typeof RENTULO_DEPLOY_TARGET === "undefined" || RENTULO_DEPLOY_TARGET !== "prod" ||
      !["rentulo.com", "www.rentulo.com"].includes(window.location.hostname) ||
      typeof SUPABASE_URL === "undefined" || SUPABASE_URL.replace(/\/+$/, "") !== "https://tfvgxrdjrpicgtvovehl.supabase.co") return;

  const COPY = {
    cs: {
      consent: "Výslovně souhlasím, aby EBBI s. r. o. prostřednictvím Didit zpracovala biometrické údaje z mého selfie a dokladu (kontrola živosti a porovnání obličeje) pouze pro ověření totožnosti a plnoletosti. Relace se uchovává nejdéle jeden měsíc. Souhlas je dobrovolný; mohu zvolit ruční ověření bez automatické biometrie a souhlas zde kdykoli odvolat. Odvolání nemění zákonnost předchozího zpracování.",
      manual: "Požádat o ruční ověření",
      withdraw: "Odvolat biometrický souhlas",
      manualNote: "Žádost o ruční ověření jsme přijali. Domluvíme s vámi bezpečný postup e-mailem. Doklady ani selfie e-mailem neposílejte.",
      cleanupNote: "Vyřizujeme odstranění údajů z předchozího biometrického ověření. Do té doby nelze zahájit nové biometrické ověření; můžete požádat o ruční kontrolu.",
      privacyError: "Žádost se nepodařilo odeslat. Zkuste to znovu nebo kontaktujte policy@rentulo.com.",
      requestReceived: "Žádost přijata.",
      consentRequired: "Pro pokračování s Didit potvrďte samostatný souhlas nebo zvolte ruční ověření.",
      title: "Ověření totožnosti",
      description: "Pro nabízení a půjčování věcí je potřeba jednorázově ověřit vaši totožnost a plnoletost.",
      statusLabel: "Stav", loading: "Načítám stav…", not_started: "Neověřeno", unfinished: "Nedokončeno", review: "Probíhá kontrola", verified: "Ověřeno", failed: "Ověření neúspěšné", error: "Stav není dostupný",
      start: "Ověřit totožnost", resume: "Pokračovat v ověření", retry: "Zkusit znovu", reload: "Načíst stav znovu", opening: "Otevírám Didit…",
      reviewNote: "Výsledek zatím není potvrzený. Stav se aktualizuje automaticky.",
      failedNote: "Ověření nebylo úspěšně dokončeno. Můžete jej zkusit znovu.",
      nameNote: "Jméno v osobních údajích se neshoduje s ověřeným dokladem. Zkontrolujte své údaje a zkuste ověření znovu.",
      stripeNote: "Stripe ověřuje údaje potřebné pro výplaty. Ověření totožnosti a plnoletosti pro Rentulo je samostatnou podmínkou i při nastavených výplatách.",
      loadError: "Stav ověření se nepodařilo načíst. Zkuste to prosím znovu.", openError: "Ověření se nepodařilo otevřít. Zkuste to prosím znovu."
    },
    sk: {
      consent: "Výslovne súhlasím, aby EBBI s. r. o. prostredníctvom Didit spracovala biometrické údaje z mojej selfie a dokladu (kontrola živosti a porovnanie tváre) výlučne na overenie totožnosti a plnoletosti. Relácia sa uchováva najviac jeden mesiac. Súhlas je dobrovoľný; môžem zvoliť ručné overenie bez automatickej biometriky a súhlas tu kedykoľvek odvolať. Odvolanie nemení zákonnosť predchádzajúceho spracúvania.",
      manual: "Požiadať o ručné overenie",
      withdraw: "Odvolať biometrický súhlas",
      manualNote: "Žiadosť o ručné overenie sme prijali. Bezpečný postup s vami dohodneme e-mailom. Doklady ani selfie neposielajte e-mailom.",
      cleanupNote: "Vybavujeme odstránenie údajov z predchádzajúceho biometrického overenia. Dovtedy nemožno začať nové biometrické overenie; môžete požiadať o ručnú kontrolu.",
      privacyError: "Žiadosť sa nepodarilo odoslať. Skúste znova alebo kontaktujte policy@rentulo.com.",
      requestReceived: "Žiadosť prijatá.",
      consentRequired: "Na pokračovanie s Didit potvrďte samostatný súhlas alebo zvoľte ručné overenie.",
      title: "Overenie totožnosti",
      description: "Na ponúkanie a požičiavanie vecí je potrebné jednorazovo overiť vašu totožnosť a plnoletosť.",
      statusLabel: "Stav", loading: "Načítavam stav…", not_started: "Neoverené", unfinished: "Nedokončené", review: "Prebieha kontrola", verified: "Overené", failed: "Overenie neúspešné", error: "Stav nie je dostupný",
      start: "Overiť totožnosť", resume: "Pokračovať v overení", retry: "Skúsiť znova", reload: "Načítať stav znova", opening: "Otváram Didit…",
      reviewNote: "Výsledok zatiaľ nie je potvrdený. Stav sa aktualizuje automaticky.",
      failedNote: "Overenie nebolo úspešne dokončené. Môžete ho skúsiť znova.",
      nameNote: "Meno v osobných údajoch sa nezhoduje s overeným dokladom. Skontrolujte svoje údaje a skúste overenie znova.",
      stripeNote: "Stripe overuje údaje potrebné na výplaty. Overenie totožnosti a plnoletosti pre Rentulo je samostatnou podmienkou aj pri nastavených výplatách.",
      loadError: "Stav overenia sa nepodarilo načítať. Skúste to znova.", openError: "Overenie sa nepodarilo otvoriť. Skúste to znova."
    },
    en: {
      consent: "I explicitly consent to EBBI s. r. o. processing biometric data from my selfie and identity document through Didit (liveness and face comparison) solely to verify my identity and adulthood. The session is retained for no more than one month. Consent is voluntary; I may choose human verification without automated biometrics and withdraw consent here at any time. Withdrawal does not affect the lawfulness of earlier processing.",
      manual: "Request human verification",
      withdraw: "Withdraw biometric consent",
      manualNote: "Your request for human verification has been received. We will arrange a secure procedure with you by email. Do not send documents or selfies by email.",
      cleanupNote: "We are handling deletion of data from previous biometric verification. Until then, a new biometric verification cannot be started; you may request human verification.",
      privacyError: "The request could not be sent. Please try again or contact policy@rentulo.com.",
      requestReceived: "Request received.",
      consentRequired: "To continue with Didit, give separate consent or choose human verification.",
      title: "Identity verification",
      description: "To list and rent items, you need to verify your identity and confirm that you are at least 18 once.",
      statusLabel: "Status", loading: "Loading status…", not_started: "Not verified", unfinished: "Incomplete", review: "Under review", verified: "Verified", failed: "Verification unsuccessful", error: "Status unavailable",
      start: "Verify identity", resume: "Continue verification", retry: "Try again", reload: "Reload status", opening: "Opening Didit…",
      reviewNote: "The result has not been confirmed yet. The status updates automatically.",
      failedNote: "Verification was not completed successfully. You can try again.",
      nameNote: "The name in your personal details does not match the verified document. Check your details and try verification again.",
      stripeNote: "Stripe checks the information required for payouts. Rentulo identity and adulthood verification is a separate requirement even when payouts are set up.",
      loadError: "The verification status could not be loaded. Please try again.", openError: "Verification could not be opened. Please try again."
    },
    de: {
      consent: "Ich willige ausdrücklich ein, dass EBBI s. r. o. über Didit biometrische Daten aus meinem Selfie und Ausweis (Lebenderkennung und Gesichtsvergleich) ausschließlich zur Prüfung meiner Identität und Volljährigkeit verarbeitet. Die Sitzung wird höchstens einen Monat gespeichert. Die Einwilligung ist freiwillig; ich kann eine manuelle Prüfung ohne automatisierte Biometrie wählen und die Einwilligung hier jederzeit widerrufen. Der Widerruf berührt nicht die Rechtmäßigkeit der vorherigen Verarbeitung.",
      manual: "Manuelle Prüfung beantragen",
      withdraw: "Biometrische Einwilligung widerrufen",
      manualNote: "Ihr Antrag auf manuelle Prüfung ist eingegangen. Wir vereinbaren per E-Mail ein sicheres Verfahren. Senden Sie keine Ausweise oder Selfies per E-Mail.",
      cleanupNote: "Wir bearbeiten die Löschung der Daten aus einer früheren biometrischen Prüfung. Bis dahin kann keine neue biometrische Prüfung gestartet werden; eine manuelle Prüfung bleibt möglich.",
      privacyError: "Der Antrag konnte nicht gesendet werden. Bitte versuchen Sie es erneut oder wenden Sie sich an policy@rentulo.com.",
      requestReceived: "Antrag eingegangen.",
      consentRequired: "Um mit Didit fortzufahren, erteilen Sie die gesonderte Einwilligung oder wählen Sie die manuelle Prüfung.",
      title: "Identitätsprüfung",
      description: "Um Gegenstände anzubieten und zu mieten, müssen Sie einmalig Ihre Identität und Volljährigkeit bestätigen.",
      statusLabel: "Status", loading: "Status wird geladen…", not_started: "Nicht verifiziert", unfinished: "Nicht abgeschlossen", review: "Prüfung läuft", verified: "Verifiziert", failed: "Prüfung nicht erfolgreich", error: "Status nicht verfügbar",
      start: "Identität verifizieren", resume: "Prüfung fortsetzen", retry: "Erneut versuchen", reload: "Status erneut laden", opening: "Didit wird geöffnet…",
      reviewNote: "Das Ergebnis ist noch nicht bestätigt. Der Status wird automatisch aktualisiert.",
      failedNote: "Die Prüfung wurde nicht erfolgreich abgeschlossen. Sie können es erneut versuchen.",
      nameNote: "Der Name in Ihren persönlichen Daten stimmt nicht mit dem geprüften Ausweis überein. Prüfen Sie Ihre Angaben und versuchen Sie es erneut.",
      stripeNote: "Stripe prüft die für Auszahlungen erforderlichen Angaben. Die Identitäts- und Volljährigkeitsprüfung für Rentulo ist eine gesonderte Voraussetzung auch bei eingerichteten Auszahlungen.",
      loadError: "Der Prüfstatus konnte nicht geladen werden. Bitte versuchen Sie es erneut.", openError: "Die Prüfung konnte nicht geöffnet werden. Bitte versuchen Sie es erneut."
    },
    pl: {
      consent: "Wyrażam wyraźną zgodę na przetwarzanie przez EBBI s. r. o. za pośrednictwem Didit danych biometrycznych z mojego selfie i dokumentu tożsamości (kontrola żywotności i porównanie twarzy) wyłącznie w celu potwierdzenia tożsamości i pełnoletności. Sesja jest przechowywana maksymalnie przez miesiąc. Zgoda jest dobrowolna; mogę wybrać weryfikację przez człowieka bez zautomatyzowanej biometrii i w każdej chwili wycofać tutaj zgodę. Wycofanie zgody nie wpływa na zgodność z prawem wcześniejszego przetwarzania.",
      manual: "Poproś o weryfikację przez człowieka",
      withdraw: "Wycofaj zgodę biometryczną",
      manualNote: "Otrzymaliśmy prośbę o weryfikację przez człowieka. Uzgodnimy z Tobą bezpieczną procedurę e-mailem. Nie wysyłaj dokumentów ani selfie e-mailem.",
      cleanupNote: "Zajmujemy się usunięciem danych z wcześniejszej weryfikacji biometrycznej. Do tego czasu nie można rozpocząć nowej weryfikacji biometrycznej; możesz poprosić o weryfikację przez człowieka.",
      privacyError: "Nie udało się wysłać prośby. Spróbuj ponownie lub skontaktuj się z policy@rentulo.com.",
      requestReceived: "Prośba przyjęta.",
      consentRequired: "Aby kontynuować z Didit, wyraź osobną zgodę lub wybierz weryfikację przez człowieka.",
      title: "Weryfikacja tożsamości",
      description: "Aby oferować i wypożyczać przedmioty, musisz jednorazowo potwierdzić swoją tożsamość i pełnoletność.",
      statusLabel: "Status", loading: "Wczytywanie statusu…", not_started: "Niezweryfikowano", unfinished: "Nieukończona", review: "Trwa weryfikacja", verified: "Zweryfikowano", failed: "Weryfikacja nieudana", error: "Status niedostępny",
      start: "Zweryfikuj tożsamość", resume: "Kontynuuj weryfikację", retry: "Spróbuj ponownie", reload: "Wczytaj status ponownie", opening: "Otwieranie Didit…",
      reviewNote: "Wynik nie został jeszcze potwierdzony. Status aktualizuje się automatycznie.",
      failedNote: "Weryfikacja nie została pomyślnie ukończona. Możesz spróbować ponownie.",
      nameNote: "Imię i nazwisko w danych osobowych nie zgadzają się ze zweryfikowanym dokumentem. Sprawdź dane i spróbuj ponownie.",
      stripeNote: "Stripe sprawdza dane potrzebne do wypłat. Potwierdzenie tożsamości i pełnoletności dla Rentulo jest odrębnym warunkiem również po skonfigurowaniu wypłat.",
      loadError: "Nie udało się wczytać statusu weryfikacji. Spróbuj ponownie.", openError: "Nie udało się otworzyć weryfikacji. Spróbuj ponownie."
    }
  };

  const CONSENT_VERSION = "rentulo-biometric-v1-2026-12-02";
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
  function language() {
    const value = typeof window.getRentuloLanguage === "function" ? window.getRentuloLanguage() : "cs";
    return Object.hasOwn(COPY, value) ? value : "cs";
  }
  function copy() { return COPY[language()]; }
  function needsConsent() { return ["not_started", "failed", "unfinished"].includes(state.status) && !(state.status === "unfinished" && state.currentConsent); }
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
    text("identitySettingsStatusLabel", t.statusLabel);
    text("identitySettingsStatus", t[displayed]);
    el("identitySettingsStatus").dataset.status = colors[displayed];
    note("identitySettingsNote", displayed === "review" ? t.reviewNote : displayed === "failed" ? (state.reason === "name_mismatch" ? t.nameNote : t.failedNote) : "");
    note("identitySettingsStripeNote", state.payoutsReady && displayed !== "verified" ? t.stripeNote : "");
    const action = state.cleanupPending && displayed !== "error" ? null : actions[displayed];
    const consent = el("identitySettingsConsent");
    const showConsent = Boolean(action && action !== "reload" && needsConsent());
    el("identitySettingsConsentRow").hidden = !showConsent;
    consent.disabled = busy || !showConsent;
    text("identitySettingsConsentText", t.consent);
    const showManual = !["loading", "error", "verified"].includes(displayed) && !state.manualPending;
    const showWithdraw = state.consentActive;
    el("identitySettingsPrivacyActions").hidden = !showManual && !showWithdraw;
    el("identitySettingsManual").hidden = !showManual;
    el("identitySettingsManual").disabled = busy || !showManual;
    text("identitySettingsManual", t.manual);
    el("identitySettingsWithdraw").hidden = !showWithdraw;
    el("identitySettingsWithdraw").disabled = busy || !showWithdraw;
    text("identitySettingsWithdraw", t.withdraw);
    note("identitySettingsPrivacyStatus", [state.manualPending ? t.manualNote : "", state.cleanupPending ? t.cleanupNote : ""].filter(Boolean).join(" "));
    el("identitySettingsAction").hidden = !action;
    const button = el("identitySettingsButton");
    button.disabled = busy || !action || (showConsent && !consent.checked);
    button.classList.toggle("is-loading", opening);
    button.setAttribute("aria-busy", String(busy));
    text("identitySettingsButtonLabel", t[action] || t.start);
    text("identitySettingsButtonLoading", t.opening);
    note("identitySettingsMessage", messageKey ? t[messageKey] : "");
    el("identitySettingsMessage").classList.toggle("error", Boolean(messageKey && messageKey !== "requestReceived"));
    el("identitySettingsMessage").classList.toggle("success", messageKey === "requestReceived");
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
      // Missing privacy flags means an outdated backend. Do not allow starting
      // sessions against an endpoint that does not persist consent.
      if (["consentActive", "cleanupPending", "currentConsent", "manualPending"].some(key => typeof data[key] !== "boolean")) throw new Error("Unavailable");
      if (state.status !== data.status || state.currentConsent !== data.currentConsent || state.cleanupPending !== data.cleanupPending) el("identitySettingsConsent").checked = false;
      state = { status: data.status, payoutsReady: data.payoutsReady, reason: data.reason === "name_mismatch" ? data.reason : undefined,
        consentActive: data.consentActive, cleanupPending: data.cleanupPending, currentConsent: data.currentConsent, manualPending: data.manualPending };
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
    if (returnChecks || state.cleanupPending || !["not_started", "unfinished", "failed"].includes(state.status)) return;
    if (needsConsent() && !el("identitySettingsConsent").checked) { messageKey = "consentRequired"; render(); return; }
    const accepted = needsConsent() && el("identitySettingsConsent").checked === true;
    clearTimeout(timer);
    busy = true;
    opening = true;
    messageKey = "";
    render();
    try {
      const supabase = client();
      if (!supabase) throw new Error("Unavailable");
      const { data, error } = await supabase.functions.invoke("create-didit-session", { body: { action: "start", ...(accepted ? {
        consentAccepted: true, consentVersion: CONSENT_VERSION, language: language()
      } : {}) } });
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
  async function privacyAction(action) {
    if (busy || (action === "manual" && el("identitySettingsManual").hidden) || (action === "withdraw" && el("identitySettingsWithdraw").hidden)) return;
    busy = true;
    clearTimeout(timer);
    messageKey = "";
    render();
    let result = "privacyError";
    try {
      const { data, error } = await client().functions.invoke("create-didit-session", { body: { action } });
      if (error || data?.result !== (action === "manual" ? "manual_requested" : "withdrawn")) throw new Error("Unavailable");
      el("identitySettingsConsent").checked = false;
      returnChecks = 0;
      result = "requestReceived";
    } catch (_) { /* do not report success before persistence */ }
    busy = false;
    queued = false;
    await refresh();
    messageKey = result;
    render();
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
    el("identitySettingsConsent").addEventListener("change", render);
    el("identitySettingsManual").addEventListener("click", () => { void privacyAction("manual"); });
    el("identitySettingsWithdraw").addEventListener("click", () => { void privacyAction("withdraw"); });
    document.addEventListener("rentuloLanguageChanged", () => { el("identitySettingsConsent").checked = false; render(); });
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
