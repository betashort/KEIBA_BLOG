import { marked } from "marked";
import {
  PREDICT_YAML_DAYS,
  type PredictMark,
} from "../data/predictYaml";
import { parseFrontMatter } from "./frontMatter";
import {
  compactDate,
  predictRacePath,
  raceSegment,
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
  speed: number;
  stamina: number;
  power: number;
  guts: number;
  intelligence: number;
  rating: number;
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
  /** レース予想（注目レース）向け: 競馬場。開催日データとの紐付けに使用 */
  venue?: string;
  /** レース予想（注目レース）向け: レース番号 */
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

function articlesFromPredictYaml(): Article[] {
  return PREDICT_YAML_DAYS.flatMap((day) =>
    day.meetings.flatMap((meeting) =>
      meeting.races.flatMap((race) => {
        if (!race.article) return [];
        const segment = raceSegment(meeting.venue, race.number);
        if (!segment) return [];
        const marks = Object.keys(race.marks).length > 0 ? race.marks : undefined;
        const bets = race.bets.length > 0 ? race.bets : undefined;
        const featured = race.article.featured?.map((horse) => ({
          number: horse.number,
          name: horse.name,
          note: horse.note,
        }));
        const entries = race.horses.flatMap((horse) => {
          if (
            horse.speed === undefined ||
            horse.stamina === undefined ||
            horse.power === undefined ||
            horse.guts === undefined ||
            horse.intelligence === undefined ||
            horse.rating === undefined
          ) {
            return [];
          }
          return [
            {
              number: horse.number,
              name: horse.name,
              speed: horse.speed,
              stamina: horse.stamina,
              power: horse.power,
              guts: horse.guts,
              intelligence: horse.intelligence,
              rating: horse.rating,
            },
          ];
        });
        return [
          {
            slug: segment,
            category: "predict" as const,
            predictDate: day.isoDate,
            contentHtml: marked.parse(race.article.body, {
              async: false,
            }) as string,
            frontMatter: {
              title: race.article.title,
              date: day.isoDate,
              description: race.article.description,
              category: "predict" as const,
              tags: race.article.tags,
              venue: meeting.venue,
              raceNumber: race.number,
              marks,
              bets,
              featured: featured && featured.length > 0 ? featured : undefined,
              entries: entries.length > 0 ? entries : undefined,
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

export function getAllArticles(): Article[] {
  if (cachedArticles) return cachedArticles;

  cachedArticles = [
    ...Object.entries(articleModules)
      .map(([path, raw]) => parseArticle(path, raw))
      .filter((article): article is Article => article !== null)
      .filter((article) => article.slug !== "template"),
    ...articlesFromPredictYaml(),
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

export function getPredictArticle(
  compact: string,
  raceKey: string,
): Article | undefined {
  return getAllArticles().find((article) => {
    if (article.category !== "predict" || !article.predictDate) return false;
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
