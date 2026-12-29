"""Checks for rules that AGENTS.md used to state only in prose."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Copies of the element_type mapping that predate this check. Remove entries, never add them.
KNOWN_POSITION_COPIES = {"model/live_sync.py", "model/rolling_form.py", "model/set_pieces.py"}


def test_agents_md_links_resolve() -> None:
    links = re.findall(r"\]\(([^)#]+)", (ROOT / "AGENTS.md").read_text(encoding="utf-8"))
    assert links
    broken = [link for link in links if link.startswith("file:") or
              (not link.startswith("http") and not (ROOT / link).exists())]
    assert not broken, f"AGENTS.md links must be relative and exist: {broken}"


def test_element_type_mapping_only_in_positions_py() -> None:
    mapping = re.compile(r"""\b1['"]?\s*:\s*['"]GK""")
    sources = [*ROOT.glob("*.py"), *ROOT.glob("model/*.py"), *ROOT.glob("scripts/*.py"), *ROOT.glob("api/*.py")]
    copies = {
        path.relative_to(ROOT).as_posix()
        for path in sources
        if not path.name.startswith("test_") and path.name != "positions.py"
        and mapping.search(path.read_text(encoding="utf-8"))
    }
    assert copies <= KNOWN_POSITION_COPIES, f"Import from positions.py: {copies - KNOWN_POSITION_COPIES}"


def test_frontend_hex_colours_only_in_index_css() -> None:
    hex_colour = re.compile(r"#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b", re.IGNORECASE)
    offenders = [
        path.relative_to(ROOT).as_posix()
        for path in (ROOT / "frontend/src").rglob("*")
        if path.suffix in {".js", ".jsx", ".css"} and path.name != "index.css"
        and hex_colour.search(path.read_text(encoding="utf-8"))
    ]
    assert not offenders, f"Use a token from frontend/src/styles/index.css: {offenders}"
