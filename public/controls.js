(function (root) {
  "use strict";
  const schemes = {
    keypad: {
      name: "Number pad · one hand",
      movement: "8 / 4 / 5 / 6",
      actions: {
        attack: "Numpad0",
        skill: "Numpad1",
        race: "NumpadDecimal",
        dodge: "Numpad3",
        interact: "Numpad7",
        potion: "Numpad9",
        inventory: "NumpadAdd",
      },
    },
    arrowcluster: {
      name: "Arrow cluster · no number pad",
      movement: "Arrow keys",
      actions: {
        attack: "Period",
        skill: "Slash",
        race: "Semicolon",
        dodge: "ShiftRight",
        interact: "Enter",
        potion: "Quote",
        inventory: "BracketRight",
      },
    },
  };
  const arrows = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"],
    pad = ["Numpad8", "Numpad4", "Numpad5", "Numpad6", "Numpad2"];
  function movement(pressed, index = 0, coop = false) {
    const has = (...codes) => codes.some((c) => pressed.has(c));
    if (index === 1)
      return {
        x:
          Number(has("ArrowRight", "Numpad6")) -
          Number(has("ArrowLeft", "Numpad4")),
        y:
          Number(has("ArrowDown", "Numpad5", "Numpad2")) -
          Number(has("ArrowUp", "Numpad8")),
      };
    return {
      x:
        Number(has("KeyD") || (!coop && has("ArrowRight"))) -
        Number(has("KeyA") || (!coop && has("ArrowLeft"))),
      y:
        Number(has("KeyS") || (!coop && has("ArrowDown"))) -
        Number(has("KeyW") || (!coop && has("ArrowUp"))),
    };
  }
  function p2Action(code, scheme = "arrowcluster") {
    const keys = (schemes[scheme] || schemes.arrowcluster).actions;
    return Object.keys(keys).find((action) => keys[action] === code) || null;
  }
  function reserved(scheme = "arrowcluster") {
    return [
      ...arrows,
      ...pad,
      ...Object.values((schemes[scheme] || schemes.arrowcluster).actions),
    ];
  }
  function label(code) {
    return (
      {
        Space: "Space",
        ArrowUp: "↑",
        ArrowDown: "↓",
        ArrowLeft: "←",
        ArrowRight: "→",
        ShiftRight: "RShift",
        Period: ".",
        Slash: "/",
        Quote: "'",
        BracketRight: "]",
        NumpadAdd: "Num+",
        NumpadSubtract: "Num−",
        NumpadDecimal: "Num.",
        Semicolon: ";",
        Enter: "Enter",
      }[code] ||
      String(code)
        .replace(/^Numpad/, "Num")
        .replace(/^Key|^Digit/, "")
    );
  }
  const api = { schemes, movement, p2Action, reserved, label };
  root.DungeonControls = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
