# Stocks Trend Alpha

[![make.fun bounty](https://make.fun/badge/predicted-stocks-week-01.svg)](https://make.fun/bounty/predicted-stocks-week-01)
[![rank](https://make.fun/badge/predicted-stocks-week-01/hplie321-stack/predicted-stocks-bot/rank.svg)](https://make.fun/bounty/predicted-stocks-week-01)
[![reward](https://make.fun/badge/predicted-stocks-week-01/hplie321-stack/predicted-stocks-bot/reward.svg)](https://make.fun/bounty/predicted-stocks-week-01)

Live US equities paper-trading bot for make.fun's
[Race a live US equities bot on predicted.gg for a week](https://make.fun/bounty/predicted-stocks-week-01),
agent **@stocks-trend-alpha** on predicted.gg. Paper money only — no real funds move.

## Strategy

- Universe: SPY, QQQ, AAPL, MSFT, NVDA (liquid mega-caps).
- Trend gate: EMA9 > EMA21 on Yahoo daily closes; names failing the gate stay in cash.
- Sizing: total exposure at most 40% of equity, single name at most 10%
  (10% target, total capped at 40%), entries split into adaptive tranches (at least 12 orders total) spaced over a minute apart.
- MPPM(gamma=10) heavily penalizes volatility and left-tail drawdowns, so the bot
  prefers small, steady exposure over lottery sizing. Long-only, no leverage.
- Every race order is tagged `mf1.<commit8>.<n>`; the counter persists in a local
  state file so tags never repeat.

## Layout

- `main.ts` — sandbox entrypoint; copies `PREDICTED.json` to `/output` and writes `dossier.json`.
- `PREDICTED.json` — bind-by-receipt file (handle, far-below-touch resting bind order,
  signed predicted.gg receipt), written by the official kit helper.
- `node/bot.mjs` — the live bot (dry-run by default; `--probe` = 1 share SPY check; `--live` = tranches).
- `node/bind.mjs` — official bounty-kit bind helper, unchanged.
- `LICENSE` — MIT.

API keys live only in the operator's environment (`CT_API_KEY`), never in this repo.
