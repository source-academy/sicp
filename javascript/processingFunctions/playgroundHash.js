// The hash of a link to the playground of Source Academy, which opens a program in a language of
// the language directory. The directory names a language by a base name and a chapter
// ("source4", "python2"), written as language=source&variant=4, and an evaluator by what follows
// the language id ("source4Default", written as evaluator=Default).
export const makePlaygroundHash = (langKey, chap, program) => {
  const language =
    langKey === "py"
      ? "language=python&variant=" + chap
      : "language=source&variant=" + chap + "&evaluator=Default";
  return language + "&prgrm=" + program;
};
