/* Mobile-only presentation. Never modify provider status, consent, hidden,
   disabled, return URLs, or execute provider operations. */
(function () {
  'use strict';
  const html = document.documentElement;
  if (html.dataset.rentuloMobilePage !== 'nastaveni.html') return;
  const content = document.getElementById('settingsContent');
  const identity = document.getElementById('identitySettingsSection');
  const payouts = document.getElementById('connectSettingsSection');
  if (!content || !identity || !payouts) return;

  const callbackView = () => {
    const params = new URLSearchParams(location.search);
    if (params.get('didit') === 'return' || params.has('verificationSessionId')) return 'identity';
    if (['return', 'refresh'].includes(params.get('connect'))) return 'payouts';
    return '';
  };
  // Capture callback intent before the original scripts consume the query.
  let pendingView = callbackView();
  let previousHash = location.hash;
  function syncView() {
    const hash = location.hash;
    if (hash !== previousHash) pendingView = '';
    previousHash = hash;
    const view = callbackView() || pendingView ||
      (hash === '#identitySettingsSection' ? 'identity' : hash === '#connectSettingsSection' ? 'payouts' : '');
    if (view) html.dataset.rentuloVerificationView = view;
    else delete html.dataset.rentuloVerificationView;
  }
  function onNavigation() {
    pendingView = '';
    syncView();
  }
  syncView();
  window.addEventListener('hashchange', onNavigation);
  window.addEventListener('popstate', onNavigation);
  window.addEventListener('pageshow', syncView);
  // Existing identity-settings.js moves its return link between these cards
  // and updates the hash with history.replaceState (no hashchange event).
  // Observe only these cards and settings loading, not the entire document.
  const observer = new MutationObserver(syncView);
  observer.observe(content, { attributes: true, attributeFilter: ['hidden'] });
  for (const card of [identity, payouts]) {
    observer.observe(card, { childList: true, attributes: true, attributeFilter: ['hidden', 'style'] });
  }
})();
