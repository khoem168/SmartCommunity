import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
} from "antd";
import {
  IoBanOutline,
  IoCheckmarkCircleOutline,
  IoRefreshOutline,
  IoShieldCheckmarkOutline,
  IoWarningOutline,
} from "react-icons/io5";
import TelegramSecuritySettings from "../settings/TelegramSecuritySettings";
import "../settings/Settings.css";
import {
  blockAdminIp,
  fetchAdminSecurity,
  unblockAdminIp,
} from "../../services/adminService";
import { formatDateTime } from "./adminI18n";

const severityColor = (s) =>
  ({ critical: "red", warning: "gold", info: "blue" })[s] || "default";

const AdminSecurityTab = ({ isKm, messageApi }) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({ blockedIps: [], recentEvents: [], stats: {} });
  const [blockOpen, setBlockOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fetchAdminSecurity());
    } catch (err) {
      messageApi.error(err.message || (isKm ? "មិនអាចទាញទិន្នន័យសុវត្ថិភាពបានទេ។" : "Failed to load security data."));
    } finally {
      setLoading(false);
    }
  }, [isKm, messageApi]);

  useEffect(() => {
    Promise.resolve().then(load).catch(() => undefined);
  }, [load]);

  const handleBlock = async () => {
    try {
      const values = await form.validateFields();
      setBlocking(true);
      await blockAdminIp(values);
      messageApi.success(isKm ? `បានប្លុក IP ${values.ipAddress}` : `Blocked IP ${values.ipAddress}`);
      form.resetFields();
      setBlockOpen(false);
      await load();
    } catch (err) {
      if (!err?.errorFields) {
        messageApi.error(err.message || (isKm ? "មិនអាចប្លុក IP បានទេ។" : "Unable to block IP."));
      }
    } finally {
      setBlocking(false);
    }
  };

  const handleUnblock = async (ip) => {
    try {
      await unblockAdminIp(ip);
      messageApi.success(isKm ? `បានដោះប្លុក IP ${ip}` : `Unblocked IP ${ip}`);
      await load();
    } catch (err) {
      messageApi.error(err.message || (isKm ? "មិនអាចដោះប្លុក IP បានទេ។" : "Unable to unblock IP."));
    }
  };

  const ipColumns = [
    {
      title: isKm ? "អាសយដ្ឋាន IP" : "IP Address",
      dataIndex: "ipAddress",
      render: (ip) => <code className="admin-code-chip">{ip}</code>,
    },
    {
      title: isKm ? "មូលហេតុ" : "Reason",
      dataIndex: "reason",
      render: (v) => v || "—",
    },
    {
      title: isKm ? "ប្លុកដោយ" : "Blocked By",
      dataIndex: "blockedBy",
      render: (v) => <Tag>{v || "system"}</Tag>,
    },
    {
      title: isKm ? "ផុតកំណត់" : "Expires",
      dataIndex: "expiresAt",
      render: (v) => (v ? formatDateTime(v, isKm) : <Tag color="red">{isKm ? "អចិន្ត្រៃយ៍" : "Permanent"}</Tag>),
    },
    {
      title: isKm ? "សកម្មភាព" : "Action",
      key: "action",
      render: (_, record) => (
        <Popconfirm
          title={isKm ? `ដោះប្លុក IP ${record.ipAddress}?` : `Unblock IP ${record.ipAddress}?`}
          onConfirm={() => handleUnblock(record.ipAddress)}
          okText={isKm ? "ដោះប្លុក" : "Unblock"}
          cancelText={isKm ? "បោះបង់" : "Cancel"}
        >
          <Button size="small" type="primary" ghost icon={<IoCheckmarkCircleOutline />}>
            {isKm ? "ដោះប្លុក" : "Unblock"}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  const eventColumns = [
    {
      title: isKm ? "កម្រិត" : "Severity",
      dataIndex: "severity",
      width: 110,
      render: (s) => (
        <Tag color={severityColor(s)}>
          {s === "critical"
            ? isKm ? "ធ្ងន់ធ្ងរ" : "Critical"
            : s === "warning"
              ? isKm ? "ព្រមាន" : "Warning"
              : isKm ? "ព័ត៌មាន" : "Info"}
        </Tag>
      ),
    },
    {
      title: isKm ? "ប្រភេទព្រឹត្តិការណ៍" : "Event",
      dataIndex: "eventType",
      render: (v) => <code className="admin-code-chip">{v}</code>,
    },
    {
      title: "IP / Email",
      key: "source",
      render: (_, r) => (
        <div className="admin-primary-cell">
          <strong>{r.ipAddress || "—"}</strong>
          <small>{r.email || r.requestPath || "—"}</small>
        </div>
      ),
    },
    {
      title: "Telegram",
      dataIndex: "telegramSent",
      width: 100,
      render: (sent) => (
        <Tag color={sent ? "blue" : "default"}>
          {sent ? (isKm ? "បានផ្ញើ" : "Sent") : "—"}
        </Tag>
      ),
    },
    {
      title: isKm ? "ពេលវេលា" : "Time",
      dataIndex: "createdAt",
      render: (v) => formatDateTime(v, isKm),
    },
  ];

  return (
    <div className="admin-stack">
      <Row gutter={[14, 14]}>
        {[
          [isKm ? "IP កំពុងជាប់ប្លុក" : "Blocked IPs", data.stats?.blockedCount || 0, <IoBanOutline key="b" />],
          [isKm ? "ការព្រមានធ្ងន់ធ្ងរ (២៤ម៉ោង)" : "Critical (24h)", data.stats?.critical24h || 0, <IoWarningOutline key="c" />],
          [isKm ? "ការព្រមានទូទៅ (២៤ម៉ោង)" : "Warnings (24h)", data.stats?.warning24h || 0, <IoShieldCheckmarkOutline key="w" />],
          [isKm ? "ព្រឹត្តិការណ៍សុវត្ថិភាពសរុប" : "Total Events", data.stats?.totalEvents || 0, <IoShieldCheckmarkOutline key="t" />],
        ].map(([title, value, icon]) => (
          <Col xs={12} sm={12} lg={6} key={title}>
            <Card className="admin-stat-card">
              <Statistic title={title} value={value} prefix={icon} />
            </Card>
          </Col>
        ))}
      </Row>

      <Card
        title={isKm ? "ជញ្ជាំងភ្លើង IP (IP Firewall)" : "IP Firewall & Blocked Addresses"}
        extra={
          <Space>
            <Button icon={<IoRefreshOutline />} onClick={load} loading={loading}>
              {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
            </Button>
            <Button type="primary" danger icon={<IoBanOutline />} onClick={() => setBlockOpen(true)}>
              {isKm ? "ប្លុក IP" : "Block IP"}
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="ipAddress"
          loading={loading}
          dataSource={data.blockedIps || []}
          columns={ipColumns}
          pagination={false}
          scroll={{ x: 680 }}
          locale={{
            emptyText: isKm ? "មិនមាន IP កំពុងជាប់ប្លុកទេ" : "No blocked IP addresses",
          }}
        />
      </Card>

      <Card title={isKm ? "កំណត់ត្រាព្រឹត្តិការណ៍សុវត្ថិភាពថ្មីៗ" : "Recent Security Events"}>
        <Table
          rowKey="id"
          loading={loading}
          dataSource={data.recentEvents || []}
          columns={eventColumns}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          scroll={{ x: 760 }}
        />
      </Card>

      <div className="admin-telegram-embed">
        <TelegramSecuritySettings />
      </div>

      <Modal
        title={isKm ? "ប្លុកអាសយដ្ឋាន IP" : "Block IP Address"}
        open={blockOpen}
        onCancel={() => setBlockOpen(false)}
        onOk={handleBlock}
        confirmLoading={blocking}
        okButtonProps={{ danger: true }}
        okText={isKm ? "ប្លុក IP" : "Block IP"}
        cancelText={isKm ? "បោះបង់" : "Cancel"}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" initialValues={{ durationHours: 24 }}>
          <Form.Item
            name="ipAddress"
            label={isKm ? "អាសយដ្ឋាន IP" : "IP Address"}
            rules={[{ required: true, message: isKm ? "សូមបញ្ចូល IP" : "Enter IP address" }]}
          >
            <Input placeholder="e.g. 203.0.113.45" />
          </Form.Item>
          <Form.Item
            name="durationHours"
            label={isKm ? "រយៈពេលប្លុក" : "Block Duration"}
          >
            <Select
              options={[
                { value: 1, label: isKm ? "១ ម៉ោង" : "1 Hour" },
                { value: 24, label: isKm ? "២៤ ម៉ោង (១ ថ្ងៃ)" : "24 Hours (1 Day)" },
                { value: 168, label: isKm ? "៧ ថ្ងៃ" : "7 Days" },
                { value: 0, label: isKm ? "អចិន្ត្រៃយ៍" : "Permanent" },
              ]}
            />
          </Form.Item>
          <Form.Item name="reason" label={isKm ? "មូលហេតុ" : "Reason"}>
            <Input.TextArea
              rows={2}
              maxLength={250}
              placeholder={isKm ? "ឧ. ព្យាយាមវាយប្រហារ Brute-Force" : "e.g. Repeated failed login attempts"}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AdminSecurityTab;
