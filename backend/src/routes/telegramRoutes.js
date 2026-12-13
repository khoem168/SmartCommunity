const express = require("express");
const {
  webhookHandler,
  getAdminTelegramStatus,
  updateTelegramSettingEndpoint,
  sendTestAlertEndpoint,
  setupWebhookEndpoint,
  getMemberTelegramStatus,
  createMemberLinkTokenEndpoint,
  updateMemberTelegramPreferenceEndpoint,
  unlinkMemberTelegramEndpoint,
} = require("../controllers/telegramController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// Telegram webhook receiver (verified via X-Telegram-Bot-Api-Secret-Token)
router.post("/webhook", webhookHandler);

// Member 1-Click Telegram notification endpoints (all authenticated users)
router.get("/me", requireAuth, getMemberTelegramStatus);
router.post("/me/link-token", requireAuth, createMemberLinkTokenEndpoint);
router.patch("/me/preferences", requireAuth, updateMemberTelegramPreferenceEndpoint);
router.delete("/me/link", requireAuth, unlinkMemberTelegramEndpoint);

// Admin-only Telegram Security Bot management endpoints
router.get("/status", requireAuth, requireRole("admin"), getAdminTelegramStatus);
router.patch("/settings", requireAuth, requireRole("admin"), updateTelegramSettingEndpoint);
router.post("/test-alert", requireAuth, requireRole("admin"), sendTestAlertEndpoint);
router.post("/setup-webhook", requireAuth, requireRole("admin"), setupWebhookEndpoint);

module.exports = router;
