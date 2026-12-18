import { API_BASE_URL, apiFetch, getAuthToken } from "./api";

const queryString = (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) {
      params.set(key, String(value));
    }
  });
  const value = params.toString();
  return value ? `?${value}` : "";
};

export const fetchAdminDashboard = () => apiFetch("/admin/dashboard");

// Users
export const fetchAdminUsers = (filters) =>
  apiFetch(`/admin/users${queryString(filters)}`);

export const fetchAdminUserDetail = (userId) =>
  apiFetch(`/admin/users/${userId}`);

export const createAdminUser = (payload) =>
  apiFetch("/admin/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAdminUser = (userId, updates) =>
  apiFetch(`/admin/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

export const deleteAdminUser = (userId) =>
  apiFetch(`/admin/users/${userId}`, { method: "DELETE" });

export const bulkAdminUsers = (payload) =>
  apiFetch("/admin/users/bulk", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const resetAdminUserTwoFactor = (userId) =>
  apiFetch(`/admin/users/${userId}/two-factor/reset`, {
    method: "POST",
    body: "{}",
  });

// Mentors
export const fetchAdminMentorApplications = (filters) =>
  apiFetch(`/admin/mentor-applications${queryString(filters)}`);

export const reviewAdminMentorApplication = (applicationId, review) =>
  apiFetch(`/admin/mentor-applications/${applicationId}`, {
    method: "PATCH",
    body: JSON.stringify(review),
  });

// Companies
export const fetchAdminCompanies = (filters) =>
  apiFetch(`/admin/companies${queryString(filters)}`);

export const reviewAdminCompany = (companyId, review) =>
  apiFetch(`/admin/companies/${companyId}`, {
    method: "PATCH",
    body: JSON.stringify(review),
  });

export const deleteAdminCompany = (companyId) =>
  apiFetch(`/admin/companies/${companyId}`, { method: "DELETE" });

// Internships / Jobs
export const fetchAdminInternships = (filters) =>
  apiFetch(`/admin/internships${queryString(filters)}`);

export const updateAdminInternship = (internshipId, updates) =>
  apiFetch(`/admin/internships/${internshipId}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

export const deleteAdminInternship = (internshipId) =>
  apiFetch(`/admin/internships/${internshipId}`, { method: "DELETE" });

// Courses
export const fetchAdminCourses = (filters) =>
  apiFetch(`/admin/courses${queryString(filters)}`);

export const createAdminCourse = (payload) =>
  apiFetch("/admin/courses", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAdminCourse = (courseId, updates) =>
  apiFetch(`/admin/courses/${courseId}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

export const deleteAdminCourse = (courseId) =>
  apiFetch(`/admin/courses/${courseId}`, { method: "DELETE" });

// Forum Moderation
export const fetchAdminForumPosts = (filters) =>
  apiFetch(`/admin/forum-posts${queryString(filters)}`);

export const updateAdminForumPost = (postId, updates) =>
  apiFetch(`/admin/forum-posts/${postId}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

export const deleteAdminForumPost = (postId) =>
  apiFetch(`/admin/forum-posts/${postId}`, { method: "DELETE" });

// Security Center
export const fetchAdminSecurity = () => apiFetch("/admin/security");

export const blockAdminIp = (payload) =>
  apiFetch("/admin/security/block-ip", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const unblockAdminIp = (ip) =>
  apiFetch(`/admin/security/blocked-ips/${encodeURIComponent(ip)}`, {
    method: "DELETE",
  });

// Broadcast
export const sendAdminBroadcast = (payload) =>
  apiFetch("/admin/broadcast", {
    method: "POST",
    body: JSON.stringify(payload),
  });

// Audit & Reports
export const fetchAdminAuditLogs = (filters) =>
  apiFetch(`/admin/audit-logs${queryString(filters)}`);

export const downloadAdminReport = async (report) => {
  const response = await fetch(`${API_BASE_URL}/admin/reports/${report}.csv`, {
    headers: { Authorization: `Bearer ${getAuthToken()}` },
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error || "Unable to download the report.");
  }
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const filename =
    disposition.match(/filename="([^"]+)"/)?.[1] ||
    `smart-community-${report}.csv`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};
