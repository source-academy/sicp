import { repeatedRefNameWarning, missingReferenceWarning } from "./warnings.js";
import { tableOfContent } from "../index.js";
import { tagsToRemove } from "../parseXmlJson";
import { ancestorHasTag } from "../utilityFunctions";
import { getEdition, getCompanionLanguage } from "../editions.js";

const urlPrefix = getEdition().outputBaseName;
const companionTag = getCompanionLanguage().blockTag;

export const referenceStore = {};

let chapter_number = 0;
let subsubsection_count;
let fig_count;
let continued;
let continuation;
let foot_count;
let ex_count;
let unlabeledEx = 0;

const ifIgnore = node => {
  let ifIgnore = false;
  tagsToRemove.forEach(tag => {
    if (ancestorHasTag(node, tag)) {
      ifIgnore = true;
    }
  });
  return ifIgnore;
};

export const setupReferencesJson = (node, filename) => {
  const chapterIndex = tableOfContent[filename].index;

  subsubsection_count = 0;
  foot_count = 0;
  if (chapter_number != chapterIndex.substring(0, 1)) {
    chapter_number = chapterIndex.substring(0, 1);
    fig_count = 0;
    continued = false;
    continuation = 0;
    ex_count = 0;
  }

  //Enumerate all footnotes in the subsection
  let footnotes = node.getElementsByTagName("FOOTNOTE");
  footnotes = Array.from(footnotes).filter(
    footnote => !ancestorHasTag(footnote, companionTag)
  );
  for (let i = 0; footnotes[i]; ++i) {
    const footnote = footnotes[i];
    footnote.footnote_count = i + 1;
  }

  const labels = node.getElementsByTagName("LABEL");

  for (let i = 0; labels[i]; i++) {
    const label = labels[i];
    const referenceName = label.getAttribute("NAME");
    const ref_type = referenceName.split(":")[0];

    // Skip the other language's labels and PDF-only duplicates (figures repeated in a
    // PDF_ONLY block for pagination) before the duplicate check: the PDF
    // copy may appear after the web copy has already been registered, so
    // checking after the duplicate test would still warn.
    if (
      ancestorHasTag(label, companionTag) ||
      ancestorHasTag(label, "PDF_ONLY")
    ) {
      continue;
    }

    if (referenceStore[referenceName]) {
      console.log(chapterIndex);
      repeatedRefNameWarning(referenceName);
      continue;
    }

    let href;
    let displayName;
    let anchor;
    if (ref_type == "chap") {
      displayName = chapterIndex;
      href = `/${urlPrefix}/${chapterIndex}`;
    } else if (ref_type == "sec") {
      if (ancestorHasTag(label, "SUBSUBSECTION")) {
        subsubsection_count++;
        displayName = `${chapterIndex}.${subsubsection_count}`;
        href = `/${urlPrefix}/${chapterIndex}#subsubsection_${subsubsection_count}`;
      } else {
        displayName = chapterIndex;
        href = `/${urlPrefix}/${chapterIndex}`;
      }
    } else if (ref_type == "fig") {
      // As in the PDF, the figure after a CONTINUED one keeps its number; only
      // its anchor differs.
      if (continued) {
        continuation++;
      } else {
        continuation = 0;
        fig_count++;
      }
      continued = label.parentNode.getAttribute("CONTINUED") === "yes";
      displayName = `${chapter_number}.${fig_count}`;
      anchor = continuation ? `${displayName}-${continuation}` : displayName;
      href = `/${urlPrefix}/${chapterIndex}#fig-${anchor}`;
    } else if (ref_type == "foot") {
      // Retrieve count from the parent node, setup before this loop
      foot_count = label.parentNode.footnote_count;
      displayName = foot_count;
      href = `/${urlPrefix}/${chapterIndex}#footnote-${foot_count}`;
    } else {
      continue;
    }

    //console.log(referenceName + " added");
    referenceStore[referenceName] = { href, displayName, chapterIndex, anchor };
  }

  // set up exercise references separately
  // account for unlabeled exercises
  const exercises = node.getElementsByTagName("EXERCISE");
  for (let i = 0; exercises[i]; i++) {
    const exercise = exercises[i];

    if (ifIgnore(exercise)) {
      continue;
    }

    const label = exercise.getElementsByTagName("LABEL")[0];
    let referenceName;
    let ref_type;
    if (!label) {
      //unlabelled exercise
      unlabeledEx++;
      referenceName = "ex:unlabeled" + unlabeledEx;
      ref_type = referenceName.split(":")[0];
    } else {
      referenceName = label.getAttribute("NAME");
      ref_type = referenceName.split(":")[0];
    }

    if (ref_type != "ex") {
      continue;
    }

    if (referenceStore[referenceName]) {
      console.log(chapterIndex);
      repeatedRefNameWarning(referenceName);
      continue;
    }

    ex_count++;
    const displayName = `${chapter_number}.${ex_count}`;
    const href = `/${urlPrefix}/${chapterIndex}#ex-${displayName}`;
    referenceStore[referenceName] = { href, displayName, chapterIndex };

    // An exercise may carry more than one label (e.g. a semantic label
    // and an ex:N_M number label). Register every "ex" label as an alias
    // pointing to the same exercise so all of them can be referenced.
    const aliasLabels = exercise.getElementsByTagName("LABEL");
    for (let j = 0; aliasLabels[j]; j++) {
      const aliasName = aliasLabels[j].getAttribute("NAME");
      if (aliasName.split(":")[0] === "ex" && !referenceStore[aliasName]) {
        referenceStore[aliasName] = { href, displayName, chapterIndex };
      }
    }
  }
};

export const processReferenceJson = (node, obj) => {
  const referenceName = node.getAttribute("NAME");
  if (!referenceStore[referenceName]) {
    missingReferenceWarning(referenceName);
    return;
  }

  const href = referenceStore[referenceName].href;
  const displayName = referenceStore[referenceName].displayName;

  obj["tag"] = "REF";
  obj["body"] = displayName;
  obj["href"] = href;
};

export default processReferenceJson;
