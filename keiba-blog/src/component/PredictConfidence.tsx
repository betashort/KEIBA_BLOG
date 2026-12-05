interface PredictConfidenceProps {
  value: number;
}

function formatPredictConfidence(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** レース予想の確信度（0〜1 を百分率で表示） */
export default function PredictConfidence({ value }: PredictConfidenceProps) {
  const label = formatPredictConfidence(value);

  return (
    <span className="inline-block rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-800">
      確信度 {label}
    </span>
  );
}
