import { useState, useEffect, useRef, type CSSProperties } from "react";
export function ConfidenceRange({
  label,
  value,
  onChange,
}: {
  label: string;
  value: [number, number];
  onChange: (value: [number, number]) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const popoverRoot = useRef<HTMLDivElement>(null);
  const [minimum, maximum] = value;
  const start = (minimum - 50) * 2;
  const end = (maximum - 50) * 2;
  useEffect(() => {
    function close(event: PointerEvent) {
      if (
        root.current &&
        !root.current.contains(event.target as Node) &&
        !popoverRoot.current?.contains(event.target as Node)
      )
        setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const popover = (
    <div
      className="confidence-range-popover"
      role="dialog"
      aria-label={label}
      ref={popoverRoot}
    >
      <div className="confidence-range-values">
        <b>{minimum}%</b>
        <span>—</span>
        <b>{maximum}%</b>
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
      ref={root}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="control-label">{label}</span>
        <b>
          {minimum}%–{maximum}%
        </b>
        <i aria-hidden="true" />
      </button>
      {open && popover}
    </div>
  );
}
