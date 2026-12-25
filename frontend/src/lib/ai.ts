// Trợ lý AI: mặc định Cloudflare Worker (VITE_AI_ENDPOINT); Ollama là tùy chọn phụ.
// Ưu tiên: cấu hình lưu từ UI > biến môi trường Vite > mặc định.

export type AiProvider = "cloud" | "ollama";

export interface AiConfig {
  provider: AiProvider;
  endpoint: string; // URL Cloudflare Worker
  url: string; // URL Ollama
  model: string; // model Ollama; để trống = model đầu tiên đã cài
}

export type AiMessage = { role: "user" | "assistant"; content: string };

const CONFIG_KEY = "duy_asset_hub_ai_local_token_cfg"; // chứa "token" để không bị đồng bộ cloud
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

/** Bóc URL khỏi định dạng Markdown `[...](url)`, `<url>` hoặc ngoặc/nháy thừa. */
export function cleanUrl(raw: string): string {
  const s = String(raw ?? "").trim();
  const md = s.match(/\[[^\]]*\]\(\s*([^)\s]+)\s*\)/);
  return (md ? md[1] : s).replace(/^[\s<\["'(]+|[\s>\]"')]+$/g, "");
}

export function loadAiConfig(): AiConfig {
  const base: AiConfig = {
    provider: "cloud",
    endpoint: cleanUrl(env.VITE_AI_ENDPOINT || ""),
    url: env.VITE_OLLAMA_URL || "",
    model: env.VITE_OLLAMA_MODEL || "",
  };
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw);
    // URL rỗng đã lưu không được đè biến môi trường; cấu hình "off" cũ chuyển về online.
    return {
      ...base,
      ...saved,
      provider: saved.provider === "ollama" ? "ollama" : "cloud",
      endpoint: cleanUrl(saved.endpoint || base.endpoint),
      url: cleanUrl(saved.url || base.url),
    };
  } catch {
    return base;
  }
}

export function saveAiConfig(cfg: AiConfig): void {
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  } catch {}
}

const trimUrl = (url: string) => cleanUrl(url).replace(/\/+$/, "");

/** URL của nguồn đang chọn; rỗng nghĩa là chưa cấu hình. */
export const aiUrl = (cfg: AiConfig) => (cfg.provider === "cloud" ? cfg.endpoint : cfg.url).trim();

export function describeAiError(err: unknown): string {
  if (err instanceof DOMException && (err.name === "AbortError" || err.name === "TimeoutError")) return "quá thời gian chờ";
  // fetch ném TypeError cho cả lỗi mạng, CORS và mixed content.
  if (err instanceof TypeError) return "không kết nối được (máy chủ tắt, sai URL hoặc bị CORS)";
  return err instanceof Error ? err.message : "lỗi không rõ";
}

export async function listOllamaModels(url: string): Promise<string[]> {
  const res = await fetch(`${trimUrl(url)}/api/tags`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return (data?.models ?? []).map((m: { name: string }) => m.name);
}

/** Kiểm tra kết nối, trả về tên model đang dùng. */
export async function testAi(cfg: AiConfig): Promise<{ model: string; models: string[] }> {
  if (cfg.provider === "cloud") {
    if (!cfg.endpoint.trim()) throw new Error("chưa nhập URL Worker");
    const res = await fetch(trimUrl(cfg.endpoint), { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(res.status === 403 ? "Worker chưa cho phép domain này" : `HTTP ${res.status}`);
    return { model: String((await res.json())?.model || "").split("/").pop() || "", models: [] };
  }
  if (!aiUrl(cfg)) throw new Error("chưa nhập URL Ollama");
  const models = await listOllamaModels(cfg.url);
  const wanted = cfg.model.trim();
  if (!models.length) throw new Error("Ollama chưa cài model nào");
  if (wanted && !models.includes(wanted) && !models.includes(`${wanted}:latest`)) throw new Error(`chưa cài model "${wanted}"`);
  return { model: wanted || models[0], models };
}

/** Đọc stream theo dòng: SSE của Workers AI hoặc NDJSON của Ollama. */
function parseLine(line: string): string {
  let data = line.trim();
  if (!data || data.startsWith(":") || data.startsWith("event:")) return "";
  if (data.startsWith("data:")) data = data.slice(5).trim();
  if (data === "[DONE]") return "";
  const part = JSON.parse(data);
  if (part.error) throw new Error(String(part.error));
  return part.choices?.[0]?.delta?.content ?? part.response ?? part.message?.content ?? "";
}

export async function streamAi(
  cfg: AiConfig,
  system: string,
  context: string,
  history: AiMessage[],
  onText: (text: string) => void
): Promise<string> {
  let target: string;
  let body: unknown;
  if (cfg.provider === "cloud") {
    if (!cfg.endpoint.trim()) throw new Error("chưa nhập URL Worker");
    target = trimUrl(cfg.endpoint);
    body = { context, messages: history }; // system prompt do Worker quản lý
  } else {
    if (!aiUrl(cfg)) throw new Error("chưa nhập URL Ollama");
    const model = cfg.model.trim() || (await listOllamaModels(cfg.url))[0];
    if (!model) throw new Error("Ollama chưa cài model nào");
    target = `${trimUrl(cfg.url)}/api/chat`;
    body = {
      model,
      messages: [{ role: "system", content: `${system}\n\nDỮ LIỆU:\n${context}` }, ...history],
      stream: true,
      options: { num_ctx: 8192 },
    };
  }

  // Hủy nếu im lặng quá 90 giây.
  const ctrl = new AbortController();
  let timer = window.setTimeout(() => ctrl.abort(), 90_000);
  try {
    const res = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok || !res.body) {
      const detail = await res.json().catch(() => null);
      throw new Error(detail?.error || `HTTP ${res.status}`);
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
        const piece = parseLine(line);
        if (piece) {
          text += piece;
          onText(text);
        }
      }
      if (done) break;
    }
    if (!text.trim()) throw new Error("AI trả về rỗng");
    return text;
  } finally {
    window.clearTimeout(timer);
  }
}
