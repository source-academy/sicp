"""Imports solutions of the Scheme edition from hjcapple/reading-sicp (MIT).

Usage: python3 scripts/import_scheme_solutions.py <checkout> <chapter>

Build the Scheme JSON first (SICP_EDITION=scm yarn json): an exercise gets a
solution only if the web edition shows none, so running this again changes
nothing. Only code is imported. The write-ups of the collection are in Chinese.
"""

import json
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
SOURCE = "https://github.com/hjcapple/reading-sicp"
CHINESE = re.compile(r"[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]")


def exercises_without_solution(chapter):
    """The numbers of the exercises, and of those that show no solution."""
    numbers, missing = set(), set()

    def walk(node):
        if isinstance(node, list):
            for item in node:
                walk(item)
        elif isinstance(node, dict):
            if node.get("tag") == "EXERCISE":
                number = int(node["title"].split(".")[1])
                numbers.add(number)
                if not node.get("solution"):
                    missing.add(number)
            walk(list(node.values()))

    for path in (ROOT / "json_scm").glob(f"{chapter}.*.json"):
        walk(json.loads(path.read_text()))
    if not numbers:
        sys.exit("No exercises in json_scm: run SICP_EDITION=scm yarn json")
    return numbers, missing


def natural(path):
    return [int(n) for n in re.findall(r"\d+", str(path))]


def book_order(path):
    # The introduction sectionN.xml comes before subsectionN.xml
    return natural(path.parent), path.stem.startswith("subsection"), natural(path.name)


def mask_comments(text):
    return re.sub(r"<!--.*?-->", lambda m: " " * len(m[0]), text, flags=re.S)


def in_javascript(text, position):
    """Whether the position is in a part that only SICP JS has."""
    before = text[:position]
    opened = re.findall(r"<JAVASCRIPT(?:\s[^<>]*)?(?<!/)>", before)
    return len(opened) > before.count("</JAVASCRIPT>")


def find_exercises(chapter):
    """(file, start, end) of each exercise, in the order of their numbers."""
    files = (ROOT / "xml" / f"chapter{chapter}").glob("section*/*.xml")
    found = []
    for path in sorted(files, key=book_order):
        text = mask_comments(path.read_text())
        for match in re.finditer(r"<EXERCISE\b.*?</EXERCISE>", text, re.S):
            if not in_javascript(text, match.start()):
                found.append((path, match.start(), match.end()))
    return found


def extract_code(source):
    """The program of a .scm file, without its header, tests and Chinese."""
    lines = []
    for line in source.splitlines():
        # A row of semicolons starts the tests
        if re.fullmatch(r";{5,}\s*", line):
            break
        if line.startswith("#lang") or line.startswith("(require rackunit"):
            continue
        if CHINESE.search(line):
            code = line.split(";", 1)[0].rstrip()
            if CHINESE.search(code):
                sys.exit(f"Chinese outside a comment: {line}")
            if not code:
                continue
            line = code
        lines.append(line.rstrip())
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def add_solution(exercise, code):
    credit = f'Solution by GitHub user <LINK address="{SOURCE}">hjcapple</LINK>:'
    scheme = (
        f"<SCHEME>\n      {credit}\n      <SNIPPET>\n        <SCHEME>\n"
        f"{escape(code)}\n        </SCHEME>\n      </SNIPPET>\n    </SCHEME>"
    )
    masked = mask_comments(exercise)
    start = masked.find("<SOLUTION>")
    if start < 0:
        end = exercise.rindex("</EXERCISE>")
        solution = f"<SOLUTION>\n    {scheme}\n  </SOLUTION>"
        return exercise[:end] + solution + exercise[end:]
    start += len("<SOLUTION>")
    end = masked.index("</SOLUTION>")
    # What is there is for JavaScript. No white space is added around it, so
    # that the output of SICP JS does not change.
    return (
        f"{exercise[:start]}<SPLIT><JAVASCRIPT>{exercise[start:end]}"
        f"</JAVASCRIPT>{scheme}</SPLIT>{exercise[end:]}"
    )


def main():
    checkout, chapter = Path(sys.argv[1]), int(sys.argv[2])
    numbers, missing = exercises_without_solution(chapter)
    exercises = find_exercises(chapter)
    if numbers != set(range(1, len(exercises) + 1)):
        # The collection numbers the exercises as the original does
        sys.exit("The exercises in xml/ do not match the numbers in json_scm")

    imported, without_code = [], []
    # Backwards, so that the positions of earlier exercises stay valid
    for number in sorted(missing, reverse=True):
        source = checkout / f"chapter_{chapter}" / f"exercise_{chapter}_{number}.scm"
        if not source.exists():
            without_code.append(number)
            continue
        path, start, end = exercises[number - 1]
        text = path.read_text()
        solution = add_solution(text[start:end], extract_code(source.read_text()))
        path.write_text(text[:start] + solution + text[end:])
        imported.append(number)

    for label, found in (("Imported", imported), ("No code", without_code)):
        print(f"{label}: {', '.join(f'{chapter}.{n}' for n in sorted(found)) or '-'}")


if __name__ == "__main__":
    main()
