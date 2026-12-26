import { useMemo, useState, type CSSProperties } from "react";
import {
  type PredictArticleMark,
  type PredictEntry,
} from "../utils/markdown";

const MARK_ORDER: PredictArticleMark[] = ["◎", "〇", "▲", "△", "★"];

const ENTRY_PARAMS: {
  key: "speed" | "stamina" | "power" | "guts" | "intelligence";
  label: string;
}[] = [
  { key: "speed", label: "スピード" },
  { key: "stamina", label: "スタミナ" },
  { key: "power", label: "パワー" },
  { key: "guts", label: "根性" },
  { key: "intelligence", label: "賢さ" },
];

const SCORE_KEYS = [
  "speed",
  "stamina",
  "power",
  "guts",
  "intelligence",
  "rating",
  "trainingScore",
] as const;

type ScoreKey = (typeof SCORE_KEYS)[number];

type ScoreRange = { min: number; max: number };

const SCORE_HEAT_COLOR = "#be123c";
const SCORE_HEAT_GAMMA = 1.45;
const SCORE_HEAT_MAX_MIX = 70;
const SCORE_HEAT_STRONG = 0.55;

type SortKey =
  | "number"
  | "mark"
  | "name"
  | "speed"
  | "stamina"
  | "power"
  | "guts"
  | "intelligence"
  | "rating"
  | "trainingScore";

type SortDir = "asc" | "desc";

const MARK_RANK: Record<PredictArticleMark, number> = {
  "◎": 0,
  "〇": 1,
  "▲": 2,
  "△": 3,
  "★": 4,
};

function marksByNumber(
  marks?: Partial<Record<PredictArticleMark, string>>,
): Map<number, PredictArticleMark> {
  const map = new Map<number, PredictArticleMark>();
  if (!marks) return map;
  for (const mark of MARK_ORDER) {
    const value = marks[mark];
    if (!value) continue;
    const number = Number.parseInt(value.trim(), 10);
    if (Number.isInteger(number) && number > 0) {
      map.set(number, mark);
    }
  }
  return map;
}

function markRank(mark: PredictArticleMark | undefined): number {
  return mark === undefined ? MARK_ORDER.length : MARK_RANK[mark];
}

function compareEntries(
  a: PredictEntry,
  b: PredictEntry,
  key: SortKey,
  dir: SortDir,
  markOf: Map<number, PredictArticleMark>,
): number {
  const sign = dir === "asc" ? 1 : -1;
  if (key === "mark") {
    return sign * (markRank(markOf.get(a.number)) - markRank(markOf.get(b.number)));
  }
  if (key === "name") {
    return sign * a.name.localeCompare(b.name, "ja");
  }
  const av = a[key];
  const bv = b[key];
  if (typeof av !== "number" && typeof bv !== "number") return 0;
  if (typeof av !== "number") return 1;
  if (typeof bv !== "number") return -1;
  return sign * (av - bv);
}

function defaultDir(key: SortKey): SortDir {
  if (key === "number" || key === "name" || key === "mark") return "asc";
  return "desc";
}

function formatEntryValue(value: number | undefined): string {
  if (value === undefined) return "";
  if (Object.is(value, -0) || value === 0) return "0";
  return String(value);
}

function scoreRanges(entries: PredictEntry[]): Record<ScoreKey, ScoreRange | null> {
  const ranges = {} as Record<ScoreKey, ScoreRange | null>;
  for (const key of SCORE_KEYS) {
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (const entry of entries) {
      const value = entry[key];
      if (typeof value !== "number") continue;
      if (value < min) min = value;
      if (value > max) max = value;
    }
    ranges[key] = Number.isFinite(min) ? { min, max } : null;
  }
  return ranges;
}

function scoreHeatAmount(value: number, range: ScoreRange): number {
  if (range.max === range.min) return 1;
  return ((value - range.min) / (range.max - range.min)) ** SCORE_HEAT_GAMMA;
}

function scoreHeatStyle(amount: number): CSSProperties {
  const mix = amount * SCORE_HEAT_MAX_MIX;
  return {
    backgroundColor: `color-mix(in srgb, ${SCORE_HEAT_COLOR} ${mix}%, white)`,
    fontWeight: amount >= SCORE_HEAT_STRONG ? 600 : undefined,
  };
}

function ScoreCell({
  value,
  range,
  className,
}: {
  value: number | undefined;
  range: ScoreRange | null;
  className: string;
}) {
  const text = formatEntryValue(value);
  if (typeof value !== "number" || !range) {
    return <td className={className}>{text}</td>;
  }
  return (
    <td className={className} style={scoreHeatStyle(scoreHeatAmount(value, range))}>
      {text}
    </td>
  );
}

function SortHeader({
  label,
  sortKey,
  currentKey,
  currentDir,
  onSort,
  className,
  rowSpan,
}: {
  label: string;
  sortKey: SortKey;
  currentKey: SortKey;
  currentDir: SortDir;
  onSort: (key: SortKey) => void;
  className: string;
  rowSpan?: number;
}) {
  const active = currentKey === sortKey;
  const ariaSort = active
    ? currentDir === "asc"
      ? "ascending"
      : "descending"
    : "none";

  return (
    <th className={`${className} p-0`} rowSpan={rowSpan} aria-sort={ariaSort}>
      <button
        type="button"
        className="flex w-full items-center justify-center gap-0.5 px-2 py-1 hover:bg-gray-100"
        onClick={() => onSort(sortKey)}
      >
        {label}
        <span className="inline-block w-2 text-[10px] text-gray-500" aria-hidden="true">
          {active ? (currentDir === "asc" ? "▲" : "▼") : ""}
        </span>
      </button>
    </th>
  );
}

export default function PredictEntryTable({
  entries,
  marks,
}: {
  entries?: PredictEntry[];
  marks?: Partial<Record<PredictArticleMark, string>>;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("number");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const markOf = useMemo(() => marksByNumber(marks), [marks]);
  const ranges = useMemo(
    () => (entries?.length ? scoreRanges(entries) : null),
    [entries],
  );
  const sorted = useMemo(() => {
    if (!entries?.length) return [];
    return [...entries].sort((a, b) => {
      const primary = compareEntries(a, b, sortKey, sortDir, markOf);
      if (primary !== 0) return primary;
      return a.number - b.number;
    });
  }, [entries, markOf, sortDir, sortKey]);

  if (!sorted.length) return null;

  const head =
    "border border-gray-300 bg-gray-50 text-center font-semibold whitespace-nowrap";
  const cell =
    "border border-gray-300 px-2 py-1 text-center tabular-nums whitespace-nowrap";

  function onSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(defaultDir(key));
  }

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-xl font-semibold text-gray-900">出馬表</h2>
      <p className="mb-2 flex items-center justify-end gap-1.5 text-xs text-gray-500">
        <span>低</span>
        <span
          className="inline-block h-2.5 w-16 border border-gray-300"
          style={{
            background: `linear-gradient(to right, white, color-mix(in srgb, ${SCORE_HEAT_COLOR} ${SCORE_HEAT_MAX_MIX}%, white))`,
          }}
          aria-hidden="true"
        />
        <span>高</span>
      </p>
      <div className="overflow-x-auto">
        <table className="w-max border-collapse text-xs">
          <thead>
            <tr>
              <SortHeader
                label="馬番"
                sortKey="number"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={onSort}
                className={head}
                rowSpan={2}
              />
              <SortHeader
                label="印"
                sortKey="mark"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={onSort}
                className={head}
                rowSpan={2}
              />
              <SortHeader
                label="馬名"
                sortKey="name"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={onSort}
                className={head}
                rowSpan={2}
              />
              <th className={`${head} px-2 py-1`} colSpan={ENTRY_PARAMS.length}>
                馬パラメータ
              </th>
              <SortHeader
                label="レーティング"
                sortKey="rating"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={onSort}
                className={head}
                rowSpan={2}
              />
              <SortHeader
                label="調教"
                sortKey="trainingScore"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={onSort}
                className={head}
                rowSpan={2}
              />
            </tr>
            <tr>
              {ENTRY_PARAMS.map((param) => (
                <SortHeader
                  key={param.key}
                  label={param.label}
                  sortKey={param.key}
                  currentKey={sortKey}
                  currentDir={sortDir}
                  onSort={onSort}
                  className={head}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((entry) => (
              <tr key={entry.number}>
                <td className={cell}>{entry.number}</td>
                <td className={cell}>{markOf.get(entry.number) ?? ""}</td>
                <td className={`${cell} text-left`}>{entry.name}</td>
                {ENTRY_PARAMS.map((param) => (
                  <ScoreCell
                    key={param.key}
                    value={entry[param.key]}
                    range={ranges?.[param.key] ?? null}
                    className={cell}
                  />
                ))}
                <ScoreCell
                  value={entry.rating}
                  range={ranges?.rating ?? null}
                  className={cell}
                />
                <ScoreCell
                  value={entry.trainingScore}
                  range={ranges?.trainingScore ?? null}
                  className={cell}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
