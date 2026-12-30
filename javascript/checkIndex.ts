// Checks the built index of the current edition; needs `yarn pdf` first.
import fs from "fs";
import { getEdition } from "./editions";

const edition = getEdition();

const base = `latex_pdf_${edition.language.key}/${edition.outputBaseName}`;

// Findings that are intentional, as printed by this script.
const allowed = new Set<string>(
  JSON.parse(
    fs.readFileSync(new URL("checkIndexAllowed.json", import.meta.url), "utf8")
  )
);

// Terms that belong to JavaScript and so should not be in another edition.
const javascriptTerms = [
  /&&|\|\|/,
  /[=!]==|=>|\?~?:/,
  /\b(null|undefined|const|var|let)\b/,
  /arrow function|semicolon|temporal dead zone|JavaScript|ECMAScript/i,
  /^;/
];

const braced = String.raw`\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}`;

const plain = (tex: string) =>
  tex
    .replace(/\{\\lstinline \[.*?\]~(.*?)~\}/g, "$1")
    .replace(/\\(texttt|tt|textit|emph)\b/g, "")
    .replace(/\\([_#%&])/g, "$1")
    .replace(/"(.)/g, "$1")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const normalise = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(s\)/g, "")
    .replace(/s\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

type Reference = { from: string; to: string };
const entries: string[] = [];
const references: Reference[] = [];
const names = new Set<string>();
let headword = "";

for (const line of fs.readFileSync(`${base}.ind`, "utf8").split("\n")) {
  const item = line.match(/\\(item|subitem|subsubitem) (.*)/);
  if (!item) continue;
  const [, level, rest] = item;
  const name = plain(rest)
    .split(/, (?=\d|\\(?:nn|dd|nndd|xx|see))/)[0]
    .trim();
  if (level === "item") headword = name;
  const path = level === "item" ? name : `${headword}, ${name}`;
  entries.push(path);
  for (const form of [path, path.replace(/ \([^()]*\)$/, "")]) {
    names.add(normalise(form));
  }
  for (const see of rest.matchAll(
    new RegExp(String.raw`\\see(?:also)?${braced}`, "g")
  )) {
    references.push({ from: path, to: plain(see[1]) });
  }
}

const dangling = references.flatMap(({ from, to }) =>
  names.has(normalise(to))
    ? []
    : to
        .split("; ")
        .filter(target => !names.has(normalise(target)))
        .map(target => `${from} -> ${target}`)
);

const foreign =
  edition.language.key === "js"
    ? []
    : [
        ...entries,
        ...references.map(({ from, to }) => `${from} -> ${to}`)
      ].filter(entry => javascriptTerms.some(term => term.test(entry)));

const log = fs.readFileSync(`${base}.ilg`, "utf8");
const warnings = [
  ...log.matchAll(/## Warning \(input = [^,]+, line = (\d+).*\n\s+-- (.*)/g)
];
const idx = fs.readFileSync(`${base}.idx`, "utf8").split("\n");
const makeindex = warnings.map(
  ([, line, message]) =>
    `${message} ${idx[Number(line) - 1].replace(/^\\indexentry\{[^@|]*@/, "")}`
);

let failures = 0;
for (const [title, findings] of [
  ["Cross-references without a matching entry", dangling],
  ["JavaScript terms", foreign],
  ["makeindex warnings", makeindex]
] as const) {
  const open = [...new Set(findings)].filter(f => !allowed.has(f));
  failures += open.length;
  console.log(`\n## ${title}: ${open.length}\n`);
  for (const finding of open) console.log(finding);
}
process.exit(failures > 0 ? 1 : 0);
