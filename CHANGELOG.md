# 7.0.0 — Platform Tag classes and hidden-impostor Lights Out

- Removed Battle. Tag now uses side-view platform movement, full 360-degree aim, and no HP or damage eliminations.
- Security Guard is Uncommon; its ultimate places three random traps with a five-second stun.
- Replaced Courier with Epic Mimic: one copied normal ability per outgoing tag, plus three stored stolen ultimate casts without cooldown.
- Added Legendary Chronomancer with Time Anchor and Time Fracture. Courier account unlocks migrate to Mimic.
- Kept random Tag pickups on Q; class ability uses Space/click and ultimate uses F.
- Expanded Lights Out to a 3600 × 2400, nine-room facility with a disguised impostor, one-shot sheriff, sabotage and name/color disguises. No voting.
- Generator tasks now require twenty successes, with four-second work phases and pressure, sequence, memory and symbol-matching games. Failures lose progress and alert the impostor.
- Hid private roles/evidence from other clients and added explicit current aim to cast packets.
- Added bounded graceful SIGTERM/SIGINT shutdown handling.
