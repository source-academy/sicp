# Writing the book

The text is XML: `xml/` for SICP JS and `xml_py/` for SICPy. Both also hold the original Scheme text, which the comparison editions show beside the adaptation.

## Contributing exercise solutions

Open an [issue](https://github.com/source-academy/sicp/issues) with your solution, or a pull request that adds a `<SOLUTION>` inside the `<EXERCISE>`. Test cases are welcome: they can become examples in the book.

## Guidelines for adapting

* Do not delete parts of the original. Use `<SPLIT>` and `<SPLITINLINE>` to mark where an adaptation differs. An original index command that you cannot express yet can stay in an XML comment.
* Mark something that needs fixing with an XML comment containing `FIXME`.
* Keep XML lines within 80 characters, and programs within 67. No tab characters in programs.
* An `<EXERCISE>` must have a `<LABEL>` as its first child. A chapter, section or subsection has its `<LABEL>` inside it too.

## Differences from the original

`<SPLIT>` (for larger passages, shown side by side) and `<SPLITINLINE>` (for a word or phrase) contain `<SCHEME>` and `<JAVASCRIPT>` or `<PYTHON>`, and nothing else. Use `<SPLITINLINE>` inside a `<FOOTNOTE>`.

In the rest of this page, `JAVASCRIPT` stands for `PYTHON` too: the tags `JAVASCRIPTINLINE`, `JAVASCRIPT_RUN` and so on have `PYTHON` counterparts in `xml_py/`.

## Programs: `SNIPPET`

| Attribute | Default | Meaning |
| --- | --- | --- |
| `EVAL` | `yes` | `no`: the program cannot be run by clicking it |
| `HIDE` | `no` | `yes`: not shown in any edition |
| `LATEX` | `no` | `yes`: the program contains LaTeX formulas between `$` |
| `POSTPADDING` | `yes` | `no`: no space after the snippet |

`EVAL="no"` on a code tag, as in `<SCHEME EVAL="no">`, does the same for one edition only.

| Tag | Meaning |
| --- | --- |
| `NAME` | the name by which other snippets refer to this one |
| `REQUIRES` | a snippet that the runnable program includes first, with its own requirements. A snippet with `REQUIRES` needs a `NAME`, and two snippets may require each other |
| `SCHEMEREQUIRES` | like `REQUIRES`, for a requirement of the Scheme code only |
| `SCHEMEEXPECTED` | the expected value of the Scheme program, where it differs from `EXPECTED` or only Scheme has one |
| `SCHEMEEXAMPLE` | like `EXAMPLE`, for an example that only the Scheme code has |
| `SCHEMEEVALUATOR` | the snippet defining `run-program`, for a Scheme program that runs in one of the book's evaluators |
| `PYTHONEVALUATOR` | the same for a Python program: the snippet defines `run_program`, which is given the program as a string. The run link of the web edition puts the program into the Repl tab of the `repl` module; the tests call `run_program` with it |
| `JAVASCRIPTEVALUATOR` | the same for a JavaScript program of the online edition: the snippet defines `run_program`, which is given the program as a string |
| `EXAMPLE` | a snippet that the runnable program appends |
| `EXPECTED` | the value of the program, checked by the tests |
| `FAILS` | why the program is meant to fail or loop; the tests do not run it |
| `JAVASCRIPT` | the program as shown |
| `JAVASCRIPT_RUN` | replaces `JAVASCRIPT` when the program is run by clicking it |
| `JAVASCRIPT_TEST` | replaces both when the program is tested |
| `JAVASCRIPT_PROMPT`, `JAVASCRIPT_OUTPUT` | shown in italics before and after the program |
| `SCHEME`, `SCHEMEPROMPT`, `SCHEMEOUTPUT` | the original, for the comparison edition |

In chapter 1 of SICPy the tests run every program, so one without `EXPECTED` has to run without an error, or be marked `FAILS`. A hidden snippet that is an `EXAMPLE` of another is run with that snippet, not on its own.

A program that differs from the printed code in one place does not need a copy of it. `PART` names that place in the printed code, and is not visible to the reader:

```xml
<SCHEME>(define (half x) <PART NAME="divisor">(/ x 2)</PART>)</SCHEME>
```

In a `_RUN` or `_TEST` tag, or in the code of a hidden snippet, `CHUNK` stands for the printed code of the snippet it names. Each `WITH` inside it replaces a `PART`, by its own text or by the printed code of the snippet named by its `REF`. An empty `WITH` removes the part:

```xml
<SCHEME_RUN><CHUNK REF="half"><WITH PART="divisor">(/ x 2.0)</WITH></CHUNK></SCHEME_RUN>
```

`yarn checkcopies`, which CI runs, fails when hidden, `_RUN` or `_TEST` code of the Scheme edition, or of chapters 1 and 2 of SICPy, nearly repeats a printed definition. A repetition that is meant to differ is listed, with the reason, in `javascript/checkCopiesAllowed.json`.

## Text

| Tag | Meaning |
| --- | --- |
| `JAVASCRIPTINLINE`, `SCHEMEINLINE` | program text in a sentence. No elements inside, and no leading space |
| `META`, `METAPHRASE` | a meta variable, or a phrase in angle brackets, in italics |
| `EM`, `B` | emphasised and bold text |
| `QUOTE`, `BLOCKQUOTE` | text in quotation marks, or a quotation set apart |
| `TABLE`, `TR`, `TD` | a table, as in HTML. In the PDF, `SINGLESPACE="yes"` or `DOUBLESPACE="yes"` on a `TR` gives less or more space before the row |
| `SOFT_HYP` | a place where a word may be hyphenated |
| `LABEL`, `REF` | with a `NAME` attribute: a target and a reference to it |
| `COMMENT` | shown only in the comparison edition, in grey |
| `WEB_ONLY`, `PDF_ONLY` | only in the web editions, or only in the PDF. For the colours of the comparison edition, put `WEB_ONLY` inside `SPLIT` |
| `SPACE`, `FIXED_SPACE` | a non-breaking space, in the text font or the program font |
| `SHORT_SPACE`, `SHORT_SPACE_AND_ALLOW_BREAK` | a small space between lines of a program; the second also suggests a page break there |

Special characters are tags such as `<APOS/>`, `<EMDASH/>` and `<EACUTE_LOWER/>`. The list of all valid tags is in `javascript/findBadTags.ts`; `yarn checktags` reports tags that are not on it.

## Figures: `FIGURE`

`src` is the image, `scale` its size as a fraction of the text width, and `web_scale` overrides `scale` on the web. A figure can have a `LABEL`, a `CAPTION`, and further figures, snippets and tables inside it. See [Development](development.md#building) for the PDF versions of SVG figures.

## Index entries: `INDEX`, `SCHEMEINDEX`

SICP JS and SICPy use `INDEX`. The Scheme edition ignores it and uses `SCHEMEINDEX`, which has the same contents and reproduces the index of the original book.

| Inside `INDEX` | Meaning |
| --- | --- |
| `SUBINDEX` | a subentry |
| `ORDER` | what to sort the entry by |
| `DECLARATION`, `USE` | a name in program font, with the page number in italics or upright |
| `OPEN`, `CLOSE` | the start and end of a page range, in two entries in that order |
| `PRIMITIVE`, `PARSING`, `FUNCTION`, `OPERATOR` | lists the subentry under that heading |
| `ECMA` | the equivalent in ECMAScript, beside a primitive |
| `SEE`, `SEEALSO` | a cross-reference |
| `FRAGILE` | keeps the margin annotation inside the text |

Put an `INDEX` element on a line of its own, with text both before and after it. To see the entries in the margin of the PDF, set `indexAnnotations` in `javascript/parseXmlLatex.js`.

## Page breaks (PDF only)

| Tag | Effect |
| --- | --- |
| `NOINDENT` | no indentation of the paragraph |
| `EXERCISE_FOLLOWED_BY_TEXT` | adds space after an exercise that running text follows |
| `FILBREAK` | if used around content, breaks fall only at such places |
| `KEEP_TOGETHER` | tries to keep the paragraph on one page |
| `START_KEEP_TOGETHER`, `STOP_KEEP_TOGETHER` | an unbreakable box; the contents must nest properly |
| `SHRINK_PARAGRAPH`, `STRETCH_PARAGRAPH` | fewer or more lines (`lines`, default 1) |
| `DO_BREAK_PAGE`, `DONT_BREAK_PAGE` | a good or bad place for a break (`strength` 0 to 4, default 4) |
| `FORCE_PAGE_BREAK_AND_FILL` | starts a new page |
| `LONG_PAGE`, `SHORT_PAGE` | lets the page grow or shrink (`lines`, default 1) |
