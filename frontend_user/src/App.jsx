import { lazy, Suspense, useEffect } from "react";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
  Navigate,
} from "react-router-dom";
import RootLayout from "./layouts/RootLayout";
import AuthLayout from "./layouts/AuthLayout";
import RequireAuth from "./components/auth/RequireAuth";
import { RouteLoader } from "./components/ui/LoadingStates";
import {
  NotFoundPage,
  RouteErrorBoundary,
} from "./pages/errors/RouteErrorPage";
import { useGlobleContext } from "./context/GlobleContext";

const loadHome = () => import("./pages/home/Home");
const loadDashboard = () => import("./pages/dashboard/Dashboard");
const loadCourses = () => import("./pages/courses/Courses");
const loadCourseDetail = () => import("./pages/courses/CourseDetail");
const loadLearningSessions = () => import("./pages/sessions/LearningSessions");
const loadSkillExchangeHub = () => import("./pages/exchange/SkillExchangeHub");
const loadJobs = () => import("./pages/Jobs/Jobs");
const loadMentorship = () => import("./pages/mentorship/Mentorship");
const loadForum = () => import("./pages/forum/Forum");
const loadMessages = () => import("./pages/messages/Messages");
const loadProfile = () => import("./pages/profile/Profile");
const loadSettings = () => import("./pages/settings/Settings");

const Home = lazy(loadHome);
const Dashboard = lazy(loadDashboard);
const Courses = lazy(loadCourses);
const CourseDetail = lazy(loadCourseDetail);
const CertificatePage = lazy(() => import("./pages/certificates/CertificatePage"));
const LearningSessions = lazy(loadLearningSessions);
const SessionRoom = lazy(() => import("./pages/sessions/SessionRoom"));
const QuickMeetRoom = lazy(() => import("./pages/sessions/QuickMeetRoom"));
const DiscoverProfile = lazy(() => import("./pages/discover/DiscoverProfile"));
const SkillExchangeHub = lazy(loadSkillExchangeHub);
const Jobs = lazy(loadJobs);
const StudentApplicationTracker = lazy(() => import("./pages/Jobs/StudentApplicationTracker"));
const RecruiterATS = lazy(() => import("./pages/Jobs/RecruiterATS"));
const InternshipDashboard = lazy(() => import("./pages/Jobs/InternshipDashboard"));
const CareerDevelopment = lazy(() => import("./pages/career/CareerDevelopment"));
const Mentorship = lazy(loadMentorship);
const MentorDetail = lazy(() => import("./pages/mentorship/MentorDetail"));
const SkillExchangeDetail = lazy(() => import("./pages/community/SkillExchangeDetail"));
const Forum = lazy(loadForum);
const ForumDetail = lazy(() => import("./pages/forum/ForumDetail"));
const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const VerifyEmail = lazy(() => import("./pages/auth/VerifyEmail"));
const PostJob = lazy(() => import("./pages/recruiter/PostJob"));

// Smart backward-compatible dispatcher for legacy /applications URL
const ApplicationDispatcher = () => {
  const { user } = useGlobleContext();
  if (user?.role === "recruiter" || user?.role === "admin") {
    return <Navigate to="/recruiter/candidates" replace />;
  }
  return <Navigate to="/my-applications" replace />;
};
const Profile = lazy(loadProfile);
const Settings = lazy(loadSettings);
const Messages = lazy(loadMessages);
const Notifications = lazy(() => import("./pages/notifications/Notifications"));
const AdminPanel = lazy(() => import("./pages/admin/AdminPanel"));
const CalendarPage = lazy(() => import("./pages/calendar/CalendarPage"));
const SearchResultsPage = lazy(() => import("./pages/search/SearchResultsPage"));
const CvStudioPage = lazy(() => import("./pages/career/CvStudioPage"));

const pageElement = (Component, label = "Loading page...") => (
  <Suspense fallback={<RouteLoader label={label} />}>
    <Component />
  </Suspense>
);

const protectedPage = (Component, label, allowedRoles = null) => (
  <RequireAuth allowedRoles={allowedRoles}>
    {pageElement(Component, label)}
  </RequireAuth>
);

const routes = createBrowserRouter(
  createRoutesFromElements(
    <>
      {/* 1. Main Platform Layout (with Full Floating Navbar, TabBar & Footer) */}
      <Route
        path="/"
        element={<RootLayout />}
        errorElement={<RouteErrorBoundary />}
      >
        <Route index element={pageElement(Home, "Preparing Smart Community...")} />
        <Route path="search" element={pageElement(SearchResultsPage, "Searching Smart Community...")} />
        <Route path="dashboard" element={protectedPage(Dashboard, "Preparing your dashboard...")} />
        <Route path="courses" element={pageElement(Courses, "Loading courses...")} />
        <Route path="courses/:courseId" element={pageElement(CourseDetail, "Preparing classroom...")} />
        <Route path="certificates/:code" element={pageElement(CertificatePage, "Loading certificate...")} />
        <Route path="sessions" element={pageElement(LearningSessions, "Loading live sessions...")} />
        <Route path="sessions/:sessionId" element={pageElement(LearningSessions, "Loading session...")} />
        <Route path="sessions/:sessionId/room" element={protectedPage(SessionRoom, "Preparing session room...")} />
        <Route path="meet/:roomId" element={protectedPage(QuickMeetRoom, "Preparing video meeting room...")} />
        {/* Unified Skill Exchange Hub & Backward-Compatible URLs */}
        <Route path="skill-exchange" element={pageElement(SkillExchangeHub, "Preparing Skill Exchange Hub...")} />
        <Route path="exchange" element={pageElement(SkillExchangeHub, "Preparing Skill Exchange Hub...")} />
        <Route path="discover" element={pageElement(() => <SkillExchangeHub initialTab="match" />, "Finding skill partners...")} />
        <Route path="discover/:memberId" element={pageElement(DiscoverProfile, "Loading member profile...")} />
        <Route path="community" element={pageElement(() => <SkillExchangeHub initialTab="match" />, "Loading skill exchanges...")} />
        <Route path="skill-requests" element={protectedPage(() => <SkillExchangeHub initialTab="swaps" />, "Loading skill requests...")} />
        <Route path="community/skill-exchange/:exchangeId" element={protectedPage(SkillExchangeDetail, "Loading skill exchange...")} />
        <Route path="jobs" element={pageElement(Jobs, "Loading opportunities...")} />
        {/* Role-Specific Application Management */}
        <Route
          path="my-applications"
          element={protectedPage(StudentApplicationTracker, "Loading your applications...", ["student", "user", "admin"])}
        />
        <Route
          path="recruiter/candidates"
          element={protectedPage(RecruiterATS, "Loading candidate ATS...", ["recruiter", "admin"])}
        />
        <Route
          path="recruiter/jobs"
          element={protectedPage(() => <RecruiterATS initialView="postings" />, "Loading your job postings...", ["recruiter", "admin"])}
        />
        <Route
          path="recruiter/internships"
          element={protectedPage(() => <RecruiterATS initialView="postings" />, "Loading your job postings...", ["recruiter", "admin"])}
        />
        <Route
          path="internships-dashboard"
          element={protectedPage(InternshipDashboard, "Loading internship dashboard...", ["recruiter", "admin"])}
        />
        <Route
          path="my-posts"
          element={protectedPage(() => <RecruiterATS initialView="postings" />, "Loading your posts...", ["recruiter", "admin"])}
        />
        {/* Legacy Backward-Compatible Redirect */}
        <Route
          path="applications"
          element={protectedPage(ApplicationDispatcher, "Routing to your application workspace...")}
        />

        <Route path="career" element={pageElement(CareerDevelopment, "Loading career roadmap...")} />
        <Route path="cv-studio" element={pageElement(CvStudioPage, "Preparing CV Studio...")} />
        <Route path="cv-builder" element={<Navigate to="/cv-studio" replace />} />
        <Route path="my-cv" element={<Navigate to="/cv-studio" replace />} />
        <Route path="mentorship" element={pageElement(Mentorship, "Loading mentors...")} />
        <Route path="mentorship/:mentorId" element={pageElement(MentorDetail, "Loading mentor profile...")} />
        <Route path="forum" element={pageElement(Forum, "Loading forum...")} />
        <Route path="forum/:postId" element={pageElement(ForumDetail, "Loading discussion...")} />
        <Route
          path="post-job"
          element={protectedPage(PostJob, "Preparing internship form...", ["recruiter", "admin"])}
        />
        <Route path="profile" element={protectedPage(Profile, "Loading your profile...")} />
        <Route path="settings" element={protectedPage(Settings, "Loading settings...")} />
        <Route path="messages" element={protectedPage(Messages, "Loading messages...")} />
        <Route path="messages/:conversationId" element={protectedPage(Messages, "Loading conversation...")} />
        <Route path="notifications" element={protectedPage(Notifications, "Loading notifications...")} />
        <Route path="calendar" element={protectedPage(CalendarPage, "Loading your calendar...")} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* 2. Dedicated Standalone Super Admin Dashboard (Own Left Sidebar & Topbar) */}
      <Route
        path="/admin"
        element={protectedPage(AdminPanel, "Loading Super Admin dashboard...", ["admin"])}
        errorElement={<RouteErrorBoundary />}
      />
      <Route
        path="/admin/:section"
        element={protectedPage(AdminPanel, "Loading Super Admin dashboard...", ["admin"])}
        errorElement={<RouteErrorBoundary />}
      />
      <Route path="/analytics" element={<Navigate to="/admin/analytics" replace />} />
      <Route path="/admin-console" element={<Navigate to="/admin" replace />} />
      <Route path="/admin-console/*" element={<Navigate to="/admin" replace />} />

      {/* 3. Focused Distraction-Free Auth Layout (Minimal Header & Footer) */}
      <Route
        element={<AuthLayout />}
        errorElement={<RouteErrorBoundary />}
      >
        <Route path="login" element={pageElement(Login, "Preparing sign in...")} />
        <Route path="register" element={pageElement(Register, "Preparing registration...")} />
        <Route path="forgot-password" element={pageElement(ForgotPassword, "Loading account recovery...")} />
        <Route path="reset-password" element={pageElement(ResetPassword, "Loading password reset...")} />
        <Route path="verify-email" element={pageElement(VerifyEmail, "Verifying email...")} />
      </Route>
    </>
  ),
);

const App = () => {
  // Warm the most visited lazy route chunks while browser is idle so clicking
  // Dashboard, Courses, Skill Swap, Forum, Messages, Jobs, etc. opens instantly.
  useEffect(() => {
    const warm = () => {
      [
        loadDashboard,
        loadCourses,
        loadSkillExchangeHub,
        loadForum,
        loadMessages,
        loadJobs,
        loadMentorship,
        loadLearningSessions,
        loadProfile,
        loadSettings,
      ].forEach((loader) => {
        loader().catch(() => {});
      });
    };

    if (typeof window === "undefined") return undefined;
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(warm, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(warm, 1400);
    return () => window.clearTimeout(timer);
  }, []);

  return <RouterProvider router={routes} />;
};

export default App;
