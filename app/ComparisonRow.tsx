import { useDesk } from "./desk";
import { formatMatchStat } from "./match-stat-display";
export function ComparisonRow({
  label,
  left,
  right,
  suffix = "",
  lowerIsBetter = false,
  decimals,
}: {
  label: string;
  left: number | null;
  right: number | null;
  suffix?: string;
  lowerIsBetter?: boolean;
  decimals?: number;
}) {
  const { t } = useDesk();
  const display = (value: number | null) =>
    decimals == null || value == null || !Number.isFinite(value)
      ? formatMatchStat(value, suffix, decimals)
      : suffix === "%" ? t.pct(value, decimals) : t.num(value, decimals) + suffix;
  const tones = (() => {
    if (left == null || right == null) return ["missing", "missing"];
    if (left === right) return ["even", "even"];
    const leftIsBetter = lowerIsBetter ? left < right : left > right;
    return leftIsBetter ? ["better", "worse"] : ["worse", "better"];
  })();
  const max = suffix === "%" ? 100 : Math.max(left ?? 0, right ?? 0, 1);
  function number(value: number | null, tone: string) {
    return (
      <b className={tone}>
        {display(value)}
        {value != null && (
          <span>
            <i style={{ width: Math.min(100, (value / max) * 100) + "%" }} />
          </span>
        )}
      </b>
    );
  }
  return (
    <div className="comparison-row">
      {number(left, tones[0])}
      <div className="metric-label">{label}</div>
      {number(right, tones[1])}
    </div>
  );
}
