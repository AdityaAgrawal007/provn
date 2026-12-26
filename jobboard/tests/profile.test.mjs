// The resume box and the draft box: what is removed before an agent reads the resume, which
// claims code refuses, and what the page keeps.
import assert from "node:assert/strict";
import test from "node:test";
import { checkClaims, mentions, stripPersonal } from "../public/profile.js";
import { loadSite, readSite } from "./harness.mjs";

const { App, registerActions } = await loadSite();
const box = (id) => document.getElementById(id);

// Every detail here is made up.
test("removes emails, links and phone numbers", () => {
  for (const [text, expected] of [
    ["Mail: asha.rao+jobs@example.co.in", "Mail: [email removed]"],
    ["<asha@example.com>", "<[email removed]>"],
    ["See https://github.com/asha-demo/tracker.", "See [link removed]."],
    ["www.asha-demo.dev and linkedin.com/in/asha-demo", "[link removed] and [link removed]"],
    ["GitHub.com/asha-demo, asha.github.io", "[link removed], [link removed]"],
    ["Phone +91 98765 43210", "Phone [phone removed]"],
    ["+91-98765-43210", "[phone removed]"],
    ["Call 9876543210.", "Call [phone removed]."],
    ["(080) 2345-6789", "[phone removed]"],
    ["+1 (555) 010-0199", "[phone removed]"],
  ]) assert.equal(stripPersonal(text), expected, text);
});

test("leaves technology names, dates and numbers alone", () => {
  for (const text of [
    "Node.js, Vue.js, ASP.NET, Socket.IO, .NET, B.Tech in Computer Science",
    "2019 - 2023", "01/2021 - 03/2023", "2021.06 - 2022.08", "12-05-2022", "CGPA 8.75",
    "Served 1200000 requests, C++ and C#",
  ]) assert.equal(stripPersonal(text), text, text);
});

test("removes the typed name and email, and keeps the number of lines", () => {
  const text = "ASHA RAO\nAsha built it. May I add: results may vary.\nmail asha at home";
  assert.equal(stripPersonal(text, { name: "Asha Rao", email: "" }),
    "[name removed]\n[name removed] built it. May I add: results may vary.\nmail asha at home");
  assert.equal(stripPersonal("x@y.zz", { email: "x@y.zz" }), "[email removed]");
  assert.equal(stripPersonal("9876543210\n9876543211").split("\n").length, 2);
});

test("a skill is a whole word", () => {
  assert.ok(mentions("Reports in PostgreSQL", "SQL"));
  assert.ok(mentions("a NodeJS service", "Node.js"));
  assert.ok(mentions("Used fastapi.", "FastAPI"));
  assert.ok(!mentions("JavaScript only", "Java"));
  assert.ok(!mentions("a NoSQL store", "SQL"));
  assert.ok(!mentions("C++ and C#", "C"));
  assert.ok(!mentions("[email removed]", "email"));
});

const RESUME = [
  "- Built the tracking API in Python for a college project",
  "- I have not used Docker in production",
  "See github.com/asha-demo/tracker for the Python code",
].join("\n");

test("refuses a skill the resume does not mention", () => {
  const { accepted, rejected } = checkClaims(RESUME, [{ skill: "FastAPI", evidence: "Built the tracking API" }]);
  assert.deepEqual(accepted, []);
  assert.deepEqual(rejected, [{ skill: "FastAPI", reason: "Your resume does not mention FastAPI." }]);
});

test("refuses reworded evidence, and a line that does not name the skill", () => {
  const { accepted, rejected } = checkClaims(RESUME, [
    { skill: "Python", evidence: "Led a team building Python services" },
    { skill: "Docker", evidence: "Built the tracking API in Python" },
  ]);
  assert.deepEqual(accepted, []);
  assert.match(rejected[0].reason, /not in your resume word for word/);
  assert.match(rejected[1].reason, /does not mention Docker/);
});

test("an accepted claim carries the whole line, so a cut quote cannot change its meaning", () => {
  const { accepted } = checkClaims(RESUME, [{ skill: "Docker", evidence: "used Docker in production" }]);
  assert.equal(accepted[0].passage, "I have not used Docker in production");
});

test("a quote of the stripped text gets the applicant's own line back", () => {
  const { accepted } = checkClaims(RESUME, [{ skill: "Python", evidence: "See [link removed] for the Python code" }]);
  assert.equal(accepted[0].passage, "See github.com/asha-demo/tracker for the Python code");
});

test("a link cannot be the only mention of a skill", () => {
  const { rejected } = checkClaims("github.com/demo/fastapi-app", [{ skill: "FastAPI", evidence: "[link removed]" }]);
  assert.equal(rejected[0].reason, "Your resume does not mention FastAPI.");
});

// --- the page -----------------------------------------------------------------

test("with an empty resume box there is nothing to draft from", () => {
  const profile = App.desk.getProfile();
  assert.equal(profile.ok, false);
  assert.match(profile.reason, /resume box is empty/);
  assert.equal(App.desk.saveDraft("backend", [{ skill: "Python", evidence: "Python" }]).ok, false);
  assert.equal(box("draft").value, "");
});

test("the agents never get the name or email fields", () => {
  box("resume").value = RESUME;
  box("applicant-name").value = "Zed Quill";
  box("applicant-email").value = "zed@example.com";
  assert.doesNotMatch(JSON.stringify(App.desk.getProfile()), /Zed|Quill|example\.com|asha-demo/);
  const definitions = [];
  registerActions({ register: (definition) => definitions.push(definition) });
  const fields = definitions.flatMap((action) => Object.keys(action.inputSchema.properties));
  assert.deepEqual(fields.filter((key) => /name|email|phone/i.test(key)), []);
});

test("a saved draft lists what was left out, and keeps the draft it replaced", () => {
  box("draft").value = "My own words";
  const result = App.desk.saveDraft("backend", [{ skill: "Python", evidence: "tracking API in Python" }]);
  assert.deepEqual(result.savedSkills, ["Python"]);
  assert.deepEqual(result.missingSkills, ["FastAPI", "SQL"]);
  assert.equal(App.page.getState().selectedJobId, "backend");
  assert.match(box("draft").value, /^Application for Backend Developer/);
  const notes = box("draft-notes").children.map((child) => child.textContent);
  assert.ok(notes.includes("Your resume does not mention FastAPI."));
  box("restore-draft").dispatch("click");
  assert.equal(box("draft").value, "My own words");
});

test("a fully refused save leaves the draft box alone and says why", () => {
  const before = box("draft").value;
  const result = App.desk.saveDraft("backend", [{ skill: "FastAPI", evidence: "FastAPI" }]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /Your resume does not mention FastAPI/);
  assert.equal(box("draft").value, before);
});

test("what is typed is kept in this browser until cleared", () => {
  box("resume").dispatch("input");
  const stored = JSON.parse(localStorage.getItem("provn-application-v1"));
  assert.equal(stored.resume, RESUME);
  globalThis.confirm = () => false;
  box("clear-profile").dispatch("click");
  assert.equal(box("resume").value, RESUME);
  globalThis.confirm = () => true;
  box("clear-profile").dispatch("click");
  for (const id of ["resume", "applicant-name", "applicant-email", "draft"]) assert.equal(box(id).value, "", id);
  assert.equal(localStorage.getItem("provn-application-v1"), null);
});

test("the page says where the resume goes and when anything is sent", async () => {
  const page = await readSite("index.html");
  assert.match(page, /resume text goes to the AI provider you choose/);
  assert.match(page, /best effort/);
  assert.match(page, /its server only when you press Send application there/);
  assert.ok(page.includes(`href="${App.page.getState().careerPage.url}"`));
});
