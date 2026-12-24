// The read this site shares with the job board, through its action bridge. The build names
// this file in bridge/agent-manifest.json. It runs in a hidden frame with no page.
import { getRoleRequirements } from "../roles.js";

export function registerActions(actions) {
  actions.register({
    name: "get_role_requirements",
    description: "Read the open roles at Northwind Labs, with their ids and required skills, and what applicants need. Call it before answering about roles or applying. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["https://provn-jobs.provn-apply.workers.dev"],
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => getRoleRequirements(),
  });
}
