import * as T from "three";
export function addLandmarks(group, id, info) {
  const animated = group.userData.animated;
  const stone = new T.MeshStandardMaterial({
    color: info.stone,
    roughness: 0.9,
  });
  const glow = new T.MeshBasicMaterial({ color: info.accent });
  function add(g, m, x, y, z, scale = [1, 1, 1]) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.scale.set(...scale);
    o.receiveShadow = true;
    group.add(o);
    return o;
  }
  // Sculpted surrounding ridges: the central air corridor remains unobstructed.
  const ridge = new T.BufferGeometry(),
    positions = [],
    indices = [];
  const N = 96;
  for (let row = 0; row < 5; row++)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2,
        r = 52 + row * 15;
      const h =
        -8 +
        row * 2 +
        Math.sin(i * 0.67) * 3 +
        Math.sin(i * 1.73 + row) * 2 +
        (row === 2 ? 10 : 0);
      positions.push(Math.sin(a) * r, h, Math.cos(a) * r);
      if (row < 4 && i < N) {
        const k = row * (N + 1) + i;
        indices.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
      }
    }
  ridge.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  ridge.setIndex(indices);
  ridge.computeVertexNormals();
  add(ridge, stone, 0, 0, 0);
  if (id === "sky") {
    const waterfallMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { time: { value: 0 } },
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;uniform float time;void main(){float streak=pow(max(0.,sin(v.x*75.+sin(v.y*8.-time*2.))),5.);float a=sin(v.x*3.14159)*smoothstep(0.,.25,v.y)*.48;gl_FragColor=vec4(.55,.83,1.,a*(.3+streak));}",
    });
    for (const side of [-1, 1]) {
      const island = add(
        new T.IcosahedronGeometry(1, 1),
        stone,
        side * 31,
        -6,
        -28,
        [9, 8, 7],
      );
      for (let i = 0; i < 3; i++)
        add(
          new T.CylinderGeometry(1, 1, 1, 16),
          stone,
          side * 31 + (i - 1) * 3,
          3,
          -28,
          [0.5, 12, 0.5],
        );
      add(new T.BoxGeometry(1, 1, 1), stone, side * 31, 9, -28, [9, 0.8, 4]);
      add(new T.PlaneGeometry(4, 25, 8, 8), waterfallMat, side * 31, -16, -21);
    }
    animated.push({ material: waterfallMat });
  }
  if (id === "aurora") {
    const ice = new T.MeshStandardMaterial({
      color: 0x87adca,
      metalness: 0.25,
      roughness: 0.23,
    });
    for (let i = 0; i < 45; i++) {
      const a = i * 2.39996,
        r = 31 + (i % 5) * 4;
      const peak = add(
        new T.ConeGeometry(1, 1, 5),
        ice,
        Math.sin(a) * r,
        -3,
        Math.cos(a) * r,
        [2 + (i % 3), 10 + (i % 9), 2 + (i % 3)],
      );
      peak.rotation.z = Math.sin(i) * 0.25;
    }
    const curtain = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 } },
      vertexShader:
        "varying vec2 v;uniform float time;void main(){v=uv;vec3 p=position;p.z+=sin(p.x*.12+time*.2)*6.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
      fragmentShader:
        "varying vec2 v;uniform float time;void main(){float bands=pow(.5+.5*sin(v.x*100.+sin(v.x*19.+time*.3)*3.),2.);float fade=sin(v.y*3.14159);vec3 c=mix(vec3(.08,.85,.56),vec3(.6,.15,.95),v.y);gl_FragColor=vec4(c,bands*fade*.4);}",
    });
    for (let i = 0; i < 3; i++)
      add(
        new T.PlaneGeometry(180, 25, 100, 10),
        curtain,
        0,
        25 + i * 7,
        -65 - i * 10,
      );
    animated.push({ material: curtain });
    add(
      new T.CircleGeometry(140, 96),
      new T.MeshStandardMaterial({
        color: 0x33526c,
        metalness: 0.6,
        roughness: 0.25,
      }),
      0,
      -10,
      0,
    ).rotation.x = -Math.PI / 2;
  }
  if (id === "desert") {
    const sand = new T.MeshStandardMaterial({ color: 0xc99262, roughness: 1 });
    const dunes = new T.PlaneGeometry(260, 260, 90, 90),
      a = dunes.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        z = a.getY(i);
      a.setZ(
        i,
        Math.sin(x * 0.07 + Math.sin(z * 0.05)) * 3 +
          Math.sin(x * 0.18 + z * 0.09) * 1.4,
      );
    }
    dunes.computeVertexNormals();
    add(dunes, sand, 0, -10, 0).rotation.x = -Math.PI / 2;
    for (const side of [-1, 1]) {
      add(new T.BoxGeometry(18, 2, 12), stone, side * 34, -1, -39);
      for (let i = 0; i < 6; i++)
        for (const dz of [-4, 4])
          add(
            new T.CylinderGeometry(0.65, 0.85, 12, 16),
            stone,
            side * 34 + (i - 2.5) * 2.6,
            6,
            -39 + dz,
          );
      add(new T.ConeGeometry(13, 5, 4), stone, side * 34, 14, -39).rotation.y =
        Math.PI / 4;
      add(new T.TorusGeometry(4, 0.15, 8, 64), glow, side * 34, 7, -34);
    }
    add(
      new T.SphereGeometry(5, 32, 24),
      new T.MeshBasicMaterial({ color: 0xffcf8f }),
      -28,
      23,
      -100,
    );
    add(
      new T.SphereGeometry(4.6, 32, 24),
      new T.MeshBasicMaterial({ color: info.sky }),
      -27.5,
      23.4,
      -99,
    );
  }
  if (id === "forest") {
    // Hanging wisps and interlacing branches frame the lake, away from either duelist.
    const leaf = new T.MeshStandardMaterial({
      color: 0x3e7968,
      roughness: 0.9,
    });
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1,
        x = side * (23 + (i % 3) * 4),
        z = -35 + i * 6;
      const b = add(new T.CylinderGeometry(0.3, 0.7, 14, 9), stone, x, 5, z);
      b.rotation.z = side * 0.75;
      add(
        new T.IcosahedronGeometry(1, 2),
        leaf,
        x - side * 4,
        10,
        z,
        [5, 2, 4],
      );
    }
  }
  if (id === "volcano") {
    const magma = new T.MeshBasicMaterial({ color: 0xff842f });
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const vent = add(
        new T.ConeGeometry(0.65, 7 + (i % 3), 12),
        magma,
        side * (21 + i),
        -5,
        -35 + i * 7,
      );
      vent.rotation.z = side * 0.2;
    }
  }
}
