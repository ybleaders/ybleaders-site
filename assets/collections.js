/* Young Born Leaders — built-in Workspace collections.
 * A collection = a list of fields + statuses (+ an optional public form). Staff can change any of this in
 * Admin → Workspace → (collection) → Fields & form, so these are only the starting point.
 * Field: { k: key, label, type, options, req: required, pub: on public form, list: table column, staff: staff-only, section, help }
 * Types: text, textarea, email, phone, url, number, money, date, select, multi, checkbox, photo (attachments),
 * person (someone on the staff list; stores their email, shows their name). auto: 1 = filled in by the console, not the form.
 * Nothing private belongs in this file: it is public site code. Real records live in the database. */
(function () {
  const TEAM = ["Dadiri", "Mo", "Abdullahi", "Hamadi"];
  const HEARD = ["Social media", "Family / friend", "School", "Past participant", "Community event", "Online search", "Other"];

  window.YBL_TEAM = TEAM;
  window.YBL_COLLECTIONS = [
    {
      id: "applications", name: "Youth applications", icon: "📝", group: "Programs", sort: 1,
      description: "Applications for the January–June 2027 youth cohort. Applying is not automatic enrollment: review, interview, then select.",
      statuses: ["New", "Under review", "Interview", "Accepted", "Waitlist", "Declined", "Enrolled"],
      title: ["first", "last"], subtitle: "school",
      form: {
        enabled: false, slug: "apply", title: "Apply for the 2027 YBL youth cohort",
        intro: "YBL is selecting 10–15 young leaders for a January–June 2027 cohort, with one in-person and one virtual session each month. It's free. We look for interest and commitment, not past leadership experience. After you apply, our team will contact you to set up a short interview.",
        submit: "Submit application", success: "Thank you for applying! Our team will review your application and contact you about a short interview.",
        consent: "This information is accurate. If I'm under 18, my parent or guardian knows I'm applying and agrees to be contacted.",
        closed: "Applications for the 2027 cohort open soon. Follow @ybl.league for the announcement.",
      },
      fields: [
        { k: "first", label: "First name", type: "text", req: 1, pub: 1, list: 1, section: "About you" },
        { k: "last", label: "Last name", type: "text", req: 1, pub: 1, list: 1 },
        { k: "dob", label: "Date of birth", type: "date", req: 1, pub: 1 },
        { k: "grade", label: "Grade", type: "select", options: ["8th", "9th", "10th", "11th", "12th", "Graduated"], req: 1, pub: 1, list: 1 },
        { k: "school", label: "School", type: "text", req: 1, pub: 1, list: 1 },
        { k: "email", label: "Your email", type: "email", pub: 1 },
        { k: "phone", label: "Your phone", type: "phone", pub: 1 },
        { k: "g_name", label: "Parent / guardian name", type: "text", req: 1, pub: 1, section: "Parent / guardian" },
        { k: "g_email", label: "Parent / guardian email", type: "email", req: 1, pub: 1 },
        { k: "g_phone", label: "Parent / guardian phone", type: "phone", req: 1, pub: 1, list: 1 },
        { k: "interests", label: "What are you interested in?", type: "multi", options: ["Leadership", "College & careers", "Tutoring & academics", "Sports", "Community service", "Arts & media"], pub: 1, section: "Your goals" },
        { k: "availability", label: "When are you usually free?", type: "multi", options: ["Weekday afternoons", "Weekday evenings", "Saturdays", "Sundays", "Virtual sessions"], req: 1, pub: 1 },
        { k: "motivation", label: "Why do you want to join YBL?", type: "textarea", req: 1, pub: 1 },
        { k: "goals", label: "What do you hope to achieve in the next year?", type: "textarea", req: 1, pub: 1 },
        { k: "support", label: "Anything that would help you take part? (transportation, food, schedule)", type: "textarea", pub: 1 },
        { k: "heard", label: "How did you hear about YBL?", type: "select", options: HEARD, pub: 1 },
        { k: "reviewer", label: "Reviewer", type: "person", staff: 1, list: 1, section: "Staff review" },
        { k: "interview", label: "Interview date", type: "date", staff: 1, list: 1 },
        { k: "score", label: "Score (1–5)", type: "number", staff: 1, list: 1, help: "Interest, commitment and support needs, not existing leadership ability." },
        { k: "review_notes", label: "Review notes", type: "textarea", staff: 1 },
      ],
    },
    {
      id: "testimonials", name: "Stories & testimonials", icon: "💬", group: "Communications", sort: 2, v: 2,
      description: "Alumni, family and partner stories. Nothing is published without the permission the person chose. Approve, then publish to the website.",
      statuses: ["New", "Approved", "Published", "Not used"],
      title: ["name"], subtitle: "relationship",
      form: {
        enabled: true, slug: "share-your-story", title: "Share your YBL story",
        intro: "Were you part of YBL? Your story helps the next generation of leaders, and the families and funders who support them. We'll contact you before anything is published.",
        submit: "Share my story", success: "Thank you for sharing your story! Our team will reach out before anything is published.",
        consent: "I give Young Born Leaders permission to use my story as I chose above on its website, social media and fundraising materials. I can ask YBL to remove it at any time.",
        closed: "Story submissions are closed right now.",
      },
      fields: [
        { k: "name", label: "Your name", type: "text", req: 1, pub: 1, list: 1 },
        { k: "relationship", label: "Your connection to YBL", type: "select", options: ["Alum", "Current member", "Parent / guardian", "Partner", "Volunteer", "Coach"], req: 1, pub: 1, list: 1 },
        { k: "years", label: "Years involved", type: "text", pub: 1, help: "For example 2019–2022" },
        { k: "role", label: "What are you doing today?", type: "text", pub: 1, help: "School, job or title" },
        { k: "story", label: "Your YBL story", type: "textarea", req: 1, pub: 1, help: "What did YBL mean to you? What changed because of it?" },
        { k: "permission", label: "How may we share it?", type: "select", options: ["Name, photo and quote", "First name and quote only", "Quote only (anonymous)"], req: 1, pub: 1, list: 1 },
        { k: "photos", label: "Add a photo of you (optional)", type: "photo", pub: 1, max: 3, help: "A clear photo of you, ideally from your YBL days or today." },
        { k: "email", label: "Email", type: "email", req: 1, pub: 1 },
        { k: "phone", label: "Phone", type: "phone", pub: 1 },
        { k: "quote", label: "Short quote for the website", type: "textarea", staff: 1, section: "Staff", help: "Trim the story to 1–3 sentences. Used by “Publish to website”." },
        { k: "used_in", label: "Used in", type: "multi", options: ["Website", "Social media", "Grant / fundraising", "Giving Tuesday"], staff: 1, list: 1 },
      ],
    },
    {
      id: "teams", name: "Tournament & league teams", icon: "🏀", group: "Programs", sort: 3,
      description: "Team registration for YBL tournaments and leagues. Turn the public form on once the date, venue, divisions and entry fee are confirmed.",
      statuses: ["New", "Confirmed", "Paid", "Waitlist", "Withdrawn"],
      title: ["team"], subtitle: "division",
      form: {
        enabled: false, slug: "tournament", title: "Register a team: YBL Basketball Tournament",
        intro: "Team registration for the January 2027 YBL fundraising tournament. Every player completes the YBL participation waiver before playing.",
        submit: "Register team", success: "Your team is registered! We'll email the coach with the schedule and payment details.",
        consent: "I'm the team's coach or contact. All players will complete the YBL participation waiver (a parent or guardian signs for players under 18) before playing.",
        closed: "Team registration opens soon. Follow @ybl.league for the date, divisions and entry fee.",
      },
      fields: [
        { k: "team", label: "Team name", type: "text", req: 1, pub: 1, list: 1 },
        { k: "division", label: "Division", type: "select", options: ["Middle school (11–13)", "High school (14–18)", "Adult (18+)"], req: 1, pub: 1, list: 1 },
        { k: "coach", label: "Coach / contact name", type: "text", req: 1, pub: 1, list: 1 },
        { k: "coach_email", label: "Coach email", type: "email", req: 1, pub: 1 },
        { k: "coach_phone", label: "Coach phone", type: "phone", req: 1, pub: 1, list: 1 },
        { k: "players", label: "Number of players", type: "number", req: 1, pub: 1, list: 1 },
        { k: "roster", label: "Player names (one per line)", type: "textarea", pub: 1 },
        { k: "notes", label: "Questions or notes", type: "textarea", pub: 1 },
        { k: "fee_paid", label: "Entry fee paid", type: "checkbox", staff: 1, list: 1, section: "Staff" },
        { k: "payment_ref", label: "Payment reference (NSR)", type: "text", staff: 1 },
        { k: "waivers", label: "All player waivers received", type: "checkbox", staff: 1, list: 1 },
      ],
    },
    {
      id: "tasks", name: "Tasks & decisions", icon: "✅", group: "Operations", sort: 0, v: 3,
      description: "Assign work to anyone on the team. They get an email and an alert in the console, and you hear back when it's done.",
      statuses: ["To do", "In progress", "Waiting", "Done"], board: true,
      title: ["title"], subtitle: "assignee",
      fields: [
        { k: "title", label: "What needs to happen?", type: "text", req: 1, list: 1 },
        { k: "assignee", label: "Assign to", type: "person", list: 1 },
        { k: "due", label: "Deadline (optional)", type: "date", list: 1 },
        { k: "priority", label: "Priority", type: "select", options: ["Low", "Normal", "High", "Urgent"], list: 1 },
        { k: "type", label: "Type", type: "select", options: ["Task", "Decision", "Meeting note"] },
        { k: "details", label: "Details", type: "textarea", help: "Everything they need to get it done. This goes in the email." },
        { k: "files", label: "Attachments", type: "file", max: 10 },
        { k: "assigned_by", label: "Assigned by", type: "person", auto: 1 },
        { k: "progress", label: "Progress (%)", type: "number", auto: 1 },
      ],
    },
    {
      id: "partners", name: "Partners & sponsors", icon: "🤝", group: "Fundraising", sort: 5,
      description: "Funders, sponsors, venues, food and in-kind partners, schools. Track who we've asked and what's committed.",
      statuses: ["Prospect", "Contacted", "Committed", "Active", "Inactive"], board: true,
      title: ["org"], subtitle: "type",
      fields: [
        { k: "org", label: "Organization", type: "text", req: 1, list: 1 },
        { k: "type", label: "Type", type: "select", options: ["Funder", "Sponsor", "Program partner", "Venue", "Food / in-kind", "School", "Media"], list: 1 },
        { k: "contact", label: "Contact person", type: "text", list: 1 },
        { k: "email", label: "Email", type: "email" },
        { k: "phone", label: "Phone", type: "phone" },
        { k: "value", label: "Pledged / in-kind value", type: "money", list: 1 },
        { k: "owner", label: "YBL lead", type: "person", list: 1 },
        { k: "next_step", label: "Next step", type: "text" },
        { k: "notes", label: "Notes", type: "textarea" },
      ],
    },
    {
      id: "subscriptions", name: "Subscriptions & accounts", icon: "🔑", group: "Finance", sort: 6,
      description: "Every tool YBL pays for or depends on: cost, renewal date and who owns the account. No passwords here.",
      statuses: ["Active", "Review", "Cancelled"],
      title: ["name"], subtitle: "vendor",
      fields: [
        { k: "name", label: "Service", type: "text", req: 1, list: 1 },
        { k: "vendor", label: "Vendor / plan", type: "text", list: 1 },
        { k: "purpose", label: "What it's for", type: "text" },
        { k: "cost", label: "Cost", type: "money", list: 1 },
        { k: "billing", label: "Billing", type: "select", options: ["Monthly", "Yearly", "One-time"], list: 1 },
        { k: "renewal", label: "Next renewal", type: "date", list: 1 },
        { k: "owner", label: "Account owner", type: "person", list: 1 },
        { k: "login", label: "Login email (no passwords)", type: "email" },
        { k: "notes", label: "Notes", type: "textarea" },
      ],
    },
    {
      id: "clearances", name: "Staff readiness & clearances", icon: "🛡️", group: "Operations", sort: 7,
      description: "Status only: who has which clearance or training and when it expires. Keep the documents themselves in secure storage, not here.",
      statuses: ["Not started", "In progress", "Complete", "Expired"],
      title: ["person"], subtitle: "requirement",
      fields: [
        { k: "person", label: "Team member", type: "person", req: 1, list: 1 },
        { k: "requirement", label: "Requirement", type: "select", options: ["PA Child Abuse History Clearance", "PA State Police Criminal Record Check", "FBI fingerprint clearance", "Mandated reporter training", "First aid / CPR", "Volunteer agreement", "Other"], req: 1, list: 1 },
        { k: "completed", label: "Completed", type: "date", list: 1 },
        { k: "expires", label: "Expires", type: "date", list: 1 },
        { k: "verified_by", label: "Verified by", type: "person", list: 1 },
        { k: "notes", label: "Notes", type: "textarea" },
      ],
    },
    // YBL Team hub (admin-hub.js): team board posts and meeting notes. Not shown as Workspace lists.
    {
      id: "board", name: "Team board", icon: "📌", system: true, sort: 32, statuses: ["Posted", "Pinned"], title: ["text"], subtitle: "by",
      fields: [{ k: "text", label: "Post", type: "textarea" }, { k: "by", label: "By", type: "person" }],
    },
    {
      id: "meetings", name: "Meeting notes", icon: "🗒️", system: true, sort: 33, statuses: ["Planned", "Done"], title: ["title"], subtitle: "date",
      fields: [{ k: "title", label: "Meeting", type: "text" }, { k: "date", label: "Date", type: "date" }, { k: "agenda", label: "Agenda", type: "textarea" }, { k: "notes", label: "Notes", type: "textarea" }, { k: "decisions", label: "Decisions", type: "textarea" }, { k: "link", label: "Video link", type: "url" }, { k: "recording", label: "Recording link", type: "url" }],
    },
    // Personal preferences (admin-me.js): shortcuts + theme, one record per person (id "pref:<email>").
    { id: "prefs", name: "Preferences", icon: "⚙️", system: true, sort: 34, statuses: ["Saved"], title: ["owner"], subtitle: "", fields: [{ k: "owner", label: "Owner", type: "text" }] },
    // Attendance: one record per program session (admin-attendance.js). Not shown as a Workspace list.
    {
      id: "attendance", name: "Attendance", icon: "🗓️", system: true, sort: 31, statuses: ["Taken"], title: ["date"], subtitle: "program",
      fields: [{ k: "program", label: "Program", type: "text" }, { k: "date", label: "Date", type: "date" }, { k: "note", label: "Note", type: "text" }],
    },
    // Console notifications (the bell): who did what to which task. Not shown as a Workspace list.
    {
      id: "alerts", name: "Notifications", icon: "🔔", system: true, sort: 30, statuses: ["Unread", "Read"], title: ["text"], subtitle: "kind",
      fields: [{ k: "to", label: "For", type: "person" }, { k: "from", label: "From", type: "person" }, { k: "task", label: "Task", type: "text" }, { k: "kind", label: "Kind", type: "text" }, { k: "text", label: "Message", type: "text" }],
    },
    // Finance (shown on the Finance page, not in the Workspace list)
    {
      id: "budgets", name: "Budgets", icon: "📊", system: true, sort: 20, statuses: ["Draft", "Proposed", "Approved", "Closed"], title: ["name"], subtitle: "period",
      fields: [{ k: "name", label: "Budget name", type: "text", req: 1 }, { k: "period", label: "Period", type: "text" }, { k: "feeRate", label: "Fiscal sponsorship fee (%)", type: "number" }, { k: "notes", label: "Assumptions & notes", type: "textarea" }],
    },
    {
      id: "expenses", name: "Expenses", icon: "🧾", system: true, sort: 21, statuses: ["Submitted", "Approved", "Paid", "Rejected"], title: ["description"], subtitle: "vendor",
      fields: [
        { k: "date", label: "Date", type: "date", req: 1, list: 1 }, { k: "description", label: "Description", type: "text", req: 1, list: 1 }, { k: "vendor", label: "Vendor / payee", type: "text", list: 1 },
        { k: "amount", label: "Amount", type: "money", req: 1, list: 1 }, { k: "paid_by", label: "Paid by", type: "select", options: ["NSR (direct pay)", "Reimbursement", "Vendor invoice", "In-kind / donated"], list: 1 },
        { k: "receipt", label: "Receipt link", type: "url" }, { k: "nsr_ref", label: "NSR reference", type: "text" }, { k: "notes", label: "Notes", type: "textarea" },
      ],
    },
    {
      id: "income", name: "Income", icon: "💵", system: true, sort: 22, statuses: ["Pledged", "Received"], title: ["source"], subtitle: "type",
      fields: [
        { k: "date", label: "Date", type: "date", req: 1, list: 1 }, { k: "source", label: "Donor / source", type: "text", req: 1, list: 1 },
        { k: "type", label: "Type", type: "select", options: ["Donation", "Campaign", "Grant", "Sponsorship", "Tournament fees", "League fees", "Merchandise", "In-kind", "Other"], list: 1 },
        { k: "amount", label: "Amount", type: "money", req: 1, list: 1 }, { k: "restricted", label: "Restricted to (if any)", type: "text" }, { k: "notes", label: "Notes", type: "textarea" },
      ],
    },
    {
      id: "campaigns", name: "Campaigns", icon: "📣", system: true, sort: 23, statuses: ["Planning", "Live", "Ended"], title: ["name"], subtitle: "title",
      fields: [{ k: "name", label: "Campaign", type: "text", req: 1 }, { k: "title", label: "Public headline", type: "text" }, { k: "purpose", label: "What the money funds", type: "textarea" }],
    },
  ];
})();
