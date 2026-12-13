# Grid Defense

A fully offline 2D tower defense game for one player or two people sharing a keyboard. Each new game draws five towers per player from a pool of **31 towers**, with a random map and seeded enemy waves and bosses.

## Play

Open [PLAY.html on GitHub](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html), download the raw file, and double-click it. The file includes all artwork, audio, code and styles. No server, account, installation or connection is needed. Download a fresh PLAY.html after updates. Browser saves belong to that file location and browser.

For automatic website updates, enable **Settings → Pages → Source: GitHub Actions** in the repository. Updates to main run the Pages deployment workflow. The workflow does not change repository visibility. GitHub Pages requires a public repository or an eligible paid GitHub plan.

## Controls

| Action                   | Player 1 | Player 2         |
| ------------------------ | -------- | ---------------- |
| Move grid cursor         | WASD     | Arrow keys       |
| Select tower             | 1–5      | 6–0 / Numpad 1–5 |
| Place                    | E        | Enter            |
| Upgrade                  | R        | Right Shift      |
| Choose / use ability     | F        | Slash            |
| Change target priority   | T        | Period           |
| Sell                     | Hold X   | Hold Backspace   |
| Base upgrades            | B        | N                |
| Opening redraw           | C        | Right Ctrl       |
| Evolve eligible tower    | G        | Numpad +         |
| Refill Photocopier early | J        | Numpad −         |

**Space** starts a wave. **Escape** pauses. **O** toggles automatic waves. **V** switches shared/split screen. Hold **Tab** for the whole map. **I** opens the almanac during a defense, pausing combat. **H** opens the enemy guide. **K** saves a checkpoint. Scroll the battlefield to zoom.

Scroll over the speed controls, use the slider, or press **[ / ]** to select **1×–20×**. The simulation uses fixed combat steps at every speed. Builder input and camera motion remain on real time. Missile steering also stays on real time. Leaving the window suspends play.

When several abilities are unlocked, F / Slash opens that player's list. Choose with W/S or Up/Down and press the ability key again to cast. Each co-op player has independent tower, base and ability panels.

## Drafts and terrain

The five random tower types stay fixed for the whole game. Each player gets one optional redraw **before wave one**, with affordable attackers guaranteed. All towers start at level 1. Upgrades are purchased on placed towers. Starting cards never include upgraded versions.

Sniper, Mortar and Ranger require marked high ground. Other towers require ordinary low ground. Mimic copies only adjacent originals with the same terrain requirement as its placement. Roads, water, occupied cells and recovering Driller holes cannot receive towers.

Shared cash has a 10% co-op income bonus. Separate wallets preserve personal balances. Either player may upgrade another player's tower; selling is owner-only. Limit: 18 towers per player, with five Mirrors and three Farms at most.

## Base upgrades

Two random offers arrive at the start, then refresh **after waves 5, 10, 15, 20, …**. Installed upgrades remain active and cannot be offered again. Tower drafts never change at these milestones.

E / Enter buys the first offer; R / Right Shift buys the second. Offers include Saw Launcher, Siege Mortar, Rail Battery, Flame Gate, Repair Crew and Salvage Contract. Previously installed defensive upgrades remain active. Purchases and the current offer set persist in saves.

## Current roster

Scout, Cannon, Freezer, Tesla, Farm, Sniper, Flamethrower, Mortar, Drone Bay, Prism, Rail Marshal, Photocopier, Ranger, Chrono, Military Base, Magician, Reaper, Driller, Boxer, Mimic, Hydra, Bubbleworks, Wrecking Ball, Scrap Magnet, Beekeeper, Cathedral Bell, Grandmaster, Mirror, Gargoyle, Stormglass and Rift Lantern.

The almanac lets you inspect every tower, change preview tiers with Z/X, and test unlocked abilities with F. Preview upgrades preserve the fight; preview abilities have no cooldown, while resource requirements still apply.

## Version 4.40 changes

- **The Last Signal** is a four-mission campaign, playable solo or in local co-op. Convoys, recovery crews, hostile engines, failing bridges and the final furnace play out in animated scenes on the battlefield. Each mission has an opening, midpoint and ending sequence, its own themed map, enemy formations and named boss. Complete missions to unlock the next; completion and scene checkpoints stay on this device. Space or Enter skips a scene after the first second; Escape pauses. Story time stays at normal speed even at 20× combat speed.
- Enemy Command and Geode Heart are removed. Previous Geode placements and copied Geodes are refunded once on load. Old Enemy Command checkpoints cannot be resumed. Standard defense saves keep their towers and purchases.
- The new base-upgrade offer pool contains **Saw Launcher, Siege Mortar, Rail Battery, Flame Gate, Repair Crew and Salvage Contract**. Most offers are attacks. Mortar shells have travel time and area impact; the rail battery pierces a line and can hit aircraft; flame gates defend the base approach with sustained fire. Previously installed armor/perimeter upgrades still work.
- Event Horizon has a longer staged formation: the camera moves from the caster to the target, debris falls into a warped light field, and the black silhouette forms inside a lensed accretion disk. A bright implosion and shock front finish the attack. Low-effects mode reduces particles and spatial distortion. Combat freezes only during formation; boss gravity resistance and existing damage limits are unchanged.
- `PLAY.html` is rebuilt with the campaign and all new visuals embedded. It still runs offline without a server or downloads.

## Version 4.39 changes

- Mantis and Gearspider are removed from play, random drafts, previews and saved loadouts. Existing placements receive a full one-time refund. Removed AI towers in Enemy Command refund the AI bank; saved AI decks are repaired. Old Reaper hand rifts and Mantis prey marks are cleared.
- **Grave Cleave** is Reaper's basic melee combo: two measured cuts, then a wider, stronger finishing sweep. Damage lands on the blade impact, requires close range, and never creates a projectile. A long idle gap resets the combo; disruption cancels a pending swing.
- **Last Rites** replaces Reaper's base ability. A short in-world formation raises a carved spectral guillotine. Chains slow a nearby pack, then the blade drops once for heavy local damage. Bosses resist binding and take finite damage. The frame fades after impact, including between waves. Necromancer retains its soul slashes, domain and automatic evolution requirements.
- **Event Horizon** now creates a black hole. A 2.1-second formation sequence briefly focuses the camera at its target and freezes combat. A dark core, photon rim, accretion disk and curved light trails surround the horizon. Ordinary enemies are suspended and drawn toward it; minibosses and bosses resist the pull. Damage pulses lead to a powerful, once-only collapse after 5.2 combat seconds. The hole cannot reach across the map, and its remaining artwork cannot damage the next wave.
- Gravity displaces enemies smoothly without rewinding their path progress. Pulling stops on expiry and the offset eases back to the path; other capture effects retain control of their targets. Camera preferences are preserved.
- **Wrecking Ball** alternates swing directions and its chain sags at rest, then pulls tight during the sweep. From level 3, every third successful swing releases **Groundbreaker**: local bonus damage, a brief slow, ground fissures and flying debris. Misses do not earn charges. The actual moving ball still determines contact damage; shared knockback cooldowns still prevent loops. No active ability is added.
- New casts, gravity, combo progress and Groundbreaker state persist in checkpoints and remain deterministic at 20×. Reusable glow artwork and per-step gravity-source filtering keep the new effects bounded.

## Version 4.38 changes

- **Enemy Command** is a new solo or local co-op attack mode. Inspect a randomized AI defense, start with Space, then spend finite reserves to deploy enemies. P1 uses 1–5, E to deploy, R for the next card page; P2 uses 6–0, Enter and Right Shift. WASD/arrows move the view cursor; Tab shows the map. New cards unlock every 30 seconds. Breach the AI base before four minutes pass. The AI builds, upgrades and earns a separate defense budget. Checkpoints preserve both commanders and the AI exactly.
- All ultras are available automatically on a drafted tower. There are no equipment toggles. Reaper needs level 6 and 50 minion kills; Gargoyle needs level 6 and 50 distinct enemies affected by its own Petrifying Gaze across the whole game. Repeated pulses on one enemy do not add progress. Use G / Numpad + once requirements are met. The character preview still supports O and Y without progress requirements.
- Petrifying Gaze applies **Fear** for four seconds: slower movement and 25% increased damage taken, without a hard stun. Bosses resist the slow. Regent claws nearby enemies and throws feathers at distant ones.
- Boxer has slower, lower-damage basic punches. Flurry unlocks at level 3 with 10 punches, grows to 26 at mastery, and has an eight-second interval. Older saved low-tier flurries are cleared. It still costs $250.
- Driller travel time is distance-based at four tiles per second plus burrow/surface time. It predicts a point ahead of enemies and waits another 5–10 seconds after surfacing before considering a new journey. Raised ground and void remain forbidden.
- Hydra's level-one damage is reduced 12%, level two by 5%; higher tiers keep their damage. Breath stamina rises to 3.1 seconds, or 4 seconds from level 4. Grandmaster's base price drops from $49,500 to $17,600. Boss stuns are shorter, affect fewer towers, and happen less frequently.
- Mirror's last visible beam fades over 0.9 seconds after losing its target. It stops dealing damage immediately; the fading artwork cannot hit anything or restart without a target.
- Five new enemy types: **Siege Roller** builds momentum; **Wardweaver** shields nearby allies; **Storm Skimmer** banks as it flies; **Cinderling** makes a final heat rush; **Phase Wisp** alternates visible and hidden forms. Tank wheels now have rotating spokes as well as moving track pads.
- **36 new layouts** across Skyward Isles, Sunken Causeway and Cinder Caldera join the random map pool. Sky maps use disconnected floating islands joined by narrow bridges; open sky cannot hold towers. Routes remain connected and saved layouts stay fixed.
- **Gearspider** shoots slowing silk and weaves local path traps. Its max active creates a six-second woven capture field. **Geode Heart** launches crystal splinters, erupts after five hits and grows six shattering crystal spires with its active. Both have six visible tiers and work in randomized drafts, previews and saves.
- Mantis releases prey-marking razorwind every third blade pair. **Emerald Swarm** replaces Guillotine with six flying clockwork hunters. Stormglass hail has faceted ice, trails, debris and impact rings; Rift Lantern has layered apertures, orbiting fragments and braided energy lances.
- Reused glow/cloud textures and cheaper range/cone checks reduce repeated rendering and targeting work. Combat remains fixed-step, supports 20× and preserves damage timings.

## Version 4.37 changes

- The evolution banner above the catalog is removed. Equip controls appear only within Reaper's or Gargoyle's character view, with the same M / N keyboard bindings.
- Necromancer's in-world transformation now has a staged ritual: chains snap, vertebrae rise, ribs assemble individually, arms unfold, and the horned skull appears. The creature dissolves into the caster's armor before the camera returns. Battle simulation freezes during the six-second ritual; saved camera positions are preserved.
- Soul slashes have layered cutting wakes, blade fragments and sharper edges. Existing projectiles and impacts gain lightweight, bounded trail and spark accents; low graphics reduces their count.
- **Mantis** is a mechanical close-range predator with alternating scythe arms. From level 3, every fourth pair sweeps several enemies with an armor-piercing crosscut. Its max-level **Guillotine** braces, charges, and cuts a broad local cone.
- **Stormglass** holds a cloud inside a brass weather vessel. A moving cloud drops three hailstones per cast; from level 3 every fourth cast becomes forked lightning. Max-level **Cloudburst** rains repeated lightning over a chosen nearby area.
- **Rift Lantern** fires phase lances through paired apertures. Higher tiers pierce a line of enemies and expose targets every third cast. Max-level **Event Horizon** anchors a slowing rift with orbiting stars, then collapses in a final burst.
- All three towers have six visible upgrade stages, detection unlocks, keyboard-operated previews and abilities, randomized draft eligibility, and checkpoint support. Ground placement restrictions still apply.

## Version 4.36 changes

- Dreamcatcher and Ferrofluid are removed from play, drafts and shop filters. Older placements receive a full, one-time refund; affected loadouts are repaired. Removed sleep and wake effects are cleared while unrelated stuns remain.
- Gargoyle's six-second ultra transformation starts as a stone statue. Cracks spread through the shell, the upper-left, upper-right, lower-left and lower-right wings break free separately, then the body sheds its stone casing to reveal the existing Regent design. This happens on the battlefield with the current camera zoom, including the character-view demo.
- **Petrifying Gaze** replaces the base active: a short eye-charge followed by a damaging cone that turns ordinary enemies to stone. Bosses resist hard control. It never triggers a dive.
- **Obsidian Verdict** replaces the ultra active: a 2.8-second frozen charge assembles suspended swords. Combat then resumes as four colossal blades strike sequentially, followed by a larger finishing blade. Targets and splash stay near the guardian. The ability has its own damage timings and does not count as a passive dive.

### Gargoyle and Obsidian Regent

Gargoyle still casts stone feathers and makes periodic passive dives from level 3. Those dives remain available in both forms. At maximum level the base active is Petrifying Gaze. Reach level 6 and affect **50 distinct enemies** with that tower's Petrifying Gaze, then press **G / Numpad +** to evolve; no equipment setting is required. Regent retains its three-feather volley and faster passive dives, and gains Obsidian Verdict.

In the character preview, **O** switches forms, **Y** plays the stone-shell transformation, and **F** demonstrates the selected form's active. The preview needs no dive hits.

## Version 4.35 balance retained

- Driller damage +8%, Bubbleworks damage +22%. Bubbleworks gains a five-bubble damaging spurt every six seconds from level 2. Its short base bubble duration is unchanged.
- Boxer now costs exactly **$250**. Damage is reduced 4%; its multi-target flurry stays, and the KO passive is removed.
- Fewer optional flying enemies appear in waves. Aircraft introductions remain, while optional flyers often become appropriate ground enemies. Cannon gains air targeting at level 3; Freezer, Flamethrower and Mortar gain it at level 4. Scout, Drone Bay, Military Base, Freezer, Flamethrower and Prism get earlier hidden detection. Grounded melee towers retain their ground-only roles.
- Scrap Magnet's full-enemy capture is max-level only, with **one 20% roll per eligible collection check** and a cooldown even if the roll fails. Captured ordinary ground enemies orbit at their normal model size before being thrown. Bosses, minibosses and flyers cannot be captured.
- Cathedral Bell now releases segmented pressure crests, bright bronze-white chime fragments and refractive sound ribbons. Grand Peal has a converging charge and layered pressure release. Mimic has a new neutral porcelain mask and articulated frame; temporary copies retain their white-grey appearance.
- Glassblower is removed from play and random drafts. Existing placements are fully refunded once when loading an older save, obsolete glass shells are cleared, and affected loadouts are repaired.

### Version 4.34 changes

Casting animations now happen on the battlefield with a smooth zoom toward the tower and return to the player's previous view. The same animation plays inside the character preview; combat freezes during the cast. Domain minions have separate walking, flying, casting, biting and emergence animations.

### Version 4.33 changes

- Detailed Queen Bee and Reaper models, a frozen bone-creature transformation, character-view Necromancer previews, charged soul slashes and a full-map domain ultimate.

### Earlier balance changes

Eleven towers have been removed: Sandcastle, Paperwright, Paint Mixer, Pressure Chef, Domino Depot, Gravity Press, Jack-in-the-Box, Vacuum Works, Stitchwitch, Pinball and Mycelium. Old placements refund their recorded spending once. Saved cards and effects migrate safely to the retained roster.

- **Direct ability range:** Ranger traps and follow-up throws stay within Ranger's range. Other direct abilities also use local targeting. Intended reinforcements still march along the road, and Military Base's guided airstrike remains controllable across the map.
- **Mirror:** each connected relay adds 60% base damage. Relay links reach six tiles. Light visibly charges through the chain one segment at a time; longer chains have more charge time and coverage. Reflected beams grow wider and change from gold to orange and red as mirrors are added. Damage begins only when light reaches the enemy. No beam appears without a valid target. Eight firing seconds lead to four seconds of cooling.
- **Boxer:** 25% more base damage, a 20% shorter attack interval and faster multi-target flurries. Flurry strikes occur every 0.045 seconds at 22% normal punch damage. Its periodic KO stuns ordinary enemies in range for 3–5 seconds; bosses and minibosses are immune.
- **Ranger:** 10% more range. Stags impale with four seconds of bleeding; bears add a damaging maul. Pets still enter from the base and move against enemy traffic.
- **Photocopier:** double base damage and firing speed. Scans consume ink; an empty cartridge automatically refills in three seconds. J / Numpad − starts an early refill. The inspector displays ink and refill time. Maximum-level boss copies remain bounded and weaker than real bosses.
- **Beekeeper:** from level 4, grows up to four small road hives in local range. Hives sting nearby enemies. At level 6 / wave 12, **Queen Bee** consumes all hives and summons a giant queen for heavy local damage. Hives regrow afterward.
- **Scrap Magnet:** from level 5, occasionally lifts and throws an ordinary ground enemy, killing it on impact and causing local splash damage. Bosses and minibosses cannot be grabbed. The move has a long cooldown.
- **Wrecking Ball:** smoother windup, a wider swept contact area and stronger coverage. High-level impacts add a small displacement with a shared cooldown, preventing permanent push loops.
- **Cathedral Bell:** placement cost reduced from $11,000 to **$9,900**.

## Necromancer ultra evolution

Necromancer becomes available automatically on any drafted Reaper once that tower reaches level 6 and 50 minion kills. It does not consume a random tower slot or replace Reaper's starting card. Open **Reaper's character preview**, then press **O** to switch between Reaper and Necromancer, **Y** to replay the transformation, and **F** to demonstrate the domain. The preview requires no kills.

A placed Reaper must reach **level 6** and earn **50 of its own ordinary-enemy kills**. Bosses and minibosses do not count. Press **G (P1)** or **Numpad + (P2)**, or use its evolution button. Mimics cannot evolve. Earlier checkpoints retain evolved towers; unknown historical kills are not credited toward the new minion requirement.

The six-second transformation freezes combat for both players while the camera zooms toward Reaper on the map. A massive skeletal creature emerges behind the tower and channels green energy into it; the camera then returns smoothly. There is no full-screen overlay. Reaper and Queen Bee have more detailed illustrated anatomy, layered materials and animation; the game remains entirely 2D.

Necromancer's automatic attack charges a broad green soul slash. It hits multiple targets in a finite cone, penetrates armor and slows survivors. Each hit increases the next slash's damage multiplier exponentially, up to **one 50× strike**, then resets. This absorbs damage power and **does not heal the base**. Ordinary max-level Reaper retains its original kill-healing passive.

**Dread Dominion** replaces Necromancer's active ability. Its 3.2-second charge freezes combat, then transforms the entire map into a green, black and red domain for **30 combat seconds**, keeping all roads and placement rules intact. Enemies slow down, friendly towers within 3.5 tiles gain **35% damage** and demonic attack effects, temporary monster towers attack nearby enemies for 10–15 seconds, and three kinds of demons march from the base: a stomping brute, a fire-throwing imp and a slowing wraith. One domain can be active at a time, with a 90-second cooldown. Summons are capped and disappear with the domain. Evolution, charges, multipliers, domains and unfinished cinematics survive checkpoints.

## Maps, enemies and modes

144 route templates include forests, quarries, frozen outposts, fungal environments and ruined circuits. Roads have one entrance and one exit; circuits take one finite lap. The enemy guide explains hidden, flying, armored, splitting and support enemies. Eight bosses have distinct weapons, warned attacks and phase changes.

Defense has 30 waves, Rush 15, Boss Siege 12, and Endurance continues indefinitely. Finite modes can continue into endless play. Difficulty changes enemy strength. Boss Siege bosses have 10% less health and move 12% faster than their earlier balance.

## Saves and development

Progress saves every 15 seconds, on pause and when leaving the page. The previous valid checkpoint remains as a recovery copy. K saves immediately. Settings include reduced effects and impact flashes. Everything is 2D; Field Notes has been removed.

Run `npm test` for regression tests, `npm run build` to rebuild PLAY.html, or `npm start` to serve locally. The Pages workflow validates the game before publishing.

Art and audio include Kenney CC0 assets, with source information and licenses under `public/assets/`. Gameplay models, interface, animations and effects are implemented locally; the game makes no runtime network requests.
