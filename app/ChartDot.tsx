import { useId } from "react";

// The core stays on the data point. Only the light around it fades.
export function ChartDot({ x, y, radius = 5 }: { x: number; y: number; radius?: number }) {
  const id = useId();
  return (
    <>
      <defs>
        <radialGradient id={id}>
          <stop stopColor="var(--accent)" stopOpacity=".64" />
          <stop offset=".26" stopColor="var(--accent)" stopOpacity=".4" />
          <stop offset=".6" stopColor="var(--accent)" stopOpacity=".12" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="chart-light" cx={x} cy={y} r={radius * 4}
        style={{ fill: `url(#${id})`, stroke: "none" }} pointerEvents="none" />
      <circle cx={x} cy={y} r={radius} style={{ stroke: "none" }} />
    </>
  );
}
