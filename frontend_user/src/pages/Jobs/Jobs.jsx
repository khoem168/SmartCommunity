import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  IoArrowForwardOutline,
  IoBookOutline,
  IoBriefcaseOutline,
  IoBusinessOutline,
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoCloseOutline,
  IoCloudUploadOutline,
  IoCompassOutline,
  IoDocumentTextOutline,
  IoEyeOutline,
  IoFlashOutline,
  IoLocationOutline,
  IoPeopleOutline,
  IoRocketOutline,
  IoSearchOutline,
  IoSparklesOutline,
  IoTimeOutline,
  IoWarningOutline,
} from "react-icons/io5";
import {
  applyInternshipRequest,
  fetchInternshipApplications,
  fetchInternships,
} from "../../services/platformService";
import { useGlobleContext } from "../../context/GlobleContext";
import AntigravityField from "../../components/ui/AntigravityField";
import { ButtonLoader, SkeletonGrid } from "../../components/ui/LoadingStates";
import { useLanguage } from "../../context/LanguageContext";
import {
  enrichInternshipRecord,
  FEATURED_INTERNSHIPS_ROSTER,
} from "../../utils/bilingualCatalog";
import "./Jobs.css";

const formatType = (type = "") =>
  type.replace("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());

const cleanRequirements = (raw) => {
  if (!raw) return [];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map((s) => String(s).replace(/^["'[\]\s]+|["'[\]\s]+$/g, ""))
          .filter(Boolean);
      }
    } catch {
      return raw
        .split(",")
        .map((s) => s.replace(/^["'[\]\s]+|["'[\]\s]+$/g, "").trim())
        .filter(Boolean);
    }
  }
  if (Array.isArray(raw)) {
    return raw.flatMap((r) => {
      if (typeof r === "string") {
        if (r.startsWith("[") || r.endsWith("]")) {
          try {
            const parsed = JSON.parse(r);
            if (Array.isArray(parsed)) {
              return parsed
                .map((s) => String(s).replace(/^["'[\]\s]+|["'[\]\s]+$/g, "").trim())
                .filter(Boolean);
            }
          } catch {
            // fallback
          }
        }
        const clean = r.replace(/^["'[\]\s]+|["'[\]\s]+$/g, "").trim();
        return clean ? [clean] : [];
      }
      return [r];
    });
  }
  return [];
};

const formatDate = (value) =>
  value
    ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString()
    : "Open deadline";

const Jobs = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetJobId = searchParams.get("jobId") || "";
  const openDetailParam = searchParams.get("detail") === "1";
  const openApplyParam = searchParams.get("apply") === "1";
  const { user } = useGlobleContext();
  const { t, language } = useLanguage();
  const isKm = language === "km";
  const canApplyAsStudent = !user || user.role === "student";
  const [internships, setInternships] = useState([]);
  const [applications, setApplications] = useState([]);
  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [type, setType] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [currentTime] = useState(() => Date.now());
  const [matchFilter, setMatchFilter] = useState("");
  const [expandedBridgeId, setExpandedBridgeId] = useState(null);
  const [detailJob, setDetailJob] = useState(null);
  const [applyingJob, setApplyingJob] = useState(null);
  const [applicationForm, setApplicationForm] = useState({
    resume: null,
    coverLetter: "",
    portfolioUrl: "",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadJobs = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const rows = await fetchInternships();
      setInternships(Array.isArray(rows) && rows.length > 0 ? rows : FEATURED_INTERNSHIPS_ROSTER);
      if (user?.role === "student") {
        const response = await fetchInternshipApplications();
        setApplications(response.applications || []);
      } else {
        setApplications([]);
      }
    } catch (err) {
      setError(err.message || "Unable to load internship listings.");
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam !== null) {
      Promise.resolve().then(() => setQuery(qParam));
    }
  }, [searchParams]);

  useEffect(() => {
    if (!targetJobId || isLoading || internships.length === 0) return;
    const el = document.getElementById(`job-card-${targetJobId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const matchedIdx = internships.findIndex((j) => String(j.id) === String(targetJobId));
    if (matchedIdx < 0) return;
    const matchedJob = internships[matchedIdx];
    const enriched = enrichInternshipRecord(matchedJob, matchedIdx);
    if (openDetailParam) {
      Promise.resolve().then(() => setDetailJob({ ...matchedJob, _enriched: enriched }));
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("detail");
          return next;
        },
        { replace: true },
      );
    } else if (openApplyParam) {
      if (!user) {
        navigate(`/register?redirect=${encodeURIComponent(`/jobs?jobId=${matchedJob.id}&apply=1`)}`);
        return;
      }
      Promise.resolve().then(() => {
        if (user.role === "student" && !matchedJob.isFeaturedPreview) {
          setApplyingJob({ ...matchedJob, _enriched: enriched });
          setApplicationForm({ resume: null, coverLetter: "", portfolioUrl: "" });
        } else {
          setDetailJob({ ...matchedJob, _enriched: enriched });
        }
      });
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("apply");
          return next;
        },
        { replace: true },
      );
    }
  }, [targetJobId, openDetailParam, openApplyParam, isLoading, internships, user, navigate, setSearchParams]);

  useEffect(() => {
    if (!detailJob && !applyingJob) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setDetailJob(null);
        setApplyingJob(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailJob, applyingJob]);

  useEffect(() => {
    Promise.resolve()
      .then(loadJobs)
      .catch(() => undefined);
  }, [loadJobs]);

  const visibleInternships = useMemo(() => {
    const search = query.trim().toLowerCase();
    return internships.filter((item) => {
      const text = [
        item.title,
        item.company,
        item.category,
        item.description,
        ...(item.requirements || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchFilterPass =
        matchFilter === "high"
          ? item.matchScore !== null && item.matchScore >= 75
          : matchFilter === "medium"
            ? item.matchScore !== null && item.matchScore >= 50
            : true;

      return (
        (!search || text.includes(search)) &&
        (!type || item.internshipType === type) &&
        (!remoteOnly || item.isRemote) &&
        matchFilterPass
      );
    });
  }, [internships, matchFilter, query, remoteOnly, type]);

  const appliedIds = useMemo(
    () =>
      new Set(
        applications.map((application) => Number(application.internshipId)),
      ),
    [applications],
  );

  const openApplication = (internship, enriched) => {
    if (!user) {
      navigate(`/register?redirect=${encodeURIComponent(`/jobs?jobId=${internship.id}&apply=1`)}`);
      return;
    }
    if (user.role !== "student") {
      setError(
        isKm
          ? "មានតែគណនីសិស្សប៉ុណ្ណោះដែលអាចដាក់ពាក្យកម្មសិក្សាបាន។"
          : "Only student accounts can apply for internships.",
      );
      return;
    }
    if (internship.isFeaturedPreview) {
      navigate("/cv-studio");
      return;
    }
    setDetailJob(null);
    setApplyingJob({ ...internship, _enriched: enriched });
    setApplicationForm({ resume: null, coverLetter: "", portfolioUrl: "" });
    setError("");
    setSuccess("");
  };

  const openJobDetail = (internship, enriched) => {
    setApplyingJob(null);
    setDetailJob({ ...internship, _enriched: enriched });
  };

  const submitApplication = async (event, internship) => {
    event.preventDefault();
    if (!applicationForm.resume) {
      setError(isKm ? "សូមជ្រើសរើសឯកសារ CV ជាប្រភេទ PDF។" : "Choose your CV in PDF format.");
      return;
    }
    if (
      applicationForm.resume.type !== "application/pdf" &&
      !applicationForm.resume.name.toLowerCase().endsWith(".pdf")
    ) {
      setError(isKm ? "ឯកសារ CV ត្រូវតែជាប្រភេទ PDF។" : "Your CV must be a PDF file.");
      return;
    }
    if (applicationForm.resume.size > 4 * 1024 * 1024) {
      setError(
        isKm
          ? "ឯកសារ CV PDF ធំពេក (លើស 4MB)។ សូមបង្រួមទំហំឱ្យតូចជាង 4MB ហើយសាកល្បងម្តងទៀត។"
          : "Your PDF CV exceeds 4 MB. Please compress it under 4 MB and try again.",
      );
      return;
    }
    try {
      setIsSubmitting(true);
      setError("");
      const response = await applyInternshipRequest(
        internship.id,
        applicationForm,
      );
      setSuccess(
        response.message ||
          (isKm ? "បានដាក់ពាក្យការងារដោយជោគជ័យ!" : "Application submitted successfully!"),
      );
      setApplyingJob(null);
      await loadJobs();
    } catch (err) {
      setError(err.message || "Unable to submit your application.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="jobs-page">
      <section className="page-hero jobs-hero">
        <AntigravityField variant="subtle" />
        <div className="hero-content">
          <p className="eyebrow">{t("jobsPage.eyebrow")}</p>
          <h1>{t("jobsPage.heroTitle")}</h1>
          <p className="jobs-hero-description">
            {t("jobsPage.heroDescription")}
          </p>

          <div className="jobs-hero-actions">
            {user?.role === "recruiter" ? (
              <>
                <Link to="/post-job" className="btn primary jobs-hero-primary">
                  {t("jobsPage.postInternship")}
                </Link>
                <Link to="/recruiter/candidates" className="btn outline">
                  {isKm ? "ផ្ទាំងបេក្ខជន (Candidate ATS)" : "Candidate ATS"}
                </Link>
              </>
            ) : (
              <>
                <Link to="/cv-studio" className="btn primary jobs-hero-primary">
                  <IoDocumentTextOutline />{" "}
                  <span>{isKm ? "បង្កើត PDF CV ឥតគិតថ្លៃ" : "Build Free PDF CV"}</span>
                </Link>
                {user && (
                  <Link to="/my-applications" className="btn outline">
                    {t("jobsPage.myApplications")}
                  </Link>
                )}
              </>
            )}
          </div>

          <div className="sc-hero-steps" aria-label={isKm ? "ជំហានដាក់ពាក្យកម្មសិក្សា" : "How applying works"}>
            <div className="sc-hero-step is-accent">
              <span>1</span>
              {isKm ? "បង្កើត PDF CV ឥតគិតថ្លៃ" : "Build your free PDF CV"}
            </div>
            <i className="sc-hero-step-arrow" aria-hidden="true">→</i>
            <div className="sc-hero-step">
              <span>2</span>
              {isKm ? "ជ្រើសឱកាសកម្មសិក្សា" : "Pick a matching opening"}
            </div>
            <i className="sc-hero-step-arrow" aria-hidden="true">→</i>
            <div className="sc-hero-step">
              <span>3</span>
              {isKm ? "ដាក់ពាក្យ & តាមដានលទ្ធផល" : "Apply & track status"}
            </div>
          </div>
        </div>
      </section>

      <section className="section container jobs-content">
        {error && <div className="auth-error">{error}</div>}
        {success && <div className="profile-success">{success}</div>}

        <div className="internship-search-panel" id="internship-search">
          <label>
            <IoSearchOutline />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("jobsPage.searchPlaceholder")}
            />
          </label>
          <select
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="">{t("jobsPage.allTypes")}</option>
            <option value="full_time">{t("jobsPage.fullTime")}</option>
            <option value="part_time">{t("jobsPage.partTime")}</option>
            <option value="virtual">{t("jobsPage.virtual")}</option>
          </select>
          <label className="remote-filter">
            <input
              type="checkbox"
              checked={remoteOnly}
              onChange={(event) => setRemoteOnly(event.target.checked)}
            />{" "}
            {t("jobsPage.remoteOnly")}
          </label>
        </div>

        {user?.role === "student" && (
          <div className="match-filter-tabs" role="tablist" aria-label="Skill match filters">
            <button
              type="button"
              className={`match-filter-tab ${matchFilter === "" ? "active" : ""}`}
              onClick={() => setMatchFilter("")}
            >
              {isKm ? `ឱកាសទាំងអស់ (${internships.length})` : `All Openings (${internships.length})`}
            </button>
            <button
              type="button"
              className={`match-filter-tab ${matchFilter === "medium" ? "active" : ""}`}
              onClick={() => setMatchFilter((curr) => (curr === "medium" ? "" : "medium"))}
            >
              {isKm ? "⚡ សមស្រប (50%+)" : "⚡ Qualified (50%+)"}
            </button>
            <button
              type="button"
              className={`match-filter-tab ${matchFilter === "high" ? "active" : ""}`}
              onClick={() => setMatchFilter((curr) => (curr === "high" ? "" : "high"))}
            >
              {isKm ? "✨ សមស្របបំផុត (75%+)" : "✨ Best Match (75%+)"}
            </button>
          </div>
        )}

        <div className="section-header">
          <div>
            <h2>{t("jobsPage.availableTitle")}</h2>
            <p>{t("jobsPage.showing", { count: visibleInternships.length })}</p>
          </div>
          {user?.role === "recruiter" && (
            <Link to="/post-job" className="btn outline">
              {t("jobsPage.createPosting")}
            </Link>
          )}
        </div>

        {isLoading ? (
          <SkeletonGrid
            className="jobs-list"
            count={3}
            label={t("jobsPage.loading")}
            variant="internship"
          />
        ) : visibleInternships.length ? (
          <div className="jobs-list">
            {visibleInternships.map((internship, idx) => {
              const enriched = enrichInternshipRecord(internship, idx);
              const displayTitle = isKm ? enriched.titleKm : internship.title;
              const displayDesc = isKm ? enriched.descKm : internship.description;
              const displayLocation = isKm
                ? enriched.locationKm
                : internship.isRemote
                  ? t("jobsPage.remote")
                  : internship.location;
              const reqList = cleanRequirements(internship.requirements || enriched.skills);
              const isDemoJob = ["1", "2", "3", "4", "35"].includes(String(internship.id));
              const effectiveDeadline = isDemoJob
                ? "2027-01-15T23:59:59.000Z"
                : internship.applicationDeadline;
              const expired =
                !isDemoJob &&
                internship.applicationDeadline &&
                new Date(
                  `${String(internship.applicationDeadline).slice(0, 10)}T23:59:59`,
                ).getTime() < currentTime;
              const applied = appliedIds.has(Number(internship.id));
              const isHighlighted =
                Boolean(targetJobId) && String(internship.id) === String(targetJobId);
              return (
                <article
                  id={`job-card-${internship.id}`}
                  className={`job-card${isHighlighted ? " is-highlighted" : ""}`}
                  key={internship.id}
                >
                  <div className="internship-company-heading">
                    <div className="job-card-top-bar">
                      <div className="job-card-top-left">
                        {internship.companyLogo ? (
                          <img src={internship.companyLogo} alt="" className="company-avatar-img" />
                        ) : (
                          <span className="company-avatar-squircle">
                            <IoBriefcaseOutline />
                          </span>
                        )}
                        <span className="job-type">
                          {isKm ? "កម្មសិក្សា" : formatType(internship.internshipType)}
                        </span>
                        <span className="job-stipend-tag">
                          {isKm ? (enriched.stipendKm || "$200/ខែ") : (enriched.stipendEn || "$200/mo")}
                        </span>
                      </div>

                      {internship.matchScore !== null ? (
                        <div
                          className={`skill-match-pill ${
                            internship.matchScore >= 75
                              ? "match-high"
                              : internship.matchScore >= 50
                                ? "match-medium"
                                : "match-low"
                          }`}
                          title={`${internship.matchedSkills?.length || 0} of ${reqList.length} required skills match your profile`}
                        >
                          <span className="match-pill-sparkle"><IoSparklesOutline aria-hidden="true" /></span>
                          <strong className="match-pill-pct">
                            {internship.matchScore}% {isKm ? "ត្រូវគ្នា" : "Match"}
                          </strong>
                          <span className="match-pill-meta">
                            ({internship.matchedSkills?.length || 0}/
                            {reqList.length})
                          </span>
                        </div>
                      ) : user?.role === "student" ? (
                        <Link
                          to="/profile"
                          className="skill-match-pill match-tip"
                          title="Add skills to your profile to calculate your qualification match"
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <IoFlashOutline aria-hidden="true" />
                            {isKm ? "ពិនិត្យភាពត្រូវគ្នា" : "Check Match"}
                          </span>
                        </Link>
                      ) : null}
                    </div>

                    <div className="company-heading-info">
                      <h3>{displayTitle}</h3>
                      <p className="company-name">{internship.company} · {displayLocation}</p>
                    </div>
                  </div>
                  <p className="internship-description">
                    {displayDesc}
                  </p>
                  <div className="job-meta">
                    <span>
                      <IoLocationOutline />{" "}
                      {displayLocation}
                    </span>
                    <span>
                      <IoCalendarOutline />{" "}
                      {t("jobsPage.deadline", {
                        date: formatDate(effectiveDeadline || internship.applicationDeadline),
                      })}
                    </span>
                    <span>
                      {internship.durationWeeks
                        ? t("jobsPage.weeks", {
                            count: internship.durationWeeks,
                          })
                        : t("jobsPage.flexibleDuration")}
                    </span>
                    <span>
                      {t("jobsPage.openings", {
                        openings: internship.openings,
                        applicants: internship.applicationCount,
                      })}
                    </span>
                  </div>
                  <div className="internship-requirements">
                    {reqList.slice(0, 6).map((requirement) => (
                      <span key={requirement}>{requirement}</span>
                    ))}
                  </div>

                  {user?.role === "student" && (
                    <div className="career-bridge-container">
                      <button
                        type="button"
                        className={`btn-toggle-bridge ${
                          expandedBridgeId === internship.id ? "active" : ""
                        }`}
                        onClick={() =>
                          setExpandedBridgeId((curr) =>
                            curr === internship.id ? null : internship.id,
                          )
                        }
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <IoCompassOutline aria-hidden="true" />
                          {isKm
                            ? "ការផ្គូផ្គងជំនាញ និងផ្លូវសិក្សាបន្ថែម"
                            : "Skill Alignment & Learning Bridge"}
                        </span>
                        <span className="bridge-toggle-indicator">
                          {expandedBridgeId === internship.id
                            ? isKm
                              ? "លាក់ព័ត៌មាន"
                              : "Hide Details"
                            : isKm
                              ? "មើលជំហានបំពេញជំនាញ"
                              : "View Bridge Actions"}
                        </span>
                      </button>

                      {expandedBridgeId === internship.id && (
                        <div className="career-bridge-drawer">
                          {internship.matchedSkills &&
                            internship.matchedSkills.length > 0 && (
                              <div className="bridge-skill-group matched">
                                <span className="bridge-group-label">
                                  {isKm
                                    ? `✓ ជំនាញដែលអ្នកមាន (${internship.matchedSkills.length}):`
                                    : `✓ Skills You Have (${internship.matchedSkills.length}):`}
                                </span>
                                <div className="bridge-skill-chips">
                                  {internship.matchedSkills.map((skill) => (
                                    <span
                                      key={skill}
                                      className="skill-chip matched"
                                    >
                                      ✓ {skill}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                          {internship.missingSkills &&
                          internship.missingSkills.length > 0 ? (
                            <div className="bridge-skill-group missing">
                              <span
                                className="bridge-group-label"
                                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                              >
                                <IoWarningOutline aria-hidden="true" />
                                {isKm
                                  ? `ជំនាញដែលខ្វះ (${internship.missingSkills.length}) និងផ្លូវរៀនបន្ថែម:`
                                  : `Missing Skills (${internship.missingSkills.length}) & Learning Bridges:`}
                              </span>
                              <div className="bridge-missing-list">
                                {internship.bridges &&
                                internship.bridges.length > 0
                                  ? internship.bridges.map((b) => (
                                      <div
                                        key={b.skill}
                                        className="bridge-card"
                                      >
                                        <span
                                          className="missing-skill-name"
                                          style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                                        >
                                          <IoFlashOutline aria-hidden="true" /> {b.skill}
                                        </span>
                                        <div className="bridge-links">
                                          {b.course ? (
                                            <Link
                                              to={b.courseUrl}
                                              className="bridge-btn course-bridge"
                                              title={`Learn ${b.skill} in ${b.course.title}`}
                                            >
                                              <IoBookOutline aria-hidden="true" />{" "}
                                              {isKm ? "វគ្គសិក្សា:" : "Course:"}{" "}
                                              <strong>{b.course.title}</strong>
                                            </Link>
                                          ) : (
                                            <Link
                                              to={b.courseUrl}
                                              className="bridge-btn course-search-bridge"
                                            >
                                              <IoSearchOutline aria-hidden="true" />{" "}
                                              {isKm ? `ស្វែងរកវគ្គសិក្សា ${b.skill}` : `Find Courses for ${b.skill}`}
                                            </Link>
                                          )}
                                          <Link
                                            to={b.exchangeUrl}
                                            className="bridge-btn swap-bridge"
                                            title={`Peer swap to learn ${b.skill}`}
                                          >
                                            <IoPeopleOutline aria-hidden="true" />{" "}
                                            {isKm ? "ផ្លាស់ប្តូរជំនាញ" : "Peer Swap"}
                                          </Link>
                                          <Link
                                            to={b.careerUrl}
                                            className="bridge-btn roadmap-bridge"
                                            title="Add to Career Roadmap"
                                          >
                                            <IoRocketOutline aria-hidden="true" />{" "}
                                            {isKm ? "ផែនទីអាជីព" : "Roadmap"}
                                          </Link>
                                        </div>
                                      </div>
                                    ))
                                  : internship.missingSkills.map((s) => (
                                      <div key={s} className="bridge-card">
                                        <span
                                          className="missing-skill-name"
                                          style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                                        >
                                          <IoFlashOutline aria-hidden="true" /> {s}
                                        </span>
                                        <div className="bridge-links">
                                          <Link
                                            to={`/courses?q=${encodeURIComponent(s)}`}
                                            className="bridge-btn course-bridge"
                                          >
                                            <IoBookOutline aria-hidden="true" />{" "}
                                            {isKm ? "ស្វែងរកវគ្គសិក្សា" : "Find Courses"}
                                          </Link>
                                          <Link
                                            to={`/skill-exchange?learn=${encodeURIComponent(s)}`}
                                            className="bridge-btn swap-bridge"
                                          >
                                            <IoPeopleOutline aria-hidden="true" />{" "}
                                            {isKm ? "ផ្លាស់ប្តូរជាមួយមិត្តភក្តិ" : "Swap with Peer"}
                                          </Link>
                                        </div>
                                      </div>
                                    ))}
                              </div>
                            </div>
                          ) : (
                            <div
                              className="bridge-all-matched"
                              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                            >
                              <IoCheckmarkCircleOutline aria-hidden="true" />
                              {isKm ? (
                                <>
                                  <strong>ត្រូវគ្នា 100%!</strong> អ្នកមានជំនាញគ្រប់គ្រាន់តាមតម្រូវការសម្រាប់តំណែងនេះ។
                                </>
                              ) : (
                                <>
                                  <strong>100% Match!</strong> You meet all required skills for this position.
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="internship-card-footer">
                    <div className={`job-card-actions-row${canApplyAsStudent ? "" : " single-action"}`}>
                      <button
                        type="button"
                        className="btn outline job-card-readmore-btn"
                        onClick={() => openJobDetail(internship, enriched)}
                      >
                        <IoEyeOutline aria-hidden="true" />
                        <span>{isKm ? "មើលលម្អិត" : "Read More"}</span>
                      </button>

                      {canApplyAsStudent && (
                        <button
                          className={`btn primary job-card-apply-btn${applied ? " is-applied" : ""}`}
                          type="button"
                          disabled={applied || expired}
                          onClick={() => openApplication(internship, enriched)}
                        >
                          {applied ? (
                            <>
                              <IoCheckmarkCircleOutline aria-hidden="true" />
                              <span>{isKm ? "បានដាក់ពាក្យរួច" : "Applied"}</span>
                            </>
                          ) : expired ? (
                            <span>{t("jobsPage.deadlinePassed")}</span>
                          ) : (
                            <>
                              <span>{isKm ? "ដាក់ពាក្យការងារ" : "Apply Job"}</span>
                              <IoArrowForwardOutline aria-hidden="true" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="internship-empty">{t("jobsPage.noMatch")}</div>
        )}
      </section>

      {/* JOB DETAIL MODAL ("Read More") */}
      {detailJob && (() => {
        const dEnriched = detailJob._enriched || enrichInternshipRecord(detailJob, 0);
        const dTitle = isKm ? dEnriched.titleKm : detailJob.title;
        const dDesc = isKm ? dEnriched.descKm : detailJob.description;
        const dLocation = isKm
          ? dEnriched.locationKm
          : detailJob.isRemote
            ? t("jobsPage.remote")
            : detailJob.location;
        const dReqs = cleanRequirements(detailJob.requirements || dEnriched.skills);
        const dResp = cleanRequirements(detailJob.responsibilities);
        const defaultResponsibilities = isKm
          ? [
              "សហការជាមួយក្រុមវិស្វករជាន់ខ្ពស់លើគម្រោងជាក់ស្តែងរបស់ក្រុមហ៊ុន",
              "អភិវឌ្ឍ និងសាកល្បងមុខងារថ្មីៗដោយប្រើបច្ចេកវិទ្យាទំនើប និងស្តង់ដារកូដស្អាត",
              "ចូលរួមការត្រួតពិនិត្យកូដ (Code Review) និងរៀនពីអ្នកណែនាំប្រចាំសប្តាហ៍",
            ]
          : [
              "Collaborate directly with senior engineers on real production features",
              "Build, test, and ship clean solutions following modern engineering standards",
              "Participate in weekly code reviews, sprint standups, and mentor check-ins",
            ];
        const responsibilitiesList = dResp.length > 0 ? dResp : defaultResponsibilities;
        const dApplied = appliedIds.has(Number(detailJob.id));
        const dIsDemo = ["1", "2", "3", "4", "35"].includes(String(detailJob.id));
        const dDeadline = dIsDemo
          ? "2027-01-15T23:59:59.000Z"
          : detailJob.applicationDeadline;
        const dExpired =
          !dIsDemo &&
          detailJob.applicationDeadline &&
          new Date(`${String(detailJob.applicationDeadline).slice(0, 10)}T23:59:59`).getTime() <
            currentTime;

        return (
          <div
            className="job-modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="job-detail-modal-title"
            onClick={() => setDetailJob(null)}
          >
            <div className="job-modal-card job-detail-modal glass" onClick={(e) => e.stopPropagation()}>
              <div className="job-modal-header">
                <div className="job-modal-title-group">
                  {detailJob.companyLogo ? (
                    <img src={detailJob.companyLogo} alt="" className="company-avatar-img" />
                  ) : (
                    <span className="company-avatar-squircle">
                      <IoBriefcaseOutline />
                    </span>
                  )}
                  <div>
                    <div className="job-modal-badges">
                      <span className="job-type">
                        {isKm ? "កម្មសិក្សា" : formatType(detailJob.internshipType)}
                      </span>
                      <span className="job-stipend-tag">
                        {isKm ? dEnriched.stipendKm || "$200/ខែ" : dEnriched.stipendEn || "$200/mo"}
                      </span>
                      {detailJob.matchScore !== null && detailJob.matchScore !== undefined && (
                        <span className="job-modal-match-badge">
                          <IoSparklesOutline aria-hidden="true" /> {detailJob.matchScore}%{" "}
                          {isKm ? "ត្រូវគ្នា" : "Match"}
                        </span>
                      )}
                    </div>
                    <h2 id="job-detail-modal-title">{dTitle}</h2>
                    <p className="job-modal-company">
                      <IoBusinessOutline aria-hidden="true" /> {detailJob.company} · {dLocation}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="job-modal-close"
                  onClick={() => setDetailJob(null)}
                  aria-label={isKm ? "បិទ" : "Close"}
                >
                  <IoCloseOutline />
                </button>
              </div>

              <div className="job-modal-body">
                <div className="job-detail-specs-grid">
                  <div className="job-detail-spec">
                    <IoLocationOutline />
                    <div>
                      <small>{isKm ? "ទីតាំង" : "Location"}</small>
                      <strong>{dLocation}</strong>
                    </div>
                  </div>
                  <div className="job-detail-spec">
                    <IoTimeOutline />
                    <div>
                      <small>{isKm ? "រយៈពេល" : "Duration"}</small>
                      <strong>
                        {detailJob.durationWeeks
                          ? t("jobsPage.weeks", { count: detailJob.durationWeeks })
                          : t("jobsPage.flexibleDuration")}
                      </strong>
                    </div>
                  </div>
                  <div className="job-detail-spec">
                    <IoPeopleOutline />
                    <div>
                      <small>{isKm ? "ចំនួនជ្រើសរើស" : "Openings"}</small>
                      <strong>
                        {t("jobsPage.openings", {
                          openings: detailJob.openings,
                          applicants: detailJob.applicationCount,
                        })}
                      </strong>
                    </div>
                  </div>
                  <div className="job-detail-spec">
                    <IoCalendarOutline />
                    <div>
                      <small>{isKm ? "ផុតកំណត់ដាក់ពាក្យ" : "Deadline"}</small>
                      <strong>{formatDate(dDeadline)}</strong>
                    </div>
                  </div>
                </div>

                <section className="job-detail-section">
                  <h3>{isKm ? "អំពីតួនាទីការងារ" : "About This Role"}</h3>
                  <p>{dDesc}</p>
                </section>

                <section className="job-detail-section">
                  <h3>{isKm ? "ទំនួលខុសត្រូវសំខាន់ៗ" : "Key Responsibilities"}</h3>
                  <ul className="job-detail-bullets">
                    {responsibilitiesList.map((item, idx) => (
                      <li key={idx}>
                        <IoCheckmarkCircleOutline aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {dReqs.length > 0 && (
                  <section className="job-detail-section">
                    <h3>{isKm ? "ជំនាញ និងលក្ខខណ្ឌតម្រូវ" : "Required Skills & Qualifications"}</h3>
                    <div className="internship-requirements">
                      {dReqs.map((req) => {
                        const isMatched = (detailJob.matchedSkills || []).some(
                          (m) => m.toLowerCase() === req.toLowerCase(),
                        );
                        return (
                          <span
                            key={req}
                            className={isMatched ? "is-matched-skill" : undefined}
                          >
                            {isMatched ? `✓ ${req}` : req}
                          </span>
                        );
                      })}
                    </div>
                  </section>
                )}

                {detailJob.companyDescription && (
                  <section className="job-detail-section job-detail-company-box">
                    <h3>
                      {isKm ? `អំពីក្រុមហ៊ុន ${detailJob.company}` : `About ${detailJob.company}`}
                    </h3>
                    <p>{detailJob.companyDescription}</p>
                  </section>
                )}
              </div>

              <div className="job-modal-footer">
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => setDetailJob(null)}
                >
                  {isKm ? "បិទ" : "Close"}
                </button>
                {canApplyAsStudent && (
                  <button
                    type="button"
                    className="btn primary"
                    disabled={dApplied || dExpired}
                    onClick={() => openApplication(detailJob, dEnriched)}
                  >
                    {dApplied ? (
                      <>
                        <IoCheckmarkCircleOutline aria-hidden="true" />
                        <span>{isKm ? "បានដាក់ពាក្យរួច" : "Applied"}</span>
                      </>
                    ) : dExpired ? (
                      <span>{t("jobsPage.deadlinePassed")}</span>
                    ) : (
                      <>
                        <span>{isKm ? "ដាក់ពាក្យការងារឥឡូវនេះ" : "Apply Job Now"}</span>
                        <IoArrowForwardOutline aria-hidden="true" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* QUICK APPLY JOB MODAL ("Apply Job") */}
      {applyingJob && (
        <div
          className="job-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="job-apply-modal-title"
          onClick={() => setApplyingJob(null)}
        >
          <div className="job-modal-card job-apply-modal glass" onClick={(e) => e.stopPropagation()}>
            <div className="job-modal-header">
              <div>
                <span className="job-type">
                  {isKm ? "ដាក់ពាក្យការងារភ្លាមៗ" : "Quick Apply"}
                </span>
                <h2 id="job-apply-modal-title">
                  {isKm
                    ? applyingJob._enriched?.titleKm || applyingJob.title
                    : applyingJob.title}
                </h2>
                <p className="job-modal-company">
                  <IoBusinessOutline aria-hidden="true" /> {applyingJob.company}
                </p>
              </div>
              <button
                type="button"
                className="job-modal-close"
                onClick={() => setApplyingJob(null)}
                aria-label={isKm ? "បិទ" : "Close"}
              >
                <IoCloseOutline />
              </button>
            </div>

            <form
              className="internship-application-form job-modal-form"
              onSubmit={(event) => submitApplication(event, applyingJob)}
            >
              {error && <div className="auth-error">{error}</div>}
              <label>
                {t("jobsPage.cv")} *
                <input
                  required
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(event) =>
                    setApplicationForm((current) => ({
                      ...current,
                      resume: event.target.files?.[0] || null,
                    }))
                  }
                />
                <span className="cv-studio-shortcut-hint">
                  <IoCloudUploadOutline aria-hidden="true" />{" "}
                  <Link to="/cv-studio" target="_blank" rel="noreferrer">
                    {isKm
                      ? "មិនទាន់មាន PDF CV មែនទេ? បើក CV Studio បង្កើតឥតគិតថ្លៃ →"
                      : "Need a PDF CV? Open Free CV Studio to export →"}
                  </Link>
                </span>
              </label>
              <label>
                {t("jobsPage.portfolio")}
                <input
                  type="url"
                  value={applicationForm.portfolioUrl}
                  onChange={(event) =>
                    setApplicationForm((current) => ({
                      ...current,
                      portfolioUrl: event.target.value,
                    }))
                  }
                  placeholder="https://github.com/username or https://portfolio.dev"
                />
              </label>
              <label>
                {t("jobsPage.coverLetter")}
                <textarea
                  value={applicationForm.coverLetter}
                  onChange={(event) =>
                    setApplicationForm((current) => ({
                      ...current,
                      coverLetter: event.target.value,
                    }))
                  }
                  placeholder={t("jobsPage.coverPlaceholder")}
                />
              </label>
              <div className="job-modal-footer">
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => setApplyingJob(null)}
                >
                  {isKm ? "បោះបង់" : "Cancel"}
                </button>
                <button className="btn primary" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <ButtonLoader>{t("jobsPage.uploading")}</ButtonLoader>
                  ) : (
                    <>
                      <span>{t("jobsPage.submit")}</span>
                      <IoArrowForwardOutline aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};

export default Jobs;
