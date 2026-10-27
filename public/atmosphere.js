import * as THREE from "/vendor/three.js";
import { environmentAt, HOUSES, randomAt } from "./shared.js";
export function createAtmosphere(scene, renderer, sun, hemi) {
  const moonLight = new THREE.DirectionalLight("#9dbce6", 0.7);
  moonLight.position.set(-50, 85, -30);
  scene.add(moonLight);
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(5, 12, 10),
    new THREE.MeshBasicMaterial({
      color: "#ffdf9b",
      fog: false,
      depthWrite: false,
    }),
  );
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(3, 12, 10),
    new THREE.MeshBasicMaterial({
      color: "#e0e8f4",
      fog: false,
      depthWrite: false,
    }),
  );
  scene.add(sunDisc, moon);
  const starPositions = [];
  for (let i = 0; i < 500; i++) {
    const angle = randomAt(i, 6, 4) * Math.PI * 2,
      y = 0.1 + randomAt(i, 8, 7) * 0.9,
      r = Math.sqrt(1 - y * y);
    starPositions.push(
      Math.cos(angle) * r * 230,
      y * 230,
      Math.sin(angle) * r * 230,
    );
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(starPositions, 3),
  );
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: "#ecf2ff",
      size: 0.45,
      fog: false,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(stars);
  const clouds = new THREE.Group(),
    cloudMaterial = new THREE.MeshStandardMaterial({
      color: "#e4e9e3",
      roughness: 1,
      transparent: true,
      opacity: 0.85,
    });
  const cloudGeometry = new THREE.SphereGeometry(1, 9, 6);
  for (let i = 0; i < 18; i++) {
    const group = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const cloud = new THREE.Mesh(cloudGeometry, cloudMaterial);
      cloud.position.set(j * 7, Math.sin(j * 2) * 2, 0);
      cloud.scale.set(10 + (j % 2) * 3, 3 + (j % 2), 6);
      group.add(cloud);
    }
    group.userData = {
      x: randomAt(i, 2, 9) * 420 - 210,
      z: randomAt(i, 3, 10) * 420 - 210,
      y: 42 + randomAt(i, 4, 11) * 27,
    };
    clouds.add(group);
  }
  scene.add(clouds);
  const rainCount = 1100,
    rainGeo = new THREE.BufferGeometry(),
    rainData = new Float32Array(rainCount * 6);
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainData, 3));
  const rain = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({
      color: "#b9d3e0",
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  rain.frustumCulled = false;
  scene.add(rain);
  const snowCount = 750,
    snowGeo = new THREE.BufferGeometry(),
    snowData = new Float32Array(snowCount * 3);
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowData, 3));
  const snow = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      color: "#ffffff",
      size: 0.12,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  snow.frustumCulled = false;
  scene.add(snow);
  const skyDay = new THREE.Color("#b7d5d3"),
    skyNight = new THREE.Color("#111c35"),
    skyDawn = new THREE.Color("#d7ab9a");
  const color = new THREE.Color(),
    sunTarget = new THREE.Object3D();
  scene.add(sunTarget);
  sun.target = sunTarget;
  let smoothedDay = 0.8,
    smoothedWet = 0,
    last = null;
  function update(now, dt, camera, { party = false } = {}) {
    const env = environmentAt(now),
      wet = ["rain", "snow", "storm"].includes(env.weather)
        ? env.intensity
        : env.weather === "cloudy"
          ? env.intensity * 0.5
          : 0;
    if (!last) {
      smoothedDay = env.daylight;
      smoothedWet = wet;
    }
    const a = 1 - Math.exp(-dt * 1.5);
    smoothedDay += (env.daylight - smoothedDay) * a;
    smoothedWet += (wet - smoothedWet) * a;
    const day = smoothedDay,
      angle = env.phase * Math.PI * 2,
      night = 1 - day,
      view = party ? Math.max(day, 0.65) : day;
    color.copy(skyNight).lerp(skyDay, day);
    const dawn = Math.max(0, 1 - Math.abs(env.altitude) / 0.2) * 0.5;
    color.lerp(skyDawn, dawn);
    color.lerp(new THREE.Color("#87999e"), smoothedWet * 0.45);
    scene.background.copy(color);
    scene.fog.color.copy(color);
    scene.fog.near = party ? 100 : 60;
    scene.fog.far = party ? 260 : 245 - smoothedWet * 80 - night * 35;
    hemi.intensity = 0.48 + view * 2.2;
    hemi.color.set("#e4f3e5").lerp(new THREE.Color("#8399c3"), night * 0.55);
    hemi.groundColor
      .set("#69754c")
      .lerp(new THREE.Color("#29352f"), night * 0.7);
    sun.intensity = view * (3.2 - smoothedWet * 1.9);
    sun.color.set("#fff0c9").lerp(new THREE.Color("#e7af8d"), dawn);
    sun.position.set(
      camera.position.x + Math.cos(angle) * 100,
      Math.max(12, env.altitude * 110),
      camera.position.z + 35,
    );
    sunTarget.position.set(camera.position.x, 0, camera.position.z);
    sunTarget.updateMatrixWorld();
    moonLight.intensity = 0.8 * night;
    sunDisc.position.set(
      camera.position.x + Math.cos(angle) * 210,
      Math.sin(angle) * 160 + 15,
      camera.position.z - 80,
    );
    moon.position.set(
      camera.position.x - Math.cos(angle) * 210,
      -Math.sin(angle) * 160 + 15,
      camera.position.z - 80,
    );
    sunDisc.visible = !party && env.altitude > -0.05;
    moon.visible = !party && env.altitude < 0.1;
    stars.position.set(camera.position.x, 0, camera.position.z);
    stars.visible = !party && day < 0.3;
    clouds.visible = !party;
    stars.material.opacity = Math.max(0, (0.3 - day) / 0.3);
    cloudMaterial.color
      .set("#e4e9e3")
      .lerp(new THREE.Color("#596778"), night * 0.7 + smoothedWet * 0.2);
    cloudMaterial.opacity = 0.4 + smoothedWet * 0.5;
    clouds.children.forEach((c, i) => {
      const t = (now / 1000) * 0.65;
      c.position.set(
        camera.position.x + ((((c.userData.x + t) % 420) + 420) % 420) - 210,
        c.userData.y,
        camera.position.z + c.userData.z,
      );
    });
    const indoor = HOUSES.some(
      (h) =>
        Math.abs(camera.position.x - h.x) < h.w / 2 &&
        Math.abs(camera.position.z - h.z) < h.d / 2 &&
        camera.position.y < 6.5,
    );
    const rainy =
        (env.weather === "rain" || env.weather === "storm") &&
        env.intensity > 0.02 &&
        !indoor &&
        !party,
      snowy =
        env.weather === "snow" && env.intensity > 0.02 && !indoor && !party;
    rain.visible = rainy;
    snow.visible = snowy;
    const time = now / 1000;
    if (rainy) {
      rain.material.opacity = env.intensity * 0.5;
      for (let i = 0; i < rainCount; i++) {
        const x = camera.position.x + (randomAt(i, 2, 3) - 0.5) * 65,
          z = camera.position.z + (randomAt(i, 5, 7) - 0.5) * 65,
          y =
            camera.position.y +
            ((((randomAt(i, 8, 9) * 40 - time * 23) % 40) + 40) % 40) -
            8;
        rainData.set([x, y, z, x - 0.18, y - 1.15, z + 0.1], i * 6);
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    if (snowy) {
      snow.material.opacity = env.intensity * 0.85;
      for (let i = 0; i < snowCount; i++)
        snowData.set(
          [
            camera.position.x +
              (randomAt(i, 2, 13) - 0.5) * 60 +
              Math.sin(time + i) * 0.6,
            camera.position.y +
              ((((randomAt(i, 8, 19) * 35 - time * 2) % 35) + 35) % 35) -
              8,
            camera.position.z + (randomAt(i, 5, 17) - 0.5) * 60,
          ],
          i * 3,
        );
      snowGeo.attributes.position.needsUpdate = true;
    }
    if (
      !party &&
      env.weather === "storm" &&
      env.intensity > 0.5 &&
      Math.sin(Math.floor(time * 4) * 781.7) > 0.992
    )
      hemi.intensity += 1.2;
    renderer.toneMappingExposure = 1.05 + night * 0.3;
    last = env;
    return env;
  }
  return { update };
}
