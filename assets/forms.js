/* Young Born Leaders — form renderer shared by the admin console and the public website.
 * Builds inputs from a collection's field list (see assets/collections.js), reads them back and validates them. */
(function () {
  const e = (s) => YBL.esc(s);
  const WIDE = ["textarea", "multi", "photo", "file"];
  // Attachments ("file" type): value = [{ path, name, size, type }] (private staff storage) or [{ url, name }] (links)
  const fmtSize = (n) => (!n ? "" : n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1024 / 1024).toFixed(1) + " MB");
  function fileIcon(x) {
    if (x.url) return "🔗";
    const n = String(x.name || "").toLowerCase(), t = String(x.type || "");
    if (t.startsWith("image/") || /\.(jpe?g|png|gif|webp|heic)$/.test(n)) return "🖼️";
    if (t.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/.test(n)) return "🎬";
    if (/\.pdf$/.test(n)) return "📕";
    if (/\.(docx?|pages|rtf|txt)$/.test(n)) return "📘";
    if (/\.(xlsx?|csv|numbers)$/.test(n)) return "📗";
    if (/\.(pptx?|key)$/.test(n)) return "📙";
    if (/\.(zip|rar|7z)$/.test(n)) return "🗜️";
    return "📄";
  }
  const linkName = (u) => { try { const x = new URL(u); return x.hostname.replace(/^www\./, "") + (x.pathname.length > 1 ? x.pathname.slice(0, 24) + (x.pathname.length > 24 ? "…" : "") : ""); } catch (z) { return u; } };
  function fileChip(x, rm = "") {
    const open = x.path || x.url;
    return `<span class="fchip ${x.pending ? "pending" : ""}"><i>${fileIcon(x)}</i><span class="fchip-t">${open ? `<a href="${e(x.url || "#")}" data-open-file="${e(x.path || "")}" ${x.url ? 'target="_blank" rel="noopener"' : ""}>${e(x.name || "File")}</a>` : `<b>${e(x.name || "File")}</b>`}<small>${x.pending ? "Uploads when you save" : x.url ? "Link" : fmtSize(x.size)}</small></span>${rm ? `<button type="button" ${rm} aria-label="Remove">×</button>` : ""}</span>`;
  }
  const fileList = (v) => `<div class="fchips">${(v || []).map((x) => fileChip(x)).join("")}</div>`;
  // Photo attachments: value = [{ path, name }] (private storage path, or inline data in the preview build).
  // Picked-but-not-yet-uploaded files live on the drop zone element until uploadPending() runs on submit.
  const photoMax = (f) => f.max || 3;

  function control(f, v, name) {
    const req = f.req ? "required" : "";
    const opts = f.options || [];
    switch (f.type) {
      case "textarea": return `<textarea class="input" name="${name}" rows="4" ${req}>${e(v || "")}</textarea>`;
      case "select": return `<select class="input" name="${name}" ${req}><option value="">Select…</option>${opts.map((o) => `<option ${o === v ? "selected" : ""}>${e(o)}</option>`).join("")}${v && !opts.includes(v) ? `<option selected>${e(v)}</option>` : ""}</select>`;
      case "multi": return `<div class="mchips">${opts.map((o) => `<label class="mchip"><input type="checkbox" name="${name}" value="${e(o)}" ${(v || []).includes(o) ? "checked" : ""}><span>${e(o)}</span></label>`).join("")}</div>`;
      case "photo": {
        const have = Array.isArray(v) ? v : [];
        return `<div class="pdrop" data-photo="${name}" data-max="${photoMax(f)}">
          <input type="hidden" name="${name}" value="${e(JSON.stringify(have))}">
          <label class="pdrop-zone"><input type="file" accept="image/*" multiple class="sr-only" data-photo-in><span class="pdrop-ico">📷</span><b>Drop photos here or tap to choose</b><small>Up to ${photoMax(f)} · JPG or PNG</small></label>
          <div class="pdrop-list">${have.map((x, i) => `<span class="pdrop-item" data-have="${i}"><img data-sub-src="${e(x.path)}" alt=""><button type="button" data-rm-have="${i}" aria-label="Remove photo">×</button></span>`).join("")}</div>
        </div>`;
      }
      case "person": {
        const team = YBL.team ? YBL.team() : [];
        const dup = (n) => team.filter((t) => t.name === n).length > 1;
        return `<select class="input" name="${name}" ${req}><option value="">${f.k === "assignee" ? "Choose a teammate…" : "Select…"}</option>${team.map((t) => `<option value="${e(t.email)}" ${t.email === v ? "selected" : ""}>${e(t.name)}${dup(t.name) ? ` · ${e(t.email)}` : t.title ? ` · ${e(t.title)}` : ""}</option>`).join("")}${v && !team.some((t) => t.email === v) ? `<option value="${e(v)}" selected>${e(v)}</option>` : ""}</select>`;
      }
      case "file": {
        const have = Array.isArray(v) ? v : [];
        return `<div class="fdrop" data-filebox="${name}" data-max="${f.max || 10}">
          <input type="hidden" name="${name}" value="${e(JSON.stringify(have))}">
          <label class="fdrop-zone"><input type="file" multiple class="sr-only" data-file-in><span class="fdrop-ico">📎</span><span><b>Drop files here or click to attach</b><small>PDFs, docs, spreadsheets, photos, anything · up to 25 MB each</small></span></label>
          <div class="fdrop-link"><input class="input" type="url" placeholder="Or paste a link (Google Doc, Drive, website)…" data-link-in><button type="button" class="btn btn-sm btn-quiet" data-link-add>Add link</button></div>
          <div class="fdrop-list fchips"></div>
        </div>`;
      }
      case "checkbox": return `<label class="mchip one"><input type="checkbox" name="${name}" ${v ? "checked" : ""}><span>Yes</span></label>`;
      case "money": return `<div class="money-in"><span>$</span><input class="input" name="${name}" type="number" step="0.01" min="0" inputmode="decimal" value="${v === 0 || v ? e(v) : ""}" ${req}></div>`;
      case "number": return `<input class="input" name="${name}" type="number" inputmode="numeric" value="${v === 0 || v ? e(v) : ""}" ${req}>`;
      case "date": return `<input class="input" name="${name}" type="date" value="${e(v || "")}" ${req}>`;
      case "email": return `<input class="input" name="${name}" type="email" autocomplete="email" value="${e(v || "")}" ${req}>`;
      case "url": return `<input class="input" name="${name}" type="url" placeholder="https://" value="${e(v || "")}" ${req}>`;
      case "phone": return `<input class="input" name="${name}" type="tel" autocomplete="tel" data-phone value="${e(v || "")}" ${req}>`;
      default: return `<input class="input" name="${name}" value="${e(v || "")}" ${req}>`;
    }
  }
  const errText = (f) => ({ email: "Enter a valid email address", phone: "Enter a 10-digit phone number", url: "Enter a full link starting with https://", multi: "Choose at least one" }[f.type] || "This field is required");

  // One field. Multi-choice and checkbox use a <div> so clicking the title doesn't toggle the first option.
  function field(f, v, { prefix = "" } = {}) {
    const tag = ["multi", "checkbox", "photo", "file"].includes(f.type) ? "div" : "label";
    return `${f.section ? `<div class="fsec span2">${e(f.section)}</div>` : ""}<${tag} class="field${WIDE.includes(f.type) ? " span2" : ""}" data-k="${e(f.k)}"><span>${e(f.label)}${f.req ? " <em>*</em>" : ""}</span>${control(f, v, prefix + f.k)}${f.help ? `<small class="hint">${e(f.help)}</small>` : ""}<div class="err">${errText(f)}</div></${tag}>`;
  }
  const fields = (list, data = {}, opts) => list.map((f) => field(f, data[f.k], opts)).join("");

  function read(form, list, prefix = "") {
    const out = {};
    list.forEach((f) => {
      const n = prefix + f.k;
      if (f.type === "multi") out[f.k] = [...form.querySelectorAll(`[name="${CSS.escape(n)}"]:checked`)].map((i) => i.value);
      else if (f.type === "checkbox") { const i = form.querySelector(`[name="${CSS.escape(n)}"]`); out[f.k] = !!(i && i.checked); }
      else if (f.type === "file") {
        const box = form.querySelector(`[data-filebox="${CSS.escape(n)}"]`);
        let have = []; try { have = JSON.parse(box.querySelector("input[type=hidden]").value || "[]"); } catch (x) { have = []; }
        out[f.k] = [...have, ...((box && box._files) || []).map((file) => ({ file }))];
      }
      else if (f.type === "photo") {
        const box = form.querySelector(`[data-photo="${CSS.escape(n)}"]`);
        let have = []; try { have = JSON.parse(box.querySelector("input[type=hidden]").value || "[]"); } catch (x) { have = []; }
        out[f.k] = [...have, ...((box && box._files) || []).map((file) => ({ file }))];
      }
      else {
        const i = form.querySelector(`[name="${CSS.escape(n)}"]`);
        const v = i ? i.value.trim() : "";
        out[f.k] = (f.type === "money" || f.type === "number") ? (v === "" ? "" : Number(v)) : v;
      }
    });
    return out;
  }

  // Marks bad fields and returns the first one (or null when everything is fine)
  function validate(form, list, data) {
    let first = null;
    list.forEach((f) => {
      const v = data[f.k];
      let ok = true;
      const empty = v === "" || v == null || (Array.isArray(v) && !v.length) || v === false;
      if (f.req && empty) ok = false;
      else if (!empty && f.type === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      else if (!empty && f.type === "phone") ok = String(v).replace(/\D/g, "").length === 10;
      else if (!empty && f.type === "url") ok = /^https?:\/\/\S+\.\S+/.test(v);
      const el = form.querySelector(`[data-k="${CSS.escape(f.k)}"]`);
      if (el) el.classList.toggle("invalid", !ok);
      if (!ok && !first) first = el;
    });
    return first;
  }

  // Uploads picked photos (on submit/save) and replaces them with stored paths
  async function uploadPending(data, list, onProgress = () => {}) {
    for (const f of list.filter((x) => x.type === "file")) {
      const out = [];
      for (const x of data[f.k] || []) {
        if (!x.file) { out.push(x); continue; }
        onProgress(x.file.name);
        out.push(await YBL.uploadStaffFile(x.file));
      }
      data[f.k] = out;
    }
    for (const f of list.filter((x) => x.type === "photo")) {
      const out = [];
      for (const x of data[f.k] || []) {
        if (!x.file) { out.push(x); continue; }
        onProgress(x.file.name);
        const blob = window.YBLMedia ? await YBLMedia.resizeImage(x.file, 1600, 0.82) : x.file;
        out.push({ path: await YBL.uploadSubmission(blob, x.file.name.replace(/\.[^.]+$/, "") + ".jpg"), name: x.file.name });
      }
      data[f.k] = out;
    }
    return data;
  }

  function wirePhotos(root) {
    root.querySelectorAll("[data-photo]").forEach((box) => {
      if (box._wired) return; box._wired = true;
      box._files = [];
      const max = +box.dataset.max || 3, hidden = box.querySelector("input[type=hidden]"), list = box.querySelector(".pdrop-list");
      const have = () => { try { return JSON.parse(hidden.value || "[]"); } catch (x) { return []; } };
      const draw = () => {
        list.querySelectorAll("[data-new]").forEach((x) => { URL.revokeObjectURL(x.querySelector("img").src); x.remove(); });
        box._files.forEach((file, i) => list.insertAdjacentHTML("beforeend", `<span class="pdrop-item" data-new="${i}"><img src="${URL.createObjectURL(file)}" alt=""><button type="button" data-rm-new="${i}" aria-label="Remove photo">×</button></span>`));
        box.querySelector(".pdrop-zone").classList.toggle("hidden", have().length + box._files.length >= max);
        box.closest(".field") && box.closest(".field").classList.remove("invalid");
      };
      const add = (files) => {
        const room = max - have().length - box._files.length;
        const imgs = [...files].filter((x) => x.type.startsWith("image/") || /\.(heic|heif)$/i.test(x.name));
        if (imgs.length < [...files].length && window.toast) toast("Only photos can be attached.");
        if (imgs.length > room && window.toast) toast(`You can add up to ${max} photos.`);
        box._files.push(...imgs.slice(0, Math.max(0, room)).filter((x) => x.size <= 25 * 1024 * 1024));
        draw();
      };
      box.querySelector("[data-photo-in]").onchange = (ev) => { add(ev.target.files); ev.target.value = ""; };
      const zone = box.querySelector(".pdrop-zone");
      zone.ondragover = (ev) => { ev.preventDefault(); zone.classList.add("over"); };
      zone.ondragleave = () => zone.classList.remove("over");
      zone.ondrop = (ev) => { ev.preventDefault(); zone.classList.remove("over"); add(ev.dataTransfer.files); };
      list.onclick = (ev) => {
        const n = ev.target.closest("[data-rm-new]"), o = ev.target.closest("[data-rm-have]");
        if (n) { box._files.splice(+n.dataset.rmNew, 1); draw(); }
        if (o) { const h = have(); h.splice(+o.dataset.rmHave, 1); hidden.value = JSON.stringify(h); o.closest(".pdrop-item").remove(); list.querySelectorAll("[data-have]").forEach((x, i) => { x.dataset.have = i; x.querySelector("button").dataset.rmHave = i; }); draw(); }
      };
      draw();
    });
    // Private attachments: fetch a short-lived link to show the thumbnail (staff only)
    root.querySelectorAll("img[data-sub-src]").forEach(async (img) => { const u = await YBL.submissionUrl(img.dataset.subSrc); if (u) img.src = u; });
  }

  function wireFiles(root) {
    root.querySelectorAll("[data-filebox]").forEach((box) => {
      if (box._wired) return; box._wired = true;
      box._files = [];
      const max = +box.dataset.max || 10, hidden = box.querySelector("input[type=hidden]"), list = box.querySelector(".fdrop-list");
      const have = () => { try { return JSON.parse(hidden.value || "[]"); } catch (x) { return []; } };
      const draw = () => {
        list.innerHTML = [...have().map((x, i) => fileChip(x, `data-rm-have="${i}"`)), ...box._files.map((file, i) => fileChip({ name: file.name, size: file.size, type: file.type, pending: true }, `data-rm-new="${i}"`))].join("");
        box.querySelector(".fdrop-zone").classList.toggle("hidden", have().length + box._files.length >= max);
      };
      const add = (files) => {
        let room = max - have().length - box._files.length;
        [...files].forEach((file) => {
          if (file.size > 25 * 1024 * 1024) return window.toast && toast(`${file.name} is over 25 MB. Share a Drive link instead.`);
          if (room-- <= 0) return window.toast && toast(`You can attach up to ${max} items.`);
          box._files.push(file);
        });
        draw();
      };
      box.querySelector("[data-file-in]").onchange = (ev) => { add(ev.target.files); ev.target.value = ""; };
      box.ondragover = (ev) => { ev.preventDefault(); box.classList.add("over"); };
      box.ondragleave = (ev) => { if (!box.contains(ev.relatedTarget)) box.classList.remove("over"); };
      box.ondrop = (ev) => { ev.preventDefault(); box.classList.remove("over"); add(ev.dataTransfer.files); };
      const li = box.querySelector("[data-link-in]");
      const addLink = () => {
        let u = li.value.trim(); if (!u) return;
        if (!/^https?:\/\//i.test(u)) u = "https://" + u;
        if (!/^https?:\/\/\S+\.\S+/.test(u)) return window.toast && toast("That doesn't look like a link.");
        if (have().length + box._files.length >= max) return window.toast && toast(`You can attach up to ${max} items.`);
        hidden.value = JSON.stringify([...have(), { url: u, name: linkName(u) }]); li.value = ""; draw();
      };
      box.querySelector("[data-link-add]").onclick = addLink;
      li.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); addLink(); } };
      list.onclick = (ev) => {
        const n = ev.target.closest("[data-rm-new]"), o = ev.target.closest("[data-rm-have]");
        if (n) { box._files.splice(+n.dataset.rmNew, 1); draw(); }
        if (o) { const h = have(); h.splice(+o.dataset.rmHave, 1); hidden.value = JSON.stringify(h); draw(); }
      };
      draw();
    });
  }
  // Opening a private attachment: fetch a short-lived link (staff only)
  document.addEventListener("click", async (ev) => {
    const a = ev.target.closest("[data-open-file]");
    if (!a || !a.dataset.openFile) return;
    ev.preventDefault();
    const w = window.open("", "_blank");
    try { const u = await YBL.fileUrl(a.dataset.openFile); if (w) w.location = u; else location.href = u; }
    catch (x) { if (w) w.close(); window.toast && toast(x.message || "Couldn't open that file."); }
  });

  function wire(root) {
    wirePhotos(root);
    wireFiles(root);
    root.querySelectorAll("[data-phone]").forEach((i) => i.addEventListener("input", () => { i.value = YBL.formatPhone(i.value); }));
    root.querySelectorAll(".field").forEach((el) => el.addEventListener("input", () => el.classList.remove("invalid")));
  }

  // Read-only value for tables, cards and summaries
  // Staff email → display name (older records may hold a first name instead; shown as-is)
  function personName(v) { const t = (YBL.team ? YBL.team() : []).find((x) => x.email === String(v || "").toLowerCase()); return t ? t.name : String(v || ""); }
  function display(f, v) {
    if (v === "" || v == null || (Array.isArray(v) && !v.length)) return '<span class="muted">—</span>';
    switch (f && f.type) {
      case "money": return YBL.money(v);
      case "date": return e(YBL.pretty(v));
      case "multi": return e([].concat(v).join(", "));
      case "checkbox": return v ? "✓ Yes" : '<span class="muted">No</span>';
      case "photo": return `📷 ${v.length} photo${v.length === 1 ? "" : "s"}`;
      case "file": return `📎 ${v.length} attachment${v.length === 1 ? "" : "s"}`;
      case "person": return e(personName(v));
      case "url": return `<a href="${e(v)}" target="_blank" rel="noopener">Open ↗</a>`;
      case "email": return `<a href="mailto:${e(v)}">${e(v)}</a>`;
      case "phone": return `<a href="tel:${e(String(v).replace(/\D/g, ""))}">${e(v)}</a>`;
      case "textarea": { const s = String(v); return e(s.length > 90 ? s.slice(0, 90) + "…" : s); }
      default: return e(v);
    }
  }
  const plain = (f, v) => (f && f.type === "file" ? (v || []).map((x) => x.url || x.name).join("; ") : f && f.type === "person" ? personName(v) : f && f.type === "photo" ? (v || []).map((x) => x.name || x.path).join("; ") : Array.isArray(v) ? v.join("; ") : f && f.type === "checkbox" ? (v ? "Yes" : "No") : v == null ? "" : String(v));

  window.YBLForms = { control, field, fields, read, validate, wire, display, plain, uploadPending, personName, fileChip, fileList };
})();
