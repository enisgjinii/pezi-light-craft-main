import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = __dirname;
const BRAVE =
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";

async function ensureLightOff(page) {
  for (let i = 0; i < 5; i += 1) {
    const btn = page.locator("button[aria-pressed]").first();
    if ((await btn.count()) === 0) break;
    const pressed = await btn.getAttribute("aria-pressed");
    if (pressed === "true") {
      await btn.click({ force: true });
      await page.waitForTimeout(1000);
    } else {
      break;
    }
  }
}

async function waitForCanvasReady(page) {
  await page.waitForSelector("canvas", { timeout: 90000 });
  // Wait until canvas has non-empty pixels (WebGL painted)
  await page.waitForFunction(
    () => {
      const c = document.querySelector("canvas");
      if (!c) return false;
      try {
        const gl =
          c.getContext("webgl2", { preserveDrawingBuffer: true }) ||
          c.getContext("webgl", { preserveDrawingBuffer: true });
        if (!gl) return c.width > 100 && c.height > 100;
        const w = Math.min(8, c.width);
        const h = Math.min(8, c.height);
        const pixels = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        // any non-blackish pixel
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 30) return true;
        }
        return false;
      } catch {
        return c.width > 100;
      }
    },
    { timeout: 90000 }
  );
  await page.waitForTimeout(2500);
}

async function scrollAside(page, mode) {
  await page.evaluate((v) => {
    const candidates = [
      ...document.querySelectorAll("aside"),
      ...document.querySelectorAll('[class*="overflow-y-auto"]'),
    ];
    const el =
      candidates.find((n) => n.scrollHeight > n.clientHeight + 40) ||
      candidates[0];
    if (!el) return;
    if (v === "top") el.scrollTop = 0;
    else if (v === "bottom") el.scrollTop = el.scrollHeight;
    else el.scrollTop = Number(v) || 0;
  }, mode);
  await page.waitForTimeout(450);
}

async function shoot(url, prefix) {
  const browser = await chromium.launch({
    executablePath: fs.existsSync(BRAVE) ? BRAVE : undefined,
    headless: true,
    args: [
      "--ignore-gpu-blocklist",
      "--enable-webgl",
      "--use-gl=angle",
      "--disable-font-subpixel-positioning",
      "--hide-scrollbars",
    ],
  });
  const context = await browser.newContext({
    viewport: { width: 1680, height: 1050 },
    deviceScaleFactor: 2,
    locale: "fr-FR",
    colorScheme: "light",
  });
  const page = await context.newPage();
  console.log("goto", url);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitForCanvasReady(page);
  await ensureLightOff(page);
  await page.waitForTimeout(1200);

  await scrollAside(page, "top");
  const topPath = path.join(OUT, `${prefix}-top.png`);
  await page.screenshot({ path: topPath, type: "png", animations: "disabled" });
  console.log("saved", topPath, fs.statSync(topPath).size);

  await scrollAside(page, 420);
  const midPath = path.join(OUT, `${prefix}-mid.png`);
  await page.screenshot({ path: midPath, type: "png", animations: "disabled" });
  console.log("saved", midPath, fs.statSync(midPath).size);

  await scrollAside(page, "bottom");
  const cartPath = path.join(OUT, `${prefix}-cart.png`);
  await page.screenshot({
    path: cartPath,
    type: "png",
    animations: "disabled",
  });
  console.log("saved", cartPath, fs.statSync(cartPath).size);

  await browser.close();
}

fs.mkdirSync(OUT, { recursive: true });
await shoot("http://localhost:8080/", "after");
await shoot("https://pezi-light-craft-main.vercel.app/", "before");
console.log("done");
