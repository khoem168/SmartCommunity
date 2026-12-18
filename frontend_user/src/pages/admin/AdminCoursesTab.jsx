import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
} from "antd";
import {
  IoAddOutline,
  IoCreateOutline,
  IoRefreshOutline,
  IoSearchOutline,
  IoTrashOutline,
} from "react-icons/io5";
import {
  createAdminCourse,
  deleteAdminCourse,
  fetchAdminCourses,
  updateAdminCourse,
} from "../../services/adminService";
import { COURSE_LEVELS, levelLabel } from "./adminI18n";

const AdminCoursesTab = ({ isKm, messageApi, onMutated }) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({ items: [], pagination: { page: 1, limit: 10, total: 0 } });
  const [filters, setFilters] = useState({ q: "", level: "", published: "", page: 1, limit: 10 });
  const [searchInput, setSearchInput] = useState("");
  const [modalMode, setModalMode] = useState(""); // "" | "create" | "edit"
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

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
      const res = await fetchAdminCourses(filters);
      setData({ items: res.courses || [], pagination: res.pagination });
    } catch (err) {
      messageApi.error(err.message || (isKm ? "មិនអាចទាញបញ្ជីវគ្គសិក្សាបានទេ។" : "Failed to load courses."));
    } finally {
      setLoading(false);
    }
  }, [filters, isKm, messageApi]);

  useEffect(() => {
    Promise.resolve().then(load).catch(() => undefined);
  }, [load]);

  const togglePublished = async (course, nextPublished) => {
    try {
      await updateAdminCourse(course.id, { isPublished: nextPublished });
      messageApi.success(
        nextPublished
          ? isKm ? "បានបង្ហាញវគ្គសិក្សាជាសាធារណៈ។" : "Course published."
          : isKm ? "បានលាក់វគ្គសិក្សាទុកជាព្រាង។" : "Course moved to draft.",
      );
      await load();
      onMutated?.();
    } catch (err) {
      messageApi.error(err.message || "Unable to update course.");
    }
  };

  const openCreator = () => {
    setEditing(null);
    setModalMode("create");
    form.setFieldsValue({
      title: "",
      category: "Web Development",
      instructorName: "",
      level: "beginner",
      price: 0,
      currency: "USD",
      durationText: "4 Weeks",
      description: "",
      isPublished: true,
    });
  };

  const openEditor = (course) => {
    setEditing(course);
    setModalMode("edit");
    form.setFieldsValue({
      title: course.title,
      category: course.category,
      instructorName: course.instructorName,
      level: course.level,
      price: course.price,
      currency: course.currency || "USD",
      durationText: course.durationText || "",
      description: course.description || "",
      isPublished: course.isPublished,
    });
  };

  const closeModal = () => {
    setModalMode("");
    setEditing(null);
    form.resetFields();
  };

  const saveCourse = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (modalMode === "create") {
        await createAdminCourse(values);
        messageApi.success(isKm ? "បានបង្កើតវគ្គសិក្សាថ្មីដោយជោគជ័យ!" : "Course created successfully.");
      } else if (editing) {
        await updateAdminCourse(editing.id, values);
        messageApi.success(isKm ? "បានរក្សាទុកការកែប្រែវគ្គសិក្សា!" : "Course updated.");
      }
      closeModal();
      await load();
      onMutated?.();
    } catch (err) {
      if (!err?.errorFields) {
        messageApi.error(err.message || "Unable to save course.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (course) => {
    try {
      await deleteAdminCourse(course.id);
      messageApi.success(isKm ? `បានលុបវគ្គសិក្សា «${course.title}»` : `Deleted "${course.title}"`);
      await load();
      onMutated?.();
    } catch (err) {
      messageApi.error(err.message || "Unable to delete course.");
    }
  };

  const columns = [
    {
      title: isKm ? "វគ្គសិក្សា" : "Course",
      key: "course",
      render: (_, r) => (
        <div className="admin-primary-cell">
          <strong>{r.title}</strong>
          <small>{r.category} · {r.instructorName}</small>
        </div>
      ),
    },
    {
      title: isKm ? "កម្រិត" : "Level",
      dataIndex: "level",
      width: 120,
      render: (v) => <Tag color="blue">{levelLabel(v, isKm)}</Tag>,
    },
    {
      title: isKm ? "តម្លៃ" : "Price",
      key: "price",
      width: 110,
      render: (_, r) =>
        r.price > 0 ? (
          <strong>{r.currency === "KHR" ? `${r.price.toLocaleString()} ៛` : `$${r.price.toFixed(2)}`}</strong>
        ) : (
          <Tag color="green">{isKm ? "ឥតគិតថ្លៃ" : "Free"}</Tag>
        ),
    },
    {
      title: isKm ? "មេរៀន / សិស្ស" : "Lessons / Enrolled",
      key: "counts",
      width: 140,
      render: (_, r) => (
        <span>
          {r.lessonCount} {isKm ? "មេរៀន" : "lessons"} · {r.enrollmentCount} {isKm ? "នាក់" : "enrolled"}
        </span>
      ),
    },
    {
      title: isKm ? "បង្ហាញសាធារណៈ" : "Published",
      dataIndex: "isPublished",
      width: 120,
      render: (val, r) => (
        <Switch
          size="small"
          checked={val}
          onChange={(checked) => togglePublished(r, checked)}
        />
      ),
    },
    {
      title: isKm ? "សកម្មភាព" : "Actions",
      key: "actions",
      width: 150,
      render: (_, r) => (
        <Space size={4}>
          <Button size="small" icon={<IoCreateOutline />} onClick={() => openEditor(r)}>
            {isKm ? "កែ" : "Edit"}
          </Button>
          <Popconfirm
            title={isKm ? "លុបវគ្គសិក្សានេះ?" : "Delete this course?"}
            description={r.title}
            onConfirm={() => handleDelete(r)}
            okButtonProps={{ danger: true }}
            okText={isKm ? "លុប" : "Delete"}
            cancelText={isKm ? "បោះបង់" : "Cancel"}
          >
            <Button size="small" danger icon={<IoTrashOutline />} />
          </Popconfirm>
        </Space>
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
            placeholder={isKm ? "ស្វែងរកឈ្មោះវគ្គសិក្សា ប្រភេទ ឬគ្រូ..." : "Search courses, categories, instructors..."}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ width: 280 }}
          />
          <Select
            allowClear
            placeholder={isKm ? "គ្រប់កម្រិត" : "All levels"}
            value={filters.level || undefined}
            options={COURSE_LEVELS.map((l) => ({ value: l, label: levelLabel(l, isKm) }))}
            onChange={(level = "") => setFilters((c) => ({ ...c, level, page: 1 }))}
            style={{ width: 150 }}
          />
          <Select
            allowClear
            placeholder={isKm ? "គ្រប់ស្ថានភាព" : "All visibility"}
            value={filters.published || undefined}
            options={[
              { value: "published", label: isKm ? "កំពុងបង្ហាញ" : "Published" },
              { value: "draft", label: isKm ? "ព្រាងទុក" : "Draft" },
            ]}
            onChange={(published = "") => setFilters((c) => ({ ...c, published, page: 1 }))}
            style={{ width: 155 }}
          />
        </div>
        <Space>
          <Button icon={<IoRefreshOutline />} onClick={load} loading={loading}>
            {isKm ? "ផ្ទុកឡើងវិញ" : "Refresh"}
          </Button>
          <Button type="primary" icon={<IoAddOutline />} onClick={openCreator}>
            {isKm ? "បន្ថែមវគ្គសិក្សា" : "Add Course"}
          </Button>
        </Space>
      </div>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={data.items}
        columns={columns}
        pagination={{
          current: data.pagination.page,
          pageSize: data.pagination.limit,
          total: data.pagination.total,
          showSizeChanger: false,
          showTotal: (total) => (isKm ? `សរុប ${total} វគ្គសិក្សា` : `${total} courses`),
          onChange: (page) => setFilters((c) => ({ ...c, page })),
        }}
        scroll={{ x: 860 }}
      />

      <Modal
        title={
          modalMode === "create"
            ? isKm
              ? "បង្កើតវគ្គសិក្សាថ្មី"
              : "Create New Course"
            : isKm
              ? "កែប្រែវគ្គសិក្សា"
              : "Edit Course"
        }
        open={Boolean(modalMode)}
        onCancel={closeModal}
        onOk={saveCourse}
        confirmLoading={saving}
        okText={
          modalMode === "create"
            ? isKm
              ? "បង្កើតវគ្គសិក្សា"
              : "Create Course"
            : isKm
              ? "រក្សាទុក"
              : "Save Changes"
        }
        cancelText={isKm ? "បោះបង់" : "Cancel"}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="title" label={isKm ? "ចំណងជើងវគ្គសិក្សា" : "Course Title"} rules={[{ required: true, min: 3 }]}>
            <Input placeholder={isKm ? "ឧ. Modern React & TypeScript" : "e.g. Modern React & TypeScript"} />
          </Form.Item>
          <div className="admin-switch-row">
            <Form.Item name="category" label={isKm ? "ប្រភេទ" : "Category"} rules={[{ required: true }]}>
              <Input placeholder="e.g. Frontend, Backend, AI" />
            </Form.Item>
            <Form.Item name="level" label={isKm ? "កម្រិត" : "Level"} rules={[{ required: true }]}>
              <Select options={COURSE_LEVELS.map((l) => ({ value: l, label: levelLabel(l, isKm) }))} />
            </Form.Item>
          </div>
          <div className="admin-switch-row">
            <Form.Item name="instructorName" label={isKm ? "គ្រូបង្រៀន" : "Instructor"} rules={[{ required: true }]}>
              <Input placeholder={isKm ? "ឈ្មោះគ្រូបង្រៀន" : "Instructor name"} />
            </Form.Item>
            <Form.Item name="durationText" label={isKm ? "រយៈពេលសិក្សា" : "Duration"}>
              <Input placeholder="e.g. 6 Weeks" />
            </Form.Item>
          </div>
          <div className="admin-switch-row">
            <Form.Item name="price" label={isKm ? "តម្លៃ" : "Price"} rules={[{ required: true }]}>
              <InputNumber min={0} step={0.5} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="currency" label={isKm ? "រូបិយប័ណ្ណ" : "Currency"}>
              <Select options={[{ value: "USD", label: "USD ($)" }, { value: "KHR", label: "KHR (៛)" }]} />
            </Form.Item>
          </div>
          <Form.Item
            name="description"
            label={isKm ? "ការពិពណ៌នា" : "Description"}
            rules={[
              {
                required: modalMode === "create",
                min: 10,
                message: isKm ? "សូមបញ្ចូលការពិពណ៌នាយ៉ាងតិច ១០ តួអក្សរ" : "At least 10 characters",
              },
            ]}
          >
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="isPublished" label={isKm ? "បង្ហាញជាសាធារណៈ" : "Published"} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default AdminCoursesTab;
