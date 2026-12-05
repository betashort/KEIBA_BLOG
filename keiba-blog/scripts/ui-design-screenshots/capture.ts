import { access } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import {
  DEFAULT_VIEWPORT,
  SCREENSHOT_TARGETS,
  UI_DESIGN_ROOT,
  type ScreenshotEntry,
  type Viewport,
} from "./manifest.ts";

const SYSTEM_CHROMIUM_CANDIDATES = [
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
];

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

async function resolveChromiumExecutable(): Promise<string | undefined> {
  const fromEnv = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (fromEnv) return fromEnv;

  for (const candidate of SYSTEM_CHROMIUM_CANDIDATES) {
    if (await fileExists(candidate)) return candidate;
  }
  return undefined;
}

async function launchBrowser(): Promise<Browser> {
  const executablePath = await resolveChromiumExecutable();
  return chromium.launch({
    executablePath,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  });
}

export type CaptureOptions = {
  baseUrl: string;
  repoRoot: string;
  viewport?: Viewport;
};

function storyUrl(baseUrl: string, storyId: string): string {
  return `${baseUrl}/iframe.html?id=${storyId}&viewMode=story`;
}

function screenshotPath(repoRoot: string, docPath: string, filename: string): string {
  return path.join(repoRoot, UI_DESIGN_ROOT, path.dirname(docPath), filename);
}

/** ページ画面は Header / Footer を除き、main 直下の対象コンテンツだけ撮る */
const PAGE_CONTENT_SELECTOR = "main > div, main > article";

function collectEntries(): ScreenshotEntry[] {
  return SCREENSHOT_TARGETS.flatMap((target) =>
    target.kind === "page" ? [target.entry] : target.entries,
  );
}

function isPageStory(entry: ScreenshotEntry): boolean {
  return SCREENSHOT_TARGETS.some(
    (target) => target.kind === "page" && target.entry.storyId === entry.storyId,
  );
}

async function captureEntry(
  page: Page,
  entry: ScreenshotEntry,
  outputPath: string,
): Promise<void> {
  if (isPageStory(entry)) {
    const content = page.locator(PAGE_CONTENT_SELECTOR).first();
    await content.waitFor({ state: "visible", timeout: 30_000 });
    await content.screenshot({ path: outputPath });
    return;
  }

  await page.screenshot({ path: outputPath, fullPage: true });
}

export async function captureScreenshots({
  baseUrl,
  repoRoot,
  viewport = DEFAULT_VIEWPORT,
}: CaptureOptions): Promise<void> {
  const only = process.env.SCREENSHOT_STORY_ID;
  const entries = collectEntries().filter(
    (entry) => !only || entry.storyId === only,
  );
  const browser: Browser = await launchBrowser();

  try {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    for (const entry of entries) {
      const outputPath = screenshotPath(
        repoRoot,
        findDocPathForEntry(entry),
        entry.filename,
      );
      await mkdir(path.dirname(outputPath), { recursive: true });

      await page.goto(storyUrl(baseUrl, entry.storyId), {
        waitUntil: "networkidle",
      });
      await page.waitForSelector("#storybook-root", { timeout: 30_000 });
      await captureEntry(page, entry, outputPath);
      console.log(`  captured: ${path.relative(repoRoot, outputPath)}`);
    }
  } finally {
    await browser.close();
  }
}

function findDocPathForEntry(entry: ScreenshotEntry): string {
  for (const target of SCREENSHOT_TARGETS) {
    if (target.kind === "page" && target.entry.storyId === entry.storyId) {
      return target.docPath;
    }
    if (target.kind === "common") {
      const match = target.entries.find((item) => item.storyId === entry.storyId);
      if (match) {
        return target.docPath;
      }
    }
  }
  throw new Error(`docPath not found for story: ${entry.storyId}`);
}
