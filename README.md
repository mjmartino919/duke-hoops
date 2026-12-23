# Duke Hoops

A phone-first app for Duke men's basketball: schedule, scores, live game stats, player and team stats, ACC standings, the AP Top 25 and postgame press conferences. Personal project, not affiliated with Duke University or ESPN.

- `index.html`, `app.css`, `app.js`: the whole app. There is no build step.
- `theme.css`: the Editorial look, layered over `app.css`. Fonts are in `fonts/` (both under the SIL Open Font License).
- `data/pressers.json`: the press conference for each game. `scripts/update-pressers.mjs` finds new ones on GoDuke.com, falls back to YouTube, and drops links that stop working.
- `.github/workflows/site.yml`: publishes the app to GitHub Pages, and checks for new press conferences twice an hour from November to April.

Scores and stats come from ESPN's public, unofficial JSON feeds, read directly by the browser.
