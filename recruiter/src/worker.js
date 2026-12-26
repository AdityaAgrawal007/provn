// The recruiter API (docs/api-contract.md). It serves /api/* only; the pages in public/ are
// static assets. It calls no AI and gives no score. A human decides.
import { getRoleRequirements } from "../public/roles.js";

const DAY = 24 * 60 * 60 * 1000;
const KEEP = 30 * DAY;
const CODE_LIFE = DAY;
const BODY_LIMIT = 64 * 1024;
const DAILY_LIMITS = { code: 20, precheck: 30, application: 10 };
const SECONDS_ALLOWED = 180;
const LATE_GRACE = 5; // Seconds allowed for the network before an answer counts as late.
const FAST_UNDER = 15; // An answer sent in fewer seconds than this is flagged.

// Loaded on first use, so tests can pass their own in place of these.
const defaults = {
  runChecks: async (...args) => (await import("./checks.js")).runChecks(...args),
  compareClaimed: async (...args) => (await import("./checks.js")).compareClaimed(...args),
  makeQuestions: async (...args) => (await import("./questions.js")).makeQuestions(...args),
  sample: async () => (await import("./sample/index.js")).SAMPLE,
  fetch: (...args) => fetch(...args),
  now: () => Date.now(),
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (status, message) => {
  throw new HttpError(status, message);
};

// ---- Input ----

async function readBody(request) {
  const tooLarge = () => fail(413, "The request is larger than 64 KB.");
  if (Number(request.headers.get("content-length")) > BODY_LIMIT) tooLarge();
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > BODY_LIMIT) tooLarge();
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(await new Blob(chunks).text());
  } catch {
    fail(400, "The request body is not valid JSON.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) fail(400, "The request body must be a JSON object.");
  return body;
}

function text(value, name, max, { empty = false } = {}) {
  if (typeof value !== "string" || (!empty && !value.trim())) fail(400, `${name} is missing.`);
  if (value.length > max) fail(400, `${name} is longer than ${max} characters.`);
  return value;
}

function parseRepoUrl(value) {
  const match = typeof value === "string" &&
    /^https:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})\/?$/.exec(value.trim());
  const name = match ? match[2].replace(/\.git$/, "") : "";
  if (!name || name === "." || name === "..") {
    fail(400, "The repository address must look like https://github.com/owner/repository.");
  }
  return `https://github.com/${match[1]}/${name}`;
}

function parseDemoUrl(value) {
  if (value === undefined || value === null || value === "") return undefined;
  let url;
  try {
    url = new URL(text(value, "demoUrl", 500));
  } catch (error) {
    if (error instanceof HttpError) throw error;
  }
  const host = url?.hostname.replace(/\.$/, "") ?? "";
  // URL turns every way of writing an IPv4 address into dotted numbers; IPv6 keeps its brackets.
  if (url?.protocol !== "https:" || url.username || url.password || !host.includes(".") || host.startsWith("[") ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host) || /(^|\.)(localhost|local|internal)$/.test(host)) {
    fail(400, "The demo address must be a public https address with a domain name.");
  }
  return url.href;
}

function parseSkills(value) {
  if (!Array.isArray(value) || value.length > 20) fail(400, "claimedSkills must be a list of at most 20 skills.");
  return value.map((skill) => text(skill, "A claimed skill", 50).trim());
}

function parseJobId(value) {
  if (!getRoleRequirements().roles.some((role) => role.id === value)) fail(400, "There is no open role with that jobId.");
  return value;
}

// ---- Tokens, hashes, limits ----

function randomToken(bytes = 32) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...data)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function limit({ request, env, deps }, action) {
  const visitor = await sha256(request.headers.get("cf-connecting-ip") || "local");
  const day = new Date(deps.now()).toISOString().slice(0, 10);
  const row = await env.DB.prepare(
    "INSERT INTO rate_limits (visitor, action, day, count) VALUES (?, ?, ?, 1) " +
    "ON CONFLICT (visitor, action, day) DO UPDATE SET count = count + 1 RETURNING count",
  ).bind(visitor, action, day).first();
  if (row.count > DAILY_LIMITS[action]) fail(429, "You have reached today's limit for this. Please try again tomorrow.");
}

// ---- Checks ----

async function findCode({ env, deps }, codeId, repoUrl) {
  const row = await env.DB.prepare("SELECT code, repo_url, expires_at FROM codes WHERE code_id = ?")
    .bind(text(codeId, "codeId", 100)).first();
  if (!row || row.expires_at <= deps.now()) fail(400, "That code is unknown or has expired. Please get a new one.");
  if (row.repo_url.toLowerCase() !== repoUrl.toLowerCase()) fail(400, "That code was made for a different repository.");
  return row.code;
}

function check({ env, deps }, input, fetcher = deps.fetch) {
  return deps.runChecks(input, { fetch: fetcher, githubToken: env.GITHUB_TOKEN, now: deps.now });
}

// ---- Routes ----

async function createCode(context) {
  const repoUrl = parseRepoUrl((await readBody(context.request)).repoUrl);
  await limit(context, "code");
  const now = context.deps.now();
  const codeId = randomToken(16);
  const code = `provn-${randomToken(18)}`;
  await context.env.DB.prepare("INSERT INTO codes (code_id, code, repo_url, created_at, expires_at) VALUES (?, ?, ?, ?, ?)")
    .bind(codeId, code, repoUrl, now, now + CODE_LIFE).run();
  return { codeId, code, file: "provn-verify.txt", expiresAt: new Date(now + CODE_LIFE).toISOString() };
}

async function precheck(context) {
  const body = await readBody(context.request);
  parseJobId(body.jobId);
  const repoUrl = parseRepoUrl(body.repoUrl);
  const demoUrl = parseDemoUrl(body.demoUrl);
  const claimedSkills = parseSkills(body.claimedSkills);
  await limit(context, "precheck");
  const code = body.codeId ? await findCode(context, body.codeId, repoUrl) : undefined;
  const { results } = await check(context, { repoUrl, code, claimedSkills, demoUrl });
  return { results };
}

async function apply(context) {
  const { env, deps, request } = context;
  const body = await readBody(request);
  const jobId = parseJobId(body.jobId);
  const name = text(body.name, "name", 200).trim();
  const email = text(body.email, "email", 320).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "email is not a valid email address.");
  const draft = text(body.draft, "draft", 20000, { empty: true });
  const sample = body.sample === true;
  const claimedChecks = body.claimedChecks && typeof body.claimedChecks === "object" ? body.claimedChecks : null;
  let claimedSkills = parseSkills(body.claimedSkills);
  let repoUrl = sample ? undefined : parseRepoUrl(body.repoUrl);
  let demoUrl = sample ? undefined : parseDemoUrl(body.demoUrl);
  await limit(context, "application");

  let code;
  let fetcher;
  if (sample) {
    // The sample never calls GitHub: repository, demo and code all come from the bundled data.
    const data = await deps.sample();
    ({ repoUrl, demoUrl } = data.application);
    code = data.code;
    fetcher = data.fetch;
    if (!claimedSkills.length) claimedSkills = data.application.claimedSkills;
  } else {
    code = body.codeId ? await findCode(context, body.codeId, repoUrl) : undefined;
  }

  // The browser's claimedChecks are never trusted: the checks run again here.
  const { results, files } = await check(context, { repoUrl, code, claimedSkills, demoUrl }, fetcher);
  const flags = await claimFlags(deps, claimedChecks, results);
  const questions = await deps.makeQuestions(files, claimedSkills);

  const id = randomToken(16);
  const interview = randomToken();
  const review = randomToken();
  const manage = randomToken();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO applications (id, job_id, name, email, draft, repo_url, demo_url, claimed_skills, checks, " +
      "claimed_checks, flags, sample, interview_hash, review_hash, manage_hash, created_at) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      id, jobId, name, email, draft, repoUrl, demoUrl ?? null, JSON.stringify(claimedSkills),
      JSON.stringify(results), claimedChecks && JSON.stringify(knownShape(claimedChecks)), JSON.stringify(flags), sample ? 1 : 0,
      await sha256(interview), await sha256(review), await sha256(manage), deps.now(),
    ),
    ...questions.map((question, index) => env.DB.prepare(
      "INSERT INTO questions (application_id, position, prompt, file, snippet) VALUES (?, ?, ?, ?, ?)",
    ).bind(id, index + 1, question.prompt, question.file, question.snippet)),
  ]);
  const link = (page, token) => new URL(`/${page}#${token}`, request.url).href;
  return { interviewUrl: link("interview.html", interview), reviewUrl: link("review.html", review), manageToken: manage };
}

// What is kept of the browser's report: only statuses and skill names, in the shape the
// review page reads. Anything else could break that page or hide text in it.
function knownShape(claimed) {
  const known = (check) => ["passed", "failed", "not_checked"].includes(check?.status);
  const kept = {};
  for (const part of ["repo", "ownership", "demo"]) {
    if (known(claimed[part])) kept[part] = { status: claimed[part].status };
  }
  kept.skills = (Array.isArray(claimed.skills) ? claimed.skills : [])
    .filter((item) => known(item) && typeof item.skill === "string")
    .slice(0, 20)
    .map((item) => ({ skill: item.skill.slice(0, 50), status: item.status }));
  return kept;
}

// Differences from what the browser claimed, plus one flag for each check that failed.
async function claimFlags(deps, claimed, results) {
  let flags = [];
  if (claimed) {
    try {
      flags = await deps.compareClaimed(claimed, results);
    } catch {
      flags = [{ type: "tampered_result", detail: "The results sent by the browser could not be read." }];
    }
  }
  if (flags.some((flag) => flag.type === "check_failed")) return flags;
  const checks = [
    ["repo", results.repo], ["ownership", results.ownership], ["demo", results.demo],
    ...(results.skills ?? []).map((skill) => [`skill ${skill.skill}`, skill]),
  ];
  const failed = checks.filter(([, result]) => result?.status === "failed")
    .map(([label, result]) => ({ type: "check_failed", detail: `The ${label} check failed. ${result.detail ?? ""}`.trim() }));
  return [...flags, ...failed];
}

async function findApplication({ env }, column, token) {
  // `column` is one of the fixed hash column names below, never user input.
  const row = await env.DB.prepare(`SELECT * FROM applications WHERE ${column} = ?`).bind(await sha256(token)).first();
  if (!row) fail(404, "This link is not valid, or the application was deleted.");
  return row;
}

async function questionsFor({ env }, id) {
  const { results } = await env.DB.prepare("SELECT * FROM questions WHERE application_id = ? ORDER BY position")
    .bind(id).all();
  return results;
}

async function interviewStatus(context, token) {
  const application = await findApplication(context, "interview_hash", token);
  const questions = await questionsFor(context, application.id);
  const answered = questions.filter((question) => question.answered_at !== null).length;
  const status = answered === questions.length ? "done"
    : questions.some((question) => question.shown_at !== null) ? "in_progress" : "ready";
  return { status, total: questions.length, answered, sample: application.sample === 1 };
}

async function nextQuestion(context, token) {
  const application = await findApplication(context, "interview_hash", token);
  const questions = await questionsFor(context, application.id);
  const question = questions.find((each) => each.answered_at === null);
  if (!question) return { done: true };
  // The clock starts the first time a question is shown. Asking again does not restart it.
  const { shown_at: shownAt } = await context.env.DB.prepare(
    "UPDATE questions SET shown_at = COALESCE(shown_at, ?) WHERE application_id = ? AND position = ? RETURNING shown_at",
  ).bind(context.deps.now(), application.id, question.position).first();
  return {
    done: false, position: question.position, total: questions.length,
    prompt: question.prompt, file: question.file, snippet: question.snippet,
    secondsAllowed: SECONDS_ALLOWED, shownAt: new Date(shownAt).toISOString(),
  };
}

const count = (value) => (Number.isFinite(value) ? Math.min(Math.max(Math.trunc(value), 0), 1000) : 0);
const secondsTaken = (question) => Math.round((question.answered_at - question.shown_at) / 1000);
const inSeconds = (seconds) => `${seconds} second${seconds === 1 ? "" : "s"}`;

async function answerQuestion(context, token) {
  const application = await findApplication(context, "interview_hash", token);
  const body = await readBody(context.request);
  const answer = text(body.answer, "answer", 5000, { empty: true });
  const question = (await questionsFor(context, application.id)).find((each) => each.answered_at === null);
  if (!question || question.position !== body.position || question.shown_at === null) {
    fail(409, "That question is not the one waiting for an answer.");
  }
  const now = context.deps.now();
  const taken = (now - question.shown_at) / 1000;
  const late = taken > SECONDS_ALLOWED + LATE_GRACE;
  const fast = taken < FAST_UNDER;
  const { meta } = await context.env.DB.prepare(
    "UPDATE questions SET answer = ?, answered_at = ?, tab_switches = ?, pastes = ?, late = ?, fast = ? " +
    "WHERE application_id = ? AND position = ? AND answered_at IS NULL",
  ).bind(
    answer, now, count(body.warnings?.tabSwitches), count(body.warnings?.pastes), late ? 1 : 0, fast ? 1 : 0,
    application.id, question.position,
  ).run();
  if (!meta.changes) fail(409, "That question has already been answered.");
  return { ok: true, late, fast };
}

async function readReview(context, token) {
  const row = await findApplication(context, "review_hash", token);
  const questions = await questionsFor(context, row.id);
  const flags = JSON.parse(row.flags);
  for (const question of questions) {
    const flag = (type, detail) => flags.push({ type, detail: `Question ${question.position}: ${detail}` });
    if (question.tab_switches) flag("tab_switch", `the tab was left ${question.tab_switches} time(s).`);
    if (question.pastes) flag("paste", `text was pasted ${question.pastes} time(s).`);
    if (question.fast) flag("fast_answer", `answered in ${inSeconds(secondsTaken(question))}.`);
    if (question.late) flag("slow_answer", `answered after ${inSeconds(secondsTaken(question))}.`);
  }
  return {
    application: {
      jobId: row.job_id, name: row.name, email: row.email, draft: row.draft, repoUrl: row.repo_url,
      demoUrl: row.demo_url, createdAt: new Date(row.created_at).toISOString(), sample: row.sample === 1,
    },
    checks: JSON.parse(row.checks),
    claimedChecks: row.claimed_checks && JSON.parse(row.claimed_checks),
    flags,
    // The applicant also gets the review link, so a question stays hidden here until it is shown.
    questions: questions.map((question) => {
      const shown = question.shown_at !== null;
      return {
        position: question.position,
        prompt: shown ? question.prompt : "Not shown to the applicant yet.",
        file: shown ? question.file : "",
        snippet: shown ? question.snippet : "",
        answer: question.answer,
        seconds: question.answered_at === null ? null : secondsTaken(question),
        late: question.late === 1,
        warnings: { tabSwitches: question.tab_switches, pastes: question.pastes },
      };
    }),
    decision: row.decision,
    note: row.note,
  };
}

async function writeReview(context, token) {
  const row = await findApplication(context, "review_hash", token);
  const { decision, note } = await readBody(context.request);
  if (![null, "shortlist", "decline"].includes(decision)) fail(400, "decision must be shortlist, decline or null.");
  await context.env.DB.prepare("UPDATE applications SET decision = ?, note = ? WHERE id = ?")
    .bind(decision, text(note, "note", 2000, { empty: true }), row.id).run();
  return { ok: true };
}

async function deleteApplication(context, token) {
  const { id } = await findApplication(context, "manage_hash", token);
  const { DB } = context.env;
  await DB.batch([
    DB.prepare("DELETE FROM questions WHERE application_id = ?").bind(id),
    DB.prepare("DELETE FROM applications WHERE id = ?").bind(id),
  ]);
  return { ok: true };
}

const ROUTES = [
  [/^\/api\/code$/, { POST: createCode }],
  [/^\/api\/precheck$/, { POST: precheck }],
  [/^\/api\/applications$/, { POST: apply }],
  [/^\/api\/applications\/([\w-]{20,100})$/, { DELETE: deleteApplication }],
  [/^\/api\/interview\/([\w-]{20,100})$/, { GET: interviewStatus }],
  [/^\/api\/interview\/([\w-]{20,100})\/next$/, { POST: nextQuestion }],
  [/^\/api\/interview\/([\w-]{20,100})\/answer$/, { POST: answerQuestion }],
  [/^\/api\/review\/([\w-]{20,100})$/, { GET: readReview, POST: writeReview }],
];

export function createWorker(overrides = {}) {
  const deps = { ...defaults, ...overrides };
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
      const origin = request.headers.get("origin");
      const allowed = origin !== null && (origin === env.ALLOWED_ORIGIN || origin === url.origin);
      const headers = {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        Vary: "Origin",
        ...(allowed && { "Access-Control-Allow-Origin": origin }),
      };
      const reply = (status, body) => Response.json(body, { status, headers });
      try {
        if (origin !== null && !allowed) fail(403, "This origin may not use the API.");
        if (request.method === "OPTIONS") {
          return new Response(null, {
            status: 204,
            headers: {
              ...headers,
              "Access-Control-Allow-Methods": "GET, POST, DELETE",
              "Access-Control-Allow-Headers": "Content-Type",
              "Access-Control-Max-Age": "86400",
            },
          });
        }
        for (const [pattern, methods] of ROUTES) {
          const match = pattern.exec(url.pathname);
          if (!match) continue;
          if (!Object.hasOwn(methods, request.method)) fail(405, "That method is not allowed here.");
          return reply(200, await methods[request.method]({ request, env, deps }, match[1]));
        }
        return fail(404, "There is no such API address.");
      } catch (error) {
        if (error instanceof HttpError) return reply(error.status, { error: error.message });
        console.error("API error:", error?.message);
        return reply(500, { error: "Something went wrong on the server." });
      }
    },

    // The daily cron. Questions go first because they point at applications.
    async scheduled(_event, env) {
      const now = deps.now();
      const oldest = now - KEEP;
      await env.DB.batch([
        env.DB.prepare("DELETE FROM questions WHERE application_id IN (SELECT id FROM applications WHERE created_at < ?)")
          .bind(oldest),
        env.DB.prepare("DELETE FROM applications WHERE created_at < ?").bind(oldest),
        env.DB.prepare("DELETE FROM codes WHERE expires_at < ?").bind(now),
        env.DB.prepare("DELETE FROM rate_limits WHERE day < ?").bind(new Date(now - DAY).toISOString().slice(0, 10)),
      ]);
    },
  };
}

export default createWorker();
