import * as T from "three";
export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.capacity = 2200;
    this.cursor = 0;
    this.particles = Array.from({ length: this.capacity }, () => ({ life: 0 }));
    this.positions = new Float32Array(this.capacity * 3);
    this.colors = new Float32Array(this.capacity * 3);
    this.sizes = new Float32Array(this.capacity);
    this.alphas = new Float32Array(this.capacity);
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.BufferAttribute(this.positions, 3).setUsage(T.DynamicDrawUsage),
    );
    geo.setAttribute("color", new T.BufferAttribute(this.colors, 3));
    geo.setAttribute("pointSize", new T.BufferAttribute(this.sizes, 1));
    geo.setAttribute(
      "alpha",
      new T.BufferAttribute(this.alphas, 1).setUsage(T.DynamicDrawUsage),
    );
    this.geometry = geo;
    this.material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexColors: true,
      uniforms: { resolution: { value: innerHeight } },
      vertexShader:
        "attribute float pointSize;attribute float alpha;varying vec3 vColor;varying float vAlpha;uniform float resolution;void main(){vColor=color;vAlpha=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(pointSize*resolution/max(1.,-mv.z),1.,70.);gl_Position=projectionMatrix*mv;}",
      fragmentShader:
        "varying vec3 vColor;varying float vAlpha;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float glow=pow(1.-r,2.);gl_FragColor=vec4(vColor*(1.+glow*1.6),vAlpha*glow);}",
    });
    this.points = new T.Points(geo, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.rings = [];
  }
  burst(x, y, z, color = 0x8ae5ed, count = 45, power = 4) {
    const c = new T.Color(color);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor++ % this.capacity],
        angle = Math.random() * Math.PI * 2,
        r = Math.random() * power;
      Object.assign(p, {
        x,
        y,
        z,
        vx: Math.cos(angle) * r,
        vy: (Math.random() - 0.2) * power + 1,
        vz: Math.sin(angle) * r,
        life: 0.45 + Math.random() * 0.8,
        total: 1.2,
        gravity: 5,
      });
      const n = (this.cursor - 1) % this.capacity;
      this.colors.set([c.r, c.g, c.b], n * 3);
      this.sizes[n] = 0.035 + Math.random() * 0.08;
    }
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.attributes.pointSize.needsUpdate = true;
  }
  ring(x, y, z, color = 0x8ae5ed, scale = 1) {
    const mesh = new T.Mesh(
      new T.RingGeometry(0.92, 1, 56),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.8,
        side: T.DoubleSide,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, Math.max(0.08, y), z);
    mesh.scale.setScalar(0.1);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0.65, scale });
  }
  event(e) {
    const { x = 0, y = 0, z = 0 } = e;
    if (e.type === "impact") {
      this.burst(
        x,
        y,
        z,
        0xffd3a0,
        Math.min(45, 10 + e.power * 2),
        Math.min(7, e.power * 0.4),
      );
    }
    if (e.type === "possess") {
      this.burst(x, y, z, 0x85fff2, 95, 5);
      this.ring(x, y - 0.3, z, 0x85fff2, 3);
    }
    if (e.type === "burst") {
      this.burst(x, y, z, 0x95d7ff, 125, 7);
      this.ring(x, y - 0.4, z, 0x8cdbff, 8);
    }
    if (e.type === "launch" || e.type === "respawn") {
      this.burst(x, y + 0.2, z, 0xffc482, 80, 6);
      this.ring(x, y + 0.05, z, 0xffd29b, 4);
    }
    if (e.type === "coins") this.burst(x, y, z, 0xffd76d, 100, 7);
    if (e.type === "float") this.burst(x, y, z, 0x99d9ff, 75, 4);
    if (e.type === "throw") this.burst(x, y, z, 0xe9dac5, 18, 2);
  }
  update(dt) {
    for (let i = 0; i < this.capacity; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life > 0) {
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        this.positions.set([p.x, p.y, p.z], i * 3);
        this.alphas[i] = Math.min(1, p.life / 0.3);
      } else this.alphas[i] = 0;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.alpha.needsUpdate = true;
    for (const r of [...this.rings]) {
      r.life -= dt;
      const t = 1 - r.life / 0.65;
      r.mesh.scale.setScalar(0.1 + t * r.scale);
      r.mesh.material.opacity = (1 - t) * 0.65;
      if (r.life <= 0) {
        r.mesh.removeFromParent();
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.rings.splice(this.rings.indexOf(r), 1);
      }
    }
    this.material.uniforms.resolution.value = innerHeight;
  }
  clear() {
    for (const p of this.particles) p.life = 0;
    for (const r of this.rings) {
      r.mesh.removeFromParent();
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
    }
    this.rings = [];
  }
}
