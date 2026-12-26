// site.js, which starts the assistant, and the assistant's part of index.html.
// runtime/index.js is swapped for a fake boot(), so these tests check what site.js does
// with the runtime, not the runtime itself. Needs Node 22.15 or newer (registerHooks).
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { StubElement } from "../../jobboard/tests/stub_element.mjs";
import { loadPage, readSite } from "./harness.mjs";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "./runtime/index.js" && context.parentURL?.includes("/recruiter/public/site.js")) {
      return { url: "fake:runtime", shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url !== "fake:runtime") return next(url, context);
    return { format: "module", shortCircuit: true, source: "export const boot = (...args) => globalThis.fakeBoot(...args);" };
  },
});

await loadPage();
let runs = 0;

// Run site.js afresh against a fake runtime and report what the page then shows.
async function start(engineFields, boot) {
  const engine = { mockLLM: false, publisherFundedLLM: false, byokKey: "", ...engineFields };
  const calls = [];
  const first = new StubElement("div");
  first.textContent = "runtime's first message";
  document.provide("#ns-msgs .ns-msg.bot", [first]);
  globalThis.fakeBoot = boot || (async (...args) => { calls.push(args); return { engine }; });
  await import(`../public/site.js?run=${++runs}`);
  return { engine, calls, status: document.getElementById("assistant-status").textContent, first: first.textContent };
}

test("boots the runtime into the page's assistant section, from the site's folder", async () => {
  const { calls } = await start({});
  assert.equal(calls.length, 1);
  const [selector, options] = calls[0];
  assert.equal(selector, "#agent-app");
  assert.equal(options.originUrl, new URL("../public/", import.meta.url).href);
  assert.equal(options.sandboxWorkerUrl, new URL("../public/runtime/sandbox-worker.js", import.meta.url).href);
});

test("asks for a key only when the visitor has to supply one", async () => {
  for (const [fields, needsKey] of [
    [{}, true],
    [{ byokKey: "demo" }, true],
    [{ byokKey: "placeholder-not-a-key" }, false],
    [{ publisherFundedLLM: true }, false],
    [{ mockLLM: true }, false],
  ]) {
    const { status, first } = await start(fields);
    const label = JSON.stringify(fields);
    assert.match(status, needsKey ? /Add your own AI key/ : /Assistant connected/, label);
    assert.equal(first, needsKey ? "runtime's first message" : "I can tell you about the open roles and what you need to apply, and ask Provn to fill the form once you approve there.", label);
  }
});

test("passes the consent answer on unchanged and leaves the action-confirm handler", async () => {
  const onActionConfirm = async () => false;
  document.provide("#ns-msgs .ns-consent", []);
  document.provide("#ns-input", []);
  const { engine } = await start({ onConsent: async () => "decline", onActionConfirm });
  assert.equal(await engine.onConsent({}), "decline");
  assert.equal(engine.onActionConfirm, onActionConfirm);
});

test("says so, and keeps the roles shown, when the runtime cannot start", async (t) => {
  const logged = t.mock.method(console, "error", () => {});
  const { status } = await start({}, async () => { throw new Error("boom"); });
  assert.equal(status, "The assistant could not load. You can still use the page directly.");
  assert.equal(logged.mock.callCount(), 1);
  assert.equal(document.getElementById("roles").children.length, 3);
});

test("the assistant section has no template text and says where data goes", async () => {
  const page = await readSite("index.html");
  const section = /<section id="assistant"[\s\S]*?<\/section>/.exec(page)?.[0];
  assert.ok(section, "index.html has no assistant section.");
  assert.ok(!section.includes("TODO") && !page.includes("<Site name>"));
  assert.match(section, /your own AI key/);
  assert.match(section, /go to the AI provider you choose/);
});
