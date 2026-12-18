import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiAward,
  FiBookOpen,
  FiCheckCircle,
  FiClock,
  FiDownload,
  FiLock,
  FiPlay,
  FiUnlock,
  FiUser,
  FiUserPlus,
} from "react-icons/fi";
import { useGlobleContext } from "../../context/GlobleContext";
import {
  createKhqrCoursePayment,
  fetchCourse,
  fetchCourseLesson,
  fetchCourseProgress,
  markLessonComplete,
  unmarkLessonComplete,
  verifyKhqrCoursePayment,
} from "../../services/courseService";
import { fetchCareerBridge } from "../../services/careerService";
import { ButtonLoader, CardSkeleton } from "../../components/ui/LoadingStates";
import { useLanguage } from "../../context/LanguageContext";
import { enrichCourseRecord } from "../../utils/bilingualCatalog";
import BakongKhqrModal from "./BakongKhqrModal";
import "./CourseDetail.css";

const PAYMENT_POLL_MS = 4000;

const LESSON_KM_MAP = {
  "Welcome and course roadmap": {
    titleKm: "ស្វាគមន៍ និងផែនទីបង្ហាញផ្លូវនៃការសិក្សា React.js",
    descKm: "ស្វែងយល់ពីរចនាសម្ព័ន្ធគម្រោង React ទំនើប ការរៀបចំឧបករណ៍សិក្សា និងគោលដៅនៃវគ្គសិក្សា។",
  },
  "Components, props, and composition": {
    titleKm: "ការបង្កើត Components, Props និងការរៀបចំប្លង់ UI",
    descKm: "រៀនបំបែកផ្ទៃកម្មវិធីទៅជា Components ដែលអាចប្រើឡើងវិញបាន និងការបញ្ជូនទិន្នន័យតាមរយៈ Props។",
  },
  "State, effects, and API data": {
    titleKm: "ការគ្រប់គ្រង State, useEffect និងការទាញទិន្នន័យពី API",
    descKm: "អនុវត្តការគ្រប់គ្រងទិន្នន័យថាមវន្តជាមួយ React Hooks និងភ្ជាប់ទិន្នន័យពិតប្រាកដពី REST API។",
  },
  "Node and Express foundations": {
    titleKm: "មូលដ្ឋានគ្រឹះនៃប្រព័ន្ធ Node.js និង Express Server",
    descKm: "ស្វែងយល់ពីដំណើរការ Backend Server ការរៀបចំ Middleware និងរចនាសម្ព័ន្ធគម្រោងស្តង់ដារ។",
  },
  "REST routes and controllers": {
    titleKm: "ការរចនា RESTful Routes និង Controllers",
    descKm: "បង្កើត Endpoint សម្រាប់ CRUD ទិន្នន័យ ការត្រួតពិនិត្យទិន្នន័យ (Validation) និងការឆ្លើយតប JSON។",
  },
  "Authentication and database security": {
    titleKm: "ប្រព័ន្ធផ្ទៀងផ្ទាត់ JWT Authentication និងសុវត្ថិភាព Database",
    descKm: "ការពារប្រព័ន្ធ API ជាមួយ JWT Token ការអ៊ិនគ្រីបពាក្យសម្ងាត់ និងការភ្ជាប់ MySQL ប្រកបដោយសុវត្ថិភាព។",
  },
  "Design thinking introduction": {
    titleKm: "មូលដ្ឋានគ្រឹះនៃ Design Thinking និងការស្រាវជ្រាវអ្នកប្រើប្រាស់",
    descKm: "ស្វែងយល់ពីដំណើរការគិតបែប UX ការវិភាគតម្រូវការអ្នកប្រើប្រាស់ និងការរៀបចំ User Journey។",
  },
  "Wireframes and visual hierarchy": {
    titleKm: "ការគូសប្លង់ Wireframes និងរចនាសម្ព័ន្ធ Visual Hierarchy",
    descKm: "រៀបចំប្លង់គេហទំព័រ និងកម្មវិធីទូរស័ព្ទក្នុង Figma ដោយប្រើប្រាស់ប្រព័ន្ធ Grid, Typography និងពណ៌។",
  },
  "Prototype and usability test": {
    titleKm: "ការបង្កើត Interactive Prototype និងការធ្វើតេស្តអ្នកប្រើប្រាស់",
    descKm: "ភ្ជាប់ផ្ទាំងរចនាទៅជា Prototype ដែលអាចចុចសាកល្បងបាន និងរបៀបរៀបចំ Design Handoff សម្រាប់ Developer។",
  },
  "Python foundations and first program": {
    titleKm: "មូលដ្ឋានគ្រឹះភាសា Python និងការសរសេរកម្មវិធីដំបូង",
    descKm: "ស្វែងយល់ពីអថេរ (Variables) ប្រភេទទិន្នន័យ និងរចនាសម្ព័ន្ធកូដ Python សម្រាប់អ្នកចាប់ផ្តើមដំបូង។",
  },
  "Collections, functions, and reusable logic": {
    titleKm: "ការប្រើប្រាស់ Lists, Dictionaries និង Functions",
    descKm: "រៀបចំទិន្នន័យជាក្រុម និងបង្កើតអនុគមន៍ (Functions) ដើម្បីដោះស្រាយបញ្ហាទិន្នន័យដោយស្វ័យប្រវត្តិ។",
  },
  "Read, clean, and summarize data": {
    titleKm: "ការអាន សម្អាត និងវិភាគទិន្នន័យជាមួយ Python",
    descKm: "អនុវត្តការទាញយកទិន្នន័យពីឯកសារ CSV/JSON ការសម្អាតទិន្នន័យ និងការបង្កើតរបាយការណ៍សង្ខេប។",
  },
  "Relational database foundations": {
    titleKm: "មូលដ្ឋានគ្រឹះនៃប្រព័ន្ធ Relational Database និង SQL",
    descKm: "យល់ដឹងពីតារាងទិន្នន័យ (Tables), Primary/Foreign Keys និងរបៀបរក្សាទុកទិន្នន័យក្នុងប្រព័ន្ធ MySQL។",
  },
  "Query, filter, group, and join data": {
    titleKm: "ការប្រើប្រាស់ SELECT, WHERE, GROUP BY និង JOIN",
    descKm: "ស្ទាត់ជំនាញការសរសេរសំណួរ SQL ដើម្បីទាញយក និងភ្ជាប់ទិន្នន័យពីតារាងច្រើនក្នុងពេលតែមួយ។",
  },
  "Schema quality and database safety": {
    titleKm: "ការរចនា Schema ស្តង់ដារ និងសុវត្ថិភាពទិន្នន័យ",
    descKm: "រៀនពីការធ្វើ Normalization ការបង្កើត Indexes ដើម្បីបង្កើនល្បឿន និងការការពារទិន្នន័យ។",
  },
  "Git and repository foundations": {
    titleKm: "មូលដ្ឋានគ្រឹះនៃ Git Version Control និង Repository",
    descKm: "រៀនគ្រប់គ្រងកំណែប្រែកូដជាមួយពាក្យបញ្ជា git init, add, commit និងការតាមដានប្រវត្តិកូដ។",
  },
  "Branches, merges, and conflict resolution": {
    titleKm: "ការប្រើប្រាស់ Branches, Merge និងការដោះស្រាយ Conflict",
    descKm: "អនុវត្តការបំបែក Branch សម្រាប់មុខងារថ្មីៗ និងរបៀបបញ្ចូលកូដគ្នាដោយមិនបាត់បង់ទិន្នន័យ។",
  },
  "Pull requests and professional teamwork": {
    titleKm: "ការបង្កើត Pull Requests និងការធ្វើការងារជាក្រុមលើ GitHub",
    descKm: "ស្វែងយល់ពីលំហូរការងារ GitHub ក្នុងក្រុមហ៊ុន ការពិនិត្យកូដ (Code Review) និងការរៀបចំ Portfolio។",
  },
};

const money = (amount, currency) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "KHR" ? 0 : 2,
  }).format(Number(amount || 0));

const youtubeEmbed = (value) => {
  if (!value) return "";
  const trimmed = String(value).trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return `https://www.youtube-nocookie.com/embed/${trimmed}?autoplay=1&rel=0`;
  }
  try {
    const url = new URL(trimmed);
    let id = "";
    if (url.hostname === "youtu.be") {
      id = url.pathname.slice(1);
    } else if (url.hostname.includes("youtube.com") || url.hostname.includes("youtube-nocookie.com")) {
      id = url.searchParams.get("v") || url.pathname.split("/embed/")[1] || "";
    }
    return id
      ? `https://www.youtube-nocookie.com/embed/${id.split(/[?&/]/)[0]}?autoplay=1&rel=0`
      : "";
  } catch {
    return "";
  }
};

const countdownValue = (expiresAt) => {
  const remaining = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  const minutes = String(Math.floor(remaining / 60000)).padStart(2, "0");
  const seconds = String(Math.floor((remaining % 60000) / 1000)).padStart(
    2,
    "0",
  );
  return `${minutes}:${seconds}`;
};

const CourseDetail = () => {
  const { courseId: courseSlug } = useParams();
  const navigate = useNavigate();
  const { user } = useGlobleContext();
  const { language } = useLanguage();
  const isKm = language === "km";
  const [course, setCourse] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [selectedLessonId, setSelectedLessonId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [error, setError] = useState("");
  const [payment, setPayment] = useState(null);
  const [paymentState, setPaymentState] = useState("idle");
  const [paymentError, setPaymentError] = useState("");
  const [countdown, setCountdown] = useState("05:00");
  const [bridgeData, setBridgeData] = useState(null);
  // Lessons marked complete and the certificate, for signed-in members.
  const [progress, setProgress] = useState(null);
  const [progressBusy, setProgressBusy] = useState(false);
  const [justCertified, setJustCertified] = useState(false);
  const pollRef = useRef(null);
  const pollFailCountRef = useRef(0);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    fetchCourseProgress(courseSlug)
      .then((data) => { if (!cancelled) setProgress(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [courseSlug, user]);

  const completedIds = useMemo(() => new Set(progress?.completedLessonIds || []), [progress]);

  const toggleLessonComplete = async (lessonId) => {
    setProgressBusy(true);
    try {
      const next = completedIds.has(lessonId)
        ? await unmarkLessonComplete(courseSlug, lessonId)
        : await markLessonComplete(courseSlug, lessonId);
      setProgress(next);
      if (next.newlyIssued) setJustCertified(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setProgressBusy(false);
    }
  };

  const loadCourse = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchCourse(courseSlug);
      const enriched = response.course
        ? {
            ...enrichCourseRecord(response.course),
            lessons: Array.isArray(response.course.lessons)
              ? response.course.lessons
              : [],
            highlights: Array.isArray(response.course.highlights)
              ? response.course.highlights
              : [],
          }
        : null;
      setCourse(enriched);
      return enriched;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [courseSlug]);

  // Fetch optional Career Bridge recommendations asynchronously without blocking initial course paint
  useEffect(() => {
    let active = true;
    fetchCareerBridge()
      .then((bridge) => {
        if (active && bridge) setBridgeData(bridge);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [courseSlug, user?.id]);

  const selectLesson = useCallback(
    async (item) => {
      setSelectedLessonId(item.id);
      if (!user) {
        setLesson(null);
        return;
      }
      setLessonLoading(true);
      setError("");
      try {
        const response = await fetchCourseLesson(courseSlug, item.id);
        setLesson(response.lesson);
      } catch (err) {
        setLesson(null);
        setError(err.message);
      } finally {
        setLessonLoading(false);
      }
    },
    [courseSlug, user],
  );

  const matchingJobs = useMemo(() => {
    if (!course) return [];
    const cSlug = course.slug?.toLowerCase();
    const cTitle = course.title?.toLowerCase() || "";
    const cCat = course.category?.toLowerCase() || "";
    const highlights = (course.highlights || []).map((h) =>
      String(h).toLowerCase(),
    );

    const preMapped = bridgeData?.courseJobBridges?.find(
      (c) => c.courseSlug === cSlug || c.courseId === course.id,
    );
    if (preMapped?.jobs?.length) {
      return preMapped.jobs;
    }

    if (!bridgeData?.internships?.length) return [];
    return bridgeData.internships.filter((job) => {
      const reqs = (job.requirements || []).map((r) =>
        String(r).toLowerCase(),
      );
      return reqs.some(
        (r) =>
          cTitle.includes(r) ||
          r.includes(cTitle) ||
          cCat.includes(r) ||
          highlights.some((h) => h.includes(r) || r.includes(h)),
      );
    });
  }, [course, bridgeData]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(loadCourse)
      .then((loadedCourse) => {
        if (!active || !loadedCourse?.lessons?.length) return;
        selectLesson(loadedCourse.lessons[0]);
      });
    return () => {
      active = false;
    };
  }, [loadCourse, selectLesson, user]);

  const embedUrl = youtubeEmbed(lesson?.videoUrl);
  const paymentId = payment?.id || null;

  const clearPolling = useCallback(() => {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
    pollFailCountRef.current = 0;
  }, []);

  const closePayment = () => {
    clearPolling();
    setPayment(null);
    setPaymentState("idle");
    setPaymentError("");
  };

  const beginPayment = async () => {
    if (!user) {
      navigate(
        `/login?redirect=${encodeURIComponent(`/courses/${courseSlug}`)}`,
      );
      return;
    }
    setPaymentState("creating");
    setPaymentError("");
    try {
      const response = await createKhqrCoursePayment(course.id);
      if (response.enrolled) {
        await loadCourse();
        setPaymentState("success");
        return;
      }
      setPayment(response.payment);
      setCountdown(countdownValue(response.payment.expiresAt));
      setPaymentState("pending");
    } catch (err) {
      if (err.code === "COURSE_ALREADY_OWNED") {
        await loadCourse();
        setPaymentState("success");
      } else {
        setPaymentError(err.message);
        setPaymentState("error");
      }
    }
  };

  const pollPayment = useCallback(async () => {
    if (!paymentId) return;
    try {
      const response = await verifyKhqrCoursePayment(paymentId);
      if (response.confirmed) {
        clearPolling();
        setPayment((current) => ({ ...current, ...response.payment }));
        setPaymentState("success");
        const refreshed = await loadCourse();
        const firstUnlocked =
          refreshed?.lessons?.find((item) => item.id === selectedLessonId) ||
          refreshed?.lessons?.[0];
        if (firstUnlocked) await selectLesson(firstUnlocked);
        return;
      }
      pollFailCountRef.current = 0;
      setPaymentError("");
    } catch (err) {
      if (err.code === "KHQR_EXPIRED" || err.response?.status === 410) {
        clearPolling();
        setPaymentState("expired");
        setPaymentError(err.message);
        return;
      }
      pollFailCountRef.current += 1;
      // Ignore brief 1-2 poll network/WAF hiccups; only surface after 3 consecutive failures
      if (pollFailCountRef.current >= 3) {
        setPaymentError(
          isKm
            ? `កំពុងព្យាយាមផ្ទៀងផ្ទាត់ការទូទាត់ម្តងទៀត… ${err.message}`
            : `Checking payment… ${err.message}`,
        );
      }
    }
  }, [clearPolling, isKm, loadCourse, paymentId, selectLesson, selectedLessonId]);

  useEffect(() => {
    if (paymentState !== "pending" || !paymentId) return undefined;
    Promise.resolve().then(pollPayment);
    pollRef.current = window.setInterval(pollPayment, PAYMENT_POLL_MS);
    return clearPolling;
  }, [clearPolling, paymentId, paymentState, pollPayment]);

  useEffect(() => {
    if (paymentState !== "pending" || !payment?.expiresAt) return undefined;
    const update = () => {
      const next = countdownValue(payment.expiresAt);
      setCountdown(next);
      if (next === "00:00") {
        clearPolling();
        setPaymentState("expired");
        setPaymentError("This KHQR code expired. Generate a new one.");
      }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [clearPolling, payment?.expiresAt, paymentState]);

  useEffect(() => clearPolling, [clearPolling]);

  if (loading && !course) {
    return (
      <main className="course-detail-page">
        <div className="container course-detail-state">
          <CardSkeleton variant="detail" />
        </div>
      </main>
    );
  }

  if (error && !course) {
    return (
      <main className="course-detail-page">
        <div className="course-detail-state">
          <strong>{isKm ? "មិនអាចផ្ទុកវគ្គសិក្សាបានទេ" : "Course unavailable"}</strong>
          <p>{error}</p>
          <Link to="/courses" className="learning-button secondary">
            {isKm ? "ត្រឡប់ទៅបញ្ជីវគ្គសិក្សា" : "Back to courses"}
          </Link>
        </div>
      </main>
    );
  }

  if (!course) return null;

  const getLocalizedLessonTitle = (rawTitle) => {
    if (!isKm || !rawTitle) return rawTitle;
    return LESSON_KM_MAP[rawTitle]?.titleKm || rawTitle;
  };

  const getLocalizedLessonDesc = (rawTitle, rawDesc) => {
    if (!isKm) return rawDesc;
    return LESSON_KM_MAP[rawTitle]?.descKm || rawDesc;
  };

  return (
    <main className="course-detail-page">
      <section className="course-detail-hero is-clean">
        <div className="container">
          <div className="course-top-breadcrumb">
            <Link to="/courses" className="course-back">
              <FiArrowLeft /> {isKm ? "វគ្គសិក្សា" : "Courses"}
            </Link>
            <span className="course-crumb-sep" aria-hidden="true">/</span>
            <span className="course-crumb-pill">
              {isKm ? course.catKm || course.category : course.category}
            </span>
            <span className="course-crumb-sep" aria-hidden="true">·</span>
            <span className="course-crumb-pill">
              {isKm ? course.levelKm || course.level : course.level}
            </span>
            {course.isEnrolled && (
              <span className="course-crumb-owned">
                <FiCheckCircle /> {isKm ? "បានដោះសោពេញ" : "Enrolled"}
              </span>
            )}
          </div>

          <div className="course-detail-heading">
            <div className="course-hero-copy">
              <h1>{isKm ? course.titleKm || course.title : course.title}</h1>
              <p>{isKm ? course.descKm || course.description : course.description}</p>
              <div className="course-detail-meta">
                <span>
                  <FiBookOpen /> {course.lessonCount} {isKm ? "មេរៀន" : "lessons"}
                </span>
                <span>
                  <FiClock /> {isKm ? course.durationKm || course.duration : course.durationEn || course.duration}
                </span>
                <span>
                  <FiUser /> {course.instructor}
                </span>
              </div>
            </div>

            {!course.isEnrolled && (
              <aside className="course-price-card is-compact">
                {user ? (
                  <>
                    <div className="price-card-top">
                      <strong>{money(course.price || 12, course.currency || "USD")}</strong>
                      <span className="price-khqr-chip">Bakong KHQR</span>
                    </div>
                    <ul className="price-card-perks">
                      <li>
                        <FiCheckCircle />
                        <span>{isKm ? "ឯកសារ PDF ឥតគិតថ្លៃ" : "Free PDF Study Guides"}</span>
                      </li>
                      <li>
                        <FiCheckCircle />
                        <span>{isKm ? "វីដេអូ HD គ្រប់មេរៀន" : "Full HD Video Lessons"}</span>
                      </li>
                      <li>
                        <FiCheckCircle />
                        <span>{isKm ? "វិញ្ញាបនបត្របញ្ចប់វគ្គ" : "Completion Certificate"}</span>
                      </li>
                    </ul>
                    <button
                      type="button"
                      className="learning-button primary full"
                      onClick={beginPayment}
                      disabled={paymentState === "creating"}
                    >
                      {paymentState === "creating" ? (
                        <ButtonLoader>{isKm ? "កំពុងបង្កើត KHQR…" : "Creating KHQR…"}</ButtonLoader>
                      ) : (
                        <>
                          <FiUnlock />
                          <span>
                            {isKm
                              ? `ដោះសោវីដេអូ · ${money(course.price || 12, course.currency || "USD")}`
                              : `Unlock Videos · ${money(course.price || 12, course.currency || "USD")}`}
                          </span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="price-card-top">
                      <strong>{isKm ? "PDF ឥតគិតថ្លៃ" : "Free PDF"}</strong>
                    </div>
                    <ul className="price-card-perks">
                      <li>
                        <FiCheckCircle />
                        <span>{isKm ? "អាន & ទាញយក PDF ឥតគិតថ្លៃ" : "Free PDF study guides"}</span>
                      </li>
                      <li>
                        <FiCheckCircle />
                        <span>{isKm ? "តាមដានវឌ្ឍនភាពសិក្សា" : "Track lesson progress"}</span>
                      </li>
                      <li>
                        <FiCheckCircle />
                        <span>{isKm ? "វិញ្ញាបនបត្រឌីជីថល" : "Digital certificate"}</span>
                      </li>
                    </ul>
                    <Link
                      to={`/register?redirect=${encodeURIComponent(`/courses/${courseSlug}`)}`}
                      className="learning-button primary full"
                    >
                      <FiUserPlus />
                      <span>{isKm ? "បង្កើតគណនីឥតគិតថ្លៃ" : "Create Free Account"}</span>
                    </Link>
                    <Link
                      to={`/login?redirect=${encodeURIComponent(`/courses/${courseSlug}`)}`}
                      className="course-signin-link"
                    >
                      {isKm ? "មានគណនីរួចហើយ? ចូលប្រើ" : "Already have an account? Sign in"}
                    </Link>
                  </>
                )}
              </aside>
            )}
          </div>
        </div>
      </section>

      <section className="container course-classroom">
        <aside className="lesson-sidebar">
          <header className="lesson-sidebar-head">
            <strong>
              {isKm ? "មេរៀន" : "Lessons"} ({course.lessonCount})
            </strong>
            {user && progress && progress.total > 0 && (
              <span className="lesson-progress-ratio">
                {progress.completed}/{progress.total}
              </span>
            )}
          </header>

          {user && progress && progress.total > 0 && (
            <div className="course-progress-slim">
              <div
                className="course-progress-bar"
                role="progressbar"
                aria-valuenow={progress.progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={isKm ? "វឌ្ឍនភាពវគ្គសិក្សា" : "Course progress"}
              >
                <span style={{ width: `${progress.progressPercent}%` }} />
              </div>
              {progress.certificate && (
                <Link className="course-certificate-link" to={`/certificates/${progress.certificate.code}`}>
                  <FiAward /> {isKm ? "មើលវិញ្ញាបនបត្រ" : "View certificate"}
                </Link>
              )}
            </div>
          )}

          <div className="lesson-list">
            {course.lessons.map((item) => {
              const isDone = completedIds.has(item.id);
              const isActive = selectedLessonId === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`lesson-item ${isActive ? "active" : ""}`}
                  onClick={() => selectLesson(item)}
                >
                  <span className={`lesson-item-icon${isDone ? " done" : ""}`}>
                    {isDone ? (
                      <FiCheckCircle aria-label={isKm ? "បានបញ្ចប់" : "Completed"} />
                    ) : (
                      item.position
                    )}
                  </span>
                  <span className="lesson-item-body">
                    <strong>{getLocalizedLessonTitle(item.title)}</strong>
                  </span>
                  <em className="lesson-item-time">
                    {item.durationMinutes}{isKm ? "នាទី" : "m"}
                  </em>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="lesson-workspace">
          {lessonLoading ? (
            <div className="lesson-placeholder">
              <ButtonLoader>{isKm ? "កំពុងផ្ទុកមេរៀន…" : "Loading lesson…"}</ButtonLoader>
            </div>
          ) : !user ? (
            <div className="video-shell">
              <div className="video-locked-paywall is-calm">
                <img
                  src={course.thumbnailUrl || course.fallbackThumbnailUrl}
                  alt={isKm ? course.titleKm : course.title}
                  className="video-locked-thumb"
                  onError={(e) => {
                    if (
                      course.fallbackThumbnailUrl &&
                      e.currentTarget.src !== course.fallbackThumbnailUrl
                    ) {
                      e.currentTarget.src = course.fallbackThumbnailUrl;
                    }
                  }}
                />
                <div className="video-locked-overlay">
                  <span className="video-locked-icon">
                    <FiLock />
                  </span>
                  <h3>
                    {isKm
                      ? "ចូលគណនីដើម្បីអាន PDF ឥតគិតថ្លៃ"
                      : "Sign in to read free lesson PDFs"}
                  </h3>
                  <div className="guest-gate-cta-row">
                    <Link
                      to={`/register?redirect=${encodeURIComponent(`/courses/${courseSlug}`)}`}
                      className="learning-button primary"
                    >
                      <FiUserPlus /> {isKm ? "បង្កើតគណនីឥតគិតថ្លៃ" : "Create Free Account"}
                    </Link>
                    <Link
                      to={`/login?redirect=${encodeURIComponent(`/courses/${courseSlug}`)}`}
                      className="learning-button secondary"
                    >
                      {isKm ? "ចូលគណនី" : "Sign In"}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : lesson ? (
            <>
              {/* 1. Clean 16:9 Player Shell */}
              <div className="video-shell">
                {course.isEnrolled && embedUrl ? (
                  <iframe
                    src={embedUrl}
                    title={lesson.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                ) : (
                  <div className="video-locked-paywall is-calm">
                    <img
                      src={course.thumbnailUrl || course.fallbackThumbnailUrl}
                      alt={getLocalizedLessonTitle(lesson.title)}
                      className="video-locked-thumb"
                      onError={(e) => {
                        if (
                          course.fallbackThumbnailUrl &&
                          e.currentTarget.src !== course.fallbackThumbnailUrl
                        ) {
                          e.currentTarget.src = course.fallbackThumbnailUrl;
                        }
                      }}
                    />
                    <div className="video-locked-overlay">
                      <span className="video-locked-icon">
                        <FiLock />
                      </span>
                      <h3>
                        {isKm
                          ? `វីដេអូមេរៀនពេញលេញ · ${money(course.price || 12, course.currency || "USD")}`
                          : `Full HD Video · ${money(course.price || 12, course.currency || "USD")}`}
                      </h3>
                      <p>
                        {isKm
                          ? "បង់តែម្តងតាម Bakong KHQR ដើម្បីទស្សនាវីដេអូគ្រប់មេរៀន"
                          : "One-time Bakong KHQR payment unlocks all video lessons"}
                      </p>
                      <button
                        type="button"
                        className="learning-button primary"
                        onClick={beginPayment}
                      >
                        <FiPlay />{" "}
                        {isKm
                          ? `ដោះសោវីដេអូទាំងអស់ (${money(course.price || 12, course.currency || "USD")})`
                          : `Unlock All Videos (${money(course.price || 12, course.currency || "USD")})`}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Single Clean Unified Lesson Info + Action Bar */}
              <article className="lesson-detail is-clean">
                <div className="lesson-clean-row">
                  <div className="lesson-clean-copy">
                    <span className="lesson-clean-meta">
                      {isKm ? `មេរៀនទី ${lesson.position}` : `Lesson ${lesson.position}`}
                      {" · "}
                      {lesson.durationMinutes} {isKm ? "នាទី" : "min"}
                    </span>
                    <h2>{getLocalizedLessonTitle(lesson.title)}</h2>
                    <p>{getLocalizedLessonDesc(lesson.title, lesson.description)}</p>
                  </div>

                  <div className="lesson-clean-actions">
                    {lesson.pdfUrl && (
                      <a
                        href={lesson.pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="lesson-pdf-pill-btn"
                      >
                        <FiDownload />
                        <span>{isKm ? "បើក PDF ឥតគិតថ្លៃ" : "Free PDF"}</span>
                      </a>
                    )}
                    {progress && (
                      <button
                        type="button"
                        className={`lesson-complete-btn${completedIds.has(lesson.id) ? " done" : ""}`}
                        onClick={() => toggleLessonComplete(lesson.id)}
                        disabled={progressBusy}
                        aria-pressed={completedIds.has(lesson.id)}
                      >
                        <FiCheckCircle />
                        <span>
                          {completedIds.has(lesson.id)
                            ? isKm
                              ? "បានបញ្ចប់"
                              : "Completed"
                            : isKm
                              ? "សម្គាល់ថាបានរៀន"
                              : "Mark Complete"}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {justCertified && progress?.certificate && (
                  <div className="course-certified-banner" role="status">
                    <FiAward />
                    <div>
                      <strong>
                        {isKm
                          ? "អបអរសាទរ! អ្នកបានបញ្ចប់វគ្គសិក្សានេះ។"
                          : "Congratulations! You finished this course."}
                      </strong>
                      <Link to={`/certificates/${progress.certificate.code}`}>
                        {isKm ? "មើល និងទាញយកវិញ្ញាបនបត្រ" : "View and download your certificate"}
                      </Link>
                    </div>
                  </div>
                )}
              </article>
            </>
          ) : (
            <div className="lesson-placeholder">
              <FiBookOpen />
              <strong>{isKm ? "ជ្រើសរើសមេរៀនដើម្បីចាប់ផ្តើម" : "Select a lesson to begin"}</strong>
            </div>
          )}
        </div>
      </section>

      <section className="container course-outcomes is-clean">
        <h2>{isKm ? "អ្វីដែលអ្នកនឹងរៀន" : "What you will learn"}</h2>
        <div className="outcome-grid">
          {(isKm && course.outcomesKm?.length ? course.outcomesKm : course.highlights).map(
            (item) => (
              <span key={item}>
                <FiCheckCircle /> {item}
              </span>
            ),
          )}
        </div>
      </section>

      {matchingJobs.length > 0 && (
        <section className="container course-career-bridge-section">
          <div className="course-career-bridge-card is-clean">
            <div className="bridge-clean-head">
              <h2>{isKm ? "ឱកាសការងារពាក់ព័ន្ធ" : "Related Jobs & Internships"}</h2>
              <Link to="/jobs" className="course-view-all-link">
                {isKm ? "មើលការងារទាំងអស់ →" : "Explore All Jobs →"}
              </Link>
            </div>
            <div className="course-jobs-list">
              {matchingJobs.slice(0, 3).map((job) => (
                <article key={job.id} className="course-job-item">
                  <div className="course-job-main">
                    <h4>{job.title}</h4>
                    <p className="course-job-meta">
                      {job.company} · {job.location}
                      {job.isRemote ? (isKm ? " · ពីចម្ងាយ" : " · Remote") : ""}
                    </p>
                  </div>
                  <div className="course-job-reqs">
                    {(Array.isArray(job.requirements)
                      ? job.requirements
                      : String(job.requirements || "").split(",")
                    )
                      .map((r) => String(r).replace(/^[\s[\]"']+|[\s[\]"']+$/g, "").trim())
                      .filter(Boolean)
                      .slice(0, 3)
                      .map((r) => (
                        <span key={r} className="course-req-pill">
                          {r}
                        </span>
                      ))}
                  </div>
                  <Link to="/jobs" className="learning-button secondary small">
                    {isKm ? "មើលលម្អិត →" : "View Job →"}
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <BakongKhqrModal
        isOpen={Boolean(
          payment || paymentState === "creating" || paymentState === "error",
        )}
        isKm={isKm}
        course={course}
        payment={payment}
        paymentState={paymentState}
        paymentError={paymentError}
        countdown={countdown}
        money={money}
        onClose={closePayment}
        onRetry={beginPayment}
      />
    </main>
  );
};

export default CourseDetail;
