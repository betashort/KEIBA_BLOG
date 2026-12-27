import type { Meta, StoryObj } from "@storybook/react-vite";
import { Route, Routes } from "react-router-dom";
import PredictPost from "./PredictPost";
import { withAppLayout } from "../storybook/decorators";

/**
 * UI設計: predict/article.md — レース予想詳細 `/race-predict/{YYYYMMDD}/{venueSlug}-{number}R`
 */
const meta = {
  title: "Pages/Predict/Article",
  component: PredictPost,
  tags: ["autodocs"],
  decorators: [withAppLayout],
  parameters: {
    docs: {
      description: {
        component:
          "パンくず、予想ステータス（事前 / 直前）、確信度、印、買い目、注目馬、出馬表（全馬・印・調教・列ソート・スコアのローズ濃淡。狭い画面は見出し短縮・余白詰め・左3列固定）、本文（UI_design/predict/article.md）。",
      },
    },
  },
  render: () => (
    <Routes>
      <Route path="/race-predict/:date/:race" element={<PredictPost />} />
    </Routes>
  ),
} satisfies Meta<typeof PredictPost>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "通常",
  parameters: {
    initialEntries: ["/race-predict/20250719/kokura-11R"],
  },
};

export const BeforeStage: Story = {
  name: "事前タブ",
  parameters: {
    initialEntries: ["/race-predict/20250719/kokura-11R?stage=before"],
  },
};

export const WithoutArticleBlock: Story = {
  name: "article なし（開催データから生成）",
  parameters: {
    initialEntries: ["/race-predict/20261206/nakayama-11R"],
  },
};

export const NotFoundArticle: Story = {
  name: "記事なし（404）",
  parameters: {
    initialEntries: ["/race-predict/20250719/kyoto-11R"],
  },
};
