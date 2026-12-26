// roles.js, the page action and the bridge action. No document exists in this file, as in
// the hidden bridge frame.
import assert from "node:assert/strict";
import test from "node:test";
import { App } from "../../jobboard/public/app.js";
import { ActionRegistry } from "../public/runtime/actions.js";
import { registerActions as registerBridge } from "../public/bridge/bridge-actions.js";
import { getRoleRequirements } from "../public/roles.js";
import { registerActions as registerPage } from "../public/site-actions.js";
import { BASE, JOB_BOARD_ORIGIN, NETWORK_NAME, readSiteJson } from "./harness.mjs";

const scope = { base: BASE, network: NETWORK_NAME };

function definitions(register) {
  const list = [];
  register({ register: (definition) => list.push(definition) });
  return list;
}

test("there is no document here", () => {
  assert.equal(typeof document, "undefined");
});

test("the roles match the job board's Northwind jobs", () => {
  const pick = ({ id, title, location, summary, skills }) => ({ id, title, location, summary, skills });
  assert.deepEqual(getRoleRequirements().roles.map(pick), App.page.getState().jobs.filter((job) => !job.quickApply).map(pick));
  for (const job of App.page.getState().jobs.filter((job) => !job.quickApply)) {
    assert.equal(job.applyUrl, `https://provn-careers.provn-apply.workers.dev/?job=${job.id}#apply`);
  }
});

test("the data says the company is made up and what the site cannot do", () => {
  const data = getRoleRequirements();
  assert.match(data.company, /made-up company/);
  assert.equal(data.status, "Apply with the form on this page. This site checks your code and asks you about it, and a person decides.");
  assert.equal(data.applyUrl, new URL("../public/#apply", import.meta.url).href);
  assert.equal(data.provnUrl, "https://provn-jobs.provn-apply.workers.dev/");
  assert.match(data.requirements.decision, /A human always makes the decision/);
  assert.ok(data.requirements.required.length > 0);
  assert.equal(data.pageUrl, new URL("../public/", import.meta.url).href);
});

test("a caller cannot change the roles", () => {
  const before = getRoleRequirements();
  const data = getRoleRequirements();
  data.roles[0].skills.push("Changed");
  data.roles.pop();
  data.requirements.required.length = 0;
  assert.deepEqual(getRoleRequirements(), before);
});

for (const [kind, register, availability, callerOrigins] of [
  ["page", registerPage, "local-only", []],
  ["bridge", registerBridge, "bridge", [JOB_BOARD_ORIGIN]],
]) {
  test(`the ${kind} script registers one read, ${availability}, that works without a document`, async () => {
    const list = definitions(register);
    assert.deepEqual(list.map((definition) => definition.name), ["get_role_requirements"]);
    const actions = new ActionRegistry();
    register({ register: actions.register.bind(actions, scope) });
    const [entry] = actions.entries.values();
    assert.equal(entry.effect, "read");
    assert.equal(entry.availability, availability);
    assert.deepEqual(entry.callerOrigins, callerOrigins);
    assert.deepEqual(entry.inputSchema, { type: "object", properties: {}, additionalProperties: false });
    const plan = actions.prepare({ kind: "action", action: entry.ref });
    const [receipt] = await actions.execute(plan, async () => true, "test");
    assert.equal(receipt.status, "succeeded");
    assert.deepEqual(receipt.result, getRoleRequirements());
  });
}

test("the built bridge manifest names the bridge script", async () => {
  const bridge = await readSiteJson("bridge/agent-manifest.json");
  assert.equal(bridge.actions.module, "./bridge-actions.js");
  assert.deepEqual(bridge.networks.map((entry) => entry.name), [NETWORK_NAME]);
});
