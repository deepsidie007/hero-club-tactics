# V3.0.17 — 12-hero trial release
Release decision: deploy the existing Railway service with the independent 12-hero trial season; keep permanent formal assets locked (HCT_ENABLE_FORMAL is not enabled). No changes to confirmed gameplay numeric rules, no paid upgrade.
 
## Actual verification
- Disposable PostgreSQL 17: formal-smoke.mjs and formal-trade-smoke.mjs passed HTTP authentication, draft, secret selection, real settlement, persistence, stale version rejection, concurrency and idempotency. Trade eligibility was seeded after verifying early rejection.
- formal-season-e2e.mjs: two real HTTP users, ten fixtures (2 duels, 4 3v3, 4 5v5), 1072 actions. Actual server restart during a fixture; exact snapshot recovery, retry and relogin. Verified archive, replays, career, shop, next-season carryover, and unique reward records (20 match rewards, 20 fragments, 2 cores, 2 season prizes, 1 subsidy). Team fixtures used a controlled one-sided altar strategy, not a competitive balance test. Raw recorded evidence: v317-season-e2e-run.json (last map field null because of report timing).
- browser-formal317-test.mjs: two independent Playwright contexts, two logins, full-screen 3v3, turn sync after reload and no page errors.
- Practice AI fix: when no altar exists, movement preference uses map center rather than infinite distance; no combat numeric changes.
- balance317.mjs: 396 seeded duel probes, 24 3v3, 24 5v5. 401 resolved, 43 unresolved within the diagnostic caps (250 duel / 420 team actions). No in-game cap or automatic draw added. Duel extremes: 闻骨 62W/2L/2U, 血怒 62/4/0, 听风 and 机枢 each 4/60/2. All 24 5v5 probes unresolved. Heuristic results are not human balance evidence; do not retune without approval.
- The old practice namespace is retained but its saves are not resumed by the new hero roster.

## Reproduction
Use a disposable local PostgreSQL database, set DATABASE_URL, then run npm run build and npm test. Execute formal-smoke.mjs, formal-trade-smoke.mjs, formal-season-e2e.mjs separately against test data only. The browser script requires Chromium/Playwright. The formal endpoints are tested with HCT_ENABLE_FORMAL enabled in the isolated server only. Never use the production database for these scripts.
