"""Body lint for published-quality articles (Kelvin, Google standing fix, 2026-12-29).

Google crawled the launch guides but mostly declined to index them. The audit
found pages that read as summaries of other sites: outlet names all through the
body ("reported by PowerPyx" x9 on one guide), the same hedge lines on every
page, a "checked against at least two sources" claim the body contradicted,
pre-launch phrasing after launch, and small mechanical slips ("Chapter 1,titled",
"Gta 6" link anchors).

One module, three users:
  * content_agent._node_validator -- new articles fail the gate (lint_errors)
  * scripts / the revision agent  -- measure and clean existing articles
  * tests/test_body_lint.py       -- keeps every rule from coming back

"Body" here is everything except the Sources section (rendered from
articles.sources, not the markdown) and the credit lines. Outlet names are
allowed only in Sources and video/image credit lines. The FAQ section counts
as body for this lint: FAQ answers must not name outlets either.
"""
from __future__ import annotations

import re
from typing import Iterable

# Outlets and creators the research cites. Names only, never Rockstar itself:
# "Rockstar confirmed" is the developer, not a third-party outlet.
OUTLET_NAMES: tuple[str, ...] = (
    "PowerPyx", "Dexerto", "GAMES.GG", "games.gg", "KeenGamer", "Keengamer", "Insider Gaming",
    "Push Square", "Video Games Chronicle", "VGC", "Shacknews", "TechRadar", "TweakTown",
    "GTABoom", "GTA BOOM", "GTA Boom", "Beebom", "GamesRadar", "Kotaku", "GamesFuze", "Gfinity",
    "PC Gamer", "Red Bull Gaming", "Notebookcheck", "FinalBoss", "GGRecon", "GameWith",
    "Gaming Trend", "MeowDB", "GamerGuides", "Gamer Guides", "Bloxodes", "GamingProMax", "GamingBolt",
    "RTINGS", "gta.wiki", "GTA Wiki", "Output Lag", "OutputLag", "The Big Lead", "TwistedVoxel",
    "ShowGamer", "Game Rant", "GameRant", "Wccftech", "Game Informer", "Pure Xbox", "ComicBook.com",
    "RaidDex", "Tech4Gamers", "Sixth Star", "The Droid Guy", "MobileSyrup", "Outlook Respawn",
    "MP1st", "NoobFeed", "FandomWire", "GamerBlurb", "Timesaver.gg", "DETONATED", "eGamers",
    "GameLeap", "Gematsu", "Tom's Guide", "TechWiser", "IGN", "GameSpot", "Eurogamer", "Polygon",
    "Sportskeeda", "TheGamer", "Game8", "Fextralife", "Rockstar Intel", "GTAForums", "GTABase",
    "gtabase", "Gtabase", "Map Genie", "MapGenie", "Fandom", "Reddit", "r/GTA6", "r/GTAVI",
    "Gamepressure", "Screen Rant", "ScreenRant", "Forbes", "Bloomberg", "Jason Schreier",
    "Tom Henderson", "Windows Central", "Digital Foundry", "Gaming Bible", "GAMINGbible",
    "VG247", "Destructoid", "Rock Paper Shotgun", "Attack of the Fanboy", "Twinfinite",
    "Prima Games", "Charlie INTEL", "CharlieIntel", "Esports.gg", "esports.gg", "GINX",
    "Hardcore Gamer", "Nintendo Life", "Gamerant", "GTA6Map", "gta6map", "Sixth Star",
    "100% Guides", "PhillyBeatzGames", "WiLLiSGaming", "TagBackTV", "Postmode", "No Fast Travel",
    "JasonDunna", "Jay Dunna", "Jason Dunna", "GTA Series Videos", "Gtamen", "Typical Gamer",
)

# Generic attribution phrasings -- "according to X", "per X", "X reports" --
# also count when X is not in the list, as long as X is a capitalized name.
_ATTRIBUTION_RES = (
    re.compile(r"\baccording to (?!Rockstar\b|the game\b|the in-game\b|in-game\b)[A-Z][\w.&'+-]*", re.U),
    re.compile(r"\b(?:reported|documented|listed|confirmed|flagged|tested) by (?!Rockstar\b)[A-Z][\w.&'+-]*", re.U),
    re.compile(r"\bper (?!Rockstar\b|the\b|cent\b|hour\b|day\b|run\b|mission\b|shop\b|store\b|visit\b|minute\b)[A-Z][\w.&'+-]+\b(?:'s)?", re.U),
)

# Hedge boilerplate that repeated across every launch guide.
HEDGE_PHRASES: tuple[str, ...] = (
    "sources differ", "safest read", "sources disagree", "multiple sources confirm",
    "reported, not final", "multiple outlets", "several outlets", "one outlet", "other outlets",
    "single source", "single-source", "a single outlet", "two independent sources",
    "two sources confirm", "both sources", "one source", "most sources", "some sources",
)

# The Sources boilerplate the body contradicted (removed 2026-12-29). Never again.
BANNED_BOILERPLATE: tuple[str, ...] = (
    "checked against at least two",
    "every location, unlock and payout above was checked",
)

# Pre-launch framing. GTA 6 launched 2026-11-19; a published page that still
# talks like the game is not out reads as stale.
PRELAUNCH_RES = (
    re.compile(r"\bwhat we know\b", re.I),
    re.compile(r"\bwhat to expect\b", re.I),
    re.compile(r"\bat launch\b", re.I),
    re.compile(r"\brumou?red\b", re.I),
    re.compile(r"\bexpected to\b", re.I),
    re.compile(r"\bcountdown\b", re.I),
    re.compile(r"\bwhen it releases\b", re.I),
    re.compile(r"\bwhen (?:gta 6|gta vi|the game) (?:launches|releases|comes out)\b", re.I),
    re.compile(r"\bahead of (?:launch|release)\b", re.I),
    re.compile(r"\bpre-?order\b", re.I),
)

_SOURCES_HEADING_RE = re.compile(r"^#{2,3}\s*(?:sources|sources and references|references)\s*:?\s*$",
                                 re.I | re.M)
_CREDIT_LINE_RE = re.compile(
    r"^\s*(?:\*(?:image credit|screenshot|video|source|photo|map)\b[^\n]*\*|_(?:video|image)[^\n]*_)\s*$", re.I)
_LINK_URL_RE = re.compile(r"\]\([^)]*\)")         # drop link targets: outlet domains in URLs are fine
_MD_LINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")


def body_text(content: str) -> str:
    """Content minus the Sources section, credit lines and link URLs."""
    if not content:
        return ""
    m = _SOURCES_HEADING_RE.search(content)
    if m:
        nxt = re.compile(r"\n##\s").search(content, m.end())
        content = content[:m.start()] + (content[nxt.start():] if nxt else "")
    lines = [ln for ln in content.split("\n") if not _CREDIT_LINE_RE.match(ln)]
    return _LINK_URL_RE.sub("]", "\n".join(lines))


def _name_re(name: str) -> re.Pattern:
    # Short all-caps names (IGN, VGC) must match case-sensitively and as words.
    flags = 0 if (name.isupper() and len(name) <= 5) else re.I
    return re.compile(r"(?<![\w/.])" + re.escape(name) + r"(?![\w])", flags)


def _unique(names: Iterable[str]) -> list[str]:
    seen, out = set(), []
    for n in names:
        if n and n.lower() not in seen:
            seen.add(n.lower()); out.append(n)
    return out


_OUTLET_RES = [(n, _name_re(n)) for n in _unique(OUTLET_NAMES)]


_GAME_WORDS = {"vice", "rockstar", "rockstar games", "rockstar support", "playstation", "xbox", "sony",
               "microsoft", "lg", "secretlab", "samsung", "amazon", "steam", "youtube", "netflix", "spotify"}


def outlet_mentions(text: str, extra_names: Iterable[str] = ()) -> list[str]:
    """Every outlet/creator name or attribution phrase found in body text."""
    body = body_text(text)
    hits: list[str] = []
    known = {n.lower() for n, _ in _OUTLET_RES}
    # Source labels that are also game words or the product under review
    # ("Vice" the magazine vs Vice City) are not treated as outlet names.
    extra_names = [n for n in extra_names if n and n.lower() not in _GAME_WORDS]
    pats = list(_OUTLET_RES) + [(n, _name_re(n)) for n in _unique(extra_names)
                                if len(n) >= 3 and n.lower() not in known]
    for name, rx in pats:
        hits += [name] * len(rx.findall(body))
    for rx in _ATTRIBUTION_RES:
        for m in rx.finditer(body):
            word = m.group(0).split()[-1]
            if not any(word.lower().startswith(n.lower()[:4]) for n, _ in pats):   # not already counted
                hits.append(m.group(0))
    return hits


def hedge_mentions(text: str) -> list[str]:
    low = body_text(text).lower()
    return [p for p in HEDGE_PHRASES for _ in range(low.count(p))]


def prelaunch_mentions(text: str) -> list[str]:
    body = body_text(text)
    return [m.group(0) for rx in PRELAUNCH_RES for m in rx.finditer(body)]


def mechanical_issues(text: str) -> list[str]:
    """Typos the pipeline can always fix without changing meaning."""
    out = []
    body = body_text(text)
    for m in re.finditer(r"[A-Za-z0-9\)],(?=[A-Za-z])", body):          # "Chapter 1,titled"
        ctx = body[max(0, m.start() - 12): m.end() + 12]
        if not re.search(r"\d,\d", ctx):
            out.append(f"missing space after comma: {ctx!r}")
    for m in re.finditer(r"(?<=\S)  +(?=\S)", body):
        out.append(f"double space: {body[max(0, m.start() - 15): m.end() + 15]!r}")
    for m in re.finditer(r"(?<=\S) +,(?= )", body):
        out.append(f"space before comma: {body[max(0, m.start() - 15): m.end() + 15]!r}")
    for m in re.finditer(r"\bGta (?:6|VI)\b", body):
        out.append(f"'{m.group(0)}' should be 'GTA {m.group(0)[4:]}'")
    for ui in ("🇺🇸Translate", "Translate this page", "Share this article"):
        if ui in body:
            out.append(f"stray UI text {ui!r}")
    return out


def fix_mechanical(text: str) -> str:
    """Apply the safe mechanical fixes. Never touches URLs or code spans."""
    def fix_seg(seg: str) -> str:
        seg = re.sub(r"(?<=[A-Za-z0-9\)]),(?=[A-Za-z])", ", ", seg)
        seg = re.sub(r"(?<=\S) +,(?= )", ",", seg)        # "2026 , Bad Bunny" (stripped dash)
        seg = re.sub(r"(?<=\S)  +(?=\S)", " ", seg)
        seg = re.sub(r"\bGta (6|VI)\b", r"GTA \1", seg)
        return seg
    parts = re.split(r"(\]\([^)]*\)|`[^`]*`|\{\{[^}]*\}\}|^\|.*\|$)", text, flags=re.M)
    out = []
    for i, p in enumerate(parts):
        if i % 2 == 1 and not p.startswith("|"):
            out.append(p)
        elif i % 2 == 1:   # table row: fix cells but keep pipes
            out.append(fix_seg(p))
        else:
            out.append(fix_seg(p))
    return "".join(out)


def faq_question_issue(q: str) -> str | None:
    q = q.strip()
    if not q:
        return "empty FAQ question"
    if q[0].islower():
        return f"FAQ question should start with a capital: {q!r}"
    if not q.endswith("?"):
        return f"FAQ question should be a question ending in '?': {q!r}"
    return None


def mismatched_links(text: str) -> list[str]:
    """Internal links whose anchor names a different page than the target.

    The real failure (2026-12-29 audit): the link validator rewrote links to
    not-yet-published sibling guides to /gta-6-complete-guide but kept the
    slug-derived anchor, so "[Gta 6 Chapter 2 Missables Checking Out]" and
    "[Gta 6 Robberies Guide]" both landed on the complete guide. Flags:
      * any link to /gta-6-complete-guide whose anchor isn't about the complete guide
      * any title-style anchor ("GTA 6 ...") that shares no word with its target slug
    Images (![alt](...)) are never links here."""
    out = []
    stop = {"gta", "6", "vi", "the", "a", "and", "of", "in", "to", "how", "all", "every", "your", "for"}
    for anchor, href in re.findall(r"(?<!!)\[([^\]]+)\]\((/[^)\s]*)\)", text or ""):
        path = href.split("#")[0].rstrip("/")
        if path.startswith("/images/"):
            continue
        if path == "/gta-6-complete-guide":
            if "complete guide" not in anchor.lower():
                out.append(f"[{anchor}]({href})")
            continue
        if re.match(r"(?i)gta (?:6|vi)\b", anchor):
            slug = path.split("/")[-1]
            a = {w for w in re.findall(r"[a-z0-9]+", anchor.lower()) if w not in stop}
            s_ = {w for w in slug.split("-") if w not in stop}
            stem = lambda w: w[:5]
            if a and s_ and not ({stem(w) for w in a} & {stem(w) for w in s_}):
                out.append(f"[{anchor}]({href})")
    return out


def lint_errors(content: str, faq_pairs: list | None = None, extra_outlets: Iterable[str] = (),
                excerpt: str = "") -> list[str]:
    """Hard gate for new articles. Empty list = clean."""
    errors: list[str] = []
    outlets = outlet_mentions(content, extra_outlets)
    faq_text = "\n".join(f"{p.get('question', '')}\n{p.get('answer', '')}" for p in (faq_pairs or [])
                         if isinstance(p, dict))
    outlets += outlet_mentions(faq_text, extra_outlets)
    if outlets:
        errors.append(f"outlet names in the body/FAQ (only allowed in Sources and credit lines): "
                      f"{sorted(set(outlets))[:12]}")
    hedges = hedge_mentions(content + "\n" + faq_text)
    if hedges:
        errors.append(f"hedge boilerplate in the body: {sorted(set(hedges))}")
    low = (content + "\n" + faq_text).lower()
    for b in BANNED_BOILERPLATE:
        if b in low:
            errors.append(f"banned boilerplate sentence: {b!r}")
    mech = mechanical_issues(content)
    if mech:
        errors.append(f"mechanical issues: {mech[:6]}")
    for p in faq_pairs or []:
        if isinstance(p, dict):
            issue = faq_question_issue(p.get("question", ""))
            if issue:
                errors.append(issue)
    bad_links = mismatched_links(content)
    if bad_links:
        errors.append(f"link anchors that don't match their target: {bad_links[:6]}")
    if excerpt and re.search(r"\bevery (?:location|spot|single)\b", excerpt, re.I) \
            and re.search(r"\bregions? only\b|\bnot yet (?:mapped|confirmed)\b", content, re.I):
        errors.append("meta description promises every location but the body gives regions only")
    return errors


def fix_faq_question(q: str) -> str:
    """Sentence case + question mark: 'when do pawn shops unlock' ->
    'When do pawn shops unlock?'. Keeps proper nouns/acronyms as written."""
    q = re.sub(r"\s+", " ", (q or "").strip())
    if not q:
        return q
    q = q[0].upper() + q[1:]
    q = re.sub(r"\bGta (6|VI)\b", r"GTA \1", q)
    if not q.endswith("?"):
        q = q.rstrip(".!:;,") + "?"
    return q


def fix_faq_pairs(pairs: list) -> list:
    out = []
    for p in pairs or []:
        if isinstance(p, dict):
            p = {**p, "question": fix_faq_question(p.get("question", "")),
                 "answer": fix_mechanical(p.get("answer", ""))}
        out.append(p)
    return out
