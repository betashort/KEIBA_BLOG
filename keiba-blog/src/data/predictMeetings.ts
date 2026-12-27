/** レース予想一覧。開催データは `src/articles/predict/{YYYY}/{MM}/{YYYY-MM-DD}-before.yaml` と `-just.yaml` */

import {
  PREDICT_STAGE_ORDER,
  PREDICT_YAML_DAYS,
  defaultPredictStage,
  predictDetailPath,
  type PredictMark,
  type PredictStage,
  type PredictStatus,
} from "./predictYaml";
import { compactDate, displaySlashDate } from "../utils/predictUrl";

export type { PredictMark, PredictStage, PredictStatus };

export interface PredictRace {
  number: number;
  /** 予想の時点。開催日ページでレース名の上に表示する */
  status: PredictStatus;
  /** 予想の確信度。0 以上 1 以下。無ければ非表示 */
  confidence?: number;
  className: string;
  name: string;
  course: string;
  runners: number;
  marks: Partial<Record<PredictMark, string>>;
  bets: string[];
  /** 詳細記事がある場合の公開パス */
  detailPath?: string;
}

export interface PredictMeeting {
  year: number;
  isoDate: string;
  compactDate: string;
  /** カード・見出し用。`2026/10/25` */
  label: string;
  stage: PredictStage;
  venue: string;
  races: PredictRace[];
}

export interface PredictDaySummary {
  isoDate: string;
  compactDate: string;
  label: string;
  venues: string[];
  stages: PredictStage[];
}

function stagesByDate(): Map<string, Set<PredictStage>> {
  const byDate = new Map<string, Set<PredictStage>>();
  for (const day of PREDICT_YAML_DAYS) {
    const existing = byDate.get(day.isoDate) ?? new Set<PredictStage>();
    existing.add(day.stage);
    byDate.set(day.isoDate, existing);
  }
  return byDate;
}

function loadMeetings(): PredictMeeting[] {
  const stagesForDate = stagesByDate();
  return PREDICT_YAML_DAYS.flatMap((day) => {
    const compact = compactDate(day.isoDate);
    if (!compact) return [];
    const year = Number(day.isoDate.slice(0, 4));
    const label = displaySlashDate(day.isoDate);
    const includeStage = (stagesForDate.get(day.isoDate)?.size ?? 0) > 1;
    return day.meetings.map((meeting) => ({
      year,
      isoDate: day.isoDate,
      compactDate: compact,
      label,
      stage: day.stage,
      venue: meeting.venue,
      races: meeting.races.map((race) => ({
        number: race.number,
        status: race.status,
        confidence: race.confidence,
        className: race.className,
        name: race.name,
        course: race.course,
        runners: race.runners,
        marks: race.marks,
        bets: race.bets,
        detailPath: predictDetailPath(
          day.isoDate,
          meeting.venue,
          race.number,
          includeStage ? day.stage : undefined,
        ),
      })),
    }));
  }).sort((a, b) => {
    const byDate = b.compactDate.localeCompare(a.compactDate);
    if (byDate !== 0) return byDate;
    return PREDICT_STAGE_ORDER.indexOf(a.stage) - PREDICT_STAGE_ORDER.indexOf(b.stage);
  });
}

export const PREDICT_MEETINGS: PredictMeeting[] = loadMeetings();

export function getPredictStages(
  compact: string,
  meetings = PREDICT_MEETINGS,
): PredictStage[] {
  const stages = new Set<PredictStage>();
  for (const meeting of meetings) {
    if (meeting.compactDate === compact) stages.add(meeting.stage);
  }
  return PREDICT_STAGE_ORDER.filter((stage) => stages.has(stage));
}

export function resolvePredictStage(
  compact: string,
  requested?: PredictStage,
  meetings = PREDICT_MEETINGS,
): PredictStage | undefined {
  const stages = getPredictStages(compact, meetings);
  if (requested && stages.includes(requested)) return requested;
  return defaultPredictStage(stages);
}

export function getPredictDays(meetings = PREDICT_MEETINGS): PredictDaySummary[] {
  const byDate = new Map<string, PredictDaySummary>();
  for (const meeting of meetings) {
    const existing = byDate.get(meeting.compactDate);
    if (!existing) {
      byDate.set(meeting.compactDate, {
        isoDate: meeting.isoDate,
        compactDate: meeting.compactDate,
        label: meeting.label,
        venues: [meeting.venue],
        stages: [meeting.stage],
      });
      continue;
    }
    if (!existing.venues.includes(meeting.venue)) {
      existing.venues.push(meeting.venue);
    }
    if (!existing.stages.includes(meeting.stage)) {
      existing.stages.push(meeting.stage);
      existing.stages.sort(
        (a, b) => PREDICT_STAGE_ORDER.indexOf(a) - PREDICT_STAGE_ORDER.indexOf(b),
      );
    }
  }
  return [...byDate.values()].sort((a, b) =>
    b.compactDate.localeCompare(a.compactDate),
  );
}

export function getPredictDay(
  compact: string,
  requestedStage?: PredictStage,
  meetings = PREDICT_MEETINGS,
):
  | {
      label: string;
      isoDate: string;
      stage: PredictStage;
      stages: PredictStage[];
      meetings: PredictMeeting[];
    }
  | undefined {
  const stage = resolvePredictStage(compact, requestedStage, meetings);
  if (!stage) return undefined;
  const dayMeetings = meetings.filter(
    (meeting) => meeting.compactDate === compact && meeting.stage === stage,
  );
  if (dayMeetings.length === 0) return undefined;
  return {
    label: dayMeetings[0].label,
    isoDate: dayMeetings[0].isoDate,
    stage,
    stages: getPredictStages(compact, meetings),
    meetings: dayMeetings,
  };
}

export function getPredictRace(
  compact: string,
  venue: string,
  raceNumber: number,
  requestedStage?: PredictStage,
  meetings = PREDICT_MEETINGS,
): PredictRace | undefined {
  const day = getPredictDay(compact, requestedStage, meetings);
  const meeting = day?.meetings.find((item) => item.venue === venue);
  return meeting?.races.find((race) => race.number === raceNumber);
}

export function predictRaceHasStage(
  compact: string,
  venue: string,
  raceNumber: number,
  stage: PredictStage,
  meetings = PREDICT_MEETINGS,
): boolean {
  return Boolean(getPredictRace(compact, venue, raceNumber, stage, meetings));
}
