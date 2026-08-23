import { chromium } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, "before-after");
fs.mkdirSync(outDir, { recursive: true });

const BEFORE = "https://pezi-light-craft-main.vercel.app/";
const AFTER = process.env.AFTER_URL || "http://127.0.0.1:8080/";
const executablePath = process.env.CHROME_PATH;

async function waitReady(page) {
  await page.waitForLoadState("domcontentloaded", { timeout: 60000 });
  await page.waitForTimeout(4000);
  await page
    .locator("text=Préparation de l’aperçu")
    .waitFor({ state: "hidden", timeout: 25000 })
    .catch(() => {});
  await page.waitForTimeout(2000);
}

async function shot(page, name) {
  const file = path.join(outDir, `${name}.jpg`);
  await page.screenshot({ path: file, type: "jpeg", quality: 90, fullPage: false });
  console.log("saved", file);
}

async function captureSet(browser, url, prefix) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.25,
  });
  console.log("goto", url);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  await waitReady(page);
  await shot(page, `${prefix}-hero`);

  await page.evaluate(() => {
    const scrollables = Array.from(document.querySelectorAll("*")).filter((el) => {
      const s = getComputedStyle(el);
      return (s.overflowY === "auto" || s.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 40;
    });
    const target = scrollables.sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
    if (target) target.scrollTop = Math.min(520, target.scrollHeight);
  });
  await page.waitForTimeout(700);
  await shot(page, `${prefix}-mid`);

  await page.evaluate(() => {
    const scrollables = Array.from(document.querySelectorAll("*")).filter((el) => {
      const s = getComputedStyle(el);
      return (s.overflowY === "auto" || s.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 40;
    });
    const target = scrollables.sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
    if (target) target.scrollTop = target.scrollHeight;
  });
  await page.waitForTimeout(700);
  await shot(page, `${prefix}-bottom`);

  const de = page.getByRole("radio", { name: /Allemagne|Germany|Deutschland/i }).first();
  if (await de.count()) {
    await de.click({ force: true }).catch(() => {});
    await page.waitForTimeout(1500);
    await shot(page, `${prefix}-germany`);
  }

  const es = page.getByRole("radio", { name: /Espagne|Spain|Spanien/i }).first();
  if (await es.count()) {
    await es.click({ force: true }).catch(() => {});
    await page.waitForTimeout(1500);
    await shot(page, `${prefix}-spain`);
  }

  const light = page.getByRole("button", { name: /Lumière|Light on|Light off|Allumer|Éteindre|lampe/i }).first();
  if (await light.count()) {
    await light.click({ force: true }).catch(() => {});
    await page.waitForTimeout(1200);
    await shot(page, `${prefix}-light`);
  }

  await page.close();
}

const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  await captureSet(browser, BEFORE, "before");
  await captureSet(browser, AFTER, "after");
} finally {
  await browser.close();
}
console.log("Done", outDir);
