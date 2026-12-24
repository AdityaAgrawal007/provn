// The job board page. The buttons and the assistant both use App.page.
const JOBS = [
  { id: "frontend", title: "Frontend Developer", company: "Northwind Labs (made up)", location: "Remote, India",
    summary: "Build the screens of a logistics dashboard.", skills: ["JavaScript", "React", "CSS"] },
  { id: "backend", title: "Backend Developer", company: "Northwind Labs (made up)", location: "Pune",
    summary: "Build the APIs that track shipments.", skills: ["Python", "FastAPI", "SQL"] },
  { id: "fullstack", title: "Full-stack Intern", company: "Northwind Labs (made up)", location: "Remote, India",
    summary: "Ship small features from database to screen.", skills: ["TypeScript", "Node.js", "SQL"] },
];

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
    list.replaceChildren(...JOBS.map((job) => this.card(job)));
  }

  card(job) {
    const item = document.createElement("li");
    item.className = job.id === this.selectedId ? "job selected" : "job";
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
    const button = add("button", job.id === this.selectedId ? "Selected" : "Select this job");
    button.type = "button";
    button.setAttribute("aria-pressed", String(job.id === this.selectedId));
    button.addEventListener("click", () => this.selectJob(job.id));
    return item;
  }
}

export const App = { page: new JobBoard() };
App.page.render();
