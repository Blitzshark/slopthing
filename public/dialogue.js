/*
 * EDITABLE STORY SCRIPT — public/dialogue.js
 * Each chapter has five variants, selected once per expedition and kept in saves.
 * Edit the three lines and matching title for a variant together. Speakers follow
 * the order in voices below. Choice IDs are save keys; keep those IDs unchanged.
 * Branch lines at the bottom reflect the choices the party actually made.
 */
(function (root) {
  "use strict";
  const variants = {
    // AWAKENING — the cold village, before the party enters the keep.
    awakening: [
      [
        "Every fire went out last night. Even the ovens are cold.",
        "There's still a light under the keep. We'll start there.",
        "Wait. Our scout is caught under that cart. The gate won't stay open long.",
      ],
      [
        "That bell woke the whole street. Then all the lanterns went out.",
        "I heard it too. It came from below the keep.",
        "The scout found the gate, but the cart fell on them. We need to decide quickly.",
      ],
      [
        "Did you see the sparks over the river? After that, nothing would burn.",
        "They drifted toward the keep. Let's follow them.",
        "First, look at the cart. Our scout is pinned there, and the gate is coming down.",
      ],
      [
        "The watch found one warm lantern. The rest went cold.",
        "It came from the keep. Someone down there still has a fire.",
        "Our scout is trapped by the gate. We can help, but we'll lose our head start.",
      ],
      [
        "No smoke from the bakery this morning. I've never seen that before.",
        "There was a glow in the old well. The Heartfire must be below us.",
        "The scout's caught under the supply cart. Help them, or go before the gate closes.",
      ],
    ],
    // BARGAIN — the Lantern Keeper offers supplies beside the garden altar.
    bargain: [
      [
        "You're past the first guardian. Here, catch your breath.",
        "Thanks. What's that light under the roots?",
        "An altar. We can take the supplies, or see what it offers.",
      ],
      [
        "I left you a chest by the arch. There should be enough for everyone.",
        "And the whispering? Is that yours too?",
        "It's coming from the altar. We don't have to answer it.",
      ],
      [
        "Mind the roots. They've covered half the old barracks.",
        "There's a chest here, and something tucked behind it.",
        "The altar offers better relics. I doubt they'll come free.",
      ],
      [
        "Someone's still looking after this garden. It isn't me.",
        "Your supplies will help. Is it safe to touch that altar?",
        "Probably safer to leave it alone. Unless we want the risk.",
      ],
      [
        "The garden's warmer since you beat the guardian. That's new.",
        "The altar's awake too. I can hear it from here.",
        "Let's choose. Supplies for the road, or whatever it's offering.",
      ],
    ],
    // ARCHIVE — one final guardian stands between the party and the Heartfire.
    archive: [
      [
        "The city's fires are here. I've kept them safe.",
        "People need them back. Open the door.",
        "Then come through. I'll see if you can carry the Heartfire.",
      ],
      [
        "No one has reached this room in years.",
        "Then you won't mind if we leave with the flame.",
        "You'll have to get past me first.",
      ],
      [
        "The city gave me its fire. That was our bargain.",
        "The city is freezing. Whatever they agreed to, it has to end.",
        "If you want the Heartfire, come and take it.",
      ],
      [
        "I've kept that flame burning all this time.",
        "Good. Now let us take it home.",
        "Show me you can protect it, and we'll talk.",
      ],
      [
        "You've come a long way for one small fire.",
        "It's enough to light the rest. Let us through.",
        "One last door. You know who guards it.",
      ],
    ],
    // ENDING — the same village, with its hearths burning again.
    ending: [
      [
        "Look. Smoke from the bakery.",
        "We made it. Let's get everyone warm.",
        "I'll put the kettle on.",
      ],
      [
        "They're ringing the bell. They must have seen us.",
        "They've opened the gate too. Come on.",
        "There's room by the fire.",
      ],
      [
        "The sparks are gone from the river.",
        "Back in the hearths, where they belong.",
        "Let's head in before the bread's gone.",
      ],
      [
        "The watch left a lantern on the bridge for us.",
        "We should tell them what happened down there.",
        "After you've had something to eat.",
      ],
      [
        "I can smell bread again. That's a good start.",
        "Warm windows too. I missed those.",
        "Come inside. You've earned a rest.",
      ],
    ],
  };
  const titles = {
    awakening: [
      "The last ember",
      "The midnight bell",
      "Sparks on the river",
      "A warm lantern",
      "The cold bakery",
    ],
    bargain: [
      "A place to rest",
      "Under the arch",
      "The garden chest",
      "The garden keeper",
      "The waking altar",
    ],
    archive: [
      "The last door",
      "An unexpected visit",
      "The old bargain",
      "The keeper",
      "One small fire",
    ],
    ending: [
      "Home again",
      "The open gate",
      "Back to the hearths",
      "The bridge lantern",
      "Morning bread",
    ],
  };
  const voices = {
    awakening: ["Mara", "The Wayfarer", "Mara"],
    bargain: ["The Lantern Keeper", "Mara", "The Wayfarer"],
    archive: ["The Archivist", "The Wayfarer", "The Archivist"],
    ending: ["Mara", "The Wayfarer", "Mara"],
  };
  const chapters = {
    awakening: {
      scene: "village",
      choices: [
        {
          id: "rescue",
          title: "Help the scout",
          description:
            "Each adventurer gains 12 maximum health and a little movement speed. The scout survives.",
        },
        {
          id: "focus",
          title: "Head for the Heartfire",
          description:
            "Each adventurer gains 15% attack damage. Leave the scout behind.",
        },
      ],
    },
    bargain: {
      scene: "forest",
      choices: [
        {
          id: "supplies",
          title: "Take the supplies",
          description: "Each adventurer gets one healing potion and 25 gold.",
        },
        {
          id: "cursed",
          title: "Touch the altar",
          description:
            "Find rare equipment more often. Enemies gain 15% health and 10% damage.",
        },
      ],
    },
    archive: {
      scene: "archive",
      choices: [
        {
          id: "continue",
          title: "Enter the archive",
          description: "Face the last guardian and recover the Heartfire.",
        },
      ],
    },
    ending: {
      scene: "village",
      choices: [
        {
          id: "continue",
          title: "Return to camp",
          description: "Keep your earned embers for the next expedition.",
        },
      ],
    },
  };
  // CONDITIONAL LINES — replace the indicated chapter line after a choice.
  const branches = {
    archiveRescue: "The scout is still with us. We're all going home.",
    endingRescue:
      "The scout returned with us. They'll keep a lantern by the bridge for the next party.",
    endingFocus:
      "There's an empty seat by the fire. We won't forget who should be sitting there.",
    endingCursed:
      " Far below, something began to stir. We should keep an eye on that garden.",
  };
  for (const [id, chapter] of Object.entries(chapters)) {
    chapter.title = titles[id][0];
    chapter.lines = voices[id].map((speaker, index) => [
      speaker,
      variants[id][0][index],
    ]);
  }
  const dialogue = { chapters, variants, titles, branches, variantCount: 5 };
  root.DungeonDialogue = dialogue;
  if (typeof module !== "undefined") module.exports = dialogue;
})(globalThis);
