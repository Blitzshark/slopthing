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
const vertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const postFragment = `
#include <common>
uniform sampler2D colorMap,depthMap,normalMap;
uniform mat4 inverseProjection,projection,inverseView;
uniform vec2 resolution;
uniform vec3 sunDirection;
uniform float daylight;
varying vec2 vUv;
vec3 positionAt(vec2 uv,float depth){vec4 p=inverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);return p.xyz/p.w;}
vec3 source(vec2 uv){return texture2D(colorMap,clamp(uv,vec2(.001),vec2(.999))).rgb;}
float pixelLuma(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec2 pixel=1./resolution;float depth=texture2D(depthMap,vUv).x;vec3 color=source(vUv);
 if(depth<.99999){
  vec3 p=positionAt(vUv,depth),n=normalize(texture2D(normalMap,vUv).xyz*2.-1.);
  // Depth-and-normal ambient occlusion: neighboring geometry, never HUD DOM.
  float occlusion=0.;float radius=clamp(50./max(1.,-p.z),2.,18.);
  for(int i=0;i<8;i++){float angle=float(i)*.785398;vec2 uv=vUv+vec2(cos(angle),sin(angle))*pixel*radius;float d=texture2D(depthMap,uv).x;if(d<.99999){vec3 delta=positionAt(uv,d)-p;float len=length(delta);occlusion+=max(0.,dot(n,delta/max(len,.001))-.12)*(1.-smoothstep(.1,2.,len));}}
  color*=1.-min(.42,occlusion*.12);
  // Reflect view rays and march them against the scene's depth buffer.
  // Off-screen and hidden geometry are intentionally not available to SSR.
  vec3 direction=reflect(normalize(p),n),ray=p+n*.12;float hit=0.;vec3 reflected=vec3(0.);
  if(-p.z>1. && -p.z<90.){
   for(int i=0;i<24;i++){ray+=direction*(.18+float(i)*.045);vec4 clip=projection*vec4(ray,1.);if(clip.w<=0.)break;vec2 uv=clip.xy/clip.w*.5+.5;if(any(lessThan(uv,vec2(.015)))||any(greaterThan(uv,vec2(.985))))break;float d=texture2D(depthMap,uv).x;if(d>=.99999)continue;vec3 q=positionAt(uv,d);float difference=ray.z-q.z;
    if(i>1&&difference<0.&&difference>-.38&&distance(q,p)>.4){float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));hit=smoothstep(0.,.12,edge)*(1.-float(i)/26.);reflected=source(uv);break;}
   }
  }
  float fresnel=pow(1.-max(0.,dot(-normalize(p),n)),4.);color=mix(color,reflected,hit*(.045+.22*fresnel));
  // Height haze and forward scattering soften distant sunlit silhouettes.
  vec3 worldDirection=normalize((inverseView*vec4(normalize(p),0.)).xyz);float haze=1.-exp(-max(0.,length(p)-12.)*.003);float glow=pow(max(0.,dot(worldDirection,sunDirection)),10.);color=mix(color,vec3(.43,.53,.62)+vec3(.4,.27,.12)*glow*daylight,haze*.38);
 }
 // Restrained HDR highlight bloom, then edge-aware antialiasing and grading.
 vec3 bloom=vec3(0.);for(int i=0;i<4;i++){vec2 axis=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);bloom+=max(vec3(0.),source(vUv+axis*pixel*3.)-vec3(1.1));}color+=bloom*.045;
 vec3 a=source(vUv+vec2(pixel.x,0)),b=source(vUv-vec2(pixel.x,0)),c=source(vUv+vec2(0,pixel.y)),d=source(vUv-vec2(0,pixel.y));float edge=max(max(pixelLuma(a),pixelLuma(b)),max(pixelLuma(c),pixelLuma(d)))-min(min(pixelLuma(a),pixelLuma(b)),min(pixelLuma(c),pixelLuma(d)));color=mix(color,(a+b+c+d)*.25,smoothstep(.12,.65,edge)*.16);
 float vignette=1.-.12*pow(length(vUv-.5)*1.35,2.);gl_FragColor=vec4(color*vignette,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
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
    colorTarget = null,
    normalTarget = null,
    width = 0,
    height = 0,
    theme = null,
    weather = {
      kind: "sunny",
      daylight: 1,
      cloudCover: 0.26,
      fog: 145,
      rain: 0,
    };
  const time = { value: 0 },
    strength = { value: 1 },
    materials = new WeakSet();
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
  const normals = new T.MeshNormalMaterial();
  const postScene = new T.Scene(),
    postCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    post = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        colorMap: { value: null },
        depthMap: { value: null },
        normalMap: { value: null },
        inverseProjection: { value: camera.projectionMatrixInverse },
        projection: { value: camera.projectionMatrix },
        inverseView: { value: camera.matrixWorld },
        resolution: { value: new T.Vector2(1, 1) },
        sunDirection: { value: new T.Vector3(-30, 55, 20).normalize() },
        daylight: { value: 1 },
      },
      vertexShader: vertex,
      fragmentShader: postFragment,
    });
  postScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), post));
  function release() {
    colorTarget?.dispose();
    normalTarget?.dispose();
    colorTarget = normalTarget = null;
    width = height = 0;
  }
  function patchMaterials() {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      for (const material of Array.isArray(o.material)
        ? o.material
        : [o.material]) {
        if (!material?.isMeshStandardMaterial || materials.has(material))
          continue;
        materials.add(material);
        const previous = material.onBeforeCompile,
          key = material.customProgramCacheKey();
        material.onBeforeCompile = function (shader, renderer) {
          previous.call(this, shader, renderer);
          shader.uniforms.cloudTime = time;
          shader.uniforms.cloudStrength = strength;
          shader.vertexShader =
            "varying vec3 cloudWorld;\n" + shader.vertexShader;
          shader.vertexShader = shader.vertexShader.replace(
            "#include <project_vertex>",
            "#include <project_vertex>\nvec4 cloudVertex=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ncloudVertex=instanceMatrix*cloudVertex;\n#endif\ncloudWorld=(modelMatrix*cloudVertex).xyz;",
          );
          shader.fragmentShader =
            "varying vec3 cloudWorld;\nuniform float cloudTime,cloudStrength;\n" +
            noise +
            shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            "if(cloudStrength>.0){float cloud=cloudField(cloudWorld.xz*.025+vec2(cloudTime*.008,cloudTime*.002));outgoingLight*=1.-cloud*cloudStrength*.18;}\n#include <opaque_fragment>",
          );
        };
        material.customProgramCacheKey = () => key + "-cloud-shadow-v1";
        material.needsUpdate = true;
      }
    });
  }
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
    post.uniforms.daylight.value = day;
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
  function apply(value) {
    quality = normalizeQuality(value);
    const settings = QUALITY[quality];
    renderer.setPixelRatio(
      Math.min(devicePixelRatio || 1, settings.pixelRatio),
    );
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = settings.shadows;
    sun.castShadow = settings.shadows;
    sky.visible = settings.clouds;
    strength.value = settings.clouds ? 1 : 0;
    if (!settings.post) {
      release();
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    lighting();
    renderer.shadowMap.needsUpdate = true;
  }
  function targets() {
    const size = renderer.getDrawingBufferSize(new T.Vector2());
    if (colorTarget && size.x === width && size.y === height) return;
    release();
    width = size.x;
    height = size.y;
    const type = renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType;
    colorTarget = new T.WebGLRenderTarget(width, height, {
      type,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
    });
    colorTarget.depthTexture = new T.DepthTexture(
      width,
      height,
      T.UnsignedIntType,
    );
    normalTarget = new T.WebGLRenderTarget(width, height, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    post.uniforms.colorMap.value = colorTarget.texture;
    post.uniforms.depthMap.value = colorTarget.depthTexture;
    post.uniforms.normalMap.value = normalTarget.texture;
    post.uniforms.resolution.value.set(width, height);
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
      if (quality === "high" && weather.kind !== "sunny")
        scene.fog.color.setHex(weather.kind === "dust" ? 0xa79579 : 0x7e9098);
    },
    setMap(id) {
      map = id || "training";
      if (theme !== map) lighting();
    },
    render(now, { scoped = false } = {}) {
      time.value = now;
      sky.position.copy(camera.position);
      rain.position.copy(camera.position);
      // Magnified sights use the sharp forward pass; do not march full-screen
      // reflection rays or render a second skinned scene behind a scope mask.
      if (quality === "low" || scoped) {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }
      patchMaterials();
      targets();
      renderer.setRenderTarget(colorTarget);
      renderer.render(scene, camera);
      const previousOverride = scene.overrideMaterial,
        update = renderer.shadowMap.autoUpdate;
      const wasRaining = rain.visible;
      rain.visible = false;
      sky.visible = false;
      scene.overrideMaterial = normals;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(normalTarget);
      renderer.render(scene, camera);
      scene.overrideMaterial = previousOverride;
      renderer.shadowMap.autoUpdate = update;
      sky.visible = true;
      rain.visible = wasRaining;
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);
    },
    dispose() {
      release();
      rainGeometry.dispose();
      rain.material.dispose();
      scene.remove(rain);
      sky.geometry.dispose();
      sky.material.dispose();
      normals.dispose();
      post.dispose();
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
        ? "Low: extra effects disabled."
        : "High: lighting and screen-space rays enabled.") +
      (saved ? " Saved." : " Device storage unavailable.");
  };
}
