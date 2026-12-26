// The interview and review pages, run against a stand-in document and a stub API that
// follows docs/api-contract.md. A browser is not used here.
import assert from "node:assert/strict";
import test from "node:test";
import { StubDocument } from "../../jobboard/tests/stub_document.mjs";
import { formatTime, secondsLeft, startInterview } from "../public/interview.js";
import { formatSeconds, safeUrl, startReview } from "../public/review.js";
import { readSite } from "./harness.mjs";

const SHOWN = Date.parse("2026-12-26T10:00:00Z");
const HOSTILE = "<img src=x onerror=alert(1)>";
const flush = () => new Promise((resolve) => setImmediate(resolve));
const reply = (data, status = 200, date = new Date(SHOWN).toUTCString()) => ({
  ok: status < 400, status, json: async () => data, headers: { get: () => date },
});
const textOf = (node) => [node.textContent, ...(node.children ?? []).map(textOf)].filter(Boolean).join(" ");
const find = (node, tag) => node.querySelectorAll(tag);

async function page(name) {
  return StubDocument.fromHtml(await readSite(name));
}

function storageStub() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
}

function interviewApi({ total = 2, status = "ready" } = {}) {
  const api = { answers: [], calls: [], position: 0, failNext: null };
  api.fetch = async (url, options) => {
    api.calls.push(`${options.method} ${url}`);
    if (api.failNext) {
      const error = api.failNext;
      api.failNext = null;
      return reply({ error }, 429);
    }
    if (url.endsWith("/next")) {
      if (api.answers.length >= total) return reply({ done: true });
      api.position = api.answers.length + 1;
      return reply({
        done: false, position: api.position, total, prompt: `Why ${api.position}?`, file: "src/app.py",
        snippet: HOSTILE, secondsAllowed: 180, shownAt: new Date(SHOWN).toISOString(),
      });
    }
    if (url.endsWith("/answer")) {
      api.answers.push(JSON.parse(options.body));
      return reply({ ok: true, late: true, fast: false });
    }
    return reply({ status: api.answers.length >= total ? "done" : status, total, answered: api.answers.length });
  };
  return api;
}

async function interview(options = {}) {
  const doc = options.doc ?? await page("interview.html");
  const api = options.api ?? interviewApi(options);
  const clock = { time: 5000 }; // A device clock that is far off.
  const timers = [];
  const win = { handlers: {}, addEventListener(name, fn) { this.handlers[name] = fn; } };
  await startInterview({
    doc, api, win, token: options.token ?? "tok/en", fetch: api.fetch, storage: options.storage ?? storageStub(),
    now: () => clock.time, every: (fn) => timers.push(fn), stop: () => {},
  });
  const $ = (id) => doc.getElementById(id);
  const click = async (id) => { $(id).dispatch("click"); await flush(); };
  const send = async () => { $("answer-form").dispatch("submit"); await flush(); };
  const hide = () => { doc.visibilityState = "hidden"; doc.body.dispatch("visibilitychange"); };
  const passes = (seconds) => { clock.time += seconds * 1000; timers.at(-1)(); };
  return { doc, api, win, $, click, send, hide, passes };
}

test("the interview explains the rules and asks for no question before Start", async () => {
  const { $, api } = await interview();
  assert.equal($("intro").hidden, false);
  assert.equal($("question").hidden, true);
  assert.match($("rule-count").textContent, /2 questions/);
  assert.deepEqual(api.calls, ["GET /api/interview/tok%2Fen"]);
  const html = await readSite("interview.html");
  assert.match(html, /leave this tab/);
  assert.match(html, /not tamper-proof/);
  assert.match(html, /A person reads your answers and decides/);
});

test("shows one question as plain text and counts down by the server's clock", async () => {
  const { $, click, passes } = await interview();
  await click("start");
  assert.equal($("question").hidden, false);
  assert.equal($("question-heading").textContent, "Question 1 of 2");
  assert.equal($("snippet").textContent, HOSTILE);
  assert.equal($("snippet").children.length, 0);
  assert.equal($("timer").textContent, "3:00 left");
  passes(125);
  assert.equal($("timer").textContent, "0:55 left");
  assert.match($("time-note").textContent, /1 minute/);
  passes(60);
  assert.equal($("timer").textContent, "Time is up");
  assert.match($("time-note").textContent, /marked late/);
});

test("counts tab switches and pastes while a question is open, says so and sends them", async () => {
  const { $, api, doc, click, send, hide } = await interview();
  doc.body.dispatch("paste"); // Before the start: not counted.
  await click("start");
  doc.body.dispatch("paste");
  doc.body.dispatch("drop");
  hide();
  assert.match($("counts").textContent, /1 time you left this tab, 2 pastes\. The reviewer sees this/);
  $("answer").value = "Because.";
  await send();
  assert.deepEqual(api.answers[0], { position: 1, answer: "Because.", warnings: { tabSwitches: 1, pastes: 2 } });
  assert.equal($("between").hidden, false);
  assert.equal($("question").hidden, true);
  assert.match($("sent-note").textContent, /marked as late/);
  hide(); // Between questions: not counted.
  await click("next");
  assert.match($("counts").textContent, /0 times you left this tab, 0 pastes/);
  assert.equal($("answer").value, "");
  $("answer").value = "Second.";
  await send();
  assert.equal($("done").hidden, false);
});

test("a reload keeps the answer and counts, and is not counted as leaving the tab", async () => {
  const storage = storageStub();
  const api = interviewApi();
  const first = await interview({ storage, api });
  await first.click("start");
  first.doc.body.dispatch("paste");
  first.$("answer").value = "Half written";
  first.$("answer").dispatch("input");
  first.win.handlers.pagehide();
  first.hide();
  const second = await interview({ storage, api });
  await second.click("start");
  assert.equal(second.$("answer").value, "Half written");
  assert.match(second.$("counts").textContent, /0 times you left this tab, 1 paste\./);
});

test("an empty answer needs a second press", async () => {
  const { api, click, send } = await interview();
  await click("start");
  await send();
  assert.equal(api.answers.length, 0);
  await send();
  assert.equal(api.answers.length, 1);
});

test("shows the server's error, keeps the answer and can try again", async () => {
  const { $, api, click, send } = await interview();
  api.failNext = "Too many requests today.";
  await click("start");
  assert.equal($("error").textContent, "Too many requests today.");
  assert.equal($("retry").hidden, false);
  await click("retry");
  assert.equal($("question").hidden, false);
  api.failNext = "The server is busy.";
  $("answer").value = "Kept";
  await send();
  assert.equal($("error").textContent, "The server is busy. Your answer is still here.");
  assert.equal($("answer").value, "Kept");
  assert.equal($("send").disabled, false);
});

test("a finished interview shows no questions, and a link without a token calls nothing", async () => {
  const done = await interview({ status: "done" });
  assert.equal(done.$("done").hidden, false);
  assert.equal(done.$("intro").hidden, true);
  const none = await interview({ token: "" });
  assert.deepEqual(none.api.calls, []);
  assert.match(none.$("error").textContent, /no interview code/);
});

test("time helpers", () => {
  assert.equal(formatTime(179.2), "3:00");
  assert.equal(formatTime(-4), "0:00");
  assert.equal(secondsLeft(SHOWN, 180, SHOWN + 30000), 150);
  assert.equal(secondsLeft(new Date(SHOWN).toISOString(), 180, SHOWN + 999000), 0);
  assert.equal(secondsLeft("unknown", 180, SHOWN), 180);
  assert.equal(formatSeconds(45), "45 s");
  assert.equal(formatSeconds(125), "2 min 5 s");
});

const check = (status, detail = "") => ({ status, detail });
function reviewData(changes = {}) {
  return {
    application: {
      jobId: "backend", name: HOSTILE, email: "sample@example.com", draft: "I built it.",
      repoUrl: "https://github.com/sample/repo", demoUrl: "javascript:alert(1)", createdAt: new Date(SHOWN).toISOString(), sample: true,
    },
    checks: { repo: check("passed"), ownership: check("failed", "No code file."), skills: [{ skill: "Python", ...check("passed") }], demo: check("not_checked"), warnings: ["The repository is a fork."] },
    claimedChecks: { repo: check("passed"), ownership: check("passed"), skills: [], demo: check("not_checked"), warnings: [] },
    flags: [{ type: "paste", detail: "1 paste on question 1." }, { type: "tampered_result", detail: "Ownership was claimed as passed." }],
    questions: [
      { position: 1, prompt: "Why?", file: "app.py", snippet: "x = 1", answer: "Because.", seconds: 200, late: true, warnings: { tabSwitches: 2, pastes: 1 } },
      { position: 2, prompt: "How?", file: "app.py", snippet: "y = 2", answer: null, seconds: null, late: false, warnings: null },
    ],
    decision: null, note: "",
    ...changes,
  };
}

async function review(data = reviewData(), { token = "abc", postStatus = 200 } = {}) {
  const doc = await page("review.html");
  const posts = [];
  const calls = [];
  await startReview({
    doc, token,
    fetch: async (url, options) => {
      calls.push(url);
      if (options.method !== "POST") return reply(data);
      posts.push(JSON.parse(options.body));
      return postStatus === 200 ? reply({ ok: true }) : reply({ error: "Try later." }, postStatus);
    },
  });
  const $ = (id) => doc.getElementById(id);
  const save = async () => { $("decision-form").dispatch("submit"); await flush(); };
  return { doc, $, posts, calls, save };
}

test("labels a sample, puts a tampered result first and lists the other flags", async () => {
  const { $, doc, calls } = await review();
  assert.deepEqual(calls, ["/api/review/abc"]);
  assert.equal($("sample").hidden, false);
  assert.match(doc.title, /^Sample/);
  assert.equal($("tampered").hidden, false);
  assert.equal(textOf($("tampered-list")), "Ownership was claimed as passed.");
  assert.match(textOf($("flags").children[0]), /^Results do not match/);
  assert.match(textOf($("flags").children[1]), /Pasted text 1 paste/);
});

test("shows the application and checks as text, with no unsafe links", async () => {
  const { $ } = await review();
  const details = textOf($("details"));
  assert.ok(details.includes(HOSTILE));
  assert.ok(details.includes("Backend Developer"));
  assert.deepEqual(find($("details"), "a").map((a) => a.href), ["https://github.com/sample/repo"]);
  assert.match(textOf($("checks")), /Ownership code Failed No code file\. The applicant's copy said: Passed/);
  assert.match(textOf($("checks")), /Skill: Python Passed/);
  assert.match(textOf($("checks")), /Live demo Not checked/);
  assert.match(textOf($("checks")), /The repository is a fork\./);
  assert.equal(safeUrl("data:text/html,x"), null);
});

test("shows answers with their timing and shows no score", async () => {
  const { $ } = await review();
  const [first, second] = $("answers").children.map(textOf);
  assert.match(first, /Because\. Took 3 min 20 s · Late · Left the tab: 2 · Pastes: 1/);
  assert.match(second, /Not answered yet\./);
  assert.doesNotMatch(second, /Took/);
  for (const id of ["flags", "checks", "answers"]) assert.doesNotMatch(textOf($(id)), /score|\d+%|out of/i, id);
});

test("hides the sample label and tampered block for a real, clean application", async () => {
  const data = reviewData({ flags: [] });
  data.application.sample = false;
  const { $ } = await review(data);
  assert.equal($("sample").hidden, true);
  assert.equal($("tampered").hidden, true);
  assert.match(textOf($("flags")), /No flags/);
});

test("saves the person's decision and note, and says when it could not", async () => {
  const ok = await review(reviewData({ decision: "shortlist", note: "Ask about SQL." }));
  assert.equal(ok.$("decide-shortlist").checked, true);
  assert.equal(ok.$("note").value, "Ask about SQL.");
  await ok.save();
  assert.deepEqual(ok.posts, [{ decision: "shortlist", note: "Ask about SQL." }]);
  assert.equal(ok.$("saved").textContent, "Saved: Shortlist.");
  const failed = await review(reviewData(), { postStatus: 500 });
  await failed.save();
  assert.deepEqual(failed.posts, [{ decision: null, note: "" }]);
  assert.equal(failed.$("saved").textContent, "Not saved. Try later.");
});

test("a review link without a token calls nothing", async () => {
  const { $, calls } = await review(reviewData(), { token: "" });
  assert.deepEqual(calls, []);
  assert.equal($("review").hidden, true);
  assert.match($("error").textContent, /no review code/);
});

test("both pages load scripts and styles from this site only, with nothing inline", async () => {
  for (const name of ["interview.html", "review.html"]) {
    const html = await readSite(name);
    assert.match(html, /default-src 'self'; script-src 'self'; style-src 'self';/, name);
    for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) assert.match(tag, /\ssrc="/, name);
    assert.doesNotMatch(html, /<style|\sstyle=|\son[a-z]+=/, name);
    // "no-referrer" makes a browser send "Origin: null" on POST, which the API refuses.
    assert.doesNotMatch(html, /no-referrer"/, name);
  }
  for (const name of ["interview.js", "review.js"]) {
    assert.doesNotMatch(await readSite(name), /innerHTML|outerHTML|insertAdjacentHTML|eval\(/, name);
  }
});
