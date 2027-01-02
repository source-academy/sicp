# Development

## Setup

Use Node 24 (the version in `.node-version`; see [Node.js version](https://docs.sourceacademy.org/developer/node-version)) and Yarn 1:

```bash
yarn install --frozen-lockfile
```

`yarn json`, `yarn split`, `yarn md` and `yarn programs` need nothing else. `yarn pdf` needs LaTeX (`pdflatex` and `latexmk`) and a Unix-like system; on Windows, use [WSL](https://learn.microsoft.com/en-us/windows/wsl/).

## Editions

`SICP_EDITION` selects the edition that a command works on: `js` (the default), `py` or `scm`. The JavaScript and Scheme editions are both built from `xml/`, the Python edition from `xml_py/`. The output folders end in the edition, for example `json_js` and `programs_py`.

## Building

| Command | Result |
| --- | --- |
| `yarn pdf` | the PDF, in `latex_pdf_<edition>` |
| `yarn split` | the side-by-side comparison with Scheme, for the web |
| `yarn json` | the sections, table of contents, search data and title page for the interactive textbooks |
| `yarn md` | the whole book as one Markdown file |
| `yarn programs` | the example programs, one file per snippet |
| `yarn prepare` | collects what has been built into `docs_out`, the folder that is published |
| `yarn clean` | removes the generated files |

The figures that LaTeX includes are PDF files made from the SVG files with [Inkscape](https://inkscape.org/) and committed to the repository. After adding or changing a figure, run `make svgs` in `scripts/`; a new figure of SICP JS or of the original also needs a line in `scripts/Makefile`.

### The JSON files

`yarn json` writes one file per section, which the [frontend](https://github.com/source-academy/frontend) renders. A file is an array of nodes. A node has a `tag` and, depending on the tag, a `body` (its text), a `child` (an array of nodes) and an `id`. The tags are mostly those of the XML, with a few of the output's own, such as `#text`, `LATEX` and `TITLE`; `javascript/parseXmlJson.js` defines them.

### Trying the interactive textbook locally

```bash
yarn json
yarn prepare
yarn try
```

This serves `docs_out` on port 8080. In a [frontend](https://github.com/source-academy/frontend) checkout, set `REACT_APP_SICPJS_BACKEND_URL="http://127.0.0.1:8080/"` in `.env`.

The title page of each edition (authors and licences) is `front/<edition>.json`.

## Testing the example programs

Generate the programs, then run them. A program with an `<EXPECTED>` tag is compared with that value. A program without one is not run, except in chapter 1 of SICPy, where it has to run without an error (see [`FAILS`](authoring.md#programs-snippet)). A folder limits a run, and limiting is worthwhile because a full run takes minutes.

| Edition | Generate | Test | Runs with |
| --- | --- | --- | --- |
| SICP JS | `yarn programs` | `yarn test` | `js-slang` |
| SICP JS | `yarn programs` | `yarn test:native` | Node and the [`sicp`](https://www.npmjs.com/package/sicp) package |
| SICPy | `SICP_EDITION=py yarn programs` | `yarn test:py` | [`py-slang`](https://github.com/source-academy/py-slang) |
| SICPy | `SICP_EDITION=py yarn programs` | `yarn test:py:cpython` | CPython |
| Scheme | `SICP_EDITION=scm yarn programs` | `yarn test:scm` | MIT/GNU Scheme (`mit-scheme`) |

```bash
yarn test -- programs_js/chapter1
yarn test:py:cpython -- programs_py/chapter1/section1
```

* Sections 3.4.2, 4.2.1 and 4.3 of SICP JS are skipped: they need a concurrent, lazy or non-deterministic evaluator, which none of the above is.
* `yarn test:py` runs section 3.4.2 of SICPy in Python §3 Concurrent, and `yarn test:py:cpython` skips it: CPython has no `concurrent_execute`.
* Node has no proper tail calls, so some programs overflow the stack under `yarn test:native`.
* To run the Scheme programs on `scm-slang` instead of MIT/GNU Scheme, run `yarn build` in a checkout of it and set `SCM_SLANG` to its `dist/scheme-runner.cjs`. The parallel programs of section 3.4 then use its concurrent evaluator instead of MIT's threads.
* To test a local build of `py-slang`, set `PY_SLANG` to its `dist/index.cjs`.
* CPython needs the [`sourceacademy-sicp`](https://pypi.org/project/sourceacademy-sicp/) package (`pip install sourceacademy-sicp`), or a `py-slang` checkout next to this one.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request. These steps must pass:

* `yarn lint` (Prettier over `javascript/`)
* the SICP JS programs with `js-slang`
* the SICPy programs with CPython and with `py-slang`

The native JavaScript and the Scheme test runs are informational: they can fail without failing the check. Read their logs to see their state.

## Deployment

A push to `main` runs `.github/workflows/deploy-pages.yml`, which publishes `docs_out` to <https://sicp.sourceacademy.org>.

* A failure in the JavaScript edition stops the deployment.
* A failure in the Python or Scheme edition leaves that edition incomplete on the site, and the run fails after deploying.
* The job runs on `ubuntu-24.04`. The PDF does not build with the TeX Live of 26.04 ([#1415](https://github.com/source-academy/sicp/issues/1415)).

### Publishing more of SICPy

The site has the first chapters of SICPy only. `SICP_PUBLISHED_CHAPTERS` in the deploy workflow sets how many; raise it when the next chapter is ready. It applies to every output, and unset means all chapters, so local builds are complete.

## Comparing the Scheme edition with a reference

`yarn compare:scm` compares the Scheme edition with [Andres Raba's online edition](https://github.com/sarabander/sicp) (CC BY-SA 4.0) and writes every difference to `compare_scm/report.md`. The first run downloads the reference, at a pinned commit, into `compare_scm/reference/`. A difference is a question, not a verdict: the reference is a conversion with conventions of its own.

Differences that are meant to stay are listed in `javascript/compareSchemeIntended.json`, each group with its reason, and are left out of the report. An entry is either a line of the report, after its section and kind, or a pair of our wording and the reference's, which matches wherever it occurs. The report names the entries that no longer match anything.

It compares the foreword, the prefaces, the acknowledgments and the five chapters: prose, exercises, footnotes, captions, programs and formulas. Its limits:

* It reads `json_scm`, so it sees what the web output contains: `WEB_ONLY` text, but not `PDF_ONLY` text.
* Comments in programs are not compared, and formulas are compared by their letters and digits only.
* Figures, the bibliography and the index are not compared.
