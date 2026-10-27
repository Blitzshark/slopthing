# Slopthing

A minimal first-person multiplayer room. Everyone opening the same server joins the same enclosed 3D box. Walk with WASD or arrow keys, look with the mouse, and press Escape to release the cursor. Other players appear as colored characters.

## Local development

Requires Node.js 22 or later and a desktop browser with WebGL.

```sh
npm ci
npm run dev
```

Open the local server on port 3000. Click **Enter the box** to capture your mouse. Open another browser tab or window to join as another player. No accounts, database, environment secrets, or external assets are required.

```sh
npm test
```

The integration test checks HTTP assets, two-player synchronization, movement, wall collision, malformed messages, disconnect cleanup, and the health endpoint.

## Railway

Connect this GitHub repository to the Railway service for `slopthing-production.up.railway.app`, using the `main` branch and repository root. Railway installs the dependencies and runs `npm start`; `railway.json` configures the startup command and `/health` health check. The server binds to `0.0.0.0` and Railway's `PORT`. The frontend uses the same host for its secure WebSocket, so no backend URL or CORS configuration is needed.

Use **one replica**: player state lives in memory, and all players need to reach the same process. Restarting or redeploying clears the room; browsers automatically reconnect. Sharing the deployed URL lets friends join. No separate frontend hosting is needed.

## Scope

One shared room, up to 64 players, server-controlled movement at 30 Hz, wall collision, mouse look, interpolated remote players, and connection recovery. No persistence, chat, mobile controls, or player-to-player collision yet.
