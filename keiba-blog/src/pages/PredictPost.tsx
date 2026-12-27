import { Link, useParams, useSearchParams } from "react-router-dom";
import AdUnit from "../component/AdUnit";
import Breadcrumb from "../component/Breadcrumb";
import MetaTags from "../component/MetaTags";
import PredictBets from "../component/PredictBets";
import PredictConfidence from "../component/PredictConfidence";
import PredictEntryTable from "../component/PredictEntryTable";
import PredictStageTabs from "../component/PredictStageTabs";
import PredictStatusBadge from "../component/PredictStatusBadge";
import NotFound from "./NotFound";
import { getPredictRace, getPredictStages } from "../data/predictMeetings";
import {
  formatDate,
  getPredictArticle,
  getPredictArticleStages,
  type PredictArticleMark,
  type PredictFeaturedHorse,
} from "../utils/markdown";
import {
  displaySlashDate,
  isoDateFromCompact,
  parsePredictStage,
  predictDayPath,
  predictRacePath,
} from "../utils/predictUrl";
import {
  CATEGORY_CONFIG,
  DEFAULT_OG_IMAGE,
  SITE_DESCRIPTION,
} from "../utils/site";

const MARK_ORDER: PredictArticleMark[] = ["◎", "〇", "▲", "△", "★"];

function PredictMarks({
  marks,
  bets,
}: {
  marks?: Partial<Record<PredictArticleMark, string>>;
  bets?: string[];
}) {
  const shown = MARK_ORDER.filter((mark) => marks?.[mark]);
  if (shown.length === 0 && !bets?.length) return null;

  return (
    <>
      {shown.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl font-semibold text-gray-900">印</h2>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-gray-800">
            {shown.map((mark) => (
              <span key={mark}>
                {mark} {marks?.[mark]}
              </span>
            ))}
          </p>
        </section>
      )}
      {bets && bets.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl font-semibold text-gray-900">買い目</h2>
          <PredictBets bets={bets} />
        </section>
      )}
    </>
  );
}

function FeaturedHorses({ horses }: { horses?: PredictFeaturedHorse[] }) {
  if (!horses?.length) return null;

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-xl font-semibold text-gray-900">注目馬</h2>
      <ul className="space-y-3">
        {horses.map((horse) => (
          <li key={horse.number}>
            <p className="font-semibold text-gray-900">
              {horse.number} {horse.name}
            </p>
            {horse.note && (
              <p className="text-sm leading-relaxed text-gray-700">
                {horse.note}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function PredictPost() {
  const { date, race } = useParams<{ date: string; race: string }>();
  const [searchParams] = useSearchParams();
  const config = CATEGORY_CONFIG.predict;
  const isoDate = date ? isoDateFromCompact(date) : undefined;
  const requestedStage = parsePredictStage(searchParams.get("stage"));
  const article =
    date && race ? getPredictArticle(date, race, requestedStage) : undefined;

  if (!date || !race || !isoDate || !article) {
    return <NotFound />;
  }

  const { frontMatter, contentHtml } = article;
  const raceStages = getPredictArticleStages(date, race);
  const dayStages = getPredictStages(date);
  const activeStage = article.predictStage ?? raceStages[0];
  const stageQuery = dayStages.length > 1 ? activeStage : undefined;
  const articlePath = predictRacePath(date, race, stageQuery);
  const ogImage = frontMatter.ogImage ?? DEFAULT_OG_IMAGE;
  const dayLabel = displaySlashDate(isoDate);
  const predictRace =
    frontMatter.venue && frontMatter.raceNumber
      ? getPredictRace(
          date,
          frontMatter.venue,
          frontMatter.raceNumber,
          activeStage,
        )
      : undefined;

  return (
    <>
      <MetaTags
        title={frontMatter.title}
        description={frontMatter.description ?? SITE_DESCRIPTION}
        ogType="article"
        ogImage={ogImage}
        path={articlePath}
        noindex={frontMatter.noindex}
      />
      <article className="mx-auto max-w-3xl px-4 py-8">
        <Breadcrumb
          items={[
            { label: "ホーム", path: "/" },
            { label: config.label, path: config.path },
            {
              label: dayLabel,
              path: predictDayPath(date, frontMatter.venue, stageQuery),
            },
            { label: frontMatter.title },
          ]}
        />
        {activeStage && (
          <PredictStageTabs
            stages={dayStages}
            activeStage={activeStage}
            hrefForStage={(stage) => predictRacePath(date, race, stage)}
            isStageAvailable={(stage) => raceStages.includes(stage)}
          />
        )}
        <header className="mb-6 border-b border-gray-200 pb-4">
          {predictRace && (
            <p className="mb-1 flex flex-wrap items-center gap-2">
              <PredictStatusBadge status={predictRace.status} />
              {predictRace.confidence != null && (
                <PredictConfidence value={predictRace.confidence} />
              )}
            </p>
          )}
          <h1 className="text-2xl font-bold text-gray-900">
            {frontMatter.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-500">
            <time dateTime={frontMatter.date}>
              {formatDate(frontMatter.date)}
            </time>
            <span>·</span>
            <Link to={config.path} className="text-blue-600 hover:underline">
              {config.label}
            </Link>
          </div>
          {frontMatter.tags && frontMatter.tags.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1">
              {frontMatter.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
                >
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </header>
        <AdUnit />
        <PredictMarks marks={frontMatter.marks} bets={frontMatter.bets} />
        <FeaturedHorses horses={frontMatter.featured} />
        <PredictEntryTable
          entries={frontMatter.entries}
          marks={frontMatter.marks}
        />
        {contentHtml.trim() ? (
          <div
            className="article-body prose prose-gray max-w-none"
            dangerouslySetInnerHTML={{ __html: contentHtml }}
          />
        ) : null}
      </article>
    </>
  );
}
