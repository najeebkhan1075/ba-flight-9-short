// British Airways Flight 9 (1982): 747 flew through Mount Galunggung
// volcanic ash at night, all four engines flamed out, 16-minute glide,
// engines restarted in clean air, sandblasted windscreen, landed Jakarta,
// everyone survived. Ash = powdered rock/glass, glaze-in-oven analogy.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 165, el: 20 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 162 },
  11: { az: 165, el: 20 }, 12: { az: 165, el: 18 }, 13: { az: 165, el: 20 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private airport = new THREE.Group(); private skyfield = new THREE.Group();
  private dragstrip = new THREE.Group(); private scalesSet = new THREE.Group();
  private busSet = new THREE.Group(); private hangar = new THREE.Group();
  private plane = new THREE.Group(); private glider = new THREE.Group();
  private bus = new THREE.Group(); private flag = new THREE.Group();
  private fans: THREE.Group[] = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()];
  private volcano = new THREE.Group(); private ashCloud = new THREE.Group();
  private radar = new THREE.Group(); private oven = new THREE.Group(); private mapBoard = new THREE.Group();
  private cabin = new THREE.Group(); private frost = new THREE.Group();
  private gearNose = new THREE.Group(); private gearMain = new THREE.Group();
  private rat = new THREE.Group(); private slide = new THREE.Group();
  private gaugeBoard = new THREE.Group(); private dripstick = new THREE.Group();
  private hose = new THREE.Group(); private scaleL = new THREE.Group(); private scaleR = new THREE.Group();
  private cars: THREE.Group[] = []; private sparks: THREE.Mesh[] = []; private confetti: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9"), glassDark = M("glassDark", "#243a4c");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), orange = M("safetyOrange", "#e8762a");
    const navy = M("airlineNavy", "#2c4a7c"), teal = M("seaTeal", "#2f7fa3");
    const brass = M("brass", "#b07a3a"), rubber = M("rubber", "#2a2a30");
    const asphalt = M("asphalt", "#4a4f58"), tarmac = M("tarmac", "#8a8f96");

    // ---------- hero Boeing 747 (nose +x, fuselage centre = group origin) ----------
    {
      const P = this.plane;
      const body = cyl(white, 1.05, 1.05, 9.6, 0, 0, 0, 26); body.rotation.z = Math.PI / 2; P.add(body);
      P.add(sph(white, 1.05, 4.8, 0.02, 0, 1.45, 0.96, 0.96)); // nose
      const tailCone = cyl(white, 0.42, 1.02, 2.6, -6.0, 0.28, 0, 20); tailCone.rotation.z = Math.PI / 2 - 0.16; P.add(tailCone);
      P.add(bx(red, -5.2, -0.28, 1.0, 5.6, 0.02, 1.09)); // cheatline, camera side
      P.add(bx(red, -5.2, -0.28, -1.09, 5.6, 0.02, -1.0));
      P.add(bx(navy, -5.2, -1.06, -0.7, 5.2, -0.78, 0.7)); // belly stripe
      for (let i = 0; i < 11; i++) P.add(bx(glassDark, -4.4 + i * 0.88 - 0.2, 0.34, 1.0, -4.4 + i * 0.88 + 0.2, 0.72, 1.1));
      P.add(bx(glassDark, 4.55, 0.42, 0.55, 5.75, 0.82, 1.02)); // cockpit windows
      P.add(bx(glassDark, 4.55, 0.42, -1.02, 5.75, 0.82, -0.55));
      P.add(bx(cream, 3.7, -0.5, 1.02, 4.25, 0.75, 1.1)); // front door
      // 747 upper-deck hump
      const hump = cyl(white, 0.78, 0.78, 4.6, 3.1, 0.72, 0, 20); hump.rotation.z = Math.PI / 2; P.add(hump);
      P.add(sph(white, 0.78, 5.35, 0.72, 0, 1.25, 0.95, 0.95));
      for (let i = 0; i < 5; i++) P.add(bx(glassDark, 2.2 + i * 0.72 - 0.15, 0.98, 0.66, 2.2 + i * 0.72 + 0.15, 1.26, 0.76));
      P.add(bx(cream, -4.9, -0.5, 1.02, -4.35, 0.75, 1.1)); // rear door
      for (const sz of [-1, 1]) { // swept wings + FOUR engines (747)
        const wing = bx(steel, -1.9, -0.62, sz > 0 ? 0.6 : -6.4, 1.15, -0.34, sz > 0 ? 6.4 : -0.6);
        wing.rotation.y = sz * -0.2; P.add(wing);
        for (const ez of [2.05, 4.35]) {
          const eng = new THREE.Group(); eng.position.set(ez > 3 ? -0.15 : 0.75, -1.3, sz * ez);
          const nac = cyl(white, 0.6, 0.54, 1.85, 0, 0, 0, 20); nac.rotation.z = Math.PI / 2; eng.add(nac);
          eng.add(bx(navy, -0.92, -0.62, -0.55, 0.92, -0.34, 0.55));
          const intake = mesh(new THREE.TorusGeometry(0.52, 0.11, 10, 24), steelD, 0.94, 0, 0); intake.rotation.y = Math.PI / 2; eng.add(intake);
          const fan = this.fans[sz > 0 ? (ez > 3 ? 3 : 2) : (ez > 3 ? 0 : 1)]; fan.position.set(0.9, 0, 0);
          fan.add(sph(steelD, 0.17, 0, 0, 0));
          for (let i = 0; i < 9; i++) {
            const blade = bx(steel, -0.03, 0.12, -0.09, 0.03, 0.5, 0.09);
            const holder = new THREE.Group(); holder.rotation.x = (i / 9) * Math.PI * 2; holder.add(blade); fan.add(holder);
          }
          eng.add(fan); P.add(eng);
        }
        const stab = bx(steel, -7.1, 0.55, sz > 0 ? 0.3 : -2.5, -5.9, 0.78, sz > 0 ? 2.5 : -0.3);
        stab.rotation.y = sz * -0.18; P.add(stab);
      }
      const fin = bx(navy, -7.15, 0.7, -0.13, -5.55, 3.15, 0.13); fin.rotation.z = 0.22; P.add(fin);
      P.add(bx(white, -6.75, 1.7, 0.13, -5.95, 2.55, 0.2)); // blank tail panel, no logo text
      P.add(bx(red, -6.5, 1.95, 0.2, -6.2, 2.3, 0.26));
      // landing gear
      const GN = this.gearNose; GN.position.set(3.9, -0.95, 0);
      GN.add(cyl(steelD, 0.09, 0.09, 1.05, 0, -0.5, 0, 10));
      for (const wz of [-0.22, 0.22]) { const wh = cyl(rubber, 0.34, 0.34, 0.2, 0, -1.08, wz, 16); wh.rotation.x = Math.PI / 2; GN.add(wh); }
      P.add(GN);
      const GM = this.gearMain;
      for (const sz of [-1, 1]) {
        GM.add(cyl(steelD, 0.11, 0.11, 1.0, -0.35, -1.35, sz * 1.15, 10));
        for (const wx of [-0.75, 0.05]) { const wh = cyl(rubber, 0.42, 0.42, 0.26, wx, -1.92, sz * 1.15, 16); wh.rotation.x = Math.PI / 2; GM.add(wh); }
      }
      P.add(GM);
      // ram air turbine (drops when both engines stop)
      const RAT = this.rat; RAT.position.set(1.6, -1.15, 0.55);
      RAT.add(cyl(steelD, 0.06, 0.06, 0.55, 0, -0.2, 0, 8));
      for (let i = 0; i < 3; i++) {
        const bl = bx(yellow, -0.03, 0.05, -0.08, 0.03, 0.48, 0.08);
        const holder = new THREE.Group(); holder.rotation.x = (i / 3) * Math.PI * 2; holder.add(bl); RAT.add(holder);
      }
      RAT.visible = false; P.add(RAT);
      // evacuation slide (rear door, camera side)
      const SL = this.slide; SL.position.set(-4.6, -0.45, 1.05);
      const chute = bx(orange, -0.55, -1.75, 0, 0.55, 0, 2.3); chute.rotation.x = 0.62; SL.add(chute);
      SL.visible = false; P.add(SL);
      const FR = this.frost;
      FR.add(bx(M("frostGlass", "#d8d2c4"), 4.5, 0.4, 0.5, 5.8, 1.35, 1.04));
      FR.add(bx(M("frostGlass2", "#cfc8b8"), 4.5, 0.4, -1.04, 5.8, 1.35, -0.5));
      FR.visible = false; P.add(FR);
      P.traverse((o) => { o.frustumCulled = false; });
      R.add(P);
    }
    // small sailplane (unused glider, hidden)
    {
      const G = this.glider;
      const b = cyl(cream, 0.34, 0.2, 3.6, 0, 0, 0, 14); b.rotation.z = Math.PI / 2; G.add(b);
      G.add(sph(glassSolid, 0.34, 0.7, 0.24, 0, 1.7, 0.8, 0.9));
      const wing = bx(white, -0.35, 0.28, -3.4, 0.45, 0.42, 3.4); G.add(wing);
      G.add(bx(red, -1.95, 0.05, -0.08, -1.45, 1.05, 0.08));
      G.add(bx(white, -1.95, 0.28, -0.95, -1.5, 0.42, 0.95));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    // Indonesia flag (red over white, no text)
    {
      const F = this.flag;
      F.add(cyl(steelD, 0.05, 0.06, 4.2, 0, 2.1, 0, 8));
      F.add(bx(red, 0.06, 3.45, -0.03, 2.3, 4.05, 0.03));
      F.add(bx(white, 0.06, 2.85, -0.03, 2.3, 3.45, 0.03));
      R.add(F);
    }
    // cars (unused, kept hidden)
    const carCols = ["#c0353a", "#2c6aa8", "#e8b93a", "#7b5ac9"];
    for (let i = 0; i < 4; i++) {
      const C = new THREE.Group(); const cm = M("car" + i, carCols[i]);
      C.add(bx(cm, -1.7, 0.42, -0.55, 1.15, 0.92, 0.55));
      C.add(bx(cm, 1.15, 0.3, -0.42, 2.15, 0.62, 0.42)); // long nose
      C.add(bx(glassDark, -0.75, 0.92, -0.45, 0.35, 1.42, 0.45)); // cabin
      C.add(bx(black, -2.05, 1.05, -0.85, -1.55, 1.28, 0.85)); // rear wing
      C.add(cyl(steelD, 0.07, 0.09, 0.75, -1.25, 0.95, 0.62, 8)); // exhaust stack
      for (const [wx, wz, wr] of [[-1.25, 0.62, 0.52], [-1.25, -0.62, 0.52], [1.55, 0.5, 0.34], [1.55, -0.5, 0.34]] as const) {
        const wh = cyl(rubber, wr, wr, 0.3, wx, wr, wz, 16); wh.rotation.x = Math.PI / 2; C.add(wh);
        const hub = cyl(steel, wr * 0.45, wr * 0.45, 0.34, wx, wr, wz, 12); hub.rotation.x = Math.PI / 2; C.add(hub);
      }
      C.traverse((o) => { o.frustumCulled = false; });
      this.cars.push(C); R.add(C);
    }
    // sparks (nose scrape) + confetti (survived / callback)
    for (let i = 0; i < 26; i++) {
      const sp = sph(new THREE.MeshBasicMaterial({ color: i % 3 ? "#ffd76a" : "#ff9a3a" }), 0.09, 0, 0, 0);
      sp.castShadow = false; sp.visible = false; sp.layers.set(NOINK); this.sparks.push(sp); R.add(sp);
    }
    const buntCols = ["#c0353a", "#f7f2e4", "#2c4a7c", "#e8b93a"];
    for (let i = 0; i < 30; i++) {
      const cf = mesh(new THREE.PlaneGeometry(0.34, 0.22), new THREE.MeshBasicMaterial({ color: buntCols[i % 4], side: THREE.DoubleSide }));
      cf.castShadow = false; cf.visible = false; cf.layers.set(NOINK); this.confetti.push(cf); R.add(cf);
    }

    const groundTrees = (G: THREE.Group, zBack: number, n = 11) => {
      const b = new Batch();
      for (let i = 0; i < n; i++) prop(b, kit, i % 3 ? "tree_oak" : "tree_cone", -30 + i * 6.0, 0, zBack - (i % 3) * 2.5, 6 + (i % 4));
      b.build(G, false);
    };
    const houses = (G: THREE.Group, z: number, n = 6) => {
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae", "#e0c8b0"];
      for (let i = 0; i < n; i++) {
        const x = -24 + i * 9.2, h = 4.6 + ((i * 41) % 3);
        const hg = new THREE.Group(); hg.position.set(x, 0, z - (i % 2) * 2);
        hg.add(bx(M("house" + (i % 6), cols[i % 6]), -2.8, 0, -2.3, 2.8, h, 2.3));
        const rf = mesh(new THREE.ConeGeometry(4.0, 2.3, 4), lam("roof" + (i % 2), () => ({ map: roofHD(i % 2 ? "#8f97a8" : "#a34a3a", i % 2 === 1) })), 0, h + 1.15, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
        for (const wx of [-1.4, 1.4]) hg.add(bx(glassSolid, wx - 0.55, h * 0.42, 2.3, wx + 0.55, h * 0.42 + 1.4, 2.42));
        G.add(hg);
      }
    };

    // ---------- airport (Montreal): tarmac, terminal, tower, fuel truck, stairs ----------
    {
      const G = this.airport, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.06), lam("airportGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-34, 34, -14, 12, 22, 9, 0.0), tarmac);
      b.build(G, false);
      for (let i = 0; i < 9; i++) G.add(bx(white, -28 + i * 7, 0.02, -5.4, -24.5 + i * 7, 0.1, -4.9)); // runway dashes
      G.add(bx(yellow, -34, 0.02, 3.4, 34, 0.1, 3.75)); // taxi line
      // terminal + control tower behind
      G.add(bx(cream, -17, 0, -24, 13, 6.4, -19));
      for (let i = 0; i < 9; i++) G.add(bx(glassSolid, -15.5 + i * 3.3 - 0.95, 2.2, -19, -15.5 + i * 3.3 + 0.95, 5.0, -18.85));
      G.add(bx(red, -17.5, 6.4, -24.5, 13.5, 7.1, -18.5));
      const tower = new THREE.Group(); tower.position.set(17.5, 0, -21);
      tower.add(cyl(stone, 1.15, 1.6, 11, 0, 5.5, 0, 14));
      tower.add(cyl(glassDark, 2.15, 1.75, 2.0, 0, 12.0, 0, 14));
      tower.add(cyl(red, 2.45, 2.45, 0.55, 0, 13.25, 0, 14));
      G.add(tower);
      houses(G, -27, 6); groundTrees(G, -23);
      // fuel truck (right) + hose to the wing
      const truck = new THREE.Group(); truck.position.set(15.5, 0, 3.4); truck.rotation.y = -0.25;
      truck.add(bx(yellow, -2.4, 0.75, -0.95, 1.3, 2.35, 0.95));
      truck.add(bx(red, 1.3, 0.65, -0.9, 2.7, 1.95, 0.9));
      truck.add(bx(glassDark, 2.0, 1.25, -0.92, 2.68, 1.85, 0.92));
      const tank = cyl(steel, 0.92, 0.92, 3.4, -0.55, 2.95, 0, 18); tank.rotation.z = Math.PI / 2; truck.add(tank);
      for (const [wx, wz] of [[-1.7, 0.95], [1.9, 0.95], [-1.7, -0.95], [1.9, -0.95]] as const) {
        const wh = cyl(rubber, 0.52, 0.52, 0.3, wx, 0.52, wz, 16); wh.rotation.x = Math.PI / 2; truck.add(wh);
      }
      G.add(truck);
      const HO = this.hose;
      HO.add(cableBetween(rubber, V(9.6, 2.6, 3.0), V(3.4, 1.7, 0.6), 0.13));
      HO.add(cableBetween(rubber, V(3.4, 1.7, 0.6), V(0.6, 2.15, -0.6), 0.13));
      HO.visible = false; G.add(HO);
      // boarding stairs (left) + cones + baggage carts
      const stairs = new THREE.Group(); stairs.position.set(-6.2, 0, 2.2); stairs.rotation.y = 0.5;
      for (let i = 0; i < 6; i++) stairs.add(bx(steel, -1.5 + i * 0.55, 0.35 + i * 0.42, -0.8, -0.95 + i * 0.55, 0.62 + i * 0.42, 0.8));
      stairs.add(bx(steelD, -1.8, 0, -0.85, 2.2, 0.35, 0.85));
      G.add(stairs);
      for (const cx of [-8.5, -4.5, 4.5, 9.5]) {
        const cone = mesh(new THREE.ConeGeometry(0.42, 1.05, 14), orange, cx, 0.53, 4.6); G.add(cone);
        G.add(bx(white, cx - 0.24, 0.44, 4.38, cx + 0.24, 0.6, 4.82));
      }
      for (const cx of [-10.5, 11.5]) {
        G.add(bx(navy, cx - 1.4, 0.55, -3.4, cx + 1.4, 1.75, -1.9));
        G.add(bx(cream, cx - 1.0, 1.75, -3.2, cx + 0.2, 2.35, -2.1));
        G.add(bx(red, cx + 0.3, 1.75, -3.2, cx + 1.1, 2.2, -2.1));
      }
      R.add(G);
    }
    // blank gauge board + dripstick (shot 3)
    {
      const GB = this.gaugeBoard; GB.position.set(4.1, 0, 2.1); GB.rotation.y = -0.28; GB.scale.setScalar(0.74); GB.rotation.y = 0.28;
      GB.add(bx(steelD, -1.55, 1.15, -0.14, 1.55, 3.35, 0.14));
      GB.add(bx(black, -1.35, 1.35, 0.14, 1.35, 3.15, 0.22));
      for (let i = 0; i < 3; i++) {
        const ring = mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 22), brass, -0.85 + i * 0.85, 2.55, 0.26); GB.add(ring);
        GB.add(cyl(M("gaugeBlank", "#3a414c"), 0.4, 0.4, 0.08, -0.85 + i * 0.85, 2.55, 0.24, 20)).children;
        const face = GB.children[GB.children.length - 1] as THREE.Mesh; face.rotation.x = Math.PI / 2;
      }
      for (const lx of [-1.2, 1.2]) GB.add(bx(steelD, lx - 0.1, 0, -0.1, lx + 0.1, 1.2, 0.1));
      GB.visible = false; R.add(GB);
      const DS = this.dripstick; DS.position.set(2.35, 0, 2.6);
      DS.add(cyl(brass, 0.07, 0.07, 3.1, 0, 1.55, 0, 10));
      DS.add(sph(red, 0.2, 0, 3.2, 0));
      for (let i = 0; i < 5; i++) DS.add(bx(black, -0.16, 0.7 + i * 0.5, 0.05, 0.16, 0.82 + i * 0.5, 0.12));
      DS.visible = false; R.add(DS);
    }
    // ---------- sky: Java coast + sea far below ----------
    {
      const G = this.skyfield;
      const cols = ["#7d9c52", "#a8a85e", "#5e8c4a", "#c2b06a", "#8aa860", "#6e9c5e"];
      for (let ix = 0; ix < 7; ix++) for (let iz = 0; iz < 4; iz++) {
        const patch = mesh(new THREE.PlaneGeometry(26, 20), M("field" + ((ix + iz * 3) % 6), cols[(ix + iz * 3) % 6]),
          -78 + ix * 26, -29 - ((ix * 7 + iz) % 3) * 0.15, -58 + iz * 20);
        patch.rotation.x = -Math.PI / 2; patch.castShadow = false; G.add(patch);
      }
      const lake = mesh(new THREE.PlaneGeometry(52, 30), teal, 34, -28.7, -34);
      lake.rotation.x = -Math.PI / 2; lake.castShadow = false; G.add(lake);
      G.add(bx(asphalt, -16, -28.55, -10.5, 16, -28.35, -6.5)); // mini runway below
      G.add(bx(white, -16, -28.34, -8.65, 16, -28.28, -8.35));
      // Indian Ocean + Java coast far below
      const sea = mesh(new THREE.PlaneGeometry(240, 90), teal, 0, -28.9, 42);
      sea.rotation.x = -Math.PI / 2; sea.castShadow = false; G.add(sea);
      R.add(G);
      // Mount Galunggung: green cone, grey crater, ash plume (in skyfield space, below plane)
      const VO = this.volcano; VO.position.set(-17, -37, -52); VO.scale.setScalar(0.85);
      const cone = mesh(new THREE.ConeGeometry(17, 19, 24), M("volcGreen", "#4e7d46"), 0, 9.5, 0); VO.add(cone);
      const cone2 = mesh(new THREE.ConeGeometry(11, 13, 20), M("volcGreen2", "#5d8f52"), 13, 6.5, 5); VO.add(cone2);
      VO.add(cyl(M("craterGrey", "#6a625c"), 3.4, 4.6, 2.2, 0, 19.2, 0, 18));
      VO.add(sph(M("lavaGlow", "#e8762a"), 1.7, 0, 20.2, 0, 1, 0.45, 1));
      for (let i = 0; i < 16; i++) {
        const u = i / 15;
        VO.add(sph(M("ashPuff" + (i % 3), ["#7d8794", "#6d7784", "#8d97a4"][i % 3]), 1.5 + u * 3.4,
          Math.sin(i * 2.4) * (1 + u * 3) + u * 7, 20.5 + u * 17, Math.cos(i * 1.9) * (1 + u * 2.5), 1, 0.72, 1));
      }
      VO.traverse((o) => { o.frustumCulled = false; if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false; });
      R.add(VO);
      // ash cloud around the plane: grey puffs + grit (shots 1/3/5/6)
      const AC = this.ashCloud;
      for (let i = 0; i < 30; i++) {
        const a = i * 2.399, rr = 8.5 + (i % 6) * 1.6;
        AC.add(sph(M("ashNear" + (i % 3), ["#7d8794", "#6d7784", "#8d97a4"][i % 3]), 0.55 + (i % 4) * 0.22,
          Math.cos(a) * rr, Math.sin(i * 1.7) * 2.2, -6.5 - (i % 5) * 1.3, 1.35, 0.85, 1));
      }
      AC.traverse((o) => { o.frustumCulled = false; if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false; });
      R.add(AC);
    }
    // ---------- Jakarta runway: edge lights, threshold, houses ----------
    {
      const G = this.dragstrip, b = new Batch();
      b.add(quadUp(-75, 75, -55, 35, 50, 30, -0.06), lam("stripGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-36, 36, -5.2, 5.2, 24, 4, 0.0), asphalt);
      b.build(G, false);
      for (const lz of [-3.4, 3.4]) G.add(bx(white, -36, 0.02, lz - 0.14, 36, 0.1, lz + 0.14));
      for (let i = 0; i < 10; i++) for (const lz of [-1.7, 1.7]) G.add(bx(yellow, -32 + i * 7, 0.02, lz - 0.12, -29 + i * 7, 0.1, lz + 0.12));
      // runway edge lights + threshold bars
      for (let i = 0; i < 12; i++) for (const lz of [-5.6, 5.6])
        G.add(sph(new THREE.MeshBasicMaterial({ color: "#ffd76a" }), 0.17, -33 + i * 6, 0.32, lz));
      for (let i = 0; i < 6; i++) G.add(bx(white, -35.5, 0.02, -4.2 + i * 1.7, -32.5, 0.1, -3.4 + i * 1.7));
      houses(G, -26, 5); groundTrees(G, -21);
      for (const cx of [-7, 7, 12]) {
        const cone = mesh(new THREE.ConeGeometry(0.42, 1.05, 14), orange, cx, 0.53, 4.7); G.add(cone);
      }
      R.add(G);
    }
    // ---------- balance scales: pounds drum vs kilograms drum (no labels) ----------
    {
      const G = this.scalesSet, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.06), lam("scalesGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-30, 30, -13, 11, 20, 8, 0.0), tarmac);
      b.build(G, false);
      houses(G, -25, 5); groundTrees(G, -21);
      // radar board (shot 4): green sweep, clear; oven+glaze (8); volcano-tracking map (14)
      const RD = this.radar; RD.position.set(0, 0, 2.2);
      RD.add(bx(steelD, -2.5, 0.6, -0.25, 2.5, 5.2, 0.25));
      RD.add(bx(black, -2.25, 0.95, 0.25, 2.25, 4.95, 0.34));
      for (const rr of [0.7, 1.25, 1.8]) {
        const ring = mesh(new THREE.TorusGeometry(rr, 0.045, 8, 40), new THREE.MeshBasicMaterial({ color: "#3ec95e" }), 0, 2.95, 0.4);
        RD.add(ring);
      }
      const sweep = new THREE.Group(); sweep.position.set(0, 2.95, 0.42); sweep.name = "sweep";
      sweep.add(bx(new THREE.MeshBasicMaterial({ color: "#7dff9a" }), 0, -0.05, -0.03, 1.8, 0.05, 0.03));
      RD.add(sweep);
      RD.add(sph(new THREE.MeshBasicMaterial({ color: "#e8b93a" }), 0.17, 0.9, 3.7, 0.42)); // own jet blip
      for (const lx of [-1.9, 1.9]) RD.add(bx(steelD, lx - 0.12, 0, -0.12, lx + 0.12, 0.7, 0.12));
      RD.visible = false; R.add(RD);
      const OV = this.oven; OV.position.set(3.6, 0, 1.8); OV.rotation.y = -0.22;
      OV.add(bx(M("ovenBody", "#d9d4c8"), -1.7, 0.25, -1.15, 1.7, 3.6, 1.15));
      OV.add(bx(black, -1.25, 1.15, 1.15, 1.25, 3.0, 1.26)); // oven window
      OV.add(bx(M("glazeGlow", "#e8762a"), -1.05, 1.35, 1.26, 1.05, 2.8, 1.32)); // molten glaze inside
      OV.add(cyl(steelD, 0.09, 0.09, 3.0, 0, 3.32, 1.32, 10)).children;
      const handle = OV.children[OV.children.length - 1] as THREE.Mesh; handle.rotation.z = Math.PI / 2;
      for (let i = 0; i < 4; i++) OV.add(sph(black, 0.17, -1.05 + i * 0.7, 3.85, 0.9));
      OV.visible = false; R.add(OV);
      const MB = this.mapBoard; MB.position.set(0, 0, 2.0);
      MB.add(bx(wood, -3.6, 0.7, -0.22, 3.6, 5.1, 0.22));
      MB.add(bx(M("mapSea", "#7fb6c9"), -3.3, 1.0, 0.22, 3.3, 4.8, 0.3));
      MB.add(bx(M("mapLand", "#6aa24e"), -3.3, 1.0, 0.3, 3.3, 2.5, 0.36)); // Java coast
      for (const [mx, my] of [[-2.2, 2.15], [0.4, 1.95], [2.5, 2.3]] as const) {
        const mc = mesh(new THREE.ConeGeometry(0.62, 1.05, 12), M("mapVolc", "#4e7d46"), mx, my, 0.45); MB.add(mc);
        MB.add(sph(M("mapAsh", "#8a8378"), 0.5, mx + 0.55, my + 0.95, 0.45, 1.5, 0.55, 0.5)); // ash plume
      }
      for (let i = 0; i < 7; i++) // safe route arcing around the plumes (dashes, no text)
        MB.add(sph(new THREE.MeshBasicMaterial({ color: "#ffd76a" }), 0.15, -3.0 + i * 1.0, 3.55 + Math.sin((i / 6) * Math.PI) * 0.85, 0.42));
      for (const lx of [-2.9, 2.9]) MB.add(bx(wood, lx - 0.13, 0, -0.13, lx + 0.13, 0.8, 0.13));
      MB.visible = false; R.add(MB);
      // cabin cutaway hint (shot 5): seat rows + dust, beside the jet
      const CB = this.cabin; CB.position.set(-4.6, 0, 3.0); CB.rotation.y = 0.3;
      CB.add(bx(cream, -2.2, 0.35, -0.9, 2.2, 3.1, -0.65));
      for (let r2 = 0; r2 < 3; r2++) for (let c2 = 0; c2 < 3; c2++) {
        CB.add(bx(navy, -1.7 + c2 * 1.35, 0.75 + r2 * 0.05, 0.15 - r2 * 0.42, -0.75 + c2 * 1.35, 1.75, 0.62 - r2 * 0.42));
      }
      CB.visible = false; R.add(CB);
      R.add(G);
    }
    // ---------- falling-bus analogy: street, parking spot, houses ----------
    {
      const G = this.busSet, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.06), lam("busGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-30, 30, -12, 11, 20, 8, 0.0), asphalt);
      b.build(G, false);
      for (let i = 0; i < 5; i++) {
        G.add(bx(white, -9 + i * 4.6, 0.02, -4.6, -8.7 + i * 4.6, 0.1, 4.8));
      }
      G.add(bx(yellow, -30, 0.02, 5.6, 30, 0.1, 5.95));
      houses(G, -22, 6); groundTrees(G, -18);
      const BUS = this.bus;
      BUS.add(bx(M("busYellow", "#e8b93a"), -3.4, 0.85, -1.25, 3.4, 3.15, 1.25));
      BUS.add(bx(white, -3.45, 3.15, -1.3, 3.45, 3.5, 1.3));
      for (let i = 0; i < 6; i++) BUS.add(bx(glassDark, -2.9 + i * 1.08 - 0.38, 2.05, 1.25, -2.9 + i * 1.08 + 0.38, 2.9, 1.36));
      BUS.add(bx(glassDark, 3.4, 1.7, -1.05, 3.55, 2.95, 1.05));
      BUS.add(bx(red, -3.4, 1.05, 1.25, 3.4, 1.4, 1.36));
      for (const [wx, wz] of [[-2.3, 1.25], [2.3, 1.25], [-2.3, -1.25], [2.3, -1.25]] as const) {
        const wh = cyl(rubber, 0.62, 0.62, 0.34, wx, 0.62, wz, 18); wh.rotation.x = Math.PI / 2; BUS.add(wh);
        const hub = cyl(steel, 0.28, 0.28, 0.38, wx, 0.62, wz, 12); hub.rotation.x = Math.PI / 2; BUS.add(hub);
      }
      BUS.traverse((o) => { o.frustumCulled = false; });
      R.add(BUS); R.add(G);
    }
    // ---------- hangar (fully metric fleet) ----------
    {
      const G = this.hangar, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.06), lam("hangarGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-32, 32, -14, 12, 21, 9, 0.0), tarmac);
      b.build(G, false);
      G.add(bx(stone, -15.5, 0, -20.5, 15.5, 9, -19.5));
      for (let i = 0; i < 7; i++) G.add(bx(glassSolid, -12 + i * 4 - 1.1, 5.6, -19.5, -12 + i * 4 + 1.1, 7.8, -19.38));
      for (const cx of [-11, 11]) {
        G.add(bx(cream, cx - 2.2, 0, -6, cx + 2.2, 3.4, -2.6));
        G.add(bx(red, cx - 2.4, 3.4, -6.2, cx + 2.4, 3.95, -2.4));
        G.add(bx(glassSolid, cx - 1.2, 1.5, -2.6, cx + 1.2, 2.7, -2.48));
      }
      groundTrees(G, -24);
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 3 && id !== 4 && id !== 10 && id !== 14;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.airport.visible = id === 2 || id === 15;
    this.skyfield.visible = [1, 3, 5, 6, 7, 9, 10, 11].includes(id);
    this.volcano.visible = [1, 3, 5, 6, 7].includes(id);
    this.ashCloud.visible = [1, 3, 5, 6].includes(id);
    this.dragstrip.visible = id === 12 || id === 13;
    this.scalesSet.visible = id === 4 || id === 8 || id === 14;
    this.busSet.visible = false; this.hangar.visible = false;
    this.plane.visible = true;
    this.glider.visible = false; this.bus.visible = false;
    this.flag.visible = id === 13 || id === 15;
    this.flag.position.set(8.6, 0, 3.6);
    this.flag.rotation.y = Math.sin(t * 1.8) * 0.14;
    this.gaugeBoard.visible = false; this.dripstick.visible = false; this.hose.visible = false;
    this.slide.visible = false; this.rat.visible = false;
    this.radar.visible = id === 4;
    this.oven.visible = id === 8;
    this.mapBoard.visible = id === 14;
    this.cabin.visible = false;
    this.frost.visible = id === 12 || id === 13;
    this.cars.forEach((car) => { car.visible = false; });
    if (this.radar.visible) {
      const sw = this.radar.getObjectByName("sweep");
      if (sw) sw.rotation.z = t * 2.4;
    }
    if (this.ashCloud.visible) {
      this.ashCloud.position.set(0, 3.8, -1.5);
      this.ashCloud.rotation.y = Math.sin(t * 0.3) * 0.08;
    }
    if (this.volcano.visible) this.volcano.position.y = -37 + Math.sin(t * 0.9) * 0.25;

    // ---- hero 747 posing (anchors from words.json) ----
    const P = this.plane;
    P.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = id !== 4 && id !== 8 && id !== 14; });
    const spin = (rate: number) => tau * rate;
    const stopAt = (stopT: number) => tau < stopT ? tau * 24 : stopT * 24 + (1 - Math.exp(-(tau - stopT) * 1.5)) * 6;
    const restartAt = (startT: number) => tau < startT ? tau * 1.7 : startT * 1.7 + (tau - startT) * 24;
    const setFans = (a: number, b: number, c: number, d: number) => {
      this.fans[0].rotation.x = a; this.fans[1].rotation.x = b;
      this.fans[2].rotation.x = c; this.fans[3].rotation.x = d;
    };
    this.gearNose.rotation.z = 0; this.gearMain.visible = true; this.gearNose.visible = true;
    const gearUp = () => { this.gearNose.visible = this.gearMain.visible = false; };
    if (id === 1) { // hook: silent jumbo in ash cloud over volcano, engines windmilling
      const u = smooth((tau - 0.4) / 4.4);
      P.position.set(-3.2 + u * 4.4, 4.5 - u * 1.1, -0.8);
      P.rotation.set(0.04, 0.1, -0.05); gearUp();
      setFans(spin(1.8), spin(1.8), spin(1.8), spin(1.8));
    } else if (id === 2) { // Kuala Lumpur airport, boarding, 263 aboard
      P.position.set(-0.6, 2.35, -5.4); P.rotation.set(0, 0.05, 0);
      setFans(spin(3), spin(3), spin(3), spin(3));
    } else if (id === 3) { // night, St Elmo's blue sparks on windscreen
      const u = smooth((tau - 12.47) / 4.0);
      P.position.set(-2.4 + u * 3.6, 3.9 - u * 0.5, -0.8);
      P.rotation.set(0.03, 0.1, -0.02); gearUp();
      setFans(spin(24), spin(24), spin(24), spin(24));
    } else if (id === 4) { // radar clear: jet behind radar board
      P.position.set(0, 3.4, -7.6); P.rotation.set(0, 0.04, 0); gearUp();
      setFans(spin(10), spin(10), spin(10), spin(10));
    } else if (id === 5) { // dust in cabin, Galunggung erupting below
      const u = smooth((tau - 20.46) / 4.4);
      P.position.set(-1.8 + u * 3.2, 3.9 - u * 0.6, -1.6);
      P.rotation.set(0.03, 0.09, -0.03); gearUp();
      setFans(spin(24), spin(24), spin(24), spin(24));
    } else if (id === 6) { // engine 4 flames out, then the other three silent
      const u = smooth((tau - 25.18) / 4.0);
      P.position.set(-2.2 + u * 3.8, 3.9 - u * 1.0, -0.8);
      P.rotation.set(0.04, 0.09, -0.03 - smooth((tau - 28.96) / 0.8) * 0.05); gearUp();
      setFans(stopAt(28.9), stopAt(28.7), stopAt(28.5), stopAt(26.6));
    } else if (id === 7) { // luckily glide / unluckily mountains vs sea
      const unlucky = smooth((tau - 31.96) / 1.2);
      const u = smooth((tau - 29.43) / 5.4);
      P.position.set(-2.6 + u * 4.4, 4.1 - u * 1.2, -0.9);
      P.rotation.set(0.05 + unlucky * 0.1, 0.1, -0.05); gearUp();
      setFans(spin(1.7), spin(1.7), spin(1.7), spin(1.7));
    } else if (id === 8) { // ash glaze in oven analogy: jet behind, oven front-right
      P.position.set(-1.6, 3.2, -7.4); P.rotation.set(0, 0.05, 0); gearUp();
      setFans(spin(1.7), spin(1.7), spin(1.7), spin(1.7));
    } else if (id === 9) { // sixteen minutes descending, restart attempts
      const u = smooth((tau - 40.5) / 3.8);
      P.position.set(-2.8 + u * 4.8, 4.4 - u * 1.7, -0.8);
      P.rotation.set(0.04, 0.09, -0.06); gearUp();
      const sputter = Math.max(0, Math.sin(tau * 5.2)) * 3;
      setFans(spin(1.7) + sputter, spin(1.7), spin(1.7) + sputter * 0.6, spin(1.7));
    } else if (id === 10) { // clean air, engine four roars back
      const u = smooth((tau - 44.52) / 3.8);
      P.position.set(-2.4 + u * 4.2, 3.0 + smooth((tau - 47.95) / 0.8) * 0.9, -0.8);
      P.rotation.set(0.03, 0.09, -0.04 + smooth((tau - 47.95) / 0.8) * 0.08); gearUp();
      setFans(spin(1.7), spin(1.7), spin(1.7), restartAt(47.95));
    } else if (id === 11) { // others follow, one shakes and is shut down
      const u = smooth((tau - 48.56) / 3.2);
      const shake = tau > 50.16 && tau < 51.05 ? Math.sin(tau * 46) * 0.035 : 0;
      P.position.set(-1.6 + u * 3.0, 3.7 + u * 0.5 + shake, -0.8);
      P.rotation.set(0.03, 0.09, 0.03 + shake); gearUp();
      setFans(restartAt(49.0), tau < 51.05 ? restartAt(49.3) : stopAt(51.05), restartAt(49.6), restartAt(47.95));
    } else if (id === 12) { // sandblasted windscreen, peer through side window, approach
      const u = smooth((tau - 51.91) / 4.0);
      P.position.set(-3.4 + u * 4.6, 4.6 - u * 1.9, -0.9);
      P.rotation.set(0.16, 0.12, -0.04);
      setFans(spin(18), spin(1.7), spin(18), spin(18));
    } else if (id === 13) { // landed Jakarta, everyone survived (golden)
      const u = smooth((tau - 56.01) / 3.6);
      P.position.set(-3.0 + u * 4.6, 2.35, -0.9);
      P.rotation.set(0, 0.06, 0);
      setFans(spin(4), spin(1.2), spin(4), spin(4));
    } else if (id === 14) { // track volcanoes, steer around ash (map board front)
      P.position.set(0, 3.6, -7.8); P.rotation.set(0.05, 0.05, 0.06); gearUp();
      setFans(spin(14), spin(14), spin(14), spin(14));
    } else if (id === 15) { // golden takeoff callback, "a small problem"
      const u = smooth((tau - 63.82) / 3.7);
      P.position.set(-3.2 + u * 6.2, 2.35 + u * u * 3.0, -1.2);
      P.rotation.set(0, 0.06, u * 0.16);
      setFans(spin(24), spin(24), spin(24), spin(24));
      if (smooth((tau - 66.07) / 0.9) > 0.6) gearUp();
    }

    // ---- sparks: blue St Elmo (3), ash grit (5/6), restart glow (10) / confetti (13/15) ----
    this.sparks.forEach((sp, i) => {
      const blue = id === 3;
      sp.visible = blue || id === 5 || id === 6 || (id === 10 && tau > 47.95);
      if (!sp.visible) return;
      (sp.material as THREE.MeshBasicMaterial).color.set(blue ? "#6ac8ff" : id === 10 ? "#ffd76a" : "#a89e8e");
      const cyc = ((t * (blue ? 0.9 : 0.55) + i / 26) % 1);
      sp.position.set(P.position.x + 5.6 - cyc * (blue ? 2.4 : 11), P.position.y + 0.9 + Math.sin(i * 2.7 + t * 3) * (blue ? 0.55 : 1.5),
        P.position.z + Math.cos(i * 1.9) * (blue ? 0.9 : 2.6));
      sp.scale.setScalar(blue ? 0.9 : 0.65);
    });
    this.confetti.forEach((cf, i) => {
      cf.visible = id === 13 || id === 15;
      if (!cf.visible) return;
      const cyc = ((t * 0.16 + i / 30) % 1);
      cf.position.set(-9 + ((i * 61) % 180) / 10, 7.4 - cyc * 7.0, -3 + ((i * 37) % 70) / 10);
      cf.rotation.set(t * (2 + (i % 5)), t * 3 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
