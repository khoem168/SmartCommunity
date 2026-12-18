import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiChevronDown, FiArrowRight, FiMoreHorizontal } from "react-icons/fi";

export default function MoreDropdown({ items = [], language }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const isKm = language === "km";
  const timerRef = useRef(null);
  const openedByHoverAtRef = useRef(0);
  const reduceMotion = useReducedMotion();

  // Check if any item in More is currently the active page
  const isMoreActive = items.some((item) => {
    if (item.path === "/") return location.pathname === "/";
    return location.pathname.startsWith(item.path);
  });

  const openTimerRef = useRef(null);

  const handleMouseEnter = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (window.innerWidth > 1040 && !isOpen) {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      openTimerRef.current = setTimeout(() => {
        openedByHoverAtRef.current = Date.now();
        setIsOpen(true);
      }, 120);
    }
  };

  const handleMouseLeave = () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 180);
  };

  const handleTriggerClick = () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (timerRef.current) clearTimeout(timerRef.current);
    // If hover opened the menu right before the user clicked, keep it open cleanly instead of slamming it shut
    if (isOpen && Date.now() - openedByHoverAtRef.current < 450) {
      openedByHoverAtRef.current = 0;
      return;
    }
    openedByHoverAtRef.current = 0;
    setIsOpen((prev) => !prev);
  };

  // Close when path changes
  useEffect(() => {
    Promise.resolve().then(() => setIsOpen(false));
  }, [location.pathname]);

  // Handle escape key and click outside
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!items || items.length === 0) return null;

  return (
    <div
      ref={dropdownRef}
      className={`nav-more-wrapper ${isOpen ? "open" : ""}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        className={`nav-item-link nav-more-trigger ${
          isMoreActive ? "on" : ""
        } ${isOpen ? "expanded" : ""}`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={handleTriggerClick}
        aria-label={isKm ? "មុខងារផ្សេងៗ (More)" : "More options"}
      >
        {isMoreActive && (
          <motion.span
            layoutId="nav-active-pill"
            className="nav-active-pill-bg"
            aria-hidden="true"
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 420, damping: 32 }
            }
          />
        )}
        <FiMoreHorizontal className="nav-item-icon" aria-hidden="true" />
        <span className="nav-item-label">{isKm ? "ផ្សេងៗ" : "More"}</span>
        <FiChevronDown
          className={`more-chevron ${isOpen ? "rotated" : ""}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="more-dropdown-card"
            role="menu"
            aria-label={isKm ? "មុខងារផ្សេងៗ" : "More features"}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            initial={
              reduceMotion
                ? { opacity: 1, x: "-50%" }
                : { opacity: 0, x: "-50%", y: -8, scale: 0.96 }
            }
            animate={{ opacity: 1, x: "-50%", y: 0, scale: 1 }}
            exit={
              reduceMotion
                ? { opacity: 0, x: "-50%" }
                : { opacity: 0, x: "-50%", y: -6, scale: 0.97 }
            }
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 0.18, ease: [0.16, 1, 0.3, 1] }
            }
          >
            <div className="more-dropdown-header">
              <span className="more-header-badge">
                {isKm ? "បន្ថែម" : "Features"}
              </span>
              <p className="more-tagline">
                {isKm
                  ? "ឧបករណ៍ និងមុខងារជំនួយបន្ថែម"
                  : "Additional tools and resources"}
              </p>
            </div>

            <div className="more-items-grid">
              {items.map((item) => {
                const Icon = item.icon;
                const isItemActive =
                  item.path === "/"
                    ? location.pathname === "/"
                    : location.pathname.startsWith(item.path);

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`more-menu-item ${isItemActive ? "current" : ""}`}
                    role="menuitem"
                    onClick={() => setIsOpen(false)}
                  >
                    {Icon && (
                      <div
                        className={`more-icon-box ${item.color || "blue"}`}
                        aria-hidden="true"
                      >
                        <Icon />
                      </div>
                    )}
                    <div className="more-item-text">
                      <div className="more-item-title-row">
                        <strong className="more-item-title">
                          {isKm ? item.labelKm : item.labelEn}
                        </strong>
                        {isItemActive && (
                          <span
                            className="more-active-dot"
                            title="Current page"
                          />
                        )}
                      </div>
                      {item.descEn && (
                        <span className="more-item-desc">
                          {isKm ? item.descKm : item.descEn}
                        </span>
                      )}
                    </div>
                    <FiArrowRight
                      className="more-item-arrow"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
