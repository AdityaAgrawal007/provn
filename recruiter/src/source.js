// A small reader for JavaScript, TypeScript and Python source, shared by the checks
// and the questions. It is not a parser: it only tells code, comments and strings apart.

export function languageOf(path) {
  if (/\.py$/i.test(path)) return "py";
  if (/\.(js|jsx|mjs|cjs|ts|tsx)$/i.test(path)) return "js";
  return null;
}

export const isSource = (path) => languageOf(path) !== null;

// A "/" starts a regular expression only after one of these.
const BEFORE_REGEX = /(^|[=(,:[!&|?{;+\-*%~^]|\b(return|typeof|case))\s*$/;

function closingQuote(source, from, quote, multiline) {
  let inClass = false;
  for (let i = from; i < source.length; i += 1) {
    const c = source[i];
    if (c === "\\") i += 1;
    else if (c === "\n" && !multiline) return -1;
    else if (quote === "/" && c === "[") inClass = true;
    else if (quote === "/" && c === "]") inClass = false;
    else if (!inClass && source.startsWith(quote, i)) return i;
  }
  return -1;
}

const spaces = (part) => part.replace(/[^\n]/g, " ");

// code: comments and string contents blanked. text: only comments blanked.
// Both keep the length and the line breaks of the source. strings: the string contents.
export function scan(source, language) {
  const code = [];
  const text = [];
  const strings = [];
  let copied = 0;
  // Replaces source[from, to) in code, and in text as well when it is a comment.
  const hide = (from, to, isComment) => {
    const kept = source.slice(copied, from);
    const part = source.slice(from, to);
    code.push(kept, spaces(part));
    text.push(kept, isComment ? spaces(part) : part);
    copied = to;
  };
  // Jumps from one character that can start a comment or a string to the next.
  const starts = language === "py" ? /[#"']/g : /["'`/]/g;
  for (let match = starts.exec(source); match; match = starts.exec(source)) {
    const i = match.index;
    const c = source[i];
    if (language === "py" ? c === "#" : source.startsWith("//", i)) {
      const end = source.indexOf("\n", i);
      starts.lastIndex = end < 0 ? source.length : end;
      hide(i, starts.lastIndex, true);
      continue;
    }
    if (language === "js" && source.startsWith("/*", i)) {
      const end = source.indexOf("*/", i + 2);
      starts.lastIndex = end < 0 ? source.length : end + 2;
      hide(i, starts.lastIndex, true);
      continue;
    }
    let quote = c;
    if (c === "/" && !BEFORE_REGEX.test(source.slice(Math.max(0, i - 12), i))) continue;
    if (language === "py" && (source.startsWith('"""', i) || source.startsWith("'''", i))) quote = source.slice(i, i + 3);
    const start = i + quote.length;
    const end = closingQuote(source, start, quote, quote.length === 3 || quote === "`");
    // A quote with no partner (for example an apostrophe in JSX text) is left as it is.
    if (end < 0) continue;
    if (quote !== "/") strings.push(source.slice(start, end));
    hide(start, end, false);
    starts.lastIndex = end + quote.length;
  }
  const rest = source.slice(copied);
  return { code: code.join("") + rest, text: text.join("") + rest, strings };
}
