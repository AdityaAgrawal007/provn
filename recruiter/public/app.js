// Draws the career page from the same data the assistant reads.
import { getRoleRequirements } from "./roles.js";

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

// What the server looks for in the code, for each skill (src/checks.js).
const LOOKS_FOR = {
  JavaScript: ".js, .jsx, .mjs or .cjs source files",
  React: "a React import and a component",
  CSS: ".css files with styles",
  Python: ".py source files",
  FastAPI: "a FastAPI import and a route",
  SQL: "SQL queries or .sql files",
  TypeScript: ".ts or .tsx source files",
  "Node.js": "a package.json and server code",
};

function checks(role) {
  const box = element("div", "", "checks");
  const list = element("ul", "");
  list.append(...role.skills.map((skill) => {
    const row = element("li", "");
    row.append(
      element("strong", skill),
      element("span", `Looks for ${LOOKS_FOR[skill]}`, "how"),
    );
    return row;
  }));
  box.append(element("h4", "How each skill is checked"), list);
  return box;
}

function card(role) {
  const item = element("li", "", "role");
  item.append(
    element("h3", role.title),
    element("p", role.location, "meta"),
    element("p", role.summary),
    element("p", `Required skills: ${role.skills.join(", ")}`, "skills"),
    checks(role),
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
