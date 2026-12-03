/**
 * Gera TODOS os assets da marca a partir da personagem original (ada-mascot.png).
 *   node scripts/mascot.mjs && node scripts/lockup.mjs
 */
import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const SRC = "public/brand/src/ada-mascot.png";
const OUT = "public/brand";

const INK = [43, 66, 168];       // tinta azul (papel)
const BG_INK = [86, 112, 224];   // tinta azul (fundo transparente)
const PAPER = [243, 242, 234];

const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

async function raw(file, width, height, crop, contrast) {
  let img = sharp(file).grayscale();
  if (crop) img = img.extract(crop);
  img = img.resize({ width, height, fit: "cover" });
  if (contrast !== 1) img = img.linear(contrast, 128 * (1 - contrast));
  const { data } = await img.raw().toBuffer({ resolveWithObject: true });
  return data;
}

async function dither(data, width, height, ink, paper, gamma) {
  const channels = paper === null ? 4 : 3;
  const out = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const l = data[y * width + x] / 255;
      const dark = Math.pow(1 - l, gamma);
      const on = dark > (BAYER[y & 7][x & 7] + 0.5) / 64;
      const c = on ? ink : paper;
      const i = (y * width + x) * channels;
      if (c === null) continue;
      out[i] = c[0];
      out[i + 1] = c[1];
      out[i + 2] = c[2];
      if (channels === 4) out[i + 3] = on ? 235 : 0;
    }
  }
  return sharp(out, { raw: { width, height, channels } }).png({ compressionLevel: 9 }).toBuffer();
}

async function save(name, buf) {
  await sharp(buf).toFile(`${OUT}/${name}`);
  console.log(name, buf.length, "bytes");
}

// retrato inteiro
const p = await raw(SRC, 720, 900, null, 1.14);
await save("portrait.png", await dither(p, 720, 900, INK, PAPER, 1.02));

// ícone 1:1 (cabeça + headset)
const m = await raw(SRC, 520, 520, { left: 180, top: 205, width: 440, height: 440 }, 1.2);
await save("mark.png", await dither(m, 520, 520, INK, PAPER, 1.05));

// favicon (rosto com óculos)
const f = await raw(SRC, 256, 256, { left: 230, top: 265, width: 340, height: 340 }, 1.24);
await save("face.png", await dither(f, 256, 256, INK, PAPER, 1.08));

// fundos transparentes para o CSS
const crop = { left: 90, top: 120, width: 620, height: 349 };
const coarse = await dither(await raw(SRC, 480, 270, crop, 1.2), 480, 270, BG_INK, null, 1.05);
await save("ada-bg-pixels.png", await sharp(coarse).resize(1920, 1080, { kernel: "nearest" }).png().toBuffer());
const fine = await dither(await raw(SRC, 1920, 1080, crop, 1.16), 1920, 1080, BG_INK, null, 1.02);
await save("ada-bg-fine.png", fine);

await writeFile("app/icon.png", await sharp(`${OUT}/face.png`).png().toBuffer());
console.log("app/icon.png atualizado");

