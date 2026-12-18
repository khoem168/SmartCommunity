const db = require("../config/db");
const telegram = require("../services/telegramService");
const security = require("../services/securityAlertService");
const { invalidateUserCache } = require("../middleware/auth");

const PUBLIC_BOT_COMMANDS = [
  { command: "start", description: "បើកផ្ទាំង Smart Community" },
  { command: "courses", description: "វគ្គសិក្សា និងឯកសារ PDF ឥតគិតថ្លៃ" },
  { command: "jobs", description: "ឱកាសកម្មសិក្សា និងការងារថ្មីៗ" },
  { command: "connect", description: "ភ្ជាប់គណនីវេបសាយទទួលដំណឹង" },
  { command: "help", description: "ជំនួយ និងសំណួរញឹកញាប់" },
];

const ADMIN_BOT_COMMANDS = [
  { command: "start", description: "ផ្ទាំងគ្រប់គ្រង Super Admin" },
  { command: "status", description: "ស្ថានភាពប្រព័ន្ធ និងសុវត្ថិភាព" },
  { command: "alerts", description: "ប្រវត្តិសុវត្ថិភាពចុងក្រោយ" },
  { command: "settings", description: "បើក/បិទការជូនដំណឹង" },
  { command: "blocked", description: "បញ្ជី IP បានប្លុក" },
  { command: "blockip", description: "ប្លុក IP (/blockip 1.2.3.4)" },
  { command: "unblockip", description: "ដោះប្លុក IP (/unblockip 1.2.3.4)" },
  { command: "lockdown", description: "បើក/បិទ Lockdown (on/off)" },
  { command: "users", description: "សមាជិកចុះឈ្មោះថ្មីៗ" },
  { command: "find", description: "ស្វែងរកសមាជិក (/find email)" },
  { command: "pending", description: "សំណើ Mentor & ក្រុមហ៊ុនរង់ចាំ" },
  { command: "help", description: "បញ្ជីពាក្យបញ្ជា Admin" },
];

// Backward-compatible alias for setup scripts
const BOT_COMMANDS = PUBLIC_BOT_COMMANDS;

const ADMIN_ONLY_COMMANDS = new Set([
  "/status",
  "/alerts",
  "/settings",
  "/blocked",
  "/blockip",
  "/unblockip",
  "/lockdown",
  "/users",
  "/find",
  "/ban",
  "/unban",
  "/pending",
  "/admin",
]);

const appUrl = (pathSuffix = "") => {
  const base = telegram.getPublicAppUrl();
  if (!pathSuffix) return base;
  return `${base}${pathSuffix.startsWith("/") ? pathSuffix : `/${pathSuffix}`}`;
};

// ============================================================================
// PUBLIC / MEMBER UI BUILDERS (Clean, Minimalist, Zero Clutter)
// ============================================================================

const buildPublicHomePayload = async (chatId, isAdmin = false) => {
  const link = await security.getUserLinkByChatId(chatId).catch(() => null);
  const lines = [
    `<b>Smart Community</b>`,
    `រៀនជំនាញបច្ចេកវិទ្យា · ប្តូរជំនាញ · អភិវឌ្ឍអាជីព`,
  ];
  if (link) {
    const notifState = Number(link.notifications_enabled) ? "បើក" : "បិទ";
    lines.push(
      ``,
      `🟢 <b>បានភ្ជាប់គណនី:</b> ${telegram.escapeHtml(link.full_name || link.email)}`,
      `• ការជូនដំណឹង Telegram: ${notifState}`,
    );
  } else {
    lines.push(``, `ជ្រើសរើសមុខងារដែលអ្នកចង់ប្រើខាងក្រោម៖`);
  }

  const keyboard = [
    [
      { text: "វគ្គសិក្សា", callback_data: "pub:courses" },
      { text: "ប្តូរជំនាញ", callback_data: "pub:skillswap" },
    ],
    [
      { text: "អ្នកណែនាំ 1:1", callback_data: "pub:mentors" },
      { text: "ការងារ & CV", callback_data: "pub:jobs" },
    ],
    [
      { text: link ? "គណនីរបស់ខ្ញុំ" : "ភ្ជាប់គណនី", callback_data: "pub:account" },
      { text: "ជំនួយ", callback_data: "pub:help" },
    ],
  ];
  if (isAdmin) {
    keyboard.push([{ text: "← ត្រឡប់ទៅផ្ទាំង Admin", callback_data: "cmd:menu" }]);
  }

  return { text: lines.join("\n"), reply_markup: { inline_keyboard: keyboard } };
};

const buildPublicCoursesPayload = async () => {
  const [rows] = await db
    .query(
      `SELECT slug, title, category, duration_text
       FROM courses
       WHERE is_published = 1
       ORDER BY sort_order ASC, id DESC
       LIMIT 5`,
    )
    .catch(() => [[]]);

  const lines = [
    `<b>វគ្គសិក្សាពេញនិយម</b>`,
    `ឯកសារមេរៀន PDF ឥតគិតថ្លៃសម្រាប់សមាជិកគ្រប់គ្នា`,
    ``,
  ];

  if (rows.length) {
    rows.forEach((course, idx) => {
      const meta = [course.category, course.duration_text].filter(Boolean).join(" · ");
      lines.push(`${idx + 1}. <b>${telegram.escapeHtml(course.title)}</b>`);
      if (meta) lines.push(`   ${telegram.escapeHtml(meta)} · PDF ឥតគិតថ្លៃ`);
    });
  } else {
    lines.push(`ចូលមើលបណ្ណាល័យវគ្គសិក្សាបច្ចេកវិទ្យាទាំងអស់នៅលើវេបសាយ។`);
  }

  return {
    text: lines.join("\n"),
    reply_markup: {
      inline_keyboard: [
        [{ text: "បើកមើលវគ្គសិក្សាទាំងអស់", url: appUrl("/courses") }],
        [{ text: "← ត្រឡប់ក្រោយ", callback_data: "pub:home" }],
      ],
    },
  };
};

const buildPublicSkillSwapPayload = () => ({
  text: [
    `<b>ប្តូរជំនាញ (Peer Skill Swap)</b>`,
    ``,
    `• ចែករំលែកជំនាញដែលអ្នកចេះ ដើម្បីរៀនជំនាញថ្មីពីដៃគូ 1:1`,
    `• ឥតគិតថ្លៃ ១០០% សម្រាប់សិស្ស-និស្សិត និងសមាជិកសហគមន៍`,
    `• អាចណាត់ម៉ោងរៀនផ្ទាល់ និងទទួលដំណឹងតាម Telegram`,
  ].join("\n"),
  reply_markup: {
    inline_keyboard: [
      [{ text: "បើកមជ្ឈមណ្ឌលប្តូរជំនាញ", url: appUrl("/skill-exchange") }],
      [{ text: "← ត្រឡប់ក្រោយ", callback_data: "pub:home" }],
    ],
  },
});

const buildPublicMentorsPayload = () => ({
  text: [
    `<b>អ្នកណែនាំ 1:1 (Verified Mentors)</b>`,
    ``,
    `• ពិគ្រោះយោបល់ផ្លូវអាជីព ត្រួតពិនិត្យកូដ និងត្រៀមសម្ភាសន៍`,
    `• ណែនាំផ្ទាល់ជាមួយអ្នកជំនាញ និងក្រុមស្រាវជ្រាវ CMU`,
    `• កក់ម៉ោងតាមកាលវិភាគដែលអ្នកងាយស្រួល`,
  ].join("\n"),
  reply_markup: {
    inline_keyboard: [
      [{ text: "ស្វែងរកអ្នកណែនាំ", url: appUrl("/mentorship") }],
      [{ text: "← ត្រឡប់ក្រោយ", callback_data: "pub:home" }],
    ],
  },
});

const buildPublicJobsPayload = async () => {
  const [rows] = await db
    .query(
      `SELECT title, company, location, internship_type
       FROM internships
       WHERE status = 'open'
       ORDER BY id DESC
       LIMIT 4`,
    )
    .catch(() => [[]]);

  const lines = [
    `<b>ឱកាសកម្មសិក្សា &amp; ការងារ</b>`,
    `បង្កើត PDF CV ស្តង់ដារឥតគិតថ្លៃ រួចដាក់ពាក្យភ្លាមៗ`,
    ``,
  ];

  if (rows.length) {
    rows.forEach((job, idx) => {
      const sub = [job.company, job.location || job.internship_type].filter(Boolean).join(" · ");
      lines.push(`${idx + 1}. <b>${telegram.escapeHtml(job.title)}</b>`);
      if (sub) lines.push(`   ${telegram.escapeHtml(sub)}`);
    });
  } else {
    lines.push(`ចូលមើលឱកាសកម្មសិក្សា និងបង្កើត PDF CV លើវេបសាយ។`);
  }

  return {
    text: lines.join("\n"),
    reply_markup: {
      inline_keyboard: [
        [
          { text: "មើលការងារទាំងអស់", url: appUrl("/jobs") },
          { text: "បង្កើត PDF CV", url: appUrl("/cv-studio") },
        ],
        [{ text: "← ត្រឡប់ក្រោយ", callback_data: "pub:home" }],
      ],
    },
  };
};

const buildPublicAccountPayload = async (chatId) => {
  const link = await security.getUserLinkByChatId(chatId).catch(() => null);
  if (link) {
    const enabled = Boolean(Number(link.notifications_enabled));
    return {
      text: [
        `<b>គណនី Telegram របស់អ្នក</b>`,
        ``,
        `🟢 <b>ស្ថានភាព:</b> បានភ្ជាប់រួចរាល់`,
        `• ឈ្មោះ: ${telegram.escapeHtml(link.full_name || "-")}`,
        `• Email: <code>${telegram.escapeHtml(link.email)}</code>`,
        `• ការជូនដំណឹង: ${enabled ? "បើក (ON)" : "បិទ (OFF)"}`,
      ].join("\n"),
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: enabled ? "បិទការជូនដំណឹង" : "បើកការជូនដំណឹង",
              callback_data: "pub:toggle_notif",
            },
            { text: "ផ្តាច់គណនី", callback_data: "pub:unlink" },
          ],
          [{ text: "បើកទំព័រ Settings", url: appUrl("/settings") }],
          [{ text: "← ត្រឡប់ក្រោយ", callback_data: "pub:home" }],
        ],
      },
    };
  }

  return {
    text: [
      `<b>ភ្ជាប់គណនីវេបសាយ (1-Click)</b>`,
      ``,
      `ភ្ជាប់ដើម្បីទទួលដំណឹងដោយស្វ័យប្រវត្តិពេល៖`,
      `• មានដៃគូផ្ញើសំណើ ឬយល់ព្រមប្តូរជំនាញ (Skill Swap)`,
      `• អ្នកណែនាំ 1:1 អនុម័តការណាត់ជួប`,
      `• ការទូទាត់ Bakong KHQR ជោគជ័យ ឬលទ្ធផលកម្មសិក្សា`,
      ``,
      `ចុចប៊ូតុងខាងក្រោម → ចូលទំព័រ Settings → ចុច <b>ភ្ជាប់ Telegram</b>។`,
    ].join("\n"),
    reply_markup: {
      inline_keyboard: [
        [{ text: "បើកទំព័រ Settings លើវេបសាយ", url: appUrl("/settings") }],
        [{ text: "← ត្រឡប់ក្រោយ", callback_data: "pub:home" }],
      ],
    },
  };
};

const buildPublicHelpPayload = () => ({
  text: [
    `<b>ជំនួយ — Smart Community</b>`,
    ``,
    `• ឯកសារមេរៀន PDF និង PDF CV Builder ប្រើដោយឥតគិតថ្លៃ`,
    `• ប្តូរជំនាញគ្នា 1:1 និងចូលរួមសហគមន៍សួរ-ឆ្លើយឥតគិតថ្លៃ`,
    `• ប្រើ /courses ដើម្បីមើលមេរៀន ឬ /jobs មើលកម្មសិក្សា`,
    `• ប្រើ /connect ដើម្បីភ្ជាប់ការជូនដំណឹងជាមួយគណនីវេបសាយ`,
  ].join("\n"),
  reply_markup: {
    inline_keyboard: [
      [{ text: "បើកវេបសាយ Smart Community", url: appUrl("/") }],
      [{ text: "← ត្រឡប់ក្រោយ", callback_data: "pub:home" }],
    ],
  },
});

// ============================================================================
// SUPER ADMIN UI BUILDERS (Minimalist SOC Command Center)
// ============================================================================

const adminMainKeyboard = () => ({
  inline_keyboard: [
    [
      { text: "ស្ថានភាព", callback_data: "cmd:status" },
      { text: "Alerts", callback_data: "cmd:alerts" },
    ],
    [
      { text: "សមាជិក", callback_data: "cmd:users" },
      { text: "សំណើរង់ចាំ", callback_data: "cmd:pending" },
    ],
    [
      { text: "IP ប្លុក", callback_data: "cmd:blocked" },
      { text: "ការកំណត់", callback_data: "cmd:settings" },
    ],
    [
      { text: "↻ ធ្វើបច្ចុប្បន្នភាព", callback_data: "cmd:menu" },
      { text: "ផ្ទាំងអ្នកប្រើ", callback_data: "pub:home" },
    ],
  ],
});

const adminSubNavRow = (refreshCmd) => [
  { text: "↻ ធ្វើបច្ចុប្បន្នភាព", callback_data: `cmd:${refreshCmd}` },
  { text: "← ម៉ឺនុយដើម", callback_data: "cmd:menu" },
];

const buildAdminHelpMessage = () =>
  [
    `<b>ពាក្យបញ្ជា Super Admin</b>`,
    ``,
    `<b>សុវត្ថិភាព</b>`,
    `• /status · ស្ថានភាពប្រព័ន្ធ`,
    `• /alerts · ប្រវត្តិសុវត្ថិភាពចុងក្រោយ`,
    `• /blocked · បញ្ជី IP បានប្លុក`,
    `• /blockip <code>IP</code> · /unblockip <code>IP</code>`,
    `• /lockdown <code>on|off</code> · បិទបន្ទាន់`,
    ``,
    `<b>គ្រប់គ្រងសមាជិក</b>`,
    `• /users · សមាជិកថ្មីៗ`,
    `• /find <code>email/name</code> · ស្វែងរកសមាជិក`,
    `• /ban <code>id</code> · /unban <code>id</code>`,
    `• /pending · សំណើ Mentor · /settings · ការកំណត់`,
  ].join("\n");

const buildAdminHomeMessage = async () => {
  const startedAt = Date.now();
  await security.ensureSecurityTables();
  const [
    [[usersRow]],
    [[events24Row]],
    [[critical24Row]],
    [[blockedRow]],
    [[pendingMentorsRow]],
    [[pendingCompaniesRow]],
    [[linkedUsersRow]],
    settings,
  ] = await Promise.all([
    db.query("SELECT COUNT(*) AS total, SUM(CASE WHEN created_at >= NOW() - INTERVAL 24 HOUR THEN 1 ELSE 0 END) AS today FROM users"),
    db.query("SELECT COUNT(*) AS total FROM security_events WHERE created_at >= NOW() - INTERVAL 24 HOUR"),
    db.query("SELECT COUNT(*) AS total FROM security_events WHERE severity = 'critical' AND created_at >= NOW() - INTERVAL 24 HOUR"),
    db.query("SELECT COUNT(*) AS total FROM blocked_ips WHERE expires_at IS NULL OR expires_at > NOW()"),
    db.query("SELECT COUNT(*) AS total FROM mentor_applications WHERE status = 'pending'").catch(() => [[{ total: 0 }]]),
    db.query("SELECT COUNT(*) AS total FROM company_profiles WHERE verification_status = 'pending'").catch(() => [[{ total: 0 }]]),
    db.query("SELECT COUNT(*) AS total FROM telegram_user_links WHERE notifications_enabled = 1").catch(() => [[{ total: 0 }]]),
    security.getSettings(),
  ]);
  const dbLatencyMs = Date.now() - startedAt;

  const statusLine = settings.maintenance_lockdown
    ? `🔴 <b>Lockdown សកម្ម</b> · API ${dbLatencyMs}ms`
    : `🟢 <b>ប្រព័ន្ធធម្មតា</b> · API ${dbLatencyMs}ms`;

  return [
    `<b>Smart Community — Admin</b>`,
    statusLine,
    ``,
    `• សមាជិក: <b>${Number(usersRow?.total || 0)}</b> (+${Number(usersRow?.today || 0)} ក្នុង 24h) · Telegram: ${Number(linkedUsersRow?.total || 0)}`,
    `• Alerts (24h): <b>${Number(events24Row?.total || 0)}</b> (Critical: ${Number(critical24Row?.total || 0)}) · IP ប្លុក: <b>${Number(blockedRow?.total || 0)}</b>`,
    `• រង់ចាំអនុម័ត: Mentor <b>${Number(pendingMentorsRow?.total || 0)}</b> · ក្រុមហ៊ុន <b>${Number(pendingCompaniesRow?.total || 0)}</b>`,
    `• 1-Tap Verify: ${settings.admin_login_approval ? "បើក" : "បិទ"} · ${security.formatPhnomPenhTime()}`,
  ].join("\n");
};

const buildStatusMessage = async () => {
  const startedAt = Date.now();
  await security.ensureSecurityTables();
  const [
    [[usersRow]],
    [[coursesRow]],
    [[events24Row]],
    [[critical24Row]],
    [[blockedRow]],
    [[pendingMentorsRow]],
    [[pendingCompaniesRow]],
    [[linkedUsersRow]],
    settings,
  ] = await Promise.all([
    db.query("SELECT COUNT(*) AS total, SUM(CASE WHEN created_at >= NOW() - INTERVAL 24 HOUR THEN 1 ELSE 0 END) AS today FROM users"),
    db.query("SELECT COUNT(*) AS total FROM courses WHERE is_published = 1"),
    db.query("SELECT COUNT(*) AS total FROM security_events WHERE created_at >= NOW() - INTERVAL 24 HOUR"),
    db.query("SELECT COUNT(*) AS total FROM security_events WHERE severity = 'critical' AND created_at >= NOW() - INTERVAL 24 HOUR"),
    db.query("SELECT COUNT(*) AS total FROM blocked_ips WHERE expires_at IS NULL OR expires_at > NOW()"),
    db.query("SELECT COUNT(*) AS total FROM mentor_applications WHERE status = 'pending'").catch(() => [[{ total: 0 }]]),
    db.query("SELECT COUNT(*) AS total FROM company_profiles WHERE verification_status = 'pending'").catch(() => [[{ total: 0 }]]),
    db.query("SELECT COUNT(*) AS total FROM telegram_user_links WHERE notifications_enabled = 1").catch(() => [[{ total: 0 }]]),
    security.getSettings(),
  ]);
  const dbLatencyMs = Date.now() - startedAt;

  return [
    `<b>ស្ថានភាពប្រព័ន្ធ</b>`,
    `🟢 API &amp; Database Online (${dbLatencyMs}ms)`,
    ``,
    `• Lockdown: ${settings.maintenance_lockdown ? "🔴 បើក (Active)" : "🟢 បិទ (Normal)"}`,
    `• 1-Tap Admin Verify: ${settings.admin_login_approval ? "បើក" : "បិទ"}`,
    `• សមាជិកសរុប: <b>${Number(usersRow?.total || 0)}</b> (+${Number(usersRow?.today || 0)} ក្នុង 24h)`,
    `• ភ្ជាប់ Telegram: <b>${Number(linkedUsersRow?.total || 0)}</b> · វគ្គសិក្សា: <b>${Number(coursesRow?.total || 0)}</b>`,
    `• រង់ចាំអនុម័ត: Mentor <b>${Number(pendingMentorsRow?.total || 0)}</b> · ក្រុមហ៊ុន <b>${Number(pendingCompaniesRow?.total || 0)}</b>`,
    `• IP ប្លុក: <b>${Number(blockedRow?.total || 0)}</b> · Events (24h): <b>${Number(events24Row?.total || 0)}</b> (Critical: ${Number(critical24Row?.total || 0)})`,
    `• ម៉ោង (KH): ${security.formatPhnomPenhTime()}`,
  ].join("\n");
};

const buildSettingsPayload = async () => {
  const settings = await security.getSettings();
  const rows = Object.entries(security.SETTING_META).map(([key, meta]) => {
    const isOn = Boolean(settings[key]);
    return [
      {
        text: `${isOn ? "● បើក" : "○ បិទ"} · ${meta.labelKm}`,
        callback_data: `toggle_setting:${key}`,
      },
    ];
  });
  rows.push([{ text: "← ម៉ឺនុយដើម", callback_data: "cmd:menu" }]);

  return {
    text: [
      `<b>ការកំណត់ការជូនដំណឹង និងសុវត្ថិភាព</b>`,
      `ចុចលើជួរណាមួយដើម្បី បើក ឬ បិទ ភ្លាមៗ៖`,
    ].join("\n"),
    reply_markup: { inline_keyboard: rows },
  };
};

const buildAlertsMessage = async () => {
  await security.ensureSecurityTables();
  const [rows] = await db.query(
    `SELECT id, event_type, severity, ip_address, email, request_path, created_at
     FROM security_events
     ORDER BY id DESC
     LIMIT 6`,
  );
  if (!rows.length) {
    return {
      text: `<b>ប្រវត្តិសុវត្ថិភាព</b>\n\n🟢 គ្មានព្រឹត្តិការណ៍ខុសប្រក្រតីទេ។`,
      reply_markup: { inline_keyboard: [adminSubNavRow("alerts")] },
    };
  }
  const dotFor = { critical: "🔴", warning: "🟡", info: "🟢" };
  const lines = [`<b>ប្រវត្តិសុវត្ថិភាព (${rows.length} ចុងក្រោយ)</b>`, ``];
  for (const r of rows) {
    lines.push(
      `${dotFor[r.severity] || "•"} <b>#${r.id} ${telegram.escapeHtml(r.event_type)}</b>`,
      `   IP: <code>${telegram.escapeHtml(r.ip_address || "-")}</code>${r.email ? ` · ${telegram.escapeHtml(r.email)}` : ""}`,
      `   ${security.formatPhnomPenhTime(r.created_at)}`,
    );
  }
  return {
    text: lines.join("\n"),
    reply_markup: { inline_keyboard: [adminSubNavRow("alerts")] },
  };
};

const buildBlockedPayload = async () => {
  const rows = await security.listBlockedIps();
  if (!rows.length) {
    return {
      text: [
        `<b>បញ្ជី IP បានប្លុក</b>`,
        ``,
        `🟢 បច្ចុប្បន្នគ្មាន IP ត្រូវបានប្លុកទេ។`,
        `ប្រើ <code>/blockip 1.2.3.4</code> ដើម្បីប្លុក IP។`,
      ].join("\n"),
      reply_markup: { inline_keyboard: [adminSubNavRow("blocked")] },
    };
  }
  const lines = [`<b>បញ្ជី IP បានប្លុក (${rows.length})</b>`, ``];
  const buttons = [];
  for (const r of rows.slice(0, 8)) {
    const exp = r.expires_at ? security.formatPhnomPenhTime(r.expires_at) : "អចិន្ត្រៃយ៍";
    lines.push(`• <code>${telegram.escapeHtml(r.ip_address)}</code> — ${telegram.escapeHtml(r.reason || "-")} (${exp})`);
    buttons.push([{ text: `ដោះប្លុក ${r.ip_address}`, callback_data: `unblock_ip:${r.ip_address}` }]);
  }
  buttons.push(adminSubNavRow("blocked"));
  return { text: lines.join("\n"), reply_markup: { inline_keyboard: buttons } };
};

const buildUsersPayload = async () => {
  const [rows] = await db.query(
    `SELECT id, full_name, email, role, is_active
     FROM users
     ORDER BY id DESC
     LIMIT 8`,
  );
  const lines = [`<b>សមាជិកចុះឈ្មោះថ្មីៗ (${rows.length})</b>`, ``];
  for (const u of rows) {
    const dot = u.is_active ? "🟢" : "🔴";
    lines.push(
      `${dot} <b>#${u.id} ${telegram.escapeHtml(u.full_name || "-")}</b> (${telegram.escapeHtml(u.role)})`,
      `   <code>${telegram.escapeHtml(u.email)}</code>`,
    );
  }
  lines.push(``, `ប្រើ <code>/find email</code> ដើម្បីស្វែងរក ឬ <code>/ban id</code> ដើម្បីផ្អាក។`);
  return {
    text: lines.join("\n"),
    reply_markup: { inline_keyboard: [adminSubNavRow("users")] },
  };
};

const buildFindUserPayload = async (keyword) => {
  const q = String(keyword || "").trim();
  if (!q) {
    return {
      text: `សូមបញ្ចូលឈ្មោះ ឬ Email ឧ. <code>/find student@example.com</code>`,
    };
  }
  const like = `%${q}%`;
  const [rows] = await db.query(
    `SELECT id, full_name, email, role, is_active, last_login
     FROM users
     WHERE email LIKE ? OR full_name LIKE ? OR CAST(id AS CHAR) = ?
     ORDER BY id DESC
     LIMIT 5`,
    [like, like, q],
  );
  if (!rows.length) {
    return { text: `រកមិនឃើញសមាជិកត្រូវនឹង <b>${telegram.escapeHtml(q)}</b> ទេ។` };
  }
  const lines = [`<b>លទ្ធផលស្វែងរក "${telegram.escapeHtml(q)}"</b>`, ``];
  const keyboard = [];
  for (const u of rows) {
    lines.push(
      `${u.is_active ? "🟢" : "🔴"} <b>#${u.id} ${telegram.escapeHtml(u.full_name || "-")}</b> (${telegram.escapeHtml(u.role)})`,
      `   <code>${telegram.escapeHtml(u.email)}</code> · Login: ${u.last_login ? security.formatPhnomPenhTime(u.last_login) : "Never"}`,
    );
    if (u.role !== "admin") {
      const shortName = String(u.full_name || u.email || "User").slice(0, 14);
      keyboard.push([
        u.is_active
          ? { text: `ផ្អាកគណនី #${u.id} (${shortName})`, callback_data: `ban_user:${u.id}` }
          : { text: `បើកគណនី #${u.id} (${shortName})`, callback_data: `unban_user:${u.id}` },
      ]);
    }
  }
  keyboard.push([{ text: "← ម៉ឺនុយដើម", callback_data: "cmd:menu" }]);
  return { text: lines.join("\n"), reply_markup: { inline_keyboard: keyboard } };
};

const buildPendingMentorsPayload = async () => {
  try {
    const [[mentorRows], [companyRows]] = await Promise.all([
      db.query(
        `SELECT ma.id, ma.user_id, ma.professional_title, ma.company, u.full_name, u.email
         FROM mentor_applications ma
         JOIN users u ON u.id = ma.user_id
         WHERE ma.status = 'pending'
         ORDER BY ma.created_at DESC
         LIMIT 5`,
      ).catch(() => [[]]),
      db.query(
        `SELECT cp.id, cp.owner_id, cp.name, cp.industry, u.full_name AS owner_name, u.email
         FROM company_profiles cp
         JOIN users u ON u.id = cp.owner_id
         WHERE cp.verification_status = 'pending'
         ORDER BY cp.created_at DESC
         LIMIT 5`,
      ).catch(() => [[]]),
    ]);

    if (!mentorRows.length && !companyRows.length) {
      return {
        text: `<b>សំណើរង់ចាំអនុម័ត</b>\n\n🟢 គ្មានសំណើ Mentor ឬក្រុមហ៊ុនរង់ចាំអនុម័តទេ។`,
        reply_markup: { inline_keyboard: [adminSubNavRow("pending")] },
      };
    }

    const lines = [
      `<b>សំណើរង់ចាំអនុម័ត (Mentor: ${mentorRows.length} · ក្រុមហ៊ុន: ${companyRows.length})</b>`,
      ``,
    ];
    const keyboard = [];

    if (mentorRows.length) {
      lines.push(`<b>អ្នកណែនាំ 1:1 (Mentors)</b>`);
      for (const r of mentorRows) {
        lines.push(
          `• <b>M#${r.id} ${telegram.escapeHtml(r.full_name)}</b>`,
          `  ${telegram.escapeHtml(r.professional_title || "Community Mentor")}${r.company ? ` @ ${telegram.escapeHtml(r.company)}` : ""}`,
        );
        keyboard.push([
          { text: `✓ អនុម័ត Mentor #${r.id}`, callback_data: `approve_mentor:${r.id}` },
          { text: `✕ បដិសេធ M#${r.id}`, callback_data: `reject_mentor:${r.id}` },
        ]);
      }
      if (companyRows.length) lines.push(``);
    }

    if (companyRows.length) {
      lines.push(`<b>ក្រុមហ៊ុន (Recruiters)</b>`);
      for (const c of companyRows) {
        lines.push(
          `• <b>C#${c.id} ${telegram.escapeHtml(c.name)}</b>`,
          `  ${telegram.escapeHtml(c.owner_name || "-")} · ${telegram.escapeHtml(c.industry || "Technology")}`,
        );
        keyboard.push([
          { text: `✓ ផ្ទៀងផ្ទាត់ក្រុមហ៊ុន #${c.id}`, callback_data: `approve_company:${c.id}` },
          { text: `✕ បដិសេធ C#${c.id}`, callback_data: `reject_company:${c.id}` },
        ]);
      }
    }

    keyboard.push(adminSubNavRow("pending"));
    return { text: lines.join("\n"), reply_markup: { inline_keyboard: keyboard } };
  } catch {
    return {
      text: `<b>សំណើរង់ចាំអនុម័ត</b>\n\n🟢 គ្មានសំណើរង់ចាំអនុម័តទេ។`,
      reply_markup: { inline_keyboard: [adminSubNavRow("pending")] },
    };
  }
};

// ============================================================================
// MESSAGE & CALLBACK ROUTERS
// ============================================================================

const handleMessage = async (message) => {
  const chatId = message?.chat?.id;
  if (!chatId) return;
  const rawText = String(message.text || "").trim();
  if (!rawText) return;

  const [rawCmd, ...argParts] = rawText.split(/\s+/);
  const cmd = rawCmd.toLowerCase().replace(/@[a-z0-9_]+$/i, "");
  const argStr = argParts.join(" ").trim();
  const actorLabel = message.from?.username
    ? `@${message.from.username}`
    : `${message.from?.first_name || "Admin"} (${chatId})`;

  // 1. /myid — safe utility for retrieving Telegram Chat ID
  if (cmd === "/myid") {
    await telegram.sendMessage(
      chatId,
      `<b>Telegram Chat ID របស់អ្នក</b>\n\n<code>${chatId}</code>`,
    );
    return;
  }

  // 2. /start link_<token> — 1-Click Member Account Linking from Website Settings
  if (cmd === "/start" && argStr.startsWith("link_")) {
    const token = argStr.slice("link_".length).trim();
    const res = await security.consumeUserLinkToken({
      token,
      chatId,
      username: message.from?.username,
      firstName: message.from?.first_name,
    });
    if (!res.ok) {
      await telegram.sendMessage(
        chatId,
        [
          `🔴 <b>តំណភ្ជាប់ផុតកំណត់ ឬមិនត្រឹមត្រូវ</b>`,
          ``,
          `សូមចូលទៅទំព័រ Settings លើវេបសាយ ហើយចុច <b>ភ្ជាប់ Telegram</b> ម្តងទៀត។`,
        ].join("\n"),
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: "បើកទំព័រ Settings", url: appUrl("/settings") }],
              [{ text: "ផ្ទាំងដើម", callback_data: "pub:home" }],
            ],
          },
        },
      );
      return;
    }

    await telegram.sendMessage(
      chatId,
      [
        `🟢 <b>ភ្ជាប់គណនី Smart Community ជោគជ័យ</b>`,
        ``,
        `• គណនី: ${telegram.escapeHtml(res.user?.full_name || "សមាជិក")}`,
        `• អ្នកនឹងទទួលដំណឹង Skill Swap, អ្នកណែនាំ 1:1, ការបង់ប្រាក់ និងកម្មសិក្សាដោយស្វ័យប្រវត្តិ។`,
      ].join("\n"),
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "ផ្ទាំងដើម", callback_data: "pub:home" },
              { text: "បើកវេបសាយ", url: appUrl("/dashboard") },
            ],
          ],
        },
      },
    );
    return;
  }

  // 3. /claim <code> — Secure Super Admin registration
  if (cmd === "/claim") {
    const expectedClaim = telegram.getClaimCode();
    const expectedWebhook = telegram.getWebhookSecret();
    const valid =
      (expectedClaim && telegram.timingSafeEqualString(argStr, expectedClaim)) ||
      (expectedWebhook && telegram.timingSafeEqualString(argStr, expectedWebhook));

    if (!valid) {
      await security.recordSecurityEvent({
        eventType: "TELEGRAM_CLAIM_FAILED",
        severity: "critical",
        ip: `tg:${chatId}`,
        details: { username: message.from?.username || "", firstName: message.from?.first_name || "" },
        title: "Unauthorized Telegram /claim attempt",
        includeBlockIpButton: false,
      });
      await telegram.sendMessage(chatId, "🔴 លេខកូដភ្ជាប់មិនត្រឹមត្រូវទេ។");
      return;
    }

    await security.registerAdminChat({
      chatId,
      username: message.from?.username,
      firstName: message.from?.first_name,
    });
    // Push Admin-only command menu exclusively to this Admin chat
    await telegram.setAdminChatCommands(chatId, ADMIN_BOT_COMMANDS).catch(() => {});
    const homeText = await buildAdminHomeMessage();
    await telegram.sendMessage(
      chatId,
      `🟢 <b>ភ្ជាប់ Super Admin ជោគជ័យ</b> (<code>${chatId}</code>)\n\n${homeText}`,
      { reply_markup: adminMainKeyboard() },
    );
    return;
  }

  // 4. Determine Role: Super Admin vs Public/Member
  const isAdmin = await security.isAuthorizedAdminChat(chatId);

  // Public member commands (available to everyone cleanly)
  if (cmd === "/courses") {
    const payload = await buildPublicCoursesPayload();
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  if (cmd === "/jobs") {
    const payload = await buildPublicJobsPayload();
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  if (cmd === "/connect") {
    const payload = await buildPublicAccountPayload(chatId);
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  // Non-admin handling: clean Student Experience (never shout Access Denied on /start!)
  if (!isAdmin) {
    if (ADMIN_ONLY_COMMANDS.has(cmd)) {
      security.triggerSecurityAlert({
        eventType: "TELEGRAM_UNAUTHORIZED_ACCESS",
        severity: "warning",
        ip: `tg:${chatId}`,
        details: {
          chatId: String(chatId),
          username: message.from?.username || "none",
          command: rawText.slice(0, 80),
        },
        title: "ការព្យាយាមប្រើពាក្យបញ្ជា Admin ដោយគ្មានសិទ្ធិ",
        includeBlockIpButton: false,
        cooldownKey: `tg_unauth:${chatId}`,
        cooldownMs: 300_000,
      });
      await telegram.sendMessage(
        chatId,
        `🔴 មុខងារនេះសម្រាប់តែ Super Admin ប៉ុណ្ណោះ។`,
        {
          reply_markup: {
            inline_keyboard: [[{ text: "បើកផ្ទាំងអ្នកប្រើ", callback_data: "pub:home" }]],
          },
        },
      );
      return;
    }

    if (cmd === "/help") {
      const payload = buildPublicHelpPayload();
      await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }

    // Default for /start or friendly messages: show clean Member Welcome Card
    const payload = await buildPublicHomePayload(chatId, false);
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  // 5. Super Admin Commands
  if (cmd === "/start" || cmd === "/menu" || cmd === "/admin") {
    await telegram.sendMessage(chatId, await buildAdminHomeMessage(), {
      reply_markup: adminMainKeyboard(),
    });
    return;
  }

  if (cmd === "/help") {
    await telegram.sendMessage(chatId, buildAdminHelpMessage(), {
      reply_markup: adminMainKeyboard(),
    });
    return;
  }

  if (cmd === "/status") {
    await telegram.sendMessage(chatId, await buildStatusMessage(), {
      reply_markup: { inline_keyboard: [adminSubNavRow("status")] },
    });
    return;
  }

  if (cmd === "/alerts") {
    const payload = await buildAlertsMessage();
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  if (cmd === "/settings") {
    const payload = await buildSettingsPayload();
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  if (cmd === "/blocked") {
    const payload = await buildBlockedPayload();
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  if (cmd === "/blockip") {
    const [ip, ...reasonParts] = argParts;
    if (!ip) {
      await telegram.sendMessage(chatId, "ប្រើប្រាស់៖ <code>/blockip 1.2.3.4 [ហេតុផល]</code>");
      return;
    }
    const res = await security.blockIp(ip, reasonParts.join(" ") || "Manual Telegram block", actorLabel);
    await telegram.sendMessage(
      chatId,
      res.ok
        ? `🔴 <b>បានប្លុក IP</b> <code>${telegram.escapeHtml(res.ip)}</code>`
        : `🟡 ${telegram.escapeHtml(res.reason)}`,
    );
    return;
  }

  if (cmd === "/unblockip") {
    const [ip] = argParts;
    if (!ip) {
      await telegram.sendMessage(chatId, "ប្រើប្រាស់៖ <code>/unblockip 1.2.3.4</code>");
      return;
    }
    const res = await security.unblockIp(ip);
    await telegram.sendMessage(
      chatId,
      res.ok
        ? `🟢 <b>បានដោះប្លុក IP</b> <code>${telegram.escapeHtml(res.ip)}</code>`
        : `រកមិនឃើញ IP <code>${telegram.escapeHtml(ip)}</code> ក្នុងបញ្ជីប្លុកទេ។`,
    );
    return;
  }

  if (cmd === "/lockdown") {
    const mode = String(argParts[0] || "").toLowerCase();
    if (!["on", "off"].includes(mode)) {
      const current = await security.isLockdownActive();
      await telegram.sendMessage(
        chatId,
        `<b>Emergency Lockdown:</b> ${current ? "🔴 បើក (ON)" : "🟢 បិទ (OFF)"}\nប្រើ <code>/lockdown on</code> ឬ <code>/lockdown off</code>`,
      );
      return;
    }
    await security.setSetting("maintenance_lockdown", mode === "on");
    await telegram.sendMessage(
      chatId,
      mode === "on"
        ? `🔴 <b>Emergency Lockdown: បើក</b>\nរាល់សកម្មភាពសរសេរសាធារណៈត្រូវបានផ្អាកបណ្តោះអាសន្ន។`
        : `🟢 <b>Emergency Lockdown: បិទ</b>\nវេបសាយត្រឡប់មកដំណើរការធម្មតាវិញហើយ។`,
    );
    return;
  }

  if (cmd === "/users") {
    const payload = await buildUsersPayload();
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  if (cmd === "/find") {
    const payload = await buildFindUserPayload(argStr);
    await telegram.sendMessage(chatId, payload.text, payload.reply_markup ? { reply_markup: payload.reply_markup } : {});
    return;
  }

  if (cmd === "/ban" || cmd === "/unban") {
    const userId = Number(argParts[0]);
    if (!Number.isInteger(userId) || userId <= 0) {
      await telegram.sendMessage(chatId, `ប្រើប្រាស់៖ <code>${cmd} &lt;userId&gt;</code>`);
      return;
    }
    const [rows] = await db.query("SELECT id, full_name, email, role FROM users WHERE id = ?", [userId]);
    const target = rows[0];
    if (!target) {
      await telegram.sendMessage(chatId, `រកមិនឃើញសមាជិកលេខ #${userId} ទេ។`);
      return;
    }
    if (target.role === "admin" && cmd === "/ban") {
      await telegram.sendMessage(chatId, "🔴 មិនអាចផ្អាកគណនី Admin បានទេ។");
      return;
    }
    const nextActive = cmd === "/unban" ? 1 : 0;
    await db.query("UPDATE users SET is_active = ? WHERE id = ?", [nextActive, userId]);
    await telegram.sendMessage(
      chatId,
      nextActive
        ? `🟢 <b>បានបើកគណនី #${target.id}</b> (${telegram.escapeHtml(target.email)})`
        : `🔴 <b>បានផ្អាកគណនី #${target.id}</b> (${telegram.escapeHtml(target.email)})`,
    );
    return;
  }

  if (cmd === "/pending") {
    const payload = await buildPendingMentorsPayload();
    await telegram.sendMessage(chatId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  await telegram.sendMessage(
    chatId,
    `មិនស្គាល់ពាក្យបញ្ជា <code>${telegram.escapeHtml(cmd)}</code>។ ចុច /help ដើម្បីមើលបញ្ជី។`,
    { reply_markup: adminMainKeyboard() },
  );
};

const handleCallbackQuery = async (callbackQuery) => {
  const cbId = callbackQuery?.id;
  const chatId = callbackQuery?.message?.chat?.id;
  const messageId = callbackQuery?.message?.message_id;
  const data = String(callbackQuery?.data || "");
  if (!cbId || !chatId) return;

  const [action, param] = data.split(":");
  const isAdmin = await security.isAuthorizedAdminChat(chatId);

  // Public / Member inline callbacks (safe for all users)
  if (action === "pub") {
    if (param === "home") {
      await telegram.answerCallbackQuery(cbId);
      const payload = await buildPublicHomePayload(chatId, isAdmin);
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    if (param === "courses") {
      await telegram.answerCallbackQuery(cbId);
      const payload = await buildPublicCoursesPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    if (param === "skillswap") {
      await telegram.answerCallbackQuery(cbId);
      const payload = buildPublicSkillSwapPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    if (param === "mentors") {
      await telegram.answerCallbackQuery(cbId);
      const payload = buildPublicMentorsPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    if (param === "jobs") {
      await telegram.answerCallbackQuery(cbId);
      const payload = await buildPublicJobsPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    if (param === "account") {
      await telegram.answerCallbackQuery(cbId);
      const payload = await buildPublicAccountPayload(chatId);
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    if (param === "help") {
      await telegram.answerCallbackQuery(cbId);
      const payload = buildPublicHelpPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    if (param === "toggle_notif") {
      const link = await security.getUserLinkByChatId(chatId);
      if (!link) {
        await telegram.answerCallbackQuery(cbId, "មិនទាន់បានភ្ជាប់គណនីទេ។", true);
        return;
      }
      const nextEnabled = !Boolean(Number(link.notifications_enabled));
      await security.setUserTelegramNotifications(link.user_id, nextEnabled);
      await telegram.answerCallbackQuery(cbId, nextEnabled ? "បានបើកការជូនដំណឹង" : "បានបិទការជូនដំណឹង");
      const payload = await buildPublicAccountPayload(chatId);
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    if (param === "unlink") {
      await security.unlinkChatTelegram(chatId);
      await telegram.answerCallbackQuery(cbId, "បានផ្តាច់គណនីរួចរាល់");
      const payload = await buildPublicAccountPayload(chatId);
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
      return;
    }
    return;
  }

  // Strictly enforce Super Admin whitelist for all Admin callbacks
  if (!isAdmin) {
    await telegram.answerCallbackQuery(cbId, "⛔ Access denied.", true);
    return;
  }

  const actorLabel = callbackQuery.from?.username
    ? `@${callbackQuery.from.username}`
    : `${callbackQuery.from?.first_name || "Admin"} (${chatId})`;

  if (action === "approve_login" || action === "deny_login") {
    const decision = action === "approve_login" ? "approve" : "deny";
    const result = await security.decideAdminLoginApproval(param, decision, actorLabel);
    if (!result.ok) {
      await telegram.answerCallbackQuery(
        cbId,
        result.reason === "EXPIRED"
          ? "សំណើនេះផុតកំណត់ហើយ។"
          : `សំណើនេះត្រូវបានសម្រេចរួចហើយ (${result.status || result.reason})។`,
        true,
      );
      return;
    }

    const r = result.record;
    const statusLine =
      decision === "approve"
        ? `🟢 <b>បានអនុញ្ញាតដោយ ${telegram.escapeHtml(actorLabel)}</b>\nអ្នកអាចបន្តប្រើផ្ទាំង Admin លើ Browser បានហើយ។`
        : `🔴 <b>បានបដិសេធ &amp; ប្លុក IP 24h ដោយ ${telegram.escapeHtml(actorLabel)}</b>`;

    await telegram.answerCallbackQuery(
      cbId,
      decision === "approve" ? "បានអនុញ្ញាតការចូល!" : "បានបដិសេធ និងប្លុក IP!",
      false,
    );
    await telegram.editMessageText(
      chatId,
      messageId,
      [
        `🔐 <b>ការចូលគណនី Super Admin (#${r.id})</b>`,
        `• គណនី: <code>${telegram.escapeHtml(r.email)}</code>`,
        `• ឧបករណ៍: ${telegram.escapeHtml(r.device_label || "-")}`,
        `• IP: <code>${telegram.escapeHtml(r.ip_address || "-")}</code>`,
        ``,
        statusLine,
      ].join("\n"),
    );
    return;
  }

  if (action === "block_ip") {
    const res = await security.blockIp(param, "1-Tap Telegram block", actorLabel);
    await telegram.answerCallbackQuery(cbId, res.ok ? `បានប្លុក ${res.ip}` : res.reason, !res.ok);
    if (res.ok) {
      await telegram.sendMessage(
        chatId,
        `🔴 <b>បានប្លុក IP</b> <code>${telegram.escapeHtml(res.ip)}</code> (ដោយ ${telegram.escapeHtml(actorLabel)})`,
      );
    }
    return;
  }

  if (action === "unblock_ip") {
    await security.unblockIp(param);
    await telegram.answerCallbackQuery(cbId, `បានដោះប្លុក ${param}`);
    const payload = await buildBlockedPayload();
    await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
    return;
  }

  if (action === "toggle_setting") {
    const current = await security.getSettings();
    if (param in security.DEFAULT_SETTINGS) {
      const nextVal = !current[param];
      await security.setSetting(param, nextVal);
      await telegram.answerCallbackQuery(cbId, `${nextVal ? "បើក" : "បិទ"}: ${param}`);
      const payload = await buildSettingsPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
    }
    return;
  }

  if (action === "ban_user" || action === "unban_user") {
    const userId = Number(param);
    const nextActive = action === "unban_user" ? 1 : 0;
    const [rows] = await db.query("SELECT id, full_name, email, role FROM users WHERE id = ?", [userId]);
    const target = rows[0];
    if (!target || (target.role === "admin" && !nextActive)) {
      await telegram.answerCallbackQuery(cbId, "មិនអាចធ្វើប្រតិបត្តិការនេះបានទេ។", true);
      return;
    }
    await db.query("UPDATE users SET is_active = ? WHERE id = ?", [nextActive, userId]);
    await telegram.answerCallbackQuery(cbId, nextActive ? "បានបើកគណនី" : "បានផ្អាកគណនី");
    await telegram.sendMessage(
      chatId,
      nextActive
        ? `🟢 <b>បានបើកគណនី #${target.id}</b> (${telegram.escapeHtml(target.email)})`
        : `🔴 <b>បានផ្អាកគណនី #${target.id}</b> (${telegram.escapeHtml(target.email)})`,
    );
    return;
  }

  if (action === "approve_mentor" || action === "reject_mentor") {
    const appId = Number(param);
    const approve = action === "approve_mentor";
    const [rows] = await db.query(
      `SELECT ma.id, ma.user_id, ma.status, ma.professional_title, u.full_name, u.email
       FROM mentor_applications ma
       JOIN users u ON u.id = ma.user_id
       WHERE ma.id = ?`,
      [appId],
    );
    const appRow = rows[0];
    if (!appRow || appRow.status !== "pending") {
      await telegram.answerCallbackQuery(cbId, "សំណើនេះត្រូវបានពិនិត្យរួចហើយ។", true);
      return;
    }
    await db.query("UPDATE mentor_applications SET status = ?, reviewed_at = NOW() WHERE id = ?", [
      approve ? "approved" : "rejected",
      appId,
    ]);
    if (approve) {
      await db.query("UPDATE users SET role = 'mentor', is_verified = 1 WHERE id = ? AND role != 'admin'", [
        appRow.user_id,
      ]);
    }
    invalidateUserCache(appRow.user_id);
    await db.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES (?, 'mentorship', ?, ?, '/mentorship')`,
      [
        appRow.user_id,
        approve ? "Mentor application approved" : "Mentor application update",
        approve
          ? "Your verified mentor profile is now active on Smart Community."
          : "Your mentor application was not approved. Please update your credentials and resubmit.",
      ],
    ).catch(() => {});
    security.notifyLinkedUser({
      userId: appRow.user_id,
      type: "mentorship",
      title: approve ? "គណនីអ្នកណែនាំត្រូវបានអនុម័ត!" : "សំណើអ្នកណែនាំមិនត្រូវបានអនុម័ត",
      message: approve
        ? "គណនី Mentor របស់អ្នកបានបើកដំណើរការជាផ្លូវការលើទំព័រ Mentors ហើយ។"
        : "សូមពិនិត្យ និងកែសម្រួលព័ត៌មានអ្នកណែនាំរបស់អ្នកម្តងទៀត។",
      link: "/mentorship",
    });
    await telegram.answerCallbackQuery(
      cbId,
      approve ? `បានអនុម័ត Mentor ${appRow.full_name}!` : "បានបដិសេធសំណើ Mentor",
    );
    const decisionText = [
      approve
        ? `🟢 <b>បានអនុម័តអ្នកណែនាំ 1:1 (Approved Mentor #${appRow.id})</b>`
        : `🔴 <b>បានបដិសេធសំណើអ្នកណែនាំ (Rejected Mentor #${appRow.id})</b>`,
      ``,
      `• ឈ្មោះ: <b>${telegram.escapeHtml(appRow.full_name)}</b>`,
      `• Email: <code>${telegram.escapeHtml(appRow.email)}</code>`,
      `• មុខតំណែង: ${telegram.escapeHtml(appRow.professional_title || "Community Mentor")}`,
      `• សម្រេចដោយ: ${telegram.escapeHtml(actorLabel)}`,
      approve ? `• ស្ថានភាព: បង្ហាញលើទំព័រ /mentorship ភ្លាមៗ` : ``,
    ]
      .filter(Boolean)
      .join("\n");
    await telegram.editMessageText(chatId, messageId, decisionText, {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "📋 សំណើរង់ចាំផ្សេងទៀត", callback_data: "cmd:pending" },
            { text: "🌐 បើក Mentors", url: appUrl("/mentorship") },
          ],
        ],
      },
    });
    return;
  }

  if (action === "approve_company" || action === "reject_company") {
    const companyId = Number(param);
    const approve = action === "approve_company";
    const [rows] = await db.query(
      `SELECT cp.id, cp.owner_id, cp.name, cp.industry, cp.verification_status,
              u.full_name AS owner_name, u.email AS owner_email
       FROM company_profiles cp
       JOIN users u ON u.id = cp.owner_id
       WHERE cp.id = ?`,
      [companyId],
    );
    const companyRow = rows[0];
    if (!companyRow || companyRow.verification_status !== "pending") {
      await telegram.answerCallbackQuery(cbId, "ក្រុមហ៊ុននេះត្រូវបានពិនិត្យរួចហើយ។", true);
      return;
    }
    await db.query(
      `UPDATE company_profiles
       SET is_verified = ?, verification_status = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [approve ? 1 : 0, approve ? "verified" : "rejected", companyId],
    );
    invalidateUserCache(companyRow.owner_id);
    await db.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES (?, 'internship', ?, ?, '/dashboard')`,
      [
        companyRow.owner_id,
        approve ? "Company profile verified" : "Company verification update",
        approve
          ? `${companyRow.name} is now verified! You can publish public job and internship listings.`
          : `${companyRow.name} was not verified yet. Please update your company details in your profile.`,
      ],
    ).catch(() => {});
    security.notifyLinkedUser({
      userId: companyRow.owner_id,
      type: "internship",
      title: approve ? "គណនីក្រុមហ៊ុនត្រូវបានផ្ទៀងផ្ទាត់!" : "សំណើផ្ទៀងផ្ទាត់ក្រុមហ៊ុនមិនទាន់អនុម័ត",
      message: approve
        ? `${companyRow.name} ត្រូវបានអនុម័តហើយ! អ្នកអាចបង្ហោះការងារថ្មីបានភ្លាមៗ។`
        : "សូមពិនិត្យព័ត៌មានក្រុមហ៊ុនរបស់អ្នកម្តងទៀត។",
      link: "/post-job",
    });
    await telegram.answerCallbackQuery(
      cbId,
      approve ? `បានផ្ទៀងផ្ទាត់ ${companyRow.name}!` : "បានបដិសេធក្រុមហ៊ុន",
    );
    const decisionText = [
      approve
        ? `🟢 <b>បានផ្ទៀងផ្ទាត់ក្រុមហ៊ុន (Verified Recruiter #${companyRow.id})</b>`
        : `🔴 <b>បានបដិសេធក្រុមហ៊ុន (Rejected Recruiter #${companyRow.id})</b>`,
      ``,
      `• ក្រុមហ៊ុន: <b>${telegram.escapeHtml(companyRow.name)}</b>`,
      `• អ្នកតំណាង: ${telegram.escapeHtml(companyRow.owner_name || "-")}`,
      `• Email: <code>${telegram.escapeHtml(companyRow.owner_email || "-")}</code>`,
      `• សម្រេចដោយ: ${telegram.escapeHtml(actorLabel)}`,
      approve ? `• ស្ថានភាព: អាចបង្ហោះការងារលើ /post-job បានភ្លាមៗ` : ``,
    ]
      .filter(Boolean)
      .join("\n");
    await telegram.editMessageText(chatId, messageId, decisionText, {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "📋 សំណើរង់ចាំផ្សេងទៀត", callback_data: "cmd:pending" },
            { text: "🛡 បើក Admin", url: appUrl("/admin") },
          ],
        ],
      },
    });
    return;
  }

  if (action === "cmd") {
    await telegram.answerCallbackQuery(cbId);
    if (param === "menu") {
      await telegram.editMessageText(chatId, messageId, await buildAdminHomeMessage(), {
        reply_markup: adminMainKeyboard(),
      });
    } else if (param === "status") {
      await telegram.editMessageText(chatId, messageId, await buildStatusMessage(), {
        reply_markup: { inline_keyboard: [adminSubNavRow("status")] },
      });
    } else if (param === "alerts") {
      const payload = await buildAlertsMessage();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
    } else if (param === "settings") {
      const payload = await buildSettingsPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
    } else if (param === "blocked") {
      const payload = await buildBlockedPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
    } else if (param === "users") {
      const payload = await buildUsersPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
    } else if (param === "pending") {
      const payload = await buildPendingMentorsPayload();
      await telegram.editMessageText(chatId, messageId, payload.text, { reply_markup: payload.reply_markup });
    }
  }
};

// ============================================================================
// HTTP ENDPOINTS (Webhook + Admin SOC + Member 1-Click Connect)
// ============================================================================

const webhookHandler = async (req, res) => {
  if (!telegram.isConfigured()) {
    return res.status(503).json({ ok: false, error: "Telegram bot is not configured." });
  }

  const providedSecret = req.headers["x-telegram-bot-api-secret-token"];
  if (!telegram.verifyWebhookSecret(providedSecret)) {
    security.triggerSecurityAlert({
      eventType: "TELEGRAM_WEBHOOK_FORGERY",
      severity: "critical",
      req,
      title: "Invalid Telegram webhook secret token",
      cooldownMs: 120_000,
    });
    return res.status(401).json({ ok: false, error: "Invalid webhook secret." });
  }

  try {
    const update = req.body || {};
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    } else if (update.message) {
      await handleMessage(update.message);
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return res.json({ ok: true });
  }
};

const getAdminTelegramStatus = async (req, res, next) => {
  try {
    await security.ensureSecurityTables();
    const configured = telegram.isConfigured();
    const [settings, adminChatIds, [[evRow]], [[critRow]], [[blkRow]], [[linkedUsersRow]]] = await Promise.all([
      security.getSettings(),
      security.getAdminChatIds(),
      db.query("SELECT COUNT(*) AS total FROM security_events WHERE created_at >= NOW() - INTERVAL 24 HOUR"),
      db.query("SELECT COUNT(*) AS total FROM security_events WHERE severity = 'critical' AND created_at >= NOW() - INTERVAL 24 HOUR"),
      db.query("SELECT COUNT(*) AS total FROM blocked_ips WHERE expires_at IS NULL OR expires_at > NOW()"),
      db.query("SELECT COUNT(*) AS total FROM telegram_user_links WHERE notifications_enabled = 1").catch(() => [[{ total: 0 }]]),
    ]);

    let botUsername = null;
    let webhookInfo = null;
    if (configured) {
      const [meRes, whInfo] = await Promise.all([
        telegram.getMe(),
        telegram.callTelegramApi("getWebhookInfo"),
      ]);
      if (meRes?.ok && meRes.result?.username) {
        botUsername = meRes.result.username;
      }
      if (whInfo?.ok && whInfo.result) {
        webhookInfo = {
          url: whInfo.result.url || "",
          pendingUpdateCount: Number(whInfo.result.pending_update_count || 0),
          lastErrorMessage: whInfo.result.last_error_message || null,
        };
      }
    }

    return res.json({
      configured,
      botUsername,
      webhookInfo,
      adminChatCount: adminChatIds.length,
      linkedMemberCount: Number(linkedUsersRow?.total || 0),
      claimCode: configured ? telegram.getClaimCode() : null,
      settings,
      settingMeta: security.SETTING_META,
      stats24h: {
        events: Number(evRow?.total || 0),
        critical: Number(critRow?.total || 0),
        blockedIps: Number(blkRow?.total || 0),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const updateTelegramSettingEndpoint = async (req, res, next) => {
  try {
    const { key, enabled } = req.body || {};
    if (!key || !(key in security.DEFAULT_SETTINGS)) {
      return res.status(400).json({ error: "Invalid Telegram alert setting key." });
    }
    const settings = await security.setSetting(key, Boolean(enabled));
    return res.json({ ok: true, settings });
  } catch (err) {
    return next(err);
  }
};

const sendTestAlertEndpoint = async (req, res, next) => {
  try {
    if (!telegram.isConfigured()) {
      return res.status(400).json({ error: "TELEGRAM_BOT_TOKEN is not configured on the server." });
    }
    const adminIds = await security.getAdminChatIds();
    if (!adminIds.length) {
      return res.status(400).json({
        error: "No Super Admin Telegram chat is linked yet. Send /claim <code> to the bot first.",
      });
    }
    const { sent } = await security.sendToAllAdmins(
      [
        `🟢 <b>Test Alert — Smart Community Admin</b>`,
        ``,
        `• ការភ្ជាប់រវាងវេបសាយ និង Telegram Bot ដំណើរការធម្មតា ១០០%`,
        `• ផ្ញើដោយ: <code>${telegram.escapeHtml(req.user?.email || "Super Admin")}</code>`,
        `• ម៉ោង: ${security.formatPhnomPenhTime()}`,
      ].join("\n"),
      { reply_markup: adminMainKeyboard() },
    );
    return res.json({ ok: sent > 0, sent });
  } catch (err) {
    return next(err);
  }
};

const setupWebhookEndpoint = async (req, res, next) => {
  try {
    if (!telegram.isConfigured()) {
      return res.status(400).json({ error: "TELEGRAM_BOT_TOKEN is not configured." });
    }
    const originHeader = req.headers?.origin && /^https:\/\//i.test(req.headers.origin)
      ? req.headers.origin
      : "";
    const baseUrl = String(
      req.body?.publicUrl ||
        process.env.PUBLIC_APP_URL ||
        originHeader ||
        telegram.getPublicAppUrl(),
    ).replace(/\/+$/, "");
    const webhookUrl = `${baseUrl}/api/telegram/webhook`;
    const adminChatIds = await security.getAdminChatIds();
    const [meRes, whRes, menusRes] = await Promise.all([
      telegram.getMe(),
      telegram.setWebhook(webhookUrl, telegram.getWebhookSecret()),
      telegram.syncScopedMenus({
        publicCommands: PUBLIC_BOT_COMMANDS,
        adminCommands: ADMIN_BOT_COMMANDS,
        adminChatIds,
      }),
    ]);
    return res.json({
      ok: Boolean(whRes.ok),
      webhookUrl,
      botUsername: meRes?.ok ? meRes.result?.username : null,
      claimCode: telegram.getClaimCode(),
      webhook: whRes,
      commands: menusRes.defaultRes,
      adminMenusSynced: menusRes.adminSynced,
    });
  } catch (err) {
    return next(err);
  }
};

// Member 1-Click Telegram endpoints (any authenticated user)
let cachedBotUsername = { value: null, expiresAt: 0 };
const resolveBotUsername = async () => {
  if (!telegram.isConfigured()) return null;
  const now = Date.now();
  if (cachedBotUsername.value && now < cachedBotUsername.expiresAt) {
    return cachedBotUsername.value;
  }
  const me = await telegram.getMe();
  const username = me?.ok && me.result?.username ? me.result.username : "smartcommunitykh_bot";
  cachedBotUsername = { value: username, expiresAt: now + 10 * 60 * 1000 };
  return username;
};

const getMemberTelegramStatus = async (req, res, next) => {
  try {
    const configured = telegram.isConfigured();
    const [link, botUsername] = await Promise.all([
      security.getUserTelegramLink(req.user.id),
      resolveBotUsername(),
    ]);
    return res.json({
      configured,
      botUsername: botUsername || "smartcommunitykh_bot",
      linked: Boolean(link),
      telegramUsername: link?.username || null,
      telegramFirstName: link?.first_name || null,
      notificationsEnabled: link ? Boolean(Number(link.notifications_enabled)) : false,
      linkedAt: link?.linked_at || null,
    });
  } catch (err) {
    return next(err);
  }
};

const createMemberLinkTokenEndpoint = async (req, res, next) => {
  try {
    if (!telegram.isConfigured()) {
      return res.status(503).json({ error: "Telegram bot is not configured on this server." });
    }
    const [tokenInfo, botUsername] = await Promise.all([
      security.createUserLinkToken(req.user.id),
      resolveBotUsername(),
    ]);
    const username = botUsername || "smartcommunitykh_bot";
    return res.json({
      deepLink: `https://t.me/${username}?start=link_${tokenInfo.token}`,
      command: `/start link_${tokenInfo.token}`,
      botUsername: username,
      expiresInSeconds: tokenInfo.expiresInSeconds,
    });
  } catch (err) {
    return next(err);
  }
};

const updateMemberTelegramPreferenceEndpoint = async (req, res, next) => {
  try {
    const enabled = Boolean(req.body?.notificationsEnabled);
    const updated = await security.setUserTelegramNotifications(req.user.id, enabled);
    if (!updated) {
      return res.status(404).json({ error: "No linked Telegram account found." });
    }
    return res.json({ ok: true, notificationsEnabled: enabled });
  } catch (err) {
    return next(err);
  }
};

const unlinkMemberTelegramEndpoint = async (req, res, next) => {
  try {
    await security.unlinkUserTelegram(req.user.id);
    return res.json({ ok: true, linked: false });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  BOT_COMMANDS,
  PUBLIC_BOT_COMMANDS,
  ADMIN_BOT_COMMANDS,
  webhookHandler,
  getAdminTelegramStatus,
  updateTelegramSettingEndpoint,
  sendTestAlertEndpoint,
  setupWebhookEndpoint,
  getMemberTelegramStatus,
  createMemberLinkTokenEndpoint,
  updateMemberTelegramPreferenceEndpoint,
  unlinkMemberTelegramEndpoint,
};
