"""Refresh Remastered profile shards from already reconciled ATP singles results.

Date-only rows belong to the historical archive. Rebuild only the timestamped
tail, including late corrections, without touching predictions or running Elo.
"""
import argparse
import base64
import csv
import json
import os
import re
import tempfile
import unicodedata
import zlib
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

ALIASES = {
    "daniel adolfo vallejo": "adolfo daniel vallejo",
    "yunchaokete bu": "bu yunchaokete",
    "coleman chak lam wong": "coleman wong",
}
# Full names confirmed for these specific abbreviations in the 2026 tour
# results. Never use surname + initial as an identity across seasons.
TOUR_NAMES = {
    "Yunchaokete Bu": "Bu Yunchaokete",
    "Ruud C.": "Casper Ruud", "van Assche L.": "Luca Van Assche",
    "Struff J-L.": "Jan Lennard Struff", "Molcan A.": "Alex Molcan",
    "Baez S.": "Sebastian Baez", "Vallejo D.": "Adolfo Daniel Vallejo",
    "Carreno-Busta P.": "Pablo Carreno Busta", "Kopriva V.": "Vit Kopriva",
    "Auger-Aliassime F.": "Felix Auger Aliassime",
}


def key(name):
    name = unicodedata.normalize("NFKD", name).replace("ı", "i").replace("ß", "ss")
    name = re.sub(r"[\u0300-\u036f]", "", name).lower()
    normalized = re.sub("[^a-z0-9]+", " ", name).strip()
    return ALIASES.get(normalized, normalized)


def number(value):
    return round(float(value), 2) if value != "" and pd.notna(value) else None


def record(players, date, title, surface, stage, names, status, scores, lines, stats, tournament=None):
    if surface not in {"Hard", "Clay", "Grass", "Carpet"} or "Laver Cup" in title:
        return
    for i, name in enumerate(names):
        rows = players[key(name)]
        order = [i, 1-i]
        rows.append([date, title, surface, stage, names[1-i], i == 0, status,
                     [scores[j] for j in order], [[pair[j] for j in order] for pair in lines],
                     [stats[j] for j in order], tournament])


def csv_stats(row, side):
    stats = [number(row[side + "_" + col]) for col in (
        "aces", "double_faults", "service_points_won_perc", "return_points_won_perc", "break_points_saved_perc")]

    for index, value in enumerate(stats):
        if value is not None and (value < 0 or (index >= 2 and value > 100)):
            raise ValueError(f"Invalid match statistics for {row['match_id']}")
    return stats


def pack(rows):
    # Each player's block is independent. Avoid inflating the entire archive
    # into JS objects when opening a single match or player.
    data = json.dumps(rows, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return "z1:" + base64.b64encode(zlib.compress(data.encode("utf-8"), 9)).decode("ascii")


def shard(name):
    index = 0
    for char in name:
        index = (31 * index + ord(char)) % 64
    return index


def unpack(block):
    if not block.startswith("z1:"):
        raise ValueError("Unexpected profile format")
    return json.loads(zlib.decompress(base64.b64decode(block[3:], validate=True)))


def signature(name):
    # Only used for a unique match on one UTC day, never to rename a player.
    parts = key(name).split()
    if len(parts) < 2:
        return tuple(parts)
    if len(parts[-1]) == 1:
        return parts[0], parts[-1]
    return parts[-1], parts[0][0]


def read_scores(data):
    by_id, groups = {}, defaultdict(list)
    seasons = set()
    for path in sorted((data / "external").glob("20[0-9][0-9]-atp-season.csv")):
        year = int(path.name[:4])
        if year < 2026:
            continue
        seasons.add(year)
        with path.open(encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle, strict=True):
                if int(row["season_year"]) != year:
                    raise ValueError(f"Season mismatch in {path}")
                if row["tour_type"] != "1" or row["status"] != "FINISHED" or row["winner_code"] not in {"1", "2"}:
                    continue
                wid = int(row["match_id"])
                if wid in by_id:
                    raise ValueError(f"Duplicate provider ID {wid}")
                day = datetime.fromtimestamp(int(row["date_timestamp"]), timezone.utc).date()
                sides = ("home", "away") if row["winner_code"] == "1" else ("away", "home")
                by_id[wid] = (row, sides, day)
                if row["tournament"] == "Finals - Turin ATP (indoor)" and not row["round"]:
                    groups[(day, *(signature(row[side + "_name"]) for side in sides))].append(by_id[wid])
    return by_id, groups, seasons


def recent(data):
    by_id, groups, seasons = read_scores(data)
    frame = pd.read_pickle(data / "processed/atp_backfill_2026_current.pkl")
    if frame.empty or frame.provider_match_id.duplicated().any():
        raise ValueError("Empty or duplicate cumulative results")
    players = defaultdict(list)
    for m in frame.sort_values("played_at_utc", ascending=False).itertuples():
        day = m.played_at_utc.date()
        year = int(str(m.tourney_id)[:4])
        if year not in seasons:
            raise ValueError(f"Missing CSV for season {year}")
        names = [m.winner_name, m.loser_name]
        if year == 2026:
            names = [TOUR_NAMES.get(n, n) for n in names]
        candidate = by_id.get(int(m.provider_match_id))
        stage = m.round if pd.notna(m.round) else ("RR" if m.tourney_name == "Finals - Turin" else "")
        if not candidate and m.tourney_name == "Finals - Turin" and stage == "RR":
            choices = groups.get((day, *(signature(n) for n in names)), [])
            if len(choices) == 1:
                candidate = choices[0]
        stats, games = [[None]*5, [None]*5], []
        scores = [number(m.winner_sets), number(m.loser_sets)]
        if candidate and m.match_status != "defaulted":
            row, sides, recorded_day = candidate
            if (abs((recorded_day - day).days) > 1 or int(row["season_year"]) != year
                    or row["surface"].casefold() != m.surface.casefold()
                    or scores != [number(row[k+"_set_score"]) for k in sides]):
                raise ValueError(f"CSV/backfill mismatch for {m.provider_match_id}")
            stats = [csv_stats(row, k) for k in sides]
            for n in range(1, 6):
                pair = [number(row[f"{k}_set_{n}_score"]) for k in sides]
                if None not in pair:
                    games.append(pair)
        record(players, m.played_at_utc.isoformat(), m.tourney_name, m.surface, stage,
               names, m.match_status, scores, games, stats, str(m.tourney_id) if year > 2026 or year != day.year else None)
    return players


def export(data, folder, check=False):
    players = recent(data)
    changes = {}
    old_count = 0
    # Match IDs are absent from legacy blocks. Detect loss of a known box
    # score by its participants, event, day and stage, even if other rows grew.
    def detailed(rows):
        return {(row[0][:10], row[1], row[3], key(row[4])) for row in rows
                if len(row[0]) > 10 and any(n is not None for pair in row[9] for n in pair)}

    for index in range(64):
        path = folder / f"{index}.json"
        previous = json.loads(path.read_text(encoding="utf-8"))
        updated = {}
        for name in sorted(set(previous) | {n for n in players if shard(n) == index}):
            if shard(name) != index:
                raise ValueError(f"Misplaced player in {path}")
            prior = unpack(previous[name]) if name in previous else []
            historic = [row for row in prior if len(row[0]) == 10]
            old_count += len(prior) - len(historic)
            rows = players.get(name, []) + historic
            if detailed(prior) - detailed(rows):
                raise ValueError(f"Missing previously published statistics for {name}")
            if rows:
                updated[name] = previous[name] if rows == prior else pack(rows)
        if previous != updated:
            changes[path] = json.dumps(updated, ensure_ascii=False, separators=(",", ":"))
    count = sum(map(len, players.values()))
    if count < old_count:
        raise ValueError(f"Recent results would shrink from {old_count//2} to {count//2}. Review before publishing.")
    print(f"Profiles: {count//2} post-cutoff matches, {len(changes)} changed shards.")
    if check and changes:
        raise ValueError("Profile history is stale")
    if not check:
        with tempfile.TemporaryDirectory(dir=folder.parent) as temp:
            for path, payload in changes.items():
                (Path(temp) / path.name).write_text(payload, encoding="utf-8")
            for path in changes:
                os.replace(Path(temp) / path.name, path)
    return len(changes)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", required=True, type=Path)
    parser.add_argument("--history", type=Path, default=Path(__file__).resolve().parents[1] / "public/history")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    export(args.data, args.history, args.check)
