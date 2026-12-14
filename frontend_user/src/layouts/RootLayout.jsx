import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { useLocation, useOutlet } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer";
import TabBar from "../components/Navbar/TabBar";
import { FaChevronUp } from "react-icons/fa";
import { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import RealtimeToastHub from "../components/ui/RealtimeToastHub";
import CommandPalette from "../components/ui/CommandPalette";
import AssistantWidget from "../components/assistant/AssistantWidget";

const RootLayout = () => {
  const location = useLocation();
  const outlet = useOutlet();
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });
  const { t } = useLanguage();
  const scrollUpPage = () => {
    window.scrollTo({
      top: 0,
      behavior: reduceMotion ? "instant" : "smooth",
    });
  };
  const [showButton, setShowButton] = useState(false);

  useEffect(() => {
    if (location.hash) return;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const handleScroll = () => {
      setShowButton(window.scrollY > 500);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // Lightweight GPU-friendly Cursor Spotlight coordinate tracker for interactive cards
  useEffect(() => {
    if (reduceMotion) return undefined;
    const finePointer =
      typeof window !== "undefined" &&
      window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches;
    if (!finePointer) return undefined;

    const CARD_SELECTOR =
      ".ck-course-card, .ck-pillar-card, .ck-hub-card, .ck-supporter-card, .ck-supporter-hero-card, .mentor-card, .job-card, .hub-match-card, .session-card";
    const handlePointerMove = (e) => {
      const card = e.target?.closest?.(CARD_SELECTOR);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${Math.round(e.clientX - rect.left)}px`);
      card.style.setProperty("--my", `${Math.round(e.clientY - rect.top)}px`);
    };

    document.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => document.removeEventListener("pointermove", handlePointerMove);
  }, [reduceMotion]);

  return (
    <div className="app-shell">
      <div className="bg-blobs" aria-hidden="true">
        <i className="blob b1" />
        <i className="blob b2" />
        <i className="blob b3" />
      </div>

      <a className="skip-link" href="#main-content">
        {t("common.skipContent")}
      </a>
      <Navbar />
      {!reduceMotion && (
        <motion.div
          className="sc-scroll-progress"
          style={{ scaleX: smoothProgress }}
          aria-hidden="true"
        />
      )}
      <div className="app-content" id="main-content">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            className="route-transition"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -3 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 0.17, ease: [0.16, 1, 0.3, 1] }
            }
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </div>
      <Footer />
      <TabBar />
      <CommandPalette />
      <RealtimeToastHub />
      <AssistantWidget />
      <AnimatePresence>
        {showButton && (
          <motion.button
            type="button"
            className="scroll-up"
            onClick={scrollUpPage}
            aria-label={t("common.scrollTop")}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.82, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.82, y: 12 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 420, damping: 28 }
            }
            whileHover={reduceMotion ? undefined : { y: -2, scale: 1.05 }}
            whileTap={reduceMotion ? undefined : { scale: 0.94 }}
          >
            <FaChevronUp size={17} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};
export default RootLayout;
