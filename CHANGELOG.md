# Changelog

## 2.0.0

Restarted the game as a minimal multiplayer shooter.

- Replaced all previous gameplay and menus with a plain baseplate and direct entry.
- Removed accounts, friends, voice/chat, maps, modes, bots, abilities, skins, crates and inventory.
- Added a static health, revolver silhouette and ammunition HUD based on the supplied reference.
- Built a new procedural revolver and gloved hands with recoil, aiming, inspect, cylinder and reload motion.
- Added visible bullets, positional weapon audio, hit feedback, authoritative damage and automatic respawns.
- Added shared fixed-step movement with client prediction and server reconciliation.
- Preserved the uploaded `.binz` as source material; the exact model cannot be imported without a recognized-format export.
