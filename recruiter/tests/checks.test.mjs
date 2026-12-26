import assert from "node:assert/strict";
import test from "node:test";

import { compareClaimed, LIMITS, runChecks, unsafeDemoReason } from "../src/checks.js";
import { SAMPLE } from "../src/sample/index.js";

const NOW = Date.parse("2026-12-26T00:00:00Z");
const { application, code } = SAMPLE;

const run = (extra = {}, deps = {}) =>
  runChecks({ ...application, code, ...extra }, { fetch: SAMPLE.fetch, now: NOW, ...deps });

const statuses = (results) => Object.fromEntries(results.skills.map((item) => [item.skill, item.status]));

// A fake GitHub holding the given files.
function fakeGitHub(files, { meta = {}, commits, calls = [] } = {}) {
  const list = Object.entries(files);
  return async (url, init) => {
    calls.push({ url, init });
    const { pathname } = new URL(url);
    if (pathname === "/repos/someone/thing") {
      return Response.json({ private: false, fork: false, default_branch: "main", created_at: "2025-01-01T00:00:00Z",
        owner: { login: "someone", type: "User" }, ...meta });
    }
    if (pathname.endsWith("/git/trees/main")) {
      return Response.json({ tree: list.map(([path, content], i) => ({ path, type: "blob", sha: `s${i}`, size: content.length })) });
    }
    if (pathname.endsWith("/commits")) {
      return Response.json(commits ?? Array.from({ length: 5 }, () => ({ author: { login: "someone" } })));
    }
    const match = /\/git\/blobs\/s(\d+)$/.exec(pathname);
    if (match) return Response.json({ content: Buffer.from(list[match[1]][1]).toString("base64") });
    return new Response("", { status: 404 });
  };
}

const check = (files, claimedSkills, options) => runChecks(
  { repoUrl: "https://github.com/someone/thing", code: "abc123", claimedSkills },
  { fetch: fakeGitHub(files, options), now: NOW },
);

test("a true claim passes on the sample project", async () => {
  const { results, files } = await run();
  assert.equal(results.repo.status, "passed");
  assert.equal(results.ownership.status, "passed");
  assert.deepEqual(statuses(results), { Python: "passed", FastAPI: "passed", SQL: "passed" });
  assert.equal(results.demo.status, "passed");
  assert.deepEqual(results.warnings, []);
  assert.ok(files.some((file) => file.path === "app/store.py"));
});

test("a false claim fails", async () => {
  const { results } = await run({ claimedSkills: ["React", "TypeScript", "Node.js", "CSS", "JavaScript", "Cobol"] });
  assert.deepEqual(statuses(results), {
    React: "failed", TypeScript: "failed", "Node.js": "failed", CSS: "failed", JavaScript: "failed", Cobol: "not_checked",
  });
});

test("comments and ordinary text are not evidence", async () => {
  const { results } = await check({
    "main.py": "# from fastapi import FastAPI\n# @app.get('/x')\nmessage = 'please select a file from the list'\n",
    "requirements.txt": "fastapi\n",
  }, ["FastAPI", "SQL"]);
  assert.deepEqual(statuses(results), { FastAPI: "failed", SQL: "failed" });
  assert.match(results.skills[0].detail, /requirements\.txt lists fastapi/);
});

test("front end and Node.js claims are found in code", async () => {
  const { results } = await check({
    "package.json": JSON.stringify({ dependencies: { react: "19", express: "5" } }),
    "src/App.jsx": "import { useState } from 'react';\nexport default function App() {\n  return (\n    <p>Don't stop</p>\n  );\n}\n",
    "src/app.css": "p { color: red; }\n",
    "server.ts": "import express from 'express';\nconst app = express();\napp.listen(3000);\n",
    "node_modules/x/index.js": "module.exports = 1;\n",
  }, ["React", "CSS", "Node.js", "TypeScript", "JavaScript", "SQL"]);
  assert.deepEqual(statuses(results),
    { React: "passed", CSS: "passed", "Node.js": "passed", TypeScript: "passed", JavaScript: "passed", SQL: "failed" });
});

test("a missing or wrong code fails ownership", async () => {
  const missing = await check({ "a.py": "x = 1\n" }, ["Python"]);
  assert.equal(missing.results.ownership.status, "failed");
  assert.match(missing.results.ownership.detail, /not found/);
  const wrong = await check({ "provn-verify.txt": "abc1234\n" }, ["Python"]);
  assert.equal(wrong.results.ownership.status, "failed");
  const nested = await check({ "docs/provn-verify.txt": "abc123\n" }, []);
  assert.equal(nested.results.ownership.status, "failed");
});

test("a rate limit is not_checked, never failed", async () => {
  const limited = async (url) => (url.startsWith("https://api.github.com/")
    ? new Response("{}", { status: 403, headers: { "x-ratelimit-remaining": "0" } })
    : SAMPLE.fetch(url));
  const { results, files } = await run({}, { fetch: limited });
  assert.equal(results.repo.status, "not_checked");
  assert.match(results.repo.detail, /rate limit/);
  assert.equal(results.ownership.status, "not_checked");
  assert.ok(results.skills.every((item) => item.status === "not_checked"));
  assert.equal(results.demo.status, "passed");
  assert.deepEqual(files, []);
});

test("a limit part way through, an outage and a server error are not_checked", async () => {
  for (const broken of [
    async () => new Response("", { status: 429 }),
    async () => new Response("", { status: 503 }),
    async () => { throw new Error("network down"); },
  ]) {
    for (const part of ["/git/blobs/", "/git/trees/"]) {
      const fetch = async (url, init) => (url.includes(part) ? broken() : SAMPLE.fetch(url, init));
      const { results } = await run({}, { fetch });
      assert.equal(results.ownership.status, "not_checked");
      assert.ok(results.skills.every((item) => item.status === "not_checked"), part);
    }
  }
});

test("a missing repository fails and a bad link is never fetched", async () => {
  const gone = await run({ repoUrl: "https://github.com/provn-sample/gone", demoUrl: "" });
  assert.equal(gone.results.repo.status, "failed");
  assert.equal(gone.results.ownership.status, "not_checked");
  assert.equal(gone.results.demo.status, "not_checked");
  for (const repoUrl of ["http://github.com/a/b", "https://gitlab.com/a/b", "https://github.com/a",
    "https://github.com/a/b/tree/main", "https://github.com/a/..", "https://github.com.evil.example/a/b"]) {
    const { results } = await run({ repoUrl, demoUrl: "" }, { fetch: () => assert.fail("fetched") });
    assert.equal(results.repo.status, "failed", repoUrl);
  }
});

test("GitHub requests name provn and only GitHub gets the token", async () => {
  const calls = [];
  const fetch = fakeGitHub({ "a.py": "x = 1\n" }, { calls });
  await runChecks(
    { repoUrl: "https://github.com/someone/thing.git", code: "abc", claimedSkills: ["Python"], demoUrl: "https://demo.example/" },
    { fetch, githubToken: "test-token", now: NOW },
  );
  for (const { url, init } of calls) {
    assert.equal(init.headers["User-Agent"], "provn");
    assert.equal(init.headers.Authorization, url.startsWith("https://api.github.com/") ? "Bearer test-token" : undefined, url);
  }
});

test("reading is bounded, and unread files never make a claim fail", async () => {
  const files = {};
  for (let i = 0; i < 60; i += 1) files[`m${String(i).padStart(2, "0")}.py`] = "x = 1\n";
  files["big.sql"] = "-".repeat(LIMITS.fileBytes + 1);
  const calls = [];
  const { results } = await check(files, ["Python", "FastAPI", "SQL", "CSS"], { calls });
  assert.equal(calls.filter((call) => call.url.includes("/git/blobs/")).length, LIMITS.files);
  assert.deepEqual(statuses(results), { Python: "passed", FastAPI: "not_checked", SQL: "not_checked", CSS: "failed" });
});

test("forks, new and thin repositories and other authors are warned about", async () => {
  const { results } = await check({ "a.py": "x = 1\n" }, [], {
    meta: { fork: true, created_at: "2026-12-25T00:00:00Z" },
    commits: [{ author: { login: "other" } }, { author: null }],
  });
  assert.equal(results.warnings.length, 5);
  assert.match(results.warnings.join(" "), /fork.*less than 7 days.*thin.*other GitHub accounts.*not linked/);
});

test("unsafe demo links are refused without being fetched", async () => {
  const unsafe = [
    "http://demo.example/", "https://localhost/", "https://app.localhost./", "https://127.0.0.1/", "https://2130706433/",
    "https://0x7f.1/", "https://[::1]/", "https://192.168.1.1/", "https://printer.local/", "https://db.internal/",
    "https://intranet/", "https://user:pw@demo.example/", "https://demo.example:8443/", "file:///etc/passwd", "not a link",
  ];
  for (const demoUrl of unsafe) {
    assert.ok(unsafeDemoReason(demoUrl), demoUrl);
    const fetch = async (url, init) => {
      assert.ok(url.startsWith("https://api.github.com/"), `fetched ${url}`);
      return SAMPLE.fetch(url, init);
    };
    const { results } = await run({ demoUrl }, { fetch });
    assert.equal(results.demo.status, "failed", demoUrl);
  }
});

test("redirects are followed at most three times and each hop is checked", async () => {
  async function demo(answer) {
    const seen = [];
    const fetch = async (url, init) => {
      if (url.startsWith("https://api.github.com/")) return SAMPLE.fetch(url, init);
      seen.push(url);
      assert.equal(init.redirect, "manual");
      return answer(seen.length);
    };
    const { results } = await run({ demoUrl: "https://demo.example/" }, { fetch });
    return { ...results.demo, seen };
  }
  const to = (location) => new Response("", { status: 302, headers: { location } });

  const three = await demo((n) => (n <= 3 ? to(`/hop${n}`) : new Response("ok")));
  assert.equal(three.status, "passed");
  const many = await demo((n) => to(`/hop${n}`));
  assert.equal(many.status, "failed");
  assert.equal(many.seen.length, 4);
  const inward = await demo(() => to("https://127.0.0.1/admin"));
  assert.equal(inward.status, "failed");
  assert.equal(inward.seen.length, 1);
  assert.equal((await demo(() => new Response("", { status: 404 }))).status, "failed");
  assert.equal((await demo(() => { throw new Error("timeout"); })).status, "not_checked");
});

test("changed results are flagged as tampering", async () => {
  const { results } = await run({ claimedSkills: ["Python", "React"] });
  assert.deepEqual(compareClaimed(structuredClone(results), results), []);
  assert.deepEqual(compareClaimed(undefined, results), []);

  const changed = structuredClone(results);
  changed.skills[1].status = "passed";
  changed.skills.push({ skill: "Kubernetes", status: "passed" });
  changed.ownership.status = "failed";
  const flags = compareClaimed(changed, results);
  assert.equal(flags.length, 3);
  assert.ok(flags.every((flag) => flag.type === "tampered_result" && flag.detail));

  // A rate limit at either time is not tampering.
  const waiting = structuredClone(results);
  waiting.skills[1].status = "not_checked";
  assert.deepEqual(compareClaimed(waiting, results), []);
  assert.deepEqual(compareClaimed({ skills: "x", repo: 4 }, results), []);
});
