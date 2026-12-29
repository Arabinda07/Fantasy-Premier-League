"""Keep production season and web data read-only during pytest."""
import os
import shutil
import sys
from functools import partial
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent
PROTECTED = (ROOT / "data/2026-27", ROOT / "frontend/src/data", ROOT / "frontend/public/data")


def prevent_data_writes(event: str, args: tuple) -> None:
    """Block writes, including atomic replacements, before they damage fixtures."""
    if event == "open":
        if not args[2] & (os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_TRUNC):
            return
    elif event not in ("os.remove", "os.rename", "os.rmdir"):
        return
    for path in args[:2 if event == "os.rename" else 1]:
        if isinstance(path, int):
            continue
        target = Path(os.fsdecode(path)).resolve()
        if any(target.is_relative_to(directory) for directory in PROTECTED):
            pytest.fail(f"Test attempted to modify {target}. Use tmp_path.")


sys.addaudithook(prevent_data_writes)


@pytest.fixture(autouse=True)
def offline_guardrail(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep local credentials and cached verdicts out of the guardrail tests."""
    from model import pipeline_guardrail

    monkeypatch.setattr(
        pipeline_guardrail, "TypeSafeBridge",
        partial(pipeline_guardrail.TypeSafeBridge, api_key="", enable_cache=False),
    )


@pytest.fixture
def season_data(tmp_path: Path) -> str:
    """Copy only the season inputs exercised by the offline pipeline and sync tests."""
    root = tmp_path / "data"
    season = root / "2026-27"
    season.mkdir(parents=True)
    for pattern in ("*.csv", "*squad*.json", "gws/merged_gw.csv"):
        for source in PROTECTED[0].glob(pattern):
            target = season / source.relative_to(PROTECTED[0])
            target.parent.mkdir(exist_ok=True)
            shutil.copyfile(source, target)
    return str(root)
