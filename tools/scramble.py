#!/usr/bin/env python3
"""Scramble a statement, payslip or SMS sample so Claude sees its layout and nothing else.

Every digit becomes 9, and every letter a or A, except a short list of label
words. Lines mentioning a word on the drop list are removed whole. The script
prints only counts and kept label words, never document text.

Usage: python3 -I tools/scramble.py OUT_DIR FILE...
"""

import collections
import re
import subprocess
import sys
from pathlib import Path

# Generic labels and SMS template words, kept so the layout can be read.
KEEP = set("""
a account advance allowance allowances amount and at available balance bank
basic been bill brought by call card carried cash charge charges closing
code contribution contributions cpf cr credit currency date dbs debit
declined deduction deductions deposit deposits description details dr due
employee employer end ending earnings exchange fast fee fees for foreign
forward fraud from giro gross has hotline if in interest is limit made minimum
mode month net nets new no now number of on opening ordinary otp overtime page
pay payment payments paylah paynow period points pos post posting previous
purchase purchases rate rebate rebates received ref reference salary sent sgd
start statement summary the to total totals transaction transactions transfer
type unauthorised unauthorized uob usd value wages was with withdrawal
withdrawals year your ytd
""".split())

# Lines to remove entirely (compared with spaces and punctuation stripped).
DROP = ["healthchoice"]

LETTERS = re.compile(r"[^\W\d_]+")
DIGIT = re.compile(r"\d")


def text_of(path: Path) -> str:
    if path.suffix.lower() == ".pdf":
        r = subprocess.run(["pdftotext", "-layout", str(path), "-"], capture_output=True)
        if r.returncode != 0:
            raise RuntimeError(f"pdftotext exited {r.returncode}")
        return r.stdout.decode("utf-8", "replace")
    return path.read_text(encoding="utf-8", errors="replace")


def scramble_word(m: re.Match) -> str:
    w = m.group(0)
    if w.lower() in KEEP:
        return w
    return "".join("A" if c.isupper() else "a" for c in w)


def scramble(text: str) -> tuple[str, int, collections.Counter]:
    kept = collections.Counter()
    out, dropped = [], 0
    for line in text.split("\n"):
        flat = re.sub(r"[\W_]", "", line).lower()
        if any(d in flat for d in DROP):
            dropped += 1
            continue
        for w in LETTERS.findall(line):
            if w.lower() in KEEP:
                kept[w.lower()] += 1
        out.append(DIGIT.sub("9", LETTERS.sub(scramble_word, line)))
    return "\n".join(out), dropped, kept


def check(text: str) -> bool:
    """Every letter run is a kept word or only a/A, and every digit is 9."""
    for w in LETTERS.findall(text):
        if w.lower() not in KEEP and set(w) - {"a", "A"}:
            return False
    return set(DIGIT.findall(text)) <= {"9"}


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__.strip().splitlines()[-1])
        return 2
    out_dir = Path(sys.argv[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    status = 0
    for arg in sys.argv[2:]:
        path = Path(arg)
        try:
            text, dropped, kept = scramble(text_of(path))
            ok = check(text)
            (out_dir / f"{path.stem}.txt").write_text(text, encoding="utf-8")
            words = ", ".join(sorted(kept))
            print(f"{path.name}: {text.count(chr(10)) + 1} lines, {dropped} dropped, "
                  f"check {'ok' if ok else 'FAILED'}; kept: {words}")
            status |= 0 if ok else 1
        except Exception as e:  # never echo the message: it could quote the document
            print(f"{path.name}: failed ({type(e).__name__})")
            status = 1
    return status


if __name__ == "__main__":
    sys.exit(main())
