// The open roles and what applicants need. The page, the assistant and the action bridge
// all read this one module. It must not touch the page: the bridge frame has none.
// The role ids match the ones on the job board.
const ROLES = [
  { id: "frontend", title: "Frontend Developer", location: "Remote, India",
    summary: "Build the screens of a logistics dashboard.", skills: ["JavaScript", "React", "CSS"] },
  { id: "backend", title: "Backend Developer", location: "Pune",
    summary: "Build the APIs that track shipments.", skills: ["Python", "FastAPI", "SQL"] },
  { id: "fullstack", title: "Full-stack Intern", location: "Remote, India",
    summary: "Ship small features from database to screen.", skills: ["TypeScript", "Node.js", "SQL"] },
];

const REQUIREMENTS = {
  required: ["A public GitHub repository that you control, with code in JavaScript, TypeScript or Python."],
  optional: ["A link to a live demo."],
  later: "Later in the process you get 2 or 3 timed questions about your own code, about 3 minutes each.",
  decision: "A human always makes the decision. No AI scores or rejects applicants.",
};

const COMPANY = "Northwind Labs is a made-up company, created for this demo.";

// Applications are sent from the job board; this site checks the code and runs the interview.
const APPLY_URL = "https://provn-jobs.provn-apply.workers.dev/";
const STATUS = "Apply from the Provn job board. This site checks your code and asks you about it, and a person decides.";

export function getRoleRequirements() {
  return structuredClone({
    company: COMPANY,
    status: STATUS,
    applyUrl: APPLY_URL,
    roles: ROLES,
    requirements: REQUIREMENTS,
    pageUrl: new URL("./", import.meta.url).href,
  });
}
