// The one action this site shares with Northwind Labs' site, through its action bridge.
// The build names this file in bridge/agent-manifest.json. It is a write, so it runs in a
// window on this site that the applicant sees. Its result holds none of their details.
import { northwindOrigin, showShare } from "../share.js";

async function shareApplication(args, context) {
  const origin = northwindOrigin();
  if (context?.callerOrigin !== origin) return { ok: false, reason: "Only Northwind Labs' site may ask for this." };
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = new URL("../styles.css", import.meta.url).href;
  document.head.append(sheet);
  document.title = "Share your details: Provn";
  const header = document.createElement("header");
  header.className = "bar";
  const name = document.createElement("h1");
  name.textContent = "Provn";
  header.append(name);
  const main = document.createElement("main");
  main.className = "share";
  document.body.append(header, main);
  const shared = await showShare(main, { origin });
  return shared
    ? { ok: true, note: "The applicant approved in Provn's window, and the details went from that window into the form on their page. You were not shown them. Nothing was submitted." }
    : { ok: false, reason: "The applicant cancelled in Provn's window. Nothing was shared." };
}

export function registerActions(actions) {
  actions.register({
    name: "share_application",
    description: "Offer to fill Northwind Labs' application form with the applicant's saved Provn details. A Provn window opens, lists exactly what would be shared, and the applicant approves or cancels there. The details go straight into the form, never through you, so do not ask for them. It never submits.",
    effect: "write",
    availability: "bridge",
    callerOrigins: [northwindOrigin()],
    confirmsInWindow: true,
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: shareApplication,
  });
}
