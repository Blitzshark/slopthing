export const ACTIONS = [
  { id: "interact-button", key: "E", code: "KeyE", label: "Interact" },
  { id: "camera-button", key: "C", code: "KeyC", label: "Camera" },
  { id: "punch-button", key: "K", code: "KeyK", label: "Punch" },
  { id: "free-mouse", key: "Tab", code: "Tab", label: "Free mouse" },
  { panel: "settings", key: "F1", code: "F1", label: "Settings" },
  { panel: "friends", key: "P", code: "KeyP", label: "Friends" },
  { panel: "bosses", key: "O", code: "KeyO", label: "Boss arena" },
  { id: "warp-home", key: "H", code: "KeyH", label: "Warp home" },
  { panel: "shop", key: "I", code: "KeyI", label: "Shop" },
  { panel: "emotes", key: "N", code: "KeyN", label: "Emotes" },
  { panel: "sandbox", key: "B", code: "KeyB", label: "Sandbox" },
  { panel: "customize", key: "M", code: "KeyM", label: "Customize" },
  { panel: "games", key: "G", code: "KeyG", label: "Minigames" },
  { id: "account-button", key: "L", code: "KeyL", label: "Account" },
  { id: "voice", key: "V", code: "KeyV", label: "Voice" },
  { id: "chat-toggle", key: "T", code: "KeyT", label: "Chat" },
  { id: "jump-button", key: "Space", code: "Space", label: "Jump" },
  { id: "menu-button", key: "Esc", code: "Escape", label: "Menu" },
];
export function bindToolbar({ handleSpace, handleEscape }) {
  function annotate() {
    for (const action of ACTIONS) {
      const b = action.id
        ? document.getElementById(action.id)
        : document.querySelector(`#toolbar [data-panel="${action.panel}"]`);
      if (!b) continue;
      for (const old of b.querySelectorAll("kbd:not(.keybind-badge)"))
        old.remove();
      b.setAttribute("aria-keyshortcuts", action.key);
      b.title = `${action.label} (${action.key})`;
      if (!b.querySelector(".keybind-badge")) {
        const badge = document.createElement("kbd");
        badge.className = "keybind-badge";
        badge.textContent = action.key;
        b.append(badge);
      }
    }
  }
  annotate();
  const observer = new MutationObserver(annotate);
  observer.observe(document.querySelector("#toolbar"), {
    childList: true,
    subtree: true,
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (
        e.repeat ||
        e.target.matches("input,textarea,select") ||
        (document.querySelector("dialog[open]") && e.code !== "Escape")
      )
        return;
      const action = ACTIONS.find((a) => a.code === e.code);
      if (!action) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === "Escape") {
        handleEscape();
        return;
      }
      if (e.code === "Space") {
        handleSpace();
        return;
      }
      const b = action.id
        ? document.getElementById(action.id)
        : document.querySelector(`#toolbar [data-panel="${action.panel}"]`);
      b?.click();
    },
    true,
  );
}
