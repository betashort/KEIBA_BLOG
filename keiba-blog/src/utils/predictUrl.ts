/** 競馬場の表示名と URL 用英名。アーキテクチャ設計書「レース予想の URL」と対応する */
export const VENUE_SLUGS: Record<string, string> = {
  札幌: "sapporo",
  函館: "hakodate",
  福島: "fukushima",
  新潟: "niigata",
  東京: "tokyo",
  中山: "nakayama",
  中京: "chukyo",
  京都: "kyoto",
  阪神: "hanshin",
  小倉: "kokura",
};

const VENUE_FROM_SLUG: Record<string, string> = Object.fromEntries(
  Object.entries(VENUE_SLUGS).map(([venue, slug]) => [slug, venue]),
);

export function venueSlug(venue: string): string | undefined {
  return VENUE_SLUGS[venue];
}

/** URL 用英名から競馬場の表示名へ戻す */
export function venueFromSlug(slug: string): string | undefined {
  return VENUE_FROM_SLUG[slug];
}

/** `YYYY-MM-DD` を URL 用の `YYYYMMDD` にする */
export function compactDate(isoDate: string): string | undefined {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  return `${match[1]}${match[2]}${match[3]}`;
}

/** `YYYYMMDD` を `YYYY-MM-DD` にする */
export function isoDateFromCompact(compact: string): string | undefined {
  const match = compact.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!match) return undefined;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** 一覧カード・見出し用。`2026/10/25` */
export function displaySlashDate(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${match[1]}/${match[2]}/${match[3]}`;
}

export function raceSegment(venue: string, raceNumber: number): string | undefined {
  const slug = venueSlug(venue);
  if (!slug) return undefined;
  return `${slug}-${raceNumber}R`;
}

export type PredictStageQuery = "before" | "just";

export function parsePredictStage(
  value: string | null | undefined,
): PredictStageQuery | undefined {
  if (value === "before" || value === "just") return value;
  return undefined;
}

function withPredictQuery(
  path: string,
  query: { venue?: string; stage?: PredictStageQuery },
): string {
  const params = new URLSearchParams();
  if (query.venue) params.set("venue", query.venue);
  if (query.stage) params.set("stage", query.stage);
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

/** 開催日ページ。`venue` は `?venue={slug}`、事前・直前の両方があるときは `?stage={before|just}` */
export function predictDayPath(
  compact: string,
  venue?: string,
  stage?: PredictStageQuery,
): string {
  const slug = venue ? venueSlug(venue) : undefined;
  return withPredictQuery(`/race-predict/${compact}`, { venue: slug, stage });
}

export function predictRacePath(
  compact: string,
  segment: string,
  stage?: PredictStageQuery,
): string {
  return withPredictQuery(`/race-predict/${compact}/${segment}`, { stage });
}
