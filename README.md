# UMTennis Remastered

**ATP match predictions powered by leakage-free feature engineering, dual Elo ratings, and an XGBoost-Logistic Regression ensemble.**

[Live Demo](https://prediction.umtennis.workers.dev) · [Machine Learning API](https://github.com/umutaylcn/umtennis-api) · [API Health](https://umtennis-api.onrender.com/api/health)

![UMTennis match prediction platform](public/og.png)

## What it does

UMTennis turns upcoming ATP fixtures into interactive pre-match analysis. Select a match to compare:

- ATP ranking, general Elo, and surface-specific Elo
- last 5, last 10, and surface form
- career serve and return statistics
- overall and surface head-to-head records
- calibrated win probabilities and confidence levels
- match-strength ratings and surface-aware presentation

The match center adapts to the schedule. During a tournament it groups fixtures by day and supports multiple tournament and round selections. Between events it highlights the next four tournaments, the prediction track record, Elo leaders and three historical matchups.

- **Player profiles** show seasonal Elo, current and peak ratings, tournament outcomes, form, match scores and performance by surface. Press **Ctrl+K** or **Cmd+K** to find a player from any page.
- **Results** evaluates archived UMTennis predictions only. Tournament groups collapse independently. Accuracy follows the active filters and excludes defaults. Opening a result adds available match statistics.
- **Showroom** features nine hypothetical matchups. These never enter Results or the live schedule.
- **Rankings** supports current ratings, historical peaks, season snapshots and surface filters. Hover or focus a row to inspect its trend, or select a player to open the full profile.
- **Model** separates historical validation from the public prediction archive. Select a confidence threshold to compare accuracy and coverage.

Languages include English, Turkish, French, Spanish, German and Italian. The browser stores favorites, saved predictions, appearance and time zone locally. On HTTPS or localhost the production build can reopen previously loaded content offline. A fresh connection is required for unseen history and images.

## Model results

The production model is a probability ensemble of **60% XGBoost + 40% Logistic Regression**, selected with expanding-window cross-validation.

| Evaluation period | Accuracy | ROC-AUC | Log loss | Brier score |
| --- | ---: | ---: | ---: | ---: |
| 2023-2025 untouched test set | 66.2% | 0.726 | 0.608 | 0.211 |
| 2026 partial backtest | 66.0% | 0.733 | 0.602 | 0.208 |

Accuracy reaches **78.0% at >=70% model confidence** on the held-out evaluation set, covering roughly 39.7% of matches. Confidence thresholds are descriptive model diagnostics, not betting advice.

## Leakage-free pipeline

```text
Historical ATP matches
        ↓
Chronological audit and cleaning
        ↓
Pre-match state reconstruction
        ↓
119 features: Elo, surface Elo, form, H2H, ranking, tournament context
        ↓
Expanding-window cross-validation
        ↓
XGBoost + Logistic Regression ensemble
        ↓
Calibrated P(Player 1 wins)
```

Every stateful feature is calculated using only matches completed before the target match. Winner/loser columns are randomized into Player 1/Player 2 orientation to prevent target leakage.

## Tech stack

- **Frontend:** React 19, TypeScript, Next-compatible App Router, Vinext, CSS
- **Hosting:** Cloudflare Workers
- **API:** FastAPI, Python, pandas, scikit-learn, XGBoost
- **Data:** ATP match history and live upcoming-fixture provider

## Local development

Requirements: Node.js `>=22.13.0`.

```bash
pnpm install
pnpm dev
```

The frontend reads the existing Cloudflare-served snapshots at `/data/upcoming.json`, `/data/previous.json` and `/data/elo-archive.json`. No browser API key is needed. Upcoming predictions refresh every minute while the page is visible and when the tab regains visibility.

For a local production preview, use the built Worker with its assets binding. The standalone Vinext server does not provide that binding.

```bash
pnpm build
pnpm exec wrangler dev --local --config dist/server/wrangler.json --no-bundle --ip 127.0.0.1 --port 5189
```

### Historical data

The profile archive keeps the historical mobile baseline and refreshes recent results from the reconciled singles backfill and annual CSVs during each data update. The exporter updates both players, replaces corrected statistics, and only rewrites affected files among 64 shards keyed by normalized player name. Only the requested shard is downloaded and only that player's block is decompressed. Prediction results are also merged in memory. Matches without a prior prediction appear in profiles only. A box score is attached only when the players, surface, event, date window and outcome agree. The identity correction is restricted to the matching November 2026 Elo snapshot. Ratings and predictions are never recomputed in the browser.

Before publishing, run the following from the web repository with Python and pandas in the local data environment. The first command is part of the normal update pipeline. The second checks freshness without writing. The live Worker is named `prediction` on the `umtennis.workers.dev` subdomain. Use `--name prediction` with the fresh `dist/server/wrangler.json` after the build tests pass. Publish changed files under `public/history/` alongside the three feeds. Keep all annual CSVs starting in 2026. The year in the cumulative backfill filename identifies the historical cutoff.

```sh
python scripts/export_profile_history.py --data ../backend-service/data
python scripts/export_profile_history.py --data ../backend-service/data --check
python -m pytest tests/test_profile_export.py
```

Historical sources include [Jeff Sackmann's ATP data](https://github.com/JeffSackmann/tennis_atp) under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) and the [Aneeshers archive](https://github.com/Aneeshers/tennis-sackmann-archive). See [player photo sources](PLAYER_PHOTO_SOURCES.md) for image credits.

Useful commands:

```bash
pnpm build
pnpm test
pnpm lint
```

## Repository structure

```text
app/                 React pages, match dashboard, and responsive styles
public/backgrounds/  Surface-specific visual assets
public/history/      On-demand historical player records
public/players/      Prepared player portraits
tests/               Render and build checks
worker/              Cloudflare Worker entry point
```

The modeling code, notebooks, feature pipeline, and FastAPI service live in [umtennis-api](https://github.com/umutaylcn/umtennis-api).

## Disclaimer

UMTennis is an educational portfolio project. Predictions are probabilistic and must not be interpreted as guaranteed outcomes or financial advice. Player images belong to their respective rights holders and are used for non-commercial demonstration purposes.

## Author

Developed by [Umut Ali Yalçın](https://github.com/umutaylcn).
