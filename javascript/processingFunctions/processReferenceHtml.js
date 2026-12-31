import { repeatedRefNameWarning, missingReferenceWarning } from "./warnings.js";
import { allFilepath, tableOfContent } from "../index.js";
import { tagsToRemove } from "../parseXmlHtml";
import { ancestorHasTag } from "../utilityFunctions";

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

export const setupReferences = (node, filename) => {
  const chapArrIndex = allFilepath.indexOf(filename);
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
  const footnotes = node.getElementsByTagName("FOOTNOTE");
  for (let i = 0; footnotes[i]; ++i) {
    const footnote = footnotes[i];
    footnote.footnote_count = i + 1;
  }

  //console.log("setting up " + chapterIndex);
  const labels = node.getElementsByTagName("LABEL");

  for (let i = 0; labels[i]; i++) {
    const label = labels[i];
    const referenceName = label.getAttribute("NAME");
    const ref_type = referenceName.split(":")[0];
    //const ref_name = referenceName.split(":")[1];

    if (ancestorHasTag(label, "PDF_ONLY")) {
      // PDF-only duplicates (figures repeated in a PDF_ONLY block for
      // pagination) are not part of the web edition.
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
      href = `${chapterIndex}.html`;
    } else if (ref_type == "sec") {
      if (ancestorHasTag(label, "SUBSUBSECTION")) {
        subsubsection_count++;
        displayName = `${chapterIndex}.${subsubsection_count}`;
        href = `${chapterIndex}.html#sec${chapterIndex}.${subsubsection_count}`;
      } else {
        displayName = chapterIndex;
        href = `${chapterIndex}.html`;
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
      href = `${chapterIndex}.html#fig_${anchor}`;
    } else if (ref_type == "foot") {
      // Retrieve count from the parent node, setup before this loop
      foot_count = label.parentNode.footnote_count;
      displayName = foot_count;
      href = `${chapterIndex}.html#footnote-${foot_count}`;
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
    const href = `${chapterIndex}.html#ex_${displayName}`;
    //console.log(referenceName + " added");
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

export const processReferenceHtml = (node, writeTo, chapterIndex) => {
  const referenceName = node.getAttribute("NAME");
  if (!referenceStore[referenceName]) {
    missingReferenceWarning(referenceName);
    return;
  }

  const href = referenceStore[referenceName].href;
  const displayName = referenceStore[referenceName].displayName;
  const ref_type = referenceName.split(":")[0];

  writeTo.push(`<REF NAME="${referenceName}">`);

  if (ref_type == "chap") {
    writeTo.push(
      `<a class="superscript" id="${chapterIndex}-chap-link-${displayName}" href="./${href}">${displayName}</a></REF>`
    );
  } else if (ref_type == "sec") {
    writeTo.push(
      `<a class="superscript" id="${chapterIndex}-sec-link-${displayName}" href="./${href}">${displayName}</a></REF>`
    );
  } else if (ref_type == "fig") {
    writeTo.push(
      `<a class="superscript" id="${chapterIndex}-fig-link-${displayName}" href="./${href}">${displayName}</a></REF>`
    );
  } else if (ref_type == "ex") {
    writeTo.push(
      `<a class="superscript" id="${chapterIndex}-ex-link-${displayName}" href="./${href}">${displayName}</a></REF>`
    );
  } else if (ref_type == "foot") {
    writeTo.push(
      `<a class="superscript" id="${chapterIndex}-foot-link-${displayName}" href="./${href}">${displayName}</a></REF>`
    );
  }
};

export default processReferenceHtml;
