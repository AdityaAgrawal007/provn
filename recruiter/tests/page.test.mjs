// The career page as app.js draws it, against a stand-in document.
import assert from "node:assert/strict";
import test from "node:test";
import { getRoleRequirements } from "../public/roles.js";
import { loadPage, readSite } from "./harness.mjs";

await loadPage();
const data = getRoleRequirements();
const texts = (id) => document.getElementById(id).children.map((child) => child.textContent);

test("shows one card per role with its location, summary and skills", () => {
  const cards = document.getElementById("roles").children;
  assert.equal(cards.length, 3);
  cards.forEach((card, i) => {
    const role = data.roles[i];
    assert.deepEqual(card.children.map((child) => child.textContent),
      [role.title, role.location, role.summary, `Required skills: ${role.skills.join(", ")}`]);
  });
});

test("shows what applicants need, who decides and that applying is not possible yet", () => {
  assert.equal(document.getElementById("company-note").textContent, `${data.company} ${data.status}`);
  assert.deepEqual(texts("needs"),
    [...data.requirements.required, ...data.requirements.optional.map((text) => `Optional: ${text}`)]);
  assert.equal(document.getElementById("later").textContent, data.requirements.later);
  assert.equal(document.getElementById("decision").textContent, data.requirements.decision);
});

test("has no form to apply with", async () => {
  assert.doesNotMatch(await readSite("index.html"), /<(form|input|textarea)\b/);
});
