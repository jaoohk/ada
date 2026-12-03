/**
 * Repara arquivos que passaram por um round-trip ANSI→UTF-8 (mojibake CP1252).
 * Seguro: só reescreve quando a reversão decodifica sem caractere inválido.
 *
 *   node scripts/fix-encoding.mjs
 */
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

const CP1252 = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026, 0x86: 0x2020,
  0x87: 0x2021, 0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160, 0x8b: 0x2039, 0x8c: 0x0152,
  0x8e: 0x017d, 0x91: 0x2018, 0x92: 0x2019, 0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022,
  0x96: 0x2013, 0x97: 0x2014, 0x98: 0x02dc, 0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a,
  0x9c: 0x0153, 0x9e: 0x017e, 0x9f: 0x0178,
};

const reverse = new Map();
for (const [byte, cp] of Object.entries(CP1252)) reverse.set(String.fromCodePoint(cp), Number(byte));

function toBytes(text) {
  const bytes = [];
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (code < 0x100) {
      bytes.push(code);
    } else if (reverse.has(ch)) {
      bytes.push(reverse.get(ch));
    } else {
      return null; // caractere fora do CP1252: não é mojibake deste tipo
    }
  }
  return Buffer.from(bytes);
}

const MARKERS = /Ã|â€|ðŸ|Â/;

async function walk(dir, out = []) {
  for (const entry of await readdir(dir)) {
    if (["node_modules", ".next", ".vercel", ".data", "src"].includes(entry)) continue;
    const full = path.join(dir, entry);
    const info = await stat(full);
    if (info.isDirectory()) await walk(full, out);
    else if (/\.(ts|tsx|css|md|mjs|json|html)$/.test(entry)) out.push(full);
  }
  return out;
}

const files = await walk(".");
let fixed = 0;

for (const file of files) {
  const raw = await readFile(file, "utf8");
  const text = raw.replace(/^\uFEFF/, "");
  if (!MARKERS.test(text)) {
    if (raw !== text) {
      await writeFile(file, text, "utf8");
      console.log("BOM removido:", file);
      fixed++;
    }
    continue;
  }

  const bytes = toBytes(text);
  if (!bytes) continue;

  const candidate = bytes.toString("utf8");
  if (candidate.includes("\uFFFD")) continue;
  if (MARKERS.test(candidate)) continue;

  await writeFile(file, candidate, "utf8");
  console.log("reparado:", file);
  fixed++;
}

console.log(`${fixed} arquivo(s) reparado(s)`);
