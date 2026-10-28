export const DEFAULT_BINDINGS = {
  fire: "Mouse0",
  forward: "KeyW",
  backward: "KeyS",
  left: "KeyA",
  right: "KeyD",
  jump: "Space",
  sprint: "ShiftLeft",
  crouch: "KeyC",
  inspect: "KeyI",
  reload: "KeyR",
  scope: "KeyE",
  special: "KeyF",
  ultimate: "KeyG",
  slot1: "Digit1",
  slot2: "Digit2",
  pickup: "KeyZ",
  scoreboard: "Tab",
  friends: "KeyP",
  chat: "KeyT",
  voice: "KeyV",
  spectatePrevious: "ArrowLeft",
  spectateNext: "ArrowRight",
  spectateCamera: "KeyB",
};
export const ACTION_LABELS = {
  fire: "Fire weapon",
  forward: "Move forward",
  backward: "Move backward",
  left: "Strafe left",
  right: "Strafe right",
  jump: "Jump",
  sprint: "Sprint",
  crouch: "Crouch / slide",
  inspect: "Inspect weapon",
  reload: "Reload",
  scope: "Scope / aim",
  special: "Weapon ability",
  ultimate: "Weapon ultimate",
  slot1: "Weapon slot 1",
  slot2: "Weapon slot 2",
  pickup: "Pick up weapon",
  scoreboard: "Scoreboard",
  friends: "Friends",
  chat: "Chat",
  voice: "Voice",
  spectatePrevious: "Previous teammate",
  spectateNext: "Next teammate",
  spectateCamera: "Spectator camera",
};
export const validBinding = (code) =>
  /^(Mouse[0-4]|Key[A-Z]|Digit[0-9]|Space|Tab|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(
    code,
  );
export const keyLabel = (code) =>
  (
    ({
      Mouse0: "Left mouse",
      Mouse1: "Middle mouse",
      Mouse2: "Right mouse",
      Mouse3: "Mouse 4",
      Mouse4: "Mouse 5",
    })[code] || code
  )
    .replace(/^Key/, "")
    .replace(/^Digit/, "")
    .replace("ShiftLeft", "Shift")
    .replace("ShiftRight", "Right Shift")
    .replace("ControlLeft", "Ctrl")
    .replace("ControlRight", "Right Ctrl")
    .replace("Arrow", "");
export function createBindings(container) {
  let values = { ...DEFAULT_BINDINGS },
    pending = null;
  try {
    const stored = JSON.parse(localStorage.getItem("arena-bindings") || "{}");
    for (const [a, k] of Object.entries(stored))
      if (a in values && validBinding(k)) values[a] = k;
  } catch {}
  const save = () => {
    localStorage.setItem("arena-bindings", JSON.stringify(values));
    render();
  };
  function render() {
    container.replaceChildren();
    for (const [action, label] of Object.entries(ACTION_LABELS)) {
      const row = document.createElement("div");
      row.className = "binding-row";
      const text = document.createElement("span");
      text.textContent = label;
      const button = document.createElement("button");
      button.dataset.binding = action;
      button.textContent =
        pending === action ? "Press a key…" : keyLabel(values[action]);
      button.onclick = () => {
        pending = action;
        render();
      };
      row.append(text, button);
      container.append(row);
    }
  }
  render();
  return {
    code: (a) => values[a],
    label: (a) => keyLabel(values[a]),
    down: (a, keys) => keys.has(values[a]),
    action: (code) => Object.keys(values).find((a) => values[a] === code),
    capture(e) {
      if (!pending) return false;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === "Escape") {
        pending = null;
        render();
        return true;
      }
      if (!validBinding(e.code)) return true;
      const action = pending,
        other = Object.keys(values).find(
          (a) => a !== action && values[a] === e.code,
        ),
        old = values[action];
      values[action] = e.code;
      if (other) values[other] = old;
      pending = null;
      save();
      return true;
    },
    capturePointer(e) {
      if (!pending) return false;
      return this.capture({
        code: "Mouse" + e.button,
        preventDefault: () => e.preventDefault(),
        stopImmediatePropagation: () => e.stopImmediatePropagation(),
      });
    },
    reset() {
      values = { ...DEFAULT_BINDINGS };
      pending = null;
      save();
    },
  };
}
