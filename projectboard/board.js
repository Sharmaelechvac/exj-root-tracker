/* ProjectBoard — one interactive table: a row per house, a column for every stage and every
   Sharma-trade inspection, each with its date. Reads ProjectBoard's no-prices feed (houses switched on there);
   falls back to projectboard/table.json (stages + inspections, copied from each house page) and data.json (which stages are open now). Read-only: no uploads, no
   sign-in, no secrets, no prices. Last good data is kept on the phone so the table paints at once. */
(function () {
  "use strict";
  var self = document.currentScript || document.querySelector('script[src*="board.js"]');
  var here = ((self && self.src) || location.href).replace(/[^/]*$/, "");   // .../projectboard/
  var root = here.replace(/projectboard\/$/, "");                          // app root
  var mount = document.getElementById("pb-table");
  if (!mount) return;
  var $ = function (id) { return document.getElementById(id); };

  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  var DASH = '<span class="pb-dash" aria-label="no date on file">\u2014</span>';

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function parse(iso) { var p = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ""); return p ? new Date(+p[1], +p[2] - 1, +p[3]) : null; }
  function shortDate(iso) { var d = parse(iso); return d ? MON[d.getMonth()] + " " + d.getDate() : ""; }
  function longDate(iso) { var d = parse(iso); return d ? DOW[d.getDay()] + " " + MON[d.getMonth()] + " " + d.getDate() : ""; }

  var S = { data: null, q: "", group: "", stage: "", sort: null };   // sort = {k, dir}
  var SHORT = { "Morgan Weston": "Morgan Weston", "Infinity": "Infinity" };

  function openIds(h) {                     // stages that are open now = the lanes on data.json
    var ids = [];
    if (h.pb) {                             // from ProjectBoard: open = stages marked Ready or Started there
      S.data.stages.forEach(function (s) { var c = h.stages[s.id]; if (c && (c.s === "ready" || c.s === "ran")) ids.push(s.id); });
      return ids;
    }
    (h.lanes || []).forEach(function (l) {
      S.data.stages.forEach(function (s) { if (s.phase === l.phase) ids.push(s.id); });
    });
    return ids;
  }

  /* ---------- cells ---------- */
  function stageCell(h, st) {
    var c = h.stages[st.id] || null, open = h._open.indexOf(st.id) >= 0, inner, label;
    var dl = c && c.d ? (c.text || shortDate(c.d)) : "";
    if (c && c.s === "done") {
      inner = '<span class="pb-c done"><i aria-hidden="true">\u2713</i> ' + (dl ? (c.pre ? esc(c.pre.trim()) + '<br>' : "") + esc(dl) : DASH) + '</span>';
      label = "done" + (dl ? " " + dl : ", no date");
    } else if (c && c.s === "ready" && dl) {
      inner = '<span class="pb-c ready">Ready<br>' + esc(dl) + '</span>'; label = "ready " + dl;
    } else if (c && c.s === "ran" && dl) {
      inner = '<span class="pb-c ran">Ran<br>' + esc(dl) + '</span>'; label = "ran " + dl;
    } else if (c && c.s === "blocked" && dl) {
      inner = '<span class="pb-c blocked">Not ready<br>' + esc(dl) + '</span>'; label = "site not ready " + dl;
    } else { inner = DASH; label = "no date on file"; }
    return '<td class="c' + (open ? " open" : "") + '" data-k="s:' + st.id + '" aria-label="' + esc(st.label + ": " + label + (open ? ", open now" : "")) + '">' + inner + '</td>';
  }
  function inspCell(h, ins) {
    var c = h.insp[ins.id] || null, inner, label;
    var map = { passed: ["done", "\u2713 Passed"], failed: ["failed", "\u2715 Failed"], cancelled: ["cancelled", "Cancelled"], scheduled: ["ready", "Scheduled"], requested: ["ready", "Requested"] };
    if (c && map[c.s]) {
      var m = map[c.s];
      inner = '<span class="pb-c ' + m[0] + '">' + m[1] + (c.d ? '<br><b>' + esc(shortDate(c.d)) + '</b>' : '') + '</span>';
      label = m[1].replace(/^\S+ /, "").toLowerCase() + (c.d ? " " + shortDate(c.d) : "");
    } else { inner = DASH; label = "none on record"; }
    return '<td class="c ins" data-k="i:' + ins.id + '" aria-label="' + esc(ins.label + " inspection: " + label) + '"' +
      (c && c.prior ? ' title="' + esc(c.prior) + '"' : "") + '>' + inner + '</td>';
  }

  /* ---------- sort ---------- */
  function sortVal(h, k) {
    if (k === "addr") return h.address;
    var p = k.split(":"), c = p[0] === "s" ? h.stages[p[1]] : h.insp[p[1]];
    var d = c && c.d ? parse(c.d) : null;
    return d ? d.getTime() : null;
  }
  function rows() {
    var q = S.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var list = S.data.houses.filter(function (h) {
      if (S.group && h.group !== S.group) return false;
      if (S.stage && h._open.indexOf(S.stage) < 0) return false;
      var hay = h.address.toLowerCase();
      return q.every(function (t) { return hay.indexOf(t) >= 0; });
    });
    if (S.sort) {
      var k = S.sort.k, dir = S.sort.dir;
      list = list.map(function (h, i) { return { h: h, i: i, v: sortVal(h, k) }; }).sort(function (a, b) {
        if (k === "addr") return dir * a.v.localeCompare(b.v, "en", { numeric: true });
        if (a.v === null && b.v === null) return a.i - b.i;
        if (a.v === null) return 1;            // missing dates always last
        if (b.v === null) return -1;
        return a.v !== b.v ? dir * (a.v - b.v) : a.i - b.i;
      }).map(function (r) { return r.h; });
    }
    return list;
  }

  /* ---------- render ---------- */
  function arrow(k) {
    var on = S.sort && S.sort.k === k;
    return '<i class="pb-sort' + (on ? " on" : "") + '" aria-hidden="true">' + (on ? (S.sort.dir > 0 ? "\u25B2" : "\u25BC") : "\u21C5") + '</i>';
  }
  function th(k, label, cls) {
    var on = S.sort && S.sort.k === k;
    return '<th class="' + cls + '" scope="col" data-sort="' + k + '"' + (on ? ' aria-sort="' + (S.sort.dir > 0 ? "ascending" : "descending") + '"' : "") + '>' +
      '<button type="button" data-sort="' + k + '"><span class="pb-lab">' + esc(label) + arrow(k) + '</span></button></th>';
  }
  function table() {
    var d = S.data, list = rows();
    var head = '<thead><tr class="g">' +
      '<th class="addr corner" rowspan="2" scope="col" data-sort="addr"' + (S.sort && S.sort.k === "addr" ? ' aria-sort="' + (S.sort.dir > 0 ? "ascending" : "descending") + '"' : "") + '><button type="button" data-sort="addr"><span class="pb-lab">Address' + arrow("addr") + '</span></button></th>' +
      '<th class="band st" colspan="' + d.stages.length + '" scope="colgroup"><span class="pb-band-t">Stages</span></th>' +
      '<th class="band in" colspan="' + d.inspections.length + '" scope="colgroup"><span class="pb-band-t">Inspections</span></th></tr><tr class="h">' +
      d.stages.map(function (s) { return th("s:" + s.id, s.label, "col"); }).join("") +
      d.inspections.map(function (i) { return th("i:" + i.id, i.label, "col ins"); }).join("") + '</tr></thead>';
    var body = list.length ? list.map(function (h) {
      return '<tr class="r" data-dir="' + esc(h.dir) + '"><th class="addr" scope="row"><a href="#/' + esc(h.dir) + '/" aria-label="' + esc("Open " + h.address) + '">' +
        '<b>' + esc(h.address) + '</b><span class="pb-bld">' + esc(h.group) + '</span></a></th>' +
        d.stages.map(function (s) { return stageCell(h, s); }).join("") +
        d.inspections.map(function (i) { return inspCell(h, i); }).join("") + '</tr>';
    }).join("") : '<tr><td class="none" colspan="' + (1 + d.stages.length + d.inspections.length) + '"><div class="pb-msg">' + (d.houses.length ? "No address matches. Clear the search or a filter." : "No houses are switched on in ProjectBoard.") + '</div></td></tr>';
    var cols = '<colgroup><col class="ca">' + d.stages.map(function () { return '<col class="cs">'; }).join("") + d.inspections.map(function () { return '<col class="ci">'; }).join("") + '</colgroup>';
    return { html: cols + head + body, n: list.length };
  }
  function chips() {
    var d = S.data, groups = [], counts = {};
    d.houses.forEach(function (h) { if (groups.indexOf(h.group) < 0) groups.push(h.group); });
    d.stages.forEach(function (s) { counts[s.id] = d.houses.filter(function (h) { return h._open.indexOf(s.id) >= 0; }).length; });
    function chip(kind, val, label, on) { return '<button type="button" class="pb-chipf' + (on ? " on" : "") + '" data-f="' + kind + '" data-v="' + esc(val) + '" aria-pressed="' + on + '">' + esc(label) + '</button>'; }
    $("pb-fg").innerHTML = chip("group", "", "All builders", !S.group) + groups.map(function (g) { return chip("group", g, SHORT[g] || g, S.group === g); }).join("");
    $("pb-fs").innerHTML = chip("stage", "", "Any stage", !S.stage) + d.stages.filter(function (s) { return counts[s.id]; }).map(function (s) { return chip("stage", s.id, s.label + " \u00b7 " + counts[s.id], S.stage === s.id); }).join("");
  }
  function render(keepScroll) {
    var wrap = $("pb-scroll"), sl = wrap ? wrap.scrollLeft : 0, st = wrap ? wrap.scrollTop : 0;
    var t = table();
    if (!$("pb-tbl")) { mount.innerHTML = '<div class="pb-scroll" id="pb-scroll" tabindex="0" role="region" aria-label="ProjectBoard table, scrolls sideways"><table class="pb-tbl" id="pb-tbl" style="width:' + (168 + 148 * S.data.stages.length + 124 * S.data.inspections.length) + 'px">' + t.html + '</table></div>'; bindScroll(); }
    else $("pb-tbl").innerHTML = t.html;
    chips();
    $("pb-count").textContent = t.n + " of " + S.data.houses.length;
    fit();
    if (keepScroll) { $("pb-scroll").scrollLeft = sl; $("pb-scroll").scrollTop = st; }
    edges();
  }
  function edges() {
    var w = $("pb-scroll"); if (!w) return;
    w.classList.toggle("sl", w.scrollLeft > 2);
    w.classList.toggle("sr", w.scrollLeft + w.clientWidth < w.scrollWidth - 2);
  }
  function fit() {                          // the table fills the rest of the screen, under the filters
    var w = $("pb-scroll"); if (!w) return;
    var sc = w.parentElement; while (sc && sc !== document.body && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
    if (!sc || sc === document.body) { w.style.maxHeight = Math.max(320, window.innerHeight - 330) + "px"; return; }
    var top = w.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    w.style.maxHeight = Math.max(320, sc.clientHeight - top - 14) + "px";
  }
  function bindScroll() { $("pb-scroll").addEventListener("scroll", edges, { passive: true }); }

  /* ---------- events ---------- */
  mount.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button[data-sort]");
    if (b) {                                                 // asc -> desc -> back to the default order
      var k = b.getAttribute("data-sort");
      if (!S.sort || S.sort.k !== k) S.sort = { k: k, dir: 1 };
      else if (S.sort.dir === 1) S.sort.dir = -1;
      else S.sort = null;
      render(true); return;
    }
    var tr = e.target.closest && e.target.closest("tr.r");
    if (tr && !e.target.closest("a")) location.hash = "#/" + tr.getAttribute("data-dir") + "/";
  });
  $("pb-filters").addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button[data-f]"); if (!b) return;
    var f = b.getAttribute("data-f"), v = b.getAttribute("data-v");
    if (f === "group") S.group = v; else S.stage = v;
    render(false);
    var w = $("pb-scroll"); if (w) { w.scrollLeft = 0; w.scrollTop = 0; }
  });
  $("pb-q").addEventListener("input", function () { S.q = this.value; $("pb-x").hidden = !S.q; render(true); });
  $("pb-x").addEventListener("click", function () { $("pb-q").value = ""; S.q = ""; this.hidden = true; render(true); $("pb-q").focus(); });
  $("pb-q").addEventListener("keydown", function (e) { if (e.key === "Enter") this.blur(); });
  window.addEventListener("resize", function () { edges(); fit(); });

  /* ---------- load ---------- */
  /* ProjectBoard is the source of truth (Dec 6 2026). When its feed loads, the table shows only the
     houses switched on in ProjectBoard, with ProjectBoard's stages and inspections. If the feed can't
     be reached, the table falls back to table.json/data.json exactly as before. */
  var FEED = "https://sharma-books.sharma-crew.workers.dev/v1/track-feed";
  var ST_FROM_PB = { done: "done", ready: "ready", started: "ran" };
  function sameCell(a, b) { return a && b && a.s === b.s && (a.d || "") === (b.d || ""); }
  function fromFeed(p, t) {
    var stages = {}, insp = {}, ts = (t && t.stages) || {}, ti = (t && t.insp) || {};
    Object.keys(p.stages || {}).forEach(function (k) {
      var s = ST_FROM_PB[p.stages[k].s]; if (!s) return;
      var c = { s: s }; if (p.stages[k].d) c.d = p.stages[k].d;
      stages[k] = sameCell(ts[k], c) ? ts[k] : c;              // keep the house page's wording when the facts match
    });
    Object.keys(p.insp || {}).forEach(function (k) {
      var c = { s: p.insp[k].s }; if (p.insp[k].d) c.d = p.insp[k].d; if (p.insp[k].no) c.no = p.insp[k].no;
      insp[k] = sameCell(ti[k], c) ? ti[k] : c;
    });
    return { stages: stages, insp: insp };
  }
  function prep(a) {                                          // a = {board: data.json, table: table.json, feed: [..] or null}
    var byDir = {}; a.board.houses.forEach(function (h) { byDir[h.dir] = h; });
    var tByDir = {}; a.table.houses.forEach(function (t) { tByDir[t.dir] = t; });
    var houses;
    if (a.feed) {
      houses = a.feed.map(function (p) {
        var b = byDir[p.dir] || {}, f = fromFeed(p, tByDir[p.dir]);
        return { dir: p.dir, address: b.address || String(p.address || p.dir).split(",")[0], group: b.group || "", lanes: b.lanes || [], stages: f.stages, insp: f.insp, updated: p.updated || b.updated, pb: true };
      });
    } else houses = a.table.houses.map(function (t) {
      var b = byDir[t.dir] || {};
      var h = { dir: t.dir, address: b.address || t.dir, group: b.group || "", lanes: b.lanes || [], stages: t.stages || {}, insp: t.insp || {}, updated: b.updated };
      return h;
    });
    S.data = { stages: a.table.stages, inspections: a.table.inspections, houses: houses };
    houses.forEach(function (h) { h._open = openIds(h); });
    var latest = ""; houses.forEach(function (h) { if (h.updated && h.updated > latest) latest = h.updated; });
    var foot = $("pb-asof");
    if (foot && a.feed) foot.textContent = "Stages and dates come from ProjectBoard" + (latest ? " (updated " + shortDate(latest) + ")" : "") + ". Only houses switched on there show here. A dash means no date is on file.";
    else if (foot && latest) foot.textContent = "Dates are copied from each house page (last updated " + shortDate(latest) + "). A dash means no date is on file.";
  }
  function off() { mount.innerHTML = '<div class="pb-msg">ProjectBoard is not turned on for this builder.</div>'; $("pb-filters").hidden = true; }
  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); }

  var cacheKey = "pb-last-table";
  try { var c = JSON.parse(localStorage.getItem(cacheKey) || "null"); if (c && c.board && c.table) { prep(c); render(false); } } catch (e) {}

  function getFeed() {                                        // never blocks the board: any problem -> null -> table.json
    return fetch(FEED, { cache: "no-store", mode: "cors" }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.ok && Array.isArray(j.projects) ? j.projects : null; }).catch(function () { return null; });
  }
  Promise.all([getJSON(root + "edition.json"), getJSON(here + "enabled.json"), getJSON(here + "data.json"), getJSON(here + "table.json"), getFeed()])
    .then(function (a) {
      var ed = a[0].edition, on = (a[1].enabled || []).indexOf(ed) >= 0;
      if (!on || a[2].builder !== ed) { try { localStorage.removeItem(cacheKey); } catch (e) {} off(); return; }
      var pack = { board: a[2], table: a[3], feed: a[4] };
      try { localStorage.setItem(cacheKey, JSON.stringify(pack)); } catch (e) {}
      prep(pack); render(true);
    })
    .catch(function () {
      if (!S.data) mount.innerHTML = '<div class="pb-msg">Can\u2019t load the board right now. Check your signal and open it again.</div>';
    });
})();
