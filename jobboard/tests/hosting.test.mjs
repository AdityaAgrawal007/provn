// The HTTP headers in _headers and the page's Content-Security-Policy. These read the
// files; they do not check what a deployed server actually sends.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { SITE, readSite, readSiteJson } from "./harness.mjs";

// Path -> { header: value }, from Cloudflare's _headers format.
const headers = {};
let path;
for (const line of (await readSite("_headers")).split("\n")) {
  if (!line.trim()) continue;
  if (!/^\s/.test(line)) headers[(path = line.trim())] = {};
  else {
    const colon = line.indexOf(":");
    headers[path][line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
  }
}

const page = await readSite("index.html");
const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(page)?.[1];
const directives = Object.fromEntries((csp || "").split(";").map((part) => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values]));

// The files another agent site has to read from its own origin.
const PUBLIC_FILES = [
  "/agent-manifest.json", "/provn_job_board.network.json", "/links.json", "/agent-mcp.json",
  "/.well-known/nsdeploy.json", "/.well-known/nsdeploy-agent.json",
];

test("exactly the discovery files allow cross-origin reads, and they exist", () => {
  const open = Object.keys(headers).filter((name) => headers[name]["access-control-allow-origin"] !== undefined);
  assert.deepEqual(open.sort(), [...PUBLIC_FILES].sort());
  for (const name of PUBLIC_FILES) {
    assert.equal(headers[name]["access-control-allow-origin"], "*", name);
    assert.ok(existsSync(new URL(`.${name}`, SITE)), `${name} does not exist.`);
  }
});

test("every response gets nosniff and a referrer policy", () => {
  assert.equal(headers["/*"]["x-content-type-options"], "nosniff");
  assert.equal(headers["/*"]["referrer-policy"], "strict-origin-when-cross-origin");
});

test("the sandbox worker has no network access", () => {
  assert.equal(headers["/runtime/sandbox-worker.js"]["content-security-policy"],
    "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'");
});

test("the page's CSP allows scripts from this site only", () => {
  assert.ok(csp, "index.html has no Content-Security-Policy.");
  assert.deepEqual(directives["default-src"], ["'self'"]);
  assert.deepEqual(directives["script-src"], ["'self'"]);
  assert.deepEqual(directives["object-src"], ["'none'"]);
  assert.deepEqual(directives["base-uri"], ["'self'"]);
  assert.deepEqual(directives["worker-src"], ["'self'", "blob:"]);
  // Inline scripts and handlers would be blocked, so the page must have none.
  for (const [tag] of page.matchAll(/<script\b[^>]*>/g)) assert.match(tag, /\ssrc="/);
  assert.doesNotMatch(page, /\son[a-z]+\s*=/);
});

test("the page may connect only to itself and the listed AI providers", async () => {
  assert.deepEqual(directives["connect-src"], [
    "'self'", "https://generativelanguage.googleapis.com", "https://aiplatform.googleapis.com",
    "https://openrouter.ai",
    "https://api.openai.com", "https://api.otari.ai", "https://provn-careers.provn-apply.workers.dev",
  ]);
  assert.deepEqual(directives["frame-src"], ["'self'", "https://provn-careers.provn-apply.workers.dev"]);
  for (const origin of (await readSiteJson("agent-manifest.json")).allowed_peers) {
    assert.ok(directives["connect-src"].includes(origin) && directives["frame-src"].includes(origin), origin);
  }
  const router = (await readSiteJson("agent-manifest.json")).llm_router;
  for (const url of [router.base_url, router.byok_router]) {
    assert.ok(directives["connect-src"].includes(new URL(url).origin), `The CSP blocks ${url}.`);
  }
});

test("the page and the share window cannot be framed, and the bridge still can", () => {
  for (const name of ["/", "/index.html", "/share*"]) assert.equal(headers[name]["x-frame-options"], "DENY", name);
  assert.equal(headers["/*"]["x-frame-options"], undefined);
  assert.equal(headers["/bridge/*"], undefined);
});

test("every preloaded module exists", () => {
  const preloaded = [...page.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((match) => match[1]);
  assert.ok(preloaded.includes("runtime/index.js"));
  for (const path of preloaded) assert.ok(existsSync(new URL(path, SITE)), `${path} does not exist.`);
});
