import React, { useMemo, useState } from "react";

export interface ActivityLogEntry {
  id: string;
  time: string;
  actor: string;
  category: "Hệ thống" | "Tài sản" | "Cấp phát" | "Bảo trì" | "Kiểm kê";
  message: string;
  detail?: string;
}

interface ActivityLogsPanelProps {
  initialLogs?: ActivityLogEntry[];
}

const CATEGORY_STYLES: Record<
  ActivityLogEntry["category"],
  { color: string; bg: string; border: string }
> = {
  "Hệ thống": {
    color: "#60a5fa",
    bg: "rgba(59, 130, 246, 0.14)",
    border: "rgba(59, 130, 246, 0.35)",
  },
  "Tài sản": {
    color: "#34d399",
    bg: "rgba(16, 185, 129, 0.14)",
    border: "rgba(16, 185, 129, 0.35)",
  },
  "Cấp phát": {
    color: "#2dd4bf",
    bg: "rgba(20, 184, 166, 0.14)",
    border: "rgba(20, 184, 166, 0.35)",
  },
  "Bảo trì": {
    color: "#fbbf24",
    bg: "rgba(245, 158, 11, 0.14)",
    border: "rgba(245, 158, 11, 0.35)",
  },
  "Kiểm kê": {
    color: "#c084fc",
    bg: "rgba(168, 85, 247, 0.14)",
    border: "rgba(168, 85, 247, 0.35)",
  },
};

export const ActivityLogsPanel: React.FC<ActivityLogsPanelProps> = ({ initialLogs }) => {
  const [logs, setLogs] = useState<ActivityLogEntry[]>(
    initialLogs && initialLogs.length > 0
      ? initialLogs
      : [
          {
            id: "log-1",
            time: "10:00:00",
            actor: "@admin",
            category: "Hệ thống",
            message: "Khởi tạo dữ liệu sản phẩm & phân quyền",
            detail: "Đồng bộ danh mục tài sản, bảng khấu hao và vai trò người dùng hệ thống.",
          },
          {
            id: "log-2",
            time: "10:14:25",
            actor: "@admin",
            category: "Tài sản",
            message: "Cập nhật thông tin & giá trị TS-2026-001 (MacBook Pro 14 M3 Pro)",
            detail: "Kiểm tra nguyên giá 48.000.000 ₫ và thời gian khấu hao 4 năm.",
          },
          {
            id: "log-3",
            time: "11:02:10",
            actor: "@admin",
            category: "Kiểm kê",
            message: "Xác nhận kiểm kê mã TS-2026-001 tại Phòng Kỹ thuật A2",
            detail: "Đối chiếu số lượng thực tế khớp với hồ sơ hệ thống.",
          },
          {
            id: "log-4",
            time: "14:20:40",
            actor: "@admin",
            category: "Bảo trì",
            message: "Lập lịch bảo trì định kỳ cho TS-2026-004 (Máy in tem Xprinter XP-350B)",
            detail: "Hẹn lịch vệ sinh đầu in nhiệt và căn chỉnh cảm biến tem.",
          },
        ]
  );

  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("Tất cả");
  const [quickCategory, setQuickCategory] = useState<ActivityLogEntry["category"]>("Tài sản");
  const [quickMessage, setQuickMessage] = useState<string>("");
  const [quickDetail, setQuickDetail] = useState<string>("");

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMessage.trim()) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const entry: ActivityLogEntry = {
      id: `log-${Date.now()}`,
      time: timeStr,
      actor: "@admin",
      category: quickCategory,
      message: quickMessage.trim(),
      detail: quickDetail.trim() || "Ghi nhận thao tác thủ công trên hệ thống.",
    };

    setLogs((prev) => [entry, ...prev]);
    setQuickMessage("");
    setQuickDetail("");
  };

  const handleExportLogsCsv = () => {
    const headers = ["Thoi gian", "Tai khoan", "Nhom", "Hanh dong", "Chi tiet"];
    const rows = filteredLogs.map((l) => [
      l.time,
      l.actor,
      `"${l.category}"`,
      `"${l.message.replace(/"/g, '""')}"`,
      `"${(l.detail || "").replace(/"/g, '""')}"`,
    ]);
    const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nhat-ky-hoat-dong-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = useMemo(() => {
    const total = logs.length;
    const systemCount = logs.filter((l) => l.category === "Hệ thống").length;
    const opsCount = logs.filter((l) => l.category !== "Hệ thống").length;
    const actors = new Set(logs.map((l) => l.actor)).size;
    return { total, systemCount, opsCount, actors };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((item) => {
      if (categoryFilter !== "Tất cả" && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.message.toLowerCase().includes(q) ||
        (item.detail || "").toLowerCase().includes(q) ||
        item.actor.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [logs, search, categoryFilter]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", width: "100%" }}>
      {/* Header & nút xuất CSV */}
      <div
        style={{
          padding: "18px 22px",
          borderRadius: "16px",
          background: "linear-gradient(135deg, rgba(15, 23, 42, 0.9), rgba(17, 24, 39, 0.78))",
          border: "1px solid rgba(96, 165, 250, 0.22)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "1.22rem", fontWeight: 700, color: "#f8fafc" }}>
            Nhật ký hệ thống & Lịch sử thao tác
          </h2>
          <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: "0.9rem" }}>
            Theo dõi toàn bộ hoạt động khởi tạo, cập nhật tài sản, cấp phát, bảo trì và kiểm kê
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportLogsCsv}
          style={{
            background: "#2563eb",
            color: "#ffffff",
            border: "none",
          }}
        >
          Xuất nhật ký CSV
        </button>
      </div>

      {/* 4 thẻ thống kê */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "14px",
        }}
      >
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.86rem" }}>Tổng bản ghi</div>
          <div style={{ color: "#f8fafc", fontSize: "1.35rem", fontWeight: 700, marginTop: "4px" }}>{stats.total} sự kiện</div>
        </div>
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.86rem" }}>Nghiệp vụ tài sản</div>
          <div style={{ color: "#34d399", fontSize: "1.35rem", fontWeight: 700, marginTop: "4px" }}>{stats.opsCount} lượt</div>
        </div>
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.86rem" }}>Sự kiện hệ thống</div>
          <div style={{ color: "#60a5fa", fontSize: "1.35rem", fontWeight: 700, marginTop: "4px" }}>{stats.systemCount} lượt</div>
        </div>
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.86rem" }}>Tài khoản hoạt động</div>
          <div style={{ color: "#fbbf24", fontSize: "1.35rem", fontWeight: 700, marginTop: "4px" }}>{stats.actors} người dùng</div>
        </div>
      </div>

      {/* Ghi nhận nhanh nhật ký & bộ lọc */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: "16px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <form
          onSubmit={handleAddLog}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "10px",
            alignItems: "center",
          }}
        >
          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as ActivityLogEntry["category"])}
          >
            <option value="Tài sản">Nhóm: Tài sản</option>
            <option value="Cấp phát">Nhóm: Cấp phát</option>
            <option value="Bảo trì">Nhóm: Bảo trì</option>
            <option value="Kiểm kê">Nhóm: Kiểm kê</option>
            <option value="Hệ thống">Nhóm: Hệ thống</option>
          </select>

          <input
            type="text"
            value={quickMessage}
            onChange={(e) => setQuickMessage(e.target.value)}
            placeholder="Nội dung ghi chú nhật ký mới..."
          />

          <input
            type="text"
            value={quickDetail}
            onChange={(e) => setQuickDetail(e.target.value)}
            placeholder="Chi tiết bổ sung (tùy chọn)..."
          />

          <button
            type="submit"
            style={{
              background: "#10b981",
              color: "#052e16",
              border: "none",
              fontWeight: 700,
              justifySelf: "stretch",
            }}
          >
            + Ghi nhật ký
          </button>
        </form>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
            paddingTop: "6px",
            borderTop: "1px solid rgba(148, 163, 184, 0.14)",
          }}
        >
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo nội dung, mã thiết bị, tài khoản..."
            style={{ flex: "1 1 240px", maxWidth: "420px" }}
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ width: "190px" }}
          >
            <option value="Tất cả">Tất cả nhóm</option>
            <option value="Hệ thống">Hệ thống</option>
            <option value="Tài sản">Tài sản</option>
            <option value="Cấp phát">Cấp phát</option>
            <option value="Bảo trì">Bảo trì</option>
            <option value="Kiểm kê">Kiểm kê</option>
          </select>
        </div>
      </div>

      {/* Danh sách nhật ký dạng thẻ chuyên nghiệp */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: "16px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
          <h3 style={{ margin: 0, fontSize: "1.06rem", color: "#f8fafc" }}>
            Dòng thời gian hoạt động ({filteredLogs.length})
          </h3>
        </div>

        {filteredLogs.length === 0 ? (
          <div style={{ padding: "22px", textAlign: "center", color: "#94a3b8" }}>
            Không tìm thấy bản ghi nhật ký phù hợp.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {filteredLogs.map((item) => {
              const badge = CATEGORY_STYLES[item.category] || CATEGORY_STYLES["Hệ thống"];
              return (
                <div
                  key={item.id}
                  style={{
                    padding: "14px 16px",
                    borderRadius: "12px",
                    background: "rgba(30, 41, 59, 0.62)",
                    border: "1px solid rgba(148, 163, 184, 0.15)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
                      <span
                        style={{
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                          fontSize: "0.86rem",
                          color: "#94a3b8",
                        }}
                      >
                        {item.time}
                      </span>
                      <span
                        style={{
                          fontWeight: 700,
                          color: "#38bdf8",
                          fontSize: "0.9rem",
                        }}
                      >
                        {item.actor}
                      </span>
                      <span
                        style={{
                          padding: "2px 10px",
                          borderRadius: "999px",
                          fontSize: "0.8rem",
                          fontWeight: 700,
                          color: badge.color,
                          background: badge.bg,
                          border: `1px solid ${badge.border}`,
                        }}
                      >
                        {item.category}
                      </span>
                    </div>
                  </div>

                  <div style={{ color: "#f8fafc", fontWeight: 600, fontSize: "0.96rem" }}>
                    {item.message}
                  </div>

                  {item.detail && (
                    <div style={{ color: "#94a3b8", fontSize: "0.88rem", lineHeight: 1.45 }}>
                      {item.detail}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
