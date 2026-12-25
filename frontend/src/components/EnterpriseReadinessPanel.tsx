import React, { useState, useMemo } from "react";

interface StaffUnitRecord {
  code: string;
  name: string;
  unit: string;
  role: string;
}

interface AssetExtensionRecord {
  assetCode: string;
  groupType: "FAM" | "ITAM" | "EAM";
  categorySpec: string;
  specsText: string;
  invoiceRef: string;
  warrantyUntil: string;
  docName: string;
  staffCode: string;
  unitName: string;
  auditStatus: "Chưa kiểm kê" | "Khớp thực tế" | "Lệch / Cần xử lý";
}

const SAMPLE_STAFF: StaffUnitRecord[] = [
  { code: "NV001", name: "Nguyễn Văn An", unit: "Phòng Đào tạo", role: "Chuyên viên" },
  { code: "NV002", name: "Trần Thị Bích", unit: "Phòng Truyền thông", role: "Tổ trưởng" },
  { code: "NV003", name: "Lê Minh Cường", unit: "Kho Thiết bị Tổng hợp", role: "Thủ kho" },
  { code: "NV004", name: "Phạm Thu Dung", unit: "Phòng Công nghệ thông tin", role: "Kỹ thuật viên IT" },
  { code: "NV005", name: "Hoàng Quốc Đạt", unit: "Phòng Hành chính - Tài vụ", role: "Kế toán tài sản" }
];

const CATEGORY_SPEC_PRESETS: Record<string, { group: "FAM" | "ITAM" | "EAM"; hint: string }> = {
  "Màn hình / Thiết bị IT": { group: "ITAM", hint: "Kích thước (inch), độ phân giải, panel, cổng kết nối..." },
  "Bàn / Ghế văn phòng": { group: "FAM", hint: "Kích thước DxRxC (cm), chất liệu mặt/khung, tải trọng..." },
  "Tủ / Thùng chứa lưu trữ": { group: "FAM", hint: "Số ngăn/cánh, kích thước (cm), chất liệu, khóa bảo mật..." },
  "Máy móc / Thiết bị kỹ thuật": { group: "EAM", hint: "Công suất, chu kỳ bảo trì định kỳ, vật tư thay thế..." }
};

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export const EnterpriseReadinessPanel: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const [expanded, setExpanded] = useState(false);
  const [staffQuery, setStaffQuery] = useState("");
  const [selectedStaff, setSelectedStaff] = useState<StaffUnitRecord>(SAMPLE_STAFF[0]);

  const [assetCode, setAssetCode] = useState("TS-DT-001");
  const [categorySpec, setCategorySpec] = useState("Màn hình / Thiết bị IT");
  const [specsText, setSpecsText] = useState("27 inch, 2K 144Hz, IPS, HDMI/DP");
  const [invoiceRef, setInvoiceRef] = useState("HD-2026-0842");
  const [warrantyUntil, setWarrantyUntil] = useState("2028-12-31");
  const [docName, setDocName] = useState("hoa-don-bh-TS-DT-001.pdf");

  const [records, setRecords] = useState<AssetExtensionRecord[]>([
    {
      assetCode: "TS-DT-001",
      groupType: "ITAM",
      categorySpec: "Màn hình / Thiết bị IT",
      specsText: "27 inch, 2K 144Hz, IPS, HDMI/DP",
      invoiceRef: "HD-2026-0842",
      warrantyUntil: "2028-12-31",
      docName: "hoa-don-bh-TS-DT-001.pdf",
      staffCode: "NV001",
      unitName: "Phòng Đào tạo",
      auditStatus: "Chưa kiểm kê"
    },
    {
      assetCode: "TS-TT-014",
      groupType: "FAM",
      categorySpec: "Tủ / Thùng chứa lưu trữ",
      specsText: "180x90x45 cm, thép sơn tĩnh điện, 2 cánh kính",
      invoiceRef: "HD-2026-0910",
      warrantyUntil: "2027-06-30",
      docName: "phieu-giao-nhap-TS-TT-014.pdf",
      staffCode: "NV002",
      unitName: "Phòng Truyền thông",
      auditStatus: "Chưa kiểm kê"
    }
  ]);
  const [statusMsg, setStatusMsg] = useState("");

  const matchedStaff = useMemo(() => {
    const q = staffQuery.trim().toLowerCase();
    if (!q) return SAMPLE_STAFF;
    return SAMPLE_STAFF.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.unit.toLowerCase().includes(q)
    );
  }, [staffQuery]);

  const handleSelectCategory = (cat: string) => {
    setCategorySpec(cat);
    const preset = CATEGORY_SPEC_PRESETS[cat];
    if (preset) {
      setSpecsText(preset.hint);
    }
  };

  const handleSaveExtension = (e: React.FormEvent) => {
    e.preventDefault();
    const codeClean = assetCode.trim();
    if (!codeClean) return;

    const preset = CATEGORY_SPEC_PRESETS[categorySpec] || { group: "FAM" as const };
    const nextItem: AssetExtensionRecord = {
      assetCode: codeClean,
      groupType: preset.group,
      categorySpec,
      specsText: specsText.trim(),
      invoiceRef: invoiceRef.trim(),
      warrantyUntil,
      docName: docName.trim(),
      staffCode: selectedStaff.code,
      unitName: selectedStaff.unit,
      auditStatus: "Chưa kiểm kê"
    };

    if (!isAdmin) {
      setStatusMsg("Chỉ ADMIN được lưu hồ sơ.");
      return;
    }
    if (
      records.some((r) => r.assetCode.toLowerCase() === codeClean.toLowerCase()) &&
      !window.confirm(`Ghi đè hồ sơ đã có của ${codeClean}?`)
    )
      return;
    setRecords((prev) => {
      const exists = prev.some((r) => r.assetCode.toLowerCase() === codeClean.toLowerCase());
      return exists
        ? prev.map((r) => (r.assetCode.toLowerCase() === codeClean.toLowerCase() ? nextItem : r))
        : [nextItem, ...prev];
    });
    setStatusMsg("Đã lưu hồ sơ thuộc tính & chứng từ cho " + codeClean + " (" + selectedStaff.unit + ").");
  };

  const handleExportAuditCsv = () => {
    const headers = [
      "MaTaiSan",
      "NhomHeThong",
      "LoaiTaiSan",
      "ThongSoRieng",
      "MaNhanVien",
      "DonViPhuTrach",
      "SoHoaDon",
      "HanBaoHanh",
      "ChungTuDinhKem",
      "TrangThaiKiemKe"
    ];
    const lines = [
      headers.join(","),
      ...records.map((r) =>
        [
          r.assetCode,
          r.groupType,
          r.categorySpec,
          r.specsText,
          r.staffCode,
          r.unitName,
          r.invoiceRef,
          r.warrantyUntil,
          r.docName,
          r.auditStatus
        ]
          .map((cell) => '"' + String(cell ?? "").replace(/"/g, '""') + '"')
          .join(",")
      )
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kiem-ke-tai-san-duy-asset-hub.csv";
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Đã xuất file kiểm kê CSV để mang đi đối chiếu hiện trường.");
  };

  const handleImportAuditCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !isAdmin) return;
    const reader = new FileReader();
    reader.onload = () => {
      input.value = "";
      const raw = String(reader.result || "").replace(/^\uFEFF/, "");
      const rows = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (rows.length <= 1) return;

      const importedMap = new Map<string, Partial<AssetExtensionRecord>>();
      for (let i = 1; i < rows.length; i++) {
        const cols = parseCsvLine(rows[i]);
        if (!cols[0]) continue;
        const code = cols[0];
        importedMap.set(code.toLowerCase(), {
          assetCode: code,
          groupType: cols[1] === "ITAM" || cols[1] === "EAM" ? cols[1] : "FAM",
          categorySpec: cols[2] || "Màn hình / Thiết bị IT",
          specsText: cols[3] || "",
          staffCode: cols[4] || selectedStaff.code,
          unitName: cols[5] || selectedStaff.unit,
          invoiceRef: cols[6] || "",
          warrantyUntil: cols[7] || "",
          docName: cols[8] || "",
          auditStatus:
            cols[9] === "Khớp thực tế" || cols[9] === "Lệch / Cần xử lý"
              ? cols[9]
              : "Khớp thực tế"
        });
      }

      if (!window.confirm(`Nhập ${importedMap.size} hồ sơ từ "${file.name}"? Hồ sơ trùng mã sẽ bị ghi đè.`)) return;
      setRecords((prev) => {
        const updated = prev.map((item) => {
          const hit = importedMap.get(item.assetCode.toLowerCase());
          if (!hit) return item;
          importedMap.delete(item.assetCode.toLowerCase());
          return { ...item, ...hit };
        });
        const extras: AssetExtensionRecord[] = Array.from(importedMap.values()).map((hit) => ({
          assetCode: hit.assetCode || "TS-MOI",
          groupType: hit.groupType || "FAM",
          categorySpec: hit.categorySpec || "Màn hình / Thiết bị IT",
          specsText: hit.specsText || "",
          invoiceRef: hit.invoiceRef || "",
          warrantyUntil: hit.warrantyUntil || "",
          docName: hit.docName || "",
          staffCode: hit.staffCode || selectedStaff.code,
          unitName: hit.unitName || selectedStaff.unit,
          auditStatus: hit.auditStatus || "Khớp thực tế"
        }));
        return [...extras, ...updated];
      });
      setStatusMsg('Đã import kết quả kiểm kê từ "' + file.name + '".');
    };
    reader.readAsText(file, "utf-8");
  };

  return (
    <section
      style={{
        margin: "18px auto 28px",
        maxWidth: "1360px",
        padding: "0 16px"
      }}
    >
      <div
        style={{
          borderRadius: "16px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.24)",
          padding: "14px 18px",
          color: "#f8fafc"
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px"
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.96rem" }}>
              Mở rộng nghiệp vụ doanh nghiệp (FAM / ITAM / EAM • Kiểm kê CSV • Tìm nhân viên &amp; đơn vị • Hóa đơn &amp; bảo hành)
            </div>
            <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "2px" }}>
              Phụ trợ độc lập cho quy mô nhiều đơn vị, nhiều nhân sự và đa dạng loại tài sản
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              type="button"
              onClick={handleExportAuditCsv}
              style={{
                padding: "7px 12px",
                borderRadius: "9px",
                border: "1px solid rgba(56, 189, 248, 0.45)",
                background: "rgba(30, 41, 59, 0.9)",
                color: "#e0f2fe",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Xuất file kiểm kê (.CSV)
            </button>
            <label
              style={{
                padding: "7px 12px",
                borderRadius: "9px",
                border: "1px solid rgba(52, 211, 153, 0.45)",
                background: "rgba(30, 41, 59, 0.9)",
                color: "#d1fae5",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Import kết quả kiểm kê
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleImportAuditCsv}
                style={{ display: "none" }}
              />
            </label>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              style={{
                padding: "7px 13px",
                borderRadius: "9px",
                border: "none",
                background: "linear-gradient(135deg, #2563eb, #0284c7)",
                color: "#ffffff",
                fontSize: "0.78rem",
                fontWeight: 700,
                cursor: "pointer"
              }}
            >
              {expanded ? "Thu gọn" : "Mở bộ công cụ"}
            </button>
          </div>
        </div>

        {statusMsg && (
          <div style={{ marginTop: "10px", fontSize: "0.8rem", color: "#34d399" }}>{statusMsg}</div>
        )}

        {expanded && (
          <div style={{ marginTop: "14px", display: "grid", gap: "14px" }}>
            <div
              style={{
                padding: "12px",
                borderRadius: "12px",
                background: "rgba(30, 41, 59, 0.65)",
                border: "1px solid rgba(148, 163, 184, 0.16)"
              }}
            >
              <div style={{ fontSize: "0.82rem", fontWeight: 700, marginBottom: "8px", color: "#bae6fd" }}>
                1. Tìm theo mã nhân viên hoặc tên nhân viên -&gt; tự động xác định đơn vị
              </div>
              <input
                type="text"
                value={staffQuery}
                onChange={(e) => setStaffQuery(e.target.value)}
                placeholder="Nhập mã NV (VD: NV001) hoặc tên nhân viên (VD: An, Bích, Cường)..."
                style={{
                  width: "100%",
                  padding: "8px 11px",
                  borderRadius: "8px",
                  border: "1px solid rgba(148, 163, 184, 0.3)",
                  background: "rgba(15, 23, 42, 0.85)",
                  color: "#f8fafc",
                  fontSize: "0.82rem",
                  marginBottom: "8px"
                }}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {matchedStaff.map((s) => {
                  const active = selectedStaff.code === s.code;
                  return (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => setSelectedStaff(s)}
                      style={{
                        padding: "6px 10px",
                        borderRadius: "8px",
                        border: active ? "1px solid #38bdf8" : "1px solid rgba(148, 163, 184, 0.25)",
                        background: active ? "rgba(37, 99, 235, 0.35)" : "rgba(15, 23, 42, 0.75)",
                        color: "#f8fafc",
                        fontSize: "0.77rem",
                        cursor: "pointer"
                      }}
                    >
                      <strong>{s.code}</strong> - {s.name} ({s.unit})
                    </button>
                  );
                })}
              </div>
              <div style={{ marginTop: "8px", fontSize: "0.79rem", color: "#93c5fd" }}>
                Đơn vị đang chọn: <strong>{selectedStaff.unit}</strong> • Phụ trách:{" "}
                <strong>{selectedStaff.name}</strong> ({selectedStaff.role})
              </div>
            </div>

            <form
              onSubmit={handleSaveExtension}
              style={{
                padding: "12px",
                borderRadius: "12px",
                background: "rgba(30, 41, 59, 0.65)",
                border: "1px solid rgba(148, 163, 184, 0.16)",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: "10px"
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "0.75rem", color: "#cbd5e1", marginBottom: "4px" }}>
                  Mã tài sản
                </label>
                <input
                  type="text"
                  value={assetCode}
                  onChange={(e) => setAssetCode(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    borderRadius: "8px",
                    border: "1px solid rgba(148, 163, 184, 0.3)",
                    background: "rgba(15, 23, 42, 0.85)",
                    color: "#f8fafc",
                    fontSize: "0.8rem"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.75rem", color: "#cbd5e1", marginBottom: "4px" }}>
                  Loại tài sản (tự chọn nhóm FAM/ITAM/EAM)
                </label>
                <select
                  value={categorySpec}
                  onChange={(e) => handleSelectCategory(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    borderRadius: "8px",
                    border: "1px solid rgba(148, 163, 184, 0.3)",
                    background: "rgba(15, 23, 42, 0.85)",
                    color: "#f8fafc",
                    fontSize: "0.8rem"
                  }}
                >
                  {Object.keys(CATEGORY_SPEC_PRESETS).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat} ({CATEGORY_SPEC_PRESETS[cat].group})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.75rem", color: "#cbd5e1", marginBottom: "4px" }}>
                  Thông số riêng theo loại
                </label>
                <input
                  type="text"
                  value={specsText}
                  onChange={(e) => setSpecsText(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    borderRadius: "8px",
                    border: "1px solid rgba(148, 163, 184, 0.3)",
                    background: "rgba(15, 23, 42, 0.85)",
                    color: "#f8fafc",
                    fontSize: "0.8rem"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.75rem", color: "#cbd5e1", marginBottom: "4px" }}>
                  Số hóa đơn mua hàng
                </label>
                <input
                  type="text"
                  value={invoiceRef}
                  onChange={(e) => setInvoiceRef(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    borderRadius: "8px",
                    border: "1px solid rgba(148, 163, 184, 0.3)",
                    background: "rgba(15, 23, 42, 0.85)",
                    color: "#f8fafc",
                    fontSize: "0.8rem"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.75rem", color: "#cbd5e1", marginBottom: "4px" }}>
                  Hạn bảo hành điện tử
                </label>
                <input
                  type="date"
                  value={warrantyUntil}
                  onChange={(e) => setWarrantyUntil(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    borderRadius: "8px",
                    border: "1px solid rgba(148, 163, 184, 0.3)",
                    background: "rgba(15, 23, 42, 0.85)",
                    color: "#f8fafc",
                    fontSize: "0.8rem"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.75rem", color: "#cbd5e1", marginBottom: "4px" }}>
                  File hóa đơn / phiếu bảo hành
                </label>
                <input
                  type="file"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setDocName(f.name);
                  }}
                  style={{
                    width: "100%",
                    padding: "5px",
                    borderRadius: "8px",
                    border: "1px solid rgba(148, 163, 184, 0.3)",
                    background: "rgba(15, 23, 42, 0.85)",
                    color: "#cbd5e1",
                    fontSize: "0.75rem"
                  }}
                />
                <div style={{ fontSize: "0.72rem", color: "#94a3b8", marginTop: "2px" }}>Tệp: {docName}</div>
              </div>

              <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="submit"
                  style={{
                    padding: "8px 16px",
                    borderRadius: "9px",
                    border: "none",
                    background: "#16a34a",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: "0.8rem",
                    cursor: "pointer"
                  }}
                >
                  Lưu hồ sơ tài sản mở rộng
                </button>
              </div>
            </form>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.25)", color: "#93c5fd", textAlign: "left" }}>
                    <th style={{ padding: "8px" }}>Mã TS</th>
                    <th style={{ padding: "8px" }}>Nhóm</th>
                    <th style={{ padding: "8px" }}>Loại &amp; Thông số riêng</th>
                    <th style={{ padding: "8px" }}>Đơn vị / NV</th>
                    <th style={{ padding: "8px" }}>Hóa đơn &amp; Bảo hành</th>
                    <th style={{ padding: "8px" }}>Kiểm kê</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.assetCode} style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.12)" }}>
                      <td style={{ padding: "8px", fontWeight: 700 }}>{r.assetCode}</td>
                      <td style={{ padding: "8px" }}>{r.groupType}</td>
                      <td style={{ padding: "8px" }}>
                        <div>{r.categorySpec}</div>
                        <div style={{ color: "#94a3b8", fontSize: "0.73rem" }}>{r.specsText}</div>
                      </td>
                      <td style={{ padding: "8px" }}>
                        <div>{r.unitName}</div>
                        <div style={{ color: "#94a3b8", fontSize: "0.73rem" }}>Mã NV: {r.staffCode}</div>
                      </td>
                      <td style={{ padding: "8px" }}>
                        <div>HĐ: {r.invoiceRef || "-"} • BH: {r.warrantyUntil || "-"}</div>
                        <div style={{ color: "#94a3b8", fontSize: "0.73rem" }}>File: {r.docName || "-"}</div>
                      </td>
                      <td style={{ padding: "8px", color: r.auditStatus === "Khớp thực tế" ? "#34d399" : "#fbbf24" }}>
                        {r.auditStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
