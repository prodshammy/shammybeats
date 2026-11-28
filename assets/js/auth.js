// Buyer accounts: email/password + optional Google, saved (favorited) beats.
// Does nothing unless assets/js/auth-config.js has real Supabase keys.
(function () {
  const cfg = window.AUTH_CONFIG || {};
  const SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js";

  function isSet(v) {
    return typeof v === "string" && v.trim() !== "" && !/^YOUR_/i.test(v.trim());
  }
  const enabled = isSet(cfg.url) && isSet(cfg.anonKey);
  if (!enabled) return; // feature stays hidden

  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const state = { client: null, session: null, favs: new Set(), favsLoaded: false };
  const listeners = [];

  function show(el, on) {
    if (on) el.removeAttribute("hidden");
    else el.setAttribute("hidden", "");
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (window.supabase && window.supabase.createClient) return resolve();
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Could not load sign-in library"));
      document.head.appendChild(s);
    });
  }

  function pageUrl() {
    return window.location.href.split("#")[0].split("?")[0];
  }

  function accountHref() {
    const a = document.querySelector("[data-account-link]");
    return a ? a.getAttribute("href") : "account/";
  }

  // ---------- toast ----------
  function toast(msg) {
    const t = document.querySelector(".toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2200);
  }

  // ---------- modal ----------
  let modal, modeSignIn = true;
  function buildModal() {
    modal = document.createElement("div");
    modal.className = "auth-modal";
    modal.hidden = true;
    modal.innerHTML = `
      <div class="auth-backdrop" data-auth-close></div>
      <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button type="button" class="auth-x" data-auth-close aria-label="Close">&times;</button>
        <h2 class="auth-title rgb-fringe" id="auth-title">Sign in</h2>
        <p class="auth-note" data-auth-note></p>
        <button type="button" class="btn btn-page auth-google" data-auth-google hidden>Continue with Google</button>
        <p class="auth-or" data-auth-or hidden>or</p>
        <form class="auth-form" novalidate>
          <label class="auth-label" for="auth-email">Email</label>
          <input class="auth-input" id="auth-email" type="email" autocomplete="email" required>
          <label class="auth-label" for="auth-pass">Password</label>
          <input class="auth-input" id="auth-pass" type="password" autocomplete="current-password" minlength="6" required>
          <p class="auth-msg" data-auth-msg role="status"></p>
          <button type="submit" class="btn btn-buy auth-submit">Sign in</button>
        </form>
        <p class="auth-switch">
          <button type="button" class="auth-link" data-auth-toggle>Need an account? Sign up</button>
          <button type="button" class="auth-link" data-auth-reset>Forgot password?</button>
        </p>
      </div>`;
    document.body.appendChild(modal);

    modal.addEventListener("click", (e) => {
      if (e.target.closest("[data-auth-close]")) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hidden) closeModal();
    });
    modal.querySelector("[data-auth-toggle]").addEventListener("click", () => setMode(!modeSignIn));
    modal.querySelector("[data-auth-reset]").addEventListener("click", onReset);
    modal.querySelector("form").addEventListener("submit", onSubmit);
    const g = modal.querySelector("[data-auth-google]");
    if (cfg.googleEnabled) {
      show(g, true);
      show(modal.querySelector("[data-auth-or]"), true);
      g.addEventListener("click", onGoogle);
    }
  }

  function setMsg(text, kind) {
    const el = modal.querySelector("[data-auth-msg]");
    el.textContent = text || "";
    el.className = "auth-msg" + (kind ? " " + kind : "");
  }

  function setMode(signIn) {
    modeSignIn = signIn;
    modal.querySelector(".auth-title").textContent = signIn ? "Sign in" : "Create account";
    modal.querySelector(".auth-submit").textContent = signIn ? "Sign in" : "Sign up";
    modal.querySelector("[data-auth-toggle]").textContent = signIn ? "Need an account? Sign up" : "Have an account? Sign in";
    modal.querySelector("#auth-pass").setAttribute("autocomplete", signIn ? "current-password" : "new-password");
    show(modal.querySelector("[data-auth-reset]"), signIn);
    setMsg("");
  }

  let lastFocus = null;
  function openModal(note, signUp) {
    if (!modal) buildModal();
    lastFocus = document.activeElement;
    setMode(!signUp);
    modal.querySelector("[data-auth-note]").textContent = note || "Optional. Saves your favorite beats. You can always browse and buy without an account.";
    modal.hidden = false;
    document.body.classList.add("auth-open");
    setTimeout(() => modal.querySelector("#auth-email").focus(), 30);
  }
  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove("auth-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function friendly(err) {
    const m = (err && err.message) || "Something went wrong";
    if (/invalid login/i.test(m)) return "Wrong email or password.";
    if (/already registered|already been registered/i.test(m)) return "That email already has an account. Try signing in.";
    if (/email not confirmed/i.test(m)) return "Confirm your email first (check your inbox), then sign in.";
    if (/password/i.test(m) && /6/.test(m)) return "Password needs at least 6 characters.";
    return m;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const email = modal.querySelector("#auth-email").value.trim();
    const password = modal.querySelector("#auth-pass").value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg("Enter a valid email.", "err");
    if (password.length < 6) return setMsg("Password needs at least 6 characters.", "err");
    const btn = modal.querySelector(".auth-submit");
    btn.disabled = true;
    setMsg("Working...", "");
    try {
      if (modeSignIn) {
        const { error } = await state.client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        closeModal();
        toast("Signed in");
      } else {
        const { data, error } = await state.client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: pageUrl() },
        });
        if (error) throw error;
        if (data && data.session) {
          closeModal();
          toast("Account created");
        } else {
          setMsg("Check your email to confirm your account, then sign in.", "ok");
        }
      }
    } catch (err) {
      setMsg(friendly(err), "err");
    } finally {
      btn.disabled = false;
    }
  }

  async function onReset() {
    const email = modal.querySelector("#auth-email").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg("Type your email above first, then tap Forgot password.", "err");
    const { error } = await state.client.auth.resetPasswordForEmail(email, { redirectTo: pageUrl() });
    setMsg(error ? friendly(error) : "Password reset email sent. Check your inbox.", error ? "err" : "ok");
  }

  async function onGoogle() {
    const { error } = await state.client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: pageUrl() },
    });
    if (error) setMsg(friendly(error), "err");
  }

  // ---------- favorites ----------
  async function loadFavs() {
    state.favs = new Set();
    state.favsLoaded = false;
    if (state.session) {
      const { data, error } = await state.client.from("favorites").select("beat_id");
      if (!error && Array.isArray(data)) data.forEach((r) => state.favs.add(r.beat_id));
      state.favsLoaded = !error;
    }
    paintHearts();
  }

  function paintHearts() {
    $$("[data-fav-id]").forEach((btn) => {
      const on = state.favs.has(btn.getAttribute("data-fav-id"));
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.classList.toggle("is-fav", on);
      btn.setAttribute("title", on ? "Remove from saved beats" : "Save this beat");
    });
    emit();
  }

  async function toggleFav(id) {
    if (!state.session) {
      openModal("Sign in to save beats. Browsing and buying never need an account.");
      return;
    }
    const was = state.favs.has(id);
    if (was) state.favs.delete(id);
    else state.favs.add(id);
    paintHearts();
    const q = state.client.from("favorites");
    const { error } = was ? await q.delete().eq("beat_id", id) : await q.insert({ beat_id: id });
    if (error) {
      // roll back
      if (was) state.favs.add(id);
      else state.favs.delete(id);
      paintHearts();
      toast("Could not save. Try again.");
    } else {
      toast(was ? "Removed from saved" : "Saved to your account");
    }
  }

  // ---------- chrome (header bar, hearts, account page) ----------
  function paintChrome() {
    const signedIn = !!state.session;
    $$("[data-auth-signed-out]").forEach((el) => show(el, !signedIn));
    $$("[data-auth-signed-in]").forEach((el) => show(el, signedIn));
    $$("[data-account-email]").forEach((el) => (el.textContent = signedIn ? state.session.user.email : ""));
  }

  function emit() {
    listeners.forEach((fn) => {
      try { fn(state); } catch (_) {}
    });
  }

  // account page: render saved beats
  function initAccountPage() {
    const root = document.querySelector("[data-account-page]");
    if (!root) return;
    const list = root.querySelector("[data-saved-list]");
    const empty = root.querySelector("[data-saved-empty]");
    const store = window.BEAT_STORE || { beats: [] };
    const byId = new Map((store.beats || []).map((b) => [b.id, b]));
    show(root.querySelector("[data-account-off]"), false);
    show(root.querySelector("[data-account-main]"), true);

    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    }
    function render() {
      paintChrome();
      if (!state.session) return;
      const ids = Array.from(state.favs).filter((id) => byId.has(id));
      list.innerHTML = ids
        .map((id) => {
          const b = byId.get(id);
          const href = "../beats/" + encodeURIComponent(id) + "/";
          return `<article class="saved-card">
            <a class="saved-cover" href="${href}"><img src="../${esc(b.cover)}" alt="${esc(b.title)} cover art" loading="lazy"></a>
            <div class="saved-body">
              <a class="saved-title rgb-fringe" href="${href}">${esc(b.title)}</a>
              <span class="saved-meta">${esc(b.bpm)} BPM &middot; ${esc(b.key)}</span>
              <button type="button" class="fav-btn fav-inline is-fav" data-fav-id="${esc(id)}" aria-pressed="true" aria-label="Remove ${esc(b.title)} from saved beats">${HEART}<span>Saved</span></button>
            </div>
          </article>`;
        })
        .join("");
      show(empty, state.favsLoaded && ids.length === 0);
    }
    listeners.push(render);
    root.querySelector("[data-signout]").addEventListener("click", async () => {
      await state.client.auth.signOut();
      toast("Signed out");
    });
    root.querySelector("[data-account-signin]").addEventListener("click", () => openModal());
  }

  const HEART = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';

  function wireStaticHearts() {
    $$("[data-fav-id]").forEach((btn) => {
      if (btn.querySelector("svg")) return;
      btn.insertAdjacentHTML("afterbegin", HEART);
    });
  }

  async function init() {
    // reveal hearts / header controls now that the feature is on
    $$("[data-auth-feature]").forEach((el) => show(el, true));
    wireStaticHearts();

    document.addEventListener("click", (e) => {
      const open = e.target.closest("[data-auth-open]");
      if (open) {
        e.preventDefault();
        openModal(null, open.getAttribute("data-auth-open") === "signup");
        return;
      }
      const fav = e.target.closest("[data-fav-id]");
      if (fav) {
        e.preventDefault();
        e.stopPropagation();
        toggleFav(fav.getAttribute("data-fav-id"));
      }
    });

    try {
      await loadScript(SUPABASE_JS);
    } catch (err) {
      $$("[data-auth-feature]").forEach((el) => show(el, false));
      return;
    }
    state.client = window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });

    initAccountPage();

    const { data } = await state.client.auth.getSession();
    state.session = (data && data.session) || null;
    paintChrome();
    await loadFavs();

    state.client.auth.onAuthStateChange((event, session) => {
      const hadUser = !!(state.session && state.session.user);
      state.session = session || null;
      paintChrome();
      if (!!state.session !== hadUser || event === "SIGNED_IN") loadFavs();
    });
  }

  window.ShammyAuth = { state, openModal };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
