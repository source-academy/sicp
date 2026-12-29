// The hash of a link to the playground of Source Academy, which opens a program in a language of
// the language directory, written as language=javascript4. A language of the directory is a
// programming language and a chapter ("javascript4", "python2"), except Scheme, which is one
// language ("scheme"). The evaluator is left out, which means the first evaluator of the language.
export const makePlaygroundHash = (langKey, chap, program) => {
  const language =
    langKey === "scm"
      ? "scheme"
      : (langKey === "py" ? "python" : "javascript") + chap;
  return "language=" + language + "&prgrm=" + program;
};
