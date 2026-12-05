import type { Meta, StoryObj } from "@storybook/react-vite";
import PredictConfidence from "./PredictConfidence";

/**
 * UI設計: predict/day.md / article.md — レースの予想確信度
 */
const meta = {
  title: "Common/PredictConfidence",
  component: PredictConfidence,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "YAML の confidence（0〜1）を百分率で表示する（UI_design/predict/day.md）。",
      },
    },
  },
} satisfies Meta<typeof PredictConfidence>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "確信度 72%",
  args: {
    value: 0.72,
  },
};

export const Low: Story = {
  name: "確信度 28%",
  args: {
    value: 0.28,
  },
};
