import { STALLS, SEATS, PLAY_SPOTS } from "./shared.js";
import { WEAPONS, ARMORS, PROPS, matchProp, loadout } from "./catalog.js";
export function setupExpansion({ send, pause, notify, getSelf }) {
  const $ = (s) => document.querySelector(s);
  let gear = loadout(),
    cars = [],
    npcs = [],
    vendor = null;
  try {
    gear = loadout(
      JSON.parse(localStorage.getItem("placeholder-loadout") || "{}"),
    );
  } catch {}
  function gearOptions() {
    for (const [id, items] of [
      ["weapon-select", WEAPONS],
      ["armor-select", ARMORS],
    ]) {
      const select = $("#" + id);
      for (const item of items) {
        const o = document.createElement("option");
        o.value = item.id;
        o.textContent = item.name + " · " + item.description;
        select.append(o);
      }
    }
    $("#weapon-select").value = gear.weapon;
    $("#armor-select").value = gear.armor;
  }
  gearOptions();
  const equip = () => {
    gear = loadout({
      weapon: $("#weapon-select").value,
      armor: $("#armor-select").value,
    });
    localStorage.setItem("placeholder-loadout", JSON.stringify(gear));
    send({ type: "loadout", loadout: gear });
    $("#loadout-summary").textContent =
      WEAPONS.find((w) => w.id === gear.weapon).description +
      " · " +
      ARMORS.find((a) => a.id === gear.armor).description;
  };
  $("#weapon-select").onchange = equip;
  $("#armor-select").onchange = equip;
  const list = $("#expanded-props");
  function props() {
    list.replaceChildren();
    const q = $("#prop-search").value.toLowerCase();
    for (const p of PROPS.filter((p) => p.name.toLowerCase().includes(q))) {
      const button = document.createElement("button");
      button.textContent = p.name;
      button.onclick = () =>
        send({ type: "sandbox", action: "spawn", prop: p.id });
      list.append(button);
    }
  }
  $("#prop-search").oninput = props;
  props();
  $("#spawn-request").onsubmit = (e) => {
    e.preventDefault();
    const text = $("#spawn-text").value,
      prop = matchProp(text);
    if (prop) {
      send({ type: "sandbox", action: "spawn", prop: prop.id });
      $("#spawn-status").textContent = "Spawning " + prop.name + ".";
    } else
      $("#spawn-status").textContent =
        "Not in the catalog yet. Search the items below.";
  };
  $("#allow-grab").onchange = () => {
    const allow = $("#allow-grab").checked;
    localStorage.setItem("placeholder-allow-grab", String(allow));
    send({ type: "grab-permission", allow });
  };
  $("#npc-buy").onclick = () =>
    vendor && send({ type: "vendor", id: vendor.id, steal: false });
  $("#npc-steal").onclick = () =>
    vendor && send({ type: "vendor", id: vendor.id, steal: true });
  $("#npc-punch").onclick = () => {
    send({ type: "punch" });
    $("#npc-dialog").close();
  };
  let effectsAudio = null;
  function sound(kind) {
    try {
      effectsAudio = effectsAudio || new AudioContext();
      effectsAudio.resume();
      const now = effectsAudio.currentTime;
      for (const [i, f] of (kind === "bell" ? [880, 1320] : [450]).entries()) {
        const o = effectsAudio.createOscillator(),
          g = effectsAudio.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(f, now + i * 0.08);
        if (kind === "spring")
          o.frequency.exponentialRampToValueAtTime(110, now + 0.4);
        g.gain.setValueAtTime(0.09, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
        o.connect(g);
        g.connect(effectsAudio.destination);
        o.start(now + i * 0.08);
        o.stop(now + 0.75);
        o.onended = () => {
          o.disconnect();
          g.disconnect();
        };
      }
    } catch {}
  }
  function message(m) {
    if (m.type === "interaction") {
      const c = m.interaction;
      if (["bell", "spring"].includes(c.kind)) sound(c.kind);
      if (c.kind === "npc" || c.kind === "vendor") {
        pause();
        vendor = c.kind === "vendor" ? c : null;
        $("#npc-title").textContent =
          c.kind === "vendor" ? c.owner : c.name.replace("Talk to ", "");
        $("#npc-text").textContent =
          c.kind === "vendor"
            ? `${c.goods}: ${c.price} coins. ${c.stock} in stock. “Business is honest work. Please keep it that way.”`
            : c.text;
        $("#npc-buy").hidden = !vendor;
        $("#npc-steal").hidden = !vendor;
        if (!$("#npc-dialog").open) $("#npc-dialog").showModal();
      } else if (c.text) notify(c.text);
    }
    if (m.type === "loadout") {
      gear = loadout(m.loadout);
      $("#weapon-select").value = gear.weapon;
      $("#armor-select").value = gear.armor;
    }
  }
  function context(self) {
    if (!self) return null;
    if (self.vehicle) return "E — exit vehicle";
    if (self.sitting) return "E — stand up";
    if (
      cars.some(
        (c) =>
          !c.driver &&
          Math.abs(c.speed) < 4 &&
          Math.hypot(c.position[0] - self.x, c.position[2] - self.z) < 3,
      )
    )
      return "E — enter vehicle";
    const entries = [
      ...npcs
        .filter((n) => !n.ragdoll)
        .map((n) => ({ x: n.x, z: n.z, text: "E — talk to " + n.name })),
      ...STALLS.map((s) => ({ x: s.x, z: s.z, text: "E — browse " + s.goods })),
      ...SEATS.map((s) => ({ x: s.x, z: s.z, text: "E — sit down" })),
      ...PLAY_SPOTS.map((s) => ({ x: s.x, z: s.z, text: "E — " + s.name })),
    ];
    const n = entries
      .filter((n) => Math.hypot(n.x - self.x, n.z - self.z) < 3)
      .sort(
        (a, b) =>
          Math.hypot(a.x - self.x, a.z - self.z) -
          Math.hypot(b.x - self.x, b.z - self.z),
      )[0];
    return n?.text;
  }
  return {
    message,
    ingest(state) {
      npcs = state.npcs || [];
      cars = state.physics?.cars || [];
    },
    context,
    welcome(m) {
      gear = loadout(m.settings?.loadout || gear);
      $("#weapon-select").value = gear.weapon;
      $("#armor-select").value = gear.armor;
      send({ type: "loadout", loadout: gear });
      const allow =
        m.settings?.allowGrab ??
        localStorage.getItem("placeholder-allow-grab") !== "false";
      $("#allow-grab").checked = allow;
      send({ type: "grab-permission", allow });
    },
  };
}
