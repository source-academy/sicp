import {
  missingRequireWarning,
  missingExampleWarning,
  repeatedNameWarning
} from "./warnings.js";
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

// Some Scheme programs are written for one of the book's own evaluators. The
// snippet that SCHEMEEVALUATOR names defines run-program, which is given the
// program as data.
// What the evaluator defines is left out of the program that is given to it.
export const evaluatorRequires = (node, collectRequires) => {
  const evaluator = node.getElementsByTagName("SCHEMEEVALUATOR")[0];
  const names = new Set();
  if (lang.key === "scm" && evaluator) {
    collectRequires(evaluator.firstChild.nodeValue, names);
  }
  return names;
};

// The book's evaluators need all of the language, whatever the program that is
// given to them needs.
// provided: what evaluatorRequires found, in the store of the caller's generator
export const snippetChapter = (node, provided) =>
  provided.size > 0 ? "4" : node.getAttribute("CHAP");

export const runInEvaluator = (node, program, store, collectRequires) => {
  const names = evaluatorRequires(node, collectRequires);
  if (names.size === 0) return program;
  const evaluatorStr = Array.from(names, name => store[name]?.codeStr)
    .filter(Boolean)
    .join("\n\n");
  return `\n\n${evaluatorStr}\n\n(run-program '(\n${program.trim()}\n))\n`;
};

// scm-slang wants the imports of a program ahead of everything else, but a snippet
// that imports may be required after others. The newline in front keeps the first
// import off the comment line that heads a program.
const SCHEME_IMPORT = /^\(import "[^"]*"\s*\([^()]*\)\)[^\S\n]*\n?/gm;
export const importsFirst = program => {
  const imports = program.match(SCHEME_IMPORT);
  if (!imports) return program;
  const rest = program.replace(SCHEME_IMPORT, "");
  return `\n${imports.map(form => form.trim()).join("\n")}\n\n${rest}`;
};

export const setupSnippetsJs = node => {
  const snippets = node.getElementsByTagName("SNIPPET");
  for (let i = 0; snippets[i]; i++) {
    const snippet = snippets[i];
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
        repeatedNameWarning(nameStr);
        return;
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
    const provided = evaluatorRequires(node, recursiveGetRequires);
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
        importsFirst(
          runInEvaluator(
            node,
            reqStr + codeStr_run + exampleStr,
            snippetStore,
            recursiveGetRequires
          )
        )
      );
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
