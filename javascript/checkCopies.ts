// Reports Scheme and Python code that is run or tested in place of the printed code but
// repeats a printed definition: a copy, which keeps passing its tests when the
// printed code changes. Such code should refer to the printed code instead
// (REQUIRES, or PART and CHUNK; see docs/authoring.md).
import fs from "node:fs";
import path from "node:path";
import { DOMParser } from "xmldom";

import allowedCopies from "./checkCopiesAllowed.json" with { type: "json" };

// Short definitions such as (define (inc n) (+ n 1)) recur by coincidence.
const MIN_TOKENS = 7;
const MIN_SIMILARITY = 0.9;

type Definition = { name: string; tokens: string[] };
type Block = { where: string; definitions: Definition[] };

const root = path.resolve(
  process.argv[2] ?? path.join(import.meta.dirname, "..")
);

const topLevelForms = (code: string) => {
  const forms: string[] = [];
  let depth = 0;
  let start = 0;
  let inString = false;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "(") {
      if (depth === 0) start = i;
      depth++;
    } else if (c === ")" && depth > 0) {
      depth--;
      if (depth === 0) forms.push(code.slice(start, i + 1));
    }
  }
  return forms;
};

const schemeDefinitions = (code: string): Definition[] =>
  topLevelForms(code.replace(/;.*/g, "")).flatMap(form => {
    const name = /^\(define\s+\(?\s*([^\s()]+)/.exec(form)?.[1];
    return name ? [{ name, tokens: form.split(/\s+/) }] : [];
  });

// A top-level def or assignment, with the indented or bracketed lines after it
const pythonDefinitions = (code: string): Definition[] => {
  const statements: string[] = [];
  let depth = 0;
  for (const line of code.replace(/#.*/g, "").split("\n")) {
    if (!line.trim()) continue;
    if (depth === 0 && !/^\s/.test(line)) statements.push(line);
    else statements.push(`${statements.pop() ?? ""}\n${line}`);
    const bare = line.replace(/"[^"]*"|'[^']*'/g, "");
    depth += bare.split(/[([{]/).length - bare.split(/[)\]}]/).length;
  }
  return statements.flatMap(statement => {
    const name = /^(?:def\s+(\w+)|(\w+)\s*=(?!=))/.exec(statement);
    return name
      ? [
          {
            name: (name[1] ?? name[2])!,
            tokens: statement.match(/"[^"]*"|'[^']*'|\w+|[^\w\s]/g) ?? []
          }
        ]
      : [];
  });
};

// Twice the longest common subsequence, over the total length
const similarity = (a: string[], b: string[]) => {
  let previous = new Array<number>(b.length + 1).fill(0);
  for (const token of a) {
    const current = [0];
    b.forEach((other, j) =>
      current.push(
        token === other
          ? previous[j]! + 1
          : Math.max(previous[j + 1]!, current[j]!)
      )
    );
    previous = current;
  }
  return (2 * previous[b.length]!) / (a.length + b.length);
};

const editions = [
  {
    sources: "xml",
    tag: "SCHEME",
    definitions: schemeDefinitions,
    checked: /./
  },
  // The other chapters of SICPy still hold copies
  {
    sources: "xml_py",
    tag: "PYTHON",
    definitions: pythonDefinitions,
    checked: /^chapter[1234]\//
  }
];

const allowed = allowedCopies as Record<string, string>;
const unused = new Set(Object.keys(allowed));
let copies = 0;

for (const { sources: folder, tag, definitions, checked } of editions) {
  const sources = path.join(root, folder);
  const printed = new Map<string, { snippet: string; tokens: string[] }[]>();
  const unprinted: Block[] = [];

  const files = fs
    .readdirSync(sources, { recursive: true, encoding: "utf-8" })
    .filter(file => file.endsWith(".xml"))
    .sort();

  for (const file of files) {
    const source = fs.readFileSync(path.join(sources, file), "utf-8");
    const doc = new DOMParser().parseFromString(source.replace(/\r\n/g, "\n"));
    for (const snippet of Array.from(doc.getElementsByTagName("SNIPPET"))) {
      const name =
        snippet.getElementsByTagName("NAME")[0]?.textContent?.trim() ?? "?";
      const relative = file.split(path.sep).join("/");
      const where = `${folder}/${relative} ${name}`;
      const hidden = snippet.getAttribute("HIDE") === "yes";
      const codeIn = (tag: string) =>
        Array.from(
          snippet.getElementsByTagName(tag),
          block => block.textContent ?? ""
        ).flatMap(definitions);

      if (!hidden) {
        for (const { name: defined, tokens } of codeIn(tag)) {
          const entries = printed.get(defined) ?? [];
          entries.push({ snippet: name, tokens });
          printed.set(defined, entries);
        }
      }
      if (!checked.test(relative)) continue;
      unprinted.push({
        where,
        definitions: [
          ...(hidden ? codeIn(tag) : []),
          ...codeIn(`${tag}_RUN`),
          ...codeIn(`${tag}_TEST`)
        ]
      });
    }
  }

  for (const { where, definitions } of unprinted) {
    for (const { name, tokens } of definitions) {
      if (tokens.length < MIN_TOKENS) continue;
      const original = printed
        .get(name)
        ?.find(other => similarity(tokens, other.tokens) >= MIN_SIMILARITY);
      if (!original) continue;
      const key = `${where} ${name}`;
      if (key in allowed) {
        unused.delete(key);
      } else {
        copies++;
        console.log(
          `${key}: copies the printed definition in ${original.snippet}`
        );
      }
    }
  }
}
for (const key of unused) {
  console.log(`checkCopiesAllowed.json: no such copy any more: ${key}`);
}
console.log(
  `${copies} copies of printed code, ${unused.size} stale exceptions`
);
process.exitCode = copies || unused.size ? 1 : 0;
