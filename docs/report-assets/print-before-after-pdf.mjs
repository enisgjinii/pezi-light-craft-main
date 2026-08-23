import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const html = path.join(here, "before-after-report.html");
const out = path.join(here, "..", "PEZI-Configurator-Before-After-Report.pdf");
const executablePath = process.env.CHROME_PATH;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage({
  viewport: { width: 794, height: 1123 },
  deviceScaleFactor: 2,
});

await page.goto(pathToFileURL(html).href, { waitUntil: "networkidle", timeout: 120000 });
await page.evaluate(async () => {
  const images = Array.from(document.images);
  await Promise.all(
    images.map((img) =>
      img.complete && img.naturalWidth
        ? Promise.resolve()
        : new Promise((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }),
    ),
  );
  await document.fonts.ready;
});
await page.waitForTimeout(500);

await page.pdf({
  path: out,
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: false,
  margin: { top: "0", right: "0", bottom: "0", left: "0" },
});

await browser.close();
console.log("Wrote", out);
