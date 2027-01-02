import fs from "node:fs";
import path from "node:path";
import { DOMParser } from "xmldom";
import replaceTagWithSymbol from "./replaceTagWithSymbol";
import { getEdition } from "../editions.js";

const recursiveProcessPureTextDefault = { removeNewline: false, type: false };

const recursiveProcessPureText = (
  node,
  writeTo,
  options = recursiveProcessPureTextDefault
) => {
  if (!node) return;

  // A PART is printed as it stands, unless a CHUNK replaces it
  if (node.nodeName === "PART") {
    const replacement = options.parts?.get(node.getAttribute("NAME"));
    if (replacement === undefined) {
      recursiveProcessPureText(node.firstChild, writeTo, options);
    } else {
      const column = writeTo.join("").split("\n").pop().length;
      writeTo.push(replacement.replace(/\n/g, "\n" + " ".repeat(column)));
    }
  } else if (node.nodeName === "CHUNK") {
    writeTo.push(expandChunk(node, options));
  } else if (
    !replaceTagWithSymbol(node, writeTo, options.type) &&
    node.nodeName === "#text"
  ) {
    let value = node.nodeValue;
    if (options.removeNewline == "beginning&end") {
      value = value.replace(/^[\r\n]+/g, "");
      value = value.replace(/[\r\n\s]+$/g, "");
    }
    if (options.removeNewline == "all") {
      value = value.replace(/[\r\n]+/g, " ");
    }
    if (options.escapeCurlyBracket) {
      value = value.replace(/\{/g, "\\{");
      value = value.replace(/\}/g, "\\}");
    }
    /// \OptionalPar[n]{...} ===> \textit{...}_{n}
    value = value.replace(
      /\\OptionalPar\[(.)\]{(.*?)}/g,
      "\\ensuremath{\\text{\\textrm{\\sl $2}}_{$1}}"
    );
    /// \OptionalPar{...} ===> \textit{...}
    value = value.replace(
      /\\OptionalPar{(.*?)}/g,
      "\\ensuremath{\\text{\\textrm{\\sl $1}}}"
    );
    writeTo.push(value);
  }
  return recursiveProcessPureText(node.nextSibling, writeTo, options);
};

const chunks = new Map();

// Read from the sources, because the files of the book are processed in no
// fixed order: the snippet may not have been seen yet.
const chunkCode = name => {
  if (!chunks.has(name)) chunks.set(name, findCodeBlock(name));
  return chunks.get(name);
};

const findCodeBlock = name => {
  const { inputDirName, language } = getEdition();
  const root = path.join(import.meta.dirname, "../..", inputDirName);
  for (const file of fs.readdirSync(root, { recursive: true }).sort()) {
    if (!file.endsWith(".xml")) continue;
    const source = fs.readFileSync(path.join(root, file), "utf-8");
    if (!source.includes(`<NAME>${name}</NAME>`)) continue;
    const doc = new DOMParser().parseFromString(source);
    for (const snippet of Array.from(doc.getElementsByTagName("SNIPPET"))) {
      const snippetName = snippet.getElementsByTagName("NAME")[0];
      const block = snippet.getElementsByTagName(language.blockTag)[0];
      if (snippetName?.firstChild.nodeValue === name && block) return block;
    }
  }
  throw new Error(`CHUNK refers to no snippet: ${name}`);
};

const textOf = (node, options) => {
  const codeArr = [];
  recursiveProcessPureText(node.firstChild, codeArr, options);
  const code = codeArr.join("");
  if (getEdition().language.key !== "py") return code.trim();
  // A fragment can start indented, and in Python the indentation must follow
  const fragment = code.replace(/^\s*\n/, "");
  const indent = fragment.match(/^ */)[0].length;
  return fragment.replace(new RegExp(`^ {0,${indent}}`, "gm"), "").trim();
};

// <CHUNK REF="a"/> stands for the code of snippet a. Each WITH inside it
// replaces a PART of that code, by its own text or by the code of snippet REF.
const expandChunk = (node, options) => {
  const block = chunkCode(node.getAttribute("REF"));
  const partNames = Array.from(block.getElementsByTagName("PART"), part =>
    part.getAttribute("NAME")
  );
  const parts = new Map();
  for (const replacement of Array.from(node.getElementsByTagName("WITH"))) {
    const name = replacement.getAttribute("PART");
    if (!partNames.includes(name)) {
      throw new Error(`CHUNK replaces no PART: ${name}`);
    }
    const ref = replacement.getAttribute("REF");
    const source = ref ? chunkCode(ref) : replacement;
    parts.set(name, textOf(source, { ...options, parts: undefined }));
  }
  return textOf(block, { ...options, parts });
};

export default recursiveProcessPureText;
