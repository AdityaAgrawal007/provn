// Quick apply, for the made-up Bluepeak Systems job. The form is filled from the saved
// details; the applicant reads it and submits. A demo: the record stays in this browser and
// nothing is sent anywhere. No agent action calls this file.
export const QUICK_KEY = "provn-quick-v1";
const FIELDS = ["quick-name", "quick-email", "quick-repo", "quick-demo", "quick-resume"];
const SAVED = { "quick-name": "applicant-name", "quick-email": "applicant-email",
  "quick-repo": "applicant-repo", "quick-demo": "applicant-demo" };

const field = (id) => document.querySelector(`#${id}`);
const say = (id, text) => { field(id).textContent = text; };

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export class QuickApply {
  // The boxes the applicant has typed in, which saved details no longer overwrite.
  touched = new Set();
  entries = [];

  constructor(page) {
    this.page = page;
  }

  job() {
    const job = this.page.job();
    return job?.quickApply ? job : null;
  }

  // The draft, unless it was written for another job; else the resume.
  resumeText(job) {
    const draft = field("draft").value;
    const other = draft.startsWith("Application for ") && !draft.startsWith(`Application for ${job.title},`);
    return draft.trim() && !other ? draft : field("resume").value;
  }

  refresh() {
    if (typeof document === "undefined") return;
    const job = this.job();
    field("quick").hidden = !job;
    if (!job) return;
    for (const id of FIELDS) {
      if (!this.touched.has(id)) field(id).value = SAVED[id] ? field(SAVED[id]).value : this.resumeText(job);
    }
  }

  problems() {
    const found = [];
    if (!field("quick-name").value.trim()) found.push(["quick-name", "Type your name."]);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field("quick-email").value.trim())) found.push(["quick-email", "Type your email address."]);
    if (!field("quick-resume").value.trim()) found.push(["quick-resume", "Your resume text is required."]);
    return found;
  }

  review() {
    const job = this.job();
    if (!job) return null;
    const problems = this.problems();
    say("quick-status", problems.map(([, sentence]) => sentence).join(" "));
    if (problems.length) {
      field(problems[0][0]).focus?.();
      return null;
    }
    const entry = {
      jobTitle: job.title, company: job.company,
      ...Object.fromEntries(FIELDS.map((id) => [id.slice("quick-".length), field(id).value.trim()])),
    };
    const dialog = element("dialog", "", "assistant-review apply-review");
    dialog.setAttribute("aria-labelledby", "review-heading");
    const heading = element("h2", "Review your application");
    heading.id = "review-heading";
    heading.tabIndex = -1;
    const list = element("dl");
    for (const [name, value] of [["Job", `${entry.jobTitle}, ${entry.company}`], ["Name", entry.name], ["Email", entry.email],
      ["GitHub", entry.repo || "None"], ["Demo", entry.demo || "None"]]) list.append(element("dt", name), element("dd", value));
    const submit = element("button", "Submit application", "primary");
    submit.type = "button";
    const back = element("button", "Go back", "assistant-decline");
    back.type = "button";
    back.addEventListener("click", () => dialog.close("back"));
    submit.addEventListener("click", (event) => {
      // Only a person's press submits. A click made by a script does not.
      if (event.isTrusted === false) return;
      dialog.close("submit");
      this.submit(entry);
    });
    dialog.addEventListener("close", () => dialog.remove());
    const buttons = element("p", "", "buttons");
    buttons.append(submit, back);
    dialog.append(heading, list, element("h3", "Resume text"), element("pre", entry.resume),
      element("p", "This is a demo. Bluepeak Systems is made up, and nothing is sent anywhere: a record is kept in this browser only."), buttons);
    document.body.append(dialog);
    dialog.showModal();
    // Start at the top, not on "Submit application", so a repeated Enter cannot submit.
    heading.focus?.();
    return dialog;
  }

  store() {
    try {
      globalThis.localStorage.setItem(QUICK_KEY, JSON.stringify(this.entries));
      return true;
    } catch {
      return false;
    }
  }

  submit(entry) {
    this.entries = [{ ...entry, sentAt: new Date().toISOString() }, ...this.entries];
    const saved = this.store();
    this.draw();
    say("quick-status", `Submitted (demo). Nothing was sent anywhere.${saved ? " The record is kept in this browser." : " This browser would not keep the record."}`);
  }

  draw() {
    field("quick-list").replaceChildren(...this.entries.map((entry) => {
      const item = element("li");
      const when = new Date(entry.sentAt);
      const remove = element("button", "Delete this record", "plain");
      remove.type = "button";
      remove.addEventListener("click", () => {
        this.entries = this.entries.filter((other) => other !== entry);
        this.store();
        this.draw();
        say("quick-status", "Deleted.");
      });
      item.append(element("h3", `${entry.jobTitle}, ${entry.company}`),
        element("p", `Demo record, ${Number.isNaN(when.getTime()) ? "saved" : when.toLocaleString()}. Not sent anywhere.`, "caption"), remove);
      return item;
    }));
  }

  // Empties the form. The records of submitted applications stay.
  clear() {
    this.touched.clear();
    for (const id of FIELDS) field(id).value = "";
    say("quick-status", "");
    this.refresh();
  }

  start() {
    try {
      const entries = JSON.parse(globalThis.localStorage.getItem(QUICK_KEY));
      this.entries = Array.isArray(entries) ? entries.filter((entry) => typeof entry?.jobTitle === "string") : [];
    } catch {
      this.entries = [];
    }
    for (const id of FIELDS) field(id).addEventListener("input", () => this.touched.add(id));
    field("quick-review").addEventListener("click", () => this.review());
    this.draw();
    this.refresh();
  }
}
