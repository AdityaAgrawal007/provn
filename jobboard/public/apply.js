// Applying: the one-time code, the evidence check, sending, the links that come back and the
// sample run. Everything here starts from a button the applicant presses. No agent action
// calls this file, and it gives agents nothing.
import { ApiError, apiBase, request } from "./api.js";

const FORM_KEY = "provn-apply-v1";
const SENT_KEY = "provn-sent-v1";

// The sample run: a made-up applicant and a draft written in advance. No AI, no GitHub.
// The repository and demo are the ones in the server's recruiter/src/sample/.
export const SAMPLE_RUN = {
  jobId: "backend",
  name: "Sample Applicant",
  email: "sample.applicant@example.com",
  repoUrl: "https://github.com/provn-sample/shipment-tracker",
  demoUrl: "https://shipment-tracker.example/",
  codeId: "sample",
  claimedSkills: ["Python", "FastAPI", "SQL"],
  draft: [
    "Application for Backend Developer, Northwind Labs (made up)",
    "",
    "From my resume and projects:",
    "- Python, FastAPI: Built a shipment tracking API in Python with FastAPI.",
    "- SQL: Wrote the SQL queries behind its delivery reports.",
  ].join("\n"),
};

export const STATUS_WORDS = { passed: "Passed", failed: "Failed", not_checked: "Not checked" };

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

const field = (id) => document.querySelector(`#${id}`);
const say = (id, text) => { field(id).textContent = text; };

function read(key) {
  try {
    return JSON.parse(globalThis.localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    globalThis.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// "https://github.com/owner/repo", or "" when the address is anything else.
export function repoAddress(text) {
  const match = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(String(text).trim());
  return match ? `https://github.com/${match[1]}/${match[2]}` : "";
}

// A public https address, or "" when the address is anything else.
export function demoAddress(text) {
  try {
    const url = new URL(String(text).trim());
    const host = url.hostname;
    const local = host === "localhost" || host.endsWith(".localhost") || host.startsWith("[") || /^[\d.]+$/.test(host);
    return url.protocol === "https:" && host.includes(".") && !local ? url.href : "";
  } catch {
    return "";
  }
}

// A link from the server is shown only if it is a web address.
function webLink(text) {
  try {
    const url = new URL(text);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    return url.protocol === "https:" || (url.protocol === "http:" && local) ? url.href : "";
  } catch {
    return "";
  }
}

const oneCheck = (check) => ({
  status: Object.hasOwn(STATUS_WORDS, check?.status) ? check.status : "not_checked",
  detail: typeof check?.detail === "string" ? check.detail : "",
});

// The server's results in a known shape, so the page can always draw them.
export function readResults(results) {
  return {
    repo: oneCheck(results?.repo),
    ownership: oneCheck(results?.ownership),
    skills: (Array.isArray(results?.skills) ? results.skills : [])
      .map((item) => ({ skill: String(item?.skill), ...oneCheck(item) })),
    demo: oneCheck(results?.demo),
    warnings: (Array.isArray(results?.warnings) ? results.warnings : []).map(String),
  };
}

// A skill no job asks for, which the cheat switch claims as passed.
const INVENTED_SKILL = "Kubernetes";

// The demo switch "Try to cheat": a report that says every check passed, and that a skill
// nobody checked passed too. Northwind flags that even when the real checks all passed.
export function cheatedChecks(claimedSkills) {
  const passed = () => ({ status: "passed", detail: "" });
  return {
    repo: passed(),
    ownership: passed(),
    skills: [...claimedSkills, INVENTED_SKILL].map((skill) => ({ skill, ...passed() })),
    demo: passed(),
    warnings: [],
  };
}

// One line for each result, the status written out in words.
export function resultList(results) {
  const list = element("ul", "", "checks");
  const lines = [
    ["The repository exists and is public", results.repo],
    ["The one-time code is in it", results.ownership],
    ...results.skills.map((item) => [`The code uses ${item.skill}`, item]),
    ["The demo answers", results.demo],
  ];
  list.append(...lines.map(([label, check]) => element("li",
    `${STATUS_WORDS[check.status]}: ${label}.${check.detail ? ` ${check.detail}` : ""}`, check.status)));
  return list;
}

export class ApplicationFlow {
  base = apiBase();
  // The one-time code, with the repository it was given for.
  code = null;
  // The last evidence check, and the answers it was made for.
  proof = null;
  // The skills the applicant unticked, as "jobId:skill".
  unclaimed = new Set();
  busy = false;

  // Sent applications, newest first.
  entries = [];

  constructor(page, jobs) {
    this.page = page;
    this.jobs = jobs;
  }

  job() {
    return this.jobs.find((job) => job.id === this.page.selectedId) || null;
  }

  claimed(job = this.job()) {
    return job ? job.skills.filter((skill) => !this.unclaimed.has(`${job.id}:${skill}`)) : [];
  }

  // The code, if it was given for the repository now in the box and has not run out.
  liveCode() {
    const code = this.code;
    if (!code || code.repoUrl !== repoAddress(field("repo-url").value)) return null;
    return Date.parse(code.expiresAt) <= Date.now() ? null : code;
  }

  // What an evidence check depends on. A change here makes the old results out of date.
  signature() {
    return JSON.stringify([this.page.selectedId, repoAddress(field("repo-url").value),
      demoAddress(field("demo-url").value), this.liveCode()?.codeId, this.claimed()]);
  }

  // The results to draw in the proof margin for this job, or null.
  proofFor(jobId) {
    return this.proof?.jobId === jobId && this.proof.signature === this.signature() ? this.proof : null;
  }

  // Redraw everything that follows from the chosen job and the boxes.
  refresh() {
    if (typeof document === "undefined") return;
    this.drawSkills();
    this.drawCode();
    this.drawSummary();
  }

  changed() {
    this.persist();
    this.drawCode();
    if (this.proof && this.proof.signature !== this.signature()) {
      this.proof = null;
      say("check-status", "Something changed, so the earlier results were cleared. Check your evidence again.");
      this.page.renderDetail();
    }
    this.drawSummary();
  }

  persist() {
    write(FORM_KEY, {
      repoUrl: field("repo-url").value,
      demoUrl: field("demo-url").value,
      code: this.code,
      unclaimed: [...this.unclaimed],
    });
  }

  drawSkills() {
    const box = field("claimed-skills");
    const job = this.job();
    if (!job) {
      this.skillsFor = null;
      box.replaceChildren(element("p", "Choose a job first. Its skills appear here.", "caption"));
      return;
    }
    // Keep the same boxes while the job is the same, so keyboard focus stays.
    if (this.skillsFor === job.id) return;
    this.skillsFor = job.id;
    box.replaceChildren(...job.skills.map((skill) => {
      const label = element("label", "", "tick");
      const input = element("input");
      input.type = "checkbox";
      input.checked = !this.unclaimed.has(`${job.id}:${skill}`);
      input.addEventListener("change", () => {
        if (input.checked) this.unclaimed.delete(`${job.id}:${skill}`);
        else this.unclaimed.add(`${job.id}:${skill}`);
        this.changed();
        this.page.renderDetail();
      });
      label.append(input, element("span", skill));
      return label;
    }));
  }

  drawCode() {
    const code = this.liveCode();
    field("code-box").hidden = !code;
    if (!code) {
      say("code-value", "");
      say("code-help", "");
      return;
    }
    say("code-value", code.code);
    const until = new Date(code.expiresAt);
    say("code-help", `Make a file named ${code.file} in the top folder of your repository, put this code in it, then commit and push to the default branch.`
      + (Number.isNaN(until.getTime()) ? "" : ` The code works until ${until.toLocaleString()}.`));
  }

  // The demo result and the warnings, which belong to no single skill.
  drawSummary() {
    const proof = this.proofFor(this.page.selectedId);
    const box = field("check-summary");
    if (!proof) {
      box.replaceChildren();
      return;
    }
    const { demo, warnings } = proof.results;
    box.replaceChildren(
      element("p", `Demo: ${STATUS_WORDS[demo.status].toLowerCase()}. ${demo.detail}`.trim()),
      ...warnings.map((warning) => element("p", `Warning: ${warning}`)),
    );
  }

  // The boxes that need fixing, as [id, sentence].
  problems({ forSend }) {
    const found = [];
    const job = this.job();
    if (!job) found.push(["jobs", "Choose a job from the open jobs."]);
    if (forSend) {
      if (!field("applicant-name").value.trim()) found.push(["applicant-name", "Type your name."]);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field("applicant-email").value.trim())) {
        found.push(["applicant-email", "Type an email address Northwind Labs can reach you at."]);
      }
      if (!field("draft").value.trim()) found.push(["draft", "Your draft is empty. Write it, or ask the assistant to draft it."]);
    }
    if (!repoAddress(field("repo-url").value)) {
      found.push(["repo-url", "Give the repository as https://github.com/your-name/your-project."]);
    }
    const demo = field("demo-url").value.trim();
    if (demo && !demoAddress(demo)) found.push(["demo-url", "The demo address must be a public https address, or leave it empty."]);
    if (job && !this.claimed(job).length) found.push(["claimed-skills", "Tick at least one skill you claim."]);
    if (!found.length && !this.liveCode()) {
      found.push(["get-code", "Get a one-time code for this repository first."]);
    }
    return found;
  }

  // Shows the problems by the button that was pressed, and moves to the first one.
  refuse(statusId, problems) {
    say(statusId, problems.map(([, sentence]) => sentence).join(" "));
    if (problems.length) field(problems[0][0]).focus?.();
    return problems.length > 0;
  }

  // Runs one request at a time, with the button marked while it waits.
  async run(button, statusId, waiting, task) {
    if (this.busy) return;
    this.busy = true;
    button.setAttribute("aria-busy", "true");
    say(statusId, waiting);
    try {
      await task();
    } catch (error) {
      if (!(error instanceof ApiError)) console.error(error);
      say(statusId, error instanceof ApiError ? error.message : "Something went wrong on this page. Try again.");
    } finally {
      this.busy = false;
      button.removeAttribute("aria-busy");
    }
  }

  async getCode() {
    const repoUrl = repoAddress(field("repo-url").value);
    if (!repoUrl) {
      this.refuse("code-status", [["repo-url", "Give the repository as https://github.com/your-name/your-project."]]);
      return;
    }
    await this.run(field("get-code"), "code-status", "Asking Northwind Labs for a code…", async () => {
      const data = await request(this.base, "POST", "/api/code", { repoUrl });
      if (typeof data.codeId !== "string" || typeof data.code !== "string") {
        throw new ApiError("Northwind Labs sent no code. Try again later.");
      }
      this.code = { repoUrl, codeId: data.codeId, code: data.code, file: String(data.file || "provn-verify.txt"), expiresAt: data.expiresAt };
      this.changed();
      say("code-status", "Here is your code. Add it to your repository, then check your evidence.");
    });
  }

  // What the check and the application both send about the code.
  evidence() {
    const demoUrl = demoAddress(field("demo-url").value);
    return {
      jobId: this.job().id,
      repoUrl: repoAddress(field("repo-url").value),
      codeId: this.liveCode().codeId,
      ...(demoUrl ? { demoUrl } : {}),
      claimedSkills: this.claimed(),
    };
  }

  async check() {
    if (this.refuse("check-status", this.problems({ forSend: false }))) return;
    const body = this.evidence();
    const signature = this.signature();
    await this.run(field("check-evidence"), "check-status", "Checking your repository. This can take a little while…", async () => {
      const data = await request(this.base, "POST", "/api/precheck", body);
      if (signature !== this.signature()) {
        say("check-status", "Something changed while checking. Check your evidence again.");
        return;
      }
      this.proof = { jobId: body.jobId, signature, results: readResults(data.results) };
      this.page.renderDetail();
      this.drawSummary();
      say("check-status", "Checked. The results are in the proof margin beside each skill. Nothing was sent as an application.");
    });
  }

  // The application as it will be sent. cheat alters only the report of the checks.
  application(cheat) {
    const evidence = this.evidence();
    const real = this.proofFor(evidence.jobId)?.results;
    const claimedChecks = cheat ? cheatedChecks(evidence.claimedSkills) : real;
    return {
      ...evidence,
      name: field("applicant-name").value.trim(),
      email: field("applicant-email").value.trim(),
      draft: field("draft").value.trim(),
      ...(claimedChecks ? { claimedChecks } : {}),
    };
  }

  sampleApplication(cheat) {
    const { jobId, name, email, repoUrl, demoUrl, codeId, draft, claimedSkills } = SAMPLE_RUN;
    return {
      jobId, name, email, repoUrl, demoUrl, codeId, draft, claimedSkills: [...claimedSkills], sample: true,
      ...(cheat ? { claimedChecks: cheatedChecks(claimedSkills) } : {}),
    };
  }

  // Everything that will be sent, shown before the applicant presses "Send application".
  review(body, statusId, cheat) {
    const job = this.jobs.find((item) => item.id === body.jobId);
    const dialog = element("dialog", "", "assistant-review apply-review");
    dialog.setAttribute("aria-labelledby", "review-heading");
    const heading = element("h2", body.sample ? "Review the sample application" : "Review your application");
    heading.id = "review-heading";
    heading.tabIndex = -1;
    const list = element("dl");
    for (const [name, value] of [
      ["Job", `${job.title}, ${job.company}`],
      ["Name", body.sample ? `${body.name} (made up)` : body.name],
      ["Email", body.email],
      ["Repository", body.repoUrl],
      ["Demo", body.demoUrl || "None"],
      ["Skills you claim", body.claimedSkills.join(", ")],
    ]) list.append(element("dt", name), element("dd", value));
    const nodes = [heading, list, element("h3", "Draft"), element("pre", body.draft),
      element("p", "This goes to the Northwind Labs server (a made-up company). Northwind checks the repository itself. It keeps your name, email, draft, links, check results, interview answers, timing and tab and paste counts for 30 days, or until you use your delete link.")];
    if (cheat) {
      nodes.push(element("p", `Try to cheat is on: the report of checks sent with this says every check passed, and adds ${INVENTED_SKILL}, which nobody checked. Northwind runs the checks again and flags the difference.`, "cheat-note"));
    }
    const send = element("button", "Send application", "primary");
    send.type = "button";
    const back = element("button", "Go back", "assistant-decline");
    back.type = "button";
    back.addEventListener("click", () => dialog.close("back"));
    send.addEventListener("click", async (event) => {
      // Only a person's press sends. A click made by a script does not.
      if (event.isTrusted === false) return;
      dialog.close("send");
      await this.send(body, statusId);
    });
    dialog.addEventListener("close", () => dialog.remove());
    const buttons = element("p", "", "buttons");
    buttons.append(send, back);
    dialog.append(...nodes, buttons);
    document.body.append(dialog);
    dialog.showModal();
    // Start at the top, not on "Send application", so a repeated Enter cannot send.
    heading.focus?.();
    return dialog;
  }

  openReview() {
    if (this.refuse("send-status", this.problems({ forSend: true }))) return null;
    say("send-status", "");
    return this.review(this.application(field("cheat").checked), "send-status", field("cheat").checked);
  }

  openSampleReview() {
    const cheat = field("sample-cheat").checked;
    say("sample-status", "");
    return this.review(this.sampleApplication(cheat), "sample-status", cheat);
  }

  // Only the review dialog's button calls this.
  async send(body, statusId) {
    const button = field(body.sample ? "sample-review" : "review-application");
    await this.run(button, statusId, "Sending…", async () => {
      const data = await request(this.base, "POST", "/api/applications", body);
      const interviewUrl = webLink(data.interviewUrl);
      const reviewUrl = webLink(data.reviewUrl);
      if (!interviewUrl || !reviewUrl || typeof data.manageToken !== "string") {
        throw new ApiError("Northwind Labs answered without your links. The application may have arrived.");
      }
      const job = this.jobs.find((item) => item.id === body.jobId);
      const entry = {
        jobTitle: job.title, sample: Boolean(body.sample), sentAt: new Date().toISOString(),
        interviewUrl, reviewUrl, manageToken: data.manageToken,
      };
      this.entries = [entry, ...this.entries];
      const saved = write(SENT_KEY, this.entries);
      this.drawSent();
      say(statusId, `Sent. Your interview, review and delete links are under "Sent applications".${saved ? "" : " This browser would not save them, so copy them now."}`);
      field("sent-heading").focus?.();
      if (body.sample) await this.showSampleChecks(reviewUrl);
    });
  }

  // What Northwind found for the sample application, read back from its review.
  async showSampleChecks(reviewUrl) {
    const token = new URL(reviewUrl).hash.slice(1);
    try {
      const data = await request(this.base, "GET", `/api/review/${encodeURIComponent(token)}`);
      field("sample-results").replaceChildren(
        element("h3", "Sample checks, as Northwind ran them"),
        resultList(readResults(data.checks)),
      );
    } catch {
      field("sample-results").replaceChildren(element("p", "The sample results could not be loaded here. Open the review link instead."));
    }
  }

  drawSent() {
    const list = field("sent-list");
    field("sent-empty").hidden = this.entries.length > 0;
    list.replaceChildren(...this.entries.map((entry) => {
      const item = element("li");
      const when = new Date(entry.sentAt);
      const title = `${entry.jobTitle}${entry.sample ? " (sample)" : ""}`;
      const link = (text, href) => {
        const anchor = element("a", text);
        anchor.href = href;
        anchor.target = "_blank";
        anchor.rel = "noopener";
        return anchor;
      };
      const links = element("p", "", "links");
      const remove = element("button", "Delete this application", "plain");
      remove.type = "button";
      remove.addEventListener("click", () => this.remove(entry, remove));
      links.append(link("Take the timed interview", webLink(entry.interviewUrl)),
        link("See what the recruiter sees", webLink(entry.reviewUrl)));
      item.append(element("h3", title),
        element("p", Number.isNaN(when.getTime()) ? "Sent" : `Sent ${when.toLocaleString()}`, "caption"), links, remove);
      return item;
    }));
  }

  async remove(entry, button) {
    if (globalThis.confirm?.("Delete this application from Northwind Labs? This cannot be undone.") === false) return;
    await this.run(button, "sent-status", "Deleting…", async () => {
      try {
        await request(this.base, "DELETE", `/api/applications/${encodeURIComponent(entry.manageToken)}`);
      } catch (error) {
        // Already gone, for example after 30 days.
        if (error.status !== 404) throw error;
      }
      this.entries = this.entries.filter((other) => other.manageToken !== entry.manageToken);
      write(SENT_KEY, this.entries);
      this.drawSent();
      say("sent-status", "Deleted.");
      field("sent-heading").focus?.();
    });
  }

  // Empties the boxes of this part. The links to sent applications stay.
  clear() {
    field("repo-url").value = "";
    field("demo-url").value = "";
    field("cheat").checked = false;
    this.code = null;
    this.proof = null;
    this.unclaimed.clear();
    this.skillsFor = null;
    for (const id of ["code-status", "check-status", "send-status"]) say(id, "");
    try {
      globalThis.localStorage.removeItem(FORM_KEY);
    } catch {
      // Storage is refused.
    }
    this.page.renderDetail();
    this.refresh();
  }

  start() {
    const stored = read(FORM_KEY) || {};
    field("repo-url").value = typeof stored.repoUrl === "string" ? stored.repoUrl : "";
    field("demo-url").value = typeof stored.demoUrl === "string" ? stored.demoUrl : "";
    this.code = typeof stored.code?.codeId === "string" ? stored.code : null;
    this.unclaimed = new Set(Array.isArray(stored.unclaimed) ? stored.unclaimed : []);
    const sent = read(SENT_KEY);
    this.entries = Array.isArray(sent) ? sent.filter((entry) => typeof entry?.manageToken === "string") : [];
    for (const id of ["repo-url", "demo-url"]) field(id).addEventListener("input", () => {
      const had = Boolean(this.proof);
      this.changed();
      if (had && !this.proof) say("send-status", "");
    });
    field("get-code").addEventListener("click", () => this.getCode());
    field("check-evidence").addEventListener("click", () => this.check());
    field("review-application").addEventListener("click", () => this.openReview());
    field("sample-open").addEventListener("click", () => {
      field("sample-panel").hidden = false;
      field("sample-open").setAttribute("aria-expanded", "true");
      say("sample-draft", SAMPLE_RUN.draft);
      field("sample-heading").focus?.();
    });
    field("sample-review").addEventListener("click", () => this.openSampleReview());
    this.drawSent();
    this.refresh();
  }
}
