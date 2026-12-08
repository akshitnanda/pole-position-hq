import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir(".acceptance", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const results = await Promise.all(["https://f1dash.net/", "https://formula1dashboard.com/", "https://f1thedata.com/"].map(async (url, index) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.screenshot({ path: `.acceptance/reference-${index + 1}.png` });
      return { url, title: await page.title(), text: (await page.locator("body").innerText()).slice(0, 4500) };
    } catch (error) { return { url, error: error.message }; }
    finally { await page.close(); }
  }));
  await writeFile(".acceptance/references.json", JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally { await browser.close(); }
