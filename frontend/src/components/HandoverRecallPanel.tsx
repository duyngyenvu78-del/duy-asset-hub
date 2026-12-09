import React, { useEffect, useMemo, useState } from "react";

export interface AssetItem {
  id: number | string;
  code: string;
  name: string;
  quantity: number;
  status: string;
  holder?: string;
  room?: string;
  location?: string;
}

export interface HandoverReceipt {
  id: string;
  action: "GIVE" | "RECALL";
  assetCode: string;
  assetName: string;
  person: string;
  room: string;
  quantity: number;
  note?: string;
  timestamp: string;
}

interface HandoverRecallPanelProps {
  assets: AssetItem[];
  savedHolderSuggestions: string[];
  onSubmitHandover: (payload: {
    assetId: number | string;
    action: "GIVE" | "RECALL";
    receiver: string;
    room: string;
    quantity: number;
    note?: string;
  }) => Promise<void> | void;
}

const RECEIPT_STORAGE_KEY = "duy_asset_hub_handover_receipts_v1";

export const HandoverRecallPanel: React.FC<HandoverRecallPanelProps> = ({
  assets,
  savedHolderSuggestions,
  onSubmitHandover,
}) => {
  const [mode, setMode] = useState<"GIVE" | "RECALL">("GIVE");
  const [selectedAssetId, setSelectedAssetId] = useState<string>("");
  const [receiver, setReceiver] = useState<string>("");
  const [room, setRoom] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [latestReceipt, setLatestReceipt] = useState<HandoverReceipt | null>(null);
  const [history, setHistory] = useState<HandoverReceipt[]>(() => {
    try {
      const raw = window.localStorage.getItem(RECEIPT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const orderedAssets = useMemo(() => {
    if (!assets || !assets.length) return [];
    if (mode === "RECALL") {
      const activeFirst = [...assets].filter((a) => Boolean(a.holder && a.holder.trim()));
      const rest = assets.filter((a) => !(a.holder && a.holder.trim()));
      return [...activeFirst, ...rest];
    }
    return assets;
  }, [assets, mode]);

  useEffect(() => {
    if (!orderedAssets.length) {
      setSelectedAssetId("");
      return;
    }
    const stillExists = orderedAssets.some((a) => String(a.id) === String(selectedAssetId));
    if (!stillExists) {
      setSelectedAssetId(String(orderedAssets[0].id));
    }
  }, [orderedAssets, selectedAssetId]);

  const selectedAsset = useMemo(() => {
    if (!orderedAssets.length) return undefined;
    return (
      orderedAssets.find((a) => String(a.id) === String(selectedAssetId)) || orderedAssets[0]
    );
  }, [orderedAssets, selectedAssetId]);

  useEffect(() => {
    if (!selectedAsset) return;
    setRoom(selectedAsset.room || selectedAsset.location || "");
    if (mode === "RECALL") {
      setReceiver(selectedAsset.holder || "");
    }
  }, [selectedAsset, mode]);

  const holderList = useMemo(() => {
    const pool = new Set<string>(savedHolderSuggestions || []);
    for (const a of assets || []) {
      if (a.holder && a.holder.trim()) pool.add(a.holder.trim());
    }
    for (const h of history) {
      if (h.person && h.person.trim()) pool.add(h.person.trim());
    }
    return Array.from(pool);
  }, [assets, savedHolderSuggestions, history]);

  const handleModeChange = (nextMode: "GIVE" | "RECALL") => {
    setMode(nextMode);
    setErrorMsg("");
    if (nextMode === "GIVE") {
      setReceiver("");
    } else if (selectedAsset?.holder) {
      setReceiver(selectedAsset.holder);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!selectedAsset) {
      setErrorMsg("Chưa có tài sản nào để thực hiện thao tác.");
      return;
    }

    const cleanReceiver = receiver.trim();
    const cleanRoom = room.trim();
    const safeQty = Math.max(1, Number(quantity) || 1);

    if (mode === "GIVE" && !cleanReceiver) {
      setErrorMsg("Vui lòng nhập hoặc chọn tên người nhận tài sản.");
      return;
    }

    if (mode === "RECALL" && !cleanReceiver && !selectedAsset.holder) {
      setErrorMsg("Vui lòng nhập tên người/đơn vị đang giữ tài sản để thu hồi.");
      return;
    }

    if (safeQty > selectedAsset.quantity) {
      setErrorMsg(
        `Số lượng (${safeQty}) vượt quá số lượng hiện có của tài sản (${selectedAsset.quantity}).`
      );
      return;
    }

    const targetPerson = cleanReceiver || selectedAsset.holder || "Hệ thống";

    try {
      setSubmitting(true);
      await onSubmitHandover({
        assetId: selectedAsset.id,
        action: mode,
        receiver: targetPerson,
        room: cleanRoom,
        quantity: safeQty,
        note: note.trim(),
      });

      const receipt: HandoverReceipt = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        action: mode,
        assetCode: selectedAsset.code,
        assetName: selectedAsset.name,
        person: targetPerson,
        room: cleanRoom || "Chưa cập nhật",
        quantity: safeQty,
        note: note.trim(),
        timestamp: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setLatestReceipt(receipt);
      setHistory((prev) => {
        const next = [receipt, ...prev].slice(0, 20);
        try {
          window.localStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });

      setQuantity(1);
      setNote("");
      if (mode === "GIVE") {
        setReceiver("");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Thao tác thất bại, vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="duy-auth-transition"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div
        style={{
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid #1f2937",
          borderRadius: 14,
          padding: 18,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="duy-auth-btn"
              onClick={() => handleModeChange("GIVE")}
              style={{
                padding: "9px 16px",
                borderRadius: 9,
                border: mode === "GIVE" ? "1px solid #38bdf8" : "1px solid #334155",
                background: mode === "GIVE" ? "rgba(56, 189, 248, 0.16)" : "#0f172a",
                color: mode === "GIVE" ? "#7dd3fc" : "#94a3b8",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cấp phát tài sản (GIVE)
            </button>

            <button
              type="button"
              className="duy-auth-btn"
              onClick={() => handleModeChange("RECALL")}
              style={{
                padding: "9px 16px",
                borderRadius: 9,
                border: mode === "RECALL" ? "1px solid #f59e0b" : "1px solid #334155",
                background: mode === "RECALL" ? "rgba(245, 158, 11, 0.16)" : "#0f172a",
                color: mode === "RECALL" ? "#fcd34d" : "#94a3b8",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Thu hồi tài sản (RECALL)
            </button>
          </div>

          {selectedAsset && (
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                fontSize: 13,
                color: "#cbd5e1",
                background: "#0b1220",
                border: "1px solid #1e293b",
                borderRadius: 9,
                padding: "7px 12px",
              }}
            >
              <span>
                Mã: <strong style={{ color: "#f8fafc" }}>{selectedAsset.code}</strong>
              </span>
              <span>•</span>
              <span>
                SL khả dụng: <strong style={{ color: "#38bdf8" }}>{selectedAsset.quantity}</strong>
              </span>
              <span>•</span>
              <span>
                Trạng thái: <strong style={{ color: "#e2e8f0" }}>{selectedAsset.status}</strong>
              </span>
              {selectedAsset.holder && (
                <>
                  <span>•</span>
                  <span>
                    Đang giữ: <strong style={{ color: "#fbbf24" }}>{selectedAsset.holder}</strong>
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <select
            aria-label="Chọn tài sản"
            value={selectedAsset ? String(selectedAsset.id) : ""}
            onChange={(e) => {
              setSelectedAssetId(e.target.value);
              setErrorMsg("");
            }}
            style={{
              background: "#0b1220",
              border: "1px solid #334155",
              color: "#f8fafc",
              borderRadius: 9,
              padding: "10px 12px",
              fontSize: 14.5,
            }}
          >
            {orderedAssets.map((a) => (
              <option key={String(a.id)} value={String(a.id)}>
                {a.code} — {a.name} (SL: {a.quantity} • {a.status}
                {a.holder ? ` • Đang giữ: ${a.holder}` : ""})
              </option>
            ))}
          </select>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 8, flex: 1, minWidth: 250 }}>
              <input
                type="text"
                value={receiver}
                onChange={(e) => setReceiver(e.target.value)}
                list="duy-handover-holders"
                placeholder={
                  mode === "GIVE"
                    ? "Nhập tên người nhận bàn giao..."
                    : "Người đang giữ / thu hồi từ ai..."
                }
                style={{
                  flex: 1,
                  background: "#0b1220",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                  borderRadius: 9,
                  padding: "10px 12px",
                  fontSize: 14.5,
                }}
              />
              <datalist id="duy-handover-holders">
                {holderList.map((person) => (
                  <option key={person} value={person} />
                ))}
              </datalist>

              <select
                aria-label="Chọn nhanh người"
                value={holderList.includes(receiver) ? receiver : ""}
                onChange={(e) => setReceiver(e.target.value)}
                style={{
                  background: "#0b1220",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                  borderRadius: 9,
                  padding: "10px 12px",
                  fontSize: 14,
                  cursor: "pointer",
                  minWidth: 155,
                }}
              >
                <option value="">Chọn nhanh...</option>
                {holderList.map((person) => (
                  <option key={person} value={person}>
                    {person}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Phòng / khu vực"
              style={{
                width: 190,
                background: "#0b1220",
                border: "1px solid #334155",
                color: "#f8fafc",
                borderRadius: 9,
                padding: "10px 12px",
                fontSize: 14.5,
              }}
            />

            <input
              type="number"
              min={1}
              max={selectedAsset ? Math.max(1, selectedAsset.quantity) : undefined}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              aria-label="Số lượng"
              style={{
                width: 96,
                background: "#0b1220",
                border: "1px solid #334155",
                color: "#f8fafc",
                borderRadius: 9,
                padding: "10px 12px",
                fontSize: 14.5,
              }}
            />
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú thêm cho phiếu cấp phát / thu hồi (không bắt buộc)..."
              style={{
                flex: 1,
                minWidth: 240,
                background: "#0b1220",
                border: "1px solid #334155",
                color: "#f8fafc",
                borderRadius: 9,
                padding: "10px 12px",
                fontSize: 14,
              }}
            />

            <button
              type="submit"
              disabled={submitting}
              className="duy-auth-btn"
              style={{
                padding: "10px 20px",
                borderRadius: 9,
                border: "none",
                background: mode === "GIVE" ? "#0284c7" : "#d97706",
                color: "#fff",
                fontWeight: 600,
                cursor: submitting ? "not-allowed" : "pointer",
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting
                ? "Đang lưu..."
                : mode === "GIVE"
                ? "Xác nhận cấp phát"
                : "Xác nhận thu hồi"}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: 9,
              fontSize: 14,
              background: "rgba(239, 68, 68, 0.14)",
              border: "1px solid rgba(239, 68, 68, 0.45)",
              color: "#fca5a5",
            }}
          >
            {errorMsg}
          </div>
        )}

        {latestReceipt && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: 10,
              fontSize: 14,
              background: "rgba(16, 185, 129, 0.12)",
              border: "1px solid rgba(16, 185, 129, 0.38)",
              color: "#a7f3d0",
              display: "flex",
              justifyContent: "space-between",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong>
                {latestReceipt.action === "GIVE" ? "Phiếu cấp phát" : "Phiếu thu hồi"}:
              </strong>{" "}
              {latestReceipt.quantity} × <strong>{latestReceipt.assetName}</strong> ({latestReceipt.assetCode}) —{" "}
              <span>{latestReceipt.person}</span> • <span>{latestReceipt.room}</span>
            </div>
            <span style={{ color: "#6ee7b7", fontSize: 13 }}>{latestReceipt.timestamp}</span>
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div
          style={{
            background: "rgba(15, 23, 42, 0.55)",
            border: "1px solid #1f2937",
            borderRadius: 14,
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13.5, fontWeight: 600, color: "#cbd5e1" }}>
            Lịch sử cấp phát & thu hồi gần đây
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {history.slice(0, 6).map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                  padding: "8px 12px",
                  borderRadius: 8,
                  background: "#0b1220",
                  border: "1px solid #1e293b",
                  fontSize: 13.5,
                  color: "#e2e8f0",
                }}
              >
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 600,
                      background:
                        item.action === "GIVE"
                          ? "rgba(56, 189, 248, 0.16)"
                          : "rgba(245, 158, 11, 0.16)",
                      color: item.action === "GIVE" ? "#7dd3fc" : "#fcd34d",
                    }}
                  >
                    {item.action === "GIVE" ? "CẤP PHÁT" : "THU HỒI"}
                  </span>
                  <span>
                    <strong>{item.quantity}</strong> × {item.assetName} ({item.assetCode})
                  </span>
                  <span style={{ color: "#94a3b8" }}>→ {item.person}</span>
                  <span style={{ color: "#94a3b8" }}>• {item.room}</span>
                </div>
                <span style={{ color: "#64748b", fontSize: 12.5 }}>{item.timestamp}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default HandoverRecallPanel;
