import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const possibleSources = [
  path.resolve(projectRoot, "public/tapy-icon-black.png"),
  path.resolve(projectRoot, "public/tp-black.png"),
  path.resolve(process.env.HOME || "", "Downloads/tp-black.png"),
  path.resolve(process.env.HOME || "", "Downloads/polotno/polotno-8.png"),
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

/**
 * Wrap PNG-encoded favicon images in a classic .ico container.
 * Modern browsers support PNG-in-ICO; 16/32/48 covers tabs, bookmarks and
 * Windows shortcuts without a 2048×2048 payload.
 */
function buildIco(pngImages) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(pngImages.length, 4);

  let offset = 6 + 16 * pngImages.length;
  const entries = pngImages.map(({ size, buffer }) => {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette colours
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += buffer.length;
    return entry;
  });

  return Buffer.concat([
    header,
    ...entries,
    ...pngImages.map(({ buffer }) => buffer),
  ]);
}

async function main() {
  const source = findSourceImage();
  if (!source) {
    console.warn(
      "[setup-icons] No source icon image found in expected locations."
    );
    return;
  }

  console.log(`[setup-icons] Using icon source: ${source}`);
  const sourceBuffer = fs.readFileSync(source);

  // A 2048px source should not be shipped as every icon size. Resize from the
  // original bitmap (lanczos) so the mark stays crisp at each target.
  const pngTargets = [
    ["src/app/icon.png", 512],
    ["src/app/apple-icon.png", 180],
    ["public/icon.png", 512],
    ["public/favicon.png", 32],
    ["public/apple-icon.png", 180],
  ];

  for (const [relativeTarget, size] of pngTargets) {
    const target = path.resolve(projectRoot, relativeTarget);
    ensureDir(path.dirname(target));
    const buffer = await sharp(sourceBuffer)
      .resize(size, size, { fit: "fill" })
      .png({ compressionLevel: 9, effort: 10 })
      .toBuffer();
    fs.writeFileSync(target, buffer);
    console.log(
      `[setup-icons] ${relativeTarget}: ${size}×${size}, ${buffer.length} bytes`
    );
  }

  const icoSizes = [16, 32, 48];
  const pngImages = [];
  for (const size of icoSizes) {
    const buffer = await sharp(sourceBuffer)
      .resize(size, size, { fit: "fill" })
      .png({ compressionLevel: 9, effort: 10 })
      .toBuffer();
    pngImages.push({ size, buffer });
  }
  const icoBuffer = buildIco(pngImages);
  for (const relativeTarget of ["src/app/favicon.ico", "public/favicon.ico"]) {
    const target = path.resolve(projectRoot, relativeTarget);
    ensureDir(path.dirname(target));
    fs.writeFileSync(target, icoBuffer);
    console.log(
      `[setup-icons] ${relativeTarget}: ${icoSizes.join("/")} px, ${icoBuffer.length} bytes`
    );
  }

  // Also create a modern vector SVG icon for browsers supporting SVG favicons.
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

main().catch((error) => {
  console.error("[setup-icons] FAILED:", error);
  process.exitCode = 1;
});
