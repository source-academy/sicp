# SICP: JavaScript, Python, and Scheme Editions

The sources of *Structure and Interpretation of Computer Programs* (SICP) adapted to JavaScript (SICP JS) and Python (SICPy), the original Scheme edition, and the scripts that turn them into PDF, web, JSON and Markdown. The [SICP JS preface](https://sourceacademy.org/sicpjs/prefaces03) gives the background on the JavaScript adaptation.

| Edition | Read | Comparison with Scheme | Programs and text |
| --- | --- | --- | --- |
| SICP JS | [PDF](https://sicp.sourceacademy.org/sicpjs.pdf), [interactive](https://sourceacademy.org/sicpjs) | [side by side](https://sicp.sourceacademy.org) | [zip](https://sicp.sourceacademy.org/sicpjs.zip), [Markdown](https://sicp.sourceacademy.org/sicpjs.md) |
| SICPy | [PDF](https://sicp.sourceacademy.org/sicpy.pdf), [interactive](https://sourceacademy.org/sicpy) | [side by side](https://sicp.sourceacademy.org/split_py) | [zip](https://sicp.sourceacademy.org/sicpy.zip), [Markdown](https://sicp.sourceacademy.org/sicpy.md) |
| Scheme (the original) | [PDF](https://sicp.sourceacademy.org/sicp.pdf) | | [zip](https://sicp.sourceacademy.org/sicp.zip), [Markdown](https://sicp.sourceacademy.org/sicp.md) |

## Documentation

* [Development](docs/development.md): setting up, building, testing and deploying.
* [Writing the book](docs/authoring.md): the XML sources and how to contribute to them, for example exercise solutions.
* [SICPy chatbot knowledge base](docs/chatbot-notes.md).
* [The textbooks in Source Academy](https://docs.sourceacademy.org/developer/architecture/textbooks): the published files and who reads them.

See also the [Resources for Learners, Educators and Researchers](https://about.sourceacademy.org/) and [About the SICP JS Project](https://sourceacademy.org/sicpjs/making-of).

## Licenses

[![CC BY-SA 4.0][cc-by-nc-sa-image]][cc-by-nc-sa]

The [print version of SICP JS](https://mitpress.mit.edu/9780262543231/structure-and-interpretation-of-computer-programs/) and the [ebook version](https://www.amazon.com/Structure-Interpretation-Computer-Programs-Engineering-ebook-dp-B094X8316F/dp/B094X8316F/ref=mt_other?_encoding=UTF8&me=&qid=) were published in 2022 by The MIT Press under a [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License][cc-by-nc-sa] (CC BY-NC-SA).

[![CC BY-SA 4.0][cc-by-sa-image]][cc-by-sa]

The text of SICP JS and SICPy is derived from the book *Structure and Interpretation of Computer Programs*, Second Edition, 1996, (SICP) by Harold Abelson and Gerald Jay Sussman, and is licensed by these original authors under a [Creative Commons Attribution-ShareAlike 4.0 International License][cc-by-sa] (CC BY-SA). SICP JS is licensed by adapters Martin Henz and Tobias Wrigstad under CC BY-SA; SICPy is licensed by adapter Martin Henz under CC BY-SA. The Scheme edition is an updated and corrected version of the original SICP, keeping its Scheme programs, under the same CC BY-SA license: where SICP JS corrects the original or brings its history and references up to date, the Scheme edition does too. The largest such correction is in section 3.5.2: the stream program that the original presents as the sieve of Eratosthenes does not implement that sieve, as [O'Neill (2009)](https://doi.org/10.1017/S0956796808007004) shows. SICP JS needed a major change to the text and index there, and the Scheme edition includes it. A [comparison edition](https://sicp.sourceacademy.org) indicates the changes that were made to SICP for the JavaScript edition; a [Scheme/Python comparison edition](https://sicp.sourceacademy.org/split_py) does the same for the Python edition. [Interactive SICP JS](https://sourceacademy.org/sicpjs) is licensed by Martin Henz, Tobias Wrigstad, and Samuel Fang under CC BY-SA; [Interactive SICPy](https://sourceacademy.org/sicpy) is licensed by Martin Henz and Samuel Fang under CC BY-SA. The figures in all versions are derived from figures created by Andres Raba in 2015, and are licensed by Martin Henz and Tobias Wrigstad under CC BY-SA.

Some solutions of exercises in the Scheme edition are by GitHub user [hjcapple](https://github.com/hjcapple/reading-sicp) and are used under the [MIT License](docs/licenses/hjcapple-reading-sicp.txt).

[<img src="static/img_original/gpl-v3.svg" alt="GPL 3" width="50">][gpl3]

The JavaScript programs in SICP JS and the Python programs in SICPy are derived from the Scheme programs in SICP and are licensed by their respective adapters (Martin Henz and Tobias Wrigstad for JavaScript; Martin Henz for Python) under the [GNU General Public License v3.0][gpl3].

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
All JavaScript and TypeScript programs that generate the SICP JS, SICPy, and Scheme versions are licensed by the contributors under the [Apache License Version 2][apache2].

[cc-by-sa]: http://creativecommons.org/licenses/by-sa/4.0/
[cc-by-sa-image]: https://licensebuttons.net/l/by-sa/4.0/88x31.png
[cc-by-nc-sa]: http://creativecommons.org/licenses/by-nc-sa/4.0/
[cc-by-nc-sa-image]: https://licensebuttons.net/l/by-nc-sa/4.0/88x31.png
[gpl3]: https://www.gnu.org/licenses/gpl-3.0.en.html
[apache2]: https://www.apache.org/licenses/LICENSE-2.0.txt
