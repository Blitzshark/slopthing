import * as T from "three";
import { createPlayer } from "./viewmodel.js";
export function createMainMenu({
  renderer,
  environment,
  onPractice,
  onOpen,
  profile,
  selected,
  connected,
}) {
  const $ = (id) => document.getElementById(id),
    root = $("main-menu");
  let requested = true,
    active = false,
    tab = "home",
    last = 0,
    previous = 0;
  const scene = new T.Scene();
  scene.background = new T.Color(0x8e9c9c);
  scene.fog = new T.Fog(0x9caaa6, 14, 45);
  scene.environment = environment;
  const camera = new T.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 80);
  camera.position.set(2.8, 1.65, 5.7);
  camera.lookAt(0.15, 1.05, 0);
  scene.add(new T.HemisphereLight(0xe3edf0, 0x6d5c49, 2.2));
  const sun = new T.DirectionalLight(0xffd7a4, 2.4);
  sun.position.set(-4, 7, 5);
  scene.add(sun);
  const fill = new T.PointLight(0xb1d4ef, 1.2, 8);
  fill.position.set(3, 3, 2);
  scene.add(fill);
  const geometry = new T.BoxGeometry(1, 1, 1),
    stone = new T.MeshStandardMaterial({ color: 0xa68d6f, roughness: 0.94 }),
    trim = new T.MeshStandardMaterial({ color: 0x554c41, roughness: 0.85 });
  function box(w, h, d, x, y, z, mat = stone) {
    const m = new T.Mesh(geometry, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }
  box(
    70,
    0.15,
    70,
    0,
    -0.1,
    0,
    new T.MeshStandardMaterial({ color: 0x8d8878, roughness: 1 }),
  );
  for (const [x, z, w, h] of [
    [-6, -5, 4, 7],
    [-1, -8, 5, 6],
    [6, -5, 5, 8],
    [10, 1, 4, 7],
    [-9, 2, 4, 5],
  ]) {
    box(w, h, 3, x, h / 2, z);
    box(w + 0.25, 0.2, 3.3, x, h, z, trim);
    for (let n = -w / 2 + 0.6; n < w / 2; n += 1.3) {
      box(0.65, 1.15, 0.08, x + n, h - 1.7, z + 1.54, trim);
      box(0.8, 0.12, 0.2, x + n, h - 2.3, z + 1.58, stone);
    }
  }
  for (let z = -12; z < 10; z += 1.3)
    box(0.04, 0.015, 0.55, -2, 0.001, z, trim);
  const plinth = new T.Mesh(
    new T.CylinderGeometry(1.05, 1.13, 0.06, 48),
    new T.MeshStandardMaterial({ color: 0x66695f, roughness: 0.9 }),
  );
  plinth.position.y = 0.015;
  scene.add(plinth);
  const shadeCanvas = document.createElement("canvas");
  shadeCanvas.width = shadeCanvas.height = 64;
  const c = shadeCanvas.getContext("2d"),
    gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#0008");
  gradient.addColorStop(1, "#0000");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 64, 64);
  const shade = new T.Mesh(
    new T.PlaneGeometry(3, 3),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadeCanvas),
      transparent: true,
      depthWrite: false,
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.052;
  scene.add(shade);
  const operator = createPlayer(false);
  const dressed = new WeakSet();
  operator.model.traverse((o) => {
    if (
      !o.isMesh ||
      !o.material.isMeshStandardMaterial ||
      dressed.has(o.material)
    )
      return;
    const material = o.material;
    dressed.add(material);
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = "varying float menuHeight;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nmenuHeight=(modelMatrix*vec4(transformed,1.)).y;",
      );
      shader.fragmentShader =
        "varying float menuHeight;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat h=menuHeight-.05;diffuseColor.rgb=h>1.43?vec3(.68,.5,.35):h>.96?vec3(.12,.18,.18):h>.84?vec3(.08,.1,.1):h>.23?vec3(.24,.28,.22):vec3(.075,.085,.07);",
      );
    };
    material.customProgramCacheKey = () => "menu-operator-uniform";
  });
  operator.group.rotation.y = 2.85;
  operator.group.position.y = 0.05;
  scene.add(operator.group);
  function setTab(next) {
    tab = next;
    document.body.dataset.menuTab = next;
    $("menu-home").hidden = next !== "home";
    $("menu-play").setAttribute(
      "aria-current",
      next === "play" ? "page" : "false",
    );
  }
  $("menu-brand").onclick = () => setTab("home");
  $("menu-play").onclick = () => setTab("play");
  $("menu-find-match").onclick = () => setTab("play");
  for (const [id, target] of [
    ["menu-inventory", "open-gunsmith"],
    ["menu-store", "open-crates"],
    ["menu-settings", "open-keybinds"],
    ["menu-account", "open-account"],
    ["menu-watch", "spectate-match"],
  ])
    $(id).onclick = () => $(target).click();
  $("menu-practice").onclick = () => {
    requested = false;
    onPractice();
  };
  $("return-main-menu").onclick = () => {
    requested = true;
    onOpen();
    setTab("home");
  };
  setTab("home");
  return {
    show() {
      requested = true;
      onOpen();
      setTab("home");
    },
    hide() {
      requested = false;
    },
    isOpen: () => active,
    update(player, players) {
      active = requested && !!player.inLobby && !player.spectating;
      root.hidden = !active;
      document.body.classList.toggle("menu-open", active);
      $("return-main-menu").hidden =
        active || !player.inLobby || player.spectating;
      if (!active) return;
      const user = profile();
      $("menu-account").textContent = user?.username || "SIGN IN";
      $("menu-player-name").textContent = user?.username || "GUEST";
      $("menu-session-label").textContent = user
        ? "ACCOUNT CONNECTED"
        : "PLAY WITHOUT AN ACCOUNT";
      const humans = players.filter(
        (p) => !p.isBot && p.id !== player.id && !p.kind,
      );
      $("menu-server-status").textContent = connected()
        ? "SERVER ONLINE"
        : "CONNECTING…";
      $("menu-online-count").textContent =
        `${humans.length + 1} PLAYER${humans.length ? "S" : ""} ONLINE`;
      const names = humans
        .slice(0, 4)
        .map((p) => p.username)
        .join(" · ");
      $("menu-online-names").textContent =
        names || "Bots fill empty match slots.";
      $("menu-showcase-weapon").textContent = selected()
        .toUpperCase()
        .replace("AKM", "AKM / 7.62")
        .replace("RPG", "RPG-26");
    },
    render(now) {
      if (now - last < 1 / 30) return;
      const dt = previous ? Math.min(0.1, now - previous) : 1 / 30;
      previous = now;
      last = now;
      const user = profile(),
        weapon = selected();
      operator.update(
        dt,
        {
          health: 100,
          team: 0,
          weapon,
          vx: 0,
          vz: 0,
          grounded: true,
          pitch: 0,
          shotCount: 0,
          attachments: {},
          finish: user?.weaponFinishes?.[weapon] || "steel",
          models: user?.models || {},
        },
        now,
      );
      operator.group.rotation.y = 2.85 + Math.sin(now * 0.18) * 0.035;
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
  };
}
