"""Assemble release templates from explicitly named UTF-8 sources and binary assets."""
import base64
from collections import Counter
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
TOKEN = re.compile(r'\{\{FV:(file|base64|module):([\w./-]+)\}\}')


def once(text, marker, value, source):
    count = text.count(marker)
    if count != 1:
        raise ValueError(f'{source}: expected one {marker!r}, found {count}')
    return text.replace(marker, value, 1)


class Sources:
    def __init__(self, root=ROOT):
        self.root = root.resolve()
        self.references = Counter()

    def require_once(self, names, owner):
        for name in names:
            count = self.references[name]
            if count != 1:
                raise ValueError(f'{owner}: expected one source include for {name}, found {count}')

    def render(self, name, parents=()):
        path = (self.root / name).resolve()
        if not path.is_relative_to(self.root) or name in parents:
            raise ValueError(f'Invalid include chain: {" -> ".join((*parents, name))}')
        text = path.read_text(encoding='utf-8')
        return self.expand(text, name, parents)

    def expand(self, text, name, parents=()):
        # Check the template itself before expanding it, so an error names its owner.
        if '{{FV:' in TOKEN.sub('', text):
            raise ValueError(f'{name}: malformed source include')

        def expand(match):
            kind, child = match.groups()
            target = (self.root / child).resolve()
            if (not target.is_relative_to(self.root) or target.relative_to(self.root).as_posix() != child
                    or not target.is_file() or target.stat().st_size == 0):
                raise ValueError(f'{name}: missing, empty or invalid {child}')
            self.references[child] += 1
            if kind == 'base64':
                return base64.b64encode(target.read_bytes()).decode('ascii')
            contents = self.render(child, (*parents, name))
            if kind == 'module':
                # Each standalone CommonJS codec gets its own scope in the offline HTML.
                return "(() => { const module = { exports: {} };\n" + contents + "\nreturn module.exports; })()"
            return contents

        return TOKEN.sub(expand, text)


def studio_document(root=ROOT):
    sources = Sources(root)
    document = sources.render('studio/document.html')
    shared = json.loads((root / 'studio/shared-inputs.json').read_text(encoding='utf-8'))
    expected = set(shared)
    for path in (root / 'studio').rglob('*'):
        if path.is_file() and path.name not in ('document.html', 'shared-inputs.json') and not path.name.startswith('.'):
            expected.add(path.relative_to(root).as_posix())
    actual = set(sources.references)
    if expected != actual:
        raise ValueError(f'Studio source inventory: unused {sorted(expected-actual)}, undeclared {sorted(actual-expected)}')
    duplicates = [name for name, count in sources.references.items()
                  if count != 1 and not name.startswith('studio/assets/')]
    if duplicates:
        raise ValueError(f'Duplicate Studio source includes: {duplicates}')
    validate_studio(document)
    return document


# The account service removes this exact tag when it packages the offline download.
HOSTED_GUARD = '<script>if (!window.FervorHostedSession) location.replace("./" + location.search + location.hash)</script>'


def validate_studio(document):
    for marker in (HOSTED_GUARD, 'id="fv-startup"', 'id="fv-home-stage"'):
        if document.count(marker) != 1:
            raise ValueError(f'Studio release requires exactly one {marker!r}')
    skeleton = re.search(r'<script[^>]* id="fv-preview-skeleton"[^>]*>(.*?)</script>', document, re.S)
    if skeleton is None:
        raise ValueError('Studio release is missing the preview document')
    preview = json.loads(skeleton[1])
    tokens = Counter(preview['tokens'])
    placeholders = Counter(re.findall(r'%%(fv-preview-block-\d+)%%', preview['html']))
    blocks = Counter(re.findall(r'\bdata-fv-preview="(fv-preview-block-\d+)"', document))
    if tokens != placeholders or tokens != blocks or any(count != 1 for count in tokens.values()):
        raise ValueError('Studio preview blocks and document placeholders do not match')
