/* Young Born Leaders — staff console: "Me" page extras + appearance.
 * - Personal shortcuts: each person pins the tools, Workspace lists, filters and program attendance they use most
 *   (saved per person in records collection "prefs", id "pref:<email>", so they follow you to any device).
 * - Quick actions: assign a task, add to my list, schedule a meeting, start a meeting now, and a one-tap
 *   "assign to…" row for each teammate.
 * - Themes: Light, Dark, Brand (pick an accent + sidebar color). Applied instantly from this browser's cache,
 *   then from your saved prefs. Settings → Appearance. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const me = () => ((YBL.currentAccount() || {}).email || "").toLowerCase();
  const team = () => (YBL.team ? YBL.team() : []).map((t) => ({ ...t, email: t.email.toLowerCase() }));
  const nameOf = (em) => { const t = team().find((x) => x.email === em); return (t && t.name) || em || ""; };
  const first = (em) => String(nameOf(em)).split(/\s+/)[0];
  const W = () => window.YBLWorkspace || {};
  const C = () => window.YBLCalendar;

  /* ---------------- prefs ---------------- */
  const prefId = () => "pref:" + me();
  const prefs = () => { const r = YBL.records ? YBL.record(prefId()) : null; return (r && r.data) || {}; };
  function savePrefs(patch) {
    const r = YBL.record(prefId()) || { id: prefId(), collection: "prefs", status: "Saved", data: {} };
    r.data = { ...r.data, ...patch };
    YBL.saveRecord(r);
  }

  /* ---------------- shortcuts catalog ---------------- */
  function catalog() {
    const tools = [
      ["tool:calendar", "#calendar", "📅", "Calendar", "Your schedule"], ["tool:hub", "#hub", "👥", "YBL Team", "Team home"],
      ["tool:people", "#people", "🧒", "People", "Registrations"], ["tool:programs", "#programs", "🎓", "Programs", "Programs & attendance"],
      ["tool:events", "#programs?tab=events", "🗓", "Events", "RSVPs & check-in"], ["tool:inbox", "#inbox", "📥", "Inbox", "Website messages"],
      ["tool:marketing", "#marketing", "✉️", "Marketing", "Email campaigns"], ["tool:work", "#work", "🗂", "Workspace", "All team lists"],
      ["tool:finance", "#finance", "💰", "Finance", "Budgets, spending, gifts"], ["tool:website", "#website", "🌐", "Website", "Edit the site"],
      ["tool:reports", "#reports", "📊", "Reports", "Numbers for funders"], ["tool:team", "#team", "🛡", "Team access", "Approvals · profiles"],
    ];
    const filters = [
      ["f:mytasks", "#work/tasks?who=me", "✅", "My tasks", "Assigned to me"], ["f:byme", "#work/tasks?who=byme", "📤", "Tasks I assigned", "Waiting on others"],
      ["f:late", "#work/tasks?who=late", "⏰", "Overdue tasks", "Past their deadline"], ["f:approve", "#people?chip=approve", "📝", "Approvals", "Registrations to approve"],
      ["f:help", "#people?chip=help", "♥", "Families to help", "Needs follow-up"], ["f:sig", "#people?chip=sig", "✍", "Signatures", "Waivers pending"],
      ["f:budgets", "#finance?tab=budgets", "📒", "Budgets", "Finance"], ["f:expenses", "#finance?tab=expenses", "🧾", "Expenses", "Finance"],
      ["f:income", "#finance?tab=income", "💵", "Income & gifts", "Finance"], ["f:campaigns", "#finance?tab=campaigns", "📣", "Fundraising campaigns", "Finance"],
    ];
    const lists = (YBL.collections ? YBL.collections() : []).filter((c) => !c.system).map((c) => [`list:${c.id}`, `#work/${c.id}`, c.icon || "📁", c.name, "Workspace list"]);
    const att = (YBL.programs ? YBL.programs() : []).map((p) => [`att:${p.id}`, `#attendance?p=${p.id}`, "✓", `${p.name} attendance`, "Take attendance"]);
    return { groups: [["Tools", tools], ["Quick filters", filters], ["Workspace lists", lists], ["Attendance", att]], all: Object.fromEntries([...tools, ...filters, ...lists, ...att].map((x) => [x[0], x])) };
  }
  const DEFAULTS = ["f:mytasks", "tool:calendar", "tool:hub", "tool:people", "tool:work", "tool:marketing"];
  const counts = (id) => {
    const R = YBL.registrations ? YBL.registrations() : [], m0 = me(), tasks = YBL.records("tasks").filter((t) => t.status !== "Done");
    const n = { "f:mytasks": tasks.filter((t) => t.data.assignee === m0).length, "f:byme": tasks.filter((t) => t.data.assigned_by === m0 && t.data.assignee && t.data.assignee !== m0).length, "f:late": tasks.filter((t) => t.data.due && t.data.due < YBL.localISO().slice(0, 10) && (t.data.assignee === m0 || t.data.assigned_by === m0)).length, "f:approve": R.filter((r) => r.status === "Pending").length, "f:sig": R.filter((r) => YBL.guardianPending && YBL.guardianPending(r)).length, "tool:inbox": (YBL.inbox ? YBL.inbox() : []).filter((x) => x.status === "new").length };
    if (id.startsWith("list:")) return YBL.records(id.slice(5)).filter((r) => r.status === "New").length;
    return n[id] || 0;
  };

  /* ---------------- Me bar: quick actions + my shortcuts ---------------- */
  function mount(el) {
    const cat = catalog();
    const mine = (prefs().shortcuts || DEFAULTS).filter((id) => cat.all[id]);
    const others = team().filter((t) => t.email !== me());
    el.innerHTML = `
      <div class="me-actions">
        <button class="me-act red" data-a="assign"><span>📤</span><b>Assign a task</b><small>To anyone on the team</small></button>
        <button class="me-act" data-a="mine"><span>＋</span><b>Add to my list</b><small>A to-do for me</small></button>
        <button class="me-act" data-a="meet"><span>📅</span><b>Schedule a meeting</b><small>Invite + video room</small></button>
        <button class="me-act" data-a="now"><span>🎥</span><b>Meet now</b><small>Room + notes</small></button>
      </div>
      ${others.length ? `<div class="me-people"><span class="me-label">Quick assign</span>${others.map((t) => `<button class="me-person" data-p="${e(t.email)}" title="Task or meeting with ${e(t.name)}">${W().avatar ? W().avatar(t.email) : ""}<b>${e(first(t.email))}</b></button>`).join("")}</div>` : ""}
      <div class="me-sc-head"><h3>My shortcuts</h3><button class="link-btn" id="me-edit">✎ Edit</button></div>
      <div class="me-shortcuts">${mine.map((id) => { const [, h, i, l, s] = cat.all[id]; const n = counts(id); return `<a class="me-sc" href="${e(h)}"><span>${e(i)}</span><b>${e(l)}<small>${e(s)}</small></b>${n ? `<em class="me-n">${n}</em>` : ""}</a>`; }).join("") || '<p class="muted">No shortcuts yet. Click Edit to pin your favorites.</p>'}</div>`;
    $$("[data-a]", el).forEach((b) => (b.onclick = () => {
      const a = b.dataset.a;
      if (a === "assign") return W().openTask && W().openTask(null, {});
      if (a === "mine") return W().openTask && W().openTask(null, { assignee: me() });
      if (a === "meet") return C() && C().newEvent({ title: "Meeting", link: C().roomLink("Meeting") }, () => window.YBLAdmin.route());
      if (a === "now") return window.YBLHub && window.YBLHub.startMeeting ? window.YBLHub.startMeeting() : (location.hash = "#hub");
    }));
    $$("[data-p]", el).forEach((b) => (b.onclick = () => quickAssign(b.dataset.p)));
    $("#me-edit", el).onclick = () => editShortcuts(() => mount(el));
  }
  function quickAssign(em) {
    const m = openModal(`${nameOf(em)}`, `<div class="cal-m me-qa">
      <button class="me-act red" data-q="task"><span>📤</span><b>Assign a task</b><small>They get an email + alert</small></button>
      <button class="me-act" data-q="meet"><span>📅</span><b>Schedule a meeting</b><small>Invite with a video room</small></button>
      <button class="me-act" data-q="cal"><span>👀</span><b>See their calendar</b><small>When they're free</small></button>
      <a class="me-act" href="mailto:${e(em)}"><span>✉</span><b>Email</b><small>${e(em)}</small></a></div>`);
    $$("[data-q]", m.el).forEach((b) => (b.onclick = () => {
      m.close();
      const q = b.dataset.q;
      if (q === "task") W().openTask && W().openTask(null, { assignee: em });
      if (q === "meet") C() && C().newEvent({ title: `Meeting with ${first(em)}`, attendees: [em], link: C().roomLink(`Meeting with ${first(em)}`) }, () => window.YBLAdmin.route());
      if (q === "cal") location.hash = `#calendar?who=${encodeURIComponent(em)}`;
    }));
  }
  function editShortcuts(done) {
    const cat = catalog();
    let sel = (prefs().shortcuts || DEFAULTS).filter((id) => cat.all[id]);
    const m = openModal("My shortcuts", `<div class="cal-m"><p class="muted" style="margin:0">Pick up to 12. They show in this order on your Me page and only for you.</p><div id="sc-picked" class="sc-picked"></div>
      ${cat.groups.filter(([, l]) => l.length).map(([g, list]) => `<h4 class="cal-h">${e(g)}</h4><div class="cal-guestpick">${list.map(([id, , i, l]) => `<button type="button" class="ws-chip ${sel.includes(id) ? "on" : ""}" data-sc="${e(id)}">${e(i)} ${e(l)}</button>`).join("")}</div>`).join("")}
      <div class="cal-foot-btns"><button type="button" class="btn btn-quiet" id="sc-reset">Reset to defaults</button><button class="btn btn-red" id="sc-save">Save shortcuts</button></div></div>`, { wide: true });
    const drawPicked = () => { $("#sc-picked", m.el).innerHTML = sel.map((id, k) => `<span class="sc-pill">${k + 1}. ${e(cat.all[id][3])}<button type="button" data-up="${k}" title="Move left">◀</button></span>`).join("") || '<span class="muted">Nothing picked yet</span>'; $$("[data-up]", m.el).forEach((b) => (b.onclick = () => { const k = +b.dataset.up; if (k > 0) { [sel[k - 1], sel[k]] = [sel[k], sel[k - 1]]; drawPicked(); } })); };
    drawPicked();
    $$("[data-sc]", m.el).forEach((b) => (b.onclick = () => {
      const id = b.dataset.sc;
      if (sel.includes(id)) sel = sel.filter((x) => x !== id);
      else { if (sel.length >= 12) return toast("12 shortcuts max. Remove one first."); sel.push(id); }
      b.classList.toggle("on", sel.includes(id)); drawPicked();
    }));
    $("#sc-reset", m.el).onclick = () => { sel = DEFAULTS.slice(); $$("[data-sc]", m.el).forEach((b) => b.classList.toggle("on", sel.includes(b.dataset.sc))); drawPicked(); };
    $("#sc-save", m.el).onclick = () => { savePrefs({ shortcuts: sel }); m.close(); toast("Shortcuts saved"); done && done(); };
  }

  /* ---------------- themes ---------------- */
  const ACCENTS = [["#d71920", "YBL red"], ["#1a9a4b", "YBL green"], ["#2c5aa0", "Blue"], ["#7a3fb0", "Purple"], ["#c77700", "Gold"], ["#0f8b8d", "Teal"]];
  const SIDEBARS = [["black", "Black"], ["green", "Forest green"], ["red", "Deep red"], ["navy", "Navy"]];
  const LSK = "ybl-admin-theme";
  function applyTheme(t) {
    t = t || {};
    const root = document.documentElement;
    root.dataset.theme = t.mode || "light";
    root.dataset.sidebar = t.mode === "brand" ? t.sidebar || "black" : "";
    if (t.mode === "brand" && t.accent) { root.style.setProperty("--red", t.accent); root.style.setProperty("--red-dark", `color-mix(in srgb, ${t.accent} 80%, #000)`); root.style.setProperty("--soft-red", `color-mix(in srgb, ${t.accent} 12%, #fff)`); }
    else ["--red", "--red-dark", "--soft-red"].forEach((v) => root.style.removeProperty(v));
  }
  function cachedTheme() { try { return JSON.parse(localStorage.getItem(LSK) || "{}"); } catch (x) { return {}; } }
  function setTheme(t) { try { localStorage.setItem(LSK, JSON.stringify(t)); } catch (x) { /* private mode */ } applyTheme(t); if (me()) savePrefs({ theme: t }); }
  applyTheme(cachedTheme());
  // After sign-in / data load: use the theme saved with your account (other devices)
  window.addEventListener("ybl:change", () => { const t = prefs().theme; if (t && JSON.stringify(t) !== JSON.stringify(cachedTheme())) { try { localStorage.setItem(LSK, JSON.stringify(t)); } catch (x) { /* ignore */ } applyTheme(t); } });

  function appearanceCard() {
    const t = { mode: "light", accent: "#d71920", sidebar: "black", ...cachedTheme() };
    return `<section class="panel c12 me-theme" id="me-theme"><div class="ph"><h3>Appearance</h3><p>Just for you, on every device</p></div>
      <div class="theme-opts">${[["light", "☀️", "Light", "Clean and bright"], ["dark", "🌙", "Dark", "Easy on the eyes at night"], ["brand", "🎨", "Brand", "YBL colors, your accent"]].map(([k, i, l, s]) => `<button type="button" class="theme-opt ${t.mode === k ? "on" : ""}" data-mode="${k}"><span class="theme-prev ${k}"><i></i><i></i><i></i></span><b>${i} ${l}</b><small>${s}</small></button>`).join("")}</div>
      <div class="theme-brand ${t.mode === "brand" ? "" : "hidden"}"><div class="field"><span>Accent color</span><div class="cal-colors">${ACCENTS.map(([c, l]) => `<button type="button" title="${l}" data-accent="${c}" class="${t.accent === c ? "on" : ""}" style="--c:${c}"></button>`).join("")}<input type="color" id="th-custom" value="${e(t.accent)}" title="Pick any color"></div></div>
        <div class="field"><span>Sidebar</span><div class="cal-guestpick">${SIDEBARS.map(([k, l]) => `<button type="button" class="ws-chip ${t.sidebar === k ? "on" : ""}" data-side="${k}">${l}</button>`).join("")}</div></div></div></section>`;
  }
  function wireAppearance(el) {
    const cur = () => ({ mode: "light", accent: "#d71920", sidebar: "black", ...cachedTheme() });
    $$("[data-mode]", el).forEach((b) => (b.onclick = () => { const t = { ...cur(), mode: b.dataset.mode }; setTheme(t); $$("[data-mode]", el).forEach((x) => x.classList.toggle("on", x === b)); $(".theme-brand", el).classList.toggle("hidden", t.mode !== "brand"); }));
    $$("[data-accent]", el).forEach((b) => (b.onclick = () => { setTheme({ ...cur(), mode: "brand", accent: b.dataset.accent }); $$("[data-accent]", el).forEach((x) => x.classList.toggle("on", x === b)); }));
    $("#th-custom", el).oninput = (ev) => setTheme({ ...cur(), mode: "brand", accent: ev.target.value });
    $$("[data-side]", el).forEach((b) => (b.onclick = () => { setTheme({ ...cur(), mode: "brand", sidebar: b.dataset.side }); $$("[data-side]", el).forEach((x) => x.classList.toggle("on", x === b)); }));
  }

  window.YBLMe = { mount, appearanceCard, wireAppearance, applyTheme, firstName: () => first(me()) || (YBL.currentAccount() || {}).first || "" };
})();
