/* Young Born Leaders — staff console: YBL Team hub (#hub).
 * One place for the whole team: who's around right now (from the calendar), quick actions, the team calendar,
 * my to-dos (check off, quick-add, assign), the team board (posts, pin), shortcuts to every tool, the team
 * directory, and meetings: start a video meeting (free Jitsi room + calendar invite with Join link), shared meeting
 * notes with agenda / notes / decisions / action items that become tasks, and a recording link.
 * Uses records "board" + "meetings" (collections.js), tasks via YBLWorkspace.saveTask, calendar via YBLCalendar. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const view = () => $("#view");
  const me = () => ((YBL.currentAccount() || {}).email || "").toLowerCase();
  const team = () => (YBL.team ? YBL.team() : []).map((t) => ({ ...t, email: t.email.toLowerCase() }));
  const nameOf = (em) => { const t = team().find((x) => x.email === em); return (t && t.name) || em || ""; };
  const first = (em) => String(nameOf(em)).split(/\s+/)[0];
  const today = () => YBL.localISO().slice(0, 10);
  const W = () => window.YBLWorkspace || {};
  const C = () => window.YBLCalendar;
  const av = (em, size = "") => (W().avatar ? W().avatar(em) : `<span class="hub-av ${size}">${e(first(em)[0] || "?")}</span>`);
  const fmtT = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "").replace(" ", "").toLowerCase();
  const ago = (iso) => { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  async function hub() {
    const m0 = me(), tm = team();
    const tasks = YBL.records("tasks");
    const open = (t) => t.status !== "Done";
    const mine = tasks.filter((t) => open(t) && t.data.assignee === m0).sort((a, b) => String(a.data.due || "9999").localeCompare(String(b.data.due || "9999")));
    const waiting = tasks.filter((t) => open(t) && t.data.assigned_by === m0 && t.data.assignee && t.data.assignee !== m0);
    const late = (t) => t.data.due && t.data.due < today();
    const posts = YBL.records("board").sort((a, b) => (b.status === "Pinned") - (a.status === "Pinned") || String(b.createdAt).localeCompare(String(a.createdAt)));
    const meetings = YBL.records("meetings").sort((a, b) => String(b.data.date || "").localeCompare(String(a.data.date || "")));
    const lists = (YBL.collections ? YBL.collections() : []).filter((c) => !c.system);
    const hour = new Date().getHours();
    view().innerHTML = `<div class="hub" data-no-live>
      <section class="hub-hero">
        <div><small>${e(new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }))}</small><h2>Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, team</h2>
          <div class="hub-now" id="hub-now">${tm.map((t) => `<span class="hub-person" data-who="${e(t.email)}">${av(t.email)}<b>${e(first(t.email))}</b><small>…</small></span>`).join("")}</div></div>
        <div class="hub-actions">
          <button class="btn btn-sm btn-red" id="h-meet">🎥 Start meeting</button><button class="btn btn-sm btn-ghost" id="h-task">＋ Task</button><button class="btn btn-sm btn-ghost" id="h-event">＋ Event</button>
          <button class="btn btn-sm btn-ghost" id="h-notes">🗒 Notes</button><a class="btn btn-sm btn-ghost" href="#programs">✓ Attendance</a><a class="btn btn-sm btn-ghost" href="#marketing">✉ Campaign</a>
        </div>
      </section>
      <div class="panels">
        <section class="panel c8 t-cal" id="hub-cal"></section>
        <section class="panel c4 hub-side">
          <div class="ph"><h3>Today across the team</h3><a class="link-btn" href="#calendar">Calendar →</a></div><div id="hub-today"><p class="muted">Loading…</p></div>
          <div class="ph" style="margin-top:16px"><h3>Next meetings</h3></div><div id="hub-meets"><p class="muted">Loading…</p></div>
        </section>
        <section class="panel c6">
          <div class="ph"><h3>My to-do <span class="t-count">${mine.length}</span></h3><a class="link-btn" href="#work/tasks?who=me">All tasks →</a></div>
          <form class="hub-quick" id="hq" novalidate><input class="input" name="title" placeholder="Add a to-do and press Enter" maxlength="140"><select class="input" name="who" title="For">${tm.map((t) => `<option value="${e(t.email)}" ${t.email === m0 ? "selected" : ""}>${t.email === m0 ? "Me" : e(first(t.email))}</option>`).join("")}</select><input class="input" type="date" name="due" title="Due"><button class="btn btn-sm btn-red">Add</button></form>
          <div class="hub-todos">${mine.slice(0, 8).map((t) => `<div class="hub-todo ${late(t) ? "late" : ""}"><button class="hub-check" data-done="${e(t.id)}" title="Mark done" aria-label="Mark done"></button><a href="#" data-task="${e(t.id)}"><b>${e(t.data.title || "Task")}</b><small>${t.data.due ? (late(t) ? "Overdue · " : "Due ") + e(YBL.pretty ? YBL.pretty(t.data.due) : t.data.due) : "No deadline"}${t.data.assigned_by && t.data.assigned_by !== m0 ? ` · from ${e(first(t.data.assigned_by))}` : ""}</small></a><span class="ws-pill" style="--c:${t.status === "In progress" ? "#c77700" : t.status === "Waiting" ? "#7a3fb0" : "#2c5aa0"}">${e(t.status)}</span></div>`).join("") || '<p class="muted hub-empty">Nothing on your list. 🎉</p>'}</div>
          ${waiting.length ? `<h4 class="hub-h">Waiting on teammates</h4><div class="hub-todos">${waiting.slice(0, 5).map((t) => `<div class="hub-todo ${late(t) ? "late" : ""}">${av(t.data.assignee)}<a href="#" data-task="${e(t.id)}"><b>${e(t.data.title || "Task")}</b><small>${e(first(t.data.assignee))} · ${e(t.status)}${t.data.progress ? ` · ${t.data.progress}%` : ""}${late(t) ? " · overdue" : ""}</small></a></div>`).join("")}</div>` : ""}
        </section>
        <section class="panel c6">
          <div class="ph"><h3>Team board</h3><p>Updates, wins, reminders for everyone</p></div>
          <form class="hub-post" id="hp" novalidate><textarea class="input" name="text" rows="2" maxlength="800" placeholder="Share an update with the team…"></textarea><button class="btn btn-sm btn-red">Post</button></form>
          <div class="hub-posts">${posts.slice(0, 8).map((p) => `<div class="hub-p ${p.status === "Pinned" ? "pinned" : ""}">${av(p.data.by)}<div><b>${e(nameOf(p.data.by))}</b><small>${p.status === "Pinned" ? "📌 Pinned · " : ""}${e(ago(p.createdAt))}</small><p>${e(p.data.text).replace(/\n/g, "<br>")}</p></div><div class="hub-p-acts"><button class="link-btn" data-pin="${e(p.id)}">${p.status === "Pinned" ? "Unpin" : "Pin"}</button>${p.data.by === m0 ? `<button class="link-btn" data-unpost="${e(p.id)}">Delete</button>` : ""}</div></div>`).join("") || '<p class="muted hub-empty">No posts yet. Say hi 👋</p>'}</div>
        </section>
        <section class="panel c12">
          <div class="ph"><h3>Meetings &amp; notes</h3><p>Agenda, notes, decisions and action items that become tasks</p></div>
          <div class="hub-meetings">${meetings.slice(0, 6).map((r) => { const acts = r.data.actions || []; return `<div class="hub-mt-wrap"><button type="button" class="hub-mt" data-notes="${e(r.id)}"><span class="hub-mt-date"><b>${e(new Date((r.data.date || today()) + "T12:00").getDate())}</b><small>${e(new Date((r.data.date || today()) + "T12:00").toLocaleDateString("en-US", { month: "short" }))}</small></span><span><b>${e(r.data.title || "Meeting")}</b><small>${(r.data.attendees || []).length} people · ${acts.length} action item${acts.length === 1 ? "" : "s"}${acts.some((a) => !a.task) && acts.length ? " · not sent yet" : ""}${r.data.recording ? " · 🎬 recording" : ""}</small></span></button><button type="button" class="hub-mt-x" data-del-mt="${e(r.id)}" title="Delete meeting" aria-label="Delete meeting">×</button></div>`; }).join("") || '<p class="muted hub-empty">No meeting notes yet. Start a meeting or open “Meeting notes”.</p>'}</div>
        </section>
        <section class="panel c12">
          <div class="ph"><h3>Shortcuts</h3></div>
          <div class="hub-tiles">
            ${(() => {
              const newIn = (id) => YBL.records(id).filter((r) => r.status === "New").length;
              const wsNew = lists.reduce((t, c) => t + newIn(c.id), 0);
              const inboxNew = (YBL.inbox ? YBL.inbox() : []).filter((x) => x.status === "new").length;
              return [
                ["#calendar", "📅", "Calendar", "Month, week, agenda", 0],
                ["#work/tasks?who=me", "✅", "My tasks", `${mine.length} open`, 0],
                ["#work", "🗂", "Workspace", `${lists.length} team lists`, wsNew],
                ["#people", "👥", "People", "Registrations", 0],
                ["#programs", "🎓", "Programs & events", "Attendance · check-in", 0],
                ["#finance", "💰", "Finance", "Budgets · gifts", 0],
                ["#marketing", "✉️", "Marketing", "Email campaigns", 0],
                ["#inbox", "📥", "Inbox", "Website messages", inboxNew],
                ["#work/testimonials", "💬", "Stories", "Member testimonials", newIn("testimonials")],
                ["#website", "🌐", "Website", "Edit the site", 0],
                ["#reports", "📊", "Reports", "Numbers for funders", 0],
                ["#team", "🛡", "Team access", "Approvals · profiles", 0],
              ].map(([h, i, l, sub, n]) => `<a class="hub-tile" href="${h}"><span>${i}</span><b>${l}<small>${e(sub)}</small></b>${n ? `<em class="ws-new-badge">${n} new</em>` : ""}</a>`).join("");
            })()}
          </div>
        </section>
        <section class="panel c12">
          <div class="ph"><h3>Team directory</h3><a class="link-btn" href="#team">Team access →</a></div>
          <div class="hub-dir">${tm.map((t) => { const openN = tasks.filter((x) => open(x) && x.data.assignee === t.email).length; return `<div class="hub-card" data-who="${e(t.email)}">${av(t.email)}<div class="hub-card-main"><b>${e(t.name)}${t.email === m0 ? " <small>(you)</small>" : ""}</b><small>${e(t.title || "YBL team")}</small><small class="hub-status">…</small>
            <span class="hub-contact"><a href="mailto:${e(t.email)}">${e(t.email)}</a>${t.phone ? ` · <a href="tel:${e(t.phone)}">${e(t.phone)}</a>` : ""}</span></div>
            <div class="hub-card-acts"><span class="muted">${openN} open task${openN === 1 ? "" : "s"}</span><button class="btn btn-sm btn-quiet" data-assign="${e(t.email)}">Assign</button><button class="btn btn-sm btn-quiet" data-invite="${e(t.email)}">Invite</button><a class="btn btn-sm btn-quiet" href="#calendar?who=${encodeURIComponent(t.email)}">Calendar</a></div></div>`; }).join("")}</div>
        </section>
      </div></div>`;

    // ---- actions ----
    $("#h-meet").onclick = () => startMeeting();
    $("#h-task").onclick = () => W().openTask && W().openTask(null, {});
    $("#h-event").onclick = () => C() && C().newEvent({}, hub);
    $("#h-notes").onclick = () => notes(null);
    $$("[data-task]").forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); const t = YBL.record(a.dataset.task); if (t && W().openTask) W().openTask(t); }));
    $$("[data-done]").forEach((b) => (b.onclick = async () => {
      const t = YBL.record(b.dataset.done); if (!t || !W().saveTask) return;
      b.classList.add("on");
      const next = clone(t); next.status = "Done";
      await W().saveTask(clone(t), next);
      setTimeout(hub, 350);
    }));
    $("#hq").onsubmit = async (ev) => {
      ev.preventDefault();
      const f = ev.target, title = f.title.value.trim();
      if (!title) return f.title.focus();
      if (!W().saveTask) return toast("Tasks aren't ready yet.");
      const rec = { collection: "tasks", status: "To do", data: { title, assignee: f.who.value, due: f.due.value || "", priority: "Normal", type: "Task", progress: 0 }, notes: [] };
      await W().saveTask(null, rec);
      toast(f.who.value === me() ? "Added to your list" : `Sent to ${first(f.who.value)}`);
      hub();
    };
    $("#hp").onsubmit = (ev) => {
      ev.preventDefault();
      const text = ev.target.text.value.trim(); if (!text) return;
      YBL.saveRecord({ collection: "board", status: "Posted", data: { text, by: me() } });
      toast("Posted to the team board"); hub();
    };
    $$("[data-pin]").forEach((b) => (b.onclick = () => { const r = YBL.record(b.dataset.pin); if (!r) return; r.status = r.status === "Pinned" ? "Posted" : "Pinned"; YBL.saveRecord(r); hub(); }));
    $$("[data-unpost]").forEach((b) => (b.onclick = () => { if (b.dataset.armed) { YBL.deleteRecord(b.dataset.unpost); hub(); } else { b.dataset.armed = 1; b.textContent = "Click again"; } }));
    $$("[data-notes]").forEach((b) => (b.onclick = () => notes(YBL.record(b.dataset.notes))));
    $$("[data-del-mt]").forEach((b) => (b.onclick = () => {
      if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Delete?"; b.classList.add("arm"); setTimeout(() => { if (document.body.contains(b)) { delete b.dataset.armed; b.textContent = "×"; b.classList.remove("arm"); } }, 3000); return; }
      YBL.deleteRecord(b.dataset.delMt); toast("Meeting deleted"); hub();
    }));
    $$("[data-assign]").forEach((b) => (b.onclick = () => W().openTask && W().openTask(null, { assignee: b.dataset.assign })));
    $$("[data-invite]").forEach((b) => (b.onclick = () => C() && C().newEvent({ attendees: [b.dataset.invite], title: `Meet with ${first(b.dataset.invite)}` }, hub)));

    // ---- calendar + live status ----
    if (C()) {
      await C().teamCard($("#hub-cal"));
      try {
        const { list, invites } = await C().snapshot();
        const now = new Date(), d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), d1 = new Date(+d0 + 86400000);
        const involved = (i, em) => i.owner === em || (i.ev && (i.ev.attendees || []).some((a) => a.email === em && a.status !== "declined"));
        const nowFor = (em) => list.find((i) => !i.allDay && i.kind !== "program" && i.start <= now && i.end > now && involved(i, em));
        const nextFor = (em) => list.filter((i) => !i.allDay && i.kind !== "program" && i.start > now && i.start < d1 && involved(i, em)).sort((a, b) => a.start - b.start)[0];
        tm.forEach((t) => {
          const cur = nowFor(t.email), nx = nextFor(t.email);
          const txt = cur ? `Busy until ${fmtT(cur.end)}${cur.kind === "ybl" && !cur.busyOnly ? ` · ${cur.title}` : ""}` : nx ? `Free · next ${fmtT(nx.start)}` : "Free today";
          $$(`[data-who="${CSS.escape(t.email)}"]`).forEach((el) => { el.classList.toggle("busy", !!cur); const s = el.querySelector("small:last-of-type.hub-status") || el.querySelector(".hub-status") || el.querySelector("small"); if (s) s.textContent = txt; });
        });
        const todays = list.filter((i) => i.start < d1 && i.end > d0).sort((a, b) => (b.allDay - a.allDay) || a.start - b.start);
        $("#hub-today").innerHTML = todays.slice(0, 8).map((i) => `<div class="hub-ag" style="--c:${i.color}"><span>${i.allDay ? "All day" : fmtT(i.start)}</span><b>${e(i.title)}</b>${i.owner && i.kind !== "program" ? `<small>${e(first(i.owner))}</small>` : ""}</div>`).join("") || '<p class="muted hub-empty">Nothing on the team calendar today.</p>';
        const meets = list.filter((i) => i.kind === "ybl" && i.end > now && i.ev && (i.ev.attendees || []).length).sort((a, b) => a.start - b.start).slice(0, 4);
        $("#hub-meets").innerHTML = (invites.length ? `<p class="hub-inv">📨 You have ${invites.length} invitation${invites.length > 1 ? "s" : ""} to answer · <a href="#calendar">Answer</a></p>` : "") + (meets.map((i) => `<div class="hub-ag" style="--c:${i.color}"><span>${e(i.start.toLocaleDateString("en-US", { weekday: "short" }))} ${fmtT(i.start)}</span><b>${e(i.title)}</b>${i.ev.link ? `<a class="btn btn-sm btn-green" href="${e(i.ev.link)}" target="_blank" rel="noopener">Join</a>` : ""}</div>`).join("") || '<p class="muted hub-empty">No meetings scheduled.</p>');
      } catch (x) { $("#hub-today").innerHTML = `<p class="muted">${e(x.message === "NOT_READY" ? "Calendar isn't set up yet." : x.message)}</p>`; $("#hub-meets").innerHTML = ""; }
    }
  }

  /* ---------- Start a meeting: video room + invites with a Join link + shared notes ---------- */
  function startMeeting() {
    const tm = team();
    const m = openModal("Start a meeting", `<form class="cal-m" id="sm" novalidate>
      <label class="field"><span>What's it about?</span><input class="input" name="title" value="Team meeting" maxlength="100"></label>
      <div class="field"><span>Who's joining</span><div class="cal-guestpick">${tm.filter((t) => t.email !== me()).map((t) => `<button type="button" class="ws-chip on" data-p="${e(t.email)}">${e(t.name)}</button>`).join("")}</div></div>
      <label class="field"><span>How long</span><select class="input" name="len"><option value="30">30 minutes</option><option value="60" selected>1 hour</option><option value="90">1½ hours</option></select></label>
      <label class="check"><input type="checkbox" name="invite" checked><span>Email everyone an invite with the Join link</span></label>
      <p class="muted" style="font-size:.82rem;margin:0">Opens a free video room in a new tab (camera, screen share, chat, raise hand) and the shared notes here. To record, use <b>⋯ → Start recording</b> in the room; it saves to your computer. Then paste the recording link into the notes.</p>
      <div class="cal-foot-btns"><span></span><button class="btn btn-red">🎥 Start now</button></div></form>`);
    $$("[data-p]", m.el).forEach((b) => (b.onclick = () => b.classList.toggle("on")));
    $("#sm", m.el).onsubmit = async (ev) => {
      ev.preventDefault();
      const f = ev.target, title = f.title.value.trim() || "Team meeting";
      const people = $$("[data-p].on", m.el).map((b) => b.dataset.p);
      const link = C() ? C().roomLink(title) : `https://meet.jit.si/YBL-${Date.now().toString(36)}`;
      const win = window.open(link, "_blank", "noopener");
      if (!win) toast("Allow pop-ups to open the room, or use the Join button in the notes.");
      const start = new Date(), end = new Date(+start + Number(f.len.value) * 60000);
      if (f.invite.checked && YBL.db && YBL.db()) {
        try { await YBL.db().from("cal_events").insert({ title, link, description: "Started from the YBL Team hub.", start_at: start.toISOString(), end_at: end.toISOString(), attendees: people.map((x) => ({ email: x, status: "needs" })), reminders: [], notify: true, color: "#d71920" }); } catch (x) { console.warn(x); }
      }
      const rec = YBL.saveRecord({ collection: "meetings", status: "Planned", data: { title, date: YBL.localISO().slice(0, 10), link, attendees: [me(), ...people], agenda: "", notes: "", decisions: "", actions: [], recording: "" } });
      m.close();
      toast(f.invite.checked ? `Room open. Invites with the Join link sent to ${people.length} ${people.length === 1 ? "person" : "people"}.` : "Room open.");
      notes(rec);
    };
  }

  /* ---------- Meeting notes (shared, autosaved) ---------- */
  function notes(rec) {
    const tm = team();
    if (!rec) rec = YBL.saveRecord({ collection: "meetings", status: "Planned", data: { title: "Team meeting", date: YBL.localISO().slice(0, 10), link: "", attendees: [me()], agenda: "", notes: "", decisions: "", actions: [], recording: "" } });
    const d = rec.data;
    d.actions = d.actions || []; d.attendees = d.attendees || [];
    const m = openModal("Meeting notes", `<div class="cal-m mt-notes">
      <div class="cal-when-grid"><label class="field"><span>Meeting</span><input class="input" data-k="title" value="${e(d.title)}"></label><label class="field"><span>Date</span><input class="input" type="date" data-k="date" value="${e(d.date)}"></label></div>
      <div class="field"><span>Video room</span><div class="cal-inline"><input class="input" data-k="link" value="${e(d.link)}" placeholder="Zoom / Meet / YBL room link">${d.link ? `<a class="btn btn-sm btn-green" href="${e(d.link)}" target="_blank" rel="noopener">Join</a>` : `<button type="button" class="btn btn-sm btn-quiet" id="mt-room">🎥 Create room</button>`}</div></div>
      <div class="field"><span>Attendance</span><div class="cal-guestpick">${tm.map((t) => `<button type="button" class="ws-chip ${d.attendees.includes(t.email) ? "on" : ""}" data-att="${e(t.email)}">${e(first(t.email))}</button>`).join("")}</div></div>
      <label class="field"><span>Agenda</span><textarea class="input" data-k="agenda" rows="3" placeholder="1. Wins&#10;2. Giving Tuesday results&#10;3. Next steps">${e(d.agenda)}</textarea></label>
      <label class="field"><span>Notes <small class="muted">(saves as you type)</small></span><textarea class="input mt-big" data-k="notes" rows="8" placeholder="Who said what, key points…">${e(d.notes)}</textarea></label>
      <label class="field"><span>Decisions</span><textarea class="input" data-k="decisions" rows="2" placeholder="What did we decide?">${e(d.decisions)}</textarea></label>
      <div class="field"><span>Action items</span><div id="mt-acts"></div><button type="button" class="btn btn-sm btn-quiet" id="mt-add" style="justify-self:start">+ Action item</button></div>
      <label class="field"><span>Recording link</span><input class="input" data-k="recording" value="${e(d.recording)}" placeholder="Drive / Dropbox link to the recording"></label>
      <div class="cal-foot-btns"><span style="display:flex;gap:12px;align-items:center"><button type="button" class="btn btn-sm btn-quiet mk-del" id="mt-del">Delete meeting</button><span class="muted" id="mt-saved">Saved</span></span><span style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-quiet" id="mt-copy">Copy summary</button><button type="button" class="btn btn-red" id="mt-send">Send action items as tasks</button></span></div>
    </div>`, { wide: true });
    let t = null;
    const save = () => { clearTimeout(t); t = setTimeout(() => { const live = YBL.record(rec.id) || rec; live.data = { ...live.data, ...d }; YBL.saveRecord(live); rec = live; const s = $("#mt-saved", m.el); if (s) s.textContent = "Saved " + new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }, 500); };
    $$("[data-k]", m.el).forEach((i) => (i.oninput = () => { d[i.dataset.k] = i.value; const s = $("#mt-saved", m.el); if (s) s.textContent = "Saving…"; save(); }));
    $$("[data-att]", m.el).forEach((b) => (b.onclick = () => { const em = b.dataset.att; d.attendees = d.attendees.includes(em) ? d.attendees.filter((x) => x !== em) : [...d.attendees, em]; b.classList.toggle("on"); save(); }));
    if ($("#mt-room", m.el)) $("#mt-room", m.el).onclick = () => { d.link = C() ? C().roomLink(d.title) : ""; $('[data-k="link"]', m.el).value = d.link; save(); window.open(d.link, "_blank", "noopener"); };
    const drawActs = () => {
      $("#mt-acts", m.el).innerHTML = d.actions.map((a, i) => `<div class="mt-act ${a.task ? "sent" : ""}" data-i="${i}"><input class="input" data-a="text" value="${e(a.text)}" placeholder="What needs to happen" ${a.task ? "disabled" : ""}><select class="input" data-a="who" ${a.task ? "disabled" : ""}>${tm.map((x) => `<option value="${e(x.email)}" ${a.who === x.email ? "selected" : ""}>${e(first(x.email))}</option>`).join("")}</select><input class="input" type="date" data-a="due" value="${e(a.due || "")}" ${a.task ? "disabled" : ""}>${a.task ? '<span class="ws-pill" style="--c:#1a9a4b">Task sent</span>' : '<button type="button" class="link-btn" data-rm-act>Remove</button>'}</div>`).join("") || '<p class="muted" style="margin:0 0 6px">Add who does what by when. They become tasks with emails.</p>';
      $$(".mt-act", m.el).forEach((row) => {
        const a = d.actions[+row.dataset.i];
        $$("[data-a]", row).forEach((i) => (i.oninput = i.onchange = () => { a[i.dataset.a] = i.value; save(); }));
        const rm = $("[data-rm-act]", row); if (rm) rm.onclick = () => { d.actions.splice(+row.dataset.i, 1); drawActs(); save(); };
      });
    };
    drawActs();
    $("#mt-add", m.el).onclick = () => { d.actions.push({ text: "", who: me(), due: "" }); drawActs(); save(); const last = $$(".mt-act input", m.el).slice(-3)[0]; if (last) last.focus(); };
    $("#mt-send", m.el).onclick = async () => {
      const todo = d.actions.filter((a) => !a.task && String(a.text || "").trim());
      if (!todo.length) return toast("Add an action item first (or they've all been sent).");
      if (!W().saveTask) return toast("Tasks aren't ready yet.");
      for (const a of todo) {
        const r = { collection: "tasks", status: "To do", data: { title: a.text.trim(), assignee: a.who, due: a.due || "", priority: "Normal", type: "Task", progress: 0, details: `From meeting: ${d.title} (${d.date})` }, notes: [] };
        await W().saveTask(null, r);
        a.task = r.id || true;
      }
      d.status = "Done";
      const live = YBL.record(rec.id) || rec; live.status = "Done"; live.data = { ...live.data, ...d }; YBL.saveRecord(live);
      drawActs(); toast(`${todo.length} task${todo.length > 1 ? "s" : ""} sent. Everyone gets an email.`);
    };
    $("#mt-del", m.el).onclick = (ev) => {
      const b = ev.currentTarget;
      if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Click again to delete"; b.classList.add("arm"); setTimeout(() => { if (document.body.contains(b)) { delete b.dataset.armed; b.textContent = "Delete meeting"; b.classList.remove("arm"); } }, 4000); return; }
      clearTimeout(t);
      YBL.deleteRecord(rec.id);
      m.close();
      toast("Meeting notes deleted. Tasks already sent stay on people's lists.");
      if (location.hash.startsWith("#hub")) hub();
    };
    $("#mt-copy", m.el).onclick = async () => {
      const txt = [`${d.title} — ${d.date}`, d.attendees.length ? `Attendees: ${d.attendees.map(first).join(", ")}` : "", d.agenda ? `\nAgenda:\n${d.agenda}` : "", d.notes ? `\nNotes:\n${d.notes}` : "", d.decisions ? `\nDecisions:\n${d.decisions}` : "", d.actions.length ? `\nAction items:\n${d.actions.map((a) => `- ${a.text} (${first(a.who)}${a.due ? ", due " + a.due : ""})`).join("\n")}` : "", d.recording ? `\nRecording: ${d.recording}` : ""].filter(Boolean).join("\n");
      try { await navigator.clipboard.writeText(txt); toast("Summary copied. Paste it into an email or the team board."); } catch (x) { window.prompt("Copy the summary:", txt); }
    };
  }

  window.YBLHub = { startMeeting, notes };
  window.YBLAdminViews = Object.assign(window.YBLAdminViews || {}, { hub: ["YBL Team", hub, "The team's home: calendar, to-dos, board, meetings and shortcuts"] });
})();
