// The job board page. The buttons and the assistant both use App.page and App.desk.
import { ApplicationFlow, STATUS_WORDS, element } from "./apply.js";
import { checkClaims, mentions, stripPersonal } from "./profile.js";

const CAREER_PAGE = { name: "Northwind Labs career page", url: "https://provn-careers.provn-apply.workers.dev/" };

const HOW_TO_APPLY = {
  steps: [
    "Paste your resume and projects into the box 'Your resume and projects' on this page. It is saved only in this browser.",
    "Ask the assistant to tailor it for one job. Lines quoted from your resume appear in the draft box.",
    "Edit the draft yourself, and type your name and email.",
    "Under 'Prove it and apply', give your GitHub repository (and a demo address if you have one) and press 'Get my one-time code'.",
    "Put the code in a file named provn-verify.txt in that repository, commit and push, then press 'Check my evidence'.",
    "Press 'Review application', read it, then press 'Send application'. You get interview, review and delete links.",
  ],
  status: "You can apply on this page. Only you can get the code, check the evidence and send: the assistant cannot. No AI key? Use 'Try the sample run'.",
};

const STORE_KEY = "provn-application-v1";

const JOBS = [
  { id: "frontend", title: "Frontend Developer", company: "Northwind Labs (made up)", location: "Remote, India",
    summary: "Build the screens of a logistics dashboard.", skills: ["JavaScript", "React", "CSS"] },
  { id: "backend", title: "Backend Developer", company: "Northwind Labs (made up)", location: "Pune",
    summary: "Build the APIs that track shipments.", skills: ["Python", "FastAPI", "SQL"] },
  { id: "fullstack", title: "Full-stack Intern", company: "Northwind Labs (made up)", location: "Remote, India",
    summary: "Ship small features from database to screen.", skills: ["TypeScript", "Node.js", "SQL"] },
];

// What the check looks for in the code, for each skill.
const LOOKS_FOR = {
  JavaScript: ".js, .jsx, .mjs or .cjs source files",
  React: "a React import and a component",
  CSS: ".css files with styles",
  Python: ".py source files",
  FastAPI: "a FastAPI import and a route",
  SQL: "SQL queries or .sql files",
  TypeScript: ".ts or .tsx source files",
  "Node.js": "a package.json and server code",
};

// One row of the page: the claim on the left, its note in the proof margin.
function row(tag, className, left, note = []) {
  const node = element(tag, "", `row ${className}`);
  const claim = element("div", "", "claim-side");
  const margin = element("div", "", "note");
  claim.append(...left);
  margin.append(...note);
  node.append(claim, margin);
  return node;
}

// What the margin says about one claim, from the last evidence check if there is one.
function outcome(skill, claimed, results) {
  const texts = ["The repository exists and is public", "A one-time code we give you appears in it",
    `The code uses ${skill}: ${LOOKS_FOR[skill] || "files that use it"}`];
  if (!claimed) return { state: "not_checked", word: "Not claimed", aside: "You unticked it", texts, checks: [] };
  if (!results) return { state: "not_checked", word: "Not checked yet", aside: "Press Check my evidence", texts, checks: [] };
  const checks = [results.repo, results.ownership,
    results.skills.find((item) => item.skill === skill) || { status: "not_checked", detail: "" }];
  const state = checks.some((check) => check.status === "failed") ? "failed"
    : checks.every((check) => check.status === "passed") ? "passed" : "not_checked";
  return { state, word: STATUS_WORDS[state], aside: "Checked by Northwind Labs", texts, checks };
}

// A claim with its query mark, joined to its checks in the margin.
function claimRow(name, caption, { state, word, aside, texts, checks: found }) {
  const line = element("div", "", "claim-line");
  const lead = element("span", "", "lead");
  const query = element("span", state === "passed" ? "\u2713" : "?", "query");
  lead.setAttribute("aria-hidden", "true");
  query.setAttribute("aria-hidden", "true");
  line.append(element("h3", name), lead, query);
  const status = element("p", "", "status");
  status.append(element("strong", word), element("span", aside));
  const checks = element("ul", "", "checks");
  checks.setAttribute("aria-label", `Checks for ${name}`);
  checks.append(...texts.map((text, index) => {
    const check = found[index];
    if (!check) return element("li", text);
    const detail = check.detail ? ` \u2014 ${check.detail}` : "";
    return element("li", `${STATUS_WORDS[check.status]}: ${text}${detail}`, check.status);
  }));
  return row("article", `claim ${state}`, [line, element("p", caption, "caption")], [status, checks]);
}

function marginHeading() {
  return [
    element("h2", "Proof margin"),
    element("p", "Each required skill stays marked until its code is checked. Northwind Labs runs the checks when you press Check my evidence."),
  ];
}

function link(text, href) {
  const anchor = element("a", text);
  anchor.href = href;
  return anchor;
}

function emptyDetail() {
  const sample = element("p", "", "caption");
  sample.append(link("No AI key? Try the sample run", "#sample"));
  return [
    row("div", "head", [
      element("h2", "Choose a job"),
      element("p", "Pick one from the open jobs to see the skills it needs and how each one is checked.", "sum"),
      sample,
    ], marginHeading()),
    claimRow("A skill you claim", "Every required skill gets its own mark, like this one.",
      { state: "not_checked", word: "Not checked yet", aside: "Choose a job",
        texts: ["The repository exists and is public", "A one-time code we give you appears in it", "The code uses that skill"], checks: [] }),
  ];
}

function jobDetail(job, claimed, proof) {
  const next = element("p", "", "jump");
  next.append(link("Add your repository and apply", "#apply"), link("Try the sample run", "#sample"));
  return [
    row("div", "head", [
      element("h2", job.title),
      element("p", `${job.company} · ${job.location}`, "meta"),
      element("p", job.summary, "sum"),
    ], marginHeading()),
    row("div", "repo", [next]),
    // Narrow screens show the margin heading here instead, next to the first claim.
    row("div", "subhead", [element("h2", "Skills this job requires")], marginHeading()),
    ...job.skills.map((skill, index) => claimRow(
      skill,
      `Required skill ${index + 1} of ${job.skills.length}`,
      outcome(skill, claimed.includes(skill), proof?.results),
    )),
  ];
}

class JobBoard {
  selectedId = null;
  // Set below. It holds the applicant's evidence check, which agents are never given.
  flow = null;

  getState() {
    return structuredClone({ jobs: JOBS, selectedJobId: this.selectedId, howToApply: HOW_TO_APPLY, careerPage: CAREER_PAGE });
  }

  selectJob(id) {
    if (!JOBS.some((job) => job.id === id)) return { ok: false, reason: "There is no job with that id." };
    this.selectedId = id;
    this.render();
    this.flow?.refresh();
    return { ok: true, selectedJobId: id };
  }

  render() {
    if (typeof document === "undefined") return;
    const list = document.querySelector("#jobs");
    // Build the cards once, then update them in place: replacing a focused button
    // would drop keyboard focus.
    if (!list.children.length) list.replaceChildren(...JOBS.map((job) => this.card(job)));
    JOBS.forEach((job, index) => this.mark(list.children[index], job.id === this.selectedId));
    this.renderDetail();
  }

  // The chosen job and its proof margin. It is outside the job list, so redrawing it
  // never takes focus from a job button.
  renderDetail() {
    const job = JOBS.find((item) => item.id === this.selectedId);
    const proof = job && this.flow?.proofFor(job.id);
    document.querySelector("#job-detail").replaceChildren(...(job
      ? jobDetail(job, this.flow?.claimed(job) ?? job.skills, proof) : emptyDetail()));
    document.querySelector("#selection-status").textContent = job
      ? `${job.title} selected. ${job.skills.length} skills, ${proof ? "evidence checked" : "none checked yet"}.`
      : "";
  }

  card(job) {
    const item = document.createElement("li");
    const add = (tag, text) => {
      const element = document.createElement(tag);
      element.textContent = text;
      item.append(element);
      return element;
    };
    add("h3", job.title);
    add("p", `${job.company} · ${job.location}`).className = "meta";
    add("p", job.summary);
    add("p", job.skills.join(" · ")).className = "skills";
    const button = add("button", "");
    button.type = "button";
    button.addEventListener("click", () => {
      this.selectJob(job.id);
      // On a phone the detail is below the job list, so bring it into view.
      if (globalThis.matchMedia?.("(max-width: 760px)").matches) {
        document.querySelector("#job-detail").scrollIntoView({ block: "start" });
      }
    });
    return item;
  }

  mark(item, selected) {
    item.className = selected ? "job selected" : "job";
    const button = item.querySelector("button");
    button.textContent = selected ? "Selected" : "Select this job";
    button.setAttribute("aria-pressed", String(selected));
  }
}

const field = (id) => document.querySelector(`#${id}`);

// The browser may refuse storage, for example when site data is blocked.
function storage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

// The resume box and the draft box. Agents read the resume only through getProfile(),
// write the draft only through saveDraft(), and never get the name or email fields.
class ApplicationDesk {
  // The draft that the last saveDraft() replaced, so the applicant can bring it back.
  previous = "";

  constructor(page) {
    this.page = page;
  }

  hidden() {
    return { name: field("applicant-name").value, email: field("applicant-email").value };
  }

  getProfile() {
    const resume = field("resume").value;
    if (!resume.trim()) {
      return { ok: false, reason: "The resume box is empty. Paste your resume and projects into 'Your resume and projects' on this page first." };
    }
    return {
      ok: true,
      selectedJobId: this.page.selectedId,
      jobs: JOBS.map(({ id, title, skills }) => ({ id, title, skills: [...skills] })),
      resumeText: stripPersonal(resume, this.hidden()),
      note: "Emails, phone numbers and links were removed as far as possible.",
    };
  }

  saveDraft(jobId, claims) {
    const job = JOBS.find((item) => item.id === jobId);
    if (!job) return { ok: false, reason: "There is no job with that id." };
    const resume = field("resume").value;
    if (!resume.trim()) return this.getProfile();
    const { accepted, rejected } = checkClaims(resume, claims, this.hidden());
    const shown = stripPersonal(resume, this.hidden());
    const missingSkills = job.skills.filter((skill) => !mentions(shown, skill));
    this.showNotes(job, missingSkills, rejected);
    if (!accepted.length) {
      const reasons = rejected.map((item) => item.reason).join(" ") || "There were no claims to save.";
      return { ok: false, reason: `The draft box was not changed. ${reasons}`, rejected, missingSkills };
    }
    // One bullet for each passage, with every skill it supports.
    const passages = new Map();
    for (const { skill, passage } of accepted) passages.set(passage, [...new Set([...(passages.get(passage) || []), skill])]);
    const draft = field("draft");
    if (draft.value.trim()) this.previous = draft.value;
    draft.value = [
      `Application for ${job.title}, ${job.company}`,
      "",
      "From my resume and projects:",
      ...[...passages].map(([passage, skills]) => `- ${skills.join(", ")}: ${passage}`),
    ].join("\n");
    field("restore-draft").hidden = !this.previous;
    this.page.selectJob(job.id);
    this.save();
    return {
      ok: true,
      jobId: job.id,
      savedSkills: accepted.map((item) => item.skill),
      rejected,
      missingSkills,
      message: "Saved to the draft box on this page for the applicant to edit. Nothing was sent.",
    };
  }

  // Written by code, so the applicant sees every gap even if the assistant leaves it out.
  showNotes(job, missingSkills, rejected) {
    const missing = missingSkills.map((skill) => `Your resume does not mention ${skill}.`);
    const other = rejected.map((item) => item.reason).filter((reason) => !missing.includes(reason));
    const lines = [...new Set([...missing, ...other])];
    field("draft-notes").replaceChildren(...(lines.length
      ? [element("p", `Left out of the draft for ${job.title}:`), ...lines.map((line) => element("p", line))]
      : [element("p", `Your resume mentions every skill listed for ${job.title}. That is not a check of your code.`)]));
  }

  restore() {
    if (!this.previous) return;
    const draft = field("draft");
    [draft.value, this.previous] = [this.previous, draft.value];
    this.save();
  }

  save() {
    const values = Object.fromEntries(["resume", "applicant-name", "applicant-email", "draft"]
      .map((id) => [id, field(id).value]));
    let saved = true;
    try {
      storage().setItem(STORE_KEY, JSON.stringify(values));
    } catch {
      saved = false;
    }
    field("profile-status").textContent = saved
      ? "Saved in this browser."
      : "This browser would not save it. Keep a copy: it is lost when you close the page.";
  }

  clear() {
    for (const id of ["resume", "applicant-name", "applicant-email", "draft"]) field(id).value = "";
    this.previous = "";
    field("restore-draft").hidden = true;
    field("draft-notes").replaceChildren();
    try {
      storage().removeItem(STORE_KEY);
      field("profile-status").textContent = "Cleared from this browser.";
    } catch {
      field("profile-status").textContent = "Cleared from the page. This browser would not change what it had saved.";
    }
  }

  start() {
    let values = {};
    try {
      values = JSON.parse(storage().getItem(STORE_KEY)) || {};
    } catch {
      // Nothing saved, or storage is refused.
    }
    for (const id of ["resume", "applicant-name", "applicant-email", "draft"]) {
      if (typeof values[id] === "string") field(id).value = values[id];
      field(id).addEventListener("input", () => this.save());
    }
    field("restore-draft").addEventListener("click", () => this.restore());
    field("clear-profile").addEventListener("click", () => {
      if (globalThis.confirm?.("Clear your resume, name, email, draft and repository from this browser? Links to sent applications stay.") === false) return;
      this.clear();
      this.page.flow?.clear();
    });
  }
}

const page = new JobBoard();
const desk = new ApplicationDesk(page);
export const App = { page, desk, apply: new ApplicationFlow(page, JOBS) };
page.flow = App.apply;
App.page.render();
if (typeof document !== "undefined") {
  App.desk.start();
  App.apply.start();
}
