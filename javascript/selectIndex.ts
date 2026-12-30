// xml/ holds two indexes: <INDEX> is SICP JS's, <SCHEMEINDEX> is that of the
// original book. An edition keeps only its own, as <INDEX>.
export const selectIndex = (doc, languageKey: string) => {
  const isScheme = languageKey === "scm";
  const unwanted = isScheme ? "INDEX" : "SCHEMEINDEX";
  for (const node of Array.from<any>(doc.getElementsByTagName(unwanted))) {
    if (node === doc.documentElement) {
      // The build starts from this element, so it can only be disabled
      node.nodeName = node.tagName = "COMMENT";
      continue;
    }
    // In a file that is a list of entries, such as 06see06.xml, the line break
    // goes too, or it would show up in the output
    const before = node.previousSibling;
    if (node.parentNode === doc && before?.data?.trim() === "") {
      doc.removeChild(before);
    }
    node.parentNode.removeChild(node);
  }
  if (isScheme) {
    for (const node of Array.from<any>(
      doc.getElementsByTagName("SCHEMEINDEX")
    )) {
      node.nodeName = node.tagName = node.localName = "INDEX";
    }
  }
  // Text that an entry had split must be processed as one piece again
  doc.normalize();
};
