// Starts the agent runtime inside the page. The page keeps working if this fails.
import { useAgentPlatformKeys } from "./agent-platform.js";

useAgentPlatformKeys();

const GREETING = "I can tell you about the open roles and what you need to apply.";

async function start() {
  const status = document.querySelector("#assistant-status");
  const siteBase = new URL("./", import.meta.url).href;
  try {
    const { boot } = await import("./runtime/index.js");
    const { engine } = await boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
    });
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
