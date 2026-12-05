"""Regenerate the two-colour reference files with pyembroidery 1.5.1."""
from pathlib import Path

from pyembroidery import COLOR_CHANGE, END, JUMP, STITCH, EmbPattern, write

ROOT = Path(__file__).resolve().parent
pattern = EmbPattern()
pattern.add_thread("#000000")
pattern.add_thread("#ff0000")
# Coordinates are tenths of a millimetre. Asymmetry detects axis flips.
for command, x, y in (
    (JUMP, -18, 13), (STITCH, 12, -14), (STITCH, 31, 9),
    (COLOR_CHANGE, 31, 9), (JUMP, -20, -8), (STITCH, 4, 19), (END, 4, 19),
):
    pattern.add_stitch_absolute(command, x, y)
for extension in ("jef", "pes", "dst", "exp"):
    write(pattern, str(ROOT / f"two-colour.{extension}"),
          {"encode": False, "date": "20260101000000"})
