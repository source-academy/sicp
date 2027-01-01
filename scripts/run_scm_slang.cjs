// Runs one Scheme program on scm-slang and prints its value. scripts/test.js
// starts it as a process of its own, so that a program that loops can be stopped.
const { readFileSync } = require("fs");
const Path = require("path");
const { MIT_ONLY } = require("../javascript/mitOnly.cjs");

const [runner, file, chapter] = process.argv.slice(2);
const { runInContext } = require(Path.resolve(runner));

// A program with a part for MIT only is a parallel one, which runs here in the
// concurrent evaluator.
const source = readFileSync(file, "utf-8");

runInContext(source.replace(MIT_ONLY, ""), undefined, {
  chapter: Number(chapter),
  concurrent: MIT_ONLY.test(source)
}).then(
  ({ value, representation }) => {
    process.stdout.write(
      "\nSICP-TEST-RESULT: " + representation.toString(value)
    );
    process.exit(0);
  },
  error => {
    process.stdout.write(
      "\nSICP-TEST-ERROR: " + String(error.message ?? error)
    );
    process.exit(0);
  }
);
