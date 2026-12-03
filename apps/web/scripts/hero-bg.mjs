/**
 * Fundos em halftone/pixel para as interfaces.
 *   node scripts/hero-bg.mjs
 *
 * Gera PNG RGBA com tinta azul sobre fundo transparente, para usar sobre o fundo escuro.
 */
import sharp from "sharp";

const SRC = process.env.ADA_SRC || "public/brand/src/ada-lovelace.jpg";
const INK = [86, 112, 224]; // azul mais claro, legível sobre #08080b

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

const CROP = { left: 100, top: 45, width: 760, height: 428 }; // 16:9, rosto + ombros

async function dither(width, height, contrast) {
  const { data } = await sharp(SRC)
    .extract(CROP)
    .grayscale()
    .resize({ width, height, fit: "cover" })
    .linear(contrast, 128 * (1 - contrast))
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const l = data[y * width + x] / 255;
      const dark = Math.pow(1 - l, 1.05);
      const threshold = (BAYER[y & 7][x & 7] + 0.5) / 64;
      if (dark > threshold) {
        const i = (y * width + x) * 4;
        rgba[i] = INK[0];
        rgba[i + 1] = INK[1];
        rgba[i + 2] = INK[2];
        rgba[i + 3] = 235;
      }
    }
  }
  return sharp(rgba, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
}

// Versão pixelada: dithering em baixa resolução e upscale nearest-neighbor.
const coarse = await dither(480, 270, 1.22);
await sharp(coarse).resize(1920, 1080, { kernel: "nearest" }).png({ compressionLevel: 9 }).toFile("public/brand/ada-bg-pixels.png");

// Versão fina: dithering direto na resolução final.
const fine = await dither(1920, 1080, 1.18);
await sharp(fine).png({ compressionLevel: 9 }).toFile("public/brand/ada-bg-fine.png");

console.log("ada-bg-pixels.png e ada-bg-fine.png gerados");

