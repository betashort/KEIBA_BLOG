const BET_TYPES = [
  "単勝",
  "複勝",
  "枠連",
  "馬連",
  "馬単",
  "ワイド",
  "3連複",
  "3連単",
] as const;

/** 開催日カードではこの券種だけ、各1本 */
const DAY_BET_TYPES = ["単勝", "ワイド", "3連複", "3連単"] as const;

function canonicalBetType(type: string): string {
  if (type === "三連複") return "3連複";
  if (type === "三連単") return "3連単";
  return type;
}

export interface PredictBetGroup {
  type: string;
  picks: string[];
}

function groupPredictBets(bets: string[]): PredictBetGroup[] {
  const groups = new Map<string, string[]>();
  const extras: string[] = [];

  for (const bet of bets) {
    const trimmed = bet.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^(\S+)\s+(.+)$/);
    if (!match) {
      extras.push(trimmed);
      continue;
    }
    const type = canonicalBetType(match[1]);
    const pick = match[2];
    const list = groups.get(type);
    if (list) list.push(pick);
    else groups.set(type, [pick]);
  }

  const ordered: PredictBetGroup[] = [];
  for (const type of BET_TYPES) {
    const picks = groups.get(type);
    if (picks?.length) {
      ordered.push({ type, picks });
      groups.delete(type);
    }
  }
  for (const [type, picks] of groups) {
    ordered.push({ type, picks });
  }
  if (extras.length > 0) {
    ordered.push({ type: "その他", picks: extras });
  }
  return ordered;
}

function summarizeDayBets(bets: string[]): PredictBetGroup[] {
  const byType = new Map(
    groupPredictBets(bets).map((group) => [group.type, group.picks]),
  );
  return DAY_BET_TYPES.flatMap((type) => {
    const pick = byType.get(type)?.[0];
    return pick ? [{ type, picks: [pick] }] : [];
  });
}

export default function PredictBets({
  bets,
  variant = "all",
}: {
  bets: string[];
  variant?: "all" | "day";
}) {
  const groups =
    variant === "day" ? summarizeDayBets(bets) : groupPredictBets(bets);
  if (groups.length === 0) return null;

  if (variant === "day") {
    return (
      <span className="inline-flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        {groups.map((group) => (
          <span key={group.type} className="inline-flex items-baseline gap-1">
            <span className="text-gray-500">{group.type}</span>
            <span className="font-mono text-xs tabular-nums text-gray-800">
              {group.picks[0]}
            </span>
          </span>
        ))}
      </span>
    );
  }

  return (
    <ul className="space-y-1.5">
      {groups.map((group) => (
        <li key={group.type} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="w-14 shrink-0 font-medium text-gray-700">{group.type}</span>
          <span className="flex min-w-0 flex-wrap gap-1">
            {group.picks.map((pick) => (
              <span
                key={`${group.type}-${pick}`}
                className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs tabular-nums text-gray-800"
              >
                {pick}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
