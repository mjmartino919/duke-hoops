# Duke Hoops

A phone-first app for Duke men's basketball: schedule, scores, live game stats, player and team stats, ACC standings, the AP Top 25, former Duke players in the NBA and postgame press conferences. Personal project, not affiliated with Duke University or ESPN.

- `index.html`, `app.css`, `app.js`: the whole app. There is no build step.
- `theme.css`: the Editorial look, layered over `app.css`. Fonts are in `fonts/` (both under the SIL Open Font License).
- The Cameron Indoor opening screen is written straight into `index.html`, so it paints with the page. `icons/launch-4/` holds the plain blue still iPhones show before it starts, one per screen size, redrawn by `scripts/launch-stills.mjs`.
- `data/pressers.json`: the press conference for each game. `scripts/update-pressers.mjs` finds new ones on GoDuke.com, falls back to YouTube, and drops links that stop working.
- `data/nba.json`: every former Duke player on an NBA roster, with season averages. `scripts/update-nba.mjs` rebuilds it from ESPN's rosters.
- `.github/workflows/site.yml`: publishes the app to GitHub Pages, and refreshes both data files twice an hour from October to June.

Scores and stats come from ESPN's public, unofficial JSON feeds, read directly by the browser.
