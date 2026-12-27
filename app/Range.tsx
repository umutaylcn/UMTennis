import type { CSSProperties } from "react";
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
  const [minimum, maximum] = value;
  const low = <span data-changed={minimum !== 50}>{minimum}<span className="range-unit">%</span></span>;
  const high = <span data-changed={maximum !== 100}>{maximum}%</span>;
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
          aria-label={`${label} minimum`}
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
          aria-label={`${label} maximum`}
          onChange={(event) =>
            onChange([minimum, Math.max(Number(event.target.value), minimum)])
          }
        />
      </div>
      <div className="confidence-range-limits">
        <span>50%</span>
        <span>100%</span>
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
        aria-label={`${label} ${minimum}%–${maximum}%`}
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
