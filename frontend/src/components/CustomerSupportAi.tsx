import React, { useState, useRef, useEffect } from "react";

interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  time: string;
}

const APP_KNOWLEDGE_BASE: { keywords: string[]; answer: string }[] = [
  {
    keywords: ["duy asset hub", "hệ thống là gì", "web này", "app này", "tổng quan", "giới thiệu", "chức năng chính"],
    answer:
      "Duy Asset Hub là hệ thống quản lý tài sản tập trung gồm 6 phân hệ chính:\n" +
      "1. Tài sản & Giá trị: Thêm, sửa, xóa, tìm kiếm, theo dõi mã tài sản, nguyên giá, trạng thái và bộ phận sử dụng.\n" +
      "2. Cấp phát & Thu hồi: Bàn giao tài sản cho nhân viên/phòng ban và thu hồi về kho có lưu lịch sử.\n" +
      "3. Bảo trì: Tiếp nhận thiết bị hỏng, chuyển trạng thái đang sửa và hoàn tất bảo trì.\n" +
      "4. Quét mã & Kiểm kê: Quét mã QR/Barcode bằng camera hoặc nhập mã để đối chiếu kiểm kê thực tế.\n" +
      "5. Báo cáo & Nhật ký: Thống kê tổng quan, biểu đồ trực quan, xuất file PDF/CSV và xem nhật ký hoạt động.\n" +
      "6. Hồ sơ & Phân quyền: Quản lý tài khoản Admin và cấp tài khoản nhân viên theo từng vai trò chức năng."
  },
  {
    keywords: ["tài sản", "thêm tài sản", "sửa tài sản", "xóa tài sản", "giá trị", "nguyên giá", "danh mục"],
    answer:
      "Tại phân hệ **Tài sản & Giá trị**:\n" +
      "• Tài khoản **ADMIN** hoặc nhân viên có vai trò **TÀI SẢN** có thể thêm tài sản mới (mã tài sản, tên thiết bị, danh mục, nguyên giá, phòng ban/người nhận), chỉnh sửa hoặc xóa tài sản.\n" +
      "• Bạn có thể lọc theo trạng thái (Sẵn sàng, Đang sử dụng, Bảo trì...) và tìm kiếm nhanh theo tên hoặc mã tài sản."
  },
  {
    keywords: ["cấp phát", "thu hồi", "bàn giao", "giao tài sản", "người nhận"],
    answer:
      "Tại phân hệ **Cấp phát & Thu hồi**:\n" +
      "• Chọn tài sản đang ở trạng thái sẵn sàng, nhập/chọn tên nhân viên nhận và phòng ban tương ứng để thực hiện **Cấp phát**.\n" +
      "• Khi nhân viên trả thiết bị hoặc luân chuyển, chọn **Thu hồi** để đưa tài sản về trạng thái sẵn sàng trong kho. Mọi lượt bàn giao/thu hồi đều được ghi vào Nhật ký."
  },
  {
    keywords: ["bảo trì", "sửa chữa", "hỏng", "lỗi thiết bị", "hoàn tất bảo trì"],
    answer:
      "Tại phân hệ **Bảo trì**:\n" +
      "• Khi thiết bị gặp sự cố, tạo phiếu/chuyển tài sản sang trạng thái **Bảo trì** kèm mô tả tình trạng.\n" +
      "• Sau khi khắc phục xong, nhấn **Hoàn tất bảo trì** để cập nhật lại trạng thái sử dụng bình thường cho thiết bị."
  },
  {
    keywords: ["quét mã", "qr", "barcode", "kiểm kê", "mã vạch", "camera"],
    answer:
      "Tại phân hệ **Quét mã & Kiểm kê**:\n" +
      "• Hỗ trợ quét mã QR và Barcode đa định dạng trực tiếp bằng camera hoặc nhập mã thủ công.\n" +
      "• Sau khi quét, hệ thống tự động đối chiếu với danh mục tài sản để xác nhận khớp mã, kiểm tra tình trạng và ghi nhận kết quả kiểm kê."
  },
  {
    keywords: ["báo cáo", "pdf", "csv", "xuất file", "biểu đồ", "nhật ký", "log", "thống kê"],
    answer:
      "Tại phân hệ **Báo cáo & Nhật ký**:\n" +
      "• Xem tổng hợp số lượng, cơ cấu và giá trị tài sản qua biểu đồ trực quan.\n" +
      "• Hỗ trợ xuất báo cáo **PDF** và **CSV** phục vụ đối soát.\n" +
      "• Tab **Nhật ký** lưu vết toàn bộ thao tác (ai thực hiện, thời gian, nội dung thay đổi) để đảm bảo minh bạch."
  },
  {
    keywords: ["phân quyền", "tài khoản", "admin", "nhân viên", "tạo tài khoản", "thêm tài khoản", "đăng nhập", "mật khẩu", "quên mật khẩu", "đăng ký", "vai trò"],
    answer:
      "Tại phân hệ **Hồ sơ & Phân quyền** & **Xác thực**:\n" +
      "• Chỉ **ADMIN** gốc mới có toàn quyền hệ thống và quyền tạo tài khoản nhân viên mới.\n" +
      "• Khi tạo nhân viên, Admin cấp tên đăng nhập, mật khẩu riêng, chọn **Phòng ban**, **Chức vụ** và **Vai trò chức năng** riêng biệt (**TÀI SẢN**, **CẤP PHÁT**, **BẢO TRÌ**, **KIỂM KÊ**, **BÁO CÁO**).\n" +
      "• Nếu quên mật khẩu đăng nhập, bạn có thể dùng chức năng khôi phục mật khẩu ngay trên màn hình đăng nhập."
  }
];

const APP_DOMAIN_TERMS = [
  "tài sản", "thiết bị", "cấp phát", "thu hồi", "bàn giao", "bảo trì", "sửa chữa",
  "quét mã", "qr", "barcode", "mã vạch", "kiểm kê", "báo cáo", "nhật ký", "log",
  "pdf", "csv", "biểu đồ", "phân quyền", "tài khoản", "admin", "nhân viên", "staff",
  "đăng nhập", "đăng xuất", "mật khẩu", "đăng ký", "phòng ban", "chức vụ", "vai trò",
  "duy asset", "asset hub", "hệ thống", "web", "app", "trang", "danh mục", "kho", "giá trị", "lỗi", "cách dùng", "hướng dẫn"
];

function nowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function generateSupportReply(rawInput: string): string {
  const q = rawInput.trim().toLowerCase();
  if (!q) return "Vui lòng nhập câu hỏi liên quan đến hệ thống Duy Asset Hub.";

  // Chào hỏi ngắn gọn
  if (/^(xin chào|chào|hello|hi|alo|chào bạn|chào shop|chào ad)[\s!?.]*$/i.test(q)) {
    return "Xin chào! Tôi là Trợ lý AI Chăm sóc khách hàng của **Duy Asset Hub**. Tôi có thể hướng dẫn bạn sử dụng mọi tính năng trên hệ thống (Tài sản, Cấp phát, Bảo trì, Quét mã & Kiểm kê, Báo cáo, Phân quyền). Bạn cần hỗ trợ mục nào?";
  }

  // Kiểm tra phạm vi câu hỏi có thuộc web app Duy Asset Hub hay không
  const isRelevant = APP_DOMAIN_TERMS.some((term) => q.includes(term));
  if (!isRelevant) {
    return (
      "Xin lỗi, tôi là trợ lý chuyên trách của **Duy Asset Hub** nên **không trả lời các câu hỏi ngoài phạm vi hệ thống**.\n\n" +
      "Bạn vui lòng đặt câu hỏi liên quan đến web app như: *quản lý tài sản, cấp phát/thu hồi, bảo trì thiết bị, quét mã QR/Barcode & kiểm kê, xuất báo cáo PDF/CSV, hoặc quản lý tài khoản & phân quyền*."
    );
  }

  // Tìm câu trả lời khớp nhất trong cơ sở tri thức của web app
  let bestScore = 0;
  let bestAnswer = "";
  for (const item of APP_KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of item.keywords) {
      if (q.includes(kw)) score += kw.length;
    }
    if (score > bestScore) {
      bestScore = score;
      bestAnswer = item.answer;
    }
  }

  if (bestAnswer) return bestAnswer;

  return (
    "Tôi đã ghi nhận câu hỏi của bạn về **Duy Asset Hub**. Hệ thống hiện hỗ trợ đầy đủ 6 nghiệp vụ chính: **Tài sản & Giá trị**, **Cấp phát & Thu hồi**, **Bảo trì**, **Quét mã & Kiểm kê**, **Báo cáo & Nhật ký**, và **Hồ sơ & Phân quyền**.\n" +
    "Bạn muốn tôi hướng dẫn chi tiết thao tác ở phân hệ cụ thể nào?"
  );
}

export const CustomerSupportAi: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "ai",
      text: "Xin chào! Tôi là **Trợ lý AI Chăm sóc khách hàng** của **Duy Asset Hub**.\nTôi nắm rõ toàn bộ tính năng và quy trình vận hành của hệ thống này. Bạn cần giải đáp gì về web app?",
      time: nowTime()
    }
  ]);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  const handleSend = (preset?: string) => {
    const content = (preset ?? input).trim();
    if (!content) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: content,
      time: nowTime()
    };
    const aiMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      sender: "ai",
      text: generateSupportReply(content),
      time: nowTime()
    };

    setMessages((prev) => [...prev, userMsg, aiMsg]);
    if (!preset) setInput("");
  };

  return (
    <>
      {open && (
        <div
          style={{
            position: "fixed",
            right: "22px",
            bottom: "84px",
            width: "370px",
            maxWidth: "calc(100vw - 32px)",
            height: "490px",
            maxHeight: "calc(100vh - 110px)",
            borderRadius: "16px",
            background: "rgba(15, 23, 42, 0.94)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(96, 165, 250, 0.35)",
            boxShadow: "0 20px 45px rgba(2, 6, 23, 0.75)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            zIndex: 9999,
            color: "#f8fafc"
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "13px 16px",
              background: "linear-gradient(135deg, rgba(37, 99, 235, 0.35), rgba(14, 165, 233, 0.2))",
              borderBottom: "1px solid rgba(148, 163, 184, 0.18)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  background: "#34d399",
                  boxShadow: "0 0 8px #34d399"
                }}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>Trợ lý AI Duy Asset Hub</div>
                <div style={{ fontSize: "0.73rem", color: "#93c5fd" }}>CSKH & Hướng dẫn hệ thống 24/7</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                background: "transparent",
                border: "none",
                color: "#cbd5e1",
                fontSize: "1.1rem",
                cursor: "pointer",
                padding: "4px 8px"
              }}
              aria-label="Đóng trợ lý AI"
            >
              ✕
            </button>
          </div>

          {/* Gợi ý nhanh */}
          <div
            style={{
              padding: "8px 12px",
              display: "flex",
              gap: "6px",
              overflowX: "auto",
              borderBottom: "1px solid rgba(148, 163, 184, 0.12)",
              flexShrink: 0
            }}
          >
            {["Tổng quan hệ thống", "Cách cấp phát tài sản", "Quét mã & Kiểm kê", "Phân quyền nhân viên"].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSend(chip)}
                style={{
                  padding: "4px 10px",
                  borderRadius: "999px",
                  border: "1px solid rgba(96, 165, 250, 0.35)",
                  background: "rgba(30, 41, 59, 0.85)",
                  color: "#bfdbfe",
                  fontSize: "0.73rem",
                  whiteSpace: "nowrap",
                  cursor: "pointer"
                }}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Nội dung hội thoại */}
          <div
            ref={listRef}
            style={{
              flex: 1,
              padding: "12px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "10px"
            }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.sender === "user" ? "flex-end" : "flex-start",
                  maxWidth: "85%",
                  padding: "10px 12px",
                  borderRadius: m.sender === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                  background: m.sender === "user" ? "rgba(37, 99, 235, 0.88)" : "rgba(30, 41, 59, 0.9)",
                  border: m.sender === "user" ? "1px solid rgba(96, 165, 250, 0.5)" : "1px solid rgba(148, 163, 184, 0.2)",
                  fontSize: "0.83rem",
                  lineHeight: 1.5,
                  whiteSpace: "pre-line"
                }}
              >
                <div>{m.text.replace(/\*\*/g, "")}</div>
                <div style={{ fontSize: "0.68rem", color: "#94a3b8", marginTop: "4px", textAlign: "right" }}>
                  {m.time}
                </div>
              </div>
            ))}
          </div>

          {/* Ô nhập câu hỏi */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            style={{
              padding: "10px 12px",
              borderTop: "1px solid rgba(148, 163, 184, 0.16)",
              display: "flex",
              gap: "8px",
              background: "rgba(15, 23, 42, 0.98)"
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về tính năng Duy Asset Hub..."
              style={{
                flex: 1,
                padding: "9px 12px",
                borderRadius: "10px",
                border: "1px solid rgba(148, 163, 184, 0.28)",
                background: "rgba(30, 41, 59, 0.9)",
                color: "#f8fafc",
                fontSize: "0.83rem",
                outline: "none"
              }}
            />
            <button
              type="submit"
              style={{
                padding: "9px 14px",
                borderRadius: "10px",
                border: "none",
                background: "linear-gradient(135deg, #2563eb, #0284c7)",
                color: "#fff",
                fontWeight: 700,
                fontSize: "0.82rem",
                cursor: "pointer"
              }}
            >
              Gửi
            </button>
          </form>
        </div>
      )}

      {/* Nút mở Trợ lý AI góc dưới bên phải */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          position: "fixed",
          right: "22px",
          bottom: "22px",
          padding: "12px 18px",
          borderRadius: "999px",
          border: "1px solid rgba(96, 165, 250, 0.55)",
          background: "linear-gradient(135deg, rgba(37, 99, 235, 0.95), rgba(14, 116, 144, 0.95))",
          color: "#ffffff",
          fontWeight: 700,
          fontSize: "0.86rem",
          boxShadow: "0 10px 25px rgba(2, 6, 23, 0.65)",
          cursor: "pointer",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          gap: "8px"
        }}
      >
        <span>🤖</span>
        <span>{open ? "Ẩn Trợ lý AI" : "Trợ lý AI CSKH"}</span>
      </button>
    </>
  );
};
