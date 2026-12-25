import { createClient } from "@supabase/supabase-js";

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const SUPABASE_URL = rawUrl.startsWith("https://") && !rawUrl.includes(" ") ? rawUrl : "https://upmfaoetlzfbokqrwexa.supabase.co";
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "sb_publishable_KThYO5t3Pn9OuL0zPOaIXQ_IV3Hf-OJ";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const LOCAL_ONLY_KEYS = new Set([
  "duy_asset_hub_current_user_v1",
  "currentUser",
  "authUser",
  "user",
  "sessionUser",
  "duy_asset_hub_user",
  "duy_hub_auth",
  "duy_hub_user",
  "duy_hub_role",
  "access",
  "refresh",
  "access_token",
  "refresh_token",
]);

function isSharedDataKey(key: string): boolean {
  if (!key || LOCAL_ONLY_KEYS.has(key)) return false;
  if (key.toLowerCase().includes("remember") || key.toLowerCase().includes("token")) {
    return false;
  }
  return (
    key.startsWith("duy_") ||
    key.includes("asset") ||
    key.includes("account") ||
    key.includes("log") ||
    key.includes("scan") ||
    key.includes("receipt") ||
    key.includes("handover") ||
    key.includes("maint")
  );
}

let isApplyingRemote = false;
const pushTimers = new Map<string, number>();
let initialCloudSyncStatus: "loading" | "ready" = "loading";

export function getInitialCloudSyncStatus(): "loading" | "ready" {
  return initialCloudSyncStatus;
}

function schedulePushToCloud(key: string, rawValue: string) {
  if (isApplyingRemote || !isSharedDataKey(key)) return;
  const oldTimer = pushTimers.get(key);
  if (oldTimer) window.clearTimeout(oldTimer);

  const timer = window.setTimeout(async () => {
    try {
      const parsed = JSON.parse(rawValue);
      await supabase.from("app_state").upsert(
        {
          key,
          data: parsed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );
    } catch {
      // Bỏ qua nếu dữ liệu không phải JSON hợp lệ hoặc tạm mất mạng
    }
  }, 250);

  pushTimers.set(key, timer);
}

export async function initCloudSync(): Promise<void> {
  initialCloudSyncStatus = "loading";
  if (typeof window === "undefined") {
    initialCloudSyncStatus = "ready";
    return;
  }

  const origSetItem = window.localStorage.setItem.bind(window.localStorage);
  window.localStorage.setItem = (key: string, value: string) => {
    origSetItem(key, value);
    schedulePushToCloud(key, value);
  };

  try {
    const { data, error } = await supabase.from("app_state").select("key, data");
    if (!error && Array.isArray(data)) {
      const remoteKeys = new Set<string>();
      isApplyingRemote = true;
      for (const row of data) {
        if (row?.key && isSharedDataKey(row.key)) {
          remoteKeys.add(row.key);
          window.clearTimeout(pushTimers.get(row.key));
          const next = JSON.stringify(row.data);
          if (window.localStorage.getItem(row.key) !== next) {
            origSetItem(row.key, next);
            // Báo giao diện nạp lại nếu dữ liệu về sau khi đã vẽ.
            window.dispatchEvent(new StorageEvent("storage", { key: row.key, newValue: next }));
          }
        }
      }
      isApplyingRemote = false;

      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && isSharedDataKey(k) && !remoteKeys.has(k)) {
          const val = window.localStorage.getItem(k);
          if (val) schedulePushToCloud(k, val);
        }
      }
    }
  } catch {
    isApplyingRemote = false;
  } finally {
    initialCloudSyncStatus = "ready";
    window.dispatchEvent(new Event("duy-initial-cloud-sync-ready"));
  }

  supabase
    .channel("duy-asset-hub-sync")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "app_state" },
      (payload) => {
        const row = (payload.new || payload.old) as { key?: string; data?: unknown };
        if (!row?.key || !isSharedDataKey(row.key) || payload.eventType === "DELETE") {
          return;
        }
        const nextStr = JSON.stringify(row.data);
        const curStr = window.localStorage.getItem(row.key);
        if (curStr !== nextStr) {
          isApplyingRemote = true;
          origSetItem(row.key, nextStr);
          isApplyingRemote = false;
          window.dispatchEvent(
            new StorageEvent("storage", {
              key: row.key,
              newValue: nextStr,
            })
          );
        }
      }
    )
    .subscribe();
}
