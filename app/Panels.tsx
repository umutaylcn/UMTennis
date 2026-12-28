import { useEffect, useMemo, useRef, useState } from "react";
import { useSwipe } from "./swipe";
import { menuScrollRef } from "./menuScroll";
import { History, useArchive } from "./EloArchive";
import { Favorite, useDesk, type Panel } from "./desk";
import { Icon } from "./Studio";
import { ComparisonRow } from "./ComparisonRow";
import { historyFor } from "./feeds";
import { matchesSearch } from "./search";
import { identity } from "./filters";
import {
  playerKey,
  playerRatings,
  playerMatches,
  filterHistory,
  historySurfaces,
  tournaments,
  performance,
  record,
  metrics,
  matchSeason,
  resultDetails,
  fullName,
  type Snapshot,
  type PlayerMatch,
  type Result,
} from "./profile";
import type { Copy } from "./labels";

export function Overlay({ panel, depth }: { panel: Panel; depth: number }) {
  const { t, close } = useDesk(),
    ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>("input[type=search]")?.focus();
    const outside = (e: MouseEvent) => {
      if (e.target === dialog) dialog.requestClose();
    };
    dialog.addEventListener("click", outside);
    return () => {
      dialog.removeEventListener("click", outside);
      dialog.close();
    };
  }, []);
  const title =
    panel.kind === "player"
      ? t.player
      : panel.kind === "library"
        ? t.saved
        : panel.kind === "search"
          ? t.elo.search
          : t.resultStats;
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={"desk-panel " + panel.kind}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="panel-inner">
        <header>
          <button onClick={close}>
            <Icon name="left" />
            {depth ? t.back : title}
          </button>
          {panel.kind === "player" && (
            <button
              className="pin-name"
              onClick={() => ref.current?.scrollTo({ top: 0 })}
            >
              {panel.name}
            </button>
          )}
          <button onClick={close} aria-label={t.close}>
            <Icon name="close" />
          </button>
        </header>
        {panel.kind === "player" ? (
          <Player name={panel.name} />
        ) : panel.kind === "result" ? (
          <Detail row={panel.row} />
        ) : panel.kind === "score" ? (
          <Box name={panel.name} m={panel.match} />
        ) : panel.kind === "library" ? (
          <Library />
        ) : (
          <Finder />
        )}
      </div>
    </dialog>
  );
}
function Library() {
  const { t, saved, save, replay, favorites, player } = useDesk();
  return (
    <div className="drawer">
      <h2>{t.favorites}</h2>
      {favorites.map((n) => (
        <div key={n}>
          <button onClick={() => player(n)}>{n}</button>
          <Favorite name={n} />
        </div>
      ))}
      {!favorites.length && <p>{t.empty}</p>}
      <h2>{t.saved}</h2>
      {saved.map((m) => (
        <div key={identity(m)}>
          <button onClick={() => replay(m)}>
            {m.p1_name} · {m.p2_name}
            <small>
              {m.tournament_name} ·{" "}
              {"p1_season" in m ? t.show.badge : t.start(m)}
            </small>
          </button>
          <button onClick={() => save(m)} aria-label={t.remove}>
            <Icon name="close" />
          </button>
        </div>
      ))}
      {!saved.length && <p>{t.empty}</p>}
    </div>
  );
}
function Finder() {
  const { t, player, previous } = useDesk(),
    { data, failed, retry } = useArchive();
  const [q, input] = useState("");
  const players = [
    ...new Set([
      ...(data?.current ?? []).map((r) => r[0]),
      ...(data?.peaks.Overall ?? []).map((r) => r[0]),
      ...previous.flatMap((m) => [
        fullName(m, m.p1_name),
        fullName(m, m.p2_name),
      ]),
      ...Object.values(data?.seasons ?? {}).flatMap((list) =>
        list.map((r) => r[0]),
      ),
    ]),
  ];
  const filtered = players
    .filter((n) => matchesSearch(q, [n]))
    .sort(
      (a, b) =>
        Number(playerKey(b).includes(playerKey(q))) -
        Number(playerKey(a).includes(playerKey(q))),
    );
  return (
    <div className="drawer">
      <input
        aria-label={t.elo.search}
        type="search"
        placeholder={t.elo.search}
        value={q}
        onChange={(e) => input(e.target.value)}
      />
      {failed && <button onClick={retry}>{t.elo.retry}</button>}
      {!filtered.length && <p>{data ? t.elo.empty : t.elo.pending}</p>}
      {filtered.slice(0, 40).map((n) => (
        <div key={n}>
          <button onClick={() => player(n)}>{n}</button>
          <Favorite name={n} />
        </div>
      ))}
    </div>
  );
}
function useHistory(name: string) {
  const { revision } = useDesk();
  const [index, set] = useState<Snapshot | null>(null);
  const [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    historyFor(playerKey(name), ctrl.signal)
      .then(rows => {
        if (!ctrl.signal.aborted) {
          fail(false);
          set(rows);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [name, attempt, revision]);
  const { t } = useDesk();
  const notice = failed ? (
    <button
      className="retry"
      onClick={() => {
        fail(false);
        retry(attempt + 1);
      }}
    >
      {t.match.failed} · {t.elo.retry}
    </button>
  ) : !index ? (
    <p role="status">{t.match.loading}</p>
  ) : null;
  return { index, notice };
}
function Detail({ row }: { row: Result }) {
  const { index, notice } = useHistory(fullName(row, row.p1_name));
  const { name, match } = resultDetails(row, index ?? {});
  return (
    <>
      {notice}
      <Box m={match} name={name} />
    </>
  );
}
function date(t: Copy, m: PlayerMatch) {
  return m.model
    ? t.date(m.date, { year: "numeric" })
    : t.date(m.date, { year: "numeric", day: undefined }, true);
}
function Box({ m, name }: { m: PlayerMatch; name: string }) {
  const { t, player } = useDesk();
  return (
    <div className="box-score">
      <p>
        {date(t, m)} · {t.label(m.surface)} · {t.round(m.round)}
      </p>
      <h2>{m.event}</h2>
      {m.status === "retirement"
        ? t.retired
        : m.status === "defaulted"
          ? t.disqualified
          : null}
      <div className="score-lines">
        {[name, m.opponent].map((n, i) => (
          <div key={n} className={m.won === !i ? "won" : ""}>
            <button onClick={() => player(n)}>
              {n} <Icon name="right" />
            </button>
            {m.games.map((game, j) => (
              <span key={j}>{game[i]}</span>
            ))}
            <strong>{m.sets[i] ?? "–"}</strong>
          </div>
        ))}
      </div>
      {m.model && (
        <div className="pick-line">
          <span>{t.match.ourPick}</span>
          <b>
            {m.model.pick} · {t.pct(m.model.probability * 100)}
          </b>
          <em className={m.model.verdict}>{t.history[m.model.verdict]}</em>
        </div>
      )}
      <div className="compare-names">
        <b>{name}</b>
        <b>{m.opponent}</b>
      </div>
      {m.lines?.some((row) => row.some((n) => n != null)) ? (
        metrics.map((key, i) => (
          <ComparisonRow
            key={key}
            label={
              i === 0 ? t.acesTotal : i === 1 ? t.faultsTotal : t.match[key]
            }
            left={m.lines![0][i]}
            right={m.lines![1][i]}
            suffix={i > 1 ? "%" : ""}
            decimals={i > 1 ? 1 : 0}
            lowerIsBetter={i === 1}
          />
        ))
      ) : (
        <p>{t.match.noData}</p>
      )}
    </div>
  );
}

function SeasonPicker({ seasons, value, choose }: {
  seasons: string[];
  value: string;
  choose: (season: string) => void;
}) {
  const { t } = useDesk();
  const picker = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const node = picker.current!;
    const outside = (event: Event) => {
      if (!node.contains(event.target as Node)) node.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && node.open) {
        event.preventDefault();
        close();
      }
    };
    node.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      node.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  function close() {
    picker.current!.open = false;
    picker.current!.querySelector("summary")?.focus({ preventScroll: true });
  }
  const label = (y: string) => y === "all" ? t.allSeasons : y;
  return (
    <details className="season-picker" ref={picker}>
      <summary>
        <Icon name="matches" />
        <span><small>{t.elo.season}</small>{label(value)}</span>
        <Icon name="right" />
      </summary>
      <div ref={menuScrollRef} role="group" aria-label={t.elo.season}>
        {["all", ...seasons].map(y => (
          <button key={y} aria-pressed={value === y}
            onClick={() => { choose(y); close(); }}>
            {label(y)}
          </button>
        ))}
      </div>
    </details>
  );
}

function Player({ name }: { name: string }) {
  const { t, previous, portrait, open } = useDesk();
  const { data, failed, stale, retry } = useArchive(),
    { index, notice } = useHistory(name);
  const ratings = useMemo(
    () => (data ? playerRatings(name, data) : []),
    [name, data],
  );
  const matches = useMemo(
    () => playerMatches(name, previous, index ?? {}),
    [name, previous, index],
  );
  const [season, year] = useState("all"),
    [court, change] = useState("Overall"),
    [limit, more] = useState(20);
  const [tab, select] = useState<"recorded" | "events" | "playerStats">(
    "recorded",
  );
  const [windowSize, sample] = useState(0);
  const seasonMatches = filterHistory(matches, season);
  const surfaces = historySurfaces(seasonMatches);
  const activeCourt = surfaces.includes(court) ? court : "Overall";
  const filtered = filterHistory(seasonMatches, "all", activeCourt);
  const series =
    tab === "playerStats" && windowSize
      ? filtered.slice(0, windowSize)
      : filtered;
  const form = record(series);
  const events = tournaments(filtered);
  const show = (m: PlayerMatch) => (
    <button
      className="player-row"
      key={m.date + m.event + m.round + m.opponent}
      onClick={() => open({ kind: "score", name, match: m })}
    >
      <i className={m.won == null ? "void" : m.won ? "correct" : "wrong"}>
        {m.won == null ? "–" : t.formMark(m.won)}
      </i>
      <span>
        {m.opponent}
        <small>
          {m.event} · {t.label(m.round)} · {t.label(m.surface)}
        </small>
      </span>
      <time>{date(t, m)}</time>
      <b>{m.sets.join("–")}</b>
      <Icon name="right" />
    </button>
  );
  const [dim, dimension] = useState<"Overall" | "Hard" | "Clay" | "Grass">(
    "Overall",
  );
  const tabs = ["recorded", "events", "playerStats"] as const;
  const swipe = useSwipe((step) => {
    const next = tabs[tabs.indexOf(tab) + step];
    if (next) {
      select(next);
      more(20);
    }
  });
  const total = tab === "events" ? events.length : filtered.length;
  return (
    <div className="bio">
      <aside>
        <div className="focus-top">
          <span>{ratings[0]?.rank ? "#" + ratings[0].rank : ""}</span>
          <div className="analysis-player right">
            <div className="analysis-photo-zone">{portrait(name)}</div>
          </div>
          <div>
            <Favorite name={name} />
            <h2 lang="en">{name}</h2>
            {ratings[0]?.value != null && (
              <strong>{t.num(ratings[0].value)} Elo</strong>
            )}
          </div>
        </div>
        {failed && <button onClick={retry}>{t.elo.retry}</button>}
        {data && (
          <>
            <div className="rating-matrix">
              <div>
                <small>Elo</small>
                <small>{t.elo.current}</small>
                <small>{t.elo.peaks}</small>
              </div>
              {ratings.map((r) => (
                <div key={r.surface}>
                  <button
                    aria-pressed={dim === r.surface}
                    onClick={() => dimension(r.surface)}
                  >
                    {t.label(r.surface)}
                  </button>
                  <b>
                    {t.num(r.value)} {r.rank && <small>#{r.rank}</small>}
                  </b>
                  <b>
                    {t.num(r.peak?.value ?? r.bestSeason?.y)}
                    {!r.peak && r.bestSeason ? "*" : ""}{" "}
                    <small>{r.peak?.year ?? r.bestSeason?.x}</small>
                  </b>
                </div>
              ))}
              {ratings.some((r) => !r.peak && r.bestSeason) && (
                <small title={t.seasonNote}>* {t.seasonBest}</small>
              )}
            </div>
            <History
              key={dim}
              data={data}
              name={name}
              dimension={dim}
              language={t.lang}
              season={Number(season)}
            />
            <p>
              {stale ? t.cache : t.elo.data} ·{" "}
              {t.date(data.stateAsOf, { year: "numeric" }, true)}
            </p>
          </>
        )}
      </aside>
      <section {...swipe}>
        <div className="bio-controls">
          <SeasonPicker
            seasons={[...new Set(matches.map(matchSeason))].sort().reverse()}
            value={season}
            choose={next => {
              year(next);
              if (!historySurfaces(filterHistory(matches, next)).includes(activeCourt)) change("Overall");
              more(20);
            }}
          />
          <div className="court-picker" role="group" aria-label={t.elo.surface}>
            {["Overall", ...surfaces].map(s => (
              <button key={s} aria-pressed={activeCourt === s} data-court={s}
                onClick={() => { change(s); more(20); }}>
                <Icon name={s === "Overall" ? "model" : "court"} />
                {t.label(s)}
              </button>
            ))}
          </div>
        </div>
        {notice}
        <div className="form-line">
          <div>
            <small>{t.winRate}</small>
            <strong>{t.pct(form.rate)}</strong>
          </div>
          <div>
            <small>{t.match.record}</small>
            <strong>
              {form.wins} / {form.losses}
            </strong>
          </div>
          <div>
            <small>{t.form}</small>
            <div>
              {series.slice(0, 5).map((m, i) => (
                <i
                  key={i}
                  className={
                    m.won == null ? "void" : m.won ? "correct" : "wrong"
                  }
                >
                  {m.won == null ? "–" : t.formMark(m.won)}
                </i>
              ))}
            </div>
          </div>
        </div>
        {events[0] && (
          <button
            className="last-event"
            onClick={() => {
              select("events");
              more(20);
            }}
          >
            <Icon name="rankings" />
            <strong>{events[0].last.event}</strong>
            <span>{outcome(t, events[0])}</span>
          </button>
        )}
        <div className="bio-tabs">
          {tabs.map((key) => (
            <button
              key={key}
              aria-pressed={tab === key}
              onClick={() => {
                select(key);
                more(20);
              }}
            >
              {t[key]}
            </button>
          ))}
        </div>
        {!filtered.length ? (
          <p>{t.match.noData}</p>
        ) : tab === "playerStats" ? (
          <>
            <div className="sample-period">
              {[0, 10, 5].map((n) => (
                <button
                  key={n}
                  aria-pressed={n === windowSize}
                  onClick={() => sample(n)}
                >
                  {n === 0 ? t.all : n === 10 ? t.match.last10 : t.match.last5}
                </button>
              ))}
            </div>
            <h3>{t.perMatch}</h3>
            {performance(series).map(({ metric, count, average }, i) => (
              <div className="avg" key={metric}>
                {t.match[metric]} <small>({count})</small>
                <b>{i > 1 ? t.pct(average) : t.num(average, 2)}</b>
              </div>
            ))}
            <p>{t.sampleNote}</p>
            {historySurfaces(series).map((surface) => {
              const r = record(series.filter((m) => m.surface === surface));
              return (
                <div className="avg" key={surface}>
                  <span
                    className={"rate " + surface.toLowerCase()}
                    style={{ width: (r.rate ?? 0) + "%" }}
                  />
                  {t.label(surface)}{" "}
                  <small>
                    {r.wins} / {r.losses}
                  </small>
                  <b>{t.pct(r.rate)}</b>
                </div>
              );
            })}
          </>
        ) : tab === "events" ? (
          events.slice(0, limit).map((event) => (
            <details key={event.id} className="event-list">
              <summary>
                {event.last.event} · {matchSeason(event.last)}
                <small>
                  {outcome(t, event)} · {event.wins} / {event.losses}
                </small>
              </summary>
              {event.rows.map(show)}
            </details>
          ))
        ) : (
          filtered.slice(0, limit).map(show)
        )}
        {tab !== "playerStats" && total > limit && (
          <button className="profile-link" onClick={() => more(limit + 40)}>
            {t.elo.more} · {limit} / {total}
          </button>
        )}
        <p>{t.recordScope}</p>
      </section>
    </div>
  );
}
function outcome(t: Copy, event: ReturnType<typeof tournaments>[number]) {
  const { outcome, last } = event;
  return outcome === "unknown"
    ? "–"
    : t[outcome] +
        (["exit", "latest"].includes(outcome)
          ? " · " + t.round(last.round)
          : "");
}
