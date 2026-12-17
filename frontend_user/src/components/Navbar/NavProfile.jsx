import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiChevronDown, FiFileText } from "react-icons/fi";
import { fetchSkillExchanges } from "../../services/platformService";
import { getSocket } from "../../services/realtimeService";
import { useLanguage } from "../../context/LanguageContext";
import UserAvatar from "../ui/UserAvatar";

export const NavProfile = ({ user = {}, onLogout }) => {
  const [open, setOpen] = useState(false);
  const [pendingSkillRequests, setPendingSkillRequests] = useState(0);
  const containerRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const role = user.role || "student";
  const { t, language } = useLanguage();
  const isKm = language === "km";
  const isPendingVerification =
    (role === "mentor" && user.mentorVerificationStatus === "pending") ||
    (role === "recruiter" && user.companyVerificationStatus === "pending");
  const compactRoleLabel =
    role === "student"
      ? isKm
        ? "សិស្ស"
        : "Student"
      : role === "mentor"
        ? isKm
          ? "អ្នកណែនាំ"
          : "Mentor"
        : role === "recruiter"
          ? isKm
            ? "ក្រុមហ៊ុន"
            : "Recruiter"
          : role === "admin"
            ? "Admin"
            : role;
  const roleLabel =
    role === "student"
      ? isKm
        ? "គណនីសិស្ស"
        : "Student Account"
      : role === "mentor"
        ? isKm
          ? "គណនីអ្នកណែនាំ"
          : "Mentor Account"
        : role === "recruiter"
          ? isKm
            ? "គណនីក្រុមហ៊ុន"
            : "Recruiter Account"
          : role === "admin"
            ? isKm
              ? "អ្នកគ្រប់គ្រង"
              : "Super Admin"
            : t(`profile.${role}`) || role;
  const workspaceLabel =
    role === "admin"
      ? isKm
        ? "ផ្ទាំងបញ្ជា Admin"
        : "Admin Workspace"
      : role === "mentor"
        ? isKm
          ? "ផ្ទាំងអ្នកណែនាំ (Mentor)"
          : "Mentor Workspace"
        : role === "recruiter"
          ? isKm
            ? "ផ្ទាំងក្រុមហ៊ុន (Recruiter)"
            : "Recruiter Workspace"
          : isKm
            ? "ផ្ទាំងសិក្សា (Student)"
            : "Student Workspace";

  // Click outside and Escape key handler
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const refreshPendingSkillRequests = useCallback(async () => {
    if (!user?.id || user?.role !== "student") {
      setPendingSkillRequests(0);
      return;
    }

    try {
      const requests = await fetchSkillExchanges();
      const pendingIncoming = requests.filter(
        (request) =>
          request.providerId === user.id && request.status === "pending",
      );
      setPendingSkillRequests(pendingIncoming.length);
    } catch {
      setPendingSkillRequests(0);
    }
  }, [user]);

  useEffect(() => {
    Promise.resolve()
      .then(refreshPendingSkillRequests)
      .catch(() => undefined);
  }, [refreshPendingSkillRequests]);

  useEffect(() => {
    if (!open) return;
    Promise.resolve()
      .then(refreshPendingSkillRequests)
      .catch(() => undefined);
  }, [open, refreshPendingSkillRequests]);

  useEffect(() => {
    if (!user?.id) return;
    const socket = getSocket();
    const handleNotification = (notification) => {
      if (notification?.type === "skill_exchange") {
        refreshPendingSkillRequests();
      }
    };

    socket.on("notification:new", handleNotification);

    return () => {
      socket.off("notification:new", handleNotification);
    };
  }, [refreshPendingSkillRequests, user]);

  const handleLogout = () => {
    setOpen(false);
    if (onLogout) onLogout();
  };

  return (
    <div className="nav-profile" ref={containerRef}>
      <button
        type="button"
        className={`profile-pill ${open ? "is-open" : ""}`}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        title={user.fullName || user.email}
      >
        <UserAvatar user={user} size={28} className="profile-avatar" />
        <div className="profile-text">
          <strong title={user.fullName || user.email}>
            {user.fullName || user.email}
          </strong>
          <span className={`profile-inline-role role-${role}`}>
            {compactRoleLabel}
          </span>
        </div>
        <FiChevronDown className={`profile-pill-chevron ${open ? "rotated" : ""}`} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="profile-menu"
            role="menu"
            initial={reduceMotion ? false : { opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 0.18, ease: [0.16, 1, 0.3, 1] }
            }
          >
          {/* Full Name & Role Header Card */}
          <div className="profile-menu-header">
            <UserAvatar user={user} size={38} className="profile-menu-header-avatar" />
            <div className="profile-menu-header-info">
              <strong className="profile-menu-header-name" title={user.fullName || user.email}>
                {user.fullName || user.email}
              </strong>
              <div className="profile-menu-header-meta">
                <span className={`profile-role-badge role-${role}`}>{roleLabel}</span>
                {isPendingVerification && (
                  <span className="profile-status-pill pending">
                    {isKm ? "រង់ចាំអនុម័ត" : "Pending"}
                  </span>
                )}
              </div>
              {user.email && (
                <span className="profile-email-sub">{user.email}</span>
              )}
            </div>
          </div>
          <div className="profile-menu-divider" />

          {/* 1-Click Role-Aware Workspace Jump */}
          <Link
            to={role === "admin" ? "/admin" : "/dashboard"}
            className={`profile-menu-item profile-menu-item-highlight role-${role}`}
            onClick={() => setOpen(false)}
          >
            {workspaceLabel}
          </Link>
          <Link
            to="/profile"
            className="profile-menu-item"
            onClick={() => setOpen(false)}
          >
            {role === "recruiter"
              ? isKm
                ? "ប្រវត្តិរូបក្រុមហ៊ុន"
                : "Company Profile"
              : role === "mentor"
                ? isKm
                  ? "ប្រវត្តិរូបអ្នកណែនាំ"
                  : "Mentor Profile"
                : t("profile.profile")}
          </Link>

          {role === "student" && (
            <>
              <Link
                to="/cv-studio"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
                style={{ fontWeight: 700, color: "#2563eb" }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                  <FiFileText />
                  {isKm ? "បង្កើត CV ឥតគិតថ្លៃ (Free PDF)" : "Free CV & PDF Builder"}
                </span>
              </Link>
              <Link
                to="/skill-requests"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                <span>{t("profile.skillRequests")}</span>
                {pendingSkillRequests > 0 && (
                  <span className="profile-menu-badge">{pendingSkillRequests}</span>
                )}
              </Link>
              <Link
                to="/my-applications"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {t("profile.myApplications")}
              </Link>
              <Link
                to="/courses"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {t("profile.myCourses")}
              </Link>
            </>
          )}

          {role === "recruiter" && (
            <>
              <Link
                to="/recruiter/candidates"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {isKm ? "បេក្ខជន (Candidate ATS)" : "Candidate ATS"}
              </Link>
              <Link
                to="/skill-exchange"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {isKm ? "ប្តូរជំនាញ / ស្វែងរកសមាជិក" : "Skill Swap / Talent"}
              </Link>
              <Link
                to="/post-job"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {t("profile.postJob")}
              </Link>
              <Link
                to="/my-posts"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {t("profile.internshipDashboard")}
              </Link>
            </>
          )}

          {role === "mentor" && (
            <>
              <Link
                to="/sessions"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {isKm ? "ថ្នាក់បង្រៀន Live (Sessions)" : "Live Sessions"}
              </Link>
              <Link
                to="/mentorship"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {t("profile.myMentorships")}
              </Link>
            </>
          )}

          {role === "admin" && (
            <>
              <Link
                to="/admin"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {t("profile.adminPanel")}
              </Link>
              <Link
                to="/analytics"
                className="profile-menu-item"
                onClick={() => setOpen(false)}
              >
                {t("profile.analyticsDashboard")}
              </Link>
            </>
          )}

          <Link
            to="/settings"
            className="profile-menu-item"
            onClick={() => setOpen(false)}
          >
            {t("profile.settings")}
          </Link>

          <button
            className="profile-menu-item"
            type="button"
            onClick={handleLogout}
          >
            {t("profile.logout")}
          </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
