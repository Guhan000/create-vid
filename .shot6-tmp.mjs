import { openBrowser } from "@remotion/renderer";
import fs from "node:fs";
const outDir = process.argv[2];
const browser = await openBrowser("chrome");
for (const [w, h, name, pick] of [[1440, 1100, "m-desk3", "AI Film"], [390, 1900, "m-phone", null]]) {
  const page = await browser.newPage({ context: () => null, logLevel: "error", indent: false, pageIndex: 0, onBrowserLog: null, onLog: () => {} });
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto({ url: "http://localhost:3000/", timeout: 150000 });
  await new Promise(r => setTimeout(r, 2000));
  await page.evaluate((p) => { const el = document.getElementById("features"); el.scrollIntoView(); if (p) [...el.querySelectorAll('[role=tab]')].find(t => t.textContent.includes(p))?.click(); return 1; }, pick);
  await new Promise(r => setTimeout(r, 7000));
  const r = await page.evaluate(() => JSON.stringify([document.documentElement.scrollWidth - innerWidth]));
  console.log(name, r?.value ?? r);
  const res = await page._client().send("Page.captureScreenshot", { format: "jpeg", quality: 70 });
  fs.writeFileSync(`${outDir}/${name}.jpg`, Buffer.from(res.value.data, "base64"));
}
await browser.close({ silent: true });
