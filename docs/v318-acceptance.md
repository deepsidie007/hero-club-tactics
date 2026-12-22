# V3.0.18 — tactical AI and match reports

The independent 12-hero test season remains available, permanent formal assets remain locked. No changes to confirmed hero, equipment, AP, MOV, SPD, altar, resurrection, prize, or draw rules. No hard cap in gameplay. No new service or billing upgrade.

## AI
Fog-filtered selection only, authoritative engine validates all actions. Improved free-altar targeting, formation pressure, ranged attack positioning, scout targeting and optional flanking when no recent scoring event is visible; guard only if a known enemy threatens. AI does not participate in formal human matches.

## Diagnostics
444 seeded new-AI tests: 392/396 duels, 24/24 3v3, 24/24 5v5 resolved. Duel cap 250 actions; team cap 45 rounds or 1800 actions, diagnostics only. Compared 8 level-2 fixtures per team format to V3.0.17 under the same new caps: 3v3 7/8 -> 8/8 resolved, mean terminal round 29.75 (including one censored case) -> 30.75; 5v5 8/8 -> 8/8, mean terminal round 22 -> 20.625. The previous 420-action threshold was too short for many normal 5v5 games. No evidence that all real matches are shorter or that human balance is solved. Heuristic duel results: Wen Gu 62/66 wins, Xue Nu 57/66, Ting Feng 5/66, Ji Shu 9/66; no stat changes pending approval. Further test wolf action economy, blood sustain/reactions, ranged kiting and engineer utility before proposing numbers.

## Report
Actual HP lost (enemy damage, damage taken including hazards), effective healing and received healing, enemy hero kills, deaths, end-round altar occupancy and scoring-round contribution. Wolf separate; traps and springs don't credit heroes; self-sacrifice HP cost excluded from damage. No arbitrary weighted MVP rating; comparative leaders, ties shown. Reports are only released after winner; fixture archive and final replay store same report. Legacy battles have no retroactive reconstruction; resumed battles record only covered actions with an explicit partial-data label.

## Verification
143/143 unit tests; production build passes. Disposable local PostgreSQL server + two real accounts, full ten-match season (1064 actions), third non-member authorization, restart/relogin exact snapshot, idempotent retry, reward SQL uniqueness, report equality between opponents, replay and archive, no report mid-match. Team contests were coordinated altar tests, not balance experiments. Real two-browser UI tested history report tables and navigation; no page errors. Production data never used in QA.

Reproduce: npm run build, npm test, node --import tsx balance318.mjs; for matched baseline use HCT_BASELINE=1 HCT_TEAMS_ONLY=1 HCT_BALANCE_TIERS=0 node --import tsx balance318.mjs. The two HTTP/browser scripts require explicitly disposable local PostgreSQL and Chromium; never point them at production. Run match-report318-e2e.mjs before browser-report318-test.mjs. Formal gate enabled only on the isolated QA server.
