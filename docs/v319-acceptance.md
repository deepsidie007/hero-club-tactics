# V3.0.19 — balance laboratory and skill review

Release only the read-only balance lab in the existing game. No production base stats, combat skills, AI, equipment, growth, AP/MOV/SPD, scoring, season data, or formal asset gate change. No new Railway service or plan. Candidate stat objects are mutated only in an offline process guarded against DATABASE_URL/RAILWAY_ENVIRONMENT, restored in finally, never imported by the game.

## Method
Paired exact map, seed, lineups and mirrored sides; Lv.2 blank points and Lv.8 route 0 and route 1 (attack-priority legal allocation, no equipment). Diagnostic caps: duel 250 actions; teams 45 rounds or 1800 actions. Unresolved is not a draw or a gameplay limit. Base and B each 444 cases, A 132 Lv.2 cases, 4 holdout policy/profile combinations of 132 each = 1548 unique simulated cases, 1536 resolved. A only screened in duels. Team sample eight per format and tier for baseline and B, 96 total across both profiles, not enough to infer individual causal win rates. Standard and post-attack ranged retreat policy use filtered view and real engine play validator; retreat only offline for 1V1. No new gameplay parameters adopted.

## Results
- Lv.2 seed319000: Wen Gu 22/22 in all profiles, Xue Nu 18→14→12, Ting Feng 0→0→0, Ji Shu 3→4→5.
- Wolf HP55/ATK9 →50/8 →45/7: Wolf dealt 922, 839, 728 actual enemy HP damage respectively; owner 948,1037,1132. Wolf share 49.3%→44.7%→39.1%; win count unchanged. Investigate summon additional action economy and target priority, not just damage.
- Holdout seed319701, standard vs alternate retreat: Ting Feng baseline 0→1/22, B 0→2/22; Wen Gu unchanged 22/22. Not solved. Retreat policy is not a deployed AI change.
- Baseline 392/396 duels, B 394/396; all 48 team fixtures per baseline/B settled. Some team mean end rounds increased (Lv.2 3v3 26.75→31, 5v5 19.375→24.25), thus no global improvement claim. Neither profile approved for live combat.
- Roles: damage, support healing, altar contribution and opponent composition must be reviewed separately. 30–70% duel flag is a diagnostic reference, not mandatory all-hero parity. Candidate next: inspect summon action/respawn and ranged mobility/damage interactions; compare human play from test season, target role-specific merits; user confirms any change before implementation.

## Reproduce
From repo root:
```
HCT_TIERS=0 node --import tsx scripts/balance319.mjs light duel
node --import tsx scripts/balance319.mjs baseline all
node --import tsx scripts/balance319.mjs focused all
for p in baseline focused; do
 HCT_TIERS=0 HCT_SEED=319701 node --import tsx scripts/balance319.mjs "$p" duel
 HCT_TIERS=0 HCT_SEED=319701 HCT_POLICY=kite node --import tsx scripts/balance319.mjs "$p" duel
done
node scripts/build-balance319-report.mjs
npm run build
npm test
```
The committed compact per-match results are docs/v319-runs.json; public/balance319.json contains full paired matrix and aggregate contribution evidence. Raw simulation files can be regenerated, no player data. Test suite 146/146 includes production stat integrity and comparison sample/matrix consistency. Vite preview browser script checks lab desktop and mobile, candidate and tier switching plus opponent detail, returns to lobby. No production data required.
