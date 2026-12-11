/* YBL staff console · Inbox (website messages, volunteer / partner / donation forms, newsletter signups).
 * Outlook-style three panes: folders · message list · reading pane.
 * Per-message staff data lives in fields._meta { read, starred, archived, assignee, notes[], replied } and is saved
 * with the message (public.inbox). Replies are sent from the console: a row in public.inbox_replies → the
 * "inbox-reply" Edge Function emails the person who wrote in (see supabase/migrations/2026-12-11-inbox-replies.sql).
 * Keyboard: j/k next/previous · r reply · s star · e archive · u unread · d done · / search · Esc close. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const e = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const db = () => (YBL.CLOUD && YBL.db ? YBL.db() : null);
  const me = () => String((YBL.currentAccount() || {}).email || "").toLowerCase();
  const toast = (t) => (window.YBLAdmin && window.YBLAdmin.toast ? window.YBLAdmin.toast(t) : console.log(t));

  const TYPE_COLOR = { contact: "#2c5aa0", volunteer: "#1a9a4b", partner: "#c77700", donation: "#d71920", newsletter: "#555" };
  const LABEL = { name: "Name", email: "Email", phone: "Phone", org: "Organization", title: "Title", topic: "Topic", interest: "Interested in", interests: "Wants to help with", availability: "Availability", affiliation: "School / employer", adult: "18+", amount: "Amount ($)", frequency: "Frequency", dedication: "In honor of", message: "Message" };
  const FOLDERS = [
    ["inbox", "Inbox", "📥"], ["unread", "Unread", "●"], ["needs", "Needs reply", "↩"], ["starred", "Starred", "★"],
    ["mine", "Assigned to me", "👤"], ["sent", "Sent replies", "➤"], ["done", "Done", "✓"], ["archived", "Archived", "🗄"], ["trash", "Deleted", "🗑"],
  ];

  // UI state survives re-renders (route() redraws the view on every save)
  const st = window.__ybInbox || (window.__ybInbox = { folder: "inbox", type: "all", q: "", sel: null, checked: new Set(), compose: false, draft: {}, replies: null, loading: false, mobileRead: false });

  const meta = (m) => (m.fields && m.fields._meta) || {};
  const setMeta = (m, patch) => {
    const fields = { ...m.fields, _meta: { ...meta(m), ...patch } };
    YBL.updateInbox(m.id, { fields });
    return YBL.inbox().find((x) => x.id === m.id);
  };
  const isRead = (m) => !!meta(m).read;
  const pub = (m) => Object.entries(m.fields || {}).filter(([k, v]) => k[0] !== "_" && k !== "other" && v && (Array.isArray(v) ? v.length : String(v).trim()));
  const who = (m) => m.fields.name || m.fields.email || "Website visitor";
  const subj = (m) => m.fields.topic || ({ contact: "Message from the website", volunteer: "Volunteer sign-up", partner: "Partnership inquiry", donation: "Donation pledge", newsletter: "Newsletter signup" }[m.type] || "Website form");
  const preview = (m) => String(m.fields.message || [m.fields.interest, m.fields.interests, m.fields.org, m.fields.amount && "$" + m.fields.amount].flat().filter(Boolean).join(" · ") || m.fields.email || "").replace(/\s+/g, " ").slice(0, 140);
  const initials = (n) => String(n || "?").replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("") || "?";
  const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const avatar = (n, big) => `<span class="ibx-av${big ? " big" : ""}" style="--h:${hue(n)}">${e(initials(n))}</span>`;
  const teamName = (em) => { const t = (YBL.team ? YBL.team() : []).find((x) => x.email === em); return t ? (t.name || em).replace(/\s*\(.*?\)/, "") : em ? em.replace(/@.*/, "") : ""; };
  function when(iso, long) {
    const d = new Date(iso); if (isNaN(d)) return "";
    if (long) return d.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
    const now = new Date(), days = (now - d) / 864e5;
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    if (days < 6) return d.toLocaleDateString("en-US", { weekday: "short" });
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
  }

  function inFolder(m, f) {
    const x = meta(m);
    if (f === "trash") return !!x.deleted;
    if (x.deleted) return false;
    if (f === "archived") return !!x.archived;
    if (x.archived) return false;
    if (f === "inbox") return true;
    if (f === "unread") return !x.read;
    if (f === "needs") return m.status === "new" && !!m.fields.email && !x.replied && m.type !== "newsletter";
    if (f === "starred") return !!x.starred;
    if (f === "mine") return x.assignee === me();
    if (f === "sent") return !!x.replied;
    if (f === "done") return m.status !== "new";
    return true;
  }
  function visible() {
    const q = st.q.trim().toLowerCase();
    return YBL.inbox().filter((m) => inFolder(m, st.folder) && (st.type === "all" || m.type === st.type) && (!q || JSON.stringify(pub(m)).toLowerCase().includes(q) || (meta(m).notes || []).some((n) => n.text.toLowerCase().includes(q))))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  // Replies come from public.inbox_replies (live site). Loaded once per render cycle, refreshed after sending.
  async function loadReplies(force) {
    const c = db();
    if (!c) { st.replies = st.replies || []; return; }
    if (st.replies && !force) return;
    if (st.loading) return; st.loading = true;
    try {
      const { data, error } = await c.from("inbox_replies").select("id,inbox_id,subject,body,sent_by,status,result,created_at").order("created_at", { ascending: true }).limit(1000);
      st.replies = error ? [] : data || [];
      st.repliesError = error ? (/relation|does not exist|schema cache/i.test(error.message) ? "setup" : error.message) : "";
    } finally { st.loading = false; }
    render();
  }
  const repliesFor = (id) => (st.replies || []).filter((r) => r.inbox_id === id);

  /* -------------------- render -------------------- */
  let host = null;
  function render(view) {
    if (view) host = view;
    if (!host || !document.body.contains(host)) return;
    const T = YBL.INBOX_TYPES;
    const all = YBL.inbox();
    const list = visible();
    if (st.sel && !all.some((m) => m.id === st.sel)) st.sel = null;
    const cur = st.sel ? all.find((m) => m.id === st.sel) : null;
    const count = (f) => all.filter((m) => inFolder(m, f) && (f !== "inbox" || !isRead(m))).length;
    const prevScroll = ($(".ibx-list", host) || {}).scrollTop || 0;
    const prevRead = ($(".ibx-read", host) || {}).scrollTop || 0;
    host.innerHTML = `
      <div class="ibx ${st.mobileRead && cur ? "show-read" : ""}">
        <aside class="ibx-nav">
          <button class="btn btn-red ibx-new" id="ibx-export" title="Download what's in this view as a spreadsheet">⤓ Export view</button>
          <nav>${FOLDERS.map(([k, l, i]) => { const n = ["inbox", "unread", "needs", "mine", "starred"].includes(k) ? count(k) : 0; return `<a href="#inbox" data-f="${k}" class="${st.folder === k ? "on" : ""}"><i>${i}</i><span>${l}</span>${n ? `<b>${n}</b>` : ""}</a>`; }).join("")}</nav>
          <h6>Categories</h6>
          <nav>${[["all", "Everything"], ...Object.entries(T)].map(([k, l]) => `<a href="#inbox" data-t="${k}" class="${st.type === k ? "on" : ""}"><i class="ibx-dot" style="--c:${TYPE_COLOR[k] || "var(--ink)"}"></i><span>${e(l)}</span><small>${k === "all" ? all.filter((m) => !meta(m).archived).length : all.filter((m) => m.type === k && !meta(m).archived).length}</small></a>`).join("")}</nav>
          ${T.newsletter ? '<button class="btn btn-sm btn-quiet ibx-copy" id="ibx-emails">Copy newsletter emails</button>' : ""}
        </aside>

        <section class="ibx-col">
          <div class="ibx-search"><input class="input" id="ibx-q" type="search" placeholder="Search name, email, message, notes…" value="${e(st.q)}" aria-label="Search inbox"><kbd>/</kbd></div>
          <div class="ibx-bar">
            <label class="ibx-chk" title="Select all"><input type="checkbox" id="ibx-all" ${list.length && list.every((m) => st.checked.has(m.id)) ? "checked" : ""}></label>
            ${st.checked.size ? `<span class="ibx-selcount">${st.checked.size} selected</span>
              <button class="ibx-ic" data-bulk="read" title="Mark read">✉︎</button><button class="ibx-ic" data-bulk="unread" title="Mark unread">●</button>
              ${st.folder === "trash" ? '<button class="btn btn-sm btn-quiet" data-bulk="restore">↺ Restore</button><button class="btn btn-sm btn-quiet ibx-danger" data-bulk="purge">Delete forever</button>' : '<button class="ibx-ic" data-bulk="done" title="Mark done">✓</button><button class="ibx-ic" data-bulk="archive" title="Archive">🗄</button><button class="btn btn-sm btn-quiet ibx-danger" data-bulk="delete">🗑 Delete</button>'}`
              : `<b class="ibx-ftitle">${e((FOLDERS.find((f) => f[0] === st.folder) || [])[1] || "Inbox")}${st.type !== "all" ? ` · ${e(T[st.type])}` : ""}</b><span class="muted ibx-n">${list.length}</span>${st.folder === "trash" && list.length ? '<button class="btn btn-sm btn-quiet ibx-danger" id="ibx-empty-trash" style="margin-left:auto">Empty Deleted</button>' : ""}`}
          </div>
          <div class="ibx-list" role="listbox" aria-label="Messages">
            ${list.map((m) => { const x = meta(m); const rep = repliesFor(m.id).length; return `
              <div class="ibx-row ${isRead(m) ? "" : "unread"} ${m.status === "new" ? "" : "is-done"} ${st.sel === m.id ? "on" : ""}" data-id="${e(m.id)}" role="option" aria-selected="${st.sel === m.id}" tabindex="-1">
                <label class="ibx-chk" onclick="event.stopPropagation()"><input type="checkbox" data-chk="${e(m.id)}" ${st.checked.has(m.id) ? "checked" : ""}></label>
                ${avatar(who(m))}
                <div class="ibx-rmain">
                  <div class="ibx-r1"><b>${e(who(m))}</b><time>${e(when(m.createdAt))}</time></div>
                  <div class="ibx-r2"><span class="ibx-tag" style="--c:${TYPE_COLOR[m.type]}">${e(T[m.type])}</span><span>${e(subj(m))}</span></div>
                  <div class="ibx-r3">${e(preview(m))}</div>
                  <div class="ibx-r4">${m.status === "new" ? "" : '<span class="ibx-flag done">✓ Done</span>'}${x.replied || rep ? '<span class="ibx-flag rep">↩ Replied</span>' : ""}${x.assignee ? `<span class="ibx-flag">👤 ${e(teamName(x.assignee))}</span>` : ""}${(x.notes || []).length ? `<span class="ibx-flag">📝 ${(x.notes || []).length}</span>` : ""}</div>
                </div>
                <div class="ibx-rtools">
                  <button class="ibx-star ${x.starred ? "on" : ""}" data-star="${e(m.id)}" title="${x.starred ? "Unstar" : "Star"}" aria-label="Star">${x.starred ? "★" : "☆"}</button>
                  <button class="ibx-check ${m.status === "new" ? "" : "on"}" data-done="${e(m.id)}" title="${m.status === "new" ? "Mark done" : "Done · click to reopen"}" aria-label="Done">✓</button>
                  ${x.deleted ? `<button class="ibx-rowbtn" data-restore="${e(m.id)}" title="Restore">↺</button>` : `<button class="ibx-rowbtn ibx-trash" data-trash="${e(m.id)}" title="Delete">🗑</button>`}
                </div>
              </div>`; }).join("") || `<div class="ibx-empty"><b>${st.q ? "No matches" : "All caught up"}</b><span>${st.q ? "Try a different search." : "Nothing in this folder."}</span></div>`}
          </div>
        </section>

        <section class="ibx-read">${cur ? reading(cur) : `<div class="ibx-blank"><div>📬</div><b>Select a message to read</b><span>${count("unread")} unread · ${count("needs")} waiting for a reply</span><small class="muted">Shortcuts: J / K to move · R reply · S star · E archive · D done</small></div>`}</section>
      </div>`;
    $(".ibx-list", host).scrollTop = prevScroll;
    if (cur) $(".ibx-read", host).scrollTop = st.keepReadScroll ? prevRead : 0;
    st.keepReadScroll = false;
    wire(list, cur);
  }

  function reading(m) {
    const T = YBL.INBOX_TYPES, x = meta(m), f = m.fields;
    const reps = repliesFor(m.id);
    const team = YBL.team ? YBL.team() : [];
    const canReply = !!f.email && /@/.test(f.email);
    return `
      <div class="ibx-rtop">
        <button class="ibx-ic ibx-back" id="ibx-back" title="Back to list">←</button>
        ${canReply ? '<button class="btn btn-sm btn-red" data-act="reply">↩ Reply</button>' : ""}
        <button class="btn btn-sm ${m.status === "new" ? "btn-quiet" : "ibx-donebtn"}" data-act="done" title="${m.status === "new" ? "Mark done (D)" : "Done · click to reopen"}">${m.status === "new" ? "✓ Mark done" : "✓ Done"}</button>
        <button class="ibx-ic" data-act="star" title="${x.starred ? "Unstar" : "Star"} (S)">${x.starred ? "★" : "☆"}</button>
        <button class="ibx-ic" data-act="unread" title="Mark unread (U)">●</button>
        <button class="ibx-ic" data-act="archive" title="${x.archived ? "Move to Inbox" : "Archive"} (E)">${x.archived ? "📥" : "🗄"}</button>
        ${x.deleted ? '<button class="btn btn-sm btn-quiet" data-act="restore">↺ Restore</button><button class="btn btn-sm btn-quiet ibx-danger" data-act="purge">Delete forever</button>' : '<button class="btn btn-sm btn-quiet ibx-danger" data-act="delete" title="Move to Deleted">🗑 Delete</button>'}
        <label class="ibx-assign" title="Who's handling this">👤 <select class="input" id="ibx-assignee"><option value="">Unassigned</option>${team.map((t) => `<option value="${e(t.email)}" ${x.assignee === t.email ? "selected" : ""}>${e(teamName(t.email))}${t.email === me() ? " (me)" : ""}</option>`).join("")}</select></label>
      </div>
      ${x.deleted ? `<div class="ibx-banner trash">🗑 In Deleted. Restore it or delete it forever.</div>` : m.status !== "new" || x.replied ? `<div class="ibx-banner ok">${m.status !== "new" ? "✓ Done" : "Open"}${x.replied ? ` · ↩ Replied ${e(when(x.replied.at, true))}${x.replied.by ? ` by ${e(teamName(x.replied.by))}` : ""}` : ""}</div>` : ""}
      <article class="ibx-mail">
        <h2>${e(subj(m))}</h2>
        <div class="ibx-from">${avatar(who(m), true)}<div><b>${e(who(m))}</b>${f.org ? ` <span class="muted">· ${e(f.org)}</span>` : ""}<br>
          ${f.email ? `<a href="mailto:${e(f.email)}" class="ibx-addr">${e(f.email)}</a>` : '<span class="muted">No email given</span>'}${f.phone ? ` · <a href="tel:${e(String(f.phone).replace(/[^\d+]/g, ""))}">${e(f.phone)}</a>` : ""}</div>
          <div class="ibx-when"><span class="ibx-tag" style="--c:${TYPE_COLOR[m.type]}">${e(T[m.type])}</span><time>${e(when(m.createdAt, true))}</time></div></div>
        ${f.message ? `<div class="ibx-body">${e(f.message).replace(/\n/g, "<br>")}</div>` : ""}
        <dl class="ibx-fields">${pub(m).filter(([k]) => !["name", "org", "email", "phone", "message"].includes(k)).map(([k, v]) => `<div><dt>${e(LABEL[k] || k)}</dt><dd>${e(Array.isArray(v) ? v.join(", ") : v === true ? "Yes" : v)}</dd></div>`).join("")}</dl>
        ${f.email ? `<div class="ibx-quick"><button class="ibx-pill" data-copy="${e(f.email)}">Copy email</button>${f.phone ? `<button class="ibx-pill" data-copy="${e(f.phone)}">Copy phone</button>` : ""}<a class="ibx-pill" href="#people?q=${encodeURIComponent(f.email)}">Find in People</a></div>` : ""}
      </article>

      ${reps.length ? `<div class="ibx-thread">${reps.map((r) => `<div class="ibx-sent ${r.status}">
          <div class="ibx-from"><img class="ibx-av ibx-logo" src="assets/logo-ybl.png" alt=""><div><b>Young Born Leaders</b> <span class="muted">replied · sent by ${e(teamName(r.sent_by))}</span><br><small class="muted">To ${e((r.result && r.result.to) || f.email)}</small></div>
          <div class="ibx-when"><span class="ibx-st s-${e(r.status)}">${{ pending: "Sending…", sending: "Sending…", sent: "✓ Sent", error: "Not sent" }[r.status] || e(r.status)}</span><time>${e(when(r.created_at, true))}</time></div></div>
          <div class="ibx-body"><b class="ibx-rsub">${e(r.subject)}</b><br>${e(r.body).replace(/\n/g, "<br>")}</div>${SIG_HTML}
          ${r.status === "error" ? `<p class="form-error" style="margin:8px 0 0">${e((r.result && r.result.error) || "Couldn't send.")} <button class="btn btn-sm btn-quiet" data-retry="${r.id}">Edit &amp; resend</button></p>` : ""}
        </div>`).join("")}</div>` : ""}

      ${st.compose ? composer(m) : canReply ? `<button class="ibx-replybox" data-act="reply"><span>${avatar(teamName(me()))}</span> Reply to ${e(String(who(m)).split(/\s/)[0])}…</button>` : `<p class="muted ibx-noreply">No email address on this message, so there's nothing to reply to.${f.phone ? " Call or text the phone number above." : ""}</p>`}

      <section class="ibx-notes"><h4>Team notes <small class="muted">Only staff see these</small></h4>
        ${(x.notes || []).map((n, i) => `<div class="ibx-note">${avatar(teamName(n.by))}<div><b>${e(teamName(n.by))}</b> <small class="muted">${e(when(n.at, true))}</small>${n.by === me() ? ` <button class="ibx-link" data-delnote="${i}">Remove</button>` : ""}<p>${e(n.text).replace(/\n/g, "<br>")}</p></div></div>`).join("")}
        <div class="ibx-addnote"><textarea class="input" id="ibx-note" rows="2" placeholder="Add a note for the team (e.g. “Called back, sending forms Friday”)"></textarea><button class="btn btn-sm btn-quiet" id="ibx-note-add">Add note</button></div>
      </section>`;
  }

  const SIGN_OFF = () => "\n\nWarm regards,";
  const SIG_HTML = '<div class="ibx-sig"><img src="assets/logo-ybl.png" alt=""><div><b>The Young Born Leaders Team</b><i>Influence the Culture, Change the World.</i><span>ybleaders.org · ybleaders29@gmail.com · @yb.leaders · Pittsburgh, PA</span></div></div>';
  function templates(m) {
    const first = String(m.fields.name || "").trim().split(/\s+/)[0] || "there";
    return {
      "Thanks for reaching out": `Hi ${first},\n\nThank you for reaching out to Young Born Leaders. We got your message and ${m.fields.topic ? `will follow up about “${m.fields.topic}”` : "will follow up"} shortly.`,
      "Volunteer: next steps": `Hi ${first},\n\nThank you for signing up to volunteer with Young Born Leaders! We'd love to have you. Our next step is a quick 15-minute call to learn about your interests and availability. What days and times work best for you this week?`,
      "Partner: set up a meeting": `Hi ${first},\n\nThank you for your interest in partnering with Young Born Leaders${m.fields.org ? ` and ${m.fields.org}` : ""}. We'd love to set up a short meeting to talk about how we can work together. Could you share a few times that work for you?`,
      "Donation: thank you": `Hi ${first},\n\nThank you so much for your generous support of Young Born Leaders. Your gift directly supports leadership, academic and athletic programs for Pittsburgh youth and their families.\n\nYou can give or check our campaign progress anytime at https://ybleaders.org/donate`,
      "Programs: how to register": `Hi ${first},\n\nThanks for your interest in our programs! You can see every program and register at https://ybleaders.org/programs. Family Services are open now. Youth programs open for registration soon, and you can follow @yb.leaders on Instagram for dates.`,
    };
  }
  function composer(m) {
    const d = st.draft[m.id] || (st.draft[m.id] = { subject: /^re:/i.test(subj(m)) ? subj(m) : "Re: " + subj(m), body: "", cc: false });
    return `<div class="ibx-compose" id="ibx-compose" data-no-live>
      <div class="ibx-cline"><span>To</span><b>${e(who(m))} &lt;${e(m.fields.email)}&gt;</b></div>
      <div class="ibx-cline"><span>Subject</span><input class="input" id="ibx-subj" value="${e(d.subject)}" maxlength="300"></div>
      <div class="ibx-ctools"><select class="input" id="ibx-tpl"><option value="">Quick reply…</option>${Object.keys(templates(m)).map((k) => `<option>${e(k)}</option>`).join("")}</select><span class="muted">The YBL team signature and logo are added automatically.</span></div>
      <textarea class="input" id="ibx-body" rows="9" placeholder="Write your reply…">${e(d.body)}</textarea>
      <div class="ibx-cfoot">
        <button class="btn btn-red" id="ibx-send">Send ➤</button>
        <label class="ibx-opt"><input type="checkbox" id="ibx-cc" ${d.cc ? "checked" : ""}> Send me a copy</label>
        <label class="ibx-opt"><input type="checkbox" id="ibx-markdone" ${d.keep ? "" : "checked"}> Mark done after sending</label>
        <button class="btn btn-sm btn-quiet" id="ibx-discard" style="margin-left:auto">Discard</button>
      </div>
      <div class="ibx-sig">${'<img src="assets/logo-ybl.png" alt="">'}<div><b>The Young Born Leaders Team</b><i>Influence the Culture, Change the World.</i><span>ybleaders.org · ybleaders29@gmail.com · @yb.leaders</span></div></div>
      <small class="muted">Sent as <b>Young Born Leaders</b> (the team, not you personally). Replies come back to the team inbox, ybleaders29@gmail.com. ⌘/Ctrl + Enter sends.</small>
      ${st.repliesError === "setup" ? '<p class="form-error">Replies need a one-time database setup (inbox_replies). Ask Mo.</p>' : ""}
    </div>`;
  }

  /* -------------------- actions -------------------- */
  function open(id, fromKey) {
    st.sel = id; st.compose = false; st.mobileRead = true;
    const m = YBL.inbox().find((x) => x.id === id);
    if (m && !isRead(m)) setMeta(m, { read: true }); // triggers route() → render()
    render();
    if (fromKey) { const row = $(`.ibx-row[data-id="${CSS.escape(id)}"]`, host); if (row) row.scrollIntoView({ block: "nearest" }); }
  }
  function act(m, a) {
    const x = meta(m);
    if (a === "reply") { st.compose = true; render(); setTimeout(() => { const b = $("#ibx-body"); if (b) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); } }, 30); return; }
    if (a === "star") setMeta(m, { starred: !x.starred });
    if (a === "unread") { setMeta(m, { read: false }); st.sel = null; st.mobileRead = false; }
    if (a === "archive") { setMeta(m, { archived: !x.archived }); toast(x.archived ? "Moved to Inbox" : "Archived"); next(m.id); }
    if (a === "done") { const wasOpen = m.status === "new"; YBL.updateInbox(m.id, { status: wasOpen ? "done" : "new" }); toast(wasOpen ? "✓ Marked done" : "Reopened"); }
    if (a === "delete") { next(m.id); setMeta(m, { deleted: YBL.localISO() }); toast("Moved to Deleted"); }
    if (a === "restore") { setMeta(m, { deleted: "" }); toast("Restored to Inbox"); next(m.id); }
    if (a === "purge") { if (!confirm(`Delete this ${YBL.INBOX_TYPES[m.type].toLowerCase()} from ${who(m)} forever? This can't be undone.`)) return; next(m.id); YBL.deleteInbox(m.id); toast("Deleted forever"); }
    render();
  }
  function next(id) { const l = visible(); const i = l.findIndex((x) => x.id === id); const n = l[i + 1] || l[i - 1]; st.sel = n && n.id !== id ? n.id : null; st.compose = false; }

  async function send(m) {
    const subject = $("#ibx-subj").value.trim(), text = $("#ibx-body").value.trim();
    if (!text) return toast("Write a reply first.");
    if (!subject) return toast("Add a subject.");
    const body = text + (/(best|thanks|thank you|sincerely|regards|cheers),?\s*\n/i.test(text.slice(-80)) ? "" : SIGN_OFF());
    const c = db();
    const btn = $("#ibx-send"); btn.disabled = true; btn.textContent = "Sending…";
    if (!c) { toast("Replies send from the live console (ybleaders.org/admin)."); btn.disabled = false; btn.textContent = "Send ➤"; return; }
    const { data, error } = await c.from("inbox_replies").insert({ inbox_id: m.id, subject, body, cc_me: $("#ibx-cc").checked }).select("id").single();
    if (error) { btn.disabled = false; btn.textContent = "Send ➤"; return toast(/relation|does not exist|schema cache/i.test(error.message) ? "Replies need a one-time database setup. Ask Mo." : "Couldn't send: " + error.message); }
    const markDone = $("#ibx-markdone").checked;
    delete st.draft[m.id]; st.compose = false;
    (st.replies = st.replies || []).push({ id: data.id, inbox_id: m.id, subject, body, sent_by: me(), status: "pending", created_at: new Date().toISOString() });
    setMeta(m, { replied: { at: YBL.localISO(), by: me() }, read: true });
    if (markDone && m.status === "new") YBL.updateInbox(m.id, { status: "done" });
    st.keepReadScroll = true; render();
    // Watch the send result (the database hands it to the email function within a few seconds)
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const { data: row } = await c.from("inbox_replies").select("status,result").eq("id", data.id).maybeSingle();
      if (row && (row.status === "sent" || row.status === "error")) {
        const local = st.replies.find((r) => r.id === data.id); if (local) Object.assign(local, row);
        toast(row.status === "sent" ? `Reply sent to ${m.fields.email}` : "Reply not sent: " + ((row.result && row.result.error) || "error"));
        st.keepReadScroll = true; render(); return;
      }
    }
    toast("Still sending… it will show as Sent shortly.");
  }

  function wire(list, cur) {
    const v = host;
    $$(".ibx-nav [data-f]", v).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); st.folder = a.dataset.f; st.checked.clear(); st.mobileRead = false; render(); }));
    $$(".ibx-nav [data-t]", v).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); st.type = a.dataset.t; st.checked.clear(); st.mobileRead = false; render(); }));
    const q = $("#ibx-q", v);
    q.oninput = () => { st.q = q.value; const pos = q.selectionStart; render(); const q2 = $("#ibx-q"); q2.focus(); q2.setSelectionRange(pos, pos); };
    $$(".ibx-row", v).forEach((r) => (r.onclick = () => open(r.dataset.id)));
    $$("[data-star]", v).forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); const m = YBL.inbox().find((x) => x.id === b.dataset.star); setMeta(m, { starred: !meta(m).starred }); render(); }));
    $$("[data-done]", v).forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); const m = YBL.inbox().find((x) => x.id === b.dataset.done); const wasOpen = m.status === "new"; YBL.updateInbox(m.id, { status: wasOpen ? "done" : "new" }); toast(wasOpen ? "✓ Marked done" : "Reopened"); render(); }));
    $$("[data-trash]", v).forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); const m = YBL.inbox().find((x) => x.id === b.dataset.trash); if (st.sel === m.id) next(m.id); setMeta(m, { deleted: YBL.localISO() }); toast("Moved to Deleted"); render(); }));
    $$("[data-restore]", v).forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); const m = YBL.inbox().find((x) => x.id === b.dataset.restore); setMeta(m, { deleted: "" }); if (st.sel === m.id) st.sel = null; toast("Restored to Inbox"); render(); }));
    const et = $("#ibx-empty-trash", v);
    if (et) et.onclick = () => { if (!confirm(`Delete all ${list.length} item${list.length === 1 ? "" : "s"} in Deleted forever? This can't be undone.`)) return; list.forEach((m) => YBL.deleteInbox(m.id)); st.sel = null; toast("Deleted folder emptied"); render(); };
    $$("[data-chk]", v).forEach((c) => (c.onchange = () => { c.checked ? st.checked.add(c.dataset.chk) : st.checked.delete(c.dataset.chk); render(); }));
    $("#ibx-all", v).onchange = (ev) => { st.checked = new Set(ev.target.checked ? list.map((m) => m.id) : []); render(); };
    $$("[data-bulk]", v).forEach((b) => (b.onclick = () => {
      const ids = [...st.checked], k = b.dataset.bulk;
      if (k === "purge" && !confirm(`Delete ${ids.length} item${ids.length === 1 ? "" : "s"} forever? This can't be undone.`)) return;
      ids.forEach((id) => { const m = YBL.inbox().find((x) => x.id === id); if (!m) return;
        if (k === "read" || k === "unread") setMeta(m, { read: k === "read" });
        if (k === "done") YBL.updateInbox(id, { status: "done" });
        if (k === "archive") setMeta(m, { archived: true });
        if (k === "delete") setMeta(m, { deleted: YBL.localISO() });
        if (k === "restore") setMeta(m, { deleted: "" });
        if (k === "purge") YBL.deleteInbox(id); });
      if (ids.includes(st.sel) && ["archive", "delete", "restore", "purge"].includes(k)) st.sel = null;
      st.checked.clear(); toast({ read: "Marked read", unread: "Marked unread", done: "✓ Marked done", archive: "Archived", delete: "Moved to Deleted", restore: "Restored", purge: "Deleted forever" }[k]); render();
    }));
    $("#ibx-export", v).onclick = () => {
      if (!list.length) return toast("Nothing to export.");
      const keys = [...new Set(list.flatMap((m) => pub(m).map(([k]) => k)))];
      const esc = (x) => { x = Array.isArray(x) ? x.join("; ") : x == null ? "" : String(x); return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
      const rows = [["Type", "Status", "Received", "Assigned to", "Replied", ...keys.map((k) => LABEL[k] || k)], ...list.map((m) => [YBL.INBOX_TYPES[m.type], m.status === "new" ? "Open" : "Done", m.createdAt, teamName(meta(m).assignee), meta(m).replied ? "Yes" : "", ...keys.map((k) => m.fields[k])])];
      YBL.download(`ybl-inbox-${st.folder}-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((r) => r.map(esc).join(",")).join("\n"));
    };
    const em = $("#ibx-emails", v);
    if (em) em.onclick = async () => { const l = [...new Set(YBL.inbox().filter((m) => m.type === "newsletter").map((m) => m.fields.email).filter(Boolean))]; if (!l.length) return toast("No newsletter signups yet."); try { await navigator.clipboard.writeText(l.join(", ")); toast(`Copied ${l.length} emails`); } catch (x) { window.prompt("Emails:", l.join(", ")); } };
    if (!cur) return;
    $$("[data-act]", v).forEach((b) => (b.onclick = () => act(YBL.inbox().find((x) => x.id === cur.id), b.dataset.act)));
    $("#ibx-back", v).onclick = () => { st.mobileRead = false; render(); };
    $("#ibx-assignee", v).onchange = (ev) => { setMeta(cur, { assignee: ev.target.value || "" }); toast(ev.target.value ? `Assigned to ${teamName(ev.target.value)}` : "Unassigned"); st.keepReadScroll = true; render(); };
    $$("[data-copy]", v).forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast("Copied"); } catch (x) { window.prompt("Copy:", b.dataset.copy); } }));
    $("#ibx-note-add", v).onclick = () => { const t = $("#ibx-note").value.trim(); if (!t) return; setMeta(cur, { notes: [...(meta(cur).notes || []), { by: me(), at: YBL.localISO(), text: t.slice(0, 2000) }] }); st.keepReadScroll = true; render(); };
    $$("[data-delnote]", v).forEach((b) => (b.onclick = () => { const n = [...(meta(cur).notes || [])]; n.splice(Number(b.dataset.delnote), 1); setMeta(cur, { notes: n }); st.keepReadScroll = true; render(); }));
    $$("[data-retry]", v).forEach((b) => (b.onclick = () => { const r = repliesFor(cur.id).find((x) => String(x.id) === b.dataset.retry); st.draft[cur.id] = { subject: r.subject, body: r.body, cc: false }; st.compose = true; render(); }));
    if (st.compose) {
      const d = st.draft[cur.id];
      $("#ibx-subj", v).oninput = (ev) => (d.subject = ev.target.value);
      $("#ibx-body", v).oninput = (ev) => (d.body = ev.target.value);
      $("#ibx-cc", v).onchange = (ev) => (d.cc = ev.target.checked);
      $("#ibx-markdone", v).onchange = (ev) => (d.keep = !ev.target.checked);
      $("#ibx-tpl", v).onchange = (ev) => { const t = templates(cur)[ev.target.value]; if (!t) return; const b = $("#ibx-body"); if (b.value.trim() && !confirm("Replace what you've written with this quick reply?")) { ev.target.value = ""; return; } b.value = d.body = t; b.focus(); };
      $("#ibx-send", v).onclick = () => send(cur);
      $("#ibx-discard", v).onclick = () => { if ((d.body || "").trim() && !confirm("Discard this reply?")) return; delete st.draft[cur.id]; st.compose = false; render(); };
      $("#ibx-body", v).onkeydown = (ev) => { if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") { ev.preventDefault(); send(cur); } };
    }
  }

  // Keyboard shortcuts (only while Inbox is on screen and not typing)
  document.addEventListener("keydown", (ev) => {
    if (!host || !document.body.contains(host) || !$(".ibx", host)) return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const typing = /input|textarea|select/i.test((document.activeElement || {}).tagName || "");
    if (ev.key === "Escape") { if (typing) document.activeElement.blur(); else if (st.compose) { st.compose = false; render(); } else if (st.sel) { st.sel = null; st.mobileRead = false; render(); } return; }
    if (typing || document.querySelector(".modal-bg, .drawer.open")) return;
    const l = visible(), i = l.findIndex((m) => m.id === st.sel), cur = l[i];
    if (ev.key === "/") { ev.preventDefault(); $("#ibx-q").focus(); }
    else if (ev.key === "j" || ev.key === "ArrowDown") { ev.preventDefault(); const n = l[Math.min(l.length - 1, i + 1)]; if (n) open(n.id, true); }
    else if (ev.key === "k" || ev.key === "ArrowUp") { ev.preventDefault(); const n = l[Math.max(0, i - 1)]; if (n) open(n.id, true); }
    else if (cur && ev.key === "r" && cur.fields.email) { ev.preventDefault(); act(cur, "reply"); }
    else if (cur && ev.key === "s") act(cur, "star");
    else if (cur && ev.key === "e") act(cur, "archive");
    else if (cur && ev.key === "u") act(cur, "unread");
    else if (cur && ev.key === "d") act(cur, "done");
    else if (cur && (ev.key === "Delete" || ev.key === "Backspace")) act(cur, "delete");
  });

  window.YBLInbox = { render(view) { render(view); loadReplies(); }, refresh: () => render() };
})();
