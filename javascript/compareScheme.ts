import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DOMParser } from "xmldom";

const REFERENCE_URL = "https://github.com/sarabander/sicp.git";
// Pinned, so that everyone gets the same list of differences.
const REFERENCE_COMMIT = "bda03f79d6e2e8899ac2b5ca6a3732210e290a79";
const OURS = "json_scm";
const OUT = "compare_scm";
const INTENDED = "javascript/compareSchemeIntended.json";
const PASSAGE = 8;

type Content = {
  text: string[];
  exercises: Map<string, string>;
  footnotes: string[];
  captions: string[];
  programs: string[];
  // transcripts and diagrams, which only the reference has
  examples: string[];
  formulas: string[];
};

const empty = (): Content => ({
  text: [],
  exercises: new Map(),
  footnotes: [],
  captions: [],
  programs: [],
  examples: [],
  formulas: []
});

// The editions disagree on whether a lone name such as n or proc is a formula,
// so on both sides it counts as prose.
const loneName = (formula: string): string | undefined =>
  formula
    .replace(/\$|\\(textit|mathit|textrm|mathrm|text)\b|[{}]/g, "")
    .trim()
    .match(/^[A-Za-z]+([ -][A-Za-z]+)*$/)?.[0];

function addFormula(formula: string, out: string[], content: Content): void {
  const name = loneName(formula);
  if (name === undefined) content.formulas.push(formula);
  out.push(name === undefined ? " " : ` ${name} `);
}

function readOurNode(node: any, out: string[], content: Content): void {
  if (Array.isArray(node)) {
    for (const child of node) readOurNode(child, out, content);
    return;
  }
  if (!node || typeof node !== "object") return;
  const collect = (child: unknown) => {
    const inner: string[] = [];
    readOurNode(child, inner, content);
    return inner.join("");
  };
  switch (node.tag) {
    case "FOOTNOTE_REF":
      return;
    case "LATEX":
      // the reference sets syntax placeholders like ⟨name⟩ as text, not as formulas
      if (node.body.includes("\\langle"))
        out.push(" " + node.body.replace(/\\[a-zA-Z]+/g, " ") + " ");
      else {
        addFormula(node.body, out, content);
      }
      return;
    case "SNIPPET": {
      // an ellipsis stands for omitted code and leaves the rest a program
      const program = node.body
        ?.replace(/\$\\vdots\$/g, "⋮")
        .replace(/\$\\[lc]?dots\$/g, "…");
      // LaTeX markup makes a snippet a syntax template; the latex attribute alone
      // only says how to typeset it
      if (
        program &&
        !/\$[a-z\\_^]|\\langle/i.test(codeTokens(program).join(" "))
      )
        content.programs.push(program);
      out.push(" ");
      return;
    }
    case "EXERCISE":
      content.exercises.set(
        node.title.replace(/^\D+/, ""),
        collect(node.child)
      );
      return;
    case "DISPLAYFOOTNOTE":
      content.footnotes.push(collect(node.child));
      return;
    case "FIGURE":
      if (node.captionBody) content.captions.push(collect(node.captionBody));
      collect(node.child);
      // a figure that shows a program keeps it apart from its other content
      collect(node.snippet);
      return;
    case "TITLE":
      out.push(" " + node.body.replace(/^[\d.]+/, "") + " ");
      return;
    case "LINK":
      out.push(node.body);
      return;
  }
  if (typeof node.body === "string") out.push(node.body);
  readOurNode(node.child, out, content);
  // an epigraph's attribution follows its quotation; only it has a title here
  if (typeof node.author === "string") out.push(" " + node.author + " ");
  if (node.author !== undefined && typeof node.title === "string")
    out.push(" " + node.title + " ");
  if (typeof node.date === "string") out.push(" " + node.date + " ");
  if (["TEXT", "LI", "TD", "SUBHEADING", "BR"].includes(node.tag))
    out.push(" ");
}

function readOurs(files: string[]): Content {
  const content = empty();
  for (const file of files) {
    const out: string[] = [];
    readOurNode(
      JSON.parse(readFileSync(join(OURS, file), "utf8")),
      out,
      content
    );
    content.text.push(out.join(""));
  }
  return content;
}

const attr = (node: any, name: string): string =>
  node.getAttribute?.(name) ?? "";

function mathText(node: any): string {
  return node.textContent.replace(/\s+/g, "");
}

function readReferenceNode(node: any, out: string[], content: Content): void {
  if (node.nodeType === 3) {
    out.push(node.data);
    return;
  }
  if (node.nodeType !== 1 && node.nodeType !== 9) return;
  const name = node.nodeName.toLowerCase();
  const cls = attr(node, "class");
  const children = Array.from(node.childNodes ?? []) as any[];
  const collect = () => {
    const inner: string[] = [];
    for (const child of children) readReferenceNode(child, inner, content);
    return inner.join("");
  };

  if (["head", "nav", "script", "object"].includes(name)) return;
  if (
    cls === "header" ||
    /footnote_(link|backlink)|footnotes-heading/.test(cls)
  )
    return;
  if (name === "math") {
    // flattened, a subscript such as a_n would pass for the name "an"
    const structured = ["msub", "msup", "msubsup", "mfrac"].some(
      tag => node.getElementsByTagName(tag).length > 0
    );
    if (structured) {
      content.formulas.push(mathText(node));
      out.push(" ");
    } else addFormula(mathText(node), out, content);
    return;
  }
  if (name === "pre") {
    // programs with ⟨placeholders⟩ are syntax templates, not code
    if (!node.textContent.includes("⟨"))
      (cls.includes("example") ? content.examples : content.programs).push(
        node.textContent
      );
    out.push(" ");
    return;
  }
  if (name === "div" && /^FOOT\d/.test(attr(node, "id"))) {
    content.footnotes.push(collect());
    return;
  }
  if (name === "figcaption") {
    content.captions.push(collect().replace(/^\s*Figure [\d.]+:/, ""));
    return;
  }
  if (name === "blockquote") {
    const anchor = (Array.from(node.getElementsByTagName("a")) as any[]).find(
      a => /^Exercise-/.test(attr(a, "id"))
    );
    if (anchor) {
      const number = attr(anchor, "id")
        .replace("Exercise-", "")
        .replace("_002e", ".");
      content.exercises.set(
        number,
        collect().replace(/^\s*Exercise [\d.]+:/, "")
      );
      return;
    }
  }
  if (/^h\d$/.test(name)) {
    out.push(" " + collect().replace(/^\s*[\d.]+/, "") + " ");
    return;
  }
  for (const child of children) readReferenceNode(child, out, content);
  if (/^(p|li|td|h\d|div|br)$/.test(name)) out.push(" ");
}

function readReference(dir: string, file: string): Content {
  const content = empty();
  const source = readFileSync(join(dir, "html", file), "utf8");
  const document = new DOMParser({
    errorHandler: { warning: () => {} }
  }).parseFromString(source, "application/xhtml+xml");
  const out: string[] = [];
  readReferenceNode(document, out, content);
  content.text.push(out.join(""));
  return content;
}

// The reference writes "Exercise 1.1 and Exercise 1.2" where the book has
// "exercises 1.1 and 1.2", and capitalises "Chapter" and others, so these words
// are left out on both sides.
const words = (text: string): string[] =>
  (
    text
      .normalize("NFKC")
      .replace(/[\u00ad\u200b]/g, "")
      .replace(/[‘’]/g, "'")
      .match(/[\p{L}\p{N}]+(?:['.][\p{L}\p{N}]+)*/gu) ?? []
  ).filter(word => !/^(chapters?|exercises?|figures?|sections?)$/i.test(word));

// Comments are left out. Strings are matched first, because they may contain a
// semicolon.
const codeTokens = (code: string): string[] =>
  (
    code
      .replace(/[‘’]/g, "'")
      // the reference writes "Unknown request: " for "Unknown request -- "
      .replace(/ *- ?- */g, ": ")
      .match(/"(?:\\.|[^"\\])*"|;[^\n]*|[()']|[^\s()'";]+/g) ?? []
  )
    .filter(token => !token.startsWith(";"))
    // the reference breaks long strings over lines
    .map(token => (token.startsWith('"') ? token.replace(/\s+/g, " ") : token));

const GREEK =
  "alpha α beta β gamma γ delta δ epsilon ε theta θ lambda λ mu μ pi π rho ρ " +
  "sigma σ tau τ phi φ psi ψ omega ω Delta Δ Theta Θ Sigma Σ Phi Φ";
const greek = new Map<string, string>();
GREEK.split(" ").forEach((name, i, all) => {
  if (i % 2 === 0) greek.set(name, all[i + 1]!);
});

// Only letters and digits survive: MathML and LaTeX write everything else
// differently.
const formulaKey = (formula: string): string =>
  formula
    .normalize("NFKC")
    // the space after a line of a display, such as \\[15pt]
    .replace(/\\\\\[[^\]]*\]/g, "")
    .replace(/\\sum\b/g, "Σ")
    .replace(/\\(begin|end)\{[a-z*]+\}(\{[lcr|]*\})?/g, "")
    .replace(
      /\\([a-zA-Z]+)/g,
      (_, name) =>
        greek.get(name) ??
        (/^(log|ln|sin|cos|tan|arctan)$/.test(name) ? name : "")
    )
    .replace(/[^\p{L}\p{N}]/gu, "");

const scratch = mkdtempSync(join(tmpdir(), "compare-scm-"));

type Hunk = { ref: [number, number]; ours: [number, number] };

function diff(ref: string[], ours: string[]): Hunk[] {
  const a = join(scratch, "ref");
  const b = join(scratch, "ours");
  writeFileSync(a, ref.join("\n") + "\n");
  writeFileSync(b, ours.join("\n") + "\n");
  const { status, stdout, stderr } = spawnSync(
    "git",
    [
      "diff",
      "--no-index",
      "--no-color",
      "--no-ext-diff",
      "--diff-algorithm=histogram",
      "-U0",
      a,
      b
    ],
    { encoding: "utf8", maxBuffer: 1 << 28 }
  );
  if (status !== 0 && status !== 1) throw new Error(stderr);
  const range = (start: string, length = "1"): [number, number] => {
    // git gives an empty range the number of the line before it
    const from = Number(start) - (length === "0" ? 0 : 1);
    return [from, from + Number(length)];
  };
  return Array.from(
    stdout.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm),
    m => ({ ref: range(m[1]!, m[2]), ours: range(m[3]!, m[4]) })
  );
}

const shorten = (list: string[], limit = 40): string =>
  list.length <= limit
    ? list.join(" ")
    : `${list.slice(0, limit / 2).join(" ")} … ${list.slice(-limit / 2).join(" ")}`;

const code = (text: string) => "`" + text.replace(/`/g, "'") + "`";

type Finding = { kind: Kind; line: string };
const KINDS = {
  words: "Words",
  missing: "Missing passages",
  extra: "Extra passages",
  exercises: "Exercises",
  footnotes: "Footnotes",
  captions: "Captions",
  programs: "Programs",
  formulas: "Formulas"
} as const;
type Kind = keyof typeof KINDS;

function compareText(
  where: string,
  ref: string,
  ours: string,
  kind: Kind
): Finding[] {
  const a = words(ref);
  const b = words(ours);
  return diff(a, b).map(hunk => {
    const was = a.slice(...hunk.ref);
    const is = b.slice(...hunk.ours);
    const context = shorten(
      b.slice(Math.max(0, hunk.ours[0] - 5), hunk.ours[1] + 5)
    );
    if (was.length >= PASSAGE && is.length < was.length / 2)
      return {
        kind: "missing",
        line: `${where}: ${code(shorten(was))} (near ${code(context)})`
      };
    if (is.length >= PASSAGE && was.length < is.length / 2)
      return { kind: "extra", line: `${where}: ${code(shorten(is))}` };
    return {
      kind,
      line: `${where}: ${code(shorten(is) || "∅")}, reference ${code(shorten(was) || "∅")}, in ${code(context)}`
    };
  });
}

const similarity = (a: Set<string>, b: Set<string>): number => {
  let shared = 0;
  for (const x of a) if (b.has(x)) shared++;
  return shared / (a.size + b.size - shared || 1);
};

// Footnotes and captions are paired by content: their numbers need not agree.
function compareUnordered(
  kind: "footnotes" | "captions",
  ref: string[],
  ours: string[]
): Finding[] {
  const rest = ours.map(text => ({ text, set: new Set(words(text)) }));
  const findings: Finding[] = [];
  for (const text of ref) {
    const set = new Set(words(text));
    let best = -1;
    let score = 0.3;
    rest.forEach((other, i) => {
      const s = similarity(set, other.set);
      if (s > score) [best, score] = [i, s];
    });
    if (best < 0)
      findings.push({
        kind,
        line: `only in the reference: ${code(shorten(words(text)))}`
      });
    else {
      const [match] = rest.splice(best, 1);
      findings.push(...compareText(kind.slice(0, -1), text, match!.text, kind));
    }
  }
  for (const { text } of rest)
    findings.push({
      kind,
      line: `only in ours: ${code(shorten(words(text)))}`
    });
  return findings;
}

// The labels of a register-machine listing are its top-level symbols. Elsewhere a
// lone atom is mostly a printed result, so it is left out.
function topLevel(program: string): { forms: string[]; labels: string[] } {
  const forms: string[] = [];
  const atoms: string[] = [];
  let current: string[] = [];
  let depth = 0;
  const end = () => {
    if (current.includes("(")) forms.push(current.join(" "));
    else if (current.length === 1 && /^[a-z]/i.test(current[0]!))
      atoms.push(current[0]!);
    current = [];
    depth = 0;
  };
  for (const token of codeTokens(program)) {
    current.push(token);
    if (token === "(") depth++;
    else if (token === ")") depth--;
    if (depth <= 0 && token !== "'") end();
  }
  end();
  const listing = forms.some(form =>
    /^\( (assign|test|branch|goto|save|restore|perform) /.test(form)
  );
  return { forms, labels: listing ? atoms : [] };
}

// Expressions are matched one by one, because the editions group them into
// programs differently. A label is matched only against a label, not against the
// instructions that jump to it.
function comparePrograms(ref: Content, ours: Content): Finding[] {
  const unmatched = (side: string, from: string[], to: string[]) => {
    const all =
      " " + to.flatMap(program => codeTokens(program)).join(" ") + " ";
    const finding = (line: string) => ({
      kind: "programs" as const,
      line: `only in ${side}: ${line}`
    });
    const toLabels = to.flatMap(program => topLevel(program).labels);
    const labels = from
      .flatMap(program => topLevel(program).labels)
      .filter(label => {
        const i = toLabels.indexOf(label);
        if (i >= 0) toLabels.splice(i, 1);
        return i < 0;
      });
    return [
      ...[...new Set(from.flatMap(program => topLevel(program).forms))]
        .filter(form => !all.includes(" " + form + " "))
        .map(form => finding(code(shorten(form.split(" "), 60)))),
      ...labels.map(label => finding(`label ${code(label)}`))
    ];
  };
  return [
    ...unmatched("ours", ours.programs, [...ref.programs, ...ref.examples]),
    ...unmatched("the reference", ref.programs, ours.programs)
  ];
}

function compareFormulas(ref: string[], ours: string[]): Finding[] {
  // ordinals such as nth, and placeholders such as ⟨e⟩, are prose in our sources
  ref = ref.filter(f => !/^\d*[nk]-?th$|^⟨[^⟨⟩]*⟩$/.test(f));
  const unmatched = (side: string, from: string[], to: string[]) => {
    const keys = new Set(to.map(formulaKey));
    return [...new Set(from)]
      .filter(f => formulaKey(f).length > 0 && !keys.has(formulaKey(f)))
      .map(f => ({
        kind: "formulas" as const,
        line: `only in ${side}: ${code(f.replace(/\s+/g, " ").trim())}`
      }));
  };
  return [
    ...unmatched("ours", ours, ref),
    ...unmatched("the reference", ref, ours)
  ];
}

function compareExercises(
  ref: Map<string, string>,
  ours: Map<string, string>
): Finding[] {
  const sets = (map: Map<string, string>) =>
    new Map([...map].map(([n, text]) => [n, new Set(words(text))]));
  const a = sets(ref);
  const b = sets(ours);
  const pairs = new Map<string, string>();
  const taken = new Set<string>();
  const pair = (n: string, m: string) => {
    pairs.set(n, m);
    taken.add(m);
  };
  for (const [n, set] of a) {
    const same = b.get(n);
    if (same && similarity(set, same) > 0.3) pair(n, n);
  }
  for (const [n, set] of a) {
    if (pairs.has(n)) continue;
    let best: string | undefined;
    let score = 0.3;
    for (const [m, other] of b) {
      const s = similarity(set, other);
      if (!taken.has(m) && s > score) [best, score] = [m, s];
    }
    if (best !== undefined) pair(n, best);
  }
  const findings: Finding[] = [];
  const only = (side: string, n: string, text: string) =>
    findings.push({
      kind: "exercises",
      line: `${n} is only in ${side}: ${code(shorten(words(text)))}`
    });
  for (const [n, text] of ref) {
    const m = pairs.get(n);
    if (m === undefined) {
      only("the reference", n, text);
      continue;
    }
    if (m !== n)
      findings.push({
        kind: "exercises",
        line: `${n} of the reference is ${m} in ours`
      });
    findings.push(
      ...compareText(`exercise ${m}`, text, ours.get(m)!, "exercises")
    );
  }
  for (const [n, text] of ours) if (!taken.has(n)) only("ours", n, text);
  return findings;
}

function compare(ref: Content, ours: Content): Finding[] {
  const findings = compareText(
    "text",
    ref.text.join(" "),
    ours.text.join(" "),
    "words"
  );
  findings.push(...compareExercises(ref.exercises, ours.exercises));
  findings.push(
    ...compareUnordered("footnotes", ref.footnotes, ours.footnotes),
    ...compareUnordered("captions", ref.captions, ours.captions),
    ...comparePrograms(ref, ours),
    ...compareFormulas(ref.formulas, ours.formulas)
  );
  return findings;
}

function fetchReference(): string {
  const dir = join(OUT, "reference");
  if (!existsSync(join(dir, "html"))) {
    const git = (...args: string[]) =>
      execFileSync("git", ["-C", dir, ...args], { stdio: "inherit" });
    mkdirSync(dir, { recursive: true });
    git("init", "--quiet");
    git("fetch", "--quiet", "--depth", "1", REFERENCE_URL, REFERENCE_COMMIT);
    git("checkout", "--quiet", "FETCH_HEAD");
  }
  return dir;
}

function sections(): { name: string; ref: string; ours: string[] }[] {
  const front = [
    ["Foreword", "Foreword.xhtml", "foreword84.json"],
    ["Prefaces", "Preface.xhtml", "prefaces96.json"],
    ["Acknowledgments", "Acknowledgments.xhtml", "acknowledgements.json"]
  ].map(([name, ref, ours]) => ({ name: name!, ref: ref!, ours: [ours!] }));
  // the reference keeps the two prefaces in separate files
  const files = readdirSync(OURS).sort((a, b) =>
    a.localeCompare(b, "en", { numeric: true })
  );
  const numbered = files
    .filter(f => /^\d(\.\d)?\.json$/.test(f))
    .map(f => {
      const n = f.replace(".json", "");
      const [chapter, section] = n.split(".");
      return {
        name: n,
        ref: section
          ? `${chapter}_002e${section}.xhtml`
          : `Chapter-${chapter}.xhtml`,
        ours: section
          ? [f, ...files.filter(g => g.startsWith(n + "."))].filter(
              (g, i, all) => all.indexOf(g) === i
            )
          : [f]
      };
    });
  return [...front, ...numbered];
}

// A difference that is meant to stay: a line of the report, after its section, or
// a pair of our wording and the reference's, wherever it occurs.
type Intended = {
  reason: string;
  pairs?: [string, string][];
  differences?: string[];
};

function intendedFilter() {
  const entries: Intended[] = JSON.parse(readFileSync(INTENDED, "utf8"));
  const pairs = entries.flatMap(entry =>
    (entry.pairs ?? []).map(([ours, ref]) => ({
      name: `${ours} | ${ref}`,
      text: `: ${code(ours || "∅")}, reference ${code(ref || "∅")}, in `
    }))
  );
  const lines = entries.flatMap(entry => entry.differences ?? []);
  const unused = new Set([...pairs.map(pair => pair.name), ...lines]);
  const isIntended = (section: string, finding: Finding): boolean => {
    const line = `${section} ${KINDS[finding.kind]}: ${finding.line}`;
    if (lines.includes(line)) return unused.delete(line) || true;
    const pair = pairs.find(p => finding.line.includes(p.text));
    if (pair) unused.delete(pair.name);
    return pair !== undefined;
  };
  return { isIntended, unused };
}

function main(): void {
  if (!existsSync(join(OURS, "1.json")))
    throw new Error(`${OURS} is empty: run SICP_EDITION=scm yarn json first`);
  const reference = process.argv[2] ?? fetchReference();

  const { isIntended, unused } = intendedFilter();
  let intended = 0;
  const results = sections().map(section => {
    const ref = readReference(reference, section.ref);
    if (section.name === "Prefaces")
      ref.text.push(...readReference(reference, "Preface-1e.xhtml").text);
    const found = compare(ref, readOurs(section.ours));
    const open = found.filter(f => !isIntended(section.name, f));
    intended += found.length - open.length;
    return { name: section.name, findings: open };
  });

  const kinds = Object.keys(KINDS) as Kind[];
  const count = (list: Finding[], kind: Kind) =>
    list.filter(f => f.kind === kind).length;
  const all = results.flatMap(r => r.findings);
  const report = [
    "# Scheme edition compared with the reference",
    "",
    `Reference: ${REFERENCE_URL} at ${REFERENCE_COMMIT}. A difference is a question, not a verdict.`,
    "",
    `${intended} intended differences are not listed; see ${INTENDED}.`,
    "",
    `| Section | ${kinds.map(k => KINDS[k]).join(" | ")} |`,
    `| --- |${" ---: |".repeat(kinds.length)}`,
    ...results.map(
      r => `| ${r.name} | ${kinds.map(k => count(r.findings, k)).join(" | ")} |`
    ),
    `| **Total** | ${kinds.map(k => count(all, k)).join(" | ")} |`,
    ...results.flatMap(r => [
      "",
      `## ${r.name}`,
      ...kinds.flatMap(kind => {
        const found = r.findings.filter(f => f.kind === kind);
        return found.length === 0
          ? []
          : ["", `### ${KINDS[kind]}`, "", ...found.map(f => `- ${f.line}`)];
      })
    ]),
    ...(unused.size === 0
      ? []
      : [
          "",
          "## Entries that match nothing",
          "",
          ...[...unused].map(entry => `- ${entry}`)
        ])
  ];
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.md"), report.join("\n") + "\n");

  for (const kind of kinds) console.log(`${KINDS[kind]}: ${count(all, kind)}`);
  console.log(`Intended: ${intended}`);
  if (unused.size > 0)
    console.log(`Entries of ${INTENDED} that match nothing: ${unused.size}`);
  console.log(`Report: ${join(OUT, "report.md")}`);
}

try {
  main();
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
