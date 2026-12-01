/* Young Born Leaders — staff console: Team Calendar (#calendar, Today card, Team access).
 * Month / week / agenda views; my calendar, the whole team, or one person. YBL events (cal_events) with repeats,
 * guests + RSVP, reminders, visibility (team / busy / private), colors, video links; Google Calendar mirror (cal_ext,
 * via each person's secret iCal link); teammates' private + Google time shows as "Busy" (team_busy RPC).
 * Emails (invites with .ics, updates, cancellations, RSVP notices, reminders, daily agenda) are sent by the database +
 * Edge Function "calendar" (supabase/migrations/2026-12-09-calendar.sql). Preview build: stored in this browser only. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const DAY = 86400000;
  const PAL = ["#d71920", "#2c5aa0", "#1a9a4b", "#7a3fb0", "#c77700", "#0f8b8d", "#b5317a", "#5b6470"];
  const COLORS = [["", "Default"], ["#d71920", "Red"], ["#1a9a4b", "Green"], ["#2c5aa0", "Blue"], ["#7a3fb0", "Purple"], ["#c77700", "Orange"], ["#0f8b8d", "Teal"], ["#0d0d0d", "Black"]];
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const me = () => ((YBL.currentAccount() || {}).email || "").toLowerCase();
  const team = () => (YBL.team ? YBL.team() : []).map((t) => ({ ...t, email: t.email.toLowerCase() }));
  const nameOf = (em) => { const t = team().find((x) => x.email === em); return (t && t.name) || em; };
  const firstOf = (em) => String(nameOf(em)).split(/\s+/)[0];
  const personColor = (em) => { const i = team().findIndex((x) => x.email === em); return PAL[(i < 0 ? 7 : i) % PAL.length]; };
  const pad = (n) => String(n).padStart(2, "0");
  const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
  const fmtT = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "").replace(" ", "").toLowerCase();
  const fmtD = (d, o = { weekday: "short", month: "short", day: "numeric" }) => d.toLocaleDateString("en-US", o);
  const localInput = (d) => `${dkey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "c" + Date.now().toString(36) + Math.random().toString(36).slice(2));

  /* ---------------- data ---------------- */
  const db = () => (YBL.CLOUD && YBL.db ? YBL.db() : null);
  const LS = "ybl-cal-preview";
  const lget = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (x) { return {}; } };
  const lput = (d) => { try { localStorage.setItem(LS, JSON.stringify(d)); } catch (x) { /* private mode */ } };
  const ok = (r) => { if (r.error) throw new Error(/relation .*cal_|does not exist|team_busy/i.test(r.error.message) ? "NOT_READY" : r.error.message); return r.data; };
  const api = {
    async events() { const c = db(); if (!c) return (lget().events || []).filter((x) => !x.cancelled); return ok(await c.from("cal_events").select("*").eq("cancelled", false).limit(5000)); },
    async event(id) { const c = db(); if (!c) return (lget().events || []).find((x) => x.id === id) || null; return ok(await c.from("cal_events").select("*").eq("id", id).maybeSingle()); },
    async save(ev) {
      const c = db(); const row = { ...ev, updated_at: new Date().toISOString() };
      if (!c) { const d = lget(); d.events = d.events || []; const i = d.events.findIndex((x) => x.id === row.id); if (i >= 0) d.events[i] = row; else d.events.push({ owner: me(), created_at: row.updated_at, ...row }); lput(d); return row; }
      const { created_at, ...patch } = row;
      return ok(await c.from("cal_events").upsert(patch).select("*").single());
    },
    async rsvp(id, status) {
      const c = db();
      if (!c) { const d = lget(); const ev = (d.events || []).find((x) => x.id === id); if (ev) ev.attendees = ev.attendees.map((a) => (a.email === me() ? { ...a, status } : a)); lput(d); return ev; }
      return ok(await c.rpc("cal_rsvp", { p_id: id, p_status: status }));
    },
    async ext(from, to) { const c = db(); if (!c) return []; return ok(await c.from("cal_ext").select("*").gte("end_at", from.toISOString()).lte("start_at", to.toISOString()).limit(3000)); },
    async busy(from, to) { const c = db(); if (!c) return []; return ok(await c.rpc("team_busy", { p_from: from.toISOString(), p_to: to.toISOString() })); },
    async settings() {
      const def = { email: me(), ics_url: "", share_titles: false, notify_email: true, daily_agenda: false };
      const c = db(); if (!c) return { ...def, ...(lget().settings || {}) };
      const r = ok(await c.from("cal_settings").select("*").eq("email", me()).maybeSingle());
      return { ...def, ...(r || {}) };
    },
    async saveSettings(s) { const c = db(); if (!c) { const d = lget(); d.settings = s; lput(d); return; } ok(await c.from("cal_settings").upsert({ ...s, email: me(), updated_at: new Date().toISOString() })); },
    async syncNow() {
      const c = db(); if (!c) return { sync: { preview: "Preview build: no sync" } };
      const { data } = await c.auth.getSession();
      const cfg = window.YBL_CONFIG;
      const r = await fetch(`${cfg.supabaseUrl}/functions/v1/calendar`, { method: "POST", headers: { "content-type": "application/json", apikey: cfg.supabaseKey, Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ sync: me() }) });
      return r.json();
    },
  };

  /* ---------------- repeats (browser local time) ---------------- */
  function expand(ev, from, to) {
    const s0 = new Date(ev.start_at), dur = new Date(ev.end_at) - s0, r = ev.rrule, ex = new Set(ev.exdates || []), out = [];
    const add = (d) => { const k = dkey(d); const end = new Date(+d + dur); if (!ex.has(k) && end >= from && d <= to) out.push({ start: d, end, date: k }); };
    if (!r || !r.freq) { add(s0); return out; }
    const iv = Math.max(1, +r.interval || 1), until = r.until || "9999-12-31", max = +r.count || 0;
    let n = 0;
    for (let k = 0; k < 1500; k++) {
      const ds = [];
      if (r.freq === "daily") ds.push(new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() + k * iv, s0.getHours(), s0.getMinutes()));
      else if (r.freq === "weekly") (r.byday && r.byday.length ? r.byday : [s0.getDay()]).slice().sort().forEach((wd) => { const d = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() - s0.getDay() + wd + 7 * k * iv, s0.getHours(), s0.getMinutes()); if (dkey(d) >= dkey(s0)) ds.push(d); });
      else if (r.freq === "monthly") { const d = new Date(s0.getFullYear(), s0.getMonth() + k * iv, s0.getDate(), s0.getHours(), s0.getMinutes()); if (d.getDate() === s0.getDate()) ds.push(d); }
      else if (r.freq === "yearly") { const d = new Date(s0.getFullYear() + k * iv, s0.getMonth(), s0.getDate(), s0.getHours(), s0.getMinutes()); if (d.getDate() === s0.getDate()) ds.push(d); }
      else break;
      let stop = false;
      for (const d of ds) { if (dkey(d) > until || (max && n >= max)) { stop = true; break; } n++; if (d > to) { stop = true; break; } add(d); }
      if (stop) break;
    }
    return out;
  }
  const ruleText = (r) => {
    if (!r || !r.freq) return "";
    const iv = +r.interval || 1;
    const base = { daily: iv > 1 ? `Every ${iv} days` : "Daily", weekly: `${iv > 1 ? `Every ${iv} weeks` : "Weekly"}${r.byday && r.byday.length ? " on " + r.byday.map((d) => WD[d]).join(", ") : ""}`, monthly: iv > 1 ? `Every ${iv} months` : "Monthly", yearly: "Yearly" }[r.freq];
    return base + (r.until ? `, until ${fmtD(new Date(r.until + "T12:00"), { month: "short", day: "numeric", year: "numeric" })}` : r.count ? `, ${r.count} times` : "");
  };

  /* ---------------- view state ---------------- */
  const S = { cursor: startOfDay(new Date()), mode: "month", scope: "me", program: true, hidden: new Set() };
  try { const saved = JSON.parse(localStorage.getItem("ybl-admin-cal") || "{}"); if (saved.mode) S.mode = saved.mode; if (saved.scope) S.scope = saved.scope; if (saved.program === false) S.program = false; } catch (x) { /* ignore */ }
  const remember = () => { try { localStorage.setItem("ybl-admin-cal", JSON.stringify({ mode: S.mode, scope: S.scope, program: S.program })); } catch (x) { /* ignore */ } };
  let cache = { events: [], ext: [], busy: [], settings: null, at: 0, range: "" };

  function range() {
    if (S.mode === "week") { const s = addDays(startOfDay(S.cursor), -S.cursor.getDay()); return [s, addDays(s, 7)]; }
    if (S.mode === "agenda") { const s = startOfDay(S.cursor); return [s, addDays(s, 45)]; }
    const first = new Date(S.cursor.getFullYear(), S.cursor.getMonth(), 1);
    const s = addDays(first, -first.getDay());
    return [s, addDays(s, 42)];
  }
  async function load(force) {
    const [from, to] = range();
    const rk = `${dkey(from)}|${dkey(to)}`;
    if (!force && cache.range === rk && Date.now() - cache.at < 30000) return cache;
    const [events, ext, busy, settings] = await Promise.all([api.events(), api.ext(from, to).catch(() => []), api.busy(from, to).catch(() => []), cache.settings && !force ? cache.settings : api.settings()]);
    cache = { events, ext, busy, settings, at: Date.now(), range: rk };
    return cache;
  }
  const invited = (ev, em) => (ev.attendees || []).find((a) => a.email === em);
  const pendingInvites = () => cache.events.filter((ev) => { const a = invited(ev, me()); return a && (a.status || "needs") === "needs" && ev.owner !== me() && ((ev.rrule && ev.rrule.freq) || new Date(ev.end_at) > new Date()); });

  // Everything to draw in the current range, as simple items
  function items(scope = S.scope) {
    const [from, to] = range(), m = me(), out = [];
    const forPerson = (em) => (ev) => ev.owner === em || !!invited(ev, em);
    const pick = scope === "me" ? forPerson(m) : scope === "team" ? () => true : forPerson(scope);
    for (const ev of cache.events) {
      if (!pick(ev)) continue;
      const mine = ev.owner === m || !!invited(ev, m);
      const busyOnly = ev.visibility === "busy" && !mine;
      if (scope === "team" && S.hidden.has(ev.owner)) continue;
      const my = invited(ev, m);
      const color = ev.color || personColor(ev.owner);
      for (const o of expand(ev, from, to)) out.push({ kind: "ybl", ev, id: ev.id, date: o.date, start: o.start, end: o.end, allDay: ev.all_day, title: busyOnly ? `${firstOf(ev.owner)}: Busy` : ev.title || "(no title)", color, owner: ev.owner, declined: my && my.status === "declined", tentative: my && my.status === "tentative", needs: my && (my.status || "needs") === "needs" && ev.owner !== m, recurring: !!(ev.rrule && ev.rrule.freq), busyOnly });
    }
    if (scope === "me" || scope === m) for (const x of cache.ext) out.push({ kind: "google", start: new Date(x.start_at), end: new Date(x.end_at), allDay: x.all_day, title: x.title || "Busy", color: "#5b6470", owner: m, x });
    if (scope !== "me" && scope !== m) for (const b of cache.busy) {
      if (scope !== "team" && b.email !== scope) continue;
      if (scope === "team" && S.hidden.has(b.email)) continue;
      const fake = { start_at: b.start_at, end_at: b.end_at, rrule: b.rrule, exdates: b.exdates };
      for (const o of expand(fake, from, to)) out.push({ kind: "busy", start: o.start, end: o.end, allDay: b.all_day, title: `${firstOf(b.email)}: ${b.title || "Busy"}`, color: personColor(b.email), owner: b.email });
    }
    if (S.program && (scope === "me" || scope === "team")) for (const x of (YBL.events ? YBL.events() : [])) {
      const st = new Date(x.date); if (isNaN(st)) continue;
      const en = new Date(+st + 2 * 3600000);
      if (en >= from && st <= to) out.push({ kind: "program", start: st, end: en, allDay: false, title: x.title, color: "#1a9a4b", x });
    }
    return out.sort((a, b) => (b.allDay - a.allDay) || (a.start - b.start));
  }
  const onDay = (list, d) => { const s = startOfDay(d), e2 = addDays(s, 1); return list.filter((i) => i.start < e2 && (i.end > s || +i.start === +s)); };

  /* ---------------- main view ---------------- */
  async function view(params) {
    const el = $("#view");
    try { const saved = JSON.parse(localStorage.getItem("ybl-admin-cal") || "{}"); S.scope = saved.scope || "me"; S.mode = saved.mode || "month"; } catch (x) { S.scope = "me"; }
    if (params && params.get("who")) S.scope = params.get("who");
    el.innerHTML = `<div class="cal" data-no-live><div class="panel empty">Loading calendar…</div></div>`;
    await mount($(".cal", el), { full: true });
    const id = params && params.get("event");
    if (id) {
      const r = params.get("rsvp");
      if (r) { try { await api.rsvp(id, r); toast(`RSVP sent: ${({ accepted: "Yes", tentative: "Maybe", declined: "No" })[r] || r}`); await load(true); draw($(".cal", el), { full: true }); } catch (x) { toast("Couldn't RSVP: " + x.message); } }
      const ev = cache.events.find((x) => x.id === id) || (await api.event(id).catch(() => null));
      if (ev) detail(ev, null, () => draw($(".cal", el), { full: true }));
      history.replaceState(null, "", "#calendar");
    }
  }

  async function mount(el, opts = {}) {
    if (opts.scope) S.scope = opts.scope;
    try { await load(true); } catch (x) {
      el.innerHTML = x.message === "NOT_READY" ? `<div class="panel empty"><h3>One database step left</h3><p>Run <b>supabase/migrations/2026-12-09-calendar.sql</b> and deploy the <b>calendar</b> Edge Function.</p></div>` : `<div class="panel empty"><h3>Couldn't load the calendar</h3><p class="muted">${e(x.message)}</p></div>`;
      return;
    }
    draw(el, opts);
    badge();
    live(() => { if (document.body.contains(el)) load(true).then(() => { draw(el, opts); badge(); }); });
  }

  function badge() {
    const n = pendingInvites().length;
    $$('[data-badge="calendar"], [data-badge="hub"]').forEach((b) => (b.textContent = n || "")); // invitations waiting for an answer
  }

  let liveOn = false, liveCbs = [];
  function live(cb) {
    liveCbs = liveCbs.filter((f) => f !== cb).slice(-3); liveCbs.push(cb);
    const c = db(); if (!c || liveOn) return;
    liveOn = true;
    let t = null;
    c.channel("cal-live").on("postgres_changes", { event: "*", schema: "public", table: "cal_events" }, (p) => {
      const ev = p.new || {};
      if (p.eventType === "INSERT" && invited(ev, me()) && ev.owner !== me()) toast(`📅 ${firstOf(ev.owner)} invited you: ${ev.title}`);
      clearTimeout(t); t = setTimeout(() => liveCbs.forEach((f) => f()), 600);
    }).subscribe();
  }

  function draw(el, opts = {}) {
    const full = !!opts.full, compact = !!opts.compact;
    const [from] = range();
    const list = items();
    const tm = team();
    const scopeLabel = S.scope === "me" ? "My calendar" : S.scope === "team" ? "Whole team" : nameOf(S.scope);
    const title = S.mode === "week" ? `${fmtD(from, { month: "short", day: "numeric" })} – ${fmtD(addDays(from, 6), { month: "short", day: "numeric", year: "numeric" })}` : S.mode === "agenda" ? `From ${fmtD(S.cursor, { month: "long", day: "numeric" })}` : S.cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const inv = pendingInvites();
    el.innerHTML = `
      ${inv.length && !compact ? `<div class="cal-invites"><b>📨 ${inv.length} invitation${inv.length > 1 ? "s" : ""}</b>${inv.slice(0, 4).map((ev) => `<span class="cal-inv"><a href="#" data-open="${e(ev.id)}">${e(ev.title || "Event")}</a><small>${e(firstOf(ev.owner))} · ${e(fmtD(new Date(ev.start_at)))}</small><button class="btn btn-sm btn-green" data-rsvp="accepted" data-id="${e(ev.id)}">Yes</button><button class="btn btn-sm btn-quiet" data-rsvp="tentative" data-id="${e(ev.id)}">Maybe</button><button class="btn btn-sm btn-quiet" data-rsvp="declined" data-id="${e(ev.id)}">No</button></span>`).join("")}</div>` : ""}
      <div class="cal-bar">
        <div class="cal-nav"><button class="btn btn-sm btn-quiet" data-nav="today">Today</button><button class="icon-btn" data-nav="-1" aria-label="Previous">‹</button><button class="icon-btn" data-nav="1" aria-label="Next">›</button><h3>${e(title)}</h3></div>
        <div class="cal-tools">
          ${compact || opts.team ? "" : `<select class="input cal-scope" aria-label="Whose calendar"><option value="me" ${S.scope === "me" ? "selected" : ""}>My calendar</option><option value="team" ${S.scope === "team" ? "selected" : ""}>Whole team</option>${tm.filter((t) => t.email !== me()).map((t) => `<option value="${e(t.email)}" ${S.scope === t.email ? "selected" : ""}>${e(t.name)}</option>`).join("")}</select>`}
          <div class="seg-tabs cal-modes">${[["month", "Month"], ["week", "Week"], ["agenda", "Agenda"]].map(([k, l]) => `<a href="#" data-mode="${k}" class="${S.mode === k ? "on" : ""}">${l}</a>`).join("")}</div>
          ${compact || opts.team ? `<a class="btn btn-sm btn-quiet" href="#calendar">Open calendar →</a>` : `<button class="btn btn-sm btn-quiet" id="cal-set" title="Google Calendar, emails">⚙ Settings</button>`}
          <button class="btn btn-sm btn-red" id="cal-new">+ New event</button>
        </div>
      </div>
      ${S.scope === "team" && !compact ? `<div class="cal-people">${tm.map((t) => `<button type="button" class="cal-person ${S.hidden.has(t.email) ? "off" : ""}" data-person="${e(t.email)}" style="--c:${personColor(t.email)}"><i></i>${e(String(t.name).split(" ")[0])}</button>`).join("")}<label class="cal-prog"><input type="checkbox" id="cal-prog" ${S.program ? "checked" : ""}> Program events</label></div>` : ""}
      <div class="cal-body ${compact ? "compact" : ""}">${S.mode === "week" ? weekHTML(list, from) : S.mode === "agenda" ? agendaHTML(list) : monthHTML(list, from, compact)}</div>
      ${full ? `<p class="muted cal-foot">${e(scopeLabel)} · ${cache.settings && cache.settings.ics_url ? `Google Calendar connected${cache.settings.last_sync ? ` (synced ${e(new Date(cache.settings.last_sync).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }))})` : ""}` : `<a href="#" id="cal-connect">Connect your Google Calendar</a> so the team sees when you're busy`} · Gray = Google · Green = YBL program events</p>` : ""}`;
    const redraw = () => draw(el, opts);
    const reload = async () => { await load(true); draw(el, opts); badge(); };
    $$("[data-nav]", el).forEach((b) => (b.onclick = async () => {
      const n = b.dataset.nav;
      if (n === "today") S.cursor = startOfDay(new Date());
      else if (S.mode === "month") S.cursor = new Date(S.cursor.getFullYear(), S.cursor.getMonth() + +n, 1);
      else S.cursor = addDays(S.cursor, (S.mode === "week" ? 7 : 30) * +n);
      await load(); redraw();
    }));
    $$("[data-mode]", el).forEach((a) => (a.onclick = async (ev) => { ev.preventDefault(); S.mode = a.dataset.mode; remember(); await load(); redraw(); }));
    if ($(".cal-scope", el)) $(".cal-scope", el).onchange = async (ev) => { S.scope = ev.target.value; remember(); await load(true); redraw(); };
    $$("[data-person]", el).forEach((b) => (b.onclick = () => { const p = b.dataset.person; S.hidden.has(p) ? S.hidden.delete(p) : S.hidden.add(p); redraw(); }));
    if ($("#cal-prog", el)) $("#cal-prog", el).onchange = (ev) => { S.program = ev.target.checked; remember(); redraw(); };
    $("#cal-new", el).onclick = () => editor(null, defaultStart(), reload);
    if ($("#cal-set", el)) $("#cal-set", el).onclick = () => settings(reload);
    if ($("#cal-connect", el)) $("#cal-connect", el).onclick = (ev) => { ev.preventDefault(); settings(reload); };
    $$("[data-rsvp]", el).forEach((b) => (b.onclick = async () => { b.disabled = true; try { await api.rsvp(b.dataset.id, b.dataset.rsvp); toast("RSVP sent"); await reload(); } catch (x) { toast(x.message); b.disabled = false; } }));
    $$("[data-open]", el).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); const x = cache.events.find((y) => y.id === a.dataset.open); if (x) detail(x, null, reload); }));
    $$("[data-day]", el).forEach((c) => (c.onclick = (ev) => {
      if (ev.target.closest("[data-item]") || ev.target.closest("[data-more]")) return;
      const d = new Date(c.dataset.day + "T09:00");
      if (c.dataset.hour) d.setHours(+c.dataset.hour, 0);
      editor(null, d, reload);
    }));
    $$("[data-more]", el).forEach((b) => (b.onclick = () => dayList(new Date(b.dataset.more + "T00:00"), list, reload)));
    $$("[data-item]", el).forEach((c) => (c.onclick = () => { const it = list[+c.dataset.item]; if (it) openItem(it, reload); }));
  }
  const defaultStart = () => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); if (S.cursor.getMonth() !== d.getMonth() || S.cursor.getFullYear() !== d.getFullYear()) { const c = new Date(S.cursor); c.setHours(9, 0, 0, 0); return c; } return d; };

  function chip(it, idx, timeFirst = true) {
    const cls = ["cal-chip", it.kind, it.declined ? "declined" : "", it.tentative ? "tentative" : "", it.needs ? "needs" : "", it.allDay ? "allday" : ""].join(" ");
    return `<button type="button" class="${cls}" data-item="${idx}" style="--c:${it.color}" title="${e(it.title)}">${!it.allDay && timeFirst ? `<span class="t">${e(fmtT(it.start))}</span>` : ""}<span class="n">${it.recurring ? "↻ " : ""}${e(it.title)}</span></button>`;
  }
  function monthHTML(list, from, compact) {
    const today = dkey(new Date()), month = S.cursor.getMonth();
    const maxShow = compact ? 2 : 3;
    let h = `<div class="cal-month"><div class="cal-wd">${WD.map((d) => `<span>${d}</span>`).join("")}</div><div class="cal-grid">`;
    for (let i = 0; i < 42; i++) {
      const d = addDays(from, i), k = dkey(d);
      const day = onDay(list, d);
      h += `<div class="cal-cell ${d.getMonth() !== month ? "other" : ""} ${k === today ? "today" : ""} ${d.getDay() === 0 || d.getDay() === 6 ? "wkend" : ""}" data-day="${k}"><span class="cal-num">${d.getDate()}</span>
        ${day.slice(0, maxShow).map((it) => chip(it, list.indexOf(it))).join("")}${day.length > maxShow ? `<button type="button" class="cal-more" data-more="${k}">+${day.length - maxShow} more</button>` : ""}</div>`;
    }
    return h + "</div></div>";
  }
  function weekHTML(list, from) {
    const H0 = 6, H1 = 23, PX = 44, today = dkey(new Date());
    const days = [...Array(7)].map((_, i) => addDays(from, i));
    let h = `<div class="cal-week"><div class="cw-head"><span></span>${days.map((d) => `<span class="${dkey(d) === today ? "today" : ""}">${WD[d.getDay()]} <b>${d.getDate()}</b></span>`).join("")}</div>
      <div class="cw-allday"><span>All day</span>${days.map((d) => `<div data-day="${dkey(d)}">${onDay(list, d).filter((i) => i.allDay).map((it) => chip(it, list.indexOf(it), false)).join("")}</div>`).join("")}</div>
      <div class="cw-grid" style="height:${(H1 - H0) * PX}px"><div class="cw-hours">${[...Array(H1 - H0)].map((_, i) => `<span style="top:${i * PX}px">${fmtT(new Date(2000, 0, 1, H0 + i))}</span>`).join("")}</div>`;
    days.forEach((d) => {
      const evs = onDay(list, d).filter((i) => !i.allDay);
      // side-by-side columns for overlaps
      const cols = []; evs.forEach((it) => { let c = cols.findIndex((col) => col[col.length - 1].end <= it.start); if (c < 0) { cols.push([it]); c = cols.length - 1; } else cols[c].push(it); it._col = c; });
      h += `<div class="cw-day ${dkey(d) === today ? "today" : ""}">${[...Array(H1 - H0)].map((_, i) => `<div class="cw-slot" data-day="${dkey(d)}" data-hour="${H0 + i}" style="top:${i * PX}px;height:${PX}px"></div>`).join("")}
        ${evs.map((it) => { const s = Math.max(H0, it.start.getHours() + it.start.getMinutes() / 60 + (startOfDay(it.start) < startOfDay(d) ? -24 : 0)); const en = Math.min(H1, (it.end - startOfDay(d)) / 3600000); const w = 100 / cols.length; return `<button type="button" class="cw-ev cal-chip ${it.kind} ${it.declined ? "declined" : ""} ${it.needs ? "needs" : ""}" data-item="${list.indexOf(it)}" style="--c:${it.color};top:${(s - H0) * PX}px;height:${Math.max(20, (en - s) * PX - 2)}px;left:${it._col * w}%;width:${w}%"><span class="t">${e(fmtT(it.start))}</span><span class="n">${e(it.title)}</span></button>`; }).join("")}
        ${dkey(d) === today ? `<i class="cw-now" style="top:${(new Date().getHours() + new Date().getMinutes() / 60 - H0) * PX}px"></i>` : ""}</div>`;
    });
    return h + "</div></div>";
  }
  function agendaHTML(list) {
    const groups = {};
    list.forEach((it, i) => { const k = dkey(it.start < S.cursor ? S.cursor : it.start); (groups[k] = groups[k] || []).push(i); });
    const keys = Object.keys(groups).sort();
    return `<div class="cal-agenda">${keys.map((k) => { const d = new Date(k + "T00:00"); return `<div class="ca-day"><div class="ca-date ${k === dkey(new Date()) ? "today" : ""}"><b>${d.getDate()}</b><span>${WD[d.getDay()]}, ${fmtD(d, { month: "short" })}</span></div><div class="ca-list">${groups[k].map((i) => { const it = list[i]; return `<button type="button" class="ca-item ${it.kind} ${it.declined ? "declined" : ""}" data-item="${i}" style="--c:${it.color}"><span class="ca-time">${it.allDay ? "All day" : `${e(fmtT(it.start))} – ${e(fmtT(it.end))}`}</span><b>${it.recurring ? "↻ " : ""}${e(it.title)}</b>${it.ev && it.ev.location ? `<small>📍 ${e(it.ev.location)}</small>` : ""}${it.needs ? '<em class="cal-need">Needs your RSVP</em>' : ""}</button>`; }).join("")}</div></div>`; }).join("") || '<p class="muted" style="padding:20px">Nothing scheduled in the next 45 days.</p>'}</div>`;
  }

  function dayList(d, list, reload) {
    const day = onDay(list, d);
    const m = openModal(fmtD(d, { weekday: "long", month: "long", day: "numeric" }), `<div class="cal-m">${day.map((it) => `<button type="button" class="ca-item ${it.kind}" data-i="${list.indexOf(it)}" style="--c:${it.color}"><span class="ca-time">${it.allDay ? "All day" : `${e(fmtT(it.start))} – ${e(fmtT(it.end))}`}</span><b>${e(it.title)}</b></button>`).join("")}<button class="btn btn-sm btn-red" id="dl-new" style="margin-top:10px">+ New event this day</button></div>`);
    $$("[data-i]", m.el).forEach((b) => (b.onclick = () => { m.close(); openItem(list[+b.dataset.i], reload); }));
    $("#dl-new", m.el).onclick = () => { m.close(); const s = new Date(d); s.setHours(9, 0, 0, 0); editor(null, s, reload); };
  }
  function openItem(it, reload) {
    if (it.kind === "ybl" && !it.busyOnly) return detail(it.ev, it, reload);
    const when = it.allDay ? `${fmtD(it.start, { weekday: "long", month: "long", day: "numeric" })} · All day` : `${fmtD(it.start, { weekday: "long", month: "long", day: "numeric" })} · ${fmtT(it.start)} – ${fmtT(it.end)}`;
    const what = it.kind === "program" ? `<p>YBL program event${it.x && it.x.place ? ` at ${e(it.x.place)}` : ""}. Edit it in <a href="#programs?tab=events">Programs &amp; Events</a>.</p>` : it.kind === "google" ? "<p>From your Google Calendar (read-only here). Change it in Google Calendar; it updates here within 15 minutes.</p>" : "<p>Shown as busy. Only they can see the details.</p>";
    openModal(it.title, `<div class="cal-m"><p class="cal-when">${e(when)}</p>${what}${it.owner && it.kind !== "program" && it.owner !== me() ? `<button class="btn btn-sm btn-red" id="it-meet">Invite ${e(firstOf(it.owner))} to something else</button>` : ""}</div>`);
    const b = $("#it-meet"); if (b) b.onclick = () => { $(".modal-bg") && $(".modal-bg").remove(); editor(null, defaultStart(), reload, { attendees: [it.owner] }); };
  }

  /* ---------------- event detail ---------------- */
  function detail(ev, it, reload) {
    const m0 = me(), isOwner = ev.owner === m0, my = invited(ev, m0);
    const st = it ? it.start : new Date(ev.start_at), en = it ? it.end : new Date(ev.end_at);
    const when = ev.all_day ? `${fmtD(st, { weekday: "long", month: "long", day: "numeric" })}${(en - st) > DAY ? ` – ${fmtD(new Date(+en - DAY), { month: "long", day: "numeric" })}` : ""} · All day` : `${fmtD(st, { weekday: "long", month: "long", day: "numeric" })} · ${fmtT(st)} – ${fmtT(en)}`;
    const S2 = { accepted: ["✓", "Going", "#1a9a4b"], tentative: ["?", "Maybe", "#c77700"], declined: ["✕", "Not going", "#8a8a8a"], needs: ["…", "No reply yet", "#8a8a8a"] };
    const m = openModal(ev.title || "(no title)", `<div class="cal-m cal-detail" style="--c:${ev.color || personColor(ev.owner)}">
      <p class="cal-when">${e(when)}${ev.rrule && ev.rrule.freq ? `<br><small>↻ ${e(ruleText(ev.rrule))}</small>` : ""}</p>
      ${ev.location ? `<p>📍 <a href="https://maps.google.com/?q=${encodeURIComponent(ev.location)}" target="_blank" rel="noopener">${e(ev.location)}</a></p>` : ""}
      ${ev.link ? `<p><a class="btn btn-sm btn-green" href="${e(ev.link)}" target="_blank" rel="noopener">🎥 Join video call</a></p>` : ""}
      ${ev.description ? `<div class="cal-notes">${e(ev.description).replace(/\n/g, "<br>")}</div>` : ""}
      <div class="cal-guests"><h4>Guests</h4><div class="cal-g"><span class="cal-dot" style="--c:${personColor(ev.owner)}">${e(firstOf(ev.owner)[0] || "?")}</span><b>${e(nameOf(ev.owner))}</b><small>Organizer</small></div>
        ${(ev.attendees || []).map((a) => { const s = S2[a.status || "needs"] || S2.needs; return `<div class="cal-g"><span class="cal-dot" style="--c:${personColor(a.email)}">${e(firstOf(a.email)[0] || "?")}</span><b>${e(nameOf(a.email))}</b><small style="color:${s[2]}">${s[0]} ${s[1]}</small></div>`; }).join("") || '<p class="muted" style="margin:0">Just the organizer.</p>'}</div>
      ${my ? `<div class="cal-rsvp"><span>Going?</span>${[["accepted", "Yes"], ["tentative", "Maybe"], ["declined", "No"]].map(([k, l]) => `<button class="btn btn-sm ${my.status === k ? (k === "accepted" ? "btn-green" : "btn-red") : "btn-quiet"}" data-r="${k}">${l}</button>`).join("")}</div>` : ""}
      <p class="muted cal-meta">${ev.visibility === "private" ? "🔒 Private" : ev.visibility === "busy" ? "Teammates see “Busy”" : "Visible to the team"} · ${(ev.reminders || []).length ? `Reminder ${ev.reminders.map(remText).join(", ")}` : "No reminder"}${ev.notify ? " · Guests get emails" : ""}</p>
      <div class="cal-actions">
        ${isOwner ? `<button class="btn btn-sm btn-red" id="d-edit">Edit</button><button class="btn btn-sm btn-quiet" id="d-dup">Duplicate</button>${ev.rrule && ev.rrule.freq && it ? `<button class="btn btn-sm btn-quiet" id="d-skip">Skip ${e(fmtD(st, { month: "short", day: "numeric" }))}</button>` : ""}<button class="btn btn-sm btn-quiet mk-del" id="d-del">${ev.rrule && ev.rrule.freq ? "Delete series" : "Delete"}</button>` : ""}
        <a class="btn btn-sm btn-quiet" href="${gcal(ev)}" target="_blank" rel="noopener">Add to Google</a><button class="btn btn-sm btn-quiet" id="d-ics">Download .ics</button>
      </div></div>`);
    const done = async (msg) => { m.close(); if (msg) toast(msg); await reload(); };
    $$("[data-r]", m.el).forEach((b) => (b.onclick = async () => { try { await api.rsvp(ev.id, b.dataset.r); done(`RSVP sent: ${b.textContent}`); } catch (x) { toast(x.message); } }));
    if ($("#d-edit", m.el)) $("#d-edit", m.el).onclick = () => { m.close(); editor(ev, null, reload); };
    if ($("#d-dup", m.el)) $("#d-dup", m.el).onclick = () => { m.close(); editor({ ...ev, id: null, title: (ev.title || "") + " (copy)" }, null, reload); };
    if ($("#d-skip", m.el)) $("#d-skip", m.el).onclick = async () => { try { await api.save({ id: ev.id, exdates: [...new Set([...(ev.exdates || []), dkey(st)])], seq: (ev.seq || 0) + 1 }); done("Skipped that date. Guests are notified."); } catch (x) { toast(x.message); } };
    if ($("#d-del", m.el)) {
      let armed = false;
      $("#d-del", m.el).onclick = async () => {
        if (!armed) { armed = true; $("#d-del", m.el).textContent = (ev.attendees || []).length ? "Click again: cancel & email guests" : "Click again to delete"; $("#d-del", m.el).classList.add("arm"); return; }
        try { await api.save({ id: ev.id, cancelled: true, seq: (ev.seq || 0) + 1 }); done((ev.attendees || []).length ? "Canceled. Guests get a cancellation." : "Deleted"); } catch (x) { toast(x.message); }
      };
    }
    $("#d-ics", m.el).onclick = () => YBL.download(`${(ev.title || "event").replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}.ics`, icsFile([ev]));
  }
  const remText = (mn) => (mn === 0 ? "at start" : mn < 60 ? `${mn} min before` : mn < 1440 ? `${mn / 60} hr before` : mn < 10080 ? `${mn / 1440} day before` : "1 week before");
  const gcalStamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const gcal = (ev) => { const s = new Date(ev.start_at), en = new Date(ev.end_at); const dates = ev.all_day ? `${dkey(s).replace(/-/g, "")}/${dkey(en).replace(/-/g, "")}` : `${gcalStamp(s)}/${gcalStamp(en)}`; return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(ev.title || "YBL event")}&dates=${dates}&details=${encodeURIComponent([ev.description, ev.link].filter(Boolean).join("\n\n"))}&location=${encodeURIComponent(ev.location || "")}`; };
  function icsFile(list) {
    const t = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
    const W = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Young Born Leaders//YBL Calendar//EN"];
    list.forEach((ev) => {
      const s = new Date(ev.start_at), en = new Date(ev.end_at), r = ev.rrule;
      L.push("BEGIN:VEVENT", `UID:${ev.id}@ybleaders.org`, `DTSTAMP:${gcalStamp(new Date())}`, ev.all_day ? `DTSTART;VALUE=DATE:${dkey(s).replace(/-/g, "")}` : `DTSTART:${gcalStamp(s)}`, ev.all_day ? `DTEND;VALUE=DATE:${dkey(en).replace(/-/g, "")}` : `DTEND:${gcalStamp(en)}`, `SUMMARY:${t(ev.title)}`);
      if (ev.location) L.push(`LOCATION:${t(ev.location)}`);
      if (ev.description || ev.link) L.push(`DESCRIPTION:${t([ev.description, ev.link].filter(Boolean).join("\n\n"))}`);
      if (r && r.freq) L.push(`RRULE:FREQ=${r.freq.toUpperCase()};INTERVAL=${+r.interval || 1}${r.freq === "weekly" && r.byday && r.byday.length ? ";BYDAY=" + r.byday.map((d) => W[d]).join(",") : ""}${r.until ? ";UNTIL=" + r.until.replace(/-/g, "") + "T235959Z" : r.count ? ";COUNT=" + r.count : ""}`);
      L.push("END:VEVENT");
    });
    L.push("END:VCALENDAR");
    return L.join("\r\n");
  }

  /* ---------------- editor ---------------- */
  function editor(ev, start, reload, preset = {}) {
    const isNew = !ev || !ev.id;
    const s0 = ev ? new Date(ev.start_at) : start || defaultStart();
    const e0 = ev ? new Date(ev.end_at) : new Date(+s0 + 3600000);
    const w = ev ? JSON.parse(JSON.stringify(ev)) : { title: preset.title || "", description: preset.description || "", location: "", link: preset.link || "", all_day: false, rrule: null, exdates: [], attendees: (preset.attendees || []).map((x) => ({ email: x, status: "needs" })), visibility: "team", color: preset.color || "", reminders: [15], notify: true };
    w.reminders = w.reminders || [];
    const r = w.rrule || {};
    const tm = team().filter((t) => t.email !== me());
    const repeatVal = !r.freq ? "none" : r.freq === "weekly" && (r.byday || []).join() === "1,2,3,4,5" && (+r.interval || 1) === 1 ? "weekdays" : r.freq;
    const m = openModal(isNew ? "New event" : "Edit event", `<form class="cal-m cal-form" id="ce" novalidate>
      <input class="input cal-title" name="title" value="${e(w.title)}" placeholder="Add a title" maxlength="140" autofocus>
      <div class="cal-row"><label class="check"><input type="checkbox" name="all_day" ${w.all_day ? "checked" : ""}><span>All day</span></label></div>
      <div class="cal-when-grid">
        <label class="field"><span>Starts</span><input class="input" name="start" type="${w.all_day ? "date" : "datetime-local"}" value="${w.all_day ? dkey(s0) : localInput(s0)}"></label>
        <label class="field"><span>Ends</span><input class="input" name="end" type="${w.all_day ? "date" : "datetime-local"}" value="${w.all_day ? dkey(new Date(+e0 - DAY)) : localInput(e0)}"></label>
      </div>
      <div class="cal-when-grid">
        <label class="field"><span>Repeat</span><select class="input" name="repeat">${[["none", "Does not repeat"], ["daily", "Every day"], ["weekdays", "Every weekday (Mon–Fri)"], ["weekly", "Weekly on…"], ["monthly", "Monthly (same date)"], ["yearly", "Yearly"]].map(([v, l]) => `<option value="${v}" ${repeatVal === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <div class="field cal-rep-more"><span>Every</span><div class="cal-inline"><input class="input" name="interval" type="number" min="1" max="12" value="${+r.interval || 1}" style="width:70px"><small class="muted" id="iv-unit"></small></div></div>
      </div>
      <div class="cal-days" id="ce-days">${WD.map((d, i) => `<button type="button" data-wd="${i}" class="${(r.byday || [s0.getDay()]).includes(i) ? "on" : ""}">${d[0]}</button>`).join("")}</div>
      <div class="cal-when-grid" id="ce-ends"><label class="field"><span>Ends</span><select class="input" name="ends"><option value="never" ${!r.until && !r.count ? "selected" : ""}>Never</option><option value="until" ${r.until ? "selected" : ""}>On a date</option><option value="count" ${r.count ? "selected" : ""}>After a number of times</option></select></label>
        <label class="field" id="ce-until"><span>Last date</span><input class="input" type="date" name="until" value="${e(r.until || "")}"></label><label class="field" id="ce-count"><span>Times</span><input class="input" type="number" min="1" max="500" name="count" value="${+r.count || 10}"></label></div>
      <label class="field"><span>Location</span><input class="input" name="location" value="${e(w.location)}" placeholder="Address or room"></label>
      <div class="field"><span>Video call link</span><div class="cal-inline"><input class="input" name="link" value="${e(w.link)}" placeholder="Zoom / Google Meet / Teams link"><button type="button" class="btn btn-sm btn-quiet" id="ce-room" title="Free video room, no account needed for guests">🎥 Create YBL room</button></div></div>
      <div class="field"><span>Guests</span><div class="cal-guestpick">${tm.map((t) => `<button type="button" class="ws-chip ${w.attendees.some((a) => a.email === t.email) ? "on" : ""}" data-g="${e(t.email)}"><i class="cal-av" style="--c:${personColor(t.email)}"></i>${e(t.name)} <em class="cal-free" data-free="${e(t.email)}"></em></button>`).join("") || '<span class="muted">No teammates yet.</span>'}</div></div>
      <div class="cal-findtime" id="ce-find"></div>
      <label class="field"><span>Notes</span><textarea class="input" name="description" rows="3" placeholder="Agenda, what to bring…">${e(w.description)}</textarea></label>
      <div class="cal-when-grid">
        <label class="field"><span>Who can see it</span><select class="input" name="visibility"><option value="team" ${w.visibility === "team" ? "selected" : ""}>Team can see details</option><option value="busy" ${w.visibility === "busy" ? "selected" : ""}>Team sees “Busy” only</option><option value="private" ${w.visibility === "private" ? "selected" : ""}>Private (only me + guests)</option></select></label>
        <div class="field"><span>Color</span><div class="cal-colors">${COLORS.map(([c, l]) => `<button type="button" title="${l}" data-color="${c}" class="${w.color === c ? "on" : ""}" style="--c:${c || personColor(me())}"></button>`).join("")}</div></div>
      </div>
      <div class="field"><span>Reminders</span><div class="cal-guestpick">${[0, 5, 10, 15, 30, 60, 1440, 10080].map((mn) => `<button type="button" class="ws-chip ${w.reminders.includes(mn) ? "on" : ""}" data-rem="${mn}">${remText(mn)}</button>`).join("")}</div></div>
      <label class="check"><input type="checkbox" name="notify" ${w.notify ? "checked" : ""}><span>Email invitations, updates and reminders (with a calendar file for Gmail / Outlook)</span></label>
      <div class="cal-foot-btns">${isNew ? "<span></span>" : `<button type="button" class="btn btn-quiet" data-close>Cancel</button>`}<button class="btn btn-red" id="ce-save">${isNew ? "Save" : "Save changes"}</button></div>
    </form>`, { wide: true });
    const f = $("#ce", m.el);
    const val = (n) => f.elements[n].value;
    const sync = () => {
      const rep = val("repeat");
      $(".cal-rep-more", f).style.display = ["daily", "weekly", "monthly", "yearly"].includes(rep) ? "" : "none";
      $("#iv-unit", f).textContent = { daily: "day(s)", weekly: "week(s)", monthly: "month(s)", yearly: "year(s)" }[rep] || "";
      $("#ce-days", f).style.display = rep === "weekly" ? "" : "none";
      $("#ce-ends", f).style.display = rep === "none" ? "none" : "";
      $("#ce-until", f).style.display = val("ends") === "until" ? "" : "none";
      $("#ce-count", f).style.display = val("ends") === "count" ? "" : "none";
      findTime();
    };
    const times = () => {
      if (f.elements.all_day.checked) { const s = new Date(val("start") + "T00:00"), en = addDays(new Date(val("end") + "T00:00"), 1); return [s, en]; }
      return [new Date(val("start")), new Date(val("end"))];
    };
    function findTime() {
      const [s, en] = times(); if (isNaN(s) || isNaN(en)) return;
      const people = [me(), ...w.attendees.map((a) => a.email)];
      const day0 = startOfDay(s), day1 = addDays(day0, 1), H0 = 7, H1 = 21;
      const blocks = (em) => {
        const out = [];
        for (const x of cache.events) { if (x.id === w.id || !(x.owner === em || invited(x, em))) continue; const a = invited(x, em); if (a && a.status === "declined") continue; expand(x, day0, day1).forEach((o) => out.push([o.start, o.end, x.all_day])); }
        for (const b of cache.busy) if (b.email === em) expand({ start_at: b.start_at, end_at: b.end_at, rrule: b.rrule, exdates: b.exdates }, day0, day1).forEach((o) => out.push([o.start, o.end, b.all_day]));
        if (em === me()) for (const x of cache.ext) { const a = new Date(x.start_at), z = new Date(x.end_at); if (z > day0 && a < day1) out.push([a, z, x.all_day]); }
        return out;
      };
      const pct = (d) => Math.max(0, Math.min(100, ((d - day0) / 3600000 - H0) / (H1 - H0) * 100));
      const conflicts = (em) => blocks(em).some(([a, z, ad]) => !ad && a < en && z > s);
      tm.forEach((t) => { const x = $(`[data-free="${CSS.escape(t.email)}"]`, f); if (x) { const c = conflicts(t.email); x.textContent = c ? "busy" : "free"; x.className = "cal-free " + (c ? "busy" : "ok"); } });
      $("#ce-find", f).innerHTML = f.elements.all_day.checked ? "" : `<div class="cft-head"><b>Find a time · ${e(fmtD(s, { weekday: "short", month: "short", day: "numeric" }))}</b><small class="muted">Click the bar to move the event</small></div>
        ${people.map((em) => `<div class="cft-row"><span>${e(em === me() ? "You" : firstOf(em))}</span><div class="cft-bar" data-bar>${blocks(em).map(([a, z, ad]) => ad ? `<i class="allday" style="left:0;width:100%"></i>` : `<i style="left:${pct(a)}%;width:${Math.max(1, pct(z) - pct(a))}%"></i>`).join("")}<b class="cft-slot ${people.some((p) => p !== me() && conflicts(p)) ? "clash" : ""}" style="left:${pct(s)}%;width:${Math.max(1, pct(en) - pct(s))}%"></b></div></div>`).join("")}
        <div class="cft-row cft-scale"><span></span><div>${[7, 9, 11, 13, 15, 17, 19].map((h) => `<em style="left:${(h - H0) / (H1 - H0) * 100}%">${fmtT(new Date(2000, 0, 1, h))}</em>`).join("")}</div></div>`;
      $$("[data-bar]", f).forEach((bar) => (bar.onclick = (evt) => {
        const rect = bar.getBoundingClientRect(), x = (evt.clientX - rect.left) / rect.width;
        const mins = Math.round(((H0 + x * (H1 - H0)) * 60) / 15) * 15, dur = en - s;
        const ns = new Date(day0); ns.setMinutes(mins);
        f.elements.start.value = localInput(ns); f.elements.end.value = localInput(new Date(+ns + dur)); findTime();
      }));
    }
    f.elements.all_day.onchange = () => {
      const [s, en] = times();
      const ad = f.elements.all_day.checked;
      ["start", "end"].forEach((n) => (f.elements[n].type = ad ? "date" : "datetime-local"));
      f.elements.start.value = ad ? dkey(s) : localInput(new Date(s.getFullYear(), s.getMonth(), s.getDate(), 9));
      f.elements.end.value = ad ? dkey(en > s ? new Date(+en - 1) : s) : localInput(new Date(s.getFullYear(), s.getMonth(), s.getDate(), 10));
      sync();
    };
    f.elements.start.onchange = () => {
      // keep the same length when the start moves
      const [, en0] = [0, new Date(val("end"))];
      const s = f.elements.all_day.checked ? new Date(val("start") + "T00:00") : new Date(val("start"));
      if (!f.elements.all_day.checked && !isNaN(s) && (isNaN(en0) || en0 <= s)) f.elements.end.value = localInput(new Date(+s + (e0 - s0 > 0 ? e0 - s0 : 3600000)));
      if (f.elements.all_day.checked && val("end") < val("start")) f.elements.end.value = val("start");
      // a weekly repeat on one day follows the start date
      if (!isNaN(s) && $$("[data-wd].on", f).length <= 1) $$("[data-wd]", f).forEach((b) => b.classList.toggle("on", +b.dataset.wd === s.getDay()));
      findTime();
    };
    f.elements.end.onchange = findTime;
    ["repeat", "ends"].forEach((n) => (f.elements[n].onchange = sync));
    $$("[data-wd]", f).forEach((b) => (b.onclick = () => b.classList.toggle("on")));
    $$("[data-g]", f).forEach((b) => (b.onclick = () => { const em = b.dataset.g; const has = w.attendees.some((a) => a.email === em); w.attendees = has ? w.attendees.filter((a) => a.email !== em) : [...w.attendees, { email: em, status: "needs" }]; b.classList.toggle("on", !has); findTime(); }));
    $$("[data-rem]", f).forEach((b) => (b.onclick = () => { const mn = +b.dataset.rem; w.reminders = w.reminders.includes(mn) ? w.reminders.filter((x) => x !== mn) : [...w.reminders, mn].sort((a, z) => a - z); b.classList.toggle("on"); }));
    $$("[data-color]", f).forEach((b) => (b.onclick = () => { w.color = b.dataset.color; $$("[data-color]", f).forEach((x) => x.classList.toggle("on", x === b)); }));
    $("#ce-room", f).onclick = () => { f.elements.link.value = roomLink(val("title") || "Team meeting"); toast("Video room added. Guests just click Join; no account needed."); };
    sync();
    f.onsubmit = async (evt) => {
      evt.preventDefault();
      const [s, en] = times();
      if (!val("title").trim()) { f.elements.title.focus(); return toast("Give the event a title."); }
      if (isNaN(s) || isNaN(en)) return toast("Pick a start and end.");
      if (en <= s) return toast("The end has to be after the start.");
      const rep = val("repeat");
      const link = val("link").trim();
      if (link && !/^https?:\/\/\S+\.\S+/.test(link)) return toast("The video link should start with https://");
      let rrule = null;
      if (rep !== "none") {
        rrule = { freq: rep === "weekdays" ? "weekly" : rep, interval: rep === "weekdays" ? 1 : Math.max(1, +val("interval") || 1) };
        if (rep === "weekdays") rrule.byday = [1, 2, 3, 4, 5];
        if (rep === "weekly") { rrule.byday = $$("[data-wd].on", f).map((b) => +b.dataset.wd); if (!rrule.byday.length) rrule.byday = [s.getDay()]; }
        if (val("ends") === "until" && val("until")) rrule.until = val("until");
        if (val("ends") === "count") rrule.count = Math.max(1, +val("count") || 1);
      }
      const row = { id: w.id || uid(), title: val("title").trim(), description: val("description").trim(), location: val("location").trim(), link, start_at: s.toISOString(), end_at: en.toISOString(), all_day: f.elements.all_day.checked, rrule, exdates: w.exdates || [], attendees: w.attendees, visibility: val("visibility"), color: w.color || "", reminders: w.reminders, notify: f.elements.notify.checked, cancelled: false };
      if (!isNew) {
        const changed = ["title", "start_at", "end_at", "all_day", "location", "link", "description"].some((k) => String(row[k]) !== String(ev[k])) || JSON.stringify(row.rrule) !== JSON.stringify(ev.rrule || null);
        row.seq = (ev.seq || 0) + (changed ? 1 : 0);
        // a new time means guests need to answer again
        if (changed && ["start_at", "end_at", "all_day"].some((k) => String(row[k]) !== String(ev[k]))) row.attendees = row.attendees.map((a) => ({ ...a, status: "needs" }));
      } else row.owner = me();
      $("#ce-save", f).disabled = true;
      try {
        await api.save(row);
        m.close();
        toast(isNew ? (row.attendees.length && row.notify ? `Saved. Invitations are on their way to ${row.attendees.map((a) => firstOf(a.email)).join(", ")}.` : "Saved") : row.attendees.length && row.notify ? "Saved. Guests get the update." : "Saved");
        await reload();
      } catch (x) { $("#ce-save", f).disabled = false; toast("Couldn't save: " + x.message); }
    };
  }

  /* ---------------- settings: Google mirror + emails ---------------- */
  async function settings(reload) {
    const s = await api.settings().catch(() => ({}));
    const m = openModal("Calendar settings", `<form class="cal-m" id="cs" novalidate>
      <h4 class="cal-h">Connect your Google Calendar</h4>
      <ol class="cal-steps"><li>Open <a href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noopener">Google Calendar settings</a> (on a computer).</li><li>On the left, under <b>Settings for my calendars</b>, click your calendar.</li><li>Scroll to <b>Integrate calendar</b> and copy <b>Secret address in iCal format</b> (ends in <code>basic.ics</code>).</li><li>Paste it below and save. Your events show up here within a minute, then refresh every 15 minutes.</li></ol>
      <label class="field"><span>Secret iCal address</span><input class="input" name="ics_url" value="${e(s.ics_url || "")}" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"></label>
      ${s.sync_error ? `<div class="mk-warn">Last sync problem: ${e(s.sync_error)}</div>` : s.last_sync ? `<p class="muted" style="margin:0">Last synced ${e(new Date(s.last_sync).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))}</p>` : ""}
      <label class="check"><input type="checkbox" name="share_titles" ${s.share_titles ? "checked" : ""}><span>Let teammates see my Google event titles (otherwise they just see “Busy”)</span></label>
      <p class="muted" style="font-size:.82rem;margin:0">Only you can open this link and your Google events. YBL never changes your Google Calendar. To get YBL events into Google, accept the email invitations (they include a calendar file), or use “Download my YBL events”.</p>
      <h4 class="cal-h">Email &amp; notifications</h4>
      <label class="check"><input type="checkbox" name="notify_email" ${s.notify_email !== false ? "checked" : ""}><span>Email me invitations, updates, cancellations, RSVPs and reminders</span></label>
      <label class="check"><input type="checkbox" name="daily_agenda" ${s.daily_agenda ? "checked" : ""}><span>Send me my day at 7:00 AM (only on days with something scheduled)</span></label>
      <div class="cal-foot-btns"><button type="button" class="btn btn-quiet" id="cs-ics">Download my YBL events (.ics)</button><span style="display:flex;gap:8px">${s.ics_url ? '<button type="button" class="btn btn-quiet" id="cs-sync">Sync now</button>' : ""}<button class="btn btn-red">Save</button></span></div>
    </form>`);
    const f = $("#cs", m.el);
    $("#cs-ics", f).onclick = () => YBL.download("ybl-calendar.ics", icsFile(cache.events.filter((ev) => ev.owner === me() || invited(ev, me()))));
    if ($("#cs-sync", f)) $("#cs-sync", f).onclick = async (evt) => { evt.target.disabled = true; evt.target.textContent = "Syncing…"; try { const r = await api.syncNow(); const v = r && r.sync && r.sync[me()]; toast(v ? `Google Calendar: ${v}` : "Synced"); m.close(); await reload(); } catch (x) { toast(x.message); evt.target.disabled = false; } };
    f.onsubmit = async (evt) => {
      evt.preventDefault();
      const url = f.elements.ics_url.value.trim();
      if (url && !/^https:\/\/(calendar\.google\.com|outlook\.(office365|live)\.com|[a-z0-9.-]*icloud\.com)\//i.test(url)) return toast("Paste the secret iCal address from Google Calendar (starts with https://calendar.google.com/).");
      try {
        await api.saveSettings({ ics_url: url, share_titles: f.elements.share_titles.checked, notify_email: f.elements.notify_email.checked, daily_agenda: f.elements.daily_agenda.checked });
        cache.settings = null;
        m.close(); toast(url && url !== s.ics_url ? "Saved. Pulling in your Google Calendar…" : "Saved");
        if (url && url !== s.ics_url) setTimeout(reload, 6000);
        await reload();
      } catch (x) { toast("Couldn't save: " + x.message); }
    };
  }

  /* ---------------- Today card + Team page embeds ---------------- */
  async function todayCard(el) {
    S.mode = "month"; S.scope = "me";
    el.innerHTML = `<div class="ph"><h3>📅 My calendar</h3><p id="tc-sub"></p></div><div class="cal" data-cal-home></div>`;
    await mount($(".cal", el), { compact: true });
    const today = onDay(items(), new Date());
    const sub = $("#tc-sub", el);
    if (sub) sub.textContent = today.length ? `Today: ${today.slice(0, 3).map((i) => (i.allDay ? "" : fmtT(i.start) + " ") + i.title).join(" · ")}${today.length > 3 ? " …" : ""}` : "Nothing else on today";
  }
  async function teamCard(el) {
    S.scope = "team"; S.mode = "month"; S.cursor = startOfDay(new Date());
    el.innerHTML = `<div class="ph"><h3>📅 Team calendar</h3><p>Private and Google events show as “Busy”</p></div><div class="cal" data-cal-team></div>`;
    await mount($(".cal", el), { full: false, team: true });
  }

  // Free video room (Jitsi Meet): unique, hard-to-guess link per meeting
  function roomLink(title) {
    const slug = String(title || "meeting").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 28) || "Meeting";
    const rnd = (crypto.getRandomValues ? [...crypto.getRandomValues(new Uint8Array(5))].map((b) => b.toString(36)).join("") : Math.random().toString(36).slice(2, 10));
    return `https://meet.jit.si/YBL-${slug}-${rnd}`;
  }
  // Everything on the team calendar this month (for the YBL Team hub)
  async function snapshot() {
    const keep = { scope: S.scope, mode: S.mode, cursor: S.cursor };
    S.scope = "team"; S.mode = "month"; S.cursor = startOfDay(new Date());
    try { await load(true); return { list: items("team"), invites: pendingInvites() }; } finally { Object.assign(S, keep); }
  }
  const newEvent = (preset = {}, onDone) => editor(null, preset.start || defaultStart(), async () => { await load(true); badge(); if (onDone) onDone(); }, preset);
  const openEvent = (ev, onDone) => detail(ev, null, async () => { await load(true); badge(); if (onDone) onDone(); });

  window.YBLCalendar = { todayCard, teamCard, badge, expand, snapshot, newEvent, openEvent, roomLink, nameOf, personColor };
  window.YBLAdminViews = Object.assign(window.YBLAdminViews || {}, { calendar: ["Calendar", view, "Your schedule, the team's availability and invitations"] });
})();
