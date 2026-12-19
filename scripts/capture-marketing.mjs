#!/usr/bin/env node
/**
 * Tapy — marketing asset capture pipeline.
 *
 * Launches the real Tapy app, seeds deterministic localized demo sheets, and
 * captures the landing-page assets straight from the live UI:
 *   - hero-{lang}.webp              2x poster (2880×1800)
 *   - hero-{lang}.mp4 / .webm       silent, seamless 25 fps loop (2880×1800)
 *   - card-1..4-{lang}.webp         tight 2x feature crops (1536×640)
 *
 * Run from the repository root:
 *   node scripts/capture-marketing.mjs
 *
 * Requires Playwright's Chromium, sharp (already installed for Next.js image
 * work), and ffmpeg/ffprobe on PATH. If no server is listening at the capture
 * URL, the script starts `next dev` itself and stops it afterwards.
 *
 * Optional env:
 *   TAPY_CAPTURE_URL=http://127.0.0.1:3210  reuse an already-running dev server
 *   TAPY_CAPTURE_OUT=/path/to/media          override output directory
 *   TAPY_CAPTURE_LANGS=en,de,zh              subset for a fast partial run
 */
import { spawn } from "node:child_process";
import {
  copyFile,
  link,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), "..");
const OUT_DIR = path.resolve(
  process.env.TAPY_CAPTURE_OUT || path.join(ROOT, "public", "media")
);
const DEFAULT_PORT = "3210";
const BASE_URL = (
  process.env.TAPY_CAPTURE_URL || `http://127.0.0.1:${DEFAULT_PORT}`
).replace(/\/$/, "");
const LANGS = (process.env.TAPY_CAPTURE_LANGS || "en,de,zh")
  .split(",")
  .map((l) => l.trim())
  .filter(Boolean);
const DSF = 2;
const HERO_VIEWPORT = { width: 1440, height: 900 };
const CARD_VIEWPORT = { width: 768, height: 640 };
// Crop is in CSS px: the app's content + top tab strip + first 9 lines.
// At DSF=2 that gives 1536×620 (a 768×310 view) — large enough to read at 560px.
const CARD_CROP = { x: 0, y: 0, width: 768, height: 310 };

const SIDEBAR_LABEL = { en: "Sidebar", de: "Seitenleiste", zh: "侧边栏" };

// ---------------------------------------------------------------------------
// Deterministic demo data (all arithmetic is asserted against real UI output)
// ---------------------------------------------------------------------------
const DEMO = {
  en: {
    numberFormatLocale: "en-US",
    folder: "General",
    sheets: [
      {
        key: "budget",
        title: "Monthly Budget",
        content: `// Monthly fixed costs
Rent: 1450 + Utilities: 185
Groceries & coffee = 480
fixed_costs = line2 + line3

// Income & taxes
gross_income = 5200 USD
taxes = 24% of gross_income
net_income = gross_income - taxes

// Savings & investments
btc_plan = 0.01 BTC in USD
dividends = 250 EUR in USD
leftover = net_income - fixed_costs - btc_plan + dividends`,
      },
      {
        key: "trip",
        title: "Trip & Currency",
        content: `// Trip & Currency
Flights: 820 EUR in USD
Hotel: 4 * 195 USD
Rail: 76 GBP in USD
Spending: 0.015 BTC in USD
trip_total = line2 + line3 + line4 + line5

budget = 3000 USD
remaining = budget - trip_total`,
      },
      {
        key: "invoice",
        title: "Freelance Invoice",
        content: `// Freelance Invoice
design_hours = 12
setup_hours = 4
hours = design_hours + setup_hours
rate = 85 USD
subtotal = hours * rate
tax = 24% of subtotal
invoice_total = subtotal + tax`,
      },
      {
        key: "quick",
        title: "Quick Math",
        content: `// Weekend plans
Dinner for 4: 186 / 4
Movie tickets: 4 * 14.50
Taxi home: 24 + 8

// Split the cost
Coffee run: 3 * 4.80
Snacks: 12 + 9
sum = line2 + line3 + line4 + line7 + line8`,
      },
    ],
    expected: {
      budget: {
        2: "1,635",
        3: "480",
        4: "2,115",
        7: "5,200 USD",
        8: "1,248 USD",
        9: "3,952 USD",
        12: "760 USD",
        13: "270 USD",
        14: "1,347 USD",
      },
      budgetAfter: {
        2: "1,635",
        3: "480",
        4: "2,115",
        7: "6,200 USD",
        8: "1,488 USD",
        9: "4,712 USD",
        12: "760 USD",
        13: "270 USD",
        14: "2,107 USD",
      },
      trip: {
        2: "885.6 USD",
        3: "780 USD",
        4: "97.28 USD",
        5: "1,140 USD",
        6: "2,902.88 USD",
        8: "3,000 USD",
        9: "97.12 USD",
      },
      invoice: {
        2: "12",
        3: "4",
        4: "16",
        5: "85 USD",
        6: "1,360 USD",
        7: "326.4 USD",
        8: "1,686.4 USD",
      },
      quick: {
        2: "46.5",
        3: "58",
        4: "32",
        7: "14.4",
        8: "21",
        9: "171.9",
      },
    },
  },
  de: {
    numberFormatLocale: "de-DE",
    folder: "Allgemein",
    sheets: [
      {
        key: "budget",
        title: "Monatsbudget",
        content: `// Monatliche Fixkosten
Miete: 1450 + Nebenkosten: 185
Lebensmittel & Kaffee = 480
fixkosten = line2 + line3

// Einkommen & Steuern
brutto = 5200 USD
steuern = 24% von brutto
netto = brutto - steuern

// Sparen & Investitionen
bitcoin_plan = 0.01 BTC in USD
dividenden = 250 EUR in USD
verbleibend = netto - fixkosten - bitcoin_plan + dividenden`,
      },
      {
        key: "trip",
        title: "Reise & Währung",
        content: `// Reise & Währung
Flug: 820 EUR in USD
Hotel: 4 * 195 USD
Bahn: 76 GBP in USD
Verpflegung: 0.015 BTC in USD
reise = line2 + line3 + line4 + line5

budget = 3000 USD
rest = budget - reise`,
      },
      {
        key: "invoice",
        title: "Freelance-Rechnung",
        content: `// Freelance-Rechnung
design = 12
setup = 4
stunden = design + setup
satz = 85 USD
zwischensumme = stunden * satz
steuer = 24% von zwischensumme
rechnung = zwischensumme + steuer`,
      },
      {
        key: "quick",
        title: "Kopfrechnen",
        content: `// Wochenendplan
Abendessen für 4: 186 / 4
Kinokarten: 4 * 14,50
Taxi nach Hause: 24 + 8

// Aufteilen
Kaffee: 3 * 4,80
Snacks: 12 + 9
sum = line2 + line3 + line4 + line7 + line8`,
      },
    ],
    expected: {
      budget: {
        2: "1.635",
        3: "480",
        4: "2.115",
        7: "5.200 USD",
        8: "1.248 USD",
        9: "3.952 USD",
        12: "760 USD",
        13: "270 USD",
        14: "1.347 USD",
      },
      budgetAfter: {
        2: "1.635",
        3: "480",
        4: "2.115",
        7: "6.200 USD",
        8: "1.488 USD",
        9: "4.712 USD",
        12: "760 USD",
        13: "270 USD",
        14: "2.107 USD",
      },
      trip: {
        2: "885,6 USD",
        3: "780 USD",
        4: "97,28 USD",
        5: "1.140 USD",
        6: "2.902,88 USD",
        8: "3.000 USD",
        9: "97,12 USD",
      },
      invoice: {
        2: "12",
        3: "4",
        4: "16",
        5: "85 USD",
        6: "1.360 USD",
        7: "326,4 USD",
        8: "1.686,4 USD",
      },
      quick: {
        2: "46,5",
        3: "58",
        4: "32",
        7: "14,4",
        8: "21",
        9: "171,9",
      },
    },
  },
  zh: {
    numberFormatLocale: "en-US", // Tapy 1.0 ships number-format locales de-DE / en-US / de-CH only
    folder: "通用",
    sheets: [
      {
        key: "budget",
        title: "月度预算",
        content: `// 每月固定支出
房租: 1450 + 水电: 185
餐饮与咖啡 = 480
fixed_costs = line2 + line3

// 收入与税费
gross_income = 5200 USD
taxes = 24% of gross_income
net_income = gross_income - taxes

// 储蓄与投资
btc_plan = 0.01 BTC in USD
dividends = 250 EUR in USD
leftover = net_income - fixed_costs - btc_plan + dividends`,
      },
      {
        key: "trip",
        title: "旅行与汇率",
        content: `// 旅行与汇率
机票: 820 EUR in USD
酒店: 4 * 195 USD
火车: 76 GBP in USD
消费: 0.015 BTC in USD
trip_total = line2 + line3 + line4 + line5

budget = 3000 USD
remaining = budget - trip_total`,
      },
      {
        key: "invoice",
        title: "自由职业账单",
        content: `// 自由职业账单
design_hours = 12
setup_hours = 4
hours = design_hours + setup_hours
rate = 85 USD
subtotal = hours * rate
tax = 24% of subtotal
invoice_total = subtotal + tax`,
      },
      {
        key: "quick",
        title: "日常速算",
        content: `// 周末计划
四人晚餐: 186 / 4
电影票: 4 * 14.50
打车回家: 24 + 8

// 平摊费用
咖啡: 3 * 4.80
零食: 12 + 9
合计 = line2 + line3 + line4 + line7 + line8`,
      },
    ],
    expected: {
      budget: {
        2: "1,635",
        3: "480",
        4: "2,115",
        7: "5,200 USD",
        8: "1,248 USD",
        9: "3,952 USD",
        12: "760 USD",
        13: "270 USD",
        14: "1,347 USD",
      },
      budgetAfter: {
        2: "1,635",
        3: "480",
        4: "2,115",
        7: "6,200 USD",
        8: "1,488 USD",
        9: "4,712 USD",
        12: "760 USD",
        13: "270 USD",
        14: "2,107 USD",
      },
      trip: {
        2: "885.6 USD",
        3: "780 USD",
        4: "97.28 USD",
        5: "1,140 USD",
        6: "2,902.88 USD",
        8: "3,000 USD",
        9: "97.12 USD",
      },
      invoice: {
        2: "12",
        3: "4",
        4: "16",
        5: "85 USD",
        6: "1,360 USD",
        7: "326.4 USD",
        8: "1,686.4 USD",
      },
      quick: {
        2: "46.5",
        3: "58",
        4: "32",
        7: "14.4",
        8: "21",
        9: "171.9",
      },
    },
  },
};

const SHEET_ORDER = ["budget", "trip", "invoice", "quick"];

const CARD_SPECS = [
  {
    file: "card-1",
    sheet: "quick",
    crop: CARD_CROP,
    alt: {
      en: "Tapy Quick Math sheet showing plain-language lines like “Dinner for 4: 186 / 4” with aligned results.",
      de: "Tapy Kopfrechnen-Sheet mit Klartext-Zeilen wie „Abendessen für 4: 186 / 4“ und rechtsbündigen Ergebnissen.",
      zh: "Tapy 日常速算计算表：像“四人晚餐: 186 / 4”这样的自然文字与右侧对齐的结果。",
    },
  },
  {
    file: "card-2",
    sheet: "budget",
    crop: CARD_CROP,
    alt: {
      en: "Tapy Monthly Budget sheet showing named variables and line references in a live budget.",
      de: "Tapy Monatsbudget mit benannten Variablen und Zeilenreferenzen in einem echten Budget.",
      zh: "Tapy 月度预算计算表：显示命名变量与行引用，结果实时联动。",
    },
  },
  {
    file: "card-3",
    sheet: "trip",
    crop: CARD_CROP,
    alt: {
      en: "Tapy Trip & Currency sheet converting EUR, GBP, USD and BTC in real conversion lines.",
      de: "Tapy Reise & Währung: echte Umrechnungszeilen für EUR, GBP, USD und BTC.",
      zh: "Tapy 旅行与汇率计算表：EUR、GBP、USD 与 BTC 的真实换算行。",
    },
  },
  {
    file: "card-4",
    sheet: "invoice",
    crop: CARD_CROP,
    alt: {
      en: "Tapy Freelance Invoice sheet calculating subtotal, 24% tax and the invoice total.",
      de: "Tapy Freelance-Rechnung: Zwischensumme, 24 % Steuer und Rechnungsbetrag.",
      zh: "Tapy 自由职业账单：计算小计、24% 税费与账单总额。",
    },
  },
];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function log(message) {
  console.log(`[capture-marketing] ${message}`);
}

async function isReachable(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForReachable(url, timeoutMs = 120_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isReachable(url)) return;
    await sleep(500);
  }
  throw new Error(
    `Timed out waiting for ${url}. Is the Tapy app able to boot?`
  );
}

function workspaceFor(lang, activeKey) {
  const demo = DEMO[lang];
  const base = Date.UTC(2026, 11, 19, 9, 0, 0); // deterministic, not "today"
  const sheets = SHEET_ORDER.map((key, index) => {
    const sheet = demo.sheets.find((candidate) => candidate.key === key);
    return {
      id: `00000000-0000-4000-8000-00000000000${index + 1}`,
      title: sheet.title,
      content: sheet.content,
      updatedAt: base - index * 60_000,
      folderId: "folder-general",
      deletedAt: null,
    };
  });
  const active = sheets[SHEET_ORDER.indexOf(activeKey)];
  if (!active) throw new Error(`Unknown sheet ${activeKey}`);

  // One baseline history entry makes the history control enabled from the
  // opening frame. Without it the first frame (no history) and the loop end
  // (history created by the edit) differ by a 28×28 icon and the loop seams.
  const budget = sheets[SHEET_ORDER.indexOf("budget")];
  budget.history = [
    {
      id: "hist-marketing-baseline",
      timestamp: base - 86_400_000,
      title: budget.title,
      content: budget.content,
      characterCount: budget.content.length,
      wordCount: budget.content.trim().split(/\s+/).filter(Boolean).length,
      editedBy: "Tapy",
    },
  ];

  return {
    settings: {
      language: lang,
      theme: "dark",
      numberFormatLocale: demo.numberFormatLocale,
      showFloatingTotal: false,
      fontSize: 16,
    },
    workspace: {
      sheets,
      folders: [
        {
          id: "folder-general",
          name: demo.folder,
          isCollapsed: false,
          createdAt: 0,
        },
      ],
      activeSheetId: active.id,
      viewMode: "list",
      openTabSheetIds: [active.id],
      tags: [],
    },
  };
}

async function seedPage(page, lang, activeKey) {
  const { settings, workspace } = workspaceFor(lang, activeKey);
  await page.goto(`${BASE_URL}/`, {
    waitUntil: "domcontentloaded",
    timeout: 90_000,
  });
  await page.evaluate(
    ({ settings, workspace }) => {
      localStorage.setItem("tapy.settings.v2", JSON.stringify(settings));
      localStorage.setItem("tapy.workspace.v3", JSON.stringify(workspace));
    },
    { settings, workspace }
  );
  await page.reload({ waitUntil: "domcontentloaded", timeout: 90_000 });
  await waitForEditorReady(page);
}

async function waitForEditorReady(page) {
  await page
    .locator("textarea")
    .first()
    .waitFor({ state: "visible", timeout: 45_000 });
  await page.waitForFunction(
    () => {
      const textarea = document.querySelector("textarea");
      if (!textarea || textarea.value.trim().length === 0) return false;
      const labels = Array.from(
        document.querySelectorAll("button[aria-label]")
      );
      return labels.some((button) => {
        const label = button.getAttribute("aria-label") || "";
        return /^(Results column|Ergebnisspalte|结果列)\s+\d+:/.test(label);
      });
    },
    null,
    { timeout: 30_000 }
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
}

async function hideNextDevIndicator(page) {
  // The Next.js dev-tools "N" badge is injected in a closed shadow root; a
  // style on the host is the reliable way to keep it out of captures.
  await page.addStyleTag({
    content: "nextjs-portal { display: none !important; }",
  });
  await page.evaluate(() => {
    document.querySelectorAll("nextjs-portal").forEach((node) => node.remove());
  });
}

async function readResults(page) {
  return page.evaluate(() => {
    const out = {};
    for (const button of document.querySelectorAll("button[aria-label]")) {
      const label = button.getAttribute("aria-label") || "";
      const match =
        /^(?:Results column|Ergebnisspalte|结果列)\s+(\d+):\s*(.+)$/.exec(
          label
        );
      if (match) out[match[1]] = match[2];
    }
    return out;
  });
}

function assertEqual(actual, expected, label) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(`${label}\n  expected: ${e}\n  actual:   ${a}`);
  }
}

async function assertResults(page, expected, label) {
  const deadline = Date.now() + 2500;
  let actual = await readResults(page);
  while (
    JSON.stringify(actual) !== JSON.stringify(expected) &&
    Date.now() < deadline
  ) {
    await sleep(40);
    actual = await readResults(page);
  }
  assertEqual(actual, expected, `Result mismatch: ${label}`);
  log(`✓ ${label}: ${Object.keys(actual).length} results verified`);
}

async function setTextSelection(
  page,
  needle,
  offset = 0,
  length = needle.length
) {
  await page
    .locator("textarea")
    .first()
    .evaluate(
      (el, { text, offset, length }) => {
        el.focus();
        const index = el.value.indexOf(text);
        if (index < 0)
          throw new Error(`Could not find "${text}" in the editor`);
        el.setSelectionRange(index + offset, index + offset + length);
        el.dispatchEvent(new Event("select", { bubbles: true }));
      },
      { text: needle, offset, length }
    );
}

async function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: "pipe" });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else
        reject(new Error(`${command} exited ${code}\n${stderr.slice(-2000)}`));
    });
  });
}

async function ffprobeDuration(file) {
  const { stdout } = await run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=nw=1:nk=1",
    file,
  ]);
  return Number.parseFloat(stdout.trim());
}

async function ffprobeVideoInfo(file) {
  const { stdout } = await run("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height,codec_name,avg_frame_rate",
    "-show_entries",
    "format=duration,size",
    "-of",
    "json",
    file,
  ]);
  const info = JSON.parse(stdout);
  const stream = info.streams?.[0] ?? {};
  return {
    width: stream.width,
    height: stream.height,
    codec: stream.codec_name,
    frameRate: stream.avg_frame_rate,
    durationSeconds: Number.parseFloat(info.format?.duration),
    audioStreams: 0,
  };
}

async function encodeHeroFromFrames(frameDir, frames, outBase) {
  // Numbered 25 fps image sequence: exact timing, and every frame is the native
  // 2880×1800 @2x screenshot (Playwright's recordVideo only captured 1x CSS
  // pixels inside a 2880 canvas, so it is not used here).
  const seqDir = path.join(frameDir, "sequence");
  await mkdir(seqDir, { recursive: true });
  let n = 1;
  for (const frame of frames) {
    for (let i = 0; i < frame.frames; i += 1) {
      const target = path.join(
        seqDir,
        `frame-${String(n).padStart(4, "0")}.png`
      );
      try {
        await link(frame.file, target);
      } catch {
        await copyFile(frame.file, target);
      }
      n += 1;
    }
  }
  const pattern = path.join(seqDir, "frame-%04d.png");
  const mp4 = `${outBase}.mp4`;
  const webm = `${outBase}.webm`;
  await run("ffmpeg", [
    "-y",
    "-framerate",
    "25",
    "-i",
    pattern,
    "-an",
    "-vf",
    "format=yuv420p",
    "-c:v",
    "libx264",
    "-crf",
    "24",
    "-preset",
    "slow",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    mp4,
  ]);
  await run("ffmpeg", [
    "-y",
    "-framerate",
    "25",
    "-i",
    pattern,
    "-an",
    "-vf",
    "format=yuv420p",
    "-c:v",
    "libvpx-vp9",
    "-crf",
    "32",
    "-b:v",
    "0",
    "-row-mt",
    "1",
    "-deadline",
    "good",
    "-cpu-used",
    "1",
    webm,
  ]);
  const duration = await ffprobeDuration(mp4);
  if (duration < 6 || duration > 8)
    throw new Error(`Hero loop duration ${duration}s is outside 6–8s`);
  const [mp4Bytes, webmBytes] = await Promise.all([
    stat(mp4).then((s) => s.size),
    stat(webm).then((s) => s.size),
  ]);
  if (mp4Bytes > 1_500_000 || webmBytes > 1_500_000) {
    throw new Error(
      `Hero video exceeds 1.5 MB target: mp4=${mp4Bytes} webm=${webmBytes}`
    );
  }
  log(
    `✓ hero loop: ${duration.toFixed(2)}s · ${n - 1} frames · mp4 ${Math.round(mp4Bytes / 1024)} KB · webm ${Math.round(webmBytes / 1024)} KB`
  );
  return { mp4, webm, duration };
}

async function webpFromPngBuffer(buffer, outFile) {
  await sharp(buffer)
    .webp({ quality: 85, effort: 6, smartSubsample: true })
    .toFile(outFile);
}

async function writeJsonManifest(rows) {
  const manifestPath = path.join(OUT_DIR, "manifest.json");
  await writeFile(
    manifestPath,
    JSON.stringify(
      { generatedAt: new Date().toISOString(), files: rows },
      null,
      2
    ) + "\n"
  );
  return manifestPath;
}

// ---------------------------------------------------------------------------
// Capture pieces
// ---------------------------------------------------------------------------

async function captureHeroPoster(browser, lang) {
  log(`[${lang}] hero poster`);
  const context = await browser.newContext({
    viewport: HERO_VIEWPORT,
    deviceScaleFactor: DSF,
    colorScheme: "dark",
  });
  const page = await context.newPage();
  try {
    await seedPage(page, lang, "budget");
    await hideNextDevIndicator(page);
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
    });
    await page.mouse.move(1400, 880); // neutral corner, no hover state
    await page.waitForTimeout(400);
    await assertResults(
      page,
      DEMO[lang].expected.budget,
      `${lang} budget (hero)`
    );
    const png = await page.screenshot({
      animations: "disabled",
      caret: "hide",
    });
    await webpFromPngBuffer(png, path.join(OUT_DIR, `hero-${lang}.webp`));
    log(`✓ hero-${lang}.webp`);
  } finally {
    await context.close();
  }
}

async function captureHeroLoop(browser, lang, tmpRoot) {
  log(`[${lang}] hero loop`);
  const frameDir = path.join(tmpRoot, `hero-${lang}`);
  await mkdir(frameDir, { recursive: true });
  const context = await browser.newContext({
    viewport: HERO_VIEWPORT,
    deviceScaleFactor: DSF,
    colorScheme: "dark",
  });
  const page = await context.newPage();
  try {
    await seedPage(page, lang, "budget");
    await hideNextDevIndicator(page);

    const snap = async (name, durationMs) => {
      await page.waitForTimeout(80);
      const file = path.join(frameDir, `${name}.png`);
      await writeFile(
        file,
        await page.screenshot({ animations: "disabled", caret: "hide" })
      );
      return { file, frames: Math.max(1, Math.round(durationMs / 40)) };
    };

    // One real edit: select the first digit of gross income, type 6 (5200→6200),
    // hold the final state >2s, then revert to the opening state.
    await setTextSelection(page, "5200", 0, 1); // selected "5"
    // A programmatic selection does not update Tapy's active-row state; one
    // harmless arrow key does, so the opening frame matches the loop's end.
    await page.keyboard.press("ArrowLeft");
    await setTextSelection(page, "5200", 0, 1);
    const f0 = await snap("00-selected-5200", 1300);

    await page.keyboard.press("6");
    await assertResults(
      page,
      DEMO[lang].expected.budgetAfter,
      `${lang} budget after 5200→6200`
    );
    const f1 = await snap("01-raised-6200", 2300);

    await setTextSelection(page, "6200", 0, 1); // selected "6"
    const f2 = await snap("02-selected-6200", 250);

    await page.keyboard.press("5");
    await assertResults(
      page,
      DEMO[lang].expected.budget,
      `${lang} budget after revert`
    );
    const f3 = await snap("03-reverted-5200", 250);

    await setTextSelection(page, "5200", 0, 1); // back to exactly f0
    const f4 = await snap("04-loop-selected-5200", 2300);

    if (!(await readFile(f0.file)).equals(await readFile(f4.file))) {
      throw new Error(
        `${lang} loop seam mismatch: first and last source frames differ`
      );
    }
    log(`✓ ${lang} loop seam: first and last source frame identical`);

    await encodeHeroFromFrames(
      frameDir,
      [f0, f1, f2, f3, f4],
      path.join(OUT_DIR, `hero-${lang}`)
    );
  } finally {
    await context.close();
  }
}

async function captureCard(browser, lang, spec) {
  log(`[${lang}] ${spec.file} ← ${spec.sheet}`);
  const context = await browser.newContext({
    viewport: HERO_VIEWPORT,
    deviceScaleFactor: DSF,
    colorScheme: "dark",
  });
  const page = await context.newPage();
  try {
    await seedPage(page, lang, spec.sheet);
    await hideNextDevIndicator(page);
    await assertResults(
      page,
      DEMO[lang].expected[spec.sheet],
      `${lang} ${spec.sheet} (${spec.file})`
    );

    // Collapse the sidebar at the layout where its control exists, then resize
    // to the compact desktop width (768 is still desktop in Tapy's 767px
    // breakpoint) — the content column becomes ~451px and 16px type is large.
    await page
      .locator(`button[aria-label="${SIDEBAR_LABEL[lang]}"]`)
      .first()
      .click();
    await page.waitForTimeout(200);
    await page.setViewportSize(CARD_VIEWPORT);
    await page.waitForTimeout(400);

    const box = await page.locator("textarea").first().boundingBox();
    if (!box || box.x > 100)
      throw new Error(`Sidebar collapse failed for ${lang}/${spec.file}`);
    const clipped = await page.evaluate((height) => {
      const textarea = document.querySelector("textarea");
      if (!textarea) return ["missing textarea"];
      const limit = textarea.getBoundingClientRect().width + 1;
      return Array.from(
        document.querySelectorAll(
          '[data-matrix-layer="backdrop"] [data-matrix-row]'
        )
      )
        .filter((row) => {
          const rect = row.getBoundingClientRect();
          return (
            rect.top < height &&
            rect.bottom > 0 &&
            row.textContent.trim().length > 0 &&
            rect.width > limit
          );
        })
        .map(
          (row) =>
            `line ${row.getAttribute("data-matrix-row")} is ${Math.round(row.getBoundingClientRect().width)}px > ${Math.round(limit)}px`
        );
    }, spec.crop.height);
    if (clipped.length)
      throw new Error(
        `Card text is clipped for ${lang}/${spec.file}: ${clipped.join("; ")}`
      );
    const png = await page.screenshot({
      animations: "disabled",
      caret: "hide",
    });
    const meta = await sharp(png).metadata();
    if (
      meta.width !== CARD_VIEWPORT.width * DSF ||
      meta.height !== CARD_VIEWPORT.height * DSF
    ) {
      throw new Error(
        `Unexpected card screenshot size: ${meta.width}×${meta.height}`
      );
    }
    const crop = spec.crop;
    await sharp(png)
      .extract({
        left: crop.x * DSF,
        top: crop.y * DSF,
        width: crop.width * DSF,
        height: crop.height * DSF,
      })
      .webp({ quality: 85, effort: 6, smartSubsample: true })
      .toFile(path.join(OUT_DIR, `${spec.file}-${lang}.webp`));
    log(
      `✓ ${spec.file}-${lang}.webp (${crop.width * DSF}×${crop.height * DSF})`
    );
  } finally {
    await context.close();
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  log(`output → ${OUT_DIR}`);
  log(`app    → ${BASE_URL}`);
  if (LANGS.some((l) => !DEMO[l]))
    throw new Error(
      `Unknown language in TAPY_CAPTURE_LANGS: ${LANGS.join(",")}`
    );
  await mkdir(OUT_DIR, { recursive: true });

  let server = null;
  if (!(await isReachable(BASE_URL))) {
    log("starting next dev…");
    const port = new URL(BASE_URL).port || DEFAULT_PORT;
    server = spawn("npm", ["run", "dev", "--", "-p", port, "-H", "127.0.0.1"], {
      cwd: ROOT,
      stdio: "ignore",
      detached: process.platform !== "win32",
      env: process.env,
    });
    await waitForReachable(BASE_URL);
    log("dev server is ready");
  }

  const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "tapy-marketing-"));
  const browser = await chromium.launch({ headless: true });
  let succeeded = false;
  try {
    for (const lang of LANGS) {
      log(`\n━━ ${lang.toUpperCase()} ━━`);
      await captureHeroPoster(browser, lang);
      await captureHeroLoop(browser, lang, tmpRoot);
      for (const spec of CARD_SPECS) await captureCard(browser, lang, spec);
    }
    succeeded = true;
  } finally {
    await browser.close().catch(() => {});
    if (succeeded)
      await rm(tmpRoot, { recursive: true, force: true }).catch(() => {});
    else log(`failure diagnostics kept at ${tmpRoot}`);
    if (server) {
      try {
        if (process.platform === "win32") server.kill();
        else process.kill(-server.pid, "SIGTERM");
      } catch {}
    }
  }

  // Report every generated file with pixel dimensions and bytes.
  const rows = [];
  for (const lang of LANGS) {
    for (const name of [
      `hero-${lang}.webp`,
      `hero-${lang}.mp4`,
      `hero-${lang}.webm`,
    ]) {
      const file = path.join(OUT_DIR, name);
      const s = await stat(file);
      if (name.endsWith(".webp")) {
        const m = await sharp(file).metadata();
        rows.push({
          file: name,
          bytes: s.size,
          width: m.width,
          height: m.height,
          kind: "image",
        });
      } else {
        const info = await ffprobeVideoInfo(file);
        rows.push({ file: name, bytes: s.size, kind: "video", ...info });
      }
    }
    for (const spec of CARD_SPECS) {
      const name = `${spec.file}-${lang}.webp`;
      const file = path.join(OUT_DIR, name);
      const s = await stat(file);
      const m = await sharp(file).metadata();
      rows.push({
        file: name,
        bytes: s.size,
        width: m.width,
        height: m.height,
      });
    }
  }
  await writeJsonManifest(rows);
  console.log("\nGenerated files:");
  for (const row of rows) {
    console.log(
      `  ${row.file.padEnd(22)} ${String(row.width).padStart(5)}×${String(row.height).padEnd(5)}  ${(row.bytes / 1024).toFixed(1)} KB${row.durationSeconds ? `  ${row.durationSeconds.toFixed(2)}s ${row.codec} ${row.frameRate}` : ""}`
    );
  }
  log("done");
}

main().catch((error) => {
  console.error(`\n[capture-marketing] FAILED: ${error.stack || error}`);
  process.exitCode = 1;
});
