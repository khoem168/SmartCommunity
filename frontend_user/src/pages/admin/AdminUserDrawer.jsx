import { useEffect, useState } from "react";
import {
  Avatar,
  Button,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Spin,
  Switch,
  Tag,
} from "antd";
import {
  IoKeyOutline,
  IoPersonAddOutline,
  IoShieldCheckmarkOutline,
  IoTrashOutline,
} from "react-icons/io5";
import { createAdminUser, fetchAdminUserDetail } from "../../services/adminService";
import { resolveMediaUrl } from "../../utils/userPresentation";
import {
  CREATABLE_ROLES,
  auditActionLabel,
  formatDateTime,
  initialsOf,
  roleColor,
  roleLabel,
  statusColor,
  statusLabel,
} from "./adminI18n";

export const AdminUserDetailDrawer = ({
  userId,
  currentAdminId,
  isKm,
  onClose,
  onEdit,
  onReset2FA,
  onDelete,
}) => {
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    let active = true;
    if (!userId) {
      Promise.resolve().then(() => {
        if (active) setDetail(null);
      });
      return () => {
        active = false;
      };
    }
    Promise.resolve().then(() => {
      if (active) setLoading(true);
    });
    fetchAdminUserDetail(userId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {
        if (active) setDetail(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const u = detail?.user;
  const m = detail?.metrics || {};
  const isProtected = !u || u.id === currentAdminId || u.role === "admin";

  return (
    <Drawer
      title={isKm ? "ព័ត៌មានលម្អិតអ្នកប្រើប្រាស់" : "User Profile Details"}
      open={Boolean(userId)}
      onClose={onClose}
      size="large"
      destroyOnHidden
      extra={
        u && (
          <Space>
            <Button
              type="primary"
              onClick={() => {
                onClose();
                onEdit?.(u);
              }}
            >
              {isKm ? "គ្រប់គ្រង" : "Edit"}
            </Button>
            {!isProtected && (
              <Button
                danger
                icon={<IoTrashOutline />}
                onClick={() => {
                  onClose();
                  onDelete?.(u);
                }}
              >
                {isKm ? "លុបគណនី" : "Delete"}
              </Button>
            )}
          </Space>
        )
      }
    >
      {loading ? (
        <div className="admin-drawer-loading">
          <Spin size="large" />
        </div>
      ) : !u ? (
        <Empty description={isKm ? "រកមិនឃើញទិន្នន័យ" : "User not found"} />
      ) : (
        <div className="admin-user-drawer">
          <div className="admin-drawer-hero">
            <Avatar
              size={58}
              src={resolveMediaUrl(u.avatarUrl) || undefined}
              className="admin-user-avatar"
            >
              {initialsOf(u.fullName)}
            </Avatar>
            <div className="admin-drawer-hero-info">
              <h3>{u.fullName}</h3>
              <p>{u.email}</p>
              <Space size={6} wrap>
                <Tag color={roleColor(u.role)}>{roleLabel(u.role, isKm)}</Tag>
                <Tag color={statusColor(u.isActive ? "active" : "suspended")}>
                  {statusLabel(u.isActive ? "active" : "suspended", isKm)}
                </Tag>
                <Tag color={u.twoFactorEnabled ? "green" : "default"}>
                  {u.twoFactorEnabled
                    ? isKm ? "2FA បើក" : "2FA On"
                    : isKm ? "2FA បិទ" : "2FA Off"}
                </Tag>
                {u.telegramLinked && <Tag color="blue">Telegram</Tag>}
              </Space>
            </div>
          </div>

          <div className="admin-drawer-metrics">
            {[
              [isKm ? "វគ្គសិក្សា" : "Courses", m.coursesEnrolled || 0],
              [isKm ? "វិញ្ញាបនបត្រ" : "Certificates", m.certificates || 0],
              [isKm ? "ដាក់ពាក្យការងារ" : "Applications", m.applications || 0],
              [isKm ? "ប្តូរជំនាញ" : "Skill Swaps", m.skillSwaps || 0],
              [isKm ? "ការណែនាំ 1:1" : "Mentorships", m.mentorships || 0],
              [isKm ? "ក្រុមហ៊ុន/ការងារ" : "Jobs Posted", (m.companiesOwned || 0) + (m.internshipsPosted || 0)],
            ].map(([label, val]) => (
              <div className="admin-mini-stat" key={label}>
                <strong>{val}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>

          <Descriptions bordered size="small" column={1} className="admin-drawer-desc">
            <Descriptions.Item label={isKm ? "វិធីចូលគណនី" : "Auth Provider"}>
              {u.authProvider === "google" ? "Google OAuth" : isKm ? "អ៊ីមែល & ពាក្យសម្ងាត់" : "Email & Password"}
            </Descriptions.Item>
            <Descriptions.Item label={isKm ? "ការផ្ទៀងផ្ទាត់អ៊ីមែល" : "Email Verified"}>
              <Tag color={u.isVerified ? "green" : "gold"}>
                {u.isVerified
                  ? isKm ? "បានផ្ទៀងផ្ទាត់" : "Verified"
                  : isKm ? "មិនទាន់ផ្ទៀងផ្ទាត់" : "Unverified"}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={isKm ? "ទូរសព្ទ" : "Phone"}>
              {u.phone || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={isKm ? "មុខតំណែង / ទីតាំង" : "Profession / Location"}>
              {[u.profession, u.company, u.location].filter(Boolean).join(" · ") || "—"}
            </Descriptions.Item>
            <Descriptions.Item label={isKm ? "ចូលប្រើចុងក្រោយ" : "Last Login"}>
              {formatDateTime(u.lastLogin, isKm)}
            </Descriptions.Item>
            <Descriptions.Item label={isKm ? "ថ្ងៃបង្កើតគណនី" : "Joined"}>
              {formatDateTime(u.createdAt, isKm)}
            </Descriptions.Item>
            {!u.isActive && u.suspensionReason && (
              <Descriptions.Item label={isKm ? "មូលហេតុផ្អាក" : "Suspension Reason"}>
                <Tag color="red">{u.suspensionReason}</Tag>
              </Descriptions.Item>
            )}
          </Descriptions>

          {u.twoFactorEnabled && u.id !== currentAdminId && (
            <div style={{ marginTop: 14 }}>
              <Button
                danger
                icon={<IoKeyOutline />}
                onClick={() => {
                  onClose();
                  onReset2FA?.(u);
                }}
              >
                {isKm ? "កំណត់ 2FA ឡើងវិញ" : "Reset 2FA"}
              </Button>
            </div>
          )}

          <Divider titlePlacement="left">
            <Space size={6}>
              <IoShieldCheckmarkOutline />
              <span>{isKm ? "សកម្មភាពថ្មីៗ" : "Recent Activity"}</span>
            </Space>
          </Divider>

          {detail?.recentActivity?.length ? (
            <div className="admin-activity-list">
              {detail.recentActivity.map((item) => (
                <div className="admin-activity-row" key={item.id}>
                  <div>
                    <strong>{auditActionLabel(item.action, isKm)}</strong>
                    {item.ipAddress && <small> · {item.ipAddress}</small>}
                  </div>
                  <span>{formatDateTime(item.createdAt, isKm)}</span>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={isKm ? "មិនទាន់មានកំណត់ត្រាសកម្មភាព" : "No activity logged yet"}
            />
          )}
        </div>
      )}
    </Drawer>
  );
};

export const AdminCreateUserModal = ({ open, isKm, messageApi, onClose, onCreated }) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await createAdminUser(values);
      messageApi.success(
        isKm ? "បង្កើតគណនីអ្នកប្រើប្រាស់ជោគជ័យ!" : "User account created successfully.",
      );
      form.resetFields();
      onClose();
      onCreated?.();
    } catch (error) {
      if (!error?.errorFields) {
        messageApi.error(error.message || (isKm ? "មិនអាចបង្កើតគណនីបានទេ។" : "Unable to create user."));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={
        <Space>
          <IoPersonAddOutline />
          <span>{isKm ? "បន្ថែមអ្នកប្រើប្រាស់ថ្មី" : "Create New User Account"}</span>
        </Space>
      }
      open={open}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      onOk={handleOk}
      confirmLoading={saving}
      okText={isKm ? "បង្កើតគណនី" : "Create Account"}
      cancelText={isKm ? "បោះបង់" : "Cancel"}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ role: "student", isVerified: true }}
      >
        <Form.Item
          name="fullName"
          label={isKm ? "ឈ្មោះពេញ" : "Full Name"}
          rules={[
            { required: true, message: isKm ? "សូមបញ្ចូលឈ្មោះពេញ" : "Please enter full name" },
            { min: 2, max: 100 },
          ]}
        >
          <Input placeholder={isKm ? "ឧ. Sok Dara" : "e.g. Sok Dara"} />
        </Form.Item>
        <Form.Item
          name="email"
          label={isKm ? "អ៊ីមែល" : "Email Address"}
          rules={[
            { required: true, message: isKm ? "សូមបញ្ចូលអ៊ីមែល" : "Please enter email" },
            { type: "email", message: isKm ? "ទម្រង់អ៊ីមែលមិនត្រឹមត្រូវ" : "Invalid email address" },
          ]}
        >
          <Input placeholder="name@mekong.edu.kh" />
        </Form.Item>
        <Form.Item
          name="password"
          label={isKm ? "ពាក្យសម្ងាត់ដំបូង (យ៉ាងតិច ៨ តួ)" : "Initial Password (min 8 chars)"}
          rules={[
            { required: true, message: isKm ? "សូមបញ្ចូលពាក្យសម្ងាត់" : "Please enter password" },
            { min: 8, message: isKm ? "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៨ តួ" : "At least 8 characters" },
          ]}
        >
          <Input.Password placeholder="••••••••" />
        </Form.Item>
        <Form.Item
          name="role"
          label={isKm ? "តួនាទី" : "Role"}
          rules={[{ required: true }]}
        >
          <Select
            options={CREATABLE_ROLES.map((r) => ({
              value: r,
              label: roleLabel(r, isKm),
            }))}
          />
        </Form.Item>
        <Form.Item
          name="isVerified"
          label={isKm ? "ផ្ទៀងផ្ទាត់អ៊ីមែលស្វ័យប្រវត្តិ" : "Mark Email Verified"}
          valuePropName="checked"
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
};
