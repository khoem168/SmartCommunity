import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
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
  joinLearningSession,
  leaveLearningSession,
} from "../../services/learningSessionService";
import {
  buildEmbeddedMeetingUrl,
  buildExternalMeetingUrl,
} from "../../utils/meetingRoom";
import "./LearningSessions.css";

const SessionRoom = () => {
  const { sessionId } = useParams();
  const { user } = useGlobleContext();
  const { language } = useLanguage();
  const isKm = language === "km";
  const [meetingLink, setMeetingLink] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const leftRef = useRef(false);

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/sessions/${sessionId}/room`;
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

  const saveLeave = useCallback(() => {
    if (leftRef.current || !user) return;
    leftRef.current = true;
    leaveLearningSession(sessionId).catch(() => {});
  }, [sessionId, user]);

  useEffect(() => {
    if (!user) return;
    joinLearningSession(sessionId)
      .then((response) => setMeetingLink(response.meetingLink))
      .catch((err) => setError(err.message || "Unable to enter this meeting."))
      .finally(() => setLoading(false));

    window.addEventListener("beforeunload", saveLeave);
    return () => {
      window.removeEventListener("beforeunload", saveLeave);
      saveLeave();
    };
  }, [sessionId, user, saveLeave]);

  if (!user) {
    return (
      <main className="session-room-state">
        <IoVideocamOutline size={54} />
        <h1>{isKm ? "សូមចូលគណនីដើម្បីចូលរួមថ្នាក់រៀននេះ" : "Login to join this session"}</h1>
        <Link className="btn primary" to="/login">
          {isKm ? "ចូលគណនី" : "Login"}
        </Link>
      </main>
    );
  }

  if (loading || error) {
    const localizedError =
      isKm && error && error.toLowerCase().includes("not available to join")
        ? "ថ្នាក់រៀនផ្ទាល់នេះមិនទាន់បើកឱ្យចូលរួម ឬអ្នកមិនទាន់បានចុះឈ្មោះចូលរួមនៅឡើយទេ។"
        : isKm && error
          ? "មិនអាចចូលរួមបន្ទប់សិក្សាផ្ទាល់នេះបានទេនៅពេលនេះ។"
          : error;

    return (
      <main className="session-room-state">
        <IoVideocamOutline size={54} />
        <h1>
          {loading
            ? isKm
              ? "កំពុងរៀបចំបន្ទប់សិក្សាផ្ទាល់ Jitsi…"
              : "Preparing your Jitsi room…"
            : isKm
              ? "បន្ទប់សិក្សាផ្ទាល់មិនទាន់អាចចូលបានទេ"
              : "Meeting unavailable"}
        </h1>
        {localizedError && <p>{localizedError}</p>}
        <Link className="btn outline" to={`/sessions/${sessionId}`}>
          <IoArrowBackOutline /> {isKm ? "ត្រឡប់ទៅព័ត៌មានថ្នាក់រៀន" : "Back to session"}
        </Link>
      </main>
    );
  }

  const displayName = user.fullName || (isKm ? "សមាជិកសហគមន៍" : "Smart Community member");
  const embedUrl = buildEmbeddedMeetingUrl(meetingLink, displayName);
  const externalUrl = buildExternalMeetingUrl(meetingLink);

  return (
    <main className="session-room-page">
      <header className="session-room-header">
        <div className="session-room-identity">
          <UserAvatar user={user} className="session-room-avatar" />
          <div className="session-room-copy">
            <strong>{displayName}</strong>
            <span>
              {isKm
                ? "ថ្នាក់រៀនផ្ទាល់ Smart Community · បន្ទប់វីដេអូផ្ទាល់"
                : "Smart Community live session · Live Video Room"}
            </span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn outline small"
            onClick={handleCopyLink}
          >
            {copied ? <IoCheckmarkOutline /> : <IoCopyOutline />}{" "}
            {copied
              ? isKm
                ? "បានចម្លង!"
                : "Copied!"
              : isKm
                ? "ចម្លងតំណ"
                : "Copy Link"}
          </button>
          <a
            className="btn outline small"
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
          >
            <IoOpenOutline /> {isKm ? "បើកក្នុងផ្ទាំងថ្មី" : "Open in new tab"}
          </a>
          <Link
            className="btn primary small"
            to={`/sessions/${sessionId}`}
            onClick={saveLeave}
          >
            {isKm ? "ចាកចេញពីថ្នាក់រៀន" : "Leave session"}
          </Link>
        </div>
      </header>
      <iframe
        className="jitsi-frame"
        src={embedUrl}
        title="Smart Community live session"
        allow="camera *; microphone *; display-capture *; fullscreen *; clipboard-write *; autoplay *"
        allowFullScreen
      />
    </main>
  );
};

export default SessionRoom;
