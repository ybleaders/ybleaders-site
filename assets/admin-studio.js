/* YBL Marketing → Social & print: design studio, templates, Google Drive photos and share kits.
 * Views (inside #marketing): ?tab=designs, ?tab=kits, #marketing/design/<id>, #marketing/kit/<id>.
 * One drawing engine (draw*) renders the editor, thumbnails and downloads, so what you see is what you get.
 * Units: layer x/y/w/h are fractions of the page; font sizes and strokes are in U = 1% of the page's short side,
 * so a design re-flows to every size (Instagram, Story, flyer…). Tables: supabase/migrations/2026-12-10-marketing-studio.sql.
 */
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const view = () => $("#view");
  const SITE = "https://ybleaders.org";
  const DONATE = "https://vibrancy.newsunrising.org/donate/1537";
  const PH = "assets/photos/";
  const ST = PH + "studio/";
  const LOGO = "assets/logo-ybl.png";
  const uid = (p = "d") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const nowISO = () => new Date().toISOString();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const myEmail = () => ((YBL.currentAccount() || {}).email || "").toLowerCase();
  const ago = (iso) => { if (!iso) return ""; const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }); };

  /* =====================================================================
   * SIZES
   * ===================================================================== */
  const FORMATS = {
    "ig-square": { label: "Instagram post", sub: "Square 1:1", w: 1080, h: 1080, group: "Social" },
    "ig-portrait": { label: "Instagram / Facebook post", sub: "Portrait 4:5", w: 1080, h: 1350, group: "Social" },
    story: { label: "Story · Reel · TikTok", sub: "9:16", w: 1080, h: 1920, group: "Social" },
    "fb-post": { label: "Facebook / LinkedIn link post", sub: "1.91:1", w: 1200, h: 630, group: "Social" },
    "x-post": { label: "X (Twitter) post", sub: "16:9", w: 1600, h: 900, group: "Social" },
    "fb-event": { label: "Facebook event cover", sub: "1920×1005", w: 1920, h: 1005, group: "Social" },
    "yt-thumb": { label: "YouTube thumbnail", sub: "16:9", w: 1280, h: 720, group: "Social" },
    "email-header": { label: "Email header", sub: "1200×600", w: 1200, h: 600, group: "Email & web" },
    "web-banner": { label: "Website banner", sub: "1920×800", w: 1920, h: 800, group: "Email & web" },
    flyer: { label: "Flyer (Letter 8.5×11 in)", sub: "Print · 300 dpi", w: 2550, h: 3300, group: "Print", print: "8.5in 11in" },
    half: { label: "Half-page flyer (5.5×8.5 in)", sub: "Print · 300 dpi", w: 1650, h: 2550, group: "Print", print: "5.5in 8.5in" },
    poster: { label: "Poster (11×17 in)", sub: "Print · 200 dpi", w: 2200, h: 3400, group: "Print", print: "11in 17in" },
  };
  const fmtOf = (k) => FORMATS[k] || FORMATS["ig-square"];
  const icoStyle = (f, max = 36) => { const w = f.w >= f.h ? max : Math.round((max * f.w) / f.h), h = f.h >= f.w ? max : Math.round((max * f.h) / f.w); return `width:${w}px;height:${h}px`; };

  const FONTS = ["Barlow Condensed", "Barlow", "Bebas Neue", "Anton", "Oswald", "Archivo Black", "Montserrat", "Poppins", "Inter", "Playfair Display", "DM Serif Display", "Permanent Marker", "Caveat", "Space Mono"];
  const SWATCH = ["#d71920", "#0d0d0d", "#1a9a4b", "#ffc21a", "#ffffff", "#f4efe6", "#2c5aa0", "#7a3fb0", "#ff7a1a", "#8a8a86"];

  /* =====================================================================
   * DATA (Supabase; the preview build keeps everything in this browser)
   * ===================================================================== */
  const cloud = () => (YBL.CLOUD && YBL.db ? YBL.db() : null);
  const LS = "ybl-studio-preview";
  const local = {
    get() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (x) { return {}; } },
    put(d) { try { localStorage.setItem(LS, JSON.stringify(d)); } catch (x) { toast("This browser's storage is full: delete a few designs."); } },
  };
  const ok = (r) => { if (r.error) throw new Error(/mkt_(designs|kits|drive)|does not exist|schema cache/i.test(r.error.message) ? "NOT_READY" : r.error.message); return r.data; };
  const listLocal = (k) => (local.get()[k] || []).slice().sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""));
  const putLocal = (k, row) => { const d = local.get(); d[k] = d[k] || []; const i = d[k].findIndex((x) => x.id === row.id); if (i >= 0) d[k][i] = { ...d[k][i], ...row }; else d[k].push({ created_at: nowISO(), created_by: myEmail(), ...row }); local.put(d); return d[k].find((x) => x.id === row.id); };
  const api = {
    async designs() { const db = cloud(); if (!db) return listLocal("designs"); return ok(await db.from("mkt_designs").select("id,name,template,thumb,doc,updated_at,created_by").order("updated_at", { ascending: false })); },
    async design(id) { const db = cloud(); if (!db) return listLocal("designs").find((x) => x.id === id) || null; return ok(await db.from("mkt_designs").select("*").eq("id", id).maybeSingle()); },
    async saveDesign(d) {
      const row = { id: d.id, name: d.name, template: d.template || null, doc: d.doc, thumb: d.thumb || null, updated_at: nowISO() };
      const db = cloud(); if (!db) return putLocal("designs", row);
      return ok(await db.from("mkt_designs").upsert(row).select("id,updated_at").single());
    },
    async removeDesign(id) { const db = cloud(); if (!db) { const d = local.get(); d.designs = (d.designs || []).filter((x) => x.id !== id); return local.put(d); } ok(await db.from("mkt_designs").delete().eq("id", id)); },
    async kits() { const db = cloud(); if (!db) return listLocal("kits"); return ok(await db.from("mkt_kits").select("*").order("updated_at", { ascending: false })); },
    async kit(id) { const db = cloud(); if (!db) return listLocal("kits").find((x) => x.id === id) || null; return ok(await db.from("mkt_kits").select("*").eq("id", id).maybeSingle()); },
    async saveKit(k) {
      const row = { id: k.id, name: k.name, data: k.data, shared: !!k.shared, updated_at: nowISO() };
      const db = cloud(); if (!db) return putLocal("kits", { token: k.token || uid("t"), ...row });
      return ok(await db.from("mkt_kits").upsert(row).select("*").single());
    },
    async removeKit(id) { const db = cloud(); if (!db) { const d = local.get(); d.kits = (d.kits || []).filter((x) => x.id !== id); return local.put(d); } ok(await db.from("mkt_kits").delete().eq("id", id)); },
    // Google Drive via the database → "drive" Edge Function (lists shared folders / copies a photo into YBL storage)
    async drive(kind, ref) {
      const db = cloud();
      if (!db) throw new Error("Google Drive works in the live console (ybleaders.org/admin.html).");
      if (kind === "list") {
        const { data } = await db.from("mkt_drive").select("result").eq("kind", "list").eq("ref", ref).eq("status", "done").gt("created_at", new Date(Date.now() - 10 * 60000).toISOString()).order("id", { ascending: false }).limit(1);
        if (data && data[0]) return data[0].result;
      }
      const row = ok(await db.from("mkt_drive").insert({ kind, ref }).select("id").single());
      for (let i = 0; i < 45; i++) {
        await sleep(i < 6 ? 500 : 1000);
        const r = ok(await db.from("mkt_drive").select("status,result").eq("id", row.id).single());
        if (r.status === "done") return r.result;
        if (r.status === "error") throw new Error((r.result || {}).error || "Google Drive request failed.");
      }
      throw new Error("Google Drive didn't answer. Try again in a moment.");
    },
    async upload(blob, name) {
      if (!YBL.CLOUD || !YBL.uploadFile) {
        // Preview build: keep a small copy in this browser (the live console uploads full size to storage)
        const bmp = await createImageBitmap(blob), k = Math.min(1, 720 / Math.max(bmp.width, bmp.height)), cv = document.createElement("canvas");
        cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
        return cv.toDataURL("image/jpeg", 0.7);
      }
      return YBL.uploadFile(blob, "studio", name);
    },
    async settings() { return window.YBLMarketing && YBLMarketing.api ? YBLMarketing.api.settings() : {}; },
    async saveSettings(s) { return YBLMarketing.api.saveSettings(s); },
  };

  /* =====================================================================
   * DRAWING ENGINE
   * ===================================================================== */
  const unit = (W, H) => Math.min(W, H) / 100;
  const hexA = (hex, a) => { const h = String(hex || "#000").replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16) || 0; return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const fontStr = (L, px) => `${L.italic ? "italic " : ""}${L.weight || 400} ${px}px "${L.font || "Barlow"}", Barlow, sans-serif`;
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // Images: one cache for the editor, thumbnails and exports. Other sites need CORS (Supabase storage has it).
  const imgs = new Map();
  function img(src, then) {
    if (!src) return null;
    let rec = imgs.get(src);
    if (!rec) {
      const im = new Image();
      try { if (!/^(data:|blob:)/.test(src) && new URL(src, location.href).origin !== location.origin) im.crossOrigin = "anonymous"; } catch (x) { /* bad url */ }
      rec = { im, ok: false, err: false, waits: [] };
      im.onload = () => { rec.ok = true; rec.waits.splice(0).forEach((f) => f()); };
      im.onerror = () => { rec.err = true; rec.waits.splice(0).forEach((f) => f()); };
      im.src = src; imgs.set(src, rec);
    }
    if (rec.ok) return rec.im;
    if (!rec.err && then) rec.waits.push(then);
    return null;
  }
  const imgReady = (src) => new Promise((res) => { const rec = imgs.get(src); if (rec && (rec.ok || rec.err)) return res(); img(src, res); const r2 = imgs.get(src); if (r2 && (r2.ok || r2.err)) res(); });

  // QR codes (qrcode-generator from cdnjs, loaded on first use)
  let qrLoading = null;
  const qrCache = new Map();
  function loadQR() {
    if (window.qrcode) return Promise.resolve();
    if (!qrLoading) qrLoading = new Promise((r) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"; s.onload = r; s.onerror = r; document.head.appendChild(s); });
    return qrLoading;
  }
  function qrMatrix(url) {
    if (!window.qrcode) return null;
    let m = qrCache.get(url);
    if (!m) { try { const q = window.qrcode(0, "M"); q.addData(url || SITE); q.make(); m = { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) }; } catch (x) { m = null; } qrCache.set(url, m); }
    return m;
  }

  const mctx = document.createElement("canvas").getContext("2d");
  function measure(L, s, px) { const ls = (L.ls || 0) * px; return mctx.measureText(s).width + (ls ? ls * [...s].length : 0); }
  // Line-wrapped layout shared by the editor and exports
  function textLayout(L, W, H) {
    const U = unit(W, H), px = Math.max(1, (L.fs || 5) * U);
    mctx.font = fontStr(L, px);
    const padX = L.bg && L.bg !== "none" ? (L.pad ?? 0.45) * px : 0, padY = padX ? padX * 0.55 : 0;
    const maxW = Math.max(px, L.w * W - 2 * padX);
    const raw = L.upper ? String(L.text || "").toUpperCase() : String(L.text || "");
    const lines = [];
    raw.split("\n").forEach((para) => {
      const words = para.split(/ +/); let line = "";
      if (L.nowrap) { lines.push(para); return; }
      words.forEach((w) => { const t = line ? line + " " + w : w; if (!line || measure(L, t, px) <= maxW) line = t; else { lines.push(line); line = w; } });
      lines.push(line);
    });
    const lh = px * (L.lh || 1.12);
    const m = mctx.measureText("HgÁy");
    const asc = m.fontBoundingBoxAscent || px * 0.8, desc = m.fontBoundingBoxDescent || px * 0.22;
    return { lines, widths: lines.map((l) => measure(L, l, px)), px, lh, padX, padY, asc, desc, h: lines.length * lh + 2 * padY };
  }
  function bounds(L, W, H) {
    const x = (L.x || 0) * W, y = (L.y || 0) * H, w = (L.w || 0.3) * W;
    if (L.t === "text") return { x, y, w, h: textLayout(L, W, H).h };
    if (L.t === "qr") return { x, y, w, h: L.card ? w * 0.36 : w };
    return { x, y, w, h: (L.h || 0.3) * H };
  }

  function drawText(ctx, L, W, H) {
    const T = textLayout(L, W, H), b = bounds(L, W, H), U = unit(W, H);
    ctx.font = fontStr(L, T.px);
    const lineX = (i) => L.align === "center" ? b.x + (b.w - T.widths[i]) / 2 : L.align === "right" ? b.x + b.w - T.padX - T.widths[i] : b.x + T.padX;
    const r = (L.radius ?? 18) / 100 * T.px;
    if (L.bg && L.bg !== "none") {
      ctx.save(); ctx.fillStyle = L.bgColor || "#d71920";
      if (L.shadow) { ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = T.px * 0.4; ctx.shadowOffsetY = T.px * 0.12; }
      if (L.bg === "box") { rr(ctx, b.x, b.y, b.w, b.h, r); ctx.fill(); }
      else if (L.bg === "block") { const mw = Math.max(...T.widths) + 2 * T.padX; const bx = L.align === "center" ? b.x + (b.w - mw) / 2 : L.align === "right" ? b.x + b.w - mw : b.x; rr(ctx, bx, b.y, mw, b.h, r); ctx.fill(); }
      else if (L.bg === "lines") T.lines.forEach((l, i) => { if (!l.trim()) return; const lx = lineX(i); rr(ctx, lx - T.padX, b.y + i * T.lh, T.widths[i] + 2 * T.padX, T.lh + 2 * T.padY, r * 0.6); ctx.fill(); });
      ctx.restore();
    }
    ctx.fillStyle = L.color || "#0d0d0d";
    if (L.shadow && (!L.bg || L.bg === "none")) { ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = T.px * 0.3; ctx.shadowOffsetY = T.px * 0.06; }
    const ls = (L.ls || 0) * T.px, sw = (L.strokeW || 0) * U;
    if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = L.stroke || "#0d0d0d"; ctx.lineJoin = "round"; }
    T.lines.forEach((l, i) => {
      let x = lineX(i);
      const by = b.y + T.padY + i * T.lh + (T.lh - (T.asc + T.desc)) / 2 + T.asc;
      if (!ls) { if (sw) ctx.strokeText(l, x, by); ctx.fillText(l, x, by); return; }
      for (const ch of l) { if (sw) ctx.strokeText(ch, x, by); ctx.fillText(ch, x, by); x += ctx.measureText(ch).width + ls; }
    });
  }

  function gradFill(ctx, L, b) {
    if (!L.grad || L.grad === "none") return L.fill || "#0d0d0d";
    const a = ((L.angle ?? 180) * Math.PI) / 180, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const len = Math.abs(b.w * Math.sin(a)) + Math.abs(b.h * Math.cos(a));
    const dx = (Math.sin(a) * len) / 2, dy = (-Math.cos(a) * len) / 2;
    const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    if (L.grad === "fade") { g.addColorStop(0, hexA(L.fill, 0)); g.addColorStop(0.35, hexA(L.fill, 0.25)); g.addColorStop(1, hexA(L.fill, 1)); }
    else { g.addColorStop(0, L.fill || "#0d0d0d"); g.addColorStop(1, L.fill2 || "#d71920"); }
    return g;
  }
  function drawShape(ctx, L, W, H) {
    const b = bounds(L, W, H), U = unit(W, H);
    ctx.fillStyle = gradFill(ctx, L, b);
    if (L.shadow) { ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 3 * U; ctx.shadowOffsetY = U; }
    if (L.ellipse) { ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2); }
    else rr(ctx, b.x, b.y, b.w, b.h, (Math.min(b.w, b.h) / 2) * (L.radius || 0) / 100);
    ctx.fill(); ctx.shadowColor = "transparent";
    if (L.strokeW) { ctx.lineWidth = L.strokeW * U; ctx.strokeStyle = L.stroke || "#ffffff"; ctx.stroke(); }
  }

  function drawPhoto(ctx, L, ib, redraw) {
    const im = img(L.src, redraw);
    const r = (Math.min(ib.w, ib.h) / 2) * (L.radius || 0) / 100;
    ctx.save(); rr(ctx, ib.x, ib.y, ib.w, ib.h, r); ctx.clip();
    if (!im) {
      ctx.fillStyle = "#d9d6cf"; ctx.fillRect(ib.x, ib.y, ib.w, ib.h);
      ctx.fillStyle = "#8a8a86"; ctx.font = `700 ${Math.max(10, ib.w * 0.06)}px Barlow, sans-serif`; ctx.textAlign = "center";
      ctx.fillText(L.src ? (imgs.get(L.src) || {}).err ? "Photo didn't load" : "Loading…" : "Add a photo", ib.x + ib.w / 2, ib.y + ib.h / 2); ctx.textAlign = "start";
      ctx.restore(); return;
    }
    const f = [L.bright ?? 100, L.contrast ?? 100, L.sat ?? 100];
    if (f.some((v) => v !== 100) || L.gray) ctx.filter = `brightness(${f[0]}%) contrast(${f[1]}%) saturate(${L.gray ? 0 : f[2]}%)`;
    const iw = im.naturalWidth, ih = im.naturalHeight;
    let dw, dh, dx, dy;
    if (L.fit === "contain") { const s = Math.min(ib.w / iw, ib.h / ih); dw = iw * s; dh = ih * s; dx = ib.x + (ib.w - dw) / 2; dy = ib.y + (ib.h - dh) / 2; }
    else { const s = Math.max(ib.w / iw, ib.h / ih) * (L.zoom || 1); dw = iw * s; dh = ih * s; dx = ib.x - (dw - ib.w) * ((L.fx ?? 50) / 100); dy = ib.y - (dh - ib.h) * ((L.fy ?? 50) / 100); }
    if (L.flip) { ctx.translate(ib.x * 2 + ib.w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(im, dx, dy, dw, dh);
    ctx.filter = "none";
    if (L.tintA) { ctx.fillStyle = hexA(L.tint || "#0d0d0d", L.tintA / 100); ctx.fillRect(ib.x - 2, ib.y - 2, ib.w + 4, ib.h + 4); }
    ctx.restore();
  }
  function drawImage(ctx, L, W, H, redraw) {
    const b = bounds(L, W, H), U = unit(W, H);
    if (L.frame === "polaroid") {
      const pad = b.w * 0.05, cap = b.w * 0.17;
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = b.w * 0.05; ctx.shadowOffsetY = b.w * 0.02;
      ctx.fillStyle = L.frameColor || "#ffffff"; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.restore();
      drawPhoto(ctx, { ...L, radius: 0 }, { x: b.x + pad, y: b.y + pad, w: b.w - 2 * pad, h: b.h - pad - cap }, redraw);
      if (L.caption) { ctx.fillStyle = "#151515"; ctx.font = `400 ${b.w * 0.062}px "Permanent Marker", cursive`; ctx.textAlign = "center"; ctx.fillText(L.caption, b.x + b.w / 2, b.y + b.h - cap * 0.36, b.w - 2 * pad); ctx.textAlign = "start"; }
      if (L.tape !== false) { ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.w * 0.005); ctx.rotate(-0.05); ctx.fillStyle = "rgba(255,206,26,.88)"; ctx.fillRect(-b.w * 0.15, -b.w * 0.04, b.w * 0.3, b.w * 0.08); ctx.restore(); }
      return;
    }
    if (L.frame === "border") {
      const bw = (L.frameW ?? 1.2) * U, r = (Math.min(b.w, b.h) / 2) * (L.radius || 0) / 100;
      ctx.save(); if (L.shadow) { ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 3 * U; ctx.shadowOffsetY = U; }
      ctx.fillStyle = L.frameColor || "#ffffff"; rr(ctx, b.x, b.y, b.w, b.h, r); ctx.fill(); ctx.restore();
      drawPhoto(ctx, { ...L, radius: Math.max(0, (L.radius || 0) - 2) }, { x: b.x + bw, y: b.y + bw, w: b.w - 2 * bw, h: b.h - 2 * bw }, redraw);
      return;
    }
    if (L.shadow) { const r = (Math.min(b.w, b.h) / 2) * (L.radius || 0) / 100; ctx.save(); ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 3 * U; ctx.shadowOffsetY = U; ctx.fillStyle = "#000"; rr(ctx, b.x, b.y, b.w, b.h, r); ctx.fill(); ctx.restore(); }
    drawPhoto(ctx, L, b, redraw);
  }
  function drawQR(ctx, L, W, H, redraw) {
    const b = bounds(L, W, H);
    const m = qrMatrix(L.url || DONATE);
    if (!m) loadQR().then(() => redraw && redraw());
    const modules = (x, y, s) => {
      if (!m) { ctx.fillStyle = "#cfcfcf"; ctx.fillRect(x, y, s, s); return; }
      const c = s / m.n; ctx.fillStyle = L.fg || "#0d0d0d";
      for (let r = 0; r < m.n; r++) for (let k = 0; k < m.n; k++) if (m.dark(r, k)) ctx.fillRect(x + k * c, y + r * c, c + 0.6, c + 0.6);
    };
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = b.h * 0.12; ctx.shadowOffsetY = b.h * 0.04;
    ctx.fillStyle = L.bgColor || "#ffffff"; rr(ctx, b.x, b.y, b.w, b.h, (L.card ? b.h : b.w) * 0.1); ctx.fill(); ctx.restore();
    if (!L.card) { const p = b.w * 0.07; modules(b.x + p, b.y + p, b.w - 2 * p); return; }
    const p = b.h * 0.12, q = b.h - 2 * p;
    modules(b.x + p, b.y + p, q);
    const tx = b.x + q + 2 * p, tw = b.w - q - 3 * p;
    ctx.fillStyle = L.fg || "#0d0d0d";
    let px = q * 0.3; ctx.font = `italic 900 ${px}px "Barlow Condensed", sans-serif`;
    const label = String(L.label || "SCAN TO GIVE").toUpperCase();
    while (px > 8 && ctx.measureText(label).width > tw) { px *= 0.92; ctx.font = `italic 900 ${px}px "Barlow Condensed", sans-serif`; }
    ctx.fillText(label, tx, b.y + b.h / 2 - q * 0.02, tw);
    ctx.fillStyle = L.accent || "#d71920"; ctx.font = `700 ${q * 0.13}px Barlow, sans-serif`;
    ctx.fillText(L.sub ?? "ybleaders.org/donate", tx, b.y + b.h / 2 + q * 0.2, tw);
  }

  function drawLayer(ctx, L, W, H, { noRot = false, redraw } = {}) {
    if (L.hidden) return;
    ctx.save();
    ctx.globalAlpha = L.opacity ?? 1;
    if (L.rot && !noRot) { const b = bounds(L, W, H), cx = b.x + b.w / 2, cy = b.y + b.h / 2; ctx.translate(cx, cy); ctx.rotate((L.rot * Math.PI) / 180); ctx.translate(-cx, -cy); }
    if (L.t === "text") drawText(ctx, L, W, H);
    else if (L.t === "image") drawImage(ctx, L, W, H, redraw);
    else if (L.t === "shape") drawShape(ctx, L, W, H);
    else if (L.t === "qr") drawQR(ctx, L, W, H, redraw);
    ctx.restore();
  }
  function drawBg(ctx, page, W, H) {
    const bg = page.bg || {};
    if (bg.color2) {
      const a = ((bg.angle ?? 180) * Math.PI) / 180, len = Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a));
      const g = ctx.createLinearGradient(W / 2 - (Math.sin(a) * len) / 2, H / 2 + (Math.cos(a) * len) / 2, W / 2 + (Math.sin(a) * len) / 2, H / 2 - (Math.cos(a) * len) / 2);
      g.addColorStop(0, bg.color || "#ffffff"); g.addColorStop(1, bg.color2); ctx.fillStyle = g;
    } else ctx.fillStyle = bg.color || "#ffffff";
    ctx.fillRect(0, 0, W, H);
  }
  function renderPage(ctx, page, W, H, redraw) { drawBg(ctx, page, W, H); (page.layers || []).forEach((L) => drawLayer(ctx, L, W, H, { redraw })); }

  // Wait for every font + photo a page uses (exports must not draw placeholders)
  async function pageReady(page) {
    const L = page.layers || [];
    const fonts = new Set(['italic 900 40px "Barlow Condensed"', '700 40px "Barlow"', '400 40px "Permanent Marker"']);
    L.filter((x) => x.t === "text").forEach((x) => fonts.add(fontStr(x, 40)));
    await Promise.all([...fonts].map((f) => document.fonts.load(f).catch(() => {})));
    if (L.some((x) => x.t === "qr")) await loadQR();
    await Promise.all(L.filter((x) => x.t === "image" && x.src).map((x) => imgReady(x.src)));
  }
  async function pageCanvas(page, fmt, maxW) {
    const F = fmtOf(fmt), s = maxW ? Math.min(1, maxW / F.w) : 1;
    await pageReady(page);
    const cv = document.createElement("canvas"); cv.width = Math.round(F.w * s); cv.height = Math.round(F.h * s);
    const ctx = cv.getContext("2d"); ctx.scale(s, s); renderPage(ctx, page, F.w, F.h);
    return cv;
  }
  const toBlob = (cv, type = "image/png", q = 0.92) => new Promise((r) => cv.toBlob(r, type, q));
  async function thumbOf(d) { try { const cv = await pageCanvas(d.doc.sizes[d.doc.active], d.doc.active, 360); return cv.toDataURL("image/jpeg", 0.72); } catch (x) { return d.thumb || null; } }

  /* =====================================================================
   * TEMPLATES (fractions of their own size; they re-flow to any other size)
   * ===================================================================== */
  const HEAD = { font: "Barlow Condensed", weight: 900, italic: true, upper: true, lh: 0.88, ls: -0.01 };
  const HAND = { font: "Permanent Marker", weight: 400, lh: 1.1, upper: false };
  const MONO = { font: "Space Mono", weight: 400, color: "#1b1b1b", lh: 1.55 };
  const T = (text, x, y, w, o = {}) => ({ t: "text", text, x, y, w, font: "Barlow", weight: 600, fs: 4, color: "#ffffff", align: "left", lh: 1.15, ...o });
  const I = (src, x, y, w, h, o = {}) => ({ t: "image", src, x, y, w, h, fit: "cover", fx: 50, fy: 40, ...o });
  const S = (x, y, w, h, o = {}) => ({ t: "shape", x, y, w, h, fill: "#0d0d0d", ...o });
  const Q = (x, y, w, o = {}) => ({ t: "qr", x, y, w, url: DONATE, card: true, label: "SCAN TO GIVE", sub: "ybleaders.org/donate", ...o });
  const logo = (x, y, w, fmt) => { const F = fmtOf(fmt); return I(LOGO, x, y, w, (w * F.w) / F.h, { fit: "contain", lockAspect: true, name: "YBL logo" }); };
  const pola = (src, x, y, w, fmt, o = {}) => { const F = fmtOf(fmt); return I(src, x, y, w, (w * F.w * 1.14) / F.h, { frame: "polaroid", caption: "", ...o }); };
  const BG = (src, o = {}) => I(src, 0, 0, 1, 1, { locked: true, name: "Background photo", ...o });

  const TEMPLATES = [
    { id: "gt-launch", group: "Giving Tuesday", name: "Fund the next walk", fmt: "ig-portrait", page: () => ({ bg: { color: "#0d0d0d" }, layers: [
      BG(ST + "grad-sky.jpg", { tintA: 8 }),
      S(0, 0.42, 1, 0.58, { grad: "fade", angle: 180, name: "Dark fade" }),
      T("GIVING TUESDAY ✦ 12.01 ✦ #GIVINGTUESDAY ✦ YBL ✦ GIVING TUESDAY ✦ 12.01 ✦ #GIVINGTUESDAY", -0.06, 0.045, 1.12, { ...HEAD, fs: 4.2, bg: "box", bgColor: "#d71920", radius: 0, rot: -4, align: "center", ls: 0.04, lh: 1, nowrap: true, name: "Tape banner" }),
      logo(0.82, 0.09, 0.13, "ig-portrait"),
      T("CLASS OF '26 ✓", 0.06, 0.56, 0.5, { ...HEAD, weight: 800, fs: 3.6, color: "#0d0d0d", bg: "block", bgColor: "#ffc21a", rot: -5, lh: 1 }),
      T("FUND THE", 0.06, 0.62, 0.9, { ...HEAD, fs: 13 }),
      T("NEXT WALK.", 0.06, 0.712, 0.9, { ...HEAD, fs: 13, color: "#ffc21a" }),
      T("Your gift backs 10–15 young leaders in YBL's Jan–Jun 2027 cohort. Pittsburgh, let's go.", 0.06, 0.845, 0.44, { fs: 2.6, lh: 1.3 }),
      Q(0.53, 0.85, 0.41),
    ] }) },
    { id: "gt-mentor", group: "Giving Tuesday", name: "Behind every grad", fmt: "ig-portrait", page: () => ({ bg: { color: "#163f27", color2: "#0d0d0d", angle: 180 }, layers: [
      T("BEHIND EVERY GRAD", 0.06, 0.045, 0.9, { ...HEAD, italic: false, fs: 9.4 }),
      T("is someone who showed up.", 0.06, 0.128, 0.8, { ...HAND, fs: 4.4, color: "#ffc21a", rot: -2 }),
      pola(ST + "grad-mentor-cap.jpg", 0.17, 0.23, 0.6, "ig-portrait", { rot: 3, fy: 30 }),
      logo(0.81, 0.215, 0.11, "ig-portrait"),
      T("real ones show up 🫶", 0.5, 0.7, 0.42, { ...HAND, fs: 3.1, bg: "block", bgColor: "#d71920", rot: -6, align: "center", pad: 0.6 }),
      T("BE THAT", 0.06, 0.795, 0.5, { ...HEAD, fs: 9 }),
      T("SOMEONE.", 0.06, 0.857, 0.6, { ...HEAD, fs: 9, color: "#2fd06a" }),
      T("#GivingTuesday · Tuesday, Dec 1", 0.06, 0.945, 0.5, { fs: 2.1, color: "#cfd8d2" }),
      Q(0.56, 0.84, 0.38, { label: "GIVE" }),
    ] }) },
    { id: "gt-quote", group: "Giving Tuesday", name: "Young leader quote", fmt: "ig-portrait", page: () => ({ bg: { color: "#d71920" }, layers: [
      T("REAL TALK FROM A YOUNG LEADER ✦ REAL TALK FROM A YOUNG LEADER ✦ REAL TALK", -0.05, 0.035, 1.1, { ...HEAD, fs: 3.4, bg: "box", bgColor: "#0d0d0d", radius: 0, rot: -3, align: "center", ls: 0.03, lh: 1, nowrap: true, name: "Tape banner" }),
      T("“", 0.06, 0.1, 0.3, { font: "Barlow Condensed", weight: 900, fs: 30, color: "#0d0d0d", lh: 0.9 }),
      T("He has been by my side since freshman year, helping me figure out what I want to do and how I can succeed.", 0.07, 0.27, 0.84, { weight: 800, fs: 5, lh: 1.25 }),
      T("Hussein Mganga · Brashear High School · YBL League + Leadership", 0.07, 0.545, 0.84, { fs: 2.3, weight: 700, color: "#ffe3e3" }),
      pola(ST + "team-trophy.jpg", 0.07, 0.62, 0.36, "ig-portrait", { caption: "THE YBL FAM", rot: -4 }),
      T("help us show up for the next one ↓", 0.5, 0.66, 0.43, { ...HAND, fs: 3.1, align: "right", rot: -3 }),
      Q(0.52, 0.85, 0.42),
    ] }) },
    { id: "gt-receipt", group: "Giving Tuesday", name: "Where your $ goes", fmt: "ig-portrait", page: () => ({ bg: { color: "#0d0d0d" }, layers: [
      BG(ST + "team-trophy.jpg", { gray: true, tint: "#0d2b1a", tintA: 74 }),
      T("WHERE YOUR $ GOES", 0.06, 0.045, 0.9, { ...HEAD, fs: 8.6 }),
      S(0.2, 0.15, 0.6, 0.72, { fill: "#f7f3ea", radius: 2, shadow: true, name: "Receipt paper" }),
      T("YBL × GIVING TUESDAY\nPITTSBURGH, PA · 12/01/2026", 0.2, 0.18, 0.6, { ...MONO, weight: 700, fs: 2.3, align: "center", lh: 1.4 }),
      T("MEALS\nRIDES THERE + BACK\nSUPPLIES\nPROGRAM SPACE\nMENTORS WHO SHOW UP", 0.25, 0.29, 0.42, { ...MONO, fs: 2.15 }),
      T("✓\n✓\n✓\n✓\n∞", 0.62, 0.29, 0.13, { ...MONO, fs: 2.15, align: "right" }),
      S(0.25, 0.47, 0.5, 0.003, { fill: "#1b1b1b", name: "Divider" }),
      T("YOUNG LEADERS\nCOHORT\nGOAL", 0.25, 0.485, 0.3, { ...MONO, fs: 2.15 }),
      T("10–15\nJAN–JUN '27\n$2,500", 0.5, 0.485, 0.25, { ...MONO, fs: 2.15, align: "right" }),
      T("TOTAL", 0.25, 0.615, 0.25, { ...MONO, weight: 700, fs: 2.7 }),
      T("THE NEXT GEN", 0.42, 0.615, 0.33, { ...MONO, weight: 700, fs: 2.7, align: "right" }),
      Q(0.25, 0.685, 0.13, { card: false }),
      T("SCAN TO PAY IT FORWARD\nybleaders.org/donate", 0.4, 0.695, 0.36, { ...MONO, fs: 1.9, lh: 1.5 }),
      T("*** THANK YOU ***", 0.2, 0.815, 0.6, { ...MONO, fs: 2.2, align: "center" }),
    ] }) },
    { id: "gt-dump", group: "Giving Tuesday", name: "Photo dump", fmt: "ig-portrait", page: () => ({ bg: { color: "#f4efe6" }, layers: [
      T("2026 PHOTO DUMP 📸", 0.06, 0.035, 0.9, { ...HEAD, fs: 8.4, color: "#0d0d0d" }),
      pola(ST + "grad-kente.jpg", 0.07, 0.14, 0.4, "ig-portrait", { caption: "SHE DID THAT 🎓", rot: -3 }),
      pola(ST + "grad-mentor-hug.jpg", 0.53, 0.14, 0.4, "ig-portrait", { caption: "WHOLE FAM CAME OUT", rot: 3 }),
      pola(ST + "team-trophy.jpg", 0.07, 0.5, 0.4, "ig-portrait", { caption: "CHAMPS 🏆", rot: 2 }),
      pola(ST + "grad-dance.jpg", 0.53, 0.5, 0.4, "ig-portrait", { caption: "MAIN CHARACTER ENERGY", rot: -2 }),
      S(0, 0.88, 1, 0.12, { fill: "#d71920", name: "Red band" }),
      T("HELP MAKE 2027'S DUMP BIGGER.", 0.05, 0.897, 0.74, { ...HEAD, fs: 5 }),
      T("#GivingTuesday · Dec 1 · ybleaders.org/donate", 0.05, 0.952, 0.7, { fs: 1.9 }),
      Q(0.84, 0.893, 0.12, { card: false }),
    ] }) },
    { id: "gt-story", group: "Giving Tuesday", name: "Scan to give (story)", fmt: "story", page: () => ({ bg: { color: "#242424", color2: "#0d0d0d", angle: 180 }, layers: [
      logo(0.43, 0.03, 0.14, "story"),
      I(ST + "grad-selfie.jpg", 0.18, 0.13, 0.64, 0.33, { radius: 22, frame: "border", frameColor: "#ffffff", frameW: 1.2, fy: 35 }),
      T("SCREENSHOT THIS 📲", 0.48, 0.14, 0.38, { ...HAND, fs: 2.6, color: "#0d0d0d", bg: "block", bgColor: "#ffc21a", rot: 6, align: "center" }),
      Q(0.27, 0.49, 0.46, { card: false }),
      T("SCAN TO", 0.1, 0.77, 0.8, { ...HEAD, fs: 13, align: "center" }),
      T("GIVE.", 0.1, 0.83, 0.8, { ...HEAD, fs: 13, color: "#d71920", align: "center" }),
      T("or tap the link · ybleaders.org/donate", 0.1, 0.91, 0.8, { fs: 2.6, align: "center", color: "#d8d8d8" }),
    ] }) },
    { id: "event-flyer", group: "Events & programs", name: "Event flyer", fmt: "flyer", page: () => ({ bg: { color: "#ffffff" }, layers: [
      I(ST + "grad-dance.jpg", 0, 0, 1, 0.36, { tintA: 40, fy: 35, name: "Top photo" }),
      logo(0.07, 0.04, 0.1, "flyer"),
      T("YOU'RE INVITED", 0.07, 0.25, 0.6, { ...HEAD, fs: 4.5, color: "#0d0d0d", bg: "block", bgColor: "#ffc21a", rot: -3, lh: 1 }),
      T("EVENT NAME GOES HERE", 0.07, 0.4, 0.86, { ...HEAD, fs: 11, color: "#0d0d0d" }),
      T("A short line about the event: who it's for and why they'll love it.", 0.07, 0.565, 0.8, { fs: 3.2, weight: 500, color: "#2b2b2b", lh: 1.35 }),
      T("📅  Saturday, January 10\n⏰  1:00 – 4:00 PM\n📍  Place name, Pittsburgh", 0.07, 0.65, 0.55, { fs: 3.5, weight: 700, color: "#0d0d0d", lh: 1.6 }),
      Q(0.66, 0.645, 0.27, { card: false, url: SITE + "/events" }),
      T("Scan to RSVP", 0.66, 0.862, 0.27, { fs: 2.6, weight: 700, align: "center", color: "#d71920" }),
      S(0, 0.92, 1, 0.08, { fill: "#d71920", name: "Red band" }),
      T("FREE · ALL AGES · ybleaders.org · @yb.leaders", 0.05, 0.946, 0.9, { ...HEAD, italic: false, weight: 800, upper: false, fs: 3, align: "center", lh: 1 }),
    ] }) },
    { id: "enroll", group: "Events & programs", name: "Now enrolling", fmt: "ig-portrait", page: () => ({ bg: { color: "#0d0d0d" }, layers: [
      I(PH + "youth-group.jpg", 0, 0, 1, 0.6, { fy: 40, name: "Top photo" }),
      S(0, 0.42, 1, 0.19, { grad: "fade", angle: 180, name: "Dark fade" }),
      logo(0.84, 0.035, 0.12, "ig-portrait"),
      T("NOW ENROLLING", 0.06, 0.575, 0.5, { ...HEAD, weight: 800, fs: 3.6, bg: "block", bgColor: "#1a9a4b", lh: 1 }),
      T("BORN & RISING LEADERS", 0.06, 0.64, 0.88, { ...HEAD, fs: 9.4 }),
      T("Mentorship, college visits and leadership for 9th–12th graders. Always free.", 0.06, 0.79, 0.58, { fs: 2.8, weight: 500, color: "#d8d8d8", lh: 1.35 }),
      T("REGISTER ➜ ybleaders.org", 0.06, 0.915, 0.62, { ...HEAD, italic: false, upper: false, weight: 800, fs: 3.6, color: "#ffc21a", lh: 1 }),
      Q(0.73, 0.79, 0.2, { card: false, url: SITE + "/programs" }),
    ] }) },
    { id: "email-hero", group: "Events & programs", name: "Email header", fmt: "email-header", page: () => ({ bg: { color: "#0d0d0d" }, layers: [
      BG(ST + "grad-sky.jpg", { tintA: 30, fy: 40 }),
      S(0, 0, 0.75, 1, { grad: "fade", angle: 270, name: "Dark fade" }),
      T("#GIVINGTUESDAY", 0.05, 0.12, 0.5, { ...HEAD, weight: 800, fs: 6, color: "#0d0d0d", bg: "block", bgColor: "#ffc21a", lh: 1 }),
      T("FUND THE NEXT WALK.", 0.05, 0.31, 0.56, { ...HEAD, fs: 15 }),
      T("Help 10–15 young leaders start 2027 strong.", 0.05, 0.7, 0.5, { fs: 5 }),
      logo(0.87, 0.08, 0.09, "email-header"),
    ] }) },
    { id: "congrats", group: "Celebrate", name: "Congrats, grad!", fmt: "ig-portrait", page: () => ({ bg: { color: "#0d0d0d" }, layers: [
      BG(ST + "grad-kente.jpg", { fy: 30 }),
      S(0, 0.5, 1, 0.5, { grad: "fade", angle: 180, name: "Dark fade" }),
      S(0.03, 0.025, 0.94, 0.95, { fill: "transparent", strokeW: 0.8, stroke: "#ffc21a", radius: 3, name: "Gold frame" }),
      logo(0.8, 0.055, 0.13, "ig-portrait"),
      T("CONGRATS,", 0.08, 0.655, 0.84, { ...HEAD, fs: 10 }),
      T("AMINA!", 0.08, 0.725, 0.84, { ...HEAD, fs: 13, color: "#ffc21a" }),
      T("Class of 2026 · Pittsburgh Westinghouse", 0.08, 0.835, 0.84, { ...HAND, fs: 3.4, rot: -2 }),
      T("#YBLproud · @yb.leaders", 0.08, 0.915, 0.6, { fs: 2.5, weight: 700, color: "#d8d8d8" }),
    ] }) },
    { id: "impact", group: "Celebrate", name: "Impact number", fmt: "ig-square", page: () => ({ bg: { color: "#1a9a4b", color2: "#0c5a2b", angle: 160 }, layers: [
      T("SINCE 2018", 0.08, 0.08, 0.5, { ...HEAD, weight: 800, fs: 4, color: "#0d0d0d", bg: "block", bgColor: "#ffc21a", lh: 1 }),
      T("150+", 0.075, 0.18, 0.84, { ...HEAD, fs: 30 }),
      T("YOUNG LEADERS MENTORED", 0.08, 0.47, 0.84, { ...HEAD, fs: 7.6 }),
      T("Through leadership programs, college visits, 1:1 mentoring and the YBL League.", 0.08, 0.66, 0.56, { fs: 2.9, weight: 500, color: "#eaf7ee", lh: 1.35 }),
      I(ST + "grad-kente.jpg", 0.69, 0.62, 0.23, 0.23, { radius: 100, frame: "border", frameColor: "#ffffff", frameW: 1, fy: 30 }),
      logo(0.08, 0.86, 0.09, "ig-square"),
      T("ybleaders.org", 0.19, 0.885, 0.5, { fs: 2.8, weight: 700 }),
    ] }) },
    { id: "thanks", group: "Celebrate", name: "Thank you", fmt: "ig-square", page: () => ({ bg: { color: "#0d0d0d" }, layers: [
      pola(ST + "grad-mentor-hug.jpg", 0.53, 0.09, 0.4, "ig-square", { caption: "real ones ❤️", rot: 4 }),
      T("THANK", 0.07, 0.11, 0.5, { ...HEAD, fs: 15 }),
      T("YOU.", 0.07, 0.25, 0.5, { ...HEAD, fs: 15, color: "#d71920" }),
      T("for showing up for the next generation of Young Born Leaders.", 0.07, 0.63, 0.82, { fs: 3.6, lh: 1.3 }),
      T("Every gift, share and text to a friend counted.", 0.07, 0.775, 0.82, { ...HAND, fs: 3, color: "#ffc21a" }),
      logo(0.07, 0.87, 0.09, "ig-square"),
      T("ybleaders.org · @yb.leaders", 0.19, 0.895, 0.6, { fs: 2.4, color: "#bdbdbd" }),
    ] }) },
    { id: "news", group: "Everyday", name: "News / announcement", fmt: "ig-square", page: () => ({ bg: { color: "#f4efe6" }, layers: [
      T("YBL NEWS", 0.07, 0.07, 0.4, { ...HEAD, weight: 800, fs: 3.4, bg: "block", bgColor: "#d71920", lh: 1 }),
      T("BIG HEADLINE ABOUT WHAT'S NEW", 0.07, 0.15, 0.86, { ...HEAD, fs: 8.6, color: "#0d0d0d" }),
      I(PH + "eid-2026-champions.jpg", 0.07, 0.4, 0.86, 0.38, { radius: 8 }),
      T("One or two sentences with the details people need to know.", 0.07, 0.81, 0.62, { fs: 2.9, weight: 500, color: "#2b2b2b", lh: 1.35 }),
      logo(0.82, 0.82, 0.11, "ig-square"),
    ] }) },
    { id: "mural-quote", group: "Everyday", name: "Big quote", fmt: "ig-square", page: () => ({ bg: { color: "#0d0d0d" }, layers: [
      BG(ST + "mural.jpg", { tintA: 62 }),
      T("INFLUENCE THE CULTURE,", 0.08, 0.32, 0.84, { ...HEAD, fs: 9, align: "center" }),
      T("CHANGE THE WORLD.", 0.08, 0.5, 0.84, { ...HEAD, fs: 9, color: "#ffc21a", align: "center" }),
      T("Young Born Leaders · Pittsburgh", 0.08, 0.72, 0.84, { ...HAND, fs: 3.4, align: "center" }),
      logo(0.44, 0.83, 0.12, "ig-square"),
    ] }) },
  ];

  /* ---------- Re-flow a page to another size ---------- */
  function adapt(page, from, to) {
    const A = fmtOf(from), B = fmtOf(to), k = unit(B.w, B.h) / unit(A.w, A.h);
    const p = clone(page);
    const keepShape = (L) => (L.t === "image" && L.w < 0.98) || L.lockAspect || L.ellipse || L.frame === "polaroid";
    p.layers.forEach((L) => {
      if (L.t === "qr") { const cx = L.x + L.w / 2; L.w = (L.w * A.w * k) / B.w; L.x = cx - L.w / 2; return; }
      if (L.t !== "text" && keepShape(L)) {
        const cx = L.x + L.w / 2, cy = L.y + L.h / 2;
        L.w = (L.w * A.w * k) / B.w; L.h = (L.h * A.h * k) / B.h;
        L.x = cx - L.w / 2; L.y = cy - L.h / 2;
      }
    });
    // Shrink everything that isn't full-page if it no longer fits
    for (let i = 0; i < 6; i++) {
      const bottom = Math.max(0, ...p.layers.filter((L) => !(L.t !== "text" && L.h >= 0.98)).map((L) => { const b = bounds(L, B.w, B.h); return (b.y + b.h) / B.h; }));
      if (bottom <= 1.01) break;
      const f = 0.9;
      p.layers.forEach((L) => {
        if (L.t === "text") L.fs = +(L.fs * f).toFixed(2);
        else if (L.t === "qr" || keepShape(L)) { const cx = L.x + L.w / 2; L.w *= f; if (L.h) L.h *= f; L.x = cx - L.w / 2; }
      });
    }
    return p;
  }
  function newDesign(tpl, fmt) {
    const f = tpl ? tpl.fmt : fmt || "ig-square";
    const page = tpl ? tpl.page() : { bg: { color: "#ffffff" }, layers: [] };
    page.layers.forEach((L) => (L.id = uid("l")));
    const d = { id: uid("d"), name: tpl ? tpl.name : `${fmtOf(f).label} design`, template: tpl ? tpl.id : null, doc: { active: f, sizes: { [f]: page } } };
    if (fmt && tpl && fmt !== f) d.doc = { active: fmt, sizes: { [fmt]: adapt(page, f, fmt) } };
    return d;
  }

  /* =====================================================================
   * DESIGNS TAB: templates + quick sizes + the team's designs
   * ===================================================================== */
  const team = () => (YBL.team ? YBL.team() : []).map((t) => ({ ...t, email: String(t.email || "").toLowerCase() }));
  const nameOf = (em) => { const t = team().find((x) => x.email === String(em || "").toLowerCase()); return (t && (t.name || "").split(" ")[0]) || (em ? String(em).split("@")[0] : ""); };
  const tplThumbs = new Map();
  function notReady(box) {
    box.innerHTML = `<div class="panel empty"><h3>One database step left</h3><p>Social &amp; print needs its tables. Run <b>supabase/migrations/2026-12-10-marketing-studio.sql</b> in Supabase → SQL Editor, then reload.</p></div>`;
  }
  const fail = (box, x) => (x && x.message === "NOT_READY" ? notReady(box) : (box.innerHTML = `<div class="panel empty"><h3>Couldn't load</h3><p class="muted">${e((x && x.message) || x)}</p></div>`));

  async function create(tplId, fmt) {
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    const d = newDesign(tpl, fmt);
    try { d.thumb = await thumbOf(d); } catch (x) { /* fine */ }
    try { await api.saveDesign(d); } catch (x) { return toast(x.message === "NOT_READY" ? "Run the Social & print database step first." : "Couldn't create it: " + x.message); }
    location.hash = "#marketing/design/" + d.id;
  }

  function sizePicker(onPick, skip = []) {
    const groups = [...new Set(Object.values(FORMATS).map((f) => f.group))];
    const m = window.openModal("Choose a size", `<div class="mk-m">${groups.map((g) => `<h4 class="ws-group">${e(g)}</h4><div class="st-sizegrid">${Object.entries(FORMATS).filter(([k, f]) => f.group === g && !skip.includes(k)).map(([k, f]) => `
      <button type="button" class="st-size-btn" data-size="${k}"><span class="st-size-ico"><i style="${icoStyle(f)}"></i></span><b>${e(f.label)}</b><small>${e(f.sub)} · ${f.w}×${f.h}</small></button>`).join("")}</div>`).join("")}</div>`, { wide: true });
    $$("[data-size]", m.el).forEach((b) => (b.onclick = () => { m.close(); onPick(b.dataset.size); }));
  }

  async function designsTab(box) {
    let list;
    try { list = await api.designs(); } catch (x) { return fail(box, x); }
    const groups = [...new Set(TEMPLATES.map((t) => t.group))];
    const quick = ["ig-portrait", "ig-square", "story", "fb-post", "flyer", "email-header"];
    const card = (d) => {
      const sizes = Object.keys((d.doc || {}).sizes || {});
      return `<div class="st-card"><a href="#marketing/design/${e(d.id)}" class="st-card-img">${d.thumb ? `<img src="${e(d.thumb)}" alt="">` : "<span>🎨</span>"}</a>
        <div class="st-card-body"><a href="#marketing/design/${e(d.id)}"><b>${e(d.name || "Untitled")}</b></a>
        <small>${sizes.map((k) => e(fmtOf(k).label)).slice(0, 2).join(" · ")}${sizes.length > 2 ? ` +${sizes.length - 2}` : ""}</small>
        <small class="muted">Edited ${e(ago(d.updated_at))}${d.created_by ? ` · by ${e(nameOf(d.created_by))}` : ""}</small></div>
        <div class="st-card-acts"><button class="btn btn-sm btn-quiet" data-dup="${e(d.id)}">Duplicate</button><button class="btn btn-sm btn-quiet st-del" data-del="${e(d.id)}">Delete</button></div></div>`;
    };
    box.innerHTML = `
      <div class="st-quick"><div class="st-quick-t"><b>Create a design</b><p class="muted">Pick a size or a YBL template. Move, resize and restyle anything, then download it or put it in a share kit.</p></div>
        <div class="st-quick-sizes">${quick.map((k) => { const f = fmtOf(k); return `<button type="button" class="st-size-btn" data-size="${k}"><span class="st-size-ico"><i style="${icoStyle(f)}"></i></span><b>${e(f.label)}</b><small>${e(f.sub)}</small></button>`; }).join("")}
        <button type="button" class="st-size-btn more" data-size="more"><span class="st-size-ico">＋</span><b>More sizes</b><small>Posters, covers, banners</small></button></div></div>
      <div class="st-sec-head"><h4 class="ws-group">Templates</h4><div class="seg-tabs" id="st-tf"><a href="#" data-g="" class="on">All</a>${groups.map((g) => `<a href="#" data-g="${e(g)}">${e(g)}</a>`).join("")}</div></div>
      <div class="st-tpls" id="st-tpls">${TEMPLATES.map((t) => { const f = fmtOf(t.fmt); return `<button type="button" class="st-tpl" data-t="${t.id}" data-g="${e(t.group)}"><span class="st-tpl-img" style="aspect-ratio:${f.w}/${f.h}"><img data-tc="${t.id}" alt=""></span><b>${e(t.name)}</b><small>${e(f.label)}</small></button>`; }).join("")}</div>
      <div class="st-sec-head"><h4 class="ws-group">Your team's designs <span class="muted">${list.length}</span></h4></div>
      ${list.length ? `<div class="st-grid">${list.map(card).join("")}</div>` : `<div class="mk-empty"><p>Nothing here yet. Start from a template above: every word, photo and color can be changed.</p></div>`}`;
    $$("[data-size]", box).forEach((b) => (b.onclick = () => (b.dataset.size === "more" ? sizePicker((k) => create(null, k)) : create(null, b.dataset.size))));
    $$(".st-tpl", box).forEach((b) => (b.onclick = () => { b.disabled = true; create(b.dataset.t); }));
    $$("#st-tf a", box).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); $$("#st-tf a", box).forEach((x) => x.classList.toggle("on", x === a)); $$(".st-tpl", box).forEach((t) => (t.style.display = !a.dataset.g || t.dataset.g === a.dataset.g ? "" : "none")); }));
    $$("[data-dup]", box).forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try { const d = await api.design(b.dataset.dup); const c = { ...clone(d), id: uid("d"), name: (d.name || "Design") + " (copy)" }; await api.saveDesign(c); designsTab(box); toast("Duplicated"); } catch (x) { b.disabled = false; toast(x.message); }
    }));
    $$("[data-del]", box).forEach((b) => armDelete(b, async () => { try { await api.removeDesign(b.dataset.del); designsTab(box); } catch (x) { toast(x.message); } }));
    // Live template previews, drawn by the same engine as the editor
    for (const t of TEMPLATES) {
      const im = $(`img[data-tc="${t.id}"]`, box); if (!im) continue;
      if (tplThumbs.has(t.id)) { im.src = tplThumbs.get(t.id); continue; }
      pageCanvas(t.page(), t.fmt, 320).then((cv) => { const u = cv.toDataURL("image/jpeg", 0.8); tplThumbs.set(t.id, u); if (im.isConnected) im.src = u; }).catch(() => {});
    }
  }

  /* =====================================================================
   * EDITOR
   * ===================================================================== */
  let cleanup = null;
  window.addEventListener("hashchange", () => { if (cleanup && !/^#marketing\/design\//.test(location.hash)) { cleanup(); cleanup = null; } });

  async function editor(id) {
    if (cleanup) { cleanup(); cleanup = null; }
    const root = view();
    root.innerHTML = `<div class="panel empty">Loading the design…</div>`;
    let d;
    try { d = await api.design(id); } catch (x) { return fail(root, x); }
    if (!d) { root.innerHTML = `<div class="panel empty"><h3>That design was deleted</h3><p><a href="#marketing?tab=designs">Back to designs</a></p></div>`; return; }
    d.doc = d.doc && d.doc.sizes && Object.keys(d.doc.sizes).length ? d.doc : { active: "ig-square", sizes: { "ig-square": { bg: { color: "#ffffff" }, layers: [] } } };
    if (!d.doc.sizes[d.doc.active]) d.doc.active = Object.keys(d.doc.sizes)[0];
    Object.values(d.doc.sizes).forEach((p) => { p.bg = p.bg || { color: "#ffffff" }; p.layers = p.layers || []; p.layers.forEach((L) => (L.id = L.id || uid("l"))); });
    if (d.doc.sync === undefined) d.doc.sync = true;

    const S = { d, sel: null, hist: [], fut: [], last: JSON.stringify(d.doc), scale: 1, zoom: 1, ox: 24, oy: 24, raf: 0, saveT: 0, commitT: 0, editing: null };
    const page = () => S.d.doc.sizes[S.d.doc.active];
    const F = () => fmtOf(S.d.doc.active);
    const byId = (lid) => page().layers.find((L) => L.id === lid);
    const selL = () => (S.sel ? byId(S.sel) : null);

    root.innerHTML = `<div class="st-ed" data-no-live>
      <div class="st-bar">
        <a class="btn btn-sm btn-quiet" href="#marketing?tab=designs">← Designs</a>
        <input class="st-name" id="st-name" value="${e(d.name || "")}" aria-label="Design name" placeholder="Name this design">
        <span class="st-saved" id="st-saved">Saved</span>
        <div class="st-bar-r">
          <button class="icon-btn" id="st-undo" title="Undo (⌘Z)" aria-label="Undo">↶</button><button class="icon-btn" id="st-redo" title="Redo (⇧⌘Z)" aria-label="Redo">↷</button>
          <button class="btn btn-sm btn-quiet" id="st-kit">📣 Add to share kit</button>
          <div class="st-dl-wrap"><button class="btn btn-sm btn-red" id="st-dl">⬇ Download ▾</button><div class="st-menu" id="st-dlm" hidden></div></div>
        </div>
      </div>
      <div class="st-sizes" id="st-sizes"></div>
      <div class="st-body">
        <aside class="st-tools" id="st-tools"></aside>
        <div class="st-stage-wrap"><div class="st-stage" id="st-stage"><div class="st-canvas" id="st-canvas">
          <div class="st-board" id="st-board"></div>
          <div class="st-guide v" id="st-gv" hidden></div><div class="st-guide h" id="st-gh" hidden></div>
          <div class="st-sel" id="st-sel" hidden>${["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((h) => `<i data-h="${h}" class="h-${h}"></i>`).join("")}<i data-h="rot" class="h-rot" title="Rotate">⟳</i></div>
        </div>
        </div><div class="st-zoom"><button class="icon-btn" data-z="-" title="Zoom out">−</button><button class="btn btn-sm btn-quiet" data-z="fit" id="st-zl" title="Fit to screen">Fit</button><button class="icon-btn" data-z="+" title="Zoom in">＋</button></div></div>
        <aside class="st-props" id="st-props"></aside>
      </div></div>`;
    const stage = $("#st-stage", root), canvasEl = $("#st-canvas", root), board = $("#st-board", root), selBox = $("#st-sel", root), props = $("#st-props", root);

    /* ---------- layout + rendering ---------- */
    function layout() {
      const f = F(), sw = stage.clientWidth, sh = stage.clientHeight;
      const fit = Math.max(0.02, Math.min((sw - 56) / f.w, (sh - 104) / f.h));
      S.scale = fit * S.zoom;
      const bw = f.w * S.scale, bh = f.h * S.scale;
      canvasEl.style.width = Math.max(sw, bw + 56) + "px"; canvasEl.style.height = Math.max(sh, bh + 56) + "px";
      S.ox = Math.max(28, (Math.max(sw, bw + 56) - bw) / 2); S.oy = Math.max(28, Math.min(52, (Math.max(sh, bh + 56) - bh) / 2));
      Object.assign(board.style, { left: S.ox + "px", top: S.oy + "px", width: bw + "px", height: bh + "px" });
      $("#st-zl", root).textContent = S.zoom === 1 ? "Fit" : Math.round(S.scale * 100) + "%";
    }
    const schedule = () => { if (!S.raf) S.raf = requestAnimationFrame(() => { S.raf = 0; render(); }); };
    function drawEl(el, L) {
      const f = F(), s = S.scale, b = bounds(L, f.w, f.h);
      el.style.display = L.hidden ? "none" : "";
      if (L.hidden) return;
      Object.assign(el.style, { left: b.x * s + "px", top: b.y * s + "px", width: b.w * s + "px", height: b.h * s + "px", transform: L.rot ? `rotate(${L.rot}deg)` : "" });
      el.classList.toggle("locked", !!L.locked);
      el.style.visibility = S.editing === L.id ? "hidden" : "";
      const m = Math.max(b.w, b.h) * 0.12 + 6 / s, cw = (b.w + 2 * m) * s, ch = (b.h + 2 * m) * s;
      let r = Math.min(2, window.devicePixelRatio || 1); if (cw * ch * r * r > 9e6) r = Math.sqrt(9e6 / (cw * ch));
      const cv = el.firstChild;
      cv.width = Math.max(1, Math.ceil(cw * r)); cv.height = Math.max(1, Math.ceil(ch * r));
      Object.assign(cv.style, { width: cw + "px", height: ch + "px", left: -m * s + "px", top: -m * s + "px" });
      const ctx = cv.getContext("2d"); ctx.setTransform(s * r, 0, 0, s * r, 0, 0); ctx.translate(-(b.x - m), -(b.y - m));
      drawLayer(ctx, L, f.w, f.h, { noRot: true, redraw: schedule });
    }
    function render() {
      layout();
      const f = F(), s = S.scale;
      let bgc = board.querySelector("canvas.st-bgc");
      if (!bgc) { bgc = document.createElement("canvas"); bgc.className = "st-bgc"; board.prepend(bgc); }
      const r = Math.min(2, window.devicePixelRatio || 1);
      bgc.width = Math.ceil(f.w * s * r); bgc.height = Math.ceil(f.h * s * r); bgc.style.width = f.w * s + "px"; bgc.style.height = f.h * s + "px";
      const bctx = bgc.getContext("2d"); bctx.setTransform(s * r, 0, 0, s * r, 0, 0); drawBg(bctx, page(), f.w, f.h);
      const old = new Map($$(".st-l", board).map((el) => [el.dataset.id, el]));
      page().layers.forEach((L) => {
        let el = old.get(L.id);
        if (!el) { el = document.createElement("div"); el.className = "st-l"; el.dataset.id = L.id; el.appendChild(document.createElement("canvas")); }
        old.delete(L.id); board.appendChild(el); drawEl(el, L);
      });
      old.forEach((el) => el.remove());
      placeSel();
    }
    function placeSel() {
      const L = selL(), f = F(), s = S.scale;
      if (!L || L.hidden) { selBox.hidden = true; return; }
      const b = bounds(L, f.w, f.h);
      selBox.hidden = false;
      selBox.className = `st-sel t-${L.t}${L.locked ? " locked" : ""}${L.t === "qr" || (L.t === "image" && L.lockAspect) ? " corners" : ""}`;
      Object.assign(selBox.style, { left: S.ox + b.x * s + "px", top: S.oy + b.y * s + "px", width: b.w * s + "px", height: b.h * s + "px", transform: L.rot ? `rotate(${L.rot}deg)` : "" });
    }

    /* ---------- history + saving ---------- */
    const setSaved = (t) => { const x = $("#st-saved", root); if (x) x.textContent = t; };
    function save(now) {
      clearTimeout(S.saveT); setSaved("Saving…");
      const run = async () => {
        S.d.name = $("#st-name", root).value.trim() || "Untitled design";
        try { S.d.thumb = await thumbOf(S.d); await api.saveDesign(S.d); setSaved("Saved"); } catch (x) { setSaved("Not saved"); toast("Couldn't save: " + (x.message === "NOT_READY" ? "run the Social & print database step." : x.message)); }
      };
      if (now) return run();
      S.saveT = setTimeout(run, 900);
    }
    function commit() {
      clearTimeout(S.commitT);
      const cur = JSON.stringify(S.d.doc);
      if (cur === S.last) return;
      S.hist.push(S.last); if (S.hist.length > 80) S.hist.shift();
      S.last = cur; S.fut = []; save();
    }
    const commitSoon = () => { clearTimeout(S.commitT); S.commitT = setTimeout(commit, 350); };
    function undo(redo) {
      commit();
      const from = redo ? S.fut : S.hist, to = redo ? S.hist : S.fut;
      if (!from.length) return;
      to.push(JSON.stringify(S.d.doc));
      S.d.doc = JSON.parse(from.pop()); S.last = JSON.stringify(S.d.doc);
      if (S.sel && !byId(S.sel)) S.sel = null;
      sizesBar(); render(); propsPanel(); layersList(); save();
    }
    // Words, photos and links stay the same in every size (layout can differ)
    const SYNC = ["text", "src", "url", "label", "sub", "caption"];
    function setProp(L, k, v) {
      L[k] = v;
      if (S.d.doc.sync && SYNC.includes(k)) Object.entries(S.d.doc.sizes).forEach(([fk, p]) => { if (fk === S.d.doc.active) return; const o = p.layers.find((x) => x.id === L.id); if (o) o[k] = v; });
    }

    /* ---------- selection ---------- */
    function select(lid) {
      if (S.editing) endInline();
      S.sel = lid; placeSel(); propsPanel(); layersList();
    }
    function addLayer(L, at) {
      L.id = uid("l");
      const ls = page().layers;
      if (at === "bottom") ls.unshift(L); else ls.push(L);
      if (S.d.doc.sync) Object.entries(S.d.doc.sizes).forEach(([fk, p]) => { if (fk !== S.d.doc.active) { const c = adapt({ bg: p.bg, layers: [clone(L)] }, S.d.doc.active, fk).layers[0]; if (at === "bottom") p.layers.unshift(c); else p.layers.push(c); } });
      render(); select(L.id); commit();
      pageReady(page()).then(schedule);
    }
    function removeLayer(lid) {
      Object.values(S.d.doc.sizes).forEach((p) => (p.layers = p.layers.filter((x) => x.id !== lid || (!S.d.doc.sync && p !== page()))));
      page().layers = page().layers.filter((x) => x.id !== lid);
      S.sel = null; render(); propsPanel(); layersList(); commit();
    }
    function duplicate(lid) {
      const L = byId(lid); if (!L) return;
      const c = clone(L); c.x += 0.03; c.y += 0.03; delete c.locked;
      addLayer(c);
    }
    function arrange(lid, how) {
      const ls = page().layers, i = ls.findIndex((x) => x.id === lid); if (i < 0) return;
      const [L] = ls.splice(i, 1);
      const j = how === "front" ? ls.length : how === "back" ? 0 : how === "up" ? Math.min(ls.length, i + 1) : Math.max(0, i - 1);
      ls.splice(j, 0, L); render(); layersList(); commit();
    }
    function alignOn(lid, how) {
      const L = byId(lid), f = F(); if (!L) return;
      const b = bounds(L, f.w, f.h);
      if (how === "l") L.x = 0.05; if (how === "c") L.x = (f.w - b.w) / 2 / f.w; if (how === "r") L.x = (f.w * 0.95 - b.w) / f.w;
      if (how === "t") L.y = 0.05; if (how === "m") L.y = (f.h - b.h) / 2 / f.h; if (how === "b") L.y = (f.h * 0.95 - b.h) / f.h;
      render(); commit();
    }

    /* ---------- pointer: select, move, resize, rotate ---------- */
    const gv = $("#st-gv", root), gh = $("#st-gh", root);
    function drag(ev, mode, h) {
      const L = selL(); if (!L || L.locked) return;
      ev.preventDefault(); ev.stopPropagation();
      const f = F(), W = f.w, H = f.h, s = S.scale;
      const st = { x: ev.clientX, y: ev.clientY, L0: clone(L), b0: bounds(L, W, H), moved: false };
      const rect = selBox.getBoundingClientRect(), cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const rad = ((L.rot || 0) * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
      const move = (e2) => {
        const dx = (e2.clientX - st.x) / s, dy = (e2.clientY - st.y) / s;
        if (!st.moved && Math.hypot(dx * s, dy * s) < 3) return;
        st.moved = true;
        const b0 = st.b0;
        if (mode === "move") {
          let nx = b0.x + dx, ny = b0.y + dy; const tol = 7 / s; let sx = null, sy = null;
          if (!e2.altKey) {
            for (const [v, off] of [[nx + b0.w / 2, b0.w / 2], [nx, 0], [nx + b0.w, b0.w]]) { const c = [W / 2, 0, W].find((c2) => Math.abs(v - c2) < tol); if (c !== undefined) { nx = c - off; sx = c; break; } }
            for (const [v, off] of [[ny + b0.h / 2, b0.h / 2], [ny, 0], [ny + b0.h, b0.h]]) { const c = [H / 2, 0, H].find((c2) => Math.abs(v - c2) < tol); if (c !== undefined) { ny = c - off; sy = c; break; } }
          }
          gv.hidden = sx === null; gh.hidden = sy === null;
          if (sx !== null) gv.style.left = S.ox + sx * s + "px";
          if (sy !== null) gh.style.top = S.oy + sy * s + "px";
          L.x = nx / W; L.y = ny / H;
        } else if (mode === "rot") {
          let a = (Math.atan2(e2.clientY - cy, e2.clientX - cx) * 180) / Math.PI + 90;
          if (a > 180) a -= 360;
          if (!e2.shiftKey) { const snap = Math.round(a / 45) * 45; if (Math.abs(a - snap) < 4) a = snap; }
          L.rot = Math.round(a * 10) / 10;
        } else {
          const lx = dx * cos + dy * sin, ly = -dx * sin + dy * cos;
          const corner = h.length === 2, keep = corner && (L.t === "qr" || (L.t === "image" && !e2.shiftKey) || L.lockAspect || (L.t === "shape" && e2.shiftKey));
          if (L.t === "text") {
            if (corner) {
              const k = Math.max(0.1, (h.includes("e") ? b0.w + lx : b0.w - lx) / b0.w);
              L.fs = +(st.L0.fs * k).toFixed(2); L.w = (b0.w * k) / W;
              if (h.includes("w")) L.x = (b0.x + b0.w - b0.w * k) / W;
              if (h.includes("n")) L.y = (b0.y + b0.h - b0.h * k) / H;
            } else if (h === "e") L.w = Math.max(20, b0.w + lx) / W;
            else if (h === "w") { const w = Math.max(20, b0.w - lx); L.w = w / W; L.x = (b0.x + b0.w - w) / W; }
          } else {
            let w = b0.w, hh = b0.h;
            if (h.includes("e")) w = Math.max(10, b0.w + lx);
            if (h.includes("w")) w = Math.max(10, b0.w - lx);
            if (h.includes("s")) hh = Math.max(4, b0.h + ly);
            if (h.includes("n")) hh = Math.max(4, b0.h - ly);
            if (keep) hh = (w * b0.h) / b0.w;
            L.w = w / W; if (L.t !== "qr") L.h = hh / H;
            L.x = (h.includes("w") ? b0.x + b0.w - w : b0.x) / W;
            L.y = (h.includes("n") ? b0.y + b0.h - (L.t === "qr" ? w : hh) : b0.y) / H;
          }
        }
        schedule();
      };
      const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); gv.hidden = gh.hidden = true; if (st.moved) { commit(); propsPanel(); } };
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
    }
    board.addEventListener("pointerdown", (ev) => {
      const el = ev.target.closest(".st-l");
      if (!el) { select(null); return; }
      // Click a locked full-page photo with something else under the pointer? Prefer the unlocked layer.
      select(el.dataset.id);
      drag(ev, "move");
    });
    stage.addEventListener("pointerdown", (ev) => { if (ev.target === stage || ev.target === canvasEl) select(null); });
    selBox.addEventListener("pointerdown", (ev) => { const hd = ev.target.closest("[data-h]"); drag(ev, hd ? (hd.dataset.h === "rot" ? "rot" : "size") : "move", hd ? hd.dataset.h : ""); });
    selBox.addEventListener("dblclick", () => { const L = selL(); if (L && L.t === "text" && !L.locked) startInline(L); else if (L && L.t === "image") replacePhoto(L); });

    /* ---------- inline text editing ---------- */
    function startInline(L) {
      const f = F(), s = S.scale, b = bounds(L, f.w, f.h), T0 = textLayout(L, f.w, f.h);
      const ta = document.createElement("textarea"); ta.className = "st-inline"; ta.value = L.text || "";
      Object.assign(ta.style, { left: S.ox + b.x * s + "px", top: S.oy + b.y * s + "px", width: b.w * s + "px", minHeight: b.h * s + "px", font: fontStr(L, T0.px * s), lineHeight: T0.lh * s + "px", color: L.bg && L.bg !== "none" ? "#0d0d0d" : L.color, textAlign: L.align || "left", textTransform: L.upper ? "uppercase" : "none", letterSpacing: (L.ls || 0) + "em", padding: `${T0.padY * s}px ${T0.padX * s}px`, transform: L.rot ? `rotate(${L.rot}deg)` : "" });
      canvasEl.appendChild(ta); S.editing = L.id; schedule(); selBox.hidden = true;
      ta.focus(); ta.select();
      ta.oninput = () => { setProp(L, "text", ta.value); ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; const pt = $("#sp-text", props); if (pt) pt.value = ta.value; };
      ta.onkeydown = (ev) => { if (ev.key === "Escape" || (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey))) { ev.preventDefault(); endInline(); } ev.stopPropagation(); };
      ta.onblur = () => endInline();
      ta.style.height = ta.scrollHeight + "px";
    }
    function endInline() {
      if (!S.editing) return;
      const ta = $(".st-inline", canvasEl); S.editing = null; if (ta) ta.remove();
      render(); commit();
    }

    /* ---------- sizes bar ---------- */
    function sizesBar() {
      const bar = $("#st-sizes", root), keys = Object.keys(S.d.doc.sizes);
      bar.innerHTML = `${keys.map((k) => { const f = fmtOf(k); return `<span class="st-chip ${k === S.d.doc.active ? "on" : ""}"><button type="button" data-fmt="${k}"><i class="st-ico" style="${icoStyle(f, 14)}"></i>${e(f.label)} <small>${f.w}×${f.h}</small></button>${keys.length > 1 ? `<button type="button" class="st-chip-x" data-rm="${k}" title="Remove this size">×</button>` : ""}</span>`; }).join("")}
        <button type="button" class="btn btn-sm btn-quiet" id="st-addsize">＋ Add a size</button>
        <label class="st-sync" title="When on, editing words, photos or links in one size updates every size. Positions stay separate."><input type="checkbox" id="st-syncbox" ${S.d.doc.sync ? "checked" : ""}> Same words &amp; photos in every size</label>`;
      $$("[data-fmt]", bar).forEach((b) => (b.onclick = () => { S.d.doc.active = b.dataset.fmt; S.sel = null; S.zoom = 1; sizesBar(); render(); propsPanel(); layersList(); pageReady(page()).then(schedule); save(); }));
      $$("[data-rm]", bar).forEach((b) => { let armed = false; b.onclick = () => { if (!armed) { armed = true; b.textContent = "Remove?"; b.classList.add("arm"); setTimeout(() => { armed = false; b.textContent = "×"; b.classList.remove("arm"); }, 3000); return; } delete S.d.doc.sizes[b.dataset.rm]; if (S.d.doc.active === b.dataset.rm) S.d.doc.active = Object.keys(S.d.doc.sizes)[0]; S.sel = null; sizesBar(); render(); propsPanel(); layersList(); commit(); }; });
      $("#st-addsize", bar).onclick = () => sizePicker((k) => { S.d.doc.sizes[k] = adapt(page(), S.d.doc.active, k); S.d.doc.active = k; S.sel = null; S.zoom = 1; sizesBar(); render(); propsPanel(); layersList(); commit(); toast(`Added ${fmtOf(k).label}. Check the layout and drag things into place.`); }, keys);
      $("#st-syncbox", bar).onchange = (ev) => { S.d.doc.sync = ev.target.checked; commit(); };
    }

    /* ---------- tools (left) ---------- */
    function tools() {
      const f = F(), sq = (w) => (w * f.w) / f.h; // height fraction for a square of width w
      const ADD = {
        heading: () => T("YOUR HEADLINE", 0.08, 0.4, 0.84, { ...HEAD, fs: 10, color: dark() ? "#ffffff" : "#0d0d0d" }),
        sub: () => T("A supporting line", 0.08, 0.55, 0.84, { fs: 4.2, weight: 700, color: dark() ? "#ffffff" : "#0d0d0d" }),
        body: () => T("Add a few words about what's happening, who it's for and how to join.", 0.08, 0.62, 0.7, { fs: 2.8, weight: 500, lh: 1.35, color: dark() ? "#e8e8e8" : "#2b2b2b" }),
        tag: () => T("NEW", 0.08, 0.3, 0.4, { ...HEAD, weight: 800, fs: 3.6, color: "#0d0d0d", bg: "block", bgColor: "#ffc21a", rot: -4, lh: 1 }),
        tape: () => T("YOUNG BORN LEADERS ✦ PITTSBURGH ✦ YOUNG BORN LEADERS ✦ PITTSBURGH ✦ YOUNG BORN LEADERS", -0.06, 0.06, 1.12, { ...HEAD, fs: 3.8, bg: "box", bgColor: "#d71920", radius: 0, rot: -4, align: "center", ls: 0.04, lh: 1, nowrap: true, name: "Tape banner" }),
        hand: () => T("handwritten note ✌🏾", 0.3, 0.2, 0.5, { ...HAND, fs: 4, color: "#ffc21a", rot: -3 }),
        highlight: () => T("Words worth highlighting", 0.08, 0.45, 0.8, { weight: 800, fs: 5, color: "#ffffff", bg: "lines", bgColor: "#0d0d0d", lh: 1.35 }),
        button: () => T("Register ➜", 0.3, 0.8, 0.4, { weight: 800, fs: 3.6, color: "#ffffff", bg: "block", bgColor: "#d71920", radius: 100, align: "center", pad: 0.9 }),
        photo: () => I("", 0.2, 0.25, 0.6, sq(0.6) * 0.75, { radius: 4 }),
        pola: () => I("", 0.25, 0.2, 0.5, sq(0.5) * 1.14, { frame: "polaroid", caption: "caption ✍🏾", rot: -3 }),
        circle: () => I("", 0.35, 0.3, 0.3, sq(0.3), { radius: 100, frame: "border", frameColor: "#ffffff", frameW: 1, lockAspect: true }),
        bgphoto: () => I("", 0, 0, 1, 1, { locked: true, name: "Background photo", tintA: 20 }),
        logo: () => I(LOGO, 0.42, 0.06, 0.16, sq(0.16), { fit: "contain", lockAspect: true, name: "YBL logo" }),
        wordmark: () => T("YOUNG BORN LEADERS", 0.08, 0.9, 0.84, { ...HEAD, italic: false, weight: 800, fs: 3.4, ls: 0.08, align: "center", color: dark() ? "#ffffff" : "#0d0d0d" }),
        footer: () => T("ybleaders.org · @yb.leaders", 0.08, 0.94, 0.84, { fs: 2.4, weight: 700, align: "center", color: dark() ? "#d8d8d8" : "#2b2b2b" }),
        qrcard: () => Q(0.5, 0.8, 0.42),
        qr: () => Q(0.4, 0.4, 0.2, { card: false, url: SITE }),
        box: () => S(0.1, 0.1, 0.4, sq(0.4) * 0.6, { fill: "#d71920", radius: 6 }),
        round: () => S(0.35, 0.35, 0.3, sq(0.3), { fill: "#ffc21a", ellipse: true, lockAspect: true }),
        fade: () => S(0, 0.45, 1, 0.55, { grad: "fade", angle: 180, name: "Dark fade" }),
        line: () => S(0.08, 0.5, 0.84, 0.005, { fill: dark() ? "#ffffff" : "#0d0d0d", name: "Line" }),
        frame: () => S(0.03, 0.03, 0.94, 0.94, { fill: "transparent", strokeW: 0.8, stroke: "#ffc21a", radius: 3, name: "Frame" }),
      };
      const btn = (k, icon, label) => `<button type="button" class="st-tool" data-add="${k}"><span>${icon}</span>${label}</button>`;
      $("#st-tools", root).innerHTML = `
        <div class="st-tgroup"><h5>Text</h5>${btn("heading", "<b>H</b>", "Headline")}${btn("sub", "<b>h</b>", "Subheading")}${btn("body", "¶", "Body text")}${btn("tag", "🏷", "Tag")}${btn("highlight", "▆", "Highlight")}${btn("button", "⬭", "Button")}${btn("hand", "✍🏾", "Handwriting")}${btn("tape", "〰", "Tape banner")}</div>
        <div class="st-tgroup"><h5>Photos</h5>${btn("photo", "🖼", "Photo")}${btn("pola", "📸", "Polaroid")}${btn("circle", "◯", "Circle photo")}${btn("bgphoto", "▣", "Background")}</div>
        <div class="st-tgroup"><h5>Brand</h5>${btn("logo", `<img src="${LOGO}" alt="">`, "YBL logo")}${btn("qrcard", "▦", "Donate QR")}${btn("qr", "▩", "QR code")}${btn("wordmark", "Y", "Wordmark")}${btn("footer", "@", "Web &amp; IG")}</div>
        <div class="st-tgroup"><h5>Shapes</h5>${btn("box", "■", "Box")}${btn("round", "●", "Circle")}${btn("fade", "▤", "Dark fade")}${btn("line", "—", "Line")}${btn("frame", "▢", "Frame")}</div>
        <div class="st-tgroup"><h5>Layers <small class="muted">top first</small></h5><div id="st-layers" class="st-layers"></div></div>`;
      $$("[data-add]", root).forEach((b) => (b.onclick = () => {
        const k = b.dataset.add, L = ADD[k]();
        if (L.t === "image" && !L.src) return pickPhoto((url) => { L.src = url; addLayer(L, k === "bgphoto" ? "bottom" : undefined); });
        addLayer(L);
      }));
    }
    const dark = () => { const c = String((page().bg || {}).color || "#ffffff").replace("#", ""); const n = parseInt(c.length === 3 ? c.split("").map((x) => x + x).join("") : c, 16) || 0; return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 140; };
    function layersList() {
      const box = $("#st-layers", root); if (!box) return;
      const ICON = { text: "T", image: "🖼", shape: "■", qr: "▦" };
      const nameL = (L) => L.name || (L.t === "text" ? String(L.text || "").replace(/\s+/g, " ").slice(0, 26) || "Text" : L.t === "image" ? (L.src === LOGO ? "YBL logo" : L.frame === "polaroid" ? "Polaroid" : "Photo") : L.t === "qr" ? (L.card ? "QR card" : "QR code") : "Shape");
      box.innerHTML = page().layers.slice().reverse().map((L) => `<div class="st-lrow ${L.id === S.sel ? "on" : ""} ${L.hidden ? "off" : ""}" data-lid="${L.id}"><span class="st-lic">${ICON[L.t] || "•"}</span><span class="st-lname">${e(nameL(L))}</span>
        <button type="button" data-vis="${L.id}" title="${L.hidden ? "Show" : "Hide"}">${L.hidden ? "◌" : "👁"}</button><button type="button" data-lock="${L.id}" title="${L.locked ? "Unlock" : "Lock"}">${L.locked ? "🔒" : "🔓"}</button></div>`).join("") || '<p class="muted" style="font-size:.8rem;margin:4px">Nothing yet. Add text or a photo above.</p>';
      $$(".st-lrow", box).forEach((r) => (r.onclick = (ev) => { if (ev.target.closest("button")) return; select(r.dataset.lid); }));
      $$("[data-vis]", box).forEach((b) => (b.onclick = () => { const L = byId(b.dataset.vis); L.hidden = !L.hidden; if (L.hidden && S.sel === L.id) S.sel = null; render(); layersList(); propsPanel(); commit(); }));
      $$("[data-lock]", box).forEach((b) => (b.onclick = () => { const L = byId(b.dataset.lock); L.locked = !L.locked; render(); layersList(); propsPanel(); commit(); }));
    }

    /* ---------- properties (right) ---------- */
    const fmtNum = (v) => (Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 100) / 100);
    const rng = (k, label, min, max, step, val, u = "") => `<label class="st-f"><span>${label}<em data-show="${k}">${fmtNum(Number(val) || 0)}${u}</em></span><input type="range" data-p="${k}" data-u="${u}" min="${min}" max="${max}" step="${step}" value="${val ?? min}"></label>`;
    const col = (k, label, val, extra = "") => `<div class="st-f"><span>${label}</span><div class="st-sw">${extra}${SWATCH.map((c) => `<button type="button" data-c="${k}" data-v="${c}" style="--c:${c}" class="${String(val).toLowerCase() === c ? "on" : ""}" title="${c}"></button>`).join("")}<input type="color" data-p="${k}" value="${/^#[0-9a-f]{6}$/i.test(val || "") ? val : "#000000"}" title="Any color"></div></div>`;
    const seg = (k, opts, val) => `<div class="st-seg">${opts.map(([v, l]) => `<button type="button" data-s="${k}" data-v="${v}" class="${String(val ?? "") === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const tog = (k, label, val) => `<label class="st-tog"><input type="checkbox" data-p="${k}" ${val ? "checked" : ""}> ${label}</label>`;
    const txt = (k, label, val, ph = "") => `<label class="st-f"><span>${label}</span><input class="input" data-p="${k}" value="${e(val || "")}" placeholder="${e(ph)}"></label>`;
    const sec = (title, inner, open = true) => `<details class="st-sec" ${open ? "open" : ""}><summary>${title}</summary><div>${inner}</div></details>`;

    function propsPanel() {
      const L = selL();
      if (!L) return pagePanel();
      let html = "";
      if (L.t === "text") {
        html += `<div class="st-f"><span>Text <small class="muted">or double-click it on the page</small></span><textarea class="input" id="sp-text" data-p="text" rows="3">${e(L.text || "")}</textarea></div>
          <div class="st-row2"><label class="st-f"><span>Font</span><select class="input" data-p="font">${FONTS.map((x) => `<option style="font-family:'${x}'" ${x === L.font ? "selected" : ""}>${x}</option>`).join("")}</select></label>
          <label class="st-f"><span>Weight</span><select class="input" data-p="weight">${[[300, "Light"], [400, "Regular"], [500, "Medium"], [600, "Semibold"], [700, "Bold"], [800, "Extra bold"], [900, "Black"]].map(([v, l]) => `<option value="${v}" ${Number(L.weight) === v ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
          ${rng("fs", "Size", 1, 40, 0.1, L.fs)}
          <div class="st-tools-row">${seg("align", [["left", "⟸"], ["center", "≡"], ["right", "⟹"]], L.align || "left")}${tog("italic", "<i>Italic</i>", L.italic)}${tog("upper", "CAPS", L.upper)}</div>
          ${col("color", "Color", L.color)}
          ${sec("Spacing", rng("ls", "Letter spacing", -0.08, 0.5, 0.01, L.ls || 0) + rng("lh", "Line height", 0.7, 2.2, 0.02, L.lh || 1.15) + tog("nowrap", "Keep on one line", L.nowrap), false)}
          ${sec("Background", seg("bg", [["none", "None"], ["block", "Label"], ["lines", "Highlight"], ["box", "Full bar"]], L.bg || "none") + (L.bg && L.bg !== "none" ? col("bgColor", "Background color", L.bgColor || "#d71920") + rng("pad", "Padding", 0, 2, 0.05, L.pad ?? 0.45) + rng("radius", "Rounded", 0, 100, 1, L.radius ?? 18) : ""), !!(L.bg && L.bg !== "none"))}
          ${sec("Effects", tog("shadow", "Shadow", L.shadow) + rng("strokeW", "Outline", 0, 2, 0.05, L.strokeW || 0) + (L.strokeW ? col("stroke", "Outline color", L.stroke || "#0d0d0d") : ""), !!(L.shadow || L.strokeW))}`;
      } else if (L.t === "image") {
        html += `<div class="st-photo-cur">${L.src ? `<img src="${e(L.src)}" alt="">` : "<span>No photo</span>"}<button type="button" class="btn btn-sm btn-red" id="sp-replace">${L.src ? "Replace photo" : "Choose photo"}</button></div>
          <div class="st-tools-row">${seg("fit", [["cover", "Fill"], ["contain", "Fit whole"]], L.fit || "cover")}${tog("flip", "Flip", L.flip)}</div>
          ${L.fit === "contain" ? "" : rng("zoom", "Zoom", 1, 3, 0.01, L.zoom || 1) + rng("fx", "Move photo ←→", 0, 100, 1, L.fx ?? 50) + rng("fy", "Move photo ↑↓", 0, 100, 1, L.fy ?? 50)}
          ${rng("radius", "Rounded corners", 0, 100, 1, L.radius || 0)}
          ${sec("Frame", seg("frame", [["", "None"], ["border", "Border"], ["polaroid", "Polaroid"]], L.frame || "") + (L.frame === "border" ? rng("frameW", "Border width", 0.2, 4, 0.1, L.frameW ?? 1.2) + col("frameColor", "Border color", L.frameColor || "#ffffff") : "") + (L.frame === "polaroid" ? txt("caption", "Caption", L.caption, "Write on the polaroid") + tog("tape", "Tape", L.tape !== false) : "") + tog("shadow", "Shadow", L.shadow), !!L.frame)}
          ${sec("Adjust", rng("bright", "Brightness", 40, 160, 1, L.bright ?? 100, "%") + rng("contrast", "Contrast", 50, 160, 1, L.contrast ?? 100, "%") + rng("sat", "Saturation", 0, 200, 1, L.sat ?? 100, "%") + tog("gray", "Black &amp; white", L.gray) + rng("tintA", "Color overlay", 0, 90, 1, L.tintA || 0, "%") + (L.tintA ? col("tint", "Overlay color", L.tint || "#0d0d0d") : ""), false)}`;
      } else if (L.t === "shape") {
        html += `${col("fill", "Fill", L.fill, `<button type="button" data-c="fill" data-v="transparent" class="st-none ${L.fill === "transparent" ? "on" : ""}" title="No fill">⌀</button>`)}
          ${seg("grad", [["none", "Solid"], ["fade", "Fade"], ["two", "Two colors"]], L.grad || "none")}
          ${L.grad === "two" ? col("fill2", "Second color", L.fill2 || "#d71920") : ""}${L.grad && L.grad !== "none" ? rng("angle", "Direction", 0, 360, 1, L.angle ?? 180, "°") : ""}
          ${tog("ellipse", "Circle / oval", L.ellipse)}${L.ellipse ? "" : rng("radius", "Rounded corners", 0, 100, 1, L.radius || 0)}
          ${sec("Outline &amp; shadow", rng("strokeW", "Outline", 0, 3, 0.05, L.strokeW || 0) + (L.strokeW ? col("stroke", "Outline color", L.stroke || "#ffffff") : "") + tog("shadow", "Shadow", L.shadow), !!L.strokeW)}`;
      } else if (L.t === "qr") {
        const PRE = [["Donate", DONATE], ["Programs", SITE + "/programs"], ["Events", SITE + "/events"], ["Website", SITE], ["Instagram", "https://www.instagram.com/yb.leaders/"], ["YBL League Instagram", "https://www.instagram.com/ybl.league/"]];
        html += `${txt("url", "Where the QR code goes", L.url, "https://…")}<div class="st-chips">${PRE.map(([l, u]) => `<button type="button" class="ws-chip ${L.url === u ? "on" : ""}" data-qr="${e(u)}">${l}</button>`).join("")}</div>
          ${tog("card", "Card with words next to it", L.card)}${L.card ? txt("label", "Big words", L.label, "SCAN TO GIVE") + txt("sub", "Small line", L.sub, "ybleaders.org/donate") + col("accent", "Small line color", L.accent || "#d71920") : ""}
          ${col("fg", "Code color", L.fg || "#0d0d0d")}${col("bgColor", "Card color", L.bgColor || "#ffffff")}`;
      }
      html += sec("Position", rng("opacity", "Opacity", 0.05, 1, 0.05, L.opacity ?? 1) + rng("rot", "Rotate", -180, 180, 1, L.rot || 0, "°") +
        `<div class="st-f"><span>Align on page</span><div class="st-seg">${[["l", "⇤", "Left"], ["c", "⇹", "Center"], ["r", "⇥", "Right"], ["t", "⤒", "Top"], ["m", "⇳", "Middle"], ["b", "⤓", "Bottom"]].map(([v, i, t]) => `<button type="button" data-al="${v}" title="${t}">${i}</button>`).join("")}</div></div>
        <div class="st-f"><span>Layer order</span><div class="st-seg">${[["front", "To front"], ["up", "Forward"], ["down", "Back"], ["back", "To back"]].map(([v, l]) => `<button type="button" data-ar="${v}">${l}</button>`).join("")}</div></div>`, true);
      html += `<div class="st-acts"><button type="button" class="btn btn-sm btn-quiet" id="sp-dup">Duplicate</button><button type="button" class="btn btn-sm btn-quiet" id="sp-lock">${L.locked ? "🔒 Unlock" : "🔓 Lock"}</button><button type="button" class="btn btn-sm btn-quiet st-del" id="sp-del">Delete</button></div>`;
      props.innerHTML = `<div class="st-props-h"><b>${{ text: "Text", image: "Photo", shape: "Shape", qr: "QR code" }[L.t]}</b><button type="button" class="icon-btn" id="sp-close" title="Done (Esc)">✓</button></div>${html}`;
      $("#sp-close", props).onclick = () => select(null);
      $("#sp-dup", props).onclick = () => duplicate(L.id);
      $("#sp-lock", props).onclick = () => { L.locked = !L.locked; render(); propsPanel(); layersList(); commit(); };
      $("#sp-del", props).onclick = () => removeLayer(L.id);
      if ($("#sp-replace", props)) $("#sp-replace", props).onclick = () => replacePhoto(L);
      $$("[data-qr]", props).forEach((b) => (b.onclick = () => { setProp(L, "url", b.dataset.qr); render(); propsPanel(); commit(); }));
      $$("[data-al]", props).forEach((b) => (b.onclick = () => alignOn(L.id, b.dataset.al)));
      $$("[data-ar]", props).forEach((b) => (b.onclick = () => arrange(L.id, b.dataset.ar)));
      wire(L);
    }
    function pagePanel() {
      const p = page(), bg = p.bg || (p.bg = { color: "#ffffff" }), f = F();
      props.innerHTML = `<div class="st-props-h"><b>Page</b><small class="muted">${e(f.label)} · ${f.w}×${f.h}</small></div>
        ${col("bg.color", "Background", bg.color || "#ffffff")}
        ${tog("bg.grad", "Gradient", !!bg.color2)}${bg.color2 ? col("bg.color2", "Second color", bg.color2) + rng("bg.angle", "Direction", 0, 360, 1, bg.angle ?? 180, "°") : ""}
        <button type="button" class="btn btn-sm btn-quiet" id="sp-bgphoto" style="width:100%;margin:6px 0 14px">🖼 Use a photo as the background</button>
        <div class="st-tip"><b>Tips</b><ul><li>Click anything on the page to change it. Double-click text to type.</li><li>Drag corners to resize, the ⟳ handle to rotate. Hold <kbd>Shift</kbd> to resize freely.</li><li>Arrow keys nudge, <kbd>⌘D</kbd> duplicates, <kbd>⌫</kbd> deletes, <kbd>⌘Z</kbd> undoes.</li><li><b>＋ Add a size</b> (top) makes a Story, flyer or banner from the same design.</li></ul></div>`;
      $("#sp-bgphoto", props).onclick = () => pickPhoto((url) => addLayer(I(url, 0, 0, 1, 1, { locked: true, name: "Background photo", tintA: 20 }), "bottom"));
      wire(null);
    }
    // One handler for every control: data-p (inputs), data-s (segments), data-c (swatches)
    function wire(L) {
      const target = (k) => (k.startsWith("bg.") ? [page().bg, k.slice(3)] : [L, k]);
      const apply = (k, v, hard) => {
        const [o, key] = target(k);
        if (k === "bg.grad") { if (v) { o.color2 = "#0d0d0d"; o.angle = 180; } else delete o.color2; render(); propsPanel(); return commit(); }
        if (o === L) setProp(L, key, v); else o[key] = v;
        const show = $(`[data-show="${k}"]`, props); if (show) show.textContent = fmtNum(Number(v)) + (show.dataset.u || "");
        if (k === "font" || k === "weight" || k === "italic") pageReady(page()).then(schedule);
        schedule();
        if (hard) { propsPanel(); commit(); } else commitSoon();
        if (k === "text") layersList();
      };
      $$("[data-p]", props).forEach((inp) => {
        const k = inp.dataset.p, show = $(`[data-show="${k}"]`, props); if (show) show.dataset.u = inp.dataset.u || "";
        const read = () => (inp.type === "checkbox" ? inp.checked : inp.type === "range" ? Number(inp.value) : k === "weight" ? Number(inp.value) : inp.value);
        inp.addEventListener("input", () => { if (inp.type !== "checkbox") apply(k, read(), false); });
        inp.addEventListener("change", () => apply(k, read(), inp.type === "checkbox" || inp.tagName === "SELECT" || inp.type === "color"));
      });
      $$("[data-s]", props).forEach((b) => (b.onclick = () => apply(b.dataset.s, b.dataset.v, true)));
      $$("[data-c]", props).forEach((b) => (b.onclick = () => apply(b.dataset.c, b.dataset.v, true)));
    }
    function replacePhoto(L) { pickPhoto((url) => { setProp(L, "src", url); render(); propsPanel(); commit(); pageReady(page()).then(schedule); }); }

    /* ---------- keyboard ---------- */
    const onKey = (ev) => {
      if (!root.isConnected || !$(".st-ed", root)) return;
      const tag = (ev.target.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag) || ev.target.isContentEditable || document.querySelector(".modal-bg")) return;
      const mod = ev.metaKey || ev.ctrlKey, L = selL();
      if (mod && ev.key.toLowerCase() === "z") { ev.preventDefault(); undo(ev.shiftKey); return; }
      if (mod && ev.key.toLowerCase() === "y") { ev.preventDefault(); undo(true); return; }
      if (!L) return;
      if (mod && ev.key.toLowerCase() === "d") { ev.preventDefault(); duplicate(L.id); return; }
      if (ev.key === "Escape") { select(null); return; }
      if (ev.key === "Enter" && L.t === "text") { ev.preventDefault(); startInline(L); return; }
      if ((ev.key === "Delete" || ev.key === "Backspace") && !L.locked) { ev.preventDefault(); removeLayer(L.id); return; }
      const step = (ev.shiftKey ? 20 : 2), f = F();
      const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
      if (mv && !L.locked) { ev.preventDefault(); L.x += mv[0] / f.w; L.y += mv[1] / f.h; schedule(); commitSoon(); }
    };
    document.addEventListener("keydown", onKey);
    const onResize = () => schedule();
    window.addEventListener("resize", onResize);
    const onFonts = () => schedule();
    document.fonts.addEventListener("loadingdone", onFonts);
    const flush = () => { if (S.saveT || S.commitT) { commit(); save(true); } };
    window.addEventListener("beforeunload", flush);
    const dlm = $("#st-dlm", root);
    const closeMenu = (ev) => { if (!ev.target.closest(".st-dl-wrap")) dlm.hidden = true; };
    document.addEventListener("click", closeMenu);
    cleanup = () => { flush(); document.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); window.removeEventListener("beforeunload", flush); document.fonts.removeEventListener("loadingdone", onFonts); document.removeEventListener("click", closeMenu); };

    /* ---------- top bar ---------- */
    $("#st-name", root).oninput = () => save();
    $("#st-undo", root).onclick = () => undo(false);
    $("#st-redo", root).onclick = () => undo(true);
    $$("[data-z]", root).forEach((b) => (b.onclick = () => { const z = b.dataset.z; S.zoom = z === "fit" ? 1 : Math.max(0.25, Math.min(4, S.zoom * (z === "+" ? 1.25 : 0.8))); render(); }));
    $("#st-dl", root).onclick = (ev) => {
      ev.stopPropagation();
      if (!dlm.hidden) { dlm.hidden = true; return; }
      const f = F(), n = Object.keys(S.d.doc.sizes).length;
      dlm.innerHTML = `<button type="button" data-dl="png">PNG <small>best quality · ${f.w}×${f.h}</small></button><button type="button" data-dl="jpg">JPG <small>smaller file</small></button>
        ${n > 1 ? `<button type="button" data-dl="all">All ${n} sizes <small>one PNG each</small></button>` : ""}
        <button type="button" data-dl="print">${f.print ? "Print / Save as PDF" : "PDF"} <small>${f.print ? "prints at " + e(f.print.replace(/in/g, "″")) : "Print → Save as PDF"}</small></button>
        <button type="button" data-dl="copy">Copy image <small>paste into a post, chat or email</small></button>`;
      dlm.hidden = false;
      $$("[data-dl]", dlm).forEach((b) => (b.onclick = async () => {
        dlm.hidden = true; commit(); const how = b.dataset.dl;
        try {
          if (how === "all") { for (const k of Object.keys(S.d.doc.sizes)) { await downloadSize(S.d, k, "png"); await sleep(400); } return; }
          if (how === "print") return await printSize(S.d, S.d.doc.active);
          if (how === "copy") { const cv = await pageCanvas(page(), S.d.doc.active); const blob = await toBlob(cv); await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); return toast("Copied. Paste it anywhere."); }
          await downloadSize(S.d, S.d.doc.active, how);
        } catch (x) { toast(/tainted|insecure|SecurityError/i.test(String(x && (x.name + x.message))) ? "One photo comes from a site that blocks downloads. Replace it with an uploaded or Google Drive photo." : "Couldn't make the image: " + ((x && x.message) || x)); }
      }));
    };
    $("#st-kit", root).onclick = async () => { commit(); await save(true); addToKit(S.d); };

    /* ---------- go ---------- */
    sizesBar(); tools(); render(); propsPanel(); layersList();
    pageReady(page()).then(schedule);
  }

  /* =====================================================================
   * EXPORTS
   * ===================================================================== */
  const safeName = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 100);
  const fileFor = (d, k, ext) => { const f = fmtOf(k); return safeName(`YBL - ${d.name || "Design"} - ${f.label} ${f.w}x${f.h}`) + "." + ext; };
  function saveBlob(blob, name) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.parentNode && a.parentNode.removeChild(a); }, 2000);
  }
  async function downloadSize(d, k, how) {
    const cv = await pageCanvas(d.doc.sizes[k], k);
    const blob = await toBlob(cv, how === "jpg" ? "image/jpeg" : "image/png", 0.92);
    if (!blob) throw new Error("SecurityError");
    saveBlob(blob, fileFor(d, k, how === "jpg" ? "jpg" : "png"));
  }
  async function printSize(d, k) {
    const f = fmtOf(k), cv = await pageCanvas(d.doc.sizes[k], k), url = cv.toDataURL("image/jpeg", 0.95);
    const size = f.print || `${f.w}px ${f.h}px`;
    const ifr = document.createElement("iframe"); ifr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(ifr);
    const name = fileFor(d, k, "pdf").replace(/\.pdf$/, "");
    const doc = ifr.contentDocument; doc.open();
    doc.write(`<!doctype html><html><head><title>${e(name)}</title><style>@page{size:${size};margin:0}html,body{margin:0;padding:0}img{display:block;width:100%;height:auto}</style></head><body><img src="${url}"></body></html>`);
    doc.close();
    const im = doc.querySelector("img"); await (im.decode ? im.decode().catch(() => {}) : sleep(300));
    const old = document.title; document.title = name;
    ifr.contentWindow.focus(); ifr.contentWindow.print();
    setTimeout(() => { document.title = old; ifr.parentNode && ifr.parentNode.removeChild(ifr); }, 2000);
  }
  function armDelete(btn, run) {
    let armed = false, t = null; const label = btn.textContent;
    btn.onclick = () => {
      if (armed) { clearTimeout(t); btn.disabled = true; run(); return; }
      armed = true; btn.classList.add("arm"); btn.textContent = "Click again to delete";
      t = setTimeout(() => { armed = false; btn.classList.remove("arm"); btn.textContent = label; }, 4000);
    };
  }

  /* =====================================================================
   * PHOTO PICKER: YBL photos · Google Drive · Upload · Link
   * ===================================================================== */
  const LIB = [
    ...["grad-sky", "grad-kente", "grad-mentor-cap", "grad-mentor-hug", "grad-selfie", "grad-dance", "team-trophy", "mural"].map((n) => ST + n + ".jpg"),
    ...["eid-2026-champions", "eid-2026-crowd", "eid-2026-medals", "eid-2026-blue-team", "eid-2026-red-team", "youth-group", "ybl-group-shirts", "ybl-group-tees", "league-2023-team", "league-2023-team-2", "league-2023-purple", "hamadi-graduation", "college-tour", "carlow-visit", "leadership-event", "workshop", "workshop-session", "community-day", "community-meal", "community-cookout", "community-art", "basketball-league", "share-the-love"].map((n) => PH + n + ".jpg"),
    LOGO,
  ];
  const DRIVE_DEFAULT = [{ name: "YBL Media", id: "1KuZ1ylTJ5K7KEALAGxVUbm4OlsHCtRtv" }, { name: "Giving Tuesday", id: "1cumSVquje0bObAtQ19EaT0B2bSIw19Fy" }];
  const RECENT = "ybl-studio-recent";
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT)) || []; } catch (x) { return []; } };
  const remember = (u) => { try { localStorage.setItem(RECENT, JSON.stringify([u, ...recent().filter((x) => x !== u)].slice(0, 24))); } catch (x) { /* ignore */ } };
  const driveId = (s) => { s = String(s || "").trim(); const m = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{10,})/.exec(s) || /^([A-Za-z0-9_-]{20,})$/.exec(s); return m ? m[1] : ""; };
  let pickerTab = "ybl";

  async function resizeToBlob(file, max = 2400) {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("This browser can't open that file. iPhone HEIC photos: put them in Google Drive and pick them from the Drive tab.")); i.src = URL.createObjectURL(file); });
    const s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas");
    cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s);
    cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
    const png = /png|gif|webp/.test(file.type);
    return await new Promise((r) => cv.toBlob(r, png ? "image/png" : "image/jpeg", 0.88));
  }

  function pickPhoto(cb) {
    const m = window.openModal("Choose a photo", `<div class="mk-m st-pick">
      <div class="seg-tabs" id="pk-tabs"><a href="#" data-k="ybl">YBL photos</a><a href="#" data-k="drive">Google Drive</a><a href="#" data-k="upload">Upload</a><a href="#" data-k="link">Paste a link</a></div>
      <div id="pk-body"></div></div>`, { wide: true });
    const el = m.el, body = $("#pk-body", el);
    const done = (url) => { remember(url); m.close(); cb(url); };
    const grid = (urls) => `<div class="st-pgrid">${urls.map((u) => `<button type="button" class="st-pimg" data-u="${e(u)}"><img src="${e(u)}" alt="" loading="lazy"></button>`).join("")}</div>`;
    const show = (k) => {
      pickerTab = k;
      $$("#pk-tabs a", el).forEach((a) => a.classList.toggle("on", a.dataset.k === k));
      if (k === "ybl") {
        const r = recent();
        body.innerHTML = `${r.length ? `<h4 class="ws-group">Recently used</h4>${grid(r)}` : ""}<h4 class="ws-group">YBL photos</h4>${grid(LIB)}`;
        $$("[data-u]", body).forEach((b) => (b.onclick = () => done(b.dataset.u)));
      } else if (k === "upload") {
        body.innerHTML = `<label class="dropzone st-drop" id="pk-drop"><input type="file" accept="image/*" multiple hidden id="pk-file"><b>Drop photos here</b> or click to choose<br><small class="muted">JPG or PNG. Big photos are resized to 2400px so they stay sharp but load fast.</small></label><div id="pk-up"></div>`;
        const go = async (files) => {
          const list = [...files].filter((f) => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name)); if (!list.length) return;
          const out = $("#pk-up", body); out.innerHTML = `<p class="muted">Uploading ${list.length}…</p>`;
          const urls = [];
          for (const f of list) { try { const blob = await resizeToBlob(f); urls.push(await api.upload(blob, f.name.replace(/\.\w+$/, "") + (blob.type === "image/png" ? ".png" : ".jpg"))); } catch (x) { toast(x.message); } }
          urls.forEach(remember);
          if (urls.length === 1) return done(urls[0]);
          out.innerHTML = `<p class="muted">Uploaded. Pick one to use now; the rest are under YBL photos → Recently used.</p>${grid(urls)}`;
          $$("[data-u]", out).forEach((b) => (b.onclick = () => done(b.dataset.u)));
        };
        $("#pk-file", body).onchange = (ev) => go(ev.target.files);
        const z = $("#pk-drop", body);
        z.addEventListener("dragover", (ev) => { ev.preventDefault(); z.classList.add("over"); });
        z.addEventListener("dragleave", () => z.classList.remove("over"));
        z.addEventListener("drop", (ev) => { ev.preventDefault(); z.classList.remove("over"); go(ev.dataTransfer.files); });
      } else if (k === "link") {
        body.innerHTML = `<p class="muted">Paste a photo link (Supabase, ybleaders.org or any site that allows it). For Google Drive, use the Drive tab.</p><div class="st-linkrow"><input class="input" id="pk-url" placeholder="https://…/photo.jpg"><button class="btn btn-red" id="pk-use">Use photo</button></div>`;
        $("#pk-use", body).onclick = async () => {
          const u = $("#pk-url", body).value.trim(); if (!/^https?:\/\//.test(u)) return toast("Paste a full link that starts with https://");
          if (driveId(u) || /drive\.google\.com/.test(u)) { show("drive"); return toast("That's a Google Drive link: browse it here."); }
          await imgReady(u); const rec = imgs.get(u);
          if (rec && rec.err) return toast("That photo didn't load (the site may block it). Download it and use Upload instead.");
          done(u);
        };
      } else driveTab(body, done);
    };
    $$("#pk-tabs a", el).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); show(a.dataset.k); }));
    show(pickerTab);
  }

  async function driveTab(body, done) {
    let set = {};
    try { set = await api.settings(); } catch (x) { /* defaults */ }
    const folders = (set.drive_folders && set.drive_folders.length ? set.drive_folders : DRIVE_DEFAULT);
    const stack = [];
    body.innerHTML = `<div class="st-drive-top"><div class="st-chips" id="dv-roots">${folders.map((f, i) => `<button type="button" class="ws-chip" data-root="${i}">📁 ${e(f.name)}</button>`).join("")}</div>
      <div class="st-linkrow"><input class="input" id="dv-add" placeholder="Paste a Google Drive folder link to add it"><button class="btn btn-sm btn-quiet" id="dv-addb">Add folder</button></div></div>
      <div class="st-crumbs" id="dv-crumbs"></div><div id="dv-list"><p class="muted">Pick a folder above. Folders must be shared as <b>Anyone with the link</b>.</p></div>`;
    const list = $("#dv-list", body);
    const open = async (id, name, root) => {
      if (root) stack.length = 0;
      stack.push({ id, name });
      $("#dv-crumbs", body).innerHTML = stack.map((s, i) => `<button type="button" data-cr="${i}">${e(s.name)}</button>`).join(" › ") + ` <a class="muted" href="https://drive.google.com/drive/folders/${e(id)}" target="_blank" rel="noopener">Open in Drive ↗</a>`;
      $$("[data-cr]", body).forEach((b) => (b.onclick = () => { const i = Number(b.dataset.cr), s = stack[i]; stack.length = i; open(s.id, s.name); }));
      list.innerHTML = `<p class="muted">Opening ${e(name)}…</p>`;
      let res;
      try { res = await api.drive("list", id); } catch (x) { list.innerHTML = `<div class="mk-warn">${e(x.message === "NOT_READY" ? "Run the Social & print database step and deploy the drive function first." : x.message)}</div>`; return; }
      if (stack[stack.length - 1].id !== id) return;
      const items = res.items || [];
      const fol = items.filter((x) => x.kind === "folder"), pics = items.filter((x) => x.kind === "photo"), cuts = items.filter((x) => x.kind === "shortcut");
      list.innerHTML = `${fol.length ? `<div class="st-dfolders">${fol.map((f) => `<button type="button" class="st-dfolder" data-f="${e(f.id)}" data-n="${e(f.name)}">📁 ${e(f.name)}</button>`).join("")}</div>` : ""}
        ${pics.length ? `<div class="st-pgrid">${pics.map((p) => `<button type="button" class="st-pimg" data-d="${e(p.id)}" title="${e(p.name)}"><img src="https://drive.google.com/thumbnail?id=${e(p.id)}&sz=w400" alt="${e(p.name)}" loading="lazy" referrerpolicy="no-referrer"><small>${e(p.name)}</small></button>`).join("")}</div>` : !fol.length ? '<p class="muted">No photos in this folder.</p>' : ""}
        ${cuts.length ? `<p class="muted" style="font-size:.8rem">${cuts.length} shortcut${cuts.length > 1 ? "s" : ""} hidden (${e(cuts.slice(0, 3).map((c) => c.name).join(", "))}${cuts.length > 3 ? "…" : ""}). Open the folder where the original photos live.</p>` : ""}`;
      $$("[data-f]", list).forEach((b) => (b.onclick = () => open(b.dataset.f, b.dataset.n)));
      $$("[data-d]", list).forEach((b) => (b.onclick = async () => {
        if (b.classList.contains("busy")) return;
        b.classList.add("busy"); const sm = b.querySelector("small"), was = sm.textContent; sm.textContent = "Copying from Drive…";
        try { const r = await api.drive("import", b.dataset.d); done(r.url); } catch (x) { b.classList.remove("busy"); sm.textContent = was; toast(x.message); }
      }));
    };
    $$("[data-root]", body).forEach((b) => (b.onclick = () => { $$("[data-root]", body).forEach((x) => x.classList.toggle("on", x === b)); const f = folders[Number(b.dataset.root)]; open(f.id, f.name, true); }));
    $("#dv-addb", body).onclick = async () => {
      const id = driveId($("#dv-add", body).value);
      if (!id) return toast("Paste a folder link like drive.google.com/drive/folders/…");
      try {
        const res = await api.drive("list", id);
        const name = (res.title || "Drive folder").replace(/ - Google Drive$/, "");
        const next = [...folders.filter((f) => f.id !== id), { name, id }];
        await api.saveSettings({ ...set, drive_folders: next });
        toast(`Added “${name}” for the whole team.`); driveTab(body, done);
      } catch (x) { toast(x.message); }
    };
    if (folders[0]) { const b = $('[data-root="0"]', body); if (b) b.click(); }
  }

  /* =====================================================================
   * SHARE KITS: one message, every image and caption in one place
   * ===================================================================== */
  const PLATFORMS = [["instagram", "Instagram", 2200], ["facebook", "Facebook", 63206], ["linkedin", "LinkedIn", 3000], ["x", "X", 280], ["tiktok", "TikTok", 2200]];
  const kitLink = (k) => `${YBL.CLOUD ? SITE : location.origin}/kit?t=${k.token}`;
  function composed(D, p) {
    let c = String(((D.captions || {})[p] || "").trim() || D.caption || "").trim();
    if (D.link) c += (p === "instagram" || p === "tiktok") ? (c ? "\n\n" : "") + "🔗 Link in bio" : (c ? "\n\n" : "") + D.link;
    if (D.hashtags) c += (c ? "\n\n" : "") + D.hashtags.trim();
    return c;
  }
  window.YBLKitCaption = composed;
  const blankKit = (name) => ({ id: uid("k"), name: name || "New share kit", shared: false, data: { intro: "", designs: [], items: [], caption: "", captions: {}, hashtags: "#YBL #YoungBornLeaders #Pittsburgh", link: SITE } });

  async function addToKit(d) {
    let kits = [];
    try { kits = await api.kits(); } catch (x) { return toast(x.message === "NOT_READY" ? "Run the Social & print database step first." : x.message); }
    const m = window.openModal("Add to a share kit", `<div class="mk-m"><p class="muted" style="margin-top:0">A share kit holds the images and the caption for one message, with a link you can send to volunteers, partners and families.</p>
      ${kits.length ? `<div class="st-kitpick">${kits.map((k) => `<button type="button" class="st-kitrow" data-k="${e(k.id)}"><b>${e(k.name)}</b><small>${((k.data || {}).designs || []).length} design${((k.data || {}).designs || []).length === 1 ? "" : "s"}${(k.data || {}).designs && k.data.designs.includes(d.id) ? " · already has this one" : ""}</small></button>`).join("")}</div>` : ""}
      <div class="st-linkrow" style="margin-top:12px"><input class="input" id="nk-name" value="${e(d.name || "")}" placeholder="New kit name"><button class="btn btn-red" id="nk-go">＋ New kit</button></div></div>`);
    const add = async (k) => {
      k.data = { ...blankKit().data, ...(k.data || {}) };
      if (!k.data.designs.includes(d.id)) k.data.designs.push(d.id);
      try { await api.saveKit(k); m.close(); location.hash = "#marketing/kit/" + k.id; } catch (x) { toast(x.message); }
    };
    $$("[data-k]", m.el).forEach((b) => (b.onclick = () => add(kits.find((k) => k.id === b.dataset.k))));
    $("#nk-go", m.el).onclick = () => add(blankKit($("#nk-name", m.el).value.trim() || d.name));
  }

  async function kitsTab(box) {
    let kits, designs;
    try { [kits, designs] = await Promise.all([api.kits(), api.designs()]); } catch (x) { return fail(box, x); }
    const thumb = (k) => { const D = k.data || {}; const it = (D.items || [])[0]; if (it) return it.url; const d = designs.find((x) => (D.designs || []).includes(x.id)); return d && d.thumb; };
    box.innerHTML = `<div class="st-quick"><div class="st-quick-t"><b>Share kits</b><p class="muted">One message, ready for everyone: the images in every size plus the caption for each platform. Turn on the link and send it to volunteers, partners and families so everyone posts the same thing.</p></div>
      <button class="btn btn-red" id="kt-new">＋ New share kit</button></div>
      ${kits.length ? `<div class="st-grid">${kits.map((k) => { const D = k.data || {}, t = thumb(k); return `<a class="st-card" href="#marketing/kit/${e(k.id)}"><span class="st-card-img">${t ? `<img src="${e(t)}" alt="">` : "<span>📣</span>"}</span>
        <span class="st-card-body"><b>${e(k.name)}</b><small>${(D.items || []).length} image${(D.items || []).length === 1 ? "" : "s"} · ${(D.designs || []).length} design${(D.designs || []).length === 1 ? "" : "s"}</small><small>${k.shared ? '<span class="mk-flag add">Link on</span>' : '<span class="muted">Private</span>'} · <span class="muted">${e(ago(k.updated_at))}</span></small></span></a>`; }).join("")}</div>`
        : `<div class="mk-empty"><p>No kits yet. Make a design, then press <b>📣 Add to share kit</b>, or start an empty kit.</p></div>`}`;
    $("#kt-new", box).onclick = async () => { const k = blankKit(); try { await api.saveKit(k); location.hash = "#marketing/kit/" + k.id; } catch (x) { toast(x.message === "NOT_READY" ? "Run the Social & print database step first." : x.message); } };
  }

  async function kitEditor(id) {
    const root = view();
    root.innerHTML = `<div class="panel empty">Loading the kit…</div>`;
    let K, designs;
    try { [K, designs] = await Promise.all([api.kit(id), api.designs()]); } catch (x) { return fail(root, x); }
    if (!K) { root.innerHTML = `<div class="panel empty"><h3>That kit was deleted</h3><p><a href="#marketing?tab=kits">Back to share kits</a></p></div>`; return; }
    const D = K.data = { ...blankKit().data, ...(K.data || {}) };
    D.captions = D.captions || {};
    let plat = "instagram", saveT = 0;
    const save = () => { clearTimeout(saveT); $("#k-saved", root).textContent = "Saving…"; saveT = setTimeout(async () => { try { const row = await api.saveKit(K); if (row && row.token) K.token = row.token; $("#k-saved", root).textContent = "Saved"; } catch (x) { $("#k-saved", root).textContent = "Not saved"; toast(x.message); } }, 700); };
    const inKit = () => D.designs.map((did) => designs.find((x) => x.id === did)).filter(Boolean);
    const stale = () => inKit().some((d) => !D.built || !D.built[d.id] || D.built[d.id] < d.updated_at) || inKit().length !== Object.keys(D.built || {}).length;

    root.innerHTML = `<div class="kit-ed" data-no-live>
      <div class="st-bar"><a class="btn btn-sm btn-quiet" href="#marketing?tab=kits">← Share kits</a><input class="st-name" id="k-name" value="${e(K.name)}" aria-label="Kit name"><span class="st-saved" id="k-saved">Saved</span>
        <div class="st-bar-r"><button class="btn btn-sm btn-quiet" id="k-email">✉ Use in an email</button><button class="btn btn-sm btn-quiet st-del" id="k-del">Delete kit</button></div></div>
      <div class="kit-cols"><div class="kit-main">
        <section class="kit-sec"><h4><span>1</span> The message</h4><p class="muted">Tell people what this is for. It shows at the top of the share page.</p>
          <textarea class="input" id="k-intro" rows="3" placeholder="e.g. Giving Tuesday is Dec 1! Please post one of these and share our link. Every share helps.">${e(D.intro || "")}</textarea></section>
        <section class="kit-sec"><h4><span>2</span> Images</h4><div id="k-designs"></div></section>
        <section class="kit-sec"><h4><span>3</span> Caption</h4>
          <textarea class="input" id="k-cap" rows="5" placeholder="Write the post once. Add emojis, @mentions, whatever you'd post.">${e(D.caption || "")}</textarea>
          <div class="st-row2"><label class="st-f"><span>Hashtags</span><input class="input" id="k-tags" value="${e(D.hashtags || "")}"></label><label class="st-f"><span>Link</span><input class="input" id="k-link" value="${e(D.link || "")}" placeholder="https://ybleaders.org/donate"></label></div>
          <div class="kit-plats"><div class="seg-tabs" id="k-plat">${PLATFORMS.map(([k, l]) => `<a href="#" data-p="${k}">${l}</a>`).join("")}</div><div id="k-platbox"></div></div></section>
      </div>
      <aside class="kit-side">
        <section class="kit-sec"><h4><span>4</span> Share it</h4><div id="k-share"></div></section>
        <section class="kit-sec kit-mock"><h4>Preview</h4><div id="k-mock"></div></section>
      </aside></div></div>`;
    const drawDesigns = () => {
      const box = $("#k-designs", root), list = inKit(), items = D.items || [];
      box.innerHTML = `${list.length ? `<div class="kit-dgrid">${list.map((d) => `<div class="kit-d"><a href="#marketing/design/${e(d.id)}" title="Edit design">${d.thumb ? `<img src="${e(d.thumb)}" alt="">` : "🎨"}</a><b>${e(d.name)}</b><small>${Object.keys((d.doc || {}).sizes || {}).map((k) => e(fmtOf(k).label)).join(" · ")}</small><button type="button" class="kit-x" data-rm="${e(d.id)}" title="Remove from kit">×</button></div>`).join("")}</div>` : '<p class="muted">No designs yet.</p>'}
        <div class="kit-acts"><button type="button" class="btn btn-sm btn-quiet" id="k-add">＋ Add designs</button><a class="btn btn-sm btn-quiet" href="#marketing?tab=designs">Make a new design</a>
        ${list.length ? `<button type="button" class="btn btn-sm ${stale() ? "btn-red" : "btn-quiet"}" id="k-build">${items.length ? (stale() ? "⟳ Update share images" : "⟳ Rebuild images") : "✓ Make share images"}</button>` : ""}</div>
        ${list.length && stale() && items.length ? '<div class="mk-warn">A design changed since the images were made. Press <b>Update share images</b> so the link shows the latest version.</div>' : ""}
        ${items.length ? `<h5 class="kit-h5">Ready to share · ${items.length} image${items.length === 1 ? "" : "s"}</h5><div class="kit-items">${items.map((it) => `<a class="kit-item" href="${e(it.url)}" target="_blank" rel="noopener" title="${e(it.label)}"><img src="${e(it.url)}" alt="" loading="lazy"><small>${e(fmtOf(it.fmt).label)}</small></a>`).join("")}</div>` : list.length ? '<p class="muted" style="margin-top:8px">Press <b>Make share images</b> to turn every size of these designs into images people can download.</p>' : ""}`;
      $$("[data-rm]", box).forEach((b) => (b.onclick = () => { D.designs = D.designs.filter((x) => x !== b.dataset.rm); D.items = (D.items || []).filter((it) => it.design !== b.dataset.rm); if (D.built) delete D.built[b.dataset.rm]; save(); drawDesigns(); drawMock(); }));
      $("#k-add", box).onclick = () => {
        const m = window.openModal("Add designs", `<div class="mk-m">${designs.length ? `<div class="st-grid sm">${designs.map((d) => `<label class="st-card pick"><input type="checkbox" value="${e(d.id)}" ${D.designs.includes(d.id) ? "checked" : ""}><span class="st-card-img">${d.thumb ? `<img src="${e(d.thumb)}" alt="">` : "🎨"}</span><span class="st-card-body"><b>${e(d.name)}</b></span></label>`).join("")}</div><div class="mk-rv-foot"><button class="btn btn-red" id="ad-ok">Add to kit</button></div>` : '<p class="muted">No designs yet. Make one in Designs first.</p>'}</div>`, { wide: true });
        const okb = $("#ad-ok", m.el);
        if (okb) okb.onclick = () => { D.designs = $$("input:checked", m.el).map((i) => i.value); m.close(); save(); drawDesigns(); };
      };
      const bb = $("#k-build", box); if (bb) bb.onclick = () => build(bb);
    };
    async function build(btn) {
      const list = inKit(); if (!list.length) return;
      btn.disabled = true;
      const jobs = []; list.forEach((d) => Object.keys(d.doc.sizes).forEach((k) => jobs.push([d, k])));
      const items = [];
      try {
        for (let i = 0; i < jobs.length; i++) {
          const [d, k] = jobs[i], f = fmtOf(k);
          btn.textContent = `Making ${i + 1} of ${jobs.length}…`;
          const full = await api.design(d.id);
          const cv = await pageCanvas(full.doc.sizes[k], k);
          const big = f.w * f.h > 2.2e6, blob = await toBlob(cv, big ? "image/jpeg" : "image/png", 0.9);
          if (!blob) throw new Error("SecurityError");
          const url = await api.upload(blob, `${safeName(d.name)}-${k}.${big ? "jpg" : "png"}`);
          items.push({ design: d.id, fmt: k, label: `${d.name} · ${f.label}`, size: f.label, url, w: f.w, h: f.h });
        }
        D.items = items; D.built = Object.fromEntries(list.map((d) => [d.id, nowISO()]));
        save(); toast(`${items.length} image${items.length === 1 ? "" : "s"} ready.`);
      } catch (x) { toast(/Security|tainted/i.test(String(x && x.message)) ? "One photo comes from a site that blocks downloads. Replace it in the design." : "Couldn't make the images: " + (x.message || x)); }
      drawDesigns(); drawShare(); drawMock();
    }
    const drawPlat = () => {
      $$("#k-plat a", root).forEach((a) => a.classList.toggle("on", a.dataset.p === plat));
      const [, label, lim] = PLATFORMS.find((p) => p[0] === plat);
      const full = composed(D, plat), n = [...full].length;
      $("#k-platbox", root).innerHTML = `<label class="st-f"><span>${label} version <small class="muted">optional: leave empty to use the caption above</small></span><textarea class="input" id="k-pcap" rows="3" placeholder="Same as the main caption">${e(D.captions[plat] || "")}</textarea></label>
        <div class="kit-final"><div class="kit-final-h"><b>What gets posted on ${label}</b><span class="${n > lim ? "over" : "muted"}">${n.toLocaleString()} / ${lim.toLocaleString()}</span></div><pre>${e(full) || '<span class="muted">Write a caption above.</span>'}</pre><button type="button" class="btn btn-sm btn-quiet" id="k-copy">Copy for ${label}</button></div>`;
      $("#k-pcap", root).oninput = (ev) => { D.captions[plat] = ev.target.value; save(); refreshFinal(); };
      $("#k-copy", root).onclick = () => navigator.clipboard.writeText(composed(D, plat)).then(() => toast("Caption copied"));
    };
    const refreshFinal = () => { const [, , lim] = PLATFORMS.find((p) => p[0] === plat); const full = composed(D, plat), pre = $(".kit-final pre", root), cnt = $(".kit-final-h span", root); if (pre) pre.textContent = full; if (cnt) { cnt.textContent = `${[...full].length.toLocaleString()} / ${lim.toLocaleString()}`; cnt.className = [...full].length > lim ? "over" : "muted"; } drawMock(); };
    const drawShare = () => {
      const box = $("#k-share", root), link = K.token ? kitLink(K) : "";
      const msg = `Hey! Can you help spread the word about ${K.name}? The images and the caption are all here, ready to post: ${link}`;
      box.innerHTML = `<label class="st-switch"><input type="checkbox" id="k-on" ${K.shared ? "checked" : ""}><span></span><b>${K.shared ? "Anyone with the link can view &amp; download" : "Private: only the YBL team sees it"}</b></label>
        ${K.shared && link ? `<div class="st-linkrow"><input class="input" readonly value="${e(link)}" id="k-link2"><button class="btn btn-sm btn-red" id="k-cl">Copy link</button></div>
          <div class="kit-acts"><a class="btn btn-sm btn-quiet" href="${e(link)}" target="_blank" rel="noopener">Open share page ↗</a><button type="button" class="btn btn-sm btn-quiet" id="k-msg">Copy a message to send</button></div>
          ${!(D.items || []).length ? '<div class="mk-warn">Make the share images first (step 2) so people have something to download.</div>' : ""}
          <p class="muted" style="font-size:.82rem">Text or email it to volunteers, partners, families and the team. They can download every image and copy the caption on their phone. Turn it off anytime.</p>` : '<p class="muted" style="font-size:.85rem">Turn the link on to share this kit outside the console. Nothing personal is on the page: just the images, caption and link.</p>'}`;
      $("#k-on", box).onchange = (ev) => { K.shared = ev.target.checked; save(); setTimeout(drawShare, 800); };
      if ($("#k-cl", box)) $("#k-cl", box).onclick = () => navigator.clipboard.writeText(link).then(() => toast("Link copied"));
      if ($("#k-msg", box)) $("#k-msg", box).onclick = () => navigator.clipboard.writeText(msg).then(() => toast("Message copied: paste it in a text or email"));
    };
    const drawMock = () => {
      const it = (D.items || []).find((x) => /ig-|square|portrait/.test(x.fmt)) || (D.items || [])[0];
      const d0 = inKit()[0];
      const pic = it ? it.url : d0 && d0.thumb;
      const cap = composed(D, "instagram");
      $("#k-mock", root).innerHTML = `<div class="kit-ig"><div class="kit-ig-h"><img src="${LOGO}" alt=""><b>yb.leaders</b></div>${pic ? `<img class="kit-ig-img" src="${e(pic)}" alt="">` : '<div class="kit-ig-img empty">Your image</div>'}<div class="kit-ig-b">♡ 💬 ➤</div><p><b>yb.leaders</b> ${e(cap.slice(0, 220))}${cap.length > 220 ? "… <span class='muted'>more</span>" : ""}</p></div>`;
    };
    $("#k-name", root).oninput = (ev) => { K.name = ev.target.value.trim() || "Share kit"; save(); };
    $("#k-intro", root).oninput = (ev) => { D.intro = ev.target.value; save(); };
    $("#k-cap", root).oninput = (ev) => { D.caption = ev.target.value; save(); refreshFinal(); };
    $("#k-tags", root).oninput = (ev) => { D.hashtags = ev.target.value; save(); refreshFinal(); };
    $("#k-link", root).oninput = (ev) => { D.link = ev.target.value.trim(); save(); refreshFinal(); };
    $$("#k-plat a", root).forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); plat = a.dataset.p; drawPlat(); }));
    armDelete($("#k-del", root), async () => { try { await api.removeKit(K.id); location.hash = "#marketing?tab=kits"; } catch (x) { toast(x.message); } });
    $("#k-email", root).onclick = () => {
      const items = D.items || [];
      const hero = (items.find((x) => x.fmt === "email-header") || items.find((x) => /fb-post|x-post|web-banner|fb-event|yt-thumb/.test(x.fmt)) || items[0] || {}).url || "";
      if (!window.YBLMarketing || !YBLMarketing.fromKit) return toast("Email campaigns aren't loaded.");
      YBLMarketing.fromKit({ name: K.name, hero, body: D.caption || D.intro || "", link: D.link });
    };
    drawDesigns(); drawPlat(); drawShare(); drawMock();
  }

  window.YBLStudio = { designsTab, kitsTab, editor, kitEditor, FORMATS, TEMPLATES, pageCanvas, composed };
})();
