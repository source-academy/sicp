# Instructions for AI agents

## Commands

The book and its processing scripts. Use the scripts in `package.json` (Yarn 1, Node 24 in `.node-version`; `yarn install --frozen-lockfile`). Many scripts also need the Python package `sourceacademy-sicp` (see `.github/workflows/ci.yml`) and, for the tests, js-slang or py-slang.

* Lint: `yarn lint` (Prettier over `javascript/`). Format: `yarn format`.
* Sources of the book: `xml/` (JavaScript edition), `xml_py/` (Python edition) and `static/`. The scripts in `javascript/` turn them into the other formats: `yarn json`, `yarn md`, `yarn split` (web), `yarn pdf`, `yarn programs` (the example programs).
* Test the example programs: `yarn test` (js-slang), `yarn test:native` (Node), `yarn test:py`, `yarn test:scm`; pass a folder to scope a run. They take a long time; run the scoped version.
* `yarn checktags` finds bad tags in the XML.
* `yarn compare:scm` lists where the Scheme edition differs from Andres Raba's online edition, in `compare_scm/report.md`.
* `pdf` needs LaTeX and other tools; see [docs/development.md](docs/development.md). The XML tags are described in [docs/authoring.md](docs/authoring.md).
* Changing the text of the book is an editorial decision: do not reword, reflow or "clean up" content in `xml/`, `xml_py/` or `static/` as part of a code task.

## Comments

* Write no comment by default. Add one only to say why: a constraint, a non-obvious decision, a workaround, an invariant, or a trap.
* Never say what the code already says. Never tell history: no issue or pull request numbers (a TODO is the exception, below), review findings, "used to" or "previously". That belongs in the commit message and the pull request.
* No commented-out code. Delete it; git remembers.
* A TODO links an issue: `TODO(#123): ...`. This is the one place for an issue number in a comment, because the link is what keeps the TODO from rotting.
* When you change or delete code, fix or delete the comments about it.
* Generated, never hand-edited: the output folders `programs_*`, `json_*`, `md_*`, `html_*`, `latex_*`, `compare_*`, `docs_out` and `sicpjs.zip` (only a `.gitignore` is committed in them)
* Leave alone when cleaning up comments: `xml/`, `xml_py/`, `mitpress/`, `static/` (the book itself, not code)
* To clean up existing comments, follow the guide <https://docs.sourceacademy.org/developer/comment-cleanup> (source: `app/developer/comment-cleanup.md` in the `docs` repository).
