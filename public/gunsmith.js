import { SKINS, skinById } from "./cosmetics.js";
import { skinCard } from "./skin-card.js";
import * as T from "three";
import { RoomEnvironment } from "/vendor/environment.js";
import { createWeaponPreview } from "./viewmodel.js";
import { SLOTS, OPTIONS, sanitizeLoadouts } from "./attachments.js";
import { WEAPONS, weaponStats } from "./shared.js";
import { WEAPON_IDS, weaponCategory } from "./catalog.js";
const STORE = "placeholder.attachments.v1";
export function createGunsmith({
  onOpen,
  onChange,
  onWeapon,
  selected,
  canOpen = () => true,
  getProfile = () => null,
  onEquipSkin,
  onOpenCrates,
}) {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(STORE));
  } catch {}
  let loadouts = sanitizeLoadouts(saved),
    weapon = "pistol",
    activeSlot = null,
    filter = "All",
    preview = null,
    previewRenderer = null,
    scene,
    camera,
    orbit,
    zoom = 1,
    drag = null,
    skinsOpen = false,
    selectedSkin = null,
    skinBusy = false;
  const dialog = document.getElementById("gunsmith"),
    tabs = document.getElementById("gunsmith-weapons"),
    slots = document.getElementById("attachment-slots"),
    stats = document.getElementById("attachment-stats"),
    status = document.getElementById("attachment-status"),
    canvas = document.getElementById("weapon-preview"),
    choices = document.getElementById("attachment-options");
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(loadouts));
      status.textContent = "Build saved";
    } catch {
      status.textContent = "Session build · device storage unavailable";
    }
    onChange(loadouts);
  }
  function updatePreview() {
    if (!previewRenderer) {
      previewRenderer = new T.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
      });
      previewRenderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      previewRenderer.toneMapping = T.ACESFilmicToneMapping;
      previewRenderer.toneMappingExposure = 1.15;
      scene = new T.Scene();
      scene.background = null;
      camera = new T.PerspectiveCamera(36, 1, 0.01, 50);
      scene.add(new T.HemisphereLight(0xffffff, 0x4a5558, 2));
      const key = new T.DirectionalLight(0xffffff, 3);
      key.position.set(-2, 4, 3);
      scene.add(key);
      const pmrem = new T.PMREMGenerator(previewRenderer),
        room = new RoomEnvironment();
      scene.environment = pmrem.fromScene(room, 0.04).texture;
      room.dispose();
      pmrem.dispose();
      orbit = new T.Group();
      scene.add(orbit);
      const grid = new T.GridHelper(8, 40, 0x849293, 0x96a1a2);
      grid.position.y = -0.6;
      // The weapon floats in the workbench, matching the supplied layout.
      canvas.addEventListener("pointerdown", (e) => {
        drag = { x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener("pointermove", (e) => {
        if (!drag) return;
        orbit.rotation.y += (e.clientX - drag.x) * 0.008;
        orbit.rotation.x = T.MathUtils.clamp(
          orbit.rotation.x + (e.clientY - drag.y) * 0.005,
          -0.5,
          0.5,
        );
        drag = { x: e.clientX, y: e.clientY };
      });
      canvas.addEventListener("pointerup", () => (drag = null));
      canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          zoom = T.MathUtils.clamp(zoom + e.deltaY * 0.0007, 0.7, 1.6);
        },
        { passive: false },
      );
    }
    if (preview) {
      orbit.remove(preview.group);
      preview.dispose();
    }
    const skin = skinsOpen && selectedSkin ? skinById(selectedSkin) : null;
    preview = createWeaponPreview(
      weapon,
      loadouts[weapon],
      skin
        ? {
            finish: skin.model ? "steel" : skin.id,
            finishes: { [weapon]: skin.model ? "steel" : skin.id },
            models: skin.model ? { rpg: skin.id } : {},
          }
        : undefined,
    );
    orbit.add(preview.group);
    preview.group.updateMatrixWorld(true);
    const bounds = new T.Box3();
    preview.group.traverse((m) => {
      if (!m.isMesh) return;
      let p = m,
        visible = true;
      while (p && p !== preview.group) {
        if (!p.visible) visible = false;
        p = p.parent;
      }
      if (!visible) return;
      if (m.isSkinnedMesh) m.computeBoundingBox();
      else m.geometry.computeBoundingBox();
      const b = (m.isSkinnedMesh ? m.boundingBox : m.geometry.boundingBox)
        .clone()
        .applyMatrix4(m.matrixWorld);
      bounds.union(b);
    });
    const size = bounds.getSize(new T.Vector3()),
      center = bounds.getCenter(new T.Vector3());
    preview.group.position.sub(center);
    const scale = 1.65 / Math.max(size.x, size.y, size.z, 0.1);
    preview.group.scale.setScalar(scale);
    preview.group.position.multiplyScalar(scale);
    orbit.rotation.set(0.08, -1.25, 0);
    zoom = 1;
  }
  function render() {
    document.getElementById("gunsmith-title").textContent =
      WEAPONS[weapon].name + " · GUNSMITH";
    document.getElementById("gunsmith-weapon-name").textContent =
      WEAPONS[weapon].name;
    document.getElementById("gunsmith-category").textContent =
      weaponCategory(weapon).toUpperCase();
    tabs.replaceChildren();
    for (const id of WEAPON_IDS) {
      if (id === "grenade") continue;
      if (filter !== "All" && weaponCategory(id) !== filter) continue;
      const b = document.createElement("button");
      b.textContent = WEAPONS[id].name;
      b.dataset.weapon = id;
      b.classList.toggle("selected", id === weapon);
      b.onclick = () => {
        weapon = id;
        selectedSkin = null;
        activeSlot = null;
        render();
        updatePreview();
      };
      tabs.append(b);
    }
    renderSkins();
    const count = Object.values(loadouts[weapon]).filter(
      (v) => v !== "none",
    ).length;
    document.getElementById("attachment-count").textContent =
      `${count} / 5 ATTACHMENTS`;
    slots.replaceChildren();
    for (const [slot, label] of Object.entries(SLOTS)) {
      const value = loadouts[weapon][slot],
        b = document.createElement("button");
      b.dataset.slot = slot;
      b.className =
        "slot-card" +
        (value !== "none" ? " fitted" : "") +
        (activeSlot === slot ? " active" : "");
      const title = document.createElement("span"),
        name = document.createElement("strong");
      title.textContent = label.toUpperCase();
      name.textContent = value === "none" ? "+" : OPTIONS[slot][value].name;
      b.append(title, name);
      b.onclick = () => {
        activeSlot = activeSlot === slot ? null : slot;
        render();
      };
      slots.append(b);
    }
    choices.replaceChildren();
    choices.hidden = !activeSlot;
    if (activeSlot) {
      const heading = document.createElement("h2");
      heading.textContent = SLOTS[activeSlot].toUpperCase();
      choices.append(heading);
      for (const [value, item] of Object.entries(OPTIONS[activeSlot])) {
        const b = document.createElement("button"),
          name = document.createElement("strong"),
          desc = document.createElement("small");
        b.dataset.option = value;
        b.classList.toggle("selected", loadouts[weapon][activeSlot] === value);
        name.textContent =
          weapon === "rpg" && activeSlot === "optic" && value === "none"
            ? "Factory 2.5× ballistic sight"
            : item.name;
        desc.textContent = item.description;
        b.append(name, desc);
        b.onclick = () => {
          if (
            value !== "none" &&
            loadouts[weapon][activeSlot] === "none" &&
            count >= 5
          ) {
            status.textContent =
              "Five attachments equipped · remove one before adding another";
            return;
          }
          loadouts[weapon][activeSlot] = value;
          save();
          render();
          updatePreview();
        };
        choices.append(b);
      }
    }
    const s = weaponStats(weapon, loadouts[weapon]),
      base = WEAPONS[weapon];
    stats.replaceChildren();
    for (const [label, value, baseValue, better] of [
      ["DAMAGE", s.damage, base.damage, 1],
      [
        "FIRE RATE",
        Math.round(60 / s.interval),
        Math.round(60 / base.interval),
        1,
      ],
      [
        "ACCURACY",
        Math.round(100 / (1 + s.spread * 12)),
        Math.round(100 / (1 + (base.spread || 0) * 12)),
        1,
      ],
      ["RANGE", Math.round(s.range), base.range, 1],
      ["MOBILITY", Math.round(s.mobility * 100), 100, 1],
      ["CONTROL", Math.round((100 * (base.recoil || 1)) / s.recoil), 100, 1],
    ]) {
      const row = document.createElement("div"),
        title = document.createElement("span"),
        amount = document.createElement("strong"),
        track = document.createElement("i"),
        fill = document.createElement("i");
      title.textContent = label;
      amount.textContent = value;
      fill.style.width =
        Math.min(
          100,
          (value /
            {
              DAMAGE: 100,
              "FIRE RATE": 1000,
              ACCURACY: 100,
              RANGE: 250,
              MOBILITY: 120,
              CONTROL: 150,
            }[label]) *
            100,
        ) + "%";
      fill.style.background =
        value === baseValue
          ? "#ced6d7"
          : (value - baseValue) * better > 0
            ? "#80c8a4"
            : "#d49789";
      track.append(fill);
      row.append(title, amount, track);
      stats.append(row);
    }
    document.getElementById("attachment-detail").textContent =
      `${s.magazine} ROUNDS · ${s.reload.toFixed(2)}s RELOAD · ${Math.round(s.ads * 1000)}ms ADS`;
  }
  function renderSkins() {
    const panel = document.getElementById("gunsmith-skins-panel"),
      list = document.getElementById("gunsmith-skin-list"),
      profile = getProfile();
    panel.hidden = !skinsOpen;
    dialog.classList.toggle("skins-open", skinsOpen);
    document
      .getElementById("browse-skins")
      .classList.toggle("selected", skinsOpen);
    if (!skinsOpen) return;
    const equipped =
      weapon === "rpg" && profile?.models.rpg
        ? profile.models.rpg
        : profile?.weaponFinishes?.[weapon] || "steel";
    selectedSkin ??= equipped;
    document.getElementById("gunsmith-skin-heading").textContent =
      WEAPONS[weapon].name + " · SKINS";
    list.replaceChildren();
    for (const skin of SKINS.filter((s) => !s.weapon || s.weapon === weapon)) {
      const card = skinCard(weapon, skin),
        owned =
          skin.id === "steel" ||
          profile?.weaponInventory?.[weapon]?.includes(skin.id),
        button = document.createElement("button");
      card.classList.toggle("selected", skin.id === selectedSkin);
      button.textContent =
        skin.id === equipped
          ? "EQUIPPED"
          : owned
            ? "PREVIEW"
            : "LOCKED · PREVIEW";
      button.onclick = () => {
        selectedSkin = skin.id;
        renderSkins();
        updatePreview();
      };
      card.append(button);
      list.append(card);
    }
    const owned =
        selectedSkin === "steel" ||
        profile?.weaponInventory?.[weapon]?.includes(selectedSkin),
      button = document.getElementById("equip-skin");
    button.disabled =
      skinBusy || !owned || !profile || selectedSkin === equipped;
    button.textContent = skinBusy
      ? "SAVING…"
      : selectedSkin === equipped
        ? "EQUIPPED"
        : !profile
          ? "SIGN IN TO SAVE"
          : owned
            ? "EQUIP SKIN"
            : "UNLOCK IN CRATES";
  }
  document.getElementById("browse-skins").onclick = () => {
    skinsOpen = !skinsOpen;
    selectedSkin = null;
    renderSkins();
    updatePreview();
  };
  document.getElementById("close-skin-panel").onclick = () => {
    skinsOpen = false;
    selectedSkin = null;
    renderSkins();
    updatePreview();
  };
  document.getElementById("gunsmith-open-crates").onclick = () => {
    close();
    onOpenCrates(weapon);
  };
  document.getElementById("equip-skin").onclick = async () => {
    if (skinBusy) return;
    skinBusy = true;
    renderSkins();
    try {
      await onEquipSkin(weapon, selectedSkin);
      status.textContent = "Skin equipped on " + WEAPONS[weapon].name;
    } catch (e) {
      status.textContent = e.message;
    } finally {
      skinBusy = false;
      renderSkins();
      updatePreview();
    }
  };
  function frame() {
    if (!dialog.open) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      previewRenderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / rect.height;
      camera.position.set(0, 0.05, 3.05 * zoom);
      camera.lookAt(0, -0.16, 0);
      camera.updateProjectionMatrix();
      previewRenderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  function open() {
    if (dialog.open || !canOpen()) return;
    weapon = selected() === "grenade" ? "pistol" : selected();
    activeSlot = null;
    document.exitPointerLock();
    onOpen();
    dialog.showModal();
    render();
    updatePreview();
    requestAnimationFrame(frame);
  }
  document.getElementById("toggle-armory").onclick = () =>
    dialog.classList.toggle("show-armory");
  function close() {
    dialog.close();
  }
  document.getElementById("open-gunsmith").onclick = open;
  document.getElementById("close-gunsmith").onclick = close;
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  document.getElementById("equip-build").onclick = () => {
    onWeapon(weapon);
    save();
    close();
  };
  document.getElementById("reset-attachments").onclick = () => {
    loadouts[weapon] = sanitizeLoadouts(null)[weapon];
    save();
    render();
    updatePreview();
  };
  document.getElementById("weapon-filter").onchange = (e) => {
    filter = e.target.value;
    render();
  };
  return {
    open,
    openSkins(id, skin) {
      if (!canOpen()) return;
      open();
      if (WEAPONS[id] && id !== "grenade") weapon = id;
      skinsOpen = true;
      selectedSkin = skin || null;
      render();
      updatePreview();
    },
    refreshSkins() {
      if (dialog.open) {
        renderSkins();
        if (skinsOpen) updatePreview();
      }
    },
    close,
    isOpen: () => dialog.open,
    get: () => loadouts,
    selectedWeapon: () => weapon,
    ack(value) {
      loadouts = sanitizeLoadouts(value);
      onChange(loadouts, true);
      if (dialog.open) {
        render();
        updatePreview();
      }
    },
  };
}
