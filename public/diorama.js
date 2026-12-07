(function (root) {
  "use strict";
  function create(canvas) {
    const T = root.THREE;
    if (!T) return null;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return null;
    }
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    const scene = new T.Scene();
    scene.fog = new T.FogExp2("#18323d", 0.012);
    const hemi = new T.HemisphereLight("#e3f1e5", "#314950", 1.2);
    scene.add(hemi);
    const sun = new T.DirectionalLight("#ffefd0", 1.7);
    sun.position.set(-12, 25, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -25,
      right: 25,
      top: 25,
      bottom: -25,
      near: 1,
      far: 80,
    });
    sun.shadow.bias = -0.001;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);
    const scenery = new T.Group(),
      actors = new T.Group();
    scene.add(scenery, actors);
    const cameraStates = [0, 1, 2].map(() => ({
      camera: new T.PerspectiveCamera(40, 1, 0.1, 180),
      x: null,
      z: null,
      yaw: Math.PI * 0.12,
      zoom: 1,
      viewport: null,
    }));
    const ranges = [0, 1].map((id) => {
      const mesh = new T.Mesh(
        new T.RingGeometry(0.985, 1, 80),
        new T.MeshBasicMaterial({
          color: id ? "#8ed9e5" : "#f5d38e",
          transparent: true,
          opacity: 0.65,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      scene.add(mesh);
      return mesh;
    });
    const entries = new Map(),
      pickRay = new T.Raycaster(),
      groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0),
      hit = new T.Vector3();
    const terrain = [];
    let sizeW = 0,
      sizeH = 0;
    let mapRef = null,
      floorCanvas = null,
      fxCanvas = null,
      fxTexture = null,
      fxArt = null,
      fxContext = null,
      lastFx = -1;
    const C = 48,
      planeGeo = new T.PlaneGeometry(1.7, 1.7),
      white = new T.Color("#ffffff"),
      baseMat = new T.MeshStandardMaterial({
        color: "#607b75",
        roughness: 0.85,
        metalness: 0.12,
      });
    function texture(c) {
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return t;
    }
    function disposeTree(group) {
      while (group.children.length) {
        const o = group.children[0];
        group.remove(o);
        o.traverse((n) => {
          if (n.geometry) n.geometry.dispose();
          if (n.material) {
            for (const m of Array.isArray(n.material)
              ? n.material
              : [n.material]) {
              m.map?.dispose();
              m.dispose();
            }
          }
        });
      }
    }
    function rebuild(g) {
      disposeTree(scenery);
      terrain.length = 0;
      mapRef = g.arena;
      const m = g.arena,
        max = 2048,
        scale = Math.min(1, max / Math.max(m.w, m.h));
      floorCanvas = document.createElement("canvas");
      floorCanvas.width = Math.round(m.w * scale);
      floorCanvas.height = Math.round(m.h * scale);
      const c = floorCanvas.getContext("2d");
      c.scale(scale, scale);
      const artist = root.GridArt.create(c);
      artist.floor(m);
      const floor = new T.Mesh(
        new T.BoxGeometry(m.cols, 0.25, m.rows),
        new T.MeshStandardMaterial({ color: "#344c4b", roughness: 1 }),
      );
      floor.position.set(m.cols / 2, -0.17, m.rows / 2);
      floor.receiveShadow = true;
      scenery.add(floor);
      const ground = new T.Mesh(
        new T.PlaneGeometry(m.cols, m.rows),
        new T.MeshStandardMaterial({ map: texture(floorCanvas), roughness: 1 }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(m.cols / 2, -0.035, m.rows / 2);
      ground.receiveShadow = true;
      scenery.add(ground);
      terrain.push(ground);
      const cliffColor =
        m.theme === "fungal"
          ? "#646e80"
          : m.theme === "snow"
            ? "#b4cbc4"
            : "#899780";
      for (const key of root.GridDefense.highGroundPlan(m)) {
        const [x, z] = key.split(",").map(Number);
        const mesh = new T.Mesh(
          new T.BoxGeometry(0.99, 0.5, 0.99),
          new T.MeshStandardMaterial({ color: cliffColor, roughness: 0.98 }),
        );
        mesh.position.set(x + 0.5, 0.21, z + 0.5);
        mesh.castShadow = mesh.receiveShadow = true;
        scenery.add(mesh);
        terrain.push(mesh);
      }
      // The same scenery artwork stands in the lit world as dimensional cutouts.
      const decorations = document.createElement("canvas");
      decorations.width = Math.round(m.w * scale);
      decorations.height = Math.round(m.h * scale);
      const dc = decorations.getContext("2d");
      dc.scale(scale, scale);
      const da = root.GridArt.create(dc);
      da.decor(g, () => true);
      const propPlane = new T.Mesh(
        new T.PlaneGeometry(m.cols, m.rows),
        new T.MeshStandardMaterial({
          map: texture(decorations),
          transparent: true,
          alphaTest: 0.04,
          roughness: 1,
          depthWrite: false,
        }),
      );
      propPlane.rotation.x = -Math.PI / 2;
      propPlane.position.set(m.cols / 2, 0.008, m.rows / 2);
      scenery.add(propPlane);
      const fs = Math.min(1, 1024 / Math.max(m.w, m.h));
      fxCanvas = document.createElement("canvas");
      fxCanvas.width = Math.round(m.w * fs);
      fxCanvas.height = Math.round(m.h * fs);
      fxContext = fxCanvas.getContext("2d");
      fxArt = root.GridArt.create(fxContext);
      fxTexture = texture(fxCanvas);
      const effects = new T.Mesh(
        new T.PlaneGeometry(m.cols, m.rows),
        new T.MeshBasicMaterial({
          map: fxTexture,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      effects.rotation.x = -Math.PI / 2;
      effects.position.set(m.cols / 2, 0.025, m.rows / 2);
      effects.renderOrder = 3;
      scenery.add(effects);
      lastFx = -1;
      const end = m.paths[0].cells.at(-1),
        base = new T.Mesh(
          new T.BoxGeometry(0.75, 0.85, 1.3),
          new T.MeshStandardMaterial({
            color: "#789d92",
            metalness: 0.2,
            roughness: 0.6,
          }),
        );
      base.position.set(end.c + 0.5, 0.38, end.r + 0.5);
      base.castShadow = true;
      scenery.add(base);
    }
    function actor(id, type) {
      let entry = entries.get(id);
      if (entry) return entry;
      const c = document.createElement("canvas");
      c.width = c.height = 160;
      const cx = c.getContext("2d"),
        tex = texture(c),
        group = new T.Group(),
        material = new T.MeshStandardMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.15,
          side: T.DoubleSide,
          roughness: 0.85,
          emissive: "#9aada2",
          emissiveIntensity: 0.15,
        });
      const front = new T.Mesh(planeGeo, material);
      front.position.y = 0.73;
      front.castShadow = true;
      front.customDepthMaterial = new T.MeshDepthMaterial({
        map: tex,
        alphaTest: 0.15,
        depthPacking: T.RGBADepthPacking,
      });
      group.add(front);
      const back = new T.Mesh(
        planeGeo,
        new T.MeshStandardMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.15,
          side: T.DoubleSide,
          color: "#6c817d",
          roughness: 1,
        }),
      );
      back.position.set(0, 0.73, -0.08);
      group.add(back);
      if (type === "tower") {
        const plinth = new T.Mesh(
          new T.CylinderGeometry(0.4, 0.47, 0.14, 24),
          baseMat,
        );
        plinth.position.y = 0.04;
        plinth.receiveShadow = true;
        group.add(plinth);
      }
      actors.add(group);
      entry = { id, type, group, c, cx, tex, last: -1, object: null };
      entries.set(id, entry);
      return entry;
    }
    function updateActors(g, now, low) {
      const live = new Set(),
        interval = low ? 140 : 65;
      for (const id of [0, 1]) {
        const p = g.players[id],
          ring = ranges[id];
        ring.visible = !!p;
        if (p) {
          const t = g.towerAt(p.c, p.r),
            s = g.stats(t || { kind: p.loadout[p.slot], level: 1, owner: id });
          ring.position.set(
            p.c + 0.5,
            root.GridDefense.highGround(g.arena, p.c, p.r) ? 0.52 : 0.04,
            p.r + 0.5,
          );
          ring.scale.setScalar(s.range / C);
        }
      }
      for (const t of g.towers) {
        const id = "t:" + t.id;
        live.add(id);
        const e = actor(id, "tower");
        e.object = t;
        e.group.position.set(
          t.x / C,
          root.GridDefense.highGround(g.arena, t.c, t.r) ? 0.48 : 0,
          t.y / C,
        );
        if (now - e.last >= interval) {
          e.cx.clearRect(0, 0, 160, 160);
          if (t.mimic) e.cx.filter = "grayscale(1) brightness(1.6)";
          root.GridArt.icon(
            e.cx,
            80,
            85,
            t.kind,
            45,
            t.level,
            t.angle,
            g.time,
            Math.max(0, Math.min(1, ((t.recoilUntil || 0) - g.time) / 0.2)),
            { ...t, boxerWorld: false, curioWorld: false },
          );
          e.cx.filter = "none";
          e.tex.needsUpdate = true;
          e.last = now;
        }
      }
      for (const obj of [...g.enemies.filter((e) => !e.dead), ...g.devices]) {
        const type = g.enemies.includes(obj) ? "enemy" : "device",
          id = type + ":" + obj.id;
        live.add(id);
        const e = actor(id, type);
        e.object = obj;
        e.group.position.set(obj.x / C, obj.air ? 0.35 : 0, obj.y / C);
        e.group.scale.setScalar(
          obj.kind === "boss" ? 1.5 : obj.form === "animal" ? 0.8 : 1,
        );
        if (now - e.last >= interval) {
          const c = e.cx;
          c.clearRect(0, 0, 160, 160);
          c.save();
          c.translate(80, 84);
          c.scale(1.7, 1.7);
          if (type === "device") {
            root.GridHardware.vehicle(
              c,
              obj.vehicle || "trooper",
              obj.angle,
              obj.turretAngle ?? obj.angle,
              g.time,
              0,
            );
          } else {
            root.GridEnemyArt.body(
              c,
              obj,
              root.GridDefense.ENEMIES[obj.kind],
              obj.angle,
              obj.attackAngle ?? obj.angle,
              g.time,
              low,
            );
            if (obj.kind === "boss")
              root.GridEnemyArt.bossDetail(c, obj, obj.angle, g.time);
            root.GridReworkArt.dressing(c, obj, obj.angle, g.time, low);
          }
          c.restore();
          if (type === "enemy" && obj.hp < obj.maxHp) {
            c.fillStyle = "#233e49";
            c.fillRect(31, 13, 98, 5);
            c.fillStyle = "#d5b88d";
            c.fillRect(31, 13, 98 * Math.max(0, obj.hp / obj.maxHp), 5);
          }
          e.tex.needsUpdate = true;
          e.last = now;
        }
      }
      for (const p of g.players) {
        const id = "p:" + p.id;
        live.add(id);
        const e = actor(id, "player");
        e.group.position.set(p.c + 0.5, 0.05, p.r + 0.5);
        if (now - e.last > 100) {
          const c = e.cx;
          c.clearRect(0, 0, 160, 160);
          const sprite =
            root.GridAssets.images[p.id ? "thief3_stand" : "thief1_stand"];
          if (sprite) c.drawImage(sprite, 58, 55, 44, 60);
          c.strokeStyle = p.id ? "#8ed9e5" : "#f5d38e";
          c.lineWidth = 4;
          c.strokeRect(36, 36, 88, 88);
          c.fillStyle = c.strokeStyle;
          c.font = "bold 32px sans-serif";
          c.textAlign = "center";
          c.fillText("P" + (p.id + 1), 80, 35);
          e.tex.needsUpdate = true;
          e.last = now;
        }
      }
      for (const [id, e] of entries)
        if (!live.has(id)) {
          actors.remove(e.group);
          e.group.traverse((o) => {
            if (o.geometry && o.geometry !== planeGeo) o.geometry.dispose();
            if (o.material && o.material !== baseMat) {
              o.material.dispose();
              o.customDepthMaterial?.dispose();
            }
          });
          e.tex.dispose();
          entries.delete(id);
        }
    }
    function effects(g, now, low) {
      if (now - lastFx < (low ? 110 : 50)) return;
      lastFx = now;
      const m = g.arena,
        s = fxCanvas.width / m.w,
        c = fxContext;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      c.setTransform(s, 0, 0, s, 0, 0);
      fxArt.groundChanges(g);
      fxArt.voidGround(g);
      fxArt.sniperScopes(g);
      fxArt.aircraft(g);
      fxArt.airstrikeTargets(g);
      fxArt.bossHazards(g);
      fxArt.bossProjectiles(g);
      fxArt.shots(g, low);
      fxArt.streams(g, low);
      fxArt.mirrorBeams(g, low);
      fxArt.specialists(g, low);
      fxArt.melee(g, low);
      fxArt.reaping(g, low);
      fxArt.bearTraps(g);
      fxArt.hats(g);
      fxArt.undeadHands(g, low);
      fxArt.baseSaws(g, 1, low);
      if (g.phase === "build") {
        c.strokeStyle = "#f4db9e";
        c.lineWidth = 4;
        for (const p of root.GridDefense.routeMarkers(g)) {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.angle);
          c.beginPath();
          c.moveTo(-7, -7);
          c.lineTo(5, 0);
          c.lineTo(-7, 7);
          c.stroke();
          c.restore();
        }
      }
      for (const p of g.players) {
        c.strokeStyle = p.id ? "#8ed9e5" : "#f5d38e";
        c.lineWidth = 3;
        c.strokeRect(p.c * C + 2, p.r * C + 2, C - 4, C - 4);
      }
      fxTexture.needsUpdate = true;
    }
    function render(g, views, now, low, overview = false) {
      if (mapRef !== g.arena) rebuild(g);
      if (sizeW !== innerWidth || sizeH !== innerHeight) {
        sizeW = innerWidth;
        sizeH = innerHeight;
        renderer.setSize(sizeW, sizeH, false);
      }
      renderer.shadowMap.enabled = !low;
      updateActors(g, now, low);
      effects(g, now, low);
      renderer.setScissorTest(false);
      renderer.setClearColor("#132a35", 0);
      renderer.clear();
      renderer.setScissorTest(true);
      for (const cs of cameraStates) cs.viewport = null;
      for (const v of views) {
        const id = v.id === null ? 2 : v.id,
          cs = cameraStates[id],
          ps = v.id === null ? g.players : [g.players[v.id]],
          order = g.railOrderFor(v.id ?? 0) || g.droneOrderFor(v.id ?? 0);
        if (g.airstrikeFor(v.id ?? 0)) {
          cs.viewport = null;
          continue;
        }
        let tx = order
            ? order.c + 0.5
            : ps.reduce((n, p) => n + p.c + 0.5, 0) / ps.length,
          tz = order
            ? order.r + 0.5
            : ps.reduce((n, p) => n + p.r + 0.5, 0) / ps.length;
        const overviewDistance = Math.max(g.arena.cols, g.arena.rows) * 1.1;
        let distance = overview ? overviewDistance : 23 / cs.zoom;
        if (overview) {
          tx = g.arena.cols / 2;
          tz = g.arena.rows / 2;
        }
        if (cs.x === null) {
          cs.x = tx;
          cs.z = tz;
        }
        cs.x += (tx - cs.x) * 0.12;
        cs.z += (tz - cs.z) * 0.12;
        const camera = cs.camera;
        camera.aspect = v.w / v.h;
        camera.position.set(
          cs.x + Math.sin(cs.yaw) * distance * 0.6,
          distance * 0.83,
          cs.z + Math.cos(cs.yaw) * distance * 0.6,
        );
        camera.lookAt(cs.x, 0, cs.z);
        camera.updateProjectionMatrix();
        cs.viewport = v;
        sun.position.set(cs.x - 12, 25, cs.z + 12);
        sun.target.position.set(cs.x, 0, cs.z);
        for (const e of entries.values())
          e.group.rotation.y = Math.atan2(
            camera.position.x - e.group.position.x,
            camera.position.z - e.group.position.z,
          );
        renderer.setViewport(v.x, innerHeight - v.y - v.h, v.w, v.h);
        renderer.setScissor(v.x, innerHeight - v.y - v.h, v.w, v.h);
        scene.background = new T.Color(
          g.arena.theme === "fungal" ? "#192a35" : "#263d48",
        );
        renderer.render(scene, camera);
      }
      renderer.setScissorTest(false);
    }
    function pick(x, y) {
      const cs = cameraStates.find(
        (s) =>
          s.viewport &&
          x >= s.viewport.x &&
          x < s.viewport.x + s.viewport.w &&
          y >= s.viewport.y &&
          y < s.viewport.y + s.viewport.h,
      );
      if (!cs) return null;
      const v = cs.viewport;
      pickRay.setFromCamera(
        new T.Vector2(((x - v.x) / v.w) * 2 - 1, (-(y - v.y) / v.h) * 2 + 1),
        cs.camera,
      );
      const surface = pickRay.intersectObjects(terrain, false)[0];
      if (surface) hit.copy(surface.point);
      else if (!pickRay.ray.intersectPlane(groundPlane, hit)) return null;
      return { c: Math.floor(hit.x), r: Math.floor(hit.z), owner: v.id };
    }
    return {
      render,
      pick,
      orbit(delta) {
        for (const c of cameraStates) c.yaw += delta;
      },
      zoom(delta) {
        for (const c of cameraStates)
          c.zoom = Math.max(0.55, Math.min(2, c.zoom * delta));
      },
      reset() {
        for (const c of cameraStates) {
          c.yaw = Math.PI * 0.12;
          c.zoom = 1;
          c.x = null;
        }
      },
      get models() {
        return entries.size;
      },
      dispose() {
        disposeTree(scenery);
        renderer.dispose();
      },
    };
  }
  root.GridDiorama = { create };
})(globalThis);
