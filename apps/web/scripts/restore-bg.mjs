import { readFile, writeFile } from "node:fs/promises";

const file = "app/globals.css";
let css = await readFile(file, "utf8");

// 1. fundo do dashboard mais presente, com máscara suave
css = css.replace(
  /\.ada-bg--soft \{[^}]*\}/,
  [
    ".ada-bg--soft {",
    "  opacity: 0.13;",
    "  -webkit-mask-image: radial-gradient(ellipse 78% 88% at 68% 38%, #000 42%, transparent 100%);",
    "  mask-image: radial-gradient(ellipse 78% 88% at 68% 38%, #000 42%, transparent 100%);",
    "}",
  ].join("\n"),
);

// 2. textura do retrato no rodapé da sidebar
const sideAfter = [
  "/* retrato em textura no rodapé da sidebar */",
  ".side::after {",
  '  content: "";',
  "  position: absolute;",
  "  inset: auto 0 0 0;",
  "  height: 190px;",
  '  background: url("/brand/ada-bg-pixels.png") 62% 30% / cover no-repeat;',
  "  opacity: 0.16;",
  "  pointer-events: none;",
  "  -webkit-mask-image: linear-gradient(to top, #000 8%, transparent 92%);",
  "  mask-image: linear-gradient(to top, #000 8%, transparent 92%);",
  "}",
  "",
].join("\n");

if (!css.includes(".side::after")) {
  css = css.replace(".side > * {", `${sideAfter}\n.side > * {`);
}

await writeFile(file, css.replace(/^\uFEFF/, ""), "utf8");

console.log("soft-bg:", css.includes("opacity: 0.13"));
console.log("side::after:", css.includes(".side::after"));
