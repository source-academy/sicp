import { missingRequireWarning, missingExampleWarning } from "./warnings.js";
import recursiveProcessPureText from "./recursiveProcessPureText";
import { getEdition } from "../editions.js";

// Language-specific details of the edition (JAVASCRIPT* tags, "//" by default).
const lang = getEdition().language;

const snippetStore = {};

// The names a snippet requires. SCHEMEREQUIRES adds to REQUIRES where only the
// Scheme code needs the other snippet.
export const requiredNames = node =>
  ["REQUIRES", ...(lang.key === "scm" ? ["SCHEMEREQUIRES"] : [])].flatMap(tag =>
    Array.from(node.getElementsByTagName(tag), e => e.firstChild.nodeValue)
  );

// The names of the examples of a snippet. SCHEMEEXAMPLE adds to EXAMPLE an
// example that only the Scheme code has.
export const exampleNames = node =>
  ["EXAMPLE", ...(lang.key === "scm" ? ["SCHEMEEXAMPLE"] : [])].flatMap(tag =>
    Array.from(node.getElementsByTagName(tag), e => e.firstChild.nodeValue)
  );

// Some programs are written for one of the book's own evaluators. The snippet
// that SCHEMEEVALUATOR, JAVASCRIPTEVALUATOR or PYTHONEVALUATOR names defines
// run_program, which is given the program as data.
// What the evaluator defines is left out of the program that is given to it.
export const evaluatorRequires = (node, collectRequires) => {
  const tag = {
    scm: "SCHEMEEVALUATOR",
    js: "JAVASCRIPTEVALUATOR",
    py: "PYTHONEVALUATOR"
  }[lang.key];
  const evaluator = tag && node.getElementsByTagName(tag)[0];
  const names = new Set();
  if (evaluator) {
    collectRequires(evaluator.firstChild.nodeValue, names);
  }
  return names;
};

// The book's evaluators need all of the language, whatever the program that is
// given to them needs.
// provided: what evaluatorRequires found, in the store of the caller's generator
export const snippetChapter = (node, provided) =>
  provided.size > 0 ? "4" : node.getAttribute("CHAP");

// With repl, the program is not run: it is put into the editor of the Repl tab,
// which gives its text to run_program. The tests have no repl module.
export const runInEvaluator = (
  node,
  program,
  store,
  collectRequires,
  { repl = false } = {}
) => {
  const names = evaluatorRequires(node, collectRequires);
  if (names.size === 0) return program;
  const evaluatorStr = Array.from(names, name => store[name]?.codeStr)
    .filter(Boolean)
    .join("\n\n");
  const source = program.trim();
  const literal = () => `"""\n${source.replace(/\\|"/g, "\\$&")}\n"""`;
  if (repl) {
    // Python allows imports only before all other statements
    return `\n\n# Press Run, then press Run in the Repl tab to evaluate the example.\nfrom repl import set_evaluator, set_program_text\n\n${evaluatorStr}\n\nset_evaluator(run_program)\nset_program_text(${literal()})\n`;
  }
  const call = {
    js: () =>
      `run_program(\`\n${source.replace(/\\|`|\$(?=\{)/g, "\\$&")}\n\`);`,
    py: () => `run_program(${literal()})`,
    scm: () => `(run-program '(\n${source}\n))`
  }[lang.key]();
  return `\n\n${evaluatorStr}\n\n${call}\n`;
};

// The snippets that another snippet appends as its example
const exampled = new Set();

export const setupSnippetsJs = node => {
  const snippets = node.getElementsByTagName("SNIPPET");
  for (let i = 0; snippets[i]; i++) {
    const snippet = snippets[i];
    for (const example of exampleNames(snippet)) exampled.add(example);
    const jsSnippet = snippet.getElementsByTagName(lang.blockTag)[0];
    let jsRunSnippet = snippet.getElementsByTagName(lang.runTag)[0];
    let jsTestSnippet = snippet.getElementsByTagName(lang.testTag)[0];
    if (jsTestSnippet) {
      jsRunSnippet = jsTestSnippet;
    } else {
      if (!jsRunSnippet) {
        jsRunSnippet = jsSnippet;
      }
    }
    const snippetName = snippet.getElementsByTagName("NAME")[0];
    // Scheme code is often split differently from JavaScript, so a snippet
    // without Scheme code still passes its requirements on.
    if (snippetName && (jsRunSnippet || lang.key === "scm")) {
      const nameStr = snippetName.firstChild.nodeValue;
      if (!jsRunSnippet && snippetStore[nameStr]) {
        continue;
      }
      if (snippetStore[nameStr] && !snippetStore[nameStr].codeless) {
        throw new Error(`Repeated SNIPPET name: ${nameStr}`);
      }
      const codeArr = [];
      if (jsRunSnippet) {
        recursiveProcessPureText(jsRunSnippet.firstChild, codeArr);
      }

      const codeStr = codeArr.join("").trim();

      const requireNames = requiredNames(snippet);

      snippetStore[nameStr] = {
        codeStr,
        requireNames,
        codeless: !jsRunSnippet
      };
    }
  }
};

// Snippets may require each other, so the names on the way down are skipped.
const recursiveGetRequires = (name, seen, visiting = new Set()) => {
  //  console.log("in recursiveGetRequires: " + name);
  if (seen.has(name) || visiting.has(name)) return;
  const snippetEntry = snippetStore[name];
  if (!snippetEntry) {
    missingRequireWarning(name);
    return;
  }
  visiting.add(name);
  for (const requirement of snippetEntry.requireNames) {
    recursiveGetRequires(requirement, seen, visiting);
  }
  seen.add(name);
};

export const processSnippetJs = (node, writeTo, fileFormat) => {
  const jsSnippet = node.getElementsByTagName(lang.blockTag)[0];
  if (jsSnippet) {
    const provided =
      lang.key === "js"
        ? new Set()
        : evaluatorRequires(node, recursiveGetRequires);
    const chapter = snippetChapter(node, provided);
    if (chapter) {
      writeTo.push(lang.commentPrefix + " chapter=" + chapter + " \n");
    }

    // JavaScript source for running. Overrides JAVASCRIPT if present.
    let jsRunSnippet = node.getElementsByTagName(lang.runTag)[0];
    let jsTestSnippet = node.getElementsByTagName(lang.testTag)[0];
    if (jsTestSnippet) {
      jsRunSnippet = jsTestSnippet;
    } else {
      if (!jsRunSnippet) {
        jsRunSnippet = jsSnippet;
      }
    }
    const codeArr_run = [];
    recursiveProcessPureText(jsRunSnippet.firstChild, codeArr_run);
    const codeStr_run = codeArr_run.join("").trim();

    const reqSet = new Set();
    const snippetName = node.getElementsByTagName("NAME")[0];
    const nameStr = snippetName ? snippetName.firstChild.nodeValue : undefined;
    if (nameStr) {
      recursiveGetRequires(nameStr, reqSet);
    }
    for (const requirement of requiredNames(node)) {
      recursiveGetRequires(requirement, reqSet);
    }
    const examples = exampleNames(node);
    for (const example of examples) {
      const exampleNode = snippetStore[example];
      // An example without code calls nothing, so it needs no definitions.
      if (exampleNode && !exampleNode.codeless) {
        for (const requirement of exampleNode.requireNames) {
          recursiveGetRequires(requirement, reqSet);
        }
      }
    }

    const reqArr = [];
    for (const reqName of reqSet) {
      if (provided.has(reqName)) continue;
      const snippetEntry = snippetStore[reqName];
      if (snippetEntry && reqName !== nameStr) {
        reqArr.push(snippetEntry.codeStr);
        reqArr.push("\n");
      }
    }
    let reqStr = reqArr.join("");
    const exampleArr = [];
    for (const example of examples) {
      if (snippetStore[example]) {
        exampleArr.push("\n\n");
        exampleArr.push(snippetStore[example].codeStr);

        reqStr = reqArr.join("");
      } else {
        missingExampleWarning(example);
      }
    }
    const exampleStr = exampleArr.join("") + "\n";

    if (fileFormat === lang.key) {
      writeTo.push(
        lang.key === "js"
          ? reqStr + codeStr_run + exampleStr
          : runInEvaluator(
              node,
              reqStr + codeStr_run + exampleStr,
              snippetStore,
              recursiveGetRequires
            )
      );
      // A hidden example has no run link, and is run with what it is an example of
      if (
        lang.key === "py" &&
        node.getAttribute("HIDE") === "yes" &&
        exampled.has(nameStr)
      ) {
        writeTo.push(
          "\n" + lang.commentPrefix + " example: run with its snippet\n"
        );
      }
      // Why the program is meant to fail or loop: the tests do not run it
      const failsNode = node.getElementsByTagName("FAILS")[0];
      if (failsNode) {
        writeTo.push(
          "\n" +
            lang.commentPrefix +
            " fails: " +
            failsNode.firstChild.nodeValue
        );
      }
      // SCHEMEEXPECTED is for results that differ in the Scheme edition only.
      const expectedNode =
        (lang.key === "scm" &&
          node.getElementsByTagName("SCHEMEEXPECTED")[0]) ||
        node.getElementsByTagName("EXPECTED")[0];
      if (expectedNode) {
        // An empty <EXPECTED></EXPECTED> has no firstChild; treat it as the
        // empty string (e.g. a value-less Python statement that prints nothing).
        const expectedValue = expectedNode.firstChild
          ? expectedNode.firstChild.nodeValue
          : "";
        writeTo.push(
          "\n" + lang.commentPrefix + " expected: " + expectedValue + "\n"
        );
      }
      return;
    }
  }
};

export default processSnippetJs;
