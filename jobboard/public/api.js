// Calls to the Northwind Labs server (the recruiter Worker). Only apply.js uses this, when
// the applicant presses a button. No agent action reaches it.

const LIVE = "https://provn-careers.provn-apply.workers.dev";
// `wrangler dev` for recruiter/, when this page is served from this computer.
const LOCAL = "http://localhost:8787";
const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

export const apiBase = (location = globalThis.location) => (LOCAL_HOSTS.includes(location?.hostname) ? LOCAL : LIVE);

// An error whose message is fit to show to the applicant.
export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

export async function request(base, method, path, body) {
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "omit",
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new ApiError("Northwind Labs could not be reached. Check your connection and try again in a minute.");
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Not JSON. Reported below.
  }
  if (!response.ok) {
    const said = typeof data?.error === "string" ? data.error : "";
    throw new ApiError(said || `Northwind Labs answered with an error (${response.status}). Try again later.`, response.status);
  }
  if (!data || typeof data !== "object") throw new ApiError("Northwind Labs sent an answer this page could not read.");
  return data;
}
