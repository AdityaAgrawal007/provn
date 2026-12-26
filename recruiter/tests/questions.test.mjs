import assert from "node:assert/strict";
import test from "node:test";

import { runChecks } from "../src/checks.js";
import { makeQuestions } from "../src/questions.js";
import { SAMPLE } from "../src/sample/index.js";

const source = (files, path) => files.find((file) => file.path === path).content;

test("the sample gives three questions about its own functions", async () => {
  const { files } = await runChecks({ ...SAMPLE.application, code: SAMPLE.code }, { fetch: SAMPLE.fetch });
  const questions = makeQuestions(files, SAMPLE.application.claimedSkills);
  assert.equal(questions.length, 3);
  assert.equal(new Set(questions.map((q) => q.prompt)).size, 3);
  for (const { prompt, file, snippet } of questions) {
    assert.ok(source(files, file).includes(snippet), "the snippet is copied from the file");
    assert.ok(prompt.includes(file), prompt);
    assert.match(snippet, /def \w+/);
  }
  assert.deepEqual(makeQuestions(files, SAMPLE.application.claimedSkills), questions);
});

test("JavaScript and TypeScript functions are found", () => {
  const files = [
    { path: "a.ts", content: "export const total = (items: number[]): number => {\n  return items.reduce((a, b) => a + b, 0);\n};\n" },
    { path: "b.js", content: "app.post('/orders', async (req, res) => {\n  const note = 'a } brace';\n  res.send(note);\n});\n" },
    { path: "c.jsx", content: "class Box {\n  async load(id) {\n    // }\n    return /[}]/.test(id);\n  }\n}\n" },
  ];
  const questions = makeQuestions(files, ["TypeScript", "Node.js"]);
  assert.deepEqual(questions.map((q) => q.file).sort(), ["a.ts", "b.js", "c.jsx"]);
  const route = questions.find((q) => q.file === "b.js");
  assert.match(route.prompt, /POST \/orders/);
  assert.equal(route.snippet, files[1].content.trimEnd());
  assert.equal(questions.find((q) => q.file === "c.jsx").snippet.split("\n").length, 4);
});

test("there are at least two questions whenever there is code", () => {
  const one = makeQuestions([{ path: "a.py", content: "def f(x):\n    y = x\n    return y\n" }], ["Python"]);
  assert.equal(one.length, 2);
  assert.notEqual(one[0].prompt, one[1].prompt);
  const script = makeQuestions([{ path: "run.py", content: "print('hello')\n" }], ["Python"]);
  assert.equal(script.length, 2);
  assert.equal(script[0].snippet, "print('hello')");
});

test("no code gives no questions, and long functions are cut", () => {
  assert.deepEqual(makeQuestions([], []), []);
  assert.deepEqual(makeQuestions([{ path: "a.css", content: "p { color: red; }" }, { path: "a.py", content: "# only\n" }], []), []);
  const long = `function big() {\n${"  step();\n".repeat(200)}}\n`;
  const [question] = makeQuestions([{ path: "big.js", content: long }], [], 1);
  assert.equal(question.snippet.split("\n").length, 25);
});
