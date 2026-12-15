import { phrase } from "./music.mjs";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const { sin, cos, abs, min, max, sqrt, pow, atan2, hypot, floor, exp } = Math,
  pi = Math.PI,
  tau = 2 * pi;
const V = (...a) => new T.Vector3(...a),
  C = (c) => new T.Color(c),
  mix = T.MathUtils.lerp,
  clamp = T.MathUtils.clamp,
  S = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
let seed = 373762,
  rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  rr = (a, b) => mix(a, b, rand()),
  pick = (a) => a[floor(rand() * a.length)];
let time = 0,
  clock = { value: 0 },
  hero = { value: V() },
  mood = { value: 0 },
  capture = location.search.includes("capture"),
  mobile = matchMedia("(pointer:coarse)").matches && !capture;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(49, 1, 2.2, 410),
  renderer = new T.WebGLRenderer({
    powerPreference: "high-performance",
    antialias: false,
    preserveDrawingBuffer: capture,
  });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.background = C(0xffcc88);
scene.fog = new T.FogExp2(0xfde5ad, 0.021);
const sun = new T.DirectionalLight(0xffe6be, 3.8),
  fill = new T.HemisphereLight(0xd4eafa, 0x534358, 1.34);
sun.position.set(-49, 65, -80);
sun.target.position.set(0, 0, -36);
scene.add(sun, sun.target, fill);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(mobile ? 2048 : 4096);
Object.assign(sun.shadow.camera, {
  left: -52,
  right: 52,
  top: 51,
  bottom: -51,
  near: 1,
  far: 190,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.021;
sun.shadow.bias = -0.00013;
sun.shadow.autoUpdate = false;
sun.shadow.needsUpdate = true;
function group(parent = scene) {
  let g = new T.Group();
  parent.add(g);
  return g;
}
function mesh(g, m, p = scene) {
  let o = new T.Mesh(g, m);
  p.add(o);
  return o;
}
let data = new Uint8Array(512 ** 2);
for (let i = 0; i < data.length; i++) data[i] = rand() * 255;
const noise = new T.DataTexture(data, 512, 512, T.RedFormat);
noise.generateMipmaps = true;
noise.magFilter = T.LinearFilter;
noise.minFilter = T.LinearMipmapLinearFilter;
noise.wrapS = noise.wrapT = T.RepeatWrapping;
noise.anisotropy = 4;
noise.needsUpdate = true;
const U = { t: clock, player: hero, tex: { value: noise }, cave: mood };
const glsl = `uniform float t,cave;uniform vec3 player;uniform sampler2D tex;
float n(vec2 a){return texture2D(tex,a/512.).r;}
float f(vec2 a){return n(a)*.525+n(2.07*a)*.26+n(4.21*a)*.14+n(8.64*a)*.075;}
`;
function custom(body, extra = {}, pre = "") {
  return new T.ShaderMaterial({
    uniforms: { ...U, ...extra },
    side: T.DoubleSide,
    vertexShader: `varying vec3 wp,N; varying vec2 st;
void main(){wp=(modelMatrix*vec4(position,1.)).xyz;N=normalize(mat3(modelMatrix)*normal);st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader:
      glsl +
      `varying vec3 wp,N;varying vec2 st;` +
      pre +
      `
void main(){vec3 c;float alpha=1.;vec3 view=normalize(cameraPosition-wp);` +
      body +
      `
gl_FragColor=vec4(c,alpha);
#include <colorspace_fragment>
}`,
  });
}
const sky = mesh(
  new T.SphereGeometry(288, 48, 32),
  custom(`
vec3 d=-view;float h=max(.01,d.y);float a=length(d-normalize(vec3(-.32,.245,-1.)));
vec2 q=d.xz/(h+.13)*vec2(4.,8.)+vec2(.004*t,0.);
float clouds=smoothstep(.43,.69,f(q));
c=mix(vec3(1.,.51,.21),vec3(.09,.34,.53),smoothstep(.0,.68,h));
c=mix(c,vec3(1.,.73,.46),clouds*.65);
c+=vec3(1.,.66,.25)*(.137/(a+.049)+3.6*(1.-smoothstep(.068,.071,a)));
`),
);
sky.material.depthWrite = false;
sky.renderOrder = -10;
const materials = {};
function mat(kind = "base") {
  if (materials[kind]) return materials[kind];
  const m = new T.MeshStandardMaterial({
    roughness:
      { gold: 0.26, wet: 0.28, fruit: 0.34, eye: 0.16, silk: 0.59 }[kind] ||
      0.79,
    metalness: kind === "gold" ? 0.5 : 0.0,
    side: T.DoubleSide,
    vertexColors: ["leaf", "grass", "petal", "soil"].includes(kind),
  });
  m.customProgramCacheKey = () => kind;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    let vs = `vec4 v4=vec4(transformed,1.);
#ifdef USE_INSTANCING
v4=instanceMatrix*v4;
#endif
vec4 ww=modelMatrix*v4;
wd=ww.xyz;localP=position;st=uv;
`;
    if (["leaf", "grass", "petal"].includes(kind)) {
      vs += `float gust=.73*sin(t*1.35+wd.x*.87+wd.z*.63)+.25*sin(t*2.9-wd.z*1.32);
float a=pow(clamp(st.y,0.,1.),2.);
wd.xz+=a*vec2(.082,.045)*gust;`;
      if (kind === "grass")
        vs += `vec2 v=wd.xz-player.xz;float cr=1.-smoothstep(.35,1.03,length(v));wd.xz+=v*cr*a*.89;wd.y-=.31*cr*a;`;
    }
    const vars = "varying vec3 wd,localP;varying vec2 st;\n";
    sh.vertexShader =
      "uniform float t;uniform vec3 player;" +
      vars +
      sh.vertexShader.replace(
        "#include <project_vertex>",
        vs +
          "vec4 mvPosition=viewMatrix*vec4(wd,1.);gl_Position=projectionMatrix*mvPosition;",
      );
    let color = `vec2 grain=wd.xz+wd.y*vec2(.61,.97);float detail=1.-smoothstep(6.,21.,distance(wd,cameraPosition));`;
    let light = "",
      normal = "";
    if (kind === "soil") {
      color += `vec2 shadowdir=wd.xz-player.xz;float dist=length(shadowdir*vec2(1.33,.59));
diffuseColor.rgb*=.094+.906*smoothstep(.22,1.31,dist);
float earth=f(wd.xz*1.43),speck=f(wd.xz*14.);float damp=smoothstep(.39,.66,earth+.11*speck);
diffuseColor.rgb*=mix(1.34,.62,damp)*(.23+1.09*speck+.22*n(grain*80.));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.094,.128,.018),smoothstep(.56,.76,f(wd.xz*3.1))*.6);
`;
      normal += `roughnessFactor=mix(.92,.31,damp);
vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
vec3 tx=cross(dy,normal),ty=cross(normal,dx);
float det=dot(dx,tx);float bump=.021*speck+.002*n(wd.xz*60.);
normal=normalize(normal+sign(det)*(tx*dFdx(bump)+ty*dFdy(bump))/max(.000001,abs(det)));
`;
    } else if (kind === "leaf" || kind === "grass" || kind === "petal") {
      color += `float mid=abs(st.x-.5);
float vein=abs(fract(st.y*10.-mid*3.7+.23*sin(st.y*7.))-.5);
diffuseColor.rgb*=.53+.42*f(grain*10.)+.14*n(grain*72.)+.33*(1.-smoothstep(.002,.016,mid))+.24*(1.-smoothstep(.0,.039,vein))*(1.-mid*1.8);
`;
      light += `outgoingLight+=diffuseColor.rgb*vec3(.28,.27,.12)*(.31+.83*st.y)*(1.-cave*.84);
outgoingLight+=vec3(.146,.139,.028)*pow(st.y,4.)*max(0.,dot(normalize(wd-cameraPosition),normalize(vec3(-.4,.42,-.8))))*(1.-cave);`;
    } else if (kind === "wood") {
      color += `vec2 a=vec2(wd.x*.84,wd.z*17.+wd.y*14.);a.y+=3.*f(a*vec2(.69,.17));
diffuseColor.rgb*=.68+.54*n(a)+.21*sin(a.y*3.)+.18*n(grain*40.);`;
    } else if (kind === "silk") {
      color += `diffuseColor.rgb*=.91+.09*sin(st.y*306.+sin(st.x*232.))+.08*sin(st.x*211.);`;
    } else if (kind === "fruit") {
      color += `diffuseColor.rgb*=.46+.61*f(localP.xy*12.)+.23*n(localP.xy*84.);diffuseColor.rgb+=vec3(.27,.057,.003)*smoothstep(.65,.94,st.y);`;
      light += `outgoingLight+=diffuseColor.rgb*vec3(.16,.07,.036);`;
    } else if (kind !== "eye") {
      color += `diffuseColor.rgb*=.81+.28*f(grain*2.17)+.105*n(grain*60.);`;
    }
    if (kind === "gold")
      light += `outgoingLight+=diffuseColor.rgb*(.18+1.7*pow(max(0.,dot(reflect(-vv,nn),normalize(vec3(-.4,.64,.41)))),12.)+.39*smoothstep(.47,.74,nn.y));`;
    if (kind === "pip" || kind === "silk")
      light += `outgoingLight+=diffuseColor.rgb*vec3(.09,.13,.14)+rim*vec3(.19,.16,.07);`;
    if (kind === "eye")
      light += `outgoingLight+=vec3(.135,.21,.239)*smoothstep(.17,.61,nn.y)+.11*rim;`;
    sh.fragmentShader =
      glsl +
      vars +
      sh.fragmentShader
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n" + color,
        )
        .replace(
          "#include <normal_fragment_maps>",
          "#include <normal_fragment_maps>\n" + normal,
        )
        .replace(
          "#include <opaque_fragment>",
          `
vec3 vv=normalize(cameraPosition-wd);vec3 nn=inverseTransformDirection(normal,viewMatrix);
float rim=pow(1.-clamp(dot(nn,vv),0.,1.),3.);
float lightEdge=max(0.,dot(nn,normalize(vec3(-.4,.5,-.7))));
outgoingLight*=.45+.53*smoothstep(-.86,.48,nn.y)+.21*max(0.,dot(nn,vec3(.69,.46,.54)));
outgoingLight+=diffuseColor.rgb*vec3(.89,.97,1.)*pow(max(0.,dot(nn,normalize(vec3(.74,.59,.56)))),2.)*.43;
outgoingLight+=rim*vec3(.94,.57,.23)*(.1+lightEdge)*(1.-cave*.72);
` +
            light +
            "\n#include <opaque_fragment>",
        );
  };
  return (materials[kind] = m);
}
const geo = {
  ball: new T.SphereGeometry(1, 20, 14),
  fine: new T.SphereGeometry(1, 40, 28),
  bud: new T.IcosahedronGeometry(1, 1),
  grain: new T.IcosahedronGeometry(1, 0),
  rock: new T.DodecahedronGeometry(1, 1),
  box: new T.BoxGeometry(),
  round: new RoundedBoxGeometry(1, 1, 1, 2, 0.14),
  rod: new T.CylinderGeometry(1, 1, 1, 20),
  cone: new T.ConeGeometry(1, 1, 16),
  ring: new T.TorusGeometry(1, 0.079, 8, 36),
  wire: new T.TorusGeometry(1, 0.028, 6, 40),
};
let batches = new Map(),
  tmp = new T.Object3D();
function obj(
  shape,
  color,
  x,
  y,
  z,
  w = 1,
  h = w,
  d = w,
  kind = "base",
  parent = null,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  let g = typeof shape === "string" ? geo[shape] : shape;
  let m = typeof kind === "string" ? mat(kind) : kind;
  if (parent) {
    let o = mesh(g, m.clone(), parent);
    o.material.onBeforeCompile = m.onBeforeCompile;
    o.material.customProgramCacheKey = m.customProgramCacheKey;
    o.material.color?.set(color);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.set(rx, ry, rz, "YXZ");
    return o;
  }
  tmp.position.set(x, y, z);
  tmp.scale.set(w, h, d);
  tmp.rotation.set(rx, ry, rz, "YXZ");
  tmp.updateMatrix();
  let id = g.uuid + m.uuid;
  if (!batches.has(id)) batches.set(id, { g, m, ls: [] });
  batches.get(id).ls.push([tmp.matrix.clone(), C(color)]);
}
function flush(parent = scene, shadow = true) {
  for (let { g, m, ls } of batches.values()) {
    let inst = new T.InstancedMesh(g, m, ls.length);
    ls.forEach(([a, b], i) => {
      inst.setMatrixAt(i, a);
      inst.setColorAt(i, b);
    });
    inst.receiveShadow = true;
    inst.castShadow = shadow;
    parent.add(inst);
  }
  batches.clear();
}
function tube(points, r, c, kind = "base", parent = scene, res = 18) {
  let g = new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((p) => (Array.isArray(p) ? V(...p) : p))),
    res,
    r,
    7,
    false,
  );
  let o = obj(g, c, 0, 0, 0, 1, 1, 1, kind, parent);
  o.receiveShadow = true;
  o.castShadow = parent === scene;
  return o;
}
function rod(a, b, r, c, kind = "base", parent = null, shape = "rod") {
  const vec = b.clone().sub(a),
    mid = a.clone().lerp(b, 0.5),
    rot = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(
        V(0, 1, 0),
        vec.clone().normalize(),
      ),
      "YXZ",
    );
  return obj(
    shape,
    c,
    ...mid.toArray(),
    r,
    vec.length(),
    r,
    kind,
    parent,
    ...rot.toArray().slice(0, 3),
  );
}
const path = (s) => 1.9 * sin(s * 0.156) + 0.66 * sin(s * 0.33);
const river = (s) => s > 28 && s < 43;
const H = (u, s) => {
  let bank = S(25.7, 28, s) * (1 - S(43, 45.3, s)),
    h =
      0.137 * sin(u * 1.33 + s * 0.77) +
      0.12 * sin(u * 0.81 - s * 1.2) +
      0.066 * cos(s * 2.19) +
      0.05 * sin(u * 3.6 + s * 1.8);
  h *= 0.44 + 0.56 * S(1.8, 5, abs(u));
  h -= S(58.7, 60, s) * (1 - S(75, 76, s)) * S(1.46, 2.15, abs(u)) * 3.4;
  h +=
    (0.43 + 0.58 * sin(0.24 * s - u * 0.47) + 0.52 * cos(u * 0.78 + s * 0.61)) *
    S(2, 7, abs(u));
  return mix(h, -1.24 + 0.17 * cos(u * 0.9 + s * 0.61), bank);
};
const P = (u, y, s) => V(u + path(s), y, -s),
  floorAt = (u, s, y = 0) => P(u, H(u, s) + y, s);
function surface(nx, ny, fn) {
  let p = [],
    indices = [],
    uv = [],
    colors = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      let a = i / nx,
        b = j / ny,
        [v, c] = fn(a, b);
      p.push(...v.toArray());
      uv.push(a, b);
      colors.push(...C(c || 0xffffff).toArray());
      let k = j * (nx + 1) + i;
      if (i < nx && j < ny)
        indices.push(k, k + 1, k + nx + 1, k + nx + 1, k + 1, k + nx + 2);
    }
  let g = new T.BufferGeometry();
  for (let [n, a, size] of [
    ["position", p, 3],
    ["color", colors, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(n, new T.Float32BufferAttribute(a, size));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

geo.leaf = surface(12, 26, (a, b) => {
  let x = a * 2 - 1,
    w = sin(b * pi) ** 0.77 * (0.98 + 0.042 * cos(b * 68));
  return [
    V(
      x * w,
      0.19 * sin(b * pi) -
        0.19 * b * b +
        0.18 * x * x * w +
        0.047 * cos(b * 32) * x * w,
      -b,
    ),
    C(0x668645).lerp(C(0xe4f7ae), b),
  ];
});
geo.grass = surface(1, 4, (a, b) => [
  V((a - 0.5) * (1 - b ** 2), b - 0.117 * b * b, b * b * 0.43),
  C(0x3c5635).lerp(C(0xfff89e), b),
]);
geo.petal = surface(5, 9, (a, b) => [
  V(
    (a * 2 - 1) * sin(pi * b) ** 0.6,
    0.24 * b * b + 0.17 * (2 * a - 1) ** 2 * sin(pi * b),
    -b,
  ),
  C(0xe58749).lerp(C(0xfff7f1), S(0, 0.66, b)),
]);
function leafAt(pos, w, l, heading, rise, c = 0x70ba38, rich = false) {
  if (!rich) {
    obj("leaf", c, ...pos.toArray(), w, w, l, "leaf", null, rise, heading);
    return;
  }
  flush();
  let o = group();
  o.position.copy(pos);
  o.rotation.set(rise, heading, 0, "YXZ");
  obj("leaf", c, 0, 0, 0, w, w, l, "leaf");
  const sample = (x, b) =>
    V(
      w * x * sin(b * pi) ** 0.77,
      w *
        (0.19 * sin(b * pi) -
          0.19 * b * b +
          0.18 * x * x * sin(b * pi) ** 0.77 +
          0.047 * cos(b * 32) * x * sin(b * pi) ** 0.77) +
        0.013,
      -l * b,
    );
  for (let k = 0; k < 11; k++)
    rod(
      sample(0, k / 11),
      sample(0, (k + 1) / 11),
      0.017 * w * (1 - 0.061 * k),
      0xb2d865,
      "base",
    );
  for (let k = 1; k <= 8; k++)
    for (let d of [-1, 1]) {
      let b = k * 0.094;
      for (let j = 0; j < 4; j++)
        rod(
          sample(d * j * 0.218, b + j * 0.042),
          sample(d * (j + 1) * 0.218, b + (j + 1) * 0.042),
          0.0064 * w,
          0xacc956,
        );
    }
  for (let j = 0; j < 10; j++) {
    let p = sample(rr(-0.78, 0.78), rr(0.13, 0.93)),
      r = rr(0.012, 0.068) * w;
    obj("ball", 0x9edbc5, p.x, p.y + r * 0.52, p.z, r, r * 0.75, r, "wet");
    obj(
      "bud",
      0xfffbea,
      p.x - r * 0.36,
      p.y + r * 1.04,
      p.z + r * 0.38,
      0.24 * r,
      0.122 * r,
      0.23 * r,
      "eye",
    );
  }
  flush(o);
  return o;
}
const dirt = surface(208, 520, (a, b) => {
  let u = (a - 0.5) * 68,
    s = b * 116 - 19;
  let grass = S(1.34, 3.98, abs(u) + 0.63 * sin(s * 2.7 + u) + 0.17 * rand());
  let color = C(0x825232)
    .lerp(C(0x485d19), grass)
    .multiplyScalar(rr(0.74, 1.15));
  if (river(s)) color = C(0x699888);
  return [floorAt(u, s), color];
});
const ground = mesh(dirt, mat("soil"));
ground.receiveShadow = true;
let glowCanvas = document.createElement("canvas");
glowCanvas.width = glowCanvas.height = 128;
let cx = glowCanvas.getContext("2d"),
  rad = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
for (let [x, v] of [
  [0, "#fff"],
  [0.11, "#ffffff78"],
  [0.38, "#ffffff24"],
  [0.72, "#ffffff09"],
  [1, "#ffffff00"],
])
  rad.addColorStop(x, v);
cx.fillStyle = rad;
cx.fillRect(0, 0, 128, 128);
const radial = new T.CanvasTexture(glowCanvas);
function halo(parent, pos, color, w, opacity = 0.61) {
  let o = new T.Sprite(
    new T.SpriteMaterial({
      map: radial,
      color,
      transparent: true,
      opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  o.position.copy(pos);
  o.scale.setScalar(w);
  parent.add(o);
  return o;
}
function shade(parent, w, d) {
  let m = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.87,
    depthWrite: false,
    color: 0x10040a,
    map: radial,
  });
  let o = mesh(new T.PlaneGeometry(w, d), m, parent);
  o.rotation.x = -pi / 2;
  return o;
}
function daisy(p, size, col = 0xfff7ec) {
  let h = 1.96 * size;
  rod(p, p.clone().add(V(0, h, 0)), size * 0.039, 0x608531);
  for (let i = 0; i < 11; i++)
    obj(
      "petal",
      col,
      p.x,
      p.y + h,
      p.z,
      size * 0.22,
      size * 0.82,
      size * 0.9,
      "petal",
      null,
      rr(-0.23, 0.1),
      (tau * i) / 11,
    );
  obj(
    "bud",
    0xffac20,
    p.x,
    p.y + h + 0.082 * size,
    p.z,
    size * 0.31,
    size * 0.21,
    size * 0.31,
  );
  for (let i = 0; i < 9; i++)
    obj(
      "grain",
      0xffcb37,
      p.x + 0.21 * size * cos(i * 0.698),
      p.y + h + 0.199 * size,
      p.z + 0.21 * size * sin(i * 0.698),
      size * 0.077,
    );
}
for (let zone = -1; zone < 10; zone++) {
  for (let j = 0; j < (mobile ? 1070 : 1680); j++) {
    let s = zone * 9 + rand() * 9,
      u = pick([-1, 1]) * rr(1.44, 15.4);
    if ((s > 26.9 && s < 44) || abs(u) < 2.06 + 0.51 * sin(s * 1.16 + u * 0.44))
      continue;
    let herbage = S(1.65, 5, abs(u)),
      h =
        rr(0.39, 1.36) *
        (0.65 + 0.57 * herbage) *
        (0.86 + 0.21 * sin(s * 2.42 + u));
    let col = pick([0x90ad2f, 0x659731, 0xbcd643, 0x3e9b38, 0x649720]);
    for (let k = 0; k < 7; k++) {
      let a = u + rr(-0.18, 0.18),
        b = s + rr(-0.16, 0.16);
      obj(
        "grass",
        col,
        ...floorAt(a, b, -0.032).toArray(),
        rr(0.047, 0.14),
        h * rr(0.55, 1.5),
        h * rr(0.5, 1.36),
        "grass",
        null,
        rr(-0.16, 0.33),
        rr(0, tau),
        rr(-0.24, 0.24),
      );
    }
    if (j % 13 === 0) {
      let p = floorAt(u, s);
      for (let k = 0; k < 6; k++)
        leafAt(
          p,
          h * 0.29,
          h * rr(0.46, 1.22),
          k * 1.05,
          rr(0.29, 1.17),
          pick([0x619c36, 0x399a3a, 0x68ad33]),
        );
    }
    if (j % 51 === 0 && abs(u) < 10)
      daisy(
        floorAt(u, s),
        rr(0.29, 0.83),
        pick([0xfffaf0, 0xffdb51, 0xef88a7, 0xb8a5ff]),
      );
  }
  flush(scene, false);
  for (let i = 0; i < 1450; i++) {
    let s = zone * 9 + 9 * rand(),
      u = rr(-10, 10),
      r = 0.012 + rand() ** 3 * (abs(u) > 2 ? 0.37 : 0.11);
    if (river(s)) r *= 2.6;
    let p = floorAt(u, s, -r * 0.19);
    obj(
      "rock",
      pick([0x835139, 0x945836, 0x3d2928, 0x877466, 0xc6894a, 0x42332a]),
      ...p.toArray(),
      r * 1.46,
      r * 0.76,
      r,
      river(s) ? "wet" : "base",
      null,
      rand(),
      rand() * pi,
    );
    if (i % 14 === 0 && !river(s))
      obj(
        "petal",
        pick([0xd79431, 0xc96633, 0xea985a, 0xb49b2c]),
        ...floorAt(u, s, 0.016).toArray(),
        rr(0.052, 0.126),
        0.094,
        rr(0.15, 0.43),
        "petal",
        null,
        0,
        rand() * tau,
      );
  }
  for (let i = 0; i < 68; i++) {
    let u = rr(-8, 8),
      s = zone * 9 + 9 * rand(),
      p = floorAt(u, s);
    if (river(s)) continue;
    let end = floorAt(u + rr(-0.85, 0.85), s + rr(0.12, 0.87));
    rod(p, end, rr(0.011, 0.042), 0x542919, "wood");
  }
  flush(scene, false);
}
const glint = new T.MeshBasicMaterial({
  color: C(0xfff6dc).multiplyScalar(2.23),
});
function berry(u, s, y, r, ripe = 1) {
  let root = group();
  root.position.copy(P(u, y, s));
  root.rotation.set(0.113 * sin(s), s * 0.32, 0.24 * cos(s));
  root.scale.setScalar(r);
  let rows = 11,
    seeds = [];
  function coord(angle, v, depth = 0) {
    let R =
      sin(v * pi) ** 0.76 *
      (0.69 + 0.66 * v) *
      (1 + 0.024 * cos(angle * 5 + v));
    return V(
      (R - depth) * cos(angle),
      (v - 0.5) * 2.46,
      (R - depth) * sin(angle),
    );
  }
  for (let j = 0; j < rows; j++) {
    let v = 0.078 + j * 0.082,
      m = Math.round(24 * sin(pi * v) ** 0.76 * (0.77 + 0.44 * v));
    for (let k = 0; k < m; k++) {
      let a = (tau * (k + 0.5 * (j % 2))) / m + 0.026 * sin(j * 4 + k * 3);
      seeds.push({ a, v: v + 0.007 * sin(k * 7.23 + j), m, j });
    }
  }
  let fruit = surface(152, 108, (a, b) => {
    let inside = 0;
    for (let q of seeds) {
      if (abs(b - q.v) > 0.069) continue;
      let delta = abs(q.a - a * tau),
        dx = (min(delta, tau - delta) * q.m) / tau;
      if (abs(dx) > 0.55) continue;
      let d = dx ** 2 + ((q.v - b) * 10.15) ** 2;
      inside += 0.072 * exp(-16 * d) - 0.013 * exp(-4 * d);
    }
    return [coord(a * tau, b, inside)];
  });
  fruit.computeVertexNormals();
  let skin = mesh(fruit, mat("fruit").clone(), root);
  skin.material.onBeforeCompile = mat("fruit").onBeforeCompile;
  skin.material.customProgramCacheKey = () => "fruit";
  skin.material.color = C(0xb2c444).lerp(C(0xff1623), ripe);
  skin.castShadow = skin.receiveShadow = true;
  for (let q of seeds) {
    let p = coord(q.a, q.v, 0.036);
    obj(
      "ball",
      0xffbf55,
      ...p.toArray(),
      0.018,
      0.046,
      0.026,
      "wet",
      null,
      0,
      -q.a,
      (q.v - 0.52) * 1.76,
    );
  }
  for (let k = 0; k < 10; k++)
    leafAt(V(0, 1.16, 0), 0.22, 0.96, k * 0.628, rr(-0.47, 0.16), 0x539539);
  for (let k = 0; k < 54; k++) {
    let a = rr(0, tau),
      b = rr(0.25, 0.78),
      p = coord(a, b, -0.012),
      d = rr(0.009, 0.051);
    obj("ball", 0xd95537, ...p.toArray(), d, d * 1.21, d, "wet");
    obj(
      "bud",
      0xffecd4,
      p.x + d * cos(a) * 0.89,
      p.y + d * 0.54,
      p.z + d * sin(a) * 0.89,
      d * 0.22,
      d * 0.24,
      d * 0.22,
    );
  }
  flush(root);
  let top = P(u, y + r * 1.07, s);
  tube(
    [
      top,
      top.clone().add(V(0.6, 2.4, 0.4)),
      floorAt(u + Math.sign(u) * 3.1, s + 1, 8.7),
      floorAt(u + Math.sign(u) * 5, s + 3),
    ],
    r * 0.067,
    0x578632,
  );
}
berry(-3.76, 3.41, 3.55, 2.38);
berry(4.86, 8.5, 2.93, 2.19);
berry(-5.4, 14, 2.33, 1.64);
berry(5.2, 19, 3.71, 2.06, 0.7);
for (let i = 0; i < 18; i++) {
  let u = (i % 2 ? 1 : -1) * rr(6.6, 14),
    s = rr(-7, 25);
  obj(
    "ball",
    pick([0xf93416, 0xd51326, 0xff6435]),
    ...floorAt(u, s, 2.17).toArray(),
    1.72,
    2.35,
    1.62,
    "fruit",
  );
}
flush();
function canopy(u, s, h, scale) {
  let base = floorAt(u, s),
    tip = P(u * 0.75, h, s);
  tube(
    [base, base.clone().add(V(-0.5, 2.9, 0.61)), tip],
    0.108 * scale,
    0x658327,
  );
  for (let k = 0; k < 6; k++) {
    let a = k * 1.047 + s;
    leafAt(
      tip,
      scale * rr(1.2, 1.87),
      scale * rr(2.6, 4.41),
      a,
      rr(-0.19, 0.52),
      pick([0x68932b, 0x628c22, 0x4e8d2c, 0x8db332]),
      k % 3 === 0,
    );
  }
}
for (let i = 0; i < 18; i++)
  canopy(
    (i % 2 ? 1 : -1) * rr(7.7, 15),
    rr(-6, 29),
    rr(5.4, 10.43),
    rr(1, 1.85),
  );
canopy(-6.3, 1.4, 7.92, 1.49);
for (let i = 0; i < 118; i++) {
  let s = rr(-9, 92),
    u = (i % 2 ? 1 : -1) * rr(13, 23);
  if (river(s)) continue;
  let p = floorAt(u, s);
  for (let k = 0; k < 7; k++)
    leafAt(
      p,
      rr(0.95, 3.53),
      rr(6.52, 16),
      k * 0.91,
      rr(0.57, 1.58),
      pick([0x267d29, 0x3c7631, 0x76a849, 0x468d36]),
    );
}
flush();

const pip = group(),
  head = group(pip),
  pack = group(pip),
  body = [],
  legs = [],
  pupils = [],
  antennas = [],
  trail = [];
const pine = 0x789932,
  melon = 0xb9dc4a,
  cream = 0xffe6a1,
  ginger = 0xae260e,
  gold = 0xfab445,
  leather = 0x492c21,
  ink = 0x160f1c;
function detail(
  parent,
  g,
  c,
  x,
  y,
  z,
  w,
  h = w,
  d = w,
  m = "pip",
  rx = 0,
  ry = 0,
  rz = 0,
) {
  return obj(g, c, x, y, z, w, h, d, m, parent, rx, ry, rz);
}
function fur(parent, center, rad, n) {
  for (let i = 0; i < n; i++) {
    let a = rand() * tau,
      b = rr(-0.6, 0.89),
      r = sqrt(1 - b * b),
      dir = V(r * cos(a), b, r * sin(a));
    let p = dir.clone().multiply(rad).add(center);
    if (parent === head && dir.z < -0.21) continue;
    rod(
      p,
      p.clone().addScaledVector(dir, rr(0.017, 0.048)),
      0.0033,
      0xeed465,
      "silk",
      null,
      "cone",
    );
  }
  flush(parent, false);
}

// Flight leathers and a hinged pair of petrol-blue goggles.
const hide = 0x39211b,
  oxide = 0x9f3515,
  trim = 0xd69c54,
  slate = 0x223337;
detail(head, "fine", 0x619537, 0, 0, 0, 0.659, 0.585, 0.623);
detail(head, "fine", 0xb1a55c, 0, -0.224, -0.291, 0.511, 0.327, 0.352);
detail(head, "fine", hide, 0, 0.17, 0.044, 0.712, 0.527, 0.689, "silk");
detail(head, "fine", 0x56352a, 0, 0.251, 0.059, 0.695, 0.461, 0.679, "silk");
detail(
  head,
  "ring",
  0x251919,
  0,
  0.195,
  0.037,
  0.695,
  0.673,
  0.97,
  "base",
  pi / 2,
);
detail(head, "ring", trim, 0, 0.24, 0.036, 0.679, 0.651, 0.214, "gold", pi / 2);
detail(
  head,
  "fine",
  hide,
  0,
  0.279,
  -0.545,
  0.606,
  0.066,
  0.312,
  "silk",
  -0.095,
);
detail(
  head,
  "fine",
  0x80502e,
  0,
  0.313,
  -0.529,
  0.581,
  0.04,
  0.3,
  "silk",
  -0.095,
);
for (let d of [-1, 1]) {
  tube(
    Array.from({ length: 18 }, (_, j) => [
      d * 0.222,
      0.201 + 0.486 * sin((j * pi) / 17),
      0.042 + 0.64 * cos((j * pi) / 17),
    ]),
    0.024,
    0x231610,
    "base",
    head,
  );
  for (let j = 0; j < 20; j++) {
    let q = (j * pi) / 19;
    obj(
      "ball",
      0xbb8b58,
      d * 0.252,
      0.2 + 0.482 * sin(q),
      0.044 + 0.645 * cos(q),
      0.009,
      0.013,
      0.024,
      "silk",
      null,
      -q,
    );
  }
  detail(
    head,
    "fine",
    hide,
    d * 0.603,
    -0.007,
    0.085,
    0.124,
    0.31,
    0.261,
    "silk",
    -0.29,
  );
  detail(
    head,
    "rod",
    0x191f20,
    d * 0.683,
    0.004,
    0.063,
    0.193,
    0.112,
    0.193,
    "gold",
    0,
    0,
    pi / 2,
  );
  detail(
    head,
    "rod",
    trim,
    d * 0.742,
    0.004,
    0.063,
    0.144,
    0.041,
    0.144,
    "gold",
    0,
    0,
    pi / 2,
  );
  detail(
    head,
    "rod",
    slate,
    d * 0.767,
    0.004,
    0.063,
    0.108,
    0.022,
    0.108,
    "gold",
    0,
    0,
    pi / 2,
  );
  for (let j = -1; j < 2; j++)
    detail(
      head,
      "box",
      trim,
      d * 0.781,
      0.004 + 0.043 * j,
      0.063,
      0.018,
      0.014,
      0.134,
      "gold",
      0.2,
    );
  let eye = group(head);
  eye.position.set(0.252 * d, 0.037, -0.533);
  eye.rotation.y = -d * 0.401;
  detail(eye, "fine", 0x150f0e, 0, 0, 0.017, 0.278, 0.235, 0.133, "silk");
  detail(eye, "ring", 0x945522, 0, 0, -0.091, 0.251, 0.214, 0.467, "gold");
  detail(eye, "ring", 0xffc46a, 0, 0, -0.126, 0.238, 0.201, 0.232, "gold");
  detail(eye, "fine", 0x081d26, 0, 0, -0.094, 0.235, 0.196, 0.091, "eye");
  let iris = group(eye);
  pupils.push(iris);
  detail(
    iris,
    "fine",
    0x1d6260,
    -d * 0.034,
    -0.014,
    -0.156,
    0.159,
    0.148,
    0.053,
    "eye",
  );
  detail(
    iris,
    "ring",
    0xa5cc91,
    -d * 0.034,
    -0.014,
    -0.192,
    0.118,
    0.123,
    0.082,
    "gold",
  );
  for (let k = 0; k < 32; k++) {
    let a = (k * tau) / 32;
    obj(
      "ball",
      k % 3 ? 0x48a998 : 0xc2ec97,
      -d * 0.034 + 0.102 * cos(a),
      -0.014 + 0.102 * sin(a),
      -0.203,
      0.019,
      0.004,
      0.003,
      "eye",
      null,
      0,
      0,
      a,
    );
  }
  flush(iris, false);
  detail(
    iris,
    "fine",
    0x030711,
    -d * 0.029,
    -0.006,
    -0.206,
    0.089,
    0.111,
    0.022,
    "eye",
  );
  detail(
    iris,
    "ball",
    0xfff4c8,
    -0.056,
    0.063,
    -0.233,
    0.035,
    0.038,
    0.007,
    glint,
  );
  detail(
    iris,
    "ball",
    0xbbefff,
    0.022,
    0.029,
    -0.233,
    0.011,
    0.012,
    0.005,
    glint,
  );
  tube(
    [
      [-0.17, 0.085, -0.165],
      [-0.103, 0.139, -0.161],
      [-0.023, 0.154, -0.148],
    ],
    0.009,
    0xffdb9f,
    "gold",
    eye,
  );
  for (let j = 0; j < 8; j++) {
    let a = (tau * j) / 8;
    detail(
      eye,
      "ball",
      0x39231d,
      0.25 * cos(a),
      0.214 * sin(a),
      -0.134,
      0.016,
      0.016,
      0.013,
      "gold",
    );
  }
  tube(
    [
      [0.079 * d, 0.188, -0.726],
      [0.228 * d, 0.241, -0.712],
      [0.48 * d, 0.302, -0.537],
    ],
    0.046,
    0x311b13,
    "base",
    head,
  );
  for (let j = 0; j < 3; j++)
    detail(
      head,
      "ball",
      0x28422c,
      d * (0.441 + 0.046 * j),
      -0.17 + 0.014 * j,
      -0.424 + j * 0.048,
      0.028,
      0.023,
      0.032,
    );
  let horn = group(head);
  horn.position.set(0.244 * d, 0.552, -0.049);
  antennas.push(horn);
  tube(
    [
      [0, 0, 0],
      [0.122 * d, 0.337, 0.019],
      [0.287 * d, 0.529, 0.136],
    ],
    0.03,
    0x231e14,
    "pip",
    horn,
  );
  detail(
    horn,
    "rod",
    0xd89540,
    0,
    0.098,
    0,
    0.073,
    0.182,
    0.073,
    "gold",
    0,
    0,
    -d * 0.24,
  );
  detail(
    horn,
    "ball",
    slate,
    0.287 * d,
    0.529,
    0.136,
    0.083,
    0.119,
    0.084,
    "gold",
    0.27,
    0,
    -d * 0.63,
  );
  detail(
    horn,
    "ring",
    0xe09139,
    0.287 * d,
    0.529,
    0.136,
    0.084,
    0.085,
    0.176,
    "gold",
    pi / 2,
    0,
    -d * 0.63,
  );
}
tube(
  [
    [-0.097, 0.033, -0.711],
    [0, 0.055, -0.739],
    [0.097, 0.033, -0.711],
  ],
  0.032,
  trim,
  "gold",
  head,
);
tube(
  [
    [-0.129, -0.266, -0.63],
    [0, -0.249, -0.639],
    [0.127, -0.252, -0.633],
  ],
  0.016,
  0x231e17,
  "base",
  head,
);
for (let j = 0; j < 3; j++)
  tube(
    [
      [0.214 + j * 0.041, -0.196, -0.588 + j * 0.026],
      [0.143 + j * 0.041, -0.324, -0.599 + j * 0.026],
    ],
    0.008,
    0x674326,
    "base",
    head,
  );
flush(head, false);

fur(head, V(), V(0.673, 0.65, 0.638), 330);
for (let i = 0; i < 8; i++) {
  let g = group(pip),
    r = [0.44, 0.448, 0.461, 0.46, 0.441, 0.392, 0.336, 0.263][i];
  body.push(g);
  detail(
    g,
    "ball",
    C(0x739835).lerp(C(0x304c36), i / 9),
    0,
    0,
    0,
    r,
    r * 0.936,
    r * 0.87,
  );
  detail(g, "ball", 0xb69b4e, 0, -0.153, 0, r * 0.862, r * 0.683, r * 0.804);
  for (let j of [-1, 1]) {
    detail(
      g,
      "ball",
      0x273c2c,
      r * 0.894 * j,
      r * 0.235,
      0.022,
      r * 0.126,
      r * 0.159,
      r * 0.17,
    );
    detail(
      g,
      "ball",
      0xd1973a,
      r * 0.993 * j,
      r * 0.245,
      0.021,
      r * 0.05,
      r * 0.087,
      r * 0.089,
    );
  }
  if (i >= 3) {
    detail(
      g,
      "ring",
      i === 3 || i === 6 ? 0xbe8644 : 0x263936,
      0,
      0.002,
      0,
      r * 0.98,
      r * 0.932,
      0.54,
      "gold",
    );
    detail(
      g,
      "fine",
      i === 4 ? 0x46523a : 0x2d443a,
      0,
      r * 0.662,
      0.0,
      r * 0.774,
      r * 0.399,
      r * 0.739,
      "silk",
    );
  }
  if (i > 2) {
    detail(g, "ball", 0x69432b, 0, r * 0.878, 0, r * 0.217, 0.046, r * 0.224);
    detail(g, "ball", 0xffb43d, 0, r * 0.946, 0, r * 0.112, 0.026, r * 0.129);
  }
  fur(g, V(), V(r, r * 0.935, r * 0.87), 87);
  if ([0, 2, 4, 6].includes(i))
    for (let side of [-1, 1]) {
      let leg = group(pip);
      let ankle = detail(leg, "ball", 0x9c692a, 0, 0, 0, 0.1, 0.115, 0.1);
      let foot = detail(leg, "ball", 0x36211c, 0, 0, 0, 0.097, 0.083, 0.141);
      legs.push({ i, side, r, ankle, foot, hold: null });
    }
}
for (let i = 0; i < 3; i++)
  detail(
    head,
    "ring",
    i === 1 ? 0xdf461d : ginger,
    0,
    -0.528 - i * 0.056,
    0.054,
    0.535,
    0.534,
    1.45,
    "silk",
    pi / 2,
    0,
    0.026 * i,
  );
detail(
  head,
  "ball",
  0x8e2010,
  -0.421,
  -0.52,
  0.245,
  0.187,
  0.18,
  0.174,
  "silk",
);
for (let j = 0; j < 72; j++) {
  let q = (tau * j) / 72;
  obj(
    "ball",
    j % 2 ? 0xffb447 : 0xff7c1b,
    0.55 * cos(q),
    -0.586 + 0.014 * sin(3 * q),
    0.054 + 0.55 * sin(q),
    0.019,
    0.044,
    0.019,
    "silk",
    null,
    0,
    0,
    0.41,
  );
}
flush(head, false);
const scarf = mesh(
  new T.PlaneGeometry(1, 1, 44, 8),
  new T.MeshStandardMaterial({
    side: T.DoubleSide,
    color: 0xb6250b,
    emissive: 0x340902,
    emissiveIntensity: 0.59,
    roughness: 0.89,
  }),
  pip,
);
scarf.frustumCulled = false;
scarf.material.onBeforeCompile = (sh) => {
  sh.vertexShader =
    "varying vec2 fabric;\n" +
    sh.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nfabric=uv;",
    );
  sh.fragmentShader =
    "varying vec2 fabric;\n" +
    sh.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
vec2 knit=fract(fabric*vec2(82.,14.));
float yarn=.5+.5*cos((knit.y+abs(knit.x-.5)*.8)*6.283);
float band=1.-smoothstep(.008,.015,min(abs(fabric.x-.88),abs(fabric.x-.941)));
float hem=smoothstep(.417,.45,abs(fabric.y-.5));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.66,.08),max(band,hem))*(.7+.35*yarn);`,
    );
};
const fringe = Array.from({ length: 9 }, (_, i) =>
  detail(
    pip,
    "ball",
    i % 2 ? 0xffbf4b : ginger,
    0,
    0,
    0,
    0.011,
    0.078,
    0.011,
    "silk",
  ),
);
detail(pack, "round", 0x342421, 0, 0, 0, 0.769, 0.631, 0.47);
detail(pack, "round", leather, 0, -0.02, 0.101, 0.71, 0.533, 0.411);
detail(pack, "round", 0x844022, 0, 0.107, 0.223, 0.741, 0.283, 0.239);
for (let s of [-1, 1]) {
  detail(pack, "round", 0x54271c, s * 0.239, 0.034, 0.344, 0.073, 0.485, 0.059);
  detail(
    pack,
    "round",
    gold,
    s * 0.239,
    -0.063,
    0.391,
    0.124,
    0.113,
    0.034,
    "gold",
  );
  detail(pack, "box", leather, s * 0.239, -0.066, 0.413, 0.068, 0.058, 0.019);
  tube(
    [
      [s * 0.278, 0.185, -0.09],
      [s * 0.414, -0.147, -0.131],
      [s * 0.426, -0.46, -0.2],
      [s * 0.314, -0.75, -0.176],
    ],
    0.04,
    leather,
    "base",
    pack,
  );
}
detail(pack, "ball", 0x144958, 0, 0.073, 0.372, 0.149, 0.149, 0.028, "eye");
detail(pack, "ring", gold, 0, 0.073, 0.392, 0.152, 0.152, 0.181, "gold");
for (let i = 0; i < 12; i++) {
  let a = (i * tau) / 12;
  obj(
    "bud",
    cream,
    0.119 * sin(a),
    0.073 + 0.119 * cos(a),
    0.404,
    0.008,
    0.008,
    0.008,
  );
}
for (let s of [-1, 1])
  detail(
    pack,
    "cone",
    s > 0 ? 0xff4915 : cream,
    -s * 0.02,
    0.073 + s * 0.043,
    0.412,
    0.035,
    0.117,
    0.023,
    "pip",
    0,
    0,
    0.43 + (s < 0 ? pi : 0),
  );
for (let i = -7; i <= 7; i++)
  obj("box", 0xffc86a, i * 0.045, -0.233, 0.314, 0.024, 0.009, 0.009);
for (let j of [-1, 1]) {
  detail(
    pack,
    "rod",
    0x203438,
    j * 0.404,
    0.0,
    0.114,
    0.088,
    0.529,
    0.088,
    "gold",
  );
  for (let k of [-1, 1])
    detail(
      pack,
      "rod",
      0xb4752b,
      j * 0.404,
      0.196 * k,
      0.114,
      0.097,
      0.077,
      0.097,
      "gold",
    );
}
detail(
  pack,
  "rod",
  0x45473c,
  0,
  0.351,
  0.023,
  0.121,
  0.94,
  0.121,
  "silk",
  0,
  0,
  pi / 2,
);
for (let j of [-1, 1]) {
  detail(
    pack,
    "rod",
    0x2b1d17,
    j * 0.279,
    0.351,
    0.023,
    0.133,
    0.071,
    0.133,
    "silk",
    0,
    0,
    pi / 2,
  );
  detail(
    pack,
    "rod",
    0xb4752b,
    j * 0.454,
    0.351,
    0.023,
    0.126,
    0.041,
    0.126,
    "gold",
    0,
    0,
    pi / 2,
  );
}
flush(pack, false);
const shadows = body.map(() => shade(scene, 1.63, 1.52));
let u = 0,
  s = 0,
  yaw = 0,
  pace = 0,
  stepDistance = 0,
  velocityY = 0,
  jumpY = 0,
  turn = 0,
  speed = 0,
  drive = 0,
  angle = 0;
let sailing = false,
  climbing = false,
  level = 0,
  bloom = [-100, -100, -100],
  board = 0,
  spinning = -1,
  apex = false;
const pin = V();
function Y(u, s) {
  return climbing ? level : sailing ? 0.045 + 0.057 * sin(time * 2.1) : H(u, s);
}
function resetTrail() {
  trail.length = 0;
  for (let i = 0; i < 100; i++)
    trail.push({
      p: pin.clone().add(V(-sin(angle) * i * 0.052, 0, cos(angle) * i * 0.052)),
      a: angle,
    });
  legs.forEach((l) => (l.hold = null));
}
function remember() {
  if (!trail.length) resetTrail();
  if (pin.distanceTo(trail[0].p) > 0.045) {
    trail.unshift({ p: pin.clone(), a: angle });
    if (trail.length > 120) trail.pop();
  }
}
function along(d) {
  let from = pin,
    a = angle;
  for (let pt of trail) {
    let len = pt.p.distanceTo(from);
    if (len >= d && len > 0.00001) {
      let v = d / len;
      return [
        from.clone().lerp(pt.p, v),
        a + atan2(sin(pt.a - a), cos(pt.a - a)) * v,
      ];
    }
    d -= len;
    from = pt.p;
    a = pt.a;
  }
  return [from.clone(), a];
}
function pose() {
  const t = time,
    gait = (stepDistance * tau) / 0.862,
    going = drive;
  let tangent = V(sin(angle), 0, -cos(angle)),
    side = V(cos(angle), 0, sin(angle));
  let origin = pin.clone().addScaledVector(tangent, 0.92);
  let bob = 0.018 * sin(t * 3) + 0.038 * going * sin(gait);
  if (climbing) origin.y += 0.465 * S(0, 0.82, climb);
  head.position.copy(origin);
  head.position.y += 1.037 + bob + jumpY;
  head.rotation.set(
    0.02 + 0.034 * cos(t * 2.1) + 0.044 * going * sin(gait),
    -angle - 0.67 * (1 - S(1.34, 4, t)) - 0.101 * sin(t * 1.52) - turn * 0.225,
    0.04 * going * cos(gait) - 0.088 * turn,
    "YXZ",
  );
  const blink =
    1 -
    0.946 * pow(0.5 + 0.5 * cos(t * 1.27 + 0.54 + 0.17 * sin(t * 2.8)), 356);
  pupils.forEach((g) => (g.scale.y = blink));
  antennas.forEach((g, i) =>
    g.rotation.set(
      0.163 * going +
        0.115 * sin(t * 3 + i) +
        0.12 * sin(gait) * going -
        0.17 * velocityY * 0.11,
      0,
      (i ? 1 : -1) * 0.12 * cos(t * 2.7 + i) + 0.24 * turn,
    ),
  );
  for (let i = 0; i < body.length; i++) {
    let d = 0.317 * i - 0.534,
      [p, a] =
        d > 0 ? along(d) : [pin.clone().addScaledVector(tangent, -d), angle];
    if (sailing) {
      p = pin.clone().addScaledVector(tangent, -d);
      a = angle;
    }
    if (climbing && climb > d / 3.47) {
      p = spiral(climb - d / 3.47);
      p.y += 0.43 * S(11, 13, climb);
      a = angle + d / 3.47;
    }
    let q = gait - i * 0.79,
      wave = sin(q) * going;
    let g = body[i];
    g.position.copy(p);
    g.position.y +=
      0.536 -
      0.029 * max(0, i - 4) +
      0.101 * max(0, wave) +
      jumpY +
      0.016 * sin(t * 3 - i * 0.52);
    g.position.x += 0.04 * wave * sin(a);
    g.position.z -= 0.04 * wave * cos(a);
    g.rotation.set(0.075 * wave, -a, -0.078 * turn, "YXZ");
    g.scale.set(1 + 0.061 * wave, 1 + 0.11 * wave, 1 - 0.115 * wave);
    shadows[i].visible = jumpY < 1.8;
    shadows[i].position.copy(p);
    shadows[i].position.y += 0.028;
    shadows[i].material.opacity = 0.93 - 0.29 * jumpY;
  }
  for (let l of legs) {
    let g = body[l.i],
      phase = (stepDistance / 0.862 + l.i * 0.169 + (l.side > 0 ? 0.5 : 0)) % 1;
    let at = V(l.r * 0.68 * l.side, -0.158, 0)
      .applyQuaternion(g.quaternion)
      .add(g.position);
    let toe = V(l.r * 0.95 * l.side, 0, -0.06)
      .applyQuaternion(g.quaternion)
      .add(g.position);
    toe.y =
      g.position.y -
      0.438 +
      0.02 * max(0, l.i - 4) -
      0.101 * max(0, sin(gait - l.i * 0.79)) * going;
    if (!l.hold || jumpY || climbing || sailing || going < 0.02)
      l.hold = toe.clone();
    if (phase > 0.5 && going > 0.01) {
      let goal = toe.clone().addScaledVector(tangent, 0.195);
      l.hold.lerp(goal, S(0.5, 1, phase) ** 2);
      l.hold.y = toe.y + 0.149 * sin((phase - 0.5) * pi) * going;
    }
    if (l.hold.distanceTo(toe) > 0.49) l.hold.lerp(toe, 0.55);
    l.foot.position.copy(l.hold);
    l.foot.rotation.y = g.rotation.y;
    l.ankle.position.copy(at).lerp(l.hold, 0.5);
    l.ankle.scale.y = 0.5 * at.distanceTo(l.hold) + 0.038;
    l.ankle.quaternion.setFromUnitVectors(
      V(0, 1, 0),
      at.clone().sub(l.hold).normalize(),
    );
  }
  pack.position.copy(body[2].position);
  pack.position.y += 0.631 + 0.028 * sin(gait - 0.43) * going;
  pack.rotation.set(
    0.14 + 0.057 * sin(gait) * going,
    body[2].rotation.y,
    0.074 * turn + 0.037 * sin(gait) * going,
    "YXZ",
  );
  let pos = scarf.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let v = (i % 45) / 44,
      w = floor(i / 45) / 4 - 1;
    let p = head.position
      .clone()
      .addScaledVector(
        side,
        -0.417 -
          v * (0.43 + 0.32 * going) +
          0.147 * v * sin(t * 3.23 - 5 * v) +
          0.19 * turn * v * v,
      )
      .addScaledVector(
        tangent,
        -0.24 - v * (1.15 + 0.62 * going) - 0.069 * w * sin(4 * v + t * 2),
      );
    p.y +=
      -0.48 -
      v * (0.25 - 0.196 * going) +
      0.123 * w +
      0.166 * v * sin(v * 6.92 - 3.77 * t) +
      0.014 * cos(w * 5);
    pos.setXYZ(i, ...p.toArray());
  }
  pos.needsUpdate = true;
  scarf.geometry.computeVertexNormals();
  fringe.forEach((g, i) => {
    let ix = i * 45 + 44,
      p = V().fromBufferAttribute(pos, ix),
      v = p
        .clone()
        .sub(V().fromBufferAttribute(pos, ix - 2))
        .normalize();
    v.y -= 0.53;
    v.normalize();
    g.position.copy(p).addScaledVector(v, 0.067);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), v);
  });
}

// The conservatory
flush();
const brass = 0xcb8041,
  beam = 0x284741;
for (let z = -112; z <= 24; z += 8) {
  for (let i of [-1, 1]) {
    rod(V(i * 30, -4, z), V(i * 30, 26, z), 0.32, beam);
    rod(V(i * 30, 26, z), V(0, 44, z), 0.26, beam);
    rod(V(i * 30, 18, z), V(i * 19, 32.6, z), 0.14, beam);
    obj("ring", brass, i * 26, 25, z, 2.1, 2.1, 2.1, "gold");
    for (let j = 0; j < 7; j++) {
      obj(
        "rod",
        pick([0xc15a34, 0x964230]),
        i * rr(23, 28),
        3,
        z + rr(-4, 4),
        3,
        6,
        3,
      );
      let p = V(i * rr(21, 27), 5, z + rr(-4, 4));
      for (let k = 0; k < 8; k++)
        leafAt(
          p,
          rr(2, 5),
          rr(6, 17),
          rr(0, tau),
          rr(0.36, 1.52),
          pick([0x3e722a, 0x92ac31, 0x17604a]),
        );
    }
  }
}
for (let i of [-1, 1]) {
  for (let j = 0; j <= 6; j++) {
    obj("box", beam, 30 * i, j * 4.3, -44, 0.17, 0.22, 144);
    obj("box", beam, j * 5 * i, 44 - j * 3, -44, 0.21, 0.23, 144);
    obj("box", beam, 0, j * 4.3, i * 68 - 44, 60, 0.23, 0.21);
  }
  for (let x = -30; x <= 30; x += 5)
    obj("box", beam, x, 16, i * 68 - 44, 0.27, 44 - abs(x) * 0.6, 0.27);
}
flush(scene, false);
let glass = custom(
  `vec2 a=wp.xy+wp.zy;float bead=1.-smoothstep(.037,.135,length(fract(a*3.+floor(a*3.)*.14)-.5));c=vec3(.68,.91,.85)+bead;alpha=.102+.26*bead;`,
);
glass.transparent = true;
glass.depthWrite = false;
for (let d of [-1, 1]) {
  let g = mesh(new T.PlaneGeometry(144, 29), glass);
  g.position.set(d * 30, 12, -44);
  g.rotation.y = pi / 2;
  g = mesh(new T.PlaneGeometry(66, 43), glass);
  g.position.set(0, 20, d * 68 - 44);
}
const startDrop = P(0, 3.54, 2.52);
let limb = startDrop.clone().add(V(4.45, 1.21, 0));
leafAt(limb, 1.66, 5.1, pi / 2, -0.12, 0x8dbb33, true);
tube([floorAt(5, 5), V(limb.x + 1, 3, -4), limb], 0.104, 0x76a039);
for (let j = 0; j < 8; j++) {
  let q = rr(5, 25),
    d = pick([-1, 1]);
  for (let i = 0; i < 8; i++)
    daisy(
      floorAt(d * rr(2.6, 6), q + rand() * 2),
      rr(0.42, 1.36),
      pick([0xfad435, 0xff85ad, 0xfffccc]),
    );
}
for (let i = 0; i < 460; i++) {
  let a = rr(25, 46),
    x = rr(-18, 18),
    p = floorAt(x, a),
    r = rr(0.14, 1.27) * (abs(x) > 3.4 ? 1 : 0.27);
  obj(
    "rock",
    pick([0x878d79, 0x614440, 0x455752, 0xd18d59]),
    ...p.toArray(),
    r,
    r * rr(0.47, 1.12),
    r * 0.82,
    "wet",
    null,
    rand(),
    rand(),
  );
}
flush();
const mirror = new T.WebGLRenderTarget(
    mobile ? 384 : 1280,
    mobile ? 216 : 720,
    {
      type: renderer.extensions.has("EXT_color_buffer_float")
        ? T.HalfFloatType
        : T.UnsignedByteType,
    },
  ),
  mirrorCam = camera.clone(),
  matProj = new T.Matrix4();
const h2o = custom(
  `
vec2 a=wp.xz;
float r=distance(a,player.xz),w=sin(14.*r-t*9.)*exp(-r*.57);
vec2 wave=vec2(f(a*1.12+t*.28),f(a*1.5-t*.42))-.5;
wave+=w*.41*normalize(a-player.xz+.001);
vec4 p=mirrorVP*vec4(wp,1.);vec2 uv=.5+.5*p.xy/p.w;
float gl=pow(max(0.,dot(normalize(vec3(-.44,.44,-.8)),reflect(-view,normalize(vec3(wave.x,.89,wave.y))))),62.);
float edge=pow(1.-abs(view.y),3.);
vec3 refl=texture2D(reflection,clamp(uv+wave*.087,.001,.999)).rgb;
c=mix(vec3(.016,.43,.424)+.16*f(a*2.),refl,.38+.55*edge)+vec3(3.2,2.4,1.3)*gl;
float light=sin(a.x*4.+wave.x*6.+t)+sin(a.y*5.+wave.y*4.-t);
c+=.24*pow(abs(light*.5),9.)+.36*max(w,0.);
alpha=.49+.46*edge+.23*gl;`,
  { mirrorVP: { value: matProj }, reflection: { value: mirror.texture } },
  "uniform mat4 mirrorVP; uniform sampler2D reflection;",
);
h2o.transparent = true;
h2o.depthWrite = false;
let water = mesh(new T.PlaneGeometry(60, 19), h2o);
water.rotation.x = -pi / 2;
water.position.set(0, -0.157, -35.4);
const raft = leafAt(P(0, 0, 24), 1.87, 5.9, 0, 0, 0x79b730, true);
const fish = [];
for (let i = 0; i < 11; i++) {
  let g = group();
  fish.push(g);
  detail(
    g,
    "ball",
    i % 2 ? 0xf8691a : 0xfbb836,
    0,
    0,
    0,
    0.62,
    0.22,
    0.21,
    "wet",
  );
  detail(
    g,
    "cone",
    0xf28520,
    -0.61,
    0,
    0,
    0.21,
    0.49,
    0.11,
    "wet",
    0,
    0,
    -pi / 2,
  );
  for (let j of [-1, 1]) detail(g, "ball", ink, 0.39, 0.04, j * 0.16, 0.046);
}
for (let i = 0; i < 40; i++) {
  let p = P(pick([-1, 1]) * rr(3.3, 17), -0.13, rr(28, 43)),
    r = rr(0.52, 1.67);
  obj("rod", 0x6f9429, ...p.toArray(), r, 0.063, r);
  if (i % 3 == 0)
    for (let k = 0; k < 13; k++) {
      let a = (k * tau) / 13;
      obj(
        "ball",
        k % 2 ? 0xff94be : 0xffe6f4,
        p.x + sin(a) * 0.34,
        0.14,
        p.z + cos(a) * 0.34,
        0.136,
        0.12,
        0.43,
        "silk",
        null,
        -0.58,
        a,
      );
    }
}
flush();
// Shards of the overturned pot
for (let k = 0; k < 39; k++) {
  let a = (pi * (k + 0.5)) / 39;
  if (k === 13 || k === 14 || k === 25) continue;
  let r = 7.8;
  obj(
    "round",
    pick([0xb75c3c, 0x994224, 0xb35434]),
    r * cos(a),
    r * sin(a),
    -53,
    0.86,
    0.54,
    rr(11, 14),
    "base",
    null,
    0,
    0,
    a - pi / 2,
  );
  for (let z of [-59, -58, -47])
    obj(
      "round",
      0xd47642,
      r * cos(a),
      r * sin(a),
      z,
      0.9,
      0.93,
      0.6,
      "base",
      null,
      0,
      0,
      a - pi / 2,
    );
}
const shroomLight = new T.MeshBasicMaterial({
  color: C(0x43fada).multiplyScalar(1.7),
});
for (let i = 0; i < 92; i++) {
  let z = rr(45.6, 59.7),
    d = i % 2 ? 1 : -1,
    x = d * rr(3.47, 6.6),
    p = floorAt(x, z),
    r = rr(0.19, 1.05),
    h = r * rr(1.4, 3.2);
  obj("rod", 0xffd7ab, p.x, p.y + h * 0.5, p.z, 0.19 * r, h, 0.19 * r);
  p.y += h;
  obj(
    "ball",
    i % 3 ? 0xcb3329 : 0x28aaa1,
    ...p.toArray(),
    r,
    r * 0.68,
    r,
    "wet",
  );
  obj("ball", 0xffcc89, p.x, p.y - 0.19 * r, p.z, r * 0.94, 0.25 * r, 0.94 * r);
  for (let j = 0; j < 18; j++) {
    let a = (tau * j) / 18,
      l = rr(0.17, 0.95);
    obj(
      "ball",
      0xe7a881,
      p.x + r * 0.49 * cos(a),
      p.y - 0.34 * r,
      p.z + r * 0.49 * sin(a),
      r * 0.45,
      r * 0.11,
      r * 0.028,
      "base",
      null,
      0.0,
      -a,
      0.12,
    );
    obj(
      "bud",
      0xffefd8,
      p.x + r * l * cos(a),
      p.y + 0.68 * r * sqrt(1 - l * l),
      p.z + r * l * sin(a),
      0.089 * r,
      0.066 * r,
      0.089 * r,
      i % 3 ? "base" : shroomLight,
    );
  }
  if (i % 6 === 0) halo(scene, p, 0x37ffe4, r * 4, 0.42);
}
flush();
for (let [x, z, c] of [
  [-3, 49, 0x3dfade],
  [3, 53, 0x5ca7ff],
  [-3, 57, 0xff615b],
]) {
  let lamp = new T.PointLight(c, 10, 8);
  lamp.position.set(x, 1.44, -z);
  scene.add(lamp);
}
// The watchmaker's bench
for (let j = 0; j < 11; j++) {
  let z = 60 + j * 1.6;
  obj(
    "round",
    pick([0xa66235, 0x90542f, 0x744435]),
    0,
    -0.28,
    -z,
    31,
    0.88,
    1.59,
    "wood",
  );
  for (let x of [-9, -3.6, 3.6, 9])
    obj("rod", 0x967340, x, 0.16, -z, 0.091, 0.064, 0.091, "gold");
}
for (let j = 0; j < 14; j++) {
  let z = 59.9 + j * 0.35;
  obj("round", 0xf1c990, path(z), 0.25, -z, 4, 0.21, 0.337, "wood");
  obj(
    "round",
    0xbe2c19,
    path(z) + (j % 2 ? 2 : -2),
    0.26,
    -z,
    0.49,
    0.27,
    0.39,
  );
}
const wheels = [];
function gear(x, y, z, r, n) {
  flush();
  let g = group();
  g.position.set(x, y, -z);
  wheels.push([g, n]);
  obj(
    "ring",
    brass,
    0,
    0,
    0,
    r * 0.86,
    r * 0.86,
    r * 0.86,
    "gold",
    null,
    pi / 2,
  );
  obj("rod", gold, 0, 0, 0, r * 0.27, 0.33, r * 0.27, "gold");
  obj("rod", 0x61392d, 0, 0.18, 0, r * 0.115, 0.14, r * 0.115, "gold");
  for (let i = 0; i < n; i++) {
    let a = (tau * i) / n;
    obj(
      "round",
      gold,
      sin(a) * r * 0.951,
      0,
      cos(a) * r * 0.951,
      0.257,
      0.231,
      0.34,
      "gold",
      null,
      0,
      a,
    );
    if (i % 4 === 0) {
      obj(
        "round",
        brass,
        sin(a) * r * 0.5,
        0,
        cos(a) * r * 0.5,
        0.135,
        0.144,
        r * 0.73,
        "gold",
        null,
        0,
        a,
      );
      obj(
        "ball",
        cream,
        sin(a) * r * 0.72,
        0.087,
        cos(a) * r * 0.72,
        0.048,
        0.048,
        0.048,
        "gold",
      );
    }
  }
  flush(g, false);
}
let wx = 3.97;
obj("rod", 0x402934, wx, 0.42, -68, 4.27, 0.55, 4.27, "gold");
for (let r of [3.92, 4.31])
  obj("ring", gold, wx, 0.69, -68, r, r, r, "gold", null, pi / 2);
for (let j = 0; j < 60; j++) {
  let a = (j * tau) / 60;
  obj(
    "box",
    cream,
    wx + sin(a) * 3.58,
    0.72,
    -68 + cos(a) * 3.58,
    0.069,
    0.061,
    j % 5 ? 0.21 : 0.51,
    "gold",
    null,
    0,
    a,
  );
}
gear(wx, 0.92, 68, 1.92, 24);
gear(wx - 2.88, 0.92, 68, 0.96, 12);
gear(wx, 1, 65.12, 0.96, 12);
tube(
  [
    V(-11, 1, -64),
    V(-6, 1, -64),
    V(-5, 1.7, -65),
    V(-5, 3.96, -67),
    V(-4.6, 4.1, -69),
    P(-1.6, 4, 70),
    P(-0.65, 3, 70),
  ],
  0.38,
  brass,
  "gold",
);
for (let j = 0; j < 7; j++)
  obj(
    "rod",
    gold,
    -5,
    1.51 + j * 0.31,
    -65 - j * 0.31,
    0.455,
    0.12,
    0.455,
    "gold",
  );
obj("round", 0xf0af57, -3.75, 0.31, -69, 1.77, 0.25, 15, "wood");
for (let j = 0; j < 140; j++)
  obj(
    "box",
    ink,
    -3.01 - (j % 10 ? 0.0 : 0.19),
    0.442,
    -62 - j * 0.1,
    j % 10 ? 0.23 : 0.61,
    0.01,
    0.025,
  );
let cup = mesh(
  new T.LatheGeometry(
    [
      [0, 0],
      [1.7, 0],
      [2.5, 1],
      [3, 3.7],
      [3, 4],
      [2.87, 4],
      [2.84, 3.6],
      [2.4, 1.3],
      [0, 0.4],
    ].map(([x, y]) => new T.Vector2(x, y)),
    80,
  ),
  new T.MeshStandardMaterial({ color: 0xfff1de, side: T.DoubleSide }),
);
cup.position.set(-7, 0.16, -74);
for (let y of [3.82, 4.16])
  obj("wire", gold, -7, y, -74, 3, 3, 3, "gold", null, pi / 2);
obj("ring", cream, -10, 2.55, -74, 1.37, 1.37, 1.37);
obj("rod", 0x802a1a, -7, 3.48, -74, 2.82, 0.05, 2.82, "wet");
let card = document.createElement("canvas");
card.width = 768;
card.height = 260;
let pen = card.getContext("2d");
pen.fillStyle = "#ffdd98";
pen.fillRect(0, 0, 768, 260);
pen.fillStyle = "#623117";
pen.font = "italic 106px Georgia";
pen.fillText("Helianthus", 92, 135);
pen.font = "44px Georgia";
pen.fillText("No.  07     •     SUMMER", 136, 210);
let paper = new T.CanvasTexture(card);
paper.colorSpace = T.SRGBColorSpace;
let label = mesh(
  new T.PlaneGeometry(5, 1.69),
  new T.MeshBasicMaterial({ map: paper, side: T.DoubleSide }),
);
label.position.set(5.5, 2.4, -74);
label.rotation.y = -0.44;
obj("box", 0xab7937, 5.5, 1.23, -74.2, 0.23, 3, 0.14, "wood");
tube(
  Array.from({ length: 60 }, (_, j) =>
    V(
      5.5 + 0.88 * cos(j * 0.72),
      0.17 + j * 0.029,
      -74.2 + 0.88 * sin(j * 0.72),
    ),
  ),
  0.086,
  0xe29b63,
  "silk",
  scene,
  160,
);
flush();

const center = V(path(78), 0, -81),
  spiral = (a, r = 3) =>
    center.clone().add(V(r * sin(a), a * 1.76, r * cos(a)));
const stem = tube(
  Array.from({ length: 23 }, (_, i) =>
    center.clone().add(V(0.27 * sin(i * 0.7), i, 0.34 * cos(i * 0.54))),
  ),
  0.83,
  0x537d24,
  "base",
  scene,
  80,
);
for (let i = 0; i < 18; i++) {
  let a = i * 2.39,
    p = V(center.x, i * 1.38, center.z);
  leafAt(p, 1.56, 4.6, -a, -0.54, 0x5da43c);
}
const vine = group();
for (let i = 0; i < 123; i++) {
  let a = i * 0.107,
    p = spiral(a);
  obj(
    "round",
    i % 2 ? 0x93bd3f : 0x9abb37,
    p.x,
    p.y - 0.16,
    p.z,
    2.45,
    0.31,
    0.51,
    "base",
    null,
    0.49,
    a,
  );
  for (let r of [1.86, 4.14])
    obj(
      "ball",
      0xc2da64,
      ...spiral(a, r).toArray(),
      0.12,
      0.13,
      0.29,
      "base",
      null,
      0.46,
      a,
    );
}
flush(vine);
function blossom(p, scale, col) {
  let g = group();
  g.position.copy(p);
  g.scale.setScalar(scale);
  for (let j = 0; j < 42; j++) {
    let a = j * 2.4,
      r = 1.58 + 0.18 * sin(j * 6.2),
      h = j / 42;
    obj(
      "fine",
      C(col).lerp(C(0xfff5aa), 0.47 * h),
      r * sin(a),
      h * 0.35,
      r * cos(a),
      0.34,
      0.138,
      1.11 + 0.28 * rand(),
      "silk",
      null,
      -0.16 * h,
      a,
    );
    obj(
      "ball",
      0xff9d12,
      r * sin(a),
      h * 0.35 + 0.11,
      r * cos(a),
      0.032,
      0.04,
      0.89,
      "silk",
      null,
      -0.16 * h,
      a,
    );
  }
  obj("ball", 0x5f2718, 0, 0.29, 0, 1.14, 0.47, 1.14);
  for (let i = 0; i < 420; i++) {
    let a = i * 2.4,
      r = sqrt(i / 420) * 1.12;
    obj(
      "bud",
      pick([0x7b360e, 0xb55614, 0xe68c15]),
      r * cos(a),
      0.38 + 0.42 * sqrt(1 - (r * r) / 1.3),
      r * sin(a),
      0.061,
      0.107,
      0.061,
    );
  }
  flush(g, false);
  return g;
}
let summit = blossom(center.clone().add(V(0, 21.52, 0)), 2.42, 0xffac04);
const companions = [9.4, 15.1].map((q, i) => {
  let g = group();
  let p = floorAt(i ? -0.72 : 0.71, q, 0.33);
  detail(g, "fine", 0x79dff2, 0, 0, 0, 0.39, 0.33, 0.39, "wet");
  detail(g, "ball", 0xffffff, -0.151, 0.214, 0.208, 0.097, 0.083, 0.086, glint);
  let ring = detail(
    g,
    "wire",
    0xbceefd,
    0,
    -0.17,
    0,
    0.361,
    0.361,
    0.36,
    "wet",
    pi / 2,
  );
  g.position.copy(p);
  return { p, g, q };
});
let pool = mesh(
  new T.CircleGeometry(1.37, 80),
  custom(
    `float r=length(st-.5);float ripple=sin(r*72.-(t-3.63)*18.);alpha=(.46+.085*ripple)*(1.-smoothstep(.38,.5,r));c=mix(vec3(.021,.116,.085),vec3(.69,.85,.67),pow(abs(ripple),12.)*.51+.22);`,
  ),
);
pool.material.transparent = true;
pool.material.depthWrite = false;
pool.rotation.x = -pi / 2;
pool.position.copy(floorAt(0, 2.52, 0.083));
let targets = [20, 57, 75],
  flowers = targets.map((q, i) => {
    let p = P(i === 1 ? -4.21 : i === 2 ? -3.82 : 4.19, 2.53, q);
    tube([floorAt(0, q), p.clone().add(V(-0.2, -2, 0.17)), p], 0.136, 0x68a532);
    let g = blossom(p, 1, [0xff536c, 0x905ffc, 0xffa506][i]);
    g.rotation.x = 1.1;
    g.rotation.z = i === 1 ? -0.7 : 0.7;
    return g;
  });
const flock = [];
function bug(kind, pos, r) {
  flush();
  let g = group();
  g.position.copy(pos);
  g.scale.setScalar(r);
  let butterfly = kind === "wing",
    bee = kind === "bee",
    ant = kind === "ant",
    snail = kind === "snail";
  obj("ball", snail ? 0xc48855 : ink, 0, 0.18, 0, 0.23, 0.18, 0.49, "wet");
  obj("ball", ink, 0, 0.25, -0.39, 0.22, 0.21, 0.23, "eye");
  for (let d of [-1, 1]) {
    obj("ball", cream, d * 0.12, 0.32, -0.57, 0.045);
    rod(V(0.11 * d, 0.34, -0.42), V(0.31 * d, 0.66, -0.56), 0.017, ink);
    obj("ball", ink, 0.31 * d, 0.66, -0.56, 0.038);
    for (let j = 0; j < 3; j++)
      rod(
        V(0, 0.19, j * 0.22 - 0.24),
        V(d * 0.37, 0, j * 0.27 - 0.25),
        0.036,
        ink,
      );
  }
  if (bee)
    for (let j = 0; j < 3; j++)
      obj("ball", 0xffa900, 0, 0.18, j * 0.21 - 0.17, 0.253, 0.202, 0.076);
  if (ant) {
    obj("ball", ink, 0, 0.23, 0.46, 0.25, 0.23, 0.32, "eye");
    obj("rock", 0xffb837, 0, 0.52, -0.65, 0.23, 0.23, 0.27);
  }
  if (kind === "lady") {
    obj("fine", 0xd62310, 0, 0.26, 0.04, 0.412, 0.36, 0.48, "wet");
    for (let d of [-1, 1])
      for (let j = 0; j < 3; j++)
        obj(
          "ball",
          ink,
          d * 0.215,
          0.537 - 0.077 * abs(j - 1),
          0.26 * (j - 1),
          0.077,
          0.077,
          0.077,
        );
  }
  if (snail)
    tube(
      Array.from({ length: 100 }, (_, j) => [
        0,
        0.62 + sin(j * 0.17) * (0.56 - j * 0.005),
        0.18 + cos(j * 0.17) * (0.56 - j * 0.005),
      ]),
      0.137,
      0x9c4a24,
      "wet",
      g,
      110,
    );
  flush(g, false);
  let wings = [];
  if (butterfly || bee)
    for (let d of [-1, 1]) {
      let wing = group(g);
      wing.position.y = 0.32;
      for (let j of [0, 1]) {
        let l = j ? 0.62 : 0.87;
        obj(
          "ball",
          bee ? 0xcdf9f4 : ink,
          d * l,
          0.02,
          j * 0.69 - 0.33,
          l,
          0.042,
          l * 0.62,
          "wet",
        );
        if (butterfly) {
          obj(
            "ball",
            j ? 0xfd620d : 0xffac18,
            d * l,
            0.02,
            j * 0.69 - 0.33,
            0.81 * l,
            0.057,
            l * 0.5,
            "silk",
          );
          for (let i = 0; i < 7; i++)
            obj(
              "ball",
              cream,
              d * l * (1 + 0.87 * cos(i * 0.73 - 2)),
              0.053,
              j * 0.69 - 0.33 + l * 0.54 * sin(i * 0.73 - 2),
              0.052,
            );
        }
      }
      flush(wing, false);
      wings.push(wing);
    }
  flock.push({ g, pos, kind, wings });
}
bug("lady", floorAt(-2.2, 6, 0.16), 1.21);
bug("snail", P(-3, 0.5, 67), 1.68);
for (let i = 0; i < 9; i++) bug("ant", floorAt(0, 9), 0.43);
for (let i = 0; i < 10; i++)
  bug(
    i < 4 ? "bee" : "wing",
    i < 4
      ? P(2.35, 3.8, 4 + i * 6)
      : center.clone().add(V(rr(-5, 5), rr(23, 26), rr(-3, 4))),
    i < 4 ? 0.52 : 0.6,
  );
for (let i = 0; i < 3; i++) bug("lady", floorAt(1.9, 48 + i * 4, 0.2), 0.8);
let dustPoints = new T.BufferGeometry(),
  dots = [];
for (let j = 0; j < 2600; j++) dots.push(rr(-11, 11), rr(0.13, 11), rr(-85, 4));
dustPoints.setAttribute("position", new T.Float32BufferAttribute(dots, 3));
let dust = new T.Points(
  dustPoints,
  new T.PointsMaterial({
    map: radial,
    color: 0xffdc83,
    size: 0.136,
    opacity: 0.83,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  }),
);
scene.add(dust);
const drop = V(),
  ao = shade(scene, 2.64, 2.64),
  drops = [],
  waves = [];
for (let i = 0; i < 32; i++)
  drops.push(
    detail(scene, "ball", 0xc9f9ff, 0, 0, 0, 0.064, 0.11, 0.064, "wet"),
  );
for (let i = 0; i < 4; i++) {
  let g = mesh(
    new T.RingGeometry(0.977, 1, 86),
    new T.MeshBasicMaterial({
      transparent: true,
      color: 0xbfffff,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  g.rotation.x = -pi / 2;
  waves.push(g);
}
const damp = [];
for (let i = 0; i < 18; i++) {
  let q = shade(scene, 2.14, 1.88);
  q.material.color.set(0x07313a);
  q.visible = false;
  damp.push(q);
}
let lens = { value: new T.Vector4() },
  pipUV = { value: new T.Vector2() },
  stretch = { value: 1 };
const frame = new T.WebGLRenderTarget(1, 1, {
  type: mirror.texture.type,
  samples: mobile ? 0 : 4,
  depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
});
let grade = new T.ShaderMaterial({
  uniforms: {
    ...U,
    lens,
    pipUV,
    stretch,
    img: { value: frame.texture },
    zbuffer: { value: frame.depthTexture },
    aspect: { value: 1 },
  },
  vertexShader:
    "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader:
    glsl +
    `varying vec2 v; uniform sampler2D img,zbuffer; uniform vec4 lens; uniform vec2 pipUV;uniform float aspect,stretch;
float depth(vec2 p){return 2.2/(1.-texture2D(zbuffer,p).r*.994634146);}
vec3 sampleAt(vec2 p){return texture2D(img,p).rgb;}
void main(){
vec2 one=vec2(1./aspect,1.);float z=depth(v);
vec3 c=sampleAt(v),glow=vec3(0.);
float ao=0.;
for(int i=0;i<12;i++){
float a=float(i)*2.4;vec2 dir=one*vec2(cos(a),sin(a));
float r=(.023+.019*float(i))/max(3.,z);
float delta=z-depth(v+dir*r);
ao+=smoothstep(.013,.18,delta)*(1.-smoothstep(.22,1.,delta));
glow+=max(vec3(0.),min(vec3(5.),sampleAt(v+dir*float(i)*.002))-1.22);
}
c*=1.-ao*.061;c+=glow*.017;
vec2 d=(v-lens.xy)/one/max(.0001,lens.z);
d*=vec2(sqrt(stretch),1./stretch);
d.x*=1.+d.y*(stretch-1.)*.36;
float r=length(d);
if(lens.z>.0001&&r<1.&&z>lens.w-lens.z*quadScale){
float h=sqrt(1.-r*r);
vec3 normal=vec3(d,h);
vec3 ref=sampleAt(pipUV-d*one*lens.z*(1.72-.93*h));
vec3 glass=mix(ref,sampleAt(lens.xy-d*one*lens.z*(1.65-h*.81)),.13)*vec3(.54,.85,1.12);
glass+=vec3(.013,.055,.091)+vec3(.45,.75,.93)*pow(1.-h,1.42);
glass+=vec3(.5,.8,1.)*pow(max(0.,dot(normal,normalize(vec3(.44,-.92,.38)))),12.);
glass+=vec3(5.,4.7,3.)*pow(max(0.,dot(normal,normalize(vec3(-.44,.52,.7)))),84.);
glass+=1.2*smoothstep(.6,.64,d.y)*smoothstep(.32,.33,d.x)*(1.-smoothstep(.4,.42,d.x));
c=mix(c,glass,1.-smoothstep(.984,1.,r));
}
float blur=0.*smoothstep(8.7,22.,z)*.0036*(1.-smoothstep(8.,19.,player.y));
if(blur>.00003){
vec3 acc=c;
for(int j=1;j<15;j++){
float a=float(j)*2.4;acc+=sampleAt(v+one*vec2(cos(a),sin(a))*blur*sqrt(float(j)*.071));}
c=mix(c,acc/15.,smoothstep(.0,.0014,blur));}
float shaft=(v.x+.52*v.y+.018*sin(.35*t))*5.;
float windowLight=pow(.5+.5*cos(shaft*4.44+.48*sin(shaft*6.)),5.)*.46+.24*pow(.5+.5*cos(shaft*17.82),4.);
c+=mix(vec3(.32,.22,.076),vec3(.19,.31,.4),cave)*windowLight*smoothstep(6.,21.,z)*smoothstep(.13,1.,v.y);
float rays=.5+.5*sin(v.x*29.+v.y*14.+sin(13.*v.x+7.*v.y+t*.076));
c+=vec3(.055,.039,.021)*rays*pow(v.y,3.)*(1.-cave);
c*=.93-.81*dot(v-.5,v-.5);
c*=vec3(1.,.992,1.034);c+=vec3(.001,.008,.014)*(1.-smoothstep(.0,.32,c.g));
c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.914);
gl_FragColor=vec4(max(vec3(.0),c),1.);
#include <colorspace_fragment>
}`
      .replace("quadScale", "lens.w*.92*hyp")
      .replace("*hyp", ""),
});
let screen = new T.Scene(),
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
mesh(new T.PlaneGeometry(2, 2), grade, screen);
function resize() {
  let ratio = capture
    ? 1
    : min(
        devicePixelRatio * (mobile ? 0.94 : 1.13),
        sqrt((mobile ? 1390000 : 8294400) / (innerWidth * innerHeight)),
      );
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
  frame.setSize(renderer.domElement.width, renderer.domElement.height);
  camera.aspect = grade.uniforms.aspect.value = innerWidth / innerHeight;
  camera.fov = 49 + 29 * (1 - S(0.43, 1.08, camera.aspect));
  camera.updateProjectionMatrix();
}
resize();
addEventListener("resize", resize);

let audio,
  bus,
  buffer,
  muted = false;
function sound() {
  if (audio) {
    if (!capture) audio.resume();
    return;
  }
  audio = capture
    ? new OfflineAudioContext(2, 90 * 48000, 48000)
    : new AudioContext();
  bus = audio.createGain();
  bus.gain.value = 0.78;
  bus.connect(audio.destination);
  buffer = audio.createBuffer(1, audio.sampleRate * 5, audio.sampleRate);
  let a = buffer.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = rand() * 2 - 1;
}
function note(
  freq,
  dur,
  volume,
  type = "sine",
  pan = 0,
  delay = 0,
  to = freq,
  att = 0.015,
) {
  if (!audio) return;
  let at = (capture ? time : audio.currentTime) + delay;
  let noise = type === "noise",
    src = noise ? audio.createBufferSource() : audio.createOscillator(),
    gain = audio.createGain(),
    lr = audio.createStereoPanner();
  if (noise) {
    src.buffer = buffer;
    src.loop = true;
    let filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + dur);
    filter.Q.value = 1.27;
    src.connect(filter).connect(gain);
  } else {
    src.type = type;
    src.frequency.setValueAtTime(freq, at);
    src.frequency.exponentialRampToValueAtTime(to, at + dur);
    src.connect(gain);
  }
  lr.pan.value = pan;
  gain.connect(lr).connect(bus);
  gain.gain.setValueAtTime(0.00001, at);
  gain.gain.linearRampToValueAtTime(volume, at + att);
  gain.gain.exponentialRampToValueAtTime(0.00001, at + dur);
  src.start(at);
  src.stop(at + dur + 0.01);
}
let beat = -1,
  lastStep = 0;

let conductor,
  barIndex = -1,
  epoch = 0,
  playing = new Set();
function cutMusic() {
  epoch++;
  barIndex = -1;
  for (let track of playing) {
    try {
      track.stop();
    } catch {}
  }
  playing.clear();
}
function backing() {
  if (!audio || capture || audio.state !== "running") return;
  let bar = floor((time + 0.37) / 3.12);
  if (bar === barIndex) return;
  barIndex = bar;
  if (!conductor) {
    const source =
      "const render=" +
      phrase.toString() +
      "; onmessage=e=>{let [bar,fast,epoch]=e.data;let [left,right]=render(bar,fast,32000);postMessage({left,right,bar,epoch},[left.buffer,right.buffer])}";
    let url = URL.createObjectURL(
      new Blob([source], { type: "text/javascript" }),
    );
    conductor = new Worker(url);
    URL.revokeObjectURL(url);
    conductor.onmessage = ({ data }) => {
      if (data.epoch !== epoch) return;
      let music = audio.createBuffer(2, data.left.length, 32000);
      music.copyToChannel(data.left, 0);
      music.copyToChannel(data.right, 1);
      let track = audio.createBufferSource(),
        gain = audio.createGain();
      gain.gain.value = trial ? 0.85 : 0.78;
      track.buffer = music;
      track.connect(gain).connect(bus);
      let shift = data.bar * 3.12 - time;
      if (shift <= -4.7) return;
      track.start(audio.currentTime + max(0, shift), max(0, -shift));
      playing.add(track);
      track.onended = () => playing.delete(track);
    };
  }
  conductor.postMessage([bar, trial, epoch]);
}
function score() {
  backing();
  let b = floor(time / 0.39);
  if (b !== beat) {
    beat = b;
    let chord = [
      [146.83, 220, 293.66, 369.99, 554.36],
      [110, 164.81, 277.18, 329.63, 493.88],
      [123.47, 185, 246.94, 293.66, 440],
      [98, 146.83, 246.94, 293.66, 440],
    ][floor(b / 8) % 4];
    let f =
      chord[[2, 1, 3, 4, 2, 3, 1, 3, 2, 4, 3, 2, 4, 3, 1, 2][b % 16]] *
      (b % 7 === 0 ? 2 : 1);
    let p = 0.43 * sin(b * 4);
    if (b > 10 && s < 78) {
      if (b % 4 === 0 || b % 8 === 5) {
        note(99, 0.53, 0.144, "sine", 0, 0, 43, 0.007);
        note(438, 0.173, 0.067, "noise");
      }
      if (b % 4 === 2) {
        note(1530, 0.37, 0.11, "noise", -0.19, 0, 760, 0.007);
        note(226, 0.146, 0.069, "triangle", 0, 0, 171);
      }
      note(7100, 0.14, 0.037, "noise", p, 0.194, 5400);
    }
    if (b % 8 !== 7) {
      note(f, 2.4, 0.074, "sine", p);
      note(f * 2.002, 1.31, 0.026, "sine", p);
      note(f * 3.007, 0.54, 0.009, "sine", p);
      note(f, 2.25, 0.019, "sine", -p, 0.44);
    }
    if (b % 4 === 0) {
      if (b % 8 === 0)
        note(chord[0] * 0.5, 3.8, 0.12, "sine", 0, 0, chord[0] * 0.502, 0.28);
      for (let j of [0, 1, 2])
        note(
          chord[j],
          4.7,
          j ? 0.046 : 0.084,
          "triangle",
          j * 0.38 - 0.44,
          0,
          chord[j] * 1.003,
          0.81,
        );
      for (let d of [-1, 1]) {
        note(940, 5, 0.059, "noise", d, 0, 490, 0.9);
        note(
          sailing ? 4400 : 6500,
          4,
          sailing ? 0.076 : 0.022,
          "noise",
          d,
          0.2,
          3000,
          0.76,
        );
      }
    }
    if (b % 17 === 2 && !mood.value)
      for (let k = 0; k < 4; k++)
        note(
          2340 + k * 72,
          0.22,
          0.022,
          "sine",
          0.7 * cos(b),
          k * 0.143,
          3280 - k * 248,
          0.063,
        );
    if (b % 2 === 0 && sailing) note(450, 0.31, 0.063, "sine", p, 0, 1220);
    if (b % 2 === 0 && s > 60 && s < 75)
      note(1200, 0.093, 0.05, "triangle", 0.4, 0, 930);
    if (b % 3 === 0 && s < 24)
      note(189, 1.44, 0.017, "triangle", sin(b), 0, 241, 0.36);
  }
  let k = floor(stepDistance / 0.431);
  if (k !== lastStep && jumpY <= 0) {
    lastStep = k;
    let pan = k % 2 ? 0.28 : -0.28;
    let f = climbing
      ? 5000
      : sailing
        ? 1840
        : s > 64 && s < 72 && u > 0
          ? 3400
          : s > 59 && s < 76
            ? 660
            : s > 46
              ? 1300
              : abs(u) > 1
                ? 6200
                : 2130;
    note(f, 0.147, 0.122, "noise", pan, 0, 0.49 * f, 0.008);
    note(
      f === 3400 ? 956 : f === 660 ? 257 : 163,
      0.132,
      0.066,
      "sine",
      pan,
      0,
      f === 3400 ? 860 : 81,
      0.006,
    );
  }
}
window.mixdown = async () => {
  let out = await audio.startRendering(),
    stereo = new Int16Array(out.length * 2);
  for (let j of [0, 1]) {
    let ch = out.getChannelData(j);
    for (let i = 0; i < out.length; i++)
      stereo[2 * i + j] = clamp(ch[i] * 52000, -32767, 32767);
  }
  await fetch("/audio", { method: "POST", body: stereo });
};

// Small-scale structure at the path edge
const mica = new T.MeshBasicMaterial({
  color: C(0xffe6aa).multiplyScalar(1.7),
});
for (let zone = 0; zone < 8; zone++) {
  for (let i = 0; i < 118; i++) {
    let q = zone * 10 + rr(-2, 8),
      d = pick([-1, 1]),
      off = d * rr(1.43, 5.63);
    if ((q > 58 && q < 76) || (q >= 26 && q < 44)) continue;
    let p = floorAt(off, q);
    for (let k = 0; k < 8; k++) {
      let a = k * 0.79 + q,
        r = rr(0.09, 0.31);
      obj(
        "bud",
        pick([0x4f6622, 0x354916, 0x95ab26, 0x748f18]),
        p.x + r * cos(a),
        p.y + 0.043,
        p.z + r * sin(a),
        0.061,
        0.112,
        0.156,
        "base",
        null,
        rr(0.1, 0.77),
        -a + pi * 0.5,
      );
    }
    if (i % 5 === 0) {
      let l = rr(0.26, 0.65);
      rod(p, p.clone().add(V(0.049, l, 0.057)), 0.013, 0x68812a);
      obj(
        "ball",
        0xbd7934,
        p.x + 0.049,
        p.y + l,
        p.z + 0.057,
        0.029,
        0.1,
        0.047,
      );
    }
    if (i % 9 === 0) {
      let a = rr(0.049, 0.169),
        pt = p.clone().add(V(0.1, 0.156, 0.14));
      obj("fine", 0x559aa3, ...pt.toArray(), a, a * 0.91, a, "eye");
      obj(
        "ball",
        0xffedc4,
        pt.x - 0.34 * a,
        pt.y + 0.67 * a,
        pt.z + 0.39 * a,
        a * 0.24,
        a * 0.15,
        a * 0.18,
        mica,
      );
    }
  }
  flush(scene, false);
}
// Capillaries and droplets along the tarnished copper pipe
for (let k = 0; k < 62; k++) {
  let a = k * 2.39,
    y = rr(0.971, 3.98);
  let p = V(-5.01 + 0.36 * cos(a), y, -65.1 - (y - 1.6) * 0.83 + 0.34 * sin(a));
  if (y < 1.6) continue;
  obj("bud", 0x3c8477, ...p.toArray(), 0.067, 0.084, 0.061, "gold");
}
for (let j of [-1, 1]) {
  for (let i = 0; i < 6; i++) {
    let a = (i * tau) / 6;
    obj(
      "rod",
      0x6a4624,
      -5 + 0.42 * cos(a),
      1.63 + j * 0.061,
      -65.15 + 0.42 * sin(a),
      0.058,
      0.083,
      0.058,
      "gold",
    );
  }
}
for (let i = 0; i < 24; i++) {
  let a = (i * tau) / 24;
  obj(
    "ball",
    0x754515,
    wx + 4.09 * sin(a),
    0.911,
    -68 + 4.09 * cos(a),
    0.058,
    0.048,
    0.058,
    "gold",
  );
}
flush();
const course = [
  [5, -1.12],
  [11, 1.22, true],
  [16, -1.09],
  [23, 1.18],
  [30, -1.05],
  [36, 1.15],
  [41, -1.08],
  [49, 1.11],
  [53.5, -1.2, true],
  [61, 1.11, true],
  [68, -1.1],
  [73, 1.14],
];
let trial = false,
  medals = 0,
  best = Infinity,
  finishTime = 0,
  boost = 0;
try {
  best = Number(localStorage.getItem("dewdrop-foundry-v1")) || Infinity;
} catch {}
let stamps = course.map(([q, x, jump]) => {
  let g = group();
  g.visible = false;
  g.position.copy(P(x, 0, q));
  obj("ring", 0xfdb446, 0, 0, 0, 0.395, 0.395, 0.94, "gold");
  obj("wire", 0xffefa0, 0, 0, 0, 0.444, 0.444, 0.49, mica);
  for (let j = 0; j < 8; j++) {
    let a = (j * tau) / 8;
    obj(
      "round",
      0xffcf59,
      0.398 * sin(a),
      0.398 * cos(a),
      0,
      0.072,
      0.126,
      0.094,
      "gold",
      null,
      0,
      0,
      -a,
    );
  }
  obj(
    "box",
    0xffcf51,
    0,
    0,
    0,
    0.231,
    0.231,
    0.091,
    "gold",
    null,
    0,
    0,
    pi / 4,
  );
  flush(g, false);
  halo(g, V(), 0xffa121, 1.74, 0.56);
  return { q, x, jump, g, taken: false };
});
function stampRun() {
  for (let m of stamps) {
    let { g, taken, x, q, jump } = m;
    g.visible = trial && (!taken || time - m.picked < 0.42);
    if (taken) continue;
    if (!g.visible) continue;
    g.position.y =
      (river(q) ? 0 : q > 59 ? 0.29 : H(x, q)) +
      (jump ? 1.77 : 0.84) +
      0.061 * sin(time * 4);
    g.rotation.y = 0.54 * sin(q + time * 2.7);
    if (abs(s - q) < 0.59 && abs(u - x) < 0.59 && (!jump || jumpY > 0.45)) {
      m.taken = true;
      m.picked = time;
      m.at = g.position.clone();
      medals++;
      boost = time + 1.15;
      note(698, 0.38, 0.16);
      note(1396, 0.63, 0.094, "sine", 0.34, 0.08);
    }
  }
  if (trial && apex && !finishTime) {
    finishTime = max(0.01, arrive - 3.9 - medals * 1.5 + hits * 2);
    if (!replaying) best = min(best, finishTime);
    completion(true);
    try {
      if (!replaying) localStorage.setItem("dewdrop-foundry-v1", best);
    } catch {}
  }
}

// The foundry course
const races = group(),
  tape = group(races),
  flashes = [];
const stripes = 0xeb862a,
  carbon = 0x20272a;
const hazards = [
  [7, 1],
  [13.4, 0],
  [18, -1],
  [22, 0],
  [28, 1],
  [33.5, -1],
  [39, 1],
  [43, 0],
  [47.6, -1],
  [51, 0],
  [55.2, 1],
  [59, 0],
  [63, -1],
  [66, 0],
  [71, 1],
  [76, 0],
];
const localNames = [
  "COBALT",
  "VAPOR",
  "NICKEL",
  "KRAKEN",
  "DRIFT",
  "COBRA",
  "ONYX",
  "KESTREL",
  "ASPHALT",
  "DELTA",
  "NITRO",
  "CHROME",
];
let rider = "",
  logbook = [],
  hits = 0,
  stunned = 0,
  flash = 0,
  runFrames = 0,
  lastMask = -1,
  runEvents = [],
  finalRun = null,
  closedPanel = false;
let replaying = false,
  maskIndex = 0,
  mask = 0;
const referenceRun = {
  events: [
    [0, 65],
    [219, 69],
    [244, 65],
    [246, 69],
    [247, 65],
    [260, 69],
    [261, 65],
    [275, 69],
    [276, 65],
    [289, 69],
    [290, 65],
    [303, 69],
    [304, 65],
    [317, 69],
    [318, 65],
    [332, 69],
    [333, 65],
    [338, 73],
    [356, 105],
    [371, 97],
    [378, 65],
    [381, 73],
    [382, 65],
    [401, 73],
    [402, 65],
    [422, 73],
    [423, 97],
    [435, 105],
    [436, 97],
    [437, 69],
    [461, 101],
    [470, 97],
    [482, 65],
    [486, 69],
    [487, 65],
    [509, 69],
    [510, 65],
    [513, 73],
    [531, 105],
    [545, 97],
    [552, 65],
    [553, 73],
    [554, 65],
    [574, 73],
    [575, 65],
    [595, 73],
    [596, 65],
    [601, 97],
    [609, 105],
    [610, 97],
    [622, 105],
    [623, 97],
    [625, 65],
    [635, 69],
    [666, 65],
    [675, 69],
    [676, 65],
    [696, 97],
    [699, 101],
    [700, 97],
    [723, 101],
    [724, 65],
    [738, 69],
    [739, 65],
    [753, 69],
    [754, 65],
    [757, 73],
    [788, 65],
    [796, 73],
    [797, 97],
    [818, 105],
    [819, 65],
    [840, 73],
    [841, 65],
    [854, 73],
    [855, 65],
    [856, 69],
    [888, 65],
    [889, 97],
    [908, 101],
    [909, 97],
    [910, 65],
    [931, 69],
    [932, 65],
    [933, 73],
    [951, 105],
    [964, 97],
    [972, 65],
    [974, 73],
    [975, 65],
    [997, 73],
    [998, 65],
    [1019, 73],
    [1020, 65],
    [1033, 73],
    [1034, 97],
    [1048, 105],
    [1049, 97],
    [1058, 65],
    [1062, 73],
    [1063, 65],
    [1076, 73],
    [1077, 69],
    [1095, 101],
    [1110, 97],
    [1117, 65],
    [1123, 69],
    [1124, 65],
    [1144, 69],
    [1145, 65],
    [1148, 97],
    [1156, 105],
    [1184, 73],
    [1189, 65],
    [1207, 73],
    [1208, 65],
    [1215, 97],
    [1230, 105],
    [1231, 97],
    [1241, 65],
    [1244, 73],
    [1245, 65],
    [1259, 73],
    [1260, 65],
    [1273, 73],
    [1274, 65],
    [1287, 73],
    [1288, 65],
    [1291, 97],
    [1299, 101],
    [1327, 69],
    [1330, 65],
    [1344, 69],
    [1345, 97],
    [1366, 101],
    [1367, 65],
    [1389, 69],
    [1390, 65],
    [1396, 73],
    [1428, 65],
    [1429, 97],
    [1448, 105],
    [1449, 97],
    [1450, 65],
    [1470, 73],
    [1471, 65],
    [1472, 69],
    [1488, 65],
    [1504, 97],
    [1526, 65],
  ],
  frames: 2013,
};
let onlineURL = "https://dewdrop-brass-run.nicecourt64.chatgpt.site/api/board";
try {
  rider = localStorage.getItem("dr-rider") || "";
  logbook = JSON.parse(localStorage.getItem("dr-history") || "[]");
} catch {}
if (!rider)
  rider =
    crypto.randomUUID?.() ||
    Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
try {
  localStorage.setItem("dr-rider", rider);
} catch {}
const $ = (s) => document.getElementById(s);
const timestr = (n) => n.toFixed(2) + "s";
const units = hazards.map(([q, d], i) => {
  let g = group(races);
  let h = river(q) ? 0 : q > 59 && q < 76 ? 0.19 : H(0, q);
  g.position.copy(P(d, h, q));
  let len = d ? 2.36 : 3.98;
  obj("round", carbon, 0, 0.259, 0, len, 0.49, 0.32, "gold");
  for (let k = 0; k < 8; k++)
    obj(
      "box",
      k % 2 ? 0xd37414 : 0xffae35,
      -len * 0.44 + k * 0.123 * len,
      0.267,
      0.172,
      len * 0.057,
      0.443,
      0.035,
      "gold",
      null,
      0,
      0,
      -0.44,
    );
  for (let j of [-1, 1]) {
    obj("rod", brass, j * 0.48 * len, 0.3, 0, 0.14, 0.67, 0.14, "gold");
    obj("rod", 0x930e07, j * 0.48 * len, 0.66, 0, 0.113, 0.16, 0.113, "gold");
    obj("ball", 0xff8862, j * 0.48 * len, 0.75, 0, 0.075, 0.062, 0.075, mica);
    halo(g, V(j * 0.48 * len, 0.71, 0.124), 0xff3b04, 0.88, 0.79);
  }
  flush(g, false);
  return { q, d, g, hit: false };
});
// Exit arch, chequerboard band and timing lights
let exit = group(races);
exit.position.copy(spiral(12.88));
exit.rotation.y = 12.88 - pi * 0.5;
for (let d of [-1, 1]) {
  obj("rod", carbon, d * 1.52, 1.52, 0, 0.116, 3.98, 0.116, "gold");
  for (let j = 0; j < 7; j++)
    obj(
      "rod",
      brass,
      d * 1.52,
      0.04 + j * 0.49,
      0,
      0.133,
      0.119,
      0.133,
      "gold",
    );
  halo(exit, V(d * 1.52, 3.46, 0.08), 0xff730a, 1.52);
}
obj("round", carbon, 0, 3.09, 0, 3.51, 0.91, 0.31, "gold");
for (let j = 0; j < 18; j++)
  for (let k = 0; k < 2; k++) {
    obj(
      "box",
      (j + k) % 2 ? cream : ink,
      (j - 8.5) * 0.178,
      2.52 + k * 0.17,
      0,
      0.18,
      0.18,
      0.069,
    );
    obj(
      "box",
      (j + k) % 2 ? cream : ink,
      (j - 8.5) * 0.157,
      0.13,
      k * 0.18,
      0.157,
      0.068,
      0.181,
      "base",
      null,
      0,
      0,
      0.0,
    );
  }
flush(exit, false);
const banner = document.createElement("canvas");
banner.width = 768;
banner.height = 142;
let bc = banner.getContext("2d");
bc.fillStyle = "#101416";
bc.fillRect(0, 0, 768, 142);
bc.fillStyle = "#ffb237";
bc.textAlign = "center";
bc.font = "italic 1000 126px Arial";
bc.fillText("FINISH", 384, 117);
let signTex = new T.CanvasTexture(banner);
signTex.colorSpace = T.SRGBColorSpace;
let gateBoard = mesh(
  new T.PlaneGeometry(3.21, 0.56),
  new T.MeshBasicMaterial({ map: signTex, side: T.DoubleSide }),
  exit,
);
gateBoard.position.set(0, 3.19, 0.166);
for (let i = 0; i < 60; i++) {
  let a = (tau * i) / 60;
  let pt = detail(
    tape,
    "box",
    i % 3 ? stripes : cream,
    0,
    0,
    0,
    0.047,
    0.142,
    0.017,
    "gold",
  );
  flashes.push(pt);
}
for (let z = 1; z < 76; z += 2.6) {
  for (let d of [-1, 1]) {
    let p = P(d * 2.39, river(z) ? -0.1 : z >= 59 ? 0.16 : H(d * 2.39, z), z);
    obj("rod", carbon, p.x, p.y + 0.286, p.z, 0.072, 0.69, 0.072, "gold");
    obj("rod", stripes, p.x, p.y + 0.53, p.z, 0.078, 0.16, 0.078, "gold");
    obj("ball", 0xff8832, p.x, p.y + 0.642, p.z, 0.071, 0.061, 0.071, mica);
  }
}
flush(races, false);
let obstacles = 0;
function recordButtons(K) {
  let mask =
    !!K.w * 1 +
    !!K.s * 2 +
    !!K.a * 4 +
    !!K.d * 8 +
    !!K.shift * 16 +
    !!(K[" "] || time < hopUntil) * 32 +
    !!(K.e || time < useUntil) * 64;
  if (mask !== lastMask) {
    runEvents.push([runFrames, mask]);
    lastMask = mask;
  }
  runFrames++;
}
function completion(done) {
  if (replaying) {
    if (done) finalRun = { score: finishTime, sent: true };
    return;
  }
  let entry = {
    when: Date.now(),
    done,
    raw: max(0, time - 3.9),
    count: medals,
    hits,
    score: finishTime,
    progress: Math.round(((s + climb * 1.49) / 97.37) * 100),
  };
  logbook.unshift(entry);
  try {
    localStorage.setItem("dr-history", JSON.stringify(logbook));
  } catch {}
  if (!done) return;
  finalRun = entry;
  closedPanel = false;
  for (let j = 0; j < 6; j++)
    note(
      [146, 293, 440, 587, 880, 1174][j],
      2,
      0.117,
      "triangle",
      0,
      j * 0.083,
    );
}
function updateCourse() {
  races.visible = trial;
  if (!trial) return;
  for (let o of units) {
    o.g.position.x = path(o.q) + o.d * (1 + 0.297 * sin(time * 2.2 + o.q));
    o.g.position.y = river(o.q) ? 0 : o.q > 59 && o.q < 76 ? 0.19 : H(0, o.q);
  }
  tape.visible = apex;
  if (apex) {
    let t = time - arrive;
    flashes.forEach((g, i) => {
      g.position
        .copy(pin)
        .add(
          V(
            sin(i * 2.4) * t * 2.8,
            1 + t * (3 + (i % 8)) - 4 * t * t,
            cos(i * 2.4) * t * 2.8,
          ),
        );
      g.rotation.set(t * 4, i + t * 7, i);
    });
    if (t > 1.17 && !closedPanel && $("board").hidden) showBoard();
  }
}
function rows(contents) {
  let list = $("scores");
  list.replaceChildren();
  for (let cells of contents) {
    let row = document.createElement("div");
    for (let v of cells) {
      let e = document.createElement("span");
      e.textContent = v;
      row.append(e);
    }
    list.append(row);
  }
}
let sheet = 0;
function showBoard() {
  $("board").hidden = false;
  keys = {};
  $("finish").textContent = replaying
    ? "REPLAY   /   11.65s"
    : finalRun
      ? "FINISH   /   " + timestr(finalRun.score)
      : "RUN HISTORY";
  $("splits").textContent = replaying
    ? "29.65s raw   •   12 seals   •   No hits   •   Automated run"
    : finalRun
      ? timestr(finalRun.raw) +
        "   •   " +
        medals +
        " seals   •   " +
        hits +
        " strikes   •   PB " +
        timestr(best)
      : "Best on this device   " + (isFinite(best) ? timestr(best) : "—");
  $("send").hidden = !finalRun || finalRun.sent;
  $("retry").textContent = trial ? "Race again" : "Start race";
  localTimes();
}
function localTimes() {
  sheet++;
  $("status").textContent =
    "Saved on this device   •   " + logbook.length + " attempts";
  rows(
    logbook.map((r, i) => [
      "#" + (logbook.length - i),
      new Date(r.when).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      r.count + "/12",
      r.done ? timestr(r.score) : "DNF " + r.progress + "%",
    ]),
  );
}
async function standings(send = false) {
  let request = ++sheet;
  $("status").textContent = send ? "Verifying replay…" : "Loading times…";
  try {
    let r = await fetch(
      onlineURL,
      send
        ? {
            method: "POST",
            headers: { "Content-Type": "text/plain" },
            body: JSON.stringify({
              rider,
              events: runEvents,
              frames: runFrames,
            }),
          }
        : { cache: "no-store" },
    );
    if (!r.ok) throw Error("Unavailable");
    let data = await r.json();
    if (send && finalRun) {
      finalRun.sent = true;
      $("send").hidden = true;
      try {
        localStorage.setItem("dr-history", JSON.stringify(logbook));
      } catch {}
    }
    if (request !== sheet) return;
    $("status").textContent =
      (data.rank
        ? "You placed #" + data.rank + "   •   " + data.name
        : "Fastest run per rider") +
      "   /   " +
      data.count +
      " riders";
    rows(
      data.rows.map((r, i) => [
        String(i + 1).padStart(2, "0"),
        r.name,
        r.seals + "/12",
        timestr(r.score / 1000),
      ]),
    );
    if (!data.count)
      $("status").textContent = "No published times yet. Set the first one.";
  } catch {
    if (request === sheet)
      $("status").textContent = send
        ? "Time saved locally. Could not submit."
        : "Offline. Your run history is still available.";
  }
}
function closeBoard() {
  closedPanel = true;
  $("board").hidden = true;
}
$("watch").onclick = () => {
  sound();
  if (trial && time > 3.9 && !finishTime) completion(false);
  trial = true;
  tour = false;
  reset();
  replaying = true;
};
$("hide").onclick = closeBoard;
$("retry").onclick = () => {
  sound();
  closeBoard();
  if (trial && time > 3.9 && !finishTime) completion(false);
  trial = true;
  tour = false;
  reset();
};
$("runs").onclick = showBoard;
$("local").onclick = localTimes;
$("online").onclick = () => standings();
$("send").onclick = () => standings(true);

let useUntil = -1,
  hopUntil = -1,
  keys = {},
  tour = capture,
  drag = 0,
  tilt = 0,
  inspect = false,
  grab = false,
  index = 0,
  orb = 2.52,
  offset = 0,
  climb = 0,
  arrive = -1,
  idle = 0,
  sizeDrop = 0.73,
  landing = false;
let viewTo = V(),
  rot = 0,
  bankY = 0;
let hud = document.querySelector("#hint"),
  goal = document.querySelector("#goal"),
  petals = document.querySelector("#petals");
function reset() {
  cutMusic();
  replaying = false;
  maskIndex = mask = 0;
  hits = stunned = flash = runFrames = 0;
  lastMask = -1;
  runEvents = [];
  finalRun = null;
  closedPanel = false;
  units.forEach((m) => (m.hit = false));
  closeBoard();
  closedPanel = false;
  u =
    s =
    time =
    pace =
    speed =
    jumpY =
    velocityY =
    angle =
    stepDistance =
    drive =
    climb =
    level =
    drag =
    tilt =
    index =
    offset =
    idle =
    lastStep =
      0;
  medals = finishTime = boost = 0;
  stamps.forEach((m) => {
    m.taken = false;
    m.g.scale.setScalar(1);
    m.g.position.copy(P(m.x, 0, m.q));
  });
  useUntil = hopUntil = -1;
  bloom.fill(-100);
  landing = apex = climbing = grab = sailing = inspect = false;
  beat = spinning = arrive = -1;
  orb = 2.52;
  pin.copy(floorAt(0, 0));
  resetTrail();
  damp.forEach((g) => (g.visible = false));
}
function tick() {
  const dt = 1 / 60,
    t = (time += dt);
  clock.value = t;
  let K = tour
    ? {
        w:
          t > 5.04 &&
          !(t > 26.48 && t < 28.16) &&
          !(t > 54.32 && t < 56.03) &&
          !(t > 47.2 && t < 48.63),
        e: true,
        " ": (s > 11 && s < 11.27) || (s > 60.3 && s < 60.55),
      }
    : keys;
  if (replaying) {
    if (referenceRun.events[maskIndex]?.[0] === runFrames)
      mask = referenceRun.events[maskIndex++][1];
    K = {
      w: mask & 1,
      s: mask & 2,
      a: mask & 4,
      d: mask & 8,
      shift: mask & 16,
      " ": mask & 32,
      e: mask & 64,
    };
  }
  if (trial && !finishTime) recordButtons(K);
  // SIMULATION START
  let dx = +!!K.d - !!K.a,
    dz = +!!K.w - !!K.s;
  let move = trial
    ? boost > time
      ? 4.13
      : K.shift
        ? 3.29
        : 2.55
    : K.shift
      ? 2.84
      : 1.36;
  if (trial && t < stunned) dz = 0;
  speed += (dz * move - speed) * 0.153;
  pace += (dx * move - pace) * 0.17;
  let old = s,
    oldU = u,
    prev = climb;
  let msg = "",
    act = K.e || t < useUntil;
  if (t > 3.64 && !landing) {
    landing = true;
    note(420, 0.431, 0.239, "sine", 0, 0, 1190);
    note(3200, 1.45, 0.37, "noise", 0, 0, 352);
    note(179, 0.55, 0.13, "sine", 0, 0.081, 590);
  }
  if (!climbing) {
    u = clamp(u + pace * dt, -1.69, 1.69);
    if (!dx && dz) u *= trial ? 0.997 : 0.983;
    if (s > 75) u *= 0.94;
    s = clamp(s + speed * dt, 0, 78);
    if (!index && t < 3.9) s = 0;
    if (index === 2 && spinning < 0) {
      s = min(s, 66.54);
      if (s > 64) {
        msg = "E  ·  Wind the watch";
        if (act) {
          spinning = t;
          note(956, 0.81, 0.21, "triangle");
          note(760, 1, 0.17, "noise");
          orb = 70;
        }
      }
    }
    if (index < 3 && (index !== 2 || spinning >= 0)) {
      if (!grab) {
        s = min(s, orb - 2.37);
        if (s > orb - 3.98 && t > 3.9 && (index !== 2 || t - spinning > 1)) {
          msg = "E  ·  Roll the dew";
          if (act) grab = true;
        }
      }
      if (grab) {
        orb = max(orb, s + 2.42);
        offset += (u - offset) * 0.08;
        if (orb >= targets[index]) {
          bloom[index] = t;
          index++;
          grab = false;
          offset = 0;
          orb = index === 1 ? 47 : 70;
          for (let k = 0; k < 5; k++)
            note(
              [523, 659, 784, 1046, 1318][k],
              2,
              0.12,
              "sine",
              -0.46 + 0.22 * k,
              k * 0.122,
            );
        }
      }
    }
    if (index >= 1 && !sailing && old < 26) {
      s = min(s, 25.79);
      if (s > 25.4) {
        msg = "E  ·  Board the leaf";
        if (act && s > 25.4) {
          sailing = true;
          board = t;
          note(1240, 1.2, 0.176, "noise");
        }
      }
    }
    if (sailing) {
      s = max(s, 25.4);
      if (s >= 45.26) {
        sailing = false;
      }
    }
    if (index >= 1) s = max(s, old >= 45.26 ? 45.26 : 0);
    if (index === 3 && s >= 77.91) {
      msg = "E  ·  Climb the sunflower";
      if (act) {
        climbing = true;
        s = 78;
        u = 0;
      }
    }
  }
  if (climbing) {
    if (apex && trial) speed = 0;
    if (apex && !trial && speed < -0.15) {
      apex = false;
      arrive = -1;
    }
    climb = clamp(climb + (speed * dt) / 1.49, 0, 13);
    level = 1.76 * climb + 0.43 * S(11, 13, climb);
    if (climb >= 13 && !apex) {
      apex = true;
      arrive = t;
      for (let i = 0; i < 7; i++)
        note(
          293.66 * 2 ** ([0, 4, 7, 9, 12, 16, 19][i] / 12),
          3,
          0.14,
          "sine",
          0,
          0.18 * i,
        );
    }
  }
  // SIMULATION END
  let dist = hypot(s - old, u - oldU, (climb - prev) * 3.47);
  stepDistance += dist;
  drive += (min(1, dist * 40) - drive) * 0.12;
  idle = dist < 0.003 ? idle + dt : 0;
  let desired = climbing
    ? pi * 0.5 - climb
    : Math.atan(path(s + 0.5) - path(s - 0.5)) + (0.79 * pace) / move;
  let da = atan2(sin(desired - angle), cos(desired - angle));
  angle += 0.086 * da;
  turn += (clamp(da, -0.7, 0.7) - turn) * 0.13;
  let height = H(u, s);
  if (sailing) height = 0.103 + 0.044 * sin(t * 2.1);
  else if (s > 59 && s < 77)
    height = mix(
      height,
      0.18 + 0.18 * S(59, 60, s) * (1 - S(64, 65, s)),
      S(59, 60, s) * (1 - S(76, 77, s)),
    );
  if (s > 62 && s < 73 && u > 0)
    height += 0.92 * (1 - S(3.88, 4.64, hypot(path(s) + u - wx, s - 68)));
  if (climbing) {
    pin.copy(spiral(climb));
    pin.y = level;
  } else pin.copy(P(u, height, s));
  hero.value.copy(pin);
  remember();
  // JUMP START
  if ((K[" "] || t < hopUntil) && jumpY <= 0 && !climbing) {
    hopUntil = -1;
    velocityY = 4.63;
    note(353, 0.21, 0.066, "sine", 0, 0, 728);
  }
  velocityY -= dt * 12.23;
  jumpY += velocityY * dt;
  if (jumpY < 0) {
    if (velocityY < -2) note(1314, 0.31, 0.16, "noise");
    jumpY = velocityY = 0;
  }
  if (trial && !apex) {
    for (let m of units) {
      if (
        !m.hit &&
        old < m.q &&
        s >= m.q &&
        jumpY < 0.57 &&
        (!m.d || abs(u - m.d * (1 + 0.297 * sin(time * 2.2 + m.q))) < 1.38)
      ) {
        m.hit = true;
        hits++;
        stunned = t + 0.64;
        flash = t + 0.98;
        speed *= 0.04;
        boost = 0;
        note(121, 0.45, 0.21, "triangle", 0, 0, 33);
        note(840, 0.39, 0.33, "noise", 0, 0, 236);
      }
    }
  }
  // JUMP END
  pose();
  stampRun();
  updateCourse();
  if (!capture) {
    hud.textContent = tour
      ? "V  ·  Take control"
      : t < 3.87
        ? "Catch the falling dew"
        : apex
          ? "In full bloom   ·   R to restart"
          : msg || (!audio ? "Move to start sound" : "");
    goal.textContent = climbing
      ? "Sunflower summit"
      : sailing
        ? "Glass River"
        : s > 59
          ? "The watchmaker"
          : s > 45
            ? "Mushroom Cathedral"
            : "Strawberry Valley";
    petals.textContent = "✦".repeat(index) + "✧".repeat(3 - index);
    document.querySelector("#trial").textContent = trial
      ? "Free ride"
      : "Brass Run";
    if (trial) {
      petals.textContent = medals + "/12";
      goal.textContent = finishTime
        ? "Best " + best.toFixed(2) + "s"
        : max(0, t - 3.9 - medals * 1.5 + hits * 2).toFixed(2) + "s";
      if (replaying) hud.textContent = "Replay   ·   R to race";
      else if (finishTime)
        hud.textContent =
          finishTime.toFixed(2) +
          "s   ·   " +
          (medals === 12 ? "All seals" : "R to retry");
      else if (t < 3.89)
        hud.textContent = "Jump or dodge   ·   Hit +2s   ·   Seal −1.5s";
      else if (t < flash) hud.textContent = "Impact  +2s";
      else if (!msg && units.some((m) => m.q > s && m.q - s < 2.1 && !m.d))
        hud.textContent = "Jump";
      else if (!msg) hud.textContent = boost > t ? "Speed boost" : "";
    }
  }
  score();
  if (trial) {
    let sprint = clamp(speed / 4.13, 0, 1);
    camera.fov +=
      (49 +
        29 * (1 - S(0.43, 1.08, camera.aspect)) +
        sprint * 3.1 -
        camera.fov) *
      0.052;
    camera.updateProjectionMatrix();
  }
  let cave = (mood.value = S(45, 50, s) * (1 - S(55, 61, s)));
  fill.intensity = 0.743 - 0.51 * cave;
  sun.intensity = 3.31 - 2.61 * cave;
  scene.fog.color.copy(C(0xf7d6a5)).lerp(C(0x463154), cave);
  scene.fog.density = 0.015 + 0.041 * cave - 0.007 * S(7, 22, level);
  for (let [i, g] of flowers.entries()) {
    let a = S(0.0, 1.83, t - bloom[i]) * (bloom[i] >= 0);
    g.scale.set(0.19 + 0.58 * a, 0.8 - 0.14 * a, 0.19 + 0.58 * a);
    g.rotation.y = t * 0.13;
  }
  wheels.forEach(
    ([g, n], j) =>
      (g.rotation.y =
        (j ? pi / n : 0) +
        (j ? -2 : 1) * (spinning > 0 ? (t - spinning) * 0.86 : 0)),
  );
  let boat = sailing ? s : s < 26 ? 25.4 : 45.26;
  raft.position
    .copy(P(sailing ? u : 0, -0.214 + 0.044 * sin(t * 2.1), boat))
    .add(V(-sin(angle) * 2.95, 0, cos(angle) * 2.95));
  raft.rotation.set(0.019 * sin(t), -angle, 0.027 * sin(t * 2.3), "YXZ");
  pool.scale.setScalar(0.05 + S(3.62, 4.27, t) * 0.95);
  pool.visible = t > 3.62;
  summit.scale.setScalar(
    0.54 + 1.88 * S(12.32, 13.68, climb + (apex ? (t - arrive) * 0.83 : 0)),
  );
  for (let { g, q, p } of companions) {
    let v = S(q - 1.11, q - 0.18, orb);
    g.visible = index === 0 && v < 1;
    g.position.copy(p).lerp(floorAt(offset, orb, 0.69), v);
    g.scale.setScalar(1 - 0.81 * v);
  }
  let fall = index === 2 ? t - spinning : t - 3;
  let heightD = index === 2 ? 3 : 3.54;
  drop.copy(floorAt(offset, orb, 0.69 + (index === 2 ? 0.18 : 0)));
  if (index === 0 || index === 2)
    drop.y = mix(heightD, drop.y, clamp(fall / 0.641, 0, 1) ** 2);
  sizeDrop =
    0.685 +
    0.046 * sin(t * 3.7) +
    0.083 * S(6, 7, s) +
    0.066 * S(11.9, 12.9, s);
  if (index < 3)
    sizeDrop *= 1 - 0.984 * S(targets[index] - 0.61, targets[index], orb);
  stretch.value =
    1 +
    0.054 * sin(t * 5) +
    0.22 * S(0.07, 0.61, fall) * (1 - S(0.62, 0.67, fall)) -
    0.42 * exp(-abs(fall - 0.67) * 11);
  ao.position.copy(floorAt(offset, orb, 0.054 + (index === 2 ? 0.18 : 0)));
  ao.visible = index < 3 && (index !== 2 || spinning > 0);
  if (grab) {
    let q = damp[floor(stepDistance * 2) % 18];
    q.visible = true;
    q.position.copy(floorAt(offset, orb, 0.041));
  }
  let splash = index === 2 ? fall - 0.64 : t - 3.64;
  drops.forEach((g, i) => {
    g.visible = splash >= 0 && splash < 0.74 && ao.visible;
    if (g.visible) {
      let v = splash,
        r = 0.53 + v * (1.3 + (i % 5) * 0.6);
      g.position
        .copy(ao.position)
        .add(
          V(
            r * cos(i * 2.4),
            v * (2.49 + (i % 7) * 0.63) - 9.52 * v * v,
            r * sin(i * 2.4),
          ),
        );
      g.scale.setScalar(0.069 * (1 - v));
    }
  });
  waves.forEach((g, i) => {
    let v = sailing ? (t * 0.61 + i * 0.25) % 1 : splash - i * 0.109;
    g.visible =
      v >= 0 && v < 1 && (!index || sailing || (index === 2 && spinning > 0));
    g.position.copy(sailing ? pin : ao.position);
    g.position.y = sailing ? -0.14 : g.position.y + 0.04;
    g.scale.setScalar(0.15 + v * 2.5);
    g.material.opacity = 0.53 * (1 - v);
  });
  fish.forEach((g, i) => {
    g.position.set(
      sin(t * 0.4 + i * 3) * 6,
      -0.61 + 0.13 * sin(i + t),
      -29 - i * 1.12 + 0.39 * cos(t),
    );
    g.rotation.y = cos(t * 0.4 + i * 3) > 0 ? 0 : pi;
    g.rotation.z = 0.067 * sin(i + t * 6);
  });
  flock.forEach(({ g, pos, kind, wings }, i) => {
    let a = t * 0.95 + i * 2.22;
    if (wings.length) {
      g.position
        .copy(pos)
        .add(V(1.64 * cos(a), 0.62 * sin(a * 1.36), 1.3 * sin(a)));
      g.rotation.y = a + pi;
      if (i === 15 && idle > 0.6 && t > 5)
        g.position.lerp(
          pack.position.clone().add(V(0, 0.62, 0)),
          S(0.45, 1.81, idle) * S(5, 6, t),
        );
      wings.forEach(
        (w, k) =>
          (w.rotation.z =
            (k ? 1 : -1) *
            (0.51 + 0.77 * sin((kind === "bee" ? 89 : 16) * t + i))),
      );
    } else if (kind === "ant") {
      let x = ((i * 0.84 + t * 0.91) % 9) - 4.5;
      g.position.copy(floorAt(x, 9 + 0.21 * sin(x), 0.054));
      g.rotation.y = -pi / 2;
    } else g.position.z = pos.z + 0.39 * sin(a);
  });
  dust.position.set(
    0.56 * sin(t * 0.4),
    0.31 * sin(t * 0.62),
    0.65 * cos(t * 0.341),
  );
  let intro = 1 - S(1.31, trial ? 4.7 : 7.37, t),
    summ = arrive < 0 ? 0 : S(0, 6.6, t - arrive);
  let orbit =
    1.79 * intro + (trial ? 0.18 : 0.59) * sin(s * 0.252) * (1 - intro) + drag;
  let radius =
    6.91 + 0.79 * sin(0.31 * s) + 1.2 * S(24, 30, s) * (1 - S(41, 46, s));
  let high =
    (trial ? 3.43 : 2.89) + 0.65 * sin(s * 0.48) + S(23, 29, s) * 1.36 + tilt;
  if (s > 44) high -= 0.83 * S(44, 48, s) * (1 - S(56, 60, s));
  if (s > 55 && s < 65) {
    orbit = mix(orbit, 0.04 + drag, S(55, 58, s) * (1 - S(61, 65, s)));
  }
  if (trial) {
    high =
      4.07 +
      0.49 * sin(0.23 * s) +
      1.4 * S(19, 27, s) * (1 - S(41, 47, s)) +
      tilt -
      0.99 * intro;
    radius = 6.9 - 0.76 * S(39, 44, s) * (1 - S(56, 60, s));
  }
  if (s > 60 && s < 72) radius -= 1.1 * S(60, 63, s) * (1 - S(68, 72, s));
  let bench = S(63.8, 66.45, s) * (1 - S(71, 77, s));
  orbit = mix(orbit, 0.18 + drag, bench);
  high += bench * 4.32;
  let target = pin
    .clone()
    .add(V(0, 1.23 + 0.85 * intro, 0))
    .lerp(P(0, 1.49, s + 2.41), 0.52);
  if (trial) target.x += u * 0.15;
  let eye = target
    .clone()
    .add(V(sin(orbit) * radius, high - target.y + height, cos(orbit) * radius));
  if (trial)
    eye.x = mix(eye.x, path(s) + sin(orbit) * radius + u * 0.16, 1 - intro);
  if (s > 75) {
    let k = S(75, 78, s),
      a =
        climb +
        drag +
        summ * 2.06 -
        (trial ? 0.83 * S(8, 12, climb) * (1 - summ) : 0);
    let out = spiral(a, 9 + summ * 8);
    out.y = level + 3.46 + summ * 7.9 + 1.85 * S(11.9, 13, climb);
    eye.lerp(out, k);
    target.lerp(pin.clone().add(V(0, 1.14, 0)), k);
    target.y -= summ * 6;
  }
  if (inspect) eye.lerp(target, 0.24);
  camera.position.lerp(eye, t < 0.02 ? 1 : trial ? 0.093 : 0.132);
  viewTo.lerp(target, t < 0.02 ? 1 : trial ? 0.103 : 0.135);
  camera.lookAt(viewTo);
  camera.updateMatrixWorld();
  sky.position.copy(camera.position);
  if (trial)
    for (let m of stamps)
      if (m.taken && m.g.visible) {
        let v = S(0, 0.42, time - m.picked);
        m.g.position
          .copy(m.at)
          .lerp(V(0.748, 0.868, 0.26).unproject(camera), v);
        m.g.scale.setScalar(1 - 0.992 * v);
        m.g.rotation.y += 0.19;
      }
}
function render() {
  if (s > 11 && s < 55) {
    mirrorCam.copy(camera);
    mirrorCam.position.y = -0.314 - camera.position.y;
    mirrorCam.up.set(0, -1, 0);
    mirrorCam.lookAt(viewTo.x, -0.314 - viewTo.y, viewTo.z);
    mirrorCam.updateMatrixWorld();
    matProj.multiplyMatrices(
      mirrorCam.projectionMatrix,
      mirrorCam.matrixWorldInverse,
    );
    water.visible = false;
    ground.visible = false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene, mirrorCam);
    ground.visible = true;
    water.visible = true;
  }
  let p = drop.clone().project(camera),
    a = head.position.clone().project(camera),
    z = -drop.clone().applyMatrix4(camera.matrixWorldInverse).z;
  lens.value.set(
    0.5 + 0.5 * p.x,
    0.5 + 0.5 * p.y,
    ao.visible && z > 0
      ? (0.5 * sizeDrop * camera.projectionMatrix.elements[5]) / z
      : 0,
    z,
  );
  pipUV.value.set(0.5 + 0.5 * a.x, 0.5 + 0.5 * a.y);
  renderer.setRenderTarget(frame);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(screen, ortho);
}
reset();
if (capture) {
  sound();
  document.body.classList.add("clean");
  window.direct = (i, draw = true) => {
    tick();
    if (draw) render();
    return [s.toFixed(2), index, climb.toFixed(2), renderer.info.render.calls];
  };
} else {
  function press(k) {
    if (!$("board").hidden) {
      if (k === "escape") closeBoard();
      else if (k === "r") $("retry").click();
      return;
    }
    if (replaying && !["r", "v", "t", "h", "b"].includes(k)) return;
    if (
      trial &&
      (k === "r" || k === "t" || k === "v") &&
      time > 3.9 &&
      !finishTime
    )
      completion(false);
    sound();
    keys[k] = true;
    if (k === "e") useUntil = time + 0.27;
    if (k === " ") hopUntil = time + 0.16;
    if (k === "t") {
      trial = !trial;
      tour = false;
      reset();
      resize();
    }
    if (k === "v") {
      trial = false;
      tour = !tour;
      if (tour) {
        reset();
        resize();
      }
    }
    if (k === "r") {
      tour = false;
      reset();
      resize();
    }
    if (k === "h") {
      if (trial && finishTime) closeBoard();
    }
    if (k === "h") document.body.classList.toggle("clean");
    if (k === "f") inspect = !inspect;
    if (k === "b") {
      muted = !muted;
      bus.gain.setTargetAtTime(muted ? 0 : 0.78, audio.currentTime, 0.025);
    }
    if (["w", "a", "s", "d", " "].includes(k)) tour = false;
  }
  addEventListener("keydown", (e) => {
    if (!e.repeat) press(e.key.toLowerCase());
  });
  addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = false));
  addEventListener("blur", () => (keys = {}));
  for (let b of document.querySelectorAll("button")) {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      press(b.dataset.k);
    };
    b.onlostpointercapture = () => (keys[b.dataset.k] = false);
  }
  let c = renderer.domElement;
  c.onpointerdown = (e) => {
    sound();
    c.setPointerCapture(e.pointerId);
  };
  c.onpointermove = (e) => {
    if (c.hasPointerCapture(e.pointerId)) {
      drag += e.movementX * 0.008;
      tilt = clamp(tilt + e.movementY * 0.017, -1, 3);
    }
  };
  addEventListener("pagehide", (e) => {
    if (!e.persisted && trial && !replaying && !finishTime && time > 3.9)
      completion(false);
  });
  let stamp = performance.now(),
    accum = 1 / 60;
  function loop(now) {
    accum += min(0.14, (now - stamp) / 1000);
    stamp = now;
    if (!$("board").hidden) {
      accum = 0;
      requestAnimationFrame(loop);
      return;
    }
    if (accum >= 1 / 60) {
      while (accum >= 1 / 60) {
        tick();
        accum -= 1 / 60;
      }
      render();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
