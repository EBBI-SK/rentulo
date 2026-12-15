(function () {
  let verifiedUserPromise = null;
  let verificationGeneration = 0;

  function getSupabaseClient() {
    if (window.rentuloSupabase) {
      return window.rentuloSupabase;
    }

    if (typeof rentuloSupabase !== "undefined") {
      return rentuloSupabase;
    }

    return null;
  }

  function clearLegacyAuthState() {
    try {
      localStorage.removeItem("rentuloUser");
      localStorage.removeItem("rentuloLoggedIn");
    } catch (error) {
      // Legacy cleanup must never interrupt a valid Supabase session.
    }
  }

  function redirectToLogin() {
    if (typeof navClearInitialStatus === "function") navClearInitialStatus();
    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    const returnTo = currentPage + window.location.search + window.location.hash;

    window.location.replace(
      "prihlaseni.html?returnTo=" + encodeURIComponent(returnTo)
    );
  }

  async function verifySupabaseUser(generation) {
    try {
      if (typeof navGetVerifiedUser === "function") {
        const user = await navGetVerifiedUser();
        if (generation !== verificationGeneration ||
            (typeof navIsAuthReady === "function" && !navIsAuthReady())) return null;

        if (!user) {
          clearLegacyAuthState();
          redirectToLogin();
          return null;
        }

        clearLegacyAuthState();
        return user;
      }

      const supabaseClient = getSupabaseClient();
      if (!supabaseClient || !supabaseClient.auth) {
        clearLegacyAuthState();
        redirectToLogin();
        return null;
      }
      const { data, error } = await supabaseClient.auth.getUser();
      if (generation !== verificationGeneration) return null;
      const user = data && data.user ? data.user : null;

      if (error || !user) {
        clearLegacyAuthState();
        redirectToLogin();
        return null;
      }

      clearLegacyAuthState();
      return user;
    } catch (error) {
      if (generation !== verificationGeneration) return null;
      console.error("Ověření přihlášení se nezdařilo:", error);
      clearLegacyAuthState();
      redirectToLogin();
      return null;
    }
  }

  function requireUser() {
    if (!verifiedUserPromise) {
      verifiedUserPromise = verifySupabaseUser(verificationGeneration);
    }

    return verifiedUserPromise;
  }

  window.rentuloAuthGuard = {
    requireUser: requireUser,
    invalidate: function () {
      verificationGeneration += 1;
      verifiedUserPromise = null;
    },
    clearLegacyAuthState: clearLegacyAuthState
  };
})();
