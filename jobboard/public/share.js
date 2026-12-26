// Handing the applicant's saved details to Northwind Labs' application form, from a window
// on this site to the window that opened it. The details go browser to browser: no model,
// agent request or agent result carries them. Nothing is submitted here.
export const STORE_KEY = "provn-application-v1";
export const PROTOCOL = "provn-fill-v1";

const NORTHWIND = "https://provn-careers.provn-apply.workers.dev";
// `wrangler dev` for recruiter/, when this page is served from this computer.
const NORTHWIND_LOCAL = "http://localhost:8787";

export const northwindOrigin = (location = globalThis.location) =>
  (["localhost", "127.0.0.1"].includes(location?.hostname) ? NORTHWIND_LOCAL : NORTHWIND);

const LABELS = { name: "Name", email: "Email", repoUrl: "GitHub repository", demoUrl: "Demo address", resume: "Resume text" };

// What would be shared, from this site's own storage. The resume text is the draft when
// there is one, else the resume box. A draft written for Bluepeak is not for Northwind.
export function savedDetails(storage) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(STORE_KEY)) || {};
  } catch {
    // Nothing saved, or storage is refused.
  }
  const text = (key) => (typeof saved[key] === "string" ? saved[key].trim() : "");
  const draft = /^Application for .*Bluepeak Systems/.test(text("draft")) ? "" : text("draft");
  const fields = {
    name: text("applicant-name"), email: text("applicant-email"), repoUrl: text("applicant-repo"),
    demoUrl: text("applicant-demo"), resume: draft || text("resume"),
  };
  return {
    fields: Object.fromEntries(Object.entries(fields).filter(([, value]) => value)),
    resumeFrom: draft ? "your draft" : "your resume box",
  };
}

// Sends the details to the window that opened this one, only if it is on Northwind's
// origin. Each message is checked for both its origin and its source window.
export function sendToNorthwind(fields, { win, origin, timeoutMs = 8000 }) {
  return new Promise((resolve, reject) => {
    const opener = win.opener;
    if (!opener) {
      reject(new Error("Open this window from Northwind's application page."));
      return;
    }
    let nonce = "";
    const finish = (error) => {
      clearTimeout(timer);
      win.removeEventListener("message", receive);
      if (error) reject(error);
      else resolve();
    };
    const receive = (event) => {
      if (event.source !== opener || event.origin !== origin || event.data?.protocol !== PROTOCOL) return;
      if (event.data.type === "accept" && !nonce && typeof event.data.nonce === "string" && event.data.nonce) {
        nonce = event.data.nonce;
        opener.postMessage({ protocol: PROTOCOL, type: "fields", nonce, fields }, origin);
      } else if (event.data.type === "filled" && nonce && event.data.nonce === nonce) finish();
    };
    const timer = setTimeout(() => finish(new Error("Northwind's page did not answer, so nothing was filled.")), timeoutMs);
    win.addEventListener("message", receive);
    // Says only that details are ready. The browser drops it unless the opener is Northwind.
    opener.postMessage({ protocol: PROTOCOL, type: "offer" }, origin);
  });
}

function element(doc, tag, text, className) {
  const node = doc.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Shows exactly what will be shared and waits for the applicant. Resolves true once
// Northwind's form has the details, and false when the applicant cancels.
export function showShare(root, { win = window, doc = document, origin = northwindOrigin(), storage } = {}) {
  let store = storage;
  try {
    store ||= win.localStorage;
  } catch {
    store = null;
  }
  const { fields, resumeFrom } = savedDetails(store);
  const host = new URL(origin).host;
  const make = (tag, text, className) => element(doc, tag, text, className);
  const status = make("p", "", "caption");
  status.setAttribute("role", "status");
  const list = make("dl");
  for (const [key, value] of Object.entries(fields)) {
    const detail = make("dd", key === "resume" ? "" : value);
    if (key === "resume") detail.append(make("p", `From ${resumeFrom}:`, "caption"), make("pre", value));
    list.append(make("dt", LABELS[key]), detail);
  }
  const empty = !Object.keys(fields).length;
  const share = make("button", "Share with Northwind", "primary");
  share.type = "button";
  share.disabled = empty;
  const cancel = make("button", "Cancel", "plain");
  cancel.type = "button";
  const buttons = make("p", "", "buttons");
  buttons.append(share, cancel);
  root.replaceChildren(
    make("h1", "Share your details with Northwind Labs?"),
    make("p", empty
      ? "You have no saved details on Provn yet. Add them on the Provn job board, then try again."
      : `Only what is listed below goes into the form on ${host}. It does not pass through any AI model, and nothing is submitted: you read the form and send it yourself.`),
    list, buttons, status,
  );
  return new Promise((resolve) => {
    let done = false;
    cancel.addEventListener("click", () => {
      if (done) return;
      done = true;
      share.disabled = true;
      status.textContent = "Cancelled. Nothing was shared.";
      resolve(false);
    });
    share.addEventListener("click", async (event) => {
      // Only a person's press shares. A click made by a script does not.
      if (event.isTrusted === false || done) return;
      share.disabled = true;
      status.textContent = "Sharing…";
      try {
        await sendToNorthwind(fields, { win, origin });
        done = true;
        status.textContent = "Filled in Northwind's form. Nothing was submitted.";
        resolve(true);
      } catch (error) {
        share.disabled = false;
        status.textContent = error.message;
      }
    });
  });
}
