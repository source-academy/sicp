import { recursiveProcessTextJson, processTextJson } from "../parseXmlJson";
import fs from "node:fs";
import path from "node:path";
import { referenceStore } from "./processReferenceJson";
import { getEdition } from "../editions.js";

// The drawings of img_scheme share one scale, so the width of a figure that sets no web_scale
// follows from the width of its drawing: this fraction of the column for each unit of it.
const SCALE_PER_DRAWING_UNIT = 0.0013;

const schemeDrawing = node => {
  const src = node.getAttribute("scm_src");
  if (!src || getEdition().language.key !== "scm") return undefined;
  if (node.getAttribute("web_scale")) {
    return {
      src,
      scale: `${parseFloat(node.getAttribute("web_scale")) * 100}%`
    };
  }
  const file = path.join(import.meta.dirname, "../../static", src);
  const viewBox = fs
    .readFileSync(file, "utf8")
    .match(/<svg\b[^>]*?\bviewBox="([^"]+)"/);
  if (!viewBox) throw new Error(`No viewBox in ${src}`);
  const width = Number(viewBox[1].split(/[\s,]+/)[2]);
  const percent = Math.min(100, width * SCALE_PER_DRAWING_UNIT * 100);
  return { src, scale: `${percent.toFixed(1)}%` };
};

export const processFigureJson = (node, obj) => {
  // FIGURE can have FIGURE inside; src of image can be
  // in either the outer or the inner FIGURE
  // (inner FIGURE should be called IMAGE, but isn't)

  // get src of image; if src is null, there is no image
  let src = node.getAttribute("src");
  if (!src && node.getElementsByTagName("FIGURE")[0]) {
    src = node.getElementsByTagName("FIGURE")[0].getAttribute("src");
  }
  // get scale_factor, default: 70%
  let scale_fraction = 0.7;

  if (node.getAttribute("web_scale")) {
    scale_fraction = node.getAttribute("web_scale");
  } else if (
    node.getElementsByTagName("FIGURE") &&
    node.getElementsByTagName("FIGURE")[0] &&
    node.getElementsByTagName("FIGURE")[0].getAttribute("web_scale")
  ) {
    scale_fraction = node
      .getElementsByTagName("FIGURE")[0]
      .getAttribute("web_scale");
  }

  // every outer FIGURE must have a LABEL
  const label = node.getElementsByTagName("LABEL")[0];

  // get href and displayed name from "referenceStore"
  const referenceName = label.getAttribute("NAME");
  const href = referenceStore[referenceName]
    ? referenceStore[referenceName].href
    : "";
  const displayName = referenceStore[referenceName]
    ? referenceStore[referenceName].displayName
    : "";
  const anchor = referenceStore[referenceName]?.anchor ?? displayName;

  if (src) {
    const scale_fraction_number = parseFloat(scale_fraction);
    const scale_percentage = scale_fraction_number * 100;

    if (scale_fraction !== 1) {
      obj["scale"] = `${scale_percentage}%`;
    }
    obj["src"] = `${src}`;
    obj["id"] = `#fig-${anchor}`;
  }

  const drawing = schemeDrawing(node);
  if (drawing) {
    Object.assign(obj, drawing, { id: `#fig-${anchor}` });
  }

  const snippet = node.getElementsByTagName("SNIPPET")[0];
  if (snippet) {
    const snippetObj = {};
    obj["snippet"] = snippetObj;
    processTextJson(snippet, snippetObj);
  }

  const table = node.getElementsByTagName("TABLE")[0];
  if (table) {
    const tableObj = {};
    obj["table"] = tableObj;
    processTextJson(table, tableObj);
  }

  const caption = node.getElementsByTagName("CAPTION")[0];
  if (caption) {
    const captionBody = {};
    recursiveProcessTextJson(caption.firstChild, captionBody);

    obj["captionHref"] = href;
    obj["captionName"] = "Figure " + displayName + " ";
    obj["captionBody"] = captionBody["child"];
  }
};

export default processFigureJson;
