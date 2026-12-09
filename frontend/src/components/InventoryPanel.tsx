import React, { useEffect, useMemo, useRef, useState } from "react";

export interface InventoryAsset {
  id?: string | number;
  code?: string;
  name?: string;
  category?: string;
  status?: string;
  quantity?: number;
  location?: string;
  assignee?: string;
}

interface InventoryPanelProps {
  assets?: InventoryAsset[];
  onCheckAsset?: (code: string, checked: boolean, note?: string) => void;
}

export const InventoryPanel: React.FC<InventoryPanelProps> = ({ assets = [], onCheckAsset }) => {
  const baseAssets = useMemo(() => {
    if (Array.isArray(assets) && assets.length > 0) return assets;
    return [
      { code: "TS-2026-001", name: "MacBook Pro 14 M3 Pro", category: "Laptop", status: "Đang sử dụng", quantity: 1, location: "Phòng Kỹ thuật A2", assignee: "Nguyễn Vũ Duy" },
      { code: "TS-2026-002", name: "Dell UltraSharp 27 4K", category: "Màn hình", status: "Đang sử dụng", quantity: 2, location: "Phòng Kỹ thuật A2", assignee: "Nguyễn Vũ Duy" },
      { code: "TS-2026-003", name: "Máy quét mã vạch Zebra DS22", category: "Thiết bị kho", status: "Trong kho", quantity: 2, location: "Kho B1", assignee: "Chưa bàn giao" },
      { code: "TS-2026-004", name: "Máy in tem Xprinter XP-350B", category: "Thiết bị kho", status: "Bảo trì", quantity: 1, location: "Văn phòng chính", assignee: "Lê Minh Khoa" },
    ];
  }, [assets]);

  const [checkedMap, setCheckedMap] = useState<Record<string, { checked: boolean; note: string; time: string }>>(() => {
    const firstCode = baseAssets[0]?.code || "TS-2026-001";
    return {
      [firstCode]: { checked: true, note: "Đủ số lượng, hoạt động tốt", time: "Hôm nay, 08:30" },
    };
  });

  const [codeInput, setCodeInput] = useState<string>("");
  const [checkNote, setCheckNote] = useState<string>("");
  const [filterMode, setFilterMode] = useState<"all" | "checked" | "unchecked">("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "warn"; text: string } | null>(null);

  const [cameraOpen, setCameraOpen] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let rafId = 0;
    let active = true;

    const startCamera = async () => {
      if (!cameraOpen) return;
      setCameraError("");
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setCameraError("Trình duyệt chưa hỗ trợ truy cập camera trực tiếp. Bạn có thể nhập mã hoặc quét bằng máy quét cầm tay.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BarcodeDetectorCtor = (window as any).BarcodeDetector;
        if (BarcodeDetectorCtor) {
          const detector = new BarcodeDetectorCtor({
            formats: ["qr_code", "code_128", "code_39", "ean_13", "ean_8", "upc_a", "upc_e"],
          });

          const scanLoop = async () => {
            if (!active || !videoRef.current) return;
            try {
              if (videoRef.current.readyState >= 2) {
                const barcodes = await detector.detect(videoRef.current);
                if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                  const raw = String(barcodes[0].rawValue).trim();
                  setCodeInput(raw);
                  confirmCode(raw, "Quét từ camera");
                  setCameraOpen(false);
                  return;
                }
              }
            } catch {
              // Bỏ qua lỗi từng khung hình
            }
            rafId = requestAnimationFrame(scanLoop);
          };
          rafId = requestAnimationFrame(scanLoop);
        }
      } catch {
        setCameraError("Không thể mở camera (chưa cấp quyền hoặc thiết bị không có camera). Bạn vẫn có thể nhập hoặc chọn mã bên dưới.");
      }
    };

    startCamera();

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraOpen]);

  const confirmCode = (rawCode?: string, defaultNote?: string) => {
    const targetCode = (rawCode ?? codeInput).trim();
    if (!targetCode) {
      setFeedback({ type: "warn", text: "Vui lòng nhập hoặc chọn mã sản phẩm / TS trước khi xác nhận." });
      return;
    }

    const matched = baseAssets.find(
      (a) =>
        (a.code || "").toLowerCase() === targetCode.toLowerCase() ||
        (a.name || "").toLowerCase().includes(targetCode.toLowerCase())
    );

    const canonicalCode = matched?.code || targetCode;
    const nowStr = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    const finalNote = (checkNote.trim() || defaultNote || "Đã xác nhận kiểm kê thực tế");

    setCheckedMap((prev) => ({
      ...prev,
      [canonicalCode]: {
        checked: true,
        note: finalNote,
        time: `Hôm nay, ${nowStr}`,
      },
    }));

    if (onCheckAsset) {
      onCheckAsset(canonicalCode, true, finalNote);
    }

    setFeedback({
      type: "ok",
      text: matched
        ? `Đã kiểm kê thành công: ${matched.code} — ${matched.name}`
        : `Đã ghi nhận mã kiểm kê: ${canonicalCode}`,
    });
    setCodeInput("");
    setCheckNote("");
  };

  const toggleItemCheck = (item: InventoryAsset) => {
    const key = item.code || item.name || "";
    const current = Boolean(checkedMap[key]?.checked);
    const nextState = !current;
    const nowStr = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

    setCheckedMap((prev) => ({
      ...prev,
      [key]: {
        checked: nextState,
        note: nextState ? prev[key]?.note || "Đã kiểm kê" : "Chưa kiểm kê",
        time: nextState ? `Hôm nay, ${nowStr}` : "",
      },
    }));

    if (onCheckAsset) {
      onCheckAsset(key, nextState);
    }
  };

  const resetAllChecks = () => {
    setCheckedMap({});
    setFeedback({ type: "warn", text: "Đã đặt lại trạng thái toàn bộ danh sách về Chưa kiểm kê." });
  };

  const summary = useMemo(() => {
    const total = baseAssets.length;
    const checkedCount = baseAssets.filter((a) => Boolean(checkedMap[a.code || a.name || ""]?.checked)).length;
    const uncheckedCount = Math.max(0, total - checkedCount);
    const pct = total > 0 ? Math.round((checkedCount / total) * 100) : 0;
    return { total, checkedCount, uncheckedCount, pct };
  }, [baseAssets, checkedMap]);

  const visibleAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseAssets.filter((item) => {
      const key = item.code || item.name || "";
      const isChecked = Boolean(checkedMap[key]?.checked);
      if (filterMode === "checked" && !isChecked) return false;
      if (filterMode === "unchecked" && isChecked) return false;
      if (!q) return true;
      return (
        (item.code || "").toLowerCase().includes(q) ||
        (item.name || "").toLowerCase().includes(q) ||
        (item.location || "").toLowerCase().includes(q) ||
        (item.assignee || "").toLowerCase().includes(q)
      );
    });
  }, [baseAssets, checkedMap, filterMode, searchQuery]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", width: "100%" }}>
      {/* 3 thẻ KPI tiến độ kiểm kê */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "14px",
        }}
      >
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Tổng mã tài sản</div>
          <div style={{ color: "#f8fafc", fontSize: "1.35rem", fontWeight: 700, marginTop: "4px" }}>{summary.total} mã</div>
        </div>
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Đã kiểm kê</div>
          <div style={{ color: "#34d399", fontSize: "1.35rem", fontWeight: 700, marginTop: "4px" }}>
            {summary.checkedCount}/{summary.total} ({summary.pct}%)
          </div>
        </div>
        <div style={{ padding: "16px 18px", borderRadius: "14px", background: "rgba(15, 23, 42, 0.78)", border: "1px solid rgba(148, 163, 184, 0.18)" }}>
          <div style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Còn chưa kiểm kê</div>
          <div style={{ color: "#fbbf24", fontSize: "1.35rem", fontWeight: 700, marginTop: "4px" }}>{summary.uncheckedCount} mã</div>
        </div>
      </div>

      {/* Thanh tiến độ kiểm kê */}
      <div
        style={{
          padding: "14px 18px",
          borderRadius: "14px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem", color: "#cbd5e1" }}>
          <span>Tiến độ hoàn tất đợt kiểm kê hiện tại</span>
          <strong style={{ color: "#38bdf8" }}>{summary.pct}%</strong>
        </div>
        <div style={{ width: "100%", height: "10px", borderRadius: "999px", background: "rgba(30, 41, 59, 0.95)", overflow: "hidden" }}>
          <div
            style={{
              width: `${summary.pct}%`,
              height: "100%",
              background: "linear-gradient(90deg, #2563eb, #10b981)",
              borderRadius: "999px",
              transition: "width 0.25s ease",
            }}
          />
        </div>
      </div>

      {/* Khung quét mã / nhập mã & xác nhận */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: "14px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            onClick={() => setCameraOpen((v) => !v)}
            style={{
              background: cameraOpen ? "#dc2626" : "#2563eb",
              color: "#ffffff",
              border: "none",
            }}
          >
            {cameraOpen ? "Đóng camera quét mã" : "Mở camera quét mã"}
          </button>

          <button
            type="button"
            onClick={resetAllChecks}
            style={{
              background: "rgba(148, 163, 184, 0.14)",
              color: "#cbd5e1",
              border: "1px solid rgba(148, 163, 184, 0.25)",
            }}
          >
            Đặt lại đợt kiểm kê
          </button>
        </div>

        {cameraOpen && (
          <div
            style={{
              padding: "14px",
              borderRadius: "12px",
              background: "rgba(2, 6, 23, 0.85)",
              border: "1px solid rgba(59, 130, 246, 0.35)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                width: "100%",
                maxHeight: "260px",
                borderRadius: "10px",
                objectFit: "cover",
                background: "#020617",
              }}
            />
            {cameraError ? (
              <div style={{ color: "#fbbf24", fontSize: "0.9rem" }}>{cameraError}</div>
            ) : (
              <div style={{ color: "#93c5fd", fontSize: "0.88rem" }}>
                Đang mở camera quét mã QR / Barcode... Hoặc chọn nhanh một mã bên dưới để test kiểm kê.
              </div>
            )}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "10px",
            alignItems: "center",
          }}
        >
          <input
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                confirmCode();
              }
            }}
            placeholder="Quét hoặc nhập mã SP/TS (vd: TS-2026-002)..."
          />

          <input
            type="text"
            value={checkNote}
            onChange={(e) => setCheckNote(e.target.value)}
            placeholder="Ghi chú kiểm kê (tùy chọn, vd: Nguyên tem, đủ phụ kiện)..."
          />

          <button
            type="button"
            onClick={() => confirmCode()}
            style={{
              background: "#10b981",
              color: "#052e16",
              border: "none",
              fontWeight: 700,
              justifySelf: "stretch",
            }}
          >
            Xác nhận mã
          </button>
        </div>

        {/* Chip chọn nhanh mã tài sản */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
          <span style={{ fontSize: "0.85rem", color: "#94a3b8" }}>Chọn nhanh mã:</span>
          {baseAssets.map((a, idx) => {
            const c = a.code || a.name || String(idx);
            const done = Boolean(checkedMap[c]?.checked);
            return (
              <button
                key={`${c}-${idx}`}
                type="button"
                onClick={() => {
                  setCodeInput(c);
                  setFeedback(null);
                }}
                style={{
                  minHeight: "30px",
                  padding: "4px 10px",
                  fontSize: "0.82rem",
                  borderRadius: "8px",
                  background: done ? "rgba(16, 185, 129, 0.14)" : "rgba(30, 41, 59, 0.85)",
                  color: done ? "#6ee7b7" : "#cbd5e1",
                  border: `1px solid ${done ? "rgba(16, 185, 129, 0.35)" : "rgba(148, 163, 184, 0.22)"}`,
                }}
              >
                {c} {done ? "✓" : ""}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "10px",
              fontSize: "0.9rem",
              fontWeight: 500,
              background: feedback.type === "ok" ? "rgba(16, 185, 129, 0.14)" : "rgba(245, 158, 11, 0.14)",
              color: feedback.type === "ok" ? "#6ee7b7" : "#fcd34d",
              border: `1px solid ${feedback.type === "ok" ? "rgba(16, 185, 129, 0.35)" : "rgba(245, 158, 11, 0.35)"}`,
            }}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Danh sách tài sản kiểm kê có lọc & tìm kiếm */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: "14px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
          <h3 style={{ margin: 0, fontSize: "1.06rem", color: "#f8fafc" }}>
            Danh sách kiểm kê thiết bị ({visibleAssets.length})
          </h3>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã hoặc tên thiết bị..."
              style={{ width: "210px" }}
            />
            <select
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value as any)}
              style={{ width: "165px" }}
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="checked">Đã kiểm kê</option>
              <option value="unchecked">Chưa kiểm kê</option>
            </select>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {visibleAssets.map((item, idx) => {
            const key = item.code || item.name || String(idx);
            const info = checkedMap[key];
            const isChecked = Boolean(info?.checked);

            return (
              <div
                key={`${key}-${idx}`}
                style={{
                  padding: "13px 16px",
                  borderRadius: "12px",
                  background: isChecked ? "rgba(16, 185, 129, 0.08)" : "rgba(30, 41, 59, 0.65)",
                  border: `1px solid ${isChecked ? "rgba(52, 211, 153, 0.28)" : "rgba(148, 163, 184, 0.15)"}`,
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "4px", flex: "1 1 280px" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                    <span style={{ color: "#38bdf8", fontWeight: 700 }}>{item.code}</span>
                    <span style={{ color: "#f8fafc", fontWeight: 600 }}>{item.name}</span>
                    <span style={{ color: "#94a3b8", fontSize: "0.9rem" }}>(SL: {item.quantity ?? 1})</span>
                  </div>
                  <div style={{ color: "#94a3b8", fontSize: "0.86rem" }}>
                    Vị trí: {item.location || "Kho B1"} • Phụ trách: {item.assignee || "Chưa bàn giao"}
                    {isChecked && info?.time ? ` • ${info.time}` : ""}
                  </div>
                  {isChecked && info?.note && (
                    <div style={{ color: "#6ee7b7", fontSize: "0.85rem" }}>Ghi chú: {info.note}</div>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span
                    style={{
                      color: isChecked ? "#34d399" : "#94a3b8",
                      fontWeight: 600,
                      fontSize: "0.9rem",
                    }}
                  >
                    {isChecked ? "Đã kiểm kê" : "Chưa kiểm kê"}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleItemCheck(item)}
                    style={{
                      minHeight: "34px",
                      padding: "6px 12px",
                      fontSize: "0.85rem",
                      background: isChecked ? "rgba(148, 163, 184, 0.18)" : "rgba(16, 185, 129, 0.2)",
                      color: isChecked ? "#e2e8f0" : "#6ee7b7",
                      border: `1px solid ${isChecked ? "rgba(148, 163, 184, 0.3)" : "rgba(16, 185, 129, 0.4)"}`,
                    }}
                  >
                    {isChecked ? "Bỏ kiểm" : "Kiểm kê"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
