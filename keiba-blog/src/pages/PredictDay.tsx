import { Link, useParams, useSearchParams } from "react-router-dom";
import Breadcrumb from "../component/Breadcrumb";
import MetaTags from "../component/MetaTags";
import NotFound from "./NotFound";
import PredictBets from "../component/PredictBets";
import PredictConfidence from "../component/PredictConfidence";
import PredictStageTabs from "../component/PredictStageTabs";
import PredictStatusBadge from "../component/PredictStatusBadge";
import {
  getPredictDay,
  type PredictMark,
  type PredictRace,
} from "../data/predictMeetings";
import {
  parsePredictStage,
  predictDayPath,
  venueFromSlug,
} from "../utils/predictUrl";
import { CATEGORY_CONFIG, SITE_DESCRIPTION } from "../utils/site";

const MARK_ORDER: PredictMark[] = ["◎", "〇", "▲", "△", "★"];

function RaceSummary({ race }: { race: PredictRace }) {
  return (
    <>
      <p className="mb-1 flex flex-wrap items-center gap-2">
        <PredictStatusBadge status={race.status} />
        {race.confidence != null && <PredictConfidence value={race.confidence} />}
      </p>
      <p className="font-semibold text-gray-900">
        R{race.number} {race.name}{" "}
        <span className="font-normal text-gray-600">
          {race.className} / {race.course} / {race.runners}頭
        </span>
      </p>
      <p className="mt-2 text-sm text-gray-700">
        <span className="font-medium">予想印 </span>
        {MARK_ORDER.filter((mark) => race.marks[mark]).map((mark) => (
          <span key={mark} className="mr-2">
            {mark} {race.marks[mark]}
          </span>
        ))}
      </p>
      {race.bets.length > 0 && (
        <p className="mt-1 text-sm text-gray-700">
          <span className="font-medium">買い目 </span>
          <PredictBets bets={race.bets} variant="day" />
        </p>
      )}
    </>
  );
}

export default function PredictDay() {
  const { date } = useParams<{ date: string }>();
  const [searchParams] = useSearchParams();
  const requestedStage = parsePredictStage(searchParams.get("stage"));
  const day = date ? getPredictDay(date, requestedStage) : undefined;
  const config = CATEGORY_CONFIG.predict;

  if (!date || !day) {
    return <NotFound />;
  }

  const requestedSlug = searchParams.get("venue");
  const requestedVenue = requestedSlug
    ? venueFromSlug(requestedSlug)
    : undefined;
  const activeVenue =
    requestedVenue &&
    day.meetings.some((meeting) => meeting.venue === requestedVenue)
      ? requestedVenue
      : day.meetings[0].venue;
  const meeting = day.meetings.find((item) => item.venue === activeVenue);
  const stageQuery = day.stages.length > 1 ? day.stage : undefined;

  return (
    <>
      <MetaTags
        title={`${day.label} レース予想`}
        description={`${day.label}の競馬場・レースごとの予想。${SITE_DESCRIPTION}`}
        path={predictDayPath(day.meetings[0].compactDate)}
      />
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Breadcrumb
          items={[
            { label: "ホーム", path: "/" },
            { label: config.label, path: config.path },
            { label: day.label },
          ]}
        />
        <h1 className="mb-6 text-2xl font-bold text-gray-900">{day.label}</h1>

        <PredictStageTabs
          stages={day.stages}
          activeStage={day.stage}
          hrefForStage={(stage) => predictDayPath(date, activeVenue, stage)}
        />

        <div
          role="tablist"
          aria-label="競馬場"
          className="mb-6 flex gap-2 border-b border-gray-200"
        >
          {day.meetings.map((item) => {
            const selected = item.venue === activeVenue;
            return (
              <Link
                key={item.venue}
                to={predictDayPath(date, item.venue, stageQuery)}
                role="tab"
                aria-selected={selected}
                className={`px-3 py-2 text-sm ${
                  selected
                    ? "border-b-2 border-blue-600 font-semibold text-blue-700"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {item.venue}
              </Link>
            );
          })}
        </div>

        {!meeting || meeting.races.length === 0 ? (
          <p className="text-gray-600">この日・場のレースはありません。</p>
        ) : (
          <ul className="space-y-3">
            {meeting.races.map((race) => (
              <li
                key={`${meeting.venue}-${race.number}`}
                className="border border-gray-200"
              >
                {race.detailPath ? (
                  <Link
                    to={race.detailPath}
                    className="block p-4 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600"
                  >
                    <RaceSummary race={race} />
                    <p className="mt-2 text-sm font-medium text-blue-600">
                      記事を見る →
                    </p>
                  </Link>
                ) : (
                  <div className="p-4">
                    <RaceSummary race={race} />
                    <p className="mt-2 text-sm text-gray-400">詳細記事なし</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
