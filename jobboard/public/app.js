// The job board page. The buttons and the assistant both use App.page and App.desk.
import { checkClaims, checkProject, mentions, readSections, stripPersonal } from "./profile.js";
import { QuickApply, element } from "./quick.js";
import { STORE_KEY, northwindOrigin } from "./share.js";

const CAREER_PAGE = { name: "Northwind Labs career page", url: "https://provn-careers.provn-apply.workers.dev/" };

const HOW_TO_APPLY = {
  steps: [
    "Under 'Your saved details', save your name, email and links, and paste your resume and projects. They are saved only in this browser.",
    "Ask the assistant to tailor your resume for one job. The draft box gets that job's skills, your most relevant project and lines quoted from your resume. Edit it yourself.",
    "Bluepeak Systems (Quick apply): choose the job, check the form already filled under 'Quick apply', press 'Review application', then 'Submit application'. It is a demo: nothing is sent anywhere.",
    "Northwind Labs roles: press 'Apply on Northwind's site'. There you fill its form again, by hand or with 'Fill from Provn', check your repository, send, and take a timed interview.",
  ],
  status: "Only you can submit or send an application: the assistant cannot. No AI key? Northwind's site has a sample run.",
};

const NORTHWIND = "Northwind Labs (made up)";

const JOBS = [
  { id: "frontend", title: "Frontend Developer", company: NORTHWIND, location: "Remote, India",
    summary: "Build the screens of a logistics dashboard.", skills: ["JavaScript", "React", "CSS"] },
  { id: "backend", title: "Backend Developer", company: NORTHWIND, location: "Pune",
    summary: "Build the APIs that track shipments.", skills: ["Python", "FastAPI", "SQL"] },
  { id: "fullstack", title: "Full-stack Intern", company: NORTHWIND, location: "Remote, India",
    summary: "Ship small features from database to screen.", skills: ["TypeScript", "Node.js", "SQL"] },
  { id: "product", title: "Junior Product Engineer", company: "Bluepeak Systems (made up)", location: "Bengaluru",
    summary: "Build a tool that matches resumes to job descriptions and produces a tailored resume.",
    skills: ["TypeScript", "React", "CSS"], quickApply: true },
];

const applyWay = (job) => (job.quickApply ? "Quick apply" : "Apply on Northwind's site");
const applyUrl = (job) => `${northwindOrigin()}/?job=${job.id}#apply`;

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

// What the margin says about one claim. Nothing is checked on this site.
function outcome(job, skill) {
  return job.quickApply
    ? { word: "Not checked", aside: "Bluepeak asks for no check", texts: ["No code check or interview for this job"] }
    : { word: "Not checked yet", aside: "Checked on Northwind's site", texts: ["The repository exists and is public",
 `The code uses ${skill}: ${LOOKS_FOR[skill] || "files that use it"}`] };
}

// A claim with its query mark, joined to its checks in the margin.
function claimRow(name, caption, { word, aside, texts }) {
  const line = element("div", "", "claim-line");
  const lead = element("span", "", "lead");
  const query = element("span", "?", "query");
  lead.setAttribute("aria-hidden", "true");
  query.setAttribute("aria-hidden", "true");
  line.append(element("h3", name), lead, query);
  const status = element("p", "", "status");
  status.append(element("strong", word), element("span", aside));
  const checks = element("ul", "", "checks");
  checks.setAttribute("aria-label", `Checks for ${name}`);
  checks.append(...texts.map((text) => element("li", text)));
  return row("article", "claim", [line, element("p", caption, "caption")], [status, checks]);
}

function marginHeading(job) {
  return [
    element("h2", "Proof margin"),
    element("p", job?.quickApply
      ? "Bluepeak Systems runs no code check and no interview for this job, so your claims stay marked."
      : "Each required skill stays marked until its code is checked. Northwind Labs checks it on its own site when you apply there."),
  ];
}

function link(text, href) {
  const anchor = element("a", text);
  anchor.href = href;
  return anchor;
}

function emptyDetail() {
  const sample = element("p", "", "caption");
  sample.append(link("No AI key? Try the sample run on Northwind's site", `${northwindOrigin()}/#sample`));
  return [
    row("div", "head", [
      element("h2", "Choose a job"),
      element("p", "Pick one from the open jobs to see the skills it needs and how you apply.", "sum"),
      sample,
    ], marginHeading()),
    claimRow("A skill you claim", "Every required skill gets its own mark, like this one.",
      { word: "Not checked yet", aside: "Choose a job",
        texts: ["The repository exists and is public", "The code uses that skill"] }),
  ];
}

function jobDetail(job) {
  const next = element("p", "", "jump");
  const why = element("p", job.quickApply
    ? "Your saved details are already in the form. Read them and submit, here."
    : "This listing does not take applications. You go to Northwind's site and fill its own form, again.", "caption");
  next.append(job.quickApply ? link("Quick apply", "#quick") : link("Apply on Northwind's site", applyUrl(job)));
  return [
    row("div", "head", [
      element("h2", job.title),
      element("p", `${job.company} · ${job.location}`, "meta"),
      element("p", job.summary, "sum"),
    ], marginHeading(job)),
    row("div", "repo", [next, why]),
    // Narrow screens show the margin heading here instead, next to the first claim.
    row("div", "subhead", [element("h2", "Skills this job requires")], marginHeading(job)),
    ...job.skills.map((skill, index) => claimRow(skill,
      `Required skill ${index + 1} of ${job.skills.length}`, outcome(job, skill))),
  ];
}

class JobBoard {
  selectedId = null;
  // Set below. The quick apply form, which agents are never given.
  quick = null;

  job() {
    return JOBS.find((job) => job.id === this.selectedId) || null;
  }

  getState() {
    const jobs = JOBS.map((job) => ({ ...job, howToApply: applyWay(job), ...(job.quickApply ? {} : { applyUrl: applyUrl(job) }) }));
    return structuredClone({ jobs, selectedJobId: this.selectedId, howToApply: HOW_TO_APPLY, careerPage: CAREER_PAGE });
  }

  selectJob(id) {
    if (!JOBS.some((job) => job.id === id)) return { ok: false, reason: "There is no job with that id." };
    this.selectedId = id;
    this.render();
    this.quick?.refresh();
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
    const job = this.job();
    document.querySelector("#job-detail").replaceChildren(...(job ? jobDetail(job) : emptyDetail()));
    document.querySelector("#selection-status").textContent = job
      ? `${job.title} selected. ${job.skills.length} skills, none checked yet.`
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
    add("p", applyWay(job)).className = job.quickApply ? "way quick" : "way";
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

// The draft's own labels for what it picked.
const SKILLS_LINE = "Skills for this job: ";
const PROJECT_LINE = "Most relevant project:";

const field = (id) => document.querySelector(`#${id}`);
const SAVED_FIELDS = ["resume", "applicant-name", "applicant-email", "applicant-repo", "applicant-demo", "draft"];

// The browser may refuse storage, for example when site data is blocked.
function storage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

// The saved details, resume box and draft box. Agents read the resume only through getProfile(),
// write the draft only through saveDraft(), and never get the name, email or link fields.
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
      jobs: JOBS.map(({ id, title, summary, skills }) => ({ id, title, summary, skills: [...skills] })),
      resumeText: stripPersonal(resume, this.hidden()),
      note: "Emails, phone numbers and links were removed as far as possible.",
    };
  }

  saveDraft(jobId, claims, project = "") {
    const job = JOBS.find((item) => item.id === jobId);
    if (!job) return { ok: false, reason: "There is no job with that id." };
    const resume = field("resume").value;
    if (!resume.trim()) return this.getProfile();
    const picked = checkProject(resume, project, this.hidden());
    // Only this job's skills are highlighted, spelled as the job spells them.
    const wanted = [];
    const others = [];
    for (const claim of claims) {
      const skill = job.skills.find((item) => item.toLowerCase() === claim.skill.trim().toLowerCase());
      if (skill) wanted.push({ ...claim, skill });
      else others.push({ skill: claim.skill, reason: `${claim.skill} is not one of this job's skills, so it is left out.` });
    }
    const checked = checkClaims(resume, wanted, this.hidden(), picked.line);
    const { accepted } = checked;
    const rejected = [...checked.rejected, ...others, ...(picked.reason ? [{ skill: "project", reason: picked.reason }] : [])];
    const shown = stripPersonal(resume, this.hidden());
    const missingSkills = job.skills.filter((skill) => !mentions(shown, skill));
    this.showNotes(job, missingSkills, rejected, picked.title);
    if (!accepted.length) {
      const reasons = rejected.map((item) => item.reason).join(" ") || "There were no claims to save.";
      return { ok: false, reason: `The draft box was not changed. ${reasons}`, rejected, missingSkills };
    }
    const draft = field("draft");
    if (draft.value.trim()) this.previous = draft.value;
    // Two sections, Skills and Projects, built only from the applicant's own lines.
    const matched = job.skills.filter((skill) => accepted.some((item) => item.skill === skill));
    const { projects, skills: listed } = readSections(resume);
    const otherSkills = listed.filter((item) => !job.skills.some((skill) => mentions(item, skill)));
    const score = (block) => job.skills.filter((skill) => mentions(block.join(" "), skill)).length
      + (block[0] === picked.title ? 100 : 0);
    const ordered = [...projects].sort((a, b) => score(b) - score(a));
    if (picked.title && !ordered.some((block) => block[0] === picked.title)) ordered.unshift([picked.title]);
    const used = ordered.flat().join("\n");
    const extra = [...new Set(accepted.map((item) => item.passage))].filter((passage) => !used.includes(passage));
    draft.value = [
      `Application for ${job.title}, ${job.company}`,
      "",
      "SKILLS",
      `${SKILLS_LINE}${matched.join(", ")}`,
      ...(otherSkills.length ? [`Other skills: ${otherSkills.join(", ")}`] : []),
      "",
      "PROJECTS",
      ...(picked.title ? [PROJECT_LINE] : []),
      ...ordered.flatMap((block) => [...block, ""]),
      ...(extra.length ? ["Also from my resume:", ...extra.map((passage) => `- ${passage}`)] : []),
    ].join("\n").trim();
    field("restore-draft").hidden = !this.previous;
    this.page.selectJob(job.id);
    this.save();
    return {
      ok: true,
      jobId: job.id,
      savedSkills: accepted.map((item) => item.skill),
      project: picked.title,
      rejected,
      missingSkills,
      message: "Saved to the draft box on this page for the applicant to edit. Nothing was sent.",
    };
  }

  // Written by code, so the applicant sees every gap even if the assistant leaves it out.
  showNotes(job, missingSkills, rejected, project) {
    const missing = missingSkills.map((skill) => `Your resume does not mention ${skill}.`);
    const other = rejected.map((item) => item.reason).filter((reason) => !missing.includes(reason));
    const lines = [...new Set([...missing, ...other, ...(project ? [] : ["No project from your resume is named."])])];
    field("draft-notes").replaceChildren(...(lines.length
      ? [element("p", `Left out of the draft for ${job.title}:`), ...lines.map((line) => element("p", line))]
      : [element("p", `Your resume mentions every skill listed for ${job.title}. That is not a check of your code.`)]));
  }

  // What the draft in the box picked for its job: the skills and the project, shown marked
  // above the box. Read from the draft, so it survives a reload and a swap.
  showPicks() {
    const lines = field("draft").value.split("\n");
    const skillsLine = lines.find((line) => line.startsWith(SKILLS_LINE));
    const at = lines.indexOf(PROJECT_LINE);
    const picks = [];
    if (lines[0].startsWith("Application for ") && skillsLine) {
      const skills = element("p", "Skills highlighted: ");
      skills.append(...skillsLine.slice(SKILLS_LINE.length).split(", ").map((skill) => element("mark", skill)));
      const project = element("p", "Project mentioned: ");
      project.append(at >= 0 && lines[at + 1] ? element("mark", lines[at + 1]) : element("span", "none"));
      picks.push(element("h3", `Picked for ${lines[0].slice("Application for ".length)}`), skills, project);
    }
    field("draft-picks").replaceChildren(...picks);
  }

  async copy() {
    const draft = field("draft").value.trim();
    let said = "The draft box is empty.";
    if (draft) {
      try {
        await globalThis.navigator.clipboard.writeText(draft);
        said = "Draft copied.";
      } catch {
        said = "This browser would not copy it. Select the text and copy it yourself.";
      }
    }
    field("profile-status").textContent = said;
  }

  restore() {
    if (!this.previous) return;
    const draft = field("draft");
    [draft.value, this.previous] = [this.previous, draft.value];
    this.save();
  }

  save() {
    this.showPicks();
    const values = Object.fromEntries(SAVED_FIELDS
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
    this.page.quick?.refresh();
  }

  clear() {
    for (const id of SAVED_FIELDS) field(id).value = "";
    this.previous = "";
    field("restore-draft").hidden = true;
    field("draft-notes").replaceChildren();
    this.showPicks();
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
    for (const id of SAVED_FIELDS) {
      if (typeof values[id] === "string") field(id).value = values[id];
      field(id).addEventListener("input", () => this.save());
    }
    this.showPicks();
    field("restore-draft").addEventListener("click", () => this.restore());
    field("copy-draft").addEventListener("click", () => this.copy());
    field("clear-profile").addEventListener("click", () => {
      if (globalThis.confirm?.("Clear your saved details, resume and draft from this browser? Records of submitted applications stay.") === false) return;
      this.clear();
      this.page.quick?.clear();
    });
  }
}

const page = new JobBoard();
const desk = new ApplicationDesk(page);
export const App = { page, desk, quick: new QuickApply(page) };
page.quick = App.quick;
App.page.render();
if (typeof document !== "undefined") {
  App.desk.start();
  App.quick.start();
}
