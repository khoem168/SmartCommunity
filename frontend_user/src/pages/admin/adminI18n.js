export const ROLES = ["student", "mentor", "recruiter", "admin", "user"];
export const CREATABLE_ROLES = ["student", "mentor", "recruiter", "user"];
export const INTERNSHIP_STATUSES = ["open", "closed", "filled"];
export const COMPANY_STATUSES = ["pending", "verified", "rejected"];
export const MENTOR_STATUSES = ["pending", "approved", "rejected"];
export const COURSE_LEVELS = ["beginner", "intermediate", "advanced", "all"];
export const FORUM_STATUSES = ["published", "closed", "hidden"];

export const pretty = (value = "") =>
  String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const formatDateTime = (value, isKm = false) => {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString(isKm ? "km-KH" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return new Date(value).toLocaleString();
  }
};

export const formatDate = (value, isKm = false) => {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString(isKm ? "km-KH" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return new Date(value).toLocaleDateString();
  }
};

export const roleLabel = (role, isKm) => {
  const map = {
    admin: isKm ? "អ្នកគ្រប់គ្រង (Admin)" : "Admin",
    student: isKm ? "សិស្ស/និស្សិត" : "Student",
    mentor: isKm ? "អ្នកណែនាំ" : "Mentor",
    recruiter: isKm ? "ក្រុមហ៊ុន/អ្នកជ្រើសរើស" : "Recruiter",
    user: isKm ? "សមាជិកទូទៅ" : "Member",
  };
  return map[role] || pretty(role);
};

export const roleColor = (role) =>
  ({
    admin: "purple",
    mentor: "cyan",
    recruiter: "geekblue",
    student: "blue",
    user: "default",
  })[role] || "default";

export const statusLabel = (value, isKm) => {
  const map = {
    active: isKm ? "សកម្ម" : "Active",
    suspended: isKm ? "ផ្អាកបណ្តោះអាសន្ន" : "Suspended",
    open: isKm ? "កំពុងបើក" : "Open",
    closed: isKm ? "បានបិទ" : "Closed",
    filled: isKm ? "ពេញហើយ" : "Filled",
    approved: isKm ? "បានអនុម័ត" : "Approved",
    verified: isKm ? "បានផ្ទៀងផ្ទាត់" : "Verified",
    pending: isKm ? "រង់ចាំពិនិត្យ" : "Pending",
    rejected: isKm ? "បានបដិសេធ" : "Rejected",
    published: isKm ? "កំពុងបង្ហាញ" : "Published",
    hidden: isKm ? "បានលាក់" : "Hidden",
    draft: isKm ? "ព្រាងទុក" : "Draft",
  };
  return map[value] || pretty(value);
};

export const statusColor = (value) =>
  ({
    active: "green",
    open: "green",
    approved: "green",
    verified: "green",
    published: "green",
    hidden: "orange",
    pending: "gold",
    draft: "default",
    suspended: "red",
    rejected: "red",
    closed: "default",
    filled: "blue",
  })[value] || "blue";

export const levelLabel = (level, isKm) => {
  const map = {
    beginner: isKm ? "កម្រិតដំបូង" : "Beginner",
    intermediate: isKm ? "កម្រិតមធ្យម" : "Intermediate",
    advanced: isKm ? "កម្រិតខ្ពស់" : "Advanced",
    all: isKm ? "គ្រប់កម្រិត" : "All Levels",
  };
  return map[level] || pretty(level);
};

export const auditActionLabel = (action, isKm) => {
  const key = String(action || "").toLowerCase();
  const map = {
    "admin.user.create": isKm ? "បង្កើតគណនីអ្នកប្រើប្រាស់" : "Created user",
    "admin.user.update": isKm ? "កែប្រែគណនីអ្នកប្រើប្រាស់" : "Updated user",
    "admin.user.delete": isKm ? "លុបគណនីអ្នកប្រើប្រាស់" : "Deleted user",
    "admin.users.bulk_delete": isKm ? "លុបគណនីច្រើនព្រមគ្នា" : "Bulk deleted users",
    "admin.users.bulk_suspend": isKm ? "ផ្អាកគណនីច្រើនព្រមគ្នា" : "Bulk suspended users",
    "admin.users.bulk_activate": isKm ? "បើកគណនីច្រើនព្រមគ្នា" : "Bulk activated users",
    "admin.mentor.approved": isKm ? "អនុម័តអ្នកណែនាំ" : "Approved mentor",
    "admin.mentor.rejected": isKm ? "បដិសេធពាក្យអ្នកណែនាំ" : "Rejected mentor",
    "admin.company.verified": isKm ? "ផ្ទៀងផ្ទាត់ក្រុមហ៊ុន" : "Verified company",
    "admin.company.rejected": isKm ? "បដិសេធក្រុមហ៊ុន" : "Rejected company",
    "admin.company.pending": isKm ? "ដាក់ក្រុមហ៊ុនជារង់ចាំ" : "Set company pending",
    "admin.company.delete": isKm ? "លុបក្រុមហ៊ុន" : "Deleted company",
    "admin.internship.status": isKm ? "ប្តូរស្ថានភាពការងារ" : "Updated job status",
    "admin.internship.delete": isKm ? "លុបឱកាសការងារ" : "Deleted job",
    "admin.course.create": isKm ? "បង្កើតវគ្គសិក្សាថ្មី" : "Created course",
    "admin.course.update": isKm ? "កែប្រែវគ្គសិក្សា" : "Updated course",
    "admin.course.delete": isKm ? "លុបវគ្គសិក្សា" : "Deleted course",
    "admin.forum.status": isKm ? "ប្តូរស្ថានភាពប្រកាស Forum" : "Moderated forum post",
    "admin.forum.delete": isKm ? "លុបប្រកាស Forum" : "Deleted forum post",
    "admin.security.block_ip": isKm ? "ប្លុកអាសយដ្ឋាន IP" : "Blocked IP",
    "admin.security.unblock_ip": isKm ? "ដោះប្លុក IP" : "Unblocked IP",
    "admin.broadcast.send": isKm ? "ផ្ញើប្រកាសដំណឹងរួម" : "Sent broadcast",
    "admin.report.export": isKm ? "ទាញយករបាយការណ៍ CSV" : "Exported CSV report",
  };
  if (map[key]) return map[key];
  if (key.includes("two_factor") || key.includes("2fa")) {
    return isKm ? "កំណត់ 2FA ឡើងវិញ" : "Reset 2FA";
  }
  return pretty(action);
};

export const auditActionColor = (action) => {
  const key = String(action || "").toLowerCase();
  if (key.includes("delete") || key.includes("rejected") || key.includes("block_ip") || key.includes("suspend")) {
    return "red";
  }
  if (key.includes("approved") || key.includes("verified") || key.includes("create") || key.includes("activate") || key.includes("unblock")) {
    return "green";
  }
  if (key.includes("broadcast")) return "purple";
  return "blue";
};

export const auditEntityLabel = (entityType, entityId, isKm) => {
  const entity = String(entityType || "system").toLowerCase();
  const suffix = entityId ? ` #${entityId}` : "";
  const map = {
    user: isKm ? "អ្នកប្រើប្រាស់" : "User",
    mentor_application: isKm ? "ពាក្យសុំអ្នកណែនាំ" : "Mentor App",
    company: isKm ? "ក្រុមហ៊ុន" : "Company",
    internship: isKm ? "ឱកាសការងារ" : "Internship",
    course: isKm ? "វគ្គសិក្សា" : "Course",
    forum_post: isKm ? "ប្រកាស Forum" : "Forum Post",
    ip: isKm ? "អាសយដ្ឋាន IP" : "IP",
    broadcast: isKm ? "ប្រកាសរួម" : "Broadcast",
    report: isKm ? "របាយការណ៍" : "Report",
  };
  return `${map[entity] || pretty(entity)}${suffix}`;
};

export const formatAuditDetails = (value, isKm) => {
  if (!value) return "—";
  const obj =
    typeof value === "object"
      ? value
      : (() => {
          try {
            return JSON.parse(value);
          } catch {
            return null;
          }
        })();
  if (!obj || typeof obj !== "object") return String(value);

  const parts = [];
  if (obj.deletedEmail) parts.push(`${obj.deletedName || ""} (${obj.deletedEmail})`.trim());
  if (obj.email && !obj.deletedEmail) parts.push(obj.email);
  if (obj.ipAddress) parts.push(`IP: ${obj.ipAddress}`);
  if (obj.title) parts.push(obj.title);
  if (obj.name) parts.push(obj.name);
  if (obj.count !== undefined) {
    parts.push(isKm ? `ចំនួន ${obj.count}` : `${obj.count} items`);
  }
  if (obj.recipientCount !== undefined) {
    parts.push(isKm ? `ផ្ញើទៅ ${obj.recipientCount} នាក់` : `${obj.recipientCount} recipients`);
  }
  if (obj.report) parts.push(`CSV: ${obj.report}`);
  if (obj.role?.to) parts.push(`${obj.role.from} → ${obj.role.to}`);
  else if (typeof obj.role === "string") parts.push(roleLabel(obj.role, isKm));
  if (obj.to && obj.from) parts.push(`${obj.from} → ${obj.to}`);
  if (obj.reason) parts.push(isKm ? `មូលហេតុ៖ ${obj.reason}` : `Reason: ${obj.reason}`);
  if (parts.length > 0) return parts.join(" • ");
  return JSON.stringify(obj);
};

export const initialsOf = (name = "") =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "?";
