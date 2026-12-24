// agent-platform.js, which moves a Google API key to the header Agent Platform reads.
import assert from "node:assert/strict";
import test from "node:test";
import { useAgentPlatformKeys } from "../public/agent-platform.js";

const CHAT = "https://aiplatform.googleapis.com/v1/projects/example/locations/global/endpoints/openapi/chat/completions";

// Send one request through the wrapper and return what reaches the real fetch.
async function sent(url, authorization) {
  let seen;
  const target = { fetch: async (input, init) => { seen = { input, init }; return "reply"; } };
  useAgentPlatformKeys(target);
  const init = { method: "POST", body: "{}", headers: { "Content-Type": "application/json", Authorization: authorization } };
  assert.equal(await target.fetch(url, init), "reply");
  assert.equal(seen.input, url);
  assert.equal(seen.init.method, "POST");
  assert.equal(seen.init.body, "{}");
  return { headers: new Headers(seen.init.headers), same: seen.init === init };
}

test("an API key goes to Agent Platform in x-goog-api-key, not as a Bearer token", async () => {
  for (const key of ["AQ.not-a-real-key", "AIzaNotARealKey"]) {
    const { headers } = await sent(CHAT, `Bearer ${key}`);
    assert.equal(headers.get("x-goog-api-key"), key);
    assert.equal(headers.has("Authorization"), false);
    assert.equal(headers.get("Content-Type"), "application/json");
  }
});

test("an OAuth access token stays a Bearer token", async () => {
  assert.ok((await sent(CHAT, "Bearer ya29.not-a-real-token")).same);
});

test("requests to every other address are unchanged", async () => {
  for (const url of [
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    "https://aiplatform.googleapis.com.example.com/chat/completions",
    "https://openrouter.ai/api/v1/chat/completions",
  ]) assert.ok((await sent(url, "Bearer AQ.not-a-real-key")).same, url);
});
