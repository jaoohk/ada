/**
 * Monta public/brand/logo.svg (lockup auto-contido: retrato em base64 + wordmark).
 *   node scripts/lockup.mjs
 */
import { readFile, writeFile } from "node:fs/promises";

const mark = await readFile("public/brand/mark.png");
const b64 = mark.toString("base64");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 268 80" width="268" height="80" role="img" aria-label="Ada">
  <defs>
    <clipPath id="ada-tile">
      <rect x="8" y="8" width="64" height="64" rx="15"/>
    </clipPath>
  </defs>

  <rect x="8" y="8" width="64" height="64" rx="15" fill="#f3f2ea"/>
  <image x="8" y="8" width="64" height="64" preserveAspectRatio="xMidYMid slice"
         clip-path="url(#ada-tile)" href="data:image/png;base64,${b64}"/>
  <rect x="8.5" y="8.5" width="63" height="63" rx="14.5" fill="none" stroke="#0d1836" stroke-opacity="0.18"/>

  <text x="88" y="52"
        font-family="Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Times New Roman', serif"
        font-size="36" font-weight="600" letter-spacing="-0.6" fill="#1d2f7d">Ada</text>
  <circle cx="161" cy="49" r="3.6" fill="#2b42a8"/>
</svg>
`;

await writeFile("public/brand/logo.svg", svg, "utf8");
console.log("logo.svg", svg.length, "bytes");
