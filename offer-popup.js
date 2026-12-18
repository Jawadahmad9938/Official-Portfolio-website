/**
 * Homepage-only glassmorphic offer popup.
 * Max 2 impressions for new visitors (localStorage), delayed/smart triggers.
 * Never shows on instant load. Mobile: compact bottom sheet ≤30% viewport.
 */
(function () {
  "use strict";

  var COUNT_KEY = "jawad_offer_seen_count";
  var LAST_KEY = "jawad_offer_last_shown";
  var CTA_KEY = "jawad_offer_dismissed_cta";
  var SESSION_KEY = "jawad_offer_session_shown";
  var COOLDOWN_MS = 24 * 60 * 60 * 1000;
  var HARD_FLOOR_MS = 8000;

  function pathIsHome() {
    var p = (location.pathname || "/").replace(/\/+$/, "");
    return p === "" || p === "/" || /\/index\.html$/i.test(p);
  }

  if (!pathIsHome()) return;

  function num(key) {
    var v = parseInt(localStorage.getItem(key) || "0", 10);
    return isNaN(v) ? 0 : v;
  }

  function canShow() {
    if (localStorage.getItem(CTA_KEY) === "true") return false;
    if (sessionStorage.getItem(SESSION_KEY) === "1") return false;
    var count = num(COUNT_KEY);
    if (count >= 2) return false;
    if (count >= 1) {
      var last = parseInt(localStorage.getItem(LAST_KEY) || "0", 10);
      if (!last || Date.now() - last < COOLDOWN_MS) return false;
    }
    return true;
  }

  function track(name, params) {
    try {
      if (typeof gtag === "function") gtag("event", name, params || {});
    } catch (e) { /* ignore */ }
  }

  var shown = false;
  var scrolledOnce = false;
  var engagedContact = false;
  var start = Date.now();

  function markEngagement(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('a[href*="wa.me"], a[href="#Contact"], a[href*="#Contact"]')) {
      engagedContact = true;
    }
  }
  document.addEventListener("click", markEngagement, true);

  window.addEventListener(
    "scroll",
    function () {
      scrolledOnce = true;
    },
    { passive: true, once: true }
  );

  function buildCard() {
    var root = document.createElement("div");
    root.id = "offer-popup-root";
    root.className = "offer-popup-root";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "offer-popup-title");

    root.innerHTML =
      '<div class="offer-popup__scrim" data-offer-close="1" hidden></div>' +
      '<aside class="offer-popup" tabindex="-1">' +
      '  <button type="button" class="offer-popup__close" aria-label="Close" data-offer-close="1">' +
      '    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>' +
      "  </button>" +
      '  <p class="offer-popup__eyebrow">How I Work</p>' +
      '  <h2 id="offer-popup-title" class="offer-popup__title">One workflow breaking your team?</h2>' +
      '  <p class="offer-popup__body">I fix one meaningful production problem in 3 weeks. Production Validation Sprint — Starting at $750. You see working software every week.</p>' +
      '  <div class="offer-popup__actions">' +
      '    <a class="offer-popup__cta" href="how-i-work.html" data-offer-cta="1">Fix one broken workflow in 3 weeks — Starting at $750</a>' +
      '    <a class="offer-popup__secondary" href="https://wa.me/923011414134?text=Hi%20Jawad%2C%20I%20want%20to%20book%20a%20Founder%20Fit%20Call." target="_blank" rel="noopener noreferrer" data-offer-cta="1">Book a Free Founder Fit Call</a>' +
      "  </div>" +
      '  <button type="button" class="offer-popup__dismiss" data-offer-close="1">Not now</button>' +
      "</aside>";

    document.body.appendChild(root);
    return root;
  }

  function closePopup(root, reason) {
    if (!root) return;
    var card = root.querySelector(".offer-popup");
    if (card) card.classList.remove("is-visible");
    root.classList.remove("is-open");
    setTimeout(function () {
      if (root.parentNode) root.parentNode.removeChild(root);
    }, 220);
    track("offer_popup_dismiss", { reason: reason || "close" });
    document.removeEventListener("keydown", onKey);
  }

  function onKey(e) {
    if (e.key === "Escape") {
      var root = document.getElementById("offer-popup-root");
      if (root) closePopup(root, "escape");
    }
  }

  function showPopup() {
    if (shown || !canShow() || engagedContact) return;
    if (Date.now() - start < HARD_FLOOR_MS) return;
    if (!scrolledOnce && Date.now() - start < HARD_FLOOR_MS + 2000) return;

    shown = true;
    sessionStorage.setItem(SESSION_KEY, "1");
    var nextCount = num(COUNT_KEY) + 1;
    localStorage.setItem(COUNT_KEY, String(nextCount));
    localStorage.setItem(LAST_KEY, String(Date.now()));

    var root = buildCard();
    var card = root.querySelector(".offer-popup");
    var scrim = root.querySelector(".offer-popup__scrim");

    requestAnimationFrame(function () {
      root.classList.add("is-open");
      if (card) {
        card.classList.add("is-visible");
        try { card.focus({ preventScroll: true }); } catch (e) { card.focus(); }
      }
      if (window.matchMedia("(max-width: 720px)").matches && scrim) {
        scrim.hidden = false;
      }
    });

    root.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("[data-offer-close]")) {
        e.preventDefault();
        closePopup(root, "dismiss");
        return;
      }
      if (t && t.closest && t.closest("[data-offer-cta]")) {
        localStorage.setItem(CTA_KEY, "true");
        track("offer_popup_cta_click", { impression: nextCount });
      }
    });

    document.addEventListener("keydown", onKey);
    track("offer_popup_shown", { impression: nextCount });
  }

  function pickTrigger() {
    var modes = ["scroll", "dwell"];
    if (window.matchMedia("(pointer: fine)").matches) modes.push("exit");
    return modes[Math.floor(Math.random() * modes.length)];
  }

  function arm() {
    if (!canShow()) return;
    var mode = pickTrigger();
    var scrollThreshold = 0.35 + Math.random() * 0.1;
    var dwellMs = (18 + Math.random() * 7) * 1000;

    if (mode === "scroll") {
      window.addEventListener(
        "scroll",
        function onScroll() {
          if (shown) return;
          var doc = document.documentElement;
          var max = doc.scrollHeight - window.innerHeight;
          if (max <= 0) return;
          if (window.scrollY / max >= scrollThreshold) {
            window.removeEventListener("scroll", onScroll);
            showPopup();
          }
        },
        { passive: true }
      );
      return;
    }

    if (mode === "dwell") {
      setTimeout(function () {
        if (!shown) showPopup();
      }, Math.max(dwellMs, HARD_FLOOR_MS));
      return;
    }

    // desktop exit-intent
    var exitArmed = false;
    setTimeout(function () {
      exitArmed = true;
    }, 10000);
    document.addEventListener("mouseout", function (e) {
      if (!exitArmed || shown) return;
      if (e.clientY <= 0 && e.relatedTarget == null) showPopup();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      setTimeout(arm, HARD_FLOOR_MS);
    });
  } else {
    setTimeout(arm, HARD_FLOOR_MS);
  }
})();
