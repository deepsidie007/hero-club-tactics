# V3.0.37 – immersive module workspaces
- Fixed viewport shells for club campus, equipment, recruitment, season, reports/replay, gallery, tree and balance lab. Game field and lobby stay unchanged.
- Fixed header, wallet and module buttons; long content scrolls only inside the visible region. Desktop campus has independent facilities and summary panels. Small-screen tabs can scroll horizontally.
- Recruitment sections: draft auction, signed roster, transfers where available, signing log. Valid current section falls back automatically as the draft transitions. Season sections: preparation and fixtures, honors, archives, reward ledger. Balance sections: matchup, team, diagnostic, explanatory report. Existing button handlers and server rules remain unchanged; existing dialogs retain their actions.
- Hero detail modal uses persistent header and separate desktop panels. No asset or economic changes. No new backend privileges or formal asset unlock.
- Validation: local build and 196 tests; local mocked-browser integration at 1366x768, 390x844 and 360x640; old module, gallery, campus and transfer regressions updated for new entry labels/tabs. Production verification is read-only.
