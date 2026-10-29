import * as T from "three";
import {
  QUALITY,
  normalizeQuality,
  readGraphics,
  saveGraphics,
} from "./graphics-settings.js";
const noise = `
float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float cloudField(vec2 p){float v=0.,a=.55;for(int i=0;i<4;i++){v+=a*noise2(p);p=p*2.03+17.1;a*=.5;}return smoothstep(.43,.72,v);}
`;
export function createGraphics({
  renderer,
  scene,
  camera,
  sun,
  hemisphere,
  storage,
}) {
  try {
    storage ??= window.localStorage;
  } catch {}
  let quality = readGraphics(storage),
    map = "training",
    theme = null;
  let weather = {
    kind: "sunny",
    daylight: 1,
    cloudCover: 0.26,
    fog: 145,
    rain: 0,
  };
  let lastShadow = -Infinity,
    lastFrame = 0,
    sampleStart = 0,
    samples = 0,
    total = 0,
    scale = 1;
  const time = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(210, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        time,
        daylight: { value: 0.2 },
        cloudCover: { value: 0.26 },
        sunDirection: { value: new T.Vector3(-30, 55, 20).normalize() },
      },
      vertexShader: `varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        `${noise}uniform float time,daylight,cloudCover;uniform vec3 sunDirection;varying vec3 direction;void main(){vec3 d=normalize(direction);float horizon=pow(1.-max(0.,d.y),3.);vec3 sky=mix(vec3(.035,.075,.14),vec3(.19,.38,.64),daylight);sky=mix(sky,mix(vec3(.14,.18,.25),vec3(.68,.72,.7),daylight),horizon);float sun=pow(max(0.,dot(d,sunDirection)),350.);sky+=vec3(1.,.78,.42)*sun*daylight*2.;if(d.y>.025){vec2 p=d.xz/max(.08,d.y)*1.8+vec2(time*.008,time*.002);float clouds=cloudField(p)+cloudField(p*1.47+9.)*.3;float cover=smoothstep(.2,.85,clouds+cloudCover-.35)*smoothstep(.025,.2,d.y);vec3 shade=mix(vec3(.18,.23,.31),vec3(.87,.9,.91),daylight);sky=mix(sky,shade,cover*.85);}gl_FragColor=vec4(sky,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`.replace(
          ";#include",
          ";\n#include",
        ),
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  const rainGeometry = new T.BufferGeometry(),
    positions = new Float32Array(900 * 3);
  let rainSeed = 19;
  for (let i = 0; i < positions.length; i++) {
    rainSeed = (rainSeed * 1664525 + 1013904223) >>> 0;
    positions[i] = (rainSeed / 4294967296 - 0.5) * (i % 3 === 1 ? 24 : 36);
  }
  rainGeometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  const rain = new T.Points(
    rainGeometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time },
      vertexShader: `uniform float time;void main(){vec3 p=position;p.y=mod(p.y-time*17.,24.)-3.;p.x+=sin(time*.3+p.z)*.5;vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(45./max(1.,-mv.z),2.,11.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `void main(){float alpha=(1.-smoothstep(.03,.11,abs(gl_PointCoord.x-.5)))*sin(gl_PointCoord.y*3.14159)*.5;gl_FragColor=vec4(.72,.83,.9,alpha);}`,
    }),
  );
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  function lighting() {
    const day =
      (map === "training"
        ? 0.8
        : map === "courtyard"
          ? 1
          : map === "depot"
            ? 0.9
            : 0.8) * weather.daylight;
    sky.material.uniforms.daylight.value = day;
    sun.intensity =
      quality === "high"
        ? map === "training"
          ? 1.2
          : 1.65
        : map === "training"
          ? 1.0
          : 1.2;
    hemisphere.intensity = quality === "high" ? 0.9 : 0.75;
    scene.environmentIntensity = quality === "high" ? 0.58 : 0.35;
    renderer.toneMappingExposure = quality === "high" ? 1.05 : 0.95;
    sky.material.uniforms.cloudCover.value = weather.cloudCover;
    rain.visible = quality === "high" && !!weather.rain;
    scene.fog.far = quality === "high" ? weather.fog : 145;
    if (quality === "high") sun.intensity *= weather.daylight;
    theme = map;
  }

  function resize() {
    renderer.setPixelRatio(
      Math.min(devicePixelRatio || 1, QUALITY[quality].pixelRatio) * scale,
    );
    renderer.setSize(innerWidth, innerHeight);
  }
  function apply(value) {
    quality = normalizeQuality(value);
    scale = 1;
    resize();
    const settings = QUALITY[quality];
    renderer.shadowMap.enabled = settings.shadows;
    renderer.shadowMap.autoUpdate = false;
    sun.castShadow = settings.shadows;
    sun.shadow.mapSize.set(1024, 1024);
    sky.visible = settings.clouds;
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    lastShadow = -Infinity;
    lighting();
    samples = total = 0;
    sampleStart = 0;
  }
  apply(quality);
  return {
    get quality() {
      return quality;
    },
    setQuality(value) {
      apply(value);
      return saveGraphics(storage, quality);
    },
    setWeather(next) {
      if (!next) return;
      const changed = weather.kind !== next.kind;
      weather = next;
      if (changed) lighting();
      scene.fog.color.setHex(
        weather.kind === "dust"
          ? 0xa79579
          : weather.kind === "rain"
            ? 0x7e9098
            : 0x70818d,
      );
    },
    setMap(id) {
      map = id || "training";
      if (theme !== map) {
        lighting();
        lastShadow = -Infinity;
      }
    },
    render(now) {
      const dt = now - lastFrame;
      lastFrame = now;
      if (dt > 0 && dt < 0.5) {
        total += dt;
        samples++;
      }
      if (!sampleStart) sampleStart = now;
      // Adapt only after sustained slow frames; never allocate targets on an aim toggle.
      if (now - sampleStart >= 2 && samples >= 6) {
        const average = total / samples;
        const next =
          average > 0.028
            ? Math.max(0.65, scale - 0.1)
            : average < 0.017
              ? Math.min(1, scale + 0.05)
              : scale;
        if (Math.abs(next - scale) > 0.001) {
          scale = next;
          resize();
        }
        samples = total = 0;
        sampleStart = now;
      }
      time.value = now;
      sky.position.copy(camera.position);
      rain.position.copy(camera.position);
      if (quality === "high" && now - lastShadow >= 0.1) {
        renderer.shadowMap.needsUpdate = true;
        lastShadow = now;
      }
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      rainGeometry.dispose();
      rain.material.dispose();
      scene.remove(rain);
      sky.geometry.dispose();
      sky.material.dispose();
      scene.remove(sky);
    },
  };
}
export function createGraphicsUI(graphics) {
  const select = document.getElementById("graphics-quality"),
    status = document.getElementById("graphics-status");
  select.value = graphics.quality;
  select.onchange = () => {
    const saved = graphics.setQuality(select.value);
    status.textContent =
      (select.value === "low"
        ? "Low: shadows and clouds disabled."
        : "High: lighting, clouds and optimized shadows.") +
      (saved ? " Saved." : " Device storage unavailable.");
  };
}
