/* Young Born Leaders — public website pages (Our Story/About, Programs, Family Services, Events, College & Career/Resources, Support YBL/Get Involved, Contact, Gallery, Privacy).
 * app.js owns routing, the home page and registration; it calls window.YBLPages[name](params) and exposes shared UI on window.YBLUI. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const e = YBL.esc;
  const UI = () => window.YBLUI;
  const main = () => $("#main");
  const ph = (f) => `assets/photos/${f}`;

  const VALUES = [
    { icon: "◎", t: "Accessibility", d: "Post-secondary education should be within reach for every young person. We clear the path so our youth can overcome the obstacles in front of them, and the skills they build here last well beyond college." },
    { icon: "✚", t: "Support", d: "With the right guidance, success is within reach. Everything we offer is free to our members, so their only priority is chasing their goals. We stay with them through school and beyond." },
    { icon: "▲", t: "Empowerment", d: "We believe in our members and push them toward extraordinary things. They sit at the center of our programs. Their goals are our goals, and their feedback shapes what we build." },
    { icon: "★", t: "Experiences", d: "A member-first approach means new opportunities: campus tours, competitions, networking and events that spark growth and joy." },
  ];

  // Dark page header with a photo
  const hero = ({ kicker, title, sub, photo, pos = "center", actions = "" }) => `
    <section class="page-hero">
      ${photo ? `<img class="page-hero-bg" src="${ph(photo)}" alt="" style="object-position:${pos}">` : ""}
      <div class="wrap page-hero-inner"><span class="kicker">${kicker}</span><h1>${title}</h1>${sub ? `<p class="lead">${sub}</p>` : ""}${actions ? `<div class="cta">${actions}</div>` : ""}</div>
    </section><div class="tricolor"></div>`;

  const sectionHead = (kicker, title, sub = "") => `<div class="section-head"><div><span class="kicker">${kicker}</span><h2>${title}</h2></div>${sub ? `<p class="muted" style="max-width:440px;margin:0">${sub}</p>` : ""}</div>`;

  const ctaBand = (title, text, actions) => `<section class="section wrap"><div class="cta-band"><div><h2>${title}</h2><p>${text}</p></div><div class="cta">${actions}</div></div></section>`;

  // Scrolling ticker of partner names (list repeated so the loop is seamless; static when reduced motion is on)
  const partnersStrip = () => {
    const names = (cls) => YBL.site().partners.map((p) => `<span class="${cls}">${e(p)}</span>`).join("");
    return `<div class="marquee" role="img" aria-label="Partners and sponsors: ${e(YBL.site().partners.join(", "))}"><div class="marquee-track" aria-hidden="true">${names("")}${names("dup")}</div></div>`;
  };

  // Story cards always look the same, whatever people submit: quotes end on a full sentence, the line under the
  // name stays short, and people without a photo get a branded initials panel instead of an empty space.
  const cleanQuote = (q) => {
    q = String(q || "").replace(/\s+/g, " ").trim().replace(/^["“”']+|["“”']+$/g, "");
    if (q.length <= 320) return q;
    const cut = q.slice(0, 320);
    const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    return end > 120 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…";
  };
  // Full text behind a "Read full story" arrow when the card shows a shortened quote (or the member wrote more)
  const fullStory = (t) => {
    const full = String(t.story || t.quote || "").replace(/\r/g, "").trim();
    const flat = full.replace(/\s+/g, " ").replace(/^["“”']+|["“”']+$/g, "");
    if (!full || flat === cleanQuote(t.quote)) return "";
    const paras = full.split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean);
    return `<details class="t-more"><summary><span>Read full story</span><i aria-hidden="true">▾</i></summary><div class="t-full">${paras.map((x) => `<p>${e(x)}</p>`).join("")}</div></details>`;
  };
  const cleanRole = (r) => String(r || "").split(" · ").map((part) => {
    let x = part.replace(/\s+/g, " ").trim().replace(/^(i am|i'm|im)\s+(currently\s+)?(an?\s+)?/i, "");
    if (x.length > 60) x = x.split(/\s*[.;(]\s*|,\s+(?=(?:and|pursuing|where|while|with)\b)/i)[0];
    if (x.length > 60) x = x.slice(0, 60).replace(/\s+\S*$/, "") + "…";
    return x.charAt(0).toUpperCase() + x.slice(1);
  }).filter(Boolean).join(" · ");
  const initials = (n) => String(n || "YBL").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const testimonial = (t) => t ? `<figure class="testimonial ${t.photo ? "" : "no-photo"}">${t.photo
    ? `<img src="${e(t.photo)}" alt="${e(t.name)}" style="object-position:${YBL.focus(t.photo)}">`
    : `<div class="t-mark" aria-hidden="true"><span>${e(initials(t.name))}</span><img src="assets/logo-ybl-sm.png" alt=""></div>`}
    <blockquote><p class="t-short">“${e(cleanQuote(t.quote))}”</p>${fullStory(t)}<figcaption><b>${e(t.name)}</b>${t.role ? `<span>${e(cleanRole(t.role))}</span>` : ""}</figcaption></blockquote></figure>` : "";

  // Shared form handling: validates required/email fields, saves to the staff inbox, shows a thank-you
  function wireForm(form, type, { required = [], success, extra = () => ({}) }) {
    $$("[data-phone]", form).forEach((i) => i.addEventListener("input", () => (i.value = YBL.formatPhone(i.value))));
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      $$("input[type=checkbox][name]", form).forEach((c) => { if (form.querySelectorAll(`[name="${c.name}"]`).length > 1) d[c.name] = $$(`[name="${c.name}"]:checked`, form).map((x) => x.value); });
      let first = null;
      required.forEach((k) => {
        const el = form.elements[k];
        const box = el && (el.closest ? el.closest(".field, .check") : null) || (el && el[0] && el[0].closest(".field, .check, .chips-field"));
        let bad = Array.isArray(d[k]) ? !d[k].length : !String(d[k] || "").trim();
        if (!bad && /email/i.test(k)) bad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d[k]);
        if (box) box.classList.toggle("invalid", bad);
        if (bad && !first) first = box;
      });
      if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); toast("Please complete the highlighted fields."); return; }
      YBL.addInbox(type, { ...d, ...extra(d) });
      const box = form.closest(".form-card") || form;
      box.innerHTML = `<div class="form-success"><div class="done-check" style="width:64px;height:64px;margin:0 auto 14px"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div>${success(d)}</div>`;
    });
  }

  const field = (name, label, { type = "text", req = false, ph = "", span = "", opts, area = false, hint = "" } = {}) => `<label class="field ${span}"><span>${label}${req ? " <em>*</em>" : ""}</span>${opts ? `<select class="input" name="${name}"><option value="">Select…</option>${opts.map((o) => `<option>${e(o)}</option>`).join("")}</select>` : area ? `<textarea class="input" name="${name}" placeholder="${e(ph)}"></textarea>` : `<input class="input" name="${name}" type="${type === "phone" ? "tel" : type}" ${type === "phone" ? "data-phone" : ""} placeholder="${e(ph)}">`}${hint ? `<div class="hint">${hint}</div>` : ""}<div class="err">${/email/i.test(name) ? "Enter a valid email" : "Required"}</div></label>`;
  const chips = (name, items) => `<div class="chips">${items.map((i) => `<label class="chip"><input type="checkbox" name="${name}" value="${e(i)}"><span>${e(i)}</span></label>`).join("")}</div>`;

  /* ---------------- About ---------------- */
  const teamCard = (m, lead) => `<article class="member ${lead ? "lead-member" : ""}">${m.photo ? `<figure class="m-photo"><img src="${e(m.photo)}" alt="${e(m.caption || m.name)}">${m.caption ? `<figcaption>${e(m.caption)}</figcaption>` : ""}</figure>` : `<div class="avatar-lg">${e(m.name.split(" ").map((x) => x[0]).join("").slice(0, 2))}</div>`}<div><span class="kicker">${e((m.role || "").trim())}</span><h3>${e(m.name)}</h3>${String(m.bio || "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${e(x)}</p>`).join("")}${/^https:\/\/(www\.)?linkedin\.com\//.test(m.linkedin || "") ? `<a class="m-link" href="${e(m.linkedin)}" target="_blank" rel="noopener">LinkedIn ↗</a>` : ""}</div></article>`;

  function about() {
    const S = YBL.site();
    main().innerHTML = hero({ kicker: "About YBL", title: "Built by the community<br>to support all communities.", sub: "Young Born Leaders (YBL) empowers natural-born leaders while cultivating the next generation of rising leaders through mentorship, education, sports, and community engagement.", photo: "share-the-love.jpg", pos: "center 35%" }) + `
      <section class="section wrap split">
        <div>
          <span class="kicker">Our story</span><h2>From Young Bantu Leaders to Young Born Leaders</h2>
          <p>Young Born Leaders began in 2018 as <b>Young Bantu Leaders</b>, founded by Abdi Lugundi to give Somali Bantu youth in his community the educational and emotional support he wished more students had.</p>
          <p>In 2020 we became <b>Young Born Leaders</b> so every young person ready to lead could find a home with us. Today we run the Born &amp; Rising Leaders mentorship program, 1:1 Mentoring and YBL Sports, plus ${e(YBL.navLabel("family-services"))} for parents and guardians.</p>
          <p class="slogan">“Influence the Culture, Change the World.”</p>
          <p class="muted">Young Born Leaders is a fiscally sponsored project of New Sun Rising.</p>
        </div>
        <div class="photo-stack"><img src="${ph("ybl-group-shirts.jpg")}" alt="Young Born Leaders members in YBL shirts" style="object-position:center 25%"><img src="${ph("carlow-visit.jpg")}" alt="YBL members on a Carlow University visit" style="object-position:center 40%"></div>
      </section>

      <section class="section"><div class="mission-band"><div class="wrap">
        <span class="kicker">Our mission</span>
        <p class="mission-quote">We are dedicated to assisting at-risk youth in low-income and marginalized communities with academic needs, providing college preparation and support coupled with personalized guidance, <em>especially for first-generation students.</em></p>
      </div></div></section>

      <section class="section wrap">${sectionHead("What we stand for", "Our values")}
        <div class="values">${VALUES.map((v) => `<div class="value"><i>${v.icon}</i><h3>${v.t}</h3><p>${v.d}</p></div>`).join("")}</div>
      </section>

      <section class="section wrap">${sectionHead("Milestones", "Our journey")}
        <ol class="timeline">
          <li><b>2018</b><div><h4>Founded as Young Bantu Leaders</h4><p>Abdi Lugundi starts YBL to support Somali Bantu youth in Pittsburgh.</p></div></li>
          <li><b>2020</b><div><h4>Renamed Young Born Leaders</h4><p>A new name that welcomes every young person, and the inaugural launch of the YBL Sports Tournaments.</p></div></li>
          <li><b>2022</b><div><h4>YBL Basketball League launches</h4><p>The inaugural season of the YBL Basketball League.</p></div></li>
          <li><b>2026</b><div><h4>Renewal &amp; Reimagining</h4><p>Strengthening YBL's foundation, reimagining programs, and expanding opportunities for youth, families, and communities.</p></div></li>
        </ol>
      </section>

      <section class="section wrap">${sectionHead("Leadership", "Meet our team", `<a href="/team">See the full team →</a>`)}
        <div class="team">${S.team.slice(0, 1).map((m) => teamCard(m, true)).join("")}</div>
      </section>

      ${S.testimonials.length ? `<section class="section wrap">${sectionHead("In their words", "Member stories", `<a href="/stories">Read all ${S.testimonials.length} stor${S.testimonials.length === 1 ? "y" : "ies"} →</a>`)}${testimonial(S.testimonials[0])}</section>` : ""}

      <section class="section wrap">${sectionHead("Thank you", "Our partners & sponsors", "We're grateful to the organizations that open their doors, campuses and courts to our youth.")}${partnersStrip()}</section>
      ${ctaBand("Ready to lead?", "Register for a program, sign up for family services, or support our youth.", `<a class="btn btn-red" href="/account">Register now</a><a class="btn btn-ghost-light" href="/get-involved">Support YBL</a>`)}`;
  }

  /* ---------------- Programs ---------------- */
  function programs(params) {
    const cats = ["All", ...new Set(YBL.programs().map((p) => p.category))];
    let cat = params.get("cat") || "All", grade = "";
    const apply = openForm("applications");
    main().innerHTML = hero({ kicker: "Programs", title: "Find your program", sub: "Leadership, sports, academics and college prep for young leaders, plus family services for parents. Every program is free.", photo: "workshop-session.jpg", pos: "center 40%", actions: apply ? `<a class="btn btn-red" href="/${e(apply.form.slug)}">${e(apply.form.title)} →</a>` : "" }) + `
      <section class="section wrap">
        <div class="filter-bar">
          <div class="chips" id="cat-chips">${cats.map((c) => `<label class="chip"><input type="radio" name="cat" value="${c}" ${c === cat ? "checked" : ""}><span>${e(YBL.categoryLabel(c))}</span></label>`).join("")}</div>
          <label class="grade-pick"><span>Find programs for grade</span><select class="input" id="grade"><option value="">Any grade</option>${YBL.GRADES.slice(0, 13).map((g, i) => `<option value="${i}">${g === "K" ? "Kindergarten" : g + " grade"}</option>`).join("")}<option value="parent">I'm a parent</option></select></label>
        </div>
        <div class="programs" id="prog-grid"></div>
        <p class="empty-note hidden" id="prog-empty">No programs match. Try another grade or category.</p>
      </section>
      ${ctaBand("Not sure where to start?", "Our team can help you pick the right fit. Send us a message and we'll follow up.", `<a class="btn btn-red" href="/contact">Ask us</a><a class="btn btn-ghost-light" href="/events">See upcoming events</a>`)}`;
    const draw = () => {
      const list = YBL.programs().filter((p) => {
        if (cat !== "All" && p.category !== cat) return false;
        if (grade === "parent") return p.audience === "family";
        if (grade !== "") return p.audience !== "family" && +grade >= p.gradeMin && +grade <= p.gradeMax;
        return true;
      });
      $("#prog-grid").innerHTML = list.map((p) => UI().programCard(p)).join("");
      $("#prog-empty").classList.toggle("hidden", list.length > 0);
    };
    $$("#cat-chips input").forEach((r) => (r.onchange = () => { cat = r.value; draw(); }));
    $("#grade").onchange = (ev) => { grade = ev.target.value; draw(); };
    draw();
  }

  /* ---------------- Families ---------------- */
  function families() {
    const acct = YBL.currentAccount();
    const evs = YBL.upcomingEvents().filter((x) => x.open || x.programs.some((p) => (YBL.program(p) || {}).audience === "family")).sort((a, b) => a.date.localeCompare(b.date));
    const needs = [["🍎", "Food", "food-assistance"], ["🧥", "Clothing & coats", "family-resources"], ["🏠", "Housing support", "family-resources"], ["🩺", "Healthcare", "family-resources"], ["💬", "Mental health", "family-resources"], ["🎒", "School supplies", "family-resources"]];
    main().innerHTML = hero({ kicker: "For parents & guardians", title: e(YBL.navLabel("family-services")), sub: "We connect parents, guardians, and families with resources, guidance, and community opportunities that support household stability, growth, and success.", photo: "community-cookout.jpg", pos: "center 30%", actions: `<a class="btn btn-green" href="/account?for=adult">Join ${e(YBL.navLabel("family-services"))}</a><a class="btn btn-ghost-light" href="/account?for=youth">Register my child</a>` }) + `
      <section class="section wrap">${sectionHead("What we offer", `${e(YBL.navLabel("family-services"))}`, "Parents can sign up themselves, with or without a child in a youth program.")}
        <div class="programs">${YBL.programs("family").map((p) => UI().programCard(p)).join("")}</div>
      </section>
      <section class="section wrap">${sectionHead("We can help with", "Connecting you to resources", "Tell us what your family needs. Our team and partners will follow up confidentially.")}
        <div class="need-tiles">${needs.map(([i, t, pid]) => `<button class="need-tile" data-details="${pid}"><span>${i}</span><b>${t}</b></button>`).join("")}</div>
      </section>
      <section class="section wrap">${sectionHead("Getting started", "How it works")}
        <div class="steps3">
          <div class="card"><div class="n">01</div><h3>Create a free account</h3><p class="muted">Choose "Parent / guardian". It takes a minute.</p></div>
          <div class="card"><div class="n">02</div><h3>Sign up yourself</h3><p class="muted">Pick "Myself: parent or guardian" and the services you need.</p></div>
          <div class="card"><div class="n">03</div><h3>RSVP &amp; show up</h3><p class="muted">RSVP to distributions, drives and workshops from your dashboard.</p></div>
        </div>
      </section>
      <section class="section"><div class="family-band"><div class="wrap">
        <div class="ev-head" style="margin-top:0"><h2 style="color:#fff;margin:0">Upcoming family events</h2><a class="muted-light" href="/events">All events →</a></div>
        <div class="ev-grid">${evs.map((x) => UI().eventCard(x, acct)).join("") || '<p class="muted-light">New events are posted soon.</p>'}</div>
      </div></div></section>
      <section class="section wrap narrow">${sectionHead("Questions", "Family FAQ")}
        ${[["Does it cost anything?", "No. All YBL programs and family services are free."], ["Do I need a child in a YBL program?", "No. Any family in our community can sign up for family services."], ["Is my information private?", "Yes. Needs you share are only seen by YBL staff working with your family. See our privacy policy."], ["Can I register my kids too?", "Yes. Your info carries over, so registering a young leader takes about 2 minutes."]].map(([q, a]) => `<details class="pd-faq"><summary>${q}</summary><p>${a}</p></details>`).join("")}
      </section>`;
  }

  /* ---------------- Events ---------------- */
  function icsFor(ev) {
    const st = ev.date.replace(/[-:]/g, "").slice(0, 13) + "00";
    const end = new Date(new Date(ev.date).getTime() + 2 * 3600e3);
    const en = YBL.localISO(end).replace(/[-:]/g, "").slice(0, 15);
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Young Born Leaders//Events//EN", "BEGIN:VEVENT", `UID:${ev.id}@ybleaders`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`, `DTSTART:${st}`, `DTEND:${en}`, `SUMMARY:${ev.title}`, `LOCATION:${ev.place}`, "DESCRIPTION:Young Born Leaders event. RSVP at the YBL website.", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  }
  function events(params) {
    let filter = params.get("for") || "all";
    main().innerHTML = hero({ kicker: "Events", title: "What's happening", sub: "Workshops, distributions, games and celebrations. RSVP so we can plan for you.", photo: "community-art.jpg", pos: "center 40%" }) + `
      <section class="section wrap">
        <div class="chips" id="ev-filter">${[["all", "All events"], ["family", "Family events"], ["youth", "Youth events"]].map(([v, l]) => `<label class="chip"><input type="radio" name="evf" value="${v}" ${v === filter ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
        <div id="ev-list" class="ev-list"></div>
      </section>`;
    const draw = () => {
      const acct = YBL.currentAccount();
      const list = YBL.upcomingEvents().slice().sort((a, b) => a.date.localeCompare(b.date)).filter((x) => {
        if (filter === "all") return true;
        const fam = x.open || x.programs.some((p) => (YBL.program(p) || {}).audience === "family");
        return filter === "family" ? fam || x.programs.includes("all") : x.programs.includes("all") || x.programs.some((p) => (YBL.program(p) || {}).audience === "youth");
      });
      const months = {};
      list.forEach((x) => { const k = new Date(x.date).toLocaleDateString("en-US", { month: "long", year: "numeric" }); (months[k] = months[k] || []).push(x); });
      $("#ev-list").innerHTML = Object.entries(months).map(([m, xs]) => `<h3 class="month">${m}</h3>${xs.map((x) => {
        const dt = new Date(x.date), going = acct && acct.rsvps.includes(x.id);
        const progs = x.programs.filter((p) => p !== "all").map((p) => YBL.program(p)).filter(Boolean);
        return `<article class="ev-row"><div class="date"><small>${dt.toLocaleDateString("en-US", { month: "short" })}</small><b>${dt.getDate()}</b><small class="dow">${dt.toLocaleDateString("en-US", { weekday: "short" })}</small></div>
          <div class="info"><h4>${e(x.title)}</h4><p>${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · ${e(x.place)}</p><div class="ev-tags">${x.programs.includes("all") ? '<span><i style="background:var(--red)"></i>All families</span>' : ""}${progs.map((p) => `<span><i style="background:${p.color}"></i>${e(p.name)}</span>`).join("")}</div></div>
          <div class="ev-actions"><button class="btn btn-sm ${going ? "btn-green" : ""}" data-rsvp-home="${x.id}">${going ? "✓ Going" : "RSVP"}</button><button class="btn btn-sm btn-quiet" data-ics="${x.id}" title="Add to calendar">📅 Add</button><button class="icon-btn card-share" data-share-ev="${x.id}" aria-label="Share event">${UI().SHARE_ICONS.share}</button></div></article>`;
      }).join("")}`).join("") || `<div class="card" style="padding:22px;text-align:center"><h4 style="margin:0 0 6px">New events are on the way</h4><p class="muted" style="margin:0 0 12px">Nothing is scheduled right now. Follow us on Instagram for tournaments, workshops and community days.</p><a class="btn btn-sm" href="${e((YBL.site().social || {}).instagram || "https://www.instagram.com/ybl.league/")}" target="_blank" rel="noopener">Follow @ybl.league</a></div>`;
      $$("[data-ics]").forEach((b) => (b.onclick = () => { const x = YBL.events().find((v) => v.id === b.dataset.ics); YBL.download(`${x.title.replace(/\W+/g, "-")}.ics`, icsFor(x), "text/calendar"); }));
      $$("[data-share-ev]").forEach((b) => (b.onclick = () => { const x = YBL.events().find((v) => v.id === b.dataset.shareEv); UI().shareMenu(b, { url: UI().siteURL("/events"), title: x.title, text: `${x.title}, ${new Date(x.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} at ${x.place}. Hosted by Young Born Leaders.` }); }));
    };
    $$("#ev-filter input").forEach((r) => (r.onchange = () => { filter = r.value; draw(); }));
    draw();
  }

  /* ---------------- Resources ---------------- */
  function resources() {
    const link = (href, label, desc) => `<a class="res-link" href="${href}" target="_blank" rel="noopener"><b>${label} ↗</b><span>${desc}</span></a>`;
    main().innerHTML = hero({ kicker: e(YBL.navLabel("resources")), title: "Your path to college & career", sub: "Free guides from the YBL team. Want one-on-one help? Join College & Career Prep or 1:1 Mentorship.", photo: "college-tour.jpg", pos: "center 55%" }) + `
      <div class="res-nav wrap"><a href="#res-college">College search</a><a href="#res-resume">Resume</a><a href="#res-fafsa">FAFSA</a><a href="#res-scholarships">Scholarships</a></div>
      <section class="section wrap res" id="res-college">
        <div class="res-head"><span class="res-num">01</span><div><span class="kicker">College search</span><h2>Finding your home away from home</h2><p class="muted">College search can be scary, but YBL is here to help you every step of the way.</p></div></div>
        <ol class="res-steps">
          <li><b>Start with you.</b> What subjects, careers and campus vibes excite you? Big or small, close to home or far away?</li>
          <li><b>Build a balanced list.</b> Aim for a mix of "likely," "target" and "reach" schools, about 6–10 total.</li>
          <li><b>Visit campuses.</b> Join YBL college tours, or take virtual tours on each school's website.</li>
          <li><b>Compare real costs.</b> Use each school's net price calculator. The sticker price is rarely what families pay.</li>
          <li><b>Track deadlines.</b> Keep a simple spreadsheet of application, financial aid and scholarship dates.</li>
        </ol>
        <div class="res-links">${link("https://bigfuture.collegeboard.org", "BigFuture", "Search colleges, majors and careers")}${link("https://collegescorecard.ed.gov", "College Scorecard", "U.S. Dept. of Education data on cost & outcomes")}${link("https://www.commonapp.org", "Common App", "Apply to many colleges with one application")}</div>
      </section>
      <section class="section wrap res" id="res-resume">
        <div class="res-head"><span class="res-num">02</span><div><span class="kicker">Resume</span><h2>Create a compelling resume</h2><p class="muted">Some resumes look different from others, and that's okay. Give accurate, honest details so you find the best fit.</p></div></div>
        <div class="res-grid">
          <div class="res-card"><h4>Header</h4><ul><li>Full legal name</li><li>Contact info: email, phone, LinkedIn</li><li>Optional summary of your interests (some applications ask for a cover letter or statement of purpose instead)</li></ul></div>
          <div class="res-card"><h4>Sections to include</h4><ul><li><b>Education:</b> school name &amp; graduation year</li><li><b>Work experience:</b> organization, location, years, brief duties</li><li><b>Extracurricular &amp; volunteer:</b> organization, years active, your role</li><li><b>Awards &amp; certificates:</b> name, year, what it recognized</li><li><b>Skills:</b> short bullet points</li><li><b>Projects:</b> name, affiliation, years, your role &amp; findings</li></ul></div>
          <div class="res-card tips"><h4>Tips &amp; tricks</h4><ul><li>Have 2–3 peers review it</li><li>Keep it to about one page</li><li>Bold important titles, positions and skills</li><li>Keep bullets short: 3–4 per entry</li></ul></div>
        </div>
      </section>
      <section class="section wrap res" id="res-fafsa">
        <div class="res-head"><span class="res-num">03</span><div><span class="kicker">Financial aid</span><h2>Filing the FAFSA</h2><p class="muted">The Free Application for Federal Student Aid unlocks federal grants, work-study and loans, and many state and college awards too. It's free to file.</p></div></div>
        <ol class="res-steps">
          <li><b>Create StudentAid.gov accounts</b> for the student and a parent (if you're a dependent student).</li>
          <li><b>Gather documents:</b> Social Security numbers (if you have them), tax returns and records of income and assets.</li>
          <li><b>List every college</b> you're considering, even if you haven't applied yet.</li>
          <li><b>Submit early.</b> The FAFSA opens each fall and some aid is first-come, first-served. Check StudentAid.gov for this year's date.</li>
          <li><b>Pennsylvania students:</b> the FAFSA also counts toward the PA State Grant. Check PHEAA for the state deadline.</li>
          <li><b>Review your FAFSA Submission Summary</b> and respond to any school requests for more info.</li>
        </ol>
        <div class="res-links">${link("https://studentaid.gov", "StudentAid.gov", "Official FAFSA site from the U.S. Dept. of Education")}${link("https://www.pheaa.org", "PHEAA", "Pennsylvania State Grant & state aid")}</div>
        <p class="muted" style="margin-top:12px">Parents: join a <a href="/program/parent-workshops">FAFSA for Families night</a> and we'll walk through it together.</p>
      </section>
      <section class="section wrap res" id="res-scholarships">
        <div class="res-head"><span class="res-num">04</span><div><span class="kicker">Scholarships</span><h2>Finding free money for college</h2><p class="muted">Scholarships don't need to be paid back. Apply to many, both big and small. Local awards often have fewer applicants.</p></div></div>
        <div class="res-grid">
          <div class="res-card"><h4>Where to look</h4><ul><li>Your school counselor's scholarship list</li><li>Colleges' own merit and need-based awards</li><li>Local community organizations, churches &amp; employers</li><li>National search engines (below)</li></ul></div>
          <div class="res-card tips"><h4>Winning tips</h4><ul><li>Keep a master essay you can adapt</li><li>Ask for recommendation letters early</li><li>Never pay to apply. Real scholarships are free</li><li>Track every deadline in one place</li></ul></div>
        </div>
        <div class="res-links">${link("https://pittsburghpromise.org", "The Pittsburgh Promise", "Scholarships for eligible Pittsburgh Public Schools graduates")}${link("https://bigfuture.collegeboard.org/scholarship-search", "BigFuture Scholarship Search", "Free scholarship database")}${link("https://www.fastweb.com", "Fastweb", "Personalized scholarship matches")}</div>
      </section>
      ${ctaBand("Want a guide by your side?", "Get one-on-one help with school, SAT/ACT prep, college applications and career plans.", `<a class="btn btn-red" href="/program/one-on-one">1:1 Mentoring</a><a class="btn btn-ghost-light" href="/program/mentorship">Born &amp; Rising Leaders</a>`)}`;
    $$(".res-nav a").forEach((a) => (a.onclick = (ev) => { ev.preventDefault(); $(a.getAttribute("href")).scrollIntoView({ behavior: "smooth", block: "start" }); }));
  }

  /* ---------------- Get involved (donate / volunteer / partner) ---------------- */
  function getInvolved(params) {
    const S = YBL.site();
    main().innerHTML = campaignBand() + hero({ kicker: "Get involved", title: "Help shape tomorrow's leaders", sub: "Donations of any size, a few hours of your time, or a partnership with your organization. It all goes straight to our youth and families.", photo: "community-meal.jpg", pos: "center 40%" }) + `
      <section class="section wrap"><div class="ways">
        <a class="way" href="#give"><i>♥</i><h3>Donate</h3><p>100% of donations enhance the programs and experiences available to our youth.</p><span>Give →</span></a>
        <a class="way" href="#volunteer"><i>✋</i><h3>Volunteer</h3><p>Tutor, mentor, coach, or help at food distributions and events.</p><span>Volunteer →</span></a>
        <a class="way" href="#partner"><i>🤝</i><h3>Partner or sponsor</h3><p>Sponsor a team, host an event, or offer opportunities to our members.</p><span>Partner →</span></a>
      </div></section>

      <section class="section wrap split form-split" id="give">
        <div><span class="kicker">Donate</span><h2>Ensuring student success</h2>
          <p>Donations, no matter the size, are used to enhance the experiences and programming available to our youth. We never charge families, because the only priority our youth should have is striving for academic and professional success.</p>
          <ul class="check-list"><li>College tours and campus visits</li><li>Tutoring, test prep and workshop materials</li><li>Basketball league jerseys and gym time</li><li>Food distributions and family resources</li></ul>
          <p class="muted" style="font-size:.88rem">${e(S.donate.note)}</p>
        </div>
        <div class="card pad form-card">
          ${S.donate.link ? `<div class="give-online"><b>Donate online</b><p class="muted">Secure giving through YBL's fiscal sponsor, New Sun Rising.</p><a class="btn btn-green" href="${e(S.donate.link)}" target="_blank" rel="noopener">♥ Donate to YBL ↗</a></div><p class="muted" style="text-align:center;margin:14px 0 10px">Planning a larger gift, stock or in-kind donation? Tell us below.</p>` : ""}
          <form id="f-donate" novalidate class="grid g2">
            <div class="span2"><div class="field"><span>Gift amount</span></div><div class="amounts">${["25", "50", "100", "250", "500"].map((a, i) => `<label class="amt"><input type="radio" name="amount" value="${a}" ${i === 1 ? "checked" : ""}><span>$${a}</span></label>`).join("")}<label class="amt other"><input type="radio" name="amount" value="other"><span>Other</span></label></div>
              <input class="input hidden" name="other" type="number" min="1" placeholder="Enter amount ($)" style="margin-top:8px"></div>
            <div class="span2"><div class="seg"><label><input type="radio" name="frequency" value="One-time" checked><span>One-time</span></label><label><input type="radio" name="frequency" value="Monthly"><span>Monthly</span></label></div></div>
            ${field("name", "Full name", { req: true })}${field("email", "Email", { type: "email", req: true })}
            ${field("phone", "Phone", { type: "phone" })}${field("dedication", "In honor of (optional)")}
            ${field("message", "Message (optional)", { area: true, span: "span2" })}
            <button class="btn ${S.donate.link ? "btn-quiet" : "btn-red"} span2" type="submit">${S.donate.link ? "Send gift details" : "Pledge my gift"}</button>
          </form>
        </div>
      </section>

      <section class="section wrap split form-split reverse" id="volunteer">
        <div><span class="kicker">Volunteer</span><h2>Lend your time &amp; talents</h2>
          <p>College students, professionals, coaches and neighbors all make YBL work. Share what you're good at and when you're free, and we'll find the right fit.</p>
          <img class="rounded-photo" src="${ph("workshop.jpg")}" alt="A YBL volunteer leading a workshop">
          <p class="muted" style="font-size:.88rem;margin-top:12px">Volunteers who work directly with youth will need Pennsylvania child-protection clearances. We'll help you get them.</p>
        </div>
        <div class="card pad form-card"><form id="f-volunteer" novalidate class="grid g2">
          ${field("name", "Full name", { req: true })}${field("email", "Email", { type: "email", req: true })}
          ${field("phone", "Phone", { type: "phone", req: true })}${field("affiliation", "School or employer")}
          <div class="span2 chips-field"><div class="field"><span>I'd like to help with <em>*</em></span></div>${chips("interests", ["Tutoring", "Mentoring", "Coaching basketball", "College prep workshops", "Food distributions", "Events", "Photography / media", "Fundraising"])}<div class="err" style="color:var(--red);font-size:.78rem;font-weight:600">Pick at least one</div></div>
          ${field("availability", "Availability", { opts: ["Weekday afternoons", "Weekday evenings", "Weekends", "Flexible / one-time events"] })}
          <label class="check"><input type="checkbox" name="adult" value="yes"><span>I'm 18 or older</span></label>
          ${field("message", "Anything else?", { area: true, span: "span2" })}
          <button class="btn btn-red span2" type="submit">Sign me up to volunteer</button>
        </form></div>
      </section>

      <section class="section wrap split form-split" id="partner">
        <div><span class="kicker">Partners &amp; sponsors</span><h2>Grow with us</h2>
          <p>Partnerships have given our members free college apparel, admissions interviews and even jobs. Sponsor a team, host a workshop, offer internships, or donate supplies.</p>
          <p class="muted">Prefer email? Reach Abdi Lugundi, CEO &amp; Founder, at <a href="mailto:${e(S.contact.sponsorEmail)}">${e(S.contact.sponsorEmail)}</a>.</p>
          ${partnersStrip()}
        </div>
        <div class="card pad form-card"><form id="f-partner" novalidate class="grid g2">
          ${field("org", "Organization", { req: true, span: "span2" })}
          ${field("name", "Your name", { req: true })}${field("title", "Title")}
          ${field("email", "Email", { type: "email", req: true })}${field("phone", "Phone", { type: "phone" })}
          ${field("interest", "Interested in", { req: true, span: "span2", opts: ["Sponsorship", "Program partnership", "Hosting an event or workshop", "Internships / jobs for members", "In-kind donation (food, supplies, equipment)", "Other"] })}
          ${field("message", "Tell us more", { area: true, span: "span2" })}
          <button class="btn btn-red span2" type="submit">Start the conversation</button>
        </form></div>
      </section>`;
    const fd = $("#f-donate");
    $$('input[name="amount"]', fd).forEach((r) => (r.onchange = () => fd.other.classList.toggle("hidden", r.value !== "other" || !r.checked)));
    wireForm(fd, "donation", { required: ["name", "email"], extra: (d) => ({ amount: d.amount === "other" ? d.other || "" : d.amount }), success: (d) => `<h3>Thank you, ${e(d.name.split(" ")[0])}!</h3><p class="muted">We received your ${e(d.frequency.toLowerCase())} pledge. Our team will email you shortly with how to complete your gift.</p>` });
    wireForm($("#f-volunteer"), "volunteer", { required: ["name", "email", "phone", "interests"], success: (d) => `<h3>Welcome aboard, ${e(d.name.split(" ")[0])}!</h3><p class="muted">Thanks for volunteering. We'll reach out about next steps and clearances.</p>` });
    wireForm($("#f-partner"), "partner", { required: ["org", "name", "email", "interest"], success: (d) => `<h3>Thank you, ${e(d.name.split(" ")[0])}!</h3><p class="muted">We're excited to connect with ${e(d.org)}. Our team will be in touch soon.</p>` });
    const anchor = params.get("to");
    if (anchor) setTimeout(() => { const t = $("#" + anchor); if (t) t.scrollIntoView({ block: "start" }); }, 50);
  }

  /* ---------------- Contact ---------------- */
  function contact() {
    const C = YBL.site().contact;
    main().innerHTML = hero({ kicker: "Contact", title: "We'd love to hear from you", sub: "Questions about programs, registration, family services or partnerships? Send a message and our team will reply.", photo: "share-the-love.jpg", pos: "center 30%" }) + `
      <section class="section wrap split form-split">
        <div class="contact-cards">
          <a class="contact-card" href="mailto:${e(C.email)}"><i>✉</i><div><small>Email</small><b>${e(C.email)}</b></div></a>
          ${C.phone ? `<a class="contact-card" href="tel:${e(C.phone.replace(/\D/g, ""))}"><i>☎</i><div><small>Phone</small><b>${e(C.phone)}</b></div></a>` : ""}
          <div class="contact-card"><i>⌖</i><div><small>Where we are</small><b>${e(C.city)}</b><span class="muted">${e(C.hours)}</span></div></div>
          ${UI().socialLinks("contact-social") ? `<div class="contact-card"><i>♥</i><div><small>Follow YBL</small>${UI().socialLinks("contact-social")}</div></div>` : ""}
          <div class="contact-card"><i>?</i><div><small>Quick answers</small><b><a href="/family-services">Family FAQ</a> · <a href="/programs">Programs</a></b></div></div>
        </div>
        <div class="card pad form-card"><form id="f-contact" novalidate class="grid g2">
          ${field("name", "Full name", { req: true })}${field("email", "Email", { type: "email", req: true })}
          ${field("phone", "Phone", { type: "phone" })}${field("topic", "Topic", { req: true, opts: ["Programs & registration", "Family services", "Volunteering", "Donations", "Partnerships & sponsorship", "Media", "Something else"] })}
          ${field("message", "Message", { area: true, req: true, span: "span2" })}
          <button class="btn btn-red span2" type="submit">Send message</button>
        </form></div>
      </section>`;
    wireForm($("#f-contact"), "contact", { required: ["name", "email", "topic", "message"], success: (d) => `<h3>Message sent!</h3><p class="muted">Thanks, ${e(d.name.split(" ")[0])}. We'll reply to ${e(d.email)} as soon as we can.</p>` });
  }

  /* ---------------- Gallery ---------------- */
  function gallery() {
    const items = YBL.library().concat(YBL.programs().flatMap((p) => YBL.publicImages(p))).filter((p, i, a) => a.findIndex((x) => x.src === p.src) === i);
    main().innerHTML = hero({ kicker: "Moments", title: "Life at YBL", sub: "Tours, tournaments, workshops and community days. This is what leadership looks like.", photo: "eid-2026-champions.jpg", pos: "center 45%" }) + `
      <section class="section wrap"><div class="gallery">${items.map((p, i) => `<button class="g-item" data-g="${i}"><img src="${p.src}" alt="${e(p.caption || "YBL moment")}" loading="lazy" style="object-position:${YBL.focus(p.src)}"><span>${e(p.caption || "")}</span></button>`).join("")}</div></section>
      ${ctaBand("Want to be in the next photo?", "Join a program or come to an upcoming event.", `<a class="btn btn-red" href="/programs">Explore programs</a><a class="btn btn-ghost-light" href="/events">Upcoming events</a>`)}`;
    $$("[data-g]").forEach((b) => (b.onclick = () => lightbox(items, +b.dataset.g)));
  }
  function lightbox(items, i) {
    const m = openModal("YBL moments", `<div class="lb"><img id="lb-img" alt=""><p id="lb-cap"></p><button class="sl-nav prev" aria-label="Previous">‹</button><button class="sl-nav next" aria-label="Next">›</button></div>`, { wide: true });
    const show = (n) => { i = (n + items.length) % items.length; $("#lb-img", m.el).src = items[i].src; $("#lb-img", m.el).alt = items[i].caption || ""; $("#lb-cap", m.el).textContent = `${items[i].caption || ""}  ·  ${i + 1} / ${items.length}`; };
    $(".prev", m.el).onclick = () => show(i - 1);
    $(".next", m.el).onclick = () => show(i + 1);
    m.el.addEventListener("keydown", (ev) => { if (ev.key === "ArrowLeft") show(i - 1); if (ev.key === "ArrowRight") show(i + 1); });
    m.el.tabIndex = -1; m.el.focus();
    show(i);
  }

  /* ---------------- Privacy ---------------- */
  function privacy() {
    const C = YBL.site().contact;
    main().innerHTML = hero({ kicker: "Policies", title: "Privacy policy", sub: "How Young Born Leaders collects, uses and protects your family's information." }) + `
      <section class="section wrap narrow prose">
        <p class="muted">Last updated October 2026</p>
        <h3>What we collect</h3><p>When you register, we collect contact details, participant information (such as date of birth, grade and school), emergency contacts, health and allergy notes, family support needs, and signed waivers and consents. When you contact us, volunteer, partner or pledge a gift, we collect the details you submit.</p>
        <h3>How we use it</h3><p>To run safe programs, contact families, connect households to resources they request, plan events, meet our obligations to partners and funders (using anonymized or summary data wherever possible), and improve our services.</p>
        <h3>Young people</h3><p>Young leaders 13 and older may create their own account. Children under 13 must be registered by a parent or guardian. For participants under 18, a parent or legal guardian must sign the participation waiver.</p>
        <h3>Photos &amp; media</h3><p>We only publish photos of youth whose parent/guardian has granted media consent. You can change your choice at any time by contacting us.</p>
        <h3>Sharing</h3><p>We never sell your information. We share only what's needed with program partners and facility hosts (for example, attendance and emergency contacts), with our fiscal sponsor New Sun Rising, or when required by law.</p>
        <h3>Security</h3><p>Access to registration data is limited to authorized YBL staff. Sensitive details like health notes and family needs are only visible to staff who work with your family.</p>
        <h3>Your choices</h3><p>You can ask to review, correct or delete your information, or unsubscribe from updates, by emailing <a href="mailto:${e(C.email)}">${e(C.email)}</a>.</p>
      </section>`;
  }

  /* ---------- Campaign progress (Giving Tuesday etc.), set in Admin → Finance → Campaigns ---------- */
  // Live campaign (set in Admin → Finance → Campaigns → Show on website). null when none is running.
  function campInfo() {
    const cp = YBL.site().campaign;
    if (!cp) return null;
    const day = YBL.localISO().slice(0, 10);
    if (cp.end && day > cp.end) return null;
    const g = cp.goals || {};
    const tiers = [g.min, g.primary, g.stretch].map(Number).filter((v) => v > 0);
    const raised = Number(cp.raised) || 0;
    const goal = raised >= (Number(g.primary) || 0) ? tiers.find((v) => v > raised) || Math.max(...tiers, raised) : Number(g.primary) || tiers[tiers.length - 1] || 0;
    const pct = goal ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
    const days = cp.end ? Math.ceil((new Date(cp.end + "T23:59") - new Date()) / 864e5) : null;
    const starts = cp.start && day < cp.start ? `Starts ${YBL.pretty(cp.start).replace(/, \d{4}$/, "")}` : "";
    const when = starts || (cp.end ? (day === cp.end ? "Last day!" : `${days} day${days === 1 ? "" : "s"} left`) : "");
    return { cp, raised, goal, pct, days, when, tag: String(cp.name || "Support YBL").replace(/\s*\d{4}$/, "") };
  }
  // Slim bar above the menu on every page (home and donate pages show the full band instead)
  function campaignStrip() {
    const c = campInfo();
    if (!c) return "";
    return `<div class="camp-strip"><div class="wrap">
      <span class="cs-tag">♥ ${e(c.tag)}</span>
      <span class="cs-text"><b>${YBL.money(c.raised)}</b> raised of ${YBL.money(c.goal)}${c.when ? ` · ${e(c.when)}` : ""}</span>
      <span class="cs-bar" aria-hidden="true"><i style="width:${c.pct}%"></i></span>
      ${c.cp.link ? `<a class="cs-btn" href="${e(c.cp.link)}" target="_blank" rel="noopener">Give now</a>` : `<a class="cs-btn" href="/donate">Give now</a>`}
    </div></div>`;
  }
  function campaignBand() {
    const c = campInfo();
    if (!c) return "";
    const { cp, raised, goal, pct } = c;
    const meta = [cp.donors ? `${cp.donors} donor${cp.donors === 1 ? "" : "s"}` : "", c.when].filter(Boolean).join(" · ");
    return `<section class="camp-band"><div class="wrap camp-band-in">
      <div class="cb-copy"><span class="kicker">${c.when ? e(c.when) : "Support YBL"}</span><h3>${e(c.tag)}${cp.title && !cp.title.toLowerCase().includes(c.tag.toLowerCase()) ? `: <span>${e(cp.title)}</span>` : ""}</h3>${cp.purpose ? `<p>${e(cp.purpose)}</p>` : ""}</div>
      <div class="cb-prog"><div class="cb-nums"><b>${YBL.money(raised)}</b><span>raised of ${YBL.money(goal)} goal</span></div>
        <div class="cb-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${pct}% of goal"><i style="width:${pct}%"></i></div>
        ${meta ? `<small>${e(meta)}</small>` : ""}</div>
      ${cp.link ? `<a class="btn btn-red" href="${e(cp.link)}" target="_blank" rel="noopener">♥ Give now</a>` : ""}
    </div></section>`;
  }

  /* ---------- Public forms built from Workspace lists (/apply, /share-your-story, /tournament…) ---------- */
  function formPage(c) {
    const f = c.form || {};
    const list = c.fields.filter((x) => x.pub && !x.staff);
    const look = { applications: ["2027 youth cohort", "youth-group.jpg", "center 35%"], testimonials: ["Alumni & community", "ybl-group-shirts.jpg", "center 25%"], teams: ["YBL Sports", "eid-2026-crowd.jpg", "center 40%"] }[c.id] || ["Young Born Leaders", "community-day.jpg", "center 40%"];
    main().innerHTML = hero({ kicker: look[0], title: e(f.title || c.name), sub: f.enabled ? e(f.intro || "") : "", photo: look[1], pos: look[2] }) + `
      <section class="section wrap form-page">${f.enabled ? `
        <form class="card pad grid g2" id="pf" novalidate>
          ${YBLForms.fields(list)}
          <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          ${f.consent ? `<label class="check span2" data-k="_consent"><input type="checkbox" name="_consent"><span>${e(f.consent)}</span></label>` : ""}
          <div class="form-error hidden span2"></div>
          <button class="btn btn-red span2" type="submit">${e(f.submit || "Submit")}</button>
          <p class="muted span2" style="font-size:.82rem;margin:0;text-align:center">Your information is only seen by the YBL team. <a href="/privacy">Privacy</a></p>
        </form>` : `
        <div class="card pad" style="text-align:center"><img src="assets/logo-ybl.png" alt="" style="width:84px;margin:0 auto 12px"><h2>Not open yet</h2><p class="muted">${e(f.closed || "This form isn't open right now.")}</p><div class="cta" style="justify-content:center"><a class="btn btn-red" href="/">Explore YBL</a><a class="btn btn-quiet" href="https://www.instagram.com/ybl.league/" target="_blank" rel="noopener">Follow @ybl.league</a></div></div>`}
      </section>`;
    const form = $("#pf");
    if (!form) return;
    YBLForms.wire(form);
    const err = $(".form-error", form);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      err.classList.add("hidden");
      const data = YBLForms.read(form, list);
      let bad = YBLForms.validate(form, list, data);
      const consent = $('[data-k="_consent"]', form);
      if (consent) { const ok = $("input", consent).checked; consent.classList.toggle("invalid", !ok); if (!ok && !bad) bad = consent; }
      if (bad) { bad.scrollIntoView({ behavior: "smooth", block: "center" }); toast("Please complete the highlighted fields."); return; }
      const btn = $('button[type="submit"]', form);
      btn.disabled = true; btn.textContent = "Sending…";
      try {
        if (!form.website.value) {
          await YBLForms.uploadPending(data, list, (n) => (btn.textContent = `Uploading ${n}…`));
          btn.textContent = "Sending…";
          await YBL.submitForm(c.id, { ...data, ...(f.consent ? { consent: f.consent, consentAt: YBL.localISO() } : {}) });
        }
        window.scrollTo(0, $(".form-page").offsetTop - 80);
        $(".form-page").innerHTML = `<div class="card pad" style="text-align:center"><div class="done-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div><span class="kicker">Received</span><h2>Thank you!</h2><p class="muted" style="max-width:520px;margin:0 auto">${e(f.success || "We'll be in touch.")}</p><div class="cta" style="justify-content:center;margin-top:16px"><a class="btn btn-red" href="/">Back to YBL</a></div></div>`;
      } catch (x) { btn.disabled = false; btn.textContent = f.submit || "Submit"; err.textContent = x.message || "Something went wrong. Please try again."; err.classList.remove("hidden"); }
    };
  }
  const openForm = (id) => { const c = YBL.collection(id); return c && c.form && c.form.enabled ? c : null; };

  /* ---------- Our Story sub-pages ---------- */
  function team() {
    const S = YBL.site();
    main().innerHTML = hero({ kicker: e(YBL.navLabel("about")), title: "Meet our team", sub: "The volunteers and leaders behind Young Born Leaders.", photo: "ybl-group-tees.jpg", pos: "center 30%" }) + `
      <section class="section wrap"><div class="team">${S.team.filter((m) => m && m.name).map((m) => teamCard(m, true)).join("")}</div>
        <p class="muted" style="margin-top:18px">Interested in joining our board or volunteering? <a href="/get-involved">Get involved →</a></p></section>
      ${ctaBand("Want to help lead?", "Mentors, coaches, tutors and event volunteers make YBL possible.", `<a class="btn btn-red" href="/volunteer">Volunteer</a><a class="btn btn-ghost-light" href="/about">Our story</a>`)}`;
  }
  function stories() {
    const S = YBL.site(), share = openForm("testimonials");
    main().innerHTML = hero({ kicker: e(YBL.navLabel("about")), title: "Member stories", sub: "Alumni, families and partners on what YBL has meant to them, in their own words.", photo: "carlow-visit.jpg", pos: "center 40%", actions: share ? `<a class="btn btn-red" href="/${e(share.form.slug)}">Share your story</a>` : "" }) + `
      <section class="section wrap stories-list">${S.testimonials.length ? S.testimonials.map(testimonial).join("") : '<p class="muted">Stories are coming soon.</p>'}</section>
      ${share ? ctaBand("Were you part of YBL?", "Your story helps the next generation of leaders and the people who support them.", `<a class="btn btn-red" href="/${e(share.form.slug)}">Share your story</a><a class="btn btn-ghost-light" href="/donate">Support YBL</a>`) : ""}`;
  }

  function notFound() {
    main().innerHTML = `<section class="section wrap narrow" style="text-align:center;padding:80px 0"><img src="assets/logo-ybl.png" alt="" style="width:110px;margin:0 auto 16px"><h1>Page not found</h1><p class="muted">The page you're looking for moved or doesn't exist.</p><a class="btn btn-red" href="/">Back home</a></section>`;
  }

  window.YBLPages = {
    about, team, stories, "our-team": team, "member-stories": stories, programs, families, "family-services": families, "leading-families": families, events, resources, contact, gallery, privacy, notFound,
    "get-involved": getInvolved, support: getInvolved, donate: (p) => { p.set("to", "give"); getInvolved(p); }, volunteer: (p) => { p.set("to", "volunteer"); getInvolved(p); },
  };
  window.YBLSite = { hero, sectionHead, ctaBand, partnersStrip, testimonial, VALUES, wireForm, campaignBand, campaignStrip, formPage, openForm };
})();
