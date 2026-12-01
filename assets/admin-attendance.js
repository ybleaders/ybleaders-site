/* Young Born Leaders — staff console: Attendance (#attendance).
 * Take attendance per program session (Present / Absent / Excused), see sessions taken and each young leader's
 * attendance rate, export a sign-in matrix (CSV) for funders. Stored as records in the system collection
 * "attendance" (assets/collections.js), one record per program + date: id att-<program>-<YYYY-MM-DD>,
 * data { program, date, marks: { <registrationId>: "P" | "A" | "E" }, note }. Synced like other records (staff-only). */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const view = () => $("#view");
  const today = () => YBL.localISO().slice(0, 10);
  const day = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const LS = "ybl-admin-att-prog";
  const lsGet = () => { try { return localStorage.getItem(LS); } catch (x) { return null; } };
  const lsSet = (v) => { try { localStorage.setItem(LS, v); } catch (x) { /* private mode */ } };
  const MARK = { P: ["Present", "#1a9a4b"], A: ["Absent", "#d71920"], E: ["Excused", "#c77700"] };

  // Programs: active + pending registrations. Events ("event:<id>"): everyone who RSVP'd, plus walk-ins added at the door.
  const eventOf = (pid) => (String(pid).startsWith("event:") ? (YBL.events() || []).find((x) => x.id === pid.slice(6)) : null);
  const roster = (pid) => {
    const ev = eventOf(pid);
    if (ev) {
      const going = Object.values(YBL.state.accounts || {}).filter((a) => (a.rsvps || []).includes(ev.id)).map((a) => ({ id: "acct:" + a.email, participant: { first: a.first || a.email, last: a.last || "", grade: a.role === "parent" ? "Family" : "" }, health: {} }));
      const walk = [...new Set(sessions(pid).flatMap((x) => Object.keys(x.data.marks || {})).filter((k) => k.startsWith("walkin:")))].map((k) => ({ id: k, participant: { first: k.slice(7), last: "", grade: "Walk-in" }, health: {} }));
      return [...going, ...walk].sort((a, b) => `${a.participant.first}`.localeCompare(`${b.participant.first}`));
    }
    return YBL.registrations().filter((r) => r.programId === pid && ["Active", "Pending"].includes(r.status))
      .sort((a, b) => `${a.participant.last} ${a.participant.first}`.localeCompare(`${b.participant.last} ${b.participant.first}`));
  };
  const sessions = (pid) => YBL.records("attendance").filter((x) => x.data && x.data.program === pid).sort((a, b) => b.data.date.localeCompare(a.data.date));
  const recId = (pid, date) => `att-${pid}-${date}`;
  const name = (r) => `${r.participant.first} ${r.participant.last}`.trim();
  const rateOf = (pid, regId) => {
    const s = sessions(pid).filter((x) => x.data.marks && x.data.marks[regId]);
    const counted = s.filter((x) => x.data.marks[regId] !== "E");
    const present = counted.filter((x) => x.data.marks[regId] === "P").length;
    return { present, counted: counted.length, excused: s.length - counted.length, pct: counted.length ? Math.round((present / counted.length) * 100) : null };
  };

  function attendance(params) {
    const progs = YBL.programs(null, true).filter((p) => roster(p.id).length || sessions(p.id).length);
    const all = YBL.programs(null, true);
    const evMode = params.get("e") ? eventOf("event:" + params.get("e")) : null;
    let pid = evMode ? "event:" + evMode.id : params.get("p") || lsGet() || (progs[0] || all[0] || {}).id;
    if (!evMode && !all.some((p) => p.id === pid)) pid = (progs[0] || all[0] || {}).id;
    if (!pid) { view().innerHTML = `<div class="panel empty">Add a program first.</div>`; return; }
    if (!evMode) lsSet(pid);
    const date = evMode ? String(evMode.date || "").slice(0, 10) || today() : params.get("d") || today();
    const R = roster(pid);
    const existing = YBL.records("attendance").find((x) => x.id === recId(pid, date));
    const marks = { ...((existing && existing.data.marks) || {}) };
    const S = sessions(pid);
    const totalMarks = S.reduce((t, x) => { const m = Object.values(x.data.marks || {}).filter((v) => v !== "E"); return { p: t.p + m.filter((v) => v === "P").length, n: t.n + m.length }; }, { p: 0, n: 0 });
    const overall = totalMarks.n ? Math.round((totalMarks.p / totalMarks.n) * 100) : null;
    const rates = R.map((r) => ({ r, ...rateOf(pid, r.id) })).filter((x) => x.counted).sort((a, b) => a.pct - b.pct);

    view().innerHTML = `
      <a class="ws-back" href="${evMode ? "#programs?tab=events" : "#programs"}">← ${evMode ? "Events" : "Programs"}</a>
      <div class="att-head">
        ${evMode ? `<div><h2 style="margin:4px 0 0">Check-in: ${e(evMode.title)}</h2><p class="muted" style="margin:2px 0 0">${e(new Date(evMode.date).toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }))}${evMode.place ? " · " + e(evMode.place) : ""}</p></div>
          <div class="field"><span>Walk-in</span><div class="cal-inline"><input class="input" id="at-walk" placeholder="Name of someone who came without an RSVP"><button class="btn btn-sm" id="at-walk-add">Add</button></div></div>`
        : `<label class="field"><span>Program</span><select class="input" id="at-prog">${all.map((p) => `<option value="${e(p.id)}" ${p.id === pid ? "selected" : ""}>${e(p.name)}${roster(p.id).length ? ` (${roster(p.id).length})` : ""}</option>`).join("")}</select></label>
        <label class="field"><span>Session date</span><input type="date" class="input" id="at-date" value="${e(date)}" max="${today()}"></label>`}
        <div class="att-actions"><button class="btn btn-sm btn-quiet" id="at-csv">Export CSV</button></div>
      </div>
      <div class="kpis slim">
        <div class="kpi" style="--k:var(--ink)"><small>${evMode ? "RSVPs + walk-ins" : "Enrolled"}</small><b>${R.length}</b><span>${evMode ? "Tap Present as people arrive" : "Active + pending"}</span></div>
        <div class="kpi" style="--k:#2c5aa0"><small>Sessions taken</small><b>${S.length}</b><span>${S[0] ? "Last: " + e(day(S[0].data.date)) : "None yet"}</span></div>
        <div class="kpi" style="--k:var(--green)"><small>Attendance rate</small><b>${overall == null ? "—" : overall + "%"}</b><span>Excused absences don't count against it</span></div>
        <div class="kpi" style="--k:var(--red)"><small>Need a check-in</small><b>${rates.filter((x) => x.pct < 60 && x.counted >= 3).length}</b><span>Under 60% after 3+ sessions</span></div>
      </div>
      <div class="panels">
        <section class="panel c7">
          <div class="ph"><h3>${existing ? "Edit" : "Take"} attendance · ${e(day(date))}</h3><p>${existing ? "Saved earlier. Change anything and save again." : "Tap each young leader, then save."}</p></div>
          ${R.length ? `<div class="att-bulk"><button class="btn btn-sm btn-quiet" data-all="P">Everyone present</button><button class="btn btn-sm btn-quiet" data-all="">Clear</button><span class="muted" id="at-count"></span></div>
          <div class="att-list">${R.map((r) => `<div class="att-row" data-id="${e(r.id)}"><div><b>${e(name(r))}</b><small>${e(r.participant.grade || "")}${r.health && r.health.allergies ? ` · <span class="att-alert">⚠ ${e(r.health.allergies)}</span>` : ""}</small></div>
            <div class="att-seg">${Object.entries(MARK).map(([k, [l, c]]) => `<button type="button" data-m="${k}" style="--c:${c}" class="${marks[r.id] === k ? "on" : ""}">${l}</button>`).join("")}</div></div>`).join("")}</div>
          <label class="field" style="margin-top:12px"><span>Session note <small class="muted">(optional)</small></span><input class="input" id="at-note" value="${e((existing && existing.data.note) || "")}" placeholder="e.g. College tour at Pitt, guest speaker"></label>
          <div class="att-foot">${existing ? '<button class="btn btn-sm btn-quiet mk-del" id="at-del">Delete this session</button>' : "<span></span>"}<button class="btn btn-red" id="at-save">Save attendance</button></div>`
          : `<p class="muted">No one is enrolled in this program yet (Active or Pending registrations show here).</p>`}
        </section>
        <section class="panel c5">
          <div class="ph"><h3>Sessions</h3><p>Click one to open it</p></div>
          <div class="att-sessions">${S.map((x) => { const m = Object.values(x.data.marks || {}); const p = m.filter((v) => v === "P").length; return `<a class="att-sess ${x.data.date === date ? "on" : ""}" href="${evMode ? `#attendance?e=${e(evMode.id)}` : `#attendance?p=${e(pid)}&d=${e(x.data.date)}`}"><b>${e(day(x.data.date))}</b><span>${p}/${m.length} present${x.data.note ? ` · ${e(x.data.note)}` : ""}</span></a>`; }).join("") || '<p class="muted">No sessions yet.</p>'}</div>
          ${rates.length ? `<div class="ph" style="margin-top:18px"><h3>By young leader</h3><p>Lowest first</p></div><div class="prog-rows">${rates.map((x) => `<div class="prog-row fin-row"><b title="${e(name(x.r))}">${e(name(x.r))}</b><div class="track"><i style="width:${x.pct}%;background:${x.pct < 60 ? "var(--red)" : x.pct < 80 ? "#c77700" : "var(--green)"}"></i></div><span>${x.pct}% <small class="muted">${x.present}/${x.counted}</small></span></div>`).join("")}</div>` : ""}
        </section>
      </div>`;

    const go = (p, d) => { location.hash = evMode ? `#attendance?e=${encodeURIComponent(evMode.id)}&r=${Date.now()}` : `#attendance?p=${encodeURIComponent(p)}&d=${encodeURIComponent(d)}`; };
    if ($("#at-prog")) $("#at-prog").onchange = (ev) => go(ev.target.value, date);
    if ($("#at-date")) $("#at-date").onchange = (ev) => ev.target.value && go(pid, ev.target.value);
    if ($("#at-walk-add")) $("#at-walk-add").onclick = () => {
      const n = $("#at-walk").value.trim().replace(/\s+/g, " ").slice(0, 60);
      if (!n) return toast("Type the person's name first.");
      const rec = YBL.records("attendance").find((x) => x.id === recId(pid, date)) || { id: recId(pid, date), collection: "attendance", status: "Taken", data: { program: pid, date, marks: {}, note: "" } };
      rec.data = { ...rec.data, marks: { ...rec.data.marks, ...marks, ["walkin:" + n]: "P" }, by: (YBL.currentAccount() || {}).email || "" };
      YBL.saveRecord(rec); dirty = false; window.YBLAdmin.dirty = null; toast(`${n} checked in`); window.YBLAdmin.route();
    };
    let dirty = false;
    window.YBLAdmin.dirty = () => dirty;
    const count = () => { if ($("#at-count")) { const v = Object.values(marks); $("#at-count").textContent = `${v.filter((m) => m === "P").length} present · ${v.filter((m) => m === "A").length} absent · ${v.filter((m) => m === "E").length} excused · ${R.length - v.length} not marked`; } };
    $$(".att-row").forEach((row) => $$("[data-m]", row).forEach((b) => (b.onclick = () => {
      const id = row.dataset.id;
      marks[id] = marks[id] === b.dataset.m ? undefined : b.dataset.m;
      if (!marks[id]) delete marks[id];
      $$("[data-m]", row).forEach((x) => x.classList.toggle("on", x.dataset.m === marks[id]));
      dirty = true; count();
    })));
    $$("[data-all]").forEach((b) => (b.onclick = () => { R.forEach((r) => { if (b.dataset.all) marks[r.id] = b.dataset.all; else delete marks[r.id]; }); $$(".att-row [data-m]").forEach((x) => x.classList.toggle("on", x.dataset.m === marks[x.closest(".att-row").dataset.id])); dirty = true; count(); }));
    count();
    if ($("#at-save")) $("#at-save").onclick = () => {
      if (!Object.keys(marks).length) return toast("Mark at least one young leader first.");
      const rec = existing || { id: recId(pid, date), collection: "attendance", status: "Taken" };
      rec.data = { program: pid, date, marks, note: $("#at-note").value.trim(), by: (YBL.currentAccount() || {}).email || "" };
      YBL.saveRecord(rec);
      dirty = false; window.YBLAdmin.dirty = null;
      toast(`Attendance saved for ${day(date)}`);
      window.YBLAdmin.route();
    };
    if ($("#at-del")) {
      let armed = false;
      $("#at-del").onclick = () => {
        if (!armed) { armed = true; $("#at-del").textContent = "Click again to delete"; $("#at-del").classList.add("arm"); return; }
        YBL.deleteRecord(existing.id); dirty = false; window.YBLAdmin.dirty = null; toast("Session deleted"); go(pid, today());
      };
    }
    $("#at-csv").onclick = () => {
      const dates = S.map((x) => x.data.date).sort();
      if (!dates.length) return toast("No sessions to export yet.");
      const esc = (v) => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
      const byDate = Object.fromEntries(S.map((x) => [x.data.date, x.data.marks || {}]));
      const people = [...new Set([...R.map((r) => r.id), ...S.flatMap((x) => Object.keys(x.data.marks || {}))])].map((id) => YBL.registrations().find((r) => r.id === id)).filter(Boolean);
      const rows = [["Member ID", "First", "Last", "Grade", ...dates, "Present", "Counted", "Rate"], ...people.map((r) => { const x = rateOf(pid, r.id); return [r.id, r.participant.first, r.participant.last, r.participant.grade || "", ...dates.map((d) => (byDate[d][r.id] ? MARK[byDate[d][r.id]][0] : "")), x.present, x.counted, x.pct == null ? "" : x.pct + "%"]; })];
      const p = YBL.program(pid) || { name: pid };
      YBL.download(`ybl-attendance-${pid}-${today()}.csv`, rows.map((r) => r.map(esc).join(",")).join("\n"));
      toast(`Exported ${people.length} young leaders × ${dates.length} sessions (${p.name})`);
    };
  }

  window.YBLAdminViews = Object.assign(window.YBLAdminViews || {}, {
    attendance: ["Attendance", attendance, "Take attendance and track participation by program"],
  });
})();
