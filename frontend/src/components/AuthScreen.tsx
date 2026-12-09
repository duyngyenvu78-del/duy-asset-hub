import React, { useEffect, useRef, useState } from "react";

export interface SavedAccount {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: "admin" | "staff";
  department?: string;
}

interface AuthScreenProps {
  onAuthenticated: (account: SavedAccount) => void;
}

const AUTH_KEYS = ["duy_asset_hub_current_user_v1", "currentUser", "authUser", "user", "sessionUser", "duy_asset_hub_user"];
const ACCOUNTS_KEY = "duy_asset_hub_accounts_v1";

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

function loadAccounts(): SavedAccount[] {
  if (typeof window === "undefined") return DEFAULT_ACCOUNTS;
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) {
      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(DEFAULT_ACCOUNTS));
      return DEFAULT_ACCOUNTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  return DEFAULT_ACCOUNTS;
}

function saveAccounts(list: SavedAccount[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
  } catch {}
}

function persistCurrentUser(acc: SavedAccount): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(acc);
  for (const k of AUTH_KEYS) {
    try {
      window.localStorage.setItem(k, serialized);
    } catch {}
  }
  try {
    window.dispatchEvent(new StorageEvent("storage", { key: AUTH_KEYS[0], newValue: serialized }));
  } catch {}
  window.dispatchEvent(new CustomEvent("duy-asset-hub-auth-changed", { detail: acc }));
}

interface Star3D {
  x: number;
  y: number;
  z: number;
  speedZ: number;
  size: number;
  phase: number;
  twinkleRate: number;
  driftX: number;
  driftY: number;
  driftFreq: number;
  tint: string;
}

function OrbitAndApproachingStars3D() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let tick = 0;
    const fov = 450;
    const maxDepth = 1150;

    let targetMx = 0;
    let targetMy = 0;
    let smoothMx = 0;
    let smoothMy = 0;

    interface ApproachingStar {
      x: number;
      y: number;
      z: number;
      speedZ: number;
      size: number;
      phase: number;
      twinkleRate: number;
      tint: string;
      hasSparkle: boolean;
    }

    const resetStar = (s: ApproachingStar, randomZ = false) => {
      s.x = (Math.random() - 0.5) * width * 2.25;
      s.y = (Math.random() - 0.5) * height * 2.25;
      s.z = randomZ ? Math.random() * (maxDepth - 90) + 90 : maxDepth;
      const tier = Math.random();
      if (tier < 0.25) {
        // Lớp sao nhỏ nhưng rõ nét, không li ti rối màn hình
        s.speedZ = Math.random() * 0.75 + 0.45;
        s.size = Math.random() * 0.45 + 0.65;
        s.twinkleRate = Math.random() * 0.026 + 0.015;
        s.hasSparkle = false;
      } else if (tier < 0.75) {
        // Lớp sao trung bình chuyển động tới rõ ràng
        s.speedZ = Math.random() * 1.35 + 0.85;
        s.size = Math.random() * 0.65 + 1.0;
        s.twinkleRate = Math.random() * 0.038 + 0.022;
        s.hasSparkle = Math.random() > 0.68;
      } else {
        // Lớp sao sáng nổi bật hơn, lấp lánh có điểm sáng dịu
        s.speedZ = Math.random() * 1.85 + 1.25;
        s.size = Math.random() * 0.85 + 1.35;
        s.twinkleRate = Math.random() * 0.048 + 0.028;
        s.hasSparkle = Math.random() > 0.42;
      }

      const colorRoll = Math.random();
      s.tint =
        colorRoll > 0.74
          ? "125, 211, 252"
          : colorRoll > 0.9
          ? "224, 242, 254"
          : "241, 245, 249";
    };

    // ~460 ngôi sao: bớt hạt li ti dày đặc, tập trung sao rõ nét chuyển động tới & lấp lánh
    const stars: ApproachingStar[] = Array.from({ length: 460 }, () => {
      const s: ApproachingStar = {
        x: 0,
        y: 0,
        z: 600,
        speedZ: 1.0,
        size: 1.0,
        phase: Math.random() * Math.PI * 2,
        twinkleRate: 0.028,
        tint: "241, 245, 249",
        hasSparkle: false,
      };
      resetStar(s, true);
      return s;
    });

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const onMouseMove = (e: MouseEvent) => {
      targetMx = (e.clientX / Math.max(1, width) - 0.5) * 2;
      targetMy = (e.clientY / Math.max(1, height) - 0.5) * 2;
    };

    const onMouseLeave = () => {
      targetMx = 0;
      targetMy = 0;
    };

    const render = () => {
      tick += 1;
      smoothMx += (targetMx - smoothMx) * 0.06;
      smoothMy += (targetMy - smoothMy) * 0.06;

      // Nền trong trẻo, cân bằng sáng-tối hai góc, dịu mắt
      const baseGrad = ctx.createLinearGradient(0, 0, width, height);
      baseGrad.addColorStop(0, "#050d1b");
      baseGrad.addColorStop(0.5, "#08162c");
      baseGrad.addColorStop(1, "#050c18");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.46 - smoothMx * 32;
      const cy = height * 0.52 - smoothMy * 24;

      const softGlow = ctx.createRadialGradient(
        cx,
        cy,
        25,
        cx,
        cy,
        Math.max(width, height) * 0.6
      );
      softGlow.addColorStop(0, "rgba(56, 189, 248, 0.075)");
      softGlow.addColorStop(0.65, "rgba(37, 99, 235, 0.03)");
      softGlow.addColorStop(1, "rgba(5, 13, 27, 0.015)");
      ctx.fillStyle = softGlow;
      ctx.fillRect(0, 0, width, height);

      // Các vòng quỹ đạo 3D tương tác nhẹ theo chuột
      const rings = [
        { rx: width * 0.16, ry: height * 0.075, baseRot: -0.32, alpha: 0.165, depth: 0.25 },
        { rx: width * 0.26, ry: height * 0.125, baseRot: -0.32, alpha: 0.135, depth: 0.45 },
        { rx: width * 0.37, ry: height * 0.18, baseRot: -0.32, alpha: 0.11, depth: 0.7 },
        { rx: width * 0.49, ry: height * 0.24, baseRot: -0.32, alpha: 0.085, depth: 1.0 },
      ];

      for (let i = 0; i < rings.length; i++) {
        const rg = rings[i];
        const ringCx = cx - smoothMx * 20 * rg.depth;
        const ringCy = cy - smoothMy * 14 * rg.depth;
        const tiltScaleY = Math.max(0.6, Math.min(1.2, 1 + smoothMy * 0.12 * rg.depth));

        ctx.save();
        ctx.translate(ringCx, ringCy);
        ctx.rotate(rg.baseRot + smoothMx * 0.05 * rg.depth);
        ctx.scale(1, tiltScaleY);

        ctx.beginPath();
        ctx.ellipse(0, 0, rg.rx, rg.ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(148, 197, 255, ${rg.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        const orbA = tick * 0.0018 * (1.35 - i * 0.18) + i * 1.6;
        const ox = Math.cos(orbA) * rg.rx;
        const oy = Math.sin(orbA) * rg.ry;

        ctx.beginPath();
        ctx.arc(ox, oy, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(125, 211, 252, 0.18)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ox, oy, 1.9, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(224, 242, 254, 0.82)";
        ctx.fill();
        ctx.restore();
      }

      // Các ngôi sao chuyển động tới từ chiều sâu 3D và nhấp nháy lấp lánh dịu
      for (const st of stars) {
        st.z -= st.speedZ;
        st.phase += st.twinkleRate;
        if (st.z <= 24) resetStar(st, false);

        const proximity = Math.max(0.08, Math.min(1, 1 - st.z / maxDepth));
        const parallaxX = -smoothMx * (14 + proximity * 55);
        const parallaxY = -smoothMy * (10 + proximity * 42);

        const scale = fov / st.z;
        const sx = cx + parallaxX + st.x * scale * 0.42;
        const sy = cy + parallaxY + st.y * scale * 0.42;

        if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

        const twinkle = 0.5 + 0.5 * Math.sin(st.phase * 2.1);
        const alpha = Math.max(
          0.14,
          Math.min(0.92, (0.24 + proximity * 0.54) * (0.45 + 0.55 * twinkle))
        );
        const radius = Math.max(0.75, Math.min(2.6, st.size * (0.55 + proximity * 0.95)));

        // Vệt lao dịu khi ngôi sao tiến lại gần
        if (proximity > 0.35) {
          const prevScale = fov / (st.z + st.speedZ * 3.8);
          const px = cx + parallaxX + st.x * prevScale * 0.42;
          const py = cy + parallaxY + st.y * prevScale * 0.42;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.strokeStyle = `rgba(${st.tint}, ${(alpha * 0.28).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.7, radius * 0.75);
          ctx.stroke();
        }

        // Điểm sáng lấp lánh dịu trên các ngôi sao đạt đỉnh sáng
        if (st.hasSparkle && twinkle > 0.72) {
          const glowR = radius * (2.4 + twinkle * 1.25);
          const glow = ctx.createRadialGradient(sx, sy, 0.1, sx, sy, glowR);
          glow.addColorStop(0, `rgba(240, 249, 255, ${(alpha * 0.42).toFixed(3)})`);
          glow.addColorStop(0.55, `rgba(${st.tint}, ${(alpha * 0.16).toFixed(3)})`);
          glow.addColorStop(1, `rgba(${st.tint}, 0)`);
          ctx.beginPath();
          ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
          ctx.fillStyle = glow;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${st.tint}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      raf = window.requestAnimationFrame(render);
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mouseleave", onMouseLeave);
    render();
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onMouseLeave);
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

type ViewMode = "login" | "register" | "forgot";

const REMEMBERED_LOGIN_KEY = "duy_asset_hub_remembered_login_v1";

interface RememberedCredential {
  identifier: string;
  password: string;
  username: string;
  fullName: string;
}

function loadRememberedList(): RememberedCredential[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REMEMBERED_LOGIN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRememberedCredential(
  identifierInput: string,
  account: SavedAccount,
  remember: boolean
): RememberedCredential[] {
  if (typeof window === "undefined") return [];
  const allPrev = loadRememberedList();
  const prevMatch = allPrev.find(
    (item) => item.username.toLowerCase() === account.username.toLowerCase()
  );
  const current = allPrev.filter(
    (item) => item.username.toLowerCase() !== account.username.toLowerCase()
  );
  if (!remember) {
    try {
      window.localStorage.setItem(REMEMBERED_LOGIN_KEY, JSON.stringify(current));
    } catch {}
    return current;
  }

  const next: RememberedCredential[] = [
    {
      identifier: identifierInput.trim() || account.username,
      password: account.password || (prevMatch && prevMatch.password) || "",
      username: account.username,
      fullName: account.fullName || account.username,
    },
    ...current,
  ].slice(0, 5);

  try {
    window.localStorage.setItem(REMEMBERED_LOGIN_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<ViewMode>("login");
  const [accounts, setAccounts] = useState<SavedAccount[]>(() => loadAccounts());
  const [rememberedList, setRememberedList] = useState<RememberedCredential[]>(() =>
    loadRememberedList()
  );
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);

  // Không điền sẵn mặc định khi mở trang đăng nhập
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [regFullName, setRegFullName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");

  const [forgotContact, setForgotContact] = useState("");
  const [foundAccount, setFoundAccount] = useState<SavedAccount | null>(null);
  const [resetPass, setResetPass] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const clearAlerts = () => {
    setError("");
    setNotice("");
  };

  const enterWorkspaceImmediately = (account: SavedAccount) => {
    setSubmitting(true);
    const cleanAccount: SavedAccount & { id: string; name: string } = {
      id: account.username,
      username: account.username,
      password: account.password || (prevMatch && prevMatch.password) || "",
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
      for (const k of AUTH_KEYS) {
        window.localStorage.setItem(k, serialized);
      }
      (window as unknown as Record<string, unknown>).__DUY_ASSET_HUB_USER__ = cleanAccount;
      window.dispatchEvent(new CustomEvent("duy-asset-hub-auth-change", { detail: cleanAccount }));
      window.dispatchEvent(new StorageEvent("storage", { key: "duy_asset_hub_current_user_v1", newValue: serialized }));
    } catch {}

    if (typeof onAuthenticated === "function") {
      onAuthenticated(cleanAccount);
    }
    window.location.replace(window.location.href);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    const id = username.trim().toLowerCase();
    const pw = password.trim();
    if (!id || !pw) {
      setError("Vui lòng nhập tên tài khoản (hoặc email/SĐT) và mật khẩu.");
      return;
    }

    const matched = accounts.find(
      (a) =>
        a.username.toLowerCase() === id ||
        (a.email && a.email.toLowerCase() === id) ||
        (a.phone && a.phone.replace(/\s+/g, "") === id.replace(/\s+/g, ""))
    );

    if (!matched) {
      setError("Không tìm thấy tài khoản. Vui lòng kiểm tra lại hoặc tạo tài khoản mới.");
      return;
    }

    if (matched.password && matched.password !== pw) {
      setError("Mật khẩu chưa chính xác. Bấm 'Quên mật khẩu?' nếu cần đặt lại.");
      return;
    }

    const updatedRemembered = saveRememberedCredential(username, { ...matched, password: pw || matched.password || "" }, rememberMe);
    setRememberedList(updatedRemembered);
    enterWorkspaceImmediately(matched);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    const nameClean = regFullName.trim();
    const userClean = regUsername.trim().toLowerCase();
    const emailClean = regEmail.trim().toLowerCase();
    const phoneClean = regPhone.trim().replace(/\s+/g, "");
    const passClean = regPassword.trim();

    if (!nameClean || !userClean || !passClean) {
      setError("Vui lòng nhập họ tên, tên tài khoản và mật khẩu.");
      return;
    }
    if (!emailClean && !phoneClean) {
      setError("Vui lòng nhập Email hoặc Số điện thoại để bảo mật và khôi phục mật khẩu.");
      return;
    }
    if (emailClean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
      setError("Email chưa đúng định dạng.");
      return;
    }
    if (phoneClean && !/^[0-9+]{8,15}$/.test(phoneClean)) {
      setError("Số điện thoại chưa hợp lệ (8–15 chữ số).");
      return;
    }
    if (accounts.some((a) => a.username.toLowerCase() === userClean)) {
      setError("Tên tài khoản này đã được sử dụng.");
      return;
    }
    if (emailClean && accounts.some((a) => a.email && a.email.toLowerCase() === emailClean)) {
      setError("Email này đã được đăng ký cho tài khoản khác.");
      return;
    }
    if (phoneClean && accounts.some((a) => a.phone && a.phone.replace(/\s+/g, "") === phoneClean)) {
      setError("Số điện thoại này đã được đăng ký cho tài khoản khác.");
      return;
    }

    const created: SavedAccount = {
      username: userClean,
      password: passClean,
      fullName: nameClean,
      email: emailClean || undefined,
      phone: phoneClean || undefined,
      role: "staff",
    };

    const next = [...accounts, created];
    setAccounts(next);
    saveAccounts(next);
    const updatedRemembered = saveRememberedCredential(userClean, created, rememberMe);
    setRememberedList(updatedRemembered);
    enterWorkspaceImmediately(created);
  };

  const handleFindByContact = (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    const q = forgotContact.trim().toLowerCase().replace(/\s+/g, "");
    if (!q) {
      setError("Vui lòng nhập Email hoặc Số điện thoại đã đăng ký.");
      return;
    }

    const acc = accounts.find(
      (a) =>
        (a.email && a.email.toLowerCase() === q) ||
        (a.phone && a.phone.replace(/\s+/g, "") === q)
    );

    if (!acc) {
      setError("Không tìm thấy tài khoản khớp với Email hoặc Số điện thoại này.");
      return;
    }

    setFoundAccount(acc);
    setResetPass("");
    setResetConfirm("");
    setNotice(`Đã xác minh tài khoản: ${acc.fullName} (${acc.username})`);
  };

  const handleSaveNewPassword = (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    if (!foundAccount) return;

    const p1 = resetPass.trim();
    if (p1.length < 3) {
      setError("Mật khẩu mới cần tối thiểu 3 ký tự.");
      return;
    }
    if (p1 !== resetConfirm.trim()) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    const updatedAccount: SavedAccount = { ...foundAccount, password: p1 };
    const next = accounts.map((a) =>
      a.username === foundAccount.username ? updatedAccount : a
    );
    setAccounts(next);
    saveAccounts(next);

    if (rememberMe) {
      const updatedRemembered = saveRememberedCredential(
        foundAccount.username,
        updatedAccount,
        true
      );
      setRememberedList(updatedRemembered);
    }

    setUsername(foundAccount.username);
    setPassword(p1);
    setFoundAccount(null);
    setForgotContact("");
    setMode("login");
    setNotice("Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay.");
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "11px 14px",
    borderRadius: "10px",
    background: "rgba(7, 13, 25, 0.92)",
    border: "1px solid rgba(71, 85, 105, 0.62)",
    color: "#f8fafc",
    fontSize: "0.9rem",
    outline: "none",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "0.78rem",
    fontWeight: 600,
    color: "#cbd5e1",
    marginBottom: "6px",
  };

  const greenPrimaryBtn: React.CSSProperties = {
    width: "100%",
    padding: "11px 16px",
    borderRadius: "10px",
    background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    border: "none",
    color: "#032217",
    fontSize: "0.9rem",
    fontWeight: 700,
    cursor: "pointer",
  };

  const darkSecondaryBtn: React.CSSProperties = {
    width: "100%",
    padding: "10px 16px",
    borderRadius: "10px",
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(71, 85, 105, 0.65)",
    color: "#f8fafc",
    fontSize: "0.86rem",
    fontWeight: 600,
    cursor: "pointer",
  };

  return (
    <div
      style={{
        position: "relative",
        minHeight: "100vh",
        width: "100%",
        color: "#f8fafc",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "28px clamp(28px, 6vw, 88px)",
        boxSizing: "border-box",
        overflow: "hidden",
      }}
    >
      <OrbitAndApproachingStars3D />

      {/* Header góc trên trái */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: "12px" }}>
        <div
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "10px",
            background: "linear-gradient(135deg, #22d3ee 0%, #0ea5e9 100%)",
            boxShadow: "0 8px 20px -4px rgba(34, 211, 238, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 800,
            fontSize: "0.95rem",
            color: "#04151f",
          }}
        >
          D
        </div>
        <span style={{ fontWeight: 700, fontSize: "1.04rem", color: "#f8fafc" }}>Duy Asset Hub</span>
      </div>

      {/* Bố cục 2 cột rộng trải đều sang 2 phía */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "48px 64px",
          width: "100%",
          maxWidth: "1440px",
          margin: "auto",
        }}
      >
        {/* Cột trái */}
        <div style={{ flex: "1 1 520px", maxWidth: "680px" }}>
          <h1
            className="auth-hero-title"
            style={{
              margin: "0 0 18px",
              fontSize: "clamp(1.85rem, 2.5vw, 2.25rem)",
              fontWeight: 800,
              lineHeight: 1.24,
              letterSpacing: "-0.02em",
              color: "#f8fafc",
            }}
          >
            Quản lý tài sản, sản phẩm & giá trị khấu hao
          </h1>
          <p style={{ margin: "0 0 30px", fontSize: "1.12rem", color: "#94a3b8", lineHeight: 1.72 }}>
            Theo dõi danh mục thiết bị, số lượng, nguyên giá, khấu hao, cấp phát/thu hồi, bảo trì, quét mã kiểm kê và phân quyền tập trung.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "16px 32px",
              fontSize: "1.02rem",
              color: "#e2e8f0",
              lineHeight: 1.6,
            }}
          >
            <div style={{ display: "flex", gap: "8px" }}>
              <span style={{ color: "#38bdf8" }}>•</span>
              <span>Nguyên giá & khấu hao theo thời gian thực</span>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <span style={{ color: "#38bdf8" }}>•</span>
              <span>Cấp phát, thu hồi & lịch bảo trì thiết bị</span>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <span style={{ color: "#38bdf8" }}>•</span>
              <span>Quét mã QR / Barcode kiểm kê nhanh</span>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <span style={{ color: "#38bdf8" }}>•</span>
              <span>Phân quyền rõ ràng & biểu đồ thống kê</span>
            </div>
          </div>
        </div>

        {/* Cột phải: Thẻ đăng nhập chuyên nghiệp */}
        <div style={{ flex: "0 1 440px", width: "100%", maxWidth: "440px", marginLeft: "auto" }}>
          <div
            style={{
              width: "100%",
              background: "linear-gradient(180deg, rgba(15, 25, 45, 0.86) 0%, rgba(9, 15, 29, 0.92) 100%)",
              backdropFilter: "blur(18px)",
              WebkitBackdropFilter: "blur(18px)",
              border: "1px solid rgba(148, 163, 184, 0.24)",
              borderRadius: "18px",
              padding: "24px",
              boxShadow: "0 24px 60px rgba(2, 6, 23, 0.8)",
            }}
          >
            {mode === "login" && (
              <>
                <div style={{ fontWeight: 700, fontSize: "1.14rem", color: "#f8fafc" }}>Đăng nhập</div>
                <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "3px", marginBottom: "14px" }}>
                  Nhập thông tin tài khoản để truy cập hệ thống
                </div>

                {error && (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: "rgba(127, 29, 29, 0.34)",
                      border: "1px solid rgba(248, 113, 113, 0.45)",
                      color: "#fca5a5",
                      fontSize: "0.8rem",
                      marginBottom: "14px",
                    }}
                  >
                    {error}
                  </div>
                )}

                {notice && (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: "rgba(6, 78, 59, 0.38)",
                      border: "1px solid rgba(52, 211, 153, 0.45)",
                      color: "#6ee7b7",
                      fontSize: "0.8rem",
                      marginBottom: "14px",
                    }}
                  >
                    {notice}
                  </div>
                )}

                <form
                  onSubmit={handleLogin}
                  autoComplete="off"
                  style={{
                    padding: "16px",
                    borderRadius: "14px",
                    background: "rgba(8, 14, 26, 0.68)",
                    border: "1px solid rgba(71, 85, 105, 0.48)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <div>
                    <label style={labelStyle}>Tên tài khoản / Email / SĐT</label>
                    <input
                      name="dah_login_id"
                      autoComplete="off"
                      style={inputStyle}
                      placeholder="Nhập tên tài khoản, email hoặc SĐT..."
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>

                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <label style={{ ...labelStyle, marginBottom: 0 }}>Mật khẩu</label>
                      <button
                        type="button"
                        onClick={() => {
                          clearAlerts();
                          setFoundAccount(null);
                          setMode("forgot");
                        }}
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          color: "#38bdf8",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Quên mật khẩu?
                      </button>
                    </div>
                    <input
                      type="password"
                      name="dah_login_secret"
                      autoComplete="new-password"
                      style={inputStyle}
                      placeholder="Nhập mật khẩu..."
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>

                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={rememberMe}
                    onClick={() => setRememberMe((prev) => !prev)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "9px",
                      padding: "2px 0",
                      background: "transparent",
                      border: "none",
                      fontSize: "0.8rem",
                      color: "#cbd5e1",
                      cursor: "pointer",
                      userSelect: "none",
                      width: "fit-content",
                    }}
                  >
                    <span
                      style={{
                        width: "16px",
                        height: "16px",
                        minWidth: "16px",
                        minHeight: "16px",
                        borderRadius: "4px",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: rememberMe
                          ? "rgba(16, 185, 129, 0.2)"
                          : "rgba(15, 23, 42, 0.9)",
                        border: rememberMe
                          ? "1.5px solid #10b981"
                          : "1.5px solid rgba(100, 116, 139, 0.65)",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {rememberMe && (
                        <svg
                          width="11"
                          height="11"
                          viewBox="0 0 12 12"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path
                            d="M2.5 6.2L5 8.7L9.5 3.5"
                            stroke="#34d399"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                    <span>Ghi nhớ thông tin đăng nhập</span>
                  </button>

                  <button type="submit" disabled={submitting} style={{ ...greenPrimaryBtn, marginTop: "2px" }}>
                    {submitting ? "Đang vào hệ thống..." : "Đăng nhập"}
                  </button>

                  {false && (<button
                    type="button"
                    onClick={() => {
                      clearAlerts();
                      setMode("login");
                    }}
                    style={darkSecondaryBtn}
                  >
                    Tạo tài khoản mới
                  </button>)}
                </form>

                {rememberedList.length > 0 && (
                  <div style={{ marginTop: "12px" }}>
                    <div style={{ fontSize: "0.74rem", color: "#94a3b8", marginBottom: "6px" }}>
                      Đã ghi nhớ từ lần đăng nhập trước:
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {rememberedList.slice(0, 3).map((item) => (
                        <button
                          key={item.username}
                          type="button"
                          onClick={() => {
    clearAlerts();
    setUsername(item.identifier || item.username);
    setPassword(item.password || "");
  }}
                          style={{
                            padding: "5px 10px",
                            borderRadius: "8px",
                            background: "rgba(15, 23, 42, 0.85)",
                            border: "1px solid rgba(56, 189, 248, 0.35)",
                            color: "#e2e8f0",
                            fontSize: "0.75rem",
                            cursor: "pointer",
                          }}
                        >
                          {item.fullName} ({item.identifier})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {false && (
              <>
                <div style={{ fontWeight: 700, fontSize: "1.14rem", color: "#f8fafc" }}>Tạo tài khoản</div>
                <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "3px", marginBottom: "14px" }}>
                  Đăng ký tài khoản và vào hệ thống ngay
                </div>

                {error && (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: "rgba(127, 29, 29, 0.34)",
                      border: "1px solid rgba(248, 113, 113, 0.45)",
                      color: "#fca5a5",
                      fontSize: "0.8rem",
                      marginBottom: "14px",
                    }}
                  >
                    {error}
                  </div>
                )}

                <form
                  onSubmit={handleRegister}
                  autoComplete="off"
                  style={{
                    padding: "16px",
                    borderRadius: "14px",
                    background: "rgba(8, 14, 26, 0.68)",
                    border: "1px solid rgba(71, 85, 105, 0.48)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "11px",
                  }}
                >
                  <div>
                    <label style={labelStyle}>Họ và tên</label>
                    <input
                      style={inputStyle}
                      placeholder="Nhập họ và tên..."
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label style={labelStyle}>Tên tài khoản</label>
                    <input
                      style={inputStyle}
                      placeholder="Nhập tên tài khoản..."
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <label style={labelStyle}>Email</label>
                      <input
                        type="email"
                        style={inputStyle}
                        placeholder="ten@gmail.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Số điện thoại</label>
                      <input
                        type="tel"
                        style={inputStyle}
                        placeholder="09xxxxxxxx"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>Mật khẩu</label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      style={inputStyle}
                      placeholder="Nhập mật khẩu..."
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                    />
                  </div>

                  <button type="submit" disabled={submitting} style={{ ...greenPrimaryBtn, marginTop: "4px" }}>
                    {submitting ? "Đang vào hệ thống..." : "Đăng ký & vào ngay"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      clearAlerts();
                      setMode("login");
                    }}
                    style={darkSecondaryBtn}
                  >
                    Quay lại đăng nhập
                  </button>
                </form>
              </>
            )}

            {mode === "forgot" && (
              <>
                <div style={{ fontWeight: 700, fontSize: "1.14rem", color: "#f8fafc" }}>Quên mật khẩu</div>
                <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "3px", marginBottom: "14px" }}>
                  Nhập Email hoặc Số điện thoại đã đăng ký để đặt lại mật khẩu
                </div>

                {error && (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: "rgba(127, 29, 29, 0.34)",
                      border: "1px solid rgba(248, 113, 113, 0.45)",
                      color: "#fca5a5",
                      fontSize: "0.8rem",
                      marginBottom: "14px",
                    }}
                  >
                    {error}
                  </div>
                )}

                {notice && (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: "rgba(6, 78, 59, 0.38)",
                      border: "1px solid rgba(52, 211, 153, 0.45)",
                      color: "#6ee7b7",
                      fontSize: "0.8rem",
                      marginBottom: "14px",
                    }}
                  >
                    {notice}
                  </div>
                )}

                {!foundAccount ? (
                  <form
                    onSubmit={handleFindByContact}
                    style={{
                      padding: "16px",
                      borderRadius: "14px",
                      background: "rgba(8, 14, 26, 0.68)",
                      border: "1px solid rgba(71, 85, 105, 0.48)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <label style={labelStyle}>Email hoặc Số điện thoại</label>
                      <input
                        style={inputStyle}
                        placeholder="Nhập email hoặc số điện thoại đã đăng ký..."
                        value={forgotContact}
                        onChange={(e) => setForgotContact(e.target.value)}
                      />
                    </div>

                    <button type="submit" style={greenPrimaryBtn}>
                      Xác minh tài khoản
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        clearAlerts();
                        setMode("login");
                      }}
                      style={darkSecondaryBtn}
                    >
                      Quay lại đăng nhập
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={handleSaveNewPassword}
                    style={{
                      padding: "16px",
                      borderRadius: "14px",
                      background: "rgba(8, 14, 26, 0.68)",
                      border: "1px solid rgba(71, 85, 105, 0.48)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <label style={labelStyle}>Mật khẩu mới</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        style={inputStyle}
                        placeholder="Nhập mật khẩu mới..."
                        value={resetPass}
                        onChange={(e) => setResetPass(e.target.value)}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>Xác nhận mật khẩu mới</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        style={inputStyle}
                        placeholder="Nhập lại mật khẩu mới..."
                        value={resetConfirm}
                        onChange={(e) => setResetConfirm(e.target.value)}
                      />
                    </div>

                    <button type="submit" style={greenPrimaryBtn}>
                      Lưu mật khẩu mới
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        clearAlerts();
                        setFoundAccount(null);
                        setMode("login");
                      }}
                      style={darkSecondaryBtn}
                    >
                      Quay lại đăng nhập
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div style={{ height: "12px" }} />
    </div>
  );
}

export default AuthScreen;
