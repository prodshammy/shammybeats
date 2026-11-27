(function () {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  let toastTimer;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
  }

  function absoluteUrl(path) {
    try {
      return new URL(path, window.location.href).href;
    } catch (e) {
      return path;
    }
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {}
    document.body.removeChild(ta);
    return ok;
  }

  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-copy-link]");
    if (!btn) return;
    e.preventDefault();
    const path = btn.getAttribute("data-copy-link");
    const url = absoluteUrl(path);
    const ok = await copyText(url);
    btn.classList.add("copied");
    showToast(ok ? "Link copied" : "Copy failed");
    setTimeout(() => btn.classList.remove("copied"), 1600);
  });

  // Only one audio playing at a time
  const players = document.querySelectorAll("audio.player");
  players.forEach((audio) => {
    audio.addEventListener("play", () => {
      players.forEach((other) => {
        if (other !== audio && !other.paused) other.pause();
      });
    });
  });

  // Highlight card when landing on #anchor
  function highlightFromHash() {
    document.querySelectorAll(".beat-card.highlight").forEach((el) => {
      el.classList.remove("highlight");
    });
    const id = (location.hash || "").replace(/^#/, "");
    if (!id) return;
    const card = document.getElementById(id);
    if (card) {
      card.classList.add("highlight");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
  window.addEventListener("hashchange", highlightFromHash);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", highlightFromHash);
  } else {
    highlightFromHash();
  }
})();


// Live beat search on the catalog page only
(function () {
  const root = document.querySelector("[data-beat-search]");
  if (!root) return;

  const form = root.querySelector(".beat-search-form");
  const input = root.querySelector("#beat-search-q");
  const clearBtn = root.querySelector("[data-beat-search-clear]");
  const countEl = root.querySelector("[data-beat-search-count]");
  const emptyEl = document.querySelector("[data-beat-search-empty]");
  const chips = Array.from(root.querySelectorAll("[data-sampled-filter]"));
  const cards = Array.from(document.querySelectorAll("#beats .beat-card"));
  const FLAT_TO_SHARP = { db: "c#", eb: "d#", fb: "e", gb: "f#", ab: "g#", bb: "a#", cb: "b" };

  const beats = cards.map((card) => ({
    card,
    id: (card.id || "").toLowerCase(),
    title: (card.getAttribute("data-title") || "").toLowerCase(),
    bpm: Number(card.getAttribute("data-bpm")),
    key: card.getAttribute("data-key") || "",
    sampled: card.getAttribute("data-sampled") === "true",
  }));

  function normalizeAccidentals(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/sharps?/g, "#")
      .replace(/flats?/g, "b")
      .replace(/♯/g, "#")
      .replace(/♭/g, "b");
  }

  // Parse a key token or phrase ("F#min", "C# major", "f sharp m", "Ebmin").
  // A lone letter is not a key. Trailing "m" is minor only when it is the whole token.
  function parseKey(raw) {
    let s = normalizeAccidentals(raw).replace(/\s+/g, "");
    if (!s) return null;
    let mode = null;
    if (s === "major" || s === "maj") return { note: null, mode: "maj" };
    if (s === "minor" || s === "min") return { note: null, mode: "min" };
    if (/(major|maj)$/.test(s)) {
      mode = "maj";
      s = s.replace(/(major|maj)$/, "");
    } else if (/(minor|min)$/.test(s)) {
      mode = "min";
      s = s.replace(/(minor|min)$/, "");
    } else if (/^[a-g](?:#|b)?m$/.test(s)) {
      mode = "min";
      s = s.replace(/m$/, "");
    }
    const m = s.match(/^([a-g])(#|b)?$/);
    if (!m) return null;
    let note = m[1] + (m[2] || "");
    if (m[2] === "b") note = FLAT_TO_SHARP[m[1] + "b"] || note;
    return { note, mode };
  }

  // True only for unambiguous key tokens, not titles like "amalek" or a lone "a".
  function isKeyToken(token) {
    const s = normalizeAccidentals(token).replace(/\s+/g, "");
    return /^(?:[a-g](?:#|b)(?:major|maj|minor|min|m)?|[a-g](?:major|maj|minor|min|m)|major|maj|minor|min)$/.test(s);
  }

  function keysMatch(beatKey, queryKey) {
    const q = typeof queryKey === "string" ? parseKey(queryKey) : queryKey;
    const b = parseKey(beatKey);
    if (!q || !b) return false;
    if (q.note && q.note !== b.note) return false;
    if (q.mode && q.mode !== b.mode) return false;
    return !!(q.note || q.mode);
  }

  function parseBpmToken(token) {
    const m = String(token).match(/^(\d{2,3})\s*[-–—]\s*(\d{2,3})$/);
    if (m) {
      let a = Number(m[1]);
      let b = Number(m[2]);
      if (a > b) [a, b] = [b, a];
      return { bpm: a, bpmMax: b };
    }
    if (/^\d{2,3}$/.test(token)) return { bpm: Number(token), bpmMax: null };
    return null;
  }

  function parseQuery(raw) {
    const parsed = { text: "", bpm: null, bpmMax: null, keys: [], sampled: null };
    const rawTokens = String(raw || "").trim().split(/\s+/).filter(Boolean);
    if (!rawTokens.length) return parsed;
    const leftover = [];
    let i = 0;
    while (i < rawTokens.length) {
      const tok = rawTokens[i];
      const low = tok.toLowerCase();

      if (low === "unsampled" || low === "un-sampled") {
        parsed.sampled = "unsampled";
        i += 1;
        continue;
      }
      if (low === "sampled") {
        parsed.sampled = "sampled";
        i += 1;
        continue;
      }

      // "140-150" or "140–150"; also "140" "150" with a dash token is unlikely
      if (parsed.bpm == null) {
        const two = i + 1 < rawTokens.length ? `${tok}-${rawTokens[i + 1]}` : "";
        const three = i + 2 < rawTokens.length && /^[-–—]$/.test(rawTokens[i + 1])
          ? `${tok}-${rawTokens[i + 2]}`
          : "";
        const asRange = parseBpmToken(tok) && parseBpmToken(tok).bpmMax != null
          ? parseBpmToken(tok)
          : (three && parseBpmToken(three) && parseBpmToken(three).bpmMax != null ? parseBpmToken(three) : null);
        if (asRange) {
          parsed.bpm = asRange.bpm;
          parsed.bpmMax = asRange.bpmMax;
          i += three && asRange ? 3 : 1;
          continue;
        }
        const exact = parseBpmToken(tok);
        if (exact && exact.bpmMax == null) {
          parsed.bpm = exact.bpm;
          i += 1;
          continue;
        }
      }

      // Key phrases: "f sharp min", "c# major", "f#min", "eb min"
      const t1 = tok;
      const t2 = rawTokens[i + 1] || "";
      const t3 = rawTokens[i + 2] || "";
      const phrase3 = `${t1} ${t2} ${t3}`;
      const phrase2 = `${t1} ${t2}`;
      if (t3 && isKeyToken(phrase3)) {
        parsed.keys.push(parseKey(phrase3));
        i += 3;
        continue;
      }
      if (t2 && isKeyToken(phrase2)) {
        parsed.keys.push(parseKey(phrase2));
        i += 2;
        continue;
      }
      if (isKeyToken(t1)) {
        parsed.keys.push(parseKey(t1));
        i += 1;
        continue;
      }

      leftover.push(low);
      i += 1;
    }
    parsed.text = leftover.join(" ");
    return parsed;
  }

  function beatMatches(beat, query, sampledFilter) {
    let sampled = sampledFilter;
    if (query.sampled) sampled = query.sampled;
    if (sampled === "sampled" && !beat.sampled) return false;
    if (sampled === "unsampled" && beat.sampled) return false;

    if (query.bpm != null) {
      if (!Number.isFinite(beat.bpm)) return false;
      if (query.bpmMax != null) {
        if (beat.bpm < query.bpm || beat.bpm > query.bpmMax) return false;
      } else if (beat.bpm !== query.bpm) {
        return false;
      }
    }

    for (const key of query.keys) {
      if (!keysMatch(beat.key, key)) return false;
    }

    if (query.text) {
      const hay = `${beat.title} ${beat.id}`;
      if (hay.includes(query.text)) return true;
      const tokens = query.text.split(/\s+/).filter(Boolean);
      return tokens.every((t) => hay.includes(t));
    }
    return true;
  }

  function currentSampled() {
    const active = chips.find((c) => c.classList.contains("is-active"));
    return (active && active.getAttribute("data-sampled-filter")) || "all";
  }

  function setSampled(value) {
    const next = value || "all";
    chips.forEach((chip) => {
      const on = chip.getAttribute("data-sampled-filter") === next;
      chip.classList.toggle("is-active", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function syncUrl(q, sampled) {
    const url = new URL(window.location.href);
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    if (sampled && sampled !== "all") url.searchParams.set("sampled", sampled);
    else url.searchParams.delete("sampled");
    history.replaceState(null, "", url);
  }

  function apply() {
    const q = (input.value || "").trim();
    const sampled = currentSampled();
    const query = parseQuery(q);
    let shown = 0;
    beats.forEach((beat) => {
      const ok = beatMatches(beat, query, sampled);
      beat.card.classList.toggle("is-filtered-out", !ok);
      if (ok) shown += 1;
      else {
        const audio = beat.card.querySelector("audio.player");
        if (audio && !audio.paused) audio.pause();
      }
    });
    const total = beats.length;
    if (q || (sampled && sampled !== "all")) {
      countEl.textContent = shown === 1 ? `Showing 1 of ${total} beats` : `Showing ${shown} of ${total} beats`;
    } else {
      countEl.textContent = total === 1 ? "1 beat" : `${total} beats`;
    }
    if (emptyEl) emptyEl.hidden = shown !== 0;
    if (clearBtn) clearBtn.hidden = !(q || (sampled && sampled !== "all"));
    syncUrl(q, sampled);
  }

  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      apply();
    });
  }
  if (input) input.addEventListener("input", apply);
  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      setSampled(chip.getAttribute("data-sampled-filter"));
      apply();
    });
  });
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (input) input.value = "";
      setSampled("all");
      apply();
      if (input) input.focus();
    });
  }

  const params = new URLSearchParams(window.location.search);
  const initialQ = params.get("q");
  const initialSampled = (params.get("sampled") || "all").toLowerCase();
  if (initialQ && input) input.value = initialQ;
  if (["all", "sampled", "unsampled"].includes(initialSampled)) setSampled(initialSampled);
  apply();
})();
