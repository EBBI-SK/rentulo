/* Existing-account legal acceptance. The server is the sole source of truth.
 * Both configured deployment targets use the server-side Terms 1.1 contract. */
(function () {
  'use strict';

  const TERMS_VERSION = '1.1';
  const PRIVACY_VERSION = '1.0';
  const DEFER_KEY = 'rentuloTermsDeferred';
  const EXCLUDED_PAGES = new Set([
    'prihlaseni', 'registrace', 'ucet-vytvoren',
    'obchodni-podminky', 'ochrana-osobnich-udaju'
  ]);
  const TEXT = {
    cs: {
      title: 'Nové obchodní podmínky',
      summary: 'U nových rezervací hradí servisní poplatek Rentulo nájemce (10 % z ceny pronájmu, nejméně 70 Kč za rezervaci). Majitel dostává celou sjednanou cenu pronájmu.',
      next: 'Dosavadní rezervace se nemění. Před další rezervací, zveřejněním nabídky nebo schválením nové žádosti přijměte nové podmínky.',
      terms: 'Obchodní podmínky 1.1', privacy: 'Ochrana osobních údajů 1.0',
      consent: 'Seznámil/a jsem se s obchodními podmínkami 1.1 a přijímám je. Beru na vědomí informace o ochraně osobních údajů 1.0.',
      accept: 'Přijmout podmínky', later: 'Později', open: 'Zobrazit a přijmout',
      notice: 'Je potřeba přijmout nové obchodní podmínky 1.1.',
      statusError: 'Stav přijetí podmínek se nepodařilo ověřit.', retry: 'Zkusit znovu',
      submitError: 'Přijetí se nepodařilo potvrdit. Zkuste to znovu.', saving: 'Ukládání…'
    },
    sk: {
      title: 'Nové obchodné podmienky',
      summary: 'Pri nových rezerváciách hradí servisný poplatok Rentulo nájomca (10 % z ceny prenájmu, najmenej 70 Kč za rezerváciu). Majiteľ dostáva celú dohodnutú cenu prenájmu.',
      next: 'Doterajšie rezervácie sa nemenia. Pred ďalšou rezerváciou, zverejnením ponuky alebo schválením novej žiadosti prijmite nové podmienky.',
      terms: 'Obchodné podmienky 1.1', privacy: 'Ochrana osobných údajov 1.0',
      consent: 'Oboznámil/a som sa s obchodnými podmienkami 1.1 a prijímam ich. Beriem na vedomie informácie o ochrane osobných údajov 1.0.',
      accept: 'Prijať podmienky', later: 'Neskôr', open: 'Zobraziť a prijať',
      notice: 'Je potrebné prijať nové obchodné podmienky 1.1.',
      statusError: 'Stav prijatia podmienok sa nepodarilo overiť.', retry: 'Skúsiť znova',
      submitError: 'Prijatie sa nepodarilo potvrdiť. Skúste to znova.', saving: 'Ukladanie…'
    },
    en: {
      title: 'Updated Terms and Conditions',
      summary: 'For new reservations, the renter pays the Rentulo service fee (10% of the rental price, at least CZK 70 per reservation). The owner receives the full agreed rental price.',
      next: 'Existing reservations remain unchanged. Accept the new terms before making another reservation, publishing a listing or approving a new request.',
      terms: 'Terms and Conditions 1.1', privacy: 'Privacy Notice 1.0',
      consent: 'I have read and accept the Terms and Conditions 1.1. I acknowledge the Privacy Notice 1.0.',
      accept: 'Accept terms', later: 'Later', open: 'Review and accept',
      notice: 'Please accept the updated Terms and Conditions 1.1.',
      statusError: 'We could not verify your acceptance status.', retry: 'Try again',
      submitError: 'Acceptance could not be confirmed. Please try again.', saving: 'Saving…'
    },
    de: {
      title: 'Neue Nutzungsbedingungen',
      summary: 'Bei neuen Buchungen zahlt der Mieter die Rentulo-Servicegebühr (10 % des Mietpreises, mindestens 70 CZK pro Buchung). Der Vermieter erhält den gesamten vereinbarten Mietpreis.',
      next: 'Bestehende Buchungen bleiben unverändert. Akzeptieren Sie die neuen Bedingungen, bevor Sie erneut buchen, ein Angebot veröffentlichen oder eine neue Anfrage bestätigen.',
      terms: 'Nutzungsbedingungen 1.1', privacy: 'Datenschutzhinweise 1.0',
      consent: 'Ich habe die Nutzungsbedingungen 1.1 gelesen und akzeptiere sie. Die Datenschutzhinweise 1.0 habe ich zur Kenntnis genommen.',
      accept: 'Bedingungen akzeptieren', later: 'Später', open: 'Ansehen und akzeptieren',
      notice: 'Bitte akzeptieren Sie die neuen Nutzungsbedingungen 1.1.',
      statusError: 'Der Status Ihrer Zustimmung konnte nicht geprüft werden.', retry: 'Erneut versuchen',
      submitError: 'Die Zustimmung konnte nicht bestätigt werden. Bitte versuchen Sie es erneut.', saving: 'Speichern…'
    },
    pl: {
      title: 'Nowy regulamin',
      summary: 'W przypadku nowych rezerwacji opłatę serwisową Rentulo ponosi najemca (10% ceny najmu, co najmniej 70 CZK za rezerwację). Właściciel otrzymuje pełną uzgodnioną cenę najmu.',
      next: 'Dotychczasowe rezerwacje pozostają bez zmian. Zaakceptuj nowy regulamin przed kolejną rezerwacją, publikacją oferty lub zatwierdzeniem nowej prośby o rezerwację.',
      terms: 'Regulamin 1.1', privacy: 'Informacja o ochronie danych 1.0',
      consent: 'Zapoznałem/am się z regulaminem 1.1 i akceptuję go. Przyjmuję do wiadomości informację o ochronie danych osobowych 1.0.',
      accept: 'Akceptuję regulamin', later: 'Później', open: 'Przeczytaj i zaakceptuj',
      notice: 'Zaakceptuj nowy regulamin 1.1.',
      statusError: 'Nie udało się sprawdzić statusu akceptacji.', retry: 'Spróbuj ponownie',
      submitError: 'Nie udało się potwierdzić akceptacji. Spróbuj ponownie.', saving: 'Zapisywanie…'
    }
  };

  function language(value) {
    return Object.prototype.hasOwnProperty.call(TEXT, value) ? value : 'cs';
  }

  function createController(view, storage) {
    let context = null;
    let revision = 0;
    let status = 'hidden';
    let busy = false;
    let submitError = false;
    const deferredHere = new Set();
    const deferredValue = id => TERMS_VERSION + ':' + id;
    const userId = () => context?.user?.id || '';
    const selectedLanguage = () => language(context?.getLanguage?.());

    function current(token) {
      return token === revision && Boolean(userId()) &&
        context?.getCurrentUser?.()?.id === userId();
    }

    function render() {
      view.render({ status, busy, submitError, language: selectedLanguage() });
    }

    function isDeferred(id) {
      if (deferredHere.has(id)) return true;
      try { return storage?.getItem(DEFER_KEY) === deferredValue(id); }
      catch (_error) { return false; }
    }

    function forgetDismissal(id) {
      if (!id) return;
      deferredHere.delete(id);
      try {
        if (storage?.getItem(DEFER_KEY) === deferredValue(id)) storage.removeItem(DEFER_KEY);
      } catch (_error) { /* Dismissal is only a UI convenience. */ }
    }

    function reset() {
      ++revision;
      context = null;
      status = 'hidden';
      busy = false;
      submitError = false;
      view.close();
      render();
    }

    async function refresh(nextContext) {
      reset();
      context = nextContext;
      const token = revision;
      if (!current(token) || !context.client?.rpc || EXCLUDED_PAGES.has(context.page)) return;
      status = 'checking';
      render();
      try {
        const { data, error } = await context.client.rpc('rentulo_terms_status');
        if (!current(token)) return;
        if (error || typeof data !== 'boolean') throw new Error('Terms status unavailable');
        status = data ? 'accepted' : 'required';
      } catch (_error) {
        if (!current(token)) return;
        status = 'error';
      }
      render();
      if (status === 'required' && !isDeferred(userId())) view.open();
      if (status === 'accepted') forgetDismissal(userId());
    }

    function open() {
      if (status === 'required' && current(revision)) view.open();
    }

    function later() {
      const id = userId();
      if (id && current(revision) && status === 'required') {
        deferredHere.add(id);
        try { storage?.setItem(DEFER_KEY, deferredValue(id)); }
        catch (_error) { /* Never persist acceptance on the client. */ }
      }
      view.close();
    }

    async function accept(confirmed) {
      const token = revision;
      if (confirmed !== true || status !== 'required' || busy || !current(token)) return false;
      const client = context.client;
      const lang = selectedLanguage();
      busy = true;
      submitError = false;
      render();
      try {
        const { data, error } = await client.rpc('rentulo_accept_terms', {
          p_terms_version: TERMS_VERSION,
          p_privacy_version: PRIVACY_VERSION,
          p_language: lang,
          p_confirmed: true
        });
        if (!current(token)) return false;
        if (error || data !== true) throw new Error('Acceptance not confirmed');
        status = 'accepted';
        forgetDismissal(userId());
        view.close();
        return true;
      } catch (_error) {
        if (current(token)) submitError = true;
        return false;
      } finally {
        if (current(token)) {
          busy = false;
          render();
        }
      }
    }

    function languageChanged() {
      if (context) {
        view.resetConfirmation();
        render();
      }
    }

    return { refresh, reset, open, later, accept, forgetDismissal, languageChanged,
      retry: () => context ? refresh(context) : Promise.resolve() };
  }

  function createBrowserView(doc) {
    let banner, dialog, checkbox, acceptButton, errorMessage, action, notice;
    let controller;
    let model = { status: 'hidden', busy: false, language: 'cs' };

    function ensure() {
      if (banner) return;
      banner = doc.createElement('section');
      banner.className = 'rentulo-terms-notice';
      banner.hidden = true;
      banner.setAttribute('aria-live', 'polite');
      notice = doc.createElement('span');
      action = doc.createElement('button');
      action.type = 'button';
      banner.append(notice, action);
      const header = doc.querySelector('body > header');
      if (header) header.after(banner);
      else doc.body.prepend(banner);

      dialog = doc.createElement('dialog');
      dialog.className = 'rentulo-terms-dialog';
      dialog.setAttribute('aria-labelledby', 'rentuloTermsTitle');
      dialog.setAttribute('aria-describedby', 'rentuloTermsSummary');
      // All dynamic copy is inserted as textContent below, never HTML.
      dialog.innerHTML = `
        <h2 id="rentuloTermsTitle" data-terms-copy="title" tabindex="-1"></h2>
        <p id="rentuloTermsSummary" data-terms-copy="summary"></p>
        <p data-terms-copy="next"></p>
        <div class="rentulo-terms-links">
          <a href="obchodni-podminky.html" target="_blank" rel="noopener noreferrer" data-terms-copy="terms"></a>
          <a href="ochrana-osobnich-udaju.html" target="_blank" rel="noopener noreferrer" data-terms-copy="privacy"></a>
        </div>
        <label class="rentulo-terms-confirmation">
          <input type="checkbox" autocomplete="off" />
          <span data-terms-copy="consent"></span>
        </label>
        <p class="rentulo-terms-error" role="alert" hidden></p>
        <div class="rentulo-terms-actions">
          <button type="button" class="rentulo-terms-later" data-terms-copy="later"></button>
          <button type="button" class="rentulo-terms-accept" disabled></button>
        </div>`;
      doc.body.append(dialog);
      checkbox = dialog.querySelector('input');
      acceptButton = dialog.querySelector('.rentulo-terms-accept');
      errorMessage = dialog.querySelector('.rentulo-terms-error');
      action.addEventListener('click', () => {
        if (model.status === 'error') void controller.retry();
        else controller.open();
      });
      checkbox.addEventListener('change', updateButton);
      acceptButton.addEventListener('click', () => void controller.accept(checkbox.checked));
      dialog.querySelector('.rentulo-terms-later').addEventListener('click', () => controller.later());
      dialog.addEventListener('cancel', event => { event.preventDefault(); controller.later(); });
    }

    function updateButton() {
      checkbox.disabled = model.busy;
      acceptButton.disabled = model.busy || !checkbox.checked || model.status !== 'required';
      acceptButton.textContent = TEXT[model.language][model.busy ? 'saving' : 'accept'];
    }

    return {
      connect(value) { controller = value; },
      render(nextModel) {
        model = nextModel;
        if (model.status === 'hidden' || model.status === 'accepted' || model.status === 'checking') {
          if (banner) banner.hidden = true;
          return;
        }
        ensure();
        const copy = TEXT[model.language];
        banner.lang = dialog.lang = model.language;
        banner.hidden = false;
        notice.textContent = copy[model.status === 'error' ? 'statusError' : 'notice'];
        action.textContent = copy[model.status === 'error' ? 'retry' : 'open'];
        dialog.querySelectorAll('[data-terms-copy]').forEach(element => {
          element.textContent = copy[element.dataset.termsCopy];
        });
        errorMessage.textContent = copy.submitError;
        errorMessage.hidden = !model.submitError;
        updateButton();
      },
      resetConfirmation() {
        if (checkbox) { checkbox.checked = false; updateButton(); }
      },
      open() {
        if (!dialog || dialog.open || model.status !== 'required') return;
        checkbox.checked = false;
        updateButton();
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        dialog.querySelector('h2').focus();
      },
      close() {
        if (!dialog?.open) return;
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
        checkbox.checked = false;
      }
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createController, TEXT, TERMS_VERSION, PRIVACY_VERSION, DEFER_KEY };
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    let storage;
    try { storage = window.sessionStorage; } catch (_error) { /* Optional. */ }
    const view = createBrowserView(document);
    const controller = createController(view, storage);
    view.connect(controller);
    window.rentuloTermsAcceptance = controller;
    document.addEventListener('rentuloLanguageChanged', controller.languageChanged);
  }
})();
