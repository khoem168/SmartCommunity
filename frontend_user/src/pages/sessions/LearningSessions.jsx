import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  IoAddOutline,
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoCloseOutline,
  IoPeopleOutline,
  IoSearchOutline,
  IoStar,
  IoTimeOutline,
  IoVideocamOutline,
} from "react-icons/io5";
import { useGlobleContext } from "../../context/GlobleContext";
import { useLanguage } from "../../context/LanguageContext";
import {
  cancelLearningSessionRegistration,
  createLearningSession,
  getLearningSession,
  getLearningSessionParticipants,
  listLearningSessions,
  registerForLearningSession,
  submitLearningSessionFeedback,
  updateLearningSessionStatus,
} from "../../services/learningSessionService";
import AntigravityField from "../../components/ui/AntigravityField";
import { ButtonLoader, SkeletonGrid } from "../../components/ui/LoadingStates";
import UserAvatar from "../../components/ui/UserAvatar";
import { localizeSessionRecord } from "../../utils/bilingualCatalog";
import "./LearningSessions.css";

const emptyForm = {
  title: "",
  description: "",
  category: "Programming",
  level: "all",
  scheduledTime: "",
  registrationDeadline: "",
  durationMinutes: 60,
  maxParticipants: 50,
  materialsText: "",
};

const formatDate = (value, locale) =>
  new Date(value).toLocaleString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const LearningSessions = () => {
  const { user } = useGlobleContext();
  const { language, t } = useLanguage();
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [scope, setScope] = useState("upcoming");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [feedback, setFeedback] = useState({ rating: 5, feedback: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const isKm = language === "km";
  const canCreate = ["mentor", "admin"].includes(user?.role);
  const isUnverifiedMentor =
    user?.role === "mentor" &&
    Boolean(user?.mentorVerificationStatus) &&
    user.mentorVerificationStatus !== "approved";

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listLearningSessions({
        scope,
        q: query,
        category,
      });
      setSessions(response.sessions || []);
      setCategories(response.categories || []);
      setError("");
    } catch (err) {
      setError(err.message || t("sessionsPage.loadError"));
    } finally {
      setLoading(false);
    }
  }, [scope, query, category, t]);

  useEffect(() => {
    const timer = window.setTimeout(loadSessions, 250);
    return () => window.clearTimeout(timer);
  }, [loadSessions]);

  useEffect(() => {
    if (!sessionId) return;
    const loadDetail = async () => {
      try {
        const response = await getLearningSession(sessionId);
        setSelected(response.session);
        if (response.session.isHost) {
          setParticipants(await getLearningSessionParticipants(sessionId));
        } else {
          setParticipants([]);
        }
      } catch (err) {
        setError(err.message || t("sessionsPage.detailError"));
      }
    };
    loadDetail();
  }, [sessionId, t]);

  const refreshSelected = async (id = sessionId) => {
    await loadSessions();
    if (!id) return;
    const response = await getLearningSession(id);
    setSelected(response.session);
    if (response.session.isHost) {
      setParticipants(await getLearningSessionParticipants(id));
    }
  };

  const handleRegistration = async (session) => {
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      setBusy(`registration-${session.id}`);
      setError("");
      if (session.isRegistered) {
        await cancelLearningSessionRegistration(session.id);
      } else {
        await registerForLearningSession(session.id);
      }
      await refreshSelected(selected?.id === session.id ? session.id : null);
    } catch (err) {
      setError(err.message || t("sessionsPage.registrationError"));
    } finally {
      setBusy("");
    }
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    try {
      setBusy("create");
      const materials = form.materialsText
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean)
        .map((url) => ({ url, label: url }));
      const result = await createLearningSession({ ...form, materials });
      setForm(emptyForm);
      setCreateOpen(false);
      setScope("my");
      await loadSessions();
      navigate(`/sessions/${result.sessionId}`);
    } catch (err) {
      setError(err.message || t("sessionsPage.createError"));
    } finally {
      setBusy("");
    }
  };

  const changeStatus = async (status) => {
    if (!selected) return;
    let cancelReason = "";
    if (status === "cancelled") {
      const promptResult = window.prompt(t("sessionsPage.cancelReasonPrompt"));
      if (promptResult === null) return;
      cancelReason = promptResult;
    }
    try {
      setBusy(`status-${status}`);
      await updateLearningSessionStatus(selected.id, { status, cancelReason });
      await refreshSelected(selected.id);
    } catch (err) {
      setError(err.message || t("sessionsPage.statusError"));
    } finally {
      setBusy("");
    }
  };

  const submitFeedback = async (event) => {
    event.preventDefault();
    try {
      setBusy("feedback");
      await submitLearningSessionFeedback(selected.id, feedback);
      setFeedback({ rating: 5, feedback: "" });
      await refreshSelected(selected.id);
    } catch (err) {
      setError(err.message || t("sessionsPage.feedbackError"));
    } finally {
      setBusy("");
    }
  };

  const handleStartInstantMeeting = () => {
    if (!user) {
      navigate("/login?redirect=%2Fsessions");
      return;
    }
    const shortStamp = Date.now().toString(36).slice(-5);
    const roomId = `SmartCommunityLive-${user.id}-${shortStamp}`;
    const title = isKm
      ? `បន្ទប់ប្រជុំផ្ទាល់របស់ ${user.fullName || "សមាជិក"}`
      : `${user.fullName || "Community"} Instant Meeting`;
    navigate(
      `/meet/${encodeURIComponent(roomId)}?title=${encodeURIComponent(title)}&back=${encodeURIComponent("/sessions")}`,
    );
  };

  return (
    <main className="sessions-page">
      <section className="sessions-hero">
        <AntigravityField variant="subtle" />
        <div className="container sessions-hero-inner">
          <div>
            <p className="eyebrow">{t("sessionsPage.eyebrow")}</p>
            <h1>{t("sessionsPage.title")}</h1>
            <p>{t("sessionsPage.description")}</p>
            <div className="sessions-hero-actions" style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "14px" }}>
              <button
                className="btn primary"
                type="button"
                onClick={handleStartInstantMeeting}
              >
                <IoVideocamOutline />{" "}
                {isKm ? "បើកបន្ទប់វីដេអូផ្ទាល់ភ្លាមៗ" : "Start Instant Video Meeting"}
              </button>
              {canCreate && (
                <button
                  className="btn outline"
                  type="button"
                  disabled={isUnverifiedMentor}
                  title={
                    isUnverifiedMentor
                      ? isKm
                        ? "គណនីអ្នកណែនាំកំពុងរង់ចាំ Admin អនុម័ត មុនពេលបើកថ្នាក់ Live សាធារណៈ"
                        : "Admin verification is required before hosting public live sessions"
                      : undefined
                  }
                  onClick={() => {
                    if (isUnverifiedMentor) return;
                    setCreateOpen(true);
                  }}
                >
                  <IoAddOutline />{" "}
                  {isUnverifiedMentor
                    ? isKm
                      ? "រង់ចាំ Admin អនុម័ត (Create Session)"
                      : "Pending Admin Approval"
                    : t("sessionsPage.createSession")}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="section container sessions-content">
        {isUnverifiedMentor && (
          <div
            className="sessions-pending-mentor-notice"
            role="status"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              padding: "14px 18px",
              marginBottom: "18px",
              borderRadius: "14px",
              background: "rgba(245, 158, 11, 0.1)",
              border: "1px solid rgba(245, 158, 11, 0.3)",
            }}
          >
            <div style={{ flex: "1 1 260px" }}>
              <strong style={{ display: "block", marginBottom: "4px", color: "#d97706" }}>
                {isKm
                  ? "គណនីអ្នកណែនាំរបស់អ្នកកំពុងរង់ចាំការអនុម័ត (Pending Review)"
                  : "Your Mentor Account is Pending Admin Verification"}
              </strong>
              <span style={{ fontSize: "0.88rem", opacity: 0.9 }}>
                {isKm
                  ? "ប៊ូតុងបង្កើតថ្នាក់ Live សាធារណៈនឹងបើកដំណើរការភ្លាមៗ បន្ទាប់ពី Admin ផ្ទៀងផ្ទាត់ប្រវត្តិរូបរបស់អ្នក។"
                  : "Hosting public Live Sessions will unlock automatically once an administrator approves your mentor profile."}
              </span>
            </div>
            <Link to="/profile" className="btn outline small">
              {isKm ? "បំពេញប្រវត្តិរូប Mentor" : "Complete Mentor Profile"}
            </Link>
          </div>
        )}
        {error && <div className="sessions-error">{error}</div>}
        <div className="sessions-toolbar">
          <label className="sessions-search">
            <IoSearchOutline />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("sessionsPage.searchPlaceholder")}
            />
          </label>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">{t("sessionsPage.allCategories")}</option>
            {categories.map((item) => (
              <option value={item} key={item}>
                {item}
              </option>
            ))}
          </select>
          <div className="sessions-tabs">
            {(user ? ["upcoming", "my", "past", "cancelled"] : ["upcoming", "past"]).map((item) => (
              <button
                type="button"
                className={scope === item ? "active" : ""}
                onClick={() => setScope(item)}
                key={item}
              >
                {t(`sessionsPage.tabs.${item}`)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <SkeletonGrid
            className="sessions-grid"
            count={3}
            label={t("sessionsPage.loading")}
            variant="session"
          />
        ) : sessions.length ? (
          <div className="sessions-grid">
            {sessions.map((rawSession) => {
              const session = localizeSessionRecord(rawSession, language === "km");
              const full = session.participantCount >= session.maxParticipants;
              return (
                <article className="session-card" key={session.id}>
                  <div className="session-card-top">
                    <span
                      className={`session-status ${session.status} ${session.status === "ongoing" ? "realtime-live-pill" : ""}`}
                    >
                      {(() => {
                        const stKey = String(session.status || "scheduled").toLowerCase();
                        const translated = t(`sessionsPage.status.${stKey}`);
                        if (translated && !translated.toLowerCase().includes("sessionspage.status.")) {
                          return translated;
                        }
                        const fallbacks = {
                          upcoming: language === "km" ? "នឹងមកដល់" : "Upcoming",
                          scheduled: language === "km" ? "នឹងមកដល់" : "Scheduled",
                          ongoing: language === "km" ? "កំពុងផ្សាយផ្ទាល់" : "Live Now",
                          completed: language === "km" ? "បានបញ្ចប់" : "Completed",
                          cancelled: language === "km" ? "បានបោះបង់" : "Cancelled",
                        };
                        return fallbacks[stKey] || session.status;
                      })()}
                    </span>
                    <span className="session-level">
                      {(() => {
                        const lvlKey = String(session.level || "all").toLowerCase();
                        const translated = t(`sessionsPage.level.${lvlKey}`);
                        return translated && !translated.toLowerCase().includes("sessionspage.level.")
                          ? translated
                          : session.level || (language === "km" ? "គ្រប់កម្រិត" : "All Levels");
                      })()}
                    </span>
                  </div>
                  <span className="session-category">
                    {session.displayCategory || session.category}
                  </span>
                  <h2>{session.displayTitle || session.title}</h2>
                  <p className="session-description">
                    {session.displayDesc ||
                      session.description ||
                      t("sessionsPage.defaultDescription")}
                  </p>
                  <Link
                    to={
                      user && Number(user.id) === Number(session.hostId)
                        ? "/profile"
                        : `/discover/${session.hostId}`
                    }
                    className="session-host"
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <UserAvatar
                      user={{
                        name: session.hostName,
                        avatarUrl: session.hostAvatarUrl,
                      }}
                    />
                    <div>
                      <strong>{session.hostName}</strong>
                      <small>{session.hostTitle || t("sessionsPage.host")}</small>
                    </div>
                  </Link>
                  <div className="session-meta">
                    <span>
                      <IoCalendarOutline />{" "}
                      {formatDate(
                        session.scheduledTime,
                        language === "km" ? "km-KH" : "en-US",
                      )}
                    </span>
                    <span>
                      <IoTimeOutline /> {session.durationMinutes}{" "}
                      {t("sessionsPage.minutes")}
                    </span>
                    <span>
                      <IoPeopleOutline /> {session.participantCount}/
                      {session.maxParticipants}
                    </span>
                    <span>
                      <IoVideocamOutline /> Jitsi Meet
                    </span>
                  </div>
                  <div className="session-card-actions">
                    <button
                      type="button"
                      className="btn outline small"
                      onClick={() => navigate(`/sessions/${session.id}`)}
                    >
                      {t("sessionsPage.viewDetails")}
                    </button>
                    {session.canJoin ? (
                      <Link
                        className="btn primary small"
                        to={`/sessions/${session.id}/room`}
                      >
                        <IoVideocamOutline /> {t("sessionsPage.joinNow")}
                      </Link>
                    ) : !session.isHost && session.status === "scheduled" ? (
                      <button
                        type="button"
                        className={`btn small ${session.isRegistered ? "outline" : "primary"}`}
                        onClick={() => handleRegistration(session)}
                        disabled={
                          (full && !session.isRegistered) ||
                          busy === `registration-${session.id}`
                        }
                      >
                        {busy === `registration-${session.id}` ? (
                          <ButtonLoader>{t("sessionsPage.updating")}</ButtonLoader>
                        ) : session.isRegistered ? (
                          t("sessionsPage.cancelRegistration")
                        ) : full ? (
                          t("sessionsPage.sessionFull")
                        ) : (
                          t("sessionsPage.register")
                        )}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="sessions-empty">
            <IoVideocamOutline size={46} />
            <h2>{t("sessionsPage.noSessions")}</h2>
            <p>{t("sessionsPage.noSessionsDescription")}</p>
            <div className="sessions-empty-actions">
              {scope !== "past" && (
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => {
                    setCategory("");
                    setQuery("");
                    setScope("past");
                  }}
                >
                  {language === "km" ? "មើលវគ្គកន្លងមក" : "View Past Sessions"}
                </button>
              )}
              <Link to="/courses" className="btn primary">
                {language === "km" ? "ស្វែងរកវគ្គសិក្សាទាំងអស់ →" : "Explore All Courses →"}
              </Link>
            </div>
          </div>
        )}
      </section>

      {sessionId && selected && (
        <div className="session-detail-backdrop" role="presentation">
          <section
            className="session-detail-panel"
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              className="session-close"
              onClick={() => navigate("/sessions")}
              aria-label={t("sessionsPage.closeDetails")}
            >
              <IoCloseOutline />
            </button>
            <span
              className={`session-status ${selected.status} ${selected.status === "ongoing" ? "realtime-live-pill" : ""}`}
            >
              {t(`sessionsPage.status.${selected.status}`)}
            </span>
            <h2>{selected.title}</h2>
            <p>
              {selected.description || t("sessionsPage.defaultLiveDescription")}
            </p>
            <div className="detail-session-meta">
              <span>
                <IoCalendarOutline />{" "}
                {formatDate(
                  selected.scheduledTime,
                  language === "km" ? "km-KH" : "en-US",
                )}
              </span>
              <span>
                <IoTimeOutline /> {selected.durationMinutes}{" "}
                {t("sessionsPage.minutes")}
              </span>
              <span>
                <IoPeopleOutline /> {selected.participantCount}/
                {selected.maxParticipants} {t("sessionsPage.participants")}
              </span>
              <span>
                <IoVideocamOutline /> {t("sessionsPage.jitsiFeature")}
              </span>
            </div>

            {selected.materials?.length > 0 && (
              <div className="session-materials">
                <h3>{t("sessionsPage.materials")}</h3>
                {selected.materials.map((material) => (
                  <a
                    href={material.url}
                    target="_blank"
                    rel="noreferrer"
                    key={material.url}
                  >
                    {material.label}
                  </a>
                ))}
              </div>
            )}

            <div className="detail-session-actions">
              {selected.canJoin && (
                <Link
                  className="btn primary"
                  to={`/sessions/${selected.id}/room`}
                >
                  <IoVideocamOutline /> {t("sessionsPage.enterRoom")}
                </Link>
              )}
              {!selected.isHost && selected.status === "scheduled" && (
                <button
                  className="btn outline"
                  type="button"
                  onClick={() => handleRegistration(selected)}
                  disabled={busy === `registration-${selected.id}`}
                >
                  {busy === `registration-${selected.id}` ? (
                    <ButtonLoader>{t("sessionsPage.updating")}</ButtonLoader>
                  ) : selected.isRegistered ? (
                    t("sessionsPage.cancelRegistration")
                  ) : (
                    t("sessionsPage.registerForSession")
                  )}
                </button>
              )}
              {selected.isHost && selected.status === "scheduled" && (
                <>
                  <button
                    className="btn primary"
                    type="button"
                    onClick={() => changeStatus("ongoing")}
                    disabled={busy === "status-ongoing"}
                  >
                    {busy === "status-ongoing" ? (
                      <ButtonLoader>{t("sessionsPage.starting")}</ButtonLoader>
                    ) : (
                      t("sessionsPage.startSession")
                    )}
                  </button>
                  <button
                    className="btn outline"
                    type="button"
                    onClick={() => changeStatus("cancelled")}
                    disabled={busy === "status-cancelled"}
                  >
                    {busy === "status-cancelled" ? (
                      <ButtonLoader>{t("sessionsPage.cancelling")}</ButtonLoader>
                    ) : (
                      t("sessionsPage.cancelSession")
                    )}
                  </button>
                </>
              )}
              {selected.isHost && selected.status === "ongoing" && (
                <button
                  className="btn primary"
                  type="button"
                  onClick={() => changeStatus("completed")}
                  disabled={busy === "status-completed"}
                >
                  {busy === "status-completed" ? (
                    <ButtonLoader>{t("sessionsPage.completing")}</ButtonLoader>
                  ) : (
                    t("sessionsPage.completeSession")
                  )}
                </button>
              )}
            </div>

            {selected.isHost && (
              <div className="attendance-board">
                <h3>
                  {t("sessionsPage.attendance", { count: participants.length })}
                </h3>
                {participants.length ? (
                  participants.map((participant) => (
                    <div className="attendance-row" key={participant.id}>
                      <UserAvatar
                        user={participant}
                        className="attendance-avatar"
                      />
                      <span>
                        <strong>{participant.name}</strong>
                        <small>{participant.email}</small>
                      </span>
                      <span
                        className={`attendance-label ${participant.attendanceStatus}`}
                      >
                        {participant.attendanceStatus}
                      </span>
                      <span>
                        {participant.attendanceMinutes || 0} {t("sessionsPage.min")}
                      </span>
                    </div>
                  ))
                ) : (
                  <p>{t("sessionsPage.noRegistrations")}</p>
                )}
              </div>
            )}

            {!selected.isHost &&
              selected.attendanceStatus === "attended" &&
              !selected.myRating && (
                <form className="session-feedback" onSubmit={submitFeedback}>
                  <h3>{t("sessionsPage.rateSession")}</h3>
                  <label>
                    {t("sessionsPage.rating")}
                    <select
                      value={feedback.rating}
                      onChange={(event) =>
                        setFeedback((current) => ({
                          ...current,
                          rating: Number(event.target.value),
                        }))
                      }
                    >
                      {[5, 4, 3, 2, 1].map((rating) => (
                        <option value={rating} key={rating}>
                          {rating} {t("sessionsPage.stars")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <textarea
                    value={feedback.feedback}
                    maxLength={1500}
                    onChange={(event) =>
                      setFeedback((current) => ({
                        ...current,
                        feedback: event.target.value,
                      }))
                    }
                    placeholder={t("sessionsPage.feedbackPlaceholder")}
                  />
                  <button
                    className="btn primary small"
                    type="submit"
                    disabled={busy === "feedback"}
                  >
                    {busy === "feedback" ? (
                      <ButtonLoader>{t("sessionsPage.submitting")}</ButtonLoader>
                    ) : (
                      <>
                        <IoStar /> {t("sessionsPage.submitFeedback")}
                      </>
                    )}
                  </button>
                </form>
              )}
            {selected.myRating && (
              <p className="feedback-saved">
                <IoCheckmarkCircleOutline />{" "}
                {t("sessionsPage.feedbackSaved", {
                  rating: selected.myRating,
                })}
              </p>
            )}
          </section>
        </div>
      )}

      {createOpen && (
        <div className="session-detail-backdrop" role="presentation">
          <form className="create-session-panel" onSubmit={handleCreate}>
            <div className="create-session-header">
              <div>
                <h2>{t("sessionsPage.scheduleTitle")}</h2>
                <p>{t("sessionsPage.scheduleDescription")}</p>
              </div>
              <button
                type="button"
                className="session-close inline"
                onClick={() => setCreateOpen(false)}
              >
                <IoCloseOutline />
              </button>
            </div>
            <div className="create-session-grid">
              <label className="wide">
                {t("sessionsPage.form.title")}
                <input
                  required
                  minLength={3}
                  maxLength={200}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <label>
                {t("sessionsPage.form.category")}
                <input
                  required
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                />
              </label>
              <label>
                {t("sessionsPage.form.level")}
                <select
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value })}
                >
                  <option value="all">{t("sessionsPage.level.all")}</option>
                  <option value="beginner">
                    {t("sessionsPage.level.beginner")}
                  </option>
                  <option value="intermediate">
                    {t("sessionsPage.level.intermediate")}
                  </option>
                  <option value="advanced">
                    {t("sessionsPage.level.advanced")}
                  </option>
                </select>
              </label>
              <label>
                {t("sessionsPage.form.startTime")}
                <input
                  required
                  type="datetime-local"
                  value={form.scheduledTime}
                  onChange={(e) =>
                    setForm({ ...form, scheduledTime: e.target.value })
                  }
                />
              </label>
              <label>
                {t("sessionsPage.form.deadline")}
                <input
                  type="datetime-local"
                  value={form.registrationDeadline}
                  onChange={(e) =>
                    setForm({ ...form, registrationDeadline: e.target.value })
                  }
                />
              </label>
              <label>
                {t("sessionsPage.form.duration")}
                <input
                  required
                  type="number"
                  min="15"
                  max="480"
                  value={form.durationMinutes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      durationMinutes: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label>
                {t("sessionsPage.form.maxParticipants")}
                <input
                  required
                  type="number"
                  min="2"
                  max="500"
                  value={form.maxParticipants}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      maxParticipants: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="wide">
                {t("sessionsPage.form.description")}
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </label>
              <label className="wide">
                {t("sessionsPage.form.materials")}
                <textarea
                  value={form.materialsText}
                  onChange={(e) =>
                    setForm({ ...form, materialsText: e.target.value })
                  }
                  placeholder="https://example.com/slides"
                />
              </label>
            </div>
            <div className="create-session-actions">
              <button
                type="button"
                className="btn outline"
                onClick={() => setCreateOpen(false)}
              >
                {t("sessionsPage.cancel")}
              </button>
              <button
                type="submit"
                className="btn primary"
                disabled={busy === "create"}
              >
                {busy === "create" ? (
                  <ButtonLoader>{t("sessionsPage.scheduling")}</ButtonLoader>
                ) : (
                  <>
                    <IoCalendarOutline /> {t("sessionsPage.scheduleSession")}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};

export default LearningSessions;
