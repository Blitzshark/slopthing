(function (root) {
  "use strict";
  const D =
      root.DungeonData ||
      (typeof require === "function" ? require("./dungeon-data.js") : {}),
    G =
      root.DungeonGear ||
      (typeof require === "function" ? require("./gear.js") : {}),
    P =
      root.DungeonProgression ||
      (typeof require === "function" ? require("./progression.js") : {}),
    esc = (v) =>
      String(v ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  const colors = ["#e6c386", "#99cabb", "#b9a3d9"];
  function itemBase(item) {
    return item
      ? (item.kind === "weapon"
          ? D.weapons
          : item.kind === "armor"
            ? D.armor
            : D.charms)?.[item.baseId]
      : null;
  }
  function spriteFor(item) {
    if (!item) return null;
    const set =
        item.kind === "weapon"
          ? D.weapons
          : item.kind === "armor"
            ? D.armor
            : D.charms,
      base = set?.[item.baseId];
    return base?.sprite || item.sprite;
  }
  function icon(item) {
    return item
      ? '<canvas width="40" height="40" data-item-sprite="' +
          esc(spriteFor(item)) +
          '" data-item-kind="' +
          item.kind +
          '"></canvas>'
      : "";
  }
  function statNumber(value, unit = "") {
    const n = Number(value) || 0,
      rounded = Math.round(n * 100) / 100;
    return rounded + unit;
  }
  function comparisonHTML(current, item, player) {
    const rows = G.compare?.(current, item, player, D) || [];
    if (!rows.length) return "";
    return (
      '<div class="gear-comparison"><small class="comparison-caption">' +
      (current && current.id !== item.id
        ? "Compared with " + esc(current.name)
        : current
          ? "Currently equipped"
          : "Compared with empty " + esc(item.kind) + " slot") +
      '</small><table aria-label="Equipment stat comparison"><thead><tr><th>Stat</th><th>Worn</th><th>Selected</th></tr></thead><tbody>' +
      rows.map((row) => {
        const delta = Number(row.delta) || 0,
          better = delta !== 0 && (row.higherIsBetter === false ? delta < 0 : delta > 0),
          tone = delta === 0 ? "" : better ? "gear-better" : "gear-worse";
        return '<tr><th scope="row">' + esc(row.label) + '</th><td>' +
          esc(statNumber(row.current, row.unit)) + '</td><td class="' + tone + '">' +
          esc(statNumber(row.candidate, row.unit)) +
          (delta ? '<small>' + (delta > 0 ? "+" : "") + esc(statNumber(delta, row.unit)) + '</small>' : "") +
          '</td></tr>';
      }).join("") +
      '</tbody></table></div>'
    );
  }
  function passivesHTML(item) {
    const passives = G.passives?.(item, D) || [];
    if (!passives.length) return "";
    return '<div class="item-passives"><h4>Gear passives</h4>' + passives.map((passive) =>
      '<div class="gear-passive"><b>' + esc(passive.name) + '</b><p>' +
      esc(passive.description) + '</p></div>'
    ).join("") + '</div>';
  }
  function abilityHTML(label, ability, key) {
    if (!ability?.name) return "";
    return '<div class="inventory-ability"><small>' + esc(label) +
      (key ? ' <kbd>' + esc(key) + '</kbd>' : "") + '</small><b>' +
      esc(ability.name) + '</b><p>' + esc(ability.description || "") + '</p>' +
      (ability.cooldown ? '<small>' + esc(ability.cooldown) + 's cooldown</small>' : "") + '</div>';
  }
  function inventoryHTML(game, index = 0, selected = 0) {
    const p = game.players[index],
      items = p.inventory,
      slot = Math.max(0, Math.min(35, Number(selected) || 0)),
      item = items[slot],
      base = itemBase(item),
      current = item ? items.find((i) => i.id === p.equipped[item.kind]) : null;
    const equipped = item && p.equipped[item.kind] === item.id,
      cls = D.classes[p.classId],
      race = P.races?.[p.raceId] || P.races?.human,
      weaponAbility = D.weaponAbilities?.[p.weaponId],
      classAbility = game.raceAbility?.(index) || D.raceAbilities?.[p.classId] || cls.raceAbility || cls.activeAbility,
      innate = cls.innate || { name: cls.passive, description: cls.passiveDescription },
      salvageable = items.filter((it) => p.equipped[it.kind] !== it.id && !["rare", "epic"].includes(it.rarity)),
      salvageGold = salvageable.reduce((total, it) => total + (Number(game.salvageValue?.(it)) || 0), 0);
    let details =
      "<h3>Empty slot</h3><p>Select an item to see its details.</p>";
    if (item) {
      details =
        '<small class="rarity-' +
        esc(item.rarity) +
        '">' +
        esc(D.rarities[item.rarity]?.name || item.rarity) +
        " " +
        esc(item.kind) +
        "</small><h3>" +
        esc(item.name) +
        "</h3>" +
        (item.kind === "weapon"
          ? '<div class="item-stats"><b>' +
            Math.round(base.damage * item.multiplier * p.stats.damage) +
            "</b> damage <span>" +
            base.cooldown +
            "s attack</span><span>" +
            base.range +
            " range</span></div>"
          : "<p>" + esc(item.description || base?.description || "") + "</p>") +
        comparisonHTML(current, item, p) +
        passivesHTML(item) +
        (item.kind === "weapon"
          ? "<p>" +
            esc(base.description) +
            "</p><h4>Weapon ability</h4><b>" +
            esc(D.weaponAbilities?.[item.baseId]?.name || "") +
            "</b><p>" +
            esc(D.weaponAbilities?.[item.baseId]?.description || "") +
            "</p>"
          : "") +
        '<div class="actions item-actions"><button class="primary" data-equip="' +
        esc(item.id) +
        '" ' +
        (equipped ? "disabled" : "") +
        ">" +
        (equipped ? "Equipped" : "Equip · Enter") +
        '</button><button data-drop-item="' +
        esc(item.id) +
        '" ' +
        (item.kind === "weapon" &&
        items.filter((i) => i.kind === "weapon").length <= 1
          ? 'disabled title="Keep one weapon"'
          : "") +
        '>Drop · X</button><button data-salvage-item="' +
        esc(item.id) +
        '" ' +
        (equipped ? 'disabled title="Equip another item before salvaging this gear"' : "") +
        '>Salvage · ' +
        (Number(game.salvageValue?.(item)) || 0) +
        ' gold</button></div>';
    }
    return (
      '<div class="inventory-layout"><section class="inventory-body"><div class="inventory-toolbar"><div class="inventory-toolbar-actions"><button class="primary" data-equip-best="' +
      index + '">Equip Best</button><button data-salvage-all="' + index +
      '" title="Salvage ' + salvageable.length + ' unequipped common or uncommon items for ' + salvageGold +
      ' gold" aria-describedby="salvage-help-' + index + '" ' + (salvageable.length ? "" : "disabled") +
      '>Salvage All</button></div><label class="auto-equip-toggle"><input type="checkbox" data-auto-equip="' +
      index + '" ' + (p.autoEquipOnPickup ? "checked" : "") +
      '>Auto-equip better loot</label></div><small class="inventory-help inventory-salvage-help" id="salvage-help-' + index +
      '">Salvage all keeps equipped, rare and epic gear.</small><div class="inventory-top"><div class="inventory-preview"><canvas width="64" height="88" data-inventory-hero="' +
      p.classId + '" data-inventory-race="' + (p.raceId || 'human') +
      '"></canvas><small>' +
      cls.name +
      " · Lv " +
      p.level +
      '</small></div><div class="equipment-grid">' +
      ["weapon", "armor", "charm"]
        .map((kind) => {
          const it = items.find((i) => i.id === p.equipped[kind]),
            idx = it ? items.indexOf(it) : -1;
          return (
            '<button class="inventory-slot equipment-slot ' +
            (it ? "rarity-" + it.rarity : "") +
            '" data-slot-index="' +
            Math.max(0, idx) +
            '" title="' +
            esc(it?.name || "Empty " + kind) +
            '">' +
            icon(it) +
            "<small>" +
            kind +
            "</small></button>"
          );
        })
        .join("") +
      '</div><div class="inventory-money"><b>' +
      p.coins +
      " gold</b><span>" +
      p.potions +
      " healing potions</span><span>" +
      Math.round(p.stats.defense * 100) +
      '% protection</span></div></div><div class="gear-grid" role="grid" aria-label="Backpack">' +
      Array.from({ length: 36 }, (_, i) => {
        const it = items[i];
        return (
          '<button class="inventory-slot ' +
          (i === slot ? "selected " : "") +
          (it ? "rarity-" + it.rarity : "empty") +
          '" role="gridcell" aria-label="' +
          esc(it?.name || "Empty slot " + (i + 1)) +
          '" aria-selected="' + (i === slot) +
          '" data-slot-index="' +
          i +
          '">' +
          icon(it) +
          (it && p.equipped[it.kind] === it.id
            ? '<span class="equipped-dot">◆</span>'
            : "") +
          "</button>"
        );
      }).join("") +
      '</div><small class="inventory-help">Arrow keys select · Enter equips · X drops · Esc closes</small><div class="inventory-abilities">' +
      abilityHTML("Racial trait", race) +
      abilityHTML(cls.name + " innate", innate) +
      abilityHTML(cls.name + " active", classAbility) +
      abilityHTML("Equipped weapon", weaponAbility) +
      '</div></section><aside class="item-detail">' +
      details +
      "</aside></div>"
    );
  }
  function drawFrame(canvas, view, id, kind) {
    const c = canvas.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, canvas.width, canvas.height);
    let key = id;
    if (!(view.frame?.(key) || view.sprites[key]))
      key =
        kind === "armor"
          ? "flask_big_blue"
          : kind === "charm"
            ? "flask_big_yellow"
            : "weapon_knife";
    const f = view.frame?.(key) || view.sprites[key];
    if (!f) return;
    const [sx, sy, w, h] = f,
      s = Math.min((canvas.width - 8) / w, (canvas.height - 8) / h);
    c.drawImage(
      view.image,
      sx,
      sy,
      w,
      h,
      Math.round((canvas.width - w * s) / 2),
      Math.round((canvas.height - h * s) / 2),
      Math.round(w * s),
      Math.round(h * s),
    );
  }
  function renderInventoryIcons(container, view) {
    container
      .querySelectorAll("[data-item-sprite]")
      .forEach((c) =>
        drawFrame(c, view, c.dataset.itemSprite, c.dataset.itemKind),
      );
    container
      .querySelectorAll("[data-inventory-hero]")
      .forEach((c) =>
        view.portrait(
          c,
          { knight: "knight_m", arcanist: "wizzard_m", rogue: "elf_m", necromancer: "necromancer" }[
            c.dataset.inventoryHero
          ],
          { classId: c.dataset.inventoryHero, raceId: c.dataset.inventoryRace || "human" },
        ),
      );
  }
  function buildMap(game) {
    const known = game.mode === "arena" ? [game.room] : game.rooms.filter(
      (r) => r.discovered || r.visited || r.id === game.room.id,
    );
    const rooms = known.map((r) => ({
      id: r.id,
      name: r.visited ? r.name : "Unexplored",
      mapX: r.mapX,
      mapY: r.mapY,
      w: r.visited ? r.w : 34,
      h: r.visited ? r.h : 24,
      visited: !!r.visited,
      cleared: !!r.cleared,
      current: r.id === game.room.id,
      tiles: r.visited ? r.tiles.map((row) => row.slice()) : null,
      type: r.visited ? r.type : "unknown",
      fixtures: r.visited
        ? r.fixtures
            .filter((f) =>
              [
                "stairs",
                "merchant",
                "chest",
                "campfire",
                "rune",
                "mirror",
                "plate",
                "arenaWard",
              ].includes(f.kind),
            )
            .map((f) => ({ kind: f.kind, x: f.x, y: f.y, opened: !!f.opened }))
        : [],
    }));
    const ids = new Set(rooms.map((r) => r.id)),
      links = [];
    for (const r of known)
      for (const e of r.exits)
        if (
          ids.has(e.to) &&
          !links.some((l) => l.from === e.to && l.to === r.id)
        )
          links.push({
            from: r.id,
            to: e.to,
            dir: e.dir,
            locked: !!e.locked || !!e.combatLocked,
          });
    return {
      rooms,
      links,
      markers: game.players.map((p, i) => ({
        roomId: game.room.id,
        x: p.x,
        y: p.y,
        index: i,
        down: p.hp <= 0,
        controller: p.controller || "human",
      })),
    };
  }
  function mapHTML(game) {
    return (
      '<div class="map-key"><span>◆ Party</span><span>□ Cleared</span><span>? Unexplored</span><span>Gold lines: open routes</span></div><div class="discovery-map"><canvas id="discovery-map" aria-label="Discovered dungeon rooms, floor geometry and party positions"></canvas></div><p class="map-caption">' +
      (game.mode === "arena"
        ? "Current boss chamber."
        : "Only discovered rooms are charted. Enter a room to reveal its floor plan.") +
      " Press M or Esc to return.</p>"
    );
  }
  function drawMap(canvas, game, view) {
    const model = buildMap(game),
      rooms = model.rooms;
    if (!rooms.length) return;
    const c = canvas.getContext("2d"),
      minX = Math.min(...rooms.map((r) => r.mapX)),
      minY = Math.min(...rooms.map((r) => r.mapY)),
      maxX = Math.max(...rooms.map((r) => r.mapX)),
      maxY = Math.max(...rooms.map((r) => r.mapY));
    const pitchX = 46,
      pitchY = 35,
      unit = 4,
      pad = 7;
    canvas.width = ((maxX - minX + 1) * pitchX + pad * 2) * unit;
    canvas.height = ((maxY - minY + 1) * pitchY + pad * 2) * unit;
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#0c151d";
    c.fillRect(0, 0, canvas.width, canvas.height);
    const at = (r) => ({
        x: ((r.mapX - minX) * pitchX + pad + (pitchX - r.w) / 2) * unit,
        y: ((r.mapY - minY) * pitchY + pad + (pitchY - r.h) / 2) * unit,
      }),
      byId = Object.fromEntries(rooms.map((r) => [r.id, r]));
    for (const link of model.links) {
      const a = byId[link.from],
        b = byId[link.to],
        aa = at(a),
        bb = at(b);
      const ax = aa.x + (a.w * unit) / 2,
        ay = aa.y + (a.h * unit) / 2,
        bx = bb.x + (b.w * unit) / 2,
        by = bb.y + (b.h * unit) / 2;
      c.strokeStyle = link.locked ? "#6d4b44" : "#a78c5f";
      c.lineWidth = unit;
      c.setLineDash(a.visited && b.visited ? [] : [4, 4]);
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.stroke();
    }
    c.setLineDash([]);
    for (const r of rooms) {
      const pos = at(r),
        x = pos.x,
        y = pos.y;
      c.fillStyle = "#101e28";
      c.fillRect(x, y, r.w * unit, r.h * unit);
      if (!r.visited) {
        c.strokeStyle = "#405460";
        c.lineWidth = 1;
        c.strokeRect(x + 0.5, y + 0.5, r.w * unit - 1, r.h * unit - 1);
        c.fillStyle = "#79929e";
        c.font = "bold 18px monospace";
        c.textAlign = "center";
        c.fillText("?", x + (r.w * unit) / 2, y + (r.h * unit) / 2 + 6);
        continue;
      }
      for (let ty = 0; ty < r.h; ty++)
        for (let tx = 0; tx < r.w; tx++) {
          c.fillStyle =
            r.tiles[ty][tx] === 1
              ? "#819089"
              : r.cleared
                ? "#263f3b"
                : "#2c313b";
          c.fillRect(x + tx * unit, y + ty * unit, unit, unit);
        }
      c.strokeStyle = r.current ? "#e4c084" : "#536e68";
      c.lineWidth = r.current ? 2 : 1;
      c.strokeRect(x, y, r.w * unit, r.h * unit);
      for (const f of r.fixtures) {
        if (f.kind === "chest" && f.opened) continue;
        const xx = x + f.x * unit,
          yy = y + f.y * unit;
        c.fillStyle =
          f.kind === "stairs"
            ? "#b2ced8"
            : f.kind === "merchant"
              ? "#e0bd75"
              : f.kind === "chest"
                ? "#c39865"
                : f.kind === "arenaWard"
                  ? "#85bcaf"
                  : "#8c9890";
        c.fillRect(xx - 2, yy - 2, 5, 5);
      }
      if (["boss", "miniboss", "puzzle"].includes(r.type)) {
        c.fillStyle = r.cleared ? "#91b6a2" : "#c5988c";
        c.font = "7px monospace";
        c.textAlign = "right";
        c.fillText(
          r.type === "boss" ? "B" : r.type === "miniboss" ? "!" : "R",
          x + r.w * unit - 6,
          y + 11,
        );
      }
      c.fillStyle = "#b7c2b8";
      c.font = "9px monospace";
      c.textAlign = "center";
      c.fillText(r.name, x + (r.w * unit) / 2, y - 4);
    }
    for (const m of model.markers) {
      const r = byId[m.roomId];
      if (!r) continue;
      const pos = at(r),
        x = pos.x + m.x * unit,
        y = pos.y + m.y * unit;
      c.fillStyle = colors[m.index];
      c.beginPath();
      c.moveTo(x, y - 4);
      c.lineTo(x + 4, y);
      c.lineTo(x, y + 4);
      c.lineTo(x - 4, y);
      c.closePath();
      c.fill();
      c.strokeStyle = "#07131a";
      c.lineWidth = 1;
      c.stroke();
      if (m.down) {
        c.strokeStyle = "#dc8274";
        c.beginPath();
        c.moveTo(x - 3, y - 3);
        c.lineTo(x + 3, y + 3);
        c.moveTo(x - 3, y + 3);
        c.lineTo(x + 3, y - 3);
        c.stroke();
      }
    }
    return model;
  }
  const api = {
    inventoryHTML,
    renderInventoryIcons,
    buildMap,
    mapHTML,
    drawMap,
  };
  root.DungeonPanels = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
