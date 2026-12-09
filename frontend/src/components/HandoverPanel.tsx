import React, { useEffect, useMemo, useState } from "react";

export interface HandoverAsset {
  id?: string | number;
  code?: string;
  name?: string;
  category?: string;
  status?: string;
  quantity?: number;
  location?: string;
  assignee?: string;
}

export interface HandoverLogItem {
  id: string;
  time: string;
  action: "Cấp phát" | "Thu hồi" | "Chuyển giao";
  code: string;
  name: string;
  qty: number;
  assignee: string;
  location: string;
  note: string;
}

interface HandoverPanelProps {
  assets?: HandoverAsset[];
  onHandover?: (payload: {
    mode: "assign" | "return" | "transfer";
    asset: HandoverAsset;
    qty: number;
    assignee: string;
    location: string;
    note: string;
  }) => void;
}

const DEFAULT_DEPARTMENTS = [
  "Kho B1",
  "Phòng Kỹ thuật A2",
  "Văn phòng chính",
  "Phòng Kinh doanh",
  "Phòng Họp B",
  "Khu Kiểm kê & Bảo trì",
];

const DEFAULT_STAFF = [
  "Nguyễn Vũ Duy",
  "Trần Gia Huy",
  "Lê Minh Khoa",
  "Quản trị viên",
  "Nhân viên tài sản",
];

export const HandoverPanel: React.FC<HandoverPanelProps> = ({ assets = [], onHandover }) => {
  const initialList = useMemo<HandoverAsset[]>(() => {
    if (Array.isArray(assets) && assets.length > 0) return assets;
    return [
      { code: "TS-2026-001", name: "MacBook Pro 14 M3 Pro", category: "Laptop", status: "Đang sử dụng", quantity: 1, location: "Phòng Kỹ thuật A2", assignee: "Chưa bàn giao" },
      { code: "TS-2026-002", name: "Dell UltraSharp 27 4K", category: "Màn hình", status: "Đang sử dụng", quantity: 2, location: "Phòng Kỹ thuật A2", assignee: "Chưa bàn giao" },
      { code: "TS-2026-003", name: "Máy quét mã vạch Zebra DS22", category: "Thiết bị kho", status: "Trong kho", quantity: 2, location: "Kho B1", assignee: "Chưa bàn giao" },
      { code: "TS-2026-004", name: "Máy in tem Xprinter XP-350B", category: "Thiết bị kho", status: "Bảo trì", quantity: 1, location: "Văn phòng chính", assignee: "Chưa bàn giao" },
    ];
  }, [assets]);

  const [assetList, setAssetList] = useState<HandoverAsset[]>(initialList);
  const [selectedCode, setSelectedCode] = useState<string>(
    initialList[0]?.code || initialList[0]?.name || ""
  );
  const [qty, setQty] = useState<number>(1);
  const [assignee, setAssignee] = useState<string>("");
  const [location, setLocation] = useState<string>("Phòng Kỹ thuật A2");
  const [note, setNote] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [logs, setLogs] = useState<HandoverLogItem[]>([
    {
      id: "init-1",
      time: "Hôm nay, 09:15",
      action: "Cấp phát",
      code: "TS-2026-001",
      name: "MacBook Pro 14 M3 Pro",
      qty: 1,
      assignee: "Nguyễn Vũ Duy",
      location: "Phòng Kỹ thuật A2",
      note: "Bàn giao thiết bị làm việc chính",
    },
  ]);

  useEffect(() => {
    if (Array.isArray(assets) && assets.length > 0) {
      setAssetList(assets);
    }
  }, [assets]);

  const registeredStaff = useMemo(() => {
    const names = new Set<string>(DEFAULT_STAFF);
    if (typeof window !== "undefined") {
      try {
        for (const key of Object.keys(window.localStorage)) {
          if (
            key.toLowerCase().includes("user") ||
            key.toLowerCase().includes("account") ||
            key.toLowerCase().includes("staff") ||
            key.toLowerCase().includes("perm")
          ) {
            const parsed = JSON.parse(window.localStorage.getItem(key) || "null");
            if (Array.isArray(parsed)) {
              for (const u of parsed) {
                if (u && typeof u === "object") {
                  if (u.fullName) names.add(String(u.fullName));
                  if (u.name) names.add(String(u.name));
                  if (u.username) names.add(String(u.username));
                }
              }
            }
          }
        }
      } catch {
        // Bỏ qua lỗi đọc localStorage
      }
    }
    for (const a of assetList) {
      if (a.assignee && a.assignee !== "Chưa bàn giao") {
        names.add(a.assignee);
      }
    }
    return Array.from(names);
  }, [assetList]);

  const departmentList = useMemo(() => {
    const depts = new Set<string>(DEFAULT_DEPARTMENTS);
    for (const a of assetList) {
      if (a.location) depts.add(a.location);
    }
    return Array.from(depts);
  }, [assetList]);

  const currentAsset = useMemo(() => {
    return assetList.find((a) => (a.code || a.name) === selectedCode) || assetList[0];
  }, [assetList, selectedCode]);

  const activeCode = currentAsset?.code || currentAsset?.name || "";

  const pushLog = (
    action: "Cấp phát" | "Thu hồi" | "Chuyển giao",
    target: HandoverAsset,
    targetQty: number,
    targetAssignee: string,
    targetLocation: string,
    targetNote: string
  ) => {
    const now = new Date();
    const timeStr = `${now.toLocaleDateString("vi-VN")} ${now.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
    setLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: timeStr,
        action,
        code: target.code || "TS",
        name: target.name || "Tài sản",
        qty: Math.max(1, targetQty || 1),
        assignee: targetAssignee || "Kho tổng",
        location: targetLocation || "Kho B1",
        note: targetNote || (action === "Thu hồi" ? "Thu hồi nhập kho" : "Cập nhật bàn giao"),
      },
      ...prev,
    ]);
  };

  const applyAssetUpdate = (
    target: HandoverAsset,
    mode: "assign" | "return" | "transfer",
    finalAssignee: string,
    finalLocation: string
  ) => {
    const targetKey = target.code || target.name;
    setAssetList((prev) =>
      prev.map((item) => {
        const k = item.code || item.name;
        if (k !== targetKey) return item;
        return {
          ...item,
          assignee: finalAssignee,
          location: finalLocation,
          status: mode === "return" ? "Trong kho" : "Đang sử dụng",
        };
      })
    );
  };

  const handleAction = (mode: "assign" | "return" | "transfer") => {
    if (!currentAsset) return;
    const finalAssignee =
      mode === "return"
        ? "Chưa bàn giao"
        : assignee.trim() ||
          (currentAsset.assignee && currentAsset.assignee !== "Chưa bàn giao"
            ? currentAsset.assignee
            : registeredStaff[0] || "Nguyễn Vũ Duy");
    const finalLocation =
      mode === "return"
        ? "Kho B1"
        : location.trim() || currentAsset.location || "Phòng Kỹ thuật A2";
    const actionLabel = mode === "assign" ? "Cấp phát" : mode === "return" ? "Thu hồi" : "Chuyển giao";

    applyAssetUpdate(currentAsset, mode, finalAssignee, finalLocation);

    if (onHandover) {
      onHandover({
        mode,
        asset: currentAsset,
        qty: Math.max(1, Number(qty) || 1),
        assignee: finalAssignee,
        location: finalLocation,
        note: note.trim(),
      });
    }

    pushLog(actionLabel, currentAsset, Number(qty) || 1, finalAssignee, finalLocation, note.trim());
    setStatusMessage(`${actionLabel} thành công "${currentAsset.name}" • Người giữ: ${finalAssignee} • Vị trí: ${finalLocation}`);
    setNote("");
  };

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assetList;
    return assetList.filter(
      (a) =>
        (a.code || "").toLowerCase().includes(q) ||
        (a.name || "").toLowerCase().includes(q) ||
        (a.assignee || "").toLowerCase().includes(q) ||
        (a.location || "").toLowerCase().includes(q)
    );
  }, [assetList, search]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", width: "100%" }}>
      <datalist id="duy-registered-staff-list">
        {registeredStaff.map((staff) => (
          <option key={staff} value={staff} />
        ))}
      </datalist>

      <datalist id="duy-departments-list">
        {departmentList.map((dept) => (
          <option key={dept} value={dept} />
        ))}
      </datalist>

      {/* Form cấp phát / thu hồi / chuyển giao */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: "14px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.2)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "1.12rem", fontWeight: 700, color: "#f8fafc" }}>
              Phiếu cấp phát, thu hồi & chuyển giao tài sản
            </h3>
            <p style={{ margin: "3px 0 0", color: "#94a3b8", fontSize: "0.9rem" }}>
              Gợi ý tất cả nhân viên đã đăng ký, chọn nhiều phòng ban/vị trí và cập nhật trực tiếp trạng thái bàn giao
            </p>
          </div>
          {currentAsset && (
            <span
              style={{
                padding: "5px 11px",
                borderRadius: "999px",
                background: "rgba(59, 130, 246, 0.16)",
                color: "#93c5fd",
                fontSize: "0.86rem",
                fontWeight: 600,
              }}
            >
              Đang giữ: {currentAsset.assignee || "Chưa bàn giao"} • {currentAsset.location || "Kho B1"}
            </span>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label style={{ fontSize: "0.88rem", color: "#cbd5e1" }}>Thiết bị / Tài sản</label>
            <select value={activeCode} onChange={(e) => setSelectedCode(e.target.value)}>
              {assetList.map((a, idx) => {
                const val = a.code || a.name || String(idx);
                return (
                  <option key={`${val}-${idx}`} value={val}>
                    {a.code ? `${a.code} — ` : ""}
                    {a.name} (SL: {a.quantity ?? 1} • {a.status || "Đang sử dụng"})
                  </option>
                );
              })}
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label style={{ fontSize: "0.88rem", color: "#cbd5e1" }}>Người nhận / Phụ trách</label>
            <input
              type="text"
              list="duy-registered-staff-list"
              placeholder="Chọn hoặc gõ tên nhân viên..."
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "2px" }}>
              {registeredStaff.map((person) => (
                <button
                  key={person}
                  type="button"
                  onClick={() => setAssignee(person)}
                  style={{
                    minHeight: "26px",
                    padding: "2px 8px",
                    fontSize: "0.76rem",
                    borderRadius: "7px",
                    background: assignee === person ? "rgba(59, 130, 246, 0.28)" : "rgba(30, 41, 59, 0.85)",
                    color: assignee === person ? "#bfdbfe" : "#cbd5e1",
                    border: "1px solid rgba(148, 163, 184, 0.22)",
                  }}
                >
                  {person}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label style={{ fontSize: "0.88rem", color: "#cbd5e1" }}>Vị trí / Phòng ban</label>
            <input
              type="text"
              list="duy-departments-list"
              placeholder="Chọn hoặc gõ phòng ban / vị trí..."
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "2px" }}>
              {departmentList.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setLocation(dept)}
                  style={{
                    minHeight: "26px",
                    padding: "2px 8px",
                    fontSize: "0.76rem",
                    borderRadius: "7px",
                    background: location === dept ? "rgba(16, 185, 129, 0.24)" : "rgba(30, 41, 59, 0.85)",
                    color: location === dept ? "#a7f3d0" : "#cbd5e1",
                    border: "1px solid rgba(148, 163, 184, 0.22)",
                  }}
                >
                  {dept}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label style={{ fontSize: "0.88rem", color: "#cbd5e1" }}>Số lượng</label>
            <input
              type="number"
              min={1}
              max={Math.max(1, currentAsset?.quantity ?? 99)}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
          <label style={{ fontSize: "0.88rem", color: "#cbd5e1" }}>Ghi chú bàn giao (tùy chọn)</label>
          <input
            type="text"
            placeholder="VD: Bàn giao kèm sạc, kiểm tra ngoại quan tốt..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => handleAction("assign")}
            style={{ background: "#2563eb", color: "#fff", border: "none", fontWeight: 600, cursor: "pointer" }}
          >
            Cấp phát tài sản
          </button>
          <button
            type="button"
            onClick={() => handleAction("transfer")}
            style={{ background: "#0d9488", color: "#fff", border: "none", fontWeight: 600, cursor: "pointer" }}
          >
            Chuyển giao người giữ
          </button>
          <button
            type="button"
            onClick={() => handleAction("return")}
            style={{ background: "#d97706", color: "#fff", border: "none", fontWeight: 600, cursor: "pointer" }}
          >
            Thu hồi về kho
          </button>
          {statusMessage && (
            <span style={{ color: "#34d399", fontSize: "0.88rem", fontWeight: 500 }}>{statusMessage}</span>
          )}
        </div>
      </div>

      {/* Khu vực 2 cột khi màn hình đủ rộng, tự xếp dọc khi 1/2 màn hình */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "18px",
        }}
      >
        {/* Bảng trạng thái bàn giao hiện tại */}
        <div
          style={{
            padding: "18px 20px",
            borderRadius: "14px",
            background: "rgba(15, 23, 42, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.2)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
            <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#f8fafc" }}>
              Trạng thái bàn giao thiết bị
            </h3>
            <input
              type="text"
              placeholder="Tìm mã, tên, người giữ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ maxWidth: "240px" }}
            />
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.2)", textAlign: "left" }}>
                  <th style={{ padding: "8px", color: "#94a3b8" }}>Thiết bị</th>
                  <th style={{ padding: "8px", color: "#94a3b8" }}>Người giữ / Vị trí</th>
                  <th style={{ padding: "8px", color: "#94a3b8" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssets.map((item, idx) => (
                  <tr key={`${item.code}-${idx}`} style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.12)" }}>
                    <td style={{ padding: "10px 8px" }}>
                      <div style={{ fontWeight: 600, color: "#f8fafc" }}>{item.name}</div>
                      <div style={{ fontSize: "0.84rem", color: "#94a3b8" }}>
                        {item.code || "TS"} • SL: {item.quantity ?? 1}
                      </div>
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      <div style={{ color: "#e2e8f0", fontSize: "0.92rem" }}>{item.assignee || "Chưa bàn giao"}</div>
                      <div style={{ color: "#94a3b8", fontSize: "0.84rem" }}>{item.location || "Kho B1"}</div>
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCode(item.code || item.name || "");
                            setAssignee(item.assignee && item.assignee !== "Chưa bàn giao" ? item.assignee : "");
                            setLocation(item.location || "Phòng Kỹ thuật A2");
                          }}
                          style={{ background: "rgba(59, 130, 246, 0.2)", color: "#93c5fd", border: "1px solid rgba(59, 130, 246, 0.4)" }}
                        >
                          Chọn
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            applyAssetUpdate(item, "return", "Chưa bàn giao", "Kho B1");
                            pushLog("Thu hồi", item, 1, "Chưa bàn giao", "Kho B1", "Thu hồi nhanh từ danh sách");
                          }}
                          style={{ background: "rgba(217, 119, 6, 0.2)", color: "#fcd34d", border: "1px solid rgba(217, 119, 6, 0.4)" }}
                        >
                          Thu hồi
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lịch sử cấp phát & thu hồi */}
        <div
          style={{
            padding: "18px 20px",
            borderRadius: "14px",
            background: "rgba(15, 23, 42, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.2)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#f8fafc" }}>
            Lịch sử cấp phát & thu hồi gần đây
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {logs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                style={{
                  padding: "11px 14px",
                  borderRadius: "10px",
                  background: "rgba(30, 41, 59, 0.6)",
                  border: "1px solid rgba(148, 163, 184, 0.14)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: "0.9rem",
                      color:
                        log.action === "Cấp phát"
                          ? "#60a5fa"
                          : log.action === "Chuyển giao"
                          ? "#2dd4bf"
                          : "#fbbf24",
                    }}
                  >
                    {log.action} • {log.code} — {log.name} (SL: {log.qty})
                  </span>
                  <span style={{ fontSize: "0.82rem", color: "#94a3b8" }}>{log.time}</span>
                </div>
                <div style={{ fontSize: "0.9rem", color: "#e2e8f0" }}>
                  Người giữ: <strong>{log.assignee}</strong> • Vị trí: {log.location}
                </div>
                {log.note && <div style={{ fontSize: "0.85rem", color: "#94a3b8" }}>{log.note}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
