"""Regression guard: the legal entity is THD Business Solutions LLC.

THD Agentic Systems is a brand, not an LLC. The author page, article
JSON-LD (worksFor) and LICENSE are public, so none of the site source may
name "THD Agentic Systems LLC" or Stripe's verified legal name as our
entity. Historical session logs under obsidian/ are deliberately excluded.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BANNED = ("THD Agentic Systems LLC", "Decoded Holdings")
SUFFIXES = {".py", ".ts", ".tsx", ".js", ".mjs", ".json", ".md"}


def _public_files():
    yield ROOT / "LICENSE"
    for base in ("src", "messages", "public", "api"):
        for path in (ROOT / base).rglob("*"):
            if path.is_file() and path.suffix in SUFFIXES and "node_modules" not in path.parts:
                yield path


def test_author_org_is_the_brand_with_legal_entity_description():
    text = (ROOT / "src" / "lib" / "author.ts").read_text(encoding="utf-8")
    assert "export const AUTHOR_ORG = 'THD Agentic Systems'" in text
    assert "a brand of THD Business Solutions LLC" in text


def test_no_wrong_entity_name_in_public_source():
    offenders = [
        f"{p.relative_to(ROOT)}: {b}"
        for p in _public_files()
        for b in BANNED
        if b in p.read_text(encoding="utf-8", errors="ignore")
    ]
    assert not offenders, offenders
