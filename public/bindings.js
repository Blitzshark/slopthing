export const DEFAULT_BINDINGS = Object.freeze({
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  run: "ShiftLeft",
  crouch: "KeyC",
  interact: "KeyE",
  primary: "KeyF",
  attack: "Mouse0",
  heartbeat: "Space",
  camera: "KeyV",
  sense: "KeyQ",
  blackout: "KeyR",
  inspect: "KeyI",
  cursor: "Tab",
});
export const BINDING_NAMES = {
  forward: "Move forward",
  back: "Move back",
  left: "Move left",
  right: "Move right",
  run: "Sprint",
  crouch: "Crouch / stand",
  interact: "Interact / inspect locker",
  primary: "Flashlight / borrow face",
  attack: "Creature claws",
  heartbeat: "Heartbeat",
  camera: "Survivor camera",
  sense: "Listening pulse",
  blackout: "Local blackout",
  inspect: "Inspect held tool",
  cursor: "Free cursor",
};
export const validCode = (c) =>
  typeof c === "string" &&
  /^(Key[A-Z]|Digit[0-9]|Mouse[0-4]|F([1-9]|1[0-2])|Space|Tab|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter|Backspace|CapsLock|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash)$/.test(
    c,
  );
export function normalizeBindings(raw) {
  const out = { ...DEFAULT_BINDINGS };
  if (raw && typeof raw === "object") {
    const used = new Set();
    for (const action of Object.keys(out)) {
      const code = Object.hasOwn(raw, action) ? raw[action] : out[action];
      if (validCode(code) && !used.has(code)) {
        out[action] = code;
        used.add(code);
      } else if (!used.has(out[action])) used.add(out[action]);
      else out[action] = "";
    }
  }
  return out;
}
export function rebind(bindings, action, code) {
  if (!Object.hasOwn(DEFAULT_BINDINGS, action) || !validCode(code))
    return bindings;
  const out = { ...bindings },
    other = Object.keys(out).find((k) => k !== action && out[k] === code);
  if (other) out[other] = out[action];
  out[action] = code;
  return out;
}
export function keyLabel(code) {
  if (!code) return "Unbound";
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  return (
    {
      Mouse0: "LMB",
      Mouse1: "MMB",
      Mouse2: "RMB",
      Mouse3: "Mouse 4",
      Mouse4: "Mouse 5",
      ShiftLeft: "Shift",
      ShiftRight: "Right Shift",
      ControlLeft: "Ctrl",
      ControlRight: "Right Ctrl",
      Space: "Space",
      Tab: "Tab",
      ArrowUp: "↑",
      ArrowDown: "↓",
      ArrowLeft: "←",
      ArrowRight: "→",
    }[code] || code
  );
}
