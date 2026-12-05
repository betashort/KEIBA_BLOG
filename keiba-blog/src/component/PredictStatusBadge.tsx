import type { PredictStatus } from "../data/predictMeetings";

interface PredictStatusBadgeProps {
  status: PredictStatus;
}

/** 予想の時点（事前 / 直前）。開催日ページはレース名の上、詳細はタイトルの上 */
export default function PredictStatusBadge({ status }: PredictStatusBadgeProps) {
  const className =
    status === "直前"
      ? "inline-block rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800"
      : "inline-block rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700";

  return <span className={className}>{status}</span>;
}
