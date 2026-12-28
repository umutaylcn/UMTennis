import type { CSSProperties } from "react";
import { useDesk } from "./desk";
export function ConfidenceRange({
  open,
  toggle,
  label,
  compactLabel,
  value,
  onChange,
}: {
  open: boolean;
  toggle: () => void;
  label: string;
  compactLabel?: string;
  value: [number, number];
  onChange: (value: [number, number]) => void;
}) {
  const { t } = useDesk();
  const [minimum, maximum] = value;
  const low = <span data-changed={minimum !== 50}>{t.percentPrefix}{minimum}<span className="range-unit">{t.percentSuffix}</span></span>;
  const high = <span data-changed={maximum !== 100}>{t.pct(maximum, 0)}</span>;
  const start = (minimum - 50) * 2;
  const end = (maximum - 50) * 2;
  const popover = (
    <div
      className="confidence-range-popover"
      role="dialog"
      aria-label={label}
    >
      <div className="confidence-range-values">
        <b>{low}</b>
        <span>—</span>
        <b>{high}</b>
      </div>
      <div
        className="confidence-range-slider"
        style={
          {
            "--range-start": `${start}%`,
            "--range-end": `${end}%`,
          } as CSSProperties
        }
      >
        <span className="confidence-range-track" aria-hidden="true" />
        <input
          type="range"
          min="50"
          max="100"
          step="1"
          value={minimum}
          aria-label={`${label} ${t.min}`}
          onChange={(event) =>
            onChange([Math.min(Number(event.target.value), maximum), maximum])
          }
        />
        <input
          type="range"
          min="50"
          max="100"
          step="1"
          value={maximum}
          aria-label={`${label} ${t.max}`}
          onChange={(event) =>
            onChange([minimum, Math.max(Number(event.target.value), minimum)])
          }
        />
      </div>
      <div className="confidence-range-limits">
        <span>{t.pct(50, 0)}</span>
        <span>{t.pct(100, 0)}</span>
      </div>
    </div>
  );
  return (
    <div
      className={`control-field confidence-range-field ${open ? "is-open" : ""}`}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${label} ${t.pct(minimum, 0)}–${t.pct(maximum, 0)}`}
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="control-label">
          {compactLabel ? (
            <>
              <span className="range-full">{label}</span>
              <span className="range-short">{compactLabel}</span>
            </>
          ) : label}
        </span>
        <b className="confidence-range-summary">{low}–{high}</b>
        <i aria-hidden="true" />
      </button>
      {open && popover}
    </div>
  );
}
