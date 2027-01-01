import lzString from "lz-string";
import {
  missingRequireWarning,
  missingExampleWarning,
  repeatedNameWarning
} from "./warnings.js";
import { chapterIndex } from "../parseXmlJson";
import recursiveProcessPureText from "./recursiveProcessPureText";
import { processRuneModule } from "./processModuleImports.js";
import { getEdition } from "../editions.js";
import {
  requiredNames,
  exampleNames,
  runInEvaluator,
  evaluatorRequires
} from "./processSnippetJs.js";
import { makePlaygroundHash } from "./playgroundHash.js";

// Tag names of the edition's non-Scheme language (JAVASCRIPT* by default).
const lang = getEdition().language;

const snippetStore = {};

export const setupSnippetsJson = node => {
  const snippets = node.getElementsByTagName("SNIPPET");
  for (let i = 0; snippets[i]; i++) {
    const snippet = snippets[i];
    const jsSnippet = snippet.getElementsByTagName(lang.blockTag)[0];
    let jsRunSnippet = snippet.getElementsByTagName(lang.runTag)[0];
    if (!jsRunSnippet) {
      jsRunSnippet = jsSnippet;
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

      snippetStore[nameStr] = {
        codeStr,
        requireNames: requiredNames(snippet),
        codeless: !jsRunSnippet
      };
    }
  }
};

const recursiveGetRequires = (name, seen) => {
  // console.log("in recursiveGetRequires: " + name);
  if (seen.has(name)) return;
  const snippetEntry = snippetStore[name];
  if (!snippetEntry) {
    missingRequireWarning(name);
    return;
  }
  for (const requirement of snippetEntry.requireNames) {
    recursiveGetRequires(requirement, seen);
  }
  seen.add(name);
};

const addToSnippet = (tag, value, snippet) => {
  snippet[tag] = value;
};

export const recursivelyProcessTextSnippetJson = (node, writeTo) => {
  if (!node) return;

  const name = node.nodeName;
  if (name === "#text") {
    if (!node.nodeValue.match(/&[\w.]+;/)) {
      let s = node.nodeValue;
      writeTo.push(s);
    }
  } else if (name === "META") {
    writeTo.push("$");
    let s = node.firstChild.nodeValue;
    s = s.replace(/-/g, "$-$").replace(/ /g, "\\ ");
    writeTo.push(s);
    writeTo.push("$");
  } else if (name === "METAPHRASE") {
    writeTo.push("$\\langle{}$");
    recursivelyProcessTextSnippetJson(node.firstChild, writeTo);
    writeTo.push("$\\rangle$");
  } else if (name === lang.inlineTag) {
    recursivelyProcessTextSnippetJson(node.firstChild, writeTo);
  } else if (name === "#comment" || name === "ALLOW_BREAK") {
    return;
  } else if (name === "SHORT_SPACE" || name === "SHORT_SPACE_AND_ALLOW_BREAK") {
    writeTo.push("\n");
  } else {
    console.log(`processSnippetJson: UNRECOGNISED TAG ${name}\n\n`);
  }

  return recursivelyProcessTextSnippetJson(node.nextSibling, writeTo);
};

export const processSnippetJson = (node, snippet) => {
  if (node.getAttribute("HIDE") == "yes") {
    return;
  }

  addToSnippet("eval", false, snippet);

  const jsPromptSnippet = node.getElementsByTagName(lang.promptTag)[0];

  if (jsPromptSnippet) {
    addToSnippet("body", jsPromptSnippet.firstChild.nodeValue.trim(), snippet);
  }

  const jsSnippet = node.getElementsByTagName(lang.blockTag)[0];
  const jsOutputSnippet = node.getElementsByTagName(lang.outputTag)[0];

  if (jsSnippet) {
    // JavaScript source for running. Overrides JAVASCRIPT if present.
    let jsRunSnippet = node.getElementsByTagName(lang.runTag)[0];
    if (!jsRunSnippet) {
      jsRunSnippet = jsSnippet;
    }

    const codeArr = [];
    recursiveProcessPureText(jsSnippet.firstChild, codeArr);
    let codeStr = codeArr.join("").trim();

    // Remove newline from beginning and end
    codeStr = codeStr.replace(/^[\r\n]+/g, "");
    codeStr = codeStr.replace(/[\r\n\s]+$/g, "");

    const codeArr_run = [];
    if (jsRunSnippet) {
      recursiveProcessPureText(jsRunSnippet.firstChild, codeArr_run);
    }
    const codeStr_run = codeArr_run.join("").trim();

    if (node.getAttribute("EVAL") === "no") {
      addToSnippet("body", codeStr, snippet);
    } else {
      addToSnippet("eval", true, snippet);
      const snippetName = node.getElementsByTagName("NAME")[0];
      const nameStr = snippetName
        ? snippetName.firstChild.nodeValue
        : undefined;
      const reqSet = new Set();
      if (nameStr) {
        recursiveGetRequires(nameStr, reqSet);
      }
      for (const requirement of requiredNames(node)) {
        // TODO(#1523): outside Scheme, a snippet without a name gets only its
        // direct requirements, so some of those programs lack definitions.
        if (lang.key === "scm") {
          recursiveGetRequires(requirement, reqSet);
        } else if (!nameStr) {
          if (snippetStore[requirement]) {
            reqSet.add(requirement);
          } else {
            missingRequireWarning(requirement);
          }
        }
      }
      const examples = exampleNames(node);
      for (const example of nameStr || lang.key === "scm" ? examples : []) {
        // An example without code calls nothing, so it needs no definitions.
        if (snippetStore[example] && !snippetStore[example].codeless) {
          for (const requirement of snippetStore[example].requireNames) {
            recursiveGetRequires(requirement, reqSet);
          }
        }
      }

      const provided = evaluatorRequires(node, recursiveGetRequires);
      let reqStr = "";
      for (const reqName of reqSet) {
        if (provided.has(reqName)) continue;
        const snippetEntry = snippetStore[reqName];
        if (snippetEntry?.codeStr && reqName !== nameStr) {
          reqStr += "\n\n" + snippetEntry.codeStr;
        }
      }

      let exampleStr = "";
      for (const example of examples) {
        if (!snippetStore[example]) {
          missingExampleWarning(example);
        } else if (snippetStore[example].codeStr) {
          exampleStr += "\n\n" + snippetStore[example].codeStr;
        }
      }

      const current_chap = chapterIndex.substring(0, 1);
      const explicit_chap = node.getAttribute("CHAP");
      const implicit_chap = explicit_chap ? explicit_chap : current_chap;
      // Neither Source (JavaScript) nor Python has a chapter 5 sublanguage
      // (register machines uses the "full" chapter 4 language in both), so
      // it's capped at 4.
      const chap = implicit_chap === "5" ? "4" : implicit_chap;
      let ext = node.getAttribute("EXT");
      let importStatement = "";

      // The rune import is JavaScript syntax.
      if (ext === "RUNES" && lang.key !== "scm") {
        importStatement =
          "\n\n" + processRuneModule(reqStr + " " + codeStr_run + exampleStr);
      }

      const unwrapped = reqStr + "\n\n" + codeStr_run + exampleStr;
      const program = runInEvaluator(
        node,
        unwrapped,
        snippetStore,
        recursiveGetRequires
      );
      const compressed = lzString.compressToEncodedURIComponent(
        lang.commentPrefix +
          " " +
          lang.displayName +
          " " +
          chapterIndex +
          importStatement +
          program
      );

      // The frontend's embedded evaluator reads this hash to pick which
      // language and chapter to open the snippet in (see Playground.tsx's
      // handleHash), by the names of the language directory.
      const makeHash = program => makePlaygroundHash(lang.key, chap, program);

      if (program !== unwrapped) {
        // The evaluator and the opening of its call precede the code too.
        const before = program.slice(0, program.lastIndexOf(codeStr_run));
        addToSnippet("prependLength", before.split("\n").length - 2, snippet);
      } else if (reqStr) {
        let prependLength = reqStr.split("\n").length;
        if (importStatement) {
          prependLength += 2;
        }
        addToSnippet("prependLength", prependLength, snippet);
      } else {
        addToSnippet("prependLength", 0, snippet);
      }

      addToSnippet("program", makeHash(compressed), snippet);

      const chunks = (codeStr + "\n").match(
        /^((?:.*?[\r\n]+){1,6})((?:.|\n|\r)*)$/
      );

      let body = "";
      body += chunks[1];

      if (chunks[2]) {
        body += chunks[2];
      }

      addToSnippet("body", body.trim() + " ", snippet);
    }
  }

  if (jsOutputSnippet) {
    addToSnippet(
      "output",
      jsOutputSnippet.firstChild.nodeValue.trim(),
      snippet
    );
  }
};

export default processSnippetJson;
