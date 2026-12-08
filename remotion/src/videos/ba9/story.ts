// British Airways Flight 9. Timed to words.json (224 words, 67.780 s).
export const FPS = 30;
export const TOTAL = 2033;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const EXPLODE = 26.604; // engine four flamed out (kick)
export const HIT = 47.951; // engine four roared back (kick)
export const FLAK = 52.483; // sandblasted
export const PATCH = 29.429; // Luckily
export const KETTLE = 39.523; // glaze
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 161, light: "golden", crowd: "none", tau: (t) => t },
  { id: 2, a: 161, b: 374, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 374, b: 504, light: "golden", crowd: "none", tau: (t) => t },
  { id: 4, a: 504, b: 614, light: "day", crowd: "none", tau: (t) => t },
  { id: 5, a: 614, b: 755, light: "day", crowd: "none", tau: (t) => t },
  { id: 6, a: 755, b: 883, light: "golden", crowd: "none", tau: (t) => t },
  { id: 7, a: 883, b: 1057, light: "day", crowd: "none", tau: (t) => t },
  { id: 8, a: 1057, b: 1215, light: "day", crowd: "none", tau: (t) => t },
  { id: 9, a: 1215, b: 1336, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1336, b: 1457, light: "day", crowd: "none", tau: (t) => t },
  { id: 11, a: 1457, b: 1557, light: "day", crowd: "none", tau: (t) => t },
  { id: 12, a: 1557, b: 1680, light: "day", crowd: "none", tau: (t) => t },
  { id: 13, a: 1680, b: 1799, light: "golden", crowd: "none", tau: (t) => t },
  { id: 14, a: 1799, b: 1914, light: "day", crowd: "none", tau: (t) => t },
  { id: 15, a: 1914, b: 2033, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 3: 8, 5: 8, 7: 8, 9: 8, 10: 8, 11: 8, 14: 8, 15: 8 };
export const FLASH_AT = 161;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const S1a=(f:number)=>dolly([19.54, 8.30, 39.07],[0, 2.4, 0],pushK(f,0,0.0017),{fov:45,roll:0});;
const S1b=(f:number)=>dolly([-17.09, 7.80, 36.63],[0, 2.3, 0],pushK(f,80,0.0017),{fov:43,roll:0.035});;
const S2a=(f:number)=>dolly([21.98, 9.75, 41.51],[0, 2, 0],pushK(f,161,0.0017),{fov:45,roll:0});;
const S2b=(f:number)=>dolly([-19.54, 9.12, 39.07],[0, 1.9, 0],pushK(f,267,0.0017),{fov:43,roll:-0.035});;
const S3a=(f:number)=>dolly([16.75, 8.71, 36.84],[0, 1.8, 0],pushK(f,374,0.0017),{fov:45,roll:0});;;
const S3b=(f:number)=>dolly([-15.07, 8.14, 35.16],[0, 1.7, 0],pushK(f,439,0.0017),{fov:43,roll:0.035});;;
const S4a=(f:number)=>dolly([13.61, 7.23, 28.26],[0, 2, 0],pushK(f,504,0.0017),{fov:45,roll:0});;
const S4b=(f:number)=>dolly([-12.57, 6.86, 27.22],[0, 1.9, 0],pushK(f,559,0.0017),{fov:43,roll:-0.035});;
const S5a=(f:number)=>dolly([18.32, 8.36, 36.63],[0, 2.2, 0],pushK(f,614,0.0017),{fov:45,roll:0});;
const S5b=(f:number)=>dolly([-17.09, 8.13, 34.19],[0, 2.1, 0],pushK(f,684,0.0017),{fov:43,roll:0.035});;
const S6a=(f:number)=>dolly([19.01, 8.75, 38.02],[0, 2.6, 0],pushK(f,755,0.0017),{fov:45,roll:0});;
const S6b=(f:number)=>dolly([-17.82, 8.12, 35.64],[0, 2.5, 0],pushK(f,819,0.0017),{fov:43,roll:-0.035});;
const S7a=(f:number)=>dolly([18.43, 8.54, 38.19],[0, 2.2, 0],pushK(f,883,0.0017),{fov:45,roll:0});;
const S7b=(f:number)=>dolly([-17.12, 8.17, 36.87],[0, 2.1, 0],pushK(f,970,0.0017),{fov:43,roll:0.035});;
const S8a=(f:number)=>dolly([21.38, 10.01, 42.77],[0, 2.8, 0],pushK(f,1057,0.0017),{fov:45,roll:0});;
const S8b=(f:number)=>dolly([-19.01, 9.38, 40.39],[0, 2.7, 0],pushK(f,1136,0.0017),{fov:43,roll:-0.035});;
const S9a=(f:number)=>dolly([18.32, 8.49, 36.63],[0, 1.8, 0],pushK(f,1215,0.0017),{fov:45,roll:0});;
const S9b=(f:number)=>dolly([-17.09, 8.13, 34.19],[0, 1.7, 0],pushK(f,1275,0.0017),{fov:43,roll:0.035});;
const S10a=(f:number)=>dolly([18.52, 9.82, 40.15],[0, 2, 0],pushK(f,1336,0.0017),{fov:45,roll:0});;;
const S10b=(f:number)=>dolly([-16.98, 9.21, 38.61],[0, 1.9, 0],pushK(f,1396,0.0017),{fov:43,roll:-0.035});;;
const S11a=(f:number)=>dolly([20.76, 8.90, 40.30],[0, 2.6, 0],pushK(f,1457,0.0017),{fov:45,roll:0});;
const S11b=(f:number)=>dolly([-19.54, 8.53, 37.86],[0, 2.5, 0],pushK(f,1507,0.0017),{fov:43,roll:0.035});;
const S12a=(f:number)=>dolly([19.54, 8.16, 37.86],[0, 2, 0],pushK(f,1557,0.0017),{fov:45,roll:0});;
const S12b=(f:number)=>dolly([-18.32, 7.80, 36.63],[0, 1.9, 0],pushK(f,1618,0.0017),{fov:43,roll:-0.035});;
const S13a=(f:number)=>dolly([16.63, 8.02, 34.45],[0, 2, 0],pushK(f,1680,0.0017),{fov:45,roll:0});;
const S13b=(f:number)=>dolly([-15.44, 7.66, 33.26],[0, 1.9, 0],pushK(f,1739,0.0017),{fov:43,roll:0.035});;
const S14a=(f:number)=>dolly([14.65, 7.49, 30.36],[0, 2, 0],pushK(f,1799,0.0017),{fov:45,roll:0});;
const S14b=(f:number)=>dolly([-13.61, 7.13, 29.30],[0, 1.9, 0],pushK(f,1856,0.0017),{fov:43,roll:-0.035});;
const S15a=(f:number)=>dolly([21.98, 9.62, 41.51],[0, 2.4, 0],pushK(f,1914,0.0017),{fov:45,roll:0});;
const S15b=(f:number)=>dolly([-19.54, 8.99, 39.07],[0, 2.3, 0],pushK(f,1973,0.0017),{fov:43,roll:0.035});;
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:80,dur:26,s:S1b}],
 2:[{f:161,s:S2a},{f:267,dur:26,s:S2b}],
 3:[{f:374,s:S3a},{f:439,dur:26,s:S3b}],
 4:[{f:504,s:S4a},{f:559,dur:26,s:S4b}],
 5:[{f:614,s:S5a},{f:684,dur:26,s:S5b}],
 6:[{f:755,s:S6a},{f:819,dur:26,s:S6b}],
 7:[{f:883,s:S7a},{f:970,dur:26,s:S7b}],
 8:[{f:1057,s:S8a},{f:1136,dur:26,s:S8b}],
 9:[{f:1215,s:S9a},{f:1275,dur:26,s:S9b}],
 10:[{f:1336,s:S10a},{f:1396,dur:26,s:S10b}],
 11:[{f:1457,s:S11a},{f:1507,dur:26,s:S11b}],
 12:[{f:1557,s:S12a},{f:1618,dur:26,s:S12b}],
 13:[{f:1680,s:S13a},{f:1739,dur:26,s:S13b}],
 14:[{f:1799,s:S14a},{f:1856,dur:26,s:S14b}],
 15:[{f:1914,s:S15a},{f:1973,dur:26,s:S15b}],
};
const KICKS: [number, number][] = [[EXPLODE, 0.5], [HIT, 0.45]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
{f:0,cInf:7,focus:()=>[0,2.4,0]}, {f:161,cInf:5,focus:()=>[0,2,0]}, {f:374,cInf:8,focus:()=>[0,1.8,0]}, {f:504,cInf:7,focus:()=>[0,2,0]}, {f:614,cInf:6,focus:()=>[0,2.2,0]}, {f:755,cInf:5,focus:()=>[0,2.6,0]}, {f:883,cInf:7,focus:()=>[0,2.2,0]}, {f:1057,cInf:0,focus:()=>[0,2.8,0]}, {f:1215,cInf:6,focus:()=>[0,1.8,0]}, {f:1336,cInf:7,focus:()=>[0,2,0]}, {f:1457,cInf:5,focus:()=>[0,2.6,0]}, {f:1557,cInf:6,focus:()=>[0,2,0]}, {f:1680,cInf:6,focus:()=>[0,2,0]}, {f:1799,cInf:6,focus:()=>[0,2,0]}, {f:1914,cInf:6,focus:()=>[0,2.4,0]},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
