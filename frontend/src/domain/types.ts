// Dữ liệu nằm trong Supabase `app_state` dưới dạng JSON. Mọi trường mới đều tùy chọn để
// bản ghi cũ vẫn đọc được và bản frontend cũ không lỗi khi gặp bản ghi mới.
export type BaseStatus = "Đang sử dụng" | "Trong kho" | "Bảo trì";
export type RetiredStatus = "Đã thanh lý" | "Hỏng" | "Mất";
export type AssetStatus = BaseStatus | RetiredStatus;

export const BASE_STATUSES: BaseStatus[] = ["Đang sử dụng", "Trong kho", "Bảo trì"];
export const RETIRED_STATUSES: RetiredStatus[] = ["Đã thanh lý", "Hỏng", "Mất"];
export const ALL_STATUSES: AssetStatus[] = [...BASE_STATUSES, ...RETIRED_STATUSES];
export const NO_HOLDER = "Chưa bàn giao";

export interface Asset {
  id: string;
  code: string;
  name: string;
  category: string;
  purchaseYear: number;
  lifeYears: number;
  /** Luôn là 1 trong 3 giá trị gốc (bản cũ sẽ crash nếu gặp giá trị khác). Dùng statusOf(). */
  status: BaseStatus;
  retired?: RetiredStatus;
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
  serial?: string;
  brand?: string;
  model?: string;
  supplier?: string;
  purchaseDate?: string;
  salvageValue?: number;
  department?: string;
}

export interface LogEntry {
  id: string;
  time: string;
  actor: string;
  action: string;
  detail: string;
  ts?: string;
  codes?: string[];
  changes?: string[];
}

export interface ScannedItem {
  id: string;
  code: string;
  label: string;
  title: string;
  note: string;
  timeLabel: string;
}

export interface Account {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: "admin" | "staff";
  department?: string;
  position?: string;
  functionalRole?: string;
  avatarColor?: string;
  avatarInitial?: string;
}

export interface Handover {
  id: string;
  no: string;
  type: "assign" | "recall";
  assetId: string;
  code: string;
  name: string;
  serial?: string;
  quantity: number;
  person: string;
  department: string;
  location: string;
  date: string;
  dueDate?: string;
  condition?: string;
  note?: string;
  by: string;
}

export const TICKET_STATES = ["Chờ xử lý", "Đang sửa chữa", "Hoàn tất", "Không thể sửa"] as const;
export type TicketState = (typeof TICKET_STATES)[number];
export const TICKET_TYPES = ["Sửa chữa", "Bảo trì định kỳ", "Nâng cấp"] as const;
export const PRIORITIES = ["Thấp", "Trung bình", "Cao", "Khẩn cấp"] as const;

export interface Ticket {
  id: string;
  no: string;
  assetId: string;
  code: string;
  name: string;
  type: (typeof TICKET_TYPES)[number];
  vendor: string;
  cost: number;
  sentDate: string;
  doneDate?: string;
  priority: (typeof PRIORITIES)[number];
  issue: string;
  result?: string;
  state: TicketState;
}

export interface AuditItem {
  at: string;
  by: string;
  match: boolean;
  foundLocation?: string;
  note?: string;
}

export interface Campaign {
  id: string;
  name: string;
  scopeType: "all" | "department" | "location";
  scope: string;
  createdAt: string;
  createdBy: string;
  closedAt?: string;
  /** Danh sách tài sản trong phạm vi, chốt lại lúc đóng đợt. */
  assetIds?: string[];
  items: Record<string, AuditItem>;
  unknown: { code: string; at: string }[];
}

export interface Catalog {
  categories: string[];
  departments: string[];
  locations: string[];
  suppliers: string[];
}
