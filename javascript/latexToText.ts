// A code block shows maths as typed, so the little that the book's templates
// use inside code is written out in plain characters.
const symbols: Record<string, string> = {
  ldots: "…",
  cdots: "⋯",
  vdots: "⋮",
  langle: "⟨",
  rangle: "⟩",
  ll: "≪",
  gg: "≫"
};

const subscripts: Record<string, string> = {
  "1": "₁",
  "2": "₂",
  "3": "₃",
  n: "ₙ"
};

const math = (tex: string) =>
  tex
    // identifiers first, so that their underscores are not read as subscripts
    .split(/(\\texttt\{(?:\\char`_|\\.|[^{}\\])*\})/)
    .map((part, i) =>
      i % 2 === 1
        ? part.slice("\\texttt{".length, -1).replace(/\\char`/g, "")
        : part
            .replace(/\\([a-z]+)\b/g, (all, name) => symbols[name] ?? all)
            .replace(/\\(?:textit|textrm|mathit)\{([^{}]*)\}/g, "$1")
            .replace(
              /_(?:\{(\w+)\}|(\w))/g,
              (_, braced, single) =>
                subscripts[braced ?? single] ?? `_${braced ?? single}`
            )
            .replace(/(?:\\[ ,;:]|~)+/g, " ")
    )
    .join("")
    .replace(/\\([&_#%{}])/g, "$1");

// An escaped dollar is a character of the code, not the start or end of maths.
export const latexToText = (code: string): string =>
  code
    .replace(/(?<!\\)\$((?:\\.|[^$\\\n])+)\$/g, (_, tex) => math(tex))
    .replace(/\\\$/g, "$");
