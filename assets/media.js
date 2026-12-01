/* Young Born Leaders — photos & videos.
 * A media item: { src, caption, consent, type: "image" | "video" | "embed" }.
 *  - image: a photo (library path or uploaded file URL)
 *  - video: an uploaded video file (mp4/mov/webm) in Supabase Storage
 *  - embed: a YouTube or Vimeo link
 * gallery()/wireGallery() show items on the public site; manager() is the admin editor for a list of items.
 * Only items with consent: true are ever shown publicly (YBLMedia.visible). */
(function () {
  const e = (s) => YBL.esc(s);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // YouTube / Vimeo / direct video link → { type, src, id, provider } or null
  function parseVideo(url) {
    const u = String(url || "").trim();
    let m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
    if (m) return { type: "embed", provider: "youtube", id: m[1], src: `https://www.youtube-nocookie.com/embed/${m[1]}` };
    m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    if (m) return { type: "embed", provider: "vimeo", id: m[1], src: `https://player.vimeo.com/video/${m[1]}` };
    if (/^https:\/\/\S+\.(mp4|mov|webm|m4v)(\?|$)/i.test(u)) return { type: "video", src: u };
    return null;
  }
  const kind = (it) => it.type || (/\.(mp4|mov|webm|m4v)(\?|$)/i.test(it.src || "") ? "video" : "image");
  const isVideo = (it) => kind(it) !== "image";
  const ytId = (it) => { const m = String(it.src || "").match(/embed\/([\w-]{11})/); return m && m[1]; };
  const visible = (list) => (list || []).filter((it) => it && it.src && it.consent);

  // Small preview (thumbs, cards, admin grid)
  function thumb(it, { alt = "" } = {}) {
    const k = kind(it);
    if (k === "image") return `<img src="${e(it.src)}" alt="${e(alt)}" loading="lazy" style="object-position:${YBL.focus(it.src)}">`;
    if (k === "embed" && ytId(it)) return `<img src="https://img.youtube.com/vi/${ytId(it)}/hqdefault.jpg" alt="${e(alt)}" loading="lazy"><i class="m-play" aria-hidden="true">▶</i>`;
    if (k === "video") return `<video src="${e(it.src)}#t=0.5" preload="metadata" muted playsinline></video><i class="m-play" aria-hidden="true">▶</i>`;
    return `<span class="m-vid-tile"></span><i class="m-play" aria-hidden="true">▶</i>`;
  }
  // Full-size view inside the gallery frame
  function stage(it, { alt = "" } = {}) {
    const k = kind(it);
    if (k === "image") return `<img src="${e(it.src)}" alt="${e(alt || it.caption || "")}" class="m-stage-img" style="object-position:${YBL.focus(it.src)}">`;
    if (k === "video") return `<video src="${e(it.src)}" controls playsinline preload="metadata" class="m-stage-media"></video>`;
    return `<iframe src="${e(it.src)}" class="m-stage-media" title="${e(it.caption || "Video")}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
  }

  // Public gallery: big frame + thumbnails. Uses the program-panel classes (pd-main/pd-thumbs).
  function gallery(items, { name = "", color = "" } = {}) {
    if (!items.length) return "";
    const photos = items.filter((x) => !isVideo(x)).length, vids = items.length - photos;
    const count = [photos ? `${photos} photo${photos === 1 ? "" : "s"}` : "", vids ? `${vids} video${vids === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
    return `<div class="m-gallery" ${color ? `style="--c:${color}"` : ""}>
      <div class="pd-main m-main ${isVideo(items[0]) ? "is-video" : ""}" data-m-stage>${stage(items[0], { alt: name })}<span class="pd-cap" data-m-cap>${e(items[0].caption || "")}</span>${items.length > 1 ? `<span class="pd-count">${count}</span>` : ""}</div>
      ${items.length > 1 ? `<div class="pd-thumbs">${items.map((it, i) => `<button type="button" class="${i === 0 ? "on" : ""} ${isVideo(it) ? "is-video" : ""}" data-m="${i}" aria-label="Show ${isVideo(it) ? "video" : "photo"} ${i + 1}">${thumb(it)}</button>`).join("")}</div>` : ""}
    </div>`;
  }
  function wireGallery(root, items, { name = "" } = {}) {
    const g = $(".m-gallery", root) || root;
    if (!items.length || !g) return;
    const show = (i) => {
      const it = items[i], st = $("[data-m-stage]", g);
      st.classList.toggle("is-video", isVideo(it));
      st.querySelectorAll("img,video,iframe").forEach((x) => x.remove());
      st.insertAdjacentHTML("afterbegin", stage(it, { alt: name }));
      $("[data-m-cap]", g).textContent = it.caption || "";
      $$("[data-m]", g).forEach((b) => b.classList.toggle("on", +b.dataset.m === i));
    };
    $$("[data-m]", g).forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); show(+b.dataset.m); }));
    g.addEventListener("click", (ev) => {
      const img = ev.target.closest(".m-stage-img");
      if (img && window.openModal) openModal(name || "Photo", `<img src="${e(img.src)}" alt="${e(img.alt)}" style="width:100%;display:block">`, { wide: true });
    });
  }

  // "Inside look" story cards (program highlights)
  function storyCards(list) {
    return `<div class="m-stories">${list.map((h, i) => {
      const items = visible(h.media), cover = items.find((x) => !isVideo(x)) || items[0];
      const photos = items.filter((x) => !isVideo(x)).length, vids = items.length - photos;
      return `<button type="button" class="m-story" data-story="${i}">
        <span class="m-story-img">${cover ? thumb(cover) : '<span class="m-vid-tile">YBL</span>'}</span>
        <span class="m-story-txt"><small>${e(h.date || "")}</small><b>${e(h.title || "")}</b><em>${[photos ? `${photos} photo${photos === 1 ? "" : "s"}` : "", vids ? `${vids} video${vids === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ") || "Story"}</em></span>
      </button>`;
    }).join("")}</div>`;
  }
  function openStory(h, { color = "" } = {}) {
    const items = visible(h.media);
    const m = openModal(h.title || "Inside look", `<div class="m-story-view" ${color ? `style="--c:${color}"` : ""}>
      ${h.date ? `<span class="kicker">${e(h.date)}</span>` : ""}
      ${gallery(items, { name: h.title, color })}
      ${h.summary ? `<div class="m-story-body">${String(h.summary).split(/\n{2,}/).map((p) => `<p>${e(p).replace(/\n/g, "<br>")}</p>`).join("")}</div>` : ""}
    </div>`, { wide: true });
    wireGallery(m.el, items, { name: h.title });
    return m;
  }

  /* ---------------- Admin: edit a list of media items ---------------- */
  function resizeImage(file, max = 1600, q = 0.8) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't read that image"))), "image/jpeg", q);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(`Couldn't read ${file.name}. Use JPG or PNG.`)); };
      img.src = url;
    });
  }
  const blobToDataURL = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });

  // Uploads a file: cloud → Supabase Storage URL (YBL.uploadFile from cloud.js); preview build → images inline only.
  async function upload(file, folder) {
    const video = file.type.startsWith("video/");
    if (!video && !file.type.startsWith("image/")) throw new Error(`${file.name} isn't a photo or video.`);
    if (video && file.size > 50 * 1024 * 1024) throw new Error(`${file.name} is over 50 MB. Trim it, or upload it to YouTube and paste the link.`);
    const body = video ? file : await resizeImage(file);
    if (YBL.uploadFile) return { src: await YBL.uploadFile(body, folder, video ? file.name : file.name.replace(/\.[^.]+$/, "") + ".jpg"), type: video ? "video" : "image" };
    if (video) throw new Error("Video uploads work on the live site. Here, paste a YouTube link instead.");
    return { src: await blobToDataURL(body), type: "image" };
  }

  // Renders an editable grid into `root` for `items` (mutated in place). onChange() after every change.
  function manager(root, items, { folder = "media", library = true, onChange = () => {} } = {}) {
    const draw = () => {
      const hidden = items.filter((x) => !x.consent).length;
      root.innerHTML = `
        ${hidden ? `<div class="form-error" style="margin:0 0 12px">${hidden} item${hidden === 1 ? " is" : "s are"} hidden from the public until media consent is confirmed.</div>` : ""}
        <div class="ph-grid">${items.map((it, i) => `<div class="ph-card ${it.consent ? "" : "is-hidden"}">
          <div class="ph-img m-thumb">${thumb(it)}${i === 0 ? '<span class="ph-cover">Cover</span>' : ""}${it.consent ? "" : '<span class="ph-flag">Hidden</span>'}${isVideo(it) ? '<span class="ph-kind">Video</span>' : ""}</div>
          <input class="input" data-cap="${i}" value="${e(it.caption || "")}" placeholder="Caption (optional)">
          <label class="ph-consent"><input type="checkbox" data-consent="${i}" ${it.consent ? "checked" : ""}> Media consent confirmed</label>
          <div class="ph-tools"><button type="button" data-mv="${i}" data-dir="-1" ${i ? "" : "disabled"} aria-label="Move left">←</button><button type="button" data-mv="${i}" data-dir="1" ${i < items.length - 1 ? "" : "disabled"} aria-label="Move right">→</button><button type="button" data-cover="${i}" ${i ? "" : "disabled"}>Make cover</button><button type="button" data-rm="${i}">Remove</button></div>
        </div>`).join("") || '<p class="muted">Nothing added yet.</p>'}</div>
        <div class="ph-add">
          <label class="dropzone" data-drop><input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple class="sr-only" data-file><b style="font-family:var(--display);font-size:1.15rem;text-transform:uppercase">Upload photos or videos</b><br><span class="muted">Drop files here or click to choose · videos up to 50 MB</span><span class="m-progress" data-progress></span></label>
          <div class="m-link"><input class="input" data-url placeholder="Or paste a YouTube or Vimeo link"><button type="button" class="btn btn-sm" data-add-url>Add video</button></div>
          <label class="check" style="margin-top:10px"><input type="checkbox" data-ok><span>Everyone identifiable in what I'm adding has media consent on file.</span></label>
          ${library ? `<div style="margin-top:14px"><div class="field"><span>Or add from the YBL photo library</span></div><div class="lib">${YBL.library().map((ph, i) => { const has = items.some((x) => x.src === ph.src); return `<button type="button" data-lib="${i}" ${has ? "disabled" : ""} title="${e(ph.caption)}"><img src="${ph.src}" alt="">${has ? "<span>Added</span>" : ""}</button>`; }).join("")}</div></div>` : ""}
        </div>`;
      const changed = () => { onChange(); draw(); };
      $$("[data-cap]", root).forEach((i) => (i.oninput = () => { items[+i.dataset.cap].caption = i.value; onChange(); }));
      $$("[data-consent]", root).forEach((c) => (c.onchange = () => { items[+c.dataset.consent].consent = c.checked; changed(); }));
      $$("[data-mv]", root).forEach((b) => (b.onclick = () => { const i = +b.dataset.mv, j = i + +b.dataset.dir; [items[i], items[j]] = [items[j], items[i]]; changed(); }));
      $$("[data-cover]", root).forEach((b) => (b.onclick = () => { items.unshift(items.splice(+b.dataset.cover, 1)[0]); changed(); }));
      $$("[data-rm]", root).forEach((b) => (b.onclick = () => { items.splice(+b.dataset.rm, 1); changed(); }));
      $$("[data-lib]", root).forEach((b) => (b.onclick = () => { items.push({ ...YBL.library()[+b.dataset.lib], type: "image" }); changed(); toast("Photo added"); }));
      const ok = () => $("[data-ok]", root).checked;
      $("[data-add-url]", root).onclick = () => {
        const v = parseVideo($("[data-url]", root).value);
        if (!v) return toast("Paste a YouTube or Vimeo link (or a direct .mp4 link).");
        items.push({ src: v.src, type: v.type, caption: "", consent: ok() });
        changed(); toast(ok() ? "Video added" : "Video added as hidden. Confirm consent to publish.");
      };
      const handle = async (files) => {
        const list = [...files];
        if (!list.length) return;
        const consent = ok(), prog = $("[data-progress]", root);
        let n = 0;
        for (const f of list) {
          prog.textContent = `Uploading ${++n} of ${list.length}…`;
          try { const up = await upload(f, folder); items.push({ ...up, caption: f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "), consent }); }
          catch (x) { toast(x.message); }
        }
        changed();
        toast(consent ? "Added" : "Added as hidden. Confirm consent to publish.");
      };
      $("[data-file]", root).onchange = (ev) => handle(ev.target.files);
      const dz = $("[data-drop]", root);
      dz.ondragover = (ev) => { ev.preventDefault(); dz.classList.add("over"); };
      dz.ondragleave = () => dz.classList.remove("over");
      dz.ondrop = (ev) => { ev.preventDefault(); dz.classList.remove("over"); handle(ev.dataTransfer.files); };
    };
    draw();
    return { redraw: draw };
  }

  window.YBLMedia = { parseVideo, kind, isVideo, visible, thumb, stage, gallery, wireGallery, storyCards, openStory, manager, upload, resizeImage };
})();
