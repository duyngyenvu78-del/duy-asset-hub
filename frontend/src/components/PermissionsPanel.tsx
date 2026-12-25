import React, { useEffect, useMemo, useState } from "react";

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
  password: string;
  fullName: string;
  employeeCode?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  position?: string;
  avatarColor?: string;
  avatarInitial?: string;
  address?: string;
  role: UserRole;
  active: boolean;
  department: string;
  permissions: Record<PermKey, boolean>;
}

const ACCOUNTS_KEY = "duy_asset_hub_accounts_v1";
const CURRENT_USER_KEYS = [
  "duy_asset_hub_current_user_v1",
  "currentUser",
  "authUser",
  "user",
  "sessionUser",
  "duy_asset_hub_user",
];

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

function normalizeRole(rawRole: any): UserRole {
  const r = String(rawRole || "").trim().toLowerCase();
  if (r === "admin" || r === "quản trị viên") return "Admin";
  if (r === "kiểm kê viên" || r === "auditor" || r === "inventory") return "Kiểm kê viên";
  return "Nhân viên";
}

function toStorageRole(role: UserRole): "admin" | "staff" {
  return role === "Admin" ? "admin" : "staff";
}

function getCurrentSessionUser(): any {
  for (const k of CURRENT_USER_KEYS) {
    try {
      const raw = window.localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.username) return parsed;
      }
    } catch {}
  }
  return null;
}

function loadSyncedUsers(): ManagedUser[] {
  const fallback: ManagedUser[] = [
    {
      id: "u-admin",
      username: "admin",
      password: "123",
      fullName: "Quản trị viên",
      employeeCode: "NV-001",
      email: "admin@duyassethub.vn",
      phone: "0901234567",
      position: "Quản trị hệ thống",
      role: "Admin",
      active: true,
      department: "Văn phòng chính",
      permissions: { ...DEFAULT_PERMS_BY_ROLE.Admin },
    },
  ];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
    return parsed.map((item: any, idx: number) => {
      const uiRole = item.uiRole ? normalizeRole(item.uiRole) : normalizeRole(item.role);
      return {
        id: item.id || `u-${item.username || idx}`,
        username: String(item.username || `user${idx}`),
        password: String(item.password || "123"),
        fullName: String(item.fullName || item.name || item.username || "Nhân viên"),
        employeeCode: item.employeeCode || "",
        email: item.email || "",
        phone: item.phone || "",
        dateOfBirth: item.dateOfBirth || "",
        position: item.position || "",
        avatarColor: item.avatarColor || "",
        avatarInitial: item.avatarInitial || "",
        address: item.address || "",
        role: uiRole,
        active: item.active !== false,
        department: item.department || "Văn phòng chính",
        permissions: {
          ...DEFAULT_PERMS_BY_ROLE[uiRole],
          ...(item.permissions || {}),
          canManageUsers: uiRole === "Admin" ? Boolean(item.permissions?.canManageUsers ?? true) : false,
        },
      };
    });
  } catch {
    return fallback;
  }
}

function saveSyncedUsers(users: ManagedUser[]) {
  try {
    const serialized = users.map((u) => ({
      id: u.id,
      username: u.username,
      password: u.password,
      fullName: u.fullName,
      name: u.fullName,
      employeeCode: u.employeeCode || "",
      email: u.email || "",
      phone: u.phone || "",
      dateOfBirth: u.dateOfBirth || "",
      position: u.position || "",
      avatarColor: u.avatarColor || "",
      avatarInitial: u.avatarInitial || "",
      address: u.address || "",
      role: toStorageRole(u.role),
      uiRole: u.role,
      active: u.active,
      department: u.department,
      permissions: u.role === "Admin" ? u.permissions : { ...u.permissions, canManageUsers: false },
    }));
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(serialized));
    window.dispatchEvent(new StorageEvent("storage", { key: ACCOUNTS_KEY, newValue: JSON.stringify(serialized) }));
  } catch {}
}

export const PermissionsPanel: React.FC = () => {
  const [users, setUsers] = useState<ManagedUser[]>(() => loadSyncedUsers());
  const [sessionUser, setSessionUser] = useState<any>(() => getCurrentSessionUser());
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const init = loadSyncedUsers();
    return init.length > 0 ? [init[0].id] : [];
  });

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [initialPassword, setInitialPassword] = useState("123");
  const [department, setDepartment] = useState("Phòng Kỹ thuật A2");
  const [role, setRole] = useState<UserRole>("Nhân viên");
  const [notice, setNotice] = useState("");

  const isAdmin = useMemo(() => {
    if (!sessionUser) return false;
    const found = users.find((u) => u.username === sessionUser.username);
    if (found) return found.role === "Admin";
    return normalizeRole(sessionUser.role) === "Admin";
  }, [sessionUser, users]);

  const currentAccount = useMemo(() => {
    if (!sessionUser) return users[0] || null;
    return users.find((u) => u.username === sessionUser.username) || null;
  }, [sessionUser, users]);

  const [profileFullName, setProfileFullName] = useState("");
  const [profileEmployeeCode, setProfileEmployeeCode] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileDob, setProfileDob] = useState("");
  const [profilePosition, setProfilePosition] = useState("");
  const [profileAddress, setProfileAddress] = useState("");
  const [profileNewPassword, setProfileNewPassword] = useState("");
  const [profileNotice, setProfileNotice] = useState("");

  useEffect(() => {
    if (currentAccount) {
      setProfileFullName(currentAccount.fullName || "");
      setProfileEmployeeCode(currentAccount.employeeCode || "");
      setProfileEmail(currentAccount.email || "");
      setProfilePhone(currentAccount.phone || "");
      setProfileDob(currentAccount.dateOfBirth || "");
      setProfilePosition(currentAccount.position || "");
      setProfileAddress(currentAccount.address || "");
    }
  }, [currentAccount?.username]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === ACCOUNTS_KEY) {
        setUsers(loadSyncedUsers());
      }
      setSessionUser(getCurrentSessionUser());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const updateAndPersistUsers = (updater: (prev: ManagedUser[]) => ManagedUser[]) => {
    setUsers((prev) => {
      const next = updater(prev);
      saveSyncedUsers(next);
      return next;
    });
  };

  const handleSaveMyProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAccount) return;
    if (!profileFullName.trim()) {
      setProfileNotice("Vui lòng nhập Họ và tên của bạn.");
      return;
    }
    updateAndPersistUsers((prev) =>
      prev.map((u) => {
        if (u.username !== currentAccount.username) return u;
        return {
          ...u,
          fullName: profileFullName.trim(),
          employeeCode: profileEmployeeCode.trim(),
          email: profileEmail.trim(),
          phone: profilePhone.trim(),
          dateOfBirth: profileDob.trim(),
          position: profilePosition.trim(),
          address: profileAddress.trim(),
          password: profileNewPassword.trim() ? profileNewPassword.trim() : u.password,
        };
      })
    );
    for (const k of CURRENT_USER_KEYS) {
      try {
        const raw = window.localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.username === currentAccount.username) {
            parsed.fullName = profileFullName.trim();
            parsed.name = profileFullName.trim();
            parsed.email = profileEmail.trim();
            parsed.phone = profilePhone.trim();
            window.localStorage.setItem(k, JSON.stringify(parsed));
          }
        }
      } catch {}
    }
    setProfileNewPassword("");
    setProfileNotice("Đã lưu thông tin cá nhân và đồng bộ lên hệ thống!");
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setNotice("Từ chối truy cập: Chỉ tài khoản Admin mới có quyền tạo tài khoản.");
      return;
    }
    const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (!cleanUser || !fullName.trim()) {
      setNotice("Vui lòng nhập đầy đủ Họ tên và Tên đăng nhập.");
      return;
    }
    if (users.some((u) => u.username.toLowerCase() === cleanUser)) {
      setNotice(`Tên đăng nhập @${cleanUser} đã tồn tại trên hệ thống.`);
      return;
    }
    const newUser: ManagedUser = {
      id: `u-${Date.now()}`,
      username: cleanUser,
      password: initialPassword.trim() || "123",
      fullName: fullName.trim(),
      role,
      active: true,
      department: department.trim() || "Văn phòng chính",
      permissions: { ...DEFAULT_PERMS_BY_ROLE[role] },
    };
    updateAndPersistUsers((prev) => [...prev, newUser]);
    setSelectedIds([newUser.id]);
    setUsername("");
    setFullName("");
    setInitialPassword("123");
    setNotice(`Admin đã tạo tài khoản @${newUser.username} (Mật khẩu: ${newUser.password}) với vai trò [${newUser.role}].`);
  };

  const handleCycleRole = (id: string) => {
    if (!isAdmin) {
      setNotice("Chỉ Admin mới có quyền thay đổi vai trò.");
      return;
    }
    const order: UserRole[] = ["Nhân viên", "Kiểm kê viên", "Admin"];
    updateAndPersistUsers((prev) =>
      prev.map((u) => {
        if (u.id !== id) return u;
        if (u.username === "admin") {
          setNotice("Không thể hạ vai trò của tài khoản quản trị gốc @admin.");
          return u;
        }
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
    if (!isAdmin) {
      setNotice("Chỉ Admin mới có quyền khóa/mở khóa tài khoản.");
      return;
    }
    updateAndPersistUsers((prev) =>
      prev.map((u) => {
        if (u.id !== id) return u;
        if (u.username === "admin") {
          setNotice("Không thể khóa tài khoản quản trị gốc @admin.");
          return u;
        }
        return { ...u, active: !u.active };
      })
    );
  };

  const handleDeleteUser = (id: string) => {
    if (!isAdmin) return;
    const target = users.find((u) => u.id === id);
    if (!target || target.username === "admin") {
      setNotice("Không thể xóa tài khoản quản trị gốc @admin.");
      return;
    }
    updateAndPersistUsers((prev) => prev.filter((u) => u.id !== id));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    setNotice(`Đã xóa tài khoản @${target.username}.`);
  };

  const setPermForSelected = (key: PermKey, allow: boolean) => {
    if (!isAdmin) {
      setNotice("Chỉ Admin mới có quyền thay đổi phân quyền.");
      return;
    }
    if (selectedIds.length === 0) {
      setNotice("Hãy tích chọn ít nhất 1 tài khoản ở danh sách trước.");
      return;
    }
    updateAndPersistUsers((prev) =>
      prev.map((u) => {
        if (!selectedIds.includes(u.id)) return u;
        if (u.username === "admin" && key === "canManageUsers" && !allow) return u;
        if (u.role !== "Admin" && key === "canManageUsers" && allow) return u;
        return {
          ...u,
          permissions: { ...u.permissions, [key]: allow },
        };
      })
    );
  };

  const selectedUsers = users.filter((u) => selectedIds.includes(u.id));

  const cardStyle: React.CSSProperties = {
    background: "rgba(15, 23, 42, 0.72)",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    borderRadius: "16px",
    padding: "20px",
    backdropFilter: "blur(14px)",
    color: "#f8fafc",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 14px",
    borderRadius: "10px",
    background: "rgba(9, 15, 29, 0.88)",
    border: "1px solid rgba(71, 85, 105, 0.65)",
    color: "#f8fafc",
    fontSize: "0.92rem",
    boxSizing: "border-box",
  };

  const disabledInputStyle: React.CSSProperties = {
    ...inputStyle,
    opacity: 0.65,
    cursor: "not-allowed",
    background: "rgba(15, 23, 42, 0.55)",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
          <div>
            <h3 style={{ margin: 0, fontSize: "1.08rem", color: "#38bdf8" }}>
              Hồ sơ thông tin cá nhân của tôi
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "#94a3b8" }}>
              Nhân viên tự điền và cập nhật thông tin cá nhân. Tên đăng nhập, Phòng ban và Vai trò do Admin cấp cố định.
            </p>
          </div>
          {currentAccount && (
            <span style={{
              padding: "5px 12px",
              borderRadius: "999px",
              fontSize: "0.8rem",
              fontWeight: 600,
              background: isAdmin ? "rgba(56, 189, 248, 0.16)" : "rgba(16, 185, 129, 0.16)",
              color: isAdmin ? "#38bdf8" : "#34d399",
              border: "1px solid rgba(148, 163, 184, 0.25)",
            }}>
              @{currentAccount.username} • {currentAccount.role}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveMyProfile} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#94a3b8", marginBottom: "5px" }}>Tên đăng nhập (Admin cấp)</label>
            <input style={disabledInputStyle} value={currentAccount?.username || ""} disabled />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#94a3b8", marginBottom: "5px" }}>Vai trò hệ thống (Admin cấp)</label>
            <input style={disabledInputStyle} value={currentAccount?.role || ""} disabled />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#94a3b8", marginBottom: "5px" }}>Phòng ban (Admin cấp)</label>
            <input style={disabledInputStyle} value={currentAccount?.department || ""} disabled />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Họ và tên *</label>
            <input style={inputStyle} value={profileFullName} onChange={(e) => setProfileFullName(e.target.value)} placeholder="Nhập họ và tên đầy đủ" />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Mã nhân viên</label>
            <input style={inputStyle} value={profileEmployeeCode} onChange={(e) => setProfileEmployeeCode(e.target.value)} placeholder="VD: NV-2026-08" />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Chức vụ</label>
            <input style={inputStyle} value={profilePosition} onChange={(e) => setProfilePosition(e.target.value)} placeholder="VD: Chuyên viên IT / Kế toán" />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Email liên hệ</label>
            <input type="email" style={inputStyle} value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} placeholder="ten@congty.vn" />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Số điện thoại</label>
            <input style={inputStyle} value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} placeholder="09xx xxx xxx" />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Ngày sinh</label>
            <input type="date" style={inputStyle} value={profileDob} onChange={(e) => setProfileDob(e.target.value)} />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Địa chỉ liên hệ</label>
            <input style={inputStyle} value={profileAddress} onChange={(e) => setProfileAddress(e.target.value)} placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố" />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Đổi mật khẩu mới (để trống nếu giữ nguyên)</label>
            <input type="password" style={inputStyle} value={profileNewPassword} onChange={(e) => setProfileNewPassword(e.target.value)} placeholder="Nhập mật khẩu mới..." />
          </div>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button
              type="submit"
              style={{
                width: "100%",
                padding: "10px 16px",
                borderRadius: "10px",
                border: "none",
                background: "linear-gradient(135deg, #0ea5e9, #2563eb)",
                color: "#fff",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Lưu thông tin cá nhân
            </button>
          </div>
        </form>
        {profileNotice && (
          <div style={{ marginTop: "10px", fontSize: "0.86rem", color: "#34d399" }}>{profileNotice}</div>
        )}
      </div>

      {!isAdmin ? (
        <div style={{ ...cardStyle, borderColor: "rgba(245, 158, 11, 0.35)" }}>
          <h4 style={{ margin: 0, color: "#fbbf24", fontSize: "0.98rem" }}>
            Khu vực quản trị phân quyền (Chỉ dành cho Admin)
          </h4>
          <p style={{ margin: "6px 0 0", fontSize: "0.85rem", color: "#cbd5e1" }}>
            Bạn đang đăng nhập với quyền <strong>{currentAccount?.role || "Nhân viên"}</strong>. Chỉ Quản trị viên (Admin) mới được phép tạo tài khoản nhân viên, thay đổi vai trò hoặc chỉnh sửa quyền hạn hệ thống.
          </p>
        </div>
      ) : (
        <>
          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 4px", fontSize: "1.08rem" }}>Tạo tài khoản cho nhân viên (Chỉ Admin)</h3>
            <p style={{ margin: "0 0 14px", fontSize: "0.84rem", color: "#94a3b8" }}>
              Cấp tài khoản đăng nhập và ấn định vai trò cho nhân viên mới. Sau khi đăng nhập, nhân viên sẽ tự bổ sung thông tin cá nhân.
            </p>
            <form onSubmit={handleCreateUser} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Họ và tên nhân viên *</label>
                <input style={inputStyle} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="VD: Lê Minh Khoa" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Tên đăng nhập *</label>
                <input style={inputStyle} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="VD: khoale02" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Mật khẩu ban đầu *</label>
                <input style={inputStyle} value={initialPassword} onChange={(e) => setInitialPassword(e.target.value)} placeholder="VD: 123" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Phòng ban</label>
                <input style={inputStyle} value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Phòng Kỹ thuật A2" />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "5px" }}>Vai trò được cấp</label>
                <select style={inputStyle} value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                  <option value="Nhân viên">Nhân viên</option>
                  <option value="Kiểm kê viên">Kiểm kê viên</option>
                  <option value="Admin">Admin (Quản trị viên)</option>
                </select>
              </div>
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <button
                  type="submit"
                  style={{
                    width: "100%",
                    padding: "10px 16px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#2563eb",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  + Cấp tài khoản nhân viên
                </button>
              </div>
            </form>
            {notice && (
              <div style={{ marginTop: "10px", fontSize: "0.86rem", color: "#38bdf8" }}>{notice}</div>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "18px" }}>
            <div style={cardStyle}>
              <h4 style={{ margin: "0 0 12px", fontSize: "1rem" }}>Danh sách tài khoản & thông tin nhân viên ({users.length})</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {users.map((u) => {
                  const checked = selectedIds.includes(u.id);
                  return (
                    <div
                      key={u.id}
                      style={{
                        padding: "12px",
                        borderRadius: "12px",
                        background: checked ? "rgba(37, 99, 235, 0.16)" : "rgba(9, 15, 29, 0.7)",
                        border: checked ? "1px solid rgba(59, 130, 246, 0.55)" : "1px solid rgba(71, 85, 105, 0.4)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                              )
                            }
                          />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: "0.94rem" }}>
                              {u.fullName} <span style={{ color: "#94a3b8", fontWeight: 400 }}>(@{u.username})</span>
                            </div>
                            <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
                              {u.department} {u.employeeCode ? `• Mã NV: ${u.employeeCode}` : ""} {u.phone ? `• SĐT: ${u.phone}` : ""} {u.email ? `• ${u.email}` : ""}
                            </div>
                            {(u.position || u.dateOfBirth || u.address) && (
                              <div style={{ fontSize: "0.76rem", color: "#64748b", marginTop: "2px" }}>
                                {[u.position, u.dateOfBirth ? `NS: ${u.dateOfBirth}` : "", u.address].filter(Boolean).join(" • ")}
                              </div>
                            )}
                          </div>
                        </label>

                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            onClick={() => handleCycleRole(u.id)}
                            title="Bấm để đổi vai trò"
                            style={{
                              padding: "4px 10px",
                              borderRadius: "999px",
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              background: u.role === "Admin" ? "rgba(56, 189, 248, 0.2)" : "rgba(16, 185, 129, 0.16)",
                              color: u.role === "Admin" ? "#38bdf8" : "#34d399",
                              border: "1px solid rgba(148, 163, 184, 0.3)",
                            }}
                          >
                            Vai trò: {u.role} ↻
                          </button>
                          {u.username !== "admin" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleLock(u.id)}
                                style={{
                                  padding: "4px 10px",
                                  borderRadius: "999px",
                                  fontSize: "0.78rem",
                                  cursor: "pointer",
                                  background: u.active ? "rgba(245, 158, 11, 0.16)" : "rgba(239, 68, 68, 0.2)",
                                  color: u.active ? "#fbbf24" : "#f87171",
                                  border: "1px solid rgba(148, 163, 184, 0.25)",
                                }}
                              >
                                {u.active ? "Đang mở" : "Đã khóa"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u.id)}
                                style={{
                                  padding: "4px 9px",
                                  borderRadius: "999px",
                                  fontSize: "0.78rem",
                                  cursor: "pointer",
                                  background: "rgba(239, 68, 68, 0.16)",
                                  color: "#fca5a5",
                                  border: "1px solid rgba(239, 68, 68, 0.35)",
                                }}
                              >
                                Xóa
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={cardStyle}>
              <h4 style={{ margin: "0 0 6px", fontSize: "1rem" }}>Điều chỉnh quyền chi tiết ({selectedUsers.length} tài khoản đang chọn)</h4>
              <p style={{ margin: "0 0 12px", fontSize: "0.82rem", color: "#94a3b8" }}>
                Tích chọn tài khoản ở cột bên trái để cấp hoặc gỡ từng quyền chức năng.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "9px" }}>
                {PERM_ITEMS.map((p) => {
                  const allowedCount = selectedUsers.filter((u) => u.permissions[p.key]).length;
                  const allAllowed = selectedUsers.length > 0 && allowedCount === selectedUsers.length;
                  return (
                    <div
                      key={p.key}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        padding: "10px 12px",
                        borderRadius: "12px",
                        background: "rgba(9, 15, 29, 0.72)",
                        border: "1px solid rgba(71, 85, 105, 0.45)",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>
                          {p.label}{" "}
                          <span style={{ color: "#94a3b8", fontWeight: 400, fontSize: "0.8rem" }}>
                            ({allowedCount}/{selectedUsers.length})
                          </span>
                        </div>
                        <div style={{ color: "#94a3b8", fontSize: "0.78rem" }}>{p.desc}</div>
                      </div>
                      <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => setPermForSelected(p.key, true)}
                          style={{
                            minHeight: "30px",
                            padding: "4px 10px",
                            fontSize: "0.78rem",
                            borderRadius: "999px",
                            cursor: "pointer",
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
                            minHeight: "30px",
                            padding: "4px 10px",
                            fontSize: "0.78rem",
                            borderRadius: "999px",
                            cursor: "pointer",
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
        </>
      )}
    </div>
  );
};
