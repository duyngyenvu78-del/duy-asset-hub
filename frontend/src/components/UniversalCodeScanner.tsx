import React, { useEffect, useMemo, useRef, useState } from "react";
import jsQR from "jsqr";
import { BrowserMultiFormatReader } from "@zxing/library";

export interface ScannableAsset {
  id?: string | number;
  code?: string;
  name?: string;
  category?: string;
  status?: string;
  quantity?: number;
  location?: string;
  assignee?: string;
}

export interface ScannedRecord {
  id: string;
  code: string;
  format: string;
  kindLabel: string;
  suggestedCategory: string;
  matchedName: string;
  isKnownAsset: boolean;
  checked: boolean;
  note: string;
  time: string;
}

interface UniversalCodeScannerProps {
  assets?: ScannableAsset[];
  onConfirmCode?: (code: string, meta: { format: string; kindLabel: string; note: string }) => void;
}

function classifyCode(raw: string, format?: string): { kindLabel: string; suggestedCategory: string } {
  const val = raw.trim();
  const fmt = (format || "").toUpperCase();

  if (
    val.startsWith("000201") ||
    /vietqr|momo|zalopay|vnpay|napas|pay|bank|qrpay/i.test(val)
  ) {
    return {
      kindLabel: "Mã QR thanh toán / VietQR",
      suggestedCategory: "Thanh toán & Giao dịch",
    };
  }

  if (/^https?:\/\//i.test(val)) {
    return {
      kindLabel: "Mã QR liên kết / Website",
      suggestedCategory: "Liên kết & Thông tin",
    };
  }

  if (/^BEGIN:VCARD/i.test(val) || /^WIFI:/i.test(val) || /^mailto:/i.test(val) || /^tel:/i.test(val)) {
    return {
      kindLabel: "Mã QR thông tin / Tiện ích",
      suggestedCategory: "Thông tin & Tiện ích",
    };
  }

  if (/^TS[-_]/i.test(val) || /^SP[-_]/i.test(val)) {
    return {
      kindLabel: "Mã tài sản / Nội bộ",
      suggestedCategory: "Thiết bị & Tài sản",
    };
  }

  if (fmt.includes("EAN") || fmt.includes("UPC") || /^\d{8,14}$/.test(val)) {
    return {
      kindLabel: "Mã vạch chai nước / Gia dụng",
      suggestedCategory: "Chai nước & Đồ gia dụng",
    };
  }

  return {
    kindLabel: fmt.includes("QR") ? "Mã QR đa năng" : fmt ? `Mã ${fmt}` : "Mã quét đa năng",
    suggestedCategory: "Đồ gia dụng & Thiết bị",
  };
}

function tryJsQrOnCanvas(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || canvas.width <= 0 || canvas.height <= 0) return null;

  try {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const hit =
      jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: "dontInvert" }) ||
      jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: "attemptBoth" });
    if (hit && typeof hit.data === "string" && hit.data.trim().length > 0) {
      return hit.data.trim();
    }
  } catch {
    // Bỏ qua lỗi đọc pixel
  }
  return null;
}

function rotateCanvas90(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = src.height;
  out.height = src.width;
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (ctx) {
    ctx.translate(out.width / 2, out.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(src, -src.width / 2, -src.height / 2);
  }
  return out;
}

export const UniversalCodeScanner: React.FC<UniversalCodeScannerProps> = ({
  assets = [],
  onConfirmCode,
}) => {
  const defaultAssets = useMemo<ScannableAsset[]>(() => {
    if (Array.isArray(assets) && assets.length > 0) return assets;
    return [
      { code: "TS-2026-001", name: "MacBook Pro 14 M3 Pro", category: "Laptop", status: "Đang sử dụng", quantity: 1, location: "Phòng Kỹ thuật A2", assignee: "Nguyễn Vũ Duy" },
      { code: "TS-2026-002", name: "Dell UltraSharp 27 4K", category: "Màn hình", status: "Đang sử dụng", quantity: 2, location: "Phòng Kỹ thuật A2", assignee: "Nguyễn Vũ Duy" },
      { code: "TS-2026-003", name: "Máy quét mã vạch Zebra DS22", category: "Thiết bị kho", status: "Trong kho", quantity: 2, location: "Kho B1", assignee: "Chưa bàn giao" },
      { code: "TS-2026-004", name: "Máy in tem Xprinter XP-350B", category: "Thiết bị kho", status: "Bảo trì", quantity: 1, location: "Văn phòng chính", assignee: "Lê Minh Khoa" },
    ];
  }, [assets]);

  const [items] = useState<ScannableAsset[]>(defaultAssets);
  const [cameraOn, setCameraOn] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");

  const [codeText, setCodeText] = useState<string>("");
  const [noteText, setNoteText] = useState<string>("");
  const [quickCode, setQuickCode] = useState<string>("");
  const [filterMode, setFilterMode] = useState<"all" | "checked" | "unchecked">("all");
  const [keyword, setKeyword] = useState<string>("");

  const [checkedSet, setCheckedSet] = useState<Record<string, boolean>>(() => {
    const first = defaultAssets[0]?.code || "TS-2026-001";
    return { [first]: true };
  });

  const [records, setRecords] = useState<ScannedRecord[]>(() => {
    const first = defaultAssets[0];
    return [
      {
        id: "rec-1",
        code: first?.code || "TS-2026-001",
        format: "CODE_128",
        kindLabel: "Mã tài sản / Sản phẩm nội bộ",
        suggestedCategory: first?.category || "Thiết bị & Tài sản",
        matchedName: first?.name || "MacBook Pro 14 M3 Pro",
        isKnownAsset: true,
        checked: true,
        note: "Đã kiểm kê đầu ngày",
        time: "Hôm nay, 08:30",
      },
    ];
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const zxingRef = useRef<BrowserMultiFormatReader | null>(null);
  const lastHitRef = useRef<{ val: string; at: number }>({ val: "", at: 0 });

  if (!zxingRef.current) {
    zxingRef.current = new BrowserMultiFormatReader();
  }

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const commitCode = (raw: string, fmt?: string, sourceLabel?: string, customNote?: string) => {
    const clean = raw.trim();
    if (!clean) return;

    const now = Date.now();
    if (lastHitRef.current.val === clean && now - lastHitRef.current.at < 1400) {
      return;
    }
    lastHitRef.current = { val: clean, at: now };

    const info = classifyCode(clean, fmt);
    const found = items.find(
      (a) =>
        (a.code || "").toLowerCase() === clean.toLowerCase() ||
        (a.name || "").toLowerCase() === clean.toLowerCase()
    );

    const canonical = found?.code || clean;
    const clock = new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const finalNote = (customNote ?? noteText).trim() || sourceLabel || info.kindLabel;

    setCodeText(canonical);
    setCheckedSet((prev) => ({ ...prev, [canonical]: true }));

    setRecords((prev) => [
      {
        id: `hit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: canonical,
        format: (fmt || "QR_CODE").toUpperCase(),
        kindLabel: info.kindLabel,
        suggestedCategory: info.suggestedCategory,
        matchedName: found?.name || `${info.kindLabel} • ${info.suggestedCategory}`,
        isKnownAsset: Boolean(found),
        checked: true,
        note: finalNote,
        time: clock,
      },
      ...prev,
    ]);

    if (onConfirmCode) {
      onConfirmCode(canonical, {
        format: (fmt || "QR_CODE").toUpperCase(),
        kindLabel: info.kindLabel,
        note: finalNote,
      });
    }
  };

  const decodeAnyQrOrCode = async (
    baseCanvas: HTMLCanvasElement,
    deepRotate: boolean
  ): Promise<{ text: string; format: string } | null> => {
    let working = baseCanvas;
    const turns = deepRotate ? 4 : 1;

    for (let i = 0; i < turns; i++) {
      // 1. Giải mã QR bằng jsQR (nhạy cả QR ngược sáng & QR mật độ cao)
      const qrText = tryJsQrOnCanvas(working);
      if (qrText) {
        return { text: qrText, format: "QR_CODE" };
      }

      // 2. Giải mã QR & mã vạch bằng ZXing
      try {
        if (zxingRef.current) {
          const zRes = await (zxingRef.current as any).decodeFromCanvas(working);
          if (zRes && zRes.getText()) {
            return {
              text: String(zRes.getText()).trim(),
              format: zRes.getBarcodeFormat ? String(zRes.getBarcodeFormat()) : "QR_OR_BARCODE",
            };
          }
        }
      } catch {
        // Thử bước tiếp theo
      }

      if (deepRotate && i < turns - 1) {
        working = rotateCanvas90(working);
      }
    }

    // 3. Thử BarcodeDetector nếu trình duyệt hỗ trợ
    const BarcodeDetectorCtor = (window as any).BarcodeDetector;
    if (BarcodeDetectorCtor) {
      try {
        const det = new BarcodeDetectorCtor();
        const hits = await det.detect(baseCanvas);
        if (Array.isArray(hits) && hits.length > 0 && hits[0].rawValue) {
          return {
            text: String(hits[0].rawValue).trim(),
            format: String(hits[0].format || "QR_CODE").toUpperCase(),
          };
        }
      } catch {
        // Bỏ qua
      }
    }

    return null;
  };

  useEffect(() => {
    let timerId: number | undefined;
    let disposed = false;

    const startCamera = async () => {
      if (!cameraOn) {
        stopStream();
        return;
      }

      setStatusMsg("Đang bật camera quét QR...");
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setStatusMsg("Trình duyệt không hỗ trợ camera trực tiếp. Hãy bấm 'Tải ảnh mã' hoặc nhập mã vào ô bên dưới.");
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (disposed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setStatusMsg("Camera đã sẵn sàng: đưa mọi loại mã QR (thanh toán, link, thông tin...) vào khung ngắm.");

        const canvas = document.createElement("canvas");
        const loop = async () => {
          if (disposed || !cameraOn || !videoRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            const scale = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight));
            canvas.width = Math.max(1, Math.round(v.videoWidth * scale));
            canvas.height = Math.max(1, Math.round(v.videoHeight * scale));
            const c = canvas.getContext("2d", { willReadFrequently: true });
            if (c) {
              c.drawImage(v, 0, 0, canvas.width, canvas.height);
              const found = await decodeAnyQrOrCode(canvas, false);
              if (found && found.text) {
                commitCode(found.text, found.format, "Camera trực tiếp");
                setStatusMsg(`Đã đọc mã QR: ${found.text.slice(0, 80)}`);
              }
            }
          }
          if (!disposed && cameraOn) {
            timerId = window.setTimeout(loop, 180);
          }
        };

        timerId = window.setTimeout(loop, 220);
      } catch {
        setStatusMsg("Không mở được camera. Kiểm tra quyền camera hoặc dùng 'Tải ảnh mã' / nhập mã trực tiếp.");
      }
    };

    startCamera();

    return () => {
      disposed = true;
      if (timerId) window.clearTimeout(timerId);
      stopStream();
    };
  }, [cameraOn, facingMode]);

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("err"));
        img.src = url;
      });

      // Thử ở 2 mức độ phân giải để bắt cả QR nhỏ/mờ và QR lớn
      const targetSizes = [1600, 900];
      for (const maxDim of targetSizes) {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w <= 0 || h <= 0) continue;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0, w, h);

        const found = await decodeAnyQrOrCode(canvas, true);
        if (found && found.text) {
          commitCode(found.text, found.format, `Ảnh: ${file.name}`);
          setStatusMsg(`Quét thành công QR từ "${file.name}": ${found.text.slice(0, 80)}`);
          return;
        }
      }

      setStatusMsg(`Chưa đọc được QR từ "${file.name}". Hãy thử ảnh rõ nét hơn hoặc dán nội dung QR vào ô bên dưới.`);
    } catch {
      setStatusMsg(`Không mở được tệp "${file.name}".`);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const summary = useMemo(() => {
    const total = items.length;
    const done = items.filter((a) => Boolean(checkedSet[a.code || a.name || ""])).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [items, checkedSet]);

  const filteredChecklist = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return items.filter((item) => {
      const k = item.code || item.name || "";
      const isDone = Boolean(checkedSet[k]);
      if (filterMode === "checked" && !isDone) return false;
      if (filterMode === "unchecked" && isDone) return false;
      if (!q) return true;
      return (
        (item.code || "").toLowerCase().includes(q) ||
        (item.name || "").toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q)
      );
    });
  }, [items, checkedSet, filterMode, keyword]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", width: "100%" }}>
      {/* Khối trên */}
      <div
        style={{
          padding: "18px 20px",
          borderRadius: "16px",
          background: "linear-gradient(135deg, rgba(15, 23, 42, 0.9), rgba(17, 24, 39, 0.8))",
          border: "1px solid rgba(96, 165, 250, 0.22)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                padding: "7px 10px",
                borderRadius: "10px",
                background: "rgba(37, 99, 235, 0.16)",
                border: "1px solid rgba(96, 165, 250, 0.35)",
                color: "#60a5fa",
                fontWeight: 800,
                fontSize: "0.85rem",
                flexShrink: 0,
              }}
            >
              QR/1D
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: "1.16rem", fontWeight: 700, color: "#f8fafc" }}>
                Máy quét đa mã & Kiểm kê thông minh
              </h2>
              <p style={{ margin: "3px 0 0", color: "#94a3b8", fontSize: "0.88rem" }}>
                Quét mọi mã QR (thanh toán, link, thông tin) & mã vạch — Camera, ảnh hoặc nhập mã
              </p>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setCameraOn((v) => !v)}
              style={{
                background: cameraOn ? "#dc2626" : "#2563eb",
                color: "#ffffff",
                border: "none",
                borderRadius: "9px",
                padding: "8px 15px",
                fontWeight: 600,
              }}
            >
              {cameraOn ? "Tắt camera" : "Bật camera"}
            </button>

            {cameraOn && (
              <button
                type="button"
                onClick={() => setFacingMode((m) => (m === "environment" ? "user" : "environment"))}
                style={{
                  background: "rgba(30, 41, 59, 0.9)",
                  color: "#e2e8f0",
                  border: "1px solid rgba(148, 163, 184, 0.28)",
                  borderRadius: "9px",
                  padding: "8px 12px",
                }}
              >
                {facingMode === "environment" ? "Cam sau" : "Cam trước"}
              </button>
            )}

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              style={{
                background: "rgba(30, 41, 59, 0.85)",
                color: "#e2e8f0",
                border: "1px solid rgba(148, 163, 184, 0.28)",
                borderRadius: "9px",
                padding: "8px 14px",
                fontWeight: 600,
              }}
            >
              Tải ảnh mã
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleImageFile}
              style={{ display: "none" }}
            />
          </div>
        </div>

        {cameraOn && (
          <div
            style={{
              padding: "14px",
              borderRadius: "14px",
              background: "#030712",
              border: "1px solid rgba(56, 189, 248, 0.35)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "460px",
                aspectRatio: "16 / 10",
                borderRadius: "12px",
                overflow: "hidden",
                position: "relative",
                background: "#020617",
              }}
            >
              <video
                ref={videoRef}
                playsInline
                muted
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: "16% 18%",
                  border: "2px solid rgba(56, 189, 248, 0.88)",
                  borderRadius: "10px",
                  pointerEvents: "none",
                }}
              />
            </div>
          </div>
        )}

        {statusMsg && (
          <div style={{ color: "#93c5fd", fontSize: "0.86rem", wordBreak: "break-word" }}>{statusMsg}</div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "10px",
            alignItems: "center",
          }}
        >
          <input
            type="text"
            value={codeText}
            onChange={(e) => setCodeText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (codeText.trim()) {
                  commitCode(codeText, undefined, "Ghi nhận mã");
                  setCodeText("");
                  setNoteText("");
                }
              }
            }}
            placeholder="Nhập / quét mã QR, thanh toán, chai nước, gia dụng, TS..."
            style={{ borderRadius: "9px" }}
          />

          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Ghi chú vật phẩm / giao dịch (tùy chọn)..."
            style={{ borderRadius: "9px" }}
          />

          <button
            type="button"
            onClick={() => {
              if (!codeText.trim()) return;
              commitCode(codeText, undefined, "Ghi nhận mã");
              setCodeText("");
              setNoteText("");
            }}
            style={{
              background: "#10b981",
              color: "#ffffff",
              border: "none",
              borderRadius: "9px",
              fontWeight: 700,
              justifySelf: "stretch",
            }}
          >
            Ghi nhận mã
          </button>
        </div>
      </div>

      {/* Khu vực 2 cột ở giữa */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "18px",
        }}
      >
        <div
          style={{
            padding: "18px 20px",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.82)",
            border: "1px solid rgba(148, 163, 184, 0.18)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.06rem", fontWeight: 700, color: "#f8fafc" }}>
                Đối soát kiểm kê
              </h3>
              <div style={{ marginTop: "3px", fontSize: "0.84rem", color: "#34d399", fontWeight: 600 }}>
                Đã xác nhận {summary.done}/{summary.total} mục ({summary.pct}%)
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%", maxWidth: "200px" }}>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm kiếm..."
                style={{ minHeight: "35px", padding: "6px 10px", borderRadius: "8px" }}
              />
              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as any)}
                style={{ minHeight: "35px", padding: "6px 10px", borderRadius: "8px" }}
              >
                <option value="all">Tất cả</option>
                <option value="checked">Đã kiểm kê</option>
                <option value="unchecked">Chưa kiểm</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {filteredChecklist.map((item, idx) => {
              const key = item.code || item.name || String(idx);
              const done = Boolean(checkedSet[key]);
              return (
                <div
                  key={`${key}-${idx}`}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "12px",
                    background: done ? "rgba(16, 185, 129, 0.08)" : "rgba(30, 41, 59, 0.62)",
                    border: `1px solid ${done ? "rgba(52, 211, 153, 0.25)" : "rgba(148, 163, 184, 0.14)"}`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <div style={{ fontSize: "0.94rem", color: "#f8fafc", fontWeight: 600 }}>
                      <span style={{ color: "#38bdf8", marginRight: "6px" }}>{item.code}</span>
                      {item.name}
                      <span style={{ color: "#94a3b8", fontWeight: 400 }}> • SL: {item.quantity ?? 1}</span>
                    </div>
                    <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>
                      {item.category || "Thiết bị"} • {item.location || "Kho B1"}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCheckedSet((prev) => ({ ...prev, [key]: !prev[key] }))}
                    style={{
                      minHeight: "32px",
                      padding: "5px 12px",
                      fontSize: "0.82rem",
                      borderRadius: "8px",
                      background: done ? "rgba(16, 185, 129, 0.18)" : "rgba(148, 163, 184, 0.14)",
                      color: done ? "#34d399" : "#cbd5e1",
                      border: `1px solid ${done ? "rgba(52, 211, 153, 0.35)" : "rgba(148, 163, 184, 0.25)"}`,
                    }}
                  >
                    {done ? "Đã kiểm kê" : "Chưa kiểm"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            padding: "18px 20px",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.82)",
            border: "1px solid rgba(148, 163, 184, 0.18)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: "1.06rem", fontWeight: 700, color: "#f8fafc" }}>
              Luồng mã vừa quét
            </h3>
            <span style={{ fontSize: "0.82rem", color: "#94a3b8" }}>{records.length} bản ghi</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {records.slice(0, 6).map((r) => (
              <div
                key={r.id}
                style={{
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background: "rgba(30, 41, 59, 0.62)",
                  border: "1px solid rgba(148, 163, 184, 0.14)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 700, color: "#38bdf8", fontSize: "0.92rem", wordBreak: "break-all" }}>
                    {r.code}
                  </span>
                  <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>{r.time}</span>
                </div>
                <div style={{ fontSize: "0.87rem", color: "#e2e8f0" }}>
                  <strong>{r.kindLabel}</strong> • {r.matchedName}
                </div>
                {r.note && <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>{r.note}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Phần ở dưới */}
      <div
        style={{
          padding: "14px 18px",
          borderRadius: "14px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.16)",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <input
            type="text"
            value={quickCode}
            onChange={(e) => setQuickCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (quickCode.trim()) {
                  commitCode(quickCode, undefined, "Kiểm kê nhanh", "Kiểm kê nhanh");
                  setQuickCode("");
                }
              }
            }}
            placeholder="Quét hoặc nhập mã SP/TS (vd: TS-2026-002)..."
            style={{ flex: "1 1 260px", borderRadius: "9px" }}
          />
          <button
            type="button"
            onClick={() => {
              if (!quickCode.trim()) return;
              commitCode(quickCode, undefined, "Kiểm kê nhanh", "Kiểm kê nhanh");
              setQuickCode("");
            }}
            style={{
              background: "#16a34a",
              color: "#ffffff",
              border: "none",
              borderRadius: "9px",
              fontWeight: 700,
              padding: "9px 18px",
            }}
          >
            Xác nhận mã
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {items.map((item, idx) => {
            const key = item.code || item.name || String(idx);
            const done = Boolean(checkedSet[key]);
            return (
              <div
                key={`low-${key}-${idx}`}
                onClick={() => setCheckedSet((prev) => ({ ...prev, [key]: !prev[key] }))}
                style={{
                  padding: "9px 12px",
                  borderRadius: "9px",
                  background: "rgba(30, 41, 59, 0.45)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: "0.9rem", color: "#e2e8f0" }}>
                  <strong style={{ color: "#38bdf8", marginRight: "8px" }}>{item.code}</strong>
                  <span>{item.name}</span>
                </div>
                <span
                  style={{
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    color: done ? "#22c55e" : "#94a3b8",
                  }}
                >
                  {done ? "Đã kiểm kê" : "Chưa kiểm"}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
