import React, { useMemo, useState } from "react";

export interface MaintenanceAsset {
  id?: string | number;
  code?: string;
  name?: string;
  category?: string;
  status?: string;
  location?: string;
  assignee?: string;
}

export interface MaintenanceScheduleItem {
  id: string;
  code: string;
  name: string;
  dueDate: string;
  content: string;
  priority: "Thường" | "Cao" | "Khẩn cấp";
  cost: number;
  technician: string;
  status: "Chờ xử lý" | "Hoàn thành";
}

interface MaintenancePanelProps {
  assets?: MaintenanceAsset[];
}

const formatVnd = (val: number) =>
  new Intl.NumberFormat("vi-VN").format(Math.round(val || 0)) + " ₫";

export const MaintenancePanel: React.FC<MaintenancePanelProps> = ({ assets = [] }) => {
  const assetList = useMemo(() => {
    if (Array.isArray(assets) && assets.length > 0) return assets;
    return [
      { code: "TS-2026-001", name: "MacBook Pro 14 M3 Pro", category: "Laptop", status: "Đang sử dụng" },
      { code: "TS-2026-002", name: "Dell UltraSharp 27 4K", category: "Màn hình", status: "Đang sử dụng" },
      { code: "TS-2026-003", name: "Máy quét mã vạch Zebra DS22", category: "Thiết bị kho", status: "Trong kho" },
      { code: "TS-2026-004", name: "Máy in tem Xprinter XP-350B", category: "Thiết bị kho", status: "Bảo trì" },
    ];
  }, [assets]);

  const [selectedCode, setSelectedCode] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("2026-12-25");
  const [priority, setPriority] = useState<"Thường" | "Cao" | "Khẩn cấp">("Cao");
  const [cost, setCost] = useState<string>("350000");
  const [technician, setTechnician] = useState<string>("Nguyễn Vũ Duy");
  const [content, setContent] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<"Tất cả" | "Chờ xử lý" | "Hoàn thành">("Tất cả");
  const [search, setSearch] = useState<string>("");

  const [schedules, setSchedules] = useState<MaintenanceScheduleItem[]>([
    {
      id: "mt-1",
      code: "TS-2026-004",
      name: "Máy in tem Xprinter XP-350B",
      dueDate: "2026-12-05",
      content: "Vệ sinh đầu in nhiệt & căn chỉnh cảm biến tem",
      priority: "Khẩn cấp",
      cost: 450000,
      technician: "Lê Minh Khoa",
      status: "Chờ xử lý",
    },
    {
      id: "mt-2",
      code: "TS-2026-001",
      name: "MacBook Pro 14 M3 Pro",
      dueDate: "2026-12-18",
      content: "Vệ sinh tản nhiệt, kiểm tra chu kỳ pin & cập nhật macOS",
      priority: "Thường",
      cost: 300000,
      technician: "Nguyễn Vũ Duy",
      status: "Chờ xử lý",
    },
  ]);

  const activeAsset = useMemo(() => {
    return assetList.find((a) => (a.code || a.name) === selectedCode) || assetList[0];
  }, [assetList, selectedCode]);

  const activeCode = activeAsset?.code || activeAsset?.name || "";

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAsset) return;
    const newItem: MaintenanceScheduleItem = {
      id: `mt-${Date.now()}`,
      code: activeAsset.code || "TS",
      name: activeAsset.name || "Thiết bị",
      dueDate: dueDate || "2026-12-25",
      content: content.trim() || "Kiểm tra & bảo dưỡng định kỳ",
      priority,
      cost: Math.max(0, Number(cost) || 0),
      technician: technician.trim() || "Kỹ thuật viên",
      status: "Chờ xử lý",
    };
    setSchedules((prev) => [newItem, ...prev]);
    setContent("");
  };

  const toggleDone = (id: string) => {
    setSchedules((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: item.status === "Chờ xử lý" ? "Hoàn thành" : "Chờ xử lý" }
          : item
      )
    );
  };

  const extend30Days = (id: string) => {
    setSchedules((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const base = new Date(item.dueDate || "2026-12-15");
        if (!isNaN(base.getTime())) {
          base.setDate(base.getDate() + 30);
          return { ...item, dueDate: base.toISOString().slice(0, 10), status: "Chờ xử lý" };
        }
        return item;
      })
    );
  };

  const removeSchedule = (id: string) => {
    setSchedules((prev) => prev.filter((item) => item.id !== id));
  };

  const stats = useMemo(() => {
    const pending = schedules.filter((s) => s.status === "Chờ xử lý").length;
    const done = schedules.filter((s) => s.status === "Hoàn thành").length;
    const totalCost = schedules.reduce((sum, s) => sum + (s.cost || 0), 0);
    return { total: schedules.length, pending, done, totalCost };
  }, [schedules]);

  const filteredSchedules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schedules.filter((item) => {
      if (filterStatus !== "Tất cả" && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.technician.toLowerCase().includes(q)
      );
    });
  }, [schedules, filterStatus, search]);

  const formatDisplayDate = (iso: string) => {
    if (!iso || !iso.includes("-")) return iso;
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", width: "100%" }}>
      {/* 4 thẻ KPI bảo trì */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
          gap: "14px",
        }}
      >
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Tổng lịch bảo trì</div>
          <div style={{ color: "#f8fafc", fontSize: "1.32rem", fontWeight: 700, marginTop: "4px" }}>{stats.total} lịch</div>
        </div>
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Chờ xử lý / Sắp đến hạn</div>
          <div style={{ color: "#fbbf24", fontSize: "1.32rem", fontWeight: 700, marginTop: "4px" }}>{stats.pending} thiết bị</div>
        </div>
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Đã hoàn thành</div>
          <div style={{ color: "#34d399", fontSize: "1.32rem", fontWeight: 700, marginTop: "4px" }}>{stats.done} lượt</div>
        </div>
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Dự toán chi phí bảo trì</div>
          <div style={{ color: "#38bdf8", fontSize: "1.32rem", fontWeight: 700, marginTop: "4px" }}>{formatVnd(stats.totalCost)}</div>
        </div>
      </div>

      {/* Form lập lịch bảo trì gọn đẹp trên cả 1/2 màn hình */}
      <form
        onSubmit={handleAddSchedule}
        style={{
          padding: "18px 20px",
          borderRadius: "14px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: "1.12rem", fontWeight: 700, color: "#f8fafc" }}>
            Lập lịch bảo trì & sửa chữa thiết bị
          </h3>
          <p style={{ margin: "3px 0 0", color: "#94a3b8", fontSize: "0.9rem" }}>
            Thiết lập lịch bảo dưỡng định kỳ, mức độ ưu tiên và chi phí dự kiến
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Thiết bị cần bảo trì</label>
            <select value={activeCode} onChange={(e) => setSelectedCode(e.target.value)}>
              {assetList.map((a, idx) => {
                const val = a.code || a.name || String(idx);
                return (
                  <option key={`${val}-${idx}`} value={val}>
                    {a.code ? `${a.code} — ` : ""}
                    {a.name}
                  </option>
                );
              })}
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Ngày hẹn bảo trì</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Mức ưu tiên</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as any)}>
              <option value="Thường">Thường</option>
              <option value="Cao">Cao</option>
              <option value="Khẩn cấp">Khẩn cấp</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Chi phí dự kiến (đ)</label>
            <input
              type="number"
              min={0}
              step={10000}
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="350000"
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Kỹ thuật viên phụ trách</label>
            <input
              type="text"
              value={technician}
              onChange={(e) => setTechnician(e.target.value)}
              placeholder="Nhập tên người phụ trách..."
            />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
          }}
        >
          <input
            type="text"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nội dung bảo trì (VD: Thay keo tản nhiệt, kiểm tra ổ cứng, vệ sinh...)"
            style={{ flex: "1 1 280px" }}
          />
          <button
            type="submit"
            style={{
              background: "#2563eb",
              color: "#ffffff",
              border: "none",
              padding: "10px 20px",
              cursor: "pointer",
            }}
          >
            + Thêm lịch bảo trì
          </button>
        </div>
      </form>

      {/* Danh sách lịch bảo trì có lọc, tìm kiếm & thao tác nhanh */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: "14px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "1.08rem", color: "#f8fafc" }}>
            Danh sách kế hoạch bảo trì ({filteredSchedules.length})
          </h3>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã, thiết bị, nội dung..."
              style={{ width: "220px" }}
            />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              style={{ width: "160px" }}
            >
              <option value="Tất cả">Tất cả trạng thái</option>
              <option value="Chờ xử lý">Chờ xử lý</option>
              <option value="Hoàn thành">Hoàn thành</option>
            </select>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {filteredSchedules.length === 0 ? (
            <div style={{ padding: "20px", textAlign: "center", color: "#94a3b8" }}>
              Không có lịch bảo trì nào phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            filteredSchedules.map((item) => {
              const priorityColor =
                item.priority === "Khẩn cấp"
                  ? "#f87171"
                  : item.priority === "Cao"
                  ? "#fbbf24"
                  : "#60a5fa";
              const isDone = item.status === "Hoàn thành";

              return (
                <div
                  key={item.id}
                  style={{
                    padding: "14px 16px",
                    borderRadius: "12px",
                    background: isDone ? "rgba(16, 185, 129, 0.08)" : "rgba(30, 41, 59, 0.65)",
                    border: `1px solid ${isDone ? "rgba(52, 211, 153, 0.28)" : "rgba(148, 163, 184, 0.16)"}`,
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px", flex: "1 1 320px" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
                      <span style={{ color: "#38bdf8", fontWeight: 700 }}>{item.code}</span>
                      <span style={{ color: "#f8fafc", fontWeight: 700 }}>• {item.name}</span>
                      <span
                        style={{
                          padding: "2px 9px",
                          borderRadius: "999px",
                          fontSize: "0.8rem",
                          fontWeight: 700,
                          color: priorityColor,
                          background: "rgba(15, 23, 42, 0.75)",
                          border: `1px solid ${priorityColor}55`,
                        }}
                      >
                        {item.priority}
                      </span>
                      <span
                        style={{
                          padding: "2px 9px",
                          borderRadius: "999px",
                          fontSize: "0.8rem",
                          fontWeight: 600,
                          color: isDone ? "#34d399" : "#fbbf24",
                          background: "rgba(15, 23, 42, 0.75)",
                        }}
                      >
                        {item.status}
                      </span>
                    </div>

                    <div style={{ color: "#cbd5e1", fontSize: "0.92rem" }}>
                      Hạn: <strong>{formatDisplayDate(item.dueDate)}</strong> — {item.content}
                    </div>

                    <div style={{ color: "#94a3b8", fontSize: "0.85rem" }}>
                      Phụ trách: <strong style={{ color: "#e2e8f0" }}>{item.technician}</strong> • Chi phí dự kiến:{" "}
                      <strong style={{ color: "#38bdf8" }}>{formatVnd(item.cost)}</strong>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => toggleDone(item.id)}
                      style={{
                        background: isDone ? "rgba(148, 163, 184, 0.2)" : "#10b981",
                        color: isDone ? "#e2e8f0" : "#052e16",
                        border: "none",
                      }}
                    >
                      {isDone ? "Mở lại" : "Đánh dấu xong"}
                    </button>
                    <button
                      type="button"
                      onClick={() => extend30Days(item.id)}
                      style={{
                        background: "rgba(59, 130, 246, 0.2)",
                        color: "#93c5fd",
                        border: "1px solid rgba(59, 130, 246, 0.35)",
                      }}
                    >
                      +30 ngày
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSchedule(item.id)}
                      style={{
                        background: "rgba(239, 68, 68, 0.18)",
                        color: "#fca5a5",
                        border: "1px solid rgba(239, 68, 68, 0.35)",
                      }}
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
