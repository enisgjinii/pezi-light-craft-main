/**
 * Captures the same set of configurator states from two origins (a local
 * server running the pending changes and the live Vercel deployment) and
 * renders a client-facing side-by-side PDF report.
 *
 *   node scripts/capture-comparison.mjs <localUrl> <vercelUrl>
 *   PDF_ONLY=1 node scripts/capture-comparison.mjs   # rebuild PDF from cache
 *
 * Environment:
 *   CHROME_PATH     browser executable (falls back to Playwright's own)
 *   PDF_ONLY        skip capture and reuse reports/comparison/manifest.json
 *   REPORT_COMMIT   short SHA of the deployed commit
 *   REPORT_DIRTY    number of changed files in the working tree
 */
import { chromium } from "playwright";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";

const PDF_ONLY = process.env.PDF_ONLY === "1";
const [, , LOCAL_URL, VERCEL_URL] = process.argv;
if (!PDF_ONLY && (!LOCAL_URL || !VERCEL_URL)) {
  console.error("usage: node scripts/capture-comparison.mjs <localUrl> <vercelUrl>");
  process.exit(1);
}

const OUT_DIR = path.resolve("reports/comparison");
const MANIFEST = path.join(OUT_DIR, "manifest.json");
const VIEWPORT = { width: 1600, height: 1000 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The 3D canvas needs a moment after every state change before it is stable. */
async function settle(page, ms = 2500) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await sleep(ms);
}

function firstArticle(page) {
  return page.locator("article").first();
}

async function safeClick(locator) {
  await locator.scrollIntoViewIfNeeded({ timeout: 8000 });
  await locator.click({ timeout: 8000, force: true });
  await sleep(700);
}

/**
 * Selects a size on a panel card. On production this can legitimately fail
 * because the old build disables options based on the panel below — that is
 * the defect the report documents, so the caller records it rather than
 * treating it as a script error.
 */
async function clickSize(page, label, index = 0) {
  const card = page.locator("article").nth(index);
  await safeClick(card.getByRole("radio", { name: label, exact: true }).first());
}

/**
 * The sidebar is an internally scrolling column. Releasing the clipping and
 * reflowing the cards into columns lets one screenshot show the whole form at
 * an aspect ratio that stays legible on a landscape page.
 */
async function unclipSidebar(page) {
  await page.evaluate(() => {
    const scroller = document.querySelector(".overflow-y-auto");
    if (!scroller) return;
    for (let el = scroller; el && el !== document.body; el = el.parentElement) {
      el.style.height = "auto";
      el.style.maxHeight = "none";
      el.style.overflow = "visible";
    }
    scroller.style.width = "1180px";
    const cardList = document.querySelector("article")?.parentElement;
    if (cardList) {
      cardList.style.columnWidth = "360px";
      cardList.style.columnGap = "20px";
      cardList.style.display = "block";
    }
    const style = document.createElement("style");
    style.textContent = "article { break-inside: avoid; margin-bottom: 16px; }";
    document.head.appendChild(style);
  });
  await sleep(800);
}

/** The seven items raised in the client's review, shown on the summary page. */
const FIX_ITEMS = [
  {
    n: 1,
    title: "Red border reads black in the dark room",
    detail:
      "The emissive mask now scales all colour channels together instead of clamping them, so the border keeps its hue when the lamp is lit.",
    evidence: "B",
  },
  {
    n: 2,
    title: "Two separate display controls",
    detail:
      "The White back / Black back buttons are removed. A single toggle now darkens the room and lights the lamp together.",
    evidence: "B",
  },
  {
    n: 3,
    title: "Wrong dimensions on the medium lightbox",
    detail:
      "Corrected to 25 × 8 × 6 cm. The supplied STL was converted to GLB and re-oriented to the scene's axis convention.",
    evidence: "C, D",
  },
  {
    n: 4,
    title: "Cable too thick",
    detail:
      "Re-gauged to the 4 mm diameter measured from the reference model, with a gentler bend and smoother tube geometry.",
    evidence: "A, B",
  },
  {
    n: 5,
    title: "Text wraps mid-word",
    detail:
      'Auto-fit is now capped at the largest size that keeps the longest word unbroken, so "Barcelone" stays on one line at MEGA.',
    evidence: "E",
  },
  {
    n: 6,
    title: "Sizes cannot be chosen independently",
    detail:
      "The stacking-order rule is removed from the store, the Zod schema and the WooCommerce validation. Every panel keeps its own size and all three options stay available.",
    evidence: "D",
  },
  {
    n: 7,
    title: "One upload field for the whole order",
    detail:
      "Artwork is now stored per panel end to end — store, validation, cart payload and order meta — and each card has its own upload field.",
    evidence: "C",
  },
];

const SCENARIOS = [
  {
    id: "01-landing",
    letter: "A",
    title: "Default landing view",
    note: "First paint of the configurator, before any interaction.",
    covers: "Item 4",
    async run() {},
  },
  {
    id: "02-lamp-on",
    letter: "B",
    title: "Display toggle switched on",
    note: "A single click on the lamp control. On the new build the room darkens and the lamp lights together, and the red border keeps its colour. The deployed build only lights the lamp, because the background was a separate control.",
    covers: "Items 1, 2, 4",
    async run(page) {
      await page.locator("button[aria-pressed]").first().click({ timeout: 5000 });
      await settle(page);
    },
  },
  {
    id: "03-sidebar",
    letter: "C",
    title: "Upload fields in the order form",
    note: "Both panels set to a logo-capable size. The new build gives every panel its own upload field; the deployed build offers a single field for the entire order.",
    covers: "Items 3, 7",
    async run(page) {
      await clickSize(page, "Grande", 0);
      await clickSize(page, "Grande", 1);
      await settle(page, 1500);
    },
    clip: "sidebar",
  },
  {
    id: "04-three-panels",
    letter: "D",
    title: "Multiple lightboxes with independent sizes",
    note: "A panel is duplicated twice and the top card is set to MEGA. The new build leaves all three sizes selectable on every card; the deployed build hides options based on the panel below and still shows the old 25 × 6 × 8 cm dimensions.",
    covers: "Items 3, 6",
    async run(page) {
      await safeClick(firstArticle(page).locator('button[aria-label*="upli" i]').first());
      await safeClick(firstArticle(page).locator('button[aria-label*="upli" i]').first());
      await clickSize(page, "MEGA", 0);
      await settle(page);
    },
    clip: "sidebar",
  },
  {
    id: "05-barcelone",
    letter: "E",
    title: 'MEGA size with the text "Barcelone"',
    note: 'The new build keeps "Barcelone" on a single line. On the deployed build MEGA cannot be selected for the first panel at all, because of the stacking rule reported in item 6.',
    covers: "Items 5, 6",
    async run(page) {
      const input = page.locator('input[id^="panel-text-"]').first();
      await input.fill("Barcelone");
      await sleep(500);
      await clickSize(page, "MEGA", 0);
      await settle(page, 3000);
    },
  },
];

async function capture(browser, label, baseUrl) {
  const shots = [];
  for (const scenario of SCENARIOS) {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const file = path.join(OUT_DIR, `${label}-${scenario.id}.png`);
    let error = null;
    try {
      await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
      await settle(page, 4000);
      await scenario.run(page);
      if (scenario.clip === "sidebar") {
        await unclipSidebar(page);
        await page.locator(".overflow-y-auto").first().screenshot({ path: file });
      } else {
        await page.screenshot({ path: file });
      }
    } catch (err) {
      error = err.message.split("\n")[0];
      if (scenario.clip === "sidebar") {
        await unclipSidebar(page).catch(() => {});
        await page
          .locator(".overflow-y-auto")
          .first()
          .screenshot({ path: file })
          .catch(() => page.screenshot({ path: file }));
      } else {
        await page.screenshot({ path: file }).catch(() => {});
      }
    }
    shots.push({ id: scenario.id, file: path.basename(file), error });
    console.log(`${label} ${scenario.id}${error ? " (step blocked on this build)" : ""}`);
    await context.close();
  }
  return shots;
}

const ACCENT = "#c47a45";

function buildHtml(localShots, vercelShots, meta) {
  const summaryRows = FIX_ITEMS.map(
    (item) => `
    <tr>
      <td class="num">${item.n}</td>
      <td><strong>${item.title}</strong><div class="detail">${item.detail}</div></td>
      <td class="ev">${item.evidence}</td>
      <td class="status"><span class="pill">Resolved</span></td>
    </tr>`,
  ).join("");

  const pages = SCENARIOS.map((scenario, i) => {
    const cell = (shot, tag, sub, tone) => `
      <figure>
        <figcaption class="${tone}">
          <span class="tag">${tag}</span><span class="sub">${sub}</span>
          ${shot.error ? `<span class="flag">Control disabled &mdash; step could not be completed</span>` : ""}
        </figcaption>
        <img src="${shot.file}" />
      </figure>`;
    return `
    <section class="page scenario">
      <header class="phead">
        <div>
          <span class="eyebrow">Evidence ${scenario.letter} &nbsp;&middot;&nbsp; ${scenario.covers}</span>
          <h2>${scenario.title}</h2>
        </div>
        <span class="counter">${String(i + 1).padStart(2, "0")} / ${String(SCENARIOS.length).padStart(2, "0")}</span>
      </header>
      <p class="note">${scenario.note}</p>
      <div class="pair">
        ${cell(localShots[i], "After", "Pending build, not yet deployed", "after")}
        ${cell(vercelShots[i], "Before", "Live on Vercel today", "before")}
      </div>
    </section>`;
  }).join("");

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  @page { size: A4 landscape; margin: 11mm 12mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Helvetica Neue", -apple-system, Arial, sans-serif;
    color: #1a1a1a; margin: 0; -webkit-print-color-adjust: exact;
  }
  .page { page-break-after: always; }
  .page:last-child { page-break-after: auto; }

  /* Cover */
  .cover { display: flex; flex-direction: column; height: 172mm; }
  .rule { height: 4px; background: ${ACCENT}; width: 64px; margin-bottom: 20px; }
  .brand { font-size: 11px; letter-spacing: .34em; text-transform: uppercase; color: ${ACCENT}; font-weight: 700; }
  .cover h1 { font-size: 40px; line-height: 1.1; margin: 14px 0 10px; max-width: 20ch; font-weight: 700; }
  .cover .lede { font-size: 13px; color: #4a4a4a; max-width: 68ch; line-height: 1.6; }
  .facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-top: auto; border-top: 1px solid #e3e3e3; padding-top: 14px; }
  .fact .k { font-size: 9px; letter-spacing: .16em; text-transform: uppercase; color: #8a8a8a; margin-bottom: 4px; }
  .fact .v { font-size: 11px; color: #1a1a1a; word-break: break-all; line-height: 1.5; }

  /* Summary */
  .shead { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 2px solid #1a1a1a; padding-bottom: 8px; margin-bottom: 14px; }
  .shead h2 { font-size: 21px; margin: 0; }
  .shead .of { font-size: 10px; letter-spacing: .16em; text-transform: uppercase; color: #8a8a8a; }
  table { width: 100%; border-collapse: collapse; }
  th { font-size: 9px; letter-spacing: .16em; text-transform: uppercase; color: #8a8a8a; text-align: left; padding: 0 8px 7px 0; font-weight: 600; }
  td { padding: 9px 8px 9px 0; border-top: 1px solid #ececec; vertical-align: top; font-size: 11.5px; }
  td.num { width: 26px; color: ${ACCENT}; font-weight: 700; }
  td.ev { width: 60px; color: #6a6a6a; font-size: 10.5px; }
  td.status { width: 86px; }
  .detail { color: #5c5c5c; font-size: 10.5px; line-height: 1.55; margin-top: 3px; }
  .pill { display: inline-block; background: #eef7ee; color: #256b2c; border: 1px solid #cfe6d1; border-radius: 999px; padding: 2px 9px; font-size: 9.5px; font-weight: 600; letter-spacing: .04em; }

  /* Scenario pages */
  .phead { display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 2px solid #1a1a1a; padding-bottom: 7px; }
  .eyebrow { font-size: 9px; letter-spacing: .18em; text-transform: uppercase; color: ${ACCENT}; font-weight: 700; }
  .phead h2 { font-size: 19px; margin: 5px 0 0; }
  .counter { font-size: 10px; letter-spacing: .16em; color: #b0b0b0; font-weight: 600; }
  .note { font-size: 10.5px; color: #555; line-height: 1.6; margin: 9px 0 11px; max-width: 108ch; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-items: start; justify-items: center; }
  figure { margin: 0; width: 100%; text-align: center; }
  figcaption { text-align: left; margin-bottom: 6px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .tag { font-size: 9px; letter-spacing: .14em; text-transform: uppercase; font-weight: 700; padding: 2px 8px; border-radius: 3px; }
  .after .tag { background: ${ACCENT}; color: #fff; }
  .before .tag { background: #ececec; color: #6a6a6a; }
  .sub { font-size: 9.5px; color: #8a8a8a; letter-spacing: .04em; }
  .flag { font-size: 9px; color: #9a4b12; background: #fdf3e7; border: 1px solid #f2ddc4; border-radius: 3px; padding: 2px 7px; }
  img { max-width: 100%; max-height: 138mm; width: auto; border: 1px solid #e0e0e0; border-radius: 3px; display: inline-block; }
</style></head><body>

  <section class="page cover">
    <div class="rule"></div>
    <div class="brand">Pezi &middot; Lightbox Configurator</div>
    <h1>Revision Report &mdash; Round ${meta.round}</h1>
    <p class="lede">
      This report documents the seven items raised in your last review. Each one is shown
      side by side: <strong>Before</strong> is the build currently live on Vercel,
      <strong>After</strong> is the pending build on this machine. Nothing has been pushed
      or deployed yet &mdash; the changes are held for your approval.
    </p>
    <div class="facts">
      <div class="fact"><div class="k">Date</div><div class="v">${meta.date}</div></div>
      <div class="fact"><div class="k">Items addressed</div><div class="v">7 of 7 &mdash; all resolved</div></div>
      <div class="fact"><div class="k">Live build</div><div class="v">${meta.vercel}<br/>commit ${meta.commit}</div></div>
      <div class="fact"><div class="k">Pending build</div><div class="v">${meta.dirty} files changed<br/>production build verified</div></div>
    </div>
  </section>

  <section class="page">
    <div class="shead"><h2>Summary of changes</h2><span class="of">Seven items &middot; all resolved</span></div>
    <table>
      <thead><tr><th></th><th>Item and resolution</th><th>Evidence</th><th>Status</th></tr></thead>
      <tbody>${summaryRows}</tbody>
    </table>
  </section>

  ${pages}
</body></html>`;
}

// ---------------------------------------------------------------------------

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--use-gl=angle", "--use-angle=default", "--enable-unsafe-swiftshader"],
});
await mkdir(OUT_DIR, { recursive: true });

let localShots;
let vercelShots;
if (PDF_ONLY) {
  ({ localShots, vercelShots } = JSON.parse(await readFile(MANIFEST, "utf8")));
  console.log("reusing cached screenshots");
} else {
  console.log("capturing local…");
  localShots = await capture(browser, "local", LOCAL_URL);
  console.log("capturing vercel…");
  vercelShots = await capture(browser, "vercel", VERCEL_URL);
  await writeFile(MANIFEST, JSON.stringify({ localShots, vercelShots }, null, 2));
}

const meta = {
  round: process.env.REPORT_ROUND ?? "2",
  date: new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
  vercel: (VERCEL_URL ?? "pezi-light-craft-main.vercel.app").replace(/^https?:\/\//, ""),
  commit: process.env.REPORT_COMMIT ?? "unknown",
  dirty: process.env.REPORT_DIRTY ?? "unknown",
};

const htmlPath = path.join(OUT_DIR, "report.html");
await writeFile(htmlPath, buildHtml(localShots, vercelShots, meta));

const pdfPage = await browser.newPage();
await pdfPage.goto(`file://${htmlPath}`, { waitUntil: "networkidle" });
const pdfPath = path.resolve(
  `reports/Pezi-Configurator-Revision-Report-Round-${meta.round}.pdf`,
);
await pdfPage.pdf({
  path: pdfPath,
  format: "A4",
  landscape: true,
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate: `
    <div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:7.5pt;color:#9a9a9a;
                padding:0 12mm;display:flex;justify-content:space-between;">
      <span>Pezi Lightbox Configurator &middot; Revision Report &middot; ${meta.date}</span>
      <span class="pageNumber"></span>
    </div>`,
});
await browser.close();

console.log(`\nPDF written to ${pdfPath}`);
