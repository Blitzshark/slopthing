# Placeholder · Arena

A first-person multiplayer arena fighter. All three weapon slots reroll on every respawn. The village game has been replaced.

## Play

```sh
npm ci
npm start
```

Requires Node.js **22.13+** with built-in SQLite. Open `http://localhost:3000`. `PORT` defaults to 3000. There is no build step, downloaded asset pack, or paid service.

- **18 weapons**: pistol, revolver, SMG, shotgun, rail rifle, rocket launcher, Egg Launcher, Banana Bazooka, Death Note, frying pan, boxing glove, rubber duck, snowball launcher, toaster, paintball rifle, gravity launcher, banana peels and confetti shotgun.
- **Four original arenas**: Freight Depot, Rooftops, Desert Outpost and Lunar Base. Matches shuffle layouts without repeating the previous map, with seeded cover variations and roughly 70 cover pieces and structures per map. Ramps, raised platforms, breakable cover, pickups and low-gravity lunar jump pads affect play.
- **Three server-run modes**: Team Deathmatch (40 eliminations), Frontlines (push a capture sector to the enemy base), and Secure (three capture zones, 180 points). Matches last up to four minutes, followed by a ten-second result screen. Mode votes apply to the next round.
- Human character models, visible first-person hands and distinct weapon models, recoil, aim, reloads, muzzle light, tracers, projectiles, explosions, hit feedback and a scoreboard.
- Up to 24 connected human players; bots fill a small game to six combatants. Bots are identified on the scoreboard.
- Saved accounts/friends, accepted squad invitations for up to four players, same-team squad spawning, text chat, and opt-in proximity voice.

This is a finite, curated arsenal and four map families, not an unlimited content generator. The large egg blast can demolish a wide area of breakable cover; arena floors and structural boundaries remain intact. No game assets are copied from other games.

## Controls

| Control | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Look |
| Left click | Fire / swing / hold a Death Note target in your sights |
| Right click | Aim; right-drag look in Free mouse mode |
| Space / Shift / Ctrl | Jump / sprint / crouch |
| 1 / 2 / 3 or wheel | Select a randomized weapon slot |
| R / E / F | Reload / nearby pickup / punch |
| Tab / P / T / V | Scoreboard / friends / chat / proximity voice |
| Y / N | Accept / decline a squad invitation |
| Escape / F1 | Menu / settings |

Play captures the pointer. Free mouse and sensitivity can be changed in Settings. Switching tabs clears movement and firing without opening the menu. Click the arena to recapture the mouse.

Each life starts with three distinct random weapons and full health/ammunition. Pickups replace the selected slot; dropped weapons expire and pickup pads respawn. Magazines must be reloaded, with unlimited reserve ammunition. Health regenerates after 5.5 seconds without damage. Spawn protection lasts 1.8 seconds and ends when attacking. Team damage is disabled. Dying starts an automatic two-second respawn countdown; the new loadout is chosen on the server.

The Death Note requires continuous targeting for 1.8 seconds. Banana peels arm before tripping players. Explosions apply damage, knockback and shared cover destruction. Walls and ramps block shots. Clients cannot submit damage, health, hit confirmations or chosen respawn loadouts.

## Friends and squads

Guests can join and invite online players to a squad. Create an account to save friends by username; friend requests must be accepted. Squad invitations also require acceptance, expire after 30 seconds, and cannot be accepted by another player. Accepted squadmates join the same team in the shared arena. Joining a squad on the other team gives a short respawn rather than instantly switching in place.

Usernames contain 3–20 letters, numbers or underscores; passwords contain 10–128 characters. Passwords use salted scrypt. Sessions use hashed server tokens and renewable 90-day HTTP-only, SameSite=Lax cookies, with Secure on HTTPS. Standard autocomplete fields support browser password saving. A username can change once every 30 days. Existing account credentials and friendships remain compatible with the previous SQLite database.

## Railway deployment

Deploy `Blitzshark/slopthing`, branch `main`, repository root. `railway.json` uses `npm start` and the `/health` endpoint. Static assets, HTTP accounts and the `/multiplayer` WebSocket use the same service and port.

**Mount a persistent volume at `/data` and set `DATA_DIR=/data`.** Accounts and friendships are stored in `placeholder.sqlite` there. The server also honors `RAILWAY_VOLUME_MOUNT_PATH`; without either setting it uses `./data`. Do not clear an existing volume when updating. Use **one replica**, because matches and squads are in memory and reset on deployment. No additional secrets are needed.

Settings → Reload latest version loads the latest version already deployed to Railway; it does not trigger a deployment. GitHub pushes alone do not prove Railway completed a release.

## Networking and voice

The authoritative server simulates at 60 Hz and sends snapshots at 30 Hz. Clients predict their movement and interpolate other players. Real network distance adds latency. Match clocks, teams, scoring, objective capture, projectiles, pickups, ammunition, damage, respawns and destruction come from the server.

Both players enable their microphones to participate in proximity voice. HTTPS and microphone permission are required. Capture uses the device's native sample rate and resamples to mono 16 kHz, sending 40 ms PCM frames over the encrypted game WebSocket. The relay excludes listeners beyond 32 metres and playback fades with distance. Voice is ephemeral. This simple transport is intended for small voice groups; bandwidth grows with the number of nearby speakers. A real-device listening check remains useful.

## Validation

```sh
npm test
```

Tests cover randomized lives, ammunition/cooldowns/reloads, hit and wall checks, team and spawn protection, Death Note charging, rocket and egg blasts, cover destruction, banana slips, pickups, respawns, both objective modes, map rotation/votes, movement/collision, saved accounts/friends, shared multiplayer state, private inventories, squad consent and voice range. Browser checks cover WebGL startup, first-person viewmodels, switching weapons, reload feedback, the scoreboard, friends dialogs, death and automatic loadout rerolls.
