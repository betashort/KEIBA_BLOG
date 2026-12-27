/** レース予想の正本。`src/articles/predict/{YYYY}/{MM}/{YYYY-MM-DD}-before.yaml` と `-just.yaml` を読む。受け渡しは `incoming/predict/`（事前 `-before`、直前 `-just`） */

import yaml from "js-yaml";
import { compactDate, predictRacePath, raceSegment } from "../utils/predictUrl";

export type PredictMark = "◎" | "〇" | "▲" | "△" | "★";
export type PredictStatus = "事前" | "直前";
export type PredictStage = "before" | "just";

const PREDICT_MARKS: PredictMark[] = ["◎", "〇", "▲", "△", "★"];
const PREDICT_STATUSES: PredictStatus[] = ["事前", "直前"];

const yamlModules = import.meta.glob("../articles/predict/*/*/*.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const DATE_FILE_RE =
  /articles\/predict\/(\d{4})\/(\d{2})\/(\d{4}-\d{2}-\d{2})-(before|just)\.yaml$/;

export const PREDICT_STAGE_LABEL: Record<PredictStage, PredictStatus> = {
  before: "事前",
  just: "直前",
};

export const PREDICT_STAGE_ORDER: PredictStage[] = ["before", "just"];

export interface PredictYamlHorse {
  number: number;
  name: string;
  finishRank?: number;
  placeProb?: number;
  speed?: number;
  stamina?: number;
  power?: number;
  guts?: number;
  intelligence?: number;
  rating?: number;
  trainingScore?: number;
}

export interface PredictYamlFeatured {
  number: number;
  name: string;
  note: string;
}

export interface PredictYamlArticle {
  title: string;
  description?: string;
  tags?: string[];
  featured?: PredictYamlFeatured[];
  body: string;
}

export interface PredictYamlRace {
  number: number;
  status: PredictStatus;
  /** 予想の確信度。0 以上 1 以下。無ければ非表示 */
  confidence?: number;
  className: string;
  name: string;
  course: string;
  runners: number;
  horses: PredictYamlHorse[];
  marks: Partial<Record<PredictMark, string>>;
  bets: string[];
  article?: PredictYamlArticle;
}

export interface PredictYamlMeeting {
  venue: string;
  races: PredictYamlRace[];
}

export interface PredictYamlDay {
  isoDate: string;
  stage: PredictStage;
  meetings: PredictYamlMeeting[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function positiveInt(value: unknown): number | null {
  const n = finiteNumber(value);
  if (n === null || !Number.isInteger(n) || n <= 0) return null;
  return n;
}

function parseConfidence(value: unknown): number | undefined {
  const n = finiteNumber(value);
  if (n === null || n < 0 || n > 1) return undefined;
  return n;
}

function parseStatus(value: unknown): PredictStatus {
  if (typeof value === "string" && PREDICT_STATUSES.includes(value as PredictStatus)) {
    return value as PredictStatus;
  }
  return "事前";
}

function parseMarks(value: unknown): Partial<Record<PredictMark, string>> {
  const rec = asRecord(value);
  if (!rec) return {};
  const marks: Partial<Record<PredictMark, string>> = {};
  for (const mark of PREDICT_MARKS) {
    const horse = rec[mark];
    if (typeof horse === "string" && horse.trim()) {
      marks[mark] = horse;
    }
  }
  return marks;
}

function parseBets(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((bet): bet is string => typeof bet === "string");
}

function parseHorse(value: unknown): PredictYamlHorse | null {
  const rec = asRecord(value);
  if (!rec) return null;
  const number = positiveInt(rec.number);
  if (number === null || typeof rec.name !== "string" || !rec.name.trim()) {
    return null;
  }
  const horse: PredictYamlHorse = { number, name: rec.name };
  const finishRank = positiveInt(rec.finishRank);
  if (finishRank !== null) horse.finishRank = finishRank;
  const placeProb = finiteNumber(rec.placeProb);
  if (placeProb !== null) horse.placeProb = placeProb;
  const speed = finiteNumber(rec.speed);
  const stamina = finiteNumber(rec.stamina);
  const power = finiteNumber(rec.power);
  const guts = finiteNumber(rec.guts);
  const intelligence = finiteNumber(rec.intelligence);
  const rating = finiteNumber(rec.rating);
  const trainingScore = finiteNumber(rec.trainingScore);
  if (speed !== null) horse.speed = speed;
  if (stamina !== null) horse.stamina = stamina;
  if (power !== null) horse.power = power;
  if (guts !== null) horse.guts = guts;
  if (intelligence !== null) horse.intelligence = intelligence;
  if (rating !== null) horse.rating = rating;
  if (trainingScore !== null) horse.trainingScore = trainingScore;
  return horse;
}

function parseFeatured(value: unknown): PredictYamlFeatured[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const horses = value.flatMap((item) => {
    const rec = asRecord(item);
    if (!rec) return [];
    const number = positiveInt(rec.number);
    if (number === null || typeof rec.name !== "string" || !rec.name.trim()) {
      return [];
    }
    const note = typeof rec.note === "string" ? rec.note : "";
    return [{ number, name: rec.name, note }];
  });
  return horses.length > 0 ? horses : undefined;
}

function parseArticle(value: unknown): PredictYamlArticle | undefined {
  const rec = asRecord(value);
  if (!rec || typeof rec.title !== "string" || !rec.title.trim()) return undefined;
  if (typeof rec.body !== "string" || !rec.body.trim()) return undefined;
  const tags = Array.isArray(rec.tags)
    ? rec.tags.filter((tag): tag is string => typeof tag === "string" && tag.trim() !== "")
    : undefined;
  return {
    title: rec.title,
    description: typeof rec.description === "string" ? rec.description : undefined,
    tags: tags && tags.length > 0 ? tags : undefined,
    featured: parseFeatured(rec.featured),
    body: rec.body,
  };
}

function parseRace(value: unknown): PredictYamlRace | null {
  const rec = asRecord(value);
  if (!rec) return null;
  const number = positiveInt(rec.number);
  const runners = positiveInt(rec.runners);
  if (
    number === null ||
    runners === null ||
    typeof rec.className !== "string" ||
    typeof rec.name !== "string" ||
    typeof rec.course !== "string"
  ) {
    return null;
  }

  const horses = Array.isArray(rec.horses)
    ? rec.horses
        .map(parseHorse)
        .filter((horse): horse is PredictYamlHorse => horse !== null)
        .sort((a, b) => a.number - b.number)
    : [];

  return {
    number,
    status: parseStatus(rec.status),
    confidence: parseConfidence(rec.confidence),
    className: rec.className,
    name: rec.name,
    course: rec.course,
    runners,
    horses,
    marks: parseMarks(rec.marks),
    bets: parseBets(rec.bets),
    article: parseArticle(rec.article),
  };
}

function parseDay(path: string, raw: string): PredictYamlDay | null {
  const match = path.match(DATE_FILE_RE);
  if (!match) return null;
  const [, yearDir, monthDir, isoDate, stage] = match;
  if (
    !compactDate(isoDate) ||
    isoDate.slice(0, 4) !== yearDir ||
    isoDate.slice(5, 7) !== monthDir
  ) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(raw);
  } catch {
    return null;
  }
  const rec = asRecord(parsed);
  if (!rec || !Array.isArray(rec.meetings)) return null;
  if (typeof rec.date === "string" && rec.date !== isoDate) return null;

  const meetings = rec.meetings.flatMap((item) => {
    const meeting = asRecord(item);
    if (!meeting || typeof meeting.venue !== "string") return [];
    const races = Array.isArray(meeting.races)
      ? meeting.races
          .map(parseRace)
          .filter((race): race is PredictYamlRace => race !== null)
          .sort((a, b) => a.number - b.number)
      : [];
    return [{ venue: meeting.venue, races }];
  });

  return { isoDate, stage: stage as PredictStage, meetings };
}

function loadDays(): PredictYamlDay[] {
  return Object.entries(yamlModules)
    .map(([path, raw]) => parseDay(path, raw))
    .filter((day): day is PredictYamlDay => day !== null)
    .sort((a, b) => {
      const byDate = b.isoDate.localeCompare(a.isoDate);
      if (byDate !== 0) return byDate;
      return PREDICT_STAGE_ORDER.indexOf(a.stage) - PREDICT_STAGE_ORDER.indexOf(b.stage);
    });
}

export function defaultPredictStage(stages: PredictStage[]): PredictStage | undefined {
  if (stages.includes("just")) return "just";
  if (stages.includes("before")) return "before";
  return undefined;
}

export const PREDICT_YAML_DAYS: PredictYamlDay[] = loadDays();

export function predictDetailPath(
  isoDate: string,
  venue: string,
  raceNumber: number,
  stage?: PredictStage,
): string | undefined {
  const compact = compactDate(isoDate);
  const segment = raceSegment(venue, raceNumber);
  if (!compact || !segment) return undefined;
  return predictRacePath(compact, segment, stage);
}
