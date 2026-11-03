export const DEFAULT_SHOOTING = Object.freeze({
  fire: "Mouse0",
  aim: "Mouse2",
  reload: "KeyR",
});
export function validShootingCode(code) {
  return (
    typeof code === "string" &&
    /^(Mouse[0-4]|Key[A-Z]|Digit[0-9])$/.test(code) &&
    !["KeyW", "KeyA", "KeyS", "KeyD", "KeyC", "KeyV", "KeyQ", "KeyE"].includes(
      code,
    )
  );
}
export function normalizeShooting(raw) {
  const out = { ...DEFAULT_SHOOTING };
  if (!raw || typeof raw !== "object") return out;
  for (const action of Object.keys(out)) {
    const code = raw[action];
    if (validShootingCode(code)) {
      const other = Object.keys(out).find(
        (k) => k !== action && out[k] === code,
      );
      if (other) out[other] = out[action];
      out[action] = code;
    }
  }
  return out;
}
export function bindShooting(current, action, code) {
  if (!Object.hasOwn(DEFAULT_SHOOTING, action) || !validShootingCode(code))
    return current;
  const out = { ...current },
    other = Object.keys(out).find((k) => k !== action && out[k] === code);
  if (other) out[other] = out[action];
  out[action] = code;
  return out;
}
export const shootingLabel = (code) =>
  ({
    Mouse0: "LEFT MOUSE",
    Mouse1: "MIDDLE MOUSE",
    Mouse2: "RIGHT MOUSE",
    Mouse3: "MOUSE 4",
    Mouse4: "MOUSE 5",
  })[code] || code.replace(/^Key|^Digit/, "");
