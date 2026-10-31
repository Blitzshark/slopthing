// Shared telegraph schedules keep server damage and client animation in sync.
export const FIELD_TIMING = Object.freeze({
  meteor: { delay: 4.5, duration: 5.1, interval: 100 },
  lightning: { delay: 2.5, duration: 3.1, interval: 100 },
  storm: { delay: 2.5, duration: 10.5, interval: 2.5 },
  golem: { delay: 1.6, duration: 9.5, interval: 2.4 },
  heal: { delay: 1, duration: 4.1, interval: 1 },
  tornado: { delay: 1, duration: 6, interval: 1 },
  blackhole: { delay: 5.5, duration: 6.2, interval: 100 },
  prism: { delay: 0, duration: 6, interval: 100 },
  blink: { delay: 0, duration: 2, interval: 100 },
  phoenix: { delay: 0, duration: 8, interval: 100 },
});
export const PROJECTILE_LIFETIME = 60;

// Shared server/client durations for mandatory duel cinematics.
export const CINEMATIC_DURATION = Object.freeze({
  meteor: 5.7,
  blackhole: 6.9,
  phoenix: 4.3,
  dragon: 4.6,
  golem: 4.1,
  storm: 4.8,
  rocket: 3.4,
});
