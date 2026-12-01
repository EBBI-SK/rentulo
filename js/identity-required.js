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
    cs: { title: "Ověření totožnosti", offer: "Před zveřejněním nebo aktivací nabídky je nutné jednorázově ověřit vaši totožnost a plnoletost v nastavení účtu.", draft: "Nabídku včetně fotografie uložíme jako koncept, abyste po ověření nemuseli nic vyplňovat znovu.", booking: "Před vytvořením první rezervace je nutné jednorázově ověřit vaši totožnost a plnoletost v nastavení účtu. Zvolený termín i čas převzetí zachováme.", go: "Přejít k ověření", save: "Uložit koncept a přejít k ověření", review: "Vaše ověření zatím není potvrzené. Stav můžete zkontrolovat v nastavení účtu.", unavailable: "Stav ověření se nepodařilo načíst. Zkuste akci znovu.", storage: "Návrat k rezervaci se nepodařilo uložit. Zkuste to znovu; zadané údaje zatím zůstávají na této stránce.", returnOffer: "Zpět k nabídce", returnBooking: "Zpět k rezervaci" },
    sk: { title: "Overenie totožnosti", offer: "Pred zverejnením alebo aktiváciou ponuky je potrebné jednorazovo overiť vašu totožnosť a plnoletosť v nastaveniach účtu.", draft: "Ponuku vrátane fotografie uložíme ako koncept, aby ste po overení nemuseli nič vypĺňať znova.", booking: "Pred vytvorením prvej rezervácie je potrebné jednorazovo overiť vašu totožnosť a plnoletosť v nastaveniach účtu. Zvolený termín aj čas prevzatia zachováme.", go: "Prejsť k overeniu", save: "Uložiť koncept a prejsť k overeniu", review: "Vaše overenie zatiaľ nie je potvrdené. Stav môžete skontrolovať v nastaveniach účtu.", unavailable: "Stav overenia sa nepodarilo načítať. Skúste akciu znova.", storage: "Návrat k rezervácii sa nepodarilo uložiť. Skúste to znova; zadané údaje zatiaľ zostávajú na tejto stránke.", returnOffer: "Späť k ponuke", returnBooking: "Späť k rezervácii" },
    en: { title: "Identity verification", offer: "Before publishing or reactivating a listing, verify your identity and confirm that you are at least 18 once in your account settings.", draft: "We will save the listing, including its photo, as a draft so you do not have to enter it again after verification.", booking: "Before making your first booking, verify your identity and confirm that you are at least 18 once in your account settings. We will keep your selected dates and pickup time.", go: "Go to verification", save: "Save draft and go to verification", review: "Your verification is not confirmed yet. You can check its status in your account settings.", unavailable: "The verification status could not be loaded. Please try the action again.", storage: "We could not save your return to the booking. Please try again; your entries remain on this page.", returnOffer: "Back to listing", returnBooking: "Back to booking" },
    de: { title: "Identitätsprüfung", offer: "Bevor Sie ein Angebot veröffentlichen oder erneut aktivieren, bestätigen Sie einmalig Ihre Identität und Volljährigkeit in Ihren Kontoeinstellungen.", draft: "Wir speichern das Angebot einschließlich des Fotos als Entwurf, damit Sie es nach der Prüfung nicht erneut ausfüllen müssen.", booking: "Vor Ihrer ersten Reservierung bestätigen Sie einmalig Ihre Identität und Volljährigkeit in Ihren Kontoeinstellungen. Der gewählte Zeitraum und die Abholzeit bleiben erhalten.", go: "Zur Identitätsprüfung", save: "Entwurf speichern und zur Prüfung", review: "Ihre Prüfung ist noch nicht bestätigt. Den Status können Sie in Ihren Kontoeinstellungen einsehen.", unavailable: "Der Prüfstatus konnte nicht geladen werden. Bitte versuchen Sie es erneut.", storage: "Die Rückkehr zur Reservierung konnte nicht gespeichert werden. Bitte versuchen Sie es erneut; Ihre Eingaben bleiben auf dieser Seite erhalten.", returnOffer: "Zurück zum Angebot", returnBooking: "Zurück zur Reservierung" },
    pl: { title: "Weryfikacja tożsamości", offer: "Przed opublikowaniem lub ponownym aktywowaniem oferty jednorazowo potwierdź swoją tożsamość i pełnoletność w ustawieniach konta.", draft: "Zapiszemy ofertę wraz ze zdjęciem jako szkic, aby po weryfikacji nie trzeba było ponownie wpisywać danych.", booking: "Przed pierwszą rezerwacją jednorazowo potwierdź swoją tożsamość i pełnoletność w ustawieniach konta. Zachowamy wybrany termin i godzinę odbioru.", go: "Przejdź do weryfikacji", save: "Zapisz szkic i przejdź do weryfikacji", review: "Twoja weryfikacja nie została jeszcze potwierdzona. Możesz sprawdzić jej status w ustawieniach konta.", unavailable: "Nie udało się wczytać statusu weryfikacji. Spróbuj ponownie.", storage: "Nie udało się zapisać powrotu do rezerwacji. Spróbuj ponownie; wpisane dane pozostają na tej stronie.", returnOffer: "Wróć do oferty", returnBooking: "Wróć do rezerwacji" }
  };
  const copy = () => COPY[typeof window.getRentuloLanguage === "function" ? window.getRentuloLanguage() : "cs"] || COPY.cs;
  const settings = "/nastaveni.html#identitySettingsSection";
  let notice = null;

  async function check(client) {
    try {
      const { data, error } = await client.functions.invoke("create-didit-session", { body: { action: "status" } });
      if (error || !["verified", "not_started", "unfinished", "review", "failed"].includes(data?.status)) return "unavailable";
      return data.status;
    } catch (_) { return "unavailable"; }
  }
  function isRequiredError(error) {
    return error?.message === "RENTULO_IDENTITY_VERIFICATION_REQUIRED";
  }
  function clear() {
    if (notice) { notice.panel.remove(); notice = null; }
  }
  function render() {
    if (!notice) return;
    const t = copy();
    notice.title.textContent = t.title;
    notice.body.textContent = notice.state === "unavailable" || notice.state === "storage" ? t[notice.state] :
      (t[notice.kind === "booking" ? "booking" : "offer"] + (notice.state === "review" ? " " + t.review : "") + (notice.kind === "draft" ? " " + t.draft : ""));
    notice.button.hidden = !notice.action || notice.state === "unavailable";
    notice.button.textContent = notice.kind === "draft" ? t.save : t.go;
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
    panel.append(title, body, button);
    notice = { panel, title, body, button, kind, state, action };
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
  function go(userId, context) {
    const href = route(context);
    if (!UUID.test(userId || "") || !href) return false;
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify({ userId, context, expires: Date.now() + 24 * 60 * 60 * 1000 }));
    } catch (_) {
      // A server-saved offer is still recoverable via My Listings; a booking is not.
      if (context.kind === "booking") return false;
    }
    window.location.assign(settings);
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
  function restorePickupTime() {
    const value = new URLSearchParams(window.location.search).get("cas") || "";
    return TIME.test(value) ? value : "";
  }
  document.addEventListener("rentuloLanguageChanged", render);
  window.rentuloIdentityGate = { check, isRequiredError, show, clear, go, readReturn, clearReturn, returnLabel, restorePickupTime };
})();
