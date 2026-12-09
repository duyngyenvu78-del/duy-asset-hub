import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Package, Wallet, TrendingDown, AlertTriangle } from "lucide-react";
import { api } from "../api/client";

interface DashboardData {
  total_assets: number;
  total_purchase_value: string;
  total_current_value: string;
  by_status: { status: string; count: number }[];
  by_department: { department__name: string | null; count: number; value: string }[];
  expiring_warranty: { id: number; asset_code: string; name: string; warranty_expiry: string }[];
}

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444"];

const formatVND = (val: string | number) =>
  `${Number(val || 0).toLocaleString("vi-VN")} ₫`;

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    api.get("/dashboard/").then((res) => setData(res.data)).catch(() => {});
  }, []);

  if (!data) {
    return <div className="p-6 text-sm text-slate-400">Đang tải dữ liệu tổng quan...</div>;
  }

  const deptChartData = data.by_department.map((d) => ({
    name: d.department__name || "Chưa phân phòng",
    count: d.count,
  }));

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-white">Tổng quan tài sản</h2>
          <p className="text-xs text-slate-400">Số liệu thời gian thực từ PostgreSQL & khấu hao tự động</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Tổng số tài sản</p>
            <p className="text-2xl font-bold text-white mt-1.5">{data.total_assets}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-blue-500/15 text-blue-400">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Tổng nguyên giá</p>
            <p className="text-2xl font-bold text-white mt-1.5">{formatVND(data.total_purchase_value)}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-800 text-slate-300">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Giá trị còn lại (sau khấu hao)</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1.5">{formatVND(data.total_current_value)}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-500/15 text-emerald-400">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Số lượng tài sản theo phòng ban</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChartData}>
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    color: "#f8fafc",
                    borderRadius: "8px",
                  }}
                />
                <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Tỷ trọng theo trạng thái</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.by_status} dataKey="count" nameKey="status" outerRadius={86} label>
                  {data.by_status.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    color: "#f8fafc",
                    borderRadius: "8px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm mb-3">
          <AlertTriangle className="w-4 h-4" />
          <span>Cảnh báo sắp hết bảo hành (30 ngày tới)</span>
        </div>
        {data.expiring_warranty.length === 0 ? (
          <p className="text-xs text-slate-400">Hiện không có tài sản nào sắp hết bảo hành.</p>
        ) : (
          <div className="divide-y divide-slate-800 text-sm">
            {data.expiring_warranty.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs bg-slate-800 text-slate-200 px-2 py-0.5 rounded mr-2">
                    {item.asset_code}
                  </span>
                  <span className="text-slate-200">{item.name}</span>
                </div>
                <span className="text-xs font-medium text-amber-400">Hết hạn: {item.warranty_expiry}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
