# Checkfire

A multiplayer 3D chess game where captures are decided in a gunfight. Play as the attacking or defending piece in a compact arena, then return to the board. Switch between first and third person with **V**. An empty seat is filled by a bot; share the room link to play a friend.

Each piece has its own loadout:

| Piece | Weapon |
| --- | --- |
| Pawn | P9 pistol |
| Knight | Breach shotgun |
| Bishop | Vigil sniper |
| Rook | Bastion machine gun |
| Queen | Regent rifle |
| King | Sovereign hand cannon |

Select your piece and click a highlighted legal destination. Ordinary moves happen on the board. A capture starts a 45-second duel after a short countdown. If the attacker wins, the capture proceeds; if the defender wins, the attacking piece is removed and the defender remains. At the time limit, higher health wins; ties favor the defender. Castling and en passant follow chess rules; pawns automatically promote to queens. Checkmate, drawn chess positions, or losing an attacking king ends the match.

## Controls

- Board: click a piece, then a highlighted square.
- Combat: WASD/arrows move, mouse looks, click fires, right mouse aims, R reloads, Shift sprints, Space jumps, C crouches.
- V switches first/third-person views in both phases.
- Click the arena to capture the mouse. Escape releases it; there is no resume popup.
- Touch: movement pad, drag to look, Fire, Reload and Jump buttons.
- High/Low graphics toggles shadows and resolution.

Ammo reserves are unlimited. Empty magazines reload automatically. Cover blocks bullets, and shooting, movement, hit detection, legal moves and capture outcomes are validated by the server. New Match is controlled by White and is available outside combat. Matches are in memory and end when both players leave; no accounts or persistent progression are required.

## Run and deploy

Use Node 22.13 or newer. Run `npm ci`, `npm test`, then `npm start`. The server listens on `PORT` (default 3000), binds all interfaces, and serves both the browser game and WebSockets. Railway can deploy this private repository directly; keep its existing start command and `/health` check. A persistent volume is not required.

The previous wizard game, spell systems, sign-in and shop are removed. Original uploaded source assets remain under `assets/source` for provenance and future reuse. The supplied Quaternius pistol and shotgun models are used in combat; the other four weapon silhouettes and chess pieces are built for this game. Source import metadata is retained in the normalized models. No external asset hosts or fonts are needed at runtime.
