import { useEffect, useState, type FormEvent } from "react";
import { Calculator, Cloud, Eye, EyeOff, History, Moon, Package, QrCode, ShieldCheck, Sun } from "lucide-react";
import { getInitialCloudSyncStatus } from "../lib/supabaseSync";

export interface SavedAccount {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: "admin" | "staff";
  department?: string;
  position?: string;
  avatarColor?: string;
  avatarInitial?: string;
}

interface AuthScreenProps {
  onAuthenticated: (account: SavedAccount) => void;
}

const AUTH_KEYS = ["duy_asset_hub_current_user_v1", "currentUser", "authUser", "user", "sessionUser", "duy_asset_hub_user"];
const ACCOUNTS_KEY = "duy_asset_hub_accounts_v1";
const REMEMBERED_LOGIN_KEY = "duy_asset_hub_remembered_login_v1";

const DEFAULT_ACCOUNTS: SavedAccount[] = [
  {
    username: "admin",
    password: "123",
    fullName: "Quản trị viên",
    email: "admin@duyassethub.vn",
    phone: "0901234567",
    role: "admin",
    department: "Văn phòng chính",
  },
  {
    username: "nhanvien01",
    password: "123",
    fullName: "Nguyễn Vũ Duy",
    email: "duynv@duyassethub.vn",
    phone: "0912345678",
    role: "staff",
    department: "Phòng Kỹ thuật A2",
  },
];

interface RememberedCredential {
  identifier: string;
  password: string;
  username: string;
  fullName: string;
}

function loadAccounts(): SavedAccount[] {
  if (typeof window === "undefined") return DEFAULT_ACCOUNTS;
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return DEFAULT_ACCOUNTS;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as SavedAccount[];
  } catch {
    return DEFAULT_ACCOUNTS;
  }
  return DEFAULT_ACCOUNTS;
}

function loadRememberedList(): RememberedCredential[] {
  try {
    const raw = window.localStorage.getItem(REMEMBERED_LOGIN_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as RememberedCredential[] : [];
  } catch {
    return [];
  }
}

function saveRememberedCredential(
  identifierInput: string,
  account: SavedAccount,
  remember: boolean,
): RememberedCredential[] {
  const allPrev = loadRememberedList();
  const prevMatch = allPrev.find((item) => item.username.toLowerCase() === account.username.toLowerCase());
  const current = allPrev.filter((item) => item.username.toLowerCase() !== account.username.toLowerCase());
  const next = remember
    ? [{
        identifier: identifierInput.trim() || account.username,
        password: account.password || prevMatch?.password || "",
        username: account.username,
        fullName: account.fullName || account.username,
      }, ...current].slice(0, 5)
    : current;

  try {
    window.localStorage.setItem(REMEMBERED_LOGIN_KEY, JSON.stringify(next));
  } catch {
    return next;
  }
  return next;
}

function persistCurrentUser(account: SavedAccount): void {
  const serialized = JSON.stringify(account);
  for (const key of AUTH_KEYS) {
    try {
      window.localStorage.setItem(key, serialized);
    } catch {
      // The session remains active in memory even if browser storage is unavailable.
    }
  }
  try {
    window.dispatchEvent(new StorageEvent("storage", { key: AUTH_KEYS[0], newValue: serialized }));
  } catch {
    // StorageEvent construction is not supported in every browser.
  }
  window.dispatchEvent(new CustomEvent("duy-asset-hub-auth-changed", { detail: account }));
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [accounts, setAccounts] = useState<SavedAccount[]>(() => loadAccounts());
  const [rememberedList, setRememberedList] = useState<RememberedCredential[]>(() => loadRememberedList());
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [syncingAccounts, setSyncingAccounts] = useState(() => getInitialCloudSyncStatus() === "loading");
  const [showPassword, setShowPassword] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("duy-asset-hub-theme-v1") === "dark");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("duy-asset-hub-theme-v1", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    const refreshAccounts = () => {
      setAccounts(loadAccounts());
      setSyncingAccounts(false);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === ACCOUNTS_KEY) setAccounts(loadAccounts());
    };
    window.addEventListener("duy-initial-cloud-sync-ready", refreshAccounts);
    window.addEventListener("storage", onStorage);
    if (getInitialCloudSyncStatus() === "ready") refreshAccounts();
    return () => {
      window.removeEventListener("duy-initial-cloud-sync-ready", refreshAccounts);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const enterWorkspaceImmediately = (account: SavedAccount) => {
    setSubmitting(true);
    const cleanAccount: SavedAccount & { id: string; name: string } = {
      ...account,
      id: account.username,
      username: account.username,
      password: account.password,
      fullName: account.fullName || account.username,
      name: account.fullName || account.username,
      email: account.email,
      phone: account.phone,
      role: account.role === "admin" ? "admin" : "staff",
      department: account.department || (account.role === "admin" ? "Quản trị hệ thống" : "Nhân sự"),
    };

    persistCurrentUser(cleanAccount);
    try {
      const serialized = JSON.stringify(cleanAccount);
      for (const key of AUTH_KEYS) window.localStorage.setItem(key, serialized);
      (window as unknown as Record<string, unknown>).__DUY_ASSET_HUB_USER__ = cleanAccount;
      window.dispatchEvent(new CustomEvent("duy-asset-hub-auth-change", { detail: cleanAccount }));
      window.dispatchEvent(new StorageEvent("storage", { key: AUTH_KEYS[0], newValue: serialized }));
    } catch {
      // Keep the existing in-memory authentication callback when storage is unavailable.
    }

    onAuthenticated(cleanAccount);
    window.location.replace(window.location.href);
  };

  const handleLogin = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (syncingAccounts || submitting) return;
    const id = username.trim().toLowerCase();
    const pw = password.trim();
    if (!id || !pw) {
      setError("Vui lòng nhập tên đăng nhập hoặc email và mật khẩu.");
      return;
    }

    const matched = accounts.find(
      (account) =>
        account.username.toLowerCase() === id ||
        (account.email && account.email.toLowerCase() === id) ||
        (account.phone && account.phone.replace(/\s+/g, "") === id.replace(/\s+/g, "")),
    );

    if (!matched) {
      setError("Không tìm thấy tài khoản. Vui lòng kiểm tra lại thông tin đăng nhập.");
      return;
    }
    if (matched.password && matched.password !== pw) {
      setError("Mật khẩu chưa chính xác. Vui lòng kiểm tra lại.");
      return;
    }

    setRememberedList(saveRememberedCredential(username, { ...matched, password: pw || matched.password || "" }, rememberMe));
    enterWorkspaceImmediately(matched);
  };

  return (
    <main className="login-screen">
      <section className="login-brand-panel">
        <div className="login-brand-row">
          <img src="/duy-logo.svg" alt="" className="login-brand-logo" />
          <div className="login-brand-copy">
            <strong>Duy Asset Hub</strong>
            <span>Enterprise Ops</span>
          </div>
        </div>
        <div className="login-intro">
          <h1>Quản lý tài sản tập trung cho doanh nghiệp</h1>
          <p>Theo dõi tài sản, kiểm kê và phân quyền trên một nền tảng thống nhất.</p>
          <ul className="login-feature-list">
            <li><QrCode size={18} /><span>Quản lý vòng đời và tem mã QR</span></li>
            <li><Calculator size={18} /><span>Tự động tính khấu hao và kiểm kê</span></li>
            <li><ShieldCheck size={18} /><span>Phân quyền vai trò quản trị và nhân viên</span></li>
            <li><History size={18} /><span>Nhật ký thao tác và đồng bộ đám mây</span></li>
          </ul>
        </div>
        <div className="login-brand-footer">© 2026 Duy Asset Hub · Cổng truy cập nội bộ</div>
      </section>

      <section className="login-main">
        <button
          className="login-theme-toggle"
          type="button"
          aria-label={dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
          aria-pressed={dark}
          onClick={() => setDark((value) => !value)}
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
          <span>{dark ? "Sáng" : "Tối"}</span>
        </button>
        <div className="login-card">
          {!forgotOpen ? (
            <>
              <div className="login-card-heading">
                <span className="login-card-icon"><Package size={19} /></span>
                <div>
                  <h2>Đăng nhập hệ thống</h2>
                  <p>Sử dụng tài khoản nội bộ được cấp để tiếp tục.</p>
                </div>
              </div>

              {syncingAccounts && <div className="login-sync-status" role="status"><Cloud size={15} />Đang đồng bộ tài khoản...</div>}
              {error && <div className="login-message login-error" role="alert">{error}</div>}

              <form className="login-form" onSubmit={handleLogin}>
                <div className="login-field">
                  <label htmlFor="login-username">Tên đăng nhập / Email / Số điện thoại</label>
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    placeholder="Nhập tên đăng nhập hoặc email"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    disabled={syncingAccounts || submitting}
                  />
                </div>
                <div className="login-field">
                  <label htmlFor="login-password">Mật khẩu</label>
                  <div className="login-password-field">
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={syncingAccounts || submitting}
                    />
                    <button
                      className="login-password-toggle"
                      type="button"
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      <span>{showPassword ? "Ẩn" : "Hiện"}</span>
                    </button>
                  </div>
                </div>
                <div className="login-form-options">
                  <label className="login-remember">
                    <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
                    <span>Ghi nhớ đăng nhập</span>
                  </label>
                  <button className="login-forgot-button" type="button" onClick={() => { setError(""); setForgotOpen(true); }}>
                    Quên mật khẩu?
                  </button>
                </div>
                <button className="login-submit" type="submit" disabled={syncingAccounts || submitting}>
                  {syncingAccounts ? "Đang đồng bộ..." : submitting ? "Đang đăng nhập..." : "Đăng nhập"}
                </button>
              </form>

              {rememberedList.length > 0 && (
                <details className="login-remembered">
                  <summary>Tài khoản đã ghi nhớ</summary>
                  <div className="login-remembered-list">
                    {rememberedList.slice(0, 3).map((item) => (
                      <button
                        key={item.username}
                        type="button"
                        onClick={() => {
                          setError("");
                          setUsername(item.identifier || item.username);
                          setPassword(item.password || "");
                        }}
                      >
                        {item.fullName} · {item.identifier}
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </>
          ) : (
            <div className="login-forgot-note">
              <h2>Quên mật khẩu?</h2>
              <p>Vui lòng liên hệ Quản trị viên hệ thống để được cấp lại mật khẩu.</p>
              <button className="login-submit" type="button" onClick={() => setForgotOpen(false)}>
                Quay lại đăng nhập
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default AuthScreen;
