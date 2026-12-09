import React, { useState } from "react";

export type NavKey =
  | "dashboard"
  | "assets"
  | "handover"
  | "maintenance"
  | "reports"
  | "qr"
  | "audit";

interface TaskItem {
  id: string;
  title: string;
  tag: string;
  status: "Đang xử lý" | "Chờ kiểm" | "Hoàn tất";
  due: string;
}

const DEFAULT_TASKS: TaskItem[] = [
  {
    id: "NV-01",
    title: "Kiểm kê QR lô laptop & màn hình phòng Lab",
    tag: "Kiểm kê QR",
    status: "Đang xử lý",
    due: "Hôm nay",
  },
  {
    id: "NV-02",
    title: "Cập nhật khấu hao năm & đối chiếu nguyên giá tài sản",
    tag: "Khấu hao",
    status: "Chờ kiểm",
    due: "Tuần này",
  },
  {
    id: "NV-03",
    title: "Xác nhận phiếu cấp phát thiết bị & bàn giao người giữ",
    tag: "Cấp phát",
    status: "Hoàn tất",
    due: "Đã xong",
  },
];

const NAV_ITEMS: { key: NavKey; label: string; desc: string }[] = [
  { key: "dashboard", label: "Tổng quan", desc: "KPI & tiến độ" },
  { key: "assets", label: "Quản lý tài sản", desc: "Danh mục & khấu hao" },
  { key: "handover", label: "Cấp phát / Thu hồi", desc: "Bàn giao thiết bị" },
  { key: "maintenance", label: "Bảo trì & Nhắc lịch", desc: "Định kỳ & sửa chữa" },
  { key: "reports", label: "Báo cáo Excel / PDF", desc: "Xuất dữ liệu lọc" },
  { key: "qr", label: "Kiểm kê quét QR", desc: "Quét mã & đối soát" },
  { key: "audit", label: "Nhật ký thao tác", desc: "Lịch sử hệ thống" },
];

interface WorkspaceShellProps {
  activeTab?: NavKey;
  onSelectTab?: (tab: NavKey) => void;
  username?: string;
  onLogout?: () => void;
  children?: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  activeTab: controlledTab,
  onSelectTab,
  username = "admin",
  onLogout,
  children,
}) => {
  const [internalTab, setInternalTab] = useState<NavKey>("assets");
  const [tasks, setTasks] = useState<TaskItem[]>(DEFAULT_TASKS);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");

  const currentTab = controlledTab ?? internalTab;
  const handleTab = (k: NavKey) => {
    setInternalTab(k);
    onSelectTab?.(k);
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    setTasks((prev) => [
      {
        id: `NV-0${prev.length + 1}`,
        title,
        tag: NAV_ITEMS.find((n) => n.key === currentTab)?.label || "Nhiệm vụ",
        status: "Đang xử lý",
        due: "Hôm nay",
      },
      ...prev,
    ]);
    setNewTaskTitle("");
  };

  const toggleTaskStatus = (id: string) => {
    const order: TaskItem["status"][] = ["Chờ kiểm", "Đang xử lý", "Hoàn tất"];
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = order[(order.indexOf(t.status) + 1) % order.length];
        return { ...t, status: next, due: next === "Hoàn tất" ? "Đã xong" : t.due };
      })
    );
  };

  const visibleTasks = tasks.filter((t) =>
    filterStatus === "ALL" ? true : t.status === filterStatus
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* BÊN TRÁI: NỘI DUNG CHÍNH & NHIỆM VỤ */}
      <main className="flex-1 min-w-0 p-5 lg:p-7 space-y-6 order-1">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-sky-400 font-semibold">
              Duy Asset Hub • Không gian làm việc
            </p>
            <h1 className="text-2xl font-bold text-white mt-0.5">
              {NAV_ITEMS.find((n) => n.key === currentTab)?.label || "Quản lý tài sản"}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">Tất cả nhiệm vụ</option>
              <option value="Đang xử lý">Đang xử lý</option>
              <option value="Chờ kiểm">Chờ kiểm</option>
              <option value="Hoàn tất">Hoàn tất</option>
            </select>
          </div>
        </div>

        {/* 4 thẻ chỉ số gọn gàng */}
        <section className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Nhiệm vụ đang mở</div>
            <div className="text-2xl font-bold text-sky-400 mt-1">
              {tasks.filter((t) => t.status !== "Hoàn tất").length}
            </div>
            <div className="text-xs text-slate-500 mt-1">Cập nhật trực tiếp</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Đã hoàn tất</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">
              {tasks.filter((t) => t.status === "Hoàn tất").length}
            </div>
            <div className="text-xs text-slate-500 mt-1">Bấm trạng thái để đổi</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Chế độ kiểm kê</div>
            <div className="text-2xl font-bold text-amber-300 mt-1">QR Ready</div>
            <div className="text-xs text-slate-500 mt-1">Quét & đối soát nhanh</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Phiên làm việc</div>
            <div className="text-2xl font-bold text-indigo-300 mt-1">{username}</div>
            <div className="text-xs text-slate-500 mt-1">JWT kết nối ổn định</div>
          </div>
        </section>

        {/* Khu vực Nhiệm vụ & Việc cần làm ngay */}
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 lg:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Danh sách nhiệm vụ & đầu việc</h2>
              <p className="text-xs text-slate-400">
                Thêm đầu việc mới hoặc bấm vào nhãn trạng thái để chuyển tiến độ
              </p>
            </div>
          </div>

          <form onSubmit={addTask} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Nhập nhiệm vụ mới (VD: Kiểm tra mã QR máy in tầng 2)..."
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              className="bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition cursor-pointer"
            >
              + Thêm nhiệm vụ
            </button>
          </form>

          <div className="divide-y divide-slate-800/80">
            {visibleTasks.map((task) => {
              const badgeStyle =
                task.status === "Hoàn tất"
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : task.status === "Đang xử lý"
                  ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/30";

              return (
                <div
                  key={task.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">{task.id}</span>
                      <span className="text-xs px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                        {task.tag}
                      </span>
                      <span className="text-xs text-slate-500">• {task.due}</span>
                    </div>
                    <p
                      className={`text-sm font-medium mt-1 ${
                        task.status === "Hoàn tất"
                          ? "line-through text-slate-500"
                          : "text-slate-100"
                      }`}
                    >
                      {task.title}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleTaskStatus(task.id)}
                    className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition cursor-pointer ${badgeStyle}`}
                  >
                    {task.status}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Nội dung trang hiện tại */}
        {children ? (
          <section className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 lg:p-5">
            {children}
          </section>
        ) : null}
      </main>

      {/* BÊN PHẢI: THANH CHỨC NĂNG */}
      <aside className="w-full lg:w-72 xl:w-80 shrink-0 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 p-4 lg:p-5 flex flex-col justify-between order-2">
        <div className="space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <div className="text-base font-bold text-white tracking-tight">Duy Asset Hub</div>
              <div className="text-xs text-slate-400">Thanh chức năng</div>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              Online
            </span>
          </div>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const active = item.key === currentTab;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleTab(item.key)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
                    active
                      ? "bg-sky-600/20 border-sky-500/50 text-white"
                      : "bg-slate-950/40 border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="text-[11px] text-slate-400">{item.desc}</div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-5 mt-6 border-t border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>Tài khoản</span>
            <span className="font-semibold text-slate-200">{username}</span>
          </div>
          {onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-sm font-medium transition cursor-pointer"
            >
              Đăng xuất
            </button>
          ) : null}
        </div>
      </aside>
    </div>
  );
};
