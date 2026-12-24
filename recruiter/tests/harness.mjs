// Shared setup for the recruiter site's tests. The stand-in DOM and the scripted model are
// the job board's. Only loadPage() creates a document, so other test files run without one.
import { readFile } from "node:fs/promises";
import { StubDocument } from "../../jobboard/tests/stub_document.mjs";

export const BASE = "http://localhost:8788";
export const NETWORK_NAME = "provn_hiring_desk";
export const SITE = new URL("../public/", import.meta.url);
export const JOB_BOARD_ORIGIN = "https://provn-jobs.provn-apply.workers.dev";

// Line endings are normalised, because a Windows checkout may use CRLF.
export const readSite = async (name) => (await readFile(new URL(name, SITE), "utf8")).replace(/\r\n/g, "\n");
export const readSiteJson = async (name) => JSON.parse(await readSite(name));

export async function loadPage() {
  globalThis.document = StubDocument.fromHtml(await readSite("index.html"), `${BASE}/`);
  await import("../public/app.js");
}
