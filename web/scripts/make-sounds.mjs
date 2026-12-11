// 產生開場音效（投幣聲、跳數字聲），寫到 public/sounds/。
// 只有改音色時才需要重跑：node scripts/make-sounds.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const RATE = 44100;

function render(seconds, voices) {
  const n = Math.floor(RATE * seconds);
  const buf = new Float32Array(n);
  for (const { f, start = 0, dur, vol, wave = "sine" } of voices) {
    const s0 = Math.floor(start * RATE);
    for (let i = 0; i < dur * RATE && s0 + i < n; i++) {
      const t = i / RATE;
      const ph = 2 * Math.PI * f * t;
      const osc = wave === "triangle" ? (2 / Math.PI) * Math.asin(Math.sin(ph)) : Math.sin(ph);
      const env = Math.min(1, t / 0.006) * Math.exp((-5 * t) / dur);
      buf[s0 + i] += osc * env * vol;
    }
  }
  return buf;
}

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767, i * 2));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

mkdirSync("public/sounds", { recursive: true });
writeFileSync(
  "public/sounds/coin.wav",
  wav(
    render(1.5, [
      { f: 1568, dur: 0.9, vol: 0.4 },
      { f: 3136, dur: 0.5, vol: 0.1 },
      { f: 2093, start: 0.11, dur: 1.3, vol: 0.38 },
      { f: 4186, start: 0.11, dur: 0.6, vol: 0.08 },
    ]),
  ),
);
writeFileSync("public/sounds/tick.wav", wav(render(0.15, [{ f: 880, dur: 0.12, vol: 0.25, wave: "triangle" }])));
console.log("已寫入 public/sounds/coin.wav、tick.wav");
