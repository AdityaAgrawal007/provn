// Registers the page's operations for the agents. Loaded through agent-manifest.json.
import { App } from "./app.js";

export function registerActions(actions) {
  actions.register({
    name: "get_job_board",
    description: "Read the jobs listed on this page, with their ids and required skills, and which job is selected. Call it before answering about jobs.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => App.page.getState(),
  });
  actions.register({
    name: "select_job",
    description: "Select one job on the page, using an id from website_get_job_board. Call it only when the applicant asks. Sends nothing to anyone.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: { id: { type: "string", enum: App.page.getState().jobs.map((job) => job.id) } },
    },
    execute: (args) => App.page.selectJob(args.id),
  });
  actions.register({
    name: "get_profile",
    description: "Read the applicant's resume and projects from the resume box, with emails, phone numbers and links removed, plus each job's skills and the selected job. Call it before drafting. ok false means there is nothing to draft from.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => App.desk.getProfile(),
  });
  actions.register({
    name: "save_draft",
    description: "Write a draft application into the page's draft box, only when the applicant asks. Code builds it from your claims and project title, and refuses a skill the job does not ask for or the resume does not mention, or a quote that is not in the resume. Returns what was saved, what was rejected with reasons, and the job's missing skills. Sends nothing: only the applicant can send, with a button on the page.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["jobId", "claims", "project"],
      properties: {
        jobId: { type: "string", enum: App.page.getState().jobs.map((job) => job.id) },
        project: {
          type: "string",
          maxLength: 200,
          description: "The title line of the most relevant project, copied exactly from resumeText. Empty only if resumeText has no project.",
        },
        claims: {
          type: "array",
          minItems: 1,
          maxItems: 12,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["skill", "evidence"],
            properties: {
              skill: { type: "string", minLength: 1, maxLength: 40, description: "One skill, such as Python." },
              evidence: { type: "string", minLength: 1, maxLength: 400, description: "Words copied exactly from a line of resumeText that names this skill." },
            },
          },
        },
      },
    },
    execute: (args) => App.desk.saveDraft(args.jobId, args.claims, args.project),
  });
}
