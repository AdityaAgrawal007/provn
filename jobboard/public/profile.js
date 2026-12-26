// The applicant's resume text: what is removed before an agent reads it, and the checks a
// draft must pass. No page or network access, so tests can call every function.

// Domain endings treated as a link when an address has no "http://" or "www.".
const ENDINGS = "com|org|net|io|dev|in|app|me|co|ai|edu|gov|xyz|info|ly|gg|site|online|page|uk|us|de";
const BARE_LINK = new RegExp(
  `(?<![@\\w.-])(?:[a-z0-9-]{2,}\\.)+(?:${ENDINGS})(?![\\w-]|\\.\\w)(?:/[^\\s<>()\\[\\]{}"',;]*)?`, "gi");
// Technology names that look like web addresses.
const NOT_LINKS = new Set(["asp.net", "ado.net", "vb.net", "socket.io"]);
const DATES = /\b(?:19|20)\d{2}(?:[.-]\d{1,2}){0,2}\b|\b\d{1,2}[.-]\d{1,2}[.-](?:19|20)\d{2}\b/g;
const MARKERS = /\[(?:email|link|phone|name) removed\]/g;

// Other ways a resume writes a skill. Any other skill must appear as it is spelled.
const SPELLINGS = {
  css: ["css", "css3"],
  "node.js": ["node.js", "nodejs", "node js"],
  react: ["react", "react.js", "reactjs"],
  sql: ["sql", "postgresql", "mysql", "sqlite"],
};

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Keeps the punctuation that ends a sentence out of a removed link.
const linkMarker = (match) => `[link removed]${/[.,;:!?]*$/.exec(match)[0]}`;

// Removes what it can recognise of emails, links, phone numbers and the applicant's own
// name and email. Best effort: it cannot find every address or spelling. It never joins
// or splits lines, so line numbers still match the original text.
export function stripPersonal(text, { name = "", email = "" } = {}) {
  let result = String(text);
  if (email.trim()) result = result.replace(new RegExp(escape(email.trim()), "gi"), "[email removed]");
  result = result
    .replace(/[^\s@<>()[\]{},;:"'|]+@[^\s@<>()[\]{},;:"'|]+\.[a-z]{2,}/gi, "[email removed]")
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>()[\]{}"']+/gi, linkMarker)
    .replace(BARE_LINK, (match) => (NOT_LINKS.has(match.toLowerCase()) ? match : linkMarker(match)))
    .replace(/(?<![\w+])\+?\(?\d(?:[ \t().\u2013-]{0,3}\d){6,}(?!\w)/g, (match) => {
      const digits = (value) => value.replace(/\D/g, "").length;
      const phone = digits(match) >= (match.startsWith("+") ? 8 : 9) && digits(match.replace(DATES, "")) >= 6;
      return phone ? "[phone removed]" : match;
    });
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length) {
    const whole = words.map(escape).join("[ \\t]+");
    result = result.replace(new RegExp(`(?<![\\p{L}\\p{N}])${whole}(?![\\p{L}\\p{N}])`, "giu"), "[name removed]");
    // Single names only when capitalised, so a name such as "May" leaves "may" alone.
    for (const word of words.filter((part) => part.length >= 3)) {
      const forms = [word[0].toUpperCase() + word.slice(1), word.toUpperCase()].map(escape).join("|");
      result = result.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${forms})(?![\\p{L}\\p{N}])`, "gu"), "[name removed]");
    }
  }
  return result;
}

// Whether the text names the skill as a whole word: "Java" is not found in "JavaScript".
export function mentions(text, skill) {
  const wanted = String(skill).trim().toLowerCase();
  if (!wanted) return false;
  const searched = String(text).replace(MARKERS, " ");
  return (SPELLINGS[wanted] || [wanted]).some((spelling) =>
    new RegExp(`(?<![a-z0-9+#])${escape(spelling).replace(/ /g, "\\s+")}(?![a-z0-9+#])`, "i").test(searched));
}

const tidy = (line) => line.replace(/^\s*(?:[-*\u2022\u25aa\u25cf\u2013]|\d+[.)])\s+/, "").replace(/\s+/g, " ").trim();

const BULLET = /^\s*(?:[-*\u2022\u25aa\u25cf\u2013]|\d+[.)])\s+/;
const HEADING = /^(?:(?:technical|key|personal|work|side)\s+)?(skills?|projects?|experience|education|summary|certifications?|achievements)\s*:?$/i;
const SKILLS_LABEL = /^[a-z ]{0,20}\bskills?\s*:/i;

// A line that only lists skills, such as "Skills: Python, SQL" or "React, CSS". It says
// less about the applicant than a line about their work.
export function isList(line) {
  const text = tidy(line);
  if (SKILLS_LABEL.test(text)) return true;
  const items = text.replace(/^[^:]{1,30}:\s*/, "").split(/[,;|\u2022\u00b7]/).map((item) => item.trim()).filter(Boolean);
  return items.length > 1 && items.every((item) => item.split(" ").length <= 3);
}

// The bullet lines that follow a project's title line.
function linesUnder(lines, title) {
  const under = new Set();
  for (let index = title + 1; title >= 0 && index < lines.length && BULLET.test(lines[index]); index += 1) under.add(index);
  return under;
}

// The project's title line, found the same way as a skill's evidence: the line must start
// with the quote word for word, and the applicant's own whole line is returned.
export function checkProject(resume, quote, hidden = {}) {
  const original = String(resume).split(/\r?\n/);
  const shown = stripPersonal(original.join("\n"), hidden).split("\n");
  const wanted = tidy(String(quote)).toLowerCase();
  if (!wanted) return { title: null, line: -1, reason: "" };
  const refuse = (reason) => ({ title: null, line: -1, reason });
  const found = shown.map((line, index) => (tidy(line).toLowerCase().startsWith(wanted) ? index : -1))
    .filter((index) => index >= 0);
  if (!found.length) return refuse("Project: that title is not in your resume word for word.");
  // Whether a line can be a title: not a heading, part of the skills list or a line under a title.
  const isTitle = (index) => {
    const text = tidy(shown[index]);
    if (HEADING.test(text) || SKILLS_LABEL.test(text)) return false;
    const above = shown.slice(0, index).reverse();
    const heading = above.map((line) => HEADING.exec(tidy(line))).find(Boolean);
    if (heading && /^skill/i.test(heading[1])) return false;
    if (!BULLET.test(shown[index])) return true;
    const parent = above.find((line) => line.trim() && !BULLET.test(line));
    return !parent || HEADING.test(tidy(parent));
  };
  const line = found.find(isTitle);
  if (line === undefined) return refuse("Project: quote the project's title line, not a heading, a skill list or a line under a title.");
  return { title: tidy(original[line]), line, reason: "" };
}

// Checks each claim {skill, evidence} against the resume. A claim passes when the resume
// names the skill and the evidence is quoted word for word from lines that name it. An
// accepted claim carries the applicant's own whole lines, so a quote cut short cannot
// change their meaning. A quote from a bare skill list gives way to a bullet line that
// names the skill, first one under the chosen project (projectLine).
export function checkClaims(resume, claims, hidden = {}, projectLine = -1) {
  const original = String(resume).split(/\r?\n/);
  // What the agent was shown, line for line.
  const shown = stripPersonal(original.join("\n"), hidden).split("\n");
  let joined = "";
  const spans = shown.map((line) => {
    const start = joined.length;
    joined += `${tidy(line).toLowerCase()} `;
    return { start, end: joined.length };
  });
  const accepted = [];
  const rejected = [];
  const under = linesUnder(shown, projectLine);
  const workLine = (skill) => {
    const lines = shown.map((line, index) => (BULLET.test(line) && !isList(line) && mentions(line, skill) ? index : -1))
      .filter((index) => index >= 0);
    const best = lines.find((index) => under.has(index)) ?? lines[0];
    return best === undefined ? null : tidy(original[best]);
  };
  for (const { skill, evidence } of claims) {
    const refuse = (reason) => rejected.push({ skill, reason });
    if (!mentions(shown.join("\n"), skill)) {
      refuse(`Your resume does not mention ${skill}.`);
      continue;
    }
    const quote = tidy(String(evidence)).toLowerCase();
    let found = false;
    let passage = null;
    for (let at = quote ? joined.indexOf(quote) : -1; at !== -1 && !passage; at = joined.indexOf(quote, at + 1)) {
      found = true;
      const lines = spans.map((span, index) => (span.end > at && span.start < at + quote.length ? index : -1))
        .filter((index) => index >= 0);
      if (mentions(lines.map((index) => shown[index]).join(" "), skill)) {
        passage = lines.map((index) => tidy(original[index])).filter(Boolean).join(" ");
        if (lines.every((index) => isList(shown[index]))) passage = workLine(skill) ?? passage;
      }
    }
    if (passage) accepted.push({ skill, passage });
    else refuse(found
      ? `${skill}: the quoted line does not mention ${skill}.`
      : `${skill}: that quote is not in your resume word for word.`);
  }
  return { accepted, rejected };
}

// The resume's own skills list and project blocks, line for line. A project is its title
// line and the lines under it, up to a blank line, a heading or the next title.
export function readSections(resume) {
  const skills = [];
  const projects = [];
  let section = "";
  let block = null;
  for (const raw of String(resume).split(/\r?\n/)) {
    const line = raw.trim();
    const heading = HEADING.exec(tidy(line));
    if (heading || !line) {
      if (heading) section = heading[1].toLowerCase();
      block = null;
      continue;
    }
    if (section.startsWith("skill") || SKILLS_LABEL.test(tidy(line))) {
      skills.push(...tidy(line).replace(/^[^:]{1,30}:\s*/, "").split(/[,;|]/).map((item) => item.trim()).filter(Boolean));
    } else if (section.startsWith("project")) {
      const bullet = BULLET.test(raw);
      if (!block || (!bullet && block.length > 1 && BULLET.test(block.at(-1)))) projects.push(block = [line]);
      else block.push(line);
    }
  }
  return { skills: [...new Set(skills)], projects };
}
