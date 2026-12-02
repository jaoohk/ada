/**
 * Converte uma foto em duotone com dithering ordenado (estilo clichê/halftone).
 *
 *   node scripts/halftone.mjs
 *
 * Gera as variações usadas pela marca em public/brand/.
 */
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const SRC = process.env.ADA_SRC || "public/brand/src/ada-lovelace.jpg";
const OUT = "public/brand";

const INK = [43, 66, 168];      // azul de impressão
const PAPER = [243, 242, 234];  // papel
const SPECKLE = 0.055;          // ruído de fundo (pontos soltos no papel)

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

async function halftone(file, { width, crop, gamma = 1.0, contrast = 1.0, ink = INK, paper = PAPER }) {
  let img = sharp(file).rotate();
  if (crop) img = img.extract(crop);

  let pipeline = img.grayscale().resize({ width, withoutEnlargement: true });
  if (contrast !== 1) {
    const offset = 128 * (1 - contrast);
    pipeline = pipeline.linear(contrast, offset);
  }

  const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const out = Buffer.alloc(W * H * 3);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const l = data[y * W + x] / 255;          // 0 = preto
      const dark = Math.pow(1 - l, gamma);       // densidade de tinta
      const threshold = (BAYER[y & 7][x & 7] + 0.5) / 64;

      let on = dark > threshold;
      if (!on && l > 0.5 && Math.random() < SPECKLE * (1 - l)) on = true; // grão do papel

      const px = on ? ink : paper;
      const i = (y * W + x) * 3;
      out[i] = px[0];
      out[i + 1] = px[1];
      out[i + 2] = px[2];
    }
  }

  return sharp(out, { raw: { width: W, height: H, channels: 3 } })
    .png({ compressionLevel: 9, palette: true, colours: 16 })
    .toBuffer();
}

await mkdir(OUT, { recursive: true });

const jobs = [
  // retrato completo, para hero / social
  { name: "portrait.png", width: 720, gamma: 1.02, contrast: 1.16 },
  // busto quadrado, para o lockup
  { name: "mark.png", width: 520, crop: { left: 260, top: 70, width: 520, height: 520 }, gamma: 1.05, contrast: 1.24 },
  // rosto fechado, para favicon
  { name: "face.png", width: 256, crop: { left: 320, top: 128, width: 420, height: 420 }, gamma: 1.1, contrast: 1.3 },
];

for (const job of jobs) {
  const { name, ...opts } = job;
  const buf = await halftone(SRC, opts);
  await sharp(buf).toFile(path.join(OUT, name));
  console.log(name, buf.length, "bytes");
}


