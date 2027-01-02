// Runs the generated example programs and checks them against their
// "<comment> expected: ..." trailers.
//
// Edition selection mirrors javascript/editions.ts. SICP_EDITION selects
// programs_js / programs_py / programs_scm ("//" / "#" / ";" comments):
// - js (default): js-slang, or native Node + the `sicp` npm package (the
//   predeclared-primitives library generated from js-slang, matching
//   `sourceacademy-sicp` for Python) when JS_SLANG=0.
// - py: py-slang (the @sourceacademy/py-slang npm package), or CPython
//   (scripts/run_py.py, which uses the `sicp` PyPI package) when PY_SLANG=0.
// - scm: MIT/GNU Scheme (the `mit-scheme` binary), or scm-slang when SCM_SLANG
//   is the path of a build of it.

// This file is an ES module (package.json has "type": "module"), so recreate
// `require` for the CommonJS dependencies it uses.
import { createRequire } from "module";
const require = createRequire(import.meta.url);

const { exit } = require("process");
const { readdirSync, readFileSync, statSync } = require("fs");
const { execFileSync } = require("child_process");
const Path = require("path");
const vm = require("vm");

// Minimal ANSI colorizer, so this script does not depend on the `colors`
// package (which need not be installed for the Python edition).
const colors = {
  red: s => `\x1b[31m${s}\x1b[0m`,
  green: s => `\x1b[32m${s}\x1b[0m`
};

const EDITION = (process.env.SICP_EDITION || "js").trim().toLowerCase();
if (!["js", "py", "scm"].includes(EDITION)) {
  console.error(
    colors.red(
      `Unknown SICP_EDITION "${process.env.SICP_EDITION}" (expected "js", "py", or "scm")`
    )
  );
  exit(-1);
}
const IS_PYTHON = EDITION === "py";
const IS_SCHEME = EDITION === "scm";
const IS_JAVASCRIPT = !IS_PYTHON && !IS_SCHEME;

// Set JS_SLANG=0 to run the JavaScript edition natively (Node + the `sicp`
// package) instead of through js-slang.
const USE_NATIVE_JS = IS_JAVASCRIPT && process.env.JS_SLANG === "0";

// js-slang is only needed for the default JavaScript path; load it lazily so
// the other paths do not depend on it.
let createContext, runFiles, parseError;
if (IS_JAVASCRIPT && !USE_NATIVE_JS) {
  ({ createContext, parseError } = require("js-slang"));
  ({ runFiles } = require("js-slang/dist/runner"));
}

// The `sicp` package (generated from js-slang, same role as the Python
// edition's `sourceacademy-sicp`) is only needed for the native-JS path.
let sicpNative;
if (USE_NATIVE_JS) {
  sicpNative = require("sicp");
}

const USE_CPYTHON = process.env.PY_SLANG === "0";

// py-slang is only needed for the Python edition when not using the CPython
// fallback. By default it comes from the @sourceacademy/py-slang npm package;
// set PY_SLANG to a path (e.g. ../py-slang/dist/index.cjs) to use a local
// build instead, or PY_SLANG=0 to fall back to CPython.
let pyRunCode;
if (IS_PYTHON && !USE_CPYTHON) {
  const PY_SLANG_SOURCE = process.env.PY_SLANG
    ? Path.resolve(process.env.PY_SLANG)
    : "@sourceacademy/py-slang";
  ({ runCode: pyRunCode } = require(PY_SLANG_SOURCE));
}

const DEFAULT_SOURCE_FOLDER = IS_PYTHON
  ? "programs_py"
  : IS_SCHEME
    ? "programs_scm"
    : "programs_js";
const DEFAULT_CHAPTER = 4;

// e.g. ../scm-slang/dist/scheme-runner.cjs
const SCM_SLANG = process.env.SCM_SLANG && Path.resolve(process.env.SCM_SLANG);
const SCM_SLANG_RUNNER = require("url").fileURLToPath(
  new URL("./run_scm_slang.cjs", import.meta.url)
);

// The sections of the JavaScript edition whose programs are written for the lazy, the
// non-deterministic (amb) or the concurrent language, which no evaluator has: 3.4.2 (concurrency),
// 4.2.1 (lazy evaluation) and 4.3 (amb).
const NEEDS_OTHER_EVALUATOR =
  /chapter3[\\/]section4[\\/]subsection2[\\/]|chapter4[\\/]section2[\\/]subsection1[\\/]|chapter4[\\/]section3[\\/]/;

// The same for the SICPy programs that are written for those languages.
const PY_NEEDS_OTHER_EVALUATOR = /[\\/]\d+_prime_sum_pair_non_det\.py$/;

// The SICPy programs with threads, which run in Python §3 Concurrent. CPython
// has no concurrent_execute, so it skips them.
const PY_CONCURRENT = /chapter3[\\/]section4[\\/]subsection2[\\/]/;

// The SICPy chapters whose programs all have to run, with or without an
// expected value, unless they are marked "# fails:" or "# example:".
const PY_ALL_RUN = /programs_py[\\/]chapter1[\\/]/;

// The generator writes the expected output as a trailing comment, using the
// edition's line-comment marker: "// expected: ..." (JS), "# expected: ..."
// (Python), or "; expected: ..." (Scheme). See
// javascript/processingFunctions/processSnippetJs.js.
const EXPECTED_RE = IS_PYTHON
  ? /#\s*expected:\s*(.*)/
  : IS_SCHEME
    ? /;\s*expected:\s*(.*)/
    : /\/\/\s*expected:\s*(.*)/;

// Keep CPython runner as a fallback. Set PY_SLANG=0 to force CPython.
const PYTHON = process.env.PYTHON || "python3";
const PY_RUNNER = Path.resolve("scripts", "run_py.py");

// MIT/GNU Scheme, the only interpreter used for the Scheme edition.
const MIT_SCHEME = process.env.MIT_SCHEME || "mit-scheme";

let count_pass = 0;
let count_fail = 0;

/**
 * Runs a program with js-slang: the Source chapter, the transpiler, one file.
 */
async function interpret(code, chapter) {
  const context = createContext(chapter);
  const entrypoint = "/default.js";
  const result = await runFiles({ [entrypoint]: code }, entrypoint, context, {
    executionMethod: "transpiler"
  });
  if (result.status === "finished") {
    return result.value;
  }
  throw context.errors;
}

/**
 * Runs a program natively on Node, with the `sicp` package's predeclared
 * SICP JS primitives (pair, head, tail, math_*, ...) in scope. Unlike
 * js-slang there is no chapter gating: `sicp` exposes everything
 * unconditionally, so JS_SLANG=0 ignores both.
 */
function interpretNative(code) {
  const context = vm.createContext({ console, ...sicpNative });
  return new vm.Script(code).runInContext(context);
}

async function test(test_name, chapter, source_code, expected_output) {
  console.log(`${test_name}, expecting: ${expected_output}`);

  try {
    const test_output = USE_NATIVE_JS
      ? interpretNative(source_code)
      : await interpret(source_code, chapter);

    let pass = false;
    if (typeof test_output != "string") {
      try {
        const expected = JSON.stringify(eval(expected_output));
        const output = JSON.stringify(test_output);
        pass = expected == output;
      } catch (error) {
        pass = false;
      }
    } else {
      pass =
        expected_output == test_output || expected_output == `'${test_output}'`;
    }

    if (pass) {
      console.log(colors.green("PASS"));
      count_pass++;
    } else {
      console.log(colors.red(`FAIL:`));
      console.log(typeof test_output);
      for (let line of `${test_output}`.split("\n")) {
        console.log(colors.red(`> ${line}`));
      }
      console.log(colors.red(`---`));
      for (let line of expected_output.split("\n")) {
        console.log(colors.red(`< ${line}`));
      }
      count_fail++;
    }
  } catch (error) {
    if (USE_NATIVE_JS) {
      console.log(colors.red(`${error.message ?? error}`));
      count_fail++;
      return;
    }
    try {
      console.log(colors.red(parseError(error)));
      count_fail++;
    } catch {
      console.error(colors.red(error));
      exit(-1);
    }
  }
}

/**
 * Normalise a result/expected string for structural comparison.
 * Accepts JS literals (true/false/null/undefined) as well as Python ones.
 */
function toStruct(text) {
  const pyNorm = text.replace(/\b(True|False|None)\b/g, m =>
    ({ True: "true", False: "false", None: "null" }[m])
  );
  // Python's repr() quotes strings with single quotes (e.g. ['done', 1.0]),
  // which JSON.parse rejects; try a double-quoted variant too.
  const pyNormQuotes = pyNorm.replace(/'/g, '"');
  for (const candidate of [text, pyNorm, pyNormQuotes]) {
    try { return JSON.parse(candidate); } catch {}
  }
  return text;
}

function structEq(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => structEq(v, b[i]));
  }
  if (typeof a === "number" && typeof b === "number") {
    return a === b || Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b), 1);
  }
  return a === b;
}

/**
 * Runs a Python-edition program through py-slang and checks it against the
 * expected output. Falls back to CPython (run_py.py) when USE_CPYTHON is set.
 */
async function test_python(file_path, expected_output) {
  console.log(`${file_path}, expecting: ${expected_output ?? "no error"}`);

  if (USE_CPYTHON) {
    // Original CPython path.
    try {
      const args = expected_output === undefined ? [] : [expected_output];
      execFileSync(PYTHON, [PY_RUNNER, file_path, ...args], {
        stdio: "pipe", encoding: "utf-8"
      });
      console.log(colors.green("PASS"));
      count_pass++;
    } catch (error) {
      console.log(colors.red("FAIL:"));
      const detail = `${error.stdout || ""}${error.stderr || ""}`.trimEnd();
      for (const line of detail.split("\n")) {
        if (line.length) console.log(colors.red(`> ${line}`));
      }
      count_fail++;
    }
    return;
  }

  // py-slang path.
  try {
    const source_code = readFileSync(file_path, { encoding: "utf-8" });
    // Run at the program's annotated chapter (e.g. "# chapter=3 ...") when
    // present, mirroring the JavaScript runner; default to chapter 4.
    const chapterMatch = /chapter=\s*(\d+)/.exec(source_code.split("\n")[0]);
    const chapter = chapterMatch ? parseInt(chapterMatch[1], 10) : 4;
    const raw = await pyRunCode(source_code, chapter, {
      concurrent: PY_CONCURRENT.test(file_path)
    });

    // Take the last non-empty line of stdout (mirrors run_py.py's behaviour).
    const lastLine = raw.trimEnd().split("\n").at(-1)?.trim() ?? "";

    const ok =
      expected_output === undefined ||
      structEq(toStruct(lastLine), toStruct(expected_output)) ||
      lastLine === expected_output.trim() ||
      `'${lastLine}'` === expected_output.trim();

    if (ok) {
      console.log(colors.green("PASS"));
      count_pass++;
    } else {
      console.log(colors.red("FAIL:"));
      console.log(colors.red(`> got:      ${lastLine}`));
      console.log(colors.red(`> expected: ${expected_output}`));
      count_fail++;
    }
  } catch (error) {
    console.log(colors.red("FAIL (error):"));
    console.log(colors.red(`> ${error.message ?? error}`));
    count_fail++;
  }
}

/**
 * Reads one printed Scheme value into the shape of the "expected:" trailers,
 * which are written as SICP JS results: a pair is a two-element array and the
 * empty list is null. Exact fractions become numbers. Vectors and quote
 * shorthand are not read.
 */
function schemeToStruct(text) {
  let i = 0;

  function skipWs() {
    while (i < text.length && /\s/.test(text[i])) i++;
  }

  function parseOne() {
    skipWs();
    if (text[i] === "(") return parseList();
    if (text[i] === '"') return parseString();
    return parseAtom();
  }

  function parseList() {
    i++; // '('
    const items = [];
    let tail = null;
    skipWs();
    while (i < text.length && text[i] !== ")") {
      const item = parseOne();
      skipWs();
      if (item === "." && items.length > 0) {
        tail = parseOne();
        skipWs();
      } else {
        items.push(item);
      }
    }
    i++; // ')'
    return items.reduceRight((rest, item) => [item, rest], tail);
  }

  function parseString() {
    i++; // opening quote
    let out = "";
    while (i < text.length && text[i] !== '"') {
      if (text[i] === "\\" && i + 1 < text.length) {
        out += text[i + 1];
        i += 2;
      } else {
        out += text[i];
        i++;
      }
    }
    i++; // closing quote
    return out;
  }

  function parseAtom() {
    const start = i;
    while (i < text.length && !/[\s()]/.test(text[i])) i++;
    const token = text.slice(start, i);
    if (token === "#t") return true;
    if (token === "#f") return false;
    const fraction = /^(-?\d+)\/(\d+)$/.exec(token);
    if (fraction) return Number(fraction[1]) / Number(fraction[2]);
    if (token !== "" && !Number.isNaN(Number(token))) return Number(token);
    return token; // symbol, treated like a JS/Python string
  }

  try {
    return parseOne();
  } catch {
    return text;
  }
}

const SCM_RESULT_PREFIX = "SICP-TEST-RESULT: ";
const SCM_ERROR_PREFIX = "SICP-TEST-ERROR: ";

// Wraps the program in `ignore-errors` (a procedure, not a special form —
// it must receive a thunk, or the error escapes evaluation of the argument
// before ignore-errors is even entered) so a runtime error reports as a
// failure instead of dropping into MIT Scheme's nested debugger REPL, which
// would otherwise hang reading the now-exhausted stdin. `load`'s return
// value is the value of the last top-level form, printed with `write` (not
// `display`) so strings keep their quotes and structure stays parseable.
// The `(newline)` right after `load` guards against the program itself
// having `display`ed something without a trailing newline — otherwise the
// result/error prefix would land on the same line and resultLine detection
// (which matches on line-start) would miss it.
const schemeDriver = program_path => `
(param:suppress-loading-message? #t)
; MIT/GNU Scheme folds symbols to lower case unless told not to.
(param:reader-fold-case? #f)
; The book uses nil for the empty list, which MIT/GNU Scheme does not define.
(define nil '())
(define sicp-test-result
  (ignore-errors (lambda () (load ${JSON.stringify(Path.resolve(program_path))}))))
(newline)
(if (condition? sicp-test-result)
    (begin (display "${SCM_ERROR_PREFIX}") (display (condition/report-string sicp-test-result)))
    (begin (display "${SCM_RESULT_PREFIX}") (write sicp-test-result)))
(newline)
(exit)
`;

// A program opens online at the chapter it is annotated with, or else at the
// chapter of the book it is in.
function schemeChapter(file_path) {
  const firstLine = readFileSync(file_path, { encoding: "utf-8" }).split("\n")[0];
  const annotated = /chapter=\s*(\d+)/.exec(firstLine);
  const section = /chapter(\d)/.exec(file_path);
  return Number(annotated?.[1] ?? Math.min(Number(section?.[1] ?? 4), 4));
}

function runScheme(file_path) {
  if (SCM_SLANG) {
    return execFileSync(
      process.execPath,
      [SCM_SLANG_RUNNER, SCM_SLANG, file_path, String(schemeChapter(file_path))],
      { stdio: "pipe", encoding: "utf-8", timeout: 60000 }
    );
  }
  return execFileSync(MIT_SCHEME, ["--quiet"], {
    input: schemeDriver(file_path), stdio: "pipe", encoding: "utf-8"
  });
}

/**
 * Runs a Scheme-edition program and checks it against the expected output.
 */
async function test_scheme(file_path, expected_output) {
  console.log(`${file_path}, expecting: ${expected_output}`);

  try {
    const raw = runScheme(file_path);
    const resultLine = raw
      .split("\n")
      .find(line => line.startsWith(SCM_RESULT_PREFIX) || line.startsWith(SCM_ERROR_PREFIX));

    if (!resultLine || resultLine.startsWith(SCM_ERROR_PREFIX)) {
      console.log(colors.red("FAIL (error):"));
      console.log(
        colors.red(`> ${resultLine ? resultLine.slice(SCM_ERROR_PREFIX.length) : "(no result captured)"}`)
      );
      count_fail++;
      return;
    }

    const resultText = resultLine.slice(SCM_RESULT_PREFIX.length).trim();
    const ok =
      structEq(schemeToStruct(resultText), toStruct(expected_output)) ||
      resultText === expected_output.trim() ||
      `'${resultText}'` === expected_output.trim() ||
      // Scheme leaves the value of a definition unspecified, so where SICP JS
      // expects undefined it is enough that the program runs.
      expected_output.trim() === "undefined";

    if (ok) {
      console.log(colors.green("PASS"));
      count_pass++;
    } else {
      console.log(colors.red("FAIL:"));
      console.log(colors.red(`> got:      ${resultText}`));
      console.log(colors.red(`> expected: ${expected_output}`));
      count_fail++;
    }
  } catch (error) {
    console.log(colors.red("FAIL (error):"));
    const detail = `${error.stdout || ""}${error.stderr || ""}${error.message ?? error}`.trim();
    for (const line of detail.split("\n")) {
      if (line.length) console.log(colors.red(`> ${line}`));
    }
    count_fail++;
  }
}

async function test_source(file_path) {
  const source_code = readFileSync(file_path, { encoding: "utf-8" }).trim();

  const lines = source_code.split("\n");

  // find the expected output (trailing "<comment> expected: ..." line)
  let mobj = EXPECTED_RE.exec(lines[lines.length - 1]);
  const runWithout =
    IS_PYTHON && PY_ALL_RUN.test(Path.resolve(file_path)) && !/^# (fails|example):/m.test(source_code);
  if (!mobj && !runWithout) {
    return;
  }
  const expected_output = mobj ? mobj[1] : undefined;

  if (IS_PYTHON) {
    if (PY_NEEDS_OTHER_EVALUATOR.test(file_path)) {
      console.log(`${file_path}: SKIPPED, it needs a non-deterministic evaluator`);
      return;
    }
    if (USE_CPYTHON && PY_CONCURRENT.test(file_path)) {
      console.log(`${file_path}: SKIPPED, it needs Python §3 Concurrent`);
      return;
    }
    return test_python(file_path, expected_output);
  }
  if (IS_SCHEME) {
    return test_scheme(file_path, expected_output);
  }

  if (NEEDS_OTHER_EVALUATOR.test(file_path)) {
    console.log(`${file_path}: SKIPPED, it needs a lazy, non-deterministic or concurrent evaluator`);
    return;
  }

  let chapter = DEFAULT_CHAPTER;
  if ((mobj = /chapter=\s*(\d+)/.exec(lines[0]))) {
    chapter = parseInt(mobj[1]);
  }

  return await test(file_path, chapter, source_code, expected_output);
}

async function test_root(path) {
  const stat = statSync(path);
  if (stat.isDirectory(path)) {
    for (let sub of readdirSync(path)) {
      await test_root(Path.resolve(path, sub));
    }
  } else if (stat.isFile()) {
    await test_source(Path.relative(".", path));
  }
}

(async () => {
  // Usage: yarn test [source folder]
  const args = process.argv.slice(2);
  let source_folder = DEFAULT_SOURCE_FOLDER;
  if (args.length > 0) {
    source_folder = Path.resolve(...args);
  }

  await test_root(source_folder);

  console.log(`${count_pass + count_fail} test cases completed.`);
  console.log(`${count_pass} passed, ${count_fail} failed`);
  if (count_fail > 0) {
    exit(1);
  }
})();
