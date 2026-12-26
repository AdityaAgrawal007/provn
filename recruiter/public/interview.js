// The timed interview. The token is in the URL fragment, which browsers do not send to
// servers. The server does the timing and hides each question until it is asked for.
// Everything shown from the server goes through textContent.

export function formatTime(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

// Seconds left on a question, judged by the server's clock when it sent one, so a wrong
// clock on this device does not move the countdown.
export function secondsLeft(shownAt, allowed, serverNow) {
  const shown = typeof shownAt === "number" ? shownAt : Date.parse(shownAt);
  const used = (serverNow - shown) / 1000;
  return Number.isFinite(used) ? Math.min(allowed, Math.max(0, allowed - used)) : allowed;
}

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function startInterview({ doc, token, fetch, win = null, storage = null, now = Date.now, every = setInterval, stop = clearInterval }) {
  const $ = (id) => doc.getElementById(id);
  const base = `/api/interview/${encodeURIComponent(token)}`;
  let current = null; // The question on screen, with its counts.
  let ticking = null;
  let sending = false;
  let emptyWarned = false;
  let leaving = false;
  let retry = null;

  async function call(path, body) {
    let response;
    try {
      response = await fetch(base + path, body === undefined
        ? { method: path === "/next" ? "POST" : "GET", cache: "no-store" }
        : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
    } catch {
      throw new Error("Could not reach the server. Check your connection and try again.");
    }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || "Something went wrong on the server. Try again.");
    const date = Date.parse(response.headers?.get("date") ?? "");
    return { data, serverNow: Number.isFinite(date) ? date : now() };
  }

  function show(id) {
    for (const name of ["intro", "question", "between", "done"]) $(name).hidden = name !== id;
    $("status").textContent = "";
  }

  function fail(error, again = null) {
    retry = again;
    $("status").textContent = "";
    $("error").textContent = error.message;
    $("error").hidden = false;
    $("retry").hidden = !again;
  }

  function clearError() {
    $("error").hidden = true;
    $("retry").hidden = true;
  }

  // The unsent answer and its counts stay with this tab, so a reload does not reset them.
  const key = (position) => `interview:${token}:${position}`;

  function save() {
    if (!current) return;
    try {
      storage?.setItem(key(current.position), JSON.stringify({ answer: $("answer").value, warnings: current.warnings }));
    } catch { /* Storage is off; the counts still work until a reload. */ }
  }

  function saved(position) {
    try {
      return JSON.parse(storage?.getItem(key(position))) || {};
    } catch {
      return {};
    }
  }

  function showCounts() {
    const { tabSwitches, pastes } = current.warnings;
    $("counts").textContent = `Counted so far on this question: ${plural(tabSwitches, "time")} you left this tab, ${plural(pastes, "paste")}. The reviewer sees this.`;
  }

  function count(kind) {
    if (!current) return;
    current.warnings[kind] += 1;
    showCounts();
    save();
  }

  function tick() {
    if (!current) return;
    const left = (current.deadline - now()) / 1000;
    $("timer").textContent = left > 0 ? `${formatTime(left)} left` : "Time is up";
    const note = left <= 0 ? "Time is up. Send what you have; it will be marked late."
      : left <= 30 ? "30 seconds or less left."
      : left <= 60 ? "1 minute or less left." : "";
    // Only changes are written, so a screen reader hears each warning once.
    if ($("time-note").textContent !== note) $("time-note").textContent = note;
  }

  function stopTimer() {
    if (ticking !== null) stop(ticking);
    ticking = null;
  }

  function finish() {
    stopTimer();
    current = null;
    show("done");
    $("done-heading").focus();
  }

  async function next() {
    clearError();
    $("status").textContent = "Loading the question…";
    $("start").disabled = $("next").disabled = true;
    try {
      const { data, serverNow } = await call("/next");
      if (data.done) return finish();
      const kept = saved(data.position);
      current = {
        position: data.position,
        total: data.total,
        deadline: now() + secondsLeft(data.shownAt, data.secondsAllowed, serverNow) * 1000,
        warnings: { tabSwitches: 0, pastes: 0, ...kept.warnings },
      };
      emptyWarned = false;
      show("question");
      $("question-heading").textContent = `Question ${data.position} of ${data.total}`;
      $("prompt").textContent = data.prompt;
      $("file").textContent = data.file;
      $("snippet").textContent = data.snippet;
      $("answer").value = kept.answer ?? "";
      $("time-note").textContent = "";
      showCounts();
      stopTimer();
      tick();
      ticking = every(tick, 500);
      $("question-heading").focus();
    } catch (error) {
      fail(error, next);
    } finally {
      $("start").disabled = $("next").disabled = false;
    }
  }

  async function send() {
    if (!current || sending) return;
    const answer = $("answer").value;
    if (!answer.trim() && !emptyWarned) {
      emptyWarned = true;
      fail(new Error("Your answer is empty. Press Send answer again to send it empty."));
      return;
    }
    clearError();
    sending = true;
    $("send").disabled = true;
    $("status").textContent = "Sending your answer…";
    const { position, total, warnings } = current;
    try {
      const { data } = await call("/answer", { position, answer, warnings: { ...warnings } });
      stopTimer();
      try { storage?.removeItem(key(position)); } catch { /* Nothing was kept. */ }
      current = null;
      if (position >= total) return finish();
      show("between");
      $("sent-note").textContent = [
        `Your answer to question ${position} of ${total} was sent.`,
        data.late ? "It was marked as late." : "",
        data.fast ? "It was marked as very quick." : "",
        "The next clock starts when you show the question.",
      ].filter(Boolean).join(" ");
      $("between-heading").focus();
    } catch (error) {
      fail(new Error(`${error.message} Your answer is still here.`));
    } finally {
      sending = false;
      $("send").disabled = false;
    }
  }

  async function load() {
    clearError();
    if (!token) return fail(new Error("This link has no interview code. Open the full interview link you were given."));
    $("status").textContent = "Loading your interview…";
    try {
      const { data } = await call("");
      if (data.sample) $("sample").hidden = false;
      if (data.total === 0) $("done-note").textContent = "There are no questions for this application. A person at Northwind Labs reads it and decides.";
      if (data.status === "done") return finish();
      show("intro");
      $("rule-count").textContent = data.status === "in_progress"
        ? `You have answered ${data.answered} of ${plural(data.total, "question")}. A clock may already be running.`
        : `There ${data.total === 1 ? "is" : "are"} ${plural(data.total, "question")}, one at a time.`;
      $("start").textContent = data.status === "in_progress" ? "Continue" : "Start";
    } catch (error) {
      fail(error, load);
    }
  }

  $("start").addEventListener("click", next);
  $("next").addEventListener("click", next);
  $("retry").addEventListener("click", () => retry?.());
  $("answer-form").addEventListener("submit", (event) => {
    event.preventDefault();
    return send();
  });
  $("answer").addEventListener("input", save);
  doc.addEventListener("paste", () => count("pastes"));
  doc.addEventListener("drop", () => count("pastes"));
  // Reloading or closing also hides the page; "pagehide" comes first and is not counted.
  win?.addEventListener("pagehide", () => { leaving = true; });
  win?.addEventListener("pageshow", () => { leaving = false; });
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "hidden" && !leaving) count("tabSwitches");
    else tick();
  });

  return load();
}

if (typeof window !== "undefined") {
  let storage = null;
  try { storage = window.sessionStorage; } catch { /* Blocked by the browser. */ }
  window.addEventListener("hashchange", () => window.location.reload());
  startInterview({
    doc: document, win: window, storage,
    token: window.location.hash.slice(1),
    fetch: (...args) => window.fetch(...args),
  });
}
