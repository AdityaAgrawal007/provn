// Shared setup. The page scripts touch the DOM when they load, so a test file imports
// this module first and then loads them with loadSite().
import { readFile } from "node:fs/promises";
import { StubDocument } from "./stub_document.mjs";

export const BASE = "http://localhost:8080";
export const NETWORK_NAME = "provn_job_board";
export const SITE = new URL("../public/", import.meta.url);

// Line endings are normalised, because a Windows checkout may use CRLF.
export const readSite = async (name) => (await readFile(new URL(name, SITE), "utf8")).replace(/\r\n/g, "\n");
export const readSiteJson = async (name) => JSON.parse(await readSite(name));

// A stand-in for the browser's storage, so tests can see what the page keeps.
export function memoryStorage() {
  const items = new Map();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
}

export async function loadSite() {
  Object.defineProperty(globalThis, "localStorage", { value: memoryStorage(), configurable: true, writable: true });
  globalThis.document = StubDocument.fromHtml(await readSite("index.html"), `${BASE}/`);
  const { App } = await import("../public/app.js");
  const { registerActions } = await import("../public/site-actions.js");
  return { App, registerActions };
}
