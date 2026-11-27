# LENTERA — Household Budget for Keluarga Pratama: monthly budget, 42 transactions, savings planner, 5 charts

[![make.fun](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/hurulsufi12-art/best-household-budget-site/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/hurulsufi12-art/best-household-budget-site/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

Entry for the make.fun bounty
[Make the best household budget site](https://make.fun/bounty/best-household-budget-site-20261126-1457).

## What it is

**LENTERA** is a working household budget site for **Keluarga Pratama**
(Budi & Sari, two children, Kotabaru) — income Rp 12.500.000/month. It is
not a mockup: every control works and every number on every page comes
from the same transaction list.

- **5 pages**: dashboard, monthly budget, transactions, savings planner,
  monthly report (hash routing, no page reload).
- **42 transactions** for November 2026 (and 28 for October 2026) — switch
  months and every total changes with them.
- **Working tools**: add and delete transactions, edit each category's
  budget, search and filter the transaction list, a savings calculator
  (target, monthly deposit, interest) with a projection chart.
- **5 charts**: category donut, 6-month income-vs-expense bars, savings
  projection line, budget bars, goal progress bars — pure SVG, drawn by
  the site's own code.
- **Data stays local**: changes are saved to localStorage when available,
  with an in-memory fallback — the site works even where storage is
  blocked. Nothing is sent anywhere.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: static HTML/CSS/JS only.

## Files

- `app/index.html` — page shell, top tab navigation
- `app/app.js` — router, views, events, SVG charts
- `app/calc.js` — pure budget math (totals, savings projection, formatting)
- `app/data.js` — seed data: budgets, goals, 70 transactions, 6-month history
- `app/style.css` — all styling
- `main.ts` — hand-in program (Node 22 stdlib only): copies `app/` and
  `screenshots/` to the output directory and writes `dossier.json`
- `vendor/makefun-frontend.ts` — make.fun dossier library (kit, unchanged)
- `screenshots/` — 4 screenshots of the running site (desktop + phone)

## License

MIT — see `LICENSE`.
