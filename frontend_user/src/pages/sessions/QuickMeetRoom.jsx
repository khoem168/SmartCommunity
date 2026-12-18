import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  IoArrowBackOutline,
  IoCheckmarkOutline,
  IoCopyOutline,
  IoOpenOutline,
  IoVideocamOutline,
} from "react-icons/io5";
import { useGlobleContext } from "../../context/GlobleContext";
import { useLanguage } from "../../context/LanguageContext";
import UserAvatar from "../../components/ui/UserAvatar";
import {
  buildEmbeddedMeetingUrl,
  buildExternalMeetingUrl,
  extractMeetingRoomId,
} from "../../utils/meetingRoom";
import "./LearningSessions.css";

const QuickMeetRoom = () => {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useGlobleContext();
  const { language } = useLanguage();
  const isKm = language === "km";
  const [copied, setCopied] = useState(false);

  const cleanRoomId = extractMeetingRoomId(roomId) || "SmartCommunityLiveRoom";
  const title =
    searchParams.get("title") ||
    (isKm ? "បន្ទប់ប្រជុំវីដេអូផ្ទាល់ Smart Community" : "Smart Community Live Video Room");
  const backRaw = searchParams.get("back") || "/messages";
  const backPath = backRaw.startsWith("/") && !backRaw.startsWith("//") ? backRaw : "/messages";

  const displayName = user?.fullName || (isKm ? "សមាជិកសហគមន៍" : "Community Member");
  const embedUrl = buildEmbeddedMeetingUrl(cleanRoomId, displayName);
  const externalUrl = buildExternalMeetingUrl(cleanRoomId);
  const shareUrl = `${window.location.origin}/meet/${encodeURIComponent(cleanRoomId)}?title=${encodeURIComponent(title)}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const el = document.createElement("textarea");
      el.value = shareUrl;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  if (!user) {
    return (
      <main className="session-room-state">
        <IoVideocamOutline size={54} />
        <h1>
          {isKm
            ? "សូមចូលគណនីដើម្បីចូលរួមបន្ទប់វីដេអូនេះ"
            : "Sign in to join this video meeting"}
        </h1>
        <Link
          className="btn primary"
          to={`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`}
        >
          {isKm ? "ចូលគណនី" : "Sign In"}
        </Link>
      </main>
    );
  }

  return (
    <main className="session-room-page">
      <header className="session-room-header">
        <div className="session-room-identity">
          <UserAvatar user={user} className="session-room-avatar" />
          <div className="session-room-copy">
            <strong>{title}</strong>
            <span>
              {displayName} ·{" "}
              {isKm
                ? "បន្ទប់ប្រជុំវីដេអូផ្ទាល់ (កាមេរ៉ា & មីក្រូហ្វូន)"
                : "Live Video Meeting (Camera, Mic & Screen Share)"}
            </span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn outline small"
            onClick={handleCopyInvite}
          >
            {copied ? <IoCheckmarkOutline /> : <IoCopyOutline />}{" "}
            {copied
              ? isKm
                ? "បានចម្លងតំណ!"
                : "Invite Copied!"
              : isKm
                ? "ចម្លងតំណអញ្ជើញ"
                : "Copy Invite"}
          </button>
          <a
            className="btn outline small"
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
          >
            <IoOpenOutline /> {isKm ? "បើកផ្ទាំងថ្មី" : "Open New Tab"}
          </a>
          <button
            type="button"
            className="btn primary small"
            onClick={() => navigate(backPath)}
          >
            <IoArrowBackOutline /> {isKm ? "បិទការហៅ" : "Leave Call"}
          </button>
        </div>
      </header>
      <iframe
        className="jitsi-frame"
        src={embedUrl}
        title={title}
        allow="camera *; microphone *; display-capture *; fullscreen *; clipboard-write *; autoplay *"
        allowFullScreen
      />
    </main>
  );
};

export default QuickMeetRoom;
