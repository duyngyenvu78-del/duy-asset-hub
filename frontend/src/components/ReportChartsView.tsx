import React, { useMemo, useState } from "react";

export interface AssetRecord {
  id?: string | number;
  code?: string;
  name?: string;
  category?: string;
  status?: string;
  quantity?: number;
  price?: number;
  unitPrice?: number;
  purchaseYear?: number;
  depreciationYears?: number;
  location?: string;
  assignee?: string;
}

interface ReportChartsViewProps {
  assets?: AssetRecord[];
  onExportCsv?: () => void;
}

interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  title: string;
  lines: string[];
}

const formatVnd = (amount: number): string =>
  new Intl.NumberFormat("vi-VN").format(Math.round(amount || 0)) + " ₫";

const PIE_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#a855f7", "#06b6d4"];

function polarToCartesian(cx: number, cy: number, r: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(angleInRadians),
    y: cy + r * Math.sin(angleInRadians),
  };
}

function describeDonutSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const clampedEnd = endAngle - startAngle >= 360 ? startAngle + 359.999 : endAngle;
  const largeArcFlag = clampedEnd - startAngle <= 180 ? "0" : "1";

  const outerStart = polarToCartesian(cx, cy, outerR, clampedEnd);
  const outerEnd = polarToCartesian(cx, cy, outerR, startAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, clampedEnd);
  const innerEnd = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    "M", outerStart.x, outerStart.y,
    "A", outerR, outerR, 0, largeArcFlag, 0, outerEnd.x, outerEnd.y,
    "L", innerEnd.x, innerEnd.y,
    "A", innerR, innerR, 0, largeArcFlag, 1, innerStart.x, innerStart.y,
    "Z",
  ].join(" ");
}

export const ReportChartsView: React.FC<ReportChartsViewProps> = ({ assets = [], onExportCsv }) => {
  const [tooltip, setTooltip] = useState<TooltipState>({
    visible: false,
    x: 0,
    y: 0,
    title: "",
    lines: [],
  });

  const rows = useMemo(() => {
    let rawList: AssetRecord[] = Array.isArray(assets) ? assets : [];

    if (rawList.length === 0 && typeof window !== "undefined") {
      try {
        for (const key of Object.keys(window.localStorage)) {
          if (key.toLowerCase().includes("asset") || key.toLowerCase().includes("product")) {
            const parsed = JSON.parse(window.localStorage.getItem(key) || "null");
            if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === "object") {
              rawList = parsed;
              break;
            }
          }
        }
      } catch {
        // Bỏ qua lỗi đọc localStorage
      }
    }

    const currentYear = new Date().getFullYear();
    return rawList.map((item, idx) => {
      const qty = Math.max(0, Number(item.quantity ?? 1) || 0);
      const unitPrice = Math.max(0, Number(item.price ?? item.unitPrice ?? 0) || 0);
      const totalValue = qty * unitPrice;
      const pYear = Number(item.purchaseYear ?? currentYear) || currentYear;
      const depYears = Math.max(1, Number(item.depreciationYears ?? 3) || 3);
      const elapsed = Math.max(0, Math.min(depYears, currentYear - pYear));
      const depreciatedValue = (totalValue * elapsed) / depYears;
      const remainingValue = Math.max(0, totalValue - depreciatedValue);

      return {
        id: item.id ?? item.code ?? idx,
        code: item.code || `TS-${idx + 1}`,
        name: item.name || item.code || `Tài sản ${idx + 1}`,
        category: item.category || "Chưa phân loại",
        status: item.status || "Đang sử dụng",
        qty,
        unitPrice,
        totalValue,
        depreciatedValue,
        remainingValue,
      };
    });
  }, [assets]);

  const totals = useMemo(() => {
    const qty = rows.reduce((s, r) => s + r.qty, 0);
    const original = rows.reduce((s, r) => s + r.totalValue, 0);
    const depreciated = rows.reduce((s, r) => s + r.depreciatedValue, 0);
    const remaining = rows.reduce((s, r) => s + r.remainingValue, 0);
    return { qty, original, depreciated, remaining };
  }, [rows]);

  const statusSlices = useMemo(() => {
    const map = new Map<string, { status: string; qty: number; value: number }>();
    for (const r of rows) {
      const cur = map.get(r.status) || { status: r.status, qty: 0, value: 0 };
      cur.qty += r.qty;
      cur.value += r.totalValue;
      map.set(r.status, cur);
    }
    const list = Array.from(map.values()).sort((a, b) => b.qty - a.qty);
    const sumQty = Math.max(1, list.reduce((s, x) => s + x.qty, 0));

    let angleCursor = 0;
    return list.map((item, idx) => {
      const pct = (item.qty / sumQty) * 100;
      const sweep = (item.qty / sumQty) * 360;
      const startAngle = angleCursor;
      const endAngle = angleCursor + sweep;
      angleCursor = endAngle;
      return {
        ...item,
        pct,
        startAngle,
        endAngle,
        color: PIE_COLORS[idx % PIE_COLORS.length],
      };
    });
  }, [rows]);

  const categoryBars = useMemo(() => {
    const map = new Map<string, { category: string; original: number; remaining: number; qty: number }>();
    for (const r of rows) {
      const cur = map.get(r.category) || { category: r.category, original: 0, remaining: 0, qty: 0 };
      cur.original += r.totalValue;
      cur.remaining += r.remainingValue;
      cur.qty += r.qty;
      map.set(r.category, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.original - a.original);
  }, [rows]);

  const maxCategoryValue = Math.max(1, ...categoryBars.map((c) => c.original));

  const handleMouseMove = (e: React.MouseEvent, title: string, lines: string[]) => {
    setTooltip({
      visible: true,
      x: e.clientX + 14,
      y: e.clientY + 14,
      title,
      lines,
    });
  };

  const handleMouseLeave = () => {
    setTooltip((prev) => ({ ...prev, visible: false }));
  };

  const handleExportCsvClick = () => {
    if (onExportCsv) {
      onExportCsv();
      return;
    }
    const headers = ["Ma", "Ten tai san", "Danh muc", "Trang thai", "So luong", "Nguyen gia", "Gia tri con lai"];
    const csvRows = rows.map((r) => [
      r.code,
      `"${String(r.name).replace(/"/g, '""')}"`,
      `"${String(r.category).replace(/"/g, '""')}"`,
      `"${String(r.status).replace(/"/g, '""')}"`,
      r.qty,
      Math.round(r.totalValue),
      Math.round(r.remainingValue),
    ]);
    const content = "\uFEFF" + [headers.join(","), ...csvRows.map((x) => x.join(","))].join("\n");
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bao-cao-tai-san-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "22px", width: "100%", minHeight: "76vh", position: "relative" }}>
      {tooltip.visible && (
        <div
          style={{
            position: "fixed",
            left: Math.min(tooltip.x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 280),
            top: Math.min(tooltip.y, (typeof window !== "undefined" ? window.innerHeight : 800) - 130),
            zIndex: 9999,
            pointerEvents: "none",
            background: "rgba(9, 13, 24, 0.97)",
            border: "1px solid rgba(96, 165, 250, 0.5)",
            borderRadius: "10px",
            padding: "11px 15px",
            boxShadow: "0 14px 32px rgba(0, 0, 0, 0.6)",
            minWidth: "200px",
          }}
        >
          <div style={{ fontWeight: 700, color: "#f8fafc", fontSize: "0.98rem", marginBottom: "5px" }}>
            {tooltip.title}
          </div>
          {tooltip.lines.map((line, i) => (
            <div key={i} style={{ color: "#cbd5e1", fontSize: "0.9rem", lineHeight: 1.5 }}>
              {line}
            </div>
          ))}
        </div>
      )}

      {/* Header báo cáo */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "14px",
          padding: "20px 24px",
          borderRadius: "16px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.2)",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 700, color: "#f8fafc" }}>
            Báo cáo & Biểu đồ trực quan
          </h2>
          <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: "0.96rem" }}>
            Rê chuột trực tiếp lên biểu đồ tròn hoặc biểu đồ cột để xem chi tiết số lượng, tỷ lệ và giá trị
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsvClick}
          style={{
            background: "#2563eb",
            color: "#ffffff",
            border: "none",
            borderRadius: "10px",
            padding: "11px 20px",
            fontWeight: 600,
            fontSize: "0.96rem",
            cursor: "pointer",
          }}
        >
          Xuất CSV
        </button>
      </div>

      {/* 4 thẻ KPI lớn rõ ràng */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
          gap: "18px",
        }}
      >
        <div
          onMouseMove={(e) =>
            handleMouseMove(e, "Tổng số lượng thiết bị", [
              `Số lượng: ${totals.qty} thiết bị`,
              `Số dòng tài sản: ${rows.length} mục`,
            ])
          }
          onMouseLeave={handleMouseLeave}
          style={{ padding: "20px 22px", borderRadius: "16px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.2)", cursor: "pointer" }}
        >
          <div style={{ color: "#94a3b8", fontSize: "0.94rem" }}>Tổng số lượng</div>
          <div style={{ color: "#f8fafc", fontSize: "1.5rem", fontWeight: 700, marginTop: "8px" }}>{totals.qty} thiết bị</div>
        </div>

        <div
          onMouseMove={(e) =>
            handleMouseMove(e, "Tổng nguyên giá", [`Nguyên giá: ${formatVnd(totals.original)}`])
          }
          onMouseLeave={handleMouseLeave}
          style={{ padding: "20px 22px", borderRadius: "16px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.2)", cursor: "pointer" }}
        >
          <div style={{ color: "#94a3b8", fontSize: "0.94rem" }}>Tổng nguyên giá</div>
          <div style={{ color: "#38bdf8", fontSize: "1.5rem", fontWeight: 700, marginTop: "8px" }}>{formatVnd(totals.original)}</div>
        </div>

        <div
          onMouseMove={(e) =>
            handleMouseMove(e, "Giá trị đã khấu hao", [
              `Đã khấu hao: ${formatVnd(totals.depreciated)}`,
              `Tỷ lệ: ${totals.original > 0 ? ((totals.depreciated / totals.original) * 100).toFixed(1) : "0.0"}%`,
            ])
          }
          onMouseLeave={handleMouseLeave}
          style={{ padding: "20px 22px", borderRadius: "16px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.2)", cursor: "pointer" }}
        >
          <div style={{ color: "#94a3b8", fontSize: "0.94rem" }}>Giá trị đã khấu hao</div>
          <div style={{ color: "#fbbf24", fontSize: "1.5rem", fontWeight: 700, marginTop: "8px" }}>{formatVnd(totals.depreciated)}</div>
        </div>

        <div
          onMouseMove={(e) =>
            handleMouseMove(e, "Giá trị còn lại", [
              `Còn lại: ${formatVnd(totals.remaining)}`,
              `Tỷ lệ: ${totals.original > 0 ? ((totals.remaining / totals.original) * 100).toFixed(1) : "0.0"}%`,
            ])
          }
          onMouseLeave={handleMouseLeave}
          style={{ padding: "20px 22px", borderRadius: "16px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.2)", cursor: "pointer" }}
        >
          <div style={{ color: "#94a3b8", fontSize: "0.94rem" }}>Giá trị còn lại</div>
          <div style={{ color: "#34d399", fontSize: "1.5rem", fontWeight: 700, marginTop: "8px" }}>{formatVnd(totals.remaining)}</div>
        </div>
      </div>

      {/* Khu vực 2 biểu đồ lớn */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
          gap: "22px",
        }}
      >
        {/* Biểu đồ tròn lớn */}
        <div
          style={{
            padding: "26px",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.2)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            minHeight: "390px",
            gap: "18px",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: "1.18rem", color: "#f8fafc" }}>
              Biểu đồ tròn phân bổ trạng thái
            </h3>
            <p style={{ margin: "5px 0 0", color: "#94a3b8", fontSize: "0.92rem" }}>
              Rê chuột vào từng lát tròn để xem số lượng, phần trăm & giá trị
            </p>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-around",
              gap: "28px",
              flex: 1,
            }}
          >
            <svg width="270" height="270" viewBox="0 0 270 270" style={{ overflow: "visible", flexShrink: 0 }}>
              {statusSlices.length === 0 ? (
                <circle cx="135" cy="135" r="98" fill="none" stroke="#334155" strokeWidth="36" />
              ) : (
                statusSlices.map((slice) => (
                  <path
                    key={slice.status}
                    d={describeDonutSlice(135, 135, 112, 62, slice.startAngle, slice.endAngle)}
                    fill={slice.color}
                    stroke="#0f172a"
                    strokeWidth="2.5"
                    style={{ cursor: "pointer" }}
                    onMouseMove={(e) =>
                      handleMouseMove(e, slice.status, [
                        `Số lượng: ${slice.qty} thiết bị (${slice.pct.toFixed(1)}%)`,
                        `Tổng giá trị: ${formatVnd(slice.value)}`,
                      ])
                    }
                    onMouseLeave={handleMouseLeave}
                  />
                ))
              )}
              <text x="135" y="128" textAnchor="middle" fill="#94a3b8" fontSize="14">
                Tổng thiết bị
              </text>
              <text x="135" y="156" textAnchor="middle" fill="#f8fafc" fontSize="24" fontWeight="700">
                {totals.qty}
              </text>
            </svg>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: "200px", flex: 1, maxWidth: "280px" }}>
              {statusSlices.map((slice) => (
                <div
                  key={slice.status}
                  onMouseMove={(e) =>
                    handleMouseMove(e, slice.status, [
                      `Số lượng: ${slice.qty} thiết bị (${slice.pct.toFixed(1)}%)`,
                      `Tổng giá trị: ${formatVnd(slice.value)}`,
                    ])
                  }
                  onMouseLeave={handleMouseLeave}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    background: "rgba(30, 41, 59, 0.65)",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "10px", color: "#e2e8f0", fontSize: "0.98rem", fontWeight: 500 }}>
                    <span
                      style={{
                        width: "13px",
                        height: "13px",
                        borderRadius: "50%",
                        background: slice.color,
                        display: "inline-block",
                        flexShrink: 0,
                      }}
                    />
                    {slice.status}
                  </span>
                  <span style={{ color: "#f8fafc", fontWeight: 700, fontSize: "0.96rem" }}>
                    {slice.qty} ({slice.pct.toFixed(0)}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Biểu đồ cột giá trị theo danh mục lớn */}
        <div
          style={{
            padding: "26px",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.2)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            minHeight: "390px",
            gap: "18px",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: "1.18rem", color: "#f8fafc" }}>
              Biểu đồ giá trị theo danh mục
            </h3>
            <p style={{ margin: "5px 0 0", color: "#94a3b8", fontSize: "0.92rem" }}>
              Rê chuột vào từng thanh để xem nguyên giá & giá trị còn lại
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px", flex: 1, justifyContent: "center" }}>
            {categoryBars.map((cat) => {
              const pct = Math.max(8, Math.round((cat.original / maxCategoryValue) * 100));
              return (
                <div
                  key={cat.category}
                  onMouseMove={(e) =>
                    handleMouseMove(e, cat.category, [
                      `Số lượng: ${cat.qty} thiết bị`,
                      `Nguyên giá: ${formatVnd(cat.original)}`,
                      `Giá trị còn lại: ${formatVnd(cat.remaining)}`,
                    ])
                  }
                  onMouseLeave={handleMouseLeave}
                  style={{ display: "flex", flexDirection: "column", gap: "8px", cursor: "pointer" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.98rem" }}>
                    <span style={{ color: "#e2e8f0", fontWeight: 600 }}>
                      {cat.category} <span style={{ color: "#94a3b8", fontWeight: 400 }}>({cat.qty} sp)</span>
                    </span>
                    <span style={{ color: "#38bdf8", fontWeight: 700 }}>{formatVnd(cat.original)}</span>
                  </div>
                  <div style={{ width: "100%", height: "16px", background: "rgba(30, 41, 59, 0.95)", borderRadius: "999px", overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${pct}%`,
                        height: "100%",
                        background: "linear-gradient(90deg, #2563eb, #38bdf8)",
                        borderRadius: "999px",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Khối lấp đầy phía dưới: Biểu đồ xếp hạng giá trị từng tài sản + Bảng tổng hợp danh mục */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
          gap: "22px",
        }}
      >
        <div
          style={{
            padding: "24px",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.2)",
          }}
        >
          <h3 style={{ margin: "0 0 16px", fontSize: "1.15rem", color: "#f8fafc" }}>
            Biểu đồ xếp hạng giá trị từng tài sản
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            {[...rows]
              .sort((a, b) => b.totalValue - a.totalValue)
              .slice(0, 6)
              .map((item, idx) => {
                const topVal = Math.max(1, ...rows.map((x) => x.totalValue));
                const barPct = Math.max(8, Math.round((item.totalValue / topVal) * 100));
                return (
                  <div
                    key={`${item.code}-${idx}`}
                    onMouseMove={(e) =>
                      handleMouseMove(e, item.name, [
                        `Mã: ${item.code}`,
                        `Số lượng: ${item.qty} • Danh mục: ${item.category}`,
                        `Nguyên giá: ${formatVnd(item.totalValue)}`,
                        `Còn lại: ${formatVnd(item.remainingValue)}`,
                      ])
                    }
                    onMouseLeave={handleMouseLeave}
                    style={{ display: "flex", flexDirection: "column", gap: "6px", cursor: "pointer" }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "0.96rem" }}>
                      <span style={{ color: "#e2e8f0", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {idx + 1}. {item.name}
                      </span>
                      <span style={{ color: "#38bdf8", fontWeight: 700, flexShrink: 0 }}>{formatVnd(item.totalValue)}</span>
                    </div>
                    <div style={{ width: "100%", height: "13px", background: "rgba(30, 41, 59, 0.95)", borderRadius: "999px", overflow: "hidden" }}>
                      <div
                        style={{
                          width: `${barPct}%`,
                          height: "100%",
                          background: "linear-gradient(90deg, #6366f1, #38bdf8)",
                          borderRadius: "999px",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        <div
          style={{
            padding: "24px",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.2)",
          }}
        >
          <h3 style={{ margin: "0 0 16px", fontSize: "1.15rem", color: "#f8fafc" }}>
            Bảng tổng hợp giá trị theo danh mục
          </h3>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.2)", textAlign: "left" }}>
                  <th style={{ padding: "10px 8px", color: "#94a3b8" }}>Danh mục</th>
                  <th style={{ padding: "10px 8px", color: "#94a3b8" }}>SL</th>
                  <th style={{ padding: "10px 8px", color: "#94a3b8" }}>Nguyên giá</th>
                  <th style={{ padding: "10px 8px", color: "#94a3b8" }}>Còn lại</th>
                </tr>
              </thead>
              <tbody>
                {categoryBars.map((cat) => (
                  <tr
                    key={cat.category}
                    onMouseMove={(e) =>
                      handleMouseMove(e, cat.category, [
                        `Số lượng: ${cat.qty} thiết bị`,
                        `Nguyên giá: ${formatVnd(cat.original)}`,
                        `Giá trị còn lại: ${formatVnd(cat.remaining)}`,
                      ])
                    }
                    onMouseLeave={handleMouseLeave}
                    style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.12)", cursor: "pointer" }}
                  >
                    <td style={{ padding: "12px 8px", color: "#f8fafc", fontWeight: 600 }}>{cat.category}</td>
                    <td style={{ padding: "12px 8px", color: "#cbd5e1" }}>{cat.qty}</td>
                    <td style={{ padding: "12px 8px", color: "#38bdf8", fontWeight: 600 }}>{formatVnd(cat.original)}</td>
                    <td style={{ padding: "12px 8px", color: "#34d399", fontWeight: 600 }}>{formatVnd(cat.remaining)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
