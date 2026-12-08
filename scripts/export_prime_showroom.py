"""Score curated cross-era matches offline; never read or write live fixture caches."""

import argparse
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend-service" / "scripts"))

import joblib
import pandas as pd

from export_frontend_snapshot import PROJECT_ROOT, write_json
from tennis_ai.api import PredictionService
from tennis_ai.inference import EnsemblePredictor
from tennis_ai.presentation import PlayerPresentationService
from tennis_ai.state_engine import CurrentStateEngine


FEDERER = ("Roger Federer", 2006)
NADAL = ("Rafael Nadal", 2010)
DJOKOVIC = ("Novak Djokovic", 2011)
MURRAY = ("Andy Murray", 2016)
SAMPRAS = ("Pete Sampras", 1994)
AGASSI = ("Andre Agassi", 1995)
HEWITT = ("Lleyton Hewitt", 2002)
# Stable IDs belong exclusively to Showroom; they are not provider fixture IDs.
# Display the most recognizable matchups first, independent of model scores.
SCENARIOS = (
    (-101, FEDERER, NADAL, "Wimbledon", "Grass", "F"),
    (-102, NADAL, FEDERER, "Roland Garros", "Clay", "F"),
    (-103, FEDERER, DJOKOVIC, "US Open", "Hard", "SF"),
    (-104, DJOKOVIC, NADAL, "Australian Open", "Hard", "F"),
    (-105, SAMPRAS, AGASSI, "US Open", "Hard", "F"),
    (-107, MURRAY, HEWITT, "Wimbledon", "Grass", "F"),
    (-111, ("Jannik Sinner", 2026), ("Carlos Alcaraz", 2026), "Australian Open", "Hard", "F"),
    (-112, ("Alexander Zverev", 2026), ("Casper Ruud", 2026), "Roland Garros", "Clay", "SF"),
    (-113, ("Ben Shelton", 2026), ("Taylor Fritz", 2026), "Wimbledon", "Grass", "QF"),
)


def cutoff(year):
    return pd.Timestamp(f"{year + 1}-01-01", tz="UTC")


class ArchivePresentation(PlayerPresentationService):
    def _load(self, *, use_cache):
        names = {side[0] for _, left, right, *_ in SCENARIOS for side in (left, right)}
        self._load_archive_history(names)
        for rows in self._matches.values():
            rows.sort(key=lambda row: (row["played_at_utc"], row["sort_order"]))


def build_showroom(root):
    model_state = joblib.load(root / "models/current_state.joblib")
    predictor = EnsemblePredictor(root)
    history = pd.read_pickle(root / "data/processed/atp_model_data_1990_2026.pkl")
    dates = pd.to_datetime(history["tourney_date"])
    profile_root = ROOT / "tennis-sackmann-archive-main-aneeshers/tennis-sackmann-archive-main/atp"
    bios = pd.read_csv(profile_root / "atp_players.csv", usecols=["name_first", "name_last", "dob", "hand"])
    bios.index = bios["name_first"] + " " + bios["name_last"]
    replay = CurrentStateEngine(model_state.elo_config)
    presentation = ArchivePresentation(ROOT, replay, use_cache=False)
    current_year = model_state.state_as_of.year
    active = PlayerPresentationService(root, model_state)
    years = sorted({side[1] for _, left, right, *_ in SCENARIOS for side in (left, right) if side[1] < current_year})
    states, profiles, h2hs = {}, {}, {}
    for year, rows in history[dates.dt.year <= max(years)].groupby(dates.dt.year, sort=True):
        replay.bootstrap(rows)
        if year not in years:
            continue
        presentation._active_names = {name for name, player in replay.players.items() if player.last_season == year}
        presentation._rebuild_rankings()
        for match_id, left, right, _, surface, _ in SCENARIOS:
            for name, season in (left, right):
                if season == year:
                    player = replay.players[name]
                    if player.last_season != year or not player.surface_matches[surface]:
                        raise ValueError(f"No eligible snapshot for {name} ({year}, {surface})")
                    states[name, year] = deepcopy(player)
                    profiles[name, year, surface] = presentation.player_snapshot(name, surface, cutoff(year), player.rank)
            if year == min(left[1], right[1]):
                h2hs[match_id] = replay.head_to_head_snapshot(left[0], right[0], surface)

    for match_id, left, right, _, surface, _ in SCENARIOS:
        if left[1] == right[1] == current_year:
            for name, year in (left, right):
                player = model_state.players[name]
                states[name, year] = deepcopy(player)
                profiles[name, year, surface] = active.player_snapshot(name, surface, model_state.state_as_of + pd.Timedelta(seconds=1), player.rank)
            h2hs[match_id] = model_state.head_to_head_snapshot(left[0], right[0], surface)

    matches = []
    for match_id, left, right, tournament, surface, round_code in SCENARIOS:
        shared_year = min(left[1], right[1])
        # Both sides stay frozen at their own season, not aged to a common date.
        scenario = CurrentStateEngine(replace(model_state.elo_config, annual_regression=0))
        current = left[1] == right[1] == current_year
        state_as_of = model_state.state_as_of if current else cutoff(shared_year) - pd.Timedelta(seconds=1)
        start = state_as_of + pd.Timedelta(seconds=1)
        fixture = {"start_time_utc": start, "tournament_name": tournament, "surface": surface, "round": round_code}
        pair = tuple(sorted((left[0], right[0])))
        h2h = h2hs[match_id]
        ages, player_profiles = [], []
        for side, (name, year) in zip(("p1", "p2"), (left, right)):
            player = scenario.players[name] = deepcopy(states[name, year])
            scenario.h2h[pair][name] = h2h[f"{side}_wins"]
            scenario.surface_h2h[surface][pair][name] = h2h[f"{side}_surface_wins"]
            rank_points = player.rank_points
            # The 2009 points reform makes raw cross-era totals non-comparable.
            if (left[1] < 2009) != (right[1] < 2009):
                rank_points = player.rank_points = float("nan")
            bio = bios.loc[name]
            birthday = pd.to_datetime(str(int(bio.dob)), format="%Y%m%d")
            ages.append(scenario._age(birthday, state_as_of if current else cutoff(year) - pd.Timedelta(days=1)))
            player_profiles.append(profiles[name, year, surface])
            fixture.update({f"{side}_historical_name": name, f"{side}_current_rank": player.rank,
                            f"{side}_current_rank_points": rank_points, f"{side}_hand": bio.hand,
                            f"{side}_birthday": birthday})
        features = scenario.build_feature_row(pd.Series(fixture))
        # All curated fixtures are hypothetical Grand Slam matches with neither player
        # in a real draw; tournament-to-date statistics stay empty.
        for key, value in dict(draw_size=128, best_of=5, tourney_level="G", p1_seed=129, p2_seed=129,
                               p1_age=ages[0], p2_age=ages[1], age_difference=ages[0] - ages[1]).items():
            features[key] = value
        prediction = predictor.predict_frame(features)
        p1, p2 = player_profiles
        matches.append({
            **prediction, "match_id": match_id, "tournament_name": tournament, "surface": surface,
            "round": round_code, "start_time_utc": start.isoformat(), "schedule_precision": "date_only",
            "state_as_of_utc": state_as_of.isoformat(), "snapshot_kind": "current" if current else "season-end",
            "p1_season": left[1], "p2_season": right[1], "h2h_through_season": shared_year,
            "p1_id": None, "p2_id": None,
            "p1_rank": p1["atp_rank"], "p2_rank": p2["atp_rank"],
            "p1_elo_rank": p1["elo_rank"], "p2_elo_rank": p2["elo_rank"],
            "match_strength": PredictionService._match_strength(p1["atp_rank"], p2["atp_rank"], p1["elo_rank"], p2["elo_rank"]),
            "p1_profile": p1, "p2_profile": p2, "h2h": h2h,
        })
    return {"model": "production-ensemble", "snapshot": "season-end", "matches": matches}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "web/app/prime-showroom-data.json")
    args = parser.parse_args()
    write_json(args.output, build_showroom(PROJECT_ROOT))
