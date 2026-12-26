// Interview questions from fixed templates over the applicant's own functions. No AI.
import { languageOf, scan } from "./source.js";

const SNIPPET_LINES = 25;
const SNIPPET_CHARS = 1_500;
const NOT_NAMES = new Set(["if", "for", "while", "switch", "catch", "function", "return", "with", "super", "constructor"]);

// Line numbers for one text: the line breaks are found once, then searched.
function lineFinder(text) {
  const breaks = [];
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) breaks.push(i);
  return (index) => {
    let low = 0;
    let high = breaks.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (breaks[middle] < index) low = middle + 1;
      else high = middle;
    }
    return low;
  };
}

function closing(code, open, opener, closer) {
  let level = 0;
  for (let i = open; i < code.length; i += 1) {
    if (code[i] === opener) level += 1;
    else if (code[i] === closer && (level -= 1) === 0) return i;
  }
  return -1;
}

function pythonFunctions(code) {
  const lineOf = lineFinder(code);
  const lines = code.split("\n");
  const found = [];
  for (const match of code.matchAll(/^([ \t]*)(?:async[ \t]+)?def[ \t]+(\w+)\s*\(/gm)) {
    const [, indent, name] = match;
    const def = lineOf(match.index);
    const paren = closing(code, match.index + match[0].length - 1, "(", ")");
    if (paren < 0) continue;
    let end = lineOf(paren);
    for (let i = end + 1; i < lines.length; i += 1) {
      if (!lines[i].trim()) continue;
      if (lines[i].length - lines[i].trimStart().length <= indent.length) break;
      end = i;
    }
    let start = def;
    while (start > 0 && lines[start - 1].trim().startsWith("@")) start -= 1;
    found.push({ name, start, end, route: start < def && /@[\w.]+\.(get|post|put|patch|delete|route|api_route)\b/.test(lines.slice(start, def).join("\n")) });
  }
  return found;
}

function scriptFunctions(code, source) {
  const lineOf = lineFinder(code);
  const found = [];
  // Adds the function whose body brace follows `from`, when `between` allows what comes first.
  function add(name, at, from, between, route = false) {
    const head = between.exec(code.slice(from, from + 200));
    if (!head) return;
    const brace = from + head[0].length - 1;
    const end = closing(code, brace, "{", "}");
    if (end < 0) return;
    const start = lineOf(at);
    if (found.some((other) => other.start === start)) return;
    found.push({ name, start, end: lineOf(end), route });
  }
  const afterParen = (open) => {
    const close = closing(code, open, "(", ")");
    return close < 0 ? code.length : close + 1;
  };
  const BODY = /^\s*(?::[^;={]+)?\{/;
  const ARROW_BODY = /^\s*(?::[^;={]+)?=>\s*\{/;

  for (const m of code.matchAll(/\b[\w$]+\.(get|post|put|patch|delete)\(\s*(?=["'`])/g)) {
    const quoteAt = m.index + m[0].length;
    const path = source.slice(quoteAt + 1, code.indexOf(code[quoteAt], quoteAt + 1));
    const line = code.slice(m.index, code.indexOf("\n", m.index) + 1 || code.length);
    const arrow = line.indexOf("=>");
    if (arrow >= 0) add(`${m[1].toUpperCase()} ${path}`, m.index, m.index + arrow, /^=>\s*\{/, true);
  }
  for (const m of code.matchAll(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*(?:<[^>()]*>)?\s*\(/g)) {
    add(m[1], m.index, afterParen(m.index + m[0].length - 1), BODY);
  }
  for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(\(|[A-Za-z_$][\w$]*(?=\s*=>))/g)) {
    const from = m[2] === "(" ? afterParen(m.index + m[0].length - 1) : m.index + m[0].length;
    add(m[1], m.index, from, ARROW_BODY);
  }
  for (const m of code.matchAll(/^[ \t]*(?:(?:public|private|protected|static|async|override)[ \t]+)*([A-Za-z_$][\w$]*)[ \t]*\(/gm)) {
    if (!NOT_NAMES.has(m[1])) add(m[1], m.index, afterParen(m.index + m[0].length - 1), BODY);
  }
  return found;
}

function cut(lines) {
  const kept = [];
  let size = 0;
  for (const line of lines.slice(0, SNIPPET_LINES)) {
    size += line.length + 1;
    if (size > SNIPPET_CHARS && kept.length) break;
    kept.push(line.slice(0, SNIPPET_CHARS));
  }
  return kept.join("\n").trimEnd();
}

// Each template is used once. `fits` says when it makes sense for a function.
const TEMPLATES = [
  { fits: (f) => /\b(select\s[\s\S]*?\bfrom|insert\s+into|update\s+\w+\s+set|delete\s+from)\b/i.test(f.body),
    ask: (w) => `${w} works with a database query. What does it give back when no row matches, and what stops a value from being read as SQL?` },
  { fits: (f) => f.route,
    ask: (w) => `${w} handles a web request. What happens when the request has missing or wrong data, or arrives twice?` },
  { fits: (f) => /\b(try|except|catch|raise|throw)\b/.test(f.code),
    ask: (w) => `${w} deals with errors. Which errors can happen here, and what does the caller see for each one?` },
  { fits: (f) => /\b(for|while)\b|\.(map|forEach|filter|reduce)\(/.test(f.code),
    ask: (w) => `${w} goes through a list. What happens when the list is empty, and when it has a million items?` },
  { fits: () => true,
    ask: (w) => `Walk through ${w} from the first line to the last. Why did you write it this way?` },
  { fits: () => true,
    ask: (w) => `Name an input that would make ${w} fail or give a wrong result. How would you fix it?` },
  { fits: () => true,
    ask: (w) => `Which two tests would you write first for ${w}, and what would each one prove?` },
];

// How well a function matches what the applicant claimed.
function relevance(f, claimed) {
  const has = (skill) => claimed.has(skill);
  let score = 0;
  if (f.language === "py" && (has("python") || has("fastapi"))) score += 2;
  if (/\.(ts|tsx)$/i.test(f.file) && (has("typescript") || has("node.js"))) score += 2;
  if (/\.(js|jsx|mjs|cjs)$/i.test(f.file) && (has("javascript") || has("react") || has("node.js"))) score += 2;
  if (f.route && (has("fastapi") || has("node.js"))) score += 2;
  if (has("sql") && TEMPLATES[0].fits(f)) score += 2;
  if (has("react") && /\.(jsx|tsx)$/i.test(f.file)) score += 1;
  return score;
}

export function makeQuestions(files, claimedSkills, max = 3) {
  const claimed = new Set((claimedSkills ?? []).map((skill) => String(skill).toLowerCase()));
  const functions = [];
  const whole = []; // used when a repository has code but no function long enough
  const usable = (files ?? [])
    .filter((file) => languageOf(file.path) && !/\.(d\.ts|min\.js)$/i.test(file.path) && !/(^|\/)setup\.py$/.test(file.path))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  for (const { path, content } of usable) {
    const language = languageOf(path);
    const { code, text } = scan(content, language);
    if (!code.trim()) continue;
    const lines = content.split("\n").map((line) => line.replace(/\r$/, ""));
    const codeLines = code.split("\n");
    whole.push({ file: path, language, name: null, snippet: cut(lines), code, body: text, route: false, score: 0 });
    const list = language === "py" ? pythonFunctions(code) : scriptFunctions(code, content);
    for (const item of list) {
      const length = item.end - item.start + 1;
      if (length < 3) continue;
      const f = {
        ...item,
        file: path,
        language,
        snippet: cut(lines.slice(item.start, item.end + 1)),
        code: codeLines.slice(item.start, item.end + 1).join("\n"),
        body: text.split("\n").slice(item.start, item.end + 1).join("\n"),
      };
      const test = /(^|\/)(tests?|__tests__)\/|(^|\/)test_|[._](test|spec)\./i.test(path);
      f.score = relevance(f, claimed) * 100 + Math.min(length, SNIPPET_LINES) - (test ? 1_000 : 0);
      functions.push(f);
    }
  }
  const pool = functions.length ? functions.sort((a, b) => b.score - a.score) : whole;
  if (!pool.length || max < 1) return [];

  // Different files first, then the other functions. Test code comes last.
  const firsts = pool.filter((f, i) => f.score >= 0 && pool.findIndex((other) => other.file === f.file) === i);
  const ordered = [...firsts, ...pool.filter((f) => !firsts.includes(f))];
  const picked = ordered.slice(0, max);
  // At least two questions when there is any code, even if there is only one piece of it.
  while (picked.length < Math.min(2, max)) picked.push(picked[0]);

  const used = new Set();
  return picked.map((f) => {
    const template = TEMPLATES.find((t) => !used.has(t) && t.fits(f));
    used.add(template);
    // The pages show the question as plain text, so no Markdown.
    const where = f.name ? `the function ${f.name} in ${f.file}` : `the code in ${f.file}`;
    const prompt = template.ask(where);
    return { prompt: prompt[0].toUpperCase() + prompt.slice(1), file: f.file, snippet: f.snippet };
  });
}
