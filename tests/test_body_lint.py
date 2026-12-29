"""Google standing fix (2026-12-29): body lint rules + the Pulse gate.

Outlet names, hedge boilerplate, the contradictory "checked against at least
two" sources line, slug-anchored links to the wrong page, keyword-string FAQ
questions and mechanical slips must never come back."""
import re
from pathlib import Path

import pytest

from src.agents.content import body_lint as L
from src.agents.content import content_agent as ca

REPO = Path(__file__).resolve().parents[1]


def test_outlet_names_in_body_and_tables_are_caught():
    body = ("## Quick Reference\n| Shop | Payout (reported by PowerPyx) |\n|---|---|\n| Avery | $4,000 |\n\n"
            "According to KeenGamer the safe resets. Dexerto lists 15 shops.")
    hits = L.outlet_mentions(body)
    assert {"PowerPyx", "KeenGamer", "Dexerto"} <= set(hits)


def test_outlets_allowed_in_sources_credits_and_urls():
    body = ("Avery Pawn opens after Coffee Break.\n\n"
            "*Video: 100% Guides on YouTube*\n\n"
            "See [the pawn guide](/guides/gta-6-pawn-shop-robbery-guide).\n\n"
            "## Sources\n- PowerPyx\n- KeenGamer\n")
    assert L.outlet_mentions(body) == []


def test_rockstar_is_not_an_outlet():
    assert L.outlet_mentions("Rockstar confirmed the date. According to Rockstar, it is out.") == []


def test_extra_outlets_from_the_spec_are_blocked():
    assert L.outlet_mentions("Bloxodes Wiki says 64.", extra_names=["Bloxodes Wiki"])


def test_hedges_and_boilerplate_fail_the_gate():
    errs = L.lint_errors("Sources differ on this. Safest read: 15 shops. Multiple sources confirm it.\n"
                         "Every location, unlock and payout above was checked against at least two of these.")
    joined = " ".join(errs)
    assert "hedge boilerplate" in joined and "banned boilerplate" in joined


def test_clean_body_passes():
    content = ("Pawn shops unlock after the Chapter 2 mission Coffee Break. Not yet confirmed in-game: "
               "whether the safe code is randomized.\n\n## Frequently Asked Questions\n\n"
               "**When do pawn shops unlock?**\nAfter Coffee Break.")
    assert L.lint_errors(content, [{"question": "When do pawn shops unlock?", "answer": "After Coffee Break."}]) == []


def test_mechanical_fixes():
    fixed = L.fix_mechanical("Chapter 1,titled Tourist Trap.  See [Gta 6 Map](/map) in Gta 6.")
    assert "Chapter 1, titled" in fixed and "  " not in fixed and "Gta 6" not in fixed
    assert "](/map)" in fixed                       # URLs untouched
    assert L.fix_mechanical("$1,500 and 2,000") == "$1,500 and 2,000"   # numbers untouched


def test_faq_questions_become_sentence_case_questions():
    assert L.fix_faq_question("when do pawn shops unlock in Gta 6") == "When do pawn shops unlock in GTA 6?"
    assert L.faq_question_issue("where are all the Knife Flights located in GTA")
    assert L.faq_question_issue("Where are the Knife Flights?") is None


def test_slug_anchor_to_complete_guide_is_flagged():
    bad = L.mismatched_links("Check [Gta 6 Chapter 2 Missables Checking Out](/gta-6-complete-guide) first.")
    assert bad
    assert L.mismatched_links("![Vice City](/images/tier1/x.jpg) [complete guide](/gta-6-complete-guide)") == []


def test_link_validator_unlinks_dead_links_instead_of_fallback():
    class SB:
        def table(self, _):
            return self
        def select(self, *_):
            return self
        def eq(self, *_):
            return self
        def in_(self, *_):
            return self
        def insert(self, *_):
            return self
        def execute(self):
            return type("R", (), {"data": []})()
    state = {"content": "See [Gta 6 Robberies Guide](/guides/gta-6-not-published-yet) now."}
    out = ca._node_link_validator(state, SB())
    assert out["content"] == "See GTA 6 Robberies Guide now."


def test_guide_writer_prompt_no_longer_asks_for_outlet_names():
    block = ca._guide_template_block({"guide_spec": {}, "article_type": "guide"})
    assert "naming the outlet" not in block
    assert "NEVER name another website" in block


def test_validator_blocks_outlets_on_guides_only():
    content = "Dexerto says the safe is in the back. " + "word " * 1300 + "\n\n| a | b |\n|---|---|\n| 1 | 2 |"
    base = {"word_count": 1300, "faq_pairs": [{"question": "Q one?", "answer": "A."}] * 3,
            "slug": "x", "excerpt": "e" * 150, "title": "t", "content": content}
    with pytest.raises(ca.ContentAgentError) as e:
        ca._node_validator({**base, "article_type": "evergreen"})
    assert "outlet names" in str(e.value.__cause__ or e.value)
    news = {**base, "article_type": "news", "word_count": 900}
    ca._node_validator(news)        # news keeps normal reporter attribution


def test_sources_boilerplate_cannot_come_back_in_components():
    for f in (REPO / "src").rglob("*.tsx"):
        text = f.read_text(encoding="utf-8")
        assert "checked against at least two" not in text, f
    assert "checked against at least two" not in (REPO / "src/agents/content/content_agent.py").read_text()
