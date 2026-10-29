export const ACTIONS = {
  forward: "Move forward",
  back: "Move backward",
  left: "Move left",
  right: "Move right",
  jump: "Jump",
  sprint: "Sprint",
  crouch: "Crouch",
  fire: "Fire",
  aim: "Aim",
  reload: "Reload",
  inspect: "Inspect",
  pistol: "Weapon slot 1",
  akm: "Weapon slot 2",
  sniper: "Weapon slot 3",
  shotgun: "Melee",
  settings: "Settings",
  gunsmith: "Gunsmith",
  rpg: "Frag grenade",
  axe: "Breaching axe",
  flash: "Flashbang",
  voice: "Push to talk",
  quick: "Quick commands",
  interact: "Plant / defuse",
  nextWeapon: "Next weapon",
  previousWeapon: "Previous weapon",
  ultimate: "Ultimate",
  nuke: "Launch nuke",
  spectatePrev: "Previous spectator target",
  spectateNext: "Next spectator target",
  spectateCamera: "Spectator camera",
};
export const DEFAULTS = {
  axe: ["Digit7", ""],
  flash: ["Digit6", ""],
  voice: ["KeyT", ""],
  quick: ["KeyH", ""],
  interact: ["KeyE", ""],
  forward: ["KeyW", "ArrowUp"],
  back: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  jump: ["Space", ""],
  sprint: ["ShiftLeft", "ShiftRight"],
  crouch: ["KeyC", ""],
  fire: ["Mouse0", ""],
  aim: ["Mouse2", ""],
  reload: ["KeyR", ""],
  inspect: ["KeyI", ""],
  pistol: ["Digit1", ""],
  akm: ["Digit2", ""],
  sniper: ["Digit3", ""],
  shotgun: ["Digit4", ""],
  settings: ["Tab", ""],
  gunsmith: ["KeyB", ""],
  rpg: ["Digit5", ""],
  nextWeapon: ["KeyX", "WheelDown"],
  previousWeapon: ["KeyZ", "WheelUp"],
  ultimate: ["KeyG", ""],
  nuke: ["KeyN", ""],
  spectatePrev: ["BracketLeft", ""],
  spectateNext: ["BracketRight", ""],
  spectateCamera: ["KeyV", ""],
};
const STORE = "placeholder.keybinds.v1";
export const validCode = (c) =>
  typeof c === "string" &&
  (/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Mouse[0-4]|Wheel(Up|Down)|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Space|Tab|Enter|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|CapsLock|Home|End|PageUp|PageDown|Insert|F[1-4]|F[6-9]|F10)$/.test(
    c,
  ) ||
    c === "");
export function sanitizeBindings(raw) {
  const result = {},
    used = new Set();
  const actions = Object.keys(ACTIONS).sort(
    (a, b) => Number(Array.isArray(raw?.[b])) - Number(Array.isArray(raw?.[a])),
  );
  for (const a of actions) {
    const row = Array.isArray(raw?.[a]) ? raw[a] : DEFAULTS[a];
    result[a] = [0, 1].map((i) => {
      const code = validCode(row[i]) ? row[i] : DEFAULTS[a][i];
      if (code && used.has(code)) return "";
      if (code) used.add(code);
      return code;
    });
  }
  return result;
}
export function assignBinding(bindings, action, index, code) {
  if (!ACTIONS[action] || ![0, 1].includes(index) || !validCode(code))
    return bindings;
  const next = structuredClone(bindings),
    old = next[action][index];
  if (code)
    for (const a of Object.keys(ACTIONS))
      for (let i = 0; i < 2; i++) if (next[a][i] === code) next[a][i] = old;
  next[action][index] = code;
  return next;
}
export function keyLabel(code) {
  if (!code) return "—";
  if (code.startsWith("Wheel"))
    return code === "WheelUp" ? "Wheel ↑" : "Wheel ↓";
  const arrows = {
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowLeft: "←",
    ArrowRight: "→",
  };
  if (arrows[code]) return arrows[code];
  if (code.startsWith("Mouse"))
    return ["Mouse 1", "Mouse 3", "Mouse 2", "Mouse 4", "Mouse 5"][
      +code.slice(5)
    ];
  return code
    .replace(/^Key|^Digit/, "")
    .replace("Left", " L")
    .replace("Right", " R");
}
export function createKeybinds({ onOpen, onClose, onChange } = {}) {
  let raw;
  try {
    raw = JSON.parse(localStorage.getItem(STORE));
  } catch {}
  let bindings = sanitizeBindings(raw),
    capture = null;
  const dialog = document.getElementById("keybinds"),
    list = document.getElementById("binding-list"),
    message = document.getElementById("binding-message");
  const save = () => {
    try {
      localStorage.setItem(STORE, JSON.stringify(bindings));
      message.textContent = "Saved automatically";
    } catch {
      message.textContent =
        "Storage unavailable · changes last until this page closes";
    }
    onChange?.();
  };
  function render() {
    list.replaceChildren();
    for (const [a, label] of Object.entries(ACTIONS)) {
      const row = document.createElement("div");
      row.className = "binding-row";
      const text = document.createElement("span");
      text.textContent = label;
      row.append(text);
      for (let i = 0; i < 2; i++) {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.action = a;
        b.dataset.slot = i;
        b.textContent =
          capture?.action === a && capture.index === i
            ? "PRESS INPUT"
            : keyLabel(bindings[a][i]);
        b.classList.toggle(
          "capturing",
          capture?.action === a && capture.index === i,
        );
        b.setAttribute(
          "aria-label",
          `${label}, ${i ? "alternate" : "primary"}: ${b.textContent}`,
        );
        b.addEventListener("click", () => {
          capture = { action: a, index: i };
          message.textContent =
            "Press a key or mouse button · Escape cancels · Delete clears";
          render();
        });
        row.append(b);
      }
      list.append(row);
    }
  }
  function open() {
    if (dialog.open) return;
    document.exitPointerLock();
    capture = null;
    render();
    dialog.showModal();
    onOpen?.();
  }
  function close() {
    capture = null;
    dialog.close();
    onClose?.();
  }
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    if (capture) {
      capture = null;
      render();
      message.textContent = "Binding cancelled";
    } else close();
  });
  document.getElementById("open-keybinds").addEventListener("click", open);
  document.getElementById("close-keybinds").addEventListener("click", close);
  document.getElementById("reset-keybinds").addEventListener("click", () => {
    bindings = sanitizeBindings(DEFAULTS);
    capture = null;
    save();
    render();
  });
  function captureInput(e, code) {
    if (!capture) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (code === "Escape") {
      capture = null;
      render();
      message.textContent = "Binding cancelled";
      return true;
    }
    if (code === "Delete" || code === "Backspace") code = "";
    if (!validCode(code)) {
      message.textContent = "Choose another key";
      return true;
    }
    bindings = assignBinding(bindings, capture.action, capture.index, code);
    capture = null;
    save();
    render();
    return true;
  }
  document.addEventListener(
    "keydown",
    (e) => {
      if (!dialog.open) return;
      if (captureInput(e, e.code)) return;
      if (bindings.settings.includes(e.code) && !e.repeat) {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    },
    true,
  );
  document.addEventListener(
    "mousedown",
    (e) => {
      if (dialog.open && capture) captureInput(e, "Mouse" + e.button);
    },
    true,
  );
  document.addEventListener(
    "wheel",
    (e) => {
      if (dialog.open && capture)
        captureInput(e, e.deltaY > 0 ? "WheelDown" : "WheelUp");
    },
    { capture: true, passive: false },
  );
  render();
  return {
    open,
    close,
    isOpen: () => dialog.open,
    has: (action, code) => bindings[action].includes(code),
    down: (action, pressed) =>
      bindings[action].some((code) => code && pressed.has(code)),
    label: (action) =>
      bindings[action].filter(Boolean).map(keyLabel).join(" / ") || "Unbound",
  };
}
