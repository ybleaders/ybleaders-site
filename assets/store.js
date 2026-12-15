/* Young Born Leaders — data layer.
 * Demo persistence uses localStorage so the public site and admin console share
 * one dataset in this browser. Swap the load/save functions for API calls
 * (Supabase, Firebase, etc.) to go to production. */
(function () {
  const KEY = "ybl_demo_store_v1";
  const SESSION_KEY = "ybl_session";
  // Cloud mode: assets/config.js has Supabase settings and supabase-js loaded. assets/cloud.js then loads and
  // saves through Supabase; this file only keeps an in-memory copy (nothing private is kept in the browser).
  const CLOUD = !!(window.YBL_CONFIG && window.YBL_CONFIG.supabaseUrl && window.supabase);

  const NEEDS = ["Food assistance", "Clothing", "Healthcare services", "Transportation", "Housing support", "Mental health resources", "School supplies", "Other"];
  const RACES = ["Black or African American", "White", "Hispanic or Latino", "Asian", "American Indian or Alaska Native", "Native Hawaiian or Pacific Islander", "Two or More", "Other", "Prefer not to say"];
  const GRADES = ["K", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th", "College"];
  const HEARD = ["Social media", "Facebook ad", "Family / friend", "School", "Past participant", "Family Support Center", "Community event", "Online search", "Other"];
  const STATUSES = ["Active", "Pending", "Waitlist", "Inactive"];

  const DEFAULT_PROGRAMS = [
    { id: "teen-lead", name: "Teen L.E.A.D.", category: "Leadership", grades: "9th–12th", gradeMin: 9, gradeMax: 12, site: "The Kingsley Association", start: "2026-08-24", end: "2026-12-18", capacity: 40, audience: "youth", color: "#d71920", fee: 0, icon: "★", desc: "Leadership, Empowerment, Achievement & Development for high-schoolers — workshops, service projects and college readiness." },
    { id: "tween-lead", name: "Tween L.E.A.D.", category: "Leadership", grades: "3rd–8th", gradeMin: 3, gradeMax: 8, site: "The Kingsley Association", start: "2026-08-25", end: "2026-12-18", capacity: 35, audience: "youth", color: "#0d0d0d", fee: 0, icon: "▲", desc: "Our after-school leadership track for tweens: confidence, teamwork, homework help and community building." },
    { id: "basketball", name: "YBL Basketball League", category: "Athletics", grades: "6th–12th", gradeMin: 6, gradeMax: 12, site: "Pittsburgh, PA", start: "2026-11-02", end: "2027-03-20", capacity: 60, audience: "youth", color: "#1a9a4b", fee: 0, icon: "●", desc: "Competitive, character-first league play capped by the YBL Championship Game. Coaches double as mentors." },
    { id: "mentorship", name: "1:1 College Mentorship", category: "Academic", grades: "9th–12th", gradeMin: 9, gradeMax: 12, site: "Hybrid", start: "2026-09-01", end: "2027-05-28", capacity: 30, audience: "youth", color: "#7a4b2a", fee: 0, icon: "◆", desc: "Get paired with a current college student for the college search, applications and life after high school." },
    { id: "sat-act", name: "SAT/ACT Prep Course", category: "Academic", grades: "10th–12th", gradeMin: 10, gradeMax: 12, site: "Monthly Prep Nights", start: "2026-09-15", end: "2027-04-30", capacity: 25, audience: "youth", color: "#2c5aa0", fee: 0, icon: "✎", desc: "Test-prep nights, tips & tricks and practice packets taught by college students who aced the exams." },
    { id: "tutoring", name: "1:1 Tutoring", category: "Academic", grades: "3rd–12th", gradeMin: 3, gradeMax: 12, site: "Zoom · Univ. of Pittsburgh", start: "2026-09-01", end: "2027-05-28", capacity: 40, audience: "youth", color: "#8a2be2", fee: 0, icon: "✚", desc: "Free personalized tutoring in math, English, sciences and languages from Pitt students majoring in the subject." },
    { id: "college-career", name: "College & Career Prep", category: "Workshops", grades: "9th–12th", gradeMin: 9, gradeMax: 12, site: "Pittsburgh, PA", start: "2026-09-10", end: "2027-05-15", capacity: 50, audience: "youth", color: "#c77700", fee: 0, icon: "▣", desc: "Resume building, FAFSA & scholarship nights, professionalism workshops and campus tours." },
    { id: "food-assistance", name: "Family Food Assistance", category: "Family Services", grades: "Parents & families", gradeMin: 0, gradeMax: 12, site: "Northview Heights & Kingsley Assoc.", start: "2026-09-01", end: "2027-06-30", capacity: 120, audience: "family", color: "#b5651d", fee: 0, icon: "◉", desc: "Monthly food distribution days and grocery support for YBL families. Register once and RSVP to each distribution." },
    { id: "family-resources", name: "Family Resource Connection", category: "Family Services", grades: "Parents & families", gradeMin: 0, gradeMax: 12, site: "Pittsburgh, PA", start: "2026-09-01", end: "2027-06-30", capacity: 80, audience: "family", color: "#0f6e6e", fee: 0, icon: "✦", desc: "One-on-one help connecting to clothing, housing, healthcare, mental-health and school-supply resources through our partners." },
    { id: "parent-workshops", name: "Parent & Family Workshops", category: "Family Services", grades: "Parents & families", gradeMin: 0, gradeMax: 12, site: "Kingsley Assoc. · Zoom", start: "2026-10-01", end: "2027-05-31", capacity: 60, audience: "family", color: "#5b3f8c", fee: 0, icon: "❖", desc: "FAFSA for families, financial literacy, college-search nights and parent circles so you can support your leader." },
  ];

  // Real upcoming events. Add new ones here (or in Admin → Programs & Events once Supabase is connected).
  // date is local Pittsburgh time "YYYY-MM-DDTHH:MM"; programs: ["all"] or program ids; open: true = anyone can come.
  const DEFAULT_EVENTS = [];
  // v9: the placeholder events that shipped before launch (removed from every browser's saved data)
  const SAMPLE_EVENT_IDS = ["ev1", "ev2", "ev3", "ev4", "ev5", "ev6", "ev7", "ev8", "ev9"];

  const KADEN = null;

  // Three sample records (marked sample: true) that show each kind of registration in the console:
  // 1) parent registers a child for a youth program, 2) teen signs up themselves with parent signature pending,
  // 3) adult/family sign-up for Leading Families. Staff can remove them in Settings > Remove sample records.
  function sampleRecords() {
    const blank2 = { first: "", last: "", email: "", phone: "" };
    return [
      {
        id: "90001-01", unitId: "90001", memberId: "90001-01", membershipType: "Family", type: "youth",
        createdAt: "2026-11-03T18:42:00", regType: "Online", status: "Active", programId: "mentorship", session: "Fall 2026", returning: false,
        participant: { first: "Jordan", last: "Walker", dob: "2010-04-12", gender: "Male", race: "Black or African American", grade: "10th", school: "Pittsburgh Westinghouse 6-12", phone: "(412) 555-0141", email: "", addr1: "100 Sample St", addr2: "", city: "Pittsburgh", state: "PA", zip: "15208" },
        guardian: { first: "Denise", last: "Walker", email: "denise.walker@example.org", phone: "(412) 555-0140" },
        guardian2: { ...blank2 },
        emergency: { name: "Marcus Walker", phone: "(412) 555-0142", relationship: "Uncle" },
        health: { allergies: "Peanuts", insurance: "" }, transport: true, optIn: true, heardFrom: "School", needs: ["School supplies", "Transportation"], needsOther: "",
        agreements: { waiver: true, conduct: true, agePolicy: true, parentPermission: true, mediaConsent: true, transportPermission: true, signedBy: "Denise Walker", signedAt: "2026-11-03T18:42:00", signature: "" },
        accountEmail: "denise.walker@example.org", sample: true,
      },
      {
        id: "90002-01", unitId: "90002", memberId: "90002-01", membershipType: "Family", type: "self",
        createdAt: "2026-11-10T16:05:00", regType: "Online", status: "Pending", programId: "one-on-one", session: "Fall 2026", returning: false,
        participant: { first: "Amani", last: "Hassan", dob: "2009-09-30", gender: "Female", race: "Black or African American", grade: "11th", school: "Allderdice High School", phone: "(412) 555-0151", email: "amani.hassan@example.org", addr1: "200 Sample Ave", addr2: "", city: "Pittsburgh", state: "PA", zip: "15214" },
        guardian: { first: "Fatuma", last: "Hassan", email: "fatuma.hassan@example.org", phone: "(412) 555-0150" },
        guardian2: { ...blank2 },
        emergency: { name: "Halima Hassan", phone: "(412) 555-0152", relationship: "Sibling" },
        health: { allergies: "", insurance: "" }, transport: false, optIn: true, heardFrom: "Social media", needs: [], needsOther: "",
        agreements: { waiver: true, conduct: true, agePolicy: true, parentPermission: false, mediaConsent: false, transportPermission: false, signedBy: "Amani Hassan", signedAt: "2026-11-10T16:05:00", signature: "",
          guardian: { required: true, status: "pending", name: "Fatuma Hassan", token: "sample90002" } },
        accountEmail: "amani.hassan@example.org", familyEmail: null, sample: true,
      },
      {
        id: "90003-01", unitId: "90003", memberId: "90003-01", membershipType: "Family", type: "adult",
        createdAt: "2026-11-12T10:20:00", regType: "In-house", status: "Active", programId: "food-assistance", session: "2026–27", returning: true,
        participant: { first: "Keisha", last: "Brooks", dob: "1986-02-17", gender: "Female", race: "Black or African American", grade: "Adult", school: "", phone: "(412) 555-0160", email: "keisha.brooks@example.org", addr1: "300 Sample Rd", addr2: "", city: "Pittsburgh", state: "PA", zip: "15206" },
        guardian: { first: "Keisha", last: "Brooks", email: "keisha.brooks@example.org", phone: "(412) 555-0160" },
        guardian2: { ...blank2 },
        emergency: { name: "Carla Brooks", phone: "(412) 555-0161", relationship: "Sibling" },
        household: { size: 5, children: 3 },
        health: { allergies: "", insurance: "" }, transport: false, optIn: true, heardFrom: "Community event", needs: ["Food assistance", "Clothing"], needsOther: "",
        agreements: { waiver: true, conduct: true, agePolicy: true, parentPermission: true, mediaConsent: true, transportPermission: false, signedBy: "Keisha Brooks", signedAt: "2026-11-12T10:20:00", signature: "" },
        accountEmail: "keisha.brooks@example.org", sample: true,
      },
    ];
  }
  // v10: replace the old generated sample records with the three above (real records are untouched)
  function applyV10(st) {
    st.registrations = st.registrations.filter((r) => !r.sample).concat(sampleRecords());
    st.v = 10;
    return st;
  }

  // Drafted program page content (staff edit this in the console; reviewed=false shows a "Draft" badge there).
  const PH = (f, caption) => ({ src: `assets/photos/${f}`, caption, consent: true });
  const PROGRAM_DETAILS = {
    "teen-lead": {
      purpose: "Teen L.E.A.D. (Leadership, Empowerment, Achievement & Development) gives high-schoolers a weekly space to grow as leaders, plan for life after graduation and give back to their neighborhoods.",
      activities: ["Leadership and public-speaking workshops", "Community service projects planned by the teens", "College and career exploration with guest speakers", "Goal-setting check-ins with YBL mentors"],
      outcomes: ["Confidence leading a group and speaking up", "A plan for college, trade school or career", "Service hours and resume-ready experience"],
      schedule: "Weekly after-school sessions during the school year. Exact days and times are shared at orientation.",
      location: "The Kingsley Association, 6435 Frankstown Ave, Pittsburgh, PA 15206", cost: "Free for members", bring: "A water bottle, a notebook and an open mind",
      partners: "The Kingsley Association · University of Pittsburgh", leaders: "YBL executive board and college-student mentors",
      faq: [{ q: "Is transportation provided?", a: "Rides to and from the Kingsley Association are available strictly on an as-needed basis. Request it during registration." }, { q: "Can my teen join mid-semester?", a: "Yes, if spots are open. Otherwise they'll be added to the waitlist." }],
      photos: [PH("workshop.jpg", "Leadership workshop"), PH("community-meal.jpg", "Serving the community"), PH("community-day.jpg", "Community day")], reviewed: false,
    },
    "tween-lead": {
      purpose: "Tween L.E.A.D. builds confidence, teamwork and strong study habits in grades 3–8 so younger students arrive at high school ready to lead.",
      activities: ["Homework help and reading time", "Team-building games and challenges", "Character and leadership lessons", "Healthy snacks and recreation"],
      outcomes: ["Better homework habits", "Teamwork and conflict-resolution skills", "A safe, positive after-school community"],
      schedule: "Weekly after-school sessions during the school year. Exact days and times are shared at orientation.",
      location: "The Kingsley Association, 6435 Frankstown Ave, Pittsburgh, PA 15206", cost: "Free for members", bring: "Homework and a water bottle. Let us know about any allergies.",
      partners: "The Kingsley Association", leaders: "YBL program leaders and volunteer mentors",
      faq: [{ q: "What if my child has a food allergy?", a: "List it during registration. Staff see allergy alerts on every roster." }],
      photos: [PH("community-art.jpg", "Creativity and teamwork")], reviewed: false,
    },
    basketball: {
      purpose: "The YBL Basketball League uses competitive, character-first play to keep young people active, connected and mentored. Coaches double as mentors, and the season builds to the YBL Championship Game.",
      activities: ["Weekly league games and practices", "Mentorship moments with coaches", "Sportsmanship and leadership talks", "Championship game and community celebration"],
      outcomes: ["Fitness, teamwork and discipline", "Positive adult mentors", "Pride in representing the community"],
      schedule: "Season runs November through March. Game schedules are released after team placement.",
      location: "Pittsburgh-area gyms (announced with the schedule)", cost: "Free for members, jersey included", bring: "Athletic shoes, shorts and a water bottle",
      partners: "Salem's Market & Grill · Happy Day Dessert Factory", leaders: "YBL coaches and league staff",
      faq: [{ q: "Do players need experience?", a: "No. Teams are balanced so every skill level gets real minutes." }, { q: "Can families watch?", a: "Yes! Games are open to families and the community." }],
      photos: [PH("basketball-league.jpg", "YBL Basketball League")], reviewed: false,
    },
    mentorship: {
      purpose: "1:1 College Mentorship pairs high-schoolers with current college students who guide them through the college search, applications and the transition to campus life.",
      activities: ["Regular 1:1 check-ins with your mentor", "College search and application support", "Campus tours and admissions conversations", "Networking with YBL partners"],
      outcomes: ["A mentor who's been there", "A college list and application plan", "Connections to campuses and opportunities"],
      schedule: "Mentor meetings are scheduled between mentor and student, in person or virtual.", location: "Hybrid: in person and Zoom", cost: "Free for members", bring: "Questions and goals",
      partners: "University of Pittsburgh · Allegheny College · Open Field International", leaders: "Current college students and YBL alumni",
      faq: [{ q: "How are mentors matched?", a: "We match on interests, intended major and schedule." }],
      photos: [PH("college-tour.jpg", "College tour"), PH("leadership-event.jpg", "Celebrating our leaders")], reviewed: false,
    },
    "sat-act": {
      purpose: "Our SAT/ACT Prep Course helps students walk into test day prepared and confident, taught by college students who've taken the exams.",
      activities: ["Monthly test-preparation nights", "Standardized-testing tips and tricks", "Study and practice packets", "Personalized support by request"],
      outcomes: ["Familiarity with test format and timing", "A study plan before your test date", "Higher confidence and scores"],
      schedule: "Monthly prep nights, plus extra sessions before major test dates.", location: "Monthly Prep Nights (location shared by email)", cost: "Free for members, materials included", bring: "A calculator, pencils and your test date",
      partners: "University of Pittsburgh", leaders: "College students who took the SAT/ACT",
      faq: [{ q: "SAT or ACT?", a: "Both are covered. We'll help you decide which fits you best." }],
      photos: [PH("carlow-visit.jpg", "Learning on a college campus")], reviewed: false,
    },
    tutoring: {
      purpose: "Free 1:1 tutoring from University of Pittsburgh students majoring in the subject, so every member can get personalized academic help.",
      activities: ["1:1 sessions over Zoom", "Mathematics, English, natural sciences and languages", "Homework and test-review support"],
      outcomes: ["Stronger grades in target subjects", "Study skills that transfer", "A college student role model"],
      schedule: "Sessions are scheduled weekly between tutor and student.", location: "Zoom", cost: "Free for members", bring: "A device with internet and your coursework",
      partners: "University of Pittsburgh", leaders: "Pitt student tutors",
      faq: [{ q: "We don't have a laptop. Can we still join?", a: "Yes. Select 'School supplies' or tell us in registration and we'll work with you." }],
      photos: [PH("workshop-session.jpg", "Small-group learning")], reviewed: false,
    },
    "college-career": {
      purpose: "College & Career Prep gets members ready for what's next with hands-on workshops, campus tours and help with FAFSA and scholarships.",
      activities: ["Resume-building workshops", "College and university tours", "Professionalism workshops", "FAFSA and scholarship nights", "College-prep game nights"],
      outcomes: ["A polished resume", "Campus visits and admissions exposure", "FAFSA submitted and scholarships applied for"],
      schedule: "Monthly workshops and tours throughout the school year.", location: "Pittsburgh, PA and partner campuses", cost: "Free for members", bring: "Business-casual attire for professionalism events",
      partners: "Carlow University · University of Pittsburgh · Allegheny College", leaders: "YBL executive board",
      faq: [{ q: "Do parents attend FAFSA night?", a: "Yes, parents are encouraged to come. See Parent & Family Workshops too." }],
      photos: [PH("college-tour.jpg", "Carlow University campus visit"), PH("workshop.jpg", "Workshop"), PH("leadership-event.jpg", "Networking event")], reviewed: false,
    },
    "food-assistance": {
      purpose: "Family Food Assistance makes sure no YBL family goes without. Register once, then RSVP to monthly distributions and holiday food-box pickups.",
      activities: ["Monthly community food distributions", "Holiday food boxes", "Referrals to local pantries and SNAP enrollment help"],
      outcomes: ["Reliable grocery support", "Connection to ongoing food resources"],
      schedule: "Monthly distribution days. Dates are posted under Upcoming events.", location: "Northview Heights & The Kingsley Association", cost: "Free", bring: "Reusable bags. Bring your confirmation or name for check-in.",
      partners: "Somali Bantu Association of Pittsburgh · local food partners", leaders: "YBL family services team and volunteers",
      faq: [{ q: "Do I need a child in a YBL program?", a: "No. Any family in our community can register." }, { q: "Can someone pick up for me?", a: "Yes. Let staff know their name ahead of time." }],
      photos: [PH("community-meal.jpg", "Serving families")], reviewed: false,
    },
    "family-resources": {
      purpose: "Family Resource Connection pairs families with a YBL team member who connects them to clothing, housing, healthcare, mental-health and school-supply resources.",
      activities: ["1:1 needs check-in", "Referrals to trusted partners", "Clothing and coat drives", "Back-to-school supply giveaways"],
      outcomes: ["A clear plan for your family's needs", "Warm handoffs to partner organizations"],
      schedule: "Check-ins scheduled after you register. Drives are posted under Upcoming events.", location: "Pittsburgh, PA (phone, Zoom or in person)", cost: "Free", bring: "Nothing needed to start",
      partners: "Somali Bantu Association of Pittsburgh · Tree to Development", leaders: "YBL family services team",
      faq: [{ q: "Is my information private?", a: "Yes. Needs you share are only seen by YBL staff working with your family." }],
      photos: [PH("community-day.jpg", "Northview Heights community day")], reviewed: false,
    },
    "parent-workshops": {
      purpose: "Parent & Family Workshops give parents the tools to support their young leader, from FAFSA and financial literacy to parent circles.",
      activities: ["FAFSA for families night", "Financial literacy sessions", "College-search nights for parents", "Parent circles and peer support"],
      outcomes: ["Confidence navigating college and financial aid", "A network of other YBL parents"],
      schedule: "Monthly evening sessions, in person and on Zoom.", location: "The Kingsley Association · Zoom", cost: "Free", bring: "Questions! For FAFSA night, bring tax documents if you have them.",
      partners: "University of Pittsburgh · New Sun Rising", leaders: "YBL staff and guest experts",
      faq: [{ q: "Can I bring my kids?", a: "Yes, families are welcome." }],
      photos: [PH("leadership-event.jpg", "Celebrating our leaders")], reviewed: false,
    },
  };
  const STAFF_HASH = ["1t02r7wajjm", "worxnbll70", "qt0bku40no", "85fg86olh6", "6gf1up59j6", "13gl1u3pfn"]; // Abdi, YBL Gmail, Mo, Abdullahi, H. Mganga, Abdullahi (YBL email)
  const OWNER_HASH = ["worxnbll70", "qt0bku40no"]; // YBL Gmail, Mo: approve/deny new staff
  function hash53(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of s) { const k = c.charCodeAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
  const FOCUS = {
    "leadership-event.jpg": "center 12%", "hamadi-graduation.jpg": "center 15%", "carlow-visit.jpg": "center 40%", "college-tour.jpg": "center 55%",
    "community-day.jpg": "center 30%", "community-meal.jpg": "center 25%", "community-art.jpg": "center 35%", "workshop.jpg": "center 45%", "workshop-session.jpg": "center 35%",
    "eid-2026-champions.jpg": "center 35%", "eid-2026-crowd.jpg": "center 40%", "eid-2026-blue-team.jpg": "center 45%", "eid-2026-red-team.jpg": "center 55%", "eid-2026-medals.jpg": "center 60%",
    "league-2023-team.jpg": "center 55%", "league-2023-team-2.jpg": "center 45%", "league-2023-purple.jpg": "center 45%",
    "ybl-group-shirts.jpg": "center 25%", "ybl-group-tees.jpg": "center 45%", "youth-group.jpg": "center 40%",
  };
  const LIBRARY = [["eid-2026-champions.jpg", "2026 Eid Tournament champions"], ["eid-2026-crowd.jpg", "2026 Eid Tournament"], ["eid-2026-blue-team.jpg", "2026 Eid Tournament: blue team"], ["eid-2026-red-team.jpg", "2026 Eid Tournament: red team"], ["eid-2026-medals.jpg", "Championship medals"], ["league-2023-team-2.jpg", "YBL Basketball League 2023"], ["league-2023-team.jpg", "YBL Basketball League 2023"], ["league-2023-purple.jpg", "YBL Basketball League 2023"], ["ybl-group-shirts.jpg", "YBL members"], ["ybl-group-tees.jpg", "YBL members"], ["youth-group.jpg", "YBL youth"], ["basketball-league.jpg", "YBL Basketball League"], ["college-tour.jpg", "College tour"], ["carlow-visit.jpg", "Carlow University visit"], ["community-meal.jpg", "Serving the community"], ["community-cookout.jpg", "Community cookout"], ["workshop.jpg", "Leadership workshop"], ["workshop-session.jpg", "Workshop session"], ["community-day.jpg", "Community day"], ["share-the-love.jpg", "Share the Love community day"], ["community-art.jpg", "Community art table"], ["leadership-event.jpg", "Celebrating our leaders"]].map(([f, c]) => PH(f, c));

  // Public website content, editable by staff in the console (Website section)
  const DEFAULT_SITE = {
    contact: { email: "ybleaders29@gmail.com", phone: "(412) 277-4179", sponsorEmail: "lugundiah@gmail.com", city: "Pittsburgh, PA", hours: "Programs run after school, evenings & weekends" },
    // auto: live count from registration data (youth, families, programs, events); otherwise n is shown as typed
    stats: [{ n: "2018", label: "Founded in Pittsburgh" }, { n: "100%", label: "Of donations go to programs" }, { n: "$0", label: "Cost to families, always" }, { auto: "programs", n: "", label: "Youth & family programs" }],
    social: { instagram: "https://www.instagram.com/yb.leaders/", instagramLeague: "https://www.instagram.com/ybl.league/", facebook: "", tiktok: "", youtube: "", linkedin: "", x: "" },
    team: [
      {"name": "Dadiri (Abdi) Lugundi", "role": "Founder & Executive Director", "photo": "assets/photos/team-dadiri.jpg", "caption": "", "linkedin": "https://www.linkedin.com/in/dadiri-lugundi-6a1984201/", "bio": "Born in the Kakuma Refugee Camp in Kenya, Dadiri resettled in Pittsburgh with his family in 2004 and graduated from Barack Obama Academy.\n\nAs President of the Somali Bantu Community Association of Pittsburgh, he founded Young Bantu Leaders in 2018 to open the door to college for Northside youth, with monthly visits to Allegheny College, Duquesne University and Carlow University. In 2020 he renamed it Young Born Leaders to welcome every young person, and since 2022 he has also run the YBL League as League Director.\n\nHe earned a B.A. in History with a minor in Communication Arts from Allegheny College, where he served as Student Government President and wrote his senior thesis on the Somali Bantu community's integration in Pittsburgh.\n\nHis career has centered on refugee and immigrant youth: Senior Counselor and then Youth Leadership Coordinator at the Alliance for Refugee Youth Support and Education, community leader with Open Field in Northview Heights, and Program Manager at the Neighborhood Learning Alliance."},
      {"name": "Abdullahi Mada", "role": "Director of Administration & Operations", "photo": "assets/photos/team-abdullahi-2.jpg", "caption": "", "linkedin": "", "bio": "Abdullahi leads YBL’s administration and operations, focusing on organizational structure, administrative coordination, recordkeeping, and the systems that support the organization’s programs and daily activities.\n\nHe is a Staff Engineer in the nuclear energy sector working for an Engineering Consultants company, bringing a systematic, analytical, and detail-oriented approach to problem-solving and organizational efficiency. He also holds a Pennsylvania barber license and has approximately five years of experience serving the Pittsburgh community.\n\nHe holds a B.S. in Mechanical Engineering from Point Park University."},
      {"name": "Mohamed Mugasa", "role": "Director of Finance & Technology", "photo": "assets/photos/team-mohamed.jpg", "caption": "", "linkedin": "https://www.linkedin.com/in/mohamed-mugasa-89277710a", "bio": "Mohamed leads YBL's finance and technology: budgets, fundraising and the systems behind ybleaders.org, from online registration and digital waivers to family emails and the staff console.\n\nHe is a strategic finance leader with 7+ years of experience, currently a Strategy & Planning Advisor in PNC's Enterprise Change Office. He previously managed the $400M+ administrative budget at Highmark Health as a Lead Financial Analyst, after finance and data roles at UPMC Health Plan and BNY Mellon.\n\nHe holds a B.S. in Business and Engineering from Drexel University and speaks English and Swahili."},
    ],
    testimonials: [
      { name: "Hamadi Mganga", role: "YBL member · Carlow University student", photo: "assets/photos/hamadi-graduation.jpg", quote: "I knew that I wanted to go to college, but I wasn't sure where to go. During my two years in the youth program, I attended many college tours and had help obtaining items that I needed to attend college. I knew where I wanted to go because of YBL. They helped me discover which institution was right for me." },
    ],
    partners: ["The Kingsley Association", "University of Pittsburgh", "Allegheny College", "Carlow University", "Open Field International", "Somali Bantu Association of Pittsburgh", "Tree to Development", "New Sun Rising", "Salem's Market & Grill", "Happy Day Dessert Factory"],
    donate: { link: "https://vibrancy.newsunrising.org/donate/1537", note: "Young Born Leaders is a fiscally sponsored project of New Sun Rising. Online gifts are processed securely by New Sun Rising and go directly to YBL." },
  };

  // Inbox items from the public site's forms (contact, volunteer, partner, donation, newsletter)
  const INBOX_TYPES = { contact: "Message", volunteer: "Volunteer", partner: "Partner / sponsor", donation: "Donation", newsletter: "Newsletter" };
  const withDetails = (p) => (p.details ? p : { ...p, details: JSON.parse(JSON.stringify(PROGRAM_DETAILS[p.id] || { purpose: "", activities: [], outcomes: [], schedule: "", location: "", cost: "Free", bring: "", partners: "", leaders: "", faq: [], photos: [], reviewed: false })) });

  // v7 program lineup: Born & Rising Leaders, 1:1 Mentoring (SAT/ACT, college & career, tutoring combined), YBL Sports,
  // and Leading Families (family services). Teen/Tween L.E.A.D. are archived: hidden from the site, kept for past records.
  const V7 = {
    mentorship: {
      name: "Born & Rising Leaders", category: "Mentorship", grades: "9th–12th", gradeMin: 9, gradeMax: 12, color: "#d71920", icon: "★", regOpen: true,
      tracks: [{ name: "Born Leaders", grades: "9th–10th grade" }, { name: "Rising Leaders", grades: "11th–12th grade" }],
      desc: "The Born & Rising Leaders Mentorship Program helps high school students develop leadership skills, build confidence, and prepare for their futures through mentorship, personal development, and real-world experiences.",
      details: {
        purpose: "The Born & Rising Leaders Mentorship Program helps high school students develop leadership skills, build confidence, and prepare for their futures through mentorship, personal development, and real-world experiences.",
        activities: ["Born Leaders (9th–10th grade): leadership foundations, confidence and goal-setting", "Rising Leaders (11th–12th grade): planning for college, careers and life after high school", "Regular check-ins with a YBL mentor", "Personal development workshops", "Real-world experiences like campus visits, networking and service"],
        outcomes: ["Leadership skills and confidence", "A plan for life after high school", "A mentor and a community of peers"],
        schedule: "Mentoring sessions and group meetings throughout the school year. Details are shared at orientation.", location: "Pittsburgh, PA · in person and virtual", cost: "Free for members", bring: "Questions and goals",
        partners: "University of Pittsburgh · Allegheny College · Open Field International", leaders: "YBL mentors, college students and alumni",
        faq: [{ q: "What's the difference between Born Leaders and Rising Leaders?", a: "Born Leaders is for 9th–10th graders building leadership foundations. Rising Leaders is for 11th–12th graders preparing for college, careers and life after high school." }],
      },
    },
    "one-on-one": {
      id: "one-on-one", name: "1:1 Mentoring", category: "Academic & Career", grades: "6th–12th", gradeMin: 6, gradeMax: 12, site: "Zoom & in person", start: "2026-09-01", end: "2027-05-28", capacity: 60, audience: "youth", color: "#2c5aa0", fee: 0, icon: "✎", regOpen: true,
      desc: "Personalized academic, college, career, and personal development support to help students identify goals and prepare for future opportunities.",
      details: {
        purpose: "Personalized academic, college, career, and personal development support to help students identify goals and prepare for future opportunities.",
        activities: ["One-on-one academic tutoring: math, English, science and languages", "SAT/ACT test prep and practice", "College search, applications, FAFSA and scholarships", "Career exploration, resumes and interview prep", "Personal goal-setting and regular check-ins"],
        outcomes: ["Stronger grades and study habits", "A clear college and career plan", "Applications, FAFSA and scholarships submitted on time"],
        schedule: "Sessions are scheduled one-on-one between mentor and student, weekly or as needed.", location: "Zoom and in person in Pittsburgh", cost: "Free for members", bring: "Your coursework, test dates and goals",
        partners: "University of Pittsburgh · Carlow University · Allegheny College", leaders: "College-student mentors and YBL staff",
        faq: [{ q: "Does this include SAT/ACT prep and college applications?", a: "Yes. 1:1 Mentoring covers tutoring, test prep, college and FAFSA help, and career prep, based on each student's goals." }, { q: "We don't have a laptop. Can we still join?", a: "Yes. Mention it during registration and we'll work with you." }],
        photos: [PH("carlow-visit.jpg", "Learning on a college campus"), PH("workshop-session.jpg", "Small-group learning"), PH("college-tour.jpg", "College tour")], reviewed: false,
      },
    },
    basketball: {
      name: "YBL Sports", category: "Sports", color: "#1a9a4b", icon: "●", regOpen: false,
      desc: "YBL Sports promotes leadership, teamwork, discipline, and community connection through athletic programs, tournaments, and recreational opportunities.",
      details: {
        purpose: "YBL Sports promotes leadership, teamwork, discipline, and community connection through athletic programs, tournaments, and recreational opportunities.",
        activities: ["YBL Sports Tournaments", "YBL Basketball League", "Recreational play and open gyms", "New athletic programs as they launch"],
        outcomes: ["Teamwork, discipline and leadership", "Fitness and healthy competition", "Mentors and community connection"],
        schedule: "Basketball league registration is currently closed. Follow @ybl.league on Instagram for upcoming tournaments and seasons.", location: "Pittsburgh-area gyms", cost: "Free for members", bring: "Athletic shoes and a water bottle",
        partners: "Salem's Market & Grill · Happy Day Dessert Factory", leaders: "YBL coaches and league staff",
        faq: [{ q: "Can I sign up for the basketball league?", a: "Registration is closed right now. Follow @ybl.league on Instagram to hear when the next season or tournament opens." }, { q: "Do players need experience?", a: "No. Teams are balanced so every skill level gets to play." }],
      },
    },
  };
  const MERGED_INTO_ONE = ["sat-act", "college-career", "tutoring"];
  const ARCHIVED = ["teen-lead", "tween-lead"];
  const ORDER = ["mentorship", "one-on-one", "basketball", "food-assistance", "family-resources", "parent-workshops"];
  function applyV7(st) {
    const mapId = (id) => (MERGED_INTO_ONE.includes(id) ? "one-on-one" : id);
    st.programs = st.programs.filter((p) => !MERGED_INTO_ONE.includes(p.id));
    if (!st.programs.some((p) => p.id === "one-on-one")) { const o = JSON.parse(JSON.stringify(V7["one-on-one"])); st.programs.push(o); }
    st.programs.forEach((p) => {
      const v = V7[p.id];
      if (v && p.id !== "one-on-one") {
        const { details, ...rest } = v;
        Object.assign(p, JSON.parse(JSON.stringify(rest)));
        p.details = { ...(p.details || {}), ...JSON.parse(JSON.stringify(details)), photos: (p.details && p.details.photos) || [], reviewed: false };
      }
      if (ARCHIVED.includes(p.id)) { p.archived = true; p.regOpen = false; }
      if (p.audience === "family") p.category = "Leading Families";
      if (p.regOpen === undefined) p.regOpen = true;
    });
    st.programs.sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99));
    // move records from merged programs; drop sample (fake) records in archived programs
    st.registrations.forEach((r) => (r.programId = mapId(r.programId)));
    st.registrations = st.registrations.filter((r) => !(r.sample && ARCHIVED.includes(r.programId)));
    st.events.forEach((ev) => {
      ev.programs = [...new Set(ev.programs.map(mapId).filter((p) => !ARCHIVED.includes(p)))];
      if (!ev.programs.length) ev.programs = ["all"];
      if (ev.title === "Basketball League Tip-Off") ev.title = "YBL Sports: Basketball Showcase";
    });
    st.site.social = st.site.social || {};
    if (!st.site.social.instagram) st.site.social.instagram = DEFAULT_SITE.social.instagram;
    if (!st.site.donate.link) { st.site.donate.link = DEFAULT_SITE.donate.link; st.site.donate.note = DEFAULT_SITE.donate.note; }
    st.v = 7;
    return st;
  }

  // v8 (Nov 2026): newest photos from the shared Drive Media folder on YBL Sports
  const SPORTS_PHOTOS = [["eid-2026-champions.jpg", "2026 Eid Tournament champions"], ["eid-2026-crowd.jpg", "2026 Eid Tournament"], ["eid-2026-blue-team.jpg", "2026 Eid Tournament"], ["league-2023-team-2.jpg", "YBL Basketball League 2023"], ["league-2023-purple.jpg", "YBL Basketball League 2023"]];
  function applyV8(st) {
    const b = st.programs.find((p) => p.id === "basketball");
    if (b && b.details) {
      const ph = b.details.photos || [];
      // only replace the old default; keep anything staff uploaded
      if (!ph.length || (ph.length === 1 && /basketball-league\.jpg$/.test(ph[0].src))) b.details.photos = SPORTS_PHOTOS.map(([f, c]) => PH(f, c));
    }
    st.v = 8;
    return st;
  }
  function applyV9(st) {
    st.events = st.events.filter((ev) => !SAMPLE_EVENT_IDS.includes(ev.id));
    DEFAULT_EVENTS.forEach((d) => { if (!st.events.some((x) => x.id === d.id)) st.events.push({ ...d }); });
    st.v = 9;
    return st;
  }

  function freshState() {
    return applyV10(applyV9(applyV8(applyV7({
      programs: DEFAULT_PROGRAMS.map((p) => withDetails({ ...p })),
      events: DEFAULT_EVENTS.map((e) => ({ ...e })),
      // Demo builds (tools/build_demo.sh) ship with no real registrations, only sample records.
      registrations: CLOUD ? [] : [...(window.YBL_SEED || []), ...(window.YBL_DEMO ? [] : [KADEN]), ...sampleRecords()],
      accounts: {},
      seq: 26000,
      site: JSON.parse(JSON.stringify(DEFAULT_SITE)),
      inbox: [],
      collections: JSON.parse(JSON.stringify(window.YBL_COLLECTIONS || [])),
      records: [],
      v: 6,
    }))));
  }

  // Workspace collections: keep staff edits, add any built-in collection that's missing
  function ensureWorkspace(st) {
    if (!Array.isArray(st.collections)) st.collections = [];
    if (!Array.isArray(st.records)) st.records = [];
    (window.YBL_COLLECTIONS || []).forEach((d) => { if (!st.collections.some((c) => c.id === d.id)) st.collections.push(JSON.parse(JSON.stringify(d))); });
    // Upgrades to built-in lists that staff may already have saved
    const story = st.collections.find((c) => c.id === "testimonials");
    if (story && (story.v || 1) < 2) {
      const i = story.fields.findIndex((f) => f.k === "photo_link");
      const photo = { k: "photos", label: "Add a photo of you (optional)", type: "photo", pub: 1, max: 3, help: "A clear photo of you, ideally from your YBL days or today." };
      if (i >= 0) story.fields.splice(i, 1, photo); else if (!story.fields.some((f) => f.type === "photo")) story.fields.push(photo);
      story.v = 2;
    }
    // Team-member fields pick from the real staff list (were fixed first-name dropdowns)
    const TEAM = window.YBL_TEAM || [];
    st.collections.forEach((c) => (c.fields || []).forEach((f) => {
      if (f.type === "select" && Array.isArray(f.options) && f.options.length === TEAM.length && TEAM.every((t) => f.options.includes(t))) { f.type = "person"; delete f.options; }
    }));
    // Tasks v2: assign to anyone, deadline, priority, alerts
    const tasks = st.collections.find((c) => c.id === "tasks"), tdef = (window.YBL_COLLECTIONS || []).find((c) => c.id === "tasks");
    if (tasks && tdef && (tasks.v || 1) < tdef.v) {
      const known = ["title", "type", "owner", "due", "details", "assignee", "priority", "link", "assigned_by", "files", "progress"];
      const extra = (tasks.fields || []).filter((f) => !known.includes(f.k) && !tdef.fields.some((d) => d.k === f.k));
      tasks.fields = [...JSON.parse(JSON.stringify(tdef.fields)), ...extra];
      tasks.statuses = [...tdef.statuses, ...(tasks.statuses || []).filter((s) => !tdef.statuses.includes(s))];
      Object.assign(tasks, { subtitle: "assignee", description: tdef.description, sort: tdef.sort, v: tdef.v });
    }
    return st;
  }

  let state;
  function load() {
    if (CLOUD) { state = freshState(); state.registrations = []; return state; }
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
    if (!state || !state.programs) { state = freshState(); save(); }
    else if ((state.v || 1) < 7) migrate();
    if ((state.v || 1) < 8) { applyV8(state); save(); }
    if ((state.v || 1) < 9) { applyV9(state); save(); }
    if ((state.v || 1) < 10) { applyV10(state); save(); }
    ensureWorkspace(state);
    return state;
  }
  // v2: family/parent programs + events. Keeps existing registrations and accounts.
  function migrate() {
    // v4: website content + inbox
    const v4 = () => {
      if (!state.site) state.site = JSON.parse(JSON.stringify(DEFAULT_SITE));
      if (!state.inbox) state.inbox = [];
      // v5: live impact numbers, social links, photos for programs that had none
      if (!state.site.social) state.site.social = { ...DEFAULT_SITE.social };
      if (state.site.stats.some((x) => x.auto === "youth") && state.site.stats.some((x) => x.auto === "families")) state.site.stats = JSON.parse(JSON.stringify(DEFAULT_SITE.stats));
      state.programs.forEach((p) => { const d = PROGRAM_DETAILS[p.id]; if (p.details && d && !p.details.photos.length) p.details.photos = JSON.parse(JSON.stringify(d.photos)); });
      state.v = 6;
    };
    if ((state.v || 1) >= 6) { applyV7(state); save(); return; }
    if ((state.v || 1) >= 3) { v4(); applyV7(state); save(); return; }
    if ((state.v || 1) >= 2) { state.programs = state.programs.map(withDetails); v4(); applyV7(state); save(); return; }
    DEFAULT_PROGRAMS.forEach((d) => {
      const p = state.programs.find((x) => x.id === d.id);
      if (!p) state.programs.push({ ...d });
      else if (!p.audience) p.audience = d.audience;
    });
    state.programs.forEach((p) => { if (!p.audience) p.audience = "youth"; });
    DEFAULT_EVENTS.forEach((d) => { if (!state.events.some((e) => e.id === d.id)) state.events.push({ ...d }); });
    state.programs = state.programs.map(withDetails);
    v4();
    applyV7(state);
    save();
  }

  function save() {
    if (CLOUD) { if (api.cloudSave) api.cloudSave(); window.dispatchEvent(new CustomEvent("ybl:change")); return true; }
    let ok = true;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { ok = false; }
    window.dispatchEvent(new CustomEvent("ybl:change"));
    return ok;
  }
  window.addEventListener("storage", (e) => { if (!CLOUD && e.key === KEY) { load(); window.dispatchEvent(new CustomEvent("ybl:change")); } });

  // Local wall-clock timestamp (YYYY-MM-DDTHH:MM:SS) so dates match the family's day, not UTC.
  function localISO(d = new Date()) {
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  }

  async function hash(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ybl:" + text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  const api = {
    NEEDS, RACES, GRADES, HEARD, STATUSES, localISO, CLOUD, hash53,
    ready: Promise.resolve(),
    get state() { return state; },
    // Archived programs (e.g. Teen/Tween L.E.A.D.) are hidden from the public site; pass includeArchived for staff views
    programs: (audience, includeArchived = false) => state.programs.filter((p) => (includeArchived || !p.archived) && (!audience || (p.audience || "youth") === audience)),
    isOpen: (p) => !!p && p.regOpen !== false && !p.archived,
    isAdult: (r) => r.type === "adult",
    program: (id) => state.programs.find((p) => p.id === id),
    events: () => state.events,
    // public pages: only events that haven't happened yet (past ones stay in admin)
    upcomingEvents: () => { const now = localISO().slice(0, 16); return state.events.filter((ev) => (ev.date || "") >= now); },
    registrations: () => state.registrations,
    registration: (id) => state.registrations.find((r) => r.id === id),
    enrolled(pid) { return state.registrations.filter((r) => r.programId === pid && (r.status === "Active" || r.status === "Pending")).length; },
    spotsLeft(pid) { const p = api.program(pid); return p ? Math.max(0, p.capacity - api.enrolled(pid)) : 0; },

    addRegistration(reg) {
      state.seq += 1;
      const unit = String(state.seq);
      let existingFamily = state.registrations.find((r) => r.accountEmail && r.accountEmail === reg.accountEmail);
      // A young leader who signs up themselves joins their parent's family when the guardian email matches
      const gEmail = ((reg.guardian && reg.guardian.email) || "").toLowerCase();
      let familyEmail = null;
      const me = state.accounts[reg.accountEmail] || {};
      // a teen who activated their parent's invite belongs to that parent's family
      if (reg.type === "self" && me.parentEmail) {
        familyEmail = me.parentEmail;
        if (!reg.childId && me.childId) reg = { ...reg, childId: me.childId };
        existingFamily = existingFamily || state.registrations.find((r) => r.accountEmail === me.parentEmail);
      }
      if (reg.type === "self" && gEmail && gEmail !== reg.accountEmail && !familyEmail) {
        const fam = state.registrations.find((r) => r.accountEmail === gEmail) || state.registrations.find((r) => r.type !== "self" && (r.guardian.email || "").toLowerCase() === gEmail);
        if (fam) existingFamily = existingFamily || fam;
        if (fam || state.accounts[gEmail]) familyEmail = gEmail;
        if (fam && !state.registrations.some((r) => r.accountEmail === reg.accountEmail)) existingFamily = fam;
      }
      const unitId = existingFamily ? existingFamily.unitId : unit;
      const siblings = state.registrations.filter((r) => r.unitId === unitId).length;
      const memberId = `${unitId}-${String(siblings + 1).padStart(2, "0")}`;
      const fam = (api.program(reg.programId) || {}).audience === "family";
      const full = !fam && api.spotsLeft(reg.programId) <= 0; // family services have no spot limit
      const owner = reg.type === "youth" && reg.childId && ((me.children || []).find((c) => c.id === reg.childId) || {}).account;
      if (owner) reg = { ...reg, participantAccount: owner };
      const rec = { ...reg, familyEmail, source: "web", id: memberId, unitId, memberId, membershipType: "Family", createdAt: localISO(), regType: "Online", status: full ? "Waitlist" : "Pending", session: fam ? "2026–27" : "Fall 2026" };
      state.registrations.push(rec);
      save();
      return rec;
    },
    updateRegistration(id, patch) { const r = api.registration(id); if (r) { Object.assign(r, patch); save(); } return r; },
    deleteRegistration(id) { state.registrations = state.registrations.filter((r) => r.id !== id); save(); },
    // Returns false when browser storage is full (large photo uploads in the preview).
    saveProgram(p) {
      const i = state.programs.findIndex((x) => x.id === p.id);
      const prev = i >= 0 ? state.programs[i] : null;
      if (i >= 0) state.programs[i] = p; else state.programs.push(p);
      if (save()) return true;
      if (prev) state.programs[i] = prev; else state.programs.pop();
      save();
      return false;
    },
    library: () => LIBRARY,
    // Where faces are in each photo, so cropped thumbnails don't cut heads off (CSS object-position).
    focus(src) { const f = String(src || "").split("/").pop().split("?")[0]; return FOCUS[f] || "center 30%"; },
    site: () => state.site,
    // Top menu / footer / page title names. Staff can rename them in Admin → Website → Menu names.
    NAV_KEYS: [["about", "Our Story"], ["programs", "Programs"], ["family-services", "Family Services"], ["events", "Events"], ["resources", "College & Career"], ["get-involved", "Support YBL"]],
    navLabel(k) { const own = (state.site && state.site.nav) || {}; const d = api.NAV_KEYS.find(([x]) => x === k); return (own[k] && String(own[k]).trim()) || (d ? d[1] : k); },
    // Program category names stored on older records → today's menu name
    categoryLabel: (c) => (c === "Leading Families" || c === "Family Services" ? api.navLabel("family-services") : c),
    statValue(x) {
      const R = state.registrations.filter((r) => r.status !== "Inactive" && !r.sample);
      const live = { youth: () => R.filter((r) => r.type !== "adult").length, families: () => new Set(R.map((r) => r.unitId)).size, programs: () => state.programs.filter((p) => !p.archived).length, events: () => state.events.length };
      return x.auto && live[x.auto] ? live[x.auto]().toLocaleString("en-US") + (x.auto === "programs" ? "" : "+") : x.n;
    },
    saveSite(site) { const prev = state.site; state.site = site; if (save()) return true; state.site = prev; save(); return false; },
    INBOX_TYPES,
    inbox: () => state.inbox,
    addInbox(type, fields) { const item = { id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type, createdAt: localISO(), status: "new", fields }; state.inbox.unshift(item); save(); return item; },
    updateInbox(id, patch) { const m = state.inbox.find((x) => x.id === id); if (m) { Object.assign(m, patch); save(); } return m; },
    deleteInbox(id) { state.inbox = state.inbox.filter((x) => x.id !== id); save(); },
    // "Pending" when a teen registered themselves and their parent hasn't signed the waiver yet
    guardianStatus(r) { const g = r.agreements && r.agreements.guardian; if (!g) return r.type === "adult" || r.type === "self" ? "Not required" : "Signed by registering parent"; return g.status === "signed" ? `Signed by ${g.name}` : "Pending"; },
    guardianPending: (r) => !!(r.agreements && r.agreements.guardian && r.agreements.guardian.status === "pending"),
    publicPhotos: (p) => ((p.details && p.details.photos) || []).filter((ph) => ph.consent),
    // Photos only (no videos): card covers, the Moments gallery
    publicImages: (p) => api.publicPhotos(p).filter((ph) => (ph.type || "image") === "image" && !/\.(mp4|mov|webm|m4v)(\?|$)/i.test(ph.src || "")),
    deleteProgram(id) { state.programs = state.programs.filter((p) => p.id !== id); save(); },
    saveEvent(ev) { const i = state.events.findIndex((x) => x.id === ev.id); if (i >= 0) state.events[i] = ev; else state.events.push(ev); save(); },
    deleteEvent(id) { state.events = state.events.filter((e) => e.id !== id); save(); },
    commit() { save(); },

    /* ---------- Workspace: reusable collections + records (applications, stories, budgets, tasks…) ---------- */
    TEAM: window.YBL_TEAM || [],
    ensureWorkspace,
    collections: (includeSystem = false) => state.collections.filter((c) => includeSystem || !c.system).sort((a, b) => (a.sort || 0) - (b.sort || 0)),
    collection: (id) => state.collections.find((c) => c.id === id),
    collectionBySlug: (slug) => state.collections.find((c) => c.form && c.form.slug === slug),
    saveCollection(c) { const i = state.collections.findIndex((x) => x.id === c.id); if (i >= 0) state.collections[i] = c; else state.collections.push(c); save(); return c; },
    deleteCollection(id) { state.collections = state.collections.filter((c) => c.id !== id); state.records = state.records.filter((r) => r.collection !== id); save(); },
    records: (col) => state.records.filter((r) => !col || r.collection === col),
    record: (id) => state.records.find((r) => r.id === id),
    newId: (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    saveRecord(rec) {
      const now = localISO();
      if (!rec.id) rec.id = api.newId(rec.collection);
      if (!rec.createdAt) rec.createdAt = now;
      if (!rec.data) rec.data = {};
      if (!rec.status) { const c = api.collection(rec.collection); rec.status = (c && c.statuses[0]) || ""; }
      rec.updatedAt = now;
      const i = state.records.findIndex((x) => x.id === rec.id);
      if (i >= 0) state.records[i] = rec; else state.records.push(rec);
      save();
      return rec;
    },
    deleteRecord(id) { state.records = state.records.filter((r) => r.id !== id); save(); },
    recordTitle(r) { const c = api.collection(r.collection) || {}; const t = (c.title || []).map((k) => r.data[k]).filter(Boolean).join(" "); return t || "Untitled"; },
    // Public form submission (cloud.js sends it to the database)
    // Preview build (no database): attachments are kept inline
    async uploadSubmission(blob) { return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); }); },
    async submissionUrl(path) { return path; },
    async publishSubmissionPhoto(path) { return path; },
    async submitForm(colId, data) { return api.saveRecord({ collection: colId, status: "New", data, source: "Website form" }); },
    // $1,250 for whole dollars, $42.50 when there are cents
    money: (n) => { const v = Math.round((Number(n) || 0) * 100) / 100; return (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); },
    reset() { state = freshState(); save(); },

    // Password rule used everywhere: at least 8 characters, a number and a special character.
    passwordCheck(pw) {
      const v = String(pw || "");
      const rules = [
        { ok: v.length >= 8, t: "At least 8 characters" },
        { ok: /\d/.test(v), t: "A number (0-9)" },
        { ok: /[^A-Za-z0-9\s]/.test(v), t: "A special character (! @ # $ % & *)" },
      ];
      const ok = rules.every((r) => r.ok);
      let score = rules.filter((r) => r.ok).length;
      if (ok && v.length >= 12 && /[a-z]/.test(v) && /[A-Z]/.test(v)) score = 4;
      const label = !v ? "" : ok ? (score === 4 ? "Very strong" : "Strong") : score === 2 ? "Almost there" : "Too weak";
      return { ok, rules, score, label, error: ok ? "" : "Your password needs at least 8 characters, a number and a special character." };
    },
    // Live strength bar + checklist under a new-password field (public site and admin console)
    passwordMeter(input) {
      if (!input || input._pwMeter) return;
      input._pwMeter = true;
      const box = document.createElement("div");
      box.className = "pw-box";
      box.setAttribute("aria-live", "polite");
      box.innerHTML = `<div style="height:6px;border-radius:99px;background:#e9e6df;overflow:hidden;margin-top:8px"><i style="display:block;height:100%;width:0;transition:width .2s,background .2s"></i></div><div data-label style="font-size:.8rem;font-weight:700;margin-top:4px;min-height:1em"></div><ul style="list-style:none;padding:0;margin:2px 0 0;font-size:.82rem;line-height:1.5"></ul>`;
      input.insertAdjacentElement("afterend", box);
      const bar = box.querySelector("i"), lab = box.querySelector("[data-label]"), ul = box.querySelector("ul");
      const colors = ["#d71920", "#d71920", "#d98a00", "#1a9a4b", "#127a3a"];
      const draw = () => {
        const c = api.passwordCheck(input.value);
        bar.style.width = input.value ? `${Math.max(c.score, 1) * 25}%` : "0";
        bar.style.background = colors[c.score];
        lab.textContent = c.label; lab.style.color = colors[c.score];
        ul.innerHTML = c.rules.map((r) => `<li style="color:${r.ok ? "#127a3a" : "#6b6b6b"}">${r.ok ? "✓" : "○"} ${r.t}</li>`).join("");
      };
      input.addEventListener("input", draw);
      draw();
    },

    // Accounts
    async createAccount({ first, last, email, phone, password, role = "parent", dob = "" }) {
      email = email.trim().toLowerCase();
      if (!api.passwordCheck(password).ok) throw new Error(api.passwordCheck(password).error);
      if (state.accounts[email]) throw new Error("An account with that email already exists. Try signing in.");
      state.accounts[email] = { first, last, email, phone, role, dob, pass: await hash(password), createdAt: new Date().toISOString(), rsvps: [], goal: "", photo: false, profileViewed: false };
      save();
      localStorage.setItem(SESSION_KEY, email);
      return state.accounts[email];
    },
    async signIn(email, password) {
      email = email.trim().toLowerCase();
      const a = state.accounts[email];
      if (!a || a.pass !== (await hash(password))) throw new Error("That email and password don't match our records.");
      localStorage.setItem(SESSION_KEY, email);
      return a;
    },
    signOut() { localStorage.removeItem(SESSION_KEY); },
    async changePassword(current, next) {
      const a = api.currentAccount();
      if (!a) throw new Error("Please sign in again.");
      if (a.pass !== (await hash(current))) throw new Error("Your current password isn't right.");
      if (!api.passwordCheck(next).ok) throw new Error(api.passwordCheck(next).error);
      a.pass = await hash(next); save();
    },
    // Local mode has no email service, so a reset is verified with the mobile number on the account.
    // With Supabase this becomes auth.resetPasswordForEmail (emailed link).
    async resetPassword(email, phone, next) {
      const a = state.accounts[String(email).trim().toLowerCase()];
      const digits = (v) => String(v || "").replace(/\D/g, "").slice(-10);
      if (!a || !digits(phone) || digits(a.phone) !== digits(phone)) throw new Error("We couldn't match that email and phone number. Check them, or contact YBL for help.");
      if (!api.passwordCheck(next).ok) throw new Error(api.passwordCheck(next).error);
      a.pass = await hash(next); save();
      localStorage.setItem(SESSION_KEY, a.email);
      return a;
    },
    // Shows the "Admin console" shortcut. Staff emails are stored hashed so they aren't published in site code.
    // This only controls the link; admin.html has its own sign-in (Supabase is_staff() once connected).
    isStaff(a = api.currentAccount()) { return !!a && STAFF_HASH.includes(hash53(String(a.email || "").trim().toLowerCase())); },
    // Owners approve or deny staff sign-ups (cloud.js: staff.role = 'owner' in the database)
    isOwner(a = api.currentAccount()) { return !!a && OWNER_HASH.includes(hash53(String(a.email || "").trim().toLowerCase())); },
    staffRequestStatus: () => null,
    pendingStaffRequests: () => 0,
    async teamList() { throw new Error("Team access works on the live site (it needs the YBL database)."); },
    // Staff list for "person" fields (cloud.js loads the real one). Preview build: first names only.
    team: () => { let over = {}; try { over = JSON.parse(localStorage.getItem("ybl-preview-team") || "{}"); } catch (x) { over = {}; }
      const me = api.currentAccount(), list = (window.YBL_TEAM || []).map((n) => ({ email: n.toLowerCase() + "@preview.ybl", name: n, title: "", role: "staff", photo: "", phone: "" }));
      if (me && api.isStaff(me) && !list.some((t) => t.email === me.email)) list.push({ email: me.email, name: [me.first, me.last].filter(Boolean).join(" ") || me.email, title: "", role: api.isOwner(me) ? "owner" : "staff", photo: "", phone: "" });
      return list.map((t) => ({ ...t, ...(over[t.email] || {}) })); },
    async notifyTask() { return { sent: false, reason: "Emails go out from the live site." }; },
    async uploadStaffFile(file) { const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); }); return { path: data, name: file.name, size: file.size, type: file.type || "" }; },
    async fileUrl(path) { return path; },
    async refreshRecords() { return false; },
    async updateStaffProfile(email, p) {
      let over = {}; try { over = JSON.parse(localStorage.getItem("ybl-preview-team") || "{}"); } catch (x) { over = {}; }
      const cur = over[email] || {};
      over[email] = { ...cur, name: p.name, title: p.title, ...(p.photo !== undefined ? { photo: p.photo } : {}), ...(p.phone !== undefined ? { phone: p.phone } : {}) };
      try { localStorage.setItem("ybl-preview-team", JSON.stringify(over)); } catch (x) { throw new Error("Couldn't save in this browser."); }
      window.dispatchEvent(new CustomEvent("ybl:change"));
    },
    currentAccount() { const e = localStorage.getItem(SESSION_KEY); return e ? state.accounts[e] || null : null; },
    updateAccount(patch) { const a = api.currentAccount(); if (a) { Object.assign(a, patch); save(); } return a; },
    // Includes teens who registered themselves and were linked to this parent by email
    familyRegistrations(email) { return state.registrations.filter((r) => r.accountEmail === email || (r.familyEmail && r.familyEmail === email) || (r.participantAccount && r.participantAccount === email)); },
    // Registration drafts: one per participant ("child:<id>", "self", "adult", "new"). Signatures are never saved.
    drafts() { const a = api.currentAccount(); if (!a) return {}; try { return JSON.parse(localStorage.getItem("ybl_drafts_" + a.email)) || {}; } catch (x) { return {}; } },
    saveDraft(key, d) { const a = api.currentAccount(); if (!a) return; const all = api.drafts(); if (d) all[key] = d; else delete all[key]; localStorage.setItem("ybl_drafts_" + a.email, JSON.stringify(all)); },
    // Families update contact, school, health and emergency info on their own registrations (never status or waivers)
    async updateMyRegistration(id, patch) {
      const r = api.registration(id);
      if (!r) throw new Error("Registration not found.");
      const pick = (src, keys) => Object.fromEntries(Object.entries(src || {}).filter(([k]) => keys.includes(k)));
      r.participant = { ...r.participant, ...pick(patch.participant, ["phone", "email", "addr1", "addr2", "city", "state", "zip", "school", "grade"]) };
      r.emergency = { ...r.emergency, ...pick(patch.emergency, ["name", "phone", "relationship"]) };
      r.health = { ...r.health, ...pick(patch.health, ["allergies", "insurance"]) };
      r.guardian2 = { ...r.guardian2, ...pick(patch.guardian2, ["first", "last", "email", "phone"]) };
      r.familyUpdatedAt = localISO();
      save();
      return r;
    },
    // Parent → teen invite (the cloud version emails the teen; the preview just returns the link)
    async createChildInvite(childId, email) {
      const a = api.currentAccount(), c = a && (a.children || []).find((x) => x.id === childId);
      email = String(email || "").trim().toLowerCase();
      if (!c) throw new Error("Child not found.");
      if (!c.dob || api.age(c.dob) < 13) throw new Error("Teens can have their own account from age 13.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
      if (email === a.email) throw new Error("Use your teen's own email address, not yours.");
      const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
      state.invites = state.invites || {};
      Object.keys(state.invites).forEach((t) => { if (state.invites[t].childId === childId && !state.invites[t].claimed) delete state.invites[t]; });
      state.invites[token] = { childId, owner: a.email, email };
      c.invited = email; c.invitedAt = localISO();
      save();
      return { token, email };
    },
    async getChildInvite(token) {
      const i = (state.invites || {})[token], o = i && state.accounts[i.owner], c = o && (o.children || []).find((x) => x.id === i.childId);
      return c ? { first: c.first, last: c.last, dob: c.dob, email: i.email, parent: o.first, claimed: !!i.claimed } : null;
    },
    async claimChildInvite(token) {
      const i = (state.invites || {})[token], a = api.currentAccount();
      if (!i || i.claimed) throw new Error("This invitation was already used or has expired. Ask your parent to send a new one.");
      if (!a || a.email !== i.email) throw new Error(`This invitation was sent to ${i.email}. Sign in with that email.`);
      const o = state.accounts[i.owner], c = (o.children || []).find((x) => x.id === i.childId);
      Object.assign(a, { parentEmail: o.email, childId: c.id, role: "participant", dob: a.dob || c.dob });
      delete c.invited; delete c.invitedAt; c.account = a.email;
      state.registrations.forEach((r) => { if (r.accountEmail === o.email && r.type === "youth" && (r.childId === c.id || (r.participant.first.toLowerCase() === c.first.toLowerCase() && (r.participant.dob || "") === (c.dob || "")))) Object.assign(r, { childId: c.id, participantAccount: a.email }); });
      i.claimed = true;
      save();
      return { ok: true, parent: o.email };
    },
    addChild(child) { const a = api.currentAccount(); if (!a) return null; a.children = a.children || []; const c = { id: "c" + Date.now().toString(36), ...child }; a.children.push(c); save(); return c; },
    updateChild(id, patch) { const a = api.currentAccount(); const c = a && (a.children || []).find((x) => x.id === id); if (c) { Object.assign(c, patch); save(); } return c; },
    removeChild(id) { const a = api.currentAccount(); if (a) { a.children = (a.children || []).filter((x) => x.id !== id); save(); } },

    // CSV export in the exact column order of the Reg Template export
    CSV_HEADERS: ["UnitID", "Member ID", "First Name", "Last Name", "Gender", "Date of Birth", "Race", "Membership Type", "Membership Status", "Join Date", "Address 1", "Address 2", "City", "State", "Zip", "Country", "Home Phone", "Cell Phone", "Business Phone", "E-mail", "Registration Date", "Registration Time", "Registration Type", "Branch", "Site", "Program", "Category", "Program Start", "Program End", "Rate Plan", "Instance Name", "Attendance Start Date", "Attendance End Date", "Days Attending", "GL Number", "GL Name", "Primary Member First Name", "Primary Member Last Name", "Primary Member Email", "Secondary Member First Name", "Secondary Member Last Name", "Secondary Member Email", "Emergency Contact Name", "Emergency Contact Phone", "Returning participant?", "First & Last Name", "Participant's Phone Number", "Participant's Birthdate ", "Address", "Race/Ethnicity", "Gender", "What grade is the participant in?", "What school does the participant go to?", "List any food allergies.", "Will you need transportation to and from the Kingsley Association? STRICTLY as-needed basis", "Do you want to opt-in to receive information about Teen L.E.A.D.?", "PARENT/GUARDIAN Email Address", "Parent/Guardian Phone Number", "Emergency Contact Name", "Emergency Contact Number", "How did you hear about Teen L.E.A.D.?", "Please indicate any needs your child or connected family members currently have.", "If you selected 'Other', please specify the needs here.", "Child Profile Last Updated", "Media Consent", "Transportation Permission", "Waiver Signed By", "Waiver Signed At", "Registrant Type", "Household Size", "Children in Household", "Parent/Guardian Signature"],
    toCSVRow(r) {
      const p = api.program(r.programId) || { name: r.programId, start: "", end: "", site: "" };
      const P = r.participant, G = r.guardian, G2 = r.guardian2 || {}, E = r.emergency;
      const d = new Date(r.createdAt);
      const yn = (b) => (b ? "Yes" : "No");
      const addr = [P.addr1, P.addr2, `${P.city}, ${P.state} ${P.zip}`].filter(Boolean).join(", ");
      return [r.unitId, r.memberId, P.first, P.last, (P.gender || "")[0] || "", api.mdy(P.dob), P.race, r.membershipType || "Family", r.status, api.mdy(r.createdAt), P.addr1, P.addr2, P.city, P.state, P.zip, "US", G.phone, P.phone, "", P.email, api.mdy(r.createdAt), d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), r.regType, "Young Born Leaders", p.site, p.name, p.category, api.mdy(p.start), api.mdy(p.end), p.name, `${p.name} ${r.session}`, api.mdy(p.start), api.mdy(p.end), "", "43100", "Membership Fees", G.first, G.last, G.email, G2.first, G2.last, G2.email, E.name, E.phone, yn(r.returning), `${P.first} ${P.last}`, P.phone || "No phone", api.mdy(P.dob), addr, P.race, P.gender, P.grade, P.school, r.health.allergies || "None", yn(r.transport), yn(r.optIn), G.email, G.phone, E.name, E.phone, r.heardFrom, r.needs.length ? r.needs.join(", ") : "No needs at this time", r.needsOther, "", yn(r.agreements.mediaConsent), yn(r.agreements.transportPermission), r.agreements.signedBy, r.agreements.signedAt ? new Date(r.agreements.signedAt).toLocaleString("en-US") : "", r.type === "adult" ? "Parent/Family" : r.type === "self" ? "Youth (self-registered)" : "Youth", (r.household || {}).size || "", (r.household || {}).children || "", api.guardianStatus(r)];
    },
    toCSV(rows) {
      const esc = (v) => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
      // Last column: answers to the program's own registration questions ("Question: answer; …")
      const qa = (r) => (r.answers || []).map((x) => `${x.q}: ${x.a}`).join("; ");
      return [[...api.CSV_HEADERS, "Program questions"], ...rows.map((r) => [...api.toCSVRow(r), qa(r)])].map((r) => r.map(esc).join(",")).join("\n");
    },
    download(name, text, type = "text/csv") {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type }));
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },

    // Helpers
    mdy(v) { if (!v) return ""; const [y, m, d] = v.slice(0, 10).split("-"); return `${+m}/${+d}/${y}`; },
    pretty(v) { if (!v) return ""; return new Date(v.length === 10 ? v + "T12:00" : v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); },
    age(dob) { if (!dob) return ""; const b = new Date(dob + "T12:00"), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; },
    esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); },
    formatPhone(v) { const d = v.replace(/\D/g, "").slice(0, 10); if (d.length < 4) return d; if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`; return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; },
    gradeNum(g) { if (!g) return null; if (/^k/i.test(g)) return 0; const m = String(g).match(/\d+/); return m ? +m[0] : null; },

    // Printable registration summary, laid out like the Registration Summary PDF
    summaryHTML(r) {
      const e = api.esc, p = api.program(r.programId) || { name: r.programId, site: "", start: "", end: "" };
      const P = r.participant, A = r.agreements;
      const qa = [
        ["Returning participant?", r.returning ? "Yes" : "No"], ["First & Last Name", `${P.first} ${P.last}`], ["Participant's Phone", P.phone || "No phone"],
        ["Participant's Birthdate", api.mdy(P.dob)], ["Address", [P.addr1, P.addr2, `${P.city}, ${P.state} ${P.zip}`].filter(Boolean).join(", ")], ["Race/Ethnicity", P.race],
        ["Gender", P.gender], ...(r.type === "adult" ? [["Registrant", "Parent / family member"], ["Household", `${(r.household || {}).size || "—"} people · ${(r.household || {}).children || 0} children`]] : [["Grade", P.grade], ["School", P.school]]),
        ["Food allergies / medical", r.health.allergies || "None"], ["Transportation needed", r.transport ? "Yes" : "No"], ["Opt-in to program info", r.optIn ? "Yes" : "No"],
        ["Parent/Guardian", `${r.guardian.first} ${r.guardian.last}`], ["Parent/Guardian Email", r.guardian.email], ["Parent/Guardian Phone", r.guardian.phone],
        ["Emergency Contact", `${r.emergency.name}${r.emergency.relationship ? " (" + r.emergency.relationship + ")" : ""}`], ["Emergency Contact Number", r.emergency.phone], ["How did you hear about us?", r.heardFrom], ...(r.answers || []).map((x) => [x.q, x.a]),
      ];
      const signed = A.signedAt ? new Date(A.signedAt).toLocaleString("en-US", { month: "2-digit", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
      const agreements = [["Participation Waiver & Release of Liability", "Liability Waiver", A.waiver], ["Code of Conduct", "Acknowledgement", A.conduct], ["Program Age Policy", "Policy", A.agePolicy], ...(A.guardian ? [["Parent/Guardian Signature (participant under 18)", A.guardian.status === "signed" ? "Signed" + (A.guardian.relationship ? " · " + A.guardian.relationship : "") : "PENDING", A.guardian.status === "signed"]] : [["Parent/Guardian Permission", "Permission", A.parentPermission]]), ["Medical Authorization", "Authorization", A.waiver], ["Transportation Permission", A.transportPermission ? "Granted" : "Declined", true], ["Media & Photography Release", A.mediaConsent ? "Granted" : "Declined", true]];
      const fileName = ["YBL Registration", `${P.first} ${P.last}`.trim(), String(p.name || "").replace(/:/g, "-"), r.memberId || r.id, String(r.createdAt || "").slice(0, 10)].filter(Boolean).join(" - ");
      return `<div class="summary-doc" data-file="${e(fileName)}">
        <div class="doc-head"><div><h3 style="margin:0">${e(P.first)} ${e(P.last)} (${api.mdy(P.dob)})</h3><div class="muted">Young Born Leaders · ${e(p.name)} · ${e(r.session)}</div><div class="muted" style="font-size:.8rem">Member ID ${e(r.memberId)} · Registered ${api.pretty(r.createdAt)} · ${e(r.regType)}</div></div><img src="assets/logo-ybl-sm.png" alt="YBL logo"></div>
        <h4>Questionnaire</h4>
        <div class="qa">${qa.map(([k, v]) => `<div><b>${e(k)}</b>${e(v) || "—"}</div>`).join("")}<div class="span-all" style="grid-column:1/-1"><b>Family needs</b>${e(r.needs.length ? r.needs.join(", ") : "No needs at this time")}${r.needsOther ? " — " + e(r.needsOther) : ""}</div></div>
        <h4>Agreements</h4>
        <table class="doc-table"><thead><tr><th>Date</th><th>Agreement</th><th>Type</th><th>Signature</th></tr></thead><tbody>
        ${agreements.map(([n, t, ok]) => `<tr><td>${signed}</td><td>${e(n)}</td><td>${e(t)}</td><td>${!ok ? "—" : n.startsWith("Parent/Guardian Signature") ? e(A.guardian.name || "") : e(A.signedBy || "")}</td></tr>`).join("")}
        </tbody></table>
        <div style="display:flex;gap:24px;flex-wrap:wrap">
        ${A.signature ? `<div style="margin-top:10px"><b style="font-size:.74rem;text-transform:uppercase;color:var(--muted)">${r.type === "self" ? "Participant signature" : "Signature on file"}</b><img src="${A.signature}" alt="signature" style="height:70px;border-bottom:1px solid var(--line)"></div>` : ""}
        ${A.guardian && A.guardian.signature ? `<div style="margin-top:10px"><b style="font-size:.74rem;text-transform:uppercase;color:var(--muted)">Parent/guardian signature</b><img src="${A.guardian.signature}" alt="parent signature" style="height:70px;border-bottom:1px solid var(--line)"></div>` : ""}
        </div>
        <h4>Summary of Charges</h4>
        <table class="doc-table"><tbody><tr><td>${api.mdy(p.start)}–${api.mdy(p.end)} ${e(p.name)} ${e(r.session)} at ${e(p.site)}</td><td style="text-align:right">$${(p.fee || 0).toFixed(2)}</td></tr><tr><th>Total due</th><th style="text-align:right">$${(p.fee || 0).toFixed(2)}</th></tr></tbody></table>
        <p class="muted" style="font-size:.75rem;margin-top:16px">Young Born Leaders is a fiscally sponsored project of New Sun Rising. Printed ${new Date().toLocaleDateString("en-US")}.</p>
      </div>`;
    },
  };

  load();
  window.YBL = api;

  // Tiny shared UI helpers
  window.toast = function (msg) {
    let t = document.querySelector(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2600);
  };
  // Printable documents: wrap in a frame whose header/footer rows repeat on every printed page, and name the PDF
  // from the document's data-file (or the given fileName) so "Save as PDF" suggests an accurate file name.
  const printFrame = (html, foot) => `<table class="print-frame"><thead><tr><td><div class="pf-top"></div></td></tr></thead><tfoot><tr><td><div class="pf-foot">${foot}</div></td></tr></tfoot><tbody><tr><td>${html}</td></tr></tbody></table>`;
  const safeName = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120);
  window.printDoc = function (fileName) {
    const old = document.title;
    if (fileName) document.title = safeName(fileName);
    const restore = () => { document.title = old; window.removeEventListener("afterprint", restore); };
    window.addEventListener("afterprint", restore);
    setTimeout(() => { window.print(); setTimeout(restore, 1500); }, 30);
  };
  window.openModal = function (title, html, { print = false, wide = false, fileName = "" } = {}) {
    const bg = document.createElement("div");
    bg.className = "modal-bg" + (print ? " print-area" : "");
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${api.esc(title)}" style="${wide ? "width:min(1000px,100%)" : ""}"><div class="modal-head"><h3>${api.esc(title)}</h3><div style="display:flex;gap:8px">${print ? '<button class="btn btn-sm" data-print>Print / Save PDF</button>' : ""}<button class="icon-btn" data-close aria-label="Close">×</button></div></div><div class="modal-body">${print ? printFrame(html, `Young Born Leaders · ybleaders.org · ${api.esc(title)}${/registration/i.test(title) ? " · Confidential" : ""}`) : html}</div></div>`;
    const close = () => { bg.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest("[data-close]")) close(); if (e.target.closest("[data-print]")) { const f = bg.querySelector("[data-file]"); window.printDoc(fileName || (f && f.dataset.file) || `YBL ${title} ${new Date().toISOString().slice(0, 10)}`); } });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(bg);
    return { el: bg, close };
  };
})();
