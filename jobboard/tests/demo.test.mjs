// The demo applicant's resume (docs/demo-resume.txt) tailored for both demo jobs. The model
// is a stand-in: this shows what code accepts and where the draft goes, not what a real
// model would choose.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../public/runtime/actions.js";
import { AgentNetwork } from "../public/runtime/kernel.js";
import { runAgent } from "../public/runtime/runner.js";
import { TraceBus } from "../public/runtime/trace.js";
import { checkProject } from "../public/profile.js";
import { savedDetails } from "../public/share.js";
import { BASE, NETWORK_NAME, loadSite, readSiteJson } from "./harness.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const { App, registerActions } = await loadSite();
const box = (id) => document.getElementById(id);
const RESUME = await readFile(new URL("../../docs/demo-resume.txt", import.meta.url), "utf8");
const network = new AgentNetwork(await readSiteJson(`${NETWORK_NAME}.network.json`), NETWORK_NAME);
const manifest = await readSiteJson("agent-manifest.json");

const TAILORCV = "TailorCV: a resume builder that matches skills and projects to a job description";
const AESCULAPIUS = "Aesculapius: an insurance claim auditor that finds denial risks before submission";
const LIST = "TypeScript, React, CSS, Python, FastAPI, SQL";

// Runs the writer agent with a stand-in model that sends this one draft.
async function tailor(jobId, project, claims) {
  const model = new ScriptedModel([{ tool: "website_get_profile" },
    { tool: "website_save_draft", arguments: { jobId, project,
      claims: Object.entries(claims).map(([skill, evidence]) => ({ skill, evidence })) } },
    { text: "Saved." }]);
  const actions = new ActionRegistry();
  registerActions({ register: actions.register.bind(actions, { base: BASE, network: NETWORK_NAME }) });
  await runAgent({ network, manifest, llm: model, actions, baseOrigin: BASE, displayOrigin: new URL(BASE).host,
    trace: new TraceBus(), isTop: true, frontMan: network.findFrontMan(), history: [],
    confirmWebsiteActions: async () => true }, "tailoring_writer", `Tailor for ${jobId}.`, null, []);
  return model.toolResults(2).at(-1).result;
}

const picks = () => box("draft-picks").children.map((node) => [node.textContent, ...node.children.map((child) => child.textContent)]);

test("the writer is told how to choose the project, and is given each job's summary", () => {
  const writer = network.getAgentSpec("tailoring_writer");
  assert.ok(writer.instructions.includes("compare what each project does with the job's summary"));
  box("resume").value = RESUME;
  for (const job of App.desk.getProfile().jobs) assert.ok(job.summary, job.id);
});

test("Bluepeak's draft highlights its three skills and names TailorCV, and fills Quick apply", async () => {
  box("resume").value = RESUME;
  // One quote is the bare skill list and one is another job's skill.
  const result = await tailor("product", TAILORCV,
    { TypeScript: LIST, React: "Built the matching screens in React", CSS: LIST, Python: LIST });
  assert.deepEqual(result.savedSkills, ["TypeScript", "React", "CSS"]);
  assert.equal(result.project, TAILORCV);
  const draft = box("draft").value;
  assert.match(draft, /Skills for this job: TypeScript, React, CSS\n/);
  assert.ok(draft.includes(`Most relevant project:\n${TAILORCV}\n`));
  assert.ok(draft.includes("- Built the matching screens in React and TypeScript."));
  assert.ok(draft.includes("- Styled the resume editor with CSS."));
  // A full resume: the other skills and projects follow, unhighlighted.
  assert.match(draft, /Other skills: Python, FastAPI, SQL\n/);
  assert.ok(draft.indexOf(TAILORCV) < draft.indexOf(AESCULAPIUS));
  assert.deepEqual(picks().slice(1), [["Skills highlighted: ", "TypeScript", "React", "CSS"], ["Project mentioned: ", TAILORCV]]);
  assert.equal(box("quick").hidden, false);
  assert.equal(box("quick-resume").value, draft);
});

test("a Bluepeak draft is not what gets shared with Northwind", () => {
  App.desk.save();
  assert.equal(savedDetails(localStorage).fields.resume, RESUME.trim());
});

test("Northwind Backend's draft highlights its three skills, names Aesculapius, and is shared", async () => {
  const result = await tailor("backend", AESCULAPIUS, { Python: LIST, FastAPI: LIST, SQL: LIST });
  assert.deepEqual(result.savedSkills, ["Python", "FastAPI", "SQL"]);
  assert.equal(result.project, AESCULAPIUS);
  const draft = box("draft").value;
  assert.match(draft, /Skills for this job: Python, FastAPI, SQL\n/);
  assert.ok(draft.includes("- Built the claim review API in Python with FastAPI."));
  assert.ok(draft.includes("- Wrote the SQL schema and employee lookups on PostgreSQL."));
  assert.match(draft, /Other skills: TypeScript, React, CSS\n/);
  assert.ok(draft.indexOf(AESCULAPIUS) < draft.indexOf(TAILORCV));
  assert.equal(savedDetails(localStorage).fields.resume, draft);
});

test("a project title that is invented, a heading, a skill list or a work line is refused", async () => {
  for (const quote of ["Aesculapius: an award-winning auditor", "Projects", LIST, "Styled the resume editor with CSS."]) {
    assert.equal(checkProject(RESUME, quote).title, null, quote);
  }
  const result = await tailor("backend", "Invented project", { Python: LIST });
  assert.equal(result.project, null);
  assert.match(result.rejected.at(-1).reason, /not in your resume word for word/);
  assert.doesNotMatch(box("draft").value, /Invented|Most relevant project/);
});
