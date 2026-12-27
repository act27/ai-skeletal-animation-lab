/** Node 24+, run at project root after downloading the CC0 v1.0 GLB zip into .local/samples (see 知识库/公开动作实测.md).
 * All distances are in m unless indicated, at native 30 Hz. Entries are zero based. */
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const base = ".local/samples/",
  folder = base + "k/",
  hz = 30,
  blend = 5;
const sha = (x) => createHash("sha256").update(x).digest("hex");
const release =
  "https://github.com/Kinemiq/free-game-animations/releases/download/v1.0/KinemIQ_Free_Animations_CC0_GLB.zip";
const checksum =
  "64ca5ab4a92c9da079c5e88ca509391b0a58a24ccf2a1307b16e2f0fc6b23ffc";
assert.equal(
  sha(fs.readFileSync(base + "game.zip")),
  checksum,
  "ZIP 和 v1.0 不符",
);
const read = async (name) => {
  const bytes = fs.readFileSync(folder + name + ".glb");
  const g = await new GLTFLoader()
    .register(() => ({
      name: "noTextureInNode",
      loadMaterial: async () => new T.MeshBasicMaterial(),
    }))
    .parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      "",
    );
  return { ...g, sha256: sha(bytes) };
};
const avatar = await read("KinemIQ_Mannequin");
const clips = {},
  db = {
    release,
    checksum,
    tool: sha(fs.readFileSync("tools/kinemiq.js")),
    hz,
    mannequin: avatar.sha256,
    clips: {},
    tests: [],
  };
const features = [
  "pelvis",
  "Head",
  "hand_l",
  "hand_r",
  "lowerarm_l",
  "lowerarm_r",
  "calf_l",
  "calf_r",
  "ball_l",
  "ball_r",
];
const nodes = features.concat([
  "foot_l",
  "foot_r",
  "thigh_l",
  "thigh_r",
  "upperarm_l",
  "upperarm_r",
  "spine_03",
  "head_leaf",
  "ball_leaf_l",
  "ball_leaf_r",
]);
const V = T.Vector3,
  get = (s, k) => s.getObjectByName(k),
  at = (s, k) => new V().setFromMatrixPosition(get(s, k).matrixWorld);
function world(s) {
  s.updateMatrixWorld(true);
  return Object.fromEntries(nodes.map((k) => [k, at(s, k)]));
}
const minus = (a, b) => a.clone().sub(b);
const mean = (a) => a.reduce((sum, x) => sum + x, 0) / a.length;
const quant = (a) => {
  const b = a.slice().sort((a, b) => a - b);
  return (b[Math.floor((a.length - 1) / 2)] + b[Math.floor(a.length / 2)]) / 2;
};
const range = (a) => [Math.min(...a), Math.max(...a)];
const span = (a) => Math.max(...a) - Math.min(...a);
const rms = (a) => Math.sqrt(mean(a.map((z) => z * z)));
const pos = (p, k) => p[k].clone().sub(new V(p.pelvis.x, 0, p.pelvis.z));
const step = (p, q, k) => minus(q[k], p[k]).multiplyScalar(hz);
const first = (a, fn) => {
  const i = a.findIndex(fn);
  return i === -1 ? null : i;
};
function peak(values) {
  const max = Math.max(...values);
  return { frame: values.indexOf(max) + 1, max };
}
function stats(f) {
  const yawless = f.map((p) => p.Head.x - p.pelvis.x);
  const dist = minus(f.at(-1).pelvis, f[0].pelvis);
  const out = {
    delta: dist.toArray(),
    meanForward: (dist.z * hz) / (f.length - 1),
    hipY: range(f.map((p) => p.pelvis.y)),
    headLateralCm: span(yawless) * 100,
    leanDeg: range(
      f.map((p) => {
        const d = minus(
          p.upperarm_l.clone().lerp(p.upperarm_r, 0.5),
          p.thigh_l.clone().lerp(p.thigh_r, 0.5),
        );
        return (Math.atan2(d.z, d.y) * 180) / Math.PI;
      }),
    ),
    firstInversion: first(f, (p) => p.Head.y < p.pelvis.y),
    groundedBalls: ["l", "r"].map(
      (s) => f.filter((p) => p["ball_" + s].y < 0.05).length,
    ),
    rootRelativeLoopErrorCm:
      100 * rms(features.map((k) => pos(f[0], k).distanceTo(pos(f.at(-1), k)))),
  };
  for (const k of ["hand_r", "hand_l", "pelvis", "ball_l", "ball_r"]) {
    const speed = f.slice(1).map((p, i) => step(f[i], p, k).length());
    out[k] = {
      speedPeak: peak(speed),
      speedMedian: quant(speed),
      y: range(f.map((p) => p[k].y)),
    };
  }
  return out;
}
function action(scene, clip) {
  const mixer = new T.AnimationMixer(scene),
    a = mixer.clipAction(clip);
  a.setLoop(T.LoopOnce, 1);
  a.clampWhenFinished = true;
  a.play();
  return {
    tick: (t) => {
      mixer.setTime(t);
      scene.updateMatrixWorld(true);
    },
    stop: () => a.stop(),
  };
}
for (const file of fs
  .readdirSync(folder + "GLB")
  .filter((f) => f.endsWith(".glb"))
  .sort()) {
  const name = file.slice(0, -4),
    { scene, animations, sha256 } = await read("GLB/" + name);
  assert.equal(animations.length, 1);
  const clip = animations[0],
    n = clip.tracks[0].times.length;
  const bones = clip.tracks
    .filter((t) => t.name.endsWith(".quaternion"))
    .map((t) => t.name.split(".")[0]);
  assert.equal(bones.length, 66);
  assert.equal(clip.tracks.length, 67);
  assert.equal(clip.tracks.at(-1).name, "pelvis.position");
  for (const t of clip.tracks) {
    assert.equal(t.times.length, n);
    assert(t.times.every((t, i) => Math.abs(t - i / hz) < 1e-6));
    assert(t.values.every(Number.isFinite));
  }
  const a = action(scene, clip),
    b = action(avatar.scene, clip),
    f = [],
    q = [];
  let maxBindError = 0,
    rootTravel = 0;
  for (let i = 0; i < n; i++) {
    a.tick(i / hz);
    b.tick(i / hz);
    const p = world(scene);
    for (const k of bones)
      maxBindError = Math.max(
        maxBindError,
        at(scene, k).distanceTo(at(avatar.scene, k)),
      );
    rootTravel = Math.max(rootTravel, at(scene, "root").length());
    f.push(p);
    q.push(
      Object.fromEntries(
        bones.map((k) => [k, get(scene, k).quaternion.clone().normalize()]),
      ),
    );
  }
  a.stop();
  b.stop();
  clips[name] = { f, q, n, bones };
  db.clips[name] = {
    sha256,
    n,
    bones: bones.length,
    rootTravel,
    maxBindErrorMm: maxBindError * 1000,
    ...stats(f),
  };
}
assert.equal(Object.keys(clips).length, 35);
assert(Math.max(...Object.values(db.clips).map((d) => d.maxBindErrorMm)) < 1);
const S = "Sword_slash",
  R = "Dodge_roll",
  J = "Run_jog_forwards",
  F = "Run_sprint",
  I = "Idle_relaxed",
  B = "Block_with_the_sword";
const event = {
  [S]: db.clips[S].hand_r.speedPeak.frame,
  [R]: db.clips[R].firstInversion,
  [B]: db.clips[B].hand_r.speedPeak.frame,
};
const plans = [
  [S, R, 12, 39],
  [F, R, 1, 14],
  [J, R, 1, 21],
  [R, S, 24, 38],
  [F, S, 1, 14],
  [S, B, 12, 39],
  [F, I, 1, 14],
  [J, I, 1, 21],
];
const keys = [...new Set(plans.flatMap((p) => p.slice(0, 2)))].concat([
  "Jump_take_off",
  "Jump_in_the_air",
  "Jump_landing",
]);
const tracks = {};
for (const name of keys) {
  tracks[name] = clips[name].f.map((p, i, frames) => ({
    frame: i,
    time: i / hz,
    pelvis: p.pelvis.toArray(),
    head: p.Head.toArray(),
    rightWrist: p.hand_r.toArray(),
    wristSpeed: i ? step(frames[i - 1], p, "hand_r").length() : null,
    leftBall: p.ball_l.toArray(),
    rightBall: p.ball_r.toArray(),
  }));
}
const Vmix = (p, q, w) => p.clone().lerp(q, w);
const h = (x) => x * x * (3 - 2 * x);
function seam(a, i, b, j) {
  const p = a.f[i],
    q = b.f[j],
    next = b.f[j + 1];
  const d = rms(features.map((k) => pos(p, k).distanceTo(pos(q, k))));
  const v = rms(
    features.map((k) => step(a.f[i - 1], p, k).distanceTo(step(q, next, k))),
  );
  return { j, d, v, score: Math.hypot(d, 0.065 * v) };
}
// Authoritative transforms: blend local bone quaternions, solve pelvis placement through parent's inverse.
// The arriving clip keeps its velocity after blend. Integrated variant may shift its landing point.
function render(a, i, b, j, kind, frames = blend + 1, samples = null) {
  const integrated = kind === "integrate" || kind === "bounded";
  const correction = new V();
  if (kind === "bounded") {
    for (let m = 1; m <= blend; m++) {
      const va = minus(a.f[i + m].pelvis, a.f[i + m - 1].pelvis);
      const vb = minus(b.f[j + m].pelvis, b.f[j + m - 1].pelvis);
      correction.add(va.sub(vb).multiplyScalar(1 - h((m - 0.5) / blend)));
    }
    correction.y = 0;
    const length = correction.length();
    correction.multiplyScalar(length > 0.15 ? 1 - 0.15 / length : 0);
  }

  const result = [a.f[i - 1], a.f[i]],
    body = avatar.scene,
    root = get(body, "pelvis");
  const offset = minus(a.f[i].pelvis, b.f[j].pelvis);
  offset.y = 0;
  for (let n = 1; n <= frames; n++) {
    const u = Math.min(n / blend, 1),
      w = kind === "cut" ? 1 : h(u);
    const pi = Math.min(i + n, a.n - 1),
      pj = Math.min(j + n, b.n - 1);
    const p = a.f[pi].pelvis,
      q = b.f[pj].pelvis.clone().add(offset);
    const target = Vmix(p, q, w);
    if (integrated) {
      const va = minus(p, a.f[Math.min(i + n - 1, a.n - 1)].pelvis);
      const vb = minus(
        b.f[pj].pelvis,
        b.f[Math.min(j + n - 1, b.n - 1)].pelvis,
      );
      const r = result
        .at(-1)
        .pelvis.clone()
        .add(Vmix(va, vb, h(Math.min(1, (n - 0.5) / blend))));
      r.addScaledVector(correction, h(Math.min(1, (n - 1) / blend)) - w);
      target.x = r.x;
      target.z = r.z;
    }
    for (const k of a.bones)
      get(body, k).quaternion.copy(a.q[pi][k]).slerp(b.q[pj][k], w);
    root.position.copy(root.parent.worldToLocal(target.clone()));
    const pt = world(body);
    assert(pt.pelvis.distanceTo(target) < 1e-5);
    result.push(pt);
    if (samples)
      samples.push({
        p: pt.pelvis,
        q: Object.fromEntries(
          a.bones.map((k) => [k, get(body, k).quaternion.clone()]),
        ),
      });
  }
  return result;
}
function outcome(a, i, b, j, kind) {
  const f = render(a, i, b, j, kind);
  const speed = f.slice(1).map((p, k) => step(f[k], p, "pelvis"));
  const rootAcc = Math.max(
    ...speed
      .slice(1)
      .map((p, k) => Math.hypot(p.x - speed[k].x, p.z - speed[k].z) * hz),
  );
  const peakAcc = Math.max(
    ...f
      .slice(2)
      .map((p, k) =>
        rms(
          features.map(
            (x) =>
              step(f[k], f[k + 1], x).distanceTo(step(f[k + 1], p, x)) * hz,
          ),
        ),
      ),
  );
  const end = minus(f.at(-1).pelvis, f[1].pelvis).sub(
    minus(b.f[j + blend + 1].pelvis, b.f[j].pelvis),
  );
  const skate = [];
  for (const side of ["ball_l", "ball_r"]) {
    for (let n = 2; n < f.length; n++) {
      const p = f[n - 1][side],
        q = f[n][side];
      if (p.y < 0.05 && q.y < 0.05)
        skate.push(Math.hypot(q.x - p.x, q.z - p.z) * 100);
    }
  }
  return {
    rootAcc,
    peakAcc,
    endOffsetCm: 100 * Math.hypot(end.x, end.z),
    nearFrames: skate.length,
    nearTravelCm: skate.reduce((s, v) => s + v, 0),
  };
}

for (const [src, dst, start, end] of plans) {
  const a = clips[src],
    b = clips[dst],
    limit = Math.min(6, Math.max(0, (event[dst] ?? 11) - blend));
  assert(end + blend < a.n);
  const test = {
    src,
    dst,
    event: event[dst] ?? null,
    limit,
    rows: [],
    summary: {},
  };
  for (let i = start; i <= end; i++) {
    const opts = Array.from({ length: b.n - blend - 1 }, (_, j) =>
      seam(a, i, b, j),
    );
    const best = (list, k) => list.reduce((p, q) => (q[k] < p[k] ? q : p));
    const valid = opts.slice(0, limit + 1),
      naive = best(opts, "d"),
      chosen = best(valid, "score");
    const row = { i };
    for (const [method, m, blendKind] of [
      ["hard", opts[0], "cut"],
      ["fixed", opts[0], "blend"],
      ["global", naive, "blend"],
      ["window", best(valid, "d"), "blend"],
      ["velocity", chosen, "blend"],
      ["integrate", chosen, "integrate"],
      ["bounded", chosen, "bounded"],
    ]) {
      row[method] = { ...m, ...outcome(a, i, b, m.j, blendKind) };
    }
    test.rows.push(row);
  }
  for (const key of [
    "hard",
    "fixed",
    "global",
    "window",
    "velocity",
    "integrate",
    "bounded",
  ]) {
    const v = test.rows.map((r) => r[key]);
    const median = (k) => quant(v.map((x) => x[k]));
    test.summary[key] = {
      entryRange: range(v.map((x) => x.j)),
      skipped: event[dst] ? v.filter((x) => x.j >= event[dst]).length : null,
      distanceCm: 100 * median("d"),
      velocityGap: median("v"),
      rootAcc: median("rootAcc"),
      peakAcc: median("peakAcc"),
      endOffsetCm: median("endOffsetCm"),
      nearFrames: v.reduce((s, x) => s + x.nearFrames, 0),
      nearTravelCm: v.reduce((s, x) => s + x.nearTravelCm, 0),
    };
  }
  db.tests.push(test);
  console.log(
    src,
    dst,
    limit,
    test.rows.length,
    Object.entries(test.summary).map(([k, v]) => [
      k,
      v.skipped,
      v.entryRange,
      ...[v.distanceCm, v.rootAcc, v.peakAcc, v.endOffsetCm].map(
        (x) => +x.toFixed(2),
      ),
    ]),
  );
}
const dump = (name, obj) =>
  fs.writeFileSync(
    "实验/KinemIQ" + name + ".json",
    JSON.stringify(
      obj,
      (_, v) => (typeof v === "number" ? +v.toFixed(6) : v),
      2,
    ) + "\n",
  );
assert(
  db.tests.every((t) =>
    t.rows.every((row) => row.bounded.endOffsetCm <= 15.001),
  ),
);
dump("切入", db);
dump("轨迹", tracks);

// Pack three offline comparisons, no project-private model data or CDN.
const examples = [];
for (const [testIndex, i, title, methods, note] of [
  [
    0,
    20,
    "挥刀 → 闪滚",
    ["global", "window", "integrate"],
    "红色标记为输入瞬间。看左边跳到收身，另两组经过头部朝下。",
  ],
  [
    4,
    11,
    "冲刺 → 挥刀",
    ["global", "window", "integrate"],
    "看右腕是否完成横扫。公开文件没有刀具，腕速只作动作事件的近似标记。",
  ],
  [
    6,
    11,
    "冲刺 → 待机",
    ["velocity", "integrate", "bounded"],
    "地面横线是输入时的骨盆投影。比较继续前移的距离，以及脚底在制动时的移动。",
  ],
  [
    3,
    28,
    "闪滚 → 挥刀",
    ["hard", "fixed", "integrate"],
    "对照第 0 到 5 帧肩和腕的速度变化。看第 11 帧的横扫有没有被提前截掉。",
  ],
]) {
  const test = db.tests[testIndex],
    a = clips[test.src],
    b = clips[test.dst],
    row = test.rows.find((x) => x.i === i);
  const item = { title, note, bones: a.bones, i, methods: [] };
  for (const key of methods) {
    const j = row[key].j,
      samples = [];
    for (let u = 0; u <= i; u++) samples.push({ p: a.f[u].pelvis, q: a.q[u] });
    render(
      a,
      i,
      b,
      j,
      { hard: "cut", integrate: "integrate", bounded: "bounded" }[key] ||
        "blend",
      36,
      samples,
    );
    const data = Float32Array.from(
      samples.flatMap(({ p, q }) => [
        p.x - a.f[i].pelvis.x,
        p.y,
        p.z - a.f[i].pelvis.z,
        ...a.bones.flatMap((k) => q[k].toArray()),
      ]),
    );
    item.methods.push({
      key,
      j,
      clipLength: b.n,
      data: Buffer.from(data.buffer).toString("base64"),
      offset: row[key].endOffsetCm.toFixed(1),
      acc: row[key].rootAcc.toFixed(1),
    });
  }
  examples.push(item);
}
const { build } = await import("esbuild");
const markup = fs.readFileSync("实验/KinemIQ模板.html", "utf8");
const js = await build({
  stdin: {
    contents:
      "export * from 'three'; export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'",
    resolveDir: process.cwd(),
  },
  format: "iife",
  bundle: true,
  minify: true,
  write: false,
  globalName: "THREE",
});
const code = js.outputFiles[0].text.replaceAll("</script", "<\\/script");
const html = markup
  .replace("/*LIB*/", () => code)
  .replace("/*LICENSE*/", () =>
    fs.readFileSync("node_modules/three/LICENSE", "utf8"),
  )
  .replace("/*TAKES*/", () => JSON.stringify(examples))
  .replace("/*MODEL*/", () =>
    fs.readFileSync(folder + "KinemIQ_Mannequin.glb").toString("base64"),
  );
fs.writeFileSync("实验/KinemIQ打断.html", html);
