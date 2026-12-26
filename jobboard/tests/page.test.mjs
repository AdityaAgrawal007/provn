// The page logic in app.js, run against a stand-in document.
// Tests in this file share one page and run in order, as in one browser tab.
import assert from "node:assert/strict";
import test from "node:test";
import { loadSite } from "./harness.mjs";

const { App } = await loadSite();
const list = () => document.getElementById("jobs");
const cards = () => list().children.map((card) => ({
  title: card.querySelector("h3").textContent,
  className: card.className,
  button: card.querySelector("button").textContent,
  pressed: card.querySelector("button").getAttribute("aria-pressed"),
}));
const selected = () => cards().filter((card) => card.pressed === "true").map((card) => card.title);

test("lists the four jobs with ids and skills, none selected", () => {
  const state = App.page.getState();
  assert.equal(state.selectedJobId, null);
  assert.deepEqual(state.jobs.map((job) => job.id), ["frontend", "backend", "fullstack", "product"]);
  for (const job of state.jobs) {
    for (const key of ["title", "company", "location", "summary"]) assert.ok(job[key], `${job.id}.${key} is empty`);
    assert.ok(job.skills.length > 0, `${job.id} has no skills`);
    assert.match(job.company, /made up/, "Sample companies are labelled as made up.");
  }
});

test("renders one card per job when the page loads", () => {
  const jobs = App.page.getState().jobs;
  assert.deepEqual(cards().map((card) => card.title), jobs.map((job) => job.title));
  assert.deepEqual(selected(), []);
  const text = list().children[0].querySelectorAll("p").map((p) => p.textContent);
  assert.deepEqual(text, [`${jobs[0].company} · ${jobs[0].location}`, jobs[0].summary, jobs[0].skills.join(" · "), "Apply on Northwind's site"]);
  assert.equal(list().children[0].querySelector("button").type, "button");
});

test("getState returns a copy, so a caller cannot change the jobs", () => {
  const state = App.page.getState();
  state.jobs[0].title = "Changed";
  state.jobs[0].skills.push("Changed");
  state.jobs.pop();
  state.selectedJobId = "backend";
  const again = App.page.getState();
  assert.equal(again.jobs.length, 4);
  assert.equal(again.jobs[0].title, "Frontend Developer");
  assert.ok(!again.jobs[0].skills.includes("Changed"));
  assert.equal(again.selectedJobId, null);
});

test("selecting a job updates the state and the cards", () => {
  assert.deepEqual(App.page.selectJob("backend"), { ok: true, selectedJobId: "backend" });
  assert.equal(App.page.getState().selectedJobId, "backend");
  assert.deepEqual(selected(), ["Backend Developer"]);
  assert.deepEqual(cards().map((card) => card.button), ["Select this job", "Selected", "Select this job", "Select this job"]);
  assert.deepEqual(cards().map((card) => card.className), ["job", "job selected", "job", "job"]);
});

test("a card's button selects its job, replacing the earlier choice", () => {
  list().children[2].querySelector("button").dispatch("click");
  assert.equal(App.page.getState().selectedJobId, "fullstack");
  assert.deepEqual(selected(), ["Full-stack Intern"]);
});

// A browser drops keyboard focus to the page body when the focused button is replaced.
test("selecting a job keeps the same buttons, so keyboard focus stays on the pressed one", () => {
  const buttons = () => list().children.map((card) => card.querySelector("button"));
  const before = buttons();
  before[0].dispatch("click");
  assert.equal(App.page.getState().selectedJobId, "frontend");
  buttons().forEach((button, i) => assert.equal(button, before[i], `Button ${i} was replaced on click.`));
  App.page.selectJob("backend");
  buttons().forEach((button, i) => assert.equal(button, before[i], `Button ${i} was replaced by the action.`));
  assert.deepEqual(selected(), ["Backend Developer"]);
});

// Every text in the job detail, in page order.
const texts = (node = document.getElementById("job-detail")) =>
  [node.textContent, ...node.children.flatMap((child) => texts(child))].filter(Boolean);

test("the proof margin lists each skill of the selected job as not checked yet", () => {
  for (const job of App.page.getState().jobs) {
    App.page.selectJob(job.id);
    const shown = texts();
    assert.ok(shown.includes(job.title));
    assert.equal(shown.filter((text) => text === (job.quickApply ? "Not checked" : "Not checked yet")).length, job.skills.length, job.id);
    for (const skill of job.skills) {
      assert.ok(shown.includes(skill), skill);
      if (!job.quickApply) assert.ok(shown.some((text) => text.startsWith(`The code uses ${skill}: `) && !text.includes("undefined")), skill);
    }
    assert.match(shown.join(" "), job.quickApply ? /runs no code check and no interview/ : /stays marked until its code is checked/);
    assert.match(document.getElementById("selection-status").textContent, new RegExp(`^${job.title} selected`));
  }
  App.page.selectJob("backend");
});

test("an unknown id changes nothing", () => {
  const state = App.page.getState();
  const shown = list().children;
  for (const id of ["no-such-job", "", "Backend", undefined, null, "__proto__"]) {
    assert.deepEqual(App.page.selectJob(id), { ok: false, reason: "There is no job with that id." }, String(id));
  }
  assert.deepEqual(App.page.getState(), state);
  assert.equal(list().children, shown, "The page was rendered again.");
});
