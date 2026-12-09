import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { Search, Download, QrCode, Plus, X } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { QRCodeCard } from "../components/QRCodeCard";

interface AssetItem {
  id: number;
  asset_code: string;
  name: string;
  category: string;
  status: string;
  status_display: string;
  department_name?: string | null;
  assigned_to_name?: string | null;
  purchase_price: string;
  current_value: string;
  useful_life_years: number;
}

export const AssetsPage: React.FC = () => {
  const { user } = useAuth();
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [qrAsset, setQrAsset] = useState<AssetItem | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    asset_code: "",
    name: "",
    category: "Thiết bị",
    purchase_date: new Date().toISOString().slice(0, 10),
    purchase_price: "10000000",
    useful_life_years: "5",
  });

  const canEdit = Boolean(user);

  const loadAssets = async () => {
    const params: Record<string, string> = {};
    if (search.trim()) params.search = search.trim();
    if (statusFilter) params.status = statusFilter;
    const { data } = await api.get("/assets/", { params });
    setAssets(data);
  };

  useEffect(() => {
    loadAssets().catch(() => {});
  }, [search, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post("/assets/", {
      ...form,
      purchase_price: Number(form.purchase_price),
      useful_life_years: Number(form.useful_life_years),
    });
    setShowCreate(false);
    setForm({
      asset_code: "",
      name: "",
      category: "Thiết bị",
      purchase_date: new Date().toISOString().slice(0, 10),
      purchase_price: "10000000",
      useful_life_years: "5",
    });
    loadAssets();
  };

  const handleExportSheetJS = () => {
    const rows = assets.map((a) => ({
      "Mã tài sản": a.asset_code,
      "Tên tài sản": a.name,
      "Danh mục": a.category,
      "Trạng thái": a.status_display,
      "Phòng ban": a.department_name || "",
      "Người giữ": a.assigned_to_name || "",
      "Nguyên giá": Number(a.purchase_price),
      "Giá trị còn lại": Number(a.current_value),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TaiSan");
    XLSX.writeFile(wb, "danh_sach_tai_san.xlsx");
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Quản lý tài sản</h2>
          <p className="text-xs text-slate-400">Mã QR, khấu hao theo năm, tìm kiếm & xuất Excel</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportSheetJS}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700"
          >
            <Download className="w-4 h-4" />
            Xuất Excel
          </button>
          {canEdit && (
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Thêm tài sản
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã TS, tên, serial..."
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white outline-none"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="AVAILABLE">Sẵn sàng</option>
          <option value="ASSIGNED">Đang sử dụng</option>
          <option value="MAINTENANCE">Đang bảo trì</option>
          <option value="RETIRED">Thanh lý / Ngừng dùng</option>
        </select>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950/70 text-slate-400 text-xs uppercase border-b border-slate-800">
            <tr>
              <th className="px-4 py-3">Mã TS</th>
              <th className="px-4 py-3">Tên tài sản</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Phòng / Người giữ</th>
              <th className="px-4 py-3">Còn lại (KH)</th>
              <th className="px-4 py-3 text-right">QR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {assets.map((a) => (
              <tr key={a.id} className="hover:bg-slate-800/40">
                <td className="px-4 py-3 font-mono text-xs text-emerald-400">{a.asset_code}</td>
                <td className="px-4 py-3 font-medium text-white">{a.name}</td>
                <td className="px-4 py-3 text-xs text-slate-300">{a.status_display}</td>
                <td className="px-4 py-3 text-xs text-slate-400">
                  {a.department_name || "—"} {a.assigned_to_name ? `• ${a.assigned_to_name}` : ""}
                </td>
                <td className="px-4 py-3 text-xs font-medium text-slate-200">
                  {Number(a.current_value).toLocaleString("vi-VN")} ₫
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => setQrAsset(a)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    QR
                  </button>
                </td>
              </tr>
            ))}
            {assets.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                  Chưa có tài sản nào phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {qrAsset && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 max-w-xs w-full space-y-4 text-center">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Mã QR Tài Sản</span>
              <button onClick={() => setQrAsset(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <QRCodeCard assetCode={qrAsset.asset_code} assetName={qrAsset.name} />
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreate}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-md w-full space-y-3"
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-white">Thêm tài sản mới</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Mã tài sản (vd: TS-001)"
              value={form.asset_code}
              onChange={(e) => setForm({ ...form, asset_code: e.target.value })}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              required
            />
            <input
              type="text"
              placeholder="Tên tài sản"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Ngày mua</label>
                <input
                  type="date"
                  value={form.purchase_date}
                  onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Số năm khấu hao</label>
                <input
                  type="number"
                  min={1}
                  value={form.useful_life_years}
                  onChange={(e) => setForm({ ...form, useful_life_years: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nguyên giá (VNĐ)</label>
              <input
                type="number"
                min={0}
                value={form.purchase_price}
                onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                required
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-500 text-xs font-semibold text-slate-950"
              >
                Lưu tài sản
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
