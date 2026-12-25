// Kết nối Ollama. Ưu tiên: cấu hình lưu từ UI > biến môi trường Vite > mặc định.

export interface OllamaConfig {
  enabled: boolean;
  url: string;
  model: string; // để trống = tự lấy model đầu tiên đã cài
}

export type OllamaMessage = { role: "system" | "user" | "assistant"; content: string };

const CONFIG_KEY = "duy_asset_hub_ollama_v1";
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export function loadOllamaConfig(): OllamaConfig {
  const base: OllamaConfig = {
    enabled: env.VITE_OLLAMA_ENABLED !== "false",
    url: env.VITE_OLLAMA_URL || "http://127.0.0.1:11434",
    model: env.VITE_OLLAMA_MODEL || "",
  };
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    return raw ? { ...base, ...JSON.parse(raw) } : base;
  } catch {
    return base;
  }
}

export function saveOllamaConfig(cfg: OllamaConfig): void {
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  } catch {}
}

const baseUrl = (url: string) => url.trim().replace(/\/+$/, "");

export function describeOllamaError(err: unknown, url: string): string {
  if (err instanceof DOMException && (err.name === "AbortError" || err.name === "TimeoutError")) {
    return "quá thời gian chờ";
  }
  // fetch ném TypeError cho cả lỗi mạng, CORS và mixed content, không phân biệt được.
  if (err instanceof TypeError) {
    const loopback = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:|\/|$)/i.test(url.trim());
    if (window.location.protocol === "https:" && url.trim().startsWith("http:") && !loopback) {
      return "trang HTTPS bị chặn gọi Ollama qua HTTP";
    }
    return `không kết nối được (Ollama chưa chạy, hoặc CORS: đặt OLLAMA_ORIGINS=${window.location.origin})`;
  }
  return err instanceof Error ? err.message : "lỗi không rõ";
}

export async function listOllamaModels(url: string): Promise<string[]> {
  const res = await fetch(`${baseUrl(url)}/api/tags`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data?.models ?? []).map((m: { name: string }) => m.name);
}

/** Gọi /api/chat dạng stream; onText nhận toàn bộ phần trả lời tích lũy. */
export async function streamOllama(
  cfg: OllamaConfig,
  messages: OllamaMessage[],
  onText: (text: string) => void
): Promise<string> {
  const model = cfg.model.trim() || (await listOllamaModels(cfg.url))[0];
  if (!model) throw new Error("Ollama chưa cài model nào");

  // Hủy nếu im lặng quá 90 giây (không giới hạn tổng thời gian trả lời).
  const ctrl = new AbortController();
  let timer = window.setTimeout(() => ctrl.abort(), 90_000);
  try {
    const res = await fetch(`${baseUrl(cfg.url)}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, stream: true, options: { num_ctx: 8192 } }),
      signal: ctrl.signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(res.status === 404 ? `không tìm thấy model "${model}"` : `HTTP ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ctrl.abort(), 90_000);
      buffer += done ? decoder.decode() + "\n" : decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const part = JSON.parse(line);
        if (part.error) throw new Error(String(part.error));
        if (part.message?.content) {
          text += part.message.content;
          onText(text);
        }
      }
      if (done) break;
    }
    if (!text.trim()) throw new Error("Ollama trả về rỗng");
    return text;
  } finally {
    window.clearTimeout(timer);
  }
}
