import json
from pathlib import Path

import pytest

from model.pipeline_automation import run_player_cost_enrichment_stage
from scripts import export_frontend_players


def test_refresh_player_projections(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(export_frontend_players, "REPO_ROOT", str(tmp_path))
    season = tmp_path / "data" / "2026-27"
    history = season / "price_history"
    history.mkdir(parents=True)
    (season / "fixture_predictions.csv").write_text(
        "gw,player_code,expected_points,now_cost\n18,900,0,62\n"
    )
    (season / "players_raw.csv").write_text("code,id,now_cost\n900,1,65\n")
    (history / "2026-12-29.csv").write_text(
        "date,player_code,net_velocity\n2026-12-29,900,-500\n"
    )
    assert run_player_cost_enrichment_stage("2026-27", 18, "data").success
    published = tmp_path / "frontend/public/data/players_full.json"
    [row] = json.loads(published.read_text())
    assert row["gw"] == 18 and row["expected_points"] == 0
    assert row["element_id"] == 1 and row["now_cost"] == 6.5
    assert row["price_net_velocity"] == -500
    assert not run_player_cost_enrichment_stage("2026-27", 19, "data").success
    assert json.loads(published.read_text()) == [row]
