from pathlib import Path

ROOT = Path(__file__).resolve().parent


def apply(studio):
    insertions = {
        b' function placeUtilities() {': (ROOT / 'mold-menu.js').read_bytes(),
        b'/* Shared application frame; fixed right-side controls and a flexible document lane. */': (ROOT / 'mold-menu.css').read_bytes(),
    }
    for marker, content in insertions.items():
        if studio.count(marker) != 1:
            raise ValueError(f'Missing menu hook: {marker!r}')
        if content + marker not in studio:
            studio = studio.replace(marker, content + marker)
    default = b"const menu=shell.querySelector('.fv83-menu-actions');"
    grouped = b"const menu=shell.querySelector('[data-account-menu]') || shell.querySelector('.fv83-menu-actions');"
    if grouped not in studio:
        if studio.count(default) != 1:
            raise ValueError('Missing account action')
        studio = studio.replace(default, grouped)
    outer = b"document.querySelectorAll('.fv83-top details[open]')"
    scoped = b"document.querySelectorAll('.fv83-top details[open]:not(.fv-mold-menu-group)')"
    if scoped not in studio:
        if studio.count(outer) != 2:
            raise ValueError("Missing toolbar dismissal handlers")
        studio = studio.replace(outer, scoped)
    return studio
