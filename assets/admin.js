/* Young Born Leaders — staff console */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  // Staff sign in with their normal YBL site account; access = account email is on the staff list (YBL.isStaff).
  // Once Supabase is connected this becomes Supabase Auth + is_staff().
  const view = $("#view");
  const charts = [];
  let progFilter = "all";
  const tableState = { q: "", status: "all", chip: "all", need: "", group: false, sort: "createdAt", dir: -1, selected: new Set() };

  /* ---------- Auth ---------- */
  let maintained = false;
  function gate() {
    const ok = YBL.isStaff();
    if (ok && !maintained && window.YBLWorkspace && (!YBL.CLOUD || (YBL.workspaceReady && YBL.workspaceReady()))) {
      maintained = true;
      try { window.YBLWorkspace.maintainCampaigns(); window.YBLWorkspace.maintainTasks(); window.YBLWorkspace.startRefresh(); } catch (x) { console.error(x); }
      const n = window.YBLWorkspace.myAlerts();
      if (n) setTimeout(() => toast(`🔔 You have ${n} new task${n === 1 ? "" : "s"}. See My work.`), 600);
    }
    const who = $("#admin-who"), a = YBL.currentAccount();
    if (who) refreshWho();
    $("#login").classList.toggle("hidden", ok);
    $("#app").classList.toggle("hidden", !ok);
    accessCard(ok ? null : a);
    if (ok) route();
  }
  // Sidebar: your photo, name and title; click to edit your profile
  function refreshWho() {
    const who = $("#admin-who"), a = YBL.currentAccount();
    if (!who) return;
    if (!a || !YBL.isStaff()) { who.innerHTML = ""; return; }
    const t = (YBL.team ? YBL.team() : []).find((x) => x.email === String(a.email).toLowerCase());
    const name = (t && t.name) || [a.first, a.last].filter(Boolean).join(" ") || a.email;
    const av = window.YBLWorkspace && window.YBLWorkspace.avatar ? window.YBLWorkspace.avatar(a.email, "sm") : "";
    who.innerHTML = `<button type="button" class="who-btn" title="Edit my profile">${av}<span><b>${e(name)}</b><small>${e((t && t.title) || "Edit my profile")}</small></span></button>`;
    who.querySelector("button").onclick = () => { $("#side").classList.remove("open"); window.YBLWorkspace && window.YBLWorkspace.editProfile(); };
  }
  // Signed in without admin access: show the request status instead of the sign-in form
  function accessCard(a) {
    const box = $("#access-card"), joining = !$("#join-form").classList.contains("hidden");
    const show = !!(a && YBL.CLOUD);
    box.classList.toggle("hidden", !show);
    $("#login-form").classList.toggle("hidden", show || joining);
    if (show) $("#join-form").classList.add("hidden");
    if (!show) return;
    const st = YBL.staffRequestStatus();
    const msg = st === "Pending" ? ["Waiting for approval", `Your request for admin access is in. Mo or the YBL team will approve it soon. Once they do, reload this page and you'll go straight to the console.`]
      : st === "Denied" ? ["Access not approved", "Your request for admin access wasn't approved. If you think that's a mistake, contact ybleaders29@gmail.com."]
      : ["Request admin access", "You're signed in, but this account doesn't have admin access yet. Send a request and Mo or the YBL team will review it."];
    box.innerHTML = `<img src="assets/logo-ybl.png" alt="" style="width:104px;margin:0 auto 12px"><h2 style="text-align:center;margin-bottom:6px">${msg[0]}</h2>
      <p class="muted" style="text-align:center">${msg[1]}</p><p style="text-align:center;font-size:.9rem;margin:10px 0 0">Signed in as <b>${e(a.email)}</b></p>
      <div class="form-error hidden" id="access-err"></div>
      <div style="display:grid;gap:10px;margin-top:18px">${st === "Pending" ? `<button class="btn btn-red" id="access-check">Check again</button>` : st ? "" : `<button class="btn btn-red" id="access-req">Request admin access</button>`}
        <button class="btn btn-quiet" id="access-out">Sign out</button></div>
      <p class="muted" style="font-size:.78rem;text-align:center;margin:12px 0 0"><a href="/">Back to site</a></p>`;
    const err = (x) => { const el = $("#access-err"); el.textContent = x.message || String(x); el.classList.remove("hidden"); };
    $("#access-out").onclick = () => { YBL.signOut(); gate(); };
    const req = $("#access-req"); if (req) req.onclick = async () => { req.disabled = true; try { await YBL.requestStaffAccess(); gate(); } catch (x) { req.disabled = false; err(x); } };
    const chk = $("#access-check"); if (chk) chk.onclick = async () => { chk.disabled = true; try { await YBL.checkStaffAccess(); gate(); if (!YBL.isStaff()) toast("Not approved yet"); } catch (x) { chk.disabled = false; err(x); } };
  }
  $("#login-form").onsubmit = async (ev) => {
    ev.preventDefault();
    const err = $("#login-err"), f = ev.target;
    err.classList.add("hidden");
    const email = f.email.value.trim().toLowerCase();
    if (!YBL.CLOUD && !YBL.isStaff({ email })) { err.textContent = "This email isn't on the YBL staff list. Ask an admin to add you."; err.classList.remove("hidden"); return; }
    try {
      await YBL.signIn(email, f.password.value);
      gate();
    }
    catch (x) { err.innerHTML = `${e(x.message)} New staff member? <a href="/admin.html?join">Create your staff account</a>.`; err.classList.remove("hidden"); }
  };
  $("#logout").onclick = () => { YBL.signOut(); location.hash = ""; gate(); };
  // Staff sign-up (/admin.html?join): only emails on the staff list; skips program registration.
  const showJoin = (on) => { $("#login-form").classList.toggle("hidden", on); $("#join-form").classList.toggle("hidden", !on); history.replaceState(null, "", on ? "/admin.html?join" : "/admin.html"); };
  $("[data-join-link]").onclick = (ev) => { ev.preventDefault(); showJoin(true); };
  $("[data-signin-link]").onclick = (ev) => { ev.preventDefault(); showJoin(false); };
  if (new URLSearchParams(location.search).has("join")) showJoin(true);
  YBL.passwordMeter($("#join-form").password);
  $("#join-form").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = ev.target, err = $("#join-err");
    err.classList.add("hidden");
    const email = f.email.value.trim().toLowerCase();
    const fail = (html) => { err.innerHTML = html; err.classList.remove("hidden"); };
    if (!YBL.CLOUD && !YBL.isStaff({ email })) return fail("This email isn't on the YBL staff list. Ask Abdi or Mo to add you, or use the exact email they added.");
    if (!YBL.passwordCheck(f.password.value).ok) return fail(YBL.passwordCheck(f.password.value).error);
    if (f.phone.value.replace(/\D/g, "").length !== 10) return fail("Enter a 10-digit mobile number. It's used to reset your password.");
    try {
      await YBL.createAccount({ first: f.first.value.trim(), last: f.last.value.trim(), email, phone: f.phone.value.trim(), password: f.password.value, role: "staff" });
      history.replaceState(null, "", "/admin.html");
      gate();
    } catch (x) { if (x.confirm) { f.innerHTML = `<img src="assets/logo-ybl.png" alt="" style="width:104px;margin:0 auto 12px"><h2 style="text-align:center">Check your email</h2><p style="text-align:center">We sent a confirmation link to <b>${e(email)}</b>. Open it to confirm your account. Then Mo or the YBL team approves your access, and you can sign in here.</p><p class="muted" style="text-align:center;font-size:.85rem">Don't see it? Check spam. <a href="/admin.html">Back to sign in</a></p>`; return; } fail(`${e(x.message)} <a href="/admin.html" data-signin-link2>Sign in instead</a>`); const l = $("[data-signin-link2]"); if (l) l.onclick = (ev2) => { ev2.preventDefault(); showJoin(false); $("#login-form").email.value = email; }; }
  };
  $("#menu").onclick = () => $("#side").classList.toggle("open");

  /* ---------- Shared ---------- */
  const regs = () => YBL.registrations().filter((r) => progFilter === "all" || r.programId === progFilter);
  const prog = (id) => YBL.program(id) || { name: id, color: "#999", capacity: 0 };
  const initials = (r) => (r.participant.first[0] || "") + (r.participant.last[0] || "");
  const pill = (s) => `<span class="pill ${s.toLowerCase()}">${s}</span>`;
  const flags = (r) => [
    r.health.allergies ? `<span class="flag al" title="Allergy: ${e(r.health.allergies)}">ALG</span>` : "",
    r.needs.length ? `<span class="flag nd" title="Needs: ${e(r.needs.join(", "))}">NEED</span>` : "",
    r.transport ? `<span class="flag tr" title="Needs transportation">BUS</span>` : "",
    !r.agreements.mediaConsent ? `<span class="flag nm" title="No media consent">NO PHOTO</span>` : "",
    YBL.guardianPending(r) ? `<span class="flag sig" title="Parent/guardian hasn't signed the waiver yet">SIGN</span>` : "",
  ].join("");
  const daysAgo = (iso) => (Date.now() - new Date(iso)) / 864e5;

  function fillProgFilter() {
    $("#prog-filter").innerHTML = `<option value="all">All programs</option>` + YBL.programs(null, true).map((p) => `<option value="${p.id}" ${progFilter === p.id ? "selected" : ""}>${e(p.name)}</option>`).join("");
  }
  $("#prog-filter").onchange = (ev) => { progFilter = ev.target.value; route(); };
  $("#export-top").onclick = () => exportRows(filteredRows(), "registrations");

  function exportRows(rows, label) {
    if (!rows.length) return toast("Nothing to export with the current filters.");
    const name = `ybl-${label}-${progFilter}-${new Date().toISOString().slice(0, 10)}.csv`;
    YBL.download(name, YBL.toCSV(rows));
    toast(`Exported ${rows.length} registrations`);
  }

  /* ---------- Router ---------- */
  const VIEWS = {
    today: ["Me", today, ""], people: ["People", people, "filters"], programs: ["Programs & Events", programsEvents, ""],
    inbox: ["Inbox", inbox, ""], website: ["Website", website, ""], reports: ["Reports", reports, "filters"], settings: ["Settings & data", dataView, ""],
    team: ["Team access", teamView, ""],
  };
  // Finance + Workspace live in admin-workspace.js: [title, fn, subtitle]
  const SUBS = {};
  Object.entries(window.YBLAdminViews || {}).forEach(([k, [title, fn, sub]]) => { VIEWS[k] = [title, fn, ""]; SUBS[k] = sub; });
  window.YBLAdmin = { route: () => route(), dirty: null, refreshWho: () => refreshWho() };
  let lastHash = location.hash;
  // Old section names keep working
  const LEGACY = { overview: "today", registrations: "people", families: "people?chip=help", waivers: "people?chip=sig", events: "programs?tab=events", data: "settings" };
  let routeParams = new URLSearchParams();
  function route() {
    // Unsaved edits (budget editor): confirm before navigating away
    if (location.hash !== lastHash && window.YBLAdmin.dirty && window.YBLAdmin.dirty()) {
      if (!confirm("You have unsaved changes. Leave without saving?")) { history.replaceState(null, "", lastHash || "#today"); return; }
    }
    window.YBLAdmin.dirty = null;
    lastHash = location.hash;
    let raw = location.hash.slice(1) || "today";
    const base = raw.split(/[?/]/)[0];
    if (LEGACY[base]) { location.replace("#" + LEGACY[base]); return; }
    routeParams = new URLSearchParams(raw.includes("?") ? raw.split("?")[1] : "");
    const key = VIEWS[base] ? base : "today";
    const [title, fn, mode] = VIEWS[key];
    charts.splice(0).forEach((c) => c.destroy());
    $$("#side-nav a, .side-foot a[data-v], .tabbar a").forEach((a) => a.classList.toggle("on", a.dataset.v === key));
    $$(".nav-group").forEach((g) => { if (g.dataset.open !== "user") g.classList.toggle("open", [...g.querySelectorAll("[data-v]")].some((a) => a.dataset.v === key) || (key === "team")); });
    $("#side").classList.remove("open");
    $("#view-title").textContent = title;
    $("#view-sub").textContent = key === "today" ? new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : SUBS[key] || `${mode && progFilter !== "all" ? prog(progFilter).name + " · " : ""}Fall 2026 season`;
    $("#top-actions").style.display = mode ? "" : "none";
    fillProgFilter();
    updateBadges();
    window.scrollTo(0, 0);
    try { fn(routeParams, raw.split("?")[0].split("/").slice(1).map(decodeURIComponent)); }
    catch (x) { console.error(x); view.insertAdjacentHTML("beforeend", `<div class="panel empty"><h3>Something went wrong loading this page</h3><p class="muted">${e(x.message || String(x))}</p><p>Try reloading. If it keeps happening, send Mo a screenshot of this message.</p></div>`); }
  }
  function actionCounts() {
    const R = YBL.registrations();
    return {
      approve: R.filter((r) => r.status === "Pending").length,
      sig: R.filter((r) => YBL.guardianPending(r)).length,
      msgs: YBL.inbox().filter((m) => m.status === "new").length,
      follow: R.filter((r) => r.needs.length && !(r.notes || []).length).length,
    };
  }
  function updateBadges() {
    const c = actionCounts();
    const set = (k, v) => $$(`[data-badge="${k}"]`).forEach((b) => (b.textContent = v || ""));
    const teamReq = YBL.isOwner() ? YBL.pendingStaffRequests() : 0;
    set("team", teamReq);
    const mine = window.YBLWorkspace ? window.YBLWorkspace.myAlerts() : 0;
    set("today", c.approve + c.sig + c.msgs + teamReq + mine);
    set("people", c.approve);
    set("inbox", c.msgs);
    if (window.YBLWorkspace) { set("work", window.YBLWorkspace.newCount() + mine); set("finance", window.YBLWorkspace.newGifts()); }
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("ybl:change", () => { if (!$(".drawer") && !$(".modal-bg") && !$(".search-wrap") && !$("[data-no-live]") && !(window.YBLAdmin.dirty && window.YBLAdmin.dirty()) && YBL.isStaff()) route(); });
  $("#tab-more").onclick = () => $("#side").classList.toggle("open");

  /* ---------- Global search (⌘K / Ctrl+K or "/") ---------- */
  function openSearch() {
    if ($(".search-wrap")) return;
    const wrap = document.createElement("div");
    wrap.className = "search-wrap";
    wrap.innerHTML = `<div class="search-bg"></div><div class="search-box" role="dialog" aria-label="Search"><div class="search-in"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="sq" placeholder="Search people, programs, messages, events…" autocomplete="off"><kbd>esc</kbd></div><div class="search-res" id="sres"></div></div>`;
    document.body.appendChild(wrap);
    const input = $("#sq", wrap), res = $("#sres", wrap);
    let items = [], idx = 0;
    const close = () => { wrap.remove(); document.removeEventListener("keydown", onKey, true); };
    const go = (it) => { close(); it.run(); };
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      const has = (...xs) => xs.join(" ").toLowerCase().includes(q);
      const groups = [];
      if (!q) {
        groups.push(["Jump to", [["Today", "#today"], ["Needs approval", "#people?chip=approve"], ["Families needing help", "#people?chip=help"], ["Inbox", "#inbox"], ["Events", "#programs?tab=events"], ["Funder report", "#reports"]].map(([t, h]) => ({ t, sub: "", run: () => (location.hash = h) }))]);
      } else {
        groups.push(["People", YBL.registrations().filter((r) => has(r.participant.first, r.participant.last, r.memberId, r.guardian.first, r.guardian.last, r.guardian.email, r.guardian.phone, r.participant.school)).slice(0, 8).map((r) => ({ t: `${r.participant.first} ${r.participant.last}`, sub: `${prog(r.programId).name} · ${r.status} · guardian ${r.guardian.first} ${r.guardian.last}`, run: () => openDrawer(r.id) }))]);
        groups.push(["Programs", YBL.programs(null, true).filter((p) => has(p.name, p.category, p.site)).map((p) => ({ t: p.name, sub: `${YBL.enrolled(p.id)}/${p.capacity} enrolled`, run: () => editProgram(p) }))]);
        groups.push(["Messages", YBL.inbox().filter((m) => has(...Object.values(m.fields).map(String))).slice(0, 5).map((m) => ({ t: m.fields.name || m.fields.email, sub: `${YBL.INBOX_TYPES[m.type]} · ${String(m.fields.message || m.fields.topic || "").slice(0, 60)}`, run: () => (location.hash = "#inbox") }))]);
        if (window.YBLWorkspace) groups.push(["Workspace & finance", window.YBLWorkspace.searchItems(has)]);
        groups.push(["Events", YBL.events().filter((x) => has(x.title, x.place)).map((x) => ({ t: x.title, sub: new Date(x.date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }), run: () => (location.hash = "#programs?tab=events") }))]);
      }
      items = groups.flatMap(([, list]) => list);
      idx = Math.min(idx, Math.max(0, items.length - 1));
      let n = -1;
      res.innerHTML = groups.filter(([, list]) => list.length).map(([g, list]) => `<div class="sg"><small>${g}</small>${list.map((it) => { n++; return `<button class="sr ${n === idx ? "on" : ""}" data-i="${n}"><b>${e(it.t)}</b>${it.sub ? `<span>${e(it.sub)}</span>` : ""}</button>`; }).join("")}</div>`).join("") || `<p class="t-empty" style="padding:18px">No results for "${e(input.value)}"</p>`;
      $$("[data-i]", res).forEach((b) => (b.onclick = () => go(items[+b.dataset.i])));
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); close(); }
      if (ev.key === "ArrowDown") { ev.preventDefault(); idx = Math.min(idx + 1, items.length - 1); draw(); }
      if (ev.key === "ArrowUp") { ev.preventDefault(); idx = Math.max(idx - 1, 0); draw(); }
      if (ev.key === "Enter" && items[idx]) { ev.preventDefault(); go(items[idx]); }
    };
    document.addEventListener("keydown", onKey, true);
    $(".search-bg", wrap).onclick = close;
    input.oninput = () => { idx = 0; draw(); };
    draw();
    input.focus();
  }
  $("#search-btn").onclick = openSearch;
  document.addEventListener("keydown", (ev) => {
    if ($("#app").classList.contains("hidden")) return;
    const typing = /input|textarea|select/i.test(document.activeElement.tagName);
    if ((ev.key === "k" && (ev.metaKey || ev.ctrlKey)) || (ev.key === "/" && !typing)) { ev.preventDefault(); openSearch(); }
  });
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) $("#search-btn kbd").textContent = "Ctrl K";

  /* ---------- Shared actions ---------- */
  const setStatus = (ids, status) => { ids.forEach((id) => { const r = YBL.registration(id); if (r) r.status = status; }); YBL.commit(); };
  async function copySignLink(r) {
    const url = location.origin + `/sign/${r.id}?t=${r.agreements.guardian.token}`;
    try { await navigator.clipboard.writeText(url); toast("Signing link copied. Text or email it to the parent."); } catch (x) { window.prompt("Copy this link:", url); }
  }
  function paperSigned(r) {
    const name = window.prompt(`Parent/guardian name on the paper waiver for ${r.participant.first}:`, `${r.guardian.first} ${r.guardian.last}`.trim());
    if (!name) return;
    YBL.updateRegistration(r.id, { agreements: { ...r.agreements, parentPermission: true, guardian: { ...r.agreements.guardian, status: "signed", name, relationship: "Paper waiver (recorded by staff)", signedAt: YBL.localISO() } } });
    toast("Recorded as signed");
  }
  const markContacted = (r) => YBL.updateRegistration(r.id, { notes: [...(r.notes || []), { text: "Contacted family about their support request.", by: "Staff", at: new Date().toISOString() }] });
  function printList(title, rows, cols) {
    openModal(title, `<div class="summary-doc"><div class="doc-head"><div><h3 style="margin:0">${e(title)}</h3><div class="muted">${progFilter === "all" ? "All programs" : e(prog(progFilter).name)} · ${rows.length} people · printed ${new Date().toLocaleDateString("en-US")}</div></div><img src="assets/logo-ybl-sm.png" alt=""></div>
      <table class="doc-table"><thead><tr><th>#</th><th>Name</th><th>Program</th>${cols.map(([h]) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td><b>${e(r.participant.last)}, ${e(r.participant.first)}</b></td><td>${e(prog(r.programId).name)}</td>${cols.map(([, f]) => `<td>${e(f(r))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`, { print: true, wide: true });
  }
  const personRow = (r, actions) => { const p = prog(r.programId); return `<div class="t-row" data-open="${r.id}"><span class="av" style="background:${p.color}">${e(initials(r))}</span><div class="t-main"><b>${e(r.participant.first)} ${e(r.participant.last)}</b><small>${e(p.name)} · ${YBL.isAdult(r) ? "Parent" : e(r.participant.grade) + (r.participant.grade && !/adult/i.test(r.participant.grade) ? " grade" : "")} · ${YBL.pretty(r.createdAt)}</small></div><div class="flags">${flags(r)}</div><div class="t-actions">${actions}</div></div>`; };

  /* ---------- Today ---------- */
  function today() {
    const R = YBL.registrations();
    const c = actionCounts();
    const pending = R.filter((r) => r.status === "Pending").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const sig = R.filter((r) => YBL.guardianPending(r));
    const msgs = YBL.inbox().filter((m) => m.status === "new");
    const follow = R.filter((r) => r.needs.length && !(r.notes || []).length).sort((a, b) => b.needs.length - a.needs.length);
    const now = YBL.localISO().slice(0, 16), soon = YBL.localISO(new Date(Date.now() + 14 * 864e5)).slice(0, 16);
    const accounts = Object.values(YBL.state.accounts);
    const upcoming = YBL.events().filter((x) => x.date >= now && x.date <= soon).sort((a, b) => a.date.localeCompare(b.date));
    const alerts = YBL.programs().filter((p) => p.regOpen !== false).map((p) => { const rs = R.filter((r) => r.programId === p.id); const filled = rs.filter((r) => r.status === "Active" || r.status === "Pending").length; return { p, filled, pct: p.capacity ? Math.round((filled / p.capacity) * 100) : 0, wait: rs.filter((r) => r.status === "Waitlist").length }; }).filter((x) => x.pct >= 80 || x.wait).sort((a, b) => b.pct - a.pct);
    const hr = new Date().getHours();
    const total = c.approve + c.sig + c.msgs + c.follow;
    const active = R.filter((r) => r.status === "Active").length;
    const week = R.filter((r) => daysAgo(r.createdAt) <= 7).length;
    const card = (cls, icon, title, count, body, foot = "") => `<section class="t-card ${cls}"><header><span class="t-ico">${icon}</span><h3>${title}</h3>${count != null ? `<span class="t-count">${count}</span>` : ""}</header><div class="t-body">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</section>`;
    const empty = (txt) => `<p class="t-empty">✓ ${txt}</p>`;
    view.innerHTML = `
      <section class="hello">
        <div><span class="kicker">${new Date().toLocaleDateString("en-US", { weekday: "long" })}</span><h2>Good ${hr < 12 ? "morning" : hr < 17 ? "afternoon" : "evening"}, ${e((window.YBLMe && window.YBLMe.firstName()) || (YBL.currentAccount() || {}).first || "team")}</h2>
          <p>${total ? `You have <b>${total}</b> item${total === 1 ? "" : "s"} to handle: ${[c.approve && `${c.approve} to approve`, c.sig && `${c.sig} signature${c.sig === 1 ? "" : "s"} pending`, c.msgs && `${c.msgs} new message${c.msgs === 1 ? "" : "s"}`, c.follow && `${c.follow} famil${c.follow === 1 ? "y" : "ies"} to contact`].filter(Boolean).join(" · ")}.` : "You're all caught up. Nice work! 🎉"}</p></div>
        ${(() => { const em = ((YBL.currentAccount() || {}).email || "").toLowerCase(); const t = (YBL.team ? YBL.team() : []).find((x) => x.email.toLowerCase() === em) || {}; const nm = t.name || (YBL.currentAccount() || {}).first || ""; return t.photo ? `<button type="button" class="hello-me" title="Edit my profile" data-me-edit><img class="hello-photo" src="${e(t.photo)}" alt="${e(nm)}"></button>` : `<button type="button" class="hello-me" title="Add a profile photo" data-me-edit><span class="hello-initials">${e(nm.split(/\s+/).map((x) => x[0] || "").join("").slice(0, 2).toUpperCase() || "ME")}</span><small>Add photo</small></button>`; })()}
      </section>
      ${window.YBLMe ? '<section class="me-bar" id="me-bar"></section>' : ""}
      <div class="me-split">
        ${window.YBLCalendar ? '<section class="panel t-cal" id="today-cal"></section>' : ""}
        <div class="me-stats">
          <div class="kpi" style="--k:var(--green)"><small>Active participants</small><b>${active}</b></div>
          <div class="kpi" style="--k:var(--amber)"><small>Waiting for approval</small><b>${c.approve}</b></div>
          <div class="kpi" style="--k:var(--red)"><small>New this week</small><b>${week}</b></div>
          <div class="kpi" style="--k:var(--ink)"><small>Families served</small><b>${new Set(R.map((r) => r.unitId)).size}</b></div>
        </div>
      </div>
      <div class="t-grid">
        ${window.YBLWorkspace ? window.YBLWorkspace.todayCard(card, empty) : ""}
        ${card("wide", "✓", "Registrations to approve", pending.length, pending.slice(0, 6).map((r) => personRow(r, `<button class="btn btn-sm btn-green" data-approve="${r.id}">Approve</button><button class="btn btn-sm btn-quiet" data-wait="${r.id}">Waitlist</button>`)).join("") || empty("No registrations waiting."),
          pending.length ? `<button class="btn btn-sm" id="approve-all">Approve all ${pending.length}</button><a class="link-btn" href="#people?chip=approve">Review in People →</a>` : "")}
        ${card("", "✉", "New messages", msgs.length, msgs.slice(0, 4).map((m) => `<a class="t-row" href="#inbox"><span class="msg-type t-${m.type}">${YBL.INBOX_TYPES[m.type]}</span><div class="t-main"><b>${e(m.fields.name || m.fields.email || "—")}</b><small>${e((m.fields.message || m.fields.topic || m.fields.interest || (m.fields.interests || []).join?.(", ") || "").toString().slice(0, 70))}</small></div></a>`).join("") || empty("Inbox is clear."), msgs.length ? `<a class="link-btn" href="#inbox">Open inbox →</a>` : "")}
        ${card("", "♥", "Families waiting for help", follow.length, follow.slice(0, 5).map((r) => `<div class="t-row" data-open="${r.id}"><div class="t-main"><b>${e(r.guardian.first)} ${e(r.guardian.last)}</b><small>${r.needs.slice(0, 3).map((n) => e(n)).join(" · ")}${r.needs.length > 3 ? ` +${r.needs.length - 3}` : ""}</small></div><div class="t-actions"><a class="btn btn-sm btn-quiet" href="tel:${e(r.guardian.phone.replace(/\D/g, ""))}" onclick="event.stopPropagation()">Call</a><button class="btn btn-sm btn-quiet" data-contacted="${r.id}">Contacted</button></div></div>`).join("") || empty("Every family has been contacted."), follow.length ? `<a class="link-btn" href="#people?chip=help">All family needs →</a>` : "")}
        ${card("", "✍", "Parent signatures pending", sig.length, sig.map((r) => personRow(r, `<button class="btn btn-sm" data-sig="${r.id}">Copy link</button><button class="btn btn-sm btn-quiet" data-paper="${r.id}">Paper</button>`)).join("") || empty("All waivers are signed."))}
        ${card("", "◷", "Coming up (next 2 weeks)", upcoming.length, upcoming.map((x) => { const dt = new Date(x.date); const n = accounts.filter((a) => a.rsvps.includes(x.id)).length; return `<a class="t-row" href="#programs?tab=events"><span class="t-date"><small>${dt.toLocaleDateString("en-US", { month: "short" })}</small><b>${dt.getDate()}</b></span><div class="t-main"><b>${e(x.title)}</b><small>${dt.toLocaleDateString("en-US", { weekday: "short" })} ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · ${e(x.place)}</small></div><span class="t-rsvp">${n} going</span></a>`; }).join("") || empty("No events in the next 2 weeks."), `<a class="link-btn" href="#programs?tab=events">All events →</a>`)}
        ${card("", "▦", "Capacity alerts", alerts.length, alerts.map((x) => `<a class="t-row" href="#programs"><div class="t-main"><b>${e(x.p.name)}</b><div class="cap" style="--c:${x.p.color};margin-top:6px"><i style="width:${Math.min(100, x.pct)}%"></i></div></div><span class="t-rsvp">${x.pct}%${x.wait ? ` · ${x.wait} waitlist` : ""}</span></a>`).join("") || empty("Every program has room."))}
      </div>`;
    $$("[data-open]").forEach((el) => (el.onclick = (ev) => { if (!ev.target.closest("button, a")) openDrawer(el.dataset.open); }));
    $$("[data-approve]").forEach((b) => (b.onclick = () => { setStatus([b.dataset.approve], "Active"); toast("Approved ✓"); }));
    $$("[data-wait]").forEach((b) => (b.onclick = () => { setStatus([b.dataset.wait], "Waitlist"); toast("Moved to waitlist"); }));
    const aa = $("#approve-all");
    if (aa) aa.onclick = () => { if (confirm(`Approve all ${pending.length} pending registrations?`)) { setStatus(pending.map((r) => r.id), "Active"); toast(`Approved ${pending.length} registrations ✓`); } };
    $$("[data-contacted]").forEach((b) => (b.onclick = () => { markContacted(YBL.registration(b.dataset.contacted)); toast("Marked as contacted"); }));
    $$("[data-sig]").forEach((b) => (b.onclick = () => copySignLink(YBL.registration(b.dataset.sig))));
    $$("[data-paper]").forEach((b) => (b.onclick = () => paperSigned(YBL.registration(b.dataset.paper))));
    if (window.YBLWorkspace) window.YBLWorkspace.wireTasks(view);
    $$("[data-me-edit]").forEach((b) => (b.onclick = () => window.YBLWorkspace && window.YBLWorkspace.editProfile && window.YBLWorkspace.editProfile(((YBL.currentAccount() || {}).email || "").toLowerCase())));
    if (window.YBLMe && $("#me-bar")) window.YBLMe.mount($("#me-bar"));
    if (window.YBLCalendar && $("#today-cal")) window.YBLCalendar.todayCard($("#today-cal"));
  }

  /* ---------- Reports ---------- */
  function reportCharts() {
    const R = regs();
    const active = R.filter((r) => r.status === "Active").length;
    const pending = R.filter((r) => r.status === "Pending").length;
    const waitlist = R.filter((r) => r.status === "Waitlist").length;
    const week = R.filter((r) => daysAgo(r.createdAt) <= 7).length;
    const needs = R.filter((r) => r.needs.length).length;
    const families = new Set(R.map((r) => r.unitId)).size;
    const progs = progFilter === "all" ? YBL.programs(null, true) : [prog(progFilter)];
    const cap = progs.reduce((s, p) => s + p.capacity, 0);
    const filled = progs.reduce((s, p) => s + YBL.enrolled(p.id), 0);

    view.innerHTML = `
      <div class="kpis">
        <div class="kpi" style="--k:var(--ink)"><small>Total registrations</small><b>${R.length}</b><span class="up">+${week} this week</span></div>
        <div class="kpi" style="--k:var(--green)"><small>Active participants</small><b>${active}</b><span>${families} families</span></div>
        <div class="kpi" style="--k:var(--amber)"><small>Pending review</small><b>${pending}</b><span>${waitlist} on waitlist</span></div>
        <div class="kpi" style="--k:var(--red)"><small>Capacity filled</small><b>${cap ? Math.round((filled / cap) * 100) : 0}%</b><span>${filled} / ${cap} seats</span></div>
        <div class="kpi" style="--k:#b5651d"><small>Parent sign-ups</small><b>${R.filter((r) => YBL.isAdult(r)).length}</b><span>Family services</span></div>
        <div class="kpi" style="--k:#2c5aa0"><small>Families with needs</small><b>${needs}</b><span>${R.length ? Math.round((needs / R.length) * 100) : 0}% of registrations</span></div>
      </div>
      <div class="panels">
        <section class="panel c7"><div class="ph"><h3>Enrollment by program</h3><p>Active · Pending · Waitlist vs capacity</p></div>
          <div class="prog-rows">${progs.map((p) => {
            const rs = YBL.registrations().filter((r) => r.programId === p.id);
            const a = rs.filter((r) => r.status === "Active").length, pe = rs.filter((r) => r.status === "Pending").length, w = rs.filter((r) => r.status === "Waitlist").length;
            const base = Math.max(p.capacity, a + pe + w) || 1;
            return `<div class="prog-row"><b><span class="prog-tag" style="--c:${p.color}">${e(p.name)}</span></b><div class="track" title="${a} active, ${pe} pending, ${w} waitlist of ${p.capacity}"><i style="width:${(a / base) * 100}%;background:${p.color}"></i><i style="width:${(pe / base) * 100}%;background:${p.color};opacity:.45"></i><i style="width:${(w / base) * 100}%;background:repeating-linear-gradient(45deg,#bbb 0 4px,#ddd 4px 8px)"></i></div><span>${a + pe}/${p.capacity}</span></div>`;
          }).join("")}</div>
          <div class="legend"><span><i style="background:#555"></i>Active</span><span><i style="background:#555;opacity:.45"></i>Pending</span><span><i style="background:repeating-linear-gradient(45deg,#bbb 0 3px,#ddd 3px 6px)"></i>Waitlist</span></div>
        </section>
        <section class="panel c5"><div class="ph"><h3>Registration status</h3></div><div class="chart-box"><canvas id="ch-status"></canvas></div></section>
        <section class="panel c8"><div class="ph"><h3>Registrations over time</h3><p>Weekly, by channel</p></div><div class="chart-box"><canvas id="ch-time"></canvas></div></section>
        <section class="panel c4"><div class="ph"><h3>Recent sign-ups</h3><a href="#people" style="font-size:.8rem;font-weight:700">View all →</a></div>
          <div class="list-mini">${[...R].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6).map((r) => `<div data-open="${r.id}" style="cursor:pointer"><div class="who"><span class="av" style="background:${prog(r.programId).color}">${e(initials(r))}</span><div><b>${e(r.participant.first)} ${e(r.participant.last)}</b><small>${e(prog(r.programId).name)}</small></div></div><small class="muted">${YBL.pretty(r.createdAt)}</small></div>`).join("") || '<p class="muted">No registrations yet.</p>'}</div>
        </section>
        <section class="panel c4"><div class="ph"><h3>Grade distribution</h3></div><div class="chart-box"><canvas id="ch-grade"></canvas></div></section>
        <section class="panel c4"><div class="ph"><h3>Family needs</h3><a href="#people?chip=help" style="font-size:.8rem;font-weight:700">Follow up →</a></div><div class="chart-box"><canvas id="ch-needs"></canvas></div></section>
        <section class="panel c4"><div class="ph"><h3>How families heard about us</h3></div><div class="chart-box"><canvas id="ch-heard"></canvas></div></section>
        <section class="panel c6"><div class="ph"><h3>Demographics: gender</h3></div><div class="chart-box" style="height:200px"><canvas id="ch-gender"></canvas></div></section>
        <section class="panel c6"><div class="ph"><h3>Demographics: race / ethnicity</h3></div><div class="chart-box" style="height:200px"><canvas id="ch-race"></canvas></div></section>
      </div>`;
    $$("[data-open]").forEach((el) => (el.onclick = () => openDrawer(el.dataset.open)));
    if (!window.Chart) return;
    Chart.defaults.font.family = "Barlow, system-ui, sans-serif";
    Chart.defaults.color = "#6b6a66";
    const count = (arr) => arr.reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {});
    const palette = ["#0d0d0d", "#d71920", "#1a9a4b", "#c77700", "#2c5aa0", "#8a2be2", "#7a4b2a", "#888"];
    const mk = (id, cfg) => charts.push(new Chart($(id), { ...cfg, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, ...cfg.options } }));

    const st = count(R.map((r) => r.status));
    mk("#ch-status", { type: "doughnut", data: { labels: YBL.STATUSES, datasets: [{ data: YBL.STATUSES.map((s) => st[s] || 0), backgroundColor: ["#1a9a4b", "#e0a100", "#6c5ce7", "#bbb"], borderWidth: 0 }] }, options: { cutout: "68%", plugins: { legend: { display: true, position: "right" } } } });

    const start = new Date(2026, 6, 6); const weeks = [];
    for (let d = new Date(start); d <= new Date(); d.setDate(d.getDate() + 7)) weeks.push(new Date(d));
    const bucket = (type) => weeks.map((w, i) => R.filter((r) => r.regType === type && new Date(r.createdAt) >= w && (i === weeks.length - 1 || new Date(r.createdAt) < weeks[i + 1])).length);
    mk("#ch-time", { type: "bar", data: { labels: weeks.map((w) => w.toLocaleDateString("en-US", { month: "short", day: "numeric" })), datasets: [{ label: "Online", data: bucket("Online"), backgroundColor: "#0d0d0d", borderRadius: 4 }, { label: "In-house", data: bucket("In-house"), backgroundColor: "#d71920", borderRadius: 4 }] }, options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { precision: 0 }, grid: { color: "#eee" } } }, plugins: { legend: { display: true, position: "top", align: "end" } } } });

    const grades = YBL.GRADES.filter((g) => R.some((r) => !YBL.isAdult(r) && r.participant.grade === g));
    const gc = count(R.map((r) => r.participant.grade));
    mk("#ch-grade", { type: "bar", data: { labels: grades, datasets: [{ data: grades.map((g) => gc[g]), backgroundColor: "#1a9a4b", borderRadius: 4 }] }, options: { scales: { x: { grid: { display: false } }, y: { ticks: { precision: 0 }, grid: { color: "#eee" } } } } });

    const nc = count(R.flatMap((r) => r.needs));
    const nl = YBL.NEEDS.filter((n) => nc[n]);
    mk("#ch-needs", { type: "bar", data: { labels: nl, datasets: [{ data: nl.map((n) => nc[n]), backgroundColor: "#d71920", borderRadius: 4 }] }, options: { indexAxis: "y", scales: { x: { ticks: { precision: 0 }, grid: { color: "#eee" } }, y: { grid: { display: false } } } } });

    const hc = Object.entries(count(R.map((r) => r.heardFrom || "Unknown"))).sort((a, b) => b[1] - a[1]).slice(0, 7);
    mk("#ch-heard", { type: "doughnut", data: { labels: hc.map((x) => x[0]), datasets: [{ data: hc.map((x) => x[1]), backgroundColor: palette, borderWidth: 0 }] }, options: { cutout: "60%", plugins: { legend: { display: true, position: "right", labels: { boxWidth: 10, font: { size: 11 } } } } } });

    const gen = count(R.map((r) => r.participant.gender || "Unknown"));
    mk("#ch-gender", { type: "bar", data: { labels: Object.keys(gen), datasets: [{ data: Object.values(gen), backgroundColor: ["#0d0d0d", "#d71920", "#1a9a4b", "#888"], borderRadius: 4 }] }, options: { indexAxis: "y", scales: { x: { ticks: { precision: 0 } }, y: { grid: { display: false } } } } });
    const race = Object.entries(count(R.map((r) => r.participant.race || "Unknown"))).sort((a, b) => b[1] - a[1]);
    mk("#ch-race", { type: "bar", data: { labels: race.map((x) => x[0]), datasets: [{ data: race.map((x) => x[1]), backgroundColor: "#2c5aa0", borderRadius: 4 }] }, options: { indexAxis: "y", scales: { x: { ticks: { precision: 0 } }, y: { grid: { display: false } } } } });
  }

  function reports() {
    reportCharts();
    const R = regs();
    const signed = R.filter((r) => r.agreements.waiver && !YBL.guardianPending(r)).length;
    view.insertAdjacentHTML("afterbegin", `
      <div class="report-bar"><div><h3>Season report</h3><p class="muted">Enrollment, demographics and family needs${progFilter === "all" ? "" : " for " + e(prog(progFilter).name)}. Use the funder report for grant applications.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-red btn-sm" id="funder">Funder report</button><button class="btn btn-sm btn-quiet" id="funder-csv">Download summary CSV</button></div></div>
      <div class="kpis slim">
        <div class="kpi" style="--k:var(--green)"><small>Waivers complete</small><b>${R.length ? Math.round((signed / R.length) * 100) : 0}%</b></div>
        <div class="kpi" style="--k:var(--ink)"><small>Do-not-photograph</small><b>${R.filter((r) => !r.agreements.mediaConsent).length}</b></div>
        <div class="kpi" style="--k:var(--red)"><small>No transport permission</small><b>${R.filter((r) => !r.agreements.transportPermission).length}</b></div>
        <div class="kpi" style="--k:#2c5aa0"><small>Returning participants</small><b>${R.length ? Math.round((R.filter((r) => r.returning).length / R.length) * 100) : 0}%</b></div>
      </div>`);
    $("#funder").onclick = funderReport;
    $("#funder-csv").onclick = () => YBL.download(`ybl-season-summary-${progFilter}-${new Date().toISOString().slice(0, 10)}.csv`, summaryRows().map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(",")).join("\n"));
  }
  // Aggregate numbers only (no names): safe to share with funders
  function summaryData() {
    const R = regs().filter((r) => r.status !== "Inactive");
    const count = (arr) => arr.reduce((m, k) => ((m[k || "Not provided"] = (m[k || "Not provided"] || 0) + 1), m), {});
    const youth = R.filter((r) => !YBL.isAdult(r));
    const band = (r) => { const g = YBL.gradeNum(r.participant.grade); return g == null ? "Not provided" : g <= 5 ? "Elementary (K–5)" : g <= 8 ? "Middle (6–8)" : "High school (9–12)"; };
    return {
      total: R.length, youth: youth.length, parents: R.length - youth.length, families: new Set(R.map((r) => r.unitId)).size,
      returning: R.filter((r) => r.returning).length,
      byProgram: (progFilter === "all" ? YBL.programs(null, true) : [prog(progFilter)]).map((p) => [p.name, R.filter((r) => r.programId === p.id).length, p.capacity]),
      gender: count(youth.map((r) => r.participant.gender)), race: count(youth.map((r) => r.participant.race)), grades: count(youth.map(band)),
      needs: count(R.flatMap((r) => r.needs)), withNeeds: R.filter((r) => r.needs.length).length, transport: R.filter((r) => r.transport).length,
      zip: Object.entries(count(R.map((r) => r.participant.zip))).sort((a, b) => b[1] - a[1]).slice(0, 8),
    };
  }
  function summaryRows() {
    const d = summaryData();
    const rows = [["Section", "Item", "Count"], ["Totals", "Registrations", d.total], ["Totals", "Youth participants", d.youth], ["Totals", "Parents (family services)", d.parents], ["Totals", "Families served", d.families], ["Totals", "Returning participants", d.returning], ["Totals", "Families requesting support", d.withNeeds]];
    d.byProgram.forEach(([n, c, cap]) => rows.push(["Enrollment", n, `${c} of ${cap}`]));
    [["Gender (youth)", d.gender], ["Race / ethnicity (youth)", d.race], ["School level (youth)", d.grades], ["Family needs", d.needs]].forEach(([sec, obj]) => Object.entries(obj).forEach(([k, v]) => rows.push([sec, k, v])));
    d.zip.forEach(([z, n]) => rows.push(["ZIP codes served", z, n]));
    return rows;
  }
  function funderReport() {
    const d = summaryData();
    const pct = (n, t) => (t ? Math.round((n / t) * 100) + "%" : "—");
    const table = (title, obj, total) => `<h4>${title}</h4><table class="doc-table"><tbody>${Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${e(k)}</td><td style="text-align:right">${v}</td><td style="text-align:right;color:var(--muted)">${pct(v, total)}</td></tr>`).join("")}</tbody></table>`;
    openModal("Funder report", `<div class="summary-doc">
      <div class="doc-head"><div><h3 style="margin:0">Young Born Leaders · Season impact summary</h3><div class="muted">Fall 2026 · ${progFilter === "all" ? "All programs" : e(prog(progFilter).name)} · Generated ${new Date().toLocaleDateString("en-US", { dateStyle: "long" })}</div></div><img src="assets/logo-ybl.png" alt=""></div>
      <div class="report-kpis"><div><b>${d.youth}</b><span>Youth participants</span></div><div><b>${d.families}</b><span>Families served</span></div><div><b>${d.parents}</b><span>Parents in family services</span></div><div><b>${pct(d.returning, d.total)}</b><span>Returning participants</span></div></div>
      <h4>Enrollment by program</h4><table class="doc-table"><thead><tr><th>Program</th><th style="text-align:right">Enrolled</th><th style="text-align:right">Capacity</th></tr></thead><tbody>${d.byProgram.map(([n, c, cap]) => `<tr><td>${e(n)}</td><td style="text-align:right">${c}</td><td style="text-align:right">${cap}</td></tr>`).join("")}</tbody></table>
      <div class="report-cols"><div>${table("School level (youth)", d.grades, d.youth)}${table("Gender (youth)", d.gender, d.youth)}</div><div>${table("Race / ethnicity (youth)", d.race, d.youth)}${table("ZIP codes served (top 8)", Object.fromEntries(d.zip), d.total)}</div></div>
      ${table(`Family support requested (${d.withNeeds} families)`, d.needs, d.withNeeds)}
      <p class="muted" style="font-size:.78rem;margin-top:14px">Counts exclude inactive registrations. No names or contact details are included. Young Born Leaders is a fiscally sponsored project of New Sun Rising.</p>
    </div>`, { print: true, wide: true });
  }

  /* ---------- People (registrations, family needs & waivers in one list) ---------- */
  const CHIPS = [
    ["all", "Everyone", () => true],
    ["approve", "Needs approval", (r) => r.status === "Pending"],
    ["new7", "New this week", (r) => daysAgo(r.createdAt) <= 7],
    ["sig", "Awaiting signature", (r) => YBL.guardianPending(r)],
    ["help", "Needs help", (r) => r.needs.length > 0],
    ["allergy", "Allergies", (r) => !!r.health.allergies],
    ["nophoto", "No photos", (r) => !r.agreements.mediaConsent],
    ["transport", "Needs transport", (r) => r.transport],
    ["waitlist", "Waitlist", (r) => r.status === "Waitlist"],
    ["youth", "Youth", (r) => !YBL.isAdult(r)],
    ["parents", "Parents", (r) => YBL.isAdult(r)],
  ];
  function filteredRows() {
    const q = tableState.q.toLowerCase();
    const chip = (CHIPS.find((c) => c[0] === tableState.chip) || CHIPS[0])[2];
    let rows = regs().filter((r) => {
      if (!chip(r)) return false;
      if (tableState.status !== "all" && r.status !== tableState.status) return false;
      if (tableState.chip === "help" && tableState.need && !r.needs.includes(tableState.need)) return false;
      if (!q) return true;
      return [r.participant.first, r.participant.last, r.memberId, r.guardian.first, r.guardian.last, r.guardian.email, r.guardian.phone, r.participant.school, prog(r.programId).name].join(" ").toLowerCase().includes(q);
    });
    const key = { name: (r) => (r.participant.last + r.participant.first).toLowerCase(), program: (r) => prog(r.programId).name, grade: (r) => YBL.gradeNum(r.participant.grade) ?? 99, status: (r) => r.status, createdAt: (r) => r.createdAt, guardian: (r) => r.guardian.last.toLowerCase() }[tableState.sort] || ((r) => r.createdAt);
    rows.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * tableState.dir);
    if (tableState.group) rows.sort((a, b) => (a.unitId > b.unitId ? 1 : a.unitId < b.unitId ? -1 : 0));
    return rows;
  }

  function people() {
    if (routeParams.get("chip")) { tableState.chip = routeParams.get("chip"); tableState.need = ""; routeParams = new URLSearchParams(); }
    const R = regs();
    view.innerHTML = `
      <div class="chip-bar" id="chip-bar">${CHIPS.map(([k, l, f]) => { const n = R.filter(f).length; return `<button class="pchip ${tableState.chip === k ? "on" : ""} ${["approve", "sig"].includes(k) && n ? "hot" : ""}" data-chip="${k}">${l}<em>${n}</em></button>`; }).join("")}</div>
      ${tableState.chip === "help" ? `<div class="chip-bar sub">${YBL.NEEDS.map((n) => `<button class="pchip sm ${tableState.need === n ? "on" : ""}" data-need="${n}">${n}<em>${R.filter((r) => r.needs.includes(n)).length}</em></button>`).join("")}</div>` : ""}
      <div class="toolbar">
        <div class="search"><input class="input" id="q" placeholder="Filter by name, member ID, guardian, phone, school…" value="${e(tableState.q)}"></div>
        <select class="input" id="f-status"><option value="all">Any status</option>${YBL.STATUSES.map((st) => `<option ${tableState.status === st ? "selected" : ""}>${st}</option>`).join("")}</select>
        <label class="check-inline"><input type="checkbox" id="f-group" ${tableState.group ? "checked" : ""}> Group by family</label>
        ${tableState.chip === "nophoto" ? '<button class="btn btn-sm" id="print-list">Print do-not-photograph list</button>' : tableState.chip === "allergy" ? '<button class="btn btn-sm" id="print-list">Print allergy list</button>' : tableState.chip === "transport" ? '<button class="btn btn-sm" id="print-list">Print transport list</button>' : ""}
        <button class="btn btn-red btn-sm" id="add-reg">+ In-house registration</button>
      </div>
      <div class="table-wrap"><table class="data people"><thead><tr>
        <th style="width:34px;cursor:default"><input type="checkbox" id="sel-all" aria-label="Select all"></th>
        <th data-s="name">Name</th><th data-s="program">Program</th><th data-s="grade">Grade · age</th><th data-s="guardian">Parent / guardian</th><th data-s="status">Status</th><th style="cursor:default">Alerts</th><th data-s="createdAt">Registered</th><th style="cursor:default;text-align:right">Quick actions</th>
      </tr></thead><tbody id="rows"></tbody></table></div>
      <div class="table-foot"><span id="count"></span><div class="bulk" id="bulk"></div></div>`;
    const actions = (r) => YBL.guardianPending(r) ? `<button class="btn btn-sm" data-sig="${r.id}">Copy sign link</button>`
      : r.status === "Pending" ? `<button class="btn btn-sm btn-green" data-approve="${r.id}">Approve</button><button class="btn btn-sm btn-quiet" data-wait="${r.id}">Waitlist</button>`
      : r.status === "Waitlist" ? `<button class="btn btn-sm btn-green" data-approve="${r.id}">Approve</button>`
      : tableState.chip === "help" && !(r.notes || []).length ? `<button class="btn btn-sm btn-quiet" data-contacted="${r.id}">Mark contacted</button>` : `<span class="open-hint">Open ›</span>`;
    const draw = () => {
      const rows = filteredRows();
      $$("th[data-s]").forEach((th) => { th.classList.toggle("sorted", th.dataset.s === tableState.sort); th.classList.toggle("asc", tableState.dir === 1); });
      let lastUnit = null;
      const unitSize = rows.reduce((m, r) => ((m[r.unitId] = (m[r.unitId] || 0) + 1), m), {});
      $("#rows").innerHTML = rows.map((r) => {
        const p = prog(r.programId);
        const fam = tableState.group && r.unitId !== lastUnit && unitSize[r.unitId] > 1 ? `<tr class="fam-row"><td colspan="9">Family · ${e(r.guardian.first)} ${e(r.guardian.last)} · ${unitSize[r.unitId]} members · ${e(r.guardian.phone)}</td></tr>` : "";
        lastUnit = r.unitId;
        return `${fam}<tr data-id="${r.id}" class="${tableState.selected.has(r.id) ? "sel" : ""}">
        <td onclick="event.stopPropagation()"><input type="checkbox" data-sel="${r.id}" ${tableState.selected.has(r.id) ? "checked" : ""} aria-label="Select"></td>
        <td><div class="who"><span class="av" style="background:${p.color}">${e(initials(r))}</span><div><b>${e(r.participant.first)} ${e(r.participant.last)}</b><small>${YBL.isAdult(r) ? '<span class="type-tag">Parent</span> ' : r.type === "self" ? '<span class="type-tag self">Self</span> ' : ""}${e(r.memberId)}${r.returning ? " · Returning" : ""}</small></div></div></td>
        <td><span class="prog-tag" style="--c:${p.color}">${e(p.name)}</span></td>
        <td>${YBL.isAdult(r) ? "Adult" : e(r.participant.grade)} · ${YBL.age(r.participant.dob)}</td>
        <td><b style="font-weight:600">${e(r.guardian.first)} ${e(r.guardian.last)}</b><br><small class="muted">${e(r.guardian.phone)}</small></td>
        <td>${pill(r.status)}</td><td><div class="flags">${flags(r)}${tableState.chip === "help" ? r.needs.map((n) => `<span class="flag nd">${e(n)}</span>`).join("") : ""}</div></td>
        <td>${YBL.pretty(r.createdAt)}</td>
        <td class="row-actions" onclick="event.stopPropagation()">${actions(r)}</td></tr>`;
      }).join("") || `<tr><td colspan="9" class="empty">${tableState.chip === "approve" ? "✓ Nothing waiting for approval." : "No one matches these filters."}</td></tr>`;
      $("#count").textContent = `${rows.length} of ${regs().length} people`;
      const n = tableState.selected.size;
      $("#bulk").innerHTML = n ? `<b style="color:var(--ink)">${n} selected</b><button class="btn btn-sm btn-green" id="bulk-approve">Approve</button><button class="btn btn-sm btn-quiet" id="bulk-wait">Waitlist</button><select class="input status-select" id="bulk-status"><option value="">More…</option>${YBL.STATUSES.map((st) => `<option>${st}</option>`).join("")}</select><button class="btn btn-sm btn-quiet" id="bulk-export">Export</button><button class="btn btn-sm btn-quiet" id="bulk-clear">Clear</button>` : `<button class="btn btn-sm btn-quiet" id="export-view">Export these ${rows.length}</button>`;
      $$("#rows tr[data-id]").forEach((tr) => (tr.onclick = () => openDrawer(tr.dataset.id)));
      $$("[data-sel]").forEach((cb) => (cb.onchange = () => { cb.checked ? tableState.selected.add(cb.dataset.sel) : tableState.selected.delete(cb.dataset.sel); draw(); }));
      $$("[data-approve]").forEach((b) => (b.onclick = () => { setStatus([b.dataset.approve], "Active"); toast("Approved ✓"); }));
      $$("[data-wait]").forEach((b) => (b.onclick = () => { setStatus([b.dataset.wait], "Waitlist"); toast("Moved to waitlist"); }));
      $$("[data-sig]").forEach((b) => (b.onclick = () => copySignLink(YBL.registration(b.dataset.sig))));
      $$("[data-contacted]").forEach((b) => (b.onclick = () => { markContacted(YBL.registration(b.dataset.contacted)); toast("Marked as contacted"); }));
      const bulk = (st) => { const ids = [...tableState.selected]; setStatus(ids, st); tableState.selected.clear(); toast(`${ids.length} set to ${st}`); };
      const ba = $("#bulk-approve"); if (ba) ba.onclick = () => bulk("Active");
      const bw = $("#bulk-wait"); if (bw) bw.onclick = () => bulk("Waitlist");
      const bs = $("#bulk-status"); if (bs) bs.onchange = () => bs.value && bulk(bs.value);
      const be = $("#bulk-export"); if (be) be.onclick = () => exportRows(rows.filter((r) => tableState.selected.has(r.id)), "selected");
      const bc = $("#bulk-clear"); if (bc) bc.onclick = () => { tableState.selected.clear(); draw(); };
      const ev = $("#export-view"); if (ev) ev.onclick = () => exportRows(rows, tableState.chip);
      $("#sel-all").checked = rows.length > 0 && rows.every((r) => tableState.selected.has(r.id));
    };
    $$("[data-chip]").forEach((b) => (b.onclick = () => { tableState.chip = b.dataset.chip; tableState.need = ""; tableState.selected.clear(); history.replaceState(null, "", "#people" + (b.dataset.chip === "all" ? "" : "?chip=" + b.dataset.chip)); routeParams = new URLSearchParams(); people(); }));
    $$("[data-need]").forEach((b) => (b.onclick = () => { tableState.need = tableState.need === b.dataset.need ? "" : b.dataset.need; people(); }));
    $("#q").oninput = (ev) => { tableState.q = ev.target.value; draw(); };
    $("#f-status").onchange = (ev) => { tableState.status = ev.target.value; draw(); };
    $("#f-group").onchange = (ev) => { tableState.group = ev.target.checked; draw(); };
    $("#sel-all").onchange = (ev) => { filteredRows().forEach((r) => (ev.target.checked ? tableState.selected.add(r.id) : tableState.selected.delete(r.id))); draw(); };
    $$("th[data-s]").forEach((th) => (th.onclick = () => { if (tableState.sort === th.dataset.s) tableState.dir *= -1; else { tableState.sort = th.dataset.s; tableState.dir = 1; } draw(); }));
    $("#add-reg").onclick = () => window.open("/account", "_blank");
    const pl = $("#print-list");
    if (pl) pl.onclick = () => {
      const rows = filteredRows();
      if (tableState.chip === "nophoto") printList("Do-not-photograph list", rows, [["Grade", (r) => r.participant.grade]]);
      if (tableState.chip === "allergy") printList("Allergy & medical alerts", rows, [["Allergy / medical", (r) => r.health.allergies], ["Emergency contact", (r) => `${r.emergency.name} ${r.emergency.phone}`]]);
      if (tableState.chip === "transport") printList("Transportation requests", rows, [["Address", (r) => `${r.participant.addr1}, ${r.participant.zip}`], ["Guardian phone", (r) => r.guardian.phone]]);
    };
    draw();
  }

  /* ---------- Detail drawer ---------- */
  function openDrawer(id) {
    const r = YBL.registration(id);
    if (!r) return;
    const bg = document.createElement("div"); bg.className = "drawer-bg";
    const dr = document.createElement("aside"); dr.className = "drawer"; dr.setAttribute("role", "dialog");
    const close = () => { bg.remove(); dr.remove(); document.removeEventListener("keydown", onKey); route(); };
    const onKey = (ev) => { if (ev.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    bg.onclick = close;
    let tab = "summary";
    const draw = () => {
      const p = prog(r.programId);
      dr.innerHTML = `
        <div class="drawer-head">
          <div class="who"><span class="av" style="background:${p.color};width:44px;height:44px;font-size:1rem">${e(initials(r))}</span></div>
          <div class="grow"><h3>${e(r.participant.first)} ${e(r.participant.last)}</h3><small class="muted">${e(r.memberId)} · ${e(p.name)} · Age ${YBL.age(r.participant.dob)}</small></div>
          <select class="input status-select" id="d-status" aria-label="Status">${YBL.STATUSES.map((s) => `<option ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          <button class="btn btn-sm btn-quiet" id="d-print">Print</button>
          <button class="icon-btn" id="d-close" aria-label="Close">×</button>
        </div>
        <div class="drawer-tabs">${[["summary", "Registration summary"], ["edit", "Edit"], ["notes", `Notes${(r.notes || []).length ? " (" + r.notes.length + ")" : ""}`]].map(([k, l]) => `<button data-t="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}</div>
        <div id="d-body"></div>`;
      const body = $("#d-body", dr);
      if (tab === "summary") body.innerHTML = `<div class="print-area">${YBL.summaryHTML(r)}</div>`;
      if (tab === "notes") {
        body.innerHTML = `<div class="notes">${(r.notes || []).map((n) => `<div class="note">${e(n.text)}<small>${e(n.by)} · ${new Date(n.at).toLocaleString("en-US")}</small></div>`).join("") || '<p class="muted">No notes yet. Log calls, follow-ups and resource referrals here.</p>'}
          <label class="field" style="margin-top:12px"><span>Add a note</span><textarea class="input" id="note-in" placeholder="e.g. Called guardian re: transportation, connected to food pantry…"></textarea></label><button class="btn btn-sm" style="margin-top:10px" id="note-add">Add note</button></div>`;
        $("#note-add", dr).onclick = () => { const t = $("#note-in", dr).value.trim(); if (!t) return; YBL.updateRegistration(r.id, { notes: [...(r.notes || []), { text: t, by: "Staff", at: new Date().toISOString() }] }); draw(); };
      }
      if (tab === "edit") {
        const fld = (path, label, type = "text", opts) => { const [o, k] = path.split("."); const v = k ? r[o][k] : r[o]; return `<label class="field"><span>${label}</span>${opts ? `<select class="input" data-p="${path}">${opts.map((x) => `<option ${x === v ? "selected" : ""}>${e(x)}</option>`).join("")}</select>` : `<input class="input" data-p="${path}" type="${type}" value="${e(v)}">`}</label>`; };
        body.innerHTML = `<div class="pad"><div class="grid g2">
          ${fld("programId", "Program", "text", YBL.programs(null, true).map((x) => x.id))}${fld("regType", "Registration type", "text", ["Online", "In-house"])}
          ${fld("participant.first", "First name")}${fld("participant.last", "Last name")}${fld("participant.dob", "Date of birth", "date")}${fld("participant.grade", "Grade", "text", YBL.GRADES)}
          ${fld("participant.school", "School")}${fld("participant.phone", "Participant phone")}
          ${fld("participant.addr1", "Address")}${fld("participant.zip", "ZIP")}
          ${fld("guardian.first", "Guardian first")}${fld("guardian.last", "Guardian last")}${fld("guardian.email", "Guardian email", "email")}${fld("guardian.phone", "Guardian phone")}
          ${fld("emergency.name", "Emergency contact")}${fld("emergency.phone", "Emergency phone")}
          ${fld("health.allergies", "Allergies / medical")}${fld("heardFrom", "Heard about us")}
        </div>${(r.answers || []).length ? `<div class="pq-answers"><h4>Program questions</h4>${r.answers.map((x) => `<div><small>${e(x.q)}</small><b>${e(x.a || "—")}</b></div>`).join("")}</div>` : ""}<div style="display:flex;justify-content:space-between;gap:10px;margin-top:20px;flex-wrap:wrap"><button class="btn btn-quiet btn-sm" id="d-del" style="color:var(--red);border-color:var(--soft-red)">Delete registration</button><button class="btn btn-green" id="d-save">Save changes</button></div></div>`;
        $("#d-save", dr).onclick = () => {
          $$("[data-p]", dr).forEach((i) => { const [o, k] = i.dataset.p.split("."); if (k) r[o][k] = i.value; else r[o] = i.value; });
          YBL.commit(); toast("Registration updated"); tab = "summary"; draw();
        };
        $("#d-del", dr).onclick = () => { if (confirm(`Delete ${r.participant.first} ${r.participant.last}'s registration? This can't be undone.`)) { YBL.deleteRegistration(r.id); toast("Registration deleted"); close(); } };
      }
      $$("[data-t]", dr).forEach((b) => (b.onclick = () => { tab = b.dataset.t; draw(); }));
      $("#d-close", dr).onclick = close;
      $("#d-print", dr).onclick = () => openModal("Registration Summary", YBL.summaryHTML(r), { print: true });
      $("#d-status", dr).onchange = (ev) => { YBL.updateRegistration(r.id, { status: ev.target.value }); toast(`Status set to ${ev.target.value}`); draw(); };
    };
    draw();
    document.body.append(bg, dr);
  }

  /* ---------- Programs ---------- */
  function programs() {
    const list = progFilter === "all" ? YBL.programs(null, true) : [prog(progFilter)];
    view.innerHTML = `<div class="toolbar"><p class="muted" style="margin:0;flex:1">Capacity, dates and grade bands here drive the public registration form in real time.</p><button class="btn btn-red btn-sm" id="new-prog">+ New program</button></div>
      <div class="pgrid">${list.map((p) => {
        const rs = YBL.registrations().filter((r) => r.programId === p.id);
        const a = rs.filter((r) => r.status === "Active").length, pe = rs.filter((r) => r.status === "Pending").length, w = rs.filter((r) => r.status === "Waitlist").length;
        const pct = p.capacity ? Math.min(100, Math.round(((a + pe) / p.capacity) * 100)) : 0;
        return `<article class="pcard" style="--c:${p.color}">
          <header><div><h3>${e(p.name)}</h3><small class="muted">${e(p.category)} · ${p.audience === "family" ? "Parents &amp; families" : "Grades " + e(p.grades)} · ${e(p.site)}</small></div>${p.archived ? '<span class="pill plain inactive">Archived</span>' : p.regOpen === false ? '<span class="pill plain red">Registration closed</span>' : `<span class="pill plain ${pct >= 100 ? "red" : pct >= 80 ? "pending" : "active"}">${pct >= 100 ? "Full" : pct + "% full"}</span>`}</header>
          <div class="cap"><i style="width:${pct}%"></i></div>
          <div class="pstats"><div><b>${a}</b><small>Active</small></div><div><b>${pe}</b><small>Pending</small></div><div><b>${w}</b><small>Waitlist</small></div><div><b>${Math.max(0, p.capacity - a - pe)}</b><small>Open</small></div></div>
          <small class="muted">${YBL.pretty(p.start)} – ${YBL.pretty(p.end)} · ${rs.filter((r) => r.health.allergies).length} allergy alerts · ${rs.filter((r) => r.transport).length} need transport</small>
          ${pageStatus(p)}
          <div class="row-btns"><button class="btn btn-sm" data-roster="${p.id}">Roster</button><a class="btn btn-sm btn-green" href="#attendance?p=${p.id}">✓ Attendance</a><button class="btn btn-sm btn-quiet" data-edit="${p.id}">Edit</button><button class="btn btn-sm btn-quiet" data-edit-page="${p.id}">Edit page &amp; photos</button><a class="btn btn-sm btn-quiet" href="/program/${p.id}" target="_blank" rel="noopener">Preview ↗</a><button class="btn btn-sm btn-quiet" data-copy-prog="${p.id}">Copy share link</button><button class="btn btn-sm btn-quiet" data-exp="${p.id}">Export CSV</button><a class="btn btn-sm btn-quiet" href="#people" data-filter="${p.id}">View all</a></div>
        </article>`; }).join("")}</div>`;
    $$("[data-roster]").forEach((b) => (b.onclick = () => roster(b.dataset.roster)));
    $$("[data-exp]").forEach((b) => (b.onclick = () => { const rows = YBL.registrations().filter((r) => r.programId === b.dataset.exp); YBL.download(`ybl-${b.dataset.exp}-${new Date().toISOString().slice(0, 10)}.csv`, YBL.toCSV(rows)); toast(`Exported ${rows.length} rows`); }));
    $$("[data-edit]").forEach((b) => (b.onclick = () => editProgram(prog(b.dataset.edit))));
    $$("[data-copy-prog]").forEach((b) => (b.onclick = async () => {
      const url = location.origin + `/program/${b.dataset.copyProg}`;
      try { await navigator.clipboard.writeText(url); toast("Program link copied. Paste it in a post, text or email."); } catch (x) { window.prompt("Copy this link:", url); }
    }));
    $$("[data-edit-page]").forEach((b) => (b.onclick = () => editProgram(prog(b.dataset.editPage), "page")));
    $$("[data-filter]").forEach((b) => (b.onclick = () => { progFilter = b.dataset.filter; }));
    $("#new-prog").onclick = () => editProgram(null);
  }

  function roster(pid) {
    const p = prog(pid);
    const rows = YBL.registrations().filter((r) => r.programId === pid && r.status !== "Inactive").sort((a, b) => a.participant.last.localeCompare(b.participant.last));
    openModal(`${p.name} roster`, `<div class="summary-doc"><div class="doc-head"><div><h3 style="margin:0">${e(p.name)} · Fall 2026 roster</h3><div class="muted">${e(p.site)} · ${YBL.pretty(p.start)} – ${YBL.pretty(p.end)} · ${rows.length} participants</div></div><img src="assets/logo-ybl-sm.png" alt=""></div>
      <table class="doc-table"><thead><tr><th>#</th><th>Participant</th><th>Grade</th><th>Guardian / phone</th><th>Emergency</th><th>Alerts</th><th>Status</th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td>${i + 1}</td><td><b>${e(r.participant.last)}, ${e(r.participant.first)}</b></td><td>${e(r.participant.grade)}</td><td>${e(r.guardian.first)} ${e(r.guardian.last)}<br>${e(r.guardian.phone)}</td><td>${e(r.emergency.name)}<br>${e(r.emergency.phone)}</td><td>${[r.health.allergies ? "⚠ " + e(r.health.allergies) : "", r.transport ? "Transport" : "", !r.agreements.mediaConsent ? "<b>No photos</b>" : ""].filter(Boolean).join("<br>") || "—"}</td><td>${e(r.status)}</td></tr>`).join("")}
      </tbody></table></div>`, { print: true, wide: true });
  }

  // Program page completeness, shown on each admin program card
  function pageStatus(p) {
    const D = p.details || {};
    const all = D.photos || [], shown = all.filter((ph) => ph.consent).length;
    const filled = [D.purpose, (D.activities || []).length, (D.outcomes || []).length, D.schedule, D.location, D.bring, D.leaders, D.partners, (D.faq || []).length].filter(Boolean).length;
    return `<div class="page-status">
      <div class="ps-thumbs">${all.slice(0, 4).map((ph) => `<img src="${ph.src}" alt="" class="${ph.consent ? "" : "hidden-ph"}">`).join("") || `<span class="ps-none">No photos yet</span>`}</div>
      <div class="ps-meta"><span class="pill plain ${D.reviewed ? "active" : "pending"}">${D.reviewed ? "Page approved" : "Draft content"}</span><small class="muted">${filled}/9 sections · ${shown} public photo${shown === 1 ? "" : "s"}${all.length > shown ? ` · ${all.length - shown} hidden` : ""}</small></div>
    </div>`;
  }

  // Shrinks uploads so they fit in browser storage in the preview (cloud storage replaces this at launch).
  function resizeImage(file, max = 1200, q = .78) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL("image/jpeg", q));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Couldn't read that image")); };
      img.src = url;
    });
  }

  function editProgram(p, startTab = "basics") {
    const isNew = !p;
    const w = JSON.parse(JSON.stringify(p || { id: "", name: "", category: "Leadership", grades: "", gradeMin: 6, gradeMax: 12, site: "", start: "2027-01-15", end: "2027-05-28", capacity: 30, color: "#d71920", fee: 0, icon: "★", desc: "", audience: "youth" }));
    w.details = Object.assign({ purpose: "", activities: [], outcomes: [], schedule: "", location: "", cost: "Free for members", bring: "", partners: "", leaders: "", faq: [], photos: [], highlights: [], reviewed: false }, w.details || {});
    if (!Array.isArray(w.details.highlights)) w.details.highlights = [];
    let tab = startTab, hlOpen = -1;
    const m = openModal(isNew ? "New program" : `Edit ${p.name}`, `<div class="ed-tabs" role="tablist"></div><div id="ed-body"></div>
      <div class="ed-foot">${isNew ? "<span></span>" : '<button type="button" class="btn btn-quiet btn-sm" id="p-del" style="color:var(--red)">Delete program</button>'}<div style="display:flex;gap:8px">${isNew ? "" : `<a class="btn btn-quiet btn-sm" href="/program/${w.id}" target="_blank" rel="noopener">Preview ↗</a>`}<button class="btn btn-green" id="p-save">Save program</button></div></div>`, { wide: true });
    const body = $("#ed-body", m.el);
    const lines = (arr) => (arr || []).join("\n");
    const field = (name, label, val, { type = "text", area = false, hint = "", span = "", ph = "" } = {}) => `<label class="field ${span}"><span>${label}</span>${area ? `<textarea class="input" name="${name}" placeholder="${e(ph)}">${e(val)}</textarea>` : `<input class="input" name="${name}" type="${type}" value="${e(val)}" placeholder="${e(ph)}">`}${hint ? `<div class="hint">${hint}</div>` : ""}</label>`;

    // Pull edits from the visible tab into the working copy
    function collect() {
      const f = $("#ed-form", m.el);
      if (!f) return;
      const d = Object.fromEntries(new FormData(f));
      const D = w.details;
      if (tab === "basics") Object.assign(w, d, { gradeMin: +d.gradeMin, gradeMax: +d.gradeMax, capacity: +d.capacity, fee: +d.fee, regOpen: !!d.regOpen, archived: !!d.archived });
      if (tab === "page") {
        Object.assign(D, { purpose: d.purpose, schedule: d.schedule, location: d.location, cost: d.cost, bring: d.bring, leaders: d.leaders, reviewed: !!d.reviewed });
        D.activities = d.activities.split("\n").map((x) => x.trim()).filter(Boolean);
        D.outcomes = d.outcomes.split("\n").map((x) => x.trim()).filter(Boolean);
        D.partners = d.partners.split("\n").map((x) => x.trim()).filter(Boolean).join(" · ");
        D.faq = $$(".faq-row", f).map((r) => ({ q: $("[data-q]", r).value.trim(), a: $("[data-a]", r).value.trim() })).filter((x) => x.q);
      }
    }

    function draw() {
      const D = w.details;
      $(".ed-tabs", m.el).innerHTML = [["basics", "Basics"], ["page", "Page content"], ["photos", `Photos & videos (${D.photos.length})`], ["inside", `Inside look (${D.highlights.length})`], ["questions", `Questions (${(D.questions || []).length})`]].map(([k, l]) => `<button type="button" data-tab="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("");
      if (tab === "basics") body.innerHTML = `<form class="pad grid g2" id="ed-form">
        ${field("name", "Program name", w.name, { span: "span2" })}
        <label class="field"><span>Category</span><select class="input" name="category">${["Mentorship", "Academic & Career", "Sports", "Leadership", "Family Services", "Arts", "Other"].map((c) => `<option ${c === w.category ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        ${field("site", "Site / location (short)", w.site)}
        ${field("gradeMin", "Lowest grade", w.gradeMin, { type: "number" })}${field("gradeMax", "Highest grade", w.gradeMax, { type: "number" })}
        ${field("start", "Start date", w.start, { type: "date" })}${field("end", "End date", w.end, { type: "date" })}
        ${field("capacity", "Capacity", w.capacity, { type: "number" })}${field("fee", "Fee ($)", w.fee || 0, { type: "number" })}
        <label class="field"><span>Card color</span><input class="input" type="color" name="color" value="${w.color}" style="height:46px;padding:4px"></label>
        ${field("icon", "Icon", w.icon)}
        <label class="field span2"><span>Who it's for</span><select class="input" name="audience"><option value="youth" ${w.audience !== "family" ? "selected" : ""}>Youth: parents register their child</option><option value="family" ${w.audience === "family" ? "selected" : ""}>Parents &amp; families: adults register themselves</option></select></label>
        ${field("desc", "Card summary (1–2 sentences on the program card)", w.desc, { area: true, span: "span2" })}
        <label class="check"><input type="checkbox" name="regOpen" ${w.regOpen !== false ? "checked" : ""}><span><b>Registration open</b><br><small class="muted">Uncheck to show "Registration closed" on the site</small></span></label>
        <label class="check"><input type="checkbox" name="archived" ${w.archived ? "checked" : ""}><span><b>Archived</b><br><small class="muted">Hidden from the public site; past records stay here</small></span></label>
      </form>`;
      if (tab === "page") body.innerHTML = `<form class="pad grid g2" id="ed-form">
        <div class="span2 ed-note">This is what families see when they tap <b>View details</b>. Use short, plain sentences.</div>
        ${field("purpose", "Purpose: why this program exists", D.purpose, { area: true, span: "span2" })}
        ${field("activities", "What they'll do (one per line)", lines(D.activities), { area: true })}
        ${field("outcomes", "What they'll gain (one per line)", lines(D.outcomes), { area: true })}
        ${field("schedule", "Schedule", D.schedule, { area: true })}
        ${field("location", "Location / address", D.location, { area: true })}
        ${field("cost", "Cost", D.cost)}${field("bring", "What to bring", D.bring)}
        ${field("leaders", "Led by", D.leaders)}
        ${field("partners", "Partners (one per line)", (D.partners || "").split("·").map((x) => x.trim()).filter(Boolean).join("\n"), { area: true })}
        <div class="span2"><div class="field"><span>FAQ</span></div><div id="faq-rows">${D.faq.map((f) => faqRow(f)).join("")}</div><button type="button" class="btn btn-quiet btn-sm" id="faq-add">+ Add question</button></div>
        <label class="check span2"><input type="checkbox" name="reviewed" ${D.reviewed ? "checked" : ""}><span><b>Content reviewed &amp; approved</b>. Removes the "Draft content" flag on the Programs page.</span></label>
      </form>`;
      const consentBox = `<div class="consent-box"><b>📷 Media consent</b><p>Only use photos and videos where every identifiable child has <b>media consent on file</b>. Check the <a href="#people?chip=media" target="_blank">do-not-photograph list</a> first. Items stay hidden from families until their consent box is checked.</p></div>`;
      if (tab === "photos") {
        body.innerHTML = `<form class="pad" id="ed-form">${consentBox}<p class="muted" style="font-size:.86rem;margin:12px 0">The first item is the cover on the program card. Videos can be uploaded (up to 50 MB) or added as a YouTube / Vimeo link.</p><div id="m-root"></div></form>`;
        YBLMedia.manager($("#m-root", m.el), D.photos, { folder: `programs/${w.id || "new"}`, onChange: () => ($('[data-tab="photos"]', m.el).textContent = `Photos & videos (${D.photos.length})`) });
      }
      if (tab === "inside") {
        const H = D.highlights;
        body.innerHTML = `<form class="pad" id="ed-form">
          <div class="ed-note">Stories families can open from this program's page, like <b>“2025 YBL Tournament”</b>: a short write-up with its own photos and videos. Great for showing what the program feels like.</div>
          <div class="hl-list">${H.map((h, i) => { const items = h.media || [], cover = items.find((x) => !YBLMedia.isVideo(x)) || items[0]; return `<div class="hl-row ${i === hlOpen ? "open" : ""}">
            <div class="hl-head"><span class="hl-thumb">${cover ? YBLMedia.thumb(cover) : "<span>＋</span>"}</span><div class="hl-txt"><b>${e(h.title || "Untitled story")}</b><small class="muted">${e(h.date || "No date")} · ${items.length} item${items.length === 1 ? "" : "s"}${h.show === false ? " · Hidden" : ""}</small></div>
              <div class="ph-tools"><button type="button" data-hl-mv="${i}" data-dir="-1" ${i ? "" : "disabled"} aria-label="Move up">↑</button><button type="button" data-hl-mv="${i}" data-dir="1" ${i < H.length - 1 ? "" : "disabled"} aria-label="Move down">↓</button><button type="button" data-hl-edit="${i}">${i === hlOpen ? "Done" : "Edit"}</button><button type="button" data-hl-rm="${i}">Remove</button></div></div>
            ${i === hlOpen ? `<div class="hl-body grid g2">
              <label class="field"><span>Title</span><input class="input" data-h="title" value="${e(h.title || "")}" placeholder="2025 YBL Tournament"></label>
              <label class="field"><span>When</span><input class="input" data-h="date" value="${e(h.date || "")}" placeholder="Summer 2025"></label>
              <label class="field span2"><span>The story</span><textarea class="input" data-h="summary" rows="5" placeholder="What happened, who took part, what it meant. Leave a blank line between paragraphs.">${e(h.summary || "")}</textarea></label>
              <label class="check span2"><input type="checkbox" data-h="show" ${h.show !== false ? "checked" : ""}><span><b>Show on the program page</b></span></label>
              <div class="span2"><div class="field"><span>Photos &amp; videos for this story</span></div><div id="hl-media"></div></div>
            </div>` : ""}</div>`; }).join("") || '<p class="muted">No stories yet.</p>'}</div>
          <button type="button" class="btn btn-sm" id="hl-add" style="margin-top:12px">+ Add a story</button>
          ${consentBox}</form>`;
        const tabLabel = () => ($('[data-tab="inside"]', m.el).textContent = `Inside look (${H.length})`);
        $$("[data-hl-edit]", m.el).forEach((b) => (b.onclick = () => { const i = +b.dataset.hlEdit; hlOpen = hlOpen === i ? -1 : i; draw(); }));
        $$("[data-hl-rm]", m.el).forEach((b) => (b.onclick = () => { const i = +b.dataset.hlRm; if (!confirm(`Remove “${H[i].title || "this story"}”?`)) return; H.splice(i, 1); hlOpen = -1; draw(); }));
        $$("[data-hl-mv]", m.el).forEach((b) => (b.onclick = () => { const i = +b.dataset.hlMv, j = i + +b.dataset.dir; [H[i], H[j]] = [H[j], H[i]]; hlOpen = hlOpen === i ? j : hlOpen === j ? i : hlOpen; draw(); }));
        $("#hl-add", m.el).onclick = () => { H.push({ id: "h" + Date.now().toString(36), title: "", date: "", summary: "", show: true, media: [] }); hlOpen = H.length - 1; draw(); tabLabel(); const t = $('[data-h="title"]', m.el); if (t) t.focus(); };
        if (hlOpen >= 0 && H[hlOpen]) {
          const h = H[hlOpen];
          h.media = h.media || [];
          $$("[data-h]", m.el).forEach((el) => (el.oninput = el.onchange = () => { h[el.dataset.h] = el.type === "checkbox" ? el.checked : el.value; }));
          YBLMedia.manager($("#hl-media", m.el), h.media, { folder: `programs/${w.id || "new"}/stories` });
        }
      }
      if (tab === "questions") {
        // Extra questions families answer when they pick this program (saved in program details, answers saved on the registration)
        D.questions = D.questions || [];
        const Q = D.questions;
        const TYPES = [["text", "Short answer"], ["long", "Paragraph"], ["choice", "Pick one"], ["yesno", "Yes / no"]];
        const row = (q, i) => `<div class="pq-row" data-i="${i}">
          <div class="pq-top"><b>${i + 1}.</b><input class="input" data-qk="label" value="${e(q.label)}" placeholder="Question, e.g. T-shirt size">
            <select class="input" data-qk="type">${TYPES.map(([v, l]) => `<option value="${v}" ${q.type === v ? "selected" : ""}>${l}</option>`).join("")}</select>
            <label class="check"><input type="checkbox" data-qk="required" ${q.required ? "checked" : ""}><span>Required</span></label>
            <button type="button" class="btn btn-sm btn-quiet" data-q-up title="Move up">↑</button><button type="button" class="btn btn-sm btn-quiet" data-q-del style="color:var(--red)">Remove</button></div>
          ${q.type === "choice" ? `<textarea class="input" data-qk="options" rows="2" placeholder="One choice per line, e.g.&#10;Small&#10;Medium&#10;Large">${e((q.options || []).join("\n"))}</textarea>` : ""}
          <input class="input" data-qk="help" value="${e(q.help || "")}" placeholder="Optional hint shown under the question"></div>`;
        body.innerHTML = `<div class="pad"><p class="muted" style="margin-top:0">Families answer these on the registration form right after choosing <b>${e(w.name || "this program")}</b>. Answers show on each registration and in the CSV export.</p>
          <div id="pq-rows">${Q.map(row).join("") || '<p class="muted">No questions yet.</p>'}</div>
          <button type="button" class="btn btn-sm" id="pq-add" style="margin-top:12px">+ Add a question</button></div>`;
        $("#pq-add", m.el).onclick = () => { Q.push({ id: "q" + Date.now().toString(36), label: "", type: "text", required: false, options: [], help: "" }); draw(); };
        $$(".pq-row", m.el).forEach((r) => {
          const q = Q[+r.dataset.i];
          $$("[data-qk]", r).forEach((inp) => (inp.oninput = inp.onchange = () => {
            const k = inp.dataset.qk;
            if (k === "required") q.required = inp.checked;
            else if (k === "options") q.options = inp.value.split("\n").map((x) => x.trim()).filter(Boolean);
            else q[k] = inp.value;
            if (k === "type" && inp.type !== "text") draw();
          }));
          $("[data-q-del]", r).onclick = () => { Q.splice(+r.dataset.i, 1); draw(); };
          $("[data-q-up]", r).onclick = () => { const i = +r.dataset.i; if (i > 0) { [Q[i - 1], Q[i]] = [Q[i], Q[i - 1]]; draw(); } };
        });
      }
      $$("[data-tab]", m.el).forEach((b) => (b.onclick = () => { collect(); tab = b.dataset.tab; draw(); }));
      const fa = $("#faq-add", m.el);
      if (fa) fa.onclick = () => { $("#faq-rows", m.el).insertAdjacentHTML("beforeend", faqRow({ q: "", a: "" })); };
      $$(".faq-rows, #faq-rows", m.el).forEach((r) => (r.onclick = (ev) => { const x = ev.target.closest("[data-faq-rm]"); if (x) x.closest(".faq-row").remove(); }));
    }
    function faqRow(f) { return `<div class="faq-row"><input class="input" data-q value="${e(f.q)}" placeholder="Question"><textarea class="input" data-a placeholder="Answer">${e(f.a)}</textarea><button type="button" class="icon-btn" data-faq-rm aria-label="Remove question">×</button></div>`; }

    $("#p-save", m.el).onclick = () => {
      collect();
      if (!String(w.name || "").trim()) { tab = "basics"; draw(); return toast("Program name is required"); }
      if (w.details.questions) w.details.questions = w.details.questions.filter((q) => String(q.label || "").trim()).map((q) => ({ ...q, label: q.label.trim(), options: q.type === "choice" ? (q.options || []) : [] }));
      if ((w.details.questions || []).some((q) => q.type === "choice" && !q.options.length)) { tab = "questions"; draw(); return toast("Add the choices for each \"Pick one\" question."); }
      const ord = (n) => (n == 0 ? "K" : YBL.GRADES[n]);
      w.grades = w.audience === "family" ? "Parents & families" : `${ord(+w.gradeMin)}–${ord(+w.gradeMax)}`;
      if (isNew) w.id = w.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36).slice(-3);
      if (!YBL.saveProgram(w)) return toast("Browser storage is full. Remove a photo or two. Cloud storage removes this limit at launch.");
      m.close(); toast("Program saved"); route();
    };
    const del = $("#p-del", m.el);
    if (del) del.onclick = () => {
      const n = YBL.registrations().filter((r) => r.programId === w.id).length;
      if (n) return toast(`Can't delete: ${n} registrations are linked to this program. Set it to capacity 0 instead.`);
      if (confirm(`Delete ${w.name}?`)) { YBL.deleteProgram(w.id); m.close(); route(); }
    };
    draw();
  }

  /* ---------- Programs & Events (tabs) ---------- */
  function programsEvents() {
    const tab = routeParams.get("tab") === "events" ? "events" : "programs";
    tab === "events" ? events() : programs();
    view.insertAdjacentHTML("afterbegin", `<div class="seg-tabs"><a href="#programs" class="${tab === "programs" ? "on" : ""}">Programs <em>${YBL.programs(null, true).length}</em></a><a href="#programs?tab=events" class="${tab === "events" ? "on" : ""}">Events <em>${YBL.events().length}</em></a></div>`);
  }

  /* ---------- Events ---------- */
  function events() {
    const accounts = Object.values(YBL.state.accounts);
    const list = [...YBL.events()].sort((a, b) => a.date.localeCompare(b.date));
    view.innerHTML = `<div class="toolbar"><p class="muted" style="margin:0;flex:1">Events show on family dashboards for matching programs. Families RSVP from their dashboard.</p><button class="btn btn-red btn-sm" id="new-ev">+ New event</button></div>
      <div class="table-wrap"><table class="data"><thead><tr><th>Event</th><th>When</th><th>Where</th><th>Programs</th><th>RSVPs</th><th></th></tr></thead><tbody>
      ${list.map((ev) => `<tr><td><b>${e(ev.title)}</b></td><td>${new Date(ev.date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</td><td>${e(ev.place)}</td><td>${ev.programs.includes("all") ? "All families" : ev.programs.map((p) => e(prog(p).name)).join(", ")}</td><td><button class="btn btn-sm btn-quiet" data-rsvps="${ev.id}"><b>${accounts.filter((a) => a.rsvps.includes(ev.id)).length}</b>&nbsp;going</button></td><td style="white-space:nowrap"><a class="btn btn-sm btn-green" href="#attendance?e=${ev.id}">✓ Check-in</a> <button class="btn btn-sm btn-quiet" data-ev="${ev.id}">Edit</button></td></tr>`).join("")}
      </tbody></table></div>`;
    const edit = (ev) => {
      const isNew = !ev; ev = ev || { id: "ev" + Date.now().toString(36), title: "", date: "2026-11-20T18:00", place: "", programs: ["all"] };
      const m = openModal(isNew ? "New event" : "Edit event", `<form class="pad grid g2" id="ef">
        <label class="field span2"><span>Title</span><input class="input" name="title" value="${e(ev.title)}" required></label>
        <label class="field"><span>Date & time</span><input class="input" type="datetime-local" name="date" value="${ev.date}"></label>
        <label class="field"><span>Location</span><input class="input" name="place" value="${e(ev.place)}"></label>
        <label class="check span2"><input type="checkbox" name="open" ${ev.open ? "checked" : ""}><span>Show on the public landing page (any family can RSVP)</span></label>
        <div class="span2"><div class="field"><span>Show to</span></div><div class="chips"><label class="chip"><input type="checkbox" name="programs" value="all" ${ev.programs.includes("all") ? "checked" : ""}><span>All families</span></label>${YBL.programs(null, true).map((p) => `<label class="chip"><input type="checkbox" name="programs" value="${p.id}" ${ev.programs.includes(p.id) ? "checked" : ""}><span>${e(p.name)}</span></label>`).join("")}</div></div>
        <div class="span2" style="display:flex;justify-content:space-between">${isNew ? "<span></span>" : '<button type="button" class="btn btn-quiet btn-sm" id="ev-del" style="color:var(--red)">Delete</button>'}<button class="btn btn-green">Save event</button></div></form>`);
      $("#ef", m.el).onsubmit = (x) => { x.preventDefault(); const f = x.target; const progs = $$('input[name="programs"]:checked', f).map((i) => i.value); YBL.saveEvent({ ...ev, title: f.title.value, date: f.date.value, place: f.place.value, open: f.open.checked, programs: progs.length ? progs : ["all"] }); m.close(); toast("Event saved"); route(); };
      const d = $("#ev-del", m.el); if (d) d.onclick = () => { YBL.deleteEvent(ev.id); m.close(); route(); };
    };
    $("#new-ev").onclick = () => edit(null);
    $$("[data-rsvps]").forEach((b) => (b.onclick = () => {
      const ev = YBL.events().find((x) => x.id === b.dataset.rsvps);
      const going = accounts.filter((a) => a.rsvps.includes(ev.id));
      openModal(`RSVPs · ${ev.title}`, `<div class="summary-doc"><p class="muted" style="margin-top:0">${new Date(ev.date).toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" })} · ${e(ev.place)} · <b>${going.length} going</b></p>
        <table class="doc-table"><thead><tr><th>#</th><th>Name</th><th>Email</th><th>Phone</th><th>Registered</th></tr></thead><tbody>
        ${going.map((a, i) => `<tr><td>${i + 1}</td><td><b>${e(a.first)} ${e(a.last)}</b></td><td>${e(a.email)}</td><td>${e(a.phone)}</td><td>${YBL.familyRegistrations(a.email).map((r) => e(r.participant.first) + " · " + e(prog(r.programId).name)).join("<br>") || "—"}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">No RSVPs yet.</td></tr>'}
        </tbody></table></div>`, { print: true });
    }));
    $$("[data-ev]").forEach((b) => (b.onclick = () => edit(YBL.events().find((x) => x.id === b.dataset.ev))));
  }

  /* ---------- Inbox (website form submissions) ---------- */
  let inboxType = "all";
  function inbox() {
    const T = YBL.INBOX_TYPES;
    const all = YBL.inbox();
    const list = all.filter((m) => inboxType === "all" || m.type === inboxType);
    const label = { name: "Name", email: "Email", phone: "Phone", org: "Organization", title: "Title", topic: "Topic", interest: "Interested in", interests: "Wants to help with", availability: "Availability", affiliation: "School / employer", adult: "18+", amount: "Amount ($)", frequency: "Frequency", dedication: "In honor of", message: "Message" };
    view.innerHTML = `
      <div class="kpis">${Object.entries(T).map(([k, l]) => `<div class="kpi" style="--k:${{ contact: "#2c5aa0", volunteer: "var(--green)", partner: "#c77700", donation: "var(--red)", newsletter: "var(--ink)" }[k]}"><small>${l}${k === "newsletter" ? " signups" : "s"}</small><b>${all.filter((m) => m.type === k).length}</b><span>${all.filter((m) => m.type === k && m.status === "new").length} new</span></div>`).join("")}</div>
      <div class="toolbar"><div class="chips">${[["all", "All"], ...Object.entries(T)].map(([k, l]) => `<label class="chip"><input type="radio" name="ibt" value="${k}" ${inboxType === k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
        <button class="btn btn-sm btn-quiet" id="ib-export" style="margin-left:auto">Export CSV</button>${inboxType === "newsletter" || inboxType === "all" ? '<button class="btn btn-sm btn-quiet" id="ib-emails">Copy newsletter emails</button>' : ""}</div>
      <div class="inbox">${list.map((m) => { const f = m.fields; return `<article class="msg ${m.status}">
        <header><span class="pill plain ${m.status === "new" ? "pending" : "active"}">${m.status === "new" ? "New" : "Handled"}</span><span class="msg-type t-${m.type}">${T[m.type]}</span><b>${e(f.name || f.email || "—")}</b>${f.org ? `<span class="muted">· ${e(f.org)}</span>` : ""}<small class="muted" style="margin-left:auto">${new Date(m.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</small></header>
        <dl>${Object.entries(f).filter(([k, v]) => v && (Array.isArray(v) ? v.length : String(v).trim()) && !["name", "org", "other"].includes(k)).map(([k, v]) => `<div class="${k === "message" ? "full" : ""}"><dt>${label[k] || k}</dt><dd>${k === "email" ? `<a href="mailto:${e(v)}">${e(v)}</a>` : k === "phone" ? `<a href="tel:${e(String(v).replace(/\D/g, ""))}">${e(v)}</a>` : e(Array.isArray(v) ? v.join(", ") : v)}</dd></div>`).join("")}</dl>
        <footer>${f.email ? `<a class="btn btn-sm" href="mailto:${e(f.email)}?subject=${encodeURIComponent("Young Born Leaders: " + (f.topic || T[m.type]))}">Reply by email</a>` : ""}<button class="btn btn-sm btn-quiet" data-ib-toggle="${m.id}">${m.status === "new" ? "Mark handled" : "Mark new"}</button><button class="btn btn-sm btn-quiet" data-ib-del="${m.id}" style="color:var(--red)">Delete</button></footer>
      </article>`; }).join("") || '<div class="panel empty">Nothing here yet. Messages, volunteer sign-ups, partner inquiries, donation pledges and newsletter signups from the website show up here.</div>'}</div>`;
    $$('input[name="ibt"]').forEach((r) => (r.onchange = () => { inboxType = r.value; inbox(); }));
    $$("[data-ib-toggle]").forEach((b) => (b.onclick = () => { const m = YBL.inbox().find((x) => x.id === b.dataset.ibToggle); YBL.updateInbox(m.id, { status: m.status === "new" ? "done" : "new" }); route(); }));
    $$("[data-ib-del]").forEach((b) => (b.onclick = () => { if (confirm("Delete this item?")) { YBL.deleteInbox(b.dataset.ibDel); route(); } }));
    $("#ib-export").onclick = () => {
      if (!list.length) return toast("Nothing to export.");
      const keys = [...new Set(list.flatMap((m) => Object.keys(m.fields)))].filter((k) => k !== "other");
      const esc = (v) => { v = Array.isArray(v) ? v.join("; ") : v == null ? "" : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
      const rows = [["Type", "Status", "Received", ...keys.map((k) => label[k] || k)], ...list.map((m) => [T[m.type], m.status, m.createdAt, ...keys.map((k) => m.fields[k])])];
      YBL.download(`ybl-inbox-${inboxType}-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((r) => r.map(esc).join(",")).join("\n"));
    };
    const em = $("#ib-emails");
    if (em) em.onclick = async () => { const list2 = [...new Set(YBL.inbox().filter((m) => m.type === "newsletter").map((m) => m.fields.email))]; if (!list2.length) return toast("No newsletter signups yet."); try { await navigator.clipboard.writeText(list2.join(", ")); toast(`Copied ${list2.length} emails`); } catch (x) { window.prompt("Emails:", list2.join(", ")); } };
  }

  /* ---------- Website content editor ---------- */
  function website() {
    const S = JSON.parse(JSON.stringify(YBL.site()));
    const listEditor = (key, cols, blank) => `<div class="le" data-le="${key}">${S[key].map((row, i) => `<div class="le-row">${cols.map(([f, l, type]) => type === "area" ? `<label class="field le-wide"><span>${l}</span><textarea class="input" data-f="${f}" data-i="${i}">${e(row[f] || "")}</textarea></label>` : type === "auto" ? `<label class="field"><span>${l}</span><select class="input" data-f="${f}" data-i="${i}">${[["", "Fixed: show the number as typed"], ["youth", "Live: young leaders registered"], ["families", "Live: families served"], ["programs", "Live: number of programs"], ["events", "Live: number of events"]].map(([v, t]) => `<option value="${v}" ${(row[f] || "") === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : type === "photo" ? `<label class="field"><span>${l}</span><select class="input" data-f="${f}" data-i="${i}"><option value="">No photo</option>${(() => { const opts = YBL.library().concat([{ src: "assets/photos/team-dadiri.jpg", caption: "Team: Dadiri Lugundi" }, { src: "assets/photos/team-mohamed.jpg", caption: "Team: Mohamed Mugasa" }, { src: "assets/photos/ceo-abdi.jpg", caption: "CEO Abdi Lugundi" }, { src: "assets/photos/hamadi-graduation.jpg", caption: "Hamadi Mganga graduation" }]); return opts.map((p) => `<option value="${e(p.src)}" ${row[f] === p.src ? "selected" : ""}>${e(p.caption)}</option>`).join("") + (row[f] && !opts.some((p) => p.src === row[f]) ? `<option value="${e(row[f])}" selected>Current photo (uploaded)</option>` : ""); })()}</select><input type="file" accept="image/*" data-up="${f}" data-i="${i}" class="le-file"></label>` : `<label class="field"><span>${l}</span><input class="input" data-f="${f}" data-i="${i}" value="${e(row[f] || "")}"></label>`).join("")}<div class="le-tools"><button type="button" data-mv="${i}" data-d="-1" ${i === 0 ? "disabled" : ""}>↑</button><button type="button" data-mv="${i}" data-d="1" ${i === S[key].length - 1 ? "disabled" : ""}>↓</button><button type="button" class="rm" data-rm="${i}">Remove</button></div></div>`).join("")}<button type="button" class="btn btn-sm btn-quiet" data-add='${JSON.stringify(blank)}'>+ Add</button></div>`;
    view.innerHTML = `<div class="ed-note" style="margin-bottom:16px">Changes here update the public website (About page, home page, footer and Get Involved). <a href="/" target="_blank">View site ↗</a></div>
      <div class="panels">
        <section class="panel c6"><div class="ph"><h3>Contact info</h3><p>Footer &amp; Contact page</p></div><div class="grid g2" id="w-contact">
          ${[["email", "Public email"], ["phone", "Phone"], ["sponsorEmail", "Sponsorship email"], ["city", "City / area"], ["hours", "Hours note"]].map(([k, l]) => `<label class="field ${k === "hours" ? "span2" : ""}"><span>${l}</span><input class="input" data-c="${k}" value="${e(S.contact[k] || "")}"></label>`).join("")}</div></section>
        <section class="panel c6"><div class="ph"><h3>Donations</h3><p>Get Involved page</p></div>
          <label class="field"><span>Online giving link (PayPal, Givebutter, New Sun Rising, etc.)</span><input class="input" id="w-donate-link" value="${e(S.donate.link)}" placeholder="https://…"><div class="hint">Leave blank to collect pledges with the form only.</div></label>
          <label class="field" style="margin-top:12px"><span>Note shown under the donate section</span><textarea class="input" id="w-donate-note">${e(S.donate.note)}</textarea></label></section>
        <section class="panel c12"><div class="ph"><h3>Menu names</h3><p>Top menu, footer and page titles. Leave a box empty to use the default</p></div><div class="grid g3">${YBL.NAV_KEYS.map(([k, d]) => `<label class="field"><span>${e(d)} <small class="muted">/${e(k)}</small></span><input class="input" data-nav="${k}" value="${e((S.nav || {})[k] || "")}" placeholder="${e(d)}"></label>`).join("")}</div></section>
        <section class="panel c12"><div class="ph"><h3>Social media</h3><p>Icons appear in the footer and Contact page only for links you fill in</p></div><div class="grid g3">${[["instagram", "Instagram (main YBL)"], ["instagramLeague", "Instagram (YBL League)"], ["facebook", "Facebook"], ["tiktok", "TikTok"], ["youtube", "YouTube"], ["linkedin", "LinkedIn"], ["x", "X (Twitter)"]].map(([k, l]) => `<label class="field"><span>${l}</span><input class="input" data-s="${k}" value="${e((S.social || {})[k] || "")}" placeholder="https://"></label>`).join("")}</div></section>
        <section class="panel c12"><div class="ph"><h3>Impact numbers</h3><p>Home page stats bar (4 work best). "Live" values update automatically from registrations</p></div>${listEditor("stats", [["auto", "Value", "auto"], ["n", "Number (if fixed)"], ["label", "Label"]], { auto: "", n: "", label: "" })}</section>
        <section class="panel c12"><div class="ph"><h3>Team</h3><p>About page. The first person is featured large</p></div>${listEditor("team", [["name", "Name"], ["role", "Role"], ["photo", "Photo", "photo"], ["bio", "Bio", "area"]], { name: "", role: "", photo: "", bio: "" })}</section>
        <section class="panel c12"><div class="ph"><h3>Member stories</h3><p>Home &amp; About pages. Only use quotes and photos you have permission to share</p></div>${listEditor("testimonials", [["name", "Name"], ["role", "Role / school"], ["photo", "Photo", "photo"], ["quote", "Quote", "area"]], { name: "", role: "", photo: "", quote: "" })}</section>
        <section class="panel c12"><div class="ph"><h3>Partners &amp; sponsors</h3><p>One per line</p></div><textarea class="input" id="w-partners" style="min-height:160px">${e(S.partners.join("\n"))}</textarea></section>
      </div>
      <div class="save-bar"><span class="muted" id="w-dirty">No unsaved changes</span><button class="btn btn-green" id="w-save">Save website changes</button></div>`;
    const dirty = () => ($("#w-dirty").textContent = "Unsaved changes");
    const collect = () => {
      $$("[data-c]").forEach((i) => (S.contact[i.dataset.c] = i.value.trim()));
      S.social = S.social || {};
      $$("[data-s]").forEach((i) => { let v = i.value.trim(); if (v && !/^https?:\/\//i.test(v)) v = "https://" + v; S.social[i.dataset.s] = v; });
      S.donate.link = $("#w-donate-link").value.trim(); S.donate.note = $("#w-donate-note").value.trim();
      S.partners = $("#w-partners").value.split("\n").map((x) => x.trim()).filter(Boolean);
      S.nav = {}; $$("[data-nav]").forEach((i) => { if (i.value.trim()) S.nav[i.dataset.nav] = i.value.trim(); });
      $$("[data-le]").forEach((box) => $$("[data-f]", box).forEach((i) => (S[box.dataset.le][+i.dataset.i][i.dataset.f] = i.value)));
    };
    const redraw = () => { const y = scrollY; collect(); YBL.saveSite(S) ? website() : toast("Storage full. Remove an uploaded photo."); scrollTo(0, y); };
    view.addEventListener("input", dirty);
    $$("[data-le]").forEach((box) => {
      const key = box.dataset.le;
      box.onclick = (ev) => {
        const t = ev.target;
        if (t.dataset.add) { collect(); S[key].push(JSON.parse(t.dataset.add)); YBL.saveSite(S); website(); return; }
        if (t.dataset.rm) { collect(); S[key].splice(+t.dataset.rm, 1); YBL.saveSite(S); website(); return; }
        if (t.dataset.mv) { collect(); const i = +t.dataset.mv, j = i + +t.dataset.d; [S[key][i], S[key][j]] = [S[key][j], S[key][i]]; YBL.saveSite(S); website(); }
      };
      $$("[data-up]", box).forEach((inp) => (inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        collect();
        try { S[key][+inp.dataset.i][inp.dataset.up] = (await YBLMedia.upload(f, "site")).src; } catch (x) { return toast(x.message); }
        if (!YBL.saveSite(S)) return toast("Storage full. Try a smaller photo.");
        website(); toast("Photo uploaded");
      }));
    });
    $("#w-save").onclick = () => { collect(); if (YBL.saveSite(S)) { toast("Website updated"); website(); } else toast("Couldn't save: browser storage is full."); };
  }

  /* ---------- Import / export ---------- */
  function parseCSV(text) {
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  // Maps a row in the Reg Template export format (by column position) to a registration.
  function fromTemplateRow(r) {
    const ymd = (s) => { const m = (s || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : ""; };
    const ph = (s) => { const d = (s || "").split("Ext")[0].replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""); return d.length === 10 ? YBL.formatPhone(d) : ""; };
    const yn = (s) => /^y/i.test((s || "").trim());
    const grade = (g) => { const m = (g || "").trim().match(/^(\d{1,2})(st|nd|rd|th)?$/i); return m ? YBL.GRADES[+m[1]] || g : (g || "").trim(); };
    const needsRaw = (r[61] || "").trim();
    const needs = !needsRaw || /^no needs/i.test(needsRaw) ? [] : needsRaw.split(",").map((s) => s.trim()).filter(Boolean).map((n) => (/^other/i.test(n) ? "Other" : n));
    const progName = (r[25] || "").trim();
    const p = YBL.programs(null, true).find((x) => x.name.toLowerCase() === progName.toLowerCase()) || YBL.programs(null, true)[0];
    const created = ymd(r[20]);
    let createdAt = created ? created + "T12:00:00" : YBL.localISO();
    const t = (r[21] || "").match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (created && t) { let h = +t[1] % 12; if (/pm/i.test(t[3])) h += 12; createdAt = `${created}T${String(h).padStart(2, "0")}:${t[2]}:00`; }
    return {
      id: r[1].trim(), unitId: r[0].trim(), memberId: r[1].trim(), membershipType: r[7], createdAt, regType: r[22] || "Online", status: r[8] === "Active" ? "Active" : "Pending", programId: p.id, session: "Fall 2026", returning: yn(r[44]),
      participant: { first: r[2].trim(), last: r[3].trim(), dob: ymd(r[5]), gender: { M: "Male", F: "Female" }[r[4].trim()] || r[50], race: r[49] || r[6], grade: grade(r[51]), school: (r[52] || "").trim(), phone: ph(r[46]), email: r[19] || "", addr1: (r[10] || "").replace(/\n/g, " "), addr2: r[11] || "", city: r[12], state: (r[13] || "").toUpperCase(), zip: r[14] },
      guardian: { first: r[36], last: r[37], email: ((r[56] || "").includes("@") ? r[56] : r[38]).trim().toLowerCase(), phone: ph(r[57]) || ph(r[16]) },
      guardian2: { first: r[39] || "", last: r[40] || "", email: r[41] || "", phone: "" },
      emergency: { name: r[58] || r[42], phone: ph(r[59]) || ph(r[43]), relationship: "" },
      health: { allergies: /^(n\/?a|none|no)$/i.test((r[53] || "").trim()) ? "" : (r[53] || "").trim(), insurance: "" },
      transport: yn(r[54]), optIn: yn(r[55]), heardFrom: r[60] || "", needs, needsOther: r[62] || "",
      agreements: { waiver: true, conduct: true, agePolicy: true, parentPermission: true, mediaConsent: r[64] ? yn(r[64]) : true, transportPermission: r[65] ? yn(r[65]) : yn(r[54]), signedBy: `${r[36]} ${r[37]}`.trim(), signedAt: createdAt, signature: "" },
      accountEmail: (r[38] || "").trim().toLowerCase(), imported: true,
    };
  }

  /* ---------- Team access: who can use this console; owners approve/deny new staff ---------- */
  async function teamView() {
    view.innerHTML = `<div class="panel"><p class="muted">Loading team…</p></div>`;
    let d;
    try { d = await YBL.teamList(); } catch (x) { view.innerHTML = `<div class="panel empty"><h3>Team access</h3><p class="muted">${e(x.message || String(x))}</p></div>`; return; }
    if (location.hash.split(/[?/]/)[0] !== "#team") return;
    updateBadges();
    const owner = YBL.isOwner(), me = (YBL.currentAccount() || {}).email;
    const when = (t) => (t ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
    const pending = d.requests.filter((r) => r.status === "Pending");
    const past = d.requests.filter((r) => r.status !== "Pending").slice(0, 12);
    const row = (main, sub, right, em) => `<div class="team-row">${em && window.YBLWorkspace ? window.YBLWorkspace.avatar(em) : ""}<div class="t-main"><b>${main}</b><small>${sub}</small></div><div class="t-actions">${right}</div></div>`;
    const link = location.origin + "/admin.html?join";
    view.innerHTML = `<div class="panels">
      <section class="panel c12"><div class="ph"><h3>Waiting for approval${pending.length ? ` <span class="t-count">${pending.length}</span>` : ""}</h3></div>
        ${owner ? "" : `<p class="muted" style="font-size:.9rem">Only Mo and the YBL account can approve or deny new staff.</p>`}
        ${pending.map((r) => row(e(r.name || r.email), `${e(r.email)}${r.phone ? ` · ${e(r.phone)}` : ""} · asked ${when(r.created_at)}${r.note ? ` · “${e(r.note)}”` : ""}`,
          owner ? `<button class="btn btn-sm btn-green" data-ok="${e(r.email)}">Approve</button><button class="btn btn-sm btn-quiet" data-no="${e(r.email)}">Deny</button>` : `<span class="muted">Pending</span>`)).join("") || `<p class="t-empty">✓ No one is waiting.</p>`}
      </section>
      <section class="panel c12"><div class="ph"><h3>People with admin access <span class="t-count">${d.staff.length}</span></h3></div>
        ${d.staff.map((s) => row(`${e(s.name || s.email)}${s.role === "owner" ? ` <span class="role-tag">Owner</span>` : ""}${s.title ? ` <small class="muted">· ${e(s.title)}</small>` : ""}`, `${e(s.email)}${s.phone ? ` · ${e(s.phone)}` : ""}${s.added_by ? ` · approved by ${e(s.added_by)}` : ""}${s.added_at ? ` · ${when(s.added_at)}` : ""}`,
          `${owner || s.email === me ? `<button class="btn btn-sm btn-quiet" data-edit="${e(s.email)}">${s.email === me ? "Edit my profile" : "Edit"}</button>` : ""}${owner && s.role !== "owner" && s.email !== me ? `<button class="btn btn-sm btn-quiet" data-rm="${e(s.email)}">Remove</button>` : ""}`, s.email)).join("")}
        <p class="muted" style="font-size:.85rem;margin-top:12px">Full access to everything in this console. Owners can also approve and remove staff.</p>
      </section>
      ${past.length ? `<section class="panel c12"><div class="ph"><h3>Recent decisions</h3></div>${past.map((r) => row(e(r.name || r.email), `${e(r.email)} · ${r.status === "Approved" ? "approved" : "denied"}${r.decided_by ? ` by ${e(r.decided_by)}` : ""} ${when(r.decided_at)}`, `<span class="status-pill ${r.status === "Approved" ? "ok" : "no"}">${r.status}</span>`)).join("")}</section>` : ""}
      <section class="panel c12"><div class="ph"><h3>Add someone</h3></div>
        <p class="muted" style="font-size:.9rem">Send them this link. They create an account, confirm their email, and their request shows up here for approval.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px"><code class="join-link">${e(link)}</code><button class="btn btn-sm" id="copy-join">Copy link</button></div>
      </section></div>`;
    const act = async (b, fn, done) => { b.disabled = true; try { await fn(); toast(done); teamView(); } catch (x) { b.disabled = false; toast(x.message || String(x)); } };
    $$("[data-ok]").forEach((b) => (b.onclick = () => act(b, () => YBL.decideStaff(b.dataset.ok, true), "Approved: they can sign in now ✓")));
    $$("[data-no]").forEach((b) => (b.onclick = () => { if (confirm(`Deny admin access for ${b.dataset.no}?`)) act(b, () => YBL.decideStaff(b.dataset.no, false), "Request denied"); }));
    $$("[data-rm]").forEach((b) => (b.onclick = () => { if (confirm(`Remove admin access for ${b.dataset.rm}? They can still use the public site.`)) act(b, () => YBL.removeStaff(b.dataset.rm), "Access removed"); }));
    $$("[data-edit]").forEach((b) => (b.onclick = () => window.YBLWorkspace && window.YBLWorkspace.editProfile(b.dataset.edit, () => setTimeout(teamView, 50))));
    $("#copy-join").onclick = () => { navigator.clipboard.writeText(link).then(() => toast("Link copied"), () => toast(link)); };
  }

  function dataView() {
    view.innerHTML = `<div class="panels">${window.YBLMe ? window.YBLMe.appearanceCard() : ""}
      <section class="panel c6"><div class="ph"><h3>Import registrations</h3></div>
        <p class="muted" style="font-size:.9rem">Upload a CSV in the same <b>Reg Template</b> format your current system exports (64 columns). Existing Member IDs are updated, and new ones are added.</p>
        <label class="dropzone" id="drop"><input type="file" accept=".csv" id="file" class="sr-only"><b style="font-family:var(--display);font-size:1.3rem;text-transform:uppercase">Drop CSV here</b><br><span class="muted">or click to choose a file</span></label>
        <div id="import-result" style="margin-top:12px"></div>
      </section>
      <section class="panel c6"><div class="ph"><h3>Export</h3></div>
        <p class="muted" style="font-size:.9rem">Exports use the exact Reg Template column order, plus media consent, transport permission and waiver signature columns at the end.</p>
        <div class="list-mini">
          <div><span><b>All registrations</b><br><small class="muted">${YBL.registrations().length} rows</small></span><button class="btn btn-sm" data-x="all">Download</button></div>
          ${YBL.programs(null, true).map((p) => `<div><span class="prog-tag" style="--c:${p.color}">${e(p.name)}</span><button class="btn btn-sm btn-quiet" data-x="${p.id}">CSV · ${YBL.registrations().filter((r) => r.programId === p.id).length}</button></div>`).join("")}
        </div>
      </section>
      ${YBL.CLOUD ? `<section class="panel c12"><div class="ph"><h3>Sample records</h3></div><p class="muted" style="font-size:.9rem;margin-bottom:10px">Data is saved to the YBL database and shared by all staff. Records marked “sample” can be removed in one click.</p><button class="btn btn-sm btn-quiet" id="rm-sample">Remove sample records</button></section>` : `<section class="panel c12"><div class="ph"><h3>Demo data</h3></div><p class="muted" style="font-size:.9rem;margin-bottom:10px">This preview stores data in your browser. It includes 3 sample records marked “sample” (a parent registering a child, a teen waiting on a parent signature, and a Leading Families sign-up) so you can see how each looks. Reset restores the original data and removes test accounts.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-sm btn-quiet" id="rm-sample">Remove sample records</button><button class="btn btn-sm btn-quiet" id="reset" style="color:var(--red)">Reset all demo data</button></div></section>`}
    </div>`;
    if (window.YBLMe && $("#me-theme")) window.YBLMe.wireAppearance($("#me-theme"));
    $$("[data-x]").forEach((b) => (b.onclick = () => { const id = b.dataset.x; const rows = YBL.registrations().filter((r) => id === "all" || r.programId === id); YBL.download(`ybl-${id}-${new Date().toISOString().slice(0, 10)}.csv`, YBL.toCSV(rows)); toast(`Exported ${rows.length} rows`); }));
    const drop = $("#drop"), file = $("#file");
    const handle = (f) => {
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const rows = parseCSV(rd.result).filter((r) => r.length >= 60 && r[1] && r[1] !== "Member ID");
        let added = 0, updated = 0;
        rows.forEach((row) => {
          const rec = fromTemplateRow(row);
          const ex = YBL.registration(rec.id);
          if (ex) { Object.assign(ex, rec); updated++; } else { YBL.state.registrations.push(rec); added++; }
        });
        YBL.commit();
        $("#import-result").innerHTML = `<div class="pill active plain" style="padding:.6em 1em">Imported ${rows.length} rows · ${added} new · ${updated} updated</div>`;
        toast(`Imported ${rows.length} registrations`);
      };
      rd.readAsText(f);
    };
    file.onchange = () => handle(file.files[0]);
    drop.ondragover = (ev) => { ev.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (ev) => { ev.preventDefault(); drop.classList.remove("over"); handle(ev.dataTransfer.files[0]); };
    $("#rm-sample").onclick = () => { const n = YBL.state.registrations.filter((r) => r.sample).length; YBL.state.registrations = YBL.state.registrations.filter((r) => !r.sample); YBL.commit(); toast(`Removed ${n} sample records`); route(); };
    if ($("#reset")) $("#reset").onclick = () => { if (confirm("Reset all demo data? Test accounts and new registrations will be removed.")) { YBL.reset(); toast("Demo data reset"); route(); } };
  }

  if (YBL.CLOUD) YBL.ready.then(gate); else gate();
})();
