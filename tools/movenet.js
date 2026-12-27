// Offline MoveNet Lightning v4. Run node tools/movenet.js [cpu|webgl] [frame step] [crop width=1]
// Inference sees pixels only. Pose references are read for scoring after detection.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
const base = ".local/movenet/",
  dir = "实验/",
  file = dir + "动捕标定.mp4",
  ref = dir + "动捕标定.json";
const [backend = "webgl", every = "1", fraction = "1"] = process.argv.slice(2);
const stride = +every,
  crop = +fraction;
assert(
  ["cpu", "webgl"].includes(backend) &&
    Number.isInteger(stride) &&
    stride >= 1 &&
    crop >= 0.5 &&
    crop <= 1,
);
const read = (p) => fs.readFileSync(p),
  base64 = (p) => read(p).toString("base64");
const sha = (p) => createHash("sha256").update(read(p)).digest("hex");
const tag = backend + "-" + stride + "-" + crop,
  output = dir + "MoveNet-" + tag;
const truth = JSON.parse(read(ref)),
  json = JSON.parse(read(base + "model.json"));
const shards = json.weightsManifest.flatMap((m) => m.paths);
const cfg = {
  backend,
  source:
    "https://www.kaggle.com/api/v1/models/google/movenet/tfJs/singlepose-lightning/4/download",
  stride,
  crop,
  model: sha(base + "tf.tar.gz"),
  script: sha("tools/movenet.js"),
  video: sha(file),
  ref: sha(ref),
  testImage: sha(dir + "Nova.jpg"),
  weights: shards.map((p) => sha(base + p)),
  inputs: json.signature,
  tf: sha(base + "node_modules/@tensorflow/tfjs/dist/tf.min.js"),
};
assert.equal(
  cfg.model,
  "28b9a96dde847d2c5dd0d44ddd131d6dfd388b8a014a4535dc31b4059ce61765",
);
assert.deepEqual(truth.keys, [
  "shoulder.L",
  "shoulder.R",
  "hip.L",
  "hip.R",
  "knee.L",
  "knee.R",
  "ankle.L",
  "ankle.R",
]);
const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  userDataDir: path.resolve(base + "chrome-" + tag),
  protocolTimeout: 360000,
  args: [
    "--disable-background-networking",
    "--disable-sync",
    "--disable-component-update",
    "--no-first-run",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage();
  await page.setOfflineMode(true);
  await page.setContent(
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; media-src data:; img-src data:; script-src 'unsafe-inline' 'unsafe-eval'\">",
  );
  await page.addScriptTag({
    path: base + "node_modules/@tensorflow/tfjs/dist/tf.min.js",
  });
  const info = await page.evaluate(
    async ({ json, bin, jpg, backend }) => {
      if (!(await tf.setBackend(backend)))
        throw Error("TensorFlow backend unavailable");
      await tf.ready();
      const model = await tf.loadGraphModel(
        tf.io.fromMemory({
          modelTopology: json.modelTopology,
          weightSpecs: json.weightsManifest.flatMap((m) => m.weights),
          weightData: Uint8Array.from(atob(bin), (c) => c.charCodeAt()).buffer,
          signature: json.signature,
        }),
      );
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 192;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      window.detect = (image, x, y, size) => {
        ctx.drawImage(image, x, y, size, size, 0, 0, 192, 192);
        return tf.tidy(() => {
          const z = model.execute(
            tf.browser.fromPixels(canvas).expandDims(0).toInt(),
          );
          if (z.shape.join(",") !== "1,1,17,3")
            throw Error("Unexpected output shape");
          return z
            .arraySync()[0][0]
            .map(([v, u, score]) => [x + size * u, y + size * v, score]);
        });
      };
      const img = new Image();
      img.src = "data:image/jpeg;base64," + jpg;
      await img.decode();
      const sample = window.detect(img, 0, 0, 300);
      const check = document.createElement("canvas");
      check.width = check.height = 300;
      const c = check.getContext("2d");
      c.drawImage(img, 0, 0, 300, 300, 0, 0, 300, 300);
      for (const [a, b] of [
        [5, 6],
        [5, 7],
        [7, 9],
        [6, 8],
        [8, 10],
        [5, 11],
        [6, 12],
        [11, 12],
        [11, 13],
        [13, 15],
        [12, 14],
        [14, 16],
      ]) {
        c.beginPath();
        c.moveTo(...sample[a].slice(0, 2));
        c.lineTo(...sample[b].slice(0, 2));
        c.lineWidth = 2;
        c.strokeStyle = "#18a2d3";
        c.stroke();
      }
      for (const [x, y, p] of sample) {
        c.beginPath();
        c.arc(x, y, 3, 0, 2 * Math.PI);
        c.fillStyle = p >= 0.3 ? "#1de69c" : "#ff6459";
        c.fill();
      }
      return {
        sample,
        png: check.toDataURL().split(",")[1],
        tfVersion: tf.version.tfjs,
        backend: tf.getBackend(),
      };
    },
    {
      json,
      backend,
      bin: Buffer.concat(shards.map((s) => read(base + s))).toString("base64"),
      jpg: base64(dir + "Nova.jpg"),
    },
  );
  fs.writeFileSync(output + ".png", Buffer.from(info.png, "base64"));
  delete info.png;
  console.log("Nova", info);
  const rows = [];
  await page.exposeFunction("batch", (batch) => {
    rows.push(...batch);
    console.log("已检测", rows.length);
  });
  const seconds = await page.evaluate(
    async ({ mp4, n, fps, size, stride, crop }) => {
      const v = document.createElement("video");
      await new Promise((resolve, reject) => {
        v.onloadeddata = resolve;
        v.onerror = () => reject(Error("MP4 decode failed"));
        v.src = "data:video/mp4;base64," + mp4;
        v.load();
      });
      if (
        v.videoWidth !== size ||
        v.videoHeight !== size ||
        Math.abs(v.duration * fps - n) > 0.5
      )
        throw Error("标定尺寸或时长不符");
      const box = size * crop,
        left = (size - box) / 2;
      let frames = [],
        start = performance.now();
      for (let i = 0; i < n; i += stride) {
        await new Promise((resolve, reject) => {
          v.onseeked = resolve;
          v.onerror = reject;
          v.currentTime = (i + 0.5) / fps;
        });
        frames.push({ i, landmarks: window.detect(v, left, left, box) });
        if (frames.length === 48) {
          await window.batch(frames);
          frames = [];
        }
      }
      if (frames.length) await window.batch(frames);
      return (performance.now() - start) / 1000;
    },
    {
      mp4: base64(file),
      n: truth.truth.length,
      fps: truth.fps,
      size: truth.width,
      stride,
      crop,
    },
  );
  assert.equal(rows.length, Math.ceil(truth.truth.length / stride));
  const median = (a) => {
    if (!a.length) return null;
    const b = a.slice().sort((x, y) => x - y);
    return (
      (b[Math.floor((a.length - 1) / 2)] + b[Math.floor(a.length / 2)]) / 2
    );
  };
  const groups = {};
  for (const row of rows) {
    const ref = truth.truth[row.i];
    assert.equal(row.i, ref.frame);
    const lm = [5, 6, 11, 12, 13, 14, 15, 16].map((i) => row.landmarks[i]);
    const errs = (swap) =>
      ref.joints.map(([x, y], k) =>
        Math.hypot(x - lm[k ^ swap][0], y - lm[k ^ swap][1]),
      );
    row.px = errs(0);
    row.swapped = errs(1);
    row.scores = lm.map((p) => p[2]);
    const group = ref.view + ref.mode;
    (groups[group] ??= []).push(row);
  }
  const summary = Object.entries(groups).map(([group, arr]) => {
    const all = arr.flatMap((a) => a.px),
      high = arr.flatMap((a) => a.px.filter((_, i) => a.scores[i] >= 0.3));
    return {
      group,
      frames: arr.length,
      medianPx: median(all),
      anklePx: median(arr.flatMap((a) => a.px.slice(6))),
      swappedPx: median(arr.flatMap((a) => a.swapped)),
      confidence: median(arr.flatMap((a) => a.scores)),
      confident: high.length,
      total: all.length,
      confidentPx: median(high),
      within32: all.filter((x) => x <= 32).length,
      confidentWithin32: high.filter((x) => x <= 32).length,
    };
  });
  console.table(summary);
  fs.writeFileSync(
    output + ".json",
    JSON.stringify({ cfg, info, seconds, summary, rows }, (_, v) =>
      typeof v === "number" ? +v.toFixed(6) : v,
    ),
  );
} finally {
  await browser.close();
}
