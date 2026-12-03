/* Young Born Leaders — staff console: Marketing (email campaigns + mailing list).
 * Views: #marketing (campaigns), #marketing?tab=audience, #marketing?tab=settings, #marketing/<id> (editor / results).
 * Cloud: tables mkt_campaigns, mkt_contacts, mkt_sends, mkt_tests, mkt_settings (supabase/migrations/2026-12-05-marketing.sql);
 * sending is done by the database + Edge Function campaign-send (status 'queued' / 'scheduled'). The browser only
 * builds the email HTML (emailHTML below) with {{first}} and {{unsubscribe}} placeholders the sender fills in.
 * Preview build (no config.js): everything is stored in this browser and nothing is emailed. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const view = () => $("#view");
  const SITE = "https://ybleaders.org";
  const DONATE = "https://vibrancy.newsunrising.org/donate/1537";
  const GT = SITE + "/assets/photos/gt/";
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "c" + Date.now().toString(36) + Math.random().toString(36).slice(2));
  const nowISO = () => new Date().toISOString();
  const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? "" : "s"}`;
  const myEmail = () => ((YBL.currentAccount() || {}).email || "").toLowerCase();
  const myFirst = () => (YBL.currentAccount() || {}).first || "Alex";
  const when = (iso) => iso ? new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  const STATUS = {
    draft: ["Draft", "#8a8a8a"], scheduled: ["Scheduled", "#2c5aa0"], queued: ["Starting…", "#c77700"], sending: ["Sending…", "#c77700"],
    sent: ["Sent", "#1a9a4b"], failed: ["Stopped", "#d71920"], canceled: ["Canceled", "#8a8a8a"],
  };
  const pill = (s) => { const [l, c] = STATUS[s] || [s, "#8a8a8a"]; return `<span class="ws-pill" style="--c:${c}">${e(l)}</span>`; };
  const TAG_LABEL = { family: "Parents & guardians", "young-leader": "Young leaders (13+)", "family-services": "Family services (adults)", donor: "Donors", newsletter: "Newsletter sign-ups", team: "YBL team", volunteer: "Volunteers", partner: "Partners" };
  const tagLabel = (t) => TAG_LABEL[t] || t.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());
  const okUrl = (u) => /^(https?:\/\/[^\s]+\.[^\s]+|mailto:\S+@\S+)$/i.test(String(u || "").trim());

  /* =====================================================================
   * DATA: Supabase in cloud mode, this browser in the preview build
   * ===================================================================== */
  const cloud = () => (YBL.CLOUD && YBL.db ? YBL.db() : null);
  const LS = "ybl-mkt-preview";
  const local = {
    get() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (x) { return {}; } },
    put(d) { try { localStorage.setItem(LS, JSON.stringify(d)); } catch (x) { /* private mode */ } },
  };
  const ok = (r) => { if (r.error) throw new Error(/relation .*mkt_|does not exist/i.test(r.error.message) ? "NOT_READY" : r.error.message); return r.data; };
  const api = {
    async campaigns() {
      const db = cloud();
      if (!db) return (local.get().campaigns || []).slice().sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""));
      return ok(await db.from("mkt_campaigns").select("*").order("updated_at", { ascending: false }));
    },
    async campaign(id) {
      const db = cloud();
      if (!db) return (local.get().campaigns || []).find((c) => c.id === id) || null;
      return ok(await db.from("mkt_campaigns").select("*").eq("id", id).maybeSingle());
    },
    async save(c) {
      const row = { ...c, updated_at: nowISO() };
      const db = cloud();
      if (!db) {
        const d = local.get(); d.campaigns = d.campaigns || [];
        const i = d.campaigns.findIndex((x) => x.id === row.id);
        if (i >= 0) d.campaigns[i] = { ...d.campaigns[i], ...row }; else d.campaigns.push({ created_at: nowISO(), created_by: myEmail(), stats: {}, ...row });
        // Preview: pretend to send right away
        const cur = d.campaigns.find((x) => x.id === row.id);
        if (cur.status === "queued") { const n = audienceOf(d.contacts || [], cur.audience).length; Object.assign(cur, { status: "sent", sent_at: nowISO(), stats: { recipients: n, sent: n, failed: 0, pending: 0, preview: true } }); }
        local.put(d); return cur;
      }
      const { stats, created_at, created_by, ...patch } = row; // never overwrite what the sender writes
      return ok(await db.from("mkt_campaigns").upsert(patch).select("*").single());
    },
    async remove(id) {
      const db = cloud();
      if (!db) { const d = local.get(); d.campaigns = (d.campaigns || []).filter((c) => c.id !== id); local.put(d); return; }
      ok(await db.from("mkt_campaigns").delete().eq("id", id));
    },
    async contacts() {
      const db = cloud();
      if (!db) return local.get().contacts || [];
      const out = [];
      for (let i = 0; ; i += 1000) {
        const rows = ok(await db.from("mkt_contacts").select("email,first_name,last_name,tags,source,unsubscribed_at,created_at,signed_up_at,programs").order("created_at", { ascending: false }).range(i, i + 999));
        out.push(...rows); if (rows.length < 1000) break;
      }
      return out;
    },
    async upsertContacts(rows) {
      const db = cloud();
      if (!db) {
        const d = local.get(); d.contacts = d.contacts || [];
        rows.forEach((r) => { const i = d.contacts.findIndex((c) => c.email === r.email); if (i >= 0) d.contacts[i] = { ...d.contacts[i], ...r }; else d.contacts.unshift({ created_at: nowISO(), unsubscribed_at: null, source: "manual", ...r }); });
        local.put(d); return rows.length;
      }
      for (let i = 0; i < rows.length; i += 500) ok(await db.from("mkt_contacts").upsert(rows.slice(i, i + 500).map((r) => ({ ...r, updated_at: nowISO() })), { onConflict: "email" }));
      return rows.length;
    },
    async removeContact(email) {
      const db = cloud();
      if (!db) { const d = local.get(); d.contacts = (d.contacts || []).filter((c) => c.email !== email); local.put(d); return; }
      ok(await db.from("mkt_contacts").delete().eq("email", email));
    },
    async sync() {
      const db = cloud();
      if (!db) {
        // Preview: same sources as the database function, from this browser's data
        const rows = [];
        YBL.registrations().filter((r) => r.optIn && r.guardian && r.guardian.email).forEach((r) => rows.push({ email: r.guardian.email.toLowerCase(), first_name: r.guardian.first || "", last_name: r.guardian.last || "", tags: [r.type === "adult" ? "family-services" : "family"], signed_up_at: r.createdAt || r.date || null, programs: r.programId ? [r.programId] : [] }));
        YBL.registrations().filter((r) => r.optIn && r.type === "self" && r.accountEmail).forEach((r) => rows.push({ email: r.accountEmail.toLowerCase(), first_name: (r.participant || {}).first || "", last_name: (r.participant || {}).last || "", tags: ["young-leader"], signed_up_at: r.createdAt || null, programs: r.programId ? [r.programId] : [] }));
        (YBL.inbox() || []).filter((m) => m.type === "newsletter" && m.fields && m.fields.email).forEach((m) => rows.push({ email: m.fields.email.toLowerCase(), first_name: "", last_name: "", tags: ["newsletter"] }));
        const have = new Map((local.get().contacts || []).map((c) => [c.email, c]));
        const merged = new Map();
        rows.forEach((r) => { const m = merged.get(r.email); merged.set(r.email, m ? { ...m, tags: [...new Set([...m.tags, ...r.tags])], programs: [...new Set([...(m.programs || []), ...(r.programs || [])])], first_name: m.first_name || r.first_name, last_name: m.last_name || r.last_name } : r); });
        await api.upsertContacts([...merged.values()].map((r) => { const o = have.get(r.email); return o ? { ...r, tags: [...new Set([...(o.tags || []), ...r.tags])], programs: [...new Set([...(o.programs || []), ...(r.programs || [])])], first_name: o.first_name || r.first_name, last_name: o.last_name || r.last_name, signed_up_at: o.signed_up_at || r.signed_up_at } : { ...r, source: "website" }; }));
        return rows.length;
      }
      return ok(await db.rpc("ybl_mkt_sync"));
    },
    async settings() {
      const def = { from_name: "Young Born Leaders", reply_to: "ybleaders29@gmail.com", address: "", footer_note: "", daily_limit: 100, signoff: "With gratitude,\nThe Young Born Leaders team" };
      const db = cloud();
      if (!db) return { ...def, ...(local.get().settings || {}) };
      const row = ok(await db.from("mkt_settings").select("data").eq("id", 1).maybeSingle());
      return { ...def, ...((row && row.data) || {}) };
    },
    async saveSettings(data) {
      const db = cloud();
      if (!db) { const d = local.get(); d.settings = data; local.put(d); return; }
      ok(await db.from("mkt_settings").upsert({ id: 1, data }));
    },
    // Test email to a staff address. Resolves with the sender's result (or "waiting").
    async test(campaignId, to) {
      const db = cloud();
      if (!db) return "preview";
      const row = ok(await db.from("mkt_tests").insert({ campaign_id: campaignId, to_email: to }).select("id").single());
      for (let i = 0; i < 12; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const t = ok(await db.from("mkt_tests").select("status,result").eq("id", row.id).single());
        if (t.status !== "pending" && t.status !== "sending") return t.result || t.status;
      }
      return "waiting";
    },
    async sends(id) {
      const db = cloud();
      if (!db) return [];
      const out = [];
      for (let i = 0; ; i += 1000) {
        const rows = ok(await db.from("mkt_sends").select("email,status,error,sent_at,last_event").eq("campaign_id", id).order("email").range(i, i + 999));
        out.push(...rows); if (rows.length < 1000) break;
      }
      return out;
    },
  };

  // Audience = { mode: all | filter | pick, tags, exclude (leave-out tags), joined {preset, from, to}, programs, sources,
  //   include (hand-picked emails), skip (hand-removed emails) }. supabase/functions/campaign-send uses the same rules.
  function normAud(a) {
    a = { ...(a || {}) };
    if (!a.mode) a.mode = a.all || !(a.tags || []).length ? "all" : "filter";
    ["tags", "exclude", "programs", "sources", "include", "skip"].forEach((k) => (a[k] = Array.isArray(a[k]) ? a[k].slice() : []));
    a.joined = { preset: "any", from: null, to: null, ...(a.joined || {}) };
    delete a.all;
    return a;
  }
  function joinedRange(j, now = new Date()) {
    const p = (j && j.preset) || "any";
    if (p === "any") return [null, null];
    if (p === "custom") return [j.from ? new Date(j.from) : null, j.to ? new Date(j.to) : null];
    if (p === "year") return [new Date(now.getFullYear(), 0, 1), null];
    return [new Date(now.getTime() - Number(p) * 86400000), null];
  }
  function inAudience(a, x) {
    a = a && a.mode ? a : normAud(a);
    if (x.unsubscribed_at) return false;
    if ((a.skip || []).includes(x.email)) return false;
    if ((a.include || []).includes(x.email)) return true;
    if (a.mode === "pick") return false;
    const tags = x.tags || [];
    if ((a.exclude || []).some((t) => tags.includes(t))) return false;
    if (a.mode === "all") return true;
    if (a.tags.length && !a.tags.some((t) => tags.includes(t))) return false;
    if (a.programs.length && !a.programs.some((t) => (x.programs || []).includes(t))) return false;
    if (a.sources.length && !a.sources.includes(x.source || "manual")) return false;
    const [from, to] = joinedRange(a.joined);
    const at = new Date(x.signed_up_at || x.created_at || 0);
    if (from && at < from) return false;
    if (to && at > to) return false;
    return true;
  }
  const audienceOf = (contacts, aud) => { const a = normAud(aud); return contacts.filter((x) => inAudience(a, x)); };
  function audienceLabel(aud) {
    const a = normAud(aud);
    const adj = `${a.include.length ? ` +${a.include.length} added` : ""}${a.skip.length ? ` −${a.skip.length} removed` : ""}`;
    if (a.mode === "pick") return `${a.include.length} hand-picked`;
    if (a.mode === "all") return "Everyone subscribed" + (a.exclude.length ? ` except ${a.exclude.map(tagLabel).join(", ")}` : "") + adj;
    const J = { "7": "joined last 7 days", "30": "joined last 30 days", "90": "joined last 3 months", "365": "joined last 12 months", year: "joined this year", custom: "joined between dates" }[a.joined.preset];
    const parts = [a.tags.length ? a.tags.map(tagLabel).join(" or ") : "", J || "", a.programs.length ? `in ${a.programs.length} program${a.programs.length > 1 ? "s" : ""}` : "", a.sources.length ? a.sources.join("/") : ""].filter(Boolean);
    return (parts.join(" · ") || "Everyone subscribed") + (a.exclude.length ? ` except ${a.exclude.map(tagLabel).join(", ")}` : "") + adj;
  }

  /* =====================================================================
   * EMAIL HTML (table layout, inline styles: works in Gmail, Outlook, Apple Mail)
   * ===================================================================== */
  const THEMES = { red: ["#d71920", "Red"], green: ["#1a9a4b", "Green"], black: ["#0d0d0d", "Black"] };
  function inline(s, accent) {
    return s
      .replace(/\*\*(.+?)\*\*/g, '<b style="color:#0d0d0d">$1</b>')
      .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<i>$2</i>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => okUrl(u.replace(/&amp;/g, "&")) ? `<a href="${u}" style="color:${accent};font-weight:700">${t}</a>` : m);
  }
  // "Markdown-lite": blank line = new paragraph, **bold**, *italic*, [text](link), > quote, - list, --- divider, ![photo](link)
  function md(text, accent) {
    const P = 'style="margin:0 0 18px;font-family:Barlow,Helvetica,Arial,sans-serif;font-size:17px;line-height:1.6;color:#2b2b2b"';
    return String(text || "").replace(/\r/g, "").split(/\n\s*\n/).map((blk) => {
      const raw = blk.trim(); if (!raw) return "";
      const lines = e(raw).split("\n");
      const img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(e(raw));
      if (img && okUrl(img[2].replace(/&amp;/g, "&"))) return `<img src="${img[2]}" alt="${img[1]}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px;margin:4px 0 20px">`;
      if (/^-{3,}$/.test(raw)) return '<hr style="border:0;border-top:2px dashed #e4e2dc;margin:8px 0 24px">';
      if (lines.every((l) => /^[-•]\s/.test(l))) return `<ul style="margin:0 0 18px;padding-left:22px;font-family:Barlow,Helvetica,Arial,sans-serif;font-size:17px;line-height:1.6;color:#2b2b2b">${lines.map((l) => `<li style="margin:0 0 6px">${inline(l.replace(/^[-•]\s/, ""), accent)}</li>`).join("")}</ul>`;
      if (lines.every((l) => /^&gt;\s?/.test(l))) return `<div style="border-left:5px solid ${accent};padding:6px 0 6px 18px;margin:0 0 20px;font-family:Barlow,Helvetica,Arial,sans-serif;font-size:19px;line-height:1.5;font-style:italic;color:#0d0d0d">${inline(lines.map((l) => l.replace(/^&gt;\s?/, "")).join("<br>"), accent)}</div>`;
      return `<p ${P}>${inline(lines.join("<br>"), accent)}</p>`;
    }).join("");
  }
  // "Simple letter": a plain, personal-looking email (small logo, text, signature). Used by Write an email.
  function letterHTML(camp, set) {
    const c = camp.content || {};
    const accent = (THEMES[c.theme] || THEMES.red)[0];
    const F = "font-family:Barlow,Helvetica,Arial,sans-serif";
    const cta = c.cta && c.cta.text && okUrl(c.cta.url) ? `<tr><td style="padding:4px 36px 22px"><a href="${e(c.cta.url)}" style="display:inline-block;background:${accent};color:#ffffff;${F};font-weight:800;font-size:16px;text-decoration:none;padding:13px 28px;border-radius:999px">${e(c.cta.text)} &rarr;</a></td></tr>` : "";
    const sign = String(c.signoff || "").trim();
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(camp.subject || "")}</title>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@500;700;800&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#f4f2ee">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(camp.preheader || "")}&#8203;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee"><tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:14px;border:1px solid #e7e3db">
 <tr><td style="padding:22px 36px 0"><a href="${SITE}"><img src="${GT}logo-ybl.png" width="40" height="40" alt="Young Born Leaders" style="display:block;border:0"></a></td></tr>
 ${c.hero ? `<tr><td style="padding:18px 36px 0"><img src="${e(c.hero)}" width="528" alt="" style="display:block;width:100%;height:auto;border:0;border-radius:10px"></td></tr>` : ""}
 ${c.headline ? `<tr><td style="padding:20px 36px 0;${F};font-weight:800;font-size:24px;line-height:1.2;color:#0d0d0d">${e(c.headline)}</td></tr>` : ""}
 <tr><td style="padding:20px 36px 4px">${md(c.body, accent)}</td></tr>
 ${cta}
 ${sign ? `<tr><td style="padding:0 36px 26px;${F};font-size:16px;line-height:1.5;color:#2b2b2b">${e(sign).split("\n").map((l, i) => (i === 0 ? `<b>${l}</b>` : `<span style="color:#6b6b66">${l}</span>`)).join("<br>")}</td></tr>` : ""}
 <tr><td style="padding:16px 36px 22px;border-top:1px solid #efece6;${F};font-size:12px;line-height:1.6;color:#8a8a86">Young Born Leaders · <a href="${SITE}" style="color:#8a8a86">ybleaders.org</a>${set.address ? " · " + e(set.address) : ""}<br>Don't want emails like this? <a href="{{unsubscribe}}" style="color:#8a8a86;text-decoration:underline">Unsubscribe</a></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  }
  function emailHTML(camp, set) {
    if ((camp.content || {}).style === "letter") return letterHTML(camp, set);
    const c = camp.content || {};
    const accent = (THEMES[c.theme] || THEMES.red)[0];
    const F = "font-family:Barlow,Helvetica,Arial,sans-serif";
    const H = "font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-style:italic;font-weight:900;text-transform:uppercase";
    const cta = c.cta && c.cta.text && okUrl(c.cta.url) ? `<tr><td align="center" style="padding:6px 40px 28px"><a href="${e(c.cta.url)}" style="display:inline-block;background:${accent};color:#ffffff;${F};font-weight:800;font-size:19px;text-decoration:none;padding:17px 42px;border-radius:999px">${e(c.cta.text)} &rarr;</a></td></tr>` : "";
    const qr = c.qr ? `<tr><td style="padding:0 24px 28px"><table role="presentation" width="100%" style="background:#f4efe6;border-radius:14px"><tr><td width="104" style="padding:12px"><img src="${GT}qr.png" width="88" height="88" alt="QR code to donate" style="display:block"></td><td style="padding:12px 12px 12px 0;${F};font-size:14px;line-height:1.45;color:#2b2b2b;word-break:break-word"><b style="font-size:17px;color:#0d0d0d">On a laptop? Scan with your phone.</b><br>Or visit <a href="${SITE}/donate" style="color:${accent};font-weight:700">ybleaders.org/donate</a></td></tr></table></td></tr>` : "";
    const sign = String(c.signoff || "").trim();
    const foot = [
      `<b style="color:#ffffff">Young Born Leaders</b> · Influence the Culture, Change the World.`,
      `<a href="${SITE}" style="color:#ffc21a">ybleaders.org</a> · <a href="https://www.instagram.com/yb.leaders/" style="color:#ffc21a">@yb.leaders</a>`,
      set.address ? e(set.address) : "",
      set.footer_note ? e(set.footer_note) : "",
      `You're getting this because you signed up for updates from YBL. <a href="{{unsubscribe}}" style="color:#bdbdbd;text-decoration:underline">Unsubscribe</a>`,
    ].filter(Boolean).join("<br>");
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(camp.subject || "")}</title>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@500;700;800&family=Barlow+Condensed:ital,wght@1,900&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#efe9df">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(camp.preheader || "")}&#8203;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe9df"><tr><td align="center" style="padding:28px 12px">
<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
 <tr><td style="background:#0d0d0d;padding:14px 20px"><table role="presentation" width="100%"><tr>
  <td><a href="${SITE}"><img src="${GT}logo-ybl.png" width="44" height="44" alt="YBL" style="display:block;border:0"></a></td>
  <td align="right" style="${H};font-size:16px;letter-spacing:.03em;color:#ffc21a;padding-left:10px">${e(c.kicker || "Young Born Leaders")}</td></tr></table></td></tr>
 <tr><td style="font-size:0;line-height:0;height:5px;background:${accent}">&nbsp;</td></tr>
 ${c.hero ? `<tr><td>${c.heroLink && okUrl(c.heroLink) ? `<a href="${e(c.heroLink)}">` : ""}<img src="${e(c.hero)}" width="600" alt="${e(c.heroAlt || c.headline || "")}" style="display:block;width:100%;height:auto;border:0">${c.heroLink && okUrl(c.heroLink) ? "</a>" : ""}</td></tr>` : ""}
 ${c.headline ? `<tr><td style="padding:34px 40px 14px;${H};font-size:34px;line-height:1.05;color:#0d0d0d">${e(c.headline)}</td></tr>` : '<tr><td style="height:26px"></td></tr>'}
 <tr><td style="padding:0 40px">${md(c.body, accent)}</td></tr>
 ${cta}${qr}
 ${sign ? `<tr><td style="padding:0 40px 30px;${F};font-size:17px;line-height:1.5;color:#2b2b2b">${e(sign).split("\n").map((l, i) => (i === 1 ? `<b>${l}</b>` : l)).join("<br>")}</td></tr>` : ""}
 <tr><td style="background:#0d0d0d;padding:22px 40px;${F};font-size:13px;line-height:1.6;color:#bdbdbd">${foot}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  }
  // Preview fill (the real sender does the same per person)
  function previewHTML(html) {
    let out = html.replace(/\{\{\s*first\s*\|\s*([^}]*)\}\}/g, e(myFirst())).replace(/\{\{\s*first\s*\}\}/g, e(myFirst())).replace(/\{\{\s*name\s*\}\}/g, e(myFirst())).replace(/\{\{\s*email\s*\}\}/g, e(myEmail())).replace(/\{\{\s*unsubscribe\s*\}\}/g, "#");
    // Before the site is deployed (or on localhost) the template photos aren't online yet: load them from here
    if (!/ybleaders\.org$/.test(location.hostname)) out = out.split(GT).join(location.origin + "/assets/photos/gt/");
    return out.replace("<head>", '<head><base target="_blank">');
  }

  /* =====================================================================
   * TEMPLATES
   * ===================================================================== */
  const DADIRI = "With gratitude,\nDadiri Lugundi\nFounder & CEO, Young Born Leaders";
  const TEMPLATES = [
    { id: "gt1", group: "Giving Tuesday", name: "Morning launch", blurb: "Kick off the day and ask for the gift.", thumb: GT + "hero-1.jpg",
      subject: "It's Giving Tuesday 🎓 Fund the next walk across the stage", preheader: "Today we're raising $2,500 for YBL's next cohort of young leaders.",
      content: { kicker: "#GivingTuesday · Dec 1", hero: GT + "hero-1.jpg", headline: "It's Giving Tuesday. Fund the next walk across the stage.", theme: "red", qr: true, signoff: DADIRI, cta: { text: "Give today", url: DONATE },
        body: "Hi {{first}},\n\nIt's Giving Tuesday, and today we're asking our community to show up for the next class of Young Born Leaders.\n\nThis year we watched our young leaders walk across the stage. Behind every one of them was a mentor who picked them up for program, helped them plan what's next and made sure they ate.\n\n**Our goal today: $2,500** to fund YBL's January–June 2027 cohort: meals, transportation, supplies and program space for 10–15 young leaders in the Pittsburgh area." } },
    { id: "gt2", group: "Giving Tuesday", name: "Story", blurb: "A young leader's words, then the ask.", thumb: GT + "hero-2.jpg",
      subject: "\"He's been by my side since freshman year\"", preheader: "Hussein's YBL story, and how you can write the next one.",
      content: { kicker: "#GivingTuesday · Dec 1", hero: GT + "hero-2.jpg", headline: "Behind every grad is someone who showed up.", theme: "red", qr: true, signoff: DADIRI, cta: { text: "Be that someone", url: DONATE },
        body: "Hi {{first}},\n\nHussein Mganga joined YBL through the league and stayed for the leadership program. Here's how he put it:\n\n> He has been by my side since freshman year, helping me figure out what I want to do and how I can succeed. Because of this program, I believe we can influence and change more lives.\n\nThat's what mentorship looks like at YBL: showing up, every week. A Giving Tuesday gift helps us do it for 10–15 more young leaders in 2027." } },
    { id: "gt3", group: "Giving Tuesday", name: "Where it goes", blurb: "Exactly what a gift pays for.", thumb: GT + "hero-3.jpg",
      subject: "Here's exactly where your gift goes 🧾", preheader: "Meals, rides, supplies and space for YBL's 2027 cohort.",
      content: { kicker: "#GivingTuesday · Dec 1", hero: GT + "hero-3.jpg", headline: "Here's exactly where your gift goes.", theme: "green", qr: true, signoff: DADIRI, cta: { text: "Fund the cohort", url: DONATE },
        body: "Hi {{first}},\n\nNo mystery here. Every Giving Tuesday dollar goes to the basics that keep young people coming back:\n\n- ✓ Meals after program\n- ✓ Rides there and back\n- ✓ School and program supplies\n- ✓ Program space\n- ∞ Mentors who show up\n\n**Goal: $2,500** for 10–15 young leaders, January–June 2027. Every gift counts, whatever the size." } },
    { id: "gt4", group: "Giving Tuesday", name: "Last call", blurb: "Evening reminder before midnight.", thumb: GT + "hero-4.jpg",
      subject: "⏳ Last call: Giving Tuesday ends at midnight", preheader: "A few hours left to back YBL's next class of young leaders.",
      content: { kicker: "Final hours", hero: GT + "hero-4.jpg", headline: "Last call: Giving Tuesday ends at midnight.", theme: "red", qr: true, signoff: DADIRI, cta: { text: "Give before midnight", url: DONATE },
        body: "Hi {{first}},\n\nQuick one. Giving Tuesday ends at **midnight tonight**, and we're still working toward our $2,500 goal for YBL's 2027 cohort.\n\nIf you've been meaning to give, now's the time. It takes about a minute, and it keeps meals, rides and mentors going for 10–15 young leaders.\n\nAlready gave? Thank you. Forward this to one friend who'd want in." } },
    { id: "gt5", group: "Giving Tuesday", name: "Thank you", blurb: "The day after: thank everyone.", thumb: GT + "hero-5.jpg",
      subject: "Thank you for showing up ❤️", preheader: "From all of us at Young Born Leaders.",
      content: { kicker: "Thank you", hero: GT + "hero-5.jpg", headline: "Thank you for showing up.", theme: "black", qr: false, signoff: DADIRI, cta: { text: "Still want to give?", url: DONATE },
        body: "Hi {{first}},\n\nYesterday our community showed up for the next generation of Young Born Leaders. Whether you gave, shared a post or sent a text to a friend: **thank you.**\n\nYour support goes straight into our January–June 2027 cohort: meals, rides, supplies and a space where 10–15 young leaders can grow.\n\nWe'll share what we raised and how it's being used. Missed it? The link still works." } },
    { id: "news", group: "Everyday", name: "Newsletter", blurb: "Monthly update with a few short sections.", color: "#0d0d0d",
      subject: "YBL update: what's new this month", preheader: "Programs, wins and what's coming up at Young Born Leaders.",
      content: { kicker: "YBL Update", hero: "", headline: "What's new at YBL", theme: "black", qr: false, signoff: "See you soon,\nThe Young Born Leaders team", cta: { text: "See upcoming events", url: SITE + "/events" },
        body: "Hi {{first}},\n\nHere's what's been happening at Young Born Leaders.\n\n**🏆 A win worth sharing**\nTell the story in two or three sentences.\n\n---\n\n**📅 Coming up**\n- Event name · date · place\n- Event name · date · place\n\n---\n\n**🙌 How you can help**\nVolunteer, share this email or [donate](" + DONATE + ")." } },
    { id: "event", group: "Everyday", name: "Event invite", blurb: "Invite people with the details and an RSVP button.", color: "#1a9a4b",
      subject: "You're invited: [event name]", preheader: "Join Young Born Leaders on [date].",
      content: { kicker: "You're invited", hero: "", headline: "Join us for [event name]", theme: "green", qr: false, signoff: "See you there,\nThe Young Born Leaders team", cta: { text: "RSVP", url: SITE + "/events" },
        body: "Hi {{first}},\n\nWe'd love to see you at **[event name]**.\n\n- 📅 [Day, date]\n- ⏰ [Time]\n- 📍 [Place]\n\nIt's free and open to families. Bring a friend!" } },
    { id: "thanks", group: "Everyday", name: "Thank-you note", blurb: "Thank donors, volunteers or partners.", color: "#d71920",
      subject: "Thank you from Young Born Leaders", preheader: "Your support makes YBL possible.",
      content: { kicker: "Thank you", hero: "", headline: "Thank you, {{first|friend}}.", theme: "red", qr: false, signoff: DADIRI, cta: { text: "See what we're up to", url: SITE },
        body: "Hi {{first}},\n\nThank you for supporting Young Born Leaders. Because of you, young people in Pittsburgh have mentors, a team and a place to grow.\n\nWe'll keep you posted on what your support makes possible." } },
    { id: "blank", group: "Everyday", name: "Blank", blurb: "Start from scratch.", color: "#e4e2dc",
      subject: "", preheader: "", content: { kicker: "Young Born Leaders", hero: "", headline: "", theme: "red", qr: false, signoff: "", cta: { text: "", url: "" }, body: "Hi {{first}},\n\n" } },
  ];

  /* =====================================================================
   * VIEWS
   * ===================================================================== */
  const state = { contacts: null, settings: null };
  let pollTimer = null;
  const stopPoll = () => { clearTimeout(pollTimer); pollTimer = null; };
  window.addEventListener("hashchange", stopPoll);

  function notReadyHTML() {
    return `<div class="panel empty"><h3>One database step left</h3><p>Marketing needs its tables in Supabase. Run <b>supabase/migrations/2026-12-05-marketing.sql</b> in Supabase → SQL Editor and deploy the <b>campaign-send</b> Edge Function, then reload.</p></div>`;
  }
  function failView(x) {
    if (x && x.message === "NOT_READY") return (view().innerHTML = notReadyHTML());
    view().innerHTML = `<div class="panel empty"><h3>Couldn't load Marketing</h3><p class="muted">${e((x && x.message) || String(x))}</p></div>`;
  }

  const SECTION = "ybl-mkt-section";
  async function marketing(params, path) {
    stopPoll();
    const S = window.YBLStudio;
    if (path && path[0] === "design" && path[1] && S) return S.editor(path[1]);
    if (path && path[0] === "kit" && path[1] && S) return S.kitEditor(path[1]);
    if (path && path[0]) return editor(path[0]);
    let tab = params.get("tab");
    if (!tab) { let last = ""; try { last = localStorage.getItem(SECTION) || ""; } catch (x) { /* ignore */ } tab = last === "social" && S ? "designs" : "campaigns"; }
    const social = ["designs", "kits"].includes(tab) && !!S;
    try { localStorage.setItem(SECTION, social ? "social" : "email"); } catch (x) { /* ignore */ }
    const tabs = social ? [["designs", "Designs &amp; templates"], ["kits", "Share kits"]] : [["campaigns", "Campaigns"], ["audience", "Audience"], ["settings", "Settings"]];
    view().innerHTML = `<div class="mk-sections">
        <a class="${social ? "" : "on"}" href="#marketing?tab=campaigns"><span>✉</span><div><b>Email</b><small>Campaigns, custom emails, mailing list</small></div></a>
        ${S ? `<a class="${social ? "on" : ""}" href="#marketing?tab=designs"><span>📣</span><div><b>Social &amp; print</b><small>Posts, stories, flyers, share kits</small></div></a>` : ""}
      </div>
      <div class="mk-head"><div class="fin-tabs">${tabs.map(([k, l]) => `<a class="${k === tab ? "on" : ""}" href="#marketing?tab=${k}">${l}</a>`).join("")}</div>
      ${social ? "" : '<div class="mk-head-r"><button class="btn btn-quiet" id="mk-write">✍ Write an email</button><button class="btn btn-red" id="mk-new">+ New campaign</button></div>'}</div>
      ${YBL.CLOUD ? "" : `<div class="ws-banner"><span>Preview build: ${social ? "designs and kits are" : "campaigns and contacts are"} saved in this browser only${social ? "" : " and <b>no emails are sent</b>"}.</span></div>`}
      <div id="mk"><div class="panel empty">Loading…</div></div>`;
    if ($("#mk-new")) $("#mk-new").onclick = () => newCampaign();
    if ($("#mk-write")) $("#mk-write").onclick = () => writeEmail();
    try {
      if (tab === "designs" && S) return await S.designsTab($("#mk"));
      if (tab === "kits" && S) return await S.kitsTab($("#mk"));
      if (tab === "audience") return await audienceTab();
      if (tab === "settings") return await settingsTab();
      return await campaignsTab();
    } catch (x) { failView(x); }
  }

  /* ---------- Campaigns list ---------- */
  async function campaignsTab() {
    const [list, contacts] = await Promise.all([api.campaigns(), api.contacts()]);
    state.contacts = contacts;
    const subs = contacts.filter((c) => !c.unsubscribed_at).length;
    const sent = list.filter((c) => c.status === "sent");
    const delivered = list.reduce((t, c) => t + (Number((c.stats || {}).sent) || 0), 0);
    const active = list.filter((c) => ["draft", "scheduled", "queued", "sending", "failed"].includes(c.status));
    const done = list.filter((c) => ["sent", "canceled"].includes(c.status));
    const card = (c) => {
      const st = c.stats || {};
      const meta = c.status === "sent" ? `Sent ${when(c.sent_at)} · ${plural(Number(st.sent) || 0, "email")}${st.tracked_at ? ` · ${pct2(st.opened, st.sent)} opened` : ""}${st.failed ? ` · <span style="color:var(--red)">${st.failed} failed</span>` : ""}`
        : c.status === "scheduled" ? `Sends ${when(c.send_at)} · ${e(audienceLabel(c.audience))}`
        : ["queued", "sending"].includes(c.status) ? `${Number(st.sent) || 0} of ${Number(st.recipients) || "…"} sent`
        : `Edited ${when(c.updated_at)}`;
      const thumb = (c.content || {}).hero;
      return `<a class="mk-card" href="#marketing/${e(c.id)}">
        <div class="mk-thumb" style="${thumb ? `background-image:url('${e(previewHTML(thumb))}')` : `background:${(THEMES[(c.content || {}).theme] || THEMES.red)[0]}`}">${thumb ? "" : '<span>✉</span>'}</div>
        <div class="mk-card-body"><div class="mk-card-top"><b>${e(c.name || "Untitled")}</b>${pill(c.status)}</div>
        <p>${e(c.subject || "No subject yet")}</p><small>${meta}</small></div></a>`;
    };
    $("#mk").innerHTML = `
      <div class="kpis slim">
        <div class="kpi" style="--k:var(--green)"><small>Subscribed contacts</small><b>${subs.toLocaleString()}</b><span><a href="#marketing?tab=audience">Manage audience →</a></span></div>
        <div class="kpi" style="--k:var(--red)"><small>Campaigns sent</small><b>${sent.length}</b><span>${active.length} in progress</span></div>
        <div class="kpi" style="--k:#2c5aa0"><small>Emails delivered</small><b>${delivered.toLocaleString()}</b><span>across all campaigns</span></div>
        <div class="kpi" style="--k:var(--ink)"><small>Unsubscribed</small><b>${(contacts.length - subs).toLocaleString()}</b><span>never emailed again</span></div>
      </div>
      ${!contacts.length ? `<div class="mk-start"><div><b>Start here: build your mailing list</b><p>Pull in families who opted in to updates, newsletter sign-ups, donors and the team, or import a spreadsheet.</p></div><a class="btn btn-sm btn-quiet" href="#marketing?tab=audience">Set up audience →</a></div>` : ""}
      <h4 class="ws-group">In progress</h4>
      ${active.length ? `<div class="mk-cards">${active.map(card).join("")}</div>` : `<div class="mk-empty"><p>No drafts. Start one from a template: Giving Tuesday emails are ready to go.</p><button class="btn btn-red btn-sm" id="mk-new2">+ New campaign</button></div>`}
      ${done.length ? `<h4 class="ws-group">Sent</h4><div class="mk-cards">${done.map(card).join("")}</div>` : ""}`;
    if ($("#mk-new2")) $("#mk-new2").onclick = () => newCampaign();
    if (list.some((c) => ["queued", "sending"].includes(c.status))) pollTimer = setTimeout(() => location.hash.startsWith("#marketing") && campaignsTab().catch(() => {}), 5000);
  }

  /* ---------- New campaign: template gallery ---------- */
  function newCampaign(base) {
    const groups = [...new Set(TEMPLATES.map((t) => t.group))];
    const m = mkModal("New campaign", `<p class="muted" style="margin:0 0 14px">Pick a starting point. You can change every word and photo next.</p>
      ${groups.map((g) => `<h4 class="ws-group" style="margin-top:6px">${e(g)}</h4><div class="mk-tpls">${TEMPLATES.filter((t) => t.group === g).map((t) => `
        <button type="button" class="mk-tpl" data-t="${t.id}"><div class="mk-tpl-img" style="${t.thumb ? `background-image:url('${e(previewHTML(t.thumb))}')` : `background:${t.color}`}">${t.thumb ? "" : `<span>${t.id === "blank" ? "＋" : "✉"}</span>`}</div><b>${e(t.name)}</b><small>${e(t.blurb)}</small></button>`).join("")}</div>`).join("")}`, { wide: true });
    $$(".mk-tpl", m.el).forEach((b) => (b.onclick = async () => {
      const t = TEMPLATES.find((x) => x.id === b.dataset.t);
      b.disabled = true;
      try {
        const set = state.settings || (state.settings = await api.settings());
        const content = JSON.parse(JSON.stringify(t.content));
        if (!content.signoff && t.id !== "blank") content.signoff = set.signoff;
        const c = { id: uid(), name: t.id === "blank" ? "Untitled campaign" : `${t.group === "Giving Tuesday" ? "Giving Tuesday: " : ""}${t.name}`, subject: t.subject, preheader: t.preheader, content, audience: normAud({ mode: "all" }), status: "draft" };
        c.html = emailHTML(c, set);
        await api.save(c);
        m.close(); location.hash = "#marketing/" + c.id;
      } catch (x) { b.disabled = false; toast(x.message === "NOT_READY" ? "Run the marketing database step first." : "Couldn't create it: " + x.message); }
    }));
  }

  /* ---------- Editor ---------- */
  async function editor(id) {
    view().innerHTML = `<div class="panel empty">Loading…</div>`;
    let camp, set, contacts;
    try { [camp, set, contacts] = await Promise.all([api.campaign(id), api.settings(), api.contacts()]); } catch (x) { return failView(x); }
    if (!camp) { view().innerHTML = `<div class="panel empty"><h3>That campaign was deleted</h3><p><a href="#marketing">Back to campaigns</a></p></div>`; return; }
    state.settings = set; state.contacts = contacts;
    if (!["draft", "scheduled"].includes(camp.status)) return results(camp, set);
    const c = camp.content = { cta: {}, ...(camp.content || {}) };
    c.cta = c.cta || {};
    let saveT = null, saving = Promise.resolve(), dirty = false;
    const QUICK = [["Donate page", DONATE], ["Website", SITE], ["Events", SITE + "/events"], ["Programs", SITE + "/programs"], ["Register", SITE + "/account"], ["Instagram", "https://www.instagram.com/yb.leaders/"], ["YBL League Instagram", "https://www.instagram.com/ybl.league/"]];
    view().innerHTML = `<div class="mk-ed" data-no-live>
      <div class="mk-ed-top">
        <a class="ws-back" href="#marketing">← Campaigns</a>
        <input class="mk-name" id="f-name" value="${e(camp.name)}" aria-label="Campaign name">
        ${pill(camp.status)}${camp.status === "scheduled" ? `<span class="muted" style="font-size:.85rem">Sends ${e(when(camp.send_at))}</span>` : ""}
        <span class="mk-saved" id="mk-saved">Saved</span>
        <div class="mk-ed-btns">${camp.status === "scheduled" ? '<button class="btn btn-sm btn-quiet" id="mk-unsched">Cancel schedule</button>' : ""}<button class="btn btn-sm btn-quiet" id="mk-dup" title="Make a copy">Duplicate</button><button class="btn btn-sm btn-quiet" id="mk-test">Send me a test</button><button class="btn btn-sm btn-red" id="mk-go">${camp.status === "scheduled" ? "Change schedule" : "Review &amp; send"} →</button></div>
      </div>
      <div class="mk-ed-grid">
        <div class="mk-form">
          <section class="mk-sec"><h4><i>1</i>Inbox</h4>
            <label class="field"><span>Subject line</span><input class="input" id="f-subject" maxlength="140" value="${e(camp.subject)}" placeholder="What people see in their inbox"><div class="hint"><span id="subj-n"></span> Tip: under 50 characters, one emoji max.</div></label>
            <label class="field"><span>Preview text <small class="muted">(the grey line after the subject)</small></span><input class="input" id="f-pre" maxlength="150" value="${e(camp.preheader)}" placeholder="One sentence that makes people open it"></label>
          </section>
          <section class="mk-sec"><h4><i>2</i>Header</h4>
            <div class="field"><span>Look</span><div class="seg-tabs" id="f-style"><a href="#" data-style="branded">YBL branded</a><a href="#" data-style="letter">Simple letter</a></div></div>
            <div class="mk-hero" id="mk-hero"></div>
            <div class="g2 grid" style="gap:12px">
              <label class="field"><span>Top-bar label</span><input class="input" id="f-kicker" maxlength="40" value="${e(c.kicker || "")}" placeholder="#GivingTuesday · Dec 1"></label>
              <div class="field"><span>Accent color</span><div class="mk-swatches">${Object.entries(THEMES).map(([k, [hex, l]]) => `<button type="button" data-theme="${k}" class="${(c.theme || "red") === k ? "on" : ""}" style="--c:${hex}" title="${l}"></button>`).join("")}</div></div>
            </div>
          </section>
          <section class="mk-sec"><h4><i>3</i>Message</h4>
            <label class="field"><span>Headline</span><input class="input" id="f-head" maxlength="120" value="${e(c.headline || "")}" placeholder="Big bold line at the top"></label>
            <div class="field"><span>Message</span>
              <div class="mk-tools" role="toolbar">
                <button type="button" data-md="bold" title="Bold"><b>B</b></button><button type="button" data-md="italic" title="Italic"><i>I</i></button>
                <button type="button" data-md="link" title="Link">🔗 Link</button><button type="button" data-md="list" title="Bullet list">• List</button>
                <button type="button" data-md="quote" title="Quote">❝ Quote</button><button type="button" data-md="hr" title="Divider">— Divider</button>
                <button type="button" data-md="photo" title="Photo">🖼 Photo</button><button type="button" data-md="first" title="Their first name" class="mk-token">+ First name</button>
              </div>
              <textarea class="input mk-body" id="f-body" rows="14">${e(c.body || "")}</textarea>
              <div class="hint">Blank line = new paragraph. <b>{{first}}</b> becomes each person's first name ("friend" if we don't know it).</div>
              <input type="file" accept="image/*" id="f-photo" hidden>
            </div>
          </section>
          <section class="mk-sec"><h4><i>4</i>Button</h4>
            <div class="g2 grid" style="gap:12px">
              <label class="field"><span>Button text</span><input class="input" id="f-cta" maxlength="40" value="${e(c.cta.text || "")}" placeholder="Give today"></label>
              <label class="field"><span>Button link</span><input class="input" id="f-url" value="${e(c.cta.url || "")}" placeholder="https://…"></label>
            </div>
            <div class="mk-quick">${QUICK.map(([l, u]) => `<button type="button" class="ws-chip" data-url="${e(u)}">${e(l)}</button>`).join("")}</div>
            <label class="mk-check"><input type="checkbox" id="f-qr" ${c.qr ? "checked" : ""}> Add the donation QR code under the button</label>
          </section>
          <section class="mk-sec"><h4><i>5</i>Sign-off</h4>
            <textarea class="input" id="f-sign" rows="3" placeholder="With gratitude,&#10;Name&#10;Title">${e(c.signoff || "")}</textarea>
            <div class="hint">The second line is shown in bold. The footer adds the unsubscribe link for you.</div>
            ${camp.status === "draft" ? '<button type="button" class="btn btn-sm btn-quiet mk-del" id="mk-del">Delete draft</button>' : ""}
          </section>
        </div>
        <div class="mk-prev">
          <div class="mk-prev-bar"><div class="seg-tabs mk-dev"><a href="#" data-dev="desk" class="on">Desktop</a><a href="#" data-dev="phone">Phone</a></div><span class="muted">Live preview</span></div>
          <div class="mk-inbox"><div class="mk-av">YBL</div><div><b id="pv-from">${e(set.from_name)}</b><span id="pv-subj"></span><small id="pv-pre"></small></div></div>
          <div class="mk-frame" id="mk-frame"><iframe id="mk-if" title="Email preview"></iframe></div>
        </div>
      </div></div>`;

    const ifr = $("#mk-if");
    const fitFrame = () => sizeFrame(ifr);
    ifr.onload = () => { fitFrame(); setTimeout(fitFrame, 400); };
    window.addEventListener("resize", fitFrame);
    const heroBox = () => {
      $("#mk-hero").innerHTML = c.hero
        ? `<img src="${e(previewHTML(c.hero))}" alt=""><div class="mk-hero-acts"><button type="button" class="btn btn-sm" id="h-change">Change photo</button><button type="button" class="btn btn-sm btn-quiet" id="h-rm">Remove</button></div>`
        : `<label class="dropzone mk-drop" id="h-drop"><input type="file" accept="image/*" class="sr-only" id="h-file"><b>Add a header photo</b><br><span class="muted">Drop it here or click. Wide photos work best (we'll resize it).</span></label>`;
      if ($("#h-file")) { $("#h-file").onchange = (ev) => upHero(ev.target.files[0]); dnd($("#h-drop"), upHero); }
      if ($("#h-change")) $("#h-change").onclick = () => { const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.onchange = () => upHero(f.files[0]); f.click(); };
      if ($("#h-rm")) $("#h-rm").onclick = () => { c.hero = ""; heroBox(); changed(); };
    };
    const upHero = async (file) => {
      if (!file) return;
      try { toast("Uploading photo…"); c.hero = await uploadImage(file, 1200); heroBox(); changed(); toast("Photo added"); } catch (x) { toast("Couldn't upload: " + x.message); }
    };
    const render = () => {
      camp.html = emailHTML(camp, set);
      ifr.srcdoc = previewHTML(camp.html);
      $("#pv-subj").textContent = camp.subject || "(no subject)";
      $("#pv-pre").textContent = camp.preheader ? " — " + camp.preheader : "";
      const n = (camp.subject || "").length;
      $("#subj-n").textContent = `${n} characters.`;
      $("#subj-n").style.color = n > 60 ? "var(--red)" : "";
    };
    const save = () => {
      clearTimeout(saveT);
      $("#mk-saved").textContent = "Saving…"; $("#mk-saved").className = "mk-saved busy";
      saving = saving.then(() => api.save({ id: camp.id, name: camp.name, subject: camp.subject, preheader: camp.preheader, content: camp.content, html: camp.html, audience: camp.audience, status: camp.status, send_at: camp.send_at || null }))
        .then(() => { dirty = false; if ($("#mk-saved")) { $("#mk-saved").textContent = "Saved"; $("#mk-saved").className = "mk-saved"; } })
        .catch((x) => { if ($("#mk-saved")) { $("#mk-saved").textContent = "Not saved"; $("#mk-saved").className = "mk-saved bad"; } toast("Couldn't save: " + x.message); });
      return saving;
    };
    const changed = () => { dirty = true; render(); clearTimeout(saveT); saveT = setTimeout(save, 700); };
    window.YBLAdmin.dirty = () => { if (dirty) save(); return false; }; // autosave instead of "unsaved changes?"
    const bind = (sel, fn) => ($(sel).oninput = (ev) => { fn(ev.target.value); changed(); });
    bind("#f-name", (v) => (camp.name = v));
    bind("#f-subject", (v) => (camp.subject = v));
    bind("#f-pre", (v) => (camp.preheader = v));
    bind("#f-kicker", (v) => (c.kicker = v));
    bind("#f-head", (v) => (c.headline = v));
    const styleTabs = () => $$("#f-style a").forEach((a) => a.classList.toggle("on", (c.style || "branded") === a.dataset.style));
    $$("#f-style a").forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); c.style = a.dataset.style; styleTabs(); changed(); }));
    styleTabs();
    bind("#f-body", (v) => (c.body = v));
    bind("#f-cta", (v) => (c.cta.text = v));
    bind("#f-url", (v) => (c.cta.url = v.trim()));
    bind("#f-sign", (v) => (c.signoff = v));
    $("#f-qr").onchange = (ev) => { c.qr = ev.target.checked; changed(); };
    $$(".mk-swatches button").forEach((b) => (b.onclick = () => { c.theme = b.dataset.theme; $$(".mk-swatches button").forEach((x) => x.classList.toggle("on", x === b)); changed(); }));
    $$(".mk-quick [data-url]").forEach((b) => (b.onclick = () => { c.cta.url = b.dataset.url; $("#f-url").value = c.cta.url; if (!c.cta.text) { c.cta.text = b.dataset.url === DONATE ? "Give today" : "Learn more"; $("#f-cta").value = c.cta.text; } changed(); }));
    $$(".mk-dev a").forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); $$(".mk-dev a").forEach((x) => x.classList.toggle("on", x === a)); $("#mk-frame").classList.toggle("phone", a.dataset.dev === "phone"); setTimeout(fitFrame, 50); }));
    // Formatting toolbar
    const ta = $("#f-body");
    const wrap = (pre, post = pre, ph = "text") => {
      const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en) || ph;
      ta.setRangeText(pre + sel + post, s, en, "end"); ta.focus(); c.body = ta.value; changed();
    };
    const block = (txt) => {
      const s = ta.selectionStart, before = ta.value.slice(0, s), after = ta.value.slice(ta.selectionEnd);
      const lead = before && !/\n\n$/.test(before) ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
      const tail = after && !/^\n\n/.test(after) ? "\n\n" : "";
      ta.setRangeText(lead + txt + tail, s, ta.selectionEnd, "end"); ta.focus(); c.body = ta.value; changed();
    };
    $$(".mk-tools [data-md]").forEach((b) => (b.onclick = () => {
      const k = b.dataset.md;
      if (k === "bold") return wrap("**");
      if (k === "italic") return wrap("*");
      if (k === "first") return wrap("", "", "{{first}}");
      if (k === "hr") return block("---");
      if (k === "list") { const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); return block((sel || "First item\nSecond item").split("\n").map((l) => "- " + l.replace(/^[-•]\s/, "")).join("\n")); }
      if (k === "quote") { const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); return block((sel || "Their words here").split("\n").map((l) => "> " + l).join("\n")); }
      if (k === "link") {
        const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
        const u = (window.prompt("Link address (https://…)", "https://") || "").trim();
        if (!okUrl(u)) return u && toast("That doesn't look like a link.");
        return wrap("[", `](${u})`, sel || "link text");
      }
      if (k === "photo") $("#f-photo").click();
    }));
    $("#f-photo").onchange = async (ev) => {
      const f = ev.target.files[0]; ev.target.value = "";
      if (!f) return;
      try { toast("Uploading photo…"); const u = await uploadImage(f, 1040); block(`![photo](${u})`); toast("Photo added"); } catch (x) { toast("Couldn't upload: " + x.message); }
    };
    heroBox(); render();

    $("#mk-test").onclick = async () => {
      const btn = $("#mk-test");
      if (!camp.subject.trim()) return toast("Add a subject line first.");
      await save();
      if (!YBL.CLOUD) return toast("Preview build: test emails aren't sent. The preview on the right is exactly what people get.");
      const team = (YBL.team ? YBL.team() : []).map((t) => t.email.toLowerCase());
      let to = myEmail();
      if (!team.includes(to)) to = team[0] || to;
      btn.disabled = true; btn.textContent = "Sending test…";
      try {
        const r = await api.test(camp.id, to);
        if (r === "sent") { toast(`Test sent to ${to}. Check your inbox (and spam).`); camp.content._tested = true; save(); }
        else if (r === "waiting") toast("The test is on its way. If it doesn't arrive in a few minutes, check campaign-send Logs in Supabase.");
        else toast("Test not sent: " + r);
      } catch (x) { toast("Couldn't send the test: " + x.message); }
      btn.disabled = false; btn.textContent = "Send me a test";
    };
    $("#mk-dup").onclick = () => duplicate(camp);
    if ($("#mk-unsched")) $("#mk-unsched").onclick = async () => { camp.status = "draft"; camp.send_at = null; await save(); toast("Back to draft. Nothing will be sent."); window.YBLAdmin.route(); };
    $("#mk-go").onclick = async () => { await save(); review(camp, set, contacts); };
    if ($("#mk-del")) armDelete($("#mk-del"), async () => { try { dirty = false; clearTimeout(saveT); await api.remove(camp.id); toast("Draft deleted"); location.hash = "#marketing"; } catch (x) { toast(x.message); } });
  }

  async function duplicate(camp) {
    try {
      const copy = { id: uid(), name: (camp.name || "Campaign") + " (copy)", subject: camp.subject, preheader: camp.preheader, content: JSON.parse(JSON.stringify({ ...(camp.content || {}), _tested: false })), html: camp.html, audience: camp.audience, status: "draft", send_at: null };
      await api.save(copy); toast("Copy made"); location.hash = "#marketing/" + copy.id;
    } catch (x) { toast("Couldn't copy: " + x.message); }
  }

  /* ---------- Review & send ---------- */
  function review(camp, set, contacts) {
    const c = camp.content || {};
    const aud = camp.audience = normAud(camp.audience);
    const subs = contacts.filter((x) => !x.unsubscribed_at);
    const count = (key, fn) => { const o = {}; subs.forEach((x) => fn(x).forEach((v) => (o[v] = (o[v] || 0) + 1))); return Object.keys(o).sort((a, b) => o[b] - o[a]).map((k) => [k, o[k]]); };
    const tagList = count("tags", (x) => x.tags || []);
    const progList = count("programs", (x) => x.programs || []);
    const srcList = count("source", (x) => [x.source || "manual"]);
    const SRC = { website: "Website", import: "Imported", manual: "Added by hand" };
    const progName = (id) => ((YBL.program && YBL.program(id)) || {}).name || id;
    const tomorrow9 = (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d; })();
    const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const day = (iso) => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
    const isoDay = (iso) => iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 10) : "";
    let when_ = camp.status === "scheduled" ? "later" : "now";
    let q = "";
    const chips = (list, key, label) => list.map(([v, n]) => `<button type="button" class="ws-chip ${aud[key].includes(v) ? "on" : ""}" data-k="${key}" data-v="${e(v)}">${e(label(v))} <b>${n}</b></button>`).join("");
    const m = mkModal("Review & send", `<div class="mk-review">
      <div class="mk-rv-sec"><h4>Who gets it</h4>
        <div class="seg-tabs mk-modes" id="rv-mode">
          <a href="#" data-mode="all">Everyone <em>${subs.length}</em></a><a href="#" data-mode="filter">Filter</a><a href="#" data-mode="pick">Hand-pick</a>
        </div>
        <p class="muted mk-mode-hint" id="rv-hint"></p>
        <div class="mk-filters" id="rv-filters">
          <div class="mk-frow"><span>Who</span><div class="mk-tagpick">${chips(tagList, "tags", tagLabel) || '<span class="muted">No groups yet</span>'}</div></div>
          <div class="mk-frow"><span>Joined</span><div class="mk-joined">
            <select class="input" id="rv-joined">${[["any", "Any time"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 3 months"], ["365", "Last 12 months"], ["year", "This year"], ["custom", "Between dates…"]].map(([v, l]) => `<option value="${v}" ${aud.joined.preset === v ? "selected" : ""}>${l}</option>`).join("")}</select>
            <span id="rv-range" class="mk-range"><input type="date" class="input" id="rv-from" value="${isoDay(aud.joined.from)}"> to <input type="date" class="input" id="rv-to" value="${isoDay(aud.joined.to)}"></span></div></div>
          ${progList.length ? `<div class="mk-frow"><span>Program</span><div class="mk-tagpick">${chips(progList, "programs", progName)}</div></div>` : ""}
          ${srcList.length > 1 ? `<div class="mk-frow"><span>Added from</span><div class="mk-tagpick">${chips(srcList, "sources", (v) => SRC[v] || v)}</div></div>` : ""}
          <div class="mk-frow" id="rv-leave"><span>Leave out</span><div class="mk-tagpick">${tagList.map(([v]) => `<button type="button" class="ws-chip ${aud.exclude.includes(v) ? "on" : ""}" data-k="exclude" data-v="${e(v)}">${e(tagLabel(v))}</button>`).join("")}</div></div>
        </div>
        <div class="mk-people">
          <div class="mk-people-bar"><input class="input" id="rv-q" placeholder="Search anyone by name or email to add or remove them"><span id="rv-bulk"></span></div>
          <div class="mk-addrow"><input class="input" id="rv-add" placeholder="Not on the list? Type or paste email addresses (as many as you like)"><button type="button" class="btn btn-sm btn-quiet" id="rv-addb">＋ Add</button></div>
          <div class="mk-people-list" id="rv-list"></div>
        </div>
        <div class="mk-count" id="rv-count"></div>
      </div>
      <div class="mk-rv-sec"><h4>When</h4>
        <div class="seg-tabs" id="rv-when"><a href="#" data-m="now">Send now</a><a href="#" data-m="later">Schedule</a></div>
        <div id="rv-later" class="mk-later"><input type="datetime-local" class="input" id="rv-at" value="${toLocalInput(camp.send_at ? new Date(camp.send_at) : tomorrow9)}"><span class="muted">Your time. It goes out within 5 minutes of this time.</span></div>
      </div>
      <div class="mk-rv-sec"><h4>Checklist</h4><ul class="mk-checks" id="rv-checks"></ul></div>
      <div class="mk-rv-foot"><button class="btn btn-quiet" data-close>Keep editing</button><button class="btn btn-red" id="rv-send"></button></div>
    </div>`, { wide: true });
    const el = m.el;
    // Filters only (ignoring hand-picked adds/removals): used to show who the filters match
    const byFilter = (x) => inAudience({ ...aud, include: [], skip: [], mode: aud.mode === "pick" ? "filter" : aud.mode, exclude: aud.mode === "pick" ? [] : aud.exclude }, x);
    const drawList = () => {
      const qq = q.toLowerCase().trim();
      const hit = (x) => !qq || `${x.email} ${x.first_name || ""} ${x.last_name || ""}`.toLowerCase().includes(qq);
      // While searching, show everyone who matches the search; otherwise the people the filters cover
      const rows = subs.filter((x) => (qq ? hit(x) : aud.mode === "pick" ? byFilter(x) || aud.include.includes(x.email) : byFilter(x) || aud.include.includes(x.email)));
      rows.sort((a, b) => Number(inAudience(aud, b)) - Number(inAudience(aud, a)) || String(b.signed_up_at || b.created_at || "").localeCompare(String(a.signed_up_at || a.created_at || "")));
      const shown = rows.slice(0, 300);
      $("#rv-list", el).innerHTML = shown.length ? `<table class="mk-table"><tbody>${shown.map((x) => {
        const on = inAudience(aud, x);
        const extra = aud.include.includes(x.email) ? '<span class="mk-flag add">added</span>' : aud.skip.includes(x.email) ? '<span class="mk-flag rm">removed</span>' : "";
        return `<tr class="${on ? "" : "off"}"><td style="width:34px"><input type="checkbox" data-em="${e(x.email)}" ${on ? "checked" : ""} aria-label="Send to ${e(x.email)}"></td>
          <td><b>${e(`${x.first_name || ""} ${x.last_name || ""}`.trim() || x.email.split("@")[0])}</b>${extra}<br><small class="muted">${e(x.email)}</small></td>
          <td>${(x.tags || []).map((t) => `<span class="mk-tag">${e(tagLabel(t))}</span>`).join(" ")}</td>
          <td class="muted" style="white-space:nowrap;font-size:.8rem">Joined ${e(day(x.signed_up_at || x.created_at))}</td></tr>`;
      }).join("")}</tbody></table>${rows.length > 300 ? `<p class="muted" style="margin:8px">Showing 300 of ${rows.length}. Search or filter to narrow it down.</p>` : ""}`
        : `<p class="muted" style="margin:14px">${qq ? "No one on the list matches that search." : aud.mode === "pick" ? "Search above or use the filters to find people, then tick who should get it." : "No one matches these filters."}</p>`;
      $$("#rv-list input[data-em]", el).forEach((cb) => (cb.onchange = () => {
        const em = cb.dataset.em, x = subs.find((y) => y.email === em), base = aud.mode !== "pick" && byFilter(x);
        aud.include = aud.include.filter((v) => v !== em); aud.skip = aud.skip.filter((v) => v !== em);
        if (cb.checked && !base) aud.include.push(em);
        if (!cb.checked && base) aud.skip.push(em);
        draw();
      }));
      const vis = rows.filter((x) => !inAudience(aud, x)).length, visOn = rows.length - vis;
      $("#rv-bulk", el).innerHTML = rows.length ? `${vis ? `<button type="button" class="btn btn-sm btn-quiet" id="rv-all">Select all ${rows.length > 300 ? rows.length : "shown"}</button>` : ""}${visOn ? `<button type="button" class="btn btn-sm btn-quiet" id="rv-none">Clear ${qq ? "shown" : "all"}</button>` : ""}` : "";
      if ($("#rv-all", el)) $("#rv-all", el).onclick = () => { rows.forEach((x) => { aud.skip = aud.skip.filter((v) => v !== x.email); if (!inAudience(aud, x)) aud.include.push(x.email); }); draw(); };
      if ($("#rv-none", el)) $("#rv-none", el).onclick = () => { rows.forEach((x) => { aud.include = aud.include.filter((v) => v !== x.email); if (inAudience(aud, x)) aud.skip.push(x.email); }); draw(); };
    };
    const draw = () => {
      $$("#rv-mode a", el).forEach((a) => a.classList.toggle("on", a.dataset.mode === aud.mode));
      $("#rv-hint", el).textContent = { all: "Everyone on the list who hasn't unsubscribed. Untick anyone who shouldn't get it.", filter: "Pick groups, when they joined or a program. Untick people to remove them, or search to add someone else.", pick: "Choose people one by one. Use the filters to narrow the list, then tick names or Select all." }[aud.mode];
      $("#rv-filters", el).style.display = aud.mode === "all" ? "none" : "";
      $("#rv-leave", el).style.display = aud.mode === "pick" ? "none" : "";
      $("#rv-range", el).style.display = aud.joined.preset === "custom" ? "" : "none";
      drawList();
      const list = audienceOf(contacts, aud), n = list.length;
      const base = subs.filter(byFilter).length;
      const lim = Number(set.daily_limit) || 0;
      $("#rv-count", el).innerHTML = `<b>${n.toLocaleString()}</b> ${n === 1 ? "person" : "people"} will get this email <span class="muted">· ${e(audienceLabel(aud))}</span>${lim && n > lim ? `<div class="mk-warn">Your email plan sends about <b>${lim}</b> a day. The rest will stop with a "Stopped" status; press <b>Resume</b> the next day and only people who didn't get it are sent. Upgrading Resend removes the limit.</div>` : ""}`;
      void base;
      $$("#rv-when a", el).forEach((a) => a.classList.toggle("on", a.dataset.m === when_));
      $("#rv-later", el).style.display = when_ === "later" ? "" : "none";
      const checks = [
        [!!n, "At least one person selected", "No one is selected yet."],
        [!!camp.subject.trim(), "Subject line", "Add a subject line."],
        [!!(c.body || "").replace(/Hi \{\{first\}\},?/i, "").trim() || !!c.headline, "Message", "The message is empty."],
        [!c.cta || !c.cta.text || okUrl(c.cta.url), "Button link works", "The button needs a full link (https://…)."],
        [!/\[(event name|date|day, date|time|place)\]/i.test(camp.subject + (c.body || "") + (c.headline || "")), "No [placeholders] left", "Replace the [brackets] from the template."],
        [true, "Unsubscribe link (added automatically)", ""],
        [!!c._tested || !YBL.CLOUD, "Test email sent to yourself", "Recommended: send yourself a test first.", true],
      ];
      $("#rv-checks", el).innerHTML = checks.map(([okv, l, bad, soft]) => `<li class="${okv ? "ok" : soft ? "soft" : "bad"}">${okv ? "✓" : soft ? "!" : "✕"} ${e(okv ? l : bad)}</li>`).join("");
      const btn = $("#rv-send", el);
      btn.disabled = checks.some(([okv, , , soft]) => !okv && !soft);
      btn.textContent = when_ === "later" ? `Schedule for ${when(new Date($("#rv-at", el).value).toISOString())}` : `Send to ${n.toLocaleString()} ${n === 1 ? "person" : "people"} now`;
      btn.classList.remove("arm"); btn._armed = false;
    };
    $$("#rv-mode a", el).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); aud.mode = a.dataset.mode; if (aud.mode === "pick") aud.skip = []; draw(); }));
    $$("[data-k]", el).forEach((b) => (b.onclick = () => { const k = b.dataset.k, v = b.dataset.v; aud[k] = aud[k].includes(v) ? aud[k].filter((x) => x !== v) : [...aud[k], v]; b.classList.toggle("on"); draw(); }));
    const setRange = () => {
      const f = $("#rv-from", el).value, t = $("#rv-to", el).value;
      aud.joined.from = f ? new Date(f + "T00:00:00").toISOString() : null;
      aud.joined.to = t ? new Date(t + "T23:59:59").toISOString() : null;
      draw();
    };
    $("#rv-joined", el).onchange = (ev) => { aud.joined.preset = ev.target.value; if (aud.joined.preset !== "custom") { aud.joined.from = aud.joined.to = null; } else setRange(); draw(); };
    $("#rv-from", el).onchange = setRange; $("#rv-to", el).onchange = setRange;
    let qt = null;
    $("#rv-q", el).oninput = (ev) => { clearTimeout(qt); qt = setTimeout(() => { q = ev.target.value; drawList(); }, 150); };
    $$("#rv-when a", el).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); when_ = a.dataset.m; draw(); }));
    $("#rv-at", el).oninput = draw;
    const addTyped = async () => {
      const inp = $("#rv-add", el), found = parseEmails(inp.value);
      if (!found.length) return toast("Type at least one full email address.");
      const have = new Map(contacts.map((x) => [x.email, x]));
      const fresh = found.filter((em) => !have.has(em)).map((em) => ({ email: em, first_name: guessFirst(em), last_name: "", tags: ["custom"], source: "manual", signed_up_at: new Date().toISOString() }));
      try { if (fresh.length) await api.upsertContacts(fresh); } catch (x) { return toast("Couldn't add: " + x.message); }
      fresh.forEach((r) => { const row = { created_at: new Date().toISOString(), unsubscribed_at: null, programs: [], ...r }; contacts.push(row); subs.push(row); });
      const blocked = found.filter((em) => (have.get(em) || {}).unsubscribed_at);
      found.filter((em) => !blocked.includes(em)).forEach((em) => { aud.skip = aud.skip.filter((v) => v !== em); if (!aud.include.includes(em)) aud.include.push(em); });
      inp.value = ""; draw();
      toast(`${found.length - blocked.length} added${blocked.length ? ` · ${blocked.length} unsubscribed earlier and won't be emailed` : ""}`);
    };
    $("#rv-addb", el).onclick = addTyped;
    $("#rv-add", el).onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); addTyped(); } };
    $("#rv-send", el).onclick = async () => {
      const btn = $("#rv-send", el);
      if (when_ === "later") {
        const at = new Date($("#rv-at", el).value);
        if (!(at > new Date())) return toast("Pick a time in the future.");
        camp.status = "scheduled"; camp.send_at = at.toISOString();
      } else {
        if (!btn._armed) { btn._armed = true; btn.classList.add("arm"); btn.textContent = "Click again to send for real"; return; }
        camp.status = "queued"; camp.send_at = null;
      }
      btn.disabled = true;
      try {
        camp.html = emailHTML(camp, set);
        await api.save({ id: camp.id, name: camp.name, subject: camp.subject, preheader: camp.preheader, content: camp.content, html: camp.html, audience: aud, status: camp.status, send_at: camp.send_at });
        window.YBLAdmin.dirty = null;
        m.close();
        toast(when_ === "later" ? `Scheduled for ${when(camp.send_at)}` : YBL.CLOUD ? "Sending now. You can watch it here." : "Preview build: marked as sent (no emails go out).");
        if (when_ === "later") location.hash = "#marketing"; else window.YBLAdmin.route();
      } catch (x) { btn.disabled = false; toast("Couldn't start: " + x.message); camp.status = "draft"; }
    };
    // Save the audience choice even if they close without sending
    const keep = () => api.save({ id: camp.id, audience: aud }).catch(() => {});
    el.addEventListener("click", (ev) => { if ((ev.target === el || ev.target.closest("[data-close]")) && camp.status !== "queued") keep(); });
    draw();
  }

  const pct2 = (a, b) => (Number(b) ? Math.round(((Number(a) || 0) / Number(b)) * 100) + "%" : "—");
  const EVENT = { delivered: ["Delivered", "#1a9a4b"], opened: ["Opened", "#2c5aa0"], clicked: ["Clicked", "#7a3fb0"], bounced: ["Bounced", "#d71920"], complained: ["Marked spam", "#d71920"], delivery_delayed: ["Delayed", "#c77700"] };

  /* ---------- Results (sending / sent / stopped) ---------- */
  async function results(camp, set) {
    const st = camp.stats || {};
    const live = ["queued", "sending"].includes(camp.status);
    const total = Number(st.recipients) || 0, sent = Number(st.sent) || 0, failed = Number(st.failed) || 0;
    const pct = total ? Math.round((sent / total) * 100) : live ? 2 : 0;
    view().innerHTML = `<div class="mk-ed" data-no-live>
      <div class="mk-ed-top"><a class="ws-back" href="#marketing">← Campaigns</a><h2 class="mk-title">${e(camp.name)}</h2>${pill(camp.status)}
        <div class="mk-ed-btns">
          ${live ? '<button class="btn btn-sm btn-quiet" id="r-stop">Stop sending</button>' : ""}
          ${["failed", "canceled"].includes(camp.status) ? '<button class="btn btn-sm btn-red" id="r-resume">Resume sending</button><button class="btn btn-sm btn-quiet" id="r-edit">Edit as draft</button>' : ""}
          <button class="btn btn-sm btn-quiet" id="r-dup">Duplicate</button></div></div>
      ${st.error ? `<div class="mk-warn" style="margin-bottom:14px">${e(st.error)}</div>` : ""}
      <div class="kpis slim">
        <div class="kpi" style="--k:var(--ink)"><small>Recipients</small><b>${total.toLocaleString()}</b><span>${e(audienceLabel(camp.audience))}</span></div>
        <div class="kpi" style="--k:var(--green)"><small>Sent</small><b>${sent.toLocaleString()}</b><span>${st.tracked_at ? `${Number(st.delivered) || 0} delivered · ` : ""}${camp.sent_at ? "Finished " + e(when(camp.sent_at)) : live ? "In progress…" : ""}</span></div>
        <div class="kpi" style="--k:var(--red)"><small>Failed</small><b>${failed.toLocaleString()}</b><span>${failed ? "see list below" : "none"}</span></div>
        <div class="kpi" style="--k:#2c5aa0"><small>Opened</small><b>${pct2(st.opened, sent)}</b><span>${Number(st.opened) || 0} people · ${Number(st.clicked) || 0} clicked (${pct2(st.clicked, sent)})</span></div>
      </div>
      <p class="muted mk-track-note">${st.tracked_at ? `Opens, clicks and bounces update every 15 minutes (last ${e(when(st.tracked_at))}).${st.bounced ? ` ${st.bounced} bounced.` : ""}` : camp.status === "sent" && !st.preview ? "Opens, clicks and bounces appear here within 15 minutes of sending." : ""} Opens are approximate: some email apps block or pre-load images.</p>
      ${live || camp.status === "failed" ? `<div class="mk-progress"><i style="width:${pct}%"></i></div><p class="muted" style="margin:6px 0 16px">${live ? `Sending in batches of 100… ${sent} of ${total || "…"} done. You can leave this page; it keeps going.` : `${sent} of ${total} sent before it stopped.`}</p>` : ""}
      <div class="mk-ed-grid">
        <div class="panel"><div class="ph"><h3>Recipients</h3><input class="input" id="r-q" placeholder="Search email" style="max-width:220px"></div><div id="r-list" class="mk-list"><p class="muted">Loading…</p></div></div>
        <div class="mk-prev"><div class="mk-inbox"><div class="mk-av">YBL</div><div><b>${e(set.from_name)}</b><span>${e(camp.subject)}</span><small>${camp.preheader ? " — " + e(camp.preheader) : ""}</small></div></div><div class="mk-frame"><iframe id="mk-if" title="Email"></iframe></div></div>
      </div></div>`;
    const ifr = $("#mk-if");
    ifr.onload = () => { sizeFrame(ifr); setTimeout(() => sizeFrame(ifr), 400); };
    ifr.srcdoc = previewHTML(camp.html || "");
    $("#r-dup").onclick = () => duplicate(camp);
    if ($("#r-stop")) $("#r-stop").onclick = async () => { try { await api.save({ id: camp.id, status: "canceled" }); toast("Stopped. People already sent keep their email."); window.YBLAdmin.route(); } catch (x) { toast(x.message); } };
    if ($("#r-resume")) $("#r-resume").onclick = async () => { try { await api.save({ id: camp.id, status: "queued" }); toast("Resuming. Only people who haven't received it are sent."); setTimeout(() => window.YBLAdmin.route(), 800); } catch (x) { toast(x.message); } };
    if ($("#r-edit")) $("#r-edit").onclick = async () => { try { await api.save({ id: camp.id, status: "draft" }); window.YBLAdmin.route(); } catch (x) { toast(x.message); } };
    let rows = [];
    try { rows = await api.sends(camp.id); } catch (x) { $("#r-list").innerHTML = `<p class="muted">${e(x.message)}</p>`; return; }
    const draw = () => {
      const q = ($("#r-q").value || "").toLowerCase();
      const list = rows.filter((r) => !q || r.email.includes(q)).sort((a, b) => (a.status === "failed" ? -1 : 0) - (b.status === "failed" ? -1 : 0));
      $("#r-list").innerHTML = list.length ? `<table class="mk-table"><tbody>${list.slice(0, 400).map((r) => `<tr><td>${e(r.email)}</td><td>${r.status === "sent" ? (EVENT[r.last_event] ? `<span class="ws-pill" style="--c:${EVENT[r.last_event][1]}">${EVENT[r.last_event][0]}</span>` : '<span class="ws-pill" style="--c:#1a9a4b">Sent</span>') : r.status === "failed" ? `<span class="ws-pill" style="--c:#d71920" title="${e(r.error || "")}">Failed</span><small class="muted"> ${e((r.error || "").slice(0, 80))}</small>` : '<span class="ws-pill" style="--c:#c77700">Waiting</span>'}</td></tr>`).join("")}</tbody></table>${list.length > 400 ? `<p class="muted">+ ${list.length - 400} more</p>` : ""}` : `<p class="muted">${YBL.CLOUD ? "No recipients yet." : "Preview build: no recipient list."}</p>`;
    };
    $("#r-q").oninput = draw; draw();
    if (live) pollTimer = setTimeout(async () => { if (!location.hash.startsWith("#marketing/" + camp.id)) return; const fresh = await api.campaign(camp.id).catch(() => null); if (fresh) results(fresh, set); }, 4000);
  }

  /* ---------- Audience ---------- */
  async function audienceTab(q = "", tagF = "") {
    const contacts = state.contacts = await api.contacts();
    const subs = contacts.filter((c) => !c.unsubscribed_at);
    const tagCounts = {};
    subs.forEach((c) => (c.tags || []).forEach((t) => (tagCounts[t] = (tagCounts[t] || 0) + 1)));
    $("#mk").innerHTML = `
      <div class="mk-aud-head">
        <div><h3 style="margin:0">${subs.length.toLocaleString()} subscribed <span class="muted" style="font-weight:600;font-size:.9rem">· ${contacts.length - subs.length} unsubscribed</span></h3>
        <p class="muted" style="margin:4px 0 0;font-size:.88rem">Tags make groups you can email (families, donors…). Unsubscribed people are never emailed.</p></div>
        <div class="ws-actions"><button class="btn btn-sm btn-red" id="a-sync">↻ Sync from website</button><button class="btn btn-sm btn-quiet" id="a-import">Import CSV</button><button class="btn btn-sm btn-quiet" id="a-add">+ Add person</button><button class="btn btn-sm btn-quiet" id="a-export">Export</button></div>
      </div>
      <div class="chip-bar"><button class="ws-chip ${!tagF ? "on" : ""}" data-f="">All <b>${contacts.length}</b></button>${Object.keys(tagCounts).sort((a, b) => tagCounts[b] - tagCounts[a]).map((t) => `<button class="ws-chip ${tagF === t ? "on" : ""}" data-f="${e(t)}">${e(tagLabel(t))} <b>${tagCounts[t]}</b></button>`).join("")}<button class="ws-chip ${tagF === "__unsub" ? "on" : ""}" data-f="__unsub">Unsubscribed <b>${contacts.length - subs.length}</b></button></div>
      <div class="panel"><input class="input" id="a-q" placeholder="Search name or email" value="${e(q)}" style="margin-bottom:10px"><div id="a-list" class="mk-list"></div></div>`;
    const draw = () => {
      const qq = ($("#a-q").value || "").toLowerCase().trim();
      const list = contacts.filter((c) => (tagF === "__unsub" ? c.unsubscribed_at : !tagF || (c.tags || []).includes(tagF)) && (!qq || `${c.email} ${c.first_name} ${c.last_name}`.toLowerCase().includes(qq)));
      $("#a-list").innerHTML = list.length ? `<table class="mk-table"><thead><tr><th>Email</th><th>Name</th><th>Groups</th><th>Joined</th><th>Status</th></tr></thead><tbody>${list.slice(0, 500).map((c) => `<tr data-em="${e(c.email)}" class="${c.unsubscribed_at ? "unsub" : ""}"><td>${e(c.email)}</td><td>${e(`${c.first_name || ""} ${c.last_name || ""}`.trim() || "—")}</td><td>${(c.tags || []).map((t) => `<span class="mk-tag">${e(tagLabel(t))}</span>`).join(" ")}</td><td class="muted" style="white-space:nowrap">${e(new Date(c.signed_up_at || c.created_at || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }))}</td><td>${c.unsubscribed_at ? '<span class="ws-pill" style="--c:#8a8a8a">Unsubscribed</span>' : '<span class="ws-pill" style="--c:#1a9a4b">Subscribed</span>'}</td></tr>`).join("")}</tbody></table>${list.length > 500 ? `<p class="muted">Showing 500 of ${list.length}. Search to narrow it down.</p>` : ""}`
        : `<div class="mk-empty"><p>${contacts.length ? "No one matches." : "Your list is empty. <b>Sync from website</b> pulls in families who said yes to updates, newsletter sign-ups, donors and the team."}</p></div>`;
      $$("#a-list tr[data-em]").forEach((tr) => (tr.onclick = () => contactModal(contacts.find((c) => c.email === tr.dataset.em))));
    };
    $("#a-q").oninput = draw; draw();
    $$(".chip-bar [data-f]").forEach((b) => (b.onclick = () => audienceTab($("#a-q").value, b.dataset.f).catch(failView)));
    $("#a-sync").onclick = async () => {
      const b = $("#a-sync"); b.disabled = true; b.textContent = "Syncing…";
      try { const n = await api.sync(); toast(`Synced: ${n} people added or updated`); await audienceTab(); } catch (x) { toast("Sync failed: " + (x.message === "NOT_READY" ? "run the marketing database step first" : x.message)); b.disabled = false; b.textContent = "↻ Sync from website"; }
    };
    $("#a-add").onclick = () => contactModal(null);
    $("#a-import").onclick = () => importContacts(contacts);
    $("#a-export").onclick = () => {
      const esc = (v) => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
      YBL.download(`ybl-mailing-list-${new Date().toISOString().slice(0, 10)}.csv`, [["email", "first_name", "last_name", "tags", "status"], ...contacts.map((c) => [c.email, c.first_name, c.last_name, (c.tags || []).join(";"), c.unsubscribed_at ? "unsubscribed" : "subscribed"])].map((r) => r.map(esc).join(",")).join("\n"));
    };
  }

  function contactModal(c) {
    const isNew = !c;
    c = c || { email: "", first_name: "", last_name: "", tags: [], unsubscribed_at: null };
    const known = [...new Set([...Object.keys(TAG_LABEL), ...(state.contacts || []).flatMap((x) => x.tags || [])])];
    let tags = [...(c.tags || [])];
    const m = mkModal(isNew ? "Add person" : c.email, `<form id="ct" class="grid g2" novalidate style="gap:12px">
      <label class="field span2"><span>Email</span><input class="input" name="email" type="email" value="${e(c.email)}" ${isNew ? "" : "readonly"} required></label>
      <label class="field"><span>First name</span><input class="input" name="first" value="${e(c.first_name || "")}"></label>
      <label class="field"><span>Last name</span><input class="input" name="last" value="${e(c.last_name || "")}"></label>
      <div class="field span2"><span>Groups</span><div class="mk-tagpick" id="ct-tags"></div><div style="display:flex;gap:8px;margin-top:8px"><input class="input" id="ct-new" placeholder="New group, e.g. volunteers" style="max-width:260px"><button type="button" class="btn btn-sm btn-quiet" id="ct-addtag">Add group</button></div></div>
      ${isNew ? '<p class="muted span2" style="margin:0;font-size:.85rem">Only add people who agreed to hear from YBL.</p>' : `<div class="span2 mk-unsub-row">${c.unsubscribed_at ? `<span>Unsubscribed ${e(when(c.unsubscribed_at))}. Only resubscribe if they asked you to.</span><button type="button" class="btn btn-sm btn-quiet" id="ct-resub">Resubscribe</button>` : `<span>Subscribed</span><button type="button" class="btn btn-sm btn-quiet" id="ct-unsub">Unsubscribe them</button>`}</div>`}
      <div class="span2" style="display:flex;justify-content:space-between;gap:8px;margin-top:6px">${isNew ? "<span></span>" : '<button type="button" class="btn btn-sm btn-quiet mk-del" id="ct-del">Delete</button>'}<button class="btn btn-red">${isNew ? "Add" : "Save"}</button></div>
    </form>`);
    const drawTags = () => { $("#ct-tags", m.el).innerHTML = [...new Set([...known, ...tags])].map((t) => `<button type="button" class="ws-chip ${tags.includes(t) ? "on" : ""}" data-t="${e(t)}">${e(tagLabel(t))}</button>`).join(""); $$("#ct-tags [data-t]", m.el).forEach((b) => (b.onclick = () => { const t = b.dataset.t; tags = tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]; drawTags(); })); };
    drawTags();
    $("#ct-addtag", m.el).onclick = () => { const t = $("#ct-new", m.el).value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); if (t && !tags.includes(t)) { tags.push(t); known.push(t); } $("#ct-new", m.el).value = ""; drawTags(); };
    const done = async (patch, msg) => { try { await api.upsertContacts([patch]); m.close(); toast(msg); audienceTab().catch(failView); } catch (x) { toast(x.message); } };
    if ($("#ct-unsub", m.el)) $("#ct-unsub", m.el).onclick = () => done({ email: c.email, unsubscribed_at: nowISO() }, "Unsubscribed");
    if ($("#ct-resub", m.el)) $("#ct-resub", m.el).onclick = () => done({ email: c.email, unsubscribed_at: null }, "Resubscribed");
    if ($("#ct-del", m.el)) armDelete($("#ct-del", m.el), async () => { try { await api.removeContact(c.email); m.close(); toast("Deleted"); audienceTab().catch(failView); } catch (x) { toast(x.message); } });
    $("#ct", m.el).onsubmit = (ev) => {
      ev.preventDefault();
      const f = new FormData(ev.target);
      const email = String(f.get("email") || "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Enter a valid email.");
      if (isNew && (state.contacts || []).some((x) => x.email === email)) return toast("That email is already on the list.");
      done({ email, first_name: String(f.get("first") || "").trim(), last_name: String(f.get("last") || "").trim(), tags, ...(isNew ? { source: "manual" } : {}) }, isNew ? "Added" : "Saved");
    };
  }

  function importContacts(existing) {
    const m = mkModal("Import contacts", `<div class="grid" style="gap:12px">
      <p class="muted" style="margin:0;font-size:.9rem">Upload a CSV (Google Sheets: File → Download → CSV) with an <b>email</b> column. First name, last name and tags/groups columns are picked up if present. People who unsubscribed stay unsubscribed.</p>
      <label class="dropzone" id="im-drop"><input type="file" accept=".csv,text/csv" class="sr-only" id="im-file"><b style="font-family:var(--display);font-size:1.1rem;text-transform:uppercase">Choose CSV file</b><br><span class="muted">or drop it here</span></label>
      <div id="im-out"></div></div>`, { wide: true });
    const handle = (file) => {
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        const rows = parseCSV(String(rd.result));
        if (rows.length < 2) return ($("#im-out", m.el).innerHTML = '<p class="muted">That file looks empty.</p>');
        const head = rows[0].map((h) => h.toLowerCase().trim());
        const find = (...keys) => head.findIndex((h) => keys.some((k) => h === k || h.includes(k)));
        let ei = find("email", "e-mail");
        if (ei < 0) ei = rows[1].findIndex((v) => /@/.test(v));
        if (ei < 0) return ($("#im-out", m.el).innerHTML = '<p class="muted">No email column found.</p>');
        const fi = find("first"), li = find("last"), ti = find("tag", "group", "list");
        const ni = fi < 0 ? find("name") : -1;
        const have = new Map(existing.map((c) => [c.email, c]));
        const seen = new Set(); const out = []; let bad = 0;
        rows.slice(1).forEach((r) => {
          const email = String(r[ei] || "").trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { bad++; return; }
          if (seen.has(email)) return; seen.add(email);
          let first = fi >= 0 ? r[fi] : "", last = li >= 0 ? r[li] : "";
          if (ni >= 0 && r[ni]) { const p = String(r[ni]).trim().split(/\s+/); first = p[0]; last = p.slice(1).join(" "); }
          const tags = ti >= 0 ? String(r[ti] || "").split(/[;|,]/).map((t) => t.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")).filter(Boolean) : [];
          out.push({ email, first: String(first || "").trim(), last: String(last || "").trim(), tags });
        });
        const isNew = out.filter((x) => !have.has(x.email)).length;
        $("#im-out", m.el).innerHTML = `<div class="ws-banner on"><span><b>${out.length}</b> people found · <b>${isNew}</b> new · ${out.length - isNew} already on the list${bad ? ` · ${bad} rows without a valid email skipped` : ""}</span></div>
          <label class="field"><span>Add everyone in this file to a group (optional)</span><input class="input" id="im-tag" placeholder="e.g. donors, volunteers, partners"></label>
          <label class="mk-check"><input type="checkbox" id="im-ok"> These people agreed to hear from YBL</label>
          <div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="btn btn-red" id="im-go" disabled>Import ${out.length}</button></div>`;
        $("#im-ok", m.el).onchange = (ev) => ($("#im-go", m.el).disabled = !ev.target.checked);
        $("#im-go", m.el).onclick = async () => {
          const extra = $("#im-tag", m.el).value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
          const rowsUp = out.map((x) => {
            const o = have.get(x.email);
            const tags = [...new Set([...((o && o.tags) || []), ...x.tags, ...(extra ? [extra] : [])])];
            return o ? { email: x.email, first_name: o.first_name || x.first, last_name: o.last_name || x.last, tags } : { email: x.email, first_name: x.first, last_name: x.last, tags, source: "import" };
          });
          $("#im-go", m.el).disabled = true; $("#im-go", m.el).textContent = "Importing…";
          try { await api.upsertContacts(rowsUp); m.close(); toast(`Imported ${rowsUp.length}`); audienceTab().catch(failView); } catch (x) { toast("Import failed: " + x.message); $("#im-go", m.el).disabled = false; }
        };
      };
      rd.readAsText(file);
    };
    $("#im-file", m.el).onchange = (ev) => handle(ev.target.files[0]);
    dnd($("#im-drop", m.el), handle);
  }

  /* ---------- Settings ---------- */
  async function settingsTab() {
    const s = state.settings = await api.settings();
    $("#mk").innerHTML = `<form class="panel mk-settings" id="st" novalidate>
      <div class="grid g2" style="gap:14px">
        <label class="field"><span>From name</span><input class="input" name="from_name" value="${e(s.from_name)}"><div class="hint">Shown as the sender. Address: no-reply@ybleaders.org</div></label>
        <label class="field"><span>Replies go to</span><input class="input" name="reply_to" type="email" value="${e(s.reply_to)}"></label>
        <label class="field span2"><span>Mailing address for the footer</span><input class="input" name="address" value="${e(s.address)}" placeholder="Street, Pittsburgh, PA 152xx"><div class="hint">US email law asks bulk senders to include a postal address (a P.O. box is fine).</div></label>
        <label class="field span2"><span>Extra footer line <small class="muted">(optional)</small></span><input class="input" name="footer_note" value="${e(s.footer_note)}" placeholder="e.g. Gifts are processed by New Sun Rising, YBL's fiscal sponsor."></label>
        <label class="field span2"><span>Default sign-off for new campaigns</span><textarea class="input" name="signoff" rows="3">${e(s.signoff)}</textarea></label>
        <label class="field"><span>Emails per day on your plan</span><input class="input" name="daily_limit" type="number" min="0" value="${e(s.daily_limit)}"><div class="hint">Resend free plan: 100/day, 3,000/month. Used for the warning before sending.</div></label>
      </div>
      <div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn btn-red">Save settings</button></div></form>`;
    $("#st").onsubmit = async (ev) => {
      ev.preventDefault();
      const f = Object.fromEntries(new FormData(ev.target));
      if (f.reply_to && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.reply_to)) return toast("Reply-to needs a valid email.");
      const data = { ...s, ...f, daily_limit: Number(f.daily_limit) || 0 };
      try { await api.saveSettings(data); state.settings = data; toast("Saved. New and edited campaigns use these settings."); } catch (x) { toast(x.message); }
    };
  }

  /* ---------- helpers ---------- */
  const mkModal = (title, html, opts) => window.openModal(title, `<div class="mk-m">${html}</div>`, opts);
  // Show the email at its real width (680 desktop / 375 phone) and scale it down to fit the column
  function sizeFrame(ifr) {
    const box = ifr.parentElement; if (!box) return;
    const phone = box.classList.contains("phone");
    const w = phone ? 370 : 680;
    ifr.style.width = w + "px";
    let h = 900; try { h = Math.max(500, ifr.contentDocument.documentElement.scrollHeight + 8); } catch (x) { /* ignore */ }
    ifr.style.height = h + "px";
    const s = Math.min(1, box.clientWidth / w);
    ifr.style.transform = s < 1 ? `scale(${s})` : "";
    box.style.height = h * s + "px";
  }

  function dnd(zone, fn) {
    zone.addEventListener("dragover", (ev) => { ev.preventDefault(); zone.classList.add("over"); });
    zone.addEventListener("dragleave", () => zone.classList.remove("over"));
    zone.addEventListener("drop", (ev) => { ev.preventDefault(); zone.classList.remove("over"); fn(ev.dataTransfer.files[0]); });
  }
  function armDelete(btn, run) {
    let armed = false, t = null; const label = btn.textContent;
    btn.onclick = () => {
      if (armed) { clearTimeout(t); btn.disabled = true; run(); return; }
      armed = true; btn.classList.add("arm"); btn.textContent = "Click again to delete";
      t = setTimeout(() => { armed = false; btn.classList.remove("arm"); btn.textContent = label; }, 4000);
    };
  }
  // Resize to a web-friendly JPEG, then upload to the public media bucket (preview build: keep it in the browser)
  async function uploadImage(file, maxW) {
    if (!/^image\//.test(file.type)) throw new Error("Choose a photo (JPG or PNG).");
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Couldn't read that photo.")); i.src = URL.createObjectURL(file); });
    const w = Math.min(maxW, img.naturalWidth), h = Math.round((img.naturalHeight / img.naturalWidth) * w);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    cv.getContext("2d").drawImage(img, 0, 0, w, h);
    if (!YBL.CLOUD || !YBL.uploadFile) return cv.toDataURL("image/jpeg", 0.82);
    const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.82));
    return YBL.uploadFile(blob, "email", (file.name || "photo").replace(/\.\w+$/, "") + ".jpg");
  }
  function parseCSV(text) {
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

  /* ---------- Write an email: type any addresses, plain or branded, send ---------- */
  const EMAIL_RX = /[A-Z0-9._%+'-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
  const parseEmails = (t) => [...new Set((String(t || "").match(EMAIL_RX) || []).map((x) => x.toLowerCase()))];
  function guessFirst(em) {
    const t = (YBL.team ? YBL.team() : []).find((x) => String(x.email || "").toLowerCase() === em);
    if (t && t.name) return t.name.split(" ")[0];
    return "";
  }
  async function writeEmail(pre = {}) {
    let set, contacts;
    try { [set, contacts] = await Promise.all([state.settings || api.settings(), state.contacts || api.contacts()]); } catch (x) { return toast(x.message === "NOT_READY" ? "Run the marketing database step first." : x.message); }
    state.settings = set; state.contacts = contacts;
    const team = (YBL.team ? YBL.team() : []).map((t) => ({ email: String(t.email || "").toLowerCase(), name: t.name || "", title: t.title || "" }));
    const people = new Map();
    team.forEach((t) => people.set(t.email, { email: t.email, name: t.name, team: true }));
    contacts.forEach((c) => { const n = `${c.first_name || ""} ${c.last_name || ""}`.trim(); const o = people.get(c.email); people.set(c.email, { email: c.email, name: n || (o && o.name) || "", unsub: !!c.unsubscribed_at, team: o && o.team }); });
    const me = team.find((t) => t.email === myEmail()) || {};
    const acct = YBL.currentAccount() || {};
    const sign = [me.name || `${acct.first || ""} ${acct.last || ""}`.trim(), me.title, "Young Born Leaders"].filter(Boolean).join("\n");
    const st = { to: [...(pre.to || [])], subject: pre.subject || "", body: pre.body || "Hi {{first|there}},\n\n", style: "letter", cta: { text: "", url: "" }, sign, id: uid() };
    const m = mkModal("Write an email", `<div class="mk-write">
      <div class="mk-w-form">
        <div class="field mk-to"><span>To</span><div class="mk-tobox" id="w-box"><span id="w-chips"></span><input id="w-to" placeholder="Type an email or a name, then Enter" autocomplete="off"></div><div class="mk-sug" id="w-sug" hidden></div>
          <div class="hint">Paste a whole list (commas, spaces or new lines all work). People on your mailing list and the team show up as you type.</div></div>
        <label class="field"><span>Subject</span><input class="input" id="w-subj" maxlength="140" value="${e(st.subject)}" placeholder="What it's about"></label>
        <label class="field"><span>Message</span><textarea class="input" id="w-body" rows="11">${e(st.body)}</textarea>
          <div class="hint"><b>**bold**</b>, <i>*italic*</i>, [link text](https://…), "- " for a list. <b>{{first|there}}</b> = their first name.</div></label>
        <div class="field"><span>Look</span><div class="seg-tabs" id="w-style"><a href="#" data-s="letter">Simple letter</a><a href="#" data-s="branded">YBL branded</a></div></div>
        <details class="mk-w-more"><summary>Add a button</summary><div class="g2 grid" style="gap:10px;margin-top:8px"><input class="input" id="w-ctat" placeholder="Button text, e.g. RSVP"><input class="input" id="w-ctau" placeholder="https://…"></div></details>
        <label class="field"><span>Signature</span><textarea class="input" id="w-sign" rows="3">${e(st.sign)}</textarea></label>
      </div>
      <div class="mk-w-prev"><div class="mk-inbox"><div class="mk-av">YBL</div><div><b>${e(set.from_name)}</b><span id="w-ps"></span></div></div><div class="mk-frame phone" id="w-frame"><iframe id="w-ifr" title="Preview"></iframe></div></div>
    </div>
    <div class="mk-rv-foot"><span class="muted" id="w-stat"></span><button class="btn btn-quiet" id="w-full">Open in full editor</button><button class="btn btn-quiet" id="w-test">Send me a test</button><button class="btn btn-red" id="w-send">Send</button></div>`, { wide: true });
    const el = m.el, ifr = $("#w-ifr", el);
    const camp = () => ({ id: st.id, name: `Email: ${st.subject || "untitled"}`, subject: st.subject, preheader: String(st.body).replace(/\{\{[^}]*\}\}/g, "").replace(/[*_#>\[\]()-]/g, "").replace(/^\s*Hi\s*,?/i, "").replace(/\s+/g, " ").trim().slice(0, 110),
      content: { style: st.style, kicker: "Young Born Leaders", hero: "", headline: "", theme: "red", qr: false, signoff: st.sign, cta: st.cta, body: st.body }, audience: normAud({ mode: "pick", include: st.to }) });
    const chips = () => {
      $("#w-chips", el).innerHTML = st.to.map((em) => { const p = people.get(em) || {}; return `<span class="mk-tochip ${p.unsub ? "bad" : ""}" title="${e(em)}${p.unsub ? " · unsubscribed: won't get it" : ""}">${e(p.name || em)}<button type="button" data-x="${e(em)}" aria-label="Remove">×</button></span>`; }).join("");
      $$("[data-x]", el).forEach((b) => (b.onclick = () => { st.to = st.to.filter((x) => x !== b.dataset.x); chips(); paint(); }));
    };
    const addTo = (list) => { list.forEach((em) => { if (!st.to.includes(em)) st.to.push(em); }); chips(); paint(); };
    const sug = () => {
      const q = $("#w-to", el).value.trim().toLowerCase(), box = $("#w-sug", el);
      if (q.length < 2) { box.hidden = true; return; }
      const hits = [...people.values()].filter((p) => !st.to.includes(p.email) && `${p.name} ${p.email}`.toLowerCase().includes(q)).slice(0, 7);
      box.hidden = !hits.length;
      box.innerHTML = hits.map((p) => `<button type="button" data-em="${e(p.email)}"><b>${e(p.name || p.email)}</b> <small>${e(p.email)}${p.team ? " · YBL team" : ""}${p.unsub ? " · unsubscribed" : ""}</small></button>`).join("");
      $$("[data-em]", box).forEach((b) => (b.onmousedown = (ev) => { ev.preventDefault(); addTo([b.dataset.em]); $("#w-to", el).value = ""; box.hidden = true; }));
    };
    const toInput = $("#w-to", el);
    toInput.oninput = () => { const v = toInput.value; if (/[,;\s]$/.test(v) && parseEmails(v).length) { addTo(parseEmails(v)); toInput.value = ""; } sug(); };
    toInput.onpaste = () => setTimeout(() => { const f = parseEmails(toInput.value); if (f.length) { addTo(f); toInput.value = ""; } }, 0);
    toInput.onkeydown = (ev) => {
      if (ev.key === "Enter" || ev.key === "Tab") { const f = parseEmails(toInput.value); const first = $("#w-sug [data-em]", el); if (f.length) { ev.preventDefault(); addTo(f); toInput.value = ""; } else if (first && ev.key === "Enter") { ev.preventDefault(); addTo([first.dataset.em]); toInput.value = ""; } $("#w-sug", el).hidden = true; }
      if (ev.key === "Backspace" && !toInput.value && st.to.length) { st.to.pop(); chips(); paint(); }
    };
    toInput.onblur = () => setTimeout(() => { const f = parseEmails(toInput.value); if (f.length) { addTo(f); toInput.value = ""; } $("#w-sug", el).hidden = true; }, 150);
    $("#w-box", el).onclick = () => toInput.focus();
    const paint = () => {
      $$("#w-style a", el).forEach((a) => a.classList.toggle("on", a.dataset.s === st.style));
      $("#w-ps", el).textContent = st.subject || "(no subject)";
      ifr.srcdoc = previewHTML(emailHTML(camp(), set));
      const ok = st.to.filter((em) => !(people.get(em) || {}).unsub);
      $("#w-send", el).textContent = ok.length ? `Send to ${ok.length} ${ok.length === 1 ? "person" : "people"} ➤` : "Send";
      $("#w-send", el).classList.remove("arm"); $("#w-send", el)._armed = false;
      const bad = st.to.length - ok.length;
      $("#w-stat", el).textContent = bad ? `${bad} unsubscribed earlier and won't get it.` : "";
    };
    ifr.onload = () => sizeFrame(ifr);
    $("#w-subj", el).oninput = (ev) => { st.subject = ev.target.value; paint(); };
    $("#w-body", el).oninput = (ev) => { st.body = ev.target.value; clearTimeout(st._t); st._t = setTimeout(paint, 250); };
    $("#w-sign", el).oninput = (ev) => { st.sign = ev.target.value; clearTimeout(st._t); st._t = setTimeout(paint, 250); };
    $("#w-ctat", el).oninput = (ev) => { st.cta.text = ev.target.value; paint(); };
    $("#w-ctau", el).oninput = (ev) => { st.cta.url = ev.target.value.trim(); paint(); };
    $$("#w-style a", el).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); st.style = a.dataset.s; paint(); }));
    const ensureContacts = async () => {
      const fresh = st.to.filter((em) => !contacts.some((c) => c.email === em)).map((em) => ({ email: em, first_name: guessFirst(em), last_name: "", tags: ["custom"], source: "manual", signed_up_at: new Date().toISOString() }));
      if (fresh.length) { await api.upsertContacts(fresh); fresh.forEach((r) => contacts.push({ created_at: new Date().toISOString(), unsubscribed_at: null, programs: [], ...r })); }
    };
    const saveAs = async (status) => { const c = camp(); c.html = emailHTML(c, set); c.status = status; await api.save(c); return c; };
    const check = () => {
      if (!st.to.length) return "Add at least one email address.";
      if (!st.subject.trim()) return "Add a subject.";
      if (!st.body.replace(/Hi \{\{first[^}]*\}\},?/i, "").trim()) return "Write a message.";
      if (st.cta.text && !okUrl(st.cta.url)) return "The button needs a full link (https://…).";
      return "";
    };
    $("#w-test", el).onclick = async () => {
      const b = $("#w-test", el);
      if (!st.subject.trim()) return toast("Add a subject first.");
      b.disabled = true; b.textContent = "Sending…";
      try { await saveAs("draft"); const r = await api.test(st.id, myEmail()); toast(r === "preview" ? "Preview build: no email sent." : r === "sent" ? `Test sent to ${myEmail()}` : "Test: " + r); } catch (x) { toast("Couldn't send the test: " + x.message); }
      b.disabled = false; b.textContent = "Send me a test";
    };
    $("#w-full", el).onclick = async () => { try { await ensureContacts(); await saveAs("draft"); m.close(); location.hash = "#marketing/" + st.id; } catch (x) { toast(x.message); } };
    $("#w-send", el).onclick = async () => {
      const b = $("#w-send", el), bad = check();
      if (bad) return toast(bad);
      if (!st.to.some((em) => !(people.get(em) || {}).unsub)) return toast("Everyone you added has unsubscribed.");
      if (!b._armed) { b._armed = true; b.classList.add("arm"); b.textContent = "Click again to send"; return; }
      b.disabled = true; b.textContent = "Sending…";
      try {
        await ensureContacts();
        await saveAs("queued");
        m.close();
        toast(YBL.CLOUD ? "Sending now." : "Preview build: marked as sent (no emails go out).");
        location.hash = "#marketing/" + st.id;
      } catch (x) { b.disabled = false; paint(); toast("Couldn't send: " + x.message); }
    };
    chips(); paint();
    setTimeout(() => (st.to.length ? $("#w-subj", el) : toInput).focus(), 60);
  }

  // From a share kit (Social & print): new campaign draft with the kit's image + caption
  async function fromKit({ name, hero, body, link }) {
    try {
      const set = state.settings || (state.settings = await api.settings());
      const text = String(body || "").replace(/#\w+/g, "").trim();
      const c = { id: uid(), name: `${name} (email)`, subject: name, preheader: text.split(/[.!?\n]/)[0].slice(0, 110), status: "draft", audience: normAud({ mode: "all" }),
        content: { style: "branded", kicker: "Young Born Leaders", hero: hero || "", headline: name, theme: "red", qr: false, signoff: set.signoff, cta: { text: link ? "Learn more" : "", url: link || "" }, body: "Hi {{first}},\n\n" + text } };
      c.html = emailHTML(c, set);
      await api.save(c);
      location.hash = "#marketing/" + c.id;
      toast("Email draft made from the kit. Check it, then Review & send.");
    } catch (x) { toast("Couldn't make the email: " + x.message); }
  }

  window.YBLAdminViews = Object.assign(window.YBLAdminViews || {}, {
    marketing: ["Marketing", marketing, "Email campaigns, social posts, flyers and share kits"],
  });
  window.YBLMarketing = { emailHTML, TEMPLATES, api, writeEmail, fromKit };
})();
