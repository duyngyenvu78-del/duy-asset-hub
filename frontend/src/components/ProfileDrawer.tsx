import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Eye, EyeOff, LogOut, X } from "lucide-react";
import type { Account, LogEntry } from "../domain/types";
import { useStore } from "../data/store";

type ProfileTab = "info" | "security" | "activity";

const AVATAR_COLORS = ["#2563eb", "#059669", "#7c3aed", "#db2777", "#d97706", "#475569"];

function browserName() {
  const agent = navigator.userAgent;
  if (agent.includes("Firefox")) return "Firefox";
  if (agent.includes("Edg")) return "Microsoft Edge";
  if (agent.includes("Chrome")) return "Chrome";
  if (agent.includes("Safari")) return "Safari";
  return "Trình duyệt hiện tại";
}

function Avatar({ account, size = "large" }: { account: Account; size?: "large" | "small" }) {
  const initial = account.avatarInitial?.trim() || (account.fullName || account.username).slice(0, 1).toLocaleUpperCase("vi");
  return <span className={`profile-avatar profile-avatar-${size}`} style={{ backgroundColor: account.avatarColor || "#2563eb" }}>{initial.slice(0, 2)}</span>;
}

export function ProfileDrawer({
  account,
  logs,
  activeTab,
  dark,
  onThemeToggle,
  onUserUpdated,
  onLogout,
  onClose,
  onNotice,
}: {
  account: Account;
  logs: LogEntry[];
  activeTab: ProfileTab;
  dark: boolean;
  onThemeToggle: () => void;
  onUserUpdated: (account: Account) => void;
  onLogout: () => void;
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
}) {
  const store = useStore();
  const [tab, setTab] = useState<ProfileTab>(activeTab);
  const [fullName, setFullName] = useState(account.fullName || "");
  const [phone, setPhone] = useState(account.phone || "");
  const [email, setEmail] = useState(account.email || "");
  const [department, setDepartment] = useState(account.department || "");
  const [position, setPosition] = useState(account.position || "");
  const [avatarColor, setAvatarColor] = useState(account.avatarColor || AVATAR_COLORS[0]);
  const [avatarInitial, setAvatarInitial] = useState(account.avatarInitial || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const myLogs = useMemo(() => {
    const username = account.username.toLocaleLowerCase();
    const name = account.fullName.toLocaleLowerCase();
    return logs.filter((entry) => {
      const actor = entry.actor.toLocaleLowerCase();
      return actor.includes(username) || actor.includes(name);
    }).slice(0, 20);
  }, [account.fullName, account.username, logs]);

  const saveProfile = (event: FormEvent) => {
    event.preventDefault();
    try {
      const result = store.updateMyProfile({
        fullName,
        phone,
        email,
        department,
        position,
        avatarColor,
        avatarInitial: avatarInitial.trim().slice(0, 2),
      });
      if (result.error || !result.account) {
        onNotice(result.error || "Không thể lưu hồ sơ.", true);
        return;
      }
      onUserUpdated(result.account);
      onNotice("Đã lưu hồ sơ cá nhân.");
    } catch (error) {
      onNotice(`Không thể lưu hồ sơ: ${error instanceof Error ? error.message : "lỗi không xác định"}`, true);
    }
  };

  const changePassword = (event: FormEvent) => {
    event.preventDefault();
    const cleanNewPassword = newPassword.trim();
    if (cleanNewPassword.length < 6) {
      onNotice("Mật khẩu mới cần tối thiểu 6 ký tự.", true);
      return;
    }
    if (cleanNewPassword !== confirmPassword.trim()) {
      onNotice("Mật khẩu xác nhận không khớp.", true);
      return;
    }
    try {
      const result = store.changeMyPassword(currentPassword, cleanNewPassword);
      if (result.error) {
        onNotice(result.error, true);
        return;
      }
      onUserUpdated({ ...account, password: cleanNewPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onNotice("Đã đổi mật khẩu. Dùng mật khẩu mới ở lần đăng nhập tiếp theo.");
    } catch (error) {
      onNotice(`Không thể đổi mật khẩu: ${error instanceof Error ? error.message : "lỗi không xác định"}`, true);
    }
  };

  return (
    <div className="profile-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="profile-drawer" role="dialog" aria-modal="true" aria-labelledby="profile-title">
        <header className="profile-header">
          <div className="profile-header-identity">
            <Avatar account={account} />
            <div><h2 id="profile-title">Hồ sơ cá nhân</h2><p>{account.fullName} · {account.username}</p></div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng hồ sơ"><X size={18} /></button>
        </header>
        <nav className="profile-tabs" aria-label="Các mục hồ sơ">
          <button type="button" className={tab === "info" ? "active" : ""} onClick={() => setTab("info")}>Thông tin chung</button>
          <button type="button" className={tab === "security" ? "active" : ""} onClick={() => setTab("security")}>Bảo mật</button>
          <button type="button" className={tab === "activity" ? "active" : ""} onClick={() => setTab("activity")}>Hoạt động & phiên</button>
        </nav>

        {tab === "info" && <form className="profile-content profile-form" onSubmit={saveProfile}>
          <div className="profile-avatar-preview"><Avatar account={{ ...account, fullName, avatarColor, avatarInitial }} /><div><b>Ảnh đại diện</b><small>Chọn màu và chữ hiển thị trên avatar.</small></div></div>
          <div className="avatar-color-options" aria-label="Màu avatar">{AVATAR_COLORS.map((color) => <button key={color} type="button" aria-label={`Chọn màu ${color}`} aria-pressed={avatarColor === color} className={avatarColor === color ? "selected" : ""} style={{ backgroundColor: color }} onClick={() => setAvatarColor(color)} />)}</div>
          <label className="profile-field">Chữ avatar (tối đa 2 ký tự)<input maxLength={2} value={avatarInitial} onChange={(event) => setAvatarInitial(event.target.value)} placeholder="Tự lấy từ tên" /></label>
          <label className="profile-field">Tên hiển thị<input required value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
          <div className="profile-field-grid">
            <label className="profile-field">Số điện thoại<input value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" /></label>
            <label className="profile-field">Email liên hệ<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label>
          </div>
          <div className="profile-field-grid">
            <label className="profile-field">Phòng ban<input value={department} onChange={(event) => setDepartment(event.target.value)} /></label>
            <label className="profile-field">Chức danh<input value={position} onChange={(event) => setPosition(event.target.value)} /></label>
          </div>
          <div className="profile-readonly"><span>Vai trò</span><b>{account.role.toUpperCase()}</b><small>Vai trò chỉ được thay đổi bởi quản trị viên.</small></div>
          <button className="button button-primary" type="submit">Lưu thay đổi</button>
        </form>}

        {tab === "security" && <form className="profile-content profile-form" onSubmit={changePassword}>
          <p className="profile-intro">Đổi mật khẩu tài khoản hiện tại. Mật khẩu mới phải có ít nhất 6 ký tự.</p>
          <label className="profile-field">Mật khẩu hiện tại<div className="password-input"><input required type={showPasswords ? "text" : "password"} autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /><button type="button" aria-label={showPasswords ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShowPasswords((show) => !show)}>{showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
          <label className="profile-field">Mật khẩu mới<div className="password-input"><input required minLength={6} type={showPasswords ? "text" : "password"} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /><button type="button" aria-label={showPasswords ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShowPasswords((show) => !show)}>{showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
          <label className="profile-field">Xác nhận mật khẩu mới<div className="password-input"><input required minLength={6} type={showPasswords ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /><button type="button" aria-label={showPasswords ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShowPasswords((show) => !show)}>{showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
          <button className="button button-primary" type="submit">Cập nhật mật khẩu</button>
        </form>}

        {tab === "activity" && <div className="profile-content profile-activity">
          <section className="profile-session-card"><b>Phiên làm việc hiện tại</b><div><span>Trạng thái</span><strong>Đang hoạt động · đồng bộ nền Supabase</strong></div><div><span>Giao diện</span><strong>{dark ? "Tối" : "Sáng"}</strong><button type="button" className="button button-secondary button-small" onClick={onThemeToggle}>Đổi giao diện</button></div><div><span>Thiết bị</span><strong>{browserName()} · {navigator.platform || "Thiết bị hiện tại"}</strong></div></section>
          {account.role !== "admin" && <section className="profile-permissions"><b>Quyền hạn của STAFF</b><ul><li>Tra cứu danh mục tài sản và báo cáo.</li><li>Thực hiện các nghiệp vụ được mở trong hệ thống.</li><li>Không thể quản lý tài khoản hoặc tự thay đổi vai trò.</li></ul></section>}
          <div className="profile-activity-heading"><b>Thao tác gần đây của bạn</b><span>{myLogs.length}</span></div>
          {myLogs.length ? <div className="profile-log-list">{myLogs.map((entry) => <article key={entry.id}><b>{entry.action}</b><p>{entry.detail}</p><time>{entry.time}</time></article>)}</div> : <div className="profile-empty">Chưa có nhật ký thao tác gắn với tài khoản này.</div>}
          <button type="button" className="button profile-logout-button" onClick={onLogout}><LogOut size={17} />Đăng xuất khỏi tài khoản</button>
        </div>}
      </section>
    </div>
  );
}
