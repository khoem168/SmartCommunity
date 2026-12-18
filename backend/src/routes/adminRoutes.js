const express = require("express");
const { getAdminOverview } = require("../controllers/platformController");
const { getAdminAnalytics } = require("../controllers/analyticsController");
const {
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
} = require("../controllers/adminController");
const { requireAuth, requireRole } = require("../middleware/auth");
const { adminReset, requireAdminTwoFactor } = require("../controllers/twoFactorController");

const router = express.Router();

router.use(requireAuth, requireRole("admin"), requireAdminTwoFactor);
router.get("/overview", getAdminOverview);
router.get("/dashboard", getAdminDashboard);
router.get("/analytics", getAdminAnalytics);

// User management (CRUD + bulk + detail + 2FA reset)
router.get("/users", listAdminUsers);
router.post("/users", createAdminUser);
router.post("/users/bulk", bulkAdminUsers);
router.get("/users/:userId", getAdminUserDetail);
router.patch("/users/:userId", updateAdminUser);
router.delete("/users/:userId", deleteAdminUser);
router.post("/users/:userId/two-factor/reset", adminReset);

// Mentor applications
router.get("/mentor-applications", listAdminMentorApplications);
router.patch(
  "/mentor-applications/:applicationId",
  reviewAdminMentorApplication,
);

// Companies
router.get("/companies", listAdminCompanies);
router.patch("/companies/:companyId", reviewAdminCompany);
router.delete("/companies/:companyId", deleteAdminCompany);

// Internships / Jobs
router.get("/internships", listAdminInternships);
router.patch("/internships/:internshipId", updateAdminInternship);
router.delete("/internships/:internshipId", deleteAdminInternship);

// Courses
router.get("/courses", listAdminCourses);
router.post("/courses", createAdminCourse);
router.patch("/courses/:courseId", updateAdminCourse);
router.delete("/courses/:courseId", deleteAdminCourse);

// Forum moderation
router.get("/forum-posts", listAdminForumPosts);
router.patch("/forum-posts/:postId", updateAdminForumPost);
router.delete("/forum-posts/:postId", deleteAdminForumPost);

// Security center & IP firewall
router.get("/security", getAdminSecurityOverview);
router.post("/security/block-ip", blockAdminIp);
router.delete("/security/blocked-ips/:ip", unblockAdminIp);

// Official platform broadcast
router.post("/broadcast", sendAdminBroadcast);

// Audit & CSV exports
router.get("/audit-logs", listAdminAuditLogs);
router.get("/reports/:report.csv", exportAdminReport);

module.exports = router;
