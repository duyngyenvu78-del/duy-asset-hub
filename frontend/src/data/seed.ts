import type { Asset, LogEntry, ScannedItem } from "../domain/types";

export const ROLE_BY_FUNCTION: Array<{ value: string; label: string }> = [
  { value: "staff_asset", label: "Nhân viên Quản lý tài sản & giá trị" },
  { value: "staff_handover", label: "Nhân viên Cấp phát & thu hồi" },
  { value: "staff_maintenance", label: "Nhân viên Bảo trì thiết bị" },
  { value: "staff_inventory", label: "Nhân viên Quét mã & kiểm kê" },
  { value: "staff_report", label: "Nhân viên Báo cáo & nhật ký" },
];

export const DEPT_CONFIG: Record<string, { defaultRole: string; positions: string[] }> = {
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

export const INITIAL_ASSETS: Asset[] = [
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

export const INITIAL_SCANNED: ScannedItem[] = [
  {
    id: "sc-1",
    code: "TS-2026-001",
    label: "Mã tài sản / Sản phẩm nội bộ",
    title: "MacBook Pro 14 M3 Pro",
    note: "Đã kiểm kê đầu ngày",
    timeLabel: "Hôm nay, 08:30",
  },
];

export const INITIAL_LOGS: LogEntry[] = [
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
