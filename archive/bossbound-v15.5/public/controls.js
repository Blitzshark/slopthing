export const CONTROL_GROUPS = [
  {
    name: "Movement",
    actions: {
      up: ["Move forward", "KeyW"],
      down: ["Move backward", "KeyS"],
      left: ["Move left", "KeyA"],
      right: ["Move right", "KeyD"],
      jump: ["Jump", "Space"],
      sprint: ["Sprint", "ShiftLeft"],
      crouch: ["Crouch", "ControlLeft"],
    },
  },
  {
    name: "Camouflage",
    actions: {
      paint: ["Paint body / finish painting", "KeyP"],
      rotate: ["Rotate body", "KeyE"],
      clone: ["Place decoy", "KeyQ"],
      whistle: ["Whistle", "KeyF"],
      lock: ["Lock body position", "KeyX"],
      smaller: ["Make body smaller", "KeyZ"],
      larger: ["Make body larger", "KeyC"],
    },
  },
  {
    name: "Hunter",
    actions: {
      attack: ["Fire shotgun", "Mouse0"],
      aim: ["Toggle aim", "Mouse2"],
      reload: ["Reload shotgun", "KeyR"],
    },
  },
  { name: "Spectator", actions: { spectate: ["Next player", "KeyV"] } },
];
export const DEFAULT_BINDS = Object.fromEntries(
  CONTROL_GROUPS.flatMap((g) =>
    Object.entries(g.actions).map(([a, v]) => [a, v[1]]),
  ),
);
export const validBinding = (code) =>
  typeof code === "string" &&
  /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Tab|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight|Mouse[012])$/.test(
    code,
  );
export function migrateBindings(saved = {}) {
  const result = { ...DEFAULT_BINDS };
  if (saved && typeof saved === "object")
    for (const [action, code] of Object.entries(saved)) {
      if (!Object.hasOwn(result, action) || !validBinding(code)) continue;
      const other = Object.keys(result).find(
        (k) => k !== action && result[k] === code,
      );
      if (other) result[other] = result[action];
      result[action] = code;
    }
  return result;
}
