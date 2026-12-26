// Quick apply on the job board: filled from the saved details, submitted only by a person,
// and kept in this browser only.
import assert from "node:assert/strict";
import test from "node:test";
import { loadSite } from "./harness.mjs";

const { App, registerActions } = await loadSite();
const box = (id) => document.getElementById(id);
const type = (id, value) => { box(id).value = value; box(id).dispatch("input"); };
const texts = (node) => [node.textContent, ...node.children.flatMap((child) => texts(child))].filter(Boolean);
const buttons = (dialog) => Object.fromEntries(dialog.querySelectorAll("button").map((button) => [button.textContent, button]));
const kept = () => JSON.parse(localStorage.getItem("provn-quick-v1") || "[]");

test("the form is shown only for the quick apply job, filled from the saved details", () => {
  type("applicant-name", "Asha Rao");
  type("applicant-email", "asha@example.com");
  type("applicant-repo", "https://github.com/asha-demo/tracker");
  type("resume", "- Built pages in HTML and CSS");
  App.page.selectJob("backend");
  assert.equal(box("quick").hidden, true);
  App.page.selectJob("product");
  assert.equal(box("quick").hidden, false);
  assert.equal(box("quick-name").value, "Asha Rao");
  assert.equal(box("quick-email").value, "asha@example.com");
  assert.equal(box("quick-repo").value, "https://github.com/asha-demo/tracker");
  assert.equal(box("quick-resume").value, "- Built pages in HTML and CSS");
});

test("a draft for this job is used, and a draft for another job is not", () => {
  type("draft", "Application for Backend Developer, Northwind Labs (made up)\n- Python");
  assert.equal(box("quick-resume").value, "- Built pages in HTML and CSS");
  type("draft", "Application for Junior Product Engineer, Bluepeak Systems (made up)\n- CSS");
  assert.match(box("quick-resume").value, /Junior Product Engineer/);
});

test("the resume text is required", () => {
  type("quick-resume", " ");
  assert.equal(App.quick.review(), null);
  assert.match(box("quick-status").textContent, /resume text is required/);
  type("quick-resume", "- Built pages in HTML and CSS");
});

test("only a person's press submits, nothing is requested, and the record stays here", (t) => {
  const fetched = t.mock.method(globalThis, "fetch", async () => { throw new Error("Nothing may be sent."); });
  const dialog = App.quick.review();
  assert.match(texts(dialog).join("\n"), /nothing is sent anywhere/);
  buttons(dialog)["Submit application"].dispatch("click", { isTrusted: false });
  assert.deepEqual(kept(), []);
  buttons(dialog)["Submit application"].dispatch("click");
  assert.equal(kept()[0].email, "asha@example.com");
  assert.equal(kept()[0].resume, "- Built pages in HTML and CSS");
  assert.match(box("quick-status").textContent, /Nothing was sent anywhere/);
  assert.equal(fetched.mock.callCount(), 0);
});

test("agents know the job and how to apply, but no action submits or gives contact details", async () => {
  const definitions = [];
  registerActions({ register: (definition) => definitions.push(definition) });
  assert.deepEqual(definitions.map((item) => item.name), ["get_job_board", "select_job", "get_profile", "save_draft"]);
  const results = [];
  for (const { name, execute } of definitions) {
    results.push(await execute(name === "select_job" ? { id: "product" }
      : { jobId: "product", project: "", claims: [{ skill: "CSS", evidence: "Built pages in HTML and CSS" }] }));
  }
  const said = JSON.stringify(results);
  assert.match(said, /Quick apply/);
  assert.match(said, /Only you can submit or send/);
  assert.doesNotMatch(said, /Asha|example\.com|asha-demo/);
  assert.equal(kept().length, 1);
});
