export const GAMES = [
  {
    id: "pocket",
    name: "Pocket Disaster",
    tag: "CO-OP HEIST",
    genre: "Co-op",
    color: "#d8a46e",
    icon: "⌂",
    subtitle: "Small crew. Oversized problems.",
    description:
      "Steal three valuables from a giant kitchen. Carry them to the getaway van, dodge the vacuum, and use the furniture to escape.",
    goal: "Bring 3 valuables to the van.",
    controls:
      "WASD move · Space jump · E pick up / deliver · Q throw · V camera",
    players: 6,
  },
  {
    id: "bodies",
    name: "Borrowed Bodies",
    tag: "POSSESSION SANDBOX",
    genre: "Sandbox",
    color: "#98bcb2",
    icon: "◉",
    subtitle: "Everything is a possible getaway.",
    description:
      "Jump between pigeons, shopping carts, cameras and vending machines. Use their abilities to deliver parcels across the plaza.",
    goal: "Deliver 3 parcels to the post office.",
    controls:
      "WASD move · E possess / pick up · F body ability · G leave body · Q throw",
    players: 6,
  },
  {
    id: "shift",
    name: "The Previous Shift",
    tag: "TIME-LOOP HEIST",
    genre: "Puzzle",
    color: "#a8a4cd",
    icon: "↻",
    subtitle: "Your worst teammate is yesterday’s you.",
    description:
      "Record yourself on pressure plates, rewind, then work alongside solid copies of your previous attempts to open the vault.",
    goal: "Hold all 3 plates, steal the vault case, return it to the exit.",
    controls: "WASD move · Space jump · E carry · R rewind early · Q throw",
    players: 6,
  },
  {
    id: "neighbors",
    name: "Bad Neighbors",
    tag: "SOCIAL MISCHIEF",
    genre: "Social",
    color: "#c4a0a4",
    icon: "▥",
    subtitle: "A perfectly ordinary building. Allegedly.",
    description:
      "Everyone has a home and a private list of things to borrow. Collect your targets while your neighbors make off with the furniture.",
    goal: "Complete your 3 private apartment jobs.",
    controls:
      "WASD move · E steal / return · Q throw · F ring the nearest doorbell",
    players: 6,
  },
  {
    id: "cargo",
    name: "Cargo Cult",
    tag: "CO-OP DRIVING",
    genre: "Co-op",
    color: "#9db2ce",
    icon: "▰",
    subtitle: "Please keep the moon secured.",
    description:
      "Load a shared truck with impossible cargo and drive to the matching depots. A moon changes gravity. A storm floods the road. A furnace heats things up.",
    goal: "Load and deliver all 3 cargoes to their matching depots.",
    controls:
      "WASD walk / drive · E carry / load / enter / exit truck · Space jump · Q throw",
    players: 6,
  },
  {
    id: "raiders",
    name: "Room Raiders",
    tag: "BUILD & BREAK IN",
    genre: "Building",
    color: "#b5bd8c",
    icon: "▧",
    subtitle: "You built this. Now survive it.",
    description:
      "Build a room with crates, springs and spinning traps. Then raid the stitched-together mansion, recover its keys, and find the exit.",
    goal: "Build your room, then collect every key and reach the exit.",
    controls:
      "Build: 1 crate · 2 spring · 3 spinner · click floor · Ready. Raid: WASD · Space · E",
    players: 6,
  },
];
export const gameById = (id) => GAMES.find((g) => g.id === id);
