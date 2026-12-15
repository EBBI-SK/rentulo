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

test("guard invalidation discards the previous account's cached verification", async () => {
  const state = createSandbox();
  const guard = state.sandbox.window.rentuloAuthGuard;
  const first = guard.requireUser();
  assert.equal((await first).id, "user-1");
  state.sandbox.navGetVerifiedUser = async () => ({ id: "user-2" });
  guard.invalidate();
  const second = guard.requireUser();
  assert.notStrictEqual(first, second);
  assert.equal((await second).id, "user-2");
  assert.deepEqual(state.redirects, []);
});

test("an obsolete guard request cannot return an old account or redirect a newer one", async () => {
  const state = createSandbox();
  let finishOldRequest;
  state.sandbox.navGetVerifiedUser = () => new Promise(resolve => { finishOldRequest = resolve; });
  const guard = state.sandbox.window.rentuloAuthGuard;
  const obsolete = guard.requireUser();
  guard.invalidate();
  state.sandbox.navGetVerifiedUser = async () => ({ id: "user-2" });
  assert.equal((await guard.requireUser()).id, "user-2");
  finishOldRequest(null);
  assert.equal(await obsolete, null);
  assert.deepEqual(state.redirects, [], "obsolete guest result must not redirect the new user");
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
  const elements = new Map();
  const timers = new Map();
  let now = 0;
  let timerId = 0;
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
      setTimeout(callback, delay) {
        const id = ++timerId;
        timers.set(id, { callback, at: now + delay, delay });
        return id;
      },
      clearTimeout(id) { timers.delete(id); },
      location: { pathname: `/${page}.html`, search: "?check=1", hash: "#section", replace(url) { trace.push(url); }, reload() { trace.push("reload"); } }
    },
    document: {
      readyState: "loading",
      body: {
        dataset: { navigationPage: page, ...(protectedPage ? { authRequired: "true" } : {}) },
        setAttribute(name) {
          if (name === "data-auth-pending") pending = true;
          else assert.equal(name, "data-auth-verifying");
        },
        removeAttribute(name) {
          if (name === "data-auth-verifying") return;
          assert.equal(name, "data-auth-pending");
          pending = false;
          trace.push("reveal");
        },
        prepend(element) { elements.set(element.id, element); }
      },
      getElementById(id) { return elements.get(id) || (id === "rentuloSharedTheme" ? {} : id === "mainNav" ? nav : null); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement() {
        const children = { p: { textContent: "" }, button: { textContent: "", hidden: true,
          addEventListener(name, callback) { this[name] = callback; } } };
        return { attributes: {}, querySelector(selector) { return children[selector]; },
          setAttribute(name, value) { this.attributes[name] = value; },
          remove() { elements.delete(this.id); } };
      },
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
    get status() { return elements.get("rentuloAuthStatus"); },
    advance(milliseconds) {
      const end = now + milliseconds;
      while (true) {
        const due = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        const [id, timer] = due;
        timers.delete(id);
        now = timer.at;
        timer.callback();
      }
      now = end;
    },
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
  state.finishAuth({ data: { user: state.user }, error: Object.assign(new Error("expired session"), { status: 401 }) });
  await initialization;
  state.authEvent("INITIAL_SESSION", { user: state.user });
  assert.deepEqual(state.trace, ["guest-menu", "reveal"]);
  assert.equal(state.sandbox.navIsLoggedIn(), false);
});

test("Supabase's missing-session result is a verified guest, not a connection error", async () => {
  const state = createNavigationSandbox("uvod");
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: null }, error: { name: "AuthSessionMissingError", status: 400 } });
  await initialization;
  assert.equal(state.sandbox.navIsAuthReady(), true);
  assert.equal(state.status, undefined);
  assert.deepEqual(state.trace, ["guest-menu", "reveal"]);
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
    state.sandbox.window.rentuloInitialPage = {
      ready: new Promise(() => {}),
      showLoading() { state.trace.push("localized-loading"); }
    };
    const initialization = state.sandbox.initializeSharedNavigation();
    state.finishAuth({ data: { user: state.user }, error: null });
    state.finishLanguage();
    await tick();
    assert.equal(state.pending, true);
    state.advance(2000);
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

for (const [page, protectedPage] of [["uvod", false], ["nastaveni", true]]) {
  test(`${page}: slow auth shows a translated status, times out safely and ignores a late user`, async () => {
    const state = createNavigationSandbox(page, protectedPage);
    state.sandbox.localStorage.getItem = () => "sk";
    const initialization = state.sandbox.initializeSharedNavigation();
    state.advance(1000);
    assert.equal(state.pending, true);
    assert.equal(state.status.querySelector("p").textContent, "Načítavam stránku…");
    assert.equal(state.status.querySelector("button").hidden, true);
    assert.deepEqual(state.trace, []);
    state.advance(9000);
    await initialization;
    assert.equal(state.pending, true, "neither account content nor a guessed guest view may be revealed");
    assert.equal(state.sandbox.navIsAuthReady(), false);
    assert.equal(state.status.attributes.role, "alert");
    assert.match(state.status.querySelector("p").textContent, /Prihlásenie sa nepodarilo overiť/);
    assert.equal(state.status.querySelector("button").hidden, false);
    assert.equal(state.status.querySelector("button").textContent, "Skúsiť znova");
    assert.deepEqual(state.trace, [], "a temporary outage must not redirect to login");
    state.finishAuth({ data: { user: state.user }, error: null });
    await tick();
    assert.equal(state.sandbox.navGetCurrentUser(), null, "late response cannot revive an expired attempt");
    assert.equal(state.pending, true);
    assert.equal(state.status.attributes.role, "alert");
    state.status.querySelector("button").click();
    assert.deepEqual(state.trace, ["reload"], "retry restarts all page consumers at the same URL");
  });
}

test("an auth service error offers retry without exposing protected content or logging the user out", async () => {
  const state = createNavigationSandbox("nastaveni", true);
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: state.user }, error: { name: "AuthRetryableFetchError", status: 503 } });
  await initialization;
  assert.equal(state.pending, true);
  assert.equal(state.sandbox.navIsAuthReady(), false);
  assert.equal(state.status.attributes.role, "alert");
  assert.deepEqual(state.trace, []);
});

test("the initial status also covers a pending language and is removed before the page is revealed", async () => {
  const state = createNavigationSandbox("vysledky", false, true);
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: state.user }, error: null });
  await tick();
  state.advance(1000);
  assert.equal(state.pending, true);
  assert.equal(state.status.attributes.role, "status");
  state.finishLanguage();
  await initialization;
  assert.equal(state.status, undefined);
  assert.deepEqual(state.trace, ["user-menu", "reveal"]);
});

for (const [page, protectedPage] of [["nastaveni", true], ["detail", false]]) {
  test(`${page}: a real account switch hides the old view and reloads, while token refresh preserves it`, async () => {
    const state = createNavigationSandbox(page, protectedPage);
    const initialization = state.sandbox.initializeSharedNavigation();
    state.finishAuth({ data: { user: state.user }, error: null });
    await initialization;
    for (const event of ["TOKEN_REFRESHED", "SIGNED_IN"]) state.authEvent(event, { user: state.user });
    assert.deepEqual(state.trace, ["user-menu", "reveal"]);
    state.authEvent("SIGNED_IN", { user: { id: "second-account" } });
    assert.equal(state.pending, true);
    assert.equal(state.sandbox.navIsAuthReady(), false);
    assert.deepEqual(state.trace, ["user-menu", "reveal", "reload"]);
    if (protectedPage) {
      assert.equal(await state.sandbox.window.rentuloAuthGuard.requireUser(), null,
        "no old or unverified account may reach handlers during navigation");
      assert.deepEqual(state.trace, ["user-menu", "reveal", "reload"]);
    }
  });
}

test("a sign-out from another tab immediately hides account content and returns Home", async () => {
  const state = createNavigationSandbox("nastaveni", true);
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: state.user }, error: null });
  await initialization;
  state.authEvent("SIGNED_OUT", null);
  assert.equal(state.pending, true);
  assert.equal(await state.sandbox.window.rentuloAuthGuard.requireUser(), null);
  assert.deepEqual(state.trace, ["user-menu", "reveal", "index.html"]);
});

for (const page of ["prihlaseni", "registrace", "ucet-vytvoren"]) {
  test(`${page}: auth transitions keep the page's own login/recovery destination`, async () => {
    const state = createNavigationSandbox(page);
    const initialization = state.sandbox.initializeSharedNavigation();
    state.finishAuth({ data: { user: null }, error: null });
    await initialization;
    state.authEvent("SIGNED_IN", { user: state.user });
    state.authEvent("PASSWORD_RECOVERY", { user: state.user });
    assert.equal(state.pending, false);
    assert.deepEqual(state.trace, ["guest-menu", "reveal", "user-menu"]);
    assert.equal(state.sandbox.window.location.search, "?check=1");
    assert.equal(state.sandbox.window.location.hash, "#section");
  });
}

test("a recovery session received during initial language loading keeps its token and destination", async () => {
  const state = createNavigationSandbox("prihlaseni", false, true);
  state.sandbox.window.location.pathname = "/obnova-hesla.html";
  state.sandbox.window.location.search = "?returnTo=nastaveni.html";
  state.sandbox.window.location.hash = "#type=recovery";
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: null }, error: null });
  await tick();
  state.authEvent("PASSWORD_RECOVERY", { user: state.user });
  assert.deepEqual(state.trace, []);
  state.finishLanguage();
  await initialization;
  assert.deepEqual(state.trace, ["user-menu", "reveal"]);
  assert.equal(state.sandbox.window.location.search, "?returnTo=nastaveni.html");
  assert.equal(state.sandbox.window.location.hash, "#type=recovery");
});

test("the header logout retains a single Home redirect while hiding private content", async () => {
  const state = createNavigationSandbox("nastaveni", true);
  const initialization = state.sandbox.initializeSharedNavigation();
  state.finishAuth({ data: { user: state.user }, error: null });
  await initialization;
  state.sandbox.window.rentuloSupabase.auth.signOut = async () => { state.authEvent("SIGNED_OUT", null); };
  Object.defineProperty(state.sandbox.window.location, "href", { set(value) { state.trace.push("assign:" + value); } });
  await state.sandbox.navLogoutUser();
  assert.equal(state.pending, true);
  assert.deepEqual(state.trace, ["user-menu", "reveal", "assign:index.html"]);
});
