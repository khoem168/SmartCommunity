const OPEN_JITSI_HOST = "https://jitsi.riot.im";

export const extractMeetingRoomId = (rawUrlOrRoom = "") => {
  const value = String(rawUrlOrRoom || "").trim();
  if (!value) return "";
  try {
    if (/^https?:\/\//i.test(value)) {
      const parsed = new URL(value);
      const slug = parsed.pathname.replace(/^\/+|\/+$/g, "").split("/")[0];
      return slug || "";
    }
  } catch {
    // Fall through to plain slug sanitization
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
};

export const buildEmbeddedMeetingUrl = (rawUrlOrRoom, displayName = "") => {
  const roomId = extractMeetingRoomId(rawUrlOrRoom) || "SmartCommunityRoom";
  const base = `${OPEN_JITSI_HOST}/${encodeURIComponent(roomId)}`;
  const hashParts = [
    "config.prejoinPageEnabled=false",
    "config.disableDeepLinking=true",
    "config.startWithAudioMuted=false",
    "config.startWithVideoMuted=false",
    "interfaceConfig.MOBILE_APP_PROMO=false",
  ];
  if (displayName) {
    hashParts.push(
      `userInfo.displayName=${encodeURIComponent(JSON.stringify(String(displayName).slice(0, 60)))}`,
    );
  }
  return `${base}#${hashParts.join("&")}`;
};

export const buildExternalMeetingUrl = (rawUrlOrRoom) => {
  const roomId = extractMeetingRoomId(rawUrlOrRoom) || "SmartCommunityRoom";
  return `${OPEN_JITSI_HOST}/${encodeURIComponent(roomId)}`;
};

export const extractMeetingLinkFromText = (text = "") => {
  const raw = String(text || "");
  const match = raw.match(
    /https:\/\/(?:jitsi\.riot\.im|meet\.jit\.si|meet\.element\.io)\/([A-Za-z0-9._-]+)/i,
  );
  if (!match) return null;
  return {
    url: match[0],
    roomId: match[1],
  };
};
