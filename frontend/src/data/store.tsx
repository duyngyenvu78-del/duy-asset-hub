// Toàn bộ thao tác ghi đi qua đây: kiểm tra quyền, cập nhật state, lưu localStorage
// (supabaseSync tự đẩy lên `app_state`) và ghi nhật ký. Chỉ ghi khi người dùng thao tác,
// không ghi lúc mở trang, để dữ liệu mẫu không đè dữ liệu cloud.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { INITIAL_ASSETS, INITIAL_LOGS, INITIAL_SCANNED } from "./seed";
import { accumulatedDep, deptOf, fmtVnd, hasHolder, logTime, statusOf, todayIso } from "../domain/calc";
import {
  NO_HOLDER,
  RETIRED_STATUSES,
  type Account,
  type Asset,
  type AssetStatus,
  type BaseStatus,
  type Campaign,
  type Catalog,
  type Handover,
  type LogEntry,
  type RetiredStatus,
  type ScannedItem,
  type Ticket,
  type TicketState,
} from "../domain/types";

const KEYS = {
  assets: "duy_asset_hub_assets_v2",
  logs: "duy_asset_hub_logs_v2",
  scanned: "duy_asset_hub_scanned_v2",
  accounts: "duy_asset_hub_accounts_v1",
  tickets: "duy_asset_hub_maintenance_v1",
  handovers: "duy_asset_hub_handovers_v1",
  campaigns: "duy_asset_hub_audits_v1",
  catalog: "duy_asset_hub_catalog_v1",
} as const;

const EMPTY_CATALOG: Catalog = { categories: [], departments: [], locations: [], suppliers: [] };

interface State {
  assets: Asset[];
  logs: LogEntry[];
  scanned: ScannedItem[];
  accounts: Account[];
  tickets: Ticket[];
  handovers: Handover[];
  campaigns: Campaign[];
  catalog: Catalog;
}

function read<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) ?? "null");
    if (v === null) return fallback;
    return Array.isArray(fallback) === Array.isArray(v) ? (v as T) : fallback;
  } catch {
    return fallback;
  }
}

const loadState = (): State => ({
  assets: read(KEYS.assets, INITIAL_ASSETS),
  logs: read(KEYS.logs, INITIAL_LOGS),
  scanned: read(KEYS.scanned, INITIAL_SCANNED),
  accounts: read<Account[]>(KEYS.accounts, []),
  tickets: read<Ticket[]>(KEYS.tickets, []),
  handovers: read<Handover[]>(KEYS.handovers, []),
  campaigns: read<Campaign[]>(KEYS.campaigns, []),
  catalog: { ...EMPTY_CATALOG, ...read<Catalog>(KEYS.catalog, EMPTY_CATALOG) },
});

const uid = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const nextNo = (prefix: string, count: number) => `${prefix}-${todayIso().replace(/-/g, "")}-${String(count + 1).padStart(3, "0")}`;

export const inScope = (c: Campaign, a: Asset) =>
  c.scopeType === "all" || (c.scopeType === "department" ? deptOf(a) === c.scope : a.location === c.scope);

/** Tài sản thuộc đợt: đợt đã chốt dùng danh sách đóng băng, đợt mở tính theo phạm vi hiện tại. */
export const campaignAssets = (c: Campaign, assets: Asset[]) => {
  const frozen = c.assetIds && new Set(c.assetIds);
  return assets.filter((a) => (frozen ? frozen.has(a.id) : c.items[a.id] || (!a.retired && inScope(c, a))));
};

export type AssetInput = Omit<Asset, "id" | "status" | "retired" | "checked" | "depreciated2026"> & { status: AssetStatus };

const FIELD_LABELS: Record<string, string> = {
  code: "Mã", name: "Tên", category: "Danh mục", status: "Trạng thái", location: "Vị trí", holder: "Người giữ",
  department: "Phòng ban", quantity: "Số lượng", unitPrice: "Đơn giá", purchaseYear: "Năm mua", lifeYears: "Vòng đời",
  salvageValue: "Giá trị thanh lý", serial: "Serial", brand: "Hãng", model: "Model", supplier: "Nhà cung cấp",
  invoiceNo: "Số hóa đơn", purchaseDate: "Ngày mua", warrantyUntil: "Hạn bảo hành", specs: "Thông số", note: "Ghi chú",
};

function diff(before: Asset, after: Asset): string[] {
  const show = (a: Asset, k: string) => String((k === "status" ? statusOf(a) : (a as unknown as Record<string, unknown>)[k]) ?? "");
  return Object.keys(FIELD_LABELS)
    .filter((k) => show(before, k) !== show(after, k))
    .map((k) => `${FIELD_LABELS[k]}: ${show(before, k) || "—"} → ${show(after, k) || "—"}`);
}

/** `status` hiển thị -> cặp trường lưu trữ tương thích bản cũ. */
function statusFields(s: AssetStatus): { status: BaseStatus; retired?: RetiredStatus } {
  return (RETIRED_STATUSES as string[]).includes(s)
    ? { status: "Trong kho", retired: s as RetiredStatus }
    : { status: s as BaseStatus, retired: undefined };
}

function withStatus(a: Asset, s: AssetStatus): Asset {
  const next = { ...a, ...statusFields(s) };
  if (next.retired || s === "Trong kho") {
    Object.assign(next, { holder: NO_HOLDER, department: undefined, dueDate: undefined, loanNote: undefined });
  }
  return next;
}

function makeStore(state: State, setState: (s: State) => void, user: Account) {
  const isAdmin = user.role === "admin";
  const actor = `${user.fullName} • ${user.username}`;

  // Đọc từ localStorage (không phải state của lần render) để không đè dữ liệu vừa đồng bộ về
  // và để nhiều thao tác liên tiếp cộng dồn đúng.
  const commit = (mutate: (s: State) => Partial<State> | void) => {
    const current = loadState();
    const patch = mutate(current);
    if (!patch) return;
    for (const [k, v] of Object.entries(patch)) window.localStorage.setItem(KEYS[k as keyof State], JSON.stringify(v));
    setState({ ...current, ...patch });
  };

  const log = (s: State, action: string, detail: string, codes: string[] = [], changes?: string[]): LogEntry[] => [
    { id: uid("lg"), time: logTime(), ts: new Date().toISOString(), actor, action, detail, codes, changes },
    ...s.logs,
  ];

  const replace = (assets: Asset[], next: Asset) => assets.map((a) => (a.id === next.id ? next : a));

  /** Đánh dấu đã kiểm; ghi vào đợt đang mở nếu tài sản thuộc phạm vi. */
  const markAudit = (s: State, a: Asset, campaignId: string | undefined, foundLocation?: string, note?: string) =>
    s.campaigns.map((c) => {
      if (c.id !== campaignId || c.closedAt) return c;
      const match = inScope(c, a) && (!foundLocation || foundLocation === a.location);
      return { ...c, items: { ...c.items, [a.id]: { at: new Date().toISOString(), by: actor, match, foundLocation, note } } };
    });

  const actions = {
    saveAsset(input: AssetInput, editingId?: string): { error?: string; id?: string } {
      if (!isAdmin) return { error: "Chỉ ADMIN được thêm/sửa tài sản." };
      if (!input.name.trim()) return { error: "Vui lòng nhập tên tài sản." };
      let result: { error?: string; id?: string } = {};
      commit((s) => {
        const old = s.assets.find((a) => a.id === editingId);
        let code = input.code.trim().toUpperCase();
        if (!code) {
          let n = s.assets.length + 1;
          do code = `TS-${new Date().getFullYear()}-${String(n++).padStart(3, "0")}`;
          while (s.assets.some((a) => a.code === code));
        }
        if (s.assets.some((a) => a.id !== editingId && a.code.toUpperCase() === code)) {
          result = { error: `Mã ${code} đã tồn tại.` };
          return;
        }
        const { status, ...rest } = input;
        let next: Asset = {
          ...(old ?? { id: uid("ast"), checked: false, depreciated2026: 0, status: "Trong kho" }),
          ...rest,
          code,
          name: input.name.trim(),
          category: input.category.trim() || "Thiết bị",
          location: input.location.trim() || "Kho B1",
          holder: input.holder.trim() || NO_HOLDER,
        };
        next = withStatus(next, status);
        const valueChanged =
          !old || (["quantity", "unitPrice", "purchaseYear", "lifeYears", "salvageValue"] as const).some((k) => (old[k] ?? 0) !== (next[k] ?? 0));
        if (valueChanged) next.depreciated2026 = accumulatedDep(next, 2026);
        result = { id: next.id };
        return old
          ? { assets: replace(s.assets, next), logs: log(s, "Cập nhật", `Sửa tài sản ${code} — ${next.name}`, [code], diff(old, next)) }
          : { assets: [next, ...s.assets], logs: log(s, "Thêm mới", `Thêm ${code} — ${next.name} (SL: ${next.quantity})`, [code]) };
      });
      return result;
    },

    deleteAsset(id: string) {
      if (!isAdmin) return;
      commit((s) => {
        const a = s.assets.find((x) => x.id === id);
        if (!a) return;
        return { assets: s.assets.filter((x) => x.id !== id), logs: log(s, "Xóa", `Xóa tài sản ${a.code} — ${a.name}`, [a.code]) };
      });
    },

    setStatus(ids: string[], status: AssetStatus, reason = "") {
      if (!isAdmin) return;
      commit((s) => {
        const hit = s.assets.filter((a) => ids.includes(a.id) && statusOf(a) !== status);
        if (!hit.length) return;
        const codes = hit.map((a) => a.code);
        return {
          assets: s.assets.map((a) => (codes.includes(a.code) && ids.includes(a.id) ? withStatus(a, status) : a)),
          logs: log(s, "Cập nhật", `Đổi trạng thái ${codes.join(", ")} sang "${status}"${reason ? ` • ${reason}` : ""}`, codes,
            hit.map((a) => `${a.code}: ${statusOf(a)} → ${status}`)),
        };
      });
    },

    importAssets(patches: Map<string, Omit<Partial<Asset>, "status"> & { status?: AssetStatus }>, fileName: string) {
      if (!isAdmin) return;
      commit((s) => {
        const codes: string[] = [];
        const assets = s.assets.map((a) => {
          const p = patches.get(a.code.toLowerCase()) || patches.get(String(a.id).toLowerCase());
          if (!p) return a;
          codes.push(a.code);
          const { status, ...rest } = p;
          const next = { ...a, ...rest };
          return status ? { ...next, ...statusFields(status as AssetStatus) } : next;
        });
        return { assets, logs: log(s, "Cập nhật", `Nhập CSV "${fileName}": cập nhật ${codes.length} tài sản`, codes) };
      });
    },

    handover(h: Omit<Handover, "id" | "no" | "by" | "code" | "name" | "serial" | "quantity">): Handover | null {
      if (!isAdmin) return null;
      let record: Handover | null = null;
      commit((s) => {
        const a = s.assets.find((x) => x.id === h.assetId);
        if (!a || statusOf(a) !== (h.type === "assign" ? "Trong kho" : "Đang sử dụng")) return;
        record = { ...h, id: uid("ho"), no: nextNo(h.type === "assign" ? "BG" : "TH", s.handovers.length), by: actor, code: a.code, name: a.name, serial: a.serial, quantity: a.quantity };
        const extra = (h.type === "assign" && h.dueDate ? ` • Hạn trả: ${h.dueDate}` : "") + (h.note ? ` • Ghi chú: ${h.note}` : "");
        const next: Asset =
          h.type === "assign"
            ? { ...a, status: "Đang sử dụng", holder: h.person, department: h.department || undefined, location: h.location || h.department || a.location, dueDate: h.dueDate, loanNote: h.note }
            : { ...withStatus(a, "Trong kho"), location: h.location || "Kho B1" };
        return {
          assets: replace(s.assets, next),
          handovers: [record, ...s.handovers],
          logs: log(
            s,
            h.type === "assign" ? "Cấp phát" : "Thu hồi",
            h.type === "assign"
              ? `Cấp phát ${a.code} — ${a.name} cho ${h.person} (${next.location})${extra}`
              : `Thu hồi ${a.code} — ${a.name} từ ${h.person} về ${next.location}${extra}`,
            [a.code]
          ),
        };
      });
      return record;
    },

    createTicket(t: Omit<Ticket, "id" | "no" | "code" | "name">): string | undefined {
      if (!isAdmin) return "Chỉ ADMIN được lập phiếu.";
      let error: string | undefined;
      commit((s) => {
        const a = s.assets.find((x) => x.id === t.assetId);
        if (!a || a.retired) {
          error = "Tài sản không tồn tại hoặc đã ngừng sử dụng.";
          return;
        }
        const ticket: Ticket = { ...t, id: uid("mt"), no: nextNo("BT", s.tickets.length), code: a.code, name: a.name };
        const closed = t.state === "Hoàn tất" || t.state === "Không thể sửa";
        return {
          tickets: [ticket, ...s.tickets],
          assets: closed ? s.assets : replace(s.assets, { ...a, status: "Bảo trì", note: t.issue || a.note }),
          logs: log(s, "Bảo trì", `Lập phiếu ${ticket.no}: ${a.code} — ${a.name} (${t.type}) • ${t.issue}`, [a.code]),
        };
      });
      return error;
    },

    updateTicket(id: string, patch: Partial<Ticket>, returnTo?: "Trong kho" | "Đang sử dụng") {
      if (!isAdmin) return;
      commit((s) => {
        const old = s.tickets.find((t) => t.id === id);
        if (!old) return;
        const next = { ...old, ...patch };
        const closed = (st: TicketState) => st === "Hoàn tất" || st === "Không thể sửa";
        if (closed(next.state) && !next.doneDate) next.doneDate = todayIso();
        if (!closed(next.state)) next.doneDate = undefined;
        const tickets = s.tickets.map((t) => (t.id === id ? next : t));
        let assets = s.assets;
        const a = s.assets.find((x) => x.id === next.assetId);
        const stillOpen = tickets.some((t) => t.id !== id && t.assetId === next.assetId && !closed(t.state));
        if (a && !a.retired && old.state !== next.state) {
          if (!closed(next.state)) assets = replace(assets, { ...a, status: "Bảo trì" });
          else if (!stillOpen) {
            if (next.state === "Không thể sửa") assets = replace(assets, withStatus(a, "Hỏng"));
            else if (returnTo) assets = replace(assets, withStatus(a, returnTo));
          }
        }
        const moved = old.state !== next.state ? `: ${old.state} → ${next.state}` : "";
        return {
          tickets,
          assets,
          logs: log(s, "Bảo trì", `Cập nhật phiếu ${next.no} (${next.code})${moved}${next.cost ? ` • Chi phí ${fmtVnd(next.cost)}` : ""}`, [next.code]),
        };
      });
    },

    /** Kiểm kê bằng mã quét. Được phép với cả STAFF. */
    scan(raw: string, note: string, campaignId?: string, foundLocation?: string): { asset?: Asset; code: string; match: boolean } {
      const clean = raw.trim();
      const upper = clean.toUpperCase();
      const lower = clean.toLowerCase();
      let result: { asset?: Asset; code: string; match: boolean } = { code: upper, match: false };
      if (!clean) return result;
      commit((s) => {
        const byName = s.assets.filter((a) => a.name.toLowerCase().includes(lower));
        const a =
          s.assets.find((x) => x.code.toUpperCase() === upper) ||
          s.assets.find((x) => x.serial?.toUpperCase() === upper) ||
          (lower.length >= 4 && byName.length === 1 ? byName[0] : undefined);
        const entry: ScannedItem = {
          id: uid("sc"),
          code: a ? a.code : upper,
          label: a ? "Mã tài sản / Sản phẩm nội bộ" : "Mã quét / Mã ngoài danh mục",
          title: a ? a.name : clean,
          note: note.trim() || (a ? "Đã kiểm kê qua trung tâm quét mã" : "Đã ghi nhận mã quét"),
          timeLabel: `${todayIso().split("-").reverse().join("/")} ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`,
        };
        const scanned = [entry, ...s.scanned].slice(0, 20);
        const camp = s.campaigns.find((c) => c.id === campaignId && !c.closedAt);
        if (!a) {
          return {
            scanned,
            campaigns: s.campaigns.map((c) => (c === camp ? { ...c, unknown: [{ code: upper, at: new Date().toISOString() }, ...c.unknown] } : c)),
            logs: log(s, "Quét mã", `Quét mã ${upper} (${entry.note})`),
          };
        }
        const match = (!camp || inScope(camp, a)) && (!foundLocation || foundLocation === a.location);
        result = { asset: a, code: a.code, match };
        return {
          scanned,
          assets: replace(s.assets, { ...a, checked: true, note: note.trim() || a.note }),
          campaigns: markAudit(s, a, campaignId, foundLocation, note.trim() || undefined),
          logs: log(s, "Quét mã", `Kiểm kê ${match ? "thành công" : "có chênh lệch"} ${a.code} — ${a.name}${foundLocation && !match ? ` (thấy tại ${foundLocation})` : ""}`, [a.code]),
        };
      });
      return result;
    },

    toggleChecked(assetId: string, campaignId?: string) {
      commit((s) => {
        const a = s.assets.find((x) => x.id === assetId);
        if (!a) return;
        const camp = s.campaigns.find((c) => c.id === campaignId && !c.closedAt);
        const next = camp ? !camp.items[a.id] : !a.checked;
        const campaigns = !camp
          ? s.campaigns
          : next
            ? markAudit(s, a, camp.id)
            : s.campaigns.map((c) => {
                if (c !== camp) return c;
                const items = { ...c.items };
                delete items[a.id];
                return { ...c, items };
              });
        return {
          assets: replace(s.assets, { ...a, checked: next }),
          campaigns,
          logs: log(s, "Kiểm kê", `${next ? "Đánh dấu đã kiểm" : "Bỏ đánh dấu kiểm"} ${a.code} — ${a.name}`, [a.code]),
        };
      });
    },

    createCampaign(name: string, scopeType: Campaign["scopeType"], scope: string): string | undefined {
      if (!isAdmin || !name.trim()) return;
      const c: Campaign = { id: uid("au"), name: name.trim(), scopeType, scope, createdAt: new Date().toISOString(), createdBy: actor, items: {}, unknown: [] };
      commit((s) => ({ campaigns: [c, ...s.campaigns], logs: log(s, "Kiểm kê", `Mở đợt "${c.name}" (${scope || "toàn bộ"})`) }));
      return c.id;
    },

    closeCampaign(id: string) {
      if (!isAdmin) return;
      commit((s) => {
        const c = s.campaigns.find((x) => x.id === id);
        if (!c || c.closedAt) return;
        const ids = campaignAssets(c, s.assets).map((a) => a.id);
        return {
          campaigns: s.campaigns.map((x) => (x === c ? { ...c, closedAt: new Date().toISOString(), assetIds: ids } : x)),
          logs: log(s, "Kiểm kê", `Chốt đợt "${c.name}": ${ids.filter((i) => c.items[i]).length}/${ids.length} tài sản đã kiểm`),
        };
      });
    },

    addAccount(acc: Account): string | undefined {
      if (!isAdmin) return "Chỉ ADMIN được thêm tài khoản.";
      let error: string | undefined;
      commit((s) => {
        if (s.accounts.some((a) => a.username.toLowerCase() === acc.username)) {
          error = "Tên đăng nhập đã tồn tại.";
          return;
        }
        return { accounts: [...s.accounts, acc], logs: log(s, "Hồ sơ & Phân quyền", `Thêm tài khoản ${acc.fullName} (${acc.username}) với vai trò ${acc.role.toUpperCase()}`) };
      });
      return error;
    },

    updateAccount(username: string, patch: Partial<Account> | null) {
      // Không cho tự xóa / tự hạ quyền để luôn còn người quản trị.
      if (!isAdmin || username === user.username) return;
      commit((s) => ({
        accounts: patch ? s.accounts.map((a) => (a.username === username ? { ...a, ...patch } : a)) : s.accounts.filter((a) => a.username !== username),
        logs: log(s, "Hồ sơ & Phân quyền", patch ? `Đổi quyền tài khoản ${username}: ${(patch.role || "").toUpperCase()}` : `Xóa tài khoản ${username}`),
      }));
    },

    updateMyProfile(patch: Pick<Account, "fullName" | "email" | "phone" | "department" | "position" | "avatarColor" | "avatarInitial">): { account?: Account; error?: string } {
      if (!patch.fullName.trim()) return { error: "Vui lòng nhập tên hiển thị." };
      let result: { account?: Account; error?: string } = {};
      commit((s) => {
        const current = s.accounts.find((account) => account.username === user.username);
        if (!current) {
          result = { error: "Không tìm thấy tài khoản hiện tại." };
          return;
        }
        const updated = { ...current, ...patch, fullName: patch.fullName.trim() };
        result = { account: updated };
        return {
          accounts: s.accounts.map((account) => account.username === user.username ? updated : account),
          logs: log(s, "Hồ sơ cá nhân", `Cập nhật hồ sơ tài khoản ${user.username}`),
        };
      });
      return result;
    },

    changeMyPassword(currentPassword: string, newPassword: string): { error?: string } {
      let result: { error?: string } = {};
      commit((s) => {
        const current = s.accounts.find((account) => account.username === user.username);
        if (!current) {
          result = { error: "Không tìm thấy tài khoản hiện tại." };
          return;
        }
        if (current.password !== currentPassword.trim()) {
          result = { error: "Mật khẩu hiện tại chưa chính xác." };
          return;
        }
        const cleanPassword = newPassword.trim();
        if (cleanPassword.length < 6) {
          result = { error: "Mật khẩu mới cần tối thiểu 6 ký tự." };
          return;
        }
        return {
          accounts: s.accounts.map((account) => account.username === user.username ? { ...account, password: cleanPassword } : account),
          logs: log(s, "Bảo mật", `Đổi mật khẩu tài khoản ${user.username}`),
        };
      });
      return result;
    },

    /** Thêm (from = ""), đổi tên (cập nhật cả tài sản) hoặc xóa (to = "") một mục danh mục. */
    editCatalog(kind: keyof Catalog, from: string, to: string) {
      if (!isAdmin) return;
      const field = ({ categories: "category", departments: "department", locations: "location", suppliers: "supplier" } as const)[kind];
      commit((s) => {
        const list = s.catalog[kind].filter((v) => v !== from);
        if (to && !list.includes(to)) list.push(to);
        const assets = from && to ? s.assets.map((a) => ((kind === "departments" ? deptOf(a) : a[field]) === from ? { ...a, [field]: to } : a)) : s.assets;
        const what = !from ? `Thêm "${to}"` : !to ? `Xóa "${from}"` : `Đổi "${from}" thành "${to}"`;
        return { catalog: { ...s.catalog, [kind]: list }, assets, logs: log(s, "Cập nhật", `Danh mục dùng chung: ${what}`) };
      });
    },

    logExport(detail: string) {
      commit((s) => ({ logs: log(s, "Báo cáo", detail) }));
    },

    clearLogs() {
      if (!isAdmin) return;
      commit((s) => ({ logs: log({ ...s, logs: [] }, "Nhật ký", "Đã làm mới lịch sử nhật ký hệ thống") }));
    },
  };

  return { ...state, user, isAdmin, ...actions };
}

export type Store = ReturnType<typeof makeStore>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ user, children }: { user: Account; children: ReactNode }) {
  const [state, setState] = useState(loadState);

  useEffect(() => {
    const reload = () => setState(loadState());
    window.addEventListener("storage", reload);
    reload();
    return () => window.removeEventListener("storage", reload);
  }, []);

  const store = useMemo(() => {
    // Vai trò lấy theo danh sách tài khoản hiện tại để việc hạ quyền có hiệu lực ngay.
    const live = state.accounts.find((a) => a.username === user.username);
    return makeStore(state, setState, live ? { ...user, ...live, role: live.role === "admin" ? "admin" : "staff" } : user);
  }, [state, user]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("Thiếu StoreProvider");
  return s;
}

/** Tùy chọn gợi ý = danh mục đã khai báo + giá trị đang có trong dữ liệu. */
export function useOptions() {
  const { assets, accounts, catalog } = useStore();
  return useMemo(() => {
    const uniq = (...lists: (string | undefined)[][]) =>
      [...new Set(lists.flat().map((v) => v?.trim()).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "vi"));
    return {
      categories: uniq(catalog.categories, assets.map((a) => a.category)),
      departments: uniq(catalog.departments, assets.map(deptOf), accounts.map((a) => a.department)),
      locations: uniq(["Kho B1"], catalog.locations, assets.map((a) => a.location)),
      suppliers: uniq(catalog.suppliers, assets.map((a) => a.supplier)),
      people: uniq(accounts.map((a) => a.fullName || a.username), assets.filter(hasHolder).map((a) => a.holder)),
    };
  }, [assets, accounts, catalog]);
}
