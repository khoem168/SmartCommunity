const db = require("../config/db");
const {
  createNotification,
  createNotifications,
} = require("../services/notificationDeliveryService");
const securityAlerts = require("../services/securityAlertService");
const { hashPassword, validatePassword } = require("../utils/auth");

const allowedRoles = new Set(["user", "student", "mentor", "recruiter", "admin"]);
const allowedCreatableRoles = new Set(["user", "student", "mentor", "recruiter"]);
const allowedInternshipStatuses = new Set(["open", "closed", "filled"]);
const allowedForumStatuses = new Set(["published", "closed", "hidden"]);
const allowedCourseLevels = new Set(["beginner", "intermediate", "advanced", "all"]);
const allowedCourseCurrencies = new Set(["USD", "KHR"]);

const slugifyTitle = (title = "") =>
  String(title || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 120) || `course-${Date.now()}`;

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());

const logAdminAction = async (
  req,
  action,
  entityType,
  entityId,
  details = null,
) => {
  await db.query(
    `INSERT INTO user_activity_logs
       (user_id, action, entity_type, entity_id, ip_address, user_agent, details)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      req.user.id,
      action,
      entityType,
      entityId || null,
      String(req.headers["x-forwarded-for"] || req.ip || "").slice(0, 45) || null,
      String(req.headers["user-agent"] || "").slice(0, 1000) || null,
      details ? JSON.stringify(details) : null,
    ],
  );
};

const pagination = (query) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  return { page, limit, offset: (page - 1) * limit };
};

const withPagination = (page, limit, total) => ({
  page,
  limit,
  total: Number(total || 0),
  pages: Math.max(1, Math.ceil(Number(total || 0) / limit)),
});

const safeJsonParse = (value) => {
  if (!value) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

// Helper: safely delete a non-admin user inside an open DB transaction.
const deleteUserInTransaction = async (connection, userId) => {
  // Null out non-FK audit/review pointers so parent history stays intact.
  await connection.query("UPDATE users SET suspended_by = NULL WHERE suspended_by = ?", [userId]);
  await connection.query("UPDATE company_profiles SET reviewed_by = NULL WHERE reviewed_by = ?", [userId]);

  // Clean up dynamic security/telegram tables that reference user_id without an FK.
  const optionalStatements = [
    ["DELETE FROM admin_login_approvals WHERE user_id = ?", [userId]],
    ["DELETE FROM telegram_link_tokens WHERE user_id = ?", [userId]],
    ["DELETE FROM telegram_user_links WHERE user_id = ?", [userId]],
    ["UPDATE security_events SET user_id = NULL WHERE user_id = ?", [userId]],
  ];
  for (const [sql, params] of optionalStatements) {
    try {
      await connection.query(sql, params);
    } catch (err) {
      if (err?.code !== "ER_NO_SUCH_TABLE") throw err;
    }
  }

  // Delete user — all 45 DB FKs cascade or set null cleanly.
  const [result] = await connection.query("DELETE FROM users WHERE id = ?", [userId]);
  return result.affectedRows > 0;
};

const getAdminDashboard = async (req, res, next) => {
  try {
    await securityAlerts.ensureSecurityTables();
    const [
      [summary],
      [roleRows],
      [recentActions],
      [pendingMentorsList],
      [pendingCompaniesList],
      maintenanceLockdown,
    ] = await Promise.all([
      db.query(
        `SELECT
          (SELECT COUNT(*) FROM users) AS users,
          (SELECT COUNT(*) FROM users WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)) AS newUsers7d,
          (SELECT COUNT(*) FROM users WHERE is_active = 0) AS suspendedUsers,
          (SELECT COUNT(*) FROM mentor_applications WHERE status = 'pending') AS pendingMentors,
          (SELECT COUNT(*) FROM company_profiles WHERE verification_status = 'pending') AS pendingCompanies,
          (SELECT COUNT(*) FROM internships WHERE status = 'open') AS openInternships,
          (SELECT COUNT(*) FROM internship_applications) AS applications,
          (SELECT COUNT(*) FROM courses) AS courses,
          (SELECT COUNT(*) FROM courses WHERE is_published = 1) AS publishedCourses,
          (SELECT COUNT(*) FROM blocked_ips WHERE expires_at IS NULL OR expires_at > NOW()) AS blockedIps,
          (SELECT COUNT(*) FROM security_events WHERE severity IN ('warning', 'critical') AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) AS securityEvents24h,
          (SELECT COUNT(*) FROM forum_posts) AS forumPosts,
          (SELECT COUNT(*) FROM forum_posts WHERE status = 'hidden') AS hiddenPosts,
          (SELECT COUNT(*) FROM skill_exchanges) AS skillSwaps,
          (SELECT COUNT(*) FROM notifications WHERE is_read = 0) AS unreadNotifications`,
      ),
      db.query("SELECT role, COUNT(*) AS count FROM users GROUP BY role"),
      db.query(
        `SELECT l.id, l.action, l.entity_type AS entityType,
                l.entity_id AS entityId, l.details,
                l.created_at AS createdAt, u.full_name AS adminName
         FROM user_activity_logs l
         JOIN users u ON u.id = l.user_id
         ORDER BY l.created_at DESC LIMIT 10`,
      ),
      db.query(
        `SELECT ma.id, ma.user_id AS userId, u.full_name AS name, u.email,
                ma.professional_title AS professionalTitle, ma.company,
                ma.experience_years AS experienceYears, ma.created_at AS createdAt
         FROM mentor_applications ma
         JOIN users u ON u.id = ma.user_id
         WHERE ma.status = 'pending'
         ORDER BY ma.created_at DESC LIMIT 5`,
      ),
      db.query(
        `SELECT cp.id, cp.name, cp.industry, cp.location,
                cp.created_at AS createdAt,
                owner.full_name AS ownerName, owner.email AS ownerEmail
         FROM company_profiles cp
         JOIN users owner ON owner.id = cp.owner_id
         WHERE cp.verification_status = 'pending'
         ORDER BY cp.created_at DESC LIMIT 5`,
      ),
      securityAlerts.isLockdownActive(),
    ]);

    const roleBreakdown = { student: 0, mentor: 0, recruiter: 0, admin: 0, user: 0 };
    for (const row of roleRows) {
      roleBreakdown[row.role] = Number(row.count || 0);
    }

    return res.json({
      summary: Object.fromEntries(
        Object.entries(summary[0] || {}).map(([key, value]) => [key, Number(value || 0)]),
      ),
      maintenanceLockdown: Boolean(maintenanceLockdown),
      roleBreakdown,
      pendingQueue: {
        mentors: pendingMentorsList,
        companies: pendingCompaniesList,
      },
      recentActions: recentActions.map((row) => ({
        ...row,
        details: safeJsonParse(row.details),
      })),
    });
  } catch (err) {
    return next(err);
  }
};

const listAdminUsers = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const query = String(req.query.q || "").trim();
    const role = String(req.query.role || "");
    const status = String(req.query.status || "");
    const conditions = ["1 = 1"];
    const params = [];
    if (query) {
      conditions.push("(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)");
      params.push(`%${query}%`, `%${query}%`, `%${query}%`);
    }
    if (allowedRoles.has(role)) {
      conditions.push("u.role = ?");
      params.push(role);
    }
    if (status === "active" || status === "suspended") {
      conditions.push("u.is_active = ?");
      params.push(status === "active" ? 1 : 0);
    }
    const where = conditions.join(" AND ");
    const [[countRows], [users]] = await Promise.all([
      db.query(`SELECT COUNT(*) AS total FROM users u WHERE ${where}`, params),
      db.query(
        `SELECT u.id, u.full_name AS fullName, u.email, u.phone, u.role,
                u.profession, u.location, u.avatar_url AS avatarUrl,
                u.is_verified AS isVerified, u.is_active AS isActive,
                u.auth_provider AS authProvider,
                u.suspension_reason AS suspensionReason,
                u.suspended_at AS suspendedAt, u.last_login AS lastLogin,
                u.created_at AS createdAt,
                EXISTS(
                  SELECT 1 FROM user_two_factor tf
                  WHERE tf.user_id = u.id AND tf.enabled_at IS NOT NULL
                ) AS twoFactorEnabled
         FROM users u
         WHERE ${where}
         ORDER BY u.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      ),
    ]);
    return res.json({
      users: users.map((user) => ({
        ...user,
        isVerified: Boolean(user.isVerified),
        isActive: Boolean(user.isActive),
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
      })),
      pagination: withPagination(page, limit, countRows[0]?.total),
    });
  } catch (err) {
    return next(err);
  }
};

const getAdminUserDetail = async (req, res, next) => {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: "Invalid user ID." });
    }
    await securityAlerts.ensureSecurityTables();

    const [[account]] = await db.query(
      `SELECT u.id, u.full_name AS fullName, u.email, u.phone, u.role,
              u.bio, u.avatar_url AS avatarUrl, u.skills, u.profession,
              u.company, u.experience_years AS experienceYears, u.location,
              u.career_goal AS careerGoal, u.is_verified AS isVerified,
              u.is_active AS isActive, u.auth_provider AS authProvider,
              u.suspension_reason AS suspensionReason, u.suspended_at AS suspendedAt,
              u.last_login AS lastLogin, u.created_at AS createdAt,
              EXISTS(
                SELECT 1 FROM user_two_factor tf
                WHERE tf.user_id = u.id AND tf.enabled_at IS NOT NULL
              ) AS twoFactorEnabled,
              EXISTS(
                SELECT 1 FROM telegram_user_links tl
                WHERE tl.user_id = u.id
              ) AS telegramLinked
       FROM users u
       WHERE u.id = ?`,
      [userId],
    );
    if (!account) return res.status(404).json({ error: "User account not found." });

    const [[metrics], [recentActivity]] = await Promise.all([
      db.query(
        `SELECT
          (SELECT COUNT(*) FROM course_enrollments WHERE user_id = ?) AS coursesEnrolled,
          (SELECT COUNT(*) FROM course_certificates WHERE user_id = ?) AS certificates,
          (SELECT COUNT(*) FROM internship_applications WHERE student_id = ?) AS applications,
          (SELECT COUNT(*) FROM skill_exchanges WHERE requester_id = ? OR provider_id = ?) AS skillSwaps,
          (SELECT COUNT(*) FROM mentorships WHERE student_id = ? OR mentor_id = ?) AS mentorships,
          (SELECT COUNT(*) FROM company_profiles WHERE owner_id = ?) AS companiesOwned,
          (SELECT COUNT(*) FROM internships WHERE posted_by = ?) AS internshipsPosted,
          (SELECT COUNT(*) FROM forum_posts WHERE author_id = ?) AS forumPosts`,
        [userId, userId, userId, userId, userId, userId, userId, userId, userId, userId],
      ),
      db.query(
        `SELECT id, action, entity_type AS entityType, entity_id AS entityId,
                ip_address AS ipAddress, details, created_at AS createdAt
         FROM user_activity_logs
         WHERE user_id = ?
         ORDER BY created_at DESC LIMIT 8`,
        [userId],
      ),
    ]);

    return res.json({
      user: {
        ...account,
        isVerified: Boolean(account.isVerified),
        isActive: Boolean(account.isActive),
        twoFactorEnabled: Boolean(account.twoFactorEnabled),
        telegramLinked: Boolean(account.telegramLinked),
        skills: safeJsonParse(account.skills) || account.skills || "",
      },
      metrics: Object.fromEntries(
        Object.entries(metrics[0] || {}).map(([k, v]) => [k, Number(v || 0)]),
      ),
      recentActivity: recentActivity.map((item) => ({
        ...item,
        details: safeJsonParse(item.details),
      })),
    });
  } catch (err) {
    return next(err);
  }
};

const createAdminUser = async (req, res, next) => {
  try {
    const body = req.body || {};
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const role = String(body.role || "student").trim().toLowerCase();
    const isVerified = body.isVerified !== false;

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(400).json({ error: "Full name must be 2 to 100 characters." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (!allowedCreatableRoles.has(role)) {
      return res.status(400).json({ error: "Choose Student, Mentor, Recruiter, or User." });
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const [[existing]] = await db.query("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await hashPassword(password);
    const [result] = await db.query(
      `INSERT INTO users
         (email, password_hash, full_name, role, is_verified, is_active, auth_provider, email_verified_at)
       VALUES (?, ?, ?, ?, ?, 1, 'local', IF(?, NOW(), NULL))`,
      [email, passwordHash, fullName, role, isVerified ? 1 : 0, isVerified ? 1 : 0],
    );

    const newUserId = result.insertId;
    await logAdminAction(req, "admin.user.create", "user", newUserId, {
      email,
      fullName,
      role,
      isVerified,
    });

    return res.status(201).json({
      message: "User account created.",
      user: { id: newUserId, fullName, email, role, isVerified, isActive: true },
    });
  } catch (err) {
    return next(err);
  }
};

const updateAdminUser = async (req, res, next) => {
  try {
    const body = req.body || {};
    const userId = Number(req.params.userId);
    const [[target]] = await db.query(
      "SELECT id, full_name, email, role, is_active, is_verified FROM users WHERE id = ?",
      [userId],
    );
    if (!target) return res.status(404).json({ error: "User account not found." });

    const changes = [];
    const values = [];
    const details = {};
    if (Object.hasOwn(body, "fullName")) {
      const fullName = String(body.fullName || "").trim();
      if (fullName.length < 2 || fullName.length > 100) {
        return res.status(400).json({ error: "Name must be 2 to 100 characters." });
      }
      changes.push("full_name = ?");
      values.push(fullName);
      details.fullName = fullName;
    }
    if (Object.hasOwn(body, "role")) {
      const role = String(body.role);
      if (!allowedRoles.has(role)) {
        return res.status(400).json({ error: "Choose a valid account role." });
      }
      if (userId === req.user.id && role !== "admin") {
        return res.status(400).json({ error: "You cannot remove your own administrator role." });
      }
      if (target.role === "admin" && userId !== req.user.id && role !== "admin") {
        return res.status(403).json({ error: "Another administrator role cannot be changed." });
      }
      changes.push("role = ?");
      values.push(role);
      details.role = { from: target.role, to: role };
    }
    if (Object.hasOwn(body, "isVerified")) {
      changes.push("is_verified = ?, email_verified_at = IF(?, COALESCE(email_verified_at, NOW()), NULL)");
      const verified = body.isVerified ? 1 : 0;
      values.push(verified, verified);
      details.isVerified = Boolean(verified);
    }
    if (Object.hasOwn(body, "isActive")) {
      const isActive = body.isActive ? 1 : 0;
      if (userId === req.user.id && !isActive) {
        return res.status(400).json({ error: "You cannot suspend your own account." });
      }
      if (target.role === "admin" && userId !== req.user.id && !isActive) {
        return res.status(403).json({ error: "Another administrator cannot be suspended." });
      }
      const reason = String(body.suspensionReason || "").trim().slice(0, 500);
      changes.push(
        "is_active = ?, suspension_reason = ?, suspended_at = ?, suspended_by = ?",
      );
      values.push(
        isActive,
        isActive ? null : reason || "Suspended by an administrator.",
        isActive ? null : new Date(),
        isActive ? null : req.user.id,
      );
      details.isActive = Boolean(isActive);
      if (!isActive) details.suspensionReason = reason || "Administrative suspension";
    }
    if (!changes.length) {
      return res.status(400).json({ error: "No user changes were provided." });
    }
    await db.query(`UPDATE users SET ${changes.join(", ")} WHERE id = ?`, [
      ...values,
      userId,
    ]);
    await logAdminAction(req, "admin.user.update", "user", userId, details);
    if (Object.hasOwn(body, "isActive") && body.isActive) {
      await createNotification(req, {
        userId,
        type: "system",
        title: "Account restored",
        message: "Your Smart Community account has been restored by an administrator.",
        link: "/dashboard",
      });
    }
    return res.json({ message: "User account updated." });
  } catch (err) {
    return next(err);
  }
};

const deleteAdminUser = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: "Invalid user ID." });
    }
    if (userId === req.user.id) {
      return res.status(400).json({ error: "You cannot delete your own administrator account." });
    }

    await connection.beginTransaction();
    const [[target]] = await connection.query(
      "SELECT id, full_name, email, role FROM users WHERE id = ? FOR UPDATE",
      [userId],
    );
    if (!target) {
      await connection.rollback();
      return res.status(404).json({ error: "User account not found." });
    }
    if (target.role === "admin") {
      await connection.rollback();
      return res.status(403).json({ error: "Another administrator account cannot be deleted." });
    }

    await deleteUserInTransaction(connection, userId);
    await connection.commit();

    await logAdminAction(req, "admin.user.delete", "user", userId, {
      deletedName: target.full_name,
      deletedEmail: target.email,
      deletedRole: target.role,
    });

    securityAlerts.triggerSecurityAlert({
      eventType: "ADMIN_USER_DELETED",
      severity: "info",
      req,
      userId: req.user.id,
      email: target.email,
      title: "Super Admin បានលុបគណនីអ្នកប្រើប្រាស់",
      details: {
        deletedUser: `${target.full_name} (${target.email})`,
        role: target.role,
        byAdmin: req.user.email,
      },
      alertSettingKey: "admin_login_notify",
      cooldownMs: 0,
    });

    return res.json({
      message: `Account ${target.email} deleted permanently.`,
      deletedId: userId,
    });
  } catch (err) {
    try {
      await connection.rollback();
    } catch {}
    return next(err);
  } finally {
    connection.release();
  }
};

const bulkAdminUsers = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    const action = String(req.body?.action || "").toLowerCase();
    const rawIds = Array.isArray(req.body?.userIds) ? req.body.userIds : [];
    const reason = String(req.body?.reason || "").trim().slice(0, 500);
    const userIds = [...new Set(rawIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, 50);

    if (!["suspend", "activate", "delete"].includes(action)) {
      return res.status(400).json({ error: "Choose suspend, activate, or delete." });
    }
    if (!userIds.length) {
      return res.status(400).json({ error: "Select at least one user account." });
    }

    const placeholders = userIds.map(() => "?").join(",");
    const [targets] = await db.query(
      `SELECT id, full_name, email, role FROM users WHERE id IN (${placeholders})`,
      userIds,
    );

    const eligible = targets.filter((t) => t.id !== req.user.id && t.role !== "admin");
    const skippedCount = userIds.length - eligible.length;

    if (!eligible.length) {
      return res.status(400).json({
        error: "Protected administrator accounts cannot be modified in bulk.",
      });
    }

    await connection.beginTransaction();
    const eligibleIds = eligible.map((t) => t.id);
    const eligiblePlaceholders = eligibleIds.map(() => "?").join(",");

    if (action === "delete") {
      for (const target of eligible) {
        await deleteUserInTransaction(connection, target.id);
      }
    } else if (action === "suspend") {
      await connection.query(
        `UPDATE users
         SET is_active = 0, suspension_reason = ?, suspended_at = NOW(), suspended_by = ?
         WHERE id IN (${eligiblePlaceholders})`,
        [reason || "Bulk suspended by administrator.", req.user.id, ...eligibleIds],
      );
    } else if (action === "activate") {
      await connection.query(
        `UPDATE users
         SET is_active = 1, suspension_reason = NULL, suspended_at = NULL, suspended_by = NULL
         WHERE id IN (${eligiblePlaceholders})`,
        eligibleIds,
      );
    }

    await connection.commit();

    await logAdminAction(req, `admin.users.bulk_${action}`, "user", null, {
      count: eligible.length,
      skippedCount,
      emails: eligible.map((t) => t.email).slice(0, 20),
      ...(action === "suspend" && reason ? { reason } : {}),
    });

    if (action === "delete") {
      securityAlerts.triggerSecurityAlert({
        eventType: "ADMIN_USERS_BULK_DELETED",
        severity: "warning",
        req,
        userId: req.user.id,
        email: req.user.email,
        title: `Super Admin បានលុបគណនីចំនួន ${eligible.length} ព្រមគ្នា`,
        details: {
          count: eligible.length,
          emails: eligible.map((t) => t.email).slice(0, 5).join(", "),
        },
        alertSettingKey: "admin_login_notify",
        cooldownMs: 0,
      });
    }

    return res.json({
      affectedCount: eligible.length,
      skippedCount,
      message: `${eligible.length} user account(s) updated.`,
    });
  } catch (err) {
    try {
      await connection.rollback();
    } catch {}
    return next(err);
  } finally {
    connection.release();
  }
};

const listAdminMentorApplications = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const status = ["pending", "approved", "rejected"].includes(req.query.status)
      ? req.query.status
      : "";
    const where = status ? "WHERE ma.status = ?" : "";
    const params = status ? [status] : [];
    const [[statsRows], [countRows], [applications]] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS total,
                SUM(status = 'pending') AS pending,
                SUM(status = 'approved') AS approved,
                SUM(status = 'rejected') AS rejected
         FROM mentor_applications`,
      ),
      db.query(
        `SELECT COUNT(*) AS total FROM mentor_applications ma ${where}`,
        params,
      ),
      db.query(
        `SELECT ma.id, ma.user_id AS userId, u.full_name AS name, u.email,
                ma.professional_title AS professionalTitle, ma.company,
                ma.expertise, ma.experience_years AS experienceYears,
                ma.motivation, ma.linkedin_url AS linkedinUrl,
                ma.availability, ma.status,
                ma.rejection_reason AS rejectionReason,
                reviewer.full_name AS reviewedBy, ma.reviewed_at AS reviewedAt,
                ma.created_at AS createdAt
         FROM mentor_applications ma
         JOIN users u ON u.id = ma.user_id
         LEFT JOIN users reviewer ON reviewer.id = ma.reviewed_by
         ${where}
         ORDER BY FIELD(ma.status, 'pending', 'approved', 'rejected'), ma.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      ),
    ]);
    return res.json({
      applications: applications.map((app) => {
        let parsedExpertise = app.expertise;
        if (typeof parsedExpertise === "string" && parsedExpertise.trim().startsWith("[")) {
          try {
            const arr = JSON.parse(parsedExpertise);
            if (Array.isArray(arr)) parsedExpertise = arr.join(", ");
          } catch {}
        }
        return { ...app, expertise: parsedExpertise };
      }),
      stats: Object.fromEntries(
        Object.entries(statsRows[0] || {}).map(([key, value]) => [key, Number(value || 0)]),
      ),
      pagination: withPagination(page, limit, countRows[0]?.total),
    });
  } catch (err) {
    return next(err);
  }
};

const reviewAdminMentorApplication = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    const body = req.body || {};
    const status = String(body.status || "");
    const reason = String(body.reason || "").trim().slice(0, 500);
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Choose approved or rejected." });
    }
    if (status === "rejected" && !reason) {
      return res.status(400).json({ error: "Add a rejection reason." });
    }
    await connection.beginTransaction();
    const [[application]] = await connection.query(
      "SELECT id, user_id, status FROM mentor_applications WHERE id = ? FOR UPDATE",
      [req.params.applicationId],
    );
    if (!application) {
      await connection.rollback();
      return res.status(404).json({ error: "Mentor application not found." });
    }
    await connection.query(
      `UPDATE mentor_applications
       SET status = ?, rejection_reason = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [status, status === "rejected" ? reason : null, req.user.id, application.id],
    );
    if (status === "approved") {
      await connection.query(
        "UPDATE users SET role = 'mentor' WHERE id = ? AND role <> 'admin'",
        [application.user_id],
      );
    }
    await connection.commit();
    await logAdminAction(
      req,
      `admin.mentor.${status}`,
      "mentor_application",
      application.id,
      { userId: application.user_id, reason: reason || null },
    );
    await createNotification(req, {
      userId: application.user_id,
      type: "mentorship",
      title: status === "approved" ? "Mentor application approved" : "Mentor application rejected",
      message:
        status === "approved"
          ? "Your verified mentor profile is now active."
          : `Your mentor application was not approved: ${reason}`,
      link: "/mentorship",
    });
    return res.json({ message: `Mentor application ${status}.` });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
};

const listAdminCompanies = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const query = String(req.query.q || "").trim();
    const status = String(req.query.status || "");
    const conditions = ["1 = 1"];
    const params = [];
    if (query) {
      conditions.push("(cp.name LIKE ? OR owner.full_name LIKE ? OR cp.contact_email LIKE ?)");
      params.push(`%${query}%`, `%${query}%`, `%${query}%`);
    }
    if (["pending", "verified", "rejected"].includes(status)) {
      conditions.push("cp.verification_status = ?");
      params.push(status);
    }
    const where = conditions.join(" AND ");
    const [[countRows], [companies]] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS total FROM company_profiles cp
         JOIN users owner ON owner.id = cp.owner_id WHERE ${where}`,
        params,
      ),
      db.query(
        `SELECT cp.id, cp.name, cp.industry, cp.website,
                cp.contact_email AS contactEmail, cp.location,
                cp.company_size AS companySize, cp.logo_url AS logoUrl,
                cp.verification_status AS verificationStatus,
                cp.rejection_reason AS rejectionReason,
                cp.created_at AS createdAt,
                owner.id AS ownerId, owner.full_name AS ownerName,
                owner.email AS ownerEmail,
                (SELECT COUNT(*) FROM internships i WHERE i.company_profile_id = cp.id) AS internshipCount
         FROM company_profiles cp
         JOIN users owner ON owner.id = cp.owner_id
         WHERE ${where}
         ORDER BY FIELD(cp.verification_status, 'pending', 'verified', 'rejected'),
                  cp.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      ),
    ]);
    return res.json({
      companies: companies.map((company) => ({
        ...company,
        internshipCount: Number(company.internshipCount || 0),
      })),
      pagination: withPagination(page, limit, countRows[0]?.total),
    });
  } catch (err) {
    return next(err);
  }
};

const reviewAdminCompany = async (req, res, next) => {
  try {
    const body = req.body || {};
    const status = String(body.status || "");
    const reason = String(body.reason || "").trim().slice(0, 500);
    if (!["pending", "verified", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Choose pending, verified, or rejected." });
    }
    if (status === "rejected" && !reason) {
      return res.status(400).json({ error: "Add a rejection reason." });
    }
    const [[company]] = await db.query(
      "SELECT id, owner_id, name FROM company_profiles WHERE id = ?",
      [req.params.companyId],
    );
    if (!company) return res.status(404).json({ error: "Company not found." });
    await db.query(
      `UPDATE company_profiles
       SET verification_status = ?, is_verified = ?, rejection_reason = ?,
           reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [
        status,
        status === "verified" ? 1 : 0,
        status === "rejected" ? reason : null,
        req.user.id,
        company.id,
      ],
    );
    await logAdminAction(req, `admin.company.${status}`, "company", company.id, {
      name: company.name,
      reason: reason || null,
    });
    await createNotification(req, {
      userId: company.owner_id,
      type: "internship",
      title: `Company profile ${status}`,
      message:
        status === "rejected"
          ? `${company.name} was not verified: ${reason}`
          : `${company.name} is now ${status}.`,
      link: "/applications",
    });
    return res.json({ message: `Company marked ${status}.` });
  } catch (err) {
    return next(err);
  }
};

const deleteAdminCompany = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    const companyId = Number(req.params.companyId);
    await connection.beginTransaction();
    const [[company]] = await connection.query(
      "SELECT id, name, owner_id FROM company_profiles WHERE id = ? FOR UPDATE",
      [companyId],
    );
    if (!company) {
      await connection.rollback();
      return res.status(404).json({ error: "Company not found." });
    }
    await connection.query(
      "UPDATE internships SET company_profile_id = NULL WHERE company_profile_id = ?",
      [companyId],
    );
    await connection.query("DELETE FROM company_profiles WHERE id = ?", [companyId]);
    await connection.commit();

    await logAdminAction(req, "admin.company.delete", "company", companyId, {
      name: company.name,
      ownerId: company.owner_id,
    });
    return res.json({ message: `Company ${company.name} deleted.` });
  } catch (err) {
    try {
      await connection.rollback();
    } catch {}
    return next(err);
  } finally {
    connection.release();
  }
};

const listAdminInternships = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const query = String(req.query.q || "").trim();
    const status = String(req.query.status || "");
    const conditions = ["1 = 1"];
    const params = [];
    if (query) {
      conditions.push("(i.title LIKE ? OR i.company LIKE ?)");
      params.push(`%${query}%`, `%${query}%`);
    }
    if (allowedInternshipStatuses.has(status)) {
      conditions.push("i.status = ?");
      params.push(status);
    }
    const where = conditions.join(" AND ");
    const [[countRows], [internships]] = await Promise.all([
      db.query(`SELECT COUNT(*) AS total FROM internships i WHERE ${where}`, params),
      db.query(
        `SELECT i.id, i.title, i.company, i.category, i.location,
                i.internship_type AS internshipType, i.status,
                i.openings, i.application_deadline AS applicationDeadline,
                i.created_at AS createdAt, u.full_name AS postedBy,
                (SELECT COUNT(*) FROM internship_applications ia WHERE ia.internship_id = i.id) AS applicationCount
         FROM internships i
         LEFT JOIN users u ON u.id = i.posted_by
         WHERE ${where}
         ORDER BY i.created_at DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      ),
    ]);
    return res.json({
      internships: internships.map((item) => ({
        ...item,
        applicationCount: Number(item.applicationCount || 0),
      })),
      pagination: withPagination(page, limit, countRows[0]?.total),
    });
  } catch (err) {
    return next(err);
  }
};

const updateAdminInternship = async (req, res, next) => {
  try {
    const status = String(req.body?.status || "");
    if (!allowedInternshipStatuses.has(status)) {
      return res.status(400).json({ error: "Choose open, closed, or filled." });
    }
    const [[internship]] = await db.query(
      "SELECT id, title, status, posted_by FROM internships WHERE id = ?",
      [req.params.internshipId],
    );
    if (!internship) return res.status(404).json({ error: "Internship not found." });
    await db.query("UPDATE internships SET status = ? WHERE id = ?", [
      status,
      internship.id,
    ]);
    await logAdminAction(req, "admin.internship.status", "internship", internship.id, {
      title: internship.title,
      from: internship.status,
      to: status,
    });
    if (internship.posted_by) {
      await createNotification(req, {
        userId: internship.posted_by,
        type: "internship",
        title: "Internship status updated by administrator",
        message: `${internship.title} is now ${status}.`,
        link: "/applications",
      });
    }
    return res.json({ message: `Internship marked ${status}.` });
  } catch (err) {
    return next(err);
  }
};

const deleteAdminInternship = async (req, res, next) => {
  try {
    const internshipId = Number(req.params.internshipId);
    const [[internship]] = await db.query(
      "SELECT id, title, company FROM internships WHERE id = ?",
      [internshipId],
    );
    if (!internship) return res.status(404).json({ error: "Internship not found." });

    await db.query("DELETE FROM internships WHERE id = ?", [internshipId]);
    await logAdminAction(req, "admin.internship.delete", "internship", internshipId, {
      title: internship.title,
      company: internship.company,
    });
    return res.json({ message: `Internship "${internship.title}" deleted.` });
  } catch (err) {
    return next(err);
  }
};

const listAdminCourses = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const query = String(req.query.q || "").trim();
    const level = String(req.query.level || "");
    const published = String(req.query.published || "");
    const conditions = ["1 = 1"];
    const params = [];

    if (query) {
      conditions.push("(c.title LIKE ? OR c.category LIKE ? OR c.instructor_name LIKE ?)");
      params.push(`%${query}%`, `%${query}%`, `%${query}%`);
    }
    if (allowedCourseLevels.has(level)) {
      conditions.push("c.level = ?");
      params.push(level);
    }
    if (published === "published" || published === "draft") {
      conditions.push("c.is_published = ?");
      params.push(published === "published" ? 1 : 0);
    }

    const where = conditions.join(" AND ");
    const [[countRows], [courses]] = await Promise.all([
      db.query(`SELECT COUNT(*) AS total FROM courses c WHERE ${where}`, params),
      db.query(
        `SELECT c.id, c.slug, c.title, c.description, c.category, c.level,
                c.instructor_name AS instructorName, c.price, c.currency,
                c.duration_text AS durationText, c.sort_order AS sortOrder,
                c.is_published AS isPublished, c.created_at AS createdAt,
                (SELECT COUNT(*) FROM course_lessons cl WHERE cl.course_id = c.id) AS lessonCount,
                (SELECT COUNT(*) FROM course_enrollments ce WHERE ce.course_id = c.id) AS enrollmentCount
         FROM courses c
         WHERE ${where}
         ORDER BY c.sort_order ASC, c.id ASC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      ),
    ]);

    return res.json({
      courses: courses.map((c) => ({
        ...c,
        price: Number(c.price || 0),
        isPublished: Boolean(c.isPublished),
        lessonCount: Number(c.lessonCount || 0),
        enrollmentCount: Number(c.enrollmentCount || 0),
      })),
      pagination: withPagination(page, limit, countRows[0]?.total),
    });
  } catch (err) {
    return next(err);
  }
};

const createAdminCourse = async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = String(body.title || "").trim();
    const category = String(body.category || "Web Development").trim().slice(0, 100);
    const instructorName = String(body.instructorName || req.user.fullName || "Smart Community Instructor")
      .trim()
      .slice(0, 160);
    const level = String(body.level || "beginner").toLowerCase();
    const price = Number(body.price ?? 0);
    const currency = String(body.currency || "USD").toUpperCase();
    const durationText = String(body.durationText || "").trim().slice(0, 80) || null;
    const description = String(body.description || "").trim();
    const isPublished = body.isPublished === undefined ? 1 : body.isPublished ? 1 : 0;

    if (title.length < 3 || title.length > 220) {
      return res.status(400).json({ error: "Course title must be 3 to 220 characters." });
    }
    if (!allowedCourseLevels.has(level)) {
      return res.status(400).json({ error: "Invalid course level." });
    }
    if (!Number.isFinite(price) || price < 0 || price > 100000) {
      return res.status(400).json({ error: "Invalid course price." });
    }
    if (!allowedCourseCurrencies.has(currency)) {
      return res.status(400).json({ error: "Choose USD or KHR." });
    }
    if (description.length < 10) {
      return res.status(400).json({ error: "Course description must be at least 10 characters." });
    }

    const baseSlug = slugifyTitle(title);
    const [[existingSlug]] = await db.query("SELECT id FROM courses WHERE slug = ? LIMIT 1", [baseSlug]);
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

    const [[orderRow]] = await db.query("SELECT COALESCE(MAX(sort_order), 0) AS maxOrder FROM courses");
    const nextOrder = Number(orderRow?.maxOrder || 0) + 1;

    const [result] = await db.query(
      `INSERT INTO courses
         (slug, title, description, category, level, instructor_name, price, currency, duration_text, sort_order, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [slug, title, description, category, level, instructorName, price, currency, durationText, nextOrder, isPublished],
    );

    await logAdminAction(req, "admin.course.create", "course", result.insertId, {
      title,
      category,
      level,
      price,
      currency,
      isPublished: Boolean(isPublished),
    });

    return res.status(201).json({
      id: result.insertId,
      slug,
      message: `Course "${title}" created.`,
    });
  } catch (err) {
    return next(err);
  }
};

const updateAdminCourse = async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId);
    const body = req.body || {};
    const [[course]] = await db.query(
      "SELECT id, title, price, is_published FROM courses WHERE id = ?",
      [courseId],
    );
    if (!course) return res.status(404).json({ error: "Course not found." });

    const changes = [];
    const values = [];
    const details = {};

    if (Object.hasOwn(body, "title")) {
      const title = String(body.title || "").trim();
      if (title.length < 3 || title.length > 220) {
        return res.status(400).json({ error: "Title must be 3 to 220 characters." });
      }
      changes.push("title = ?");
      values.push(title);
      details.title = title;
    }
    if (Object.hasOwn(body, "category")) {
      const category = String(body.category || "").trim().slice(0, 100);
      if (category) {
        changes.push("category = ?");
        values.push(category);
        details.category = category;
      }
    }
    if (Object.hasOwn(body, "instructorName")) {
      const instructorName = String(body.instructorName || "").trim().slice(0, 160);
      if (instructorName) {
        changes.push("instructor_name = ?");
        values.push(instructorName);
        details.instructorName = instructorName;
      }
    }
    if (Object.hasOwn(body, "level")) {
      const level = String(body.level || "").toLowerCase();
      if (!allowedCourseLevels.has(level)) {
        return res.status(400).json({ error: "Invalid course level." });
      }
      changes.push("level = ?");
      values.push(level);
      details.level = level;
    }
    if (Object.hasOwn(body, "price")) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price < 0 || price > 100000) {
        return res.status(400).json({ error: "Invalid course price." });
      }
      changes.push("price = ?");
      values.push(price);
      details.price = price;
    }
    if (Object.hasOwn(body, "currency")) {
      const currency = String(body.currency || "USD").toUpperCase();
      if (!allowedCourseCurrencies.has(currency)) {
        return res.status(400).json({ error: "Choose USD or KHR." });
      }
      changes.push("currency = ?");
      values.push(currency);
      details.currency = currency;
    }
    if (Object.hasOwn(body, "durationText")) {
      changes.push("duration_text = ?");
      values.push(String(body.durationText || "").trim().slice(0, 80) || null);
    }
    if (Object.hasOwn(body, "description")) {
      const description = String(body.description || "").trim();
      if (description.length >= 10) {
        changes.push("description = ?");
        values.push(description);
      }
    }
    if (Object.hasOwn(body, "isPublished")) {
      const isPublished = body.isPublished ? 1 : 0;
      changes.push("is_published = ?");
      values.push(isPublished);
      details.isPublished = Boolean(isPublished);
    }

    if (!changes.length) {
      return res.status(400).json({ error: "No course changes were provided." });
    }

    await db.query(`UPDATE courses SET ${changes.join(", ")} WHERE id = ?`, [
      ...values,
      courseId,
    ]);
    await logAdminAction(req, "admin.course.update", "course", courseId, {
      title: details.title || course.title,
      ...details,
    });

    return res.json({ message: "Course updated." });
  } catch (err) {
    return next(err);
  }
};

const deleteAdminCourse = async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId);
    const [[course]] = await db.query("SELECT id, title FROM courses WHERE id = ?", [courseId]);
    if (!course) return res.status(404).json({ error: "Course not found." });

    await db.query("DELETE FROM courses WHERE id = ?", [courseId]);
    await logAdminAction(req, "admin.course.delete", "course", courseId, {
      title: course.title,
    });
    return res.json({ message: `Course "${course.title}" deleted.` });
  } catch (err) {
    return next(err);
  }
};

const getAdminSecurityOverview = async (req, res, next) => {
  try {
    await securityAlerts.ensureSecurityTables();
    const [blockedIps, [recentEvents], [statsRows]] = await Promise.all([
      securityAlerts.listBlockedIps(),
      db.query(
        `SELECT id, event_type AS eventType, severity, ip_address AS ipAddress,
                user_id AS userId, email, request_path AS requestPath,
                user_agent AS userAgent, details_json AS details,
                telegram_sent AS telegramSent, created_at AS createdAt
         FROM security_events
         ORDER BY created_at DESC LIMIT 30`,
      ),
      db.query(
        `SELECT
          (SELECT COUNT(*) FROM blocked_ips WHERE expires_at IS NULL OR expires_at > NOW()) AS blockedCount,
          (SELECT COUNT(*) FROM security_events WHERE severity = 'critical' AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) AS critical24h,
          (SELECT COUNT(*) FROM security_events WHERE severity = 'warning' AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) AS warning24h,
          (SELECT COUNT(*) FROM security_events) AS totalEvents`,
      ),
    ]);

    return res.json({
      blockedIps: blockedIps.map((row) => ({
        ipAddress: row.ip_address,
        reason: row.reason,
        blockedBy: row.blocked_by,
        expiresAt: row.expires_at,
        createdAt: row.created_at,
      })),
      recentEvents: recentEvents.map((row) => ({
        ...row,
        telegramSent: Boolean(row.telegramSent),
        details: safeJsonParse(row.details),
      })),
      stats: Object.fromEntries(
        Object.entries(statsRows[0] || {}).map(([k, v]) => [k, Number(v || 0)]),
      ),
    });
  } catch (err) {
    return next(err);
  }
};

const blockAdminIp = async (req, res, next) => {
  try {
    const ip = String(req.body?.ipAddress || "").trim().slice(0, 64);
    const reason = String(req.body?.reason || "Blocked via Super Admin Security Center").trim().slice(0, 250);
    const durationHours = Number(req.body?.durationHours ?? 24);

    if (!ip || !/^[0-9a-fA-F:.]{3,64}$/.test(ip)) {
      return res.status(400).json({ error: "Enter a valid IPv4 or IPv6 address." });
    }
    const myIp = securityAlerts.extractClientIp(req);
    if (ip === myIp) {
      return res.status(400).json({ error: "You cannot block your own current IP address." });
    }

    const durationMinutes = Number.isFinite(durationHours) && durationHours > 0
      ? Math.round(durationHours * 60)
      : null;

    const result = await securityAlerts.blockIp(
      ip,
      reason,
      `admin:${req.user.email}`,
      durationMinutes,
    );
    if (!result?.ok) {
      return res.status(400).json({ error: result?.reason || "Unable to block this IP." });
    }
    await logAdminAction(req, "admin.security.block_ip", "ip", null, {
      ipAddress: ip,
      reason,
      durationHours: durationMinutes ? durationHours : "permanent",
    });

    return res.status(201).json({ message: `IP ${ip} blocked.` });
  } catch (err) {
    return next(err);
  }
};

const unblockAdminIp = async (req, res, next) => {
  try {
    const ip = decodeURIComponent(String(req.params.ip || "")).trim();
    if (!ip) return res.status(400).json({ error: "IP address required." });
    await securityAlerts.unblockIp(ip);
    await logAdminAction(req, "admin.security.unblock_ip", "ip", null, { ipAddress: ip });
    return res.json({ message: `IP ${ip} unblocked.` });
  } catch (err) {
    return next(err);
  }
};

const sendAdminBroadcast = async (req, res, next) => {
  try {
    const targetRole = String(req.body?.targetRole || "all").toLowerCase();
    const title = String(req.body?.title || "").trim().slice(0, 180);
    const message = String(req.body?.message || "").trim().slice(0, 1200);
    const rawLink = String(req.body?.link || "/notifications").trim();
    const link = rawLink.startsWith("/") ? rawLink.slice(0, 200) : "/notifications";

    if (!["all", "student", "mentor", "recruiter"].includes(targetRole)) {
      return res.status(400).json({ error: "Choose a valid audience." });
    }
    if (title.length < 3) {
      return res.status(400).json({ error: "Announcement title must be at least 3 characters." });
    }
    if (message.length < 5) {
      return res.status(400).json({ error: "Announcement message must be at least 5 characters." });
    }

    const where =
      targetRole === "all"
        ? "WHERE is_active = 1"
        : "WHERE is_active = 1 AND role = ?";
    const params = targetRole === "all" ? [] : [targetRole];
    const [recipients] = await db.query(`SELECT id FROM users ${where}`, params);
    const userIds = recipients.map((r) => r.id);

    if (userIds.length > 0) {
      await createNotifications(req, userIds, {
        type: "system",
        title,
        message,
        link,
        metadata: { broadcast: true, targetRole, sentBy: req.user.id },
      });
    }

    await logAdminAction(req, "admin.broadcast.send", "broadcast", null, {
      targetRole,
      title,
      recipientCount: userIds.length,
    });

    return res.json({
      recipientCount: userIds.length,
      message: `Announcement sent to ${userIds.length} active member(s).`,
    });
  } catch (err) {
    return next(err);
  }
};

const listAdminForumPosts = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const query = String(req.query.q || "").trim();
    const status = String(req.query.status || "").toLowerCase();
    const conditions = ["1 = 1"];
    const params = [];

    if (query) {
      conditions.push("(fp.title LIKE ? OR fp.body LIKE ? OR u.full_name LIKE ?)");
      params.push(`%${query}%`, `%${query}%`, `%${query}%`);
    }
    if (allowedForumStatuses.has(status)) {
      conditions.push("fp.status = ?");
      params.push(status);
    }

    const where = conditions.join(" AND ");
    const [[countRows], [posts]] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS total
         FROM forum_posts fp
         JOIN users u ON u.id = fp.author_id
         WHERE ${where}`,
        params,
      ),
      db.query(
        `SELECT fp.id, fp.title, fp.post_type AS postType, fp.status,
                fp.views_count AS viewsCount, fp.created_at AS createdAt,
                u.id AS authorId, u.full_name AS authorName, u.email AS authorEmail,
                fc.name AS categoryName,
                ((SELECT COUNT(*) FROM forum_answers fa WHERE fa.post_id = fp.id) +
                 (SELECT COUNT(*) FROM forum_comments fc2 WHERE fc2.post_id = fp.id)) AS replyCount
         FROM forum_posts fp
         JOIN users u ON u.id = fp.author_id
         LEFT JOIN forum_categories fc ON fc.id = fp.category_id
         WHERE ${where}
         ORDER BY fp.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      ),
    ]);

    return res.json({
      posts: posts.map((p) => ({
        ...p,
        viewsCount: Number(p.viewsCount || 0),
        replyCount: Number(p.replyCount || 0),
      })),
      pagination: withPagination(page, limit, countRows[0]?.total),
    });
  } catch (err) {
    return next(err);
  }
};

const updateAdminForumPost = async (req, res, next) => {
  try {
    const postId = Number(req.params.postId);
    const status = String(req.body?.status || "").toLowerCase();
    if (!allowedForumStatuses.has(status)) {
      return res.status(400).json({ error: "Choose published, closed, or hidden." });
    }
    const [[post]] = await db.query(
      "SELECT id, title, status FROM forum_posts WHERE id = ?",
      [postId],
    );
    if (!post) return res.status(404).json({ error: "Forum post not found." });

    await db.query("UPDATE forum_posts SET status = ? WHERE id = ?", [status, postId]);
    await logAdminAction(req, "admin.forum.status", "forum_post", postId, {
      title: post.title,
      from: post.status,
      to: status,
    });
    return res.json({ message: `Forum post marked ${status}.` });
  } catch (err) {
    return next(err);
  }
};

const deleteAdminForumPost = async (req, res, next) => {
  try {
    const postId = Number(req.params.postId);
    const [[post]] = await db.query(
      "SELECT id, title FROM forum_posts WHERE id = ?",
      [postId],
    );
    if (!post) return res.status(404).json({ error: "Forum post not found." });

    await db.query("DELETE FROM forum_posts WHERE id = ?", [postId]);
    await logAdminAction(req, "admin.forum.delete", "forum_post", postId, {
      title: post.title,
    });
    return res.json({ message: `Forum post "${post.title}" deleted.` });
  } catch (err) {
    return next(err);
  }
};

const listAdminAuditLogs = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const query = String(req.query.q || "").trim();
    const actionPrefix = String(req.query.action || "").trim();
    const conditions = ["1 = 1"];
    const params = [];

    if (query) {
      conditions.push("(u.full_name LIKE ? OR u.email LIKE ? OR l.action LIKE ? OR l.details LIKE ?)");
      params.push(`%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`);
    }
    if (actionPrefix) {
      conditions.push("l.action LIKE ?");
      params.push(`${actionPrefix}%`);
    }

    const where = conditions.join(" AND ");
    const [[countRows], [logs]] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS total
         FROM user_activity_logs l
         JOIN users u ON u.id = l.user_id
         WHERE ${where}`,
        params,
      ),
      db.query(
        `SELECT l.id, l.action, l.entity_type AS entityType,
                l.entity_id AS entityId, l.ip_address AS ipAddress,
                l.details, l.created_at AS createdAt,
                u.full_name AS adminName, u.email AS adminEmail
         FROM user_activity_logs l
         JOIN users u ON u.id = l.user_id
         WHERE ${where}
         ORDER BY l.created_at DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      ),
    ]);
    return res.json({
      logs: logs.map((row) => ({
        ...row,
        details: safeJsonParse(row.details),
      })),
      pagination: withPagination(page, limit, countRows[0]?.total),
    });
  } catch (err) {
    return next(err);
  }
};

const csvCell = (value) => {
  let text =
    value === null || value === undefined
      ? ""
      : value instanceof Date
        ? value.toISOString()
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};

const exportAdminReport = async (req, res, next) => {
  try {
    const report = String(req.params.report);
    const reports = {
      users: `SELECT id, full_name, email, role, is_verified, is_active,
                     last_login, created_at FROM users ORDER BY created_at DESC`,
      mentors: `SELECT ma.id, u.full_name, u.email, ma.professional_title,
                       ma.company, ma.experience_years, ma.status,
                       ma.reviewed_at, ma.created_at
                FROM mentor_applications ma JOIN users u ON u.id = ma.user_id
                ORDER BY ma.created_at DESC`,
      internships: `SELECT id, title, company, category, location,
                           internship_type, openings, status,
                           application_deadline, created_at
                    FROM internships ORDER BY created_at DESC`,
      applications: `SELECT ia.id, u.full_name AS student, u.email,
                            i.title AS internship, i.company, ia.status,
                            ia.applied_at, ia.reviewed_at
                     FROM internship_applications ia
                     JOIN users u ON u.id = ia.student_id
                     JOIN internships i ON i.id = ia.internship_id
                     ORDER BY ia.applied_at DESC`,
      companies: `SELECT cp.id, cp.name, owner.full_name AS owner,
                         cp.contact_email, cp.industry, cp.location,
                         cp.company_size, cp.verification_status, cp.created_at
                  FROM company_profiles cp
                  JOIN users owner ON owner.id = cp.owner_id
                  ORDER BY cp.created_at DESC`,
      courses: `SELECT id, slug, title, category, level, instructor_name,
                       price, currency, is_published, created_at
                FROM courses ORDER BY sort_order ASC, id ASC`,
      audit: `SELECT l.id, u.full_name AS administrator, l.action,
                     l.entity_type, l.entity_id, l.ip_address,
                     l.details, l.created_at
              FROM user_activity_logs l JOIN users u ON u.id = l.user_id
              ORDER BY l.created_at DESC`,
    };
    if (!Object.hasOwn(reports, report)) {
      return res.status(404).json({ error: "Report type not found." });
    }
    const [rows, fields] = await db.query(reports[report]);
    const headers = fields.map((field) => field.name);
    const csv = [
      headers.map(csvCell).join(","),
      ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(",")),
    ].join("\r\n");
    await logAdminAction(req, "admin.report.export", "report", null, {
      report,
      rows: rows.length,
    });
    const date = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="smart-community-${report}-${date}.csv"`,
    );
    return res.send(`\uFEFF${csv}`);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  blockAdminIp,
  bulkAdminUsers,
  createAdminCourse,
  createAdminUser,
  deleteAdminCompany,
  deleteAdminCourse,
  deleteAdminForumPost,
  deleteAdminInternship,
  deleteAdminUser,
  exportAdminReport,
  getAdminDashboard,
  getAdminSecurityOverview,
  getAdminUserDetail,
  listAdminAuditLogs,
  listAdminCompanies,
  listAdminCourses,
  listAdminForumPosts,
  listAdminInternships,
  listAdminMentorApplications,
  listAdminUsers,
  reviewAdminCompany,
  reviewAdminMentorApplication,
  sendAdminBroadcast,
  unblockAdminIp,
  updateAdminCourse,
  updateAdminForumPost,
  updateAdminInternship,
  updateAdminUser,
};
