// Checks an applicant's public GitHub repository and demo link.
// No AI and no score. It reads a bounded number of files and runs none of them.
import { isSource, languageOf, scan } from "./source.js";

const API = "https://api.github.com";

export const LIMITS = {
  // Kept small so one run fits the CPU time of a free Worker.
  files: 10, // source and dependency files read from one repository
  fileBytes: 60_000,
  totalBytes: 80_000,
  apiBytes: 2_000_000, // largest single GitHub answer that is read
  skills: 10,
  commits: 50,
  redirects: 3,
  demoMs: 8_000,
  githubMs: 8_000,
  newRepoDays: 7,
  thinCommits: 3,
};

const passed = (detail) => ({ status: "passed", detail });
const failed = (detail) => ({ status: "failed", detail });
const unchecked = (detail) => ({ status: "not_checked", detail });

// --- Which files to read ---

const SKIPPED_PATH = /(^|\/)(node_modules|bower_components|vendor|third_party|dist|build|out|coverage|target|venv|\.venv|env|site-packages|__pycache__|\.next|\.git)\//i;
const SKIPPED_FILE = /(\.min\.(js|css)|\.bundle\.js|\.d\.ts)$/i;
const DEPENDENCY_FILE = /(^|\/)(package\.json|requirements[\w.-]*\.txt|pyproject\.toml|Pipfile|setup\.py)$/;

const EXTENSIONS = {
  js: /\.(js|jsx|mjs|cjs)$/i,
  ts: /\.(ts|tsx)$/i,
  py: /\.py$/i,
  css: /\.css$/i,
  sql: /\.sql$/i,
};

function kindOf(path) {
  return Object.keys(EXTENSIONS).find((kind) => EXTENSIONS[kind].test(path));
}

const depth = (path) => path.split("/").length;
const isTest = (path) => /(^|\/)(tests?|__tests__)\/|(^|\/)test_|[._](test|spec)\./i.test(path);
const byInterest = (a, b) =>
  isTest(a.path) - isTest(b.path) || depth(a.path) - depth(b.path) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

// Dependency files first, then one file of each kind in turn, so that no kind crowds out another.
function chooseFiles(entries) {
  const usable = entries.filter((entry) => !SKIPPED_PATH.test(entry.path) && !SKIPPED_FILE.test(entry.path)
    && (DEPENDENCY_FILE.test(entry.path) || kindOf(entry.path)));
  const manifests = usable.filter((e) => DEPENDENCY_FILE.test(e.path)).sort(byInterest).slice(0, 4);
  const queues = Object.keys(EXTENSIONS)
    .map((kind) => usable.filter((e) => !manifests.includes(e) && kindOf(e.path) === kind).sort(byInterest));
  const ordered = [...manifests];
  for (let i = 0; queues.some((queue) => i < queue.length); i += 1) {
    for (const queue of queues) if (i < queue.length) ordered.push(queue[i]);
  }
  const chosen = [];
  let bytes = 0;
  for (const entry of ordered) {
    const size = entry.size ?? 0;
    if (chosen.length >= LIMITS.files || size > LIMITS.fileBytes || bytes + size > LIMITS.totalBytes) continue;
    chosen.push(entry);
    bytes += size;
  }
  return { chosen, unread: usable.filter((entry) => !chosen.includes(entry)) };
}

// --- GitHub ---

async function readLimited(response, limit) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new Error("answer too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}

function githubClient(fetcher, token) {
  const headers = {
    "User-Agent": "provn",
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  let limited = false;
  // status 0 means GitHub could not be reached or its answer could not be read.
  return async function get(path) {
    if (limited) return { status: 429, limited: true };
    try {
      const response = await fetcher(`${API}${path}`, { headers, signal: AbortSignal.timeout(LIMITS.githubMs) });
      const status = response.status;
      if (status === 429 || (status === 403 && (response.headers.get("x-ratelimit-remaining") === "0"
        || response.headers.has("retry-after")))) limited = true;
      if (status !== 200) {
        await response.body?.cancel();
        return { status, limited };
      }
      return { status, data: JSON.parse(await readLimited(response, LIMITS.apiBytes)) };
    } catch {
      return { status: 0 };
    }
  };
}

const unreachable = (answer) => (answer.limited
  ? "GitHub's rate limit was reached, so this was not checked. Try again later."
  : "GitHub could not be read just now, so this was not checked.");

function decodeBlob(data) {
  const binary = atob(String(data?.content ?? "").replace(/\s/g, ""));
  // A plain loop: Uint8Array.from with a callback costs several times the CPU.
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function parseRepoUrl(repoUrl) {
  const match = /^https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_.-]{1,100}?)(?:\.git)?\/?$/
    .exec(typeof repoUrl === "string" ? repoUrl : "");
  if (!match || match[2] === "." || match[2] === "..") return null;
  return { owner: match[1], repo: match[2] };
}

// --- Skills ---

// Each rule follows the "how it will be checked" wording on the two sites.
// kinds lists the file kinds that could hold the evidence.
function anyFile(files, kinds, test) {
  return files.find((file) => kinds.includes(file.kind) && test(file));
}

const hasCode = (file) => file.code.trim().length > 0;
const JS_KINDS = ["js", "ts"];
const SQL_START = /^\s*(select\s[\s\S]*?\bfrom\b|insert\s+into\s|update\s+[\w."`[\]]+\s+set\s|delete\s+from\s|create\s+(table|view|index|unique\s+index)\b|alter\s+table\s|with\s+\w+\s+as\s*\()/i;

const jsImports = (file, modules) => new RegExp(
  `(^\\s*(import|export)\\s[^;'"]*?from\\s*|^\\s*import\\s*|\\brequire\\(\\s*|\\bimport\\(\\s*)["'](${modules})(/[^"']*)?["']`,
  "m",
).test(file.text);

const SERVER_MODULES = "node:http|node:https|node:http2|node:net|http|https|http2|net|express|fastify|koa|@hapi/hapi|hono|@nestjs/core|restify";

const RULES = {
  javascript: {
    kinds: ["js"],
    find: (files) => anyFile(files, ["js"], hasCode),
    found: (file) => `Found JavaScript source in ${file.path}.`,
    missing: "No JavaScript source files (.js, .jsx, .mjs or .cjs) were found.",
  },
  typescript: {
    kinds: ["ts"],
    find: (files) => anyFile(files, ["ts"], hasCode),
    found: (file) => `Found TypeScript source in ${file.path}.`,
    missing: "No TypeScript source files (.ts or .tsx) were found.",
  },
  python: {
    kinds: ["py"],
    find: (files) => anyFile(files, ["py"], hasCode),
    found: (file) => `Found Python source in ${file.path}.`,
    missing: "No Python source files (.py) were found.",
  },
  css: {
    kinds: ["css"],
    find: (files) => anyFile(files, ["css"], (f) => /\{[^{}]*[\w-]+\s*:\s*[^{}]+\}/.test(f.code)),
    found: (file) => `Found styles in ${file.path}.`,
    missing: "No .css file with styles was found.",
  },
  react: {
    kinds: JS_KINDS,
    find(files) {
      const imported = anyFile(files, JS_KINDS, (f) => jsImports(f, "react|react-dom"));
      const component = anyFile(files, JS_KINDS, (f) =>
        /\bfunction\s+[A-Z]\w*|\b(const|let)\s+[A-Z]\w*\s*[:=]|\bclass\s+[A-Z]\w*\s+extends\b/.test(f.code)
        && /(\breturn|=>)\s*\(?\s*<([A-Za-z>])|\bcreateElement\(/.test(f.code));
      return imported && component;
    },
    found: (file) => `Found a React import and a component in ${file.path}.`,
    missing: "A React import together with a component was not found.",
    dependency: "react",
  },
  fastapi: {
    kinds: ["py"],
    find: (files) => anyFile(files, ["py"], (f) =>
      /^[ \t]*(from\s+fastapi(\.\w+)*\s+import\b|import\s+fastapi\b)/m.test(f.code)
      && /^[ \t]*@[\w.]+\.(get|post|put|patch|delete|options|head|websocket|api_route)\s*\(|\.add_api_route\s*\(/m.test(f.code)),
    found: (file) => `Found a FastAPI import and a route in ${file.path}.`,
    missing: "A file with both a FastAPI import and a route was not found.",
    dependency: "fastapi",
  },
  sql: {
    kinds: ["sql", "py", "js", "ts"],
    find: (files) => anyFile(files, ["sql"], (f) => SQL_START.test(f.code.replace(/^\s+/, "")))
      || anyFile(files, ["sql"], (f) => /(^|;)\s*(select|insert|update|delete|create|alter)\s/i.test(f.code))
      || anyFile(files, ["py", "js", "ts"], (f) => f.strings.some((text) => SQL_START.test(text))),
    found: (file) => `Found SQL in ${file.path}.`,
    missing: "No SQL queries or .sql files were found.",
  },
  "node.js": {
    kinds: JS_KINDS,
    find(files) {
      if (!files.some((f) => /(^|\/)package\.json$/.test(f.path))) return undefined;
      return anyFile(files, JS_KINDS, (f) => jsImports(f, SERVER_MODULES));
    },
    found: (file) => `Found a package.json and server code in ${file.path}.`,
    missing: "A package.json together with server code was not found.",
  },
};

// Says where a library is listed. It supports the result but does not decide it.
function dependencyNote(files, name) {
  if (!name) return "";
  const listed = files.find((file) => {
    if (/(^|\/)package\.json$/.test(file.path)) {
      try {
        const json = JSON.parse(file.content);
        return Boolean(json.dependencies?.[name] || json.devDependencies?.[name]);
      } catch {
        return false;
      }
    }
    return DEPENDENCY_FILE.test(file.path) && new RegExp(`(^|["'\\s])${name}(\\b|\\[)`, "im").test(file.content);
  });
  return listed ? ` ${listed.path} lists ${name}.` : ` No dependency file read lists ${name}.`;
}

function checkSkill(skill, files, unread, complete) {
  const rule = RULES[skill.toLowerCase()];
  if (!rule) return { skill, ...unchecked("There is no automatic check for this skill.") };
  const match = rule.find(files);
  if (match) return { skill, ...passed(rule.found(match) + dependencyNote(files, rule.dependency)) };
  // Only say "failed" when every file that could hold the evidence was read.
  if (!complete || unread.some((entry) => rule.kinds.includes(kindOf(entry.path)))) {
    return { skill, ...unchecked("Not found in the files that could be read, but not every file was read.") };
  }
  return { skill, ...failed(rule.missing + dependencyNote(files, rule.dependency)) };
}

// --- Demo link ---

// Returns why a link may not be opened, or "" when it may.
export function unsafeDemoReason(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "The demo link is not a valid address.";
  }
  if (url.protocol !== "https:") return "The demo link must start with https://.";
  if (url.username || url.password) return "The demo link must not contain a user name or password.";
  if (url.port) return "The demo link must not name a port.";
  const host = url.hostname.toLowerCase().replace(/\.+$/, "");
  // The URL parser turns other ways of writing an IPv4 address into dotted numbers.
  if (host.startsWith("[") || /^\d+(\.\d+){3}$/.test(host)) return "The demo link must use a name, not an IP address.";
  if (!host.includes(".") || /(^|\.)(localhost|local|localdomain|internal|lan|home|home\.arpa|intranet)$/.test(host)) {
    return "The demo link must be a public address.";
  }
  return "";
}

async function checkDemo(demoUrl, fetcher) {
  if (!demoUrl) return unchecked("No demo link was given.");
  let url = String(demoUrl);
  const signal = AbortSignal.timeout(LIMITS.demoMs);
  for (let redirects = 0; ; redirects += 1) {
    const reason = unsafeDemoReason(url);
    if (reason) return failed(redirects ? `The demo redirected to an address that is not allowed. ${reason}` : reason);
    let response;
    try {
      // No GitHub token here: this address belongs to the applicant.
      response = await fetcher(url, { redirect: "manual", signal, headers: { "User-Agent": "provn" } });
      await response.body?.cancel();
    } catch {
      return unchecked("The demo did not answer in time or could not be reached.");
    }
    const { status } = response;
    if (status >= 200 && status < 300) return passed(`The demo answered with status ${status}.`);
    const next = response.headers.get("location");
    if (status >= 300 && status < 400 && next) {
      if (redirects >= LIMITS.redirects) return failed(`The demo redirected more than ${LIMITS.redirects} times.`);
      try {
        url = new URL(next, url).href;
      } catch {
        return failed("The demo redirected to an address that is not valid.");
      }
      continue;
    }
    if (status === 429) return unchecked("The demo is limiting requests, so this was not checked.");
    return failed(`The demo answered with status ${status}.`);
  }
}

// --- Warnings ---

function warningsFor(meta, commits, now) {
  const warnings = [];
  if (meta.fork) warnings.push("The repository is a fork.");
  const age = (now - Date.parse(meta.created_at)) / 86_400_000;
  if (age < LIMITS.newRepoDays) warnings.push(`The repository was created less than ${LIMITS.newRepoDays} days ago.`);
  if (!commits) return warnings;
  if (commits.length < LIMITS.thinCommits) {
    warnings.push(`The history is thin: ${commits.length} commit${commits.length === 1 ? "" : "s"}.`);
  }
  const logins = commits.map((commit) => commit.author?.login).filter((login) => login && !login.endsWith("[bot]"));
  if (meta.owner?.type === "Organization") {
    if (new Set(logins).size > 1) warnings.push("Recent commits come from more than one author.");
  } else {
    const owner = String(meta.owner?.login ?? "").toLowerCase();
    const others = logins.filter((login) => login.toLowerCase() !== owner).length;
    if (others) warnings.push(`${others} of the last ${commits.length} commits are by other GitHub accounts.`);
  }
  const unlinked = commits.filter((commit) => !commit.author).length;
  if (unlinked) warnings.push(`${unlinked} of the last ${commits.length} commits are not linked to a GitHub account.`);
  return warnings;
}

// --- The whole run ---

export async function runChecks({ repoUrl, code, claimedSkills, demoUrl } = {}, { fetch: fetcher, githubToken, now } = {}) {
  const skills = [...new Set((Array.isArray(claimedSkills) ? claimedSkills : [])
    .filter((skill) => typeof skill === "string" && skill.trim())
    .map((skill) => skill.trim().slice(0, 40)))].slice(0, LIMITS.skills);
  const results = { repo: null, ownership: null, skills: [], demo: null, warnings: [] };
  const demo = checkDemo(demoUrl, fetcher);

  // Used when the repository itself cannot be read.
  async function stop(repo, rest) {
    results.repo = repo;
    results.ownership = { ...rest };
    results.skills = skills.map((skill) => ({ skill, ...rest }));
    results.demo = await demo;
    return { results, files: [] };
  }

  const target = parseRepoUrl(repoUrl);
  if (!target) {
    return stop(failed("The repository link must look like https://github.com/owner/repository."),
      unchecked("The repository link is not valid."));
  }
  const get = githubClient(fetcher, githubToken);
  const base = `/repos/${target.owner}/${target.repo}`;
  const meta = await get(base);
  if (meta.status === 404 || meta.data?.private) {
    return stop(failed("The repository was not found. It must exist and be public."),
      unchecked("The repository could not be opened."));
  }
  if (meta.status !== 200) return stop(unchecked(unreachable(meta)), unchecked(unreachable(meta)));
  results.repo = passed("GitHub lists it as public.");

  const branch = encodeURIComponent(meta.data.default_branch || "main");
  const tree = await get(`${base}/git/trees/${branch}?recursive=1`);
  const commits = await get(`${base}/commits?per_page=${LIMITS.commits}`);
  const when = now === undefined ? Date.now() : new Date(typeof now === "function" ? now() : now).getTime();
  // 409 is GitHub's answer for a repository with no commits.
  results.warnings = warningsFor(meta.data, commits.status === 409 ? [] : commits.data, when);

  const empty = tree.status === 409;
  if (tree.status !== 200 && !empty) {
    results.ownership = unchecked(unreachable(tree));
    results.skills = skills.map((skill) => ({ skill, ...unchecked(unreachable(tree)) }));
    results.demo = await demo;
    return { results, files: [] };
  }
  const entries = (tree.data?.tree ?? []).filter((entry) => entry.type === "blob");
  const truncated = Boolean(tree.data?.truncated);
  const blob = (entry) => get(`${base}/git/blobs/${encodeURIComponent(entry.sha)}`);

  const proof = entries.find((entry) => entry.path === "provn-verify.txt");
  const missingProof = "provn-verify.txt was not found at the top of the repository.";
  if (!code) results.ownership = unchecked("Ownership of the repository is not checked in this demo.");
  else if (!proof) results.ownership = truncated ? unchecked("The file list was cut short.") : failed(missingProof);
  else if (proof.size > 4_000) results.ownership = failed("provn-verify.txt should hold only the code.");
  else {
    const answer = await blob(proof);
    if (answer.status !== 200) results.ownership = unchecked(unreachable(answer));
    else {
      results.ownership = decodeBlob(answer.data).split(/\s+/).includes(code)
        ? passed("provn-verify.txt holds the one-time code.")
        : failed("provn-verify.txt does not hold the one-time code.");
    }
  }

  const { chosen, unread } = chooseFiles(entries);
  const answers = await Promise.all(chosen.map(blob));
  const files = [];
  chosen.forEach((entry, i) => {
    if (answers[i].status !== 200) return unread.push(entry);
    const content = decodeBlob(answers[i].data);
    const kind = kindOf(entry.path);
    let parsed = { code: "", text: "", strings: [] };
    if (isSource(entry.path)) parsed = scan(content, languageOf(entry.path));
    else if (kind === "css") parsed.code = content.replace(/\/\*[\s\S]*?\*\//g, "");
    else if (kind === "sql") parsed.code = content.replace(/\/\*[\s\S]*?\*\/|--.*$/gm, "");
    files.push({ path: entry.path, content, kind, ...parsed });
  });

  results.skills = skills.map((skill) => checkSkill(skill, files, unread, !truncated));
  results.demo = await demo;
  return { results, files: files.map(({ path, content }) => ({ path, content })) };
}

// --- What the applicant's page said, against what the server found ---

// A difference counts only between "passed" and "failed". "not_checked" on either side
// usually means GitHub was rate limited at one of the two times.
export function compareClaimed(claimed, results) {
  const flags = [];
  if (!claimed || typeof claimed !== "object" || !results) return flags;
  const decided = (status) => status === "passed" || status === "failed";
  function compare(name, said, found) {
    if (!decided(said?.status) || !decided(found?.status) || said.status === found.status) return;
    flags.push({
      type: "tampered_result",
      detail: `${name}: the application said "${said.status}", but the server's own check says "${found.status}".`,
    });
  }
  compare("Repository", claimed.repo, results.repo);
  compare("Ownership code", claimed.ownership, results.ownership);
  compare("Demo link", claimed.demo, results.demo);
  const found = new Map((results.skills ?? []).map((item) => [String(item.skill).toLowerCase(), item]));
  const said = Array.isArray(claimed.skills) ? claimed.skills.slice(0, LIMITS.skills) : [];
  for (const item of said) {
    if (typeof item?.skill !== "string") continue;
    const match = found.get(item.skill.toLowerCase());
    if (match) compare(match.skill, item, match);
    else if (item.status === "passed") {
      flags.push({
        type: "tampered_result",
        detail: `${item.skill.slice(0, 40)}: the application said "passed", but the server did not check this skill.`,
      });
    }
  }
  return flags;
}
