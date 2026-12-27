import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Match } from "./MatchDashboard";
import {
  day,
  emptyFilter,
  filterMatches,
  filterOptions,
  stats,
  toggleOption,
  type Filter,
} from "./filters";
import { resultSections, sideStats, fullName, type Result } from "./profile";
import { Favorite, useDesk } from "./desk";
import { Icon } from "./Studio";
import { Accuracy } from "./Accuracy";
import { ConfidenceRange } from "./Range";
import { menuScrollRef } from "./menuScroll";

type Controls = { value: Filter; change: Dispatch<SetStateAction<Filter>> };
type FilterMenu = "tournament" | "surface" | "round" | "confidence" | "result";
function Choices({
  open,
  toggle,
  title,
  options,
  selected,
  label,
  choose,
}: {
  open: boolean;
  toggle: () => void;
  title: string;
  options: string[];
  selected: string[];
  label: (s: string) => string;
  choose: (v: string) => void;
}) {
  return (
    <details className="choice" open={open}>
      <summary
        aria-disabled={!options.length && !selected.length}
        onClick={(e) => {
          e.preventDefault();
          if (options.length || selected.length) toggle();
        }}
      >
        {title}
        {selected.length > 0 && <b>{selected.length}</b>}
        <i />
      </summary>
      <div ref={menuScrollRef}>
        {Array.from(new Set([...options, ...selected])).map((v) => (
          <button
            key={v}
            aria-pressed={selected.includes(v)}
            onClick={() => choose(v)}
          >
            <span>{label(v)}</span>
            {selected.includes(v) && "✓"}
          </button>
        ))}
      </div>
    </details>
  );
}
export function Filters({
  items,
  value: f,
  change,
  results = false,
}: { items: (Match | Result)[]; results?: boolean } & Controls) {
  const { t, keys } = useDesk(),
    h = t.history;
  const holder = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState<FilterMenu | null>(null);
  const control = (name: FilterMenu) => ({
    open: menu === name,
    toggle: () => setMenu(current => current === name ? null : name),
  });
  useEffect(() => {
    if (menu && window.matchMedia("(max-width: 760px)").matches) {
      holder.current?.querySelector(".choice[open] > div, .confidence-range-popover")
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [menu]);
  useEffect(() => {
    if (!expanded && !menu) return;
    function dismiss(event: Event) {
      const target = event.target;
      const filters = holder.current;
      if (!filters || !(target instanceof Element)) return;
      if (filters.contains(target) && target.closest(".choice[open], .confidence-range-field.is-open")) return;
      setMenu(null);
      // Collapse after the tap lands so the content below doesn't move under the finger.
      if (event.type === "click" && (!filters.contains(target) || target.closest("label"))) {
        setExpanded(false);
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (menu) {
        holder.current?.querySelector<HTMLElement>(
          ".choice[open] summary, .confidence-range-field.is-open > button"
        )?.focus({ preventScroll: true });
        setMenu(null);
      } else {
        holder.current?.querySelector<HTMLButtonElement>(".facet-toggle")?.focus();
        setExpanded(false);
      }
    }
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("click", dismiss, true);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("click", dismiss, true);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded, menu]);
  const options = filterOptions(items, f, keys);
  const patch = (part: Partial<Filter>) => change({ ...f, ...part });
  const verdict = (v: string) => h[v as "correct" | "wrong" | "void"];
  const chips: [string, Partial<Filter>][] = [];
  if (f.query) chips.push([f.query, { query: "" }]);
  for (const v of f.tournaments)
    chips.push([v, { tournaments: toggleOption(f.tournaments, v) }]);
  if (f.surface) chips.push([t.label(f.surface), { surface: "" }]);
  for (const v of f.rounds)
    chips.push([t.label(v), { rounds: toggleOption(f.rounds, v) }]);
  if (f.low !== 50 || f.high !== 100)
    chips.push([f.low + "–" + f.high + "%", { low: 50, high: 100 }]);
  if (f.result) chips.push([verdict(f.result), { result: "" }]);
  if (f.favorites) chips.push([t.favorites, { favorites: false }]);
  return (
    <div className="facet-wrap">
      <div className="facets" ref={holder} data-expanded={expanded}>
        <label>
          <Icon name="search" />
          <input
            type="search"
            value={f.query}
            onChange={(e) => patch({ query: e.target.value })}
            placeholder={h.search}
            aria-label={h.search}
          />
        </label>
        <button
          type="button"
          className="facet-toggle"
          aria-label={t.filters}
          aria-expanded={expanded}
          onClick={() => setExpanded(open => !open)}
        >
          <Icon name="filters" />{t.filters}
        </button>
        <Choices
          {...control("tournament")}
          title={h.tournament}
          selected={f.tournaments}
          options={options.tournaments}
          label={(v) => v}
          choose={(v) => patch({ tournaments: toggleOption(f.tournaments, v) })}
        />
        <Choices
          {...control("surface")}
          title={t.elo.surface}
          selected={f.surface ? [f.surface] : []}
          options={options.surfaces}
          label={t.label}
          choose={(v) => {
            patch({ surface: f.surface === v ? "" : v });
            setMenu(null);
          }}
        />
        <Choices
          {...control("round")}
          title={h.round}
          selected={f.rounds}
          options={options.rounds}
          label={t.label}
          choose={(v) => patch({ rounds: toggleOption(f.rounds, v) })}
        />
        <ConfidenceRange
          {...control("confidence")}
          label={h.confidence}
          value={[f.low, f.high]}
          onChange={([low, high]) => patch({ low, high })}
        />
        {results && (
          <Choices
            {...control("result")}
            title={h.result}
            selected={f.result ? [f.result] : []}
            options={options.results}
            label={verdict}
            choose={(v) => {
              patch({ result: f.result === v ? "" : v });
              setMenu(null);
            }}
          />
        )}
        {(keys.length > 0 || f.favorites) && (
          <button
            className="only-fav"
            aria-pressed={f.favorites}
            title={t.favorites}
            aria-label={t.favorites}
            onClick={() => patch({ favorites: !f.favorites })}
          >
            <Icon name="star" />
          </button>
        )}
      </div>
      {!!chips.length && (
        <div className="chosen">
          <span>
            {options.count} / {items.length} {h.shown}
          </span>
          {chips.map(([name, part], i) => (
            <button key={i} onClick={() => patch(part)}>
              {name} ×
            </button>
          ))}
          <button onClick={() => change(emptyFilter)}>{h.clear}</button>
        </div>
      )}
    </div>
  );
}
export function DayRail({
  days,
  active,
  pick,
}: {
  days: string[];
  active: string;
  pick: (s: string) => void;
}) {
  const { t } = useDesk();
  return (
    <div className="dayrail">
      {["", ...days].map((d) => (
        <button key={d} onClick={() => pick(d)} aria-pressed={active === d}>
          {!d ? (
            t.all
          ) : d === "tba" ? (
            t.noTime
          ) : (
            <>
              <b>
                {t.date(
                  d,
                  { weekday: "short", day: undefined, month: undefined },
                  true,
                )}
              </b>
              {t.date(d, {}, true)}
            </>
          )}
        </button>
      ))}
    </div>
  );
}
export function schedule(matches: Match[], zone: string, selected: string) {
  const days = [...new Set(matches.map((m) => day(m, zone)))].sort();
  const active = days.includes(selected) ? selected : "";
  return {
    active,
    days,
    items: active ? matches.filter((m) => day(m, zone) === active) : matches,
  };
}
export function Track({
  rows,
  onOpen,
}: {
  rows: Result[];
  onOpen?: () => void;
}) {
  const { t } = useDesk();
  const s = stats(rows);
  return (
    <section className="track">
      <div className="track-ring">
        <svg viewBox="0 0 110 110" aria-hidden="true">
          <circle cx="55" cy="55" r="50" />
          <circle
            pathLength="100"
            cx="55"
            cy="55"
            r="50"
            strokeDasharray={(s.accuracy ?? 0) + " 100"}
          />
        </svg>
        <strong>{t.pct(s.accuracy, 2)}</strong>
        <small>{t.history.accuracy}</small>
      </div>
      <div>
        <h2>
          {t.track}
          {onOpen && (
            <button onClick={onOpen}>
              {t.results}
              <Icon name="right" />
            </button>
          )}
        </h2>
        <p>
          {s.correct} / {s.count} {t.lang === "tr" ? "tahmin" : t.picks.toLocaleLowerCase(t.lang)}
        </p>
        <div className="distribution">
          {(["correct", "wrong", "void"] as const).map((v) => (
            <span key={v} className={v}>
              <i />
              {t.history[v]} <b>{s[v]}</b>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function ScoreRow({ row }: { row: Result }) {
  const { t, liked, open } = useDesk(),
    { players, verdict } = sideStats(row);
  return (
    <button
      className="score-row"
      data-fav={players.some((p) => liked(fullName(row, p.name)))}
      onClick={() => open({ kind: "result", row })}
    >
      <span className="when">
        {t.date(row.start_time_utc)}
        <small>
          {t.date(row.start_time_utc, {
            day: undefined,
            month: undefined,
            hour: "2-digit",
            minute: "2-digit",
          })}
        </small>
      </span>
      <span
        className="round-tag"
        title={row.round_verified_after_match ? t.verified : undefined}
      >
        {t.label(row.round)}
        {row.round_verified_after_match && "*"}
      </span>
      <span className="pair">
        {players.map((p) => (
          <span key={p.side} className={p.won ? "won" : ""}>
            <strong>
              {fullName(row, p.name)}{" "}
              <Favorite name={fullName(row, p.name)} mark />
            </strong>
            <b
              className={p.predicted ? "pick" : ""}
              title={p.predicted ? t.match.ourPick : t.match.prediction}
            >
              {t.pct(p.probability * 100)}
            </b>
            <em>{p.sets ?? "–"}</em>
          </span>
        ))}
      </span>
      <span className={"outcome " + verdict} title={t.history[verdict]}>
        <i>{verdict === "void" ? "DQ" : verdict === "correct" ? "✓" : "×"}</i>
        <span>{t.history[verdict]}</span>
        {row.match_status === "retirement" && <small>RET</small>}
      </span>
      <Icon name="right" />
    </button>
  );
}

export function PreviousMatches({
  matches,
  status,
  onRetry,
  value,
  change,
  closed,
  setClosed,
}: {
  closed: string[];
  setClosed: (v: string[]) => void;
  matches: Result[];
  status: "loading" | "ready" | "error";
  onRetry: () => void;
} & Controls) {
  const { t, keys } = useDesk();

  const filtered = useMemo(
    () => filterMatches(matches, value, keys),
    [matches, value, keys],
  );
  const sections = resultSections(filtered);
  return (
    <section className="result-desk">
      <div className="center-line">
        <h1>{t.results}</h1>
        <p className="schedule-note">{t.match.previousIntro}</p>
      </div>
      {status === "ready" && <Accuracy rows={filtered} />}
      <Filters items={matches} value={value} change={change} results />
      {status === "loading" ? (
        <p className="message-card">{t.match.loading}</p>
      ) : status === "error" ? (
        <button className="message-card" onClick={onRetry}>
          {t.match.failed} · {t.elo.retry}
        </button>
      ) : !sections.length ? (
        <p className="message-card">
          {matches.length ? t.history.none : t.match.noPrevious}
        </p>
      ) : (
        <>
          {filtered.some((r) => r.round_verified_after_match) && (
            <p className="round-note">* {t.verified}</p>
          )}
          {sections.map((g) => (
            <section className="score-group" key={g.key}>
              <button
                className="score-header"
                aria-expanded={!closed.includes(g.key)}
                onClick={() => setClosed(toggleOption(closed, g.key))}
              >
                <span className={"surface-tag " + g.surface.toLowerCase()}>
                  <Icon name="court" />
                  {t.label(g.surface)}
                </span>
                <strong>{g.title}</strong>{" "}
                <small>
                  {g.year} · {g.data.length}
                </small>
                <Icon name="right" />
              </button>
              {!closed.includes(g.key) && (
                <>
                  <div className="score-columns">
                    <span />
                    <span>{t.history.round}</span>
                    <span>
                      <b>{t.elo.player}</b>
                      <b>{t.modelTab}</b>
                      <b>{t.sets}</b>
                    </span>
                    <span>{t.history.result}</span>
                  </div>
                  {g.data.map((m) => (
                    <ScoreRow key={m.match_id} row={m} />
                  ))}
                </>
              )}
            </section>
          ))}
        </>
      )}
    </section>
  );
}
