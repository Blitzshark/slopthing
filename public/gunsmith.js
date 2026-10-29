import { SLOTS, OPTIONS, sanitizeLoadouts } from "./attachments.js";
import { WEAPONS, weaponStats } from "./shared.js";
const STORE = "placeholder.attachments.v1";
export function createGunsmith({ onOpen, onChange, onWeapon, selected }) {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(STORE));
  } catch {}
  let loadouts = sanitizeLoadouts(saved),
    weapon = "pistol";
  const dialog = document.getElementById("gunsmith"),
    tabs = document.getElementById("gunsmith-weapons"),
    slots = document.getElementById("attachment-slots"),
    stats = document.getElementById("attachment-stats"),
    status = document.getElementById("attachment-status");
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(loadouts));
      status.textContent = "Saved · changes apply immediately";
    } catch {
      status.textContent = "Storage unavailable · using session settings";
    }
    onChange(loadouts);
  }
  function render() {
    tabs.replaceChildren();
    for (const [id, spec] of Object.entries(WEAPONS)) {
      const b = document.createElement("button");
      b.textContent = spec.name;
      b.dataset.weapon = id;
      b.classList.toggle("selected", id === weapon);
      b.onclick = () => {
        weapon = id;
        onWeapon(id);
        render();
      };
      tabs.append(b);
    }
    slots.replaceChildren();
    for (const [slot, label] of Object.entries(SLOTS)) {
      const row = document.createElement("label"),
        text = document.createElement("span"),
        select = document.createElement("select"),
        desc = document.createElement("small");
      text.textContent = label;
      select.dataset.slot = slot;
      for (const [id, item] of Object.entries(OPTIONS[slot])) {
        const o = document.createElement("option");
        o.value = id;
        o.textContent = item.name;
        select.append(o);
      }
      select.value = loadouts[weapon][slot];
      desc.textContent = OPTIONS[slot][select.value].description;
      select.onchange = () => {
        loadouts[weapon][slot] = select.value;
        save();
        render();
      };
      row.append(text, select, desc);
      slots.append(row);
    }
    const s = weaponStats(weapon, loadouts[weapon]),
      base = WEAPONS[weapon],
      count = Object.values(loadouts[weapon]).filter(
        (v) => v !== "none",
      ).length;
    document.getElementById("attachment-count").textContent =
      `${count} / 5 ATTACHMENTS`;
    stats.replaceChildren();
    for (const [label, value, ratio] of [
      ["CAPACITY", s.magazine, s.magazine / base.magazine],
      ["RELOAD", s.reload.toFixed(2) + " s", base.reload / s.reload],
      [
        "AIM TIME",
        Math.round(s.ads * 1000) + " ms",
        (base.ads || 0.16) / s.ads,
      ],
      [
        "CONTROL",
        Math.round((100 * (base.recoil || 1)) / s.recoil) + "%",
        1 / s.recoil,
      ],
      ["RANGE", Math.round(s.range) + " m", s.range / base.range],
      ["MOBILITY", Math.round(s.mobility * 100) + "%", s.mobility],
    ]) {
      const r = document.createElement("div"),
        name = document.createElement("span"),
        v = document.createElement("strong"),
        track = document.createElement("i"),
        fill = document.createElement("i");
      name.textContent = label;
      v.textContent = value;
      fill.style.width = Math.min(100, ratio * 60) + "%";
      fill.style.background =
        ratio > 1.01 ? "#8cae91" : ratio < 0.99 ? "#b38375" : "#acb7bd";
      track.append(fill);
      r.append(name, v, track);
      stats.append(r);
    }
  }
  function open() {
    if (dialog.open) return;
    weapon = selected();
    document.exitPointerLock();
    onOpen();
    render();
    dialog.showModal();
  }
  function close() {
    dialog.close();
  }
  document.getElementById("open-gunsmith").onclick = open;
  document.getElementById("close-gunsmith").onclick = close;
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  document.getElementById("reset-attachments").onclick = () => {
    loadouts[weapon] = sanitizeLoadouts(null)[weapon];
    save();
    render();
  };
  return {
    open,
    close,
    isOpen: () => dialog.open,
    get: () => loadouts,
    ack(value) {
      loadouts = sanitizeLoadouts(value);
      onChange(loadouts, true);
      if (dialog.open) render();
    },
  };
}
