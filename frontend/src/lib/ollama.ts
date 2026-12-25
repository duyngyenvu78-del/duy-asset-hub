// Kết nối Ollama cục bộ. Ưu tiên: cấu hình lưu từ UI > biến môi trường Vite > mặc định.

export interface OllamaConfig {
  enabled: boolean;
  url: string;
  model: string; // để trống = tự lấy model đầu tiên đã cài
}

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

export async function askOllama(
  cfg: OllamaConfig,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>
): Promise<string> {
  const url = cfg.url.trim().replace(/\/+$/, "");
  const signal = AbortSignal.timeout(90_000);
  let model = cfg.model.trim();

  if (!model) {
    const tags = await fetch(`${url}/api/tags`, { signal });
    if (!tags.ok) throw new Error(`HTTP ${tags.status}`);
    model = (await tags.json())?.models?.[0]?.name || "";
    if (!model) throw new Error("Ollama chưa cài model nào");
  }

  const res = await fetch(`${url}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, stream: false }),
    signal,
  });
  if (!res.ok) throw new Error(res.status === 404 ? `không tìm thấy model "${model}"` : `HTTP ${res.status}`);
  const text = String((await res.json())?.message?.content || "").trim();
  if (!text) throw new Error("Ollama trả về rỗng");
  return text;
}
