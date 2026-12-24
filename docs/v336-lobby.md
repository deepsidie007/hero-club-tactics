# V3.0.36 — viewport lobby
Reprioritized at the player's request: defer scene-rendering depth and improve the root lobby. Preserve existing modules, game rules, formal flags, world deletion transaction and databases.

- Viewport-sized shell (100dvh), fixed header, pixel hall scene, selected-world controls and bottom dock.
- One active world with native selector; creating or joining selects the returned world, refresh retains the active ID, deletion falls back to the first remaining world.
- Create, join, reference book and existing deletion confirmation use native dialogs. The invite is still shown only at creation. Escape/backdrop closes idle dialogs; busy writes cannot be cancelled by closing.
- At small heights, the decorative scene is omitted; only an internal detail panel can scroll if unusually lengthy data exceeds available space. Page itself does not scroll.
- Validation: local build, 196 existing unit tests, browser-lobby336-test.mjs (mock server, four viewports, multiple worlds, create/join, book), browser-world335-test.mjs and browser-club330-test.mjs. No production records modified for testing.
