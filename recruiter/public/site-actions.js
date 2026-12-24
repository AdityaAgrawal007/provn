// Registers the page's operations for the agents. Loaded through agent-manifest.json.
import { getRoleRequirements } from "./roles.js";

export function registerActions(actions) {
  actions.register({
    name: "get_role_requirements",
    description: "Read the open roles on this page, with their ids and required skills, and what applicants need. Call it before answering about roles or applying. Changes nothing.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => getRoleRequirements(),
  });
}
