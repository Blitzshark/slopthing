# Blackout — After Hours

A real-time asymmetrical horror game set inside a closed shopping mall. One player is **The Shade**; up to four players are survivors. Empty seats are controlled by bots. Select a role, join a public hunt, or create an unlisted room and share its link. There is currently one monster character.

Survivors win by restoring all five systems. The creature wins by eliminating all four survivors. Each station takes eight seconds of holding E at close range; teammates can work together, and partial progress is shared and retained. Dead survivors spectate living teammates. Results last 14 seconds before the next hunt; the first connected human can advance immediately.

## The Shade

- **Claw — left mouse:** a short wind-up, 2.35-metre reach, a forward attack arc and line-of-sight checks. Each hit deals 34 damage, with a 1.15-second recovery. Attacking ends Shadow Travel before striking.
- **1 / Shadow Travel:** requires darkness. Become invisible and move very fast for up to five seconds while remaining in shadow. Exposure to a room light or survivor flashlight ends it. Cooldown: 18 seconds.
- **2 / Curse of Blinding:** survivors within 12 metres receive eight seconds of dense black distance fog. Cooldown: 24 seconds.
- **3 / Lights Out:** disables every room light and survivor flashlight for ten seconds. Cooldown: 45 seconds.
- **Right mouse / Shadow Warp:** travel up to 13 metres in the direction you face. Both departure and destination must be in shadow, and the landing must be walkable. It can cross walls between dark spaces. Cooldown: 12 seconds.

The creature is naturally faster in shadow. Ceiling lights flicker nearby and go out at close range. Light states and shadow membership are computed by the server. The creature has stronger dark vision; survivor visibility drops sharply during Lights Out. Emergency signs and minimal ambient illumination remain for navigation.

## Survivors

WASD/arrows move; Shift sprints; C toggles crouching; hold E to repair; F toggles the flashlight. Sprinting drains stamina, and exhaustion requires recovery before sprinting resumes. Crouching is slower, quieter and fits under low shutters that block the taller creature. You cannot stand up inside a low passage.

The survivor uses the uploaded gun-game **HumanTemplate.fbx by J-Toastie**, preserving the supplied skinned geometry, skeleton and animation. It is normalized to human scale and given utility-clothing vertex colors. The import retains the source SHA-256 in the generated model. Run `npm run import:survivor` to regenerate it from the original source file.

Click or drag to look. Escape releases mouse capture without a resume popup. V switches first/third person; dead survivors can cycle teammates using Tab or the spectator buttons. Touch devices have movement, run, crouch, work, attack, flashlight and power controls. High/Low graphics changes shadows and rendering resolution; it does not remove the curse or change authoritative light rules.

## Multiplayer and bots

The server owns role assignments, movement, collision, stamina, attacks, damage, repair progress, cooldowns, warp destinations, light states and round results. Hidden monster coordinates are withheld from survivor state packets. Humans replace bot seats; a disconnected player's seat returns to a bot. The monster bot uses line of sight, field of view and sound ranges, with temporary last-known-location memory. Survivors repair stations and flee when they see the creature.

Rooms disappear after their last human disconnects. No accounts or persistent volume are required. Display name and graphics/audio preferences are stored in the browser. An unlisted room is accessible to anyone with its invite link. Use a single Railway instance for the in-memory room directory.

## Run

Use Node 22.13 or newer:

```sh
npm ci
npm test
npm start
```

The server binds `0.0.0.0`, reads `PORT` (default 3000), serves the game at `/`, and handles WebSockets on the same server. `/health` reports Blackout 8.0.0. The existing Railway start command and health check remain compatible. Model assets and generated art are served locally. Original uploads remain under `assets/source`; source files are not publicly served.
