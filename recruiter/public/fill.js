// Receiving the applicant's details from a Provn window. A message counts only if it comes
// from Provn's exact origin and from a window that this page opened. The details go into
// the form's boxes. Nothing is submitted, and no agent is given them.
export const PROTOCOL = "provn-fill-v1";

const PROVN = "https://provn-jobs.provn-apply.workers.dev";

export const provnOrigin = (location = globalThis.location) =>
  (["localhost", "127.0.0.1"].includes(location?.hostname) ? "http://localhost:8080" : PROVN);

// The boxes that can be filled, with the longest text each takes.
export const FILLABLE = {
  name: ["applicant-name", 100], email: ["applicant-email", 200], resume: ["resume-text", 20000],
  repoUrl: ["repo-url", 200], demoUrl: ["demo-url", 300],
};

// Only known fields, as text of a bounded length.
export function cleanFields(fields) {
  return Object.fromEntries(Object.entries(FILLABLE)
    .filter(([key]) => typeof fields?.[key] === "string" && fields[key].trim())
    .map(([key, [, most]]) => [key, fields[key].slice(0, most)]));
}

export function listenForFill(win, { origin, onFields, nonce = () => win.crypto.randomUUID() }) {
  // The window whose offer was accepted, and the value it must send back.
  let pending = null;
  win.addEventListener("message", (event) => {
    const { source, data } = event;
    if (event.origin !== origin || data?.protocol !== PROTOCOL) return;
    if (!source || source === win || source.opener !== win) return;
    if (data.type === "offer") {
      pending = { source, nonce: nonce() };
      source.postMessage({ protocol: PROTOCOL, type: "accept", nonce: pending.nonce }, origin);
    } else if (data.type === "fields" && pending && source === pending.source && data.nonce === pending.nonce) {
      const value = pending.nonce;
      pending = null;
      onFields(cleanFields(data.fields));
      source.postMessage({ protocol: PROTOCOL, type: "filled", nonce: value }, origin);
    }
  });
}
