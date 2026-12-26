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
    assert.deepEqual(card.children.slice(0, 4).map((child) => child.textContent),
      [role.title, role.location, role.summary, `Required skills: ${role.skills.join(", ")}`]);
    assert.equal(card.children.length, 5);
  });
});

test("says how each role's skills are checked", () => {
  document.getElementById("roles").children.forEach((card, i) => {
    const [heading, list] = card.children[4].children;
    assert.equal(heading.textContent, "How each skill is checked");
    const rows = list.children.map((row) => row.children.map((child) => child.textContent));
    assert.deepEqual(rows.map((row) => row[0]), data.roles[i].skills);
    for (const [skill, how, ...rest] of rows) {
      assert.deepEqual(rest, [], skill);
      assert.match(how, /^Looks for \S/, skill);
      assert.doesNotMatch(how, /undefined/, skill);
    }
  });
});

test("shows what applicants need, who decides and where to apply", () => {
  assert.equal(document.getElementById("company-note").textContent, `${data.company} ${data.status}`);
  assert.deepEqual(texts("needs"),
    [...data.requirements.required, ...data.requirements.optional.map((text) => `Optional: ${text}`)]);
  assert.equal(document.getElementById("later").textContent, data.requirements.later);
  assert.equal(document.getElementById("decision").textContent, data.requirements.decision);
});

test("has its own form, empty, with a required resume text box and no file upload", async () => {
  const page = await readSite("index.html");
  assert.match(page, /<textarea id="resume-text"[^>]* required><\/textarea>/);
  assert.doesNotMatch(page, /type="file"/);
  for (const [tag] of page.matchAll(/<(input|textarea)\b[^>]*>/g)) {
    assert.doesNotMatch(tag, /\svalue=/, tag);
    assert.match(tag, /autocomplete="off"/, tag);
  }
  assert.match(page, /for 30 days\. Your delete link/);
});
