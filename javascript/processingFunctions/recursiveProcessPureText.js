import replaceTagWithSymbol from "./replaceTagWithSymbol";
import { getEdition } from "../editions.js";

// The code blocks of the named snippets, for CHUNK to refer to
const chunks = new Map();

export const registerChunks = node => {
  const blockTag = getEdition().language.blockTag;
  for (const snippet of Array.from(node.getElementsByTagName("SNIPPET"))) {
    const name = snippet.getElementsByTagName("NAME")[0];
    const block = snippet.getElementsByTagName(blockTag)[0];
    if (name && block) chunks.set(name.firstChild.nodeValue, block);
  }
};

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

const chunkCode = name => {
  const block = chunks.get(name);
  if (!block) throw new Error(`CHUNK refers to no snippet: ${name}`);
  return block;
};

const textOf = (node, options) => {
  const codeArr = [];
  recursiveProcessPureText(node.firstChild, codeArr, options);
  return codeArr.join("").trim();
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
