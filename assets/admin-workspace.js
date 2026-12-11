/* Young Born Leaders — staff console: Workspace (reusable lists) and Finance.
 * Every list is a "collection" (assets/collections.js) with its own fields, statuses and optional public form,
 * all editable here. Finance uses the same records (budgets, expenses, income, campaigns) with its own screens.
 * admin.js registers these views (#work, #work/<id>, #finance?tab=…). */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const F = () => window.YBLForms;
  const view = () => $("#view");
  const money = (n) => YBL.money(n);
  const sum = (arr, fn = (x) => x) => arr.reduce((t, x) => t + (Number(fn(x)) || 0), 0);
  const rerender = () => window.YBLAdmin && window.YBLAdmin.route();
  const me = () => { const a = YBL.currentAccount(); return (a && (a.first || a.email)) || "Staff"; };
  const lsGet = (k) => { try { return localStorage.getItem("ybl-admin-" + k); } catch (x) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem("ybl-admin-" + k, v); } catch (x) { /* private mode */ } };
  const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const today = () => YBL.localISO().slice(0, 10);
  const PALETTE = ["#2c5aa0", "#c77700", "#7a3fb0", "#1a9a4b", "#d98a00", "#8a8a8a", "#127a3a", "#d71920"];
  const statusColor = (c, s) => PALETTE[Math.max(0, (c.statuses || []).indexOf(s)) % PALETTE.length];
  const pill = (c, s) => `<span class="ws-pill" style="--c:${statusColor(c, s)}">${e(s || "—")}</span>`;
  const builtIn = (id) => (window.YBL_COLLECTIONS || []).some((c) => c.id === id);
  const RESERVED = ["about", "programs", "program", "leading-families", "families", "events", "resources", "get-involved", "support", "donate", "volunteer", "contact", "gallery", "privacy", "account", "register", "done", "dashboard", "sign", "forgot-password", "settings", "confirm", "admin", "admin.html", "assets"];
  const FIELD_TYPES = [["text", "Short text"], ["textarea", "Long text"], ["email", "Email"], ["phone", "Phone"], ["url", "Link"], ["number", "Number"], ["money", "Amount ($)"], ["date", "Date"], ["select", "Dropdown"], ["multi", "Multiple choice"], ["checkbox", "Yes / no"], ["photo", "Photo upload"], ["person", "Team member"]];

  function csv(name, header, rows) {
    const esc = (v) => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
    YBL.download(name, [header, ...rows].map((r) => r.map(esc).join(",")).join("\n"));
  }

  // Side panel used for records (same look as the registration drawer)
  function panel(html, { onClose } = {}) {
    const bg = document.createElement("div"); bg.className = "drawer-bg";
    const dr = document.createElement("aside"); dr.className = "drawer ws-drawer"; dr.setAttribute("role", "dialog");
    const close = () => { bg.remove(); dr.remove(); document.removeEventListener("keydown", onKey); if (onClose) onClose(); rerender(); };
    const onKey = (ev) => { if (ev.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    bg.onclick = close;
    dr.innerHTML = html;
    document.body.append(bg, dr);
    $$("[data-close]", dr).forEach((b) => (b.onclick = close));
    return { el: dr, close };
  }

  /* =====================================================================
   * WORKSPACE
   * ===================================================================== */
  const wsState = {};

  // Cloud mode before supabase/migrations/2026-11-26-workspace.sql has run: don't let anyone type into lists that can't save
  function notReady() {
    if (!YBL.CLOUD || !YBL.workspaceReady || YBL.workspaceReady()) return false;
    view().innerHTML = `<div class="panel empty"><h3>One database step left</h3><p>Finance and Workspace need two new tables in Supabase before they can save. Run <b>supabase/migrations/2026-11-26-workspace.sql</b> in Supabase → SQL Editor, then reload this page.</p></div>`;
    return true;
  }

  function work(params, path) {
    if (notReady()) return;
    if (path && path[0]) return collectionView(path[0], params);
    const groups = {};
    YBL.collections().forEach((c) => (groups[c.group || "Other"] = groups[c.group || "Other"] || []).push(c));
    view().innerHTML = myWork() + `
      <h3 class="ws-group ws-lists-h">Team lists</h3>
      <div class="ws-intro"><p class="muted">Shared tools for the YBL team. Each list has its own fields, statuses and, if you want, a form on the website. Change any of it under <b>Fields &amp; form</b>.</p>
        <button class="btn btn-sm btn-red" id="ws-new">+ New list</button></div>
      <div class="ws-cols">${listColumns(groups)}</div>`;
    $("#ws-new").onclick = newCollection;
    wireMyWork();
  }

  // Team lists as side-by-side category columns (compact rows), so every category is visible without scrolling
  const GROUP_ORDER = ["Operations", "Programs", "Communications", "Fundraising", "Finance"];
  const GROUP_ICON = { Operations: "⚙️", Programs: "🎓", Communications: "📣", Fundraising: "🤝", Finance: "💰", Other: "📁" };
  function listColumns(groups) {
    if (!groups.Finance) groups.Finance = [];
    const names = Object.keys(groups).sort((a, b) => (GROUP_ORDER.indexOf(a) + 1 || 99) - (GROUP_ORDER.indexOf(b) + 1 || 99));
    const row = (c) => {
      const recs = YBL.records(c.id);
      const fresh = recs.filter((r) => r.status === "New").length;
      const open = recs.filter((r) => !/^(done|closed|archived|declined|cancelled|ended|inactive)$/i.test(r.status || "")).length;
      return `<a class="ws-row" href="#work/${e(c.id)}" title="${e(c.description || "")}"><span class="ws-ico">${e(c.icon || "📁")}</span>
        <span class="ws-row-main"><b>${e(c.name)}</b><small>${recs.length} item${recs.length === 1 ? "" : "s"}${open !== recs.length ? ` · ${open} open` : ""}${c.form && c.form.enabled ? ` · <i class="ws-live">form live</i>` : ""}</small></span>
        ${fresh ? `<em class="ws-new-badge">${fresh} new</em>` : ""}</a>`;
    };
    const fin = `<a class="ws-row fin" href="#finance"><span class="ws-ico">💰</span><span class="ws-row-main"><b>Finance hub</b><small>${YBL.records("budgets").length} budgets · ${YBL.records("expenses").length} expenses · ${YBL.records("income").length} gifts</small></span></a>`;
    const mkt = `<a class="ws-row" href="#marketing"><span class="ws-ico">✉️</span><span class="ws-row-main"><b>Email campaigns</b><small>Marketing tab</small></span></a>`;
    return names.map((g) => `<section class="ws-col"><h4><span>${GROUP_ICON[g] || "📁"}</span>${e(g)}<em>${groups[g].length + (g === "Finance" || g === "Communications" ? 1 : 0)}</em></h4>
      <div class="ws-col-list">${g === "Finance" ? fin : ""}${g === "Communications" ? mkt : ""}${groups[g].map(row).join("") || '<p class="muted" style="font-size:.82rem;margin:6px 2px">No lists yet</p>'}</div></section>`).join("");
  }

  function card(c) {
    const recs = YBL.records(c.id);
    const fresh = recs.filter((r) => r.status === "New").length;
    return `<a class="ws-card" href="#work/${e(c.id)}">
      <div class="ws-card-top"><span class="ws-ico">${e(c.icon || "📁")}</span><b>${e(c.name)}</b>${fresh ? `<em class="ws-new-badge">${fresh} new</em>` : ""}</div>
      <p>${e(c.description || "")}</p>
      <div class="ws-counts">${c.statuses.slice(0, 4).map((s) => `<span><i style="background:${statusColor(c, s)}"></i>${e(s)} <b>${recs.filter((r) => r.status === s).length}</b></span>`).join("")}</div>
      ${c.form ? `<small class="ws-form-state ${c.form.enabled ? "on" : ""}">${c.form.enabled ? `● Form live at /${e(c.form.slug)}` : "○ Website form off"}</small>` : ""}
    </a>`;
  }

  function collectionView(id, params) {
    const c = YBL.collection(id);
    if (!c) { view().innerHTML = `<div class="panel empty">This list doesn't exist. <a href="#work">Back to Workspace</a></div>`; return; }
    const s = (wsState[id] = wsState[id] || { q: "", status: params.get("status") || "all", sort: "createdAt", dir: -1, mode: lsGet("mode-" + id) || (c.board ? "board" : "table"), who: "all" });
    if (params.get("who")) s.who = params.get("who");
    const pKeys = c.fields.filter((f) => f.type === "person" && !f.auto).map((f) => f.k);
    const WHO = pKeys.length ? [["all", "Everyone"], ["me", id === "tasks" ? "Assigned to me" : "Mine"], ...(id === "tasks" ? [["byme", "I assigned"], ["late", "Overdue"]] : [])] : [];
    const whoOk = (r) => s.who === "all" || !pKeys.length ? true : s.who === "me" ? pKeys.some((k) => r.data[k] === myEmail()) : s.who === "byme" ? byMe(r) : s.who === "late" ? isLate(r) && (isMine(r) || r.data.assigned_by === myEmail()) : pKeys.some((k) => r.data[k] === s.who);
    const all = YBL.records(id);
    const url = `${location.origin}/${c.form ? c.form.slug : ""}`;
    view().innerHTML = `
      <div class="ws-head">
        <a href="#work" class="ws-back">← Workspace</a>
        <div class="ws-title"><span class="ws-ico big">${e(c.icon || "📁")}</span><div><h2>${e(c.name)}</h2><p class="muted">${e(c.description || "")}</p></div></div>
        <div class="ws-actions">
          <button class="btn btn-sm btn-red" id="ws-add">+ Add</button>
          <div class="seg"><label><input type="radio" name="ws-mode" value="table" ${s.mode === "table" ? "checked" : ""}><span>Table</span></label><label><input type="radio" name="ws-mode" value="board" ${s.mode === "board" ? "checked" : ""}><span>Board</span></label></div>
          <button class="btn btn-sm btn-quiet" id="ws-edit">Fields &amp; form</button>
          <button class="btn btn-sm btn-quiet" id="ws-csv">Export CSV</button>
        </div>
      </div>
      ${c.form ? `<div class="ws-banner ${c.form.enabled ? "on" : ""}">${c.form.enabled
        ? `<span>● Website form is <b>live</b>: <a href="/${e(c.form.slug)}" target="_blank" rel="noopener">ybleaders.org/${e(c.form.slug)}</a></span><button class="btn btn-sm btn-quiet" id="ws-copy">Copy link</button>`
        : `<span>○ Website form is <b>off</b>. Visitors to /${e(c.form.slug)} see “${e(c.form.closed || "closed")}”.</span><button class="btn btn-sm btn-quiet" id="ws-form">Turn on</button>`}</div>` : ""}
      <div class="toolbar">
        <div class="search"><input class="input" id="ws-q" placeholder="Search ${e(c.name.toLowerCase())}…" value="${e(s.q)}"></div>
        ${WHO.length ? `<div class="seg ws-who">${[...WHO, ...(person(s.who) ? [[s.who, firstName(s.who)]] : [])].map(([k, l]) => `<label><input type="radio" name="ws-who" value="${e(k)}" ${s.who === k ? "checked" : ""}><span>${e(l)}</span></label>`).join("")}</div>` : ""}
        <div class="chip-bar ws-chips">${["all", ...c.statuses].map((st) => `<button class="ws-chip ${s.status === st ? "on" : ""}" data-st="${e(st)}">${st === "all" ? "All" : e(st)} <b>${st === "all" ? all.length : all.filter((r) => r.status === st).length}</b></button>`).join("")}</div>
      </div>
      <div id="ws-body"></div>`;
    const draw = () => {
      const q = s.q.trim().toLowerCase();
      let rows = YBL.records(id).filter((r) => (s.status === "all" || r.status === s.status) && whoOk(r) && (!q || (JSON.stringify(r.data) + " " + pKeys.map((k) => pname(r.data[k])).join(" ")).toLowerCase().includes(q)));
      if (id === "tasks" && s.sort === "createdAt" && s.who !== "all") rows.sort(urgency);
      const val = (r) => (s.sort === "createdAt" ? r.createdAt || "" : s.sort === "status" ? c.statuses.indexOf(r.status) : s.sort === "title" ? YBL.recordTitle(r).toLowerCase() : r.data[s.sort] == null ? "" : r.data[s.sort]);
      rows.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * s.dir);
      $("#ws-body").innerHTML = s.mode === "board" ? board(c, rows) : table(c, rows);
      $$("#ws-body [data-id]").forEach((el) => (el.onclick = (ev) => { if (ev.target.closest("a")) return; openRecord(c, YBL.record(el.dataset.id)); }));
      $$("#ws-body th[data-s]").forEach((th) => (th.onclick = () => { s.dir = s.sort === th.dataset.s ? -s.dir : 1; s.sort = th.dataset.s; draw(); }));
      wireBoard(c);
    };
    draw();
    $("#ws-q").oninput = (ev) => { s.q = ev.target.value; draw(); };
    $$('input[name="ws-who"]').forEach((r) => (r.onchange = () => { s.who = r.value; draw(); }));
    const openId = params.get("open");
    if (openId) { history.replaceState(null, "", "#work/" + id); const r = YBL.record(openId); if (r) setTimeout(() => openRecord(c, r), 30); else toast("That item was deleted or isn't loaded yet."); }
    $$(".ws-chip").forEach((b) => (b.onclick = () => { s.status = b.dataset.st; $$(".ws-chip").forEach((x) => x.classList.toggle("on", x === b)); draw(); }));
    $$('input[name="ws-mode"]').forEach((r) => (r.onchange = () => { s.mode = r.value; lsSet("mode-" + id, r.value); draw(); }));
    $("#ws-add").onclick = () => openRecord(c, null, person(s.who) ? { assignee: s.who } : {});
    $("#ws-edit").onclick = () => editCollection(c);
    if ($("#ws-form")) $("#ws-form").onclick = () => editCollection(c, "form");
    if ($("#ws-copy")) $("#ws-copy").onclick = async () => { try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch (x) { window.prompt("Form link:", url); } };
    $("#ws-csv").onclick = () => {
      const rows = YBL.records(id);
      if (!rows.length) return toast("Nothing to export yet.");
      csv(`ybl-${id}-${today()}.csv`, ["Status", "Added", ...c.fields.map((f) => f.label)], rows.map((r) => [r.status, r.createdAt, ...c.fields.map((f) => F().plain(f, r.data[f.k]))]));
    };
  }

  function table(c, rows) {
    const tKeys = c.title || [];
    const cols = c.fields.filter((f) => f.list && !tKeys.includes(f.k)).slice(0, 6);
    const sub = c.fields.find((f) => f.k === c.subtitle);
    if (!rows.length) return `<div class="panel empty">${YBL.records(c.id).length ? "No matches." : `Nothing here yet.${c.form && c.form.enabled ? " Submissions from the website form show up here." : " Click <b>+ Add</b> to create the first one."}`}</div>`;
    return `<div class="table-wrap"><table class="data"><thead><tr><th data-s="title">${e((c.fields.find((f) => f.k === tKeys[0]) || {}).label || "Name")}</th>${cols.map((f) => `<th data-s="${e(f.k)}">${e(f.label)}</th>`).join("")}<th data-s="status">Status</th><th data-s="createdAt">Added</th></tr></thead>
      <tbody>${rows.map((r) => `<tr data-id="${e(r.id)}"><td><b>${e(YBL.recordTitle(r))}</b>${sub && r.data[sub.k] && !cols.includes(sub) ? `<br><small class="muted">${F().display(sub, r.data[sub.k])}</small>` : ""}</td>${cols.map((f) => `<td>${c.id === "tasks" && f.k === "due" && r.data.due ? dueChip(r) : f.type === "person" && r.data[f.k] ? `<span class="who-cell">${avatar(r.data[f.k], "xs")}${F().display(f, r.data[f.k])}</span>` : F().display(f, r.data[f.k])}</td>`).join("")}<td>${pill(c, r.status)}</td><td class="muted">${e(YBL.pretty(r.createdAt))}</td></tr>`).join("")}</tbody></table></div>
      <div class="table-foot"><span>${rows.length} shown</span></div>`;
  }

  function board(c, rows) {
    const tKeys = c.title || [];
    const extra = c.fields.filter((f) => f.list && !tKeys.includes(f.k) && f.k !== c.subtitle).slice(0, 2);
    const sub = c.fields.find((f) => f.k === c.subtitle);
    return `<div class="board">${c.statuses.map((st) => {
      const list = rows.filter((r) => r.status === st);
      return `<div class="bcol" data-status="${e(st)}"><div class="bcol-h"><i style="background:${statusColor(c, st)}"></i>${e(st)}<b>${list.length}</b></div>
        <div class="bcol-list">${list.map((r) => `<div class="bcard ${c.id === "tasks" && r.data.unseen && isMine(r) ? "is-new" : ""}" draggable="true" data-id="${e(r.id)}"><b>${c.id === "tasks" && PRI[r.data.priority] ? `<i class="pri" style="--p:${PRI[r.data.priority]}"></i>` : ""}${e(YBL.recordTitle(r))}</b>${c.id === "tasks" ? `<span class="bcard-who">${avatar(r.data.assignee, "xs")}<small>${e(r.data.assignee ? firstName(r.data.assignee) : "Unassigned")}</small>${dueChip(r)}${(r.data.files || []).length ? `<small>📎 ${r.data.files.length}</small>` : ""}${Number(r.data.progress) > 0 && r.status !== "Done" ? `<small class="bprog">${r.data.progress}%</small>` : ""}</span>` : sub && r.data[sub.k] ? `<small>${F().display(sub, r.data[sub.k])}</small>` : ""}${(c.id === "tasks" ? [] : extra).filter((f) => r.data[f.k] !== "" && r.data[f.k] != null && !(Array.isArray(r.data[f.k]) && !r.data[f.k].length)).map((f) => `<span class="bmeta">${e(f.label)}: ${F().display(f, r.data[f.k])}</span>`).join("")}</div>`).join("") || '<p class="bempty">Drop here</p>'}</div></div>`;
    }).join("")}</div>`;
  }

  function wireBoard(c) {
    $$(".bcard").forEach((el) => (el.ondragstart = (ev) => { ev.dataTransfer.setData("text/plain", el.dataset.id); el.classList.add("drag"); }));
    $$(".bcol").forEach((col) => {
      col.ondragover = (ev) => { ev.preventDefault(); col.classList.add("over"); };
      col.ondragleave = () => col.classList.remove("over");
      col.ondrop = (ev) => {
        ev.preventDefault(); col.classList.remove("over");
        const r = YBL.record(ev.dataTransfer.getData("text/plain"));
        if (r && r.status !== col.dataset.status) {
          if (c.id === "tasks") { const next = clone(r); next.status = col.dataset.status; saveTask(clone(r), next); }
          else { r.status = col.dataset.status; YBL.saveRecord(r); }
          toast(`Moved to ${col.dataset.status}`);
        }
      };
    });
  }

  /* ---------- one record ---------- */
  function openRecord(c, rec, preset = {}) {
    if (c && c.id === "tasks") return openTask(rec, preset);
    const isNew = !rec;
    rec = isNew ? { collection: c.id, status: c.statuses[0], data: { ...(c.id === "tasks" ? { priority: "Normal", type: "Task" } : {}), ...preset }, notes: [] } : clone(rec);
    const formFields = c.fields.filter((f) => !f.auto);
    const isTask = c.id === "tasks";
    const emails = c.fields.filter((f) => f.type === "email" && rec.data[f.k]);
    const p = panel(`
      <div class="drawer-head"><div class="grow"><small class="muted">${e(c.icon || "")} ${e(c.name)}</small><h3>${isNew ? "Add new" : e(YBL.recordTitle(rec))}</h3></div>
        <select class="input status-select" id="r-status" aria-label="Status">${c.statuses.map((s) => `<option ${s === rec.status ? "selected" : ""}>${e(s)}</option>`).join("")}</select>
        <button class="icon-btn" data-close aria-label="Close">×</button></div>
      <div class="rd-body">
        ${emails.length ? `<div class="rd-quick">${emails.map((f) => `<a class="btn btn-sm btn-quiet" href="mailto:${e(rec.data[f.k])}?subject=${encodeURIComponent("Young Born Leaders")}">✉ ${e(f.label)}</a>`).join("")}</div>` : ""}
        ${c.id === "testimonials" && !isNew ? storyTools(rec) : ""}
        ${isTask && !isNew && rec.data.assignee ? `<div class="tk-callout">${avatar(rec.data.assignee)}<div><b>${e(pname(rec.data.assignee))}</b><small>${rec.data.assigned_by ? `Assigned by ${e(pname(rec.data.assigned_by))}${rec.data.assigned_at ? ` · ${e(YBL.pretty(rec.data.assigned_at))}` : ""}` : ""}</small></div>${dueChip(rec)}</div>` : ""}
        ${isTask && isNew ? `<p class="muted tk-hint">${preset.assignee === myEmail() ? "Adds it to your own list." : "The person you assign gets an email with these details and a link back here, plus an alert in the console."}</p>` : ""}
        <form id="r-form" class="grid g2" novalidate>${F().fields(formFields, rec.data)}</form>
        ${isNew ? "" : `<div class="rd-notes"><h4>Notes &amp; activity</h4>
          ${(rec.notes || []).map((n) => `<div class="rd-note ${n.auto ? "auto" : ""}"><p>${e(n.text)}</p><small class="muted">${e(n.by || "")} · ${e(new Date(n.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }))}</small></div>`).join("") || '<p class="muted" style="font-size:.88rem">No notes yet.</p>'}
          <div class="rd-note-add"><input class="input" id="r-note" placeholder="Add a note (call made, decision, follow-up…)"><button class="btn btn-sm" id="r-note-btn" type="button">Add</button></div></div>
          <p class="muted rd-meta">Added ${e(YBL.pretty(rec.createdAt))}${rec.source ? ` · ${e(rec.source)}` : ""}${rec.updatedAt ? ` · Updated ${e(YBL.pretty(rec.updatedAt))}` : ""}</p>`}
      </div>
      <div class="rd-foot"><button class="btn btn-red" id="r-save">${isNew ? (isTask ? "Save &amp; notify" : "Add") : "Save changes"}</button>${isNew ? "" : '<button class="btn btn-quiet" id="r-del" style="color:var(--red);margin-left:auto">Delete</button>'}</div>`);
    const dr = p.el, form = $("#r-form", dr);
    F().wire(form);
    const collect = () => { const data = F().read(form, formFields); return { data, bad: F().validate(form, formFields, data) }; };
    if (isTask && !isNew && rec.data.unseen && rec.data.assignee === myEmail()) {
      const live = YBL.record(rec.id); if (live) { live.data.unseen = false; live.data.seen_at = new Date().toISOString(); YBL.saveRecord(live); rec = clone(live); }
    }
    $("#r-save", dr).onclick = async () => {
      const { data, bad } = collect();
      if (bad) { bad.scrollIntoView({ behavior: "smooth", block: "center" }); return toast("Please fix the highlighted fields."); }
      try { await F().uploadPending(data, c.fields, () => toast("Uploading photos…")); } catch (x) { return toast(x.message); }
      rec.data = { ...rec.data, ...data };
      rec.status = $("#r-status", dr).value;
      if (isTask) {
        const prev = isNew ? null : clone(YBL.record(rec.id) || rec);
        const handOff = rec.data.assignee && rec.data.assignee !== myEmail() && (!prev || prev.data.assignee !== rec.data.assignee);
        saveTask(prev, rec);
        toast(handOff ? `Assigned to ${firstName(rec.data.assignee)}. Sending the email…` : isNew ? "Added" : "Saved");
        p.close(); return;
      }
      YBL.saveRecord(rec);
      toast(isNew ? "Added" : "Saved");
      p.close();
    };
    if (!isNew) {
      armDelete($("#r-del", dr), () => { YBL.deleteRecord(rec.id); toast("Deleted"); p.close(); });
      $("#r-note-btn", dr).onclick = () => {
        const t = $("#r-note", dr).value.trim();
        if (!t) return;
        const live = YBL.record(rec.id);
        live.notes = [...(live.notes || []), { text: t, by: me(), at: new Date().toISOString() }];
        YBL.saveRecord(live);
        p.close(); openRecord(c, live);
      };
      wireStoryTools(c, rec, p);
    }
  }

  // Two-step delete right on the button: first click asks, second click deletes (no browser pop-up needed)
  function armDelete(btn, run) {
    let armed = false, t = null; const label = btn.textContent;
    btn.onclick = () => {
      if (armed) { clearTimeout(t); btn.disabled = true; run(); return; }
      armed = true; btn.classList.add("arm"); btn.textContent = "Click again to delete";
      t = setTimeout(() => { armed = false; btn.classList.remove("arm"); btn.textContent = label; }, 4000);
    };
  }

  /* ---------- testimonials: publish to the website's "Member stories" ---------- */
  function storyCard(rec) {
    const d = rec.data, perm = d.permission || "";
    const anon = /anonymous/i.test(perm), firstOnly = /first name/i.test(perm);
    const photoOk = /photo/i.test(perm) && /\.(jpe?g|png|webp)(\?|$)/i.test(d.photo_link || "");
    // (attached photos are copied to public storage by the Publish button; see wireStoryTools)
    const name = anon ? "YBL alum" : firstOnly ? String(d.name || "").split(" ")[0] : d.name;
    const quote = String(d.quote || d.story || "").replace(/\s+/g, " ").trim();
    const story = String(d.story || "").trim();
    return { recId: rec.id, name, role: anon ? (d.relationship || "") : [d.relationship, d.role].filter(Boolean).join(" · "), quote, ...(story && story.replace(/\s+/g, " ") !== quote ? { story } : {}), photo: photoOk ? d.photo_link : "" };
  }
  function storyTools(rec) {
    const live = (YBL.site().testimonials || []).some((t) => t.recId === rec.id);
    return `<div class="rd-callout ${live ? "on" : ""}"><div><b>${live ? "Showing on the website" : "Not on the website"}</b><small class="muted">${live ? "In “Member stories” on the About page." : `Publishes as: ${e(rec.data.permission || "no permission chosen")}.${(rec.data.photos || []).length && /photo/i.test(rec.data.permission || "") ? " Uses their first photo." : ""} Uses the short quote if you add one, otherwise the story (trimmed to whole sentences).`}</small></div>
      ${live ? '<button class="btn btn-sm btn-quiet" id="st-unpub" type="button">Remove from website</button>' : '<button class="btn btn-sm btn-green" id="st-pub" type="button">Publish to website</button>'}</div>`;
  }
  function wireStoryTools(c, rec, p) {
    const pub = $("#st-pub", p.el), unpub = $("#st-unpub", p.el);
    if (pub) pub.onclick = async () => {
      const form = $("#r-form", p.el);
      const live = { ...rec, data: { ...rec.data, ...F().read(form, c.fields) } };
      if (!live.data.permission) return toast("Choose how we may share it first.");
      if (!String(live.data.quote || live.data.story || "").trim()) return toast("Add the story or a short quote first.");
      const card = storyCard(live);
      const att = (live.data.photos || []).find((x) => x.path);
      if (att && /photo/i.test(live.data.permission || "")) {
        pub.disabled = true; pub.textContent = "Publishing…";
        try { card.photo = await YBL.publishSubmissionPhoto(att.path); } catch (x) { pub.disabled = false; pub.textContent = "Publish to website"; return toast("Couldn't copy the photo: " + x.message); }
      }
      const S = clone(YBL.site());
      S.testimonials = [...(S.testimonials || []).filter((t) => t.recId !== rec.id), card];
      if (!YBL.saveSite(S)) return toast("Couldn't update the website.");
      live.status = "Published";
      live.data.used_in = [...new Set([...(live.data.used_in || []), "Website"])];
      YBL.saveRecord(live);
      toast("Published to the website"); p.close();
    };
    if (unpub) unpub.onclick = () => {
      const S = clone(YBL.site());
      S.testimonials = (S.testimonials || []).filter((t) => t.recId !== rec.id);
      YBL.saveSite(S);
      const live = YBL.record(rec.id);
      live.data.used_in = (live.data.used_in || []).filter((x) => x !== "Website");
      if (live.status === "Published") live.status = "Approved";
      YBL.saveRecord(live);
      toast("Removed from the website"); p.close();
    };
  }

  /* ---------- fields, statuses, form and settings editor ---------- */
  function editCollection(c, startTab = "fields") {
    const w = clone(c);
    if (!w.form) w.form = { enabled: false, slug: slug(w.name), title: w.name, intro: "", submit: "Submit", success: "Thank you! We'll be in touch.", consent: "", closed: "This form isn't open right now." };
    let tab = startTab;
    const m = openModal(`${c.name}: fields & form`, `<div class="fe"><div class="fe-tabs">${[["fields", "Fields"], ["statuses", "Statuses"], ["form", "Website form"], ["settings", "Settings"]].map(([k, l]) => `<button type="button" data-tab="${k}">${l}</button>`).join("")}</div><div id="fe-body"></div>
      <div class="fe-foot"><span class="muted" style="font-size:.82rem">Changes apply to the console and the website form right away.</span><button class="btn btn-red" id="fe-save" type="button">Save</button></div></div>`, { wide: true });
    const root = m.el;
    const body = () => $("#fe-body", root);

    function collect() {
      if (tab === "fields") {
        w.fields = $$(".fe-row", root).map((row) => {
          const old = w.fields[+row.dataset.i] || {};
          const g = (p) => $(`[data-p="${p}"]`, row);
          const f = { ...old, label: g("label").value.trim(), type: g("type").value };
          ["req", "pub", "list", "staff"].forEach((k) => { if (g(k).checked) f[k] = 1; else delete f[k]; });
          if (f.staff) delete f.pub;
          const opts = g("options").value.split(",").map((x) => x.trim()).filter(Boolean);
          if (["select", "multi"].includes(f.type)) f.options = opts; else delete f.options;
          ["section", "help"].forEach((k) => { const v = g(k).value.trim(); if (v) f[k] = v; else delete f[k]; });
          return f;
        });
      } else if (tab === "statuses") {
        w.statuses = $("#fe-statuses", root).value.split("\n").map((x) => x.trim()).filter(Boolean);
      } else if (tab === "form") {
        const g = (k) => $(`[data-f="${k}"]`, root);
        w.form = { ...w.form, enabled: g("enabled").checked, slug: slug(g("slug").value), title: g("title").value.trim(), intro: g("intro").value.trim(), submit: g("submit").value.trim() || "Submit", consent: g("consent").value.trim(), success: g("success").value.trim(), closed: g("closed").value.trim() };
      } else if (tab === "settings") {
        const g = (k) => $(`[data-s="${k}"]`, root);
        Object.assign(w, { name: g("name").value.trim(), icon: g("icon").value.trim() || "📁", group: g("group").value.trim() || "Other", description: g("description").value.trim(), board: g("board").checked });
      }
    }

    function draw() {
      $$(".fe-tabs button", root).forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
      if (tab === "fields") {
        body().innerHTML = `<p class="muted fe-help">Each field is a question on the form and a column you can show. <b>On form</b> = asked on the public website form. <b>Staff only</b> = only visible in the console. <b>Column</b> = shown in the table.</p>
          ${w.fields.map((f, i) => `<div class="fe-row" data-i="${i}">
            <input class="input fe-label" data-p="label" value="${e(f.label)}" placeholder="Question / label">
            <select class="input" data-p="type">${FIELD_TYPES.map(([k, l]) => `<option value="${k}" ${f.type === k ? "selected" : ""}>${l}</option>`).join("")}</select>
            <input class="input fe-opts ${["select", "multi"].includes(f.type) ? "" : "hidden"}" data-p="options" value="${e((f.options || []).join(", "))}" placeholder="Choices, separated by commas">
            <div class="fe-checks">${[["req", "Required"], ["pub", "On form"], ["staff", "Staff only"], ["list", "Column"]].map(([k, l]) => `<label><input type="checkbox" data-p="${k}" ${f[k] ? "checked" : ""}>${l}</label>`).join("")}</div>
            <details class="fe-more" ${f.section || f.help ? "open" : ""}><summary>More</summary><input class="input" data-p="section" value="${e(f.section || "")}" placeholder="Section heading shown above this field"><input class="input" data-p="help" value="${e(f.help || "")}" placeholder="Help text under the field"></details>
            <div class="fe-tools"><button type="button" data-mv="-1" title="Move up" ${i ? "" : "disabled"}>↑</button><button type="button" data-mv="1" title="Move down" ${i < w.fields.length - 1 ? "" : "disabled"}>↓</button><button type="button" data-rm title="Remove">✕</button></div>
          </div>`).join("")}
          <button class="btn btn-sm" id="fe-add" type="button">+ Add field</button>`;
        $$(".fe-row", root).forEach((row) => {
          const i = +row.dataset.i;
          $('[data-p="type"]', row).onchange = (ev) => $('[data-p="options"]', row).classList.toggle("hidden", !["select", "multi"].includes(ev.target.value));
          $('[data-p="staff"]', row).onchange = (ev) => { if (ev.target.checked) $('[data-p="pub"]', row).checked = false; };
          $('[data-p="pub"]', row).onchange = (ev) => { if (ev.target.checked) $('[data-p="staff"]', row).checked = false; };
          $$("[data-mv]", row).forEach((b) => (b.onclick = () => { collect(); const j = i + +b.dataset.mv; [w.fields[i], w.fields[j]] = [w.fields[j], w.fields[i]]; draw(); }));
          $("[data-rm]", row).onclick = () => { collect(); if (confirm(`Remove “${w.fields[i].label || "this field"}”? Answers already saved stay in the records and exports.`)) { w.fields.splice(i, 1); draw(); } };
        });
        $("#fe-add", root).onclick = () => { collect(); w.fields.push({ k: "", label: "", type: "text", list: 1 }); draw(); const l = $$(".fe-label", root).pop(); if (l) l.focus(); };
      } else if (tab === "statuses") {
        body().innerHTML = `<p class="muted fe-help">One status per line, in order. The first one is used for new items${w.form && w.form.enabled ? "; website submissions always arrive as <b>New</b>" : ""}. Renaming a status doesn't change items that already have the old one.</p><textarea class="input" id="fe-statuses" rows="9">${e(w.statuses.join("\n"))}</textarea>`;
      } else if (tab === "form") {
        const f = w.form, pubCount = w.fields.filter((x) => x.pub && !x.staff).length;
        body().innerHTML = `<label class="fe-switch"><input type="checkbox" data-f="enabled" ${f.enabled ? "checked" : ""}><span><b>Accept submissions from the website</b><small class="muted">${pubCount} field${pubCount === 1 ? "" : "s"} marked “On form”. Submissions arrive here as <b>New</b>.</small></span></label>
          <div class="grid g2" style="margin-top:12px">
            <label class="field"><span>Web address</span><div class="slug-in"><span>ybleaders.org/</span><input class="input" data-f="slug" value="${e(f.slug)}"></div></label>
            <label class="field"><span>Page title</span><input class="input" data-f="title" value="${e(f.title)}"></label>
            <label class="field span2"><span>Introduction</span><textarea class="input" data-f="intro" rows="3">${e(f.intro)}</textarea></label>
            <label class="field span2"><span>Permission / agreement checkbox (leave empty for none)</span><textarea class="input" data-f="consent" rows="2">${e(f.consent)}</textarea></label>
            <label class="field"><span>Button text</span><input class="input" data-f="submit" value="${e(f.submit)}"></label>
            <label class="field"><span>Thank-you message</span><input class="input" data-f="success" value="${e(f.success)}"></label>
            <label class="field span2"><span>Message when the form is off</span><input class="input" data-f="closed" value="${e(f.closed)}"></label>
          </div>
          ${c.form ? `<p style="margin:10px 0 0"><a href="/${e(c.form.slug)}" target="_blank" rel="noopener">Preview the current form ↗</a></p>` : ""}`;
      } else {
        body().innerHTML = `<div class="grid g2">
          <label class="field"><span>Name</span><input class="input" data-s="name" value="${e(w.name)}"></label>
          <label class="field"><span>Icon (emoji)</span><input class="input" data-s="icon" value="${e(w.icon || "")}" maxlength="4"></label>
          <label class="field"><span>Group</span><input class="input" data-s="group" value="${e(w.group || "")}" list="fe-groups"><datalist id="fe-groups">${[...new Set(YBL.collections().map((x) => x.group).filter(Boolean))].map((g) => `<option>${e(g)}</option>`).join("")}</datalist></label>
          <label class="field" style="align-self:end"><span class="fe-checks"><label><input type="checkbox" data-s="board" ${w.board ? "checked" : ""}>Open as a board by default</label></span></label>
          <label class="field span2"><span>Description</span><textarea class="input" data-s="description" rows="2">${e(w.description || "")}</textarea></label></div>
          <div class="fe-danger"><div><b>Delete this list</b><small class="muted">Removes the list and all ${YBL.records(c.id).length} items in it. ${builtIn(c.id) ? "This is a built-in list; it comes back empty if deleted." : ""}</small></div><button class="btn btn-sm btn-quiet" id="fe-del" type="button" style="color:var(--red)">Delete list</button></div>`;
        $("#fe-del", root).onclick = () => {
          if (prompt(`Type DELETE to remove “${c.name}” and its ${YBL.records(c.id).length} items.`) !== "DELETE") return;
          YBL.deleteCollection(c.id); m.close(); toast("List deleted"); location.hash = "#work";
        };
      }
    }
    $$(".fe-tabs button", root).forEach((b) => (b.onclick = () => { collect(); tab = b.dataset.tab; draw(); }));
    $("#fe-save", root).onclick = () => {
      collect();
      if (!w.name) return toast("Give the list a name (Settings).");
      if (w.fields.some((f) => !f.label)) { tab = "fields"; draw(); return toast("Every field needs a label."); }
      if (!w.statuses.length) { tab = "statuses"; draw(); return toast("Add at least one status."); }
      const used = new Set();
      w.fields.forEach((f) => { if (!f.k) { let k = slug(f.label).replace(/-/g, "_") || "field"; let n = 2; const base = k; while (w.fields.some((x) => x !== f && x.k === k) || used.has(k)) k = `${base}_${n++}`; f.k = k; } used.add(f.k); });
      if (w.form.enabled) {
        if (!w.form.slug) { tab = "form"; draw(); return toast("Choose a web address for the form."); }
        if (RESERVED.includes(w.form.slug) || YBL.collections(true).some((x) => x.id !== w.id && x.form && x.form.slug === w.form.slug)) { tab = "form"; draw(); return toast(`ybleaders.org/${w.form.slug} is already used. Pick another address.`); }
        if (!w.fields.some((f) => f.pub && !f.staff)) { tab = "fields"; draw(); return toast("Mark at least one field “On form”."); }
        if (w.statuses[0] !== "New") w.statuses = ["New", ...w.statuses.filter((s) => s !== "New")];
      }
      YBL.saveCollection(w);
      m.close(); toast("Saved"); rerender();
    };
    draw();
  }

  function newCollection() {
    const TEMPLATES = {
      tracker: { statuses: ["To do", "In progress", "Done"], board: true, title: ["title"], subtitle: "owner", fields: [{ k: "title", label: "Title", type: "text", req: 1, list: 1 }, { k: "owner", label: "Owner", type: "select", options: YBL.TEAM, list: 1 }, { k: "due", label: "Due", type: "date", list: 1 }, { k: "notes", label: "Notes", type: "textarea" }] },
      contacts: { statuses: ["Active", "Inactive"], title: ["name"], subtitle: "org", fields: [{ k: "name", label: "Name", type: "text", req: 1, list: 1 }, { k: "org", label: "Organization", type: "text", list: 1 }, { k: "email", label: "Email", type: "email", list: 1 }, { k: "phone", label: "Phone", type: "phone", list: 1 }, { k: "notes", label: "Notes", type: "textarea" }] },
      form: { statuses: ["New", "Contacted", "Done"], title: ["name"], subtitle: "email", fields: [{ k: "name", label: "Your name", type: "text", req: 1, pub: 1, list: 1 }, { k: "email", label: "Email", type: "email", req: 1, pub: 1, list: 1 }, { k: "phone", label: "Phone", type: "phone", pub: 1, list: 1 }, { k: "message", label: "Message", type: "textarea", pub: 1 }] },
    };
    const m = openModal("New list", `<form id="nc" class="grid g2" novalidate>
      <label class="field"><span>Name</span><input class="input" name="name" required placeholder="e.g. Volunteer roster, Field trip sign-ups"></label>
      <label class="field"><span>Icon (emoji)</span><input class="input" name="icon" value="📁" maxlength="4"></label>
      <label class="field span2"><span>Start from</span><select class="input" name="tpl"><option value="tracker">Task tracker (owner, due date, board)</option><option value="contacts">Contact list</option><option value="form">Sign-up form for the website</option>${YBL.collections().map((c) => `<option value="copy:${e(c.id)}">Copy of “${e(c.name)}”</option>`).join("")}</select></label>
      <label class="field span2"><span>Description (optional)</span><input class="input" name="description"></label>
      <button class="btn btn-red span2" type="submit">Create list</button></form>`);
    $("#nc", m.el).onsubmit = (ev) => {
      ev.preventDefault();
      const f = ev.target, name = f.name.value.trim();
      if (!name) return toast("Give the list a name.");
      let id = slug(name) || "list", n = 2;
      while (YBL.collection(id)) id = `${slug(name)}-${n++}`;
      const t = f.tpl.value;
      const base = t.startsWith("copy:") ? clone(YBL.collection(t.slice(5))) : clone(TEMPLATES[t]);
      const c = { ...base, id, name, icon: f.icon.value.trim() || "📁", description: f.description.value.trim(), group: base.group || "Other", sort: 50 + YBL.collections(true).length };
      delete c.system;
      if (t === "form" || c.form) c.form = { ...(c.form || {}), enabled: false, slug: id, title: name, intro: (c.form && c.form.intro) || "", submit: (c.form && c.form.submit) || "Submit", success: (c.form && c.form.success) || "Thank you! We'll be in touch.", consent: (c.form && c.form.consent) || "", closed: (c.form && c.form.closed) || "This form isn't open right now." };
      YBL.saveCollection(c);
      m.close(); location.hash = `#work/${id}`;
    };
  }

  /* =====================================================================
   * FINANCE
   * ===================================================================== */
  const SPENT = ["Approved", "Paid"];
  const budgets = () => YBL.records("budgets").sort((a, b) => (a.data.name || "").localeCompare(b.data.name || ""));
  const expenses = () => YBL.records("expenses").sort((a, b) => (b.data.date || "").localeCompare(a.data.date || ""));
  const income = () => YBL.records("income").sort((a, b) => (b.data.date || "").localeCompare(a.data.date || ""));
  const campaigns = () => YBL.records("campaigns").sort((a, b) => (b.data.end || "").localeCompare(a.data.end || ""));
  const COL = (id) => YBL.collection(id);

  function bstats(b) {
    const lines = b.data.lines || [];
    const ex = expenses().filter((x) => x.data.budget === b.id);
    const done = ex.filter((x) => SPENT.includes(x.status));
    const byLine = {};
    done.forEach((x) => (byLine[x.data.line || "_"] = (byLine[x.data.line || "_"] || 0) + (Number(x.data.amount) || 0)));
    const cats = {};
    lines.forEach((l) => { const k = l.category || "Other"; cats[k] = cats[k] || { planned: 0, spent: 0 }; cats[k].planned += Number(l.planned) || 0; cats[k].spent += byLine[l.id] || 0; });
    const loose = sum(done.filter((x) => !lines.some((l) => l.id === x.data.line)), (x) => x.data.amount);
    if (loose) cats["Not assigned to a line"] = { planned: 0, spent: loose };
    const planned = sum(lines, (l) => l.planned), spent = sum(done, (x) => x.data.amount);
    const revenue = sum(b.data.revenue || [], (r) => r.amount);
    return { planned, spent, pending: sum(ex.filter((x) => x.status === "Submitted"), (x) => x.data.amount), remaining: planned - spent, byLine, cats, revenue, gap: planned - revenue, fee: Number(b.data.feeRate) || 0 };
  }

  function campProgress(c) {
    const g = (c.data && c.data.goals) || c.goals || {};
    const raised = Number((c.data || c).raised) || 0;
    const tiers = [["Minimum", g.min], ["Goal", g.primary], ["Stretch", g.stretch]].filter(([, v]) => Number(v) > 0).map(([l, v]) => [l, Number(v)]);
    const top = tiers.length ? tiers[tiers.length - 1][1] : 0;
    const next = tiers.find(([, v]) => v > raised) || tiers[tiers.length - 1] || ["Goal", 0];
    return { raised, tiers, top, next, pct: top ? Math.min(100, (raised / top) * 100) : 0 };
  }
  function progressBar(c) {
    const p = campProgress(c);
    return `<div class="camp-bar"><div class="camp-track"><i style="width:${p.pct}%"></i>${p.tiers.map(([l, v]) => `<span class="camp-tick" style="left:${(v / p.top) * 100}%"><b>${money(v)}</b><small>${l}</small></span>`).join("")}</div></div>`;
  }

  function finance(params) {
    if (notReady()) return;
    const tab = params.get("tab") || "overview";
    const tabs = [["overview", "Overview"], ["budgets", "Budgets"], ["expenses", "Expenses"], ["income", "Income"], ["campaigns", "Campaigns"]];
    view().innerHTML = `<div class="fin-tabs">${tabs.map(([k, l]) => `<a class="${k === tab ? "on" : ""}" href="#finance?tab=${k}">${l}</a>`).join("")}<a href="#work/subscriptions">Subscriptions ↗</a></div><div id="fin"></div>`;
    ({ overview: finOverview, budgets: finBudgets, expenses: finExpenses, income: finIncome, campaigns: finCampaigns }[tab] || finOverview)(params);
  }

  function pickBudget() {
    const list = budgets();
    const saved = lsGet("fin-budget");
    return list.find((b) => b.id === saved) || list.find((b) => b.status === "Approved") || list.find((b) => b.status === "Proposed") || list[0];
  }

  const unseenGifts = () => YBL.records("income").filter((x) => x.data && x.data.unseen);
  function finOverview() {
    const b = pickBudget();
    const fresh = unseenGifts();
    const inc = income();
    const received = sum(inc.filter((x) => x.status === "Received"), (x) => x.data.amount);
    const pledged = sum(inc.filter((x) => x.status === "Pledged"), (x) => x.data.amount);
    const st = b ? bstats(b) : null;
    const camp = campaigns().find((c) => c.status === "Live") || campaigns().find((c) => c.status === "Planning") || campaigns()[0];
    const subs = YBL.records("subscriptions").filter((s) => s.status !== "Cancelled");
    const yearly = sum(subs, (s) => (s.data.billing === "Monthly" ? 12 : s.data.billing === "Yearly" ? 1 : 0) * (Number(s.data.cost) || 0));
    const renewals = subs.filter((s) => s.data.renewal && s.data.renewal >= today()).sort((a, z) => a.data.renewal.localeCompare(z.data.renewal)).slice(0, 3);
    const fee = st ? st.fee : 10;
    $("#fin").innerHTML = `
      ${fresh.length ? `<div class="ws-banner on fin-alert"><span>🎉 <b>${fresh.length} new donation${fresh.length === 1 ? "" : "s"}</b>: ${fresh.slice(0, 3).map((x) => `${e(x.data.source || "Donor")} ${money(x.data.amount)}`).join(" · ")}${fresh.length > 3 ? " …" : ""}</span><button class="btn btn-sm btn-quiet" id="fin-seen">Mark as seen</button></div>` : ""}
      ${b ? `<div class="fin-pick"><label>Budget <select class="input" id="fin-b">${budgets().map((x) => `<option value="${e(x.id)}" ${x.id === b.id ? "selected" : ""}>${e(x.data.name)} (${e(x.status)})</option>`).join("")}</select></label><a class="btn btn-sm btn-quiet" href="#finance?tab=budgets&id=${e(b.id)}">Open budget</a><button class="btn btn-sm btn-red" id="fin-add-exp">+ Expense</button><button class="btn btn-sm btn-quiet" id="fin-add-inc">+ Income</button></div>` : ""}
      <div class="kpis">
        ${st ? `<div class="kpi" style="--k:var(--ink)"><small>Planned budget</small><b>${money(st.planned)}</b><span>${e(b.data.period || "")}</span></div>
        <div class="kpi" style="--k:var(--red)"><small>Spent</small><b>${money(st.spent)}</b><span>${st.planned ? Math.round((st.spent / st.planned) * 100) : 0}% of budget · ${money(st.pending)} awaiting approval</span></div>
        <div class="kpi" style="--k:var(--green)"><small>Remaining</small><b>${money(st.remaining)}</b><span>${st.remaining < 0 ? "Over budget" : "Left to spend"}</span></div>` : ""}
        <div class="kpi" style="--k:#2c5aa0"><small>Income received</small><b>${money(received)}</b><span>${money(pledged)} pledged · ${money(received * (1 - fee / 100))} after ${fee}% fee</span></div>
      </div>
      <div class="panels">
        ${st ? `<section class="panel c7"><div class="ph"><h3>Budget vs. spending</h3><p>Approved + paid expenses by category</p></div>
          <div class="prog-rows">${Object.entries(st.cats).map(([k, v]) => { const pct = v.planned ? Math.min(100, (v.spent / v.planned) * 100) : v.spent ? 100 : 0; return `<div class="prog-row fin-row"><b title="${e(k)}">${e(k)}</b><div class="track"><i style="width:${pct}%;background:${v.spent > v.planned ? "var(--red)" : "var(--green)"}"></i></div><span>${money(v.spent)} <small class="muted">/ ${money(v.planned)}</small></span></div>`; }).join("") || '<p class="muted">No budget lines yet.</p>'}</div>
          <div class="legend"><span><i style="background:var(--green)"></i>Within plan</span><span><i style="background:var(--red)"></i>Over plan</span></div></section>` : `<section class="panel c7 empty">No budgets yet. <a href="#finance?tab=budgets">Create one</a>.</section>`}
        <section class="panel c5"><div class="ph"><h3>${camp ? e(camp.data.name) : "Campaign"}</h3>${camp ? pill(COL("campaigns"), camp.status) : ""}</div>
          ${camp ? `<p class="muted" style="margin:0 0 10px;font-size:.9rem">${e(camp.data.title || "")}</p>${progressBar(camp)}
            <div class="camp-stats"><div><b>${money(camp.data.raised)}</b><small>raised</small></div><div><b>${Number(camp.data.donors) || 0}</b><small>donors</small></div><div><b>${camp.data.end ? Math.max(0, Math.ceil((new Date(camp.data.end + "T23:59") - new Date()) / 864e5)) : "—"}</b><small>days left</small></div></div>
            <div class="camp-quick"><div class="money-in"><span>$</span><input class="input" id="cq-raised" type="number" min="0" value="${Number(camp.data.raised) || 0}" aria-label="Raised so far"></div><input class="input" id="cq-donors" type="number" min="0" value="${Number(camp.data.donors) || 0}" aria-label="Donors"><button class="btn btn-sm" id="cq-save">Update</button></div>
            <small class="muted">${camp.data.show ? "● Progress bar is showing on the website." : "○ Not on the website yet."} <a href="#finance?tab=campaigns">Manage</a></small>` : `<p class="muted">No campaigns yet. <a href="#finance?tab=campaigns">Add one</a>.</p>`}</section>
        ${st ? `<section class="panel c6"><div class="ph"><h3>Funding plan</h3><p>${e(b.data.name)}</p></div>
          <div class="list-mini">${(b.data.revenue || []).map((r) => `<div><span>${e(r.source)}</span><b>${money(r.amount)}</b></div>`).join("") || '<div><span class="muted">No revenue targets yet</span></div>'}
          <div><span><b>Revenue target</b></span><b>${money(st.revenue)}</b></div><div><span><b>Planned expenses</b></span><b>${money(st.planned)}</b></div>
          <div><span><b>${st.gap > 0 ? "Funding gap" : "Surplus"}</b></span><b style="color:${st.gap > 0 ? "var(--red)" : "var(--green-dark)"}">${money(Math.abs(st.gap))}</b></div></div>
          ${b.data.notes ? `<p class="muted fin-note">${e(b.data.notes)}</p>` : ""}</section>` : ""}
        ${(() => { const a = nsrSnapshot(); return `<section class="panel c6"><div class="ph"><h3>New Sun Rising account</h3><button class="btn btn-sm btn-quiet" id="fin-nsr">Update from report</button></div>
          ${a ? `<div class="list-mini"><div><span><b>Available to spend</b></span><b style="color:var(--green-dark)">${money(a.data.available)}</b></div><div><span>Pending withdrawals</span><b>${money(a.data.pending)}</b></div><div><span>Withdrawn</span><b>${money(a.data.withdrawn)}</b></div><div><span>Received to date (net)</span><b>${money(a.data.income)}</b></div></div><p class="muted fin-note">${e(a.data.fund || "")} · last activity ${e(YBL.pretty(a.data.lastActivity))} · updated ${e(YBL.pretty(String(a.data.importedAt || "").slice(0, 10)))}</p>`
            : `<p class="muted" style="margin:0">Download the budget report from New Sun Rising (Vibrancy → Budgets → Download report) and drop it here to see YBL's balance, donations and withdrawals.</p>`}</section>`; })()}
        <section class="panel c6"><div class="ph"><h3>Recent expenses</h3><a href="#finance?tab=expenses">All →</a></div>
          <div class="list-mini">${expenses().slice(0, 6).map((x) => `<div data-exp="${e(x.id)}" class="clickable"><span>${e(x.data.description || "")}<br><small class="muted">${e(YBL.pretty(x.data.date))} · ${e(x.status)}</small></span><b>${money(x.data.amount)}</b></div>`).join("") || '<div><span class="muted">No expenses recorded yet.</span></div>'}</div></section>
        <section class="panel c6"><div class="ph"><h3>Technology &amp; subscriptions</h3><a href="#work/subscriptions">Manage →</a></div>
          <div class="list-mini"><div><span>Yearly cost (active)</span><b>${money(yearly)}</b></div><div><span>Per month</span><b>${money(yearly / 12)}</b></div><div><span>Needs review</span><b>${subs.filter((s) => s.status === "Review").length}</b></div>
          ${renewals.map((s) => `<div><span>${e(s.data.name)}<br><small class="muted">Renews ${e(YBL.pretty(s.data.renewal))}</small></span><b>${money(s.data.cost)}</b></div>`).join("")}</div></section>
        <section class="panel c6"><div class="ph"><h3>Income by type</h3><a href="#finance?tab=income">All →</a></div>
          <div class="list-mini">${Object.entries(inc.reduce((m, x) => { const k = x.data.type || "Other"; m[k] = (m[k] || 0) + (Number(x.data.amount) || 0); return m; }, {})).map(([k, v]) => `<div><span>${e(k)}</span><b>${money(v)}</b></div>`).join("") || '<div><span class="muted">No income recorded yet.</span></div>'}</div></section>
      </div>`;
    const sel = $("#fin-b");
    if (sel) sel.onchange = () => { lsSet("fin-budget", sel.value); finOverview(); };
    if ($("#fin-seen")) $("#fin-seen").onclick = () => { unseenGifts().forEach((x) => { delete x.data.unseen; YBL.saveRecord(x); }); toast("Marked as seen"); finOverview(); };
    if ($("#fin-add-exp")) $("#fin-add-exp").onclick = () => expenseModal(null, b && b.id);
    if ($("#fin-add-inc")) $("#fin-add-inc").onclick = () => incomeModal(null);
    if ($("#fin-nsr")) $("#fin-nsr").onclick = importDonations;
    $$("[data-exp]").forEach((el) => (el.onclick = () => expenseModal(YBL.record(el.dataset.exp))));
    if ($("#cq-save")) $("#cq-save").onclick = () => {
      const live = YBL.record(camp.id);
      live.data.raised = Number($("#cq-raised").value) || 0;
      live.data.donors = Number($("#cq-donors").value) || 0;
      YBL.saveRecord(live); publishCampaign(live);
      toast("Campaign updated"); finOverview();
    };
  }

  /* ---------- budgets ---------- */
  function finBudgets(params) {
    const id = params.get("id");
    if (id) return budgetEditor(YBL.record(id));
    const list = budgets();
    $("#fin").innerHTML = `<div class="fin-pick"><p class="muted" style="margin:0">Each budget has its own lines and revenue targets. Expenses are linked to a budget line, so “actual” fills in automatically.</p><button class="btn btn-sm btn-red" id="b-new">+ New budget</button></div>
      <div class="ws-cards">${list.map((b) => { const s = bstats(b); return `<a class="ws-card" href="#finance?tab=budgets&id=${e(b.id)}"><div class="ws-card-top"><span class="ws-ico">📊</span><b>${e(b.data.name)}</b>${pill(COL("budgets"), b.status)}</div><p>${e(b.data.period || "")}</p>
        <div class="prog-row fin-row" style="grid-template-columns:1fr"><div class="track"><i style="width:${s.planned ? Math.min(100, (s.spent / s.planned) * 100) : 0}%;background:var(--green)"></i></div></div>
        <div class="ws-counts"><span>Planned <b>${money(s.planned)}</b></span><span>Spent <b>${money(s.spent)}</b></span>${s.revenue ? `<span>${s.gap > 0 ? "Gap" : "Surplus"} <b>${money(Math.abs(s.gap))}</b></span>` : ""}</div></a>`; }).join("") || '<div class="panel empty">No budgets yet.</div>'}</div>`;
    $("#b-new").onclick = () => {
      const name = prompt("Budget name (e.g. January 2027 tournament)");
      if (!name) return;
      const r = YBL.saveRecord({ collection: "budgets", status: "Draft", data: { name, period: "", feeRate: 10, notes: "", lines: [], revenue: [] } });
      location.hash = `#finance?tab=budgets&id=${r.id}`;
    };
  }

  function budgetEditor(b) {
    if (!b) { $("#fin").innerHTML = '<div class="panel empty">Budget not found. <a href="#finance?tab=budgets">All budgets</a></div>'; return; }
    const w = clone(b);
    w.data.lines = w.data.lines || []; w.data.revenue = w.data.revenue || [];
    let dirty = false;
    const draw = () => {
      const s = bstats(w);
      const cats = [...new Set(w.data.lines.map((l) => l.category || "Other"))];
      const allCats = [...new Set([...cats, "Personnel", "Benefits and payroll", "Youth programming", "Sports and recreation", "Administration", "Marketing and fundraising", "Fiscal sponsorship", "Contingency"])];
      $("#fin").innerHTML = `
        <div class="fin-pick"><a href="#finance?tab=budgets" class="ws-back">← Budgets</a><span class="muted">${dirty ? "Unsaved changes" : ""}</span></div>
        <section class="panel" style="margin-bottom:16px"><div class="grid fin-meta">
          <label class="field"><span>Budget name</span><input class="input" data-m="name" value="${e(w.data.name || "")}"></label>
          <label class="field"><span>Period</span><input class="input" data-m="period" value="${e(w.data.period || "")}"></label>
          <label class="field"><span>Status</span><select class="input" data-m="status">${COL("budgets").statuses.map((x) => `<option ${x === w.status ? "selected" : ""}>${e(x)}</option>`).join("")}</select></label>
          <label class="field"><span>Sponsorship fee %</span><input class="input" type="number" min="0" max="100" data-m="feeRate" value="${e(w.data.feeRate ?? 10)}"></label>
          <label class="field fin-notes"><span>Assumptions &amp; notes</span><textarea class="input" rows="2" data-m="notes">${e(w.data.notes || "")}</textarea></label></div></section>
        <div class="kpis"><div class="kpi" style="--k:var(--ink)"><small>Planned</small><b>${money(s.planned)}</b><span>${w.data.lines.length} lines</span></div><div class="kpi" style="--k:var(--red)"><small>Spent</small><b>${money(s.spent)}</b><span>${money(s.pending)} awaiting approval</span></div><div class="kpi" style="--k:var(--green)"><small>Remaining</small><b>${money(s.remaining)}</b><span>&nbsp;</span></div><div class="kpi" style="--k:#2c5aa0"><small>Revenue target</small><b>${money(s.revenue)}</b><span>${s.gap > 0 ? `${money(s.gap)} gap` : `${money(-s.gap)} surplus`} · net ${money(s.revenue * (1 - s.fee / 100))} after fee</span></div></div>
        <section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Expenses</h3><p>Actual = approved and paid expenses linked to each line</p></div>
          <div class="table-wrap"><table class="data fin-lines"><thead><tr><th>Category</th><th>Item</th><th class="num">Planned</th><th class="num">Actual</th><th class="num">Remaining</th><th></th></tr></thead><tbody>
          ${cats.map((cat) => { const ls = w.data.lines.filter((l) => (l.category || "Other") === cat); const cp = sum(ls, (l) => l.planned), ca = sum(ls, (l) => s.byLine[l.id] || 0); return ls.map((l) => { const i = w.data.lines.indexOf(l), a = s.byLine[l.id] || 0, rem = (Number(l.planned) || 0) - a; return `<tr data-i="${i}"><td><input class="input" list="fin-cats" data-l="category" value="${e(l.category || "")}"></td><td><input class="input" data-l="item" value="${e(l.item || "")}"></td><td class="num"><input class="input num" type="number" min="0" step="1" data-l="planned" value="${Number(l.planned) || 0}"></td><td class="num">${money(a)}</td><td class="num" style="color:${rem < 0 ? "var(--red)" : ""}">${money(rem)}</td><td><button class="icon-btn sm" data-rm-line="${i}" title="Remove line">✕</button></td></tr>`; }).join("") + `<tr class="sub"><td colspan="2">${e(cat)} subtotal</td><td class="num">${money(cp)}</td><td class="num">${money(ca)}</td><td class="num">${money(cp - ca)}</td><td></td></tr>`; }).join("")}
          </tbody><tfoot><tr><td colspan="2">Total</td><td class="num">${money(s.planned)}</td><td class="num">${money(s.spent)}</td><td class="num">${money(s.remaining)}</td><td></td></tr></tfoot></table></div>
          <datalist id="fin-cats">${allCats.map((c) => `<option>${e(c)}</option>`).join("")}</datalist>
          <button class="btn btn-sm" id="add-line" style="margin-top:10px">+ Add line</button></section>
        <section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Revenue targets</h3><p>Where the money is expected to come from</p></div>
          <div class="table-wrap"><table class="data fin-lines"><thead><tr><th>Source</th><th class="num">Amount</th><th></th></tr></thead><tbody>
          ${w.data.revenue.map((r, i) => `<tr data-r="${i}"><td><input class="input" data-rv="source" value="${e(r.source || "")}"></td><td class="num"><input class="input num" type="number" min="0" data-rv="amount" value="${Number(r.amount) || 0}"></td><td><button class="icon-btn sm" data-rm-rev="${i}" title="Remove">✕</button></td></tr>`).join("")}
          </tbody><tfoot><tr><td>Total revenue target</td><td class="num">${money(s.revenue)}</td><td></td></tr><tr><td>${s.gap > 0 ? "Funding gap (expenses − revenue)" : "Surplus"}</td><td class="num" style="color:${s.gap > 0 ? "var(--red)" : "var(--green-dark)"}">${money(Math.abs(s.gap))}</td><td></td></tr></tfoot></table></div>
          <button class="btn btn-sm" id="add-rev" style="margin-top:10px">+ Add revenue source</button></section>
        <div class="save-bar"><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-sm btn-quiet" id="b-dup">Duplicate</button><button class="btn btn-sm btn-quiet" id="b-csv">Export CSV</button><button class="btn btn-sm btn-quiet" id="b-del" style="color:var(--red)">Delete</button></div><button class="btn btn-red" id="b-save">Save budget</button></div>`;
      const mark = () => { dirty = true; const n = $(".fin-pick .muted"); if (n) n.textContent = "Unsaved changes"; };
      $$("[data-m]").forEach((el) => (el.oninput = () => { const k = el.dataset.m; if (k === "status") w.status = el.value; else w.data[k] = k === "feeRate" ? Number(el.value) || 0 : el.value; mark(); }));
      $$("[data-m=status]").forEach((el) => (el.onchange = el.oninput));
      $$("tr[data-i]").forEach((tr) => $$("[data-l]", tr).forEach((el) => {
        el.oninput = () => { const l = w.data.lines[+tr.dataset.i]; l[el.dataset.l] = el.dataset.l === "planned" ? Number(el.value) || 0 : el.value; mark(); };
        el.onchange = () => { if (el.dataset.l !== "item") { const y = scrollY; draw(); scrollTo(0, y); } };
      }));
      $$("tr[data-r]").forEach((tr) => $$("[data-rv]", tr).forEach((el) => {
        el.oninput = () => { const r = w.data.revenue[+tr.dataset.r]; r[el.dataset.rv] = el.dataset.rv === "amount" ? Number(el.value) || 0 : el.value; mark(); };
        el.onchange = () => { if (el.dataset.rv === "amount") { const y = scrollY; draw(); scrollTo(0, y); } };
      }));
      $$("[data-rm-line]").forEach((x) => (x.onclick = () => { const l = w.data.lines[+x.dataset.rmLine]; if (s.byLine[l.id] && !confirm("Expenses are linked to this line. Remove it anyway? They'll show as “not assigned”.")) return; w.data.lines.splice(+x.dataset.rmLine, 1); dirty = true; draw(); }));
      $$("[data-rm-rev]").forEach((x) => (x.onclick = () => { w.data.revenue.splice(+x.dataset.rmRev, 1); dirty = true; draw(); }));
      $("#add-line").onclick = () => { const last = w.data.lines[w.data.lines.length - 1]; w.data.lines.push({ id: "l" + Date.now().toString(36), category: last ? last.category : "", item: "", planned: 0 }); dirty = true; draw(); const ins = $$('[data-l="item"]'); if (ins.length) ins[ins.length - 1].focus(); };
      $("#add-rev").onclick = () => { w.data.revenue.push({ id: "r" + Date.now().toString(36), source: "", amount: 0 }); dirty = true; draw(); };
      $("#b-save").onclick = () => { if (!String(w.data.name || "").trim()) return toast("Give the budget a name."); dirty = false; YBL.saveRecord(clone(w)); toast("Budget saved"); };
      $("#b-dup").onclick = () => { const copy = clone(w); delete copy.id; delete copy.createdAt; copy.status = "Draft"; copy.data.name = `${w.data.name} (copy)`; const r = YBL.saveRecord(copy); toast("Duplicated"); location.hash = `#finance?tab=budgets&id=${r.id}`; };
      $("#b-del").onclick = () => { if (confirm(`Delete “${w.data.name}”? Linked expenses stay but lose their budget.`)) { YBL.deleteRecord(w.id); toast("Budget deleted"); location.hash = "#finance?tab=budgets"; } };
      $("#b-csv").onclick = () => csv(`ybl-budget-${slug(w.data.name)}-${today()}.csv`, ["Category", "Item", "Planned", "Actual", "Remaining"], [...w.data.lines.map((l) => [l.category, l.item, Number(l.planned) || 0, s.byLine[l.id] || 0, (Number(l.planned) || 0) - (s.byLine[l.id] || 0)]), ["", "Total", s.planned, s.spent, s.remaining], [], ["Revenue source", "", "Amount"], ...w.data.revenue.map((r) => [r.source, "", r.amount]), ["", "Total revenue target", s.revenue], ["", s.gap > 0 ? "Funding gap" : "Surplus", Math.abs(s.gap)]]);
    };
    draw();
    window.YBLAdmin.dirty = () => dirty; // admin.js asks before leaving and doesn't redraw over unsaved edits
  }

  /* ---------- expenses ---------- */
  const finFilter = { budget: "all", status: "all", q: "", type: "all" };
  function finExpenses() {
    const c = COL("expenses");
    const draw = () => {
      const q = finFilter.q.toLowerCase();
      const rows = expenses().filter((x) => (finFilter.budget === "all" || x.data.budget === finFilter.budget) && (finFilter.status === "all" || x.status === finFilter.status) && (!q || JSON.stringify(x.data).toLowerCase().includes(q)));
      const lineName = (x) => { const b = YBL.record(x.data.budget); const l = b && (b.data.lines || []).find((y) => y.id === x.data.line); return { b: b ? b.data.name : "", l: l ? `${l.category} · ${l.item}` : "" }; };
      $("#fin-list").innerHTML = rows.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Date</th><th>Description</th><th>Budget line</th><th class="num">Amount</th><th>Paid by</th><th>Status</th><th></th></tr></thead><tbody>
        ${rows.map((x) => { const n = lineName(x); return `<tr data-id="${e(x.id)}"><td>${e(YBL.pretty(x.data.date))}</td><td><b>${e(x.data.description || "")}</b>${x.data.vendor ? `<br><small class="muted">${e(x.data.vendor)}</small>` : ""}</td><td>${e(n.l) || '<span class="muted">—</span>'}${n.b ? `<br><small class="muted">${e(n.b)}</small>` : ""}</td><td class="num"><b>${money(x.data.amount)}</b></td><td>${e(x.data.paid_by || "")}</td><td>${pill(c, x.status)}</td><td>${x.data.receipt ? `<a href="${e(x.data.receipt)}" target="_blank" rel="noopener" title="Receipt">🧾</a>` : ""}</td></tr>`; }).join("")}</tbody></table></div>
        <div class="table-foot"><span>${rows.length} expenses</span><span>Total <b>${money(sum(rows, (x) => x.data.amount))}</b> · Approved/paid <b>${money(sum(rows.filter((x) => SPENT.includes(x.status)), (x) => x.data.amount))}</b> · Awaiting approval <b>${money(sum(rows.filter((x) => x.status === "Submitted"), (x) => x.data.amount))}</b></span></div>`
        : `<div class="panel empty">No expenses${expenses().length ? " match" : " yet. Record purchases and reimbursements here so budgets track actual spending"}.</div>`;
      $$("#fin-list tr[data-id]").forEach((tr) => (tr.onclick = (ev) => { if (!ev.target.closest("a")) expenseModal(YBL.record(tr.dataset.id)); }));
      return rows;
    };
    $("#fin").innerHTML = `<div class="toolbar">
      <div class="search"><input class="input" id="fx-q" placeholder="Search expenses…" value="${e(finFilter.q)}"></div>
      <select class="input" id="fx-b"><option value="all">All budgets</option>${budgets().map((b) => `<option value="${e(b.id)}" ${finFilter.budget === b.id ? "selected" : ""}>${e(b.data.name)}</option>`).join("")}</select>
      <select class="input" id="fx-s"><option value="all">All statuses</option>${c.statuses.map((s) => `<option ${finFilter.status === s ? "selected" : ""}>${e(s)}</option>`).join("")}</select>
      <button class="btn btn-sm btn-quiet" id="fx-csv">Export CSV</button><button class="btn btn-sm btn-red" id="fx-add">+ Expense</button></div><div id="fin-list"></div>`;
    let rows = draw();
    $("#fx-q").oninput = (ev) => { finFilter.q = ev.target.value; rows = draw(); };
    $("#fx-b").onchange = (ev) => { finFilter.budget = ev.target.value; rows = draw(); };
    $("#fx-s").onchange = (ev) => { finFilter.status = ev.target.value; rows = draw(); };
    $("#fx-add").onclick = () => expenseModal(null, finFilter.budget !== "all" ? finFilter.budget : pickBudget() && pickBudget().id);
    $("#fx-csv").onclick = () => csv(`ybl-expenses-${today()}.csv`, ["Date", "Description", "Vendor", "Budget", "Category", "Line", "Amount", "Paid by", "Status", "NSR reference", "Receipt", "Notes"], rows.map((x) => { const b = YBL.record(x.data.budget); const l = b && (b.data.lines || []).find((y) => y.id === x.data.line); return [x.data.date, x.data.description, x.data.vendor, b ? b.data.name : "", l ? l.category : "", l ? l.item : "", x.data.amount, x.data.paid_by, x.status, x.data.nsr_ref, x.data.receipt, x.data.notes]; }));
  }

  function expenseModal(rec, budgetId) {
    const c = COL("expenses");
    const isNew = !rec;
    rec = isNew ? { collection: "expenses", status: "Submitted", data: { date: today(), budget: budgetId || "", line: "" } } : clone(rec);
    const lineOpts = (bid, sel) => { const b = YBL.record(bid); return `<option value="">Not assigned</option>${((b && b.data.lines) || []).map((l) => `<option value="${e(l.id)}" ${l.id === sel ? "selected" : ""}>${e(l.category)} · ${e(l.item)}</option>`).join("")}`; };
    const m = openModal(isNew ? "Add expense" : "Expense", `<form id="ex-f" class="grid g2" novalidate>
      ${F().fields(c.fields.filter((f) => ["date", "description", "vendor", "amount", "paid_by"].includes(f.k)), rec.data)}
      <label class="field"><span>Budget</span><select class="input" id="ex-b"><option value="">No budget</option>${budgets().map((b) => `<option value="${e(b.id)}" ${b.id === rec.data.budget ? "selected" : ""}>${e(b.data.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Budget line</span><select class="input" id="ex-l">${lineOpts(rec.data.budget, rec.data.line)}</select></label>
      <label class="field"><span>Status</span><select class="input" id="ex-s">${c.statuses.map((s) => `<option ${s === rec.status ? "selected" : ""}>${e(s)}</option>`).join("")}</select></label>
      ${F().fields(c.fields.filter((f) => ["receipt", "nsr_ref", "notes"].includes(f.k)), rec.data)}
      <div class="span2 fe-foot" style="padding:0;border:0"><button class="btn btn-red" type="submit">${isNew ? "Add expense" : "Save"}</button>${isNew ? "" : '<button class="btn btn-quiet" type="button" id="ex-del" style="color:var(--red)">Delete</button>'}</div></form>`);
    const f = $("#ex-f", m.el);
    F().wire(f);
    $("#ex-b", m.el).onchange = (ev) => ($("#ex-l", m.el).innerHTML = lineOpts(ev.target.value, ""));
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const data = F().read(f, c.fields);
      const bad = F().validate(f, c.fields, data);
      if (bad) return toast("Please fill in the date, description and amount.");
      rec.data = { ...rec.data, ...data, budget: $("#ex-b", m.el).value, line: $("#ex-l", m.el).value };
      rec.status = $("#ex-s", m.el).value;
      YBL.saveRecord(rec); m.close(); toast(isNew ? "Expense added" : "Saved"); rerender();
    };
    if (!isNew) $("#ex-del", m.el).onclick = () => { if (confirm("Delete this expense?")) { YBL.deleteRecord(rec.id); m.close(); toast("Deleted"); rerender(); } };
  }

  /* ---------- income ---------- */
  function finIncome() {
    const c = COL("income");
    const fee = (pickBudget() && Number(pickBudget().data.feeRate)) || 10;
    const draw = () => {
      const q = finFilter.q.toLowerCase();
      const rows = income().filter((x) => (finFilter.type === "all" || x.data.type === finFilter.type) && (!q || JSON.stringify(x.data).toLowerCase().includes(q)));
      const rec = sum(rows.filter((x) => x.status === "Received"), (x) => x.data.amount);
      $("#fin-list").innerHTML = `<div class="kpis"><div class="kpi" style="--k:var(--green)"><small>Received</small><b>${money(rec)}</b><span>${money(rec * (1 - fee / 100))} after ${fee}% sponsorship fee</span></div><div class="kpi" style="--k:#c77700"><small>Pledged</small><b>${money(sum(rows.filter((x) => x.status === "Pledged"), (x) => x.data.amount))}</b><span>Not yet received</span></div><div class="kpi" style="--k:var(--ink)"><small>Gifts</small><b>${rows.length}</b><span>${new Set(rows.map((x) => (x.data.source || "").toLowerCase())).size} donors / sources</span></div></div>
        ${rows.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Date</th><th>Donor / source</th><th>Type</th><th>Campaign</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>
        ${rows.map((x) => { const cp = x.data.campaign && YBL.record(x.data.campaign); return `<tr data-id="${e(x.id)}"><td>${e(YBL.pretty(x.data.date))}</td><td><b>${e(x.data.source || "")}</b>${x.data.restricted ? `<br><small class="muted">Restricted: ${e(x.data.restricted)}</small>` : ""}</td><td>${e(x.data.type || "")}</td><td>${cp ? e(cp.data.name) : '<span class="muted">—</span>'}</td><td class="num"><b>${money(x.data.amount)}</b></td><td>${pill(c, x.status)}</td></tr>`; }).join("")}</tbody></table></div>`
        : `<div class="panel empty">No income recorded yet. Add donations, grants, sponsorships and fees as New Sun Rising reports them.</div>`}`;
      $$("#fin-list tr[data-id]").forEach((tr) => (tr.onclick = () => incomeModal(YBL.record(tr.dataset.id))));
      return rows;
    };
    $("#fin").innerHTML = `<div class="toolbar"><div class="search"><input class="input" id="fi-q" placeholder="Search income…" value="${e(finFilter.q)}"></div>
      <select class="input" id="fi-t"><option value="all">All types</option>${c.fields.find((f) => f.k === "type").options.map((o) => `<option ${finFilter.type === o ? "selected" : ""}>${e(o)}</option>`).join("")}</select>
      <button class="btn btn-sm btn-quiet" id="fi-csv">Export CSV</button><button class="btn btn-sm btn-quiet" id="fi-import">Update from New Sun Rising</button><button class="btn btn-sm btn-red" id="fi-add">+ Income</button></div><div id="fin-list"></div>`;
    let rows = draw();
    $("#fi-q").oninput = (ev) => { finFilter.q = ev.target.value; rows = draw(); };
    $("#fi-t").onchange = (ev) => { finFilter.type = ev.target.value; rows = draw(); };
    $("#fi-add").onclick = () => incomeModal(null);
    $("#fi-import").onclick = importDonations;
    $("#fi-csv").onclick = () => csv(`ybl-income-${today()}.csv`, ["Date", "Donor / source", "Type", "Campaign", "Amount", "Status", "Restricted to", "Notes"], rows.map((x) => { const cp = x.data.campaign && YBL.record(x.data.campaign); return [x.data.date, x.data.source, x.data.type, cp ? cp.data.name : "", x.data.amount, x.status, x.data.restricted, x.data.notes]; }));
  }

  // A received gift linked to a campaign counts toward its total (and the website progress bar)
  const giftEffect = (r) => (r && r.status === "Received" && r.data && r.data.campaign ? { c: r.data.campaign, amt: Number(r.data.amount) || 0 } : null);
  function syncCampaignTotals(prev, next) {
    const t = {};
    const add = (x, sign) => { if (!x) return; t[x.c] = t[x.c] || { amt: 0, n: 0 }; t[x.c].amt += sign * x.amt; t[x.c].n += sign; };
    add(giftEffect(prev), -1); add(giftEffect(next), 1);
    Object.entries(t).forEach(([id, d]) => {
      if (!d.amt && !d.n) return;
      const cp = YBL.record(id);
      if (!cp) return;
      cp.data.raised = Math.max(0, Math.round(((Number(cp.data.raised) || 0) + d.amt) * 100) / 100);
      cp.data.donors = Math.max(0, (Number(cp.data.donors) || 0) + d.n);
      YBL.saveRecord(cp); publishCampaign(cp);
    });
  }
  const liveCampaign = (date) => campaigns().find((x) => x.status !== "Ended" && (!x.data.start || !date || date >= x.data.start) && (!x.data.end || !date || date <= x.data.end)) || null;

  function incomeModal(rec) {
    const c = COL("income");
    const isNew = !rec;
    const before = rec ? clone(rec) : null;
    rec = isNew ? { collection: "income", status: "Received", data: { date: today(), type: "Donation", campaign: (liveCampaign(today()) || {}).id || "" } } : clone(rec);
    const m = openModal(isNew ? "Add income" : "Income", `<form id="in-f" class="grid g2" novalidate>
      ${F().fields(c.fields.filter((f) => f.k !== "notes"), rec.data)}
      <label class="field"><span>Campaign</span><select class="input" id="in-c"><option value="">None</option>${campaigns().map((x) => `<option value="${e(x.id)}" ${x.id === rec.data.campaign ? "selected" : ""}>${e(x.data.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Status</span><select class="input" id="in-s">${c.statuses.map((s) => `<option ${s === rec.status ? "selected" : ""}>${e(s)}</option>`).join("")}</select></label>
      ${F().fields(c.fields.filter((f) => f.k === "notes"), rec.data)}
      <p class="muted span2" style="font-size:.82rem;margin:0">Received gifts linked to a campaign are added to its total and the website progress bar automatically.</p>
      <div class="span2 fe-foot" style="padding:0;border:0"><button class="btn btn-red" type="submit">${isNew ? "Add income" : "Save"}</button>${isNew ? "" : '<button class="btn btn-quiet" type="button" id="in-del" style="color:var(--red)">Delete</button>'}</div></form>`);
    const f = $("#in-f", m.el);
    F().wire(f);
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const data = F().read(f, c.fields);
      if (F().validate(f, c.fields, data)) return toast("Please fill in the date, source and amount.");
      rec.data = { ...rec.data, ...data, campaign: $("#in-c", m.el).value };
      rec.status = $("#in-s", m.el).value;
      delete rec.data.unseen;
      const saved = YBL.saveRecord(rec);
      syncCampaignTotals(before, saved);
      m.close(); toast(isNew ? (giftEffect(saved) ? "Gift added · campaign total updated" : "Income added") : "Saved"); rerender();
    };
    if (!isNew) $("#in-del", m.el).onclick = () => { if (confirm("Delete this income record?" + (giftEffect(before) ? " It will also come off the campaign total." : ""))) { YBL.deleteRecord(rec.id); syncCampaignTotals(before, null); m.close(); toast("Deleted"); rerender(); } };
  }

  function parseCSVText(text) {
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cur); cur = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((x) => x.some((v) => String(v).trim()));
  }
  const giftKey = (d) => [d.date, Number(d.amount).toFixed(2), String(d.email || d.source || "").toLowerCase().trim()].join("|");
  /* ---- New Sun Rising (Vibrancy) budget report: Budget details + Ledger sections ----
   * Budgets → (budget) → Download report. Donations in the ledger become Income (net of NSR fees, deduped by the
   * ledger timestamp), withdrawals/payments become Paid expenses, the account summary is kept as the "nsr" record
   * (Finance overview), and every campaign the gifts belong to is re-totaled from its received income. */
  const isNSRReport = (rows) => rows.some((r) => /^ledger$/i.test(String(r[0]).trim())) && rows.some((r) => /^occurred at$/i.test(String(r[0]).trim()));
  const nsrDate = (v) => { const d = new Date(v); if (isNaN(d)) return ""; return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d); };
  const normName = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
  const nsrSnapshot = () => YBL.record("nsr-account");
  function nsrParse(rows) {
    const section = (title) => { const i = rows.findIndex((r) => String(r[0]).trim().toLowerCase() === title); return i; };
    const table = (start) => { if (start < 0) return []; const head = rows[start + 1].map((h) => String(h).trim().toLowerCase()); const out = []; for (let i = start + 2; i < rows.length; i++) { const r = rows[i]; if (r.length < 3) break; const o = {}; head.forEach((h, k) => (o[h] = String(r[k] == null ? "" : r[k]).trim())); out.push(o); } return out; };
    const num = (v) => Number(String(v || "").replace(/[^0-9.-]/g, "")) || 0;
    const b = table(section("budget details"))[0] || {};
    const ledger = table(section("ledger"));
    return {
      summary: { fund: b["fund title"] || "General Funds", budgetId: b["budget id"] || "", income: num(b.income), allocation: num(b["current allocation"]), withdrawn: num(b.withdrawn), pending: num(b.pending), available: num(b.available) },
      ledger: ledger.map((r) => ({ at: r["occurred at"], date: nsrDate(r["occurred at"]), type: (r["event type"] || "").toLowerCase(), amount: num(r["transaction amount"]), balance: num(r["balance amount"]), name: r["counterparty name"] || "", email: (r["counterparty email"] || "").toLowerCase(), title: r.title || "", desc: r.description || r.note || "", line: r["budget line"] || "" })).filter((x) => x.date && x.amount),
    };
  }
  function nsrImport(rows, m, fileName) {
    const { summary, ledger } = nsrParse(rows);
    const inc = income(), exps = expenses();
    const isGift = (x) => x.amount > 0 && /donation|deposit|grant|income|contribution/.test(x.type || "donation");
    const plan = ledger.map((x) => {
      const ref = "nsr:" + x.at;
      if (isGift(x)) {
        const byRef = inc.find((r) => r.data.ref === ref);
        // A gift typed in by hand before (same donor, within a day): update it to NSR's net amount instead of adding a copy
        const byHand = !byRef && inc.find((r) => !String(r.data.ref || "").startsWith("nsr:") && r.data.date && Math.abs(new Date(r.data.date) - new Date(x.date)) <= 864e5 && ((x.email && String(r.data.email || "").toLowerCase() === x.email) || (normName(r.data.source) && normName(r.data.source) === normName(x.name))));
        return { kind: "gift", x, ref, act: byRef ? "skip" : byHand ? "match" : "new", rec: byRef || byHand };
      }
      const byRef = exps.find((r) => r.data.nsr_ref === ref);
      return { kind: "spend", x, ref, act: byRef ? "skip" : "new", rec: byRef };
    });
    const n = (k, a) => plan.filter((p) => p.kind === k && p.act === a);
    const gNew = n("gift", "new"), gMatch = n("gift", "match"), sNew = n("spend", "new"), skipped = plan.filter((p) => p.act === "skip");
    const todo = gNew.length + gMatch.length + sNew.length;
    const label = { new: '<span class="ws-pill" style="--c:var(--green)">New</span>', match: '<span class="ws-pill" style="--c:#c77700">Update amount</span>', skip: '<span class="muted">Already in</span>' };
    $("#di-out", m.el).innerHTML = `
      <div class="nsr-sum"><b>New Sun Rising · ${e(summary.fund)}</b><span>Available <b>${money(summary.available)}</b></span><span>Pending <b>${money(summary.pending)}</b></span><span>Withdrawn <b>${money(summary.withdrawn)}</b></span><span>Received to date <b>${money(summary.income)}</b></span></div>
      <div class="kpis" style="margin:10px 0"><div class="kpi" style="--k:var(--green)"><small>New donations</small><b>${gNew.length}</b><span>${money(gNew.reduce((t, p) => t + p.x.amount, 0))} net</span></div><div class="kpi" style="--k:#c77700"><small>Hand-entered gifts to correct</small><b>${gMatch.length}</b><span>set to NSR's net amount</span></div><div class="kpi" style="--k:var(--red)"><small>New withdrawals</small><b>${sNew.length}</b><span>${money(sNew.reduce((t, p) => t + Math.abs(p.x.amount), 0))}</span></div><div class="kpi" style="--k:var(--ink)"><small>Already in Finance</small><b>${skipped.length}</b><span>skipped</span></div></div>
      <div class="table-wrap" style="max-height:280px"><table class="data"><thead><tr><th>Date</th><th>${"Donor / payee"}</th><th class="num">Amount</th><th></th></tr></thead><tbody>${plan.map((p) => `<tr><td>${e(p.x.date)}</td><td>${e(p.x.name || p.x.title)}${p.kind === "spend" ? `<br><small class="muted">${e(p.x.title || p.x.type)}</small>` : ""}${p.act === "match" ? `<br><small class="muted">was ${money(p.rec.data.amount)} (typed in)</small>` : ""}</td><td class="num" style="color:${p.kind === "gift" ? "var(--green-dark)" : "var(--red)"}">${p.kind === "gift" ? "" : "−"}${money(Math.abs(p.x.amount))}</td><td>${label[p.act]}</td></tr>`).join("")}</tbody></table></div>
      <p class="muted" style="font-size:.82rem;margin:8px 0 0">Amounts are what reached YBL's account after New Sun Rising's fees. Gifts made during a campaign count toward it, and its total on the website is recalculated from the gifts.</p>
      <div class="fe-foot" style="border:0;padding:0"><span class="muted" style="font-size:.85rem">${e(fileName || "")}</span><button class="btn btn-red" id="di-go">${todo ? `Update Finance (${todo} change${todo === 1 ? "" : "s"})` : "Save account balance"}</button></div>`;
    $("#di-go", m.el).onclick = () => {
      const touched = new Set();
      plan.forEach((p) => {
        if (p.act === "skip") return;
        if (p.kind === "gift") {
          const camp = (liveCampaign(p.x.date) || {}).id || "";
          if (p.act === "match") { const r = p.rec; if (r.data.campaign) touched.add(r.data.campaign); Object.assign(r.data, { amount: p.x.amount, ref: p.ref, email: r.data.email || p.x.email, notes: [r.data.notes, `NSR net (was ${money(r.data.amount)})`].filter(Boolean).join(" · ") }); r.status = "Received"; YBL.saveRecord(r); if (r.data.campaign) touched.add(r.data.campaign); return; }
          YBL.saveRecord({ collection: "income", status: "Received", source: "New Sun Rising", data: { date: p.x.date, source: p.x.name || "Donor", email: p.x.email, type: "Donation", amount: p.x.amount, campaign: camp, ref: p.ref, notes: "New Sun Rising · net after fees" } });
          if (camp) touched.add(camp);
        } else {
          YBL.saveRecord({ collection: "expenses", status: "Paid", source: "New Sun Rising", data: { date: p.x.date, description: p.x.title || p.x.desc || "New Sun Rising withdrawal", vendor: p.x.name, amount: Math.abs(p.x.amount), paid_by: "NSR (direct pay)", nsr_ref: p.ref, notes: p.x.desc } });
        }
      });
      // Campaign totals come straight from their received gifts, so nothing is counted twice
      touched.forEach((id) => { const cp = YBL.record(id); if (!cp) return; const gifts = income().filter((i) => i.data.campaign === id && i.status === "Received"); cp.data.raised = Math.round(gifts.reduce((t, i) => t + (Number(i.data.amount) || 0), 0) * 100) / 100; cp.data.donors = new Set(gifts.map((i) => (i.data.email || i.data.source || "").toLowerCase())).size; YBL.saveRecord(cp); publishCampaign(cp); });
      const last = ledger.reduce((a, x) => (x.at > a ? x.at : a), "");
      YBL.saveRecord({ id: "nsr-account", collection: "nsr", status: "", ...(nsrSnapshot() ? { createdAt: nsrSnapshot().createdAt } : {}), data: { ...summary, lastActivity: nsrDate(last), importedAt: YBL.localISO(), file: fileName || "" } });
      m.close(); toast(todo ? `Finance updated from New Sun Rising (${todo} change${todo === 1 ? "" : "s"})` : "Account balance saved"); rerender();
    };
  }

  function importDonations() {
    const m = openModal("Update from New Sun Rising", `<div class="grid" style="gap:12px">
      <p class="muted" style="margin:0;font-size:.9rem">Drop the <b>budget report</b> from New Sun Rising (Vibrancy → Budgets → your budget → <b>Download report</b>): donations, withdrawals and the account balance update together. Any other CSV with a <b>date</b>, an <b>amount</b> and a <b>donor</b> column works too. Nothing already in Finance is added twice.</p>
      <label class="dropzone" id="di-drop"><input type="file" accept=".csv,text/csv" class="sr-only" id="di-file"><b style="font-family:var(--display);font-size:1.1rem;text-transform:uppercase">Choose CSV file</b><br><span class="muted">or drop it here</span></label>
      <div id="di-out"></div></div>`, { wide: true });
    const handle = (file) => {
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        const rows = parseCSVText(String(rd.result));
        if (rows.length < 2) return ($("#di-out", m.el).innerHTML = '<div class="form-error">That file has no rows.</div>');
        if (isNSRReport(rows)) return nsrImport(rows, m, file.name);
        const head = rows[0].map((h) => String(h).toLowerCase().trim());
        const col = (re, not) => head.findIndex((h) => re.test(h) && !(not && not.test(h)));
        // Amount column: an "amount" header wins, then total/gross, then donation/gift (never a date, fee or id column)
        const amountIx = [col(/amount/, /fee|net|date|count/), col(/total|gross/, /fee|net|date|count/), col(/donation|gift/, /date|time|fee|net|id|type|count|method/)].find((i) => i >= 0);
        const ix = { date: col(/date|created|time|when/), amount: amountIx == null ? -1 : amountIx, first: col(/first/), last: col(/last/), name: col(/^name$|donor|full ?name|supporter|contact/), email: col(/e-?mail/), freq: col(/recurr|monthly|frequency|interval/), note: col(/comment|note|message|dedicat|memo/) };
        if (ix.amount < 0 || ix.date < 0) return ($("#di-out", m.el).innerHTML = `<div class="form-error">Couldn't find a date and an amount column. Columns found: ${e(rows[0].join(", "))}</div>`);
        const existing = new Set(income().map((x) => x.data.ref || giftKey(x.data)));
        const toISO = (v) => { const t = String(v || "").trim(); const ymd = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (ymd) return ymd.slice(1).join("-"); const mdy = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (mdy) return `${mdy[3].length === 2 ? "20" + mdy[3] : mdy[3]}-${mdy[1].padStart(2, "0")}-${mdy[2].padStart(2, "0")}`; const d = new Date(t); return isNaN(d) ? "" : YBL.localISO(d).slice(0, 10); };
        const gifts = rows.slice(1).map((r) => {
          const g = (i) => (i >= 0 ? String(r[i] || "").trim() : "");
          const name = g(ix.name) || [g(ix.first), g(ix.last)].filter(Boolean).join(" ");
          const d = { date: toISO(g(ix.date)), amount: Number(g(ix.amount).replace(/[^0-9.-]/g, "")) || 0, source: name || g(ix.email) || "Donor", email: g(ix.email), type: "Donation", notes: [g(ix.freq) && /yes|true|month/i.test(g(ix.freq)) ? "Monthly gift" : "", g(ix.note)].filter(Boolean).join(" · ") };
          d.ref = giftKey(d);
          return { d, dup: existing.has(d.ref), bad: !d.date || d.amount <= 0 };
        });
        const fresh = gifts.filter((x) => !x.dup && !x.bad);
        $("#di-out", m.el).innerHTML = `
          <div class="kpis" style="margin:4px 0 10px"><div class="kpi" style="--k:var(--green)"><small>New gifts</small><b>${fresh.length}</b><span>${money(fresh.reduce((t, x) => t + x.d.amount, 0))}</span></div><div class="kpi" style="--k:var(--ink)"><small>Already in Finance</small><b>${gifts.filter((x) => x.dup).length}</b><span>skipped</span></div><div class="kpi" style="--k:var(--red)"><small>Unreadable rows</small><b>${gifts.filter((x) => x.bad).length}</b><span>no date or amount</span></div></div>
          <div class="table-wrap" style="max-height:280px"><table class="data"><thead><tr><th>Date</th><th>Donor</th><th class="num">Amount</th><th></th></tr></thead><tbody>${gifts.map((x) => `<tr><td>${e(x.d.date || "?")}</td><td>${e(x.d.source)}${x.d.email ? `<br><small class="muted">${e(x.d.email)}</small>` : ""}</td><td class="num">${money(x.d.amount)}</td><td>${x.bad ? '<span class="muted">Skipped</span>' : x.dup ? '<span class="muted">Already added</span>' : '<b style="color:var(--green-dark)">New</b>'}</td></tr>`).join("")}</tbody></table></div>
          <label class="field" style="margin-top:10px"><span>Count these toward</span><select class="input" id="di-camp"><option value="auto">The campaign running on each gift's date</option>${campaigns().map((x) => `<option value="${e(x.id)}">${e(x.data.name)}</option>`).join("")}<option value="">No campaign</option></select></label>
          <div class="fe-foot" style="border:0;padding:0"><span class="muted" style="font-size:.85rem">Imported gifts are marked Received.</span><button class="btn btn-red" id="di-go" ${fresh.length ? "" : "disabled"}>Import ${fresh.length} gift${fresh.length === 1 ? "" : "s"}</button></div>`;
        const go = $("#di-go", m.el);
        if (go) go.onclick = () => {
          const pick = $("#di-camp", m.el).value;
          fresh.forEach((x) => {
            const camp = pick === "auto" ? (liveCampaign(x.d.date) || {}).id || "" : pick;
            const saved = YBL.saveRecord({ collection: "income", status: "Received", source: "CSV import", data: { ...x.d, campaign: camp } });
            syncCampaignTotals(null, saved);
          });
          m.close(); toast(`Imported ${fresh.length} gift${fresh.length === 1 ? "" : "s"}`); rerender();
        };
      };
      rd.readAsText(file);
    };
    $("#di-file", m.el).onchange = (ev) => handle(ev.target.files[0]);
    const dz = $("#di-drop", m.el);
    dz.ondragover = (ev) => { ev.preventDefault(); dz.classList.add("over"); };
    dz.ondragleave = () => dz.classList.remove("over");
    dz.ondrop = (ev) => { ev.preventDefault(); dz.classList.remove("over"); handle(ev.dataTransfer.files[0]); };
  }

  /* ---------- campaigns (Giving Tuesday) ---------- */
  // The public site reads site.campaign (site_content is public); only what's safe to show goes there.
  function publishCampaign(c) {
    const S = clone(YBL.site());
    if (c.data.show) S.campaign = { id: c.id, name: c.data.name || "", title: c.data.title || c.data.name, purpose: c.data.purpose || "", start: c.data.start || "", end: c.data.end || "", goals: c.data.goals || {}, raised: Number(c.data.raised) || 0, donors: Number(c.data.donors) || 0, link: c.data.link || (S.donate && S.donate.link) || "" };
    else if (S.campaign && S.campaign.id === c.id) delete S.campaign;
    YBL.saveSite(S);
  }

  function finCampaigns() {
    const c = COL("campaigns");
    const list = campaigns();
    $("#fin").innerHTML = `<div class="fin-pick"><p class="muted" style="margin:0">Track a fundraising push and, when it's ready, show a live progress bar on the home and donate pages. Gifts go through New Sun Rising; update the total here as they report it.</p><button class="btn btn-sm btn-red" id="c-new">+ New campaign</button></div>
      ${list.map((x) => { const linked = sum(income().filter((i) => i.data.campaign === x.id && i.status === "Received"), (i) => i.data.amount); const days = x.data.end ? Math.ceil((new Date(x.data.end + "T23:59") - new Date()) / 864e5) : null; return `<section class="panel camp-panel" data-c="${e(x.id)}">
        <div class="ph"><div><h3>${e(x.data.name)}</h3><p>${e(x.data.title || "")}</p></div>${pill(c, x.status)}</div>
        ${progressBar(x)}
        <div class="camp-stats"><div><b>${money(x.data.raised)}</b><small>raised</small></div><div><b>${Number(x.data.donors) || 0}</b><small>donors</small></div><div><b>${days == null ? "—" : days < 0 ? "Ended" : days}</b><small>${days != null && days >= 0 ? "days left" : x.data.end ? YBL.pretty(x.data.end) : "no end date"}</small></div></div>
        <div class="camp-quick"><div class="money-in"><span>$</span><input class="input" data-q="raised" type="number" min="0" value="${Number(x.data.raised) || 0}" aria-label="Raised so far"></div><input class="input" data-q="donors" type="number" min="0" value="${Number(x.data.donors) || 0}" aria-label="Donors"><button class="btn btn-sm" data-act="quick">Update total</button>${linked ? `<button class="btn btn-sm btn-quiet" data-act="fromincome">Use income records (${money(linked)})</button>` : ""}</div>
        <label class="fe-switch"><input type="checkbox" data-act="show" ${x.data.show ? "checked" : ""}><span><b>Show progress bar on the website</b><small class="muted">Home page and Donate page. Shows the headline, total raised, goal and days left.</small></span></label>
        <div class="camp-plan"><h4>Plan</h4>${(x.data.plan || []).map((t, i) => `<label class="camp-task ${t.done ? "done" : ""}"><input type="checkbox" data-task="${i}" ${t.done ? "checked" : ""}><span><b>${e(t.when || "")}</b> ${e(t.task || "")}</span></label>`).join("") || '<p class="muted">No plan items yet.</p>'}
          <div class="rd-note-add"><input class="input" data-q="when" placeholder="When (e.g. Dec 1)" style="max-width:140px"><input class="input" data-q="task" placeholder="Add a step"><button class="btn btn-sm" data-act="addtask">Add</button></div></div>
        <div class="camp-actions"><button class="btn btn-sm btn-quiet" data-act="edit">Edit details &amp; goals</button><button class="btn btn-sm btn-quiet" data-act="del" style="color:var(--red)">Delete</button></div>
      </section>`; }).join("") || '<div class="panel empty">No campaigns yet.</div>'}`;
    $("#c-new").onclick = () => campaignModal(null);
    $$(".camp-panel").forEach((el) => {
      const get = () => YBL.record(el.dataset.c);
      const save = (fn, msg) => { const r = get(); fn(r); YBL.saveRecord(r); publishCampaign(r); if (msg) toast(msg); finCampaigns(); };
      $$("[data-act]", el).forEach((b) => {
        const act = b.dataset.act;
        if (act === "show") b.onchange = () => save((r) => { r.data.show = b.checked; if (b.checked && r.status === "Planning") r.status = "Live"; }, b.checked ? "Progress bar is live on the website" : "Removed from the website");
        else b.onclick = () => {
          if (act === "quick") save((r) => { r.data.raised = Number($('[data-q="raised"]', el).value) || 0; r.data.donors = Number($('[data-q="donors"]', el).value) || 0; }, "Total updated");
          if (act === "fromincome") save((r) => { const inc = income().filter((i) => i.data.campaign === r.id && i.status === "Received"); r.data.raised = sum(inc, (i) => i.data.amount); r.data.donors = new Set(inc.map((i) => (i.data.source || "").toLowerCase())).size; }, "Total updated from income records");
          if (act === "addtask") { const t = $('[data-q="task"]', el).value.trim(); if (!t) return; save((r) => { r.data.plan = [...(r.data.plan || []), { id: "t" + Date.now().toString(36), when: $('[data-q="when"]', el).value.trim(), task: t, done: false }]; }); }
          if (act === "edit") campaignModal(get());
          if (act === "del" && confirm("Delete this campaign? Its progress bar is removed from the website.")) { const r = get(); r.data.show = false; publishCampaign(r); YBL.deleteRecord(r.id); toast("Deleted"); finCampaigns(); }
        };
      });
      $$("[data-task]", el).forEach((cb) => (cb.onchange = () => save((r) => { r.data.plan[+cb.dataset.task].done = cb.checked; })));
    });
  }

  function campaignModal(rec) {
    const isNew = !rec;
    rec = isNew ? { collection: "campaigns", status: "Planning", data: { name: "", title: "", purpose: "", start: today(), end: "", goals: { min: 0, primary: 0, stretch: 0 }, raised: 0, donors: 0, show: false, plan: [] } } : clone(rec);
    const d = rec.data, g = d.goals || {};
    const m = openModal(isNew ? "New campaign" : "Edit campaign", `<form id="cm-f" class="grid g2" novalidate>
      <label class="field"><span>Campaign name (internal)</span><input class="input" name="name" value="${e(d.name)}" required></label>
      <label class="field"><span>Status</span><select class="input" name="status">${COL("campaigns").statuses.map((s) => `<option ${s === rec.status ? "selected" : ""}>${e(s)}</option>`).join("")}</select></label>
      <label class="field span2"><span>Public headline</span><input class="input" name="title" value="${e(d.title)}" placeholder="Invest in the Next Generation of Leaders"></label>
      <label class="field span2"><span>What the money funds (shown on the website)</span><textarea class="input" name="purpose" rows="2">${e(d.purpose)}</textarea></label>
      <label class="field"><span>Starts</span><input class="input" type="date" name="start" value="${e(d.start || "")}"></label>
      <label class="field"><span>Ends</span><input class="input" type="date" name="end" value="${e(d.end || "")}"></label>
      <label class="field"><span>Minimum goal ($)</span><input class="input" type="number" min="0" name="min" value="${Number(g.min) || 0}"></label>
      <label class="field"><span>Primary goal ($)</span><input class="input" type="number" min="0" name="primary" value="${Number(g.primary) || 0}"></label>
      <label class="field"><span>Stretch goal ($)</span><input class="input" type="number" min="0" name="stretch" value="${Number(g.stretch) || 0}"></label>
      <label class="field"><span>Donate link</span><input class="input" type="url" name="link" value="${e(d.link || "")}" placeholder="Uses the site's donate link if empty"></label>
      <button class="btn btn-red span2" type="submit">${isNew ? "Create campaign" : "Save"}</button></form>`, { wide: false });
    $("#cm-f", m.el).onsubmit = (ev) => {
      ev.preventDefault();
      const f = ev.target;
      if (!f.name.value.trim()) return toast("Give the campaign a name.");
      Object.assign(rec.data, { name: f.name.value.trim(), title: f.title.value.trim(), purpose: f.purpose.value.trim(), start: f.start.value, end: f.end.value, link: f.link.value.trim(), goals: { min: Number(f.min.value) || 0, primary: Number(f.primary.value) || 0, stretch: Number(f.stretch.value) || 0 } });
      rec.status = f.status.value;
      const saved = YBL.saveRecord(rec);
      publishCampaign(saved);
      m.close(); toast("Campaign saved"); rerender();
    };
  }

  /* ---------- registration with admin.js ---------- */
  function newGifts() { return unseenGifts().length; }
  // Runs when the console opens: ends campaigns past their end date (and takes them off the website),
  // and makes sure the live campaign on the website carries its name (used in the headline).
  function maintainCampaigns() {
    const day = today();
    campaigns().forEach((c) => {
      if (c.data.end && day > c.data.end && (c.status !== "Ended" || c.data.show)) { c.status = "Ended"; c.data.show = false; YBL.saveRecord(c); publishCampaign(c); }
    });
    const live = YBL.site().campaign, rec = live && YBL.record(live.id);
    if (rec && live.name !== (rec.data.name || "")) publishCampaign(rec);
  }
  function newCount() { return YBL.collections().filter((c) => c.form && c.form.enabled).reduce((t, c) => t + YBL.records(c.id).filter((r) => r.status === "New").length, 0); }
  function searchItems(has) {
    return YBL.records().filter((r) => { const c = YBL.collection(r.collection); return c && has(YBL.recordTitle(r), ...Object.values(r.data).filter((v) => typeof v === "string")); }).slice(0, 6).map((r) => {
      const c = YBL.collection(r.collection);
      const fin = { budgets: "#finance?tab=budgets&id=" + r.id, expenses: "#finance?tab=expenses", income: "#finance?tab=income", campaigns: "#finance?tab=campaigns" }[c.id];
      return { t: YBL.recordTitle(r), sub: `${c.name} · ${r.status}`, run: () => { if (fin) location.hash = fin; else { location.hash = "#work/" + c.id; setTimeout(() => openRecord(c, YBL.record(r.id)), 60); } } };
    });
  }

  window.YBLAdminViews = {
    finance: ["Finance", finance, "Budgets, spending, income and campaigns"],
    work: ["Workspace", work, "Applications, stories, teams, tasks and more"],
  };

  /* =====================================================================
   * MY WORK + TASKS: assign to anyone, deadlines, alerts, emails
   * ===================================================================== */
  const myEmail = () => String((YBL.currentAccount() || {}).email || "").toLowerCase();
  const team = () => (YBL.team ? YBL.team() : []);
  const person = (em) => team().find((t) => t.email === String(em || "").toLowerCase());
  const pname = (em) => (em ? (person(em) || {}).name || String(em) : "Unassigned");
  const firstName = (em) => pname(em).replace(/\(.*?\)/g, " ").trim().split(/\s+/)[0] || "them";
  const AVC = ["#d71920", "#1a9a4b", "#2c5aa0", "#7a3fb0", "#c77700", "#0d0d0d"];
  function avatar(em, size = "") {
    const n = pname(em).replace(/\(.*?\)/g, " ").trim();
    const ini = n.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
    let h = 0; for (const ch of String(em || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const ph = (person(em) || {}).photo;
    return `<span class="avp ${size}${ph ? " has-photo" : ""}" style="--a:${em ? AVC[h % AVC.length] : "#b9b7b0"}" title="${e(pname(em))}">${ph ? `<img src="${e(ph)}" alt="" loading="lazy">` : e(em ? ini : "?")}</span>`;
  }

  /* ---------- profiles: photo, display name, title, phone ---------- */
  // Square-crops a picked photo to 400×400 (centered) so every avatar looks the same
  function squarePhoto(file, size = 400) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(img.width, img.height), c = document.createElement("canvas");
        c.width = c.height = size;
        c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2 * 0.6, s, s, 0, 0, size, size);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't read that photo."))), "image/jpeg", 0.86);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("That file isn't a photo we can read. Try a JPG or PNG.")); };
      img.src = url;
    });
  }
  const blobToDataURL = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
  function editProfile(email = myEmail(), onDone) {
    const p0 = person(email);
    if (!p0) return toast("Profiles load on the live site once you're on the staff list.");
    const self = email === myEmail();
    let photo = p0.photo || "", blob = null;
    const pv = () => `${photo ? `<img src="${e(photo)}" alt="">` : `<span>${e(pname(email).replace(/\(.*?\)/g, " ").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase())}</span>`}`;
    const p = panel(`
      <div class="drawer-head"><div class="grow"><small class="muted">Team profile</small><h3>${self ? "My profile" : e(pname(email))}</h3></div><button class="icon-btn" data-close aria-label="Close">×</button></div>
      <div class="rd-body">
        <div class="pf-photo"><div class="pf-av" id="pf-av" style="--a:#2c5aa0">${pv()}</div>
          <div class="pf-photo-actions"><label class="btn btn-sm">${photo ? "Change photo" : "Upload photo"}<input type="file" accept="image/*" class="sr-only" id="pf-file"></label>
            <button type="button" class="btn btn-sm btn-quiet ${photo ? "" : "hidden"}" id="pf-rm">Remove</button>
            <small class="muted">A clear headshot works best. We crop it to a square.</small></div></div>
        <form id="pf-form" class="grid g2" novalidate>
          <label class="field span2"><span>Display name <em>*</em></span><input class="input" name="name" required maxlength="80" value="${e(p0.name || "")}"><small class="hint">How your name shows to the team in tasks, emails and the console.</small></label>
          <label class="field span2"><span>Title / role</span><input class="input" name="title" maxlength="80" value="${e(p0.title || "")}" placeholder="e.g. Director of Programs & Community Engagement"></label>
          <label class="field"><span>Phone (team only)</span><input class="input" name="phone" type="tel" maxlength="30" value="${e(p0.phone || "")}" placeholder="(412) 555-0100"></label>
          <label class="field"><span>Sign-in email</span><input class="input" value="${e(email)}" disabled><small class="hint">Task emails go here.</small></label>
        </form>
        <p class="muted" style="font-size:.84rem;margin-top:14px">Only YBL staff can see profiles. ${self ? "Mo and the YBL account can also update your profile." : ""}</p>
      </div>
      <div class="rd-foot"><button class="btn btn-red" id="pf-save">Save profile</button></div>`, { onClose: onDone });
    const dr = p.el, av = $("#pf-av", dr);
    const paint = () => { av.innerHTML = pv(); av.classList.toggle("has-photo", !!photo); $("#pf-rm", dr).classList.toggle("hidden", !photo); $("#pf-file", dr).parentElement.firstChild.textContent = photo ? "Change photo" : "Upload photo"; };
    paint();
    $("#pf-file", dr).onchange = async (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      if (!f.type.startsWith("image/")) return toast("Choose a photo (JPG or PNG).");
      try { blob = await squarePhoto(f); photo = URL.createObjectURL(blob); paint(); } catch (x) { toast(x.message); }
    };
    $("#pf-rm", dr).onclick = () => { photo = ""; blob = null; paint(); };
    $("#pf-save", dr).onclick = async () => {
      const f = $("#pf-form", dr), name = f.name.value.trim();
      if (!name) { f.name.closest(".field").classList.add("invalid"); return toast("Add a display name."); }
      const btn = $("#pf-save", dr); btn.disabled = true; btn.textContent = "Saving…";
      try {
        let url = photo;
        if (blob) url = YBL.uploadFile ? await YBL.uploadFile(blob, "staff", "photo.jpg") : await blobToDataURL(blob);
        await YBL.updateStaffProfile(email, { name, title: f.title.value.trim(), phone: f.phone.value.trim(), photo: url === (p0.photo || "") ? undefined : url });
        toast(self ? "Your profile is updated ✓" : "Profile updated ✓");
        if (window.YBLAdmin && window.YBLAdmin.refreshWho) window.YBLAdmin.refreshWho();
        p.close();
      } catch (x) { btn.disabled = false; btn.textContent = "Save profile"; toast(x.message || String(x)); }
    };
  }
  const tasks = () => YBL.records("tasks");
  const isOpen = (t) => t.status !== "Done";
  const isMine = (t) => !!t.data.assignee && t.data.assignee === myEmail();
  const byMe = (t) => t.data.assigned_by === myEmail() && t.data.assignee && t.data.assignee !== myEmail();
  const daysTo = (d) => (d ? Math.round((new Date(d + "T12:00") - new Date(today() + "T12:00")) / 864e5) : null);
  const isLate = (t) => isOpen(t) && !!t.data.due && t.data.due < today();
  const PRI = { Urgent: "#d71920", High: "#c77700", Low: "#9a9893" };
  const PRANK = { Urgent: 0, High: 1, Normal: 2, Low: 3 };
  const urgency = (a, b) => (b.data.unseen && isMine(b) ? 1 : 0) - (a.data.unseen && isMine(a) ? 1 : 0) || (a.data.due || "9999").localeCompare(b.data.due || "9999") || (PRANK[a.data.priority] ?? 2) - (PRANK[b.data.priority] ?? 2);
  const unseenMine = () => tasks().filter((t) => isMine(t) && isOpen(t) && t.data.unseen);
  function dueChip(t) {
    const n = daysTo(t.data.due);
    if (n == null || !isOpen(t)) return "";
    const dt = new Date(t.data.due + "T12:00");
    const lbl = n < 0 ? `Overdue · ${dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : n === 0 ? "Due today" : n === 1 ? "Due tomorrow" : n < 7 ? `Due ${dt.toLocaleDateString("en-US", { weekday: "short" })}` : `Due ${dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    return `<span class="due-chip ${!isOpen(t) ? "" : n < 0 ? "late" : n <= 2 ? "soon" : ""}">${e(lbl)}</span>`;
  }
  function taskRow(t, mode) {
    const fresh = t.data.unseen && isMine(t) && isOpen(t);
    const who = mode === "mine" ? (t.data.assigned_by && t.data.assigned_by !== myEmail() ? `From ${e(firstName(t.data.assigned_by))}` : "Your task") : mode === "team" ? e(firstName(t.data.assignee)) : `${e(firstName(t.data.assignee))} · ${e(t.status)}`;
    return `<div class="tk-row ${fresh ? "is-new" : ""} ${isOpen(t) ? "" : "done"}" data-task="${e(t.id)}">
      <button type="button" class="tk-check" data-done="${e(t.id)}" title="${isOpen(t) ? "Mark done" : "Reopen"}" aria-label="${isOpen(t) ? "Mark done" : "Reopen"}">${isOpen(t) ? "" : "✓"}</button>
      <div class="tk-main"><b>${PRI[t.data.priority] ? `<i class="pri" style="--p:${PRI[t.data.priority]}" title="${e(t.data.priority)} priority"></i>` : ""}${e(t.data.title || "Untitled")}${fresh ? '<em class="tk-new">New</em>' : ""}</b>
        <small>${who}${mode === "mine" && ["In progress", "Waiting"].includes(t.status) ? ` · ${e(t.status)}` : ""}${dueChip(t)}</small></div>
      ${avatar(mode === "mine" ? t.data.assigned_by || myEmail() : t.data.assignee, "sm")}
    </div>`;
  }
  // Clicks on task rows anywhere (My Work, Today, team page)
  function wireTasks(root = document) {
    $$("[data-task]", root).forEach((el) => (el.onclick = (ev) => { if (ev.target.closest("[data-done], a")) return; const t = YBL.record(el.dataset.task); if (t) openRecord(YBL.collection("tasks"), t); }));
    $$("[data-done]", root).forEach((b) => (b.onclick = (ev) => {
      ev.stopPropagation();
      const t = YBL.record(b.dataset.done); if (!t) return;
      const next = clone(t); next.status = isOpen(t) ? "Done" : "To do";
      saveTask(clone(t), next);
      if (next.status === "Done") toast("Nice work ✓");
    }));
  }

  /* ---------- alerts (the bell) ---------- */
  const alerts = () => YBL.records("alerts").filter((a) => a.data.to === myEmail()).sort((a, b) => String(b.data.at || b.createdAt).localeCompare(String(a.data.at || a.createdAt)));
  const unreadAlerts = () => alerts().filter((a) => a.status === "Unread");
  // Saving an alert is all it takes: the database emails it (trigger → task-notify), no browser call needed
  function createAlert(to, kind, task, text, extra = {}) {
    YBL.saveRecord({ collection: "alerts", status: extra.read ? "Read" : "Unread", data: { to, from: myEmail(), task, kind, text, at: new Date().toISOString(), note: extra.note || "", email: extra.email !== false }, notes: [] });
  }
  function markAlertsRead(taskId) {
    unreadAlerts().filter((a) => !taskId || a.data.task === taskId).forEach((a) => { const x = clone(a); x.status = "Read"; YBL.saveRecord(x); });
    paintBell();
  }
  function ago(iso) {
    const s1 = (Date.now() - new Date(iso)) / 1000;
    if (!(s1 >= 0)) return "";
    if (s1 < 60) return "just now";
    if (s1 < 3600) return Math.floor(s1 / 60) + "m ago";
    if (s1 < 86400) return Math.floor(s1 / 3600) + "h ago";
    if (s1 < 7 * 86400) return Math.floor(s1 / 86400) + "d ago";
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  const KIND_ICON = { assigned: "📥", started: "▶️", waiting: "⏸️", done: "✅", reopened: "↩️", status: "🔀", progress: "📈", comment: "💬" };
  function paintBell() {
    const n = unreadAlerts().length, c = $("#bell-count"), b = $("#bell-btn");
    if (c) c.textContent = n > 9 ? "9+" : n ? String(n) : "";
    if (b) b.classList.toggle("has", !!n);
    const panelEl = $(".bell-panel"); if (panelEl) drawBell(panelEl);
  }
  function drawBell(el) {
    const list = alerts().slice(0, 30), canDesk = "Notification" in window && Notification.permission === "default";
    el.innerHTML = `<header><b>Notifications</b>${unreadAlerts().length ? '<button type="button" data-bell-all>Mark all read</button>' : ""}</header>
      <div class="bell-list">${list.map((a) => `<button type="button" class="bell-item ${a.status === "Unread" ? "unread" : ""}" data-alert="${e(a.id)}">${avatar(a.data.from, "sm")}<span><span class="bell-text">${KIND_ICON[a.data.kind] || "🔔"} ${e(a.data.text)}</span><small>${e(ago(a.data.at || a.createdAt))}</small></span></button>`).join("") || '<p class="bell-empty">You\'re all caught up. 🎉<br><small>Task assignments and updates from your team show up here.</small></p>'}</div>
      ${canDesk ? '<footer><button type="button" class="btn btn-sm btn-quiet" data-bell-desk>🔔 Turn on desktop alerts</button></footer>' : ""}`;
    $$("[data-alert]", el).forEach((b) => (b.onclick = () => {
      const a = YBL.record(b.dataset.alert); el.remove();
      if (a && a.status === "Unread") { const x = clone(a); x.status = "Read"; YBL.saveRecord(x); }
      const t = a && YBL.record(a.data.task);
      if (t) openTask(t); else toast("That task was deleted.");
      paintBell();
    }));
    const all = $("[data-bell-all]", el); if (all) all.onclick = () => markAlertsRead();
    const desk = $("[data-bell-desk]", el); if (desk) desk.onclick = async () => { const r = await Notification.requestPermission(); toast(r === "granted" ? "Desktop alerts are on ✓" : "Desktop alerts stay off."); drawBell(el); };
  }
  function mountBell() {
    const btn = $("#bell-btn"); if (!btn || btn._wired) return; btn._wired = true;
    btn.onclick = (ev) => {
      ev.stopPropagation();
      const open = $(".bell-panel"); if (open) { open.remove(); return; }
      const el = document.createElement("div"); el.className = "bell-panel"; el.onclick = (x) => x.stopPropagation();
      btn.parentElement.appendChild(el); drawBell(el);
      setTimeout(() => document.addEventListener("click", function off() { el.remove(); document.removeEventListener("click", off); }), 0);
    };
    window.addEventListener("ybl:change", paintBell);
    paintBell();
  }
  // New alerts arriving while the console is open: toast + desktop notification
  let knownAlerts = null;
  function checkAlerts() {
    const now = unreadAlerts();
    if (knownAlerts) now.filter((a) => !knownAlerts.has(a.id)).slice(0, 3).forEach((a) => {
      toast(`${KIND_ICON[a.data.kind] || "🔔"} ${a.data.text}`);
      if ("Notification" in window && Notification.permission === "granted") {
        try { const n = new Notification("YBL Workspace", { body: a.data.text, icon: "/assets/logo-ybl.png", tag: a.id }); n.onclick = () => { window.focus(); const t = YBL.record(a.data.task); if (t) openTask(t); n.close(); }; } catch (x) { /* not supported */ }
      }
    });
    knownAlerts = new Set(now.map((a) => a.id));
    paintBell();
  }

  /* ---------- task rules: who did what, alerts, emails ---------- */
  const alertText = (k, who, t, x) => ({ assigned: `${who} assigned you “${t}”`, started: `${who} started “${t}”`, waiting: `${who} is waiting on something for “${t}”`, done: `${who} completed “${t}”`, reopened: `${who} reopened “${t}”`, status: `${who} moved “${t}” to ${x}`, progress: `${who} updated “${t}” to ${x}% done`, comment: `${who} posted an update on “${t}”` })[k];
  // One save = one alert + one email per person. opts: { email: true|false, comment: "note" }
  async function saveTask(prev, next, opts = {}) {
    const me1 = myEmail(), d = next.data, stamp = new Date().toISOString(), who = firstName(me1) || me(), title = d.title || "a task";
    next.notes = next.notes || [];
    const log = (text) => next.notes.push({ text, by: who, byEmail: me1, at: stamp, auto: true });
    const reassigned = !!d.assignee && (!prev || prev.data.assignee !== d.assignee);
    if (reassigned) { d.assigned_by = me1; d.assigned_at = stamp; d.unseen = d.assignee !== me1; log(prev && prev.data.assignee ? `Reassigned to ${pname(d.assignee)}` : d.assignee === me1 ? "Added to their own list" : `Sent to ${pname(d.assignee)}`); }
    else if (!prev && !d.assigned_by) d.assigned_by = me1;
    if (!d.assignee) d.unseen = false;
    let kind = null;
    if (prev && prev.status !== next.status) {
      kind = prev.status === "Done" ? "reopened" : next.status === "Done" ? "done" : next.status === "Waiting" ? "waiting" : next.status === "In progress" && !prev.data.started_at ? "started" : "status";
      if (next.status === "Done") { d.done_at = stamp; d.unseen = false; d.progress = 100; }
      if (prev.status === "Done") { delete d.done_at; if (Number(d.progress) === 100) d.progress = 75; }
      if (next.status === "In progress" && !d.started_at) d.started_at = stamp;
      log({ started: "Started the task", done: "Marked it done ✓", waiting: "Is waiting on something", reopened: "Reopened the task", status: `Moved it to ${next.status}` }[kind]);
    }
    const p0 = Number((prev && prev.data.progress) || 0), p1 = Number(d.progress || 0);
    if (prev && p0 !== p1 && next.status !== "Done") { log(`Progress ${p1}%`); if (!kind) kind = "progress"; }
    if (prev && prev.data.due !== d.due && d.due) log(`Deadline set to ${YBL.pretty(d.due)}`);
    const note = String(opts.comment || "").trim();
    if (note) { next.notes.push({ text: note, by: who, byEmail: me1, at: stamp }); if (!kind) kind = "comment"; }
    YBL.saveRecord(next);

    // Who hears about it: the assignee and whoever assigned it (never the person who did it).
    // Every alert below is emailed automatically by the database.
    const others = [d.assignee, d.assigned_by].filter((em, k, a) => em && em !== me1 && a.indexOf(em) === k);
    const emailed = [];
    if (reassigned) {
      // the person it's for always gets the task by email (a copy if you sent it to yourself)
      createAlert(d.assignee, "assigned", next.id, alertText("assigned", who, title), { note, read: d.assignee === me1 });
      emailed.push(d.assignee);
    }
    if (kind) others.forEach((to) => {
      if (reassigned && to === d.assignee) return; // they just got the task itself
      const extra = [kind !== "progress" && p0 !== p1 && next.status !== "Done" ? `${p1}% done` : "", note ? `“${note.length > 80 ? note.slice(0, 80) + "…" : note}”` : ""].filter(Boolean).join(" · ");
      const mail = opts.email === true || !["progress", "status"].includes(kind);
      createAlert(to, kind, next.id, alertText(kind, who, title, kind === "progress" ? p1 : next.status) + (extra ? ` · ${extra}` : ""), { note, email: mail });
      if (mail) emailed.push(to);
    });
    if (emailed.length) toast(`✉ Email on its way to ${[...new Set(emailed.map((x) => (x === me1 ? "you" : firstName(x))))].join(" & ")}`);
  }

  /* ---------- the task view: one clear "send" for new tasks, one "update" card for existing ones ---------- */
  function openTask(rec0, preset = {}) {
    const c = YBL.collection("tasks"), isNew = !rec0, me1 = myEmail();
    if (!c) return;
    let rec = isNew ? { collection: "tasks", status: c.statuses[0], data: { priority: "Normal", type: "Task", ...preset }, notes: [] } : clone(YBL.record(rec0.id) || rec0);
    if (!isNew && rec.data.unseen && rec.data.assignee === me1) {
      const live = YBL.record(rec.id); if (live) { live.data.unseen = false; live.data.seen_at = new Date().toISOString(); YBL.saveRecord(live); rec = clone(live); }
    }
    if (!isNew) markAlertsRead(rec.id);
    const d = rec.data, fields = c.fields.filter((f) => !f.auto).map((f) => (f.k === "assignee" ? { ...f, req: 1, label: "Send to" } : f));
    const other = [d.assignee, d.assigned_by].filter((em, k, a) => em && em !== me1 && a.indexOf(em) === k);
    const otherTxt = other.map(firstName).join(" & ");
    const prog = Number(d.progress || 0);
    const timeline = [...(rec.notes || [])].reverse().map((n) => n.auto
      ? `<div class="tl-row auto"><i class="tl-dot"></i><span><b>${e(n.by || "")}</b> ${e(String(n.text).charAt(0).toLowerCase() + String(n.text).slice(1))}</span><small>${e(ago(n.at))}</small></div>`
      : `<div class="tl-row">${avatar(n.byEmail || "", "sm")}<div class="tl-msg"><div><b>${e(n.by || "")}</b><small>${e(ago(n.at))}</small></div><p>${e(n.text)}</p></div></div>`).join("");
    const seg = (name, opts, cur) => `<div class="tk-seg" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" class="${String(v) === String(cur) ? "on" : ""}" data-v="${e(v)}">${l}</button>`).join("")}</div>`;
    const p = panel(`
      <div class="drawer-head"><div class="grow"><small class="muted">✅ ${isNew ? "New task" : e(rec.status)}${!isNew && d.priority && d.priority !== "Normal" ? ` · <span style="color:${PRI[d.priority] || "inherit"}">${e(d.priority)} priority</span>` : ""}</small><h3>${isNew ? "Send a task" : e(d.title || "Task")}</h3></div><button class="icon-btn" data-close aria-label="Close">×</button></div>
      <div class="rd-body tk-body">
        ${isNew ? "" : `
        <div class="tk-callout">${avatar(d.assignee)}<div><b>${e(d.assignee ? pname(d.assignee) : "Unassigned")}</b><small>${d.assigned_by ? `Sent by ${e(pname(d.assigned_by))}${d.assigned_at ? ` · ${e(ago(d.assigned_at))}` : ""}` : ""}</small></div>${dueChip(rec)}</div>
        ${d.details ? `<div class="tk-details"><h4>Details</h4><p>${e(d.details)}</p></div>` : ""}${(d.files || []).length ? `<div class="tk-files"><h4>Attachments</h4>${F().fileList(d.files)}</div>` : ""}
        <section class="tk-update">
          <h4>Update this task</h4>
          <div class="tk-u-row"><span>Status</span>${seg("status", c.statuses.map((st) => [st, { "To do": "Not started", "In progress": "▶ In progress", Waiting: "⏸ Waiting", Done: "✓ Done" }[st] || e(st)]), rec.status)}</div>
          <div class="tk-u-row"><span>Progress</span>${seg("progress", [0, 25, 50, 75, 100].map((v) => [v, v + "%"]), [0, 25, 50, 75, 100].reduce((a, v) => (Math.abs(v - prog) < Math.abs(a - prog) ? v : a), 0))}</div>
          <textarea class="input" id="tk-note" rows="2" placeholder="Add a note (optional): what's done, what's next, what you need…"></textarea>
          ${other.length ? `<p class="tk-mailnote">✉ ${e(otherTxt)} gets this by email and in the console.</p>` : ""}
          <button type="button" class="btn btn-red tk-u-send" id="tk-u-send" disabled>${other.length ? `Send update to ${e(otherTxt)} ➤` : "Save update"}</button>
        </section>
        <div class="tk-updates"><h4>Activity</h4><div class="tl">${timeline || '<p class="muted" style="font-size:.88rem">No activity yet.</p>'}</div></div>
        <details class="tk-edit"><summary>Edit task, deadline, person or attachments</summary>`}
        <form id="r-form" class="grid g2 tk-form" novalidate>${F().fields(fields, d)}</form>
        <p class="tk-mailnote ${isNew ? "" : "hidden"}" id="tk-email-row">✉ <span id="tk-email-txt"></span></p>
        ${isNew ? "" : '<button class="btn btn-red" id="r-save" style="margin-top:12px"></button></details>'}
      </div>
      <div class="rd-foot">${isNew ? '<button class="btn btn-red tk-u-send" id="r-save"></button>' : '<span class="muted" style="font-size:.82rem">Changes to status and progress go through “Update this task”.</span><button class="btn btn-quiet" id="r-del" style="color:var(--red);margin-left:auto">Delete task</button>'}</div>`);
    const dr = p.el, form = $("#r-form", dr);
    F().wire(form);
    // The send button always says who it goes to
    const sync1 = () => {
      const to = form.assignee ? form.assignee.value : "", self = to === me1;
      const moved = isNew || (to && to !== (rec0 && rec0.data.assignee));
      $("#r-save", dr).innerHTML = isNew ? (!to ? "Send task ➤" : self ? "Send to myself ➤" : `Send to ${e(firstName(to))} ➤`) : moved && to ? (self ? "Save &amp; move to my list" : `Save &amp; send to ${e(firstName(to))} ➤`) : "Save changes";
      $("#tk-email-row", dr).classList.toggle("hidden", !(moved && to));
      $("#tk-email-txt", dr).textContent = self ? "You'll get a copy by email." : to ? `${firstName(to)} gets the task by email (with attachments) and in the console.` : "They'll get it by email and in the console.";
    };
    if (form.assignee) form.assignee.addEventListener("change", sync1);
    sync1();
    const live = () => clone(YBL.record(rec.id));
    $("#r-save", dr).onclick = async () => {
      const data = F().read(form, fields), bad = F().validate(form, fields, data);
      if (bad) { bad.scrollIntoView({ behavior: "smooth", block: "center" }); return toast(!data.assignee ? "Choose who to send it to." : "Please fix the highlighted fields."); }
      const btn = $("#r-save", dr); btn.disabled = true;
      try { await F().uploadPending(data, fields, (n) => (btn.textContent = `Uploading ${n}…`)); } catch (x) { btn.disabled = false; sync1(); return toast(x.message); }
      const prev = isNew ? null : live(), next = isNew ? rec : live();
      next.data = { ...next.data, ...data };
      const to = next.data.assignee;
      p.close();
      toast(isNew ? (to === me1 ? "✓ Added to your list" : `➤ Sent to ${firstName(to)}`) : "Saved");
      saveTask(prev, next);
    };
    if (isNew) return;
    // Update card: pick status / progress / note, then one button sends it
    const pr0 = [0, 25, 50, 75, 100].reduce((a, v) => (Math.abs(v - prog) < Math.abs(a - prog) ? v : a), 0);
    let st = rec.status, pr = pr0;
    const send = $("#tk-u-send", dr), noteEl = $("#tk-note", dr);
    const paint = () => {
      $$('[data-seg="status"] button', dr).forEach((b) => b.classList.toggle("on", b.dataset.v === st));
      $$('[data-seg="progress"] button', dr).forEach((b) => b.classList.toggle("on", +b.dataset.v === pr));
      send.disabled = st === rec.status && pr === pr0 && !noteEl.value.trim();
    };
    $$('[data-seg="status"] button', dr).forEach((b) => (b.onclick = () => { st = b.dataset.v; if (st === "Done") pr = 100; if (st === "To do") pr = 0; if (st === "In progress" && pr === 0) pr = 25; paint(); }));
    $$('[data-seg="progress"] button', dr).forEach((b) => (b.onclick = () => { pr = +b.dataset.v; if (pr === 100) st = "Done"; else if (pr > 0 && (st === "To do" || st === "Done")) st = "In progress"; else if (pr === 0 && st !== "Waiting") st = "To do"; paint(); }));
    noteEl.oninput = paint;
    noteEl.onkeydown = (ev) => { if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey) && !send.disabled) send.click(); };
    paint();
    send.onclick = () => {
      const prev = live(), next = live();
      next.status = st; if (pr !== pr0 || st !== rec.status) next.data.progress = pr;
      saveTask(prev, next, { comment: noteEl.value.trim(), email: true });
      toast(other.length ? `➤ Update sent to ${otherTxt}` : "Update saved");
      p.close(); setTimeout(() => openTask(YBL.record(rec.id)), 40);
    };
    armDelete($("#r-del", dr), () => { YBL.records("alerts").filter((a) => a.data.task === rec.id).forEach((a) => YBL.deleteRecord(a.id)); YBL.deleteRecord(rec.id); toast(`Deleted “${d.title}”`); p.close(); });
  }
  function others1(d, me1) {
    const o = [d.assignee, d.assigned_by].filter((em, k, a) => em && em !== me1 && a.indexOf(em) === k).map(firstName);
    return o.length ? `(${o.join(" & ")} will be notified)` : "";
  }

  function myWork() {
    const me1 = myEmail(), mine = tasks().filter((t) => isMine(t) && isOpen(t)).sort(urgency);
    const mineLate = mine.filter(isLate).length, soon = mine.filter((t) => { const n = daysTo(t.data.due); return n != null && n >= 0 && n <= 7; }).length;
    const waiting = tasks().filter((t) => byMe(t) && isOpen(t)).sort(urgency);
    const recentDone = tasks().filter((t) => byMe(t) && !isOpen(t) && t.data.done_at && (Date.now() - new Date(t.data.done_at)) < 7 * 864e5);
    const unseen = unseenMine();
    const p = person(me1) || {}, hr = new Date().getHours();
    const stat = (label, n, href, cls = "") => `<a class="mw-stat ${cls} ${n ? "" : "zero"}" href="${href}"><b>${n}</b><span>${label}</span></a>`;
    return `
      <section class="mw-hero">
        <div class="mw-me"><button type="button" class="mw-av-btn" id="mw-profile" title="Edit my profile">${avatar(me1, "lg")}<i>✎</i></button><div><span class="kicker">My work</span><h2>Good ${hr < 12 ? "morning" : hr < 17 ? "afternoon" : "evening"}, ${e(firstName(me1) === "Unassigned" ? me() : firstName(me1))}</h2><p>${e(p.title || "Young Born Leaders team")} · <a href="#" id="mw-profile-link">Edit profile</a></p></div></div>
        <div class="mw-actions"><button class="btn btn-red" id="mw-assign">+ Assign a task</button><button class="btn btn-ghost-light" id="mw-self">+ Add to my list</button></div>
      </section>
      ${unreadAlerts().length ? `<div class="mw-alert"><span>🔔</span><div><b>${unreadAlerts().length} update${unreadAlerts().length === 1 ? "" : "s"} for you</b><small>${unreadAlerts().slice(0, 2).map((a) => e(a.data.text)).join(" · ")}</small></div><button class="btn btn-sm" id="mw-bell">View</button></div>` : ""}
      <div class="mw-stats">
        ${stat("Assigned to me", mine.length, "#work/tasks?who=me")}
        ${stat("Overdue", mineLate, "#work/tasks?who=late", "late")}
        ${stat("Due in the next 7 days", soon, "#work/tasks?who=me")}
        ${stat("Waiting on teammates", waiting.length, "#work/tasks?who=byme")}
      </div>
      <div class="mw-grid">
        <section class="mw-card"><header><h3>Assigned to me</h3><a href="#work/tasks?who=me">All →</a></header>
          ${mine.slice(0, 8).map((t) => taskRow(t, "mine")).join("") || `<p class="mw-empty">Nothing on your plate right now. 🎉</p>`}</section>
        <section class="mw-card"><header><h3>I assigned</h3><a href="#work/tasks?who=byme">All →</a></header>
          ${[...waiting.slice(0, 7), ...recentDone.slice(0, 3)].map((t) => taskRow(t, "byme")).join("") || `<p class="mw-empty">Tasks you give teammates show up here, and you'll get an email when they're done.</p>`}</section>
      </div>
      <section class="mw-card mw-team"><header><h3>The team</h3><small class="muted">Open tasks · click someone to see their list</small></header>
        <div class="mw-people">${team().map((t) => {
          const list = tasks().filter((x) => x.data.assignee === t.email && isOpen(x)), late = list.filter(isLate).length;
          return `<div class="mw-person" data-who="${e(t.email)}">${avatar(t.email)}<div class="mw-pi"><b>${e(t.name)}${t.email === me1 ? ' <small class="muted">(you)</small>' : ""}</b><small>${e(t.title || (t.role === "owner" ? "Admin" : "Team"))}</small></div>
            <span class="mw-load"><b>${list.length}</b> open${late ? ` · <em>${late} late</em>` : ""}</span>${t.email === me1 ? "" : `<button class="btn btn-sm btn-quiet" data-assign-to="${e(t.email)}">Assign</button>`}</div>`;
        }).join("") || '<p class="mw-empty">Team list loads on the live site.</p>'}</div></section>`;
  }
  function wireMyWork() {
    const c = YBL.collection("tasks");
    if (!c) return;
    $("#mw-assign").onclick = () => openRecord(c, null);
    $("#mw-profile").onclick = () => editProfile();
    const mb = $("#mw-bell"); if (mb) mb.onclick = (ev) => { ev.stopPropagation(); window.scrollTo(0, 0); $("#bell-btn").click(); };
    $("#mw-profile-link").onclick = (ev) => { ev.preventDefault(); editProfile(); };
    $("#mw-self").onclick = () => openRecord(c, null, { assignee: myEmail() });
    $$("[data-assign-to]").forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); openRecord(c, null, { assignee: b.dataset.assignTo }); }));
    $$("[data-who]").forEach((el) => (el.onclick = () => (location.hash = "#work/tasks?who=" + encodeURIComponent(el.dataset.who))));
    wireTasks(view());
  }
  // Today page card (admin.js passes its card/empty helpers)
  function todayCard(card, empty) {
    if (!YBL.collection("tasks")) return "";
    const mine = tasks().filter((t) => isMine(t) && isOpen(t)).sort(urgency);
    return card("", "☑", "Your tasks", mine.length, mine.slice(0, 5).map((t) => taskRow(t, "mine")).join("") || empty("Nothing assigned to you."), `<a class="link-btn" href="#work">My work →</a>`);
  }
  function myAlerts() { return unreadAlerts().length; }
  // Older tasks stored a first name in "owner": match them to the staff list once
  function maintainTasks() {
    mountBell(); checkAlerts();
    window.addEventListener("ybl:live", checkAlerts);
    const old = Date.now() - 30 * 864e5;
    alerts().filter((a) => a.status === "Read" && new Date(a.data.at || a.createdAt) < old).forEach((a) => YBL.deleteRecord(a.id));
    if (!team().length) return;
    tasks().forEach((t) => {
      const o = String(t.data.owner || "").trim().toLowerCase();
      if (t.data.link && !(t.data.files || []).length) { const live = clone(t); live.data.files = [{ url: t.data.link, name: t.data.link.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40) }]; delete live.data.link; YBL.saveRecord(live); }
      if (!o || t.data.assignee) return;
      const hits = team().filter((m) => m.name.toLowerCase().replace(/[()]/g, " ").split(/\s+/).includes(o) || m.email.startsWith(o));
      if (!hits.length) return;
      const live = clone(t); live.data.assignee = hits[hits.length - 1].email; live.data.unseen = false;
      YBL.saveRecord(live);
    });
  }
  // Pull teammates' changes every minute while the console is open; pop an alert for new tasks
  let refreshing = null;
  function startRefresh() {
    if (refreshing) return;
    const tick = async () => {
      try { await YBL.refreshRecords(); } catch (x) { return; }
      checkAlerts();
    };
    refreshing = setInterval(tick, 60000);
    window.addEventListener("focus", tick);
  }

  window.YBLWorkspace = { newCount, newGifts, searchItems, openRecord, publishCampaign, maintainCampaigns, todayCard, wireTasks, myAlerts, maintainTasks, startRefresh, editProfile, avatar, openTask, saveTask };
})();
