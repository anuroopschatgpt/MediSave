#!/usr/bin/env python3
"""Global mechanical sweep of UI anti-patterns (previous report findings 7 & 27).

- text-[10px] / text-[11px] -> text-xs  (12px floor for information-bearing text)
- text-[9px]  -> text-[10px]           (purely decorative badge counts)
- min-h-9     -> min-h-11              (36px -> 44px touch targets on chips/tabs/buttons)
Prints a per-file change count. Idempotent: safe to re-run.
"""
import re
from pathlib import Path

SRC = Path("/home/z/my-project/src")

# Order matters: promote 10/11px to text-xs FIRST, then 9px -> 10px last.
SWAPS = [
    (re.compile(r"text-\[10px\]"), "text-xs"),
    (re.compile(r"text-\[11px\]"), "text-xs"),
    (re.compile(r"text-\[9px\]"), "text-[10px]"),
    (re.compile(r"(?<![\w-])min-h-9(?![\w-])"), "min-h-11"),
]

changed = {}
for f in SRC.rglob("*.tsx"):
    text = f.read_text()
    original = text
    n = 0
    for rx, repl in SWAPS:
        text, k = rx.subn(repl, text)
        n += k
    if text != original:
        f.write_text(text)
        changed[str(f.relative_to(SRC))] = n

total = 0
for name, n in sorted(changed.items(), key=lambda kv: -kv[1]):
    print(f"{n:4d}  {name}")
    total += n
print(f"\nTotal replacements: {total} across {len(changed)} files")
