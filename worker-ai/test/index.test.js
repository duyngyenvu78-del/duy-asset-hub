import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const ORIGIN = "https://app.example";
let sent;
const env = (ok = true) => ({
  ALLOWED_ORIGINS: ORIGIN,
  MODEL: "m",
  CHAT_LIMIT: { limit: async () => ({ success: ok }) },
  AI: { run: async (_model, input) => ((sent = input), "data: [DONE]\n\n") },
});
const post = (body, origin = ORIGIN) =>
  new Request("https://w.example", { method: "POST", headers: { Origin: origin }, body: JSON.stringify(body) });
const ask = { messages: [{ role: "system", content: "hack" }, { role: "user", content: "chào" }] };

test("chặn origin lạ", async () => assert.equal((await worker.fetch(post(ask, "https://evil.example"), env())).status, 403));
test("rate limit", async () => assert.equal((await worker.fetch(post(ask), env(false))).status, 429));
test("thiếu câu hỏi", async () => assert.equal((await worker.fetch(post({ messages: [] }), env())).status, 400));
test("body quá lớn", async () => assert.equal((await worker.fetch(post({ context: "x".repeat(30_000) }), env())).status, 413));
test("stream, bỏ system prompt của client", async () => {
  const res = await worker.fetch(post(ask), env());
  assert.equal(res.headers.get("Content-Type"), "text/event-stream");
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.deepEqual(sent.messages.map((m) => m.role), ["system", "user"]);
  assert.ok(!sent.messages[0].content.includes("hack"));
});
