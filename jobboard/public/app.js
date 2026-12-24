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
    // Build the cards once, then update them in place: replacing a focused button
    // would drop keyboard focus.
    if (!list.children.length) list.replaceChildren(...JOBS.map((job) => this.card(job)));
    JOBS.forEach((job, index) => this.mark(list.children[index], job.id === this.selectedId));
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
    button.addEventListener("click", () => this.selectJob(job.id));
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
