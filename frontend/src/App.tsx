import { EnterpriseReadinessPanel } from "./components/EnterpriseReadinessPanel";
import { CustomerSupportAi } from "./components/CustomerSupportAi";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AuthScreen } from "./components/AuthScreen";

export interface SavedAccount {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: "admin" | "staff";
  department?: string;
}

export type AssetStatus = "Đang sử dụng" | "Trong kho" | "Bảo trì";

const ROLE_BY_FUNCTION: Array<{ value: string; label: string }> = [
  { value: "staff_asset", label: "Nhân viên Quản lý tài sản & giá trị" },
  { value: "staff_handover", label: "Nhân viên Cấp phát & thu hồi" },
  { value: "staff_maintenance", label: "Nhân viên Bảo trì thiết bị" },
  { value: "staff_inventory", label: "Nhân viên Quét mã & kiểm kê" },
  { value: "staff_report", label: "Nhân viên Báo cáo & nhật ký" },
];

const DEPT_CONFIG: Record<string, { defaultRole: string; positions: string[] }> = {
  "Phòng Kỹ thuật A2": {
    defaultRole: "staff_maintenance",
    positions: ["Kỹ thuật viên thiết bị", "Chuyên viên kỹ thuật A2", "Nhân viên vận hành kỹ thuật"],
  },
  "Văn phòng chính": {
    defaultRole: "staff_asset",
    positions: ["Nhân viên văn phòng", "Chuyên viên quản lý danh mục", "Trợ lý văn phòng"],
  },
  "Phòng Hành chính - Nhân sự": {
    defaultRole: "staff_handover",
    positions: ["Chuyên viên nhân sự", "Nhân viên cấp phát & bàn giao", "Chuyên viên hành chính"],
  },
  "Phòng Kế toán - Tài chính": {
    defaultRole: "staff_report",
    positions: ["Kế toán tài sản & khấu hao", "Chuyên viên báo cáo tài chính", "Kế toán kiểm soát"],
  },
  "Phòng Kinh doanh": {
    defaultRole: "staff_asset",
    positions: ["Chuyên viên kinh doanh", "Nhân viên điều phối thiết bị", "Chuyên viên phát triển khách hàng"],
  },
  "Kho B1": {
    defaultRole: "staff_inventory",
    positions: ["Thủ kho B1", "Nhân viên quét mã & kiểm kê", "Nhân viên nhập xuất kho"],
  },
};

function getAccountBadgeInfo(acc: any): { code: string; bg: string; border: string; color: string } {
  if (acc.role === "admin") {
    return { code: "ADMIN", bg: "rgba(16, 185, 129, 0.14)", border: "1px solid rgba(16, 185, 129, 0.4)", color: "#34d399" };
  }
  const f = (acc.functionalRole || "").toLowerCase();
  if (f.includes("tài sản")) {
    return { code: "TÀI SẢN", bg: "rgba(59, 130, 246, 0.14)", border: "1px solid rgba(59, 130, 246, 0.45)", color: "#60a5fa" };
  }
  if (f.includes("cấp phát") || f.includes("thu hồi")) {
    return { code: "CẤP PHÁT", bg: "rgba(168, 85, 247, 0.14)", border: "1px solid rgba(168, 85, 247, 0.45)", color: "#c084fc" };
  }
  if (f.includes("bảo trì")) {
    return { code: "BẢO TRÌ", bg: "rgba(245, 158, 11, 0.14)", border: "1px solid rgba(245, 158, 11, 0.45)", color: "#fbbf24" };
  }
  if (f.includes("báo cáo") || f.includes("nhật ký")) {
    return { code: "BÁO CÁO", bg: "rgba(236, 72, 153, 0.14)", border: "1px solid rgba(236, 72, 153, 0.45)", color: "#f472b6" };
  }
  return { code: "KIỂM KÊ", bg: "rgba(56, 189, 248, 0.14)", border: "1px solid rgba(56, 189, 248, 0.45)", color: "#38bdf8" };
}



export interface AssetRow {
  id: string;
  code: string;
  name: string;
  category: string;
  purchaseYear: number;
  lifeYears: number;
  status: AssetStatus;
  location: string;
  holder: string;
  quantity: number;
  unitPrice: number;
  depreciated2026: number;
  checked: boolean;
  note?: string;
  specs?: string;
  invoiceNo?: string;
  warrantyUntil?: string;
  dueDate?: string;
  loanNote?: string;
}

export interface ScannedItem {
  id: string;
  code: string;
  label: string;
  title: string;
  note: string;
  timeLabel: string;
}

export interface LogEntry {
  id: string;
  time: string;
  actor: string;
  action: string;
  detail: string;
}

type TabKey = "assets" | "handover" | "maintenance" | "scan" | "report" | "logs" | "roles";

const AUTH_KEYS = ["duy_asset_hub_current_user_v1", "currentUser", "authUser"];
const ACCOUNTS_KEY = "duy_asset_hub_accounts_v1";
const ASSETS_KEY = "duy_asset_hub_assets_v2";
const LOGS_KEY = "duy_asset_hub_logs_v2";
const SCANNED_KEY = "duy_asset_hub_scanned_v2";

const INITIAL_ASSETS: AssetRow[] = [
  {
    id: "1",
    code: "TS-2026-001",
    name: "MacBook Pro 14 M3 Pro",
    category: "Laptop",
    purchaseYear: 2025,
    lifeYears: 4,
    status: "Đang sử dụng",
    location: "Phòng Kỹ thuật A2",
    holder: "Nguyễn Vũ Duy",
    quantity: 1,
    unitPrice: 48000000,
    depreciated2026: 12000000,
    checked: true,
    note: "Đã kiểm kê đầu ngày",
  },
  {
    id: "2",
    code: "TS-2026-002",
    name: "Dell UltraSharp 27 4K",
    category: "Màn hình",
    purchaseYear: 2025,
    lifeYears: 5,
    status: "Đang sử dụng",
    location: "Phòng Kỹ thuật A2",
    holder: "Nguyễn Vũ Duy",
    quantity: 2,
    unitPrice: 14500000,
    depreciated2026: 5800000,
    checked: false,
  },
  {
    id: "3",
    code: "TS-2026-003",
    name: "Máy quét mã vạch Zebra DS22",
    category: "Thiết bị kho",
    purchaseYear: 2026,
    lifeYears: 3,
    status: "Trong kho",
    location: "Kho B1",
    holder: "Chưa bàn giao",
    quantity: 2,
    unitPrice: 4200000,
    depreciated2026: 0,
    checked: false,
  },
  {
    id: "4",
    code: "TS-2026-004",
    name: "Máy in tem Xprinter XP-350B",
    category: "Thiết bị kho",
    purchaseYear: 2024,
    lifeYears: 3,
    status: "Bảo trì",
    location: "Văn phòng chính",
    holder: "Lê Minh Khoa",
    quantity: 1,
    unitPrice: 3600000,
    depreciated2026: 2400000,
    checked: false,
  },
];

const INITIAL_SCANNED: ScannedItem[] = [
  {
    id: "sc-1",
    code: "TS-2026-001",
    label: "Mã tài sản / Sản phẩm nội bộ",
    title: "MacBook Pro 14 M3 Pro",
    note: "Đã kiểm kê đầu ngày",
    timeLabel: "Hôm nay, 08:30",
  },
];

const INITIAL_LOGS: LogEntry[] = [
  {
    id: "lg-1",
    time: "08:45",
    actor: "Admin • admin",
    action: "Kiểm kê",
    detail: "Đã kiểm kê TS-2026-001 — MacBook Pro 14 M3 Pro tại Phòng Kỹ thuật A2",
  },
  {
    id: "lg-2",
    time: "08:30",
    actor: "Admin • admin",
    action: "Cấp phát",
    detail: "Bàn giao TS-2026-001 & TS-2026-002 cho Nguyễn Vũ Duy (Phòng Kỹ thuật A2)",
  },
  {
    id: "lg-3",
    time: "08:10",
    actor: "Admin • admin",
    action: "Bảo trì",
    detail: "Đưa TS-2026-004 — Máy in tem Xprinter XP-350B vào diện theo dõi bảo trì",
  },
  {
    id: "lg-4",
    time: "07:55",
    actor: "Admin • admin",
    action: "Quét mã",
    detail: "Kiểm tra mã kho TS-2026-003 — Máy quét mã vạch Zebra DS22 tại Kho B1",
  },
  {
    id: "lg-5",
    time: "07:40",
    actor: "Admin • admin",
    action: "Cập nhật",
    detail: "Đồng bộ bảng khấu hao & giá trị ròng năm 2026 cho toàn bộ danh mục",
  },
];

function num(v: unknown, fallback = 0): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function fmtVnd(v: unknown): string {
  const n = num(v, 0);
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.round(n)) + " đ";
}

function rowTotal(r: AssetRow): number {
  return Math.max(0, num(r.quantity, 0) * num(r.unitPrice, 0));
}

function rowRemaining(r: AssetRow): number {
  const tot = rowTotal(r);
  const dep = Math.min(tot, Math.max(0, num(r.depreciated2026, 0)));
  return Math.max(0, tot - dep);
}

const WARRANTY_SOON_DAYS = 30;

// warrantyUntil dạng YYYY-MM-DD; ngày cuối cùng vẫn còn bảo hành.
function warrantyState(until?: string): "expired" | "soon" | null {
  if (!until) return null;
  const end = new Date(`${until}T23:59:59`).getTime();
  if (Number.isNaN(end)) return null;
  const left = end - Date.now();
  if (left < 0) return "expired";
  return left <= WARRANTY_SOON_DAYS * 86_400_000 ? "soon" : null;
}

// Excel hay đổi ngày sang dd/mm/yyyy khi lưu lại CSV.
function toIsoDate(raw: string): string | undefined {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : undefined;
}

function logTime(): string {
  return new Date().toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// Quá hạn trả khi đã qua hết ngày hẹn.
function isOverdue(due?: string): boolean {
  return !!due && new Date(`${due}T23:59:59`).getTime() < Date.now();
}

function calcEstimatedDep(unitPrice: number, quantity: number, purchaseYear: number, lifeYears: number): number {
  const tot = Math.max(0, quantity * unitPrice);
  const life = Math.max(1, lifeYears);
  const yearsUsed = Math.max(0, 2026 - purchaseYear);
  const rate = Math.min(1, yearsUsed / life);
  return Math.round(tot * rate);
}

function readUser(): SavedAccount | null {
  if (typeof window === "undefined") return null;
  for (const k of AUTH_KEYS) {
    try {
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const p = JSON.parse(raw);
      if (p && typeof p === "object" && p.username) {
        return {
          username: String(p.username),
          password: String(p.password || ""),
          fullName: String(p.fullName || p.username),
          role: p.role === "admin" ? "admin" : "staff",
          department: String(p.department || "Văn phòng chính"),
        };
      }
    } catch {}
  }
  return null;
}

function clearUser(): void {
  if (typeof window === "undefined") return;
  for (const k of AUTH_KEYS) {
    try {
      window.localStorage.removeItem(k);
    } catch {}
  }
}

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const p = JSON.parse(raw);
    return p ?? fallback;
  } catch {
    return fallback;
  }
}

function StarfieldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    const fov = 440;

    const stars = Array.from({ length: 380 }, () => ({
      x: (Math.random() - 0.5) * width * 1.9,
      y: (Math.random() - 0.5) * height * 1.9,
      z: Math.random() * 920 + 80,
      baseR: Math.random() * 1.5 + 0.4,
      speedZ: Math.random() * 0.55 + 0.2,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: Math.random() * 0.025 + 0.01,
      tint: Math.random() > 0.72 ? "147, 197, 253" : Math.random() > 0.88 ? "167, 243, 208" : "241, 245, 249",
    }));

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const draw = () => {
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.3,
        60,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.9
      );
      grad.addColorStop(0, "#0b162c");
      grad.addColorStop(0.55, "#060c18");
      grad.addColorStop(1, "#03060d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;

      for (const st of stars) {
        st.z -= st.speedZ;
        st.twinklePhase += st.twinkleSpeed;
        if (st.z <= 12) {
          st.z = 980;
          st.x = (Math.random() - 0.5) * width * 1.9;
          st.y = (Math.random() - 0.5) * height * 1.9;
        }

        const scale = fov / st.z;
        const sx = cx + st.x * scale;
        const sy = cy + st.y * scale;
        if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

        const depthFactor = Math.max(0.15, Math.min(1, 1 - st.z / 1020));
        const twinkle = 0.68 + 0.32 * Math.sin(st.twinklePhase);
        const alpha = Math.min(0.95, depthFactor * twinkle * 0.9);
        const radius = Math.max(0.45, st.baseR * scale * 0.7);

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${st.tint}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      raf = window.requestAnimationFrame(draw);
    };

    window.addEventListener("resize", handleResize);
    draw();
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <canvas
      aria-hidden="true"
      ref={canvasRef}
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 0,
      }}
    />
  );
}

function StatusBadge({ status }: { status: AssetStatus }) {
  const palette: Record<AssetStatus, { bg: string; border: string; text: string; dot: string }> = {
    "Đang sử dụng": {
      bg: "rgba(16, 185, 129, 0.14)",
      border: "rgba(16, 185, 129, 0.38)",
      text: "#6ee7b7",
      dot: "#10b981",
    },
    "Trong kho": {
      bg: "rgba(56, 189, 248, 0.14)",
      border: "rgba(56, 189, 248, 0.38)",
      text: "#7dd3fc",
      dot: "#38bdf8",
    },
    "Bảo trì": {
      bg: "rgba(245, 158, 11, 0.15)",
      border: "rgba(245, 158, 11, 0.4)",
      text: "#fcd34d",
      dot: "#f59e0b",
    },
  };
  const s = palette[status];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        padding: "4px 10px",
        borderRadius: "999px",
        background: s.bg,
        border: `1px solid ${s.border}`,
        color: s.text,
        fontSize: "0.78rem",
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          width: "6px",
          height: "6px",
          borderRadius: "50%",
          background: s.dot,
          boxShadow: `0 0 8px ${s.dot}`,
        }}
      />
      {status}
    </span>
  );
}

async function decodeQrOrBarcodeFromCanvas(canvas: HTMLCanvasElement): Promise<string | null> {
  if (typeof window === "undefined") return null;

  try {
    const AnyWin = window as unknown as {
      BarcodeDetector?: new (opts?: { formats?: string[] }) => {
        detect: (src: HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
      };
    };
    if (AnyWin.BarcodeDetector) {
      const detector = new AnyWin.BarcodeDetector({
        formats: ["qr_code", "ean_13", "ean_8", "code_128", "code_39", "upc_a", "upc_e", "data_matrix", "aztec", "pdf417"],
      });
      const codes = await detector.detect(canvas);
      const found = codes.find((c) => c.rawValue && c.rawValue.trim().length > 0);
      if (found?.rawValue) return found.rawValue.trim();
    }
  } catch {
    // Chuyển sang jsQR fallback
  }

  try {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx || canvas.width === 0 || canvas.height === 0) return null;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const jsQR = (await import("jsqr")).default;
    if (typeof jsQR === "function") {
      const res = jsQR(imgData.data, imgData.width, imgData.height, {
        inversionAttempts: "attemptBoth",
      });
      if (res?.data && res.data.trim().length > 0) {
        return res.data.trim();
      }
    }
  } catch {
    // Bỏ qua nếu không tải được bộ giải mã
  }

  return null;
}

async function decodeFromImageFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const decoded = await decodeQrOrBarcodeFromCanvas(canvas);
        resolve(decoded);
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result || "");
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export function App() {
  const [user, setUser] = useState<SavedAccount | null>(() => readUser());
  const [authKey, setAuthKey] = useState<number>(0);
  const [tab, setTab] = useState<TabKey>("assets");
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [logSearch, setLogSearch] = useState("");
  const [logActionFilter, setLogActionFilter] = useState<string>("ALL");
  const [hoveredPieIdx, setHoveredPieIdx] = useState<number | null>(null);
  const [pieTooltipPos, setPieTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pieMode, setPieMode] = useState<"category" | "status">("category");

  const [assets, setAssets] = useState<AssetRow[]>(() => {
    const saved = loadJson<AssetRow[]>(ASSETS_KEY, INITIAL_ASSETS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_ASSETS;
  });
  const [logs, setLogs] = useState<LogEntry[]>(() => {
    const saved = loadJson<LogEntry[]>(LOGS_KEY, INITIAL_LOGS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_LOGS;
  });
  const [scannedList, setScannedList] = useState<ScannedItem[]>(() => {
    const saved = loadJson<ScannedItem[]>(SCANNED_KEY, INITIAL_SCANNED);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_SCANNED;
  });
  const [accounts, setAccounts] = useState<SavedAccount[]>(() => {
    const saved = loadJson<SavedAccount[]>(ACCOUNTS_KEY, []);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return [
      { username: "admin", password: "", fullName: "Quản trị viên", role: "admin", department: "Văn phòng chính" },
      { username: "nhanvien01", password: "", fullName: "Nguyễn Vũ Duy", role: "staff", department: "Phòng Kỹ thuật A2" },
    ];
  });
  const [newAccName, setNewAccName] = useState("");
  const [newAccUser, setNewAccUser] = useState("");
  const [newAccDept, setNewAccDept] = useState("Phòng Kỹ thuật A2");
  const [newAccPass, setNewAccPass] = useState("");
  const [newAccPosition, setNewAccPosition] = useState("Kỹ thuật viên thiết bị");
  const [newAccFuncRole, setNewAccFuncRole] = useState("Nhân viên Bảo trì thiết bị");
  const [newAccRole] = useState<"admin" | "staff">("staff");

  // Form thêm / sửa sản phẩm (đóng mở gọn gàng)
  const [showAssetForm, setShowAssetForm] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Laptop");
  const [status, setStatus] = useState<AssetStatus>("Đang sử dụng");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("15000000");
  const [purchaseYear, setPurchaseYear] = useState("2026");
  const [lifeYears, setLifeYears] = useState("4");
  const [location, setLocation] = useState("Kho B1");
  const [holder, setHolder] = useState("Nguyễn Vũ Duy");
  const [specs, setSpecs] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [warrantyUntil, setWarrantyUntil] = useState("");

  // Tìm kiếm & lọc tab Tài sản
  const [searchAsset, setSearchAsset] = useState("");
  const [filterStatus, setFilterStatus] = useState<"ALL" | AssetStatus>("ALL");

  // Tab Cấp phát & Thu hồi
  const [handoverAssetId, setHandoverAssetId] = useState<string>("3");
  const [handoverNote, setHandoverNote] = useState<string>("");
  const [handoverDue, setHandoverDue] = useState<string>("");
  const [maintSearch, setMaintSearch] = useState("");
  const [maintFilter, setMaintFilter] = useState<"ALL" | "MAINT" | "READY">("ALL");
  const [maintSelectedId, setMaintSelectedId] = useState<string>("4");
  const [maintNoteInput, setMaintNoteInput] = useState("");
  const [handoverHolder, setHandoverHolder] = useState("Trần Gia Huy");
  const [handoverDept, setHandoverDept] = useState("Phòng Kỹ thuật A2");

  // Tab Quét mã & Kiểm kê
  const [scanInputTop, setScanInputTop] = useState("");
  const [scanNoteTop, setScanNoteTop] = useState("");
  const [scanSearch, setScanSearch] = useState("");
  const [scanFilter, setScanFilter] = useState<"ALL" | "CHECKED" | "UNCHECKED">("ALL");
  const [quickScanCode, setQuickScanCode] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [scanStatusMsg, setScanStatusMsg] = useState("Sẵn sàng quét mọi mã QR, VietQR, URL, mã vạch chai nước & tài sản.");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onAuth = () => setUser(readUser());
    window.addEventListener("duy-asset-hub-auth-changed", onAuth);
    window.addEventListener("storage", onAuth);
    return () => {
      window.removeEventListener("duy-asset-hub-auth-changed", onAuth);
      window.removeEventListener("storage", onAuth);
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch {}
  }, [accounts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ASSETS_KEY, JSON.stringify(assets));
    } catch {}
  }, [assets]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
    } catch {}
  }, [logs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SCANNED_KEY, JSON.stringify(scannedList));
    } catch {}
  }, [scannedList]);

  useEffect(() => {
    if (!cameraActive) {
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach((t) => t.stop());
        videoRef.current.srcObject = null;
      }
      return;
    }

    let streamRef: MediaStream | null = null;
    let cancelled = false;
    let timerId: number | null = null;
    const workCanvas = document.createElement("canvas");

    const scanFrame = async () => {
      if (cancelled || !videoRef.current) return;
      const vid = videoRef.current;
      if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
        const scale = Math.min(1, 960 / Math.max(vid.videoWidth, vid.videoHeight));
        workCanvas.width = Math.round(vid.videoWidth * scale);
        workCanvas.height = Math.round(vid.videoHeight * scale);
        const ctx = workCanvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(vid, 0, 0, workCanvas.width, workCanvas.height);
          const found = await decodeQrOrBarcodeFromCanvas(workCanvas);
          if (found && !cancelled) {
            setScanStatusMsg(`Đã nhận diện mã: ${found}`);
            submitScanCode(found, scanNoteTop || "Quét trực tiếp qua camera");
            setCameraActive(false);
            return;
          }
        }
      }
      if (!cancelled) {
        timerId = window.setTimeout(scanFrame, 260);
      }
    };

    setScanStatusMsg("Đang mở camera... Hãy đưa mã QR hoặc mã vạch vào khung hình.");
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setScanStatusMsg("Camera đang quét tự động mọi mã QR & mã vạch...");
        timerId = window.setTimeout(scanFrame, 350);
      })
      .catch(() => {
        setScanStatusMsg("Không thể truy cập camera. Bạn có thể dùng 'Quét từ ảnh' hoặc nhập/quét máy quét mã trực tiếp.");
        setCameraActive(false);
      });

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      streamRef?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraActive, scanNoteTop]);

  const isAdmin = user?.role === "admin";

  const addLog = (action: string, detail: string) => {
    const actor = user ? `${user.fullName} • ${user.username}` : "Admin • admin";
    const time = logTime();
    setLogs((prev) => [{ id: `lg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, time, actor, action, detail }, ...prev]);
  };

  const summary = useMemo(() => {
    const totalQty = assets.reduce((s, r) => s + Math.max(0, num(r.quantity, 0)), 0);
    const totalCodes = assets.length;
    const checkedCount = assets.filter((r) => r.checked).length;
    const totalBuy = assets.reduce((s, r) => s + rowTotal(r), 0);
    const totalDep = assets.reduce((s, r) => s + Math.min(rowTotal(r), Math.max(0, num(r.depreciated2026, 0))), 0);
    const totalRem = assets.reduce((s, r) => s + rowRemaining(r), 0);
    const activeCount = assets.filter((r) => r.status === "Đang sử dụng").length;
    const stockCount = assets.filter((r) => r.status === "Trong kho").length;
    const maintCount = assets.filter((r) => r.status === "Bảo trì").length;
    const depRate = totalBuy > 0 ? Math.round((totalDep / totalBuy) * 100) : 0;
    const remRate = totalBuy > 0 ? Math.round((totalRem / totalBuy) * 100) : 0;
    return { totalQty, totalCodes, checkedCount, totalBuy, totalDep, totalRem, activeCount, stockCount, maintCount, depRate, remRate };
  }, [assets]);

  const previewAmount = useMemo(() => Math.max(0, num(quantity, 0) * num(unitPrice, 0)), [quantity, unitPrice]);
  const previewRemaining = useMemo(() => {
    const dep = calcEstimatedDep(num(unitPrice, 0), num(quantity, 0), num(purchaseYear, 2026), num(lifeYears, 4));
    return Math.max(0, previewAmount - dep);
  }, [previewAmount, unitPrice, quantity, purchaseYear, lifeYears]);

  const triggerLogout = () => {
    clearUser();
    setCameraActive(false);
    setUser(null);
    setAuthKey((k) => k + 1);
    try {
      window.location.reload();
    } catch {}
  };

  if (!user) {
    return (
      <div style={{ position: "relative", minHeight: "100vh", overflow: "hidden" }}>
        <StarfieldCanvas />
        <div style={{ position: "relative", zIndex: 1 }}>
          <AuthScreen
            key={`auth-screen-${authKey}`}
            onAuthenticated={(acc) => {
              setUser(acc);
              setTab("assets");
            }}
          />
        </div>
      </div>
    );
  }

  const resetAssetForm = () => {
    setEditingId(null);
    setCode("");
    setName("");
    setCategory("Laptop");
    setStatus("Đang sử dụng");
    setQuantity("1");
    setUnitPrice("15000000");
    setPurchaseYear("2026");
    setLifeYears("4");
    setLocation("Kho B1");
    setHolder("Nguyễn Vũ Duy");
    setSpecs("");
    setInvoiceNo("");
    setWarrantyUntil("");
  };

  const handleSaveAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !name.trim()) return;

    const qty = Math.max(1, Math.round(num(quantity, 1)));
    const price = Math.max(0, num(unitPrice, 0));
    const yr = Math.max(1990, Math.round(num(purchaseYear, 2026)));
    const life = Math.max(1, Math.round(num(lifeYears, 4)));
    const cleanCode = (code.trim() || `TS-2026-${String(assets.length + 1).padStart(3, "0")}`).toUpperCase();

    if (editingId) {
      setAssets((prev) =>
        prev.map((r) => {
          if (r.id !== editingId) return r;
          return {
            ...r,
            code: cleanCode,
            name: name.trim(),
            category: category.trim() || "Thiết bị",
            status,
            quantity: qty,
            unitPrice: price,
            purchaseYear: yr,
            lifeYears: life,
            location: location.trim() || "Kho B1",
      specs: specs.trim() || undefined,
      invoiceNo: invoiceNo.trim() || undefined,
      warrantyUntil: warrantyUntil.trim() || undefined,
            holder: holder.trim() || "Chưa bàn giao",
            depreciated2026: calcEstimatedDep(price, qty, yr, life),
          };
        })
      );
      addLog("Cập nhật", `Sửa tài sản ${cleanCode} — ${name.trim()}`);
      resetAssetForm();
      setShowAssetForm(false);
      return;
    }

    const newRow: AssetRow = {
      id: `ast-${Date.now()}`,
      code: cleanCode,
      name: name.trim(),
      category: category.trim() || "Thiết bị",
      purchaseYear: yr,
      lifeYears: life,
      status,
      location: location.trim() || "Kho B1",
      specs: specs.trim() || undefined,
      invoiceNo: invoiceNo.trim() || undefined,
      warrantyUntil: warrantyUntil.trim() || undefined,
      holder: holder.trim() || "Chưa bàn giao",
      quantity: qty,
      unitPrice: price,
      depreciated2026: calcEstimatedDep(price, qty, yr, life),
      checked: false,
    };

    setAssets((prev) => [newRow, ...prev]);
    addLog("Thêm mới", `Thêm ${cleanCode} — ${newRow.name} (SL: ${qty})`);
    resetAssetForm();
    setShowAssetForm(false);
  };

  const startEditRow = (row: AssetRow) => {
    if (!isAdmin) return;
    setEditingId(row.id);
    setCode(row.code);
    setName(row.name);
    setCategory(row.category);
    setStatus(row.status);
    setQuantity(String(row.quantity));
    setUnitPrice(String(row.unitPrice));
    setPurchaseYear(String(row.purchaseYear));
    setLifeYears(String(row.lifeYears));
    setLocation(row.location);
    setHolder(row.holder);
    setSpecs(row.specs || "");
    setInvoiceNo(row.invoiceNo || "");
    setWarrantyUntil(row.warrantyUntil || "");
    setShowAssetForm(true);
  };

  const deleteRow = (row: AssetRow) => {
    if (!isAdmin) return;
    if (!window.confirm(`Xóa tài sản ${row.code} — ${row.name}? Thao tác này không hoàn tác được.`)) return;
    setAssets((prev) => prev.filter((r) => r.id !== row.id));
    addLog("Xóa", `Xóa tài sản ${row.code} — ${row.name}`);
  };

  const handleHandoverAction = (mode: "assign" | "recall") => {
    if (!isAdmin) return;
    const target = assets.find((r) => r.id === handoverAssetId) || assets[0];
    if (!target) return;
    const loanNote = handoverNote.trim() || undefined;
    const dueDate = handoverDue || undefined;
    const noteText =
      (mode === "assign" && dueDate ? ` • Hạn trả: ${dueDate}` : "") + (loanNote ? ` • Ghi chú: ${loanNote}` : "");

    if (mode === "assign") {
      const nextHolder = handoverHolder.trim() || "Nguyễn Vũ Duy";
      const nextDept = handoverDept.trim() || target.location;
      if (
        target.holder !== "Chưa bàn giao" &&
        target.holder !== nextHolder &&
        !window.confirm(`${target.code} đang do ${target.holder} giữ. Chuyển sang ${nextHolder}?`)
      )
        return;
      setAssets((prev) =>
        prev.map((r) =>
          r.id === target.id ? { ...r, holder: nextHolder, location: nextDept, status: "Đang sử dụng", loanNote, dueDate } : r
        )
      );
      addLog("Cấp phát", `Cấp phát ${target.code} — ${target.name} cho ${nextHolder} (${nextDept})${noteText}`);
    } else {
      if (!window.confirm(`Thu hồi ${target.code} — ${target.name} từ ${target.holder} về Kho B1?`)) return;
      setAssets((prev) =>
        prev.map((r) =>
          r.id === target.id ? { ...r, holder: "Chưa bàn giao", location: "Kho B1", status: "Trong kho", loanNote: undefined, dueDate: undefined } : r
        )
      );
      addLog("Thu hồi", `Thu hồi ${target.code} — ${target.name} về Kho B1${noteText}`);
    }
    setHandoverNote("");
    setHandoverDue("");
  };

  const toggleAssetChecked = (id: string) => {
    setAssets((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const nextChecked = !r.checked;
        addLog("Kiểm kê", `${nextChecked ? "Đánh dấu đã kiểm" : "Bỏ đánh dấu kiểm"} ${r.code} — ${r.name}`);
        return { ...r, checked: nextChecked };
      })
    );
  };

  const submitScanCode = (rawCode: string, rawNote: string) => {
    const clean = rawCode.trim();
    if (!clean) return;
    const upper = clean.toUpperCase();
    const matched = assets.find((r) => r.code.toUpperCase() === upper || r.name.toLowerCase().includes(clean.toLowerCase()));

    const nowTime = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    const entry: ScannedItem = {
      id: `sc-${Date.now()}`,
      code: matched ? matched.code : upper,
      label: matched ? "Mã tài sản / Sản phẩm nội bộ" : "Mã quét / Mã ngoài danh mục",
      title: matched ? matched.name : clean,
      note: rawNote.trim() || (matched ? "Đã kiểm kê qua trung tâm quét mã" : "Đã ghi nhận mã quét"),
      timeLabel: `Hôm nay, ${nowTime}`,
    };

    setScannedList((prev) => [entry, ...prev.slice(0, 19)]);
    if (matched) {
      setAssets((prev) =>
        prev.map((r) => (r.id === matched.id ? { ...r, checked: true, note: entry.note } : r))
      );
      addLog("Quét mã", `Kiểm kê thành công ${matched.code} — ${matched.name}`);
    } else {
      addLog("Quét mã", `Quét mã ${upper} (${entry.note})`);
    }
  };

  const handleExportInventoryCsv = () => {
    const headers = ["id", "code", "name", "category", "purchaseYear", "lifeYears", "status", "location", "holder", "quantity", "unitPrice", "specs", "invoiceNo", "warrantyUntil", "dueDate", "loanNote"] as const;
    const lines = [
      headers.join(","),
      ...assets.map((a) =>
        headers
          .map((h) => a[h])
          .map((v) => '"' + String(v ?? "").replace(/"/g, '""') + '"')
          .join(",")
      )
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kiem-ke-tai-san.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportInventoryCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !isAdmin) return;
    const reader = new FileReader();
    reader.onload = () => {
      input.value = "";
      const raw = String(reader.result || "").replace(/^\uFEFF/, "");
      const rows = raw.split(/\r?\n/).filter((r) => r.trim().length > 0);
      if (rows.length <= 1) return;
      const splitLine = (line: string) => {
        const out: string[] = [];
        let cur = "";
        let q = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (q && line[i + 1] === '"') { cur += '"'; i++; }
            else q = !q;
          } else if (ch === "," && !q) {
            out.push(cur.trim());
            cur = "";
          } else cur += ch;
        }
        out.push(cur.trim());
        return out;
      };
      // Đọc theo tên cột; ô trống hoặc cột thiếu thì giữ nguyên dữ liệu cũ.
      const header = splitLine(rows[0]).map((h) => h.toLowerCase());
      const mapByKey = new Map<string, Partial<AssetRow>>();
      for (let i = 1; i < rows.length; i++) {
        const c = splitLine(rows[i]);
        const get = (name: string) => c[header.indexOf(name.toLowerCase())] || "";
        const key = (get("code") || get("id")).toLowerCase();
        if (!key) continue;
        const patch: Partial<AssetRow> = {};
        const st = get("status");
        if (st === "Đang sử dụng" || st === "Trong kho" || st === "Bảo trì") patch.status = st;
        for (const f of ["location", "holder", "specs", "invoiceNo", "loanNote"] as const) {
          if (get(f)) patch[f] = get(f);
        }
        const until = toIsoDate(get("warrantyUntil"));
        if (until) patch.warrantyUntil = until;
        const due = toIsoDate(get("dueDate"));
        if (due) patch.dueDate = due;
        mapByKey.set(key, patch);
      }
      const findHit = (item: AssetRow) => mapByKey.get(item.code.toLowerCase()) || mapByKey.get(String(item.id).toLowerCase());
      const count = assets.filter((item) => findHit(item)).length;
      if (count === 0) {
        window.alert("Không có mã tài sản nào trong tệp khớp với danh mục.");
        return;
      }
      if (!window.confirm(`Ghi đè dữ liệu của ${count} tài sản từ tệp "${file.name}"?`)) return;
      setAssets((prev) => prev.map((item) => ({ ...item, ...findHit(item) })));
      addLog("Cập nhật", `Nhập CSV "${file.name}": cập nhật ${count} tài sản`);
    };
    reader.readAsText(file, "utf-8");
  };

  // Không dùng useMemo: đoạn này nằm sau `return` của màn đăng nhập (quy tắc hooks).
  const filteredAssets = (() => {
    const q = searchAsset.trim().toLowerCase();
    return assets.filter((r) => {
      const okStatus = filterStatus === "ALL" || r.status === filterStatus;
      const okQ =
        !q ||
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.holder.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q);
      return okStatus && okQ;
    });
  })();

  const filteredScanAssets = (() => {
    const q = scanSearch.trim().toLowerCase();
    return assets.filter((r) => {
      const okFilter = scanFilter === "ALL" || (scanFilter === "CHECKED" ? r.checked : !r.checked);
      const okQ = !q || r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.location.toLowerCase().includes(q);
      return okFilter && okQ;
    });
  })();

  const checkPct = summary.totalCodes > 0 ? Math.round((summary.checkedCount / summary.totalCodes) * 100) : 0;

  // Ngữ cảnh cho trợ lý AI; chỉ dựng khi người dùng gửi câu hỏi. Giới hạn số dòng để vừa context của model.
  const buildAiContext = (): string => {
    const line = (r: AssetRow) => {
      const w = warrantyState(r.warrantyUntil);
      return [
        r.code, r.name, r.category, r.status, r.location, `giữ: ${r.holder}`, `SL ${r.quantity}`,
        `nguyên giá ${fmtVnd(rowTotal(r))}`, `còn lại ${fmtVnd(rowRemaining(r))}`, `mua ${r.purchaseYear}, khấu hao ${r.lifeYears} năm`,
        r.warrantyUntil ? `BH đến ${r.warrantyUntil}${w === "expired" ? " (HẾT HẠN)" : w === "soon" ? " (SẮP HẾT)" : ""}` : "chưa có hạn BH",
        r.checked ? "đã kiểm kê" : "chưa kiểm kê",
        r.dueDate ? `hạn trả ${r.dueDate}${isOverdue(r.dueDate) ? " (QUÁ HẠN)" : ""}` : "",
        r.note ? `ghi chú: ${r.note.slice(0, 80)}` : "",
      ].filter(Boolean).join(" | ");
    };
    const list = (rows: AssetRow[], max: number) =>
      rows.slice(0, max).map(line).join("\n") + (rows.length > max ? `\n(còn ${rows.length - max} mã không liệt kê)` : "") || "(không có)";

    return [
      `Hôm nay: ${new Date().toLocaleDateString("vi-VN")}. Người hỏi có quyền: ${user.role}. Tab đang mở: ${navItems.find((n) => n.key === tab)?.label}.`,
      `KPI: ${summary.totalCodes} mã, ${summary.totalQty} thiết bị; đang dùng ${summary.activeCount}, trong kho ${summary.stockCount}, bảo trì ${summary.maintCount}; kiểm kê ${summary.checkedCount}/${summary.totalCodes}; nguyên giá ${fmtVnd(summary.totalBuy)}, đã khấu hao ${fmtVnd(summary.totalDep)}, còn lại ${fmtVnd(summary.totalRem)}.`,
      `Cảnh báo bảo hành:\n${list(assets.filter((r) => warrantyState(r.warrantyUntil)), 8)}`,
      `Đang bảo trì:\n${list(assets.filter((r) => r.status === "Bảo trì"), 8)}`,
      `Danh mục theo bộ lọc hiện tại (từ khóa "${searchAsset}", trạng thái ${filterStatus}):\n${list(filteredAssets, 12)}`,
      `Lịch sử gần đây:\n${logs.slice(0, 6).map((l) => `${l.time} [${l.action}] ${l.detail}`).join("\n")}`,
    ].join("\n\n").slice(0, 8000);
  };

  const glassCard: React.CSSProperties = {
    background: "linear-gradient(180deg, rgba(15, 25, 45, 0.76) 0%, rgba(9, 16, 30, 0.82) 100%)",
    backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    boxShadow: "0 12px 32px -12px rgba(2, 6, 23, 0.75)",
    borderRadius: "16px",
  };

  const inputModern: React.CSSProperties = {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "10px",
    background: "rgba(6, 12, 24, 0.88)",
    border: "1px solid rgba(71, 85, 105, 0.65)",
    color: "#f8fafc",
    fontSize: "0.9rem",
    boxSizing: "border-box",
    outline: "none",
  };

  const primaryBtn: React.CSSProperties = {
    padding: "10px 16px",
    borderRadius: "10px",
    background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
    border: "1px solid rgba(96, 165, 250, 0.45)",
    boxShadow: "0 6px 18px -6px rgba(37, 99, 235, 0.75)",
    color: "#ffffff",
    fontSize: "0.86rem",
    fontWeight: 700,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  const ghostBtn: React.CSSProperties = {
    padding: "9px 14px",
    borderRadius: "10px",
    background: "rgba(30, 41, 59, 0.65)",
    border: "1px solid rgba(100, 116, 139, 0.45)",
    color: "#e2e8f0",
    fontSize: "0.84rem",
    fontWeight: 600,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  const navItems: { key: TabKey; label: string }[] = [
    { key: "assets", label: "Tài sản & Giá trị" },
    { key: "handover", label: "Cấp phát & Thu hồi" },
    { key: "maintenance", label: "Bảo trì" },
    { key: "scan", label: "Quét mã & Kiểm kê" },
    { key: "report", label: "Báo cáo" },
    { key: "logs", label: "Nhật ký" },
    { key: "roles", label: "Hồ sơ & Phân quyền" },
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        position: "relative",
        background: "transparent",
        color: "#e2e8f0",
        padding: "20px clamp(20px, 3vw, 44px) 48px",
        boxSizing: "border-box",
      }}
    >
      <StarfieldCanvas />

      <div style={{ position: "relative", zIndex: 1, width: "100%", display: "flex", flexDirection: "column", gap: "16px" }}>
        {/* Header Enterprise SaaS */}
        <header style={{ ...glassCard, padding: "14px 20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)",
                    boxShadow: "0 6px 16px -4px rgba(56, 189, 248, 0.6)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: "0.95rem",
                    color: "#fff",
                  }}
                >
                  D
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: "1.02rem", color: "#f8fafc", letterSpacing: "-0.01em" }}>
                    Duy Asset Hub
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Hệ thống quản lý tài sản & kiểm kê tập trung</div>
                </div>
              </div>

              <div style={{ height: "24px", width: "1px", background: "rgba(148, 163, 184, 0.2)" }} />

              <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap", fontSize: "0.84rem", color: "#94a3b8" }}>
                <span>
                  Quy mô: <strong style={{ color: "#f8fafc" }}>{summary.totalQty} thiết bị</strong>
                </span>
                <span>
                  Kiểm kê:{" "}
                  <strong style={{ color: "#6ee7b7" }}>
                    {summary.checkedCount}/{summary.totalCodes} ({checkPct}%)
                  </strong>
                </span>
                <span>
                  Giá trị ròng: <strong style={{ color: "#38bdf8" }}>{fmtVnd(summary.totalRem)}</strong>
                </span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "6px 12px",
                  borderRadius: "999px",
                  background: "rgba(30, 41, 59, 0.7)",
                  border: "1px solid rgba(96, 165, 250, 0.3)",
                  fontSize: "0.8rem",
                }}
              >
                <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#10b981" }} />
                <span style={{ color: "#cbd5e1" }}>{user.fullName}</span>
                <span
                  style={{
                    padding: "1px 7px",
                    borderRadius: "999px",
                    background: isAdmin ? "rgba(59, 130, 246, 0.28)" : "rgba(16, 185, 129, 0.25)",
                    color: isAdmin ? "#93c5fd" : "#6ee7b7",
                    fontWeight: 700,
                    fontSize: "0.72rem",
                    textTransform: "uppercase",
                  }}
                >
                  {user.role}
                </span>
              </div>

              <button type="button" onClick={triggerLogout} style={ghostBtn}>
                Đăng xuất
              </button>
            </div>
          </div>

          <nav
            style={{
              display: "flex",
              gap: "6px",
              flexWrap: "wrap",
              marginTop: "14px",
              paddingTop: "12px",
              borderTop: "1px solid rgba(148, 163, 184, 0.12)",
            }}
          >
            {navItems.map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  style={{
                    padding: "8px 15px",
                    borderRadius: "10px",
                    border: active ? "1px solid rgba(59, 130, 246, 0.55)" : "1px solid transparent",
                    background: active ? "rgba(37, 99, 235, 0.26)" : "transparent",
                    boxShadow: active ? "0 4px 14px -4px rgba(37, 99, 235, 0.5)" : "none",
                    color: active ? "#f8fafc" : "#94a3b8",
                    fontSize: "0.86rem",
                    fontWeight: active ? 700 : 500,
                    cursor: "pointer",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* TAB 1: TÀI SẢN & GIÁ TRỊ */}
        {tab === "assets" && (
          <>
            {/* 4 Thẻ KPI hiện đại có thanh tiến độ */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 600 }}>TỔNG QUY MÔ TÀI SẢN</span>
                  <span style={{ fontSize: "0.76rem", color: "#7dd3fc", background: "rgba(56, 189, 248, 0.14)", padding: "2px 8px", borderRadius: "999px" }}>
                    {summary.totalCodes} mã
                  </span>
                </div>
                <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#f8fafc", marginTop: "8px" }}>
                  {summary.totalQty} <span style={{ fontSize: "0.95rem", fontWeight: 500, color: "#94a3b8" }}>sản phẩm</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "8px" }}>
                  {summary.activeCount} đang dùng • {summary.stockCount} trong kho • {summary.maintCount} bảo trì
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 600 }}>TỔNG NGUYÊN GIÁ ĐẦU TƯ</span>
                  <span style={{ fontSize: "0.76rem", color: "#93c5fd", background: "rgba(59, 130, 246, 0.16)", padding: "2px 8px", borderRadius: "999px" }}>
                    100% vốn
                  </span>
                </div>
                <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#38bdf8", marginTop: "8px" }}>
                  {fmtVnd(summary.totalBuy)}
                </div>
                <div style={{ height: "5px", borderRadius: "999px", background: "rgba(30, 41, 59, 0.9)", marginTop: "11px", overflow: "hidden" }}>
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(90deg, #3b82f6, #38bdf8)" }} />
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 600 }}>ĐÃ KHẤU HAO (2026)</span>
                  <span style={{ fontSize: "0.76rem", color: "#fcd34d", background: "rgba(245, 158, 11, 0.16)", padding: "2px 8px", borderRadius: "999px" }}>
                    {summary.depRate}% nguyên giá
                  </span>
                </div>
                <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#fbbf24", marginTop: "8px" }}>
                  {fmtVnd(summary.totalDep)}
                </div>
                <div style={{ height: "5px", borderRadius: "999px", background: "rgba(30, 41, 59, 0.9)", marginTop: "11px", overflow: "hidden" }}>
                  <div style={{ width: `${summary.depRate}%`, height: "100%", background: "linear-gradient(90deg, #f59e0b, #fbbf24)" }} />
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 600 }}>GIÁ TRỊ RÒNG CÒN LẠI</span>
                  <span style={{ fontSize: "0.76rem", color: "#6ee7b7", background: "rgba(16, 185, 129, 0.16)", padding: "2px 8px", borderRadius: "999px" }}>
                    {summary.remRate}% bảo toàn
                  </span>
                </div>
                <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#34d399", marginTop: "8px" }}>
                  {fmtVnd(summary.totalRem)}
                </div>
                <div style={{ height: "5px", borderRadius: "999px", background: "rgba(30, 41, 59, 0.9)", marginTop: "11px", overflow: "hidden" }}>
                  <div style={{ width: `${summary.remRate}%`, height: "100%", background: "linear-gradient(90deg, #10b981, #34d399)" }} />
                </div>
              </div>
            </section>

            {/* Form Thêm / Sửa mở gọn khi cần */}
            {isAdmin && showAssetForm && (
              <form onSubmit={handleSaveAsset} style={{ ...glassCard, padding: "20px 22px", border: "1px solid rgba(59, 130, 246, 0.4)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "1rem", color: "#f8fafc" }}>
                      {editingId ? "Cập nhật thông tin tài sản" : "Thêm tài sản / sản phẩm mới"}
                    </div>
                    <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "2px" }}>
                      Thành tiền dự kiến: <strong style={{ color: "#38bdf8" }}>{fmtVnd(previewAmount)}</strong> • Giá trị còn lại (2026):{" "}
                      <strong style={{ color: "#34d399" }}>{fmtVnd(previewRemaining)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetAssetForm();
                      setShowAssetForm(false);
                    }}
                    style={ghostBtn}
                  >
                    Đóng biểu mẫu
                  </button>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr 1fr 1fr", gap: "12px" }}>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Mã sản phẩm / TS</div>
                    <input style={inputModern} placeholder="VD: TS-2026-010" value={code} onChange={(e) => setCode(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Tên sản phẩm / tài sản *</div>
                    <input style={inputModern} placeholder="Nhập tên thiết bị hoặc sản phẩm..." value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Danh mục</div>
                    <input style={inputModern} value={category} onChange={(e) => setCategory(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Trạng thái</div>
                    <select style={inputModern} value={status} onChange={(e) => setStatus(e.target.value as AssetStatus)}>
                      <option value="Đang sử dụng">Đang sử dụng</option>
                      <option value="Trong kho">Trong kho</option>
                      <option value="Bảo trì">Bảo trì</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "12px", marginTop: "12px" }}>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Số lượng</div>
                    <input type="number" style={inputModern} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Đơn giá (đ)</div>
                    <input type="number" style={inputModern} value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Năm mua</div>
                    <input type="number" style={inputModern} value={purchaseYear} onChange={(e) => setPurchaseYear(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Khấu hao (năm)</div>
                    <input type="number" style={inputModern} value={lifeYears} onChange={(e) => setLifeYears(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Vị trí / Kho</div>
                    <input style={inputModern} value={location} onChange={(e) => setLocation(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Người phụ trách</div>
                    <input style={inputModern} value={holder} onChange={(e) => setHolder(e.target.value)} />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "12px", marginTop: "12px" }}>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Thông số kỹ thuật</div>
                    <input style={inputModern} value={specs} onChange={(e) => setSpecs(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Số hóa đơn</div>
                    <input style={inputModern} value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "5px" }}>Hạn bảo hành</div>
                    <input type="date" style={{ ...inputModern, colorScheme: "dark" }} value={warrantyUntil} onChange={(e) => setWarrantyUntil(e.target.value)} />
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "14px" }}>
                  <button type="button" onClick={resetAssetForm} style={ghostBtn}>
                    Xóa trắng
                  </button>
                  <button type="submit" style={primaryBtn}>
                    {editingId ? "Lưu thay đổi" : "Lưu sản phẩm"}
                  </button>
                </div>
              </form>
            )}

            {/* Bảng Danh mục Tài sản chuẩn Enterprise */}
            <section style={{ ...glassCard, padding: "20px 22px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#f8fafc" }}>
                    Danh mục tài sản & khấu hao chi tiết
                  </h2>
                  <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "3px" }}>
                    Hiển thị {filteredAssets.length} trên tổng số {assets.length} mã thiết bị đang quản lý
                  </div>
                </div>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", flex: 1, justifyContent: "flex-end", minWidth: "300px" }}>
                  <input
                    style={{ ...inputModern, maxWidth: "340px" }}
                    placeholder="Tìm theo mã, tên, danh mục, người giữ..."
                    value={searchAsset}
                    onChange={(e) => setSearchAsset(e.target.value)}
                  />
                  <select
                    style={{ ...inputModern, width: "175px" }}
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as "ALL" | AssetStatus)}
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="Đang sử dụng">Đang sử dụng</option>
                    <option value="Trong kho">Trong kho</option>
                    <option value="Bảo trì">Bảo trì</option>
                  </select>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        if (showAssetForm && !editingId) {
                          setShowAssetForm(false);
                        } else {
                          resetAssetForm();
                          setShowAssetForm(true);
                        }
                      }}
                      style={primaryBtn}
                    >
                      {showAssetForm && !editingId ? "Thu gọn" : "+ Thêm sản phẩm"}
                    </button>

                  )}
              <button type="button" style={ghostBtn} onClick={handleExportInventoryCsv}>
                Xuất kiểm kê CSV
              </button>
              {isAdmin && (
                <label style={{ ...ghostBtn, cursor: "pointer", display: "inline-flex", alignItems: "center" }}>
                  Nhập kiểm kê CSV
                  <input type="file" accept=".csv,text/csv" onChange={handleImportInventoryCsv} style={{ display: "none" }} />
                </label>
              )}
                </div>
              </div>

              {assets.some((r) => warrantyState(r.warrantyUntil)) && (
                <div role="alert" style={{ marginBottom: "12px", padding: "10px 14px", borderRadius: "10px", background: "rgba(245, 158, 11, 0.15)", border: "1px solid rgba(245, 158, 11, 0.4)", color: "#fcd34d", fontSize: "0.84rem" }}>
                  Cảnh báo bảo hành:{" "}
                  {assets
                    .filter((r) => warrantyState(r.warrantyUntil))
                    .map((r) => `${r.code} (${warrantyState(r.warrantyUntil) === "expired" ? "đã hết hạn" : "sắp hết hạn"} ${r.warrantyUntil})`)
                    .join(" • ")}
                </div>
              )}

              <div style={{ overflowX: "auto", borderRadius: "12px", border: "1px solid rgba(51, 65, 85, 0.55)" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                  <thead>
                    <tr
                      style={{
                        textAlign: "left",
                        color: "#94a3b8",
                        fontSize: "0.78rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        background: "rgba(6, 12, 24, 0.85)",
                        borderBottom: "1px solid rgba(71, 85, 105, 0.55)",
                      }}
                    >
                      <th style={{ padding: "12px 14px" }}>Mã TS</th>
                      <th style={{ padding: "12px 14px" }}>Tên thiết bị / Danh mục</th>
                      <th style={{ padding: "12px 14px" }}>Trạng thái</th>
                      <th style={{ padding: "12px 14px" }}>Vị trí & Người giữ</th>
                      <th style={{ padding: "12px 14px", textAlign: "center" }}>SL</th>
                      <th style={{ padding: "12px 14px", textAlign: "right" }}>Đơn giá</th>
                      <th style={{ padding: "12px 14px", textAlign: "right" }}>Tổng giá trị</th>
                      <th style={{ padding: "12px 14px", textAlign: "right" }}>Còn lại (2026)</th>
                      <th style={{ padding: "12px 14px", textAlign: "right" }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAssets.map((r) => {
                      const tot = rowTotal(r);
                      const rem = rowRemaining(r);
                      const remRatio = tot > 0 ? Math.round((rem / tot) * 100) : 100;
                      const isHover = hoveredRowId === r.id;
                      return (
                        <tr
                          key={r.id}
                          onMouseEnter={() => setHoveredRowId(r.id)}
                          onMouseLeave={() => setHoveredRowId(null)}
                          style={{
                            borderBottom: "1px solid rgba(51, 65, 85, 0.35)",
                            background: isHover ? "rgba(30, 58, 138, 0.16)" : "transparent",
                            transition: "background-color 0.14s ease",
                          }}
                        >
                          <td style={{ padding: "16px 16px", fontWeight: 700, color: "#60a5fa", whiteSpace: "nowrap", fontFamily: "monospace", fontSize: "0.88rem" }}>
                            {r.code}
                          </td>
                          <td style={{ padding: "16px 16px" }}>
                            <div style={{ fontWeight: 600, color: "#f8fafc" }}>
                              {r.name}
                              {warrantyState(r.warrantyUntil) && (
                                <span
                                  style={{
                                    marginLeft: "8px",
                                    padding: "2px 8px",
                                    borderRadius: "999px",
                                    fontSize: "0.7rem",
                                    fontWeight: 700,
                                    whiteSpace: "nowrap",
                                    ...(warrantyState(r.warrantyUntil) === "expired"
                                      ? { background: "rgba(127, 29, 29, 0.28)", border: "1px solid rgba(248, 113, 113, 0.45)", color: "#fca5a5" }
                                      : { background: "rgba(245, 158, 11, 0.15)", border: "1px solid rgba(245, 158, 11, 0.4)", color: "#fcd34d" }),
                                  }}
                                >
                                  {warrantyState(r.warrantyUntil) === "expired" ? "Hết bảo hành" : "Sắp hết BH"}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "3px" }}>
                              {r.category} • Mua {r.purchaseYear} • Vòng đời {r.lifeYears} năm
                            </div>
                            {(r.specs || r.invoiceNo || r.warrantyUntil) && (
                              <div style={{ fontSize: "0.76rem", color: warrantyState(r.warrantyUntil) ? "#fcd34d" : "#94a3b8", marginTop: "3px" }}>
                                {[r.specs, r.invoiceNo && `HĐ ${r.invoiceNo}`, r.warrantyUntil && `BH đến ${r.warrantyUntil}`].filter(Boolean).join(" • ")}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: "16px 16px" }}>
                            <StatusBadge status={r.status} />
                          </td>
                          <td style={{ padding: "16px 16px" }}>
                            <div style={{ color: "#e2e8f0", fontWeight: 500 }}>{r.holder}</div>
                            <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "2px" }}>{r.location}</div>
                          </td>
                          <td style={{ padding: "16px 16px", textAlign: "center", fontWeight: 700, color: "#f8fafc" }}>{r.quantity}</td>
                          <td style={{ padding: "16px 16px", textAlign: "right", color: "#cbd5e1", whiteSpace: "nowrap" }}>{fmtVnd(r.unitPrice)}</td>
                          <td style={{ padding: "16px 16px", textAlign: "right", fontWeight: 700, color: "#38bdf8", whiteSpace: "nowrap" }}>{fmtVnd(tot)}</td>
                          <td style={{ padding: "16px 16px", textAlign: "right", whiteSpace: "nowrap" }}>
                            <div style={{ fontWeight: 700, color: "#34d399" }}>{fmtVnd(rem)}</div>
                            <div style={{ fontSize: "0.73rem", color: "#94a3b8", marginTop: "2px" }}>Còn {remRatio}%</div>
                          </td>
                          <td style={{ padding: "16px 16px", textAlign: "right", whiteSpace: "nowrap" }}>
                            {isAdmin ? (
                              <div style={{ display: "inline-flex", gap: "6px" }}>
                                <button
                                  type="button"
                                  onClick={() => startEditRow(r)}
                                  style={{
                                    padding: "6px 11px",
                                    borderRadius: "8px",
                                    background: "rgba(30, 41, 59, 0.85)",
                                    border: "1px solid rgba(100, 116, 139, 0.5)",
                                    color: "#f1f5f9",
                                    fontSize: "0.8rem",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                  }}
                                >
                                  Sửa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteRow(r)}
                                  style={{
                                    padding: "6px 11px",
                                    borderRadius: "8px",
                                    background: "rgba(127, 29, 29, 0.28)",
                                    border: "1px solid rgba(248, 113, 113, 0.45)",
                                    color: "#fca5a5",
                                    fontSize: "0.8rem",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                  }}
                                >
                                  Xóa
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>Chỉ xem</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Thanh điều hướng & tổng hợp nhanh cuối bảng */}
              <div
                style={{
                  marginTop: "14px",
                  paddingTop: "14px",
                  borderTop: "1px solid rgba(148, 163, 184, 0.14)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", gap: "18px", flexWrap: "wrap", fontSize: "0.84rem", color: "#94a3b8" }}>
                  <span>
                    Đang sử dụng: <strong style={{ color: "#6ee7b7" }}>{summary.activeCount}</strong>
                  </span>
                  <span>
                    Trong kho: <strong style={{ color: "#7dd3fc" }}>{summary.stockCount}</strong>
                  </span>
                  <span>
                    Bảo trì: <strong style={{ color: "#fcd34d" }}>{summary.maintCount}</strong>
                  </span>
                  <span>
                    Tiến độ kiểm kê: <strong style={{ color: "#f8fafc" }}>{summary.checkedCount}/{summary.totalCodes} ({checkPct}%)</strong>
                  </span>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <button type="button" onClick={() => setTab("handover")} style={ghostBtn}>
                    Cấp phát / Thu hồi
                  </button>
                  <button type="button" onClick={() => setTab("scan")} style={primaryBtn}>
                    Mở Quét mã & Kiểm kê
                  </button>
                </div>
              </div>
            </section>

            {/* Khối 2 cột phía dưới lấp đầy màn hình và hiển thị thống kê + nhật ký trực tiếp */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "16px" }}>
              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "#f8fafc" }}>
                      Phân bổ giá trị theo danh mục
                    </h3>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "2px" }}>
                      Tỷ trọng nguyên giá đầu tư trên tổng {fmtVnd(summary.totalBuy)}
                    </div>
                  </div>
                  <span style={{ fontSize: "0.76rem", color: "#93c5fd", background: "rgba(59, 130, 246, 0.14)", padding: "3px 9px", borderRadius: "999px" }}>
                    Trực quan
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {Object.values(
                    assets.reduce<Record<string, { cat: string; qty: number; val: number }>>((acc, item) => {
                      const k = item.category || "Thiết bị";
                      if (!acc[k]) acc[k] = { cat: k, qty: 0, val: 0 };
                      acc[k].qty += Math.max(0, num(item.quantity, 0));
                      acc[k].val += rowTotal(item);
                      return acc;
                    }, {})
                  ).map((grp) => {
                    const pct = summary.totalBuy > 0 ? Math.min(100, Math.round((grp.val / summary.totalBuy) * 100)) : 0;
                    return (
                      <div key={grp.cat}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", marginBottom: "5px" }}>
                          <span style={{ color: "#e2e8f0", fontWeight: 600 }}>
                            {grp.cat} <span style={{ color: "#94a3b8", fontWeight: 400 }}>({grp.qty} SP • {pct}%)</span>
                          </span>
                          <span style={{ color: "#38bdf8", fontWeight: 700 }}>{fmtVnd(grp.val)}</span>
                        </div>
                        <div style={{ height: "7px", borderRadius: "999px", background: "rgba(30, 41, 59, 0.85)", overflow: "hidden" }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: "100%",
                              borderRadius: "999px",
                              background: "linear-gradient(90deg, #3b82f6, #10b981)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "#f8fafc" }}>
                      Hoạt động & kiểm kê gần đây
                    </h3>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "2px" }}>
                      Cập nhật tức thì mọi thao tác cấp phát, bảo trì và quét mã
                    </div>
                  </div>
                  <button type="button" onClick={() => setTab("logs")} style={ghostBtn}>
                    Xem tất cả
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {logs.slice(0, 4).map((l) => (
                    <div
                      key={l.id}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "10px",
                        background: "rgba(6, 12, 24, 0.72)",
                        border: "1px solid rgba(71, 85, 105, 0.42)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        fontSize: "0.83rem",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <span style={{ color: "#38bdf8", fontWeight: 700, marginRight: "6px" }}>[{l.action}]</span>
                        <span style={{ color: "#e2e8f0" }}>{l.detail}</span>
                      </div>
                      <span style={{ color: "#94a3b8", fontSize: "0.76rem", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {l.time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        {/* TAB 2: CẤP PHÁT & THU HỒI */}
        {tab === "handover" && (
          <>
            <section style={{ ...glassCard, padding: "24px 26px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "18px" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "#f8fafc" }}>
                    Điều chuyển, cấp phát & thu hồi tài sản
                  </h2>
                  <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "#94a3b8" }}>
                    Cập nhật người phụ trách, phòng ban sử dụng hoặc thu hồi thiết bị về kho lưu trữ
                  </p>
                </div>
                <div style={{ display: "flex", gap: "14px", fontSize: "0.84rem", color: "#94a3b8" }}>
                  <span>
                    Đã bàn giao: <strong style={{ color: "#6ee7b7" }}>{summary.activeCount}</strong>
                  </span>
                  <span>
                    Sẵn sàng trong kho: <strong style={{ color: "#7dd3fc" }}>{summary.stockCount}</strong>
                  </span>
                  <span>
                    Đang bảo trì: <strong style={{ color: "#fcd34d" }}>{summary.maintCount}</strong>
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>Chọn thiết bị / sản phẩm cần điều chuyển</div>
                  <select style={inputModern} value={handoverAssetId} onChange={(e) => setHandoverAssetId(e.target.value)}>
                    {assets.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} — {r.name} (SL: {r.quantity} • {r.status} • {r.holder})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px" }}>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>Người nhận / Phụ trách</div>
                    <select
                      style={{ width: "100%", padding: "10px 14px", borderRadius: "10px", background: "rgba(9, 15, 29, 0.92)", border: "1px solid rgba(71, 85, 105, 0.65)", color: "#f8fafc", fontSize: "0.9rem", cursor: "pointer", appearance: "auto" }}
                      value={handoverHolder}
                      onChange={(e) => {
                        const chosen = e.target.value;
                        setHandoverHolder(chosen);
                        try {
                          const raw = window.localStorage.getItem("duy_asset_hub_accounts_v1");
                          const arr = raw ? JSON.parse(raw) : [];
                          const u = Array.isArray(arr)
                            ? arr.find((item: any) => (item.fullName || item.username) === chosen)
                            : null;
                          if (u && u.department) {
                            setHandoverDept(u.department);
                          }
                        } catch {}
                      }}
                    >
                      {(() => {
                        let list: Array<{ fullName?: string; username: string; role?: string; department?: string }> = [];
                        try {
                          const raw = window.localStorage.getItem("duy_asset_hub_accounts_v1");
                          const parsed = raw ? JSON.parse(raw) : [];
                          if (Array.isArray(parsed)) list = parsed;
                        } catch {}
                        const opts = list.map((u) => ({
                          value: u.fullName || u.username,
                          label: `${u.fullName || u.username} (${u.role === "admin" ? "Quản trị viên" : "Nhân viên"} — ${u.username})`,
                        }));
                        const exists = opts.some((o) => o.value === handoverHolder);
                        return (
                          <>
                            <option value="">-- Chọn người nhận / phụ trách (đã đăng ký) --</option>
                            {!exists && handoverHolder && handoverHolder !== "Chưa bàn giao" && (
                              <option value={handoverHolder}>{handoverHolder}</option>
                            )}
                            {opts.map((o) => (
                              <option key={o.value + o.label} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </>
                        );
                      })()}
                    </select>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>Phòng ban / Vị trí sử dụng</div>
                    <select
                      style={{ width: "100%", padding: "10px 14px", borderRadius: "10px", background: "rgba(9, 15, 29, 0.92)", border: "1px solid rgba(71, 85, 105, 0.65)", color: "#f8fafc", fontSize: "0.9rem", cursor: "pointer", appearance: "auto" }}
                      value={handoverDept}
                      onChange={(e) => setHandoverDept(e.target.value)}
                    >
                      {(() => {
                        const depts = new Set<string>([
                          "Phòng Kỹ thuật A2",
                          "Văn phòng chính",
                          "Phòng Hành chính - Nhân sự",
                          "Phòng Kế toán - Tài chính",
                          "Phòng Kinh doanh",
                          "Kho B1",
                        ]);
                        try {
                          const raw = window.localStorage.getItem("duy_asset_hub_accounts_v1");
                          const parsed = raw ? JSON.parse(raw) : [];
                          if (Array.isArray(parsed)) {
                            parsed.forEach((u: any) => {
                              if (u && typeof u.department === "string" && u.department.trim()) {
                                depts.add(u.department.trim());
                              }
                            });
                          }
                        } catch {}
                        if (handoverDept && handoverDept.trim()) {
                          depts.add(handoverDept.trim());
                        }
                        return (
                          <>
                            <option value="">-- Chọn phòng ban / vị trí sử dụng --</option>
                            {Array.from(depts).map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </>
                        );
                      })()}
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "10px", marginTop: "4px", flexWrap: "wrap" }}>
                  <input style={{ ...inputModern, maxWidth: "280px" }} value={handoverNote} onChange={(e) => setHandoverNote(e.target.value)} placeholder="Ghi chú bàn giao / mượn-trả..." />
                  <input type="date" aria-label="Hạn trả" title="Hạn trả (nếu cho mượn)" style={{ ...inputModern, width: "170px", colorScheme: "dark" }} value={handoverDue} onChange={(e) => setHandoverDue(e.target.value)} />
                  <button type="button" disabled={!isAdmin} title={isAdmin ? undefined : "Chỉ ADMIN"} onClick={() => handleHandoverAction("assign")} style={{ ...primaryBtn, opacity: isAdmin ? 1 : 0.5 }}>
                    Cấp phát tài sản
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHandoverAction("recall")}
                    disabled={!isAdmin}
                    style={{
                      opacity: isAdmin ? 1 : 0.5,
                      padding: "10px 16px",
                      borderRadius: "10px",
                      background: "rgba(245, 158, 11, 0.2)",
                      border: "1px solid rgba(245, 158, 11, 0.5)",
                      color: "#fcd34d",
                      fontSize: "0.86rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Thu hồi về kho
                  </button>
                </div>
              </div>
            </section>

            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "16px", alignItems: "stretch" }}>
              <div style={{ ...glassCard, padding: "22px 24px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#f8fafc" }}>
                        Tình trạng bàn giao từng thiết bị
                      </h3>
                      <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "3px" }}>
                        Bấm chọn nhanh một thiết bị để nạp vào form điều chuyển phía trên
                      </div>
                    </div>
                    <span style={{ fontSize: "0.78rem", color: "#93c5fd", background: "rgba(59, 130, 246, 0.14)", padding: "4px 10px", borderRadius: "999px" }}>
                      {assets.length} mã
                    </span>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {assets.map((r) => {
                      const selected = r.id === handoverAssetId;
                      return (
                        <div
                          key={r.id}
                          style={{
                            padding: "14px 16px",
                            borderRadius: "12px",
                            background: selected ? "rgba(37, 99, 235, 0.18)" : "rgba(6, 12, 24, 0.76)",
                            border: selected ? "1px solid rgba(96, 165, 250, 0.6)" : "1px solid rgba(71, 85, 105, 0.45)",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "12px",
                            flexWrap: "wrap",
                          }}
                        >
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <strong style={{ color: "#60a5fa", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.code}</strong>
                              <strong style={{ color: "#f8fafc", fontSize: "0.92rem" }}>{r.name}</strong>
                              <StatusBadge status={r.status} />
                            </div>
                            <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "5px" }}>
                              Đang giữ: <strong style={{ color: "#e2e8f0" }}>{r.holder}</strong> • {r.location} • SL: {r.quantity}
                              {r.dueDate && (
                                <span style={{ color: isOverdue(r.dueDate) ? "#fca5a5" : "#fcd34d" }}> • Hạn trả {r.dueDate}{isOverdue(r.dueDate) ? " (QUÁ HẠN)" : ""}</span>
                              )}
                              {r.loanNote && <span> • {r.loanNote}</span>}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setHandoverAssetId(r.id);
                              if (r.holder && r.holder !== "Chưa bàn giao") setHandoverHolder(r.holder);
                              if (r.location) setHandoverDept(r.location);
                            }}
                            style={ghostBtn}
                          >
                            {selected ? "Đang chọn" : "Chọn"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ ...glassCard, padding: "22px 24px", flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#f8fafc" }}>
                        Lịch sử cấp phát & thu hồi
                      </h3>
                      <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "3px" }}>
                        Theo dõi các lượt bàn giao và thu hồi thiết bị gần đây
                      </div>
                    </div>
                    <button type="button" onClick={() => setTab("logs")} style={ghostBtn}>
                      Nhật ký đầy đủ
                    </button>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {logs.filter((l) => l.action === "Cấp phát" || l.action === "Thu hồi").slice(0, 6).map((l) => (
                      <div
                        key={l.id}
                        style={{
                          padding: "12px 14px",
                          borderRadius: "10px",
                          background: "rgba(6, 12, 24, 0.76)",
                          border: "1px solid rgba(71, 85, 105, 0.45)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "10px",
                          fontSize: "0.84rem",
                        }}
                      >
                        <div>
                          <span
                            style={{
                              color: l.action === "Thu hồi" ? "#fcd34d" : "#6ee7b7",
                              fontWeight: 700,
                              marginRight: "8px",
                            }}
                          >
                            [{l.action}]
                          </span>
                          <span style={{ color: "#e2e8f0" }}>{l.detail}</span>
                        </div>
                        <span style={{ color: "#94a3b8", fontSize: "0.78rem", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                          {l.time}
                        </span>
                      </div>
                    ))}
                    {logs.filter((l) => l.action === "Cấp phát" || l.action === "Thu hồi").length === 0 && (
                      <div style={{ color: "#94a3b8", fontSize: "0.84rem" }}>Chưa có thao tác cấp phát hoặc thu hồi mới.</div>
                    )}
                  </div>
                </div>

                <div style={{ ...glassCard, padding: "20px 24px" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.98rem", fontWeight: 700, color: "#f8fafc" }}>
                    Quy tắc bàn giao & thu hồi thiết bị
                  </h3>
                  <div style={{ fontSize: "0.84rem", color: "#94a3b8", lineHeight: 1.7 }}>
                    <div>• <strong style={{ color: "#e2e8f0" }}>Cấp phát tài sản:</strong> tự động gán người giữ, cập nhật phòng ban/vị trí và chuyển trạng thái sang <span style={{ color: "#6ee7b7" }}>Đang sử dụng</span>.</div>
                    <div>• <strong style={{ color: "#e2e8f0" }}>Thu hồi về kho:</strong> đưa thiết bị về <span style={{ color: "#e2e8f0" }}>Kho B1</span>, đặt người giữ thành <span style={{ color: "#e2e8f0" }}>Chưa bàn giao</span> và đổi trạng thái sang <span style={{ color: "#7dd3fc" }}>Trong kho</span>.</div>
                    <div>• Mọi thay đổi đều tự động lưu vào <span style={{ color: "#38bdf8" }}>localStorage</span> và ghi nhận vào nhật ký hệ thống.</div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* TAB 3: BẢO TRÌ */}
        {tab === "maintenance" && (
          <>
            {/* 4 thẻ thống kê bảo trì */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "14px" }}>
              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>ĐANG BẢO TRÌ</div>
                <div style={{ fontSize: "1.42rem", fontWeight: 800, color: "#fbbf24", marginTop: "8px" }}>
                  {summary.maintCount} <span style={{ fontSize: "0.9rem", fontWeight: 500, color: "#94a3b8" }}>mã thiết bị</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "6px" }}>
                  Cần theo dõi & xử lý kỹ thuật
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>ĐANG SỬ DỤNG</div>
                <div style={{ fontSize: "1.42rem", fontWeight: 800, color: "#34d399", marginTop: "8px" }}>
                  {summary.activeCount} <span style={{ fontSize: "0.9rem", fontWeight: 500, color: "#94a3b8" }}>mã hoạt động</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "6px" }}>
                  Vận hành ổn định trên các phòng ban
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>SẴN SÀNG TRONG KHO</div>
                <div style={{ fontSize: "1.42rem", fontWeight: 800, color: "#38bdf8", marginTop: "8px" }}>
                  {summary.stockCount} <span style={{ fontSize: "0.9rem", fontWeight: 500, color: "#94a3b8" }}>mã dự phòng</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "6px" }}>
                  Sẵn sàng thay thế khi có sự cố
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>GIÁ TRỊ NHÓM BẢO TRÌ</div>
                <div style={{ fontSize: "1.42rem", fontWeight: 800, color: "#f8fafc", marginTop: "8px" }}>
                  {fmtVnd(
                    assets
                      .filter((x) => x.status === "Bảo trì")
                      .reduce((acc, item) => acc + rowTotal(item), 0)
                  )}
                </div>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "6px" }}>
                  Nguyên giá thiết bị đang sửa chữa
                </div>
              </div>
            </section>

            {/* Khung cập nhật trạng thái & ghi chú bảo trì */}
            {isAdmin && (
              <section style={{ ...glassCard, padding: "22px 24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: "1.06rem", fontWeight: 700, color: "#f8fafc" }}>
                      Phiếu cập nhật bảo trì & ghi chú kỹ thuật
                    </h2>
                    <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "3px" }}>
                      Chọn thiết bị, nhập tình trạng/ghi chú bảo trì và chuyển trạng thái tức thì
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const target = assets.find((x) => x.id === maintSelectedId) || assets[0];
                    if (!target) return;
                    const nextSt: AssetStatus = target.status === "Bảo trì" ? "Đang sử dụng" : "Bảo trì";
                    const cleanNote = maintNoteInput.trim() || target.note || "Đã cập nhật trạng thái bảo trì";
                    setAssets((prev) =>
                      prev.map((x) => (x.id === target.id ? { ...x, status: nextSt, note: cleanNote } : x))
                    );
                    addLog("Bảo trì", `${target.code} (${target.name}) -> ${nextSt} • ${cleanNote}`);
                    setMaintNoteInput("");
                  }}
                  style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1.3fr) minmax(220px, 1.4fr) auto", gap: "12px" }}
                >
                  <select
                    style={inputModern}
                    value={maintSelectedId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setMaintSelectedId(nextId);
                      const found = assets.find((a) => a.id === nextId);
                      setMaintNoteInput(found?.note || "");
                    }}
                  >
                    {assets.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} — {r.name} ({r.status})
                      </option>
                    ))}
                  </select>

                  <input
                    style={inputModern}
                    placeholder="Ghi chú bảo trì (VD: Vệ sinh quạt, thay trống mực, kiểm tra nguồn...)"
                    value={maintNoteInput}
                    onChange={(e) => setMaintNoteInput(e.target.value)}
                  />

                  <button type="submit" style={primaryBtn}>
                    {(() => {
                      const cur = assets.find((x) => x.id === maintSelectedId);
                      return cur?.status === "Bảo trì" ? "Hoàn tất bảo trì" : "Chuyển bảo trì";
                    })()}
                  </button>
                </form>
              </section>
            )}

            {/* Khối dưới 2 cột: Danh sách thiết bị + Lịch sử bảo trì */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "16px", alignItems: "stretch" }}>
              <div style={{ ...glassCard, padding: "22px 24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#f8fafc" }}>
                      Theo dõi & cập nhật trạng thái bảo trì
                    </h3>
                    <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "2px" }}>
                      Chuyển đổi trạng thái hoặc chọn nhanh thiết bị để ghi nhận bảo trì
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <input
                      style={{ ...inputModern, width: "185px", padding: "8px 12px", fontSize: "0.82rem" }}
                      placeholder="Tìm mã, tên, ghi chú..."
                      value={maintSearch}
                      onChange={(e) => setMaintSearch(e.target.value)}
                    />
                    <select
                      style={{ ...inputModern, width: "150px", padding: "8px 12px", fontSize: "0.82rem" }}
                      value={maintFilter}
                      onChange={(e) => setMaintFilter(e.target.value as "ALL" | "MAINT" | "READY")}
                    >
                      <option value="ALL">Tất cả thiết bị</option>
                      <option value="MAINT">Đang bảo trì</option>
                      <option value="READY">Không bảo trì</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {assets
                    .filter((r) => {
                      const okSt =
                        maintFilter === "ALL" ||
                        (maintFilter === "MAINT" ? r.status === "Bảo trì" : r.status !== "Bảo trì");
                      const q = maintSearch.trim().toLowerCase();
                      const okQ =
                        !q ||
                        r.code.toLowerCase().includes(q) ||
                        r.name.toLowerCase().includes(q) ||
                        (r.note || "").toLowerCase().includes(q) ||
                        r.location.toLowerCase().includes(q);
                      return okSt && okQ;
                    })
                    .map((r) => {
                      const isMaint = r.status === "Bảo trì";
                      return (
                        <div
                          key={r.id}
                          style={{
                            padding: "13px 16px",
                            borderRadius: "12px",
                            background: isMaint ? "rgba(245, 158, 11, 0.08)" : "rgba(6, 12, 24, 0.76)",
                            border: isMaint ? "1px solid rgba(245, 158, 11, 0.36)" : "1px solid rgba(71, 85, 105, 0.45)",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "12px",
                            flexWrap: "wrap",
                          }}
                        >
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <strong style={{ color: "#60a5fa", fontFamily: "monospace", fontSize: "0.88rem" }}>{r.code}</strong>
                              <strong style={{ color: "#f8fafc", fontSize: "0.92rem" }}>{r.name}</strong>
                            </div>
                            <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "4px" }}>
                              {r.location} • {r.holder} • {r.note || "Chưa có ghi chú bảo trì"}
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                            <StatusBadge status={r.status} />
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextSt: AssetStatus = isMaint ? "Đang sử dụng" : "Bảo trì";
                                  setMaintSelectedId(r.id);
                                  setAssets((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: nextSt } : x)));
                                  addLog("Bảo trì", `Đổi trạng thái ${r.code} sang "${nextSt}"`);
                                }}
                                style={ghostBtn}
                              >
                                {isMaint ? "Hoàn tất bảo trì" : "Chuyển bảo trì"}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ ...glassCard, padding: "22px 24px", flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 700, color: "#f8fafc" }}>
                        Nhật ký bảo trì & sự cố gần đây
                      </h3>
                      <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "2px" }}>
                        Theo dõi lịch sử đưa thiết bị đi bảo trì và hoàn tất bàn giao lại
                      </div>
                    </div>
                    <button type="button" onClick={() => setTab("logs")} style={ghostBtn}>
                      Xem tất cả
                    </button>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {logs.filter((l) => l.action === "Bảo trì").slice(0, 6).map((l) => (
                      <div
                        key={l.id}
                        style={{
                          padding: "11px 14px",
                          borderRadius: "10px",
                          background: "rgba(6, 12, 24, 0.76)",
                          border: "1px solid rgba(71, 85, 105, 0.45)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "10px",
                          fontSize: "0.84rem",
                        }}
                      >
                        <div>
                          <span style={{ color: "#fcd34d", fontWeight: 700, marginRight: "8px" }}>[{l.action}]</span>
                          <span style={{ color: "#e2e8f0" }}>{l.detail}</span>
                        </div>
                        <span style={{ color: "#94a3b8", fontSize: "0.78rem", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                          {l.time}
                        </span>
                      </div>
                    ))}
                    {logs.filter((l) => l.action === "Bảo trì").length === 0 && (
                      <div style={{ color: "#94a3b8", fontSize: "0.84rem" }}>
                        Chưa có thao tác bảo trì mới trong phiên hiện tại. Bạn có thể bấm "Chuyển bảo trì" hoặc "Hoàn tất bảo trì" để ghi nhận.
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ ...glassCard, padding: "20px 24px" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "0.98rem", fontWeight: 700, color: "#f8fafc" }}>
                    Quy trình kiểm tra & bảo trì định kỳ
                  </h3>
                  <div style={{ fontSize: "0.84rem", color: "#94a3b8", lineHeight: 1.7 }}>
                    <div>• <strong style={{ color: "#e2e8f0" }}>Khi phát hiện lỗi:</strong> chuyển trạng thái sang <span style={{ color: "#fcd34d" }}>Bảo trì</span> kèm ghi chú triệu chứng để tránh cấp phát nhầm.</div>
                    <div>• <strong style={{ color: "#e2e8f0" }}>Sau khi sửa xong:</strong> bấm <span style={{ color: "#6ee7b7" }}>Hoàn tất bảo trì</span> để đưa thiết bị trở lại trạng thái <span style={{ color: "#6ee7b7" }}>Đang sử dụng</span>.</div>
                    <div>• Kết hợp tab <strong style={{ color: "#38bdf8" }}>Quét mã & Kiểm kê</strong> sau bảo trì để xác nhận thiết bị đã sẵn sàng.</div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* TAB 4: QUÉT MÃ & KIỂM KÊ */}
        {tab === "scan" && (
          <>
            {/* Khối trên: Trung tâm Quét mã đa năng & Kiểm kê */}
            <section style={{ ...glassCard, padding: "22px 24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "#f8fafc" }}>
                    Trung tâm Quét mã đa năng & Kiểm kê
                  </h2>
                  <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "#94a3b8" }}>
                    Hỗ trợ quét QR thanh toán, mã vạch trên chai nước, đồ gia dụng, bao bì & mã tài sản
                  </p>
                  <div style={{ marginTop: "6px", fontSize: "0.78rem", color: "#38bdf8" }}>{scanStatusMsg}</div>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setCameraActive((v) => !v)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "9px",
                      background: "rgba(30, 41, 59, 0.85)",
                      border: "1px solid rgba(100, 116, 139, 0.55)",
                      color: "#f8fafc",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {cameraActive ? "Tắt camera" : "Mở camera quét mã"}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "9px",
                      background: "rgba(30, 41, 59, 0.85)",
                      border: "1px solid rgba(100, 116, 139, 0.55)",
                      color: "#f8fafc",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Quét từ ảnh
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.currentTarget.value = "";
                      if (!f) return;
                      setScanStatusMsg(`Đang đọc mã QR / mã vạch từ ảnh "${f.name}"...`);
                      const decoded = await decodeFromImageFile(f);
                      if (decoded) {
                        setScanStatusMsg(`Đã giải mã thành công từ ảnh: ${decoded}`);
                        submitScanCode(decoded, scanNoteTop || `Quét từ ảnh: ${f.name}`);
                      } else {
                        const fallbackCode = f.name.replace(/\.[^.]+$/, "").trim() || "QR-IMAGE";
                        setScanStatusMsg("Không đọc được mã tự động trong ảnh, đã ghi nhận mã thủ công từ tên tệp.");
                        submitScanCode(fallbackCode, scanNoteTop || `Ảnh: ${f.name}`);
                      }
                    }}
                  />
                </div>
              </div>

              {cameraActive && (
                <div
                  style={{
                    marginTop: "14px",
                    padding: "12px",
                    borderRadius: "12px",
                    background: "rgba(6, 12, 24, 0.88)",
                    border: "1px solid rgba(56, 189, 248, 0.45)",
                    display: "flex",
                    alignItems: "center",
                    gap: "16px",
                    flexWrap: "wrap",
                  }}
                >
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    style={{ width: "360px", maxWidth: "100%", borderRadius: "10px", display: "block", background: "#000" }}
                  />
                  <div style={{ flex: 1, minWidth: "220px", fontSize: "0.84rem", color: "#cbd5e1", lineHeight: 1.65 }}>
                    <div style={{ fontWeight: 700, color: "#38bdf8", marginBottom: "4px" }}>Đang nhận diện mã trực tiếp</div>
                    <div>• Hỗ trợ mọi chuẩn QR Code (VietQR, link, văn bản) và Barcode 1D (EAN-13, Code-128, UPC...).</div>
                    <div>• Khi bắt được mã sẽ tự động kiểm kê & lưu vào lịch sử ngay.</div>
                  </div>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!scanInputTop.trim()) return;
                  submitScanCode(scanInputTop, scanNoteTop);
                  setScanStatusMsg(`Đã xác nhận mã: ${scanInputTop.trim()}`);
                  setScanInputTop("");
                  setScanNoteTop("");
                }}
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(220px, 1.35fr) minmax(220px, 1.25fr) minmax(170px, 1fr)",
                  gap: "12px",
                  marginTop: "16px",
                }}
              >
                <input
                  style={inputModern}
                  placeholder="Quét hoặc nhập mã thanh toán, chai nước, đồ gia dụng, TS..."
                  value={scanInputTop}
                  onChange={(e) => setScanInputTop(e.target.value)}
                />
                <input
                  style={inputModern}
                  placeholder="Ghi chú nhanh (VD: Chai nước lavie, Nồi chiên, VietQR...)"
                  value={scanNoteTop}
                  onChange={(e) => setScanNoteTop(e.target.value)}
                />
                <button
                  type="submit"
                  style={{
                    padding: "10px 18px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #34d399 0%, #10b981 100%)",
                    border: "none",
                    color: "#032217",
                    fontSize: "0.9rem",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  Xác nhận mã
                </button>
              </form>
            </section>

            {/* Khối giữa 2 cột: Danh sách kiểm kê & Mã đã quét gần đây */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "16px", alignItems: "stretch" }}>
              <div style={{ ...glassCard, padding: "22px 24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "16px", flexWrap: "wrap" }}>
                  <div style={{ fontWeight: 700, fontSize: "1rem", color: "#f8fafc" }}>
                    Danh sách kiểm kê ({summary.checkedCount}/{summary.totalCodes} • {checkPct}%)
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "220px" }}>
                    <input
                      style={{ ...inputModern, padding: "8px 12px", fontSize: "0.84rem" }}
                      placeholder="Tìm mã hoặc tên..."
                      value={scanSearch}
                      onChange={(e) => setScanSearch(e.target.value)}
                    />
                    <select
                      style={{ ...inputModern, padding: "8px 12px", fontSize: "0.84rem" }}
                      value={scanFilter}
                      onChange={(e) => setScanFilter(e.target.value as "ALL" | "CHECKED" | "UNCHECKED")}
                    >
                      <option value="ALL">Tất cả</option>
                      <option value="CHECKED">Đã kiểm kê</option>
                      <option value="UNCHECKED">Chưa kiểm</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {filteredScanAssets.map((r) => (
                    <div
                      key={r.id}
                      style={{
                        padding: "13px 16px",
                        borderRadius: "11px",
                        background: r.checked ? "rgba(16, 185, 129, 0.14)" : "rgba(6, 12, 24, 0.78)",
                        border: r.checked ? "1px solid rgba(16, 185, 129, 0.42)" : "1px solid rgba(71, 85, 105, 0.48)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "12px",
                      }}
                    >
                      <div>
                        <div>
                          <strong style={{ color: "#38bdf8", marginRight: "8px", fontFamily: "monospace" }}>{r.code}</strong>
                          <strong style={{ color: "#f8fafc" }}>{r.name}</strong>{" "}
                          <span style={{ color: "#94a3b8", fontSize: "0.82rem" }}>(SL: {r.quantity})</span>
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "3px" }}>
                          {r.category} • {r.location}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleAssetChecked(r.id)}
                        style={{
                          padding: "7px 14px",
                          borderRadius: "9px",
                          background: r.checked ? "rgba(16, 185, 129, 0.24)" : "rgba(15, 23, 42, 0.9)",
                          border: r.checked ? "1px solid rgba(52, 211, 153, 0.6)" : "1px solid rgba(100, 116, 139, 0.55)",
                          color: r.checked ? "#6ee7b7" : "#f1f5f9",
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {r.checked ? "Đã kiểm kê" : "Chưa kiểm"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ ...glassCard, padding: "22px 24px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "1rem", color: "#f8fafc", marginBottom: "16px" }}>
                    Mã đã quét gần đây ({scannedList.length})
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {scannedList.map((sc) => (
                      <div
                        key={sc.id}
                        style={{
                          padding: "13px 16px",
                          borderRadius: "11px",
                          background: "rgba(6, 12, 24, 0.78)",
                          border: "1px solid rgba(71, 85, 105, 0.48)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", gap: "8px" }}>
                          <strong style={{ color: "#38bdf8", fontFamily: "monospace", wordBreak: "break-all" }}>{sc.code}</strong>
                          <span style={{ color: "#94a3b8", whiteSpace: "nowrap", fontSize: "0.78rem" }}>{sc.timeLabel}</span>
                        </div>
                        <div style={{ fontSize: "0.86rem", color: "#e2e8f0", marginTop: "4px", fontWeight: 600 }}>
                          {sc.label} • {sc.title}
                        </div>
                        <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "3px" }}>{sc.note}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    marginTop: "16px",
                    padding: "12px 14px",
                    borderRadius: "10px",
                    background: "rgba(15, 23, 42, 0.65)",
                    border: "1px dashed rgba(100, 116, 139, 0.45)",
                    fontSize: "0.8rem",
                    color: "#94a3b8",
                  }}
                >
                  Mẹo quét mọi mã QR: giữ camera cách mã khoảng 10–20 cm, đủ sáng; nếu quét từ ảnh có thể chọn ảnh chụp màn hình hoặc ảnh QR trực tiếp.
                </div>
              </div>
            </section>

            {/* Khối dưới: Xác nhận nhanh mã SP/TS & trạng thái từng mã */}
            <section style={{ ...glassCard, padding: "20px 24px" }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!quickScanCode.trim()) return;
                  submitScanCode(quickScanCode, "Kiểm kê nhanh");
                  setQuickScanCode("");
                }}
                style={{ display: "flex", gap: "12px", marginBottom: "14px" }}
              >
                <input
                  style={{ ...inputModern, flex: 1 }}
                  placeholder="Quét hoặc nhập mã SP/TS (vd: TS-2026-002)..."
                  value={quickScanCode}
                  onChange={(e) => setQuickScanCode(e.target.value)}
                />
                <button
                  type="submit"
                  style={{
                    padding: "10px 18px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                    border: "none",
                    color: "#032217",
                    fontSize: "0.88rem",
                    fontWeight: 800,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  Xác nhận mã
                </button>
              </form>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {assets.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      padding: "11px 14px",
                      borderRadius: "10px",
                      background: r.checked ? "rgba(16, 185, 129, 0.12)" : "rgba(6, 12, 24, 0.72)",
                      border: "1px solid rgba(71, 85, 105, 0.35)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "0.86rem",
                    }}
                  >
                    <div>
                      <strong style={{ color: "#38bdf8", marginRight: "8px", fontFamily: "monospace" }}>{r.code}</strong>
                      <span style={{ color: "#f8fafc", fontWeight: 600 }}>{r.name}</span>{" "}
                      <span style={{ color: "#94a3b8" }}>(SL: {r.quantity})</span>
                    </div>
                    <span style={{ color: r.checked ? "#34d399" : "#94a3b8", fontWeight: 700, fontSize: "0.82rem" }}>
                      {r.checked ? "Đã kiểm kê" : "Chưa kiểm"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* TAB 5: BÁO CÁO */}
        {tab === "report" && (
          <>
            {/* 4 thẻ KPI tổng hợp báo cáo */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "14px" }}>
              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>TỔNG NGUYÊN GIÁ</div>
                <div style={{ fontSize: "1.42rem", fontWeight: 800, color: "#38bdf8", marginTop: "8px" }}>
                  {fmtVnd(summary.totalBuy)}
                </div>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "6px" }}>
                  {summary.totalQty} sản phẩm • {summary.totalCodes} mã quản lý
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>ĐÃ KHẤU HAO (2026)</div>
                <div style={{ fontSize: "1.42rem", fontWeight: 800, color: "#fbbf24", marginTop: "8px" }}>
                  {fmtVnd(summary.totalDep)}
                </div>
                <div style={{ fontSize: "0.78rem", color: "#fcd34d", marginTop: "6px" }}>
                  Tỷ lệ khấu hao: {summary.depRate}% nguyên giá
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>GIÁ TRỊ CÒN LẠI (2026)</div>
                <div style={{ fontSize: "1.42rem", fontWeight: 800, color: "#34d399", marginTop: "8px" }}>
                  {fmtVnd(summary.totalRem)}
                </div>
                <div style={{ fontSize: "0.78rem", color: "#6ee7b7", marginTop: "6px" }}>
                  Bảo toàn {summary.remRate}% giá trị đầu tư
                </div>
              </div>

              <div style={{ ...glassCard, padding: "18px 20px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>TIẾN ĐỘ KIỂM KÊ</div>
                <div style={{ fontSize: "1.42rem", fontWeight: 800, color: "#f8fafc", marginTop: "8px" }}>
                  {checkPct}% <span style={{ fontSize: "0.92rem", fontWeight: 500, color: "#94a3b8" }}>({summary.checkedCount}/{summary.totalCodes})</span>
                </div>
                <div style={{ height: "6px", borderRadius: "999px", background: "rgba(30, 41, 59, 0.9)", marginTop: "10px", overflow: "hidden" }}>
                  <div style={{ width: `${checkPct}%`, height: "100%", background: "linear-gradient(90deg, #38bdf8, #10b981)" }} />
                </div>
              </div>
            </section>

            {/* Khối 2 cột biểu đồ: Biểu đồ tròn tương tác rê chuột + Biểu đồ cột & tỷ trọng */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "16px", alignItems: "stretch" }}>
              {/* Biểu đồ tròn (Donut/Pie) hỗ trợ rê chuột xem thông tin từng phần */}
              <div
                style={{ ...glassCard, padding: "22px 24px", position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between" }}
                onMouseLeave={() => setHoveredPieIdx(null)}
              >
                {(() => {
                  const palette = ["#38bdf8", "#34d399", "#fbbf24", "#a78bfa", "#f472b6"];
                  const slicesRaw =
                    pieMode === "category"
                      ? Object.values(
                          assets.reduce<Record<string, { label: string; qty: number; val: number; rem: number }>>((acc, item) => {
                            const k = item.category || "Thiết bị";
                            if (!acc[k]) acc[k] = { label: k, qty: 0, val: 0, rem: 0 };
                            acc[k].qty += Math.max(0, num(item.quantity, 0));
                            acc[k].val += rowTotal(item);
                            acc[k].rem += rowRemaining(item);
                            return acc;
                          }, {})
                        )
                      : (["Đang sử dụng", "Trong kho", "Bảo trì"] as AssetStatus[]).map((st) => {
                          const group = assets.filter((x) => x.status === st);
                          return {
                            label: st,
                            qty: group.reduce((s, r) => s + Math.max(0, num(r.quantity, 0)), 0),
                            val: group.reduce((s, r) => s + rowTotal(r), 0),
                            rem: group.reduce((s, r) => s + rowRemaining(r), 0),
                          };
                        });

                  const totalSliceVal = slicesRaw.reduce((s, x) => s + x.val, 0);
                  const useEqualFallback = totalSliceVal <= 0;
                  const denom = useEqualFallback ? Math.max(1, slicesRaw.length) : totalSliceVal;

                  let accAngle = -Math.PI / 2;
                  const cx = 115;
                  const cy = 115;
                  const rOuter = 94;
                  const rInner = 54;

                  const slices = slicesRaw.map((item, idx) => {
                    const weight = useEqualFallback ? 1 : item.val;
                    const frac = weight / denom;
                    const angle = frac * Math.PI * 2;
                    const startA = accAngle;
                    const endA = accAngle + angle;
                    accAngle = endA;

                    const x1o = cx + rOuter * Math.cos(startA);
                    const y1o = cy + rOuter * Math.sin(startA);
                    const x2o = cx + rOuter * Math.cos(endA);
                    const y2o = cy + rOuter * Math.sin(endA);

                    const x1i = cx + rInner * Math.cos(endA);
                    const y1i = cy + rInner * Math.sin(endA);
                    const x2i = cx + rInner * Math.cos(startA);
                    const y2i = cy + rInner * Math.sin(startA);

                    const largeArc = angle > Math.PI ? 1 : 0;
                    const d = [
                      `M ${x1o.toFixed(2)} ${y1o.toFixed(2)}`,
                      `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2o.toFixed(2)} ${y2o.toFixed(2)}`,
                      `L ${x1i.toFixed(2)} ${y1i.toFixed(2)}`,
                      `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x2i.toFixed(2)} ${y2i.toFixed(2)}`,
                      "Z",
                    ].join(" ");

                    const pct = Math.round(frac * 100);
                    return {
                      ...item,
                      pct,
                      d,
                      color: palette[idx % palette.length],
                    };
                  });

                  const activeSlice = hoveredPieIdx !== null ? slices[hoveredPieIdx] : null;

                  return (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "14px" }}>
                        <div>
                          <h2 style={{ margin: 0, fontSize: "1.04rem", fontWeight: 700, color: "#f8fafc" }}>
                            Biểu đồ tròn phân bổ giá trị (Rê chuột xem chi tiết)
                          </h2>
                          <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "2px" }}>
                            Di chuyển chuột vào từng lát cắt để xem số tiền, tỷ trọng % và số lượng
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: "6px" }}>
                          <button
                            type="button"
                            onClick={() => setPieMode("category")}
                            style={{
                              ...ghostBtn,
                              padding: "6px 11px",
                              fontSize: "0.78rem",
                              background: pieMode === "category" ? "rgba(37, 99, 235, 0.32)" : ghostBtn.background,
                              borderColor: pieMode === "category" ? "rgba(96, 165, 250, 0.65)" : "rgba(100, 116, 139, 0.45)",
                            }}
                          >
                            Theo danh mục
                          </button>
                          <button
                            type="button"
                            onClick={() => setPieMode("status")}
                            style={{
                              ...ghostBtn,
                              padding: "6px 11px",
                              fontSize: "0.78rem",
                              background: pieMode === "status" ? "rgba(37, 99, 235, 0.32)" : ghostBtn.background,
                              borderColor: pieMode === "status" ? "rgba(96, 165, 250, 0.65)" : "rgba(100, 116, 139, 0.45)",
                            }}
                          >
                            Theo trạng thái
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap", justifyContent: "space-between" }}>
                        <svg width="230" height="230" viewBox="0 0 230 230" style={{ flexShrink: 0, overflow: "visible" }}>
                          {slices.map((sl, idx) => {
                            const isHover = hoveredPieIdx === idx;
                            return (
                              <path
                                key={sl.label}
                                d={sl.d}
                                fill={sl.color}
                                fillOpacity={hoveredPieIdx === null ? 0.9 : isHover ? 1 : 0.42}
                                stroke="rgba(6, 12, 24, 0.9)"
                                strokeWidth="2"
                                style={{
                                  cursor: "pointer",
                                  transform: isHover ? "scale(1.03)" : "scale(1)",
                                  transformOrigin: `${cx}px ${cy}px`,
                                  transition: "transform 0.16s ease, fill-opacity 0.16s ease",
                                }}
                                onMouseEnter={(e) => {
                                  setHoveredPieIdx(idx);
                                  const rect = (e.currentTarget.ownerSVGElement?.parentElement as HTMLElement)?.getBoundingClientRect();
                                  if (rect) {
                                    setPieTooltipPos({ x: e.clientX - rect.left + 12, y: e.clientY - rect.top - 12 });
                                  }
                                }}
                                onMouseMove={(e) => {
                                  const rect = (e.currentTarget.ownerSVGElement?.parentElement as HTMLElement)?.getBoundingClientRect();
                                  if (rect) {
                                    setPieTooltipPos({ x: e.clientX - rect.left + 12, y: e.clientY - rect.top - 12 });
                                  }
                                }}
                                onMouseLeave={() => setHoveredPieIdx(null)}
                              />
                            );
                          })}

                          <text x={cx} y={cy - 6} textAnchor="middle" fill="#94a3b8" fontSize="11" fontWeight="600">
                            {activeSlice ? `${activeSlice.pct}%` : "TỔNG GIÁ TRỊ"}
                          </text>
                          <text x={cx} y={cy + 14} textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="800">
                            {activeSlice ? fmtVnd(activeSlice.val) : fmtVnd(summary.totalBuy)}
                          </text>
                        </svg>

                        {/* Chú thích từng lát cắt cũng hỗ trợ rê chuột */}
                        <div style={{ flex: 1, minWidth: "200px", display: "flex", flexDirection: "column", gap: "8px" }}>
                          {slices.map((sl, idx) => {
                            const isHover = hoveredPieIdx === idx;
                            return (
                              <div
                                key={sl.label}
                                onMouseEnter={() => setHoveredPieIdx(idx)}
                                onMouseLeave={() => setHoveredPieIdx(null)}
                                style={{
                                  padding: "9px 12px",
                                  borderRadius: "10px",
                                  background: isHover ? "rgba(30, 58, 138, 0.25)" : "rgba(6, 12, 24, 0.72)",
                                  border: isHover ? `1px solid ${sl.color}` : "1px solid rgba(71, 85, 105, 0.42)",
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: "8px",
                                  fontSize: "0.84rem",
                                  cursor: "pointer",
                                  transition: "border-color 0.15s ease, background 0.15s ease",
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: sl.color, flexShrink: 0 }} />
                                  <span style={{ color: "#f8fafc", fontWeight: 600 }}>
                                    {sl.label} <span style={{ color: "#94a3b8", fontWeight: 500 }}>({sl.pct}% • {sl.qty} SP)</span>
                                  </span>
                                </div>
                                <span style={{ color: sl.color, fontWeight: 700, whiteSpace: "nowrap" }}>{fmtVnd(sl.val)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tooltip nổi theo con trỏ khi rê chuột vào lát cắt */}
                      {activeSlice && (
                        <div
                          style={{
                            position: "absolute",
                            left: `${Math.max(12, Math.min(pieTooltipPos.x, 340))}px`,
                            top: `${Math.max(12, pieTooltipPos.y)}px`,
                            zIndex: 20,
                            pointerEvents: "none",
                            padding: "10px 14px",
                            borderRadius: "10px",
                            background: "rgba(3, 8, 18, 0.95)",
                            border: `1px solid ${activeSlice.color}`,
                            boxShadow: "0 12px 28px rgba(0, 0, 0, 0.65)",
                            fontSize: "0.8rem",
                            color: "#f8fafc",
                            minWidth: "185px",
                          }}
                        >
                          <div style={{ fontWeight: 800, color: activeSlice.color, marginBottom: "4px" }}>
                            {activeSlice.label} ({activeSlice.pct}%)
                          </div>
                          <div>Nguyên giá: <strong>{fmtVnd(activeSlice.val)}</strong></div>
                          <div>Còn lại 2026: <strong style={{ color: "#34d399" }}>{fmtVnd(activeSlice.rem)}</strong></div>
                          <div>Số lượng: <strong>{activeSlice.qty} sản phẩm</strong></div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Biểu đồ thanh so sánh Nguyên giá / Khấu hao / Còn lại & Xuất CSV */}
              <div style={{ ...glassCard, padding: "22px 24px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "8px" }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: "1.04rem", fontWeight: 700, color: "#f8fafc" }}>
                        So sánh giá trị mua, khấu hao & còn lại (2026)
                      </h2>
                      <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "2px" }}>
                        Đối chiếu quy mô vốn đầu tư, phần đã khấu hao và giá trị ròng còn lại
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const headers = ["Ma TS", "Ten thiet bi", "Danh muc", "Trang thai", "So luong", "Don gia", "Tong gia tri", "Con lai 2026"];
                        const rows = assets.map((r) => [
                          r.code,
                          `"${r.name.replace(/"/g, '""')}"`,
                          `"${r.category.replace(/"/g, '""')}"`,
                          `"${r.status}"`,
                          r.quantity,
                          r.unitPrice,
                          rowTotal(r),
                          rowRemaining(r),
                        ]);
                        const csv = [headers.join(","), ...rows.map((line) => line.join(","))].join("\n");
                        const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "bao-cao-tai-san-2026.csv";
                        a.click();
                        URL.revokeObjectURL(url);
                        addLog("Báo cáo", "Đã xuất báo cáo CSV giá trị & khấu hao tài sản 2026");
                      }}
                      style={ghostBtn}
                    >
                      Xuất CSV
                    </button>
                  </div>

                  {(() => {
                    const maxVal = Math.max(1, summary.totalBuy);
                    const bars = [
                      { label: "Tổng nguyên giá", val: summary.totalBuy, pct: 100, color: "#38bdf8" },
                      { label: "Giá trị còn lại (2026)", val: summary.totalRem, pct: Math.min(100, Math.round((summary.totalRem / maxVal) * 100)), color: "#34d399" },
                      { label: "Đã khấu hao (2026)", val: summary.totalDep, pct: Math.min(100, Math.round((summary.totalDep / maxVal) * 100)), color: "#fbbf24" },
                    ];
                    return (
                      <div style={{ display: "flex", flexDirection: "column", gap: "15px", marginTop: "10px" }}>
                        {bars.map((b) => (
                          <div key={b.label}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px", fontSize: "0.88rem" }}>
                              <span style={{ color: "#e2e8f0", fontWeight: 600 }}>
                                {b.label} <span style={{ color: "#94a3b8", fontSize: "0.78rem", fontWeight: 400 }}>({b.pct}%)</span>
                              </span>
                              <span style={{ color: b.color, fontWeight: 800 }}>{fmtVnd(b.val)}</span>
                            </div>
                            <div style={{ height: "22px", borderRadius: "8px", background: "rgba(6, 12, 24, 0.85)", border: "1px solid rgba(71, 85, 105, 0.45)", overflow: "hidden", padding: "3px" }}>
                              <div
                                style={{
                                  width: `${Math.max(3, b.pct)}%`,
                                  height: "100%",
                                  borderRadius: "6px",
                                  background: `linear-gradient(90deg, ${b.color}aa, ${b.color})`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                {/* Thanh xếp chồng tỷ lệ trạng thái */}
                <div style={{ marginTop: "20px", paddingTop: "14px", borderTop: "1px solid rgba(148, 163, 184, 0.14)" }}>
                  <div style={{ fontSize: "0.86rem", fontWeight: 700, color: "#f8fafc", marginBottom: "10px" }}>
                    Tỷ trọng số lượng theo trạng thái vận hành
                  </div>
                  {(() => {
                    const tot = Math.max(1, summary.totalCodes);
                    const pActive = Math.round((summary.activeCount / tot) * 100);
                    const pStock = Math.round((summary.stockCount / tot) * 100);
                    const pMaint = Math.max(0, 100 - pActive - pStock);
                    return (
                      <>
                        <div style={{ display: "flex", height: "13px", borderRadius: "999px", overflow: "hidden", background: "rgba(15, 23, 42, 0.9)", gap: "2px" }}>
                          <div style={{ width: `${pActive}%`, background: "#10b981" }} />
                          <div style={{ width: `${pStock}%`, background: "#38bdf8" }} />
                          <div style={{ width: `${pMaint}%`, background: "#f59e0b" }} />
                        </div>
                        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "10px", fontSize: "0.8rem", color: "#cbd5e1" }}>
                          <span><strong style={{ color: "#34d399" }}>●</strong> Đang sử dụng: <strong>{summary.activeCount}</strong> ({pActive}%)</span>
                          <span><strong style={{ color: "#38bdf8" }}>●</strong> Trong kho: <strong>{summary.stockCount}</strong> ({pStock}%)</span>
                          <span><strong style={{ color: "#fbbf24" }}>●</strong> Bảo trì: <strong>{summary.maintCount}</strong> ({pMaint}%)</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </section>

            {/* Bảng chi tiết khấu hao từng thiết bị ở cuối trang */}
            <section style={{ ...glassCard, padding: "22px 24px" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "1rem", fontWeight: 700, color: "#f8fafc" }}>
                Bảng chi tiết khấu hao & giá trị ròng từng mã tài sản (2026)
              </h3>
              <div style={{ overflowX: "auto", borderRadius: "12px", border: "1px solid rgba(51, 65, 85, 0.55)" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
                  <thead>
                    <tr style={{ textAlign: "left", color: "#94a3b8", fontSize: "0.78rem", textTransform: "uppercase", background: "rgba(6, 12, 24, 0.85)", borderBottom: "1px solid rgba(71, 85, 105, 0.55)" }}>
                      <th style={{ padding: "12px 14px" }}>Mã TS</th>
                      <th style={{ padding: "12px 14px" }}>Tên thiết bị</th>
                      <th style={{ padding: "12px 14px" }}>Năm mua / Vòng đời</th>
                      <th style={{ padding: "12px 14px", textAlign: "right" }}>Nguyên giá</th>
                      <th style={{ padding: "12px 14px", textAlign: "right" }}>Đã khấu hao</th>
                      <th style={{ padding: "12px 14px", textAlign: "right" }}>Còn lại (2026)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assets.map((r) => {
                      const tot = rowTotal(r);
                      const rem = rowRemaining(r);
                      const dep = Math.max(0, tot - rem);
                      return (
                        <tr key={r.id} style={{ borderBottom: "1px solid rgba(51, 65, 85, 0.35)" }}>
                          <td style={{ padding: "12px 14px", fontWeight: 700, color: "#60a5fa", fontFamily: "monospace" }}>{r.code}</td>
                          <td style={{ padding: "12px 14px", color: "#f8fafc", fontWeight: 600 }}>{r.name}</td>
                          <td style={{ padding: "12px 14px", color: "#94a3b8" }}>{r.purchaseYear} • {r.lifeYears} năm</td>
                          <td style={{ padding: "12px 14px", textAlign: "right", color: "#38bdf8", fontWeight: 600, whiteSpace: "nowrap" }}>{fmtVnd(tot)}</td>
                          <td style={{ padding: "12px 14px", textAlign: "right", color: "#fbbf24", fontWeight: 600, whiteSpace: "nowrap" }}>{fmtVnd(dep)}</td>
                          <td style={{ padding: "12px 14px", textAlign: "right", color: "#34d399", fontWeight: 700, whiteSpace: "nowrap" }}>{fmtVnd(rem)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* TAB 6: NHẬT KÝ */}
        {tab === "logs" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px", minHeight: "calc(100vh - 180px)" }}>
            {/* 4 thẻ thống kê nhật ký */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>TỔNG BẢN GHI LOG</div>
                <div style={{ fontSize: "1.48rem", fontWeight: 800, color: "#38bdf8", marginTop: "8px" }}>
                  {logs.length} <span style={{ fontSize: "0.92rem", fontWeight: 500, color: "#94a3b8" }}>sự kiện</span>
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                  Lưu bền vững qua localStorage
                </div>
              </div>

              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>KIỂM KÊ & QUÉT MÃ</div>
                <div style={{ fontSize: "1.48rem", fontWeight: 800, color: "#34d399", marginTop: "8px" }}>
                  {logs.filter((l) => l.action === "Kiểm kê" || l.action === "Quét mã").length}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                  Lượt đối chiếu & quét mã QR/Barcode
                </div>
              </div>

              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>CẤP PHÁT & THU HỒI</div>
                <div style={{ fontSize: "1.48rem", fontWeight: 800, color: "#93c5fd", marginTop: "8px" }}>
                  {logs.filter((l) => l.action === "Cấp phát" || l.action === "Thu hồi").length}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                  Lượt bàn giao & điều chuyển thiết bị
                </div>
              </div>

              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>TÀI SẢN & BẢO TRÌ</div>
                <div style={{ fontSize: "1.48rem", fontWeight: 800, color: "#fbbf24", marginTop: "8px" }}>
                  {logs.filter((l) => ["Thêm mới", "Cập nhật", "Xóa", "Bảo trì"].includes(l.action)).length}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                  Thay đổi danh mục & trạng thái sửa chữa
                </div>
              </div>
            </section>

            {/* Khối 2 cột chính: Danh sách nhật ký chi tiết + Phân loại & kiểm toán */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "18px", alignItems: "stretch", flex: 1 }}>
              <div style={{ ...glassCard, padding: "24px 26px", display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: "340px" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: "1.06rem", fontWeight: 700, color: "#f8fafc" }}>
                        Nhật ký kiểm toán & thao tác hệ thống
                      </h2>
                      <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "3px" }}>
                        Hiển thị{" "}
                        {
                          logs.filter((l) => {
                            const okAct = logActionFilter === "ALL" || l.action === logActionFilter;
                            const q = logSearch.trim().toLowerCase();
                            const okQ =
                              !q ||
                              l.detail.toLowerCase().includes(q) ||
                              l.actor.toLowerCase().includes(q) ||
                              l.action.toLowerCase().includes(q);
                            return okAct && okQ;
                          }).length
                        }{" "}
                        / {logs.length} bản ghi
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => {
                          const headers = ["Thoi gian", "Hanh dong", "Chi tiet", "Nguoi thuc hien"];
                          const rows = logs.map((l) => [
                            `"${l.time}"`,
                            `"${l.action}"`,
                            `"${l.detail.replace(/"/g, '""')}"`,
                            `"${l.actor.replace(/"/g, '""')}"`,
                          ]);
                          const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
                          const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = "nhat-ky-he-thong-2026.csv";
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        style={ghostBtn}
                      >
                        Xuất CSV
                      </button>
                      {isAdmin && logs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.confirm(`Xóa toàn bộ ${logs.length} bản ghi nhật ký? Thao tác này không hoàn tác được.`)) return;
                            setLogs([
                              {
                                id: `lg-${Date.now()}`,
                                time: logTime(),
                                actor: user ? `${user.fullName} • ${user.username}` : "Admin • admin",
                                action: "Nhật ký",
                                detail: "Đã làm mới lịch sử nhật ký hệ thống",
                              },
                            ]);
                          }}
                          style={{
                            padding: "9px 13px",
                            borderRadius: "10px",
                            background: "rgba(127, 29, 29, 0.25)",
                            border: "1px solid rgba(248, 113, 113, 0.45)",
                            color: "#fca5a5",
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Làm mới log
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "10px", marginBottom: "14px" }}>
                    <input
                      style={{ ...inputModern, padding: "10px 12px", fontSize: "0.84rem" }}
                      placeholder="Tìm nội dung thao tác, mã TS, người thực hiện..."
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                    />
                    <select
                      style={{ ...inputModern, padding: "10px 12px", fontSize: "0.84rem" }}
                      value={logActionFilter}
                      onChange={(e) => setLogActionFilter(e.target.value)}
                    >
                      <option value="ALL">Tất cả hành động</option>
                      <option value="Kiểm kê">Kiểm kê</option>
                      <option value="Quét mã">Quét mã</option>
                      <option value="Cấp phát">Cấp phát</option>
                      <option value="Thu hồi">Thu hồi</option>
                      <option value="Bảo trì">Bảo trì</option>
                      <option value="Thêm mới">Thêm mới</option>
                      <option value="Cập nhật">Cập nhật</option>
                      <option value="Xóa">Xóa</option>
                      <option value="Báo cáo">Báo cáo</option>
                      <option value="Nhật ký">Nhật ký</option>
                    </select>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {logs
                      .filter((l) => {
                        const okAct = logActionFilter === "ALL" || l.action === logActionFilter;
                        const q = logSearch.trim().toLowerCase();
                        const okQ =
                          !q ||
                          l.detail.toLowerCase().includes(q) ||
                          l.actor.toLowerCase().includes(q) ||
                          l.action.toLowerCase().includes(q);
                        return okAct && okQ;
                      })
                      .map((l) => {
                        const badgeColor =
                          l.action === "Xóa"
                            ? "#f87171"
                            : l.action === "Bảo trì" || l.action === "Thu hồi"
                            ? "#fbbf24"
                            : l.action === "Kiểm kê" || l.action === "Quét mã" || l.action === "Cấp phát"
                            ? "#34d399"
                            : "#38bdf8";

                        return (
                          <div
                            key={l.id}
                            style={{
                              padding: "15px 18px",
                              borderRadius: "12px",
                              background: "rgba(6, 12, 24, 0.82)",
                              border: "1px solid rgba(71, 85, 105, 0.48)",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                              gap: "12px",
                              fontSize: "0.88rem",
                            }}
                          >
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                <span
                                  style={{
                                    padding: "2px 9px",
                                    borderRadius: "999px",
                                    background: "rgba(30, 41, 59, 0.92)",
                                    border: `1px solid ${badgeColor}66`,
                                    color: badgeColor,
                                    fontSize: "0.76rem",
                                    fontWeight: 700,
                                  }}
                                >
                                  {l.action}
                                </span>
                                <span style={{ color: "#f8fafc", fontWeight: 600 }}>{l.detail}</span>
                              </div>
                              <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                                Người thực hiện: <strong style={{ color: "#cbd5e1" }}>{l.actor}</strong>
                              </div>
                            </div>

                            <span style={{ color: "#94a3b8", fontSize: "0.8rem", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                              {l.time}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>

                <div style={{ marginTop: "16px", paddingTop: "12px", borderTop: "1px solid rgba(148, 163, 184, 0.14)", fontSize: "0.8rem", color: "#94a3b8" }}>
                  Mọi thao tác trên các tab Tài sản, Cấp phát, Bảo trì và Quét mã đều tự động ghi nhận thêm vào danh sách này.
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ ...glassCard, padding: "24px 26px", flex: 1 }}>
                  <h3 style={{ margin: "0 0 6px", fontSize: "1.04rem", fontWeight: 700, color: "#f8fafc" }}>
                    Phân bổ tần suất theo loại thao tác
                  </h3>
                  <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginBottom: "16px" }}>
                    Thống kê số lượng bản ghi theo từng nghiệp vụ trong hệ thống
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    {Object.values(
                      logs.reduce<Record<string, { action: string; count: number }>>((acc, item) => {
                        const k = item.action || "Thao tác";
                        if (!acc[k]) acc[k] = { action: k, count: 0 };
                        acc[k].count += 1;
                        return acc;
                      }, {})
                    )
                      .sort((a, b) => b.count - a.count)
                      .map((grp) => {
                        const pct = logs.length > 0 ? Math.min(100, Math.round((grp.count / logs.length) * 100)) : 0;
                        return (
                          <div key={grp.action}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem", marginBottom: "6px" }}>
                              <span style={{ color: "#e2e8f0", fontWeight: 600 }}>{grp.action}</span>
                              <span style={{ color: "#38bdf8", fontWeight: 700 }}>
                                {grp.count} lần ({pct}%)
                              </span>
                            </div>
                            <div style={{ height: "8px", borderRadius: "999px", background: "rgba(30, 41, 59, 0.9)", overflow: "hidden" }}>
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: "100%",
                                  borderRadius: "999px",
                                  background: "linear-gradient(90deg, #38bdf8, #34d399)",
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                <div style={{ ...glassCard, padding: "22px 26px" }}>
                  <h3 style={{ margin: "0 0 8px", fontSize: "1rem", fontWeight: 700, color: "#f8fafc" }}>
                    Chính sách truy vết & kiểm toán
                  </h3>
                  <div style={{ fontSize: "0.84rem", color: "#94a3b8", lineHeight: 1.75 }}>
                    <div>• Mọi thao tác thêm/sửa/xóa tài sản, cấp phát/thu hồi, đổi trạng thái bảo trì và quét kiểm kê đều ghi nhận tự động kèm mốc giờ.</div>
                    <div>• Dữ liệu nhật ký đồng bộ trực tiếp trong trình duyệt để tiện đối soát khi kiểm kê định kỳ.</div>
                  </div>
                </div>
              </div>
            </section>

            {/* Khối đối soát nhanh danh mục tài sản ở cuối trang để lấp kín không gian */}
            <section style={{ ...glassCard, padding: "22px 26px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "#f8fafc" }}>
                    Đối soát trạng thái kiểm kê & bàn giao hiện tại
                  </h3>
                  <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "2px" }}>
                    Tổng thiết bị: <strong style={{ color: "#f8fafc" }}>{summary.totalQty}</strong> • Đã kiểm kê:{" "}
                    <strong style={{ color: "#34d399" }}>
                      {summary.checkedCount}/{summary.totalCodes} ({checkPct}%)
                    </strong>{" "}
                    • Giá trị còn lại: <strong style={{ color: "#38bdf8" }}>{fmtVnd(summary.totalRem)}</strong>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button type="button" onClick={() => setTab("scan")} style={ghostBtn}>
                    Quét mã & Kiểm kê
                  </button>
                  <button type="button" onClick={() => setTab("report")} style={primaryBtn}>
                    Xem báo cáo biểu đồ
                  </button>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "10px" }}>
                {assets.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      padding: "12px 14px",
                      borderRadius: "10px",
                      background: "rgba(6, 12, 24, 0.78)",
                      border: "1px solid rgba(71, 85, 105, 0.45)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      fontSize: "0.84rem",
                    }}
                  >
                    <div>
                      <strong style={{ color: "#60a5fa", fontFamily: "monospace", marginRight: "6px" }}>{r.code}</strong>
                      <span style={{ color: "#f8fafc", fontWeight: 600 }}>{r.name}</span>
                      <div style={{ fontSize: "0.76rem", color: "#94a3b8", marginTop: "2px" }}>
                        {r.holder} • {r.location}
                      </div>
                    </div>
                    <span style={{ color: r.checked ? "#34d399" : "#fbbf24", fontWeight: 700, fontSize: "0.78rem", whiteSpace: "nowrap" }}>
                      {r.checked ? "Đã kiểm" : "Chưa kiểm"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 7: CẤP QUYỀN */}
        {tab === "roles" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px", minHeight: "calc(100vh - 180px)" }}>
            {/* 4 thẻ thống kê phân quyền */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>TỔNG TÀI KHOẢN</div>
                <div style={{ fontSize: "1.48rem", fontWeight: 800, color: "#38bdf8", marginTop: "8px" }}>
                  {accounts.length} <span style={{ fontSize: "0.92rem", fontWeight: 500, color: "#94a3b8" }}>người dùng</span>
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                  Đồng bộ trực tiếp qua localStorage
                </div>
              </div>

              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>QUẢN TRỊ VIÊN (ADMIN)</div>
                <div style={{ fontSize: "1.48rem", fontWeight: 800, color: "#34d399", marginTop: "8px" }}>
                  {accounts.filter((a) => a.role === "admin").length}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                  Toàn quyền thêm/sửa/xóa & điều chuyển
                </div>
              </div>

              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>NHÂN VIÊN (STAFF)</div>
                <div style={{ fontSize: "1.48rem", fontWeight: 800, color: "#93c5fd", marginTop: "8px" }}>
                  {accounts.filter((a) => a.role === "staff").length}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                  Tra cứu, quét mã/kiểm kê & xem báo cáo
                </div>
              </div>

              <div style={{ ...glassCard, padding: "20px 22px" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontWeight: 700 }}>PHÂN HỆ KIỂM SOÁT</div>
                <div style={{ fontSize: "1.48rem", fontWeight: 800, color: "#fbbf24", marginTop: "8px" }}>
                  7 <span style={{ fontSize: "0.92rem", fontWeight: 500, color: "#94a3b8" }}>phân hệ</span>
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "6px" }}>
                  Áp dụng vai trò cho toàn bộ giao diện
                </div>
              </div>
            </section>

            {/* Khối thêm tài khoản nhanh (chỉ ADMIN) */}
            {isAdmin && (
              <section style={{ ...glassCard, padding: "22px 24px" }}>
                <div style={{ fontWeight: 700, fontSize: "1.02rem", color: "#f8fafc", marginBottom: "4px" }}>
                  Thêm tài khoản thành viên mới
                </div>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginBottom: "14px" }}>
                  Tạo tài khoản nội bộ và gán vai trò ADMIN hoặc STAFF ngay trên hệ thống
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleanUser = newAccUser.trim().toLowerCase();
                    const cleanName = newAccName.trim() || cleanUser;
                    if (!cleanUser) return;
                    if (accounts.some((a) => a.username.toLowerCase() === cleanUser)) return;
                    const created: any = {
                    username: cleanUser,
                    password: newAccPass.trim(),
                    fullName: cleanName,
                    role: "staff",
                    department: newAccDept.trim() || "Phòng Kỹ thuật A2",
                    position: newAccPosition.trim() || "Nhân viên chuyên môn",
                    functionalRole: newAccFuncRole,
                  };
                    setAccounts((prev) => [...prev, created]);
                    addLog("Hồ sơ & Phân quyền", `Thêm tài khoản ${cleanName} (${cleanUser}) với vai trò ${newAccRole.toUpperCase()}`);
                    setNewAccName("");
                    setNewAccUser("");
                  setNewAccPass("");
                  }}
                  style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr)) auto", gap: "12px", alignItems: "end" }}
                >
                <>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>
                      Họ và tên nhân viên *
                    </label>
                    <input
                      value={newAccName}
                      onChange={(e) => setNewAccName(e.target.value)}
                      placeholder="VD: Lê Minh Khoa"
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", background: "rgba(9, 15, 29, 0.9)", border: "1px solid rgba(71, 85, 105, 0.65)", color: "#f8fafc", boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>
                      Tên đăng nhập *
                    </label>
                    <input
                      value={newAccUser}
                      onChange={(e) => setNewAccUser(e.target.value)}
                      placeholder="VD: khoale02"
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", background: "rgba(9, 15, 29, 0.9)", border: "1px solid rgba(71, 85, 105, 0.65)", color: "#f8fafc", boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>
                      Mật khẩu cấp cho nhân viên *
                    </label>
                    <input
                      type="text"
                      value={newAccPass}
                      onChange={(e) => setNewAccPass(e.target.value)}
                      placeholder="VD: 123456"
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", background: "rgba(9, 15, 29, 0.9)", border: "1px solid rgba(71, 85, 105, 0.65)", color: "#f8fafc", boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>
                      Phòng ban
                    </label>
                    <select
                      value={newAccDept || "Phòng Kỹ thuật A2"}
                      onChange={(e) => {
                        const d = e.target.value;
                        setNewAccDept(d);
                        const firstPos = DEPT_CONFIG[d]?.positions?.[0] || "";
                        if (firstPos) setNewAccPosition(firstPos);
                        const defRoleCode = DEPT_CONFIG[d]?.defaultRole;
                        const foundRole = ROLE_BY_FUNCTION.find((r) => r.value === defRoleCode);
                        if (foundRole) setNewAccFuncRole(foundRole.label);
                      }}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", background: "rgba(9, 15, 29, 0.9)", border: "1px solid rgba(71, 85, 105, 0.65)", color: "#f8fafc" }}
                    >
                      {Object.keys(DEPT_CONFIG).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>
                      Chức vụ theo phòng ban
                    </label>
                    <select
                      value={newAccPosition}
                      onChange={(e) => setNewAccPosition(e.target.value)}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", background: "rgba(9, 15, 29, 0.9)", border: "1px solid rgba(71, 85, 105, 0.65)", color: "#f8fafc" }}
                    >
                      {(DEPT_CONFIG[newAccDept || "Phòng Kỹ thuật A2"]?.positions || Object.values(DEPT_CONFIG).flatMap((x) => x.positions)).map((pos) => (
                        <option key={pos} value={pos}>{pos}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "0.78rem", color: "#94a3b8", marginBottom: "6px" }}>
                      Vai trò chức năng (Chỉ cấp quyền nhân viên)
                    </label>
                    <select
                      value={newAccFuncRole}
                      onChange={(e) => setNewAccFuncRole(e.target.value)}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", background: "rgba(9, 15, 29, 0.9)", border: "1px solid rgba(71, 85, 105, 0.65)", color: "#f8fafc" }}
                    >
                      {ROLE_BY_FUNCTION.map((r) => (
                        <option key={r.value} value={r.label}>{r.label}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    style={{
                      gridColumn: "1 / -1",
                      padding: "11px 18px",
                      borderRadius: "10px",
                      border: "none",
                      background: "linear-gradient(135deg, #2563eb, #3b82f6)",
                      color: "#fff",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    + Thêm tài khoản nhân viên
                  </button>
                </>
              </form>
              </section>
            )}

            {/* Khối 2 cột lấp kín trang: Danh sách tài khoản & đổi quyền + Ma trận quyền hạn */}
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "18px", alignItems: "stretch", flex: 1 }}>
              <div style={{ ...glassCard, padding: "24px 26px", display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: "320px" }}>
                <div>
                  <h2 style={{ margin: "0 0 4px", fontSize: "1.06rem", fontWeight: 700, color: "#f8fafc" }}>
                    Phân quyền & tài khoản hệ thống
                  </h2>
                  <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginBottom: "16px", lineHeight: 1.65 }}>
                    • <strong style={{ color: "#f8fafc" }}>ADMIN</strong>: toàn quyền thêm/sửa/xóa tài sản, cấp phát/thu hồi, quản lý bảo trì và kiểm kê.
                    <br />• <strong style={{ color: "#60a5fa" }}>TÀI SẢN</strong>: quản lý danh mục, thông tin & giá trị tài sản.
                  <br />• <strong style={{ color: "#c084fc" }}>CẤP PHÁT</strong>: thực hiện bàn giao, cấp phát & thu hồi thiết bị.
                  <br />• <strong style={{ color: "#fbbf24" }}>BẢO TRÌ</strong>: tiếp nhận yêu cầu, chuyển & hoàn tất bảo trì.
                  <br />• <strong style={{ color: "#38bdf8" }}>KIỂM KÊ</strong>: quét mã QR/Barcode & đối chiếu kiểm kê thực tế.
                  <br />• <strong style={{ color: "#f472b6" }}>BÁO CÁO</strong>: theo dõi biểu đồ, xuất báo cáo & nhật ký hệ thống.
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {accounts.map((acc) => {
                      const isSelf = acc.username === user.username;
                      return (
                        <div
                          key={acc.username}
                          style={{
                            padding: "14px 16px",
                            borderRadius: "12px",
                            background: "rgba(6, 12, 24, 0.8)",
                            border: "1px solid rgba(71, 85, 105, 0.48)",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "12px",
                            flexWrap: "wrap",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: "0.9rem", color: "#f8fafc" }}>
                              <strong>{acc.fullName}</strong>{" "}
                              <span style={{ color: "#94a3b8" }}>
                                ({acc.username}) • {acc.department}{(acc as any).position ? ` • ${(acc as any).position}` : ``}{(acc as any).functionalRole ? ` • ${(acc as any).functionalRole}` : ``}
                              </span>
                            </div>
                            <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "3px" }}>
                              {acc.role === "admin" ? "Quyền quản trị đầy đủ toàn hệ thống" : ((acc as any).functionalRole ? `Vai trò chức năng: ${(acc as any).functionalRole}` : "Quyền vận hành, quét mã & kiểm kê")}
                              {isSelf ? " • Tài khoản đang đăng nhập" : ""}
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            {(() => {
                          const b = getAccountBadgeInfo(acc);
                          return (
                            <span
                              style={{
                                padding: "4px 11px",
                                borderRadius: "999px",
                                background: b.bg,
                                border: b.border,
                                color: b.color,
                                fontWeight: 800,
                                fontSize: "0.76rem",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {b.code}
                            </span>
                          );
                        })()}

                            
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ marginTop: "16px", paddingTop: "12px", borderTop: "1px solid rgba(148, 163, 184, 0.14)", fontSize: "0.8rem", color: "#94a3b8" }}>
                  Thay đổi vai trò có hiệu lực ngay và được lưu vào bộ nhớ trình duyệt.
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ ...glassCard, padding: "24px 26px", flex: 1 }}>
                  <h3 style={{ margin: "0 0 6px", fontSize: "1.04rem", fontWeight: 700, color: "#f8fafc" }}>
                    Ma trận quyền hạn theo phân hệ
                  </h3>
                  <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginBottom: "16px" }}>
                    Đối chiếu phạm vi thao tác giữa quản trị viên và nhân viên
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {[
                      { mod: "Tài sản & Giá trị", admin: "Thêm / Sửa / Xóa & Xem", staff: "Chỉ xem & Tìm kiếm" },
                      { mod: "Cấp phát & Thu hồi", admin: "Bàn giao & Thu hồi kho", staff: "Xem trạng thái bàn giao" },
                      { mod: "Bảo trì", admin: "Chuyển / Hoàn tất bảo trì", staff: "Theo dõi trạng thái" },
                      { mod: "Quét mã & Kiểm kê", admin: "Quét mã, kiểm kê & đối chiếu", staff: "Quét mã & kiểm kê" },
                      { mod: "Báo cáo & Nhật ký", admin: "Xem biểu đồ, xuất CSV & log", staff: "Xem báo cáo & nhật ký" },
                      { mod: "Hồ sơ & Phân quyền", admin: "Tạo tài khoản & đổi vai trò", staff: "Xem danh sách quyền" },
                    ].map((row) => (
                      <div
                        key={row.mod}
                        style={{
                          padding: "11px 14px",
                          borderRadius: "10px",
                          background: "rgba(6, 12, 24, 0.78)",
                          border: "1px solid rgba(71, 85, 105, 0.42)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "10px",
                          fontSize: "0.83rem",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong style={{ color: "#f8fafc" }}>{row.mod}</strong>
                        <div style={{ display: "flex", gap: "10px", fontSize: "0.78rem" }}>
                          <span style={{ color: "#34d399" }}>ADMIN: {row.admin}</span>
                          <span style={{ color: "#38bdf8" }}>STAFF: {row.staff}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ ...glassCard, padding: "20px 26px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                  <div style={{ fontSize: "0.84rem", color: "#94a3b8" }}>
                    Đang đăng nhập: <strong style={{ color: "#f8fafc" }}>{user.fullName}</strong> • Vai trò:{" "}
                    <strong style={{ color: isAdmin ? "#34d399" : "#38bdf8" }}>{user.role.toUpperCase()}</strong>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button type="button" onClick={() => setTab("assets")} style={ghostBtn}>
                      Về Tài sản
                    </button>
                    <button type="button" onClick={() => setTab("logs")} style={primaryBtn}>
                      Xem nhật ký quyền
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
          <CustomerSupportAi getContext={buildAiContext} />
          <EnterpriseReadinessPanel isAdmin={isAdmin} />
    </div>
  );
}

export default App;
