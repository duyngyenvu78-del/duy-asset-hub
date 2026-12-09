import { useState, type FormEvent } from "react";
import Starfield3DBackground from "../components/Starfield3DBackground";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { registerUser } from "../api/client";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);

    const cleanUsername = username.trim();
    const cleanEmail = email.trim();

    try {
      if (isRegister) {
        await registerUser({
          username: cleanUsername,
          ...(cleanEmail ? { email: cleanEmail } : {}),
          password,
        });
        setNotice("Tạo tài khoản thành công! Đang đăng nhập...");
        await login(cleanUsername, password);
        navigate("/", { replace: true });
      } else {
        await login(cleanUsername, password);
        navigate("/", { replace: true });
      }
    } catch (err: unknown) {
      if (isRegister) {
        const apiDetail =
          (err as { response?: { data?: { detail?: string } } })?.response?.data
            ?.detail;
        setError(apiDetail || "Không thể tạo tài khoản. Vui lòng thử tên khác.");
      } else {
        setError("Tên đăng nhập hoặc mật khẩu chưa đúng.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="duy-auth-scene">
      <Starfield3DBackground />
      <div className="duy-auth-box">
        <div className="duy-auth-top">
          <img src="/duy-logo.svg" alt="Duy Asset Hub" className="duy-auth-logo" />
          <div className="duy-auth-brand">Duy Asset Hub</div>
          <div className="duy-auth-caption">
            {isRegister
              ? "Đăng ký tài khoản mới • Tách dữ liệu riêng trên hệ thống"
              : "Quản lý tài sản & kiểm kê QR • Cá nhân hóa bởi Duy"}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="duy-auth-form">
          {error && <div className="duy-msg-err">{error}</div>}
          {notice && <div className="duy-msg-note">{notice}</div>}

          <div className="duy-field">
            <label className="duy-label">Tài khoản</label>
            <input
              type="text"
              placeholder="Ví dụ: nguyenvuduy"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="duy-input"
            />
          </div>

          {isRegister && (
            <div className="duy-field">
              <label className="duy-label">Email (tùy chọn)</label>
              <input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="duy-input"
              />
            </div>
          )}

          <div className="duy-field">
            <div className="duy-label-row">
              <label className="duy-label">Mật khẩu</label>
              <button
                type="button"
                onClick={() => setShowPass((prev) => !prev)}
                className="duy-pass-toggle"
              >
                {showPass ? "Ẩn" : "Hiện"}
              </button>
            </div>
            <input
              type={showPass ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="duy-input"
            />
          </div>

          <button type="submit" disabled={loading} className="duy-btn-go">
            {loading
              ? isRegister
                ? "Đang tạo tài khoản..."
                : "Đang vào hệ thống..."
              : isRegister
              ? "Đăng ký và vào hệ thống"
              : "Đăng nhập"}
          </button>
        </form>

        <div className="duy-auth-meta">
          <button
            type="button"
            onClick={() => {
              setError("");
              setNotice("Cần đặt lại mật khẩu? Liên hệ tài khoản quản trị (admin).");
            }}
            className="duy-meta-btn"
          >
            Quên mật khẩu
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => {
              setError("");
              setNotice("");
              setIsRegister((prev) => !prev);
            }}
            className="duy-meta-btn duy-meta-highlight"
          >
            {isRegister ? "Đã có tài khoản? Đăng nhập" : "Tạo tài khoản"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;