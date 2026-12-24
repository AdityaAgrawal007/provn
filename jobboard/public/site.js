// Starts the agent runtime inside the page. The page keeps working if this fails.
import { useAgentPlatformKeys } from "./agent-platform.js";

useAgentPlatformKeys();

const GREETING = "I can tell you about the open jobs, select one, draft from your resume box and ask Northwind Labs what applicants need.";

// Name the newest consent card for screen readers, and move focus to its title when focus
// is in the chat or on the body. Enter cannot activate a title, so it answers nothing.
function focusConsentCard() {
  const cards = document.querySelectorAll("#ns-msgs .ns-consent");
  const title = cards[cards.length - 1]?.querySelector(".ns-consent-title");
  if (!title) return;
  cards[cards.length - 1].setAttribute("role", "group");
  cards[cards.length - 1].setAttribute("aria-label", title.textContent);
  // A visitor typing in the page's own boxes keeps focus, and their keystrokes.
  const active = document.activeElement;
  if (active && active !== document.body && !active.closest("#agent-app")) return;
  title.tabIndex = -1;
  title.focus();
}

// Answering the card removes its buttons, so focus may fall to the page body.
function keepFocusInChat() {
  if (document.activeElement === document.body || document.activeElement === null) {
    document.querySelector("#ns-input")?.focus();
  }
}

// The runtime's own consent card, with focus handled. Its answer is passed on unchanged.
function withFocus(ask) {
  return async (info) => {
    // ask() adds the card at once.
    const answer = ask(info);
    focusConsentCard();
    const decision = await answer;
    keepFocusInChat();
    return decision;
  };
}

async function start() {
  const status = document.querySelector("#assistant-status");
  const siteBase = new URL("./", import.meta.url).href;
  try {
    const { boot } = await import("./runtime/index.js");
    const { engine } = await boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
    });
    engine.onConsent = withFocus(engine.onConsent);
    const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
    status.textContent = needsKey
      ? "Add your own AI key in AI model settings below to start."
      : "Assistant connected to this page.";
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (!needsKey && first) first.textContent = GREETING;
  } catch (error) {
    status.textContent = "The assistant could not load. You can still use the page directly.";
    console.error("Assistant startup failed", error);
  }
}

await start();
