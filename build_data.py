#!/usr/bin/env python3
"""Build the compact JSON the web app reads, from open nflverse data.

    python3 build_data.py            # use cached downloads in data/raw
    python3 build_data.py --refresh  # re-download first

Sources (open data):
  nflverse-data  https://github.com/nflverse/nflverse-data  (weekly player stats, schedules)
  dynastyprocess https://github.com/dynastyprocess/data     (player id map, for Sleeper ids)
"""
import csv
import gzip
import io
import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data"
SEASONS = [2025, 2026]
NFLVERSE = "https://github.com/nflverse/nflverse-data/releases/download"
SOURCES = {
    "games.csv.gz": f"{NFLVERSE}/schedules/games.csv.gz",
    "db_playerids.csv": "https://raw.githubusercontent.com/dynastyprocess/data/master/files/db_playerids.csv",
    **{f"stats_player_week_{s}.csv.gz": f"{NFLVERSE}/stats_player/stats_player_week_{s}.csv.gz" for s in SEASONS},
}
POSITIONS = {"QB", "RB", "WR", "TE", "K"}

# short key in the app -> nflverse column(s) summed into it
STATS = {
    "cmp": ["completions"], "att": ["attempts"], "pyd": ["passing_yards"], "ptd": ["passing_tds"],
    "int": ["passing_interceptions"],
    "car": ["carries"], "ryd": ["rushing_yards"], "rtd": ["rushing_tds"],
    "tgt": ["targets"], "rec": ["receptions"], "cyd": ["receiving_yards"], "ctd": ["receiving_tds"],
    "ay": ["receiving_air_yards"],
    "fl": ["sack_fumbles_lost", "rushing_fumbles_lost", "receiving_fumbles_lost"],
    "tp": ["passing_2pt_conversions", "rushing_2pt_conversions", "receiving_2pt_conversions"],
    "std": ["special_teams_tds"],
    "fg19": ["fg_made_0_19"], "fg29": ["fg_made_20_29"], "fg39": ["fg_made_30_39"],
    "fg49": ["fg_made_40_49"], "fg59": ["fg_made_50_59"], "fg60": ["fg_made_60_"],
    "fgx": ["fg_missed"], "xp": ["pat_made"], "xpx": ["pat_missed"],
}
SHARES = {"ts": "target_share", "ays": "air_yards_share", "wopr": "wopr"}


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def read_csv(name):
    path = RAW / name
    opener = gzip.open if name.endswith(".gz") else open
    with opener(path, "rb") as fh:
        yield from csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8"))


def download(refresh):
    RAW.mkdir(parents=True, exist_ok=True)
    for name, url in SOURCES.items():
        path = RAW / name
        if path.exists() and not refresh:
            continue
        print("downloading", name)
        with urllib.request.urlopen(url, timeout=120) as resp:
            path.write_bytes(resp.read())


def build_season(season, sleeper_ids, games):
    players = {}
    for row in read_csv(f"stats_player_week_{season}.csv.gz"):
        if row["season_type"] != "REG" or row["position"] not in POSITIONS:
            continue
        game = {"w": int(row["week"]), "o": row["opponent_team"], "t": row["team"]}
        for key, cols in STATS.items():
            val = sum(num(row[c]) for c in cols)
            if val:
                game[key] = int(val) if val == int(val) else round(val, 2)
        for key, col in SHARES.items():
            val = num(row[col])
            if val:
                game[key] = round(val, 3)
        if len(game) == 3:  # no fantasy-relevant stats this week
            continue
        pid = row["player_id"]
        p = players.setdefault(pid, {
            "id": pid, "n": row["player_display_name"], "pos": row["position"],
            "img": row["headshot_url"], "sid": sleeper_ids.get(pid, ""), "g": [],
        })
        p["team"] = row["team"]  # most recent team wins
        p["g"].append(game)
    for p in players.values():
        p["g"].sort(key=lambda g: g["w"])

    sched = []
    for g in games:
        if g["season"] != str(season) or g["game_type"] != "REG":
            continue
        played = g["home_score"] not in ("", "NA")
        sched.append({
            "w": int(g["week"]), "day": g["gameday"], "away": g["away_team"], "home": g["home_team"],
            "as": int(num(g["away_score"])) if played else None,
            "hs": int(num(g["home_score"])) if played else None,
            # nflverse spread_line is from the home team's side: positive = home favoured
            "spread": num(g["spread_line"]) if g["spread_line"] not in ("", "NA") else None,
            "total": num(g["total_line"]) if g["total_line"] not in ("", "NA") else None,
        })
    weeks = sorted({g["w"] for p in players.values() for g in p["g"]})
    return {"season": season, "weeks": weeks, "players": list(players.values()), "games": sched}


def main():
    download("--refresh" in sys.argv)
    sleeper_ids = {r["gsis_id"]: r["sleeper_id"] for r in read_csv("db_playerids.csv")
                   if r["gsis_id"] not in ("", "NA") and r["sleeper_id"] not in ("", "NA")}
    games = list(read_csv("games.csv.gz"))
    built = []
    for season in SEASONS:
        data = build_season(season, sleeper_ids, games)
        if not data["weeks"]:
            continue
        path = OUT / f"season_{season}.json"
        path.write_text(json.dumps(data, separators=(",", ":")))
        built.append(season)
        print(f"{path.name}: {len(data['players'])} players, weeks {data['weeks'][0]}-{data['weeks'][-1]}, "
              f"{path.stat().st_size / 1e6:.1f} MB")
    (OUT / "seasons.json").write_text(json.dumps(built))


if __name__ == "__main__":
    main()
