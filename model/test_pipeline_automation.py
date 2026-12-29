"""Unit tests for FPL Live Data Pipeline Automation Engine."""
import os
import sys
import tempfile
from unittest.mock import patch
import pytest
import pandas as pd

# Add repo root
REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

from model.pipeline_automation import (
    detect_active_gameweek,
    detect_international_break,
    record_price_snapshot,
    run_live_pipeline,
    PipelineResult,
    StageResult,
)


class TestDetectActiveGameweek:
    """Verify gameweek detection from local fixtures data and API fallback."""

    def test_detect_from_local_fixtures(self):
        """Should resolve current GW from local fixtures.csv when offline."""
        current_gw, next_gw, deadline = detect_active_gameweek(
            season='2026-27', data_root='data', offline=True,
        )
        # With actual 2026-27 data on disk (pre-season: no finished fixtures),
        # current_gw=0 and next_gw=1
        assert current_gw is not None
        assert next_gw is not None
        assert next_gw >= 1

    def test_detect_offline_returns_tuple(self):
        """Should always return a 3-tuple even if detection fails."""
        result = detect_active_gameweek(
            season='nonexistent-season', data_root='data', offline=True,
        )
        assert isinstance(result, tuple)
        assert len(result) == 3

    def test_detect_missing_season_returns_nones(self):
        """For a nonexistent season, all values should be None."""
        current_gw, next_gw, deadline = detect_active_gameweek(
            season='1999-00', data_root='data', offline=True,
        )
        assert current_gw is None
        assert next_gw is None
        assert deadline is None


class TestPriceSnapshotAndVelocity:
    """Verify daily price velocity snapshotting and alert generation."""

    def test_price_snapshot_creates_file(self, season_data):
        """Should create a price_history/<date>.csv file."""
        result = record_price_snapshot(season='2026-27', data_root=season_data)
        assert result.success is True
        assert 'alerts' in result.message

        # Verify the snapshot file was created
        price_dir = os.path.join(season_data, '2026-27', 'price_history')
        assert os.path.isdir(price_dir)

        csv_files = [f for f in os.listdir(price_dir) if f.endswith('.csv')]
        assert len(csv_files) >= 1

    def test_price_snapshot_content_structure(self, season_data):
        """Snapshot CSV should have required columns."""
        result = record_price_snapshot(season='2026-27', data_root=season_data)
        assert result.success

        price_dir = os.path.join(season_data, '2026-27', 'price_history')
        csv_files = sorted([f for f in os.listdir(price_dir) if f.endswith('.csv')])
        latest = pd.read_csv(os.path.join(price_dir, csv_files[-1]))

        required_cols = ['date', 'player_code', 'web_name', 'now_cost',
                         'net_velocity', 'velocity_ratio', 'trend']
        for col in required_cols:
            assert col in latest.columns, f"Missing column: {col}"

        # Trend values should be valid tiers
        valid_tiers = {'RISING_LOCK', 'RISING_ALERT', 'STABLE', 'FALLING_ALERT', 'FALLING_LOCK'}
        assert set(latest['trend'].unique()).issubset(valid_tiers)

    def test_price_snapshot_missing_season(self, season_data):
        """Should fail gracefully for nonexistent season."""
        result = record_price_snapshot(season='1999-00', data_root=season_data)
        assert result.success is False
        assert result.error is not None


class TestSyncModeExecution:
    """Verify pipeline execution in sync mode with offline fallback."""

    def test_offline_sync_pipeline(self, season_data):
        """Full offline sync should exercise all stages with local data."""
        result = run_live_pipeline(
            season='2026-27',
            gw=2,
            mode='sync',
            bank=0.0,
            free_transfers=1,
            horizon=2,
            data_root=season_data,
            offline=True,
            export_excel=False,
            export_json=False,
        )
        assert isinstance(result, PipelineResult)
        assert result.season == '2026-27'
        assert result.gameweek == 2
        assert result.mode == 'sync'
        # In offline mode, API sync reports success (skipped)
        api_stages = [s for s in result.stages if s.stage == 'api_sync']
        assert len(api_stages) == 1
        assert api_stages[0].success is True

    def test_sync_produces_price_snapshot(self, season_data):
        """Sync mode should always produce a price velocity snapshot."""
        result = run_live_pipeline(
            season='2026-27',
            gw=2,
            mode='sync',
            data_root=season_data,
            offline=True,
            export_excel=False,
            export_json=False,
        )
        price_stages = [s for s in result.stages if s.stage == 'price_snapshot']
        assert len(price_stages) == 1
        assert price_stages[0].success is True


class TestSolverOnlyMode:
    """Verify solver_only mode skips API, dataset, and prediction stages."""

    def test_solver_only_skips_early_stages(self, season_data):
        """solver_only should not include api_sync, price_snapshot, or predictions stages."""
        result = run_live_pipeline(
            season='2026-27',
            gw=2,
            mode='solver_only',
            offline=True,
            bank=0.0,
            free_transfers=1,
            horizon=2,
            data_root=season_data,
            export_excel=False,
            export_json=False,
        )
        assert isinstance(result, PipelineResult)
        assert result.mode == 'solver_only'

        stage_names = [s.stage for s in result.stages]
        assert 'api_sync' not in stage_names
        assert 'price_snapshot' not in stage_names
        assert 'dataset_rebuild' not in stage_names
        assert 'predictions' not in stage_names
        assert 'live_solver' in stage_names

    def test_solver_only_produces_solution(self, season_data):
        """solver_only should produce a valid solver result."""
        result = run_live_pipeline(
            season='2026-27',
            gw=2,
            mode='solver_only',
            offline=True,
            bank=0.0,
            free_transfers=1,
            horizon=2,
            data_root=season_data,
            export_excel=False,
            export_json=False,
        )
        solver_stages = [s for s in result.stages if s.stage == 'live_solver']
        assert len(solver_stages) == 1
        assert solver_stages[0].success is True
        assert 'xP' in solver_stages[0].message
        assert result.success, result.stages[-1].message


class TestErrorHandlingAndFallback:
    """Verify graceful degradation on missing data or API failures."""

    def test_pipeline_with_nonexistent_season(self, season_data):
        """Pipeline should handle nonexistent season data gracefully."""
        result = run_live_pipeline(
            season='1999-00',
            gw=1,
            mode='solver_only',
            data_root=season_data,
            offline=True,
            export_excel=False,
            export_json=False,
        )
        # Should complete (possibly with failures) but not crash
        assert isinstance(result, PipelineResult)

    def test_stage_result_structure(self):
        """StageResult should have correct fields."""
        sr = StageResult(stage='test', success=True, duration_seconds=1.5, message='OK')
        assert sr.stage == 'test'
        assert sr.success is True
        assert sr.duration_seconds == 1.5
        assert sr.message == 'OK'
        assert sr.error is None

    def test_pipeline_result_structure(self):
        """PipelineResult should have correct default fields."""
        pr = PipelineResult(
            season='2026-27', gameweek=1, mode='sync', success=True,
        )
        assert pr.season == '2026-27'
        assert pr.gameweek == 1
        assert pr.stages == []
        assert pr.price_alerts_count == 0
        assert pr.matchday_result is None

    def test_predictions_only_mode(self, season_data):
        """predictions_only should skip API, dataset, and solver stages."""
        result = run_live_pipeline(
            season='2026-27',
            gw=2,
            mode='predictions_only',
            data_root=season_data,
            offline=True,
            export_excel=False,
            export_json=False,
        )
        stage_names = [s.stage for s in result.stages]
        assert 'api_sync' not in stage_names
        assert 'price_snapshot' not in stage_names
        assert 'live_solver' not in stage_names
        assert 'predictions' in stage_names

    def test_pipeline_break_reduced_sync(self, season_data):
        """During international break, sync mode only does api_sync and price_snapshot."""
        with patch('model.pipeline_automation.detect_international_break', return_value=(True, 14, '2026-10-18T11:30:00Z')):
            result = run_live_pipeline(
                season='2026-27',
                gw=6,
                mode='sync',
                data_root=season_data,
                offline=True,
                export_excel=False,
                export_json=False,
            )
            stage_names = [s.stage for s in result.stages]
            assert 'api_sync' in stage_names
            assert 'price_snapshot' in stage_names
            assert 'predictions' not in stage_names
            assert 'live_solver' not in stage_names


class TestDetectInternationalBreak:
    """Verify international break detection logic and threshold handling."""

    def test_detect_break_real_data(self):
        """Should detect the current break or return a valid 3-tuple."""
        is_break, days, kickoff = detect_international_break(
            season='2026-27', data_root='data', offline=True, threshold_days=10
        )
        assert isinstance(is_break, bool)
        if kickoff is not None:
            assert isinstance(days, int)
            assert isinstance(kickoff, str)
            assert is_break == (days >= 10)

    def test_detect_break_custom_threshold(self):
        """With very high threshold, break should be False."""
        is_break, days, kickoff = detect_international_break(
            season='2026-27', data_root='data', offline=True, threshold_days=999
        )
        assert is_break is False

    def test_detect_break_nonexistent_season(self):
        """For nonexistent season, returns (False, None, None)."""
        is_break, days, kickoff = detect_international_break(
            season='nonexistent-season', data_root='data', offline=True
        )
        assert is_break is False
        assert days is None
        assert kickoff is None

    def test_detect_break_synthetic_fixture(self):
        """Test with temporary fixtures.csv having a fixture in 5 days vs 15 days."""
        with tempfile.TemporaryDirectory() as tmpdir:
            season_dir = os.path.join(tmpdir, '2026-27')
            os.makedirs(season_dir, exist_ok=True)
            fix_path = os.path.join(season_dir, 'fixtures.csv')

            # 5 days in future -> not a break at threshold 10
            future_5d = (pd.Timestamp.now(tz='UTC') + pd.Timedelta(days=5)).isoformat()
            pd.DataFrame([
                {'finished': False, 'kickoff_time': future_5d, 'event': 6}
            ]).to_csv(fix_path, index=False)

            is_b, d, _ = detect_international_break('2026-27', data_root=tmpdir, offline=True, threshold_days=10)
            assert is_b is False
            assert d == 5

            # 15 days in future -> is a break at threshold 10
            future_15d = (pd.Timestamp.now(tz='UTC') + pd.Timedelta(days=15)).isoformat()
            pd.DataFrame([
                {'finished': False, 'kickoff_time': future_15d, 'event': 6}
            ]).to_csv(fix_path, index=False)

            is_b, d, _ = detect_international_break('2026-27', data_root=tmpdir, offline=True, threshold_days=10)
            assert is_b is True
            assert d == 15


@pytest.mark.parametrize(('stage', 'success', 'code'), [
    ('live_solver', True, 0), ('frontend_enrichment', False, 1), ('pipeline_guardrail', False, 2),
])
def test_pipeline_exit_code(stage: str, success: bool, code: int) -> None:
    from model.pipeline_automation import main

    result = PipelineResult('2026-27', 2, 'sync', success, stages=[StageResult(stage, success, 0, '')])
    with patch.object(sys, 'argv', ['pipeline']), patch('model.pipeline_automation.run_live_pipeline', return_value=result):
        with pytest.raises(SystemExit) as exc:
            main()
    assert exc.value.code == code
