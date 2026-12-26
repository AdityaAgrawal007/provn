// The reviewer's view of one application. The token is in the URL fragment. Everything
// the applicant or the server sent goes through textContent.
import { getRoleRequirements } from "./roles.js";

const STATUS = { passed: "Passed", failed: "Failed", not_checked: "Not checked" };
const FLAGS = {
  tampered_result: "Results do not match",
  check_failed: "A check failed",
  tab_switch: "Left the tab",
  paste: "Pasted text",
  fast_answer: "Very quick answer",
  slow_answer: "Slow answer",
};

export function formatSeconds(seconds) {
  if (typeof seconds !== "number") return "Time not recorded";
  const whole = Math.round(seconds);
  return whole < 60 ? `${whole} s` : `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

// Only web links become links; anything else, such as "javascript:", stays plain text.
export function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

// One row per check: [name, {status, detail}].
function checkRows(results) {
  if (!results) return [];
  return [
    ["Repository", results.repo],
    ["Ownership code", results.ownership],
    ...(results.skills ?? []).map((skill) => [`Skill: ${skill.skill}`, skill]),
    ["Live demo", results.demo],
  ].filter(([, check]) => check);
}

export function startReview({ doc, token, fetch }) {
  const $ = (id) => doc.getElementById(id);
  const base = `/api/review/${encodeURIComponent(token)}`;

  function element(tag, text = "", className = "") {
    const node = doc.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function wrap(tag, children, className = "") {
    const node = element(tag, "", className);
    node.append(...children);
    return node;
  }

  async function call(options) {
    let response;
    try {
      response = await fetch(base, { cache: "no-store", ...options });
    } catch {
      throw new Error("Could not reach the server. Check your connection and try again.");
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || "Something went wrong on the server. Try again.");
    return data;
  }

  function fail(message, canRetry) {
    $("status").textContent = "";
    $("error").textContent = message;
    $("error").hidden = false;
    $("retry").hidden = !canRetry;
  }

  function flags(list) {
    const tampered = list.filter((flag) => flag.type === "tampered_result");
    $("tampered").hidden = tampered.length === 0;
    $("tampered-list").replaceChildren(...tampered.map((flag) => element("li", flag.detail)));
    const ordered = [...tampered, ...list.filter((flag) => flag.type !== "tampered_result")];
    $("flags").replaceChildren(...(ordered.length
      ? ordered.map((flag) => wrap("li", [
        element("strong", FLAGS[flag.type] ?? flag.type),
        element("p", flag.detail),
      ], flag.type === "tampered_result" ? "strong-flag" : ""))
      : [element("li", "No flags. That does not prove the answers are the applicant's own work.")]));
  }

  function details(application) {
    const role = getRoleRequirements().roles.find((item) => item.id === application.jobId);
    const link = (value) => {
      const href = safeUrl(value);
      if (!href) return element("dd", value || "Not given");
      const anchor = element("a", value);
      anchor.href = href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      return wrap("dd", [anchor]);
    };
    const sent = new Date(application.createdAt);
    const rows = [
      ["Role", element("dd", role?.title ?? application.jobId)],
      ["Name", element("dd", application.name)],
      ["Email", element("dd", application.email)],
      ["Repository", link(application.repoUrl)],
      ["Live demo", link(application.demoUrl)],
      ["Sent", element("dd", Number.isNaN(sent.getTime()) ? "Not recorded" : sent.toLocaleString())],
    ];
    $("details").replaceChildren(...rows.flatMap(([name, value]) => [element("dt", name), value]));
    $("draft").textContent = application.draft || "Nothing was written.";
  }

  function checks(results, claimed) {
    const theirs = new Map(checkRows(claimed).map(([name, check]) => [name, check.status]));
    const rows = checkRows(results).map(([name, check]) => {
      const parts = [element("strong", name), element("p", STATUS[check.status] ?? "Not checked", "state")];
      if (check.detail) parts.push(element("p", check.detail, "detail"));
      if (theirs.has(name) && theirs.get(name) !== check.status) {
        parts.push(element("p", `The applicant's copy said: ${STATUS[theirs.get(name)] ?? theirs.get(name)}`, "state"));
      }
      return wrap("li", parts);
    });
    rows.push(...(results?.warnings ?? []).map((warning) => wrap("li", [element("strong", "Warning"), element("p", warning)])));
    $("checks").replaceChildren(...(rows.length ? rows : [element("li", "No checks were recorded.")]));
  }

  function answers(questions) {
    $("answers").replaceChildren(...(questions.length ? questions.map((question) => {
      const answered = typeof question.answer === "string";
      const snippet = element("pre", question.snippet, "snippet");
      snippet.tabIndex = 0;
      snippet.setAttribute("aria-label", `Code for question ${question.position}`);
      // A question the applicant has not seen yet comes without its file and code.
      const code = question.snippet ? [element("p", question.file, "file"), snippet] : [];
      const parts = [
        element("h3", `Question ${question.position}`),
        element("p", question.prompt),
        ...code,
        element("p", answered ? question.answer || "Sent empty." : "Not answered yet.", answered ? "written" : "state"),
      ];
      if (answered) {
        const { tabSwitches = 0, pastes = 0 } = question.warnings ?? {};
        parts.push(element("p", [
          `Took ${formatSeconds(question.seconds)}`,
          question.late ? "Late" : "On time",
          `Left the tab: ${tabSwitches}`,
          `Pastes: ${pastes}`,
        ].join(" · "), "timing"));
      }
      return wrap("li", parts);
    }) : [element("li", "No questions were recorded.")]));
  }

  async function load() {
    $("error").hidden = true;
    $("retry").hidden = true;
    if (!token) return fail("This link has no review code. Open the full review link you were given.", false);
    $("status").textContent = "Loading the application…";
    try {
      const data = await call();
      if (data.application.sample) {
        $("sample").hidden = false;
        doc.title = "Sample review, Northwind Labs (made up)";
      }
      flags(data.flags ?? []);
      details(data.application);
      checks(data.checks, data.claimedChecks);
      answers(data.questions ?? []);
      $("decide-none").checked = !data.decision;
      $("decide-shortlist").checked = data.decision === "shortlist";
      $("decide-decline").checked = data.decision === "decline";
      $("note").value = data.note ?? "";
      $("review").hidden = false;
      $("status").textContent = "";
    } catch (error) {
      fail(error.message, true);
    }
  }

  async function save() {
    const decision = ["shortlist", "decline"].find((value) => $(`decide-${value}`).checked) ?? null;
    $("save").disabled = true;
    $("saved").textContent = "Saving…";
    try {
      await call({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision, note: $("note").value }) });
      $("saved").textContent = decision ? `Saved: ${decision === "shortlist" ? "Shortlist" : "Decline"}.` : "Saved with no decision.";
    } catch (error) {
      $("saved").textContent = `Not saved. ${error.message}`;
    } finally {
      $("save").disabled = false;
    }
  }

  const edited = () => { $("saved").textContent = ""; };
  for (const id of ["decide-none", "decide-shortlist", "decide-decline"]) $(id).addEventListener("change", edited);
  $("note").addEventListener("input", edited);
  $("decision-form").addEventListener("submit", (event) => {
    event.preventDefault();
    return save();
  });
  $("retry").addEventListener("click", load);
  return load();
}

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => window.location.reload());
  startReview({
    doc: document,
    token: window.location.hash.slice(1),
    fetch: (...args) => window.fetch(...args),
  });
}
