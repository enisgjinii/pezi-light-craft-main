/**
 * Captures the /admin copy dashboard and renders a client-facing PDF guide.
 *
 *   node scripts/capture-admin-report.mjs
 *
 * Requires the dev server: pnpm run dev  (default http://localhost:8080)
 */
import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:8080";
const ADMIN_URL = `${BASE_URL}/admin`;
const PRODUCTION_ADMIN = "https://pezi-light-craft-main.vercel.app/admin";
const OUT_DIR = path.resolve("comparison-output");
const VIEWPORT = { width: 820, height: 900 };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findChrome() {
  const cache = path.join(process.env.HOME, "Library/Caches/ms-playwright");
  const candidates = readdirSync(cache)
    .filter((entry) => /^chromium-\d+$/.test(entry))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
    .flatMap((entry) => [
      path.join(
        cache,
        entry,
        "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
      ),
      path.join(cache, entry, "chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
    ]);
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("No Chromium build found. Run: npx playwright install chromium");
  return found;
}

const toDataUri = async (file) =>
  `data:image/png;base64,${(await readFile(file)).toString("base64")}`;

async function setInputValue(page, selector, value) {
  await page.evaluate(
    ({ sel, val }) => {
      const el = document.querySelector(sel);
      if (!el) return;
      const setter = Object.getOwnPropertyDescriptor(
        el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype,
        "value",
      )?.set;
      setter?.call(el, val);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    },
    { sel: selector, val: value },
  );
}

async function clearCopyDraft(page) {
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("pezi-copy-draft:") || key.startsWith("pezi-copy-overrides:")) {
        localStorage.removeItem(key);
      }
    }
  });
}

async function captureAdmin(browser) {
  await mkdir(OUT_DIR, { recursive: true });
  const shots = {};
  const shot = (name) => {
    const file = path.join(OUT_DIR, `admin-${name}.png`);
    shots[name] = file;
    return file;
  };

  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 2 });

  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await clearCopyDraft(page);

  await page.goto(ADMIN_URL, { waitUntil: "networkidle", timeout: 60_000 });
  await page.waitForSelector('[aria-label="Search copy"]', { timeout: 30_000 });
  await sleep(1500);

  await page.screenshot({ path: shot("overview") });

  await setInputValue(page, "#copy-title", "Votre lieu, en lumière — édité");
  await sleep(800);

  const publishBar = page.locator("section").filter({ hasText: "Publish live" }).first();
  await publishBar.scrollIntoViewIfNeeded();
  await sleep(200);
  await publishBar.screenshot({ path: shot("publish-bar") });

  await page.fill('[aria-label="Search copy"]', "title");
  await sleep(400);
  await page.screenshot({ path: shot("search") });

  await page.locator("#copy-title").scrollIntoViewIfNeeded();
  await sleep(200);
  await page.screenshot({ path: shot("edited") });

  await page.getByRole("tab", { name: "Pending" }).click();
  await sleep(400);
  await page.screenshot({ path: shot("pending-tab") });

  await page.close();
  return shots;
}

async function main() {
  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: ["--use-angle=default", "--enable-unsafe-swiftshader", "--hide-scrollbars"],
  });

  console.log(`Capturing admin dashboard at ${ADMIN_URL}…`);
  const shots = await captureAdmin(browser);

  const images = {};
  for (const [key, file] of Object.entries(shots)) {
    images[`admin_${key.replace(/-/g, "_")}`] = await toDataUri(file);
  }

  let html = await readFile(path.resolve("scripts/admin-report.html"), "utf8");
  html = html
    .replace(/\{\{admin_url\}\}/g, ADMIN_URL)
    .replace(/\{\{admin_url_production\}\}/g, PRODUCTION_ADMIN)
    .replace(/\{\{([\w-]+)\}\}/g, (_, key) => images[key] ?? "");

  const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  await page.setContent(html, { waitUntil: "networkidle" });

  const pdf = path.join(OUT_DIR, "pezi-admin-dashboard.pdf");
  await page.pdf({
    path: pdf,
    format: "A4",
    printBackground: true,
    margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" },
  });
  await browser.close();

  await writeFile(path.join(OUT_DIR, "admin-report.html"), html);
  console.log(`\nPDF written to ${pdf}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
