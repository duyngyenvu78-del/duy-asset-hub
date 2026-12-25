import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import {
  Activity, AlertTriangle, ArrowDownUp, BarChart3, Bell, Boxes, BriefcaseBusiness,
  Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck,
  Download, FileText, LayoutDashboard, LogOut, Menu, Moon, MoreHorizontal, Upload,
  Package, Plus, Printer, Search, Settings2, ShieldCheck, Sun, Tag, Wrench, X,
} from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { QRCodeCanvas } from "qrcode.react";
import { AuthScreen, type SavedAccount } from "./components/AuthScreen";
import { CustomerSupportAi } from "./components/CustomerSupportAi";
import { ActivityLogsPanel } from "./components/ActivityLogsPanel";
import { InventoryPanel } from "./components/InventoryPanel";
import { MaintenancePanel } from "./components/MaintenancePanel";
import { HandoverPanel } from "./components/HandoverPanel";
import { PermissionsPanel } from "./components/PermissionsPanel";
import { ProfileDrawer } from "./components/ProfileDrawer";
import { ReportChartsView } from "./components/ReportChartsView";
import { StoreProvider, useOptions, useStore, type AssetInput } from "./data/store";
import { accumulatedDep, deptOf, depreciated, fmtDate, fmtNum, fmtVnd, hasHolder, isOverdue, remaining, rowTotal, statusOf, warrantyState } from "./domain/calc";
import { downloadCsv, parseCsv, toIsoDate } from "./domain/csv";
import { ALL_STATUSES, NO_HOLDER, TICKET_TYPES, type Account, type Asset, type AssetStatus, type LogEntry, type TicketState } from "./domain/types";
import "./enterprise.css";

type PageKey = "overview" | "assets" | "handover" | "maintenance" | "inventory" | "reports" | "logs" | "catalog" | "permissions";
type ProfileTab = "info" | "security" | "activity";

const navigation: { group: string; links: { key: PageKey; label: string; icon: typeof LayoutDashboard }[] }[] = [
  { group: "TỔNG QUAN", links: [{ key: "overview", label: "Tổng quan", icon: LayoutDashboard }] },
  { group: "NGHIỆP VỤ", links: [
    { key: "assets", label: "Tài sản", icon: Package },
    { key: "handover", label: "Cấp phát", icon: BriefcaseBusiness },
    { key: "maintenance", label: "Bảo trì", icon: Wrench },
    { key: "inventory", label: "Kiểm kê", icon: ClipboardCheck },
  ] },
  { group: "PHÂN TÍCH", links: [
    { key: "reports", label: "Báo cáo", icon: BarChart3 },
    { key: "logs", label: "Nhật ký", icon: Activity },
  ] },
  { group: "HỆ THỐNG", links: [
    { key: "catalog", label: "Danh mục", icon: Tag },
    { key: "permissions", label: "Phân quyền", icon: ShieldCheck },
  ] },
];

const statusClass: Record<AssetStatus, string> = {
  "Đang sử dụng": "status-active",
  "Trong kho": "status-stock",
  "Bảo trì": "status-maintenance",
  "Đã thanh lý": "status-retired",
  "Hỏng": "status-damaged",
  "Mất": "status-damaged",
};
const statusColors: Record<AssetStatus, string> = {
  "Đang sử dụng": "#10b981", "Trong kho": "#0ea5e9", "Bảo trì": "#f59e0b",
  "Đã thanh lý": "#f43f5e", "Hỏng": "#64748b", "Mất": "#64748b",
};
const initialForm = (): AssetInput => ({
  code: "", name: "", category: "Thiết bị", purchaseYear: new Date().getFullYear(), lifeYears: 5,
  status: "Trong kho", location: "Kho B1", holder: NO_HOLDER, quantity: 1, unitPrice: 0,
  note: "", specs: "", invoiceNo: "", warrantyUntil: "", serial: "",
  brand: "", model: "", supplier: "", purchaseDate: "", salvageValue: 0, department: "",
});

function readSavedUser(): SavedAccount | null {
  try {
    const raw = localStorage.getItem("duy_asset_hub_current_user_v1") || localStorage.getItem("currentUser") || localStorage.getItem("authUser");
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== "object" || !("username" in parsed)) return null;
    const account = parsed as SavedAccount;
    return { ...account, username: String(account.username), fullName: account.fullName || account.username, role: account.role === "admin" ? "admin" : "staff" };
  } catch {
    return null;
  }
}

function StatusBadge({ status }: { status: AssetStatus }) {
  return <span className={`status-badge ${statusClass[status]}`}><i />{status}</span>;
}

function AppContent({ onLogout, onUserUpdated }: { onLogout: () => void; onUserUpdated: (account: Account) => void }) {
  const store = useStore();
  const options = useOptions();
  const [page, setPage] = useState<PageKey>("overview");
  const [dark, setDark] = useState(() => localStorage.getItem("duy-asset-hub-theme-v1") === "dark");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [accountMenuAnchor, setAccountMenuAnchor] = useState<"sidebar" | "topbar" | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileTab | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [editor, setEditor] = useState<AssetInput | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterDepartment, setFilterDepartment] = useState("ALL");
  const [filterLocation, setFilterLocation] = useState("ALL");
  const [filterWarranty, setFilterWarranty] = useState("ALL");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [sortKey, setSortKey] = useState<"name" | "code" | "value" | "status">("code");
  const [sortAsc, setSortAsc] = useState(true);
  const [pageNo, setPageNo] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<AssetStatus>("Đang sử dụng");
  const [printIds, setPrintIds] = useState<string[] | null>(null);
  const [toast, setToast] = useState("");
  const [toastError, setToastError] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("duy-asset-hub-theme-v1", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    const onKeys = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setGlobalSearchOpen(true);
      }
      if (event.key === "Escape") {
        setGlobalSearchOpen(false);
        setAlertsOpen(false);
        setAccountMenuAnchor(null);
        setHelpOpen(false);
        setPrintIds(null);
        setSelectedAsset(null);
      }
    };
    window.addEventListener("keydown", onKeys);
    return () => window.removeEventListener("keydown", onKeys);
  }, []);

  useEffect(() => {
    if (!accountMenuAnchor) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest(".user-account-wrap, .account-topbar-anchor")) return;
      setAccountMenuAnchor(null);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [accountMenuAnchor]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const alerts = useMemo(() => {
    const warranty = store.assets.filter((asset) => ["expired", "soon"].includes(warrantyState(asset.warrantyUntil) || ""));
    const overdue = store.assets.filter((asset) => isOverdue(asset.dueDate));
    const maintenance = store.tickets.filter((ticket) => ticket.state === "Chờ xử lý" || ticket.state === "Đang sửa chữa");
    return [
      ...warranty.map((asset) => `${asset.code}: ${warrantyState(asset.warrantyUntil) === "expired" ? "đã hết" : "sắp hết"} bảo hành`),
      ...overdue.map((asset) => `${asset.code}: đã quá hạn bàn giao`),
      ...maintenance.map((ticket) => `${ticket.no}: ${ticket.state} — ${ticket.name}`),
    ];
  }, [store.assets, store.tickets]);

  const filteredAssets = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("vi");
    const filtered = store.assets.filter((asset) => {
      const warranty = warrantyState(asset.warrantyUntil);
      return (!needle || [asset.code, asset.name, asset.serial, asset.holder, asset.category].some((value) => value?.toLocaleLowerCase("vi").includes(needle))) &&
        (filterStatus === "ALL" || statusOf(asset) === filterStatus) &&
        (filterCategory === "ALL" || asset.category === filterCategory) &&
        (filterDepartment === "ALL" || deptOf(asset) === filterDepartment) &&
        (filterLocation === "ALL" || asset.location === filterLocation) &&
        (filterWarranty === "ALL" || (filterWarranty === "none" ? !asset.warrantyUntil : filterWarranty === warranty));
    });
    return filtered.sort((a, b) => {
      const cmp = sortKey === "value" ? remaining(a) - remaining(b) :
        sortKey === "status" ? statusOf(a).localeCompare(statusOf(b), "vi") :
        sortKey === "name" ? a.name.localeCompare(b.name, "vi") : a.code.localeCompare(b.code, "vi");
      return sortAsc ? cmp : -cmp;
    });
  }, [store.assets, search, filterStatus, filterCategory, filterDepartment, filterLocation, filterWarranty, sortKey, sortAsc]);
  const pageCount = Math.max(1, Math.ceil(filteredAssets.length / pageSize));
  const visibleAssets = filteredAssets.slice((pageNo - 1) * pageSize, pageNo * pageSize);

  const stats = useMemo(() => {
    const quantities = store.assets.reduce((sum, asset) => sum + Math.max(0, asset.quantity), 0);
    const gross = store.assets.reduce((sum, asset) => sum + rowTotal(asset), 0);
    const depreciation = store.assets.reduce((sum, asset) => sum + depreciated(asset), 0);
    const net = store.assets.reduce((sum, asset) => sum + remaining(asset), 0);
    const statusCounts = [
      { name: "Đang sử dụng", count: store.assets.filter((asset) => statusOf(asset) === "Đang sử dụng").length, color: statusColors["Đang sử dụng"] },
      { name: "Trong kho", count: store.assets.filter((asset) => statusOf(asset) === "Trong kho").length, color: statusColors["Trong kho"] },
      { name: "Bảo trì", count: store.assets.filter((asset) => statusOf(asset) === "Bảo trì").length, color: statusColors["Bảo trì"] },
      { name: "Thanh lý", count: store.assets.filter((asset) => ["Đã thanh lý", "Hỏng", "Mất"].includes(statusOf(asset))).length, color: statusColors["Đã thanh lý"] },
    ];
    const deptMap = new Map<string, { count: number; value: number }>();
    for (const asset of store.assets) {
      const name = asset.department?.trim() || "Chưa phân bổ";
      const current = deptMap.get(name) || { count: 0, value: 0 };
      deptMap.set(name, { count: current.count + asset.quantity, value: current.value + remaining(asset) });
    }
    const departments = [...deptMap.entries()].map(([name, value]) => ({ name, ...value })).sort((a, b) => b.value - a.value).slice(0, 7);
    return { quantities, gross, depreciation, net, statusCounts, departments };
  }, [store.assets]);

  const recentLogs = store.logs.slice(0, 6);
  const assetCount = store.assets.length;
  const activePage = navigation.flatMap((group) => group.links).find((link) => link.key === page);
  const pageTitle = activePage?.label || "Tổng quan";

  const showToast = (message: string) => {
    setToastError(false);
    setToast(message);
  };
  const showProfileNotice = (message: string, isError = false) => {
    setToastError(isError);
    setToast(message);
  };
  const openProfile = (tab: ProfileTab) => {
    setAccountMenuAnchor(null);
    setProfileTab(tab);
  };
  const accountMenu = (anchor: "sidebar" | "topbar") => (
    <div className={`account-popover ${anchor === "topbar" ? "account-popover-topbar" : ""}`}>
      <div className="account-popover-header">
        <div className="account-menu-avatar" style={{ backgroundColor: store.user.avatarColor || "#2563eb" }}>{store.user.avatarInitial?.trim() || store.user.fullName.slice(0, 1).toLocaleUpperCase("vi")}</div>
        <div className="account-menu-identity"><b>{store.user.fullName}</b><span>{store.user.email || store.user.username}</span></div>
        <span className={`role-badge ${store.user.role === "admin" ? "role-badge-admin" : ""}`}>{store.user.role.toUpperCase()}</span>
      </div>
      <button className="account-menu-item" onClick={() => openProfile("info")}><span className="account-menu-icon"><BriefcaseBusiness size={16} /></span><span><b>Hồ sơ cá nhân</b><small>Thông tin và avatar</small></span></button>
      <button className="account-menu-item" onClick={() => openProfile("security")}><span className="account-menu-icon"><ShieldCheck size={16} /></span><span><b>Đổi mật khẩu</b><small>Cập nhật thông tin đăng nhập</small></span></button>
      <button className="account-menu-item" onClick={() => { setDark((value) => !value); setAccountMenuAnchor(null); }}><span className="account-menu-icon">{dark ? <Sun size={16} /> : <Moon size={16} />}</span><span><b>Giao diện {dark ? "Sáng" : "Tối"}</b><small>Đổi nhanh chế độ hiển thị</small></span></button>
      <button className="account-menu-item" onClick={() => { setAccountMenuAnchor(null); if (store.isAdmin) setPage("permissions"); else openProfile("activity"); }}><span className="account-menu-icon"><ShieldCheck size={16} /></span><span><b>Quyền hạn & vai trò</b><small>{store.isAdmin ? "Mở màn Phân quyền" : "Xem quyền STAFF của bạn"}</small></span></button>
      <button className="account-menu-item" onClick={() => { setAccountMenuAnchor(null); setHelpOpen(true); }}><span className="account-menu-icon"><CircleHelp size={16} /></span><span><b>Phím tắt & trợ giúp</b><small>Tìm kiếm nhanh bằng Ctrl+K</small></span></button>
      <div className="account-menu-divider" />
      <button className="account-menu-logout" onClick={onLogout}><LogOut size={16} />Đăng xuất</button>
    </div>
  );
  const openNewAsset = () => {
    setEditingId(undefined);
    setEditor(initialForm());
  };
  const openEditAsset = (asset: Asset) => {
    const { id: _id, retired: _retired, depreciated2026: _dep, checked: _checked, ...fields } = asset;
    setEditingId(asset.id);
    setEditor({ ...initialForm(), ...fields, status: statusOf(asset) });
  };
  const saveAsset = (event: FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    const result = store.saveAsset(editor, editingId);
    if (result.error) {
      showToast(result.error);
      return;
    }
    setEditor(null);
    setSelectedAsset(result.id ? store.assets.find((asset) => asset.id === result.id) || null : null);
    showToast(editingId ? "Đã cập nhật tài sản." : "Đã thêm tài sản.");
  };
  const toggleSelection = (id: string) => setSelectedIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  const exportAssets = (assets: Asset[]) => {
    downloadCsv("duy-asset-hub-tai-san.csv", [
      ["Mã tài sản", "Tên", "Danh mục", "Trạng thái", "Phòng ban", "Vị trí", "Người giữ", "Số lượng", "Đơn giá", "Nguyên giá", "Khấu hao", "Giá trị còn lại", "Hạn bảo hành"],
      ...assets.map((asset) => [asset.code, asset.name, asset.category, statusOf(asset), deptOf(asset), asset.location, asset.holder, asset.quantity, asset.unitPrice, rowTotal(asset), depreciated(asset), remaining(asset), asset.warrantyUntil || ""]),
    ]);
    store.logExport(`Xuất CSV ${assets.length} tài sản`);
    showToast(`Đã xuất ${assets.length} tài sản dạng CSV UTF-8.`);
  };
  const importAssets = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file || !store.isAdmin) return;
    let rows: string[][];
    try {
      rows = parseCsv(await file.text());
    } catch (error) {
      showToast(`Không đọc được tệp CSV: ${error instanceof Error ? error.message : "lỗi không xác định"}`);
      return;
    }
    if (rows.length < 2) {
      showToast("Tệp CSV cần có dòng tiêu đề và ít nhất một dòng dữ liệu.");
      return;
    }
    const normalizeHeader = (value: string) => value.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").trim();
    const headers = rows[0].map(normalizeHeader);
    const patches = new Map<string, Omit<Partial<Asset>, "status"> & { status?: AssetStatus }>();
    const numberFrom = (value: string) => {
      const clean = value.replace(/[^\d-]/g, "");
      return clean ? Number(clean) : undefined;
    };
    for (const row of rows.slice(1)) {
      const get = (...names: string[]) => {
        const index = headers.findIndex((header) => names.some((name) => header === normalizeHeader(name)));
        return index >= 0 ? row[index] || "" : "";
      };
      const key = (get("code", "id", "ma tai san", "ma ts")).toLocaleLowerCase();
      if (!key) continue;
      const patch: Omit<Partial<Asset>, "status"> & { status?: AssetStatus } = {};
      const status = get("status", "trang thai");
      if (ALL_STATUSES.includes(status as AssetStatus)) patch.status = status as AssetStatus;
      const stringFields: [keyof Asset, string[]][] = [
        ["name", ["name", "ten tai san", "ten"]],
        ["category", ["category", "danh muc"]],
        ["location", ["location", "vi tri"]],
        ["holder", ["holder", "nguoi giu"]],
        ["department", ["department", "phong ban"]],
        ["serial", ["serial", "serial number"]],
        ["brand", ["brand", "hang"]],
        ["model", ["model"]],
        ["supplier", ["supplier", "nha cung cap"]],
        ["invoiceNo", ["invoiceNo", "so hoa don"]],
        ["specs", ["specs", "thong so"]],
        ["note", ["note", "ghi chu"]],
      ];
      for (const [field, names] of stringFields) {
        const value = get(...names);
        if (value) Object.assign(patch, { [field]: value });
      }
      const numberFields: [keyof Asset, string[]][] = [
        ["quantity", ["quantity", "so luong", "sl"]],
        ["unitPrice", ["unitPrice", "don gia"]],
        ["purchaseYear", ["purchaseYear", "nam mua"]],
        ["lifeYears", ["lifeYears", "useful_life_years", "thoi gian khau hao"]],
        ["salvageValue", ["salvageValue", "gia tri thanh ly"]],
      ];
      for (const [field, names] of numberFields) {
        const value = numberFrom(get(...names));
        if (value !== undefined) Object.assign(patch, { [field]: value });
      }
      const warranty = toIsoDate(get("warrantyUntil", "warranty_until", "han bao hanh"));
      const purchase = toIsoDate(get("purchaseDate", "purchase_date", "ngay mua"));
      const due = toIsoDate(get("dueDate", "due_date", "han ban giao"));
      if (warranty) patch.warrantyUntil = warranty;
      if (purchase) patch.purchaseDate = purchase;
      if (due) patch.dueDate = due;
      patches.set(key, patch);
    }
    const matchCount = store.assets.filter((asset) => patches.has(asset.code.toLocaleLowerCase()) || patches.has(asset.id.toLocaleLowerCase())).length;
    if (!matchCount) {
      showToast("Không có mã hoặc ID tài sản trong tệp khớp với danh mục.");
      return;
    }
    if (!window.confirm(`Cập nhật ${matchCount} tài sản từ tệp "${file.name}"?`)) return;
    store.importAssets(patches, file.name);
    showToast(`Đã nhập dữ liệu CSV cho ${matchCount} tài sản.`);
  };
  const printSelected = () => setPrintIds(selectedIds);
  const deleteAsset = (asset: Asset) => {
    if (!store.isAdmin || !window.confirm(`Xóa tài sản ${asset.code} — ${asset.name}?`)) return;
    store.deleteAsset(asset.id);
    setSelectedAsset(null);
    showToast(`Đã xóa tài sản ${asset.code}.`);
  };
  const saveBulkStatus = () => {
    if (!selectedIds.length || !store.isAdmin) return;
    store.setStatus(selectedIds, bulkStatus);
    setSelectedIds([]);
    showToast(`Đã cập nhật trạng thái ${selectedIds.length} tài sản.`);
  };

  const aiContext = () => {
    const lines = store.assets.slice(0, 80).map((asset) =>
      `${asset.code} | ${asset.name} | ${statusOf(asset)} | SL ${asset.quantity} | ${fmtVnd(remaining(asset))} | ${deptOf(asset) || asset.location}`,
    );
    return `Duy Asset Hub. Danh mục có ${assetCount} mã, ${stats.quantities} đơn vị; nguyên giá ${fmtVnd(stats.gross)}, khấu hao ${fmtVnd(stats.depreciation)}, giá trị còn lại ${fmtVnd(stats.net)}. Cảnh báo hiện tại: ${alerts.length}. Tài sản:\n${lines.join("\n")}`;
  };

  return (
    <div className={`app-layout ${collapsed ? "sidebar-collapsed" : ""}`}>
      {mobileNav && <button className="mobile-backdrop" aria-label="Đóng menu" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><Boxes size={20} /></div>
          {!collapsed && <div className="brand-text"><strong>Duy Asset Hub</strong><span>Enterprise Ops</span></div>}
          <button className="icon-btn sidebar-toggle" aria-label="Thu gọn menu" onClick={() => setCollapsed((value) => !value)}><ChevronLeft size={17} /></button>
          <button className="icon-btn mobile-close" aria-label="Đóng menu" onClick={() => setMobileNav(false)}><X size={18} /></button>
        </div>
        <div className="workspace-switch"><span className="workspace-avatar">DA</span>{!collapsed && <><span><b>Doanh nghiệp</b><small>Không gian làm việc</small></span><ChevronDown size={15} /></>}</div>
        <nav className="side-nav">
          {navigation.map((group) => <div className="nav-group" key={group.group}>
            {!collapsed && <div className="nav-heading">{group.group}</div>}
            {group.links.map(({ key, label, icon: Icon }) => <button key={key} className={`nav-link ${page === key ? "selected" : ""}`} title={collapsed ? label : undefined} onClick={() => { setPage(key); setMobileNav(false); }}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>{key === "assets" && !collapsed && <span className="nav-count">{assetCount}</span>}
            </button>)}
          </div>)}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-link" title={collapsed ? "Trợ giúp" : undefined} onClick={() => setPage("permissions")}><CircleHelp size={18} /><span>Trợ giúp & quyền</span></button>
            <div className="user-account-wrap">
              <button className="user-block" title={collapsed ? `${store.user.fullName} · ${store.user.role.toUpperCase()}` : undefined} aria-haspopup="menu" aria-expanded={accountMenuAnchor === "sidebar"} onClick={() => setAccountMenuAnchor((current) => current === "sidebar" ? null : "sidebar")}>
                <span className="user-avatar" style={{ backgroundColor: store.user.avatarColor || "#dbeafe", color: store.user.avatarColor ? "#fff" : "#1e40af" }}>{store.user.avatarInitial?.trim() || store.user.fullName.slice(0, 1).toLocaleUpperCase("vi")}</span>
                {!collapsed && <span className="user-info"><b>{store.user.fullName}</b><span>{store.user.role.toUpperCase()} · {store.user.email || store.user.username}</span></span>}
                {!collapsed && <ChevronDown size={15} />}
              </button>
              {accountMenuAnchor === "sidebar" && accountMenu("sidebar")}
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button className="icon-btn mobile-menu" aria-label="Mở menu" onClick={() => setMobileNav(true)}><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Không gian làm việc</span><ChevronRight size={14} /><b>{pageTitle}</b></div>
          <div className="topbar-actions">
            <button className="global-search-trigger" onClick={() => setGlobalSearchOpen(true)}><Search size={16} /><span>Tìm kiếm</span><kbd>Ctrl K</kbd></button>
            <div className="popover-anchor">
              <button className={`icon-btn alert-trigger ${alerts.length ? "has-alert" : ""}`} aria-label="Cảnh báo" onClick={() => setAlertsOpen((value) => !value)}><Bell size={18} />{alerts.length > 0 && <span className="alert-count">{alerts.length}</span>}</button>
              {alertsOpen && <div className="alerts-popover"><div className="popover-title"><b>Cảnh báo cần chú ý</b><button className="icon-btn" onClick={() => setAlertsOpen(false)}><X size={15} /></button></div>{alerts.length ? alerts.slice(0, 8).map((message, index) => <div className="alert-row" key={`${message}-${index}`}><AlertTriangle size={15} /><span>{message}</span></div>) : <div className="empty-note">Không có cảnh báo đang mở.</div>}</div>}
            </div>
            <button className="theme-toggle" aria-label={dark ? "Chuyển sang Light Mode" : "Chuyển sang Dark Mode"} onClick={() => setDark((value) => !value)}>{dark ? <Sun size={16} /> : <Moon size={16} />}<span>{dark ? "Light" : "Dark"}</span></button>
            <div className="popover-anchor account-topbar-anchor">
              <button className="topbar-account-button" title="Tài khoản cá nhân" aria-label="Mở menu tài khoản" aria-haspopup="menu" aria-expanded={accountMenuAnchor === "topbar"} onClick={() => setAccountMenuAnchor((current) => current === "topbar" ? null : "topbar")}><span className="user-avatar" style={{ backgroundColor: store.user.avatarColor || "#dbeafe", color: store.user.avatarColor ? "#fff" : "#1e40af" }}>{store.user.avatarInitial?.trim() || store.user.fullName.slice(0, 1).toLocaleUpperCase("vi")}</span></button>
              {accountMenuAnchor === "topbar" && accountMenu("topbar")}
            </div>
            <button className="assistant-trigger" onClick={() => window.dispatchEvent(new Event("duy-ai-open"))}><Activity size={16} /><span>Trợ lý AI</span></button>
          </div>
        </header>

        <main className="page-content">
          {page === "overview" && <DashboardPage stats={stats} assets={store.assets} logs={recentLogs} onNavigate={setPage} onSelectAsset={setSelectedAsset} />}
          {page === "assets" && <section className="page-section">
            <PageHeading eyebrow="DANH MỤC TÀI SẢN" title="Quản lý tài sản" subtitle="Theo dõi hồ sơ, trạng thái và giá trị tài sản trên toàn doanh nghiệp." actions={<>
              <button className="button button-secondary" onClick={() => exportAssets(filteredAssets)}><Download size={16} />Xuất CSV</button>
              {store.isAdmin && <><input ref={importInput} className="hidden-input" type="file" accept=".csv,text/csv" onChange={importAssets} /><button className="button button-secondary" onClick={() => importInput.current?.click()}><Upload size={16} />Nhập CSV</button></>}
              {store.isAdmin && <button className="button button-primary" onClick={openNewAsset}><Plus size={16} />Thêm tài sản</button>}
            </>} />
            <div className="asset-controls">
              <label className="search-field"><Search size={16} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPageNo(1); }} placeholder="Tìm mã, tên, serial, người giữ..." /></label>
              <select value={filterStatus} onChange={(event) => { setFilterStatus(event.target.value); setPageNo(1); }}><option value="ALL">Mọi trạng thái</option>{ALL_STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
              <select value={filterCategory} onChange={(event) => { setFilterCategory(event.target.value); setPageNo(1); }}><option value="ALL">Mọi danh mục</option>{options.categories.map((value) => <option key={value}>{value}</option>)}</select>
              <select value={filterDepartment} onChange={(event) => { setFilterDepartment(event.target.value); setPageNo(1); }}><option value="ALL">Mọi phòng ban</option>{options.departments.map((value) => <option key={value}>{value}</option>)}</select>
              <select value={filterLocation} onChange={(event) => { setFilterLocation(event.target.value); setPageNo(1); }}><option value="ALL">Mọi vị trí</option>{options.locations.map((value) => <option key={value}>{value}</option>)}</select>
              <select value={filterWarranty} onChange={(event) => { setFilterWarranty(event.target.value); setPageNo(1); }}><option value="ALL">Mọi bảo hành</option><option value="soon">Sắp hết hạn</option><option value="expired">Đã hết hạn</option><option value="none">Không có hạn</option></select>
              <div className="view-switch"><button className={viewMode === "table" ? "active" : ""} onClick={() => setViewMode("table")} title="Dạng bảng"><FileText size={16} /></button><button className={viewMode === "cards" ? "active" : ""} onClick={() => setViewMode("cards")} title="Dạng thẻ"><Boxes size={16} /></button></div>
            </div>
            {selectedIds.length > 0 && <div className="bulk-toolbar"><b>{selectedIds.length} đã chọn</b><button className="button button-secondary button-small" onClick={printSelected}><Printer size={15} />In tem QR</button><button className="button button-secondary button-small" onClick={() => exportAssets(store.assets.filter((asset) => selectedIds.includes(asset.id)))}><Download size={15} />Xuất lựa chọn</button>{store.isAdmin && <><select value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value as AssetStatus)}>{ALL_STATUSES.map((status) => <option key={status}>{status}</option>)}</select><button className="button button-primary button-small" onClick={saveBulkStatus}><Check size={15} />Đổi trạng thái</button></>}<button className="icon-btn" onClick={() => setSelectedIds([])} title="Bỏ chọn"><X size={16} /></button></div>}
            {viewMode === "table" ? <div className="table-card"><div className="table-scroll"><table className="asset-table"><thead><tr>
              <th><input type="checkbox" aria-label="Chọn tất cả" checked={visibleAssets.length > 0 && visibleAssets.every((asset) => selectedIds.includes(asset.id))} onChange={(event) => setSelectedIds(event.target.checked ? [...new Set([...selectedIds, ...visibleAssets.map((asset) => asset.id)])] : selectedIds.filter((id) => !visibleAssets.some((asset) => asset.id === id)))} /></th>
              <SortableHeader label="Mã tài sản" sortKey="code" current={sortKey} asc={sortAsc} onSort={(key) => { setSortAsc(key === sortKey ? !sortAsc : true); setSortKey(key); }} />
              <SortableHeader label="Tài sản" sortKey="name" current={sortKey} asc={sortAsc} onSort={(key) => { setSortAsc(key === sortKey ? !sortAsc : true); setSortKey(key); }} />
              <th>Trạng thái</th><th>Phòng ban / Vị trí</th><th className="align-right">SL</th><SortableHeader label="Giá trị ròng" sortKey="value" current={sortKey} asc={sortAsc} onSort={(key) => { setSortAsc(key === sortKey ? !sortAsc : true); setSortKey(key); }} /><th></th>
            </tr></thead><tbody>{visibleAssets.map((asset) => <AssetRow key={asset.id} asset={asset} checked={selectedIds.includes(asset.id)} onCheck={() => toggleSelection(asset.id)} onOpen={() => setSelectedAsset(asset)} />)}
              {!visibleAssets.length && <tr><td colSpan={8}><div className="empty-state"><Package size={24} /><b>Không tìm thấy tài sản phù hợp</b><span>Hãy thử thay đổi bộ lọc hoặc từ khóa.</span></div></td></tr>}
            </tbody></table></div><Pagination page={pageNo} pageCount={pageCount} size={pageSize} count={filteredAssets.length} onPage={setPageNo} onSize={(size) => { setPageSize(size); setPageNo(1); }} /></div> :
              <div className="asset-card-grid">{visibleAssets.map((asset) => <AssetCard key={asset.id} asset={asset} checked={selectedIds.includes(asset.id)} onCheck={() => toggleSelection(asset.id)} onOpen={() => setSelectedAsset(asset)} />)}{!visibleAssets.length && <div className="empty-state"><Package size={24} /><b>Không tìm thấy tài sản phù hợp</b></div>}<Pagination page={pageNo} pageCount={pageCount} size={pageSize} count={filteredAssets.length} onPage={setPageNo} onSize={(size) => { setPageSize(size); setPageNo(1); }} /></div>}
          </section>}
          {page === "handover" && <ModulePage title="Cấp phát & thu hồi" eyebrow="NGHIỆP VỤ" subtitle="Theo dõi bàn giao tài sản và người đang sử dụng."><HandoverModule /></ModulePage>}
          {page === "maintenance" && <ModulePage title="Bảo trì tài sản" eyebrow="NGHIỆP VỤ" subtitle="Lịch bảo dưỡng và phiếu xử lý sự cố."><MaintenanceModule /></ModulePage>}
          {page === "inventory" && <ModulePage title="Kiểm kê tài sản" eyebrow="NGHIỆP VỤ" subtitle="Đối chiếu hiện trạng và ghi nhận mã quét."><InventoryModule /></ModulePage>}
          {page === "reports" && <ModulePage title="Báo cáo danh mục" eyebrow="PHÂN TÍCH" subtitle="Phân tích số lượng, phân bổ và giá trị tài sản."><ReportModule onExport={() => exportAssets(store.assets)} /></ModulePage>}
          {page === "logs" && <ModulePage title="Nhật ký hoạt động" eyebrow="PHÂN TÍCH" subtitle="Lịch sử thao tác được ghi nhận từ dữ liệu thực."><LogsModule logs={store.logs} /></ModulePage>}
          {page === "catalog" && <ModulePage title="Danh mục hệ thống" eyebrow="HỆ THỐNG" subtitle="Quản lý danh mục, phòng ban, vị trí và nhà cung cấp."><CatalogModule /></ModulePage>}
          {page === "permissions" && <ModulePage title="Tài khoản & phân quyền" eyebrow="HỆ THỐNG" subtitle="Vai trò ADMIN/STAFF và phạm vi thao tác hiện tại."><PermissionsPage /></ModulePage>}
        </main>
      </div>

      <CustomerSupportAi getContext={aiContext} />
      {profileTab && <ProfileDrawer account={store.user} logs={store.logs} activeTab={profileTab} dark={dark} onThemeToggle={() => setDark((value) => !value)} onUserUpdated={onUserUpdated} onLogout={onLogout} onClose={() => setProfileTab(null)} onNotice={showProfileNotice} />}
      {helpOpen && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false); }}><section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title"><div className="popover-title"><b id="help-title">Phím tắt & trợ giúp</b><button className="icon-btn" onClick={() => setHelpOpen(false)} aria-label="Đóng trợ giúp"><X size={16} /></button></div><p><kbd>Ctrl</kbd> + <kbd>K</kbd> mở tìm kiếm nhanh tài sản. Nhấn <kbd>Esc</kbd> để đóng hộp thoại hoặc menu đang mở.</p><button className="button button-primary" onClick={() => { setHelpOpen(false); setGlobalSearchOpen(true); }}>Mở tìm kiếm nhanh</button></section></div>}
      {globalSearchOpen && <div className="overlay search-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setGlobalSearchOpen(false); }}><div className="global-search-modal"><label className="search-field"><Search size={18} /><input autoFocus value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} placeholder="Tìm tài sản theo mã, tên hoặc serial..." onKeyDown={(event) => { if (event.key === "Enter") { setSearch(globalSearch); setPage("assets"); setGlobalSearchOpen(false); } }} /><kbd>ESC</kbd></label><div className="search-results">{store.assets.filter((asset) => !globalSearch || `${asset.code} ${asset.name} ${asset.serial || ""}`.toLocaleLowerCase("vi").includes(globalSearch.toLocaleLowerCase("vi"))).slice(0, 7).map((asset) => <button key={asset.id} onClick={() => { setSelectedAsset(asset); setGlobalSearchOpen(false); }}><span className="result-icon"><Package size={16} /></span><span><b>{asset.name}</b><small>{asset.code} · {asset.category}</small></span><StatusBadge status={statusOf(asset)} /></button>)}{!store.assets.length && <div className="empty-note">Chưa có tài sản trong danh mục.</div>}</div><div className="search-hint">Nhấn Enter để mở danh sách tài sản · Ctrl K để tìm kiếm</div></div></div>}
      {selectedAsset && <AssetDrawer asset={selectedAsset} logs={store.logs} canEdit={store.isAdmin} onClose={() => setSelectedAsset(null)} onEdit={() => { openEditAsset(selectedAsset); setSelectedAsset(null); }} onPrint={() => setPrintIds([selectedAsset.id])} onDelete={() => deleteAsset(selectedAsset)} />}
      {editor && <AssetEditor value={editor} editing={Boolean(editingId)} categories={options.categories} departments={options.departments} locations={options.locations} onChange={setEditor} onClose={() => setEditor(null)} onSubmit={saveAsset} />}
      {printIds && <PrintLabels ids={printIds} assets={store.assets.filter((asset) => printIds.includes(asset.id))} onClose={() => setPrintIds(null)} />}
      {toast && <div className={`toast-message ${toastError ? "toast-error" : ""}`}>{toastError ? <AlertTriangle size={16} /> : <Check size={16} />}{toast}</div>}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<SavedAccount | null>(() => readSavedUser());
  const logout = () => {
    const sessionKeys = ["duy_asset_hub_current_user_v1", "currentUser", "authUser", "user", "sessionUser", "duy_asset_hub_user", "duy_hub_auth", "duy_hub_user", "duy_hub_role", "access", "refresh", "access_token", "refresh_token"];
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of sessionKeys) {
        try {
          storage.removeItem(key);
        } catch (error) {
          console.error(`Không thể xóa khóa phiên ${key}.`, error);
        }
      }
    }
    setUser(null);
  };
  if (!user) return <AuthScreen onAuthenticated={(account) => setUser(account)} />;
  const account: Account = { ...user, fullName: user.fullName || user.username, role: user.role === "admin" ? "admin" : "staff" };
  const updateUser = (updated: Account) => {
    const next: SavedAccount = { ...user, ...updated, role: updated.role === "admin" ? "admin" : "staff" };
    const serialized = JSON.stringify(next);
    for (const key of ["duy_asset_hub_current_user_v1", "currentUser", "authUser", "user", "sessionUser", "duy_asset_hub_user"]) localStorage.setItem(key, serialized);
    setUser(next);
  };
  return <StoreProvider user={account}><AppContent onLogout={logout} onUserUpdated={updateUser} /></StoreProvider>;
}

function PageHeading({ eyebrow, title, subtitle, actions }: { eyebrow: string; title: string; subtitle: string; actions?: ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{actions && <div className="heading-actions">{actions}</div>}</div>;
}

function DashboardPage({ stats, assets, logs, onNavigate, onSelectAsset }: {
  stats: { quantities: number; gross: number; depreciation: number; net: number; statusCounts: { name: string; count: number; color: string }[]; departments: { name: string; count: number; value: number }[] };
  assets: Asset[]; logs: LogEntry[]; onNavigate: (page: PageKey) => void; onSelectAsset: (asset: Asset) => void;
}) {
  const depreciationRate = stats.gross ? Math.round(stats.depreciation / stats.gross * 100) : 0;
  const today = new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const priorities = assets.filter((asset) => warrantyState(asset.warrantyUntil) === "expired" || warrantyState(asset.warrantyUntil) === "soon" || isOverdue(asset.dueDate) || statusOf(asset) === "Bảo trì").slice(0, 4);
  const maxDepartmentValue = Math.max(0, ...stats.departments.map((department) => department.value));
  const chartStatus = stats.statusCounts.filter((entry) => entry.count > 0);
  return <section className="page-section dashboard-page">
    <PageHeading eyebrow={today.toLocaleUpperCase("vi")} title="Tổng quan tài sản" subtitle="Tình hình danh mục tài sản và các việc cần ưu tiên." actions={<button className="button button-secondary" onClick={() => onNavigate("reports")}><BarChart3 size={16} />Xem báo cáo</button>} />
    <div className="kpi-grid">
      <KpiCard icon={<Package size={18} />} label="Mã tài sản / Số lượng" value={`${fmtNum(assets.length)} / ${fmtNum(stats.quantities)}`} note="Tổng số mã và đơn vị đang quản lý" color="blue" />
      <KpiCard icon={<Boxes size={18} />} label="Tổng nguyên giá" value={fmtVnd(stats.gross)} note="Giá trị ghi nhận ban đầu" color="violet" />
      <KpiCard icon={<ArrowDownUp size={18} />} label="Khấu hao lũy kế" value={fmtVnd(stats.depreciation)} note={`${depreciationRate}% trên nguyên giá`} color="amber" />
      <KpiCard icon={<BriefcaseBusiness size={18} />} label="Giá trị ròng" value={fmtVnd(stats.net)} note="Giá trị còn lại sau khấu hao" color="green" />
    </div>
    <div className="dashboard-charts">
      <div className="panel chart-panel"><div className="panel-heading"><div><h2>Phân bổ trạng thái</h2><p>Tỷ trọng theo số mã tài sản</p></div><button className="text-button" onClick={() => onNavigate("assets")}>Danh sách <ChevronRight size={14} /></button></div>
        <div className="status-chart"><div className="donut-wrap"><ResponsiveContainer width="100%" height={210} minWidth={0}><PieChart><Pie data={chartStatus} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius="58%" outerRadius="82%" paddingAngle={3} stroke="none">{chartStatus.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip formatter={(value, name) => [`${value} mã`, name]} /></PieChart></ResponsiveContainer><div className="donut-center"><b>{fmtNum(assets.length)}</b><span>Tổng mã</span></div></div>
          <div className="chart-legend">{stats.statusCounts.map((entry) => <div key={entry.name}><i style={{ background: entry.color }} /><span>{entry.name}</span><b>{entry.count} <small>{assets.length ? Math.round(entry.count / assets.length * 100) : 0}%</small></b></div>)}</div></div>
      </div>
      <div className="panel chart-panel"><div className="panel-heading"><div><h2>Giá trị theo phòng ban</h2><p>Giá trị ròng hiện tại · VNĐ</p></div><button className="icon-btn" title="Xem phân tích" onClick={() => onNavigate("reports")}><MoreHorizontal size={18} /></button></div>
        <div className="department-value-list">{stats.departments.length ? stats.departments.map((department) => <div className="department-value-row" key={department.name}><div className="department-value-head"><b title={department.name}>{department.name}</b><span className="tabular">{fmtVnd(department.value)}</span></div><div className="department-value-track"><i style={{ width: `${maxDepartmentValue ? Math.max(department.value > 0 ? 2 : 0, department.value / maxDepartmentValue * 100) : 0}%` }} /></div></div>) : <div className="empty-note">Chưa có dữ liệu giá trị theo phòng ban.</div>}</div>
      </div>
    </div>
    <div className="dashboard-bottom">
      <div className="panel"><div className="panel-heading"><div><h2>Cần xử lý ngay</h2><p>{priorities.length} tài sản cần xử lý · danh sách hiển thị</p></div><span className="warning-pill"><AlertTriangle size={14} />{priorities.length}</span></div>
        {priorities.length ? <div className="priority-list">{priorities.map((asset) => <button key={asset.id} className="priority-row" onClick={() => onSelectAsset(asset)}><span className="priority-icon"><AlertTriangle size={16} /></span><span className="priority-copy"><b>{asset.name}</b><small>{asset.code} · {isOverdue(asset.dueDate) ? "Quá hạn bàn giao" : warrantyState(asset.warrantyUntil) === "expired" ? "Hết bảo hành" : warrantyState(asset.warrantyUntil) === "soon" ? "Sắp hết bảo hành" : "Đang bảo trì"}</small></span><ChevronRight size={16} /></button>)}</div> : <div className="empty-note spacious">Không có tài sản cần xử lý ngay.</div>}
        <button className="panel-footer-link" onClick={() => onNavigate("maintenance")}>Mở danh sách công việc <ChevronRight size={14} /></button>
      </div>
      <div className="panel"><div className="panel-heading"><div><h2>Hoạt động gần đây</h2><p>Nhật ký cập nhật mới nhất</p></div><button className="text-button" onClick={() => onNavigate("logs")}>Xem tất cả <ChevronRight size={14} /></button></div>
        {logs.length ? <div className="activity-list">{logs.slice(0, 5).map((log) => <div className="activity-row" key={log.id}><span className="activity-dot" /><span><b>{log.action}</b><small>{log.detail}</small></span><time>{log.time}</time></div>)}</div> : <div className="empty-note spacious">Chưa có hoạt động gần đây.</div>}
      </div>
    </div>
    <div className="quick-actions"><div><h2>Thao tác nhanh</h2><p>Truy cập nhanh các công việc thường dùng.</p></div><button className="quick-action" onClick={() => onNavigate("assets")}><Package size={17} /><span><b>Tra cứu tài sản</b><small>Tìm theo mã, tên hoặc vị trí</small></span><ChevronRight size={16} /></button><button className="quick-action" onClick={() => onNavigate("inventory")}><ClipboardCheck size={17} /><span><b>Bắt đầu kiểm kê</b><small>Đối chiếu và cập nhật trạng thái</small></span><ChevronRight size={16} /></button><button className="quick-action" onClick={() => onNavigate("handover")}><BriefcaseBusiness size={17} /><span><b>Cấp phát tài sản</b><small>Ghi nhận bàn giao cho nhân sự</small></span><ChevronRight size={16} /></button></div>
  </section>;
}

function KpiCard({ icon, label, value, note, color }: { icon: ReactNode; label: string; value: string; note: string; color: string }) {
  return <div className="kpi-card"><div className={`kpi-icon ${color}`}>{icon}</div><span className="kpi-label">{label}</span><b className="kpi-value tabular">{value}</b><small>{note}</small></div>;
}

function SortableHeader({ label, sortKey, current, asc, onSort }: { label: string; sortKey: "name" | "code" | "value"; current: string; asc: boolean; onSort: (key: "name" | "code" | "value") => void }) {
  return <th><button className="sort-header" onClick={() => onSort(sortKey)}>{label}<ArrowDownUp size={13} className={current === sortKey ? "sort-active" : ""} />{current === sortKey && <span className="sr-only">{asc ? "Tăng dần" : "Giảm dần"}</span>}</button></th>;
}

function AssetRow({ asset, checked, onCheck, onOpen }: { asset: Asset; checked: boolean; onCheck: () => void; onOpen: () => void }) {
  return <tr><td><input type="checkbox" aria-label={`Chọn ${asset.code}`} checked={checked} onChange={onCheck} /></td><td><button className="asset-code" onClick={onOpen}>{asset.code}</button></td><td><button className="asset-name-cell" onClick={onOpen}><b>{asset.name}</b><small>{asset.category}{asset.serial ? ` · ${asset.serial}` : ""}</small></button></td><td><StatusBadge status={statusOf(asset)} /></td><td><b className="cell-primary">{deptOf(asset) || "Chưa phân phòng"}</b><small className="cell-secondary">{asset.location}</small></td><td className="align-right tabular">{fmtNum(asset.quantity)}</td><td className="align-right tabular"><b>{fmtVnd(remaining(asset))}</b><small className="cell-secondary">Nguyên giá {fmtVnd(rowTotal(asset))}</small></td><td><button className="icon-btn row-open" onClick={onOpen} aria-label={`Chi tiết ${asset.code}`}><ChevronRight size={16} /></button></td></tr>;
}

function AssetCard({ asset, checked, onCheck, onOpen }: { asset: Asset; checked: boolean; onCheck: () => void; onOpen: () => void }) {
  return <article className="asset-card"><div className="asset-card-top"><input type="checkbox" aria-label={`Chọn ${asset.code}`} checked={checked} onChange={onCheck} /><StatusBadge status={statusOf(asset)} /><button className="icon-btn" onClick={onOpen} aria-label={`Chi tiết ${asset.code}`}><ChevronRight size={16} /></button></div><button className="asset-card-title" onClick={onOpen}><small>{asset.code}</small><b>{asset.name}</b></button><span className="asset-card-category">{asset.category} · SL {fmtNum(asset.quantity)}</span><div className="asset-card-meta"><span>{deptOf(asset) || "Chưa phân phòng"}</span><span>{asset.location}</span></div><div className="asset-card-value"><span>Giá trị ròng</span><b className="tabular">{fmtVnd(remaining(asset))}</b></div></article>;
}

function Pagination({ page, pageCount, size, count, onPage, onSize }: { page: number; pageCount: number; size: number; count: number; onPage: (page: number) => void; onSize: (size: number) => void }) {
  const from = count ? (page - 1) * size + 1 : 0;
  return <div className="pagination"><span>Hiển thị <b>{from}–{Math.min(page * size, count)}</b> / {count} mã</span><label>Dòng / trang <select value={size} onChange={(event) => onSize(Number(event.target.value))}><option value={8}>8</option><option value={16}>16</option><option value={32}>32</option></select></label><div><button className="icon-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Trang trước"><ChevronLeft size={16} /></button><span>{page} / {pageCount}</span><button className="icon-btn" disabled={page >= pageCount} onClick={() => onPage(page + 1)} aria-label="Trang sau"><ChevronRight size={16} /></button></div></div>;
}

function AssetDrawer({ asset, logs, canEdit, onClose, onEdit, onPrint, onDelete }: { asset: Asset; logs: LogEntry[]; canEdit: boolean; onClose: () => void; onEdit: () => void; onPrint: () => void; onDelete: () => void }) {
  const timeline = logs.filter((log) => log.codes?.includes(asset.code) || log.detail.includes(asset.code)).slice(0, 8);
  const schedule = Array.from({ length: Math.min(6, Math.max(1, asset.lifeYears)) }, (_, index) => {
    const year = asset.purchaseYear + index + 1;
    return { year, depreciation: accumulatedDep(asset, year) - accumulatedDep(asset, year - 1), value: Math.max(0, rowTotal(asset) - accumulatedDep(asset, year)) };
  });
  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><aside className="asset-drawer">
    <div className="drawer-header"><div><span className="eyebrow">HỒ SƠ TÀI SẢN</span><h2>{asset.code}</h2></div><button className="icon-btn" onClick={onClose} aria-label="Đóng"><X size={19} /></button></div>
    <div className="drawer-title"><h1>{asset.name}</h1><StatusBadge status={statusOf(asset)} /></div>
    <div className="drawer-actions">{canEdit && <button className="button button-primary" onClick={onEdit}><Settings2 size={15} />Chỉnh sửa</button>}<button className="button button-secondary" onClick={onPrint}><Printer size={15} />In tem QR</button>{canEdit && <button className="button button-danger" onClick={onDelete}>Xóa tài sản</button>}</div>
    <div className="drawer-content">
      <section className="detail-section"><h3>Thông tin chung</h3><div className="detail-grid"><Detail label="Danh mục" value={asset.category} /><Detail label="Số lượng" value={fmtNum(asset.quantity)} /><Detail label="Phòng ban" value={deptOf(asset) || "—"} /><Detail label="Vị trí" value={asset.location} /><Detail label="Người giữ" value={hasHolder(asset) ? asset.holder : "Chưa bàn giao"} /><Detail label="Serial" value={asset.serial || "—"} /><Detail label="Hãng / Model" value={[asset.brand, asset.model].filter(Boolean).join(" / ") || "—"} /><Detail label="Nhà cung cấp" value={asset.supplier || "—"} /><Detail label="Ngày mua" value={fmtDate(asset.purchaseDate)} /><Detail label="Bảo hành đến" value={fmtDate(asset.warrantyUntil)} /><Detail label="Số hóa đơn" value={asset.invoiceNo || "—"} /><Detail label="Ghi chú" value={asset.note || "—"} /></div></section>
      <section className="detail-section"><h3>Giá trị & khấu hao</h3><div className="value-summary"><Detail label="Nguyên giá" value={fmtVnd(rowTotal(asset))} /><Detail label="Khấu hao lũy kế" value={fmtVnd(depreciated(asset))} /><Detail label="Giá trị còn lại" value={fmtVnd(remaining(asset))} /></div><div className="depreciation-table"><div><span>Năm</span><span>Khấu hao năm</span><span>Giá trị cuối năm</span></div>{schedule.map((row) => <div key={row.year}><b>{row.year}</b><span className="tabular">{fmtVnd(row.depreciation)}</span><span className="tabular">{fmtVnd(row.value)}</span></div>)}</div></section>
      <section className="detail-section"><h3>Lịch sử hoạt động</h3>{timeline.length ? <div className="timeline">{timeline.map((log) => <div key={log.id}><i /><span><b>{log.action}</b><small>{log.detail}</small><time>{log.time} · {log.actor}</time></span></div>)}</div> : <p className="empty-note">Chưa có hoạt động được ghi nhận cho tài sản này.</p>}</section>
      <section className="detail-section printable-qr"><h3>Tem nhãn tài sản</h3><QrLabel asset={asset} /><button className="button button-secondary print-single" onClick={onPrint}><Printer size={15} />In tem nhãn</button></section>
    </div>
  </aside></div>;
}

function Detail({ label, value }: { label: string; value: string }) { return <div className="detail-item"><small>{label}</small><b>{value}</b></div>; }

function QrLabel({ asset }: { asset: Asset }) {
  return <div className="qr-label"><QRCodeCanvas value={asset.code} size={102} level="M" includeMargin /><div><b>{asset.code}</b><span>{asset.name}</span><small>{asset.category} · SL {asset.quantity}</small></div></div>;
}

function PrintLabels({ ids, assets, onClose }: { ids: string[]; assets: Asset[]; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => window.print(), 180);
    return () => window.clearTimeout(timer);
  }, []);
  return <div className="print-overlay"><div className="print-toolbar"><span>{ids.length} tem QR sẵn sàng in</span><button className="button button-secondary" onClick={onClose}>Đóng</button><button className="button button-primary" onClick={() => window.print()}><Printer size={15} />In tem</button></div><div className="print-label-grid">{assets.map((asset) => <QrLabel asset={asset} key={asset.id} />)}</div></div>;
}

function AssetEditor({ value, editing, categories, departments, locations, onChange, onClose, onSubmit }: {
  value: AssetInput; editing: boolean; categories: string[]; departments: string[]; locations: string[];
  onChange: (value: AssetInput) => void; onClose: () => void; onSubmit: (event: FormEvent) => void;
}) {
  const set = <K extends keyof AssetInput>(key: K, next: AssetInput[K]) => onChange({ ...value, [key]: next });
  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><aside className="asset-drawer editor-drawer"><div className="drawer-header"><div><span className="eyebrow">HỒ SƠ TÀI SẢN</span><h2>{editing ? "Chỉnh sửa tài sản" : "Thêm tài sản"}</h2></div><button className="icon-btn" onClick={onClose}><X size={19} /></button></div>
    <form className="asset-editor-form" onSubmit={onSubmit}><div className="form-grid">
      <FormField label="Mã tài sản"><input value={value.code} onChange={(event) => set("code", event.target.value)} placeholder="Tự tạo nếu để trống" /></FormField>
      <FormField label="Tên tài sản"><input required value={value.name} onChange={(event) => set("name", event.target.value)} /></FormField>
      <FormField label="Danh mục"><input list="asset-categories" value={value.category} onChange={(event) => set("category", event.target.value)} /><datalist id="asset-categories">{categories.map((category) => <option key={category} value={category} />)}</datalist></FormField>
      <FormField label="Trạng thái"><select value={value.status} onChange={(event) => set("status", event.target.value as AssetStatus)}>{ALL_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></FormField>
      <FormField label="Số lượng"><input type="number" min="0" required value={value.quantity} onChange={(event) => set("quantity", Number(event.target.value))} /></FormField>
      <FormField label="Đơn giá (VNĐ)"><input type="number" min="0" required value={value.unitPrice} onChange={(event) => set("unitPrice", Number(event.target.value))} /></FormField>
      <FormField label="Năm mua"><input type="number" min="1900" value={value.purchaseYear} onChange={(event) => set("purchaseYear", Number(event.target.value))} /></FormField>
      <FormField label="Thời gian khấu hao (năm)"><input type="number" min="1" value={value.lifeYears} onChange={(event) => set("lifeYears", Number(event.target.value))} /></FormField>
      <FormField label="Phòng ban"><input list="asset-departments" value={value.department || ""} onChange={(event) => set("department", event.target.value)} /><datalist id="asset-departments">{departments.map((item) => <option key={item} value={item} />)}</datalist></FormField>
      <FormField label="Vị trí"><input list="asset-locations" value={value.location} onChange={(event) => set("location", event.target.value)} /><datalist id="asset-locations">{locations.map((item) => <option key={item} value={item} />)}</datalist></FormField>
      <FormField label="Người giữ"><input value={value.holder} onChange={(event) => set("holder", event.target.value)} /></FormField>
      <FormField label="Serial"><input value={value.serial || ""} onChange={(event) => set("serial", event.target.value)} /></FormField>
      <FormField label="Hãng"><input value={value.brand || ""} onChange={(event) => set("brand", event.target.value)} /></FormField>
      <FormField label="Model"><input value={value.model || ""} onChange={(event) => set("model", event.target.value)} /></FormField>
      <FormField label="Nhà cung cấp"><input value={value.supplier || ""} onChange={(event) => set("supplier", event.target.value)} /></FormField>
      <FormField label="Hạn bảo hành"><input type="date" value={value.warrantyUntil || ""} onChange={(event) => set("warrantyUntil", event.target.value)} /></FormField>
      <FormField label="Ngày mua"><input type="date" value={value.purchaseDate || ""} onChange={(event) => set("purchaseDate", event.target.value)} /></FormField>
      <FormField label="Số hóa đơn"><input value={value.invoiceNo || ""} onChange={(event) => set("invoiceNo", event.target.value)} /></FormField>
      <FormField label="Giá trị thanh lý"><input type="number" min="0" value={value.salvageValue || 0} onChange={(event) => set("salvageValue", Number(event.target.value))} /></FormField>
      <FormField label="Thông số"><textarea value={value.specs || ""} onChange={(event) => set("specs", event.target.value)} /></FormField>
      <FormField label="Ghi chú"><textarea value={value.note || ""} onChange={(event) => set("note", event.target.value)} /></FormField>
    </div><div className="drawer-form-actions"><button type="button" className="button button-secondary" onClick={onClose}>Hủy</button><button type="submit" className="button button-primary"><Check size={16} />{editing ? "Lưu thay đổi" : "Thêm tài sản"}</button></div></form>
  </aside></div>;
}

function FormField({ label, children }: { label: string; children: ReactNode }) { return <label className="form-field"><span>{label}</span>{children}</label>; }

function ModulePage({ title, eyebrow, subtitle, children }: { title: string; eyebrow: string; subtitle: string; children: ReactNode }) { return <section className="page-section"><PageHeading eyebrow={eyebrow} title={title} subtitle={subtitle} />{children}</section>; }

function HandoverModule() {
  const store = useStore();
  const assets = store.assets.map((asset) => ({ id: asset.id, code: asset.code, name: asset.name, category: asset.category, status: statusOf(asset), quantity: asset.quantity, location: asset.location, assignee: asset.holder }));
  return <div className="panel module-panel"><HandoverPanel assets={assets} onHandover={({ mode, asset, assignee, location, note }) => {
    const source = store.assets.find((item) => item.id === String(asset.id));
    if (!source || !store.isAdmin) return;
    const date = new Date().toISOString().slice(0, 10);
    if (mode === "transfer") {
      const recalled = store.handover({ type: "recall", assetId: source.id, person: source.holder, department: deptOf(source), location: "Kho B1", date, note });
      if (!recalled) {
        window.alert("Không thể thu hồi tài sản để chuyển giao. Kiểm tra trạng thái và quyền ADMIN.");
        return;
      }
      const assigned = store.handover({ type: "assign", assetId: source.id, person: assignee, department: location, location, date, note });
      if (!assigned) window.alert("Đã ghi nhận thu hồi nhưng không thể cấp phát lại. Vui lòng kiểm tra danh sách tài sản.");
      return;
    }
    const record = store.handover({ type: mode === "assign" ? "assign" : "recall", assetId: source.id, person: assignee || source.holder || "Chưa bàn giao", department: location, location, date, note });
    if (!record) window.alert("Không thể cập nhật bàn giao. Kiểm tra trạng thái tài sản và quyền ADMIN.");
  }} /></div>;
}

function MaintenanceModule() {
  const store = useStore();
  return <div className="panel module-panel"><MaintenancePanel assets={store.assets.map((asset) => ({ id: asset.id, code: asset.code, name: asset.name, category: asset.category, status: statusOf(asset), location: asset.location, assignee: asset.holder }))} />
    {store.tickets.length > 0 && <div className="ticket-list"><h3>Phiếu bảo trì được lưu</h3>{store.tickets.map((ticket) => <div className="ticket-row" key={ticket.id}><span><b>{ticket.no} · {ticket.name}</b><small>{ticket.issue} · {ticket.sentDate}</small></span><select aria-label={`Trạng thái phiếu ${ticket.no}`} disabled={!store.isAdmin} value={ticket.state} onChange={(event) => store.updateTicket(ticket.id, { state: event.target.value as TicketState }, "Trong kho")}><option>Chờ xử lý</option><option>Đang sửa chữa</option><option>Hoàn tất</option><option>Không thể sửa</option></select></div>)}</div>}
    {store.isAdmin && <TicketCreator />}
  </div>;
}

function TicketCreator() {
  const store = useStore();
  const [assetId, setAssetId] = useState(store.assets[0]?.id || "");
  const [issue, setIssue] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const error = store.createTicket({ assetId, type: TICKET_TYPES[0], vendor: "", cost: 0, sentDate: new Date().toISOString().slice(0, 10), priority: "Trung bình", issue, state: "Chờ xử lý" });
    if (error) window.alert(error);
    else setIssue("");
  };
  return <form className="ticket-create-form" onSubmit={submit}><h3>Tạo phiếu bảo trì</h3><select value={assetId} onChange={(event) => setAssetId(event.target.value)}>{store.assets.filter((asset) => !asset.retired).map((asset) => <option key={asset.id} value={asset.id}>{asset.code} · {asset.name}</option>)}</select><input required value={issue} onChange={(event) => setIssue(event.target.value)} placeholder="Mô tả vấn đề hoặc hạng mục bảo dưỡng" /><button className="button button-primary"><Plus size={15} />Tạo phiếu</button></form>;
}

function InventoryModule() {
  const store = useStore();
  return <div className="panel module-panel"><InventoryPanel assets={store.assets.map((asset) => ({ id: asset.id, code: asset.code, name: asset.name, category: asset.category, status: statusOf(asset), quantity: asset.quantity, location: asset.location, assignee: asset.holder }))} onCheckAsset={(code, checked, note) => {
    const asset = store.assets.find((item) => item.code.toLowerCase() === code.toLowerCase());
    if (asset && asset.checked !== checked) store.toggleChecked(asset.id);
    if (asset && note) store.scan(code, note);
  }} /><CampaignsPanel /></div>;
}

function CampaignsPanel() {
  const store = useStore();
  const options = useOptions();
  const [name, setName] = useState("");
  const [scope, setScope] = useState("");
  const create = (event: FormEvent) => {
    event.preventDefault();
    const result = store.createCampaign(name, "all", scope);
    if (result) { setName(""); setScope(""); }
  };
  return <div className="campaigns-panel"><div className="panel-heading"><div><h2>Đợt kiểm kê</h2><p>Đợt đã mở và tiến độ đối soát hiện tại.</p></div></div>{store.isAdmin && <form className="inline-form" onSubmit={create}><input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Tên đợt kiểm kê" /><select value={scope} onChange={(event) => setScope(event.target.value)}><option value="">Toàn bộ tài sản</option>{options.departments.map((item) => <option key={item} value={item}>{item}</option>)}</select><button className="button button-secondary"><Plus size={15} />Tạo đợt</button></form>}
    {store.campaigns.length ? store.campaigns.map((campaign) => { const count = store.assets.filter((asset) => campaign.items[asset.id]).length; return <div className="campaign-row" key={campaign.id}><span><b>{campaign.name}</b><small>{campaign.closedAt ? "Đã chốt" : "Đang mở"} · {count} / {store.assets.length} đã kiểm</small></span>{!campaign.closedAt && store.isAdmin && <button className="button button-secondary button-small" onClick={() => store.closeCampaign(campaign.id)}>Chốt đợt</button>}</div>; }) : <div className="empty-note">Chưa có đợt kiểm kê nào.</div>}</div>;
}

function ReportModule({ onExport }: { onExport: () => void }) {
  const store = useStore();
  const assets = store.assets.map((asset) => ({ id: asset.id, code: asset.code, name: asset.name, category: asset.category, status: statusOf(asset), quantity: asset.quantity, unitPrice: asset.unitPrice, location: asset.location, assignee: asset.holder, purchaseYear: asset.purchaseYear, depreciationYears: asset.lifeYears }));
  return <div className="panel module-panel"><div className="report-actions"><span>Báo cáo được tổng hợp từ kho tài sản đang hoạt động.</span><button className="button button-primary" onClick={onExport}><Download size={16} />Xuất CSV UTF-8</button></div><ReportChartsView assets={assets} onExportCsv={onExport} /></div>;
}

function LogsModule({ logs }: { logs: LogEntry[] }) {
  return <div className="panel module-panel"><ActivityLogsPanel initialLogs={logs.map((log) => ({ id: log.id, time: log.time, actor: log.actor, category: log.action.includes("Bảo trì") ? "Bảo trì" : log.action.includes("Cấp phát") ? "Cấp phát" : log.action.includes("Kiểm kê") || log.action.includes("Quét") ? "Kiểm kê" : log.action.includes("Hệ thống") ? "Hệ thống" : "Tài sản", message: log.detail, detail: log.changes?.join(" · ") }))} /></div>;
}

function CatalogModule() {
  const store = useStore();
  const options = useOptions();
  const [kind, setKind] = useState<"categories" | "departments" | "locations" | "suppliers">("categories");
  const [value, setValue] = useState("");
  const current = options[kind];
  return <div className="panel module-panel catalog-module"><div className="catalog-controls"><label>Loại danh mục<select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}><option value="categories">Danh mục tài sản</option><option value="departments">Phòng ban</option><option value="locations">Vị trí</option><option value="suppliers">Nhà cung cấp</option></select></label>{store.isAdmin && <form className="inline-form" onSubmit={(event) => { event.preventDefault(); if (value.trim()) { store.editCatalog(kind, "", value.trim()); setValue(""); } }}><input value={value} onChange={(event) => setValue(event.target.value)} placeholder="Tên danh mục mới" /><button className="button button-primary"><Plus size={15} />Thêm</button></form>}</div><div className="catalog-list">{current.map((item) => <div className="catalog-row" key={item}><span><Tag size={15} />{item}</span>{store.isAdmin && <button className="icon-btn" aria-label={`Xóa ${item}`} onClick={() => { if (window.confirm(`Xóa danh mục "${item}"?`)) store.editCatalog(kind, item, ""); }}><X size={15} /></button>}</div>)}{!current.length && <div className="empty-note">Danh mục này chưa có dữ liệu khai báo.</div>}</div></div>;
}

function PermissionsPage() {
  const store = useStore();
  return <div className="panel module-panel"><div className="role-summary"><span className={`role-icon ${store.isAdmin ? "admin-role" : ""}`}><ShieldCheck size={21} /></span><span><b>{store.user.fullName}</b><small>{store.isAdmin ? "ADMIN · Toàn quyền quản trị" : "STAFF · Quyền nhân viên"}</small></span></div><p className="role-note">{store.isAdmin ? "Bạn có thể thêm, chỉnh sửa và xóa hồ sơ tài sản, đồng thời quản lý trạng thái và dữ liệu hệ thống." : "Tài khoản nhân viên được phép tra cứu tài sản và cập nhật nghiệp vụ được cấp; các thao tác quản trị được giới hạn."}</p><PermissionsPanel /></div>;
}
