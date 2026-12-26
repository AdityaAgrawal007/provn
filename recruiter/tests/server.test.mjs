// The recruiter API with node:sqlite standing in for D1 and stubs for the checks and
// questions. No network, GitHub or model is used.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { createWorker } from "../src/worker.js";

const SITE = "https://careers.example";
const BOARD = "https://jobs.example";
const REPO = "https://github.com/someone/project";
const DAY = 24 * 60 * 60 * 1000;

function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  const prepare = (sql) => {
    let values = [];
    const statement = {
      bind: (...args) => ((values = args), statement),
      first: async () => db.prepare(sql).get(...values) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...values) }),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
    };
    return statement;
  };
  return { prepare, batch: async (statements) => Promise.all(statements.map((each) => each.run())), db };
}

const passing = () => ({
  repo: { status: "passed", detail: "" },
  ownership: { status: "passed", detail: "" },
  skills: [{ skill: "Python", status: "passed", detail: "" }],
  demo: { status: "not_checked", detail: "" },
  warnings: [],
});

const sampleFetch = async () => new Response("{}");

function setup({ results = passing(), env: extra = {} } = {}) {
  const state = { time: Date.parse("2026-12-26T12:00:00Z"), checks: [] };
  const env = { DB: d1(), ALLOWED_ORIGIN: BOARD, ...extra };
  const worker = createWorker({
    now: () => state.time,
    runChecks: async (input, options) => {
      state.checks.push({ input, options });
      return { results, files: [{ path: "app.py", content: "print(1)" }] };
    },
    compareClaimed: async (claimed, actual) =>
      JSON.stringify(claimed) === JSON.stringify(actual) ? [] : [{ type: "tampered_result", detail: "Differs." }],
    makeQuestions: () => [1, 2].map((n) => ({ prompt: `Question ${n}?`, file: "app.py", snippet: "print(1)" })),
    sample: async () => ({
      application: { repoUrl: "https://github.com/sample/repo", claimedSkills: ["Python"] },
      code: "sample-code",
      fetch: sampleFetch,
    }),
  });
  async function call(method, path, body, headers = {}) {
    const response = await worker.fetch(new Request(SITE + path, {
      method,
      headers: { origin: BOARD, ...headers },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    }), env);
    return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
  }
  async function submit(extraBody = {}) {
    const { body: { codeId } } = await call("POST", "/api/code", { repoUrl: REPO });
    const reply = await call("POST", "/api/applications", {
      jobId: "backend", name: "Test Person", email: "test@example.com", draft: "A draft.",
      repoUrl: REPO, codeId, claimedSkills: ["Python"], ...extraBody,
    });
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    const token = (url) => new URL(url).hash.slice(1);
    return { ...reply.body, interview: token(reply.body.interviewUrl), review: token(reply.body.reviewUrl) };
  }
  const rows = (table) => env.DB.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
  return { worker, env, state, call, submit, rows };
}

test("a code is issued, checked against its repository, and expires", async () => {
  const { call, state } = setup({ env: { GITHUB_TOKEN: "placeholder" } });
  const { body } = await call("POST", "/api/code", { repoUrl: `${REPO}.git` });
  assert.equal(body.file, "provn-verify.txt");
  assert.equal(body.expiresAt, new Date(state.time + DAY).toISOString());
  const request = { jobId: "backend", repoUrl: REPO, codeId: body.codeId, claimedSkills: ["Python"] };
  const reply = await call("POST", "/api/precheck", request);
  assert.deepEqual(reply.body, { results: passing() });
  assert.deepEqual(state.checks[0].input, { repoUrl: REPO, code: body.code, claimedSkills: ["Python"], demoUrl: undefined });
  assert.equal(state.checks[0].options.githubToken, "placeholder");
  assert.equal((await call("POST", "/api/precheck", { ...request, repoUrl: `${REPO}-other` })).status, 400);
  state.time += DAY;
  assert.equal((await call("POST", "/api/precheck", request)).status, 400);
});

test("bad input is refused with a sentence", async () => {
  const { call } = setup();
  for (const repoUrl of ["http://github.com/a/b", "https://gitlab.com/a/b", `${REPO}/tree/main`, "https://github.com/a/.."]) {
    assert.equal((await call("POST", "/api/code", { repoUrl })).status, 400, repoUrl);
  }
  const base = { jobId: "backend", repoUrl: REPO, codeId: "x", claimedSkills: [] };
  for (const demoUrl of ["http://demo.example.com", "https://127.0.0.1/", "https://2130706433/", "https://[::1]/", "https://localhost/", "https://a.localhost./"]) {
    const reply = await call("POST", "/api/precheck", { ...base, demoUrl });
    assert.match(reply.body.error, /demo address/, demoUrl);
  }
  assert.equal((await call("POST", "/api/precheck", { ...base, jobId: "ceo" })).status, 400);
  assert.equal((await call("POST", "/api/code", "not json")).status, 400);
  assert.equal((await call("POST", "/api/code", { repoUrl: "x".repeat(70000) })).status, 413);
  assert.equal((await call("GET", "/api/code")).status, 405);
  assert.equal((await call("GET", "/api/nothing")).status, 404);
  assert.equal((await call("GET", `/api/review/${"a".repeat(43)}`)).status, 404);
});

test("only the job board and the site's own pages may call the API", async () => {
  const { call, rows } = setup();
  const preflight = await call("OPTIONS", "/api/applications");
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), BOARD);
  assert.match(preflight.headers.get("access-control-allow-methods"), /DELETE/);
  assert.equal((await call("POST", "/api/code", { repoUrl: REPO }, { origin: SITE })).status, 200);
  const other = await call("POST", "/api/code", { repoUrl: REPO }, { origin: "https://evil.example" });
  assert.equal(other.status, 403);
  assert.equal(other.headers.get("access-control-allow-origin"), null);
  assert.equal(rows("codes"), 1);
});

test("each visitor has a daily limit", async () => {
  const { call, state } = setup();
  const ask = (ip) => call("POST", "/api/code", { repoUrl: REPO }, { "cf-connecting-ip": ip });
  for (let n = 0; n < 20; n++) assert.equal((await ask("192.0.2.1")).status, 200);
  assert.equal((await ask("192.0.2.1")).status, 429);
  assert.equal((await ask("192.0.2.2")).status, 200);
  state.time += DAY;
  assert.equal((await ask("192.0.2.1")).status, 200);
});

test("an application is checked again, and what the browser claimed is flagged", async () => {
  const results = { ...passing(), ownership: { status: "failed", detail: "No code file." } };
  const { call, submit, env } = setup({ results });
  const made = await submit({ claimedChecks: passing() });
  assert.match(made.interviewUrl, /^https:\/\/careers\.example\/interview\.html#[\w-]{43}$/);
  assert.match(made.reviewUrl, /^https:\/\/careers\.example\/review\.html#[\w-]{43}$/);
  const { body } = await call("GET", `/api/review/${made.review}`);
  assert.deepEqual(body.checks, results);
  const kept = passing();
  for (const check of [kept.repo, kept.ownership, kept.demo, ...kept.skills]) delete check.detail;
  delete kept.warnings;
  assert.deepEqual(body.claimedChecks, kept);
  assert.deepEqual(body.flags.map((flag) => flag.type), ["tampered_result", "check_failed"]);
  assert.equal(body.application.sample, false);
  assert.equal(body.decision, null);
  const stored = JSON.stringify(env.DB.db.prepare("SELECT * FROM applications").get());
  for (const token of [made.interview, made.review, made.manageToken]) assert.ok(!stored.includes(token));
});

test("questions stay hidden until asked, and the server times the answers", async () => {
  const { call, submit, state } = setup();
  const { interview, review } = await submit();
  const path = `/api/interview/${interview}`;
  assert.deepEqual((await call("GET", path)).body, { status: "ready", total: 2, answered: 0, sample: false });
  assert.doesNotMatch(JSON.stringify((await call("GET", `/api/review/${review}`)).body), /Question \d\?|print/);
  const warnings = { tabSwitches: 0, pastes: 0 };
  assert.equal((await call("POST", `${path}/answer`, { position: 1, answer: "early", warnings })).status, 409);

  const first = (await call("POST", `${path}/next`)).body;
  assert.equal(first.prompt, "Question 1?");
  assert.equal(first.secondsAllowed, 180);
  state.time += 4000;
  assert.equal((await call("POST", `${path}/next`)).body.shownAt, first.shownAt);
  assert.equal((await call("POST", `${path}/answer`, { position: 2, answer: "x", warnings })).status, 409);
  const quick = await call("POST", `${path}/answer`, { position: 1, answer: "Fast.", warnings: { tabSwitches: 2, pastes: 1 } });
  assert.deepEqual(quick.body, { ok: true, late: false, fast: true });
  assert.equal((await call("POST", `${path}/answer`, { position: 1, answer: "again", warnings })).status, 409);
  assert.equal((await call("GET", path)).body.status, "in_progress");

  await call("POST", `${path}/next`);
  state.time += 200000;
  const slow = await call("POST", `${path}/answer`, { position: 2, answer: "Slow.", warnings });
  assert.deepEqual(slow.body, { ok: true, late: true, fast: false });
  assert.deepEqual((await call("POST", `${path}/next`)).body, { done: true });
  assert.deepEqual((await call("GET", path)).body, { status: "done", total: 2, answered: 2, sample: false });

  const { body } = await call("GET", `/api/review/${review}`);
  assert.deepEqual(body.flags.map((flag) => flag.type), ["tab_switch", "paste", "fast_answer", "slow_answer"]);
  assert.deepEqual(body.questions.map((question) => [question.answer, question.seconds, question.late]),
    [["Fast.", 4, false], ["Slow.", 200, true]]);
  assert.deepEqual(body.questions[0].warnings, { tabSwitches: 2, pastes: 1 });
});

test("a person records the decision; the interview token cannot read the review", async () => {
  const { call, submit } = setup();
  const { review, interview } = await submit();
  assert.equal((await call("GET", `/api/review/${interview}`)).status, 404);
  assert.equal((await call("POST", `/api/review/${review}`, { decision: "hire", note: "" })).status, 400);
  assert.deepEqual((await call("POST", `/api/review/${review}`, { decision: "shortlist", note: "Good." })).body, { ok: true });
  const { body } = await call("GET", `/api/review/${review}`);
  assert.deepEqual([body.decision, body.note], ["shortlist", "Good."]);
});

test("a sample application uses the bundled data and is labelled", async () => {
  const { call, state } = setup();
  const reply = await call("POST", "/api/applications", {
    jobId: "backend", name: "Sample", email: "sample@example.com", draft: "", sample: true,
    repoUrl: REPO, codeId: "none", claimedSkills: [],
  });
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  assert.equal(state.checks[0].input.repoUrl, "https://github.com/sample/repo");
  assert.equal(state.checks[0].input.code, "sample-code");
  assert.equal(state.checks[0].options.fetch, sampleFetch);
  const review = new URL(reply.body.reviewUrl).hash.slice(1);
  assert.equal((await call("GET", `/api/review/${review}`)).body.application.sample, true);
});

test("the delete token removes the application and its questions", async () => {
  const { call, submit, rows } = setup();
  const { manageToken, review, interview } = await submit();
  assert.equal((await call("DELETE", `/api/applications/${interview}`)).status, 404);
  assert.deepEqual((await call("DELETE", `/api/applications/${manageToken}`)).body, { ok: true });
  assert.equal((await call("GET", `/api/review/${review}`)).status, 404);
  assert.equal(rows("applications") + rows("questions"), 0);
});

test("the daily cron deletes what is older than 30 days", async () => {
  const { worker, env, state, submit, rows } = setup();
  await submit();
  state.time += 29 * DAY;
  await submit();
  state.time += 2 * DAY;
  await worker.scheduled({}, env);
  assert.deepEqual(["applications", "questions", "codes", "rate_limits"].map(rows), [1, 2, 0, 0]);
});

test("a report of checks in the wrong shape cannot break the review", async () => {
  const { submit, call } = setup();
  const { review, interview } = await submit({
    claimedChecks: {
      repo: "passed", ownership: { status: "passed", detail: "<b>x</b>" }, demo: { status: "great" },
      skills: "not a list", warnings: {}, extra: "x".repeat(1000),
    },
  });
  const { body } = await call("GET", `/api/review/${review}`);
  assert.deepEqual(body.claimedChecks, { ownership: { status: "passed" }, skills: [] });
  assert.equal((await call("GET", `/api/interview/${interview}`)).body.sample, false);
});

test("each token opens only its own door", async () => {
  const { submit, call } = setup();
  const { review, interview, manageToken } = await submit();
  for (const token of [interview, manageToken]) {
    assert.equal((await call("GET", `/api/review/${token}`)).status, 404);
    assert.equal((await call("POST", `/api/review/${token}`, { decision: "shortlist", note: "" })).status, 404);
  }
  for (const token of [interview, review]) {
    assert.equal((await call("DELETE", `/api/applications/${token}`)).status, 404);
  }
  assert.equal((await call("POST", `/api/interview/${review}/next`)).status, 404);
  assert.equal((await call("DELETE", `/api/applications/${manageToken}`, undefined, { origin: "https://evil.example" })).status, 403);
});
