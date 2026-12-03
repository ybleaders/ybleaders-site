/* Young Born Leaders — public registration site (hash-routed SPA) */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const main = $("#main");

  /* ---------------- Routing ---------------- */
  // basePage: the content page currently rendered (program details open on top of it). null on app screens.
  let basePage = null;
  const APP_SCREENS = ["account", "register", "done", "dashboard", "sign", "forgot-password", "settings", "join", "unsubscribe", "kit"];
  // Menu: [route, label]; labels come from Admin → Website → Menu names
  const NAVK = ["about", "programs", "family-services", "events", "resources", "get-involved"];
  const navList = () => NAVK.map((k) => [k, YBL.navLabel(k)]);
  const openForm = (id) => { const c = YBL.collection(id); return c && c.form && c.form.enabled ? c : null; };
  function navSubs(k) {
    const prog = (aud) => YBL.programs(aud).map((p) => [p.name, `/program/${p.id}`]);
    const form = (id, label) => { const c = openForm(id); return c ? [[label, `/${c.form.slug}`]] : []; };
    return ({
      about: [["About YBL", "/about"], ["Our Team", "/team"], ["Member Stories", "/stories"], ["Moments", "/gallery"]],
      programs: [["All programs", "/programs"], ...prog("youth"), ...form("applications", "Apply: youth cohort")],
      "family-services": [["Overview", "/family-services"], ...prog("family")],
      "get-involved": [["Donate", "/donate"], ["Volunteer", "/volunteer"], ["Partner with us", "/get-involved?to=partner"], ...form("testimonials", "Share your story"), ...form("teams", "Register a team")],
    })[k] || [];
  }
  // Which top item is highlighted for a sub-page
  function navActive(active) {
    const formOf = (id) => { const c = YBL.collection(id); return c && c.form && c.form.slug; };
    if (["team", "stories", "our-team", "member-stories", "gallery"].includes(active)) return "about";
    if (["families", "leading-families"].includes(active)) return "family-services";
    if (["support", "donate", "volunteer", formOf("testimonials"), formOf("teams")].includes(active)) return "get-involved";
    if (["program", formOf("applications")].includes(active)) return "programs";
    return active;
  }
  const pageHash = (p) => (p ? `/${p}` : "/");
  // Clean URLs (/about, /program/basketball). Accepts legacy "/..." too.
  function go(url, replace = false) {
    url = String(url).replace(/^#/, "");
    if (!url.startsWith("/")) url = "/" + url;
    history[replace ? "replaceState" : "pushState"](null, "", url);
    route();
  }

  function route() {
    { const strip = document.getElementById("camp-strip"); if (strip) strip.innerHTML = ""; }
    if (location.hash.startsWith("#/")) history.replaceState(null, "", location.hash.slice(1)); // old #/ links
    const path = location.pathname.replace(/\/index\.html$/, "/");
    const params = new URLSearchParams(location.search);
    const parts = path.split("/").filter(Boolean);
    const key = parts[0] || "";
    if (key === "program") {
      if (basePage !== null) { openProgram(parts[1], { push: false }); return; }
      renderPage("programs", params);
      return openProgram(parts[1], { push: false });
    }
    // Back button from an open program panel: just close it
    if ($(".pd-wrap") && basePage === key && !APP_SCREENS.includes(key)) { closeProgram(false); return; }
    closeProgram(false);
    if (APP_SCREENS.includes(key)) {
      basePage = null;
      chrome(key);
      if (key === "account") return account(params);
      if (key === "register") return register(params);
      if (key === "done") return done(parts[1]);
      if (key === "dashboard") return dashboard();
      if (key === "sign") return guardianSign(parts[1], params.get("t"));
      if (key === "forgot-password") return forgotPassword(params);
      if (key === "settings") return accountSettings();
      if (key === "join") return joinInvite(params);
      if (key === "unsubscribe") return unsubscribePage(params);
      if (key === "kit") return kitPage(params);
    }
    renderPage(key, params);
  }
  function renderPage(key, params) {
    const pages = window.YBLPages || {};
    // Workspace lists with a website form get their own address (/apply, /share-your-story, /tournament…)
    const formCol = key && !pages[key] && YBL.collectionBySlug(key);
    const fn = key === "" ? home : pages[key] || (formCol ? () => window.YBLSite.formPage(formCol) : pages.notFound);
    basePage = key === "" || pages[key] || formCol ? key : null;
    chrome(key);
    fn(params);
    const label = (formCol && formCol.form.title) || (navList().find(([k]) => k === key) || [])[1] || { team: "Our Team", "our-team": "Our Team", stories: "Member Stories", "member-stories": "Member Stories", families: YBL.navLabel("family-services"), "leading-families": YBL.navLabel("family-services"), contact: "Contact", gallery: "Moments", privacy: "Privacy", donate: "Donate", volunteer: "Volunteer", support: "Get Involved" }[key] || (basePage === null ? "Page not found" : "");
    document.title = label ? `${label} · Young Born Leaders` : "Young Born Leaders · Pittsburgh Youth Leadership";
    const desc = {
      "": "Young Born Leaders (YBL) empowers natural-born leaders while cultivating the next generation of rising leaders through mentorship, education, sports, and community engagement.",
      about: "Founded in 2018 as Young Bantu Leaders, YBL helps Pittsburgh youth from low-income and marginalized communities reach college and careers. Meet our team and values.",
      programs: "Free youth programs in Pittsburgh: Born & Rising Leaders mentorship, 1:1 Mentoring for academics, college and careers, and YBL Sports tournaments and leagues.",
      "family-services": "Family services from Young Born Leaders connect parents, guardians and families with resources, guidance and community opportunities that support household stability, growth and success.",
      events: "Upcoming Young Born Leaders events in Pittsburgh: workshops, food distributions, basketball, college nights and community days. RSVP online.",
      resources: "Free college & career guides from Young Born Leaders: college search, resume tips, filing the FAFSA and finding scholarships.",
      "get-involved": "Support Pittsburgh youth: donate, volunteer as a tutor, mentor or coach, or partner with Young Born Leaders.",
      contact: "Contact Young Born Leaders in Pittsburgh about programs, family services, volunteering, donations or partnerships.",
    }[key];
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) canon.href = "https://ybleaders.org" + (location.pathname === "/index.html" ? "/" : location.pathname);
    const m = document.querySelector('meta[name="description"]');
    if (m && (desc || key === "")) m.setAttribute("content", desc || m.getAttribute("content"));
  }
  function chrome(key) {
    renderNav(key);
    const strip = document.getElementById("camp-strip");
    if (strip) strip.innerHTML = window.YBLSite && !["", "donate", "get-involved", "support"].includes(key) ? window.YBLSite.campaignStrip() : "";
    renderFooter();
    window.scrollTo(0, 0);
    document.body.classList.remove("menu-open");
  }
  window.addEventListener("popstate", route);
  // Internal links change pages without a reload; "#id" links scroll within the page.
  document.addEventListener("click", (ev) => {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    const a = ev.target.closest("a[href]");
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    const href = a.getAttribute("href");
    if (href.startsWith("#/")) { ev.preventDefault(); go(href); return; }
    if (href.startsWith("#") && href.length > 1) { const t = document.getElementById(href.slice(1)); if (t) { ev.preventDefault(); t.scrollIntoView({ behavior: "smooth", block: "start" }); } return; }
    if (href.startsWith("/") && !href.startsWith("//") && !/^\/(admin\.html|assets\/)/.test(href)) { ev.preventDefault(); if (href !== location.pathname + location.search) go(href); else window.scrollTo(0, 0); }
  });

  function renderNav(active) {
    const acct = YBL.currentAccount();
    const top = navActive(active);
    const links = navList().map(([k, l]) => { const on = top === k; const subs = navSubs(k);
      if (subs.length) return `<div class="dd ${on ? "on" : ""}"><a class="link ${on ? "on" : ""}" href="/${k}" aria-haspopup="true">${e(l)}<i class="dd-caret" aria-hidden="true"></i></a><div class="dd-menu" role="menu">${subs.map(([t, h]) => `<a role="menuitem" href="${e(h)}">${e(t)}</a>`).join("")}</div></div>`; return `<a class="link ${on ? "on" : ""}" ${on ? 'aria-current="page"' : ""} href="/${k}">${l}</a>`; }).join("");
    $("#nav").innerHTML = `
      <div class="nav-links">${links}</div>
      <a class="btn btn-sm btn-quiet donate-btn" href="/donate">♥ Donate</a>
      ${acct ? `<div class="acct-menu"><button class="acct-btn" id="acct-btn" aria-haspopup="true" aria-expanded="false" title="Account"><span class="acct-av">${e((acct.first || acct.email || "?").charAt(0).toUpperCase())}</span><span class="acct-name">${e(acct.first || (acct.role === "participant" ? "My YBL" : acct.role === "staff" ? "Staff" : "My Family"))}</span><span class="acct-caret">▾</span></button>
        <div class="acct-pop" id="acct-pop" hidden><div class="acct-who"><b>${e([acct.first, acct.last].filter(Boolean).join(" ") || "Signed in")}</b><small>${e(acct.email || "")}</small></div>
          ${acct.role === "staff" ? "" : `<a href="/dashboard">${acct.role === "participant" ? "My YBL dashboard" : "My Family dashboard"}</a>`}
          ${YBL.isStaff(acct) ? `<a href="/admin.html" class="acct-admin">⚙ Admin console</a>` : ""}
          <a href="/settings">Account settings</a>
          <button type="button" id="acct-signout">Sign out</button></div></div>` : `<a class="link acct-link" href="/account?mode=signin">Sign in</a>`}
      <a class="btn btn-red btn-sm" href="${acct ? "/register" : "/account"}">Register</a>
      <button class="icon-btn menu-toggle" id="menu-toggle" aria-label="Open menu" aria-expanded="false">☰</button>`;
    let drawer = $("#mobile-menu");
    if (!drawer) { drawer = document.createElement("div"); drawer.id = "mobile-menu"; document.body.appendChild(drawer); }
    drawer.innerHTML = `<div class="mm-bg" data-mm-close></div><nav class="mm" aria-label="Menu">
      <div class="mm-head"><img src="assets/logo-ybl-sm.png" alt=""><b>YOUNG BORN LEADERS</b><button class="icon-btn" data-mm-close aria-label="Close menu">×</button></div>
      <a href="/" class="${active === "" ? "on" : ""}">Home</a>${navList().map(([k, l]) => { const subs = navSubs(k).filter(([, h]) => h !== `/${k}`); return `<a href="/${k}" class="${navActive(active) === k ? "on" : ""}">${e(l)}</a>${subs.length ? `<div class="mm-sub">${subs.map(([t, h]) => `<a href="${e(h)}">${e(t)}</a>`).join("")}</div>` : ""}`; }).join("")}<a href="/contact">Contact</a>
      <div class="mm-actions"><a class="btn btn-red" href="${acct ? "/register" : "/account"}">Register now</a><a class="btn btn-green" href="/donate">♥ Donate</a>
      ${acct ? `${acct.role === "staff" ? "" : `<a class="btn btn-quiet" href="/dashboard">${acct.role === "participant" ? "My YBL dashboard" : "My Family dashboard"}</a>`}${YBL.isStaff(acct) ? `<a class="btn btn-dark" href="/admin.html">⚙ Admin console</a>` : ""}<a class="btn btn-quiet" href="/settings">Account settings</a><button class="btn btn-quiet" id="mm-signout">Sign out</button><small class="mm-who">Signed in as ${e(acct.email || "")}</small>` : `<a class="btn btn-quiet" href="/account?mode=signin">Sign in</a>`}</div>
    </nav>`;
    const toggle = (open) => { document.body.classList.toggle("menu-open", open); $("#menu-toggle").setAttribute("aria-expanded", open); };
    $("#menu-toggle").onclick = () => toggle(!document.body.classList.contains("menu-open"));
    $$("[data-mm-close]", drawer).forEach((b) => (b.onclick = () => toggle(false)));
    const so = $("#mm-signout");
    if (so) so.onclick = () => { YBL.signOut(); toast("You've been signed out."); toggle(false); go("/"); };
    const ab = $("#acct-btn"), pop = $("#acct-pop");
    if (ab) {
      const show = (o) => { pop.hidden = !o; ab.setAttribute("aria-expanded", o); };
      ab.onclick = (ev) => { ev.stopPropagation(); show(pop.hidden); };
      pop.onclick = (ev) => ev.stopPropagation();
      $$("a", pop).forEach((a) => a.addEventListener("click", () => show(false)));
      document.onclick = () => show(false);
      document.onkeydown = (ev) => { if (ev.key === "Escape") show(false); };
      $("#acct-signout").onclick = () => { show(false); YBL.signOut(); toast("You've been signed out."); go("/"); };
    }
  }

  const SOCIAL_NAMES = { instagram: "Instagram", instagramLeague: "Instagram (YBL League)", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube", linkedin: "LinkedIn", x: "X" };
  // Two Instagram accounts: the main YBL page and the YBL League (basketball). Returns { url, h: "@handle" }.
  const igLink = (league = false) => {
    const so = YBL.site().social || {};
    const url = (league ? so.instagramLeague : so.instagram) || (league ? "https://www.instagram.com/ybl.league/" : "https://www.instagram.com/yb.leaders/");
    return { url, h: "@" + ((/instagram\.com\/([^/?#]+)/i.exec(url) || [])[1] || (league ? "ybl.league" : "yb.leaders")) };
  };
  const isLeague = (p) => !!p && (p.id === "basketball" || /sport/i.test(p.category || ""));
  // Only shows networks staff have filled in under Website → Social media
  function socialLinks(cls) {
    const so = YBL.site().social || {};
    const items = Object.keys(SOCIAL_NAMES).filter((k) => so[k]);
    // Instagram links show their handle so the main page and the League page are easy to tell apart
    return items.length ? `<div class="${cls}">${items.map((k) => /^instagram/.test(k) ? `<a class="soc-ig" href="${e(so[k])}" target="_blank" rel="noopener" title="${k === "instagram" ? "Young Born Leaders" : "YBL League (basketball)"} on Instagram">${SHARE_ICONS.instagram}<span>${e(igLink(k !== "instagram").h)}${k === "instagram" ? "" : " <small>League</small>"}</span></a>` : `<a href="${e(so[k])}" target="_blank" rel="noopener" aria-label="YBL on ${SOCIAL_NAMES[k]}" title="${SOCIAL_NAMES[k]}">${SHARE_ICONS[k]}</a>`).join("")}</div>` : "";
  }

  function renderFooter() {
    const C = YBL.site().contact;
    const f = $("#site-footer");
    if (!f || f.dataset.done) return;
    f.dataset.done = "1";
    f.innerHTML = `<div class="tricolor"></div>
      <div class="wrap foot-top">
        <div class="foot-brand"><a class="brand" href="/"><img src="assets/logo-ybl-sm.png" alt=""><span><b style="color:#fff">YOUNG BORN LEADERS</b><small style="color:rgba(255,255,255,.55)">Influence the Culture, Change the World</small></span></a>
          <p class="muted-light">Founded in 2018 to ensure academic and professional success for youth in low-income and marginalized communities in Pittsburgh.</p>
          ${socialLinks("foot-social")}
          <form class="newsletter" id="newsletter" novalidate><label for="nl-email">Get YBL news &amp; events</label><div><input class="input" id="nl-email" name="email" type="email" placeholder="Your email"><button class="btn btn-red btn-sm" type="submit">Subscribe</button></div></form>
        </div>
        <div><b>Explore</b><a href="/about">${e(YBL.navLabel("about"))}</a><a href="/programs">${e(YBL.navLabel("programs"))}</a><a href="/family-services">${e(YBL.navLabel("family-services"))}</a><a href="/events">${e(YBL.navLabel("events"))}</a><a href="/gallery">Moments</a></div>
        <div><b>${e(YBL.navLabel("get-involved"))}</b><a href="/donate">Donate</a><a href="/volunteer">Volunteer</a><a href="/get-involved?to=partner">Partner with us</a>${YBL.collections().filter((c) => c.form && c.form.enabled).map((c) => `<a href="/${e(c.form.slug)}">${e({ applications: "Apply: youth cohort", testimonials: "Share your story", teams: "Register a team" }[c.id] || c.form.title)}</a>`).join("")}<a href="/resources">College resources</a></div>
        <div><b>Contact</b><a href="mailto:${e(C.email)}">${e(C.email)}</a>${C.phone ? `<a href="tel:${e(C.phone.replace(/\D/g, ""))}">${e(C.phone)}</a>` : ""}<span>${e(C.city)}</span><a href="/contact">Send a message →</a></div>
      </div>
      <div class="wrap fine"><span>© ${new Date().getFullYear()} Young Born Leaders · A fiscally sponsored project of New Sun Rising</span><span><a href="/privacy">Privacy</a> · <a href="admin.html">Staff login</a></span></div>`;
    const nl = $("#newsletter");
    nl.onsubmit = (ev) => {
      ev.preventDefault();
      const v = nl.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { nl.email.focus(); toast("Enter a valid email to subscribe."); return; }
      YBL.addInbox("newsletter", { email: v });
      nl.innerHTML = `<p style="margin:0;color:#5fd38d;font-weight:700">✓ You're subscribed. Welcome to the YBL family!</p>`;
    };
  }

  /* ---------------- Home ---------------- */
  const SLIDES = [
    { src: "assets/photos/eid-2026-crowd.jpg", cap: "2026 Eid Tournament", sub: "YBL Sports brings the community together", pos: "center 40%" },
    { src: "assets/photos/eid-2026-champions.jpg", cap: "Tournament champions", sub: "Medals, a trophy and bragging rights", pos: "center 45%" },
    { src: "assets/photos/ybl-group-shirts.jpg", cap: "Young Born Leaders", sub: "Influence the culture, change the world", pos: "center 35%" },
    { src: "assets/photos/league-2023-team-2.jpg", cap: "YBL Basketball League", sub: "Teamwork, discipline & leadership", pos: "center 45%" },
    { src: "assets/photos/youth-group.jpg", cap: "Leaders in the making", sub: "Workshops, mentors & real talk", pos: "center 45%" },
    { src: "assets/photos/college-tour.jpg", cap: "College tours", sub: "Carlow University campus visit", pos: "center 60%" },
    { src: "assets/photos/community-cookout.jpg", cap: "Feeding our community", sub: "Members serving the neighborhood", pos: "center 35%" },
    { src: "assets/photos/workshop-session.jpg", cap: "Youth workshops", sub: "Ground rules, big ideas, real talk", pos: "center 40%" },
  ];
  let slideTimer = null;

  function programCard(p, { selectable = false, selected = false, grade = null } = {}) {
    const left = YBL.spotsLeft(p.id), pct = Math.min(100, Math.round((YBL.enrolled(p.id) / p.capacity) * 100));
    const fam = p.audience === "family";
    const open = YBL.isOpen(p);
    const mismatch = selectable && !fam && open && grade != null && (grade < p.gradeMin || grade > p.gradeMax);
    const inner = `
      <div class="ico">${p.icon}</div>
      <h3>${e(p.name)}</h3>
      <div class="meta">${fam ? `${e(YBL.navLabel("family-services"))} · Parents &amp; guardians` : e(YBL.categoryLabel(p.category)) + " · Grades " + e(p.grades)}</div>
      ${p.tracks ? `<div class="tracks">${p.tracks.map((t) => `<span><b>${e(t.name)}</b> ${e(t.grades)}</span>`).join("")}</div>` : ""}
      <p>${e(p.desc)}</p>
      ${open && fam ? `<div class="foot"><span class="open-tag">Open · sign up anytime</span></div>`
        : open ? `<div class="foot"><span class="muted" style="font-size:.8rem">${YBL.pretty(p.start)} – ${YBL.pretty(p.end)}</span><span class="spots ${left <= 5 ? "low" : ""}">${left ? `${left} spots left` : "Waitlist"}</span></div>
      <div class="fill"><i style="width:${pct}%"></i></div>` : `<div class="foot"><span class="closed-tag">Registration closed</span><span class="muted" style="font-size:.8rem">Next season coming soon</span></div>`}
      ${mismatch ? `<div class="warn">Heads up: designed for grades ${e(p.grades)}</div>` : ""}`;
    const thumb = YBL.publicImages(p)[0];
    const cover = selectable ? "" : `<button type="button" class="prog-cover" data-details="${p.id}" aria-label="View ${e(p.name)} details">${thumb ? `<img src="${thumb.src}" alt="" loading="lazy" style="object-position:${YBL.focus(thumb.src)}">` : `<span class="ph-art" style="--c:${p.color}"><span>${p.icon}</span></span>`}</button>`;
    if (selectable) return `<label class="prog selectable ${selected && open ? "on" : ""} ${open ? "" : "is-closed"}" style="--c:${p.color}"><input type="radio" name="programId" value="${p.id}" ${selected && open ? "checked" : ""} ${open ? "" : "disabled"}><span class="tick">✓</span>${inner}<button type="button" class="link-btn details-link" data-details="${p.id}">View details</button></label>`;
    return `<article class="prog has-cover" style="--c:${p.color}">${cover}${inner}<div class="prog-actions"><button type="button" class="btn btn-sm btn-quiet" data-details="${p.id}">View details</button><button type="button" class="icon-btn card-share" data-share-prog="${p.id}" aria-label="Share ${e(p.name)}" title="Share">${SHARE_ICONS.share}</button>${open ? `<a class="btn btn-sm" href="/register?program=${p.id}">${fam ? "Sign up →" : "Register →"}</a>` : `<span class="btn btn-sm btn-quiet is-disabled" aria-disabled="true">Closed</span>`}</div></article>`;
  }

  /* ---------------- Shared: waiver text, signature pad, share menu ---------------- */
  const WAIVER_HTML = `
          <h5>Program Participation Acknowledgement</h5>
          <p>I understand that participation in programs, activities, workshops, events, sports, fitness activities, recreational activities, travel opportunities, mentorship sessions, and community engagement opportunities organized by Young Born Leaders, a fiscally sponsored project of New Sun Rising, may involve physical activity and inherent risks, including but not limited to:</p>
          <ul><li>Physical injury</li><li>Illness</li><li>Accidents during transportation or activities</li><li>Property damage or loss</li><li>Contact with other participants</li><li>Risks associated with athletic or recreational activities</li><li>Other unforeseen risks related to participation</li></ul>
          <p>I voluntarily choose to participate, or allow my child to participate, in these activities with full understanding of these risks.</p>
          <h5>Release of Liability &amp; Hold Harmless Agreement</h5>
          <p>In consideration for participation in Young Born Leaders programming and activities, I, on behalf of myself and/or my child, hereby release, waive, discharge, and hold harmless Young Born Leaders, New Sun Rising, program leaders, staff members, volunteers, independent contractors, community partners, sponsors, affiliates, representatives, and event hosts and facility partners from any and all claims, liabilities, demands, damages, actions, causes of action, costs, or expenses arising from or related to participation in any Young Born Leaders activity or event.</p>
          <p>This includes, but is not limited to, claims related to personal injury, illness, property loss or damage, accidents, negligence of other participants, transportation to and from activities, and sports and recreational participation.</p>
          <p>I understand and agree that Young Born Leaders and New Sun Rising cannot guarantee participant safety and shall not be held responsible except in cases of gross negligence or intentional misconduct.</p>
          <h5>Medical Authorization</h5>
          <p>In the event of an emergency, I authorize Young Born Leaders representatives, staff, volunteers, or partners to seek emergency medical treatment for myself or my child if I cannot be reached immediately.</p>
          <h5>Transportation Permission</h5>
          <p>I understand that some Young Born Leaders activities may involve transportation to off-site locations.</p>
          <h5>Media &amp; Photography Release</h5>
          <p>Young Born Leaders and New Sun Rising may photograph, video record, and use images or recordings for promotional, educational, reporting, social media, website, and outreach purposes without compensation.</p>
          <h5>Code of Conduct</h5>
          <p>Participants are expected to behave respectfully and follow all program rules, safety expectations, and staff instructions. Young Born Leaders reserves the right to remove participants from activities due to unsafe, disruptive, or inappropriate behavior.</p>
`;

  // Draw-to-sign pad. onChange receives a PNG data URL ("" when cleared).
  function attachPad(canvas, initial, onChange) {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * ratio; canvas.height = canvas.offsetHeight * ratio;
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio); ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#0d0d0d";
    if (initial) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, canvas.offsetWidth, canvas.offsetHeight); img.src = initial; }
    let drawing = false, last = null, strokes = 0;
    const pos = (ev) => { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
    canvas.addEventListener("pointerdown", (ev) => { drawing = true; last = pos(ev); canvas.setPointerCapture(ev.pointerId); });
    canvas.addEventListener("pointermove", (ev) => { if (!drawing) return; const p = pos(ev); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; strokes++; });
    const end = () => { if (!drawing) return; drawing = false; if (strokes > 8) onChange(canvas.toDataURL("image/png")); };
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointerleave", end);
    return { clear() { ctx.clearRect(0, 0, canvas.width, canvas.height); strokes = 0; onChange(""); } };
  }

  // Share popover: social networks, text, email, copy, and the phone's native share sheet when available.
  function shareMenu(anchor, { url, title, text }) {
    document.querySelector(".share-pop")?.remove();
    const u = encodeURIComponent(url), t = encodeURIComponent(text), both = encodeURIComponent(`${text} ${url}`);
    const items = [
      ["facebook", "Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
      ["x", "X (Twitter)", `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
      ["whatsapp", "WhatsApp", `https://wa.me/?text=${both}`],
      ["linkedin", "LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
      ["sms", "Text message", `sms:?&body=${both}`],
      ["email", "Email", `mailto:?subject=${encodeURIComponent(title)}&body=${both}`],
    ];
    const pop = document.createElement("div");
    pop.className = "share-pop";
    pop.setAttribute("role", "menu");
    pop.innerHTML = `<b>Share ${e(title)}</b>
      ${navigator.share ? `<button type="button" data-native class="share-native">📲 Share from your phone…</button>` : ""}
      <div class="share-grid">${items.map(([k, l, href]) => `<a role="menuitem" class="sh sh-${k}" href="${href}" ${k === "sms" || k === "email" ? "" : 'target="_blank" rel="noopener"'}><i>${SHARE_ICONS[k]}</i>${l}</a>`).join("")}</div>
      <div class="share-copy"><input class="input" value="${e(url)}" readonly aria-label="Link"><button type="button" class="btn btn-sm" data-copy>Copy</button></div>`;
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect();
    const w = Math.min(320, window.innerWidth - 24);
    pop.style.width = w + "px";
    pop.style.left = Math.max(12, Math.min(r.right - w, window.innerWidth - w - 12)) + "px";
    const below = r.bottom + 8 + pop.offsetHeight < window.innerHeight;
    pop.style.top = (below ? r.bottom + 8 : Math.max(12, r.top - pop.offsetHeight - 8)) + "px";
    const close = (ev) => { if (!ev || (!pop.contains(ev.target) && !anchor.contains(ev.target))) { pop.remove(); document.removeEventListener("pointerdown", close, true); } };
    setTimeout(() => document.addEventListener("pointerdown", close, true), 0);
    pop.addEventListener("click", async (ev) => {
      if (ev.target.closest("[data-copy]")) {
        try { await navigator.clipboard.writeText(url); } catch (x) { $("input", pop).select(); document.execCommand("copy"); }
        toast("Link copied!"); return;
      }
      if (ev.target.closest("[data-native]")) { try { await navigator.share({ title, text, url }); } catch (x) { /* cancelled */ } close(); return; }
      if (ev.target.closest("a")) setTimeout(() => close(), 100);
    });
  }
  const SHARE_ICONS = {
    instagram: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4ZM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM12 2c-2.7 0-3 0-4.1.1C4.3 2.2 2.2 4.3 2.1 7.9 2 9 2 9.3 2 12s0 3 .1 4.1c.1 3.6 2.2 5.7 5.8 5.8 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c3.6-.1 5.7-2.2 5.8-5.8.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.1-3.6-2.2-5.7-5.8-5.8C15 2 14.7 2 12 2Zm0 1.8c2.7 0 3 0 4 .1 2.7.1 3.9 1.4 4 4 .1 1 .1 1.3.1 4s0 3-.1 4c-.1 2.6-1.3 3.9-4 4-1 .1-1.3.1-4 .1s-3 0-4-.1c-2.7-.1-3.9-1.4-4-4-.1-1-.1-1.3-.1-4s0-3 .1-4c.1-2.6 1.3-3.9 4-4 1-.1 1.3-.1 4-.1Z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16.6 2h-3.3v13.4a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.2a6.3 6.3 0 1 0 5.3 6.2V8.6a7.9 7.9 0 0 0 4.4 1.4V6.7a4.5 4.5 0 0 1-4.4-4.7Z"/></svg>',
    youtube: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.4-1.6.5-3.2.5-4.8s-.1-3.2-.5-4.8ZM9.7 15V9l5.8 3-5.8 3Z"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    facebook: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M14 8h3V4h-3c-2.8 0-4 1.8-4 4.3V10H7v4h3v8h4v-8h3l1-4h-4V8.6c0-.4.3-.6.6-.6Z"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.6 14.2c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-2.9-.9-4.8-3.9-5-4.1-.1-.2-1.2-1.6-1.2-3s.8-2.2 1-2.5c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.8-.1 1.4Z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3V9Zm7 0h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.4c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V21h-4V9Z"/></svg>',
    sms: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 1-2Zm3 7a1.3 1.3 0 1 0 0 2.6A1.3 1.3 0 0 0 7 10Zm5 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm5 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z"/></svg>',
    email: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm9 7.2L4 7.3V17h16V7.3l-8 4.9Zm0-2.3L19.3 7H4.7L12 9.9Z"/></svg>',
  };
  const siteURL = (path) => location.origin + String(path).replace(/^#/, "");

  // Email links: many people use Gmail/Outlook in the browser with no mail app set up, so a plain mailto: does nothing.
  // Clicking any email link opens a small menu: mail app, Gmail, Outlook, Yahoo, or copy the address.
  function emailMenu(anchor, href) {
    document.querySelector(".share-pop")?.remove();
    const url = new URL(href);
    const to = decodeURIComponent(url.pathname);
    const subject = url.searchParams.get("subject") || "Young Born Leaders";
    const body = url.searchParams.get("body") || "";
    const q = (k, v) => (v ? `&${k}=${encodeURIComponent(v)}` : "");
    const items = [
      ["email", "Email app", href, ""],
      ["gmail", "Gmail", `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}${q("su", subject)}${q("body", body)}`, "G"],
      ["outlook", "Outlook", `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(to)}${q("subject", subject)}${q("body", body)}`, "O"],
      ["yahoo", "Yahoo Mail", `https://compose.mail.yahoo.com/?to=${encodeURIComponent(to)}${q("subject", subject)}${q("body", body)}`, "Y"],
    ];
    const pop = document.createElement("div");
    pop.className = "share-pop email-pop";
    pop.setAttribute("role", "menu");
    pop.innerHTML = `<b>Email ${e(to)}</b><div class="share-grid">${items.map(([k, l, h, letter]) => `<a role="menuitem" class="sh sh-${k}" href="${e(h)}" ${k === "email" ? "" : 'target="_blank" rel="noopener"'}><i>${letter ? `<span>${letter}</span>` : SHARE_ICONS.email}</i>${l}</a>`).join("")}</div>
      <div class="share-copy"><input class="input" value="${e(to)}" readonly aria-label="Email address"><button type="button" class="btn btn-sm" data-copy>Copy</button></div>`;
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 24);
    pop.style.width = w + "px";
    pop.style.left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 12)) + "px";
    pop.style.top = (r.bottom + 8 + pop.offsetHeight < window.innerHeight ? r.bottom + 8 : Math.max(12, r.top - pop.offsetHeight - 8)) + "px";
    const close = (ev) => { if (!ev || (!pop.contains(ev.target) && !anchor.contains(ev.target))) { pop.remove(); document.removeEventListener("pointerdown", close, true); } };
    setTimeout(() => document.addEventListener("pointerdown", close, true), 0);
    pop.addEventListener("click", async (ev) => {
      if (ev.target.closest("[data-copy]")) { try { await navigator.clipboard.writeText(to); } catch (x) { $("input", pop).select(); document.execCommand("copy"); } toast("Email address copied!"); return; }
      if (ev.target.closest("a")) setTimeout(() => close(), 100);
    });
  }
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest('a[href^="mailto:"]');
    if (!a || a.closest(".email-pop") || ev.metaKey || ev.ctrlKey) return;
    ev.preventDefault();
    emailMenu(a, a.getAttribute("href"));
  });

  /* ---------------- Program details panel ---------------- */
  // Delegated so every program card (landing page or wizard) can open details.
  document.addEventListener("click", (ev) => {
    const sh = ev.target.closest("[data-share-prog]");
    if (sh) { const p = YBL.program(sh.dataset.shareProg); shareMenu(sh, { url: siteURL(`/program/${p.id}`), title: p.name, text: `Check out ${p.name} with Young Born Leaders. Free in Pittsburgh.` }); return; }
    const b = ev.target.closest("[data-details]");
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    openProgram(b.dataset.details, { push: basePage !== null, inWizard: basePage === null && !!document.querySelector("#wz-form") });
  }, true);

  function closeProgram(updateUrl = true) {
    const el = $(".pd-wrap");
    if (!el) return;
    document.removeEventListener("keydown", el._onKey);
    el.remove();
    document.body.style.overflow = "";
    if (updateUrl && location.pathname.startsWith("/program/")) history.replaceState(null, "", pageHash(basePage));
  }

  function openProgram(id, { push = true, inWizard = false } = {}) {
    const p = YBL.program(id);
    if (!p) return;
    closeProgram(false);
    if (push && location.pathname !== `/program/${id}`) history.pushState(null, "", `/program/${id}`);
    const D = p.details || {}, fam = p.audience === "family";
    const photos = YBL.publicPhotos(p);
    // "Inside look" stories (e.g. a past tournament) with their own photos and videos
    const stories = (D.highlights || []).filter((h) => h.show !== false && (YBLMedia.visible(h.media).length || h.summary));
    const left = YBL.spotsLeft(p.id), pct = Math.min(100, Math.round((YBL.enrolled(p.id) / p.capacity) * 100));
    const acct = YBL.currentAccount();
    const evs = YBL.upcomingEvents().filter((x) => x.programs.includes(p.id)).sort((a, b) => a.date.localeCompare(b.date));
    const list = (arr) => (arr && arr.length ? `<ul class="pd-list">${arr.map((x) => `<li>${e(x)}</li>`).join("")}</ul>` : "");
    const wrap = document.createElement("div");
    wrap.className = "pd-wrap";
    wrap.innerHTML = `<div class="pd-bg" data-pd-close></div>
      <article class="pd" role="dialog" aria-modal="true" aria-label="${e(p.name)} details" style="--c:${p.color}">
        <div class="pd-top"><span class="pill plain" style="background:color-mix(in srgb, ${p.color} 14%, white);color:${p.color}">${fam ? "Family services" : e(p.category)}</span><div style="display:flex;gap:8px"><button class="btn btn-sm btn-quiet share-btn" data-pd-share aria-label="Share this program">${SHARE_ICONS.share}Share</button><button class="icon-btn" data-pd-close aria-label="Close">×</button></div></div>
        <div class="pd-scroll">
          <div class="pd-gallery">
            ${photos.length ? YBLMedia.gallery(photos, { name: p.name, color: p.color })
            : `<div class="pd-main ph-art big" style="--c:${p.color}"><span>${p.icon}</span><img class="ph-logo" src="assets/logo-ybl-sm.png" alt=""><em>Photos coming soon</em></div>`}
          </div>
          <div class="pd-body">
            <h2>${e(p.name)}</h2>
            <p class="pd-lead">${e(D.purpose || p.desc)}</p>
            ${stories.length ? `<section class="pd-inside"><h4>Inside look</h4>${YBLMedia.storyCards(stories)}</section>` : ""}
            <div class="pd-facts">
              <div><small>Who it's for</small><b>${fam ? "Parents &amp; families" : p.tracks ? p.tracks.map((t) => `${e(t.name)}: ${e(t.grades)}`).join("<br>") : "Grades " + e(p.grades)}</b></div>
              <div><small>Dates</small><b>${fam && YBL.isOpen(p) ? "Ongoing, year-round" : YBL.isOpen(p) ? `${YBL.pretty(p.start)} – ${YBL.pretty(p.end)}` : "Next season dates coming soon"}</b></div>
              <div><small>Where</small><b>${e(p.site)}</b></div>
              <div><small>Cost</small><b>${e(D.cost || (p.fee ? "$" + p.fee : "Free"))}</b></div>
            </div>
            ${D.activities && D.activities.length ? `<section><h4>What ${fam ? "you'll get" : "they'll do"}</h4>${list(D.activities)}</section>` : ""}
            ${D.outcomes && D.outcomes.length ? `<section><h4>${fam ? "How it helps" : "What they'll gain"}</h4>${list(D.outcomes)}</section>` : ""}
            <section class="pd-grid2">
              ${D.schedule ? `<div><h4>Schedule</h4><p>${e(D.schedule)}</p></div>` : ""}
              ${D.location ? `<div><h4>Location</h4><p>${e(D.location)}</p></div>` : ""}
              ${D.bring ? `<div><h4>What to bring</h4><p>${e(D.bring)}</p></div>` : ""}
              ${D.leaders ? `<div><h4>Led by</h4><p>${e(D.leaders)}</p></div>` : ""}
            </section>
            ${D.partners ? `<section><h4>Partners</h4><div class="pd-partners">${D.partners.split("·").map((x) => `<span>${e(x.trim())}</span>`).join("")}</div></section>` : ""}
            ${evs.length ? `<section><h4>Upcoming events</h4>${evs.map((x) => { const dt = new Date(x.date), going = acct && acct.rsvps.includes(x.id); return `<div class="event"><div class="date"><small>${dt.toLocaleDateString("en-US", { month: "short" })}</small><b>${dt.getDate()}</b></div><div class="info"><b>${e(x.title)}</b><small>${dt.toLocaleDateString("en-US", { weekday: "short" })} ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · ${e(x.place)}</small></div><button class="btn btn-sm ${going ? "btn-green" : "btn-quiet"}" data-pd-rsvp="${x.id}">${going ? "✓ Going" : "RSVP"}</button></div>`; }).join("")}</section>` : ""}
            ${D.faq && D.faq.length ? `<section><h4>Questions</h4>${D.faq.map((f) => `<details class="pd-faq"><summary>${e(f.q)}</summary><p>${e(f.a)}</p></details>`).join("")}</section>` : ""}
          </div>
        </div>
        <footer class="pd-foot">
          ${YBL.isOpen(p) ? `${fam ? `<div class="pd-spots"><b>Open now</b><div class="muted" style="font-size:.8rem">Sign up anytime. No limit on spots.</div></div>` : `<div class="pd-spots"><b class="${left <= 5 ? "low" : ""}">${left ? `${left} spots left` : "Waitlist open"}</b><div class="fill"><i style="width:${pct}%"></i></div></div>`}
          ${inWizard ? `<button class="btn btn-red" data-pd-pick="${p.id}">Choose this program</button>` : `<a class="btn btn-red" href="/register?program=${p.id}">${fam ? "Sign up" : "Register"} →</a>`}`
          : `<div class="pd-spots"><b>Registration closed</b><div class="muted" style="font-size:.8rem">Follow us for the next season</div></div><a class="btn btn-red" href="${e(igLink(isLeague(p)).url)}" target="_blank" rel="noopener">Follow ${e(igLink(isLeague(p)).h)}</a>`}
        </footer>
      </article>`;
    document.body.appendChild(wrap);
    document.body.style.overflow = "hidden";
    const pd = $(".pd", wrap);
    YBLMedia.wireGallery(wrap, photos, { name: p.name });
    $("[data-pd-close]", pd).focus();
    wrap._onKey = (ev) => { if (ev.key === "Escape" && !document.querySelector(".modal-bg")) closeProgram(); };
    document.addEventListener("keydown", wrap._onKey);
    wrap.addEventListener("click", async (ev) => {
      const t = ev.target;
      if (t.closest("[data-pd-close]")) return closeProgram();
      const st = t.closest("[data-story]");
      if (st) { YBLMedia.openStory(stories[+st.dataset.story], { color: p.color }); return; }
      if (t.closest("[data-pd-share]")) {
        shareMenu(t.closest("[data-pd-share]"), { url: siteURL(`/program/${p.id}`), title: p.name, text: `Check out ${p.name} with Young Born Leaders. ${fam ? "Free family services in Pittsburgh." : "Free youth program in Pittsburgh."}` });
        return;
      }
      const rs = t.closest("[data-pd-rsvp]");
      if (rs) {
        const a = YBL.currentAccount();
        if (!a) { closeProgram(false); go(`/account?rsvp=${rs.dataset.pdRsvp}`); return; }
        const set = new Set(a.rsvps); set.has(rs.dataset.pdRsvp) ? set.delete(rs.dataset.pdRsvp) : set.add(rs.dataset.pdRsvp);
        YBL.updateAccount({ rsvps: [...set] });
        const on = set.has(rs.dataset.pdRsvp);
        rs.classList.toggle("btn-green", on); rs.classList.toggle("btn-quiet", !on); rs.textContent = on ? "✓ Going" : "RSVP";
        toast(on ? "You're on the list! 🎉" : "RSVP removed.");
        return;
      }
      const pick = t.closest("[data-pd-pick]");
      if (pick) {
        const radio = document.querySelector(`#wz-form input[name="programId"][value="${pick.dataset.pdPick}"]`);
        closeProgram(false);
        if (radio) { radio.checked = true; radio.dispatchEvent(new Event("change", { bubbles: true })); toast(`${p.name} selected`); }
      }
    });
  }

  function eventCard(ev, acct) {
    const dt = new Date(ev.date), going = acct && acct.rsvps.includes(ev.id);
    const p = YBL.program(ev.programs.find((x) => x !== "all")) || null;
    return `<div class="ev-card" style="--c:${p ? p.color : "var(--red)"}"><div class="date"><small>${dt.toLocaleDateString("en-US", { month: "short" })}</small><b>${dt.getDate()}</b></div><div class="info"><b>${e(ev.title)}</b><small>${dt.toLocaleDateString("en-US", { weekday: "short" })} ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · ${e(ev.place)}</small><span class="ev-tag"><i style="background:${p ? p.color : "var(--red)"}"></i>${p ? e(p.name) : "All families"}</span></div><button class="btn btn-sm ${going ? "btn-green" : ""}" data-rsvp-home="${ev.id}">${going ? "✓ Going" : "RSVP"}</button></div>`;
  }

  function home() {
    const youthOpen = YBL.programs("youth").some((p) => YBL.isOpen(p));
    const acct = YBL.currentAccount();
    const famEvents = YBL.upcomingEvents().filter((ev) => ev.open || ev.programs.includes("all")).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    main.innerHTML = `${window.YBLSite ? window.YBLSite.campaignBand() : ""}
      <div class="stripe-red"><span>${YBL.programs("youth").some((p) => YBL.isOpen(p)) ? "Registration is open · All programs are free" : `Youth registration opens soon · ${e(YBL.navLabel("family-services"))} are open now`}</span><span class="stripe-q">Questions? <a href="mailto:${e(YBL.site().contact.email)}?subject=${encodeURIComponent("Question for Young Born Leaders")}">${e(YBL.site().contact.email)}</a></span></div>
      <section class="hero">
        <div class="hero-bg" aria-hidden="true">${SLIDES.map((sl, i) => `<img src="${sl.src}" alt="" class="${i === 0 ? "on" : ""}">`).join("")}</div>
        <div class="wrap">
          <div class="hero-copy">
            <img class="hero-logo" src="assets/logo-ybl.png" alt="Young Born Leaders logo">
            <span class="kicker">YBL · Shaping tomorrow's leaders</span>
            <h1>Influence the <span>culture</span>.<br>Change the <em>world</em>.</h1>
            <p class="lead">Leadership, academics and athletics for Pittsburgh youth, plus support for their families.</p>
            <div class="cta"><a class="btn btn-red" href="/account">Register now</a><a class="btn btn-green" href="/account?for=adult">Parents: family services</a></div>
            <p class="cta-note">Parents register their kids. Young leaders 13+ can sign up themselves.</p>
          </div>
          <div class="showcase" aria-roledescription="carousel" aria-label="Moments from Young Born Leaders">
            <div class="frame">
              ${SLIDES.map((sl, i) => `<figure class="slide ${i === 0 ? "on" : ""}" aria-hidden="${i !== 0}"><img src="${sl.src}" alt="${e(sl.cap)}: ${e(sl.sub)}" style="object-position:${sl.pos}" ${i > 1 ? 'loading="lazy"' : ""}><figcaption><b>${e(sl.cap)}</b><span>${e(sl.sub)}</span></figcaption></figure>`).join("")}
              <button class="sl-nav prev" aria-label="Previous photo">‹</button><button class="sl-nav next" aria-label="Next photo">›</button>
            </div>
            <div class="dots">${SLIDES.map((_, i) => `<button class="${i === 0 ? "on" : ""}" data-sl="${i}" aria-label="Show photo ${i + 1}"></button>`).join("")}</div>
          </div>
        </div>
      </section>
      <div class="tricolor"></div>

      <section class="stats-band"><div class="wrap stats">${YBL.site().stats.map((x) => `<div><b>${e(YBL.statValue(x))}</b><span>${e(x.label)}</span></div>`).join("")}</div></section>

      <section class="section wrap split">
        <div><span class="kicker">Who we are</span><h2>Shaping tomorrow's leaders</h2>
          <p class="lead-dark">Young Born Leaders (YBL) empowers natural-born leaders while cultivating the next generation of rising leaders through mentorship, education, sports, and community engagement.</p>
          <div class="mini-values">${(window.YBLSite ? YBLSite.VALUES : []).map((v) => `<div><i>${v.icon}</i><b>${v.t}</b></div>`).join("")}</div>
          <div class="cta" style="margin-top:20px"><a class="btn" href="/about">Our story</a><a class="btn btn-quiet" href="/programs">All programs</a></div>
        </div>
        <div class="photo-mosaic"><img class="pm-tall" src="assets/photos/home-community-tent.jpg" alt="Young Bantu Leaders youth at their community table in Northview Heights" style="object-position:68% 40%" loading="lazy"><img src="assets/photos/home-ybl-day.jpg" alt="YBL Day: youth and families gathered at the open field" style="object-position:center 55%" loading="lazy"><img src="assets/photos/home-allegheny-presenters.jpg" alt="YBL youth after presenting at Allegheny College" style="object-position:center 35%" loading="lazy"></div>
      </section>

      <section class="section wrap" id="programs">
        <div class="section-head"><div><span class="kicker">For young leaders</span><h2>Youth programs</h2></div><p class="muted" style="max-width:420px;margin:0">${youthOpen ? "Free for members. Spots are limited." : "Registration is closed for now. The next season is coming soon."}</p></div>
        <div class="programs">${YBL.programs("youth").map((p) => programCard(p)).join("")}</div>
        <div class="section-more"><a class="btn" href="/programs">See all programs</a>${youthOpen ? `<a class="btn btn-red" href="/account">Register now</a>` : `<a class="btn btn-red" href="${e(igLink().url)}" target="_blank" rel="noopener">Follow ${e(igLink().h)} for updates</a>`}</div>
      </section>

      <section class="section" id="families">
        <div class="family-band"><div class="wrap">
          <div class="section-head"><div><span class="kicker">For parents &amp; guardians</span><h2>${e(YBL.navLabel("family-services"))}</h2></div><p style="max-width:440px;margin:0;color:rgba(255,255,255,.75)">Resources, guidance and community for parents, guardians and families.</p></div>
          <div class="programs">${YBL.programs("family").map((p) => programCard(p)).join("")}</div>
          ${famEvents.length ? `<div class="ev-head"><h3 style="color:#fff;margin:0">Upcoming family events</h3><a href="/events" class="muted-light" style="font-size:.85rem">All events →</a></div>
          <div class="ev-grid">${famEvents.map((ev) => eventCard(ev, acct)).join("")}</div>` : ""}
          <div class="section-more"><a class="btn btn-green" href="/family-services">Explore ${e(YBL.navLabel("family-services"))}</a><a class="btn btn-ghost-light" href="/account?for=adult">Parents: sign up</a></div>
        </div></div>
      </section>

      ${window.YBLSite && YBL.site().testimonials.length ? `<section class="section wrap"><div class="section-head"><div><span class="kicker">Member stories</span><h2>Overcoming barriers together</h2></div></div>${YBLSite.testimonial(YBL.site().testimonials[0])}${(() => { const n = YBL.site().testimonials.length, share = YBLSite.openForm && YBLSite.openForm("testimonials"); return `<div class="section-more"><a class="btn" href="/stories">${n > 1 ? `Read all ${n} member stories` : "Read member stories"}</a>${share ? `<a class="btn btn-quiet" href="/${e(share.form.slug)}">Share your story</a>` : ""}</div>`; })()}</section>` : ""}

      <section class="section wrap"><div class="section-head"><div><span class="kicker">Get involved</span><h2>Support tomorrow's leaders</h2></div><p class="muted" style="max-width:420px;margin:0">100% of donations go to our youth.</p></div>
        <div class="ways">
          <a class="way" href="/donate"><i>♥</i><h3>Donate</h3><p>Give securely through New Sun Rising.</p><span>Give →</span></a>
          <a class="way" href="/volunteer"><i>✋</i><h3>Volunteer</h3><p>Tutor, mentor, coach or help at events.</p><span>Volunteer →</span></a>
          <a class="way" href="/get-involved?to=partner"><i>🤝</i><h3>Partner</h3><p>Sponsor a team or host a workshop.</p><span>Partner →</span></a>
        </div>
      </section>

      <section class="partner-band"><div class="wrap partner-band-inner"><span class="kicker">Partners &amp; sponsors</span>${window.YBLSite ? YBLSite.partnersStrip() : ""}<a class="partner-band-cta" href="/get-involved?to=partner">Become a partner →</a></div></section>`;
    startSlides();
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-rsvp-home]");
    if (!b) return;
    const id = b.dataset.rsvpHome, a = YBL.currentAccount();
    if (!a) { go(`/account?rsvp=${id}`); return; }
    const set = new Set(a.rsvps); set.has(id) ? set.delete(id) : set.add(id);
    YBL.updateAccount({ rsvps: [...set] });
    toast(set.has(id) ? "You're on the list! See you there. 🎉" : "RSVP removed.");
    $$(`[data-rsvp-home="${id}"]`).forEach((x) => { x.classList.toggle("btn-green", set.has(id)); x.textContent = set.has(id) ? "✓ Going" : "RSVP"; });
  });

  function startSlides() {
    clearInterval(slideTimer);
    const slides = $$(".showcase .slide"), dots = $$(".showcase .dots button"), bgs = $$(".hero-bg img");
    if (!slides.length) return;
    let i = 0;
    const show = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => { s.classList.toggle("on", k === i); s.setAttribute("aria-hidden", k !== i); });
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
      bgs.forEach((b, k) => b.classList.toggle("on", k === i));
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = () => { clearInterval(slideTimer); if (!reduce) slideTimer = setInterval(() => { if (!document.querySelector(".showcase")) return clearInterval(slideTimer); show(i + 1); }, 5000); };
    dots.forEach((d) => (d.onclick = () => { show(+d.dataset.sl); play(); }));
    $(".showcase .prev").onclick = () => { show(i - 1); play(); };
    $(".showcase .next").onclick = () => { show(i + 1); play(); };
    const box = $(".showcase");
    box.onmouseenter = () => clearInterval(slideTimer);
    box.onmouseleave = play;
    let x0 = null;
    box.addEventListener("touchstart", (ev) => (x0 = ev.touches[0].clientX), { passive: true });
    box.addEventListener("touchend", (ev) => { if (x0 == null) return; const dx = ev.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { show(i + (dx < 0 ? 1 : -1)); play(); } x0 = null; });
    play();
  }

  /* ---------------- Account ---------------- */
  function account(params) {
    const rsvp = params.get("rsvp"), forWho = params.get("for");
    const nx = params.get("next") || "";
    const next = rsvp ? "/dashboard" : /^\/(?!\/)/.test(nx) ? nx : params.get("program") ? `/register?program=${params.get("program")}` : forWho ? `/register?for=${forWho}` : null;
    const afterAuth = () => {
      if (rsvp) { const a = YBL.currentAccount(); YBL.updateAccount({ rsvps: [...new Set([...a.rsvps, rsvp])] }); const ev = YBL.events().find((x) => x.id === rsvp); setTimeout(() => toast(`RSVP confirmed${ev ? ": " + ev.title : ""} 🎉`), 50); }
    };
    if (YBL.currentAccount() && params.get("mode") !== "signin") { afterAuth(); go(next || "/register"); return; }
    let mode = params.get("mode") === "signin" ? "signin" : "create";
    let role = forWho === "self" ? "participant" : "parent";
    main.innerHTML = `
      <section class="auth">
        <div class="auth-side">
          <img src="assets/logo-ybl.png" alt="" style="width:110px;margin-bottom:22px">
          <span class="kicker">Family account</span>
          <h2 style="color:#fff">One account.<br>Your whole family.</h2>
          ${rsvp ? `<div class="encourage" style="margin:6px 0 4px">Create an account or sign in to confirm your RSVP${(() => { const ev = YBL.events().find((x) => x.id === rsvp); return ev ? ` for <b>${e(ev.title)}</b>` : ""; })()}.</div>` : ""}
          <ul>
            <li><i>✓</i><span><b>Register your kids, yourself, or both</b> without retyping family info</span></li>
            <li><i>✓</i><span><b>Family services for parents</b>: food assistance, resources &amp; workshops</span></li>
            <li><i>✓</i><span><b>Save &amp; finish later</b>: your progress is saved automatically</span></li>
            <li><i>✓</i><span><b>Sign waivers online</b> and download your registration summary</span></li>
            <li><i>✓</i><span><b>Stay in the loop</b> with events, RSVPs and program updates</span></li>
          </ul>
        </div>
        <div class="auth-main"><div class="auth-card card pad">
          <div class="tabs" role="tablist"><button data-m="create">Create account</button><button data-m="signin">Sign in</button></div>
          <div id="auth-form"></div>
        </div></div>
      </section>`;
    const draw = () => {
      $$(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.m === mode));
      $("#auth-form").innerHTML = mode === "create" ? `
        <h3>Create your account</h3><p class="muted">Who's signing up?</p>
        <div class="form-error hidden"></div>
        <form class="grid g2" novalidate>
          <div class="role-pick span2" role="radiogroup" aria-label="Account type">
            <label class="${role === "parent" ? "on" : ""}"><input type="radio" name="role" value="parent" ${role === "parent" ? "checked" : ""}><b>Parent / guardian</b><small>Register my kids and/or myself</small></label>
            <label class="${role === "participant" ? "on" : ""}"><input type="radio" name="role" value="participant" ${role === "participant" ? "checked" : ""}><b>Young leader</b><small>I'm 13+ and signing myself up</small></label>
          </div>
          <label class="field"><span>First name <em>*</em></span><input class="input" name="first" autocomplete="given-name" required></label>
          <label class="field"><span>Last name <em>*</em></span><input class="input" name="last" autocomplete="family-name" required></label>
          <label class="field span2"><span>Email <em>*</em></span><input class="input" name="email" type="email" autocomplete="email" required><div class="err">Enter a valid email address</div></label>
          <label class="field ${role === "participant" ? "" : "span2"}"><span>Mobile phone <em>*</em></span><input class="input" name="phone" type="tel" autocomplete="tel" data-phone required><div class="err">Enter a 10-digit phone number</div></label>
          ${role === "participant" ? `<label class="field"><span>Date of birth <em>*</em></span><input class="input" name="dob" type="date" max="${new Date().toISOString().slice(0, 10)}" required><div class="err">You must be 13 or older to create your own account. Ask a parent or guardian to sign you up.</div></label>` : ""}
          <label class="field span2"><span>Create password <em>*</em></span><input class="input" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="8+ characters, a number &amp; a symbol"><div class="err">Use at least 8 characters, a number and a special character</div></label>
          <label class="check span2"><input type="checkbox" name="terms" required><span style="font-size:.88rem">${role === "participant" ? "I agree to receive program updates. If I'm under 18, I understand my parent/guardian must also sign my waiver." : "I'm a parent/legal guardian or an adult 18+, and I agree to receive program communications."}</span></label>
          <button class="btn btn-red span2" type="submit">Create account &amp; continue →</button>
        </form>` : `
        <h3>Welcome back</h3><p class="muted">Sign in to continue a registration or view your family dashboard.</p>
        <div class="form-error hidden"></div>
        <form class="grid" novalidate>
          <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" required></label>
          <label class="field"><span>Password</span><input class="input" name="password" type="password" autocomplete="current-password" required></label>
          <button class="btn btn-red" type="submit">Sign in →</button>
          <a href="/forgot-password" style="text-align:center;font-size:.9rem">Forgot your password?</a>
        </form>`;
      const form = $("#auth-form form"), err = $("#auth-form .form-error");
      wirePhones(form);
      $$('input[name="role"]', form).forEach((r) => (r.onchange = () => {
        const keep = Object.fromEntries(["first", "last", "email", "phone"].map((k) => [k, form[k].value]));
        role = r.value; draw();
        const f2 = $("#auth-form form"); Object.entries(keep).forEach(([k, v]) => (f2[k].value = v));
      }));
      if (mode === "create") YBL.passwordMeter(form.password);
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        err.classList.add("hidden");
        const d = Object.fromEntries(new FormData(form));
        try {
          if (mode === "create") {
            let ok = true;
            const mark = (name, bad) => { form[name].closest(".field, .check").classList.toggle("invalid", bad); if (bad) ok = false; };
            mark("first", !d.first.trim()); mark("last", !d.last.trim());
            mark("email", !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)); mark("phone", d.phone.replace(/\D/g, "").length !== 10);
            mark("password", !YBL.passwordCheck(d.password).ok); mark("terms", !d.terms);
            if (role === "participant") mark("dob", !d.dob || YBL.age(d.dob) < 13);
            if (!ok) throw new Error("Please fix the highlighted fields.");
            await YBL.createAccount({ ...d, role, next: next || "" });
            toast(`Welcome to the YBL family, ${d.first}! 🎉`);
          } else {
            await YBL.signIn(d.email, d.password);
            toast("Signed in. Welcome back!");
          }
          afterAuth();
          // staff signing in on the main site go to the console instead of the registration wizard
          if (!next && YBL.isStaff() && !YBL.familyRegistrations(YBL.currentAccount().email).length) { location.href = "/admin.html"; return; }
          if (!next && mode === "create" && role === "participant") { go("/register?for=self"); return; }
          if (!next && mode === "create") { go("/dashboard?welcome=1"); return; }
          go(next || (mode === "create" || !YBL.familyRegistrations(YBL.currentAccount().email).length ? "/register" : "/dashboard"));
        } catch (x) { if (x.confirm) { checkEmail(x.email); return; } err.textContent = x.message; err.classList.remove("hidden"); }
      };
    };
    $$(".tabs button").forEach((b) => (b.onclick = () => { mode = b.dataset.m; draw(); }));
    draw();
  }

  function wirePhones(root) {
    $$("[data-phone]", root).forEach((i) => i.addEventListener("input", () => { i.value = YBL.formatPhone(i.value); }));
  }

  /* ---------------- Registration wizard ---------------- */
  const STEPS = [
    { key: "program", label: "Program", title: "Pick a program", sub: "Choose the program this young leader is joining. You can register siblings afterward." },
    { key: "participant", label: "Participant", title: "About the participant", sub: "Tell us about the young leader you're registering." },
    { key: "family", label: "Family", title: "Parent / guardian & emergency", sub: "Who should we contact, and who can we call in an emergency?" },
    { key: "health", label: "Health & Needs", title: "Health, transportation & support", sub: "This helps us keep everyone safe and connect your family to resources. It stays confidential." },
    { key: "agreements", label: "Waiver", title: "Waiver, consent & signature", sub: "Please review the Participation Waiver, Release of Liability & Media Consent." },
    { key: "review", label: "Review", title: "Review & submit", sub: "Almost there! Double-check everything below." },
  ];
  const REQ_YOUTH = {
    program: ["regFor", "programId", "returning"],
    participant: ["p.first", "p.last", "p.dob", "p.gender", "p.grade", "p.school", "p.addr1", "p.city", "p.state", "p.zip"],
    family: ["g.first", "g.last", "g.email", "g.phone", "em.name", "em.phone", "em.relationship"],
    health: ["transport"],
    agreements: ["agreeWaiver", "agreeMedical", "agreeConduct", "agreeAge", "transportPermission", "mediaConsent", "sigName", "signature"],
    review: [],
  };
  // Parents/guardians registering themselves for family services
  const REQ_ADULT = {
    program: ["regFor", "programId", "returning"],
    participant: ["p.first", "p.last", "p.dob", "p.gender", "p.phone", "p.email", "p.addr1", "p.city", "p.state", "p.zip", "h.size", "h.children"],
    family: ["em.name", "em.phone", "em.relationship"],
    health: ["transport"],
    agreements: ["agreeWaiver", "agreeMedical", "agreeConduct", "agreeAge", "transportPermission", "mediaConsent", "sigName", "signature"],
    review: [],
  };
  // One draft per participant, saved to the account (cloud) so families can finish on any device
  const draftKeyOf = (d) => (d.childId ? "child:" + d.childId : d.regFor === "self" ? "self" : d.regFor === "adult" ? "adult" : "new");
  const newest = (list) => list.slice().sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))[0];
  // Is this registration for that child profile? (childId when we have it, else same first name + birthday)
  const sameKid = (r, c) => r.type !== "adult" && (r.childId ? r.childId === c.id : (r.participant.first || "").toLowerCase() === (c.first || "").toLowerCase() && (!c.dob || !r.participant.dob || r.participant.dob === c.dob));

  function register(params) {
    const acct = YBL.currentAccount();
    if (!acct) { go("/account" + (params.get("program") ? `?program=${params.get("program")}` : params.get("for") ? `?for=${params.get("for")}` : "")); return; }
    const isParticipant = acct.role === "participant";
    const acctAge = acct.dob ? YBL.age(acct.dob) : null;
    const regs = YBL.familyRegistrations(acct.email);
    const child = params.get("child") && (acct.children || []).find((c) => c.id === params.get("child"));
    const progParam = params.get("program") && YBL.program(params.get("program"));
    // Older builds kept one draft in localStorage: move it over (without the drawn signature)
    try {
      const legacy = JSON.parse(localStorage.getItem(`ybl_draft_${acct.email}`) || "null");
      localStorage.removeItem(`ybl_draft_${acct.email}`);
      if (legacy && legacy.step != null) { delete legacy.signature; delete legacy.gSignature; legacy.skip = []; YBL.saveDraft(draftKeyOf(legacy), legacy); }
    } catch (x) { /* none */ }
    const drafts = YBL.drafts();
    const forP = params.get("for");
    let key = child ? "child:" + child.id
      : params.get("resume") && drafts[params.get("resume")] ? params.get("resume")
      : forP === "adult" || (progParam && progParam.audience === "family") ? "adult"
      : forP === "self" || (isParticipant && !(acctAge >= 18 && forP === "adult")) ? "self"
      : forP === "youth" || progParam ? "new" : null;
    if (!key) { const recent = Object.entries(drafts).sort((a, b) => (b[1].at || 0) - (a[1].at || 0))[0]; key = recent ? recent[0] : "new"; }
    let d = drafts[key] ? JSON.parse(JSON.stringify(drafts[key])) : null;
    const fresh = !d;
    const prior = newest(regs.filter((r) => r.accountEmail === acct.email || r.familyEmail === acct.email));

    // regFor: "youth" = my child, "self" = a young leader registering themselves, "adult" = parent family services
    const setAudience = (who) => {
      if (d.regFor === who) return;
      const was = d.regFor;
      d.regFor = who;
      const p = YBL.program(d.programId);
      if (p && (p.audience || "youth") !== (who === "adult" ? "family" : "youth")) d.programId = "";
      const me = { "p.first": acct.first, "p.last": acct.last, "p.phone": acct.phone, "p.email": acct.email };
      const parentFromAcct = { "g.first": acct.first, "g.last": acct.last, "g.email": acct.email, "g.phone": acct.phone };
      if (who === "adult") Object.assign(d, me, { "p.grade": "", "p.school": "" });
      if (who === "self") {
        Object.assign(d, me, { "p.dob": acct.dob || d["p.dob"] || "" });
        if (d["g.email"] === acct.email) Object.assign(d, { "g.first": "", "g.last": "", "g.email": "", "g.phone": "" });
      }
      if (who === "youth") {
        if (was === "self" || was === "adult" || (d["p.first"] === acct.first && d["p.last"] === acct.last)) Object.assign(d, { "p.first": "", "p.dob": "", "p.phone": "", "p.email": "" });
        if (!isParticipant && !d["g.email"]) Object.assign(d, parentFromAcct);
      }
    };
    // Copy everything we already know about a participant from one of their earlier registrations
    const fillFrom = (r) => {
      const P = r.participant || {}, G = r.guardian || {}, G2 = r.guardian2 || {}, EM = r.emergency || {}, H = r.health || {}, A = r.agreements || {};
      Object.assign(d, {
        "p.first": P.first, "p.last": P.last, "p.dob": P.dob, "p.gender": P.gender, "p.race": P.race || "", "p.phone": P.phone || "", "p.email": P.email || "",
        "p.addr1": P.addr1, "p.addr2": P.addr2 || "", "p.city": P.city, "p.state": P.state, "p.zip": P.zip,
        "em.name": EM.name, "em.phone": EM.phone, "em.relationship": EM.relationship,
        "g2.first": G2.first || "", "g2.last": G2.last || "", "g2.email": G2.email || "", "g2.phone": G2.phone || "",
        allergies: H.allergies || "", insurance: H.insurance || "", transport: r.transport ? "yes" : "no", heardFrom: r.heardFrom || "", needs: [...(r.needs || [])], needsOther: r.needsOther || "",
        transportPermission: A.transportPermission ? "yes" : "no", mediaConsent: A.mediaConsent ? "yes" : "no", returning: "yes",
      });
      if (r.type === "adult") Object.assign(d, { "h.size": (r.household || {}).size || "", "h.children": (r.household || {}).children || "" });
      else Object.assign(d, { "p.grade": P.grade, "p.school": P.school });
      if (r.type !== "adult" && G.email && G.email !== acct.email) Object.assign(d, { "g.first": G.first, "g.last": G.last, "g.email": G.email, "g.phone": G.phone });
    };

    if (fresh) {
      d = { step: 0, "p.state": "PA", "p.city": "Pittsburgh", "g.first": acct.first, "g.last": acct.last, "g.email": acct.email, "g.phone": acct.phone, needs: [], skip: [] };
      if (prior) Object.assign(d, { // siblings and new programs: reuse family details
        "p.addr1": prior.participant.addr1, "p.addr2": prior.participant.addr2, "p.city": prior.participant.city, "p.state": prior.participant.state, "p.zip": prior.participant.zip, "p.last": prior.participant.last,
        "g2.first": (prior.guardian2 || {}).first || "", "g2.last": (prior.guardian2 || {}).last || "", "g2.email": (prior.guardian2 || {}).email || "", "g2.phone": (prior.guardian2 || {}).phone || "",
        "em.name": prior.emergency.name, "em.phone": prior.emergency.phone, "em.relationship": prior.emergency.relationship, heardFrom: prior.heardFrom, needs: [...(prior.needs || [])], needsOther: prior.needsOther,
      });
      // A young leader's next registration: their parent/guardian carries over too
      if (prior && prior.type === "self" && prior.guardian.email !== acct.email) Object.assign(d, { "g.first": prior.guardian.first, "g.last": prior.guardian.last, "g.email": prior.guardian.email, "g.phone": prior.guardian.phone });
    }
    if (progParam && YBL.isOpen(progParam)) { setAudience(progParam.audience === "family" ? "adult" : key === "self" ? "self" : "youth"); d.programId = progParam.id; }
    else if (child || key === "new" && forP === "youth") setAudience("youth");
    else if (key === "adult") setAudience("adult");
    else if (key === "self") setAudience("self");
    // "Add Child" profiles from the family dashboard
    if (child) {
      d.childId = child.id;
      if (fresh) {
        const known = newest(regs.filter((r) => sameKid(r, child)));
        if (known) { fillFrom(known); d.known = true; }
        Object.assign(d, { "p.first": child.first, "p.last": child.last, "p.dob": child.dob || d["p.dob"] || "" });
        ["gender", "grade", "school", "race", "allergies"].forEach((k) => { if (child[k]) d[k === "allergies" ? "allergies" : "p." + k] = child[k]; });
      }
    }
    if (fresh && (key === "self" || key === "adult")) {
      // a teen's own earlier sign-ups, or (after activating a parent's invite) what their parent entered for them
      const known = newest(regs.filter((r) => r.accountEmail === acct.email && r.type === (key === "adult" ? "adult" : "self")))
        || (key === "self" ? newest(regs.filter((r) => r.participantAccount === acct.email)) : null);
      if (known) { fillFrom(known); d.known = true; if (key === "self") Object.assign(d, { "p.first": acct.first, "p.last": acct.last }); }
    }

    const adult = () => d.regFor === "adult";
    const selfReg = () => d.regFor === "self";
    const minorSelf = () => selfReg() && (!d["p.dob"] || YBL.age(d["p.dob"]) < 18);
    const reqMap = () => {
      if (adult()) return REQ_ADULT;
      if (!selfReg()) return REQ_YOUTH;
      return {
        ...REQ_YOUTH,
        family: minorSelf() ? REQ_YOUTH.family : ["em.name", "em.phone", "em.relationship"],
        agreements: [...REQ_YOUTH.agreements, ...(minorSelf() ? ["guardianMode", ...(d.guardianMode === "now" ? ["gSigName", "gSignature"] : [])] : [])],
      };
    };
    // The chosen program's own questions (Admin → Programs → edit → Questions); answers live in d["q.<id>"]
    const progQs = () => ((((YBL.program(d.programId) || {}).details) || {}).questions || []).filter((q) => q && q.id && q.label);
    const qReq = () => progQs().filter((q) => q.required).map((q) => "q." + q.id);
    const req = (k) => (k === "program" ? [...reqMap().program, ...qReq()] : reqMap()[k]);
    const allReq = () => [...Object.values(reqMap()).flat(), ...qReq()];
    const steps = () => STEPS.map((s) => adult() ? ({
      program: { ...s, sub: "Pick the family service you'd like to join." },
      participant: { ...s, label: "About you", title: "About you & your household", sub: "Tell us about yourself and who lives in your home so we can plan support." },
      family: { ...s, label: "Emergency", title: "Emergency contact", sub: "Who can we call in an emergency during an event?" },
      health: { ...s, sub: "Let us know what would help your family most. It stays confidential." },
    }[s.key] || s) : selfReg() ? ({
      program: { ...s, sub: "Pick the program you want to join." },
      participant: { ...s, label: "About you", title: "About you", sub: "Tell us a little about yourself." },
      family: { ...s, label: minorSelf() ? "Parent/guardian" : "Emergency", title: minorSelf() ? "Your parent/guardian & emergency contact" : "Emergency contact", sub: minorSelf() ? "Since you're under 18, we need a parent or guardian. We'll email them to sign your waiver." : "Who can we call in an emergency?" },
      health: { ...s, sub: "This helps us keep you safe and connect your family to resources. It stays confidential." },
      agreements: { ...s, sub: minorSelf() ? "Read the waiver and sign. Because you're under 18, a parent/guardian signs too." : s.sub },
      review: { ...s, sub: "Almost there! Check everything below." },
    }[s.key] || s) : (s.key === "program" ? { ...s, sub: d.childId ? `Choose a program for ${d["p.first"] || "your child"}.` : s.sub } : s));
    // Steps we already have complete answers for are skipped (the review step lists them with Edit)
    const flow = () => steps().filter((s) => !(d.skip || []).includes(s.key));

    const persist = () => {
      const k = draftKeyOf(d);
      if (k !== key) { YBL.saveDraft(key, null); key = k; }
      d.at = Date.now();
      const { signature, gSignature, ...keep } = d; // drawn signatures are never stored in a draft
      YBL.saveDraft(key, keep);
      const s = $(".saved"); if (s) s.textContent = "Saved " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    };
    const filled = (k) => { const v = d[k]; return v != null && String(v).trim() !== "" && v !== false; };
    if (fresh) {
      d.skip = [];
      const complete = (k) => req(k).every((x) => validField(x));
      if (d.known) ["participant", "health"].forEach((k) => complete(k) && d.skip.push(k));
      if (d.regFor && complete("family")) d.skip.push("family");
    }
    if (d.step >= flow().length) d.step = flow().length - 1;
    const percent = () => {
      const f = flow(), cur = f[d.step] || f[0], r = req(cur.key);
      const part = cur.key === "review" ? 1 : r.length ? r.filter(filled).length / r.length : 0;
      return Math.min(100, Math.round(((d.step + part) / f.length) * 100));
    };

    main.innerHTML = `
      <div class="wizard-top"><div class="wrap">
        <div class="progress-row"><h2 id="wz-title"></h2><span class="pct" id="wz-pct">0%</span></div>
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i id="wz-bar"></i></div>
        <div class="step-dots" id="wz-dots"></div>
      </div></div>
      <div class="wrap wizard">
        <div class="card pad step-card" id="wz-body"></div>
        <aside class="aside"><div class="card"><h4>Your registration</h4><div id="wz-summary"></div><div class="encourage" id="wz-cheer"></div></div></aside>
      </div>`;

    function updateChrome() {
      const pct = percent(), f = flow();
      $("#wz-pct").textContent = pct + "%";
      $("#wz-bar").style.width = pct + "%";
      $(".bar").setAttribute("aria-valuenow", pct);
      $("#wz-title").textContent = `Step ${d.step + 1} of ${f.length}`;
      $("#wz-dots").innerHTML = f.map((s, i) => `<button type="button" data-i="${i}" class="${i === d.step ? "cur" : i < d.step ? "done" : ""}" ${i > d.step ? "disabled" : ""}><i>${i < d.step ? "✓" : i + 1}</i><span>${s.label}</span></button>`).join("");
      $$("#wz-dots button").forEach((b) => (b.onclick = () => { d.step = +b.dataset.i; persist(); drawStep(); }));
      const p = YBL.program(d.programId);
      const name = [d["p.first"], d["p.last"]].filter(Boolean).join(" ");
      $("#wz-summary").innerHTML = `
        <div class="row"><span>Program</span><span>${p ? e(p.name) : "—"}</span></div>
        <div class="row"><span>Registering</span><span>${d.regFor ? (adult() ? "Myself (family services)" : selfReg() ? "Myself" : "A young leader") : "—"}</span></div>
        <div class="row"><span>Session</span><span>${adult() ? "2026–27" : "Fall 2026"}</span></div>
        <div class="row"><span>${adult() ? "Name" : "Participant"}</span><span>${e(name) || "—"}</span></div>
        ${adult() ? `<div class="row"><span>Household</span><span>${d["h.size"] ? e(d["h.size"]) + " people" : "—"}</span></div>` : `<div class="row"><span>Age / grade</span><span>${d["p.dob"] ? YBL.age(d["p.dob"]) + " yrs" : "—"}${d["p.grade"] ? " · " + e(d["p.grade"]) : ""}</span></div>`}
        <div class="row"><span>Cost</span><span style="color:var(--green-dark)">${p && p.fee ? "$" + p.fee.toFixed(2) : "Free"}</span></div>`;
      const cur = (f[d.step] || {}).key;
      $("#wz-cheer").textContent = {
        program: d.known ? `Welcome back! We saved ${adult() || selfReg() ? "your" : e(d["p.first"] || "their") + "'s"} info, so this is quick.` : "Let's get started! 🚀",
        participant: `Great choice${p ? ": " + p.name : ""}! Now tell us about ${adult() ? "your household" : selfReg() ? "yourself" : "your leader"}.`,
        family: `Nice work! ${pct}% done.`,
        health: "Over halfway there. Keep going! 💪",
        agreements: "Almost done. Just a signature away! ✍️",
        review: "Final check, then you're officially a Young Born Leader! 🎉",
      }[cur] || "";
    }

    function F(key, label, { type = "text", req = allReq().includes(key), opts, hint, span = "", ph = "", err = "This field is required", auto = "" } = {}) {
      const v = d[key] == null ? "" : d[key];
      let control;
      if (type === "select") control = `<select class="input" name="${key}"><option value="">Select…</option>${opts.map((o) => `<option ${o === v ? "selected" : ""}>${e(o)}</option>`).join("")}</select>`;
      else if (type === "textarea") control = `<textarea class="input" name="${key}" placeholder="${e(ph)}">${e(v)}</textarea>`;
      else control = `<input class="input" name="${key}" type="${type === "phone" ? "tel" : type}" value="${e(v)}" placeholder="${e(ph)}" ${type === "phone" ? "data-phone" : ""} ${auto ? `autocomplete="${auto}"` : ""} ${type === "date" ? `max="${new Date().toISOString().slice(0, 10)}"` : ""}>`;
      return `<label class="field ${span}" data-key="${key}"><span>${e(label)} ${req ? "<em>*</em>" : ""}</span>${control}${hint ? `<div class="hint">${hint}</div>` : ""}<div class="err">${e(err)}</div></label>`;
    }
    const seg = (key, label, sub = "") => `<div class="consent-row" data-key="${key}"><div><b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</div><div class="seg"><label><input type="radio" name="${key}" value="yes" ${d[key] === "yes" ? "checked" : ""}><span class="yes">Yes</span></label><label><input type="radio" name="${key}" value="no" ${d[key] === "no" ? "checked" : ""}><span class="no">No</span></label></div></div>`;
    const check = (key, html) => `<label class="check" data-key="${key}"><input type="checkbox" name="${key}" ${d[key] ? "checked" : ""}><span>${html}</span></label>`;

    function qsHTML() {
      const qs = progQs();
      if (!qs.length) return "";
      const p = YBL.program(d.programId) || {};
      return `<div class="group-title">A few questions for ${e(p.name || "this program")}</div><div class="grid g2">${qs.map((q) => {
        const k = "q." + q.id, o = { req: !!q.required, hint: q.help ? e(q.help) : "", span: "span2", err: "Please answer this question" };
        if (q.type === "yesno") return `<div class="span2">${seg(k, e(q.label) + (q.required ? " <em style=\"color:var(--red);font-style:normal\">*</em>" : ""), q.help ? e(q.help) : "")}</div>`;
        if (q.type === "choice") return F(k, q.label, { ...o, type: "select", opts: q.options || [] });
        if (q.type === "long") return F(k, q.label, { ...o, type: "textarea" });
        return F(k, q.label, o);
      }).join("")}</div>`;
    }

    function stepHTML(key) {
      if (key === "program") {
        const g = YBL.gradeNum(d["p.grade"]);
        const who = (v, icon, t, sub) => `<label class="who-card ${d.regFor === v ? "on" : ""}" data-key="regFor"><input type="radio" name="regFor" value="${v}" ${d.regFor === v ? "checked" : ""}><span class="who-ico">${icon}</span><span><b>${t}</b><small>${sub}</small></span></label>`;
        const list = d.regFor ? YBL.programs(adult() ? "family" : "youth") : [];
        const onlySelf = isParticipant && !(acctAge >= 18);
        const fixed = onlySelf || d.childId || (d.known && d.regFor);
        const who3 = isParticipant ? [who("self", "⭐", "Myself: I'm a young leader", "Signing up for a youth program"), who("adult", "🤝", "Myself: family services", `${YBL.navLabel("family-services")}: resources, guidance & workshops`)]
          : [who("youth", "🏀", "My child", "Your son, daughter or a young person in your care"), who("adult", "🤝", "Myself: family services", `${YBL.navLabel("family-services")}: resources, guidance & workshops`)];
        const kidName = e([d["p.first"], d["p.last"]].filter(Boolean).join(" "));
        return `${onlySelf ? `<div class="self-note"><span>⭐</span><div><b>Signing yourself up, ${e(acct.first)}</b><small>Choose a youth program below.${minorSelf() ? " Since you're under 18, we'll email your parent/guardian to sign your waiver too." : ""}</small></div><input type="radio" name="regFor" value="self" checked hidden></div>`
          : fixed ? `<div class="self-note"><span>${adult() ? "🤝" : "🏀"}</span><div><b>${adult() ? `Signing yourself up, ${e(acct.first)}` : `Registering ${kidName || "your child"}`}</b><small>${d.known ? "Your saved info is filled in, so this only takes a minute." : "Choose a program below."} ${d.childId ? `<a href="/register?for=youth">Someone else?</a>` : ""}</small></div></div>`
          : `<div class="group-title" style="margin-top:0">Who are you registering?</div>`}
          <div class="who-grid ${fixed ? "hidden" : ""}">${who3.join("")}</div>
          ${d.regFor ? `<div class="group-title">${adult() ? "Family services" : "Youth programs"}</div>
          <div class="programs">${list.map((p) => programCard(p, { selectable: true, selected: d.programId === p.id, grade: g })).join("")}</div>
          <div class="field invalid hidden" id="prog-err"><div class="err">Please choose a program</div></div>
          <div id="prog-qs">${qsHTML()}</div>
          ${d.known ? "" : `<div class="group-title">${adult() || selfReg() ? "Have you joined YBL before?" : "Have they joined YBL before?"}</div>
          ${seg("returning", adult() ? "Returning family?" : "Returning participant?", adult() ? "Has your family been part of YBL before?" : selfReg() ? "Were you in a YBL program last season?" : "Was this young leader in a YBL program last season?")}`}` : `<p class="muted" style="margin-top:14px">Choose one to see the programs available.</p>`}`;
      }
      if (key === "participant" && adult()) return `
        <div class="grid g2">${F("p.first", "First name")}${F("p.last", "Last name")}</div>
        <div class="grid g3" style="margin-top:16px">
          <div>${F("p.dob", "Date of birth", { type: "date", err: "You must be 18 or older" })}<div class="age-note" id="age-note">${d["p.dob"] ? `Age ${YBL.age(d["p.dob"])}` : ""}</div></div>
          ${F("p.gender", "Gender", { type: "select", opts: ["Female", "Male", "Non-binary", "Prefer not to say"] })}
          ${F("p.race", "Race / ethnicity", { type: "select", opts: YBL.RACES, hint: "Optional. Helps us report to funders" })}
        </div>
        <div class="grid g2" style="margin-top:16px">${F("p.phone", "Mobile phone", { type: "phone", err: "Enter a 10-digit phone number" })}${F("p.email", "Email", { type: "email", err: "Enter a valid email" })}</div>
        <div class="group-title">Household</div>
        <div class="grid g2">${F("h.size", "People in your household", { type: "select", opts: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10+"] })}${F("h.children", "Children under 18", { type: "select", opts: ["0", "1", "2", "3", "4", "5", "6+"] })}</div>
        <div class="group-title">Home address</div>
        <div class="grid g2">${F("p.addr1", "Street address", { auto: "address-line1", span: "span2" })}${F("p.addr2", "Apt / unit", { auto: "address-line2" })}${F("p.city", "City", { auto: "address-level2" })}</div>
        <div class="grid g2" style="margin-top:16px">${F("p.state", "State", { auto: "address-level1" })}${F("p.zip", "ZIP code", { auto: "postal-code", err: "Enter a 5-digit ZIP" })}</div>`;
      if (key === "participant") return `
        <div class="grid g2">${F("p.first", "First name")}${F("p.last", "Last name")}</div>
        <div class="grid g3" style="margin-top:16px">
          <div>${F("p.dob", "Date of birth", { type: "date", err: selfReg() ? "You must be 13 or older to sign yourself up. Ask a parent to register you." : "Enter a valid date of birth" })}<div class="age-note" id="age-note">${d["p.dob"] ? `Age ${YBL.age(d["p.dob"])}` : ""}</div></div>
          ${F("p.gender", "Gender", { type: "select", opts: ["Female", "Male", "Non-binary", "Prefer not to say"] })}
          ${F("p.race", "Race / ethnicity", { type: "select", opts: YBL.RACES, hint: "Optional. Helps us report to funders" })}
        </div>
        <div class="group-title">School</div>
        <div class="grid g2">${F("p.grade", "Grade (2026–27 school year)", { type: "select", opts: YBL.GRADES })}${F("p.school", "School name", { ph: "e.g. Westinghouse Academy" })}</div>
        <div class="grid g2" style="margin-top:16px">${F("p.phone", selfReg() ? "Your phone" : "Participant's phone", { type: "phone", hint: selfReg() ? "Optional" : "Optional. For teens with their own phone", err: "Enter a 10-digit phone number" })}${F("p.email", selfReg() ? "Your email" : "Participant's email", { type: "email", hint: "Optional", err: "Enter a valid email" })}</div>
        <div class="group-title">Home address</div>
        <div class="grid g2">${F("p.addr1", "Street address", { auto: "address-line1", span: "span2" })}${F("p.addr2", "Apt / unit", { auto: "address-line2" })}${F("p.city", "City", { auto: "address-level2" })}</div>
        <div class="grid g2" style="margin-top:16px">${F("p.state", "State", { auto: "address-level1" })}${F("p.zip", "ZIP code", { auto: "postal-code", err: "Enter a 5-digit ZIP" })}</div>`;
      if (key === "family" && selfReg() && !minorSelf()) return `
        <p class="muted" style="font-size:.9rem;margin-top:-6px">You're 18+, so no guardian is needed. Who can we call if something happens during a YBL activity?</p>
        <div class="grid g3">${F("em.name", "Full name")}${F("em.phone", "Phone", { type: "phone", err: "Enter a 10-digit phone number" })}${F("em.relationship", "Relationship", { type: "select", opts: ["Parent", "Grandparent", "Sibling", "Aunt", "Uncle", "Spouse/partner", "Family friend", "Other"] })}</div>`;
      if (key === "family" && adult()) return `
        <p class="muted" style="font-size:.9rem;margin-top:-6px">Someone we can reach if you can't be reached during a YBL event.</p>
        <div class="grid g3">${F("em.name", "Full name")}${F("em.phone", "Phone", { type: "phone", err: "Enter a 10-digit phone number" })}${F("em.relationship", "Relationship", { type: "select", opts: ["Spouse/partner", "Parent", "Sibling", "Adult child", "Family friend", "Neighbor", "Other"] })}</div>
        ${YBL.familyRegistrations(acct.email).some((r) => !YBL.isAdult(r)) ? "" : `<div class="encourage" style="margin-top:20px">Have kids who'd love YBL? After this, you can register them in about 2 minutes. Your info carries over.</div>`}`;
      if (key === "family") return `
        <div class="group-title" style="margin-top:0">${selfReg() ? "Your parent / guardian" : "Primary parent / guardian"}</div>
        <div class="grid g2">${F("g.first", "First name")}${F("g.last", "Last name")}${F("g.email", "Email", { type: "email", err: "Enter a valid email" })}${F("g.phone", "Phone", { type: "phone", err: "Enter a 10-digit phone number" })}</div>
        <div class="group-title">Second parent / guardian <span class="muted" style="font-weight:500;text-transform:none;letter-spacing:0">(optional)</span></div>
        <div class="grid g2">${F("g2.first", "First name")}${F("g2.last", "Last name")}${F("g2.email", "Email", { type: "email", err: "Enter a valid email" })}${F("g2.phone", "Phone", { type: "phone", err: "Enter a 10-digit phone number" })}</div>
        <div class="group-title">Emergency contact</div>
        <p class="muted" style="font-size:.88rem;margin-top:-4px">Someone other than the primary guardian if possible.</p>
        <div class="grid g3">${F("em.name", "Full name")}${F("em.phone", "Phone", { type: "phone", err: "Enter a 10-digit phone number" })}${F("em.relationship", "Relationship", { type: "select", opts: ["Parent", "Grandparent", "Aunt", "Uncle", "Sibling (18+)", "Family friend", "Neighbor", "Other"] })}</div>`;
      if (key === "health") return `
        <div class="grid g2">${F("allergies", "Food allergies / medical conditions", { type: "textarea", ph: "e.g. Peanuts, asthma (inhaler). Leave blank if none.", span: "span2" })}${F("insurance", "Health insurance provider", { hint: "Optional" })}</div>
        <div class="group-title">Transportation</div>
        ${seg("transport", "Will you need transportation to and from program sites?", "Strictly on an as-needed basis")}
        <div class="group-title">Family support</div>
        <p class="muted" style="font-size:.88rem;margin-top:-4px">Please indicate any needs your child or connected family members currently have. We partner with local organizations to help.</p>
        <div class="chips" data-key="needs">${YBL.NEEDS.map((n) => `<label class="chip"><input type="checkbox" name="needs" value="${n}" ${d.needs.includes(n) ? "checked" : ""}><span>${n}</span></label>`).join("")}</div>
        <div id="needs-other" class="${d.needs.includes("Other") ? "" : "hidden"}" style="margin-top:12px">${F("needsOther", "If you selected 'Other', please specify")}</div>
        <div class="group-title">Stay connected</div>
        <div class="grid g2">${F("heardFrom", "How did you hear about Young Born Leaders?", { type: "select", opts: YBL.HEARD, hint: "Optional" })}
          <div style="align-self:end">${check("optIn", "Yes! Send me updates about YBL programs and events.")}</div></div>`;
      if (key === "agreements") return `
        <div class="waiver" tabindex="0" id="waiver">${WAIVER_HTML}        </div>
        <div class="scroll-hint" id="scroll-hint">↓ Scroll to read the full waiver</div>
        <div class="grid" style="margin-top:18px">
          ${check("agreeWaiver", "<b>I have read and agree to the Participation Waiver &amp; Release of Liability.</b>")}
          ${check("agreeMedical", "I authorize emergency medical treatment if I cannot be reached.")}
          ${check("agreeConduct", selfReg() || adult() ? "I've read the <b>Code of Conduct</b> and agree to follow it." : "We have reviewed the <b>Code of Conduct</b> with the participant and agree to follow it.")}
          ${adult() ? check("agreeAge", "I confirm I am 18 or older and am registering myself (and my household) for family services.") : selfReg() ? check("agreeAge", "I confirm I meet the program's age/grade policy and the information I entered is true.") : check("agreeAge", "I confirm the participant meets the program's age/grade policy, and I am the parent/legal guardian (or the participant is 18+).")}
        </div>
        <div class="group-title">Permissions</div>
        <div class="grid">
          ${seg("transportPermission", "Transportation permission", selfReg() ? `May you ride in program transportation to off-site activities?${minorSelf() ? " Your parent/guardian will confirm." : ""}` : "May the participant ride in program transportation to off-site activities?")}
          ${seg("mediaConsent", "Media &amp; photography release", selfReg() ? `May YBL photograph or record you for outreach?${minorSelf() ? " Your parent/guardian will confirm." : ""}` : "May YBL photograph or record the participant for outreach?")}
        </div>
        <div class="group-title">Signature</div>
        <div class="grid g2">${F("sigName", selfReg() ? "Your full legal name (participant)" : adult() ? "Your full legal name" : "Parent/guardian full legal name", { hint: "Type your name exactly as you'll sign" })}<label class="field"><span>Date</span><input class="input" value="${new Date().toLocaleDateString("en-US")}" disabled></label></div>
        <div style="margin-top:14px" data-key="signature">
          <div class="field"><span>Draw your signature <em>*</em></span></div>
          <div class="sig-wrap" id="sig-wrap"><canvas id="sig"></canvas><div class="sig-line"></div><div class="sig-x">✕</div></div>
          <div class="sig-tools"><span>Use your mouse or finger</span><button type="button" class="link-btn" id="sig-clear">Clear</button></div>
        </div>
        ${minorSelf() ? `<div class="group-title">Parent / guardian signature</div>
          <p class="muted" style="font-size:.9rem;margin-top:-4px">You're under 18, so ${e(d["g.first"] || "your parent/guardian")} needs to sign too. How would you like to do it?</p>
          <div class="who-grid">
            <label class="who-card ${d.guardianMode === "now" ? "on" : ""}" data-key="guardianMode"><input type="radio" name="guardianMode" value="now" ${d.guardianMode === "now" ? "checked" : ""}><span class="who-ico">✍️</span><span><b>They're with me now</b><small>Hand them the device to sign below</small></span></label>
            <label class="who-card ${d.guardianMode === "link" ? "on" : ""}" data-key="guardianMode"><input type="radio" name="guardianMode" value="link" ${d.guardianMode === "link" ? "checked" : ""}><span class="who-ico">🔗</span><span><b>Email them a link</b><small>We'll email ${e(d["g.email"] || "them")} a secure link to sign from their phone</small></span></label>
          </div>
          ${d.guardianMode === "now" ? `<div class="guardian-sign">
            <div class="grid g2" style="margin-top:14px">${F("gSigName", "Parent/guardian full legal name")}<label class="field"><span>Date</span><input class="input" value="${new Date().toLocaleDateString("en-US")}" disabled></label></div>
            <p class="muted" style="font-size:.85rem;margin:10px 0 0">By signing, I confirm I'm ${e(d["p.first"] || "the participant")}'s parent/legal guardian, I've read the waiver above, and I approve the permissions selected.</p>
            <div style="margin-top:10px" data-key="gSignature"><div class="field"><span>Parent/guardian signature <em>*</em></span></div>
              <div class="sig-wrap" id="sig2-wrap"><canvas id="sig2"></canvas><div class="sig-line"></div><div class="sig-x">✕</div></div>
              <div class="sig-tools"><span>Parent/guardian signs here</span><button type="button" class="link-btn" id="sig2-clear">Clear</button></div></div>
          </div>` : d.guardianMode === "link" ? `<div class="encourage" style="margin-top:14px">When you submit, we'll email ${e(d["g.first"] || "your parent/guardian")} at <b>${e(d["g.email"] || "")}</b> a secure link to sign, and remind them if they forget. Your spot is saved in the meantime.</div>` : ""}` : ""}`;
      if (key === "review") {
        const p = YBL.program(d.programId) || {};
        const block = (title, i, rows) => `<div class="review-block"><header><b>${title}</b><button type="button" class="link-btn" data-goto="${STEPS[i].key}">Edit</button></header><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${e(v) || "—"}</dd></div>`).join("")}</dl></div>`;
        const saved = (d.skip || []).length ? `<div class="encourage" style="margin:0 0 14px">We filled in the details we already have${d["p.first"] && !adult() && !selfReg() ? ` for ${e(d["p.first"])}` : ""}. Tap <b>Edit</b> on anything that changed.</div>` : "";
        return saved + block("Program", 0, [["Program", p.name], ["Session", "Fall 2026"], ["Dates", `${YBL.pretty(p.start)} – ${YBL.pretty(p.end)}`], ["Returning", d.returning === "yes" ? "Yes" : "No"]])
          + (adult() ? block("About you", 1, [["Name", `${d["p.first"]} ${d["p.last"]}`], ["Contact", `${d["p.email"]} · ${d["p.phone"]}`], ["Household", `${d["h.size"]} people · ${d["h.children"]} children`], ["Address", `${d["p.addr1"]}${d["p.addr2"] ? ", " + d["p.addr2"] : ""}, ${d["p.city"]}, ${d["p.state"]} ${d["p.zip"]}`]])
            + block("Emergency", 2, [["Emergency contact", `${d["em.name"]} (${d["em.relationship"]})`], ["Emergency phone", d["em.phone"]]]) : "")
          + (adult() ? "" : block("Participant", 1, [["Name", `${d["p.first"]} ${d["p.last"]}`], ["Date of birth", `${YBL.mdy(d["p.dob"])} (age ${YBL.age(d["p.dob"])})`], ["Grade / school", `${d["p.grade"]} · ${d["p.school"]}`], ["Address", `${d["p.addr1"]}${d["p.addr2"] ? ", " + d["p.addr2"] : ""}, ${d["p.city"]}, ${d["p.state"]} ${d["p.zip"]}`]])
          + block(selfReg() && !minorSelf() ? "Emergency" : "Family", 2, [...(selfReg() && !minorSelf() ? [] : [["Parent/guardian", `${d["g.first"]} ${d["g.last"]}`], ["Contact", `${d["g.email"]} · ${d["g.phone"]}`]]), ["Emergency contact", `${d["em.name"]} (${d["em.relationship"]})`], ["Emergency phone", d["em.phone"]]]))
          + block("Health & needs", 3, [["Allergies / medical", d.allergies || "None"], ["Transportation", d.transport === "yes" ? "Needed" : "Not needed"], ["Family needs", d.needs.length ? d.needs.join(", ") : "None at this time"], ["Heard about us", d.heardFrom]])
          + block("Agreements", 4, [["Waiver & release", d.agreeWaiver ? "Signed" : "Missing"], ["Signed by", d.sigName], ...(minorSelf() ? [["Parent/guardian signature", d.guardianMode === "now" ? `Signed by ${d.gSigName || "—"}` : "Link will be sent after you submit"]] : []), ["Transport permission", d.transportPermission === "yes" ? "Yes" : "No"], ["Media release", d.mediaConsent === "yes" ? "Yes" : "No"]])
          + (YBL.spotsLeft(d.programId) <= 0 ? `<div class="form-error">This program is full. Submitting will add ${e(d["p.first"])} to the waitlist, and we'll email you if a spot opens.</div>` : "");
      }
    }

    function drawStep() {
      const f = flow(), s = f[d.step], last = d.step === f.length - 1;
      const body = $("#wz-body");
      body.innerHTML = `<div class="step-anim"><h3>${s.title}</h3><p class="sub">${s.sub}</p><form novalidate id="wz-form">${stepHTML(s.key)}</form>
        <div class="wiz-nav">
          <div style="display:flex;gap:10px;align-items:center">${d.step > 0 ? '<button class="btn btn-quiet" id="wz-back">← Back</button>' : ""}<span class="saved">Progress saved</span></div>
          <button class="btn ${last ? "btn-green" : "btn-red"}" id="wz-next">${last ? "Submit registration ✓" : "Continue →"}</button>
        </div></div>`;
      const form = $("#wz-form");
      wirePhones(form);
      form.addEventListener("input", onInput);
      form.addEventListener("change", onInput);
      form.addEventListener("submit", (ev) => ev.preventDefault());
      $$("[data-goto]", form).forEach((b) => (b.onclick = () => { d.skip = (d.skip || []).filter((k) => k !== b.dataset.goto); d.step = Math.max(0, flow().findIndex((x) => x.key === b.dataset.goto)); persist(); drawStep(); window.scrollTo({ top: 0, behavior: "smooth" }); }));
      const back = $("#wz-back");
      if (back) back.onclick = () => { d.step--; persist(); drawStep(); };
      $("#wz-next").onclick = next;
      if (s.key === "agreements") setupAgreements();
      updateChrome();
    }

    function onInput(ev) {
      const t = ev.target;
      if (!t.name) return;
      if (t.name === "regFor") { setAudience(t.value); persist(); drawStep(); return; }
      if (t.name === "guardianMode") { d.guardianMode = t.value; persist(); drawStep(); return; }
      if (t.name === "needs") {
        d.needs = $$('input[name="needs"]:checked').map((i) => i.value);
        $("#needs-other").classList.toggle("hidden", !d.needs.includes("Other"));
      } else if (t.type === "checkbox") d[t.name] = t.checked;
      else d[t.name] = t.value;
      if (t.name === "programId") { $$(".prog.selectable").forEach((l) => l.classList.toggle("on", l.querySelector("input").checked)); $("#prog-err").classList.add("hidden"); d.programId = t.value; if ($("#prog-qs")) $("#prog-qs").innerHTML = qsHTML(); }
      if (t.name === "p.dob") $("#age-note").textContent = t.value ? `Age ${YBL.age(t.value)}` : "";
      const holder = t.closest("[data-key]");
      if (holder && holder.classList.contains("invalid") && validField(t.name)) holder.classList.remove("invalid");
      persist();
      updateChrome();
    }

    function validField(k) {
      const v = (d[k] || "").toString().trim();
      if (["g.email", "p.email", "g2.email"].includes(k) && v) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      if (["g.phone", "em.phone", "p.phone", "g2.phone"].includes(k) && v) return v.replace(/\D/g, "").length === 10;
      if (k === "p.zip") return /^\d{5}(-\d{4})?$/.test(v);
      if (k === "p.dob") { const a = YBL.age(v); return adult() ? v && a >= 18 && a <= 110 : selfReg() ? v && a >= 13 && a <= 25 : v && a >= 3 && a <= 25; }
      if (allReq().includes(k)) return filled(k);
      return true;
    }

    function validateStep() {
      const s = flow()[d.step];
      const keys = new Set([...req(s.key), ...$$("#wz-form [name]").map((i) => i.name)]);
      let first = null;
      keys.forEach((k) => {
        const holder = $(`#wz-form [data-key="${CSS.escape(k)}"]`);
        const ok = validField(k);
        if (holder) holder.classList.toggle("invalid", !ok);
        if (!ok && !first) first = holder || $(`#wz-form [name="${CSS.escape(k)}"]`);
      });
      if (s.key === "program" && d.regFor && !d.programId) { $("#prog-err").classList.remove("hidden"); first = first || $(".programs"); }
      if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); toast("Please complete the highlighted fields."); }
      return !first;
    }

    let submitting = false;
    async function next() {
      if (submitting) return;
      if (!validateStep()) return;
      if (d.step < flow().length - 1) { d.step++; persist(); drawStep(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      if (!allReq().every(filled)) { toast("Some required info is missing. Check earlier steps."); return; }
      const self = adult();
      const minor = minorSelf();
      const guardian = minor ? (d.guardianMode === "now"
        ? { required: true, status: "signed", name: d.gSigName, signature: d.gSignature, signedAt: YBL.localISO() }
        : { required: true, status: "pending", name: `${d["g.first"]} ${d["g.last"]}`, token: Math.random().toString(36).slice(2, 10) + Date.now().toString(36) }) : undefined;
      submitting = true;
      const btn = $("#wz-next"); if (btn) { btn.disabled = true; btn.textContent = "Submitting…"; }
      // Every child gets a profile on the family account (before submitting, so the registration links to it)
      const kidInfo = { gender: d["p.gender"], grade: d["p.grade"], school: (d["p.school"] || "").trim(), race: d["p.race"] || "", allergies: (d.allergies || "").trim() };
      if (d.regFor === "youth" && !d.childId) {
        const same = (acct.children || []).find((c) => c.first.toLowerCase() === d["p.first"].trim().toLowerCase() && c.dob === d["p.dob"]);
        const c = same || YBL.addChild({ first: d["p.first"].trim(), last: d["p.last"].trim(), dob: d["p.dob"], ...kidInfo });
        if (c) { YBL.saveDraft(key, null); d.childId = c.id; key = draftKeyOf(d); }
      }
      let rec;
      try { rec = await YBL.addRegistration({
        type: self ? "adult" : selfReg() ? "self" : "youth",
        childId: d.regFor === "youth" ? d.childId : selfReg() && acct.childId ? acct.childId : undefined,
        programId: d.programId, returning: d.returning === "yes",
        household: self ? { size: d["h.size"], children: d["h.children"] } : undefined,
        participant: { first: d["p.first"].trim(), last: d["p.last"].trim(), dob: d["p.dob"], gender: d["p.gender"], race: d["p.race"] || "", grade: self ? "Adult" : d["p.grade"], school: self ? "" : d["p.school"], phone: d["p.phone"] || "", email: d["p.email"] || "", addr1: d["p.addr1"], addr2: d["p.addr2"] || "", city: d["p.city"], state: d["p.state"], zip: d["p.zip"] },
        guardian: self || (selfReg() && !minor && !d["g.first"]) ? { first: d["p.first"].trim(), last: d["p.last"].trim(), email: (d["p.email"] || acct.email).toLowerCase(), phone: d["p.phone"] || acct.phone } : { first: d["g.first"], last: d["g.last"], email: (d["g.email"] || "").toLowerCase(), phone: d["g.phone"] || "" },
        guardian2: self ? { first: "", last: "", email: "", phone: "" } : { first: d["g2.first"] || "", last: d["g2.last"] || "", email: d["g2.email"] || "", phone: d["g2.phone"] || "" },
        emergency: { name: d["em.name"], phone: d["em.phone"], relationship: d["em.relationship"] },
        health: { allergies: d.allergies || "", insurance: d.insurance || "" },
        transport: d.transport === "yes", optIn: !!d.optIn, heardFrom: d.heardFrom, needs: d.needs, needsOther: d.needsOther || "",
        answers: progQs().map((q) => ({ id: q.id, q: q.label, a: String(d["q." + q.id] == null ? "" : d["q." + q.id]).trim().replace(/^yes$/, "Yes").replace(/^no$/, "No") })).filter((x) => x.a),
        agreements: { waiver: !!d.agreeWaiver, medical: !!d.agreeMedical, conduct: !!d.agreeConduct, agePolicy: !!d.agreeAge, parentPermission: !!d.agreeAge, transportPermission: d.transportPermission === "yes", mediaConsent: d.mediaConsent === "yes", signedBy: d.sigName, signedAt: YBL.localISO(), signature: d.signature, guardian },
        accountEmail: acct.email,
      }); } catch (x) { submitting = false; if (btn) { btn.disabled = false; btn.textContent = "Submit registration ✓"; } toast(x.message || "Couldn't submit. Please try again."); return; }
      // Keep the child profile up to date so the next registration is pre-filled
      if (d.regFor === "youth" && d.childId) YBL.updateChild(d.childId, kidInfo);
      YBL.saveDraft(key, null);
      go(`/done/${rec.id}`);
    }

    function setupAgreements() {
      const w = $("#waiver"), hint = $("#scroll-hint");
      w.addEventListener("scroll", () => { if (w.scrollTop + w.clientHeight >= w.scrollHeight - 20) { hint.textContent = "✓ You've read the full waiver"; hint.style.color = "var(--green-dark)"; } });
      const pad = (id, key) => {
        const c = $(`#${id}`);
        if (!c) return;
        const p = attachPad(c, d[key], (url) => { d[key] = url; if (url) { const h = c.closest("[data-key]"); if (h) h.classList.remove("invalid"); } persist(); updateChrome(); });
        $(`#${id}-clear`).onclick = () => p.clear();
      };
      pad("sig", "signature");
      pad("sig2", "gSignature");
    }

    drawStep();
  }

  /* ---------------- Confirmation ---------------- */
  function done(id) {
    const r = YBL.registration(id);
    const acct = YBL.currentAccount();
    if (!r || !acct || r.accountEmail !== acct.email) { go("/dashboard"); return; }
    const p = YBL.program(r.programId) || {};
    const wait = r.status === "Waitlist";
    const self = YBL.isAdult(r);
    const g = r.agreements.guardian;
    const signLink = g && g.status === "pending" ? siteURL(`/sign/${r.id}?t=${g.token}`) : "";
    const nextEv = YBL.upcomingEvents().filter((ev) => ev.programs.includes(r.programId) || ev.programs.includes("all") || ev.open).sort((a, b) => a.date.localeCompare(b.date))[0];
    const mailNote = YBL.CLOUD ? `We emailed a confirmation to <b style="color:#fff">${e(acct.email)}</b>.` : "";
    const card = (n, title, text, btn) => `<div class="card"><span class="kicker">Next · ${n}</span><h3>${title}</h3><p class="muted">${text}</p>${btn}</div>`;
    const evCard = (n) => nextEv
      ? card(n, "RSVP: " + e(nextEv.title), `${new Date(nextEv.date).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} · ${e(nextEv.place)}. Let us know you're coming.`, `<a class="btn btn-sm" href="/dashboard">RSVP now</a>`)
      : card(n, "Watch for events", "New events show up on your dashboard as soon as they're posted.", `<a class="btn btn-sm" href="${e(igLink().url)}" target="_blank" rel="noopener">Follow ${e(igLink().h)}</a>`);
    const mailCard = (n) => card(n, YBL.CLOUD ? "Check your email" : "Save your summary", YBL.CLOUD ? `Your confirmation is in ${e(acct.email)}. We'll email again once staff confirm${signLink ? " and when the waiver is signed" : ""}.` : "Download or print your registration summary for your records.", `<button class="btn btn-sm" data-sum-again>View summary</button>`);
    main.innerHTML = `
      <section class="done-hero">
        <div class="done-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div>
        <span class="kicker" style="color:#ff6b70">${wait ? "You're on the waitlist" : "Registration received"}</span>
        <h1 style="font-size:clamp(2rem,5vw,3.4rem)">Welcome to the movement, ${e(r.participant.first)}!</h1>
        <p class="muted-light" style="max-width:560px;margin:0 auto">${wait ? `${e(p.name)} is full right now. ${self || r.type === "self" ? "You're" : e(r.participant.first) + " is"} on the waitlist, and we'll email you the moment a spot opens.` : self ? `You're signed up for <b style="color:#fff">${e(p.name)}</b> (2026–27). Our team will confirm and email you next steps.` : `${r.type === "self" ? "You're" : e(r.participant.first) + " is"} registered for <b style="color:#fff">${e(p.name)}</b> (Fall 2026). Our team will confirm the registration and email you.`} ${mailNote}</p>
        <div class="member-id">Member ID · ${e(r.memberId)}</div>
        ${signLink ? `<div class="sign-needed"><b>✍️ One more step: ${e(r.guardian.first || "your parent/guardian")} needs to sign</b><p>${YBL.CLOUD ? `We emailed ${e(r.guardian.first || "them")} at ${e(r.guardian.email)} a secure link and we'll remind them. Want to speed it up? Text it to them too.` : "Send them this secure link. They'll review the waiver and sign from their phone."}</p>
          <div class="sign-actions"><a class="btn btn-sm btn-green" href="sms:${e((r.guardian.phone || "").replace(/\D/g, ""))}?&body=${encodeURIComponent(`Hi! Please sign my Young Born Leaders waiver for ${p.name || ""}: ${signLink}`)}">Text it</a><button class="btn btn-sm btn-ghost-light" data-copy-sign>Copy link</button></div></div>` : ""}
        <div style="margin-top:22px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn btn-red" href="/dashboard">Go to my dashboard →</a><button class="btn btn-ghost-light" id="view-summary">View registration summary</button></div>
      </section>
      <div class="wrap">
        <div class="next-grid">
          ${self ? mailCard(1) + evCard(2) + card(3, "Register your kids", "Your info carries over, so registering a young leader takes about 2 minutes.", `<a class="btn btn-sm btn-green" href="/register?for=youth">Register my child</a>`)
          : r.type === "self" ? mailCard(1) + evCard(2) + card(3, "Bring a friend", `Share ${e(p.name)} with friends. It's free and more fun together.`, `<button class="btn btn-sm btn-green" data-share-prog="${p.id}">Share program</button>`)
          : mailCard(1) + evCard(2) + card(3, "Register a sibling", "Family info carries over, so the next registration takes about a minute.", `<a class="btn btn-sm btn-green" href="/register?for=youth">Add another leader</a>`)}
        </div>
      </div>`;
    const sa = $("[data-sum-again]"); if (sa) sa.onclick = () => openModal("Registration Summary", YBL.summaryHTML(r), { print: true });
    $("#view-summary").onclick = () => { openModal("Registration Summary", YBL.summaryHTML(r), { print: true }); YBL.updateAccount({ profileViewed: true }); };
    const cs = $("[data-copy-sign]");
    if (cs) cs.onclick = async () => { try { await navigator.clipboard.writeText(signLink); toast("Signing link copied!"); } catch (x) { window.prompt("Copy this link:", signLink); } };
    confetti();
  }

  // Add / edit a child profile on the family account
  function childForm(c) {
    const acct = YBL.currentAccount();
    const v = c || { first: "", last: acct.last, dob: "", gender: "", grade: "", school: "", race: "", allergies: "" };
    const opt = (list, cur) => `<option value="">Select…</option>${list.map((o) => `<option ${o === cur ? "selected" : ""}>${e(o)}</option>`).join("")}`;
    const m = openModal(c ? `Edit ${c.first}` : "Add a child", `<form class="pad grid g2" id="child-form" novalidate>
      <label class="field"><span>First name <em>*</em></span><input class="input" name="first" value="${e(v.first)}"><div class="err">Required</div></label>
      <label class="field"><span>Last name <em>*</em></span><input class="input" name="last" value="${e(v.last)}"><div class="err">Required</div></label>
      <label class="field"><span>Date of birth <em>*</em></span><input class="input" type="date" name="dob" value="${e(v.dob)}" max="${new Date().toISOString().slice(0, 10)}"><div class="err">Enter a valid date of birth</div></label>
      <label class="field"><span>Gender</span><select class="input" name="gender">${opt(["Female", "Male", "Non-binary", "Prefer not to say"], v.gender)}</select></label>
      <label class="field"><span>Grade (2026–27)</span><select class="input" name="grade">${opt(YBL.GRADES, v.grade)}</select></label>
      <label class="field"><span>School</span><input class="input" name="school" value="${e(v.school)}"></label>
      <label class="field span2"><span>Race / ethnicity <small class="muted">(optional)</small></span><select class="input" name="race">${opt(YBL.RACES, v.race)}</select></label>
      <label class="field span2"><span>Allergies / medical notes</span><input class="input" name="allergies" value="${e(v.allergies)}" placeholder="Leave blank if none"></label>
      <div class="span2" style="display:flex;justify-content:space-between;gap:10px">${c ? '<button type="button" class="btn btn-quiet btn-sm" id="child-del" style="color:var(--red)">Remove</button>' : "<span></span>"}<button class="btn btn-red">${c ? "Save" : "Add child"}</button></div>
    </form>`);
    const f = $("#child-form", m.el);
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      let bad = false;
      [["first", !d.first.trim()], ["last", !d.last.trim()], ["dob", !d.dob || YBL.age(d.dob) < 3 || YBL.age(d.dob) > 25]].forEach(([k, b]) => { f[k].closest(".field").classList.toggle("invalid", b); bad = bad || b; });
      if (bad) return;
      const data = { first: d.first.trim(), last: d.last.trim(), dob: d.dob, gender: d.gender, grade: d.grade, school: d.school.trim(), race: d.race || "", allergies: d.allergies.trim() };
      c ? YBL.updateChild(c.id, data) : YBL.addChild(data);
      // School, grade and allergies also update this child's current registrations so staff see the change
      if (c) YBL.familyRegistrations(acct.email).filter((r) => r.status !== "Inactive" && sameKid(r, { ...c, ...data, id: c.id }))
        .forEach((r) => YBL.updateMyRegistration(r.id, { participant: { school: data.school, grade: data.grade }, health: { allergies: data.allergies } }).catch((x) => console.warn(x)));
      m.close();
      toast(c ? "Saved" : `${data.first} added. Register them for a program anytime.`);
      if (!c && location.search.includes("welcome")) history.replaceState(null, "", "/dashboard");
      dashboard();
    };
    const del = $("#child-del", m.el);
    if (del) del.onclick = () => { if (confirm(`Remove ${c.first} from your family profile? Their registrations stay on file.`)) { YBL.removeChild(c.id); m.close(); dashboard(); } };
  }

  /* ---------------- Parent/guardian signing page (link from a teen's registration) ---------------- */
  async function guardianSign(id, token) {
    let r = YBL.registration(id);
    if (YBL.CLOUD) { main.innerHTML = ""; r = await YBL.loadSignRequest(id, token); }
    const g = r && r.agreements.guardian;
    const shell = (inner) => `<section class="sign-page"><div class="wrap" style="max-width:760px">${inner}</div></section>`;
    if (!r || !g || g.token !== token) { main.innerHTML = shell(`<div class="card pad" style="text-align:center"><img src="assets/logo-ybl.png" alt="" style="width:90px;margin:0 auto 12px"><h2>Link not found</h2><p class="muted">This signing link is invalid or has expired. Please contact Young Born Leaders.</p></div>`); return; }
    const p = YBL.program(r.programId) || {};
    if (g.status === "signed") { main.innerHTML = shell(`<div class="card pad" style="text-align:center"><div class="done-check" style="width:72px;height:72px"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div><h2>Already signed</h2><p class="muted">${e(g.name)} signed ${e(r.participant.first)}'s waiver on ${new Date(g.signedAt).toLocaleDateString("en-US", { dateStyle: "long" })}. Thank you!</p></div>`); return; }
    const st = { name: g.name || `${r.guardian.first} ${r.guardian.last}`.trim(), rel: "", agree: false, medical: false, transport: r.agreements.transportPermission ? "yes" : "no", media: r.agreements.mediaConsent ? "yes" : "no", sig: "" };
    const segG = (k, label, sub) => `<div class="consent-row" data-k="${k}"><div><b>${label}</b><small>${sub}</small></div><div class="seg"><label><input type="radio" name="${k}" value="yes" ${st[k] === "yes" ? "checked" : ""}><span class="yes">Yes</span></label><label><input type="radio" name="${k}" value="no" ${st[k] === "no" ? "checked" : ""}><span class="no">No</span></label></div></div>`;
    main.innerHTML = shell(`
      <div class="card pad sign-card">
        <div class="sign-head"><img src="assets/logo-ybl.png" alt="Young Born Leaders"><div><span class="kicker">Parent / guardian signature</span><h2 style="margin:0">${e(r.participant.first)} signed up for ${e(p.name)}</h2><p class="muted" style="margin:4px 0 0">${e(r.participant.first)} ${e(r.participant.last)} · born ${YBL.mdy(r.participant.dob)} · ${e(r.participant.grade)} grade at ${e(r.participant.school)}</p></div></div>
        <p>Because ${e(r.participant.first)} is under 18, we need a parent or legal guardian to review and sign the Participation Waiver, Release of Liability &amp; Media Consent. It takes about 2 minutes.</p>
        <button type="button" class="link-btn" data-details="${p.id}" style="margin-bottom:14px">About ${e(p.name)} →</button>
        <div class="waiver" tabindex="0">${WAIVER_HTML}</div>
        <form id="gs-form" novalidate>
          <div class="grid g2" style="margin-top:18px">
            <label class="field"><span>Your full legal name <em>*</em></span><input class="input" name="name" value="${e(st.name)}"><div class="err">Enter your full name</div></label>
            <label class="field"><span>Relationship to ${e(r.participant.first)} <em>*</em></span><select class="input" name="rel"><option value="">Select…</option>${["Mother", "Father", "Legal guardian", "Grandparent (guardian)", "Foster parent", "Other guardian"].map((x) => `<option>${x}</option>`).join("")}</select><div class="err">Choose your relationship</div></label>
          </div>
          <div class="grid" style="margin-top:14px">
            <label class="check" data-k="agree"><input type="checkbox" name="agree"><span><b>I have read and agree to the waiver on behalf of my child.</b></span></label>
            <label class="check" data-k="medical"><input type="checkbox" name="medical"><span>I authorize emergency medical treatment if I cannot be reached.</span></label>
          </div>
          <div class="group-title">Permissions <span class="muted" style="font-weight:500;text-transform:none;letter-spacing:0">(${e(r.participant.first)}'s choices are pre-filled, so change them if needed)</span></div>
          <div class="grid">${segG("transport", "Transportation permission", `May ${e(r.participant.first)} ride in program transportation to off-site activities?`)}${segG("media", "Media &amp; photography release", `May YBL photograph or record ${e(r.participant.first)} for outreach?`)}</div>
          <div class="group-title">Signature</div>
          <div data-k="sig"><div class="sig-wrap" id="gs-wrap"><canvas id="gs-sig"></canvas><div class="sig-line"></div><div class="sig-x">✕</div></div>
          <div class="sig-tools"><span>Sign with your finger or mouse · ${new Date().toLocaleDateString("en-US")}</span><button type="button" class="link-btn" id="gs-clear">Clear</button></div></div>
          <button class="btn btn-green" style="width:100%;margin-top:20px" type="submit">Sign &amp; approve ✓</button>
        </form>
      </div>`);
    const f = $("#gs-form");
    const pad = attachPad($("#gs-sig"), "", (url) => { st.sig = url; if (url) $("[data-k=sig] .sig-wrap").classList.remove("invalid"); });
    $("#gs-clear").onclick = () => pad.clear();
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      let first = null;
      const mark = (el, bad) => { el.classList.toggle("invalid", bad); if (bad && !first) first = el; };
      mark(f.name.closest(".field"), !d.name.trim());
      mark(f.rel.closest(".field"), !d.rel);
      mark($("[data-k=agree]", f), !d.agree);
      mark($("[data-k=medical]", f), !d.medical);
      mark($("#gs-wrap"), !st.sig);
      if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); toast("Please complete the highlighted items."); return; }
      if (YBL.CLOUD) {
        const btn = $("button[type=submit]", f); btn.disabled = true;
        try { await YBL.submitGuardianSignature(r.id, token, { name: d.name.trim(), relationship: d.rel, transport: d.transport === "yes", media: d.media === "yes", signature: st.sig }); }
        catch (x) { btn.disabled = false; toast(x.message); return; }
      } else YBL.updateRegistration(r.id, { agreements: { ...r.agreements, transportPermission: d.transport === "yes", mediaConsent: d.media === "yes", parentPermission: true, guardian: { ...g, required: true, status: "signed", name: d.name.trim(), relationship: d.rel, signature: st.sig, signedAt: YBL.localISO() } } });
      window.scrollTo(0, 0);
      main.innerHTML = shell(`<div class="card pad" style="text-align:center"><div class="done-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div><span class="kicker">Signed</span><h2>Thank you, ${e(d.name.trim().split(" ")[0])}!</h2><p class="muted" style="max-width:480px;margin:0 auto">${e(r.participant.first)}'s waiver for ${e(p.name)} is complete. We emailed you a copy. Our team will confirm the registration and reach out with next steps.</p><p class="muted" style="max-width:480px;margin:10px auto 0;font-size:.9rem">With a free family account (use this email) you can see ${e(r.participant.first)}'s programs, sign future forms and register siblings in one place.</p><div style="margin-top:18px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn btn-red" href="/account">Create a family account</a><a class="btn btn-quiet" href="/">Explore YBL</a></div></div>`);
    };
  }

  function confetti() {
    const host = $(".done-hero");
    const colors = ["#d71920", "#1a9a4b", "#ffffff", "#f1cf6c"];
    for (let i = 0; i < 90; i++) {
      const c = document.createElement("i");
      c.className = "confetti";
      c.style.left = Math.random() * 100 + "%";
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = 2.2 + Math.random() * 2.2 + "s";
      c.style.animationDelay = Math.random() * .6 + "s";
      c.style.borderRadius = i % 3 ? "2px" : "50%";
      host.appendChild(c);
      setTimeout(() => c.remove(), 5200);
    }
  }

  /* ---------------- Family dashboard ---------------- */
  const isPending = (r) => !!(r.agreements && r.agreements.guardian && r.agreements.guardian.status === "pending");
  const signURL = (r) => `/sign/${r.id}?t=${r.agreements.guardian.token}`;

  // Update contact, school, health & emergency info on a registration (never status or waivers)
  function editRegistration(r, onDone) {
    const P = r.participant || {}, EM = r.emergency || {}, H = r.health || {};
    const youth = r.type !== "adult";
    const f = (name, label, v, extra = "") => `<label class="field ${extra}"><span>${label}</span><input class="input" name="${name}" value="${e(v || "")}" ${/phone/.test(name) ? 'type="tel" data-phone' : /email/.test(name) ? 'type="email"' : ""}></label>`;
    const m = openModal(`Update ${e(P.first)}'s info`, `<form class="pad grid g2" id="reg-edit" novalidate>
      <p class="muted span2" style="margin:0">For ${e((YBL.program(r.programId) || {}).name || "this program")}. Changes go straight to the YBL team.</p>
      ${youth ? f("school", "School", P.school) + `<label class="field"><span>Grade</span><select class="input" name="grade">${YBL.GRADES.map((g) => `<option ${g === P.grade ? "selected" : ""}>${e(g)}</option>`).join("")}</select></label>` : ""}
      ${f("phone", youth ? "Participant's phone" : "Phone", P.phone)}${f("email", youth ? "Participant's email" : "Email", P.email)}
      ${f("addr1", "Street address", P.addr1, "span2")}${f("addr2", "Apt / unit", P.addr2)}${f("city", "City", P.city)}${f("zip", "ZIP code", P.zip)}${f("state", "State", P.state)}
      <div class="group-title span2" style="margin:6px 0 0">Emergency contact</div>
      ${f("em_name", "Full name", EM.name)}${f("em_phone", "Phone", EM.phone)}${f("em_rel", "Relationship", EM.relationship)}
      <div class="group-title span2" style="margin:6px 0 0">Health</div>
      <label class="field span2"><span>Allergies / medical conditions</span><textarea class="input" name="allergies">${e(H.allergies || "")}</textarea></label>${f("insurance", "Insurance (optional)", H.insurance)}
      <div class="form-error hidden span2"></div>
      <button class="btn btn-red span2">Save changes</button></form>`);
    const form = $("#reg-edit", m.el), err = $(".form-error", form);
    wirePhones(form);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(form));
      const bad = ["phone", "em_phone"].find((k) => v[k] && v[k].replace(/\D/g, "").length !== 10) || (v.zip && !/^\d{5}(-\d{4})?$/.test(v.zip) ? "zip" : "") || (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) ? "email" : "") || (!v.em_name || !v.em_phone ? "em" : "");
      if (bad) { err.textContent = bad === "em" ? "An emergency contact name and phone are required." : bad === "zip" ? "Enter a 5-digit ZIP code." : bad === "email" ? "Enter a valid email address." : "Enter 10-digit phone numbers."; err.classList.remove("hidden"); return; }
      const btn = $("button", form); btn.disabled = true;
      try {
        await YBL.updateMyRegistration(r.id, {
          participant: { phone: v.phone, email: v.email, addr1: v.addr1, addr2: v.addr2, city: v.city, state: v.state, zip: v.zip, ...(youth ? { school: v.school, grade: v.grade } : {}) },
          emergency: { name: v.em_name, phone: v.em_phone, relationship: v.em_rel },
          health: { allergies: v.allergies, insurance: v.insurance },
        });
        m.close(); toast("Saved. The YBL team sees the update."); if (onDone) onDone();
      } catch (x) { btn.disabled = false; err.textContent = x.message; err.classList.remove("hidden"); }
    };
  }

  // Parent → teen: send a one-time link so the teen gets their own login (profile, history & parent link carry over)
  function inviteTeen(c) {
    const m = openModal(`Give ${e(c.first)} their own account`, `<form class="pad grid" id="inv-form" novalidate>
      <p style="margin:0">${e(c.first)} gets their own YBL login to see programs and events. Everything you've entered stays linked to your family account, and you can still register ${e(c.first)}, sign forms and update info.</p>
      <label class="field"><span>${e(c.first)}'s email address</span><input class="input" type="email" name="email" value="${e(c.invited || "")}" placeholder="their own email, not yours"></label>
      <div class="form-error hidden"></div>
      <button class="btn btn-red">Send invitation</button>
      <p class="muted" style="font-size:.85rem;margin:0">We'll email ${e(c.first)} a secure link that works once. They just choose a password.</p></form>`);
    const form = $("#inv-form", m.el), err = $(".form-error", form);
    form.onsubmit = async (ev) => {
      ev.preventDefault(); err.classList.add("hidden");
      const btn = $("button", form); btn.disabled = true;
      try {
        const res = await YBL.createChildInvite(c.id, form.email.value);
        if (YBL.CLOUD) { m.close(); toast(`Invitation sent to ${res.email}`); dashboard(); return; }
        const link = siteURL(`/join?invite=${res.token}`);
        $(".pad", m.el).innerHTML = `<p>Preview mode doesn't send email. Share this link with ${e(c.first)}:</p><input class="input" value="${e(link)}" readonly onclick="this.select()"><a class="btn btn-red" style="margin-top:12px" href="${e(link)}">Open link</a>`;
      } catch (x) { btn.disabled = false; err.textContent = x.message; err.classList.remove("hidden"); }
    };
  }

  function dashboard() {
    const acct = YBL.currentAccount();
    if (!acct) { go("/account?mode=signin"); return; }
    const regs = YBL.familyRegistrations(acct.email).slice().sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    const drafts = Object.entries(YBL.drafts()).filter(([, x]) => x && x.step != null).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    const progIds = new Set(regs.map((r) => r.programId));
    const events = YBL.upcomingEvents().filter((ev) => ev.programs.includes("all") || ev.open || ev.programs.some((p) => progIds.has(p)) || acct.rsvps.includes(ev.id)).sort((a, b) => a.date.localeCompare(b.date));
    const tasks = [
      { done: true, t: "Create your account", s: "You're in! Welcome to YBL." },
      { done: regs.length > 0, t: "Register for a program", s: "Your child, yourself, or both", href: "/register" },
      { done: regs.some((r) => r.agreements.waiver), t: "Sign the participation waiver", s: "Signed online during registration", href: "/register" },
      { done: acct.rsvps.length > 0, t: "RSVP to an event", s: YBL.upcomingEvents().length ? "Workshops, games and community days" : "New events are posted soon", href: "/events" },
      { done: !!acct.goal, t: "Set a leadership goal", s: acct.goal ? `“${acct.goal}”` : "What do you want to accomplish this season?", action: "goal" },
      { done: !!acct.profileViewed, t: "Review your registration summary", s: "Make sure everything looks right", action: "summary" },
    ];
    const pct = Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100);
    const badges = [
      ["🎟️", "Registered", regs.length > 0], ["✍️", "Waiver signed", regs.some((r) => r.agreements.waiver)], ["📅", "First RSVP", acct.rsvps.length > 0],
      ["🎯", "Goal setter", !!acct.goal], ["👨‍👩‍👧", "Family of leaders", regs.length > 1], ["🏆", "All-star", pct === 100],
    ];
    const statusMsg = { Active: "Confirmed", Pending: "Under review", Waitlist: "Waitlisted", Inactive: "Inactive" };
    const isTeen = acct.role === "participant";
    const kids = acct.children || [];
    const welcome = new URLSearchParams(location.search).get("welcome") || !regs.length;
    const childRegs = (c) => regs.filter((r) => sameKid(r, c));
    const inKid = new Set(kids.flatMap((c) => childRegs(c).map((r) => r.id)));
    const linked = regs.filter((r) => r.familyEmail === acct.email && r.accountEmail !== acct.email && !inKid.has(r.id));
    const pname = (r) => (YBL.program(r.programId) || {}).name || "";
    const draftName = (k, x) => (k === "adult" ? "Family services for you" : [x["p.first"], x["p.last"]].filter(Boolean).join(" ") || (k === "self" ? "Your registration" : "New registration"));

    // Things that need the family's attention, most important first
    const att = [
      ...regs.filter((r) => isPending(r) && r.accountEmail !== acct.email).map((r) => ({ icon: "✍️", t: `Sign ${e(r.participant.first)}'s waiver`, s: `${e(r.participant.first)} signed up for ${e(pname(r))} and needs your signature.`, btn: `<a class="btn btn-sm btn-green" href="${signURL(r)}">Review &amp; sign</a>` })),
      ...regs.filter((r) => isPending(r) && r.accountEmail === acct.email).map((r) => ({ icon: "⏳", t: `Waiting on ${e(r.guardian.first || "your parent")}'s signature`, s: `For ${e(pname(r))}.${YBL.CLOUD ? ` We emailed ${e(r.guardian.email)} and will remind them.` : ""}`, btn: `<button class="btn btn-sm" data-resend="${r.id}">Send link again</button>` })),
      ...drafts.map(([k, x]) => ({ icon: "📝", t: `Finish registering: ${e(draftName(k, x))}`, s: `${(YBL.program(x.programId) || {}).name ? e(YBL.program(x.programId).name) + " · " : ""}your progress is saved.`, btn: `<a class="btn btn-sm btn-red" href="/register?resume=${encodeURIComponent(k)}">Resume →</a>` })),
      ...regs.filter((r) => r.status === "Waitlist").map((r) => ({ icon: "🕒", t: `${r.accountEmail === acct.email && r.type !== "youth" ? "You're" : e(r.participant.first) + " is"} on the waitlist`, s: `${e(pname(r))}. We'll email you when a spot opens.`, btn: "" })),
    ];
    const kidCard = (c) => {
      const cr = childRegs(c), current = cr.filter((r) => r.status !== "Inactive"), age = c.dob ? YBL.age(c.dob) : null;
      const acctLine = c.account ? `<span class="pill active">Has own login</span>` : c.invited ? `<span class="pill pending">Invite sent to ${e(c.invited)}</span>` : "";
      return `<div class="kid kid-card"><div class="avatar" style="background:var(--ink)">${e((c.first[0] || "") + (c.last[0] || ""))}</div>
        <div class="info"><b>${e(c.first)} ${e(c.last)}</b> ${acctLine}<small>${[c.grade && c.grade + " grade", age != null && "age " + age, c.school].filter(Boolean).map(e).join(" · ")}</small>
          <div class="child-progs">${current.map((r) => `<span class="pill ${r.status.toLowerCase()}">${e(pname(r))} · ${statusMsg[r.status] || r.status}</span>`).join("") || '<small class="muted">Not registered yet</small>'}</div>
          ${cr.length ? `<details class="kid-hist"><summary>History &amp; details (${cr.length})</summary>${cr.map((r) => `<div class="hist-row"><span><b>${e(pname(r))}</b><small>${e(r.session || "")} · ${statusMsg[r.status] || r.status} · ${r.createdAt ? YBL.mdy(String(r.createdAt).slice(0, 10)) : ""}${r.type === "self" ? " · signed up themselves" : ""}</small></span><span class="hist-act"><button class="link-btn" data-sum="${r.id}">Summary</button><button class="link-btn" data-upd="${r.id}">Update info</button></span></div>`).join("")}</details>` : ""}
        </div>
        <div class="kid-actions"><a class="btn btn-sm btn-red" href="/register?for=youth&child=${c.id}">${cr.length ? "Register again" : "Register"}</a><button class="btn btn-sm btn-quiet" data-edit-child="${c.id}">Edit</button>${!c.account && age != null && age >= 13 ? `<button class="btn btn-sm btn-quiet" data-invite="${c.id}">${c.invited ? "Resend invite" : "Own login"}</button>` : ""}</div></div>`;
    };
    const myRegs = regs.filter((r) => !inKid.has(r.id) && !linked.includes(r));
    const suggest = YBL.programs("youth").filter((p) => YBL.isOpen(p) && !progIds.has(p.id))[0];

    main.innerHTML = `
      <section class="dash-head"><div class="wrap">
        <div><span class="kicker" style="color:#ff6b70">${isTeen ? "My YBL" : "Family dashboard"}</span><h1 style="font-size:clamp(2rem,4.5vw,3rem);margin:0">${welcome ? `Welcome, ${e(acct.first)}!` : `Hey ${e(acct.first)}, welcome back!`}</h1><p class="muted-light" style="margin:6px 0 0">${isTeen ? `Here's your YBL journey in one place.${acct.parentEmail ? " Linked to your parent's family account." : ""}` : "Everything for your family in one place."}</p></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-red" href="${isTeen ? "/register?for=self" : "/register?for=youth"}">+ ${isTeen ? "Join a program" : "Register a child"}</a><a class="btn btn-ghost-light" href="/settings">Account settings</a><button class="btn btn-ghost-light" id="dash-signout">Sign out</button></div>
      </div></section>
      <div class="wrap dash-grid">
        <div style="display:grid;gap:20px;align-content:start">
          ${att.length ? `<div class="card pad attention"><h3 style="margin:0 0 6px">Needs your attention <span class="att-n">${att.length}</span></h3>${att.map((a) => `<div class="att-row"><i>${a.icon}</i><span><b>${a.t}</b><small>${a.s}</small></span>${a.btn}</div>`).join("")}</div>` : ""}
          ${welcome && !kids.length && !isTeen ? `<div class="card pad welcome-card"><span class="kicker">Welcome to YBL</span><h3>You're in, ${e(acct.first)}! Start by adding your children.</h3><p class="muted">Add each child once. Then register them for programs in a few taps, with your family info filled in for you.</p><div class="cta"><button class="btn btn-red" data-add-child>+ Add a child</button><a class="btn btn-quiet" href="/register?for=adult">Sign up for ${e(YBL.navLabel("family-services"))}</a></div></div>` : ""}
          ${isTeen && !regs.length ? `<div class="card pad welcome-card"><span class="kicker">Welcome to YBL</span><h3>Pick your first program, ${e(acct.first)}</h3><p class="muted">It takes about 5 minutes and every program is free.</p><div class="cta"><a class="btn btn-red" href="/register?for=self">Find a program</a></div></div>` : ""}
          ${isTeen ? "" : `<div class="card pad">
            <div class="card-head"><h3 style="margin:0">My children</h3><button class="btn btn-sm btn-red" data-add-child>+ Add child</button></div>
            ${kids.length ? kids.map(kidCard).join("") : `<p class="muted" style="margin:10px 0 0">Add your children once, then register them for programs in a few taps.</p>`}
            ${linked.length ? `<div class="linked"><b>Signed up themselves &amp; linked to you</b>${linked.map((r) => `<div class="linked-row"><span>${e(r.participant.first)} ${e(r.participant.last)} · <b>${e(pname(r))}</b> · ${statusMsg[r.status] || r.status}</span>${isPending(r) ? `<a class="btn btn-sm btn-green" href="${signURL(r)}">Sign their waiver</a>` : `<span class="pill active">Waiver signed</span>`}</div>`).join("")}</div>` : ""}
          </div>`}
          ${myRegs.length ? `<div class="card pad">
            <h3>${isTeen ? "My programs" : "My registrations"}</h3>
            ${myRegs.map((r) => { const p = YBL.program(r.programId) || {}; return `<div class="kid"><div class="avatar" style="background:${p.color || "#0d0d0d"}">${e(r.participant.first[0])}${e(r.participant.last[0])}</div><div class="info"><b>${e(r.participant.first)} ${e(r.participant.last)}</b><small>${e(p.name)} · ${YBL.isAdult(r) ? "You (family services)" : r.type === "self" ? (r.accountEmail === acct.email ? "You" : "Registered themselves · linked to you") : r.participantAccount === acct.email ? "Registered by your parent" : e(r.participant.grade) + " grade"} · ID ${e(r.memberId)}</small></div><span class="pill ${r.status.toLowerCase()}">${statusMsg[r.status] || r.status}</span><span class="hist-act"><button class="btn btn-quiet btn-sm" data-sum="${r.id}">Summary</button><button class="btn btn-quiet btn-sm" data-upd="${r.id}">Update</button></span></div>`; }).join("")}
          </div>` : ""}
          <div class="card pad">
            <div class="journey"><div class="ring" style="--p:${pct}"><div><span><b>${pct}%</b><small>Journey</small></span></div></div>
              <div><h3 style="margin-bottom:4px">Leadership journey</h3><p class="muted" style="margin:0">${pct === 100 ? "All-star! Every step complete. 🏆" : `${tasks.filter((t) => !t.done).length} quick steps left to get fully set up for the season.`}</p></div></div>
            <ul class="tasks">${tasks.map((t, i) => `<li class="${t.done ? "done" : ""}"><span class="box">${t.done ? "✓" : i + 1}</span><span class="txt"><b>${e(t.t)}</b><small>${e(t.s)}</small></span>${t.done ? "" : t.href ? `<a class="btn btn-sm" href="${t.href}">Start</a>` : `<button class="btn btn-sm" data-act="${t.action}">${t.action === "goal" ? "Set goal" : t.action === "summary" ? "Review" : "RSVP"}</button>`}</li>`).join("")}</ul>
          </div>
        </div>
        <div style="display:grid;gap:20px;align-content:start">
          <div class="card pad">
            <h3>Upcoming events</h3>
            ${events.length ? "" : `<p class="muted" style="font-size:.92rem;margin:0">No events scheduled right now. <a href="/events">See the events page</a> or follow <a href="${e(igLink().url)}" target="_blank" rel="noopener">${e(igLink().h)}</a>.</p>`}
            ${events.map((ev) => { const dt = new Date(ev.date); const going = acct.rsvps.includes(ev.id); return `<div class="event"><div class="date"><small>${dt.toLocaleDateString("en-US", { month: "short" })}</small><b>${dt.getDate()}</b></div><div class="info"><b>${e(ev.title)}</b><small>${dt.toLocaleDateString("en-US", { weekday: "short" })} ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · ${e(ev.place)}</small></div><button class="btn btn-sm ${going ? "btn-green" : "btn-quiet"}" data-rsvp="${ev.id}">${going ? "✓ Going" : "RSVP"}</button></div>`; }).join("") }
          </div>
          <div class="card pad"><h3>Badges</h3><p class="muted" style="font-size:.9rem">Unlock badges as you get involved.</p><div class="badges">${badges.map(([i, n, on]) => `<div class="badge ${on ? "on" : ""}"><i>${i}</i>${n}</div>`).join("")}</div></div>
          ${suggest ? `<div class="card pad" style="background:var(--ink);color:#fff;border:0"><span class="kicker">Explore more</span><h3>${e(suggest.name)}</h3><p class="muted-light" style="font-size:.92rem">${e(suggest.desc || "")}</p><a class="btn btn-red btn-sm" href="/program/${suggest.id}">Learn more</a></div>` : ""}
        </div>
      </div>`;

    $("#dash-signout").onclick = () => { YBL.signOut(); toast("You've been signed out."); go("/"); };
    $$("[data-add-child]").forEach((b) => (b.onclick = () => childForm()));
    $$("[data-edit-child]").forEach((b) => (b.onclick = () => childForm(kids.find((c) => c.id === b.dataset.editChild))));
    $$("[data-invite]").forEach((b) => (b.onclick = () => inviteTeen(kids.find((c) => c.id === b.dataset.invite))));
    $$("[data-upd]").forEach((b) => (b.onclick = () => editRegistration(YBL.registration(b.dataset.upd), dashboard)));
    $$("[data-rsvp]").forEach((b) => (b.onclick = () => {
      const id = b.dataset.rsvp, set = new Set(acct.rsvps);
      set.has(id) ? set.delete(id) : set.add(id);
      YBL.updateAccount({ rsvps: [...set] });
      toast(set.has(id) ? `You're on the list! ${YBL.CLOUD ? "We emailed you the details. " : ""}🎉` : "RSVP removed.");
      dashboard();
    }));
    $$("[data-resend]").forEach((b) => (b.onclick = () => { const r = YBL.registration(b.dataset.resend); shareMenu(b, { url: siteURL(signURL(r)), title: "waiver signing link", text: `Please sign my Young Born Leaders waiver for ${pname(r)}:` }); }));
    $$("[data-sum]").forEach((b) => (b.onclick = () => { openModal("Registration Summary", YBL.summaryHTML(YBL.registration(b.dataset.sum)), { print: true }); if (!acct.profileViewed) { YBL.updateAccount({ profileViewed: true }); setTimeout(dashboard, 0); } }));
    $$("[data-act]").forEach((b) => (b.onclick = () => {
      const a = b.dataset.act;
      if (a === "summary") { if (!regs.length) return toast("Register for a program first."); openModal("Registration Summary", YBL.summaryHTML(regs[0]), { print: true }); YBL.updateAccount({ profileViewed: true }); dashboard(); }
      if (a === "goal") {
        const m = openModal("Set a leadership goal", `<div class="pad"><p class="muted">Pick one or write your own. We'll share it with your program leader.</p><div class="chips" style="margin-bottom:14px">${["Improve my grades", "Make the varsity team", "Get into my dream college", "Lead a community project", "Speak up with confidence"].map((g) => `<button type="button" class="btn btn-quiet btn-sm" data-g="${g}">${g}</button>`).join("")}</div><label class="field"><span>Goal this season</span><input class="input" id="goal-in" maxlength="120" value="${e(acct.goal)}"></label><button class="btn btn-red" style="margin-top:16px" id="goal-save">Save goal</button></div>`);
        $$("[data-g]", m.el).forEach((x) => (x.onclick = () => ($("#goal-in", m.el).value = x.dataset.g)));
        $("#goal-save", m.el).onclick = () => { const v = $("#goal-in", m.el).value.trim(); if (!v) return; YBL.updateAccount({ goal: v }); m.close(); toast("Goal set! Badge unlocked 🎯"); dashboard(); };
      }
    }));
  }

  /* ---------------- Teen activates the account their parent set up (/join?invite=…) ---------------- */
  // Marketing email footer link: /unsubscribe?t=<token> (supabase/migrations/2026-12-05-marketing.sql)
  async function unsubscribePage(params, resub = false) {
    const t = params.get("t") || "";
    const card = (inner) => `<section class="auth-mini wrap"><div class="card pad auth-mini-card" style="text-align:center"><img src="assets/logo-ybl.png" alt="" style="width:84px;margin:0 auto 10px;display:block">${inner}</div></section>`;
    document.title = "Email preferences · Young Born Leaders";
    main.innerHTML = card(`<p class="muted">One moment…</p>`);
    let who = null;
    try { who = /^[0-9a-f-]{36}$/i.test(t) && YBL.unsubscribe ? await YBL.unsubscribe(t, resub) : null; } catch (x) { who = null; }
    if (!who) { main.innerHTML = card(`<h2>This link didn't work</h2><p class="muted">It may be incomplete. To stop YBL emails, reply to any of our emails with "unsubscribe" or write to <a href="mailto:ybleaders29@gmail.com?subject=Unsubscribe">ybleaders29@gmail.com</a>.</p>`); return; }
    main.innerHTML = resub
      ? card(`<h2>You're back on the list 🎉</h2><p class="muted">${e(who)} will get YBL news and updates again.</p><a class="btn btn-red" href="/">Visit ybleaders.org</a>`)
      : card(`<h2>You're unsubscribed</h2><p class="muted">${e(who)} won't get YBL marketing emails anymore. Emails about your own registrations (like waivers) still come through.</p><button class="btn btn-quiet" id="u-back">Oops, resubscribe me</button>`);
    if ($("#u-back")) $("#u-back").onclick = () => unsubscribePage(params, true);
  }

  // Public share kit from Marketing → Social & print: /kit?t=<token> (only kits switched to "Anyone with the link")
  async function kitPage(params) {
    const t = params.get("t") || "";
    document.title = "Share kit · Young Born Leaders";
    main.innerHTML = `<section class="wrap kit-pg-load"><p class="muted">Loading the share kit…</p></section>`;
    const localKit = (tok) => { try { const k = ((JSON.parse(localStorage.getItem("ybl-studio-preview")) || {}).kits || []).find((x) => x.token === tok && x.shared); return k ? { name: k.name, data: k.data } : null; } catch (x) { return null; } };
    let k = null;
    try { k = /^[A-Za-z0-9]{8,64}$/.test(t) ? (YBL.getKit ? await YBL.getKit(t) : localKit(t)) : null; } catch (x) { k = null; }
    if (!k) {
      main.innerHTML = `<section class="auth-mini wrap"><div class="card pad auth-mini-card" style="text-align:center"><img src="assets/logo-ybl.png" alt="" style="width:84px;margin:0 auto 10px;display:block"><h2>This share kit isn't available</h2><p class="muted">The link may be incomplete, or the YBL team turned sharing off. Ask whoever sent it for a fresh link.</p><a class="btn btn-red" href="/">Visit ybleaders.org</a></div></section>`;
      return;
    }
    const D = k.data || {}, items = D.items || [];
    const PL = [["instagram", "Instagram"], ["facebook", "Facebook"], ["linkedin", "LinkedIn"], ["x", "X"], ["tiktok", "TikTok"]];
    const cap = (p) => {
      let c = String(((D.captions || {})[p] || "").trim() || D.caption || "").trim();
      if (D.link) c += (p === "instagram" || p === "tiktok") ? (c ? "\n\n" : "") + "🔗 Link in bio" : (c ? "\n\n" : "") + D.link;
      if (D.hashtags) c += (c ? "\n\n" : "") + String(D.hashtags).trim();
      return c;
    };
    const size = (it) => it.size || String(it.label || "").split(" · ").pop() || "Image";
    const canShare = !!(navigator.canShare && navigator.share);
    let plat = "instagram";
    document.title = `${k.name} · Share kit · Young Born Leaders`;
    main.innerHTML = `<section class="kit-pg-hero"><div class="wrap"><img src="assets/logo-ybl.png" alt="" class="kit-pg-logo"><span class="kicker">Share kit</span><h1>${e(k.name)}</h1>${D.intro ? `<p>${e(D.intro)}</p>` : ""}
        <div class="kit-pg-steps"><span><b>1</b> Save an image</span><span><b>2</b> Copy the caption</span><span><b>3</b> Post &amp; tag @yb.leaders</span></div></div></section>
      <section class="wrap kit-pg-body">
        <div class="kit-pg-imgs">${items.length ? items.map((it, i) => `<figure class="kit-pg-item"><img src="${e(it.url)}" alt="${e(it.label || "")}" loading="lazy"><figcaption><div><b>${e(size(it))}</b><small>${e(it.w || "")}×${e(it.h || "")}</small></div><span><button class="btn btn-sm btn-red" data-dl="${i}">Save</button>${canShare ? `<button class="btn btn-sm btn-quiet" data-sh="${i}">Share</button>` : ""}</span></figcaption></figure>`).join("") : '<p class="muted">The images are on their way. Check back soon.</p>'}</div>
        <aside class="kit-pg-cap"><div class="card pad"><h3>Caption</h3><div class="kit-pg-tabs" id="kc-tabs">${PL.map(([p, l]) => `<button type="button" data-p="${p}">${l}</button>`).join("")}</div>
          <pre id="kc-text"></pre><button class="btn btn-red" id="kc-copy" style="width:100%">Copy caption</button>
          ${D.link ? `<p class="kit-pg-link">Link: <a href="${e(D.link)}" target="_blank" rel="noopener">${e(D.link.replace(/^https?:\/\//, ""))}</a> <button type="button" class="kit-pg-mini" id="kc-link">Copy</button></p>` : ""}
          <p class="muted kit-pg-thanks">Tag <b>@yb.leaders</b> so we can share it too. Thank you for spreading the word ❤️</p></div></aside>
      </section>`;
    const draw = () => { $$("#kc-tabs [data-p]").forEach((b) => b.classList.toggle("on", b.dataset.p === plat)); $("#kc-text").textContent = cap(plat) || "No caption yet."; };
    $$("#kc-tabs [data-p]").forEach((b) => (b.onclick = () => { plat = b.dataset.p; draw(); }));
    const copy = (txt, msg) => (navigator.clipboard ? navigator.clipboard.writeText(txt).then(() => toast(msg)) : toast("Select the text and copy it."));
    $("#kc-copy").onclick = () => copy(cap(plat), "Caption copied. Paste it in your post!");
    if ($("#kc-link")) $("#kc-link").onclick = () => copy(D.link, "Link copied");
    const file = async (it) => { const r = await fetch(it.url); const b = await r.blob(); const ext = /png/.test(b.type) ? "png" : "jpg"; return new File([b], `YBL - ${String(k.name).replace(/[\\/:*?"<>|]+/g, "-")} - ${size(it)}.${ext}`, { type: b.type }); };
    $$("[data-dl]").forEach((b) => (b.onclick = async () => {
      const it = items[Number(b.dataset.dl)]; b.disabled = true;
      try { const f = await file(it); const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.parentNode.removeChild(a); }, 1500); }
      catch (x) { window.open(it.url, "_blank"); }
      b.disabled = false;
    }));
    $$("[data-sh]").forEach((b) => (b.onclick = async () => {
      const it = items[Number(b.dataset.sh)];
      try { const f = await file(it); const data = { files: [f], text: cap(plat) }; if (navigator.canShare(data)) await navigator.share(data); else await navigator.share({ url: it.url, text: cap(plat) }); copy(cap(plat), "Caption copied too, in case you need it"); }
      catch (x) { if (x && x.name !== "AbortError") toast("Sharing isn't available here. Use Save instead."); }
    }));
    draw();
  }

  async function joinInvite(params) {
    const token = params.get("invite") || "";
    const card = (inner) => `<section class="auth-mini wrap"><div class="card pad auth-mini-card"><img src="assets/logo-ybl.png" alt="" style="width:84px;margin:0 auto 10px;display:block">${inner}</div></section>`;
    main.innerHTML = card(`<p class="muted" style="text-align:center">Loading your invitation…</p>`);
    const inv = token ? await YBL.getChildInvite(token) : null;
    if (!inv) { main.innerHTML = card(`<h2 style="text-align:center">Invitation not found</h2><p class="muted" style="text-align:center">This link is incomplete or was replaced by a newer one. Ask your parent to send it again from their YBL dashboard.</p>`); return; }
    if (inv.claimed) { main.innerHTML = card(`<h2 style="text-align:center">Already activated</h2><p class="muted" style="text-align:center">This account is set up. Sign in with ${e(inv.email)}.</p><a class="btn btn-red" style="width:100%" href="/account?mode=signin">Sign in</a>`); return; }
    const acct = YBL.currentAccount();
    if (acct && acct.email === inv.email) {
      try { await YBL.claimChildInvite(token); toast(`You're all set, ${inv.first}! 🎉`); go("/dashboard?welcome=1", true); }
      catch (x) { main.innerHTML = card(`<h2 style="text-align:center">Couldn't activate</h2><p class="muted" style="text-align:center">${e(x.message)}</p>`); }
      return;
    }
    if (acct) { main.innerHTML = card(`<h2 style="text-align:center">You're signed in as someone else</h2><p class="muted" style="text-align:center">This invitation is for <b>${e(inv.email)}</b>, but you're signed in as ${e(acct.email)}.</p><button class="btn btn-red" style="width:100%" id="j-out">Sign out and continue</button>`); $("#j-out").onclick = () => { YBL.signOut(); joinInvite(params); }; return; }
    main.innerHTML = card(`<span class="kicker" style="display:block;text-align:center">Your own YBL account</span>
      <h2 style="text-align:center;margin:4px 0 6px">Hey ${e(inv.first)}! 👋</h2>
      <p class="muted" style="text-align:center">${e(inv.parent || "Your parent")} set up your account. Your programs and info are already there. Just choose a password.</p>
      <div class="form-error hidden"></div>
      <form class="grid" novalidate>
        <label class="field"><span>Email</span><input class="input" value="${e(inv.email)}" disabled></label>
        <label class="field"><span>Mobile phone <small class="muted">(optional)</small></span><input class="input" name="phone" type="tel" data-phone autocomplete="tel"></label>
        <label class="field"><span>Create password</span><input class="input" name="password" type="password" autocomplete="new-password" placeholder="8+ characters, a number &amp; a symbol"></label>
        <label class="check"><input type="checkbox" name="terms"><span style="font-size:.88rem">I agree to receive YBL program updates.</span></label>
        <button class="btn btn-red" type="submit">Activate my account →</button>
      </form>
      <p class="muted" style="text-align:center;font-size:.88rem;margin:14px 0 0">Already have a YBL account with this email? <a href="/account?mode=signin&next=${encodeURIComponent("/join?invite=" + token)}">Sign in</a></p>`);
    const form = $("form", main), err = $(".form-error", main);
    wirePhones(form);
    YBL.passwordMeter(form.password);
    form.onsubmit = async (ev) => {
      ev.preventDefault(); err.classList.add("hidden");
      const v = Object.fromEntries(new FormData(form));
      if (v.phone && v.phone.replace(/\D/g, "").length !== 10) { err.textContent = "Enter a 10-digit phone number, or leave it blank."; err.classList.remove("hidden"); return; }
      if (!v.terms) { err.textContent = "Please check the box to continue."; err.classList.remove("hidden"); return; }
      const btn = $("button", form); btn.disabled = true;
      try {
        await YBL.createAccount({ first: inv.first, last: inv.last, email: inv.email, phone: v.phone || "", password: v.password, role: "participant", dob: inv.dob || "", next: `/join?invite=${token}` });
        await YBL.claimChildInvite(token);
        toast(`You're all set, ${inv.first}! 🎉`);
        go("/dashboard?welcome=1", true);
      } catch (x) {
        if (x.confirm) { checkEmail(x.email); return; }
        btn.disabled = false; err.textContent = x.message; err.classList.remove("hidden");
      }
    };
  }

  /* ---------------- Forgot password ---------------- */
  function forgotPassword(params) {
    if (YBL.CLOUD) return forgotPasswordCloud(params);
    main.innerHTML = `<section class="auth-mini wrap"><div class="card pad auth-mini-card">
      <img src="assets/logo-ybl.png" alt="" style="width:84px;margin:0 auto 10px;display:block">
      <h2 style="text-align:center;margin-bottom:4px">Reset your password</h2>
      <p class="muted" style="text-align:center">Enter the email and mobile number on your YBL account, then choose a new password.</p>
      <div class="form-error hidden"></div>
      <form class="grid" novalidate>
        <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" required value="${e(params.get("email") || "")}"></label>
        <label class="field"><span>Mobile phone on your account</span><input class="input" name="phone" type="tel" autocomplete="tel" data-phone required></label>
        <label class="field"><span>New password</span><input class="input" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="8+ characters, a number &amp; a symbol"></label>
        <button class="btn btn-red" type="submit">Save new password</button>
      </form>
      <p class="muted" style="text-align:center;font-size:.88rem;margin:14px 0 0">Remembered it? <a href="/account?mode=signin">Sign in</a> · Need help? <a href="/contact">Contact us</a></p>
    </div></section>`;
    const form = $("form", main), err = $(".form-error", main);
    wirePhones(form);
    YBL.passwordMeter(form.password);
    form.onsubmit = async (ev) => {
      ev.preventDefault(); err.classList.add("hidden");
      const d = Object.fromEntries(new FormData(form));
      try {
        const a = await YBL.resetPassword(d.email, d.phone, d.password);
        toast("Password updated. You're signed in.");
        if (YBL.isStaff(a) && !YBL.familyRegistrations(a.email).length) { location.href = "/admin.html"; return; }
        go(a.role === "staff" ? "/settings" : "/dashboard");
      } catch (x) { err.textContent = x.message; err.classList.remove("hidden"); }
    };
  }

  function forgotPasswordCloud(params) {
    const acct = YBL.currentAccount();
    const card = (inner) => `<section class="auth-mini wrap"><div class="card pad auth-mini-card"><img src="assets/logo-ybl.png" alt="" style="width:84px;margin:0 auto 10px;display:block">${inner}</div></section>`;
    if (params.has("recovery")) {
      if (!acct) { main.innerHTML = card(`<h2 style="text-align:center">Link expired</h2><p class="muted" style="text-align:center">This reset link has expired or was already used.</p><a class="btn btn-red" style="width:100%" href="/forgot-password">Send a new link</a>`); return; }
      main.innerHTML = card(`<h2 style="text-align:center;margin-bottom:4px">Choose a new password</h2>
        <p class="muted" style="text-align:center">For ${e(acct.email)}</p><div class="form-error hidden"></div>
        <form class="grid" novalidate><label class="field"><span>New password</span><input class="input" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="8+ characters, a number &amp; a symbol"></label>
        <button class="btn btn-red" type="submit">Save new password</button></form>`);
      const form = $("form", main), err = $(".form-error", main);
      YBL.passwordMeter(form.password);
      form.onsubmit = async (ev) => {
        ev.preventDefault(); err.classList.add("hidden");
        try {
          const a = await YBL.setNewPassword(form.password.value);
          toast("Password updated. You're signed in.");
          if (YBL.isStaff(a) && !YBL.familyRegistrations(a.email).length) { location.href = "/admin.html"; return; }
          go(a.role === "staff" ? "/settings" : "/dashboard");
        } catch (x) { err.textContent = x.message; err.classList.remove("hidden"); }
      };
      return;
    }
    main.innerHTML = card(`<h2 style="text-align:center;margin-bottom:4px">Reset your password</h2>
      <p class="muted" style="text-align:center">Enter the email on your YBL account and we'll send you a link to choose a new password.</p>
      <div class="form-error hidden"></div>
      <form class="grid" novalidate><label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" required value="${e(params.get("email") || "")}"></label>
      <button class="btn btn-red" type="submit">Email me a reset link</button></form>
      <p class="muted" style="text-align:center;font-size:.88rem;margin:14px 0 0">Remembered it? <a href="/account?mode=signin">Sign in</a> · Need help? <a href="/contact">Contact us</a></p>`);
    const form = $("form", main), err = $(".form-error", main);
    form.onsubmit = async (ev) => {
      ev.preventDefault(); err.classList.add("hidden");
      const email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Enter a valid email address."; err.classList.remove("hidden"); return; }
      const btn = $("button", form); btn.disabled = true;
      try {
        await YBL.requestPasswordReset(email);
        main.innerHTML = card(`<h2 style="text-align:center">Check your email</h2><p style="text-align:center">If <b>${e(email)}</b> has a YBL account, a reset link is on its way.</p><p class="muted" style="text-align:center;font-size:.88rem">Don't see it? Check spam, or <a href="/contact">contact us</a>.</p>`);
      } catch (x) { btn.disabled = false; err.textContent = x.message; err.classList.remove("hidden"); }
    };
  }

  /* ---------------- Account settings ---------------- */
  function accountSettings() {
    const acct = YBL.currentAccount();
    if (!acct) { go("/account?mode=signin"); return; }
    const staff = YBL.isStaff(acct);
    main.innerHTML = `<section class="auth-mini wrap" style="max-width:760px">
      <div style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap;margin-bottom:16px">
        <div><span class="kicker">Account</span><h1 style="margin:0;font-size:clamp(1.8rem,4vw,2.4rem)">Account settings</h1><p class="muted" style="margin:4px 0 0">${e(acct.email)}</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${acct.role === "staff" ? "" : `<a class="btn btn-sm btn-quiet" href="/dashboard">← My dashboard</a>`}${staff ? `<a class="btn btn-sm btn-dark" href="/admin.html">⚙ Admin console</a>` : ""}</div>
      </div>
      <div class="card pad" style="margin-bottom:18px"><h3>Your details</h3>
        <div class="form-error hidden" id="prof-err"></div>
        <form class="grid g2" id="prof-form" novalidate>
          <label class="field"><span>First name</span><input class="input" name="first" required value="${e(acct.first || "")}"></label>
          <label class="field"><span>Last name</span><input class="input" name="last" required value="${e(acct.last || "")}"></label>
          <label class="field"><span>Mobile phone</span><input class="input" name="phone" type="tel" data-phone value="${e(acct.phone || "")}"></label>
          <label class="field"><span>Email</span><input class="input" value="${e(acct.email)}" disabled><small class="muted" style="font-size:.78rem">To change your email, <a href="/contact">contact YBL</a>.</small></label>
          <button class="btn btn-red span2" type="submit">Save details</button>
        </form></div>
      <div class="card pad" style="margin-bottom:18px"><h3>Change password</h3>
        <div class="form-error hidden" id="pw-err"></div>
        <form class="grid g2" id="pw-form" novalidate>
          <label class="field"><span>Current password</span><input class="input" name="current" type="password" autocomplete="current-password" required></label>
          <label class="field"><span>New password</span><input class="input" name="next" type="password" autocomplete="new-password" minlength="8" required placeholder="8+ characters, a number &amp; a symbol"></label>
          <button class="btn span2" type="submit">Update password</button>
        </form>
        <p class="muted" style="font-size:.85rem;margin:10px 0 0">Forgot your current password? <a href="/forgot-password?email=${encodeURIComponent(acct.email)}">Reset it</a>.</p></div>
      <div class="card pad" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><b>Sign out</b><div class="muted" style="font-size:.9rem">Sign out of YBL on this device.</div></div><button class="btn btn-quiet" id="set-signout">Sign out</button></div>
    </section>`;
    const pf = $("#prof-form"), pe = $("#prof-err");
    wirePhones(pf);
    pf.onsubmit = (ev) => {
      ev.preventDefault(); pe.classList.add("hidden");
      const d = Object.fromEntries(new FormData(pf));
      if (!d.first.trim() || !d.last.trim()) { pe.textContent = "First and last name are required."; pe.classList.remove("hidden"); return; }
      if (d.phone && d.phone.replace(/\D/g, "").length !== 10) { pe.textContent = "Enter a 10-digit phone number."; pe.classList.remove("hidden"); return; }
      YBL.updateAccount({ first: d.first.trim(), last: d.last.trim(), phone: d.phone });
      toast("Details saved."); renderNav("settings");
    };
    const wf = $("#pw-form"), we = $("#pw-err");
    YBL.passwordMeter(wf.next);
    wf.onsubmit = async (ev) => {
      ev.preventDefault(); we.classList.add("hidden");
      const d = Object.fromEntries(new FormData(wf));
      try { await YBL.changePassword(d.current, d.next); wf.reset(); wf.next.dispatchEvent(new Event("input")); toast("Password updated."); }
      catch (x) { we.textContent = x.message; we.classList.remove("hidden"); }
    };
    $("#set-signout").onclick = () => { YBL.signOut(); toast("You've been signed out."); go("/"); };
  }

  // Shown after sign-up when the account must be confirmed by email (cloud mode)
  function checkEmail(email, staff = false) {
    window.scrollTo(0, 0);
    main.innerHTML = `<section class="auth-mini wrap"><div class="card pad auth-mini-card" style="text-align:center">
      <img src="assets/logo-ybl.png" alt="" style="width:84px;margin:0 auto 10px;display:block">
      <span class="kicker">One more step</span>
      <h2 style="margin:4px 0 8px">Check your email</h2>
      <p>We sent a confirmation link to <b>${e(email)}</b>. Tap it on your phone or computer to finish setting up your account${staff ? " and open the admin console" : ""}.</p>
      <p class="muted" style="font-size:.88rem">Don't see it? Check your spam or promotions folder. The link expires in 24 hours.</p>
      <p class="muted" style="font-size:.88rem;margin:14px 0 0">Already confirmed? <a href="${staff ? "/admin.html" : "/account?mode=signin"}">Sign in</a> · Need help? <a href="/contact">Contact us</a></p>
    </div></section>`;
  }

  window.YBLUI = { igLink, isLeague, programCard, eventCard, openProgram, shareMenu, SHARE_ICONS, siteURL, socialLinks };
  if (YBL.CLOUD) {
    main.innerHTML = `<div style="min-height:60vh;display:grid;place-items:center"><img src="assets/logo-ybl.png" alt="Loading" style="width:72px;opacity:.5"></div>`;
    YBL.ready.then(() => { route(); const n = YBL.authNotice && YBL.authNotice(); if (n) toast(n); });
  } else route();
})();
