import { NO_HOLDER, type Asset, type AssetStatus, type LogEntry } from "./types";

export function num(v: unknown, fallback = 0): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^0-9.-]/g, ""));
    return v.trim() && Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

export const fmtNum = (v: unknown) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.round(num(v)));
export const fmtVnd = (v: unknown) => `${fmtNum(v)} đ`;
export const fmtShort = (v: number) =>
  v >= 1e9 ? `${+(v / 1e9).toFixed(1)} tỷ` : v >= 1e6 ? `${+(v / 1e6).toFixed(1)} tr` : fmtNum(v);
export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export const statusOf = (a: Asset): AssetStatus => a.retired || a.status;
export const hasHolder = (a: Asset) => !!a.holder && a.holder !== NO_HOLDER;
export const deptOf = (a: Asset) => a.department || (/^kho\b/i.test(a.location || "") ? "" : a.location || "");

export const rowTotal = (a: Asset) => Math.max(0, num(a.quantity) * num(a.unitPrice));
export const salvageOf = (a: Asset) => Math.min(rowTotal(a), Math.max(0, num(a.salvageValue)));

/** Khấu hao đường thẳng lũy kế đến hết năm `year` (tính tròn năm, không tính năm mua). */
export function accumulatedDep(a: Asset, year: number): number {
  const base = rowTotal(a) - salvageOf(a);
  const life = Math.max(1, num(a.lifeYears, 1));
  const used = Math.min(life, Math.max(0, year - num(a.purchaseYear, year)));
  return Math.round((base * used) / life);
}

export const currentYear = () => new Date().getFullYear();

/** Năm 2026 dùng số đã lưu (có thể nhập tay); các năm sau tính theo công thức. */
export function depreciated(a: Asset): number {
  const year = currentYear();
  if (year === 2026) return Math.min(rowTotal(a), Math.max(0, num(a.depreciated2026)));
  return accumulatedDep(a, year);
}
export const remaining = (a: Asset) => Math.max(0, rowTotal(a) - depreciated(a));

export function schedule(a: Asset) {
  const start = num(a.purchaseYear, currentYear());
  const life = Math.max(1, num(a.lifeYears, 1));
  return Array.from({ length: life + 1 }, (_, i) => {
    const year = start + i;
    const acc = accumulatedDep(a, year);
    return { year, expense: acc - accumulatedDep(a, year - 1), accumulated: acc, value: rowTotal(a) - acc };
  });
}

export const WARRANTY_SOON_DAYS = 30;
export function warrantyState(until?: string): "expired" | "soon" | "ok" | null {
  if (!until) return null;
  const end = new Date(`${until}T23:59:59`).getTime();
  if (Number.isNaN(end)) return null;
  const left = end - Date.now();
  if (left < 0) return "expired";
  return left <= WARRANTY_SOON_DAYS * 86_400_000 ? "soon" : "ok";
}

export const isOverdue = (due?: string) => !!due && new Date(`${due}T23:59:59`).getTime() < Date.now();

export function todayIso(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const fmtDate = (iso?: string) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || "—";
};
export const logTime = () =>
  new Date().toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Ngày (YYYY-MM-DD) của một dòng nhật ký; log cũ chỉ có chuỗi giờ kiểu vi-VN. */
export function logDate(l: LogEntry): string {
  if (l.ts) return todayIso(new Date(l.ts));
  const m = l.time.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
}

/** Log cũ không lưu mã riêng: tìm mã tài sản trong nội dung (khớp trọn mã). */
export function logMentions(l: LogEntry, code: string): boolean {
  if (l.codes) return l.codes.includes(code);
  const esc = code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\w-])${esc}($|[^\\w-])`, "i").test(l.detail);
}
