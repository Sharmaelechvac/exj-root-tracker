/* ProjectBoard — renders projectboard/data.json for the builder edition that is switched on in
   projectboard/enabled.json. Read-only: no uploads, no sign-in, no secrets, no prices.
   Last good data is kept on the phone so the board paints at once, then refreshes. */
(function () {
  "use strict";
  var self = document.currentScript || document.querySelector('script[src*="board.js"]');
  var here = ((self && self.src) || location.href).replace(/[^/]*$/, "");   // .../projectboard/
  var root = here.replace(/projectboard\/$/, "");                          // app root
  var listEl = document.getElementById("pb-list");
  var statsEl = document.getElementById("pb-stats");
  if (!listEl) return;

  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  var CHEV = '<svg class="pb-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function parse(iso) { var p = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ""); return p ? new Date(+p[1], +p[2] - 1, +p[3]) : null; }
  function shortDate(iso) { var d = parse(iso); return d ? MON[d.getMonth()] + " " + d.getDate() : ""; }
  function longDate(iso) { var d = parse(iso); return d ? DOW[d.getDay()] + " " + MON[d.getMonth()] + " " + d.getDate() : ""; }
  function startOfToday() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }

  function laneState(l, today) {
    var d = parse(l.ready);
    if (!d) return "tbd";
    return d <= today ? "ok" : "soon";
  }
  function houseKey(h, today) {                      // earliest dated lane decides the group + order
    var best = null, i;
    for (i = 0; i < h.lanes.length; i++) { var d = parse(h.lanes[i].ready); if (d && (!best || d < best)) best = d; }
    if (!best) return { state: "tbd", t: Infinity };
    return { state: best <= today ? "ok" : "soon", t: best.getTime() };
  }

  function laneHtml(l, today) {
    var st = laneState(l, today);
    var chip = st === "tbd" ? "Date TBD" : "Ready " + shortDate(l.ready);
    return '<div class="pb-lane ' + (l.trade === "HVAC" ? "hvac" : "elec") + '">' +
      '<span class="pb-phase">' + esc(l.phase) + '</span>' +
      '<span class="pb-chip ' + st + '">' + esc(chip) + '</span></div>';
  }
  
  function groupLine(h) {
    var mark;
    if (h.group === "Infinity") {
      mark = '<img class="pb-glogo" src="' + root + 'logo-infinity.svg" alt="Infinity Homes Developments">';
    } else if (h.group === "Morgan Weston") {
      mark = '<img class="pb-glogo pb-glogo--mw logo-light" src="' + root + 'logo-morgan-weston.svg" alt="Morgan Weston Development">' +
        '<img class="pb-glogo pb-glogo--mw logo-dark" src="' + root + 'logo-morgan-weston-on-dark.svg" alt="">';
    } else {
      mark = '<span class="pb-gname">' + esc(h.group) + '</span>';
    }
    return '<div class="pb-grp">' + mark + '<span class="pb-city">Ocala, FL</span></div>';
  }
  function cardHtml(h, today) {
    var meta = esc(h.status || "") + (h.updated ? (h.status ? " \u00b7 " : "") + '<span style="white-space:nowrap">updated ' + esc(shortDate(h.updated)) + '</span>' : "");
    var label = h.address + ". " + h.lanes.map(function (l) { return l.phase + ", " + (parse(l.ready) ? "ready " + longDate(l.ready) : "date to be determined"); }).join(". ");
    return '<a class="pb-card" href="#/' + esc(h.dir) + '/" aria-label="' + esc(label) + '">' +
      '<h3 class="pb-addr">' + esc(h.address) + '</h3>' + CHEV +
      groupLine(h) +
      h.lanes.map(function (l) { return laneHtml(l, today); }).join("") +
      (meta ? '<div class="pb-meta">' + meta + '</div>' : "") + '</a>';
  }

  function render(data) {
    var today = startOfToday();
    var rows = (data.houses || []).map(function (h, i) { var k = houseKey(h, today); return { h: h, k: k, i: i }; });
    rows.sort(function (a, b) {
      if (a.k.t !== b.k.t) return a.k.t < b.k.t ? -1 : 1;
      return a.i - b.i;
    });
    var groups = { ok: [], soon: [], tbd: [] };
    rows.forEach(function (r) { groups[r.k.state].push(r.h); });
    var titles = { ok: "Ready", soon: "Coming up", tbd: "Date TBD" };
    var secTitles = { ok: "Ready now", soon: "Coming up", tbd: "Date TBD" };
    statsEl.innerHTML = ["ok", "soon", "tbd"].map(function (k) {
      return '<div class="pb-stat ' + k + '"><b>' + groups[k].length + '</b><span>' + titles[k] + '</span></div>';
    }).join("");
    var html = "";
    ["ok", "soon", "tbd"].forEach(function (k) {
      if (!groups[k].length) return;
      html += '<div class="pb-sec">' + secTitles[k] + '</div>' + groups[k].map(function (h) { return cardHtml(h, today); }).join("");
    });
    listEl.innerHTML = html || '<div class="pb-msg">No addresses on the board yet.</div>';
  }

  function off() {
    statsEl.innerHTML = "";
    listEl.innerHTML = '<div class="pb-msg">ProjectBoard is not turned on for this builder.</div>';
  }
  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); }

  var cacheKey = "pb-last-data";
  try { var c = JSON.parse(localStorage.getItem(cacheKey) || "null"); if (c && c.houses) render(c); } catch (e) {}

  Promise.all([getJSON(root + "edition.json"), getJSON(here + "enabled.json"), getJSON(here + "data.json")])
    .then(function (a) {
      var ed = a[0].edition, on = (a[1].enabled || []).indexOf(ed) >= 0;
      if (!on || a[2].builder !== ed) { try { localStorage.removeItem(cacheKey); } catch (e) {} off(); return; }
      try { localStorage.setItem(cacheKey, JSON.stringify(a[2])); } catch (e) {}
      render(a[2]);
    })
    .catch(function () {
      if (!listEl.querySelector(".pb-card")) listEl.innerHTML = '<div class="pb-msg">Can\u2019t load the board right now. Check your signal and open it again.</div>';
    });
})();
