export const SPELLS = Object.freeze({
  freeze: {
    name: "Freeze",
    short: "ICE",
    color: 0x8eeaff,
    cost: 22,
    cooldown: 4.5,
    description: "An ice bolt that stops a rival in their tracks.",
    glyph: "M0-17 0 17M-15-8 15 8M-15 8 15-8M-4-13 0-9 4-13M-4 13 0 9 4 13",
  },
  fireball: {
    name: "Fireball",
    short: "FIRE",
    color: 0xff985b,
    cost: 12,
    cooldown: 0.85,
    description: "Explosive fire. Very effective at moving people.",
    glyph: "M1-18Q13-3 9 1Q18-6 15 7Q11 21-4 16Q-20 10-12-3Q-8 4-4-1Q2-8 1-18Z",
  },
  shield: {
    name: "Shield",
    short: "WARD",
    color: 0x92f6cb,
    cost: 24,
    cooldown: 8,
    description: "A three-second ward that reflects incoming spells.",
    glyph: "M0-17 15-11 13 5Q10 14 0 19Q-10 14-13 5L-15-11ZM-7 0-1 6 9-6",
  },
  illusion: {
    name: "Illusion",
    short: "ECHO",
    color: 0xc3a0ff,
    cost: 28,
    cooldown: 10,
    description: "Three decoys. Let someone else take the fireball.",
    glyph: "M-19 0Q0-22 19 0Q0 22-19 0ZM0-7A7 7 0 1 0 0 7A7 7 0 1 0 0-7",
  },
  dragon: {
    name: "Summon Dragon",
    short: "DRAGON",
    color: 0xffd579,
    cost: 60,
    cooldown: 18,
    description: "A flying companion with twelve seconds of bad intentions.",
    glyph:
      "M-16 14-5 6-7-3 1-15 5-5 16-8 12 3 3 8 1 17M-7-3-17-10-14 3M4 1 11 0",
  },
});
export const SPELL_IDS = Object.freeze(Object.keys(SPELLS));
export function randomSpells(previous = [], random = Math.random) {
  const pool = [...SPELL_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const result = pool.slice(0, 3);
  if (result.every((id) => previous.includes(id)))
    result[2] = SPELL_IDS.find((id) => !previous.includes(id));
  return result;
}
export const hex = (color) => "#" + color.toString(16).padStart(6, "0");
