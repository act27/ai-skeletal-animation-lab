// Measure temporal ankle relabelling on the archived 640-pixel calibration sheet.
import fs from "node:fs";
import assert from "node:assert/strict";
const load = (p) => JSON.parse(fs.readFileSync("实验/" + p + ".json"));
const ref = load("动捕标定"),
  cpu = load("MoveNet-cpu-24-1"),
  full = load("MoveNet-webgl-1-1");
const quant = (a, p) =>
  a.slice().sort((a, b) => a - b)[Math.floor(a.length * p)];
const delta = cpu.rows.flatMap((r) =>
  r.landmarks.map(([x, y], i) =>
    Math.hypot(
      x - full.rows[r.i].landmarks[i][0],
      y - full.rows[r.i].landmarks[i][1],
    ),
  ),
);
const out = { cpu: { n: delta.length, max: Math.max(...delta) }, groups: [] };
for (const crop of [1, 0.8]) {
  const data = load("MoveNet-webgl-1-" + crop);
  assert(data.cfg.video === full.cfg.video && data.cfg.ref === full.cfg.ref);
  for (let start = 0; start < data.rows.length; start += 48) {
    const { view, mode } = ref.truth[start];
    const group = {
      crop,
      start,
      view,
      mode,
      rawP95: quant(
        data.rows.slice(start, start + 48).flatMap((r) => r.px.slice(-2)),
        0.95,
      ),
      tests: [],
    };
    for (const stride of [1, 2, 3])
      for (const [margin, vel] of [
        [null, 0],
        [20, 0],
        [20, 0.5],
        [64, 0],
        [96, 0],
        [128, 0],
        [160, 0],
        [192, 0],
      ]) {
        let prev, last;
        const test = {
          stride,
          margin,
          vel,
          swapped: [],
          beforeBad: 0,
          afterBad: 0,
          points: 0,
        };
        for (let i = start; i < start + 48; i += stride) {
          const a = data.rows[i].landmarks.slice(-2);
          const cost = (idx) =>
            a.reduce(
              (v, [x, y], k) =>
                v +
                Math.hypot(
                  x -
                    last[k ^ idx][0] -
                    vel * (last[k ^ idx][0] - prev[k ^ idx][0]),
                  y -
                    last[k ^ idx][1] -
                    vel * (last[k ^ idx][1] - prev[k ^ idx][1]),
                ),
              0,
            );
          if (last && margin !== null && cost(1) + margin < cost(0)) {
            a.reverse();
            test.swapped.push(i);
          }
          // No truth fed into the assignment.
          const truth = ref.truth[i].joints.slice(-2);
          for (let k = 0; k < 2; k++) {
            test.points++;
            if (data.rows[i].px[6 + k] > 32) test.beforeBad++;
            if (Math.hypot(a[k][0] - truth[k][0], a[k][1] - truth[k][1]) > 32)
              test.afterBad++;
          }
          prev = last || a;
          last = a;
        }
        group.tests.push(test);
      }
    out.groups.push(group);
    console.log(
      view,
      mode,
      crop,
      group.tests
        .filter((t) => t.margin === 128)
        .map((t) => [t.stride, t.beforeBad, t.afterBad]),
    );
  }
}
fs.writeFileSync("实验/MoveNet-时序.json", JSON.stringify(out, null, 2) + "\n");
