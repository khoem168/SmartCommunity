const crypto = require("crypto");
const db = require("../config/db");
const { describeDevice } = require("./loginAlertService");
const telegram = require("./telegramService");

const DEFAULT_SETTINGS = {
  attack_alerts: true,
  rate_limit_alerts: true,
  admin_login_notify: true,
  admin_login_approval: true,
  new_user_alerts: false,
  payment_alerts: true,
  maintenance_lockdown: false,
};

const SETTING_META = {
  attack_alerts: {
    labelKm: "ដាស់តឿនការវាយប្រហារ",
    labelEn: "Attack Detection Alerts",
  },
  rate_limit_alerts: {
    labelKm: "ដាស់តឿន Brute-Force & Rate Limit",
    labelEn: "Brute-Force & Rate Limit Alerts",
  },
  admin_login_notify: {
    labelKm: "ដំណឹងពេល Super Admin ចូលប្រព័ន្ធ",
    labelEn: "Admin Login Notifications",
  },
  admin_login_approval: {
    labelKm: "ផ្ទៀងផ្ទាត់ 1-Tap ពេល Admin ចូល",
    labelEn: "1-Tap Admin Login Approval",
  },
  new_user_alerts: {
    labelKm: "ដំណឹងសមាជិកចុះឈ្មោះថ្មី",
    labelEn: "New Member Signup Alerts",
  },
  payment_alerts: {
    labelKm: "ដំណឹងការទូទាត់ Bakong KHQR",
    labelEn: "Bakong Payment Alerts",
  },
  maintenance_lockdown: {
    labelKm: "របៀបបិទបន្ទាន់ (Lockdown)",
    labelEn: "Emergency Lockdown Mode",
  },
};

const APPROVAL_TTL_SECONDS = 300; // 5 minutes
const CACHE_TTL_MS = 60_000; // 60s in-memory cache (invalidated immediately on mutations)

let tablesReadyPromise = null;
let settingsCache = { data: null, expiresAt: 0 };
let blockedIpsCache = { set: null, expiresAt: 0 };
let adminChatsCache = { ids: null, expiresAt: 0 };
const alertCooldowns = new Map();

const sha256 = (value) =>
  crypto.createHash("sha256").update(String(value || "")).digest("hex");

const extractClientIp = (req) => {
  if (!req) return "unknown";
  const forwarded = String(req.headers?.["x-forwarded-for"] || "")
    .split(",")[0]
    .trim();
  const raw = forwarded || req.ip || req.socket?.remoteAddress || "unknown";
  return raw.replace(/^::ffff:/, "").slice(0, 64);
};

const formatPhnomPenhTime = (date = new Date()) => {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Phnom_Penh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return new Date(date).toISOString();
  }
};

const ensureSecurityTables = async () => {
  if (!tablesReadyPromise) {
    tablesReadyPromise = (async () => {
      await Promise.all([
        db.query(`
          CREATE TABLE IF NOT EXISTS security_events (
            id bigint NOT NULL AUTO_INCREMENT,
            event_type varchar(64) NOT NULL,
            severity enum('info','warning','critical') NOT NULL DEFAULT 'warning',
            ip_address varchar(64) DEFAULT NULL,
            user_id int(11) DEFAULT NULL,
            email varchar(255) DEFAULT NULL,
            request_path varchar(255) DEFAULT NULL,
            user_agent varchar(255) DEFAULT NULL,
            details_json text DEFAULT NULL,
            telegram_sent tinyint(1) NOT NULL DEFAULT 0,
            created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_sec_created (created_at),
            KEY idx_sec_type_ip (event_type, ip_address)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
        `),
        db.query(`
          CREATE TABLE IF NOT EXISTS blocked_ips (
            ip_address varchar(64) NOT NULL,
            reason varchar(255) DEFAULT NULL,
            blocked_by varchar(120) DEFAULT 'telegram-admin',
            expires_at datetime DEFAULT NULL,
            created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (ip_address),
            KEY idx_blocked_expires (expires_at)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
        `),
        db.query(`
          CREATE TABLE IF NOT EXISTS telegram_alert_settings (
            setting_key varchar(64) NOT NULL,
            enabled tinyint(1) NOT NULL DEFAULT 1,
            updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (setting_key)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
        `),
        db.query(`
          CREATE TABLE IF NOT EXISTS telegram_admin_chats (
            chat_id varchar(64) NOT NULL,
            username varchar(120) DEFAULT NULL,
            first_name varchar(120) DEFAULT NULL,
            is_active tinyint(1) NOT NULL DEFAULT 1,
            created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (chat_id)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
        `),
        db.query(`
          CREATE TABLE IF NOT EXISTS admin_login_approvals (
            id bigint NOT NULL AUTO_INCREMENT,
            token_hash char(64) NOT NULL,
            user_id int(11) NOT NULL,
            email varchar(255) NOT NULL,
            ip_address varchar(64) DEFAULT NULL,
            user_agent varchar(255) DEFAULT NULL,
            device_label varchar(120) DEFAULT NULL,
            device_id varchar(120) DEFAULT NULL,
            remember_me tinyint(1) NOT NULL DEFAULT 0,
            status enum('pending','approved','denied','consumed','expired') NOT NULL DEFAULT 'pending',
            telegram_message_id bigint DEFAULT NULL,
            decided_by varchar(120) DEFAULT NULL,
            expires_at datetime NOT NULL,
            decided_at datetime DEFAULT NULL,
            created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            UNIQUE KEY uq_admin_approval_hash (token_hash),
            KEY idx_admin_approval_status (status, expires_at)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
        `),
        db.query(`
          CREATE TABLE IF NOT EXISTS telegram_user_links (
            user_id int(11) NOT NULL,
            chat_id varchar(64) NOT NULL,
            username varchar(120) DEFAULT NULL,
            first_name varchar(120) DEFAULT NULL,
            notifications_enabled tinyint(1) NOT NULL DEFAULT 1,
            linked_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id),
            UNIQUE KEY uq_tg_user_chat (chat_id)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
        `),
        db.query(`
          CREATE TABLE IF NOT EXISTS telegram_link_tokens (
            token_hash char(64) NOT NULL,
            user_id int(11) NOT NULL,
            expires_at datetime NOT NULL,
            created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (token_hash),
            KEY idx_tg_link_user (user_id),
            KEY idx_tg_link_exp (expires_at)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
        `),
      ]);

      const entries = Object.entries(DEFAULT_SETTINGS);
      const placeholders = entries.map(() => "(?, ?)").join(", ");
      const values = entries.flatMap(([key, enabled]) => [key, enabled ? 1 : 0]);
      await db.query(
        `INSERT IGNORE INTO telegram_alert_settings (setting_key, enabled) VALUES ${placeholders}`,
        values,
      );
    })().catch((err) => {
      tablesReadyPromise = null;
      throw err;
    });
  }
  return tablesReadyPromise;
};

const getSettings = async () => {
  const now = Date.now();
  if (settingsCache.data && now < settingsCache.expiresAt) {
    return settingsCache.data;
  }
  try {
    let rows;
    try {
      [rows] = await db.query(
        "SELECT setting_key, enabled FROM telegram_alert_settings",
      );
    } catch (queryErr) {
      if (queryErr?.code === "ER_NO_SUCH_TABLE" || queryErr?.errno === 1146) {
        await ensureSecurityTables();
        [rows] = await db.query(
          "SELECT setting_key, enabled FROM telegram_alert_settings",
        );
      } else {
        throw queryErr;
      }
    }
    const merged = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      if (row.setting_key in DEFAULT_SETTINGS) {
        merged[row.setting_key] = Boolean(Number(row.enabled));
      }
    }
    settingsCache = { data: merged, expiresAt: now + CACHE_TTL_MS };
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
};

const setSetting = async (key, enabled) => {
  if (!(key in DEFAULT_SETTINGS)) {
    throw new Error(`Unknown setting key: ${key}`);
  }
  await ensureSecurityTables();
  await db.query(
    `INSERT INTO telegram_alert_settings (setting_key, enabled)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE enabled = VALUES(enabled)`,
    [key, enabled ? 1 : 0],
  );
  settingsCache = { data: null, expiresAt: 0 };
  return getSettings();
};

const getAdminChatIds = async () => {
  const now = Date.now();
  if (adminChatsCache.ids && now < adminChatsCache.expiresAt) {
    return adminChatsCache.ids;
  }
  const combined = new Set(telegram.getEnvAdminChatIds());
  try {
    await ensureSecurityTables();
    const [rows] = await db.query(
      "SELECT chat_id FROM telegram_admin_chats WHERE is_active = 1",
    );
    for (const row of rows) {
      if (row.chat_id) combined.add(String(row.chat_id).trim());
    }
  } catch {
    // Fallback cleanly to env chat IDs
  }
  const list = [...combined];
  adminChatsCache = { ids: list, expiresAt: now + CACHE_TTL_MS };
  return list;
};

const isAuthorizedAdminChat = async (chatId) => {
  if (chatId === undefined || chatId === null) return false;
  const ids = await getAdminChatIds();
  return ids.includes(String(chatId).trim());
};

const registerAdminChat = async ({ chatId, username, firstName }) => {
  await ensureSecurityTables();
  await db.query(
    `INSERT INTO telegram_admin_chats (chat_id, username, first_name, is_active)
     VALUES (?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE username = VALUES(username), first_name = VALUES(first_name), is_active = 1`,
    [
      String(chatId).trim(),
      username ? String(username).slice(0, 120) : null,
      firstName ? String(firstName).slice(0, 120) : null,
    ],
  );
  adminChatsCache = { ids: null, expiresAt: 0 };
};

const sendToAllAdmins = async (htmlText, options = {}) => {
  if (!telegram.isConfigured()) return { sent: 0, results: [] };
  const chatIds = await getAdminChatIds();
  if (!chatIds.length) return { sent: 0, results: [] };

  const results = await Promise.all(
    chatIds.map((chatId) => telegram.sendMessage(chatId, htmlText, options)),
  );
  const sent = results.filter((r) => r && r.ok).length;
  return { sent, results };
};

const isIpBlocked = async (ip) => {
  if (!ip || ip === "unknown" || ip === "127.0.0.1" || ip === "::1") return false;
  const now = Date.now();
  if (!blockedIpsCache.set || now >= blockedIpsCache.expiresAt) {
    try {
      let rows;
      try {
        [rows] = await db.query(
          "SELECT ip_address FROM blocked_ips WHERE expires_at IS NULL OR expires_at > NOW()",
        );
      } catch (queryErr) {
        if (queryErr?.code === "ER_NO_SUCH_TABLE" || queryErr?.errno === 1146) {
          await ensureSecurityTables();
          [rows] = await db.query(
            "SELECT ip_address FROM blocked_ips WHERE expires_at IS NULL OR expires_at > NOW()",
          );
        } else {
          throw queryErr;
        }
      }
      blockedIpsCache = {
        set: new Set(rows.map((r) => String(r.ip_address))),
        expiresAt: now + CACHE_TTL_MS,
      };
    } catch {
      return false;
    }
  }
  return blockedIpsCache.set.has(String(ip));
};

const blockIp = async (ip, reason = "Blocked by Super Admin", blockedBy = "telegram-admin", durationMinutes = null) => {
  const cleanIp = String(ip || "").trim().replace(/^::ffff:/, "").slice(0, 64);
  if (!cleanIp || cleanIp === "unknown" || cleanIp === "127.0.0.1" || cleanIp === "::1") {
    return { ok: false, reason: "Cannot block localhost or unknown IP." };
  }
  await ensureSecurityTables();
  const safeReason = String(reason || "Blocked by Super Admin").slice(0, 250);
  if (durationMinutes && Number(durationMinutes) > 0) {
    await db.query(
      `INSERT INTO blocked_ips (ip_address, reason, blocked_by, expires_at)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))
       ON DUPLICATE KEY UPDATE reason = VALUES(reason), blocked_by = VALUES(blocked_by), expires_at = VALUES(expires_at)`,
      [cleanIp, safeReason, String(blockedBy).slice(0, 120), Math.floor(Number(durationMinutes))],
    );
  } else {
    await db.query(
      `INSERT INTO blocked_ips (ip_address, reason, blocked_by, expires_at)
       VALUES (?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE reason = VALUES(reason), blocked_by = VALUES(blocked_by), expires_at = NULL`,
      [cleanIp, safeReason, String(blockedBy).slice(0, 120)],
    );
  }
  blockedIpsCache = { set: null, expiresAt: 0 };
  return { ok: true, ip: cleanIp };
};

const unblockIp = async (ip) => {
  const cleanIp = String(ip || "").trim().replace(/^::ffff:/, "");
  await ensureSecurityTables();
  const [result] = await db.query("DELETE FROM blocked_ips WHERE ip_address = ?", [cleanIp]);
  blockedIpsCache = { set: null, expiresAt: 0 };
  return { ok: result.affectedRows > 0, ip: cleanIp };
};

const listBlockedIps = async () => {
  await ensureSecurityTables();
  const [rows] = await db.query(
    `SELECT ip_address, reason, blocked_by, expires_at, created_at
     FROM blocked_ips
     WHERE expires_at IS NULL OR expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 30`,
  );
  return rows;
};

const isLockdownActive = async () => {
  const settings = await getSettings();
  return Boolean(settings.maintenance_lockdown);
};

const shouldThrottleCooldown = (cooldownKey, cooldownMs) => {
  if (!cooldownKey || !cooldownMs) return false;
  const now = Date.now();
  const last = alertCooldowns.get(cooldownKey) || 0;
  if (now - last < cooldownMs) return true;
  alertCooldowns.set(cooldownKey, now);
  if (alertCooldowns.size > 500) {
    for (const [k, ts] of alertCooldowns.entries()) {
      if (now - ts > 10 * 60 * 1000) alertCooldowns.delete(k);
    }
  }
  return false;
};

const SEVERITY_DOT = {
  critical: "🔴",
  warning: "🟡",
  info: "🟢",
};

const recordSecurityEvent = async ({
  eventType,
  severity = "warning",
  req = null,
  ip = null,
  userId = null,
  email = null,
  path = null,
  details = {},
  title = null,
  alertSettingKey = "attack_alerts",
  cooldownKey = null,
  cooldownMs = 60_000,
  includeBlockIpButton = true,
}) => {
  const clientIp = ip || extractClientIp(req);
  const requestPath = path || (req ? `${req.method || "REQ"} ${req.originalUrl || req.url || ""}`.slice(0, 250) : null);
  const userAgent = req ? String(req.headers?.["user-agent"] || "").slice(0, 255) : null;
  const deviceLabel = userAgent ? describeDevice(userAgent) : "Unknown client";

  let eventId = null;
  try {
    await ensureSecurityTables();
    const [result] = await db.query(
      `INSERT INTO security_events
         (event_type, severity, ip_address, user_id, email, request_path, user_agent, details_json, telegram_sent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        String(eventType || "UNKNOWN").slice(0, 64),
        ["info", "warning", "critical"].includes(severity) ? severity : "warning",
        clientIp,
        userId || null,
        email ? String(email).slice(0, 255) : null,
        requestPath,
        userAgent,
        JSON.stringify(details || {}).slice(0, 2000),
      ],
    );
    eventId = result.insertId;
  } catch (err) {
    console.error("Failed to record security event:", err.message);
  }

  try {
    const settings = await getSettings();
    if (alertSettingKey && settings[alertSettingKey] === false) {
      return { eventId, alerted: false, reason: "SETTING_DISABLED" };
    }
    const throttleKey = cooldownKey || `${eventType}:${clientIp}`;
    if (shouldThrottleCooldown(throttleKey, cooldownMs)) {
      return { eventId, alerted: false, reason: "COOLDOWN" };
    }

    const dot = SEVERITY_DOT[severity] || "🟡";
    const heading = title ? telegram.escapeHtml(title) : telegram.escapeHtml(eventType);
    const lines = [
      `${dot} <b>${heading}</b>`,
      ``,
      `• IP: <code>${telegram.escapeHtml(clientIp)}</code>`,
    ];
    if (email) lines.push(`• គណនី: <code>${telegram.escapeHtml(email)}</code>`);
    if (requestPath) lines.push(`• ផ្លូវ: <code>${telegram.escapeHtml(requestPath)}</code>`);
    if (deviceLabel && deviceLabel !== "Unknown client") {
      lines.push(`• ឧបករណ៍: ${telegram.escapeHtml(deviceLabel)}`);
    }
    if (details && typeof details === "object") {
      const summaryEntries = Object.entries(details)
        .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
        .slice(0, 2);
      for (const [k, v] of summaryEntries) {
        lines.push(`• ${telegram.escapeHtml(k)}: ${telegram.escapeHtml(String(v).slice(0, 120))}`);
      }
    }
    lines.push(`• ម៉ោង: ${formatPhnomPenhTime()}`);

    const inlineRow = [];
    if (
      includeBlockIpButton &&
      clientIp &&
      clientIp !== "unknown" &&
      clientIp !== "127.0.0.1" &&
      clientIp !== "::1"
    ) {
      inlineRow.push({
        text: `ប្លុក IP (${clientIp})`,
        callback_data: `block_ip:${clientIp}`,
      });
    }
    inlineRow.push({ text: "មើលប្រវត្តិ", callback_data: "cmd:alerts" });

    const { sent } = await sendToAllAdmins(lines.join("\n"), {
      reply_markup: { inline_keyboard: [inlineRow] },
    });

    if (sent > 0 && eventId) {
      await db.query("UPDATE security_events SET telegram_sent = 1 WHERE id = ?", [eventId]).catch(() => {});
    }
    return { eventId, alerted: sent > 0 };
  } catch (err) {
    console.error("Failed to dispatch Telegram security alert:", err.message);
    return { eventId, alerted: false };
  }
};

// Keep background security alerts alive on Vercel Serverless after res.json() finishes
const runInBackground = (promise) => {
  const safe = Promise.resolve(promise).catch((err) => {
    console.error("triggerSecurityAlert error:", err.message);
  });
  try {
    const vercelCtx = globalThis[Symbol.for("@vercel/request-context")]?.get?.();
    if (typeof vercelCtx?.waitUntil === "function") {
      vercelCtx.waitUntil(safe);
    }
  } catch {
    // Non-Vercel runtime (local Node server)
  }
  return safe;
};

// Fire-and-forget wrapper so security alerts never block or crash user requests
const triggerSecurityAlert = (payload) => runInBackground(recordSecurityEvent(payload));

// ============================================================================
// 1-TAP SUPER ADMIN TELEGRAM LOGIN APPROVAL
// ============================================================================

const shouldRequireTelegramApproval = async () => {
  if (!telegram.isConfigured()) return false;
  const chatIds = await getAdminChatIds();
  if (!chatIds.length) return false;
  const settings = await getSettings();
  return Boolean(settings.admin_login_approval);
};

const createAdminLoginApproval = async ({ req, account, rememberMe = false, deviceId = null }) => {
  await ensureSecurityTables();
  const approvalToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256(approvalToken);
  const ip = extractClientIp(req);
  const userAgent = String(req.headers?.["user-agent"] || "").slice(0, 255);
  const deviceLabel = describeDevice(userAgent);

  const [result] = await db.query(
    `INSERT INTO admin_login_approvals
       (token_hash, user_id, email, ip_address, user_agent, device_label, device_id, remember_me, status, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [
      tokenHash,
      account.id,
      account.email,
      ip,
      userAgent || null,
      deviceLabel,
      deviceId ? String(deviceId).slice(0, 120) : null,
      rememberMe ? 1 : 0,
      APPROVAL_TTL_SECONDS,
    ],
  );
  const approvalId = result.insertId;

  const text = [
    `🔐 <b>ផ្ទៀងផ្ទាត់ការចូល Super Admin</b>`,
    ``,
    `• គណនី: <code>${telegram.escapeHtml(account.email)}</code>`,
    `• ឧបករណ៍: ${telegram.escapeHtml(deviceLabel)}`,
    `• IP: <code>${telegram.escapeHtml(ip)}</code>`,
    `• ម៉ោង: ${formatPhnomPenhTime()} · ផុតកំណត់ 5 នាទី`,
    ``,
    `តើនេះជាបងផ្ទាល់មែនទេ?`,
  ].join("\n");

  const { sent, results } = await sendToAllAdmins(text, {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "អនុញ្ញាត", callback_data: `approve_login:${approvalId}` },
          { text: "បដិសេធ & ប្លុក", callback_data: `deny_login:${approvalId}` },
        ],
      ],
    },
  });

  const firstMsgId = results.find((r) => r?.ok && r.result?.message_id)?.result?.message_id || null;
  if (firstMsgId) {
    await db.query(
      "UPDATE admin_login_approvals SET telegram_message_id = ? WHERE id = ?",
      [firstMsgId, approvalId],
    ).catch(() => {});
  }

  return {
    approvalId,
    approvalToken,
    expiresInSeconds: APPROVAL_TTL_SECONDS,
    deliveredCount: sent,
  };
};

const pollAdminLoginApproval = async (approvalToken) => {
  if (!approvalToken || typeof approvalToken !== "string" || approvalToken.length < 20) {
    return { status: "invalid" };
  }
  await ensureSecurityTables();
  const tokenHash = sha256(approvalToken);
  const [rows] = await db.query(
    `SELECT *, (expires_at <= NOW()) AS is_expired
     FROM admin_login_approvals
     WHERE token_hash = ?
     LIMIT 1`,
    [tokenHash],
  );
  const row = rows[0];
  if (!row) return { status: "invalid" };

  if (row.status === "consumed") return { status: "expired" };
  if (row.status === "denied") return { status: "denied", record: row };
  if (Number(row.is_expired) === 1) {
    if (row.status === "pending") {
      await db.query("UPDATE admin_login_approvals SET status = 'expired' WHERE id = ?", [row.id]).catch(() => {});
    }
    return { status: "expired", record: row };
  }
  if (row.status === "approved") {
    const [consumed] = await db.query(
      "UPDATE admin_login_approvals SET status = 'consumed' WHERE id = ? AND status = 'approved'",
      [row.id],
    );
    if (consumed.affectedRows !== 1) return { status: "expired" };
    return { status: "approved", record: row };
  }
  return { status: "pending", record: row };
};

const decideAdminLoginApproval = async (approvalId, decision, actorLabel = "telegram-admin") => {
  await ensureSecurityTables();
  const [rows] = await db.query(
    `SELECT *, (expires_at <= NOW()) AS is_expired
     FROM admin_login_approvals
     WHERE id = ?
     LIMIT 1`,
    [Number(approvalId)],
  );
  const row = rows[0];
  if (!row) return { ok: false, reason: "NOT_FOUND" };
  if (row.status !== "pending") return { ok: false, reason: "ALREADY_DECIDED", status: row.status, record: row };
  if (Number(row.is_expired) === 1) {
    await db.query("UPDATE admin_login_approvals SET status = 'expired' WHERE id = ?", [row.id]);
    return { ok: false, reason: "EXPIRED", record: row };
  }

  const nextStatus = decision === "approve" ? "approved" : "denied";
  await db.query(
    `UPDATE admin_login_approvals
     SET status = ?, decided_by = ?, decided_at = NOW()
     WHERE id = ? AND status = 'pending'`,
    [nextStatus, String(actorLabel).slice(0, 120), row.id],
  );

  if (nextStatus === "denied") {
    if (row.ip_address) {
      await blockIp(row.ip_address, `Denied Super Admin login (#${row.id})`, actorLabel, 1440).catch(() => {});
    }
    await db.query(
      `INSERT INTO security_events
         (event_type, severity, ip_address, user_id, email, request_path, user_agent, details_json, telegram_sent)
       VALUES ('ADMIN_LOGIN_DENIED', 'critical', ?, ?, ?, 'POST /api/auth/login', ?, ?, 1)`,
      [
        row.ip_address,
        row.user_id,
        row.email,
        row.user_agent,
        JSON.stringify({ approvalId: row.id, decidedBy: actorLabel, ipBlocked24h: true }),
      ],
    ).catch(() => {});
  }

  return { ok: true, status: nextStatus, record: row };
};

const notifyPaymentSuccess = (payload) =>
  runInBackground(
    (async () => {
      const { userName, userEmail, courseTitle, amount, currency = "USD", orderId } = payload || {};
      const settings = await getSettings();
      if (!settings.payment_alerts) return;
      const text = [
        `🟢 <b>ការទូទាត់ Bakong KHQR ជោគជ័យ</b>`,
        ``,
        `• សមាជិក: ${telegram.escapeHtml(userName || "Member")} (<code>${telegram.escapeHtml(userEmail || "-")}</code>)`,
        `• វគ្គសិក្សា: ${telegram.escapeHtml(courseTitle || "-")}`,
        `• ចំនួន: <b>$${telegram.escapeHtml(amount)} ${telegram.escapeHtml(currency)}</b> · #${telegram.escapeHtml(orderId)}`,
        `• ម៉ោង: ${formatPhnomPenhTime()}`,
      ].join("\n");
      await sendToAllAdmins(text);
    })(),
  );

const notifyPendingMentorApproval = async (payload = {}) => {
  if (!telegram.isConfigured()) return { sent: 0 };
  const {
    applicationId,
    fullName,
    email,
    professionalTitle,
    company,
    expertise = [],
    req,
  } = payload;
  if (!applicationId) return { sent: 0 };
  const ip = extractClientIp(req);
  const skillsText = Array.isArray(expertise) && expertise.length
    ? expertise.slice(0, 6).join(", ")
    : "Mentorship";
  const text = [
    `🟡 <b>សំណើគណនីអ្នកណែនាំ 1:1 ថ្មី (Pending Mentor #${telegram.escapeHtml(applicationId)})</b>`,
    ``,
    `• ឈ្មោះ: <b>${telegram.escapeHtml(fullName || "Mentor")}</b>`,
    `• Email: <code>${telegram.escapeHtml(email || "-")}</code>`,
    `• មុខតំណែង: ${telegram.escapeHtml(professionalTitle || "Community Mentor")}${company ? ` @ ${telegram.escapeHtml(company)}` : ""}`,
    `• ជំនាញ: ${telegram.escapeHtml(skillsText)}`,
    `• IP: <code>${telegram.escapeHtml(ip)}</code> · ${formatPhnomPenhTime()}`,
    ``,
    `ចុចប៊ូតុងខាងក្រោមដើម្បីអនុម័តភ្លាមៗ៖`,
  ].join("\n");

  const task = sendToAllAdmins(text, {
    reply_markup: {
      inline_keyboard: [
        [
          { text: `✓ អនុម័ត Mentor #${applicationId}`, callback_data: `approve_mentor:${applicationId}` },
          { text: `✕ បដិសេធ`, callback_data: `reject_mentor:${applicationId}` },
        ],
        [{ text: "🛡 បើកផ្ទាំង Admin", url: `${telegram.getPublicAppUrl()}/admin` }],
      ],
    },
  }).catch(() => ({ sent: 0 }));

  return Promise.race([
    task,
    new Promise((resolve) => setTimeout(() => resolve({ sent: 0, timedOut: true }), 3500)),
  ]);
};

const notifyPendingCompanyApproval = async (payload = {}) => {
  if (!telegram.isConfigured()) return { sent: 0 };
  const {
    companyId,
    fullName,
    email,
    companyName,
    industry,
    location,
    req,
  } = payload;
  if (!companyId) return { sent: 0 };
  const ip = extractClientIp(req);
  const text = [
    `🟡 <b>សំណើគណនីក្រុមហ៊ុនថ្មី (Pending Recruiter #${telegram.escapeHtml(companyId)})</b>`,
    ``,
    `• ក្រុមហ៊ុន: <b>${telegram.escapeHtml(companyName || "Partner Company")}</b>`,
    `• អ្នកតំណាង: ${telegram.escapeHtml(fullName || "Recruiter")}`,
    `• Email: <code>${telegram.escapeHtml(email || "-")}</code>`,
    `• វិស័យ: ${telegram.escapeHtml(industry || "Technology")} · ${telegram.escapeHtml(location || "Phnom Penh")}`,
    `• IP: <code>${telegram.escapeHtml(ip)}</code> · ${formatPhnomPenhTime()}`,
    ``,
    `ចុចប៊ូតុងខាងក្រោមដើម្បីផ្ទៀងផ្ទាត់ភ្លាមៗ៖`,
  ].join("\n");

  const task = sendToAllAdmins(text, {
    reply_markup: {
      inline_keyboard: [
        [
          { text: `✓ អនុម័តក្រុមហ៊ុន #${companyId}`, callback_data: `approve_company:${companyId}` },
          { text: `✕ បដិសេធ`, callback_data: `reject_company:${companyId}` },
        ],
        [{ text: "🛡 បើកផ្ទាំង Admin", url: `${telegram.getPublicAppUrl()}/admin` }],
      ],
    },
  }).catch(() => ({ sent: 0 }));

  return Promise.race([
    task,
    new Promise((resolve) => setTimeout(() => resolve({ sent: 0, timedOut: true }), 3500)),
  ]);
};

const notifyNewUserSignup = (payload) =>
  runInBackground(
    (async () => {
      const { fullName, email, role, req } = payload || {};
      const settings = await getSettings();
      if (!settings.new_user_alerts) return;
      const ip = extractClientIp(req);
      const text = [
        `● <b>សមាជិកថ្មីទើបចុះឈ្មោះ</b>`,
        ``,
        `• ឈ្មោះ: ${telegram.escapeHtml(fullName)} (${telegram.escapeHtml(role)})`,
        `• Email: <code>${telegram.escapeHtml(email)}</code>`,
        `• IP: <code>${telegram.escapeHtml(ip)}</code> · ${formatPhnomPenhTime()}`,
      ].join("\n");
      await sendToAllAdmins(text);
    })(),
  );

// ============================================================================
// MEMBER 1-CLICK TELEGRAM LINKING & PERSONAL NOTIFICATIONS
// ============================================================================

const LINK_TOKEN_TTL_SECONDS = 900; // 15 minutes

const createUserLinkToken = async (userId) => {
  await ensureSecurityTables();
  const rawToken = crypto.randomBytes(18).toString("base64url");
  const tokenHash = sha256(rawToken);
  await db.query(
    "DELETE FROM telegram_link_tokens WHERE user_id = ? OR expires_at <= NOW()",
    [Number(userId)],
  );
  await db.query(
    `INSERT INTO telegram_link_tokens (token_hash, user_id, expires_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [tokenHash, Number(userId), LINK_TOKEN_TTL_SECONDS],
  );
  return { token: rawToken, expiresInSeconds: LINK_TOKEN_TTL_SECONDS };
};

const consumeUserLinkToken = async ({ token, chatId, username, firstName }) => {
  const clean = String(token || "").trim();
  if (!clean || clean.length < 16) return { ok: false, reason: "INVALID" };
  await ensureSecurityTables();
  const tokenHash = sha256(clean);
  const [rows] = await db.query(
    `SELECT user_id, (expires_at <= NOW()) AS is_expired
     FROM telegram_link_tokens
     WHERE token_hash = ?
     LIMIT 1`,
    [tokenHash],
  );
  const row = rows[0];
  if (!row) return { ok: false, reason: "NOT_FOUND" };
  await db.query("DELETE FROM telegram_link_tokens WHERE token_hash = ?", [tokenHash]);
  if (Number(row.is_expired) === 1) return { ok: false, reason: "EXPIRED" };

  const cleanChatId = String(chatId).trim();
  await db.query(
    "DELETE FROM telegram_user_links WHERE chat_id = ? AND user_id != ?",
    [cleanChatId, row.user_id],
  );
  await db.query(
    `INSERT INTO telegram_user_links (user_id, chat_id, username, first_name, notifications_enabled)
     VALUES (?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
       chat_id = VALUES(chat_id),
       username = VALUES(username),
       first_name = VALUES(first_name),
       notifications_enabled = 1`,
    [
      row.user_id,
      cleanChatId,
      username ? String(username).slice(0, 120) : null,
      firstName ? String(firstName).slice(0, 120) : null,
    ],
  );
  const [[user]] = await db.query(
    "SELECT id, full_name, email, role FROM users WHERE id = ? LIMIT 1",
    [row.user_id],
  );
  return { ok: true, user: user || { id: row.user_id } };
};

const getUserTelegramLink = async (userId) => {
  await ensureSecurityTables();
  const [rows] = await db.query(
    `SELECT user_id, chat_id, username, first_name, notifications_enabled, linked_at
     FROM telegram_user_links
     WHERE user_id = ?
     LIMIT 1`,
    [Number(userId)],
  );
  return rows[0] || null;
};

const getUserLinkByChatId = async (chatId) => {
  if (chatId === undefined || chatId === null) return null;
  await ensureSecurityTables();
  const [rows] = await db.query(
    `SELECT l.user_id, l.chat_id, l.username, l.first_name, l.notifications_enabled, l.linked_at,
            u.full_name, u.email, u.role
     FROM telegram_user_links l
     JOIN users u ON u.id = l.user_id
     WHERE l.chat_id = ?
     LIMIT 1`,
    [String(chatId).trim()],
  );
  return rows[0] || null;
};

const setUserTelegramNotifications = async (userId, enabled) => {
  await ensureSecurityTables();
  const [result] = await db.query(
    "UPDATE telegram_user_links SET notifications_enabled = ? WHERE user_id = ?",
    [enabled ? 1 : 0, Number(userId)],
  );
  return result.affectedRows > 0;
};

const unlinkUserTelegram = async (userId) => {
  await ensureSecurityTables();
  const [result] = await db.query(
    "DELETE FROM telegram_user_links WHERE user_id = ?",
    [Number(userId)],
  );
  return result.affectedRows > 0;
};

const unlinkChatTelegram = async (chatId) => {
  await ensureSecurityTables();
  const [result] = await db.query(
    "DELETE FROM telegram_user_links WHERE chat_id = ?",
    [String(chatId).trim()],
  );
  return result.affectedRows > 0;
};

const MEMBER_NOTIF_LABELS = {
  mentorship: "អ្នកណែនាំ 1:1",
  skill_exchange: "ប្តូរជំនាញ (Skill Swap)",
  session: "ថ្នាក់រៀនផ្ទាល់",
  internship: "កម្មសិក្សា & ការងារ",
  forum: "សហគមន៍",
  system: "Smart Community",
};

const notifyLinkedUser = ({ userId, type = "system", title, message = "", link = "/notifications" }) =>
  runInBackground(
    (async () => {
      if (!telegram.isConfigured() || !userId || type === "message") return;
      const record = await getUserTelegramLink(userId);
      if (!record || !Number(record.notifications_enabled)) return;

      const label = MEMBER_NOTIF_LABELS[type] || "Smart Community";
      const safeTitle = telegram.escapeHtml(String(title || label).slice(0, 140));
      const safeMsg = message ? telegram.escapeHtml(String(message).slice(0, 260)) : "";
      const targetUrl = /^https?:\/\//i.test(String(link || ""))
        ? link
        : `${telegram.getPublicAppUrl()}${String(link || "/notifications").startsWith("/") ? link : `/${link}`}`;

      const lines = [
        `● <b>${telegram.escapeHtml(label)}</b>`,
        ``,
        `<b>${safeTitle}</b>`,
      ];
      if (safeMsg) lines.push(safeMsg);

      await telegram.sendMessage(record.chat_id, lines.join("\n"), {
        reply_markup: {
          inline_keyboard: [[{ text: "បើកមើលលើវេបសាយ", url: targetUrl }]],
        },
      });
    })(),
  );

module.exports = {
  DEFAULT_SETTINGS,
  SETTING_META,
  extractClientIp,
  formatPhnomPenhTime,
  ensureSecurityTables,
  getSettings,
  setSetting,
  getAdminChatIds,
  isAuthorizedAdminChat,
  registerAdminChat,
  sendToAllAdmins,
  isIpBlocked,
  blockIp,
  unblockIp,
  listBlockedIps,
  isLockdownActive,
  recordSecurityEvent,
  triggerSecurityAlert,
  shouldRequireTelegramApproval,
  createAdminLoginApproval,
  pollAdminLoginApproval,
  decideAdminLoginApproval,
  notifyPaymentSuccess,
  notifyPendingMentorApproval,
  notifyPendingCompanyApproval,
  notifyNewUserSignup,
  createUserLinkToken,
  consumeUserLinkToken,
  getUserTelegramLink,
  getUserLinkByChatId,
  setUserTelegramNotifications,
  unlinkUserTelegram,
  unlinkChatTelegram,
  notifyLinkedUser,
};
