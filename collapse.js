/* SHARMATRACK — collapsible sections (Sanjay 2026-12-01: "all parts of tracker collapsible").
   Adds a chevron toggle to the heading of every major section on a house page:
   home summary sections (.hp-sec — At a Glance, This Week's Schedule, Completed
   Tasks, Inspection Records, What's Next), each inspection card inside
   Inspection Records (article.hp-insp), the crew-record sections (.section —
   Materials, Prints/drawings, Job details, Inspections box, phase photo
   checklists, Other Photos) and the property map (.dvmap).
   Sections ALL start expanded on load (Sanjay 2026-12-01, later the same
   day: every menu/dropdown uncollapsed by default). Toggles still work.
   Presentation only — no page data is changed. Safe to run more than once
   (the SPA shell swaps house pages without a full reload). */
(function () {
  function startCollapsed(sec) {
    return false; /* Sanjay 2026-12-01 (later same day): ALL sections start EXPANDED by default — nothing folded on load. Toggles still work. */
    if (sec.id && sec.id.indexOf("phase-") === 0) return true;
    if (sec.classList.contains("prints")) return true;
    var h2 = sec.querySelector(":scope > h2");
    if (h2 && h2.getAttribute("data-i18n") === "otherPhotos") return true;
    if (sec.tagName === "ARTICLE") {
      var t = sec.querySelector("h3");
      if (t && t.textContent.indexOf("Also on This Permit") === 0) return true;
    }
    return false;
  }
  function setState(sec, btn, collapsed) {
    sec.classList.toggle("sk-collapsed", collapsed);
    btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    btn.querySelector("span").textContent = collapsed ? "▸" : "▾";
  }
  function init(root) {
    var secs = root.querySelectorAll(".hp-sec, article.hp-insp, .section, .dvmap");
    Array.prototype.forEach.call(secs, function (sec) {
      if (sec.tagName === "DETAILS") return; /* "How to use" is already a native <details> */
      if (sec.getAttribute("data-sk-collapse")) return;
      var head = sec.querySelector(":scope > .top h3") ||
                 sec.querySelector(":scope > h2, :scope > h3, :scope > .dvmt");
      if (!head) return;
      sec.setAttribute("data-sk-collapse", "1");
      head.classList.add("sk-collapse-head");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sk-collapse-btn";
      btn.setAttribute("aria-expanded", "true");
      btn.setAttribute("aria-label", "Collapse or expand this section");
      btn.innerHTML = "<span aria-hidden=\"true\">▾</span>";
      head.appendChild(btn);
      if (startCollapsed(sec)) setState(sec, btn, true);
      head.addEventListener("click", function (e) {
        if (e.target.closest("a, input, select, textarea, label, button:not(.sk-collapse-btn)")) return;
        setState(sec, btn, !sec.classList.contains("sk-collapsed"));
      });
    });
  }
  function run() { init(document); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
  /* The SPA shell swaps screens without a full page load — pick up sections
     that arrive with a pushed screen. Guarded + throttled; init() is a no-op
     for sections already wired. */
  if (window.MutationObserver) {
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; run(); }, 150);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
