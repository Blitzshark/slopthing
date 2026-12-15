# Deep Cut

A single-player, random-topic guessing game. Answer a prompt, get a rarity estimate, and fall farther for more obscure answers. Earn coins to unlock worlds, descent icons and interface themes. This replaces the previous tower-defense game completely.

## Play without a server

Download [PLAY.html](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html) using **Download raw file**, then open it in your browser. All code, artwork and sound are embedded. There are no downloads, accounts, multiplayer servers or runtime dependencies. Your progress stays in that browser, for that file/location.

The offline collection contains **656 entries across 18 topics**, including video games, fictional characters, animals, natural disasters, significant historical events, science, space, music and obscure objects. It accepts aliases and small spelling mistakes. Unknown names are rejected honestly; it does not assign random rarity scores to made-up strings.

Rarity scores are curated estimates of how often an answer might come to mind, not measured population statistics. They measure recognition, not importance or the severity of an event. Historical topics use quieter feedback.

## How it works

- **Start a dive** for an untimed, endless expedition. Prompts change after each accepted answer and avoid repeating the last four categories.
- **Enter** submits. Rarer answers earn bigger drops and more coins. The same canonical answer cannot be reused in a dive.
- **Change prompt** or **Ctrl + Enter** spends a change. Start with three; every four discoveries restores one, up to three.
- **Escape** pauses. Save & surface returns to the menu; Continue dive resumes the exact depth, journal, prompt and change budget.
- **Daily expedition** uses a UTC-date seed, with a fixed underlying prompt sequence and 12 accepted answers. It records a personal daily best. It is not an online leaderboard.
- The **Outfitter** sells five worlds, seven icons and four themes. Purchases are permanent on that device; equipping an owned item is free. All unlocks are cosmetic.
- Settings include sound, reduced motion, and a connected-judge preference. Backgrounding the page suspends animation without a resume popup.

Saves use a single atomic profile/run envelope plus the previous valid backup. If browser storage is unavailable, the game remains playable and clearly says **Session only**. Renaming/moving the downloaded file or changing browsers may change which local save the browser exposes.

## Optional real AI

A real OpenAI judge can check new names outside the collection. It requires the included Node server and your own server-side API key. **No live key is included or configured in this repository.** The standalone HTML and GitHub Pages use the collection; they cannot securely keep an API secret.

With Node 22 or newer:

```sh
cp .env.example .env
# Set OPENAI_API_KEY in .env, then:
npm start
```

Open `http://localhost:3000`. No `npm install` is required. The server reads `.env` if present; it is ignored by Git. On Railway or another Node host, set the same environment variables and use `npm start`. The server respects `PORT` and `HOST`.

| Variable           | Default                                            | Purpose                                                    |
| ------------------ | -------------------------------------------------- | ---------------------------------------------------------- |
| `OPENAI_API_KEY`   | unset                                              | Enables the real judge. Never put it in public files.      |
| `OPENAI_MODEL`     | `gpt-4.1-mini`                                     | Responses API model.                                       |
| `AI_REQUEST_LIMIT` | `200`                                              | Maximum provider calls per server hour, clamped to 1–1000. |
| `PORT`             | `3000`                                             | Listening port.                                            |
| `HOST`             | localhost locally; all interfaces when PORT is set | Listening interface.                                       |

When enabled, known answers still use the collection and unlisted answers are sent to OpenAI for category validation and a recognition estimate. The UI shows which judge rated each discovery. Live estimates may differ from collection estimates. An API key/provider plan may incur charges.

The server uses schema-constrained Responses, explicit handling of uncertain answers and instruction-like input, a bounded in-memory result cache, a request budget, two-call concurrency limit, a per-client burst limit, body size limits and same-origin checks. Provider errors never silently generate a score. The key is never sent to the browser or embedded in `PLAY.html`. Live judging has been integration-tested with mocked provider responses; an actual paid provider request requires a configured key.

## Development and publishing

```sh
npm run build    # Regenerates standalone PLAY.html from public source
npm test         # Rules, judging, server, security boundaries and offline packaging
npm start        # Optional local HTTP server
```

The GitHub Pages workflow publishes `public/` on pushes to main when Pages is enabled. The downloaded HTML is updated in the repository with each release. Existing downloaded files do not update themselves; use the hosted version for automatic updates or download the new HTML.

All scenery, icons, effects and audio in this version are original procedural Canvas/Web Audio work. It loads no external fonts, assets or tracking. An optional connected judge is the only external service used, through the server.
