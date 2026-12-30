import { recursiveProcessTextLatex, processTextLatex } from "../parseXmlLatex";
import { processAttributionPdf } from "./processAttributionPdf";

export const processEpigraphPdf = (node, writeTo) => {
  writeTo.push("\\epigraph{");
  let child = node.firstChild;
  let attribution = null;
  for (child; child; child = child.nextSibling) {
    if (child.nodeName == "ATTRIBUTION") {
      attribution = child;
      break;
    } else {
      processTextLatex(child, writeTo);
    }
  }

  if (attribution) {
    writeTo.push("~}{");

    processAttributionPdf(attribution, writeTo);
  }
  writeTo.push("}\n");
};

export default processEpigraphPdf;
