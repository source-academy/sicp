import fs from "node:fs";
import path from "node:path";

// Where the two languages of xml/ each have their own figure or exercise, the
// Scheme one is labelled <name>_scheme, because labels must be unique within a
// file. Shared text refers to <name>, which the Scheme edition does not define.
const SUFFIX = "_scheme";

const collectSchemeLabels = (dir: string, names: Set<string>): Set<string> => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectSchemeLabels(entryPath, names);
    } else if (entry.name.endsWith(".xml")) {
      const source = fs.readFileSync(entryPath, "utf-8");
      for (const [, name] of source.matchAll(/<LABEL\s+NAME="([^"]+)"/g)) {
        if (name.endsWith(SUFFIX)) names.add(name.slice(0, -SUFFIX.length));
      }
    }
  }
  return names;
};

export const createSchemeReferenceResolver = (inputDir: string) => {
  const names = collectSchemeLabels(inputDir, new Set());
  return (doc: Document): void => {
    for (const tag of ["REF", "PAGEREF"]) {
      for (const ref of Array.from(doc.getElementsByTagName(tag))) {
        const name = ref.getAttribute("NAME");
        if (name && names.has(name)) ref.setAttribute("NAME", name + SUFFIX);
      }
    }
  };
};
