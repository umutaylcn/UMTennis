"""Offline regression for the profile-only data update."""
import json
import sys
from pathlib import Path

import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from export_profile_history import export, pack, shard, unpack


def test_season_opener_and_stat_correction(tmp_path):
    history = tmp_path / "history"
    history.mkdir()
    (tmp_path / "external").mkdir()
    (tmp_path / "processed").mkdir()
    old = [["2016-04-03", "Miami"]]
    for i in range(64):
        rows = {"first player": pack(old)} if i == shard("first player") else {}
        (history / f"{i}.json").write_text(json.dumps(rows))

    def player(name):
        return unpack(json.loads((history / f"{shard(name)}.json").read_text())[name])

    when = pd.Timestamp("2026-12-31T20:30:00Z")
    pd.DataFrame([dict(provider_match_id=123, played_at_utc=when, surface="Hard",
                       tourney_id="2027-Brisbane", tourney_name="Brisbane", round="R32",
                       winner_name="First Player", loser_name="Second Player", winner_sets=2,
                       loser_sets=0, match_status="completed")]).to_pickle(
                       tmp_path / "processed/atp_backfill_2026_current.pkl")
    row = dict(match_id=123, season_year=2027, date_timestamp=int(when.timestamp()),
               tour_type=1, winner_code=2, status="FINISHED", surface="Hard",
               home_name="Second Player", away_name="First Player", tournament="Brisbane ATP")
    for side, sets, scores in [("away", 2, [6, 6]), ("home", 0, [3, 2])]:
        row.update({f"{side}_set_score": sets, f"{side}_aces": 4, f"{side}_double_faults": 0,
                    f"{side}_service_points_won_perc": 64, f"{side}_return_points_won_perc": 36,
                    f"{side}_break_points_saved_perc": ""})
        for n, score in enumerate(scores + [""] * 3, 1):
            row[f"{side}_set_{n}_score"] = score

    def update(**changes):
        pd.DataFrame([{**row, **changes}]).to_csv(
            tmp_path / "external/2027-atp-season.csv", index=False)
        return export(tmp_path, history)

    assert update() == 2
    assert player("first player")[1:] == old
    assert player("first player")[0][8] == [[6, 3], [6, 2]]
    assert player("second player")[0][8] == [[3, 6], [2, 6]]
    assert player("first player")[0][10] == "2027-Brisbane"
    assert update() == 0
    assert update(away_aces=7) == 2
    assert player("first player")[0][9][0] == [7, 0, 64, 36, None]
    assert player("second player")[0][9][1][0] == 7
    assert len(player("second player")) == 1
    assert export(tmp_path, history, check=True) == 0
    for conflict in (dict(match_id=999), dict(home_set_score=1), dict(away_service_points_won_perc=110)):
        with pytest.raises(ValueError):
            update(**conflict)
        assert player("first player")[0][9][0][0] == 7
