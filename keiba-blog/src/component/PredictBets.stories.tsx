import type { Meta, StoryObj } from "@storybook/react-vite";
import PredictBets from "./PredictBets";

/**
 * UI設計: predict/article.md / day.md — 詳細は券種ごとに行分け、開催日は1行サマリ
 */
const meta = {
  title: "Common/PredictBets",
  component: PredictBets,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "詳細は券種ごとに行分け。開催日は単勝・ワイド・3連複・3連単を各1本、1行で表示する。",
      },
    },
  },
} satisfies Meta<typeof PredictBets>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "券種が複数",
  args: {
    bets: [
      "単勝 16",
      "単勝 13",
      "単勝 11",
      "馬連 13-16",
      "馬連 11-13",
      "ワイド 11-13",
      "3連複 11-13-16",
      "3連単 16-11-13",
      "3連単 16-13-11",
    ],
  },
};

export const WinOnly: Story = {
  name: "単勝のみ",
  args: {
    bets: ["単勝 6"],
  },
};

export const DaySummary: Story = {
  name: "開催日（各券種1本）",
  args: {
    variant: "day",
    bets: [
      "単勝 16",
      "単勝 13",
      "馬連 13-16",
      "ワイド 11-13",
      "ワイド 11-16",
      "3連複 11-13-16",
      "3連複 5-11-13",
      "3連単 16-11-13",
      "3連単 16-13-11",
    ],
  },
};
