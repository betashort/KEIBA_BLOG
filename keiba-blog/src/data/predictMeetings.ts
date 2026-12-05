/** レース予想一覧。開催データは `src/articles/predict/{YYYY}/{MM}/{YYYY-MM-DD}.yaml` */

import {
  PREDICT_YAML_DAYS,
  predictDetailPath,
  type PredictMark,
  type PredictStatus,
} from "./predictYaml";
import { compactDate, displaySlashDate } from "../utils/predictUrl";

export type { PredictMark, PredictStatus };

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
  venue: string;
  races: PredictRace[];
}

export interface PredictDaySummary {
  isoDate: string;
  compactDate: string;
  label: string;
  venues: string[];
}

function loadMeetings(): PredictMeeting[] {
  return PREDICT_YAML_DAYS.flatMap((day) => {
    const compact = compactDate(day.isoDate);
    if (!compact) return [];
    const year = Number(day.isoDate.slice(0, 4));
    const label = displaySlashDate(day.isoDate);
    return day.meetings.map((meeting) => ({
      year,
      isoDate: day.isoDate,
      compactDate: compact,
      label,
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
        detailPath: predictDetailPath(day.isoDate, meeting.venue, race.number),
      })),
    }));
  }).sort((a, b) => b.compactDate.localeCompare(a.compactDate));
}

export const PREDICT_MEETINGS: PredictMeeting[] = loadMeetings();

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
      });
      continue;
    }
    if (!existing.venues.includes(meeting.venue)) {
      existing.venues.push(meeting.venue);
    }
  }
  return [...byDate.values()].sort((a, b) =>
    b.compactDate.localeCompare(a.compactDate),
  );
}

export function getPredictDay(
  compact: string,
  meetings = PREDICT_MEETINGS,
): { label: string; isoDate: string; meetings: PredictMeeting[] } | undefined {
  const dayMeetings = meetings.filter(
    (meeting) => meeting.compactDate === compact,
  );
  if (dayMeetings.length === 0) return undefined;
  return {
    label: dayMeetings[0].label,
    isoDate: dayMeetings[0].isoDate,
    meetings: dayMeetings,
  };
}

export function getPredictRace(
  compact: string,
  venue: string,
  raceNumber: number,
  meetings = PREDICT_MEETINGS,
): PredictRace | undefined {
  const day = getPredictDay(compact, meetings);
  const meeting = day?.meetings.find((item) => item.venue === venue);
  return meeting?.races.find((race) => race.number === raceNumber);
}
