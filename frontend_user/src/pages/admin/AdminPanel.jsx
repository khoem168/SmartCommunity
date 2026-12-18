import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Col,
  ConfigProvider,
  Dropdown,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
  theme as antTheme,
} from "antd";
import {
  IoBookOutline,
  IoBriefcaseOutline,
  IoBusinessOutline,
  IoChatbubblesOutline,
  IoCheckmarkCircleOutline,
  IoCloseOutline,
  IoCloudDownloadOutline,
  IoDocumentTextOutline,
  IoEyeOutline,
  IoGlobeOutline,
  IoGridOutline,
  IoKeyOutline,
  IoLogOutOutline,
  IoMegaphoneOutline,
  IoMenuOutline,
  IoMoonOutline,
  IoOpenOutline,
  IoPauseCircleOutline,
  IoPeopleOutline,
  IoPersonAddOutline,
  IoPersonOutline,
  IoPlayCircleOutline,
  IoRefreshOutline,
  IoRibbonOutline,
  IoSearchOutline,
  IoServerOutline,
  IoSettingsOutline,
  IoShieldCheckmarkOutline,
  IoStatsChartOutline,
  IoSunnyOutline,
  IoTrashOutline,
  IoWarningOutline,
} from "react-icons/io5";
import logo from "../../assets/logo/logo-mark.png";
import RealtimeToastHub from "../../components/ui/RealtimeToastHub";
import { useGlobleContext } from "../../context/GlobleContext";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { apiFetch } from "../../services/api";
import { resolveMediaUrl } from "../../utils/userPresentation";
import {
  bulkAdminUsers,
  deleteAdminCompany,
  deleteAdminInternship,
  deleteAdminUser,
  downloadAdminReport,
  fetchAdminAuditLogs,
  fetchAdminCompanies,
  fetchAdminDashboard,
  fetchAdminInternships,
  fetchAdminMentorApplications,
  fetchAdminUsers,
  resetAdminUserTwoFactor,
  reviewAdminCompany,
  reviewAdminMentorApplication,
  sendAdminBroadcast,
  updateAdminInternship,
  updateAdminUser,
} from "../../services/adminService";
import kmKH from "antd/es/locale/km_KH";
import enUS from "antd/es/locale/en_US";
import {
  COMPANY_STATUSES,
  INTERNSHIP_STATUSES,
  MENTOR_STATUSES,
  ROLES,
  auditActionColor,
  auditActionLabel,
  auditEntityLabel,
  formatAuditDetails,
  formatDate,
  formatDateTime,
  initialsOf,
  roleColor,
  roleLabel,
  statusColor,
  statusLabel,
} from "./adminI18n";
import { AdminCreateUserModal, AdminUserDetailDrawer } from "./AdminUserDrawer";
import AdminCoursesTab from "./AdminCoursesTab";
import AdminForumTab from "./AdminForumTab";
import AdminSecurityTab from "./AdminSecurityTab";
import "./AdminPanel.css";

const AnalyticsDashboard = lazy(() => import("../analytics/AnalyticsDashboard"));

const { Text, Title } = Typography;

const VALID_SECTIONS = new Set([
  "overview",
  "analytics",
  "users",
  "mentors",
  "companies",
  "internships",
  "courses",
  "forum",
  "security",
  "reports",
  "audit",
]);

const initialCollection = {
  items: [],
  pagination: { page: 1, limit: 10, total: 0 },
};

const AdminPanel = () => {
  const { user, isLoading, logoutUser } = useGlobleContext();
  const { language, setLanguage } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { section } = useParams();
  const isKm = language === "km";
  const [messageApi, contextHolder] = message.useMessage();
  const [modalApi, modalContextHolder] = Modal.useModal();

  const activeTab = VALID_SECTIONS.has(section) ? section : "overview";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [twoFactorBlocked, setTwoFactorBlocked] = useState(false);
  const [disablingLockdown, setDisablingLockdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [users, setUsers] = useState(initialCollection);
  const [mentors, setMentors] = useState({ ...initialCollection, stats: {} });
  const [companies, setCompanies] = useState(initialCollection);
  const [internships, setInternships] = useState(initialCollection);
  const [audit, setAudit] = useState(initialCollection);

  const [userSearchText, setUserSearchText] = useState("");
  const [companySearchText, setCompanySearchText] = useState("");
  const [internshipSearchText, setInternshipSearchText] = useState("");
  const [auditSearchText, setAuditSearchText] = useState("");

  const [userFilters, setUserFilters] = useState({
    q: "",
    role: "",
    status: "",
    page: 1,
    limit: 10,
  });
  const [mentorFilters, setMentorFilters] = useState({
    status: "",
    page: 1,
    limit: 10,
  });
  const [companyFilters, setCompanyFilters] = useState({
    q: "",
    status: "",
    page: 1,
    limit: 10,
  });
  const [internshipFilters, setInternshipFilters] = useState({
    q: "",
    status: "",
    page: 1,
    limit: 10,
  });
  const [auditFilters, setAuditFilters] = useState({
    q: "",
    action: "",
    page: 1,
    limit: 15,
  });

  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [detailUserId, setDetailUserId] = useState(null);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [review, setReview] = useState(null);
  const [reviewReason, setReviewReason] = useState("");
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState("");

  const [userForm] = Form.useForm();
  const [broadcastForm] = Form.useForm();

  const goSection = useCallback(
    (nextKey) => {
      setSidebarOpen(false);
      navigate(nextKey === "overview" ? "/admin" : `/admin/${nextKey}`);
    },
    [navigate],
  );

  // Debounced search inputs for smooth typing UX
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setUserFilters((cur) =>
        cur.q === userSearchText.trim()
          ? cur
          : { ...cur, q: userSearchText.trim(), page: 1 },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [userSearchText]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCompanyFilters((cur) =>
        cur.q === companySearchText.trim()
          ? cur
          : { ...cur, q: companySearchText.trim(), page: 1 },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [companySearchText]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setInternshipFilters((cur) =>
        cur.q === internshipSearchText.trim()
          ? cur
          : { ...cur, q: internshipSearchText.trim(), page: 1 },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [internshipSearchText]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAuditFilters((cur) =>
        cur.q === auditSearchText.trim()
          ? cur
          : { ...cur, q: auditSearchText.trim(), page: 1 },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [auditSearchText]);

  // Sync top Emergency Lockdown warning banner immediately if toggled inside Security tab
  useEffect(() => {
    const handleLockdownEvent = (event) => {
      const enabled = Boolean(event?.detail?.enabled);
      setDashboard((prev) =>
        prev ? { ...prev, maintenanceLockdown: enabled } : prev,
      );
    };
    window.addEventListener("admin:lockdown-change", handleLockdownEvent);
    return () =>
      window.removeEventListener("admin:lockdown-change", handleLockdownEvent);
  }, []);

  // Keep sidebar pending count badges fresh
  const refreshDashboardSummary = useCallback(async () => {
    if (user?.role !== "admin") return;
    try {
      setDashboard(await fetchAdminDashboard());
    } catch (error) {
      if (error.code === "TWO_FACTOR_SETUP_REQUIRED") setTwoFactorBlocked(true);
    }
  }, [user]);

  useEffect(() => {
    Promise.resolve().then(refreshDashboardSummary).catch(() => undefined);
  }, [refreshDashboardSummary]);

  const loadActiveTab = useCallback(async () => {
    if (user?.role !== "admin") return;
    if (
      activeTab === "courses" ||
      activeTab === "forum" ||
      activeTab === "security" ||
      activeTab === "reports" ||
      activeTab === "analytics"
    ) {
      return;
    }
    setLoading(true);
    try {
      if (activeTab === "overview") {
        setDashboard(await fetchAdminDashboard());
      } else if (activeTab === "users") {
        const result = await fetchAdminUsers(userFilters);
        setUsers({ items: result.users, pagination: result.pagination });
        setSelectedUserIds([]);
      } else if (activeTab === "mentors") {
        const result = await fetchAdminMentorApplications(mentorFilters);
        setMentors({
          items: result.applications,
          pagination: result.pagination,
          stats: result.stats,
        });
      } else if (activeTab === "companies") {
        const result = await fetchAdminCompanies(companyFilters);
        setCompanies({
          items: result.companies,
          pagination: result.pagination,
        });
      } else if (activeTab === "internships") {
        const result = await fetchAdminInternships(internshipFilters);
        setInternships({
          items: result.internships,
          pagination: result.pagination,
        });
      } else if (activeTab === "audit") {
        const result = await fetchAdminAuditLogs(auditFilters);
        setAudit({ items: result.logs, pagination: result.pagination });
      }
    } catch (error) {
      if (error.code === "TWO_FACTOR_SETUP_REQUIRED") setTwoFactorBlocked(true);
      else {
        messageApi.error(
          error.message ||
            (isKm
              ? "មិនអាចផ្ទុកទិន្នន័យគ្រប់គ្រងបានទេ។"
              : "Unable to load administration data."),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    auditFilters,
    companyFilters,
    internshipFilters,
    isKm,
    mentorFilters,
    messageApi,
    user,
    userFilters,
  ]);

  useEffect(() => {
    Promise.resolve().then(loadActiveTab).catch(() => undefined);
  }, [loadActiveTab]);

  const handleSignOut = () => {
    logoutUser?.();
    navigate("/login", { replace: true });
  };

  const handleDisableLockdown = async () => {
    setDisablingLockdown(true);
    try {
      await apiFetch("/telegram/settings", {
        method: "PATCH",
        body: JSON.stringify({ key: "maintenance_lockdown", enabled: false }),
      });
      setDashboard((prev) => (prev ? { ...prev, maintenanceLockdown: false } : prev));
      messageApi.success(
        isKm
          ? "បានបិទរបៀបបិទបន្ទាន់ (Lockdown) ដោយជោគជ័យ! សមាជិកអាចបញ្ចូលរូបថត និងប្រើប្រាស់ធម្មតាវិញហើយ។"
          : "Emergency Lockdown disabled! Members can now upload photos and save normally.",
      );
    } catch (error) {
      messageApi.error(
        error.message ||
          (isKm
            ? "មិនអាចបិទរបៀប Lockdown បានទេ។"
            : "Unable to disable Lockdown Mode."),
      );
    } finally {
      setDisablingLockdown(false);
    }
  };

  const openUserEditor = (record) => {
    setEditingUser(record);
    userForm.setFieldsValue({
      fullName: record.fullName,
      role: record.role,
      isVerified: record.isVerified,
      isActive: record.isActive,
      suspensionReason: record.suspensionReason || "",
    });
  };

  const saveUser = async () => {
    try {
      const values = await userForm.validateFields();
      setSaving(true);
      await updateAdminUser(editingUser.id, values);
      messageApi.success(
        isKm ? "បានរក្សាទុកការកែប្រែគណនីជោគជ័យ!" : "User account updated.",
      );
      setEditingUser(null);
      await Promise.all([loadActiveTab(), refreshDashboardSummary()]);
    } catch (error) {
      if (!error?.errorFields) {
        messageApi.error(
          error.message ||
            (isKm ? "មិនអាចកែប្រែគណនីនេះបានទេ។" : "Unable to update this user."),
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const quickToggleUserActive = async (record) => {
    const nextActive = !record.isActive;
    try {
      await updateAdminUser(record.id, {
        isActive: nextActive,
        ...(nextActive
          ? {}
          : {
              suspensionReason: isKm
                ? "ផ្អាកដោយ Super Admin"
                : "Suspended by Super Admin",
            }),
      });
      messageApi.success(
        nextActive
          ? isKm
            ? `បានបើកដំណើរការគណនី ${record.fullName} ឡើងវិញ!`
            : `Restored ${record.fullName}.`
          : isKm
            ? `បានផ្អាកគណនី ${record.fullName} បណ្តោះអាសន្ន។`
            : `Suspended ${record.fullName}.`,
      );
      await Promise.all([loadActiveTab(), refreshDashboardSummary()]);
    } catch (error) {
      messageApi.error(
        error.message ||
          (isKm
            ? "មិនអាចប្តូរស្ថានភាពគណនីបានទេ។"
            : "Unable to update account status."),
      );
    }
  };

  const confirmDeleteUser = (record) => {
    modalApi.confirm({
      title: isKm
        ? "លុបគណនីអ្នកប្រើប្រាស់ជាអចិន្ត្រៃយ៍?"
        : "Permanently delete this user?",
      content: (
        <div className="admin-confirm-body">
          <p>
            {isKm
              ? "អ្នកកំពុងលុបគណនីខាងក្រោមចេញពីប្រព័ន្ធទាំងស្រុង។ ទិន្នន័យពាក់ព័ន្ធទាំងអស់នឹងត្រូវលុប ហើយមិនអាចស្តារឡើងវិញបានទេ៖"
              : "You are about to permanently remove this account and all associated data. This action cannot be undone:"}
          </p>
          <div className="admin-confirm-target">
            <strong>{record.fullName}</strong>
            <span>{record.email}</span>
          </div>
        </div>
      ),
      okText: isKm ? "លុបជាអចិន្ត្រៃយ៍" : "Delete Permanently",
      okButtonProps: { danger: true },
      cancelText: isKm ? "បោះបង់" : "Cancel",
      onOk: async () => {
        try {
          await deleteAdminUser(record.id);
          messageApi.success(
            isKm
              ? `បានលុបគណនី ${record.email} ចេញពីប្រព័ន្ធដោយជោគជ័យ!`
              : `Deleted ${record.email}.`,
          );
          await Promise.all([loadActiveTab(), refreshDashboardSummary()]);
        } catch (error) {
          messageApi.error(
            error.message ||
              (isKm ? "មិនអាចលុបគណនីនេះបានទេ។" : "Unable to delete user."),
          );
        }
      },
    });
  };

  const runBulkUserAction = (action) => {
    const count = selectedUserIds.length;
    if (!count) return;
    const isDelete = action === "delete";
    const isSuspend = action === "suspend";
    modalApi.confirm({
      title: isDelete
        ? isKm
          ? `លុបគណនីចំនួន ${count} ជាអចិន្ត្រៃយ៍?`
          : `Permanently delete ${count} user(s)?`
        : isSuspend
          ? isKm
            ? `ផ្អាកគណនីចំនួន ${count} បណ្តោះអាសន្ន?`
            : `Suspend ${count} user(s)?`
          : isKm
            ? `បើកដំណើរការគណនីចំនួន ${count} ឡើងវិញ?`
            : `Restore ${count} user(s)?`,
      content: isDelete
        ? isKm
          ? "គណនីដែលបានជ្រើសទាំងអស់នឹងត្រូវលុបចេញពី Database ជាអចិន្ត្រៃយ៍ (គណនី Admin ត្រូវបានការពារដោយស្វ័យប្រវត្តិ)។"
          : "All selected accounts will be permanently removed (Admin accounts are protected automatically)."
        : isKm
          ? "សកម្មភាពនេះនឹងអនុវត្តភ្លាមៗលើគណនីដែលបានជ្រើសទាំងអស់។"
          : "This action will apply immediately to all selected accounts.",
      okText: isDelete
        ? isKm
          ? `លុប ${count} គណនី`
          : `Delete ${count}`
        : isSuspend
          ? isKm
            ? "ផ្អាកទាំងអស់"
            : "Suspend"
          : isKm
            ? "បើកដំណើរការ"
            : "Activate",
      okButtonProps: { danger: isDelete || isSuspend },
      cancelText: isKm ? "បោះបង់" : "Cancel",
      onOk: async () => {
        setBulkBusy(true);
        try {
          const res = await bulkAdminUsers({ action, userIds: selectedUserIds });
          messageApi.success(
            isKm
              ? `បានអនុវត្តជោគជ័យលើគណនីចំនួន ${res.affectedCount}!`
              : res.message || `Updated ${res.affectedCount} account(s).`,
          );
          setSelectedUserIds([]);
          await Promise.all([loadActiveTab(), refreshDashboardSummary()]);
        } catch (error) {
          messageApi.error(
            error.message ||
              (isKm ? "មិនអាចអនុវត្តសកម្មភាពបានទេ។" : "Bulk action failed."),
          );
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  const confirmTwoFactorReset = (record) =>
    modalApi.confirm({
      title: isKm
        ? "កំណត់ការផ្ទៀងផ្ទាត់ពីរជំហានឡើងវិញ?"
        : "Reset two-step verification?",
      content: isKm
        ? `${record.fullName || record.email} នឹងអាចចូលគណនីដោយពាក្យសម្ងាត់តែប៉ុណ្ណោះ រហូតដល់គាត់បើក 2FA ម្តងទៀត។ សូមធ្វើបែបនេះតែក្រោយពេលបានបញ្ជាក់អត្តសញ្ញាណរបស់គាត់។`
        : `${record.fullName || record.email} will be able to sign in with a password only until they turn 2FA on again. Only do this after confirming who they are.`,
      okText: isKm ? "កំណត់ឡើងវិញ" : "Reset 2FA",
      okButtonProps: { danger: true },
      cancelText: isKm ? "បោះបង់" : "Cancel",
      onOk: async () => {
        try {
          await resetAdminUserTwoFactor(record.id);
          messageApi.success(
            isKm ? "បានកំណត់ 2FA ឡើងវិញជោគជ័យ។" : "2FA reset.",
          );
          await loadActiveTab();
        } catch (error) {
          messageApi.error(error.message);
        }
      },
    });

  const openReview = (kind, record, status) => {
    setReview({
      kind,
      id: record.id,
      status,
      name: record.name || record.title || record.professionalTitle,
    });
    setReviewReason("");
  };

  const submitReview = async () => {
    if (review.status === "rejected" && !reviewReason.trim()) {
      messageApi.warning(
        isKm
          ? "សូមបញ្ចូលមូលហេតុនៃការបដិសេធ។"
          : "Please add a rejection reason.",
      );
      return;
    }
    setSaving(true);
    try {
      if (review.kind === "mentor") {
        await reviewAdminMentorApplication(review.id, {
          status: review.status,
          reason: reviewReason,
        });
      } else {
        await reviewAdminCompany(review.id, {
          status: review.status,
          reason: reviewReason,
        });
      }
      messageApi.success(
        isKm
          ? `បានធ្វើបច្ចុប្បន្នភាពស្ថានភាពជា «${statusLabel(review.status, true)}» រួចរាល់!`
          : `Updated status to ${statusLabel(review.status, false)}.`,
      );
      setReview(null);
      await Promise.all([loadActiveTab(), refreshDashboardSummary()]);
    } catch (error) {
      messageApi.error(
        error.message ||
          (isKm
            ? "មិនអាចរក្សាទុកការពិនិត្យបានទេ។"
            : "Unable to save this review."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCompany = async (record) => {
    try {
      await deleteAdminCompany(record.id);
      messageApi.success(
        isKm
          ? `បានលុបក្រុមហ៊ុន «${record.name}»`
          : `Deleted company "${record.name}".`,
      );
      await Promise.all([loadActiveTab(), refreshDashboardSummary()]);
    } catch (error) {
      messageApi.error(error.message || "Unable to delete company.");
    }
  };

  const changeInternshipStatus = async (record, status) => {
    try {
      await updateAdminInternship(record.id, { status });
      messageApi.success(
        isKm
          ? `បានប្តូរស្ថានភាព «${record.title}» ទៅជា ${statusLabel(status, true)}`
          : `${record.title} marked ${statusLabel(status, false)}.`,
      );
      await Promise.all([loadActiveTab(), refreshDashboardSummary()]);
    } catch (error) {
      messageApi.error(error.message || "Unable to update the internship.");
    }
  };

  const handleDeleteInternship = async (record) => {
    try {
      await deleteAdminInternship(record.id);
      messageApi.success(
        isKm
          ? `បានលុបឱកាសការងារ «${record.title}»`
          : `Deleted "${record.title}".`,
      );
      await Promise.all([loadActiveTab(), refreshDashboardSummary()]);
    } catch (error) {
      messageApi.error(error.message || "Unable to delete internship.");
    }
  };

  const handleSendBroadcast = async () => {
    try {
      const values = await broadcastForm.validateFields();
      setBroadcastSending(true);
      const res = await sendAdminBroadcast(values);
      messageApi.success(
        isKm
          ? `បានផ្ញើប្រកាសដំណឹងទៅសមាជិកចំនួន ${res.recipientCount} នាក់ដោយជោគជ័យ!`
          : res.message,
      );
      broadcastForm.resetFields();
      setBroadcastOpen(false);
      if (activeTab === "audit" || activeTab === "overview") {
        await loadActiveTab();
      }
    } catch (error) {
      if (!error?.errorFields) {
        messageApi.error(
          error.message ||
            (isKm
              ? "មិនអាចផ្ញើប្រកាសដំណឹងបានទេ។"
              : "Failed to send broadcast."),
        );
      }
    } finally {
      setBroadcastSending(false);
    }
  };

  const exportReport = async (report) => {
    setDownloading(report);
    try {
      await downloadAdminReport(report);
      messageApi.success(
        isKm ? "បានទាញយករបាយការណ៍ CSV ជោគជ័យ!" : "CSV report downloaded.",
      );
      if (activeTab === "audit") await loadActiveTab();
    } catch (error) {
      messageApi.error(
        error.message ||
          (isKm
            ? "មិនអាចទាញយករបាយការណ៍បានទេ។"
            : "Unable to download this report."),
      );
    } finally {
      setDownloading("");
    }
  };

  const paginationConfig = (state, onPage) => ({
    current: state.page,
    pageSize: state.limit,
    total: state.total,
    showSizeChanger: false,
    showTotal: (total) =>
      isKm ? `សរុប ${total} កំណត់ត្រា` : `${total} records`,
    onChange: onPage,
  });

  const userColumns = [
    {
      title: isKm ? "អ្នកប្រើប្រាស់" : "User",
      key: "user",
      render: (_, record) => (
        <button
          type="button"
          className="admin-user-cell-btn"
          onClick={() => setDetailUserId(record.id)}
        >
          <Avatar
            size={36}
            src={resolveMediaUrl(record.avatarUrl) || undefined}
            className="admin-user-avatar"
          >
            {initialsOf(record.fullName)}
          </Avatar>
          <div className="admin-primary-cell">
            <strong>{record.fullName}</strong>
            <small>{record.email}</small>
          </div>
        </button>
      ),
    },
    {
      title: isKm ? "តួនាទី" : "Role",
      dataIndex: "role",
      width: 150,
      render: (value) => (
        <Tag color={roleColor(value)}>{roleLabel(value, isKm)}</Tag>
      ),
    },
    {
      title: isKm ? "ស្ថានភាព" : "Account",
      dataIndex: "isActive",
      width: 120,
      render: (value) => (
        <Tag color={statusColor(value ? "active" : "suspended")}>
          {statusLabel(value ? "active" : "suspended", isKm)}
        </Tag>
      ),
    },
    {
      title: isKm ? "សុវត្ថិភាព & ផ្ទៀងផ្ទាត់" : "Verification & 2FA",
      key: "security",
      width: 175,
      render: (_, record) => (
        <Space size={4} wrap>
          <Tag color={record.isVerified ? "green" : "gold"}>
            {record.isVerified
              ? isKm
                ? "បានផ្ទៀងផ្ទាត់"
                : "Verified"
              : isKm
                ? "មិនទាន់"
                : "Unverified"}
          </Tag>
          {record.twoFactorEnabled && <Tag color="cyan">2FA</Tag>}
        </Space>
      ),
    },
    {
      title: isKm ? "ចូលប្រើចុងក្រោយ" : "Last Login",
      dataIndex: "lastLogin",
      width: 170,
      render: (v) => formatDateTime(v, isKm),
    },
    {
      title: isKm ? "សកម្មភាព" : "Actions",
      key: "action",
      width: 245,
      render: (_, record) => {
        const isSelf = record.id === user?.id;
        const isProtectedAdmin = isSelf || record.role === "admin";
        return (
          <Space size={4} wrap>
            <Tooltip title={isKm ? "មើលព័ត៌មានលម្អិត" : "View details"}>
              <Button
                size="small"
                icon={<IoEyeOutline />}
                onClick={() => setDetailUserId(record.id)}
              />
            </Tooltip>
            <Button
              size="small"
              type="primary"
              ghost
              onClick={() => openUserEditor(record)}
            >
              {isKm ? "គ្រប់គ្រង" : "Manage"}
            </Button>
            {!isProtectedAdmin && (
              <Tooltip
                title={
                  record.isActive
                    ? isKm
                      ? "ផ្អាកបណ្តោះអាសន្ន"
                      : "Suspend account"
                    : isKm
                      ? "បើកដំណើរការវិញ"
                      : "Restore account"
                }
              >
                <Button
                  size="small"
                  icon={
                    record.isActive ? (
                      <IoPauseCircleOutline />
                    ) : (
                      <IoPlayCircleOutline />
                    )
                  }
                  onClick={() => quickToggleUserActive(record)}
                />
              </Tooltip>
            )}
            {record.twoFactorEnabled && !isSelf && (
              <Tooltip title={isKm ? "កំណត់ 2FA ឡើងវិញ" : "Reset 2FA"}>
                <Button
                  size="small"
                  danger
                  ghost
                  icon={<IoKeyOutline />}
                  onClick={() => confirmTwoFactorReset(record)}
                />
              </Tooltip>
            )}
            {!isProtectedAdmin && (
              <Tooltip
                title={isKm ? "លុបគណនីជាអចិន្ត្រៃយ៍" : "Delete user permanently"}
              >
                <Button
                  size="small"
                  danger
                  icon={<IoTrashOutline />}
                  onClick={() => confirmDeleteUser(record)}
                />
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  const mentorColumns = [
    {
      title: isKm ? "បេក្ខជន" : "Applicant",
      key: "applicant",
      render: (_, record) => (
        <div className="admin-primary-cell">
          <strong>{record.name}</strong>
          <small>{record.email}</small>
        </div>
      ),
    },
    {
      title: isKm ? "បទពិសោធន៍" : "Experience",
      key: "experience",
      render: (_, record) => (
        <div className="admin-primary-cell">
          <strong>{record.professionalTitle}</strong>
          <small>
            {record.experienceYears} {isKm ? "ឆ្នាំ" : "years"} ·{" "}
            {record.company || (isKm ? "ឯករាជ្យ" : "Independent")}
          </small>
        </div>
      ),
    },
    {
      title: isKm ? "ស្ថានភាព" : "Status",
      dataIndex: "status",
      render: (value) => (
        <Tag color={statusColor(value)}>{statusLabel(value, isKm)}</Tag>
      ),
    },
    {
      title: isKm ? "ថ្ងៃដាក់ពាក្យ" : "Applied",
      dataIndex: "createdAt",
      render: (v) => formatDateTime(v, isKm),
    },
    {
      title: isKm ? "ការពិនិត្យ" : "Review",
      key: "review",
      render: (_, record) => (
        <Space>
          <Button
            size="small"
            type="primary"
            disabled={record.status === "approved"}
            onClick={() => openReview("mentor", record, "approved")}
          >
            {isKm ? "អនុម័ត" : "Approve"}
          </Button>
          <Button
            size="small"
            danger
            disabled={record.status === "rejected"}
            onClick={() => openReview("mentor", record, "rejected")}
          >
            {isKm ? "បដិសេធ" : "Reject"}
          </Button>
        </Space>
      ),
    },
  ];

  const companyColumns = [
    {
      title: isKm ? "ក្រុមហ៊ុន" : "Company",
      key: "company",
      render: (_, record) => (
        <div className="admin-primary-cell">
          <strong>{record.name}</strong>
          <small>
            {record.industry ||
              (isKm ? "មិនទាន់កំណត់វិស័យ" : "Industry not set")}{" "}
            ·{" "}
            {record.location ||
              (isKm ? "មិនទាន់កំណត់ទីតាំង" : "Location not set")}
          </small>
        </div>
      ),
    },
    {
      title: isKm ? "ម្ចាស់គណនី" : "Owner",
      key: "owner",
      render: (_, record) => (
        <div className="admin-primary-cell">
          <strong>{record.ownerName}</strong>
          <small>{record.ownerEmail}</small>
        </div>
      ),
    },
    { title: isKm ? "ការងារ" : "Postings", dataIndex: "internshipCount", width: 90 },
    {
      title: isKm ? "ស្ថានភាព" : "Status",
      dataIndex: "verificationStatus",
      render: (value) => (
        <Tag color={statusColor(value)}>{statusLabel(value, isKm)}</Tag>
      ),
    },
    {
      title: isKm ? "ការពិនិត្យ & សកម្មភាព" : "Review & Actions",
      key: "review",
      render: (_, record) => (
        <Space wrap size={4}>
          <Button
            size="small"
            type="primary"
            disabled={record.verificationStatus === "verified"}
            onClick={() => openReview("company", record, "verified")}
          >
            {isKm ? "ផ្ទៀងផ្ទាត់" : "Verify"}
          </Button>
          <Button
            size="small"
            danger
            disabled={record.verificationStatus === "rejected"}
            onClick={() => openReview("company", record, "rejected")}
          >
            {isKm ? "បដិសេធ" : "Reject"}
          </Button>
          <Popconfirm
            title={
              isKm
                ? `លុបក្រុមហ៊ុន «${record.name}»?`
                : `Delete "${record.name}"?`
            }
            onConfirm={() => handleDeleteCompany(record)}
            okButtonProps={{ danger: true }}
            okText={isKm ? "លុប" : "Delete"}
            cancelText={isKm ? "បោះបង់" : "Cancel"}
          >
            <Button size="small" danger ghost icon={<IoTrashOutline />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const internshipColumns = [
    {
      title: isKm ? "ឱកាសការងារ" : "Internship",
      key: "internship",
      render: (_, record) => (
        <div className="admin-primary-cell">
          <strong>{record.title}</strong>
          <small>
            {record.company} ·{" "}
            {record.location ||
              (isKm ? "ពីចម្ងាយ / មិនបញ្ជាក់" : "Remote / unspecified")}
          </small>
        </div>
      ),
    },
    {
      title: isKm ? "បេក្ខជន" : "Applications",
      dataIndex: "applicationCount",
      width: 100,
    },
    {
      title: isKm ? "ផុតកំណត់" : "Deadline",
      dataIndex: "applicationDeadline",
      width: 130,
      render: (value) => formatDate(value, isKm),
    },
    {
      title: isKm ? "ស្ថានភាព" : "Status",
      dataIndex: "status",
      width: 145,
      render: (value, record) => (
        <Select
          size="small"
          value={value}
          style={{ width: 126 }}
          options={INTERNSHIP_STATUSES.map((status) => ({
            value: status,
            label: statusLabel(status, isKm),
          }))}
          onChange={(status) => changeInternshipStatus(record, status)}
        />
      ),
    },
    {
      title: isKm ? "លុប" : "Delete",
      key: "delete",
      width: 72,
      render: (_, record) => (
        <Popconfirm
          title={
            isKm
              ? `លុបឱកាសការងារ «${record.title}»?`
              : `Delete "${record.title}"?`
          }
          onConfirm={() => handleDeleteInternship(record)}
          okButtonProps={{ danger: true }}
          okText={isKm ? "លុប" : "Delete"}
          cancelText={isKm ? "បោះបង់" : "Cancel"}
        >
          <Button size="small" danger icon={<IoTrashOutline />} />
        </Popconfirm>
      ),
    },
  ];

  const auditColumns = [
    {
      title: isKm ? "អ្នកគ្រប់គ្រង" : "Administrator",
      key: "admin",
      render: (_, record) => (
        <div className="admin-primary-cell">
          <strong>{record.adminName}</strong>
          <small>{record.adminEmail}</small>
        </div>
      ),
    },
    {
      title: isKm ? "សកម្មភាព" : "Action",
      dataIndex: "action",
      render: (value) => (
        <Tag color={auditActionColor(value)}>{auditActionLabel(value, isKm)}</Tag>
      ),
    },
    {
      title: isKm ? "គោលដៅ" : "Target",
      key: "target",
      render: (_, record) =>
        auditEntityLabel(record.entityType, record.entityId, isKm),
    },
    {
      title: isKm ? "ព័ត៌មានលម្អិត" : "Details",
      dataIndex: "details",
      ellipsis: true,
      render: (value) => formatAuditDetails(value, isKm),
    },
    {
      title: isKm ? "ពេលវេលា" : "Time",
      dataIndex: "createdAt",
      width: 170,
      render: (v) => formatDateTime(v, isKm),
    },
  ];

  const pendingMentorsQueue = dashboard?.pendingQueue?.mentors || [];
  const pendingCompaniesQueue = dashboard?.pendingQueue?.companies || [];
  const hasPendingQueue =
    pendingMentorsQueue.length > 0 || pendingCompaniesQueue.length > 0;

  const overview = (
    <div className="admin-overview">
      {/* System Health & Quick Actions Executive Bar */}
      <Card className="admin-health-bar" size="small">
        <div className="admin-health-inner">
          <div className="admin-health-pills">
            <span className="admin-health-pill is-ok">
              <IoServerOutline />
              <span>TiDB Cloud</span>
              <strong>{isKm ? "ដំណើរការធម្មតា" : "Online"}</strong>
            </span>
            <span
              className={`admin-health-pill ${
                dashboard?.maintenanceLockdown ? "is-danger" : "is-ok"
              }`}
            >
              <IoShieldCheckmarkOutline />
              <span>Lockdown</span>
              <strong>
                {dashboard?.maintenanceLockdown
                  ? isKm
                    ? "កំពុងបើក!"
                    : "ACTIVE"
                  : isKm
                    ? "បិទ (ធម្មតា)"
                    : "Off"}
              </strong>
            </span>
            <button
              type="button"
              className={`admin-health-pill is-clickable ${
                (dashboard?.summary?.securityEvents24h || 0) > 0
                  ? "is-warn"
                  : "is-neutral"
              }`}
              onClick={() => goSection("security")}
            >
              <IoWarningOutline />
              <span>{isKm ? "ព្រឹត្តិការណ៍ 24h" : "Alerts 24h"}</span>
              <strong>{dashboard?.summary?.securityEvents24h || 0}</strong>
            </button>
          </div>

          <Space size={8} wrap className="admin-quick-actions">
            <Button
              size="small"
              type="primary"
              icon={<IoPersonAddOutline />}
              onClick={() => setCreateUserOpen(true)}
            >
              {isKm ? "បង្កើតគណនី" : "New User"}
            </Button>
            <Button
              size="small"
              icon={<IoBookOutline />}
              onClick={() => goSection("courses")}
            >
              {isKm ? "គ្រប់គ្រងវគ្គសិក្សា" : "Courses"}
            </Button>
            <Button
              size="small"
              icon={<IoMegaphoneOutline />}
              onClick={() => setBroadcastOpen(true)}
            >
              {isKm ? "ប្រកាសដំណឹង" : "Broadcast"}
            </Button>
            <Button
              size="small"
              icon={<IoCloudDownloadOutline />}
              onClick={() => goSection("reports")}
            >
              {isKm ? "ទាញយក CSV" : "Reports"}
            </Button>
          </Space>
        </div>
      </Card>

      {/* Balanced 3x2 Executive KPI Grid */}
      <Row gutter={[14, 14]}>
        {[
          {
            title: isKm ? "អ្នកប្រើប្រាស់សរុប" : "Total Users",
            value: dashboard?.summary?.users,
            sub:
              (dashboard?.summary?.newUsers7d || 0) > 0
                ? isKm
                  ? `+${dashboard.summary.newUsers7d} ថ្មីក្នុង ៧ ថ្ងៃ`
                  : `+${dashboard.summary.newUsers7d} in last 7d`
                : isKm
                  ? "គណនីចុះឈ្មោះសរុប"
                  : "Registered accounts",
            tone: "blue",
            icon: <IoPeopleOutline />,
            onClick: () => {
              setUserFilters((c) => ({ ...c, status: "", role: "", page: 1 }));
              goSection("users");
            },
          },
          {
            title: isKm ? "គណនីផ្អាកបណ្ដោះអាសន្ន" : "Suspended Users",
            value: dashboard?.summary?.suspendedUsers,
            sub: isKm ? "ចុចដើម្បីត្រួតពិនិត្យ" : "Click to inspect",
            tone: "rose",
            icon: <IoShieldCheckmarkOutline />,
            onClick: () => {
              setUserFilters((c) => ({ ...c, status: "suspended", page: 1 }));
              goSection("users");
            },
          },
          {
            title: isKm ? "អ្នកណែនាំរង់ចាំអនុម័ត" : "Pending Mentors",
            value: dashboard?.summary?.pendingMentors,
            sub: isKm ? "ពាក្យសុំរង់ចាំពិនិត្យ" : "Applications waiting",
            tone: "amber",
            icon: <IoRibbonOutline />,
            highlight: (dashboard?.summary?.pendingMentors || 0) > 0,
            onClick: () => {
              setMentorFilters((c) => ({ ...c, status: "pending", page: 1 }));
              goSection("mentors");
            },
          },
          {
            title: isKm ? "ក្រុមហ៊ុនរង់ចាំផ្ទៀងផ្ទាត់" : "Pending Companies",
            value: dashboard?.summary?.pendingCompanies,
            sub: isKm ? "ក្រុមហ៊ុនដៃគូថ្មី" : "Partner verifications",
            tone: "purple",
            icon: <IoBusinessOutline />,
            highlight: (dashboard?.summary?.pendingCompanies || 0) > 0,
            onClick: () => {
              setCompanyFilters((c) => ({ ...c, status: "pending", page: 1 }));
              goSection("companies");
            },
          },
          {
            title: isKm ? "ឱកាសការងារកំពុងបើក" : "Open Internships",
            value: dashboard?.summary?.openInternships,
            sub: isKm
              ? `${dashboard?.summary?.applications || 0} ពាក្យដាក់ស្នើសរុប`
              : `${dashboard?.summary?.applications || 0} total applications`,
            tone: "emerald",
            icon: <IoBriefcaseOutline />,
            onClick: () => goSection("internships"),
          },
          {
            title: isKm ? "វគ្គសិក្សាកំពុងបង្ហាញ" : "Published Courses",
            value:
              dashboard?.summary?.publishedCourses ??
              dashboard?.summary?.courses,
            sub: isKm
              ? `សរុប ${dashboard?.summary?.courses || 0} វគ្គសិក្សា`
              : `${dashboard?.summary?.courses || 0} total in catalog`,
            tone: "cyan",
            icon: <IoBookOutline />,
            onClick: () => goSection("courses"),
          },
        ].map((card) => (
          <Col xs={12} sm={12} md={8} key={card.title}>
            <Card
              hoverable
              onClick={card.onClick}
              className={`admin-stat-card tone-${card.tone} ${card.highlight ? "is-attention" : ""}`}
            >
              <Statistic
                title={card.title}
                value={card.value || 0}
                prefix={<span className={`admin-stat-icon tone-${card.tone}`}>{card.icon}</span>}
              />
              <div className="admin-stat-sub">{card.sub}</div>
            </Card>
          </Col>
        ))}
      </Row>

      {dashboard?.roleBreakdown && (
        <Card className="admin-role-strip" size="small">
          <div className="admin-role-strip-inner">
            <span className="admin-role-strip-label">
              {isKm ? "បែងចែកតាមតួនាទី៖" : "Accounts by role:"}
            </span>
            <Space size={8} wrap>
              {["student", "mentor", "recruiter", "admin"].map((r) => (
                <button
                  type="button"
                  key={r}
                  className="admin-role-pill"
                  onClick={() => {
                    setUserFilters((c) => ({ ...c, role: r, page: 1 }));
                    goSection("users");
                  }}
                >
                  <Tag color={roleColor(r)} style={{ marginInlineEnd: 0 }}>
                    {roleLabel(r, isKm)}:{" "}
                    <strong>{dashboard.roleBreakdown[r] || 0}</strong>
                  </Tag>
                </button>
              ))}
            </Space>
          </div>
        </Card>
      )}

      {!hasPendingQueue && (
        <Card size="small" className="admin-caught-up-card">
          <div className="admin-caught-up-inner">
            <IoCheckmarkCircleOutline className="admin-caught-up-icon" />
            <div>
              <strong>
                {isKm
                  ? "គ្មានសំណើរង់ចាំអនុម័តទេ — ប្រព័ន្ធដំណើរការយ៉ាងរលូន!"
                  : "All caught up — zero pending approvals!"}
              </strong>
              <p>
                {isKm
                  ? "ពាក្យសុំអ្នកណែនាំ និងការផ្ទៀងផ្ទាត់ក្រុមហ៊ុនទាំងអស់ត្រូវបានពិនិត្យរួចរាល់។"
                  : "All mentor applications and partner company verifications are up to date."}
              </p>
            </div>
          </div>
        </Card>
      )}

      {hasPendingQueue && (
        <Row gutter={[16, 16]}>
          {pendingMentorsQueue.length > 0 && (
            <Col xs={24} lg={12}>
              <Card
                title={
                  isKm
                    ? "ពាក្យសុំអ្នកណែនាំរង់ចាំអនុម័តរហ័ស"
                    : "Quick Approve: Pending Mentors"
                }
                extra={
                  <Button
                    type="link"
                    size="small"
                    onClick={() => goSection("mentors")}
                  >
                    {isKm ? "មើលទាំងអស់" : "View all"}
                  </Button>
                }
              >
                <div className="admin-queue-list">
                  {pendingMentorsQueue.map((item) => (
                    <div className="admin-queue-row" key={item.id}>
                      <div className="admin-primary-cell">
                        <strong>{item.name}</strong>
                        <small>
                          {item.professionalTitle} · {item.email}
                        </small>
                      </div>
                      <Space size={6}>
                        <Button
                          size="small"
                          type="primary"
                          onClick={() => openReview("mentor", item, "approved")}
                        >
                          {isKm ? "អនុម័ត" : "Approve"}
                        </Button>
                        <Button
                          size="small"
                          danger
                          onClick={() => openReview("mentor", item, "rejected")}
                        >
                          {isKm ? "បដិសេធ" : "Reject"}
                        </Button>
                      </Space>
                    </div>
                  ))}
                </div>
              </Card>
            </Col>
          )}
          {pendingCompaniesQueue.length > 0 && (
            <Col xs={24} lg={12}>
              <Card
                title={
                  isKm
                    ? "ក្រុមហ៊ុនរង់ចាំផ្ទៀងផ្ទាត់រហ័ស"
                    : "Quick Verify: Pending Companies"
                }
                extra={
                  <Button
                    type="link"
                    size="small"
                    onClick={() => goSection("companies")}
                  >
                    {isKm ? "មើលទាំងអស់" : "View all"}
                  </Button>
                }
              >
                <div className="admin-queue-list">
                  {pendingCompaniesQueue.map((item) => (
                    <div className="admin-queue-row" key={item.id}>
                      <div className="admin-primary-cell">
                        <strong>{item.name}</strong>
                        <small>
                          {item.ownerName} · {item.ownerEmail}
                        </small>
                      </div>
                      <Space size={6}>
                        <Button
                          size="small"
                          type="primary"
                          onClick={() => openReview("company", item, "verified")}
                        >
                          {isKm ? "ផ្ទៀងផ្ទាត់" : "Verify"}
                        </Button>
                        <Button
                          size="small"
                          danger
                          onClick={() => openReview("company", item, "rejected")}
                        >
                          {isKm ? "បដិសេធ" : "Reject"}
                        </Button>
                      </Space>
                    </div>
                  ))}
                </div>
              </Card>
            </Col>
          )}
        </Row>
      )}

      <Card
        title={
          isKm
            ? "សកម្មភាពគ្រប់គ្រងប្រព័ន្ធថ្មីៗ"
            : "Recent Administration Activity"
        }
        extra={
          <Button
            size="small"
            icon={<IoRefreshOutline />}
            onClick={loadActiveTab}
            loading={loading}
          >
            {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </Button>
        }
      >
        <Table
          rowKey="id"
          loading={loading}
          dataSource={dashboard?.recentActions || []}
          columns={auditColumns.filter((column) => column.key !== "admin")}
          pagination={false}
          scroll={{ x: 680 }}
        />
      </Card>
    </div>
  );

  const userManagement = (
    <Card>
      <div className="admin-toolbar admin-toolbar-between">
        <div className="admin-toolbar-filters">
          <Input
            allowClear
            prefix={<IoSearchOutline />}
            placeholder={
              isKm
                ? "ស្វែងរកឈ្មោះ អ៊ីមែល ឬលេខទូរសព្ទ..."
                : "Search name, email, or phone..."
            }
            value={userSearchText}
            onChange={(e) => setUserSearchText(e.target.value)}
            style={{ width: 280 }}
          />
          <Select
            allowClear
            placeholder={isKm ? "គ្រប់តួនាទី" : "All roles"}
            value={userFilters.role || undefined}
            options={ROLES.map((role) => ({
              value: role,
              label: roleLabel(role, isKm),
            }))}
            onChange={(role = "") =>
              setUserFilters((current) => ({ ...current, role, page: 1 }))
            }
            style={{ width: 170 }}
          />
          <Select
            allowClear
            placeholder={isKm ? "គ្រប់ស្ថានភាព" : "All accounts"}
            value={userFilters.status || undefined}
            options={["active", "suspended"].map((status) => ({
              value: status,
              label: statusLabel(status, isKm),
            }))}
            onChange={(status = "") =>
              setUserFilters((current) => ({ ...current, status, page: 1 }))
            }
            style={{ width: 165 }}
          />
        </div>
        <Space>
          <Button
            icon={<IoRefreshOutline />}
            onClick={loadActiveTab}
            loading={loading}
          >
            {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </Button>
          <Button
            type="primary"
            icon={<IoPersonAddOutline />}
            onClick={() => setCreateUserOpen(true)}
          >
            {isKm ? "បន្ថែមអ្នកប្រើប្រាស់" : "Add User"}
          </Button>
        </Space>
      </div>

      {selectedUserIds.length > 0 && (
        <div className="admin-bulk-bar">
          <span>
            {isKm
              ? `បានជ្រើសរើស ${selectedUserIds.length} គណនី`
              : `${selectedUserIds.length} account(s) selected`}
          </span>
          <Space wrap>
            <Button
              size="small"
              loading={bulkBusy}
              icon={<IoPauseCircleOutline />}
              onClick={() => runBulkUserAction("suspend")}
            >
              {isKm ? "ផ្អាកបណ្តោះអាសន្ន" : "Suspend"}
            </Button>
            <Button
              size="small"
              loading={bulkBusy}
              icon={<IoCheckmarkCircleOutline />}
              onClick={() => runBulkUserAction("activate")}
            >
              {isKm ? "បើកដំណើរការវិញ" : "Restore"}
            </Button>
            <Button
              size="small"
              danger
              type="primary"
              loading={bulkBusy}
              icon={<IoTrashOutline />}
              onClick={() => runBulkUserAction("delete")}
            >
              {isKm
                ? `លុបដែលបានជ្រើស (${selectedUserIds.length})`
                : `Delete Selected (${selectedUserIds.length})`}
            </Button>
            <Button
              size="small"
              type="text"
              onClick={() => setSelectedUserIds([])}
            >
              {isKm ? "បោះបង់" : "Clear"}
            </Button>
          </Space>
        </div>
      )}

      <Table
        rowKey="id"
        loading={loading}
        dataSource={users.items}
        columns={userColumns}
        rowSelection={{
          selectedRowKeys: selectedUserIds,
          onChange: setSelectedUserIds,
          getCheckboxProps: (record) => ({
            disabled: record.id === user?.id || record.role === "admin",
          }),
        }}
        pagination={paginationConfig(users.pagination, (page) =>
          setUserFilters((current) => ({ ...current, page })),
        )}
        scroll={{ x: 960 }}
      />
    </Card>
  );

  const mentorManagement = (
    <div className="admin-stack">
      <Row gutter={[14, 14]}>
        {MENTOR_STATUSES.map((status) => (
          <Col xs={24} sm={8} key={status}>
            <Card className="admin-stat-card">
              <Statistic
                title={statusLabel(status, isKm)}
                value={mentors.stats?.[status] || 0}
              />
            </Card>
          </Col>
        ))}
      </Row>
      <Card>
        <div className="admin-toolbar admin-toolbar-between">
          <Select
            allowClear
            placeholder={
              isKm ? "គ្រប់ស្ថានភាពពាក្យសុំ" : "All application statuses"
            }
            value={mentorFilters.status || undefined}
            options={MENTOR_STATUSES.map((status) => ({
              value: status,
              label: statusLabel(status, isKm),
            }))}
            onChange={(status = "") =>
              setMentorFilters({ status, page: 1, limit: 10 })
            }
            style={{ width: 220 }}
          />
          <Button
            icon={<IoRefreshOutline />}
            onClick={loadActiveTab}
            loading={loading}
          >
            {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </Button>
        </div>
        <Table
          rowKey="id"
          loading={loading}
          dataSource={mentors.items}
          columns={mentorColumns}
          expandable={{
            expandedRowRender: (record) => (
              <div className="admin-expanded">
                <p>
                  <strong>{isKm ? "ជំនាញឯកទេស៖" : "Expertise:"}</strong>{" "}
                  {record.expertise || "—"}
                </p>
                <p>
                  <strong>{isKm ? "គោលបំណង៖" : "Motivation:"}</strong>{" "}
                  {record.motivation || "—"}
                </p>
                <p>
                  <strong>{isKm ? "ពេលវេលាទំនេរ៖" : "Availability:"}</strong>{" "}
                  {record.availability ||
                    (isKm ? "មិនបានបញ្ជាក់" : "Not specified")}
                </p>
              </div>
            ),
          }}
          pagination={paginationConfig(mentors.pagination, (page) =>
            setMentorFilters((current) => ({ ...current, page })),
          )}
          scroll={{ x: 860 }}
        />
      </Card>
    </div>
  );

  const companyManagement = (
    <Card>
      <div className="admin-toolbar admin-toolbar-between">
        <div className="admin-toolbar-filters">
          <Input
            allowClear
            prefix={<IoSearchOutline />}
            placeholder={
              isKm
                ? "ស្វែងរកឈ្មោះក្រុមហ៊ុន ឬម្ចាស់គណនី..."
                : "Search companies or owners..."
            }
            value={companySearchText}
            onChange={(e) => setCompanySearchText(e.target.value)}
            style={{ width: 280 }}
          />
          <Select
            allowClear
            placeholder={
              isKm ? "គ្រប់ស្ថានភាពផ្ទៀងផ្ទាត់" : "All verification states"
            }
            value={companyFilters.status || undefined}
            options={COMPANY_STATUSES.map((status) => ({
              value: status,
              label: statusLabel(status, isKm),
            }))}
            onChange={(status = "") =>
              setCompanyFilters((current) => ({ ...current, status, page: 1 }))
            }
            style={{ width: 210 }}
          />
        </div>
        <Button
          icon={<IoRefreshOutline />}
          onClick={loadActiveTab}
          loading={loading}
        >
          {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
        </Button>
      </div>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={companies.items}
        columns={companyColumns}
        pagination={paginationConfig(companies.pagination, (page) =>
          setCompanyFilters((current) => ({ ...current, page })),
        )}
        scroll={{ x: 920 }}
      />
    </Card>
  );

  const internshipManagement = (
    <Card>
      <div className="admin-toolbar admin-toolbar-between">
        <div className="admin-toolbar-filters">
          <Input
            allowClear
            prefix={<IoSearchOutline />}
            placeholder={
              isKm
                ? "ស្វែងរកឱកាសការងារ ឬក្រុមហ៊ុន..."
                : "Search internships or companies..."
            }
            value={internshipSearchText}
            onChange={(e) => setInternshipSearchText(e.target.value)}
            style={{ width: 280 }}
          />
          <Select
            allowClear
            placeholder={isKm ? "គ្រប់ស្ថានភាពការងារ" : "All posting statuses"}
            value={internshipFilters.status || undefined}
            options={INTERNSHIP_STATUSES.map((status) => ({
              value: status,
              label: statusLabel(status, isKm),
            }))}
            onChange={(status = "") =>
              setInternshipFilters((current) => ({ ...current, status, page: 1 }))
            }
            style={{ width: 190 }}
          />
        </div>
        <Button
          icon={<IoRefreshOutline />}
          onClick={loadActiveTab}
          loading={loading}
        >
          {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
        </Button>
      </div>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={internships.items}
        columns={internshipColumns}
        pagination={paginationConfig(internships.pagination, (page) =>
          setInternshipFilters((current) => ({ ...current, page })),
        )}
        scroll={{ x: 780 }}
      />
    </Card>
  );

  const reports = (
    <div className="admin-report-grid">
      {[
        [
          "users",
          isKm ? "បញ្ជីគណនីអ្នកប្រើប្រាស់" : "User Accounts",
          isKm
            ? "តួនាទី ស្ថានភាពផ្ទៀងផ្ទាត់ ការចូលប្រើ និងស្ថានភាពគណនី។"
            : "Roles, verification, activity, and account state.",
        ],
        [
          "mentors",
          isKm ? "ពាក្យសុំធ្វើជាអ្នកណែនាំ" : "Mentor Applications",
          isKm
            ? "លទ្ធផលពិនិត្យ និងព័ត៌មានវិជ្ជាជីវៈរបស់អ្នកណែនាំ។"
            : "Review outcomes and professional mentor details.",
        ],
        [
          "companies",
          isKm ? "ប្រវត្តិក្រុមហ៊ុន" : "Company Profiles",
          isKm
            ? "ម្ចាស់ក្រុមហ៊ុន និងលទ្ធផលផ្ទៀងផ្ទាត់ក្រុមហ៊ុន។"
            : "Owners and company verification statuses.",
        ],
        [
          "internships",
          isKm ? "ឱកាសការងារ & កម្មសិក្សា" : "Internship Postings",
          isKm
            ? "ព័ត៌មានការងារ ថ្ងៃផុតកំណត់ និងស្ថានភាពបច្ចុប្បន្ន។"
            : "Posting details, deadlines, and open/closed status.",
        ],
        [
          "applications",
          isKm ? "ពាក្យដាក់ស្នើសុំរបស់សិស្ស" : "Student Applications",
          isKm
            ? "បេក្ខជន ការងារដែលបានដាក់ និងលទ្ធផលជ្រើសរើស។"
            : "Applicants, opportunities, and review decisions.",
        ],
        [
          "courses",
          isKm ? "បញ្ជីវគ្គសិក្សាទាំងអស់" : "Courses Catalog",
          isKm
            ? "ចំណងជើង គ្រូបង្រៀន តម្លៃ កម្រិត និងស្ថានភាពបង្ហាញ។"
            : "Titles, instructors, pricing, levels, and status.",
        ],
        [
          "audit",
          isKm ? "កំណត់ត្រាសវនកម្មប្រព័ន្ធ" : "Administration Audit",
          isKm
            ? "ប្រវត្តិសកម្មភាពគ្រប់គ្រង និងសុវត្ថិភាពទាំងអស់។"
            : "Full trace of protected administrative actions.",
        ],
      ].map(([key, title, description]) => (
        <Card key={key}>
          <IoCloudDownloadOutline className="admin-report-icon" />
          <Title level={5} style={{ margin: 0 }}>
            {title}
          </Title>
          <Text type="secondary">{description}</Text>
          <Button
            type="primary"
            block
            loading={downloading === key}
            onClick={() => exportReport(key)}
          >
            {isKm ? "ទាញយក CSV" : "Download CSV"}
          </Button>
        </Card>
      ))}
    </div>
  );

  const auditLog = (
    <Card>
      <Alert
        type="info"
        showIcon
        title={isKm ? "កំណត់ត្រាសវនកម្មប្រព័ន្ធ" : "Audit Records"}
        description={
          isKm
            ? "រាល់សកម្មភាពគ្រប់គ្រងអ្នកប្រើប្រាស់ ការលុប ការអនុម័ត ការប្លុក IP និងការផ្ញើប្រកាសដំណឹង ត្រូវបានកត់ត្រាទុកដោយស្វ័យប្រវត្តិ។"
            : "Every user change, deletion, approval, IP block, broadcast, and CSV export is logged automatically."
        }
        className="admin-audit-alert"
      />
      <div className="admin-toolbar admin-toolbar-between">
        <div className="admin-toolbar-filters">
          <Input
            allowClear
            prefix={<IoSearchOutline />}
            placeholder={
              isKm
                ? "ស្វែងរកសកម្មភាព អ្នកគ្រប់គ្រង ឬព័ត៌មានលម្អិត..."
                : "Search action, admin, or details..."
            }
            value={auditSearchText}
            onChange={(e) => setAuditSearchText(e.target.value)}
            style={{ width: 290 }}
          />
          <Select
            allowClear
            placeholder={isKm ? "គ្រប់ប្រភេទសកម្មភាព" : "All action categories"}
            value={auditFilters.action || undefined}
            options={[
              { value: "admin.user", label: isKm ? "ការគ្រប់គ្រងគណនី" : "User Actions" },
              { value: "admin.mentor", label: isKm ? "អ្នកណែនាំ" : "Mentor Reviews" },
              { value: "admin.company", label: isKm ? "ក្រុមហ៊ុន" : "Company Reviews" },
              { value: "admin.internship", label: isKm ? "ឱកាសការងារ" : "Internships" },
              { value: "admin.course", label: isKm ? "វគ្គសិក្សា" : "Courses" },
              { value: "admin.forum", label: isKm ? "សហគមន៍ Forum" : "Forum Moderation" },
              { value: "admin.security", label: isKm ? "សុវត្ថិភាព & IP" : "Security & Firewall" },
              { value: "admin.broadcast", label: isKm ? "ប្រកាសដំណឹងរួម" : "Broadcasts" },
              { value: "admin.report", label: isKm ? "ទាញយក CSV" : "CSV Exports" },
            ]}
            onChange={(action = "") =>
              setAuditFilters((current) => ({ ...current, action, page: 1 }))
            }
            style={{ width: 205 }}
          />
        </div>
        <Button
          icon={<IoRefreshOutline />}
          onClick={loadActiveTab}
          loading={loading}
        >
          {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
        </Button>
      </div>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={audit.items}
        columns={auditColumns}
        pagination={paginationConfig(audit.pagination, (page) =>
          setAuditFilters((current) => ({ ...current, page })),
        )}
        scroll={{ x: 960 }}
      />
    </Card>
  );

  if (isLoading) {
    return (
      <main className="admin-access-state">
        {isKm
          ? "កំពុងពិនិត្យសិទ្ធិអ្នកគ្រប់គ្រង..."
          : "Checking administrator access…"}
      </main>
    );
  }
  if (!user) {
    return (
      <main className="admin-access-state">
        <IoShieldCheckmarkOutline size={58} />
        <h1>
          {isKm
            ? "សូមចូលគណនីដើម្បីបើកផ្ទាំងគ្រប់គ្រង"
            : "Login to open administration"}
        </h1>
        <Link className="btn primary" to="/login">
          {isKm ? "ចូលគណនី" : "Login"}
        </Link>
      </main>
    );
  }
  if (user.role !== "admin") {
    return (
      <main className="admin-access-state">
        <IoShieldCheckmarkOutline size={58} />
        <h1>
          {isKm ? "ត្រូវការសិទ្ធិ Super Admin" : "Administrator access required"}
        </h1>
        <p>
          {isKm
            ? "ផ្នែកនេះសម្រាប់តែអ្នកគ្រប់គ្រងប្រព័ន្ធប៉ុណ្ណោះ។"
            : "This workspace is restricted to system administrators."}
        </p>
        <Link className="btn outline" to="/dashboard">
          {isKm ? "ត្រឡប់ទៅផ្ទាំងគ្រប់គ្រង" : "Back to dashboard"}
        </Link>
      </main>
    );
  }

  const pendingMentorsCount = dashboard?.summary?.pendingMentors || 0;
  const pendingCompaniesCount = dashboard?.summary?.pendingCompanies || 0;
  const blockedIpsCount = dashboard?.summary?.blockedIps || 0;
  const hiddenPostsCount = dashboard?.summary?.hiddenPosts || 0;

  const navGroups = [
    {
      caption: isKm ? "មេ" : "Main",
      items: [
        {
          key: "overview",
          label: isKm ? "ទិដ្ឋភាពទូទៅ" : "Overview",
          subtitle: isKm
            ? "សង្ខេបប្រព័ន្ធ និងសំណើរង់ចាំអនុម័តរហ័ស"
            : "Platform health, KPIs, and pending approvals",
          icon: IoGridOutline,
        },
        {
          key: "analytics",
          label: isKm ? "ទិន្នន័យវិភាគ" : "Analytics",
          subtitle: isKm
            ? "ក្រាហ្វ និងការរីកចម្រើននៃវេទិកាទាំងមូល"
            : "Growth charts, engagement, and conversion insights",
          icon: IoStatsChartOutline,
        },
      ],
    },
    {
      caption: isKm ? "ការគ្រប់គ្រង" : "Management",
      items: [
        {
          key: "users",
          label: isKm ? "អ្នកប្រើប្រាស់" : "Users",
          subtitle: isKm
            ? "ស្វែងរក បង្កើត កែប្រែ ផ្អាក និងលុបគណនីសមាជិក"
            : "Search, create, edit, suspend, and remove accounts",
          icon: IoPeopleOutline,
        },
        {
          key: "mentors",
          label: isKm ? "អ្នកណែនាំ" : "Mentors",
          subtitle: isKm
            ? "ពិនិត្យ និងអនុម័តពាក្យសុំធ្វើជាអ្នកណែនាំ"
            : "Review and approve verified mentor applications",
          icon: IoRibbonOutline,
          badge: pendingMentorsCount,
          badgeColor: "#f59e0b",
        },
        {
          key: "companies",
          label: isKm ? "ក្រុមហ៊ុន" : "Companies",
          subtitle: isKm
            ? "ផ្ទៀងផ្ទាត់ និងគ្រប់គ្រងប្រវត្តិក្រុមហ៊ុនដៃគូ"
            : "Verify and moderate partner company profiles",
          icon: IoBusinessOutline,
          badge: pendingCompaniesCount,
          badgeColor: "#f59e0b",
        },
        {
          key: "internships",
          label: isKm ? "ឱកាសការងារ" : "Internships",
          subtitle: isKm
            ? "គ្រប់គ្រងស្ថានភាព និងសម្អាតការប្រកាសការងារ"
            : "Manage status and moderate job postings",
          icon: IoBriefcaseOutline,
        },
        {
          key: "courses",
          label: isKm ? "វគ្គសិក្សា" : "Courses",
          subtitle: isKm
            ? "បង្កើត កែតម្លៃ កម្រិត និងបើក–បិទវគ្គសិក្សាទាំងអស់"
            : "Create, edit pricing, levels, and catalog visibility",
          icon: IoBookOutline,
        },
        {
          key: "forum",
          label: isKm ? "គ្រប់គ្រង Forum" : "Forum Moderation",
          subtitle: isKm
            ? "ត្រួតពិនិត្យ លាក់ ឬលុបប្រកាសពិភាក្សាក្នុងសហគមន៍"
            : "Moderate, hide, close, or delete community forum posts",
          icon: IoChatbubblesOutline,
          badge: hiddenPostsCount,
          badgeColor: "#f59e0b",
        },
      ],
    },
    {
      caption: isKm ? "ប្រព័ន្ធ & សុវត្ថិភាព" : "System & Security",
      items: [
        {
          key: "security",
          label: isKm ? "សុវត្ថិភាព & Telegram" : "Security & Shield",
          subtitle: isKm
            ? "IP Firewall ព្រឹត្តិការណ៍សុវត្ថិភាព និង Telegram Bot"
            : "IP firewall, threat events, and Telegram bot control",
          icon: IoShieldCheckmarkOutline,
          badge: blockedIpsCount,
          badgeColor: "#ef4444",
        },
        {
          key: "reports",
          label: isKm ? "របាយការណ៍ CSV" : "Reports & CSV",
          subtitle: isKm
            ? "ទាញយកទិន្នន័យប្រព័ន្ធជាឯកសារ CSV"
            : "Export structured platform data to CSV",
          icon: IoCloudDownloadOutline,
        },
        {
          key: "audit",
          label: isKm ? "កំណត់ត្រាសវនកម្ម" : "Audit Log",
          subtitle: isKm
            ? "ប្រវត្តិសកម្មភាពគ្រប់គ្រងរបស់អ្នកគ្រប់គ្រងទាំងអស់"
            : "Immutable trail of all administrative actions",
          icon: IoDocumentTextOutline,
        },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const currentMeta =
    allNavItems.find((item) => item.key === activeTab) || allNavItems[0];

  const renderSection = () => {
    switch (activeTab) {
      case "analytics":
        return (
          <Suspense
            fallback={
              <div className="admin-drawer-loading">
                <Spin size="large" />
              </div>
            }
          >
            <AnalyticsDashboard embedded />
          </Suspense>
        );
      case "users":
        return userManagement;
      case "mentors":
        return mentorManagement;
      case "companies":
        return companyManagement;
      case "internships":
        return internshipManagement;
      case "courses":
        return (
          <AdminCoursesTab
            isKm={isKm}
            messageApi={messageApi}
            onMutated={refreshDashboardSummary}
          />
        );
      case "forum":
        return (
          <AdminForumTab
            isKm={isKm}
            messageApi={messageApi}
            onMutated={refreshDashboardSummary}
          />
        );
      case "security":
        return <AdminSecurityTab isKm={isKm} messageApi={messageApi} />;
      case "reports":
        return reports;
      case "audit":
        return auditLog;
      default:
        return overview;
    }
  };

  return (
    <ConfigProvider
      locale={isKm ? kmKH : enUS}
      theme={{
        algorithm: isDark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
        token: {
          colorPrimary: "#3b82f6",
          borderRadius: 12,
          colorBgContainer: isDark ? "#111827" : "#ffffff",
          colorBgElevated: isDark ? "#162033" : "#ffffff",
          colorBorder: isDark ? "rgba(71, 85, 105, 0.55)" : "#e2e8f0",
          fontFamily: "var(--font-sans, inherit)",
        },
      }}
    >
      <div
        className={`admin-shell ${sidebarCollapsed ? "is-collapsed" : ""}`}
      >
        {contextHolder}
        {modalContextHolder}
        <RealtimeToastHub />

        {/* Dedicated Left Sidebar */}
        <aside className={`admin-sidebar ${sidebarOpen ? "is-open" : ""}`}>
          <div className="admin-sidebar-brand">
            <button
              type="button"
              className="admin-brand-btn"
              onClick={() => goSection("overview")}
            >
              <img src={logo} alt="Smart Community" className="admin-brand-logo" />
              <div className="admin-brand-text">
                <strong>Super Admin</strong>
                <span>Smart Community</span>
              </div>
            </button>
            <button
              type="button"
              className="admin-sidebar-close"
              aria-label="Close navigation"
              onClick={() => setSidebarOpen(false)}
            >
              <IoCloseOutline size={20} />
            </button>
          </div>

          <div className="admin-sidebar-scroll">
            {navGroups.map((group) => (
              <div className="admin-nav-group" key={group.caption}>
                <div className="admin-nav-caption">{group.caption}</div>
                <nav className="admin-nav-list">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.key;
                    return (
                      <Tooltip
                        key={item.key}
                        title={sidebarCollapsed ? item.label : ""}
                        placement="right"
                      >
                        <button
                          type="button"
                          className={`admin-nav-item ${active ? "is-active" : ""}`}
                          onClick={() => goSection(item.key)}
                        >
                          <span className="admin-nav-icon">
                            <Icon />
                          </span>
                          <span className="admin-nav-label">{item.label}</span>
                          {item.badge > 0 && (
                            <Badge
                              count={item.badge}
                              size="small"
                              color={item.badgeColor}
                              className="admin-nav-badge"
                            />
                          )}
                        </button>
                      </Tooltip>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>

          <div className="admin-sidebar-footer">
            <Link to="/" className="admin-footer-link">
              <IoOpenOutline />
              <span>{isKm ? "មើលវេបសាយដើម" : "View Live Site"}</span>
            </Link>
            <Link to="/settings#security" className="admin-footer-link">
              <IoSettingsOutline />
              <span>{isKm ? "ការកំណត់ 2FA" : "2FA Settings"}</span>
            </Link>
            <button
              type="button"
              className="admin-footer-link is-danger"
              onClick={handleSignOut}
            >
              <IoLogOutOutline />
              <span>{isKm ? "ចាកចេញ" : "Sign Out"}</span>
            </button>
          </div>
        </aside>

        {sidebarOpen && (
          <button
            type="button"
            className="admin-sidebar-scrim"
            aria-label="Close sidebar overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Right Main Workspace */}
        <div className="admin-workspace">
          <header className="admin-topbar">
            <div className="admin-topbar-left">
              <button
                type="button"
                className="admin-icon-btn admin-mobile-menu-btn"
                aria-label="Open menu"
                onClick={() => setSidebarOpen(true)}
              >
                <IoMenuOutline size={20} />
              </button>
              <button
                type="button"
                className="admin-icon-btn admin-desktop-collapse-btn"
                aria-label="Toggle sidebar"
                onClick={() => setSidebarCollapsed((c) => !c)}
              >
                <IoMenuOutline size={19} />
              </button>
              <div className="admin-topbar-heading">
                <h1>{currentMeta.label}</h1>
                <p>{currentMeta.subtitle}</p>
              </div>
            </div>

            <div className="admin-topbar-right">
              <Button
                type="primary"
                icon={<IoMegaphoneOutline />}
                onClick={() => setBroadcastOpen(true)}
                className="admin-broadcast-btn"
              >
                <span className="admin-btn-text">
                  {isKm ? "ប្រកាសដំណឹង" : "Broadcast"}
                </span>
              </Button>

              <Tooltip
                title={
                  isDark
                    ? isKm
                      ? "ប្តូរទៅផ្ទៃភ្លឺ"
                      : "Switch to Light Mode"
                    : isKm
                      ? "ប្តូរទៅផ្ទៃងងឹត"
                      : "Switch to Dark Mode"
                }
              >
                <button
                  type="button"
                  className="admin-icon-btn"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                >
                  {isDark ? <IoSunnyOutline size={18} /> : <IoMoonOutline size={18} />}
                </button>
              </Tooltip>

              <button
                type="button"
                className="admin-lang-btn"
                onClick={() => setLanguage(isKm ? "en" : "km")}
                aria-label="Switch language"
              >
                <IoGlobeOutline size={16} />
                <span>{isKm ? "ខ្មែរ" : "EN"}</span>
              </button>

              <Dropdown
                trigger={["click"]}
                placement="bottomRight"
                menu={{
                  items: [
                    {
                      key: "profile",
                      icon: <IoPersonOutline />,
                      label: isKm ? "ប្រវត្តិរូបរបស់ខ្ញុំ" : "My Profile",
                      onClick: () => navigate("/profile"),
                    },
                    {
                      key: "security",
                      icon: <IoSettingsOutline />,
                      label: isKm ? "ការកំណត់ 2FA & សុវត្ថិភាព" : "2FA & Security Settings",
                      onClick: () => navigate("/settings#security"),
                    },
                    {
                      key: "site",
                      icon: <IoOpenOutline />,
                      label: isKm ? "មើលវេបសាយដើម" : "View Live Site",
                      onClick: () => navigate("/"),
                    },
                    { type: "divider" },
                    {
                      key: "logout",
                      danger: true,
                      icon: <IoLogOutOutline />,
                      label: isKm ? "ចាកចេញ" : "Sign Out",
                      onClick: handleSignOut,
                    },
                  ],
                }}
              >
                <button type="button" className="admin-profile-pill">
                  <Avatar
                    size={32}
                    src={resolveMediaUrl(user.avatarUrl) || undefined}
                    className="admin-user-avatar"
                  >
                    {initialsOf(user.fullName)}
                  </Avatar>
                  <div className="admin-profile-meta">
                    <strong>{user.fullName}</strong>
                    <span>Super Admin</span>
                  </div>
                </button>
              </Dropdown>
            </div>
          </header>

          <main className="admin-main-content">
            {dashboard?.maintenanceLockdown && (
              <Alert
                type="error"
                showIcon
                style={{ marginBottom: 18 }}
                title={
                  isKm
                    ? "របៀបបិទបន្ទាន់ (Emergency Lockdown Mode) កំពុងបើក!"
                    : "Emergency Lockdown Mode is Currently Active!"
                }
                description={
                  isKm
                    ? "សមាជិកធម្មតា (Student / Mentor / Recruiter) មិនអាចបញ្ចូលរូបថត Profile កែប្រែព័ត៌មាន ឬដាក់ពាក្យបានទេ រហូតដល់បងបិទរបៀបនេះ។"
                    : "Regular members (Student / Mentor / Recruiter) cannot upload profile photos, edit profiles, or submit requests until you turn this off."
                }
                action={
                  <Button
                    danger
                    type="primary"
                    size="small"
                    loading={disablingLockdown}
                    onClick={handleDisableLockdown}
                  >
                    {isKm ? "បិទ Lockdown ឥឡូវនេះ" : "Turn Off Lockdown"}
                  </Button>
                }
              />
            )}

            {twoFactorBlocked && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 18 }}
                title={
                  isKm
                    ? "សូមបើកការផ្ទៀងផ្ទាត់ពីរជំហានជាមុនសិន"
                    : "Turn on two-step verification first"
                }
                description={
                  <>
                    {isKm
                      ? "ដើម្បីការពារប្រព័ន្ធ ឧបករណ៍គ្រប់គ្រងត្រូវការ 2FA។ ចំណាយពេលប្រហែល ១ នាទី។ "
                      : "To protect the platform, admin tools require 2FA. It takes about a minute. "}
                    <Link to="/settings#security">
                      {isKm
                        ? "ទៅកាន់ការកំណត់ → សុវត្ថិភាព"
                        : "Go to Settings → Security"}
                    </Link>
                  </>
                }
              />
            )}

            {renderSection()}
          </main>
        </div>

        {/* Modals & Drawers */}
        <AdminUserDetailDrawer
          userId={detailUserId}
          currentAdminId={user?.id}
          isKm={isKm}
          onClose={() => setDetailUserId(null)}
          onEdit={openUserEditor}
          onReset2FA={confirmTwoFactorReset}
          onDelete={confirmDeleteUser}
        />

        <AdminCreateUserModal
          open={createUserOpen}
          isKm={isKm}
          messageApi={messageApi}
          onClose={() => setCreateUserOpen(false)}
          onCreated={() => {
            loadActiveTab();
            refreshDashboardSummary();
          }}
        />

        <Modal
          title={
            isKm
              ? `គ្រប់គ្រងគណនី៖ ${editingUser?.fullName || ""}`
              : `Manage ${editingUser?.fullName || "User"}`
          }
          open={Boolean(editingUser)}
          onCancel={() => setEditingUser(null)}
          onOk={saveUser}
          confirmLoading={saving}
          okText={isKm ? "រក្សាទុក" : "Save Account"}
          cancelText={isKm ? "បោះបង់" : "Cancel"}
          destroyOnHidden
        >
          <Form form={userForm} layout="vertical">
            <Form.Item
              name="fullName"
              label={isKm ? "ឈ្មោះពេញ" : "Full Name"}
              rules={[{ required: true, min: 2, max: 100 }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="role"
              label={isKm ? "តួនាទី" : "Role"}
              rules={[{ required: true }]}
            >
              <Select
                disabled={
                  editingUser?.id === user?.id || editingUser?.role === "admin"
                }
                options={ROLES.map((role) => ({
                  value: role,
                  label: roleLabel(role, isKm),
                }))}
              />
            </Form.Item>
            <div className="admin-switch-row">
              <Form.Item
                name="isVerified"
                label={isKm ? "ផ្ទៀងផ្ទាត់អ៊ីមែល" : "Email Verified"}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
              <Form.Item
                name="isActive"
                label={isKm ? "គណនីសកម្ម" : "Account Active"}
                valuePropName="checked"
              >
                <Switch
                  disabled={
                    editingUser?.id === user?.id ||
                    editingUser?.role === "admin"
                  }
                />
              </Form.Item>
            </div>
            <Form.Item
              noStyle
              shouldUpdate={(previous, current) =>
                previous.isActive !== current.isActive
              }
            >
              {({ getFieldValue }) =>
                !getFieldValue("isActive") && (
                  <Form.Item
                    name="suspensionReason"
                    label={isKm ? "មូលហេតុផ្អាកគណនី" : "Suspension Reason"}
                    rules={[
                      {
                        required: true,
                        message: isKm
                          ? "សូមបញ្ជាក់មូលហេតុផ្អាកគណនី។"
                          : "Explain why this account is suspended.",
                      },
                    ]}
                  >
                    <Input.TextArea rows={3} maxLength={500} showCount />
                  </Form.Item>
                )
              }
            </Form.Item>
          </Form>
        </Modal>

        <Modal
          title={
            isKm
              ? `បញ្ជាក់ការ${statusLabel(review?.status, true)}`
              : `Confirm ${statusLabel(review?.status, false)}`
          }
          open={Boolean(review)}
          onCancel={() => setReview(null)}
          onOk={submitReview}
          confirmLoading={saving}
          okButtonProps={{ danger: review?.status === "rejected" }}
          okText={statusLabel(review?.status || "save", isKm)}
          cancelText={isKm ? "បោះបង់" : "Cancel"}
          destroyOnHidden
        >
          <p>
            {isKm ? "តើអ្នកពិតជាចង់កំណត់ស្ថានភាពជា" : "Confirm"}{" "}
            <strong>{statusLabel(review?.status, isKm)}</strong>{" "}
            {isKm ? "សម្រាប់" : "for"} <strong>{review?.name}</strong>?
          </p>
          {review?.status === "rejected" && (
            <Input.TextArea
              value={reviewReason}
              onChange={(event) => setReviewReason(event.target.value)}
              placeholder={
                isKm
                  ? "សូមបញ្ចូលមូលហេតុនៃការបដិសេធ (ចាំបាច់)"
                  : "Required rejection reason"
              }
              rows={4}
              maxLength={500}
              showCount
            />
          )}
        </Modal>

        <Modal
          title={
            <Space>
              <IoMegaphoneOutline />
              <span>
                {isKm
                  ? "ផ្ញើប្រកាសដំណឹងរួមទៅសមាជិក"
                  : "Send Platform Broadcast"}
              </span>
            </Space>
          }
          open={broadcastOpen}
          onCancel={() => setBroadcastOpen(false)}
          onOk={handleSendBroadcast}
          confirmLoading={broadcastSending}
          okText={isKm ? "ផ្ញើឥឡូវនេះ" : "Send Broadcast"}
          cancelText={isKm ? "បោះបង់" : "Cancel"}
          destroyOnHidden
        >
          <Form
            form={broadcastForm}
            layout="vertical"
            initialValues={{ targetRole: "all", link: "/notifications" }}
          >
            <Form.Item
              name="targetRole"
              label={isKm ? "ក្រុមគោលដៅ" : "Audience"}
              rules={[{ required: true }]}
            >
              <Select
                options={[
                  {
                    value: "all",
                    label: isKm ? "សមាជិកសកម្មទាំងអស់" : "All Active Members",
                  },
                  {
                    value: "student",
                    label: isKm ? "សិស្ស / និស្សិតទាំងអស់" : "All Students",
                  },
                  {
                    value: "mentor",
                    label: isKm ? "អ្នកណែនាំទាំងអស់" : "All Mentors",
                  },
                  {
                    value: "recruiter",
                    label: isKm
                      ? "ក្រុមហ៊ុន / អ្នកជ្រើសរើសទាំងអស់"
                      : "All Recruiters",
                  },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="title"
              label={isKm ? "ចំណងជើងដំណឹង" : "Announcement Title"}
              rules={[
                {
                  required: true,
                  min: 3,
                  message: isKm
                    ? "សូមបញ្ចូលចំណងជើង (យ៉ាងតិច ៣ តួ)"
                    : "Enter title (min 3 chars)",
                },
              ]}
            >
              <Input
                maxLength={180}
                placeholder={
                  isKm
                    ? "ឧ. វគ្គសិក្សាថ្មីប្រចាំខែបានបើកហើយ!"
                    : "e.g. New courses now open!"
                }
              />
            </Form.Item>
            <Form.Item
              name="message"
              label={isKm ? "ខ្លឹមសារសារ" : "Message"}
              rules={[
                {
                  required: true,
                  min: 5,
                  message: isKm
                    ? "សូមបញ្ចូលខ្លឹមសារ"
                    : "Enter message (min 5 chars)",
                },
              ]}
            >
              <Input.TextArea
                rows={4}
                maxLength={1200}
                showCount
                placeholder={
                  isKm
                    ? "សរសេរដំណឹងដែលនឹងផ្ញើទៅ Notifications លើវេបសាយ និង Telegram..."
                    : "Write the announcement to deliver via Website & Telegram..."
                }
              />
            </Form.Item>
            <Form.Item
              name="link"
              label={
                isKm
                  ? "តំណភ្ជាប់ពេលចុច (ជាជម្រើស)"
                  : "Destination Link (optional)"
              }
            >
              <Select
                options={[
                  {
                    value: "/notifications",
                    label: isKm
                      ? "ទំព័រដំណឹង (/notifications)"
                      : "Notifications (/notifications)",
                  },
                  {
                    value: "/courses",
                    label: isKm
                      ? "ទំព័រវគ្គសិក្សា (/courses)"
                      : "Courses (/courses)",
                  },
                  {
                    value: "/jobs",
                    label: isKm
                      ? "ទំព័រឱកាសការងារ (/jobs)"
                      : "Jobs (/jobs)",
                  },
                  {
                    value: "/mentorship",
                    label: isKm
                      ? "ទំព័រអ្នកណែនាំ (/mentorship)"
                      : "Mentorship (/mentorship)",
                  },
                  {
                    value: "/dashboard",
                    label: isKm
                      ? "ផ្ទាំងគ្រប់គ្រង (/dashboard)"
                      : "Dashboard (/dashboard)",
                  },
                ]}
              />
            </Form.Item>
          </Form>
        </Modal>
      </div>
    </ConfigProvider>
  );
};

export default AdminPanel;
