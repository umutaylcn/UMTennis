import { useMemo, useState } from "react";
import { useDesk } from "./desk";
import { accuracyHistory, stats } from "./filters";
import type { Result } from "./profile";
import { Icon } from "./Studio";

function Trend({ points }: { points: ReturnType<typeof accuracyHistory> }) {
  const { t } = useDesk();
  const [cursor, pointTo] = useState<number | null>(null);
  const end = points.length - 1;
  const from = points[0].time, to = points[end].time;
  const values = points.map(p => p.accuracy);
  const bottom = Math.max(0, Math.floor((Math.min(...values) - 2) / 10) * 10);
  const top = Math.min(100, Math.ceil((Math.max(...values) + 2) / 10) * 10);
  const x = (time: number) => 100 * (time - from) / (to - from);
  const y = (value: number) => 100 * (top - value) / (top - bottom);
  const path = points.map(p => x(p.time) + "," + y(p.accuracy)).join(" ");
  const i = Math.min(cursor ?? end, end);
  const p = points[i];
  const date = (time: number) => t.date(time, {}, true);
  const nearest = (time: number) => points.reduce((a, b, j) =>
    Math.abs(b.time - time) < Math.abs(points[a].time - time) ? j : a, 0);
  const detail = date(p.time) + " · " + t.pct(p.accuracy, 2);
  return (
    <div className="accuracy-trend">
      <div className="trend-caption">
        <span>{t.cumulative}</span>
        <b>{cursor === null ? "" : detail}</b>
      </div>
      <div className="plot">
        {[top, (top + bottom) / 2, bottom].map(value => (
          <span key={value} style={{ top: y(value) + "%" }}>{t.pct(value, 0)}</span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="accuracy-area" x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".32" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={"0,100 " + path + " 100,100"} fill="url(#accuracy-area)" />
          <polyline points={path} fill="none" stroke="currentColor" strokeWidth="2.5"
            strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {cursor !== null && <i style={{ left: x(p.time) + "%" }} />}
        <b className="glow-dot" style={{ top: y(p.accuracy) + "%", left: x(p.time) + "%" }} />
        <input type="range" min={from} max={to} step={86400000} value={p.time} aria-label={t.cumulative}
          aria-valuetext={detail + ", " + p.correct + " / " + p.count}
          onFocus={() => pointTo(i)} onBlur={() => pointTo(null)}
          onPointerLeave={() => pointTo(null)}
          onPointerMove={e => {
            if (e.pointerType !== "mouse" || e.buttons) return;
            const box = e.currentTarget.getBoundingClientRect();
            const time = from + (to - from) * (e.clientX - box.left) / box.width;
            pointTo(nearest(time));
          }}
          onKeyDown={e => {
            const step = ["ArrowRight", "ArrowUp"].includes(e.key) ? 1 :
              ["ArrowLeft", "ArrowDown"].includes(e.key) ? -1 : 0;
            if (step) {
              e.preventDefault();
              pointTo(Math.max(0, Math.min(i + step, end)));
            }
          }}
          onChange={e => pointTo(nearest(e.target.valueAsNumber))} />
      </div>
      <div className="trend-dates"><span>{date(from)}</span><span>{date(to)}</span></div>
    </div>
  );
}

export function Accuracy({ rows }: { rows: Result[] }) {
  const { t } = useDesk();
  const s = stats(rows);
  const points = useMemo(() => accuracyHistory(rows, t.zone), [rows, t.zone]);
  const outcomes = ["correct", "wrong", "void"] as const;
  return (
    <section className="accuracy" aria-label={t.history.accuracy}>
      <div className="hit-rate" aria-live="polite">
        <h2><Icon name="chart" />{t.history.accuracy}</h2>
        <strong data-perfect={s.accuracy === 100}>{s.count > 0 && t.percentPrefix && <em>{t.percentPrefix}</em>}{t.num(s.accuracy, 2)}{s.count > 0 && t.percentSuffix && <em>{t.percentSuffix}</em>}</strong>
        <span>{s.correct} / {s.count} {t.lang === "tr" ? "tahmin" : t.picks.toLocaleLowerCase(t.lang)}</span>
      </div>
      {points.length > 1 && <Trend points={points} key={t.zone + ":" + points.length} />}
      <div className="hit-mix">
        {outcomes.map(key => (
          <div key={key} className={key}>
            <span><i />{t.history[key]}</span>
            <b>{s[key]}</b>
          </div>
        ))}
        <div className="mix-bar" aria-hidden="true">
          {outcomes.map(key => s[key] > 0 &&
            <i className={key} key={key} style={{ flexGrow: s[key] }} />)}
        </div>
      </div>
    </section>
  );
}
