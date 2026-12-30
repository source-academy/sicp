// The hash of a link to the playground of Source Academy, which opens a program in a language of
// the language directory. A language of the directory is a programming language and a chapter
// ("javascript4", "python2", "scheme1"), written as language=javascript4. The evaluator is left
// out, which means the first evaluator of the language.
export const makePlaygroundHash = (langKey, chap, program) => {
  const languageNames = { js: "javascript", py: "python", scm: "scheme" };
  const language = languageNames[langKey] + chap;
  return "language=" + language + "&prgrm=" + program;
};
