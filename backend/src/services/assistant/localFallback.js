// 100% Free, 100% Private, DB-Grounded Smart Community Platform Assistant.
// Runs directly against the platform's own read-only MySQL tools with zero
// external API dependency, zero cost ($0), and full Khmer + English support.
const { runTool } = require("./tools");

const TECH_KEYWORDS = [
  "react", "next", "nextjs", "vue", "angular", "javascript", "typescript", "html", "css", "tailwind",
  "node", "nodejs", "express", "python", "django", "flask", "java", "php", "laravel", "sql", "mysql",
  "postgres", "mongodb", "database", "docker", "devops", "aws", "cloud", "linux", "git", "github",
  "figma", "ui/ux", "ui", "ux", "design", "data", "analytics", "power bi", "excel", "ai", "machine learning",
  "cybersecurity", "security", "penetration", "owasp", "network", "frontend", "backend", "fullstack",
  "full-stack", "mobile", "flutter", "interview", "career", "marketing", "seo",
];

const hasKhmer = (text) => /[\u1780-\u17FF]/.test(String(text || ""));

const detectKhmer = (message, language) => {
  if (hasKhmer(message)) return true;
  if (language === "en") return false;
  // Pure ASCII English questions should be answered in English even when UI is km
  if (/^[a-z0-9\s.,?!'"()\-/:@#&+_*]+$/i.test(String(message || "").trim())) return false;
  return language !== "en";
};

const extractTechKeyword = (text) => {
  const lower = String(text || "").toLowerCase();
  for (const kw of TECH_KEYWORDS) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
    if (re.test(lower)) return kw;
  }
  return "";
};

const extractLevel = (text) => {
  const lower = String(text || "").toLowerCase();
  if (/(beginner|basic|start|newbie|ចាប់ផ្តើម|មូលដ្ឋាន|ដំបូង)/i.test(lower)) return "beginner";
  if (/(intermediate|មធ្យម)/i.test(lower)) return "intermediate";
  if (/(advanced|expert|senior|កម្រិតខ្ពស់)/i.test(lower)) return "advanced";
  return "any";
};

const parseToolJson = (result) => {
  if (!result || result.isError) return null;
  try {
    return JSON.parse(result.content);
  } catch {
    return null;
  }
};

const streamReplyText = async (emit, fullText, signal) => {
  const text = String(fullText || "").trim();
  if (!text) return;
  // Stream in small readable chunks for smooth typing UX without lag
  const tokens = text.split(/(\s+)/);
  let chunk = "";
  for (let i = 0; i < tokens.length; i += 1) {
    if (signal?.aborted) return;
    chunk += tokens[i];
    if (chunk.length >= 28 || i === tokens.length - 1) {
      emit({ type: "text", text: chunk });
      chunk = "";
    }
  }
};

const formatCourseLines = (courses, isKm) =>
  courses.slice(0, 5).map((c) => {
    const meta = [c.level, c.duration].filter(Boolean).join(" · ");
    return `- [${c.title}](${c.link})${meta ? ` (${meta})` : ""}${isKm ? " — ឯកសារ PDF ឥតគិតថ្លៃ" : " — Free lesson PDFs"}`;
  });

const formatMentorLines = (mentors, isKm) =>
  mentors.slice(0, 5).map((m) => {
    const roleInfo = [m.profession, m.company].filter(Boolean).join(" @ ");
    return `- [${m.name}](${m.link})${roleInfo ? ` — ${roleInfo}` : ""}${m.experienceYears ? (isKm ? ` (${m.experienceYears} ឆ្នាំ)` : ` (${m.experienceYears} yrs)`) : ""}`;
  });

const formatInternshipLines = (internships, isKm) =>
  internships.slice(0, 5).map((i) => {
    const place = i.remote ? (isKm ? "ធ្វើការពីចម្ងាយ (Remote)" : "Remote") : i.location || "";
    const meta = [i.company, place].filter(Boolean).join(" · ");
    return `- **${i.title}**${meta ? ` — ${meta}` : ""}`;
  });

const formatForumLines = (posts, isKm) =>
  posts.slice(0, 4).map((p) =>
    `- [${p.title}](${p.link}) (${p.answers} ${isKm ? "ចម្លើយ" : "answers"})`,
  );

// Gather compact, public-safe DB context for either Gemini grounding or Local response
const buildLocalResponse = async ({ message, user, language, emit }) => {
  const text = String(message || "").trim();
  const lower = text.toLowerCase();
  const isKm = detectKhmer(text, language);
  const tech = extractTechKeyword(text);
  const level = extractLevel(text);
  const signedIn = Boolean(user);

  // 1. Greeting / About website / Who built it / How to use
  if (/^(hi|hello|hey|soksabay|chomreab suor|សួស្តី|ជម្រាបសួរ|ជំរាបសួរ|អាឡូ)[!.\s?]*$/i.test(text) ||
      /(what is (this |the )?(website|site|platform|app|smart community)|about (this )?(website|site|smart community)|who (built|made|created)|how (to use|does (this |the )?(website|site) work)|តើ\s*(smart community|វេបសាយនេះ)\s*ជាអ្វី|វេបសាយនេះមានអ្វីខ្លះ|របៀបប្រើវេបសាយ|អ្នកណាបង្កើត)/i.test(lower)) {
    return isKm
      ? [
          `**Smart Community** ជាវេទិកាសិក្សាបច្ចេកវិទ្យា និងអភិវឌ្ឍអាជីព បង្កើតឡើងដោយក្រុមស្រាវជ្រាវ **សាកលវិទ្យាល័យមេគង្គកម្ពុជា (CMU)** សម្រាប់សិស្ស-និស្សិត និងយុវជនកម្ពុជា៖`,
          `- [វគ្គសិក្សា](/courses) — មេរៀនបច្ចេកវិទ្យាជាមួយឯកសារ **PDF ឥតគិតថ្លៃ**`,
          `- [ប្តូរជំនាញ (Skill Swap)](/skill-exchange) — រៀន និងបង្រៀនជំនាញគ្នា 1:1 ដោយឥតគិតថ្លៃ`,
          `- [អ្នកណែនាំ 1:1](/mentorship) — ពិគ្រោះយោបល់ជាមួយអ្នកជំនាញដែលបានផ្ទៀងផ្ទាត់`,
          `- [បង្កើត PDF CV ឥតគិតថ្លៃ](/cv-studio) និង [ឱកាសកម្មសិក្សា & ការងារ](/jobs)`,
          `ចាប់ផ្តើមភ្លាមដោយ [ចុះឈ្មោះឥតគិតថ្លៃ](/register) ឬសួរខ្ញុំអំពីមុខងារណាមួយដែលអ្នកចង់ដឹង!`,
        ].join("\n")
      : [
          `**Smart Community** is a tech learning and career platform built by **Cambodian Mekong University (CMU)** researchers for students and young professionals in Cambodia:`,
          `- [Courses](/courses) — Practical tech courses with **free lesson PDFs**`,
          `- [Skill Exchange](/skill-exchange) — Swap skills 1:1 with peers for free`,
          `- [1:1 Mentors](/mentorship) — Book sessions with verified industry mentors`,
          `- [Free PDF CV Studio](/cv-studio) and [Internships & Jobs](/jobs)`,
          `You can get started by [creating a free account](/register) or asking me about any topic!`,
        ].join("\n");
  }

  // 1b. Create Account / Register / Sign Up
  if (/(create\s*(an?\s*)?account|register|sign\s*up|signup|new\s*account|join\s*(now|free|site)|បង្កើតគណនី|ចុះឈ្មោះ|របៀបចុះឈ្មោះ|ចូលជាសមាជិក)/i.test(lower)) {
    return isKm
      ? [
          `ដើម្បី **បង្កើតគណនីឥតគិតថ្លៃ** លើ Smart Community សូមធ្វើតាម ៣ ជំហានងាយៗ៖`,
          `- ជំហាន ១៖ បើកទំព័រ [ចុះឈ្មោះ (/register)](/register)`,
          `- ជំហាន ២៖ ជ្រើសរើសតួនាទី (**សិស្ស/សមាជិក**, **អ្នកណែនាំ**, ឬ **អ្នកជ្រើសរើសបុគ្គលិក**) រួចបំពេញឈ្មោះ Email និងពាក្យសម្ងាត់`,
          `- ជំហាន ៣៖ ឬចុច **Continue with Google** ដើម្បីចូលប្រើភ្លាមៗក្នុង ១ ចុច!`,
          `បើអ្នកមានគណនីរួចហើយ សូមចូលតាម [ទំព័រចូលគណនី](/login)។`,
        ].join("\n")
      : [
          `You can **create a free account** in 3 quick steps:`,
          `- Step 1: Open the [Register page](/register)`,
          `- Step 2: Choose your role (**Student / Member**, **Mentor**, or **Recruiter**) and enter your name, email, and password`,
          `- Step 3: Or click **Continue with Google** for instant 1-click signup`,
          `Already have an account? Go directly to [Sign In](/login).`,
        ].join("\n");
  }

  // 1c. Login / Sign In / Forgot or Reset Password
  if (/(log\s*in|sign\s*in|signin|forgot\s*password|reset\s*password|can'?t\s*log\s*in|ចូលគណនី|ភ្លេចពាក្យសម្ងាត់|ប្តូរពាក្យសម្ងាត់)/i.test(lower)) {
    return isKm
      ? [
          `ដើម្បីចូលគណនី ឬស្តារពាក្យសម្ងាត់៖`,
          `- ចូលប្រើដោយ Email, Google ឬ Passkey នៅ [ទំព័រចូលគណនី](/login)`,
          `- បើភ្លេចពាក្យសម្ងាត់ សូមស្នើសុំកំណត់ឡើងវិញនៅ [ភ្លេចពាក្យសម្ងាត់](/forgot-password)`,
          `- មិនទាន់មានគណនីទេ? [ចុះឈ្មោះឥតគិតថ្លៃនៅទីនេះ](/register)`,
        ].join("\n")
      : [
          `To sign in or recover your password:`,
          `- Sign in with email, Google, or a Passkey on the [Sign In page](/login)`,
          `- Forgot your password? Reset it anytime at [Forgot Password](/forgot-password)`,
          `- New here? [Create a free account](/register)`,
        ].join("\n");
  }

  // 1d. Become a Mentor / Recruiter / Post a Job
  if (/(become\s*a?\s*mentor|apply\s*(to\s*be\s*)?mentor|post\s*(a\s*)?(job|internship)|recruiter|ធ្វើអ្នកណែនាំ|ស្នើធ្វើ\s*mentor|បង្ហោះការងារ|ក្រុមហ៊ុន)/i.test(lower)) {
    return isKm
      ? [
          `- **ចង់ក្លាយជាអ្នកណែនាំ 1:1:** ចុះឈ្មោះជ្រើសរើសតួនាទី **Mentor** នៅ [ទំព័រចុះឈ្មោះ](/register) ហើយក្រុមការងារ Admin នឹងពិនិត្យផ្ទៀងផ្ទាត់ជូន។`,
          `- **សម្រាប់ក្រុមហ៊ុន / Recruiter:** ចុះឈ្មោះជា **Recruiter** នៅ [ទំព័រចុះឈ្មោះ](/register) រួចអាចបង្ហោះឱកាសកម្មសិក្សា និងគ្រប់គ្រងបេក្ខជននៅ [ការងារ](/jobs)។`,
        ].join("\n")
      : [
          `- **Become a Mentor:** Select the **Mentor** role on [Register](/register) and submit your background for quick Admin verification.`,
          `- **Recruiters & Companies:** Sign up as a **Recruiter** on [Register](/register) to post internships and manage applicants on [Jobs](/jobs).`,
        ].join("\n");
  }

  // 1e. Certificates
  if (/(certificate|វិញ្ញាបនបត្រ|សញ្ញាបត្រ)/i.test(lower)) {
    return isKm
      ? `ពេលអ្នកសិក្សា និងបញ្ចប់មេរៀននៅក្នុង [វគ្គសិក្សា](/courses) អ្នកអាចពិនិត្យ និងទាញយកវិញ្ញាបនបត្របញ្ជាក់ការសិក្សារបស់អ្នកនៅក្នុង [ផ្ទាំងគ្រប់គ្រង (/dashboard)](/dashboard)។`
      : `After completing lessons in any course from [Courses](/courses), you can view and download your completion certificate from your [Dashboard](/dashboard).`;
  }

  // 1f. Messages / Contact / Support
  if (/(contact|support|chat\s*with|message|ទាក់ទង|ផ្ញើសារ|ជំនួយ)/i.test(lower) && !/(telegram|bot)/i.test(lower)) {
    return isKm
      ? [
          `អ្នកអាចទាក់ទង និងផ្ញើសារតាមរយៈ៖`,
          `- [ប្រអប់សារ (/messages)](/messages) — ឆាតផ្ទាល់ជាមួយដៃគូ Skill Swap ឬអ្នកណែនាំ`,
          `- [វេទិកាសហគមន៍ (/forum)](/forum) — សួរសំណួរបច្ចេកវិទ្យា និងទទួលចម្លើយពីសហគមន៍`,
          `- [Telegram Bot (@smartcommunitykh_bot)](https://t.me/smartcommunitykh_bot) — មើលមេរៀន និងទទួលដំណឹងភ្លាមៗ`,
        ].join("\n")
      : [
          `Here is how you can message peers or get help:`,
          `- [Messages](/messages) — Chat directly with Skill Swap partners and mentors`,
          `- [Community Forum](/forum) — Ask technical or career questions`,
          `- [Telegram Bot (@smartcommunitykh_bot)](https://t.me/smartcommunitykh_bot) — Quick course info and notifications`,
        ].join("\n");
  }

  // 2. Signed-in user's own progress
  if (/(my progress|my course|enrolled|វឌ្ឍនភាព|មេរៀនរបស់ខ្ញុំ|កំពុងរៀនអ្វី|ដល់ណាហើយ)/i.test(lower)) {
    emit?.({ type: "tool", name: "get_my_progress" });
    const data = parseToolJson(await runTool("get_my_progress", {}, { user }));
    if (!data?.signedIn) {
      return isKm
        ? `ដើម្បីពិនិត្យវឌ្ឍនភាពសិក្សា និងការប្តូរជំនាញរបស់អ្នក សូម [ចូលគណនី](/login) ឬ [ចុះឈ្មោះឥតគិតថ្លៃ](/register) ជាមុនសិន។`
        : `Please [sign in](/login) or [create a free account](/register) first so I can check your personal learning progress.`;
    }
    const lines = [
      isKm
        ? `នេះជាវឌ្ឍនភាពបច្ចុប្បន្នរបស់ **${data.name || "អ្នក"}**៖`
        : `Here is your current progress, **${data.name || "member"}**:`,
    ];
    if (data.enrolledCourses?.length) {
      lines.push(
        ...data.enrolledCourses.map((c) => `- [${c.title}](${c.link}) — **${c.progressPercent || 0}%**`),
      );
    } else {
      lines.push(
        isKm
          ? `- មិនទាន់មានវគ្គសិក្សាចុះឈ្មោះនៅឡើយ — ចូលមើលនៅ [បណ្ណាល័យវគ្គសិក្សា](/courses)`
          : `- No enrolled courses yet — browse [Courses](/courses)`,
      );
    }
    if (data.skillExchanges?.length) {
      lines.push(
        isKm
          ? `- **ប្តូរជំនាញ (Skill Swap):** មាន ${data.skillExchanges.length} សំណើ — មើលនៅ [Skill Exchange](/skill-exchange)`
          : `- **Skill Exchange:** ${data.skillExchanges.length} active/recent exchange(s) — view in [Skill Exchange](/skill-exchange)`,
      );
    }
    if (data.currentRoadmap) {
      lines.push(
        isKm
          ? `- **ផែនទីអាជីពបច្ចុប្បន្ន:** ${data.currentRoadmap} ([បើកផែនទីអាជីព](/career))`
          : `- **Active Career Roadmap:** ${data.currentRoadmap} ([Career Roadmaps](/career))`,
      );
    }
    return lines.join("\n");
  }

  // 3. Pricing / PDF / Bakong KHQR policy (strictly respects Guest privacy rule!)
  if (/(price|cost|pay|payment|bakong|khqr|free|pdf|តម្លៃ|បង់ប្រាក់|បាគង|ឥតគិតថ្លៃ|គិតលុយ|ហ្វ្រី)/i.test(lower) && !/(cv|resume|ប្រវត្តិរូប)/i.test(lower)) {
    if (!signedIn) {
      return isKm
        ? [
            `នៅលើ **Smart Community** មុខងារសំខាន់ៗជាច្រើនប្រើដោយ **ឥតគិតថ្លៃ ១០០%**៖`,
            `- ឯកសារមេរៀន **PDF ឥតគិតថ្លៃ** សម្រាប់សមាជិកគ្រប់គ្នា`,
            `- [ប្តូរជំនាញ (Skill Swap)](/skill-exchange), [វេទិកាសហគមន៍](/forum) និង [បង្កើត PDF CV](/cv-studio) ឥតគិតថ្លៃ`,
            `សម្រាប់ព័ត៌មានលម្អិតអំពីការបើកវីដេអូមេរៀនពេញលេញ សូម [ចុះឈ្មោះឥតគិតថ្លៃ](/register) ឬ [ចូលគណនី](/login) ដើម្បីចូលមើលខាងក្នុងវគ្គសិក្សា។`,
          ].join("\n")
        : [
            `On **Smart Community**, core learning tools are **100% free**:`,
            `- **Free lesson PDFs** across our [Course Library](/courses)`,
            `- Free [Skill Exchange](/skill-exchange), [Community Forum](/forum), and [PDF CV Studio](/cv-studio)`,
            `Please [sign in](/login) or [create a free account](/register) to view full video course access details inside each course.`,
          ].join("\n");
    }
    return isKm
      ? [
          `សម្រាប់សមាជិកដែលបានចូលគណនី៖`,
          `- ឯកសារមេរៀន **PDF ឥតគិតថ្លៃ** នៅគ្រប់វគ្គសិក្សាទាំងអស់ក្នុង [វគ្គសិក្សា](/courses)`,
          `- វីដេអូមេរៀនពេញលេញអាចដោះសោបានតាម **Bakong KHQR** ផ្ទាល់នៅខាងក្នុងទំព័រវគ្គសិក្សានីមួយៗ`,
          `- [ប្តូរជំនាញ](/skill-exchange), [PDF CV Studio](/cv-studio) និង [សហគមន៍](/forum) ឥតគិតថ្លៃទាំងអស់។`,
        ].join("\n")
      : [
          `As a signed-in member:`,
          `- All **lesson PDFs are free** across the [Course Library](/courses)`,
          `- Full video access can be unlocked via **Bakong KHQR** directly on any course page`,
          `- [Skill Exchange](/skill-exchange), [PDF CV Studio](/cv-studio), and [Community Forum](/forum) are completely free.`,
        ].join("\n");
  }

  // 4. Skill Exchange / Skill Swap
  if (/(skill\s*(exchange|swap)|peer|ប្តូរជំនាញ|ដោះដូរជំនាញ|ផ្លាស់ប្តូរជំនាញ)/i.test(lower)) {
    return isKm
      ? [
          `**ប្តូរជំនាញ (Peer Skill Swap)** ជាមុខងាររៀន និងបង្រៀនគ្នា 1:1 ដោយឥតគិតថ្លៃ៖`,
          `- ជំហាន ១៖ ស្វែងរកដៃគូដែលចេះជំនាញអ្នកចង់រៀន ឬបង្ហោះជំនាញរបស់អ្នក`,
          `- ជំហាន ២៖ ផ្ញើសំណើប្តូរជំនាញគ្នាដោយឥតគិតថ្លៃ`,
          `- ជំហាន ៣៖ ណាត់ម៉ោងរៀន 1:1 និងតាមដានវឌ្ឍនភាពជាមួយគ្នា`,
          `ចាប់ផ្តើមភ្លាមនៅ [មជ្ឈមណ្ឌលប្តូរជំនាញ](/skill-exchange)។`,
        ].join("\n")
      : [
          `**Skill Exchange** lets you trade skills 1:1 with peers completely free:`,
          `- Step 1: Browse partners or post the skill you can teach and what you want to learn`,
          `- Step 2: Send a free swap request to a matching partner`,
          `- Step 3: Schedule your 1:1 study session and track progress together`,
          `Get started on [Skill Exchange](/skill-exchange).`,
        ].join("\n");
  }

  // 5. Free PDF CV Studio
  if (/(cv|resume|ប្រវត្តិរូប|ats)/i.test(lower)) {
    return isKm
      ? [
          `អ្នកអាចបង្កើត **PDF CV ស្តង់ដារ ATS ឥតគិតថ្លៃ ១០០%** នៅក្នុង [CV Studio](/cv-studio)៖`,
          `- ជ្រើសរើសទម្រង់ CV ស្អាតៗ ៤ ម៉ូដ ងាយអានសម្រាប់ក្រុមហ៊ុនបច្ចេកវិទ្យា`,
          `- បំពេញព័ត៌មានសិក្សា ជំនាញ និងគម្រោង រួចទាញយកជា **PDF A4 ភ្លាមៗ**`,
          `បន្ទាប់ពីបង្កើត CV រួច អ្នកអាចដាក់ពាក្យផ្ទាល់នៅ [ឱកាសកម្មសិក្សា & ការងារ](/jobs)។`,
        ].join("\n")
      : [
          `You can build an **ATS-friendly PDF CV for free** in our [CV Studio](/cv-studio):`,
          `- Choose from 4 clean modern templates tailored for tech roles`,
          `- Add your skills, projects, and education, then export an instant **A4 PDF**`,
          `Once ready, apply directly on [Internships & Jobs](/jobs).`,
        ].join("\n");
  }

  // 6. Telegram Bot / Notifications / Security (2FA / Passkey)
  if (/(telegram|bot|2fa|passkey|security|alert|សុវត្ថិភាព|ដំណឹង)/i.test(lower)) {
    return isKm
      ? [
          `អ្នកអាចភ្ជាប់ **Telegram Bot (@smartcommunitykh_bot)** និងបើកសុវត្ថិភាពគណនីនៅក្នុង [ការកំណត់ (/settings)](/settings)៖`,
          `- ចុច **ភ្ជាប់ Telegram (1-Click)** ដើម្បីទទួលដំណឹង Skill Swap, អ្នកណែនាំ 1:1, ការបង់ប្រាក់ និងកម្មសិក្សា`,
          `- បើក **2FA** ឬ **Passkey (ម្រាមដៃ/មុខ)** ដើម្បីការពារគណនីឱ្យកាន់តែមានសុវត្ថិភាព`,
          `- បើក Telegram Bot ផ្ទាល់៖ [Smart Community Bot](https://t.me/smartcommunitykh_bot)`,
        ].join("\n")
      : [
          `You can connect **@smartcommunitykh_bot** and manage account security in [Settings](/settings):`,
          `- Click **Connect Telegram (1-Click)** for instant Skill Swap, mentor, payment, and job alerts`,
          `- Enable **2FA** or **Passkey** sign-in for stronger account protection`,
          `- Open the bot directly: [Smart Community Bot](https://t.me/smartcommunitykh_bot)`,
        ].join("\n");
  }

  // 7. Live Sessions / Calendar
  if (/(live\s*class|session|calendar|schedule|ថ្នាក់ផ្ទាល់|វគ្គផ្សាយផ្ទាល់|កាលវិភាគ)/i.test(lower)) {
    return isKm
      ? `អ្នកអាចចូលរួមថ្នាក់សិក្សាផ្ទាល់នៅ [ថ្នាក់រៀនផ្ទាល់](/sessions) និងពិនិត្យម៉ោងណាត់រៀន ឬណាត់ជួបអ្នកណែនាំនៅ [កាលវិភាគ](/calendar)។`
      : `Join upcoming live workshops on [Live Sessions](/sessions) and manage your study or mentorship schedule in [Calendar](/calendar).`;
  }

  // 8. Career Roadmap / "What should I learn to become ...?"
  if (/(roadmap|career\s*path|become|should i learn|ផែនទីអាជីព|អាជីព|ក្លាយជា|គួររៀនអ្វី|ចាប់ផ្តើមពីណា)/i.test(lower)) {
    emit?.({ type: "tool", name: "list_career_paths" });
    const [pathsData, courseData] = await Promise.all([
      runTool("list_career_paths", {}, { user }).then(parseToolJson),
      (async () => {
        emit?.({ type: "tool", name: "search_courses" });
        const q = tech || (/frontend/i.test(lower) ? "react" : /backend/i.test(lower) ? "node" : /data/i.test(lower) ? "python" : "");
        return parseToolJson(await runTool("search_courses", { query: q, level }, { user }));
      })(),
    ]);
    const lines = [
      isKm
        ? `ដើម្បីចាប់ផ្តើមផ្លូវអាជីពបច្ចេកវិទ្យាឱ្យមានប្រសិទ្ធភាព អ្នកអាចដើរតាមផែនទីសិក្សា និងវគ្គសិក្សាខាងក្រោម៖`
        : `Here is a structured roadmap and matching courses to help you get started:`,
    ];
    if (pathsData?.careerPaths?.length) {
      const matched = pathsData.careerPaths.filter((p) => {
        const hay = `${p.title} ${p.targetRole} ${p.skills}`.toLowerCase();
        return (tech && hay.includes(tech)) ||
          (/frontend/i.test(lower) && hay.includes("frontend")) ||
          (/backend/i.test(lower) && hay.includes("backend")) ||
          (/data/i.test(lower) && hay.includes("data")) ||
          (/(ui|ux|design)/i.test(lower) && /(design|ui|ux)/i.test(hay)) ||
          (/security|cyber/i.test(lower) && /security|cyber/i.test(hay));
      });
      const shownPaths = matched.length ? matched.slice(0, 3) : pathsData.careerPaths.slice(0, 4);
      lines.push(
        ...shownPaths.map((p) =>
          `- **${p.title}** (${p.level}${p.weeks ? `, ${p.weeks} ${isKm ? "សប្តាហ៍" : "weeks"}` : ""}) — [${isKm ? "មើលផែនទីអាជីព" : "View Roadmap"}](/career)`,
        ),
      );
    }
    if (courseData?.courses?.length) {
      lines.push(isKm ? `\n**វគ្គសិក្សាណែនាំ៖**` : `\n**Recommended courses:**`);
      lines.push(...formatCourseLines(courseData.courses.slice(0, 3), isKm));
    }
    lines.push(
      isKm
        ? `បើកមើលផែនទីទាំងអស់នៅ [ផែនទីអាជីព](/career) ឬបង្កើត CV នៅ [CV Studio](/cv-studio)។`
        : `Explore all tracks on [Career Roadmaps](/career) or build your CV in [CV Studio](/cv-studio).`,
    );
    return lines.join("\n");
  }

  // 9. Mentors 1:1
  if (/(mentor|coach|អ្នកណែនាំ|គ្រូ|ណែនាំ|1:1|cmu|research team|ក្រុមស្រាវជ្រាវ)/i.test(lower)) {
    emit?.({ type: "tool", name: "search_mentors" });
    const data = parseToolJson(await runTool("search_mentors", { skill: tech }, { user }));
    if (data?.mentors?.length) {
      return [
        isKm
          ? `នេះជា **អ្នកណែនាំ 1:1 ដែលបានផ្ទៀងផ្ទាត់** លើ Smart Community៖`
          : `Here are verified **1:1 Mentors** on Smart Community:`,
        ...formatMentorLines(data.mentors, isKm),
        isKm
          ? `មើលបញ្ជីអ្នកណែនាំទាំងអស់ និងកក់ម៉ោងជួបនៅ [អ្នកណែនាំ 1:1](/mentorship)។`
          : `Browse all mentors and book a session on [Mentorship](/mentorship).`,
      ].join("\n");
    }
    return isKm
      ? `អ្នកអាចស្វែងរក និងកក់ម៉ោងពិគ្រោះជាមួយអ្នកណែនាំ 1:1 នៅ [ទំព័រអ្នកណែនាំ](/mentorship)។`
      : `Explore verified 1:1 mentors and book a session on [Mentorship](/mentorship).`;
  }

  // 10. Internships & Jobs
  if (/(job|intern|internship|hire|hiring|work|ការងារ|កម្មសិក្សា|ហាត់ការ|ដាក់ពាក្យ|remote)/i.test(lower)) {
    emit?.({ type: "tool", name: "search_internships" });
    const remoteOnly = /\bremote\b|ពីចម្ងាយ/i.test(lower);
    const data = parseToolJson(
      await runTool("search_internships", { query: tech, remote_only: remoteOnly }, { user }),
    );
    if (data?.internships?.length) {
      return [
        isKm
          ? `នេះជា **ឱកាសកម្មសិក្សា និងការងារដែលកំពុងបើកទទួល**៖`
          : `Here are open **internships and jobs** right now:`,
        ...formatInternshipLines(data.internships, isKm),
        isKm
          ? `មើលលម្អិត និងដាក់ពាក្យនៅ [ឱកាសការងារ](/jobs) (កុំភ្លេចបង្កើត PDF CV ឥតគិតថ្លៃនៅ [CV Studio](/cv-studio))។`
          : `Apply directly on [Internships & Jobs](/jobs) (and create a free PDF CV in [CV Studio](/cv-studio)).`,
      ].join("\n");
    }
    return isKm
      ? `បច្ចុប្បន្នមិនទាន់មានតំណែងត្រូវនឹងពាក្យគន្លឹះនេះទេ — សូមពិនិត្យឱកាសទាំងអស់នៅ [ការងារ & កម្មសិក្សា](/jobs)។`
      : `No open positions matched that exact filter — view all openings on [Internships & Jobs](/jobs).`;
  }

  // 11. Community Forum / Q&A
  if (/(forum|community|question|discuss|post|សហគមន៍|វេទិកា|ពិភាក្សា|សួរសំណួរ)/i.test(lower)) {
    emit?.({ type: "tool", name: "search_forum" });
    const data = parseToolJson(await runTool("search_forum", { query: tech }, { user }));
    if (data?.posts?.length) {
      return [
        isKm
          ? `នេះជា **ប្រធានបទពិភាក្សាថ្មីៗក្នុងសហគមន៍**៖`
          : `Here are recent **community forum** discussions:`,
        ...formatForumLines(data.posts, isKm),
        isKm
          ? `ចូលរួមសួរ-ឆ្លើយ ឬចែករំលែកគម្រោងរបស់អ្នកនៅ [វេទិកាសហគមន៍](/forum)។`
          : `Join the conversation or ask a coding question in the [Community Forum](/forum).`,
      ].join("\n");
    }
    return isKm
      ? `ចូលរួមសួរសំណួរ និងចែករំលែកចំណេះដឹងបច្ចេកវិទ្យានៅ [វេទិកាសហគមន៍](/forum)។`
      : `Ask questions and share tech tips in the [Community Forum](/forum).`;
  }

  // 12. Courses & specific tech topics (e.g. "React", "Python", "Figma", "វគ្គសិក្សា")
  if (tech || /(course|class|lesson|study|learn|tutorial|វគ្គសិក្សា|មេរៀន|ថ្នាក់រៀន|រៀន)/i.test(lower)) {
    emit?.({ type: "tool", name: "search_courses" });
    let data = parseToolJson(await runTool("search_courses", { query: tech, level }, { user }));
    if (!data?.courses?.length && (tech || level !== "any")) {
      data = parseToolJson(await runTool("search_courses", { query: tech, level: "any" }, { user }));
    }
    if (!data?.courses?.length && tech) {
      data = parseToolJson(await runTool("search_courses", { query: "", level: "any" }, { user }));
      if (data?.courses?.length) {
        return [
          isKm
            ? `មិនទាន់មានវគ្គសិក្សាចំពាក្យ **${tech}** ទេ ប៉ុន្តែនេះជាវគ្គសិក្សាពេញនិយមដែលអ្នកអាចសិក្សាបាន៖`
            : `We don't have a course matching **${tech}** yet, but here are popular courses you can start right away:`,
          ...formatCourseLines(data.courses, isKm),
          isKm
            ? `មើលបណ្ណាល័យទាំងមូលនៅ [វគ្គសិក្សា](/courses) ឬស្វែងរកដៃគូរៀននៅ [ប្តូរជំនាញ](/skill-exchange)។`
            : `Browse the full library on [Courses](/courses) or find a study partner on [Skill Exchange](/skill-exchange).`,
        ].join("\n");
      }
    }
    if (data?.courses?.length) {
      return [
        isKm
          ? `នេះជា **វគ្គសិក្សាដែលត្រូវនឹងសំណួររបស់អ្នក**៖`
          : `Here are **courses matching your question**:`,
        ...formatCourseLines(data.courses, isKm),
        isKm
          ? `ចូលមើលវគ្គសិក្សាទាំងអស់នៅ [បណ្ណាល័យវគ្គសិក្សា](/courses)។`
          : `Explore all courses in our [Course Library](/courses).`,
      ].join("\n");
    }
  }

  // 13. Smart General Search Fallback across DB tables for any custom keyword
  const cleanedTerm = text.replace(/[?!.,]/g, "").trim().slice(0, 60);
  if (cleanedTerm.length >= 2) {
    emit?.({ type: "tool", name: "search_courses" });
    const [cRes, jRes, fRes] = await Promise.all([
      runTool("search_courses", { query: cleanedTerm, level: "any" }, { user }).then(parseToolJson),
      runTool("search_internships", { query: cleanedTerm, remote_only: false }, { user }).then(parseToolJson),
      runTool("search_forum", { query: cleanedTerm }, { user }).then(parseToolJson),
    ]);
    const hits = [];
    if (cRes?.courses?.length) {
      hits.push(isKm ? `**វគ្គសិក្សាពាក់ព័ន្ធ៖**` : `**Related courses:**`, ...formatCourseLines(cRes.courses.slice(0, 3), isKm));
    }
    if (jRes?.internships?.length) {
      hits.push(isKm ? `**ឱកាសកម្មសិក្សាពាក់ព័ន្ធ៖**` : `**Related internships:**`, ...formatInternshipLines(jRes.internships.slice(0, 2), isKm));
    }
    if (fRes?.posts?.length) {
      hits.push(isKm ? `**ការពិភាក្សាក្នុងសហគមន៍៖**` : `**Community discussions:**`, ...formatForumLines(fRes.posts.slice(0, 2), isKm));
    }
    if (hits.length) return hits.join("\n");
  }

  // Friendly concise catch-all guide
  return isKm
    ? [
        `ខ្ញុំអាចជួយស្វែងរកព័ត៌មានជាក់ស្តែងលើ **Smart Community** បានដូចខាងក្រោម៖`,
        `- ស្វែងរក [វគ្គសិក្សា](/courses) (ឧ. "មានវគ្គ Python ឬ React ទេ?")`,
        `- រៀបចំ [ផែនទីអាជីព](/career) និង [បង្កើត PDF CV ឥតគិតថ្លៃ](/cv-studio)`,
        `- ស្វែងរក [អ្នកណែនាំ 1:1](/mentorship), [ប្តូរជំនាញ](/skill-exchange), [កម្មសិក្សា](/jobs) ឬ [ចុះឈ្មោះគណនី](/register)`,
        `សូមសាកសួរជាពាក្យគន្លឹះខ្លីៗ (ឧ. React, Python, Create account, Mentor, CV ឬ កម្មសិក្សា)។`,
      ].join("\n")
    : [
        `I can look up live information across **Smart Community** for you:`,
        `- Find [Courses](/courses) (e.g. "Show beginner Python or React courses")`,
        `- Plan [Career Roadmaps](/career) and build a [Free PDF CV](/cv-studio)`,
        `- Explore [1:1 Mentors](/mentorship), [Skill Exchange](/skill-exchange), [Jobs](/jobs), or [Create an Account](/register)`,
        `Try asking things like "How to create account", "React courses", "Mentors", or "Internships".`,
      ].join("\n");
};

const runLocalAssistantTurn = async ({ message, user, language, emit, signal }) => {
  const reply = await buildLocalResponse({ message, user, language, emit });
  await streamReplyText(emit, reply, signal);
  emit({ type: "done" });
};

module.exports = {
  buildLocalResponse,
  runLocalAssistantTurn,
  streamReplyText,
  detectKhmer,
  extractTechKeyword,
  extractLevel,
};
