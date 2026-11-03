# 5.4.0 — Simplified skins and shooting keybinds

- Removed all recolours and themed model skins; kept Default for all pieces and Tung Tung Tung Sahur for the king.
- Migrated removed saved cosmetics back to Default and enforced the reduced collection on the server.
- Added a Controls menu for saved keyboard/mouse Fire, Aim and Reload bindings, conflict swapping, reset and live HUD labels.
- Kept touch controls independent and cleared held inputs while editing bindings.

# 5.3.0 — Industrial dockyard and alien badlands

- Added original Dockyard 07 and Vesper / Alien Badlands arenas at the front of the six-theme rotation.
- Added container lanes, cranes, industrial fixtures and skyline; authored alien rock materials, boulders, distant terrain, mineral veins, crystals and planets.
- Added rounded collision and shot obstruction for alien boulders, with shared bot navigation and safe spawn routes.
- Batched static geometry and cleaned up environment textures/materials between maps; Low reduces particles and disables shadows.
- Supplied map archives and the CGTrader page remained inaccessible; these environments are custom replacements rather than imports.

# 5.2.0 — Restored hands, moving pieces, and larger themed arenas

- Corrected Tung Tung's facing and added five piece-specific model skins with armour, shields, halos, clockwork, and crystals.
- Restored original shooter hand/weapon assets and adapted its skeletal retargeting, arm IK, grip profiles, reload poses and pistol slide cycling.
- Animated board moves, knight arcs, castling, and piece removal.
- Added board orbit, pan, scroll/pinch zoom, Reset View, and drag-safe square selection.
- Expanded duel arenas to 36 × 44 metres with extra cover/side routes and distinct courtyard, foundry, archive and moonlit scenery and lighting.
- Kept original asset hashes/provenance and gzip transfers; skins remain cosmetic.

# 5.1.0 — First-person duels, varied arenas, and piece skins

- Gunfights now start in first person with weapon/hands visible and restore the board camera afterward. V remains available as a camera toggle.
- Added four arena themes with seeded cover variation and mirroring for each capture. Server collision, bullet blocking, and bot routes use the same arena sent to both players.
- Integrated all six uploaded Pia Leung chess pieces and the supplied CalinnHotCake Tung Tung Tung Sahur king skin.
- Added independently equipped skins for every piece, browser persistence, per-seat multiplayer synchronization, and team-coloured bases. Cosmetics do not affect combat stats.

# Changelog

## 5.0.0 — Checkfire

- Replaced the wizard game with first/third-person multiplayer chess and capture gunfights.
- Added legal move selection, castling, en passant, automatic queen promotion, checkmate and draws.
- Added six piece-specific weapons, first-person hands, aiming, reloads, visible tracers, hit feedback, jumping, crouching, sprinting and collision cover.
- Added an arena duel for each attempted capture; the outcome determines which piece remains.
- Added opponent bots for chess and combat, friend room links, rematches, Low graphics and touch controls.
- Removed wizard assets from the public game, spell recognition, cutscenes, account screens and progression systems.
