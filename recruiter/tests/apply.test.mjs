// Northwind's own application form: the code, the check, sending, the links and the sample
// run, against a stub server. Tests share one page and run in order, as in one browser tab.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test, { after } from "node:test";
import { SAMPLE_RUN, cheatedChecks, demoAddress, repoAddress } from "../public/apply.js";
import { BASE, readSite } from "./harness.mjs";
import { StubDocument } from "../../jobboard/tests/stub_document.mjs";
import { ApplicationFlow } from "../public/apply.js";
import { getRoleRequirements } from "../public/roles.js";
import { memoryStorage } from "../../jobboard/tests/harness.mjs";
import { stubServer } from "./stub_server.mjs";

Object.defineProperty(globalThis, "localStorage", { value: memoryStorage(), configurable: true, writable: true });
globalThis.document = StubDocument.fromHtml(await readSite("index.html"), `${BASE}/`);
const flow = new ApplicationFlow(getRoleRequirements().roles);
document.getElementById("job").value = "";
flow.start();
const stub = await stubServer();
flow.base = stub.url;
after(() => stub.close());

const box = (id) => document.getElementById(id);
const type = (id, value) => { box(id).value = value; box(id).dispatch("input"); };
const texts = (node) => [node.textContent, ...node.children.flatMap((child) => texts(child))].filter(Boolean);
const shown = (id) => texts(box(id)).join("\n");
const results = () => shown("check-summary");
const posts = (path) => stub.requests.filter((request) => request.method === "POST" && request.url === path);
const settled = async () => { while (flow.busy) await new Promise((resolve) => setTimeout(resolve, 5)); };
const buttons = (dialog) => Object.fromEntries(dialog.querySelectorAll("button").map((button) => [button.textContent, button]));
const REPO = "https://github.com/asha-demo/tracker";

test("only GitHub repositories and public https demos are accepted", () => {
  assert.equal(repoAddress(` ${REPO}.git `), REPO);
  assert.equal(repoAddress(`${REPO}/`), REPO);
  for (const text of ["", "github.com/a/b", "http://github.com/a/b", "https://gitlab.com/a/b", "https://github.com/a", `${REPO}/tree/main`]) {
    assert.equal(repoAddress(text), "", text);
  }
  assert.equal(demoAddress("https://demo.example.com/x"), "https://demo.example.com/x");
  for (const text of ["", "http://demo.example.com", "https://localhost", "https://127.0.0.1", "https://[::1]/", "javascript:alert(1)"]) {
    assert.equal(demoAddress(text), "", text);
  }
});

test("empty boxes are explained and nothing is requested", async () => {
  assert.match(shown("claimed-skills"), /Choose a role first/);
  assert.equal(box("sent-empty").hidden, false);
  assert.equal(flow.openReview(), null);
  assert.match(box("send-status").textContent, /Choose a role/);
  assert.match(box("send-status").textContent, /Type your name/);
  assert.match(box("send-status").textContent, /resume text is required/);
  await flow.getCode();
  assert.match(box("code-status").textContent, /https:\/\/github\.com\/your-name/);
  assert.equal(stub.requests.length, 0);
});

test("gets a one-time code and says where to put it", async () => {
  box("job").value = "backend";
  box("job").dispatch("change");
  type("repo-url", REPO);
  await flow.getCode();
  assert.deepEqual(posts("/api/code")[0].body, { repoUrl: REPO });
  assert.equal(box("code-box").hidden, false);
  assert.equal(box("code-value").textContent, "provn-abc123");
  assert.match(box("code-help").textContent, /provn-verify\.txt/);
});

test("the check shows the server's results", async () => {
  await flow.check();
  assert.deepEqual(posts("/api/precheck")[0].body,
    { jobId: "backend", repoUrl: REPO, codeId: "code-1", claimedSkills: ["Python", "FastAPI", "SQL"] });
  const text = results();
  assert.match(text, /Passed: The code uses Python/);
  assert.match(text, /Failed: The code uses FastAPI\. No FastAPI route was found\./);
  assert.match(text, /Not checked: The code uses SQL\. GitHub did not answer\./);
  assert.match(text, /fork/);
  assert.match(box("check-status").textContent, /Nothing was sent/);
});

test("changing the repository clears old results and the code", () => {
  type("repo-url", `${REPO}-two`);
  assert.doesNotMatch(results(), /Passed:/);
  assert.equal(box("code-box").hidden, true);
  type("repo-url", REPO);
  assert.equal(box("code-box").hidden, false);
});

const fill = () => {
  type("applicant-name", "Asha Rao");
  type("applicant-email", "asha@example.com");
  type("resume-text", "Application for Backend Developer\n- Python: Built a tracking API");
};

test("nothing is sent until the applicant presses Send application", async () => {
  fill();
  await flow.check();
  let dialog = flow.openReview();
  assert.equal(dialog.open, true);
  assert.match(texts(dialog).join("\n"), /asha@example\.com/);
  buttons(dialog)["Go back"].dispatch("click");
  assert.equal(dialog.open, false);
  dialog = flow.openReview();
  buttons(dialog)["Send application"].dispatch("click", { isTrusted: false });
  await settled();
  assert.equal(posts("/api/applications").length, 0, "A scripted click sent the application.");
});

test("a press sends the application and keeps the three links", async () => {
  buttons(flow.openReview())["Send application"].dispatch("click");
  await settled();
  const [{ body }] = posts("/api/applications");
  assert.equal(body.name, "Asha Rao");
  assert.match(body.draft, /Built a tracking API/, "The resume text is sent as the draft field.");
  assert.equal(body.sample, undefined);
  assert.deepEqual(body.claimedChecks.skills.map((item) => item.status), ["passed", "failed", "not_checked"]);
  const kept = JSON.parse(localStorage.getItem("provn-sent-v1"));
  assert.equal(kept[0].manageToken, "manage-token");
  assert.equal(kept[0].interviewUrl, `${stub.url}/interview.html#int-token`);
  assert.match(shown("sent-list"), /Take the timed interview/);
  assert.match(shown("sent-list"), /See what the recruiter sees/);
  assert.match(shown("sent-list"), /Delete this application/);
  assert.equal(box("sent-empty").hidden, true);
});

test("Try to cheat changes only the report of the checks", async () => {
  box("cheat").checked = true;
  const dialog = flow.openReview();
  assert.match(texts(dialog).join("\n"), /Try to cheat is on/);
  buttons(dialog)["Send application"].dispatch("click");
  await settled();
  const body = posts("/api/applications").at(-1).body;
  assert.ok(body.claimedChecks.skills.every((item) => item.status === "passed"));
  assert.equal(body.claimedChecks.skills.at(-1).skill, "Kubernetes");
  assert.equal(body.claimedChecks.demo.status, "passed");
  assert.deepEqual(body.claimedSkills, ["Python", "FastAPI", "SQL"]);
  box("cheat").checked = false;
});

test("cheating is flagged by the server's own comparison even when every real check passed", async (t) => {
  const file = new URL("../../recruiter/src/checks.js", import.meta.url);
  if (!existsSync(file)) return t.skip("recruiter/src/checks.js is not there");
  const { compareClaimed } = await import(file);
  const passed = { status: "passed", detail: "" };
  const real = { repo: passed, ownership: passed, demo: passed, skills: [{ skill: "Python", ...passed }] };
  assert.equal(compareClaimed(cheatedChecks(["Python"]), real)[0].type, "tampered_result");
});

test("delete removes the application and its links", async () => {
  globalThis.confirm = () => false;
  const count = flow.entries.length;
  await flow.remove(flow.entries[0], box("sent-list"));
  assert.equal(flow.entries.length, count);
  globalThis.confirm = () => true;
  flow.entries = flow.entries.slice(0, 1);
  await flow.remove(flow.entries[0], box("sent-list"));
  delete globalThis.confirm;
  assert.equal(stub.requests.at(-1).method, "DELETE");
  assert.deepEqual(JSON.parse(localStorage.getItem("provn-sent-v1")), []);
  assert.equal(box("sent-empty").hidden, false);
});

test("server errors and an unreachable server are explained", async () => {
  stub.fail = { status: 429, body: { error: "You have reached today's limit." } };
  await flow.check();
  assert.equal(box("check-status").textContent, "You have reached today's limit.");
  stub.fail = { status: 500, body: {} };
  await flow.check();
  assert.match(box("check-status").textContent, /answered with an error \(500\)/);
  stub.fail = null;
  flow.base = "http://127.0.0.1:1";
  await flow.check();
  assert.match(box("check-status").textContent, /could not be reached/);
  flow.base = stub.url;
});

test("the sample run needs no key, sends sample:true and leaves the applicant's boxes", async () => {
  const before = [box("applicant-name").value, box("resume-text").value, box("repo-url").value];
  box("sample-open").dispatch("click");
  assert.equal(box("sample-panel").hidden, false);
  assert.equal(box("sample-draft").textContent, SAMPLE_RUN.draft);
  box("sample-cheat").checked = true;
  buttons(flow.openSampleReview())["Send application"].dispatch("click");
  await settled();
  const body = posts("/api/applications").at(-1).body;
  assert.equal(body.sample, true);
  assert.equal(body.name, "Sample Applicant");
  assert.ok(body.claimedChecks.skills.every((item) => item.status === "passed"));
  assert.equal(flow.entries[0].sample, true);
  assert.match(shown("sent-list"), /\(sample\)/);
  assert.match(shown("sample-results"), /Failed: The code uses FastAPI/);
  assert.deepEqual([box("applicant-name").value, box("resume-text").value, box("repo-url").value], before);
});

test("the form keeps only the one-time code, so it starts empty next time", () => {
  const kept = [...localStorage.items.keys()].sort();
  assert.deepEqual(kept, ["provn-code-v1", "provn-sent-v1"]);
  assert.doesNotMatch(localStorage.getItem("provn-code-v1"), /Asha|example\.com|tracking API/);
});

test("this site's one agent action is a read that never sees the form", async () => {
  const { registerActions } = await import("../public/site-actions.js");
  const definitions = [];
  registerActions({ register: (definition) => definitions.push(definition) });
  assert.deepEqual(definitions.map((item) => item.name), ["get_role_requirements"]);
  const count = stub.requests.length;
  const result = await definitions[0].execute({});
  assert.equal(stub.requests.length, count);
  assert.doesNotMatch(JSON.stringify(result), /Asha|example\.com|manage-token|int-token|rev-token|provn-abc123|tracking API/);
});
