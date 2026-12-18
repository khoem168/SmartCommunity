const crypto = require("crypto");

const DEFAULT_MEETING_HOST = "https://jitsi.riot.im";

const getMeetingBaseUrl = () => {
  const configured = String(process.env.MEETING_BASE_URL || "").trim();
  if (configured && /^https:\/\/[a-z0-9.-]+/i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  return DEFAULT_MEETING_HOST;
};

const sanitizeRoomSegment = (value, fallback = "room") => {
  const clean = String(value || "")
    .replace(/[^a-zA-Z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  return clean || fallback;
};

const buildMeetingLink = (roomSlug) =>
  `${getMeetingBaseUrl()}/${sanitizeRoomSegment(roomSlug, "smart-community-room")}`;

const sessionMeetingLink = (sessionId) => {
  const suffix = crypto
    .createHash("sha256")
    .update(`smart-community-session-${sessionId}-${Date.now()}`)
    .digest("hex")
    .slice(0, 10);
  return buildMeetingLink(`SmartCommunitySession-${sessionId}-${suffix}`);
};

const skillExchangeMeetingLink = (exchangeId) =>
  buildMeetingLink(`SmartCommunitySkillSwap-${exchangeId}`);

const mentorshipMeetingLink = (mentorshipId) =>
  buildMeetingLink(`SmartCommunityMentorship-${mentorshipId}`);

const conversationMeetingLink = (conversationId) => {
  const suffix = crypto
    .createHash("sha256")
    .update(`smart-community-chat-${conversationId}`)
    .digest("hex")
    .slice(0, 8);
  return buildMeetingLink(`SmartCommunityChat-${conversationId}-${suffix}`);
};

const normalizeMeetingLink = (rawUrl) => {
  const value = String(rawUrl || "").trim();
  if (!value) return "";
  // Upgrade legacy meet.jit.si links (which now enforce moderator login) to the configured open Jitsi host
  if (/^https:\/\/meet\.jit\.si\/([^?#]+)/i.test(value)) {
    const match = value.match(/^https:\/\/meet\.jit\.si\/([^?#]+)/i);
    if (match?.[1]) {
      return buildMeetingLink(match[1]);
    }
  }
  return value;
};

module.exports = {
  DEFAULT_MEETING_HOST,
  buildMeetingLink,
  conversationMeetingLink,
  getMeetingBaseUrl,
  mentorshipMeetingLink,
  normalizeMeetingLink,
  sanitizeRoomSegment,
  sessionMeetingLink,
  skillExchangeMeetingLink,
};
