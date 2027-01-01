import { sourceAcademyURL } from "../constants";
import { ancestorHasTag, getChildrenByTagName } from "../utilityFunctions";
import lzString from "lz-string";
import {
  checkLongLineWarning,
  missingRequireWarning,
  missingExampleWarning
} from "./warnings.js";
import { recursiveProcessTextLatex, processTextLatex } from "../parseXmlLatex";
import recursiveProcessPureText from "./recursiveProcessPureText";
import { getEdition } from "../editions.js";
import { makePlaygroundHash } from "./playgroundHash.js";
import mitOnly from "../mitOnly.cjs";

// Tag names of the edition's non-Scheme language (JAVASCRIPT* by default).
const lang = getEdition().language;

const snippetStore = {};

export const setupSnippetsPdf = node => {
  const snippets = node.getElementsByTagName("SNIPPET");
  for (let i = 0; snippets[i]; i++) {
    const snippet = snippets[i];
    const jsSnippet = snippet.getElementsByTagName(lang.blockTag)[0];
    let jsRunSnippet = snippet.getElementsByTagName(lang.runTag)[0];
    if (!jsRunSnippet) {
      jsRunSnippet = jsSnippet;
    }
    const snippetName = snippet.getElementsByTagName("NAME")[0];
    if (snippetName && jsSnippet) {
      const nameStr = snippetName.firstChild.nodeValue;
      if (snippetStore[nameStr]) {
        throw new Error(`Repeated SNIPPET name: ${nameStr}`);
      }
      const codeArr = [];
      recursiveProcessPureText(jsRunSnippet.firstChild, codeArr, {
        type: "pdf"
      });
      const codeStr = codeArr.join("").trim();

      const requirements = snippet.getElementsByTagName("REQUIRES");
      const requireNames = [];
      for (let i = 0; requirements[i]; i++) {
        requireNames.push(requirements[i].firstChild.nodeValue);
      }

      snippetStore[nameStr] = { codeStr, requireNames };
    }
  }
};

let once = false;

// Snippets may require each other, so the names on the way down are skipped.
const recursiveGetRequires = (name, seen, visiting = new Set()) => {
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

// Check if the next sibling node is an element node
function nextNodeIsVisibleSnippet(n) {
  var cursor = n.nextSibling;

  // Skip over all intermediate next nodes
  if (cursor === undefined || cursor === null) return false;
  while (cursor.nodeType == 3 && cursor.textContent.trim() === "") {
    cursor = cursor.nextSibling;
    if (cursor === undefined || cursor === null) return false;
  }

  if (cursor.nodeName === "SNIPPET" && cursor.getAttribute("HIDE") === "yes") {
    return nextNodeIsVisibleSnippet(cursor);
  } else {
    return cursor.nodeName === "SNIPPET";
  }
}

// Allows a page break before a Python `def`, which has no closing brace to match.
// A header, decorator or comment stays with the line that follows it.
const PYTHON_DEF_BREAK =
  /(?<=(?:^|\n)[ \t]*[^ \t\n#@][^\n]*(?<!:))\n(?=[ \t]*def )/g;

export const processSnippetPdf = (node, writeTo) => {
  const LatexString = node.getAttribute("LATEX") === "yes" ? "Latex" : "";
  const isSmall = node.getAttribute("SMALL") === "yes";
  const skipPostPadding = node.getAttribute("POSTPADDING") === "no"; //  ||
  //       (node.nextSibling === null);

  // if (skipPostPadding) console.log("XXXX: " + node);

  if (node.getAttribute("HIDE") == "yes") {
    return;
  }

  const indexTags = getChildrenByTagName(node, "INDEX");
  const processedIndexTags = [];
  for (let i = 0; indexTags[i]; i++) {
    processTextLatex(indexTags[i], processedIndexTags);
  }

  const indexTerms =
    processedIndexTags.length > 0
      ? [
          processedIndexTags
            .map(s => s.trim())
            .join("")
            .replace(/%/g, "")
            .trim()
        ]
      : [];

  const followedByOtherSnippet = nextNodeIsVisibleSnippet(node);
  let outputAdjacent = false;

  const inFootnote = ancestorHasTag(node, "FOOTNOTE");
  const inList = ancestorHasTag(node, "OL");
  const inFigure = ancestorHasTag(node, "FIGURE");
  const preSpace = inFigure ? "" : inFootnote ? "\\PreBoxCmdFn" : "\\PreBoxCmd";
  const postSpace = inFigure
    ? ""
    : inFootnote
      ? "\\PostBoxCmdFn%\n"
      : "\\PostBoxCmd%\n";
  const midSpace = inFigure ? "\\smallskip" : "";

  const jsPromptSnippet = node.getElementsByTagName(lang.promptTag)[0];
  const jsSnippet = node.getElementsByTagName(lang.blockTag)[0];
  const jsOutputSnippet = node.getElementsByTagName(lang.outputTag)[0];
  const allowBreakAfter =
    jsSnippet && jsSnippet.getAttribute("BREAK_AFTER") === "yes"
      ? "\\pagebreak"
      : "";

  if (jsPromptSnippet) {
    writeTo.push(preSpace);
    writeTo.push("\n\\begin{lrbox}{\\UnbreakableBox}");

    if (ancestorHasTag(node, "FOOTNOTE")) {
      writeTo.push(
        "\n\\begin{" + lang.languageName + "Prompt" + LatexString + "Footnote}"
      );
    } else if (ancestorHasTag(node, "EXERCISE")) {
      writeTo.push(
        "\n\\begin{" + lang.languageName + "Prompt" + LatexString + "Small}"
      );
    } else {
      writeTo.push(
        "\n\\begin{" + lang.languageName + "Prompt" + LatexString + "}"
      );
    }

    const promptArr = [];
    recursiveProcessTextLatex(jsPromptSnippet.firstChild, promptArr);
    const promptStr = promptArr.join("").trimRight();

    writeTo.push(promptStr);

    if (ancestorHasTag(node, "FOOTNOTE")) {
      writeTo.push(
        "\n\\end{" + lang.languageName + "Prompt" + LatexString + "Footnote}"
      );
    } else if (ancestorHasTag(node, "EXERCISE")) {
      writeTo.push(
        "\n\\end{" + lang.languageName + "Prompt" + LatexString + "Small}"
      );
    } else {
      writeTo.push(
        "\n\\end{" + lang.languageName + "Prompt" + LatexString + "}"
      );
    }

    writeTo.push("\n");
    writeTo.push("\\end{lrbox}");
    writeTo.push("\\Usebox{\\UnbreakableBox}");

    if (jsSnippet || jsOutputSnippet) {
      if (inList) {
        /// writeTo.push("****\\\\");
        writeTo.push("\\\\"); // FIXME(#1435): when we remove the use of \par from PromptInputSpace this edge case goes away
      } else {
        writeTo.push("\\PromptInputSpace");
      }
      outputAdjacent = true;
    } else {
      writeTo.push("\\PostBoxCmd\n");
    }
  }

  if (jsSnippet) {
    // JavaScript source for running. Overrides JAVASCRIPT if present.
    let jsRunSnippet = node.getElementsByTagName(lang.runTag)[0];
    if (!jsRunSnippet) {
      jsRunSnippet = jsSnippet;
    }

    const codeArr = [];
    recursiveProcessTextLatex(jsSnippet.firstChild, codeArr);
    const codeStr = codeArr
      .join("")
      // .replace(/@xxx\n/g, "")
      // .replace(/@yyy\n/g, "")
      .trim();

    const codeArr_run = [];
    recursiveProcessPureText(jsRunSnippet.firstChild, codeArr_run, {
      type: "pdf"
    });
    const codeStr_run = codeArr_run.join("").trim();

    // Do warning for very long lines if no latex
    if (node.getAttribute("LATEX") !== "yes") {
      checkLongLineWarning(codeStr);
    }

    if (
      node.getAttribute("EVAL") === "no" ||
      jsSnippet.getAttribute("EVAL") === "no" ||
      node.getAttribute("LATEX") === "yes"
    ) {
      let codeEnv = isSmall
        ? lang.languageName + "Smaller" //"JavaScript" + LatexString + "SmallTwo"
        : ancestorHasTag(node, "FOOTNOTE")
          ? lang.languageName + LatexString + "Footnote"
          : ancestorHasTag(node, "EXERCISE")
            ? lang.languageName + LatexString + "Small"
            : lang.languageName + LatexString;

      const separator =
        "\\end{" +
        codeEnv +
        "}\n" +
        "\\end{lrbox}" +
        "\\Usebox{\\UnbreakableBox}\\\\" +
        allowBreakAfter +
        midSpace +
        "\\begin{lrbox}{\\UnbreakableBox}" +
        "\\begin{" +
        codeEnv +
        "}\n";

      const separator2 =
        "\\end{" +
        codeEnv +
        "}\n" +
        "\\end{lrbox}" +
        // \pagebreak allows a break after the line it is on, so for Python it
        // goes before the box, to take effect right after it
        (lang.key === "py"
          ? "\\pagebreak[0]\\Usebox{\\UnbreakableBox}\\\\"
          : "\\Usebox{\\UnbreakableBox}\\\\\\pagebreak[0]") +
        "\\begin{lrbox}{\\UnbreakableBox}" +
        "\\begin{" +
        codeEnv +
        "}\n";

      if (outputAdjacent !== true) {
        writeTo.push(preSpace);
      }
      writeTo.push("\n\\begin{lrbox}{\\UnbreakableBox}");
      writeTo.push("\\begin{" + codeEnv + "}");
      writeTo.push("\n");
      writeTo.push(
        codeArr
          .join("")
          .replace(/\n}\nfunction/g, "\n}\n" + separator + "function")
          .replace(PYTHON_DEF_BREAK, "\n" + separator2)
          .replace(/\n@xxx\s*\n/g, separator)
          .replace(/\n@yyy\n/g, separator2) // smallskip should allow page breaks
          .trim()
      );
      writeTo.push("\n");
      writeTo.push("\\end{" + codeEnv + "}\n");
      writeTo.push("\\end{lrbox}");

      if (jsOutputSnippet) {
        if (indexTerms.length > 0) writeTo.push(indexTerms.pop());
        writeTo.push("\\Usebox{\\UnbreakableBox}" + allowBreakAfter);
        outputAdjacent = true;
      } else {
        if (indexTerms.length > 0) writeTo.push(indexTerms.pop());
        writeTo.push("\\Usebox{\\UnbreakableBox}" + allowBreakAfter);
        if (!followedByOtherSnippet && !skipPostPadding) {
          writeTo.push(postSpace);
        } else {
          // Adjacent snippets
        }
      }
    } else {
      let reqStr = "";
      let reqArr = [];
      const snippetName = node.getElementsByTagName("NAME")[0];
      let nameStr;
      if (snippetName) {
        nameStr = snippetName.firstChild.nodeValue;
        const reqSet = new Set();
        recursiveGetRequires(nameStr, reqSet);
        const examples = node.getElementsByTagName("EXAMPLE");
        for (let i = 0; examples[i]; i++) {
          const exampleString = examples[i].firstChild.nodeValue;
          const exampleNode = snippetStore[exampleString];
          if (exampleNode) {
            const exampleRequires = exampleNode.requireNames;
            for (let j = 0; exampleRequires[j]; j++) {
              recursiveGetRequires(exampleRequires[j], reqSet);
            }
          }
        }
        for (const reqName of reqSet) {
          const snippetEntry = snippetStore[reqName];
          if (snippetEntry && reqName !== nameStr) {
            reqArr.push(snippetEntry.codeStr);
            reqArr.push("\n");
          }
        }
        reqStr = reqArr.join("");
      } else {
        const requirements = node.getElementsByTagName("REQUIRES");
        for (let i = 0; requirements[i]; i++) {
          const required = requirements[i].firstChild.nodeValue;
          if (snippetStore[required]) {
            reqArr.push(snippetStore[required].codeStr);
            reqArr.push("\n");
          } else {
            missingRequireWarning(required);
          }
        }
        reqStr = reqArr.join("");
      }

      const examples = node.getElementsByTagName("EXAMPLE");
      const exampleArr = [];
      for (let i = 0; examples[i]; i++) {
        const example = examples[i].firstChild.nodeValue;
        if (snippetStore[example]) {
          exampleArr.push("\n\n");
          exampleArr.push(snippetStore[example].codeStr);
          reqStr = reqArr.join("");
        } else {
          missingExampleWarning(example);
        }
      }
      const exampleStr = exampleArr.join("");

      // A program that brings MIT's parallel-execute opens in the language that
      // has its own.
      const concurrent = lang.key === "scm" && mitOnly.MIT_ONLY.test(reqStr);
      // make url for source academy link
      const compressed = lzString.compressToEncodedURIComponent(
        (concurrent ? reqStr.replace(mitOnly.MIT_ONLY, "") : reqStr) +
          codeStr_run +
          exampleStr
      );
      // in this version we dont have access to the current chapter
      const chap = concurrent ? "3Concurrent" : 4; // hard-wire chapter to 4
      const hash = makePlaygroundHash(lang.key, chap, compressed);
      const url = sourceAcademyURL + "/playground\\#" + hash;

      const chunks = (codeStr + "\n").match(
        /^((?:.*?[\r\n]+){1,36})((?:.|\n|\r)*)$/
      );

      const lines = codeStr.split("\n");

      // lines[0] =
      //   "/*!\\ifthenelse{\\boolean{show-links}}{\\makebox[0pt][l]{\\makebox[1.03\\textwidth][r]{\\href{" +
      //   url +
      //   "}{\\ensuremath{\\blacktriangleright}}}}{}}!*/" +
      //   lines[0];

      // writeTo.push("\n\\marginnote{\\href{" + url + "}{\\ensuremath{\\blacktriangleright}}}[2ex]" + "\\begin{JavaScriptClickable}\n");

      let codeEnv = ancestorHasTag(node, "FOOTNOTE")
        ? lang.languageName + "ClickableFootnote"
        : ancestorHasTag(node, "EXERCISE") || isSmall
          ? lang.languageName + "ClickableSmall"
          : lang.languageName + "Clickable";

      const separator =
        "\\end{" +
        codeEnv +
        "}\n" +
        "\\end{lrbox}" +
        "\\Usebox{\\UnbreakableBox}\\\\" +
        "\\begin{lrbox}{\\UnbreakableBox}" +
        "\\begin{" +
        codeEnv +
        "}\n";

      const separator2 =
        "\\end{" +
        codeEnv +
        "}\n" +
        "\\end{lrbox}" +
        "\\pagebreak[0]\\Usebox{\\UnbreakableBox}\\\\" +
        "\\begin{lrbox}{\\UnbreakableBox}" +
        "\\begin{" +
        codeEnv +
        "}\n";

      if (outputAdjacent !== true) {
        writeTo.push(preSpace);
      }
      writeTo.push("\n\\begin{lrbox}{\\UnbreakableBox}");
      writeTo.push("\\begin{" + codeEnv + "}");
      writeTo.push("\n");
      writeTo.push(
        lines
          .join("\n")
          .replace(/\n}\nfunction/g, "\n}\n" + separator + "function")
          .replace(PYTHON_DEF_BREAK, "\n" + separator2)
          .replace(/\n@yyy\n/g, separator2)
          .replace(/\n@xxx\s*\n/g, separator)
          .trim()
      );
      writeTo.push("\n");
      writeTo.push("\\end{" + codeEnv + "}\n");
      writeTo.push("\\end{lrbox}");

      if (indexTerms.length > 0) writeTo.push(indexTerms.pop());
      writeTo.push("\\Usebox{\\UnbreakableBox}");
      if (jsOutputSnippet) {
        outputAdjacent = true;
      } else {
        if (!followedByOtherSnippet && !skipPostPadding) {
          writeTo.push(postSpace);
        }
      }
    }
  }

  // const jsOutputSnippet = node.getElementsByTagName("JAVASCRIPT_OUTPUT")[0];

  if (jsOutputSnippet) {
    if (jsPromptSnippet) {
      writeTo.push("\\InputOutputSpace");
    } else if (jsSnippet) {
      writeTo.push("\\InputOutputNoSpace");
    }

    writeTo.push("\n\\begin{lrbox}{\\UnbreakableBox}");

    if (ancestorHasTag(node, "FOOTNOTE")) {
      writeTo.push(
        "\n\\begin{" + lang.languageName + "Output" + LatexString + "Footnote}"
      );
    } else if (ancestorHasTag(node, "EXERCISE") || isSmall) {
      writeTo.push(
        "\n\\begin{" + lang.languageName + "Output" + LatexString + "Small}"
      );
    } else {
      writeTo.push(
        "\n\\begin{" + lang.languageName + "Output" + LatexString + "}"
      );
    }

    const outputArr = [];
    recursiveProcessTextLatex(jsOutputSnippet.firstChild, outputArr);
    const outputStr = outputArr.join("").trimRight();

    writeTo.push(outputStr);

    if (ancestorHasTag(node, "FOOTNOTE")) {
      writeTo.push(
        "\n\\end{" + lang.languageName + "Output" + LatexString + "Footnote}"
      );
    } else if (ancestorHasTag(node, "EXERCISE") || isSmall) {
      writeTo.push(
        "\n\\end{" + lang.languageName + "Output" + LatexString + "Small}"
      );
    } else {
      writeTo.push(
        "\n\\end{" + lang.languageName + "Output" + LatexString + "}"
      );
    }

    writeTo.push("\\end{lrbox}");
    if (outputAdjacent !== true) {
      writeTo.push(preSpace);
    } else {
    }
    // Ship out any remaining index terms at this point
    if (indexTerms.length > 0) {
      writeTo.push("\\nopagebreak");
      writeTo.push(indexTerms.pop());
      writeTo.push("\\nopagebreak%\n");
    }
    writeTo.push("\\Usebox{\\UnbreakableBox}");
    if (!followedByOtherSnippet && !skipPostPadding) {
      writeTo.push(postSpace);
    }
  }
};

export default processSnippetPdf;
