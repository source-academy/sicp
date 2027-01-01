// Runs one Scheme program on scm-slang and prints its value. scripts/test.js
// starts it as a process of its own, so that a program that loops can be stopped.
const { readFileSync } = require("fs");
const Path = require("path");

const [runner, file, chapter] = process.argv.slice(2);
const { runInContext } = require(Path.resolve(runner));

// A program that brings MIT's own parallel-execute runs here in the concurrent
// evaluator, which has one built in.
const MIT_ONLY = /^; BEGIN MIT Scheme only[^]*?^; END MIT Scheme only/m;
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
