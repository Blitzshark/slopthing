// Shared story and encounter direction. Captions are authored, never generated at runtime.
export const BOSS_STORIES = {
  ember: {
    epithet: "THE LAST WATCHMAN",
    beats: [
      [
        "The sealed forge",
        "When the mountain split, its watchman locked the gates from within.",
      ],
      [
        "A vow without an end",
        "The workers escaped. Their guardian never stopped burning.",
      ],
      [
        "Fire Knight",
        "Turn the furnace valves. Give him a battle that can finally end.",
      ],
    ],
    phases: [
      "The oath holds.",
      "His armor has become a furnace.",
      "Only the man inside remains.",
    ],
    objective:
      "The furnace feeds his armor. Open its valves and vent the heat.",
    exposed: "The furnace falls silent. His armor can no longer mend.",
    ending: "For the first time in a century, the watchman leaves his post.",
    motion: "duelist",
  },
  frost: {
    epithet: "THE CROWN THAT REMEMBERS",
    beats: [
      [
        "The winter archive",
        "A dying city sealed its memories beneath the reservoir.",
      ],
      [
        "An empty throne",
        "Its ruler gave up a body so those memories could survive.",
      ],
      [
        "Ice Guardian",
        "The crown remembers every intruder. Break its locks in order.",
      ],
    ],
    phases: [
      "The archive awakens.",
      "Old memories fracture into weapons.",
      "The last memory refuses to melt.",
    ],
    objective:
      "Follow the lit runes. Each shattered lock reveals the next memory.",
    exposed:
      "The final lock shatters. The crown has nothing left to hide behind.",
    ending: "The ice releases voices that have not been heard for generations.",
    motion: "levitate",
  },
  storm: {
    epithet: "THE UNFINISHED ENGINE",
    beats: [
      [
        "One more sunrise",
        "The station was built to keep the city alive through a sunless winter.",
      ],
      [
        "No shutdown command",
        "Its engineers vanished. The engine continued to ask for more power.",
      ],
      [
        "Storm Golem",
        "Ground its circuit before the station consumes the sky.",
      ],
    ],
    phases: [
      "The engine takes a reading.",
      "Output exceeds every limit.",
      "The containment rings are failing.",
    ],
    objective:
      "Charge the relays in sequence. The grounding cable shows the next pad.",
    exposed: "The circuit is grounded. Strike the suspended heart.",
    ending: "Beyond the station, a sky full of stars returns.",
    motion: "orbit",
  },
  eclipse: {
    epithet: "THE DOOR THAT LOOKED BACK",
    beats: [
      [
        "The first crossing",
        "The observatory opened a door to a world that had already ended.",
      ],
      [
        "Something answered",
        "They closed the doorway. The thing on the other side learned to open it.",
      ],
      [
        "Rift Guardian",
        "Recover the anchors from both worlds before it joins them to ours.",
      ],
    ],
    phases: [
      "A shape behind the veil.",
      "The other world presses through.",
      "Distance begins to fail.",
      "There is no longer a door.",
    ],
    objective:
      "Cross into both dimensions. Bring their anchor crystals back through the portals.",
    exposed:
      "The anchors hold. The thing between worlds is trapped here with you.",
    ending: "The doorway closes. Something knocks once from the other side.",
    motion: "warp",
  },
  thorn: {
    epithet: "THE GARDENER BELOW",
    beats: [
      [
        "A cure for hunger",
        "The conservatory bred a root that could grow through stone.",
      ],
      [
        "A different appetite",
        "It learned the shape of a hand from the gardener who fed it.",
      ],
      [
        "Thorn Matriarch",
        "Carry fire to its root hearts. Do not let the seed consume you.",
      ],
    ],
    phases: [
      "The garden is listening.",
      "The roots reach beyond their beds.",
      "Everything blooms at once.",
    ],
    objective:
      "Take burning seeds from the brazier and deliver them to separate root hearts.",
    exposed:
      "Fire reaches the root network. The flower opens its unguarded mouth.",
    ending: "Under the ash, one ordinary green shoot survives.",
    motion: "rooted",
  },
  iron: {
    epithet: "THE WAR THAT NEVER ENDED",
    beats: [
      [
        "The final order",
        "The foundry built a siege engine that could never retreat.",
      ],
      [
        "An abandoned battlefield",
        "The war ended before anyone taught it what peace meant.",
      ],
      [
        "Iron Behemoth",
        "Lure its ram into the anchors. Break the machine with its own strength.",
      ],
    ],
    phases: [
      "Target acquired.",
      "Safety interlocks disengaged.",
      "The furnace runs without a governor.",
    ],
    objective:
      "Stand beyond an anchor pylon and bait a direct charge through it.",
    exposed: "The last anchor tears out its armor. The engine is exposed.",
    ending: "At last, the machine receives an order it can obey: stand down.",
    motion: "crawler",
  },
  tide: {
    epithet: "THE DEBT OF THE DROWNED",
    beats: [
      [
        "The drowned causeway",
        "When the sea took the crossing, its keeper rang the warning bell.",
      ],
      [
        "A promise beneath the water",
        "The sailors were saved. Something below kept the keeper.",
      ],
      [
        "Tide Leviathan",
        "Drain the basin at low tide. Make the depths release what they took.",
      ],
    ],
    phases: [
      "The bell sounds below.",
      "The basin becomes an ocean.",
      "The deep rises to meet you.",
    ],
    objective:
      "Work the drain wheels during low tide. Leave the flood lanes when the water rises.",
    exposed:
      "The basin empties. The creature can no longer shelter beneath the flood.",
    ending: "The warning bell rings once more, this time in open air.",
    motion: "serpent",
  },
  sand: {
    epithet: "THE KEEPER OF LOST HOURS",
    beats: [
      [
        "The buried observatory",
        "Its astronomer measured the moment the world would end.",
      ],
      [
        "One stolen hour",
        "To delay it, she broke the clock. Every hour since has belonged to her.",
      ],
      [
        "Sand Wraith",
        "Find the true seal among its reflections. Return the stolen time.",
      ],
    ],
    phases: [
      "The first reflection.",
      "The same moment returns.",
      "The glass remembers a different future.",
      "The final grain falls.",
    ],
    objective:
      "Watch for the open eye. Only the real seal takes damage during its reveal.",
    exposed: "The reflections vanish. There is only one keeper left to face.",
    ending: "For a moment, every clock agrees. Then time moves on.",
    motion: "drift",
  },
};

export function storyBeat(scene, progress) {
  const beats = scene.beats;
  if (!beats?.length) return { title: scene.title, subtitle: scene.subtitle };
  const index = Math.min(
    beats.length - 1,
    Math.floor(Math.max(0, progress) * beats.length),
  );
  return { title: beats[index][0], subtitle: beats[index][1], index };
}
