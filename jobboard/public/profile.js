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

// Checks each claim {skill, evidence} against the resume. A claim passes when the resume
// names the skill and the evidence is quoted word for word from lines that name it. An
// accepted claim carries the applicant's own whole lines, so a quote cut short cannot
// change their meaning.
export function checkClaims(resume, claims, hidden = {}) {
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
      }
    }
    if (passage) accepted.push({ skill, passage });
    else refuse(found
      ? `${skill}: the quoted line does not mention ${skill}.`
      : `${skill}: that quote is not in your resume word for word.`);
  }
  return { accepted, rejected };
}
