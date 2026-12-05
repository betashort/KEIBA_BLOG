/**
 * 予想プロジェクトが置いた YAML を、公開用の年・月フォルダへコピーする。
 * 移動はしない。成功したファイルだけ inbox から消す。inbox が空なら何もしない。
 */
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const keibaBlogRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(keibaBlogRoot, "..");
const inboxDir = path.join(repoRoot, "incoming", "predict");
const destRoot = path.join(keibaBlogRoot, "src", "articles", "predict");

const DATE_FILE_RE = /^(\d{4}-\d{2}-\d{2})\.yaml$/;
const IGNORE_NAMES = new Set([".gitkeep", "README.md"]);
const CANONICAL_SCHEMA =
  "../../../../../../doc/reference/keiba-predict-format/schema.json";
const SCHEMA_LINE = `# yaml-language-server: $schema=${CANONICAL_SCHEMA}`;
const SCHEMA_COMMENT_RE = /^# yaml-language-server: \$schema=.*$/m;

function isEnoent(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function isValidIsoDate(isoDate: string): boolean {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
  );
}

function rewriteSchemaComment(raw: string): string {
  if (SCHEMA_COMMENT_RE.test(raw)) {
    return raw.replace(SCHEMA_COMMENT_RE, SCHEMA_LINE);
  }
  return `${SCHEMA_LINE}\n${raw}`;
}

function validateInboxYaml(filename: string, raw: string): string {
  if (filename.endsWith(".yml")) {
    throw new Error(`${filename}: 拡張子は .yaml のみ（.yml は使わない）`);
  }

  const match = filename.match(DATE_FILE_RE);
  if (!match) {
    throw new Error(`${filename}: ファイル名は {YYYY-MM-DD}.yaml`);
  }

  const isoDate = match[1];
  if (!isValidIsoDate(isoDate)) {
    throw new Error(`${filename}: 日付が不正`);
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(raw);
  } catch {
    throw new Error(`${filename}: YAML を解析できない`);
  }

  const rec = asRecord(parsed);
  if (!rec) {
    throw new Error(`${filename}: ルートはオブジェクト`);
  }
  if (rec.version !== 2) {
    throw new Error(`${filename}: version は整数 2`);
  }
  if (rec.date !== isoDate) {
    throw new Error(`${filename}: date がファイル名と一致しない`);
  }
  if (!Array.isArray(rec.meetings) || rec.meetings.length === 0) {
    throw new Error(`${filename}: meetings が空`);
  }

  return isoDate;
}

async function ingestOne(filename: string): Promise<string> {
  const srcPath = path.join(inboxDir, filename);
  const raw = await readFile(srcPath, "utf8");
  const isoDate = validateInboxYaml(filename, raw);
  const year = isoDate.slice(0, 4);
  const month = isoDate.slice(5, 7);
  const destDir = path.join(destRoot, year, month);
  const destPath = path.join(destDir, filename);

  await mkdir(destDir, { recursive: true });
  await writeFile(destPath, rewriteSchemaComment(raw), "utf8");
  await unlink(srcPath);

  const destRel = `src/articles/predict/${year}/${month}/${filename}`;
  console.log(`  ingested: incoming/predict/${filename} -> ${destRel}`);
  return destRel;
}

async function main(): Promise<void> {
  let entries;
  try {
    entries = await readdir(inboxDir, { withFileTypes: true });
  } catch (error) {
    if (isEnoent(error)) {
      console.log("ingest-predict: inbox なし（スキップ）");
      return;
    }
    throw error;
  }

  const dirs = entries.filter((entry) => entry.isDirectory());
  if (dirs.length > 0) {
    const names = dirs.map((entry) => entry.name).join(", ");
    console.error(
      `ingest-predict: incoming/predict/ はフラットにする（サブフォルダ不可: ${names}）`,
    );
    process.exit(1);
  }

  const files = entries.filter((entry) => entry.isFile());
  const unexpected = files.filter(
    (entry) =>
      !IGNORE_NAMES.has(entry.name) &&
      !entry.name.endsWith(".yaml") &&
      !entry.name.endsWith(".yml"),
  );
  if (unexpected.length > 0) {
    const names = unexpected.map((entry) => entry.name).join(", ");
    console.error(`ingest-predict: YAML 以外は置けない: ${names}`);
    process.exit(1);
  }

  const yamlFiles = files.filter(
    (entry) => entry.name.endsWith(".yaml") || entry.name.endsWith(".yml"),
  );
  if (yamlFiles.length === 0) {
    console.log("ingest-predict: inbox は空");
    return;
  }

  const errors: string[] = [];
  for (const file of yamlFiles) {
    try {
      await ingestOne(file.name);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  if (errors.length > 0) {
    console.error("ingest-predict: 失敗したファイルは inbox に残した");
    for (const message of errors) {
      console.error(`  ${message}`);
    }
    process.exit(1);
  }
}

await main();
