import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Copy } from "./labels";
import type { Prediction } from "./MatchDashboard";
import type { Result, PlayerMatch } from "./profile";
import { playerKey } from "./profile";
import { identity } from "./filters";

export type Panel =
  | { kind: "player"; name: string }
  | { kind: "result"; row: Result }
  | { kind: "score"; name: string; match: PlayerMatch }
  | { kind: "library" | "search" };
export function useStored<T>(
  key: string,
  initial: T,
  accept: (value: T) => boolean = () => true,
) {
  const [value, setValue] = useState(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) {
          const saved = JSON.parse(raw);
          if (saved !== null && accept(saved)) setValue(saved);
        }
      } catch {
        /* In-memory preferences still work. */
      }
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
    // Read once on mount, not on changes to the validation callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* Storage disabled. */
      }
  }, [ready, key, value]);
  return [value, setValue] as const;
}
export function useLibrary() {
  const [favorites, update] = useStored<string[]>(
    "umt-stars",
    [],
    (v) => Array.isArray(v) && v.every((n) => typeof n === "string"),
  );
  const [saved, book] = useStored<Prediction[]>(
    "umt-saved",
    [],
    (v) =>
      Array.isArray(v) &&
      v.every((p) => p?.p1_profile && p.p2_profile && p.h2h),
  );
  const [panels, setPanels] = useState<Panel[]>([]);
  const keys = favorites.map(playerKey);
  const liked = (name: string) => keys.includes(playerKey(name));
  function star(name: string) {
    update((list) =>
      liked(name)
        ? list.filter((n) => playerKey(n) !== playerKey(name))
        : [name, ...list],
    );
  }
  const has = (m: Prediction) => saved.some((s) => identity(s) === identity(m));
  function save(m: Prediction) {
    book((list) =>
      has(m) ? list.filter((s) => identity(s) !== identity(m)) : [m, ...list],
    );
  }
  function open(p: Panel) {
    setPanels((list) => [...list, p]);
  }
  const player = (name: string) => open({ kind: "player", name });
  const close = () => setPanels((list) => list.slice(0, -1));
  const clear = () => setPanels([]);
  useEffect(() => {
    function search(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setPanels((list) =>
          list.at(-1)?.kind === "search"
            ? list.slice(0, -1)
            : [...list, { kind: "search" }],
        );
      }
    }
    document.addEventListener("keydown", search);
    return () => document.removeEventListener("keydown", search);
  }, []);
  return {
    favorites,
    keys,
    liked,
    star,
    saved,
    has,
    save,
    panels,
    open,
    close,
    clear,
    player,
  };
}
type Desk = ReturnType<typeof useLibrary> & {
  t: Copy;
  portrait: (n: string) => ReactNode;
  previous: Result[];
  revision: string;
  replay: (m: Prediction) => void;
};
export const DeskContext = createContext<Desk | null>(null);
export function useDesk() {
  return useContext(DeskContext)!;
}
export function Favorite({
  name,
  mark = false,
}: {
  name: string;
  mark?: boolean;
}) {
  const { liked, star, t } = useDesk();
  const on = liked(name);
  if (mark)
    return on ? (
      <span className="fav-mark" aria-label={t.favorites}>
        ★
      </span>
    ) : null;
  const label = (on ? t.remove : t.add) + " · " + name;
  return (
    <button
      className="fav-action"
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={() => star(name)}
    >
      {on ? "★" : "☆"}
    </button>
  );
}
export function Bookmark({ match }: { match: Prediction }) {
  const { has, save, t } = useDesk();
  return (
    <button
      className="save-match"
      aria-pressed={has(match)}
      onClick={() => save(match)}
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        stroke="currentColor"
        strokeWidth="2"
        fill={has(match) ? "currentColor" : "none"}
      >
        <path d="M6 3h12v18l-6-4-6 4z" />
      </svg>
      {has(match) ? t.saved : t.save}
    </button>
  );
}
