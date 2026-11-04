# Lights Out

A 3D first-person multiplayer impostor game. Repair five generators and reach the exit while a disguised player or bot hunts the crew. There is one sheriff with one bullet: shooting the impostor wins; shooting an innocent loses. There are no votes, classes, Tag, or Battle modes.

## Play

WASD moves, mouse looks, Shift sprints, Ctrl crouches, E interacts and L toggles the flashlight. All bindings can be changed in Settings. Sprint uses stamina. Touch controls appear on touch devices or with Mobile enabled.

The sheriff equips or holsters with 1 and fires with the left mouse button. A dropped pistol can be recovered with E; its ammunition is preserved. The impostor uses the left button to stab, R/right mouse to throw the knife, G to reveal or conceal its monster form, Q/F for creature powers, and the on-screen controls to sabotage or change name/color. Revealing has an emergence animation and temporarily prevents movement.

Generator repairs combine a four-second work phase with timing, circuit sequence, memory and symbol-matching challenges. Each success adds 5%; failures remove 7% and alert the impostor. Rounds last eight minutes. Bots fill six participants, navigate the facility, repair tasks, react to witnessed attacks, and only shoot confirmed suspects. A disguised monster bot mingles, pretends to repair, and looks for isolated victims. Roles are randomized, including the first human joining a bot lobby.

## Run

Use Node 22.13 or newer:

```sh
npm ci
npm test
npm start
```

The server listens on `PORT` (default 3000). `/health` reports version 8.0.0. Railway uses `railway.json`. One instance hosts one shared lobby, with up to 40 humans. Run behind HTTPS for browser password management and secure cookies. Accounts use salted scrypt hashes and persistent session cookies.

For accounts to survive Railway redeploys, mount a volume at `/data` and set `DATA_DIR=/data`. Without a volume Railway may discard the database. The existing `tag-accounts.json` filename and session cookie are retained for account compatibility. Back up the volume before changing deployments.

## Networking and graphics

The server simulates at 60 Hz and broadcasts at 30 Hz. Clients predict their own movement, reconcile acknowledged input and interpolate remote positions. Actual latency depends on network distance and connection quality. The scene uses fog, a flashlight, room lights and optional shadows. Low graphics disables shadows and reduces resolution. Walking does not shake the camera.

Provided human, generator, knife and demon assets are rendered as GLB; the original gun-game rigged hands and pistol are reused. See `assets/README.md` for provenance and import instructions. The demon uses replacement materials because its supplied texture archives could not be transferred.
