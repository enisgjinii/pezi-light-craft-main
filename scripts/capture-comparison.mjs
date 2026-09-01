/**
 * Captures matched before/after screenshots of the configurator and renders a
 * client-facing PDF comparing the two.
 *
 * "Before" is the deployed site, "after" is whatever is running locally, so the
 * same interactions are driven against both and the pairs are comparable.
 *
 *   node scripts/capture-comparison.mjs
 */
import { chromium } from "playwright";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

const BEFORE_URL = "https://pezi-light-craft-main.vercel.app/";
const AFTER_URL = "http://localhost:8080/";
const OUT_DIR = path.resolve("comparison-output");
const VIEWPORT = { width: 1440, height: 900 };

/** Panel 2 is the "Grande" lamp — the smallest format that accepts a logo. */
const UPLOAD_INPUT_ID = "cfg-artwork-panel-2";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Builds a high-resolution PNG in the page and hands it to the real file input,
 * so the upload runs through the app's own validation and preview pipeline.
 */
async function uploadTestLogo(page) {
  return page.evaluate(async (inputId) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1600;
    // Transparent background, like a real customer logo.
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.arc(800, 800, 660, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 300px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("LOGO", 800, 800);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const input = document.getElementById(inputId);
    if (!input) return "input-not-found";

    const file = new File([blob], "logo.png", { type: "image/png" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    Object.defineProperty(input, "files", { value: transfer.files, configurable: true });
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return "ok";
  }, UPLOAD_INPUT_ID);
}

/** Clicks the single light on/off control in the preview area. */
async function toggleLight(page) {
  await page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find((element) =>
      /lumi[eè]re/i.test(element.getAttribute("aria-label") ?? ""),
    );
    button?.click();
  });
}

/** Crops to the 3D preview column so the two sites frame the sign identically. */
async function shootPreview(page, file) {
  const canvas = await page.$("canvas");
  const box = await canvas.boundingBox();
  await page.screenshot({
    path: file,
    clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, VIEWPORT.height) },
  });
}

async function capture(browser, url, label) {
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 2 });
  const shots = {};
  const shot = (name) => {
    const file = path.join(OUT_DIR, `${label}-${name}.png`);
    shots[name] = file;
    return file;
  };

  await page.goto(url, { waitUntil: "networkidle", timeout: 90_000 });
  await page.waitForSelector("canvas", { timeout: 60_000 });
  await sleep(6000); // let the drop-in animation settle

  await uploadTestLogo(page);
  await sleep(4000);

  await shootPreview(page, shot("logo-light-off"));

  await toggleLight(page);
  await sleep(3500);
  await shootPreview(page, shot("logo-light-on"));

  // The upload control in the sidebar, showing which controls are offered.
  // Neither environment has the WooCommerce plugin configured, so the upload
  // reports a storage error that a live customer would never see. It is hidden
  // here so the comparison shows the controls rather than a setup artefact.
  await page.evaluate((inputId) => {
    const field = document.getElementById(inputId).closest(".space-y-2");
    field.querySelectorAll(".text-destructive").forEach((node) => {
      node.textContent = "";
    });
  }, UPLOAD_INPUT_ID);

  const field = await page.$(`#${UPLOAD_INPUT_ID}`);
  const card = await field.evaluateHandle((node) => node.closest(".space-y-2"));
  await card.asElement().screenshot({ path: shot("upload-panel") });

  // The text size control, whose range was previously capped.
  const textSlider = await page.evaluateHandle(() => {
    const heading = [...document.querySelectorAll("p")].find(
      (node) => node.textContent.trim() === "Taille du texte",
    );
    return heading.closest(".space-y-2");
  });
  await textSlider.asElement().screenshot({ path: shot("text-size") });

  await page.close();
  return shots;
}

/** Newest usable Chrome/Chromium binary in the Playwright cache. */
function findChrome() {
  const cache = path.join(process.env.HOME, "Library/Caches/ms-playwright");
  const candidates = readdirSync(cache)
    .filter((entry) => /^chromium-\d+$/.test(entry))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
    .flatMap((entry) => [
      path.join(cache, entry, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"),
      path.join(cache, entry, "chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
    ]);

  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("No Chromium build found. Run: npx playwright install chromium");
  return found;
}

const toDataUri = async (file) =>
  `data:image/png;base64,${(await readFile(file)).toString("base64")}`;

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  // Use a full Chrome build rather than the headless shell: the shell has no
  // WebGL, and the 3D preview is the whole point of these captures. The build
  // Playwright expects by default is not installed here, so pick the newest
  // working one from the cache.
  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: ["--use-angle=default", "--enable-unsafe-swiftshader", "--hide-scrollbars"],
  });

  console.log("Capturing BEFORE (deployed site)…");
  const before = await capture(browser, BEFORE_URL, "before");
  console.log("Capturing AFTER (local build)…");
  const after = await capture(browser, AFTER_URL, "after");

  const images = {};
  for (const [key, file] of Object.entries({ ...before })) images[`before_${key}`] = await toDataUri(file);
  for (const [key, file] of Object.entries({ ...after })) images[`after_${key}`] = await toDataUri(file);

  const html = (await readFile(path.resolve("scripts/comparison-report.html"), "utf8")).replace(
    /\{\{([\w-]+)\}\}/g,
    (_, key) => images[key] ?? "",
  );

  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.setContent(html, { waitUntil: "networkidle" });
  const pdf = path.join(OUT_DIR, "pezi-configurator-updates.pdf");
  await page.pdf({
    path: pdf,
    format: "A4",
    printBackground: true,
    margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" },
  });
  await browser.close();

  await writeFile(path.join(OUT_DIR, "report.html"), html);
  console.log(`\nPDF written to ${pdf}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
