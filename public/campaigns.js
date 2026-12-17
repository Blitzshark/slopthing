(function (root) {
  "use strict";

  // Campaign rules and authored scenes are shared by the menu, simulation and saves.
  const campaigns = [
    {
      id: "heartfire",
      name: "Heartfire",
      title: "The stolen Heartfire",
      subtitle: "Bring warmth back to the city.",
      description: "Follow the last ember through the Ashen Vault, Moss Crypt and Crystal Archive. Recover the city's stolen flame.",
      difficulty: "Wayfarer",
      realmOrder: [0, 1, 2],
      enemyHpMultiplier: 1,
      enemyDamageMultiplier: 1,
      spawnCountModifier: 0,
      combatRoomBonus: 4,
      bossHpMultiplier: 1.2,
      storyVariant: 0,
      encounterTheme: "lantern",
      accent: "#efa977",
      unlocks: "mirebound",
      unlockText: "Complete Heartfire to open Mirebound.",
    },
    {
      id: "mirebound",
      name: "Mirebound",
      title: "The drowned bell",
      subtitle: "Break the roots beneath the flood.",
      description: "Begin among the drowned roots of the Moss Crypt, cross the broken archive, then silence the bell in the Ashen Vault. Larger enemy patrols defend the floodgates.",
      difficulty: "Veteran",
      realmOrder: [1, 2, 0],
      enemyHpMultiplier: 1.12,
      enemyDamageMultiplier: 1.08,
      spawnCountModifier: 1,
      combatRoomBonus: 5,
      bossHpMultiplier: 1.35,
      storyVariant: 2,
      encounterTheme: "flood",
      accent: "#a8d49b",
      unlocks: "voidarchive",
      unlockText: "Complete Heartfire to unlock this campaign.",
    },
    {
      id: "voidarchive",
      name: "Void Archive",
      title: "The unwritten dawn",
      subtitle: "Find the page that remembers tomorrow.",
      description: "Enter the Crystal Archive first, recover its scattered pages from the Ashen Vault, and seal the living book in the Moss Crypt. Resilient guardians stalk every realm.",
      difficulty: "Master",
      realmOrder: [2, 0, 1],
      enemyHpMultiplier: 1.26,
      enemyDamageMultiplier: 1.16,
      spawnCountModifier: 1,
      combatRoomBonus: 6,
      bossHpMultiplier: 1.5,
      storyVariant: 4,
      encounterTheme: "echo",
      accent: "#b9aff5",
      unlocks: null,
      unlockText: "Complete Mirebound to unlock this campaign.",
    },
  ];

  const scenes = {
    mirebound: {
      awakening: {
        scene: "forest",
        title: "A bell under water",
        lines: [
          ["Mara", "The river rose against the current. There's a bell ringing under the roots."],
          ["The Wayfarer", "Three floodgates feed it. We'll follow them down and close the last one."],
          ["Mara", "Our scout is caught in the reeds. We can pull them free, or bind the gate before it breaks."],
        ],
        choices: [
          { id: "rescue", title: "Pull the scout ashore", description: "Save the scout. Each adventurer gains 12 maximum health and a little movement speed." },
          { id: "focus", title: "Bind the floodgate", description: "Each adventurer gains 15% attack damage. The scout is swept away." },
        ],
      },
      bargain: {
        scene: "archive",
        title: "The ferryman's shelf",
        lines: [
          ["The Ferryman", "I kept these supplies above the water. Take what you need."],
          ["Mara", "And that green light behind the glass?"],
          ["The Wayfarer", "A drowned oath. It might buy us better relics, if we accept its price."],
        ],
        choices: [
          { id: "supplies", title: "Take the dry supplies", description: "Each adventurer receives a healing potion and 25 gold." },
          { id: "cursed", title: "Swear the drowned oath", description: "Find rare equipment more often. Enemies gain 15% health and 10% damage." },
        ],
      },
      archive: {
        scene: "archive",
        title: "The bell's furnace",
        lines: [
          ["The Bell Keeper", "Every toll keeps the old city asleep. You should have left it drowned."],
          ["The Wayfarer", "Then we'll wake it. Open the furnace."],
          ["The Bell Keeper", "The chain ends here. Come and break it."],
        ],
        choices: [{ id: "continue", title: "Break the bell chain", description: "Face the Cinder King and release the river." }],
      },
      ending: {
        scene: "village",
        title: "The river runs home",
        lines: [
          ["Mara", "The water's falling. You can see the bridge again."],
          ["The Wayfarer", "No bell. Just the river, going where it should."],
          ["Mara", "There's a dry place by the hearth. Let's stay until morning."],
        ],
        choices: [{ id: "continue", title: "Return to camp", description: "Keep your earned embers. The Void Archive is now within reach." }],
      },
    },
    voidarchive: {
      awakening: {
        scene: "archive",
        title: "A missing morning",
        lines: [
          ["Mara", "Every clock stopped before dawn. The archive has erased tomorrow."],
          ["The Wayfarer", "There are still pages in the vault. We'll bring them to the book beneath the roots."],
          ["Mara", "Our scout is fading out of the ledger. Save their name, or use the ink to strengthen our weapons."],
        ],
        choices: [
          { id: "rescue", title: "Write the scout's name", description: "Restore the scout. Each adventurer gains 12 maximum health and a little movement speed." },
          { id: "focus", title: "Bind the ink to steel", description: "Each adventurer gains 15% attack damage. The scout's name disappears." },
        ],
      },
      bargain: {
        scene: "archive",
        title: "Margins of the furnace",
        lines: [
          ["The Scribe", "These pages survived the fire. There are supplies between the folds."],
          ["Mara", "One page is still writing. It knows our names."],
          ["The Wayfarer", "We can take what is offered, or sign the margin and let it follow us."],
        ],
        choices: [
          { id: "supplies", title: "Unfold the supplies", description: "Each adventurer receives a healing potion and 25 gold." },
          { id: "cursed", title: "Sign the living page", description: "Find rare equipment more often. Enemies gain 15% health and 10% damage." },
        ],
      },
      archive: {
        scene: "forest",
        title: "The book in the roots",
        lines: [
          ["The Last Scribe", "I wrote a world without endings. Even the roots learned to read."],
          ["The Wayfarer", "You've taken every morning with it. We're closing the book."],
          ["The Last Scribe", "Then turn the final page. The garden will answer."],
        ],
        choices: [{ id: "continue", title: "Close the living book", description: "Defeat the Bloom Matriarch and restore the unwritten dawn." }],
      },
      ending: {
        scene: "village",
        title: "The first unwritten day",
        lines: [
          ["Mara", "The clock moved. Look at that light on the rooftops."],
          ["The Wayfarer", "No one has written today yet. I think I'd like breakfast."],
          ["Mara", "Then breakfast it is. The rest can wait."],
        ],
        choices: [{ id: "continue", title: "Return to camp", description: "Keep your embers. Every campaign remains open for a new expedition." }],
      },
    },
  };

  const ids = campaigns.map((campaign) => campaign.id);
  for (const campaign of campaigns) {
    Object.freeze(campaign.realmOrder);
    Object.freeze(campaign);
  }
  Object.freeze(campaigns);

  function get(id) {
    return campaigns.find((campaign) => campaign.id === id) || null;
  }

  function normalize(raw) {
    const profile = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const known = (value) => Array.isArray(value) ? value.filter((id) => ids.includes(id)) : [];
    const completed = new Set(known(profile.completedCampaigns));
    const unlocked = new Set(["heartfire", ...known(profile.unlockedCampaigns)]);
    // Completion records restore their unlocks even if an older save omitted the list.
    for (const id of completed) {
      unlocked.add(id);
      if (get(id).unlocks) unlocked.add(get(id).unlocks);
    }
    return {
      ...profile,
      unlockedCampaigns: ids.filter((id) => unlocked.has(id)),
      completedCampaigns: ids.filter((id) => completed.has(id)),
    };
  }

  function canPlay(profile, id) {
    return !!get(id) && normalize(profile).unlockedCampaigns.includes(id);
  }

  function complete(raw, id) {
    const profile = normalize(raw), campaign = get(id);
    if (!campaign || !canPlay(profile, id)) return profile;
    return normalize({ ...profile, completedCampaigns: [...profile.completedCampaigns, id] });
  }

  function sceneFor(campaignId, chapter) {
    const scene = scenes[campaignId]?.[chapter];
    if (!scene) return null; // Heartfire keeps the original five dialogue variants.
    return { ...scene, lines: scene.lines.map((line) => [...line]), choices: scene.choices.map((choice) => ({ ...choice })) };
  }

  const api = Object.freeze({ campaigns, list: () => [...campaigns], get, normalize, complete, canPlay, sceneFor });
  root.DungeonCampaigns = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
