import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const possibleSources = [
  path.resolve(projectRoot, "public/tapy-icon-black.png"),
  path.resolve(projectRoot, "public/tp-black.png"),
  path.resolve(process.env.HOME || "", "Downloads/tp-black.png"),
  path.resolve(process.env.HOME || "", "Downloads/polotno/polotno-8.png"),
  path.resolve(projectRoot, "public/favicon.png"),
  path.resolve(projectRoot, "src/app/icon.png"),
];

function findSourceImage() {
  for (const src of possibleSources) {
    if (fs.existsSync(src)) {
      return src;
    }
  }
  return null;
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function main() {
  const source = findSourceImage();
  if (!source) {
    console.warn("[setup-icons] No source icon image found in expected locations.");
    return;
  }

  console.log(`[setup-icons] Using icon source: ${source}`);
  const iconBuffer = fs.readFileSync(source);

  const targets = [
    path.resolve(projectRoot, "src/app/icon.png"),
    path.resolve(projectRoot, "src/app/apple-icon.png"),
    path.resolve(projectRoot, "public/icon.png"),
    path.resolve(projectRoot, "public/favicon.png"),
    path.resolve(projectRoot, "public/favicon.ico"),
    path.resolve(projectRoot, "public/apple-icon.png"),
  ];

  for (const target of targets) {
    ensureDir(path.dirname(target));
    fs.writeFileSync(target, iconBuffer);
    console.log(`[setup-icons] Created: ${path.relative(projectRoot, target)}`);
  }

  // Also create a modern vector SVG icon for browsers supporting SVG favicons
  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="tapy-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#00A3FF" />
      <stop offset="50%" stop-color="#0080FF" />
      <stop offset="100%" stop-color="#3B82F6" />
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="224" fill="url(#tapy-bg)"/>
  <path d="M 227 341 L 834 341 C 685 341 575 410 490 525 C 418 622 340 682 227 682 L 227 618 C 318 618 382 568 440 488 C 506 397 598 341 716 341 L 227 341 Z" fill="#FFFFFF"/>
</svg>`;

  fs.writeFileSync(path.resolve(projectRoot, "public/favicon.svg"), svgContent);
  console.log("[setup-icons] Successfully configured all favicons and icons.");
}

main();
