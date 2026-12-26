// The handoff from a Provn window to Northwind's form: both sides, joined by stand-in
// windows that deliver a message only to the origin it was addressed to.
import assert from "node:assert/strict";
import test from "node:test";
import { listenForFill, provnOrigin } from "../../recruiter/public/fill.js";
import { northwindOrigin, savedDetails, sendToNorthwind, showShare } from "../public/share.js";
import { memoryStorage } from "./harness.mjs";
import { StubDocument } from "./stub_document.mjs";
import { StubElement } from "./stub_element.mjs";

const PROVN = "https://provn-jobs.provn-apply.workers.dev";
const NORTHWIND = "https://provn-careers.provn-apply.workers.dev";

function fakeWindow(origin, opener = null) {
  const listeners = new Set();
  const win = {
    origin, opener, sent: [],
    addEventListener: (type, fn) => listeners.add(fn),
    removeEventListener: (type, fn) => listeners.delete(fn),
    receive: (event) => [...listeners].forEach((fn) => fn(event)),
    // What another window holds: postMessage, with the sender named by `from`.
    seenBy: (from) => {
      win.proxies ||= new Map();
      if (!win.proxies.has(from)) {
        win.proxies.set(from, {
          get opener() { return win.opener?.seenBy(from) ?? null; },
          postMessage(data, targetOrigin) {
            from.sent.push({ data: structuredClone(data), targetOrigin });
            if (targetOrigin !== win.origin) return;
            queueMicrotask(() => win.receive({ data: structuredClone(data), origin: from.origin, source: from.seenBy(win) }));
          },
        });
      }
      return win.proxies.get(from);
    },
  };
  return win;
}

// A Northwind page and a window it opened, on the given origins.
function pair({ openerOrigin = NORTHWIND, popupOrigin = PROVN } = {}) {
  const page = fakeWindow(openerOrigin);
  const popup = fakeWindow(popupOrigin, page);
  const realOpener = page.seenBy(popup);
  popup.opener = realOpener;
  // The page's view of popup.opener must be the page itself.
  const view = popup.seenBy(page);
  Object.defineProperty(view, "opener", { get: () => page });
  const filled = [];
  listenForFill(page, { origin: PROVN, onFields: (fields) => filled.push(fields), nonce: () => "n1" });
  return { page, popup, filled };
}

const FIELDS = { name: "Asha Rao", email: "asha@example.com", resume: "Built an API" };

test("each side names the other's exact origin, local or live", () => {
  assert.equal(northwindOrigin({ hostname: "provn-jobs.provn-apply.workers.dev" }), NORTHWIND);
  assert.equal(provnOrigin({ hostname: "provn-careers.provn-apply.workers.dev" }), PROVN);
  assert.equal(northwindOrigin({ hostname: "localhost" }), "http://localhost:8787");
  assert.equal(provnOrigin({ hostname: "localhost" }), "http://localhost:8080");
});

test("the details reach Northwind's page, addressed to it alone", async () => {
  const { popup, filled } = pair();
  await sendToNorthwind(FIELDS, { win: popup, origin: NORTHWIND });
  assert.deepEqual(filled, [FIELDS]);
  assert.ok(popup.sent.every((message) => message.targetOrigin === NORTHWIND));
});

test("a window opened by any other site gets nothing", async () => {
  const { popup, filled } = pair({ openerOrigin: "https://evil.example" });
  await assert.rejects(sendToNorthwind(FIELDS, { win: popup, origin: NORTHWIND, timeoutMs: 20 }), /nothing was filled/);
  assert.deepEqual(filled, []);
  assert.doesNotMatch(JSON.stringify(popup.sent), /Asha/);
});

test("the share side ignores an accept from another origin or window", async () => {
  const opener = { postMessage: (data) => sent.push(data) };
  const sent = [];
  const win = fakeWindow(PROVN, opener);
  const waiting = sendToNorthwind(FIELDS, { win, origin: NORTHWIND, timeoutMs: 30 });
  const data = { protocol: "provn-fill-v1", type: "accept", nonce: "n1" };
  win.receive({ data, origin: "https://evil.example", source: opener });
  win.receive({ data, origin: NORTHWIND, source: {} });
  await assert.rejects(waiting);
  assert.deepEqual(sent.map((message) => message.type), ["offer"]);
});

test("Northwind ignores another origin, a window it did not open, and fields with no offer", () => {
  const page = fakeWindow(NORTHWIND);
  const filled = [];
  const replies = [];
  listenForFill(page, { origin: PROVN, onFields: (fields) => filled.push(fields), nonce: () => "n1" });
  const source = (opener) => ({ opener, postMessage: (data) => replies.push(data) });
  const mine = source(page);
  const message = (type, extra = {}) => ({ protocol: "provn-fill-v1", type, ...extra });
  const fields = message("fields", { nonce: "n1", fields: FIELDS });
  page.receive({ data: message("offer"), origin: "https://evil.example", source: mine });
  page.receive({ data: message("offer"), origin: PROVN, source: source(null) });
  page.receive({ data: message("offer"), origin: PROVN, source: null });
  page.receive({ data: fields, origin: PROVN, source: mine });
  assert.deepEqual([filled, replies], [[], []]);
  page.receive({ data: message("offer"), origin: PROVN, source: mine });
  page.receive({ data: fields, origin: PROVN, source: source(page) });
  page.receive({ data: message("fields", { nonce: "other", fields: FIELDS }), origin: PROVN, source: mine });
  assert.deepEqual(filled, []);
  page.receive({ data: message("fields", { nonce: "n1", fields: { ...FIELDS, draft: "x", name: 5 } }), origin: PROVN, source: mine });
  assert.deepEqual(filled, [{ email: FIELDS.email, resume: FIELDS.resume }], "Only known text fields are filled.");
});

const storage = () => {
  const store = memoryStorage();
  store.setItem("provn-application-v1", JSON.stringify({ "applicant-name": "Asha Rao", "applicant-email": "asha@example.com",
    "applicant-repo": "", resume: "The whole resume", draft: "The tailored draft" }));
  return store;
};

test("the draft is shared as the resume text, else the resume box, and empty values are left out", () => {
  assert.deepEqual(savedDetails(storage()).fields, { name: "Asha Rao", email: "asha@example.com", resume: "The tailored draft" });
  assert.deepEqual(savedDetails(memoryStorage()).fields, {});
});

test("the share window lists what goes, and only a person's press shares it", async () => {
  const { popup, filled } = pair();
  const root = new StubElement("main");
  const doc = new StubDocument();
  const done = showShare(root, { win: popup, doc, origin: NORTHWIND, storage: storage() });
  const texts = (node) => [node.textContent, ...node.children.flatMap((child) => texts(child))].filter(Boolean);
  const shown = texts(root).join("\n");
  for (const value of ["Asha Rao", "asha@example.com", "The tailored draft", "provn-careers.provn-apply.workers.dev"]) {
    assert.ok(shown.includes(value), value);
  }
  assert.ok(!shown.includes("The whole resume"));
  const share = root.querySelectorAll("button").find((button) => button.textContent === "Share with Northwind");
  share.dispatch("click", { isTrusted: false });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(popup.sent, []);
  share.dispatch("click");
  assert.equal(await done, true);
  assert.equal(filled.length, 1);
});
