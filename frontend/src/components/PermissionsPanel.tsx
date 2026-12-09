import React, { useMemo, useState } from "react";

export type UserRole = "Admin" | "Nhân viên" | "Kiểm kê viên";

export type PermKey =
  | "canEditAssets"
  | "canHandover"
  | "canMaintain"
  | "canScanInventory"
  | "canManageUsers";

export interface ManagedUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  active: boolean;
  department: string;
  permissions: Record<PermKey, boolean>;
}

const DEFAULT_PERMS_BY_ROLE: Record<UserRole, Record<PermKey, boolean>> = {
  Admin: {
    canEditAssets: true,
    canHandover: true,
    canMaintain: true,
    canScanInventory: true,
    canManageUsers: true,
  },
  "Nhân viên": {
    canEditAssets: true,
    canHandover: true,
    canMaintain: true,
    canScanInventory: true,
    canManageUsers: false,
  },
  "Kiểm kê viên": {
    canEditAssets: false,
    canHandover: false,
    canMaintain: false,
    canScanInventory: true,
    canManageUsers: false,
  },
};

const PERM_ITEMS: Array<{ key: PermKey; label: string; desc: string }> = [
  { key: "canEditAssets", label: "Quản lý tài sản & khấu hao", desc: "Thêm, sửa, xóa tài sản và xem giá trị khấu hao" },
  { key: "canHandover", label: "Cấp phát & thu hồi", desc: "Bàn giao thiết bị, chuyển người giữ và thu hồi về kho" },
  { key: "canMaintain", label: "Lập lịch bảo trì", desc: "Tạo lịch bảo dưỡng, cập nhật tiến độ và chi phí" },
  { key: "canScanInventory", label: "Quét mã & kiểm kê", desc: "Quét mã vạch/QR và xác nhận kiểm kê thực tế" },
  { key: "canManageUsers", label: "Cấp quyền & tài khoản", desc: "Tạo tài khoản, phân vai trò và khóa/mở quyền truy cập" },
];

export const PermissionsPanel: React.FC = () => {
  const [users, setUsers] = useState<ManagedUser[]>([
    {
      id: "u-admin",
      username: "admin",
      fullName: "Quản trị viên",
      role: "Admin",
      active: true,
      department: "Quản lý hệ thống",
      permissions: { ...DEFAULT_PERMS_BY_ROLE["Admin"] },
    },
    {
      id: "u-staff-01",
      username: "nhanvien01",
      fullName: "Nhân viên tài sản",
      role: "Nhân viên",
      active: true,
      department: "Phòng Kỹ thuật A2",
      permissions: { ...DEFAULT_PERMS_BY_ROLE["Nhân viên"] },
    },
  ]);

  // Danh sách nhiều tài khoản đang được chọn để cấp quyền hàng loạt
  const [selectedIds, setSelectedIds] = useState<string[]>(["u-staff-01"]);
  const [username, setUsername] = useState<string>("");
  const [fullName, setFullName] = useState<string>("");
  const [role, setRole] = useState<UserRole>("Nhân viên");
  const [department, setDepartment] = useState<string>("Kho B1");
  const [search, setSearch] = useState<string>("");
  const [notice, setNotice] = useState<string>("");

  const toggleSelectUser = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = (list: ManagedUser[]) => {
    const ids = list.map((u) => u.id);
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim().toLowerCase().replace(/\s+/g, "_");
    if (!cleanUser) {
      setNotice("Vui lòng nhập tên đăng nhập trước khi cấp tài khoản.");
      return;
    }
    if (users.some((u) => u.username.toLowerCase() === cleanUser)) {
      setNotice(`Tên đăng nhập "${cleanUser}" đã tồn tại.`);
      return;
    }

    const newUser: ManagedUser = {
      id: `u-${Date.now()}`,
      username: cleanUser,
      fullName: fullName.trim() || `Thành viên ${cleanUser}`,
      role,
      active: true,
      department: department.trim() || "Văn phòng chính",
      permissions: { ...DEFAULT_PERMS_BY_ROLE[role] },
    };

    setUsers((prev) => [...prev, newUser]);
    setSelectedIds((prev) => [...prev, newUser.id]);
    setUsername("");
    setFullName("");
    setNotice(`Đã thêm @${newUser.username} [${newUser.role}] và chọn sẵn để phân quyền.`);
  };

  const handleCycleRole = (id: string) => {
    const order: UserRole[] = ["Nhân viên", "Kiểm kê viên", "Admin"];
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== id) return u;
        const nextRole = order[(order.indexOf(u.role) + 1) % order.length];
        return {
          ...u,
          role: nextRole,
          permissions: { ...DEFAULT_PERMS_BY_ROLE[nextRole] },
        };
      })
    );
  };

  const handleToggleLock = (id: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== id) return u;
        if (u.username === "admin") {
          setNotice("Không nên khóa tài khoản quản trị gốc @admin.");
          return u;
        }
        return { ...u, active: !u.active };
      })
    );
  };

  // Bật hoặc tắt một quyền cho TẤT CẢ tài khoản đang được tích chọn
  const setPermForSelected = (key: PermKey, allow: boolean) => {
    if (selectedIds.length === 0) {
      setNotice("Hãy tích chọn ít nhất 1 tài khoản ở danh sách bên trái trước.");
      return;
    }
    setUsers((prev) =>
      prev.map((u) =>
        selectedIds.includes(u.id)
          ? {
              ...u,
              permissions: {
                ...u.permissions,
                [key]: allow,
              },
            }
          : u
      )
    );
    const label = PERM_ITEMS.find((p) => p.key === key)?.label || key;
    setNotice(
      `Đã ${allow ? "CẤP quyền" : "GỠ quyền"} "${label}" cho ${selectedIds.length} tài khoản đã chọn.`
    );
  };

  // Áp dụng nhanh bộ quyền theo vai trò cho tất cả người đang chọn
  const applyRolePresetToSelected = (presetRole: UserRole) => {
    if (selectedIds.length === 0) {
      setNotice("Hãy tích chọn ít nhất 1 tài khoản ở danh sách bên trái trước.");
      return;
    }
    setUsers((prev) =>
      prev.map((u) =>
        selectedIds.includes(u.id)
          ? {
              ...u,
              role: presetRole,
              permissions: { ...DEFAULT_PERMS_BY_ROLE[presetRole] },
            }
          : u
      )
    );
    setNotice(`Đã áp dụng bộ quyền [${presetRole}] cho ${selectedIds.length} tài khoản đã chọn.`);
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q)
    );
  }, [users, search]);

  const selectedUsers = useMemo(
    () => users.filter((u) => selectedIds.includes(u.id)),
    [users, selectedIds]
  );

  const stats = useMemo(() => {
    const total = users.length;
    const activeCount = users.filter((u) => u.active).length;
    const adminCount = users.filter((u) => u.role === "Admin").length;
    return { total, activeCount, adminCount };
  }, [users]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px", width: "100%" }}>
      {/* Header & thống kê */}
      <div
        style={{
          padding: "18px 22px",
          borderRadius: "16px",
          background: "linear-gradient(135deg, rgba(15, 23, 42, 0.9), rgba(17, 24, 39, 0.78))",
          border: "1px solid rgba(96, 165, 250, 0.22)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "1.22rem", fontWeight: 700, color: "#f8fafc" }}>
            Quản lý tài khoản & Cấp quyền hàng loạt
          </h2>
          <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: "0.9rem" }}>
            Tích chọn nhiều người cùng lúc để cấp quyền, đổi bộ quyền vai trò hoặc quản lý từng tài khoản
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          <span style={{ padding: "6px 12px", borderRadius: "999px", background: "rgba(59, 130, 246, 0.14)", color: "#93c5fd", fontSize: "0.86rem", fontWeight: 600 }}>
            Tổng: {stats.total} tài khoản
          </span>
          <span style={{ padding: "6px 12px", borderRadius: "999px", background: "rgba(16, 185, 129, 0.14)", color: "#6ee7b7", fontSize: "0.86rem", fontWeight: 600 }}>
            Đã chọn: {selectedIds.length} người
          </span>
          <span style={{ padding: "6px 12px", borderRadius: "999px", background: "rgba(245, 158, 11, 0.14)", color: "#fcd34d", fontSize: "0.86rem", fontWeight: 600 }}>
            Admin: {stats.adminCount}
          </span>
        </div>
      </div>

      {/* Form cấp tài khoản mới */}
      <form
        onSubmit={handleCreateUser}
        style={{
          padding: "18px 20px",
          borderRadius: "16px",
          background: "rgba(15, 23, 42, 0.78)",
          border: "1px solid rgba(148, 163, 184, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <h3 style={{ margin: 0, fontSize: "1.06rem", color: "#f8fafc" }}>
          Cấp tài khoản người dùng mới
        </h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Tên đăng nhập *</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="VD: kho_b1, duyle..."
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Họ tên</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="VD: Nguyễn Vũ Duy..."
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Vai trò hệ thống</label>
            <select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="Nhân viên">Nhân viên</option>
              <option value="Kiểm kê viên">Kiểm kê viên</option>
              <option value="Admin">Admin</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <label>Phòng ban / Kho phụ trách</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="VD: Kho B1, Phòng Kỹ thuật A2..."
            />
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
          <button
            type="submit"
            style={{
              background: "#2563eb",
              color: "#ffffff",
              border: "none",
              padding: "10px 20px",
              cursor: "pointer",
            }}
          >
            + Cấp tài khoản
          </button>

          {notice && (
            <span style={{ color: "#38bdf8", fontSize: "0.9rem", fontWeight: 500 }}>
              {notice}
            </span>
          )}
        </div>
      </form>

      {/* 2 cột (tự xếp dọc khi 1/2 màn hình): Chọn nhiều người bên trái + Cấp quyền hàng loạt bên phải */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "18px",
        }}
      >
        {/* Danh sách tài khoản có checkbox chọn nhiều người */}
        <div
          style={{
            padding: "18px 20px",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.18)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
            <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#f8fafc" }}>
              Danh sách tài khoản ({filteredUsers.length}) • Đã chọn {selectedIds.length}
            </h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
              <button
                type="button"
                onClick={() => selectAllFiltered(filteredUsers)}
                style={{
                  minHeight: "34px",
                  padding: "5px 11px",
                  fontSize: "0.82rem",
                  background: "rgba(59, 130, 246, 0.16)",
                  color: "#93c5fd",
                  border: "1px solid rgba(59, 130, 246, 0.35)",
                }}
              >
                Chọn / Bỏ chọn tất cả
              </button>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên, vai trò..."
                style={{ width: "165px", minHeight: "36px", padding: "6px 10px" }}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {filteredUsers.map((u) => {
              const isChecked = selectedIds.includes(u.id);
              return (
                <div
                  key={u.id}
                  onClick={() => toggleSelectUser(u.id)}
                  style={{
                    padding: "13px 15px",
                    borderRadius: "12px",
                    background: isChecked ? "rgba(59, 130, 246, 0.14)" : "rgba(30, 41, 59, 0.65)",
                    border: `1px solid ${isChecked ? "rgba(96, 165, 250, 0.5)" : "rgba(148, 163, 184, 0.15)"}`,
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelectUser(u.id)}
                      onClick={(e) => e.stopPropagation()}
                      style={{ width: "17px", height: "17px", cursor: "pointer", accentColor: "#3b82f6" }}
                    />
                    <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                      <div style={{ fontSize: "0.95rem", color: "#f8fafc" }}>
                        <strong>{u.username}</strong> • {u.fullName}{" "}
                        <span style={{ color: u.role === "Admin" ? "#60a5fa" : "#34d399", fontWeight: 700 }}>
                          [{u.role}]
                        </span>
                      </div>
                      <div style={{ fontSize: "0.84rem", color: "#94a3b8" }}>
                        {u.department} •{" "}
                        <span style={{ color: u.active ? "#34d399" : "#f87171", fontWeight: 600 }}>
                          {u.active ? "Đang hoạt động" : "Đã khóa"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleCycleRole(u.id)}
                      style={{
                        minHeight: "32px",
                        padding: "5px 11px",
                        fontSize: "0.83rem",
                        background: "rgba(59, 130, 246, 0.18)",
                        color: "#93c5fd",
                        border: "1px solid rgba(59, 130, 246, 0.35)",
                      }}
                    >
                      Đổi quyền
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleLock(u.id)}
                      style={{
                        minHeight: "32px",
                        padding: "5px 11px",
                        fontSize: "0.83rem",
                        background: u.active ? "rgba(239, 68, 68, 0.18)" : "rgba(16, 185, 129, 0.18)",
                        color: u.active ? "#fca5a5" : "#6ee7b7",
                        border: `1px solid ${u.active ? "rgba(239, 68, 68, 0.35)" : "rgba(16, 185, 129, 0.35)"}`,
                      }}
                    >
                      {u.active ? "Khóa" : "Mở khóa"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cấp quyền hàng loạt cho tất cả người đang được chọn */}
        <div
          style={{
            padding: "18px 20px",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.78)",
            border: "1px solid rgba(148, 163, 184, 0.18)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#f8fafc" }}>
              Cấp quyền hàng loạt ({selectedUsers.length} người đang chọn)
            </h3>
            <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: "0.86rem" }}>
              {selectedUsers.length > 0
                ? `Áp dụng cho: ${selectedUsers.map((u) => `@${u.username}`).join(", ")}`
                : "Tích chọn 1 hoặc nhiều người bên trái để cấp quyền cùng lúc"}
            </p>
          </div>

          {/* Nút gán nhanh bộ quyền vai trò cho toàn bộ người đang chọn */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              type="button"
              onClick={() => applyRolePresetToSelected("Nhân viên")}
              style={{
                minHeight: "33px",
                padding: "5px 11px",
                fontSize: "0.82rem",
                background: "rgba(16, 185, 129, 0.16)",
                color: "#6ee7b7",
                border: "1px solid rgba(16, 185, 129, 0.35)",
              }}
            >
              Gán bộ quyền Nhân viên
            </button>
            <button
              type="button"
              onClick={() => applyRolePresetToSelected("Kiểm kê viên")}
              style={{
                minHeight: "33px",
                padding: "5px 11px",
                fontSize: "0.82rem",
                background: "rgba(56, 189, 248, 0.16)",
                color: "#7dd3fc",
                border: "1px solid rgba(56, 189, 248, 0.35)",
              }}
            >
              Gán bộ quyền Kiểm kê viên
            </button>
            <button
              type="button"
              onClick={() => applyRolePresetToSelected("Admin")}
              style={{
                minHeight: "33px",
                padding: "5px 11px",
                fontSize: "0.82rem",
                background: "rgba(245, 158, 11, 0.16)",
                color: "#fcd34d",
                border: "1px solid rgba(245, 158, 11, 0.35)",
              }}
            >
              Gán bộ quyền Admin
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "9px" }}>
            {PERM_ITEMS.map((p) => {
              const allowedCount = selectedUsers.filter((u) => u.permissions[p.key]).length;
              const allAllowed = selectedUsers.length > 0 && allowedCount === selectedUsers.length;
              return (
                <div
                  key={p.key}
                  style={{
                    padding: "10px 13px",
                    borderRadius: "10px",
                    background: "rgba(30, 41, 59, 0.62)",
                    border: "1px solid rgba(148, 163, 184, 0.14)",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <div style={{ flex: "1 1 200px" }}>
                    <div style={{ color: "#f8fafc", fontWeight: 600, fontSize: "0.92rem" }}>
                      {p.label}{" "}
                      <span style={{ color: "#94a3b8", fontWeight: 400, fontSize: "0.82rem" }}>
                        ({allowedCount}/{selectedUsers.length} có quyền)
                      </span>
                    </div>
                    <div style={{ color: "#94a3b8", fontSize: "0.82rem" }}>{p.desc}</div>
                  </div>

                  <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => setPermForSelected(p.key, true)}
                      style={{
                        minHeight: "32px",
                        padding: "5px 11px",
                        fontSize: "0.8rem",
                        borderRadius: "999px",
                        background: allAllowed ? "rgba(16, 185, 129, 0.28)" : "rgba(16, 185, 129, 0.14)",
                        color: "#34d399",
                        border: "1px solid rgba(16, 185, 129, 0.4)",
                      }}
                    >
                      Cấp quyền
                    </button>
                    <button
                      type="button"
                      onClick={() => setPermForSelected(p.key, false)}
                      style={{
                        minHeight: "32px",
                        padding: "5px 11px",
                        fontSize: "0.8rem",
                        borderRadius: "999px",
                        background: "rgba(148, 163, 184, 0.14)",
                        color: "#cbd5e1",
                        border: "1px solid rgba(148, 163, 184, 0.28)",
                      }}
                    >
                      Gỡ quyền
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
