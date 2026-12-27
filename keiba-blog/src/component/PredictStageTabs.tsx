import { Link } from "react-router-dom";
import {
  PREDICT_STAGE_LABEL,
  type PredictStage,
} from "../data/predictYaml";

interface PredictStageTabsProps {
  stages: PredictStage[];
  activeStage: PredictStage;
  hrefForStage: (stage: PredictStage) => string;
  /** その時点に対象レースが無いときはタブを出さない */
  isStageAvailable?: (stage: PredictStage) => boolean;
}

/** 事前・直前の両方があるときだけ出す。片方だけの日は表示しない */
export default function PredictStageTabs({
  stages,
  activeStage,
  hrefForStage,
  isStageAvailable,
}: PredictStageTabsProps) {
  if (stages.length < 2) return null;

  return (
    <div
      role="tablist"
      aria-label="予想の時点"
      className="mb-4 flex gap-2 border-b border-gray-200"
    >
      {stages.map((stage) => {
        const selected = stage === activeStage;
        const available = isStageAvailable ? isStageAvailable(stage) : true;
        const label = PREDICT_STAGE_LABEL[stage];
        const className = `px-3 py-2 text-sm ${
          selected
            ? "border-b-2 border-blue-600 font-semibold text-blue-700"
            : available
              ? "text-gray-600 hover:text-gray-900"
              : "cursor-not-allowed text-gray-300"
        }`;

        if (!available) {
          return (
            <span
              key={stage}
              role="tab"
              aria-selected={selected}
              aria-disabled="true"
              className={className}
            >
              {label}
            </span>
          );
        }

        return (
          <Link
            key={stage}
            to={hrefForStage(stage)}
            role="tab"
            aria-selected={selected}
            className={className}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}
