/* Young Born Leaders — cloud mode (Supabase).
 * Loaded after store.js. When assets/config.js is present, this swaps the browser-only
 * accounts and data for Supabase Auth + database, keeping the same YBL.* API the pages use.
 * Security is enforced by the database rules in supabase/schema.sql (RLS), not by this file. */
(function () {
  if (!window.YBL || !YBL.CLOUD) return;
  const cfg = window.YBL_CONFIG;
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
  });
  const S = () => YBL.state;
  const J = JSON.stringify;
  const changed = () => window.dispatchEvent(new CustomEvent("ybl:change"));
  const hashStaff = YBL.isStaff; // hashed staff list in store.js: used only to pre-check an email before sign-in
  const localEnrolled = YBL.enrolled;
  const localStat = YBL.statValue;

  let me = null;          // signed-in account (same shape as local accounts)
  let draftTimer = null, draftDirty = false;
  function flushDraft() {
    clearTimeout(draftTimer);
    if (!draftDirty || !me) return;
    draftDirty = false;
    sb.from("profiles").update({ drafts: me.drafts || {} }).eq("id", me.id).then(({ error }) => { if (error) console.warn("draft not saved", error.message); });
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushDraft(); });
  let staff = false;      // server answer from is_staff()
  let owner = false;      // is_owner(): Mo + the YBL Gmail approve/deny staff sign-ups
  let myReq = null;       // signed-in non-staff: status of their admin-access request (Pending/Denied) or null
  let pendingReq = 0;     // staff: number of access requests waiting
  let team = [];          // staff: everyone on the staff list {email, name, title, role}
  let stats = { programs: {}, youth: 0, families: 0 };
  let canSync = false;    // staff writes only after a clean load, so a failed load can't overwrite the database
  let authNotice = "";
  const snap = { programs: new Map(), events: new Map(), registrations: new Map(), inbox: new Map(), site: null, collections: new Map(), records: new Map() };
  let wsOK = false; // workspace tables exist (supabase/migrations/2026-11-26-workspace.sql)

  function friendly(x) {
    const m = (x && x.message) || String(x || "");
    if (/invalid login/i.test(m)) return "That email and password don't match our records.";
    if (/email not confirmed/i.test(m)) return "Please confirm your email first: open the link we sent you, then sign in.";
    if (/rate limit|too many/i.test(m)) return "Too many emails were sent just now. Please wait a few minutes and try again.";
    if (/error sending/i.test(m)) return "We couldn't send the email right now. Please try again later or contact YBL.";
    if (/password/i.test(m) && /(at least|short|weak)/i.test(m)) return "Password must be at least 8 characters.";
    if (/same.*password|different from the old/i.test(m)) return "Choose a password you haven't used here before.";
    if (/failed to fetch|network/i.test(m)) return "We couldn't reach the server. Check your connection and try again.";
    return m || "Something went wrong. Please try again.";
  }
  const fail = (x) => new Error(friendly(x));
  const saveFail = (x) => { console.error("YBL save failed", x); if (window.toast) toast("Couldn't save to the database: " + friendly(x)); };

  /* ---------- row <-> record mapping ---------- */
  const toAcct = (p, extra = {}) => ({ id: p.id, email: p.email, first: p.first_name || "", last: p.last_name || "", phone: p.phone || "", role: p.role || "parent", dob: p.dob || "", rsvps: p.rsvps || [], goal: p.goal || "", profileViewed: !!p.profile_viewed, createdAt: p.created_at, children: [], drafts: p.drafts || {}, parentEmail: p.parent_email || "", childId: p.child_id || "", ...extra });
  const regFromRow = (row) => ({ ...row.data, id: row.id, status: row.status || row.data.status });
  const regToRow = (r) => ({ id: r.id, account_email: r.accountEmail || null, family_email: r.familyEmail || null, unit_id: r.unitId || null, program_id: r.programId || null, status: r.status || "Pending", type: r.type || null, data: r, sign_token: (r.agreements && r.agreements.guardian && r.agreements.guardian.token) || null });
  const inboxRow = (m) => ({ id: m.id, type: m.type, status: m.status, fields: m.fields || {} });
  const progRows = () => S().programs.map((p, i) => ({ id: p.id, data: p, sort: i }));
  const eventRows = () => S().events.map((ev) => ({ id: ev.id, data: ev }));
  const colRows = () => S().collections.map((c, i) => ({ id: c.id, data: c, sort: c.sort != null ? c.sort : i }));
  const recRow = (r) => ({ id: r.id, collection: r.collection, status: r.status || null, data: r });
  const mapOf = (rows) => new Map(rows.map((r) => [String(r.id), J(r)]));

  /* ---------- loading ---------- */
  async function loadPublic() {
    const [p, ev, site, st] = await Promise.all([
      sb.from("programs").select("id,data,sort").order("sort"),
      sb.from("events").select("id,data"),
      sb.from("site_content").select("data").eq("id", 1).maybeSingle(),
      sb.rpc("public_stats"),
    ]);
    const bad = [p, ev, site].find((x) => x.error);
    if (bad) throw bad.error;
    // Empty tables keep the built-in defaults; the first staff sign-in saves them to the database.
    if (p.data.length) { S().programs = p.data.map((r) => r.data); snap.programs = mapOf(progRows()); }
    if (ev.data.length) { S().events = ev.data.map((r) => r.data); snap.events = mapOf(eventRows()); }
    if (site.data) { S().site = site.data.data; snap.site = J(S().site); }
    if (st.data) stats = st.data;
    // Workspace collections (public: forms need the field list). Missing table = migration not run yet.
    const col = await sb.from("collections").select("id,data,sort").order("sort");
    if (col.error) { console.warn("Workspace tables not set up yet", col.error.message); wsOK = false; }
    else {
      wsOK = true;
      if (col.data.length) {
        S().collections = col.data.map((r) => r.data);
        snap.collections = mapOf(colRows());
        YBL.ensureWorkspace(S()); // adds new built-in collections; staff sync saves them
      }
    }
  }

  async function loadUser(user) {
    const email = String(user.email || "").toLowerCase();
    const meta = user.user_metadata || {};
    const [prof, isS, kids, regs] = await Promise.all([
      sb.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      sb.rpc("is_staff"),
      sb.from("children").select("id,data").eq("owner", user.id).order("created_at"),
      sb.from("registrations").select("*").order("created_at"),
    ]);
    staff = !!isS.data;
    owner = false; myReq = null; pendingReq = 0;
    if (staff) {
      const [ow, pr, tm] = await Promise.all([sb.rpc("is_owner"), sb.from("staff_requests").select("email").eq("status", "Pending"), sb.from("staff").select("*").order("added_at")]);
      owner = !!ow.data; pendingReq = (pr.data || []).length; team = tm.data || [];
    } else {
      const rq = await sb.from("staff_requests").select("status").eq("email", email).maybeSingle();
      myReq = rq.data ? rq.data.status : null;
      // Signed up through the staff form → ask for access automatically once the email is confirmed
      if (!myReq && meta.role === "staff") {
        const r = await sb.rpc("request_staff_access", { p_name: [meta.first, meta.last].filter(Boolean).join(" "), p_phone: meta.phone || "", p_note: "" });
        if (!r.error) myReq = r.data;
      }
    }
    let p = prof.data;
    if (!p) {
      p = { id: user.id, email, first_name: meta.first || "", last_name: meta.last || "", phone: meta.phone || "", role: meta.role === "participant" ? "participant" : "parent" };
      const ins = await sb.from("profiles").insert(p);
      if (ins.error) console.error(ins.error);
    }
    me = toAcct(p, { email, role: meta.role === "staff" ? "staff" : p.role || "parent" });
    me.children = (kids.data || []).map((k) => ({ ...k.data, id: k.id }));
    S().accounts = { [email]: me };
    S().registrations = (regs.data || []).map(regFromRow);
    snap.registrations = mapOf(S().registrations.map(regToRow));
    S().inbox = [];
    if (staff) {
      const [profs, ib] = await Promise.all([
        sb.from("profiles").select("*"),
        sb.from("inbox").select("*").order("created_at", { ascending: false }),
      ]);
      (profs.data || []).forEach((x) => { if (x.email !== email) S().accounts[x.email] = toAcct(x); });
      S().inbox = (ib.data || []).map((m) => ({ id: m.id, type: m.type, status: m.status, fields: m.fields || {}, createdAt: YBL.localISO(new Date(m.created_at)) }));
      snap.inbox = mapOf(S().inbox.map(inboxRow));
      if (wsOK) {
        const recs = await sb.from("records").select("id,collection,status,data,created_at");
        if (recs.error) console.error(recs.error);
        // Rows saved by the site hold the whole record; rows added in SQL (starting data) hold just the fields.
        S().records = (recs.data || []).map((x) => {
          const whole = x.data && typeof x.data.data === "object" && x.data.data !== null;
          const base = whole ? x.data : { data: x.data || {} };
          return { notes: [], ...base, id: x.id, collection: x.collection, status: x.status, createdAt: base.createdAt || YBL.localISO(new Date(x.created_at)) };
        });
        snap.records = mapOf(S().records.map(recRow));
      }
      if (canSync) await sync(); // first staff sign-in saves the default programs, events and website content
      if (wsOK) goLive();
    }
  }

  function clearUser() {
    me = null; staff = false; owner = false; myReq = null; pendingReq = 0; team = [];
    if (live) { sb.removeChannel(live); live = null; }
    S().accounts = {}; S().registrations = []; S().inbox = [];
    snap.registrations = new Map(); snap.inbox = new Map();
    S().records = []; snap.records = new Map();
  }

  /* ---------- live: hear about teammates' changes the moment they're saved ---------- */
  let live = null, liveT = null;
  function goLive() {
    if (live) return;
    live = sb.channel("ybl-records")
      .on("postgres_changes", { event: "*", schema: "public", table: "records" }, () => {
        clearTimeout(liveT);
        liveT = setTimeout(() => YBL.refreshRecords().then((t) => { if (t) window.dispatchEvent(new CustomEvent("ybl:live")); }).catch(() => {}), 600);
      })
      .subscribe();
  }

  /* ---------- staff saves: send only what changed ---------- */
  let timer = null, chain = Promise.resolve();
  YBL.cloudSave = () => {
    if (!staff || !canSync) return;
    clearTimeout(timer);
    timer = setTimeout(() => { chain = chain.then(sync).catch(saveFail); }, 250);
  };
  async function sync() {
    const jobs = [];
    const stamp = new Date().toISOString();
    const diff = (key, table, rows) => {
      const cur = mapOf(rows);
      const up = rows.filter((r) => snap[key].get(String(r.id)) !== cur.get(String(r.id)));
      const del = [...snap[key].keys()].filter((id) => !cur.has(id));
      if (up.length) {
        const payload = table === "inbox" ? up : up.map((r) => ({ ...r, updated_at: stamp }));
        jobs.push(sb.from(table).upsert(payload).then(({ error }) => { if (error) return saveFail(error); up.forEach((r) => snap[key].set(String(r.id), cur.get(String(r.id)))); }));
      }
      if (del.length) jobs.push(sb.from(table).delete().in("id", del).then(({ error }) => { if (error) return saveFail(error); del.forEach((id) => snap[key].delete(id)); }));
    };
    diff("programs", "programs", progRows());
    diff("events", "events", eventRows());
    diff("registrations", "registrations", S().registrations.map(regToRow));
    diff("inbox", "inbox", S().inbox.map(inboxRow));
    if (wsOK) { diff("collections", "collections", colRows()); diff("records", "records", S().records.map(recRow)); }
    const siteJ = J(S().site);
    // Website content is one shared document. A tab only writes the sections (team, campaign, contact…) it changed
    // since it loaded, on top of the latest saved copy, so an older tab can't put back old photos or remove the campaign.
    if (siteJ !== snap.site) jobs.push((async () => {
      const base = snap.site ? JSON.parse(snap.site) : null, mine = JSON.parse(siteJ);
      const cur = await sb.from("site_content").select("data").eq("id", 1).maybeSingle();
      if (cur.error) return saveFail(cur.error);
      const server = (cur.data && cur.data.data) || null;
      let merged = mine;
      if (base && server) {
        merged = { ...server };
        for (const k of new Set([...Object.keys(base), ...Object.keys(mine)])) {
          if (J(mine[k]) === J(base[k])) continue;
          if (mine[k] === undefined) delete merged[k]; else merged[k] = mine[k];
        }
      }
      const { error } = await sb.from("site_content").upsert({ id: 1, data: merged, updated_at: stamp });
      if (error) return saveFail(error);
      // Bring this tab up to date with what others saved (sections not edited here meanwhile).
      const live = S().site;
      for (const k of new Set([...Object.keys(merged), ...Object.keys(live)])) {
        if (J(live[k]) !== J(mine[k])) continue;
        if (merged[k] === undefined) delete live[k]; else live[k] = merged[k];
      }
      snap.site = J(merged);
    })());
    await Promise.all(jobs);
  }

  /* ---------- accounts ---------- */
  Object.assign(YBL, {
    currentAccount: () => me,
    isStaff(a = me) {
      if (!a) return false;
      if (me && String(a.email).toLowerCase() === me.email) return staff;
      return hashStaff.call(YBL, a);
    },
    authNotice: () => { const n = authNotice; authNotice = ""; return n; },
    isOwner: () => staff && owner,
    staffRequestStatus: () => myReq,
    pendingStaffRequests: () => pendingReq,
    async requestStaffAccess(note = "") {
      if (!me) throw new Error("Please sign in first.");
      const { data, error } = await sb.rpc("request_staff_access", { p_name: [me.first, me.last].filter(Boolean).join(" "), p_phone: me.phone || "", p_note: String(note || "") });
      if (error) throw fail(error);
      myReq = data;
      return data;
    },
    async checkStaffAccess() { const { data } = await sb.auth.getSession(); if (data.session) await loadUser(data.session.user); changed(); return staff; },
    async teamList() {
      const [s, r] = await Promise.all([sb.from("staff").select("*").order("added_at"), sb.from("staff_requests").select("*").order("created_at", { ascending: false })]);
      if (s.error) throw fail(s.error);
      const requests = r.data || [];
      pendingReq = requests.filter((x) => x.status === "Pending").length;
      return { staff: s.data || [], requests };
    },
    async decideStaff(email, approve) {
      const { data, error } = await sb.rpc("decide_staff_request", { p_email: email, p_approve: !!approve });
      if (error) throw fail(error);
      return data;
    },
    team: () => team.map((t) => ({ email: t.email, name: t.name || t.email, title: t.title || "", role: t.role || "staff", photo: t.photo || "", phone: t.phone || "" })),
    // p = { name, title, photo?, phone? } (photo/phone undefined = unchanged, "" = remove)
    async updateStaffProfile(email, p) {
      const { error } = await sb.rpc("update_staff_profile", { p_email: email, p_name: p.name, p_title: p.title, p_photo: p.photo === undefined ? null : p.photo, p_phone: p.phone === undefined ? null : p.phone });
      if (error) throw fail(error);
      const t = team.find((x) => x.email === email);
      if (t) { t.name = p.name || t.name; t.title = p.title; if (p.photo !== undefined) t.photo = p.photo; if (p.phone !== undefined) t.phone = p.phone; }
      changed();
    },
    // Email a teammate about a task (supabase/functions/task-notify). Never throws: returns {sent, reason}.
    async notifyTask(id, kind = "assigned", to = "", text = "") {
      const wait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
      try {
        console.info("[YBL email] preparing", kind, "→", to || "(task default)", id);
        // Make sure the task itself is saved first, but never wait forever
        await wait(chain, 5000);
        await wait(sync(), 8000);
        const { data: sess } = await sb.auth.getSession();
        if (!sess.session) return { sent: false, reason: "You're signed out. Sign in again and resend." };
        const res = await fetch(`${cfg.supabaseUrl}/functions/v1/task-notify`, {
          method: "POST",
          headers: { "content-type": "application/json", apikey: cfg.supabaseKey, Authorization: `Bearer ${sess.session.access_token}` },
          body: JSON.stringify({ id, kind, to, text }),
        });
        let data = null; try { data = await res.json(); } catch (x) { data = null; }
        console.info("[YBL email] result", res.status, data);
        if (!res.ok) return { sent: false, reason: (data && (data.reason || data.error || data.message)) || `Email sender answered ${res.status}` };
        return data || { sent: false, reason: "No answer from the email sender." };
      } catch (x) { console.error("[YBL email] failed", x); return { sent: false, reason: friendly(x) }; }
    },
    // Pull teammates' changes (new tasks, status moves) without touching anything you haven't saved yet
    async refreshRecords() {
      if (!staff || !wsOK || !canSync) return false;
      clearTimeout(timer); chain = chain.then(sync).catch(saveFail); await chain; // push your own pending saves/deletes first
      const res = await sb.from("records").select("id,collection,status,data,created_at");
      if (res.error) return false;
      const remote = new Map((res.data || []).map((x) => {
        const whole = x.data && typeof x.data.data === "object" && x.data.data !== null;
        const base = whole ? x.data : { data: x.data || {} };
        const r = { notes: [], ...base, id: x.id, collection: x.collection, status: x.status, createdAt: base.createdAt || YBL.localISO(new Date(x.created_at)) };
        return [r.id, r];
      }));
      let touched = false;
      const local = S().records;
      const dirty = (r) => snap.records.get(String(r.id)) !== J(recRow(r));
      for (let i = local.length - 1; i >= 0; i--) {
        const r = local[i], rem = remote.get(r.id);
        if (dirty(r)) { remote.delete(r.id); continue; }
        if (!rem) { if (snap.records.has(String(r.id))) { local.splice(i, 1); snap.records.delete(String(r.id)); touched = true; } continue; }
        const rj = J(recRow(rem));
        if (rj !== snap.records.get(String(r.id))) { local[i] = rem; snap.records.set(String(r.id), rj); touched = true; }
        remote.delete(r.id);
      }
      // A row we knew about but no longer have locally = deleted here and still being removed: don't bring it back
      remote.forEach((rem) => { if (snap.records.has(String(rem.id))) return; local.push(rem); snap.records.set(String(rem.id), J(recRow(rem))); touched = true; });
      if (touched) changed();
      return touched;
    },
    async removeStaff(email) {
      const { error } = await sb.rpc("remove_staff", { p_email: email });
      if (error) throw fail(error);
    },

    // Returns the account, or throws an error with .confirm = true when the email must be confirmed first.
    async createAccount({ first, last, email, phone, password, role = "parent", dob = "", next = "" }) {
      email = String(email).trim().toLowerCase();
      if (!YBL.passwordCheck(password).ok) throw new Error(YBL.passwordCheck(password).error);
      const target = role === "staff" ? "/admin.html" : next || (role === "participant" ? "/register?for=self" : "/dashboard?welcome=1");
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { first, last, phone, role, dob, next: role === "staff" ? "" : next }, emailRedirectTo: location.origin + target } });
      if (error) throw fail(error);
      if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) throw new Error("An account with that email already exists. Try signing in.");
      if (!data.session) {
        const x = new Error(`We sent a confirmation link to ${email}. Open it to finish creating your account.`);
        x.confirm = true; x.email = email;
        throw x;
      }
      await loadUser(data.session.user); changed();
      return me;
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email: String(email).trim().toLowerCase(), password });
      if (error) throw fail(error);
      await loadUser(data.user); changed();
      return me;
    },
    signOut() {
      flushDraft();
      Object.keys(localStorage).filter((k) => k.startsWith("ybl_draft")).forEach((k) => localStorage.removeItem(k)); // older builds kept drafts here
      clearUser(); sb.auth.signOut({ scope: "local" }).catch(() => {}); changed();
    },
    async changePassword(current, next) {
      if (!me) throw new Error("Please sign in again.");
      if (!YBL.passwordCheck(next).ok) throw new Error(YBL.passwordCheck(next).error);
      const chk = await sb.auth.signInWithPassword({ email: me.email, password: current });
      if (chk.error) throw new Error("Your current password isn't right.");
      const { error } = await sb.auth.updateUser({ password: next });
      if (error) throw fail(error);
    },
    // Emailed reset link -> /forgot-password?recovery=1 -> setNewPassword()
    async requestPasswordReset(email) {
      const { error } = await sb.auth.resetPasswordForEmail(String(email).trim().toLowerCase(), { redirectTo: location.origin + "/forgot-password?recovery=1" });
      if (error) throw fail(error);
    },
    async setNewPassword(pw) {
      if (!me) throw new Error("This reset link has expired. Request a new one.");
      if (!YBL.passwordCheck(pw).ok) throw new Error(YBL.passwordCheck(pw).error);
      const { error } = await sb.auth.updateUser({ password: pw });
      if (error) throw fail(error);
      return me;
    },
    async resetPassword() { throw new Error("Use the emailed reset link."); },

    updateAccount(patch) {
      if (!me) return null;
      Object.assign(me, patch);
      const map = { first: "first_name", last: "last_name", phone: "phone", rsvps: "rsvps", goal: "goal", profileViewed: "profile_viewed", dob: "dob" };
      const row = {};
      Object.keys(patch).forEach((k) => { if (map[k]) row[map[k]] = k === "dob" ? patch[k] || null : patch[k]; });
      if (Object.keys(row).length) sb.from("profiles").update(row).eq("id", me.id).then(({ error }) => { if (error) saveFail(error); });
      changed();
      return me;
    },
    // Registration drafts live on the account (profiles.drafts) so families can finish on any device. No signatures.
    drafts() { return (me && me.drafts) || {}; },
    saveDraft(key, d) {
      if (!me) return;
      const all = { ...(me.drafts || {}) };
      if (d) all[key] = d; else delete all[key];
      me.drafts = all;
      clearTimeout(draftTimer);
      draftDirty = true;
      draftTimer = setTimeout(flushDraft, d ? 1200 : 0);
    },
    async updateMyRegistration(id, patch) {
      const { data, error } = await sb.rpc("update_my_registration", { p_id: id, p_patch: patch });
      if (error) throw fail(error);
      const i = S().registrations.findIndex((r) => String(r.id) === String(id));
      if (i >= 0) { S().registrations[i] = { ...S().registrations[i], ...data }; snap.registrations.set(String(id), J(regToRow(S().registrations[i]))); }
      changed();
      return data;
    },
    async createChildInvite(childId, email) {
      const { data, error } = await sb.rpc("create_child_invite", { p_child: childId, p_email: email });
      if (error) throw fail(error);
      const c = me && me.children.find((x) => x.id === childId);
      if (c) Object.assign(c, { invited: data.email, invitedAt: YBL.localISO() });
      changed();
      return data;
    },
    async getChildInvite(token) {
      const { data, error } = await sb.rpc("get_child_invite", { p_token: token || "" });
      if (error) { console.error(error); return null; }
      return data;
    },
    async claimChildInvite(token) {
      const { data, error } = await sb.rpc("claim_child_invite", { p_token: token });
      if (error) throw fail(error);
      const u = await sb.auth.getUser();
      if (u.data && u.data.user) await loadUser(u.data.user);
      changed();
      return data;
    },
    addChild(child) {
      if (!me) return null;
      const c = { ...child, id: crypto.randomUUID() };
      me.children.push(c);
      const { id, ...data } = c;
      sb.from("children").insert({ id, data }).then(({ error }) => { if (error) saveFail(error); });
      changed();
      return c;
    },
    updateChild(id, patch) {
      const c = me && me.children.find((x) => x.id === id);
      if (!c) return null;
      Object.assign(c, patch);
      const { id: _, ...data } = c;
      sb.from("children").update({ data }).eq("id", id).then(({ error }) => { if (error) saveFail(error); });
      changed();
      return c;
    },
    removeChild(id) {
      if (!me) return;
      me.children = me.children.filter((x) => x.id !== id);
      sb.from("children").delete().eq("id", id).then(({ error }) => { if (error) saveFail(error); });
      changed();
    },

    /* ---------- registrations ---------- */
    // Runs on the server (create_registration) so member IDs, waitlists and family links can't be faked.
    async addRegistration(reg) {
      const { data, error } = await sb.rpc("create_registration", { rec: reg });
      if (error) throw fail(error);
      S().registrations.push(data);
      snap.registrations.set(String(data.id), J(regToRow(data)));
      const ps = (stats.programs[data.programId] = stats.programs[data.programId] || { filled: 0, waitlist: 0 });
      if (data.status === "Waitlist") ps.waitlist++; else ps.filled++;
      changed();
      return data;
    },
    // Spots left / home counts come from public_stats() for families; staff count the full list.
    enrolled(pid) { return staff ? localEnrolled.call(YBL, pid) : ((stats.programs || {})[pid] || {}).filled || 0; },
    statValue(x) {
      if (!staff && (x.auto === "youth" || x.auto === "families")) return Number(stats[x.auto] || 0).toLocaleString("en-US") + "+";
      return localStat.call(YBL, x);
    },
    // Parent signing link: works without signing in, shows only what the parent needs.
    async loadSignRequest(id, token) {
      const { data, error } = await sb.rpc("get_sign_request", { p_id: id, p_token: token || "" });
      if (error) { console.error(error); return null; }
      return data;
    },
    async submitGuardianSignature(id, token, { name, relationship, transport, media, signature }) {
      const { data, error } = await sb.rpc("submit_guardian_signature", { p_id: id, p_token: token, p_name: name, p_relationship: relationship, p_transport: transport, p_media: media, p_signature: signature });
      if (error) throw fail(error);
      if (!data) throw new Error("This signing link was already used or has expired.");
    },

    /* ---------- public form submissions (applications, stories, team sign-ups) ---------- */
    async submitForm(colId, data) {
      const now = YBL.localISO();
      const rec = { id: YBL.newId(colId), collection: colId, status: "New", createdAt: now, updatedAt: now, data, source: "Website form" };
      const { error } = await sb.from("records").insert(recRow(rec));
      if (error) throw new Error(/row-level|policy/i.test(error.message) ? "This form isn't accepting submissions right now." : friendly(error));
      if (staff) { S().records.push(rec); snap.records.set(rec.id, J(recRow(rec))); changed(); }
      return rec;
    },

    /* ---------- inbox (contact, volunteer, newsletter…) ---------- */
    addInbox(type, fields) {
      const item = { id: crypto.randomUUID(), type, createdAt: YBL.localISO(), status: "new", fields };
      if (staff) { S().inbox.unshift(item); snap.inbox.set(item.id, J(inboxRow(item))); }
      sb.from("inbox").insert({ id: item.id, type, status: "new", fields }).then(({ error }) => { if (error) saveFail(error); });
      changed();
      return item;
    },
    workspaceReady: () => wsOK,
    // Photos attached to public forms → private "submissions" bucket (staff-only viewing). Returns the stored path.
    async uploadSubmission(blob, name = "photo.jpg") {
      const clean = String(name).toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(-50) || "photo.jpg";
      const path = `forms/${YBL.localISO().slice(0, 10)}/${crypto.randomUUID()}-${clean}`;
      const { error } = await sb.storage.from("submissions").upload(path, blob, { upsert: false, contentType: blob.type || "image/jpeg" });
      if (error) throw new Error(/bucket not found/i.test(error.message) ? "Photo uploads aren't set up yet. Please submit without a photo." : `Couldn't upload ${name}. Try a smaller JPG or PNG.`);
      return path;
    },
    // Task attachments → private "files" bucket (staff only). Returns { path, name, size, type }.
    async uploadStaffFile(file, folder = "tasks") {
      if (!staff) throw new Error("Only staff can attach files.");
      const clean = String(file.name || "file").toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(-60) || "file";
      const path = `${folder}/${YBL.localISO().slice(0, 10)}/${crypto.randomUUID().slice(0, 8)}-${clean}`;
      const { error } = await sb.storage.from("files").upload(path, file, { upsert: false, contentType: file.type || "application/octet-stream" });
      if (error) throw new Error(/bucket not found/i.test(error.message) ? "File storage isn't set up yet." : /exceed|too large|payload/i.test(error.message) ? `${file.name} is too large (25 MB max).` : `Couldn't upload ${file.name}: ${friendly(error)}`);
      return { path, name: file.name, size: file.size, type: file.type || "" };
    },
    async fileUrl(path) {
      if (/^(https?:|data:)/.test(path)) return path;
      const { data, error } = await sb.storage.from("files").createSignedUrl(path, 3600);
      if (error) throw new Error("Couldn't open that file. You may not have access.");
      return data.signedUrl;
    },
    // Short-lived link so staff can see a private attachment
    async submissionUrl(path) {
      if (/^(https?:|data:)/.test(path)) return path;
      const { data, error } = await sb.storage.from("submissions").createSignedUrl(path, 3600);
      if (error) { console.error(error); return ""; }
      return data.signedUrl;
    },
    // Copies an approved private attachment into the public media bucket and returns its public URL
    async publishSubmissionPhoto(path) {
      if (/^https?:/.test(path)) return path;
      const { data, error } = await sb.storage.from("submissions").download(path);
      if (error) throw fail(error);
      return YBL.uploadFile(data, "stories", path.split("/").pop());
    },
    // Staff uploads (photos, videos) → public "media" bucket in Supabase Storage. Returns the public URL.
    async uploadFile(blob, folder = "media", name = "file") {
      if (!staff) throw new Error("Only staff can upload files.");
      const clean = String(name).toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(-60) || "file";
      const path = `${String(folder).replace(/[^a-z0-9/-]+/gi, "-")}/${Date.now().toString(36)}-${clean}`;
      const { error } = await sb.storage.from("media").upload(path, blob, { cacheControl: "31536000", upsert: false, contentType: blob.type || undefined });
      if (error) throw new Error(/bucket not found/i.test(error.message) ? "File storage isn't set up yet (run supabase/migrations/2026-11-27-media.sql)." : /exceeded|too large|payload/i.test(error.message) ? `${name} is too large for the current plan.` : friendly(error));
      return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
    },
    // Public share kit (Marketing → Social & print) by its link token; only kits switched to "Anyone with the link".
    async getKit(token) {
      const { data, error } = await sb.rpc("ybl_get_kit", { p_token: token });
      if (error) throw fail(error);
      return data;
    },
    // Public unsubscribe link from marketing emails. Returns the masked email or null.
    async unsubscribe(token, resubscribe = false) {
      const { data, error } = await sb.rpc("ybl_unsubscribe", { p_token: token, p_resubscribe: !!resubscribe });
      if (error) throw fail(error);
      return data;
    },
    // Staff-only database handle for console modules that talk to their own tables (Marketing). RLS still applies.
    db: () => (staff ? sb : null),
    reset() { toast("Reset is only for the preview build."); },
    reload: async () => { const { data } = await sb.auth.getSession(); if (data.session) await loadUser(data.session.user); changed(); },
  });

  // Session ended elsewhere (signed out in another tab, expired)
  sb.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT" && me) { clearUser(); changed(); } });

  // Errors from email links arrive in the URL hash (#error=…&error_description=…)
  const hp = new URLSearchParams(location.hash.slice(1));
  if (hp.get("error_description")) {
    authNotice = /expired|invalid/i.test(hp.get("error_description")) ? "That email link has expired. Please request a new one." : hp.get("error_description").replace(/\+/g, " ");
    history.replaceState(null, "", location.pathname + location.search);
  }

  // Email links point at ybleaders.org (…?token_hash=…&type=email|recovery) instead of supabase.co, which keeps
  // them out of spam. See supabase/email-templates. Verify the token here, then send the person where they were going.
  async function verifyEmailLink() {
    const q = new URLSearchParams(location.search);
    const token_hash = q.get("token_hash"), type = q.get("type");
    if (!token_hash || !type) return;
    const { data, error } = await sb.auth.verifyOtp({ token_hash, type });
    if (error) { authNotice = /expired|invalid/i.test(error.message) ? "That email link has expired or was already used. Please sign in or request a new one." : friendly(error); history.replaceState(null, "", location.pathname === "/confirm" ? "/account?mode=signin" : location.pathname); return; }
    if (type === "recovery") { history.replaceState(null, "", "/forgot-password?recovery=1"); return; }
    const meta = (data.user && data.user.user_metadata) || {};
    const dest = meta.role === "staff" ? "/admin.html" : meta.next || (meta.role === "participant" ? "/register?for=self" : "/dashboard?welcome=1");
    authNotice = "Your email is confirmed. Welcome to YBL!";
    if (dest.startsWith("/admin.html") !== location.pathname.startsWith("/admin.html")) { location.replace(dest); await new Promise(() => {}); }
    history.replaceState(null, "", dest);
  }

  const boot = (async () => {
    try {
      await verifyEmailLink().catch((x) => console.error(x));
      const [, sess] = await Promise.all([loadPublic(), sb.auth.getSession()]);
      canSync = true;
      const user = sess.data.session && sess.data.session.user;
      if (user) await loadUser(user);
    } catch (x) {
      console.error("YBL cloud load failed", x);
    }
  })();
  YBL.ready = Promise.race([boot, new Promise((r) => setTimeout(r, 10000))]);
})();
