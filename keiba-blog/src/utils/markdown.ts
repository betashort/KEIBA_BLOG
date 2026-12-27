import { marked } from "marked";
import {
  PREDICT_YAML_DAYS,
  defaultPredictStage,
  type PredictMark,
  type PredictStage,
  type PredictYamlRace,
} from "../data/predictYaml";
import { parseFrontMatter } from "./frontMatter";
import {
  compactDate,
  predictRacePath,
  raceSegment,
  type PredictStageQuery,
} from "./predictUrl";
import { CATEGORY_CONFIG, type ArticleCategory } from "./site";

export type PredictArticleMark = PredictMark;

export interface PredictFeaturedHorse {
  number: number;
  name: string;
  note: string;
}

export interface PredictEntry {
  number: number;
  name: string;
  speed?: number;
  stamina?: number;
  power?: number;
  guts?: number;
  intelligence?: number;
  rating?: number;
  trainingScore?: number;
}

export interface ArticleFrontMatter {
  title: string;
  date: string;
  description?: string;
  category: ArticleCategory;
  tags?: string[];
  thumbnail?: string;
  ogImage?: string;
  noindex?: boolean;
  /** レース分析記事向け: レース名 */
  raceName?: string;
  /** レース分析記事向け: レース情報（開催日・場・距離など） */
  raceInfo?: string;
  /** レース予想詳細: 競馬場。開催日データとの紐付けに使用 */
  venue?: string;
  /** レース予想詳細: レース番号 */
  raceNumber?: number;
  /** レース予想詳細: 予想印 */
  marks?: Partial<Record<PredictArticleMark, string>>;
  /** レース予想詳細: 買い目 */
  bets?: string[];
  /** レース予想詳細: 注目馬 */
  featured?: PredictFeaturedHorse[];
  /** レース予想詳細: 出馬表 */
  entries?: PredictEntry[];
}

export interface Article {
  slug: string;
  category: ArticleCategory;
  frontMatter: ArticleFrontMatter;
  contentHtml: string;
  /** レース予想詳細の開催日（YYYY-MM-DD） */
  predictDate?: string;
  /** レース予想詳細の時点。事前 `before`、直前 `just` */
  predictStage?: PredictStage;
}

const articleModules = import.meta.glob(
  [
    "../articles/blog/**/index.md",
    "../articles/study/**/index.md",
    "../articles/analysis/**/index.md",
  ],
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
) as Record<string, string>;

function parseArticlePath(
  path: string,
): { category: ArticleCategory; slug: string } | null {
  if (path.includes("/template/")) return null;

  const match = path.match(
    /articles\/(blog|study|analysis)\/([^/]+)\/index\.md$/,
  );
  if (!match) return null;
  return { category: match[1] as ArticleCategory, slug: match[2] };
}

function extractTitleFromContent(content: string): string | undefined {
  const match = content.match(/^#\s+(.+)$/m);
  return match?.[1]?.trim();
}

function normalizeFrontMatter(
  data: Record<string, unknown>,
  category: ArticleCategory,
  slug: string,
  content: string,
): ArticleFrontMatter {
  const title =
    (typeof data.title === "string" && data.title) ||
    extractTitleFromContent(content) ||
    slug;
  const date =
    (typeof data.date === "string" && data.date) ||
    "1970-01-01";
  const rawCategory = data.category;
  const resolvedCategory =
    rawCategory === "blog" ||
    rawCategory === "study" ||
    rawCategory === "analysis" ||
    rawCategory === "predict"
      ? rawCategory
      : category;

  return {
    title,
    date,
    description:
      typeof data.description === "string" ? data.description : undefined,
    category: resolvedCategory,
    tags: Array.isArray(data.tags)
      ? data.tags.filter((t): t is string => typeof t === "string")
      : undefined,
    thumbnail:
      typeof data.thumbnail === "string" ? data.thumbnail : undefined,
    ogImage: typeof data.ogImage === "string" ? data.ogImage : undefined,
    noindex: data.noindex === true,
    raceName: typeof data.raceName === "string" ? data.raceName : undefined,
    raceInfo: typeof data.raceInfo === "string" ? data.raceInfo : undefined,
  };
}

function japaneseDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${Number(year)}年${Number(month)}月${Number(day)}日`;
}

function parseMarkHorse(
  value: string | undefined,
): { number: number; name: string } | undefined {
  if (!value) return undefined;
  const match = value.trim().match(/^(\d+)\s+(.+)$/);
  if (!match) return undefined;
  return { number: Number(match[1]), name: match[2].trim() };
}

function defaultPredictTags(venue: string, className: string): string[] {
  const tags = ["予想", venue];
  if (className && className !== venue) tags.push(className);
  return tags;
}

function featuredFromRace(race: PredictYamlRace): PredictFeaturedHorse[] | undefined {
  if (race.article?.featured && race.article.featured.length > 0) {
    return race.article.featured.map((horse) => ({
      number: horse.number,
      name: horse.name,
      note: horse.note,
    }));
  }

  const horses: PredictFeaturedHorse[] = [];
  for (const mark of ["◎", "〇"] as const) {
    const parsed = parseMarkHorse(race.marks[mark]);
    if (!parsed) continue;
    const horse = race.horses.find((item) => item.number === parsed.number);
    const parts: string[] = [];
    if (horse?.finishRank !== undefined) {
      parts.push(`着順予想 ${horse.finishRank} 位`);
    }
    if (horse?.placeProb !== undefined) {
      const pct = (horse.placeProb * 100).toFixed(1).replace(/\.0$/, "");
      parts.push(`3着以内確率 ${pct}%`);
    }
    horses.push({
      number: parsed.number,
      name: parsed.name,
      note: parts.length > 0 ? `${parts.join("。")}。` : "",
    });
  }
  return horses.length > 0 ? horses : undefined;
}

function entriesFromRace(race: PredictYamlRace): PredictEntry[] | undefined {
  if (race.horses.length === 0) return undefined;
  return race.horses.map((horse) => ({
    number: horse.number,
    name: horse.name,
    speed: horse.speed,
    stamina: horse.stamina,
    power: horse.power,
    guts: horse.guts,
    intelligence: horse.intelligence,
    rating: horse.rating,
    trainingScore: horse.trainingScore,
  }));
}

function articlesFromPredictYaml(): Article[] {
  return PREDICT_YAML_DAYS.flatMap((day) =>
    day.meetings.flatMap((meeting) =>
      meeting.races.flatMap((race) => {
        const segment = raceSegment(meeting.venue, race.number);
        if (!segment) return [];
        const marks = Object.keys(race.marks).length > 0 ? race.marks : undefined;
        const bets = race.bets.length > 0 ? race.bets : undefined;
        const featured = featuredFromRace(race);
        const entries = entriesFromRace(race);
        const body = race.article?.body?.trim() ?? "";
        return [
          {
            slug: segment,
            category: "predict" as const,
            predictDate: day.isoDate,
            predictStage: day.stage,
            contentHtml: body
              ? (marked.parse(body, { async: false }) as string)
              : "",
            frontMatter: {
              title: race.article?.title ?? `${race.name} 予想`,
              date: day.isoDate,
              description:
                race.article?.description ??
                `${japaneseDate(day.isoDate)} ${meeting.venue} R${race.number} ${race.name}のレース予想`,
              category: "predict" as const,
              tags: race.article?.tags ?? defaultPredictTags(meeting.venue, race.className),
              venue: meeting.venue,
              raceNumber: race.number,
              marks,
              bets,
              featured,
              entries,
            },
          },
        ];
      }),
    ),
  );
}

function parseArticle(path: string, raw: string): Article | null {
  const parsed = parseArticlePath(path);
  if (!parsed) return null;

  const { data, content } = parseFrontMatter(raw);
  const frontMatter = normalizeFrontMatter(
    data as Record<string, unknown>,
    parsed.category,
    parsed.slug,
    content,
  );

  return {
    slug: parsed.slug,
    category: parsed.category,
    frontMatter,
    contentHtml: marked.parse(content, { async: false }) as string,
  };
}

let cachedArticles: Article[] | null = null;
let cachedPredictArticles: Article[] | null = null;

function getAllPredictArticles(): Article[] {
  if (!cachedPredictArticles) {
    cachedPredictArticles = articlesFromPredictYaml();
  }
  return cachedPredictArticles;
}

function predictStagesForRace(compact: string, raceKey: string): PredictStage[] {
  const stages = new Set<PredictStage>();
  for (const article of getAllPredictArticles()) {
    if (!article.predictDate || !article.predictStage) continue;
    if (compactDate(article.predictDate) !== compact) continue;
    const venue = article.frontMatter.venue;
    const raceNumber = article.frontMatter.raceNumber;
    if (!venue || !raceNumber) continue;
    if (raceSegment(venue, raceNumber) !== raceKey) continue;
    stages.add(article.predictStage);
  }
  return (["before", "just"] as PredictStage[]).filter((stage) => stages.has(stage));
}

function isDefaultPredictArticle(article: Article): boolean {
  if (article.category !== "predict" || !article.predictDate || !article.predictStage) {
    return true;
  }
  const compact = compactDate(article.predictDate);
  const venue = article.frontMatter.venue;
  const raceNumber = article.frontMatter.raceNumber;
  if (!compact || !venue || !raceNumber) return true;
  const raceKey = raceSegment(venue, raceNumber);
  if (!raceKey) return true;
  return defaultPredictStage(predictStagesForRace(compact, raceKey)) === article.predictStage;
}

export function getAllArticles(): Article[] {
  if (cachedArticles) return cachedArticles;

  cachedArticles = [
    ...Object.entries(articleModules)
      .map(([path, raw]) => parseArticle(path, raw))
      .filter((article): article is Article => article !== null)
      .filter((article) => article.slug !== "template"),
    ...getAllPredictArticles().filter(isDefaultPredictArticle),
  ];

  return cachedArticles;
}

export function getArticlesByCategory(category: ArticleCategory): Article[] {
  return getAllArticles()
    .filter((article) => article.category === category)
    .sort(
      (a, b) =>
        new Date(b.frontMatter.date).getTime() -
        new Date(a.frontMatter.date).getTime(),
    );
}

export function getArticle(
  category: ArticleCategory,
  slug: string,
): Article | undefined {
  return getAllArticles().find(
    (article) => article.category === category && article.slug === slug,
  );
}

export function getArticlePath(article: Article): string {
  if (
    article.category === "predict" &&
    article.predictDate &&
    article.frontMatter.venue &&
    article.frontMatter.raceNumber
  ) {
    const compact = compactDate(article.predictDate);
    const segment = raceSegment(
      article.frontMatter.venue,
      article.frontMatter.raceNumber,
    );
    if (compact && segment) return predictRacePath(compact, segment);
  }
  return `${CATEGORY_CONFIG[article.category].path}/${article.slug}`;
}

export function getPredictArticleStages(
  compact: string,
  raceKey: string,
): PredictStage[] {
  return predictStagesForRace(compact, raceKey);
}

export function getPredictArticle(
  compact: string,
  raceKey: string,
  requestedStage?: PredictStageQuery,
): Article | undefined {
  const stages = predictStagesForRace(compact, raceKey);
  const stage =
    requestedStage && stages.includes(requestedStage)
      ? requestedStage
      : defaultPredictStage(stages);
  if (!stage) return undefined;

  return getAllPredictArticles().find((article) => {
    if (article.category !== "predict" || !article.predictDate) return false;
    if (article.predictStage !== stage) return false;
    if (compactDate(article.predictDate) !== compact) return false;
    const venue = article.frontMatter.venue;
    const raceNumber = article.frontMatter.raceNumber;
    if (!venue || !raceNumber) return false;
    return raceSegment(venue, raceNumber) === raceKey;
  });
}

const TOKYO_TIME_ZONE = "Asia/Tokyo";

function parseDateAsTokyo(dateStr: string): Date | null {
  const day = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (day) {
    const parsed = new Date(`${day[1]}-${day[2]}-${day[3]}T00:00:00+09:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(dateStr: string): string {
  const date = parseDateAsTokyo(dateStr);
  if (!date) return dateStr;
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: TOKYO_TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}
