/**
 * Selenium-based importer service.
 * Fetches Quizlet URLs and returns page HTML for the Next.js app to parse.
 * Run on a long-running host (Railway, Render, Fly, or VM); do not run on Vercel.
 */
const express = require("express");
const { z } = require("zod");
const { Builder } = require("selenium-webdriver");
const chrome = require("selenium-webdriver/chrome");

const app = express();
app.use(express.json({ limit: "1mb" }));

const FetchBodySchema = z.object({
  flashcardsUrl: z.string().url(),
  testUrl: z.string().url().optional(),
});

const DEFAULT_PAGE_LOAD_MS = 25000;
const MAX_RETRIES = 2;

function buildDriver() {
  const options = new chrome.Options();
  options.addArguments("--headless=new");
  options.addArguments("--no-sandbox");
  options.addArguments("--disable-dev-shm-usage");
  options.addArguments("--disable-gpu");
  options.addArguments("--window-size=1920,1080");
  options.excludeSwitches("enable-logging");

  return new Builder()
    .forBrowser("chrome")
    .setChromeOptions(options)
    .build();
}

async function fetchPageHtml(url) {
  const driver = buildDriver();
  try {
    driver.manage().setTimeouts({
      pageLoad: DEFAULT_PAGE_LOAD_MS,
      implicit: 10000,
    });
    await driver.get(url);
    // Allow client-side hydration (e.g. __NEXT_DATA__)
    await new Promise((r) => setTimeout(r, 3000));
    const html = await driver.getPageSource();
    return html;
  } finally {
    await driver.quit();
  }
}

async function fetchWithRetry(url, retries = MAX_RETRIES) {
  let lastError;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fetchPageHtml(url);
    } catch (e) {
      lastError = e;
      if (i < retries) await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw lastError;
}

app.post("/fetch", async (req, res) => {
  const parsed = FetchBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid body",
      details: parsed.error.flatten(),
    });
  }

  const { flashcardsUrl, testUrl } = parsed.data;

  try {
    const [flashcardsHtml, testHtml] = await Promise.all([
      fetchWithRetry(flashcardsUrl),
      testUrl ? fetchWithRetry(testUrl) : Promise.resolve(null),
    ]);

    return res.json({
      flashcardsHtml,
      testHtml: testHtml ?? undefined,
    });
  } catch (e) {
    const message = e?.message ?? String(e);
    return res.status(502).json({
      error: "Fetch failed",
      message: message.slice(0, 500),
    });
  }
});

app.get("/health", (_, res) => res.send("ok"));

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, () => {
  console.log(`Importer service listening on port ${PORT}`);
});
