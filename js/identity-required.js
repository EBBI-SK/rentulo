(function () {
  // Sandbox only. The live rollout requires a separately reviewed release.
  const enabled = typeof RENTULO_DEPLOY_TARGET !== "undefined" && RENTULO_DEPLOY_TARGET === "test" &&
    ["rentulo.eu", "www.rentulo.eu"].includes(window.location.hostname) &&
    typeof SUPABASE_URL !== "undefined" && SUPABASE_URL.replace(/\/+$/, "") === "https://vspposovhdgvbeukoivh.supabase.co";
  if (!enabled) return;

  const KEY = "rentuloIdentityReturnV1";
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME = /^([01]\d|2[0-3]):(00|15|30|45)$/;
  const COPY = {
    cs: { title: "Ověření totožnosti", booking: "Před vytvořením první rezervace je nutné jednorázově ověřit vaši totožnost a plnoletost v nastavení účtu. Zvolený termín i čas převzetí zachováme.", go: "Přejít k ověření", review: "Vaše ověření zatím není potvrzené. Stav můžete zkontrolovat v nastavení účtu.", unavailable: "Stav ověření se nepodařilo načíst. Zkuste akci znovu.", storage: "Návrat k rezervaci se nepodařilo uložit. Zkuste to znovu; zadané údaje zatím zůstávají na této stránce.", returnOffer: "Zpět k nabídce", returnBooking: "Zpět k rezervaci", publicationTitle: "Podmínky pro zveřejnění nabídky", publicationIntro: "Před zveřejněním nabídky je potřeba dokončit následující jednorázová nastavení:", identityItem: "Ověření totožnosti a plnoletosti", payoutItem: "Nastavení výplat přes Stripe", payoutDescription: "Pro příjem peněz za pronájem vašich věcí.", done: "Splněno", missing: "Nedokončeno", unknown: "Stav nedostupný", settingsGo: "Přejít do nastavení", settingsSave: "Uložit koncept a přejít do nastavení", payoutNext: "Pokračovat k nastavení výplat", draftPreserved: "Nabídku včetně fotografie uložíme jako koncept, abyste po dokončení nastavení nemuseli nic vyplňovat znovu.", publicationError: "Některé stavy se nepodařilo načíst. Zkuste zveřejnění znovu." },
    sk: { title: "Overenie totožnosti", booking: "Pred vytvorením prvej rezervácie je potrebné jednorazovo overiť vašu totožnosť a plnoletosť v nastaveniach účtu. Zvolený termín aj čas prevzatia zachováme.", go: "Prejsť k overeniu", review: "Vaše overenie zatiaľ nie je potvrdené. Stav môžete skontrolovať v nastaveniach účtu.", unavailable: "Stav overenia sa nepodarilo načítať. Skúste akciu znova.", storage: "Návrat k rezervácii sa nepodarilo uložiť. Skúste to znova; zadané údaje zatiaľ zostávajú na tejto stránke.", returnOffer: "Späť k ponuke", returnBooking: "Späť k rezervácii", publicationTitle: "Podmienky zverejnenia ponuky", publicationIntro: "Pred zverejnením ponuky je potrebné dokončiť nasledujúce jednorazové nastavenia:", identityItem: "Overenie totožnosti a plnoletosti", payoutItem: "Nastavenie výplat cez Stripe", payoutDescription: "Na prijímanie peňazí za prenájom vašich vecí.", done: "Splnené", missing: "Nedokončené", unknown: "Stav nedostupný", settingsGo: "Prejsť do nastavení", settingsSave: "Uložiť koncept a prejsť do nastavení", payoutNext: "Pokračovať k nastaveniu výplat", draftPreserved: "Ponuku vrátane fotografie uložíme ako koncept, aby ste po dokončení nastavení nemuseli nič vypĺňať znova.", publicationError: "Niektoré stavy sa nepodarilo načítať. Skúste zverejnenie znova." },
    en: { title: "Identity verification", booking: "Before making your first booking, verify your identity and confirm that you are at least 18 once in your account settings. We will keep your selected dates and pickup time.", go: "Go to verification", review: "Your verification is not confirmed yet. You can check its status in your account settings.", unavailable: "The verification status could not be loaded. Please try the action again.", storage: "We could not save your return to the booking. Please try again; your entries remain on this page.", returnOffer: "Back to listing", returnBooking: "Back to booking", publicationTitle: "Requirements for publishing a listing", publicationIntro: "Complete these one-time setup steps before publishing your listing:", identityItem: "Identity and age verification", payoutItem: "Set up payouts with Stripe", payoutDescription: "To receive money for renting out your items.", done: "Complete", missing: "Incomplete", unknown: "Status unavailable", settingsGo: "Go to settings", settingsSave: "Save draft and go to settings", payoutNext: "Continue to payout setup", draftPreserved: "We will save the listing, including its photo, as a draft so you do not have to enter it again after setup.", publicationError: "Some statuses could not be loaded. Please try publishing again." },
    de: { title: "Identitätsprüfung", booking: "Vor Ihrer ersten Reservierung bestätigen Sie einmalig Ihre Identität und Volljährigkeit in Ihren Kontoeinstellungen. Der gewählte Zeitraum und die Abholzeit bleiben erhalten.", go: "Zur Identitätsprüfung", review: "Ihre Prüfung ist noch nicht bestätigt. Den Status können Sie in Ihren Kontoeinstellungen einsehen.", unavailable: "Der Prüfstatus konnte nicht geladen werden. Bitte versuchen Sie es erneut.", storage: "Die Rückkehr zur Reservierung konnte nicht gespeichert werden. Bitte versuchen Sie es erneut; Ihre Eingaben bleiben auf dieser Seite erhalten.", returnOffer: "Zurück zum Angebot", returnBooking: "Zurück zur Reservierung", publicationTitle: "Voraussetzungen für die Veröffentlichung", publicationIntro: "Schließen Sie vor der Veröffentlichung Ihres Angebots diese einmaligen Einrichtungsschritte ab:", identityItem: "Identitäts- und Altersprüfung", payoutItem: "Auszahlungen mit Stripe einrichten", payoutDescription: "Damit Sie Geld für die Vermietung Ihrer Gegenstände erhalten.", done: "Erledigt", missing: "Nicht abgeschlossen", unknown: "Status nicht verfügbar", settingsGo: "Zu den Einstellungen", settingsSave: "Entwurf speichern und zu den Einstellungen", payoutNext: "Weiter zur Auszahlungseinrichtung", draftPreserved: "Wir speichern das Angebot einschließlich des Fotos als Entwurf, damit Sie es nach der Einrichtung nicht erneut ausfüllen müssen.", publicationError: "Einige Status konnten nicht geladen werden. Versuchen Sie die Veröffentlichung erneut." },
    pl: { title: "Weryfikacja tożsamości", booking: "Przed pierwszą rezerwacją jednorazowo potwierdź swoją tożsamość i pełnoletność w ustawieniach konta. Zachowamy wybrany termin i godzinę odbioru.", go: "Przejdź do weryfikacji", review: "Twoja weryfikacja nie została jeszcze potwierdzona. Możesz sprawdzić jej status w ustawieniach konta.", unavailable: "Nie udało się wczytać statusu weryfikacji. Spróbuj ponownie.", storage: "Nie udało się zapisać powrotu do rezerwacji. Spróbuj ponownie; wpisane dane pozostają na tej stronie.", returnOffer: "Wróć do oferty", returnBooking: "Wróć do rezerwacji", publicationTitle: "Warunki publikacji oferty", publicationIntro: "Przed opublikowaniem oferty wykonaj te jednorazowe czynności:", identityItem: "Weryfikacja tożsamości i pełnoletności", payoutItem: "Konfiguracja wypłat przez Stripe", payoutDescription: "Aby otrzymywać pieniądze za wynajem swoich przedmiotów.", done: "Gotowe", missing: "Nieukończone", unknown: "Status niedostępny", settingsGo: "Przejdź do ustawień", settingsSave: "Zapisz szkic i przejdź do ustawień", payoutNext: "Przejdź do konfiguracji wypłat", draftPreserved: "Zapiszemy ofertę wraz ze zdjęciem jako szkic, aby po konfiguracji nie trzeba było ponownie wpisywać danych.", publicationError: "Nie udało się wczytać niektórych statusów. Spróbuj ponownie opublikować ofertę." }
  };
  const copy = () => COPY[typeof window.getRentuloLanguage === "function" ? window.getRentuloLanguage() : "cs"] || COPY.cs;
  const settings = "/nastaveni.html#identitySettingsSection";
  const payoutSettings = "/nastaveni.html#connectSettingsSection";
  let notice = null;

  async function check(client) {
    try {
      const { data, error } = await client.functions.invoke("create-didit-session", { body: { action: "status" } });
      if (error || !["verified", "not_started", "unfinished", "review", "failed"].includes(data?.status)) return "unavailable";
      return data.status;
    } catch (_) { return "unavailable"; }
  }
  async function checkPayouts(client) {
    try {
      const { data, error } = await client.functions.invoke("get-connect-status", { body: {} });
      if (error || !["ready", "not_started", "onboarding", "restricted"].includes(data?.status)) return "unavailable";
      if (data.status === "ready" && (data.details_submitted !== true || data.transfers_enabled !== true)) return "unavailable";
      return data.status;
    } catch (_) { return "unavailable"; }
  }
  async function checkPublication(client) {
    const [identity, payouts] = await Promise.all([check(client), checkPayouts(client)]);
    return { identity, payouts };
  }
  function publicationReady(state) {
    return state?.identity === "verified" && state?.payouts === "ready";
  }
  function publicationTarget(state) {
    if (state.identity !== "verified" && state.identity !== "unavailable") return "identity";
    if (state.payouts !== "ready" && state.payouts !== "unavailable") return "payouts";
    return null;
  }
  function isRequiredError(error) {
    return error?.message === "RENTULO_IDENTITY_VERIFICATION_REQUIRED";
  }
  function isPublicationError(error) {
    return isRequiredError(error) || error?.message === "RENTULO_PAYOUT_SETUP_REQUIRED";
  }
  async function publicationAfterDenial(client, error) {
    const state = await checkPublication(client);
    // Never present a completed checklist for a rejected database write.
    if (publicationReady(state)) state[isRequiredError(error) ? "identity" : "payouts"] = "unavailable";
    return state;
  }
  function clear() {
    if (notice) { notice.panel.remove(); notice = null; }
  }
  function render() {
    if (!notice) return;
    const t = copy();
    if (notice.kind !== "booking") {
      const { identity, payouts } = notice.state;
      notice.title.textContent = t.publicationTitle;
      notice.body.textContent = t.publicationIntro;
      for (const [item, label, description, value, ready] of [
        [notice.rows[0], t.identityItem, "", identity, "verified"],
        [notice.rows[1], t.payoutItem, t.payoutDescription, payouts, "ready"]
      ]) {
        const status = value === ready ? "done" : value === "unavailable" ? "unknown" : "missing";
        item.row.dataset.status = status;
        item.icon.textContent = status === "done" ? "✓" : status === "unknown" ? "?" : "✕";
        item.label.textContent = label;
        item.status.textContent = " — " + t[status];
        item.description.textContent = description;
        item.description.hidden = !description;
      }
      const notes = [];
      if (identity === "review") notes.push(t.review);
      if (identity === "unavailable" || payouts === "unavailable") notes.push(t.publicationError);
      if (notice.kind === "draft" && notice.action) notes.push(t.draftPreserved);
      notice.extra.textContent = notes.join(" ");
      notice.extra.hidden = !notes.length;
      notice.button.hidden = !notice.action;
      notice.button.textContent = notice.kind === "draft" ? t.settingsSave : t.settingsGo;
      return;
    }
    notice.title.textContent = t.title;
    notice.body.textContent = notice.state === "unavailable" || notice.state === "storage" ? t[notice.state] :
      (t.booking + (notice.state === "review" ? " " + t.review : ""));
    notice.button.hidden = !notice.action || notice.state === "unavailable";
    notice.button.textContent = t.go;
  }
  function show(anchor, kind, state, action) {
    if (!anchor) return;
    clear();
    const panel = document.createElement("div");
    panel.className = "rentulo-identity-notice";
    panel.setAttribute("role", "alert");
    const title = document.createElement("strong");
    const body = document.createElement("p");
    const button = document.createElement("button");
    button.type = "button";
    let rows = [], extra = null;
    panel.append(title, body);
    if (kind !== "booking") {
      const checklist = document.createElement("ul");
      checklist.className = "rentulo-publication-checklist";
      rows = [0, 1].map(() => {
        const row = document.createElement("li");
        const icon = document.createElement("span");
        icon.className = "rentulo-publication-icon";
        icon.setAttribute("aria-hidden", "true");
        const content = document.createElement("div");
        const label = document.createElement("span");
        label.className = "rentulo-publication-label";
        const status = document.createElement("span");
        status.className = "rentulo-publication-status";
        const description = document.createElement("p");
        content.append(label, status, description);
        row.append(icon, content);
        return { row, icon, label, status, description };
      });
      checklist.append(...rows.map(item => item.row));
      extra = document.createElement("p");
      panel.append(checklist, extra);
    }
    panel.append(button);
    notice = { panel, title, body, button, kind, state, action, rows, extra };
    button.addEventListener("click", async () => {
      if (button.disabled || !action) return;
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      try { await action(); } finally { button.disabled = false; button.setAttribute("aria-busy", "false"); }
    });
    render();
    anchor.insertAdjacentElement("afterend", panel);
    panel.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function validDate(value) {
    if (typeof value !== "string" || !DATE.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  function route(context) {
    if (!context || typeof context.offerId !== "string" || !UUID.test(context.offerId)) return null;
    const id = context.offerId.toLowerCase();
    if (context.kind === "offer") return "/moje-nabidky.html#offer-" + id;
    if (context.kind !== "booking" || !validDate(context.from) || !validDate(context.to) || context.to <= context.from || !TIME.test(context.time || "")) return null;
    return "/nabidka/" + id + "?" + new URLSearchParams({ od: context.from, do: context.to, cas: context.time }).toString();
  }
  function go(userId, context, target = "identity") {
    const href = route(context);
    if (!UUID.test(userId || "") || !href) return false;
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify({ userId, context, expires: Date.now() + 24 * 60 * 60 * 1000 }));
    } catch (_) {
      // A server-saved offer is still recoverable via My Listings; a booking is not.
      if (context.kind === "booking") return false;
    }
    window.location.assign(context.kind === "offer" && target === "payouts" ? payoutSettings : settings);
    return true;
  }
  function readReturn(userId) {
    try {
      const entry = JSON.parse(window.sessionStorage.getItem(KEY) || "null");
      if (!entry || entry.userId !== userId || !Number.isFinite(entry.expires) || entry.expires <= Date.now()) {
        window.sessionStorage.removeItem(KEY);
        return null;
      }
      const href = route(entry.context);
      if (!href) { window.sessionStorage.removeItem(KEY); return null; }
      return { href, kind: entry.context.kind };
    } catch (_) { return null; }
  }
  function clearReturn() {
    try { window.sessionStorage.removeItem(KEY); } catch (_) { /* no storage */ }
  }
  function returnLabel(kind) { return copy()[kind === "booking" ? "returnBooking" : "returnOffer"]; }
  function payoutLabel() { return copy().payoutNext; }
  function restorePickupTime() {
    const value = new URLSearchParams(window.location.search).get("cas") || "";
    return TIME.test(value) ? value : "";
  }
  document.addEventListener("rentuloLanguageChanged", render);
  window.rentuloIdentityGate = { check, checkPublication, publicationReady, publicationTarget, isRequiredError, isPublicationError, publicationAfterDenial, show, clear, go, readReturn, clearReturn, returnLabel, payoutLabel, restorePickupTime };
})();
