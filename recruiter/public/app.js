// Draws the career page from the same data the assistant reads.
import { getRoleRequirements } from "./roles.js";

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function card(role) {
  const item = element("li", "", "role");
  item.append(
    element("h3", role.title),
    element("p", role.location, "meta"),
    element("p", role.summary),
    element("p", `Required skills: ${role.skills.join(", ")}`, "skills"),
  );
  return item;
}

const { company, status, roles, requirements } = getRoleRequirements();
document.querySelector("#company-note").textContent = `${company} ${status}`;
document.querySelector("#roles").replaceChildren(...roles.map(card));
document.querySelector("#needs").replaceChildren(
  ...requirements.required.map((text) => element("li", text)),
  ...requirements.optional.map((text) => element("li", `Optional: ${text}`)),
);
document.querySelector("#later").textContent = requirements.later;
document.querySelector("#decision").textContent = requirements.decision;
