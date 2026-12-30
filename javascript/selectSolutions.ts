// A solution with JavaScript but no Scheme would reach the Scheme edition with
// its code stripped and its JavaScript names intact, so it is left out there.
// Solutions that are only prose or mathematics hold for both.
export const selectSolutions = (doc: Document, languageKey: string): void => {
  if (languageKey !== "scm") return;
  const has = (node: Element, tags: string[]) =>
    tags.some(tag => node.getElementsByTagName(tag).length > 0);
  for (const solution of Array.from(doc.getElementsByTagName("SOLUTION"))) {
    if (
      has(solution, ["JAVASCRIPT", "JAVASCRIPTINLINE", "SNIPPET"]) &&
      !has(solution, ["SCHEME", "SCHEMEINLINE"])
    ) {
      solution.parentNode?.removeChild(solution);
    }
  }
};
