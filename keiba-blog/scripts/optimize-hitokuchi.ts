import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const masterRoot = path.join(root, "media-master", "hitokuchi");
const publicRoot = path.join(root, "public", "images", "hitokuchi");
const articlesRoot = path.join(root, "src", "articles", "hitokuchi");

const MAX_WIDTH = 2400;
const MAX_HEIGHT = 1600;
const WEBP_QUALITY = 85;
const WEBP_EFFORT = 4;
const MAX_BYTES = 1024 * 1024;
const MASTER_EXT = new Set([".jpg", ".jpeg", ".png"]);

function isEnoent(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

async function walkFiles(dir: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (isEnoent(error)) return [];
    throw error;
  }

  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

function isMaster(file: string): boolean {
  return MASTER_EXT.has(path.extname(file).toLowerCase());
}

function webpPathFor(masterFile: string): string {
  const rel = path.relative(masterRoot, masterFile);
  const parsed = path.parse(rel);
  return path.join(publicRoot, parsed.dir, `${parsed.name}.webp`);
}

async function isNewer(masterFile: string, webpFile: string): Promise<boolean> {
  try {
    const [masterStat, webpStat] = await Promise.all([
      stat(masterFile),
      stat(webpFile),
    ]);
    return masterStat.mtimeMs > webpStat.mtimeMs;
  } catch (error) {
    if (isEnoent(error)) return true;
    throw error;
  }
}

async function convertOne(masterFile: string, webpFile: string): Promise<number> {
  const buffer = await sharp(masterFile)
    .rotate()
    .resize({
      width: MAX_WIDTH,
      height: MAX_HEIGHT,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: WEBP_QUALITY, effort: WEBP_EFFORT })
    .toBuffer();

  if (buffer.length > MAX_BYTES) {
    const kb = Math.round(buffer.length / 1024);
    throw new Error(
      `${path.relative(root, masterFile)} の WebP が ${kb}KB で 1MB を超えています`,
    );
  }

  await mkdir(path.dirname(webpFile), { recursive: true });
  await writeFile(webpFile, buffer);
  return buffer.length;
}

async function removeOrphans(masterFiles: string[]): Promise<string[]> {
  if (masterFiles.length === 0) return [];

  const mastersByDir = new Map<string, Set<string>>();
  for (const masterFile of masterFiles) {
    const dir = path.dirname(masterFile);
    const names = mastersByDir.get(dir) ?? new Set<string>();
    names.add(path.parse(masterFile).name.toLowerCase());
    mastersByDir.set(dir, names);
  }

  const removed: string[] = [];
  const webps = (await walkFiles(publicRoot)).filter(
    (file) => path.extname(file).toLowerCase() === ".webp",
  );
  for (const webpFile of webps) {
    const masterDir = path.join(masterRoot, path.dirname(path.relative(publicRoot, webpFile)));
    let dirStat;
    try {
      dirStat = await stat(masterDir);
    } catch (error) {
      if (isEnoent(error)) continue;
      throw error;
    }
    if (!dirStat.isDirectory()) continue;

    const names = mastersByDir.get(masterDir) ?? new Set<string>();
    if (names.has(path.parse(webpFile).name.toLowerCase())) continue;

    await rm(webpFile);
    removed.push(webpFile);
  }
  return removed;
}

function photoSources(data: Record<string, unknown>): string[] {
  if (!Array.isArray(data.photos)) return [];
  const sources: string[] = [];
  for (const item of data.photos) {
    if (!item || typeof item !== "object" || !("src" in item)) continue;
    const src = item.src;
    if (typeof src === "string" && src.length > 0) sources.push(src);
  }
  return sources;
}

async function missingPhotoSources(): Promise<string[]> {
  const missing: string[] = [];
  const articles = (await walkFiles(articlesRoot)).filter(
    (file) => file.endsWith(".md") && !file.split(path.sep).includes("template"),
  );

  for (const article of articles) {
    const raw = await readFile(article, "utf8");
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match) continue;

    let data: Record<string, unknown> = {};
    try {
      const parsed = yaml.load(match[1]);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        data = parsed as Record<string, unknown>;
      }
    } catch {
      continue;
    }

    for (const src of photoSources(data)) {
      const relArticle = path.relative(root, article);
      if (!src.startsWith("/")) {
        missing.push(`${relArticle}: src は / から書きます (${src})`);
        continue;
      }
      const disk = path.join(root, "public", src.slice(1));
      try {
        const fileStat = await stat(disk);
        if (!fileStat.isFile()) {
          missing.push(`${relArticle}: ${src}`);
        }
      } catch (error) {
        if (isEnoent(error)) {
          missing.push(`${relArticle}: ${src}`);
          continue;
        }
        throw error;
      }
    }
  }
  return missing;
}

async function main(): Promise<void> {
  const masterFiles = (await walkFiles(masterRoot)).filter(isMaster).sort();
  const outputOwners = new Map<string, string>();
  for (const masterFile of masterFiles) {
    const webpFile = webpPathFor(masterFile);
    const previous = outputOwners.get(webpFile);
    if (previous) {
      throw new Error(
        `同じ WebP になるマスターが2つあります: ${path.relative(root, previous)} と ${path.relative(root, masterFile)}`,
      );
    }
    outputOwners.set(webpFile, masterFile);
  }

  let converted = 0;
  let skipped = 0;
  for (const [webpFile, masterFile] of outputOwners) {
    if (!(await isNewer(masterFile, webpFile))) {
      skipped += 1;
      continue;
    }
    const bytes = await convertOne(masterFile, webpFile);
    converted += 1;
    const kb = Math.round(bytes / 1024);
    console.log(`${path.relative(root, webpFile)} (${kb}KB)`);
  }

  const removed = await removeOrphans(masterFiles);
  for (const webpFile of removed) {
    console.log(`削除 ${path.relative(root, webpFile)}`);
  }

  const missing = await missingPhotoSources();
  console.log(`変換 ${converted} 枚、スキップ ${skipped} 枚、削除 ${removed.length} 枚`);
  if (missing.length > 0) {
    throw new Error(
      `photos.src のファイルがありません:\n${missing.map((line) => `- ${line}`).join("\n")}`,
    );
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
