const db = require("../config/db");
const { sanitizeUser, verifyToken } = require("../utils/auth");

const selectUser = `
  SELECT id, email, full_name, phone, role, bio, avatar_url, skills, profession,
         company, experience_years, location, github_url, linkedin_url, career_goal,
         interested_skills, is_verified, is_active, auth_provider, created_at,
         (SELECT ma.status FROM mentor_applications ma WHERE ma.user_id = users.id ORDER BY ma.created_at DESC LIMIT 1) AS mentor_verification_status,
         (SELECT CASE WHEN cp.is_verified = 1 OR cp.verification_status = 'verified' THEN 'verified' ELSE COALESCE(cp.verification_status, 'pending') END FROM company_profiles cp WHERE cp.owner_id = users.id LIMIT 1) AS company_verification_status
  FROM users
  WHERE id = ? AND is_active = 1
`;

const USER_CACHE_TTL_MS = 12_000;
const userCache = new Map();

const loadAuthUser = async (userId) => {
  const key = String(userId);
  const now = Date.now();
  const cached = userCache.get(key);
  if (cached && now < cached.expiresAt) {
    return cached.user;
  }
  const [rows] = await db.query(selectUser, [userId]);
  const user = sanitizeUser(rows[0]);
  if (user) {
    if (userCache.size > 400) userCache.clear();
    userCache.set(key, { user, expiresAt: now + USER_CACHE_TTL_MS });
  } else {
    userCache.delete(key);
  }
  return user;
};

const invalidateUserCache = (userId) => {
  if (userId === undefined || userId === null) {
    userCache.clear();
  } else {
    userCache.delete(String(userId));
  }
};

const requireAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    const payload = verifyToken(token);

    if (!payload?.sub) {
      return res.status(401).json({ error: "Please login to continue." });
    }

    const user = await loadAuthUser(payload.sub);

    if (!user) {
      return res.status(401).json({ error: "Your account could not be found." });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return next();
    const payload = verifyToken(token);
    if (!payload?.sub) return next();
    req.user = (await loadAuthUser(payload.sub)) || null;
    return next();
  } catch {
    return next();
  }
};

const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ error: "You do not have access to this action." });
    }

    return next();
  };

const requireVerifiedCompany = async (req, res, next) => {
  if (req.user?.role === "admin") return next();

  if (req.user?.role !== "recruiter") {
    return res.status(403).json({ error: "Only recruiters can perform this action." });
  }

  const [rows] = await db.query(
    "SELECT id, name, verification_status, is_verified FROM company_profiles WHERE owner_id = ?",
    [req.user.id],
  );
  const company = rows[0];

  if (!company) {
    return res.status(403).json({
      error: "Please complete your company profile before posting jobs.",
      code: "COMPANY_PROFILE_REQUIRED",
    });
  }

  const isVerified = Boolean(company.is_verified) || company.verification_status === "verified";
  if (!isVerified) {
    return res.status(403).json({
      error: "Your company account is pending verification by an administrator.",
      code: "COMPANY_NOT_VERIFIED",
      verificationStatus: company.verification_status || "pending",
    });
  }

  req.company = company;
  return next();
};

const requireVerifiedMentor = async (req, res, next) => {
  if (req.user?.role === "admin") return next();

  if (req.user?.role !== "mentor") {
    return res.status(403).json({
      error: "Only verified mentors can perform this action.",
      code: "MENTOR_ROLE_REQUIRED",
    });
  }

  const [rows] = await db.query(
    "SELECT status FROM mentor_applications WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
    [req.user.id],
  );
  const application = rows[0];
  if (application && application.status !== "approved") {
    return res.status(403).json({
      error: "Your mentor account is pending administrator verification.",
      code: "MENTOR_NOT_VERIFIED",
      verificationStatus: application.status,
    });
  }

  return next();
};

module.exports = {
  invalidateUserCache,
  optionalAuth,
  requireAuth,
  requireRole,
  requireVerifiedCompany,
  requireVerifiedMentor,
};
