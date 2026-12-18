import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from "antd";
import {
  IoRefreshOutline,
  IoSearchOutline,
  IoTrashOutline,
} from "react-icons/io5";
import {
  deleteAdminForumPost,
  fetchAdminForumPosts,
  updateAdminForumPost,
} from "../../services/adminService";
import {
  FORUM_STATUSES,
  formatDateTime,
  statusLabel,
} from "./adminI18n";

const AdminForumTab = ({ isKm, messageApi, onMutated }) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, limit: 10, total: 0 },
  });
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({ q: "", status: "", page: 1, limit: 10 });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((cur) =>
        cur.q === searchInput.trim()
          ? cur
          : { ...cur, q: searchInput.trim(), page: 1 },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminForumPosts(filters);
      setData({ items: res.posts || [], pagination: res.pagination });
    } catch (err) {
      messageApi.error(
        err.message ||
          (isKm
            ? "មិនអាចផ្ទុកប្រកាសសហគមន៍បានទេ។"
            : "Failed to load forum posts."),
      );
    } finally {
      setLoading(false);
    }
  }, [filters, isKm, messageApi]);

  useEffect(() => {
    Promise.resolve().then(load).catch(() => undefined);
  }, [load]);

  const changeStatus = async (post, status) => {
    try {
      await updateAdminForumPost(post.id, { status });
      messageApi.success(
        isKm
          ? `បានប្តូរស្ថានភាពប្រកាសទៅជា «${statusLabel(status, true)}»`
          : `Post marked ${statusLabel(status, false)}.`,
      );
      await load();
      onMutated?.();
    } catch (err) {
      messageApi.error(err.message || "Unable to update forum post.");
    }
  };

  const handleDelete = async (post) => {
    try {
      await deleteAdminForumPost(post.id);
      messageApi.success(
        isKm
          ? `បានលុបប្រកាស «${post.title}»`
          : `Deleted post "${post.title}".`,
      );
      await load();
      onMutated?.();
    } catch (err) {
      messageApi.error(err.message || "Unable to delete forum post.");
    }
  };

  const columns = [
    {
      title: isKm ? "ប្រកាស & ប្រភេទ" : "Post & Category",
      key: "post",
      render: (_, r) => (
        <div className="admin-primary-cell">
          <strong>{r.title}</strong>
          <small>
            {r.categoryName || (isKm ? "ទូទៅ" : "General")} ·{" "}
            {r.postType === "question"
              ? isKm
                ? "សំណួរ"
                : "Question"
              : isKm
                ? "ការពិភាក្សា"
                : "Discussion"}
          </small>
        </div>
      ),
    },
    {
      title: isKm ? "អ្នកបង្ហោះ" : "Author",
      key: "author",
      render: (_, r) => (
        <div className="admin-primary-cell">
          <strong>{r.authorName}</strong>
          <small>{r.authorEmail}</small>
        </div>
      ),
    },
    {
      title: isKm ? "ចម្លើយ / ចូលមើល" : "Replies / Views",
      key: "stats",
      width: 150,
      render: (_, r) => (
        <Space size={6}>
          <Tag color="blue">
            {r.replyCount} {isKm ? "ចម្លើយ" : "replies"}
          </Tag>
          <Tag>
            {r.viewsCount} {isKm ? "មើល" : "views"}
          </Tag>
        </Space>
      ),
    },
    {
      title: isKm ? "ស្ថានភាព" : "Status",
      dataIndex: "status",
      width: 155,
      render: (value, record) => (
        <Select
          size="small"
          value={value}
          style={{ width: 135 }}
          options={FORUM_STATUSES.map((s) => ({
            value: s,
            label: statusLabel(s, isKm),
          }))}
          onChange={(nextStatus) => changeStatus(record, nextStatus)}
        />
      ),
    },
    {
      title: isKm ? "ថ្ងៃបង្ហោះ" : "Posted",
      dataIndex: "createdAt",
      width: 165,
      render: (v) => formatDateTime(v, isKm),
    },
    {
      title: isKm ? "លុប" : "Delete",
      key: "delete",
      width: 72,
      render: (_, r) => (
        <Popconfirm
          title={isKm ? "លុបប្រកាសនេះជាអចិន្ត្រៃយ៍?" : "Delete this post permanently?"}
          description={r.title}
          onConfirm={() => handleDelete(r)}
          okButtonProps={{ danger: true }}
          okText={isKm ? "លុប" : "Delete"}
          cancelText={isKm ? "បោះបង់" : "Cancel"}
        >
          <Button size="small" danger icon={<IoTrashOutline />} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Card>
      <div className="admin-toolbar admin-toolbar-between">
        <div className="admin-toolbar-filters">
          <Input
            allowClear
            prefix={<IoSearchOutline />}
            placeholder={
              isKm
                ? "ស្វែងរកចំណងជើង ខ្លឹមសារ ឬអ្នកបង្ហោះ..."
                : "Search post title, content, or author..."
            }
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ width: 290 }}
          />
          <Select
            allowClear
            placeholder={isKm ? "គ្រប់ស្ថានភាពប្រកាស" : "All post statuses"}
            value={filters.status || undefined}
            options={FORUM_STATUSES.map((s) => ({
              value: s,
              label: statusLabel(s, isKm),
            }))}
            onChange={(status = "") =>
              setFilters((c) => ({ ...c, status, page: 1 }))
            }
            style={{ width: 185 }}
          />
        </div>
        <Button icon={<IoRefreshOutline />} onClick={load} loading={loading}>
          {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
        </Button>
      </div>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={data.items}
        columns={columns}
        locale={{
          emptyText: isKm
            ? "មិនទាន់មានប្រកាសសហគមន៍ណាមួយទេ"
            : "No community forum posts yet",
        }}
        pagination={{
          current: data.pagination.page,
          pageSize: data.pagination.limit,
          total: data.pagination.total,
          showSizeChanger: false,
          showTotal: (total) =>
            isKm ? `សរុប ${total} ប្រកាស` : `${total} posts`,
          onChange: (page) => setFilters((c) => ({ ...c, page })),
        }}
        scroll={{ x: 900 }}
      />
    </Card>
  );
};

export default AdminForumTab;
