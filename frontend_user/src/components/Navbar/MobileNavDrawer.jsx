import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  FiX,
  FiChevronDown,
  FiLayout,
  FiSun,
  FiMoon,
  FiLogOut,
  FiUser,
  FiArrowRight,
  FiBell,
  FiGlobe,
} from "react-icons/fi";
import logo from "../../assets/logo/logo-mark.png";
import UserAvatar from "../ui/UserAvatar";

export default function MobileNavDrawer({
  isOpen,
  onClose,
  pillars,
  workspace,
  user,
  onLogout,
  language,
  onToggleLanguage,
  isDark,
  onToggleTheme,
  unreadNotifications = 0,
}) {
  const location = useLocation();
  const isKm = language === "km";
  const reduceMotion = useReducedMotion();
  // Open the first pillar by default on mobile
  const [expandedPillarId, setExpandedPillarId] = useState(
    pillars[0]?.id || "learning",
  );

  // Close drawer only when user navigates to a different route (NOT on initial mount!)
  const prevPathRef = useRef(location.pathname);
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      onClose();
    }
  }, [location.pathname, onClose]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    // Prevent body scroll when drawer is open
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="mobile-drawer-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onClick={onClose}
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.2 }}
        >
          <motion.div
            className="mobile-drawer-content"
            onClick={(e) => e.stopPropagation()}
            initial={reduceMotion ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { x: "100%" }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 360, damping: 34 }
            }
          >
        {/* Drawer Header */}
        <div className="mobile-drawer-header">
          <Link to="/" className="nav-glass-logo" onClick={onClose}>
            <img
              src={logo}
              alt=""
              className="nav-logo-icon"
            />
            <span>
              Smart <span className="logo-accent">Community</span>
            </span>
          </Link>

          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <FiX />
          </button>
        </div>

        {/* User Status / Workspace Shortcut */}
        <div className="drawer-user-section">
          {user ? (
            <div className="drawer-profile-box">
              <UserAvatar user={user} className="drawer-avatar" />
              <div className="drawer-profile-info">
                <strong>{user.fullName || user.email}</strong>
                <span className={`drawer-role-tag role-${user.role || "student"}`}>
                  {isKm
                    ? user.role === "recruiter"
                      ? user.companyVerificationStatus === "pending"
                        ? "គណនីក្រុមហ៊ុន · រង់ចាំអនុម័ត"
                        : "គណនីក្រុមហ៊ុន / អ្នកជ្រើសរើស"
                      : user.role === "mentor"
                        ? user.mentorVerificationStatus === "pending"
                          ? "គណនីអ្នកណែនាំ · រង់ចាំអនុម័ត"
                          : "គណនីអ្នកណែនាំ 1:1"
                        : user.role === "admin"
                          ? "អ្នកគ្រប់គ្រងប្រព័ន្ធ"
                          : "គណនីសិស្ស / និស្សិត"
                    : user.role === "recruiter"
                      ? user.companyVerificationStatus === "pending"
                        ? "RECRUITER · PENDING"
                        : "RECRUITER ACCOUNT"
                      : user.role === "mentor"
                        ? user.mentorVerificationStatus === "pending"
                          ? "MENTOR · PENDING"
                          : "MENTOR ACCOUNT"
                        : user.role === "admin"
                          ? "SUPER ADMIN"
                          : "STUDENT ACCOUNT"}
                </span>
              </div>
            </div>
          ) : (
            <div className="drawer-guest-box">
              <p>
                {isKm
                  ? "សូមស្វាគមន៍មកកាន់ Smart Community"
                  : "Welcome to Smart Community"}
              </p>
              <div className="drawer-guest-actions">
                <Link
                  to="/login"
                  className="drawer-auth-btn outline"
                  onClick={onClose}
                >
                  {isKm ? "ចូលគណនី" : "Sign in"}
                </Link>
                <Link
                  to="/register"
                  className="drawer-auth-btn primary"
                  onClick={onClose}
                >
                  {isKm ? "ចុះឈ្មោះ" : "Get Started"}
                </Link>
              </div>
            </div>
          )}

          {user && (
            <div className="drawer-quick-shortcuts">
              <Link
                to={workspace.path}
                className="drawer-workspace-btn"
                onClick={onClose}
              >
                <FiLayout className="workspace-icon" />
                <span>{isKm ? workspace.labelKm : workspace.labelEn}</span>
                <FiArrowRight className="workspace-arrow" />
              </Link>

              <Link
                to="/notifications"
                className="drawer-notif-btn"
                onClick={onClose}
              >
                <div className="drawer-notif-icon-wrap">
                  <FiBell className="drawer-notif-icon" />
                  {unreadNotifications > 0 && (
                    <span className="drawer-notif-badge">
                      {unreadNotifications > 99 ? "99+" : unreadNotifications}
                    </span>
                  )}
                </div>
                <span>{isKm ? "ការជូនដំណឹង" : "Notifications"}</span>
                {unreadNotifications > 0 ? (
                  <span className="drawer-notif-unread-text">
                    {unreadNotifications} {isKm ? "ថ្មី" : "new"}
                  </span>
                ) : (
                  <FiArrowRight className="workspace-arrow" />
                )}
              </Link>
            </div>
          )}
        </div>

        {/* Accordion Pillars */}
        <div className="drawer-pillars-list">
          {pillars.map((pillar) => {
            const isExpanded = expandedPillarId === pillar.id;

            return (
              <div
                key={pillar.id}
                className={`drawer-pillar-group ${isExpanded ? "open" : ""}`}
              >
                <button
                  type="button"
                  className="drawer-pillar-header"
                  onClick={() =>
                    setExpandedPillarId((curr) =>
                      curr === pillar.id ? null : pillar.id,
                    )
                  }
                  aria-expanded={isExpanded}
                >
                  <div className="drawer-pillar-title-wrap">
                    <span className="drawer-pillar-num">
                      {pillar.pillarNumber || "•"}
                    </span>
                    <strong>{isKm ? pillar.labelKm : pillar.labelEn}</strong>
                  </div>
                  <FiChevronDown
                    className={`drawer-chevron ${isExpanded ? "rotated" : ""}`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      className="drawer-pillar-links"
                      initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }
                      }
                      style={{ overflow: "hidden" }}
                    >
                      {pillar.items.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                          item.path === "/"
                            ? location.pathname === "/"
                            : location.pathname.startsWith(item.path);

                        return (
                          <Link
                            key={item.path}
                            to={item.path}
                            className={`drawer-item-link ${
                              isActive ? "active" : ""
                            }`}
                            onClick={onClose}
                          >
                            <div
                              className={`drawer-item-icon ${
                                item.color || "blue"
                              }`}
                            >
                              <Icon />
                            </div>
                            <div className="drawer-item-text">
                              <span className="drawer-item-title">
                                {isKm ? item.labelKm : item.labelEn}
                              </span>
                              <small className="drawer-item-desc">
                                {isKm ? item.descKm : item.descEn}
                              </small>
                            </div>
                            {isActive && <span className="drawer-active-dot" />}
                          </Link>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Footer Quick Controls */}
        <div className="mobile-drawer-footer">
          <div className="drawer-footer-actions">
            <button
              type="button"
              className="drawer-action-btn"
              onClick={onToggleLanguage}
            >
              <FiGlobe className="lang-globe-icon" aria-hidden="true" />
              <span>{language === "km" ? "English" : "ភាសាខ្មែរ"}</span>
            </button>

            <button
              type="button"
              className="drawer-action-btn"
              onClick={onToggleTheme}
            >
              {isDark ? <FiSun /> : <FiMoon />}
              <span>
                {isDark
                  ? isKm
                    ? "ផ្ទៃភ្លឺ"
                    : "Light Mode"
                  : isKm
                    ? "ផ្ទៃងងឹត"
                    : "Dark Mode"}
              </span>
            </button>
          </div>

          {user && (
            <div className="drawer-footer-actions">
              <Link
                to="/profile"
                className="drawer-action-btn"
                onClick={onClose}
              >
                <FiUser /> <span>{isKm ? "ប្រវត្តិរូប" : "Profile"}</span>
              </Link>
              <button
                type="button"
                className="drawer-logout-btn"
                onClick={() => {
                  onClose();
                  if (onLogout) onLogout();
                }}
              >
                <FiLogOut /> <span>{isKm ? "ចាកចេញ" : "Log out"}</span>
              </button>
            </div>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
