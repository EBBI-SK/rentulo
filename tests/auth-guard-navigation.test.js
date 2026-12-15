"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const PROJECT_ROOT = path.resolve(__dirname, "..");
const AUTH_GUARD_PATH = path.join(PROJECT_ROOT, "js", "auth-guard.js");

function authGuardSource() {
  return fs.readFileSync(AUTH_GUARD_PATH, "utf8");
}

function createSandbox(options = {}) {
  let fallbackGetUserCalls = 0;
  let navigationGetUserCalls = 0;
  const removedKeys = [];
  const redirects = [];
  const user = { id: "user-1", email: "user@example.com" };

  const sandbox = {
    window: {
      rentuloSupabase: {
        auth: {
          async getUser() {
            fallbackGetUserCalls += 1;
            return { data: { user }, error: null };
          }
        }
      },
      location: {
        pathname: "/nastaveni.html",
        search: "",
        hash: "",
        replace(url) {
          redirects.push(url);
        }
      }
    },
    localStorage: {
      removeItem(key) {
        if (options.storageThrows) {
          throw new Error("localStorage unavailable");
        }

        removedKeys.push(key);
      }
    },
    console
  };

  sandbox.window.window = sandbox.window;

  if (options.withNavigation !== false) {
    sandbox.navGetVerifiedUser = async function () {
      navigationGetUserCalls += 1;
      return user;
    };
  }

  vm.createContext(sandbox);
  vm.runInContext(authGuardSource(), sandbox);

  return {
    sandbox,
    user,
    removedKeys,
    redirects,
    getFallbackGetUserCalls: () => fallbackGetUserCalls,
    getNavigationGetUserCalls: () => navigationGetUserCalls
  };
}

test("auth guard reuses the shared navigation verification promise", async () => {
  const state = createSandbox();
  const firstPromise = state.sandbox.window.rentuloAuthGuard.requireUser();
  const secondPromise = state.sandbox.window.rentuloAuthGuard.requireUser();

  assert.strictEqual(firstPromise, secondPromise, "requireUser must cache one verification promise");

  const [firstUser, secondUser] = await Promise.all([firstPromise, secondPromise]);

  assert.equal(firstUser.id, state.user.id);
  assert.equal(secondUser.id, state.user.id);
  assert.equal(state.getNavigationGetUserCalls(), 1, "navigation verification must run once");
  assert.equal(state.getFallbackGetUserCalls(), 0, "Supabase fallback must not run when navigation verification exists");
  assert.deepEqual(state.redirects, []);
});

test("auth guard keeps direct Supabase verification as a fallback", async () => {
  const state = createSandbox({ withNavigation: false });

  const user = await state.sandbox.window.rentuloAuthGuard.requireUser();

  assert.equal(user.id, state.user.id);
  assert.equal(state.getNavigationGetUserCalls(), 0);
  assert.equal(state.getFallbackGetUserCalls(), 1, "fallback auth.getUser must still work");
  assert.deepEqual(state.redirects, []);
});

test("successful auth verification preserves the remember-login preference", async () => {
  const state = createSandbox();

  const user = await state.sandbox.window.rentuloAuthGuard.requireUser();

  assert.equal(user.id, state.user.id);
  assert.deepEqual(
    state.removedKeys,
    ["rentuloUser", "rentuloLoggedIn"],
    "legacy cleanup must not remove the active rentuloRememberLogin preference"
  );
});

test("blocked localStorage does not invalidate a verified user", async () => {
  const state = createSandbox({ storageThrows: true });

  const user = await state.sandbox.window.rentuloAuthGuard.requireUser();

  assert.equal(user.id, state.user.id);
  assert.equal(state.getNavigationGetUserCalls(), 1);
  assert.equal(state.getFallbackGetUserCalls(), 0);
  assert.deepEqual(
    state.redirects,
    [],
    "storage cleanup failure must not redirect a valid user to login"
  );
});

test("every HTML page using auth guard loads navigation first", () => {
  const htmlFiles = fs.readdirSync(PROJECT_ROOT)
    .filter((name) => name.endsWith(".html"));

  const guardedPages = [];

  htmlFiles.forEach((name) => {
    const source = fs.readFileSync(path.join(PROJECT_ROOT, name), "utf8");
    const authIndex = source.indexOf('src="js/auth-guard.js"');

    if (authIndex === -1) {
      return;
    }

    guardedPages.push(name);

    const navigationIndex = source.indexOf('src="js/navigation.js"');
    assert.notEqual(
      navigationIndex,
      -1,
      `${name} must load navigation.js when it uses auth-guard.js`
    );
    assert.ok(
      navigationIndex < authIndex,
      `${name} must load navigation.js before auth-guard.js`
    );
  });

  assert.ok(guardedPages.length > 0, "at least one protected HTML page must be checked");
});

// Exercise the real shared initializer and guard with a deliberately pending
// getUser() request. Only unrelated DOM presentation helpers are stubbed.
function createNavigationSandbox(page, protectedPage = false, languagePending = false) {
  const trace = [];
  const listeners = new Map();
  const user = { id: "verified-user", email: "test@example.invalid" };
  let finishAuth;
  let finishLanguage;
  const initialLanguage = languagePending ? new Promise(resolve => { finishLanguage = resolve; }) : undefined;
  let authCalls = 0;
  let authListener;
  let pending = true;
  let markup = "";
  const authResult = new Promise((resolve) => { finishAuth = resolve; });
  const nav = {
    classList: { toggle() {} },
    get innerHTML() { return markup; },
    set innerHTML(value) {
      markup = value;
      trace.push(value.includes('href="prihlaseni.html') ? "guest-menu" : "user-menu");
    }
  };
  const sandbox = {
    console: { warn() {}, error() {} },
    window: {
      rentuloSupabase: {
        auth: {
          getUser() { authCalls += 1; return authResult; },
          onAuthStateChange(callback) { authListener = callback; }
        }
      },
      rentuloInitialLanguageReady: initialLanguage,
      setTimeout, clearTimeout,
      location: { pathname: `/${page}.html`, search: "?check=1", hash: "#section", replace(url) { trace.push(url); }, reload() { trace.push("reload"); } }
    },
    document: {
      readyState: "loading",
      body: {
        dataset: { navigationPage: page, ...(protectedPage ? { authRequired: "true" } : {}) },
        removeAttribute(name) {
          assert.equal(name, "data-auth-pending");
          pending = false;
          trace.push("reveal");
        }
      },
      getElementById(id) { return id === "rentuloSharedTheme" ? {} : id === "mainNav" ? nav : null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement() { return {}; },
      head: { appendChild() {} },
      addEventListener(name, callback) {
        if (!listeners.has(name)) listeners.set(name, []);
        listeners.get(name).push(callback);
      }
    },
    localStorage: { getItem() { return "cs"; }, removeItem() {} },
    URL, URLSearchParams
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(PROJECT_ROOT, "js", "navigation.js"), "utf8"), sandbox);
  if (protectedPage) vm.runInContext(authGuardSource(), sandbox);
  for (const helper of ["renderSharedBranding", "navEnsureLanguageStyles", "navBindGlobalDropdownDismissal",
    "navInjectStyles", "navSetupSharedMobileNavigation", "navEnsureMobilePinShortcut", "navRenderCreditFooter",
    "navEnableFocusInputTracking", "navSetupContextBackLinks", "navLoadProfileSummary", "navLoadNotificationCountFromSupabase"]) {
    sandbox[helper] = () => {};
  }
  sandbox.navMobileProfileSummary = () => "<div>Profile</div>";
  sandbox.navProfileControl = () => "<button>Account</button>";
  sandbox.navMobileAccountMenu = () => "";
  sandbox.navMobileLogoutControl = () => "";
  sandbox.navLanguageControl = () => "";
  sandbox.navPinLink = () => "";
  return {
    sandbox, user, trace, finishAuth, finishLanguage,
    get pending() { return pending; },
    get calls() { return authCalls; },
    languageChanged() { for (const callback of listeners.get("rentuloLanguageChanged") || []) callback(); },
    authEvent(event, session) { authListener(event, session); }
  };
}

const tick = () => new Promise(resolve => setImmediate(resolve));

for (const [page, protectedPage, signedIn] of [
  ["uvod", false, true], ["vysledky", false, true], ["detail", false, true],
  ["vysledky", false, false], ["detail", false, false],
  ["nastaveni", true, true], ["nastaveni", true, false]
]) {
  test(`${page}: first visible render waits for verified ${signedIn ? "user" : "guest"} state`, async () => {
    const state = createNavigationSandbox(page, protectedPage);
    const initialization = state.sandbox.initializeSharedNavigation();
    const otherConsumer = protectedPage
      ? state.sandbox.window.rentuloAuthGuard.requireUser()
      : state.sandbox.navGetVerifiedUser();
    state.sandbox.renderSharedNavigation(page);
    state.languageChanged();
    await tick();
    assert.deepEqual(state.trace, [], "no incorrect menu or reveal during verification");
    assert.equal(state.pending, true);
    assert.equal(state.calls, 1, "all consumers share one authoritative getUser call");
    state.finishAuth({ data: { user: signedIn ? state.user : null }, error: null });
    await Promise.all([initialization, otherConsumer]);
    if (protectedPage && !signedIn) {
      assert.deepEqual(state.trace, ["prihlaseni.html?returnTo=" + encodeURIComponent("nastaveni.html?check=1#section")]);
      assert.equal(state.pending, true, "guest must never see the protected page");
    } else {
      assert.deepEqual(state.trace, [signedIn ? "user-menu" : "guest-menu", "reveal"]);
      assert.equal(state.pending, false);
      // A stale local session event must not undo the already verified state.
      state.authEvent("INITIAL_SESSION", signedIn ? null : { user: state.user });
      assert.equal(state.sandbox.navIsLoggedIn(), signedIn);
      assert.equal(state.trace.length, 2);
    }
  });
}

test("failed verification reveals the public guest view without trusting a stale session", async () => {
  const state = createNavigationSandbox("vysledky");
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: state.user }, error: new Error("expired session") });
  await initialization;
  state.authEvent("INITIAL_SESSION", { user: state.user });
  assert.deepEqual(state.trace, ["guest-menu", "reveal"]);
  assert.equal(state.sandbox.navIsLoggedIn(), false);
});

test("every web template starts with the shared visibility gate and correct guest fallback", () => {
  const css = fs.readFileSync(path.join(PROJECT_ROOT, "css", "rentulo-theme.css"), "utf8");
  assert.match(css, /body\[data-auth-pending\]\s*\{\s*visibility:\s*hidden;/);
  const files = fs.readdirSync(PROJECT_ROOT).filter(name => name.endsWith(".html"));
  assert.equal(files.length, 18);
  let protectedCount = 0;
  for (const name of files) {
    const html = fs.readFileSync(path.join(PROJECT_ROOT, name), "utf8");
    const body = html.match(/<body\b[^>]*>/i)[0];
    const head = html.slice(0, html.indexOf("</head>"));
    const guarded = html.includes('src="js/auth-guard.js"');
    assert.match(body, /\bdata-auth-pending\b/, name);
    assert.equal((head.match(/id="rentuloSharedTheme"/g) || []).length, 1, name);
    assert.equal(body.includes('data-auth-required="true"'), guarded, name);
    const noJsFallback = /<noscript><style>body\[data-auth-pending\]\s*\{\s*visibility:\s*visible;\s*\}<\/style><\/noscript>/;
    if (guarded) {
      protectedCount++;
      assert.doesNotMatch(head, noJsFallback, name);
    } else {
      assert.match(head, noJsFallback, name);
    }
  }
  assert.equal(protectedCount, 6);
});

test("detail and history do not duplicate shared initial navigation", () => {
  for (const filename of ["detail-page.js", "history-page.js"]) {
    const source = fs.readFileSync(path.join(PROJECT_ROOT, "js", filename), "utf8");
    assert.doesNotMatch(source, /\brenderSharedNavigation\s*\(/, filename);
  }
});

for (const languageFirst of [true, false]) {
  test(`initial reveal waits for both verified auth and initial language (${languageFirst ? "language" : "auth"} first)`, async () => {
    const state = createNavigationSandbox("vysledky", false, true);
    const initialization = state.sandbox.initializeSharedNavigation();
    const verify = () => state.finishAuth({ data: { user: state.user }, error: null });
    const translate = () => { state.languageChanged(); state.finishLanguage(); };
    if (languageFirst) translate(); else verify();
    await tick();
    state.sandbox.renderSharedNavigation("vysledky");
    assert.deepEqual(state.trace, [], "no premature render or reveal when only one prerequisite is ready");
    assert.equal(state.pending, true);
    assert.equal(state.calls, 1, "auth verification starts without waiting for the dictionary");
    if (languageFirst) verify(); else translate();
    await initialization;
    assert.deepEqual(state.trace, ["user-menu", "reveal"]);
    assert.equal(state.pending, false);
    state.languageChanged();
    assert.deepEqual(state.trace, ["user-menu", "reveal", "user-menu"], "an intentional later language change still works");
  });
}

test("account change during initial language load restarts verification without revealing stale private data", async () => {
  const state = createNavigationSandbox("nastaveni", true, true);
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: state.user }, error: null });
  await tick();
  state.authEvent("INITIAL_SESSION", null);
  assert.deepEqual(state.trace, [], "unverified initial session must not override getUser");
  state.authEvent("SIGNED_OUT", null);
  state.languageChanged();
  state.finishLanguage();
  await initialization;
  assert.deepEqual(state.trace, ["reload"]);
  assert.equal(state.pending, true);
});


for (const page of ["vysledky", "detail"]) {
  test(`${page}: first reveal waits for the dynamic content as well as auth and language`, async () => {
    const state = createNavigationSandbox(page, false, true);
    let finishPage;
    state.sandbox.window.rentuloInitialPage = {
      ready: new Promise(resolve => { finishPage = resolve; }),
      showLoading() { assert.fail("Fast content must not show a loading screen"); }
    };
    const initialization = state.sandbox.initializeSharedNavigation();
    state.finishAuth({ data: { user: state.user }, error: null });
    state.finishLanguage();
    await tick();
    assert.equal(state.pending, true);
    assert.deepEqual(state.trace, []);
    finishPage();
    await initialization;
    assert.deepEqual(state.trace, ["user-menu", "reveal"]);
  });

  test(`${page}: a slow initial request shows the localized loading view before reveal`, async () => {
    const state = createNavigationSandbox(page, false, true);
    let timeout;
    state.sandbox.window.setTimeout = (callback, delay) => {
      assert.equal(delay, 2000);
      timeout = callback;
      return 1;
    };
    state.sandbox.window.clearTimeout = () => {};
    state.sandbox.window.rentuloInitialPage = {
      ready: new Promise(() => {}),
      showLoading() { state.trace.push("localized-loading"); }
    };
    const initialization = state.sandbox.initializeSharedNavigation();
    state.finishAuth({ data: { user: state.user }, error: null });
    state.finishLanguage();
    await tick();
    assert.equal(state.pending, true);
    timeout();
    await initialization;
    assert.deepEqual(state.trace, ["localized-loading", "user-menu", "reveal"]);
  });
}

test("account change during initial dynamic content load never reveals stale content", async () => {
  const state = createNavigationSandbox("detail", false, true);
  let finishPage;
  state.sandbox.window.rentuloInitialPage = {
    ready: new Promise(resolve => { finishPage = resolve; }),
    showLoading() { assert.fail("Unexpected loading fallback"); }
  };
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: state.user }, error: null });
  state.finishLanguage();
  await tick();
  state.authEvent("SIGNED_OUT", null);
  finishPage();
  await initialization;
  assert.deepEqual(state.trace, ["reload"]);
  assert.equal(state.pending, true);
});
