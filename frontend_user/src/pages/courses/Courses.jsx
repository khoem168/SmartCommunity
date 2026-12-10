import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FiArrowRight,
  FiBookOpen,
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiSearch,
  FiVideo,
  FiX,
  FiAward,
  FiLayers,
} from "react-icons/fi";
import CourseArtworkBanner from "../../components/ui/CourseArtworkBanner";
import { SkeletonGrid } from "../../components/ui/LoadingStates";
import { useLanguage } from "../../context/LanguageContext";
import { fetchCourses } from "../../services/courseService";
import { enrichCourseRecord } from "../../utils/bilingualCatalog";
import "./Courses.css";

const Courses = () => {
  const { language, t } = useLanguage();
  const isKm = language === "km";
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("search") || "";
  const setQuery = (value) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set("search", value);
        else next.delete("search");
        return next;
      },
      { replace: true },
    );
  };
  const [category, setCategory] = useState("All");

  useEffect(() => {
    fetchCourses()
      .then((response) => {
        const raw = response.courses || [];
        setCourses(raw.map((c, idx) => enrichCourseRecord(c, idx)));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ["All", ...new Set(courses.map((course) => course.category))],
    [courses],
  );

  const visibleCourses = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return courses.filter(
      (course) =>
        (category === "All" || course.category === category) &&
        (!needle ||
          String(course.titleEn || "").toLowerCase().includes(needle) ||
          String(course.titleKm || "").toLowerCase().includes(needle) ||
          String(course.descEn || "").toLowerCase().includes(needle) ||
          String(course.descKm || "").toLowerCase().includes(needle)),
    );
  }, [category, courses, query]);

  return (
    <main className="courses-page">
      <section className="courses-hero">
        <div className="container courses-hero-inner">
          <div className="courses-hero-content">
            <h1>
              {isKm
                ? "បណ្ណាល័យវគ្គសិក្សាបច្ចេកវិទ្យា"
                : "Tech Course Library"}
            </h1>
            <p className="courses-hero-desc">
              {isKm
                ? "អានឯកសារមេរៀន PDF ដោយឥតគិតថ្លៃគ្រប់វគ្គ និងដោះសោវីដេអូពេញលេញក្នុងតម្លៃ $12 ។"
                : "Free PDF study guides for every course, with optional full HD video unlock at $12."}
            </p>
            <div className="courses-hero-summary-line">
              <span>{isKm ? `${courses.length || 20} វគ្គសិក្សា` : `${courses.length || 20} Courses`}</span>
              <span aria-hidden="true">·</span>
              <span>{isKm ? "ឯកសារ PDF ឥតគិតថ្លៃ" : "Free PDF Guides"}</span>
              <span aria-hidden="true">·</span>
              <span>{isKm ? "វីដេអូ $12 / វគ្គ" : "$12 Video Unlock"}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="container courses-library">
        {/* Clean Unified Toolbar: Category Pills + Search */}
        <div className="courses-toolbar-top">
          <div
            className="course-category-scroll-track"
            aria-label={t("coursesPage.categoriesLabel")}
          >
            {categories.map((item) => {
              const matchedCourse = courses.find((c) => c.category === item);
              const label =
                item === "All"
                  ? isKm
                    ? "ទាំងអស់"
                    : "All"
                  : isKm && matchedCourse?.catKm
                    ? matchedCourse.catKm
                    : item;

              return (
                <button
                  type="button"
                  key={item}
                  className={`category-chip ${category === item ? "active" : ""}`}
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="course-search-wrapper">
            <FiSearch className="search-icon" />
            <input
              type="text"
              value={query}
              aria-label={t("coursesPage.searchPlaceholder")}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={
                isKm
                  ? "ស្វែងរកវគ្គសិក្សា…"
                  : "Search courses…"
              }
              className="course-search-input"
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                <FiX />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <SkeletonGrid
            className="courses-grid"
            count={6}
            label={t("coursesPage.loading")}
            variant="course"
          />
        ) : error ? (
          <div className="course-state error">
            <strong>{t("coursesPage.loadErrorTitle")}</strong>
            <p>{error}</p>
          </div>
        ) : visibleCourses.length ? (
          <div className="courses-grid">
            {visibleCourses.map((course) => {
              const coursePath = `/courses/${course.slug}`;
              const displayTitle = isKm ? course.titleKm : course.titleEn;
              const displayDesc = isKm ? course.descKm : course.descEn;
              const displayLevel = isKm ? course.levelKm : course.levelEn;
              const displayDuration = isKm
                ? course.durationKm || course.duration || "6 ម៉ោង"
                : course.durationEn || "6h 15m";

              return (
                <article key={course.id} className="ck-course-card">
                  <Link
                    to={coursePath}
                    className="ck-course-media-link"
                    aria-label={t("coursesPage.viewCourse", {
                      title: displayTitle,
                    })}
                  >
                    <CourseArtworkBanner course={course} />
                  </Link>

                  <div className="ck-course-body">
                    <div className="ck-card-quiet-meta">
                      <span className="ck-quiet-level">{displayLevel}</span>
                      <span className="ck-quiet-access">
                        {isKm ? "PDF ឥតគិតថ្លៃ · $12" : "Free PDF · $12"}
                      </span>
                    </div>

                    <h3 className="ck-card-title">
                      <Link to={coursePath} title={displayTitle}>
                        {displayTitle}
                      </Link>
                    </h3>

                    <p className="ck-card-desc">{displayDesc}</p>

                    <div className="ck-card-meta-row">
                      <span>
                        <FiBookOpen />
                        {course.lessons || course.lessonCount || 4}{" "}
                        {isKm ? "មេរៀន" : "Lessons"}
                      </span>
                      <span>
                        <FiClock />
                        {displayDuration}
                      </span>
                    </div>

                    <Link to={coursePath} className="ck-card-cta-full">
                      <span>
                        {course.isEnrolled
                          ? isKm
                            ? "ចូលរៀនបន្ត"
                            : "Continue Learning"
                          : isKm
                            ? "មើលមេរៀន"
                            : "View Course"}
                      </span>
                      <FiArrowRight className="cta-arrow" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="course-empty-state">
            <FiSearch className="empty-icon" />
            <strong>{isKm ? "រកមិនឃើញវគ្គសិក្សាដែលត្រូវនឹងពាក្យស្វែងរកទេ" : "No courses match your search"}</strong>
            <p>
              {isKm
                ? "សូមសាកល្បងផ្លាស់ប្តូរពាក្យគន្លឹះ ឬជ្រើសរើសប្រភេទវគ្គសិក្សា «ទាំងអស់» ឡើងវិញ។"
                : "Try adjusting your search terms or switch category to 'All Courses'."}
            </p>
            <button
              type="button"
              className="reset-search-btn"
              onClick={() => {
                setQuery("");
                setCategory("All");
              }}
            >
              {isKm ? "កំណត់ឡើងវិញទាំងអស់" : "Reset All Filters"}
            </button>
          </div>
        )}
      </section>
    </main>
  );
};

export default Courses;
