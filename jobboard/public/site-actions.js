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
}
