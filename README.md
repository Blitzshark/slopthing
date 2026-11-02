# Returned

A multiplayer asymmetrical horror game set in the **Harrow Research Annex**. Four survivors retrieve power cells and escape while one creature hunts them, borrows their appearances, and learns from repeated escape tactics. Replaces the prop-hunt game.

## Playing

Find the three cells in **Storage, Biology, and Isolation**. Carry them one at a time to the **Infirmary power console**. Press E once to begin installation; moving interrupts the channel. Once all three are installed, the south exit opens after four seconds. Use E at the exit to escape. Downed teammates can be revived with a 2.5-second channel before their 45-second bleed-out. A creature can finish a downed survivor. Survivors win if anyone escapes and the expedition ends; the creature wins if no one escapes.

Rounds last 6½ minutes, with 12-second results and a 15-second assembly phase. The creature is contained for the first 12 seconds. Solo players are survivors against a bot creature. With multiple players, one real player is selected as creature; a second arrival in an active solo expedition can take over the bot creature. Empty seats use bots, and disconnects hand live roles to bots. Public matching prefers assembling expeditions; private expeditions use shared codes. Five total seats.

## Creature and adaptations

- **Claws:** directed, close-range attacks with wall obstruction and cooldown. Three hits down a healthy survivor. A further attack can finish them after the short downed grace period.
- **Borrowed face:** F copies a visible survivor's model color and call sign for 22 seconds, with a 32-second cooldown. Clawing or being repelled by light breaks the disguise. Survivor snapshots conceal the disguised creature's role; this does not impersonate actual voice chat.
- **Crack Sight:** after two locker entries across the team, or 80 seconds of active play, the creature learns to inspect locker cracks. E starts an inspection near a locker.
- **Light resistance:** three successful flashlight repels teach resistance. A sustained beam can still repel it, but requires longer exposure and produces a shorter stun.
- **Keen hearing:** 16 cumulative survivor sprint seconds extend the creature's hearing and pursuit speed. Crouching is slower and quieter. Adaptations reset each round.

The bot creature uses visible survivors, audible movement, remembered last positions, locker-door sounds, and walkable grid routes. Hidden locker occupants are not directly read by its perception. Survivor bots collect/install cells, revive teammates, flee, and can hide and perform heartbeat checks.

## Lockers and heartbeat checks

E enters or leaves an empty locker. Flashlights switch off inside. Other players do not receive the occupant's position. Once an inspection starts, the occupant must time three Space/touch presses inside a visible timing band. Server-side validation permits bounded latency compensation and rejects repeated attempts on the same beat. Missing a beat causes a pull-out. Passing has a **10% unlucky pull-out chance**, as requested. A pull costs 25 health, leaves at least one health, and grants a short escape grace period; it is not an instant kill. Repeated hiding narrows the timing band slightly. A creature that leaves the locker or is repelled interrupts its inspection.

## Controls

WASD/arrows move. Shift runs using stamina; C toggles crouch. F toggles the survivor flashlight or activates the creature's borrowed face. E interacts, enters/leaves lockers, revives, installs, or inspects. Space times a heartbeat. Left click claws as creature. V changes survivor camera; the undisguised creature uses third person. Mouse/touch drag looks around. Tab/Escape frees the mouse. Switching tabs clears movement without a resume popup. Touch includes movement, run, crouch, light, interactions, claws, disguise, and the heartbeat button.

The camera has no procedural walking bob, impact shake, or sprint FOV kick. Low graphics disables flashlight shadows and reduces rendering resolution; touch starts in Low by default. Audio uses local synthesized ambience, footsteps, heartbeat and event cues, with a sound toggle. No external audio or model CDN is required.

## Models

- User-uploaded **Locker by J-Toastie** and **Flashlight by Bruno Oliveira** are active GLBs converted from their OBJ files.
- The user-uploaded **Animated Character Base by J-Toastie** uses the retained exact source character and its original idle/walk/run/crouch/death clips. The retained rigged FPS arms hold the flashlight in first person.
- The uploaded **Monster_001 FBX** retains its real skeleton. It contained no animation clips, so this build authors idle, walk, run, attack, search, and stunned motion on that rig.
- `Monster_001_BLENDER.zip`, `Monster_001_TEXTURES.zip`, and `FleshMutantMonster.zip` exceeded the tool's **32 MiB** transfer limit and could not be imported. The active creature has a temporary flesh-colored material, not its unavailable original texture set.
- Facility architecture, furnishings, interface, procedural floor texture, and effect lighting are built for this game. Retained crate/barrel models are CC0 Kenney assets. Original user-source terms apply to user-provided models.

`public/assets/returned-manifest.json` records active model hashes and provenance. Readable uploads are under `assets/source/returned`. Rebuild their conversions with `blender -b -t 2 --python scripts/import-returned.py`. Legacy game assets remain archived but are not served by the active allowlist.

## Run and deployment

Node 22.13+:

```sh
npm ci
npm test
npm start
```

Railway uses `npm start`, its supplied `PORT`, and `/health`, which reports **Returned 13.0.0**. Use one instance: expedition state is in memory and clears on restart. No account, database, signing secret, or persistent volume is needed. The server owns movement, stamina, combat, identity, adaptation counters, cells, rescue channels, search timing, outcomes, and bot behavior. It sends viewer-specific state at 15 Hz; the static facility layout is sent once on join. Clients interpolate actors and render the supplied rigs.

Tests cover role assignment, bot filling/takeover, connected locker/objective routes, stamina/crouch, cells/channels/escape, downing/reviving/finishing, disguise privacy, locker privacy/timing/chance, adaptations, flashlight repels, resets, simulated bot play, original asset hashes and animation clips, public/private matching, and input ownership. Desktop/touch browser checks verify actual controls and heartbeat interaction without browser errors.
