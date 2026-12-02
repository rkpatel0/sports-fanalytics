# Fanalytics

Fantasy football analytics in the browser, built on open NFL data. A rebuild of the 2014
`Nkiru` / `DraftSimulator` Python projects (rankings, value over replacement, draft simulation,
generated HTML reports) as a single static web app.

## Run

    python3 build_data.py            # builds data/season_*.json (add --refresh to re-download)
    python3 -m http.server 8765      # then open http://127.0.0.1:8765

No dependencies beyond Python 3 and a browser.

## Pages

- **Pulse** – leaders by position, risers and fallers, biggest games.
- **Rankings** – sortable table: points per game, trend, startable weeks, floor/ceiling, value over replacement.
- **Player** – weekly points, where the points come from, usage, next matchup, game log.
- **Consistency** – points per game against how often a player was actually startable.
- **Regression** – touchdown luck (actual vs. expected from yardage) and workload vs. production.
- **Matchups** – points allowed by each defence per position, implied team totals, best and toughest draws.
- **Draft Lab** – value curves, big board, snake mock draft against bots.
- **My League** – load a Sleeper league by id: power rankings, positional strength, start/sit, waiver targets.
- **Settings** – scoring and league shape; every number in the app follows them.

## Data

- [nflverse-data](https://github.com/nflverse/nflverse-data): weekly player stats, schedules and betting lines.
- [dynastyprocess](https://github.com/dynastyprocess/data): player id map (links nflverse players to Sleeper ids).
- Sleeper's public API is called from the browser only on the My League page.

Not modelled: team defences, injuries, kicker misses by distance.

## Layout

    build_data.py   download + compact the open data into data/season_<year>.json
    index.html      shell
    css/app.css     theme tokens (light/dark) and layout
    js/data.js      scoring and derived metrics
    js/charts.js    SVG/HTML chart helpers and tooltip
    js/views.js     pages, routing, events
