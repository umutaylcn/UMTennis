# UMTennis

**ATP singles win probabilities, player histories and a public prediction record.**

[Live demo](https://prediction.umtennis.workers.dev) · [Web](https://github.com/umutaylcn/UMTennis) · [Mobile](https://github.com/umutaylcn/UMTennis-mobile) · [ML pipeline & API](https://github.com/umutaylcn/umtennis-api)

[![UMTennis web app](public/og.png)](https://prediction.umtennis.workers.dev)

In the 2023–2025 test, UMTennis predicted **174 more winners** than a strategy of always picking the higher-ranked player. [Compare the model with ATP rankings and Elo](#how-well-does-it-predict).

## Try it in a minute

1. Open **Showroom** and pick Federer vs. Nadal. Compare their win probabilities, surface Elo, recent form and head-to-head records. All nine matchups are hypothetical and stay out of the prediction record.
2. Press **Ctrl+K** or **⌘K** and search for a player. Follow their Elo over time, compare surfaces or open a tournament to inspect individual matches.
3. Open **Results** and filter by player, tournament, round or confidence. The chart and accuracy update with the selection. Open a match to compare the original pick with the winner and available match statistics.

On match days, **Matches** groups upcoming fixtures by date. Between events, it shows the next tournaments. **Rankings** lets you switch between current ratings, historical peaks and individual seasons on hard, clay and grass.

## How well does it predict?

The pipeline builds 119 pre-match features, including surface Elo, recent form and head-to-head records. Five model families were evaluated using expanding-window cross-validation. The selected ensemble combines **60% XGBoost and 40% logistic regression**.

**Full test · 7,892 matches (2023–2025).** UMTennis correctly predicted 5,224 winners. It also improved on general Elo for both probability metrics, log loss and Brier score.

| 2023–2025 test | Accuracy | ROC-AUC | Log loss ↓ | Brier score ↓ |
| --- | ---: | ---: | ---: | ---: |
| General Elo | 64.32% | 0.705 | 0.631 | 0.220 |
| UMTennis | 66.19% | 0.726 | 0.608 | 0.211 |

**ATP ranking comparison · 7,872 matches.** Excluding 20 matches with a missing pre-match rank, UMTennis picked 5,208 winners (**66.16%**) versus 5,034 (**63.95%**) for always choosing the higher-ranked player. That is a **2.21 percentage point** advantage on the same matches. [Year-by-year breakdown and calculation](https://github.com/umutaylcn/umtennis-api#atp-ranking-baseline)

The **Model** page shows the trade-off between accuracy and coverage. At 70% confidence or higher, accuracy was 78.01%, but only 3,133 matches qualified (39.70% of the test set).

**Results** measures a different sample: predictions recorded before real matches. At the November 2026 archive cutoff, 267 of 411 scored picks were correct (**64.96%**), with one additional void result. The live figure changes as results arrive. Historical player records without a prediction never count toward it.

[Model selection notebook](https://github.com/umutaylcn/umtennis-api/blob/main/notebooks/03_modeling.ipynb) · [Evaluation report](https://github.com/umutaylcn/umtennis-api/blob/main/reports/evaluation_report.json)

## How the site works

The Python pipeline calculates predictions **before** a visitor opens the site. Cloudflare Workers serves the React 19 and TypeScript app built with Vinext. Web and mobile read the same three public snapshots:

| Feed | What it supplies |
| --- | --- |
| [Upcoming](public/data/upcoming.json) | Fixtures, pre-match comparisons and probabilities |
| [Previous](public/data/previous.json) | Archived predictions and outcomes |
| [Elo archive](public/data/elo-archive.json) | Current, seasonal and peak ratings |

The browser needs no provider key or running Python service. It checks upcoming data every minute while visible and when the tab becomes active again. Player history is split into 64 files: the browser fetches the relevant file and decompresses just the selected player's records.

Favorites, saved matches, appearance and time zone stay in the browser. The production build can reopen cached content offline on HTTPS or localhost. New images and unseen history still need a connection. The interface supports English, Turkish, French, Spanish, German and Italian.

## Run locally

Use Node.js 22.13 or newer and pnpm.

```sh
pnpm install
pnpm dev
```

### Verify and preview

```sh
pnpm lint
pnpm test
```

The test command builds the app first. To preview the production Worker with its assets binding, run this after the build:

```sh
pnpm exec wrangler dev --local --config dist/server/wrangler.json --no-bundle --ip 127.0.0.1 --port 5189
```

<details>
<summary>Maintainers: refresh and verify player history</summary>

The profile archive keeps the historical mobile baseline and refreshes recent results from the reconciled singles backfill and annual CSVs during each data update. The exporter updates both players, replaces corrected statistics, and only rewrites affected files among 64 shards keyed by normalized player name. Only the requested shard is downloaded and only that player's block is decompressed. Prediction results are also merged in memory. Matches without a prior prediction appear in profiles only. A box score is attached only when the players, surface, event, date window and outcome agree. The identity correction is restricted to the matching November 2026 Elo snapshot. Ratings and predictions are never recomputed in the browser.

Before publishing, run the following from the web repository with Python and pandas in the local data environment. The first command is part of the normal update pipeline. The second checks freshness without writing. The live Worker is named `prediction` on the `umtennis.workers.dev` subdomain. Use `--name prediction` with the fresh `dist/server/wrangler.json` after the build tests pass. Publish changed files under `public/history/` alongside the three feeds. Keep all annual CSVs starting in 2026. The year in the cumulative backfill filename identifies the historical cutoff.

```sh
python scripts/export_profile_history.py --data ../backend-service/data
python scripts/export_profile_history.py --data ../backend-service/data --check
python -m pytest tests/test_profile_export.py
```

</details>

## Sources and credits

Historical sources include [Jeff Sackmann's ATP data](https://github.com/JeffSackmann/tennis_atp) under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) and the [Aneeshers archive](https://github.com/Aneeshers/tennis-sackmann-archive). See [player photo sources](PLAYER_PHOTO_SOURCES.md) for image credits.

UMTennis is an educational portfolio project. Predictions are probabilistic and must not be interpreted as guaranteed outcomes or financial advice. Player images belong to their respective rights holders and are used for non-commercial demonstration purposes.

## Author

Developed by [Umut Ali Yalçın](https://github.com/umutaylcn).
