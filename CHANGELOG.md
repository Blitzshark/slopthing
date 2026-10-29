# Changelog

## 2.2.0

- Added saved primary and alternate keybinds for every action, including fire, aim and weapon slots; keyboard and five mouse buttons are supported.
- Added conflict swapping, clear/cancel capture, reset defaults and matching control hints.
- Imported all four supplied J-Toastie FBX assets and preserved their skeletons and animation clips.
- Added the animated AKM as a thirty-round automatic weapon on slot 2, with independent ammo and reload state.
- Replaced the first-person pistol and arms with the supplied animated weapon rig and standalone arm mesh.
- Replaced player and bot bodies with the uploaded animated character.
- Added compressed local model delivery and updated weapon HUD silhouettes.

## 2.1.0

- Imported the supplied Quaternius pistol FBX for first-person, player and bot models.
- Added a twelve-round pistol magazine, moving slide and magazine reload.
- Rebuilt hands with rounded palms, curved fingers, glove seams and connected forearms.
- Dimmed the baseplate environment and added lit practice lanes.
- Added three damageable practice dummies with hit feedback, knockdown and automatic reset.
- Added a marked live-fire area with a strafing pistol bot, reaction delay, imperfect aim, reloads and automatic reset after defeat.
- Restricted bot engagement and damage to players inside the area; shared cover blocks movement and bullets.

## 2.0.0

Restarted the game as a minimal multiplayer shooter.

- Replaced all previous gameplay and menus with a plain baseplate and direct entry.
- Removed accounts, friends, voice/chat, maps, modes, bots, abilities, skins, crates and inventory.
- Added a static health, revolver silhouette and ammunition HUD based on the supplied reference.
- Built a new procedural revolver and gloved hands with recoil, aiming, inspect, cylinder and reload motion.
- Added visible bullets, positional weapon audio, hit feedback, authoritative damage and automatic respawns.
- Added shared fixed-step movement with client prediction and server reconciliation.
- Preserved the uploaded `.binz` as source material; the exact model cannot be imported without a recognized-format export.
