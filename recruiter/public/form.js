// Starts the application form: the roles, the sending flow and filling from Provn.
import { ApplicationFlow } from "./apply.js";
import { FILLABLE, listenForFill, provnOrigin } from "./fill.js";
import { getRoleRequirements } from "./roles.js";

const field = (id) => document.querySelector(`#${id}`);
const { roles } = getRoleRequirements();
const flow = new ApplicationFlow(roles.map((role) => ({ ...role, company: "Northwind Labs (made up)" })));

field("job").replaceChildren(...roles.map((role) => {
  const option = document.createElement("option");
  option.value = role.id;
  option.textContent = role.title;
  return option;
}));
// The job board links here with the job id.
const wanted = new URLSearchParams(location.search).get("job");
field("job").value = roles.some((role) => role.id === wanted) ? wanted : roles[0].id;
flow.start();

const origin = provnOrigin();
listenForFill(window, {
  origin,
  onFields: (fields) => {
    for (const [key, value] of Object.entries(fields)) field(FILLABLE[key][0]).value = value;
    flow.changed();
    const count = Object.keys(fields).length;
    field("fill-status").textContent = `Filled ${count} ${count === 1 ? "box" : "boxes"} from Provn. Nothing was sent: read the form before you apply.`;
  },
});
field("fill-provn").addEventListener("click", () => {
  const popup = window.open(`${origin}/share.html`, "provn-share", "popup,width=700,height=750");
  field("fill-status").textContent = popup
    ? "A Provn window opened. Check what it lists, then press Share."
    : "Your browser blocked the window. Allow pop-ups for this page, then press Fill from Provn again.";
});
