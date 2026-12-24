// The job board page. The buttons and the assistant both use App.page.
const JOBS = [
  { id: "frontend", title: "Frontend Developer", company: "Northwind Labs (made up)", location: "Remote, India",
    summary: "Build the screens of a logistics dashboard.", skills: ["JavaScript", "React", "CSS"] },
  { id: "backend", title: "Backend Developer", company: "Northwind Labs (made up)", location: "Pune",
    summary: "Build the APIs that track shipments.", skills: ["Python", "FastAPI", "SQL"] },
  { id: "fullstack", title: "Full-stack Intern", company: "Northwind Labs (made up)", location: "Remote, India",
    summary: "Ship small features from database to screen.", skills: ["TypeScript", "Node.js", "SQL"] },
];

// How each skill's code will be checked. The checks are planned and not running yet.
const PLANNED_CHECKS = {
  JavaScript: ".js source files",
  React: "a React import and a component",
  CSS: ".css files with styles",
  Python: ".py source files",
  FastAPI: "a FastAPI import and a route",
  SQL: "SQL queries or .sql files",
  TypeScript: ".ts source files",
  "Node.js": "a package.json and server code",
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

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

// A claim with its query mark, joined to the planned checks in the margin.
function claimRow(name, caption, codeCheck) {
  const line = element("div", "", "claim-line");
  const lead = element("span", "", "lead");
  const query = element("span", "?", "query");
  lead.setAttribute("aria-hidden", "true");
  query.setAttribute("aria-hidden", "true");
  line.append(element("h3", name), lead, query);
  const status = element("p", "", "status");
  status.append(element("strong", "Not checked yet"), element("span", "Checks coming"));
  const checks = element("ul", "", "checks");
  checks.setAttribute("aria-label", `Planned checks for ${name}`);
  checks.append(...[
    "The repository exists and is public",
    "A one-time code we give you appears in it",
    codeCheck,
  ].map((text) => element("li", text)));
  return row("article", "claim", [line, element("p", caption, "caption")], [status, checks]);
}

function marginHeading() {
  return [
    element("h2", "Proof margin"),
    element("p", "Each required skill stays marked until its code is checked. The checks listed here are planned and not running yet."),
  ];
}

function emptyDetail() {
  return [
    row("div", "head", [
      element("h2", "Choose a job"),
      element("p", "Pick one from the open jobs to see the skills it needs and how each one will be checked.", "sum"),
    ], marginHeading()),
    claimRow("A skill you claim", "Every required skill gets its own mark, like this one.", "The code uses that skill"),
  ];
}

function jobDetail(job) {
  const label = element("label", "Repository that shows your work");
  label.setAttribute("for", "repo");
  const input = element("input");
  input.id = "repo";
  input.type = "url";
  input.disabled = true;
  input.placeholder = "https://github.com/your-name/your-project";
  const button = element("button", "Check evidence (coming)");
  button.type = "button";
  button.disabled = true;
  const line = element("div", "", "repo-line");
  line.append(input, button);
  return [
    row("div", "head", [
      element("h2", job.title),
      element("p", `${job.company} · ${job.location}`, "meta"),
      element("p", job.summary, "sum"),
    ], marginHeading()),
    row("div", "repo", [label, line, element("p", "Coming later: you cannot submit a repository yet.", "caption")]),
    // Narrow screens show the margin heading here instead, next to the first claim.
    row("div", "subhead", [element("h2", "Skills this job requires")], marginHeading()),
    ...job.skills.map((skill, index) => claimRow(
      skill,
      `Required skill ${index + 1} of ${job.skills.length}`,
      `The code uses ${skill}: ${PLANNED_CHECKS[skill]}`,
    )),
  ];
}

class JobBoard {
  selectedId = null;

  getState() {
    return { jobs: structuredClone(JOBS), selectedJobId: this.selectedId };
  }

  selectJob(id) {
    if (!JOBS.some((job) => job.id === id)) return { ok: false, reason: "There is no job with that id." };
    this.selectedId = id;
    this.render();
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

export const App = { page: new JobBoard() };
App.page.render();
